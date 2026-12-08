import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { AppProviders } from '@/app/AppProviders'
import { env } from '@/lib/env'
import { startMonitoring } from '@/lib/monitoring'
import { getSupabase } from '@/lib/supabase'
import { routes } from '@/routes/routes'
import './index.css'

startMonitoring()
// Fetch the database client while React renders the first page, not after: on a
// slow phone that brings the first data more than a second sooner.
if (env.isSupabaseConfigured) void getSupabase().catch(() => undefined)
const router = createBrowserRouter(routes)

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Root element #root not found in index.html')

createRoot(rootElement).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
)
