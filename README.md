# Network Intrusion Analytics

A data warehousing and data mining (DWDM) project on the **CIC-IDS-2017** intrusion dataset.
2.8 million network flows are loaded into a PostgreSQL star schema, analysed with OLAP queries,
mined for frequent patterns and classified with an explainable decision tree. The results are
published as a fast static dashboard.

![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=flat&logo=postgresql&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat&logo=python&logoColor=white)
![scikit--learn](https://img.shields.io/badge/scikit--learn-F7931E?style=flat&logo=scikitlearn&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat&logo=vercel&logoColor=white)

### [▶ Live dashboard — network-intrusion-analytics.vercel.app](https://network-intrusion-analytics.vercel.app/)

[![Overview of the dashboard](docs/images/overview.png)](https://network-intrusion-analytics.vercel.app/)

---

## Results

| Metric | Value |
|---|---|
| Flows in the warehouse | 2,827,876 (15 classes: benign + 14 attack types) |
| Decision-tree accuracy | 98.04% |
| Weighted F1 / macro F1 | 0.982 / 0.735 |
| Association rules mined | 200 (confidence ≥ 50%, lift > 1) |
| Attacks verified by all three views | DDoS, DoS Hulk, PortScan |

Metrics come from a held-out 20% test set after removing duplicate flows. Macro F1 is lower than
weighted F1 because a few classes are tiny (Infiltration has 36 flows, Heartbleed 11), so they are
hard to learn and noisy to score.

## How it works

```
 CIC-IDS-2017 CSV ──▶ ETL ──▶ PostgreSQL star schema ──▶ OLAP · mining · ML ──▶ export ──▶ static dashboard
   2.8M flows               fact_traffic + 2 dims        Python stages 2–7       stage 8      React, no server
```

| # | Stage | Technique | Script |
|---|---|---|---|
| 1 | Data warehousing | ETL into a star schema (`fact_traffic`, `dim_time`, `dim_attack`) | `etl/etl_pipeline.py` |
| 2 | Data reduction | Feature ranking by information gain (Random Forest, entropy) | `mining/feature_ranking.py` |
| 3 | OLAP | Slice, dice, drill-down and roll-up over time and attack type | `mining/temporal_analysis.py` |
| 4 | Knowledge discovery | K-Means traffic profiles, Local Outlier Factor anomalies | `mining/knowledge_discovery.py` |
| 5 | Pattern mining | FP-Growth association rules: traffic traits → attack | `mining/association_rules.py` |
| 6 | Classification | CART decision tree with readable IF … THEN rules | `ml/classifiers.py` |
| 7 | Verification | Each attack checked by statistics, mined rules and the classifier | `ml/multiview_summary.py` |
| 8 | Publish | Export the OLAP cube and results for the website | `etl/export_site_data.py` |

**Why the dashboard needs no server:** every OLAP chart is a count over *date × hour × attack*.
Stage 8 pre-aggregates the warehouse into that cube (about 1,200 cells, 42 KB), and the browser runs the
same slice / dice / drill-down / roll-up queries on it. The results match the SQL exactly: the Queries
page shows the SQL next to its result, and the equivalence was checked against PostgreSQL for every
query and filter combination.

## The dashboard

| View | What it shows |
|---|---|
| **Overview** | KPI tiles with sparklines, daily traffic trend, attack types, hourly profile, weakest classes |
| **Data Sources** | Dataset and warehouse details, star schema, table sizes, class distribution |
| **ETL Pipelines** | Status and output files of the eight stages |
| **Queries** | Saved OLAP queries with SQL, chart or table results, date and attack filters |
| **Reports** | Classification, multi-view verification, association rules, feature ranking, clusters |
| **Settings** | Light / dark / system theme, table density, default attack type |

Also: a command palette (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd>), CSV and SVG export on every
table and chart, keyboard navigation, and a responsive layout down to phone width.

![Queries view: SQL next to its result](docs/images/queries.png)

## Project structure

```
├── etl/                 stage 1 (CSV → star schema) and stage 8 (export for the website)
├── mining/              stages 2–5: feature ranking, OLAP, clustering, FP-Growth
├── ml/                  stages 6–7: decision tree, rule extraction, verification
├── common/              shared config, database connection, binning helpers
├── warehouse/           schema and example OLAP SQL
├── scripts/             run_pipeline.ps1 / run_pipeline.bat (runs all eight stages)
├── frontend/            React + Vite dashboard (static)
│   ├── public/data/     published dataset the site reads (written by stage 8)
│   └── src/             views/, components/, lib/ (data layer + in-browser OLAP), styles/
├── docs/                SETUP.md, ARCHITECTURE.md
└── data/                put master_dataset.csv here (not committed)
```

## Quick start

**Just view the dashboard.** The published data is already in the repo, so you only need Node.js 18+:

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
```

**Rebuild everything from the raw data.** This needs PostgreSQL 12+, Python 3.10+ and the dataset:

```bash
cp .env.example .env                     # set your database password
psql -U postgres -c "CREATE DATABASE intrusion_dw_v2;"
python -m venv .venv
.venv\Scripts\activate                   # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
powershell -ExecutionPolicy Bypass -File scripts/run_pipeline.ps1   # or scripts\run_pipeline.bat
```

The pipeline takes about 15–30 minutes, mostly loading the warehouse in stage 1. It finishes by
refreshing `frontend/public/data/`. Full instructions are in [docs/SETUP.md](docs/SETUP.md).

## Deployment

The dashboard is deployed on Vercel at **<https://network-intrusion-analytics.vercel.app/>** and
redeploys automatically on every push to `main`.

The `frontend/` folder is a static site, so it can also be hosted on Netlify or GitHub Pages.
To set up Vercel from scratch: import the repository, set **Root Directory** to `frontend`, and deploy.
`frontend/vercel.json` already contains the build settings, and no environment variables are needed.

To publish new results, re-run the pipeline, then commit `frontend/public/data/` and push.

## Notes and limitations

- **Synthetic time dimension.** The flow export has no reliable timestamps, so `dim_time` places one
  flow per second from 3 July 2017. Hour and day slices show how the data is spread, not when
  attacks really happened.
- **Duplicates.** About 20% of flows are exact duplicates. They stay in the warehouse (they are real
  traffic) but are removed before training so the test score isn't inflated.
- **Snapshot.** The website shows the data from the last pipeline run. It does not query the
  database live.

## Dataset

CIC-IDS-2017, Canadian Institute for Cybersecurity, University of New Brunswick.
Sharafaldin, Lashkari and Ghorbani, *"Toward Generating a New Intrusion Detection Dataset and
Intrusion Traffic Characterization"*, ICISSP 2018.

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
