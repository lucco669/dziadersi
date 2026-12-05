begin;

create table public.admin_operation_settings (
  key text primary key check (key in ('court_intake', 'weekly_bulletin')),
  enabled boolean not null default true,
  revision integer not null default 0
);
insert into public.admin_operation_settings (key) values ('court_intake'), ('weekly_bulletin');

create table public.admin_contribution_controls (
  account_id uuid primary key references auth.users (id) on delete cascade,
  restricted boolean not null,
  revision integer not null
);

create table public.admin_operation_audit (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id uuid not null,
  kind text not null check (kind in ('court_review', 'feature', 'contributions')),
  target text not null,
  before_state text not null,
  after_state text not null
);

create table public.admin_operation_jobs (
  job text primary key check (job in ('cleanup', 'bulletin')),
  started_at timestamptz not null,
  finished_at timestamptz not null,
  outcome text not null check (outcome in ('ok', 'failed', 'partial', 'paused', 'duplicate', 'unconfigured')),
  groups_removed integer,
  budgets_removed integer,
  guests_removed integer
);

alter table public.admin_operation_settings enable row level security;
alter table public.admin_contribution_controls enable row level security;
alter table public.admin_operation_audit enable row level security;
alter table public.admin_operation_jobs enable row level security;
revoke all on public.admin_operation_settings, public.admin_contribution_controls,
  public.admin_operation_audit, public.admin_operation_jobs from public, anon, authenticated, service_role;
grant select on public.admin_operation_settings, public.admin_operation_audit, public.admin_operation_jobs to service_role;

alter table public.case_submissions
  add column review_revision integer not null default 0,
  add column reviewed_at timestamptz;
create index case_submissions_review_queue_idx on public.case_submissions (status, id desc);
grant select on public.case_submissions to service_role;

create function public.admin_touch_court_revision()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.review_revision := 0;
    new.reviewed_at := null;
    return new;
  end if;
  new.review_revision := old.review_revision;
  new.reviewed_at := old.reviewed_at;
  if new.status is distinct from old.status or new.body is distinct from old.body then
    new.review_revision := old.review_revision + 1;
    if new.status is distinct from old.status then
      new.reviewed_at := pg_catalog.clock_timestamp();
    end if;
  end if;
  return new;
end;
$$;
create trigger admin_touch_court_revision before insert or update on public.case_submissions
  for each row execute function public.admin_touch_court_revision();

create function public.admin_review_court_case(p_actor uuid, p_id bigint, p_revision integer, p_status text)
returns text language plpgsql security definer set search_path = '' as $$
declare existing public.case_submissions%rowtype;
begin
  if p_actor is null or p_status is null or p_status not in ('nowe', 'przyjete', 'odrzucone') then
    return 'invalid';
  end if;
  select * into existing from public.case_submissions where id = p_id for update;
  if not found or existing.review_revision is distinct from p_revision then return 'conflict'; end if;
  if existing.status = p_status then return 'unchanged'; end if;
  update public.case_submissions set status = p_status where id = p_id;
  insert into public.admin_operation_audit (actor_id, kind, target, before_state, after_state)
    values (p_actor, 'court_review', p_id::text, existing.status, p_status);
  return 'saved';
end;
$$;

create function public.admin_set_operation_feature(p_actor uuid, p_key text, p_revision integer, p_enabled boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare existing public.admin_operation_settings%rowtype;
begin
  if p_actor is null or p_enabled is null then return 'invalid'; end if;
  select * into existing from public.admin_operation_settings where key = p_key for update;
  if not found or existing.revision is distinct from p_revision then return 'conflict'; end if;
  if existing.enabled = p_enabled then return 'unchanged'; end if;
  update public.admin_operation_settings set enabled = p_enabled, revision = revision + 1 where key = p_key;
  insert into public.admin_operation_audit (actor_id, kind, target, before_state, after_state)
    values (p_actor, 'feature', p_key, existing.enabled::text, p_enabled::text);
  return 'saved';
end;
$$;

-- Exact lookup keeps account searches bounded and skips metadata, sessions and other private data.
create function public.admin_find_operation_account(p_id uuid, p_email text)
returns table (id uuid, email text, created_at timestamptz, confirmed boolean, protected boolean,
  restricted boolean, revision integer)
language sql stable security definer set search_path = '' as $$
  select u.id, u.email::text, u.created_at, u.email_confirmed_at is not null,
    coalesce(pg_catalog.lower(u.email) = 'admin@dziader.si', false),
    coalesce(c.restricted, false), coalesce(c.revision, 0)
  from auth.users u
  left join public.admin_contribution_controls c on c.account_id = u.id
  where u.id = p_id
    or (p_id is null and p_email is not null and pg_catalog.lower(u.email) = pg_catalog.lower(p_email))
  limit 2;
$$;

create function public.admin_set_contribution_control(p_actor uuid, p_account uuid, p_revision integer, p_restricted boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  address text;
  existing public.admin_contribution_controls%rowtype;
begin
  if p_actor is null or p_account is null or p_restricted is null then return 'invalid'; end if;
  if p_actor = p_account then return 'protected'; end if;
  -- The insert trigger takes a shared lock on the same account, even before a control row exists.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_account::text, 12686));
  select u.email into address from auth.users u where u.id = p_account for no key update;
  if not found then return 'conflict'; end if;
  if pg_catalog.lower(address) = 'admin@dziader.si' then return 'protected'; end if;
  select * into existing from public.admin_contribution_controls where account_id = p_account;
  if coalesce(existing.revision, 0) is distinct from p_revision then return 'conflict'; end if;
  if coalesce(existing.restricted, false) = p_restricted then return 'unchanged'; end if;
  insert into public.admin_contribution_controls (account_id, restricted, revision)
    values (p_account, p_restricted, p_revision + 1)
    on conflict (account_id) do update set restricted = excluded.restricted, revision = excluded.revision;
  insert into public.admin_operation_audit (actor_id, kind, target, before_state, after_state)
    values (p_actor, 'contributions', p_account::text, (not p_restricted)::text, p_restricted::text);
  return 'saved';
end;
$$;

-- Guard normal server writes and direct writes through the existing Supabase policies alike.
create function public.admin_guard_contribution()
returns trigger language plpgsql security definer set search_path = '' as $$
declare allowed boolean;
begin
  -- The BEFORE trigger runs before the existing RLS check. Let RLS reject a forged owner
  -- without disclosing whether that other account is restricted.
  if tg_table_name in ('case_submissions', 'sightings')
    and pg_catalog.current_setting('role', true) = 'authenticated'
    and auth.uid() is distinct from new.user_id then
    return new;
  end if;
  if tg_table_name = 'case_submissions' then
    select enabled into allowed from public.admin_operation_settings where key = 'court_intake' for share;
    if allowed is false then
      raise exception using errcode = 'PZ001', message = 'court_intake_paused';
    end if;
  end if;
  if new.user_id is not null then
    perform pg_catalog.pg_advisory_xact_lock_shared(pg_catalog.hashtextextended(new.user_id::text, 12686));
    if exists (select 1 from public.admin_contribution_controls where account_id = new.user_id and restricted) then
      raise exception using errcode = 'PZ002', message = 'contributions_restricted';
    end if;
  end if;
  return new;
end;
$$;
create trigger admin_guard_contribution before insert on public.case_submissions
  for each row execute function public.admin_guard_contribution();
create trigger admin_guard_contribution before insert on public.sightings
  for each row execute function public.admin_guard_contribution();
create trigger admin_guard_contribution before insert on public.verdicts
  for each row execute function public.admin_guard_contribution();

-- Keep old rows and their duplicate-send protection. A NULL state means the old sender made the row.
alter table public.bulletin_issues
  add column run_state text check (run_state in ('running', 'ok', 'partial', 'failed')),
  add column finished_at timestamptz;
grant select on public.bulletin_issues to service_role;

-- Guard issue claims from older app versions too during a rolling deploy.
create function public.admin_guard_bulletin_claim()
returns trigger language plpgsql security definer set search_path = '' as $$
declare allowed boolean;
begin
  select enabled into allowed from public.admin_operation_settings where key = 'weekly_bulletin' for share;
  if allowed is false then
    raise exception using errcode = 'PZ003', message = 'weekly_bulletin_paused';
  end if;
  return new;
end;
$$;
create trigger admin_guard_bulletin_claim before insert on public.bulletin_issues
  for each row execute function public.admin_guard_bulletin_claim();

create function public.admin_claim_bulletin_issue(p_week date)
returns text language plpgsql security definer set search_path = '' as $$
begin
  insert into public.bulletin_issues (week, run_state) values (p_week, 'running') on conflict (week) do nothing;
  if not found then return 'duplicate'; end if;
  return 'claimed';
exception when sqlstate 'PZ003' then
  return 'paused';
end;
$$;

create function public.admin_record_operation_job(p_job text, p_started timestamptz, p_outcome text,
  p_groups integer default null, p_budgets integer default null, p_guests integer default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.admin_operation_jobs as current_job
    (job, started_at, finished_at, outcome, groups_removed, budgets_removed, guests_removed)
  values (p_job, p_started, pg_catalog.clock_timestamp(), p_outcome, p_groups, p_budgets, p_guests)
  on conflict (job) do update set started_at = excluded.started_at, finished_at = excluded.finished_at,
    outcome = excluded.outcome, groups_removed = excluded.groups_removed,
    budgets_removed = excluded.budgets_removed, guests_removed = excluded.guests_removed
  where excluded.started_at > current_job.started_at;
$$;

create function public.admin_finish_bulletin_issue(p_week date, p_started timestamptz, p_outcome text, p_recipients integer, p_sent integer)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_started is null or p_outcome is null or p_recipients is null or p_recipients < 0 or p_sent is null or not (
    p_outcome = 'ok' and p_sent = p_recipients or
    p_outcome = 'partial' and p_sent > 0 and p_sent < p_recipients or
    p_outcome = 'failed' and p_sent = 0
  ) then return false; end if;
  update public.bulletin_issues set run_state = p_outcome, recipients = p_recipients, sent = p_sent,
    finished_at = pg_catalog.clock_timestamp()
    where week = p_week and run_state = 'running';
  if not found then return false; end if;
  perform public.admin_record_operation_job('bulletin', p_started, p_outcome);
  return true;
end;
$$;

create function public.admin_run_cleanup(p_started timestamptz, p_guest_days integer)
returns table (groups_removed integer, budgets_removed integer, guests_removed integer)
language plpgsql security definer set search_path = '' as $$
begin
  if p_started is null or p_guest_days is null or p_guest_days < 1 then raise invalid_parameter_value; end if;
  delete from public.family_groups where expires_at <= p_started;
  get diagnostics groups_removed = row_count;
  delete from public.write_budgets where window_start < p_started - interval '24 hours';
  get diagnostics budgets_removed = row_count;
  delete from public.newsletter_guests where confirmed_at is null and created_at < p_started - p_guest_days * interval '24 hours';
  get diagnostics guests_removed = row_count;
  perform public.admin_record_operation_job('cleanup', p_started, 'ok', groups_removed, budgets_removed, guests_removed);
  return next;
end;
$$;

revoke all on function public.admin_touch_court_revision(), public.admin_guard_contribution(), public.admin_guard_bulletin_claim(),
  public.admin_review_court_case(uuid, bigint, integer, text),
  public.admin_set_operation_feature(uuid, text, integer, boolean),
  public.admin_find_operation_account(uuid, text),
  public.admin_set_contribution_control(uuid, uuid, integer, boolean),
  public.admin_claim_bulletin_issue(date), public.admin_finish_bulletin_issue(date, timestamptz, text, integer, integer),
  public.admin_record_operation_job(text, timestamptz, text, integer, integer, integer),
  public.admin_run_cleanup(timestamptz, integer) from public, anon, authenticated, service_role;
grant execute on function public.admin_review_court_case(uuid, bigint, integer, text),
  public.admin_set_operation_feature(uuid, text, integer, boolean),
  public.admin_find_operation_account(uuid, text),
  public.admin_set_contribution_control(uuid, uuid, integer, boolean),
  public.admin_claim_bulletin_issue(date), public.admin_finish_bulletin_issue(date, timestamptz, text, integer, integer),
  public.admin_record_operation_job(text, timestamptz, text, integer, integer, integer),
  public.admin_run_cleanup(timestamptz, integer) to service_role;

commit;
