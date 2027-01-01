import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const BUILD = Date.now().toString(36);

// `npm start` runs the server on 3000; `npm run dev` adds live reload in front of it.
export default defineConfig(({ command }) => ({
  root: at('client'),
  define: { __BUILD__: JSON.stringify(command === 'build' ? BUILD : '') },
  // The server tells open pages this name, so they notice an update.
  plugins: [{
    name: 'build-name',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'build.txt', source: BUILD });
    },
  }],
  build: {
    outDir: at('dist'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
    rollupOptions: { input: { index: at('client/index.html'), join: at('client/join.html') } },
  },
  server: { proxy: { '/ws': { target: 'ws://localhost:3000', ws: true }, '/media': 'http://localhost:3000' } },
  test: { root: at('.'), include: ['test/**/*.test.ts'] },
}));
