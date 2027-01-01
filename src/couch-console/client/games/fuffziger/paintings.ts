import { cleanStrokes, drawStroke, H, INKS, W, type Stroke } from '../draw/strokes.ts';

// What hangs in the museum, and how close a copy comes. No DOM except for a canvas to draw on.

/** Thicker than in Stille Kritzelpost: a thief is in a hurry. */
export const BRUSHES = [10, 26, 60, 130];
export interface Sheet {
  /** The colour of the whole sheet, index into INKS. */
  bg: number;
  strokes: Stroke[];
}
export const blank = (): Sheet => ({ bg: 12, strokes: [] });
export function cleanSheet(raw: unknown): Sheet | null {
  const r = raw as { bg?: unknown; strokes?: unknown } | null;
  if (!r || typeof r !== 'object' || !Number.isInteger(r.bg) || !INKS[r.bg as number]) return null;
  const strokes = cleanStrokes(r.strokes);
  return strokes && { bg: r.bg as number, strokes };
}

/** All shapes are on a sheet of 800 × 600. */
type Shape =
  | { c: number; o: [x: number, y: number, rx: number, ry: number] }
  | { c: number; p: number[] }
  | { c: number; l: number[]; w: number };
export interface Motif { name: string; by: string; bg: number; shapes: Shape[] }

// Colours: 0 black, 1 grey, 2 brown, 3 red, 4 orange, 5 yellow, 6 green, 7 turquoise, 8 blue, 9 purple, 10 pink, 11 skin, 12 white
const eyes = (x: number, y: number, gap: number, r: number): Shape[] => [-gap, gap].flatMap((d): Shape[] => [{ c: 12, o: [x + d, y, r, r] }, { c: 0, o: [x + d, y, r * 0.5, r * 0.5] }]);
export const MOTIFS: Motif[] = [
  { name: 'Mona Lasagne', by: 'Leonardo da Linguine', bg: 6, shapes: [
    { c: 7, p: [0, 0, 800, 0, 800, 210, 0, 250] },
    { c: 0, o: [400, 210, 135, 175] },
    { c: 5, p: [150, 600, 200, 400, 600, 400, 650, 600] },
    { c: 3, p: [185, 460, 615, 460, 628, 505, 172, 505] },
    { c: 3, p: [165, 545, 637, 545, 650, 600, 150, 600] },
    { c: 11, o: [400, 215, 88, 120] },
    { c: 0, o: [367, 195, 13, 13] }, { c: 0, o: [433, 195, 13, 13] },
    { c: 3, l: [360, 268, 400, 284, 445, 262], w: 14 },
  ] },
  { name: 'Der Schreihals', by: 'Edvard Mampf', bg: 4, shapes: [
    { c: 5, p: [0, 90, 800, 40, 800, 130, 0, 180] },
    { c: 8, p: [330, 330, 800, 240, 800, 600, 330, 600] },
    { c: 2, p: [0, 260, 620, 600, 0, 600] },
    { c: 0, p: [270, 600, 310, 410, 490, 410, 540, 600] },
    { c: 11, o: [400, 285, 105, 145] },
    { c: 0, o: [362, 245, 22, 28] }, { c: 0, o: [438, 245, 22, 28] }, { c: 0, o: [400, 350, 30, 52] },
  ] },
  { name: 'Mädchen mit dem Ohrwurm', by: 'Jan Vermehrt', bg: 0, shapes: [
    { c: 2, p: [200, 600, 270, 440, 540, 440, 620, 600] },
    { c: 11, o: [400, 290, 130, 165] },
    { c: 8, p: [265, 245, 280, 110, 400, 60, 530, 110, 545, 240, 400, 190] },
    { c: 5, p: [500, 100, 620, 130, 600, 400, 535, 260] },
    { c: 12, o: [350, 285, 22, 15] }, { c: 12, o: [440, 285, 22, 15] }, { c: 0, o: [354, 285, 10, 12] }, { c: 0, o: [444, 285, 10, 12] },
    { c: 3, o: [392, 380, 34, 15] },
    { c: 10, l: [535, 350, 570, 385, 540, 420, 580, 460], w: 28 },
  ] },
  { name: 'Sternennacht mit Besuch', by: 'Vincent van Ufo', bg: 8, shapes: [
    { c: 5, o: [660, 120, 75, 75] }, { c: 5, o: [110, 90, 32, 32] }, { c: 5, o: [290, 60, 24, 24] }, { c: 5, o: [120, 270, 26, 26] }, { c: 5, o: [690, 300, 24, 24] },
    { c: 5, p: [340, 260, 460, 260, 540, 480, 260, 480] },
    { c: 6, o: [400, 205, 72, 62] }, { c: 1, o: [400, 245, 170, 42] },
    { c: 0, p: [0, 600, 0, 460, 200, 430, 420, 490, 640, 440, 800, 480, 800, 600] },
  ] },
  { name: 'Blaue Kuh, beleidigt', by: 'Franz Mark-Fuffzig', bg: 5, shapes: [
    { c: 6, p: [0, 440, 800, 400, 800, 600, 0, 600] },
    { c: 8, p: [230, 400, 290, 400, 290, 540, 230, 540] }, { c: 8, p: [490, 400, 550, 400, 550, 540, 490, 540] },
    { c: 8, o: [390, 330, 220, 115] },
    { c: 8, o: [620, 240, 90, 78] },
    { c: 12, o: [330, 300, 62, 42] }, { c: 12, o: [450, 365, 48, 34] },
    { c: 10, o: [680, 275, 48, 38] }, { c: 0, o: [615, 215, 14, 14] },
    { c: 2, l: [565, 170, 545, 110], w: 22 }, { c: 2, l: [645, 165, 670, 105], w: 22 },
    { c: 10, o: [395, 445, 52, 30] },
  ] },
  { name: 'Stillleben mit Gummiente', by: 'Paul Sessel', bg: 2, shapes: [
    { c: 12, p: [0, 410, 800, 410, 800, 600, 0, 600] },
    { c: 5, o: [380, 310, 150, 95] }, { c: 5, o: [480, 190, 82, 78] },
    { c: 4, p: [550, 175, 640, 205, 550, 232] }, { c: 0, o: [500, 170, 14, 14] },
    { c: 7, p: [170, 350, 620, 350, 540, 510, 250, 510] },
    { c: 3, o: [120, 440, 62, 60] }, { c: 6, o: [690, 450, 60, 60] },
  ] },
  { name: 'Selbstbildnis als Kartoffel', by: 'Rembrandt van Rösti', bg: 9, shapes: [
    { c: 2, o: [400, 340, 210, 225] },
    { c: 0, p: [170, 170, 250, 50, 560, 40, 640, 160, 400, 200] },
    { c: 3, l: [560, 60, 660, 20], w: 28 },
    ...eyes(400, 290, 72, 38),
    { c: 10, o: [400, 370, 38, 30] }, { c: 0, l: [320, 440, 400, 475, 480, 440], w: 16 },
  ] },
  { name: 'Rotes Quadrat, leicht verärgert', by: 'K. Asimir', bg: 12, shapes: [
    { c: 3, p: [190, 90, 620, 110, 600, 520, 200, 500] },
    { c: 12, o: [320, 270, 48, 48] }, { c: 12, o: [490, 270, 48, 48] }, { c: 0, o: [330, 280, 20, 20] }, { c: 0, o: [480, 280, 20, 20] },
    { c: 0, l: [255, 180, 375, 225], w: 26 }, { c: 0, l: [555, 180, 435, 225], w: 26 },
    { c: 0, l: [320, 430, 400, 395, 490, 430], w: 24 },
  ] },
];

export function drawMotif(g: CanvasRenderingContext2D, m: Motif) {
  g.fillStyle = INKS[m.bg]!;
  g.fillRect(0, 0, W, H);
  for (const s of m.shapes) {
    g.fillStyle = g.strokeStyle = INKS[s.c]!;
    g.beginPath();
    if ('o' in s) g.ellipse(...s.o, 0, 0, 7);
    else {
      const p = 'p' in s ? s.p : s.l;
      for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
    }
    if ('l' in s) {
      g.lineWidth = s.w;
      g.lineCap = g.lineJoin = 'round';
      g.stroke();
    } else g.fill();
  }
}
export function drawSheet(g: CanvasRenderingContext2D, s: Sheet) {
  g.fillStyle = INKS[s.bg]!;
  g.fillRect(0, 0, W, H);
  for (const x of s.strokes) drawStroke(g, x, Infinity, BRUSHES);
}

// ---------- Likeness ----------
const COLS = 80;
const ROWS = 60;
const CELL = W / COLS;
/** How far something may be off, in cells. */
const SLACK = 2;
type Grid = Uint8Array;

/** Distance from a point to a line between two points. */
function off(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const [dx, dy] = [bx - ax, by - ay];
  const k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - dx * k, py - ay - dy * k);
}
function within(p: number[], x: number, y: number) {
  let on = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const [ax, ay, bx, by] = [p[i]!, p[i + 1]!, p[j]!, p[j + 1]!];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
  }
  return on;
}
/** Colours every cell whose middle is no further than half the width from the line. */
function rule(g: Grid, c: number, p: number[], width: number) {
  const r = Math.max(width / 2, CELL / 2);
  for (let i = 0; i < p.length; i += 2) {
    const [ax, ay] = [p[i]!, p[i + 1]!];
    const [bx, by] = i + 2 < p.length ? [p[i + 2]!, p[i + 3]!] : [ax, ay];
    const [x0, x1] = [Math.min(ax, bx) - r, Math.max(ax, bx) + r].map((v) => Math.floor(v / CELL)) as [number, number];
    const [y0, y1] = [Math.min(ay, by) - r, Math.max(ay, by) + r].map((v) => Math.floor(v / CELL)) as [number, number];
    for (let y = Math.max(0, y0); y <= Math.min(ROWS - 1, y1); y++)
      for (let x = Math.max(0, x0); x <= Math.min(COLS - 1, x1); x++)
        if (off((x + 0.5) * CELL, (y + 0.5) * CELL, ax, ay, bx, by) <= r) g[y * COLS + x] = c;
  }
}
function motifGrid(m: Motif): Grid {
  const g = new Uint8Array(COLS * ROWS).fill(m.bg);
  for (const s of m.shapes) {
    if ('l' in s) {
      rule(g, s.c, s.l, s.w);
      continue;
    }
    for (let i = 0; i < g.length; i++) {
      const [x, y] = [((i % COLS) + 0.5) * CELL, (Math.floor(i / COLS) + 0.5) * CELL];
      if ('o' in s ? ((x - s.o[0]) / s.o[2]) ** 2 + ((y - s.o[1]) / s.o[3]) ** 2 <= 1 : within(s.p, x, y)) g[i] = s.c;
    }
  }
  return g;
}
function sheetGrid(s: Sheet): Grid {
  const g = new Uint8Array(COLS * ROWS).fill(s.bg);
  for (const x of s.strokes) rule(g, x.c, x.p, BRUSHES[x.w]!);
  return g;
}
const RGB = INKS.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]);
/** 1 for the same colour, 0 for quite another one. */
const ALIKE = RGB.map((a) => RGB.map((b) => Math.max(0, 1 - Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 150)));

/** How well the cells of `a` that are not `bg` are found in `b`. */
function found(a: Grid, b: Grid, bg: number) {
  let [sum, n] = [0, 0];
  for (let i = 0; i < a.length; i++) {
    const c = a[i]!;
    if (c === bg) continue;
    n++;
    const [x, y] = [i % COLS, Math.floor(i / COLS)];
    let best = 0;
    for (let v = Math.max(0, y - SLACK); v <= Math.min(ROWS - 1, y + SLACK) && best < 1; v++)
      for (let u = Math.max(0, x - SLACK); u <= Math.min(COLS - 1, x + SLACK); u++) best = Math.max(best, ALIKE[c]![b[v * COLS + u]!]!);
    sum += best;
  }
  return n ? sum / n : 0;
}
const grids = new Map<number, Grid>();
/** 0 to 1. What is painted counts, the background hardly. */
export function likeness(motif: number, s: Sheet) {
  const m = MOTIFS[motif]!;
  let a = grids.get(motif);
  if (!a) grids.set(motif, (a = motifGrid(m)));
  const b = sheetGrid(s);
  let [same, n] = [0, 0];
  a.forEach((c, i) => {
    if (c !== m.bg) return;
    n++;
    if (b[i] === c) same++;
  });
  return 0.1 * (n ? same / n : 1) + 0.6 * found(a, b, m.bg) + 0.3 * found(b, a, m.bg);
}
/** A copy by somebody with all the time in the world, for the tests: `shaky` moves everything. */
export function copyOf(motif: number, shaky = 0): Sheet {
  const strokes: Stroke[] = [];
  const g = motifGrid(MOTIFS[motif]!);
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      const c = g[y * COLS + x]!;
      let to = x;
      while (to + 1 < COLS && g[y * COLS + to + 1] === c) to++;
      if (c !== MOTIFS[motif]!.bg) strokes.push({ c, w: 0, p: [x, to].flatMap((v) => [(v + 0.5) * CELL + shaky, (y + 0.5) * CELL + shaky]) });
      x = to;
    }
  return { bg: MOTIFS[motif]!.bg, strokes };
}
