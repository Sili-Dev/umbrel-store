import type { Bird, Stats } from './sim.ts';
import type { Award } from './view.ts';

const n = (v: number, one: string, many: string) => `${Math.round(v)} ${Math.round(v) === 1 ? one : many}`;
/** From how much on it counts, what it is called, and why. */
const PRIZES: { of: (s: Stats) => number; from: number; name: string; why: (v: number) => string }[] = [
  { of: (s) => s.patches, from: 1, name: 'Dichtung des Jahres', why: (v) => `${n(v, 'Leck', 'Lecks')} geflickt` },
  { of: (s) => s.tumbles, from: 2, name: 'Bruchpilot', why: (v) => `${n(v, 'Bauchlandung', 'Bauchlandungen')}` },
  { of: (s) => s.throws, from: 1, name: 'Luftpost', why: (v) => `${n(v, 'Kollegen', 'Kollegen')} geworfen` },
  { of: (s) => s.planks, from: 2, name: 'Parkettleger', why: (v) => `${n(v, 'Planke', 'Planken')} verlegt` },
  { of: (s) => s.crank / 12, from: 1, name: 'Oberarm am Bug', why: (v) => `${n(v * 12, 'Mal', 'Mal')} gekurbelt` },
  { of: (s) => s.push / 5, from: 1, name: 'Rückenwind mit Beinen', why: (v) => `${n(v * 5, 'Sekunde', 'Sekunden')} geschoben` },
  { of: (s) => s.drive / 30, from: 1, name: 'Kapitän auf Rädern', why: (v) => `${n(v * 30, 'Meter', 'Meter')} gesteuert` },
  { of: (s) => s.anchors, from: 1, name: 'Fest verankert', why: (v) => `${n(v, 'Mal', 'Mal')} den Anker gesetzt` },
  { of: (s) => s.jumps / 12, from: 1, name: 'Flummi', why: (v) => `${n(v * 12, 'Mal', 'Mal')} gehüpft` },
  { of: (s) => s.ride / 25, from: 1, name: 'Kreuzfahrtgast', why: (v) => `${n(v * 25, 'Meter', 'Meter')} mitgefahren` },
];

/** One for everybody, and no two the same: whoever stands out the most chooses first. */
export function awards(birds: Bird[]): Map<number, Award> {
  const out = new Map<number, Award>();
  const all = birds.flatMap((b) => PRIZES.map((p) => {
    const v = p.of(b.stats);
    const rest = Math.max(0, ...birds.filter((o) => o !== b).map((o) => p.of(o.stats)));
    return { b, p, v, lead: v < p.from ? -1 : v / (rest + p.from) };
  })).filter((x) => x.lead >= 0).sort((x, y) => y.lead - x.lead);
  const taken = new Set<string>();
  for (const { b, p, v } of all) {
    if (out.has(b.who.id) || taken.has(p.name)) continue;
    taken.add(p.name);
    out.set(b.who.id, { name: p.name, why: p.why(v) });
  }
  for (const b of birds) if (!out.has(b.who.id)) out.set(b.who.id, { name: 'Moralische Unterstützung', why: 'war dabei und sah gut aus' });
  return out;
}
