from contextlib import asynccontextmanager
import math
from datetime import datetime
from typing import List, Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# ── Minimal inline DB (no sqlmodel needed for demo) ──────────────────────────
fake_shipments_db = [
    {
        "id": 1,
        "shipment_code": "SHP-001",
        "product_name": "COVID-19 Vaccine",
        "origin_city": "Mumbai",
        "destination_city": "Delhi",
        "departure_time": "2024-01-15T08:00:00",
        "arrival_time": "2024-01-16T18:00:00",
        "integrity_score": 0.92,
        "risk_flag": "low",
        "excursion_minutes": 12.0,
        "confidence_score": 0.95,
        "analysis_done": True,
        "created_at": "2024-01-15T07:00:00",
        "max_temp_recorded": 6.2,
        "min_temp_recorded": 1.8,
    },
    {
        "id": 2,
        "shipment_code": "SHP-002",
        "product_name": "Polio Vaccine",
        "origin_city": "Chennai",
        "destination_city": "Bangalore",
        "departure_time": "2024-01-18T10:00:00",
        "arrival_time": "2024-01-19T14:00:00",
        "integrity_score": 0.74,
        "risk_flag": "medium",
        "excursion_minutes": 45.0,
        "confidence_score": 0.82,
        "analysis_done": True,
        "created_at": "2024-01-18T09:00:00",
        "max_temp_recorded": 9.5,
        "min_temp_recorded": 1.2,
    },
    {
        "id": 3,
        "shipment_code": "SHP-003",
        "product_name": "Hepatitis B Vaccine",
        "origin_city": "Kolkata",
        "destination_city": "Hyderabad",
        "departure_time": "2024-01-20T06:00:00",
        "arrival_time": "2024-01-21T20:00:00",
        "integrity_score": 0.51,
        "risk_flag": "high",
        "excursion_minutes": 120.0,
        "confidence_score": 0.68,
        "analysis_done": True,
        "created_at": "2024-01-20T05:00:00",
        "max_temp_recorded": 14.3,
        "min_temp_recorded": 0.5,
    },
]

# ── Schemas ──────────────────────────────────────────────────────────────────

class TempDataPoint(BaseModel):
    timestamp: str
    inside_temp: float
    outside_temp: float

class SafetyScoreRequest(BaseModel):
    timeSeriesData: List[TempDataPoint]
    safe_temp_min: float
    safe_temp_max: float
    idle_time: float
    insulation_quality: str

class SafetyScoreResponse(BaseModel):
    score: float
    status: str
    damage: float
    time_outside: int
    max_temp: Optional[float]

# ── App Setup ─────────────────────────────────────────────────────────────────

API_PREFIX = "/api/v1"

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("✅ CryoTrace API started successfully (demo mode)")
    yield

app = FastAPI(title="CryoTrace API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"message": "CryoTrace API is running ✅", "docs": "/docs"}

@app.get(f"{API_PREFIX}/health")
def health():
    return {"status": "ok", "version": "1.0.0"}

@app.get(f"{API_PREFIX}/shipments")
def get_shipments():
    return fake_shipments_db

@app.get(f"{API_PREFIX}/shipments/{{shipment_id}}")
def get_shipment(shipment_id: int):
    for s in fake_shipments_db:
        if s["id"] == shipment_id:
            return s
    return {"error": "Shipment not found"}

@app.post(f"{API_PREFIX}/shipments/{{shipment_id}}/analyze")
def analyze_shipment(shipment_id: int):
    for s in fake_shipments_db:
        if s["id"] == shipment_id:
            return {**s, "analysis_done": True, "message": "Analysis complete"}
    return {"error": "Shipment not found"}

# ── Safety Score ──────────────────────────────────────────────────────────────

def compute_safety_score(data: dict):
    time_series = data["timeSeriesData"]
    safe_min    = data["safe_temp_min"]
    safe_max    = data["safe_temp_max"]
    idle_time   = data["idle_time"]
    insulation  = data["insulation_quality"]

    lam   = 0.1
    delta = 0.02
    eta   = 0.15
    gamma_map = {"high": 0.015, "medium": 0.02, "low": 0.03}
    gamma = gamma_map.get(insulation, 0.02)

    if not time_series:
        return None

    damage, risk_zone, max_temp, time_outside = 0, 0, float("-inf"), 0

    for i, point in enumerate(time_series):
        inside  = point["inside_temp"]
        outside = point["outside_temp"]
        max_temp = max(max_temp, inside)

        if safe_min <= inside <= safe_max:
            penalty = 0
        elif inside > safe_max:
            penalty = (inside - safe_max) ** 2
            time_outside += 1
        else:
            penalty = (safe_min - inside) ** 2
            time_outside += 1

        adjusted = max(penalty * (1 + gamma * (outside - inside)), 0)

        if i > 0:
            try:
                t1 = datetime.fromisoformat(time_series[i]["timestamp"])
                t0 = datetime.fromisoformat(time_series[i - 1]["timestamp"])
                dt = (t1 - t0).total_seconds() / 3600
            except:
                dt = 1
        else:
            dt = 1

        damage += adjusted * dt
        risk_zone += 2 if outside > 45 else (1 if outside > 35 else 0)

    D = damage + delta * idle_time + eta * risk_zone
    score = max(0.0, min(1.0, math.exp(-lam * D)))
    status = "Safe" if score >= 0.85 else ("Warning" if score >= 0.6 else "Unsafe")

    return {
        "score": round(score, 2),
        "status": status,
        "damage": round(D, 4),
        "time_outside": time_outside,
        "max_temp": round(max_temp, 2),
    }

@app.post(f"{API_PREFIX}/safety-score", response_model=SafetyScoreResponse)
def safety_score_route(req: SafetyScoreRequest):
    result = compute_safety_score(req.model_dump())
    if result is None:
        return {"score": 0, "status": "Insufficient Data", "damage": 0, "time_outside": 0, "max_temp": None}
    return result


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)