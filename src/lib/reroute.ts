import type { Crisis } from "@/store/crisisStore";

export interface Supplier {
  id: string;
  name: string;
  lat: number;
  lng: number;
  region: string;
  base_share_pct: number;
  grade: string;
}

export interface RerouteResult {
  supplier: Supplier;
  viabilityScore: number; // 0–100
  rerouteSharePct: number; // redistributed share of lost supply
  breakdown: {
    unaffectedBonus: number;
    gradeBonus: number;
    distancePenalty: number;
  };
}

// Grades that score a compatibility bonus — light sweet is most flexible
const GRADE_BONUS: Record<string, number> = {
  "light sweet": 15,
  "medium sweet": 8,
  "light sour": 4,
  "medium sour": 0,
};

// India reference point (Mumbai)
const INDIA_LAT = 19.076;
const INDIA_LNG = 72.878;

// Max great-circle distance across dataset (~18,000 km for US Gulf Coast) — used to normalise
const MAX_DIST_KM = 18000;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Given world data and an active crisis, returns a ranked list of alternative
 * suppliers with viability scores and redistributed shares.
 *
 * Scoring (all components sum to ≤ 100):
 *   - Unaffected region bonus  : 60 pts  (primary filter — must be unaffected)
 *   - Grade compatibility bonus: 0–15 pts
 *   - Distance penalty         : 0–25 pts deducted (longer = lower score)
 */
export function computeReroute(
  suppliers: Supplier[],
  crisis: Crisis | null
): RerouteResult[] {
  if (!crisis) return [];

  const affected = new Set(crisis.affected_regions);

  // Split suppliers into unaffected and affected
  const unaffected = suppliers.filter(
    (s) => !affected.has(s.region) && !affected.has(s.id)
  );

  if (unaffected.length === 0) return [];

  // Total base share of all affected suppliers
  const affectedShare = suppliers
    .filter((s) => affected.has(s.region) || affected.has(s.id))
    .reduce((sum, s) => sum + s.base_share_pct, 0);

  // Unaffected total share — used to weight redistribution
  const unaffectedTotalShare = unaffected.reduce((sum, s) => sum + s.base_share_pct, 0);

  const results: RerouteResult[] = unaffected.map((s) => {
    const distKm = haversineKm(s.lat, s.lng, INDIA_LAT, INDIA_LNG);
    const normDist = Math.min(distKm / MAX_DIST_KM, 1); // 0–1

    const unaffectedBonus = 60;
    const gradeBonus = GRADE_BONUS[s.grade] ?? 0;
    const distancePenalty = Math.round(normDist * 25); // 0–25 deducted

    const rawScore = unaffectedBonus + gradeBonus - distancePenalty;
    // Normalise further by existing share weight (larger existing suppliers are
    // more likely to scale — small additive bonus up to 10 pts)
    const shareBonus = Math.min((s.base_share_pct / 20) * 10, 10);
    const viabilityScore = Math.min(Math.max(Math.round(rawScore + shareBonus), 0), 100);

    // Redistribute lost supply proportional to existing share
    const rerouteSharePct =
      unaffectedTotalShare > 0
        ? (s.base_share_pct / unaffectedTotalShare) * affectedShare
        : 0;

    return {
      supplier: s,
      viabilityScore,
      rerouteSharePct: Math.round(rerouteSharePct * 10) / 10,
      breakdown: { unaffectedBonus, gradeBonus, distancePenalty },
    };
  });

  // Sort by viability score descending
  return results.sort((a, b) => b.viabilityScore - a.viabilityScore);
}

// ─── Human-readable reason string ────────────────────────────────────────────

const ESTABLISHED_CHANNELS = new Set(["russia", "nigeria", "angola", "us"]);

export function generateReason(result: RerouteResult, crisis: Crisis): string {
  const parts: string[] = [];
  const s = result.supplier;

  // Grade compatibility
  if (s.grade === "light sweet") {
    parts.push("Light sweet grade compatible with Jamnagar & Paradip");
  } else if (s.grade === "medium sweet") {
    parts.push("Medium sweet grade accepted across major Indian refineries");
  } else if (s.grade === "light sour") {
    parts.push("Light sour grade processable at Jamnagar");
  } else {
    parts.push("Medium sour blend viable at Nayara & Jamnagar");
  }

  // Route safety
  const affectedRegions = new Set(crisis.affected_regions);
  if (!affectedRegions.has(s.region)) {
    parts.push("non-" + (affectedRegions.has("hormuz") ? "Hormuz" : "disrupted") + " route");
  }

  // Established channel
  if (ESTABLISHED_CHANNELS.has(s.id)) {
    parts.push("established Indian import channel");
  }

  // Distance note for far suppliers
  const distKm = haversineKm(s.lat, s.lng, INDIA_LAT, INDIA_LNG);
  if (distKm > 12000) {
    parts.push("longer transit ~" + Math.round(distKm / 800) + " days");
  }

  return parts.join("; ");
}
