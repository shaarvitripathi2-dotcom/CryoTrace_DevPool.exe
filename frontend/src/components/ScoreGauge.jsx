import React from "react";

export function ScoreGauge({ score = 0, flag = "Pass" }) {
  const colors = {
    Pass: "#0D9669",
    Warning: "#D97706",
    Fail: "#DC2626",
  };
  const pct = Math.max(0, Math.min(100, score));
  const color = colors[flag] || "#0F2D52";
  return (
    <div className="w-full">
      <div className="mb-2 flex items-baseline gap-3">
        <span className="text-4xl font-bold text-navy">{score}</span>
        <span className="text-sm font-medium" style={{ color }}>
          {flag}
        </span>
      </div>
      <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-slate-400">
        <span>0</span><span>60</span><span>85</span><span>100</span>
      </div>
    </div>
  );
}
