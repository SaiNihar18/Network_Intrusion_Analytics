-- 🔻 OLAP OPERATION 1: SLICE & DICE (Temporal Analysis)
-- Purpose: "Slicing" the data to see the 24-hour attack trend.
-- Matches Dashboard Chart: "24-Hour Trends"
SELECT 
    t.hour AS hour_of_day, 
    COUNT(f.fact_id) AS total_traffic,
    SUM(CASE WHEN a.attack_name != 'BENIGN' THEN 1 ELSE 0 END) AS attack_count
FROM 
    fact_traffic f
JOIN 
    dim_time t ON f.time_id = t.time_id
JOIN 
    dim_attack a ON f.attack_id = a.attack_id
GROUP BY 
    t.hour
ORDER BY 
    t.hour ASC;

-- 🔻 OLAP OPERATION 2: DRILL-DOWN (Threat Distribution)
-- Purpose: "Drilling down" into the specific types of attacks.
-- Matches Dashboard Chart: "Top Detected Threats"
SELECT 
    a.attack_name, 
    COUNT(f.fact_id) AS occurrence_count,
    ROUND(AVG(f.total_fwd_packets), 2) AS avg_packets
FROM 
    fact_traffic f
JOIN 
    dim_attack a ON f.attack_id = a.attack_id
WHERE 
    a.attack_name != 'BENIGN'  -- Filter out normal traffic
GROUP BY 
    a.attack_name
ORDER BY 
    occurrence_count DESC
LIMIT 10;

-- 🔻 OLAP OPERATION 3: ROLL-UP (Hierarchical Aggregation)
-- Purpose: "Rolling up" data from Hour -> Day to see broader patterns.
-- (This creates a summary report for the examiner)
SELECT 
    t.day, 
    SUM(f.total_fwd_packets) AS total_volume,
    COUNT(DISTINCT a.attack_name) AS unique_threats_detected
FROM 
    fact_traffic f
JOIN 
    dim_time t ON f.time_id = t.time_id
JOIN 
    dim_attack a ON f.attack_id = a.attack_id
GROUP BY 
    t.day
ORDER BY 
    total_volume DESC;