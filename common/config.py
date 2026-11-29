"""Shared paths, environment and feature definitions for every pipeline script."""
import os
from pathlib import Path

from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = PROJECT_ROOT / "data"
OUTPUT_DIR = PROJECT_ROOT / "outputs"
IMAGES_DIR = OUTPUT_DIR / "images"

DATASET_CSV = DATA_DIR / "master_dataset.csv"

load_dotenv(PROJECT_ROOT / ".env")

# Numeric measures stored in FACT_TRAFFIC and used by every model.
FEATURES = [
    "flow_duration",
    "total_fwd_packets",
    "total_backward_packets",
    "flow_bytes_per_sec",
    "flow_packets_per_sec",
    "avg_packet_size",
    "direction_ratio",
]

BENIGN = "BENIGN"
RANDOM_SEED = 42


def output_path(name: str) -> Path:
    """Return a path inside outputs/, creating the folder if needed."""
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    return OUTPUT_DIR / name


def image_path(name: str) -> Path:
    """Return a path inside outputs/images/, creating the folder if needed."""
    IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    return IMAGES_DIR / name


def env(name: str, default: str | None = None) -> str | None:
    return os.getenv(name, default)
