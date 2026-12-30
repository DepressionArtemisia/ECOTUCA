-- Curso completo: atividades com correção no banco, prova, conclusão, certificado, materiais e mensagens.
-- Aplicar depois de 20261129_inscricoes_email.sql, com backup feito. Pode ser executado de novo.
-- Compatível com a versão anterior da interface: só acrescenta colunas, tabelas e funções.
begin;

-- 1. Catálogo -------------------------------------------------------------------------------------
alter table public.learning_tracks
  add column if not exists sequential boolean not null default false,
  add column if not exists certificate_enabled boolean not null default false;

alter table public.lessons
  add column if not exists kind text not null default 'lesson',
  add column if not exists passing_score int not null default 70,
  add column if not exists retry_minutes int not null default 0;
alter table public.lessons drop constraint if exists lessons_kind_check;
alter table public.lessons add constraint lessons_kind_check
  check (kind in ('lesson', 'review', 'exam', 'project') and passing_score between 0 and 100 and retry_minutes between 0 and 10080);

create table if not exists public.lesson_activities (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  type text not null check (type in ('single_choice', 'multiple_choice', 'true_false', 'ordering', 'matching',
    'classify', 'fill_blank', 'scenario', 'checklist', 'reflection', 'open_text')),
  title text not null,
  prompt text,
  config jsonb not null default '{}'::jsonb,
  is_required boolean not null default true,
  requires_review boolean not null default false check (not requires_review or type = 'open_text'),
  min_score int not null default 60 check (min_score between 0 and 100),
  is_critical boolean not null default false,
  order_index int not null default 0,
  is_active boolean not null default true
);

-- O gabarito fica em tabela própria, sem nenhuma permissão para as contas da plataforma.
create table if not exists public.activity_keys (
  activity_id uuid primary key references public.lesson_activities(id) on delete cascade,
  answer jsonb not null default '{}'::jsonb,
  explanation text
);

create table if not exists public.activity_answers (
  activity_id uuid not null references public.lesson_activities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  answer jsonb not null,
  score numeric,
  result jsonb not null default '{}'::jsonb,
  status text not null default 'graded' check (status in ('graded', 'submitted', 'changes_requested', 'approved')),
  feedback text check (feedback is null or length(feedback) <= 5000),
  attempts int not null default 1,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  submitted_at timestamptz not null default clock_timestamp(),
  primary key (activity_id, user_id)
);

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  answers jsonb not null,
  results jsonb not null,
  score numeric not null,
  passed boolean not null,
  created_at timestamptz not null default clock_timestamp()
);

create table if not exists public.lesson_materials (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  kind text not null check (kind in ('pdf', 'audio', 'link')),
  title text not null check (length(btrim(title)) between 2 and 200),
  credit text,
  url text check (url is null or url ~ '^https://'),
  path text,
  transcript text,
  order_index int not null default 0,
  created_at timestamptz not null default now(),
  check ((kind = 'link' and url is not null) or (kind <> 'link' and path is not null))
);

alter table public.certificates
  add column if not exists holder_name text,
  add column if not exists track_title text,
  add column if not exists workload_hours numeric,
  add column if not exists revoked_at timestamptz;
create unique index if not exists certificates_one_valid_idx on public.certificates(user_id, track_id) where revoked_at is null;

alter table public.notifications add column if not exists href text;

create index if not exists lesson_activities_lesson_idx on public.lesson_activities(lesson_id, order_index);
create index if not exists activity_answers_user_idx on public.activity_answers(user_id);
create index if not exists activity_answers_pending_idx on public.activity_answers(submitted_at) where status = 'submitted';
create index if not exists exam_attempts_user_lesson_idx on public.exam_attempts(user_id, lesson_id, created_at desc);
create index if not exists lesson_materials_lesson_idx on public.lesson_materials(lesson_id, order_index);
create index if not exists lesson_materials_path_idx on public.lesson_materials(path);
create index if not exists learning_modules_track_idx on public.learning_modules(track_id, order_index);

alter table public.lesson_activities enable row level security;
alter table public.activity_keys enable row level security;
alter table public.activity_answers enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.lesson_materials enable row level security;

revoke all on public.lesson_activities, public.activity_keys, public.activity_answers,
  public.exam_attempts, public.lesson_materials from anon, authenticated;
grant select on public.lesson_activities, public.activity_answers, public.exam_attempts, public.lesson_materials to authenticated;
grant insert, update, delete on public.lesson_materials to authenticated;
grant all on public.lesson_activities, public.activity_keys, public.activity_answers,
  public.exam_attempts, public.lesson_materials to service_role;

create or replace function public.lesson_track(p_lesson uuid)
returns uuid language sql security definer set search_path = '' stable as $$
  select m.track_id from public.lessons l join public.learning_modules m on m.id = l.module_id where l.id = p_lesson
$$;

-- As subconsultas abaixo respeitam a política de aulas: só aparece o que a pessoa já pode abrir.
drop policy if exists "activities follow lesson" on public.lesson_activities;
create policy "activities follow lesson" on public.lesson_activities for select to authenticated
using (public.is_admin() or (is_active and exists (select 1 from public.lessons l where l.id = lesson_id)));

drop policy if exists "answers visible" on public.activity_answers;
create policy "answers visible" on public.activity_answers for select to authenticated
using (
  (user_id = auth.uid() and public.current_profile_role() = 'student')
  or exists (select 1 from public.lesson_activities a where a.id = activity_id and a.type = 'open_text'
    and (public.is_admin() or public.teaches_track_student(public.lesson_track(a.lesson_id), user_id)))
);

drop policy if exists "exam attempts visible" on public.exam_attempts;
create policy "exam attempts visible" on public.exam_attempts for select to authenticated
using (
  (user_id = auth.uid() and public.current_profile_role() = 'student') or public.is_admin()
  or public.teaches_track_student(public.lesson_track(lesson_id), user_id)
);

drop policy if exists "materials follow lesson" on public.lesson_materials;
create policy "materials follow lesson" on public.lesson_materials for select to authenticated
using (exists (select 1 from public.lessons l where l.id = lesson_id));
drop policy if exists "materials admin write" on public.lesson_materials;
create policy "materials admin write" on public.lesson_materials for all to authenticated
using (public.is_admin()) with check (public.is_admin());

update storage.buckets
set allowed_mime_types = array['application/pdf','image/png','image/jpeg','image/webp','audio/mpeg','audio/mp4','audio/x-m4a','audio/ogg']
where id = 'lesson-materials';
drop policy if exists "ECOTUCA lesson material reads" on storage.objects;
create policy "ECOTUCA lesson material reads" on storage.objects for select to authenticated
using (bucket_id = 'lesson-materials' and exists (select 1 from public.lesson_materials m where m.path = objects.name));

-- 2. Conclusão ------------------------------------------------------------------------------------
-- O navegador grava posição e tempo. Só as funções do banco marcam uma aula como concluída.
create or replace function public.guard_lesson_progress()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user <> 'authenticated' or public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.completed_at := null;
    new.status := 'in_progress';
    return new;
  end if;
  if new.user_id <> old.user_id or new.lesson_id <> old.lesson_id then
    raise insufficient_privilege using message = 'O registro de progresso pertence a uma aula';
  end if;
  new.completed_at := old.completed_at;
  if old.status in ('completed', 'awaiting_review') then
    new.status := old.status;
    new.progress_percent := 100;
  else
    new.status := 'in_progress';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_lesson_progress on public.lesson_progress;
create trigger guard_lesson_progress before insert or update on public.lesson_progress
for each row execute function public.guard_lesson_progress();

-- Em trilha sequencial, a aula abre quando as obrigatórias anteriores terminaram ou só esperam o professor.
create or replace function public.lesson_is_open(p_lesson uuid, p_user uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select not t.sequential
    or exists (select 1 from public.lesson_progress p where p.lesson_id = l.id and p.user_id = p_user
      and p.status in ('completed', 'awaiting_review'))
    or not exists (
      select 1 from public.lessons bl join public.learning_modules bm on bm.id = bl.module_id
      where bm.track_id = t.id and bl.status = 'published' and bl.is_required
        and (bm.order_index, bm.id, bl.order_index, bl.id) < (m.order_index, m.id, l.order_index, l.id)
        and not exists (select 1 from public.lesson_progress p where p.lesson_id = bl.id and p.user_id = p_user
          and p.status in ('completed', 'awaiting_review'))
    )
  from public.lessons l
  join public.learning_modules m on m.id = l.module_id
  join public.learning_tracks t on t.id = m.track_id
  where l.id = p_lesson
$$;

-- Confere perfil, matrícula, publicação e etapa. Interrompe a operação se algo faltar.
create or replace function public.require_open_lesson(p_lesson uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.current_profile_role() is distinct from 'student' or not exists (
    select 1 from public.lessons l join public.learning_modules m on m.id = l.module_id
    join public.learning_tracks t on t.id = m.track_id
    where l.id = p_lesson and l.status = 'published' and t.status = 'published' and public.can_read_learning_track(t.id)
  ) then
    raise insufficient_privilege using message = 'Aula indisponível para este perfil';
  end if;
  if not public.lesson_is_open(p_lesson, auth.uid()) then
    raise object_not_in_prerequisite_state using message = 'Conclua as aulas anteriores para abrir esta etapa';
  end if;
end;
$$;

-- 'missing': falta atividade. 'awaiting_review': só falta o professor. 'completed': pronta.
create or replace function public.lesson_state(p_lesson uuid, p_user uuid)
returns text language plpgsql security definer set search_path = '' stable as $$
declare lesson_kind text; missing boolean; waiting boolean;
begin
  select kind into lesson_kind from public.lessons where id = p_lesson;
  if lesson_kind = 'exam' then
    return case when exists (select 1 from public.exam_attempts where lesson_id = p_lesson and user_id = p_user and passed)
      then 'completed' else 'missing' end;
  end if;
  select
    coalesce(bool_or(r.activity_id is null or (a.type not in ('checklist', 'reflection', 'open_text') and coalesce(r.score, 0) < a.min_score)), false),
    coalesce(bool_or(a.requires_review and r.status is distinct from 'approved'), false)
  into missing, waiting
  from public.lesson_activities a
  left join public.activity_answers r on r.activity_id = a.id and r.user_id = p_user
  where a.lesson_id = p_lesson and a.is_active and a.is_required;
  return case when missing then 'missing' when waiting then 'awaiting_review' else 'completed' end;
end;
$$;

create or replace function public.store_lesson_state(p_lesson uuid, p_user uuid, p_state text)
returns void language sql security definer set search_path = '' as $$
  insert into public.lesson_progress as p (user_id, lesson_id, status, progress_percent, completed_at, last_watched_at)
  values (p_user, p_lesson, p_state, 100, case when p_state = 'completed' then now() end, now())
  on conflict (user_id, lesson_id) do update
    set status = excluded.status, progress_percent = 100, completed_at = excluded.completed_at,
      last_watched_at = coalesce(p.last_watched_at, now()), updated_at = now()
    where p.status is distinct from 'completed'
$$;

create or replace function public.complete_lesson(p_lesson uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare state text;
begin
  perform public.require_open_lesson(p_lesson);
  state := public.lesson_state(p_lesson, auth.uid());
  if state <> 'missing' then perform public.store_lesson_state(p_lesson, auth.uid(), state); end if;
  return state;
end;
$$;

-- 3. Correção -------------------------------------------------------------------------------------
create or replace function public.plain_text(p_value text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(btrim(translate(lower(coalesce(p_value, '')),
    'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'), E' \t\n.,;:!?"''()'), '\s+', ' ', 'g')
$$;

create or replace function public.grade_activity(p_type text, p_config jsonb, p_key jsonb, p_answer jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  items jsonb := '{}'::jsonb; total numeric := 0; points numeric := 0;
  entry record; ok boolean; node jsonb; choice jsonb; step text; steps int := 0; choice_key jsonb;
begin
  if p_type = 'single_choice' then
    ok := coalesce(p_answer->>'choice' = p_key->>'correct', false);
    return jsonb_build_object('score', case when ok then 100 else 0 end,
      'items', case when p_answer->>'choice' is null then '{}'::jsonb else jsonb_build_object(p_answer->>'choice', ok) end)
      || case when p_key->'feedback' ? (p_answer->>'choice') then jsonb_build_object('note', p_key->'feedback'->(p_answer->>'choice')) else '{}'::jsonb end;

  elsif p_type = 'multiple_choice' then
    select count(*) into total from jsonb_array_elements_text(p_key->'correct');
    for entry in select distinct value from jsonb_array_elements_text(coalesce(p_answer->'choices', '[]')) loop
      ok := p_key->'correct' ? entry.value;
      points := points + case when ok then 1 else -1 end;
      items := items || jsonb_build_object(entry.value, ok);
    end loop;

  elsif p_type in ('true_false', 'matching', 'classify') then
    for entry in select key, value from jsonb_each(p_key->case when p_type = 'true_false' then 'values' else 'pairs' end) loop
      ok := coalesce(p_answer->case when p_type = 'true_false' then 'values' else 'pairs' end->entry.key = entry.value, false);
      total := total + 1; points := points + ok::int; items := items || jsonb_build_object(entry.key, ok);
    end loop;

  elsif p_type = 'ordering' then
    for entry in select value, ordinality from jsonb_array_elements_text(p_key->'order') with ordinality loop
      ok := coalesce(p_answer->'order'->>(entry.ordinality::int - 1) = entry.value, false);
      total := total + 1; points := points + ok::int;
      items := items || jsonb_build_object(coalesce(p_answer->'order'->>(entry.ordinality::int - 1), entry.value), ok);
    end loop;

  elsif p_type = 'fill_blank' then
    for entry in select key, value from jsonb_each(p_key->'blanks') loop
      ok := exists (select 1 from jsonb_array_elements_text(entry.value) accepted
        where public.plain_text(accepted) = public.plain_text(p_answer->'blanks'->>entry.key));
      total := total + 1; points := points + ok::int; items := items || jsonb_build_object(entry.key, ok);
    end loop;

  elsif p_type = 'scenario' then
    -- Percorre o caso a partir do início: o caminho enviado precisa existir e chegar a um desfecho.
    select value into node from jsonb_array_elements(p_config->'nodes') where value->>'id' = p_config->>'start';
    for step in select value from jsonb_array_elements_text(coalesce(p_answer->'path', '[]')) loop
      steps := steps + 1;
      select value into choice from jsonb_array_elements(coalesce(node->'choices', '[]')) where value->>'id' = step;
      if choice is null or steps > 50 then raise invalid_parameter_value using message = 'Caminho inválido no caso'; end if;
      choice_key := p_key->'choices'->step;
      total := total + 1; points := points + coalesce((choice_key->>'score')::numeric, 0);
      items := items || jsonb_build_object(step, coalesce(choice_key, '{}'::jsonb));
      select value into node from jsonb_array_elements(p_config->'nodes') where value->>'id' = choice->>'next';
    end loop;
    if total = 0 or jsonb_array_length(coalesce(node->'choices', '[]')) > 0 then
      raise invalid_parameter_value using message = 'Siga o caso até o desfecho';
    end if;
  else
    raise invalid_parameter_value using message = 'Atividade sem correção automática';
  end if;
  return jsonb_build_object('score', case when total > 0 then round(greatest(points, 0) / total * 100) else 0 end, 'items', items);
end;
$$;

create or replace function public.submit_activity(p_activity uuid, p_answer jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  target public.lesson_activities%rowtype; key_row public.activity_keys%rowtype; saved public.activity_answers%rowtype;
  graded jsonb := '{}'::jsonb; new_status text := 'graded'; words int; body text;
begin
  if p_answer is null or jsonb_typeof(p_answer) <> 'object' or length(p_answer::text) > 60000 then
    raise invalid_parameter_value using message = 'Resposta inválida';
  end if;
  select * into target from public.lesson_activities where id = p_activity and is_active;
  if not found then raise insufficient_privilege using message = 'Atividade indisponível'; end if;
  perform public.require_open_lesson(target.lesson_id);
  if exists (select 1 from public.lessons where id = target.lesson_id and kind = 'exam') then
    raise invalid_parameter_value using message = 'As questões da prova são enviadas juntas';
  end if;

  if target.type in ('reflection', 'open_text') then
    body := btrim(coalesce(p_answer->>'text', ''));
    words := coalesce(array_length(regexp_split_to_array(nullif(body, ''), '\s+'), 1), 0);
    if words < greatest(1, coalesce((target.config->>'min_words')::int, 1)) then
      raise invalid_parameter_value using message = format('Escreva pelo menos %s palavras', greatest(1, coalesce((target.config->>'min_words')::int, 1)));
    end if;
    if length(body) > 20000 then raise invalid_parameter_value using message = 'O texto passou de 20 mil caracteres'; end if;
    p_answer := jsonb_build_object('text', body);
    if target.type = 'open_text' then new_status := 'submitted'; end if;
  elsif target.type = 'checklist' then
    if exists (select 1 from jsonb_array_elements(target.config->'items') i where not coalesce(p_answer->'checked' ? (i->>'id'), false)) then
      raise invalid_parameter_value using message = 'Marque todos os itens para concluir';
    end if;
  else
    select * into key_row from public.activity_keys where activity_id = p_activity;
    graded := public.grade_activity(target.type, target.config, key_row.answer, p_answer);
  end if;
  if key_row.activity_id is null then select * into key_row from public.activity_keys where activity_id = p_activity; end if;
  if key_row.explanation is not null then graded := graded || jsonb_build_object('explanation', key_row.explanation); end if;

  -- Vale a melhor nota. Resposta aprovada pelo professor não muda mais.
  insert into public.activity_answers as r (activity_id, user_id, answer, score, result, status)
  values (p_activity, auth.uid(), p_answer, (graded->>'score')::numeric, graded, new_status)
  on conflict (activity_id, user_id) do update
    set answer = excluded.answer, result = excluded.result, status = excluded.status,
      score = greatest(r.score, excluded.score), attempts = r.attempts + 1, submitted_at = clock_timestamp()
    where r.status <> 'approved'
  returning * into saved;
  if not found then raise invalid_parameter_value using message = 'Esta resposta já foi aprovada pelo professor'; end if;

  return graded || jsonb_build_object('status', saved.status, 'attempts', saved.attempts, 'best', saved.score,
    -- A parte do aluno está feita. Se a resposta exige avaliação, a etapa fica à espera do professor.
    'done', target.type in ('checklist', 'reflection', 'open_text')
      or coalesce(saved.score >= target.min_score, false));
end;
$$;

create or replace function public.submit_exam(p_lesson uuid, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  exam public.lessons%rowtype; question record; graded jsonb; results jsonb := '{}'::jsonb;
  total int := 0; points numeric := 0; final_score numeric; did_pass boolean; last_try timestamptz; notes jsonb := '{}'::jsonb; missed_critical int := 0;
begin
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 200000 then
    raise invalid_parameter_value using message = 'Respostas inválidas';
  end if;
  perform public.require_open_lesson(p_lesson);
  -- Uma tentativa por vez, mesmo com clique duplo ou duas abas.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || p_lesson::text, 0));
  select * into exam from public.lessons where id = p_lesson and kind = 'exam';
  if not found then raise invalid_parameter_value using message = 'Esta aula não é uma prova'; end if;
  if exists (select 1 from public.exam_attempts where lesson_id = p_lesson and user_id = auth.uid() and passed) then
    raise invalid_parameter_value using message = 'Você já foi aprovado nesta prova';
  end if;
  select max(created_at) into last_try from public.exam_attempts where lesson_id = p_lesson and user_id = auth.uid();
  if last_try + make_interval(mins => exam.retry_minutes) > clock_timestamp() then
    raise invalid_parameter_value using message = 'Aguarde o intervalo de revisão antes de tentar de novo';
  end if;

  for question in
    select a.id, a.type, a.config, a.is_critical, a.min_score, k.answer, k.explanation from public.lesson_activities a
    join public.activity_keys k on k.activity_id = a.id
    where a.lesson_id = p_lesson and a.is_active order by a.order_index
  loop
    if question.type = 'scenario' and coalesce(jsonb_array_length(p_answers->question.id::text->'path'), 0) = 0 then
      graded := '{"score": 0, "items": {}}'::jsonb;
    else
      graded := public.grade_activity(question.type, question.config, question.answer, coalesce(p_answers->question.id::text, '{}'::jsonb));
    end if;
    total := total + 1; points := points + (graded->>'score')::numeric;
    if question.is_critical and (graded->>'score')::numeric < question.min_score then
      missed_critical := missed_critical + 1; graded := graded || '{"critical": true}'::jsonb;
    end if;
    results := results || jsonb_build_object(question.id::text, graded);
    if question.explanation is not null then notes := notes || jsonb_build_object(question.id::text, question.explanation); end if;
  end loop;
  if total = 0 then raise invalid_parameter_value using message = 'A prova ainda não tem questões'; end if;

  final_score := round(points / total);
  -- Questão crítica de segurança reprova sozinha, mesmo com média suficiente.
  did_pass := final_score >= exam.passing_score and missed_critical = 0;
  if did_pass then
    -- A explicação de cada questão só aparece depois da aprovação.
    select jsonb_object_agg(key, value || case when notes ? key then jsonb_build_object('explanation', notes->key) else '{}'::jsonb end)
      into results from jsonb_each(results);
  end if;
  insert into public.exam_attempts (lesson_id, user_id, answers, results, score, passed)
    values (p_lesson, auth.uid(), p_answers, results, final_score, did_pass);
  if did_pass then perform public.store_lesson_state(p_lesson, auth.uid(), 'completed'); end if;
  return jsonb_build_object('score', final_score, 'passed', did_pass, 'missed_critical', missed_critical, 'results', results);
end;
$$;

-- 4. Avaliação do professor e acompanhamento da turma ---------------------------------------------
create or replace function public.pending_activity_reviews()
returns table (activity_id uuid, student_id uuid, student text, track text, lesson text, activity text,
  prompt text, criteria jsonb, body text, attempts int, blocks_completion boolean, submitted_at timestamptz)
language sql security definer set search_path = '' stable as $$
  select a.id, r.user_id, p.full_name, t.title, l.title, a.title, a.prompt, a.config->'criteria',
    r.answer->>'text', r.attempts, a.requires_review, r.submitted_at
  from public.activity_answers r
  join public.lesson_activities a on a.id = r.activity_id and a.type = 'open_text'
  join public.lessons l on l.id = a.lesson_id
  join public.learning_modules m on m.id = l.module_id
  join public.learning_tracks t on t.id = m.track_id
  join public.profiles p on p.id = r.user_id
  where r.status = 'submitted' and (public.is_admin() or public.teaches_track_student(t.id, r.user_id))
  order by a.requires_review desc, r.submitted_at
  limit 50
$$;

create or replace function public.review_activity(p_activity uuid, p_student uuid, p_decision text, p_note text, p_version timestamptz)
returns boolean language plpgsql security definer set search_path = '' as $$
declare target_lesson uuid; target_title text; state text;
begin
  if p_decision is null or p_decision not in ('approved', 'changes_requested')
     or (p_decision = 'changes_requested' and nullif(btrim(p_note), '') is null) or length(p_note) > 5000 then
    raise invalid_parameter_value using message = 'Informe uma decisão e, ao pedir revisão, uma orientação';
  end if;
  select a.lesson_id, a.title into target_lesson, target_title from public.lesson_activities a where a.id = p_activity;
  if target_lesson is null or not (public.is_admin() or public.teaches_track_student(public.lesson_track(target_lesson), p_student)) then
    raise insufficient_privilege using message = 'Sem permissão para avaliar esta resposta';
  end if;
  update public.activity_answers set status = p_decision, feedback = nullif(btrim(p_note), ''), reviewed_by = auth.uid(), reviewed_at = now()
    where activity_id = p_activity and user_id = p_student and status = 'submitted' and submitted_at = p_version;
  if not found then return false; end if;

  if p_decision = 'approved' and exists (select 1 from public.lesson_progress
    where lesson_id = target_lesson and user_id = p_student and status = 'awaiting_review') then
    state := public.lesson_state(target_lesson, p_student);
    if state = 'completed' then perform public.store_lesson_state(target_lesson, p_student, state); end if;
  end if;
  insert into public.notifications (user_id, title, message, type, href) values (p_student,
    case when p_decision = 'approved' then 'Resposta aprovada' else 'Seu professor pediu uma revisão' end,
    target_title, 'activity_review', '/app/aluno/aulas/' || target_lesson);
  return true;
end;
$$;

create or replace function public.cohort_progress(p_cohort uuid)
returns table (student_id uuid, student text, completed bigint, awaiting bigint, total bigint,
  exam_score numeric, last_activity timestamptz, certificate text)
language sql security definer set search_path = '' stable as $$
  select p.id, p.full_name, coalesce(s.completed, 0), coalesce(s.awaiting, 0), coalesce(s.total, 0), s.exam_score, s.last_activity,
    (select c.certificate_number from public.certificates c where c.user_id = p.id and c.track_id = co.track_id and c.revoked_at is null limit 1)
  from public.cohorts co
  join public.cohort_students cs on cs.cohort_id = co.id and cs.status in ('active', 'finished')
  join public.profiles p on p.id = cs.student_id
  left join lateral (
    select count(*) filter (where lp.status = 'completed') completed, count(*) filter (where lp.status = 'awaiting_review') awaiting,
      count(*) total, max(greatest(lp.last_watched_at, lp.completed_at)) last_activity,
      (select round(avg(best)) from (select max(e.score) best from public.exam_attempts e
        where e.user_id = p.id and public.lesson_track(e.lesson_id) = co.track_id group by e.lesson_id) x) exam_score
    from public.lessons l join public.learning_modules m on m.id = l.module_id
    left join public.lesson_progress lp on lp.lesson_id = l.id and lp.user_id = p.id
    where m.track_id = co.track_id and l.status = 'published'
  ) s on true
  where co.id = p_cohort and (public.is_admin() or public.is_cohort_teacher(co.id))
  order by p.full_name
$$;

-- 5. Certificado ----------------------------------------------------------------------------------
create or replace function public.issue_certificate(p_track uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare track public.learning_tracks%rowtype; student_name text; certificate uuid; total int; pending int;
begin
  if public.current_profile_role() is distinct from 'student' or not public.can_read_learning_track(p_track) then
    raise insufficient_privilege using message = 'Trilha indisponível para este perfil';
  end if;
  select * into track from public.learning_tracks where id = p_track and status = 'published' and certificate_enabled;
  if not found then raise invalid_parameter_value using message = 'Esta trilha não emite certificado'; end if;
  select id into certificate from public.certificates where user_id = auth.uid() and track_id = p_track order by revoked_at nulls first limit 1;
  if certificate is not null then
    if exists (select 1 from public.certificates where id = certificate and revoked_at is not null) then
      raise invalid_parameter_value using message = 'O certificado foi cancelado. Fale com a coordenação';
    end if;
    return certificate;
  end if;

  select count(*), count(*) filter (where p.status is distinct from 'completed') into total, pending
  from public.lessons l join public.learning_modules m on m.id = l.module_id
  left join public.lesson_progress p on p.lesson_id = l.id and p.user_id = auth.uid()
  where m.track_id = p_track and l.status = 'published' and l.is_required;
  if total = 0 or pending > 0 then
    raise object_not_in_prerequisite_state using message = 'Conclua todas as etapas obrigatórias para receber o certificado';
  end if;

  select btrim(full_name) into student_name from public.profiles where id = auth.uid();
  insert into public.certificates (user_id, track_id, certificate_number, holder_name, track_title, workload_hours)
  values (auth.uid(), p_track,
    'ECO-' || to_char(now(), 'YYYY') || '-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 12)),
    student_name, track.title, nullif(track.estimated_hours, 0))
  on conflict do nothing returning id into certificate;
  if certificate is null then
    select id into certificate from public.certificates where user_id = auth.uid() and track_id = p_track and revoked_at is null;
    return certificate;
  end if;
  update public.track_enrollments set status = 'completed', progress_percent = 100, completed_at = now()
    where user_id = auth.uid() and track_id = p_track;
  insert into public.notifications (user_id, title, message, type, href)
    values (auth.uid(), 'Seu certificado está pronto', track.title, 'certificate', '/app/aluno/certificados/' || certificate);
  return certificate;
end;
$$;

-- Conferência pública por código. Devolve só o que está impresso no certificado.
create or replace function public.verify_certificate(p_code text)
returns table (holder_name text, track_title text, workload_hours numeric, issued_at timestamptz, revoked boolean)
language sql security definer set search_path = '' stable as $$
  select c.holder_name, c.track_title, c.workload_hours, c.issued_at, c.revoked_at is not null
  from public.certificates c where c.certificate_number = upper(btrim(p_code)) and c.holder_name is not null
$$;

-- Corrige o nome no perfil e nos certificados já emitidos. Contas da coordenação ficam de fora.
create or replace function public.correct_holder_name(p_user uuid, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise insufficient_privilege using message = 'Apenas a coordenação corrige nomes'; end if;
  if length(btrim(coalesce(p_name, ''))) not between 3 and 160 then raise invalid_parameter_value using message = 'Informe o nome completo'; end if;
  update public.profiles set full_name = btrim(p_name), updated_at = now() where id = p_user and role not in ('admin', 'super_admin');
  if not found then raise invalid_parameter_value using message = 'Perfil não encontrado ou sem permissão de alteração'; end if;
  update public.certificates set holder_name = btrim(p_name) where user_id = p_user;
end;
$$;

create or replace function public.set_certificate_revoked(p_certificate uuid, p_revoked boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise insufficient_privilege using message = 'Apenas a coordenação cancela certificados'; end if;
  update public.certificates set revoked_at = case when p_revoked then now() end where id = p_certificate;
end;
$$;

-- 6. Mensagens ------------------------------------------------------------------------------------
-- member_id é o aluno ou o professor atendido. A coordenação acompanha todas as conversas.
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  audience text not null check (audience in ('teacher', 'admin')),
  cohort_id uuid references public.cohorts(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete set null,
  subject text not null check (length(btrim(subject)) between 3 and 160),
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default clock_timestamp(),
  check (audience = 'admin' or cohort_id is not null)
);
create table if not exists public.conversation_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  body text not null check (length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default clock_timestamp()
);
create table if not exists public.conversation_reads (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  read_at timestamptz not null default clock_timestamp(),
  primary key (conversation_id, user_id)
);
create index if not exists conversations_member_idx on public.conversations(member_id, last_message_at desc);
create index if not exists conversations_cohort_idx on public.conversations(cohort_id, last_message_at desc);
create index if not exists conversations_recent_idx on public.conversations(last_message_at desc);
create index if not exists conversation_messages_thread_idx on public.conversation_messages(conversation_id, created_at);
create index if not exists conversation_messages_author_idx on public.conversation_messages(author_id, created_at desc);

-- Leitura e escrita passam só pelas funções abaixo.
alter table public.conversations enable row level security;
alter table public.conversation_messages enable row level security;
alter table public.conversation_reads enable row level security;
revoke all on public.conversations, public.conversation_messages, public.conversation_reads from anon, authenticated;
grant all on public.conversations, public.conversation_messages, public.conversation_reads to service_role;

create or replace function public.can_access_conversation(p_conversation uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select exists (select 1 from public.conversations c where c.id = p_conversation and (
    public.is_admin() or (c.member_id = auth.uid() and public.has_approved_profile())
    or (c.audience = 'teacher' and public.is_cohort_teacher(c.cohort_id))))
$$;

create or replace function public.send_message(p_conversation uuid, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare target public.conversations%rowtype; link text := '/app/mensagens?conversa=' || p_conversation;
begin
  if not public.can_access_conversation(p_conversation) then
    raise insufficient_privilege using message = 'Conversa indisponível para este perfil';
  end if;
  if length(btrim(coalesce(p_body, ''))) not between 1 and 5000 then
    raise invalid_parameter_value using message = 'Escreva uma mensagem de até 5 mil caracteres';
  end if;
  if (select count(*) from public.conversation_messages where author_id = auth.uid() and created_at > now() - interval '1 minute') >= 10 then
    raise invalid_parameter_value using message = 'Muitas mensagens seguidas. Aguarde um minuto';
  end if;
  select * into target from public.conversations where id = p_conversation for update;
  insert into public.conversation_messages (conversation_id, author_id, body) values (p_conversation, auth.uid(), btrim(p_body));
  update public.conversations set last_message_at = clock_timestamp() where id = p_conversation;
  insert into public.conversation_reads (conversation_id, user_id) values (p_conversation, auth.uid())
    on conflict (conversation_id, user_id) do update set read_at = clock_timestamp();

  -- Um aviso por conversa enquanto a pessoa não abrir.
  insert into public.notifications (user_id, title, message, type, href)
  select r.id, 'Nova mensagem', target.subject, 'message', link from (
    select target.member_id as id where target.member_id <> auth.uid()
    union
    select ct.teacher_id from public.cohort_teachers ct
      where target.member_id = auth.uid() and target.audience = 'teacher' and ct.cohort_id = target.cohort_id
    union
    select p.id from public.profiles p
      where target.member_id = auth.uid() and target.audience = 'admin' and p.role in ('admin', 'super_admin') and p.status = 'approved'
  ) r
  where r.id <> auth.uid()
    and not exists (select 1 from public.notifications n where n.user_id = r.id and n.href = link and n.read_at is null);
end;
$$;

create or replace function public.start_conversation(p_audience text, p_subject text, p_body text,
  p_cohort uuid default null, p_member uuid default null, p_lesson uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare my_role text := public.current_profile_role(); target uuid; conversation uuid; allowed boolean := false;
begin
  if my_role = 'student' then
    target := auth.uid();
    allowed := p_audience = 'admin' or (p_audience = 'teacher' and public.is_cohort_student(p_cohort)
      and exists (select 1 from public.cohort_teachers where cohort_id = p_cohort));
  elsif my_role = 'teacher' then
    if p_audience = 'admin' then target := auth.uid(); allowed := true;
    else
      target := p_member;
      allowed := public.is_cohort_teacher(p_cohort) and exists (
        select 1 from public.cohort_students where cohort_id = p_cohort and student_id = p_member and status in ('active', 'finished'));
    end if;
  elsif public.is_admin() then
    p_audience := 'admin'; target := p_member;
    allowed := exists (select 1 from public.profiles where id = p_member and status = 'approved' and role in ('student', 'teacher'));
  end if;
  if not coalesce(allowed, false) then raise insufficient_privilege using message = 'Escolha um destinatário da sua turma ou a coordenação'; end if;
  if length(btrim(coalesce(p_subject, ''))) not between 3 and 160 then
    raise invalid_parameter_value using message = 'Informe um assunto com pelo menos três letras';
  end if;
  insert into public.conversations (member_id, audience, cohort_id, lesson_id, subject)
    values (target, p_audience, case when p_audience = 'teacher' then p_cohort end,
      case when p_lesson is not null and (my_role <> 'student' or public.can_read_learning_track(public.lesson_track(p_lesson))) then p_lesson end,
      btrim(p_subject))
    returning id into conversation;
  perform public.send_message(conversation, p_body);
  return conversation;
end;
$$;

create or replace function public.list_conversations()
returns table (id uuid, subject text, audience text, cohort text, lesson text, member text, member_role text,
  mine boolean, last_body text, last_message_at timestamptz, unread boolean)
language sql security definer set search_path = '' stable as $$
  select c.id, c.subject, c.audience, co.name, l.title, p.full_name, p.role, c.member_id = auth.uid(),
    (select left(m.body, 140) from public.conversation_messages m where m.conversation_id = c.id order by m.created_at desc limit 1),
    c.last_message_at, c.last_message_at > coalesce(r.read_at, '-infinity')
  from public.conversations c
  join public.profiles p on p.id = c.member_id
  left join public.cohorts co on co.id = c.cohort_id
  left join public.lessons l on l.id = c.lesson_id
  left join public.conversation_reads r on r.conversation_id = c.id and r.user_id = auth.uid()
  where public.can_access_conversation(c.id)
  order by c.last_message_at desc
  limit 100
$$;

create or replace function public.read_conversation(p_conversation uuid)
returns table (id uuid, author text, author_role text, mine boolean, body text, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_access_conversation(p_conversation) then
    raise insufficient_privilege using message = 'Conversa indisponível para este perfil';
  end if;
  insert into public.conversation_reads (conversation_id, user_id) values (p_conversation, auth.uid())
    on conflict (conversation_id, user_id) do update set read_at = clock_timestamp();
  update public.notifications n set read_at = now()
    where n.user_id = auth.uid() and n.href = '/app/mensagens?conversa=' || p_conversation and n.read_at is null;
  return query select x.id, x.author, x.author_role, x.mine, x.body, x.created_at from (
    select m.id, coalesce(p.full_name, 'Conta encerrada') as author, p.role as author_role,
      coalesce(m.author_id = auth.uid(), false) as mine, m.body, m.created_at
    from public.conversation_messages m left join public.profiles p on p.id = m.author_id
    where m.conversation_id = p_conversation order by m.created_at desc limit 200) x order by x.created_at;
end;
$$;

-- Para quem cada perfil pode escrever, sem abrir a lista de cadastros.
create or replace function public.message_contacts()
returns table (cohort_id uuid, cohort text, member_id uuid, name text, kind text)
language sql security definer set search_path = '' stable as $$
  select c.id, c.name, null::uuid, string_agg(p.full_name, ', ' order by p.full_name), 'teacher'
    from public.cohorts c join public.cohort_teachers ct on ct.cohort_id = c.id join public.profiles p on p.id = ct.teacher_id
    where public.is_cohort_student(c.id) group by c.id
  union all
  select c.id, c.name, p.id, p.full_name, 'student'
    from public.cohorts c join public.cohort_students cs on cs.cohort_id = c.id and cs.status in ('active', 'finished')
    join public.profiles p on p.id = cs.student_id where public.is_cohort_teacher(c.id)
  union all
  select null, null, p.id, p.full_name, p.role from public.profiles p
    where public.is_admin() and p.status = 'approved' and p.role in ('student', 'teacher')
  order by 2 nulls last, 4
$$;

-- 7. Importação e publicação ----------------------------------------------------------------------
create or replace function public.course_ref(p_track text, p_ref text)
returns uuid language sql immutable set search_path = '' as $$ select md5('ecotuca:' || p_track || ':' || p_ref)::uuid $$;

create or replace function public.import_course(p_package jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  track jsonb := p_package->'track'; track_ref text := p_package->'track'->>'ref'; v_track uuid;
  module record; lesson record; activity record; material record;
  v_module uuid; v_lesson uuid; v_activity uuid; lesson_kind text; duplicated text;
  kept_lessons uuid[] := '{}'; kept_activities uuid[]; kept_links uuid[];
  n_modules int := 0; n_activities int := 0; n_archived int; n_draft int;
begin
  if not public.is_admin() then raise insufficient_privilege using message = 'Apenas a coordenação importa cursos'; end if;
  if p_package->>'format' is distinct from 'ecotuca-course/1' or nullif(track_ref, '') is null or nullif(btrim(track->>'title'), '') is null
     or jsonb_typeof(p_package->'modules') is distinct from 'array' then
    raise invalid_parameter_value using message = 'Arquivo fora do formato ecotuca-course/1';
  end if;
  select ref into duplicated from (
    select m->>'ref' ref from jsonb_array_elements(p_package->'modules') m
    union all select l->>'ref' from jsonb_array_elements(p_package->'modules') m, jsonb_array_elements(m->'lessons') l
    union all select a->>'ref' from jsonb_array_elements(p_package->'modules') m, jsonb_array_elements(m->'lessons') l,
      jsonb_array_elements(coalesce(l->'activities', '[]')) a
    union all select a->>'ref' from jsonb_array_elements(p_package->'modules') m, jsonb_array_elements(m->'lessons') l,
      jsonb_array_elements(coalesce(l->'materials', '[]')) a
  ) refs group by ref having count(*) > 1 or ref is null limit 1;
  if found then raise invalid_parameter_value using message = 'Identificador "ref" ausente ou repetido: ' || coalesce(duplicated, '(vazio)'); end if;

  v_track := public.course_ref(track_ref, 'track');
  insert into public.learning_tracks as t (id, title, description, category, difficulty, estimated_hours, sequential, certificate_enabled, status, created_by)
  values (v_track, track->>'title', track->>'description', track->>'category', track->>'difficulty',
    coalesce((track->>'estimated_hours')::numeric, 0), coalesce((track->>'sequential')::boolean, true),
    coalesce((track->>'certificate')::boolean, false), 'draft', auth.uid())
  on conflict (id) do update set title = excluded.title, description = excluded.description, category = excluded.category,
    difficulty = excluded.difficulty, estimated_hours = excluded.estimated_hours, sequential = excluded.sequential,
    certificate_enabled = excluded.certificate_enabled;

  for module in select value as v, ordinality as pos from jsonb_array_elements(p_package->'modules') with ordinality loop
    n_modules := n_modules + 1;
    v_module := public.course_ref(track_ref, module.v->>'ref');
    insert into public.learning_modules (id, track_id, title, description, order_index)
    values (v_module, v_track, module.v->>'title', module.v->>'description', module.pos * 10)
    on conflict (id) do update set title = excluded.title, description = excluded.description, order_index = excluded.order_index;

    for lesson in select value as v, ordinality as pos from jsonb_array_elements(module.v->'lessons') with ordinality loop
      v_lesson := public.course_ref(track_ref, lesson.v->>'ref');
      lesson_kind := coalesce(lesson.v->>'kind', 'lesson');
      kept_lessons := kept_lessons || v_lesson;
      insert into public.lessons as l (id, module_id, title, description, content, kind, passing_score, retry_minutes,
        video_provider, video_id, video_duration_seconds, duration_minutes, order_index, is_required, status)
      values (v_lesson, v_module, lesson.v->>'title', lesson.v->>'description', lesson.v->>'content', lesson_kind,
        coalesce((lesson.v->>'passing_score')::int, 70), coalesce((lesson.v->>'retry_minutes')::int, 0),
        case when nullif(lesson.v->>'video_id', '') is not null then 'youtube' end, nullif(lesson.v->>'video_id', ''),
        (lesson.v->>'video_duration_seconds')::int, coalesce((lesson.v->>'duration_minutes')::int, 0),
        lesson.pos * 10, coalesce((lesson.v->>'required')::boolean, true), 'draft')
      on conflict (id) do update set module_id = excluded.module_id, title = excluded.title, description = excluded.description,
        content = excluded.content, kind = excluded.kind, passing_score = excluded.passing_score, retry_minutes = excluded.retry_minutes,
        video_provider = excluded.video_provider, video_id = excluded.video_id, video_duration_seconds = excluded.video_duration_seconds,
        duration_minutes = excluded.duration_minutes, order_index = excluded.order_index, is_required = excluded.is_required,
        status = case when l.status = 'archived' then 'draft' else l.status end;

      kept_activities := '{}';
      for activity in select value as v, ordinality as pos from jsonb_array_elements(coalesce(lesson.v->'activities', '[]')) with ordinality loop
        n_activities := n_activities + 1;
        v_activity := public.course_ref(track_ref, activity.v->>'ref');
        kept_activities := kept_activities || v_activity;
        if lesson_kind = 'exam' and activity.v->>'type' in ('checklist', 'reflection', 'open_text') then
          raise invalid_parameter_value using message = 'A prova só aceita correção automática: ' || (activity.v->>'ref');
        end if;
        if activity.v->>'type' not in ('checklist', 'reflection', 'open_text') and coalesce(activity.v->'answer', '{}') = '{}'::jsonb then
          raise invalid_parameter_value using message = 'Atividade sem gabarito: ' || (activity.v->>'ref');
        end if;
        insert into public.lesson_activities (id, lesson_id, type, title, prompt, config, is_required, requires_review, min_score, is_critical, order_index, is_active)
        values (v_activity, v_lesson, activity.v->>'type', activity.v->>'title', activity.v->>'prompt', coalesce(activity.v->'config', '{}'),
          coalesce((activity.v->>'required')::boolean, true), coalesce((activity.v->>'requires_review')::boolean, false),
          coalesce((activity.v->>'min_score')::int, 60), coalesce((activity.v->>'critical')::boolean, false), activity.pos * 10, true)
        on conflict (id) do update set lesson_id = excluded.lesson_id, type = excluded.type, title = excluded.title, prompt = excluded.prompt,
          config = excluded.config, is_required = excluded.is_required, requires_review = excluded.requires_review,
          min_score = excluded.min_score, is_critical = excluded.is_critical, order_index = excluded.order_index, is_active = true;
        insert into public.activity_keys (activity_id, answer, explanation)
        values (v_activity, coalesce(activity.v->'answer', '{}'), activity.v->>'explanation')
        on conflict (activity_id) do update set answer = excluded.answer, explanation = excluded.explanation;
      end loop;
      update public.lesson_activities a set is_active = false where a.lesson_id = v_lesson and a.is_active and a.id <> all (kept_activities);

      kept_links := '{}';
      for material in select value as v, ordinality as pos from jsonb_array_elements(coalesce(lesson.v->'materials', '[]')) with ordinality loop
        kept_links := kept_links || public.course_ref(track_ref, material.v->>'ref');
        insert into public.lesson_materials (id, lesson_id, kind, title, credit, url, order_index)
        values (public.course_ref(track_ref, material.v->>'ref'), v_lesson, 'link', material.v->>'title', material.v->>'credit', material.v->>'url', material.pos * 10)
        on conflict (id) do update set lesson_id = excluded.lesson_id, title = excluded.title, credit = excluded.credit,
          url = excluded.url, order_index = excluded.order_index;
      end loop;
      -- Arquivos anexados pelo painel são preservados. Só os links vêm do pacote.
      delete from public.lesson_materials x where x.lesson_id = v_lesson and x.kind = 'link' and x.id <> all (kept_links);
    end loop;
  end loop;

  update public.lessons l set status = 'archived' from public.learning_modules m
    where m.id = l.module_id and m.track_id = v_track and l.status <> 'archived' and l.id <> all (kept_lessons);
  get diagnostics n_archived = row_count;
  select count(*) into n_draft from public.lessons where id = any (kept_lessons) and status = 'draft';
  return jsonb_build_object('track_id', v_track, 'modules', n_modules, 'lessons', coalesce(array_length(kept_lessons, 1), 0),
    'activities', n_activities, 'archived', n_archived, 'draft', n_draft);
end;
$$;

create or replace function public.set_track_published(p_track uuid, p_published boolean)
returns int language plpgsql security definer set search_path = '' as $$
declare visible int;
begin
  if not public.is_admin() then raise insufficient_privilege using message = 'Apenas a coordenação publica cursos'; end if;
  if p_published then
    update public.lessons l set status = 'published' from public.learning_modules m
      where m.id = l.module_id and m.track_id = p_track and l.status = 'draft';
  end if;
  update public.learning_tracks set status = case when p_published then 'published' else 'draft' end where id = p_track;
  select count(*) into visible from public.lessons l join public.learning_modules m on m.id = l.module_id
    where m.track_id = p_track and l.status = 'published';
  return visible;
end;
$$;

-- 8. Permissões das funções -----------------------------------------------------------------------
revoke execute on function
  public.lesson_track(uuid), public.guard_lesson_progress(), public.lesson_is_open(uuid, uuid), public.require_open_lesson(uuid),
  public.lesson_state(uuid, uuid), public.store_lesson_state(uuid, uuid, text), public.complete_lesson(uuid), public.plain_text(text),
  public.grade_activity(text, jsonb, jsonb, jsonb), public.submit_activity(uuid, jsonb), public.submit_exam(uuid, jsonb),
  public.pending_activity_reviews(), public.review_activity(uuid, uuid, text, text, timestamptz), public.cohort_progress(uuid),
  public.issue_certificate(uuid), public.verify_certificate(text), public.correct_holder_name(uuid, text),
  public.set_certificate_revoked(uuid, boolean), public.can_access_conversation(uuid), public.send_message(uuid, text),
  public.start_conversation(text, text, text, uuid, uuid, uuid), public.list_conversations(), public.read_conversation(uuid),
  public.message_contacts(), public.course_ref(text, text), public.import_course(jsonb), public.set_track_published(uuid, boolean)
from public, anon, authenticated;
grant execute on function
  public.lesson_track(uuid), public.complete_lesson(uuid), public.submit_activity(uuid, jsonb), public.submit_exam(uuid, jsonb),
  public.pending_activity_reviews(), public.review_activity(uuid, uuid, text, text, timestamptz), public.cohort_progress(uuid),
  public.issue_certificate(uuid), public.correct_holder_name(uuid, text), public.set_certificate_revoked(uuid, boolean),
  public.send_message(uuid, text), public.start_conversation(text, text, text, uuid, uuid, uuid), public.list_conversations(),
  public.read_conversation(uuid), public.message_contacts(), public.import_course(jsonb), public.set_track_published(uuid, boolean)
to authenticated;
grant execute on function public.verify_certificate(text) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
