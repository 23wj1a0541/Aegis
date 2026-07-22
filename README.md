# AEGIS — Energy Supply Chain Resilience Command Center

> Interactive geospatial intelligence dashboard for simulating and responding to crude oil supply disruptions affecting India.

---

## Overview

<!-- Fill in your project description here -->

---

## Tech Stack

- **Next.js 14** (App Router, TypeScript)
- **react-globe.gl** + **Three.js** — 3D globe with animated supply arcs and tanker movement
- **Zustand** — global crisis state
- **Framer Motion** — panel animations, transitions, count-up effects
- **Tailwind CSS** — utility styling with glassmorphism design system
- **Groq API** (`llama-3.3-70b-versatile`) — AI analyst briefing generation

---

## Getting Started

### 1. Install dependencies

```bash
cd aegis-app
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

Edit `.env.local` and set your `GROQ_API_KEY`. The app runs without it — the AI briefing panel falls back to a templated response automatically.

### 3. Run development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 4. Production build

```bash
npm run build
npm start
```

---

## Project Structure

```
aegis-app/
├── src/
│   ├── app/
│   │   ├── api/briefing/route.ts   # Groq AI analyst briefing endpoint
│   │   ├── layout.tsx              # Root layout with fonts + navbar
│   │   ├── page.tsx                # Home page — globe + all panels
│   │   └── globals.css             # Design tokens, glass system, scanline texture
│   ├── components/
│   │   ├── GlobeView.tsx           # 3D globe, arcs, tankers, crisis animation
│   │   ├── Navbar.tsx              # Top bar with live clock + status pill
│   │   ├── CrisisPanel.tsx         # Crisis scenario selector
│   │   ├── RecommendationsPanel.tsx # Procurement recommendations + stats
│   │   ├── AnalystBriefing.tsx     # AI briefing card
│   │   ├── ResilienceGauge.tsx     # Circular resilience score dial
│   │   ├── RecalibratingOverlay.tsx # Route recalculation sweep animation
│   │   └── ErrorBoundary.tsx       # React error boundary wrapper
│   ├── store/
│   │   └── crisisStore.ts          # Zustand store (activeCrisis, timestamp)
│   ├── lib/
│   │   └── reroute.ts              # Pure reroute scoring function + reason generator
│   └── hooks/
│       └── useCountUp.ts           # Animated number count-up hook
└── data/
    └── world.json                  # Supplier, refinery, and crisis data
```

---

## Data Model

`data/world.json` contains:

- **`refineries`** — Indian refinery locations and capacity (bpd)
- **`suppliers`** — crude oil exporters with region, share %, and grade
- **`crises`** — disruption scenarios with affected regions, supply loss %, and price shock %

---

## Crisis Simulation

Select a scenario from the **SIMULATE CRISIS SCENARIO** panel to:

1. Animate affected supply corridors to red and fade them out (~1.5 s)
2. Show an 800 ms **RECALIBRATING ROUTES** sweep
3. Reroute tanker traffic to unaffected corridors (weighted by viability score)
4. Populate **PROCUREMENT RECOMMENDATIONS** with ranked alternative suppliers
5. Trigger an **AI ANALYST BRIEFING** via Groq API (or templated fallback)
6. Update the **National Energy Resilience Score** gauge

Click the active crisis again to return to nominal state.

---

## Viability Scoring

Each alternative supplier is scored 0–100:

| Component | Weight |
|---|---|
| Unaffected region | +60 pts |
| Grade compatibility (light sweet preferred) | 0–15 pts |
| Share-weight bonus | 0–10 pts |
| Distance penalty (haversine to Mumbai) | −0–25 pts |

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `GROQ_API_KEY` | No | Groq API key for AI briefing. Falls back gracefully if unset. |
