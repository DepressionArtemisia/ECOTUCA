-- Ensaio do curso completo. Rodar só em base isolada, depois de 20261230_curso_completo.sql.
-- Todos os registros são revertidos no fim.
begin;
-- A entrada automática em turmas tem ensaio próprio em rehearsal-paineis.sql.
insert into public.system_settings (key, value) values ('turmas', '{"auto": false}') on conflict (key) do update set value = excluded.value;
insert into auth.users (id, email) values
  ('a0000001-0000-4000-8000-000000000001', 'admin@curso.invalid'), ('a0000002-0000-4000-8000-000000000002', 'prof@curso.invalid'),
  ('a0000003-0000-4000-8000-000000000003', 'outroprof@curso.invalid'), ('a0000004-0000-4000-8000-000000000004', 'aluna@curso.invalid'),
  ('a0000005-0000-4000-8000-000000000005', 'fora@curso.invalid');
insert into public.profiles (id, full_name, email, role, status) values
  ('a0000001-0000-4000-8000-000000000001', 'Coordenação', 'admin@curso.invalid', 'admin', 'approved'),
  ('a0000002-0000-4000-8000-000000000002', 'Professora Ensaio', 'prof@curso.invalid', 'teacher', 'approved'),
  ('a0000003-0000-4000-8000-000000000003', 'Professor de Fora', 'outroprof@curso.invalid', 'teacher', 'approved'),
  ('a0000004-0000-4000-8000-000000000004', 'Aluna de Ensaio', 'aluna@curso.invalid', 'student', 'approved'),
  ('a0000005-0000-4000-8000-000000000005', 'Aluno sem Matrícula', 'fora@curso.invalid', 'student', 'approved');

-- Falha quando a operação não é recusada com o código esperado.
create function pg_temp.refused(command text, expected text) returns void language plpgsql as $$
begin
  begin execute command; exception when others then
    if sqlstate = expected then return; end if;
    raise exception 'Erro inesperado em [%]: % %', command, sqlstate, sqlerrm;
  end;
  raise exception 'Deveria ter sido recusado: %', command;
end $$;
create function pg_temp.act(who int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', format('a000000%s-0000-4000-8000-00000000000%s', who, who), true) $$;
create function pg_temp.r(ref text) returns uuid language sql as $$ select md5('ecotuca:ensaio:' || ref)::uuid $$;
create temp table pkg as select $pkg${"format": "ecotuca-course/1", "track": {"ref": "ensaio", "title": "Curso de ensaio", "description": "Curso fictício", "estimated_hours": 10, "sequential": true, "certificate": true}, "modules": [{"ref": "m1", "title": "Módulo 1", "lessons": [{"ref": "a1", "title": "Aula de texto", "content": "## Oi", "duration_minutes": 5, "materials": [{"ref": "l1", "kind": "link", "title": "Fonte", "url": "https://example.org"}], "activities": [{"ref": "q1", "type": "single_choice", "title": "Q", "config": {"options": [{"id": "a", "text": "A"}, {"id": "b", "text": "B"}]}, "answer": {"correct": "a", "feedback": {"b": "Quase"}}, "explanation": "Porque A"}, {"ref": "q2", "type": "ordering", "title": "O", "config": {"items": [{"id": "a", "text": "A"}, {"id": "b", "text": "B"}]}, "answer": {"order": ["b", "a"]}}, {"ref": "q3", "type": "fill_blank", "title": "F", "config": {"text": "A {{1}}."}, "answer": {"blanks": {"1": ["Misericórdia"]}}}, {"ref": "q4", "type": "scenario", "title": "S", "config": {"start": "n1", "nodes": [{"id": "n1", "text": "x", "choices": [{"id": "c1", "text": "1", "next": "n2"}, {"id": "c2", "text": "2", "next": "n2"}]}, {"id": "n2", "text": "fim", "choices": []}]}, "answer": {"choices": {"c1": {"score": 1, "feedback": "Boa"}, "c2": {"score": 0, "feedback": "Ruim"}}}}, {"ref": "q5", "type": "checklist", "title": "C", "config": {"items": [{"id": "a", "text": "A"}]}}, {"ref": "q6", "type": "reflection", "title": "R", "config": {"min_words": 2}}]}, {"ref": "p1", "kind": "project", "title": "Projeto", "activities": [{"ref": "pj", "type": "open_text", "title": "Roteiro", "requires_review": true, "config": {"min_words": 3}}]}, {"ref": "e1", "kind": "exam", "title": "Prova", "passing_score": 50, "activities": [{"ref": "e1q1", "type": "multiple_choice", "title": "M", "config": {"options": [{"id": "a", "text": "A"}, {"id": "b", "text": "B"}, {"id": "c", "text": "C"}]}, "answer": {"correct": ["a", "b"]}}, {"ref": "e1q2", "type": "true_false", "title": "V", "critical": true, "min_score": 100, "config": {"statements": [{"id": "1", "text": "x"}]}, "answer": {"values": {"1": true}}, "explanation": "E"}]}]}]}$pkg$::jsonb as body;
grant select on pkg to authenticated;

set local role authenticated;
-- Importação: só a coordenação, sem duplicar ao repetir.
select pg_temp.act(4);
select pg_temp.refused('select public.import_course(body) from pkg', '42501');
select pg_temp.act(1);
select pg_temp.refused($q$select public.import_course(jsonb_set(body, '{modules,0,lessons,1,ref}', '"a1"')) from pkg$q$, '22023');
select public.import_course(body) from pkg;
do $$ declare r jsonb; begin
  select public.import_course(body) into r from pkg;
  if (r->>'lessons')::int <> 3 or (r->>'draft')::int <> 3 or (select count(*) from public.lessons where module_id = pg_temp.r('m1')) <> 3 then raise exception 'Importação repetida: %', r; end if;
  if public.set_track_published(pg_temp.r('track'), true) <> 3 then raise exception 'Publicação incompleta'; end if;
end $$;
insert into public.cohorts (id, name, track_id, status) values ('a1000001-0000-4000-8000-000000000001', 'Turma de ensaio', pg_temp.r('track'), 'active');
select public.add_cohort_member('a1000001-0000-4000-8000-000000000001', 'a0000002-0000-4000-8000-000000000002');
select public.add_cohort_member('a1000001-0000-4000-8000-000000000001', 'a0000004-0000-4000-8000-000000000004');
select pg_temp.refused('select * from public.activity_keys', '42501');

-- Aluno sem matrícula não vê nem responde.
select pg_temp.act(5);
do $$ begin if exists (select 1 from public.lessons) or exists (select 1 from public.lesson_activities) or exists (select 1 from public.lesson_materials) then raise exception 'Conteúdo aberto sem matrícula'; end if; end $$;
select pg_temp.refused($q$select public.submit_activity(pg_temp.r('q1'), '{"choice":"a"}')$q$, '42501');
select pg_temp.refused($q$select public.complete_lesson(pg_temp.r('a1'))$q$, '42501');

-- Aluna matriculada.
select pg_temp.act(4);
do $$ declare r jsonb; begin
  if (select count(*) from public.lesson_activities) <> 9 or (select count(*) from public.lesson_materials) <> 1 then raise exception 'Aluna não vê as atividades'; end if;
  -- Tentativa de se declarar concluída pela API.
  insert into public.lesson_progress (user_id, lesson_id, status, completed_at) values (auth.uid(), pg_temp.r('a1'), 'completed', now());
  update public.lesson_progress set status = 'completed', completed_at = now();
  if exists (select 1 from public.lesson_progress where completed_at is not null or status = 'completed') then raise exception 'Aluna concluiu a aula pela API'; end if;
  if public.complete_lesson(pg_temp.r('a1')) <> 'missing' then raise exception 'Aula concluída sem atividades'; end if;
  r := public.submit_activity(pg_temp.r('q1'), '{"choice":"b"}');
  if (r->>'done')::boolean or r->>'note' <> 'Quase' or r->>'explanation' <> 'Porque A' then raise exception 'Retorno errado: %', r; end if;
  r := public.submit_activity(pg_temp.r('q1'), '{"choice":"a"}');
  if not (r->>'done')::boolean then raise exception 'Acerto não contou: %', r; end if;
  r := public.submit_activity(pg_temp.r('q1'), '{"choice":"b"}');
  if (r->>'best')::numeric <> 100 then raise exception 'A melhor nota se perdeu: %', r; end if;
  if (public.submit_activity(pg_temp.r('q2'), '{"order":["b","a"]}')->>'score')::int <> 100 then raise exception 'Ordenação'; end if;
  if (public.submit_activity(pg_temp.r('q3'), '{"blanks":{"1":" misericordia. "}}')->>'score')::int <> 100 then raise exception 'Lacuna'; end if;
  if (public.submit_activity(pg_temp.r('q4'), '{"path":["c1"]}')->>'score')::int <> 100 then raise exception 'Caso'; end if;
  perform public.submit_activity(pg_temp.r('q5'), '{"checked":["a"]}');
  perform public.submit_activity(pg_temp.r('q6'), '{"text":"minha reflexão"}');
end $$;
select pg_temp.refused($q$select public.submit_activity(pg_temp.r('q4'), '{"path":["zz"]}')$q$, '22023');
select pg_temp.refused($q$select public.submit_activity(pg_temp.r('q4'), '{"path":[]}')$q$, '22023');
select pg_temp.refused($q$select public.submit_activity(pg_temp.r('q5'), '{}')$q$, '22023');
select pg_temp.refused($q$select public.submit_activity(pg_temp.r('q6'), '{"text":"uma"}')$q$, '22023');
select pg_temp.refused($q$select public.submit_activity(pg_temp.r('e1q1'), '{"choices":["a"]}')$q$, '55000');
select pg_temp.refused($q$select public.complete_lesson(pg_temp.r('p1'))$q$, '55000');
select pg_temp.refused($q$insert into public.activity_answers (activity_id, user_id, answer, score) values (pg_temp.r('pj'), auth.uid(), '{}', 100)$q$, '42501');
do $$ begin if public.complete_lesson(pg_temp.r('a1')) <> 'completed' then raise exception 'Aula não concluiu'; end if; end $$;
select pg_temp.refused($q$update public.lesson_progress set lesson_id = pg_temp.r('p1')$q$, '42501');

-- Projeto: espera o professor, libera a prova, e o certificado só sai com a aprovação.
do $$ begin
  perform public.submit_activity(pg_temp.r('pj'), '{"text":"um roteiro pequeno"}');
  if public.complete_lesson(pg_temp.r('p1')) <> 'awaiting_review' then raise exception 'Projeto não ficou à espera'; end if;
end $$;
do $$ declare r jsonb; begin
  r := public.submit_exam(pg_temp.r('e1'), jsonb_build_object(pg_temp.r('e1q1')::text, '{"choices":["a","b"]}'::jsonb, pg_temp.r('e1q2')::text, '{"values":{"1":false}}'::jsonb));
  if (r->>'passed')::boolean or (r->>'missed_critical')::int <> 1 or r::text like '%explanation%' then raise exception 'Questão crítica não reprovou: %', r; end if;
  r := public.submit_exam(pg_temp.r('e1'), jsonb_build_object(pg_temp.r('e1q2')::text, '{"values":{"1":true}}'::jsonb));
  if not (r->>'passed')::boolean or (r->>'score')::int <> 50 then raise exception 'Prova: %', r; end if;
end $$;
select pg_temp.refused($q$select public.submit_exam(pg_temp.r('e1'), '{}')$q$, '22023');
select pg_temp.refused($q$select public.issue_certificate(pg_temp.r('track'))$q$, '55000');

-- Mensagens.
select set_config('t.talk', public.start_conversation('teacher', 'Dúvida da aula', 'Oi, professora', 'a1000001-0000-4000-8000-000000000001', null, pg_temp.r('a1'))::text, true);
select set_config('t.adm', public.start_conversation('admin', 'Dúvida geral', 'Oi, coordenação')::text, true);
select pg_temp.refused($q$select * from public.conversation_messages$q$, '42501');
select pg_temp.act(5);
select pg_temp.refused($q$select * from public.read_conversation(current_setting('t.talk')::uuid)$q$, '42501');
select pg_temp.refused($q$select public.start_conversation('teacher', 'Invasão', 'oi', 'a1000001-0000-4000-8000-000000000001')$q$, '42501');
select pg_temp.act(3);
select pg_temp.refused($q$select public.send_message(current_setting('t.talk')::uuid, 'oi')$q$, '42501');
do $$ begin if exists (select 1 from public.list_conversations()) or exists (select 1 from public.pending_activity_reviews()) or exists (select 1 from public.cohort_progress('a1000001-0000-4000-8000-000000000001')) then raise exception 'Professor de fora vê a turma'; end if; end $$;
select pg_temp.refused($q$select public.review_activity(pg_temp.r('pj'), 'a0000004-0000-4000-8000-000000000004', 'approved', null, now())$q$, '42501');

select pg_temp.act(2);
do $$ declare v timestamptz; begin
  if (select count(*) from public.list_conversations() where unread) <> 1 then raise exception 'Professora não recebeu a conversa certa'; end if;
  if (select count(*) from public.notifications where read_at is null and type = 'message') <> 1 then raise exception 'Aviso de mensagem'; end if;
  if (select count(*) from public.read_conversation(current_setting('t.talk')::uuid)) <> 1 then raise exception 'Leitura'; end if;
  if exists (select 1 from public.notifications where read_at is null and type = 'message') or exists (select 1 from public.list_conversations() where unread) then raise exception 'Conversa lida continua nova'; end if;
  perform public.send_message(current_setting('t.talk')::uuid, 'Oi, aluna');
  if exists (select 1 from public.activity_answers where activity_id = pg_temp.r('q6')) then raise exception 'Professora lê o diário'; end if;
  select submitted_at into v from public.pending_activity_reviews() where body = 'um roteiro pequeno';
  if not public.review_activity(pg_temp.r('pj'), 'a0000004-0000-4000-8000-000000000004', 'changes_requested', 'Detalhe mais', v) then raise exception 'Pedido de revisão'; end if;
end $$;
select pg_temp.act(4);
do $$ begin
  if (select count(*) from public.list_conversations() where unread) <> 1 then raise exception 'Resposta não chegou'; end if;
  perform public.submit_activity(pg_temp.r('pj'), '{"text":"um roteiro bem maior"}');
end $$;
select pg_temp.act(2);
do $$ declare v timestamptz; begin
  select submitted_at into v from public.pending_activity_reviews();
  if public.review_activity(pg_temp.r('pj'), 'a0000004-0000-4000-8000-000000000004', 'approved', '', v - interval '1 second') then raise exception 'Versão antiga aprovada'; end if;
  if not public.review_activity(pg_temp.r('pj'), 'a0000004-0000-4000-8000-000000000004', 'approved', '', v) then raise exception 'Aprovação'; end if;
  if (select completed from public.cohort_progress('a1000001-0000-4000-8000-000000000001')) <> 3 then raise exception 'Progresso da turma'; end if;
end $$;

-- Certificado.
select pg_temp.act(4);
do $$ begin if (select count(*) from public.lesson_progress where status = 'completed') <> 3 then raise exception 'Etapas concluídas'; end if; end $$;
select pg_temp.refused($q$select public.submit_activity(pg_temp.r('pj'), '{"text":"mudar depois de aprovado"}')$q$, '22023');
do $$ begin
  if public.issue_certificate(pg_temp.r('track')) <> public.issue_certificate(pg_temp.r('track')) then raise exception 'Certificado duplicado'; end if;
  if (select count(*) from public.certificates where holder_name = 'Aluna de Ensaio' and workload_hours = 10) <> 1 then raise exception 'Dados do certificado'; end if;
end $$;
select set_config('t.code', (select certificate_number from public.certificates), true), set_config('t.cert', (select id::text from public.certificates), true);
select pg_temp.refused($q$select public.correct_holder_name('a0000004-0000-4000-8000-000000000004', 'Outra Pessoa')$q$, '42501');
reset role; set local role anon;
do $$ begin
  if (select holder_name from public.verify_certificate(lower(current_setting('t.code')))) <> 'Aluna de Ensaio' then raise exception 'Conferência pública'; end if;
  if exists (select 1 from public.verify_certificate('ECO-2026-000')) then raise exception 'Código inválido aceito'; end if;
end $$;
select pg_temp.refused('select * from public.lesson_activities', '42501');
select pg_temp.refused('select * from public.list_conversations()', '42501');
reset role; set local role authenticated;
select pg_temp.act(1);
do $$ begin
  if (select count(*) from public.list_conversations()) <> 2 then raise exception 'Coordenação não acompanha as conversas'; end if;
  perform public.correct_holder_name('a0000004-0000-4000-8000-000000000004', 'Aluna de Ensaio da Silva');
  if (select holder_name from public.certificates where id = current_setting('t.cert')::uuid) <> 'Aluna de Ensaio da Silva' or (select full_name from public.profiles where id = 'a0000004-0000-4000-8000-000000000004') <> 'Aluna de Ensaio da Silva' then raise exception 'Correção de nome'; end if;
  perform public.set_certificate_revoked(current_setting('t.cert')::uuid, true);
  if not (select revoked from public.verify_certificate(current_setting('t.code'))) then raise exception 'Cancelamento'; end if;
  -- Aula retirada do pacote sai do ar e o progresso fica guardado.
  if (public.import_course((select body #- '{modules,0,lessons,1}' from pkg))->>'archived')::int <> 1 then raise exception 'Arquivamento'; end if;
end $$;
reset role;
select 'ensaio do curso ok' as resultado;
rollback;
