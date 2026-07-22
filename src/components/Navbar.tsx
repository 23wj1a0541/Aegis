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
          hour: "2-digit", minute: "2-digit", second: "2-digit",
          hour12: false, timeZoneName: "short",
        })
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <nav
      className="flex items-center justify-between px-5 border-b"
      style={{
        height: 48,
        backgroundColor: "rgba(13,17,23,0.95)",
        borderColor: activeCrisis ? "rgba(239,68,68,0.35)" : "rgba(30,41,59,0.9)",
        backdropFilter: "blur(12px)",
        transition: "border-color 0.4s ease",
      }}
    >
      {/* Left: title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="w-1.5 h-1.5 rounded-full bg-accent-blue animate-pulse shrink-0" aria-hidden="true" />
        <span className="text-xs font-bold tracking-widest uppercase text-slate-100 shrink-0">
          AEGIS
        </span>
        <span className="text-text-muted text-xs hidden sm:block shrink-0">—</span>
        <span className="text-text-muted text-[10px] tracking-wide hidden md:block truncate">
          Energy Supply Chain Resilience Command Center
        </span>
      </div>

      {/* Right */}
      <div className="flex items-center gap-3 shrink-0">
        <AnimatePresence>
          {activeCrisis && (
            <motion.span
              key={activeCrisis.id}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              className="hidden lg:block text-[9px] font-semibold tracking-widest uppercase max-w-[200px] truncate"
              style={{ color: "#f87171" }}
            >
              ⚠ {activeCrisis.label}
            </motion.span>
          )}
        </AnimatePresence>

        <span className="font-mono text-xs tabular-nums" style={{ color: "#3b82f6" }} aria-label="Current time">
          {time}
        </span>

        <AnimatePresence mode="wait">
          {activeCrisis ? (
            <motion.span
              key="crisis"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold tracking-wide"
              style={{
                backgroundColor: "rgba(239,68,68,0.1)",
                border: "1px solid rgba(239,68,68,0.32)",
                color: "#ef4444",
              }}
              role="status" aria-label="System status: crisis active"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-accent-red animate-pulse" aria-hidden="true" />
              CRISIS ACTIVE
            </motion.span>
          ) : (
            <motion.span
              key="nominal"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold tracking-wide"
              style={{
                backgroundColor: "rgba(34,197,94,0.1)",
                border: "1px solid rgba(34,197,94,0.28)",
                color: "#22c55e",
              }}
              role="status" aria-label="System status: nominal"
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
