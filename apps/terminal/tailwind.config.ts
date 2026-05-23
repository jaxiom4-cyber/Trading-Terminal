import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/**/*.{ts,tsx}",
    "../../packages/ui/src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg:              "#0d0d0d",
        surface:         "#141414",
        "surface-2":     "#191919",
        "surface-3":     "#202020",
        border:          "#252525",
        "border-light":  "#303030",
        accent:          "#5b8def",
        "accent-hover":  "#4a7de0",
        "accent-subtle": "#1c2d4d",
        positive:        "#4caf7d",
        negative:        "#e05c5c",
        warning:         "#d4a44c",
      },
      fontFamily: {
        mono: [
          "JetBrains Mono",
          "Fira Code",
          "Cascadia Code",
          "ui-monospace",
          "monospace",
        ],
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
      },
      animation: {
        "flash-up":   "flash-up 400ms ease-out forwards",
        "flash-down": "flash-down 400ms ease-out forwards",
      },
      keyframes: {
        "flash-up": {
          "0%":   { backgroundColor: "rgba(76, 175, 125, 0.10)" },
          "100%": { backgroundColor: "transparent" },
        },
        "flash-down": {
          "0%":   { backgroundColor: "rgba(224, 92, 92, 0.10)" },
          "100%": { backgroundColor: "transparent" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
