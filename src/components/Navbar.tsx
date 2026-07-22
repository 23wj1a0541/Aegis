"use client";

import { useEffect, useState } from "react";

export default function Navbar() {
  const [time, setTime] = useState<string>("");

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
          timeZoneName: "short",
        })
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <nav
      className="flex items-center justify-between px-6 py-3 border-b"
      style={{
        backgroundColor: "#0d1117",
        borderColor: "#1e293b",
      }}
    >
      {/* Title */}
      <div className="flex items-center gap-3">
        <span
          className="w-2 h-2 rounded-full bg-accent-blue animate-pulse"
          aria-hidden="true"
        />
        <span className="text-sm font-semibold tracking-widest uppercase text-slate-100">
          AEGIS
        </span>
        <span className="text-text-muted text-sm hidden sm:block">—</span>
        <span className="text-text-muted text-xs tracking-wide hidden sm:block">
          Energy Supply Chain Resilience Command Center
        </span>
      </div>

      {/* Right side: clock + status */}
      <div className="flex items-center gap-4">
        {/* Live clock */}
        <span
          className="font-mono text-sm tabular-nums text-accent-blue"
          aria-label="Current time"
        >
          {time}
        </span>

        {/* Status pill */}
        <span
          className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold tracking-wide"
          style={{
            backgroundColor: "rgba(34,197,94,0.1)",
            border: "1px solid rgba(34,197,94,0.3)",
            color: "#22c55e",
          }}
          role="status"
          aria-label="System status: nominal"
        >
          <span
            className="w-1.5 h-1.5 rounded-full bg-accent-green animate-pulse"
            aria-hidden="true"
          />
          SYSTEM NOMINAL
        </span>
      </div>
    </nav>
  );
}
