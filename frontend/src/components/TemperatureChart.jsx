import React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ComposedChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Scatter,
} from "recharts";

function fmtTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const p = payload[0].payload;
  const sourceLabel =
    p.source === "sensor"
      ? "Sensor reading"
      : p.source === "ambient_anchored"
      ? "Reconstructed from ambient"
      : "Interpolated";
  return (
    <div className="rounded-md border border-cardborder bg-white p-3 text-xs shadow-md">
      <div className="font-semibold text-navy">{fmtTime(p.timestamp)}</div>
      <div>Temp: <b>{p.temperature_celsius.toFixed(2)}°C</b></div>
      <div className="text-slate-500">{sourceLabel}</div>
      {p.is_excursion && (
        <div className="mt-1 font-medium text-failred">⚠ Excursion</div>
      )}
    </div>
  );
}

export function TemperatureChart({ points }) {
  if (!points || points.length === 0)
    return (
      <div className="flex h-80 items-center justify-center text-sm text-slate-400">
        No reconstructed data yet.
      </div>
    );

  // Two parallel data series so we can render solid (sensor) vs dashed (reconstructed)
  const data = points.map((p) => ({
    ...p,
    t: new Date(p.timestamp).getTime(),
    sensor_temp: p.source === "sensor" ? p.temperature_celsius : null,
    recon_temp: p.source !== "sensor" ? p.temperature_celsius : null,
    excursion_dot: p.is_excursion ? p.temperature_celsius : null,
  }));

  const minT = Math.min(...points.map((p) => p.temperature_celsius), 0);
  const maxT = Math.max(...points.map((p) => p.temperature_celsius), 12);

  return (
    <ResponsiveContainer width="100%" height={360}>
      <ComposedChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
        <XAxis
          dataKey="t"
          type="number"
          domain={["dataMin", "dataMax"]}
          tickFormatter={(v) => fmtTime(new Date(v).toISOString())}
          stroke="#64748B"
          fontSize={11}
        />
        <YAxis
          domain={[Math.min(-1, minT - 1), Math.max(14, maxT + 1)]}
          stroke="#64748B"
          fontSize={11}
          label={{ value: "°C", angle: -90, position: "insideLeft", fill: "#64748B", fontSize: 11 }}
        />
        <Tooltip content={<CustomTooltip />} />
        {/* Safe zone band */}
        <ReferenceArea y1={2} y2={8} fill="#ECFDF5" fillOpacity={0.7} stroke="#0D9669" strokeOpacity={0.25} label={{ value: "Safe zone (2–8°C)", position: "insideTopRight", fill: "#0D9669", fontSize: 10 }} />
        <ReferenceLine y={2} stroke="#0D9669" strokeDasharray="2 4" />
        <ReferenceLine y={8} stroke="#0D9669" strokeDasharray="2 4" />
        {/* Solid line: real sensor */}
        <Line
          type="monotone"
          dataKey="sensor_temp"
          stroke="#0F2D52"
          strokeWidth={2.5}
          dot={false}
          isAnimationActive={false}
          connectNulls
        />
        {/* Dashed line: reconstructed */}
        <Line
          type="monotone"
          dataKey="recon_temp"
          stroke="#0F2D52"
          strokeWidth={2}
          strokeDasharray="6 4"
          dot={false}
          isAnimationActive={false}
          connectNulls
        />
        {/* Soft fill underneath for visual weight */}
        <Area
          type="monotone"
          dataKey="temperature_celsius"
          stroke="none"
          fill="#0F2D52"
          fillOpacity={0.06}
          isAnimationActive={false}
        />
        {/* Red excursion dots */}
        <Scatter dataKey="excursion_dot" fill="#DC2626" shape="circle" />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
