import { BarCell, Select } from '../../components/Controls'
import DataTable from '../../components/DataTable'
import ZoomImage from '../../components/Lightbox'
import Panel from '../../components/Panel'
import { Async, EmptyState, Skeleton } from '../../components/States'
import { useResource } from '../../hooks/useResource'
import { getModel, getModelRules, imageUrl } from '../../lib/data'
import { fmtNumber, fmtPercent, fmtScore, scoreState } from '../../lib/format'
import { useApp } from '../../state/context'

const METRICS = [
  { key: 'accuracy', label: 'Accuracy', fmt: (v) => fmtPercent(v, 2) },
  { key: 'precision', label: 'Precision (weighted)', fmt: fmtScore },
  { key: 'recall', label: 'Recall (weighted)', fmt: fmtScore },
  { key: 'f1_score', label: 'F1 (weighted)', fmt: fmtScore },
  { key: 'macro_f1', label: 'F1 (macro)', fmt: fmtScore },
]

function Rules({ attack }) {
  const rules = useResource(attack ? `rules:${attack}` : null, () => getModelRules(attack))
  return (
    <Async result={rules} skeleton={<div className="panel-body"><Skeleton lines={10} /></div>}>
      {(list) =>
        list.length ? (
          <div>
            {list.map((r, i) => (
              <div className="rule" key={i}>
                <p className="rule-meta">
                  <span>Rule {i + 1}</span>
                  <span className="mono">{fmtNumber(r.samples)} flows · {fmtPercent(r.purity, 0)} pure</span>
                </p>
                <ol className="rule-lines">
                  {r.conditions.map((c, j) => (
                    <li key={c}><span className="op">{j === 0 ? 'IF' : 'AND'}</span><span>{c}</span></li>
                  ))}
                  <li><span className="op">THEN</span><span className="then">{attack}</span></li>
                </ol>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="No rules for this class">Re-run ml/classifiers.py to export rules.</EmptyState>
        )
      }
    </Async>
  )
}

export default function Classification() {
  const { attack, setAttack, classes } = useApp()
  const model = useResource('model', getModel)

  return (
    <Async result={model} skeleton={<Skeleton height={320} />}>
      {(m) => (
        <div className="stack">
          <div className="stat-strip">
            {METRICS.filter((x) => m.metrics?.[x.key] != null).map((x) => (
              <div className="stat" key={x.key}>
                <p className="stat-label">{x.label}</p>
                <p className="stat-value">{x.fmt(m.metrics[x.key])}</p>
              </div>
            ))}
            <div className="stat">
              <p className="stat-label">Tree depth · leaves</p>
              <p className="stat-value">{m.tree_depth ?? '—'} <span className="muted">·</span> {fmtNumber(m.leaves)}</p>
            </div>
          </div>

          <div className="grid cols-2 align-start">
            <Panel title="Per-class performance" subtitle="Select a row to see its rules" flush>
              <DataTable
                caption="Per-class performance"
                rows={m.per_class ?? []}
                rowKey={(r) => r.class}
                selectedKey={attack}
                onRowClick={(r) => r.class !== 'BENIGN' && setAttack(r.class)}
                initialSort={{ key: 'support', dir: 'desc' }}
                filterable
                filterPlaceholder="Filter classes…"
                exportName="per-class-metrics"
                maxHeight={520}
                columns={[
                  { key: 'class', label: 'Class' },
                  { key: 'precision', label: 'Precision', align: 'right', render: (r) => fmtScore(r.precision) },
                  { key: 'recall', label: 'Recall', align: 'right', render: (r) => fmtScore(r.recall) },
                  { key: 'f1_score', label: 'F1', width: 150, render: (r) => <BarCell value={r.f1_score} tone={scoreState(r.f1_score)} label={fmtScore(r.f1_score)} /> },
                  { key: 'support', label: 'Test flows', align: 'right', render: (r) => fmtNumber(r.support) },
                ]}
              />
            </Panel>

            <Panel
              title="Decision rules"
              subtitle="Strongest root-to-leaf paths; repeated tests merged into ranges"
              flush
              tools={<Select label="Attack type" hideLabel value={attack ?? ''} onChange={setAttack} options={classes} />}
            >
              <Rules attack={attack} />
            </Panel>
          </div>

          <Panel title="Tree structure" subtitle={`Top 4 of ${m.tree_depth ?? '?'} levels · trained on ${fmtNumber(m.train_size)} unique flows`}>
            <ZoomImage src={imageUrl('model_tree_visual.png')} alt="Decision tree, top four levels" />
          </Panel>
        </div>
      )}
    </Async>
  )
}
