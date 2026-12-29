/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      colors: {
        primary: {
          DEFAULT: '#10B981', // Refined Institutional Emerald
          hover: '#34D399',
          muted: 'rgba(16, 185, 129, 0.14)',
        },
        background: {
          DEFAULT: '#07090D', // Deep Midnight Obsidian
          card: '#0E1219',    // Elevated Card Surface
          light: '#141923',   // Raised Control / Input Surface
        },
        success: {
          DEFAULT: '#10B981',
          light: '#34D399',
          dark: '#059669',
        },
        danger: {
          DEFAULT: '#F43F5E', // Clean Rose
          light: '#FB7185',
          dark: '#E11D48',
        },
        text: {
          primary: '#F8FAFC',
          secondary: '#94A3B8',
          muted: '#64748B',
        },
        border: {
          DEFAULT: 'rgba(255, 255, 255, 0.08)',
        }
      },
      backdropBlur: {
        '3xl': '64px',
      },
      animation: {
        'count-up': 'count-up 0.6s cubic-bezier(0.23, 1, 0.32, 1)',
        'slide-up': 'slide-up 0.28s cubic-bezier(0.32, 0.72, 0, 1)',
        'slide-in': 'slide-in 0.22s cubic-bezier(0.23, 1, 0.32, 1)',
        'fade-in': 'fade-in 0.22s cubic-bezier(0.23, 1, 0.32, 1)',
        'scale-in': 'scale-in 0.18s cubic-bezier(0.23, 1, 0.32, 1)',
        'shimmer': 'shimmer 1.5s ease-in-out infinite',
      },
      keyframes: {
        'count-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(100%)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in': {
          '0%': { opacity: '0', transform: 'translateX(-12px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.97)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        'shimmer': {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
      },
      boxShadow: {
        'glass': '0 10px 30px -10px rgba(0, 0, 0, 0.65)',
        'card': '0 1px 0 0 rgba(255, 255, 255, 0.04) inset, 0 8px 24px -12px rgba(0, 0, 0, 0.55)',
      },
      transitionTimingFunction: {
        'smooth': 'cubic-bezier(0.23, 1, 0.32, 1)',
      },
    },
  },
  plugins: [],
};
