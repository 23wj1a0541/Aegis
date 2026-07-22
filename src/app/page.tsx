import GlobeView from "@/components/GlobeView";
import CrisisPanel from "@/components/CrisisPanel";
import RecommendationsPanel from "@/components/RecommendationsPanel";
import worldData from "../../data/world.json";
import type { Crisis } from "@/store/crisisStore";
import type { Supplier } from "@/lib/reroute";

// GlobeView expects region as a literal union; reroute.ts uses string — both are compatible at runtime
type GlobeSupplier = Omit<Supplier, "region"> & { region: "hormuz" | "non-hormuz" };

export default function Home() {
  return (
    <div className="relative w-screen" style={{ height: "calc(100vh - 57px)" }}>
      <GlobeView
        data={{
          refineries: worldData.refineries,
          suppliers: worldData.suppliers as GlobeSupplier[],
        }}
      />
      <CrisisPanel crises={worldData.crises as Crisis[]} />
      <RecommendationsPanel suppliers={worldData.suppliers as Supplier[]} />
    </div>
  );
}
