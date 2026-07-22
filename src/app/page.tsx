import GlobeView from "@/components/GlobeView";
import CrisisPanel from "@/components/CrisisPanel";
import RecommendationsPanel from "@/components/RecommendationsPanel";
import ResilienceGauge from "@/components/ResilienceGauge";
import ErrorBoundary from "@/components/ErrorBoundary";
import worldData from "../../data/world.json";
import type { Crisis } from "@/store/crisisStore";
import type { Supplier } from "@/lib/reroute";

type GlobeSupplier = Omit<Supplier, "region"> & { region: "hormuz" | "non-hormuz" };

export default function Home() {
  return (
    <div className="relative w-screen" style={{ height: "calc(100vh - 48px)" }}>
      {/* Globe — isolated so a WebGL/Three.js crash doesn't blank the page */}
      <ErrorBoundary
        name="3D Globe"
        fallback={
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="glass-panel px-6 py-4 text-center space-y-2">
              <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: "#ef4444" }}>
                ⚠ Globe Unavailable
              </p>
              <p className="text-[10px]" style={{ color: "#64748b" }}>
                WebGL context failed to initialise. Try reloading.
              </p>
            </div>
          </div>
        }
      >
        <GlobeView
          data={{
            refineries: worldData.refineries,
            suppliers: worldData.suppliers as GlobeSupplier[],
          }}
        />
      </ErrorBoundary>

      <ResilienceGauge />
      <CrisisPanel crises={worldData.crises as Crisis[]} />
      <RecommendationsPanel suppliers={worldData.suppliers as Supplier[]} />
    </div>
  );
}
