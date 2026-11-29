import { Check, Minus } from 'lucide-react'
import { SearchInput, Tag } from '../../components/Controls'
import Panel from '../../components/Panel'
import { Async, Skeleton } from '../../components/States'
import { useResource } from '../../hooks/useResource'
import { getVerification, getVerificationList } from '../../lib/data'
import { fmtNumber, fmtScore } from '../../lib/format'
import { useApp } from '../../state/context'
import { useState } from 'react'

const VERDICT_TONE = { Verified: 'positive', 'Partially verified': 'warning', 'Weak evidence': 'negative' }
const VERDICT_DOT = { Verified: 'dot-positive', 'Partially verified': 'dot-warning', 'Weak evidence': 'dot-negative' }

function Evidence({ ok, title, children }) {
  return (
    <li>
      <span className={`evidence-mark ${ok ? 'ok' : ''}`} aria-label={ok ? 'Supports' : 'No evidence'}>
        {ok ? <Check size={13} /> : <Minus size={13} />}
      </span>
      <div>
        <h4>{title}</h4>
        {children}
      </div>
    </li>
  )
}

function Detail({ attack }) {
  const v = useResource(attack ? `verify:${attack}` : null, () => getVerification(attack))
  return (
    <Panel
      title={attack ?? 'Select an attack'}
      subtitle="Three independent views of the same attack class"
      flush
      tools={v.data && <Tag tone={VERDICT_TONE[v.data.verdict]}>{v.data.verdict}</Tag>}
    >
      <Async result={v} skeleton={<div className="panel-body"><Skeleton lines={9} /></div>}>
        {(d) => (
          <>
            <ol className="evidence">
              <Evidence ok title="1 · Statistical view">
                <p>{d.statistical.summary}</p>
                <p className="small muted mono" style={{ marginTop: 6 }}>
                  {fmtNumber(d.statistical.flows)} flows · {fmtNumber(d.statistical.packets_per_sec)} pkt/s · {fmtNumber(d.statistical.packet_size)} B/pkt
                  {d.baseline && ` (benign: ${fmtNumber(d.baseline.packets_per_sec)} pkt/s · ${fmtNumber(d.baseline.packet_size)} B/pkt)`}
                </p>
              </Evidence>
              <Evidence ok={d.mining.found} title="2 · Pattern-mining view">
                <p>{d.mining.summary}</p>
              </Evidence>
              <Evidence ok={d.classifier.found} title="3 · Classifier view">
                <p className="mono small">{d.classifier.summary}</p>
              </Evidence>
            </ol>
            <div className="verdict">
              <span className={`dot ${VERDICT_DOT[d.verdict]}`} aria-hidden="true" />
              <span>{d.conclusion}</span>
            </div>
          </>
        )}
      </Async>
    </Panel>
  )
}

export default function Verification() {
  const { attack, setAttack } = useApp()
  const list = useResource('verification', getVerificationList)
  const [query, setQuery] = useState('')

  return (
    <div className="grid cols-rail">
      <Panel title="Attack types" flush>
        <div className="table-toolbar"><SearchInput value={query} onChange={setQuery} placeholder="Filter…" label="Filter attack types" /></div>
        <Async result={list} skeleton={<div className="panel-body"><Skeleton lines={8} /></div>}>
          {(rows) => (
            <ul className="rail verdict-list">
              {rows
                .filter((r) => r.attack.toLowerCase().includes(query.trim().toLowerCase()))
                .map((r) => (
                  <li key={r.attack}>
                    <button type="button" className="rail-item" aria-current={r.attack === attack ? 'true' : undefined} onClick={() => setAttack(r.attack)}>
                      <span className={`dot ${VERDICT_DOT[r.verdict]}`} aria-hidden="true" />
                      <span className="rail-title">{r.attack}</span>
                      <span className="num small muted" title="F1 score">{fmtScore(r.f1_score)}</span>
                      <span className="sr-only">{r.verdict}</span>
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </Async>
      </Panel>
      <Detail attack={attack} />
    </div>
  )
}
