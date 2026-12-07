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
        cream: '#FAF3E6',
        paper: '#FFFBF2',
        sand: '#F2E7D4',
        ink: '#34443E',
        inkSoft: '#65756D',
        inkFaint: '#8D9A93',
        sky: '#C9E1EE',
        skyDeep: '#6E9FB8',
        mint: '#D5E8CB',
        mintDeep: '#6D9E78',
        peach: '#F8D9B8',
        peachDeep: '#C98A5B',
        coral: '#EFA58E',
        coralDeep: '#C86F5C',
        lilac: '#DED0EC',
        lilacDeep: '#8D77A6',
        sun: '#F6E4A4',
        sunDeep: '#C4A04A',
        blush: '#F6E3DE',
        teal: '#A7D5CB',
        tealDeep: '#4F8C80',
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
