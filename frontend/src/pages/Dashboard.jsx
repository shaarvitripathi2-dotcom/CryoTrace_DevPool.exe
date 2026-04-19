import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Header } from "../components/Header.jsx";
import { RiskBadge } from "../components/RiskBadge.jsx";
import { listShipments } from "../api.js";
import { DUMMY_SHIPMENTS } from "../data/dummy.js";

function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hours ago`;
  return `${Math.floor(diff / 86400)} days ago`;
}

function MetricCard({ label, value, accent }) {
  return (
    <div className="flex-1 rounded-lg border border-cardborder bg-white px-5 py-4">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-2 text-3xl font-semibold ${accent || "text-navy"}`}>{value}</div>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [shipments, setShipments] = useState([]);
  const [filter, setFilter] = useState("All");
  const [usingDummy, setUsingDummy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await listShipments();
        if (cancelled) return;
        if (!data || data.length === 0) {
          setShipments(DUMMY_SHIPMENTS);
          setUsingDummy(true);
        } else {
          setShipments(data);
        }
      } catch {
        setShipments(DUMMY_SHIPMENTS);
        setUsingDummy(true);
      } finally {
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(
    () => (filter === "All" ? shipments : shipments.filter((s) => s.risk_flag === filter)),
    [shipments, filter]
  );

  const flagged = shipments.filter((s) => s.risk_flag === "Warning" || s.risk_flag === "Fail").length;
  const avgScore =
    shipments.length === 0
      ? 0
      : (
          shipments.reduce((acc, s) => acc + (s.integrity_score || 0), 0) /
          shipments.length
        ).toFixed(1);

  return (
    <div className="min-h-screen bg-appbg">
      <Header flaggedCount={flagged} />
      <main className="mx-auto max-w-7xl px-6 py-8">
        {usingDummy && (
          <div className="mb-4 rounded-md border border-warnamber/30 bg-warnbg px-4 py-2 text-xs text-warnamber">
            Showing demo data — backend not reachable. Start the FastAPI server to load real shipments.
          </div>
        )}

        {/* ── Vaccine Safety Score shortcut ── */}
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-navy">Shipments</h2>
          <button
            onClick={() => navigate("/vaccine-safety")}
            className="text-sm bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2 rounded-xl transition-colors"
          >
            Vaccine Safety Score →
          </button>
        </div>

        <div className="mb-6 flex flex-col gap-3 sm:flex-row">
          <MetricCard label="Total Shipments" value={shipments.length} />
          <MetricCard label="Flagged" value={flagged} accent="text-warnamber" />
          <MetricCard label="Avg Integrity Score" value={avgScore} accent="text-passgreen" />
        </div>

        <div className="mb-4 flex items-center gap-1 rounded-lg border border-cardborder bg-white p-1 text-sm w-fit">
          {["All", "Pass", "Warning", "Fail"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-md px-4 py-1.5 transition ${
                filter === f
                  ? "bg-navy text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="rounded-lg border border-cardborder bg-white p-12 text-center text-sm text-slate-400">
            Loading shipments…
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((s) => (
              <Link
                key={s.shipment_code}
                to={`/shipment/${s.shipment_code}`}
                className="group rounded-lg border border-cardborder bg-white p-5 transition hover:border-navy/40 hover:shadow-sm"
              >
                <div className="mb-3 flex items-start justify-between">
                  <div>
                    <div className="text-xs font-mono text-slate-500">{s.shipment_code}</div>
                    <div className="mt-1 text-sm font-semibold text-navy group-hover:underline">
                      {s.product_name}
                    </div>
                  </div>
                  <RiskBadge flag={s.risk_flag} score={s.integrity_score} />
                </div>
                <div className="text-xs text-slate-600">
                  {s.origin_city} → {s.destination_city}
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{timeAgo(s.created_at)}</span>
                  {s.excursion_minutes > 0 && (
                    <span className="text-failred">⚠ {s.excursion_minutes} min excursion</span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}