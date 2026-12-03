import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests run against a production build (`vite preview`).
 *
 * The build uses a dummy Supabase address and its own output folder, so tests
 * never touch the live project, `.env.local` or your `dist` folder. Tests that
 * need data attach FakeSupabase (tests/e2e/support/fake-supabase.ts).
 *
 * Locally they use your installed Google Chrome (no browser download).
 * In CI, run `npx playwright install chromium` and set E2E_USE_BUNDLED=1.
 */
const channel = process.env.E2E_USE_BUNDLED ? undefined : 'chrome'
const PORT = 4187
const OUT = 'node_modules/.e2e-dist'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  // Each admin worker boots a Postgres, which is slow on a busy machine.
  timeout: 60_000,
  // Pages load in pieces, and the first visit on a busy machine can take over 5 seconds.
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Each worker runs its own Chrome and its own Postgres. Two at once can exhaust an 8 GB
  // laptop and freeze it mid-test, so run one at a time. Use --workers=2 on a bigger machine.
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
    // The site honours reduced motion; smooth scrolling would race the tests.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel } },
  ],
  webServer: {
    command: `npx vite build --outDir ${OUT} --emptyOutDir && npx vite preview --outDir ${OUT} --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}`,
    // Always test the current code, never a server left over from earlier.
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      VITE_SUPABASE_URL: 'http://supabase.test',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_end_to_end_tests_only',
      VITE_SITE_URL: '',
    },
  },
})
