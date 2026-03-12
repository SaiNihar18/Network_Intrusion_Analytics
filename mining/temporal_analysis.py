import pandas as pd
from sqlalchemy import create_engine, text
from urllib.parse import quote_plus
import json
import os

from dotenv import load_dotenv

# Add project root to path so we can import utils
import sys
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from utils.path_config import project_root

load_dotenv(dotenv_path=os.path.join(project_root, '.env'))

# CONFIGURATION
DB_USER = os.getenv("DB_USER")
DB_PASSWORD = os.getenv("DB_PASSWORD")
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_NAME = os.getenv("DB_NAME")
DB_PORT = os.getenv("DB_PORT", "5432")

output_file = os.path.join(project_root, "ml_engine", "outputs", "temporal_stats.json")

encoded_password = quote_plus(DB_PASSWORD)
engine = create_engine(f"postgresql://{DB_USER}:{encoded_password}@{DB_HOST}:{DB_PORT}/{DB_NAME}")

print("⏳ Executing OLAP Temporal Queries...")

# Query 1: Hourly Trends
sql_hourly = text("""
    SELECT t.hour as hour_of_day, COUNT(*) as attack_count
    FROM FACT_TRAFFIC f
    JOIN DIM_TIME t ON f.time_id = t.time_id
    JOIN DIM_ATTACK a ON f.attack_id = a.attack_id
    WHERE a.attack_name NOT LIKE '%BENIGN%'
    GROUP BY t.hour
    ORDER BY t.hour;
""")

# Query 2: Daily Trends (FIXED NATURAL SORT)
sql_daily = text("""
    SELECT 
        t.day as day_of_week, 
        COUNT(*) as attack_count,
        CASE 
            WHEN t.day = 'Monday' THEN 1
            WHEN t.day = 'Tuesday' THEN 2
            WHEN t.day = 'Wednesday' THEN 3
            WHEN t.day = 'Thursday' THEN 4
            WHEN t.day = 'Friday' THEN 5
            WHEN t.day = 'Saturday' THEN 6
            WHEN t.day = 'Sunday' THEN 7
        END as day_order
    FROM FACT_TRAFFIC f
    JOIN DIM_TIME t ON f.time_id = t.time_id
    JOIN DIM_ATTACK a ON f.attack_id = a.attack_id
    WHERE a.attack_name NOT LIKE '%BENIGN%'
    GROUP BY t.day, day_order
    ORDER BY day_order ASC;
""")

# Query 3: Top Attacks
sql_types = text("""
    SELECT a.attack_name, COUNT(*) as count
    FROM FACT_TRAFFIC f
    JOIN DIM_ATTACK a ON f.attack_id = a.attack_id
    WHERE a.attack_name NOT LIKE '%BENIGN%'
    GROUP BY a.attack_name
    ORDER BY count DESC LIMIT 5;
""")

try:
    with engine.connect() as conn:
        df_hourly = pd.read_sql(sql_hourly, conn)
        df_daily = pd.read_sql(sql_daily, conn)
        df_types = pd.read_sql(sql_types, conn)

    final_output = {
        "hourly_trends": df_hourly.to_dict(orient='records'),
        "daily_trends": df_daily[['day_of_week', 'attack_count']].to_dict(orient='records'),
        "top_attacks": df_types.to_dict(orient='records')
    }

    os.makedirs(os.path.dirname(output_file), exist_ok=True)
    with open(output_file, 'w') as f:
        json.dump(final_output, f, indent=4)
    print(f"✅ Temporal Intelligence saved to: {output_file}")

except Exception as e:
    print(f"❌ ERROR: {e}")