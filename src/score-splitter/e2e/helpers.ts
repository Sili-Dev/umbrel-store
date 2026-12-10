import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { makeScanPdf } from '../tests/helpers/makeScan';
import { makeRawZip } from '../tests/helpers/rawZip';

const sub = ['TEST PIECE', 'for brass band'];
const header = (left: string) => ({ left, centre: sub, right: 'A. Composer' });

/** A concert zip with one piece: a set of parts (page 4 has a blank header) and a score. */
export async function concertZip(): Promise<{ dir: string; zipPath: string }> {
  const parts = await makeScanPdf([header('Soprano Cornet'), header('Solo Cornet'), {}, {}, header('Timpani')]);
  const score = await makeScanPdf([{ centre: sub }, {}]);
  const dir = mkdtempSync(join(tmpdir(), 'ss-e2e-'));
  const zipPath = join(dir, 'Concert.zip');
  writeFileSync(
    zipPath,
    makeRawZip([
      { name: 'Concert/Test Piece/Test Piece - parts.pdf', data: Buffer.from(parts) },
      { name: 'Concert/Test Piece/Test Piece - score.pdf', data: Buffer.from(score) },
    ]),
  );
  return { dir, zipPath };
}

/** Page count of every PDF in a zip, by path. */
export async function pageCounts(zipPath: string): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const [name, data] of Object.entries(unzipSync(new Uint8Array(readFileSync(zipPath))))) {
    out[name] = (await PDFDocument.load(data)).getPageCount();
  }
  return out;
}
