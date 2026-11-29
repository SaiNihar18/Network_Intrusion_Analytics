import { useMemo, useRef } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartTooltip, { EndLabel } from '../components/ChartTooltip'
import ExportMenu from '../components/ExportMenu'
import FilterBar from '../components/FilterBar'
import { KpiTile } from '../components/Kpi'
import Panel, { PageHead } from '../components/Panel'
import { Async, Skeleton } from '../components/States'
import { useResource } from '../hooks/useResource'
import { getModel, getPipeline, runQuery } from '../lib/data'
import { axisProps, COLORS } from '../lib/chart'
import { fmtCompact, fmtDay, fmtHour, fmtNumber, fmtPercent, fmtRelative, fmtScore, scoreState } from '../lib/format'
import { href } from '../lib/router'
import { useApp } from '../state/context'

function Kpis({ daily, model, attackName }) {
  const rows = daily.data?.rows ?? []
  const total = rows.reduce((s, r) => s + r.total_traffic, 0)
  const attacks = rows.reduce((s, r) => s + r.attack_count, 0)
  const m = model.data?.metrics
  const weakest = model.data?.per_class?.reduce((w, r) => (!w || r.f1_score < w.f1_score ? r : w), null)
  const loading = daily.loading

  return (
    <div className="kpis" aria-busy={loading}>
      <KpiTile
        label="Flows"
        value={loading ? '…' : fmtCompact(total)}
        meta={rows.length ? `${rows.length} days · ${fmtDay(rows[0].date)} – ${fmtDay(rows.at(-1).date)}` : null}
        spark={rows.map((r) => r.total_traffic)}
        sparkColor={COLORS.neutral}
      />
      <KpiTile
        label={attackName ? `${attackName} flows` : 'Attack flows'}
        value={loading ? '…' : fmtCompact(attacks)}
        meta="per day"
        spark={rows.map((r) => r.attack_count)}
      />
      <KpiTile
        label="Attack share"
        value={loading ? '…' : total ? fmtPercent(attacks / total) : '—'}
        meta="of all flows in period"
        spark={rows.map((r) => (r.total_traffic ? r.attack_count / r.total_traffic : 0))}
      />
      <KpiTile label="Model accuracy" value={fmtPercent(m?.accuracy, 2)} meta={m?.f1_score != null ? `weighted F1 ${fmtScore(m.f1_score)}` : 'held-out test set'} />
      <KpiTile
        label="Macro F1"
        value={fmtScore(m?.macro_f1)}
        meta={weakest ? `weakest: ${weakest.class} (${fmtScore(weakest.f1_score)})` : 'every class weighted equally'}
      />
    </div>
  )
}

function TrafficTrend({ daily }) {
  const ref = useRef(null)
  return (
    <Panel
      title="Traffic over time"
      subtitle="Daily flows and attack flows"
      bodyRef={ref}
      tools={
        <ExportMenu
          csv={{ rows: daily.data?.rows ?? [], columns: [{ key: 'date' }, { key: 'weekday' }, { key: 'total_traffic' }, { key: 'attack_count' }], name: 'traffic-by-day' }}
          svg={{ ref, name: 'traffic-over-time' }}
        />
      }
    >
      <Async result={daily} skeleton={<Skeleton height={340} />}>
        {({ rows }) => {
          const last = rows.length - 1
          return (
            <ResponsiveContainer width="100%" height={340}>
              <LineChart data={rows} margin={{ top: 8, right: 84, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={COLORS.grid} vertical={false} />
                <XAxis dataKey="date" tickFormatter={fmtDay} minTickGap={24} {...axisProps} />
                <YAxis tickFormatter={fmtCompact} width={44} {...axisProps} />
                <Tooltip content={<ChartTooltip labelFormatter={fmtDay} />} cursor={{ stroke: 'var(--border-strong)' }} />
                <Line isAnimationActive={false} type="monotone" dataKey="total_traffic" name="All flows" stroke={COLORS.neutral} strokeWidth={1.5} dot={false}
                  label={<EndLabel lastIndex={last} text="All flows" color="var(--muted)" />} />
                <Line isAnimationActive={false} type="monotone" dataKey="attack_count" name="Attack flows" stroke={COLORS.primary} strokeWidth={2} dot={false}
                  label={<EndLabel lastIndex={last} text="Attacks" color="var(--chart-primary)" />} />
              </LineChart>
            </ResponsiveContainer>
          )
        }}
      </Async>
    </Panel>
  )
}

function AttackTypes({ threats }) {
  const rows = threats.data?.rows ?? []
  const max = rows[0]?.count ?? 1
  const total = rows.reduce((s, r) => s + r.count, 0)
  return (
    <Panel
      title="Attack types"
      subtitle="Flows by class in period"
      flush
      tools={<ExportMenu csv={{ rows, columns: [{ key: 'attack_name' }, { key: 'count' }], name: 'attack-types' }} />}
      foot={<a href={href('queries')}>Open drill-down query →</a>}
    >
      <Async result={threats} skeleton={<div className="panel-body"><Skeleton lines={8} /></div>}>
        {() => (
          <ol className="ranked">
            {rows.slice(0, 8).map((r) => (
              <li key={r.attack_name}>
                <span className="name">{r.attack_name}</span>
                <span className="num">
                  {fmtNumber(r.count)} <span className="muted">{fmtPercent(r.count / total, 0)}</span>
                </span>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${(r.count / max) * 100}%` }} /></div>
              </li>
            ))}
          </ol>
        )}
      </Async>
    </Panel>
  )
}

function HourlyProfile({ hourly }) {
  const ref = useRef(null)
  const rows = useMemo(() => hourly.data?.rows ?? [], [hourly.data])
  const peak = rows.reduce((p, r) => (!p || r.attack_count > p.attack_count ? r : p), null)
  return (
    <Panel
      title="Hourly profile"
      subtitle={peak ? `Peak at ${fmtHour(peak.hour_of_day)} · ${fmtNumber(peak.attack_count)} attack flows` : 'Attack flows by hour of day'}
      bodyRef={ref}
      tools={
        <ExportMenu
          csv={{ rows, columns: [{ key: 'hour_of_day' }, { key: 'total_traffic' }, { key: 'attack_count' }], name: 'traffic-by-hour' }}
          svg={{ ref, name: 'hourly-profile' }}
        />
      }
    >
      <Async result={hourly} skeleton={<Skeleton height={220} />}>
        {() => (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={rows} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} barCategoryGap={2}>
              <CartesianGrid stroke={COLORS.grid} vertical={false} />
              <XAxis dataKey="hour_of_day" tickFormatter={fmtHour} interval={5} {...axisProps} />
              <YAxis tickFormatter={fmtCompact} width={44} {...axisProps} />
              <Tooltip content={<ChartTooltip labelFormatter={fmtHour} />} cursor={{ fill: 'var(--hover)' }} />
              <Bar isAnimationActive={false} dataKey="attack_count" name="Attack flows" fill={COLORS.primary} radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Async>
    </Panel>
  )
}

function DetectionQuality({ model }) {
  return (
    <Panel title="Detection quality" subtitle="Lowest F1 scores by class" flush foot={<a href={href('reports', 'classification')}>Full classification report →</a>}>
      <Async result={model} skeleton={<div className="panel-body"><Skeleton lines={6} /></div>}>
        {(m) => (
          <ol className="ranked">
            {[...(m.per_class ?? [])].sort((a, b) => a.f1_score - b.f1_score).slice(0, 6).map((r) => (
              <li key={r.class}>
                <span className="name">
                  {r.class} <span className="muted small">· {fmtNumber(r.support)} test flows</span>
                </span>
                <span className={`num ${scoreState(r.f1_score)}`}>{fmtScore(r.f1_score)}</span>
                <div className="bar-track"><div className={`bar-fill ${scoreState(r.f1_score)}`} style={{ width: `${r.f1_score * 100}%` }} /></div>
              </li>
            ))}
          </ol>
        )}
      </Async>
    </Panel>
  )
}

export default function Overview() {
  const { filterKey, filters } = useApp()
  const daily = useResource(`daily${filterKey}`, () => runQuery('daily', filters))
  const hourly = useResource(`hourly${filterKey}`, () => runQuery('hourly', filters))
  const threats = useResource(`threats${filterKey}`, () => runQuery('threats', filters))
  const model = useResource('model', getModel)
  const pipeline = useResource('pipeline', getPipeline)
  const lastRun = pipeline.data?.map((s) => s.last_run).filter(Boolean).sort().at(-1)

  return (
    <>
      <PageHead
        title="Overview"
        description="Network traffic in the warehouse and how well the classifier detects each attack type."
        actions={<span className="muted small">Pipeline last run {fmtRelative(lastRun)}</span>}
      />
      <FilterBar />
      <Kpis daily={daily} model={model} attackName={filters.attack} />
      <div className="stack">
        <div className="grid cols-3-1">
          <TrafficTrend daily={daily} />
          <AttackTypes threats={threats} />
        </div>
        <div className="grid cols-2">
          <HourlyProfile hourly={hourly} />
          <DetectionQuality model={model} />
        </div>
      </div>
    </>
  )
}
