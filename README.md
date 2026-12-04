# Uniquest

**Find where you belong.** A free, data-driven university discovery and academic planning platform.

Students discover universities and programmes that match their qualifications, budget, preferred
destinations and ambitions, then compare options, find scholarships, estimate costs and track
applications. It launches with 31 countries across Africa, Asia, Europe, the Middle East, North America and Oceania,
with every region treated equally, and new destinations can be added as data.

> Build status and the phase-by-phase record live in [docs/PROGRESS.md](docs/PROGRESS.md).

## Tech stack

| Layer    | Choice                                                               |
| -------- | -------------------------------------------------------------------- |
| Frontend | React 19, TypeScript 7, Vite 8, Tailwind CSS v4 (Vite plugin)        |
| Routing  | React Router (data router, lazy routes)                              |
| Data     | TanStack Query over a typed Supabase service layer                   |
| UI       | Radix primitives (shadcn-style components), Lucide icons, Inter      |
| Forms    | React Hook Form + Zod                                                |
| Backend  | Supabase: Postgres, Auth, Storage, Edge Functions                    |
| AI       | OpenAI via Supabase Edge Functions only (never from the browser)     |
| Testing  | Vitest + Testing Library (unit/integration), Playwright (end-to-end) |
| Hosting  | Vercel (frontend), Supabase (backend)                                |

## Getting started

Requirements: Node 20.19+ (developed on Node 24), npm 10+.

```bash
npm install
cp .env.example .env.local      # then fill in values (see below)
npm run dev                     # http://localhost:5173
```

### Database

Apply the migrations in `supabase/migrations` to your Supabase project, either by running each file in
order in the dashboard SQL Editor, or with `supabase link --project-ref <ref>` and then `supabase db push`. They create the
public catalogue (read only for guests, protected by Row Level Security) and seed factual reference
data, plus 92 universities (name, city, type and website) that stay hidden until a reviewer verifies
them. The last data migration adds living costs and programmes collected from official pages. Programmes
also stay hidden until they are verified. The sources are in [research/](research/README.md). Account setup steps are in [docs/PROGRESS.md](docs/PROGRESS.md).

The public site runs without Supabase credentials. Features that need the database show a clear
"not configured" error until `.env.local` is filled in.

### Environment variables

| Variable                        | Where to find it                                    | Required |
| ------------------------------- | --------------------------------------------------- | -------- |
| `VITE_SUPABASE_URL`             | Supabase → Project Settings → API → Project URL     | Phase 3+ |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API → Publishable key | Phase 3+ |
| `VITE_SITE_URL`                 | Your deployed URL (used for auth email redirects)   | Phase 4+ |

Only `VITE_*` variables reach the browser. **Never** put the service-role key, OpenAI key or email
provider key in `.env.local`. They belong in Supabase Edge Function secrets:

```bash
npx supabase secrets set OPENAI_API_KEY=...   # for the assistant
```

## Scripts

| Command            | What it does                                               |
| ------------------ | ---------------------------------------------------------- |
| `npm run dev`      | Start the dev server                                       |
| `npm run build`    | Type-check and build for production                        |
| `npm run preview`  | Serve the production build locally                         |
| `npm run check`    | Lint + type-check + unit/integration tests                 |
| `npm test`         | Unit and integration tests (Vitest)                        |
| `npm run test:e2e` | End-to-end tests (Playwright, desktop + mobile)            |
| `npm run format`   | Format with Prettier (sorts Tailwind classes)              |
| `npm run images`   | Optimise `assets-src/` photos into AVIF, WebP and JPEG/PNG |

In development, the design system reference is at **http://localhost:5173/_design**. It is not
included in production builds.

## Project structure

```
src/
  components/
    ui/            Design-system primitives (Button, Card, Field, Sheet, SearchBar…)
    brand/         Logo
    layout/        Container, header/footer shells, route boundaries
    navigation/    Site header, language menu
    home/ …        Feature-specific components (universities, scholarships, matching…)
  pages/           Route components: public/, student/, admin/, dev/
  features/        Business logic per domain (no UI)
  routes/          paths.ts (all URLs), routes.tsx (route tree)
  lib/             env validation, Supabase client, utilities
  constants/ hooks/ services/ types/ utils/
supabase/          config.toml, migrations/, functions/, seed/
research/          Collected data with its official sources, and the script that checks it
tests/             unit/, integration/ (Vitest), e2e/ (Playwright)
```

## Design system

Tokens are defined once in [`src/index.css`](src/index.css) (`@theme`) and used through Tailwind
utilities: `bg-primary`, `text-ink-secondary`, `rounded-card`, `shadow-soft`, `text-section` and so on.
White and soft lavender dominate. Purple is reserved for emphasis, actions and active states.

## Non-negotiables

Never fabricate universities, fees, scholarships or statistics. Every button does something.
Permissions are enforced with Postgres RLS, never only in the UI. AI never invents academic or
financial facts. Eligibility and preference match are always separate concepts.
