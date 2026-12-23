/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: { serif: ['var(--font-display)', 'sans-serif'] },
      colors: {
        paper: 'var(--paper)',
        surface: 'var(--surface)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        line: 'var(--line)',
        field: 'var(--field-line)',
        accent: 'var(--accent)',
        sage: 'var(--sage)',
        warning: 'var(--warning)',
        'warning-ink': 'var(--warning-ink)',
        danger: 'var(--danger)',
        'danger-surface': 'var(--danger-surface)',
        pine: { DEFAULT: 'var(--strong)', hover: 'var(--strong-hover)' },
        lime: '#c9f26b',
        gym: { DEFAULT: 'var(--gym)', ink: 'var(--gym-ink)' },
      },
    },
  },
  plugins: [],
}
