/** @type {import('tailwindcss').Config} */
export default {
    content: [
      "./index.html",
      "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
      extend: {
        colors: {
          'bg-dark': '#0a0a0f',
          'bg-card': '#12121a',
          'accent': '#6c63ff',
          'accent-light': '#8b82ff',
          'text-primary': '#e4e4e7',
          'text-secondary': '#a1a1aa',
          'text-muted': '#71717a',
          'border-subtle': 'rgba(255,255,255,0.08)',
          'glass-bg': 'rgba(18, 18, 26, 0.7)',
        },
        fontFamily: {
          'inter': ['Inter', 'sans-serif'],
          'grotesk': ['Space Grotesk', 'sans-serif'],
        },
      },
    },
    plugins: [],
  }