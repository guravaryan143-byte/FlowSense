import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        night: '#071426',
        night2: '#0B1D33',
        card: '#102640',
        elev: '#16314F',
        accent: '#35C6F4',
        mint: '#48D6A0',
        warn: '#F5B942',
        alert: '#FF626B',
        ink: '#F4F8FC',
        mute: '#91A5BA',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Playfair Display"', 'Georgia', 'serif'],
      },
    },
  },
} satisfies Config;
