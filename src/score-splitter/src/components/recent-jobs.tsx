'use client';

import { Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { t } from '@/lib/i18n/en';
import type { JobSummary } from '@/lib/jobs/browser-store';
import type { JobService } from '@/lib/jobs/service';

function ago(iso: string): string {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  return minutes >= 60 ? rtf.format(-Math.round(minutes / 60), 'hour') : rtf.format(-Math.max(0, minutes), 'minute');
}

/** The jobs kept in this browser, to reopen after the tab was closed. Hidden when there are none. */
export function RecentJobs({ service }: { service: JobService | null }) {
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const refresh = useCallback(() => {
    if (service) void service.recent().then(setJobs, () => undefined);
  }, [service]);
  useEffect(refresh, [refresh]);

  const remove = useCallback(
    async (job: JobSummary) => {
      if (!service || !window.confirm(t.recent.deleteConfirm(job.name))) return;
      await service.delete(job.id);
      refresh();
    },
    [service, refresh],
  );

  if (jobs.length === 0) return null;
  return (
    <section aria-labelledby="recent-heading" className="flex flex-col gap-3" data-testid="recent-jobs">
      <h2 id="recent-heading" className="font-serif text-xl">
        {t.recent.heading}
      </h2>
      <ul className="divide-y rounded-2xl border bg-card">
        {jobs.map((job) => (
          <li key={job.id} className="flex items-center gap-3 px-4 py-3">
            <Link
              href={`/review?id=${encodeURIComponent(job.id)}`}
              className="min-w-0 flex-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="block truncate font-medium">{job.name}</span>
              <span className="text-sm text-muted-foreground">
                {t.review.pieces(job.pieces)} · {t.recent.added(ago(job.createdAt))}
              </span>
            </Link>
            <Link
              href={`/review?id=${encodeURIComponent(job.id)}`}
              className="inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t.recent.open}
            </Link>
            <button
              type="button"
              onClick={() => void remove(job)}
              title={t.recent.delete}
              aria-label={`${t.recent.delete} ${job.name}`}
              className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
