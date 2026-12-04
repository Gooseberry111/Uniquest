-- TEST FIXTURES ONLY. Fictional records used by tests/integration/database.test.ts.
-- Never loaded into a real database.
insert into public.data_sources (name,url,source_type) values ('Test source','https://example.org','other');
-- The real rates from the migrations would change the expected amounts.
delete from public.exchange_rates where quote_currency = 'GBP';
insert into public.exchange_rates (base_currency,quote_currency,rate,rate_date,source) values ('EUR','GBP',0.85,'2026-11-01','test'),('EUR','GBP',0.86,'2026-11-20','test');
insert into public.cities (country_id,slug,name) select id,'munich','Munich' from public.countries where slug='germany' on conflict do nothing;
insert into public.cities (country_id,slug,name) select id,'london','London' from public.countries where slug='united-kingdom' on conflict do nothing;
insert into public.universities (slug,name,country_id,city_id,institution_type,verification_status,accepts_international,last_verified_at)
 select 'test-uni-a','Test University A',c.id,ci.id,'public','verified',true,now() from public.countries c join public.cities ci on ci.country_id=c.id where c.slug='germany' and ci.slug='munich';
insert into public.universities (slug,name,country_id,city_id,institution_type,verification_status,accepts_international)
 select 'test-uni-b','Test College B',c.id,ci.id,'private','verified',true from public.countries c join public.cities ci on ci.country_id=c.id where c.slug='united-kingdom' and ci.slug='london';
insert into public.universities (slug,name,country_id,institution_type,verification_status)
 select 'draft-uni','Draft University',id,'public','draft' from public.countries where slug='germany';
insert into public.programmes (slug,university_id,title,degree_level_id,subject_category_id,duration_months,teaching_languages,verification_status)
 select 'msc-ds-a',u.id,'MSc Data Science',d.id,s.id,24,'{English}','verified' from public.universities u, public.degree_levels d, public.subject_categories s where u.slug='test-uni-a' and d.code='master' and s.slug='data-science';
insert into public.programmes (slug,university_id,title,degree_level_id,subject_category_id,duration_months,teaching_languages,verification_status)
 select 'bsc-cs-b',u.id,'BSc Computer Science',d.id,s.id,36,'{English}','verified' from public.universities u, public.degree_levels d, public.subject_categories s where u.slug='test-uni-b' and d.code='bachelor' and s.slug='computer-science';
insert into public.programmes (slug,university_id,title,degree_level_id,duration_months,verification_status)
 select 'draft-prog',u.id,'Hidden Draft Programme',d.id,12,'draft' from public.universities u, public.degree_levels d where u.slug='test-uni-a' and d.code='phd';
insert into public.tuition_fees (programme_id,student_category,amount,currency_code,billing_period,academic_year,verification_status)
 select id,'international',3000,'EUR','per_semester','2026/27','verified' from public.programmes where slug='msc-ds-a';
insert into public.tuition_fees (programme_id,student_category,amount,currency_code,billing_period,academic_year,verification_status)
 select id,'international',86000,'GBP','total_programme','2026/27','verified' from public.programmes where slug='bsc-cs-b';
insert into public.tuition_fees (programme_id,student_category,amount,currency_code,billing_period,academic_year,verification_status)
 select id,'international',99999,'GBP','per_year','2025/26','verified' from public.programmes where slug='bsc-cs-b';
insert into public.programme_intakes (programme_id,intake_month,academic_year,application_deadline) select id,10,'2027/28','2027-05-31' from public.programmes where slug='msc-ds-a';
insert into public.scholarships (slug,name,provider_name,provider_type,university_id,funding_type,official_url,verification_status,application_deadline,open_to_all_nationalities)
 select 'test-scholarship','Test Excellence Award','Test University A','university',id,'partial','https://example.org/s','verified','2027-03-01',false from public.universities where slug='test-uni-a';
insert into public.scholarship_eligibility values ((select id from public.scholarships where slug='test-scholarship'),'NG');
