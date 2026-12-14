import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import GroveV2 from './v2/GroveV2.jsx'

// Grove v2 prototype (mock data, no sign-in) lives behind ?v=2 while it is being designed.
// Captured once at load: Supabase's PKCE cleanup strips the query string later.
const isV2 = new URLSearchParams(window.location.search).get('v') === '2'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isV2 ? <GroveV2 /> : <App />}
  </StrictMode>,
)
