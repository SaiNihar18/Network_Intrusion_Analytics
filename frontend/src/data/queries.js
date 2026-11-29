// The four saved OLAP queries over the star schema.
// The SQL is what the warehouse runs; the website evaluates the same aggregation in the
// browser against the exported cube (see lib/olap.js), so results are identical.
// Parameters:  $1 = from timestamp, $2 = to timestamp, $3 = attack name (NULL = all attacks)

const ATTACK_MATCH = `a.attack_name <> 'BENIGN' AND ($3::text IS NULL OR a.attack_name = $3)`

export const QUERIES = [
  {
    id: 'hourly',
    title: 'Traffic by hour of day',
    operation: 'Slice',
    description: 'Fixes the time dimension at hour granularity and counts all flows and attack flows per hour.',
    sql: `SELECT t.hour                                   AS hour_of_day,
       COUNT(*)::int                            AS total_traffic,
       SUM(CASE WHEN ${ATTACK_MATCH}
                THEN 1 ELSE 0 END)::int         AS attack_count
FROM   fact_traffic f
JOIN   dim_time   t ON f.time_id   = t.time_id
JOIN   dim_attack a ON f.attack_id = a.attack_id
WHERE  t.time_value BETWEEN $1 AND $2
GROUP  BY t.hour
ORDER  BY t.hour;`,
  },
  {
    id: 'daily',
    title: 'Traffic by day',
    operation: 'Roll-up',
    description: 'Rolls the flow-level facts up to calendar days, the series behind the overview trend and sparklines.',
    sql: `SELECT LEFT(t.time_value, 10)                  AS date,
       t.day                                    AS weekday,
       COUNT(*)::int                            AS total_traffic,
       SUM(CASE WHEN ${ATTACK_MATCH}
                THEN 1 ELSE 0 END)::int         AS attack_count
FROM   fact_traffic f
JOIN   dim_time   t ON f.time_id   = t.time_id
JOIN   dim_attack a ON f.attack_id = a.attack_id
WHERE  t.time_value BETWEEN $1 AND $2
GROUP  BY 1, 2
ORDER  BY 1;`,
  },
  {
    id: 'threats',
    title: 'Flows by attack type',
    operation: 'Drill-down',
    description: 'Drills down from all attack traffic to each attack class, with average packet size and rate.',
    sql: `SELECT a.attack_name,
       COUNT(*)::int                                         AS count,
       ROUND(AVG(f.avg_packet_size)::numeric, 1)::float      AS avg_packet_size,
       ROUND(AVG(f.flow_packets_per_sec)::numeric, 1)::float AS avg_packets_per_sec
FROM   fact_traffic f
JOIN   dim_time   t ON f.time_id   = t.time_id
JOIN   dim_attack a ON f.attack_id = a.attack_id
WHERE  t.time_value BETWEEN $1 AND $2
  AND  ${ATTACK_MATCH}
GROUP  BY a.attack_name
ORDER  BY count DESC;`,
  },
  {
    id: 'weekday',
    title: 'Traffic by weekday',
    operation: 'Dice',
    description: 'Groups the selected period by day of week to compare activity across the working week.',
    sql: `SELECT t.day                                    AS day_of_week,
       COUNT(*)::int                            AS total_traffic,
       SUM(CASE WHEN ${ATTACK_MATCH}
                THEN 1 ELSE 0 END)::int         AS attack_count
FROM   fact_traffic f
JOIN   dim_time   t ON f.time_id   = t.time_id
JOIN   dim_attack a ON f.attack_id = a.attack_id
WHERE  t.time_value BETWEEN $1 AND $2
GROUP  BY t.day
ORDER  BY MIN(t.time_value);`,
  },
]
