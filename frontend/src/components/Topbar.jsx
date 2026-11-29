import { ChevronRight, Menu, Moon, Search, Sun } from 'lucide-react'
import { REPORT_TABS, viewById } from '../config/nav'
import { fmtDateTime } from '../lib/format'
import { useApp } from '../state/context'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

export default function Topbar({ route, onMenu }) {
  const { manifest, resolvedTheme, toggleTheme, setPaletteOpen } = useApp()
  const view = viewById[route.view] ?? viewById.overview
  const tab = route.view === 'reports' ? REPORT_TABS.find((t) => t.id === (route.sub ?? 'classification')) : null

  const generated = manifest.data?.generated_at
  const dbLabel = manifest.loading ? 'Loading…' : manifest.error ? 'No data' : `Snapshot · ${fmtDateTime(generated)}`
  const dbTone = manifest.error ? 'dot-negative' : manifest.data ? 'dot-positive' : ''

  return (
    <header className="topbar">
      <button type="button" className="btn btn-ghost btn-icon menu-btn" onClick={onMenu} aria-label="Open navigation">
        <Menu size={18} />
      </button>
      <nav className="crumbs" aria-label="Breadcrumb">
        <strong>{view.label}</strong>
        {tab && (
          <>
            <ChevronRight size={14} aria-hidden="true" />
            <strong>{tab.label}</strong>
          </>
        )}
      </nav>
      <div className="topbar-spacer" />
      <button type="button" className="search-trigger" onClick={() => setPaletteOpen(true)} aria-label="Search and commands" aria-keyshortcuts="Control+K Meta+K">
        <Search size={14} aria-hidden="true" />
        <span>Search…</span>
        <kbd>{isMac ? '⌘' : 'Ctrl'}</kbd>
        <kbd>K</kbd>
      </button>
      <span className="status" title="Data exported by the pipeline. Re-run it to refresh.">


        <span className={`dot ${dbTone}`} aria-hidden="true" />
        <span className="status-label">{dbLabel}</span>
      </span>
      <button
        type="button"
        className="btn btn-ghost btn-icon"
        onClick={toggleTheme}
        aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
      >
        {resolvedTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
      </button>
    </header>
  )
}
