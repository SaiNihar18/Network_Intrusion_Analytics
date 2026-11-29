import { CircleAlert, Inbox, RefreshCw } from 'lucide-react'

export function Skeleton({ height = 220, lines }) {
  if (lines) {
    return (
      <div className="skeleton-lines" aria-busy="true" aria-label="Loading">
        {Array.from({ length: lines }, (_, i) => (
          <div key={i} className="skeleton" style={{ height: 12, width: `${92 - (i % 4) * 14}%` }} />
        ))}
      </div>
    )
  }
  return <div className="skeleton" style={{ height }} aria-busy="true" aria-label="Loading" />
}

export function EmptyState({ title = 'No data yet', children }) {
  return (
    <div className="state" role="status">
      <Inbox size={16} aria-hidden="true" />
      <div>
        <p className="state-title">{title}</p>
        {children && <p className="state-text">{children}</p>}
      </div>
    </div>
  )
}

export function ErrorState({ error, onRetry }) {
  if (error?.status === 404) return <EmptyState title="Not generated yet">{error.message}</EmptyState>
  return (
    <div className="state state-error" role="alert">
      <CircleAlert size={16} aria-hidden="true" />
      <div>
        <p className="state-title">Couldn’t load this data</p>
        <p className="state-text">{error?.message}</p>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-sm" onClick={onRetry}>
          <RefreshCw size={13} aria-hidden="true" /> Retry
        </button>
      )}
    </div>
  )
}

/** Loading / error / empty handling for a useResource() result; otherwise renders children(data). */
export function Async({ result, skeleton, children }) {
  if (result.loading) return skeleton ?? <Skeleton />
  if (result.error) return <ErrorState error={result.error} onRetry={result.reload} />
  if (result.data == null) return <EmptyState>Run the pipeline to generate this data.</EmptyState>
  return children(result.data)
}
