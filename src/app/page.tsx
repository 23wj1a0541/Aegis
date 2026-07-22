import GlobeView from "@/components/GlobeView";
import worldData from "../../data/world.json";

export default function Home() {
  return (
    <div className="relative w-screen" style={{ height: "calc(100vh - 57px)" }}>
      <GlobeView
        data={{
          refineries: worldData.refineries,
          suppliers: worldData.suppliers as Supplier[],
        }}
      />
    </div>
  );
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
