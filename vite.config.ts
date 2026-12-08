/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/** The commit being built, so an error report says which release it came from. */
const release =
  (process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA ?? '').slice(0, 12) || 'local'

/**
 * Opens the connection to Supabase while the page is still loading, so the first
 * catalogue request doesn't wait for DNS and TLS. Added only when the address is set.
 */
function preconnectToSupabase(): Plugin {
  let origin = ''
  return {
    name: 'uniquest:preconnect',
    configResolved(config) {
      const url = loadEnv(config.mode, config.envDir || process.cwd(), 'VITE_').VITE_SUPABASE_URL
      try {
        origin = url ? new URL(url).origin : ''
      } catch {
        origin = ''
      }
    },
    transformIndexHtml() {
      return origin
        ? [
            {
              tag: 'link',
              attrs: { rel: 'preconnect', href: origin, crossorigin: '' },
              injectTo: 'head',
            },
          ]
        : []
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), preconnectToSupabase()],
  define: {
    'import.meta.env.VITE_RELEASE': JSON.stringify(release),
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
  },
  build: {
    // Flags must stay separate files (loaded only when shown); inlining ~260
    // SVGs as data URIs would bloat the main bundle by hundreds of kB.
    assetsInlineLimit: (file) => (file.includes('country-flag-icons') ? false : undefined),
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}', 'tests/integration/**/*.test.{ts,tsx}'],
    css: false,
    restoreMocks: true,
    // Tests must never reach a real Supabase project, whatever .env.local says.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '', VITE_SITE_URL: '' },
  },
})
