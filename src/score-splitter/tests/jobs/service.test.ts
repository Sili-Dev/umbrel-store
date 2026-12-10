import { beforeAll, expect, it } from 'vitest';
import { memoryJobStore, QuotaError, type JobStore } from '@/lib/jobs/browser-store';
import { EditError } from '@/lib/jobs/edit';
import { createJobService, ExportBlockedError, type ServiceDeps } from '@/lib/jobs/service';
import { MAX_UNPACKED_BYTES } from '@/lib/limits';
import type { PageDetection } from '@/lib/types';
import { UploadTooLargeError } from '@/lib/zip/unpack';
import { unzipSync } from 'fflate';
import { makeScanPdf } from '../helpers/makeScan';
import { makeRawZip } from '../helpers/rawZip';

let scan2: Uint8Array;
let scan1: Uint8Array;
beforeAll(async () => {
  scan2 = await makeScanPdf([{ left: 'Solo Cornet' }, { left: 'Timpani' }]);
  scan1 = await makeScanPdf([{ left: 'Score' }]);
}, 60_000);

const D = (partName: string | null): PageDetection => ({ partName, confidence: 'high', rawText: '', key: null });

function deps(store: JobStore, over: Partial<ServiceDeps> = {}): ServiceDeps & { detections: number } {
  const d = {
    detections: 0,
    store,
    concurrency: 1,
    async detectFile() {
      d.detections++;
      return [D('Solo Cornet'), D('Timpani')];
    },
    ...over,
  };
  return d;
}

const concertZip = () =>
  new File(
    [
      makeRawZip([
        { name: 'Concert/Alladale/Alladale - Einzelstimmen.pdf', data: Buffer.from(scan2) },
        { name: 'Concert/Alladale/Alladale - Partitur.pdf', data: Buffer.from(scan1) },
        { name: 'Concert/Starlight/Starlight - Partitur.pdf', data: Buffer.from(scan1) },
      ]) as BlobPart,
    ],
    'Concert.zip',
  );

it('makes one piece per folder of a zip and reads it to ready', async () => {
  const service = createJobService(deps(memoryJobStore()));
  const id = await service.create([concertZip()]);
  await service.idle(id);
  const job = await service.load(id);
  expect(job?.status).toBe('ready');
  expect(job?.pieces.map((p) => p.name)).toEqual(['Alladale', 'Starlight']);
  expect(job?.expiresAt).toBeTruthy();
  expect((await service.recent()).map((j) => j.id)).toEqual([id]);
}, 60_000);

it('refuses files larger than the browser limit in total', async () => {
  const service = createJobService(deps(memoryJobStore()));
  const huge = new File(['x'], 'huge.pdf');
  Object.defineProperty(huge, 'size', { value: MAX_UNPACKED_BYTES + 1 });
  await expect(service.create([huge])).rejects.toBeInstanceOf(UploadTooLargeError);
});

it('marks a file whose detection throws as an error and finishes the rest', async () => {
  const service = createJobService(
    deps(memoryJobStore(), {
      async detectFile() {
        throw new Error('worker crashed');
      },
    }),
  );
  const id = await service.create([concertZip()]);
  await service.idle(id);
  const job = await service.load(id);
  const files = job?.pieces.flatMap((p) => p.files) ?? [];
  expect(job?.status).toBe('ready');
  expect(files.find((f) => f.originalName.includes('Einzelstimmen'))?.status).toBe('error');
  expect(files.filter((f) => f.status === 'done')).toHaveLength(2);
}, 60_000);

it('resumes a job left with a file half read', async () => {
  const store = memoryJobStore();
  const first = createJobService(deps(store, { detectFile: () => new Promise<never>(() => undefined) }));
  const id = await first.create([concertZip()]);
  // The tab closes while the combined file is being read.
  await store.update(id, (j) => ({ ...j }));
  const reopened = deps(store);
  const second = createJobService(reopened);
  await second.load(id);
  await second.idle(id);
  expect((await second.load(id))?.status).toBe('ready');
  expect(reopened.detections).toBe(1);
}, 60_000);

it('leaves a job alone while another tab holds its lock', async () => {
  const store = memoryJobStore();
  const never = () => new Promise<void>(() => undefined);
  const id = await createJobService(deps(store, { lock: never })).create([concertZip()]);
  const other = deps(store, { lock: never });
  const service = createJobService(other);
  await service.load(id);
  await new Promise((ok) => setTimeout(ok, 50));
  expect(other.detections).toBe(0);
  expect((await service.load(id))?.status).toBe('processing');
});

it('applies an edit and tells subscribers', async () => {
  const service = createJobService(deps(memoryJobStore()));
  const id = await service.create([concertZip()]);
  await service.idle(id);
  const piece = (await service.load(id))!.pieces[0];
  let told = 0;
  const stop = service.subscribe(id, () => told++);
  const view = await service.edit(id, { op: 'renamePiece', pieceId: piece.id, name: 'Alladale (new)' });
  stop();
  expect(view.pieces[0].name).toBe('Alladale (new)');
  expect(told).toBeGreaterThan(0);
  await expect(service.edit(id, { op: 'renamePiece', pieceId: 'nope', name: 'x' })).rejects.toBeInstanceOf(EditError);
}, 60_000);

it('builds the export zip, and refuses while parts need attention', async () => {
  const service = createJobService(deps(memoryJobStore()));
  const id = await service.create([concertZip()]);
  await expect(service.exportZip(id)).rejects.toBeInstanceOf(ExportBlockedError);
  await service.idle(id);
  const zip = unzipSync(new Uint8Array(await (await service.exportZip(id)).arrayBuffer()));
  expect(Object.keys(zip)).toContain('Concert/Alladale/Alladale - Solo Cornet.pdf');
}, 60_000);

it('renders a thumbnail as a local object URL', async () => {
  const service = createJobService(deps(memoryJobStore()));
  const id = await service.create([concertZip()]);
  await service.idle(id);
  const file = (await service.load(id))!.pieces[0].files[0];
  expect(await service.thumb(id, file.id, 0, 240)).toMatch(/^blob:/);
}, 60_000);

it('deletes a job and its files', async () => {
  const store = memoryJobStore();
  const service = createJobService(deps(store));
  const id = await service.create([concertZip()]);
  await service.idle(id);
  await service.delete(id);
  expect(await service.load(id)).toBeNull();
  expect(await service.recent()).toEqual([]);
}, 60_000);

it('keeps working in this tab when the browser has no room to store the files', async () => {
  const inner = memoryJobStore();
  const full: JobStore = { ...inner, persistent: true, putFile: () => Promise.reject(new QuotaError()) };
  const d = deps(full);
  const service = createJobService(d);
  expect(service.isKept('anything')).toBe(true);
  const id = await service.create([concertZip()]);
  await service.idle(id);
  const job = await service.load(id);
  expect(job?.status).toBe('ready');
  expect(service.isKept(id)).toBe(false);
  expect((await service.recent()).map((j) => j.id)).toEqual([id]);
  const piece = job!.pieces[0];
  await service.edit(id, { op: 'renamePiece', pieceId: piece.id, name: 'Alladale (new)' });
  const zip = unzipSync(new Uint8Array(await (await service.exportZip(id)).arrayBuffer()));
  expect(Object.keys(zip)).toContain('Concert/Alladale (new)/Alladale (new) - Solo Cornet.pdf');
}, 60_000);
