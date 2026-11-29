import { REPORT_TABS, VIEWS } from '../config/nav'
import { href } from '../lib/router'
import { useApp } from '../state/context'
import { fmtCompact } from '../lib/format'

export default function Sidebar({ route, onNavigate }) {
  const { summary } = useApp()
  const s = summary.data

  return (
    <aside className="sidebar" aria-label="Main navigation">
      <div className="sidebar-brand">
        <div className="brand-mark" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
            <path d="M6 18V10M12 18V5M18 18v-5" />
          </svg>
        </div>
        <div>
          <p className="brand-name">Intrusion Analytics</p>
          <p className="brand-sub">CIC-IDS-2017 warehouse</p>
        </div>
      </div>

      <nav className="sidebar-nav">
        <ul className="nav-list">
          {VIEWS.map((v) => {
            const Icon = v.icon
            const current = route.view === v.id
            return (
              <li key={v.id}>
                <a className="nav-link" href={href(v.id)} aria-current={current ? 'page' : undefined} onClick={onNavigate}>
                  <Icon size={16} aria-hidden="true" />
                  {v.label}
                </a>
                {v.id === 'reports' && current && (
                  <ul className="nav-sublist">
                    {REPORT_TABS.map((t) => (
                      <li key={t.id}>
                        <a
                          className="nav-sublink"
                          href={href('reports', t.id)}
                          aria-current={(route.sub ?? 'classification') === t.id ? 'true' : undefined}
                          onClick={onNavigate}
                        >
                          {t.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="sidebar-foot">
        {s?.total_records ? (
          <>
            <span className="mono">{fmtCompact(s.total_records)}</span> flows · <span className="mono">{s.class_count}</span> classes
          </>
        ) : (
          'No warehouse data loaded'
        )}
      </div>
    </aside>
  )
}
