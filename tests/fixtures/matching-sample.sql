-- TEST FIXTURES ONLY. Fictional records for the matching tests. Load after
-- catalogue-sample.sql. Never loaded into a real database.

-- Entry rules for "MSc Data Science" at Test University A (Munich).
insert into public.admission_requirements (programme_id, description, required_level, grade_scale, min_grade)
select id, 'A bachelor’s degree in a related subject', 'bachelor'::public.qualification_level, 'gpa_4'::public.grading_scale, 3.0 from public.programmes where slug = 'msc-ds-a'
union all
select id, 'The same, for degrees graded out of 5', 'bachelor', 'gpa_5', 3.5 from public.programmes where slug = 'msc-ds-a';
insert into public.language_requirements (programme_id, test, min_overall, min_component)
select id, 'ielts'::public.language_test, 6.5, 6.0 from public.programmes where slug = 'msc-ds-a';
-- The real figures from the migrations would change the expected amounts.
delete from public.living_costs;
insert into public.living_costs (country_id, city_id, category, monthly_min, monthly_max, currency_code, reference_year, last_verified_at, source_id)
select c.id, v.city, v.category::public.living_cost_category, v.lo, v.hi, 'EUR', 2026, now(), (select id from public.data_sources where url = 'https://example.org')
from public.countries c
cross join lateral (values
  (null::uuid, 'accommodation', 350, 500),
  ((select id from public.cities where slug = 'munich'), 'accommodation', 600, 900),
  (null, 'food', 200, 300)
) as v (city, category, lo, hi)
where c.slug = 'germany';

-- A second master's, in a related subject and another country, with little on record.
insert into public.programmes (slug, university_id, title, degree_level_id, subject_category_id, duration_months, teaching_languages, verification_status, last_verified_at)
select 'msc-se-b', u.id, 'MSc Software Engineering', d.id, s.id, 12, '{English}', 'verified', now()
from public.universities u, public.degree_levels d, public.subject_categories s
where u.slug = 'test-uni-b' and d.code = 'master' and s.slug = 'software-engineering';

-- An unrelated master's, and one that is not published.
insert into public.programmes (slug, university_id, title, degree_level_id, subject_category_id, verification_status, last_verified_at)
select 'llm-b', u.id, 'LLM Law', d.id, s.id, 'verified', now()
from public.universities u, public.degree_levels d, public.subject_categories s
where u.slug = 'test-uni-b' and d.code = 'master' and s.slug = 'law';
insert into public.programmes (slug, university_id, title, degree_level_id, subject_category_id, verification_status)
select 'msc-hidden', u.id, 'MSc Hidden Draft', d.id, s.id, 'draft'
from public.universities u, public.degree_levels d, public.subject_categories s
where u.slug = 'test-uni-a' and d.code = 'master' and s.slug = 'data-science';

update public.programmes set last_verified_at = now() where slug = 'msc-ds-a';
