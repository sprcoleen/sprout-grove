// Which app a page load should show: v1, the v2 prototype, or v2 live.
//
// Kept separate from main.jsx and free of globals so it can be tested.
//
// Why VITE_V2_DEFAULT exists: Vercel's deployment protection bounces you
// through a login that returns to the deployment root and drops the query
// string, so "?v=2&live=1" never survives. On the preview we set
// VITE_V2_DEFAULT=live and v2 becomes what the bare domain serves.
//
// It is never set on production. With it unset the behaviour is exactly what
// it was before: v1 unless the URL says "?v=2".

/**
 * @param {string} search    window.location.search
 * @param {object} [opts]
 * @param {string} [opts.v2Default] '' | 'prototype' | 'live' (import.meta.env.VITE_V2_DEFAULT)
 * @param {boolean} [opts.dev]      import.meta.env.DEV — the dry run is development only
 * @returns {'v1' | 'prototype' | 'live' | 'dry'}
 */
export function resolveMode(search, { v2Default = '', dev = false } = {}) {
  const params = new URLSearchParams(search || '')
  const v = params.get('v')
  const live = params.get('live')

  // "?v=1" forces v1 even where v2 is the default, so the two can be compared
  // side by side on the same deployment.
  const isV2 = v === '2' || (v2Default !== '' && v !== '1')
  if (!isV2) return 'v1'

  if (live === 'dry') return dev ? 'dry' : 'prototype'
  if (live === '1') return 'live'
  // No "live" in the URL: fall back to what the deployment defaults to.
  if (live === null && v2Default === 'live') return 'live'
  return 'prototype'
}
