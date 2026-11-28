/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f1f5f9',
          100: '#e2e8f0',
          200: '#cbd5e1',
          300: '#94a3b8',
          400: '#64748b',
          500: '#475569',
          600: '#334155',
          700: '#243b4e',
          800: '#1b3447',
          900: '#142B3B',
          950: '#0d1e2a',
        },
        civic: {
          50: '#E8F5F1',
          100: '#ccebe2',
          200: '#99d7c5',
          300: '#5ebca3',
          400: '#2ca085',
          500: '#148870',
          600: '#0F766E',
          700: '#0F766E',
          800: '#115e59',
          900: '#134e4a',
          950: '#062c29',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.22s ease-out both',
      },
    },
  },
  plugins: [],
};
