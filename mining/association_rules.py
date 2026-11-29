"""Stage 5 - Frequent pattern mining: FP-Growth association rules of the form
IF <traffic characteristics> THEN <attack type>.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pandas as pd
from mlxtend.frequent_patterns import association_rules, fpgrowth
from sqlalchemy import text

from common.config import output_path
from common.db import get_engine
from common.features import quantile_bins

ITEM_COLUMNS = {
    "Duration": "flow_duration",
    "Speed": "flow_packets_per_sec",
    "Volume": "total_fwd_packets",
    "ByteRate": "flow_bytes_per_sec",
    "PacketSize": "avg_packet_size",
}
MIN_SUPPORT = 0.01
MIN_CONFIDENCE = 0.5
OUTPUT = output_path("mining_rules.csv")

engine = get_engine()
print("Starting association rule mining (FP-Growth)...")

sql = text(f"""
    SELECT {', '.join('f.' + c for c in ITEM_COLUMNS.values())}, a.attack_name
    FROM fact_traffic f
    JOIN dim_attack a ON f.attack_id = a.attack_id
    WHERE a.attack_name <> 'BENIGN';
""")
with engine.connect() as conn:
    df = pd.read_sql(sql, conn)
print(f"Loaded {len(df):,} attack flows")

# Build the transaction table: one boolean column per item, e.g. "Speed=High".
items = pd.DataFrame({name: quantile_bins(df[col]) for name, col in ITEM_COLUMNS.items()})
items["Attack"] = df["attack_name"]
basket = pd.get_dummies(items, prefix_sep="=").astype(bool)
print(f"{len(basket):,} transactions, {basket.shape[1]} items")

frequent = fpgrowth(basket, min_support=MIN_SUPPORT, use_colnames=True)
print(f"{len(frequent)} frequent itemsets (min support {MIN_SUPPORT})")

columns = ["antecedents", "consequents", "support", "confidence", "lift"]
rules = pd.DataFrame(columns=columns)
if len(frequent) > 1:
    rules = association_rules(frequent, metric="confidence", min_threshold=MIN_CONFIDENCE,
                              num_itemsets=len(frequent))
    # Keep only rules that predict exactly one attack from traffic characteristics.
    is_attack = lambda s: all(i.startswith("Attack=") for i in s)
    has_attack = lambda s: any(i.startswith("Attack=") for i in s)
    rules = rules[rules["consequents"].apply(lambda s: len(s) == 1 and is_attack(s))
                  & ~rules["antecedents"].apply(has_attack)
                  & (rules["lift"] > 1.0)]
    rules = rules.sort_values(["lift", "confidence"], ascending=False).head(200)
    rules["antecedents"] = rules["antecedents"].apply(lambda s: " & ".join(sorted(s)))
    rules["consequents"] = rules["consequents"].apply(lambda s: next(iter(s)).split("=", 1)[1])
    rules = rules[columns].round(4)

rules.to_csv(OUTPUT, index=False)
print(f"{len(rules)} rules saved to {OUTPUT}")
if len(rules):
    print(f"  avg confidence {rules['confidence'].mean():.3f}, max lift {rules['lift'].max():.2f}")
