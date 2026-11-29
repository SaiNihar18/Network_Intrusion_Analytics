import { FilterX } from 'lucide-react'
import { useApp } from '../state/context'
import { Select } from './Controls'

const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Date range + attack filter shared by Overview and Queries. */
export default function FilterBar({ attackLabel = 'Attack type' }) {
  const { filters, setFilters, resetFilters, hasFilters, classes, summary } = useApp()
  const min = summary.data?.timeline_start?.slice(0, 10) ?? ''
  const max = summary.data?.timeline_end?.slice(0, 10) ?? ''

  const presets = min && max
    ? [
        { value: 'all', label: 'All data', from: '', to: '' },
        { value: 'first7', label: 'First 7 days', from: min, to: addDays(min, 6) },
        { value: 'last7', label: 'Last 7 days', from: addDays(max, -6), to: max },
        { value: 'day1', label: 'First day', from: min, to: min },
      ]
    : [{ value: 'all', label: 'All data', from: '', to: '' }]
  const current = presets.find((p) => p.from === filters.from && p.to === filters.to)?.value ?? 'custom'

  const applyPreset = (value) => {
    const p = presets.find((x) => x.value === value)
    if (p) setFilters({ from: p.from, to: p.to })
  }

  return (
    <div className="filterbar" role="search" aria-label="Filters">
      <Select
        label="Period"
        value={current}
        onChange={applyPreset}
        options={[...presets, ...(current === 'custom' ? [{ value: 'custom', label: 'Custom range' }] : [])]}
      />
      <div className="field">
        <span className="field-label" id="range-label">Date range</span>
        <div className="date-range" role="group" aria-labelledby="range-label">
          <input
            className="input"
            type="date"
            aria-label="From date"
            value={filters.from || min}
            min={min || undefined}
            max={filters.to || max || undefined}
            onChange={(e) => setFilters({ from: e.target.value === min ? '' : e.target.value })}
          />
          <span aria-hidden="true">–</span>
          <input
            className="input"
            type="date"
            aria-label="To date"
            value={filters.to || max}
            min={filters.from || min || undefined}
            max={max || undefined}
            onChange={(e) => setFilters({ to: e.target.value === max ? '' : e.target.value })}
          />
        </div>
      </div>
      <Select
        label={attackLabel}
        value={filters.attack}
        onChange={(attack) => setFilters({ attack })}
        options={[{ value: '', label: 'All attacks' }, ...classes]}
      />
      {hasFilters && (
        <button type="button" className="btn btn-ghost" onClick={resetFilters}>
          <FilterX size={14} aria-hidden="true" /> Reset
        </button>
      )}
      <p className="filter-note">
        Synthetic timeline · one flow per second from 3 Jul 2017
      </p>
    </div>
  )
}
