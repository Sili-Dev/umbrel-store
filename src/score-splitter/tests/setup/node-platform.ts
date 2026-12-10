import { createRequire } from 'node:module';
import { dirname, join, sep } from 'node:path';
import { createCanvas, type Canvas } from '@napi-rs/canvas';
import { setPlatform, type CanvasLike, type PdfJsModule } from '@/lib/platform';

/** A pdf.js asset folder as pdf.js wants it in Node: a plain path ending in a slash. */
function asset(folder: string): string {
  const require = createRequire(join(process.cwd(), 'package.json'));
  const root = dirname(require.resolve('pdfjs-dist/package.json'));
  return join(root, folder).split(sep).join('/') + '/';
}

setPlatform({
  pdfjs: () => import('pdfjs-dist/legacy/build/pdf.mjs') as unknown as Promise<PdfJsModule>,
  pdfAssets: {
    standardFontDataUrl: asset('standard_fonts'),
    cMapUrl: asset('cmaps'),
    wasmUrl: asset('wasm'),
    iccUrl: asset('iccs'),
  },
  createCanvas: (width, height) => createCanvas(width, height) as unknown as CanvasLike,
  async encode(canvas, type, quality = 0.92) {
    const c = canvas as unknown as Canvas;
    const bytes = type === 'image/png' ? await c.encode('png') : await c.encode('jpeg', Math.round(quality * 100));
    return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  },
  ocrOptions: { langPath: join(process.cwd(), 'tessdata') },
  ocrInput: (png) => Buffer.from(png.buffer, png.byteOffset, png.byteLength),
});
