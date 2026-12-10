import type { CanvasLike, Platform } from '@/lib/platform';

/** Where scripts/copy-vendor.mjs puts the pdf.js and Tesseract files; always this origin. */
const PDFJS = '/vendor/pdfjs';
const TESSERACT = '/vendor/tesseract';

export const browserPlatform: Platform = {
  async pdfjs() {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS}/pdf.worker.min.mjs`;
    return pdfjs;
  },
  pdfAssets: {
    standardFontDataUrl: `${PDFJS}/standard_fonts/`,
    cMapUrl: `${PDFJS}/cmaps/`,
    wasmUrl: `${PDFJS}/wasm/`,
    iccUrl: `${PDFJS}/iccs/`,
  },
  createCanvas(width, height) {
    return new OffscreenCanvas(width, height) as unknown as CanvasLike;
  },
  async encode(canvas, type, quality) {
    const blob = await (canvas as unknown as OffscreenCanvas).convertToBlob({ type, quality });
    return new Uint8Array(await blob.arrayBuffer());
  },
  ocrOptions: {
    langPath: '/tessdata',
    workerPath: `${TESSERACT}/worker.min.js`,
    corePath: TESSERACT,
    workerBlobURL: false,
  },
  ocrInput(png) {
    return new Blob([png as BlobPart], { type: 'image/png' });
  },
};
