from sqlalchemy import create_engine, text
from urllib.parse import quote_plus

# CONFIG
DB_USER = "postgres"
DB_PASSWORD = "shilpa@123" # <--- UPDATE THIS
DB_HOST = "localhost"
DB_NAME = "intrusion_dw"

encoded_password = quote_plus(DB_PASSWORD)
engine = create_engine(f"postgresql://{DB_USER}:{encoded_password}@{DB_HOST}:5432/{DB_NAME}")

print("🔍 Checking DIM_TIME columns...")
with engine.connect() as conn:
    result = conn.execute(text("SELECT column_name FROM information_schema.columns WHERE table_name = 'dim_time'"))
    columns = [row[0] for row in result]
    print("\n✅ Columns found in DIM_TIME:")
    print(columns)