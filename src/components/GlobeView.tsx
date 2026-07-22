"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import type { GlobeMethods } from "react-globe.gl";
import { useCrisisStore } from "@/store/crisisStore";

// react-globe.gl uses browser APIs — must be client-only
const Globe = dynamic(() => import("react-globe.gl"), { ssr: false });

// ─── Types ────────────────────────────────────────────────────────────────────

interface Refinery {
  name: string;
  lat: number;
  lng: number;
  capacity_bpd: number;
}

interface Supplier {
  id: string;
  name: string;
  lat: number;
  lng: number;
  region: "hormuz" | "non-hormuz";
  base_share_pct: number;
  grade: string;
}

interface WorldData {
  refineries: Refinery[];
  suppliers: Supplier[];
}

interface ArcDatum {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  color: string;
  supplier: Supplier;
  refinery: Refinery;
  _idx: number;
}

interface RingDatum {
  lat: number;
  lng: number;
  maxR: number;
  propagationSpeed: number;
  repeatPeriod: number;
  color: string;
}

interface TankerDatum {
  id: string;
  arc: ArcDatum;
  progress: number; // 0–1 along the arc
  color: string;
}

interface TooltipState {
  x: number;
  y: number;
  supplier: Supplier;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Spherical interpolation between two lat/lng points. t = 0..1 */
function slerp(
  lat1: number, lng1: number,
  lat2: number, lng2: number,
  t: number
): [number, number] {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;

  const φ1 = toRad(lat1), λ1 = toRad(lng1);
  const φ2 = toRad(lat2), λ2 = toRad(lng2);

  const x1 = Math.cos(φ1) * Math.cos(λ1);
  const y1 = Math.cos(φ1) * Math.sin(λ1);
  const z1 = Math.sin(φ1);

  const x2 = Math.cos(φ2) * Math.cos(λ2);
  const y2 = Math.cos(φ2) * Math.sin(λ2);
  const z2 = Math.sin(φ2);

  const dot = x1 * x2 + y1 * y2 + z1 * z2;
  const omega = Math.acos(Math.min(Math.max(dot, -1), 1));
  if (omega < 1e-10) return [lat1, lng1];

  const sinO = Math.sin(omega);
  const s1 = Math.sin((1 - t) * omega) / sinO;
  const s2 = Math.sin(t * omega) / sinO;

  const xr = s1 * x1 + s2 * x2;
  const yr = s1 * y1 + s2 * y2;
  const zr = s1 * z1 + s2 * z2;

  return [toDeg(Math.asin(Math.min(Math.max(zr, -1), 1))), toDeg(Math.atan2(yr, xr))];
}

/** Build a list of TankerDatum with staggered random offsets */
function buildTankers(arcs: ArcDatum[]): TankerDatum[] {
  return arcs.map((arc, i) => ({
    id: `${arc.supplier.id}-${arc.refinery.name}-${i}`,
    arc,
    progress: Math.random(), // staggered start
    color: arc.color,
  }));
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function GlobeView({ data }: { data: WorldData }) {
  const globeRef = useRef<GlobeMethods>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 800 });
  const [arcs, setArcs] = useState<ArcDatum[]>([]);
  const [tankers, setTankers] = useState<TankerDatum[]>([]);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const autoRotate = useRef(true);
  const animRef = useRef<number>(0);
  const tankersRef = useRef<TankerDatum[]>([]);

  // ── Resize observer ────────────────────────────────────────────────────────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      setSize({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── Build arcs + rings from data ───────────────────────────────────────────
  useEffect(() => {
    const newArcs: ArcDatum[] = [];

    let idx = 0;
    data.suppliers.forEach((supplier) => {
      data.refineries.forEach((refinery) => {
        newArcs.push({
          startLat: supplier.lat,
          startLng: supplier.lng,
          endLat: refinery.lat,
          endLng: refinery.lng,
          color: supplier.region === "hormuz" ? "#3b82f6" : "#22c55e",
          supplier,
          refinery,
          _idx: idx++,
        });
      });
    });

    setArcs(newArcs);

    const initialTankers = buildTankers(newArcs);
    tankersRef.current = initialTankers;
    setTankers([...initialTankers]);
  }, [data]);

  // ── Animate tankers along arcs ─────────────────────────────────────────────
  useEffect(() => {
    const PERIOD_MS = 8000; // 8-second loop
    let last = performance.now();

    const tick = (now: number) => {
      const dt = now - last;
      last = now;

      tankersRef.current = tankersRef.current.map((t) => ({
        ...t,
        progress: (t.progress + dt / PERIOD_MS) % 1,
      }));
      setTankers([...tankersRef.current]);

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, []);

  // ── Auto-rotation ──────────────────────────────────────────────────────────
  useEffect(() => {
    const id = setInterval(() => {
      if (autoRotate.current && globeRef.current) {
        globeRef.current.controls().autoRotate = true;
      }
    }, 100);
    return () => clearInterval(id);
  }, []);

  // ── Set initial camera + rotation config ──────────────────────────────────
  const handleGlobeReady = useCallback(() => {
    const g = globeRef.current;
    if (!g) return;
    // Frame Indian Ocean / Middle East / India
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

  // Attach supplier metadata onto ring data for hover detection
  const activeCrisis = useCrisisStore((s) => s.activeCrisis);

  // Determine which supplier IDs are affected by the active crisis
  const affectedIds = new Set<string>();
  if (activeCrisis) {
    data.suppliers.forEach((s) => {
      if (
        activeCrisis.affected_regions.includes(s.region) ||
        activeCrisis.affected_regions.includes(s.id)
      ) {
        affectedIds.add(s.id);
      }
    });
  }

  const isAffected = (supplierId: string) =>
    activeCrisis ? affectedIds.has(supplierId) : false;

  const arcColor = (arc: ArcDatum): string => {
    if (!activeCrisis) {
      return arc.supplier.region === "hormuz" ? "#3b82f6" : "#22c55e";
    }
    if (affectedIds.has(arc.supplier.id)) return "#ef4444";
    return arc.supplier.region === "hormuz"
      ? "rgba(59,130,246,0.25)"
      : "rgba(34,197,94,0.25)";
  };

  const supplierRings: (RingDatum & { _supplier: Supplier })[] = data.suppliers.map((s) => ({
    lat: s.lat,
    lng: s.lng,
    maxR: Math.sqrt(s.base_share_pct) * 1.4,
    propagationSpeed: isAffected(s.id) ? 3.5 : 1.5,
    repeatPeriod: isAffected(s.id) ? 600 : 1200 + s.base_share_pct * 20,
    color: isAffected(s.id)
      ? "rgba(239,68,68,0.7)"
      : s.region === "hormuz"
      ? "rgba(59,130,246,0.6)"
      : "rgba(34,197,94,0.6)",
    _supplier: s,
  }));

  const refineryRings: RingDatum[] = data.refineries.map((r) => ({
    lat: r.lat,
    lng: r.lng,
    maxR: Math.sqrt(r.capacity_bpd / 100000) * 1.2,
    propagationSpeed: 2,
    repeatPeriod: 900,
    color: "rgba(245,158,11,0.7)",
  }));

  // Tanker moving dots — affected routes turn red
  const tankerObjects = tankers.map((t) => {
    const [lat, lng] = slerp(
      t.arc.startLat, t.arc.startLng,
      t.arc.endLat, t.arc.endLng,
      t.progress
    );
    const color = arcColor(t.arc);
    return { lat, lng, color, id: t.id };
  });

  return (
    <div ref={containerRef} className="relative w-full h-full" onMouseDown={handleDragStart}>
      <Globe
        ref={globeRef}
        width={size.w}
        height={size.h}
        // ── Globe appearance ────────────────────────────────────────────────
        globeImageUrl="//unpkg.com/three-globe/example/img/earth-night.jpg"
        backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"
        atmosphereColor={activeCrisis ? "#7f1d1d" : "#1e40af"}
        atmosphereAltitude={0.15}
        // ── Arcs ────────────────────────────────────────────────────────────
        arcsData={arcs}
        arcStartLat={(d: unknown) => (d as ArcDatum).startLat}
        arcStartLng={(d: unknown) => (d as ArcDatum).startLng}
        arcEndLat={(d: unknown) => (d as ArcDatum).endLat}
        arcEndLng={(d: unknown) => (d as ArcDatum).endLng}
        arcColor={(d: unknown) => arcColor(d as ArcDatum)}
        arcAltitude={0.25}
        arcStroke={0.4}
        arcDashLength={0.4}
        arcDashGap={0.2}
        arcDashAnimateTime={3000}
        arcDashInitialGap={(d: unknown) => (d as ArcDatum & { _idx: number })._idx * 0.1}
        // ── Rings (supplier + refinery pulses) ──────────────────────────────
        ringsData={[...supplierRings, ...refineryRings]}
        ringLat={(d: unknown) => (d as RingDatum).lat}
        ringLng={(d: unknown) => (d as RingDatum).lng}
        ringMaxRadius={(d: unknown) => (d as RingDatum).maxR}
        ringPropagationSpeed={(d: unknown) => (d as RingDatum).propagationSpeed}
        ringRepeatPeriod={(d: unknown) => (d as RingDatum).repeatPeriod}
        ringColor={(d: unknown) => () => (d as RingDatum).color}
        // ── Tanker moving dots ───────────────────────────────────────────────
        pointsData={tankerObjects}
        pointLat={(d: unknown) => (d as { lat: number; lng: number }).lat}
        pointLng={(d: unknown) => (d as { lat: number; lng: number }).lng}
        pointColor={(d: unknown) => (d as { color: string }).color}
        pointAltitude={0.01}
        pointRadius={0.25}
        pointsMerge={false}
        // ── Hover (supplier rings layer) via custom HTML elements ────────────
        onGlobeReady={handleGlobeReady}
      />

      {/* Overlay: supplier hover labels via HTML points layer */}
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
              <p className="text-text-muted capitalize">
                Region:{" "}
                <span
                  style={{
                    color: tooltip.supplier.region === "hormuz" ? "#3b82f6" : "#22c55e",
                  }}
                >
                  {tooltip.supplier.region}
                </span>
              </p>
              <p className="text-text-muted">Grade: <span className="text-slate-300">{tooltip.supplier.grade}</span></p>
              <p className="text-text-muted">
                Share:{" "}
                <span className="font-mono text-accent-amber">{tooltip.supplier.base_share_pct}%</span>
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Legend */}
      <div
        className="absolute bottom-6 left-6 text-xs space-y-1.5 rounded-lg px-3 py-2"
        style={{ background: "rgba(13,17,23,0.85)", border: "1px solid #1e293b" }}
      >
        <p className="text-text-muted uppercase tracking-widest text-[10px] mb-2">Supply Routes</p>
        <LegendRow color="#3b82f6" label="Hormuz corridor" />
        <LegendRow color="#22c55e" label="Non-Hormuz corridor" />
        <LegendRow color="#f59e0b" label="India refinery" />
      </div>
    </div>
  );
}

// ─── Supplier HTML overlay for hover detection ────────────────────────────────

function SupplierOverlay({
  suppliers,
  globeRef,
  size,
  onHover,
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
      if (!globeRef.current) {
        raf = requestAnimationFrame(update);
        return;
      }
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
          style={{
            left: x - 8,
            top: y - 8,
            width: 16,
            height: 16,
          }}
          onMouseEnter={(e) =>
            onHover({ x: e.clientX, y: e.clientY, supplier: s })
          }
          onMouseMove={(e) =>
            onHover({ x: e.clientX, y: e.clientY, supplier: s })
          }
          onMouseLeave={() => onHover(null)}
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
