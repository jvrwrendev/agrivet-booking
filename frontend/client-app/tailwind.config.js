const tokens = require("./src/theme/tokens.json");

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.tsx", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        border: tokens.colors.border,
        input: tokens.colors.border,
        field: {
          DEFAULT: tokens.colors.border,
          hover: tokens.colors.textSecondary,
          focus: tokens.colors.primary,
        },
        ring: tokens.colors.primary,
        background: tokens.colors.background,
        foreground: tokens.colors.text,
        primary: {
          DEFAULT: tokens.colors.primary,
          foreground: tokens.colors.white,
          dark: tokens.colors.primaryDark,
          light: tokens.colors.primaryLight,
        },
        secondary: {
          DEFAULT: tokens.colors.background,
          foreground: tokens.colors.text,
        },
        destructive: {
          DEFAULT: tokens.colors.error,
          foreground: tokens.colors.white,
        },
        muted: {
          DEFAULT: tokens.colors.background,
          foreground: tokens.colors.textSecondary,
        },
        accent: {
          DEFAULT: tokens.colors.primaryLight,
          foreground: tokens.colors.primary,
        },
        card: {
          DEFAULT: tokens.colors.card,
          foreground: tokens.colors.text,
        },
        success: tokens.colors.primary,
        warning: tokens.colors.warning,
        info: tokens.colors.info,
        danger: tokens.colors.error,
      },
      fontFamily: {
        sans: ["Inter_400Regular"],
      },
      borderRadius: {
        xl: tokens.radius.field,
        "2xl": tokens.radius.card,
      },
      height: {
        control: tokens.control.large,
      },
    },
  },
  plugins: [],
};
