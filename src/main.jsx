import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { resolveMode } from './v2/mode.js'

// Which app to show. Read once at load: Supabase's PKCE cleanup strips the
// query string later, so nothing may read window.location.search after this.
// "/v2" is v2; "/" stays v1 on production. See src/v2/mode.js.
const mode = resolveMode(window.location.search, {
  pathname: window.location.pathname,
  v2Default: import.meta.env.VITE_V2_DEFAULT || '',
  dev: import.meta.env.DEV,
})

// Loaded only when v2 is actually being shown. These are dynamic imports, so
// Vite splits src/v2/ into its own chunk and a v1 page load never fetches,
// parses or runs any of it — v2 cannot break v1, however badly it fails.
const GroveV2 = lazy(() => import('./v2/GroveV2.jsx'))
const GroveLive = lazy(() => import('./v2/GroveLive.jsx'))

const Loading = () => (
  <div style={{ minHeight: '100vh', background: '#fafaf8' }} />
)

const v2 =
  mode === 'live' ? <GroveLive dry={false} />
  : mode === 'dry' ? <GroveLive dry />
  : <GroveV2 />

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {mode === 'v1' ? <App /> : <Suspense fallback={<Loading />}>{v2}</Suspense>}
  </StrictMode>,
)
