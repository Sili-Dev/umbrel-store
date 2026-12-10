import { PDFDocument, StandardFonts } from 'pdf-lib';
import { expect, it, vi } from 'vitest';
import { detectFile } from '@/lib/detect';
import { groupPages } from '@/lib/detect/group';
import { openPdf } from '@/lib/pdf/render';
import { makeScanPdf } from '../helpers/makeScan';

/** JPEG SOF0/SOF2 marker holds the height then the width. */
function jpegSize(jpg: Uint8Array): { width: number; height: number } {
  const at = jpg.findIndex((b, i) => b === 0xff && (jpg[i + 1] === 0xc0 || jpg[i + 1] === 0xc2));
  const view = new DataView(jpg.buffer, jpg.byteOffset, jpg.byteLength);
  return { height: view.getUint16(at + 5), width: view.getUint16(at + 7) };
}

const sub = ['ALLADALE', 'from Hymn of the Highlands', 'Flugel Horn, Horn & Baritone Trio'];

it('detects parts on an image-only PDF shaped like the Alladale scan', async () => {
  const pdf = await makeScanPdf([
    { left: 'Eb Soprano Cornet', centre: sub, right: 'Philip Sparke' },
    { left: 'Solo Bb Cornet', centre: sub, right: 'Philip Sparke' },
    {}, // continuation page
    { left: '1st Bb Baritone', centre: sub, right: 'Philip Sparke' },
  ]);

  const progress: [number, number][] = [];
  const parts = groupPages(await detectFile(pdf, (done, total) => progress.push([done, total])));

  expect(parts.map((p) => [p.name, p.pages])).toEqual([
    ['Soprano Cornet', [0]],
    ['Solo Cornet', [1, 2]],
    ['1st Baritone', [3]],
  ]);
  expect(parts.every((p) => p.confidence === 'high')).toBe(true);
  expect(progress.at(-1)).toEqual([4, 4]);
}, 120_000);

it('detects parts on pages scanned sideways or upside down', async () => {
  const pdf = await makeScanPdf([
    { left: 'Eb Soprano Cornet', centre: sub, right: 'Philip Sparke', turned: 90 },
    { turned: 90 }, // continuation page
    { left: 'Solo Bb Cornet', centre: sub, right: 'Philip Sparke', turned: 180 },
    { left: '1st Bb Baritone', centre: sub, right: 'Philip Sparke', turned: 270 },
    { left: 'Timpani', centre: sub, right: 'Philip Sparke' },
  ]);

  const detections = await detectFile(pdf);
  // Turning each page by this undoes how it was scanned.
  expect(detections.map((d) => d.rotation)).toEqual([270, 270, 180, 90, 0]);
  const parts = groupPages(detections);
  expect(parts.map((p) => [p.name, p.pages])).toEqual([
    ['Soprano Cornet', [0, 1]],
    ['Solo Cornet', [2]],
    ['1st Baritone', [3]],
    ['Timpani', [4]],
  ]);
}, 180_000);

it('renders a JPEG thumbnail at the requested width', async () => {
  const pdf = await openPdf(await makeScanPdf([{ left: 'Timpani' }]));
  try {
    expect(pdf.pageCount).toBe(1);
    const jpg = await pdf.renderThumb(0, 240);
    expect([...jpg.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
    expect(jpg.length).toBeGreaterThan(1000);
  } finally {
    await pdf.close();
  }
}, 60_000);

it('renders a turned thumbnail upright', async () => {
  const pdf = await openPdf(await makeScanPdf([{ left: 'Timpani', turned: 90 }]));
  try {
    const size = async (rotation?: 0 | 270) => {
      return jpegSize(await pdf.renderThumb(0, 240, rotation));
    };
    const asScanned = await size();
    const upright = await size(270);
    expect(asScanned.width).toBe(240);
    expect(asScanned.height).toBeLessThan(240);
    expect(upright.width).toBe(240);
    expect(upright.height).toBeGreaterThan(240);
  } finally {
    await pdf.close();
  }
}, 60_000);

it('rejects a file that is not a PDF', async () => {
  await expect(openPdf(new TextEncoder().encode('not a pdf'))).rejects.toThrow();
});

it('finds the fonts pdf.js needs for text that does not embed its own', async () => {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.TimesRoman);
  doc.addPage([595, 842]).drawText('Solo Cornet', { x: 40, y: 780, size: 14, font });
  const bytes = await doc.save();

  const logged: string[] = [];
  const spies = (['log', 'warn', 'error'] as const).map((m) =>
    vi.spyOn(console, m).mockImplementation((...args: unknown[]) => void logged.push(args.join(' '))),
  );
  try {
    const pdf = await openPdf(bytes, { warnings: true });
    await pdf.renderThumb(0, 240);
    await pdf.close();
  } finally {
    spies.forEach((s) => s.mockRestore());
  }
  expect(logged.filter((l) => /unable to load|font data/i.test(l))).toEqual([]);
}, 60_000);
