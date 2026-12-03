-- Uniquest: initial curated university list (Phase 3)
--
-- 92 well-known universities across the 31 launch countries: name, city,
-- institution type and official website only. These were prepared by the
-- development team and are NOT verified. They are loaded as 'submitted', so
-- they stay hidden from the public until a reviewer checks each one against
-- its official website and verifies it in the admin area. Descriptions,
-- programmes, fees and requirements are added by editors from official
-- sources; none are invented here.

-- One statement with no helper table, so it either loads everything or nothing
-- and works the same in the Supabase SQL Editor and the CLI. Safe to run again.

do $seed$
declare
  r record;
  v_country uuid;
  v_city uuid;
  v_source uuid;
begin
  for r in
    select * from (values
      -- Africa
      ('ghana', 'accra', 'Accra', 'university-of-ghana', 'University of Ghana', 'UG', 'public', 'https://www.ug.edu.gh'),
      ('ghana', 'kumasi', 'Kumasi', 'knust', 'Kwame Nkrumah University of Science and Technology', 'KNUST', 'public', 'https://www.knust.edu.gh'),
      ('ghana', 'cape-coast', 'Cape Coast', 'university-of-cape-coast', 'University of Cape Coast', 'UCC', 'public', 'https://ucc.edu.gh'),
      ('kenya', 'nairobi', 'Nairobi', 'university-of-nairobi', 'University of Nairobi', 'UoN', 'public', 'https://www.uonbi.ac.ke'),
      ('kenya', 'nairobi', 'Nairobi', 'strathmore-university', 'Strathmore University', null, 'private', 'https://strathmore.edu'),
      ('kenya', 'nairobi', 'Nairobi', 'kenyatta-university', 'Kenyatta University', 'KU', 'public', 'https://www.ku.ac.ke'),
      ('nigeria', 'lagos', 'Lagos', 'university-of-lagos', 'University of Lagos', 'UNILAG', 'public', 'https://unilag.edu.ng'),
      ('nigeria', 'ibadan', 'Ibadan', 'university-of-ibadan', 'University of Ibadan', 'UI', 'public', 'https://www.ui.edu.ng'),
      ('nigeria', 'ota', 'Ota', 'covenant-university', 'Covenant University', null, 'private', 'https://covenantuniversity.edu.ng'),
      ('south-africa', 'cape-town', 'Cape Town', 'university-of-cape-town', 'University of Cape Town', 'UCT', 'public', 'https://www.uct.ac.za'),
      ('south-africa', 'johannesburg', 'Johannesburg', 'university-of-the-witwatersrand', 'University of the Witwatersrand', 'Wits', 'public', 'https://www.wits.ac.za'),
      ('south-africa', 'stellenbosch', 'Stellenbosch', 'stellenbosch-university', 'Stellenbosch University', 'SU', 'public', 'https://www.su.ac.za'),
      -- Asia
      ('china', 'beijing', 'Beijing', 'tsinghua-university', 'Tsinghua University', null, 'public', 'https://www.tsinghua.edu.cn'),
      ('china', 'beijing', 'Beijing', 'peking-university', 'Peking University', 'PKU', 'public', 'https://www.pku.edu.cn'),
      ('china', 'shanghai', 'Shanghai', 'fudan-university', 'Fudan University', null, 'public', 'https://www.fudan.edu.cn'),
      ('hong-kong', 'hong-kong', 'Hong Kong', 'university-of-hong-kong', 'The University of Hong Kong', 'HKU', 'public', 'https://www.hku.hk'),
      ('hong-kong', 'hong-kong', 'Hong Kong', 'chinese-university-of-hong-kong', 'The Chinese University of Hong Kong', 'CUHK', 'public', 'https://www.cuhk.edu.hk'),
      ('hong-kong', 'hong-kong', 'Hong Kong', 'hkust', 'The Hong Kong University of Science and Technology', 'HKUST', 'public', 'https://hkust.edu.hk'),
      ('japan', 'tokyo', 'Tokyo', 'university-of-tokyo', 'The University of Tokyo', 'UTokyo', 'public', 'https://www.u-tokyo.ac.jp'),
      ('japan', 'kyoto', 'Kyoto', 'kyoto-university', 'Kyoto University', null, 'public', 'https://www.kyoto-u.ac.jp'),
      ('japan', 'tokyo', 'Tokyo', 'waseda-university', 'Waseda University', null, 'private', 'https://www.waseda.jp'),
      ('malaysia', 'kuala-lumpur', 'Kuala Lumpur', 'universiti-malaya', 'Universiti Malaya', 'UM', 'public', 'https://www.um.edu.my'),
      ('malaysia', 'serdang', 'Serdang', 'universiti-putra-malaysia', 'Universiti Putra Malaysia', 'UPM', 'public', 'https://www.upm.edu.my'),
      ('malaysia', 'subang-jaya', 'Subang Jaya', 'taylors-university', 'Taylor’s University', null, 'private', 'https://university.taylors.edu.my'),
      ('singapore', 'singapore', 'Singapore', 'national-university-of-singapore', 'National University of Singapore', 'NUS', 'public', 'https://www.nus.edu.sg'),
      ('singapore', 'singapore', 'Singapore', 'nanyang-technological-university', 'Nanyang Technological University', 'NTU', 'public', 'https://www.ntu.edu.sg'),
      ('singapore', 'singapore', 'Singapore', 'singapore-management-university', 'Singapore Management University', 'SMU', 'public', 'https://www.smu.edu.sg'),
      ('south-korea', 'seoul', 'Seoul', 'seoul-national-university', 'Seoul National University', 'SNU', 'public', 'https://www.snu.ac.kr'),
      ('south-korea', 'daejeon', 'Daejeon', 'kaist', 'Korea Advanced Institute of Science and Technology', 'KAIST', 'public', 'https://www.kaist.ac.kr'),
      ('south-korea', 'seoul', 'Seoul', 'yonsei-university', 'Yonsei University', null, 'private', 'https://www.yonsei.ac.kr'),
      -- Europe
      ('austria', 'vienna', 'Vienna', 'university-of-vienna', 'University of Vienna', null, 'public', 'https://www.univie.ac.at'),
      ('austria', 'vienna', 'Vienna', 'tu-wien', 'TU Wien', null, 'public', 'https://www.tuwien.at'),
      ('austria', 'innsbruck', 'Innsbruck', 'university-of-innsbruck', 'University of Innsbruck', null, 'public', 'https://www.uibk.ac.at'),
      ('belgium', 'ghent', 'Ghent', 'ghent-university', 'Ghent University', 'UGent', 'public', 'https://www.ugent.be'),
      ('belgium', 'liege', 'Liège', 'university-of-liege', 'University of Liège', 'ULiège', 'public', 'https://www.uliege.be'),
      ('belgium', 'antwerp', 'Antwerp', 'university-of-antwerp', 'University of Antwerp', null, 'public', 'https://www.uantwerpen.be'),
      ('denmark', 'copenhagen', 'Copenhagen', 'university-of-copenhagen', 'University of Copenhagen', 'UCPH', 'public', 'https://www.ku.dk'),
      ('denmark', 'aarhus', 'Aarhus', 'aarhus-university', 'Aarhus University', null, 'public', 'https://www.au.dk'),
      ('denmark', 'kongens-lyngby', 'Kongens Lyngby', 'technical-university-of-denmark', 'Technical University of Denmark', 'DTU', 'public', 'https://www.dtu.dk'),
      ('finland', 'helsinki', 'Helsinki', 'university-of-helsinki', 'University of Helsinki', null, 'public', 'https://www.helsinki.fi'),
      ('finland', 'turku', 'Turku', 'university-of-turku', 'University of Turku', null, 'public', 'https://www.utu.fi'),
      ('finland', 'oulu', 'Oulu', 'university-of-oulu', 'University of Oulu', null, 'public', 'https://www.oulu.fi'),
      ('france', 'paris', 'Paris', 'sorbonne-university', 'Sorbonne University', null, 'public', 'https://www.sorbonne-universite.fr'),
      ('france', 'paris', 'Paris', 'universite-psl', 'Université PSL', 'PSL', 'public', 'https://psl.eu'),
      ('france', 'grenoble', 'Grenoble', 'universite-grenoble-alpes', 'Université Grenoble Alpes', 'UGA', 'public', 'https://www.univ-grenoble-alpes.fr'),
      ('germany', 'munich', 'Munich', 'technical-university-of-munich', 'Technical University of Munich', 'TUM', 'public', 'https://www.tum.de'),
      ('germany', 'munich', 'Munich', 'lmu-munich', 'Ludwig-Maximilians-Universität München', 'LMU', 'public', 'https://www.lmu.de'),
      ('germany', 'heidelberg', 'Heidelberg', 'heidelberg-university', 'Heidelberg University', null, 'public', 'https://www.uni-heidelberg.de'),
      ('ireland', 'dublin', 'Dublin', 'trinity-college-dublin', 'Trinity College Dublin', 'TCD', 'public', 'https://www.tcd.ie'),
      ('ireland', 'dublin', 'Dublin', 'university-college-dublin', 'University College Dublin', 'UCD', 'public', 'https://www.ucd.ie'),
      ('ireland', 'galway', 'Galway', 'university-of-galway', 'University of Galway', null, 'public', 'https://www.universityofgalway.ie'),
      ('italy', 'bologna', 'Bologna', 'university-of-bologna', 'University of Bologna', null, 'public', 'https://www.unibo.it'),
      ('italy', 'milan', 'Milan', 'politecnico-di-milano', 'Politecnico di Milano', null, 'public', 'https://www.polimi.it'),
      ('italy', 'rome', 'Rome', 'sapienza-university-of-rome', 'Sapienza University of Rome', null, 'public', 'https://www.uniroma1.it'),
      ('netherlands', 'amsterdam', 'Amsterdam', 'university-of-amsterdam', 'University of Amsterdam', 'UvA', 'public', 'https://www.uva.nl'),
      ('netherlands', 'delft', 'Delft', 'delft-university-of-technology', 'Delft University of Technology', 'TU Delft', 'public', 'https://www.tudelft.nl'),
      ('netherlands', 'leiden', 'Leiden', 'leiden-university', 'Leiden University', null, 'public', 'https://www.universiteitleiden.nl'),
      ('norway', 'oslo', 'Oslo', 'university-of-oslo', 'University of Oslo', 'UiO', 'public', 'https://www.uio.no'),
      ('norway', 'trondheim', 'Trondheim', 'ntnu', 'Norwegian University of Science and Technology', 'NTNU', 'public', 'https://www.ntnu.edu'),
      ('norway', 'bergen', 'Bergen', 'university-of-bergen', 'University of Bergen', 'UiB', 'public', 'https://www.uib.no'),
      ('poland', 'warsaw', 'Warsaw', 'university-of-warsaw', 'University of Warsaw', null, 'public', 'https://www.uw.edu.pl'),
      ('poland', 'krakow', 'Kraków', 'jagiellonian-university', 'Jagiellonian University', null, 'public', 'https://www.uj.edu.pl'),
      ('poland', 'warsaw', 'Warsaw', 'warsaw-university-of-technology', 'Warsaw University of Technology', null, 'public', 'https://www.pw.edu.pl'),
      ('portugal', 'lisbon', 'Lisbon', 'university-of-lisbon', 'University of Lisbon', 'ULisboa', 'public', 'https://www.ulisboa.pt'),
      ('portugal', 'porto', 'Porto', 'university-of-porto', 'University of Porto', 'U.Porto', 'public', 'https://www.up.pt'),
      ('portugal', 'coimbra', 'Coimbra', 'university-of-coimbra', 'University of Coimbra', null, 'public', 'https://www.uc.pt'),
      ('spain', 'barcelona', 'Barcelona', 'university-of-barcelona', 'University of Barcelona', 'UB', 'public', 'https://www.ub.edu'),
      ('spain', 'madrid', 'Madrid', 'complutense-university-of-madrid', 'Complutense University of Madrid', 'UCM', 'public', 'https://www.ucm.es'),
      ('spain', 'madrid', 'Madrid', 'autonomous-university-of-madrid', 'Autonomous University of Madrid', 'UAM', 'public', 'https://www.uam.es'),
      ('sweden', 'lund', 'Lund', 'lund-university', 'Lund University', null, 'public', 'https://www.lu.se'),
      ('sweden', 'stockholm', 'Stockholm', 'kth-royal-institute-of-technology', 'KTH Royal Institute of Technology', 'KTH', 'public', 'https://www.kth.se'),
      ('sweden', 'uppsala', 'Uppsala', 'uppsala-university', 'Uppsala University', null, 'public', 'https://www.uu.se'),
      ('united-kingdom', 'oxford', 'Oxford', 'university-of-oxford', 'University of Oxford', null, 'public', 'https://www.ox.ac.uk'),
      ('united-kingdom', 'cambridge', 'Cambridge', 'university-of-cambridge', 'University of Cambridge', null, 'public', 'https://www.cam.ac.uk'),
      ('united-kingdom', 'london', 'London', 'imperial-college-london', 'Imperial College London', null, 'public', 'https://www.imperial.ac.uk'),
      -- Middle East
      ('qatar', 'doha', 'Doha', 'qatar-university', 'Qatar University', 'QU', 'public', 'https://www.qu.edu.qa'),
      ('qatar', 'doha', 'Doha', 'carnegie-mellon-university-in-qatar', 'Carnegie Mellon University in Qatar', null, 'private', 'https://www.qatar.cmu.edu'),
      ('united-arab-emirates', 'abu-dhabi', 'Abu Dhabi', 'khalifa-university', 'Khalifa University', null, 'public', 'https://www.ku.ac.ae'),
      ('united-arab-emirates', 'al-ain', 'Al Ain', 'united-arab-emirates-university', 'United Arab Emirates University', 'UAEU', 'public', 'https://www.uaeu.ac.ae'),
      ('united-arab-emirates', 'sharjah', 'Sharjah', 'american-university-of-sharjah', 'American University of Sharjah', 'AUS', 'private', 'https://www.aus.edu'),
      -- North America
      ('canada', 'toronto', 'Toronto', 'university-of-toronto', 'University of Toronto', 'U of T', 'public', 'https://www.utoronto.ca'),
      ('canada', 'montreal', 'Montreal', 'mcgill-university', 'McGill University', null, 'public', 'https://www.mcgill.ca'),
      ('canada', 'vancouver', 'Vancouver', 'university-of-british-columbia', 'University of British Columbia', 'UBC', 'public', 'https://www.ubc.ca'),
      ('united-states', 'cambridge', 'Cambridge', 'massachusetts-institute-of-technology', 'Massachusetts Institute of Technology', 'MIT', 'private', 'https://www.mit.edu'),
      ('united-states', 'stanford', 'Stanford', 'stanford-university', 'Stanford University', null, 'private', 'https://www.stanford.edu'),
      ('united-states', 'berkeley', 'Berkeley', 'university-of-california-berkeley', 'University of California, Berkeley', 'UC Berkeley', 'public', 'https://www.berkeley.edu'),
      -- Oceania
      ('australia', 'melbourne', 'Melbourne', 'university-of-melbourne', 'The University of Melbourne', null, 'public', 'https://www.unimelb.edu.au'),
      ('australia', 'sydney', 'Sydney', 'university-of-sydney', 'The University of Sydney', null, 'public', 'https://www.sydney.edu.au'),
      ('australia', 'canberra', 'Canberra', 'australian-national-university', 'Australian National University', 'ANU', 'public', 'https://www.anu.edu.au'),
      ('new-zealand', 'auckland', 'Auckland', 'university-of-auckland', 'University of Auckland', null, 'public', 'https://www.auckland.ac.nz'),
      ('new-zealand', 'dunedin', 'Dunedin', 'university-of-otago', 'University of Otago', null, 'public', 'https://www.otago.ac.nz'),
      ('new-zealand', 'wellington', 'Wellington', 'victoria-university-of-wellington', 'Victoria University of Wellington', null, 'public', 'https://www.wgtn.ac.nz')
    ) as s (country_slug, city_slug, city_name, slug, name, short_name, institution_type, website_url)
  loop
    select c.id into strict v_country from public.countries c where c.slug = r.country_slug;

    insert into public.cities (country_id, slug, name)
    values (v_country, r.city_slug, r.city_name)
    on conflict (country_id, slug) do nothing;
    select ci.id into strict v_city
    from public.cities ci where ci.country_id = v_country and ci.slug = r.city_slug;

    insert into public.data_sources (name, url, source_type, notes)
    values (
      r.name || ' official website', r.website_url, 'university_website',
      'Initial curated list. Verify against the official website before publishing.')
    on conflict (url) do nothing;
    select ds.id into strict v_source from public.data_sources ds where ds.url = r.website_url;

    insert into public.universities
      (slug, name, short_name, country_id, city_id, institution_type, website_url,
       verification_status, submitted_at, source_id)
    values (
      r.slug, r.name, r.short_name, v_country, v_city,
      r.institution_type::public.institution_type, r.website_url,
      'submitted', now(), v_source)
    on conflict (slug) do nothing;
  end loop;
end;
$seed$;
