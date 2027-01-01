-- Entrada direta do aluno e ficha completada dentro do painel.
-- Aplicar depois de 20261230_curso_completo.sql e de 20270102_turmas_paineis.sql, com backup feito. Pode ser executado de novo.
-- Compatível com a versão anterior da interface: só acrescenta tabela e funções.
begin;

create table if not exists public.student_details (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  preferred_name text check (length(preferred_name) <= 60),
  avatar text check (avatar ~ '^(coral|yellow|blue|orange|mint)-[0-4]$'),
  city text check (length(city) <= 120),
  bond text check (length(bond) <= 80),
  education_level text check (length(education_level) <= 80),
  interests text[] not null default '{}',
  availability text[] not null default '{}',
  device text check (length(device) <= 80),
  accessibility text check (length(accessibility) <= 500),
  guardian_name text check (length(guardian_name) <= 160),
  guardian_phone text check (length(guardian_phone) <= 30),
  guardian_email text check (length(guardian_email) <= 254),
  guardian_confirmed_at timestamptz,
  guardian_confirmed_by uuid references public.profiles(id) on delete set null,
  terms_version text,
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.student_details enable row level security;
revoke all on public.student_details from anon, authenticated;
grant select on public.student_details to authenticated;
grant all on public.student_details to service_role;

-- O professor não lê a ficha. Ela tem contato de responsável e pedido de acessibilidade.
drop policy if exists "student details own or admin" on public.student_details;
create policy "student details own or admin" on public.student_details for select to authenticated
using (user_id = auth.uid() or public.is_admin());

-- Idade a partir da qual o aluno começa sem esperar a conversa da coordenação com o responsável.
-- De student_direct_age() a 17 anos, o contato do responsável é obrigatório e o estudo começa na hora.
create or replace function public.student_direct_age()
returns int language sql immutable set search_path = '' as $$ select 12 $$;

create or replace function public.age_today(p_birth date)
returns int language sql stable set search_path = '' as $$
  select extract(year from age((now() at time zone 'America/Sao_Paulo')::date, p_birth))::int
$$;

-- 1. Abertura de conta --------------------------------------------------------------------------
-- Limite de tentativas por rede e por e-mail. Guarda só os resumos (HMAC), e por pouco tempo.
create table if not exists public.student_entry_attempts (
  id uuid primary key,
  kind text not null check (kind in ('google', 'email')),
  fingerprint text not null check (length(fingerprint) = 64),
  email_hash text not null check (length(email_hash) = 64),
  created_at timestamptz not null default now()
);
create index if not exists student_entry_attempts_recent on public.student_entry_attempts (fingerprint, created_at);
alter table public.student_entry_attempts enable row level security;
revoke all on public.student_entry_attempts from anon, authenticated;
grant all on public.student_entry_attempts to service_role;

-- Uma turma inteira pode entrar pela mesma rede, por isso o limite do Google é maior. O do e-mail protege quem receberia mensagens.
create or replace function public.allow_student_entry(p_id uuid, p_kind text, p_fingerprint text, p_email_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(9174, pg_catalog.hashtext(p_fingerprint));
  delete from public.student_entry_attempts where created_at < now() - interval '1 day';
  if exists (select 1 from public.student_entry_attempts where id = p_id and email_hash = p_email_hash) then return true; end if;
  if (select count(*) from public.student_entry_attempts where kind = p_kind and fingerprint = p_fingerprint
        and created_at > now() - interval '1 hour') >= (case p_kind when 'google' then 80 else 8 end)
    or (select count(*) from public.student_entry_attempts where kind = p_kind and email_hash = p_email_hash
        and created_at > now() - interval '1 hour') >= (case p_kind when 'google' then 10 else 2 end) then return false; end if;
  insert into public.student_entry_attempts (id, kind, fingerprint, email_hash) values (p_id, p_kind, p_fingerprint, p_email_hash);
  return true;
exception when unique_violation then return false;
end;
$$;

-- Inscrição de professor em análise e inscrição recusada continuam com a coordenação.
create or replace function public.student_entry_state(p_email text)
returns text language sql security definer set search_path = '' stable as $$
  select case
    when exists (select 1 from public.profiles where lower(email) = lower(btrim(p_email))) then 'exists'
    when last.status = 'rejected' then 'blocked'
    when last.role <> 'student' and last.status in ('pending', 'approved') then 'review'
    else 'open'
  end
  from (select 1) one left join lateral (
    select role, status from public.signup_applications
    where lower(applicant_email) = lower(btrim(p_email)) and status <> 'archived' order by submitted_at desc limit 1
  ) last on true
$$;

-- Chamada só pelo servidor, depois de conferir a credencial do Google. O papel é sempre aluno.
-- Perfil que já existe não muda: nem o papel, nem uma suspensão.
create or replace function public.open_student_account(p_name text, p_email text)
returns text language plpgsql security definer set search_path = '' as $$
declare entry text := public.student_entry_state(p_email); p_user uuid;
begin
  if entry <> 'open' then return entry; end if;
  select id into p_user from auth.users where lower(email) = lower(btrim(p_email)) limit 1;
  if p_user is null then return 'missing'; end if;
  insert into public.profiles (id, full_name, email, role, status)
  values (p_user, left(coalesce(nullif(btrim(p_name), ''), split_part(p_email, '@', 1)), 160), lower(btrim(p_email)), 'student', 'approved')
  on conflict do nothing;
  if not found then return 'exists'; end if;
  insert into public.student_details (user_id) values (p_user) on conflict do nothing;
  -- A inscrição antiga sai da fila. "archived" não dispara e-mail de decisão.
  update public.signup_applications set status = 'archived', review_note = 'O aluno entrou com a conta Google.', updated_at = now()
    where lower(applicant_email) = lower(btrim(p_email)) and role = 'student' and status = 'pending';
  return 'created';
end;
$$;

-- Cadastro curto por e-mail: entra aprovado e a fila que já existe envia o convite para criar a senha.
-- A resposta é a mesma para e-mail novo, com conta, em análise ou recusado. O acesso só abre pelo link enviado.
create or replace function public.request_student_access(p_id uuid, p_name text, p_email text, p_fingerprint text, p_email_hash text)
returns text language plpgsql security definer set search_path = '' as $$
declare entry text := public.student_entry_state(p_email); result text;
begin
  if length(btrim(coalesce(p_name, ''))) not between 3 and 160 or p_email is null then return 'invalid'; end if;
  if not public.allow_student_entry(p_id, 'email', p_fingerprint, p_email_hash) then return 'limited'; end if;
  if entry <> 'open' or exists (select 1 from public.signup_applications where id = p_id) then return 'accepted'; end if;
  result := public.submit_signup_with_receipt(p_id, 'student', btrim(p_name), lower(btrim(p_email)), null,
    jsonb_build_object('nomeCompleto', btrim(p_name), 'email', lower(btrim(p_email)), 'origem', 'entrada direta'), p_fingerprint);
  -- Convite já pedido há pouco para este endereço: a fila existente cuida dele.
  if result <> 'accepted' then return 'accepted'; end if;
  update public.signup_applications set status = 'archived', updated_at = now()
    where applicant_email = lower(btrim(p_email)) and role = 'student' and status = 'pending' and id <> p_id;
  update public.signup_applications set status = 'approved', reviewed_at = now(), updated_at = now(),
    review_note = 'Entrada direta de aluno.' where id = p_id and status = 'pending';
  -- Só o convite segue. Comprovante e aviso de análise não fazem sentido aqui.
  delete from public.signup_mail_queue where application_id = p_id and kind in ('receipt', 'coordination') and delivered_at is null;
  return 'accepted';
end;
$$;

-- Quem entrou como aluno e depois teve a inscrição de professor aprovada pela coordenação passa a professor.
create or replace function public.promote_approved_teacher()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- A vaga de aluno fica livre, como na troca de perfil feita pela coordenação.
  update public.cohort_students cs set status = 'left' from public.profiles p
    where p.id = cs.student_id and lower(p.email) = lower(new.applicant_email) and p.role = 'student' and p.status = 'approved' and cs.status <> 'left';
  update public.profiles set role = 'teacher', updated_at = now()
    where lower(email) = lower(new.applicant_email) and role = 'student' and status = 'approved';
  return new;
end;
$$;
drop trigger if exists promote_approved_teacher on public.signup_applications;
create trigger promote_approved_teacher after update of status on public.signup_applications
for each row when (new.role = 'teacher' and new.status = 'approved' and old.status = 'pending') execute function public.promote_approved_teacher();

-- 2. Ficha --------------------------------------------------------------------------------------
-- Campos ausentes no pedido ficam como estão. Devolve 'ready', 'incomplete' ou 'waiting' (falta a coordenação falar com o responsável).
create or replace function public.save_student_details(p_data jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles%rowtype; saved public.student_details%rowtype; born date; years int;
  clean jsonb := '{}'::jsonb; field text;
begin
  if public.current_profile_role() is distinct from 'student' then
    raise insufficient_privilege using message = 'A ficha é do aluno';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or length(p_data::text) > 8000 then
    raise invalid_parameter_value using message = 'Confira os campos da ficha';
  end if;
  select * into me from public.profiles where id = auth.uid() for update;
  insert into public.student_details (user_id) values (me.id) on conflict do nothing;
  for field in select jsonb_object_keys(p_data) loop
    if jsonb_typeof(p_data->field) = 'string' then clean := clean || jsonb_build_object(field, nullif(btrim(p_data->>field), '')); end if;
  end loop;

  if clean ? 'full_name' and length(coalesce(clean->>'full_name', '')) not between 3 and 160 then
    raise invalid_parameter_value using message = 'Informe seu nome completo';
  end if;
  if clean ? 'birth_date' and clean->>'birth_date' is not null then
    begin born := (clean->>'birth_date')::date;
    exception when others then raise invalid_parameter_value using message = 'Confira a data de nascimento'; end;
    if public.age_today(born) not between 5 and 110 then
      raise invalid_parameter_value using message = 'Confira a data de nascimento';
    end if;
    -- A idade define a proteção da conta. Depois de informada, só a coordenação muda.
    if me.birth_date is not null and me.birth_date <> born then
      raise invalid_parameter_value using message = 'Para corrigir a data de nascimento, fale com a coordenação';
    end if;
  end if;

  update public.profiles set
    full_name = coalesce(clean->>'full_name', full_name),
    birth_date = coalesce(birth_date, born),
    phone = case when clean ? 'phone' then left(clean->>'phone', 30) else phone end,
    neighborhood = case when clean ? 'neighborhood' then left(clean->>'neighborhood', 120) else neighborhood end,
    updated_at = now()
  where id = me.id returning * into me;

  update public.student_details d set
    preferred_name = case when clean ? 'preferred_name' then left(clean->>'preferred_name', 60) else d.preferred_name end,
    avatar = case when clean ? 'avatar' then clean->>'avatar' else d.avatar end,
    city = case when clean ? 'city' then left(clean->>'city', 120) else d.city end,
    bond = case when clean ? 'bond' then left(clean->>'bond', 80) else d.bond end,
    education_level = case when clean ? 'education_level' then left(clean->>'education_level', 80) else d.education_level end,
    device = case when clean ? 'device' then left(clean->>'device', 80) else d.device end,
    accessibility = case when clean ? 'accessibility' then left(clean->>'accessibility', 500) else d.accessibility end,
    interests = case when jsonb_typeof(p_data->'interests') = 'array' then array(select left(value, 60) from jsonb_array_elements_text(p_data->'interests') limit 12) else d.interests end,
    availability = case when jsonb_typeof(p_data->'availability') = 'array' then array(select left(value, 60) from jsonb_array_elements_text(p_data->'availability') limit 12) else d.availability end,
    guardian_name = case when clean ? 'guardian_name' then left(clean->>'guardian_name', 160) else d.guardian_name end,
    guardian_phone = case when clean ? 'guardian_phone' then left(clean->>'guardian_phone', 30) else d.guardian_phone end,
    guardian_email = case when clean ? 'guardian_email' then left(clean->>'guardian_email', 254) else d.guardian_email end,
    -- Trocar o responsável desfaz a confirmação anterior.
    guardian_confirmed_at = case when (clean ? 'guardian_name' and clean->>'guardian_name' is distinct from d.guardian_name)
      or (clean ? 'guardian_phone' and clean->>'guardian_phone' is distinct from d.guardian_phone) then null else d.guardian_confirmed_at end,
    terms_version = coalesce(clean->>'terms_version', d.terms_version),
    terms_accepted_at = case when clean->>'terms_version' is not null and clean->>'terms_version' is distinct from d.terms_version then now() else d.terms_accepted_at end,
    updated_at = now()
  where d.user_id = me.id returning * into saved;

  if me.birth_date is null or saved.terms_accepted_at is null then return 'incomplete'; end if;
  years := public.age_today(me.birth_date);
  if years < 18 and (length(coalesce(saved.guardian_name, '')) < 3 or length(regexp_replace(coalesce(saved.guardian_phone, ''), '\D', '', 'g')) < 10) then
    raise invalid_parameter_value using message = 'Informe o nome e o telefone com DDD do seu responsável';
  end if;
  if years < public.student_direct_age() and saved.guardian_confirmed_at is null then
    update public.profiles set status = 'pending', updated_at = now() where id = me.id;
    insert into public.notifications (user_id, title, message, type, href)
      select id, 'Falar com um responsável', me.full_name || ' tem ' || years || ' anos e espera a confirmação para estudar.', 'guardian', '/app/admin/usuarios'
      from public.profiles where role in ('admin', 'super_admin') and status = 'approved';
    return 'waiting';
  end if;
  return 'ready';
end;
$$;

-- A coordenação registra que falou com o responsável. Confirmar libera quem estava esperando.
create or replace function public.confirm_guardian(p_student uuid, p_confirmed boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare born date;
begin
  if not public.is_admin() then raise insufficient_privilege using message = 'Apenas a coordenação confirma o responsável'; end if;
  update public.student_details set guardian_confirmed_at = case when p_confirmed then now() end,
    guardian_confirmed_by = case when p_confirmed then auth.uid() end, updated_at = now()
    where user_id = p_student and guardian_name is not null;
  if not found then raise invalid_parameter_value using message = 'O aluno ainda não informou um responsável'; end if;
  select birth_date into born from public.profiles where id = p_student;
  if p_confirmed then
    update public.profiles set status = 'approved', updated_at = now() where id = p_student and role = 'student' and status = 'pending';
    if found then insert into public.access_review_events (subject_kind, subject_id, decision, reviewer_id) values ('profile', p_student, 'approved', auth.uid()); end if;
  elsif born is not null and public.age_today(born) < public.student_direct_age() then
    update public.profiles set status = 'pending', updated_at = now() where id = p_student and role = 'student' and status = 'approved';
  end if;
end;
$$;

-- Aprovar pelo caminho antigo não pula a conversa com o responsável de uma criança.
create or replace function public.guard_child_approval()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role = 'student' and new.birth_date is not null and public.age_today(new.birth_date) < public.student_direct_age()
    and not exists (select 1 from public.student_details where user_id = new.id and guardian_confirmed_at is not null) then
    raise invalid_parameter_value using message = 'Confirme a participação com o responsável antes de liberar';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_child_approval on public.profiles;
create trigger guard_child_approval before update of status on public.profiles
for each row when (new.status = 'approved' and old.status is distinct from 'approved') execute function public.guard_child_approval();

revoke execute on function public.student_direct_age(), public.age_today(date), public.student_entry_state(text),
  public.open_student_account(text, text), public.request_student_access(uuid, text, text, text, text), public.allow_student_entry(uuid, text, text, text),
  public.save_student_details(jsonb), public.confirm_guardian(uuid, boolean), public.guard_child_approval(), public.promote_approved_teacher() from public, anon, authenticated;
grant execute on function public.student_direct_age(), public.age_today(date), public.save_student_details(jsonb),
  public.confirm_guardian(uuid, boolean) to authenticated;
grant execute on function public.student_entry_state(text), public.open_student_account(text, text),
  public.request_student_access(uuid, text, text, text, text), public.allow_student_entry(uuid, text, text, text) to service_role;

notify pgrst, 'reload schema';
commit;
