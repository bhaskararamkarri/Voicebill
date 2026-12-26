/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Plus Jakarta Sans",
          "Noto Sans Telugu",
          "Noto Sans Devanagari",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
      },
      colors: {
        paper: "#F7F6F2",
        ink: "#18181B",
        emeraldBrand: "#047857",
        emeraldDark: "#065F46",
      },
      boxShadow: {
        card: "0 1px 2px rgba(24, 24, 27, 0.04), 0 12px 32px -14px rgba(24, 24, 27, 0.12)",
        "card-dark": "0 0 0 1px rgba(255, 255, 255, 0.06), 0 20px 44px -20px rgba(0, 0, 0, 0.75)",
        island: "0 10px 30px -10px rgba(24, 24, 27, 0.18), 0 2px 6px rgba(24, 24, 27, 0.06)",
        "island-dark": "0 0 0 1px rgba(255, 255, 255, 0.08), 0 14px 36px -12px rgba(0, 0, 0, 0.8)",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        shimmer: "shimmer 2.2s linear infinite",
      },
    },
  },
  plugins: [],
};
