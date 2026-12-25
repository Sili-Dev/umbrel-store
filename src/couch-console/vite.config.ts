import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// `npm start` runs the server on 3000; `npm run dev` adds live reload in front of it.
export default defineConfig({
  root: at('client'),
  build: {
    outDir: at('dist'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
    rollupOptions: { input: { index: at('client/index.html'), join: at('client/join.html') } },
  },
  server: { proxy: { '/ws': { target: 'ws://localhost:3000', ws: true } } },
  test: { root: at('.'), include: ['test/**/*.test.ts'] },
});
