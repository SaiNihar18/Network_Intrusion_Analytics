"""Stage 2 - Data reduction: rank features by information gain.

A Random Forest with the entropy criterion is trained; each feature's mean decrease
in impurity is the average information gain it gives across all splits.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sqlalchemy import text

from common.config import FEATURES, RANDOM_SEED, image_path, output_path
from common.db import get_engine

engine = get_engine()
print("Fetching a sample for feature ranking...")

sql = text(f"""
    SELECT {', '.join('f.' + c for c in FEATURES)}, a.attack_name
    FROM fact_traffic f
    JOIN dim_attack a ON f.attack_id = a.attack_id
    ORDER BY RANDOM()
    LIMIT 300000;
""")
with engine.connect() as conn:
    conn.execute(text("SELECT setseed(0.42)"))
    df = pd.read_sql(sql, conn)
print(f"Sample size: {len(df):,} rows")

print("Training Random Forest (entropy criterion)...")
rf = RandomForestClassifier(n_estimators=100, criterion="entropy", random_state=RANDOM_SEED, n_jobs=-1)
rf.fit(df[FEATURES], df["attack_name"])

importances = pd.Series(rf.feature_importances_, index=FEATURES).sort_values(ascending=False)

with open(output_path("feature_importance.json"), "w", encoding="utf-8") as f:
    json.dump({
        "method": "Random Forest mean decrease in impurity (entropy / information gain)",
        "sample_size": int(len(df)),
        "features": [{"feature": k, "importance": round(float(v), 4)} for k, v in importances.items()],
    }, f, indent=2)

fig, ax = plt.subplots(figsize=(10, 6))
ordered = importances.sort_values()
colours = ["#3452c7" if f in importances.index[:3] else "#a3aab5" for f in ordered.index]
ordered.plot.barh(ax=ax, color=colours, width=0.6)
ax.set_xlabel("Mean decrease in impurity (information gain)", color="#424955")
ax.spines[["top", "right", "left"]].set_visible(False)
ax.tick_params(axis="y", length=0)
ax.grid(axis="x", color="#eceef2", linewidth=0.8)
ax.set_axisbelow(True)
fig.tight_layout()
fig.savefig(image_path("feature_importance.png"), dpi=120)

top = importances.index[0]
print(f"Top feature: {top} ({importances.iloc[0]:.3f})")
print("Feature ranking saved.")
