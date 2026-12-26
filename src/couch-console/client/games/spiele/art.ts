// Not part of the app: draws the cover, and shows a match at a given moment. See tools/art.mjs.
import '../wrestle/wrestle.css';
import './spiele.css';
import '../../style.css';
import '@fontsource/lilita-one';
import { DT, REST, type SportId, type Who } from './play.ts';
import { KITS } from './kits.ts';
import { Stage } from './stage.ts';
import { beach } from './volley.show.ts';
import { Volley } from './volley.ts';

const q = new URLSearchParams(location.search);
const num = (n: string, or: number) => Number(q.get(n) ?? or);
const [w, h] = [num('w', 1280), num('h', 720)];
let seed = num('seed', 5);
const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const NAMES = ['Anna', 'Ben', 'Clara', 'David', 'Eva', 'Finn', 'Greta', 'Hugo'];

await document.fonts.load("20px 'Lilita One'");
const stage = new Stage();
Object.assign(document.body.style, { width: `${w}px`, height: `${h}px`, position: 'relative', overflow: 'hidden', fontSize: `${h * 0.0195}px` });
document.body.className = 'spiele';
document.body.append(stage.el);
if (q.has('cover')) cover();
else await match();
document.title = 'ready';

/** Computers play until `t` seconds are over, or until a shout `at` is heard for the `nth` time. */
async function match() {
  const n = num('n', 4);
  const who = Array.from({ length: n }, (_, i): Who => ({ id: i + 1, name: NAMES[i]!, color: i, human: false, char: (i * 3 + num('c', 0)) % 8, team: (i % 2) as 0 | 1 }));
  const kit = KITS[(q.get('sport') ?? 'volley') as SportId];
  const together = q.has('together');
  if (together) for (const w of who) w.team = w.id > num('us', 1) ? 1 : 0;
  const g = kit.make(who, { rng, mishaps: q.has('mishaps'), together }, 2);
  const minds = g.players.map(() => kit.brain(rng, 2, false));
  stage.play(g, kit.show);
  const at = q.get('at');
  let nth = num('nth', 1);
  const until = num('t', at ? 200 : 8);
  let more = num('more', 0.05);
  let read = 0;
  for (let t = 0; t < until; t += DT) {
    if (q.has('trouble') && ['serve', 'box', 'play', 'board'].includes(g.phase) && !g.mishap) g.trouble(q.get('trouble') as never);
    g.step(DT, g.players.map((p, i) => minds[i]!(g, p)));
    for (; read < g.log.length; read++) if (g.log[read]!.kind === at) nth--;
    if (nth <= 0 && (more -= DT) < 0) break;
    if (nth <= 0 || t > until - 0.5) stage.render(DT);
    if (Math.round(t * 60) % 20 === 0) await new Promise((r) => setTimeout(r));
  }
  stage.render(DT);
}

/** The shark smashes, the frog blocks, the rhino waits, the hen watches. */
function cover() {
  const who = [[0, 0], [1, 0], [3, 1], [6, 1]].map(([char, team], i): Who => ({ id: i, name: '', color: team ? 1 : 0, human: false, char: char!, team: team as 0 | 1 }));
  const g = new Volley(who, { rng, mishaps: false });
  stage.play(g, beach);
  stage.el.querySelector('.over')!.remove();
  g.phase = 'rally';
  const [frog, rhino, shark, hen] = g.players;
  for (let i = 0; i < 60; i++) {
    g.step(DT, [REST, REST, REST, REST]);
    g.phase = 'rally';
    g.touches = 3;
    Object.assign(g.ball, { x: 0.75, y: 3.95, z: 0.95, vx: 0, vy: 0, vz: 0, by: shark, was: [0.75, 3.95, 0.95] });
    Object.assign(frog!, { x: -0.75, y: 0.8, z: 0.5, vx: 0, vz: 0, vy: 0, ground: null, air: 1, heading: 0.35, wall: true, act: null });
    Object.assign(rhino!, { x: -2.6, y: 0, z: 2.5, vx: 0, vz: 0, heading: 0.15, act: { move: 'dig', t: 0.02, long: 9 } });
    Object.assign(shark!, { x: 1.6, y: 1.15, z: 1.1, vx: 0, vz: 0, vy: 0, ground: null, air: 1, heading: 2.5, wall: false, act: null });
    Object.assign(hen!, { x: 2.3, y: 0, z: -3.3, vx: 0, vz: 0, heading: 2.6, act: null });
    stage.render(DT);
  }
  stage.close([-6.4, 4.6, 13.2], [0.1, 2.35, 0.3]);
}
