-- Uniquest: discovery search functions (Phase 2)
--
-- All functions are SECURITY INVOKER (the default), so Row Level Security
-- applies exactly as it does for direct table reads. Guests only ever see
-- publicly visible records.

-- Escape LIKE wildcards in user input so "%" and "_" are matched literally.
create or replace function public.like_pattern(term text)
returns text
language sql
immutable
set search_path = ''
as $$
  select '%' || replace(replace(replace(term, '\', '\\'), '%', '\%'), '_', '\_') || '%';
$$;

-- Annualised tuition per programme and student category, using the most
-- recent academic year on record. Only billing periods that can be honestly
-- annualised produce annual_amount; per-credit fees stay null so they are
-- never ranked against annual fees. Conversion to EUR uses the latest dated
-- exchange rate and is null when no rate is on record.
create or replace view public.programme_annual_tuition
with (security_invoker = true)
as
select
  latest.programme_id,
  latest.student_category,
  latest.amount,
  latest.currency_code,
  latest.billing_period,
  latest.academic_year,
  latest.verification_status,
  latest.last_verified_at,
  latest.annual_amount,
  case
    when latest.annual_amount is null then null
    when latest.currency_code = 'EUR' then latest.annual_amount
    when fx.rate is not null then round(latest.annual_amount / fx.rate, 2)
  end as annual_amount_eur,
  fx.rate_date as fx_rate_date
from (
  select distinct on (f.programme_id, f.student_category)
    f.programme_id,
    f.student_category,
    f.amount,
    f.currency_code,
    f.billing_period,
    f.academic_year,
    f.verification_status,
    f.last_verified_at,
    case f.billing_period
      when 'per_year' then f.amount
      when 'per_semester' then f.amount * 2
      when 'total_programme' then
        case
          when p.duration_months is null then null
          when p.duration_months <= 12 then f.amount
          else round(f.amount / (p.duration_months / 12.0), 2)
        end
      else null
    end as annual_amount
  from public.tuition_fees f
  join public.programmes p on p.id = f.programme_id
  order by f.programme_id, f.student_category, f.academic_year desc
) latest
left join lateral (
  select r.rate, r.rate_date
  from public.exchange_rates r
  where r.base_currency = 'EUR' and r.quote_currency = latest.currency_code
  order by r.rate_date desc
  limit 1
) fx on true;

grant select on public.programme_annual_tuition to anon, authenticated;

-- Universities --------------------------------------------------------------

create or replace function public.search_universities(
  p_query text default null,
  p_countries text[] default null,
  p_cities text[] default null,
  p_degree_levels text[] default null,
  p_subjects text[] default null,
  p_institution_types public.institution_type[] default null,
  p_tuition_min numeric default null,
  p_tuition_max numeric default null,
  p_languages text[] default null,
  p_has_scholarship boolean default null,
  p_intake_months smallint[] default null,
  p_international_only boolean default null,
  p_max_duration_months smallint default null,
  p_sort text default 'relevance',
  p_limit integer default 12,
  p_offset integer default 0
)
returns table (
  id uuid,
  slug text,
  name text,
  short_name text,
  institution_type public.institution_type,
  logo_url text,
  cover_image_url text,
  country_slug text,
  country_name text,
  country_iso2 text,
  city_name text,
  programme_count bigint,
  degree_levels text[],
  min_annual_tuition_eur numeric,
  has_scholarships boolean,
  verification_status public.verification_status,
  last_verified_at timestamptz,
  total_count bigint
)
language sql
stable
set search_path = ''
as $$
  with params as (
    select
      nullif(trim(p_query), '') as term,
      (p_degree_levels is not null or p_subjects is not null or p_languages is not null
        or p_intake_months is not null or p_max_duration_months is not null
        or p_tuition_min is not null or p_tuition_max is not null) as programme_filters
  ),
  subject_ids as (
    select s.id
    from public.subject_categories s
    where s.slug = any (p_subjects)
       or s.parent_id in (select x.id from public.subject_categories x where x.slug = any (p_subjects))
  ),
  matching_programmes as (
    select p.id, p.university_id, dl.code as level_code, t.annual_amount_eur
    from public.programmes p
    join public.degree_levels dl on dl.id = p.degree_level_id
    left join public.programme_annual_tuition t
      on t.programme_id = p.id and t.student_category = 'international'
    where (p_degree_levels is null or dl.code = any (p_degree_levels))
      and (p_subjects is null or p.subject_category_id in (select id from subject_ids))
      and (p_languages is null or p.teaching_languages && p_languages)
      and (p_max_duration_months is null or p.duration_months <= p_max_duration_months)
      and (p_intake_months is null or exists (
        select 1 from public.programme_intakes i
        where i.programme_id = p.id and i.intake_month = any (p_intake_months)))
      and (p_tuition_min is null or t.annual_amount_eur >= p_tuition_min)
      and (p_tuition_max is null or t.annual_amount_eur <= p_tuition_max)
  ),
  programme_stats as (
    select
      mp.university_id,
      count(*) as programme_count,
      array_agg(distinct mp.level_code) as levels,
      min(mp.annual_amount_eur) as min_tuition
    from matching_programmes mp
    group by mp.university_id
  ),
  scholarship_universities as (
    select s.university_id from public.scholarships s where s.university_id is not null
    union
    select p.university_id
    from public.scholarship_programmes sp
    join public.scholarships s on s.id = sp.scholarship_id
    join public.programmes p on p.id = sp.programme_id
  ),
  results as (
    select
      u.id, u.slug, u.name, u.short_name, u.institution_type, u.logo_url, u.cover_image_url,
      c.slug as country_slug, c.name as country_name, c.iso2::text as country_iso2,
      ci.name as city_name,
      coalesce(ps.programme_count, 0) as programme_count,
      coalesce(ps.levels, '{}') as degree_levels,
      ps.min_tuition as min_annual_tuition_eur,
      exists (select 1 from scholarship_universities su where su.university_id = u.id) as has_scholarships,
      u.verification_status, u.last_verified_at, u.is_featured,
      case when params.term is null then 0
        else greatest(
          extensions.similarity(u.name, params.term),
          extensions.similarity(coalesce(u.short_name, ''), params.term)
        )
      end as score
    from public.universities u
    cross join params
    join public.countries c on c.id = u.country_id
    left join public.cities ci on ci.id = u.city_id
    left join programme_stats ps on ps.university_id = u.id
    where (p_countries is null or c.slug = any (p_countries))
      and (p_cities is null or ci.slug = any (p_cities))
      and (p_institution_types is null or u.institution_type = any (p_institution_types))
      and (p_international_only is not true or u.accepts_international is true)
      and (not params.programme_filters or ps.university_id is not null)
      and (params.term is null
        or u.name ilike public.like_pattern(params.term)
        or u.short_name ilike public.like_pattern(params.term)
        or ci.name ilike public.like_pattern(params.term)
        or c.name ilike public.like_pattern(params.term)
        or exists (
          select 1
          from public.programmes p2
          left join public.subject_categories sc on sc.id = p2.subject_category_id
          where p2.university_id = u.id
            and (p2.title ilike public.like_pattern(params.term)
              or sc.name ilike public.like_pattern(params.term))))
  )
  select
    r.id, r.slug, r.name, r.short_name, r.institution_type, r.logo_url, r.cover_image_url,
    r.country_slug, r.country_name, r.country_iso2, r.city_name, r.programme_count,
    r.degree_levels, r.min_annual_tuition_eur, r.has_scholarships, r.verification_status,
    r.last_verified_at, count(*) over () as total_count
  from results r
  where (p_has_scholarship is null or r.has_scholarships = p_has_scholarship)
  order by
    case when p_sort = 'tuition_asc' then r.min_annual_tuition_eur end asc nulls last,
    case when p_sort = 'tuition_desc' then r.min_annual_tuition_eur end desc nulls last,
    case when p_sort = 'relevance' then r.score end desc,
    case when p_sort = 'relevance' then r.is_featured end desc,
    r.name asc
  limit least(greatest(p_limit, 1), 50)
  offset greatest(p_offset, 0);
$$;

-- Programmes ----------------------------------------------------------------

create or replace function public.search_programmes(
  p_query text default null,
  p_countries text[] default null,
  p_universities text[] default null,
  p_degree_levels text[] default null,
  p_subjects text[] default null,
  p_institution_types public.institution_type[] default null,
  p_tuition_min numeric default null,
  p_tuition_max numeric default null,
  p_languages text[] default null,
  p_has_scholarship boolean default null,
  p_intake_months smallint[] default null,
  p_max_duration_months smallint default null,
  p_sort text default 'relevance',
  p_limit integer default 12,
  p_offset integer default 0
)
returns table (
  id uuid,
  slug text,
  title text,
  university_slug text,
  university_name text,
  country_slug text,
  country_name text,
  country_iso2 text,
  city_name text,
  degree_level_code text,
  degree_level_name text,
  subject_name text,
  duration_months smallint,
  study_mode public.study_mode,
  teaching_languages text[],
  tuition_amount numeric,
  tuition_currency text,
  tuition_billing_period public.billing_period,
  tuition_academic_year text,
  annual_tuition_eur numeric,
  intake_months smallint[],
  next_deadline date,
  has_scholarships boolean,
  verification_status public.verification_status,
  last_verified_at timestamptz,
  total_count bigint
)
language sql
stable
set search_path = ''
as $$
  with params as (select nullif(trim(p_query), '') as term),
  subject_ids as (
    select s.id
    from public.subject_categories s
    where s.slug = any (p_subjects)
       or s.parent_id in (select x.id from public.subject_categories x where x.slug = any (p_subjects))
  ),
  results as (
    select
      p.id, p.slug, p.title,
      u.slug as university_slug, u.name as university_name,
      c.slug as country_slug, c.name as country_name, c.iso2::text as country_iso2,
      ci.name as city_name,
      dl.code as degree_level_code, dl.name as degree_level_name, dl.sort_order as level_order,
      sc.name as subject_name,
      p.duration_months, p.study_mode, p.teaching_languages,
      t.amount as tuition_amount, t.currency_code::text as tuition_currency,
      t.billing_period as tuition_billing_period, t.academic_year as tuition_academic_year,
      t.annual_amount_eur as annual_tuition_eur,
      (select array_agg(distinct i.intake_month order by i.intake_month)
         from public.programme_intakes i where i.programme_id = p.id) as intake_months,
      (select min(i.application_deadline)
         from public.programme_intakes i
         where i.programme_id = p.id and i.application_deadline >= current_date) as next_deadline,
      (exists (select 1 from public.scholarship_programmes sp
               join public.scholarships s on s.id = sp.scholarship_id
               where sp.programme_id = p.id)
        or exists (select 1 from public.scholarships s where s.university_id = u.id)) as has_scholarships,
      p.verification_status, p.last_verified_at, p.is_featured,
      case when params.term is null then 0
        else extensions.similarity(p.title, params.term) end as score
    from public.programmes p
    cross join params
    join public.universities u on u.id = p.university_id
    join public.countries c on c.id = u.country_id
    left join public.cities ci on ci.id = u.city_id
    join public.degree_levels dl on dl.id = p.degree_level_id
    left join public.subject_categories sc on sc.id = p.subject_category_id
    left join public.programme_annual_tuition t
      on t.programme_id = p.id and t.student_category = 'international'
    where (p_countries is null or c.slug = any (p_countries))
      and (p_universities is null or u.slug = any (p_universities))
      and (p_degree_levels is null or dl.code = any (p_degree_levels))
      and (p_subjects is null or p.subject_category_id in (select id from subject_ids))
      and (p_institution_types is null or u.institution_type = any (p_institution_types))
      and (p_languages is null or p.teaching_languages && p_languages)
      and (p_max_duration_months is null or p.duration_months <= p_max_duration_months)
      and (p_intake_months is null or exists (
        select 1 from public.programme_intakes i
        where i.programme_id = p.id and i.intake_month = any (p_intake_months)))
      and (p_tuition_min is null or t.annual_amount_eur >= p_tuition_min)
      and (p_tuition_max is null or t.annual_amount_eur <= p_tuition_max)
      and (params.term is null
        or p.title ilike public.like_pattern(params.term)
        or sc.name ilike public.like_pattern(params.term)
        or u.name ilike public.like_pattern(params.term)
        or ci.name ilike public.like_pattern(params.term)
        or c.name ilike public.like_pattern(params.term))
  )
  select
    r.id, r.slug, r.title, r.university_slug, r.university_name, r.country_slug, r.country_name,
    r.country_iso2, r.city_name, r.degree_level_code, r.degree_level_name, r.subject_name,
    r.duration_months, r.study_mode, r.teaching_languages, r.tuition_amount, r.tuition_currency,
    r.tuition_billing_period, r.tuition_academic_year, r.annual_tuition_eur, r.intake_months,
    r.next_deadline, r.has_scholarships, r.verification_status, r.last_verified_at,
    count(*) over () as total_count
  from results r
  where (p_has_scholarship is null or r.has_scholarships = p_has_scholarship)
  order by
    case when p_sort = 'tuition_asc' then r.annual_tuition_eur end asc nulls last,
    case when p_sort = 'tuition_desc' then r.annual_tuition_eur end desc nulls last,
    case when p_sort = 'deadline' then r.next_deadline end asc nulls last,
    case when p_sort = 'relevance' then r.score end desc,
    case when p_sort = 'relevance' then r.is_featured end desc,
    r.title asc,
    r.university_name asc
  limit least(greatest(p_limit, 1), 50)
  offset greatest(p_offset, 0);
$$;

-- Scholarships --------------------------------------------------------------

create or replace function public.search_scholarships(
  p_query text default null,
  p_countries text[] default null,
  p_universities text[] default null,
  p_degree_levels text[] default null,
  p_subjects text[] default null,
  p_funding_types public.funding_type[] default null,
  p_provider_types public.provider_type[] default null,
  p_nationality text default null,
  p_open_only boolean default null,
  p_sort text default 'deadline',
  p_limit integer default 12,
  p_offset integer default 0
)
returns table (
  id uuid,
  slug text,
  name text,
  provider_name text,
  provider_type public.provider_type,
  funding_type public.funding_type,
  amount numeric,
  currency_code text,
  amount_period text,
  covers_tuition boolean,
  application_deadline date,
  university_slug text,
  university_name text,
  country_slug text,
  country_name text,
  country_iso2 text,
  degree_levels text[],
  open_to_all_nationalities boolean,
  verification_status public.verification_status,
  last_verified_at timestamptz,
  total_count bigint
)
language sql
stable
set search_path = ''
as $$
  with params as (
    select nullif(trim(p_query), '') as term, upper(nullif(trim(p_nationality), '')) as nationality
  ),
  subject_ids as (
    select s.id
    from public.subject_categories s
    where s.slug = any (p_subjects)
       or s.parent_id in (select x.id from public.subject_categories x where x.slug = any (p_subjects))
  ),
  results as (
    select
      s.id, s.slug, s.name, s.provider_name, s.provider_type, s.funding_type, s.amount,
      s.currency_code::text as currency_code, s.amount_period, s.covers_tuition,
      s.application_deadline,
      u.slug as university_slug, u.name as university_name,
      c.slug as country_slug, c.name as country_name, c.iso2::text as country_iso2,
      coalesce((
        select array_agg(dl.code order by dl.sort_order)
        from public.scholarship_degree_levels sdl
        join public.degree_levels dl on dl.id = sdl.degree_level_id
        where sdl.scholarship_id = s.id), '{}') as degree_levels,
      s.open_to_all_nationalities, s.verification_status, s.last_verified_at, s.is_featured,
      case when params.term is null then 0
        else extensions.similarity(s.name, params.term) end as score
    from public.scholarships s
    cross join params
    left join public.universities u on u.id = s.university_id
    left join public.countries c on c.id = coalesce(s.country_id, u.country_id)
    where (p_countries is null or c.slug = any (p_countries))
      and (p_universities is null or u.slug = any (p_universities))
      and (p_funding_types is null or s.funding_type = any (p_funding_types))
      and (p_provider_types is null or s.provider_type = any (p_provider_types))
      -- Unspecified degree levels / subjects mean "not restricted on record",
      -- so those scholarships stay visible and the detail page says so.
      and (p_degree_levels is null
        or not exists (select 1 from public.scholarship_degree_levels x where x.scholarship_id = s.id)
        or exists (
          select 1 from public.scholarship_degree_levels x
          join public.degree_levels dl on dl.id = x.degree_level_id
          where x.scholarship_id = s.id and dl.code = any (p_degree_levels)))
      and (p_subjects is null
        or not exists (select 1 from public.scholarship_subjects x where x.scholarship_id = s.id)
        or exists (
          select 1 from public.scholarship_subjects x
          where x.scholarship_id = s.id and x.subject_category_id in (select id from subject_ids)))
      and (params.nationality is null
        or s.open_to_all_nationalities
        or exists (
          select 1 from public.scholarship_eligibility e
          where e.scholarship_id = s.id and e.nationality_iso2 = params.nationality))
      and (p_open_only is not true
        or s.application_deadline is null or s.application_deadline >= current_date)
      and (params.term is null
        or s.name ilike public.like_pattern(params.term)
        or s.provider_name ilike public.like_pattern(params.term)
        or u.name ilike public.like_pattern(params.term)
        or c.name ilike public.like_pattern(params.term))
  )
  select
    r.id, r.slug, r.name, r.provider_name, r.provider_type, r.funding_type, r.amount,
    r.currency_code, r.amount_period, r.covers_tuition, r.application_deadline,
    r.university_slug, r.university_name, r.country_slug, r.country_name, r.country_iso2,
    r.degree_levels, r.open_to_all_nationalities, r.verification_status, r.last_verified_at,
    count(*) over () as total_count
  from results r
  order by
    case when p_sort = 'deadline' then r.application_deadline end asc nulls last,
    case when p_sort = 'relevance' then r.score end desc,
    case when p_sort = 'relevance' then r.is_featured end desc,
    r.name asc
  limit least(greatest(p_limit, 1), 50)
  offset greatest(p_offset, 0);
$$;

-- Countries & platform overview ---------------------------------------------

create or replace function public.list_countries()
returns table (
  id uuid,
  slug text,
  iso2 text,
  name text,
  region text,
  currency_code text,
  official_languages text[],
  summary text,
  image_credit text,
  display_order integer,
  university_count bigint,
  programme_count bigint,
  scholarship_count bigint
)
language sql
stable
set search_path = ''
as $$
  select
    c.id, c.slug, c.iso2::text, c.name, c.region, c.currency_code::text, c.official_languages,
    c.summary, c.image_credit, c.display_order,
    (select count(*) from public.universities u where u.country_id = c.id),
    (select count(*) from public.programmes p
       join public.universities u on u.id = p.university_id where u.country_id = c.id),
    (select count(*) from public.scholarships s
       left join public.universities u on u.id = s.university_id
       where coalesce(s.country_id, u.country_id) = c.id)
  from public.countries c
  order by c.display_order, c.name;
$$;

-- Counts of publicly visible records. Used for honest homepage figures.
create or replace function public.platform_stats()
returns table (countries bigint, universities bigint, programmes bigint, scholarships bigint)
language sql
stable
set search_path = ''
as $$
  select
    (select count(*) from public.countries),
    (select count(*) from public.universities),
    (select count(*) from public.programmes),
    (select count(*) from public.scholarships);
$$;

-- Typical international tuition per country, only where at least three
-- comparable annual fees exist. Powers "Affordable study destinations".
create or replace function public.country_tuition_overview(p_min_samples integer default 3)
returns table (
  country_slug text,
  country_name text,
  country_iso2 text,
  sample_size bigint,
  min_annual_tuition_eur numeric,
  median_annual_tuition_eur numeric
)
language sql
stable
set search_path = ''
as $$
  select
    c.slug, c.name, c.iso2::text,
    count(*),
    min(t.annual_amount_eur),
    round(percentile_cont(0.5) within group (order by t.annual_amount_eur)::numeric, 0)
  from public.programme_annual_tuition t
  join public.programmes p on p.id = t.programme_id
  join public.universities u on u.id = p.university_id
  join public.countries c on c.id = u.country_id
  where t.student_category = 'international' and t.annual_amount_eur is not null
  group by c.slug, c.name, c.iso2, c.display_order
  having count(*) >= greatest(p_min_samples, 1)
  order by 6 asc, c.display_order;
$$;

grant execute on function
  public.like_pattern(text),
  public.is_public(public.verification_status),
  public.search_universities(text, text[], text[], text[], text[], public.institution_type[], numeric, numeric, text[], boolean, smallint[], boolean, smallint, text, integer, integer),
  public.search_programmes(text, text[], text[], text[], text[], public.institution_type[], numeric, numeric, text[], boolean, smallint[], smallint, text, integer, integer),
  public.search_scholarships(text, text[], text[], text[], text[], public.funding_type[], public.provider_type[], text, boolean, text, integer, integer),
  public.list_countries(),
  public.platform_stats(),
  public.country_tuition_overview(integer)
to anon, authenticated;
