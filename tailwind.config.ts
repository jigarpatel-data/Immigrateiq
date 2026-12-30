
import type {Config} from 'tailwindcss';

export default {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        body: ['var(--font-inter)', 'Inter', 'system-ui', 'sans-serif'],
        headline: ['var(--font-inter)', 'Inter', 'system-ui', 'sans-serif'],
        brand: ['var(--font-brand)', 'Outfit', 'system-ui', 'sans-serif'],
        serif: ['var(--font-serif)', 'Newsreader', 'Georgia', 'serif'],
        mono: ['var(--font-mono)', 'IBM Plex Mono', 'ui-monospace', 'monospace'],
        code: ['monospace'],
      },
      fontSize: {
        base: ['15px', { lineHeight: '1.7' }],
      },
      letterSpacing: {
        tightest: '-0.03em',
        tighter: '-0.02em',
      },
      lineHeight: {
        'relaxed-body': '1.7',
      },
      colors: {
        background: 'hsl(var(--background) / <alpha-value>)',
        foreground: 'hsl(var(--foreground))',
        title: 'hsl(var(--title) / <alpha-value>)',
        subtitle: 'hsl(var(--subtitle) / <alpha-value>)',
        'value-accent': 'hsl(var(--value-accent) / <alpha-value>)',
        card: {
          DEFAULT: 'hsl(var(--card) / <alpha-value>)',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted) / <alpha-value>)',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent) / <alpha-value>)',
          foreground: 'hsl(var(--accent-foreground))',
        },
        landing: {
          muted: 'hsl(var(--landing-muted) / <alpha-value>)',
          check: 'hsl(var(--landing-check) / <alpha-value>)',
          highlight: 'hsl(var(--landing-highlight) / <alpha-value>)',
        },
        surface: {
          tint: 'hsl(var(--surface-tint) / <alpha-value>)',
        },
        anchor: {
          DEFAULT: 'hsl(var(--anchor) / <alpha-value>)',
          foreground: 'hsl(var(--anchor-foreground) / <alpha-value>)',
          muted: 'hsl(var(--anchor-muted) / <alpha-value>)',
          border: 'hsl(var(--anchor-border) / <alpha-value>)',
          accent: 'hsl(var(--anchor-accent) / <alpha-value>)',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        border: 'hsl(var(--border) / <alpha-value>)',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        chart: {
          '1': 'hsl(var(--chart-1))',
          '2': 'hsl(var(--chart-2))',
          '3': 'hsl(var(--chart-3))',
          '4': 'hsl(var(--chart-4))',
          '5': 'hsl(var(--chart-5))',
        },
        sidebar: {
          DEFAULT: 'hsl(var(--sidebar-background))',
          foreground: 'hsl(var(--sidebar-foreground))',
          primary: 'hsl(var(--sidebar-primary))',
          'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
          accent: 'hsl(var(--sidebar-accent))',
          'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
          border: 'hsl(var(--sidebar-border))',
          ring: 'hsl(var(--sidebar-ring))',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      boxShadow: {
        editorial:
          '0 1px 2px hsl(135 16% 12% / 0.04), 0 8px 28px -12px hsl(135 16% 12% / 0.07)',
        'editorial-hover':
          '0 2px 4px hsl(135 16% 12% / 0.05), 0 14px 36px -14px hsl(135 16% 12% / 0.11)',
      },
      keyframes: {
        'accordion-down': {
          from: {
            height: '0',
          },
          to: {
            height: 'var(--radix-accordion-content-height)',
          },
        },
        'accordion-up': {
          from: {
            height: 'var(--radix-accordion-content-height)',
          },
          to: {
            height: '0',
          },
        },
        'blink-caret': {
          'from, to': { borderColor: 'transparent' },
          '50%': { borderColor: 'hsl(var(--primary-foreground))' },
        },
        'fade-in-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'blink-caret': 'blink-caret 1s step-end infinite',
        'fade-in-up': 'fade-in-up 0.5s ease-out forwards',
        'fade-in-up-1': 'fade-in-up 0.5s ease-out 3s forwards',
        'fade-in-up-2': 'fade-in-up 0.5s ease-out 3.5s forwards',
        'fade-in-up-3': 'fade-in-up 0.5s ease-out 4s forwards',
      },
    },
  },
  plugins: [require('tailwindcss-animate'), require('@tailwindcss/typography')],
} satisfies Config;
