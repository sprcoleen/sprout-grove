import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'

// Grove v2 lives behind ?v=2 while it is being designed.
// Captured once at load: Supabase's PKCE cleanup strips the query string later.
const params = new URLSearchParams(window.location.search)
const isV2 = params.get('v') === '2'
// ?v=2 alone is the prototype on made-up data. ?v=2&live=1 uses real sign-in and the real reg_ tables.
const isLive = isV2 && params.get('live') === '1'
const isDry = isV2 && params.get('live') === 'dry' && import.meta.env.DEV

// Loaded only when ?v=2 is present. These are dynamic imports, so Vite splits
// src/v2/ into its own chunk and a plain v1 page load never fetches, parses or
// runs any of it — v2 cannot break v1, however badly it fails.
const GroveV2 = lazy(() => import('./v2/GroveV2.jsx'))
const GroveLive = lazy(() => import('./v2/GroveLive.jsx'))

const Loading = () => (
  <div style={{ minHeight: '100vh', background: '#fafaf8' }} />
)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isV2 ? (
      <Suspense fallback={<Loading />}>
        {isLive || isDry ? <GroveLive dry={isDry} /> : <GroveV2 />}
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
