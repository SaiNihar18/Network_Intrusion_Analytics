import { Check, Circle } from 'lucide-react'
import { Tag } from '../components/Controls'
import CodeBlock from '../components/CodeBlock'
import Panel, { PageHead } from '../components/Panel'
import { Async, Skeleton } from '../components/States'
import { useResource } from '../hooks/useResource'
import { getPipeline } from '../lib/data'
import { fmtBytes, fmtDateTime, fmtRelative } from '../lib/format'

const STATUS = {
  complete: { tone: 'positive', label: 'Complete' },
  partial: { tone: 'warning', label: 'Partial' },
  missing: { tone: undefined, label: 'Not run' },
}

const TRANSFORMS = [
  'Normalise column names and repair mis-encoded attack labels',
  'Drop rows with missing or infinite measures',
  'Derive avg_packet_size (bytes ÷ packets) and direction_ratio',
  'Build dim_time (synthetic timeline) and dim_attack',
  'Bulk-load fact_traffic and check row count against the source',
  'Index foreign keys and ANALYZE for OLAP queries',
]

function Stage({ stage, index }) {
  const status = STATUS[stage.status]
  return (
    <li className={`run ${stage.status}`}>
      <span className="run-step" aria-hidden="true">{stage.status === 'complete' ? <Check size={13} /> : index + 1}</span>
      <div>
        <p className="run-name">
          {stage.name} <Tag>{stage.kind}</Tag>
        </p>
        <p className="muted small">{stage.description}</p>
        <p className="small" style={{ marginTop: 4 }}><code>{stage.script}</code></p>
      </div>
      <div className="run-files">
        <ul aria-label="Outputs">
          {stage.outputs.map((o) => (
            <li key={o.name} className={o.exists ? '' : 'muted'}>
              <span>{o.name}</span>
              <span className="muted">{o.exists ? fmtBytes(o.bytes) : 'missing'}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="run-meta">
        <Tag tone={status.tone}>{status.label}</Tag>
        <p style={{ marginTop: 6 }} title={stage.last_run ? fmtDateTime(stage.last_run) : undefined}>
          {stage.last_run ? fmtRelative(stage.last_run) : '—'}
        </p>
      </div>
    </li>
  )
}

export default function Pipelines() {
  const pipeline = useResource('pipeline', getPipeline)
  const stages = pipeline.data ?? []
  const complete = stages.filter((s) => s.status === 'complete').length
  const lastRun = stages.map((s) => s.last_run).filter(Boolean).sort().at(-1)
  const outputs = stages.flatMap((s) => s.outputs)
  const totalBytes = outputs.reduce((sum, o) => sum + (o.bytes ?? 0), 0)

  return (
    <>
      <PageHead title="ETL Pipelines" description="The eight batch stages that build the warehouse, run every analysis and publish the data this site reads, in run order." />

      <div className="stat-strip" style={{ marginBottom: 'var(--gap)' }}>
        <div className="stat">
          <p className="stat-label">Stages complete</p>
          <p className="stat-value">{pipeline.loading ? '…' : `${complete}/${stages.length}`}</p>
        </div>
        <div className="stat">
          <p className="stat-label">Last run</p>
          <p className="stat-value">{lastRun ? fmtDateTime(lastRun) : '—'}</p>
        </div>
        <div className="stat">
          <p className="stat-label">Output files</p>
          <p className="stat-value">{pipeline.loading ? '…' : `${outputs.filter((o) => o.exists).length}/${outputs.length}`}</p>
        </div>
        <div className="stat">
          <p className="stat-label">Output size</p>
          <p className="stat-value">{fmtBytes(totalBytes)}</p>
        </div>
      </div>

      <div className="grid cols-3-1 align-start">
        <Panel title="Stages" subtitle="Outputs are written to outputs/" flush>
          <Async result={pipeline} skeleton={<div className="panel-body"><Skeleton lines={10} /></div>}>
            {(rows) => (
              <ol className="runs">
                {rows.map((s, i) => <Stage key={s.id} stage={s} index={i} />)}
              </ol>
            )}
          </Async>
        </Panel>

        <div className="stack">
          <Panel title="Run the pipeline">
            <p className="text-2 small" style={{ marginBottom: 10 }}>
              From the project folder. Uses <code>.venv</code> automatically.
            </p>
            <CodeBlock code={'powershell -ExecutionPolicy Bypass -File scripts\\run_pipeline.ps1'} label="Run command" />
            <p className="note" style={{ marginTop: 10 }}>Step 1 reloads 2.8M rows and takes the longest. Step 8 refreshes this website's data; commit it and redeploy.</p>
          </Panel>
          <Panel title="Stage 1 transforms">
            <ul className="checklist">
              {TRANSFORMS.map((t) => (
                <li key={t}>
                  <Circle size={8} aria-hidden="true" />
                  <span className="small">{t}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  )
}
