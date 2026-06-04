/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          50:  '#f5f5f0',
          100: '#e8e8e0',
          200: '#d0d0c0',
          300: '#a8a890',
          400: '#787860',
          500: '#505040',
          600: '#383828',
          700: '#282818',
          800: '#181810',
          900: '#0c0c08',
        },
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
}
