import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // relative base so the build works from any sub-path (GitHub Pages serves it under /minecraft-site/)
  base: './',
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
  server: { port: 5190 },
  build: {
    chunkSizeWarningLimit: 1600,
  },
})
