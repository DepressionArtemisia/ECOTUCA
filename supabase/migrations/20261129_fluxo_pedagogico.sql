-- Aplicar depois de 20261128_turmas_entregas.sql.
begin;

-- A fila mostra somente o nome necessário para a avaliação.
drop policy if exists "cohort teacher reads student profiles" on public.profiles;
drop policy if exists "cohort teacher reads enrollments" on public.track_enrollments;
drop policy if exists "cohort teacher reads progress" on public.lesson_progress;

-- Preserva o acompanhamento de progresso dentro da trilha e da turma.
create or replace function public.teaches_track_student(p_track uuid, p_student uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select exists (
    select 1 from public.cohorts c
    join public.cohort_students cs on cs.cohort_id = c.id
    where c.track_id = p_track and cs.student_id = p_student
      and cs.status in ('active', 'finished') and public.is_cohort_teacher(c.id)
  )
$$;
revoke execute on function public.teaches_track_student(uuid, uuid) from public, anon;
grant execute on function public.teaches_track_student(uuid, uuid) to authenticated;

create or replace function public.can_read_learning_track(p_track uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select case public.current_profile_role()
    when 'student' then exists (select 1 from public.track_enrollments
      where track_id = p_track and user_id = auth.uid())
    when 'teacher' then exists (select 1 from public.cohorts
      where track_id = p_track and public.is_cohort_teacher(id))
    else false
  end
$$;
revoke execute on function public.can_read_learning_track(uuid) from public, anon;
grant execute on function public.can_read_learning_track(uuid) to authenticated;
drop policy if exists "published tracks visible" on public.learning_tracks;
create policy "published tracks visible" on public.learning_tracks for select to authenticated
  using ((status = 'published' and public.can_read_learning_track(id)) or public.is_admin());

create policy "cohort teacher reads enrollments" on public.track_enrollments for select to authenticated
  using (public.teaches_track_student(track_id, user_id));
create policy "cohort teacher reads progress" on public.lesson_progress for select to authenticated
  using (exists (
    select 1 from public.lessons l join public.learning_modules m on m.id = l.module_id
    where l.id = lesson_id and public.teaches_track_student(m.track_id, user_id)
  ));

-- A coordenação vincula perfis aprovados. Uma matrícula em trilha prévia é preservada.
create or replace function public.add_cohort_member(p_cohort uuid, p_profile uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare member_role text; linked_track uuid;
begin
  if not public.is_admin() then raise insufficient_privilege using message = 'Apenas a coordenação pode vincular integrantes'; end if;
  select role into member_role from public.profiles where id = p_profile and status = 'approved' for share;
  if member_role is null or member_role not in ('teacher', 'student') then
    raise invalid_parameter_value using message = 'Escolha um perfil aprovado de aluno ou professor';
  end if;
  select track_id into linked_track from public.cohorts where id = p_cohort and status in ('active', 'planned') for share;
  if not found then raise invalid_parameter_value using message = 'Turma indisponível'; end if;

  if member_role = 'teacher' then
    insert into public.cohort_teachers (cohort_id, teacher_id) values (p_cohort, p_profile) on conflict do nothing;
  else
    insert into public.cohort_students (cohort_id, student_id) values (p_cohort, p_profile)
      on conflict (cohort_id, student_id) do update set status = 'active'
      where public.cohort_students.status in ('paused', 'left');
    if linked_track is not null then
      insert into public.track_enrollments (user_id, track_id) values (p_profile, linked_track)
        on conflict (user_id, track_id) do nothing;
    end if;
  end if;
end;
$$;

revoke insert (id, assignment_id, student_id, body, file_path), update (body, file_path, updated_at)
  on public.submissions from authenticated;
drop policy if exists "submissions student insert" on public.submissions;
drop policy if exists "submissions student update" on public.submissions;
drop policy if exists "submissions visible" on public.submissions;
create policy "submissions visible" on public.submissions for select to authenticated using (
  (student_id = auth.uid() and public.current_profile_role() = 'student') or public.is_admin()
  or exists (select 1 from public.assignments a where a.id = assignment_id and public.is_cohort_teacher(a.cohort_id))
);

create or replace function public.send_assignment(p_assignment uuid, p_body text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare target public.assignments%rowtype;
begin
  if p_body is null or length(btrim(p_body)) not between 1 and 20000 then
    raise invalid_parameter_value using message = 'Informe a resposta da atividade';
  end if;

  select * into target from public.assignments a
    where a.id = p_assignment and a.status = 'published' and public.is_cohort_student(a.cohort_id) for share;
  if not found then raise insufficient_privilege using message = 'Atividade indisponível para este perfil'; end if;

  if target.due_at is not null and target.due_at < now() then
    raise invalid_parameter_value using message = 'O prazo da atividade terminou';
  end if;

  insert into public.submissions (assignment_id, student_id, body)
    values (p_assignment, auth.uid(), btrim(p_body))
    on conflict (assignment_id, student_id) do update set body = excluded.body, status = 'submitted',
      submitted_at = clock_timestamp()
    where public.submissions.status = 'changes_requested'
      or (public.submissions.status = 'submitted' and public.submissions.body is distinct from excluded.body);
  return found or exists (select 1 from public.submissions where assignment_id = p_assignment
    and student_id = auth.uid() and status = 'submitted' and body = btrim(p_body));
end;
$$;

create or replace function public.pending_assignment_reviews(p_include_body boolean default false)
returns table (id uuid, assignment text, cohort_id uuid, cohort text, student text, submitted_at timestamptz, body text)
language sql security definer set search_path = '' stable as $$
  select s.id, a.title, c.id, c.name, p.full_name, s.submitted_at, case when p_include_body then s.body end
  from public.submissions s
  join public.assignments a on a.id = s.assignment_id
  join public.cohorts c on c.id = a.cohort_id
  join public.profiles p on p.id = s.student_id
  where s.status = 'submitted' and (public.is_admin() or public.is_cohort_teacher(c.id))
  order by s.submitted_at, s.id
  limit 50
$$;

drop function if exists public.review_submission(uuid, text, text);
create or replace function public.review_submission(submission_id uuid, decision text, note text, submission_version timestamptz default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare student uuid;
begin
  if decision is null or decision not in ('approved', 'changes_requested')
     or (decision = 'changes_requested' and nullif(btrim(note), '') is null)
     or length(note) > 5000 then
    raise invalid_parameter_value using message = 'Informe uma decisão e, ao pedir revisão, uma orientação';
  end if;

  update public.submissions s set status = decision, feedback = nullif(btrim(note), ''), reviewed_by = auth.uid(), reviewed_at = now()
  from public.assignments a
  where s.id = submission_id and a.id = s.assignment_id and s.status = 'submitted'
    and (submission_version is null or s.submitted_at = submission_version)
    and (public.is_admin() or public.is_cohort_teacher(a.cohort_id))
  returning s.student_id into student;
  if not found then return false; end if;

  insert into public.notifications (user_id, title, message, type)
    values (student, case when decision = 'approved' then 'Atividade aprovada' else 'Revise sua atividade' end,
      'Abra seu painel de atividades para consultar o retorno do professor.', 'assignment_review');
  return true;
end;
$$;

revoke execute on function public.add_cohort_member(uuid, uuid), public.send_assignment(uuid, text),
  public.pending_assignment_reviews(boolean), public.review_submission(uuid, text, text, timestamptz) from public, anon;
grant execute on function public.add_cohort_member(uuid, uuid), public.send_assignment(uuid, text),
  public.pending_assignment_reviews(boolean), public.review_submission(uuid, text, text, timestamptz) to authenticated;

notify pgrst, 'reload schema';
commit;
