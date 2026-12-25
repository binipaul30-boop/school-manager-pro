import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: { colors: { navy: { 900: "#0b1f3a", 800: "#12305a", 700: "#1b4380" }, sky: { 100: "#e6f1fb", 400: "#5aa9e6" } } } },
} satisfies Config;
