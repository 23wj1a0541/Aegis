"use client";

import { useEffect, useRef, useState } from "react";
import { useCrisisStore } from "@/store/crisisStore";

const NOMINAL_SCORE = 82;
const R = 42;           // SVG circle radius
const STROKE = 6;
const C = 2 * Math.PI * R;  // circumference ≈ 263.9

function scoreFromCrisis(supplyLoss: number): number {
  // Each 10% supply loss reduces score by ~12 pts from nominal
  return Math.max(0, Math.round(NOMINAL_SCORE - (supplyLoss / 10) * 12));
}

function scoreColor(score: number): string {
  if (score >= 70) return "#22c55e";
  if (score >= 40) return "#f59e0b";
  return "#ef4444";
}

function scoreLabel(score: number): string {
  if (score >= 70) return "RESILIENT";
  if (score >= 40) return "DEGRADED";
  return "CRITICAL";
}

/** Ease-out cubic interpolation */
function easeOut(t: number) { return 1 - Math.pow(1 - t, 3); }

export default function ResilienceGauge() {
  const activeCrisis = useCrisisStore((s) => s.activeCrisis);
  const targetScore  = activeCrisis
    ? scoreFromCrisis(activeCrisis.supply_loss_pct)
    : NOMINAL_SCORE;

  const [displayScore, setDisplayScore] = useState(NOMINAL_SCORE);
  const fromRef  = useRef(NOMINAL_SCORE);
  const rafRef   = useRef<number>(0);

  useEffect(() => {
    const from     = displayScore;
    fromRef.current = from;
    const start    = performance.now();
    const DURATION = 1200;

    cancelAnimationFrame(rafRef.current);
    const tick = (now: number) => {
      const t      = Math.min((now - start) / DURATION, 1);
      const eased  = easeOut(t);
      setDisplayScore(Math.round(from + (targetScore - from) * eased));
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetScore]);

  const color   = scoreColor(displayScore);
  const label   = scoreLabel(displayScore);
  const filled  = (displayScore / 100) * C;
  const gap     = C - filled;
  // Rotate so arc starts at top (−90°)
  const dashOffset = 0;

  return (
    <div
      className="fixed top-[4.5rem] left-4 z-40 rounded-xl overflow-hidden"
      style={{
        background: "rgba(10,14,20,0.82)",
        border: "1px solid rgba(59,130,246,0.25)",
        boxShadow: "0 0 24px rgba(59,130,246,0.08)",
        backdropFilter: "blur(14px)",
        width: 140,
      }}
    >
      {/* Header */}
      <div
        className="px-3 py-2 flex items-center gap-1.5"
        style={{ borderBottom: "1px solid rgba(59,130,246,0.12)" }}
      >
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: color, boxShadow: `0 0 5px ${color}` }}
        />
        <span className="text-[9px] font-semibold tracking-widest uppercase"
          style={{ color: "#64748b" }}>
          Resilience
        </span>
      </div>

      {/* Dial */}
      <div className="flex flex-col items-center py-3 gap-1">
        <svg width="108" height="108" viewBox="0 0 108 108" aria-label={`Resilience score: ${displayScore}`}>
          {/* Track */}
          <circle
            cx="54" cy="54" r={R}
            fill="none"
            stroke="rgba(30,41,59,0.8)"
            strokeWidth={STROKE}
          />
          {/* Faint inner glow ring */}
          <circle
            cx="54" cy="54" r={R}
            fill="none"
            stroke={color}
            strokeWidth={STROKE + 6}
            strokeOpacity={0.06}
          />
          {/* Progress arc */}
          <circle
            cx="54" cy="54" r={R}
            fill="none"
            stroke={color}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={`${filled} ${gap}`}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 54 54)"
            style={{ transition: "stroke-dasharray 0.05s linear, stroke 0.6s ease" }}
          />
          {/* Score text */}
          <text
            x="54" y="50"
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="22"
            fontWeight="700"
            fontFamily="var(--font-jetbrains), monospace"
            fill={color}
            style={{ transition: "fill 0.6s ease" }}
          >
            {displayScore}
          </text>
          {/* /100 */}
          <text
            x="54" y="65"
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="9"
            fill="#475569"
            fontFamily="var(--font-jetbrains), monospace"
          >
            / 100
          </text>
        </svg>

        {/* Status label */}
        <span
          className="font-mono text-[9px] font-bold tracking-widest px-2 py-0.5 rounded"
          style={{
            color,
            background: `${color}18`,
            border: `1px solid ${color}44`,
            transition: "color 0.6s ease, background 0.6s ease, border-color 0.6s ease",
          }}
        >
          {label}
        </span>

        {/* Sub-label */}
        <span className="text-[8px] tracking-wide" style={{ color: "#334155" }}>
          NATIONAL ENERGY
        </span>
      </div>
    </div>
  );
}
