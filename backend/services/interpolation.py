from datetime import datetime, timedelta
from typing import List, Tuple

import numpy as np
from scipy.interpolate import interp1d

from models import GPSPoint, ReconstructedPoint, SensorReading


def _to_epoch(ts: datetime) -> float:
    return ts.timestamp()


def _nearest_gps(gps_points: List[GPSPoint], ts: datetime):
    if not gps_points:
        return None
    return min(gps_points, key=lambda g: abs((g.timestamp - ts).total_seconds()))


def reconstruct_temperature(
    sensor_readings: List[SensorReading],
    gps_points: List[GPSPoint],
    interval_minutes: int = 15,
) -> Tuple[List[ReconstructedPoint], float, float, int]:
    """Returns (points, confidence_score, largest_gap_minutes, num_sensor_readings)"""
    if not sensor_readings:
        return [], 0.0, 0.0, 0

    sensors = sorted(sensor_readings, key=lambda s: s.timestamp)
    sensor_times = np.array([_to_epoch(s.timestamp) for s in sensors])
    sensor_temps = np.array([s.temperature_celsius for s in sensors])

    # Build linear interpolator (with extrapolation = nearest)
    if len(sensors) >= 2:
        lin = interp1d(
            sensor_times,
            sensor_temps,
            kind="linear",
            bounds_error=False,
            fill_value=(sensor_temps[0], sensor_temps[-1]),
        )
    else:
        lin = lambda x: np.full_like(np.atleast_1d(x), sensor_temps[0], dtype=float)

    # Timeline window
    all_times = [s.timestamp for s in sensors] + [g.timestamp for g in gps_points]
    start = min(all_times)
    end = max(all_times)
    if end <= start:
        end = start + timedelta(minutes=interval_minutes)

    step = timedelta(minutes=interval_minutes)
    timeline: List[datetime] = []
    t = start
    while t <= end:
        timeline.append(t)
        t += step

    points: List[ReconstructedPoint] = []
    for ts in timeline:
        ts_epoch = _to_epoch(ts)

        # Closest sensor reading
        diffs = np.abs(sensor_times - ts_epoch)
        nearest_idx = int(np.argmin(diffs))
        nearest_diff_min = diffs[nearest_idx] / 60.0

        if nearest_diff_min <= 10.0:
            points.append(
                ReconstructedPoint(
                    shipment_id=0,
                    timestamp=ts,
                    temperature_celsius=float(sensor_temps[nearest_idx]),
                    source="sensor",
                    is_excursion=False,
                )
            )
            continue

        # Determine gap_hours: distance to nearest sensor reading on either side
        before_mask = sensor_times <= ts_epoch
        after_mask = sensor_times >= ts_epoch
        before_diff = (
            (ts_epoch - sensor_times[before_mask].max()) / 3600.0
            if before_mask.any()
            else None
        )
        after_diff = (
            (sensor_times[after_mask].min() - ts_epoch) / 3600.0
            if after_mask.any()
            else None
        )

        candidates = [d for d in (before_diff, after_diff) if d is not None]
        gap_hours = min(candidates) if candidates else 999.0

        linear_estimate = float(lin(ts_epoch))
        nearest_g = _nearest_gps(gps_points, ts)
        ambient = nearest_g.ambient_temp_celsius if nearest_g else None

        if gap_hours <= 2.0:
            temp = linear_estimate
            source = "interpolated"
        elif gap_hours <= 6.0:
            if ambient is not None:
                alpha = max(0.0, 1.0 - (gap_hours / 6.0))
                temp = alpha * linear_estimate + (1 - alpha) * ambient
            else:
                temp = linear_estimate
            source = "interpolated"
        else:
            if ambient is not None:
                temp = ambient
            else:
                temp = linear_estimate
            source = "ambient_anchored"

        points.append(
            ReconstructedPoint(
                shipment_id=0,
                timestamp=ts,
                temperature_celsius=float(temp),
                source=source,
                is_excursion=False,
            )
        )

    # Confidence score
    if len(sensors) >= 2:
        gaps = np.diff(sensor_times) / 60.0  # minutes
        largest_gap_minutes = float(gaps.max())
    else:
        largest_gap_minutes = float((end - start).total_seconds() / 60.0)

    journey_minutes = max(1.0, (end - start).total_seconds() / 60.0)
    coverage_ratio = min(1.0, len(sensors) / (journey_minutes / 60.0))
    gap_penalty = min(1.0, largest_gap_minutes / 360.0)
    confidence = round(max(0.0, coverage_ratio - gap_penalty * 0.5), 3)

    return points, confidence, largest_gap_minutes, len(sensors)
