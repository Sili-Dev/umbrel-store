import { Zip, ZipPassThrough } from 'fflate';
import type { PDFDocument } from 'pdf-lib';
import { planExport } from '@/lib/export-plan';
import { copyPagesFrom, loadForSplitting } from '@/lib/pdf/split';
import type { Job } from '@/lib/types';

export { exportProblems, planExport, safeName, type ExportEntry, type ExportProblems } from '@/lib/export-plan';

/** Reads the bytes of one of the job's files. */
export type ReadFile = (fileId: string) => Promise<Uint8Array>;

/** A file that has to be split could not be opened for splitting; the message names it. */
export class ExportSourceError extends Error {
  constructor(fileName: string) {
    super(`${fileName} cannot be split. It may be damaged or protected against editing.`);
    this.name = 'ExportSourceError';
  }
}

function fileNameOf(job: Job, fileId: string): string {
  const file = job.pieces.flatMap((p) => p.files).find((f) => f.id === fileId);
  return file?.originalName ?? 'A file';
}

/**
 * Opens every file that has to be split, then returns the function that
 * builds the zip. Throws ExportSourceError before anything is built.
 *
 * PDFs are stored without compression: scans are already-compressed images
 * and do not shrink.
 */
export async function prepareExport(job: Job, readFile: ReadFile): Promise<() => Promise<Blob>> {
  const entries = planExport(job);
  const sources = new Map<string, PDFDocument>();
  for (const entry of entries) {
    if (entry.pages === 'all' || sources.has(entry.fileId)) continue;
    try {
      sources.set(entry.fileId, await loadForSplitting(await readFile(entry.fileId)));
    } catch {
      throw new ExportSourceError(fileNameOf(job, entry.fileId));
    }
  }

  return async () => {
    const chunks: Uint8Array[] = [];
    let failure: Error | null = null;
    const zip = new Zip((err, chunk) => {
      if (err) failure = err;
      else chunks.push(chunk);
    });
    for (const entry of entries) {
      const data =
        entry.pages === 'all'
          ? await readFile(entry.fileId)
          : await copyPagesFrom(sources.get(entry.fileId) as PDFDocument, entry.pages, entry.rotations);
      const file = new ZipPassThrough(entry.zipPath);
      zip.add(file);
      file.push(data, true);
    }
    zip.end();
    if (failure) throw failure;
    return new Blob(chunks as BlobPart[], { type: 'application/zip' });
  };
}

/** Builds the export zip of a job. */
export async function buildExportZip(job: Job, readFile: ReadFile): Promise<Blob> {
  const build = await prepareExport(job, readFile);
  return build();
}
