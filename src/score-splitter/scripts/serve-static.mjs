// Serves the static build the way nginx does in the image: GET and HEAD only,
// the same security headers, `/review` → `review.html`. For tests and local runs.
//   node scripts/serve-static.mjs out 3000
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const [dirArg = 'out', portArg = '3000'] = process.argv.slice(2);
const root = resolve(dirArg);
const here = dirname(fileURLToPath(import.meta.url));
const headers = JSON.parse(readFileSync(join(here, '..', 'nginx', 'headers.json'), 'utf8'));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.bcmap': 'application/octet-stream',
  '.pfb': 'application/octet-stream',
  '.icc': 'application/octet-stream',
  '.traineddata': 'application/octet-stream',
};

function isFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/** Like nginx `try_files $uri $uri.html $uri/index.html =404`. */
function find(urlPath) {
  const path = normalize(join(root, decodeURIComponent(urlPath)));
  if (path !== root && !path.startsWith(root + sep)) return null;
  for (const candidate of [path, `${path}.html`, join(path, 'index.html')]) if (isFile(candidate)) return candidate;
  return null;
}

createServer((req, res) => {
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const urlPath = new URL(req.url ?? '/', 'http://x').pathname;
  const file = find(urlPath);
  const status = file ? 200 : 404;
  const body = file ?? join(root, '404.html');
  const immutable = urlPath.startsWith('/_next/static/');
  res.writeHead(status, {
    'Content-Type': TYPES[extname(body)] ?? 'application/octet-stream',
    'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  if (req.method === 'HEAD') return res.end();
  createReadStream(body).pipe(res);
}).listen(Number(portArg), () => console.log(`serving ${root} on http://localhost:${portArg}`));
