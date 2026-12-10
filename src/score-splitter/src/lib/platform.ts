/**
 * Everything the PDF and OCR code needs from its surroundings. The browser
 * registers one backed by OffscreenCanvas and self-hosted assets; the tests
 * register one backed by Node. Nothing else in `lib` touches either directly.
 */
export type PdfJsModule = typeof import('pdfjs-dist');

/** The 2D drawing calls this app makes. */
export type Context2D = {
  fillStyle: string | CanvasGradient | CanvasPattern;
  fillRect(x: number, y: number, w: number, h: number): void;
  translate(x: number, y: number): void;
  rotate(angle: number): void;
  drawImage(image: CanvasLike, dx: number, dy: number): void;
  getImageData(sx: number, sy: number, sw: number, sh: number): { data: Uint8ClampedArray };
};

export type CanvasLike = {
  width: number;
  height: number;
  getContext(type: '2d'): Context2D;
};

export type Platform = {
  pdfjs(): Promise<PdfJsModule>;
  pdfAssets: { standardFontDataUrl: string; cMapUrl: string; wasmUrl: string; iccUrl: string };
  /** Further options handed to pdf.js `getDocument`. */
  pdfOptions?: Record<string, unknown>;
  createCanvas(width: number, height: number): CanvasLike;
  encode(canvas: CanvasLike, type: 'image/png' | 'image/jpeg', quality?: number): Promise<Uint8Array>;
  /** Options handed to tesseract.js `createWorker`. */
  ocrOptions: { langPath: string; workerPath?: string; corePath?: string; workerBlobURL?: boolean };
  /** Turns PNG bytes into something tesseract.js accepts on this platform. */
  ocrInput(png: Uint8Array): unknown;
};

let current: Platform | undefined;

export function setPlatform(platform: Platform): void {
  current = platform;
}

export function getPlatform(): Platform {
  if (!current) throw new Error('Platform not set');
  return current;
}
