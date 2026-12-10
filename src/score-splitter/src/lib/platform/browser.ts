import type { CanvasLike, Platform } from '@/lib/platform';

/** Where scripts/copy-vendor.mjs puts the pdf.js and Tesseract files; always this origin. */
const PDFJS = '/vendor/pdfjs';
const TESSERACT = '/vendor/tesseract';

type CanvasAndContext = { canvas: OffscreenCanvas | null; context: OffscreenCanvasRenderingContext2D | null };

/**
 * pdf.js's own canvas factory makes <canvas> elements, and there is no document
 * in a Web Worker; this one makes OffscreenCanvas, which works in both.
 */
class OffscreenCanvasFactory {
  create(width: number, height: number): CanvasAndContext {
    if (width <= 0 || height <= 0) throw new Error('Invalid canvas size');
    const canvas = new OffscreenCanvas(width, height);
    return { canvas, context: canvas.getContext('2d', { willReadFrequently: true }) };
  }
  reset({ canvas }: CanvasAndContext, width: number, height: number) {
    if (!canvas) throw new Error('Canvas is not specified');
    if (width <= 0 || height <= 0) throw new Error('Invalid canvas size');
    canvas.width = width;
    canvas.height = height;
  }
  destroy(target: CanvasAndContext) {
    if (!target.canvas) throw new Error('Canvas is not specified');
    target.canvas.width = target.canvas.height = 0;
    target.canvas = null;
    target.context = null;
  }
  getNoAlphaContext(canvas: OffscreenCanvas) {
    return canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  }
}

/** pdf.js's own filter factory builds SVG filters in the document; these pages need none. */
class NoFilterFactory {
  addFilter() {
    return 'none';
  }
  addHCMFilter() {
    return 'none';
  }
  addAlphaFilter() {
    return 'none';
  }
  addLuminosityFilter() {
    return 'none';
  }
  addKnockoutFilter() {
    return 'none';
  }
  addHighlightHCMFilter() {
    return 'none';
  }
  addSelectionHCMFilter() {
    return 'none';
  }
  addSelectionFilter() {
    return 'none';
  }
  createSelectionStyle() {
    return null;
  }
  destroy() {}
}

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
  // Pages are also read in a Web Worker, where pdf.js must not reach for `document`.
  pdfOptions: {
    CanvasFactory: OffscreenCanvasFactory,
    FilterFactory: NoFilterFactory,
    isOffscreenCanvasSupported: true,
    useWorkerFetch: true,
    // Glyphs are drawn as shapes instead of loaded as web fonts (which need a document).
    disableFontFace: true,
    useSystemFonts: false,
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
