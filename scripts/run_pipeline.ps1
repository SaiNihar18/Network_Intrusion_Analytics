# Runs the full DWDM pipeline: ETL -> OLAP -> mining -> model -> verification -> publish.
# Usage (from anywhere):  powershell -ExecutionPolicy Bypass -File scripts\run_pipeline.ps1

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host ""
Write-Host "=== DWDM Network Intrusion Analysis - full pipeline ===" -ForegroundColor Cyan

# Prefer the project's virtual environment; fall back to python on PATH.
$python = Join-Path $root ".venv\Scripts\python.exe"
if (-not (Test-Path $python)) {
    if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
        Write-Host "Python was not found. Create the venv: python -m venv .venv" -ForegroundColor Red
        exit 1
    }
    $python = "python"
    Write-Host "No .venv found - using python from PATH." -ForegroundColor Yellow
}
Write-Host ("Using {0}" -f $python)
if (-not (Test-Path ".env")) {
    Write-Host ".env not found. Copy .env.example to .env and fill in your database settings." -ForegroundColor Red
    exit 1
}

$steps = @(
    @{ name = "ETL - build the star schema";            script = "etl/etl_pipeline.py" },
    @{ name = "Feature ranking (information gain)";     script = "mining/feature_ranking.py" },
    @{ name = "OLAP temporal analysis";                 script = "mining/temporal_analysis.py" },
    @{ name = "Knowledge discovery (K-Means, LOF)";     script = "mining/knowledge_discovery.py" },
    @{ name = "Association rules (FP-Growth)";          script = "mining/association_rules.py" },
    @{ name = "Decision tree classifier";               script = "ml/classifiers.py" },
    @{ name = "Multi-view verification";                script = "ml/multiview_summary.py" },
    @{ name = "Publish dashboard data";                 script = "etl/export_site_data.py" }
)

$i = 0
$timer = [Diagnostics.Stopwatch]::StartNew()
foreach ($step in $steps) {
    $i++
    Write-Host ""
    Write-Host ("[{0}/{1}] {2}" -f $i, $steps.Count, $step.name) -ForegroundColor Cyan
    & $python $step.script
    if ($LASTEXITCODE -ne 0) {
        Write-Host ("FAILED: {0} (exit code {1})" -f $step.name, $LASTEXITCODE) -ForegroundColor Red
        exit $LASTEXITCODE
    }
}

Write-Host ""
Write-Host ("Pipeline complete in {0:mm\:ss}." -f $timer.Elapsed) -ForegroundColor Green
Write-Host "Website data updated in frontend/public/data/."
Write-Host "Next:  cd frontend; npm run dev   then open http://localhost:5173"
Write-Host "       To update the live site, commit frontend/public/data and push."
