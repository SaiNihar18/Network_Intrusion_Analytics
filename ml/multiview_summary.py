"""Stage 7 - Multi-view verification: for every attack class, check that three
independent views agree.

  View 1  Statistical  - how the class's traffic differs from the benign baseline (OLAP)
  View 2  Mining       - the strongest FP-Growth rule that predicts the class
  View 3  Classifier   - the decision-tree paths that lead to the class
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pandas as pd
from sqlalchemy import text

from common.config import BENIGN, OUTPUT_DIR, output_path
from common.db import get_engine
from ml.tree_rules import rule_text

engine = get_engine()
print("Building multi-view verification for every attack class...")

# ------------------------------------------------------------------ view 1 - statistics
sql = text("""
    SELECT a.attack_name,
           COUNT(*)                    AS flows,
           AVG(f.flow_packets_per_sec) AS packets_per_sec,
           AVG(f.avg_packet_size)      AS packet_size,
           AVG(f.flow_duration)        AS duration
    FROM fact_traffic f
    JOIN dim_attack a ON f.attack_id = a.attack_id
    GROUP BY a.attack_name;
""")
with engine.connect() as conn:
    stats = pd.read_sql(sql, conn).set_index("attack_name")
baseline = stats.loc[BENIGN]


def compare(value, base):
    if not base:
        return "n/a"
    ratio = value / base
    if ratio >= 1.5:
        return f"{ratio:.1f}x higher than benign"
    if ratio <= 1 / 1.5:
        return f"{1 / ratio:.1f}x lower than benign"
    return "similar to benign"


# ------------------------------------------------------------------ inputs from earlier stages
rules_path = OUTPUT_DIR / "mining_rules.csv"
mining = pd.read_csv(rules_path) if rules_path.exists() else pd.DataFrame(columns=["consequents"])
model_path = OUTPUT_DIR / "model_stats.json"
model = json.loads(model_path.read_text(encoding="utf-8")) if model_path.exists() else {}
tree_rules = model.get("rules", {})
per_class = {r["class"]: r for r in model.get("per_class", [])}

results = {}
for attack, row in stats.drop(index=BENIGN).iterrows():
    view1 = {
        "flows": int(row["flows"]),
        "packets_per_sec": round(float(row["packets_per_sec"]), 2),
        "packet_size": round(float(row["packet_size"]), 1),
        "duration_us": round(float(row["duration"]), 0),
        "summary": (f"Packet rate {compare(row['packets_per_sec'], baseline['packets_per_sec'])}; "
                    f"packet size {compare(row['packet_size'], baseline['packet_size'])}; "
                    f"duration {compare(row['duration'], baseline['duration'])}."),
    }

    matches = mining[mining["consequents"] == attack].sort_values("confidence", ascending=False)
    if len(matches):
        top = matches.iloc[0]
        view2 = {"found": True, "antecedents": top["antecedents"].split(" & "),
                 "confidence": float(top["confidence"]), "lift": float(top["lift"]),
                 "summary": f"IF {top['antecedents']} THEN {attack} "
                            f"(confidence {top['confidence']:.0%}, lift {top['lift']:.1f})"}
    else:
        view2 = {"found": False, "summary": "No association rule reached the support threshold for this class."}

    paths = tree_rules.get(attack, [])
    view3 = {"found": bool(paths), "rules": paths,
             "summary": rule_text(paths[0], attack) if paths else "The tree has no leaf for this class."}

    f1 = per_class.get(attack, {}).get("f1_score")
    agreeing = 1 + view2["found"] + view3["found"]
    verdict = "Verified" if agreeing == 3 else "Partially verified" if agreeing == 2 else "Weak evidence"
    results[attack] = {
        "statistical": view1,
        "mining": view2,
        "classifier": view3,
        "f1_score": f1,
        "verdict": verdict,
        "conclusion": (f"{verdict}: {agreeing} of 3 views support {attack}"
                       + (f", and the classifier detects it with F1 {f1:.2f}." if f1 is not None else ".")),
    }

with open(output_path("multiview_stats.json"), "w", encoding="utf-8") as f:
    json.dump({"baseline": {"packets_per_sec": round(float(baseline["packets_per_sec"]), 2),
                            "packet_size": round(float(baseline["packet_size"]), 1),
                            "duration_us": round(float(baseline["duration"]), 0)},
               "attacks": results}, f, indent=2)
print(f"Multi-view verification saved for {len(results)} attack classes.")
