import React from "react";

export function RiskBadge({ flag, score }) {
  const map = {
    Pass: "bg-passbg text-passgreen border-passgreen/30",
    Warning: "bg-warnbg text-warnamber border-warnamber/30",
    Fail: "bg-failbg text-failred border-failred/30",
  };
  const cls = map[flag] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${cls}`}
    >
      <span className="h-2 w-2 rounded-full bg-current" />
      {flag}
      {score != null && <span className="opacity-70">· {score}</span>}
    </span>
  );
}
