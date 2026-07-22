import GlobeView from "@/components/GlobeView";
import CrisisPanel from "@/components/CrisisPanel";
import worldData from "../../data/world.json";
import type { Crisis } from "@/store/crisisStore";

interface Supplier {
  id: string;
  name: string;
  lat: number;
  lng: number;
  region: "hormuz" | "non-hormuz";
  base_share_pct: number;
  grade: string;
}

export default function Home() {
  return (
    <div className="relative w-screen" style={{ height: "calc(100vh - 57px)" }}>
      <GlobeView
        data={{
          refineries: worldData.refineries,
          suppliers: worldData.suppliers as Supplier[],
        }}
      />
      <CrisisPanel crises={worldData.crises as Crisis[]} />
    </div>
  );
}
