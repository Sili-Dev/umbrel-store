// After `next build`: hashes every inline <script> of the static pages, so the
// Content-Security-Policy can allow exactly those, and writes the headers for
// nginx (nginx/headers.conf) and for the test server (nginx/headers.json).
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { securityHeaders } from './security-headers.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'out');

function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.name.endsWith('.html') ? [path] : [];
  });
}

const hashes = new Set();
const inline = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi;
for (const file of htmlFiles(out)) {
  for (const [, body] of readFileSync(file, 'utf8').matchAll(inline)) {
    hashes.add(createHash('sha256').update(body, 'utf8').digest('base64'));
  }
}

const headers = securityHeaders([...hashes].sort());
writeFileSync(join(root, 'nginx', 'headers.json'), JSON.stringify(headers, null, 2) + '\n');
writeFileSync(
  join(root, 'nginx', 'headers.conf'),
  Object.entries(headers)
    .map(([name, value]) => `add_header ${name} "${value}" always;`)
    .join('\n') + '\n',
);
console.log(`build-headers: ${hashes.size} inline script(s) allowed by hash`);
