/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        primary: {
          50: '#E8F3FF',
          100: '#B9D8FF',
          200: '#8ABEFF',
          300: '#5BA4FF',
          400: '#2C8AFF',
          500: '#165DFF',
          600: '#0E42D2',
          700: '#0A2BA0',
          800: '#061A6E',
          900: '#030D3C',
        },
        success: {
          50: '#E8FFEA',
          100: '#B3FFBA',
          200: '#80FF8B',
          300: '#4DFF5C',
          400: '#1AFF2D',
          500: '#00B42A',
          600: '#009A24',
          700: '#007F1E',
          800: '#006518',
          900: '#004A12',
        },
        warning: {
          50: '#FFF5E8',
          100: '#FFE0B3',
          200: '#FFCC80',
          300: '#FFB74D',
          400: '#FFA31A',
          500: '#FF7D00',
          600: '#E06A00',
          700: '#C25700',
          800: '#A34400',
          900: '#853100',
        },
        danger: {
          50: '#FFECEC',
          100: '#FFC7C7',
          200: '#FFA3A3',
          300: '#FF7E7E',
          400: '#FF5A5A',
          500: '#F53F3F',
          600: '#CB2634',
          700: '#A11229',
          800: '#77031F',
          900: '#4D0014',
        },
      },
      fontFamily: {
        sans: ['"Noto Sans SC"', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        'pulse-slow': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.5' },
        },
        'slide-up': {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'count-up': {
          '0%': { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(0)' },
        },
      },
      animation: {
        'pulse-slow': 'pulse-slow 2s ease-in-out infinite',
        'slide-up': 'slide-up 0.3s ease-out',
        'count-up': 'count-up 0.5s ease-out',
      },
    },
  },
  plugins: [],
};
