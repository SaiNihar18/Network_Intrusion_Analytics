const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
const whole = new Intl.NumberFormat('en')

const isNum = (n) => n != null && n !== '' && !Number.isNaN(Number(n))

export const fmtCompact = (n) => (isNum(n) ? compact.format(Number(n)) : '—')
export const fmtNumber = (n) => (isNum(n) ? whole.format(Math.round(Number(n))) : '—')
export const fmtDecimal = (n, d = 2) => (isNum(n) ? Number(n).toFixed(d) : '—')
export const fmtScore = (n) => fmtDecimal(n, 3)

// Older pipeline outputs stored metrics as strings ("94.46%"); newer ones as 0..1 numbers.
export function fmtPercent(v, digits = 1) {
  if (v == null || v === '') return '—'
  if (typeof v === 'string' && v.includes('%')) return v
  return `${(Number(v) * 100).toFixed(digits)}%`
}

export function fmtBytes(b) {
  if (!isNum(b)) return '—'
  const units = ['B', 'KB', 'MB', 'GB']
  let v = Number(b)
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i += 1
  }
  return `${v.toFixed(v >= 100 || i === 0 ? 0 : 1)} ${units[i]}`
}

export const fmtHour = (h) => `${String(h).padStart(2, '0')}:00`

const dateFmt = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' })
const dateTimeFmt = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** "2017-07-03" -> "3 Jul" (parsed as a calendar date, no timezone shift) */
export function fmtDay(iso) {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return dateFmt.format(new Date(y, m - 1, d))
}

export const fmtDateTime = (iso) => (iso ? dateTimeFmt.format(new Date(iso)) : '—')

export function fmtRelative(iso) {
  if (!iso) return 'never'
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86400) return `${Math.round(s / 3600)} h ago`
  return `${Math.round(s / 86400)} d ago`
}

/** "Speed=High" -> { key: "Speed", value: "High" } */
export function splitItem(item) {
  const [key, value] = String(item).split('=')
  return value === undefined ? { key: item, value: '' } : { key, value }
}

/** Score -> data state used for colouring. */
export function scoreState(v) {
  if (v == null) return 'neutral'
  if (v >= 0.9) return 'positive'
  if (v >= 0.7) return 'warning'
  return 'negative'
}
