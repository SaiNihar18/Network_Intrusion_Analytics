import { useMemo } from 'react'
import { Database, FileText } from 'lucide-react'
import { BarCell, Tag } from '../components/Controls'
import DataTable from '../components/DataTable'
import Panel, { PageHead } from '../components/Panel'
import { Async, Skeleton } from '../components/States'
import { useResource } from '../hooks/useResource'
import { getWarehouse } from '../lib/data'
import { fmtBytes, fmtNumber, fmtPercent } from '../lib/format'
import { useApp } from '../state/context'

const SCHEMA = {
  time: { name: 'dim_time', kind: 'dimension', cols: [['time_id', 'PK'], ['time_value'], ['hour'], ['day'], ['month'], ['year'], ['is_weekend']] },
  fact: {
    name: 'fact_traffic',
    kind: 'fact',
    cols: [
      ['fact_id', 'PK'], ['time_id', 'FK'], ['attack_id', 'FK'], ['flow_duration'], ['total_fwd_packets'],
      ['total_backward_packets'], ['flow_bytes_per_sec'], ['flow_packets_per_sec'], ['avg_packet_size'], ['direction_ratio'],
    ],
  },
  attack: { name: 'dim_attack', kind: 'dimension', cols: [['attack_id', 'PK'], ['attack_name']] },
}

const ROLES = { fact_traffic: 'Fact', dim_time: 'Dimension', dim_attack: 'Dimension' }

function SchemaTable({ table }) {
  return (
    <div className={`schema-table ${table.kind === 'fact' ? 'fact' : ''}`}>
      <header>
        <strong>{table.name}</strong>
        <span className="muted small">{table.kind}</span>
      </header>
      <ul>
        {table.cols.map(([c, k]) => (
          <li key={c}>
            {c}
            {k && <em>{k}</em>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Sources({ summary, warehouse }) {
  const s = summary.data ?? {}
  const w = warehouse.data
  return (
    <div className="stack">
      <Panel title="Flow export" subtitle="Source dataset">
        <div className="source-head">
          <span className="source-icon"><FileText size={16} aria-hidden="true" /></span>
          <div>
            <p className="run-name">CIC-IDS-2017</p>
            <p className="muted small">Canadian Institute for Cybersecurity</p>
          </div>
        </div>
        <dl className="deflist">
          <dt>Format</dt><dd>CSV, all capture days merged</dd>
          <dt>Location</dt><dd><code>data/master_dataset.csv</code></dd>
          <dt>Records</dt><dd className="mono">{fmtNumber(s.total_records)}</dd>
          <dt>Columns used</dt><dd className="mono">9</dd>
          <dt>Classes</dt><dd className="mono">{s.class_count ?? '—'}</dd>
        </dl>
      </Panel>

      <Panel title="Warehouse" subtitle="PostgreSQL star schema">
        <div className="source-head">
          <span className="source-icon"><Database size={16} aria-hidden="true" /></span>
          <div>
            <p className="run-name">{w?.database ?? 'PostgreSQL'}</p>
            <p className="muted small">{w?.engine ?? 'PostgreSQL'} · stats as of last export</p>
          </div>
        </div>
        <dl className="deflist">
          <dt>Schema</dt><dd>Star: 1 fact, 2 dimensions</dd>
          <dt>Size on disk</dt><dd className="mono">{fmtBytes(w?.database_bytes)}</dd>
          <dt>Fact rows</dt><dd className="mono">{fmtNumber(w?.tables?.find((t) => t.name === 'fact_traffic')?.rows)}</dd>
          <dt>Timeline</dt><dd>Synthetic, one flow per second</dd>
          <dt>Website copy</dt><dd>OLAP cube in <code>public/data/cube.json</code></dd>
        </dl>
      </Panel>
    </div>
  )
}

export default function DataSources() {
  const { summary } = useApp()
  const warehouse = useResource('warehouse', getWarehouse)

  const classRows = useMemo(() => {
    const counts = summary.data?.class_counts ?? {}
    const total = Object.values(counts).reduce((a, b) => a + b, 0)
    return Object.entries(counts).map(([name, flows]) => ({
      name,
      type: name === 'BENIGN' ? 'Benign' : 'Attack',
      flows,
      share: total ? flows / total : 0,
    }))
  }, [summary.data])
  const maxShare = Math.max(...classRows.filter((r) => r.type === 'Attack').map((r) => r.share), 0.0001)

  return (
    <>
      <PageHead title="Data Sources" description="Where the data comes from and how it is modelled in the warehouse." />
      <div className="grid cols-1-2" style={{ marginBottom: 'var(--gap)' }}>
        <Sources summary={summary} warehouse={warehouse} />
        <div className="stack">
          <Panel title="Star schema" subtitle="Fact table keyed to two dimensions">
            <div className="schema">
              <SchemaTable table={SCHEMA.time} />
              <div className="schema-link"><span>time_id</span></div>
              <SchemaTable table={SCHEMA.fact} />
              <div className="schema-link"><span>attack_id</span></div>
              <SchemaTable table={SCHEMA.attack} />
            </div>
          </Panel>
          <Panel title="Warehouse tables" flush>
            <Async result={warehouse} skeleton={<div className="panel-body"><Skeleton lines={3} /></div>}>
              {(w) => (
                <DataTable
                  caption="Warehouse tables"
                  rowKey={(r) => r.name}
                  rows={w.tables}
                  emptyText="No tables yet. Run the ETL."
                  columns={[
                    { key: 'name', label: 'Table', render: (r) => <code>{r.name}</code> },
                    { key: 'role', label: 'Role', sortValue: (r) => ROLES[r.name] ?? '', csv: (r) => ROLES[r.name] ?? '', render: (r) => ROLES[r.name] ?? '—' },
                    { key: 'rows', label: 'Rows', align: 'right', render: (r) => fmtNumber(r.rows) },
                    { key: 'bytes', label: 'Size', align: 'right', render: (r) => fmtBytes(r.bytes) },
                  ]}
                />
              )}
            </Async>
          </Panel>
        </div>
      </div>

      <Panel title="Class distribution" subtitle="Flows per label after cleaning" flush>
        {summary.loading ? (
          <div className="panel-body"><Skeleton lines={8} /></div>
        ) : (
          <DataTable
            caption="Class distribution"
            rowKey={(r) => r.name}
            rows={classRows}
            filterable
            filterPlaceholder="Filter classes…"
            exportName="class-distribution"
            initialSort={{ key: 'flows', dir: 'desc' }}
            maxHeight={520}
            columns={[
              { key: 'name', label: 'Class' },
              { key: 'type', label: 'Type', render: (r) => <Tag tone={r.type === 'Attack' ? 'negative' : undefined}>{r.type}</Tag> },
              { key: 'flows', label: 'Flows', align: 'right', render: (r) => fmtNumber(r.flows) },
              {
                key: 'share',
                label: 'Share',
                width: 260,
                csv: (r) => r.share.toFixed(6),
                render: (r) => (
                  <BarCell value={r.type === 'Benign' ? maxShare : r.share} max={maxShare} tone={r.type === 'Benign' ? 'neutral' : 'accent'}
                    label={fmtPercent(r.share, r.share < 0.001 ? 3 : 1)} />
                ),
              },
            ]}
          />
        )}
      </Panel>
    </>
  )
}
