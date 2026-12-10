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
          800: '#131C31',
          700: '#1E293B',
        },
        brand: {
          600: '#BE123C',
          700: '#9F1239',
        },
      },
      fontFamily: {
        sans: ['var(--font-cairo)', 'var(--font-inter)', 'Cairo', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'var(--font-cairo)', 'JetBrains Mono', 'Cairo', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
