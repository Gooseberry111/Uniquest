-- Uniquest: financial tools and comparison (Phase 6)
--
-- 1. Exchange rates refresh themselves once a day.
-- 2. One source of facts for matching, comparison and the cost calculator.
-- 3. Financial plans and saved comparisons, private to the student.

-- 1. Exchange rates ----------------------------------------------------------------------

-- Store rates in the format of frankfurter.dev: [{"date", "base", "quote", "rate"}].
-- Anything that looks wrong is skipped, so a bad answer can never replace a good rate:
-- unknown currencies, other base currencies, future or old dates, and rates that
-- moved to less than half or more than double the last one.
create or replace function public.store_exchange_rates(p_rates jsonb, p_source text)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.exchange_rates (base_currency, quote_currency, rate, rate_date, source)
  select 'EUR', r.quote, r.rate, r.date, p_source
  from jsonb_to_recordset(p_rates) as r (date date, base text, quote text, rate numeric)
  join public.currencies c on c.code = r.quote
  left join lateral (
    select x.rate from public.exchange_rates x
    where x.base_currency = 'EUR' and x.quote_currency = r.quote
    order by x.rate_date desc limit 1
  ) last on true
  where r.base = 'EUR' and r.quote <> 'EUR' and r.rate > 0
    and r.date between current_date - 14 and current_date + 1
    and (last.rate is null or r.rate between last.rate / 2 and last.rate * 2)
  on conflict (base_currency, quote_currency, rate_date) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Fetch today's official rates. Returns how many new ones were stored. One source
-- failing doesn't stop the others; the last good rate simply stays in use.
create or replace function public.refresh_exchange_rates()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_source record;
  v_status integer;
  v_content text;
  v_total integer := 0;
  v_count integer;
begin
  for v_source in
    select * from (values
      ('ECB', null, 'European Central Bank, euro reference rates, via frankfurter.dev'),
      ('BOG', 'GHS', 'Bank of Ghana interbank rate, via frankfurter.dev'),
      ('CBK', 'KES', 'Central Bank of Kenya indicative rate, via frankfurter.dev'),
      ('CBN', 'NGN', 'Central Bank of Nigeria official rate, via frankfurter.dev')
    ) as s (provider, currency, label)
  loop
    begin
      -- Dynamic, because the http extension may not be installed everywhere.
      execute 'select status, content from extensions.http_get($1)'
        into v_status, v_content
        using 'https://api.frankfurter.dev/v2/rates?base=EUR&providers=' || v_source.provider
              || coalesce('&quotes=' || v_source.currency, '');
      if v_status = 200 then
        v_total := v_total + public.store_exchange_rates(v_content::jsonb, v_source.label);
      else
        raise warning 'Exchange rates from % answered %', v_source.provider, v_status;
      end if;
    exception when others then
      raise warning 'Exchange rates from % failed: %', v_source.provider, sqlerrm;
    end;
  end loop;

  -- Two currencies have a fixed official rate to the US dollar.
  insert into public.exchange_rates (base_currency, quote_currency, rate, rate_date, source)
  select 'EUR', p.code, round(usd.rate * p.peg, 4), usd.rate_date,
         'Official US dollar peg (' || p.peg || ') at the ECB dollar rate'
  from (values ('AED', 3.6725), ('QAR', 3.64)) as p (code, peg)
  cross join (
    select rate, rate_date from public.exchange_rates
    where base_currency = 'EUR' and quote_currency = 'USD'
    order by rate_date desc limit 1
  ) usd
  on conflict (base_currency, quote_currency, rate_date) do nothing;
  get diagnostics v_count = row_count;
  return v_total + v_count;
end;
$$;

-- For the database's own schedule only, never through the API.
revoke execute on function
  public.store_exchange_rates(jsonb, text), public.refresh_exchange_rates()
from public, anon, authenticated;

-- Every day at 16:15 UTC, after the European Central Bank has published.
do $$
begin
  create extension if not exists http with schema extensions;
exception when others then
  raise notice 'The http extension is not available: %', sqlerrm;
end;
$$;
do $$
begin
  create extension if not exists pg_cron with schema pg_catalog;
  execute $job$
    select cron.schedule('refresh-exchange-rates', '15 16 * * *', 'select public.refresh_exchange_rates()')
  $job$;
exception when others then
  raise notice 'Exchange rates will not refresh on a schedule: %', sqlerrm;
end;
$$;
do $$
begin
  perform public.refresh_exchange_rates();
end;
$$;

-- 2. Facts -----------------------------------------------------------------------------------

-- Monthly living costs: the city's figures where there are any, the country's otherwise.
create or replace function public.living_costs_for(p_country uuid, p_city uuid default null)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'category', l.category, 'min', l.monthly_min, 'max', l.monthly_max,
      'currency', l.currency_code, 'year', l.reference_year, 'city', l.city_id is not null,
      'verifiedAt', l.last_verified_at, 'source', s.name, 'sourceUrl', s.url) order by l.category), '[]')
  from (
    select distinct on (lc.category) lc.*
    from public.living_costs lc
    where lc.country_id = p_country and (lc.city_id is null or lc.city_id = p_city)
    order by lc.category, (lc.city_id is null), lc.reference_year desc
  ) l
  left join public.data_sources s on s.id = l.source_id;
$$;

-- Everything on record about some programmes, by id or by slug. SECURITY INVOKER:
-- only published records. Used by matching, comparison and the cost calculator.
create or replace function public.programme_facts(
  p_ids uuid[] default null,
  p_slugs text[] default null,
  p_nationality text default null
)
returns table (
  id uuid,
  slug text,
  title text,
  duration_months smallint,
  study_mode public.study_mode,
  teaching_languages text[],
  official_url text,
  degree_level_id uuid,
  degree_level_code text,
  degree_level_name text,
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
  application_fees jsonb,
  living jsonb,
  intakes jsonb,
  requirements jsonb,
  languages jsonb,
  scholarships jsonb,
  verification_status public.verification_status,
  last_verified_at timestamptz
)
language sql
stable
set search_path = ''
as $$
  select
    p.id, p.slug, p.title, p.duration_months, p.study_mode, p.teaching_languages, p.official_url,
    d.id, d.code, d.name, sub.id, sub.name,
    u.slug, u.name, u.institution_type, ci.name,
    c.id, c.slug, c.name, c.iso2::text, c.region,
    (select coalesce(jsonb_agg(jsonb_build_object(
        'category', t.student_category, 'amount', t.amount, 'annual', t.annual_amount,
        'currency', t.currency_code, 'period', t.billing_period, 'year', t.academic_year,
        'status', t.verification_status, 'verifiedAt', t.last_verified_at)), '[]')
       from public.programme_annual_tuition t where t.programme_id = p.id),
    (select coalesce(jsonb_agg(jsonb_build_object(
        'amount', f.amount, 'currency', f.currency_code, 'appliesTo', f.applies_to)), '[]')
       from public.application_fees f where f.programme_id = p.id),
    public.living_costs_for(c.id, u.city_id),
    (select coalesce(jsonb_agg(jsonb_build_object(
        'month', i.intake_month, 'year', i.academic_year, 'deadline', i.application_deadline,
        'appliesTo', i.applies_to) order by i.academic_year, i.intake_month), '[]')
       from public.programme_intakes i where i.programme_id = p.id),
    (select coalesce(jsonb_agg(jsonb_build_object(
        'description', r.description, 'level', r.required_level, 'scale', r.grade_scale,
        'minGrade', r.min_grade, 'minClass', r.min_class) order by r.sort_order, r.created_at), '[]')
       from public.admission_requirements r where r.programme_id = p.id),
    (select coalesce(jsonb_agg(jsonb_build_object(
        'test', r.test, 'overall', r.min_overall, 'component', r.min_component) order by r.test), '[]')
       from public.language_requirements r where r.programme_id = p.id),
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
                            where sp.scholarship_id = sc.id and sp.programme_id = p.id)
             when sc.university_id is not null then sc.university_id = u.id
             else sc.country_id = c.id
           end
           and (not exists (select 1 from public.scholarship_degree_levels l where l.scholarship_id = sc.id)
             or exists (select 1 from public.scholarship_degree_levels l
                        where l.scholarship_id = sc.id and l.degree_level_id = d.id))
           and (not exists (select 1 from public.scholarship_subjects ss where ss.scholarship_id = sc.id)
             or exists (select 1 from public.scholarship_subjects ss
                        where ss.scholarship_id = sc.id
                          and ss.subject_category_id in (sub.id, sub.parent_id)))
           and (p_nationality is null or sc.open_to_all_nationalities or e.listed)
         order by sc.application_deadline nulls last, sc.name
         limit 5
       ) s),
    p.verification_status, p.last_verified_at
  from public.programmes p
  join public.universities u on u.id = p.university_id
  join public.countries c on c.id = u.country_id
  join public.degree_levels d on d.id = p.degree_level_id
  left join public.cities ci on ci.id = u.city_id
  left join public.subject_categories sub on sub.id = p.subject_category_id
  where p.id = any (p_ids) or p.slug = any (p_slugs);
$$;

-- The same answers as before, now built on programme_facts().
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
      p.id, p.title, s.id as subject_id,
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
    f.id, f.slug, f.title, f.duration_months, f.teaching_languages, f.subject_id, f.subject_name,
    f.university_slug, f.university_name, f.institution_type, f.city_name,
    f.country_id, f.country_slug, f.country_name, f.country_iso2, f.region,
    f.tuition, f.living, f.intakes, f.requirements, f.languages, f.scholarships,
    f.verification_status, f.last_verified_at, x.total_count
  from chosen x
  join public.programme_facts(array(select chosen.id from chosen), null, p_nationality) f on f.id = x.id
  order by x.subject_rank desc, x.country_rank desc, x.annual_amount_eur asc nulls last, x.title, x.id;
$$;

-- Universities side by side.
create or replace function public.university_facts(p_slugs text[])
returns table (
  id uuid,
  slug text,
  name text,
  institution_type public.institution_type,
  website_url text,
  founded_year smallint,
  accepts_international boolean,
  city_name text,
  country_slug text,
  country_name text,
  country_iso2 text,
  programme_count bigint,
  degree_levels text[],
  subjects text[],
  languages text[],
  intake_months smallint[],
  min_annual_tuition_eur numeric,
  max_annual_tuition_eur numeric,
  scholarship_count bigint,
  living jsonb,
  verification_status public.verification_status,
  last_verified_at timestamptz
)
language sql
stable
set search_path = ''
as $$
  select
    u.id, u.slug, u.name, u.institution_type, u.website_url, u.founded_year, u.accepts_international,
    ci.name, c.slug, c.name, c.iso2::text,
    (select count(*) from public.programmes p where p.university_id = u.id),
    (select coalesce(array_agg(distinct d.code), '{}') from public.programmes p
       join public.degree_levels d on d.id = p.degree_level_id where p.university_id = u.id),
    (select coalesce(array_agg(distinct s.name order by s.name), '{}') from public.programmes p
       join public.subject_categories s on s.id = p.subject_category_id where p.university_id = u.id),
    (select coalesce(array_agg(distinct l order by l), '{}') from public.programmes p
       cross join unnest(p.teaching_languages) l where p.university_id = u.id),
    (select coalesce(array_agg(distinct i.intake_month order by i.intake_month), '{}')
       from public.programmes p join public.programme_intakes i on i.programme_id = p.id
       where p.university_id = u.id),
    t.lowest, t.highest,
    (select count(*) from public.scholarships s
       where (s.application_deadline is null or s.application_deadline >= current_date)
         and (s.university_id = u.id or exists (
           select 1 from public.scholarship_programmes sp
           join public.programmes p on p.id = sp.programme_id
           where sp.scholarship_id = s.id and p.university_id = u.id))),
    public.living_costs_for(c.id, u.city_id),
    u.verification_status, u.last_verified_at
  from public.universities u
  join public.countries c on c.id = u.country_id
  left join public.cities ci on ci.id = u.city_id
  left join lateral (
    select min(a.annual_amount_eur) as lowest, max(a.annual_amount_eur) as highest
    from public.programmes p
    join public.programme_annual_tuition a
      on a.programme_id = p.id and a.student_category = 'international'
    where p.university_id = u.id
  ) t on true
  where u.slug = any (p_slugs);
$$;

grant execute on function
  public.living_costs_for(uuid, uuid),
  public.programme_facts(uuid[], text[], text),
  public.university_facts(text[])
to anon, authenticated;

-- 3. Plans and comparisons ------------------------------------------------------------------------

create type public.cost_category as enum (
  'tuition', 'university_fees',
  'accommodation', 'food', 'transport', 'health_insurance', 'personal',
  'other_yearly', 'application', 'visa', 'other_once'
);
create type public.cost_period as enum ('month', 'semester', 'year', 'programme', 'once');
-- Where a figure came from: a published record, an estimate, or the student.
create type public.cost_origin as enum ('record', 'estimate', 'own');
create type public.comparison_kind as enum ('programmes', 'universities');

create table public.financial_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  country_id uuid references public.countries (id) on delete set null,
  university_id uuid references public.universities (id) on delete set null,
  programme_id uuid references public.programmes (id) on delete set null,
  fee_category public.student_category not null default 'international',
  duration_months smallint not null check (duration_months between 1 and 120),
  display_currency char(3) not null references public.currencies (code),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index financial_plans_user_idx on public.financial_plans (user_id, updated_at desc);
create trigger set_updated_at before update on public.financial_plans
  for each row execute function public.set_updated_at();

-- Each figure in the currency and period it was given in. Totals are never stored:
-- they are worked out with current exchange rates whenever the plan is opened.
create table public.financial_plan_items (
  plan_id uuid not null references public.financial_plans (id) on delete cascade,
  category public.cost_category not null,
  amount numeric(12, 2) not null check (amount >= 0),
  currency_code char(3) not null references public.currencies (code),
  period public.cost_period not null,
  origin public.cost_origin not null default 'own',
  primary key (plan_id, category),
  -- A period that makes no sense for a cost would count it wrongly.
  constraint period_fits_category check (case
    when category = 'tuition' then period in ('semester', 'year', 'programme')
    when category = 'university_fees' then period in ('semester', 'year')
    when category = 'other_yearly' then period = 'year'
    when category in ('application', 'visa', 'other_once') then period = 'once'
    else period in ('month', 'year')
  end)
);

create table public.comparisons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind public.comparison_kind not null,
  title text not null check (char_length(title) between 1 and 160),
  created_at timestamptz not null default now()
);
create index comparisons_user_idx on public.comparisons (user_id, created_at desc);

create table public.comparison_items (
  comparison_id uuid not null references public.comparisons (id) on delete cascade,
  position smallint not null check (position between 1 and 4),
  programme_id uuid references public.programmes (id) on delete cascade,
  university_id uuid references public.universities (id) on delete cascade,
  primary key (comparison_id, position),
  unique (comparison_id, programme_id),
  unique (comparison_id, university_id),
  check (num_nonnulls(programme_id, university_id) = 1)
);
create index comparison_items_programme_idx on public.comparison_items (programme_id);
create index comparison_items_university_idx on public.comparison_items (university_id);

-- Arguments: how many rows one student may keep, then what to tell them.
create or replace function public.limit_rows_per_user()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_count integer;
begin
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name)
    into v_count using new.user_id;
  if v_count >= tg_argv[0]::integer then
    raise exception '%', tg_argv[1] using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger limit_rows before insert on public.financial_plans
  for each row execute function public.limit_rows_per_user(20, 'You can keep 20 plans. Delete one first.');
create trigger limit_rows before insert on public.comparisons
  for each row execute function public.limit_rows_per_user(20, 'You can keep 20 comparisons. Delete one first.');

alter table public.financial_plans enable row level security;
alter table public.financial_plan_items enable row level security;
alter table public.comparisons enable row level security;
alter table public.comparison_items enable row level security;
revoke all on
  public.financial_plans, public.financial_plan_items, public.comparisons, public.comparison_items
from anon, authenticated;
grant select, insert, update, delete on public.financial_plans, public.financial_plan_items to authenticated;
grant select, insert, delete on public.comparisons, public.comparison_items to authenticated;

create policy "Own rows only" on public.financial_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own plans only" on public.financial_plan_items for all to authenticated
  using (exists (select 1 from public.financial_plans p
                 where p.id = plan_id and p.user_id = (select auth.uid())))
  with check (exists (select 1 from public.financial_plans p
                      where p.id = plan_id and p.user_id = (select auth.uid())));
create policy "Own rows only" on public.comparisons for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own comparisons only" on public.comparison_items for all to authenticated
  using (exists (select 1 from public.comparisons c
                 where c.id = comparison_id and c.user_id = (select auth.uid())))
  with check (exists (select 1 from public.comparisons c
                      where c.id = comparison_id and c.user_id = (select auth.uid())));

-- Create a plan (p_id null) or replace one. Places are given by slug, so a plan can
-- only point at published records. SECURITY INVOKER: the policies above apply.
-- p_items: [{"category", "amount", "currency_code", "period", "origin"}]
create or replace function public.save_financial_plan(
  p_id uuid,
  p_name text,
  p_country text,
  p_university text,
  p_programme text,
  p_fee_category public.student_category,
  p_duration_months smallint,
  p_display_currency text,
  p_items jsonb
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_country uuid := (select c.id from public.countries c where c.slug = p_country);
  v_university uuid := (select u.id from public.universities u where u.slug = p_university);
  v_programme uuid := (select p.id from public.programmes p where p.slug = p_programme);
begin
  if v_id is null then
    insert into public.financial_plans
      (name, country_id, university_id, programme_id, fee_category, duration_months, display_currency)
    values (p_name, v_country, v_university, v_programme, p_fee_category, p_duration_months, p_display_currency)
    returning id into v_id;
  else
    update public.financial_plans set
      name = p_name, country_id = v_country, university_id = v_university, programme_id = v_programme,
      fee_category = p_fee_category, duration_months = p_duration_months,
      display_currency = p_display_currency
    where id = v_id;
    if not found then
      raise exception 'This plan no longer exists' using errcode = 'P0002';
    end if;
    delete from public.financial_plan_items where plan_id = v_id;
  end if;
  insert into public.financial_plan_items (plan_id, category, amount, currency_code, period, origin)
  select v_id, i.category, i.amount, i.currency_code, i.period, i.origin
  from jsonb_to_recordset(p_items) as i (
    category public.cost_category, amount numeric, currency_code text,
    period public.cost_period, origin public.cost_origin);
  return v_id;
end;
$$;

-- Save two to four published programmes or universities, in the order given.
create or replace function public.save_comparison(
  p_kind public.comparison_kind, p_title text, p_slugs text[]
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_count integer;
begin
  if cardinality(p_slugs) not between 2 and 4 then
    raise exception 'A comparison has two to four items' using errcode = '22023';
  end if;
  insert into public.comparisons (kind, title) values (p_kind, p_title) returning id into v_id;
  if p_kind = 'programmes' then
    insert into public.comparison_items (comparison_id, position, programme_id)
    select v_id, s.position, p.id
    from unnest(p_slugs) with ordinality s (slug, position)
    join public.programmes p on p.slug = s.slug;
  else
    insert into public.comparison_items (comparison_id, position, university_id)
    select v_id, s.position, u.id
    from unnest(p_slugs) with ordinality s (slug, position)
    join public.universities u on u.slug = s.slug;
  end if;
  get diagnostics v_count = row_count;
  if v_count < cardinality(p_slugs) then
    raise exception 'One of these is no longer published' using errcode = '22023';
  end if;
  return v_id;
end;
$$;

revoke execute on function
  public.save_financial_plan(uuid, text, text, text, text, public.student_category, smallint, text, jsonb),
  public.save_comparison(public.comparison_kind, text, text[])
from public, anon;
grant execute on function
  public.save_financial_plan(uuid, text, text, text, text, public.student_category, smallint, text, jsonb),
  public.save_comparison(public.comparison_kind, text, text[])
to authenticated;
