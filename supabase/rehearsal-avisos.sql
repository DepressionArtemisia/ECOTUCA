-- Ensaio dos avisos enviados. Rodar só em base isolada, depois de 20270104_avisos_enviados.sql.
-- Todos os registros são revertidos no fim.
begin;
update public.system_settings set value = '{"auto": false}' where key = 'turmas';
update public.profiles set status = 'inactive' where role in ('student', 'teacher') and status = 'approved';

create function pg_temp.id(n int) returns uuid language sql as $$ select format('c00000%s-0000-4000-8000-000000000000', lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.id(n)::text, true) $$;
insert into auth.users (id, email) select pg_temp.id(n), 'p' || n || '@avisos.invalid' from unnest(array[1, 2, 3, 11, 12]) n;
insert into public.profiles (id, full_name, email, role, status)
  select pg_temp.id(n), 'Pessoa ' || n, 'p' || n || '@avisos.invalid', case when n = 1 then 'admin' when n < 10 then 'teacher' else 'student' end, 'approved' from unnest(array[1, 2, 3, 11, 12]) n;
insert into public.cohorts (id, name, status) values (pg_temp.id(50), 'Turma do ensaio', 'active');
insert into public.cohort_teachers (cohort_id, teacher_id) values (pg_temp.id(50), pg_temp.id(2));
insert into public.cohort_students (cohort_id, student_id) values (pg_temp.id(50), pg_temp.id(11)), (pg_temp.id(50), pg_temp.id(12));

set local role authenticated;
select pg_temp.act(2);
do $$ begin
  if public.send_notice('cohort', pg_temp.id(50), 'Encontro', 'Sábado às 9h') <> 2 then raise exception 'Envio da professora'; end if;
  if not exists (select 1 from public.sent_notices(pg_temp.id(50)) where title = 'Encontro' and audience = 'Turma do ensaio' and recipients = 2 and readers = 0) then raise exception 'Aviso não aparece'; end if;
  if exists (select 1 from public.sent_notices()) then raise exception 'Professora viu todos os avisos'; end if;
end $$;
select pg_temp.act(3);
do $$ begin if exists (select 1 from public.sent_notices(pg_temp.id(50))) then raise exception 'Outro professor viu o aviso'; end if; end $$;
select pg_temp.act(11);
update public.notifications set read_at = now() where title = 'Encontro';
do $$ begin if exists (select 1 from public.sent_notices(pg_temp.id(50))) then raise exception 'Aluno viu quem leu'; end if; end $$;
select pg_temp.act(1);
do $$ begin
  if not exists (select 1 from public.sent_notices() where title = 'Encontro' and author = 'Pessoa 2' and recipients = 2 and readers = 1) then raise exception 'Leitura não contou'; end if;
  if public.send_notice('person', pg_temp.id(1), 'Para mim', 'Teste') <> 0 or exists (select 1 from public.sent_notices() where title = 'Para mim') then raise exception 'Aviso sem destinatário ficou na lista'; end if;
end $$;
reset role;
select 'ensaio dos avisos ok' as resultado;
rollback;
