"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import type { GlobeMethods } from "react-globe.gl";
import { useCrisisStore } from "@/store/crisisStore";
import { computeReroute } from "@/lib/reroute";
import RecalibratingOverlay from "./RecalibratingOverlay";

const Globe = dynamic(() => import("react-globe.gl"), { ssr: false });

// ─── Types ────────────────────────────────────────────────────────────────────

interface Refinery { name: string; lat: number; lng: number; capacity_bpd: number }
interface Supplier {
  id: string; name: string; lat: number; lng: number;
  region: "hormuz" | "non-hormuz"; base_share_pct: number; grade: string;
}
interface WorldData { refineries: Refinery[]; suppliers: Supplier[] }

interface ArcDatum {
  startLat: number; startLng: number; endLat: number; endLng: number;
  color: string; supplier: Supplier; refinery: Refinery; _idx: number;
}
interface RingDatum {
  lat: number; lng: number; maxR: number;
  propagationSpeed: number; repeatPeriod: number; color: string;
}

// A moving dot on the globe surface
interface TankerDatum {
  id: string;
  arc: ArcDatum;
  progress: number;   // 0–1 position along arc
  opacity: number;    // 0–1 (fades to 0 for affected routes)
  dying: boolean;     // true = animate to opacity 0 then remove
  reroute: boolean;   // true = this is an extra reroute tanker
}

interface TooltipState { x: number; y: number; supplier: Supplier }

// Phase of crisis transition
type CrisisPhase = "nominal" | "recalibrating" | "active";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function slerp(
  lat1: number, lng1: number, lat2: number, lng2: number, t: number
): [number, number] {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const φ1 = toRad(lat1), λ1 = toRad(lng1), φ2 = toRad(lat2), λ2 = toRad(lng2);
  const x1 = Math.cos(φ1)*Math.cos(λ1), y1 = Math.cos(φ1)*Math.sin(λ1), z1 = Math.sin(φ1);
  const x2 = Math.cos(φ2)*Math.cos(λ2), y2 = Math.cos(φ2)*Math.sin(λ2), z2 = Math.sin(φ2);
  const dot = x1*x2 + y1*y2 + z1*z2;
  const omega = Math.acos(Math.min(Math.max(dot, -1), 1));
  if (omega < 1e-10) return [lat1, lng1];
  const sinO = Math.sin(omega);
  const s1 = Math.sin((1-t)*omega)/sinO, s2 = Math.sin(t*omega)/sinO;
  return [
    toDeg(Math.asin(Math.min(Math.max(s1*z1 + s2*z2, -1), 1))),
    toDeg(Math.atan2(s1*y1 + s2*y2, s1*x1 + s2*x2)),
  ];
}

function buildBaseTankers(arcs: ArcDatum[]): TankerDatum[] {
  return arcs.map((arc, i) => ({
    id: `base-${arc.supplier.id}-${arc.refinery.name}-${i}`,
    arc, progress: Math.random(), opacity: 1, dying: false, reroute: false,
  }));
}

// ─── Main component ────────────────────────────────────────────────────────────

export default function GlobeView({ data }: { data: WorldData }) {
  const globeRef       = useRef<GlobeMethods>(undefined);
  const containerRef   = useRef<HTMLDivElement>(null);
  const animRef        = useRef<number>(0);
  const tankersRef     = useRef<TankerDatum[]>([]);
  const autoRotate     = useRef(true);
  const prevCrisisId   = useRef<string | null>(null);

  const [size, setSize]       = useState({ w: 800, h: 800 });
  const [arcs, setArcs]       = useState<ArcDatum[]>([]);
  const [tankers, setTankers] = useState<TankerDatum[]>([]);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [phase, setPhase]     = useState<CrisisPhase>("nominal");

  const activeCrisis = useCrisisStore((s) => s.activeCrisis);

  // ── Resize observer ──────────────────────────────────────────────────────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((e) => {
      const { width, height } = e[0].contentRect;
      setSize({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── Build base arcs once ─────────────────────────────────────────────────
  useEffect(() => {
    const newArcs: ArcDatum[] = [];
    let idx = 0;
    data.suppliers.forEach((supplier) => {
      data.refineries.forEach((refinery) => {
        newArcs.push({
          startLat: supplier.lat, startLng: supplier.lng,
          endLat: refinery.lat, endLng: refinery.lng,
          color: supplier.region === "hormuz" ? "#3b82f6" : "#22c55e",
          supplier, refinery, _idx: idx++,
        });
      });
    });
    setArcs(newArcs);
    const baseTankers = buildBaseTankers(newArcs);
    tankersRef.current = baseTankers;
    setTankers([...baseTankers]);
  }, [data]);

  // ── RAF loop — advance progress & fade dying tankers ────────────────────
  useEffect(() => {
    const PERIOD_MS   = 8000;
    const FADE_RATE   = 1 / (1.5 * 60); // fade out over ~1.5 s @ 60 fps
    let last = performance.now();

    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      const dtFrames = dt / (1000 / 60);

      tankersRef.current = tankersRef.current
        .map((t) => {
          const newProgress = (t.progress + dt / PERIOD_MS) % 1;
          if (t.dying) {
            const newOpacity = Math.max(0, t.opacity - FADE_RATE * dtFrames);
            return { ...t, progress: newProgress, opacity: newOpacity };
          }
          return { ...t, progress: newProgress };
        })
        .filter((t) => !(t.dying && t.opacity <= 0));

      setTankers([...tankersRef.current]);
      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, []);

  // ── Crisis transition logic ──────────────────────────────────────────────
  useEffect(() => {
    const crisisId = activeCrisis?.id ?? null;
    if (crisisId === prevCrisisId.current) return;
    prevCrisisId.current = crisisId;

    if (!activeCrisis) {
      // Returning to nominal — rebuild clean base tankers from current arcs
      setPhase("nominal");
      const current = tankersRef.current;
      // Keep only non-reroute, un-dying; reset opacity
      const cleaned = current
        .filter((t) => !t.reroute)
        .map((t) => ({ ...t, dying: false, opacity: 1 }));
      tankersRef.current = cleaned;
      setTankers([...cleaned]);
      return;
    }

    // ── New crisis activated ──────────────────────────────────────────────

    // 1. Mark affected tankers as dying
    const affectedRegions = new Set(activeCrisis.affected_regions);
    tankersRef.current = tankersRef.current.map((t) => {
      const s = t.arc.supplier;
      const isAff = affectedRegions.has(s.region) || affectedRegions.has(s.id);
      return isAff ? { ...t, dying: true } : t;
    });
    setTankers([...tankersRef.current]);

    // 2. Show recalibrating for 800 ms, then spawn reroute tankers
    setPhase("recalibrating");

    const timer = setTimeout(() => {
      setPhase("active");

      // Compute reroute weights
      const rerouteResults = computeReroute(data.suppliers, activeCrisis);
      const totalViability = rerouteResults.reduce((s, r) => s + r.viabilityScore, 0);

      // Remove any stale reroute tankers from a previous crisis
      const base = tankersRef.current.filter((t) => !t.reroute);

      // For each unaffected arc, spawn 2–3 extra reroute tankers
      const newArcs = arcs.filter((arc) => {
        const s = arc.supplier;
        return !affectedRegions.has(s.region) && !affectedRegions.has(s.id);
      });

      const extraTankers: TankerDatum[] = [];
      newArcs.forEach((arc) => {
        const result = rerouteResults.find((r) => r.supplier.id === arc.supplier.id);
        if (!result) return;
        // Scale extra dots: 2 base + 1 more if high viability share
        const weight = totalViability > 0 ? result.viabilityScore / totalViability : 0;
        const count = weight > 0.18 ? 3 : 2;
        for (let k = 0; k < count; k++) {
          extraTankers.push({
            id: `reroute-${arc.supplier.id}-${arc.refinery.name}-${k}-${Date.now()}`,
            arc,
            progress: Math.random(),
            opacity: 1,
            dying: false,
            reroute: true,
          });
        }
      });

      tankersRef.current = [...base, ...extraTankers];
      setTankers([...tankersRef.current]);
    }, 800);

    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCrisis]);

  // ── Reroute results for arc thickness ───────────────────────────────────
  const rerouteResults = useMemo(
    () => computeReroute(data.suppliers, activeCrisis),
    [data.suppliers, activeCrisis]
  );

  const rerouteById = useMemo(() => {
    const m = new Map<string, number>();
    rerouteResults.forEach((r) => m.set(r.supplier.id, r.viabilityScore));
    return m;
  }, [rerouteResults]);

  // ── Per-arc derived props ────────────────────────────────────────────────
  const affectedIds = useMemo(() => {
    const s = new Set<string>();
    if (!activeCrisis) return s;
    const regions = new Set(activeCrisis.affected_regions);
    data.suppliers.forEach((sup) => {
      if (regions.has(sup.region) || regions.has(sup.id)) s.add(sup.id);
    });
    return s;
  }, [activeCrisis, data.suppliers]);

  const getArcColor = useCallback((arc: ArcDatum): string => {
    if (phase === "nominal" || phase === "recalibrating") {
      return arc.supplier.region === "hormuz" ? "#3b82f6" : "#22c55e";
    }
    if (affectedIds.has(arc.supplier.id)) return "rgba(239,68,68,0.15)";
    const score = rerouteById.get(arc.supplier.id) ?? 0;
    const bright = 0.4 + (score / 100) * 0.6; // 0.4–1.0
    return arc.supplier.region === "hormuz"
      ? `rgba(59,130,246,${bright.toFixed(2)})`
      : `rgba(34,197,94,${bright.toFixed(2)})`;
  }, [phase, affectedIds, rerouteById]);

  const getArcStroke = useCallback((arc: ArcDatum): number => {
    if (!activeCrisis || phase !== "active") return 0.4;
    if (affectedIds.has(arc.supplier.id)) return 0.15;
    const score = rerouteById.get(arc.supplier.id) ?? 0;
    return 0.3 + (score / 100) * 0.7; // 0.3–1.0
  }, [activeCrisis, phase, affectedIds, rerouteById]);

  // ── Rings ────────────────────────────────────────────────────────────────
  const supplierRings: (RingDatum & { _supplier: Supplier })[] = data.suppliers.map((s) => {
    const affected = affectedIds.has(s.id) && phase === "active";
    return {
      lat: s.lat, lng: s.lng,
      maxR: Math.sqrt(s.base_share_pct) * 1.4,
      propagationSpeed: affected ? 3.5 : 1.5,
      repeatPeriod: affected ? 600 : 1200 + s.base_share_pct * 20,
      color: affected
        ? "rgba(239,68,68,0.7)"
        : s.region === "hormuz" ? "rgba(59,130,246,0.6)" : "rgba(34,197,94,0.6)",
      _supplier: s,
    };
  });

  const refineryRings: RingDatum[] = data.refineries.map((r) => ({
    lat: r.lat, lng: r.lng,
    maxR: Math.sqrt(r.capacity_bpd / 100000) * 1.2,
    propagationSpeed: 2, repeatPeriod: 900,
    color: "rgba(245,158,11,0.7)",
  }));

  // ── Tanker point objects ─────────────────────────────────────────────────
  const tankerPoints = tankers.map((t) => {
    const [lat, lng] = slerp(
      t.arc.startLat, t.arc.startLng,
      t.arc.endLat, t.arc.endLng,
      t.progress
    );
    // Build rgba color with per-tanker opacity
    let base = t.arc.supplier.region === "hormuz" ? "59,130,246" : "34,197,94";
    if (phase === "active") {
      if (t.dying || affectedIds.has(t.arc.supplier.id)) base = "239,68,68";
      else if (t.reroute) base = t.arc.supplier.region === "hormuz" ? "96,165,250" : "74,222,128";
    }
    const color = `rgba(${base},${t.opacity.toFixed(2)})`;
    return { lat, lng, color, id: t.id, reroute: t.reroute };
  });

  // ── Globe / controls setup ───────────────────────────────────────────────
  const handleGlobeReady = useCallback(() => {
    const g = globeRef.current;
    if (!g) return;
    g.pointOfView({ lat: 20, lng: 65, altitude: 1.8 }, 0);
    const ctrl = g.controls();
    ctrl.autoRotate = true;
    ctrl.autoRotateSpeed = 0.4;
    ctrl.enableDamping = true;
    ctrl.dampingFactor = 0.1;
  }, []);

  const handleDragStart = useCallback(() => {
    autoRotate.current = false;
    const ctrl = globeRef.current?.controls();
    if (ctrl) ctrl.autoRotate = false;
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      if (autoRotate.current && globeRef.current)
        globeRef.current.controls().autoRotate = true;
    }, 100);
    return () => clearInterval(id);
  }, []);

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div ref={containerRef} className="relative w-full h-full" onMouseDown={handleDragStart}>
      <Globe
        ref={globeRef}
        width={size.w}
        height={size.h}
        globeImageUrl="//unpkg.com/three-globe/example/img/earth-night.jpg"
        backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"
        atmosphereColor={phase === "active" ? "#7f1d1d" : "#1e40af"}
        atmosphereAltitude={0.15}
        // Arcs
        arcsData={arcs}
        arcStartLat={(d: unknown) => (d as ArcDatum).startLat}
        arcStartLng={(d: unknown) => (d as ArcDatum).startLng}
        arcEndLat={(d: unknown)   => (d as ArcDatum).endLat}
        arcEndLng={(d: unknown)   => (d as ArcDatum).endLng}
        arcColor={(d: unknown)    => getArcColor(d as ArcDatum)}
        arcAltitude={0.25}
        arcStroke={(d: unknown)   => getArcStroke(d as ArcDatum)}
        arcDashLength={0.4}
        arcDashGap={0.2}
        arcDashAnimateTime={3000}
        arcDashInitialGap={(d: unknown) => (d as ArcDatum)._idx * 0.1}
        // Rings
        ringsData={[...supplierRings, ...refineryRings]}
        ringLat={(d: unknown)            => (d as RingDatum).lat}
        ringLng={(d: unknown)            => (d as RingDatum).lng}
        ringMaxRadius={(d: unknown)      => (d as RingDatum).maxR}
        ringPropagationSpeed={(d: unknown) => (d as RingDatum).propagationSpeed}
        ringRepeatPeriod={(d: unknown)   => (d as RingDatum).repeatPeriod}
        ringColor={(d: unknown)          => () => (d as RingDatum).color}
        // Tanker dots
        pointsData={tankerPoints}
        pointLat={(d: unknown)    => (d as { lat: number; lng: number }).lat}
        pointLng={(d: unknown)    => (d as { lat: number; lng: number }).lng}
        pointColor={(d: unknown)  => (d as { color: string }).color}
        pointAltitude={0.01}
        pointRadius={(d: unknown) => (d as { reroute: boolean }).reroute ? 0.35 : 0.25}
        pointsMerge={false}
        onGlobeReady={handleGlobeReady}
      />

      {/* Recalibrating sweep overlay */}
      <RecalibratingOverlay active={phase === "recalibrating"} />

      {/* Supplier hover hit-targets */}
      <SupplierOverlay
        suppliers={data.suppliers}
        globeRef={globeRef}
        size={size}
        onHover={setTooltip}
      />

      {/* Tooltip */}
      <AnimatePresence>
        {tooltip && (
          <motion.div
            key="tooltip"
            initial={{ opacity: 0, scale: 0.9, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 6 }}
            transition={{ duration: 0.15 }}
            className="fixed z-50 pointer-events-none"
            style={{ left: tooltip.x + 14, top: tooltip.y - 10 }}
          >
            <div
              className="rounded-lg px-3 py-2 text-xs shadow-xl space-y-0.5"
              style={{
                background: "rgba(13,17,23,0.95)",
                border: "1px solid #1e293b",
                backdropFilter: "blur(8px)",
                minWidth: 160,
              }}
            >
              <p className="font-semibold text-slate-100">{tooltip.supplier.name}</p>
              <p style={{ color: "#64748b" }} className="capitalize">
                Region:{" "}
                <span style={{ color: tooltip.supplier.region === "hormuz" ? "#3b82f6" : "#22c55e" }}>
                  {tooltip.supplier.region}
                </span>
              </p>
              <p style={{ color: "#64748b" }}>
                Grade: <span className="text-slate-300">{tooltip.supplier.grade}</span>
              </p>
              <p style={{ color: "#64748b" }}>
                Share:{" "}
                <span className="font-mono" style={{ color: "#f59e0b" }}>
                  {tooltip.supplier.base_share_pct}%
                </span>
              </p>
              {/* Show reroute score if crisis active */}
              {phase === "active" && rerouteById.has(tooltip.supplier.id) && (
                <p style={{ color: "#64748b" }}>
                  Viability:{" "}
                  <span className="font-mono" style={{ color: "#22c55e" }}>
                    {rerouteById.get(tooltip.supplier.id)}/100
                  </span>
                </p>
              )}
              {phase === "active" && affectedIds.has(tooltip.supplier.id) && (
                <p className="font-semibold" style={{ color: "#ef4444" }}>⚠ Route disrupted</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Legend */}
      <div
        className="absolute bottom-6 left-6 text-xs space-y-1.5 rounded-lg px-3 py-2"
        style={{ background: "rgba(13,17,23,0.85)", border: "1px solid #1e293b" }}
      >
        <p style={{ color: "#64748b" }} className="uppercase tracking-widest text-[10px] mb-2">
          Supply Routes
        </p>
        <LegendRow color="#3b82f6" label="Hormuz corridor" />
        <LegendRow color="#22c55e" label="Non-Hormuz corridor" />
        <LegendRow color="#f59e0b" label="India refinery" />
        {phase === "active" && <LegendRow color="#ef4444" label="Disrupted route" />}
      </div>
    </div>
  );
}

// ─── Supplier hover overlay ───────────────────────────────────────────────────

function SupplierOverlay({
  suppliers, globeRef, size, onHover,
}: {
  suppliers: Supplier[];
  globeRef: React.RefObject<GlobeMethods | undefined>;
  size: { w: number; h: number };
  onHover: (t: TooltipState | null) => void;
}) {
  const [positions, setPositions] = useState<{ x: number; y: number; s: Supplier }[]>([]);

  useEffect(() => {
    let raf: number;
    const update = () => {
      if (!globeRef.current) { raf = requestAnimationFrame(update); return; }
      const pts = suppliers.map((s) => {
        const coords = globeRef.current?.getScreenCoords(s.lat, s.lng, 0.01);
        return { x: coords?.x ?? -9999, y: coords?.y ?? -9999, s };
      });
      setPositions(pts);
      raf = requestAnimationFrame(update);
    };
    raf = requestAnimationFrame(update);
    return () => cancelAnimationFrame(raf);
  }, [suppliers, globeRef, size]);

  return (
    <div className="absolute inset-0 pointer-events-none">
      {positions.map(({ x, y, s }) => (
        <div
          key={s.id}
          className="absolute pointer-events-auto cursor-pointer"
          style={{ left: x - 8, top: y - 8, width: 16, height: 16 }}
          onMouseEnter={(e) => onHover({ x: e.clientX, y: e.clientY, supplier: s })}
          onMouseMove={(e)  => onHover({ x: e.clientX, y: e.clientY, supplier: s })}
          onMouseLeave={()  => onHover(null)}
        />
      ))}
    </div>
  );
}

function LegendRow({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
      <span className="text-slate-400">{label}</span>
    </div>
  );
}
