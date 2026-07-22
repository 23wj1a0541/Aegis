import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        "bg-primary": "#0a0e14",
        "bg-secondary": "#0d1117",
        "bg-panel": "#111827",
        "accent-blue": "#3b82f6",
        "accent-amber": "#f59e0b",
        "accent-red": "#ef4444",
        "accent-green": "#22c55e",
        "text-muted": "#64748b",
        border: "#1e293b",
      },
      fontFamily: {
        mono: ["var(--font-jetbrains)", "monospace"],
        sans: ["var(--font-inter)", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
