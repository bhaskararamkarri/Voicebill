/** @type {import('tailwindcss').Config} */
export default {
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
        receipt: "0 12px 32px -12px rgba(24, 24, 27, 0.12), 0 1px 3px rgba(24, 24, 27, 0.06)",
      },
    },
  },
  plugins: [],
};
