/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        "ui-bg": "var(--ui-bg)",
        "ui-surface": "var(--ui-surface)",
        "ui-border": "var(--ui-border)",
        "ui-text-primary": "var(--ui-text-primary)",
        "ui-text-secondary": "var(--ui-text-secondary)",
        "ui-accent": "var(--ui-accent)",
        "ui-accent-soft": "var(--ui-accent-soft)",
        "ui-warning": "var(--ui-warning)",
        "ui-warning-soft": "var(--ui-warning-soft)",
        "ui-danger": "var(--ui-danger)",
        "reader-bg": "var(--reader-bg)",
        "reader-text": "var(--reader-text)",
        "reader-highlight": "var(--reader-highlight)"
      },
      borderRadius: {
        lg: "var(--radius)"
      },
      boxShadow: {
        float: "var(--shadow-float)"
      },
      fontFamily: {
        reading: ["var(--font-reading)"],
        ui: ["var(--font-ui)"],
        mono: ["var(--font-mono)"]
      }
    }
  },
  plugins: []
};

