/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bg:         "#0a0a0f",
        surface:    "#111118",
        "surface-2":"#16161f",
        "surface-3":"#1c1c28",
        border:     "#1e1e2e",
        "border-light": "#2a2a3e",
        accent:     "#3b82f6",
        "accent-hover": "#2563eb",
        "accent-subtle": "#1e3a5f",
        positive:   "#22c55e",
        negative:   "#ef4444",
        warning:    "#f59e0b",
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
        "2xs": ["0.625rem", { lineHeight: "0.875rem" }],
      },
      animation: {
        "flash-up":   "flash-up 300ms ease-out forwards",
        "flash-down": "flash-down 300ms ease-out forwards",
      },
      keyframes: {
        "flash-up": {
          "0%":   { backgroundColor: "rgba(34, 197, 94, 0.35)" },
          "100%": { backgroundColor: "transparent" },
        },
        "flash-down": {
          "0%":   { backgroundColor: "rgba(239, 68, 68, 0.35)" },
          "100%": { backgroundColor: "transparent" },
        },
      },
      transitionDuration: {
        "300": "300ms",
      },
    },
  },
  plugins: [],
};
