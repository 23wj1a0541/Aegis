import GlobeView from "@/components/GlobeView";
import CrisisPanel from "@/components/CrisisPanel";
import RecommendationsPanel from "@/components/RecommendationsPanel";
import ResilienceGauge from "@/components/ResilienceGauge";
import worldData from "../../data/world.json";
import type { Crisis } from "@/store/crisisStore";
import type { Supplier } from "@/lib/reroute";

type GlobeSupplier = Omit<Supplier, "region"> & { region: "hormuz" | "non-hormuz" };

export default function Home() {
  return (
    // 48px = new navbar height
    <div className="relative w-screen" style={{ height: "calc(100vh - 48px)" }}>
      <GlobeView
        data={{
          refineries: worldData.refineries,
          suppliers: worldData.suppliers as GlobeSupplier[],
        }}
      />
      <ResilienceGauge />
      <CrisisPanel crises={worldData.crises as Crisis[]} />
      <RecommendationsPanel suppliers={worldData.suppliers as Supplier[]} />
    </div>
  );
}
