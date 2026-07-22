"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCrisisStore } from "@/store/crisisStore";
import { computeReroute, generateReason, type RerouteResult, type Supplier } from "@/lib/reroute";
import { useCountUp } from "@/hooks/useCountUp";
import AnalystBriefing from "./AnalystBriefing";

// ─── SPR cover calc ──────────────────────────────────────────────────────────
// Base: 9.5 days. Each 10% supply loss trims ~1.2 days.
function sprDays(supplyLossPct: number): number {
  return Math.max(0, 9.5 - (supplyLossPct / 10) * 1.2);
}

// ─── Stat readout ─────────────────────────────────────────────────────────────
function StatReadout({
  label,
  value,
  suffix,
  color,
  decimals = 0,
  animKey,
}: {
  label: string;
  value: number;
  suffix: string;
  color: string;
  decimals?: number;
  animKey: string | number;
}) {
  const display = useCountUp(value, 900, decimals, animKey);
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[9px] uppercase tracking-widest" style={{ color: "#64748b" }}>
        {label}
      </span>
      <span className="font-mono text-2xl font-bold tabular-nums leading-none" style={{ color }}>
        {display}
        <span className="text-sm font-normal ml-0.5" style={{ color }}>
          {suffix}
        </span>
      </span>
    </div>
  );
}

// ─── Viability score with count-up ───────────────────────────────────────────
function ScoreBadge({ score, animKey }: { score: number; animKey: string }) {
  const display = useCountUp(score, 700, 0, animKey);
  const color =
    score >= 70 ? "#22c55e" : score >= 50 ? "#f59e0b" : "#ef4444";
  return (
    <span
      className="font-mono text-2xl font-bold tabular-nums leading-none"
      style={{ color }}
    >
      {display}
    </span>
  );
}

// ─── Single ranked card ───────────────────────────────────────────────────────
function RecommendationCard({
  rank,
  result,
  animKey,
  delay,
}: {
  rank: number;
  result: RerouteResult;
  animKey: string;
  delay: number;
}) {
  const crisis = useCrisisStore((s) => s.activeCrisis);
  const reason = crisis ? generateReason(result, crisis) : "";
  const score = result.viabilityScore;
  const borderColor =
    score >= 70
      ? "rgba(34,197,94,0.25)"
      : score >= 50
      ? "rgba(245,158,11,0.25)"
      : "rgba(239,68,68,0.2)";

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, delay }}
      className="rounded-lg px-3 py-2.5"
      style={{
        background: "rgba(255,255,255,0.03)",
        border: `1px solid ${borderColor}`,
      }}
    >
      <div className="flex items-start gap-3">
        {/* Rank + score */}
        <div className="flex flex-col items-center shrink-0 w-8">
          <span className="text-[9px] font-bold" style={{ color: "#475569" }}>
            #{rank}
          </span>
          <ScoreBadge score={score} animKey={animKey} />
          <span className="text-[8px]" style={{ color: "#475569" }}>
            /100
          </span>
        </div>

        {/* Details */}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-slate-200 leading-tight truncate">
            {result.supplier.name}
          </p>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <span
              className="text-[9px] px-1.5 py-0.5 rounded font-medium"
              style={{
                background: "rgba(59,130,246,0.1)",
                border: "1px solid rgba(59,130,246,0.2)",
                color: "#93c5fd",
              }}
            >
              {result.supplier.grade}
            </span>
            <span className="text-[9px]" style={{ color: "#64748b" }}>
              +{result.rerouteSharePct.toFixed(1)}% redirected
            </span>
          </div>
          <p
            className="text-[9px] mt-1 leading-relaxed"
            style={{ color: "#475569" }}
          >
            {reason}
          </p>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Main panel ──────────────────────────────────────────────────────────────

export default function RecommendationsPanel({
  suppliers,
}: {
  suppliers: Supplier[];
}) {
  const activeCrisis      = useCrisisStore((s) => s.activeCrisis);
  const crisisActivatedAt = useCrisisStore((s) => s.crisisActivatedAt);
  const [latencyMs, setLatencyMs]     = useState<number | null>(null);
  const [results, setResults]         = useState<RerouteResult[]>([]);
  const [animKey, setAnimKey]         = useState(0);
  const renderedRef = useRef(false);

  // Recompute whenever crisis changes
  useEffect(() => {
    if (!activeCrisis) {
      setResults([]);
      setLatencyMs(null);
      renderedRef.current = false;
      return;
    }
    const ranked = computeReroute(suppliers, activeCrisis);
    setResults(ranked.slice(0, 4));
    setAnimKey((k) => k + 1);
    renderedRef.current = false;
  }, [activeCrisis, suppliers]);

  // Measure latency: from click → this effect ran (panel rendered)
  useEffect(() => {
    if (!activeCrisis || !crisisActivatedAt || renderedRef.current) return;
    if (results.length === 0) return;
    // rAF to ensure paint happened
    const raf = requestAnimationFrame(() => {
      setLatencyMs(Math.round(performance.now() - crisisActivatedAt));
      renderedRef.current = true;
    });
    return () => cancelAnimationFrame(raf);
  }, [results, activeCrisis, crisisActivatedAt]);

  const isVisible = !!activeCrisis;

  return (
    <AnimatePresence>
      {isVisible && activeCrisis && (
        <motion.div
          key={activeCrisis.id}
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 40 }}
          transition={{ type: "spring", stiffness: 280, damping: 28 }}
          className="fixed z-40 right-4 w-72 flex flex-col gap-2 overflow-y-auto"
          style={{
            top: "calc(5rem + 288px)",
            maxHeight: "calc(100vh - 5rem - 288px - 12px)",
            paddingBottom: "8px",
          }}
        >
          {/* ── Procurement recommendations card ── */}
          <div
            className="rounded-xl overflow-hidden shrink-0"
            style={{
              background: "rgba(10, 14, 20, 0.92)",
              border: "1px solid rgba(59,130,246,0.3)",
              boxShadow:
                "0 0 24px rgba(59,130,246,0.1), inset 0 1px 0 rgba(59,130,246,0.08)",
              backdropFilter: "blur(14px)",
            }}
          >
            {/* Header */}
            <div
              className="px-4 py-3 flex items-center justify-between"
              style={{ borderBottom: "1px solid rgba(59,130,246,0.15)" }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    backgroundColor: "#f59e0b",
                    boxShadow: "0 0 6px #f59e0b",
                  }}
                />
                <span className="text-[10px] font-semibold tracking-widest uppercase text-slate-300">
                  Procurement Recommendations
                </span>
              </div>
            </div>

            {/* Stat readouts */}
            <div
              className="grid grid-cols-3 gap-0 px-4 py-3"
              style={{ borderBottom: "1px solid rgba(30,41,59,0.7)" }}
            >
              <StatReadout
                label="Supply Gap"
                value={activeCrisis.supply_loss_pct}
                suffix="%"
                color="#ef4444"
                animKey={animKey}
              />
              <StatReadout
                label="Price Shock"
                value={activeCrisis.price_shock_pct}
                suffix="%"
                color="#f59e0b"
                animKey={animKey}
              />
              <StatReadout
                label="SPR Cover"
                value={sprDays(activeCrisis.supply_loss_pct)}
                suffix="d"
                color="#94a3b8"
                decimals={1}
                animKey={animKey}
              />
            </div>

            {/* Ranked cards */}
            <div className="px-2 py-2 space-y-1.5">
              {results.map((r, i) => (
                <RecommendationCard
                  key={`${r.supplier.id}-${animKey}`}
                  rank={i + 1}
                  result={r}
                  animKey={`${r.supplier.id}-${animKey}`}
                  delay={i * 0.07}
                />
              ))}
            </div>

            {/* Latency badge */}
            <div
              className="px-4 py-2 flex items-center justify-end"
              style={{ borderTop: "1px solid rgba(30,41,59,0.6)" }}
            >
              <AnimatePresence mode="wait">
                {latencyMs !== null ? (
                  <motion.span
                    key={latencyMs}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="font-mono text-[9px] tabular-nums"
                    style={{ color: "#334155" }}
                  >
                    Signal → Recommendation:{" "}
                    <span style={{ color: "#22c55e" }}>{latencyMs}ms</span>
                  </motion.span>
                ) : (
                  <motion.span
                    key="measuring"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="font-mono text-[9px]"
                    style={{ color: "#334155" }}
                  >
                    measuring…
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* ── AI Analyst Briefing card ── */}
          <AnalystBriefing suppliers={suppliers} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
