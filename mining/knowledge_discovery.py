import pandas as pd
from sqlalchemy import create_engine, text
from urllib.parse import quote_plus
from sklearn.cluster import KMeans
from sklearn.neighbors import LocalOutlierFactor
from sklearn.preprocessing import StandardScaler
from mlxtend.frequent_patterns import fpgrowth
import json
import os
import numpy as np

from dotenv import load_dotenv

# Add project root to path so we can import utils
import sys
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from utils.path_config import project_root

load_dotenv(dotenv_path=os.path.join(project_root, '.env'))

# ==========================================
# 🔧 CONFIGURATION
# ==========================================
DB_USER = os.getenv("DB_USER")
DB_PASSWORD = os.getenv("DB_PASSWORD")
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_NAME = os.getenv("DB_NAME")
DB_PORT = os.getenv("DB_PORT", "5432")

output_file = os.path.join(project_root, "ml_engine", "outputs", "knowledge_profile.json")

# ==========================================
# 1. FETCH DATA
# ==========================================
encoded_password = quote_plus(DB_PASSWORD)
engine = create_engine(f"postgresql://{DB_USER}:{encoded_password}@{DB_HOST}:5432/{DB_NAME}")

print("🧠 Starting Phase 3 Knowledge Discovery...")

# Fetch Data for Clustering/Anomalies
sql_numeric = text("SELECT flow_duration, total_fwd_packets, flow_bytes_per_sec FROM FACT_TRAFFIC LIMIT 50000;")
# Fetch Data for Pattern Mining (Categorical)
sql_categorical = text("""
    SELECT f.flow_duration, f.total_fwd_packets, a.attack_name
    FROM FACT_TRAFFIC f JOIN DIM_ATTACK a ON f.attack_id = a.attack_id
    WHERE a.attack_name NOT LIKE '%BENIGN%' LIMIT 300000;
""")

with engine.connect() as conn:
    df_num = pd.read_sql(sql_numeric, conn)
    df_cat = pd.read_sql(sql_categorical, conn)

# ==========================================
# 2. MODULE 1: CLUSTER PROFILING (K-Means)
# ==========================================
print("   -> Profiling Attack Clusters...")
df_num = df_num.dropna()
scaler = StandardScaler()
X_scaled = scaler.fit_transform(df_num)

kmeans = KMeans(n_clusters=3, random_state=42, n_init='auto')
labels = kmeans.fit_predict(X_scaled)
df_num['Cluster'] = labels

# Calculate "Profiles" (Average values per cluster)
cluster_profiles = []
for i in range(3):
    cluster_data = df_num[df_num['Cluster'] == i]
    profile = {
        "id": i,
        "count": int(len(cluster_data)),
        "avg_duration": float(cluster_data['flow_duration'].mean()),
        "avg_packets": float(cluster_data['total_fwd_packets'].mean()),
        "avg_speed": float(cluster_data['flow_bytes_per_sec'].mean())
    }
    # Heuristic Naming based on speed
    if profile['avg_speed'] > 10000:
        profile['label'] = "High-Volumetric Attack (e.g., DDoS)"
    elif profile['avg_packets'] < 5:
        profile['label'] = "Low-Rate Reconnaissance (e.g., Scan)"
    else:
        profile['label'] = "Sustained Traffic Flow"
        
    cluster_profiles.append(profile)

# ==========================================
# 3. MODULE 2: RARE EVENT DISCOVERY (LOF)
# ==========================================
print("   -> Detecting Hidden Anomalies...")
lof = LocalOutlierFactor(n_neighbors=20, contamination=0.05)
outlier_preds = lof.fit_predict(X_scaled)
# -1 = Outlier, 1 = Inlier
anomaly_count = int(np.sum(outlier_preds == -1))
total_points = len(X_scaled)
anomaly_rate = (anomaly_count / total_points) * 100

anomaly_stats = {
    "detected_count": anomaly_count,
    "total_analyzed": total_points,
    "rarity_score": f"{anomaly_rate:.2f}%"
}

# ==========================================
# 4. MODULE 3: FREQUENT PATTERNS (FP-Growth)
# ==========================================
print("   -> Mining Hidden Patterns...")
# Simple Discretization for Mining
df_cat['Duration'] = pd.cut(df_cat['flow_duration'], bins=3, labels=["Short", "Medium", "Long"])
df_cat['Packets'] = pd.cut(df_cat['total_fwd_packets'], bins=3, labels=["Low", "Moderate", "High"])
basket = pd.get_dummies(df_cat[['Duration', 'Packets', 'attack_name']])

frequent_patterns = fpgrowth(basket.astype(bool), min_support=0.02, use_colnames=True)
# Get top 3 longest patterns (most specific insights)
frequent_patterns['length'] = frequent_patterns['itemsets'].apply(lambda x: len(x))
top_patterns = frequent_patterns.sort_values('length', ascending=False).head(3)

extracted_patterns = []
for itemset in top_patterns['itemsets']:
    extracted_patterns.append(", ".join(list(itemset)))

# ==========================================
# 5. SAVE KNOWLEDGE REPORT
# ==========================================
final_knowledge = {
    "cluster_profiles": cluster_profiles,
    "anomaly_stats": anomaly_stats,
    "extracted_patterns": extracted_patterns
}

os.makedirs(os.path.dirname(output_file), exist_ok=True)
with open(output_file, 'w') as f:
    json.dump(final_knowledge, f, indent=4)

print(f"✅ Phase 3 Knowledge Extracted to: {output_file}")