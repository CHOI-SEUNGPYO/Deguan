/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        apple: {
          bg: '#F5F5F7',
          card: '#FFFFFF',
          secondary: '#86868B',
          border: 'rgba(0, 0, 0, 0.08)',
          subtle: 'rgba(0, 0, 0, 0.04)',
          blue: '#0071E3',
          'blue-hover': '#0077ED',
          'blue-light': '#E8F2FF',
          indigo: '#5856D6',
          green: '#34C759',
          orange: '#FF9500',
          red: '#FF3B30',
          dark: '#1D1D1F',
          gray: '#F2F2F7',
          'gray-dark': '#6E6E73',
        }
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          '"Helvetica Neue"',
          'Pretendard',
          'sans-serif'
        ],
      },
      boxShadow: {
        'apple-sm': '0 1px 2px rgba(0, 0, 0, 0.04)',
        'apple-md': '0 4px 12px rgba(0, 0, 0, 0.06)',
        'apple-lg': '0 8px 24px rgba(0, 0, 0, 0.08)',
        'apple-modal': '0 24px 48px -12px rgba(0, 0, 0, 0.18)',
      },
      borderRadius: {
        'apple-xs': '6px',
        'apple-sm': '10px',
        'apple-md': '14px',
        'apple-lg': '18px',
        'apple-xl': '24px',
      }
    },
  },
  plugins: [],
}
