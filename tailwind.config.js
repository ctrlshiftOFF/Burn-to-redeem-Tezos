/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        tezos: {
          DEFAULT: "#0F61FF",
          dark: "#0D47A1",
        },
        burn: {
          DEFAULT: "#FF4136",
          light: "#FF725C",
        },
        energy: {
          DEFAULT: "#FFDD00",
          light: "#FFFD96"
        }
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: 0 },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: 0 },
        },
        "flame": {
          "0%, 100%": { transform: "scale(1.0)" },
          "50%": { transform: "scale(1.1)" }
        },
        "float": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" }
        },
        "sparkle": {
          "0%": { transform: "scale(0)", opacity: 0 },
          "50%": { transform: "scale(1)", opacity: 1 },
          "100%": { transform: "scale(0)", opacity: 0 }
        },
        "zap": {
          "0%, 100%": { opacity: 0 },
          "50%": { opacity: 1 }
        },
        "scanline": {
          "0%": { transform: "translateY(0%)" },
          "100%": { transform: "translateY(100%)" }
        },
        "blink": {
          "0%, 100%": { opacity: 1 },
          "50%": { opacity: 0 }
        },
        "textDistortion": {
          "0%": { transform: "skewX(0deg)", filter: "brightness(1)" },
          "20%": { transform: "skewX(-2deg)", filter: "brightness(1.2)" },
          "40%": { transform: "skewX(0deg)", filter: "brightness(1)" },
          "60%": { transform: "skewX(1deg)", filter: "brightness(1.1)" },
          "80%": { transform: "skewX(-1deg)", filter: "brightness(0.9)" },
          "100%": { transform: "skewX(0deg)", filter: "brightness(1)" }
        },
        "glitch": {
          "0%": { transform: "translate(0)" },
          "1%": { transform: "translate(-2px, 2px)" },
          "2%": { transform: "translate(-2px, -2px)" },
          "3%": { transform: "translate(2px, 2px)" },
          "4%": { transform: "translate(0)" },
          "100%": { transform: "translate(0)" }
        },
        "glitchLine": {
          "0%": { transform: "translateX(0) scaleX(0)", opacity: 0 },
          "10%": { transform: "translateX(-20%) scaleX(0.5)", opacity: 0.6 },
          "20%": { transform: "translateX(30%) scaleX(0.8)", opacity: 0.4 },
          "30%": { transform: "translateX(-5%) scaleX(1)", opacity: 0.2 },
          "40%": { transform: "translateX(0) scaleX(1)", opacity: 0 },
          "100%": { transform: "translateX(0) scaleX(0)", opacity: 0 }
        },
        "glitchVertical": {
          "0%": { transform: "translateY(0) scaleY(0)", opacity: 0 },
          "10%": { transform: "translateY(-10%) scaleY(0.5)", opacity: 0.6 },
          "20%": { transform: "translateY(30%) scaleY(0.8)", opacity: 0.4 },
          "30%": { transform: "translateY(-5%) scaleY(1)", opacity: 0.2 },
          "40%": { transform: "translateY(0) scaleY(1)", opacity: 0 },
          "100%": { transform: "translateY(0) scaleY(0)", opacity: 0 }
        },
        "typing": {
          "from": { width: 0 },
          "to": { width: "100%" }
        },
        "blinkCaret": {
          "from, to": { borderColor: "transparent" },
          "50%": { borderColor: "#65ff63" }
        }
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "flame": "flame 1.5s ease-in-out infinite",
        "float": "float 3s ease-in-out infinite",
        "sparkle": "sparkle 2s ease-in-out infinite",
        "zap": "zap 1s ease-in-out infinite",
        "scanline": "scanline 8s linear infinite",
        "blink": "blink 1s step-end infinite",
        "glitch": "glitch 250ms linear",
        "textDistortion": "textDistortion 300ms linear",
        "glitchLine": "glitchLine 600ms linear",
        "glitchVertical": "glitchVertical 600ms linear",
        "typing": "typing 1s steps(40, end)",
        "blinkCaret": "blinkCaret 0.75s step-end infinite"
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic': 'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} 