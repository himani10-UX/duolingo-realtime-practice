import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative paths, so the site also works inside a GitHub Pages folder.
  base: './',
  plugins: [react()],
  worker: { format: 'es' },
})
