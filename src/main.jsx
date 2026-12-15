import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import GroveV2 from './v2/GroveV2.jsx'
import GroveLive from './v2/GroveLive.jsx'

// Grove v2 prototype (mock data, no sign-in) lives behind ?v=2 while it is being designed.
// Captured once at load: Supabase's PKCE cleanup strips the query string later.
const params = new URLSearchParams(window.location.search)
const isV2 = params.get('v') === '2'
// ?v=2 alone is the prototype on made-up data. ?v=2&live=1 uses real sign-in and the real reg_ tables.
const isLive = isV2 && params.get('live') === '1'
const isDry = isV2 && params.get('live') === 'dry' && import.meta.env.DEV

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isLive || isDry ? <GroveLive dry={isDry} /> : isV2 ? <GroveV2 /> : <App />}
  </StrictMode>,
)
