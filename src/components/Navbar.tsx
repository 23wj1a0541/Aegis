"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useCrisisStore } from "@/store/crisisStore";

export default function Navbar() {
  const [time, setTime] = useState<string>("");
  const activeCrisis = useCrisisStore((s) => s.activeCrisis);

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
        borderColor: activeCrisis ? "rgba(239,68,68,0.4)" : "#1e293b",
        transition: "border-color 0.4s ease",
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
        {/* Active crisis label */}
        <AnimatePresence>
          {activeCrisis && (
            <motion.span
              key={activeCrisis.id}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              className="hidden md:block text-[10px] font-semibold tracking-widest uppercase truncate max-w-[220px]"
              style={{ color: "#f87171" }}
            >
              ⚠ {activeCrisis.label}
            </motion.span>
          )}
        </AnimatePresence>

        {/* Live clock */}
        <span
          className="font-mono text-sm tabular-nums text-accent-blue"
          aria-label="Current time"
        >
          {time}
        </span>

        {/* Status pill */}
        <AnimatePresence mode="wait">
          {activeCrisis ? (
            <motion.span
              key="crisis"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold tracking-wide"
              style={{
                backgroundColor: "rgba(239,68,68,0.1)",
                border: "1px solid rgba(239,68,68,0.35)",
                color: "#ef4444",
              }}
              role="status"
              aria-label="System status: crisis active"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-accent-red animate-pulse" aria-hidden="true" />
              CRISIS ACTIVE
            </motion.span>
          ) : (
            <motion.span
              key="nominal"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold tracking-wide"
              style={{
                backgroundColor: "rgba(34,197,94,0.1)",
                border: "1px solid rgba(34,197,94,0.3)",
                color: "#22c55e",
              }}
              role="status"
              aria-label="System status: nominal"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-accent-green animate-pulse" aria-hidden="true" />
              SYSTEM NOMINAL
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </nav>
  );
}
