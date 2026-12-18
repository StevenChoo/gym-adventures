import { defineConfig } from 'vite';

// GitHub Pages serves the game under /gym-adventures/ (BASE_PATH is set in its workflow); Cloudflare Pages serves it at the root.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
