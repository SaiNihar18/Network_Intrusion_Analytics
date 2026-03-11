const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

const PROJECT_ROOT = path.join(__dirname, '..');
const OUTPUT_DIR = path.join(PROJECT_ROOT, 'ml_engine', 'outputs');
const FILES = {
    temporal: path.join(OUTPUT_DIR, 'temporal_stats.json'),
    knowledge: path.join(OUTPUT_DIR, 'knowledge_profile.json'),
    model: path.join(OUTPUT_DIR, 'model_stats.json'),
    multiview: path.join(OUTPUT_DIR, 'multiview_stats.json'),
    rules: path.join(OUTPUT_DIR, 'mining_rules.csv'),
    images: PROJECT_ROOT
};

app.use('/images', express.static(FILES.images));

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Pool } = require('pg');

const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT || 5432,
});

const readJson = (filePath) => {
    try {
        if (fs.existsSync(filePath)) {
            return JSON.parse(fs.readFileSync(filePath, 'utf8'));
        }
    } catch (err) { console.error(`Error reading ${filePath}:`, err.message); }
    return null;
};

// ENDPOINTS
app.get('/api/temporal-trends', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                t.hour AS hour_of_day, 
                COUNT(f.fact_id) AS total_traffic,
                SUM(CASE WHEN a.attack_name != 'BENIGN' THEN 1 ELSE 0 END) AS attack_count
            FROM FACT_TRAFFIC f
            JOIN DIM_TIME t ON f.time_id = t.time_id
            JOIN DIM_ATTACK a ON f.attack_id = a.attack_id
            GROUP BY t.hour
            ORDER BY t.hour ASC;
        `);
        res.json({ hourly_trends: result.rows });
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).json({ error: "Database error fetching temporal trends" });
    }
});

app.get('/api/threat-distribution', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                a.attack_name, 
                COUNT(f.fact_id) AS count
            FROM FACT_TRAFFIC f
            JOIN DIM_ATTACK a ON f.attack_id = a.attack_id
            WHERE a.attack_name != 'BENIGN'
            GROUP BY a.attack_name
            ORDER BY count DESC
            LIMIT 10;
        `);
        res.json({ top_attacks: result.rows });
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).json({ error: "Database error fetching threat distribution" });
    }
});

app.get('/api/knowledge-discovery', (req, res) => res.json(readJson(FILES.knowledge) || { error: "Run knowledge_discovery.py" }));
app.get('/api/ml-explanation', (req, res) => {
    const data = readJson(FILES.model);
    if (!data || !data.rules_text) return res.json({ text: "Model not trained." });

    const attack_type = req.query.attack_type;
    let text = data.rules_text;

    if (attack_type && attack_type !== 'All') {
        const lines = text.split('\n');
        const paths = [];
        const currentPath = {};

        function simplifyConditions(conditions) {
            const unique = {};
            conditions.forEach(cond => {
                const feature = cond.split(' ')[0]; // Extract feature name
                unique[feature] = cond; // Overwrite with the latest/tightest condition
            });
            return Object.values(unique).slice(0, 3); // Keep only the top 3 conditions
        }

        for (const line of lines) {
            if (!line.trim()) continue;

            const depth = (line.match(/\|\s+/g) || []).length + (line.match(/\|---/g) || []).length;
            const cond = line.replace(/\|/g, '').replace(/---/g, '').trim();

            currentPath[depth] = cond;

            if (cond.startsWith('class:')) {
                const cls = cond.split(': ')[1];
                if (cls === attack_type) {
                    const pathConditions = [];
                    for (let i = 1; i < depth; i++) {
                        if (currentPath[i]) pathConditions.push(currentPath[i]);
                    }
                    const simplified = simplifyConditions(pathConditions);
                    paths.push("IF " + simplified.join(" AND ") + ` → 🚨 ${cls}`);
                }
            }
        }

        if (paths.length > 0) {
            text = "Dynamic Paths:\n" + paths.slice(0, 3).map(p => `- ${p}`).join('\n');
        } else {
            text = `No specific decision tree rules found for ${attack_type}.`;
        }
    }

    res.json({ text });
});

app.get('/api/phase5/metrics', (req, res) => {
    const data = readJson(FILES.model);
    res.json(data ? data.metrics : { f1_score: "N/A" });
});

app.get('/api/phase5/explanation', (req, res) => {
    const data = readJson(FILES.multiview) || { conclusion: "Run multiview_summary.py" };
    const attack_type = req.query.attack_type;

    if (attack_type && attack_type !== 'All') {
        const modelData = readJson(FILES.model);
        if (modelData && modelData.rules_text) {
            const lines = modelData.rules_text.split('\n');
            const paths = [];
            const currentPath = {};
            function simplifyConditions(conditions) {
                const unique = {};
                conditions.forEach(cond => {
                    const feature = cond.split(' ')[0];
                    unique[feature] = cond;
                });
                return Object.values(unique).slice(0, 3);
            }

            for (const line of lines) {
                if (!line.trim()) continue;
                const depth = (line.match(/\|\s+/g) || []).length + (line.match(/\|---/g) || []).length;
                const cond = line.replace(/\|/g, '').replace(/---/g, '').trim();
                currentPath[depth] = cond;
                if (cond.startsWith('class:')) {
                    const cls = cond.split(': ')[1];
                    if (cls === attack_type) {
                        const pathConditions = [];
                        for (let i = 1; i < depth; i++) {
                            if (currentPath[i]) pathConditions.push(currentPath[i]);
                        }
                        const simplified = simplifyConditions(pathConditions);
                        paths.push("IF " + simplified.join(" AND ") + ` → 🚨 ${cls}`);
                    }
                }
            }
            if (paths.length > 0) {
                data.view3 = "Dynamic Paths:\n" + paths.slice(0, 3).map(p => `- ${p}`).join('\n');
            } else {
                data.view3 = `No specific decision tree rules found for ${attack_type}.`;
            }
        }
    }

    res.json(data);
});
app.get('/api/mining-rules', (req, res) => {
    const results = [];
    if (fs.existsSync(FILES.rules)) {
        fs.createReadStream(FILES.rules).pipe(csv())
            .on('data', (data) => { if (results.length < 10) results.push(data); })
            .on('end', () => res.json(results));
    } else { res.json([]); }
});

app.listen(PORT, () => console.log(`✅ Backend active on Port ${PORT}`));