import { fileURLToPath } from 'node:url';
import { startServer } from './app.ts';

const app = await startServer(Number(process.env.PORT ?? 3000), fileURLToPath(new URL('../dist', import.meta.url)), process.env.MEDIA_DIR);
console.log(`Couch Console listens on port ${app.port}`);
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => { app.close(); process.exit(0); });
