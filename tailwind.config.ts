import type { Config } from 'tailwindcss'

// Design tokens live as CSS variables in src/styles.css (light + dark).
// Tailwind is used for small layout utilities only.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  corePlugins: { preflight: false },
  theme: { extend: {} },
} satisfies Config
