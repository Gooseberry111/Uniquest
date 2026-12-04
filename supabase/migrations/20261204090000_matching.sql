-- Uniquest: matching (Phase 5)
--
-- 1. Entry requirements become checkable: levels and grading scales instead of text.
-- 2. Exchange rates, so budgets and fees in different currencies can be compared.
-- 3. match_candidates(): everything the matching rules need, in one request.
-- 4. Saved matches, private to the student.
-- 5. The assistant's switch and usage limits.
--
-- The scoring rules live in src/features/matching. They are plain code: the same
-- answers and the same records always give the same result.

-- 1. Checkable entry requirements ------------------------------------------------------
--
-- One row per accepted grading system. A student is compared only with the row in
-- their own system; grades are never converted. The rows a university publishes are
-- the conversion it accepts.

-- Keep any scale that was typed as free text by moving it into the description.
update public.admission_requirements
set description = description || ' (Minimum grade: ' || coalesce(min_grade::text, 'not given')
      || coalesce(', ' || nullif(trim(grade_scale), ''), '') || ')',
    min_grade = null,
    grade_scale = null
where min_grade is not null or nullif(trim(grade_scale), '') is not null;

alter table public.admission_requirements
  alter column grade_scale type public.grading_scale using null,
  add column required_level public.qualification_level check (required_level <> 'other'),
  add column min_class text;

alter table public.admission_requirements
  add constraint minimum_matches_scale check (
    public.grade_is_valid(grade_scale, min_grade, min_class)
    and grade_scale is distinct from 'other'
    and (grade_scale is null or min_grade is not null or min_class is not null));

comment on column public.admission_requirements.min_class is
  'UK honours class (first, upper_second...), used when grade_scale is uk_honours.';

-- An IELTS minimum of 65 instead of 6.5 would turn every student away. "Not valid"
-- leaves old rows alone and checks every new or edited one.
alter table public.language_requirements
  add constraint minimums_in_range check (
    public.test_score_is_valid(test, min_overall)
    and public.test_score_is_valid(test, min_component)) not valid;

-- 2. Exchange rates ----------------------------------------------------------------------

-- More currencies students may budget in. The ECB publishes a rate for each.
insert into public.currencies (code, name, symbol, minor_units) values
  ('BRL', 'Brazilian real', 'R$', 2),
  ('CHF', 'Swiss franc', 'CHF', 2),
  ('CZK', 'Czech koruna', 'Kč', 2),
  ('HUF', 'Hungarian forint', 'Ft', 2),
  ('IDR', 'Indonesian rupiah', 'Rp', 2),
  ('ILS', 'Israeli new shekel', '₪', 2),
  ('INR', 'Indian rupee', '₹', 2),
  ('ISK', 'Icelandic króna', 'kr', 0),
  ('MXN', 'Mexican peso', '$', 2),
  ('PHP', 'Philippine peso', '₱', 2),
  ('RON', 'Romanian leu', 'lei', 2),
  ('THB', 'Thai baht', '฿', 2),
  ('TRY', 'Turkish lira', '₺', 2)
on conflict (code) do nothing;

-- Units of each currency per euro on 3 December 2026.
insert into public.exchange_rates (base_currency, quote_currency, rate, rate_date, source)
select 'EUR', v.code, v.rate, date '2026-12-03', 'European Central Bank, euro reference rates'
from (values
  ('AUD', 1.6363), ('BRL', 6.0878), ('CAD', 1.5439), ('CHF', 0.9187), ('CNY', 7.2094),
  ('CZK', 24.331), ('DKK', 7.4733), ('GBP', 0.83400), ('HKD', 8.4807), ('HUF', 369.48),
  ('IDR', 19926.61), ('ILS', 3.5370), ('INR', 100.6625), ('ISK', 137.00), ('JPY', 173.61),
  ('KRW', 1430.79), ('MXN', 21.2791), ('MYR', 4.5132), ('NOK', 10.6770), ('NZD', 2.0041),
  ('PHP', 69.396), ('PLN', 4.4325), ('RON', 5.3420), ('SEK', 11.2225), ('SGD', 1.4007),
  ('THB', 36.612), ('TRY', 55.0911), ('USD', 1.0827), ('ZAR', 18.7806)
) as v (code, rate)
on conflict (base_currency, quote_currency, rate_date) do nothing;

insert into public.exchange_rates (base_currency, quote_currency, rate, rate_date, source) values
  ('EUR', 'GHS', 12.7775, '2026-12-03', 'Bank of Ghana interbank rate, via frankfurter.dev'),
  ('EUR', 'KES', 141.3, '2026-12-03', 'Central Bank of Kenya indicative rate, via frankfurter.dev'),
  ('EUR', 'NGN', 1497.5576, '2026-12-03', 'Central Bank of Nigeria official rate, via frankfurter.dev'),
  -- Both currencies have a fixed official rate to the US dollar.
  ('EUR', 'AED', round(1.0827 * 3.6725, 4), '2026-12-03', 'Official US dollar peg (3.6725) at the ECB dollar rate'),
  ('EUR', 'QAR', round(1.0827 * 3.64, 4), '2026-12-03', 'Official US dollar peg (3.64) at the ECB dollar rate')
on conflict (base_currency, quote_currency, rate_date) do nothing;

create view public.latest_exchange_rates
with (security_invoker = true)
as
select distinct on (quote_currency) quote_currency as currency, rate, rate_date, source
from public.exchange_rates
where base_currency = 'EUR'
order by quote_currency, rate_date desc;

revoke all on public.latest_exchange_rates from anon, authenticated;
grant select on public.latest_exchange_rates to anon, authenticated;

-- 3. Candidates ----------------------------------------------------------------------------

-- Programmes at the wanted level that could interest the student, best leads first,
-- with the facts the matching rules use. SECURITY INVOKER: only published records.
-- With subjects given, programmes in unrelated subjects are left out. Countries only
-- affect the order, so good options elsewhere can still be suggested.
create or replace function public.match_candidates(
  p_degree_level uuid,
  p_subjects uuid[] default '{}',
  p_countries uuid[] default '{}',
  p_nationality text default null,
  p_limit integer default 200
)
returns table (
  id uuid,
  slug text,
  title text,
  duration_months smallint,
  teaching_languages text[],
  subject_id uuid,
  subject_name text,
  university_slug text,
  university_name text,
  institution_type public.institution_type,
  city_name text,
  country_id uuid,
  country_slug text,
  country_name text,
  country_iso2 text,
  region text,
  tuition jsonb,
  living jsonb,
  intakes jsonb,
  requirements jsonb,
  languages jsonb,
  scholarships jsonb,
  verification_status public.verification_status,
  last_verified_at timestamptz,
  total_count bigint
)
language sql
stable
set search_path = ''
as $$
  with wanted as (
    select s.id, s.parent_id
    from public.subject_categories s
    where s.id = any (p_subjects)
  ),
  leads as (
    select
      p.id, p.slug, p.title, p.duration_months, p.teaching_languages, p.degree_level_id,
      p.verification_status, p.last_verified_at,
      s.id as subject_id, s.parent_id as subject_parent_id, s.name as subject_name,
      u.id as university_id, u.slug as university_slug, u.name as university_name,
      u.institution_type, u.city_id,
      c.id as country_id, c.slug as country_slug, c.name as country_name,
      c.iso2::text as country_iso2, c.region,
      case
        when s.id in (select w.id from wanted w) or s.parent_id in (select w.id from wanted w) then 2
        when s.id in (select w.parent_id from wanted w)
          or s.parent_id in (select w.parent_id from wanted w) then 1
        else 0
      end as subject_rank,
      case
        when c.id = any (p_countries) then 2
        when c.region in (select x.region from public.countries x where x.id = any (p_countries)) then 1
        else 0
      end as country_rank
    from public.programmes p
    join public.universities u on u.id = p.university_id
    join public.countries c on c.id = u.country_id
    left join public.subject_categories s on s.id = p.subject_category_id
    where p.degree_level_id = p_degree_level
  ),
  chosen as (
    select l.*, t.annual_amount_eur, count(*) over () as total_count
    from leads l
    left join public.programme_annual_tuition t
      on t.programme_id = l.id and t.student_category = 'international'
    where coalesce(cardinality(p_subjects), 0) = 0 or l.subject_rank > 0 or l.subject_id is null
    order by l.subject_rank desc, l.country_rank desc, t.annual_amount_eur asc nulls last, l.title, l.id
    limit least(greatest(p_limit, 1), 300)
  )
  select
    x.id, x.slug, x.title, x.duration_months, x.teaching_languages, x.subject_id, x.subject_name,
    x.university_slug, x.university_name, x.institution_type, ci.name,
    x.country_id, x.country_slug, x.country_name, x.country_iso2, x.region,
    (select coalesce(jsonb_agg(jsonb_build_object(
        'category', t.student_category, 'annual', t.annual_amount, 'currency', t.currency_code,
        'period', t.billing_period, 'year', t.academic_year)), '[]')
       from public.programme_annual_tuition t where t.programme_id = x.id),
    -- City figures where we have them, the country's otherwise.
    (select coalesce(jsonb_agg(jsonb_build_object(
        'category', l.category, 'min', l.monthly_min, 'max', l.monthly_max,
        'currency', l.currency_code, 'year', l.reference_year, 'city', l.city_id is not null)), '[]')
       from (select distinct on (lc.category) lc.*
               from public.living_costs lc
              where lc.country_id = x.country_id and (lc.city_id is null or lc.city_id = x.city_id)
              order by lc.category, (lc.city_id is null), lc.reference_year desc) l),
    (select coalesce(jsonb_agg(jsonb_build_object(
        'month', i.intake_month, 'year', i.academic_year, 'deadline', i.application_deadline,
        'appliesTo', i.applies_to) order by i.academic_year, i.intake_month), '[]')
       from public.programme_intakes i where i.programme_id = x.id),
    (select coalesce(jsonb_agg(jsonb_build_object(
        'description', r.description, 'level', r.required_level, 'scale', r.grade_scale,
        'minGrade', r.min_grade, 'minClass', r.min_class) order by r.sort_order, r.created_at), '[]')
       from public.admission_requirements r where r.programme_id = x.id),
    (select coalesce(jsonb_agg(jsonb_build_object(
        'test', r.test, 'overall', r.min_overall, 'component', r.min_component) order by r.test), '[]')
       from public.language_requirements r where r.programme_id = x.id),
    -- Scholarships whose published rules include this programme. A restriction that is
    -- not on record is not assumed; the scholarship page shows what is known.
    (select coalesce(jsonb_agg(s.item order by s.deadline nulls last, s.name), '[]')
       from (
         select sc.name, sc.application_deadline as deadline, jsonb_build_object(
             'slug', sc.slug, 'name', sc.name, 'funding', sc.funding_type,
             'coversTuition', sc.covers_tuition, 'deadline', sc.application_deadline,
             'nationalityKnown', sc.open_to_all_nationalities or e.listed) as item
         from public.scholarships sc
         cross join lateral (
           select coalesce(p_nationality is not null and exists (
             select 1 from public.scholarship_eligibility se
             where se.scholarship_id = sc.id and se.nationality_iso2 = upper(p_nationality)), false) as listed
         ) e
         where (sc.application_deadline is null or sc.application_deadline >= current_date)
           and case
             when exists (select 1 from public.scholarship_programmes sp where sp.scholarship_id = sc.id)
               then exists (select 1 from public.scholarship_programmes sp
                            where sp.scholarship_id = sc.id and sp.programme_id = x.id)
             when sc.university_id is not null then sc.university_id = x.university_id
             else sc.country_id = x.country_id
           end
           and (not exists (select 1 from public.scholarship_degree_levels d where d.scholarship_id = sc.id)
             or exists (select 1 from public.scholarship_degree_levels d
                        where d.scholarship_id = sc.id and d.degree_level_id = x.degree_level_id))
           and (not exists (select 1 from public.scholarship_subjects ss where ss.scholarship_id = sc.id)
             or exists (select 1 from public.scholarship_subjects ss
                        where ss.scholarship_id = sc.id
                          and ss.subject_category_id in (x.subject_id, x.subject_parent_id)))
           and (p_nationality is null or sc.open_to_all_nationalities or e.listed)
         order by sc.application_deadline nulls last, sc.name
         limit 5
       ) s),
    x.verification_status, x.last_verified_at, x.total_count
  from chosen x
  left join public.cities ci on ci.id = x.city_id
  order by x.subject_rank desc, x.country_rank desc, x.annual_amount_eur asc nulls last, x.title, x.id;
$$;

grant execute on function public.match_candidates(uuid, uuid[], uuid[], text, integer) to anon, authenticated;

-- Weights stay configurable in platform_settings, but a typo must not break matching.
create or replace function public.matching_weights_are_valid(w jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(w) = 'object'
    and w ?& array['academic', 'financial', 'programme', 'country', 'other']
    and (select count(*) = 5 and bool_and(jsonb_typeof(e.value) = 'number')
         from jsonb_each(w) e)
    and (select bool_and((e.value #>> '{}') ~ '^[0-9]+(\.[0-9]+)?$')
         from jsonb_each(w) e)
    and (select sum(case when (e.value #>> '{}') ~ '^[0-9]+(\.[0-9]+)?$'
                         then (e.value #>> '{}')::numeric else 0 end) = 100
         from jsonb_each(w) e);
$$;

alter table public.platform_settings
  add constraint matching_weights_add_up check (
    key <> 'matching_weights' or public.matching_weights_are_valid(value));

-- 4. Saved matches ---------------------------------------------------------------------------

create type public.eligibility_status as enum (
  'meets', 'potentially_meets', 'insufficient_information', 'does_not_meet'
);
create type public.match_category as enum ('strong', 'budget', 'scholarship', 'reach', 'alternative');

-- The answers behind a search, kept so it can be run again on current records.
create table public.match_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  criteria jsonb not null check (jsonb_typeof(criteria) = 'object' and pg_column_size(criteria) < 16384),
  weights jsonb not null check (public.matching_weights_are_valid(weights)),
  created_at timestamptz not null default now()
);
create index match_sessions_user_idx on public.match_sessions (user_id, created_at desc);

-- What came out that day, to show what has changed since.
create table public.match_results (
  session_id uuid not null references public.match_sessions (id) on delete cascade,
  programme_id uuid not null references public.programmes (id) on delete cascade,
  score smallint check (score between 0 and 100),
  eligibility public.eligibility_status not null,
  category public.match_category not null,
  primary key (session_id, programme_id)
);
create index match_results_programme_idx on public.match_results (programme_id);

create or replace function public.limit_match_sessions()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.match_sessions where user_id = new.user_id) >= 20 then
    raise exception 'You can keep 20 saved searches. Delete one first.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger limit_match_sessions before insert on public.match_sessions
  for each row execute function public.limit_match_sessions();

alter table public.match_sessions enable row level security;
alter table public.match_results enable row level security;
revoke all on public.match_sessions, public.match_results from anon, authenticated;
grant select, insert, delete on public.match_sessions, public.match_results to authenticated;

create policy "Own rows only" on public.match_sessions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own sessions only" on public.match_results for all to authenticated
  using (exists (select 1 from public.match_sessions s
                 where s.id = session_id and s.user_id = (select auth.uid())))
  with check (exists (select 1 from public.match_sessions s
                      where s.id = session_id and s.user_id = (select auth.uid())));

-- p_results: [{"programme_id": "...", "score": 82, "eligibility": "meets", "category": "strong"}]
create or replace function public.save_match_session(
  p_title text, p_criteria jsonb, p_weights jsonb, p_results jsonb
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.match_sessions (title, criteria, weights)
  values (p_title, p_criteria, p_weights)
  returning id into v_id;
  insert into public.match_results (session_id, programme_id, score, eligibility, category)
  select v_id, r.programme_id, r.score, r.eligibility, r.category
  from jsonb_to_recordset(p_results) as r (
    programme_id uuid, score smallint,
    eligibility public.eligibility_status, category public.match_category)
  limit 300;
  return v_id;
end;
$$;

revoke execute on function public.save_match_session(text, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_match_session(text, jsonb, jsonb, jsonb) to authenticated;

-- 5. Assistant ---------------------------------------------------------------------------------

insert into public.platform_settings (key, value, description, is_public) values
  ('assistant',
   '{"enabled": false, "per_minute": 6, "per_student_per_day": 40, "total_per_day": 1000}',
   'The chat assistant. Turn it on after deploying the Edge Function and setting its OpenAI key. Limits count messages.',
   true);

-- When each message was sent, for rate limiting. Never what it said.
create table public.assistant_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  requested_at timestamptz not null default now()
);
create index assistant_requests_user_idx on public.assistant_requests (user_id, requested_at desc);
create index assistant_requests_time_idx on public.assistant_requests (requested_at);
alter table public.assistant_requests enable row level security;
revoke all on public.assistant_requests from anon, authenticated;

-- Called by the Edge Function with the student's own token, before any paid request.
-- It proves who is asking, checks the switch and the limits, and counts the message.
-- Returns how many messages are left today. Error codes: UQ001 off, UQ002 too fast,
-- UQ003 the student's daily limit, UQ004 everyone's daily limit.
create or replace function public.use_assistant()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_settings jsonb := (select value from public.platform_settings where key = 'assistant');
  v_daily integer := coalesce((v_settings ->> 'per_student_per_day')::integer, 40);
  v_used integer;
begin
  if v_uid is null then
    raise exception 'Log in to use the assistant' using errcode = '42501';
  end if;
  if coalesce((v_settings ->> 'enabled')::boolean, false) is not true then
    raise exception 'The assistant is switched off' using errcode = 'UQ001';
  end if;

  -- One at a time, so parallel requests cannot slip past a limit.
  perform pg_advisory_xact_lock(hashtext('uniquest.use_assistant'));
  delete from public.assistant_requests where requested_at < now() - interval '1 day';

  if (select count(*) from public.assistant_requests
      where user_id = v_uid and requested_at > now() - interval '1 minute')
     >= coalesce((v_settings ->> 'per_minute')::integer, 6) then
    raise exception 'Too many messages in a minute' using errcode = 'UQ002';
  end if;
  select count(*) into v_used from public.assistant_requests where user_id = v_uid;
  if v_used >= v_daily then
    raise exception 'Daily limit reached' using errcode = 'UQ003';
  end if;
  if (select count(*) from public.assistant_requests)
     >= coalesce((v_settings ->> 'total_per_day')::integer, 1000) then
    raise exception 'The assistant is busy' using errcode = 'UQ004';
  end if;

  insert into public.assistant_requests (user_id) values (v_uid);
  return v_daily - v_used - 1;
end;
$$;

revoke execute on function public.use_assistant() from public, anon;
grant execute on function public.use_assistant() to authenticated;
