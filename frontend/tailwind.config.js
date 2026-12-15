/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f4fa',
          100: '#dce5f2',
          200: '#bfd0e8',
          300: '#94b1d7',
          400: '#6289c2',
          500: '#3f6aa8',
          600: '#2d528c',
          700: '#244272',
          800: '#1f375e',
          900: '#132440',
          950: '#0b1629',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
