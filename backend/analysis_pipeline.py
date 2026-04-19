from typing import Optional

from sqlmodel import Session, delete, select

from models import GPSPoint, ReconstructedPoint, SensorReading, Shipment
from services.climate import fetch_ambient_temps
from services.interpolation import reconstruct_temperature
from services.scorer import compute_integrity_score


async def run_full_analysis(shipment_code: str, session: Session) -> Shipment:
    shipment: Optional[Shipment] = session.exec(
        select(Shipment).where(Shipment.shipment_code == shipment_code)
    ).first()
    if not shipment:
        raise ValueError(f"Shipment {shipment_code} not found")

    sensors = list(
        session.exec(
            select(SensorReading).where(SensorReading.shipment_id == shipment.id)
        ).all()
    )
    gps_points = list(
        session.exec(
            select(GPSPoint).where(GPSPoint.shipment_id == shipment.id)
        ).all()
    )

    # Fetch ambient temperatures
    try:
        await fetch_ambient_temps(gps_points)
        for g in gps_points:
            session.add(g)
        session.commit()
    except Exception as e:
        print(f"[climate] continuing without ambient data: {e}")

    # Reconstruct
    recon, confidence, _largest_gap, n_sensors = reconstruct_temperature(
        sensors, gps_points
    )

    if n_sensors < 2 and recon:
        confidence = 0.1

    # Score
    score_dict = compute_integrity_score(recon, confidence)

    # Wipe old reconstructed points
    session.exec(
        delete(ReconstructedPoint).where(
            ReconstructedPoint.shipment_id == shipment.id
        )
    )
    session.commit()

    for p in recon:
        p.shipment_id = shipment.id
        session.add(p)

    shipment.integrity_score = score_dict["integrity_score"]
    shipment.risk_flag = score_dict["risk_flag"]
    shipment.excursion_minutes = score_dict["excursion_minutes"]
    shipment.max_temp_recorded = score_dict["max_temp_recorded"]
    shipment.min_temp_recorded = score_dict["min_temp_recorded"]
    shipment.confidence_score = confidence
    shipment.analysis_done = True

    session.add(shipment)
    session.commit()
    session.refresh(shipment)
    return shipment
