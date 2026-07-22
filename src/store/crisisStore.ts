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
  crisisActivatedAt: number | null; // performance.now() timestamp when crisis was clicked
  setActiveCrisis: (crisis: Crisis | null) => void;
  toggleCrisis: (crisis: Crisis) => void;
}

export const useCrisisStore = create<CrisisStore>((set, get) => ({
  activeCrisis: null,
  crisisActivatedAt: null,
  setActiveCrisis: (crisis) =>
    set({ activeCrisis: crisis, crisisActivatedAt: crisis ? performance.now() : null }),
  toggleCrisis: (crisis) => {
    const current = get().activeCrisis;
    const next = current?.id === crisis.id ? null : crisis;
    set({ activeCrisis: next, crisisActivatedAt: next ? performance.now() : null });
  },
}));
