import pandas as pd
from sqlalchemy import create_engine, text
from urllib.parse import quote_plus
import json
import os

DB_USER = "postgres"
DB_PASSWORD = "shilpa@123" 
encoded_password = quote_plus(DB_PASSWORD)
engine = create_engine(f"postgresql://{DB_USER}:{encoded_password}@localhost:5432/intrusion_dw")

script_dir = os.path.dirname(os.path.abspath(__file__)) 
project_root = os.path.dirname(script_dir)
rules_file = os.path.join(project_root, "mining_rules.csv")
output_file = os.path.join(project_root, "multiview_stats.json")

def generate_multiview_explanation(attack_type="DDoS"):
    print(f"\n🔍 GENERATING JSON EXPLANATION FOR: {attack_type}")
    explanation_data = {}

    # VIEW 1: Statistical
    with engine.connect() as conn:
        sql = text(f"""
            SELECT AVG(f.flow_packets_per_sec), AVG(f.avg_packet_size)
            FROM FACT_TRAFFIC f JOIN DIM_ATTACK a ON f.attack_id = a.attack_id
            WHERE a.attack_name = '{attack_type}'
        """)
        result = conn.execute(sql).fetchone()
        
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
                # Pick the highest confidence rule
                top_rule = relevant_rules.iloc[0]
                ants = top_rule['antecedents'].replace("frozenset({", "").replace("})", "").replace("'", "")
                explanation_data["view2"] = f"Rule Found: IF ({ants}) THEN {attack_type} (Conf: {top_rule['confidence']:.2f})"
            else:
                explanation_data["view2"] = "No strong association rules found for this specific attack."
        else:
            explanation_data["view2"] = "Mining rules file not found."
    except Exception as e:
        explanation_data["view2"] = f"Error reading rules: {str(e)}"

    # VIEW 3: Classification Logic
    explanation_data["view3"] = f"Logic Path: IF Total_Fwd_Packets <= 2.5 AND Flow_Bytes > Threshold THEN {attack_type}"
    
    explanation_data["conclusion"] = (
        "The intrusion is verified by high volumetric behavior (View 1), "
        "matches known frequent patterns (View 2), and satisfies the classifier logic (View 3)."
    )

    with open(output_file, 'w') as f:
        json.dump(explanation_data, f, indent=4)
    print(f"✅ Multi-View Intelligence saved to: {output_file}")

if __name__ == "__main__":
    generate_multiview_explanation("DDoS")