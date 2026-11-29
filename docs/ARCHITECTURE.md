# Architecture

```
 CIC-IDS-2017 CSV            PostgreSQL warehouse              outputs/ (intermediate)
 ────────────────┐         ┌────────────────────────┐        ┌───────────────────────┐
                 ▼         │ fact_traffic           │  SQL   │ *.json  *.csv  *.png  │
       etl/etl_pipeline.py │ dim_time   dim_attack  │◀──────▶│ stages 2–7            │
                 └────────▶└───────────┬────────────┘        └───────────┬───────────┘
                                       │ cube + stats                    │ results
                                       ▼                                 ▼
                              etl/export_site_data.py  (stage 8, publish)
                                       │
                                       ▼
                       frontend/public/data/*.json, images/   ◀── fetched by the static React site
                                                                   (OLAP queries run in the browser)
```

Three tiers:

1. **Storage.** A PostgreSQL star schema built by the ETL.
2. **Processing.** Python stages that query the warehouse and write results to `outputs/`.
3. **Presentation.** Stage 8 publishes a static dataset that the React dashboard reads. There is no
   application server, so the site can be hosted on any static host (Vercel, Netlify, GitHub Pages).

## Star schema

| Table | Grain / role | Columns |
|---|---|---|
| `fact_traffic` | one row per network flow | `time_id` FK, `attack_id` FK, `flow_duration`, `total_fwd_packets`, `total_backward_packets`, `flow_bytes_per_sec`, `flow_packets_per_sec`, `avg_packet_size`, `direction_ratio` |
| `dim_time` | synthetic timeline (one row per flow) | `time_value`, `hour`, `day`, `month`, `year`, `is_weekend` |
| `dim_attack` | traffic class | `attack_name` (BENIGN + 14 attack types) |

The schema is defined once, in `warehouse/schema_creation.sql`, and the ETL runs that file.
`warehouse/olap_queries.sql` has example slice, drill-down and roll-up queries.

### ETL steps
1. Read the CSV and normalise the column names.
2. Clean the labels (fix the mis-encoded dash in "Web Attack - …", merge the stray `BENIGN-`) and drop rows with missing or infinite values.
3. Derive `avg_packet_size = (fwd bytes + bwd bytes) / packets` and `direction_ratio = fwd / (bwd + 1)`.
4. Build the dimensions, link the surrogate keys and bulk-load the fact table.
5. Check that the loaded row count matches the source, then add indexes.
6. Write `outputs/etl_summary.json`.

## Pipeline stages and outputs

| Stage | Method | Output |
|---|---|---|
| Feature ranking | Random Forest (entropy); mean decrease in impurity = average information gain | `feature_importance.json`, `images/feature_importance.png` |
| OLAP | `GROUP BY` hour / day / attack | `temporal_stats.json` |
| Knowledge discovery | K-Means (k=3, log-scaled features), LOF (5% contamination) | `knowledge_profile.json`, `images/clustering_visual.png` |
| Pattern mining | Quantile binning into Low/Medium/High → FP-Growth (support ≥ 1%) → rules with confidence ≥ 50%, lift > 1, consequent = one attack | `mining_rules.csv` |
| Classification | CART tree, `max_depth=20`, balanced class weights, 300k benign + 300k attack sample, duplicates removed, 80/20 stratified split | `model_stats.json`, `images/model_tree_visual.png` |
| Verification | For each attack: statistical comparison with benign traffic, the top FP-Growth rule, and the top tree paths | `multiview_stats.json` |
| Publish | Pre-aggregates the warehouse into a date × hour × attack cube and copies all results | `frontend/public/data/` |

### Explainable rules
`ml/tree_rules.py` reads the fitted tree directly (`model.tree_`) and turns every root-to-leaf
path into a rule. Repeated tests on the same feature are merged into one range
(`3.5 < total_fwd_packets <= 2680`), so the rule is logically the same as the path, just shorter.
Each rule records how many training flows reach that leaf and how pure the leaf is. The top
five per class are saved.

All sampling is seeded (`setseed` in PostgreSQL, `random_state` in scikit-learn), so runs are reproducible.

## Published data (`frontend/public/data/`)

| File | Contents |
|---|---|
| `manifest.json` | dataset summary, warehouse table stats, pipeline status, export time |
| `cube.json` | OLAP cube: `[date, hour, attack, flows, sum_packet_size, sum_packets_per_sec]` rows (~1,200 cells covering all 2.8M flows) |
| `model.json` | classifier metrics, per-class scores, tree size, top rules per class |
| `verification.json` | three-view verification for every attack |
| `features.json`, `knowledge.json`, `rules.json` | feature ranking, clusters/anomalies, association rules |
| `images/*.png` | charts rendered by the pipeline |

### OLAP in the browser
`frontend/src/data/queries.js` holds the four saved queries (slice by hour, roll-up by day,
drill-down by attack, dice by weekday). `frontend/src/lib/olap.js` evaluates the same aggregation
on the cube, with the same filter semantics (inclusive date range, optional attack). Averages are
exact because the cube stores sums and counts. The results were checked against PostgreSQL for
every query with and without date and attack filters, and they match exactly.

## Frontend (`frontend/src`)

A sidebar app with a hash router (`#/reports/patterns`). No router or state library is used.

| View | Purpose |
|---|---|
| Overview | KPI tiles with sparklines, daily trend, attack types, hourly profile, weakest classes |
| Data Sources | dataset and warehouse details, star schema, table sizes, class distribution |
| ETL Pipelines | status and outputs of the eight stages, run command |
| Queries | saved OLAP queries with SQL, chart/table results evaluated on the cube, filters as parameters |
| Reports | tabs: Classification, Verification, Patterns, Features, Clusters |
| Settings | theme, table density, default attack, snapshot info |

```
App.jsx            shell: sidebar, top bar, view switch, command palette
config/nav.js      views and report tabs (used by the sidebar and the palette)
state/             AppProvider (settings, filters, selected attack, manifest) + useApp()
components/        Sidebar, Topbar, CommandPalette (Ctrl/Cmd+K), FilterBar, DataTable (sort,
                   filter, sticky header, CSV export), Kpi + Sparkline, Panel, ExportMenu
                   (CSV/SVG), CodeBlock, Controls, States (skeleton/empty/error), Lightbox
views/             one file per view; views/reports/ one file per report tab
data/queries.js    the saved OLAP queries (SQL shown in the Queries view)
lib/               data.js (static loaders), olap.js (in-browser OLAP), hash router,
                   formatting, CSV/SVG export, chart settings
hooks/             useResource (async loading with loading/error/retry)
styles/            tokens.css (light + dark palette, type, density), app.css
```

Design rules: neutral base with one accent colour (`--accent`); red, green and amber are used only for
data states; 1px borders instead of shadows; Geist for UI and Geist Mono with tabular figures for numbers.

## Limitations and future work
- The time dimension is synthetic. A production system would use real capture timestamps.
- The website is a snapshot of the last pipeline run, not a live connection to the warehouse.
- Batch only. Streaming ingestion (e.g. Kafka) would allow near-real-time detection.
- Only seven flow measures are used. The full 80-feature CIC export would make the models stronger.
