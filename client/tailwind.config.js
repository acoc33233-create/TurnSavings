export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: {
    maxWidth: { page: '1540px' },
    colors: { brand: 'rgb(var(--c-brand) / <alpha-value>)', deep: 'rgb(var(--c-deep) / <alpha-value>)', ink: 'rgb(var(--c-ink) / <alpha-value>)',
      mist: 'rgb(var(--c-mist) / <alpha-value>)', panel: 'rgb(var(--c-panel) / <alpha-value>)', hilite: 'rgb(var(--c-hilite) / <alpha-value>)', sky: '#1FA5E0' },
    fontFamily: { display: ['"Fjalla One"', 'sans-serif'], head: ['"Passion One"', 'sans-serif'], body: ['Inter', 'sans-serif'], hand: ['"Averia Sans Libre"', 'sans-serif'] } } },
};
