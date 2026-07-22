"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCrisisStore } from "@/store/crisisStore";
import { computeReroute, generateReason, type RerouteResult, type Supplier } from "@/lib/reroute";
import { useCountUp } from "@/hooks/useCountUp";
import AnalystBriefing from "./AnalystBriefing";
import ErrorBoundary from "./ErrorBoundary";

// ─── SPR calc ─────────────────────────────────────────────────────────────────
function sprDays(loss: number) { return Math.max(0, 9.5 - (loss / 10) * 1.2); }

// ─── Stat readout ─────────────────────────────────────────────────────────────
function StatReadout({ label, value, suffix, color, decimals = 0, animKey }: {
  label: string; value: number; suffix: string;
  color: string; decimals?: number; animKey: string | number;
}) {
  const display = useCountUp(value, 900, decimals, animKey);
  return (
    <div className="flex flex-col gap-0.5 min-w-0">
      <span className="text-[8px] uppercase tracking-widest truncate" style={{ color: "#64748b" }}>{label}</span>
      <span className="font-mono text-xl font-bold tabular-nums leading-none" style={{ color }}>
        {display}<span className="text-[11px] font-normal ml-0.5">{suffix}</span>
      </span>
    </div>
  );
}

// ─── Score badge ──────────────────────────────────────────────────────────────
function ScoreBadge({ score, animKey }: { score: number; animKey: string }) {
  const display = useCountUp(score, 700, 0, animKey);
  const color = score >= 70 ? "#22c55e" : score >= 50 ? "#f59e0b" : "#ef4444";
  return <span className="font-mono text-xl font-bold tabular-nums leading-none" style={{ color }}>{display}</span>;
}

// ─── Ranked card ──────────────────────────────────────────────────────────────
function RecommendationCard({ rank, result, animKey, delay }: {
  rank: number; result: RerouteResult; animKey: string; delay: number;
}) {
  const crisis = useCrisisStore((s) => s.activeCrisis);
  const reason = crisis ? generateReason(result, crisis) : "";
  const score  = result.viabilityScore;
  const borderColor = score >= 70 ? "rgba(34,197,94,0.22)" : score >= 50 ? "rgba(245,158,11,0.22)" : "rgba(239,68,68,0.18)";

  return (
    <motion.div
      initial={{ opacity: 0, x: 14 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.28, delay }}
      className="rounded-lg px-2.5 py-2"
      style={{ background: "rgba(255,255,255,0.025)", border: `1px solid ${borderColor}` }}
    >
      <div className="flex items-start gap-2.5">
        {/* Rank + score */}
        <div className="flex flex-col items-center shrink-0 w-7">
          <span className="text-[8px] font-bold" style={{ color: "#475569" }}>#{rank}</span>
          <ScoreBadge score={score} animKey={animKey} />
          <span className="text-[7px]" style={{ color: "#475569" }}>/100</span>
        </div>
        {/* Details */}
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold text-slate-200 leading-tight truncate">{result.supplier.name}</p>
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            <span className="text-[8px] px-1.5 py-0.5 rounded font-medium"
              style={{ background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.18)", color: "#93c5fd" }}>
              {result.supplier.grade}
            </span>
            <span className="text-[8px]" style={{ color: "#64748b" }}>
              +{result.rerouteSharePct.toFixed(1)}%
            </span>
          </div>
          <p className="text-[9px] mt-1 leading-relaxed" style={{ color: "#475569" }}>{reason}</p>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Main panel ───────────────────────────────────────────────────────────────
export default function RecommendationsPanel({ suppliers }: { suppliers: Supplier[] }) {
  const activeCrisis      = useCrisisStore((s) => s.activeCrisis);
  const crisisActivatedAt = useCrisisStore((s) => s.crisisActivatedAt);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [results, setResults]     = useState<RerouteResult[]>([]);
  const [animKey, setAnimKey]     = useState(0);
  const renderedRef = useRef(false);

  useEffect(() => {
    if (!activeCrisis) { setResults([]); setLatencyMs(null); renderedRef.current = false; return; }
    setResults(computeReroute(suppliers, activeCrisis).slice(0, 4));
    setAnimKey((k) => k + 1);
    renderedRef.current = false;
  }, [activeCrisis, suppliers]);

  useEffect(() => {
    if (!activeCrisis || !crisisActivatedAt || renderedRef.current || results.length === 0) return;
    const raf = requestAnimationFrame(() => {
      setLatencyMs(Math.round(performance.now() - crisisActivatedAt));
      renderedRef.current = true;
    });
    return () => cancelAnimationFrame(raf);
  }, [results, activeCrisis, crisisActivatedAt]);

  return (
    <AnimatePresence>
      {activeCrisis && (
        <motion.div
          key={activeCrisis.id}
          initial={{ opacity: 0, x: 32 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 32 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className="panel-w fixed z-40 right-4 flex flex-col gap-2 overflow-y-auto"
          style={{
            // crisis panel height: ~272px + 52px nav + 8px gap
            top: "calc(48px + 272px + 8px)",
            maxHeight: "calc(100vh - 48px - 272px - 16px)",
            paddingBottom: 6,
          }}
        >
          {/* ── Procurement card ── */}
          <div className="glass-panel shrink-0">
            <div className="panel-header">
              <span className="dot-accent" style={{ backgroundColor: "#f59e0b", boxShadow: "0 0 5px #f59e0b" }} />
              <span className="panel-title">Procurement Recommendations</span>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 px-3 py-2.5 gap-1"
              style={{ borderBottom: "1px solid rgba(30,41,59,0.6)" }}>
              <StatReadout label="Supply Gap" value={activeCrisis.supply_loss_pct} suffix="%" color="#ef4444" animKey={animKey} />
              <StatReadout label="Price Shock" value={activeCrisis.price_shock_pct} suffix="%" color="#f59e0b" animKey={animKey} />
              <StatReadout label="SPR Cover" value={sprDays(activeCrisis.supply_loss_pct)} suffix="d" color="#94a3b8" decimals={1} animKey={animKey} />
            </div>

            {/* Cards */}
            <div className="px-2 py-2 space-y-1.5">
              {results.map((r, i) => (
                <RecommendationCard
                  key={`${r.supplier.id}-${animKey}`}
                  rank={i + 1} result={r}
                  animKey={`${r.supplier.id}-${animKey}`}
                  delay={i * 0.065}
                />
              ))}
            </div>

            {/* Latency */}
            <div className="px-3 py-1.5 flex justify-end"
              style={{ borderTop: "1px solid rgba(30,41,59,0.5)" }}>
              <AnimatePresence mode="wait">
                {latencyMs !== null ? (
                  <motion.span key={latencyMs} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="font-mono text-[8px] tabular-nums" style={{ color: "#334155" }}>
                    Signal → Rec: <span style={{ color: "#22c55e" }}>{latencyMs}ms</span>
                  </motion.span>
                ) : (
                  <motion.span key="m" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="font-mono text-[8px]" style={{ color: "#334155" }}>
                    measuring…
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* ── AI Briefing card ── */}
          <ErrorBoundary name="AI Analyst Briefing">
            <AnalystBriefing suppliers={suppliers} />
          </ErrorBoundary>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
