import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#070A12',
          900: '#0B1120',
          850: '#0F172A',
          800: '#131C31',
          700: '#1E293B',
        },
        brand: {
          600: '#BE123C',
          700: '#9F1239',
        },
      },
      boxShadow: {
        'studio-light': '0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px -12px rgba(15, 23, 42, 0.08)',
        'studio-dark': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.04), 0 12px 32px -12px rgba(0, 0, 0, 0.65)',
      },
      fontFamily: {
        sans: ['var(--font-arabic)', 'var(--font-latin)', 'IBM Plex Sans Arabic', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        display: ['var(--font-latin)', 'var(--font-arabic)', 'Plus Jakarta Sans', 'IBM Plex Sans Arabic', 'sans-serif'],
        mono: ['var(--font-mono)', 'var(--font-arabic)', 'JetBrains Mono', 'IBM Plex Sans Arabic', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
