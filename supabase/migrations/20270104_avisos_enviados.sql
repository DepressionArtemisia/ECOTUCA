-- Avisos enviados: mostra à coordenação e ao professor quantas pessoas já leram.
-- Só acrescenta; pode ser aplicada mais de uma vez. Depende de 20270102_turmas_paineis.sql.
begin;

alter table public.admin_log add column if not exists audience text;
-- Liga cada cópia entregue ao registro do envio.
alter table public.notifications add column if not exists notice_id uuid references public.admin_log(id) on delete set null;
create index if not exists notifications_notice_idx on public.notifications(notice_id) where notice_id is not null;

create or replace function public.send_notice(p_to text, p_target uuid, p_title text, p_message text)
returns int language plpgsql security definer set search_path = '' as $$
declare sent int; reached text; notice uuid;
begin
  if not coalesce(public.is_admin() or (p_to = 'cohort' and public.is_cohort_teacher(p_target)), false) then
    raise insufficient_privilege using message = 'Você pode enviar avisos só para as suas turmas';
  end if;
  if p_to is null or p_to not in ('all', 'students', 'teachers', 'cohort', 'person') or (p_to in ('cohort', 'person') and p_target is null) then
    raise invalid_parameter_value using message = 'Escolha quem recebe o aviso';
  end if;
  if length(btrim(coalesce(p_title, ''))) not between 3 and 120 or length(btrim(coalesce(p_message, ''))) not between 1 and 1000 then
    raise invalid_parameter_value using message = 'Escreva um título e uma mensagem de até mil caracteres';
  end if;
  reached := case p_to when 'all' then 'Alunos e professores' when 'students' then 'Todos os alunos' when 'teachers' then 'Todos os professores'
    when 'cohort' then (select name from public.cohorts where id = p_target) else (select full_name from public.profiles where id = p_target) end;
  insert into public.admin_log (actor_id, subject_id, action, detail, audience)
    values (auth.uid(), p_target, 'notice_sent', 'Aviso "' || btrim(p_title) || '" para ' || coalesce(reached, 'ninguém'), reached) returning id into notice;
  insert into public.notifications (user_id, title, message, type, href, notice_id)
    select p.id, btrim(p_title), btrim(p_message), 'notice', '/app/notificacoes', notice from public.profiles p
    where p.status = 'approved' and p.id <> auth.uid() and case p_to
      when 'all' then p.role in ('student', 'teacher') when 'students' then p.role = 'student' when 'teachers' then p.role = 'teacher'
      when 'person' then p.id = p_target
      else exists (select 1 from public.cohort_students cs where cs.cohort_id = p_target and cs.student_id = p.id and cs.status = 'active') end;
  get diagnostics sent = row_count;
  if sent = 0 then delete from public.admin_log where id = notice; end if;
  return sent;
end;
$$;

-- Avisos já enviados. A coordenação vê todos; o professor, os das próprias turmas.
create or replace function public.sent_notices(p_cohort uuid default null)
returns table (id uuid, sent_at timestamptz, title text, message text, audience text, author text, recipients int, readers int)
language sql security definer set search_path = '' stable as $$
  select l.id, l.created_at, min(n.title), min(n.message), l.audience, a.full_name, count(*)::int, count(n.read_at)::int
  from public.admin_log l join public.notifications n on n.notice_id = l.id left join public.profiles a on a.id = l.actor_id
  where l.action = 'notice_sent' and (p_cohort is null or l.subject_id = p_cohort)
    and (public.is_admin() or (p_cohort is not null and public.is_cohort_teacher(p_cohort)))
  group by l.id, a.full_name order by l.created_at desc limit 30
$$;

revoke execute on function public.send_notice(text, uuid, text, text), public.sent_notices(uuid) from public, anon, authenticated;
grant execute on function public.send_notice(text, uuid, text, text), public.sent_notices(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
