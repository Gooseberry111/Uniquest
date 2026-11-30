# Uniquest: build progress

This is the record of completed phases, remaining work and known issues. A phase is marked
complete only when it is implemented **and** verified.

| Phase | Name                              | Status                                                   |
| ----- | --------------------------------- | -------------------------------------------------------- |
| 1     | Project foundation                | ✅ Complete                                              |
| 2     | Public website                    | ✅ Built and verified (apply migrations to go live)      |
| 3     | Database & data management        | ⏳ Not started (public read schema delivered in Phase 2) |
| 4     | Authentication & student profiles | ⏳ Not started                                           |
| 5     | Intelligent matching              | ⏳ Not started                                           |
| 6     | Financial tools & comparison      | ⏳ Not started                                           |
| 7     | Student workspace                 | ⏳ Not started                                           |
| 8     | Production administration         | ⏳ Not started                                           |
| 9     | Production readiness              | ⏳ Not started                                           |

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

| Item                                                                           | Owner | Needed by |
| ------------------------------------------------------------------------------ | ----- | --------- |
| Apply all 4 migrations to your Supabase project (the 4th adds 16 countries)    | You   | Now       |
| Commit everything (`git add .`, since the first push only contained README)    | You   | Now       |
| Destination photos for the 31 countries (`assets-src/destinations/<slug>.jpg`) | You   | Any time  |
| Connect the repo to Vercel and set the `VITE_*` variables there                | You   | Phase 9   |
| Privacy policy and terms content (GDPR) before collecting accounts             | You   | Phase 4   |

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
- **Save and Compare buttons** send guests to log in (Phase 4) or to the compare page (Phase 6).
  They are real links, not dead buttons.
- **Bundle:** the initial JS is about 189 kB gzipped (React, the router, TanStack Query, Radix and
  the app shell). Further splitting is planned for Phase 9.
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
