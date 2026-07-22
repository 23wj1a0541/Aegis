import { create } from "zustand";

export interface Crisis {
  id: string;
  label: string;
  affected_regions: string[];
  supply_loss_pct: number;
  price_shock_pct: number;
  description: string;
}

interface CrisisStore {
  activeCrisis: Crisis | null;
  setActiveCrisis: (crisis: Crisis | null) => void;
  toggleCrisis: (crisis: Crisis) => void;
}

export const useCrisisStore = create<CrisisStore>((set, get) => ({
  activeCrisis: null,
  setActiveCrisis: (crisis) => set({ activeCrisis: crisis }),
  toggleCrisis: (crisis) => {
    const current = get().activeCrisis;
    set({ activeCrisis: current?.id === crisis.id ? null : crisis });
  },
}));
