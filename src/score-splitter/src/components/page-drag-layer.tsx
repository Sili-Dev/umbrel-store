'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { EditOp } from '@/lib/jobs/edit';
import type { JobView } from '@/lib/jobs/view';
import { moveBeside } from '@/lib/page-order';

/** Spread onto the element that shows a page, so that it can be picked up and dropped beside. */
export function dragPageProps(fileId: string, page: number) {
  return { 'data-drag-file': fileId, 'data-drag-page': page };
}

/** How far the mouse moves before a press becomes a drag. */
const MOUSE_SLOP = 6;
/** How long a finger rests on a page to pick it up; moving further than the slop first is a scroll. */
const HOLD_MS = 350;
const TOUCH_SLOP = 10;
/** A drop further than this from every page is no drop. */
const REACH = 70;
/** Within this distance of the window's edge the page scrolls along. */
const EDGE = 70;
const HEADER = 120;

type Shown = {
  x: number;
  y: number;
  src: string | null;
  line: { left: number; top: number; height: number } | null;
};

type Drag = {
  el: HTMLElement;
  fileId: string;
  page: number;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  hold?: ReturnType<typeof setTimeout>;
  frame?: number;
  op: EditOp | null;
};

/** The page of the file nearest to the point, and the side of it the point is on. */
function placeAt(fileId: string, x: number, y: number) {
  let best: { rect: DOMRect; page: number; distance: number } | null = null;
  for (const el of document.querySelectorAll<HTMLElement>(`[data-drag-file="${CSS.escape(fileId)}"]`)) {
    const rect = el.getBoundingClientRect();
    const dx = Math.max(rect.left - x, 0, x - rect.right);
    const dy = Math.max(rect.top - y, 0, y - rect.bottom);
    const distance = Math.hypot(dx, dy);
    if (distance <= REACH && (!best || distance < best.distance)) best = { rect, page: Number(el.dataset.dragPage), distance };
  }
  if (!best) return null;
  const side = x < best.rect.left + best.rect.width / 2 ? ('before' as const) : ('after' as const);
  return { ...best, side };
}

/**
 * Lets the pages inside it be dragged to another place in their file: with the
 * mouse at once, by touch after a short hold so that a swipe still scrolls.
 * Only this layer re-renders while dragging, not the pages.
 */
export function PageDragLayer({ job, onEdit, children }: { job: JobView; onEdit(op: EditOp): void; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef({ job, onEdit });
  useEffect(() => {
    latest.current = { job, onEdit };
  });
  const [shown, setShown] = useState<Shown | null>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let drag: Drag | null = null;
    let swallowClick = false;

    const update = () => {
      if (!drag) return;
      const place = placeAt(drag.fileId, drag.x, drag.y);
      const file = latest.current.job.pieces.flatMap((p) => p.files).find((f) => f.id === drag?.fileId);
      drag.op = place && file ? moveBeside(file, drag.page, place.page, place.side) : null;
      setShown({
        x: drag.x,
        y: drag.y,
        src: drag.el.querySelector('img')?.src ?? null,
        line:
          drag.op && place
            ? {
                left: place.side === 'before' ? place.rect.left - 6 : place.rect.right + 3,
                top: place.rect.top,
                height: place.rect.height,
              }
            : null,
      });
    };

    const scrollAlong = () => {
      if (!drag) return;
      const push = (at: number, low: number, high: number) => (at < low ? at - low : at > high ? at - high : 0) / 5;
      const dx = push(drag.x, EDGE / 2, window.innerWidth - EDGE / 2);
      const dy = push(drag.y, HEADER + EDGE, window.innerHeight - EDGE);
      if (dx || dy) {
        window.scrollBy(dx, dy);
        update();
      }
      drag.frame = requestAnimationFrame(scrollAlong);
    };

    const begin = () => {
      if (!drag) return;
      drag.active = true;
      drag.el.dataset.dragging = '';
      document.documentElement.dataset.draggingPage = '';
      drag.frame = requestAnimationFrame(scrollAlong);
      update();
    };

    const end = () => {
      if (!drag) return;
      clearTimeout(drag.hold);
      if (drag.frame) cancelAnimationFrame(drag.frame);
      delete drag.el.dataset.dragging;
      delete document.documentElement.dataset.draggingPage;
      drag = null;
      setShown(null);
    };

    const onDown = (e: PointerEvent) => {
      swallowClick = false;
      if (drag) return end(); // a second finger: not a drag
      if (e.button !== 0) return;
      const page = (e.target as Element).closest<HTMLElement>('[data-drag-page]');
      if (!page) return;
      drag = {
        el: page,
        fileId: page.dataset.dragFile ?? '',
        page: Number(page.dataset.dragPage),
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        x: e.clientX,
        y: e.clientY,
        active: false,
        op: null,
      };
      if (e.pointerType !== 'mouse') drag.hold = setTimeout(begin, HOLD_MS);
    };

    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      drag.x = e.clientX;
      drag.y = e.clientY;
      if (drag.active) return update();
      const moved = Math.hypot(drag.x - drag.startX, drag.y - drag.startY);
      if (e.pointerType === 'mouse') {
        if (moved > MOUSE_SLOP) begin();
      } else if (moved > TOUCH_SLOP) end();
    };

    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      const { active, op } = drag;
      end();
      if (!active) return;
      swallowClick = true;
      if (op) latest.current.onEdit(op);
    };

    const onCancel = (e: PointerEvent) => {
      if (e.pointerId === drag?.pointerId) end();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !drag?.active) return;
      end();
      swallowClick = true;
    };
    // Letting go of a page is also a click on it, which would open it.
    const onClick = (e: MouseEvent) => {
      // Keyboard clicks have no detail and never end a drag.
      if (!swallowClick || e.detail === 0) return;
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    };
    // Must be there before the touch starts, or the browser scrolls regardless.
    const onTouchMove = (e: TouchEvent) => {
      if (drag?.active && e.cancelable) e.preventDefault();
    };
    // Holding a finger on a picture opens a menu on Android.
    const onContextMenu = (e: MouseEvent) => {
      if (drag?.hold !== undefined) e.preventDefault();
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('click', onClick, true);
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', end);
    return () => {
      end();
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('click', onClick, true);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', end);
    };
  }, []);

  return (
    <div ref={root} className="contents">
      {children}
      {shown?.line && (
        <div
          data-testid="drop-line"
          className="pointer-events-none fixed z-40 w-[3px] rounded-full bg-brass"
          style={shown.line}
        />
      )}
      {shown && (
        <div
          className="pointer-events-none fixed z-40 h-[125px] w-[88px] -translate-x-1/2 -translate-y-1/2 rotate-2 overflow-hidden rounded-[3px] bg-paper opacity-90 shadow-2xl ring-1 ring-black/10"
          style={{ left: shown.x, top: shown.y }}
        >
          {shown.src && (
            // eslint-disable-next-line @next/next/no-img-element -- rendered in this browser, an object URL
            <img src={shown.src} alt="" className="size-full object-cover object-top" />
          )}
        </div>
      )}
    </div>
  );
}
