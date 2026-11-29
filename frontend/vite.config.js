import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Static site: all data is served from public/data/ (written by the pipeline's export stage).
// Vite's default chunking is used on purpose: custom manualChunks splitting React away from
// Recharts creates a circular chunk import that breaks the production build.
// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 800,
  },
})
