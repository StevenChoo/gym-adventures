/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

// GitHub Pages serves the game under /gym-adventures/ (BASE_PATH is set in its workflow); Cloudflare Pages serves it at the root.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
  // Town tests play whole seasons for eight athletes; CI machines are slower than a laptop.
  test: { testTimeout: 30_000 },
  // Workers Builds sets WORKERS_CI_BRANCH: main talks to the production server, other branches to staging.
  define: { __BUILD_BRANCH__: JSON.stringify(process.env.WORKERS_CI_BRANCH ?? '') },
});
