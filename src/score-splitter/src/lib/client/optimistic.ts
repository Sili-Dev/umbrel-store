import { exportProblems } from '@/lib/export-plan';
import { applyEdit, type EditOp } from '@/lib/jobs/edit';
import type { JobView } from '@/lib/jobs/view';
import type { Job } from '@/lib/types';

/**
 * Applies an edit to what is on screen, so the screen changes at once. The
 * saved job replaces it a moment later. Throws EditError if the edit is not possible.
 */
export function applyEditToView(view: JobView, op: EditOp): JobView {
  const { problems: _problems, expiresAt, ...job } = view;
  const next: Job = applyEdit(job, op);
  return { ...next, problems: exportProblems(next), expiresAt };
}
