# ColdTrace — Pharmaceutical Cold Chain Integrity Auditor

A full-stack hackathon prototype:
- **Backend**: FastAPI + SQLModel + SQLite. Reconstructs temperature timelines, fetches ambient temps from Open-Meteo, computes a Q10-weighted integrity score.
- **Frontend**: React (Vite) + Recharts + react-leaflet + Tailwind. Shows batch overview + per-shipment detail with chart, map, score gauge, and explainer.

---

## 1. Backend

### Install
```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### Run
```bash
uvicorn main:app --reload
```
API docs → http://localhost:8000/docs

### Seed demo data (3 shipments: Pass / Warning / Fail)
```bash
python seed.py
```

### Endpoints (all under `/api/v1`)

| Method | Path | Purpose |
|---|---|---|
| GET    | `/health` | Health check |
| POST   | `/shipments/upload` | Upload sensor + GPS CSVs, auto-runs analysis |
| GET    | `/shipments/` | List all shipments (newest first) |
| GET    | `/shipments/{code}` | Full detail incl. reconstructed timeline |
| DELETE | `/shipments/{code}` | Delete shipment + related rows |
| POST   | `/analysis/run/{code}` | Re-run analysis pipeline |
| GET    | `/analysis/reconstructed/{code}` | Reconstructed temperature timeline |
| GET    | `/analysis/gps/{code}` | GPS points with ambient temps |

### Example curl commands

**1) Upload a new shipment:**
```bash
curl -X POST http://localhost:8000/api/v1/shipments/upload \
  -F "product_name=Hepatitis B Vaccine" \
  -F "origin_city=Delhi" \
  -F "destination_city=Jaipur" \
  -F "sensor_file=@sensor.csv" \
  -F "gps_file=@gps.csv"
```

**2) Get full analysis for SHP-DEMO-002:**
```bash
curl http://localhost:8000/api/v1/shipments/SHP-DEMO-002 | jq
```

**3) Re-run analysis:**
```bash
curl -X POST http://localhost:8000/api/v1/analysis/run/SHP-DEMO-002
```

### CSV formats

`sensor.csv`:
```
timestamp,temperature_celsius,sensor_id
2024-01-15 06:00:00,4.2,S1
2024-01-15 08:45:00,5.1,S1
```

`gps.csv`:
```
timestamp,latitude,longitude
2024-01-15 06:00:00,28.6139,77.2090
2024-01-15 07:30:00,28.7041,77.1025
```

---

## 2. Frontend

### Install & Run
```bash
cd frontend
npm install
npm run dev
```
App → http://localhost:5173

The frontend reads the API base URL from `VITE_API_BASE` (default `http://localhost:8000/api/v1`).

### Pages
- `/dashboard` — batch overview with metrics, filter tabs, shipment cards
- `/shipment/:code` — detail view with temperature reconstruction chart, route map, integrity gauge, explainer

---

## 3. Scoring formula (summary)

```
base_score        = 100
excursion_penalty = min(100, excursion_minutes * 0.8)
q10_penalty       = min(20, Σ Δt * 2^((T-8)/10) * 0.5)
confidence_bonus  = +5 if confidence >= 0.5 else 0
integrity_score   = max(0, min(100, base − excursion − q10 + confidence))

risk_flag = Pass (≥85) | Warning (≥60) | Fail (<60)
```

Standards referenced: WHO PQS, ICH Q5C, USP <1079>, Q10 = 2.0 (pharma default).
