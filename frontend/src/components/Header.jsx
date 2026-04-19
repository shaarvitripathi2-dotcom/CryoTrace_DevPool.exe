import React from "react";

export function Header({ flaggedCount = 0 }) {
  return (
    <header className="sticky top-0 z-20 border-b border-cardborder bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-navy text-white">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3" strokeLinecap="round" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-navy">CryoTrace</div>
            <div className="text-[11px] text-slate-500">Cold Chain Integrity Monitor</div>
          </div>
        </div>
        {flaggedCount > 0 && (
          <span className="inline-flex items-center gap-2 rounded-full border border-warnamber/30 bg-warnbg px-3 py-1 text-xs font-medium text-warnamber">
            <span className="h-2 w-2 rounded-full bg-warnamber" />
            {flaggedCount} batches flagged
          </span>
        )}
      </div>
    </header>
  );
}
