// "amber" is the main action colour (lime), so every existing accent in the app picks up the new look.
module.exports = {
  content: ['./app/**/*.{js,jsx}'],
  theme: { extend: {
    colors: {
      amber: { 50: '#f9ffe8', 100: '#f0fdc4', 200: '#e3fa94', 300: '#d6f766', 400: '#c5f33b', 500: '#a8d61f', 600: '#86ad12', 700: '#658311' },
      ipl: { navy: '#070d19', deep: '#101b30', blue: '#1b4bd6', sky: '#269dff', gold: '#e8b84b' },
    },
    fontFamily: { display: ['var(--font-display)', 'Impact', 'Arial Narrow', 'sans-serif'], sans: ['var(--font-body)', 'system-ui', 'sans-serif'] },
  } },
  plugins: [],
};
