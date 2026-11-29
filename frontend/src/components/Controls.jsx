import { useId } from 'react'
import { ChevronDown, Search } from 'lucide-react'

export function Select({ label, value, onChange, options, hideLabel = false, className = '' }) {
  const id = useId()
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'field-label'}>{label}</label>
      <div className="select">
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => {
            const opt = typeof o === 'string' ? { value: o, label: o } : o
            return <option key={opt.value} value={opt.value}>{opt.label}</option>
          })}
        </select>
        <ChevronDown size={14} aria-hidden="true" />
      </div>
    </div>
  )
}

export function Segmented({ label, value, onChange, options }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Filter…', label = 'Filter rows' }) {
  return (
    <label className="input-search">
      <span className="sr-only">{label}</span>
      <Search size={14} aria-hidden="true" />
      <input className="input" type="search" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export function Tabs({ tabs, value, onChange, label }) {
  const onKeyDown = (e) => {
    const i = tabs.findIndex((t) => t.id === value)
    let next = null
    if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length]
    if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length]
    if (next) {
      e.preventDefault()
      onChange(next.id)
      requestAnimationFrame(() => document.getElementById(`tab-${next.id}`)?.focus())
    }
  }
  return (
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map((t) => (
        <button
          key={t.id}
          id={`tab-${t.id}`}
          type="button"
          role="tab"
          className="tab"
          aria-selected={value === t.id}
          tabIndex={value === t.id ? 0 : -1}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function Tag({ tone, children }) {
  return <span className={`tag ${tone ? `tag-${tone}` : ''}`}>{children}</span>
}

export function BarCell({ value, max = 1, tone = 'accent', label }) {
  const pct = max ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  return (
    <div className="bar-cell">
      <div className="bar-track"><div className={`bar-fill ${tone === 'accent' ? '' : tone}`} style={{ width: `${pct}%` }} /></div>
      <span className="num">{label}</span>
    </div>
  )
}
