import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#000000',
          900: '#1D1D1F',
          850: '#242426',
          800: '#2C2C2E',
          700: '#3A3A3C',
        },
        brand: {
          500: '#147CE5',
          600: '#0071E3',
          700: '#005BB5',
        },
      },
      boxShadow: {
        'studio-light': '0 2px 8px rgba(0, 0, 0, 0.04), 0 12px 32px -12px rgba(0, 0, 0, 0.08)',
        'studio-dark': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.06), 0 18px 40px -16px rgba(0, 0, 0, 0.72)',
      },
      fontFamily: {
        sans: ['var(--font-arabic)', 'var(--font-latin)', 'IBM Plex Sans Arabic', 'Plus Jakarta Sans', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['var(--font-latin)', 'var(--font-arabic)', 'Plus Jakarta Sans', 'IBM Plex Sans Arabic', '-apple-system', 'sans-serif'],
        mono: ['var(--font-mono)', 'var(--font-arabic)', 'JetBrains Mono', 'IBM Plex Sans Arabic', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
