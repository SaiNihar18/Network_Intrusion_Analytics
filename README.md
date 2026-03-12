
# Historical Cyber Intrusion Analysis & Explainable AI (XAI) 🛡️

![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)

A comprehensive, end-to-end intelligence system that integrates Data Warehousing, OLAP, Data Mining, and Explainable Machine Learning to analyze and detect historical cyber threats. 

Processing over **2.8 million network flow records** (CIC-IDS-2017), this system categorizes 15 distinct attack classes with **99.98% accuracy** and dynamically translates complex Decision Tree mathematics into human-readable logic rules for security analysts.



## ✨ Key Features
* **Star Schema Data Warehouse:** Highly structured PostgreSQL database designed for massive historical network data and high-speed analytical querying.
* **OLAP Analytics:** Real-time slice-and-dice aggregations to uncover temporal threat trends across 24-hour cycles.
* **Frequent Pattern Mining:** Utilizes the FP-Growth algorithm to map hidden association rules between network characteristics and specific attack vectors.
* **Explainable AI (XAI):** A custom Node.js backend parsing engine that extracts, simplifies, and translates Scikit-Learn Decision Tree boundaries into intuitive `IF... THEN...` rules on the fly.
* **Model Validation & Multi-View Intrusion Verification:** Tri-fold validation methodology combining Statistical baselines, Mining rules, and explicit Decision Logic to thoroughly verify each attack.

## 🏗️ System Architecture



1. **Storage Tier:** PostgreSQL Data Warehouse centralizing data in a `FACT_TRAFFIC` table supported by `DIM_ATTACK` and `DIM_TIME` dimensions.
2. **Middleware Tier:** * **Python:** Handles ETL, Information Gain feature reduction, FP-Growth, and CART model training.
   * **Node.js (Express):** Executes OLAP queries and runs a custom regex parsing engine to simplify dynamic tree rules.
3. **Presentation Tier:** A React.js (Vite) Single Page Application utilizing Recharts for visualization and custom components for the XAI Logic View.

## 🧮 Machine Learning & Dimensionality Reduction
To combat the curse of dimensionality, features were ranked using Entropy and Information Gain. 
For instance, `total_fwd_packets` (Packet Volume) achieved the highest importance score (0.35) for classifying threats.

$$H(S) = - \sum_{i=1}^{c} p_i \log_2(p_i)$$
$$IG(S, A) = H(S) - \sum_{v \in Values(A)} \frac{|S_v|}{|S|} H(S_v)$$

The final Decision Tree leverages stratified sampling and class weight balancing to natively construct deep logical rule sets that accurately identify both majority and minority intrusion classes.

## 🚀 Getting Started

### Prerequisites
* PostgreSQL (v12+)
* Python (3.8+)
* Node.js (v18+)

### 1. Database Setup
Create a new PostgreSQL database:
```sql
CREATE DATABASE intrusion_dw_v2;

```

### 2. Environment Variables

Create a `.env` file in the root directory to secure your credentials:

```env
DB_USER=postgres
DB_PASSWORD=your_secure_password
DB_HOST=localhost
DB_PORT=5432
DB_NAME=intrusion_dw_v2

```

### 3. Python Environment & ETL

Install dependencies and build the Data Warehouse:

```bash
pip install pandas scikit-learn psycopg2-binary python-dotenv
python etl/etl_pipeline.py

```

### 4. Train Models & Mine Patterns

Generate the temporal data, frequent patterns, and ML rules:

```bash
python mining/temporal_analysis.py
python mining/knowledge_discovery.py
python mining/feature_ranking.py
python ml/classifiers.py
python ml/multiview_summary.py

```

### 5. Start the Application

**Terminal 1 (Backend):**

```bash
cd backend
npm install
node index.js

```

**Terminal 2 (Frontend):**

```bash
cd frontend
npm install
npm run dev

```

Navigate to the provided localhost link to view the dashboard!

## 📊 Results

* **Processed Records:** 2,827,876
* **Classes Detected:** 15 / 15
* **Accuracy:** 94.77%
* **F1-Score / Precision:** 0.9579 / 0.97

## 🔮 Future Scope

* **Real-Time Stream Processing:** Transitioning ETL batch logic toward Apache Kafka for real-time intrusion prevention.
* **Deep Learning Interpretability:** Applying SHAP architectures to integrate Artificial Neural Networks (ANNs) into the XAI visualization UI.

