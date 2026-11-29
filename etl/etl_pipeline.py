"""Stage 1 - ETL: load the CIC-IDS-2017 CSV into a PostgreSQL star schema.

FACT_TRAFFIC (one row per network flow)
  -> DIM_TIME   (synthetic timeline, see note below)
  -> DIM_ATTACK (attack label)
"""
import datetime
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pandas as pd
from sqlalchemy import text

from common.config import BENIGN, DATASET_CSV, PROJECT_ROOT, output_path
from common.db import get_engine

# The CIC-IDS-2017 flow export has no usable absolute timestamps, so each flow is
# placed one second after the previous one, starting on the first capture day
# (Monday 3 July 2017). This keeps OLAP slicing by hour/day possible and makes the
# timeline identical on every run. It is synthetic and labelled as such in the UI.
TIMELINE_START = datetime.datetime(2017, 7, 3, 9, 0, 0)

engine = get_engine()

print("Starting star-schema ETL...")
print(f"Reading {DATASET_CSV.relative_to(PROJECT_ROOT)}")
df = pd.read_csv(DATASET_CSV, low_memory=False, encoding="utf-8")
df.columns = [c.strip().lower().replace(" ", "_").replace("/", "_") for c in df.columns]

# ------------------------------------------------------------------ clean
# The source file stores the dash in "Web Attack - XSS" as a mis-encoded character
# ("ï¿½" or U+FFFD), and one row is labelled "BENIGN-". Normalise both.
df["label"] = (
    df["label"].astype(str)
    .str.replace(r"\s*(?:ï¿½|�|–)\s*", " - ", regex=True)
    .str.replace(r"\s+", " ", regex=True)
    .str.strip(" -")
    .replace({"BENIGN-": BENIGN})
)
numeric = ["flow_duration", "total_fwd_packets", "total_bwd_packets", "total_length_of_fwd_packets",
           "total_length_of_bwd_packets", "flow_bytes_s", "flow_packets_s"]
df[numeric] = df[numeric].apply(pd.to_numeric, errors="coerce")
before = len(df)
df = df.replace([float("inf"), float("-inf")], pd.NA).dropna(subset=numeric).reset_index(drop=True)
print(f"Removed {before - len(df)} rows with missing/infinite values; {len(df):,} rows remain")

# ------------------------------------------------------------------ derived features
total_packets = df["total_fwd_packets"] + df["total_bwd_packets"]
total_bytes = df["total_length_of_fwd_packets"] + df["total_length_of_bwd_packets"]
df["avg_packet_size"] = total_bytes / total_packets.where(total_packets > 0, 1)
df["direction_ratio"] = df["total_fwd_packets"] / (df["total_bwd_packets"] + 1)

# ------------------------------------------------------------------ dimensions
df_attacks = pd.DataFrame({"attack_name": sorted(df["label"].unique())})

df["dt"] = TIMELINE_START + pd.to_timedelta(df.index, unit="s")
df["time_value"] = df["dt"].dt.strftime("%Y-%m-%d %H:%M:%S")
df_time = pd.DataFrame({
    "time_value": df["time_value"],
    "hour": df["dt"].dt.hour,
    "day": df["dt"].dt.day_name(),
    "month": df["dt"].dt.month_name(),
    "year": df["dt"].dt.year,
    "is_weekend": df["dt"].dt.weekday >= 5,
}).drop_duplicates(subset=["time_value"])

# ------------------------------------------------------------------ schema
print("Rebuilding schema...")
schema_sql = (PROJECT_ROOT / "warehouse" / "schema_creation.sql").read_text(encoding="utf-8")
with engine.begin() as conn:
    conn.execute(text(schema_sql))
    df_attacks.to_sql("dim_attack", conn, if_exists="append", index=False)
    df_time.to_sql("dim_time", conn, if_exists="append", index=False, chunksize=50000)

# ------------------------------------------------------------------ fact table
print("Linking dimension keys...")
dim_attack = pd.read_sql("SELECT attack_id, attack_name FROM dim_attack", engine)
dim_time = pd.read_sql("SELECT time_id, time_value FROM dim_time", engine)
df = df.merge(dim_attack, left_on="label", right_on="attack_name").merge(dim_time, on="time_value")

fact_df = pd.DataFrame({
    "time_id": df["time_id"],
    "attack_id": df["attack_id"],
    "flow_duration": df["flow_duration"],
    "total_fwd_packets": df["total_fwd_packets"],
    "total_backward_packets": df["total_bwd_packets"],
    "flow_bytes_per_sec": df["flow_bytes_s"],
    "flow_packets_per_sec": df["flow_packets_s"],
    "avg_packet_size": df["avg_packet_size"],
    "direction_ratio": df["direction_ratio"],
})

print(f"Loading {len(fact_df):,} rows into FACT_TRAFFIC (this takes a few minutes)...")
fact_df.to_sql("fact_traffic", engine, if_exists="append", index=False, chunksize=20000, method="multi")

loaded = pd.read_sql("SELECT COUNT(*) AS n FROM fact_traffic", engine)["n"].iat[0]
if loaded != len(fact_df):
    sys.exit(f"Row count mismatch: {loaded:,} rows in FACT_TRAFFIC but {len(fact_df):,} in the source.")

with engine.begin() as conn:
    conn.execute(text("CREATE INDEX idx_fact_time ON fact_traffic(time_id);"))
    conn.execute(text("CREATE INDEX idx_fact_attack ON fact_traffic(attack_id);"))
    conn.execute(text("ANALYZE fact_traffic;"))

# ------------------------------------------------------------------ summary for the dashboard
counts = df["label"].value_counts()
summary = {
    "total_records": int(len(fact_df)),
    "attack_records": int(counts.drop(BENIGN, errors="ignore").sum()),
    "class_count": int(len(counts)),
    "attack_classes": sorted(c for c in counts.index if c != BENIGN),
    "class_counts": {k: int(v) for k, v in counts.items()},
    "timeline_start": TIMELINE_START.isoformat(),
    "timeline_synthetic": True,
}
with open(output_path("etl_summary.json"), "w", encoding="utf-8") as f:
    json.dump(summary, f, indent=2)

print("Data warehouse built.")
