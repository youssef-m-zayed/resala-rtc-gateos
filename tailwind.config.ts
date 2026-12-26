import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#050507',
          900: '#090B10',
          850: '#0D1017',
          800: '#11141D',
          700: '#1A1F2E',
        },
        brand: {
          500: '#6366F1',
          600: '#4F46E5',
          700: '#4338CA',
        },
      },
      boxShadow: {
        'studio-light': '0 1px 2px rgba(9, 9, 11, 0.04), 0 8px 24px -14px rgba(9, 9, 11, 0.08)',
        'studio-dark': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.05), 0 18px 40px -16px rgba(0, 0, 0, 0.78)',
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
