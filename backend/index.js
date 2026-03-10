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
const FILES = {
    temporal: path.join(PROJECT_ROOT, 'temporal_stats.json'),
    knowledge: path.join(PROJECT_ROOT, 'knowledge_profile.json'),
    model: path.join(PROJECT_ROOT, 'model_stats.json'),
    multiview: path.join(PROJECT_ROOT, 'multiview_stats.json'),
    rules: path.join(PROJECT_ROOT, 'mining_rules.csv'),
    images: PROJECT_ROOT 
};

app.use('/images', express.static(FILES.images));

const readJson = (filePath) => {
    try {
        if (fs.existsSync(filePath)) {
            return JSON.parse(fs.readFileSync(filePath, 'utf8'));
        }
    } catch (err) { console.error(`Error reading ${filePath}:`, err.message); }
    return null;
};

// ENDPOINTS
app.get('/api/temporal-trends', (req, res) => res.json(readJson(FILES.temporal) || { error: "Run temporal_analysis.py" }));
app.get('/api/knowledge-discovery', (req, res) => res.json(readJson(FILES.knowledge) || { error: "Run knowledge_discovery.py" }));
app.get('/api/ml-explanation', (req, res) => {
    const data = readJson(FILES.model);
    res.json({ text: data ? data.rules_text : "Model not trained." });
});
app.get('/api/phase5/metrics', (req, res) => {
    const data = readJson(FILES.model);
    res.json(data ? data.metrics : { f1_score: "N/A" });
});
app.get('/api/phase5/explanation', (req, res) => res.json(readJson(FILES.multiview) || { conclusion: "Run multiview_summary.py" }));
app.get('/api/mining-rules', (req, res) => {
    const results = [];
    if (fs.existsSync(FILES.rules)) {
        fs.createReadStream(FILES.rules).pipe(csv())
          .on('data', (data) => { if(results.length < 10) results.push(data); })
          .on('end', () => res.json(results));
    } else { res.json([]); }
});

app.listen(PORT, () => console.log(`✅ Backend active on Port ${PORT}`));