-- Uniquest: living costs published as one monthly total
--
-- Many official sources give a single figure ("NOK 15,488 a month") instead of rent,
-- food and so on. Run this file before 20261204180100_official_data.sql: Postgres can
-- only use a new enum value once the file that adds it has finished.

alter type public.living_cost_category add value if not exists 'total';
alter type public.cost_category add value if not exists 'living';

-- One figure per place, category and year.
create unique index living_costs_one_per_year
  on public.living_costs (country_id, city_id, category, reference_year) nulls not distinct;

-- The figures to use for a place, never counting anything twice:
--   * a city with its own total, or its own rent and food, is described by those alone;
--   * otherwise the country's figures fill in what the city lacks;
--   * a total is used only where there is no separate rent and food.
create or replace function public.living_costs_for(p_country uuid, p_city uuid default null)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with latest as (
    select distinct on (lc.city_id, lc.category) lc.*, lc.category::text as kind
    from public.living_costs lc
    where lc.country_id = p_country and (lc.city_id is null or lc.city_id = p_city)
    order by lc.city_id, lc.category, lc.reference_year desc
  ),
  place as (
    select coalesce(bool_or(l.kind = 'total')
                    or (bool_or(l.kind = 'accommodation') and bool_or(l.kind = 'food')), false) as complete
    from latest l where l.city_id is not null
  ),
  picked as (
    select distinct on (l.kind) l.*
    from latest l, place p
    where not p.complete or l.city_id is not null
    order by l.kind, (l.city_id is null)
  ),
  shape as (
    select coalesce(bool_or(kind = 'total'), false) as has_total,
           coalesce(bool_or(kind = 'accommodation') and bool_or(kind = 'food'), false) as has_parts
    from picked
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'category', l.category, 'min', l.monthly_min, 'max', l.monthly_max,
      'currency', l.currency_code, 'year', l.reference_year, 'city', l.city_id is not null,
      'notes', l.notes, 'verifiedAt', l.last_verified_at, 'source', s.name, 'sourceUrl', s.url)
      order by l.category), '[]')
  from picked l
  cross join shape
  left join public.data_sources s on s.id = l.source_id
  where case when shape.has_parts then l.kind <> 'total'
             when shape.has_total then l.kind = 'total'
             else true end;
$$;
