'use client';

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { EditError, type EditOp } from '@/lib/jobs/edit';
import type { JobService } from '@/lib/jobs/service';
import { JobSync, type Snapshot, type Transport } from './job-sync';

/** Loads and saves a job through this browser's job service; the statuses mirror the old HTTP API. */
export function localTransport(service: JobService, id: string): Transport {
  return {
    async load() {
      const job = await service.load(id);
      return job ? { status: 200, job } : { status: 404 };
    },
    async save(op) {
      try {
        return { status: 200, job: await service.edit(id, op) };
      } catch (cause) {
        if (cause instanceof EditError) return { status: 400, error: cause.message };
        if (!(await service.load(id))) return { status: 404 };
        throw cause;
      }
    },
  };
}

export type UseJob = Snapshot & {
  /** Applies an edit at once and saves it; resolves to an error message, or null. */
  edit(op: EditOp): Promise<string | null>;
};

/** Loads a job, follows it while its pages are read (in this tab or another), and saves edits. */
export function useJob(service: JobService, id: string): UseJob {
  const sync = useMemo(() => new JobSync(localTransport(service, id)), [service, id]);
  const { job, state } = useSyncExternalStore(sync.subscribe, sync.getSnapshot, sync.getSnapshot);

  useEffect(() => {
    void sync.load();
    return service.subscribe(id, () => void sync.load());
  }, [service, id, sync]);

  const edit = useMemo(() => sync.edit.bind(sync), [sync]);
  return { job, state, edit };
}
