import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Multi-page site: every top-level HTML file is its own page.
const pages = ['index', 'services', 'work', 'studio', 'contact'];

export default defineConfig({
  build: {
    rollupOptions: {
      input: Object.fromEntries(pages.map((p) => [p, resolve(import.meta.dirname, `${p}.html`)])),
    },
  },
});
