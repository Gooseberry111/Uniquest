-- Uniquest: reference data (Phase 2)
--
-- Factual, stable reference data only: currencies, degree levels, subject
-- categories and the 15 launch countries (name, ISO code, currency, official
-- languages). No universities, fees, scholarships or statistics are seeded
-- here. Those enter through the verified data workflow in Phase 3.

insert into public.currencies (code, name, symbol, minor_units) values
  ('EUR', 'Euro', '€', 2),
  ('GBP', 'Pound sterling', '£', 2),
  ('SEK', 'Swedish krona', 'kr', 2),
  ('DKK', 'Danish krone', 'kr.', 2),
  ('NOK', 'Norwegian krone', 'kr', 2),
  ('PLN', 'Polish złoty', 'zł', 2),
  ('USD', 'US dollar', '$', 2)
on conflict (code) do nothing;

insert into public.degree_levels (code, name, sort_order) values
  ('bachelor', 'Bachelor’s', 1),
  ('master', 'Master’s', 2),
  ('phd', 'PhD', 3)
on conflict (code) do nothing;

insert into public.subject_categories (slug, name, sort_order) values
  ('computing', 'Computing & IT', 1),
  ('engineering', 'Engineering', 2),
  ('business', 'Business & Management', 3),
  ('economics-finance', 'Economics & Finance', 4),
  ('medicine-health', 'Medicine & Health', 5),
  ('law', 'Law', 6),
  ('architecture-design', 'Architecture & Design', 7),
  ('natural-sciences', 'Natural Sciences', 8),
  ('mathematics', 'Mathematics & Statistics', 9),
  ('social-sciences', 'Social Sciences', 10),
  ('psychology', 'Psychology', 11),
  ('arts-humanities', 'Arts & Humanities', 12),
  ('media-communication', 'Media & Communication', 13),
  ('education', 'Education', 14),
  ('environment-agriculture', 'Environment & Agriculture', 15)
on conflict (slug) do nothing;

insert into public.subject_categories (slug, name, parent_id, sort_order)
select v.slug, v.name, p.id, v.sort_order
from (values
  ('computer-science', 'Computer Science', 'computing', 1),
  ('software-engineering', 'Software Engineering', 'computing', 2),
  ('data-science', 'Data Science', 'computing', 3),
  ('artificial-intelligence', 'Artificial Intelligence', 'computing', 4),
  ('cybersecurity', 'Cybersecurity', 'computing', 5),
  ('mechanical-engineering', 'Mechanical Engineering', 'engineering', 1),
  ('electrical-engineering', 'Electrical Engineering', 'engineering', 2),
  ('civil-engineering', 'Civil Engineering', 'engineering', 3),
  ('business-administration', 'Business Administration', 'business', 1),
  ('marketing', 'Marketing', 'business', 2),
  ('finance', 'Finance', 'economics-finance', 1),
  ('economics', 'Economics', 'economics-finance', 2),
  ('medicine', 'Medicine', 'medicine-health', 1),
  ('public-health', 'Public Health', 'medicine-health', 2),
  ('nursing', 'Nursing', 'medicine-health', 3),
  ('architecture', 'Architecture', 'architecture-design', 1)
) as v (slug, name, parent_slug, sort_order)
join public.subject_categories p on p.slug = v.parent_slug
on conflict (slug) do nothing;

insert into public.countries
  (slug, iso2, name, currency_code, official_languages, is_published, display_order)
values
  ('united-kingdom', 'GB', 'United Kingdom', 'GBP', '{English}', true, 1),
  ('germany', 'DE', 'Germany', 'EUR', '{German}', true, 2),
  ('france', 'FR', 'France', 'EUR', '{French}', true, 3),
  ('netherlands', 'NL', 'Netherlands', 'EUR', '{Dutch}', true, 4),
  ('ireland', 'IE', 'Ireland', 'EUR', '{English,Irish}', true, 5),
  ('italy', 'IT', 'Italy', 'EUR', '{Italian}', true, 6),
  ('spain', 'ES', 'Spain', 'EUR', '{Spanish}', true, 7),
  ('sweden', 'SE', 'Sweden', 'SEK', '{Swedish}', true, 8),
  ('finland', 'FI', 'Finland', 'EUR', '{Finnish,Swedish}', true, 9),
  ('denmark', 'DK', 'Denmark', 'DKK', '{Danish}', true, 10),
  ('norway', 'NO', 'Norway', 'NOK', '{Norwegian}', true, 11),
  ('poland', 'PL', 'Poland', 'PLN', '{Polish}', true, 12),
  ('portugal', 'PT', 'Portugal', 'EUR', '{Portuguese}', true, 13),
  ('belgium', 'BE', 'Belgium', 'EUR', '{Dutch,French,German}', true, 14),
  ('austria', 'AT', 'Austria', 'EUR', '{German}', true, 15)
on conflict (slug) do nothing;
