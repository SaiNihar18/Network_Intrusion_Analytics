import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Run an async loader and track { data, error, loading, reload }.
 * `key` identifies the request: when it changes the loader runs again. A null key skips loading.
 */
export function useResource(key, loader) {
  const [nonce, setNonce] = useState(0)
  const requestKey = key == null ? null : `${key}#${nonce}`
  const [state, setState] = useState({ key: null, data: null, error: null })
  const loaderRef = useRef(loader)

  useEffect(() => {
    loaderRef.current = loader
  })

  useEffect(() => {
    if (requestKey == null) return undefined
    let cancelled = false
    loaderRef.current().then(
      (data) => !cancelled && setState({ key: requestKey, data, error: null }),
      (error) => !cancelled && setState({ key: requestKey, data: null, error }),
    )
    return () => {
      cancelled = true
    }
  }, [requestKey])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  const current = state.key === requestKey
  return {
    data: current ? state.data : null,
    error: current ? state.error : null,
    loading: requestKey != null && !current,
    reload,
  }
}
