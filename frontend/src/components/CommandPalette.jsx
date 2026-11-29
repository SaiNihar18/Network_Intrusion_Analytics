import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CornerDownLeft, FilterX, Moon, Search, ShieldAlert } from 'lucide-react'
import { REPORT_TABS, VIEWS } from '../config/nav'
import { navigate } from '../lib/router'
import { useApp } from '../state/context'

function buildCommands({ classes, setAttack, toggleTheme, resetFilters, resolvedTheme }) {
  return [
    ...VIEWS.map((v) => ({ id: `view-${v.id}`, group: 'Go to', label: v.label, hint: v.description, icon: v.icon, run: () => navigate(v.id) })),
    ...REPORT_TABS.map((t) => ({ id: `report-${t.id}`, group: 'Reports', label: `Reports › ${t.label}`, icon: ArrowRight, run: () => navigate('reports', t.id) })),
    ...classes.map((c) => ({
      id: `attack-${c}`,
      group: 'Attack types',
      label: c,
      hint: 'Open verification',
      icon: ShieldAlert,
      run: () => {
        setAttack(c)
        navigate('reports', 'verification')
      },
    })),
    { id: 'theme', group: 'Actions', label: `Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`, icon: Moon, run: toggleTheme },
    { id: 'reset', group: 'Actions', label: 'Reset date and attack filters', icon: FilterX, run: resetFilters },
  ]
}

function Palette({ onClose }) {
  const app = useApp()
  const { classes, setAttack, toggleTheme, resetFilters, resolvedTheme } = app
  const [state, setState] = useState({ query: '', index: 0 })
  const inputRef = useRef(null)
  const listRef = useRef(null)

  const commands = useMemo(
    () => buildCommands({ classes, setAttack, toggleTheme, resetFilters, resolvedTheme }),
    [classes, setAttack, toggleTheme, resetFilters, resolvedTheme],
  )
  const results = useMemo(() => {
    const q = state.query.trim().toLowerCase()
    if (!q) return commands
    return commands.filter((c) => `${c.label} ${c.group} ${c.hint ?? ''}`.toLowerCase().includes(q))
  }, [commands, state.query])

  const index = Math.min(state.index, Math.max(results.length - 1, 0))

  useEffect(() => {
    const previous = document.activeElement
    inputRef.current?.focus()
    return () => previous?.focus?.()
  }, [])

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [index])

  const run = (cmd) => {
    onClose()
    cmd?.run()
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setState((s) => ({ ...s, index: (index + 1) % Math.max(results.length, 1) }))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setState((s) => ({ ...s, index: (index - 1 + results.length) % Math.max(results.length, 1) }))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      run(results[index])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'Tab') {
      e.preventDefault()
    }
  }

  return (
    <div className="palette-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette">
        <div className="palette-input">
          <Search size={16} aria-hidden="true" />
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={results[index] ? `cmd-${results[index].id}` : undefined}
            aria-autocomplete="list"
            placeholder="Search views, reports, attack types…"
            value={state.query}
            onChange={(e) => setState({ query: e.target.value, index: 0 })}
            onKeyDown={onKeyDown}
          />
          <kbd>Esc</kbd>
        </div>
        <ul className="palette-list" id="palette-list" role="listbox" ref={listRef} aria-label="Results">
          {results.length === 0 && <li className="palette-empty">No results for “{state.query}”</li>}
          {results.map((c, i) => {
            const Icon = c.icon
            const header = i === 0 || results[i - 1].group !== c.group ? c.group : null
            return (
              <li key={c.id} role="presentation">
                {header && <div className="palette-group" role="presentation">{header}</div>}
                <div
                  id={`cmd-${c.id}`}
                  role="option"
                  aria-selected={i === index}
                  className="palette-item"
                  onMouseMove={() => i !== index && setState((s) => ({ ...s, index: i }))}
                  onClick={() => run(c)}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{c.label}</span>
                  {c.hint && <span className="hint">{c.hint}</span>}
                </div>
              </li>
            )
          })}
        </ul>
        <div className="palette-foot" aria-hidden="true">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd><CornerDownLeft size={10} /></kbd> open</span>
          <span><kbd>Esc</kbd> close</span>
        </div>
      </div>
    </div>
  )
}

export default function CommandPalette() {
  const { paletteOpen, setPaletteOpen } = useApp()

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [setPaletteOpen])

  return paletteOpen ? <Palette onClose={() => setPaletteOpen(false)} /> : null
}
