import pandas as pd
from sqlalchemy import create_engine, text
from urllib.parse import quote_plus
import os
import datetime

from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load_dotenv(dotenv_path=os.path.join(BASE_DIR, '.env'))

# ==========================================
# 🔧 CONFIGURATION
# ==========================================
DB_USER = os.getenv("DB_USER")
DB_PASSWORD = os.getenv("DB_PASSWORD")
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_NAME = os.getenv("DB_NAME")
DB_PORT = os.getenv("DB_PORT", "5432")

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSV_PATH = os.path.join(BASE_DIR, "data", "processed", "master_dataset.csv")

print("🚀 Starting Star Schema ETL (Optimized for DWDM)...")
encoded_password = quote_plus(DB_PASSWORD)
engine = create_engine(f"postgresql://{DB_USER}:{encoded_password}@{DB_HOST}:5432/{DB_NAME}")

# ==========================================
# 1. LOAD & TRANSFORM
# ==========================================
print(f"📥 Reading {CSV_PATH}...")
df = pd.read_csv(CSV_PATH, low_memory=False)
df.columns = [c.strip().lower().replace(' ', '_').replace('/', '_') for c in df.columns]

# --- ROBUST SYN FLAG HANDLING ---
possible_syn_cols = ['syn_flag_count', 'fwd_psh_flags', 'fwd_psh_flag', 'syn_flags']
found_syn = False
for col in possible_syn_cols:
    if col in df.columns:
        df.rename(columns={col: 'syn_flag_count'}, inplace=True)
        found_syn = True
        break

if not found_syn:
    print("⚠️ SYN Flag column not found. Defaulting 'syn_flag_count' to 0.")
    df['syn_flag_count'] = 0
# --------------------------------

# Derived Features (Phase 5 Prep)
print("🧠 Generating Behavioral Features...")
df['total_packets'] = df['total_fwd_packets'] + df['total_bwd_packets']
# Avoid division by zero
df['avg_packet_size'] = df['flow_bytes_s'] / df['total_packets'].replace(0, 1)
df['packet_rate'] = df['flow_packets_s']
df['direction_ratio'] = df['total_fwd_packets'] / (df['total_bwd_packets'] + 1)

# ==========================================
# 2. GENERATE DIMENSIONS
# ==========================================
print("🔄 Generating Dimensions...")

# Attack Dimension
df_attacks = pd.DataFrame(df['label'].unique(), columns=['attack_name'])

# Time Dimension (Standardized)
start_time = datetime.datetime.now() - datetime.timedelta(days=1)
df['dt'] = [start_time + datetime.timedelta(seconds=i) for i in range(len(df))]
df['timestamp_str'] = df['dt'].dt.strftime('%Y-%m-%d %H:%M:%S')

df_time = pd.DataFrame({
    'time_value': df['timestamp_str'],
    'hour': df['dt'].dt.hour,           # Integer for sorting
    'day': df['dt'].dt.day_name(),      # String for display
    'month': df['dt'].dt.month_name(),  
    'year': df['dt'].dt.year,
    'is_weekend': df['dt'].dt.weekday >= 5  # Boolean flag
}).drop_duplicates(subset=['time_value'])

# ==========================================
# 3. LOAD WAREHOUSE (Star Schema)
# ==========================================
    # -------------------------------------------------------------------------
    # ⚠️ ARCHITECTURAL NOTE: SYNTHETIC TIME DIMENSION
    # The CIC-IDS-2017 dataset flow exports often lack reliable absolute timestamps.
    # Therefore, this ETL pipeline generates a synthetic sequential timeline
    # starting from a base reference date. This allows OLAP operations (like
    # slice-by-hour) to function for demonstration purposes, though a production
    # system would extract real packet capture timestamps.
    # -------------------------------------------------------------------------
print("⏳ Building DIM_TIME (Synthetic)...")
print("🛠️ Rebuilding Schema...")

with engine.begin() as conn:
    # Drop old tables
    conn.execute(text("DROP TABLE IF EXISTS FACT_TRAFFIC CASCADE;"))
    conn.execute(text("DROP TABLE IF EXISTS DIM_TIME CASCADE;"))
    conn.execute(text("DROP TABLE IF EXISTS DIM_ATTACK CASCADE;"))
    conn.execute(text("DROP TABLE IF EXISTS DIM_PROTOCOL CASCADE;")) # Removing this
    
    # Create Tables
    conn.execute(text("""
        CREATE TABLE DIM_TIME (
            time_id SERIAL PRIMARY KEY,
            time_value VARCHAR(50),
            hour INTEGER,
            day VARCHAR(20),
            month VARCHAR(20),
            year INTEGER,
            is_weekend BOOLEAN
        );

        CREATE TABLE DIM_ATTACK (
            attack_id SERIAL PRIMARY KEY,
            attack_name VARCHAR(255)
        );
        
        CREATE TABLE FACT_TRAFFIC (
            fact_id SERIAL PRIMARY KEY,
            time_id INTEGER REFERENCES DIM_TIME(time_id),
            attack_id INTEGER REFERENCES DIM_ATTACK(attack_id),
            flow_duration BIGINT,
            total_fwd_packets INTEGER,
            total_backward_packets INTEGER,
            flow_bytes_per_sec DOUBLE PRECISION,
            flow_packets_per_sec DOUBLE PRECISION,
            avg_packet_size DOUBLE PRECISION,
            direction_ratio DOUBLE PRECISION,
            syn_flag_count INTEGER
        );
    """))
    
    df_attacks.to_sql('dim_attack', conn, if_exists='append', index=False)
    df_time.to_sql('dim_time', conn, if_exists='append', index=False)

# ==========================================
# 4. POPULATE FACT TABLE
# ==========================================
print("🔗 Linking IDs for Fact Table...")

dim_attack_db = pd.read_sql("SELECT attack_id, attack_name FROM DIM_ATTACK", engine)
dim_time_db = pd.read_sql("SELECT time_id, time_value FROM DIM_TIME", engine)

# Merge IDs back to main dataframe
df = df.merge(dim_attack_db, left_on='label', right_on='attack_name')
df = df.merge(dim_time_db, left_on='timestamp_str', right_on='time_value')

# Select only Fact Columns
fact_df = df[[
    'time_id', 'attack_id',
    'flow_duration', 'total_fwd_packets', 'total_bwd_packets',
    'avg_packet_size', 'direction_ratio', 'syn_flag_count'
]].rename(columns={'total_bwd_packets': 'total_backward_packets'})

# Handle missing flow bytes/packets from merge
fact_df['flow_bytes_per_sec'] = df['flow_bytes_s'] if 'flow_bytes_s' in df.columns else 0.0
fact_df['flow_packets_per_sec'] = df['flow_packets_s'] if 'flow_packets_s' in df.columns else 0.0

print(f"📦 Loading {len(fact_df)} rows into FACT_TRAFFIC...")
fact_df.to_sql('fact_traffic', engine, if_exists='append', index=False, chunksize=10000)

print("✅ SUCCESS: Data Warehouse Built (Clean Schema)!")