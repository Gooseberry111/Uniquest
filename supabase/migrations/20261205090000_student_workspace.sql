-- Uniquest: student workspace (Phase 7)
--
-- 1. Saved universities, programmes and scholarships.
-- 2. Applications with a document checklist, and the student's own dates.
-- 3. Notifications, preferences, and every date in one place.
-- 4. Making notifications: once a day, and when the student opens the dashboard.
-- 5. Optional emails, only for students who ask for them.
--
-- Privacy: as with profiles, each row is visible only to the student it belongs to.
-- There are no staff policies, and nothing here is copied into the audit log.

-- 1. Saved items ---------------------------------------------------------------------------

create table public.saved_universities (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  university_id uuid not null references public.universities (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, university_id)
);
create index saved_universities_university_idx on public.saved_universities (university_id);

create table public.saved_programmes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  programme_id uuid not null references public.programmes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, programme_id)
);
create index saved_programmes_programme_idx on public.saved_programmes (programme_id);

create table public.saved_scholarships (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  scholarship_id uuid not null references public.scholarships (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, scholarship_id)
);
create index saved_scholarships_scholarship_idx on public.saved_scholarships (scholarship_id);

-- 2. Applications --------------------------------------------------------------------------

create type public.application_status as enum (
  'planning', 'preparing', 'ready', 'submitted', 'awaiting', 'interview',
  'offer', 'rejected', 'accepted', 'withdrawn'
);
create type public.date_kind as enum ('english_test', 'interview', 'follow_up', 'other');

-- How many days before a date to remind someone. Null means their usual choice.
create or replace function public.remind_days_are_valid(p_days smallint[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_days is null
    or (p_days <@ array[0, 1, 3, 7, 14, 30]::smallint[] and cardinality(p_days) <= 6);
$$;

create table public.application_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- A programme on Uniquest, or one the student typed in.
  programme_id uuid references public.programmes (id) on delete set null,
  intake_id uuid references public.programme_intakes (id) on delete set null,
  -- Kept as text too, so an application survives when a record is withdrawn.
  programme_title text not null check (char_length(btrim(programme_title)) between 1 and 300),
  university_name text not null check (char_length(btrim(university_name)) between 1 and 300),
  link text check (link ~* '^https?://' and char_length(link) <= 500),
  intake_month smallint check (intake_month between 1 and 12),
  intake_year smallint check (intake_year between 2020 and 2100),
  deadline date check (deadline between '2020-01-01' and '2100-12-31'),
  -- The deadline on record when the student chose the intake, to notice a change.
  official_deadline date,
  status public.application_status not null default 'planning',
  status_changed_at timestamptz not null default now(),
  notes text check (char_length(notes) <= 5000),
  remind_days smallint[] check (public.remind_days_are_valid(remind_days)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index application_plans_user_idx on public.application_plans (user_id, updated_at desc);
create index application_plans_programme_idx on public.application_plans (programme_id);
create index application_plans_intake_idx on public.application_plans (intake_id);

-- The document checklist.
create table public.application_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  application_id uuid not null references public.application_plans (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  due_on date check (due_on between '2020-01-01' and '2100-12-31'),
  done boolean not null default false,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index application_tasks_application_idx on public.application_tasks (application_id);
create index application_tasks_user_idx on public.application_tasks (user_id);

-- The student's own dates: English tests, interviews, follow-ups. With or without an application.
create table public.deadlines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  application_id uuid references public.application_plans (id) on delete cascade,
  kind public.date_kind not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  due_on date not null check (due_on between '2020-01-01' and '2100-12-31'),
  notes text check (char_length(notes) <= 1000),
  done boolean not null default false,
  remind_days smallint[] check (public.remind_days_are_valid(remind_days)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index deadlines_user_idx on public.deadlines (user_id, due_on);
create index deadlines_application_idx on public.deadlines (application_id);

-- Take titles and deadlines from the records, so they can't be mistyped or out of step.
create or replace function public.prepare_application()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_deadline date;
begin
  if tg_op = 'INSERT' then
    if new.programme_id is not null then
      select p.title, u.name into new.programme_title, new.university_name
      from public.programmes p join public.universities u on u.id = p.university_id
      where p.id = new.programme_id;
      if not found then
        raise exception 'This programme is no longer published' using errcode = '22023';
      end if;
    end if;
  else
    -- The link to a record that is removed may disappear, but it never moves to another one.
    if new.programme_id is distinct from old.programme_id and new.programme_id is not null then
      raise exception 'An application can’t move to another programme' using errcode = '22023';
    end if;
    if new.status <> old.status then
      new.status_changed_at := now();
    end if;
  end if;

  if new.intake_id is null then
    new.official_deadline := null;
  elsif tg_op = 'INSERT' or new.intake_id is distinct from old.intake_id then
    select i.application_deadline into v_deadline
    from public.programme_intakes i
    where i.id = new.intake_id and i.programme_id = new.programme_id;
    if not found then
      raise exception 'This intake is no longer on record' using errcode = '22023';
    end if;
    new.official_deadline := v_deadline;
  end if;
  return new;
end;
$$;
create trigger prepare_application before insert or update on public.application_plans
  for each row execute function public.prepare_application();

-- Start the checklist with the documents the programme asks for, where they are on record.
create or replace function public.copy_required_documents()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into public.application_tasks (user_id, application_id, title, sort_order)
  select new.user_id, new.id, left(d.name, 200), d.sort_order
  from public.required_documents d
  where d.programme_id = new.programme_id
  order by d.sort_order
  limit 40;
  return null;
end;
$$;
create trigger copy_required_documents after insert on public.application_plans
  for each row execute function public.copy_required_documents();

-- 3. Notifications, preferences and dates ------------------------------------------------------

create table public.notification_preferences (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  remind_days smallint[] not null default '{30,7,1}' check (public.remind_days_are_valid(remind_days)),
  -- Application deadlines, documents and the student's own dates.
  applications boolean not null default true,
  scholarships boolean not null default true,
  -- Deadlines of saved programmes without an application.
  programmes boolean not null default true,
  -- A deadline on record has changed.
  updates boolean not null default true,
  profile boolean not null default true,
  -- Off until the student asks for it.
  email boolean not null default false,
  -- Lets the link in an email switch emails off without logging in.
  email_token uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create type public.notification_kind as enum (
  'application', 'document', 'date', 'scholarship', 'programme', 'update', 'profile'
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind public.notification_kind not null,
  title text not null,
  body text,
  -- A page on this site.
  link text not null check (link ~ '^/[a-z]'),
  due_on date,
  -- What it is about, so nobody is told the same thing twice.
  key text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  -- Removed by the student. The row stays, or the reminder would come back.
  dismissed_at timestamptz,
  emailed_at timestamptz,
  unique (user_id, key)
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_email_idx on public.notifications (created_at) where emailed_at is null;

do $$
declare
  t text;
begin
  foreach t in array array[
    'application_plans', 'application_tasks', 'deadlines', 'notification_preferences'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()', t);
  end loop;
end;
$$;

-- Generous limits that only stop runaway use.
create trigger limit_rows before insert on public.saved_universities
  for each row execute function public.limit_rows_per_user(200, 'You can save 200 universities. Remove one first.');
create trigger limit_rows before insert on public.saved_programmes
  for each row execute function public.limit_rows_per_user(200, 'You can save 200 programmes. Remove one first.');
create trigger limit_rows before insert on public.saved_scholarships
  for each row execute function public.limit_rows_per_user(200, 'You can save 200 scholarships. Remove one first.');
create trigger limit_rows before insert on public.application_plans
  for each row execute function public.limit_rows_per_user(50, 'You can track 50 applications. Delete one first.');
create trigger limit_rows before insert on public.application_tasks
  for each row execute function public.limit_rows_per_user(1000, 'You can keep 1,000 documents. Delete some first.');
create trigger limit_rows before insert on public.deadlines
  for each row execute function public.limit_rows_per_user(200, 'You can keep 200 dates. Delete some first.');

-- Row Level Security: own rows only

do $$
declare
  t text;
begin
  foreach t in array array[
    'saved_universities', 'saved_programmes', 'saved_scholarships', 'application_plans',
    'application_tasks', 'deadlines', 'notification_preferences', 'notifications'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end;
$$;

-- The subqueries see only published records, so nothing hidden can be saved.
create policy "Own rows only" on public.saved_universities for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.universities x where x.id = university_id));
create policy "Own rows only" on public.saved_programmes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.programmes x where x.id = programme_id));
create policy "Own rows only" on public.saved_scholarships for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.scholarships x where x.id = scholarship_id));
grant select, insert, delete on
  public.saved_universities, public.saved_programmes, public.saved_scholarships
to authenticated;

create policy "Own rows only" on public.application_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own rows only" on public.application_tasks for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.application_plans a
    where a.id = application_id and a.user_id = (select auth.uid())));
create policy "Own rows only" on public.deadlines for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (application_id is null or exists (
    select 1 from public.application_plans a
    where a.id = application_id and a.user_id = (select auth.uid()))));
grant select, insert, update, delete on
  public.application_plans, public.application_tasks, public.deadlines
to authenticated;

create policy "Own rows only" on public.notification_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select on public.notification_preferences to authenticated;
grant insert (user_id, remind_days, applications, scholarships, programmes, updates, profile, email),
      update (user_id, remind_days, applications, scholarships, programmes, updates, profile, email)
  on public.notification_preferences to authenticated;

-- Notifications are written by the database. Students only mark them.
create policy "Own rows only" on public.notifications for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, update (read_at, dismissed_at) on public.notifications to authenticated;

-- Which fee and deadline group a student belongs to. The same rule as feeCategory() in
-- the app: without a nationality, the rules for international students.
create or replace function public.student_category_for(p_nationality text, p_country text)
returns public.student_category
language sql
immutable
set search_path = ''
as $$
  select case
    when p_nationality = p_country then 'domestic'
    when p_nationality = any (eea.codes) and p_country = any (eea.codes) then 'eu_eea'
    else 'international'
  end::public.student_category
  from (select string_to_array(
    'AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE', ' ') as codes) eea;
$$;

-- What a student should do by when. SECURITY INVOKER: students see their own.
-- Used for the list of dates in the app and for the reminders below.
create view public.workspace_dates
with (security_invoker = true)
as
select
  d.user_id, d.source, d.item_id, d.application_id, d.kind, d.title, d.detail, d.slug, d.due_on, d.since,
  coalesce(d.own_days, n.remind_days, '{30,7,1}') as remind_days,
  coalesce(case d.source
    when 'scholarship' then n.scholarships
    when 'programme' then n.programmes
    else n.applications
  end, true) as reminders_on
from (
  select a.user_id, 'application' as source, a.id as item_id, a.id as application_id, null::text as kind,
         a.programme_title as title, a.university_name as detail, null::text as slug,
         a.deadline as due_on, a.created_at as since, a.remind_days as own_days
  from public.application_plans a
  where a.deadline is not null and a.status in ('planning', 'preparing', 'ready')
  union all
  select t.user_id, 'document', t.id, a.id, null, t.title, a.programme_title || ', ' || a.university_name,
         null, t.due_on, t.created_at, null
  from public.application_tasks t
  join public.application_plans a on a.id = t.application_id
  where t.due_on is not null and not t.done and a.status not in ('rejected', 'accepted', 'withdrawn')
  union all
  select x.user_id, 'date', x.id, a.id, x.kind::text, x.title, a.programme_title || ', ' || a.university_name,
         null, x.due_on, x.created_at, x.remind_days
  from public.deadlines x
  left join public.application_plans a on a.id = x.application_id
  where not x.done and (a.id is null or a.status not in ('rejected', 'withdrawn'))
  union all
  select s.user_id, 'scholarship', c.id, null, null, c.name, c.provider_name,
         c.slug, c.application_deadline, s.created_at, null
  from public.saved_scholarships s
  join public.scholarships c on c.id = s.scholarship_id
  where c.application_deadline is not null and public.is_public(c.verification_status)
  union all
  -- Once there is an application, its own deadline takes over.
  select distinct s.user_id, 'programme', p.id, null::uuid, null::text, p.title, u.name,
         p.slug, i.application_deadline, s.created_at, null::smallint[]
  from public.saved_programmes s
  join public.programmes p on p.id = s.programme_id and public.is_public(p.verification_status)
  join public.universities u on u.id = p.university_id and public.is_public(u.verification_status)
  join public.countries c on c.id = u.country_id
  join public.programme_intakes i on i.programme_id = p.id and i.application_deadline is not null
  left join public.student_preferences sp on sp.user_id = s.user_id
  where (i.applies_to is null
      or i.applies_to = public.student_category_for(sp.nationality_iso2::text, c.iso2::text))
    and not exists (
      select 1 from public.application_plans a
      where a.user_id = s.user_id and a.programme_id = p.id)
) d
left join public.notification_preferences n on n.user_id = d.user_id;

revoke all on public.workspace_dates from anon, authenticated;
grant select on public.workspace_dates to authenticated;

-- 4. Making notifications ------------------------------------------------------------------------

create or replace function public.long_date(p_date date)
returns text
language sql
immutable
set search_path = ''
as $$
  select extract(day from p_date) || ' ' || (array[
    'January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'
  ])[extract(month from p_date)::integer] || ' ' || extract(year from p_date);
$$;

-- For everyone, or for one student. Returns how many are new. Running it again changes
-- nothing, and a day that was missed is made up for on the next run.
create or replace function public.make_notifications(p_user uuid default null)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_total integer := 0;
  v_count integer;
begin
  -- Deadlines that changed on record since the student chose the intake. Their own
  -- date moves along, unless they had set a different one.
  with changed as (
    select a.id, a.user_id, a.programme_title, a.university_name,
           a.official_deadline as before, i.application_deadline as after
    from public.application_plans a
    join public.programme_intakes i on i.id = a.intake_id
    join public.programmes p on p.id = i.programme_id and public.is_public(p.verification_status)
    where a.status in ('planning', 'preparing', 'ready')
      and i.application_deadline is distinct from a.official_deadline
      and (p_user is null or a.user_id = p_user)
    for update of a
  ),
  moved as (
    update public.application_plans a set
      official_deadline = c.after,
      deadline = case when c.after is not null and a.deadline is not distinct from c.before
                      then c.after else a.deadline end
    from changed c
    where a.id = c.id
    returning a.id
  )
  insert into public.notifications (user_id, kind, title, body, link, due_on, key)
  select c.user_id, 'update',
    case when c.after is null then 'A deadline is no longer on record'
         when c.before is null then 'Deadline added: ' || public.long_date(c.after)
         else 'Deadline changed to ' || public.long_date(c.after) end,
    c.programme_title || ', ' || c.university_name || '. '
      || case when c.before is null then '' else 'It was ' || public.long_date(c.before) || '. ' end
      || 'Confirm it on the official page.',
    '/dashboard/applications/' || c.id, c.after,
    'update:' || c.id || ':' || coalesce(c.before::text, 'none') || ':' || coalesce(c.after::text, 'none')
  from changed c
  join moved m on m.id = c.id
  left join public.notification_preferences n on n.user_id = c.user_id
  where coalesce(n.updates, true)
  on conflict (user_id, key) do nothing;
  get diagnostics v_count = row_count;
  v_total := v_total + v_count;

  -- Reminders. Only the closest one counts when several have passed, and none from
  -- before the student added the item: they have just seen the date.
  insert into public.notifications (user_id, kind, title, body, link, due_on, key)
  select d.user_id, d.source::public.notification_kind,
    case d.source
      when 'application' then 'Apply by ' || public.long_date(d.due_on)
      when 'programme' then 'Applications close on ' || public.long_date(d.due_on)
      when 'scholarship' then 'Scholarship closes on ' || public.long_date(d.due_on)
      else d.title || ': ' || public.long_date(d.due_on)
    end,
    case when d.source in ('application', 'programme', 'scholarship')
      then d.title || ', ' || d.detail else d.detail end,
    case
      when d.application_id is not null then '/dashboard/applications/' || d.application_id
      when d.source = 'programme' then '/programmes/' || d.slug
      when d.source = 'scholarship' then '/scholarships/' || d.slug
      else '/dashboard/applications?view=dates'
    end,
    d.due_on,
    d.source || ':' || d.item_id || ':' || d.due_on || ':' || r.days
  from public.workspace_dates d
  cross join lateral (
    select min(x) as days from unnest(d.remind_days) x
    where d.due_on - x <= current_date and d.due_on - x > d.since::date
  ) r
  where d.reminders_on and r.days is not null and d.due_on >= current_date
    and (p_user is null or d.user_id = p_user)
  on conflict (user_id, key) do nothing;
  get diagnostics v_count = row_count;
  v_total := v_total + v_count;

  -- One nudge, two days after joining, for students whose matches can't work yet.
  insert into public.notifications (user_id, kind, title, body, link, key)
  select p.id, 'profile', 'Finish your profile to see your matches',
    'Add what you want to study and your qualification. It takes a few minutes.',
    '/dashboard/profile', 'profile'
  from public.profiles p
  left join public.notification_preferences n on n.user_id = p.id
  left join public.student_preferences s on s.user_id = p.id
  left join public.academic_records r on r.user_id = p.id
  where p.created_at between now() - interval '60 days' and now() - interval '2 days'
    and (s.degree_level_id is null or r.user_id is null)
    and coalesce(n.profile, true)
    and not exists (select 1 from public.user_roles x where x.user_id = p.id and x.role <> 'student')
    and (p_user is null or p.id = p_user)
  on conflict (user_id, key) do nothing;
  get diagnostics v_count = row_count;
  return v_total + v_count;
end;
$$;

-- The same for the student who asks, so reminders don't depend on the daily job.
create or replace function public.refresh_notifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'You are not signed in' using errcode = '42501';
  end if;
  return public.make_notifications(auth.uid());
end;
$$;

-- 5. Emails ------------------------------------------------------------------------------------

insert into public.platform_settings (key, value, description, is_public) values
  ('notification_emails',
   '{"enabled": false, "from": "", "site_url": ""}',
   'Reminder emails through Resend. Before turning it on, store the API key in the vault as resend_api_key and fill in a sender on a verified domain and the address of the site.',
   true);

create or replace function public.html_escape(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(replace(replace(replace(p_text, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;');
$$;

-- One email per student with everything new since the last one: only for those who
-- asked, on a confirmed address, and not for what they have already read. Returns how
-- many were accepted. What fails is tried again on the next run, for two days.
create or replace function public.send_notification_emails()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_settings jsonb := (select value from public.platform_settings where key = 'notification_emails');
  v_from text := v_settings ->> 'from';
  v_site text := rtrim(v_settings ->> 'site_url', '/');
  v_key text;
  v_ids uuid[];
  v_emails jsonb;
  v_status integer;
  v_total integer := 0;
begin
  if coalesce((v_settings ->> 'enabled')::boolean, false) is not true
     or coalesce(v_from, '') = '' or coalesce(v_site, '') !~ '^https?://' then
    return 0;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1'
    into v_key using 'resend_api_key';
  if v_key is null then
    raise warning 'Reminder emails are on, but the vault has no resend_api_key';
    return 0;
  end if;

  -- 100 emails per request is the most the provider takes.
  for v_batch in 1..20 loop
    with due as (
      select n.user_id, u.email, v_site || '/unsubscribe?token=' || p.email_token as stop,
        array_agg(n.id) as ids,
        count(*) as amount,
        (array_agg(n.title order by n.due_on nulls last, n.created_at))[1] as first_title,
        string_agg(n.title || coalesce(E'\n' || n.body, '') || E'\n' || v_site || n.link,
          E'\n\n' order by n.due_on nulls last, n.created_at) as plain,
        string_agg(
          '<tr><td style="padding:14px 0;border-top:1px solid #e9e4f8"><a href="'
            || public.html_escape(v_site || n.link)
            || '" style="color:#5b2be0;font-weight:600;text-decoration:none">'
            || public.html_escape(n.title) || '</a>'
            || coalesce('<br><span style="color:#5f5a73">' || public.html_escape(n.body) || '</span>', '')
            || '</td></tr>',
          '' order by n.due_on nulls last, n.created_at) as lines
      from public.notifications n
      join public.notification_preferences p on p.user_id = n.user_id and p.email
      join auth.users u on u.id = n.user_id and u.email is not null and u.email_confirmed_at is not null
      where n.emailed_at is null and n.read_at is null and n.dismissed_at is null
        and n.created_at > now() - interval '2 days'
        and (n.due_on is null or n.due_on >= current_date)
      group by n.user_id, u.email, p.email_token
      order by n.user_id
      limit 100
    )
    select
      (select array_agg(x order by x) from due d, unnest(d.ids) x),
      jsonb_agg(jsonb_build_object(
        'from', v_from,
        'to', jsonb_build_array(d.email),
        'subject', d.first_title || case when d.amount > 1 then ' and ' || (d.amount - 1) || ' more' else '' end,
        'text', d.plain || E'\n\nYou asked Uniquest to email you reminders.\nStop these emails: ' || d.stop,
        'html',
          '<div style="max-width:560px;margin:0 auto;padding:24px;font-family:Arial,sans-serif;'
            || 'font-size:16px;line-height:1.5;color:#17122b">'
            || '<p style="margin:0 0 20px;font-size:20px;font-weight:700;color:#32118c">Uniquest</p>'
            || '<table role="presentation" width="100%" cellspacing="0" cellpadding="0">' || d.lines || '</table>'
            || '<p style="margin:24px 0 0;font-size:13px;color:#5f5a73">You asked Uniquest to email you reminders. '
            || '<a href="' || public.html_escape(d.stop) || '" style="color:#5f5a73">Stop these emails</a></p></div>',
        'headers', jsonb_build_object('List-Unsubscribe', '<' || d.stop || '>')))
    into v_ids, v_emails
    from due d;
    exit when v_ids is null;

    -- The key makes the provider ignore a repeat of the same batch.
    execute $call$
      select status from extensions.http(row(
        'POST', 'https://api.resend.com/emails/batch',
        array[extensions.http_header('Authorization', 'Bearer ' || $1),
              extensions.http_header('Idempotency-Key', $2)],
        'application/json', $3)::extensions.http_request)
    $call$ into v_status using v_key, 'uniquest-' || md5(v_ids::text), v_emails::text;
    if v_status is distinct from 200 then
      raise warning 'Reminder emails: the provider answered %', v_status;
      exit;
    end if;
    update public.notifications set emailed_at = now() where id = any (v_ids);
    v_total := v_total + jsonb_array_length(v_emails);
  end loop;
  return v_total;
end;
$$;

-- The link in every email. Knowing the token is enough, because all it can do is stop emails.
create or replace function public.unsubscribe_emails(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.notification_preferences set email = false where email_token = p_token;
  return found;
end;
$$;

-- Once a day. An email problem must not undo the notifications.
create or replace function public.daily_notifications()
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform public.make_notifications();
  delete from public.notifications where created_at < now() - interval '1 year';
  begin
    perform public.send_notification_emails();
  exception when others then
    raise warning 'Reminder emails failed: %', sqlerrm;
  end;
end;
$$;

revoke execute on function
  public.make_notifications(uuid), public.send_notification_emails(), public.daily_notifications(),
  public.prepare_application(), public.copy_required_documents(), public.html_escape(text)
from public, anon, authenticated;
revoke execute on function public.refresh_notifications(), public.unsubscribe_emails(uuid) from public, anon;
grant execute on function public.refresh_notifications() to authenticated;
grant execute on function public.unsubscribe_emails(uuid) to anon, authenticated;

-- Every day at 05:30 UTC.
do $$
begin
  execute $job$
    select cron.schedule('daily-notifications', '30 5 * * *', 'select public.daily_notifications()')
  $job$;
exception when others then
  raise notice 'Notifications will not be made on a schedule: %', sqlerrm;
end;
$$;
