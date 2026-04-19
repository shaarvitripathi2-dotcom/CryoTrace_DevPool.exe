import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getSafetyScore } from "../api";

const STATUS_STYLES = {
  Safe:               { ring: "ring-green-400",  badge: "bg-green-100 text-green-700",  dot: "bg-green-500"  },
  Warning:            { ring: "ring-yellow-400", badge: "bg-yellow-100 text-yellow-700",dot: "bg-yellow-400" },
  Unsafe:             { ring: "ring-red-400",    badge: "bg-red-100 text-red-700",      dot: "bg-red-500"    },
  "Insufficient Data":{ ring: "ring-gray-300",   badge: "bg-gray-100 text-gray-500",    dot: "bg-gray-400"   },
};

function StatCard({ label, value, unit = "" }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-col gap-1">
      <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-semibold text-slate-800">
        {value ?? "—"}
        {value != null && unit && (
          <span className="text-sm font-normal text-slate-500 ml-1">{unit}</span>
        )}
      </p>
    </div>
  );
}

export default function VaccineSafety() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [result,  setResult]  = useState(null);
  const [error,   setError]   = useState(null);

  const [safeMin,    setSafeMin]    = useState(2);
  const [safeMax,    setSafeMax]    = useState(8);
  const [idleTime,   setIdleTime]   = useState(0);
  const [insulation, setInsulation] = useState("medium");

  const sampleData = [
    { timestamp: "2024-01-01T08:00:00", inside_temp: 4,  outside_temp: 30 },
    { timestamp: "2024-01-01T09:00:00", inside_temp: 6,  outside_temp: 33 },
    { timestamp: "2024-01-01T10:00:00", inside_temp: 9,  outside_temp: 38 },
    { timestamp: "2024-01-01T11:00:00", inside_temp: 12, outside_temp: 42 },
    { timestamp: "2024-01-01T12:00:00", inside_temp: 7,  outside_temp: 36 },
    { timestamp: "2024-01-01T13:00:00", inside_temp: 5,  outside_temp: 31 },
  ];

  const handleCalculate = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = {
        timeSeriesData:     sampleData,
        safe_temp_min:      parseFloat(safeMin),
        safe_temp_max:      parseFloat(safeMax),
        idle_time:          parseFloat(idleTime),
        insulation_quality: insulation,
      };
      const res = await getSafetyScore(payload);
      setResult(res);
    } catch (e) {
      setError("Could not reach the backend. Is the server running?");
    } finally {
      setLoading(false);
    }
  };

  const styles = result ? (STATUS_STYLES[result.status] ?? STATUS_STYLES["Insufficient Data"]) : null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] px-6 py-8">
      <div className="max-w-3xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Vaccine Safety Score</h1>
            <p className="text-sm text-slate-500 mt-1">
              Compute cold-chain integrity based on temperature time-series data.
            </p>
          </div>
          <button
            onClick={() => navigate("/dashboard")}
            className="text-sm text-blue-600 hover:text-blue-800 font-medium border border-blue-200 px-4 py-2 rounded-xl hover:bg-blue-50 transition-colors"
          >
            ← Back to Dashboard
          </button>
        </div>

        {/* Config panel */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <h2 className="text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wide">
            Parameters
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-slate-500">Safe Min (°C)</label>
              <input
                type="number"
                value={safeMin}
                onChange={e => setSafeMin(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-slate-500">Safe Max (°C)</label>
              <input
                type="number"
                value={safeMax}
                onChange={e => setSafeMax(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-slate-500">Idle Time (hrs)</label>
              <input
                type="number"
                value={idleTime}
                onChange={e => setIdleTime(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-slate-500">Insulation</label>
              <select
                value={insulation}
                onChange={e => setInsulation(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          <button
            onClick={handleCalculate}
            disabled={loading}
            className="mt-5 w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
          >
            {loading ? "Calculating…" : "Calculate Safety Score"}
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-4 py-3">
            {error}
          </div>
        )}

        {/* Result card */}
        {result && styles && (
          <div className={`bg-white rounded-2xl border shadow-sm p-6 ring-2 ${styles.ring}`}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Result</h2>
              <span className={`flex items-center gap-2 text-sm font-semibold px-3 py-1 rounded-full ${styles.badge}`}>
                <span className={`w-2 h-2 rounded-full ${styles.dot}`} />
                {result.status}
              </span>
            </div>

            <div className="flex items-center justify-center mb-6">
              <div className={`w-28 h-28 rounded-full ring-8 ${styles.ring} flex flex-col items-center justify-center`}>
                <span className="text-3xl font-bold text-slate-800">{result.score}</span>
                <span className="text-xs text-slate-400">/ 1.00</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <StatCard label="Total Damage (D)"   value={result.damage}       />
              <StatCard label="Time Outside Range" value={result.time_outside} unit="pts" />
              <StatCard label="Max Temp Recorded"  value={result.max_temp}     unit="°C"  />
            </div>
          </div>
        )}

        {/* Empty state */}
        {!result && !loading && !error && (
          <div className="text-center text-slate-400 text-sm py-12 border border-dashed border-slate-200 rounded-2xl">
            Configure parameters above and click <strong>Calculate</strong> to see results.
          </div>
        )}

      </div>
    </div>
  );
}