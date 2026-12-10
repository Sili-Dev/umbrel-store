import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  JobNotFoundError,
  memoryJobStore,
  newJob,
  openJobStore,
  QuotaError,
  type JobStore,
} from '@/lib/jobs/browser-store';
import { JOB_TTL_MS } from '@/lib/limits';

const HOUR = 3600_000;
const bytes = (text: string) => new TextEncoder().encode(text);

beforeEach(() => {
  // A fresh, empty database for every test.
  globalThis.indexedDB = new IDBFactory();
});
afterEach(() => vi.restoreAllMocks());

describe.each([
  ['IndexedDB', () => openJobStore()],
  ['memory', async () => memoryJobStore()],
])('%s store', (_label, open: () => Promise<JobStore>) => {
  it('round-trips a job and lists jobs newest first', async () => {
    const store = await open();
    const older = { ...newJob('Older'), createdAt: new Date(Date.now() - HOUR).toISOString() };
    const newer = newJob('Newer');
    await store.put(older);
    await store.put(newer);
    expect(await store.get(newer.id)).toEqual(newer);
    expect((await store.list()).map((j) => j.name)).toEqual(['Newer', 'Older']);
    expect((await store.list())[0]).toEqual({
      id: newer.id,
      name: 'Newer',
      createdAt: newer.createdAt,
      pieces: 0,
      status: 'processing',
    });
  });

  it('returns null for a job it does not have', async () => {
    expect(await (await open()).get('nope')).toBeNull();
  });

  it('runs updates one at a time', async () => {
    const store = await open();
    const job = newJob('Busy');
    await store.put(job);
    await Promise.all(
      Array.from({ length: 20 }, (_, i) => store.update(job.id, (j) => ({ ...j, ignored: [...j.ignored, `f${i}`] }))),
    );
    expect((await store.get(job.id))?.ignored).toHaveLength(20);
  });

  it('refuses to update a job it does not have', async () => {
    await expect((await open()).update('nope', (j) => j)).rejects.toBeInstanceOf(JobNotFoundError);
  });

  it('keeps files and deletes them with their job', async () => {
    const store = await open();
    const job = newJob('Files');
    await store.put(job);
    await store.putFile(job.id, 'f1', bytes('pdf one'));
    expect(new TextDecoder().decode(await store.getFile('f1'))).toBe('pdf one');
    await store.delete(job.id);
    expect(await store.get(job.id)).toBeNull();
    await expect(store.getFile('f1')).rejects.toBeInstanceOf(JobNotFoundError);
  });

  it('sweeps jobs older than the time they are kept, with their files', async () => {
    const store = await open();
    const old = { ...newJob('Old'), createdAt: new Date(Date.now() - JOB_TTL_MS - HOUR).toISOString() };
    const fresh = { ...newJob('Fresh'), createdAt: new Date(Date.now() - HOUR).toISOString() };
    await store.put(old);
    await store.put(fresh);
    await store.putFile(old.id, 'old-file', bytes('x'));
    expect(await store.sweep()).toBe(1);
    expect((await store.list()).map((j) => j.name)).toEqual(['Fresh']);
    await expect(store.getFile('old-file')).rejects.toBeInstanceOf(JobNotFoundError);
  });
});

it('makes a job with a 12-character id', () => {
  const job = newJob('Concert');
  expect(job.id).toMatch(/^[A-Za-z0-9_-]{12}$/);
  expect(job).toMatchObject({ name: 'Concert', status: 'processing', pieces: [], ignored: [] });
});

it('says whether it keeps work between visits', async () => {
  expect((await openJobStore()).persistent).toBe(true);
  expect(memoryJobStore().persistent).toBe(false);
});

it('falls back to memory when the browser has no IndexedDB', async () => {
  vi.stubGlobal('indexedDB', undefined);
  const store = await openJobStore();
  expect(store.persistent).toBe(false);
  await store.put(newJob('Still works'));
  expect(await store.list()).toHaveLength(1);
  vi.unstubAllGlobals();
});

it('turns a full disk into a QuotaError', async () => {
  const store = await openJobStore();
  const job = newJob('Big');
  await store.put(job);
  const realPut = IDBObjectStore.prototype.put;
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args) {
    if (this.name === 'files') throw new DOMException('full', 'QuotaExceededError');
    return realPut.apply(this, args as Parameters<typeof realPut>);
  });
  const failure = await store.putFile(job.id, 'f', bytes('x')).catch((e: unknown) => e);
  expect(failure).toBeInstanceOf(QuotaError);
  expect((failure as Error).message).toBe('This browser has no room left to keep the files.');
});

it('keeps both changes when two tabs update the same job at once', async () => {
  // Two tabs: two stores on one database, each with its own queue.
  const tabA = await openJobStore();
  const tabB = await openJobStore();
  const job = newJob('Concert');
  await tabA.put(job);
  await Promise.all([
    tabA.update(job.id, (j) => ({ ...j, ignored: [...j.ignored, 'a.txt'] })),
    tabB.update(job.id, (j) => ({ ...j, name: 'Renamed' })),
  ]);
  const saved = await tabA.get(job.id);
  expect(saved?.name).toBe('Renamed');
  expect(saved?.ignored).toEqual(['a.txt']);
});
