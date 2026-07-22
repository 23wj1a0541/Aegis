"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCrisisStore } from "@/store/crisisStore";
import { computeReroute, generateReason, type Supplier } from "@/lib/reroute";

// ─── Typing skeleton ──────────────────────────────────────────────────────────

function TypingSkeleton() {
  return (
    <div className="space-y-2 py-1" aria-label="Loading briefing">
      {[100, 90, 95, 60].map((w, i) => (
        <motion.div
          key={i}
          className="h-2 rounded-full"
          style={{
            width: `${w}%`,
            background: "rgba(59,130,246,0.1)",
          }}
          animate={{ opacity: [0.4, 0.8, 0.4] }}
          transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.15, ease: "easeInOut" }}
        />
      ))}
      <div className="flex items-center gap-1.5 pt-1">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="w-1 h-1 rounded-full"
            style={{ backgroundColor: "#3b82f6" }}
            animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1.2, 0.8] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.2, ease: "easeInOut" }}
          />
        ))}
        <span className="text-[9px] ml-1" style={{ color: "#475569" }}>
          Analyst processing…
        </span>
      </div>
    </div>
  );
}

// ─── Main card ────────────────────────────────────────────────────────────────

export default function AnalystBriefing({ suppliers }: { suppliers: Supplier[] }) {
  const activeCrisis = useCrisisStore((s) => s.activeCrisis);

  const [open, setOpen]           = useState(true);
  const [loading, setLoading]     = useState(false);
  const [briefing, setBriefing]   = useState<string | null>(null);
  const [source, setSource]       = useState<"groq" | "fallback" | null>(null);
  const abortRef                  = useRef<AbortController | null>(null);

  // Auto-open when a new crisis activates
  useEffect(() => {
    if (activeCrisis) setOpen(true);
  }, [activeCrisis?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch briefing whenever crisis changes
  useEffect(() => {
    if (!activeCrisis) {
      setBriefing(null);
      setSource(null);
      setLoading(false);
      abortRef.current?.abort();
      return;
    }

    // Build recommendations payload
    const ranked = computeReroute(suppliers, activeCrisis).slice(0, 3);
    const recommendations = ranked.map((r, i) => ({
      rank: i + 1,
      supplierName: r.supplier.name,
      viabilityScore: r.viabilityScore,
      grade: r.supplier.grade,
      rerouteSharePct: r.rerouteSharePct,
      reason: generateReason(r, activeCrisis),
    }));

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setBriefing(null);
    setSource(null);
    setLoading(true);

    fetch("/api/briefing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ crisis: activeCrisis, recommendations }),
      signal: ctrl.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<{ briefing: string; source: "groq" | "fallback" }>;
      })
      .then(({ briefing: text, source: src }) => {
        setBriefing(text);
        setSource(src);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        // Hard fallback: construct sentence client-side so the demo never breaks
        setBriefing(
          `${activeCrisis.label} has disrupted India's crude supply chain. ` +
          `${activeCrisis.description} ` +
          `Immediate procurement from alternative non-affected corridors is recommended.`
        );
        setSource("fallback");
      })
      .finally(() => setLoading(false));

    return () => ctrl.abort();
  }, [activeCrisis, suppliers]); // eslint-disable-line react-hooks/exhaustive-deps

  // Don't render if no crisis
  if (!activeCrisis) return null;

  return (
    <motion.div
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 40 }}
      transition={{ type: "spring", stiffness: 280, damping: 28, delay: 0.05 }}
      className="rounded-xl overflow-hidden"
      style={{
        background: "rgba(10, 14, 20, 0.92)",
        border: "1px solid rgba(59,130,246,0.25)",
        boxShadow: "0 0 20px rgba(59,130,246,0.08)",
        backdropFilter: "blur(14px)",
      }}
    >
      {/* Header — clickable to collapse */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-2.5 flex items-center justify-between focus:outline-none"
        style={{ borderBottom: open ? "1px solid rgba(59,130,246,0.12)" : "none" }}
        aria-expanded={open}
      >
        <div className="flex items-center gap-2">
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: "#a855f7", boxShadow: "0 0 6px #a855f7" }}
          />
          <span className="text-[10px] font-semibold tracking-widest uppercase text-slate-300">
            AI Analyst Briefing
          </span>
          {source === "groq" && (
            <span
              className="text-[8px] px-1.5 py-0.5 rounded font-medium"
              style={{
                background: "rgba(168,85,247,0.1)",
                border: "1px solid rgba(168,85,247,0.25)",
                color: "#c084fc",
              }}
            >
              Llama 3.3
            </span>
          )}
          {source === "fallback" && (
            <span
              className="text-[8px] px-1.5 py-0.5 rounded font-medium"
              style={{
                background: "rgba(100,116,139,0.1)",
                border: "1px solid rgba(100,116,139,0.2)",
                color: "#64748b",
              }}
            >
              template
            </span>
          )}
        </div>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          className="text-slate-500 text-xs"
          aria-hidden="true"
        >
          ▾
        </motion.span>
      </button>

      {/* Body */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            style={{ overflow: "hidden" }}
          >
            <div className="px-4 py-3">
              {loading && <TypingSkeleton />}

              <AnimatePresence>
                {!loading && briefing && (
                  <motion.div
                    key="text"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                  >
                    {/* Split on double-newline to render paragraphs */}
                    {briefing.split(/\n\n+/).map((para, i) => (
                      <p
                        key={i}
                        className="text-[11px] leading-relaxed mb-2 last:mb-0"
                        style={{ color: "#94a3b8" }}
                      >
                        {para.trim()}
                      </p>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
