/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Vazirmatn"', '"Noto Sans Arabic"', 'system-ui', 'sans-serif'],
      },
      colors: {
        forest: {
          50: '#eef9f4',
          100: '#dcf5ea',
          200: '#bcebd7',
          300: '#88ddbc',
          400: '#2ee89e',
          500: '#10b981',
          600: '#096b50',
          700: '#074d3a',
          800: '#063b2d',
          900: '#042a20',
          950: '#031712',
        },
      },
    },
  },
  plugins: [],
};
