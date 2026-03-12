import { useEffect, useState } from 'react';
import axios from 'axios';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar
} from 'recharts';
import './App.css';

// --- SUB-COMPONENT: SCHEMA VIEWER ---
const SchemaViewer = () => {
  return (
    <div className="schema-container" style={{ padding: '20px', marginBottom: '30px', background: 'var(--card-bg)', borderRadius: '12px', boxShadow: '0 4px 15px rgba(0,0,0,0.1)' }}>
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-start', gap: '40px', flexWrap: 'wrap' }}>
        <div className="db-table" style={{ border: '2px solid #3498db', borderRadius: '8px', padding: '15px', background: '#eaf6ff', minWidth: '180px' }}>
          <h4 style={{ margin: '0 0 10px 0', color: '#2980b9' }}>DIM_TIME</h4>
          <ul style={{ listStyle: 'none', padding: 0, fontSize: '0.85rem', color: '#333' }}>
            <li style={{ borderBottom: '1px dashed #ccc', paddingBottom: '4px', marginBottom: '4px' }}>🔑 <strong>time_id (PK)</strong></li>
            <li>📅 timestamp</li>
            <li>🕒 hour</li>
            <li>🗓️ day</li>
          </ul>
        </div>
        <div className="db-table" style={{ border: '3px solid #e74c3c', borderRadius: '8px', padding: '20px', background: '#fdedec', minWidth: '240px', boxShadow: '0 4px 10px rgba(231, 76, 60, 0.2)' }}>
          <h3 style={{ margin: '0 0 10px 0', color: '#c0392b', textAlign: 'center' }}>FACT_TRAFFIC</h3>
          <ul style={{ listStyle: 'none', padding: 0, fontSize: '0.9rem', color: '#333' }}>
            <li>🔑 <strong>fact_id (PK)</strong></li>
            <li style={{ color: '#e74c3c' }}>🗝️ time_id (FK)</li>
            <li style={{ color: '#27ae60' }}>🗝️ attack_id (FK)</li>
            <hr style={{ margin: '8px 0', border: '0', borderTop: '1px solid #e6b0aa' }} />
            <li>⏱️ flow_duration</li>
            <li>📦 total_fwd_packets</li>
            <li>📉 flow_bytes_per_sec</li>
            <li>📏 avg_packet_size</li>
            <li>🔄 direction_ratio</li>
          </ul>
        </div>
        <div className="db-table" style={{ border: '2px solid #27ae60', borderRadius: '8px', padding: '15px', background: '#e9f7ef', minWidth: '180px' }}>
          <h4 style={{ margin: '0 0 10px 0', color: '#219150' }}>DIM_ATTACK</h4>
          <ul style={{ listStyle: 'none', padding: 0, fontSize: '0.85rem', color: '#333' }}>
            <li style={{ borderBottom: '1px dashed #ccc', paddingBottom: '4px', marginBottom: '4px' }}>🔑 <strong>attack_id (PK)</strong></li>
            <li>🏷️ attack_name</li>
          </ul>
        </div>
      </div>
      <div style={{ marginTop: '20px', textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
        <span style={{ marginRight: '20px' }}><strong>Architecture:</strong> Star Schema </span>
        <span><strong>ETL Pipeline</strong></span>
      </div>
    </div>
  );
};

// --- SUB-COMPONENT: RULE VIEWER ---
const RuleViewer = ({ text }) => {
  if (!text || text === "Model not trained yet.") return <div style={{ padding: '20px', color: 'var(--text-secondary)' }}>Waiting for Training...</div>;
  return (
    <div className="rule-viewer">
      {text.split('\n').map((line, index) => {
        const indentLevel = (line.match(/\|/g) || []).length;
        let cleanLine = line.replace(/[|\-]/g, '').trim();
        if (!cleanLine) return null;
        const isResult = cleanLine.startsWith('class:');
        const isBenign = cleanLine.includes('BENIGN');
        return (
          <div key={index} className={`rule-row ${isResult ? 'result-row' : 'condition-row'}`} style={{ marginLeft: `${indentLevel * 20}px` }}>
            {isResult ? (
              <span className={`badge ${isBenign ? 'safe' : 'danger'}`}>
                {isBenign ? '🛡️ BENIGN' : `🚨 ${cleanLine.replace('class:', '').trim()}`}
              </span>
            ) : (
              <span className="condition-text">↳ If {cleanLine}</span>
            )}
          </div>
        );
      })}
    </div>
  );
};

function App() {
  const [theme, setTheme] = useState('light');
  const [rules, setRules] = useState([]);
  const [mlText, setMlText] = useState("");
  const [temporalData, setTemporalData] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [explanation, setExplanation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedAttack, setSelectedAttack] = useState('DDoS');
  const [selectedImage, setSelectedImage] = useState(null);
  const API_URL = "http://localhost:5000";

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const fetchBaseData = async () => {
      try {
        const [rulesRes, tempRes, threatRes, metricRes] = await Promise.all([
          axios.get(`${API_URL}/api/mining-rules`),
          axios.get(`${API_URL}/api/temporal-trends`),
          axios.get(`${API_URL}/api/threat-distribution`),
          axios.get(`${API_URL}/api/phase5/metrics`)
        ]);
        setRules(rulesRes.data);
        setTemporalData({
          hourly_trends: tempRes.data.hourly_trends || [],
          top_attacks: threatRes.data.top_attacks || []
        });
        setMetrics(metricRes.data);
      } catch (error) {
        console.error("Backend Error:", error);
      }
    };
    fetchBaseData();
  }, []);

  useEffect(() => {
    const fetchExplainData = async () => {
      try {
        const [mlRes, explainRes] = await Promise.all([
          axios.get(`${API_URL}/api/ml-explanation?attack_type=${selectedAttack}`),
          axios.get(`${API_URL}/api/phase5/explanation?attack_type=${selectedAttack}`)
        ]);
        setMlText(mlRes.data.text);
        setExplanation(explainRes.data);
        setLoading(false);
      } catch (error) {
        console.error("Explanation Error:", error);
        setLoading(false);
      }
    };
    fetchExplainData();
  }, [selectedAttack]);

  const cleanSet = (str) => {
    if (!str) return "";
    return str.replace(/frozenset\({/, "").replace(/}\)/, "").replace(/'/g, "");
  };

  return (
    <div className="dashboard">
      <header className="header">
        <button onClick={toggleTheme} className="theme-toggle">
          {theme === 'light' ? '🌙 Dark' : '☀️ Light'}
        </button>
        <h1>Scalable Network Intrusion Analytics & Mining System</h1>
      </header>

      {selectedImage && (
        <div className="modal-overlay" onClick={() => setSelectedImage(null)}>
          <div className="modal-content"><span className="close-btn">&times;</span><img src={selectedImage} alt="Zoom" /></div>
        </div>
      )}

      {loading ? (
        <div style={{ marginTop: '50px', textAlign: 'center' }}><h2>🚀 Loading Data Warehouse...</h2></div>
      ) : (
        <div className="container">

          {/* PHASE 1: ARCHITECTURE (Review 1)
          */}
          <section className="card">
            <h2 style={{ borderBottom: '2px solid var(--accent-primary)', paddingBottom: '10px' }}>
              🗄️ Phase 1: Architecture & Data Modeling
            </h2>
            <p className="description"><strong>Objective:</strong> Establish a Multidimensional Data Model (Star Schema) and perform ETL.</p>
            <SchemaViewer />
          </section>

          {/* PHASE 2a: ANALYTICS (Review 2 - Part A)
          */}
          <section className="card">
            <h2 style={{ borderBottom: '2px solid var(--accent-primary)', paddingBottom: '10px' }}>
              📅 Phase 2a: OLAP Analytics
            </h2>
            <p className="description"><strong>Objective:</strong> Perform Slice & Dice operations on the Fact Table.</p>
            <div className="charts-container" style={{ marginTop: '20px' }}>
              <div className="chart-box">
                <h3>🕒 Slice: 24-Hour Trends</h3>
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={temporalData?.hourly_trends}>
                    <CartesianGrid stroke="var(--border-color)" />
                    <XAxis dataKey="hour_of_day" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="attack_count" stroke="var(--accent-primary)" strokeWidth={3} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="chart-box">
                <h3>⚠️ Drill-Down: Threat Distribution</h3>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={temporalData?.top_attacks}>
                    <CartesianGrid stroke="var(--border-color)" />
                    <XAxis dataKey="attack_name" tick={{ fontSize: 10 }} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="var(--accent-danger)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* PHASE 2b: MINING (Review 2 - Part B)
          */}
          <section className="card">
            <h2 style={{ borderBottom: '2px solid var(--accent-primary)', paddingBottom: '10px' }}>
              ⛏️ Phase 2b: Frequent Pattern Mining
            </h2>
            <p className="description"><strong>Objective:</strong> Discover Association Rules using <strong>FP-Growth Algorithm</strong>.</p>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Antecedents (If)</th>
                    <th>Consequents (Then)</th>
                    <th>Confidence</th>
                    <th>Lift Score</th>
                  </tr>
                </thead>
                <tbody>
                  {/* REVERTED: Removed .slice() to show all rules */}
                  {rules.length > 0 ? (
                    rules.map((rule, index) => (
                      <tr key={index}>
                        <td>{cleanSet(rule.antecedents)}</td>
                        <td><span className="badge danger">{cleanSet(rule.consequents)}</span></td>
                        <td>{(parseFloat(rule.confidence) * 100).toFixed(1)}%</td>
                        <td style={{ color: 'var(--accent-success)', fontWeight: 'bold' }}>{parseFloat(rule.lift).toFixed(2)}x</td>
                      </tr>
                    ))
                  ) : <tr><td colSpan="4" style={{ textAlign: 'center', padding: '20px' }}>Running FP-Growth Algorithm...</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          {/* PHASE 3a: REDUCTION (Review 3 - Part A)
          */}
          <section className="card">
            <h2 style={{ borderBottom: '2px solid var(--accent-primary)', paddingBottom: '10px' }}>
              📊 Phase 3a: Data Reduction
            </h2>
            <div className="ml-container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <p className="description" style={{ maxWidth: '800px', marginBottom: '20px', textAlign: 'center' }}>
                Information Gain was used to rank features based on their importance for classification.
                The attribute <strong>total_fwd_packets</strong> achieved the highest score (0.35), indicating it provides the most information for distinguishing attack traffic.
              </p>
              <div className="image-box clickable" onClick={() => setSelectedImage('/images/feature_importance.png')}>
                <img src="/images/feature_importance.png" alt="Feature Importance" style={{ maxHeight: '400px', width: 'auto', borderRadius: '8px' }}
                  onError={(e) => { e.target.style.display = 'none' }} />
              </div>
            </div>
          </section>

          {/* PHASE 3b: INDUCTION (Review 3 - Part B)
          */}
          <section className="card">
            <h2 style={{ borderBottom: '2px solid var(--accent-primary)', paddingBottom: '10px' }}>
              🌲 Phase 3b: Decision Tree Induction
            </h2>
            <div className="ml-container">
              <div className="ml-visual clickable" onClick={() => setSelectedImage('/images/model_tree_visual.png')}>
                <h3>Tree Visualization</h3>
                <img src="/images/model_tree_visual.png" alt="Tree" />
              </div>
              <div className="ml-text">
                <h3>Induced Classification Rules
                  <select
                    value={selectedAttack}
                    onChange={(e) => setSelectedAttack(e.target.value)}
                    style={{ marginLeft: '15px', padding: '5px', fontSize: '14px', borderRadius: '4px' }}
                  >
                    <option value="DDoS">DDoS</option>
                    <option value="PortScan">PortScan</option>
                    <option value="Bot">Bot</option>
                  </select>
                </h3>
                <RuleViewer text={mlText} />
                <div style={{ marginTop: '15px', padding: '10px', background: 'var(--card-bg-secondary, #f8f9fa)', borderRadius: '6px', fontSize: '0.9rem', border: '1px solid var(--border-color)' }}>
                  <h4 style={{ margin: '0 0 8px 0', color: 'var(--text-primary)' }}>🏷️ Feature Legend</h4>
                  <ul style={{ margin: 0, paddingLeft: '20px', color: 'var(--text-secondary)' }}>
                    <li><strong>total_fwd_packets</strong> = Packet Volume</li>
                    <li><strong>flow_packets_per_sec</strong> = Traffic Rate</li>
                    <li><strong>flow_duration</strong> = Connection Length</li>
                  </ul>
                </div>
                <div style={{ marginTop: '15px', fontStyle: 'italic', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  💡 <strong>Interpretation:</strong> High packet rates combined with specific flow durations indicate volumetric attack behavior typical of DDoS traffic.
                </div>
              </div>
            </div>
          </section>

          {/* PHASE 4: VALIDATION (Final Review)
          */}
          {false && metrics && explanation && (
            <section className="card phase5-card">
              <h2 style={{ borderBottom: '2px solid #fff', paddingBottom: '10px', color: '#fff' }}>
                🔹 Phase 4: Model Validation & Multi-View Intrusion Verification
              </h2>
              <div className="metrics-grid">
                <div className="metric-box success">
                  <div className="metric-label">F1-Score</div>
                  <div className="metric-value">{metrics.f1_score}</div>
                </div>
                <div className="metric-box info">
                  <div className="metric-label">Precision</div>
                  <div className="metric-value">{metrics.precision}</div>
                </div>
                <div className="metric-box warning">
                  <div className="metric-label">Recall</div>
                  <div className="metric-value">{metrics.recall}</div>
                </div>
                <div className="metric-box">
                  <div className="metric-label">Accuracy</div>
                  <div className="metric-value">{metrics.accuracy}</div>
                </div>
              </div>

              <div className="multiview-box" style={{ marginTop: '20px' }}>
                <h3 style={{ textAlign: 'center', marginBottom: '15px' }}>🔍 Multi-View Intrusion Verification</h3>
                {/* 
                   * OLAP SQL Aggregation Endpoints:
                   * The application now securely queries standard OLAP aggregations off the 
                   * backend PostgreSQL Star Schema using Node.js pool connections.
                   * 
                   * Dynamic ML Rules:
                   * The view3 logic below is no longer statically hardcoded. It is dynamically
                   * parsed using a custom Python script traversing sklearn's export_text format 
                   * output to derive true explainability paths for each requested attack class.
                   */}
                <div className="view-row"><span className="view-icon">📊</span> <p><strong>Statistical View:</strong> {explanation.view1}</p></div>
                <div className="view-row"><span className="view-icon">🔗</span> <p><strong>Mining View:</strong> {explanation.view2}</p></div>
                <div className="view-row"><p style={{ whiteSpace: "pre-wrap" }}><strong>🌲 Decision Logic:</strong> {explanation.view3}</p></div>
                <div className="view-conclusion">✅ <strong>CONCLUSION:</strong> {explanation.conclusion}</div>
              </div>
            </section>
          )}

        </div>
      )}
    </div>
  );
}

export default App;