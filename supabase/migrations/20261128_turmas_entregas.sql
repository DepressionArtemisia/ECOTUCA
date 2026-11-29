-- Turmas, matrícula por turma, atividades e entregas com devolutiva.
-- Aplicar depois de schema.sql, rls.sql e storage.sql, com backup feito.
-- Idempotente: pode ser executado de novo sem duplicar objetos.
begin;

create table if not exists public.cohorts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 3 and 120),
  track_id uuid references public.learning_tracks(id) on delete set null,
  starts_on date,
  ends_on date,
  status text not null default 'planned' check (status in ('planned', 'active', 'finished', 'archived')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

create table if not exists public.cohort_teachers (
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (cohort_id, teacher_id)
);

create table if not exists public.cohort_students (
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'paused', 'finished', 'left')),
  created_at timestamptz not null default now(),
  primary key (cohort_id, student_id)
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete set null,
  title text not null check (length(trim(title)) between 3 and 160),
  instructions text,
  due_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'published', 'closed')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  body text check (body is null or length(body) <= 20000),
  file_path text,
  status text not null default 'submitted' check (status in ('submitted', 'changes_requested', 'approved')),
  feedback text check (feedback is null or length(feedback) <= 5000),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (assignment_id, student_id)
);

create index if not exists cohorts_track_idx on public.cohorts(track_id);
create index if not exists cohort_teachers_teacher_idx on public.cohort_teachers(teacher_id);
create index if not exists cohort_students_student_idx on public.cohort_students(student_id);
create index if not exists assignments_cohort_status_idx on public.assignments(cohort_id, status, due_at);
create index if not exists submissions_student_idx on public.submissions(student_id);
create index if not exists submissions_assignment_status_idx on public.submissions(assignment_id, status);
create index if not exists lesson_progress_lesson_idx on public.lesson_progress(lesson_id);
create index if not exists track_enrollments_track_idx on public.track_enrollments(track_id);
create index if not exists certificates_user_idx on public.certificates(user_id);
create index if not exists notifications_user_created_idx on public.notifications(user_id, created_at desc);

-- Funções de vínculo. security definer evita recursão de RLS entre as tabelas de turma.
create or replace function public.is_cohort_teacher(target uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select exists (
    select 1 from public.cohort_teachers ct
    join public.profiles p on p.id = ct.teacher_id
    where ct.cohort_id = target and ct.teacher_id = auth.uid() and p.role = 'teacher' and p.status = 'approved'
  )
$$;

create or replace function public.is_cohort_student(target uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select exists (
    select 1 from public.cohort_students cs
    join public.profiles p on p.id = cs.student_id
    where cs.cohort_id = target and cs.student_id = auth.uid() and cs.status = 'active'
      and p.role = 'student' and p.status = 'approved'
  )
$$;

create or replace function public.teaches_student(student uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select exists (
    select 1 from public.cohort_students cs
    join public.cohort_teachers ct on ct.cohort_id = cs.cohort_id
    join public.profiles p on p.id = ct.teacher_id
    where cs.student_id = student and ct.teacher_id = auth.uid() and p.role = 'teacher' and p.status = 'approved'
  )
$$;

revoke execute on function public.is_cohort_teacher(uuid), public.is_cohort_student(uuid), public.teaches_student(uuid) from public;
grant execute on function public.is_cohort_teacher(uuid), public.is_cohort_student(uuid), public.teaches_student(uuid) to authenticated, service_role;

alter table public.cohorts enable row level security;
alter table public.cohort_teachers enable row level security;
alter table public.cohort_students enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;

revoke all on public.cohorts, public.cohort_teachers, public.cohort_students, public.assignments, public.submissions from anon, authenticated;
grant select on public.cohorts, public.cohort_teachers, public.cohort_students, public.assignments, public.submissions to authenticated;
grant insert, update, delete on public.cohorts, public.cohort_teachers, public.cohort_students to authenticated;
grant insert, update, delete on public.assignments to authenticated;
-- Aluno só escreve o conteúdo da própria entrega. A devolutiva passa pela função review_submission.
grant insert (id, assignment_id, student_id, body, file_path) on public.submissions to authenticated;
grant update (body, file_path, updated_at) on public.submissions to authenticated;
grant all on public.cohorts, public.cohort_teachers, public.cohort_students, public.assignments, public.submissions to service_role;

drop policy if exists "cohorts visible to members" on public.cohorts;
create policy "cohorts visible to members" on public.cohorts for select to authenticated
using (public.is_admin() or public.is_cohort_teacher(id) or public.is_cohort_student(id));
drop policy if exists "cohorts admin write" on public.cohorts;
create policy "cohorts admin write" on public.cohorts for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "cohort teachers visible" on public.cohort_teachers;
create policy "cohort teachers visible" on public.cohort_teachers for select to authenticated
using (public.is_admin() or teacher_id = auth.uid() or public.is_cohort_student(cohort_id));
drop policy if exists "cohort teachers admin write" on public.cohort_teachers;
create policy "cohort teachers admin write" on public.cohort_teachers for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "cohort students visible" on public.cohort_students;
create policy "cohort students visible" on public.cohort_students for select to authenticated
using (public.is_admin() or student_id = auth.uid() or public.is_cohort_teacher(cohort_id));
drop policy if exists "cohort students admin write" on public.cohort_students;
create policy "cohort students admin write" on public.cohort_students for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "assignments visible" on public.assignments;
create policy "assignments visible" on public.assignments for select to authenticated
using (public.is_admin() or public.is_cohort_teacher(cohort_id) or (status <> 'draft' and public.is_cohort_student(cohort_id)));
drop policy if exists "assignments teacher write" on public.assignments;
create policy "assignments teacher write" on public.assignments for all to authenticated
using (public.is_admin() or public.is_cohort_teacher(cohort_id))
with check (public.is_admin() or public.is_cohort_teacher(cohort_id));

drop policy if exists "submissions visible" on public.submissions;
create policy "submissions visible" on public.submissions for select to authenticated
using (
  student_id = auth.uid() or public.is_admin()
  or exists (select 1 from public.assignments a where a.id = assignment_id and public.is_cohort_teacher(a.cohort_id))
);
drop policy if exists "submissions student insert" on public.submissions;
create policy "submissions student insert" on public.submissions for insert to authenticated
with check (
  student_id = auth.uid()
  and exists (select 1 from public.assignments a where a.id = assignment_id and a.status = 'published' and public.is_cohort_student(a.cohort_id))
);
drop policy if exists "submissions student update" on public.submissions;
create policy "submissions student update" on public.submissions for update to authenticated
using (student_id = auth.uid() and status <> 'approved')
with check (
  student_id = auth.uid()
  and exists (select 1 from public.assignments a where a.id = assignment_id and a.status = 'published' and public.is_cohort_student(a.cohort_id))
);

-- Professor da turma acompanha o progresso dos seus alunos.
drop policy if exists "cohort teacher reads progress" on public.lesson_progress;
create policy "cohort teacher reads progress" on public.lesson_progress for select to authenticated
using (public.teaches_student(user_id));
drop policy if exists "cohort teacher reads enrollments" on public.track_enrollments;
create policy "cohort teacher reads enrollments" on public.track_enrollments for select to authenticated
using (public.teaches_student(user_id));
drop policy if exists "cohort teacher reads student profiles" on public.profiles;
create policy "cohort teacher reads student profiles" on public.profiles for select to authenticated
using (public.teaches_student(id));

-- Reenvio volta a entrega para análise.
create or replace function public.submissions_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and (new.body is distinct from old.body or new.file_path is distinct from old.file_path) then
    new.status := 'submitted';
  end if;
  return new;
end
$$;
drop trigger if exists submissions_touch on public.submissions;
create trigger submissions_touch before update on public.submissions
for each row execute function public.submissions_touch();

create or replace function public.review_submission(submission_id uuid, decision text, note text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  target_cohort uuid;
begin
  if decision not in ('approved', 'changes_requested') then raise exception 'Decisão inválida'; end if;
  if note is not null and length(note) > 5000 then raise exception 'Devolutiva muito longa'; end if;
  select a.cohort_id into target_cohort
  from public.submissions s join public.assignments a on a.id = s.assignment_id
  where s.id = submission_id;
  if target_cohort is null then raise exception 'Entrega não encontrada'; end if;
  if not (public.is_admin() or public.is_cohort_teacher(target_cohort)) then
    raise exception 'Sem permissão para revisar esta entrega';
  end if;
  update public.submissions
  set status = decision, feedback = note, reviewed_by = auth.uid(), reviewed_at = now()
  where id = submission_id;
  return true;
end
$$;
revoke execute on function public.review_submission(uuid, text, text) from public, anon;
grant execute on function public.review_submission(uuid, text, text) to authenticated;

commit;
