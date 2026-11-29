import { fmtNumber } from '../lib/format'

/** Theme-aware tooltip for Recharts. */
export default function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter = fmtNumber }) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-label">{labelFormatter ? labelFormatter(label) : label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="chart-tooltip-row">
          <span className="swatch" style={{ background: p.color || p.fill }} />
          <span>{p.name}</span>
          <strong>{valueFormatter(p.value)}</strong>
        </p>
      ))}
    </div>
  )
}

/** Direct label drawn at the last point of a line instead of a legend. */
export function EndLabel({ x, y, index, lastIndex, text, color }) {
  if (index !== lastIndex) return null
  return (
    <text x={x + 8} y={y} dy={4} className="chart-label" fill={color}>
      {text}
    </text>
  )
}
