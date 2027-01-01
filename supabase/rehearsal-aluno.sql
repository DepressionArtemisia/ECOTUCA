-- Ensaio da entrada e da ficha do aluno. Rodar só em base isolada, depois de 20270103_experiencia_aluno.sql.
-- Todos os registros são revertidos no fim.
begin;
insert into auth.users (id, email) select format('b000000%s-0000-4000-8000-00000000000%s', n, n)::uuid, 'p' || n || '@ficha.invalid' from generate_series(1, 6) n;
insert into public.profiles (id, full_name, email, role, status) values
  ('b0000001-0000-4000-8000-000000000001', 'Coordenação Ficha', 'p1@ficha.invalid', 'admin', 'approved'),
  ('b0000002-0000-4000-8000-000000000002', 'Professora Ficha', 'p2@ficha.invalid', 'teacher', 'approved');
create function pg_temp.refused(command text, expected text) returns void language plpgsql as $$
begin
  begin execute command; exception when others then
    if sqlstate = expected then return; end if;
    raise exception 'Erro inesperado em [%]: % %', command, sqlstate, sqlerrm;
  end;
  raise exception 'Deveria ter sido recusado: %', command;
end $$;
create function pg_temp.act(who int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', format('b000000%s-0000-4000-8000-00000000000%s', who, who), true) $$;
create function pg_temp.must(ok boolean, what text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Falhou: %', what; end if; end $$;
create function pg_temp.born(years int) returns text language sql as $$
  select ((now() at time zone 'America/Sao_Paulo')::date - make_interval(years => years) - interval '1 day')::date::text $$;

set local role service_role;
select pg_temp.must(public.open_student_account('Ana Ficha', 'P3@ficha.invalid') = 'created', 'conta nova');
select pg_temp.must(public.open_student_account('Ana Ficha', 'p3@ficha.invalid') = 'exists', 'repetir não duplica');
select pg_temp.must((select role = 'student' and status = 'approved' from public.profiles where email = 'p3@ficha.invalid'), 'sempre aluno aprovado');
select public.open_student_account('Beto Ficha', 'p4@ficha.invalid');
-- Cadastro por e-mail: só o convite fica na fila, e repetir não muda nada.
select pg_temp.must(public.request_student_access('b1000000-0000-4000-8000-000000000001', 'Caio Ficha', 'caio@ficha.invalid', repeat('a', 64), repeat('1', 64)) = 'accepted', 'pedido por e-mail');
select pg_temp.must(public.request_student_access('b1000000-0000-4000-8000-000000000001', 'Caio Ficha', 'caio@ficha.invalid', repeat('a', 64), repeat('1', 64)) = 'accepted', 'reenvio');
select pg_temp.must((select array_agg(kind) = array['welcome'] from public.signup_mail_queue where application_id = 'b1000000-0000-4000-8000-000000000001'), 'só o convite');
select pg_temp.must(public.request_student_access(gen_random_uuid(), 'Outra', 'p3@ficha.invalid', repeat('b', 64), repeat('2', 64)) = 'accepted'
  and not exists (select 1 from public.signup_applications where applicant_email = 'p3@ficha.invalid'), 'não revela conta existente');
-- Limite por endereço e por rede, igual para quem tem conta e para quem não tem.
select public.request_student_access(gen_random_uuid(), 'Outra', 'p3@ficha.invalid', repeat('b', 64), repeat('2', 64));
select pg_temp.must(public.request_student_access(gen_random_uuid(), 'Outra', 'p3@ficha.invalid', repeat('b', 64), repeat('2', 64)) = 'limited', 'limite por e-mail');
select pg_temp.must((select count(*) filter (where ok) = 80 from (select public.allow_student_entry(gen_random_uuid(), 'google', repeat('e', 64), lpad(n::text, 64, '0')) ok from generate_series(1, 90) n) t), 'limite por rede');
-- Conta suspensa continua suspensa.
reset role;
update public.profiles set status = 'suspended' where email = 'p3@ficha.invalid';
set local role service_role;
select pg_temp.must(public.open_student_account('Ana Ficha', 'p3@ficha.invalid') = 'exists' and (select status = 'suspended' from public.profiles where email = 'p3@ficha.invalid'), 'suspenso não volta');
select pg_temp.must(public.open_student_account('Prof', 'p2@ficha.invalid') = 'exists' and (select role = 'teacher' from public.profiles where email = 'p2@ficha.invalid'), 'papel não muda');
select pg_temp.must(public.open_student_account('Ninguém', 'ninguem@ficha.invalid') = 'missing', 'sem usuário do Auth');
reset role;
update public.profiles set status = 'approved' where email = 'p3@ficha.invalid';
set local role service_role;
-- Professor em análise e inscrição recusada não viram aluno.
select public.submit_signup_with_receipt('b1000000-0000-4000-8000-000000000002', 'teacher', 'Prof', 'p5@ficha.invalid', null, '{}', repeat('c', 64));
select pg_temp.must(public.open_student_account('Prof', 'p5@ficha.invalid') = 'review', 'professor em análise');
select pg_temp.must(public.request_student_access(gen_random_uuid(), 'Prof', 'p5@ficha.invalid', repeat('c', 64), repeat('4', 64)) = 'accepted'
  and (select count(*) = 1 from public.signup_applications where applicant_email = 'p5@ficha.invalid'), 'mesma resposta para quem está em análise');
reset role;
update public.signup_applications set status = 'rejected' where id = 'b1000000-0000-4000-8000-000000000002';
select pg_temp.must(public.student_entry_state('p5@ficha.invalid') = 'blocked', 'recusado');

set local role authenticated;
select pg_temp.act(3);
select pg_temp.refused($q$select public.open_student_account('x', 'p6@ficha.invalid')$q$, '42501');
select pg_temp.refused($q$select public.request_student_access(gen_random_uuid(), 'xxx', 'x@ficha.invalid', repeat('d', 64), repeat('3', 64))$q$, '42501');
select pg_temp.refused($q$select public.confirm_guardian('b0000003-0000-4000-8000-000000000003', true)$q$, '42501');
select pg_temp.refused($q$insert into public.student_details (user_id) values ('b0000006-0000-4000-8000-000000000006')$q$, '42501');
-- Adolescente: precisa do responsável e começa na hora. A data não muda depois.
select pg_temp.must(public.save_student_details('{"avatar": "mint-2"}') = 'incomplete', 'ficha parcial');
select pg_temp.refused(format('select public.save_student_details(%L)', jsonb_build_object('birth_date', pg_temp.born(14), 'terms_version', 'v1')), '22023');
select pg_temp.must(public.save_student_details(jsonb_build_object('birth_date', pg_temp.born(14), 'terms_version', 'v1', 'guardian_name', 'Mãe da Ana',
  'guardian_phone', '(21) 98888-0000', 'interests', jsonb_build_array('Cultura local'))) = 'ready', 'adolescente pronto');
select pg_temp.refused(format('select public.save_student_details(%L)', jsonb_build_object('birth_date', pg_temp.born(20))), '22023');
select pg_temp.refused($q$select public.save_student_details('{"avatar": "javascript"}')$q$, '23514');
select pg_temp.must((select count(*) = 1 from public.student_details), 'aluno só vê a própria ficha');
select pg_temp.act(2);
select pg_temp.must((select count(*) = 0 from public.student_details), 'professor não vê fichas');
select pg_temp.refused($q$select public.save_student_details('{}')$q$, '42501');
-- Criança: espera a coordenação.
select pg_temp.act(4);
select pg_temp.must(public.save_student_details(jsonb_build_object('birth_date', pg_temp.born(10), 'terms_version', 'v1', 'guardian_name', 'Pai do Beto',
  'guardian_phone', '21988880000')) = 'waiting', 'criança espera');
select pg_temp.must(public.current_profile_role() is null, 'criança sem acesso');
select pg_temp.act(1);
select pg_temp.refused($q$select public.review_pending_profile('b0000004-0000-4000-8000-000000000004', 'approved')$q$, '22023');
select public.confirm_guardian('b0000004-0000-4000-8000-000000000004', true);
select pg_temp.must((select status = 'approved' from public.profiles where email = 'p4@ficha.invalid'), 'criança liberada');
-- Aluno com inscrição de professor aprovada vira professor.
reset role;
insert into public.signup_applications (id, role, applicant_name, applicant_email, payload, policy_version, consent_version) values ('b1000000-0000-4000-8000-000000000003', 'teacher', 'Ana Ficha', 'p3@ficha.invalid', '{}', 'v', 'v');
update public.signup_applications set status = 'approved' where id = 'b1000000-0000-4000-8000-000000000003';
select pg_temp.must((select role = 'teacher' from public.profiles where email = 'p3@ficha.invalid'), 'inscrição de professor aprovada');
set local role authenticated;
select pg_temp.must((select count(*) from public.student_details where user_id::text like 'b000000%') = 2, 'coordenação vê as fichas');
rollback;
select 'ENSAIO DO ALUNO OK';
