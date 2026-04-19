from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from analysis_pipeline import run_full_analysis
from database import get_session
from models import GPSPoint, ReconstructedPoint, Shipment
from routers.shipments import _build_detail
from schemas import (
    GPSPointResponse,
    ReconstructedPointResponse,
    ShipmentDetailResponse,
)

router = APIRouter(prefix="/analysis", tags=["analysis"])


@router.post("/run/{shipment_code}", response_model=ShipmentDetailResponse)
async def trigger_analysis(shipment_code: str, session: Session = Depends(get_session)):
    shipment = session.exec(
        select(Shipment).where(Shipment.shipment_code == shipment_code)
    ).first()
    if not shipment:
        raise HTTPException(status_code=404, detail=f"Shipment {shipment_code} not found")
    await run_full_analysis(shipment_code, session)
    session.refresh(shipment)
    return _build_detail(shipment, session)


@router.get(
    "/reconstructed/{shipment_code}",
    response_model=List[ReconstructedPointResponse],
)
def get_reconstructed(shipment_code: str, session: Session = Depends(get_session)):
    shipment = session.exec(
        select(Shipment).where(Shipment.shipment_code == shipment_code)
    ).first()
    if not shipment:
        raise HTTPException(status_code=404, detail=f"Shipment {shipment_code} not found")
    rows = session.exec(
        select(ReconstructedPoint)
        .where(ReconstructedPoint.shipment_id == shipment.id)
        .order_by(ReconstructedPoint.timestamp)
    ).all()
    return [ReconstructedPointResponse.model_validate(r) for r in rows]


@router.get("/gps/{shipment_code}", response_model=List[GPSPointResponse])
def get_gps(shipment_code: str, session: Session = Depends(get_session)):
    shipment = session.exec(
        select(Shipment).where(Shipment.shipment_code == shipment_code)
    ).first()
    if not shipment:
        raise HTTPException(status_code=404, detail=f"Shipment {shipment_code} not found")
    rows = session.exec(
        select(GPSPoint)
        .where(GPSPoint.shipment_id == shipment.id)
        .order_by(GPSPoint.timestamp)
    ).all()
    return [GPSPointResponse.model_validate(r) for r in rows]
