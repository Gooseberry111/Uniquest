-- Uniquest: public catalogue schema (Phase 2)
--
-- Read-only public data used by the discovery pages: geography, currencies,
-- academic reference data, universities, programmes, fees, requirements,
-- living costs and scholarships.
--
-- Security model
--   * RLS is enabled on every table.
--   * Guests and students may only SELECT records that are publicly visible
--     (verification_status 'verified' or 'needs_updating').
--   * No INSERT / UPDATE / DELETE policies exist here. Editor and admin write
--     access, the verification workflow and audit logs arrive in Phase 3.

create extension if not exists pg_trgm with schema extensions;

-- Enums ---------------------------------------------------------------------

create type public.verification_status as enum (
  'draft', 'submitted', 'under_review', 'verified', 'rejected', 'needs_updating', 'archived'
);
create type public.institution_type as enum ('public', 'private');
create type public.student_category as enum ('domestic', 'eu_eea', 'international');
create type public.billing_period as enum ('per_year', 'per_semester', 'total_programme', 'per_credit');
create type public.study_mode as enum ('full_time', 'part_time', 'online', 'blended');
create type public.funding_type as enum ('full', 'partial');
create type public.provider_type as enum ('government', 'university', 'foundation', 'organisation');
create type public.resource_kind as enum (
  'student_visa', 'immigration', 'work_during_studies', 'post_study', 'education_portal', 'other'
);
create type public.language_test as enum (
  'ielts', 'toefl_ibt', 'pte_academic', 'cambridge_c1_advanced', 'duolingo', 'other'
);
create type public.living_cost_category as enum (
  'accommodation', 'food', 'transport', 'health_insurance', 'personal', 'other'
);
create type public.source_type as enum (
  'university_website', 'government_portal', 'scholarship_provider', 'immigration_authority', 'api', 'other'
);

-- Helpers -------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- A record is visible to the public once verified. Records flagged
-- 'needs_updating' stay visible but the UI marks them as verification due.
create or replace function public.is_public(status public.verification_status)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select status in ('verified', 'needs_updating');
$$;

-- Data sources --------------------------------------------------------------

create table public.data_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  url text not null check (url ~* '^https?://'),
  source_type public.source_type not null default 'other',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (url)
);

-- Geography & money ---------------------------------------------------------

create table public.currencies (
  code char(3) primary key check (code ~ '^[A-Z]{3}$'),
  name text not null,
  symbol text not null,
  minor_units smallint not null default 2
);

create table public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  base_currency char(3) not null references public.currencies (code),
  quote_currency char(3) not null references public.currencies (code),
  rate numeric(18, 8) not null check (rate > 0),
  rate_date date not null,
  source text not null,
  created_at timestamptz not null default now(),
  unique (base_currency, quote_currency, rate_date),
  check (base_currency <> quote_currency)
);
create index exchange_rates_lookup_idx
  on public.exchange_rates (base_currency, quote_currency, rate_date desc);

create table public.countries (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  iso2 char(2) not null unique check (iso2 ~ '^[A-Z]{2}$'),
  name text not null,
  region text not null default 'Europe',
  currency_code char(3) not null references public.currencies (code),
  official_languages text[] not null default '{}',
  summary text,
  overview text,
  image_credit text,
  is_published boolean not null default false,
  display_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.country_resources (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries (id) on delete cascade,
  kind public.resource_kind not null,
  title text not null,
  url text not null check (url ~* '^https://'),
  description text,
  last_checked_at date not null,
  source_id uuid references public.data_sources (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (country_id, url)
);
create index country_resources_country_idx on public.country_resources (country_id);

create table public.cities (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries (id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  created_at timestamptz not null default now(),
  unique (country_id, slug)
);
create index cities_name_trgm_idx on public.cities using gin (name extensions.gin_trgm_ops);

-- Academic reference data ---------------------------------------------------

create table public.degree_levels (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z_]+$'),
  name text not null,
  sort_order smallint not null default 0
);

create table public.subject_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  parent_id uuid references public.subject_categories (id) on delete restrict,
  sort_order smallint not null default 0
);
create index subject_categories_parent_idx on public.subject_categories (parent_id);

-- Universities --------------------------------------------------------------

create table public.universities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  short_name text,
  country_id uuid not null references public.countries (id) on delete restrict,
  city_id uuid references public.cities (id) on delete set null,
  institution_type public.institution_type not null,
  website_url text check (website_url ~* '^https?://'),
  logo_url text,
  cover_image_url text,
  description text,
  campus_info text,
  international_info text,
  student_services text,
  founded_year smallint check (founded_year between 800 and 2100),
  accepts_international boolean,
  is_featured boolean not null default false,
  verification_status public.verification_status not null default 'draft',
  last_verified_at timestamptz,
  source_id uuid references public.data_sources (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index universities_country_idx on public.universities (country_id);
create index universities_city_idx on public.universities (city_id);
create index universities_status_idx on public.universities (verification_status);
create index universities_name_trgm_idx on public.universities using gin (name extensions.gin_trgm_ops);

-- Programmes ----------------------------------------------------------------

create table public.programmes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  university_id uuid not null references public.universities (id) on delete restrict,
  title text not null,
  degree_level_id uuid not null references public.degree_levels (id),
  subject_category_id uuid references public.subject_categories (id) on delete set null,
  award_title text,
  duration_months smallint check (duration_months between 1 and 120),
  ects_credits smallint check (ects_credits > 0),
  study_mode public.study_mode not null default 'full_time',
  teaching_languages text[] not null default '{}',
  description text,
  official_url text check (official_url ~* '^https?://'),
  application_url text check (application_url ~* '^https?://'),
  is_featured boolean not null default false,
  verification_status public.verification_status not null default 'draft',
  last_verified_at timestamptz,
  source_id uuid references public.data_sources (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index programmes_university_idx on public.programmes (university_id);
create index programmes_degree_idx on public.programmes (degree_level_id);
create index programmes_subject_idx on public.programmes (subject_category_id);
create index programmes_status_idx on public.programmes (verification_status);
create index programmes_title_trgm_idx on public.programmes using gin (title extensions.gin_trgm_ops);

create table public.programme_intakes (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete cascade,
  intake_month smallint not null check (intake_month between 1 and 12),
  academic_year text not null check (academic_year ~ '^[0-9]{4}/[0-9]{2}$'),
  applications_open date,
  application_deadline date,
  applies_to public.student_category,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index programme_intakes_programme_idx on public.programme_intakes (programme_id);
create index programme_intakes_deadline_idx on public.programme_intakes (application_deadline);

create table public.tuition_fees (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete cascade,
  student_category public.student_category not null,
  amount numeric(12, 2) not null check (amount >= 0),
  currency_code char(3) not null references public.currencies (code),
  billing_period public.billing_period not null,
  academic_year text not null check (academic_year ~ '^[0-9]{4}/[0-9]{2}$'),
  notes text,
  verification_status public.verification_status not null default 'draft',
  last_verified_at timestamptz,
  source_id uuid references public.data_sources (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (programme_id, student_category, academic_year)
);
create index tuition_fees_programme_idx on public.tuition_fees (programme_id);

create table public.application_fees (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete cascade,
  amount numeric(12, 2) not null check (amount >= 0),
  currency_code char(3) not null references public.currencies (code),
  applies_to public.student_category,
  notes text,
  last_verified_at timestamptz,
  source_id uuid references public.data_sources (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index application_fees_programme_idx on public.application_fees (programme_id);

create table public.admission_requirements (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete cascade,
  description text not null,
  required_qualification text,
  min_grade numeric(6, 2),
  grade_scale text,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index admission_requirements_programme_idx on public.admission_requirements (programme_id);

create table public.language_requirements (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete cascade,
  test public.language_test not null,
  min_overall numeric(5, 1),
  min_component numeric(5, 1),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (programme_id, test)
);
create index language_requirements_programme_idx on public.language_requirements (programme_id);

create table public.required_documents (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete cascade,
  name text not null,
  notes text,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);
create index required_documents_programme_idx on public.required_documents (programme_id);

-- Living costs --------------------------------------------------------------

create table public.living_costs (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries (id) on delete cascade,
  city_id uuid references public.cities (id) on delete cascade,
  category public.living_cost_category not null,
  monthly_min numeric(10, 2) not null check (monthly_min >= 0),
  monthly_max numeric(10, 2) not null,
  currency_code char(3) not null references public.currencies (code),
  reference_year smallint not null,
  notes text,
  last_verified_at timestamptz not null,
  source_id uuid not null references public.data_sources (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (monthly_max >= monthly_min)
);
create index living_costs_country_idx on public.living_costs (country_id);
create index living_costs_city_idx on public.living_costs (city_id);

-- Scholarships --------------------------------------------------------------

create table public.scholarships (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  provider_name text not null,
  provider_type public.provider_type not null,
  university_id uuid references public.universities (id) on delete cascade,
  country_id uuid references public.countries (id) on delete set null,
  description text,
  funding_type public.funding_type not null,
  amount numeric(12, 2) check (amount >= 0),
  currency_code char(3) references public.currencies (code),
  amount_period text,
  covers_tuition boolean,
  living_allowance text,
  other_benefits text,
  academic_requirements text,
  required_documents text,
  open_to_all_nationalities boolean not null default false,
  application_deadline date,
  deadline_notes text,
  official_url text not null check (official_url ~* '^https?://'),
  is_featured boolean not null default false,
  verification_status public.verification_status not null default 'draft',
  last_verified_at timestamptz,
  source_id uuid references public.data_sources (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((amount is null) = (currency_code is null))
);
create index scholarships_university_idx on public.scholarships (university_id);
create index scholarships_country_idx on public.scholarships (country_id);
create index scholarships_deadline_idx on public.scholarships (application_deadline);
create index scholarships_status_idx on public.scholarships (verification_status);
create index scholarships_name_trgm_idx on public.scholarships using gin (name extensions.gin_trgm_ops);

create table public.scholarship_degree_levels (
  scholarship_id uuid not null references public.scholarships (id) on delete cascade,
  degree_level_id uuid not null references public.degree_levels (id) on delete cascade,
  primary key (scholarship_id, degree_level_id)
);

create table public.scholarship_subjects (
  scholarship_id uuid not null references public.scholarships (id) on delete cascade,
  subject_category_id uuid not null references public.subject_categories (id) on delete cascade,
  primary key (scholarship_id, subject_category_id)
);

create table public.scholarship_programmes (
  scholarship_id uuid not null references public.scholarships (id) on delete cascade,
  programme_id uuid not null references public.programmes (id) on delete cascade,
  primary key (scholarship_id, programme_id)
);
create index scholarship_programmes_programme_idx on public.scholarship_programmes (programme_id);

-- Eligible nationalities (ISO 3166-1 alpha-2). Not limited to the countries
-- table, because applicants can come from anywhere in the world.
create table public.scholarship_eligibility (
  scholarship_id uuid not null references public.scholarships (id) on delete cascade,
  nationality_iso2 char(2) not null check (nationality_iso2 ~ '^[A-Z]{2}$'),
  primary key (scholarship_id, nationality_iso2)
);

-- updated_at triggers -------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'data_sources', 'countries', 'country_resources', 'universities', 'programmes',
    'programme_intakes', 'tuition_fees', 'application_fees', 'admission_requirements',
    'language_requirements', 'living_costs', 'scholarships'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()', t);
  end loop;
end;
$$;

-- Row Level Security --------------------------------------------------------

alter table public.data_sources enable row level security;
alter table public.currencies enable row level security;
alter table public.exchange_rates enable row level security;
alter table public.countries enable row level security;
alter table public.country_resources enable row level security;
alter table public.cities enable row level security;
alter table public.degree_levels enable row level security;
alter table public.subject_categories enable row level security;
alter table public.universities enable row level security;
alter table public.programmes enable row level security;
alter table public.programme_intakes enable row level security;
alter table public.tuition_fees enable row level security;
alter table public.application_fees enable row level security;
alter table public.admission_requirements enable row level security;
alter table public.language_requirements enable row level security;
alter table public.required_documents enable row level security;
alter table public.living_costs enable row level security;
alter table public.scholarships enable row level security;
alter table public.scholarship_degree_levels enable row level security;
alter table public.scholarship_subjects enable row level security;
alter table public.scholarship_programmes enable row level security;
alter table public.scholarship_eligibility enable row level security;

-- Reference data: readable by everyone.
create policy "Public read" on public.data_sources for select to anon, authenticated using (true);
create policy "Public read" on public.currencies for select to anon, authenticated using (true);
create policy "Public read" on public.exchange_rates for select to anon, authenticated using (true);
create policy "Public read" on public.degree_levels for select to anon, authenticated using (true);
create policy "Public read" on public.subject_categories for select to anon, authenticated using (true);

create policy "Public read published" on public.countries
  for select to anon, authenticated using (is_published);

create policy "Public read" on public.cities
  for select to anon, authenticated
  using (exists (select 1 from public.countries c where c.id = country_id and c.is_published));

create policy "Public read" on public.country_resources
  for select to anon, authenticated
  using (exists (select 1 from public.countries c where c.id = country_id and c.is_published));

create policy "Public read" on public.living_costs
  for select to anon, authenticated
  using (exists (select 1 from public.countries c where c.id = country_id and c.is_published));

-- Catalogue records: only publicly visible ones.
create policy "Public read verified" on public.universities
  for select to anon, authenticated using (public.is_public(verification_status));

create policy "Public read verified" on public.programmes
  for select to anon, authenticated
  using (
    public.is_public(verification_status)
    and exists (
      select 1 from public.universities u
      where u.id = university_id and public.is_public(u.verification_status)
    )
  );

create policy "Public read verified" on public.tuition_fees
  for select to anon, authenticated
  using (
    public.is_public(verification_status)
    and exists (select 1 from public.programmes p where p.id = programme_id)
  );

create policy "Public read verified" on public.scholarships
  for select to anon, authenticated using (public.is_public(verification_status));

-- Programme children inherit visibility from the programme (RLS on
-- programmes is applied inside the EXISTS subquery).
create policy "Public read" on public.programme_intakes
  for select to anon, authenticated
  using (exists (select 1 from public.programmes p where p.id = programme_id));
create policy "Public read" on public.application_fees
  for select to anon, authenticated
  using (exists (select 1 from public.programmes p where p.id = programme_id));
create policy "Public read" on public.admission_requirements
  for select to anon, authenticated
  using (exists (select 1 from public.programmes p where p.id = programme_id));
create policy "Public read" on public.language_requirements
  for select to anon, authenticated
  using (exists (select 1 from public.programmes p where p.id = programme_id));
create policy "Public read" on public.required_documents
  for select to anon, authenticated
  using (exists (select 1 from public.programmes p where p.id = programme_id));

create policy "Public read" on public.scholarship_degree_levels
  for select to anon, authenticated
  using (exists (select 1 from public.scholarships s where s.id = scholarship_id));
create policy "Public read" on public.scholarship_subjects
  for select to anon, authenticated
  using (exists (select 1 from public.scholarships s where s.id = scholarship_id));
create policy "Public read" on public.scholarship_programmes
  for select to anon, authenticated
  using (exists (select 1 from public.scholarships s where s.id = scholarship_id));
create policy "Public read" on public.scholarship_eligibility
  for select to anon, authenticated
  using (exists (select 1 from public.scholarships s where s.id = scholarship_id));

-- Explicit grants: read only for API roles.
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
