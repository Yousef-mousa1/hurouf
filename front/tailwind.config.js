/** @type {import('tailwindcss').Config} */
export default {
  content: { relative: true, files: ['./index.html', './src/**/*.{js,jsx}'] },
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Readex Pro"', '"Tajawal"', 'system-ui', 'sans-serif'],
        display: ['"Readex Pro"', '"Tajawal"', 'system-ui', 'sans-serif'],
      },
      colors: {
        cream: 'rgb(var(--color-cream) / <alpha-value>)',
        paper: 'rgb(var(--color-paper) / <alpha-value>)',
        sand: 'rgb(var(--color-sand) / <alpha-value>)',
        ink: 'rgb(var(--color-ink) / <alpha-value>)',
        inkSoft: 'rgb(var(--color-inkSoft) / <alpha-value>)',
        inkFaint: 'rgb(var(--color-inkFaint) / <alpha-value>)',
        sky: 'rgb(var(--color-sky) / <alpha-value>)',
        skyDeep: 'rgb(var(--color-skyDeep) / <alpha-value>)',
        mint: 'rgb(var(--color-mint) / <alpha-value>)',
        mintDeep: 'rgb(var(--color-mintDeep) / <alpha-value>)',
        peach: 'rgb(var(--color-peach) / <alpha-value>)',
        peachDeep: 'rgb(var(--color-peachDeep) / <alpha-value>)',
        coral: 'rgb(var(--color-coral) / <alpha-value>)',
        coralDeep: 'rgb(var(--color-coralDeep) / <alpha-value>)',
        lilac: 'rgb(var(--color-lilac) / <alpha-value>)',
        lilacDeep: 'rgb(var(--color-lilacDeep) / <alpha-value>)',
        sun: 'rgb(var(--color-sun) / <alpha-value>)',
        sunDeep: 'rgb(var(--color-sunDeep) / <alpha-value>)',
        blush: 'rgb(var(--color-blush) / <alpha-value>)',
        teal: 'rgb(var(--color-teal) / <alpha-value>)',
        tealDeep: 'rgb(var(--color-tealDeep) / <alpha-value>)',
      },
      boxShadow: {
        soft: '0 18px 45px -24px rgba(64, 78, 68, 0.35)',
        lift: '0 24px 60px -28px rgba(64, 78, 68, 0.45)',
        insetsoft: 'inset 0 1px 0 rgba(255, 251, 242, 0.8)',
      },
      borderRadius: {
        '4xl': '2rem',
        '5xl': '2.75rem',
      },
      lineHeight: {
        loose: '2.1',
      },
      transitionTimingFunction: {
        calm: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
}
