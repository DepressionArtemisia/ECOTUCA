begin;

alter table public.signup_applications add column if not exists submission_fingerprint text;
create index if not exists signup_fingerprint_time_idx
  on public.signup_applications (submission_fingerprint, submitted_at) where submission_fingerprint is not null;

create table if not exists public.signup_mail_queue (
  application_id uuid not null references public.signup_applications(id) on delete cascade,
  kind text not null check (kind in ('receipt', 'coordination', 'welcome', 'rejected')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  delivered_at timestamptz,
  failure text check (failure in ('temporary', 'account_conflict')),
  primary key (application_id, kind)
);
alter table public.signup_mail_queue enable row level security;
revoke all on public.signup_mail_queue from public, anon, authenticated;
grant select, update on public.signup_mail_queue to service_role;

create or replace function public.submit_signup_with_receipt(
  p_id uuid, p_role text, p_name text, p_email text, p_phone text, p_payload jsonb, p_fingerprint text
)
returns text language plpgsql security definer set search_path = '' as $$
declare previous public.signup_applications%rowtype;
begin
  if p_role not in ('student', 'teacher', 'guide', 'tourist') or p_email is null
    or p_fingerprint is null or length(p_fingerprint) <> 64 then return 'invalid'; end if;

  -- Serialize concurrent requests for the same protocol, network or recipient.
  perform pg_catalog.pg_advisory_xact_lock(9171, pg_catalog.hashtext(p_id::text));
  select * into previous from public.signup_applications where id = p_id;
  if found then
    if previous.role = p_role and previous.payload = p_payload then return 'accepted'; end if;
    return 'invalid';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(9172, pg_catalog.hashtext(p_fingerprint));
  perform pg_catalog.pg_advisory_xact_lock(9173, pg_catalog.hashtext(p_email));
  if (select count(*) from public.signup_applications where submission_fingerprint = p_fingerprint
        and submitted_at > now() - interval '1 hour') >= 8
    or (select count(*) from public.signup_applications where applicant_email = p_email
        and submitted_at > now() - interval '1 hour') >= 2 then return 'limited'; end if;

  insert into public.signup_applications (
    id, role, applicant_name, applicant_email, applicant_phone, payload, submission_fingerprint, policy_version, consent_version
  ) values (p_id, p_role, p_name, p_email, p_phone, p_payload, p_fingerprint, '2026-11-29', '2026-11-29');
  insert into public.signup_mail_queue (application_id, kind) values (p_id, 'receipt'), (p_id, 'coordination');
  return 'accepted';
end;
$$;

create or replace function public.enqueue_signup_decision()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'pending' and new.status in ('approved', 'rejected') and exists (
    select 1 from public.signup_mail_queue where application_id = new.id and kind = 'receipt'
  ) then
    insert into public.signup_mail_queue (application_id, kind)
    values (new.id, case when new.status = 'approved' then 'welcome' else 'rejected' end)
    on conflict do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists signup_email_on_review on public.signup_applications;
create trigger signup_email_on_review after update of status on public.signup_applications
for each row execute function public.enqueue_signup_decision();

drop function if exists public.review_signup_application(uuid, text);
create or replace function public.review_signup_application(application_id uuid, decision text, guardian_confirmed boolean default false)
returns boolean language plpgsql security definer set search_path = '' as $$
declare application public.signup_applications%rowtype;
begin
  if not public.is_admin() or decision is null or decision not in ('approved', 'rejected') then
    raise exception 'Review not allowed' using errcode = '42501';
  end if;
  select * into application from public.signup_applications where id = application_id and status = 'pending' for update;
  if not found then return false; end if;
  if decision = 'approved' and application.role = 'student' and application.payload->>'menorIdade' = 'Sim'
    and guardian_confirmed is distinct from true then
    raise exception 'Guardian confirmation required' using errcode = '22023';
  end if;
  update public.signup_applications set status = decision, reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now(),
    review_note = case when decision = 'approved' and application.role = 'student' and application.payload->>'menorIdade' = 'Sim'
      then 'Coordenação confirmou a participação com o responsável.' else review_note end
    where id = application_id;
  insert into public.access_review_events (subject_kind, subject_id, decision, reviewer_id)
  values ('signup_application', application_id, decision, auth.uid());
  return true;
end;
$$;
revoke execute on function public.review_signup_application(uuid,text,boolean) from public, anon;
grant execute on function public.review_signup_application(uuid,text,boolean) to authenticated;

create or replace function public.claim_signup_mail()
returns table (id uuid, kind text, attempts integer, email text, name text, role text)
language sql security definer set search_path = '' as $$
  update public.signup_applications set submission_fingerprint = null
   where submission_fingerprint is not null and submitted_at < now() - interval '1 day';
  with ready as (
    select q.application_id, q.kind from public.signup_mail_queue q
    where q.delivered_at is null and q.attempts < 6 and q.available_at <= now()
      and q.failure is distinct from 'account_conflict'
    order by q.available_at, q.application_id, q.kind
    limit 10 for update skip locked
  ), claimed as (
    update public.signup_mail_queue q set attempts = q.attempts + 1,
      available_at = now() + interval '5 minutes' * power(2, q.attempts)
    from ready r where q.application_id = r.application_id and q.kind = r.kind
    returning q.application_id, q.kind, q.attempts
  )
  select a.id, c.kind, c.attempts, a.applicant_email, a.applicant_name, a.role
    from claimed c join public.signup_applications a on a.id = c.application_id;
$$;

create or replace function public.find_signup_auth_user(p_id uuid)
returns table (id uuid, belongs_to_application boolean)
language sql security definer set search_path = '' stable as $$
  select u.id, coalesce(u.raw_app_meta_data->>'ecotuca_application_id' = a.id::text, false)
  from public.signup_applications a join auth.users u on pg_catalog.lower(u.email) = a.applicant_email
  where a.id = p_id and a.status = 'approved' and u.deleted_at is null
  order by u.created_at
  limit 1;
$$;

revoke execute on function public.submit_signup_with_receipt(uuid,text,text,text,text,jsonb,text),
  public.enqueue_signup_decision(), public.claim_signup_mail(), public.find_signup_auth_user(uuid) from public, anon, authenticated;
grant execute on function public.submit_signup_with_receipt(uuid,text,text,text,text,jsonb,text),
  public.claim_signup_mail(), public.find_signup_auth_user(uuid) to service_role;

notify pgrst, 'reload schema';
commit;
