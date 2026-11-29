@echo off
REM Runs the full DWDM pipeline: ETL -> OLAP -> mining -> model -> verification -> publish.
setlocal
cd /d "%~dp0.."

REM Prefer the project's virtual environment; fall back to python on PATH.
set "PY=%CD%\.venv\Scripts\python.exe"
if not exist "%PY%" (
    where python >nul 2>&1 || (echo Python was not found. Create the venv: python -m venv .venv & exit /b 1)
    set "PY=python"
)
echo Using %PY%
if not exist ".env" (echo .env not found. Copy .env.example to .env and fill it in. & exit /b 1)

call :step 1 "ETL - build the star schema"        etl\etl_pipeline.py           || exit /b 1
call :step 2 "Feature ranking (information gain)" mining\feature_ranking.py     || exit /b 1
call :step 3 "OLAP temporal analysis"             mining\temporal_analysis.py   || exit /b 1
call :step 4 "Knowledge discovery (K-Means, LOF)" mining\knowledge_discovery.py || exit /b 1
call :step 5 "Association rules (FP-Growth)"      mining\association_rules.py   || exit /b 1
call :step 6 "Decision tree classifier"           ml\classifiers.py             || exit /b 1
call :step 7 "Multi-view verification"            ml\multiview_summary.py       || exit /b 1
call :step 8 "Publish dashboard data"             etl\export_site_data.py       || exit /b 1

echo.
echo Pipeline complete. Website data updated in frontend\public\data\.
echo Next:  cd frontend ^&^& npm run dev   then open http://localhost:5173
echo        To update the live site, commit frontend\public\data and push.
exit /b 0

:step
echo.
echo [%1/8] %~2
"%PY%" %3
if errorlevel 1 (echo FAILED: %~2 & exit /b 1)
exit /b 0
