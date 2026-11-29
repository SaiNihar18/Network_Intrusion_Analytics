import { useRef, useState } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartTooltip, { EndLabel } from '../components/ChartTooltip'
import CodeBlock from '../components/CodeBlock'
import { Segmented, Tag } from '../components/Controls'
import DataTable from '../components/DataTable'
import ExportMenu from '../components/ExportMenu'
import FilterBar from '../components/FilterBar'
import Panel, { PageHead } from '../components/Panel'
import { Async, Skeleton } from '../components/States'
import { useResource } from '../hooks/useResource'
import { getQueries, runQuery } from '../lib/data'
import { axisProps, COLORS } from '../lib/chart'
import { fmtCompact, fmtDay, fmtHour, fmtNumber } from '../lib/format'
import { useApp } from '../state/context'

// Per-query presentation: x key, formatter and chart type.
const VIEWS = {
  hourly: { x: 'hour_of_day', xFmt: fmtHour, chart: 'bars' },
  daily: { x: 'date', xFmt: fmtDay, chart: 'lines' },
  threats: { x: 'attack_name', chart: 'hbars' },
  weekday: { x: 'day_of_week', xFmt: (d) => String(d).slice(0, 3), chart: 'bars' },
}

const LABELS = {
  hour_of_day: 'Hour', date: 'Date', weekday: 'Weekday', day_of_week: 'Day', total_traffic: 'All flows',
  attack_count: 'Attack flows', attack_name: 'Attack', count: 'Flows', avg_packet_size: 'Avg packet size (B)',
  avg_packets_per_sec: 'Avg packets/s',
}

function ResultChart({ id, rows }) {
  const v = VIEWS[id]
  if (v.chart === 'hbars') {
    return (
      <ResponsiveContainer width="100%" height={Math.max(220, rows.length * 30)}>
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 64, left: 0, bottom: 0 }} barCategoryGap={6}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey={v.x} width={180} {...axisProps} tick={{ fill: 'var(--text-2)', fontSize: 12 }} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--hover)' }} />
          <Bar isAnimationActive={false} dataKey="count" name="Flows" fill={COLORS.primary} radius={[0, 2, 2, 0]}>
            <LabelList dataKey="count" position="right" formatter={fmtCompact} className="chart-value" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    )
  }
  if (v.chart === 'lines') {
    const last = rows.length - 1
    return (
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={rows} margin={{ top: 8, right: 84, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={COLORS.grid} vertical={false} />
          <XAxis dataKey={v.x} tickFormatter={v.xFmt} minTickGap={24} {...axisProps} />
          <YAxis tickFormatter={fmtCompact} width={44} {...axisProps} />
          <Tooltip content={<ChartTooltip labelFormatter={v.xFmt} />} cursor={{ stroke: 'var(--border-strong)' }} />
          <Line isAnimationActive={false} dataKey="total_traffic" name="All flows" stroke={COLORS.neutral} strokeWidth={1.5} dot={false}
            label={<EndLabel lastIndex={last} text="All flows" color="var(--muted)" />} />
          <Line isAnimationActive={false} dataKey="attack_count" name="Attack flows" stroke={COLORS.primary} strokeWidth={2} dot={false}
            label={<EndLabel lastIndex={last} text="Attacks" color="var(--chart-primary)" />} />
        </LineChart>
      </ResponsiveContainer>
    )
  }
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={rows} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} barGap={2}>
        <CartesianGrid stroke={COLORS.grid} vertical={false} />
        <XAxis dataKey={v.x} tickFormatter={v.xFmt} interval={id === 'hourly' ? 2 : 0} {...axisProps} />
        <YAxis tickFormatter={fmtCompact} width={44} {...axisProps} />
        <Tooltip content={<ChartTooltip labelFormatter={v.xFmt} />} cursor={{ fill: 'var(--hover)' }} />
        <Bar isAnimationActive={false} dataKey="total_traffic" name="All flows" fill={COLORS.neutral} radius={[2, 2, 0, 0]} />
        <Bar isAnimationActive={false} dataKey="attack_count" name="Attack flows" fill={COLORS.primary} radius={[2, 2, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

function Results({ query, filters, filterKey }) {
  const [mode, setMode] = useState('chart')
  const chartRef = useRef(null)
  const result = useResource(`${query.id}${filterKey}`, () => runQuery(query.id, filters))
  const rows = result.data?.rows ?? []
  const keys = rows[0] ? Object.keys(rows[0]) : []
  const columns = keys.map((k) => ({
    key: k,
    label: LABELS[k] ?? k,
    align: typeof rows[0][k] === 'number' && k !== 'hour_of_day' ? 'right' : undefined,
    render: typeof rows[0][k] === 'number' && k !== 'hour_of_day' ? (r) => fmtNumber(r[k]) : undefined,
  }))
  const meta = result.data ? `${rows.length} rows · evaluated in ${result.data.ms} ms on the exported cube` : null
  const legend = VIEWS[query.id].chart === 'bars'

  return (
    <Panel
      title="Result"
      subtitle={meta}
      bodyRef={chartRef}
      flush={mode === 'table'}
      tools={
        <>
          <Segmented label="Result view" value={mode} onChange={setMode} options={[{ value: 'chart', label: 'Chart' }, { value: 'table', label: 'Table' }]} />
          <ExportMenu csv={{ rows, columns, name: `query-${query.id}` }} svg={mode === 'chart' ? { ref: chartRef, name: `query-${query.id}` } : undefined} />
        </>
      }
    >
      <Async result={result} skeleton={<div className={mode === 'table' ? 'panel-body' : ''}><Skeleton height={260} /></div>}>
        {() =>
          mode === 'chart' ? (
            <>
              {legend && (
                <p className="small muted" style={{ marginBottom: 8 }}>
                  <span style={{ color: 'var(--chart-neutral)' }}>■</span> All flows&nbsp;&nbsp;
                  <span style={{ color: 'var(--chart-primary)' }}>■</span> Attack flows
                </p>
              )}
              <ResultChart id={query.id} rows={rows} />
            </>
          ) : (
            <DataTable caption={`${query.title} result`} rows={rows} columns={columns} maxHeight={480} />
          )
        }
      </Async>
    </Panel>
  )
}

export default function Queries() {
  const { filters, filterKey } = useApp()
  const queries = useResource('queries', getQueries)
  const [selected, setSelected] = useState('hourly')
  const query = queries.data?.find((q) => q.id === selected) ?? queries.data?.[0]

  return (
    <>
      <PageHead title="Queries" description="Saved OLAP queries against the star schema. The website evaluates each one on the exported cube, giving the same result as running the SQL in PostgreSQL." />
      <FilterBar />
      <div className="grid cols-rail">
        <Panel title="Saved queries" flush>
          <Async result={queries} skeleton={<div className="panel-body"><Skeleton lines={4} /></div>}>
            {(list) => (
              <ul className="rail">
                {list.map((q) => (
                  <li key={q.id}>
                    <button type="button" className="rail-item" aria-current={q.id === query?.id ? 'true' : undefined} onClick={() => setSelected(q.id)}>
                      <p className="rail-title">{q.title}</p>
                      <p className="rail-op">{q.operation}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Async>
        </Panel>

        {query ? (
          <div className="stack">
            <Panel title={query.title} subtitle={query.description} tools={<Tag tone="accent">{query.operation}</Tag>}>
              <CodeBlock code={query.sql} language="sql" numbered label={`SQL for ${query.title}`} />
              <p className="note" style={{ marginTop: 8 }}>
                <code>$1</code>/<code>$2</code> = date range, <code>$3</code> = attack filter (NULL for all attacks), taken from the filter bar.
              </p>
            </Panel>
            <Results key={query.id} query={query} filters={filters} filterKey={filterKey} />
          </div>
        ) : (
          !queries.loading && <Panel><p className="muted">No queries available.</p></Panel>
        )}
      </div>
    </>
  )
}
