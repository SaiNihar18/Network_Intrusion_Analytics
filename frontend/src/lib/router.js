import { useSyncExternalStore } from 'react'

// Minimal hash router: #/view/sub  ->  { view, sub }
const subscribe = (cb) => {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}
const getHash = () => window.location.hash

export function parseRoute(hash) {
  const [view = 'overview', sub = null] = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
  return { view, sub }
}

export function useRoute() {
  const hash = useSyncExternalStore(subscribe, getHash, () => '')
  return parseRoute(hash)
}

export const href = (view, sub) => `#/${view}${sub ? `/${encodeURIComponent(sub)}` : ''}`

export function navigate(view, sub) {
  window.location.hash = href(view, sub)
}
