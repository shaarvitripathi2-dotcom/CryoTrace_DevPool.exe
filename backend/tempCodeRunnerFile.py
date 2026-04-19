from contextlib import asynccontextmanager
import math
from datetime import datetime

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import init_db
from routers import analysis, shipments
from schemas import SafetyScoreRequest, SafetyScoreResponse


API_PREFIX = "/api/v1"


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="ColdTrace API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers registered ONCE with the correct prefix
app.include_router(shipments.router, prefix=API_PREFIX)
app.include_router(analysis.router, prefix=API_PREFIX)


@app.get("/")
def root():
    return {"message": "ColdTrace API is running", "docs": "/docs"}


@app.get(f"{API_PREFIX}/health")
def health():
    return {"status": "ok", "version": "1.0.0"}


# ─────────────────────────────────────────
# VACCINE SAFETY SCORE — Logic + Route
# ─────────────────────────────────────────

def compute_safety_score(data: dict):
    time_series = data["timeSeriesData"]
    safe_min    = data["safe_temp_min"]
    safe_max    = data["safe_temp_max"]
    idle_time   = data["idle_time"]
    insulation  = data["insulation_quality"]

    # Constants
    lam   = 0.1
    delta = 0.02
    eta   = 0.15
    gamma_map = {"high": 0.015, "medium": 0.02, "low": 0.03}
    gamma = gamma_map.get(insulation, 0.02)

    if not time_series or len(time_series) == 0:
        return None

    damage       = 0
    risk_zone    = 0
    max_temp     = float("-inf")
    time_outside = 0

    for i in range(len(time_series)):
        point   = time_series[i]
        inside  = point["inside_temp"]
        outside = point["outside_temp"]

        max_temp = max(max_temp, inside)

        # Step 1: Temperature Penalty
        if safe_min <= inside <= safe_max:
            penalty = 0
        elif inside > safe_max:
            penalty = (inside - safe_max) ** 2
            time_outside += 1
        else:
            penalty = (safe_min - inside) ** 2
            time_outside += 1

        # Step 2: Adjust for outside temp
        adjusted = penalty * (1 + gamma * (outside - inside))
        adjusted = max(adjusted, 0)

        # Step 3: Time interval
        if i > 0:
            try:
                t1 = datetime.fromisoformat(time_series[i]["timestamp"])
                t0 = datetime.fromisoformat(time_series[i - 1]["timestamp"])
                dt = (t1 - t0).total_seconds() / 3600
            except Exception:
                dt = 1  # fallback: assume 1 hour
        else:
            dt = 1

        damage += adjusted * dt

        # Step 4: Risk zone
        if outside > 45:
            risk_zone += 2
        elif outside > 35:
            risk_zone += 1

    # Step 5: Total damage
    D = damage + delta * idle_time + eta * risk_zone

    # Step 6: Final score
    score = math.exp(-lam * D)
    score = max(0.0, min(1.0, score))

    # Step 7: Classification
    if score >= 0.85:
        status = "Safe"
    elif score >= 0.6:
        status = "Warning"
    else:
        status = "Unsafe"

    return {
        "score":        round(score, 2),
        "status":       status,
        "damage":       round(D, 4),
        "time_outside": time_outside,
        "max_temp":     round(max_temp, 2),
    }


@app.post(f"{API_PREFIX}/safety-score", response_model=SafetyScoreResponse)
def safety_score_route(req: SafetyScoreRequest):
    result = compute_safety_score(req.model_dump())
    if result is None:
        return {
            "score": 0,
            "status": "Insufficient Data",
            "damage": 0,
            "time_outside": 0,
            "max_temp": None,
        }
    return result