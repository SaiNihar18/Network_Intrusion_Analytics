"""Stage 3 - OLAP: slice by hour, roll up by day, drill down by attack type.

The results are exported to outputs/temporal_stats.json so the dashboard can still
show these charts when the database is offline.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pandas as pd
from sqlalchemy import text

from common.config import output_path
from common.db import get_engine

engine = get_engine()
print("Running OLAP temporal queries...")

SQL_HOURLY = text("""
    SELECT t.hour AS hour_of_day,
           COUNT(*) AS total_traffic,
           SUM(CASE WHEN a.attack_name <> 'BENIGN' THEN 1 ELSE 0 END) AS attack_count
    FROM fact_traffic f
    JOIN dim_time t   ON f.time_id = t.time_id
    JOIN dim_attack a ON f.attack_id = a.attack_id
    GROUP BY t.hour
    ORDER BY t.hour;
""")

SQL_DAILY = text("""
    SELECT t.day AS day_of_week,
           COUNT(*) AS total_traffic,
           SUM(CASE WHEN a.attack_name <> 'BENIGN' THEN 1 ELSE 0 END) AS attack_count,
           MIN(EXTRACT(ISODOW FROM t.time_value::timestamp)) AS day_order
    FROM fact_traffic f
    JOIN dim_time t   ON f.time_id = t.time_id
    JOIN dim_attack a ON f.attack_id = a.attack_id
    GROUP BY t.day
    ORDER BY day_order;
""")

SQL_TYPES = text("""
    SELECT a.attack_name, COUNT(*) AS count
    FROM fact_traffic f
    JOIN dim_attack a ON f.attack_id = a.attack_id
    WHERE a.attack_name <> 'BENIGN'
    GROUP BY a.attack_name
    ORDER BY count DESC
    LIMIT 10;
""")

with engine.connect() as conn:
    df_hourly = pd.read_sql(SQL_HOURLY, conn)
    df_daily = pd.read_sql(SQL_DAILY, conn)
    df_types = pd.read_sql(SQL_TYPES, conn)

result = {
    "hourly_trends": df_hourly.astype({"total_traffic": int, "attack_count": int}).to_dict(orient="records"),
    "daily_trends": df_daily[["day_of_week", "total_traffic", "attack_count"]]
        .astype({"total_traffic": int, "attack_count": int}).to_dict(orient="records"),
    "top_attacks": df_types.astype({"count": int}).to_dict(orient="records"),
}

out = output_path("temporal_stats.json")
with open(out, "w", encoding="utf-8") as f:
    json.dump(result, f, indent=2)
print(f"Temporal statistics saved to {out}")
