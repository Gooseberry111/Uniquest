-- Uniquest: universities from official registers
--
-- Countries keep official registers of the institutions they recognise: the US
-- Department of Education's College Scorecard, national accreditation bodies and
-- ministries. Records imported from a register are published at once. Each one names
-- its register entry as its source and the import day as the day it was checked. What a
-- register does not state stays empty, so a type that is not on record is left blank
-- rather than guessed.
--
-- Records collected by hand keep priority: an import never changes them, and never
-- changes a record an editor is working on. A record its register no longer lists is
-- archived (hidden), not deleted.
--
-- The data itself is loaded by the files in supabase/data/registers, which call the two
-- functions below. Only the database owner can run them (the SQL Editor, the CLI).

alter table public.universities alter column institution_type drop not null;

alter table public.universities
  add column register_ref text unique
    check (register_ref ~ '^[a-z0-9]+(-[a-z0-9]+)*:[A-Za-z0-9._-]+$');
alter table public.programmes
  add column register_ref text unique
    check (register_ref ~ '^[a-z0-9]+(-[a-z0-9]+)*:[A-Za-z0-9._-]+$');

comment on column public.universities.register_ref is
  'Register and entry this record was imported from, such as us-scorecard:100654. Null for records collected by hand.';
comment on column public.programmes.register_ref is
  'Register and entry this record was imported from. Null for records collected by hand.';

-- The host of a website, without "www.", to recognise the same institution.
create or replace function public.url_host(p_url text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(lower(regexp_replace(coalesce(p_url, ''), '^https?://(www\.)?([^/:?#]+).*$', '\2', 'i')), '');
$$;

-- Adds or refreshes one university from a register. Returns what happened:
--   'added'    a new published record
--   'updated'  the register's record was refreshed and checked again today
--   'kept'     a record collected by hand, or one an editor is working on, was left alone
create or replace function public.import_register_university(
  p_country text,
  p_ref text,
  p_slug text,
  p_name text,
  p_short_name text,
  p_city_slug text,
  p_city text,
  p_type public.institution_type,
  p_website text,
  p_founded smallint,
  p_source_name text,
  p_source_url text,
  p_checked date
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_country uuid;
  v_city uuid;
  v_source uuid;
  v_existing public.universities;
  v_slug text := p_slug;
  v_n integer := 1;
begin
  select c.id into strict v_country from public.countries c where c.slug = p_country;

  select * into v_existing from public.universities u where u.register_ref = p_ref;
  if found and v_existing.verification_status not in ('verified', 'needs_updating', 'archived') then
    return 'kept';
  end if;

  if not found and exists (
    select 1 from public.universities u
    where u.country_id = v_country
      and u.register_ref is null
      and (public.name_key(u.name) = public.name_key(p_name)
        or (p_website is not null and public.url_host(u.website_url) = public.url_host(p_website)))
  ) then
    return 'kept';
  end if;

  if p_city_slug is not null then
    insert into public.cities (country_id, slug, name)
    values (v_country, p_city_slug, p_city)
    on conflict (country_id, slug) do nothing;
    select ci.id into strict v_city
    from public.cities ci where ci.country_id = v_country and ci.slug = p_city_slug;
  end if;

  insert into public.data_sources (name, url, source_type, notes)
  values (p_source_name, p_source_url, 'government_portal', 'Official register entry.')
  on conflict (url) do update set name = excluded.name
  returning id into v_source;

  if v_existing.id is not null then
    update public.universities set
      name = p_name,
      short_name = p_short_name,
      city_id = v_city,
      institution_type = p_type,
      website_url = p_website,
      founded_year = coalesce(p_founded, founded_year),
      source_id = v_source,
      verification_status = 'verified',
      last_verified_at = p_checked
    where id = v_existing.id;
    return 'updated';
  end if;

  while exists (select 1 from public.universities u where u.slug = v_slug) loop
    v_n := v_n + 1;
    v_slug := p_slug || '-' || v_n;
  end loop;

  insert into public.universities
    (slug, name, short_name, country_id, city_id, institution_type, website_url, founded_year,
     verification_status, last_verified_at, source_id, register_ref)
  values
    (v_slug, p_name, p_short_name, v_country, v_city, p_type, p_website, p_founded,
     'verified', p_checked, v_source, p_ref);
  return 'added';
end;
$$;

-- After a register's file has run: its records that the register no longer lists are
-- archived. Returns how many.
create or replace function public.finish_register_import(p_register text, p_checked date)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.universities u
  set verification_status = 'archived'
  where u.register_ref like p_register || ':%'
    and u.verification_status in ('verified', 'needs_updating')
    and (u.last_verified_at is null or u.last_verified_at < p_checked);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.import_register_university(
  text, text, text, text, text, text, text, public.institution_type, text, smallint, text, text, date
) from public, anon, authenticated;
revoke execute on function public.finish_register_import(text, date) from public, anon, authenticated;
