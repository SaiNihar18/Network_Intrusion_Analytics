"""Stage 6 - Classification: train a CART decision tree and export metrics and rules."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
from sklearn.metrics import (accuracy_score, classification_report, f1_score, precision_score,
                             recall_score)
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier, plot_tree
from sqlalchemy import text

from common.config import FEATURES, RANDOM_SEED, image_path, output_path
from common.db import get_engine
from ml.tree_rules import extract_rules

SAMPLE_PER_GROUP = 300_000
MAX_DEPTH = 20

engine = get_engine()

# Balanced sample: up to 300k benign flows plus up to 300k attack flows. Without this
# the tree would mostly learn BENIGN, which is ~80% of the dataset.
print("Fetching balanced training data...")
cols = ", ".join("f." + c for c in FEATURES)
sql = text(f"""
    (SELECT {cols}, a.attack_name FROM fact_traffic f JOIN dim_attack a ON f.attack_id = a.attack_id
     WHERE a.attack_name = 'BENIGN' ORDER BY RANDOM() LIMIT {SAMPLE_PER_GROUP})
    UNION ALL
    (SELECT {cols}, a.attack_name FROM fact_traffic f JOIN dim_attack a ON f.attack_id = a.attack_id
     WHERE a.attack_name <> 'BENIGN' ORDER BY RANDOM() LIMIT {SAMPLE_PER_GROUP});
""")
with engine.connect() as conn:
    conn.execute(text("SELECT setseed(0.42)"))
    df = pd.read_sql(sql, conn)
# ~20% of CIC-IDS-2017 flows are exact duplicates. If copies land in both the train
# and test split, the test score is inflated, so duplicates are removed first.
before = len(df)
df = df.drop_duplicates().reset_index(drop=True)
print(f"Dataset size: {len(df):,} unique rows ({before - len(df):,} duplicates removed)")

X, y = df[FEATURES], df["attack_name"]
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=RANDOM_SEED, stratify=y)

print(f"Training decision tree (max_depth={MAX_DEPTH}, balanced class weights)...")
model = DecisionTreeClassifier(max_depth=MAX_DEPTH, class_weight="balanced", random_state=RANDOM_SEED)
model.fit(X_train, y_train)
pred = model.predict(X_test)

metrics = {
    "accuracy": round(accuracy_score(y_test, pred), 4),
    "precision": round(precision_score(y_test, pred, average="weighted", zero_division=0), 4),
    "recall": round(recall_score(y_test, pred, average="weighted", zero_division=0), 4),
    "f1_score": round(f1_score(y_test, pred, average="weighted", zero_division=0), 4),
    "macro_f1": round(f1_score(y_test, pred, average="macro", zero_division=0), 4),
}
print(f"Accuracy {metrics['accuracy']:.2%} | weighted F1 {metrics['f1_score']:.4f}")
print(classification_report(y_test, pred, zero_division=0))

report = classification_report(y_test, pred, output_dict=True, zero_division=0)
per_class = [
    {"class": c, "precision": round(r["precision"], 4), "recall": round(r["recall"], 4),
     "f1_score": round(r["f1-score"], 4), "support": int(r["support"])}
    for c, r in report.items() if c in model.classes_
]

payload = {
    "model": "Decision Tree (CART)",
    "params": {"max_depth": MAX_DEPTH, "class_weight": "balanced"},
    "tree_depth": int(model.get_depth()),
    "leaves": int(model.get_n_leaves()),
    "train_size": int(len(X_train)),
    "test_size": int(len(X_test)),
    "metrics": metrics,
    "per_class": sorted(per_class, key=lambda r: -r["support"]),
    "classes": [str(c) for c in model.classes_],
    "rules": extract_rules(model, FEATURES, top_n=5),
}
with open(output_path("model_stats.json"), "w", encoding="utf-8") as f:
    json.dump(payload, f, indent=2)

# The picture shows only the top 4 levels so it stays readable.
fig = plt.figure(figsize=(24, 12))
plot_tree(model, feature_names=FEATURES, class_names=[str(c) for c in model.classes_],
          filled=True, rounded=True, fontsize=9, max_depth=4)
plt.title("Decision tree - top 4 levels")
fig.tight_layout()
fig.savefig(image_path("model_tree_visual.png"), dpi=100)
print("Model stats and tree visual saved.")
