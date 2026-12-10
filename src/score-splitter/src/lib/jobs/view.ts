import { exportProblems, type ExportProblems } from '@/lib/export-plan';
import { JOB_TTL_MS } from '@/lib/limits';
import type { Job, Piece, SourceFile } from '@/lib/types';

export type FileView = SourceFile;
export type PieceView = Piece;

/** A job as the screen shows it. */
export type JobView = Job & {
  problems: ExportProblems;
  /** When the job and its files are deleted. */
  expiresAt: string;
};

export function toJobView(job: Job): JobView {
  return {
    ...job,
    problems: exportProblems(job),
    expiresAt: new Date(Date.parse(job.createdAt) + JOB_TTL_MS).toISOString(),
  };
}
