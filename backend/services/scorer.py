from typing import List

from models import ReconstructedPoint

TEMP_MIN = 2.0
TEMP_MAX = 8.0
Q10_FACTOR = 2.0
INTERVAL_MINUTES = 15


def compute_integrity_score(
    reconstructed_points: List[ReconstructedPoint],
    confidence_score: float,
) -> dict:
    if not reconstructed_points:
        return {
            "integrity_score": 0.0,
            "risk_flag": "Fail",
            "excursion_minutes": 0.0,
            "max_temp_recorded": 0.0,
            "min_temp_recorded": 0.0,
            "num_gaps_reconstructed": 0,
            "largest_gap_minutes": 0.0,
            "score_breakdown": {
                "base_score": 100.0,
                "excursion_penalty": 0.0,
                "q10_penalty": 0.0,
                "confidence_bonus": 0.0,
                "final_score": 0.0,
            },
        }

    # Mark excursions
    excursion_count = 0
    weighted_damage = 0.0
    for p in reconstructed_points:
        is_exc = p.temperature_celsius < TEMP_MIN or p.temperature_celsius > TEMP_MAX
        p.is_excursion = is_exc
        if is_exc:
            excursion_count += 1
            if p.temperature_celsius < TEMP_MIN:
                severity = 3.0
            else:
                severity = max(0.0, p.temperature_celsius - TEMP_MAX)
            weighted_damage += INTERVAL_MINUTES * (Q10_FACTOR ** (severity / 10.0))

    excursion_minutes = excursion_count * INTERVAL_MINUTES

    base_score = 100.0
    excursion_penalty = min(100.0, excursion_minutes * 0.8)
    q10_penalty = min(20.0, weighted_damage * 0.5)
    confidence_bonus = 5.0 if confidence_score >= 0.5 else 0.0

    raw_score = base_score - excursion_penalty - q10_penalty + confidence_bonus
    integrity_score = round(max(0.0, min(100.0, raw_score)), 1)

    if integrity_score >= 85:
        risk_flag = "Pass"
    elif integrity_score >= 60:
        risk_flag = "Warning"
    else:
        risk_flag = "Fail"

    max_temp = max(p.temperature_celsius for p in reconstructed_points)
    min_temp = min(p.temperature_celsius for p in reconstructed_points)

    # Count contiguous runs of source != "sensor", track largest run
    num_gaps = 0
    in_gap = False
    current_run = 0
    largest_run = 0
    for p in reconstructed_points:
        if p.source != "sensor":
            if not in_gap:
                in_gap = True
                num_gaps += 1
                current_run = 1
            else:
                current_run += 1
            largest_run = max(largest_run, current_run)
        else:
            in_gap = False
            current_run = 0

    largest_gap_minutes = largest_run * INTERVAL_MINUTES

    return {
        "integrity_score": integrity_score,
        "risk_flag": risk_flag,
        "excursion_minutes": float(excursion_minutes),
        "max_temp_recorded": round(float(max_temp), 2),
        "min_temp_recorded": round(float(min_temp), 2),
        "num_gaps_reconstructed": num_gaps,
        "largest_gap_minutes": float(largest_gap_minutes),
        "score_breakdown": {
            "base_score": 100.0,
            "excursion_penalty": round(excursion_penalty, 2),
            "q10_penalty": round(q10_penalty, 2),
            "confidence_bonus": confidence_bonus,
            "final_score": integrity_score,
        },
    }
