import { nanoid } from 'nanoid';
import { classifyByName, classifyFile, partNameFromFileName, partNameFromText } from '@/lib/classify';
import { groupPages, reflag } from '@/lib/detect/group';
import { MAX_UNPACKED_BYTES } from '@/lib/limits';
import { openPdf } from '@/lib/pdf/render';
import { loadForSplitting } from '@/lib/pdf/split';
import type { Job, PageDetection, Part, Piece, SourceFile } from '@/lib/types';
import { piecesFromLoosePdfs, unpackZip, UploadTooLargeError, type UnpackedPiece } from '@/lib/zip/unpack';
import { JobNotFoundError, newJob, type JobStore } from './browser-store';

/** What processing needs: where jobs live, and the slow OCR-backed step, injectable so tests run in milliseconds. */
export type ProcessDeps = {
  store: JobStore;
  detectFile(
    data: Uint8Array,
    onPage?: (done: number, total: number) => void,
    concurrency?: number,
  ): Promise<PageDetection[]>;
  /** Throws if the PDF cannot be opened by the library that splits it. Defaults to really trying. */
  checkSplittable?(data: Uint8Array): Promise<unknown>;
  /** Number of OCR workers for one file. */
  concurrency: number;
};

/** How many pages of a digital PDF are read to see whether it holds more than one part. */
const TEXT_PAGES_CHECKED = 40;
const PROGRESS_INTERVAL_MS = 400;

export class NoPdfsError extends Error {
  constructor() {
    super('No PDF files were found in this upload.');
    this.name = 'NoPdfsError';
  }
}

/** The files dropped are not one zip or a set of PDFs. */
export class BadUploadError extends Error {
  constructor(message = 'Upload a zip file, or one or more PDFs.') {
    super(message);
    this.name = 'BadUploadError';
  }
}

export type IncomingFile = { name: string; data: Uint8Array };

function kind(data: Uint8Array): 'zip' | 'pdf' | 'other' {
  if (data[0] === 0x25 && data[1] === 0x50 && data[2] === 0x44 && data[3] === 0x46) return 'pdf'; // %PDF
  if (data[0] === 0x50 && data[1] === 0x4b) return 'zip'; // PK
  return 'other';
}

/**
 * Turns the files dropped on the page into a stored job ready to be read:
 * one zip, or any number of PDFs. Returns the job id. Nothing is kept if it fails.
 */
export async function ingestFiles(
  files: IncomingFile[],
  store: JobStore,
  maxBytes: number = MAX_UNPACKED_BYTES,
): Promise<string> {
  const kinds = files.map((f) => kind(f.data));
  const zips = kinds.filter((k) => k === 'zip').length;
  if (files.length === 0 || kinds.includes('other') || zips > 1 || (zips === 1 && files.length > 1)) {
    throw new BadUploadError();
  }

  let pieces: UnpackedPiece[];
  let name: string;
  let ignored: string[] = [];
  if (zips === 1) {
    let unpacked;
    try {
      unpacked = await unpackZip(files[0].data, files[0].name, maxBytes);
    } catch (cause) {
      if (cause instanceof UploadTooLargeError) throw cause;
      throw new BadUploadError('This zip file could not be opened. It may be damaged.');
    }
    ({ pieces, ignored } = unpacked);
    name = unpacked.rootName;
  } else {
    if (files.reduce((n, f) => n + f.data.length, 0) > maxBytes) throw new UploadTooLargeError();
    pieces = piecesFromLoosePdfs(files.map((f) => ({ originalName: f.name, data: f.data })));
    name = pieces[0]?.name ?? 'Upload';
  }
  if (pieces.length === 0) throw new NoPdfsError();

  const job: Job = { ...newJob(name), ignored, pieces: [] };
  const stored: { id: string; data: Uint8Array }[] = [];
  job.pieces = pieces.map(
    (piece): Piece => ({
      id: nanoid(8),
      name: piece.name,
      files: piece.files.map((file): SourceFile => {
        const id = nanoid(8);
        stored.push({ id, data: file.data });
        return { id, originalName: file.originalName, pageCount: 0, class: 'combined', parts: [], discarded: [], status: 'pending' };
      }),
    }),
  );
  try {
    await store.put(job);
    for (const file of stored) await store.putFile(job.id, file.id, file.data);
  } catch (cause) {
    await store.delete(job.id).catch(() => undefined);
    throw cause;
  }
  return job.id;
}

function patchFile(job: Job, fileId: string, patch: (file: SourceFile) => SourceFile): Job {
  return {
    ...job,
    pieces: job.pieces.map((piece) => ({
      ...piece,
      files: piece.files.map((file) => (file.id === fileId ? patch(file) : file)),
    })),
  };
}

function wholeFile(name: string, pageCount: number): Part[] {
  const pages = Array.from({ length: pageCount }, (_, i) => i);
  return reflag([{ id: nanoid(8), name, pages, confidence: 'high', flags: [] }]);
}

async function processFile(jobId: string, file: SourceFile, deps: ProcessDeps): Promise<void> {
  const { store } = deps;
  // A file that has been read before is here because the owner changed its kind; keep their choice.
  const chosenClass = file.pageCount > 0 ? file.class : null;
  await store.update(jobId, (job) => patchFile(job, file.id, (f) => ({ ...f, status: 'processing' })));
  const data = await store.getFile(file.id);

  let pageCount: number;
  let firstPageText: string;
  // Part names found in the text of the pages, for PDFs that are not scans.
  const namesInText = new Set<string>();
  try {
    const pdf = await openPdf(data);
    try {
      pageCount = pdf.pageCount;
      firstPageText = pageCount > 0 ? await pdf.pageText(0) : '';
      for (let page = 0; firstPageText.trim() && page < Math.min(pageCount, TEXT_PAGES_CHECKED); page++) {
        const name = partNameFromText(page === 0 ? firstPageText : await pdf.pageText(page));
        if (name) namesInText.add(name);
      }
    } finally {
      await pdf.close();
    }
    if (pageCount === 0) throw new Error('no pages');
  } catch (cause) {
    const locked = /password/i.test(String(cause));
    throw new Error(
      locked
        ? 'This PDF could not be read: it is password-protected.'
        : 'This PDF could not be read. It may be damaged or not a PDF at all.',
    );
  }

  // The viewer and the splitter are different libraries. A PDF protected against
  // editing opens in the first and not in the second; better to say so now than
  // to fail when the owner presses download.
  try {
    await (deps.checkSplittable ?? loadForSplitting)(data);
  } catch {
    throw new Error('This PDF could not be read for splitting. It may be protected against editing.');
  }

  let cls = chosenClass ?? classifyFile(file.originalName, firstPageText);
  // A file whose name says nothing and whose pages name different parts is a set of parts, not one part.
  if (!chosenClass && cls === 'single' && classifyByName(file.originalName) === null && namesInText.size > 1) {
    cls = 'combined';
  }
  let parts: Part[] = [];
  // Kept from an earlier reading unless this one reads the pages again.
  let rotations: SourceFile['rotations'] | 'keep' = 'keep';
  if (cls === 'single') {
    const name = partNameFromFileName(file.originalName) ?? partNameFromText(firstPageText) ?? 'Unbekannt 1';
    parts = wholeFile(name, pageCount);
  } else if (cls === 'combined') {
    let last = 0;
    const detections = await deps.detectFile(
      data,
      (done, total) => {
        const now = Date.now();
        if (now - last < PROGRESS_INTERVAL_MS && done < total) return;
        last = now;
        void store.update(jobId, (job) =>
          patchFile(job, file.id, (f) => (f.status === 'processing' ? { ...f, progress: { done, total } } : f)),
        ).catch(() => undefined);
      },
      deps.concurrency,
    );
    parts = groupPages(detections);
    const turns = detections.map((d) => d.rotation ?? 0);
    rotations = turns.some(Boolean) ? turns : undefined;
  }

  await store.update(jobId, (job) =>
    patchFile(job, file.id, (f) => {
      const { progress: _progress, error: _error, ...rest } = f;
      const done: SourceFile = { ...rest, class: cls, pageCount, parts, status: 'done' };
      if (rotations === 'keep') return done;
      const { rotations: _old, ...fresh } = done;
      return rotations ? { ...fresh, rotations } : fresh;
    }),
  );
}

function unfinished(job: Job): SourceFile[] {
  return job.pieces.flatMap((p) => p.files).filter((f) => f.status === 'pending' || f.status === 'processing');
}

/**
 * Reads every file of a job that has not been read yet, one after another.
 * A file that fails is marked and skipped; the job always ends up ready.
 */
export async function processJob(jobId: string, deps: ProcessDeps): Promise<void> {
  const { store } = deps;
  try {
    for (;;) {
      const job = await store.get(jobId);
      if (!job) return;
      const [next] = unfinished(job);
      if (!next) break;
      try {
        await processFile(jobId, next, deps);
      } catch (cause) {
        if (cause instanceof JobNotFoundError) throw cause;
        const message = cause instanceof Error ? cause.message : String(cause);
        const error = /could not be read/i.test(message) ? message : `This file could not be processed (${message}).`;
        await store.update(jobId, (j) =>
          patchFile(j, next.id, (f) => {
            const { progress: _progress, ...rest } = f;
            return { ...rest, status: 'error', error };
          }),
        );
      }
    }
    await store.update(jobId, (job) => (unfinished(job).length === 0 ? { ...job, status: 'ready' } : job));
  } catch (cause) {
    // The job was deleted while it was being read; nothing left to do.
    if (!(cause instanceof JobNotFoundError)) throw cause;
  }
}

/** True if the job still has files to read. */
export function hasUnfinished(job: Job): boolean {
  return unfinished(job).length > 0;
}
