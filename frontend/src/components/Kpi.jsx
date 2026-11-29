/** Minimal SVG sparkline: one line, last point marked. */
export function Sparkline({ data, width = 84, height = 28, color = 'var(--chart-primary)', label }) {
  if (!data || data.length < 2) return null
  const min = Math.min(...data)
  const max = Math.max(...data)
  const span = max - min || 1
  const step = width / (data.length - 1)
  const points = data.map((v, i) => [i * step, height - 2 - ((v - min) / span) * (height - 4)])
  const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const [lx, ly] = points.at(-1)
  return (
    <svg className="sparkline" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r="2" fill={color} />
    </svg>
  )
}

export function KpiTile({ label, value, meta, spark, sparkColor, sparkLabel }) {
  return (
    <div className="kpi">
      <p className="kpi-label">{label}</p>
      <div className="kpi-row">
        <p className="kpi-value">{value}</p>
        <Sparkline data={spark} color={sparkColor} label={sparkLabel ?? `${label} trend`} />
      </div>
      {meta && <p className="kpi-meta">{meta}</p>}
    </div>
  )
}
