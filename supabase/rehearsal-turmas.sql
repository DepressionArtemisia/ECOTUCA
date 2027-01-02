-- Ensaio das regras de turmas e entregas. Rodar só em base isolada, depois das duas migrações pedagógicas.
-- Todos os registros são revertidos no fim.
begin;
-- A entrada automática em turmas tem ensaio próprio em rehearsal-paineis.sql.
insert into public.system_settings (key, value) values ('turmas', '{"auto": false}') on conflict (key) do update set value = excluded.value;

insert into auth.users (id, email) values
  ('f0000001-0000-4000-8000-000000000001', 'admin@turmas.invalid'),
  ('f0000002-0000-4000-8000-000000000002', 'prof1@turmas.invalid'),
  ('f0000003-0000-4000-8000-000000000003', 'prof2@turmas.invalid'),
  ('f0000004-0000-4000-8000-000000000004', 'aluno1@turmas.invalid'),
  ('f0000005-0000-4000-8000-000000000005', 'aluno2@turmas.invalid'),
  ('f0000006-0000-4000-8000-000000000006', 'pendente@turmas.invalid');
insert into public.profiles (id, full_name, email, role, status) values
  ('f0000001-0000-4000-8000-000000000001', 'Coordenação', 'admin@turmas.invalid', 'admin', 'approved'),
  ('f0000002-0000-4000-8000-000000000002', 'Professora 1', 'prof1@turmas.invalid', 'teacher', 'approved'),
  ('f0000003-0000-4000-8000-000000000003', 'Professor 2', 'prof2@turmas.invalid', 'teacher', 'approved'),
  ('f0000004-0000-4000-8000-000000000004', 'Aluna 1', 'aluno1@turmas.invalid', 'student', 'approved'),
  ('f0000005-0000-4000-8000-000000000005', 'Aluno 2', 'aluno2@turmas.invalid', 'student', 'approved'),
  ('f0000006-0000-4000-8000-000000000006', 'Pendente', 'pendente@turmas.invalid', 'student', 'pending');

insert into public.learning_tracks (id, title, status) values ('f1000001-0000-4000-8000-000000000001', 'Guia local', 'published');
insert into public.learning_modules (id, track_id, title) values ('f1000002-0000-4000-8000-000000000001', 'f1000001-0000-4000-8000-000000000001', 'Módulo 1');
insert into public.lessons (id, module_id, title, status) values ('f1000003-0000-4000-8000-000000000001', 'f1000002-0000-4000-8000-000000000001', 'Aula 1', 'published');
insert into public.lesson_progress (user_id, lesson_id, progress_percent) values
  ('f0000004-0000-4000-8000-000000000004', 'f1000003-0000-4000-8000-000000000001', 40),
  ('f0000005-0000-4000-8000-000000000005', 'f1000003-0000-4000-8000-000000000001', 70);

insert into public.cohorts (id, name, track_id, status) values
  ('f2000001-0000-4000-8000-000000000001', 'Turma A', 'f1000001-0000-4000-8000-000000000001', 'active'),
  ('f2000002-0000-4000-8000-000000000002', 'Turma B', 'f1000001-0000-4000-8000-000000000001', 'active');
insert into public.cohort_teachers values
  ('f2000001-0000-4000-8000-000000000001', 'f0000002-0000-4000-8000-000000000002'),
  ('f2000002-0000-4000-8000-000000000002', 'f0000003-0000-4000-8000-000000000003');
insert into public.cohort_students (cohort_id, student_id) values
  ('f2000001-0000-4000-8000-000000000001', 'f0000004-0000-4000-8000-000000000004'),
  ('f2000002-0000-4000-8000-000000000002', 'f0000005-0000-4000-8000-000000000005'),
  ('f2000001-0000-4000-8000-000000000001', 'f0000006-0000-4000-8000-000000000006');
insert into public.assignments (id, cohort_id, title, status) values
  ('f3000001-0000-4000-8000-000000000001', 'f2000001-0000-4000-8000-000000000001', 'Mapa afetivo', 'published'),
  ('f3000002-0000-4000-8000-000000000002', 'f2000001-0000-4000-8000-000000000001', 'Rascunho do professor', 'draft'),
  ('f3000003-0000-4000-8000-000000000003', 'f2000002-0000-4000-8000-000000000002', 'Atividade da turma B', 'published');

insert into public.assignments (id, cohort_id, title, due_at, status)
values ('f3000004-0000-4000-8000-000000000004', 'f2000001-0000-4000-8000-000000000001', 'Prazo vencido', now() - interval '1 day', 'published');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'f0000001-0000-4000-8000-000000000001', true);
select public.add_cohort_member('f2000001-0000-4000-8000-000000000001','f0000004-0000-4000-8000-000000000004');
select public.add_cohort_member('f2000002-0000-4000-8000-000000000002','f0000005-0000-4000-8000-000000000005');
reset role;

set local role anon;
do $$ begin
  if has_table_privilege(current_user, 'public.submissions', 'select') then raise exception 'Visitante lê entregas'; end if;
end $$;
reset role;

-- Aluna 1
set local role authenticated;
select set_config('request.jwt.claim.sub', 'f0000004-0000-4000-8000-000000000004', true);
do $$ begin
  if (select count(*) from public.cohorts) <> 1 then raise exception 'Aluna vê turma que não é dela'; end if;
  if (select count(*) from public.assignments) <> 2 then raise exception 'Aluna vê rascunho ou atividade de outra turma'; end if;
  if (select count(*) from public.track_enrollments) <> 1 then raise exception 'Matrícula na trilha não foi salva'; end if;
  if not public.send_assignment('f3000001-0000-4000-8000-000000000001', 'Meu mapa') then raise exception 'Envio falhou'; end if;
  if not public.send_assignment('f3000001-0000-4000-8000-000000000001', 'Meu mapa') then raise exception 'Envio repetido falhou'; end if;
  if (select count(*) from public.submissions) <> 1 then raise exception 'Envio duplicou a entrega'; end if;
end $$;
select set_config('ecotuca.test_submission', (select id::text from public.submissions), true);
select set_config('ecotuca.test_version', (select submitted_at::text from public.submissions), true);
do $$ begin
  begin
    perform public.send_assignment('f3000003-0000-4000-8000-000000000003', 'Outra turma');
    raise exception 'Aluna ganhou acesso a outra turma';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.send_assignment('f3000004-0000-4000-8000-000000000004', 'Envio tardio');
    raise exception 'Entrega fora do prazo foi aceita';
  exception when invalid_parameter_value then null;
  end;
  if public.review_submission(current_setting('ecotuca.test_submission')::uuid, 'approved', 'auto') then
    raise exception 'Aluna aprovou a própria entrega';
  end if;
  if (select count(*) from public.lesson_progress) <> 1 then raise exception 'Aluna vê progresso de outra pessoa'; end if;
end $$;

-- Aluno 2, outra turma
select set_config('request.jwt.claim.sub', 'f0000005-0000-4000-8000-000000000005', true);
do $$ begin
  if exists (select 1 from public.submissions) then raise exception 'Aluno 2 vê entrega da Aluna 1'; end if;
end $$;

-- Pendente, matriculado mas sem aprovação
select set_config('request.jwt.claim.sub', 'f0000006-0000-4000-8000-000000000006', true);
do $$ begin
  if exists (select 1 from public.assignments) then raise exception 'Perfil pendente vê atividades'; end if;
  if exists (select 1 from public.cohorts) then raise exception 'Perfil pendente vê turma'; end if;
end $$;

-- Professor 2, turma B
select set_config('request.jwt.claim.sub', 'f0000003-0000-4000-8000-000000000003', true);
do $$ begin
  if exists (select 1 from public.submissions) then raise exception 'Professor de outra turma vê a entrega'; end if;
  if exists (select 1 from public.lesson_progress where user_id = 'f0000004-0000-4000-8000-000000000004') then raise exception 'Professor de outra turma vê progresso'; end if;
  if public.review_submission(current_setting('ecotuca.test_submission')::uuid, 'approved', 'x') then
    raise exception 'Professor de outra turma revisou a entrega';
  end if;
end $$;

-- Professora 1, turma A
select set_config('request.jwt.claim.sub', 'f0000002-0000-4000-8000-000000000002', true);
do $$ begin
  if (select count(*) from public.submissions) <> 1 then raise exception 'Professora não vê a entrega da turma'; end if;
  if (select count(*) from public.assignments) <> 3 then raise exception 'Professora não vê as atividades da turma'; end if;
  if not exists (select 1 from public.lesson_progress where user_id = 'f0000004-0000-4000-8000-000000000004') then raise exception 'Professora não vê o progresso da aluna'; end if;
  if exists (select 1 from public.lesson_progress where user_id = 'f0000005-0000-4000-8000-000000000005') then raise exception 'Professora vê aluno de outra turma'; end if;
  if exists (select 1 from public.profiles where id = 'f0000004-0000-4000-8000-000000000004') then raise exception 'Professora vê ficha pessoal completa'; end if;
  if not exists (select 1 from public.pending_assignment_reviews(true) where student = 'Aluna 1' and body = 'Meu mapa') then raise exception 'Professora não vê o nome e a resposta na fila'; end if;
  if not public.review_submission(current_setting('ecotuca.test_submission')::uuid, 'changes_requested', 'Acrescente uma referência', current_setting('ecotuca.test_version')::timestamptz) then raise exception 'Pedido de revisão falhou'; end if;
end $$;

select set_config('request.jwt.claim.sub', 'f0000004-0000-4000-8000-000000000004', true);
do $$ begin
  if not exists (select 1 from public.notifications where type = 'assignment_review') then raise exception 'Aviso não chegou para a aluna'; end if;
  if not public.send_assignment('f3000001-0000-4000-8000-000000000001', 'Mapa revisado') then raise exception 'Reenvio falhou'; end if;
end $$;
select set_config('request.jwt.claim.sub', 'f0000002-0000-4000-8000-000000000002', true);
do $$ begin
  if public.review_submission(current_setting('ecotuca.test_submission')::uuid, 'approved', 'Versão antiga', current_setting('ecotuca.test_version')::timestamptz) then
    raise exception 'Uma avaliação antiga sobrescreveu o reenvio';
  end if;
  if not public.review_submission(current_setting('ecotuca.test_submission')::uuid, 'approved', 'Ótimo trabalho') then raise exception 'Aprovação falhou'; end if;
end $$;

select set_config('request.jwt.claim.sub', 'f0000004-0000-4000-8000-000000000004', true);
do $$ begin
  if public.send_assignment('f3000001-0000-4000-8000-000000000001', 'Outra resposta') then raise exception 'Entrega aprovada foi alterada'; end if;
  if (select feedback from public.submissions) <> 'Ótimo trabalho' then raise exception 'Aluna não vê a devolutiva'; end if;
end $$;

reset role;
select 'ensaio de turmas ok' as resultado;
rollback;
