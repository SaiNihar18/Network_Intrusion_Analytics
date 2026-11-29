# Setup guide

To just look at the results, open the live dashboard: <https://network-intrusion-analytics.vercel.app/>

There are two ways to work with this project locally:

- **View the dashboard.** Needs only Node.js. The published data is already in `frontend/public/data/`.
- **Rebuild the data.** Runs the full pipeline from the raw CSV. Needs PostgreSQL, Python and the dataset.

## View the dashboard

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. To check the production build locally:

```bash
npm run build
npm run preview      # http://localhost:4173
```

## Rebuild the data

### Prerequisites

| Tool | Version | Check |
|---|---|---|
| PostgreSQL | 12 or newer | `psql --version` |
| Python | 3.10 or newer | `python --version` |
| Node.js | 18 or newer | `node --version` |

You also need the dataset at `data/master_dataset.csv` (see [data/README.md](../data/README.md)).

### 1. Database

Start the PostgreSQL service. On Windows, run this in an **administrator** PowerShell
(adjust the version number to match your install):

```powershell
Start-Service postgresql-x64-18
```

Create the database:

```sql
CREATE DATABASE intrusion_dw_v2;
```

### 2. Environment file

```bash
cp .env.example .env
```

Set `DB_PASSWORD` in `.env`, and the other values if they differ from the defaults.

### 3. Python environment

```bash
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
```

The run scripts use `.venv` automatically when it exists.

### 4. Run the pipeline

```powershell
powershell -ExecutionPolicy Bypass -File scripts\run_pipeline.ps1
```

or `scripts\run_pipeline.bat`. To run the stages yourself, use this order (later stages read
earlier outputs):

```bash
python etl/etl_pipeline.py          # 1  rebuild the warehouse (slowest, about 15 min)
python mining/feature_ranking.py    # 2
python mining/temporal_analysis.py  # 3
python mining/knowledge_discovery.py  # 4
python mining/association_rules.py  # 5
python ml/classifiers.py            # 6
python ml/multiview_summary.py      # 7
python etl/export_site_data.py      # 8  publish to frontend/public/data/
```

Stages 1–7 write intermediate results to `outputs/` (not committed). Stage 8 publishes what the
website needs to `frontend/public/data/` (committed).

### 5. Publish

Commit the updated `frontend/public/data/` folder and push. If the site is on Vercel, it redeploys
automatically.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Missing DB_USER, DB_PASSWORD … in .env` | Create `.env` from `.env.example`. |
| `connection refused` on port 5432 | Start the PostgreSQL service (step 1). |
| `database "intrusion_dw_v2" does not exist` | Run the `CREATE DATABASE` command. |
| `No module named 'psycopg2'` | Activate `.venv` or run `pip install -r requirements.txt`. |
| Dashboard says "Dashboard data wasn’t found" | Run stage 8 (`python etl/export_site_data.py`). |
| Dashboard shows old numbers after a rerun | Settings → Reload data, or hard-refresh (Ctrl+Shift+R). |
