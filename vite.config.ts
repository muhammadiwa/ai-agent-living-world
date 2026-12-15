import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Single-file build: dist/index.html mandiri (preview + GitHub Pages root),
// sama seperti bundle lama. Dev tetap Vite biasa dengan HMR.
export default defineConfig({
  // entry di src/index.html agar root index.html bebas untuk hasil build Pages
  root: 'src',
  plugins: [react(), viteSingleFile()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 2000,
  },
});
