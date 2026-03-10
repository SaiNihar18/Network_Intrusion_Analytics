import pandas as pd
from sqlalchemy import create_engine, text
from urllib.parse import quote_plus
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier, export_text, plot_tree
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
import matplotlib.pyplot as plt
import os
import json

# ==========================================
# 🔧 CONFIGURATION
# ==========================================
DB_USER = "postgres"
DB_PASSWORD = "shilpa@123" 
encoded_password = quote_plus(DB_PASSWORD)
engine = create_engine(f"postgresql://{DB_USER}:{encoded_password}@localhost:5432/intrusion_dw")

# PERMANENT PATH FIX
script_dir = os.path.dirname(os.path.abspath(__file__)) 
project_root = os.path.dirname(script_dir)
output_tree = os.path.join(project_root, "frontend", "public", "images", "model_tree_visual.png")
output_json = os.path.join(project_root, "model_stats.json")

# Ensure the directory exists
os.makedirs(os.path.dirname(output_tree), exist_ok=True)

# ==========================================
# 1. FETCH BALANCED DATA
# ==========================================
print("📥 Fetching Balanced Training Data...")
# We use a UNION to ensure we get a good mix of "Hard" attacks and Normal traffic
sql = text("""
    (SELECT 
        f.flow_duration, f.total_fwd_packets, f.total_backward_packets, 
        f.flow_bytes_per_sec, f.avg_packet_size, f.direction_ratio, 
        a.attack_name 
    FROM FACT_TRAFFIC f 
    JOIN DIM_ATTACK a ON f.attack_id = a.attack_id
    WHERE a.attack_name = 'BENIGN'
    LIMIT 150000)
    UNION ALL
    (SELECT 
        f.flow_duration, f.total_fwd_packets, f.total_backward_packets, 
        f.flow_bytes_per_sec, f.avg_packet_size, f.direction_ratio, 
        a.attack_name 
    FROM FACT_TRAFFIC f 
    JOIN DIM_ATTACK a ON f.attack_id = a.attack_id
    WHERE a.attack_name != 'BENIGN'
    LIMIT 150000); 
""")

with engine.connect() as conn:
    df = pd.read_sql(sql, conn)

print(f"📊 Dataset Size: {len(df)} rows")

X = df[['flow_duration', 'total_fwd_packets', 'total_backward_packets', 'flow_bytes_per_sec', 'avg_packet_size', 'direction_ratio']]
y = df['attack_name']

# ==========================================
# 2. TRAIN MODEL (FIXED)
# ==========================================
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

print("🧠 Training Decision Tree...")

# 🛠️ FIX 1: INCREASE DEPTH from 4 to 20 (Allows model to learn complex rules)
# 🛠️ FIX 2: class_weight='balanced' (Prevents bias towards majority class)
dt_model = DecisionTreeClassifier(max_depth=20, random_state=42, class_weight='balanced')
dt_model.fit(X_train, y_train)

dt_pred = dt_model.predict(X_test)

# Metrics
acc = accuracy_score(y_test, dt_pred)
prec = precision_score(y_test, dt_pred, average='weighted', zero_division=0)
rec = recall_score(y_test, dt_pred, average='weighted', zero_division=0)
f1 = f1_score(y_test, dt_pred, average='weighted')

print(f"✅ Accuracy: {acc*100:.2f}% | F1-Score: {f1:.4f}")

# ==========================================
# 3. EXPORT RESULTS
# ==========================================
# Truncate rules text so it doesn't crash the frontend (Depth 20 creates HUGE text)
rules_text = export_text(dt_model, feature_names=list(X.columns), max_depth=10)

stats_payload = {
    "metrics": {
        "accuracy": f"{acc*100:.2f}%",
        "precision": f"{prec:.2f}",
        "recall": f"{rec:.2f}",
        "f1_score": f"{f1:.2f}"
    },
    "rules_text": rules_text
}

with open(output_json, 'w') as f:
    json.dump(stats_payload, f, indent=4)

# Save Visualization (Limit depth to 4 for the IMAGE so it looks pretty, even if model is deeper)
plt.figure(figsize=(24,12))
plot_tree(dt_model, feature_names=list(X.columns), class_names=dt_model.classes_, filled=True, rounded=True, fontsize=10, max_depth=4)
plt.title("Decision Tree Logic Flow (Visual Summary)")
plt.tight_layout()
plt.savefig(output_tree)
print(f"✅ Visualization saved to: {output_tree}")