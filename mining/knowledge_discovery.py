"""Stage 4 - Knowledge discovery: K-Means traffic profiles and LOF anomaly detection."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.neighbors import LocalOutlierFactor
from sklearn.preprocessing import StandardScaler
from sqlalchemy import text

from common.config import BENIGN, RANDOM_SEED, image_path, output_path
from common.db import get_engine

CLUSTER_FEATURES = ["flow_duration", "total_fwd_packets", "flow_bytes_per_sec"]
N_CLUSTERS = 3

engine = get_engine()
print("Starting knowledge discovery...")

sql = text(f"""
    SELECT {', '.join('f.' + c for c in CLUSTER_FEATURES)}, a.attack_name
    FROM fact_traffic f
    JOIN dim_attack a ON f.attack_id = a.attack_id
    ORDER BY RANDOM()
    LIMIT 50000;
""")
with engine.connect() as conn:
    conn.execute(text("SELECT setseed(0.42)"))
    df = pd.read_sql(sql, conn).dropna()

# Flow statistics span many orders of magnitude, so cluster on log scale.
X = StandardScaler().fit_transform(np.log1p(df[CLUSTER_FEATURES].clip(lower=0)))

# ------------------------------------------------------------------ K-Means profiles
print("  Clustering traffic profiles...")
df["cluster"] = KMeans(n_clusters=N_CLUSTERS, random_state=RANDOM_SEED, n_init="auto").fit_predict(X)

overall = df[CLUSTER_FEATURES].median()
profiles = []
for cid, group in df.groupby("cluster"):
    med = group[CLUSTER_FEATURES].median()
    attacks = group.loc[group["attack_name"] != BENIGN, "attack_name"]
    if med["flow_bytes_per_sec"] > overall["flow_bytes_per_sec"] * 5:
        label = "High-throughput short flows"
    elif med["flow_duration"] > overall["flow_duration"] * 5:
        label = "Long-lived sessions"
    else:
        label = "Low-volume probing flows"
    profiles.append({
        "id": int(cid),
        "label": label,
        "count": int(len(group)),
        "share": round(len(group) / len(df), 4),
        "attack_share": round(len(attacks) / len(group), 4),
        "dominant_attack": attacks.mode().iat[0] if not attacks.empty else None,
        "median_duration": float(med["flow_duration"]),
        "median_packets": float(med["total_fwd_packets"]),
        "median_bytes_per_sec": float(med["flow_bytes_per_sec"]),
    })
profiles.sort(key=lambda p: -p["count"])

# ------------------------------------------------------------------ LOF anomalies
print("  Detecting anomalies (Local Outlier Factor)...")
outliers = LocalOutlierFactor(n_neighbors=20, contamination=0.05).fit_predict(X) == -1
anomalies = df[outliers]
anomaly_stats = {
    "detected_count": int(outliers.sum()),
    "total_analyzed": int(len(df)),
    "anomaly_rate": round(float(outliers.mean()), 4),
    "attack_share_in_anomalies": round(float((anomalies["attack_name"] != BENIGN).mean()), 4),
    "attack_share_overall": round(float((df["attack_name"] != BENIGN).mean()), 4),
}

# ------------------------------------------------------------------ plot
sample = df.sample(min(8000, len(df)), random_state=RANDOM_SEED)
# Colours match the dashboard palette: accent, neutral, warm neutral.
PALETTE = ["#3452c7", "#8a919c", "#b08d57"]
fig, ax = plt.subplots(figsize=(9, 6))
for colour, p in zip(PALETTE, profiles):
    pts = sample[sample["cluster"] == p["id"]]
    ax.scatter(np.log10(pts["flow_duration"] + 1), np.log10(pts["flow_bytes_per_sec"].clip(lower=0) + 1),
               s=5, alpha=0.45, color=colour, linewidths=0, label=p["label"])
ax.set_xlabel("log10 flow duration (us)", color="#424955")
ax.set_ylabel("log10 bytes per second", color="#424955")
ax.spines[["top", "right"]].set_visible(False)
ax.grid(axis="y", color="#eceef2", linewidth=0.8)
ax.set_axisbelow(True)
ax.legend(markerscale=3, frameon=False)
fig.tight_layout()
fig.savefig(image_path("clustering_visual.png"), dpi=120)

with open(output_path("knowledge_profile.json"), "w", encoding="utf-8") as f:
    json.dump({"cluster_profiles": profiles, "anomaly_stats": anomaly_stats}, f, indent=2)
print("Knowledge profile saved.")
