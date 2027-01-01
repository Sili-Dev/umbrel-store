import type { Museum } from './sim.ts';
import type { Award } from './view.ts';

const pct = (v: number) => `${Math.round(v * 100)} %`;
const times = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

/** One for everybody who was there from the start. */
export function awards(m: Museum): Map<number, Award> {
  const out = new Map<number, Award>();
  const best = [...m.forgeries].sort((a, b) => b.like - a.like);
  const give = (id: number | undefined, name: string, why: string) => {
    if (id !== undefined && !out.has(id)) out.set(id, { name, why });
  };
  for (const g of m.guards) {
    if (g.arrests > 1) give(g.who.id, 'Spürnase', `${g.arrests} Diebe gefasst`);
    else if (g.wrong > 1) give(g.who.id, 'Schrecken der Touristen', `${g.wrong} Unschuldige verhaftet`);
    else if (g.arrests) give(g.who.id, 'Langer Arm', '1 Dieb gefasst');
    else if (g.finds) give(g.who.id, 'Kunstkenner', times(g.finds, 'Fälschung erkannt', 'Fälschungen erkannt'));
    else if (g.doubts) give(g.who.id, 'Kunstbanause', times(g.doubts, 'Original beschimpft', 'Originale beschimpft'));
    else give(g.who.id, 'Nickerchen im Dienst', 'Nichts gehört, nichts gesehen');
  }
  if (best[0] && best[0].like >= 0.5) give(best[0].by.id, 'Meisterfälscher', `${pct(best[0].like)} Ähnlichkeit`);
  const worst = best.at(-1);
  if (worst && worst.like < 0.6) give(worst.by.id, 'Mut zur Lücke', `Mit ${pct(worst.like)} Ähnlichkeit getauscht`);
  for (const t of [...m.thieves].sort((a, b) => b.delivered - a.delivered)) {
    if (t.delivered) give(t.who.id, 'Meisterdieb', times(t.delivered, 'Original rausgebracht', 'Originale rausgebracht'));
    else if (t.caught) give(t.who.id, 'Spukgestalt', 'Gefasst, aber nicht vergessen');
    else if (t.ran > 12) give(t.who.id, 'Nervenbündel', 'Immer in Eile');
    else if (m.forgeries.some((f) => f.by.id === t.who.id)) give(t.who.id, 'Fast geschafft', 'Getauscht, aber nicht rausgekommen');
    else give(t.who.id, 'Kunstfreund', 'War wirklich nur wegen der Bilder da');
  }
  return out;
}
