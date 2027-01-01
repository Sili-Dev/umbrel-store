/** Drawings are lines on an 800 × 600 sheet, so they stay small and sharp on any screen. */
export const W = 800;
export const H = 600;
export const MAX_POINTS = 20_000;

export interface Stroke {
  /** Index into INKS. */
  c: number;
  /** Index into WIDTHS. */
  w: number;
  /** x, y, x, y, … */
  p: number[];
}

export const PAPER = '#fffdf6';
export const INKS = ['#1b1b22', '#8a8a94', '#8b5230', '#e5352b', '#ff8a1f', '#ffd02e', '#3aa845', '#1fb5a8', '#2f6bff', '#7a3fd1', '#ff6fae', '#ffc9a3', PAPER];
export const ERASER = INKS.length - 1;
export const WIDTHS = [4, 10, 22, 48];

const index = (v: unknown, n: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;

/** Phone input into valid lines, or null if it is no drawing at all. */
export function cleanStrokes(raw: unknown): Stroke[] | null {
  if (!Array.isArray(raw)) return null;
  const out: Stroke[] = [];
  let room = MAX_POINTS;
  for (const s of raw) {
    if (room <= 0) break;
    if (!s || !index(s.c, INKS.length) || !index(s.w, WIDTHS.length) || !Array.isArray(s.p)) continue;
    if (s.p.length < 2 || s.p.length % 2 || !s.p.every((n: unknown) => Number.isFinite(n))) continue;
    const p = s.p.slice(0, room * 2).map((n: number, i: number) => Math.round(Math.min(Math.max(n, 0), i % 2 ? H : W)));
    room -= p.length / 2;
    out.push({ c: s.c, w: s.w, p });
  }
  return out;
}

export function drawStroke(g: CanvasRenderingContext2D, s: Stroke, points = Infinity, widths = WIDTHS) {
  const n = Math.min(s.p.length, points * 2);
  if (n < 2) return;
  g.strokeStyle = g.fillStyle = INKS[s.c]!;
  g.lineWidth = widths[s.w]!;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  const at = (i: number) => s.p[i]!;
  if (n === 2) {
    g.arc(at(0), at(1), g.lineWidth / 2, 0, 7);
    g.fill();
    return;
  }
  g.moveTo(at(0), at(1));
  // Curves through the midpoints hide the corners between touch events.
  for (let i = 2; i < n - 2; i += 2) g.quadraticCurveTo(at(i), at(i + 1), (at(i) + at(i + 2)) / 2, (at(i + 1) + at(i + 3)) / 2);
  g.lineTo(at(n - 2), at(n - 1));
  g.stroke();
}

/** Draws the first `points` points of a picture; all of it by default. */
export function drawPicture(g: CanvasRenderingContext2D, strokes: Stroke[], points = Infinity) {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, W, H);
  let left = points;
  for (const s of strokes) {
    if (left <= 0) break;
    drawStroke(g, s, left);
    left -= s.p.length / 2;
  }
}
