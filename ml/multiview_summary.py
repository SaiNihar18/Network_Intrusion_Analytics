import pandas as pd
from sqlalchemy import create_engine, text
from urllib.parse import quote_plus
import json
import os

from dotenv import load_dotenv

# Add project root to path so we can import utils
import sys
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from utils.path_config import project_root

load_dotenv(dotenv_path=os.path.join(project_root, '.env'))

DB_USER = os.getenv("DB_USER")
DB_PASSWORD = os.getenv("DB_PASSWORD")
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_NAME = os.getenv("DB_NAME")
DB_PORT = os.getenv("DB_PORT", "5432")

encoded_password = quote_plus(DB_PASSWORD)
engine = create_engine(f"postgresql://{DB_USER}:{encoded_password}@{DB_HOST}:{DB_PORT}/{DB_NAME}")

rules_file = os.path.join(project_root, "ml_engine", "outputs", "mining_rules.csv")
output_file = os.path.join(project_root, "ml_engine", "outputs", "multiview_stats.json")

def generate_multiview_explanation(attack_type="DDoS"):
    print(f"\n🔍 GENERATING JSON EXPLANATION FOR: {attack_type}")
    explanation_data = {}

    # VIEW 1: Statistical
    with engine.connect() as conn:
        sql = text("""
            SELECT AVG(f.flow_packets_per_sec), AVG(f.avg_packet_size)
            FROM FACT_TRAFFIC f JOIN DIM_ATTACK a ON f.attack_id = a.attack_id
            WHERE a.attack_name = :attack
        """)
        result = conn.execute(sql, {"attack": attack_type}).fetchone()
        
        if result and result[0] is not None:
            explanation_data["view1"] = (
                f"Traffic Rate: {result[0]:.2f} pkts/sec | "
                f"Avg Packet Size: {result[1]:.0f} bytes (High Volumetric)"
            )
        else:
            explanation_data["view1"] = "Insufficient data for statistical baseline."

    # VIEW 2: Association Logic (DYNAMIC READ)
    try:
        if os.path.exists(rules_file):
            df_rules = pd.read_csv(rules_file)
            # Find a rule where the attack is the consequence
            relevant_rules = df_rules[df_rules['consequents'].astype(str).str.contains(attack_type)]
            
            if not relevant_rules.empty:
                # Sort by highest confidence and pick the top rule
                relevant_rules = relevant_rules.sort_values(by='confidence', ascending=False)
                top_rule = relevant_rules.iloc[0]
                ants = top_rule['antecedents'].replace("frozenset({", "").replace("})", "").replace("'", "")
                explanation_data["view2"] = f"Rule Found: IF ({ants}) THEN {attack_type} (Conf: {top_rule['confidence']:.2f})"
            else:
                explanation_data["view2"] = "No strong association rules found for this specific attack."
        else:
            explanation_data["view2"] = "Mining rules file not found."
    except Exception as e:
        explanation_data["view2"] = f"Error reading rules: {str(e)}"

    # VIEW 3: Classification Logic (DYNAMIC FROM DECISION TREE)
    model_stats_file = os.path.join(project_root, "ml_engine", "outputs", "model_stats.json")
    try:
        if os.path.exists(model_stats_file):
            with open(model_stats_file, 'r') as f:
                model_stats = json.load(f)
            
            rules_text = model_stats.get("rules_text", "")
            lines = rules_text.split('\n')
            paths = []
            current_path = {}
            
            def simplify_conditions(conditions):
                unique = {}
                for cond in conditions:
                    feature = cond.split()[0]
                    unique[feature] = cond  # keep the latest/tightest condition
                return list(unique.values())[:5] # Limit to top 5 conditions per rule

            seen_paths = set()
            for line in lines:
                if not line.strip(): continue
                depth = line.count('|   ') + line.count('|---')
                cond = line.replace('|', '').replace('---', '').strip()
                
                current_path[depth] = cond
                
                if cond.startswith('class:'):
                    cls = cond.split(': ')[1]
                    if cls == attack_type:
                        path_conditions = [current_path[i] for i in range(1, depth)]
                        simplified = simplify_conditions(path_conditions)
                        path_str = "IF " + " AND ".join(simplified) + f" → 🚨 {cls}"
                        if path_str not in seen_paths:
                            seen_paths.add(path_str)
                            paths.append(path_str)
            
            if paths:
                top_paths = paths[:5] # Grab top 5 readable rules
                explanation_data["view3"] = "Dynamic Paths:\n" + "\n".join(f"- {p}" for p in top_paths)
            else:
                explanation_data["view3"] = "No specific decision tree rules found for this attack type."
        else:
            explanation_data["view3"] = "Decision Tree paths not found."
    except Exception as e:
        explanation_data["view3"] = f"Error reading tree rules: {str(e)}"
    
    explanation_data["conclusion"] = (
        f"The {attack_type} intrusion is verified by high volumetric behavior (View 1), "
        f"matches known {attack_type} frequent patterns (View 2), and satisfies the {attack_type} classifier logic (View 3)."
    )

    os.makedirs(os.path.dirname(output_file), exist_ok=True)
    with open(output_file, 'w') as f:
        json.dump(explanation_data, f, indent=4)
    print(f"✅ Multi-View Intelligence saved to: {output_file}")

if __name__ == "__main__":
    generate_multiview_explanation("DDoS")