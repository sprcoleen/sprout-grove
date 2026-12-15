// Which app a page load should show: v1, the v2 prototype, or v2 live.
//
// Kept separate from main.jsx and free of globals so it can be tested.
//
// THE PATH IS THE RELIABLE SIGNAL. "/v2" serves v2 live.
//
// Query strings do not survive an OAuth round trip: Supabase only returns to a
// redirect URL on its allowlist and otherwise falls back to the Site URL, and
// Vercel's deployment protection drops the query string through its login too.
// Both land you on "/", which is v1. A path survives each of them, is short
// enough to hand to someone, and matches a plain "https://host/**" allowlist
// entry without anyone having to think about query matching.
//
// Still supported:
//   "?v=2"          the prototype       (the original URL, unchanged)
//   "?v=2&live=1"   live                (the original URL, unchanged)
//   "?v=1"          force v1            (escape hatch, works on any path)
//   "?live=0"       prototype, on /v2 or where v2 is the default
//   "?live=dry"     dry run             (development only)
//
// VITE_V2_DEFAULT makes a whole deployment serve v2 from its bare domain.
// It is never set on production, where "/" stays v1.

/**
 * @param {string} search      window.location.search
 * @param {object} [opts]
 * @param {string} [opts.pathname]  window.location.pathname
 * @param {string} [opts.v2Default] '' | 'prototype' | 'live' (import.meta.env.VITE_V2_DEFAULT)
 * @param {boolean} [opts.dev]      import.meta.env.DEV — the dry run is development only
 * @returns {'v1' | 'prototype' | 'live' | 'dry'}
 */
export function resolveMode(search, { pathname = '/', v2Default = '', dev = false } = {}) {
  const params = new URLSearchParams(search || '')
  const v = params.get('v')
  const live = params.get('live')

  // Escape hatch, deliberately first so it works even on /v2 and on a
  // deployment where v2 is the default. Lets v1 and v2 be compared side by
  // side on one deployment.
  if (v === '1') return 'v1'

  // Trailing slashes and sub-paths both count: /v2, /v2/, /v2/anything.
  const path = (pathname || '/').replace(/\/+$/, '') || '/'
  const onV2Path = path === '/v2' || path.startsWith('/v2/')

  if (!(v === '2' || onV2Path || v2Default !== '')) return 'v1'

  if (live === 'dry') return dev ? 'dry' : 'prototype'
  if (live === '1') return 'live'
  // Nothing said in the URL: the path and the deployment default both mean live.
  if (live === null && (onV2Path || v2Default === 'live')) return 'live'
  return 'prototype'
}
