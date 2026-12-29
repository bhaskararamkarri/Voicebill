/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "DM Sans",
          "Noto Sans Telugu",
          "Noto Sans Devanagari",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        mono: [
          "IBM Plex Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
      colors: {
        paper: "#f7f4ee",
        sheet: "#fdfbf7",
        well: "#efe9df",
        ink: "#1f1b16",
        inkSecondary: "#5e554a",
        inkMuted: "#736a5e",
        accent: "#1a5c44",
        accentHover: "#144835",
        night: "#161513",
        nightCard: "#1c1a18",
        nightWell: "#262421",
        chalk: "#efe9de",
        chalkSecondary: "#aaa398",
        chalkMuted: "#8a847a",
        accentDark: "#4cc38a",
        positive: "#16a34a",
        negative: "#c9363b",
        pending: "#9a5b0c",
        pendingDark: "#d89c46",
      },
      boxShadow: {
        ledger: "0 1px 2px rgba(31, 27, 22, 0.05), 0 8px 24px rgba(31, 27, 22, 0.05)",
        popover: "0 8px 24px rgba(31, 27, 22, 0.1)",
      },
      transitionTimingFunction: {
        calm: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};
