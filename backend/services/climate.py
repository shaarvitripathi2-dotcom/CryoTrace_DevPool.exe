import asyncio
import logging
from datetime import datetime, timedelta
from typing import Dict, List, Tuple

import httpx

from models import GPSPoint

logger = logging.getLogger("coldtrace.climate")

ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"


def _round_key(lat: float, lon: float, date: str) -> Tuple[float, float, str]:
    return (round(lat, 2), round(lon, 2), date)


async def _fetch_one(
    client: httpx.AsyncClient, lat: float, lon: float, date_str: str
) -> Dict:
    params = {
        "latitude": lat,
        "longitude": lon,
        "start_date": date_str,
        "end_date": date_str,
        "hourly": "temperature_2m",
        "timezone": "auto",
    }

    target_date = datetime.strptime(date_str, "%Y-%m-%d").date()
    use_forecast = (datetime.utcnow().date() - target_date).days < 5

    url = FORECAST_URL if use_forecast else ARCHIVE_URL
    try:
        resp = await client.get(url, params=params, timeout=10.0)
        if resp.status_code != 200:
            # try fallback endpoint
            alt = ARCHIVE_URL if use_forecast else FORECAST_URL
            resp = await client.get(alt, params=params, timeout=10.0)
        resp.raise_for_status()
        return resp.json()
    except Exception as e:
        logger.warning(f"Open-Meteo fetch failed for ({lat},{lon},{date_str}): {e}")
        return {}


def _nearest_temp(payload: Dict, ts: datetime):
    if not payload or "hourly" not in payload:
        return None
    hourly = payload["hourly"]
    times = hourly.get("time", [])
    temps = hourly.get("temperature_2m", [])
    if not times or not temps:
        return None
    # times are ISO without TZ, e.g. "2024-01-15T06:00"
    best_idx = 0
    best_diff = None
    for i, t_str in enumerate(times):
        try:
            t = datetime.fromisoformat(t_str)
        except ValueError:
            continue
        diff = abs((t - ts.replace(tzinfo=None)).total_seconds())
        if best_diff is None or diff < best_diff:
            best_diff = diff
            best_idx = i
    val = temps[best_idx]
    return float(val) if val is not None else None


async def fetch_ambient_temps(gps_points: List[GPSPoint]) -> List[GPSPoint]:
    if not gps_points:
        return gps_points

    cache: Dict[Tuple[float, float, str], Dict] = {}
    keys_needed = []
    for p in gps_points:
        key = _round_key(p.latitude, p.longitude, p.timestamp.strftime("%Y-%m-%d"))
        if key not in cache:
            cache[key] = {}
            keys_needed.append(key)

    async with httpx.AsyncClient() as client:
        for key in keys_needed:
            lat, lon, date_str = key
            payload = await _fetch_one(client, lat, lon, date_str)
            cache[key] = payload
            await asyncio.sleep(0.2)

    for p in gps_points:
        key = _round_key(p.latitude, p.longitude, p.timestamp.strftime("%Y-%m-%d"))
        payload = cache.get(key, {})
        p.ambient_temp_celsius = _nearest_temp(payload, p.timestamp)

    return gps_points
