// Where a page can go: turns a drop or a step into the edit that does it.
import type { EditOp } from '@/lib/jobs/edit';
import type { SourceFile } from '@/lib/types';

type Move = Extract<EditOp, { op: 'movePage' }>;

/** The file's pages in the order they are shown. */
export function pageOrder(file: SourceFile): number[] {
  if (file.class === 'score') return Array.from({ length: file.pageCount }, (_, i) => i);
  return file.parts.flatMap((p) => p.pages);
}

/** The edit that puts `page` right before or after `target`, or null when it is there already. */
export function moveBeside(file: SourceFile, page: number, target: number, side: 'before' | 'after'): Move | null {
  const to = file.parts.find((p) => p.pages.includes(target));
  if (!to || page === target) return null;
  const at = to.pages.indexOf(target);
  const before = side === 'before' ? target : (to.pages[at + 1] ?? null);
  const from = to.pages.indexOf(page);
  if (before === page || (from !== -1 && (to.pages[from + 1] ?? null) === before)) return null;
  return { op: 'movePage', fileId: file.id, page, toPartId: to.id, before };
}

/**
 * The edit that moves `page` one place earlier or later. At the edge of its part
 * the page crosses into the neighbouring one. Null at either end of the file.
 */
export function moveByStep(file: SourceFile, page: number, delta: -1 | 1): Move | null {
  const index = file.parts.findIndex((p) => p.pages.includes(page));
  if (index === -1) return null;
  const { pages } = file.parts[index];
  const beside = pages[pages.indexOf(page) + delta];
  if (beside !== undefined) return moveBeside(file, page, beside, delta === 1 ? 'after' : 'before');
  const next = file.parts[index + delta];
  if (!next) return null;
  return delta === 1
    ? moveBeside(file, page, next.pages[0], 'before')
    : moveBeside(file, page, next.pages[next.pages.length - 1], 'after');
}
