-- Uniquest: data governance and verification workflow (Phase 3)
--
-- Rules enforced here (not in the browser):
--   * Content is edited only while a record is 'draft' or 'rejected'. Verified
--     content never changes silently: to revise it, a record goes back to
--     draft (and disappears from public view) until it is verified again.
--   * Status changes happen only through transition_record(), which checks
--     roles, allowed transitions and separation of duties: nobody can review
--     a record they submitted or last edited.
--   * A record cannot be verified without an official source.
--   * Every write to catalogue and governance tables is written to audit_logs.

-- Review dates are public-safe and live on the records themselves. Who did what,
-- and reviewers' notes, are internal: they live in record_workflow (staff only).

do $$
declare
  t text;
begin
  foreach t in array array['universities', 'programmes', 'scholarships'] loop
    execute format('alter table public.%I add column submitted_at timestamptz', t);
  end loop;
end;
$$;

create table public.record_workflow (
  entity_type text not null check (entity_type in ('universities', 'programmes', 'scholarships')),
  entity_id uuid not null,
  created_by uuid references auth.users (id) on delete set null,
  -- Last person to change the content, including fees, intakes and other sub-records.
  updated_by uuid references auth.users (id) on delete set null,
  submitted_by uuid references auth.users (id) on delete set null,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  primary key (entity_type, entity_id)
);

-- Institutional structure -------------------------------------------------------

create table public.campuses (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities (id) on delete cascade,
  name text not null,
  city_id uuid references public.cities (id) on delete set null,
  address text,
  is_main boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (university_id, name)
);
create index campuses_university_idx on public.campuses (university_id);

create table public.faculties (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities (id) on delete cascade,
  name text not null,
  website_url text check (website_url ~* '^https?://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (university_id, name)
);
create index faculties_university_idx on public.faculties (university_id);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.faculties (id) on delete cascade,
  name text not null,
  website_url text check (website_url ~* '^https?://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (faculty_id, name)
);
create index departments_faculty_idx on public.departments (faculty_id);

alter table public.programmes
  add column faculty_id uuid references public.faculties (id) on delete set null,
  add column department_id uuid references public.departments (id) on delete set null;

do $$
declare
  t text;
begin
  foreach t in array array['campuses', 'faculties', 'departments'] loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()', t);
  end loop;
end;
$$;

-- Governance tables -------------------------------------------------------------

create table public.verification_records (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('universities', 'programmes', 'scholarships')),
  entity_id uuid not null,
  from_status public.verification_status not null,
  to_status public.verification_status not null,
  actor_id uuid references auth.users (id) on delete set null,
  notes text,
  created_at timestamptz not null default now()
);
create index verification_records_entity_idx on public.verification_records (entity_type, entity_id, created_at desc);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_key text,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  changed_columns text[],
  old_data jsonb,
  new_data jsonb,
  changed_by uuid references auth.users (id) on delete set null,
  changed_at timestamptz not null default now()
);
create index audit_logs_record_idx on public.audit_logs (table_name, record_key, changed_at desc);
create index audit_logs_recent_idx on public.audit_logs (changed_at desc);

create table public.platform_settings (
  key text primary key check (key ~ '^[a-z_]+$'),
  value jsonb not null,
  description text,
  is_public boolean not null default false,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
create trigger set_updated_at before update on public.platform_settings
  for each row execute function public.set_updated_at();

insert into public.platform_settings (key, value, description, is_public) values
  ('matching_weights',
   '{"academic": 30, "financial": 30, "programme": 20, "country": 10, "other": 10}',
   'Weights (percent) for the preference match score. Must add up to 100.', true),
  ('verification_max_age_days', '365',
   'Verified records older than this are shown as "Verification due".', true);

-- Audit trigger -------------------------------------------------------------------

create or replace function public.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_changed text[];
begin
  if tg_op = 'UPDATE' then
    select array_agg(n.key order by n.key) into v_changed
    from jsonb_each(v_new) n
    where n.key <> 'updated_at'
      and (v_old -> n.key) is distinct from n.value;
    if v_changed is null then
      return new; -- nothing meaningful changed
    end if;
  end if;
  insert into public.audit_logs (table_name, record_key, action, changed_columns, old_data, new_data, changed_by)
  values (
    tg_table_name,
    coalesce(v_row ->> 'id', v_row ->> 'scholarship_id', v_row ->> 'user_id', v_row ->> 'key', v_row ->> 'code'),
    tg_op,
    v_changed,
    v_old,
    v_new,
    auth.uid()
  );
  return coalesce(new, old);
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'universities', 'programmes', 'scholarships', 'tuition_fees', 'programme_intakes',
    'admission_requirements', 'language_requirements', 'required_documents', 'application_fees',
    'scholarship_degree_levels', 'scholarship_subjects', 'scholarship_programmes',
    'scholarship_eligibility', 'campuses', 'faculties', 'departments', 'data_sources',
    'countries', 'cities', 'currencies', 'degree_levels', 'subject_categories',
    'country_resources', 'living_costs', 'exchange_rates', 'platform_settings', 'user_roles'
  ] loop
    execute format(
      'create trigger audit_row_change after insert or update or delete on public.%I
         for each row execute function public.audit_row_change()', t);
  end loop;
end;
$$;

-- Workflow guard: protects status and review fields from direct edits ------------
-- Statements run by trusted roles (migrations, service role, and the
-- SECURITY DEFINER workflow function) pass through unchanged.

create or replace function public.guard_reviewed_record()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.verification_status := 'draft';
    new.submitted_at := null;
    new.last_verified_at := null;
    return new;
  end if;
  if new.verification_status is distinct from old.verification_status
     or new.submitted_at is distinct from old.submitted_at
     or new.last_verified_at is distinct from old.last_verified_at then
    raise exception 'Status and review fields can only change through the verification workflow'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['universities', 'programmes', 'scholarships'] loop
    execute format(
      'create trigger guard_reviewed_record before insert or update on public.%I
         for each row execute function public.guard_reviewed_record()', t);
  end loop;
end;
$$;

-- Remember who last edited a record. Editing a sub-record (a fee, a deadline,
-- an eligible nationality) counts as editing its parent, so nobody can review
-- their own work by changing only the details underneath.
-- Arguments: entity type, then the column holding the record's id.
create or replace function public.track_editor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_id uuid := (v_row ->> tg_argv[1])::uuid;
  v_exists boolean;
begin
  if tg_table_name = 'departments' then
    select f.university_id into v_id from public.faculties f where f.id = (v_row ->> 'faculty_id')::uuid;
  end if;

  if tg_op = 'DELETE' and tg_table_name = tg_argv[0] then
    delete from public.record_workflow where entity_type = tg_argv[0] and entity_id = v_id;
    return null;
  end if;

  if v_uid is null or v_id is null then
    return null; -- migrations and trusted server jobs
  end if;

  -- Status changes are not edits.
  if tg_op = 'UPDATE' and not exists (
    select 1 from jsonb_each(to_jsonb(new)) n
    where n.key not in ('verification_status', 'submitted_at', 'last_verified_at', 'updated_at')
      and (to_jsonb(old) -> n.key) is distinct from n.value
  ) then
    return null;
  end if;

  -- Sub-records also disappear when their parent is deleted; do not resurrect it.
  execute format('select exists (select 1 from public.%I where id = $1)', tg_argv[0])
    into v_exists using v_id;
  if not v_exists then
    return null;
  end if;

  insert into public.record_workflow (entity_type, entity_id, created_by, updated_by)
  values (
    tg_argv[0], v_id,
    case when tg_op = 'INSERT' and tg_table_name = tg_argv[0] then v_uid end,
    v_uid)
  on conflict (entity_type, entity_id) do update set updated_by = excluded.updated_by;
  return null;
end;
$$;

do $$
declare
  spec text[];
begin
  foreach spec slice 1 in array array[
    array['universities', 'universities', 'id'],
    array['campuses', 'universities', 'university_id'],
    array['faculties', 'universities', 'university_id'],
    array['departments', 'universities', 'faculty_id'],
    array['programmes', 'programmes', 'id'],
    array['tuition_fees', 'programmes', 'programme_id'],
    array['programme_intakes', 'programmes', 'programme_id'],
    array['admission_requirements', 'programmes', 'programme_id'],
    array['language_requirements', 'programmes', 'programme_id'],
    array['required_documents', 'programmes', 'programme_id'],
    array['application_fees', 'programmes', 'programme_id'],
    array['scholarships', 'scholarships', 'id'],
    array['scholarship_degree_levels', 'scholarships', 'scholarship_id'],
    array['scholarship_subjects', 'scholarships', 'scholarship_id'],
    array['scholarship_programmes', 'scholarships', 'scholarship_id'],
    array['scholarship_eligibility', 'scholarships', 'scholarship_id']
  ] loop
    execute format(
      'create trigger track_editor after insert or update or delete on public.%I
         for each row execute function public.track_editor(%L, %L)', spec[1], spec[2], spec[3]);
  end loop;
end;
$$;

-- Fees follow their programme's review: edits by staff always reset them to draft.
create or replace function public.guard_tuition_fee()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  new.verification_status := 'draft';
  new.last_verified_at := null;
  return new;
end;
$$;

create trigger guard_tuition_fee before insert or update on public.tuition_fees
  for each row execute function public.guard_tuition_fee();

-- Editability helpers (child rows are editable while their parent is) -------------

create or replace function public.record_is_editable(p_entity text, p_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_status public.verification_status;
begin
  if p_entity not in ('universities', 'programmes', 'scholarships') or not public.is_editor() then
    return false;
  end if;
  execute format('select verification_status from public.%I where id = $1', p_entity)
    into v_status using p_id;
  return v_status in ('draft', 'rejected');
end;
$$;

-- The workflow --------------------------------------------------------------------

create or replace function public.transition_record(
  p_entity text,
  p_id uuid,
  p_to public.verification_status,
  p_notes text default null
)
returns public.verification_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_notes text := nullif(trim(p_notes), '');
  v_from public.verification_status;
  v_submitted_by uuid;
  v_updated_by uuid;
  v_source uuid;
begin
  if v_uid is null or not public.is_editor() then
    raise exception 'You do not have permission to change record status' using errcode = '42501';
  end if;
  if p_entity not in ('universities', 'programmes', 'scholarships') then
    raise exception 'Unknown record type' using errcode = '22023';
  end if;

  execute format(
    'select verification_status, source_id from public.%I where id = $1 for update', p_entity)
    into v_from, v_source using p_id;
  if v_from is null then
    raise exception 'Record not found' using errcode = 'P0002';
  end if;
  select w.submitted_by, w.updated_by into v_submitted_by, v_updated_by
  from public.record_workflow w
  where w.entity_type = p_entity and w.entity_id = p_id;

  if not (
       (v_from in ('draft', 'rejected') and p_to = 'submitted')
    or (v_from = 'submitted' and p_to in ('under_review', 'verified', 'rejected'))
    or (v_from = 'under_review' and p_to in ('verified', 'rejected'))
    or (v_from = 'verified' and p_to in ('needs_updating', 'draft'))
    or (v_from = 'needs_updating' and p_to in ('verified', 'draft'))
    or (v_from <> 'archived' and p_to = 'archived')
    or (v_from = 'archived' and p_to = 'draft')
  ) then
    raise exception 'A record cannot move from % to %', v_from, p_to using errcode = '22023';
  end if;

  if p_to in ('under_review', 'verified', 'rejected') then
    if not public.is_reviewer() then
      raise exception 'Only reviewers can review records' using errcode = '42501';
    end if;
    if v_uid = v_submitted_by or v_uid = v_updated_by then
      raise exception 'You cannot review a record you submitted or last edited' using errcode = '42501';
    end if;
  end if;
  if (p_to = 'archived' or v_from = 'archived') and not public.is_admin() then
    raise exception 'Only administrators can archive or restore records' using errcode = '42501';
  end if;
  if p_to in ('rejected', 'needs_updating') and v_notes is null then
    raise exception 'Please explain what needs to change' using errcode = '22023';
  end if;
  if p_to = 'verified' and v_source is null then
    raise exception 'Add an official source before verifying this record' using errcode = '22023';
  end if;

  execute format(
    'update public.%I set
       verification_status = $2,
       submitted_at = case when $2 = ''submitted'' then now() when $2 = ''draft'' then null else submitted_at end,
       last_verified_at = case when $2 = ''verified'' then now() else last_verified_at end
     where id = $1', p_entity)
    using p_id, p_to;

  insert into public.record_workflow as w
    (entity_type, entity_id, submitted_by, reviewed_by, reviewed_at, review_notes)
  values (
    p_entity, p_id,
    case when p_to = 'submitted' then v_uid end,
    case when p_to in ('under_review', 'verified', 'rejected') then v_uid end,
    case when p_to in ('under_review', 'verified', 'rejected') then now() end,
    case when p_to <> 'submitted' then v_notes end)
  on conflict (entity_type, entity_id) do update set
    submitted_by = case when p_to = 'submitted' then v_uid when p_to = 'draft' then null else w.submitted_by end,
    reviewed_by = coalesce(excluded.reviewed_by, w.reviewed_by),
    reviewed_at = coalesce(excluded.reviewed_at, w.reviewed_at),
    -- A resubmission or a fresh verification clears the old note.
    review_notes = case when p_to in ('submitted', 'verified') then v_notes else coalesce(v_notes, w.review_notes) end;

  -- A programme's fees are reviewed together with the programme.
  if p_entity = 'programmes' then
    update public.tuition_fees
       set verification_status = case when p_to = 'verified' then 'verified'::public.verification_status
                                      when p_to = 'needs_updating' then 'needs_updating'
                                      else 'draft' end,
           last_verified_at = case when p_to = 'verified' then now() else last_verified_at end
     where programme_id = p_id
       and p_to in ('verified', 'needs_updating', 'draft', 'archived');
  end if;

  insert into public.verification_records (entity_type, entity_id, from_status, to_status, actor_id, notes)
  values (p_entity, p_id, v_from, p_to, v_uid, v_notes);

  return p_to;
end;
$$;

-- Admin overview --------------------------------------------------------------------

create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_max_age integer := coalesce(
    (select (value #>> '{}')::integer from public.platform_settings where key = 'verification_max_age_days'), 365);
  v_result jsonb;
begin
  if not public.is_editor() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'universities', (select coalesce(jsonb_object_agg(s, n), '{}') from (select verification_status::text s, count(*) n from public.universities group by 1) x),
    'programmes', (select coalesce(jsonb_object_agg(s, n), '{}') from (select verification_status::text s, count(*) n from public.programmes group by 1) x),
    'scholarships', (select coalesce(jsonb_object_agg(s, n), '{}') from (select verification_status::text s, count(*) n from public.scholarships group by 1) x),
    'outdated', (
      (select count(*) from public.universities where verification_status = 'verified' and last_verified_at < now() - make_interval(days => v_max_age))
      + (select count(*) from public.programmes where verification_status = 'verified' and last_verified_at < now() - make_interval(days => v_max_age))
      + (select count(*) from public.scholarships where verification_status = 'verified' and last_verified_at < now() - make_interval(days => v_max_age))),
    'users', case when public.is_admin() then (select count(*) from public.profiles) end,
    'staff', case when public.is_admin() then (select count(distinct user_id) from public.user_roles where role > 'student') end,
    'recent', (
      select coalesce(jsonb_agg(r), '[]') from (
        select a.table_name, a.record_key, a.action, a.changed_columns, a.changed_at,
               coalesce(a.new_data ->> 'name', a.new_data ->> 'title', a.old_data ->> 'name', a.old_data ->> 'title') as label,
               p.full_name as changed_by_name
        from public.audit_logs a
        left join public.profiles p on p.id = a.changed_by
        where a.table_name in ('universities', 'programmes', 'scholarships')
        order by a.changed_at desc
        limit 12
      ) r)
  ) into v_result;
  return v_result;
end;
$$;

-- Names of staff members, so editors can see who did what in a record's history
-- without being able to read anyone's profile.
create or replace function public.staff_names(p_ids uuid[])
returns table (id uuid, full_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, coalesce(p.full_name, 'Staff member')
  from public.profiles p
  where public.is_editor()
    and p.id = any (p_ids)
    and exists (select 1 from public.user_roles ur where ur.user_id = p.id and ur.role > 'student');
$$;

-- Row Level Security: staff access ------------------------------------------------------

alter table public.campuses enable row level security;
alter table public.faculties enable row level security;
alter table public.departments enable row level security;
alter table public.record_workflow enable row level security;
alter table public.verification_records enable row level security;
alter table public.audit_logs enable row level security;
alter table public.platform_settings enable row level security;

-- Inside the admin area, staff can read every record, whatever its status.
do $$
declare
  t text;
begin
  foreach t in array array[
    'universities', 'programmes', 'scholarships', 'tuition_fees', 'programme_intakes',
    'admission_requirements', 'language_requirements', 'required_documents', 'application_fees',
    'scholarship_degree_levels', 'scholarship_subjects', 'scholarship_programmes',
    'scholarship_eligibility', 'campuses', 'faculties', 'departments', 'countries', 'cities',
    'country_resources', 'living_costs', 'platform_settings',
    'record_workflow', 'verification_records', 'audit_logs'
  ] loop
    -- "(select ...)" lets Postgres evaluate the check once per query, not per row.
    execute format(
      'create policy "Staff read all" on public.%I for select to authenticated
         using ((select public.in_staff_context()))', t);
  end loop;
end;
$$;

-- Public read for the new structure tables follows the university.
create policy "Public read" on public.campuses for select to anon, authenticated
  using (exists (select 1 from public.universities u where u.id = university_id));
create policy "Public read" on public.faculties for select to anon, authenticated
  using (exists (select 1 from public.universities u where u.id = university_id));
create policy "Public read" on public.departments for select to anon, authenticated
  using (exists (select 1 from public.faculties f where f.id = faculty_id));
create policy "Public read public settings" on public.platform_settings for select to anon, authenticated
  using (is_public);

-- Reviewed records: create as draft, edit only while draft or rejected.
do $$
declare
  t text;
begin
  foreach t in array array['universities', 'programmes', 'scholarships'] loop
    execute format(
      'create policy "Editors create" on public.%I for insert to authenticated with check (public.is_editor())', t);
    execute format(
      'create policy "Editors edit drafts" on public.%I for update to authenticated
         using (public.is_editor() and verification_status in (''draft'', ''rejected''))
         with check (public.is_editor() and verification_status in (''draft'', ''rejected''))', t);
    execute format(
      'create policy "Admins delete unpublished drafts" on public.%I for delete to authenticated
         using (public.is_admin() and verification_status = ''draft'' and last_verified_at is null)', t);
  end loop;
end;
$$;

-- Child rows: writable by editors while the parent record is editable.
do $$
declare
  spec text[];
begin
  foreach spec slice 1 in array array[
    array['tuition_fees', 'programmes', 'programme_id'],
    array['programme_intakes', 'programmes', 'programme_id'],
    array['admission_requirements', 'programmes', 'programme_id'],
    array['language_requirements', 'programmes', 'programme_id'],
    array['required_documents', 'programmes', 'programme_id'],
    array['application_fees', 'programmes', 'programme_id'],
    array['scholarship_degree_levels', 'scholarships', 'scholarship_id'],
    array['scholarship_subjects', 'scholarships', 'scholarship_id'],
    array['scholarship_programmes', 'scholarships', 'scholarship_id'],
    array['scholarship_eligibility', 'scholarships', 'scholarship_id'],
    array['campuses', 'universities', 'university_id'],
    array['faculties', 'universities', 'university_id']
  ] loop
    execute format(
      'create policy "Editors insert while parent is editable" on public.%1$I for insert to authenticated
         with check (public.record_is_editable(%2$L, %3$I));
       create policy "Editors update while parent is editable" on public.%1$I for update to authenticated
         using (public.record_is_editable(%2$L, %3$I)) with check (public.record_is_editable(%2$L, %3$I));
       create policy "Editors delete while parent is editable" on public.%1$I for delete to authenticated
         using (public.record_is_editable(%2$L, %3$I))',
      spec[1], spec[2], spec[3]);
  end loop;
end;
$$;

create policy "Editors write while university is editable" on public.departments for all to authenticated
  using (public.is_editor() and exists (
    select 1 from public.faculties f
    where f.id = faculty_id and public.record_is_editable('universities', f.university_id)))
  with check (public.is_editor() and exists (
    select 1 from public.faculties f
    where f.id = faculty_id and public.record_is_editable('universities', f.university_id)));

-- Reference data: editors may add cities and sources; admins manage everything.
create policy "Editors add cities" on public.cities for insert to authenticated with check (public.is_editor());
create policy "Editors add sources" on public.data_sources for insert to authenticated with check (public.is_editor());
do $$
declare
  t text;
begin
  foreach t in array array[
    'cities', 'data_sources', 'countries', 'currencies', 'degree_levels', 'subject_categories',
    'country_resources', 'living_costs', 'exchange_rates', 'platform_settings'
  ] loop
    execute format(
      'create policy "Admins manage" on public.%I for all to authenticated
         using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end;
$$;

-- Grants (RLS above decides what each role may actually do) -----------------------------

revoke all on
  public.campuses, public.faculties, public.departments, public.platform_settings,
  public.record_workflow, public.verification_records, public.audit_logs
from anon, authenticated;
grant select on public.campuses, public.faculties, public.departments, public.platform_settings to anon, authenticated;
grant select on public.record_workflow, public.verification_records, public.audit_logs to authenticated;
-- Those three internal tables are written only by triggers and workflow functions.
grant insert, update, delete on
  public.universities, public.programmes, public.scholarships, public.tuition_fees,
  public.programme_intakes, public.admission_requirements, public.language_requirements,
  public.required_documents, public.application_fees, public.scholarship_degree_levels,
  public.scholarship_subjects, public.scholarship_programmes, public.scholarship_eligibility,
  public.campuses, public.faculties, public.departments, public.cities, public.data_sources,
  public.countries, public.currencies, public.degree_levels, public.subject_categories,
  public.country_resources, public.living_costs, public.exchange_rates, public.platform_settings
to authenticated;

grant execute on function
  public.transition_record(text, uuid, public.verification_status, text),
  public.admin_overview(),
  public.record_is_editable(text, uuid),
  public.staff_names(uuid[])
to authenticated;
revoke execute on function
  public.transition_record(text, uuid, public.verification_status, text),
  public.admin_overview(),
  public.staff_names(uuid[]),
  public.record_is_editable(text, uuid)
from public, anon;
