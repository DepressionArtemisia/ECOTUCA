-- Turmas com entrada automática, tempo de estudo e dados dos painéis da coordenação e do professor.
-- Aplicar depois de 20261230_curso_completo.sql, com backup feito. Pode ser executado de novo.
-- Compatível com a versão anterior da interface: só acrescenta colunas, tabelas, gatilhos e funções.
begin;

-- 1. Tabelas --------------------------------------------------------------------------------------
alter table public.cohorts add column if not exists capacity int;
alter table public.cohorts add column if not exists intake_open boolean not null default true;
-- Turma que já passou de 30 mantém quem está nela.
update public.cohorts c set capacity = greatest(30, (select count(*) from public.cohort_students s where s.cohort_id = c.id and s.status <> 'left'))
  where c.capacity is null;
alter table public.cohorts alter column capacity set default 30, alter column capacity set not null;
alter table public.cohorts drop constraint if exists cohorts_capacity_check;
alter table public.cohorts add constraint cohorts_capacity_check check (capacity between 1 and 500);

create table if not exists public.user_presence (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete set null,
  last_seen_at timestamptz not null default clock_timestamp()
);
create table if not exists public.study_time (
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  day date not null,
  seconds int not null default 0,
  primary key (user_id, lesson_id, day)
);
create table if not exists public.admin_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  subject_id uuid,
  action text not null,
  detail text not null,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists study_time_day_idx on public.study_time(day);
create index if not exists admin_log_created_idx on public.admin_log(created_at desc);
create index if not exists admin_log_subject_idx on public.admin_log(subject_id, created_at desc);
create index if not exists lesson_progress_completed_idx on public.lesson_progress(completed_at) where completed_at is not null;

-- Leitura e escrita só pelas funções abaixo.
alter table public.user_presence enable row level security;
alter table public.study_time enable row level security;
alter table public.admin_log enable row level security;
revoke all on public.user_presence, public.study_time, public.admin_log from anon, authenticated;
grant all on public.user_presence, public.study_time, public.admin_log to service_role;

-- 2. Entrada na turma -----------------------------------------------------------------------------
insert into public.system_settings (key, value) values ('turmas', '{"auto": true, "capacity": 30, "track_id": null}')
  on conflict (key) do nothing;

create or replace function public.class_rule(p_name text)
returns text language sql security definer set search_path = '' stable as $$
  select value->>p_name from public.system_settings where key = 'turmas'
$$;

-- Curso que recebe os alunos novos: o escolhido pela coordenação ou o primeiro publicado, com preferência para o que dá certificado.
create or replace function public.class_track()
returns uuid language sql security definer set search_path = '' stable as $$
  select id from public.learning_tracks where status = 'published'
  order by (id::text = public.class_rule('track_id')) desc nulls last, certificate_enabled desc, order_index, id limit 1
$$;

-- O limite vale para qualquer caminho de entrada. A trava na linha da turma evita a 31ª vaga em entradas simultâneas.
create or replace function public.guard_cohort_capacity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare seats int; taken int;
begin
  if new.status = 'left' or (tg_op = 'UPDATE' and old.status <> 'left' and old.cohort_id = new.cohort_id) then return new; end if;
  select capacity into seats from public.cohorts where id = new.cohort_id for update;
  select count(*) into taken from public.cohort_students where cohort_id = new.cohort_id and status <> 'left' and student_id <> new.student_id;
  if taken >= seats then
    raise invalid_parameter_value using message = format('Esta turma já tem %s alunos, o limite dela. Aumente o limite ou escolha outra turma', taken);
  end if;
  return new;
end;
$$;
drop trigger if exists guard_cohort_capacity on public.cohort_students;
create trigger guard_cohort_capacity before insert or update on public.cohort_students
for each row execute function public.guard_cohort_capacity();

create or replace function public.notify_admins(p_title text, p_message text, p_href text)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, message, type, href)
  select id, p_title, p_message, 'class', p_href from public.profiles p
  where role in ('admin', 'super_admin') and status = 'approved'
    and not exists (select 1 from public.notifications n where n.user_id = p.id and n.read_at is null and n.title = p_title and n.href = p_href)
$$;

create or replace function public.write_log(p_subject uuid, p_action text, p_detail text)
returns void language sql security definer set search_path = '' as $$
  insert into public.admin_log (actor_id, subject_id, action, detail) values (auth.uid(), p_subject, p_action, p_detail)
$$;

-- Professor aprovado com menos alunos ativos no momento.
create or replace function public.next_teacher()
returns uuid language sql security definer set search_path = '' stable as $$
  select p.id from public.profiles p
  where p.role = 'teacher' and p.status = 'approved'
  order by (select count(*) from public.cohort_teachers ct join public.cohorts c on c.id = ct.cohort_id and c.status in ('active', 'planned')
      join public.cohort_students cs on cs.cohort_id = c.id and cs.status = 'active' where ct.teacher_id = p.id),
    (select count(*) from public.cohort_teachers ct where ct.teacher_id = p.id), p.created_at, p.id
  limit 1
$$;

create or replace function public.cohort_has_teacher(p_cohort uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select exists (select 1 from public.cohort_teachers ct join public.profiles p on p.id = ct.teacher_id
    where ct.cohort_id = p_cohort and p.role = 'teacher' and p.status = 'approved')
$$;

-- Troca o professor da turma e avisa quem precisa saber. null deixa a turma sem professor.
create or replace function public.assign_cohort_teacher(p_cohort uuid, p_teacher uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare teacher_name text; class_name text;
begin
  select name into class_name from public.cohorts where id = p_cohort for update;
  if p_teacher is not null then
    select full_name into teacher_name from public.profiles where id = p_teacher and role = 'teacher' and status = 'approved';
    if teacher_name is null then raise invalid_parameter_value using message = 'Escolha um professor com acesso liberado'; end if;
  end if;
  if p_teacher is not null and exists (select 1 from public.cohort_teachers where cohort_id = p_cohort and teacher_id = p_teacher)
    and (select count(*) from public.cohort_teachers where cohort_id = p_cohort) = 1 then return; end if;
  delete from public.cohort_teachers where cohort_id = p_cohort and teacher_id is distinct from p_teacher;
  if p_teacher is null then return; end if;
  insert into public.cohort_teachers (cohort_id, teacher_id) values (p_cohort, p_teacher) on conflict do nothing;
  insert into public.notifications (user_id, title, message, type, href)
    values (p_teacher, 'Você tem uma turma', class_name || ' agora é acompanhada por você.', 'class', '/app/professor/turmas/' || p_cohort);
  insert into public.notifications (user_id, title, message, type, href)
    select student_id, 'Conheça seu professor', teacher_name || ' acompanha a sua turma e responde às suas dúvidas.', 'class', '/app/mensagens?nova=1'
    from public.cohort_students where cohort_id = p_cohort and status = 'active';
end;
$$;

-- Coloca o aluno em uma turma com vaga. Repetir não duplica. Devolve a turma, ou null se ele ficou em espera.
-- Quem a coordenação tirou da turma só volta com p_force.
create or replace function public.place_student(p_student uuid, p_force boolean default false)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target uuid; track uuid; teacher uuid; student_name text; class_name text; class_number int; limit_now int;
begin
  -- Uma entrada por vez em toda a plataforma.
  perform pg_catalog.pg_advisory_xact_lock(9174, 1);
  select full_name into student_name from public.profiles where id = p_student and role = 'student' and status = 'approved';
  if not found then return null; end if;
  select cs.cohort_id into target from public.cohort_students cs join public.cohorts c on c.id = cs.cohort_id
    where cs.student_id = p_student and cs.status <> 'left' order by (c.status = 'active') desc, cs.created_at desc limit 1;
  if found then return target; end if;
  if not p_force and (coalesce(public.class_rule('auto'), 'true') <> 'true'
    or exists (select 1 from public.cohort_students where student_id = p_student)) then return null; end if;
  track := public.class_track();
  if track is null then return null; end if;

  select c.id, c.name into target, class_name from public.cohorts c
    where c.track_id = track and c.status in ('active', 'planned') and c.intake_open
      and (select count(*) from public.cohort_students s where s.cohort_id = c.id and s.status <> 'left') < c.capacity
    order by public.cohort_has_teacher(c.id) desc, (c.status = 'active') desc, c.created_at, c.id limit 1;
  if target is null then
    limit_now := coalesce(public.class_rule('capacity')::int, 30);
    select count(*) + 1 into class_number from public.cohorts;
    while exists (select 1 from public.cohorts where name = 'Turma ' || class_number) loop class_number := class_number + 1; end loop;
    class_name := 'Turma ' || class_number;
    insert into public.cohorts (name, track_id, status, capacity, starts_on)
      values (class_name, track, 'active', limit_now, (now() at time zone 'America/Sao_Paulo')::date) returning id into target;
    perform public.write_log(target, 'class_opened', class_name || ' aberta automaticamente para receber alunos novos');
  end if;
  if not public.cohort_has_teacher(target) then
    teacher := public.next_teacher();
    if teacher is not null then perform public.assign_cohort_teacher(target, teacher);
    else perform public.notify_admins('Há uma turma sem professor', class_name || ' recebe alunos e ainda não tem professor.', '/app/admin/turmas/' || target);
    end if;
  end if;

  insert into public.cohort_students (cohort_id, student_id) values (target, p_student)
    on conflict (cohort_id, student_id) do update set status = 'active';
  insert into public.track_enrollments (user_id, track_id) values (p_student, track) on conflict (user_id, track_id) do nothing;
  insert into public.notifications (user_id, title, message, type, href)
    values (p_student, 'Você entrou na ' || class_name, 'Seu curso já está aberto. Comece pela primeira aula.', 'class', '/app/aluno/trilhas/' || track);
  insert into public.notifications (user_id, title, message, type, href)
    select ct.teacher_id, 'Aluno novo na ' || class_name, student_name || ' entrou na sua turma.', 'class', '/app/professor/alunos/' || p_student
    from public.cohort_teachers ct where ct.cohort_id = target;
  return target;
end;
$$;

create or replace function public.place_waiting_students()
returns int language plpgsql security definer set search_path = '' as $$
declare person record; placed int := 0;
begin
  for person in select p.id from public.profiles p where p.role = 'student' and p.status = 'approved'
    and not exists (select 1 from public.cohort_students s where s.student_id = p.id) order by p.created_at, p.id loop
    if public.place_student(person.id) is not null then placed := placed + 1; end if;
  end loop;
  return placed;
end;
$$;

create or replace function public.cover_classes_without_teacher()
returns void language plpgsql security definer set search_path = '' as $$
declare class record; teacher uuid;
begin
  if coalesce(public.class_rule('auto'), 'true') <> 'true' then return; end if;
  for class in select c.id from public.cohorts c where c.status in ('active', 'planned') and c.track_id is not null
    and not public.cohort_has_teacher(c.id) order by c.created_at loop
    teacher := public.next_teacher();
    exit when teacher is null;
    perform public.assign_cohort_teacher(class.id, teacher);
  end loop;
end;
$$;

-- Uma falha aqui nunca impede o cadastro: a pessoa aparece em "sem turma" no painel.
create or replace function public.on_profile_approved()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Quem muda de perfil por qualquer caminho, como a inscrição de professor aprovada, devolve a vaga ou a turma antiga.
  if tg_op = 'UPDATE' and old.role <> new.role then
    if old.role = 'student' then update public.cohort_students set status = 'left' where student_id = new.id and status <> 'left'; end if;
    if old.role = 'teacher' then delete from public.cohort_teachers where teacher_id = new.id; end if;
  end if;
  if new.status <> 'approved' or (tg_op = 'UPDATE' and old.status = 'approved' and old.role = new.role) then return null; end if;
  begin
    if new.role = 'student' then perform public.place_student(new.id);
    elsif new.role = 'teacher' then perform public.cover_classes_without_teacher(); end if;
  exception when others then
    raise warning 'Entrada na turma falhou para %: % %', new.id, sqlstate, sqlerrm;
  end;
  return null;
end;
$$;
drop trigger if exists profile_enters_class on public.profiles;
create trigger profile_enters_class after insert or update of status, role on public.profiles
for each row execute function public.on_profile_approved();

create or replace function public.on_track_published()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    begin perform public.place_waiting_students();
    exception when others then raise warning 'Entrada de alunos em espera falhou: % %', sqlstate, sqlerrm; end;
  end if;
  return null;
end;
$$;
drop trigger if exists published_track_receives_students on public.learning_tracks;
create trigger published_track_receives_students after insert or update of status on public.learning_tracks
for each row execute function public.on_track_published();

create or replace function public.my_class()
returns jsonb language sql security definer set search_path = '' stable as $$
  select coalesce((
    select jsonb_build_object('state', 'placed', 'cohort_id', c.id, 'cohort', c.name, 'track_id', c.track_id,
      'classmates', (select count(*) - 1 from public.cohort_students s where s.cohort_id = c.id and s.status <> 'left'),
      'teachers', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.full_name) order by p.full_name)
        from public.cohort_teachers ct join public.profiles p on p.id = ct.teacher_id and p.status = 'approved' where ct.cohort_id = c.id), '[]'))
    from public.cohort_students cs join public.cohorts c on c.id = cs.cohort_id
    where cs.student_id = auth.uid() and cs.status <> 'left' and public.has_approved_profile()
    order by (c.status = 'active') desc, cs.created_at desc limit 1),
    jsonb_build_object('state', 'waiting', 'teachers', '[]'::jsonb))
$$;

-- 3. Presença e tempo de estudo -------------------------------------------------------------------
-- O navegador chama a cada 30 segundos com a aba visível. O tempo é medido pelo relógio do banco,
-- em uma aula por vez, então várias abas ou chamadas repetidas não aumentam a conta.
create or replace function public.heartbeat(p_lesson uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me record; previous public.user_presence%rowtype; spent int; moment timestamptz := clock_timestamp(); counted boolean := false;
begin
  select role, status into me from public.profiles where id = auth.uid();
  if not found then return jsonb_build_object('status', 'missing'); end if;
  if me.status = 'approved' then
    if p_lesson is not null and me.role = 'student' then counted := coalesce(public.can_read_learning_track(public.lesson_track(p_lesson)), false); end if;
    insert into public.user_presence (user_id, last_seen_at) values (auth.uid(), '-infinity') on conflict do nothing;
    select * into previous from public.user_presence where user_id = auth.uid() for update;
    if counted and previous.lesson_id = p_lesson and previous.last_seen_at > moment - interval '75 seconds' then
      spent := greatest(0, round(extract(epoch from moment - previous.last_seen_at)));
      insert into public.study_time as t (user_id, lesson_id, day, seconds)
        values (auth.uid(), p_lesson, (moment at time zone 'America/Sao_Paulo')::date, spent)
        on conflict (user_id, lesson_id, day) do update set seconds = t.seconds + excluded.seconds;
    end if;
    update public.user_presence set lesson_id = case when counted then p_lesson end, last_seen_at = moment where user_id = auth.uid();
  end if;
  return jsonb_build_object('status', me.status, 'role', me.role,
    'unread', (select count(*) from public.notifications where user_id = auth.uid() and read_at is null),
    'notice', (select jsonb_build_object('id', id, 'title', title, 'message', message, 'href', href, 'created_at', created_at)
      from public.notifications where user_id = auth.uid() and read_at is null order by created_at desc, id limit 1));
end;
$$;

-- 4. Ações da coordenação -------------------------------------------------------------------------
create or replace function public.require_admin()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise insufficient_privilege using message = 'Apenas a coordenação faz esta mudança'; end if;
end;
$$;

create or replace function public.save_cohort(p_cohort uuid, p_name text, p_track uuid, p_teacher uuid, p_capacity int,
  p_intake_open boolean, p_status text, p_starts date default null, p_ends date default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target uuid := p_cohort; taken int; before public.cohorts%rowtype;
begin
  perform public.require_admin();
  if length(btrim(coalesce(p_name, ''))) not between 3 and 120 then raise invalid_parameter_value using message = 'Dê à turma um nome com pelo menos três letras'; end if;
  if p_capacity is null or p_capacity not between 1 and 500 then raise invalid_parameter_value using message = 'O limite da turma vai de 1 a 500 alunos'; end if;
  if p_status is null or p_status not in ('planned', 'active', 'finished', 'archived') then raise invalid_parameter_value using message = 'Situação de turma inválida'; end if;
  if p_ends < p_starts then raise invalid_parameter_value using message = 'A data final precisa vir depois do início'; end if;
  if p_cohort is null then
    insert into public.cohorts (name, track_id, capacity, intake_open, status, starts_on, ends_on, created_by)
      values (btrim(p_name), p_track, p_capacity, coalesce(p_intake_open, true), p_status, p_starts, p_ends, auth.uid()) returning id into target;
  else
    select * into before from public.cohorts where id = p_cohort for update;
    if not found then raise invalid_parameter_value using message = 'Turma não encontrada'; end if;
    select count(*) into taken from public.cohort_students where cohort_id = p_cohort and status <> 'left';
    if taken > p_capacity then
      raise invalid_parameter_value using message = format('A turma já tem %s alunos. Mude alguns de turma antes de baixar o limite para %s', taken, p_capacity);
    end if;
    update public.cohorts set name = btrim(p_name), track_id = p_track, capacity = p_capacity, intake_open = coalesce(p_intake_open, true),
      status = p_status, starts_on = p_starts, ends_on = p_ends where id = p_cohort;
    if p_track is not null and p_track is distinct from before.track_id then
      insert into public.track_enrollments (user_id, track_id) select student_id, p_track from public.cohort_students
        where cohort_id = p_cohort and status <> 'left' on conflict (user_id, track_id) do nothing;
    end if;
  end if;
  perform public.assign_cohort_teacher(target, p_teacher);
  perform public.write_log(target, case when p_cohort is null then 'class_created' else 'class_updated' end,
    btrim(p_name) || case when p_cohort is null then ' criada' else ' atualizada' end);
  return target;
end;
$$;

-- p_cohort null tira o aluno da turma. O progresso no curso fica guardado.
create or replace function public.move_student(p_student uuid, p_cohort uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare student_name text; class_name text; track uuid; origin uuid[];
begin
  perform public.require_admin();
  perform pg_catalog.pg_advisory_xact_lock(9174, 1);
  select full_name into student_name from public.profiles where id = p_student and role = 'student' and status = 'approved';
  if not found then raise invalid_parameter_value using message = 'Escolha um aluno com acesso liberado'; end if;
  select coalesce(array_agg(cohort_id), '{}') into origin from public.cohort_students
    where student_id = p_student and status <> 'left' and cohort_id is distinct from p_cohort;
  if p_cohort is not null then
    select name, track_id into class_name, track from public.cohorts where id = p_cohort and status in ('active', 'planned');
    if not found then raise invalid_parameter_value using message = 'Esta turma está encerrada'; end if;
    insert into public.cohort_students (cohort_id, student_id) values (p_cohort, p_student)
      on conflict (cohort_id, student_id) do update set status = 'active';
    if track is not null then
      insert into public.track_enrollments (user_id, track_id) values (p_student, track) on conflict (user_id, track_id) do nothing;
    end if;
    -- As dúvidas seguem com o aluno para o novo professor.
    update public.conversations set cohort_id = p_cohort where member_id = p_student and audience = 'teacher' and cohort_id = any (origin);
    insert into public.notifications (user_id, title, message, type, href)
      values (p_student, 'Você mudou para a ' || class_name, 'Seu progresso continua igual.', 'class', '/app/aluno');
  end if;
  update public.cohort_students set status = 'left' where student_id = p_student and cohort_id = any (origin);
  perform public.write_log(p_student, 'student_moved', student_name || coalesce(' foi para a ' || class_name, ' saiu da turma'));
end;
$$;

create or replace function public.place_student_now(p_student uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  perform public.require_admin();
  target := public.place_student(p_student, true);
  if target is null then raise invalid_parameter_value using message = 'Publique um curso antes de colocar o aluno em uma turma'; end if;
  return target;
end;
$$;

create or replace function public.set_person_access(p_person uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare person record;
begin
  perform public.require_admin();
  if p_status is null or p_status not in ('approved', 'suspended', 'inactive') then raise invalid_parameter_value using message = 'Situação inválida'; end if;
  select full_name, role, status into person from public.profiles where id = p_person for update;
  if not found or person.role in ('admin', 'super_admin') then raise invalid_parameter_value using message = 'Contas da coordenação não mudam por aqui'; end if;
  if person.status = 'pending' then raise invalid_parameter_value using message = 'Este cadastro ainda está na fila de aprovações'; end if;
  if person.status = p_status then return; end if;
  update public.profiles set status = p_status, updated_at = now() where id = p_person;
  perform public.write_log(p_person, 'access_changed', person.full_name || case p_status when 'approved' then ' teve o acesso liberado'
    when 'suspended' then ' teve o acesso suspenso' else ' foi marcado como inativo' end);
  if p_status <> 'approved' and person.role = 'teacher' and exists (select 1 from public.cohort_teachers ct join public.cohorts c on c.id = ct.cohort_id
    where ct.teacher_id = p_person and c.status in ('active', 'planned')) then
    perform public.notify_admins('Há uma turma sem professor', person.full_name || ' perdeu o acesso e tinha turma.', '/app/admin/turmas');
  end if;
end;
$$;

-- Perfil de coordenação nunca é concedido pela interface.
create or replace function public.set_person_role(p_person uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare person record;
begin
  perform public.require_admin();
  if p_role is null or p_role not in ('student', 'teacher', 'guide', 'tourist') then raise invalid_parameter_value using message = 'Perfil inválido'; end if;
  select full_name, role into person from public.profiles where id = p_person for update;
  if not found or person.role in ('admin', 'super_admin') then raise invalid_parameter_value using message = 'Contas da coordenação não mudam por aqui'; end if;
  if person.role = p_role then return; end if;
  update public.profiles set role = p_role, updated_at = now() where id = p_person;
  perform public.write_log(p_person, 'role_changed', person.full_name || ' agora é ' || case p_role when 'student' then 'aluno' when 'teacher' then 'professor' when 'guide' then 'guia' else 'visitante' end);
end;
$$;

create or replace function public.update_person(p_person uuid, p_name text, p_phone text, p_neighborhood text, p_birth date)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if length(p_phone) > 40 or length(p_neighborhood) > 160 or p_birth > current_date or p_birth < date '1900-01-01' then
    raise invalid_parameter_value using message = 'Confira o telefone, o bairro e a data de nascimento';
  end if;
  perform public.correct_holder_name(p_person, p_name);
  update public.profiles set phone = nullif(btrim(p_phone), ''), neighborhood = nullif(btrim(p_neighborhood), ''), birth_date = p_birth, updated_at = now()
    where id = p_person;
  perform public.write_log(p_person, 'profile_updated', 'Dados de ' || btrim(p_name) || ' atualizados');
end;
$$;

create or replace function public.save_class_rules(p_auto boolean, p_capacity int, p_track uuid)
returns int language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if p_capacity is null or p_capacity not between 1 and 500 then raise invalid_parameter_value using message = 'O limite por turma vai de 1 a 500 alunos'; end if;
  insert into public.system_settings (key, value, updated_by, updated_at)
    values ('turmas', jsonb_build_object('auto', coalesce(p_auto, true), 'capacity', p_capacity, 'track_id', p_track), auth.uid(), now())
    on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  perform public.write_log(null, 'rules_changed', 'Regras de entrada nas turmas atualizadas');
  return public.place_waiting_students();
end;
$$;

-- Aviso na tela de quem recebe. Professor só escreve para as próprias turmas.
create or replace function public.send_notice(p_to text, p_target uuid, p_title text, p_message text)
returns int language plpgsql security definer set search_path = '' as $$
declare sent int; audience text;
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
  insert into public.notifications (user_id, title, message, type, href)
    select p.id, btrim(p_title), btrim(p_message), 'notice', '/app/notificacoes' from public.profiles p
    where p.status = 'approved' and p.id <> auth.uid() and case p_to
      when 'all' then p.role in ('student', 'teacher') when 'students' then p.role = 'student' when 'teachers' then p.role = 'teacher'
      when 'person' then p.id = p_target
      else exists (select 1 from public.cohort_students cs where cs.cohort_id = p_target and cs.student_id = p.id and cs.status = 'active') end;
  get diagnostics sent = row_count;
  audience := case p_to when 'all' then 'todos' when 'students' then 'todos os alunos' when 'teachers' then 'todos os professores'
    when 'cohort' then (select name from public.cohorts where id = p_target) else (select full_name from public.profiles where id = p_target) end;
  perform public.write_log(p_target, 'notice_sent', 'Aviso "' || btrim(p_title) || '" para ' || coalesce(audience, 'ninguém') || ' (' || sent || ')');
  return sent;
end;
$$;

-- 5. Leitura dos painéis --------------------------------------------------------------------------
-- Situação de cada aluno em cada turma. Base única para todos os painéis; não é chamada pelo navegador.
create or replace function public.class_students(p_student uuid default null)
returns table (cohort_id uuid, track_id uuid, student_id uuid, name text, joined_at timestamptz, completed int, awaiting int, total int,
  last_activity timestamptz, study_seconds bigint, certificate text, support text)
language sql security definer set search_path = '' stable as $$
  with seats as (
    select cs.cohort_id, c.track_id, cs.student_id, p.full_name, cs.created_at, cs.status
    from public.cohort_students cs join public.cohorts c on c.id = cs.cohort_id join public.profiles p on p.id = cs.student_id
    where cs.status <> 'left' and (p_student is null or cs.student_id = p_student)
  ), steps as (
    select l.id, m.track_id, l.kind from public.lessons l join public.learning_modules m on m.id = l.module_id where l.status = 'published' and l.is_required
  ), totals as (select steps.track_id, count(*)::int n from steps group by 1
  ), done as (
    select lp.user_id, s.track_id, count(*) filter (where lp.status = 'completed')::int completed,
      count(*) filter (where lp.status = 'awaiting_review')::int awaiting, max(greatest(lp.last_watched_at, lp.completed_at)) last_at
    from public.lesson_progress lp join steps s on s.id = lp.lesson_id
    where p_student is null or lp.user_id = p_student group by 1, 2
  ), study as (
    select t.user_id, m.track_id, sum(t.seconds) seconds from public.study_time t
    join public.lessons l on l.id = t.lesson_id join public.learning_modules m on m.id = l.module_id
    where p_student is null or t.user_id = p_student group by 1, 2
  ), stuck as (
    select e.user_id, s.track_id from public.exam_attempts e join steps s on s.id = e.lesson_id
    where p_student is null or e.user_id = p_student
    group by e.user_id, s.track_id, e.lesson_id having count(*) >= 2 and not bool_or(e.passed)
  ), base as (
    select s.*, coalesce(d.completed, 0) completed, coalesce(d.awaiting, 0) awaiting, coalesce(t.n, 0) total,
      d.last_at, coalesce(st.seconds, 0) seconds,
      (select c.certificate_number from public.certificates c where c.user_id = s.student_id and c.track_id = s.track_id and c.revoked_at is null limit 1) certificate,
      exists (select 1 from stuck where stuck.user_id = s.student_id and stuck.track_id = s.track_id) stuck
    from seats s left join totals t on t.track_id = s.track_id left join done d on d.user_id = s.student_id and d.track_id = s.track_id
    left join study st on st.user_id = s.student_id and st.track_id = s.track_id
  )
  select b.cohort_id, b.track_id, b.student_id, b.full_name, b.created_at, b.completed, b.awaiting, b.total, b.last_at, b.seconds, b.certificate,
    -- Pedido de apoio: travou na prova, parou há 7 dias ou não começou em 3 dias.
    case when b.certificate is not null or b.total = 0 or b.completed + b.awaiting >= b.total then null
      when b.stuck then 'exam'
      when b.last_at is null and b.created_at < now() - interval '3 days' then 'not_started'
      when b.last_at < now() - interval '7 days' then 'stopped' end
  from base b
$$;

-- Turmas visíveis para quem chama: a coordenação vê todas, o professor vê as suas.
create or replace function public.cohort_board()
returns jsonb language sql security definer set search_path = '' stable as $$
  select coalesce(jsonb_agg(row order by pos, created_at desc), '[]') from (
    select c.created_at, case c.status when 'active' then 0 when 'planned' then 1 when 'finished' then 2 else 3 end pos,
      jsonb_build_object('id', c.id, 'name', c.name, 'status', c.status, 'capacity', c.capacity, 'intake_open', c.intake_open,
      'starts_on', c.starts_on, 'ends_on', c.ends_on, 'track_id', c.track_id, 'track', t.title,
      'teacher', (select jsonb_build_object('id', p.id, 'name', p.full_name, 'active', p.status = 'approved') from public.cohort_teachers ct
        join public.profiles p on p.id = ct.teacher_id where ct.cohort_id = c.id order by (p.status = 'approved') desc, ct.created_at limit 1),
      'students', coalesce(s.list, '[]'), 'progress', coalesce(s.progress, 0),
      'reviews', (select count(*) from public.activity_answers r join public.lesson_activities a on a.id = r.activity_id and a.type = 'open_text'
          join public.cohort_students x on x.student_id = r.user_id and x.cohort_id = c.id and x.status <> 'left'
          where r.status = 'submitted' and public.lesson_track(a.lesson_id) = c.track_id)
        + (select count(*) from public.submissions r join public.assignments a on a.id = r.assignment_id where a.cohort_id = c.id and r.status = 'submitted'),
      'questions', (select count(*) from public.conversations v where v.cohort_id = c.id and v.audience = 'teacher'
        and v.member_id = (select m.author_id from public.conversation_messages m where m.conversation_id = v.id order by m.created_at desc limit 1))) as row
    from public.cohorts c left join public.learning_tracks t on t.id = c.track_id
    left join (select q.cohort_id, round(avg(case when q.total > 0 then q.completed * 100.0 / q.total else 0 end)) progress,
        jsonb_agg(jsonb_build_object('id', q.student_id, 'name', q.name, 'completed', q.completed, 'awaiting', q.awaiting, 'total', q.total,
          'joined_at', q.joined_at, 'last_activity', q.last_activity, 'study_seconds', q.study_seconds, 'certificate', q.certificate, 'support', q.support) order by q.name) list
      from public.class_students() q group by q.cohort_id) s on s.cohort_id = c.id
    where public.is_admin() or public.is_cohort_teacher(c.id)
  ) x
$$;

-- Caminho da turma (ou do curso inteiro, para a coordenação) etapa por etapa.
create or replace function public.course_steps(p_cohort uuid default null)
returns jsonb language plpgsql security definer set search_path = '' stable as $$
declare track uuid;
begin
  if not coalesce(public.is_admin() or (p_cohort is not null and public.is_cohort_teacher(p_cohort)), false) then
    raise insufficient_privilege using message = 'Turma indisponível para este perfil';
  end if;
  if p_cohort is null then track := public.class_track(); else select track_id into track from public.cohorts where id = p_cohort; end if;
  return (
    with members as (select distinct cs.student_id from public.cohort_students cs join public.cohorts c on c.id = cs.cohort_id
      where cs.status <> 'left' and c.track_id = track and (p_cohort is null or c.id = p_cohort))
    select jsonb_build_object('students', (select count(*) from members), 'steps', coalesce(jsonb_agg(jsonb_build_object(
      'id', l.id, 'title', l.title, 'kind', l.kind, 'module', m.title, 'module_id', m.id,
      'completed', (select count(*) from public.lesson_progress lp join members x on x.student_id = lp.user_id where lp.lesson_id = l.id and lp.status in ('completed', 'awaiting_review')),
      'started', (select count(*) from public.lesson_progress lp join members x on x.student_id = lp.user_id where lp.lesson_id = l.id),
      'minutes', (select round(avg(y.s) / 60) from (select sum(t.seconds) s from public.study_time t join members x on x.student_id = t.user_id where t.lesson_id = l.id group by t.user_id) y),
      'attempts', case when l.kind = 'exam'
        then (select round(avg(y.n), 1) from (select count(*) n from public.exam_attempts e join members x on x.student_id = e.user_id where e.lesson_id = l.id group by e.user_id) y)
        else (select round(avg(r.attempts), 1) from public.activity_answers r join members x on x.student_id = r.user_id
          join public.lesson_activities a on a.id = r.activity_id where a.lesson_id = l.id and a.type not in ('reflection', 'checklist', 'open_text')) end,
      'score', case when l.kind = 'exam' then (select round(avg(y.best)) from (select max(e.score) best from public.exam_attempts e join members x on x.student_id = e.user_id where e.lesson_id = l.id group by e.user_id) y) end
    ) order by m.order_index, m.id, l.order_index, l.id), '[]'))
    from public.lessons l join public.learning_modules m on m.id = l.module_id where m.track_id = track and l.status = 'published');
end;
$$;

-- Histórico legível: decisões da coordenação e marcos dos alunos.
create or replace function public.recent_events(p_person uuid default null, p_limit int default 20)
returns jsonb language sql security definer set search_path = '' stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('at', e.at, 'kind', e.kind, 'text', e.body, 'actor', e.actor, 'person', e.person) order by e.at desc), '[]') from (
    select * from (
      (select l.created_at at, l.action kind, l.detail body, a.full_name actor, case when p.id is not null then p.id end person
        from public.admin_log l left join public.profiles a on a.id = l.actor_id left join public.profiles p on p.id = l.subject_id
        where public.is_admin() and (p_person is null or l.subject_id = p_person) order by l.created_at desc limit p_limit)
      union all
      (select r.decided_at, 'review', coalesce(p.full_name, s.applicant_name, 'Inscrição') || case r.decision when 'approved' then ' teve a inscrição aprovada' else ' teve a inscrição recusada' end, a.full_name, p.id
        from public.access_review_events r left join public.profiles a on a.id = r.reviewer_id
        left join public.profiles p on p.id = r.subject_id left join public.signup_applications s on s.id = r.subject_id
        where public.is_admin() and (p_person is null or r.subject_id = p_person) order by r.decided_at desc limit p_limit)
      union all
      (select p.created_at, 'joined', p.full_name || ' criou a conta', null, p.id from public.profiles p
        where p.role not in ('admin', 'super_admin') and (p_person is null or p.id = p_person) order by p.created_at desc limit p_limit)
      union all
      (select lp.completed_at, 'lesson', p.full_name || ' concluiu ' || l.title, null, p.id
        from public.lesson_progress lp join public.profiles p on p.id = lp.user_id join public.lessons l on l.id = lp.lesson_id
        where lp.completed_at is not null and (p_person is null or p.id = p_person) order by lp.completed_at desc limit p_limit)
      union all
      (select e.created_at, 'exam', p.full_name || case when e.passed then ' passou em ' else ' tentou ' end || l.title || ' (' || round(e.score) || '%)', null, p.id
        from public.exam_attempts e join public.profiles p on p.id = e.user_id join public.lessons l on l.id = e.lesson_id
        where p_person is null or p.id = p_person order by e.created_at desc limit p_limit)
      union all
      (select c.issued_at, 'certificate', p.full_name || ' recebeu o certificado', null, p.id
        from public.certificates c join public.profiles p on p.id = c.user_id where p_person is null or p.id = p_person order by c.issued_at desc limit p_limit)
    ) every order by at desc limit p_limit
  ) e
$$;

create or replace function public.admin_panel(p_days int default 30)
returns jsonb language plpgsql security definer set search_path = '' stable as $$
declare days int := least(greatest(coalesce(p_days, 30), 7), 365); today date := (now() at time zone 'America/Sao_Paulo')::date; result jsonb;
begin
  perform public.require_admin();
  with enrolled as (select * from public.class_students()),
  visits as (
    -- Dia com estudo, aula aberta, resposta ou prova conta como dia ativo.
    select distinct user_id, day from public.study_time where day > today - days * 2
    union select user_id, (completed_at at time zone 'America/Sao_Paulo')::date from public.lesson_progress where completed_at > now() - make_interval(days => days * 2)
    union select user_id, (submitted_at at time zone 'America/Sao_Paulo')::date from public.activity_answers where submitted_at > now() - make_interval(days => days * 2)
    union select user_id, (created_at at time zone 'America/Sao_Paulo')::date from public.exam_attempts where created_at > now() - make_interval(days => days * 2)
  ), calendar as (select d::date as day from generate_series(today - days + 1, today, interval '1 day') d)
  select jsonb_build_object(
    'at', clock_timestamp(), 'days', days,
    'queue', jsonb_build_object(
      'approvals', (select count(*) from public.signup_applications where status = 'pending') + (select count(*) from public.profiles where status = 'pending' and role not in ('admin', 'super_admin')),
      'waiting', (select count(*) from public.profiles p where p.role = 'student' and p.status = 'approved' and not exists (select 1 from public.cohort_students s where s.student_id = p.id and s.status <> 'left')),
      'no_teacher', (select count(*) from public.cohorts c where c.status in ('active', 'planned') and not public.cohort_has_teacher(c.id)),
      'questions', (select count(*) from public.conversations v where v.member_id = (select m.author_id from public.conversation_messages m where m.conversation_id = v.id order by m.created_at desc limit 1)),
      'late_reviews', (select count(*) from public.activity_answers where status = 'submitted' and submitted_at < now() - interval '3 days')
        + (select count(*) from public.submissions where status = 'submitted' and submitted_at < now() - interval '3 days'),
      'support', (select count(distinct student_id) from enrolled where support is not null)),
    'now', jsonb_build_object(
      'online', (select count(*) from public.user_presence u join public.profiles p on p.id = u.user_id where u.last_seen_at > now() - interval '90 seconds' and p.role in ('student', 'teacher')),
      'studying', (select count(*) from public.user_presence where last_seen_at > now() - interval '90 seconds' and lesson_id is not null)),
    'totals', jsonb_build_object(
      'students', (select count(*) from public.profiles where role = 'student' and status = 'approved'),
      'teachers', (select count(*) from public.profiles where role = 'teacher' and status = 'approved'),
      'classes', (select count(*) from public.cohorts where status = 'active'),
      'seats', (select coalesce(sum(capacity), 0) from public.cohorts where status = 'active' and intake_open),
      'progress', (select coalesce(round(avg(case when total > 0 then completed * 100.0 / total else 0 end)), 0) from enrolled),
      'started', (select count(distinct student_id) from enrolled where last_activity is not null or completed + awaiting > 0),
      'certificates', (select count(*) from public.certificates where revoked_at is null)),
    'period', jsonb_build_object(
      'new_students', (select count(*) from public.profiles where role = 'student' and (created_at at time zone 'America/Sao_Paulo')::date > today - days),
      'new_students_before', (select count(*) from public.profiles where role = 'student' and (created_at at time zone 'America/Sao_Paulo')::date > today - days * 2 and (created_at at time zone 'America/Sao_Paulo')::date <= today - days),
      'active_students', (select count(distinct v.user_id) from visits v join public.profiles p on p.id = v.user_id and p.role = 'student' where v.day > today - days),
      'active_students_before', (select count(distinct v.user_id) from visits v join public.profiles p on p.id = v.user_id and p.role = 'student' where v.day <= today - days and v.day > today - days * 2),
      'study_seconds', (select coalesce(sum(seconds), 0) from public.study_time where day > today - days),
      'study_seconds_before', (select coalesce(sum(seconds), 0) from public.study_time where day <= today - days and day > today - days * 2),
      'lessons', (select count(*) from public.lesson_progress where (completed_at at time zone 'America/Sao_Paulo')::date > today - days),
      'certificates', (select count(*) from public.certificates where revoked_at is null and (issued_at at time zone 'America/Sao_Paulo')::date > today - days),
      'exam_passed', (select count(*) from public.exam_attempts where passed and (created_at at time zone 'America/Sao_Paulo')::date > today - days),
      'exam_attempts', (select count(*) from public.exam_attempts where (created_at at time zone 'America/Sao_Paulo')::date > today - days),
      'reply_hours', (select round((extract(epoch from percentile_cont(0.5) within group (order by y.answered - y.asked)) / 3600)::numeric, 1) from (
        select v.created_at asked, (select min(m.created_at) from public.conversation_messages m where m.conversation_id = v.id and m.author_id is distinct from v.member_id) answered
        from public.conversations v where v.created_at > now() - make_interval(days => days)) y where y.answered is not null)),
    'series', (select jsonb_agg(jsonb_build_object('day', c.day, 'new', coalesce(n.n, 0), 'active', coalesce(a.n, 0), 'minutes', coalesce(s.n, 0), 'lessons', coalesce(l.n, 0)) order by c.day)
      from calendar c
      left join (select (created_at at time zone 'America/Sao_Paulo')::date d, count(*) n from public.profiles where role = 'student' group by 1) n on n.d = c.day
      left join (select v.day d, count(*) n from visits v join public.profiles p on p.id = v.user_id and p.role = 'student' group by 1) a on a.d = c.day
      left join (select day d, round(sum(seconds) / 60.0) n from public.study_time group by 1) s on s.d = c.day
      left join (select (completed_at at time zone 'America/Sao_Paulo')::date d, count(*) n from public.lesson_progress where completed_at is not null group by 1) l on l.d = c.day),
    'events', public.recent_events(null, 12)
  ) into result;
  return result;
end;
$$;

create or replace function public.people_directory()
returns jsonb language plpgsql security definer set search_path = '' stable as $$
begin
  perform public.require_admin();
  return (with seat as (select distinct on (q.student_id) q.* from public.class_students() q order by q.student_id, q.joined_at desc)
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.full_name, 'email', p.email, 'phone', p.phone, 'role', p.role, 'status', p.status, 'created_at', p.created_at,
      'last_seen', nullif(greatest(u.last_seen_at, s.last_activity), '-infinity'), 'online', coalesce(u.last_seen_at > now() - interval '90 seconds', false),
      'cohort_id', s.cohort_id, 'cohort', c.name, 'completed', s.completed, 'total', s.total, 'study_seconds', coalesce(s.study_seconds, 0),
      'certificate', s.certificate, 'support', s.support,
      'classes', case when p.role = 'teacher' then (select coalesce(jsonb_agg(x.name order by x.name), '[]') from public.cohort_teachers ct join public.cohorts x on x.id = ct.cohort_id and x.status in ('active', 'planned') where ct.teacher_id = p.id) end
    ) order by p.created_at desc), '[]')
    from public.profiles p left join public.user_presence u on u.user_id = p.id
    left join seat s on s.student_id = p.id and p.role = 'student'
    left join public.cohorts c on c.id = s.cohort_id);
end;
$$;

-- Ficha completa. O professor vê o percurso dos próprios alunos, sem e-mail, telefone, nascimento ou histórico administrativo.
create or replace function public.person_record(p_person uuid)
returns jsonb language plpgsql security definer set search_path = '' stable as $$
declare admin boolean := public.is_admin(); person public.profiles%rowtype; track uuid; result jsonb; today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not coalesce(admin or exists (select 1 from public.cohort_students cs where cs.student_id = p_person and cs.status <> 'left' and public.is_cohort_teacher(cs.cohort_id)), false) then
    raise insufficient_privilege using message = 'Pessoa indisponível para este perfil';
  end if;
  select * into person from public.profiles where id = p_person;
  if not found then return null; end if;
  result := jsonb_build_object('id', person.id, 'name', person.full_name, 'role', person.role, 'status', person.status, 'created_at', person.created_at,
    'last_seen', (select nullif(last_seen_at, '-infinity') from public.user_presence where user_id = p_person),
    'online', coalesce((select last_seen_at > now() - interval '90 seconds' from public.user_presence where user_id = p_person), false));
  if admin then
    result := result || jsonb_build_object('email', person.email, 'phone', person.phone, 'neighborhood', person.neighborhood, 'birth_date', person.birth_date, 'bio', person.bio,
      'application', (select jsonb_build_object('role', s.role, 'submitted_at', s.submitted_at, 'status', s.status, 'payload', s.payload, 'note', s.review_note)
        from public.signup_applications s where lower(s.applicant_email) = lower(person.email) order by s.submitted_at desc limit 1));
  end if;

  if person.role = 'student' then
    select q.track_id into track from public.class_students(p_person) q where admin or public.is_cohort_teacher(q.cohort_id) order by q.joined_at desc limit 1;
    result := result || jsonb_build_object(
      'class', (select jsonb_build_object('id', c.id, 'name', c.name, 'joined_at', q.joined_at, 'completed', q.completed, 'awaiting', q.awaiting, 'total', q.total,
          'study_seconds', q.study_seconds, 'last_activity', q.last_activity, 'support', q.support, 'certificate', q.certificate,
          'teacher', (select p.full_name from public.cohort_teachers ct join public.profiles p on p.id = ct.teacher_id where ct.cohort_id = c.id order by ct.created_at limit 1))
        from public.class_students(p_person) q join public.cohorts c on c.id = q.cohort_id where admin or public.is_cohort_teacher(c.id) order by q.joined_at desc limit 1),
      'steps', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'title', l.title, 'kind', l.kind, 'module', m.title, 'module_id', m.id, 'status', lp.status,
          'completed_at', lp.completed_at, 'minutes', (select round(sum(t.seconds) / 60.0) from public.study_time t where t.user_id = p_person and t.lesson_id = l.id),
          'attempts', (select count(*) from public.exam_attempts e where e.user_id = p_person and e.lesson_id = l.id),
          'score', (select max(e.score) from public.exam_attempts e where e.user_id = p_person and e.lesson_id = l.id)) order by m.order_index, m.id, l.order_index, l.id), '[]')
        from public.lessons l join public.learning_modules m on m.id = l.module_id left join public.lesson_progress lp on lp.lesson_id = l.id and lp.user_id = p_person
        where m.track_id = track and l.status = 'published'),
      'study', (select jsonb_agg(jsonb_build_object('day', d::date, 'minutes', coalesce((select round(sum(t.seconds) / 60.0) from public.study_time t
          join public.lessons l on l.id = t.lesson_id join public.learning_modules m on m.id = l.module_id and m.track_id = track where t.user_id = p_person and t.day = d::date), 0)) order by d)
        from generate_series(today - 27, today, interval '1 day') d),
      'answers', (select coalesce(jsonb_agg(jsonb_build_object('title', a.title, 'lesson', l.title, 'text', r.answer->>'text', 'status', r.status, 'feedback', r.feedback, 'submitted_at', r.submitted_at) order by r.submitted_at desc), '[]')
        from public.activity_answers r join public.lesson_activities a on a.id = r.activity_id and a.type = 'open_text' join public.lessons l on l.id = a.lesson_id
        join public.learning_modules m on m.id = l.module_id and m.track_id = track where r.user_id = p_person));
  elsif person.role = 'teacher' then
    result := result || jsonb_build_object(
      'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'status', c.status, 'capacity', c.capacity,
          'students', (select count(*) from public.cohort_students s where s.cohort_id = c.id and s.status <> 'left')) order by c.created_at desc), '[]')
        from public.cohort_teachers ct join public.cohorts c on c.id = ct.cohort_id where ct.teacher_id = p_person),
      'work', jsonb_build_object(
        'reviews_done', (select count(*) from public.activity_answers where reviewed_by = p_person) + (select count(*) from public.submissions where reviewed_by = p_person),
        'reviews_waiting', (select count(*) from public.activity_answers r join public.lesson_activities a on a.id = r.activity_id and a.type = 'open_text' where r.status = 'submitted'
          and exists (select 1 from public.cohort_teachers ct join public.cohorts c on c.id = ct.cohort_id join public.cohort_students s on s.cohort_id = c.id and s.status <> 'left'
            where ct.teacher_id = p_person and s.student_id = r.user_id and c.track_id = public.lesson_track(a.lesson_id)))
          + (select count(*) from public.submissions r join public.assignments a on a.id = r.assignment_id join public.cohort_teachers ct on ct.cohort_id = a.cohort_id and ct.teacher_id = p_person where r.status = 'submitted'),
        'review_hours', (select round((extract(epoch from percentile_cont(0.5) within group (order by reviewed_at - submitted_at)) / 3600)::numeric, 1) from public.activity_answers where reviewed_by = p_person and reviewed_at > submitted_at),
        'messages', (select count(*) from public.conversation_messages where author_id = p_person),
        'questions_waiting', (select count(*) from public.conversations v join public.cohort_teachers ct on ct.cohort_id = v.cohort_id and ct.teacher_id = p_person
          where v.audience = 'teacher' and v.member_id = (select m.author_id from public.conversation_messages m where m.conversation_id = v.id order by m.created_at desc limit 1)),
        'reply_hours', (select round((extract(epoch from percentile_cont(0.5) within group (order by y.answered - y.asked)) / 3600)::numeric, 1) from (
          select v.created_at asked, (select min(m.created_at) from public.conversation_messages m where m.conversation_id = v.id and m.author_id = p_person) answered
          from public.conversations v join public.cohort_teachers ct on ct.cohort_id = v.cohort_id and ct.teacher_id = p_person where v.audience = 'teacher') y where y.answered > y.asked)));
  end if;
  return result || jsonb_build_object('events', public.recent_events(p_person, 30));
end;
$$;

-- Dúvidas sem resposta. A mais antiga vem primeiro.
create or replace function public.open_questions()
returns table (id uuid, subject text, member text, member_id uuid, cohort text, lesson text, audience text, body text, asked_at timestamptz)
language sql security definer set search_path = '' stable as $$
  select v.id, v.subject, p.full_name, p.id, c.name, l.title, v.audience, left(last.body, 220), last.created_at
  from public.conversations v join public.profiles p on p.id = v.member_id
  left join public.cohorts c on c.id = v.cohort_id left join public.lessons l on l.id = v.lesson_id
  join lateral (select m.body, m.author_id, m.created_at from public.conversation_messages m where m.conversation_id = v.id order by m.created_at desc limit 1) last on true
  where last.author_id = v.member_id and v.member_id <> auth.uid() and (public.is_admin() or (v.audience = 'teacher' and public.is_cohort_teacher(v.cohort_id)))
  order by last.created_at limit 50
$$;

-- 6. Ajustes em funções existentes ----------------------------------------------------------------
-- O vínculo manual respeita a regra de uma turma por curso: entrar em outra sai da anterior.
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
    update public.cohort_students cs set status = 'left' from public.cohorts c
      where c.id = cs.cohort_id and cs.student_id = p_profile and cs.status <> 'left' and cs.cohort_id <> p_cohort
        and linked_track is not null and c.track_id = linked_track;
    if linked_track is not null then
      insert into public.track_enrollments (user_id, track_id) values (p_profile, linked_track)
        on conflict (user_id, track_id) do nothing;
    end if;
  end if;
end;
$$;

-- 7. Permissões das funções -----------------------------------------------------------------------
revoke execute on function
  public.class_rule(text), public.class_track(), public.guard_cohort_capacity(), public.notify_admins(text, text, text),
  public.write_log(uuid, text, text), public.next_teacher(), public.cohort_has_teacher(uuid), public.assign_cohort_teacher(uuid, uuid),
  public.place_student(uuid, boolean), public.place_waiting_students(), public.cover_classes_without_teacher(), public.on_profile_approved(),
  public.on_track_published(), public.my_class(), public.heartbeat(uuid), public.require_admin(),
  public.save_cohort(uuid, text, uuid, uuid, int, boolean, text, date, date), public.move_student(uuid, uuid), public.place_student_now(uuid),
  public.set_person_access(uuid, text), public.set_person_role(uuid, text), public.update_person(uuid, text, text, text, date),
  public.save_class_rules(boolean, int, uuid), public.send_notice(text, uuid, text, text), public.class_students(uuid), public.cohort_board(),
  public.course_steps(uuid), public.recent_events(uuid, int), public.admin_panel(int), public.people_directory(), public.person_record(uuid),
  public.open_questions()
from public, anon, authenticated;
grant execute on function
  public.my_class(), public.heartbeat(uuid),
  public.save_cohort(uuid, text, uuid, uuid, int, boolean, text, date, date), public.move_student(uuid, uuid), public.place_student_now(uuid),
  public.set_person_access(uuid, text), public.set_person_role(uuid, text), public.update_person(uuid, text, text, text, date),
  public.save_class_rules(boolean, int, uuid), public.send_notice(text, uuid, text, text), public.cohort_board(),
  public.course_steps(uuid), public.admin_panel(int), public.people_directory(), public.person_record(uuid), public.open_questions()
to authenticated;
grant execute on function public.place_student(uuid, boolean) to service_role;

-- Alunos já aprovados que ainda não têm turma.
select public.cover_classes_without_teacher();
select public.place_waiting_students();

notify pgrst, 'reload schema';
commit;
