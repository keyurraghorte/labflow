import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F6F5F0',
        ink: '#1C1917',
        muted: '#57534E',
        teal: '#0F766E',
        'teal-hover': '#115E59',
        line: '#E5E2D9',
      },
      boxShadow: {
        soft: '0 1px 2px rgb(28 25 23 / 5%), 0 8px 24px rgb(28 25 23 / 4%)',
      },
    },
  },
  plugins: [],
} satisfies Config