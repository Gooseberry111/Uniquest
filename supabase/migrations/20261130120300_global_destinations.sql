-- Uniquest: global destinations
--
-- Uniquest launches worldwide with every region treated equally. This adds
-- 16 destinations across North America, Oceania, Asia, the Middle East and
-- Africa to the 15 European countries seeded earlier. Factual reference data
-- only: name, ISO code, region, currency and official languages.

insert into public.currencies (code, name, symbol, minor_units) values
  ('CAD', 'Canadian dollar', '$', 2),
  ('AUD', 'Australian dollar', '$', 2),
  ('NZD', 'New Zealand dollar', '$', 2),
  ('JPY', 'Japanese yen', '¥', 0),
  ('KRW', 'South Korean won', '₩', 0),
  ('SGD', 'Singapore dollar', '$', 2),
  ('CNY', 'Chinese yuan', '¥', 2),
  ('MYR', 'Malaysian ringgit', 'RM', 2),
  ('HKD', 'Hong Kong dollar', '$', 2),
  ('AED', 'UAE dirham', 'AED', 2),
  ('QAR', 'Qatari riyal', 'QAR', 2),
  ('ZAR', 'South African rand', 'R', 2),
  ('GHS', 'Ghanaian cedi', '₵', 2),
  ('NGN', 'Nigerian naira', '₦', 2),
  ('KES', 'Kenyan shilling', 'KSh', 2)
on conflict (code) do nothing;

insert into public.countries
  (slug, iso2, name, region, currency_code, official_languages, is_published)
values
  ('united-states', 'US', 'United States', 'North America', 'USD', '{English}', true),
  ('canada', 'CA', 'Canada', 'North America', 'CAD', '{English,French}', true),
  ('australia', 'AU', 'Australia', 'Oceania', 'AUD', '{English}', true),
  ('new-zealand', 'NZ', 'New Zealand', 'Oceania', 'NZD', '{English,Māori,"New Zealand Sign Language"}', true),
  ('japan', 'JP', 'Japan', 'Asia', 'JPY', '{Japanese}', true),
  ('south-korea', 'KR', 'South Korea', 'Asia', 'KRW', '{Korean}', true),
  ('singapore', 'SG', 'Singapore', 'Asia', 'SGD', '{English,Malay,Mandarin,Tamil}', true),
  ('china', 'CN', 'China', 'Asia', 'CNY', '{"Standard Chinese"}', true),
  ('malaysia', 'MY', 'Malaysia', 'Asia', 'MYR', '{Malay}', true),
  ('hong-kong', 'HK', 'Hong Kong', 'Asia', 'HKD', '{Chinese,English}', true),
  ('united-arab-emirates', 'AE', 'United Arab Emirates', 'Middle East', 'AED', '{Arabic}', true),
  ('qatar', 'QA', 'Qatar', 'Middle East', 'QAR', '{Arabic}', true),
  ('south-africa', 'ZA', 'South Africa', 'Africa', 'ZAR',
    '{Afrikaans,English,isiNdebele,isiXhosa,isiZulu,Sepedi,Sesotho,Setswana,siSwati,Tshivenda,Xitsonga,"South African Sign Language"}', true),
  ('ghana', 'GH', 'Ghana', 'Africa', 'GHS', '{English}', true),
  ('nigeria', 'NG', 'Nigeria', 'Africa', 'NGN', '{English}', true),
  ('kenya', 'KE', 'Kenya', 'Africa', 'KES', '{English,Swahili}', true)
on conflict (slug) do nothing;

-- All regions are equal: list every country alphabetically.
update public.countries set display_order = 100;

-- Region is now a first-class filter.
create index if not exists countries_region_idx on public.countries (region);
