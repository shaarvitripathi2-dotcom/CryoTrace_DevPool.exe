import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Header } from "../components/Header.jsx";
import { RiskBadge } from "../components/RiskBadge.jsx";
import { ScoreGauge } from "../components/ScoreGauge.jsx";
import { TemperatureChart } from "../components/TemperatureChart.jsx";
import { RouteMap } from "../components/RouteMap.jsx";
import { getShipment } from "../api.js";
import { buildDummyDetail } from "../data/dummy.js";

function Stat({ label, value, accent }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`text-lg font-semibold ${accent || "text-navy"}`}>{value}</div>
    </div>
  );
}

export default function ShipmentDetail() {
  const { code } = useParams();
  const [data, setData] = useState(null);
  const [showRaw, setShowRaw] = useState(false);
  const [showWhy, setShowWhy] = useState(true);
  const [usingDummy, setUsingDummy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const d = await getShipment(code);
        if (!cancelled) setData(d);
      } catch {
        if (!cancelled) {
          setData(buildDummyDetail(code));
          setUsingDummy(true);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [code]);

  if (!data) {
    return (
      <div className="min-h-screen bg-appbg">
        <Header />
        <div className="mx-auto max-w-7xl px-6 py-12 text-sm text-slate-400">Loading…</div>
      </div>
    );
  }

  const summary = data.excursion_summary || {};
  const breakdown = summary.score_breakdown || {};

  return (
    <div className="min-h-screen bg-appbg">
      <Header />
      <main className="mx-auto max-w-7xl px-6 py-6">
        <Link to="/dashboard" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
          ← Back to dashboard
        </Link>

        {usingDummy && (
          <div className="mb-4 rounded-md border border-warnamber/30 bg-warnbg px-4 py-2 text-xs text-warnamber">
            Showing demo data — backend not reachable.
          </div>
        )}

        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-slate-500">{data.shipment_code}</div>
            <h1 className="mt-1 text-2xl font-semibold text-navy">{data.product_name}</h1>
            <div className="mt-1 text-sm text-slate-600">
              {data.origin_city} → {data.destination_city}
            </div>
          </div>
          <RiskBadge flag={data.risk_flag} score={data.integrity_score} />
        </div>

        {/* Split layout */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <section className="rounded-lg border border-cardborder bg-white p-5 lg:col-span-3">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-navy">Reconstructed temperature timeline</h2>
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="flex items-center gap-1"><span className="h-0.5 w-4 bg-navy" /> Sensor</span>
                <span className="flex items-center gap-1"><span className="h-0.5 w-4 bg-navy" style={{ borderTop: "1px dashed #0F2D52", background: "transparent" }} /> Reconstructed</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-failred" /> Excursion</span>
              </div>
            </div>
            <TemperatureChart points={data.reconstructed_points} />
          </section>

          <section className="rounded-lg border border-cardborder bg-white p-3 lg:col-span-2">
            <div className="mb-3 px-2 pt-1 text-sm font-semibold text-navy">Route</div>
            <div className="h-[340px] overflow-hidden rounded-md">
              <RouteMap gpsPoints={data.gps_points} reconstructedPoints={data.reconstructed_points} />
            </div>
          </section>
        </div>

        {/* Score + summary */}
        <section className="mt-4 rounded-lg border border-cardborder bg-white p-5">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-1">
              <div className="mb-1 text-xs uppercase tracking-wide text-slate-500">Integrity score</div>
              <ScoreGauge score={data.integrity_score ?? 0} flag={data.risk_flag || "Pass"} />
            </div>
            <div className="grid grid-cols-2 gap-4 lg:col-span-2 lg:grid-cols-4">
              <Stat label="Time above 8°C" value={`${summary.total_excursion_minutes ?? 0} min`} accent="text-failred" />
              <Stat label="Max temp" value={`${summary.max_temp_recorded ?? "—"}°C`} />
              <Stat label="Gaps reconstructed" value={summary.num_gaps_reconstructed ?? 0} />
              <Stat label="Confidence" value={`${Math.round((summary.confidence_score ?? 0) * 100)}%`} accent="text-passgreen" />
            </div>
          </div>
        </section>

        {/* Why this score */}
        <section className="mt-4 rounded-lg border border-cardborder bg-white p-5">
          <button onClick={() => setShowWhy((v) => !v)} className="flex w-full items-center justify-between text-left">
            <span className="text-sm font-semibold text-navy">Why this score?</span>
            <span className="text-slate-400">{showWhy ? "−" : "+"}</span>
          </button>
          {showWhy && (
            <div className="mt-3 space-y-2 text-sm text-slate-700">
              <p>
                Starting from a base of <b>100</b>, we subtract a penalty for every minute the
                cargo spent outside the WHO PQS safe band of <b>2–8°C</b>, and an additional
                Q10-weighted penalty that grows non-linearly with how far the temperature drifts
                above the upper limit (consistent with ICH Q5C cumulative damage to biologics).
              </p>
              <ul className="ml-5 list-disc text-sm">
                <li>Excursion penalty: <b>−{breakdown.excursion_penalty ?? 0}</b> ({summary.total_excursion_minutes ?? 0} excursion minutes × 0.8)</li>
                <li>Q10-weighted damage: <b>−{breakdown.q10_penalty ?? 0}</b> (severity-weighted, capped at 20)</li>
                <li>Confidence bonus: <b>+{breakdown.confidence_bonus ?? 0}</b> (granted when ≥50% sensor coverage)</li>
                <li>Final integrity score: <b>{breakdown.final_score ?? data.integrity_score}</b></li>
              </ul>
              <p className="text-xs text-slate-500">
                Gaps in sensor coverage were reconstructed using linear interpolation between
                bracketing readings, blended with Open-Meteo ambient temperature when the gap
                exceeded 2 hours, and anchored entirely to ambient when it exceeded 6 hours.
              </p>
            </div>
          )}
        </section>

        {/* Raw data */}
        <section className="mt-4 mb-12 rounded-lg border border-cardborder bg-white p-5">
          <button onClick={() => setShowRaw((v) => !v)} className="flex w-full items-center justify-between text-left">
            <span className="text-sm font-semibold text-navy">
              Raw sensor readings ({data.sensor_readings?.length || 0})
            </span>
            <span className="text-slate-400">{showRaw ? "−" : "+"}</span>
          </button>
          {showRaw && (
            <div className="mt-3 overflow-auto">
              <table className="min-w-full text-sm">
                <thead className="text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2 text-left">Timestamp</th>
                    <th className="px-3 py-2 text-left">Temperature (°C)</th>
                    <th className="px-3 py-2 text-left">Sensor</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.sensor_readings || []).map((r, i) => {
                    const out = r.temperature_celsius < 2 || r.temperature_celsius > 8;
                    return (
                      <tr key={i} className="border-t border-cardborder">
                        <td className="px-3 py-2 font-mono text-xs">{new Date(r.timestamp).toLocaleString()}</td>
                        <td className={`px-3 py-2 ${out ? "font-semibold text-failred" : ""}`}>
                          {r.temperature_celsius.toFixed(2)}
                        </td>
                        <td className="px-3 py-2">{r.sensor_id}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
