"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useCrisisStore, type Crisis } from "@/store/crisisStore";

export default function CrisisPanel({ crises }: { crises: Crisis[] }) {
  const { activeCrisis, toggleCrisis } = useCrisisStore();

  return (
    <div
      className="fixed top-20 right-4 z-40 w-72 rounded-xl overflow-hidden"
      style={{
        background: "rgba(10, 14, 20, 0.88)",
        border: "1px solid rgba(59,130,246,0.4)",
        boxShadow: "0 0 24px rgba(59,130,246,0.15), inset 0 1px 0 rgba(59,130,246,0.1)",
        backdropFilter: "blur(12px)",
      }}
    >
      {/* Header */}
      <div
        className="px-4 py-3 flex items-center gap-2"
        style={{ borderBottom: "1px solid rgba(59,130,246,0.2)" }}
      >
        <span
          className="w-1.5 h-1.5 rounded-full"
          style={{ backgroundColor: "#3b82f6", boxShadow: "0 0 6px #3b82f6" }}
        />
        <span className="text-[10px] font-semibold tracking-widest uppercase text-slate-300">
          Simulate Crisis Scenario
        </span>
      </div>

      {/* Crisis cards */}
      <div className="p-2 space-y-1.5">
        {crises.map((crisis) => {
          const isActive = activeCrisis?.id === crisis.id;
          return (
            <CrisisCard
              key={crisis.id}
              crisis={crisis}
              isActive={isActive}
              onToggle={() => toggleCrisis(crisis)}
            />
          );
        })}
      </div>

      {/* Footer status */}
      <div
        className="px-4 py-2.5 flex items-center justify-between"
        style={{ borderTop: "1px solid rgba(30,41,59,0.8)" }}
      >
        <span className="text-[10px] text-text-muted uppercase tracking-wider">Status</span>
        <AnimatePresence mode="wait">
          {activeCrisis ? (
            <motion.span
              key="crisis"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              className="text-[10px] font-semibold tracking-wide"
              style={{ color: "#ef4444" }}
            >
              ⚠ CRISIS ACTIVE
            </motion.span>
          ) : (
            <motion.span
              key="nominal"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              className="text-[10px] font-semibold tracking-wide"
              style={{ color: "#22c55e" }}
            >
              ● NOMINAL
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function CrisisCard({
  crisis,
  isActive,
  onToggle,
}: {
  crisis: Crisis;
  isActive: boolean;
  onToggle: () => void;
}) {
  return (
    <motion.button
      onClick={onToggle}
      className="w-full text-left rounded-lg px-3 py-2.5 transition-colors duration-150 focus:outline-none focus-visible:ring-1 focus-visible:ring-blue-500"
      style={{
        background: isActive
          ? "rgba(239,68,68,0.08)"
          : "rgba(255,255,255,0.03)",
        border: isActive
          ? "1px solid rgba(239,68,68,0.5)"
          : "1px solid rgba(255,255,255,0.06)",
        cursor: "pointer",
      }}
      animate={
        isActive
          ? {
              boxShadow: [
                "0 0 0px rgba(239,68,68,0)",
                "0 0 12px rgba(239,68,68,0.3)",
                "0 0 0px rgba(239,68,68,0)",
              ],
            }
          : { boxShadow: "0 0 0px rgba(0,0,0,0)" }
      }
      transition={
        isActive
          ? { duration: 2, repeat: Infinity, ease: "easeInOut" }
          : { duration: 0.2 }
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p
            className="text-xs font-semibold leading-tight truncate"
            style={{ color: isActive ? "#fca5a5" : "#e2e8f0" }}
          >
            {crisis.label}
          </p>
          <p
            className="text-[10px] mt-0.5 leading-snug line-clamp-2"
            style={{ color: isActive ? "#fca5a5" : "#64748b", opacity: isActive ? 0.85 : 1 }}
          >
            {crisis.description}
          </p>
        </div>
        {/* Severity badge */}
        <span
          className="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded tabular-nums"
          style={{
            background: isActive ? "rgba(239,68,68,0.2)" : "rgba(245,158,11,0.1)",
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
