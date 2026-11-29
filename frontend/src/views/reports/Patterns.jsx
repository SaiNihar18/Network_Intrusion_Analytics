import { useMemo, useState } from 'react'
import { BarCell, Select } from '../../components/Controls'
import DataTable from '../../components/DataTable'
import Panel from '../../components/Panel'
import { Async, Skeleton } from '../../components/States'
import { useResource } from '../../hooks/useResource'
import { getRules } from '../../lib/data'
import { fmtDecimal, fmtPercent, splitItem } from '../../lib/format'

function Items({ items }) {
  return (
    <div className="items">
      {items.map((it) => {
        const { key, value } = splitItem(it)
        return (
          <span className="item" key={it}>
            <span className="item-key">{key}</span>
            {value && <span className="item-value">{value}</span>}
          </span>
        )
      })}
    </div>
  )
}

function RulesTable({ rules }) {
  const [target, setTarget] = useState('')
  const targets = useMemo(() => [...new Set(rules.map((r) => r.consequent))].sort(), [rules])
  const rows = target ? rules.filter((r) => r.consequent === target) : rules
  const maxLift = Math.max(...rules.map((r) => r.lift), 1)

  return (
    <DataTable
      caption="Association rules"
      rows={rows}
      rowKey={(r) => `${r.consequent}|${r.antecedents.join('&')}`}
      initialSort={{ key: 'lift', dir: 'desc' }}
      filterable
      filterPlaceholder="Filter by item, e.g. Speed=High"
      exportName="association-rules"
      maxHeight={620}
      toolbar={
        <Select label="Predicted attack" hideLabel value={target} onChange={setTarget} options={[{ value: '', label: 'All attacks' }, ...targets]} />
      }
      columns={[
        { key: 'antecedents', label: 'If the flow has', sortValue: (r) => r.antecedents.length, csv: (r) => r.antecedents.join(' & '), render: (r) => <Items items={r.antecedents} /> },
        { key: 'consequent', label: 'Then', render: (r) => <span className="negative" style={{ fontWeight: 500 }}>{r.consequent}</span> },
        { key: 'confidence', label: 'Confidence', width: 160, render: (r) => <BarCell value={r.confidence} label={fmtPercent(r.confidence, 0)} /> },
        { key: 'lift', label: 'Lift', align: 'right', render: (r) => <span title={`${(r.lift / maxLift * 100).toFixed(0)}% of max lift`}>{fmtDecimal(r.lift, 2)}×</span> },
        { key: 'support', label: 'Support', align: 'right', render: (r) => fmtPercent(r.support, 2) },
      ]}
    />
  )
}

export default function Patterns() {
  const rules = useResource('rules', getRules)
  return (
    <Panel
      title="Association rules"
      subtitle="Quantile-binned measures · min support 1% · min confidence 50% · lift > 1"
      flush
      foot="Lift: how many times more likely the attack is when the conditions hold, compared with its base rate among attack flows."
    >
      <Async result={rules} skeleton={<div className="panel-body"><Skeleton lines={12} /></div>}>
        {(data) => <RulesTable rules={data} />}
      </Async>
    </Panel>
  )
}
