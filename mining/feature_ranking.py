import pandas as pd
from sqlalchemy import create_engine, text
from sklearn.ensemble import RandomForestClassifier
import matplotlib.pyplot as plt
import os
from urllib.parse import quote_plus

# ==========================================
# 🔧 CONFIGURATION
# ==========================================
DB_USER = "postgres"
DB_PASSWORD = "shilpa@123"
encoded_password = quote_plus(DB_PASSWORD)
engine = create_engine(f"postgresql://{DB_USER}:{encoded_password}@localhost:5432/intrusion_dw")

# Path Setup
script_dir = os.path.dirname(os.path.abspath(__file__)) 
project_root = os.path.dirname(script_dir)
# Target File Path
output_img = os.path.join(project_root, "frontend", "public", "images", "feature_importance.png")

# 🛠️ FIX: Create the directory if it doesn't exist
os.makedirs(os.path.dirname(output_img), exist_ok=True)

# ==========================================
# 1. FETCH DATA
# ==========================================
print("📥 Fetching Data for Ranking...")
sql = text("""
    SELECT 
        f.flow_duration, f.total_fwd_packets, f.total_backward_packets, 
        f.flow_bytes_per_sec, f.avg_packet_size, f.direction_ratio, 
        a.attack_name 
    FROM FACT_TRAFFIC f 
    JOIN DIM_ATTACK a ON f.attack_id = a.attack_id
    LIMIT 100000;
""")

with engine.connect() as conn:
    df = pd.read_sql(sql, conn)

X = df[['flow_duration', 'total_fwd_packets', 'total_backward_packets', 'flow_bytes_per_sec', 'avg_packet_size', 'direction_ratio']]
y = df['attack_name']

# ==========================================
# 2. RUN RANDOM FOREST
# ==========================================
print("🧠 Calculating Feature Importance...")
rf = RandomForestClassifier(n_estimators=100, random_state=42)
rf.fit(X, y)

# Get Importance & Sort
importances = rf.feature_importances_
feature_names = X.columns
forest_importances = pd.Series(importances, index=feature_names).sort_values(ascending=True)

# ==========================================
# 3. SAVE PLOT
# ==========================================
plt.figure(figsize=(10, 6))
forest_importances.plot.barh(color='#00d4ff') 
plt.title("Feature Importance Ranking (Information Gain)", fontsize=14)
plt.xlabel("Mean Decrease in Impurity (Information Gain)")
plt.tight_layout()

# Save the file (Folder is now guaranteed to exist)
plt.savefig(output_img)
print(f"✅ Feature Importance Plot Saved to: {output_img}")