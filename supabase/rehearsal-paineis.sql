-- Ensaio das turmas automáticas e dos painéis. Rodar só em base isolada, depois de 20270102_turmas_paineis.sql.
-- Todos os registros são revertidos no fim.
begin;
-- A base pode ser cópia da real: tira do caminho os cursos, professores e turmas que já existem.
update public.system_settings set value = '{"auto": false}' where key = 'turmas';
update public.learning_tracks set status = 'draft';
update public.cohorts set status = 'archived';
update public.profiles set status = 'inactive' where role in ('student', 'teacher') and status = 'approved';
update public.system_settings set value = '{"auto": true, "capacity": 2, "track_id": null}' where key = 'turmas';

create function pg_temp.refused(command text, expected text) returns void language plpgsql as $$
begin
  begin execute command; exception when others then
    if sqlstate = expected then return; end if;
    raise exception 'Erro inesperado em [%]: % %', command, sqlstate, sqlerrm;
  end;
  raise exception 'Deveria ter sido recusado: %', command;
end $$;
create function pg_temp.id(n int) returns uuid language sql as $$ select format('b00000%s-0000-4000-8000-000000000000', lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.id(n)::text, true) $$;
create function pg_temp.person(n int, who text, what text) returns void language sql as $$
  insert into auth.users (id, email) values (pg_temp.id(n), 'p' || n || '@paineis.invalid');
  insert into public.profiles (id, full_name, email, role, status) values (pg_temp.id(n), who, 'p' || n || '@paineis.invalid', what, 'approved');
$$;
create function pg_temp.class_of(n int) returns text language sql as $$
  select string_agg(c.name, ',') from public.cohort_students s join public.cohorts c on c.id = s.cohort_id where s.student_id = pg_temp.id(n) and s.status <> 'left' $$;

-- Sem curso publicado, o aluno espera. O curso sai e ele entra, mesmo sem professor.
select pg_temp.person(1, 'Coordenação', 'admin');
select pg_temp.person(11, 'Aluno Um', 'student');
do $$ begin if pg_temp.class_of(11) is not null then raise exception 'Entrou sem curso publicado'; end if; end $$;
insert into public.learning_tracks (id, title, status, certificate_enabled) values (pg_temp.id(90), 'Curso do ensaio', 'draft', true);
insert into public.learning_modules (id, track_id, title) values (pg_temp.id(91), pg_temp.id(90), 'Módulo');
insert into public.lessons (id, module_id, title, status, order_index) values (pg_temp.id(92), pg_temp.id(91), 'Aula 1', 'published', 1), (pg_temp.id(93), pg_temp.id(91), 'Aula 2', 'published', 2);
update public.learning_tracks set status = 'published' where id = pg_temp.id(90);
do $$ begin
  if pg_temp.class_of(11) is null then raise exception 'Aluno em espera não entrou quando o curso saiu'; end if;
  if not exists (select 1 from public.track_enrollments where user_id = pg_temp.id(11) and track_id = pg_temp.id(90)) then raise exception 'Sem matrícula'; end if;
  if not exists (select 1 from public.notifications where user_id = pg_temp.id(1) and title = 'Há uma turma sem professor') then raise exception 'Coordenação não foi avisada'; end if;
end $$;

-- Professor aprovado assume a turma descoberta. Terceiro aluno abre outra turma, com o professor de menor carga.
select pg_temp.person(2, 'Professora Ana', 'teacher');
select pg_temp.person(3, 'Professor Beto', 'teacher');
select pg_temp.person(12, 'Aluna Dois', 'student');
select pg_temp.person(13, 'Aluno Três', 'student');
do $$ begin
  if pg_temp.class_of(11) <> pg_temp.class_of(12) or pg_temp.class_of(13) = pg_temp.class_of(11) then raise exception 'Distribuição errada: % % %', pg_temp.class_of(11), pg_temp.class_of(12), pg_temp.class_of(13); end if;
  if (select ct.teacher_id from public.cohort_teachers ct join public.cohort_students s using (cohort_id) where s.student_id = pg_temp.id(11)) <> pg_temp.id(2) then raise exception 'Professora não assumiu a turma'; end if;
  if (select ct.teacher_id from public.cohort_teachers ct join public.cohort_students s using (cohort_id) where s.student_id = pg_temp.id(13)) <> pg_temp.id(3) then raise exception 'Carga não foi equilibrada'; end if;
  if public.place_student(pg_temp.id(13)) is null or (select count(*) from public.cohort_students where student_id = pg_temp.id(13)) <> 1 then raise exception 'Repetição duplicou'; end if;
end $$;
select set_config('t.a', (select cohort_id::text from public.cohort_students where student_id = pg_temp.id(11)), true), set_config('t.b', (select cohort_id::text from public.cohort_students where student_id = pg_temp.id(13)), true);

-- Pendente só entra quando aprovado.
insert into auth.users (id, email) values (pg_temp.id(14), 'p14@paineis.invalid');
insert into public.profiles (id, full_name, email, role, status) values (pg_temp.id(14), 'Aluna Pendente', 'p14@paineis.invalid', 'student', 'pending');
do $$ begin
  if pg_temp.class_of(14) is not null then raise exception 'Pendente entrou na turma'; end if;
  update public.profiles set status = 'approved' where id = pg_temp.id(14);
  if pg_temp.class_of(14) is distinct from pg_temp.class_of(13) then raise exception 'Aprovada não entrou na vaga'; end if;
end $$;

set local role authenticated;
-- Aluno: vê a própria turma, conta tempo e não alcança os painéis.
select pg_temp.act(11);
do $$ declare r jsonb := public.my_class(); begin
  if r->>'state' <> 'placed' or r->'teachers'->0->>'name' <> 'Professora Ana' or (r->>'classmates')::int <> 1 then raise exception 'my_class: %', r; end if;
  r := public.heartbeat(pg_temp.id(92)); perform pg_sleep(1.6); r := public.heartbeat(pg_temp.id(92));
  if r->>'status' <> 'approved' or (r->>'unread')::int < 1 or r->'notice'->>'title' is null then raise exception 'heartbeat: %', r; end if;
  if public.cohort_board() <> '[]'::jsonb or exists (select 1 from public.open_questions()) then raise exception 'Aluno vê painel'; end if;
end $$;
select pg_temp.refused('select public.admin_panel(30)', '42501');
select pg_temp.refused('select public.people_directory()', '42501');
select pg_temp.refused('select public.person_record(pg_temp.id(12))', '42501');
select pg_temp.refused('select public.course_steps()', '42501');
select pg_temp.refused('select public.move_student(auth.uid(), null)', '42501');
select pg_temp.refused($q$select public.set_person_role(auth.uid(), 'teacher')$q$, '42501');
select pg_temp.refused($q$select public.send_notice('all', null, 'Aviso falso', 'oi')$q$, '42501');
select pg_temp.refused('select public.place_student(auth.uid(), true)', '42501');
select pg_temp.refused('select * from public.study_time', '42501');
select pg_temp.refused('select public.recent_events(null, 5)', '42501');
select pg_temp.refused('select * from public.class_students()', '42501');
select set_config('t.talk', public.start_conversation('teacher', 'Dúvida da aula', 'Onde fica a trilha?', current_setting('t.a')::uuid)::text, true);

-- Professora: só a própria turma, sem contato pessoal.
select pg_temp.act(2);
do $$ declare r jsonb; begin
  r := public.cohort_board();
  if jsonb_array_length(r) <> 1 or jsonb_array_length(r->0->'students') <> 2 or (r->0->>'questions')::int <> 1 then raise exception 'Turma da professora: %', r; end if;
  if (select count(*) from public.open_questions()) <> 1 then raise exception 'Dúvida não chegou'; end if;
  r := public.person_record(pg_temp.id(11));
  if r ? 'email' or r ? 'phone' or r ? 'birth_date' or r->'class'->>'study_seconds' not in ('1', '2') or jsonb_array_length(r->'steps') <> 2 then raise exception 'Ficha para a professora: %', r; end if;
  if (public.course_steps(current_setting('t.a')::uuid)->>'students')::int <> 2 then raise exception 'Etapas da turma'; end if;
  if public.send_notice('cohort', current_setting('t.a')::uuid, 'Encontro', 'Sábado às 9h') <> 2 then raise exception 'Aviso da turma'; end if;
end $$;
select pg_temp.refused('select public.person_record(pg_temp.id(13))', '42501');
select pg_temp.refused($q$select public.course_steps(current_setting('t.b')::uuid)$q$, '42501');
select pg_temp.refused($q$select public.send_notice('cohort', current_setting('t.b')::uuid, 'Invasão', 'oi')$q$, '42501');
select pg_temp.refused($q$select public.send_notice('students', null, 'Invasão', 'oi')$q$, '42501');
select pg_temp.refused('select public.admin_panel(30)', '42501');

-- Coordenação: limite, mudança de turma com a conversa junto, suspensão e troca de professor.
select pg_temp.act(1);
select pg_temp.refused($q$select public.move_student(pg_temp.id(11), current_setting('t.b')::uuid)$q$, '22023');
select pg_temp.refused($q$select public.save_cohort(current_setting('t.b')::uuid, 'Turma B', pg_temp.id(90), pg_temp.id(3), 1, true, 'active')$q$, '22023');
select pg_temp.refused($q$select public.set_person_access(pg_temp.id(1), 'suspended')$q$, '22023');
select pg_temp.refused($q$select public.set_person_role(pg_temp.id(11), 'admin')$q$, '22023');
do $$ declare r jsonb; begin
  perform public.save_cohort(current_setting('t.b')::uuid, 'Turma B', pg_temp.id(90), pg_temp.id(3), 3, false, 'active');
  perform public.move_student(pg_temp.id(11), current_setting('t.b')::uuid);
  r := public.person_record(pg_temp.id(11));
  if r->'class'->>'name' <> 'Turma B' or r->>'email' is null then raise exception 'Mudança de turma: %', r; end if;
  if (select count(*) from public.open_questions() where cohort = 'Turma B') <> 1 then raise exception 'Conversa ficou para trás'; end if;
  perform public.move_student(pg_temp.id(12), null);
  r := public.admin_panel(7);
  if (r->'queue'->>'waiting')::int <> 1 or (r->'queue'->>'questions')::int <> 1 or jsonb_array_length(r->'series') <> 7 or (r->'now'->>'studying')::int < 1 then raise exception 'Painel: %', r; end if;
  if jsonb_array_length(public.people_directory()) < 7 then raise exception 'Lista de pessoas'; end if;
  perform public.save_class_rules(true, 2, null);
  if (public.admin_panel(7)->'queue'->>'waiting')::int <> 1 then raise exception 'Aluno retirado voltou sozinho'; end if;
  -- Turma B está fechada para entrada, então a volta acontece na primeira turma.
  if public.place_student_now(pg_temp.id(12)) <> current_setting('t.a')::uuid then raise exception 'Entrada manual'; end if;
  -- Vínculo manual antigo também mantém uma turma por curso.
  perform public.move_student(pg_temp.id(14), null);
  perform public.add_cohort_member(current_setting('t.b')::uuid, pg_temp.id(12));
  if (select count(*) from public.cohort_students where student_id = pg_temp.id(12) and status <> 'left') <> 1 then raise exception 'Aluno em duas turmas'; end if;
  perform public.update_person(pg_temp.id(12), 'Aluna Dois da Silva', '21 90000-0000', 'Alemão', '2009-05-01');
  if public.person_record(pg_temp.id(12))->>'name' <> 'Aluna Dois da Silva' then raise exception 'Edição'; end if;
  perform public.set_person_access(pg_temp.id(2), 'suspended');
  if (public.admin_panel(7)->'queue'->>'no_teacher')::int <> 1 then raise exception 'Turma sem professor não apareceu'; end if;
  perform public.set_person_access(pg_temp.id(2), 'approved');
  perform public.set_person_role(pg_temp.id(13), 'teacher');
  if (select status from public.cohort_students where student_id = pg_temp.id(13)) <> 'left' then raise exception 'Mudança de perfil'; end if;
  if (public.person_record(pg_temp.id(3))->'work'->>'questions_waiting')::int <> 1 then raise exception 'Ficha do professor'; end if;
end $$;
select pg_temp.act(2);
select pg_temp.refused($q$select * from public.read_conversation(current_setting('t.talk')::uuid)$q$, '42501');

-- Suspenso perde o acesso na próxima batida.
select pg_temp.act(1);
select public.set_person_access(pg_temp.id(11), 'suspended');
select pg_temp.act(11);
do $$ begin if public.heartbeat()->>'status' <> 'suspended' or public.my_class()->>'state' <> 'waiting' then raise exception 'Suspensão'; end if; end $$;
reset role;
set local role anon;
select pg_temp.refused('select public.heartbeat()', '42501');
reset role;
select 'ensaio dos paineis ok' as resultado;
rollback;
