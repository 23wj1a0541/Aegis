"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useCrisisStore, type Crisis } from "@/store/crisisStore";

export default function CrisisPanel({ crises }: { crises: Crisis[] }) {
  const { activeCrisis, toggleCrisis } = useCrisisStore();

  return (
    <div className="glass-panel panel-w fixed top-[52px] right-4 z-40">
      {/* Header */}
      <div className="panel-header">
        <span className="dot-accent" style={{ backgroundColor: "#3b82f6", boxShadow: "0 0 5px #3b82f6" }} />
        <span className="panel-title">Simulate Crisis Scenario</span>
      </div>

      {/* Cards */}
      <div className="p-2 space-y-1.5">
        {crises.map((crisis) => (
          <CrisisCard
            key={crisis.id}
            crisis={crisis}
            isActive={activeCrisis?.id === crisis.id}
            onToggle={() => toggleCrisis(crisis)}
          />
        ))}
      </div>

      {/* Footer */}
      <div
        className="px-4 py-2 flex items-center justify-between"
        style={{ borderTop: "1px solid rgba(30,41,59,0.7)" }}
      >
        <span className="text-[9px] uppercase tracking-widest" style={{ color: "#475569" }}>Status</span>
        <AnimatePresence mode="wait">
          {activeCrisis ? (
            <motion.span key="c" initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 6 }}
              className="text-[10px] font-semibold tracking-wide" style={{ color: "#ef4444" }}>
              ⚠ CRISIS ACTIVE
            </motion.span>
          ) : (
            <motion.span key="n" initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 6 }}
              className="text-[10px] font-semibold tracking-wide" style={{ color: "#22c55e" }}>
              ● NOMINAL
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function CrisisCard({ crisis, isActive, onToggle }: { crisis: Crisis; isActive: boolean; onToggle: () => void }) {
  return (
    <motion.button
      onClick={onToggle}
      className="btn-panel w-full text-left px-3 py-2.5"
      style={{
        background: isActive ? "rgba(239,68,68,0.07)" : undefined,
        borderColor: isActive ? "rgba(239,68,68,0.45)" : undefined,
      }}
      animate={isActive
        ? { boxShadow: ["0 0 0px rgba(239,68,68,0)", "0 0 10px rgba(239,68,68,0.28)", "0 0 0px rgba(239,68,68,0)"] }
        : { boxShadow: "none" }}
      transition={isActive ? { duration: 2, repeat: Infinity, ease: "easeInOut" } : { duration: 0.15 }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold leading-tight truncate"
            style={{ color: isActive ? "#fca5a5" : "#e2e8f0" }}>
            {crisis.label}
          </p>
          <p className="text-[9px] mt-0.5 leading-snug line-clamp-2"
            style={{ color: isActive ? "#fca5a580" : "#64748b" }}>
            {crisis.description}
          </p>
        </div>
        <span
          className="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded tabular-nums"
          style={{
            background: isActive ? "rgba(239,68,68,0.18)" : "rgba(245,158,11,0.1)",
            color: isActive ? "#ef4444" : "#f59e0b",
            border: `1px solid ${isActive ? "rgba(239,68,68,0.3)" : "rgba(245,158,11,0.2)"}`,
          }}
        >
          -{crisis.supply_loss_pct}%
        </span>
      </div>
    </motion.button>
  );
}
