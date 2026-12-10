// Copies the pdf.js and Tesseract files the browser loads, and the OCR
// language data, into public/ so the app serves them itself. Nothing is ever
// fetched from a CDN. Runs after `npm install`, after fetch-tessdata.mjs.
import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'package.json'));
const pkg = (name) => dirname(require.resolve(`${name}/package.json`));

const pdfjs = pkg('pdfjs-dist');
const tesseract = pkg('tesseract.js');
const core = pkg('tesseract.js-core');

const vendor = join(root, 'public', 'vendor');
rmSync(vendor, { recursive: true, force: true });

const pdfOut = join(vendor, 'pdfjs');
mkdirSync(pdfOut, { recursive: true });
cpSync(join(pdfjs, 'build', 'pdf.worker.min.mjs'), join(pdfOut, 'pdf.worker.min.mjs'));
for (const folder of ['standard_fonts', 'cmaps', 'wasm', 'iccs']) {
  cpSync(join(pdfjs, folder), join(pdfOut, folder), { recursive: true });
}

const ocrOut = join(vendor, 'tesseract');
mkdirSync(ocrOut, { recursive: true });
cpSync(join(tesseract, 'dist', 'worker.min.js'), join(ocrOut, 'worker.min.js'));
// The worker picks one of these by what the browser supports; each has its WebAssembly inside.
for (const file of readdirSync(core).filter((f) => f.endsWith('.wasm.js'))) {
  cpSync(join(core, file), join(ocrOut, file));
}

const langOut = join(root, 'public', 'tessdata');
mkdirSync(langOut, { recursive: true });
for (const lang of ['eng', 'deu']) {
  cpSync(join(root, 'tessdata', `${lang}.traineddata`), join(langOut, `${lang}.traineddata`));
}
console.log('copy-vendor: pdf.js, Tesseract and language data copied to public/');
