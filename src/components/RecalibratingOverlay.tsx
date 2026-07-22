"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface Props {
  active: boolean;
}

export default function RecalibratingOverlay({ active }: Props) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!active) {
      setProgress(0);
      return;
    }
    setProgress(0);
    const start = performance.now();
    const DURATION = 800;
    let raf: number;
    const tick = (now: number) => {
      const p = Math.min((now - start) / DURATION, 1);
      setProgress(p);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="recalibrating"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="absolute inset-0 z-30 pointer-events-none flex items-center justify-center"
        >
          {/* Radial sweep — conic gradient that rotates */}
          <motion.div
            className="absolute inset-0"
            style={{
              background:
                "conic-gradient(from 0deg, transparent 60%, rgba(59,130,246,0.08) 100%)",
            }}
            animate={{ rotate: 360 }}
            transition={{ duration: 0.8, ease: "linear" }}
          />

          {/* Centre label */}
          <div
            className="relative flex flex-col items-center gap-3 rounded-xl px-8 py-5"
            style={{
              background: "rgba(10,14,20,0.82)",
              border: "1px solid rgba(59,130,246,0.35)",
              boxShadow: "0 0 32px rgba(59,130,246,0.12)",
              backdropFilter: "blur(10px)",
            }}
          >
            <div className="flex items-center gap-2">
              {/* Spinning ring */}
              <motion.span
                className="block w-3 h-3 rounded-full border-2"
                style={{ borderColor: "#3b82f6", borderTopColor: "transparent" }}
                animate={{ rotate: 360 }}
                transition={{ duration: 0.6, repeat: Infinity, ease: "linear" }}
              />
              <span className="font-mono text-xs tracking-widest uppercase text-blue-400">
                Recalibrating Routes…
              </span>
            </div>

            {/* Progress bar */}
            <div
              className="w-48 h-0.5 rounded-full overflow-hidden"
              style={{ background: "rgba(59,130,246,0.15)" }}
            >
              <motion.div
                className="h-full rounded-full"
                style={{
                  background: "linear-gradient(90deg, #1d4ed8, #3b82f6)",
                  width: `${progress * 100}%`,
                }}
              />
            </div>

            <span
              className="font-mono text-[10px] tabular-nums"
              style={{ color: "#64748b" }}
            >
              {Math.round(progress * 100)}%
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
