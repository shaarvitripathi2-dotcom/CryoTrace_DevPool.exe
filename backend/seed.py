"""Seed 3 demo shipments. Run with: python seed.py"""
import asyncio
from datetime import datetime, timedelta

from sqlmodel import Session, delete, select

from analysis_pipeline import run_full_analysis
from database import engine, init_db
from models import GPSPoint, ReconstructedPoint, SensorReading, Shipment


def _ts(s: str) -> datetime:
    return datetime.strptime(s, "%Y-%m-%d %H:%M:%S")


DEMOS = [
    {
        "code": "SHP-DEMO-001",
        "product": "Hepatitis B Vaccine",
        "origin": "Delhi",
        "destination": "Jaipur",
        "sensors": [
            ("2024-01-15 06:00:00", 4.2, "S1"),
            ("2024-01-15 06:45:00", 5.1, "S1"),
            ("2024-01-15 07:30:00", 4.8, "S1"),
            ("2024-01-15 08:30:00", 5.3, "S1"),
            ("2024-01-15 09:30:00", 4.9, "S1"),
            ("2024-01-15 10:30:00", 5.7, "S1"),
            ("2024-01-15 11:15:00", 4.4, "S1"),
            ("2024-01-15 12:00:00", 5.0, "S1"),
        ],
        "gps": [
            ("2024-01-15 06:00:00", 28.6139, 77.2090),
            ("2024-01-15 07:00:00", 28.4595, 77.0266),
            ("2024-01-15 08:30:00", 28.0229, 76.7794),
            ("2024-01-15 10:00:00", 27.5530, 76.6346),
            ("2024-01-15 11:00:00", 27.0238, 76.4854),
            ("2024-01-15 12:00:00", 26.9124, 75.7873),
        ],
    },
    {
        "code": "SHP-DEMO-002",
        "product": "Insulin (Refrigerated)",
        "origin": "Mumbai",
        "destination": "Pune",
        "sensors": [
            ("2024-01-16 08:00:00", 5.2, "S1"),
            ("2024-01-16 08:45:00", 6.1, "S1"),
            # 3-hour gap → ambient blending
            ("2024-01-16 11:45:00", 9.4, "S1"),
            ("2024-01-16 12:30:00", 10.1, "S1"),
            ("2024-01-16 13:30:00", 6.8, "S1"),
        ],
        "gps": [
            ("2024-01-16 08:00:00", 19.0760, 72.8777),
            ("2024-01-16 09:30:00", 18.9750, 73.1500),
            ("2024-01-16 11:00:00", 18.7600, 73.4200),
            ("2024-01-16 12:30:00", 18.5800, 73.7800),
            ("2024-01-16 13:30:00", 18.5204, 73.8567),
        ],
    },
    {
        "code": "SHP-DEMO-003",
        "product": "MMR Vaccine",
        "origin": "Kolkata",
        "destination": "Patna",
        "sensors": [
            ("2024-01-17 07:00:00", 4.5, "S1"),
            # huge gap then severe heat excursion
            ("2024-01-17 12:30:00", 14.2, "S1"),
            # then cold excursion later
            ("2024-01-17 18:00:00", 0.8, "S1"),
        ],
        "gps": [
            ("2024-01-17 07:00:00", 22.5726, 88.3639),
            ("2024-01-17 09:00:00", 23.5000, 87.3000),
            ("2024-01-17 11:00:00", 24.2000, 86.5000),
            ("2024-01-17 14:00:00", 24.8000, 85.5000),
            ("2024-01-17 16:00:00", 25.3000, 85.2000),
            ("2024-01-17 18:00:00", 25.5941, 85.1376),
        ],
    },
]


async def seed():
    init_db()
    with Session(engine) as session:
        for demo in DEMOS:
            existing = session.exec(
                select(Shipment).where(Shipment.shipment_code == demo["code"])
            ).first()
            if existing:
                # wipe related rows
                session.exec(
                    delete(SensorReading).where(SensorReading.shipment_id == existing.id)
                )
                session.exec(
                    delete(GPSPoint).where(GPSPoint.shipment_id == existing.id)
                )
                session.exec(
                    delete(ReconstructedPoint).where(
                        ReconstructedPoint.shipment_id == existing.id
                    )
                )
                session.delete(existing)
                session.commit()

            sensor_rows = [(_ts(t), v, sid) for t, v, sid in demo["sensors"]]
            gps_rows = [(_ts(t), lat, lon) for t, lat, lon in demo["gps"]]
            all_times = [r[0] for r in sensor_rows] + [g[0] for g in gps_rows]

            ship = Shipment(
                shipment_code=demo["code"],
                product_name=demo["product"],
                origin_city=demo["origin"],
                destination_city=demo["destination"],
                departure_time=min(all_times),
                arrival_time=max(all_times),
            )
            session.add(ship)
            session.commit()
            session.refresh(ship)

            for ts, v, sid in sensor_rows:
                session.add(
                    SensorReading(
                        shipment_id=ship.id,
                        timestamp=ts,
                        temperature_celsius=v,
                        sensor_id=sid,
                    )
                )
            for ts, lat, lon in gps_rows:
                session.add(
                    GPSPoint(shipment_id=ship.id, timestamp=ts, latitude=lat, longitude=lon)
                )
            session.commit()

            print(f"Analyzing {demo['code']} ...")
            await run_full_analysis(demo["code"], session)
            session.refresh(ship)
            print(
                f"  → score={ship.integrity_score}  flag={ship.risk_flag}  "
                f"excursion_min={ship.excursion_minutes}  conf={ship.confidence_score}"
            )

    print("\nSeeding complete.")


if __name__ == "__main__":
    asyncio.run(seed())
