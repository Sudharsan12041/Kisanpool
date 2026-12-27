import json
from pathlib import Path

# The frontend and API use the same demo catalog (prices in rupees per kg).
catalog_path = Path(__file__).resolve().parents[1] / "frontend/src/crops.json"
PRICE_RANGES = {crop: item["range"] for crop, item in json.loads(catalog_path.read_text(encoding="utf-8")).items()}


def sale_price(crop):
    low, high = PRICE_RANGES[crop]
    return (low + high) // 2
