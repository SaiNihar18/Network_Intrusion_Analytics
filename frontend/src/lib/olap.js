// In-browser OLAP over the exported cube (flows by date x hour x attack).
// Each function mirrors the SQL in data/queries.js with the same filter semantics:
//   from / to  inclusive dates (YYYY-MM-DD), empty = open-ended
//   attack     restricts attack counts to one class, empty = all attacks

const BENIGN = 'BENIGN'
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const weekdayOf = (iso) => WEEKDAYS[new Date(`${iso}T00:00:00Z`).getUTCDay()]

/** Expand cube rows into objects restricted to the date range. */
function cells(cube, { from, to }) {
  const out = []
  for (const [d, hour, a, flows, sumSize, sumRate] of cube.rows) {
    const date = cube.dates[d]
    if ((from && date < from) || (to && date > to)) continue
    out.push({ date, hour, attack: cube.attacks[a], flows, sumSize, sumRate })
  }
  return out
}

const isCountedAttack = (attack, filter) => attack !== BENIGN && (!filter || attack === filter)

function groupTraffic(rows, keyOf, filter) {
  const groups = new Map()
  for (const r of rows) {
    const key = keyOf(r)
    const g = groups.get(key) ?? { total_traffic: 0, attack_count: 0 }
    g.total_traffic += r.flows
    if (isCountedAttack(r.attack, filter)) g.attack_count += r.flows
    groups.set(key, g)
  }
  return groups
}

export function hourly(cube, filters) {
  const groups = groupTraffic(cells(cube, filters), (r) => r.hour, filters.attack)
  return [...groups].sort((a, b) => a[0] - b[0]).map(([hour_of_day, g]) => ({ hour_of_day, ...g }))
}

export function daily(cube, filters) {
  const groups = groupTraffic(cells(cube, filters), (r) => r.date, filters.attack)
  return [...groups]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([date, g]) => ({ date, weekday: weekdayOf(date), ...g }))
}

export function weekday(cube, filters) {
  // Ordered by first occurrence in the period, like ORDER BY MIN(time_value).
  const groups = groupTraffic(cells(cube, filters).sort((a, b) => (a.date < b.date ? -1 : 1)), (r) => weekdayOf(r.date), filters.attack)
  return [...groups].map(([day_of_week, g]) => ({ day_of_week, ...g }))
}

export function threats(cube, filters) {
  const groups = new Map()
  for (const r of cells(cube, filters)) {
    if (!isCountedAttack(r.attack, filters.attack)) continue
    const g = groups.get(r.attack) ?? { count: 0, sumSize: 0, sumRate: 0 }
    g.count += r.flows
    g.sumSize += r.sumSize
    g.sumRate += r.sumRate
    groups.set(r.attack, g)
  }
  return [...groups]
    .map(([attack_name, g]) => ({
      attack_name,
      count: g.count,
      avg_packet_size: Math.round((g.sumSize / g.count) * 10) / 10,
      avg_packets_per_sec: Math.round((g.sumRate / g.count) * 10) / 10,
    }))
    .sort((a, b) => b.count - a.count)
}

export const RUNNERS = { hourly, daily, threats, weekday }
