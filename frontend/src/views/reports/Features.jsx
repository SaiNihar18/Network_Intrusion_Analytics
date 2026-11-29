import { useRef } from 'react'
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartTooltip from '../../components/ChartTooltip'
import ExportMenu from '../../components/ExportMenu'
import Panel from '../../components/Panel'
import { Async, Skeleton } from '../../components/States'
import { useResource } from '../../hooks/useResource'
import { getFeatures } from '../../lib/data'
import { axisProps, COLORS } from '../../lib/chart'
import { fmtNumber } from '../../lib/format'

const DESCRIPTIONS = {
  flow_duration: 'Connection length (µs)',
  total_fwd_packets: 'Packets client → server',
  total_backward_packets: 'Packets server → client',
  flow_bytes_per_sec: 'Throughput (bytes/s)',
  flow_packets_per_sec: 'Packet rate (packets/s)',
  avg_packet_size: 'Average bytes per packet',
  direction_ratio: 'Forward ÷ backward packets',
}

export default function Features() {
  const features = useResource('features', getFeatures)
  const ref = useRef(null)

  return (
    <Async result={features} skeleton={<Skeleton height={320} />}>
      {(data) => {
        const rows = data.features
        const top3 = rows.slice(0, 3).reduce((s, r) => s + r.importance, 0)
        return (
          <div className="grid cols-3-1">
            <Panel
              title="Information gain by feature"
              subtitle={`Top three features carry ${Math.round(top3 * 100)}% of total importance`}
              bodyRef={ref}
              tools={
                <ExportMenu
                  csv={{ rows, columns: [{ key: 'feature' }, { key: 'importance' }], name: 'feature-importance' }}
                  svg={{ ref, name: 'feature-importance' }}
                />
              }
            >
              <ResponsiveContainer width="100%" height={rows.length * 38 + 8}>
                <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 56, left: 0, bottom: 0 }} barCategoryGap={8}>
                  <XAxis type="number" hide domain={[0, 'dataMax']} />
                  <YAxis type="category" dataKey="feature" width={170} {...axisProps} tick={{ fill: 'var(--text-2)', fontSize: 12, fontFamily: 'var(--font-mono)' }} />
                  <Tooltip content={<ChartTooltip valueFormatter={(v) => v.toFixed(3)} />} cursor={{ fill: 'var(--hover)' }} />
                  <Bar isAnimationActive={false} dataKey="importance" name="Importance" radius={[0, 2, 2, 0]}>
                    {rows.map((r, i) => <Cell key={r.feature} fill={i < 3 ? COLORS.primary : COLORS.neutral} />)}
                    <LabelList dataKey="importance" position="right" formatter={(v) => v.toFixed(3)} className="chart-value" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Panel>
            <Panel title="Measures" subtitle={`Ranked on ${fmtNumber(data.sample_size)} sampled flows`}>
              <dl className="legend-defs">
                {rows.map((r) => (
                  <div key={r.feature}>
                    <dt>{r.feature}</dt>
                    <dd>{DESCRIPTIONS[r.feature] ?? ''}</dd>
                  </div>
                ))}
              </dl>
              <p className="note" style={{ marginTop: 12 }}>{data.method}</p>
            </Panel>
          </div>
        )
      }}
    </Async>
  )
}
