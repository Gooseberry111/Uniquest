-- Uniquest: student profiles (Phase 4)
--
-- Goals, academic background, English and budget. Only what matching and
-- scholarship eligibility need is collected, and every answer is optional.
--
-- Privacy: each table is readable and writable only by the student it belongs
-- to. There are deliberately NO staff or admin policies: nobody at Uniquest can
-- read a student's grades, nationality or budget through the API, and these
-- tables are not copied into the audit log.

create type public.qualification_level as enum ('secondary', 'diploma', 'bachelor', 'master', 'other');
create type public.grading_scale as enum (
  'gpa_4', 'gpa_5', 'cgpa_10', 'percentage', 'uk_honours', 'german', 'french_20', 'ib_45', 'other'
);
create type public.english_status as enum (
  'first_language', 'studied_in_english', 'taken', 'planned', 'not_yet'
);
create type public.scholarship_need as enum ('required', 'preferred', 'not_needed');

-- A grade only means something together with its scale. Grades on different
-- scales are never compared directly; conversion rules belong to matching.
create or replace function public.grade_is_valid(
  p_scale public.grading_scale, p_value numeric, p_text text
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p_scale is null then p_value is null and p_text is null
    when p_scale = 'uk_honours' then
      p_value is null and (p_text is null or p_text in ('first', 'upper_second', 'lower_second', 'third', 'pass'))
    when p_scale = 'other' then p_value is null and (p_text is null or char_length(p_text) <= 120)
    else p_text is null and (p_value is null or case p_scale
      when 'gpa_4' then p_value between 0 and 4
      when 'gpa_5' then p_value between 0 and 5
      when 'cgpa_10' then p_value between 0 and 10
      when 'percentage' then p_value between 0 and 100
      when 'german' then p_value between 1 and 5
      when 'french_20' then p_value between 0 and 20
      when 'ib_45' then p_value between 0 and 45
    end)
  end;
$$;

create or replace function public.test_score_is_valid(p_test public.language_test, p_score numeric)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_score is null or case p_test
    when 'ielts' then p_score between 0 and 9
    when 'toefl_ibt' then p_score between 0 and 120
    when 'pte_academic' then p_score between 10 and 90
    when 'cambridge_c1_advanced' then p_score between 142 and 210
    when 'duolingo' then p_score between 10 and 160
    else p_score between 0 and 1000
  end;
$$;

-- The student's current or most recent qualification.
create table public.academic_records (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  qualification_level public.qualification_level not null,
  field_of_study text check (char_length(field_of_study) <= 120),
  grading_scale public.grading_scale,
  grade_value numeric(6, 2),
  grade_text text,
  graduation_year smallint check (graduation_year between 1950 and 2100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint grade_matches_scale check (public.grade_is_valid(grading_scale, grade_value, grade_text))
);

create table public.student_preferences (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- Goals
  degree_level_id uuid references public.degree_levels (id) on delete set null,
  intake_month smallint check (intake_month between 1 and 12),
  intake_year smallint check (intake_year between 2020 and 2100),
  max_duration_months smallint check (max_duration_months between 1 and 120),
  institution_type public.institution_type,
  -- English
  english_status public.english_status,
  -- Budget and funding
  nationality_iso2 char(2) check (nationality_iso2 ~ '^[A-Z]{2}$'),
  budget_currency char(3) references public.currencies (code),
  max_tuition_per_year numeric(12, 2) check (max_tuition_per_year >= 0),
  max_total_per_year numeric(12, 2) check (max_total_per_year >= 0),
  scholarship_need public.scholarship_need,
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint budget_has_currency check (
    budget_currency is not null or (max_tuition_per_year is null and max_total_per_year is null)),
  constraint total_covers_tuition check (max_total_per_year >= max_tuition_per_year)
);

create table public.student_preferred_countries (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  country_id uuid not null references public.countries (id) on delete cascade,
  primary key (user_id, country_id)
);

create table public.student_preferred_subjects (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_category_id uuid not null references public.subject_categories (id) on delete cascade,
  primary key (user_id, subject_category_id)
);

create table public.student_language_scores (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  test public.language_test not null,
  overall numeric(5, 1) not null,
  lowest_component numeric(5, 1),
  taken_on date,
  primary key (user_id, test),
  constraint overall_in_range check (public.test_score_is_valid(test, overall)),
  constraint component_in_range check (public.test_score_is_valid(test, lowest_component))
);

create trigger set_updated_at before update on public.academic_records
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.student_preferences
  for each row execute function public.set_updated_at();

-- Row Level Security: own rows only ------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'academic_records', 'student_preferences', 'student_preferred_countries',
    'student_preferred_subjects', 'student_language_scores'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "Own rows only" on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end;
$$;

-- Saving (each function is one transaction, so a save is never half applied) -----------
-- SECURITY INVOKER: the policies above apply inside.

create or replace function public.save_study_goals(
  p_degree_level uuid,
  p_countries uuid[],
  p_subjects uuid[],
  p_intake_month smallint default null,
  p_intake_year smallint default null,
  p_max_duration_months smallint default null,
  p_institution_type public.institution_type default null
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if cardinality(p_countries) > 10 or cardinality(p_subjects) > 10 then
    raise exception 'Choose at most 10 countries and 10 subjects' using errcode = '22023';
  end if;

  insert into public.student_preferences
    (degree_level_id, intake_month, intake_year, max_duration_months, institution_type)
  values (p_degree_level, p_intake_month, p_intake_year, p_max_duration_months, p_institution_type)
  on conflict (user_id) do update set
    degree_level_id = excluded.degree_level_id,
    intake_month = excluded.intake_month,
    intake_year = excluded.intake_year,
    max_duration_months = excluded.max_duration_months,
    institution_type = excluded.institution_type;

  delete from public.student_preferred_countries where user_id = auth.uid();
  insert into public.student_preferred_countries (country_id)
  select distinct x from unnest(p_countries) x;

  delete from public.student_preferred_subjects where user_id = auth.uid();
  insert into public.student_preferred_subjects (subject_category_id)
  select distinct x from unnest(p_subjects) x;
end;
$$;

-- p_scores: [{"test": "ielts", "overall": 7, "lowest_component": 6.5, "taken_on": "2026-05-01"}]
create or replace function public.save_english(p_status public.english_status, p_scores jsonb default '[]')
returns void
language plpgsql
set search_path = ''
as $$
begin
  insert into public.student_preferences (english_status) values (p_status)
  on conflict (user_id) do update set english_status = excluded.english_status;

  delete from public.student_language_scores where user_id = auth.uid();
  insert into public.student_language_scores (test, overall, lowest_component, taken_on)
  select s.test, s.overall, s.lowest_component, s.taken_on
  from jsonb_to_recordset(p_scores)
    as s (test public.language_test, overall numeric, lowest_component numeric, taken_on date);
end;
$$;

-- Deleting an account -----------------------------------------------------------------
-- Removes the sign-in and, through foreign keys, everything the person owns. For
-- staff, catalogue records and the audit log stay, without the link to the person.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'You are not signed in' using errcode = '42501';
  end if;
  if exists (select 1 from public.user_roles where user_id = v_uid and role = 'admin')
     and (select count(*) from public.user_roles where role = 'admin') <= 1 then
    raise exception 'You are the only administrator. Give someone else the admin role first.'
      using errcode = '22023';
  end if;
  -- From here the request no longer acts as this person, so the audit trail does
  -- not try to reference an account that is being removed.
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
  delete from auth.users where id = v_uid;
end;
$$;

revoke execute on function
  public.save_study_goals(uuid, uuid[], uuid[], smallint, smallint, smallint, public.institution_type),
  public.save_english(public.english_status, jsonb),
  public.delete_my_account()
from public, anon;
grant execute on function
  public.save_study_goals(uuid, uuid[], uuid[], smallint, smallint, smallint, public.institution_type),
  public.save_english(public.english_status, jsonb),
  public.delete_my_account()
to authenticated;
