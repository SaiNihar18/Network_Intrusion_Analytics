import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { EmptyState } from './States'
import { SearchInput } from './Controls'
import ExportMenu from './ExportMenu'

/**
 * Dense sortable table with optional text filter and CSV export.
 *
 * columns: [{ key, label, align: 'right', render(row), sortValue(row), csv(row), sortable=true, width }]
 */
export default function DataTable({
  columns,
  rows,
  rowKey,
  initialSort,
  filterable = false,
  filterPlaceholder,
  toolbar,
  exportName,
  maxHeight,
  onRowClick,
  selectedKey,
  emptyText = 'No rows match.',
  caption,
}) {
  const [sort, setSort] = useState(initialSort ?? { key: null, dir: 'desc' })
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((r) =>
      columns.some((c) => {
        const v = c.csv ? c.csv(r) : r[c.key]
        return String(Array.isArray(v) ? v.join(' ') : v ?? '').toLowerCase().includes(q)
      }),
    )
  }, [rows, columns, query])

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort.key)
    if (!col) return filtered
    const get = col.sortValue ?? ((r) => r[col.key])
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      const x = get(a)
      const y = get(b)
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir
      return String(x ?? '').localeCompare(String(y ?? ''), undefined, { numeric: true }) * dir
    })
  }, [filtered, columns, sort])

  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'desc' ? 'asc' : 'desc' } : { key, dir: 'desc' }))

  const showToolbar = filterable || toolbar || exportName

  return (
    <div>
      {showToolbar && (
        <div className="table-toolbar">
          {filterable && <SearchInput value={query} onChange={setQuery} placeholder={filterPlaceholder} />}
          {toolbar}
          <span className="count">
            {sorted.length === rows.length ? `${rows.length} rows` : `${sorted.length} of ${rows.length} rows`}
          </span>
          {exportName && <ExportMenu csv={{ rows: sorted, columns, name: exportName }} />}
        </div>
      )}
      <div className="table-scroll" style={maxHeight ? { maxHeight } : undefined}>
        <table className="table">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort.key === c.key
                const Icon = active ? (sort.dir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
                return (
                  <th
                    key={c.key}
                    scope="col"
                    className={c.align === 'right' ? 'num' : undefined}
                    style={c.width ? { width: c.width } : undefined}
                    aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    {c.sortable === false ? (
                      c.label
                    ) : (
                      <button type="button" className={`sort-btn ${active ? 'active' : ''}`} onClick={() => toggleSort(c.key)}>
                        {c.label}
                        <Icon size={12} className="sort-icon" aria-hidden="true" />
                      </button>
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r, i) => {
              const key = rowKey ? rowKey(r) : i
              const clickable = Boolean(onRowClick)
              return (
                <tr
                  key={key}
                  className={`${clickable ? 'clickable' : ''} ${selectedKey != null && key === selectedKey ? 'selected' : ''}`}
                  onClick={clickable ? () => onRowClick(r) : undefined}
                  onKeyDown={clickable ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onRowClick(r)) : undefined}
                  tabIndex={clickable ? 0 : undefined}
                  aria-selected={selectedKey != null ? key === selectedKey : undefined}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={c.align === 'right' ? 'num' : undefined}>
                      {c.render ? c.render(r) : r[c.key]}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
        {sorted.length === 0 && <EmptyState title={emptyText} />}
      </div>
    </div>
  )
}
