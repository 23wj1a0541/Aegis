"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCrisisStore } from "@/store/crisisStore";
import { computeReroute, generateReason, type Supplier } from "@/lib/reroute";

function TypingSkeleton() {
  return (
    <div className="space-y-2 py-1" aria-label="Loading briefing">
      {[100, 88, 94, 56].map((w, i) => (
        <motion.div key={i} className="h-1.5 rounded-full"
          style={{ width: `${w}%`, background: "rgba(59,130,246,0.1)" }}
          animate={{ opacity: [0.35, 0.75, 0.35] }}
          transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.14, ease: "easeInOut" }} />
      ))}
      <div className="flex items-center gap-1.5 pt-1">
        {[0, 1, 2].map((i) => (
          <motion.span key={i} className="w-1 h-1 rounded-full"
            style={{ backgroundColor: "#3b82f6" }}
            animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1.2, 0.8] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.2 }} />
        ))}
        <span className="text-[8px] ml-1" style={{ color: "#475569" }}>Analyst processing…</span>
      </div>
    </div>
  );
}

export default function AnalystBriefing({ suppliers }: { suppliers: Supplier[] }) {
  const activeCrisis = useCrisisStore((s) => s.activeCrisis);
  const [open, setOpen]         = useState(true);
  const [loading, setLoading]   = useState(false);
  const [briefing, setBriefing] = useState<string | null>(null);
  const [source, setSource]     = useState<"groq" | "fallback" | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => { if (activeCrisis) setOpen(true); }, [activeCrisis?.id]); // eslint-disable-line

  useEffect(() => {
    if (!activeCrisis) {
      setBriefing(null); setSource(null); setLoading(false);
      abortRef.current?.abort(); return;
    }
    const ranked = computeReroute(suppliers, activeCrisis).slice(0, 3);
    const recommendations = ranked.map((r, i) => ({
      rank: i + 1, supplierName: r.supplier.name,
      viabilityScore: r.viabilityScore, grade: r.supplier.grade,
      rerouteSharePct: r.rerouteSharePct, reason: generateReason(r, activeCrisis),
    }));

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBriefing(null); setSource(null); setLoading(true);

    fetch("/api/briefing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ crisis: activeCrisis, recommendations }),
      signal: ctrl.signal,
    })
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() as Promise<{ briefing: string; source: "groq" | "fallback" }>; })
      .then(({ briefing: t, source: s }) => { setBriefing(t); setSource(s); })
      .catch((e) => {
        if (e.name === "AbortError") return;
        setBriefing(`${activeCrisis.label} has disrupted India's crude supply chain. ${activeCrisis.description} Immediate procurement from alternative corridors is recommended.`);
        setSource("fallback");
      })
      .finally(() => setLoading(false));

    return () => ctrl.abort();
  }, [activeCrisis, suppliers]); // eslint-disable-line

  if (!activeCrisis) return null;

  return (
    <div className="glass-panel shrink-0">
      {/* Header */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full panel-header focus:outline-none hover:bg-white/[0.02] transition-colors"
        style={{ borderBottom: open ? undefined : "none" }}
        aria-expanded={open}
      >
        <span className="dot-accent" style={{ backgroundColor: "#a855f7", boxShadow: "0 0 5px #a855f7" }} />
        <span className="panel-title flex-1 text-left">AI Analyst Briefing</span>
        {source === "groq" && (
          <span className="text-[7px] px-1.5 py-0.5 rounded font-medium mr-2"
            style={{ background: "rgba(168,85,247,0.1)", border: "1px solid rgba(168,85,247,0.22)", color: "#c084fc" }}>
            Llama 3.3
          </span>
        )}
        {source === "fallback" && (
          <span className="text-[7px] px-1.5 py-0.5 rounded font-medium mr-2"
            style={{ background: "rgba(100,116,139,0.1)", border: "1px solid rgba(100,116,139,0.18)", color: "#64748b" }}>
            template
          </span>
        )}
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}
          className="text-slate-500 text-[10px]" aria-hidden="true">▾</motion.span>
      </button>

      {/* Body */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div key="body"
            initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: "easeInOut" }}
            style={{ overflow: "hidden" }}>
            <div className="px-4 py-3">
              {loading && <TypingSkeleton />}
              <AnimatePresence>
                {!loading && briefing && (
                  <motion.div key="text" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
                    {briefing.split(/\n\n+/).map((para, i) => (
                      <p key={i} className="text-[10px] leading-relaxed mb-2 last:mb-0" style={{ color: "#94a3b8" }}>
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
    </div>
  );
}
