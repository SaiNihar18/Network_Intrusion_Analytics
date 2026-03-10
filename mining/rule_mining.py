import pandas as pd
from sqlalchemy import create_engine, text
from mlxtend.frequent_patterns import fpgrowth, association_rules
from mlxtend.preprocessing import TransactionEncoder
from urllib.parse import quote_plus
import os

# ==========================================
# 🔧 CONFIGURATION
# ==========================================
DB_USER = "postgres"
DB_PASSWORD = "shilpa@123" 
encoded_password = quote_plus(DB_PASSWORD)
engine = create_engine(f"postgresql://{DB_USER}:{encoded_password}@localhost:5432/intrusion_dw")

script_dir = os.path.dirname(os.path.abspath(__file__)) 
project_root = os.path.dirname(script_dir)
output_csv = os.path.join(project_root, "mining_rules.csv")

# ==========================================
# 1. FETCH BALANCED DATA
# ==========================================
print("📥 Fetching Balanced Data (Normal vs Attack)...")
sql = text("""
    (SELECT f.flow_duration, f.flow_bytes_per_sec, 'BENIGN' as label
     FROM FACT_TRAFFIC f 
     JOIN DIM_ATTACK a ON f.attack_id = a.attack_id
     WHERE a.attack_name = 'BENIGN'
     LIMIT 25000)
    UNION ALL
    (SELECT f.flow_duration, f.flow_bytes_per_sec, a.attack_name as label
     FROM FACT_TRAFFIC f 
     JOIN DIM_ATTACK a ON f.attack_id = a.attack_id
     WHERE a.attack_name != 'BENIGN'
     LIMIT 25000);
""")

with engine.connect() as conn:
    df = pd.read_sql(sql, conn)

print(f"📊 Mining Dataset: {len(df)} rows")

# ==========================================
# 2. PREPROCESSING
# ==========================================
print("⚙️ Preprocessing...")
df['Duration_Bin'] = pd.qcut(df['flow_duration'], q=3, labels=['Duration_Short', 'Duration_Medium', 'Duration_Long'])
df['Speed_Bin'] = pd.qcut(df['flow_bytes_per_sec'], q=3, labels=['Speed_Slow', 'Speed_Medium', 'Speed_Fast'])
df['Label'] = 'attack_name_' + df['label']

dataset = df[['Duration_Bin', 'Speed_Bin', 'Label']].astype(str).values.tolist()

te = TransactionEncoder()
te_ary = te.fit(dataset).transform(dataset)
df_trans = pd.DataFrame(te_ary, columns=te.columns_)

# ==========================================
# 3. RUN MINING (TWEAKED THRESHOLDS)
# ==========================================
print("🧠 Running FP-Growth Algorithm...")
# Lower support to 0.5% to catch rarer attacks (like PortScan or Web Attacks)
frequent_itemsets = fpgrowth(df_trans, min_support=0.005, use_colnames=True)

print("🔍 Generating Association Rules...")
# Lower confidence to 10% initially to capture EVERYTHING, then we filter by LIFT
rules = association_rules(frequent_itemsets, metric="confidence", min_threshold=0.1)

# ==========================================
# 4. SMART FILTERING
# ==========================================
# 1. Must predict an ATTACK (not Benign)
# 2. Lift must be > 1.2 (Significant positive correlation)
attack_rules = rules[
    rules['consequents'].astype(str).str.contains("attack_name_") & 
    ~rules['consequents'].astype(str).str.contains("BENIGN") &
    (rules['lift'] > 1.2) 
]

# Pick the Top 20 most "Lifted" rules
top_rules = attack_rules.sort_values(by='lift', ascending=False).head(20)

print(f"✅ Useful Rules Discovered: {len(top_rules)}")
top_rules.to_csv(output_csv, index=False)
print(f"💾 Saved to: {output_csv}")