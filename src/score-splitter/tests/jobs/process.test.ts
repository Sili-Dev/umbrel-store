import { beforeAll, expect, it } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { memoryJobStore, type JobStore } from '@/lib/jobs/browser-store';
import { BadUploadError, ingestFiles, NoPdfsError, processJob, type ProcessDeps } from '@/lib/jobs/process';
import type { Job, PageDetection, SourceFile } from '@/lib/types';
import { UploadTooLargeError } from '@/lib/zip/unpack';
import { makeScanPdf } from '../helpers/makeScan';
import { makeRawZip, type RawEntry } from '../helpers/rawZip';

let scan4: Uint8Array;
let scan1: Uint8Array;

beforeAll(async () => {
  scan4 = await makeScanPdf([{}, {}, {}, {}]);
  scan1 = await makeScanPdf([{}]);
}, 60_000);

const D = (partName: string | null): PageDetection => ({ partName, confidence: 'high', rawText: '', key: null });

/** Detection without OCR: every page of a combined file gets the next name from the list. */
function fakeDeps(store: JobStore, names: (string | null)[], calls: Uint8Array[] = []): ProcessDeps {
  return {
    store,
    concurrency: 1,
    async detectFile(data, onPage) {
      calls.push(data);
      names.forEach((_, i) => onPage?.(i + 1, names.length));
      return names.map(D);
    },
  };
}

const zipFile = (name: string, entries: RawEntry[]) => ({ name, data: new Uint8Array(makeRawZip(entries)) });
const buf = (data: Uint8Array) => Buffer.from(data);

async function jobOf(store: JobStore, id: string): Promise<Job> {
  return (await store.get(id)) as Job;
}
const files = (job: Job) => job.pieces.flatMap((p) => p.files);
const byName = (job: Job, name: string) => files(job).find((f) => f.originalName === name) as SourceFile;

it('processes a zip into a ready job', async () => {
  const store = memoryJobStore();
  const id = await ingestFiles(
    [
      zipFile('Concert.zip', [
        { name: 'Concert/Alladale/Alladale - Partitur.pdf', data: buf(scan1) },
        { name: 'Concert/Alladale/Alladale - Einzelstimmen.pdf', data: buf(scan4) },
        { name: 'Concert/Alladale/Alladale - Solo Cornet.pdf', data: buf(scan1) },
        { name: 'Concert/notes.txt', data: 'x' },
      ]),
    ],
    store,
  );

  const ingested = await jobOf(store, id);
  expect(ingested).toMatchObject({ name: 'Concert', status: 'processing', ignored: ['Concert/notes.txt'] });
  expect(files(ingested).every((f) => f.status === 'pending')).toBe(true);
  expect(await store.getFile(byName(ingested, 'Alladale - Partitur.pdf').id)).toEqual(scan1);

  await processJob(id, fakeDeps(store, ['Soprano Cornet', 'Solo Cornet', null, 'Timpani']));
  const done = await jobOf(store, id);

  expect(done.status).toBe('ready');
  expect(done.pieces.map((p) => p.name)).toEqual(['Alladale']);
  expect(byName(done, 'Alladale - Partitur.pdf')).toMatchObject({ class: 'score', status: 'done', pageCount: 1, parts: [] });
  expect(byName(done, 'Alladale - Solo Cornet.pdf')).toMatchObject({ class: 'single', status: 'done' });
  expect(byName(done, 'Alladale - Solo Cornet.pdf').parts.map((p) => [p.name, p.pages])).toEqual([['Solo Cornet', [0]]]);
  const combined = byName(done, 'Alladale - Einzelstimmen.pdf');
  expect(combined).toMatchObject({ class: 'combined', status: 'done', pageCount: 4 });
  expect(combined.parts.map((p) => [p.name, p.pages])).toEqual([
    ['Soprano Cornet', [0]],
    ['Solo Cornet', [1, 2]],
    ['Timpani', [3]],
  ]);
  expect(combined.progress).toBeUndefined();
  expect(combined.rotations).toBeUndefined();
}, 60_000);

it('ingests loose PDFs as one piece', async () => {
  const store = memoryJobStore();
  const id = await ingestFiles(
    [
      { name: 'Alladale - Einzelstimmen.pdf', data: scan4 },
      { name: 'Alladale - Partitur.pdf', data: scan1 },
    ],
    store,
  );
  const ingested = await jobOf(store, id);
  expect(ingested.name).toBe('Alladale');
  expect(ingested.pieces.map((p) => [p.name, p.files.length])).toEqual([['Alladale', 2]]);
});

it('accepts one zip or PDFs, nothing else, and keeps nothing it refuses', async () => {
  const store = memoryJobStore();
  const zip = zipFile('a.zip', [{ name: 'A/a.pdf', data: buf(scan1) }]);
  const text = { name: 'notes.txt', data: new TextEncoder().encode('hello') };
  for (const upload of [[], [text], [zip, zip], [zip, { name: 'a.pdf', data: scan1 }]]) {
    await expect(ingestFiles(upload, store)).rejects.toThrow(BadUploadError);
  }
  await expect(ingestFiles([text], store)).rejects.toThrow('Upload a zip file, or one or more PDFs.');
  expect(await store.list()).toEqual([]);
});

it('rejects a zip over the size limit and one with no PDFs', async () => {
  const store = memoryJobStore();
  const big = zipFile('big.zip', [{ name: 'P/a.pdf', data: Buffer.alloc(3000) }]);
  await expect(ingestFiles([big], store, 1000)).rejects.toBeInstanceOf(UploadTooLargeError);
  const none = zipFile('none.zip', [{ name: 'readme.txt', data: 'x' }]);
  await expect(ingestFiles([none], store)).rejects.toBeInstanceOf(NoPdfsError);
  expect(await store.list()).toEqual([]);
});

it('says a zip it cannot open may be damaged', async () => {
  const broken = { name: 'broken.zip', data: new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]) };
  await expect(ingestFiles([broken], memoryJobStore())).rejects.toThrow(
    'This zip file could not be opened. It may be damaged.',
  );
});

it('marks a PDF that cannot be read as an error and finishes the rest', async () => {
  const store = memoryJobStore();
  const id = await ingestFiles(
    [
      zipFile('bad.zip', [
        { name: 'P/broken - parts.pdf', data: 'this is not a pdf' },
        { name: 'P/empty - parts.pdf', data: '' },
        { name: 'P/P - Partitur.pdf', data: buf(scan1) },
      ]),
    ],
    store,
  );
  await processJob(id, fakeDeps(store, ['Solo Cornet']));

  const done = await jobOf(store, id);
  expect(done.status).toBe('ready');
  for (const name of ['broken - parts.pdf', 'empty - parts.pdf']) {
    expect(byName(done, name).status).toBe('error');
    expect(byName(done, name).error).toMatch(/could not be read/i);
  }
  expect(byName(done, 'P - Partitur.pdf').status).toBe('done');
}, 60_000);

it('marks a file as an error when detection fails, and carries on', async () => {
  const store = memoryJobStore();
  const id = await ingestFiles(
    [
      zipFile('fail.zip', [
        { name: 'P/a - parts.pdf', data: buf(scan4) },
        { name: 'P/P - score.pdf', data: buf(scan1) },
      ]),
    ],
    store,
  );
  await processJob(id, {
    ...fakeDeps(store, []),
    async detectFile() {
      throw new Error('OCR engine crashed');
    },
  });
  const done = await jobOf(store, id);
  expect(done.status).toBe('ready');
  expect(byName(done, 'a - parts.pdf')).toMatchObject({ status: 'error' });
  expect(byName(done, 'P - score.pdf').status).toBe('done');
}, 60_000);

it('reads only the files that are not finished yet', async () => {
  const store = memoryJobStore();
  const id = await ingestFiles(
    [
      zipFile('resume.zip', [
        { name: 'P/a - parts.pdf', data: buf(scan4) },
        { name: 'P/b - parts.pdf', data: buf(scan4) },
        { name: 'P/c - parts.pdf', data: buf(scan4) },
      ]),
    ],
    store,
  );
  // As a closed tab leaves it: one file finished, one mid-way, one not started.
  await store.update(id, (j) => {
    const [a, b] = j.pieces[0].files;
    Object.assign(a, { status: 'done', class: 'combined', pageCount: 4 });
    a.parts = [{ id: 'kept', name: 'Kept', pages: [0, 1, 2, 3], confidence: 'high', flags: [] }];
    Object.assign(b, { status: 'processing', progress: { done: 2, total: 4 } });
    return j;
  });

  const calls: Uint8Array[] = [];
  await processJob(id, fakeDeps(store, ['Solo Cornet', null, null, null], calls));

  const done = await jobOf(store, id);
  expect(calls).toHaveLength(2);
  expect(done.status).toBe('ready');
  expect(byName(done, 'a - parts.pdf').parts[0].name).toBe('Kept');
  expect(byName(done, 'b - parts.pdf')).toMatchObject({ status: 'done' });
  expect(byName(done, 'c - parts.pdf').parts.map((p) => p.name)).toEqual(['Solo Cornet']);
}, 60_000);

it('keeps the class the owner chose when a file is queued again', async () => {
  const store = memoryJobStore();
  const id = await ingestFiles([zipFile('reclass.zip', [{ name: 'P/P - Partitur.pdf', data: buf(scan4) }])], store);
  await processJob(id, fakeDeps(store, []));
  expect(byName(await jobOf(store, id), 'P - Partitur.pdf').class).toBe('score');

  await store.update(id, (j) => {
    Object.assign(j.pieces[0].files[0], { class: 'combined', status: 'pending', parts: [] });
    return { ...j, status: 'processing' };
  });
  await processJob(id, fakeDeps(store, ['Solo Cornet', null, 'Timpani', null]));
  const file = byName(await jobOf(store, id), 'P - Partitur.pdf');
  expect(file).toMatchObject({ class: 'combined', status: 'done' });
  expect(file.parts.map((p) => p.name)).toEqual(['Solo Cornet', 'Timpani']);
}, 60_000);

it('marks a file the splitter cannot open as an error instead of failing later at download', async () => {
  const store = memoryJobStore();
  const id = await ingestFiles(
    [
      zipFile('locked.zip', [
        { name: 'P/P - parts.pdf', data: buf(scan4) },
        { name: 'P/P - score.pdf', data: buf(scan1) },
      ]),
    ],
    store,
  );
  await processJob(id, {
    ...fakeDeps(store, ['Solo Cornet', null, null, null]),
    async checkSplittable(data) {
      if (data.length === scan4.length) throw new Error('Input document is encrypted');
    },
  });
  const done = await jobOf(store, id);
  expect(byName(done, 'P - parts.pdf')).toMatchObject({ status: 'error' });
  expect(byName(done, 'P - parts.pdf').error).toMatch(/protected/i);
  expect(byName(done, 'P - score.pdf').status).toBe('done');
}, 60_000);

async function textPdf(labels: string[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.TimesRoman);
  for (const label of labels) {
    const page = doc.addPage([595, 842]);
    page.drawText('A Piece', { x: 250, y: 800, size: 20, font });
    page.drawText(label, { x: 40, y: 770, size: 12, font });
  }
  return doc.save();
}

it('reads a digital PDF with a different part on each page as a set of parts, whatever its name', async () => {
  const store = memoryJobStore();
  const data = buf(await textPdf(['Soprano Cornet', 'Solo Cornet', 'Timpani']));
  const id = await ingestFiles([zipFile('digital.zip', [{ name: 'P/scan0001.pdf', data }])], store);
  const calls: Uint8Array[] = [];
  await processJob(id, fakeDeps(store, ['Soprano Cornet', 'Solo Cornet', 'Timpani'], calls));

  const file = byName(await jobOf(store, id), 'scan0001.pdf');
  expect(file.class).toBe('combined');
  expect(file.parts.map((p) => p.name)).toEqual(['Soprano Cornet', 'Solo Cornet', 'Timpani']);
  expect(calls).toHaveLength(1);
}, 60_000);

it('still reads a digital PDF that names one part throughout as that single part', async () => {
  const store = memoryJobStore();
  const data = buf(await textPdf(['Solo Cornet', 'Solo Cornet']));
  const id = await ingestFiles([zipFile('one.zip', [{ name: 'P/scan0002.pdf', data }])], store);
  await processJob(id, fakeDeps(store, []));
  const file = byName(await jobOf(store, id), 'scan0002.pdf');
  expect(file).toMatchObject({ class: 'single', pageCount: 2 });
  expect(file.parts.map((p) => p.name)).toEqual(['Solo Cornet']);
}, 60_000);

it('keeps the rotation of every page of a combined file when one is turned', async () => {
  const store = memoryJobStore();
  const id = await ingestFiles([zipFile('T.zip', [{ name: 'T/T - Einzelstimmen.pdf', data: buf(scan4) }])], store);
  const rotations = [0, 180, 180, 0] as const;
  await processJob(id, {
    ...fakeDeps(store, []),
    async detectFile() {
      return ['Solo Cornet', 'Timpani', null, 'Tuba'].map((name, i) => ({ ...D(name), rotation: rotations[i] }));
    },
  });
  expect(byName(await jobOf(store, id), 'T - Einzelstimmen.pdf').rotations).toEqual(rotations);
}, 60_000);
