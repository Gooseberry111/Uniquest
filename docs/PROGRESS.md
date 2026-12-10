# Uniquest: build progress

This is the record of completed phases, remaining work and known issues. A phase is marked
complete only when it is implemented **and** verified.

| Phase | Name                              | Status                                                           |
| ----- | --------------------------------- | ---------------------------------------------------------------- |
| 1     | Project foundation                | ✅ Complete                                                      |
| 2     | Public website                    | ✅ Complete                                                      |
| 3     | Database & data management        | ✅ Complete                                                      |
| 4     | Authentication & student profiles | ✅ Complete                                                      |
| 5     | Intelligent matching              | ✅ Complete (the assistant is optional and needs an OpenAI key)  |
| 6     | Financial tools & comparison      | ✅ Complete                                                      |
| 7     | Student workspace                 | ✅ Complete                                                      |
| 8     | Production administration         | ✅ Complete (its migration still has to be run live)             |
| 9     | Production readiness              | ✅ Complete (its migration and the Vercel setup are still to do) |

---

## Universities from official registers (2026-12-08, in progress)

- **Why:** the hand-checked catalogue (92 universities, 59 programmes) was far too small. Countries keep
  official registers of the institutions they recognise, and those can be loaded in bulk.
- **Decided with the owner:** register records are published straight away, each with its register
  entry as the source and the read date as the check date. Hand-checked records keep priority.
- **Pipeline:** `research/registers/` (see its README). One module per country, `build.py` writes the
  reviewed JSON and `supabase/data/registers/<country>.sql`.
- **Migration** `20261210090000_register_imports.sql`: institution type may be empty (shown as "Type not
  on record"), `register_ref` on universities and programmes, and `import_register_university` and
  `finish_register_import`, which only the database owner can run.
- **Loaded so far:** United States 2,649 (College Scorecard), Australia 183 (CRICOS), England 170 (OfS
  Register), France 242, Netherlands 51, Norway 45, Poland 341, Spain 96, Finland 34 (each plus the 3
  hand records kept). 3,894 universities live on 2026-12-10.
- **Built, to run:** New Zealand 27 (Ministry of Education directory), South Korea 229 (KCUE standard
  data, English names), Japan 217 (Study in Japan, JASSO).
- **Aim, from the owner (2026-12-10):** universities open to international students. Japan therefore uses
  JASSO's Study in Japan list (schools with a degree programme open to international students, in
  English) instead of MEXT's school codes, which are in Japanese only.
- **Same institution, two addresses:** a register entry that is also a hand record, under another name
  and web address, is listed in its module's `SAME_AS`, so the import leaves the hand record alone and
  adds no copy. Checked against the live hand records of each country before building.
- **Not reachable yet:** Italy (MUR sites time out or refuse this connection), Germany (Hochschulkompass
  down for maintenance; the Destatis key list only has abbreviated names), China (Campus China and the
  CSC portal sit behind a bot check), Scotland, Wales and Northern Ireland (HESA's provider list sits
  behind a bot check). Ireland's government list was last updated in 2022, so it is not used. Sweden,
  Denmark and Portugal publish no open list yet found.
- **Suggested:** keep only US and English institutions that may enrol students on a visa (the SEVP
  certified school list, the Home Office register of student sponsors). Both match by name and town
  only, so this needs a careful review before anything is archived.
- **Next:** the remaining countries, plus Scotland, Wales and Northern Ireland. Then programmes: the US
  fields of study, CRICOS courses with their fees, Discover Uni and DUO.

### Going live

1. Run `supabase/migrations/20261210090000_register_imports.sql` in the SQL Editor (done).
2. Then each file in `supabase/data/registers/`, one run per file (us, au, uk, fr, nl, no, pl, es, fi
   done; nz, kr, jp to run).

## Look and feel: public site (2026-12-08)

- **Smaller overall.** The root size is 15px on phones and 14px from 1024px up (src/index.css). Everything is in rem, so type, spacing and cards scale together.
- **Compact cards.** The scholarship, university and programme cards share one layout: a title, a meta line, and a footer line with the verification state. That state comes from the new `FreshnessNote`, so outdated records still say "Verification due". Country and destination cards are shorter, and the grids use tighter gaps.
- **Header.** The bar is lower (56px, 64px from 640px up). Every menu button, on the public site, the dashboard and the admin area, sits on the left, and its menu slides in from the left. The public menu has one clean row per destination. Once the page scrolls, a lightly blurred strip covers the gap above the floating bar.
- **Home on phones and tablets.** The photo fills the top of the page, and the head overlaps the nav as it does on desktop. The heading sits on the photo over a soft blur and a dark gradient, so it reads clearly.
- **Footer.** One block only. The copyright, the privacy link and the "always confirm with the institution" notice moved into the first column.
- **Languages.** English only for now (`LANGUAGES` in src/constants/site.ts). More languages would need an i18n layer and a translation of every interface string. Catalogue records stay as each institution publishes them.

## Phase 9: Production readiness (2026-12-08)

### Delivered

- **Security review**, kept as a test that runs every time (`security-audit.test.ts`, 13 tests). It
  checks the whole database the migrations build, so a new table or function without protection fails
  the build:
  - every table has Row Level Security and every view runs with the reader's rights;
  - every function that runs with the owner's rights pins its search path, and each is on a reviewed
    list;
  - guests can run only 29 listed functions (catalogue search, published facts, checks about
    themselves, error reports and the emailed unsubscribe link) and can write to nothing;
  - guests read only the public catalogue tables; every table holding a person's data is tied to that
    person in each of its read rules;
  - in practice: a guest's insert, update and delete on every table is refused, a guest sees no row of
    any private table, a student can't change or delete anything in the catalogue, and a student sees
    none of another student's rows in any table.
  - One gap found and closed: the read-only `programme_annual_tuition` view still carried write
    privileges for the API roles. They could not be used (the view can't be written through), but they
    are now removed. No other problem was found. `npm audit` reports no known vulnerabilities.
- **Security headers** (`vercel.json`): a strict Content Security Policy (scripts only from the site,
  data only to the site and Supabase, no framing), HSTS for two years, Cross-Origin-Opener-Policy and a
  wider Permissions-Policy. A browser test loads the site under this exact policy and fails if anything
  is blocked. That test found one: the form library probed `new Function` at start-up. It now runs in
  its no-eval mode, and lint forbids importing it any other way. `robots.txt` keeps search engines out of
  accounts and administration.
- **Error monitoring, without a third party.** Unexpected errors on the live site go to the database,
  grouped so one fault is one row, with emails, tokens and query strings removed first and no account
  attached. Capped per visit, per hour and in total. Administrators read them in **Admin, Errors**
  (`/admin/errors`), mark them fixed, and a fixed fault reopens if it comes back. After a new release,
  a tab still running the old version loads the new one instead of showing an error.
- **Accessibility:** every page (17 public, 9 student, 13 administration) passes the automated WCAG 2.2
  AA checks (axe) on desktop and mobile, as a browser test. Fixed on the way: names of the language
  menu, the dashboard logo link and the comparison picker now start with their visible text (so voice
  control works); the home page figures and a scholarship detail list had invalid list structure;
  wide tables on phones can be scrolled from the keyboard; heading levels on phones and two empty
  states; two side panels with the same landmark name.
- **Responsive:** a browser test opens every public page and the main student and administration pages
  at 320, 375, 414, 768, 1024, 1280 and 1536 pixels wide and fails if any scrolls sideways. Fixed: the
  section links on the home and countries pages, the sort menu on the search pages, long subject
  badges on programme cards, and the recent activity list in the admin overview.
- **Performance:** each visitor now downloads only the hero photographs for their screen (before, every
  visitor downloaded both the phone and the desktop versions); the browser connects to Supabase while the
  page is loading; the database client starts loading before the first page is drawn, which brings the
  first data more than a second sooner on a slow phone. Measurements are in
  [OPERATIONS.md](OPERATIONS.md#33-speed).
- **Deployment:** GitHub Actions run every check and the browser tests on every push and pull request
  (`.github/workflows/ci.yml`). A nightly, encrypted database backup (`backup.yml`) starts once two
  secrets are added.
- **Operations guide** ([OPERATIONS.md](OPERATIONS.md)): going live on Vercel, security and what to do
  if a key leaks, where to look when something breaks, backups and how to restore them, and a short
  incident table.
- **Tests:** 28 new unit and database tests (security audit, error reports, the reporter) and 12 new
  browser tests (`production.spec.ts`). In total 407 unit and integration tests and 78 browser tests (4 more are skipped by design).

### Going live

1. Run `supabase/migrations/20261208090000_production_admin.sql` (Phase 8, not live yet) and then
   `supabase/migrations/20261209090000_production_readiness.sql` in the Supabase SQL Editor, in that
   order.
2. Follow [OPERATIONS.md](OPERATIONS.md), section 1: connect the repository to Vercel, set the three
   `VITE_` variables, and add the production address to Supabase's URL Configuration.
3. Add the two backup secrets (OPERATIONS.md, 4.2) and run the backup once by hand.
4. After the first deploy, open Admin, Errors. It should say there are no open errors.

### Known limits

- **Speed on slow phones:** on an emulated mid-range phone on slow 4G the home page shows its photo
  after about 3.3 seconds, above Google's 2.5 second target; other pages are 2.3 to 2.8 seconds. Most of
  the time goes on running about 205 kB of compressed JavaScript before the first page appears. Drawing
  the first page before the app runs (prerendering) or a smaller first download would fix it, and is the
  next performance step.
- **Automated accessibility checks find about half of real problems.** A test with a screen reader
  (VoiceOver on iPhone, NVDA on Windows) by a person is still worth doing before launch.
- **Error reports come from browsers only.** Edge Function and database errors are in the Supabase logs,
  not in Admin, Errors.
- **Backups need setting up** (two secrets) and keep 30 days. They are not a replacement for the Pro
  plan's managed backups once there are real students.
- **Search engines** see an app that draws itself with JavaScript. Google reads it, some others may not.
  A sitemap of the catalogue would need a build step that reads the live database.

---

## Phase 8: Production administration (2026-12-07)

### Delivered

- **Users** (`/admin/users`, administrators): every account with its name, email, join date, last login and
  whether the email is confirmed. Search by name or email, filter by access level, 25 a page.
  - **One access level per person:** Student, Editor, Reviewer or Administrator, chosen from a list and
    confirmed first. Administrators can't change their own access, and the last administrator can't be
    removed, so nobody locks the platform out by mistake.
- **Staff** (`/admin/staff`, administrators): what each editor, reviewer and administrator did in the last
  7, 30, 90 or 365 days (changes, records added, sent for review, reviewed) and when they were last
  active.
  - **Activity log:** every change to records, fees, intakes, living costs, sources, settings and access,
    newest first, by person and by area, with a link to the record. The stored values themselves are
    never shown. The daily exchange rate refresh is left out unless chosen.
- **Data quality** (`/admin/reports`, all staff): 21 live checks, most urgent first. Overdue verification,
  closed scholarships, programmes with no deadline ahead, likely duplicates (same name in the same
  country, university and degree, or provider), records without an official source, programmes without
  fees, intakes, an English requirement or an official page, universities without a website or
  description, countries without living costs, and drafts untouched for 30 days. Each opens to the
  records with a link to fix them. Also **coverage by country**, and the whole report as CSV.
- **Settings** (`/admin/settings`, administrators): match score weights (with a running total), how long a
  verification stays current, the assistant switch and its limits, and reminder emails (sender, site
  address, and whether the Resend key and the daily schedule are in place). The database checks every
  value, whoever saves it, and explains what is wrong. Settings can't be deleted, and who may read them
  can't be changed from the site.
- **Living costs** (`/admin/living-costs`, administrators): add, change and delete monthly figures per
  country or city, each with its official source and the day it was checked. One figure per place,
  category and year.
- **CSV import** (`/admin/import`, all staff): universities, programmes or scholarships from a
  spreadsheet, using the labels of the editing form and names instead of ids. Every row is checked before
  anything is saved (unknown countries, ambiguous names, bad links, numbers out of range, missing
  source), duplicates on the site or in the file are left out, and the rest become **drafts** that go
  through review like any other record. Up to 500 rows a file.
- **CSV export:** every list (universities, programmes, scholarships) downloads as a file that opens in
  Excel with accents intact and can be edited and imported again. Cells that a spreadsheet could run as
  a formula are written as plain text.
- The admin menu shows each person only what their role can use. The placeholder pages are gone.
- The home page on phones and tablets now opens with the photograph, above the heading.
- **Tests:** 17 new database tests (`production-admin.test.ts`), 13 unit tests for CSV
  (`admin-csv.test.ts`) and 10 new browser tests (`admin-platform.spec.ts`, desktop and mobile).
  In total 379 unit and integration tests and 68 browser tests (2 more are skipped by design).

### Going live

1. Run `supabase/migrations/20261208090000_production_admin.sql` in the Supabase SQL Editor.
2. Log in as an administrator and open `/admin/reports`, `/admin/users` and `/admin/settings`.

### Known limits

- Accounts can't be suspended or deleted from the admin area. A person deletes their own account in
  their settings; otherwise use Supabase Authentication.
- Imports cover a record's main details. Fees, intakes, requirements, nationalities and campuses are added
  on each record afterwards.
- Duplicates are found by name. Two records with different spellings of the same name aren't caught.
- Whether the Resend key and daily schedule exist is only shown if the project lets the database check;
  otherwise the page says it can't be checked.

---

## Official scholarships (2026-12-07)

### Delivered

- **50 scholarships from official pages,** in 25 of the 31 countries plus worldwide schemes. 21 come
  from governments, foundations and international organisations, such as Chevening, Commonwealth, Eiffel, MEXT, Australia Awards,
  Manaaki, Erasmus Mundus, Fulbright and Mandela Rhodes, and 29 from universities.
- **Who may apply is recorded exactly,** country by country, from the lists on the official pages. A page
  shows the shorter way to say it: the list itself, or "outside the EU and EEA, except Switzerland".
- **Closed rounds stay visible with their date,** so students can prepare for the next one. They come after
  open ones in the list, and matching only counts open scholarships.
- **"Funding available" on a programme** now means an open scholarship for that degree level and subject.
  Before, any scholarship of the university counted, even a closed one or one for another degree.
- **Proof for every fact** in `research/scholarships.json`. On 2026-12-04, `research/check.py` confirmed all
  303 statements.
- Ticking a document or changing a status in the tracker now shows at once, without a flicker.
- **Tests:** 347 unit and integration tests, and 58 browser tests.

### Going live

1. Run `20261205110000_scholarship_search.sql` in the Supabase SQL Editor.
2. Then `20261205110100_official_scholarships.sql`, as a separate run.
3. Publish the 50 scholarships at `/admin/verification`, after spot-checking some against their official page.

### Known limits

- No scholarships yet in Finland, Norway, Austria, Portugal, Ghana and Kenya. Spain has one, for a single
  programme. The University of Oslo states that it offers none.
- 12 of the 50 are closed for the current round. Their next round is not published yet.
- Amounts that depend on the student, such as MIT's need-based grants, are described in words. Uniquest
  shows "The amount varies" rather than a figure.

---

## Phase 7: Student workspace (2026-12-04)

### Delivered

- **Saving** universities, programmes and scholarships, from every card, detail page and match. A guest who
  clicks the heart logs in, and the item is saved then. `/dashboard/saved` has search, filters and sorting.
- **Application tracker** (`/dashboard/applications`) with the ten statuses in the specification, grouped
  into to do, sent and decided.
  - Start from a published programme, where the intake and deadline on record are filled in, or type in a
    programme that isn't on Uniquest.
  - Each application has a document checklist with dates, important dates, notes, and links to the official
    page and the cost calculator.
  - Documents on record for a programme start the checklist. Common documents are only suggestions, and are
    labelled that way.
- **Dates in one list:** application deadlines, documents to prepare, English tests, interviews, follow-ups,
  and the closing dates of saved programmes and scholarships. Deadlines follow the student's nationality
  where a programme has different ones.
- **Reminders** 30, 14, 7, 3 or 1 days before, or on the day. Students set their usual ones, and can choose
  differently for each application deadline and each date of their own.
- **Notifications** (`/dashboard/notifications`) with an unread count in the menus. Besides reminders, they
  say when a deadline on record changes. The student's date moves along, unless they had set their own. New
  students with an incomplete profile get one nudge.
- **Preferences** for each kind of notification.
- **Optional reminder emails** through Resend: off until the platform has an account there, and off for each
  student until they ask. At most one a day, with a link that stops them without logging in.
- **Dashboard overview:** profile completion, quick actions, applications, coming dates, recommendations,
  recently saved items and saved scholarships, all from the student's own data.
- **Privacy:** everything is visible only to its owner. Administrators have no access in the app either. The
  data download, account deletion and privacy page cover it.
- **Tests:** 344 unit and integration tests, and 58 browser tests.

### Going live

1. Run `20261205090000_student_workspace.sql` in the Supabase SQL Editor.
2. Check the schedule: `select jobname, schedule, active from cron.job;` should also list
   `daily-notifications`. Reminders work without it too: they are made whenever a student opens the site.

**Emails (optional, any time later).** They need a domain you own.

1. Create an account at resend.com, verify your domain, and create an API key with sending access only.
2. Run this in the SQL Editor, with your own values. The key is stored encrypted and never reaches the
   browser.

   ```sql
   select vault.create_secret('YOUR_RESEND_KEY', 'resend_api_key');
   update public.platform_settings
   set value = '{"enabled": true, "from": "Uniquest <reminders@YOUR_DOMAIN>", "site_url": "https://YOUR_SITE"}'
   where key = 'notification_emails';
   ```

3. Switch on emails for yourself under Notifications, and add a date for tomorrow with the reminder
   "1 day before". Because the date is new, also run this to pretend it was added earlier:
   `update public.deadlines set created_at = created_at - interval '3 days' where title = 'YOUR DATE';`
   Then run `select public.daily_notifications();` and check your inbox.

### Known limits

- **The catalogue has no scholarships yet,** so there is nothing to save or be reminded of there. The
  feature is tested with a made-up one.
- The daily job runs at 05:30 UTC, so a reminder can arrive some hours into the day in distant time zones.
- Emails were tested against a stand-in for Resend, not the real service.
- Documents are names on a checklist. Files can't be uploaded, so Uniquest never stores passports or
  certificates.
- The specification lists a `reminders` table. Reminder days are stored with each date instead, so they
  follow when a date changes.

---

## Official data: programmes and living costs (2026-12-04)

### Delivered

- **59 programmes at 45 universities, with at least one in each of the 31 countries.** They come with fees,
  start dates, deadlines, entry requirements, English scores and application fees, as far as the official
  pages state them. 52 are master's programmes and 7 are bachelor's.
- **Living costs for 38 places in 30 countries,** from universities, government portals and immigration
  authorities.
- **Proof for every entry.** `research/` holds the data, the official pages and the exact words on them.
  `research/check.py` reads those pages again and reports what changed. On 2026-12-04 it confirmed all 425
  statements.
- **Publishing many records at once:** the verification queue has filters, checkboxes and "Publish
  selected". Each record still goes through the full workflow and is logged under the reviewer's name.
- **Living costs published as one total** work in matching, the calculator and comparison, and are never
  added to their own parts. Figures for different cities are never added together.
- **Tests:** 313 unit and integration tests, and 50 browser tests, some of them with the real data.

### Going live

1. Run `20261204180000_living_cost_totals.sql` in the Supabase SQL Editor.
2. Then, as a separate run, `20261204180100_official_data.sql`. Living costs appear at once. Programmes
   wait in the verification queue.
3. Open `/admin/verification`, spot-check some records against their official page, then use "Select all
   shown" and "Publish selected".

### Known limits

- 47 of the 92 universities have no programme yet, and most others have one. This is a first selection.
- 12 programmes have no fee, because the official page gives none, or none that can be stated as one
  amount.
- Nigeria has no living costs: no official, dated figures were found.
- Some living costs are older, and are shown with their year: Nairobi 2021, Beijing 2022, Japan 2023 and
  Lisbon 2024. The figures for the United Arab Emirates are for Dubai.
- Many fees are for 2026/27, because the next ones aren't published yet. Run `check.py` again when they are.
- TOEFL changed to a 1 to 6 scale in January 2026. The app still uses the 0 to 120 scale, so only
  minimums on that scale were entered.
- The University of Ghana charges African nationals less than other foreign students. The app has one
  international fee, so the lower amounts are in the programme's description.
- The name, city, type and website of the universities come from the starting list and were not checked
  again.

---

## Phase 6: Financial tools and comparison (2026-12-04)

### Delivered

- **Cost calculator** (`/cost-calculator`), with or without an account:
  - Choosing a country, university or programme fills in the recorded tuition, application fee, length
    and living costs. Every figure can be typed over, and one click brings the recorded one back.
  - Each figure keeps its own currency and period, and is marked as verified, an estimate or the
    student's own.
  - **Results:** tuition, living and other costs per year, one-off costs, the total per year, the whole
    programme and a monthly budget. A fee for the whole programme is spread over its years and counted
    once.
  - Students see how the yearly total compares with the budget in their profile.
- **Currency conversion:** 35 currencies. Results show the original amount, the converted amount, the
  rate, its date and its source, with a notice that conversions are indicative. A cost without a rate is
  left out and named.
- **Exchange rates update themselves.** Every day at 16:15 UTC the database fetches rates published by
  the European Central Bank and the central banks of Ghana, Kenya and Nigeria, through frankfurter.dev.
  Rates that look wrong are refused, and the last good rate stays in use if a source fails.
- **Financial plans** (`/dashboard/financial-plans`): save, rename, change, copy and delete up to 20
  plans. Totals use current rates. If a recorded fee has changed since saving, the plan says so.
- **Comparison** (`/compare`): up to four programmes or universities side by side. It covers costs, length,
  entry and English requirements, start dates, deadlines and scholarships.
  - Add from any card, any detail page or the search box on the page. A bar shows what is picked.
  - The address holds the comparison, so it can be shared. Students can also save up to 20.
  - "Lowest" is only marked when every price is known.
  - Students who answered the questions also see eligibility and match for each programme.
  - On phones the table scrolls sideways while the row names stay in place.
- **Links between the tools:** programme, university and country pages open the calculator filled in, and
  the assistant links to both tools.
- **Privacy page and data export** cover plans and comparisons.
- **Tests:** 307 unit and integration tests, and 46 browser tests.

### Going live

1. Run `20261204150000_finances_comparison.sql` in the Supabase SQL Editor. It also switches on two
   Supabase extensions: `http`, to fetch the rates, and `pg_cron`, to do it daily.
2. Check the schedule: `select jobname, schedule, active from cron.job;` should list
   `refresh-exchange-rates`. If it doesn't, turn on both extensions under Database, then Extensions, and
   run:

   ```sql
   select cron.schedule('refresh-exchange-rates', '15 16 * * *', 'select public.refresh_exchange_rates()');
   select public.refresh_exchange_rates();
   ```

### Known limits

- Where no fee or living cost is on record, the calculator works with the student's own figures.
- Living costs are edited at `/admin/living-costs` (since Phase 8).
- Rates come through frankfurter.dev, a free public service. If it ever stops, the last rates stay in use
  and the pages warn once they are more than two weeks old.
- Tuition is assumed to stay the same each year. Yearly increases aren't predicted.
- The calculator lists up to 50 universities per country and 50 programmes per university.

---

## Phase 5: Intelligent matching (2026-12-04)

### Delivered

- **Find my university** (`/find-my-university`): four short steps, then matches. Only the degree is
  required. It works without an account, and a guest's answers stay in their browser tab. Signed-in
  students start from their profile, and trying other answers doesn't change it.
- **Eligibility and match score are separate** on every result.
  - **Eligibility:** meets, potentially meets, does not meet, or insufficient information. It compares
    qualification, grade and English with the requirements on record.
  - **Match score:** how closely a programme fits what the student asked for. Weights are academic 30,
    financial 30, subject 20, country 10 and other preferences 10.
- **Fixed rules, no AI.** The same answers and records always give the same result. The code is in
  `src/features/matching` (`eligibility.ts`, `finance.ts`, `engine.ts`).
- **Grades are never converted.** A student is compared only with a minimum published in their own
  grading system. If a university publishes several, editors add one entry per system. Otherwise the
  result says "insufficient information" and suggests asking the university.
- **Money:** the fee for the student's nationality, yearly living costs, and budgets in any of 35
  currencies. Rates are dated and come from central banks.
- **Five groups:** strong matches, budget-friendly, scholarship opportunities, academic reach and other
  options. Programmes with a requirement the student clearly misses are left out, with a list showing
  why.
- **Reasons on every card:** each requirement, each part of the score, concerns, and what isn't known.
- **The assistant:** students describe what they want in their own words, or ask about programmes,
  universities, scholarships, comparisons and country costs.
  - The model only turns a message into search settings chosen from fixed lists. It never writes
    facts. Results come from the database and the rules above.
  - It asks instead of guessing, for example when someone gives a grade without a scale.
  - It runs in a Supabase Edge Function, so the OpenAI key never reaches the browser. The saved profile
    isn't sent, and chats aren't stored.
  - It needs an account. Limits are 6 messages a minute, 40 a day per student and 1,000 a day in total.
- **My matches** (`/dashboard/matches`): matches for the saved profile, plus saved searches. Opening a
  saved search uses today's records and marks what changed. The dashboard shows the top two matches.
- **Admin:** entry requirements now have a level, a grading system and a minimum that is checked. Test
  minimums are checked too, so an IELTS minimum of 65 is refused.
- **Privacy page and data export** cover saved searches and the assistant.
- **Tests:** 269 unit and integration tests. 38 browser tests, which run the real assistant function
  with a stand-in for OpenAI.

### Going live

1. Run `20261204090000_matching.sql` in the Supabase SQL Editor. The questionnaire then works.
2. **Add programmes.** Matching compares programmes, and none are published yet. Until then it shows
   universities in the chosen countries. A useful programme record has a subject, length, start dates
   and deadlines, the international fee, and structured entry and English requirements.
3. **The assistant is optional and starts switched off.** To switch it on:
   1. Create an API key at platform.openai.com, add credit and set a monthly budget there.
   2. In Supabase, open Edge Functions, then Secrets, and add `OPENAI_API_KEY`.
   3. Deploy the function: in Edge Functions, choose to deploy through the editor, name it exactly
      `assistant` and paste `supabase/functions/assistant/index.ts`. Keep JWT verification on. With the
      CLI: `npx supabase functions deploy assistant`.
   4. Run this in the SQL Editor:

      ```sql
      update public.platform_settings
      set value = jsonb_set(value, '{enabled}', 'true')
      where key = 'assistant';
      ```

   Set it back to `false` to switch the assistant off at once. The limits are in the same setting.

### Known limits

- **The assistant hasn't talked to the real OpenAI yet,** because that needs your key. Try a few messages
  after switching it on. The model is `gpt-6-luna`. The optional secret `OPENAI_MODEL` changes it.
- **Living costs** are edited at `/admin/living-costs` since Phase 8.
- Only English is checked. For programmes taught in other languages, the result says the language
  requirement isn't known.
- Nationality decides which fee applies. Universities may also look at where a student lives.
- At most 200 programmes are compared at a time, closest subjects and countries first. The page says
  when there are more.
- Weights are changed at `/admin/settings` since Phase 8. The database refuses weights that don't add
  up to 100.

---

## Phase 4: Authentication and student profiles (2026-12-03)

### Delivered

- **Accounts:** registration with email confirmation, login, resending the confirmation email,
  password reset by email, and log out. The app gives the same answer whether or not an address has an
  account, so nobody can use it to find out who is registered.
- **Email links are safe to open:** a link works once, and only in the browser that asked for it. A
  failed link says so and offers a new one. It never falls through to an account that happens to be
  signed in. The password reset page opens only from a reset link.
- **Setup in four steps** (`/welcome`): study goals, academic background, English, then budget and
  funding. Any step can be skipped and finished later.
- **Profile** (`/dashboard/profile`): the same four sections, each saved on its own.
  - Grades are stored with their scale (GPA out of 4 or 5, CGPA out of 10, percentage, UK class,
    German, French, IB or other) and are never converted.
  - Test scores are checked against the range of that test.
  - Budgets keep their currency. Amounts such as "12,500", "12.500" and "12 500" are all understood.
- **Dashboard** (`/dashboard`): profile completion and ready-made searches built from the student's
  goals. Matches, saved items, applications, financial plans and notifications are marked "Soon".
- **Settings:** change name and password, download all personal data, and delete the account. Changing
  the password or deleting the account asks for the current password.
- **Protected routes:** `/welcome` and everything under `/dashboard` send guests to log in and back.
- **Mobile tab bar** for signed-in students: Home, Explore, Saved and Profile.
- **How we use your data** (`/privacy`): a plain-language page. It is not a legal privacy policy.
- **Database:** five new tables, readable and writable only by the student they belong to. Editors,
  reviewers and admins have no access, and the audit log never records this data. The database repeats
  the form rules for grades, scores and budgets. The only administrator cannot delete their account.
- **Tests:** 210 unit and integration tests, plus browser tests for registration, confirmation, setup,
  password reset, settings and account deletion on desktop and mobile.

### Going live

1. Run `20261203090000_student_profiles.sql` in the Supabase SQL Editor.
2. In Supabase, open Authentication, then URL Configuration. Set the Site URL to
   `http://localhost:5173` and add `http://localhost:5173/**` to the redirect URLs. Without this, email
   links open the wrong page. Add the production address when there is one.
3. In the Email provider settings, set the minimum password length to 8 and require lowercase, uppercase
   letters and digits, to match the app.

### Known limits

- **Supabase's built-in email is for testing only.** It sends a few emails per hour, and only to members
  of your Supabase team. Connect a custom SMTP provider before opening to real students.
- **An email link must be opened in the browser that asked for it.** Someone who registers on a laptop
  and opens the link on a phone has their address confirmed, then logs in with their password. A reset
  link must be requested again on the device where it will be opened.
- The email address of an account can't be changed yet.
- Browser tests use an API stand-in, so the real emails have to be tried once on the live project.
- Legal privacy policy and terms of use are still needed before launch.

---

## Phase 3: Database and data management (2026-12-03)

### Delivered

- **Roles and permissions:** student, editor, reviewer and admin, enforced in the database. Every new
  account gets a profile and the student role. The last administrator can never be removed.
- **Verification workflow:** draft, submitted, under review, verified, rejected, needs updating and
  archived. The database refuses invalid moves. Rules:
  - Nobody can review a record they submitted or last edited. Editing a fee, deadline or any other
    sub-record counts as editing the record.
  - A record needs an official source before it can be verified, and rejections need a note.
  - Content is editable only as a draft or after rejection. Revising a verified record takes it
    offline until it is verified again.
  - A programme's fees are verified together with the programme.
- **Audit trail:** every change to catalogue, reference, settings and role data is logged with before
  and after values. Nobody, including admins, can edit or erase the log through the API.
- **Privacy:** staff identities and review notes live in a staff-only table, never on public ones.
- **Staff see the public site as visitors do.** Unpublished records are readable only by staff, and
  only from the admin area (requests carry the header `x-uniquest-context: admin`).
- **Admin area** (`/admin`): overview, searchable lists, editors for universities (campuses,
  faculties), programmes (fees, intakes, requirements, documents, application fees) and scholarships
  (levels, subjects, nationalities, programmes), a source picker, the review queue and a history of
  who did what.
- **Starting dataset:** 92 real universities across the 31 countries: name, city, type and official
  website only. They load as _submitted_ and stay hidden until a reviewer verifies each one. The
  websites were checked to respond on 2026-12-03; the other details were not verified.
- **Login, sessions and log out,** brought forward from Phase 4 because the admin area needs them.
- **Tests:** 166 unit and integration tests and 22 browser tests. The admin browser tests run the
  real app against the real migrations through a test-only API stand-in
  (`tests/e2e/support/fake-supabase.ts`). Browser tests no longer contact the live project.

### Going live

1. Run these in the Supabase SQL Editor, in this order: `20261201090000_identity_access.sql`,
   `20261201090100_data_governance.sql`, `20261201090200_curated_universities.sql`.
2. In Supabase, open Authentication, then Users, then Add user, and create your account (tick "Auto
   Confirm User").
3. Make it the first administrator in the SQL Editor:

   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'you@example.com';
   ```

4. Log in at `/login`, then open `/admin`.

### Known limits

- **Two people are needed** to publish anything one of them wrote or edited. A single admin can verify
  the 92 imported universities, because no person submitted them.
- A verified programme appears publicly only while its university is also verified.
- Departments exist in the database but have no editing screen yet.
- Since Phase 8, access is given at `/admin/users`, and CSV import and export, duplicate detection,
  reports and settings have their own screens.
- The API stand-in covers the HTTP features the app uses. It is not the real Supabase API, so do a
  quick pass through the admin area on the live project after applying the migrations.

---

## Phase 2: Public website (2026-11-30)

### Delivered

- **Homepage, rebuilt to the design reference** ([docs/design-reference.png](design-reference.png)):
  - **Header:** a floating glass navigation bar with an Explore mega menu, an EN language switch and
    Get Started.
  - **Hero:** a full-bleed photo framed to match the reference, with the student's head cut out and
    layered _over_ the navigation bar. A traced plane, dashed flight path, lilac teardrop and sky
    swirl sit at the reference positions.
  - **Hero search:** free text plus degree level and preferred country.
  - **Quick access:** four horizontal cards.
  - **Popular Destinations and How Uniquest Works.**
  - **Stats band:** live database counts only.
  - **Data-driven sections:** featured universities, popular programmes (subject shortcuts),
    affordable destinations and open scholarships. Each hides itself until real records exist.
  - **Closing sections:** a "Why students use Uniquest" grid, FAQ and final call to action.
- **Discovery pages:** `/universities`, `/programmes` and `/scholarships`, all built on one shared
  layout:
  - **Filters:** a sidebar on desktop, and a bottom sheet with Apply and Clear all on mobile.
  - **Navigation within results:** removable active-filter chips, sorting and pagination.
  - **States:** loading skeletons, honest empty states, and error states with retry.
  - **Shareable URLs:** all state lives in the URL, so links can be shared and the back button
    works.
  - **Safe input:** every URL value is checked against an allow-list before it reaches the
    database.
- **Filters in the spec:**
  - **Universities:** country, city, degree level, subject (parent subjects include their children),
    public or private, tuition band, language, intake month, duration, scholarships, and accepts
    international students.
  - **Scholarships:** nationality, open now, funding type, level, country, subject and provider.
- **Detail pages:**
  - **University:** all 8 sections from the spec, with a sticky section nav.
  - **Programme:** tuition by student category, entry requirements, English tests, documents,
    application fees, intakes and deadlines, and scholarships. It links to the official application
    page and has Save and Compare buttons and a link to the university.
  - **Scholarship:** funding, eligibility (nationalities shown by name and flag), documents and
    deadline.
  - **Country:** facts, universities, programmes, tuition summary, living costs and scholarships.
    Official visa links show their "last checked" date, under a permanent disclaimer that Uniquest
    gives no immigration advice and guarantees nothing.
- **Data honesty:**
  - Missing values read "Not on record" and are never guessed.
  - Each record shows a verification badge. Anything older than 12 months, or flagged for updating,
    reads "Verification due".
  - Fees appear in their original currency, with their billing period and academic year.
  - Living costs are clearly labelled as estimates.
- **Database (public, read-only):** four migrations in `supabase/migrations`.
  - The schema covers geography, currencies, exchange rates, academic reference data, universities,
    programmes, intakes, tuition, application fees, requirements, documents, living costs,
    scholarships with their link tables, and data sources.
  - **Row Level Security:** guests can read only verified records and cannot write anything.
  - **Search functions** (`search_universities`, `search_programmes`, `search_scholarships`) run
    with the caller's permissions, so security rules always apply. Tuition is compared only after
    honest annualisation and conversion with a dated exchange rate.
  - **Seed data:** factual reference data only (31 countries across 6 regions, currencies, degree
    levels and subjects). No universities, fees or statistics are invented.
- **Images:** `npm run images` turns `assets-src/` into AVIF, WebP and JPEG or PNG at several widths,
  and writes a manifest. The hero photo went from 2.2 MB to 90 KB, and the head cut-out is 14 KB.
- **Performance:** each page loads as its own chunk. The Supabase SDK loads on demand after first
  paint, environment checks no longer need Zod, and the ~260 flags are separate files.
- **Tests:**
  - 116 unit and integration tests, all passing.
  - **Database tests:** the real migrations run in PGlite (Postgres in WebAssembly) to test RLS,
    write blocking, tuition annualisation, wildcard escaping, filters and pagination.
  - **UI tests:** filters, chips, sorting, empty, error and retry states, detail pages and the 404
    page.
  - 13 Playwright E2E tests on desktop and Pixel 7.

### How to verify

```bash
npm run check       # lint + typecheck + 116 tests
npm run test:e2e    # builds, serves and runs Playwright (desktop + mobile)
npm run dev         # restart it if it was already running (new dependencies)
```

### Going live: apply the database migrations

Until the migrations run on your Supabase project, the discovery pages show "The catalogue isn't
connected yet". Pick one way to apply them:

- **SQL Editor:** in the Supabase dashboard, run each file in `supabase/migrations` in filename
  order.
- **CLI:** run `supabase link --project-ref <your-ref>`, then `supabase db push`.

After that the pages work, showing honest "No universities published yet" states until Phase 3 adds
the verified dataset.

### Open items carried forward

| Item                                                                            | Owner | Needed by |
| ------------------------------------------------------------------------------- | ----- | --------- |
| Destination photos for the 31 countries (`assets-src/destinations/<slug>.jpg`)  | You   | Any time  |
| Connect the repo to Vercel and set the `VITE_*` variables there (OPERATIONS.md) | You   | Launch    |
| Legal privacy policy and terms of use (GDPR), before opening to real students   | You   | Launch    |
| A custom email provider (SMTP) in Supabase, before opening to real students     | You   | Launch    |

### Known issues and decisions

- **Global scope (changed 2026-11-30):** Uniquest is worldwide, with every region treated
  equally, not Europe-first as the original spec said. There are 31 countries: Africa (4), Asia
  (6), Europe (15), the Middle East (2), North America (2) and Oceania (2). Discovery pages have a
  Region filter, the countries page is grouped by region, and countries are listed
  alphabetically. Adding a country means one database row plus one entry in
  `src/constants/catalog.ts`.
- **Languages, not "official languages":** some countries have no legally official language
  (for example Australia and Japan), so the UI labels the field "Languages".

- **Phase order:** the spec puts the database in Phase 3, but discovery pages need real tables, so
  the read-only public schema shipped in Phase 2. Phase 3 still owns editor and admin writes, roles,
  the verification workflow, audit logs and the curated dataset.
- **Country artwork:** until you supply photos, cards use a composition built from each flag's
  colours, never random stock photos. Drop photos into `assets-src/destinations/` as
  `<country-slug>.jpg` and run `npm run images`. Cards switch to the photos automatically.
- **Stats band:** the reference shows "1,000+ universities, 10,000+ programmes, 100K+ students
  helped". Those numbers are not real, so they are not shown. The band shows live counts and hides
  zeros.
- **Head overlay:** it fades out once you scroll so it never slides across the sticky header. It is
  desktop only, because on mobile the photo sits below the search.
- **Save and Compare buttons** send guests to log in or to the compare page (Phase 6). They are real
  links, not dead buttons. Save is hidden for signed-in students until saving exists (Phase 7).
- **Bundle:** the initial JS is about 205 kB gzipped (React, the router, TanStack Query, Radix and
  the app shell). Splitting it further was measured in Phase 9 and didn't pay off; see Phase 9, Known
  limits.
- **Muted text colour `#89859F`** stays restricted to placeholders, icons and decorative text,
  because it is below AA contrast for small text.
- **Windows and Vitest:** `npm test` runs through `scripts/vitest.mjs`, which normalises the drive
  letter casing.

---

## Phase 1: Project foundation (2026-11-30)

**Delivered:**

- **Toolchain:** Vite 8, React 19, TypeScript 7 (strict), Tailwind CSS v4 through its Vite plugin,
  React Router, oxlint, Prettier and Vitest.
- **Design tokens:** the brand palette, type scale, radii, shadows and motion, with reduced-motion
  support and a visible focus state everywhere.
- **Self-hosted fonts:** Inter is served from the app, so no request goes to Google Fonts.
- **Logo:** the ribbon "U" logo mark (redrawn in Phase 2 to match the reference).
- **UI components:** buttons, inputs, form fields, cards, badges, loading and empty states, and a
  slide-out sheet.
- **Routes:** every route from spec §27 is registered, with honest "In development" pages for later
  phases.
- **Supabase:** a local config with hardened auth settings.
- **Vercel:** page routing rules, security headers and asset caching.
