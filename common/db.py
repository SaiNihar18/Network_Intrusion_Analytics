"""Single place that builds the PostgreSQL engine from .env."""
import sys
from urllib.parse import quote_plus

from sqlalchemy import create_engine

from common.config import env


def get_engine():
    user = env("DB_USER")
    password = env("DB_PASSWORD")
    name = env("DB_NAME")
    host = env("DB_HOST", "localhost")
    port = env("DB_PORT", "5432")

    missing = [k for k, v in {"DB_USER": user, "DB_PASSWORD": password, "DB_NAME": name}.items() if not v]
    if missing:
        sys.exit(f"Missing {', '.join(missing)} in .env (copy .env.example to .env and fill it in).")

    # Name the driver explicitly: SQLAlchemy 2.1 changed the default from psycopg2 to psycopg 3.
    url = f"postgresql+psycopg2://{user}:{quote_plus(password)}@{host}:{port}/{name}"
    return create_engine(url)
