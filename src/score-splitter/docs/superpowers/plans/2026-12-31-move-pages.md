# Moving pages Implementation Plan

**Goal:** Let the owner reorder pages within and across the parts of one PDF.

**Spec:** `docs/superpowers/specs/2026-12-31-move-pages-design.md`

**Constraints:** no new dependency; `edit.ts`, `export-plan.ts` and `page-order.ts` stay free of DOM and Node; every page stays in exactly one part.

## Review Focus
1. Cutting at a page that was moved must not reuse a part id (Task 1).
2. Moving the only page of a part removes that part, not the page (Task 1).
3. A reordered single-part file must not be exported as the untouched original (Task 1).
4. A click still opens a page; the end of a drag does not (Task 2).
5. A swipe on touch still scrolls (Task 2).

- [x] **Task 1: model.** `EditOp` `{ op: 'movePage'; fileId; page; toPartId; before: number | null }` in `src/lib/jobs/edit.ts`; `src/lib/page-order.ts` with `pageOrder(file)`, `moveBeside(file, page, target, side)` and `moveByStep(file, page, delta)`, the last two returning an `EditOp` or null when nothing would change; single-part export follows the part's order. Tests in `tests/jobs/edit.test.ts`, `tests/page-order.test.ts`, `tests/export.test.ts`.
- [x] **Task 2: screen.** `src/components/page-drag-layer.tsx` (mouse, touch, drop line, edge scrolling), move buttons in `page-lightbox.tsx`. Tests in `e2e/move.spec.ts`.
- [x] **Task 3: release.** README, app version 0.3.0 and release notes.
