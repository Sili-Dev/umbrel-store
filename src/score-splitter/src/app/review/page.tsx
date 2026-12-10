'use client';

import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect } from 'react';
import { toast } from 'sonner';
import { Brand } from '@/components/brand';
import { ReviewScreen } from '@/components/review-screen';
import { useJob } from '@/lib/client/use-job';
import { useJobService } from '@/lib/client/use-job-service';
import { safeName } from '@/lib/export-plan';
import { t } from '@/lib/i18n/en';
import type { EditOp } from '@/lib/jobs/edit';
import type { JobService } from '@/lib/jobs/service';

function Notice({ text }: { text: string }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="mx-auto w-full max-w-5xl px-4 py-3 sm:px-8">
        <Brand />
      </header>
      <main className="flex flex-1 flex-col items-center justify-center gap-5 px-4 text-center">
        <p className="max-w-md font-serif text-2xl text-balance">{text}</p>
        <Link
          href="/"
          className="inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground outline-none hover:bg-primary/85 focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t.review.back}
        </Link>
      </main>
    </div>
  );
}

function Spinner() {
  return (
    <div className="flex flex-1 items-center justify-center" role="status" aria-label={t.review.reading}>
      <Loader2 className="size-6 animate-spin text-brass" />
    </div>
  );
}

function Review({ service, id }: { service: JobService; id: string }) {
  const router = useRouter();
  const { job, state, edit } = useJob(service, id);

  useEffect(() => {
    if (job) document.title = `${job.name} · ${t.appName}`;
  }, [job]);

  const onEdit = useCallback(
    (op: EditOp) => {
      void edit(op).then((error) => {
        if (error) toast.error(error === 'error' ? t.review.editFailed : error);
      });
    },
    [edit],
  );

  const onDelete = useCallback(async () => {
    if (!window.confirm(t.review.deleteConfirm)) return;
    await service.delete(id).catch(() => undefined);
    router.push('/');
  }, [service, id, router]);

  const jobName = job?.name ?? t.appName;
  const onDownload = useCallback(async () => {
    try {
      const zip = await service.exportZip(id);
      const url = URL.createObjectURL(zip);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${safeName(jobName)}.zip`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (cause) {
      toast.error(cause instanceof Error && cause.message ? cause.message : t.review.downloadFailed);
    }
  }, [service, id, jobName]);

  const thumb = useCallback(
    (fileId: string, page: number, width: number) => service.thumb(id, fileId, page, width),
    [service, id],
  );

  if (state === 'gone') return <Notice text={t.review.gone} />;
  if (state === 'failed') return <Notice text={t.review.loadFailed} />;
  if (!job) return <Spinner />;
  return (
    <>
      {!service.isKept(id) && (
        <p role="status" className="bg-destructive/10 px-4 py-2 text-center text-sm text-destructive">
          {t.upload.notKept}
        </p>
      )}
      <ReviewScreen job={job} onEdit={onEdit} onDelete={() => void onDelete()} onDownload={() => void onDownload()} thumb={thumb} />
    </>
  );
}

function ReviewPage() {
  const id = useSearchParams().get('id') ?? '';
  const { service, failed } = useJobService();
  if (failed) return <Notice text={t.review.loadFailed} />;
  if (!id) return <Notice text={t.review.gone} />;
  if (!service) return <Spinner />;
  return <Review service={service} id={id} />;
}

export default function ReviewRoute() {
  return (
    <Suspense fallback={<Spinner />}>
      <ReviewPage />
    </Suspense>
  );
}
