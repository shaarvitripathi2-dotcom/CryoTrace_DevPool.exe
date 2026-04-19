from io import BytesIO
from typing import List, Tuple

import pandas as pd
from fastapi import HTTPException

from models import GPSPoint, SensorReading

SENSOR_REQUIRED = ["timestamp", "temperature_celsius", "sensor_id"]
GPS_REQUIRED = ["timestamp", "latitude", "longitude"]


def _read_csv(content: bytes) -> pd.DataFrame:
    df = pd.read_csv(BytesIO(content))
    df.columns = [c.strip() for c in df.columns]
    for col in df.select_dtypes(include="object").columns:
        df[col] = df[col].astype(str).str.strip()
    return df


def _check_columns(df: pd.DataFrame, required: List[str], file_label: str):
    missing = [c for c in required if c not in df.columns]
    if missing:
        raise HTTPException(
            status_code=422,
            detail=f"[{file_label}] Missing required columns: {missing}. Expected: {required}",
        )


def parse_sensor_csv(content: bytes) -> List[SensorReading]:
    df = _read_csv(content)
    _check_columns(df, SENSOR_REQUIRED, "sensor_file")

    df["temperature_celsius"] = pd.to_numeric(df["temperature_celsius"], errors="coerce")
    df = df.dropna(subset=["temperature_celsius", "timestamp"])
    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")
    df = df.dropna(subset=["timestamp"])

    if df.empty:
        raise HTTPException(
            status_code=422,
            detail="Sensor file contains no valid temperature readings",
        )

    readings: List[SensorReading] = []
    for _, row in df.iterrows():
        readings.append(
            SensorReading(
                shipment_id=0,
                timestamp=row["timestamp"].to_pydatetime(),
                temperature_celsius=float(row["temperature_celsius"]),
                sensor_id=str(row["sensor_id"]),
            )
        )
    return readings


def parse_gps_csv(content: bytes) -> List[GPSPoint]:
    df = _read_csv(content)
    _check_columns(df, GPS_REQUIRED, "gps_file")

    df["latitude"] = pd.to_numeric(df["latitude"], errors="coerce")
    df["longitude"] = pd.to_numeric(df["longitude"], errors="coerce")
    df = df.dropna(subset=["latitude", "longitude", "timestamp"])
    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")
    df = df.dropna(subset=["timestamp"])

    if df.empty:
        raise HTTPException(
            status_code=422,
            detail="GPS file contains no valid waypoints",
        )

    points: List[GPSPoint] = []
    for _, row in df.iterrows():
        points.append(
            GPSPoint(
                shipment_id=0,
                timestamp=row["timestamp"].to_pydatetime(),
                latitude=float(row["latitude"]),
                longitude=float(row["longitude"]),
            )
        )
    return points


def detect_journey_window(
    readings: List[SensorReading], gps: List[GPSPoint]
) -> Tuple:
    times = [r.timestamp for r in readings] + [g.timestamp for g in gps]
    if not times:
        raise HTTPException(status_code=422, detail="No timestamps found in any file")
    return min(times), max(times)
