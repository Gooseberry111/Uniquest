-- Uniquest: production administration (Phase 8)
--
--   * Accounts: administrators list accounts and give each person one access level.
--   * Staff activity and the activity log, for administrators.
--   * A data quality report and country coverage, for all staff.
--   * Platform settings are checked here before they are saved, whoever saves them.
--
-- Nothing in this file widens what a role may do. Every function checks the caller,
-- and every change still lands in audit_logs through the existing triggers.

-- 1. Accounts and access levels ------------------------------------------------------------

-- Roles are cumulative, so the highest one a person holds is their access level.
create or replace function public.access_level(p_user uuid)
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(max(role), 'student'::public.app_role)
  from public.user_roles where user_id = p_user;
$$;

create or replace function public.admin_users(
  p_query text default null,
  p_level public.app_role default null,
  p_limit integer default 25,
  p_offset integer default 0
)
returns table (
  id uuid,
  email text,
  full_name text,
  joined_at timestamptz,
  last_sign_in_at timestamptz,
  confirmed boolean,
  access public.app_role,
  total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_q text := lower(nullif(trim(p_query), ''));
begin
  if not public.is_admin() then
    raise exception 'Only administrators can see accounts' using errcode = '42501';
  end if;
  return query
  select u.id, u.email::text, p.full_name, u.created_at, u.last_sign_in_at,
         u.email_confirmed_at is not null, public.access_level(u.id), count(*) over ()
  from auth.users u
  left join public.profiles p on p.id = u.id
  -- strpos rather than LIKE, so % and _ in a search are plain characters.
  where (v_q is null
         or strpos(lower(u.email::text), v_q) > 0
         or strpos(lower(coalesce(p.full_name, '')), v_q) > 0)
    and (p_level is null or public.access_level(u.id) = p_level)
  order by u.created_at desc nulls last, u.id
  limit least(greatest(coalesce(p_limit, 25), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- Give someone exactly one access level. Administrators can't change their own, so
-- nobody locks themselves out by mistake, and the last administrator always stays.
create or replace function public.set_access_level(p_user uuid, p_level public.app_role)
returns public.app_role
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.app_role;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can change access' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'You can’t change your own access. Ask another administrator.' using errcode = '42501';
  end if;
  if p_level is null then
    raise exception 'Choose an access level' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'This account no longer exists' using errcode = 'P0002';
  end if;

  -- One change at a time, so two administrators can't remove each other at once.
  perform pg_advisory_xact_lock(hashtext('uniquest.set_access_level'));
  v_current := public.access_level(p_user);
  if v_current = p_level then
    return p_level;
  end if;
  if v_current = 'admin'
     and (select count(distinct user_id) from public.user_roles where role = 'admin') <= 1 then
    raise exception 'Uniquest must always have at least one administrator' using errcode = '22023';
  end if;

  delete from public.user_roles
  where user_id = p_user and role > 'student' and role <> p_level;
  insert into public.user_roles (user_id, role, granted_by)
  values (p_user, 'student', auth.uid())
  on conflict do nothing;
  if p_level > 'student' then
    insert into public.user_roles (user_id, role, granted_by)
    values (p_user, p_level, auth.uid())
    on conflict do nothing;
  end if;
  return p_level;
end;
$$;

-- 2. Staff activity -------------------------------------------------------------------------

create or replace function public.staff_activity(p_days integer default 30)
returns table (
  id uuid,
  full_name text,
  email text,
  access public.app_role,
  staff_since timestamptz,
  changes bigint,
  created bigint,
  submitted bigint,
  reviewed bigint,
  last_active timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_from timestamptz := now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 3650));
begin
  if not public.is_admin() then
    raise exception 'Only administrators can see staff activity' using errcode = '42501';
  end if;
  return query
  with staff as (
    select ur.user_id as uid, max(ur.role) as lvl,
           min(ur.granted_at) filter (where ur.role > 'student') as since
    from public.user_roles ur
    group by ur.user_id
    having max(ur.role) > 'student'
  ),
  edits as (
    select a.changed_by as uid, count(*) as n_changes,
           count(*) filter (where a.action = 'INSERT'
                              and a.table_name in ('universities', 'programmes', 'scholarships')) as n_created
    from public.audit_logs a
    where a.changed_at >= v_from and a.changed_by is not null
      and a.table_name not in ('user_roles', 'platform_settings', 'exchange_rates')
    group by a.changed_by
  ),
  reviews as (
    select v.actor_id as uid,
           count(*) filter (where v.to_status = 'submitted') as n_submitted,
           count(*) filter (where v.to_status in ('verified', 'rejected')) as n_reviewed
    from public.verification_records v
    where v.created_at >= v_from and v.actor_id is not null
    group by v.actor_id
  ),
  seen as (
    select x.uid, max(x.last_at) as last_at
    from (
      select a.changed_by as uid, max(a.changed_at) as last_at
      from public.audit_logs a where a.changed_by is not null group by a.changed_by
      union all
      select v.actor_id, max(v.created_at)
      from public.verification_records v where v.actor_id is not null group by v.actor_id
    ) x
    group by x.uid
  )
  select s.uid, p.full_name, u.email::text, s.lvl, s.since,
         coalesce(e.n_changes, 0), coalesce(e.n_created, 0),
         coalesce(r.n_submitted, 0), coalesce(r.n_reviewed, 0), seen.last_at
  from staff s
  join auth.users u on u.id = s.uid
  left join public.profiles p on p.id = s.uid
  left join edits e on e.uid = s.uid
  left join reviews r on r.uid = s.uid
  left join seen on seen.uid = s.uid
  order by s.lvl desc, coalesce(p.full_name, u.email::text);
end;
$$;

-- What changed, who changed it and where to look. Never the stored values themselves.
create or replace function public.activity_log(
  p_actor uuid default null,
  p_table text default null,
  p_before bigint default null,
  p_limit integer default 50
)
returns table (
  id bigint,
  table_name text,
  record_key text,
  action text,
  changed_columns text[],
  changed_at timestamptz,
  label text,
  link_entity text,
  link_id text,
  actor_id uuid,
  actor_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'Only administrators can see the activity log' using errcode = '42501';
  end if;
  return query
  select a.id, a.table_name, a.record_key, a.action, a.changed_columns, a.changed_at,
         case a.table_name
           when 'user_roles' then
             coalesce(tp.full_name, tu.email::text, 'An account') || ': ' || (d ->> 'role')
           when 'platform_settings' then d ->> 'key'
           else coalesce(d ->> 'name', d ->> 'title', d ->> 'code', d ->> 'url')
         end,
         case
           when a.action = 'DELETE' and a.table_name in ('universities', 'programmes', 'scholarships') then null
           when a.table_name in ('universities', 'programmes', 'scholarships') then a.table_name
           when d ? 'programme_id' then 'programmes'
           when d ? 'scholarship_id' then 'scholarships'
           when a.table_name in ('campuses', 'faculties') then 'universities'
         end,
         case
           when a.action = 'DELETE' and a.table_name in ('universities', 'programmes', 'scholarships') then null
           when a.table_name in ('universities', 'programmes', 'scholarships') then a.record_key
           when d ? 'programme_id' then d ->> 'programme_id'
           when d ? 'scholarship_id' then d ->> 'scholarship_id'
           when a.table_name in ('campuses', 'faculties') then d ->> 'university_id'
         end,
         a.changed_by,
         case when a.changed_by is null then null
              else coalesce(ap.full_name, au.email::text, 'Former staff member') end
  from public.audit_logs a
  cross join lateral (select coalesce(a.new_data, a.old_data) as d) row_data
  left join public.profiles ap on ap.id = a.changed_by
  left join auth.users au on au.id = a.changed_by
  left join public.profiles tp on a.table_name = 'user_roles' and tp.id = (d ->> 'user_id')::uuid
  left join auth.users tu on a.table_name = 'user_roles' and tu.id = (d ->> 'user_id')::uuid
  where (p_actor is null or a.changed_by = p_actor)
    -- The daily exchange rate refresh would bury everything else.
    and (case when p_table is null then a.table_name <> 'exchange_rates' else a.table_name = p_table end)
    and (p_before is null or a.id < p_before)
  order by a.id desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

-- 3. Data quality ----------------------------------------------------------------------------

-- Names compared without case, spaces or punctuation, to find likely duplicates.
create or replace function public.name_key(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(regexp_replace(coalesce(p_name, ''), '[^[:alnum:]]+', '', 'g'));
$$;

create or replace function public.data_quality_report()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_max_age integer := coalesce(
    (select (value #>> '{}')::integer from public.platform_settings where key = 'verification_max_age_days'), 365);
  v_old timestamptz := now() - make_interval(days => v_max_age);
  v_checks jsonb;
  v_coverage jsonb;
begin
  if not public.is_editor() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;

  with issues (check_key, entity, id, label, detail, status) as (
    -- Verified too long ago.
    select 'overdue', 'universities', u.id, u.name, u.last_verified_at::date::text, u.verification_status::text
      from public.universities u
     where u.verification_status = 'verified' and u.last_verified_at < v_old
    union all
    select 'overdue', 'programmes', p.id, p.title, p.last_verified_at::date::text, p.verification_status::text
      from public.programmes p
     where p.verification_status = 'verified' and p.last_verified_at < v_old
    union all
    select 'overdue', 'scholarships', s.id, s.name, s.last_verified_at::date::text, s.verification_status::text
      from public.scholarships s
     where s.verification_status = 'verified' and s.last_verified_at < v_old

    -- No official source, so it can't be verified.
    union all
    select 'no_source', 'universities', u.id, u.name, null, u.verification_status::text
      from public.universities u where u.source_id is null and u.verification_status <> 'archived'
    union all
    select 'no_source', 'programmes', p.id, p.title, null, p.verification_status::text
      from public.programmes p where p.source_id is null and p.verification_status <> 'archived'
    union all
    select 'no_source', 'scholarships', s.id, s.name, null, s.verification_status::text
      from public.scholarships s where s.source_id is null and s.verification_status <> 'archived'

    -- Missing details students rely on.
    union all
    select 'no_website', 'universities', u.id, u.name, null, u.verification_status::text
      from public.universities u where u.website_url is null and u.verification_status <> 'archived'
    union all
    select 'no_description', 'universities', u.id, u.name, null, u.verification_status::text
      from public.universities u
     where coalesce(trim(u.description), '') = '' and u.verification_status <> 'archived'
    union all
    select 'no_fees', 'programmes', p.id, p.title, null, p.verification_status::text
      from public.programmes p
     where p.verification_status <> 'archived'
       and not exists (select 1 from public.tuition_fees f where f.programme_id = p.id)
    union all
    select 'no_intake', 'programmes', p.id, p.title, null, p.verification_status::text
      from public.programmes p
     where p.verification_status <> 'archived'
       and not exists (select 1 from public.programme_intakes i where i.programme_id = p.id)
    union all
    select 'no_deadline_ahead', 'programmes', p.id, p.title,
           (select max(i.application_deadline)::text from public.programme_intakes i where i.programme_id = p.id),
           p.verification_status::text
      from public.programmes p
     where p.verification_status <> 'archived'
       and exists (select 1 from public.programme_intakes i
                    where i.programme_id = p.id and i.application_deadline is not null)
       and not exists (select 1 from public.programme_intakes i
                        where i.programme_id = p.id and i.application_deadline >= current_date)
    union all
    select 'no_english', 'programmes', p.id, p.title, null, p.verification_status::text
      from public.programmes p
     where p.verification_status <> 'archived' and 'English' = any (p.teaching_languages)
       and not exists (select 1 from public.language_requirements l where l.programme_id = p.id)
    union all
    select 'no_official_page', 'programmes', p.id, p.title, null, p.verification_status::text
      from public.programmes p where p.official_url is null and p.verification_status <> 'archived'
    union all
    select 'closed', 'scholarships', s.id, s.name, s.application_deadline::text, s.verification_status::text
      from public.scholarships s
     where s.verification_status = 'verified' and s.application_deadline < current_date

    -- Likely duplicates.
    union all
    select 'duplicate', 'universities', u.id, u.name, c.name, u.verification_status::text
      from public.universities u
      join public.countries c on c.id = u.country_id
     where u.verification_status <> 'archived'
       and exists (select 1 from public.universities o
                    where o.id <> u.id and o.country_id = u.country_id
                      and o.verification_status <> 'archived'
                      and public.name_key(o.name) = public.name_key(u.name))
    union all
    select 'duplicate', 'programmes', p.id, p.title, un.name, p.verification_status::text
      from public.programmes p
      join public.universities un on un.id = p.university_id
     where p.verification_status <> 'archived'
       and exists (select 1 from public.programmes o
                    where o.id <> p.id and o.university_id = p.university_id
                      and o.degree_level_id = p.degree_level_id
                      and o.verification_status <> 'archived'
                      and public.name_key(o.title) = public.name_key(p.title))
    union all
    select 'duplicate', 'scholarships', s.id, s.name, s.provider_name, s.verification_status::text
      from public.scholarships s
     where s.verification_status <> 'archived'
       and exists (select 1 from public.scholarships o
                    where o.id <> s.id and o.university_id is not distinct from s.university_id
                      and o.verification_status <> 'archived'
                      and public.name_key(o.name) = public.name_key(s.name))

    -- Work left half done.
    union all
    select 'stale_draft', 'universities', u.id, u.name, u.updated_at::date::text, u.verification_status::text
      from public.universities u
     where u.verification_status in ('draft', 'rejected') and u.updated_at < now() - interval '30 days'
    union all
    select 'stale_draft', 'programmes', p.id, p.title, p.updated_at::date::text, p.verification_status::text
      from public.programmes p
     where p.verification_status in ('draft', 'rejected') and p.updated_at < now() - interval '30 days'
    union all
    select 'stale_draft', 'scholarships', s.id, s.name, s.updated_at::date::text, s.verification_status::text
      from public.scholarships s
     where s.verification_status in ('draft', 'rejected') and s.updated_at < now() - interval '30 days'

    -- Countries students can choose without living costs.
    union all
    select 'no_living_costs', 'countries', c.id, c.name, c.slug, null
      from public.countries c
     where c.is_published
       and not exists (select 1 from public.living_costs lc where lc.country_id = c.id)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'check', g.check_key, 'entity', g.entity, 'count', g.n, 'items', g.items)
           order by g.check_key, g.entity), '[]')
    into v_checks
  from (
    select i.check_key, i.entity, count(*) as n,
           to_jsonb((array_agg(jsonb_build_object(
             'id', i.id, 'label', i.label, 'detail', i.detail, 'status', i.status)
             order by i.label, i.id))[1:200]) as items
    from issues i
    group by i.check_key, i.entity
  ) g;

  select coalesce(jsonb_agg(jsonb_build_object(
           'country', c.name,
           'slug', c.slug,
           'region', c.region,
           'universities', (select count(*) from public.universities u
                             where u.country_id = c.id and u.verification_status = 'verified'),
           'programmes', (select count(*) from public.programmes p
                            join public.universities u on u.id = p.university_id
                           where u.country_id = c.id and p.verification_status = 'verified'
                             and u.verification_status = 'verified'),
           'scholarships', (select count(*) from public.scholarships s
                             left join public.universities u on u.id = s.university_id
                             where coalesce(u.country_id, s.country_id) = c.id
                               and s.verification_status = 'verified'),
           'living_costs', exists (select 1 from public.living_costs lc where lc.country_id = c.id))
           order by c.region, c.name), '[]')
    into v_coverage
  from public.countries c
  where c.is_published;

  return jsonb_build_object(
    'checks', v_checks,
    'coverage', v_coverage,
    'max_age_days', v_max_age,
    'generated_at', now());
end;
$$;

-- 4. Platform settings -------------------------------------------------------------------------

create or replace function public.whole_number_between(p_value jsonb, p_min numeric, p_max numeric)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(p_value) = 'number'
              then (p_value #>> '{}')::numeric between p_min and p_max
                   and (p_value #>> '{}')::numeric = trunc((p_value #>> '{}')::numeric)
              else false end;
$$;

create or replace function public.check_platform_setting()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v jsonb := new.value;
  v_email constant text := '[^<>@[:space:]]+@[^<>@[:space:]]+\.[^<>@[:space:]]+';
begin
  if tg_op = 'DELETE' then
    if auth.uid() is not null then
      raise exception 'Settings can’t be deleted. Change the value instead.' using errcode = '42501';
    end if;
    return old;
  end if;

  if auth.uid() is not null then
    new.updated_by := auth.uid();
    if tg_op = 'UPDATE' then
      -- Through the API only the value changes; who may read a setting stays as designed.
      new.key := old.key;
      new.is_public := old.is_public;
      new.description := old.description;
    end if;
  end if;

  case new.key
    when 'matching_weights' then
      if not public.matching_weights_are_valid(v) then
        raise exception 'The five weights must be numbers that add up to 100' using errcode = '22023';
      end if;
    when 'verification_max_age_days' then
      if not public.whole_number_between(v, 30, 1095) then
        raise exception 'Choose a whole number of days between 30 and 1095' using errcode = '22023';
      end if;
    when 'assistant' then
      if jsonb_typeof(v) is distinct from 'object'
         or jsonb_typeof(v -> 'enabled') is distinct from 'boolean' then
        raise exception 'The assistant setting needs an on or off value' using errcode = '22023';
      end if;
      if not public.whole_number_between(v -> 'per_minute', 1, 60) then
        raise exception 'Messages per minute must be a whole number from 1 to 60' using errcode = '22023';
      end if;
      if not public.whole_number_between(v -> 'per_student_per_day', 1, 1000) then
        raise exception 'Messages per student a day must be a whole number from 1 to 1000' using errcode = '22023';
      end if;
      if not public.whole_number_between(v -> 'total_per_day', 1, 100000) then
        raise exception 'Messages a day in total must be a whole number from 1 to 100000' using errcode = '22023';
      end if;
    when 'notification_emails' then
      if jsonb_typeof(v) is distinct from 'object'
         or jsonb_typeof(v -> 'enabled') is distinct from 'boolean'
         or jsonb_typeof(v -> 'from') is distinct from 'string'
         or jsonb_typeof(v -> 'site_url') is distinct from 'string' then
        raise exception 'The email setting needs on or off, a sender and the site address' using errcode = '22023';
      end if;
      if (v ->> 'from') <> ''
         and (v ->> 'from') !~ ('^' || v_email || '$')
         and (v ->> 'from') !~ ('^[^<>]+<' || v_email || '>$') then
        raise exception 'Write the sender as name@domain or Name <name@domain>' using errcode = '22023';
      end if;
      if (v ->> 'site_url') <> '' and (v ->> 'site_url') !~ '^https?://[^[:space:]/]+[^[:space:]]*$' then
        raise exception 'The site address must start with https://' using errcode = '22023';
      end if;
      if (v ->> 'enabled')::boolean and ((v ->> 'from') = '' or (v ->> 'site_url') = '') then
        raise exception 'Fill in the sender and the site address before turning emails on' using errcode = '22023';
      end if;
    else
      null;
  end case;
  return new;
end;
$$;

create trigger check_platform_setting
  before insert or update or delete on public.platform_settings
  for each row execute function public.check_platform_setting();

-- Whether the parts that live outside the settings are in place. Yes or no only, never the key.
create or replace function public.email_setup_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  -- null when this project doesn't let the check run: shown as "unknown", never as ready.
  v_key boolean := false;
  v_schedule boolean := false;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can see this' using errcode = '42501';
  end if;
  begin
    if to_regclass('vault.secrets') is not null then
      execute 'select exists (select 1 from vault.secrets where name = $1)'
        into v_key using 'resend_api_key';
    end if;
  exception when others then
    v_key := null;
  end;
  begin
    if to_regclass('cron.job') is not null then
      execute 'select exists (select 1 from cron.job where jobname = $1 and active)'
        into v_schedule using 'daily-notifications';
    end if;
  exception when others then
    v_schedule := null;
  end;
  return jsonb_build_object('key_stored', v_key, 'schedule_active', v_schedule);
end;
$$;

-- Grants ------------------------------------------------------------------------------------------

revoke execute on function public.access_level(uuid) from public, anon, authenticated;
grant execute on function
  public.admin_users(text, public.app_role, integer, integer),
  public.set_access_level(uuid, public.app_role),
  public.staff_activity(integer),
  public.activity_log(uuid, text, bigint, integer),
  public.data_quality_report(),
  public.email_setup_status()
to authenticated;
revoke execute on function
  public.admin_users(text, public.app_role, integer, integer),
  public.set_access_level(uuid, public.app_role),
  public.staff_activity(integer),
  public.activity_log(uuid, text, bigint, integer),
  public.data_quality_report(),
  public.email_setup_status()
from public, anon;
