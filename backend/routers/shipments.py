from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlmodel import Session, delete, select

from analysis_pipeline import run_full_analysis
from database import get_session
from models import GPSPoint, ReconstructedPoint, SensorReading, Shipment
from schemas import (
    ExcursionSummaryResponse,
    GPSPointResponse,
    ReconstructedPointResponse,
    ScoreBreakdownResponse,
    SensorReadingResponse,
    ShipmentDetailResponse,
    ShipmentSummaryResponse,
)
from services.parser import detect_journey_window, parse_gps_csv, parse_sensor_csv
from services.scorer import compute_integrity_score

router = APIRouter(prefix="/shipments", tags=["shipments"])


def _next_shipment_code(session: Session) -> str:
    count = len(session.exec(select(Shipment)).all())
    return f"SHP-{count + 1:03d}"


def _build_detail(shipment: Shipment, session: Session) -> ShipmentDetailResponse:
    sensors = session.exec(
        select(SensorReading).where(SensorReading.shipment_id == shipment.id)
    ).all()
    gps = session.exec(
        select(GPSPoint).where(GPSPoint.shipment_id == shipment.id)
    ).all()
    recon = session.exec(
        select(ReconstructedPoint)
        .where(ReconstructedPoint.shipment_id == shipment.id)
        .order_by(ReconstructedPoint.timestamp)
    ).all()

    summary = None
    if recon:
        score_dict = compute_integrity_score(
            list(recon), shipment.confidence_score or 0.0
        )
        summary = ExcursionSummaryResponse(
            total_excursion_minutes=score_dict["excursion_minutes"],
            max_temp_recorded=score_dict["max_temp_recorded"],
            min_temp_recorded=score_dict["min_temp_recorded"],
            num_gaps_reconstructed=score_dict["num_gaps_reconstructed"],
            largest_gap_minutes=score_dict["largest_gap_minutes"],
            confidence_score=shipment.confidence_score or 0.0,
            score_breakdown=ScoreBreakdownResponse(**score_dict["score_breakdown"]),
        )

    insufficient = len(sensors) < 2
    warning = (
        "Only 1 sensor reading found. Score reliability is very low."
        if insufficient and len(sensors) >= 1
        else None
    )

    return ShipmentDetailResponse(
        shipment_code=shipment.shipment_code,
        product_name=shipment.product_name,
        origin_city=shipment.origin_city,
        destination_city=shipment.destination_city,
        departure_time=shipment.departure_time,
        arrival_time=shipment.arrival_time,
        integrity_score=shipment.integrity_score,
        risk_flag=shipment.risk_flag,
        excursion_minutes=shipment.excursion_minutes,
        confidence_score=shipment.confidence_score,
        analysis_done=shipment.analysis_done,
        created_at=shipment.created_at,
        sensor_readings=[SensorReadingResponse.model_validate(s) for s in sensors],
        gps_points=[GPSPointResponse.model_validate(g) for g in gps],
        reconstructed_points=[
            ReconstructedPointResponse.model_validate(r) for r in recon
        ],
        excursion_summary=summary,
        insufficient_data=insufficient,
        warning=warning,
    )


@router.post("/upload", response_model=ShipmentDetailResponse)
async def upload_shipment(
    product_name: str = Form(...),
    origin_city: str = Form(...),
    destination_city: str = Form(...),
    sensor_file: UploadFile = File(...),
    gps_file: UploadFile = File(...),
    session: Session = Depends(get_session),
):
    sensor_bytes = await sensor_file.read()
    gps_bytes = await gps_file.read()

    sensor_readings = parse_sensor_csv(sensor_bytes)
    gps_points = parse_gps_csv(gps_bytes)

    departure, arrival = detect_journey_window(sensor_readings, gps_points)
    code = _next_shipment_code(session)

    shipment = Shipment(
        shipment_code=code,
        product_name=product_name,
        origin_city=origin_city,
        destination_city=destination_city,
        departure_time=departure,
        arrival_time=arrival,
    )
    session.add(shipment)
    session.commit()
    session.refresh(shipment)

    for s in sensor_readings:
        s.shipment_id = shipment.id
        session.add(s)
    for g in gps_points:
        g.shipment_id = shipment.id
        session.add(g)
    session.commit()

    await run_full_analysis(shipment.shipment_code, session)
    session.refresh(shipment)
    return _build_detail(shipment, session)


@router.get("/", response_model=List[ShipmentSummaryResponse])
def list_shipments(session: Session = Depends(get_session)):
    rows = session.exec(select(Shipment).order_by(Shipment.created_at.desc())).all()
    return [ShipmentSummaryResponse.model_validate(r) for r in rows]


@router.get("/{shipment_code}", response_model=ShipmentDetailResponse)
def get_shipment(shipment_code: str, session: Session = Depends(get_session)):
    shipment = session.exec(
        select(Shipment).where(Shipment.shipment_code == shipment_code)
    ).first()
    if not shipment:
        raise HTTPException(status_code=404, detail=f"Shipment {shipment_code} not found")
    return _build_detail(shipment, session)


@router.delete("/{shipment_code}")
def delete_shipment(shipment_code: str, session: Session = Depends(get_session)):
    shipment = session.exec(
        select(Shipment).where(Shipment.shipment_code == shipment_code)
    ).first()
    if not shipment:
        raise HTTPException(status_code=404, detail=f"Shipment {shipment_code} not found")

    session.exec(delete(SensorReading).where(SensorReading.shipment_id == shipment.id))
    session.exec(delete(GPSPoint).where(GPSPoint.shipment_id == shipment.id))
    session.exec(
        delete(ReconstructedPoint).where(ReconstructedPoint.shipment_id == shipment.id)
    )
    session.delete(shipment)
    session.commit()
    return {"message": f"Shipment {shipment_code} deleted"}
