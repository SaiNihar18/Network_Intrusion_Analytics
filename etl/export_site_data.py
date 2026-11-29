"""Stage 8 - Publish: export everything the dashboard needs as static files.

Writes frontend/public/data/, which the website reads directly, so the site can be
hosted anywhere (Vercel, Netlify, GitHub Pages) without a server or database:

  manifest.json      dataset summary, warehouse stats, pipeline status
  cube.json          OLAP cube: flows by date x hour x attack (the browser runs the
                     slice / dice / drill-down / roll-up queries on this)
  model.json         classifier metrics, per-class scores and rules
  verification.json  multi-view verification for every attack
  features.json      feature ranking
  knowledge.json     clusters and anomalies
  rules.json         association rules
  images/*.png       charts rendered by the pipeline
"""
import csv
import json
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pandas as pd
from sqlalchemy import text

from common.config import IMAGES_DIR, OUTPUT_DIR, PROJECT_ROOT, env
from common.db import get_engine

SITE_DIR = PROJECT_ROOT / "frontend" / "public" / "data"

# Pipeline stages shown on the ETL Pipelines page, in run order.
STAGES = [
    ("etl", "Build star schema", "ETL", "etl/etl_pipeline.py",
     "Clean the CSV, derive features, load dimensions and the fact table.", ["etl_summary.json"]),
    ("features", "Feature ranking", "Reduction", "mining/feature_ranking.py",
     "Rank flow measures by information gain.", ["feature_importance.json", "images/feature_importance.png"]),
    ("olap", "OLAP snapshot", "OLAP", "mining/temporal_analysis.py",
     "Aggregate flows by hour, day and attack type.", ["temporal_stats.json"]),
    ("discovery", "Clustering & anomalies", "Mining", "mining/knowledge_discovery.py",
     "K-Means traffic profiles and Local Outlier Factor.", ["knowledge_profile.json", "images/clustering_visual.png"]),
    ("patterns", "Association rules", "Mining", "mining/association_rules.py",
     "FP-Growth rules from traffic traits to attack type.", ["mining_rules.csv"]),
    ("model", "Decision tree", "ML", "ml/classifiers.py",
     "Train and evaluate the classifier, export rules.", ["model_stats.json", "images/model_tree_visual.png"]),
    ("verify", "Multi-view verification", "ML", "ml/multiview_summary.py",
     "Cross-check each attack across three views.", ["multiview_stats.json"]),
]

CUBE_SQL = text("""
    SELECT LEFT(t.time_value, 10)                 AS date,
           t.hour                                 AS hour,
           a.attack_name                          AS attack,
           COUNT(*)::bigint                       AS flows,
           SUM(f.avg_packet_size)::float          AS sum_packet_size,
           SUM(f.flow_packets_per_sec)::float     AS sum_packets_per_sec
    FROM fact_traffic f
    JOIN dim_time   t ON f.time_id   = t.time_id
    JOIN dim_attack a ON f.attack_id = a.attack_id
    GROUP BY 1, 2, 3
    ORDER BY 1, 2, 3;
""")

TABLES_SQL = text("""
    SELECT relname AS name, n_live_tup::bigint AS rows, pg_total_relation_size(relid)::bigint AS bytes
    FROM pg_stat_user_tables ORDER BY relname;
""")


def read_output(name):
    path = OUTPUT_DIR / name
    if not path.exists():
        sys.exit(f"Missing outputs/{name}. Run the earlier pipeline stages first.")
    return json.loads(path.read_text(encoding="utf-8"))


def write(name, data):
    with open(SITE_DIR / name, "w", encoding="utf-8") as f:
        json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
    return (SITE_DIR / name).stat().st_size


def file_info(name):
    path = OUTPUT_DIR / name
    if not path.exists():
        return {"name": name, "exists": False}
    stat = path.stat()
    return {"name": name, "exists": True, "bytes": stat.st_size,
            "modified": datetime.fromtimestamp(stat.st_mtime, timezone.utc).isoformat(timespec="seconds")}


def main():
    SITE_DIR.mkdir(parents=True, exist_ok=True)
    (SITE_DIR / "images").mkdir(exist_ok=True)
    engine = get_engine()

    # ------------------------------------------------------------ OLAP cube
    print("Building OLAP cube (date x hour x attack)...")
    with engine.connect() as conn:
        cube = pd.read_sql(CUBE_SQL, conn)
        tables = pd.read_sql(TABLES_SQL, conn)
        db_bytes = conn.execute(text("SELECT pg_database_size(current_database())")).scalar()

    dates = sorted(cube["date"].unique())
    attacks = sorted(cube["attack"].unique())
    d_idx = {d: i for i, d in enumerate(dates)}
    a_idx = {a: i for i, a in enumerate(attacks)}
    cube_rows = [
        [d_idx[r.date], int(r.hour), a_idx[r.attack], int(r.flows), round(r.sum_packet_size, 2), round(r.sum_packets_per_sec, 2)]
        for r in cube.itertuples(index=False)
    ]
    sizes = {"cube.json": write("cube.json", {
        "columns": ["date", "hour", "attack", "flows", "sum_packet_size", "sum_packets_per_sec"],
        "dates": dates,
        "attacks": attacks,
        "rows": cube_rows,
    })}
    print(f"  {len(cube_rows):,} cube cells covering {int(cube['flows'].sum()):,} flows")

    # ------------------------------------------------------------ analysis results
    model = read_output("model_stats.json")
    model.pop("rules_text", None)
    sizes["model.json"] = write("model.json", model)
    sizes["verification.json"] = write("verification.json", read_output("multiview_stats.json"))
    sizes["features.json"] = write("features.json", read_output("feature_importance.json"))
    sizes["knowledge.json"] = write("knowledge.json", read_output("knowledge_profile.json"))

    with open(OUTPUT_DIR / "mining_rules.csv", encoding="utf-8") as f:
        rules = [{
            "antecedents": [i for i in r["antecedents"].split(" & ") if i],
            "consequent": r["consequents"],
            "support": float(r["support"]),
            "confidence": float(r["confidence"]),
            "lift": float(r["lift"]),
        } for r in csv.DictReader(f)]
    sizes["rules.json"] = write("rules.json", rules)

    for png in IMAGES_DIR.glob("*.png"):
        shutil.copy2(png, SITE_DIR / "images" / png.name)

    # ------------------------------------------------------------ manifest
    etl = read_output("etl_summary.json")
    end = datetime.fromisoformat(etl["timeline_start"]) + pd.Timedelta(seconds=etl["total_records"] - 1)
    pipeline = []
    for sid, name, kind, script, description, outputs in STAGES:
        files = [file_info(o) for o in outputs]
        times = sorted(f["modified"] for f in files if f["exists"])
        pipeline.append({
            "id": sid, "name": name, "kind": kind, "script": script, "description": description,
            "outputs": files,
            "status": "complete" if all(f["exists"] for f in files) else "partial" if times else "missing",
            "last_run": times[-1] if times else None,
        })

    generated = datetime.now(timezone.utc).isoformat(timespec="seconds")
    pipeline.append({
        "id": "publish", "name": "Publish dashboard data", "kind": "Export", "script": "etl/export_site_data.py",
        "description": "Export the OLAP cube and results for the static website.",
        "outputs": [{"name": f"site/{k}", "exists": True, "bytes": v, "modified": generated} for k, v in sizes.items()],
        "status": "complete", "last_run": generated,
    })

    manifest = {
        "generated_at": generated,
        "summary": {
            **{k: etl[k] for k in ("total_records", "attack_records", "class_count", "attack_classes", "class_counts")},
            "timeline_start": etl["timeline_start"],
            "timeline_end": end.isoformat(),
            "timeline_synthetic": etl.get("timeline_synthetic", True),
            "metrics": model.get("metrics"),
        },
        "warehouse": {
            "engine": "PostgreSQL",
            "database": env("DB_NAME"),
            "database_bytes": int(db_bytes),
            "tables": [{"name": r.name, "rows": int(r.rows), "bytes": int(r.bytes)} for r in tables.itertuples()],
        },
        "pipeline": pipeline,
    }
    write("manifest.json", manifest)

    total = sum((SITE_DIR / n).stat().st_size for n in [*sizes, "manifest.json"])
    print(f"Dashboard data written to {SITE_DIR.relative_to(PROJECT_ROOT)} ({total / 1024:.0f} KB of JSON)")


if __name__ == "__main__":
    main()
