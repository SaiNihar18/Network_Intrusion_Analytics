import { RefreshCw } from 'lucide-react'
import { Segmented, Select } from '../components/Controls'
import { PageHead } from '../components/Panel'
import { clearCache } from '../lib/data'
import { fmtDateTime, fmtNumber, fmtRelative } from '../lib/format'
import { useApp } from '../state/context'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const MOD = isMac ? '⌘' : 'Ctrl'

function Setting({ name, description, children }) {
  return (
    <div className="setting">
      <div className="setting-text">
        <p className="setting-name">{name}</p>
        {description && <p className="setting-desc">{description}</p>}
      </div>
      {children}
    </div>
  )
}

export default function Settings() {
  const { settings, updateSettings, classes, manifest } = useApp()
  const m = manifest.data

  const reloadData = () => {
    clearCache()
    window.location.reload()
  }

  return (
    <>
      <PageHead title="Settings" description="Saved in this browser only." />
      <div className="settings">
        <section className="setting-group" aria-labelledby="s-appearance">
          <h2 id="s-appearance">Appearance</h2>
          <Setting name="Theme" description="System follows your operating system setting.">
            <Segmented
              label="Theme"
              value={settings.theme}
              onChange={(theme) => updateSettings({ theme })}
              options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}
            />
          </Setting>
          <Setting name="Table density" description="Compact fits more rows on screen.">
            <Segmented
              label="Table density"
              value={settings.density}
              onChange={(density) => updateSettings({ density })}
              options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]}
            />
          </Setting>
        </section>

        <section className="setting-group" aria-labelledby="s-defaults">
          <h2 id="s-defaults">Defaults</h2>
          <Setting name="Default attack type" description="Selected first in Classification and Verification reports.">
            <Select
              label="Default attack type"
              hideLabel
              value={settings.defaultAttack}
              onChange={(defaultAttack) => updateSettings({ defaultAttack })}
              options={classes.length ? classes : [settings.defaultAttack]}
            />
          </Setting>
        </section>

        <section className="setting-group" aria-labelledby="s-data">
          <h2 id="s-data">Data</h2>
          <Setting
            name="Snapshot"
            description="The site reads a static export of the warehouse. Re-run the pipeline to refresh it, then redeploy."
          >
            <span className="status">
              <span className={`dot ${m ? 'dot-positive' : 'dot-negative'}`} aria-hidden="true" />
              {m ? `${fmtDateTime(m.generated_at)} (${fmtRelative(m.generated_at)})` : manifest.loading ? 'Loading…' : 'Not found'}
            </span>
          </Setting>
          <Setting name="Contents" description="Flows aggregated into the OLAP cube that the queries run on.">
            <span className="mono small">
              {m ? `${fmtNumber(m.summary.total_records)} flows · ${m.summary.class_count} classes` : '—'}
            </span>
          </Setting>
          <Setting name="Reload data" description="Fetch the data files again, e.g. after exporting a new snapshot locally.">
            <button type="button" className="btn btn-sm" onClick={reloadData}>
              <RefreshCw size={13} aria-hidden="true" /> Reload
            </button>
          </Setting>
        </section>

        <section className="setting-group" aria-labelledby="s-keys">
          <h2 id="s-keys">Keyboard shortcuts</h2>
          <dl className="shortcuts">
            <dt><kbd>{MOD}</kbd><kbd>K</kbd></dt><dd>Open search and commands</dd>
            <dt><kbd>↑</kbd><kbd>↓</kbd><kbd>Enter</kbd></dt><dd>Move and select in the command palette</dd>
            <dt><kbd>←</kbd><kbd>→</kbd></dt><dd>Switch report tabs</dd>
            <dt><kbd>Esc</kbd></dt><dd>Close dialogs, menus and the navigation drawer</dd>
          </dl>
        </section>
      </div>
    </>
  )
}
