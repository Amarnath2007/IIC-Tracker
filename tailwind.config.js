/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: "#145A42",
          50: "#F5F9F6",
          100: "#DDF3E8",
          200: "#BCE5D2",
          300: "#92D2B5",
          400: "#5DB792",
          500: "#198754",
          600: "#145A42",
          700: "#104734",
          800: "#0C3627",
          900: "#08241A",
        },
        emerald: {
          DEFAULT: "#198754",
          50: "#F0FDF4",
          100: "#DCFCE7",
          200: "#BBF7D0",
          300: "#86EFAC",
          400: "#4ADE80",
          500: "#198754",
          600: "#16A34A",
          700: "#15803D",
          800: "#166534",
          900: "#14532D",
        },
        mint: {
          DEFAULT: "#DDF3E8",
          light: "#F5F9F6",
          dark: "#BCE5D2",
          border: "#DFEAE2",
        },
        primary: {
          DEFAULT: "#145A42",
          foreground: "#FFFFFF",
          hover: "#198754",
        },
        psg: {
          navy: "#145A42",       // Forest green primary
          blue: "#198754",       // Emerald green secondary
          forest: "#145A42",
          emerald: "#198754",
          mint: "#DDF3E8",
          bg: "#F5F9F6",         // Main Background
          card: "#FFFFFF",       // Cards
          text: "#1C3027",       // Primary Text
          muted: "#64756B",      // Secondary Text
          border: "#DFEAE2",     // Borders
          success: "#16A34A",    // Success
          warning: "#D97706",    // Warning
          danger: "#DC2626",     // Error
        }
      },
      fontFamily: {
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px 0 rgba(20, 90, 66, 0.05), 0 1px 2px -1px rgba(20, 90, 66, 0.05)",
        cardHover: "0 10px 15px -3px rgba(20, 90, 66, 0.08), 0 4px 6px -4px rgba(20, 90, 66, 0.04)",
        dropdown: "0 10px 25px -5px rgba(20, 90, 66, 0.1), 0 8px 10px -6px rgba(20, 90, 66, 0.06)",
      },
      keyframes: {
        ticker: {
          '0%': { transform: 'translate3d(0, 0, 0)' },
          '100%': { transform: 'translate3d(-100%, 0, 0)' },
        },
        marquee: {
          '0%': { transform: 'translate3d(0, 0, 0)' },
          '100%': { transform: 'translate3d(-100%, 0, 0)' },
        },
      },
      animation: {
        ticker: 'ticker 65s linear infinite',
        marquee: 'marquee 65s linear infinite',
      },
    },
  },
  plugins: [],
}
