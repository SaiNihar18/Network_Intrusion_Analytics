import { useEffect, useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import CommandPalette from './components/CommandPalette'
import ErrorBoundary from './components/ErrorBoundary'
import Sidebar from './components/Sidebar'
import Topbar from './components/Topbar'
import { viewById } from './config/nav'
import { useRoute } from './lib/router'
import { useApp } from './state/context'
import DataSources from './views/DataSources'
import Overview from './views/Overview'
import Pipelines from './views/Pipelines'
import Queries from './views/Queries'
import Reports from './views/Reports'
import Settings from './views/Settings'

const VIEW_COMPONENTS = {
  overview: Overview,
  sources: DataSources,
  pipelines: Pipelines,
  queries: Queries,
  reports: Reports,
  settings: Settings,
}

export default function App() {
  const route = useRoute()
  const { manifest } = useApp()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const View = VIEW_COMPONENTS[route.view] ?? Overview
  const title = (viewById[route.view] ?? viewById.overview).label

  useEffect(() => {
    document.title = `${title} · Intrusion Analytics`
  }, [title])

  useEffect(() => {
    if (!drawerOpen) return undefined
    const onKey = (e) => e.key === 'Escape' && setDrawerOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  return (
    <div className={`shell ${drawerOpen ? 'drawer-open' : ''}`}>
      <a href="#main" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>
        Skip to content
      </a>
      <Sidebar route={route} onNavigate={() => setDrawerOpen(false)} />
      <div className="drawer-overlay" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
      <div className="main">
        <Topbar route={route} onMenu={() => setDrawerOpen(true)} />
        <main id="main" tabIndex={-1} className="content" key={`${route.view}/${route.sub ?? ''}`}>
          {manifest.error && (
            <div className="banner" role="alert">
              <TriangleAlert size={16} aria-hidden="true" />
              <span>
                Dashboard data wasn’t found. Run the pipeline; its last stage writes <code>frontend/public/data/</code>.
              </span>
            </div>
          )}
          <ErrorBoundary>
            <View sub={route.sub} />
          </ErrorBoundary>
        </main>
      </div>
      <CommandPalette />
    </div>
  )
}
