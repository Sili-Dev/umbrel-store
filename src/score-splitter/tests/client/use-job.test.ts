import { beforeAll, expect, it } from 'vitest';
import { localTransport } from '@/lib/client/use-job';
import { memoryJobStore } from '@/lib/jobs/browser-store';
import { createJobService, type JobService } from '@/lib/jobs/service';
import { makeScanPdf } from '../helpers/makeScan';

let service: JobService;
let id: string;

beforeAll(async () => {
  service = createJobService({
    store: memoryJobStore(),
    concurrency: 1,
    detectFile: async () => [{ partName: 'Solo Cornet', confidence: 'high', rawText: '', key: null }],
  });
  id = await service.create([new File([(await makeScanPdf([{}])) as BlobPart], 'Alladale - Einzelstimmen.pdf')]);
  await service.idle(id);
}, 60_000);

it('answers 404 for a job this browser does not have', async () => {
  expect(await localTransport(service, 'missing-job0').load()).toEqual({ status: 404 });
});

it('loads a job this browser has', async () => {
  const result = await localTransport(service, id).load();
  expect(result.status).toBe(200);
  expect(result.job?.name).toBe('Alladale');
});

it('saves an edit and returns the job as it now stands', async () => {
  const pieceId = (await service.load(id))!.pieces[0].id;
  const result = await localTransport(service, id).save({ op: 'renamePiece', pieceId, name: 'Renamed' });
  expect(result.status).toBe(200);
  expect(result.job?.pieces[0].name).toBe('Renamed');
});

it('refuses an edit that does not apply, with its message', async () => {
  const result = await localTransport(service, id).save({ op: 'renamePiece', pieceId: 'nope', name: 'x' });
  expect(result).toEqual({ status: 400, error: 'That piece is not part of this upload.' });
});
