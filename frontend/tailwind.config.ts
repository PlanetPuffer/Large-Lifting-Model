import animate from "tailwindcss-animate";
import defaultTheme from "tailwindcss/defaultTheme";
import type { Config } from "tailwindcss";

// Tokens are space-separated RGB channels in index.css, so opacity modifiers such as bg-accent/10 work.
const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: token("bg"),
        surface: token("surface"),
        raised: token("raised"),
        border: token("border"),
        fg: token("fg"),
        muted: token("muted"),
        accent: { DEFAULT: token("accent"), fg: token("accent-fg"), ink: token("accent-ink") },
        danger: { DEFAULT: token("danger"), fg: token("danger-fg"), ink: token("danger-ink") },
        warn: { DEFAULT: token("warn"), ink: token("warn-ink") },
        ring: token("ring"),
      },
      borderRadius: {
        xl: "calc(var(--radius) + 6px)",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 4px)",
        sm: "calc(var(--radius) - 8px)",
      },
      fontFamily: {
        sans: ["Geist Variable", ...defaultTheme.fontFamily.sans],
        display: ["Anybody Variable", "Impact", ...defaultTheme.fontFamily.sans],
      },
      boxShadow: {
        pop: "0 24px 48px -24px rgb(0 0 0 / 0.55)",
        glow: "0 0 0 1px rgb(var(--accent) / 0.4), 0 12px 40px -12px rgb(var(--accent) / 0.45)",
      },
      keyframes: {
        progress: { from: { transform: "translateX(-100%)" }, to: { transform: "translateX(250%)" } },
      },
      animation: {
        progress: "progress 1s ease-in-out infinite",
      },
    },
  },
  plugins: [animate],
} satisfies Config;
