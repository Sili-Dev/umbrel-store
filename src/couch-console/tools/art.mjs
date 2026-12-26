// Draws the pictures of Wabbel-Wrestling, Helden unter Strom and Wabbel-Spiele anew: `node tools/art.mjs` in src/couch-console.
// One game only: `node tools/art.mjs heroes`.
// Needed after a change to the figures or the maps.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const games = fileURLToPath(new URL('../client/games/', import.meta.url));
for (const g of ['wrestle', 'heroes', 'spiele']) mkdirSync(`${games}${g}/art`, { recursive: true });
const server = await createServer({ server: { port: 5198, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function picture(name, w, h, query, small = 1, quality = 0.86) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => console.error(name, e.message));
  await page.goto(`http://localhost:5198/art.html?w=${w}&h=${h}&${query}`);
  await page.waitForFunction(() => document.title === 'ready', null, { timeout: 90_000 });
  const png = await page.screenshot({ omitBackground: true });
  // The browser also turns it into WebP.
  const data = await page.evaluate(async ([src, k, q]) => {
    const img = await createImageBitmap(await (await fetch(src)).blob());
    const c = Object.assign(document.createElement('canvas'), { width: img.width * k, height: img.height * k });
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/webp', q);
  }, [`data:image/png;base64,${png.toString('base64')}`, small, quality]);
  const [game, file] = name.includes('/') ? name.split('/') : ['wrestle', name];
  writeFileSync(`${games}${game}/art/${file}.webp`, Buffer.from(data.split(',')[1], 'base64'));
  await page.close();
  console.log(name);
}

const only = process.argv.slice(2);
const jobs = [
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((c) => [`crew-${c}`, 2048, 256, `color=${c}`]),
  ...['dach', 'laster', 'wurst', 'eis', 'karussell', 'schiff', 'torte', 'baum', 'flipper'].map((id, i) => [`map-${id}`, 480, 300, `map=${i}&plain&n=${id === 'baum' ? 8 : 4}&t=3`, 0.75, 0.8]),
  ['cover', 600, 720, 'cover', 1, 0.85],
  ['heroes/crew', 2048, 256, 'heroes&crew', 1, 0.88],
  ['heroes/cover', 600, 720, 'heroes&cover', 1, 0.85],
  ['spiele/cover', 600, 720, 'spiele&cover', 1, 0.85],
].filter(([n]) => !only.length || only.some((o) => n.startsWith(o)));
// A few at a time.
const queue = [...jobs];
await Promise.all([0, 1, 2].map(async () => {
  for (let j = queue.shift(); j; j = queue.shift()) await picture(...j);
}));
await browser.close();
await server.close();
