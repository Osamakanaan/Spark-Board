/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: 5173,
    watch: { ignored: ['**/dist/**', '**/.wrangler/**'] },
    // The API runs separately under `npm run dev:api`; keep the Host header so
    // the same-origin check behaves as it does on the deployed Worker.
    proxy: { '/api': { target: `http://localhost:${process.env.API_PORT ?? 8787}`, changeOrigin: false } },
  },
  test: { include: ['worker/**/*.test.ts', 'src/**/*.test.ts', 'shared/**/*.test.ts'] },
})
