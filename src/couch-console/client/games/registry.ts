import type { GameInfo } from './types.ts';
import drawCover from './draw/cover.svg';
import fotoCover from './foto/cover.svg';
import fuffzigerCover from './fuffziger/cover.svg';
import heroesCover from './heroes/art/cover.webp';
import huetteCover from './huette/cover.svg';
import kartCover from './kart/cover.svg';
import kutterCover from './kutter/cover.svg';
import spieleCover from './spiele/art/cover.webp';
import wrestleCover from './wrestle/art/cover.webp';

export const GAMES: GameInfo[] = [
  {
    id: 'draw',
    name: 'Stille Kritzelpost',
    tagline: 'Schreiben, malen, raten. Und am Ende stimmt nichts mehr.',
    min: 3,
    max: 8,
    cover: drawCover,
    host: () => import('./draw/host.ts'),
    phone: () => import('./draw/phone.ts'),
  },
  {
    id: 'kart',
    name: 'Seifenkisten-Cup',
    tagline: 'Drei Runden, bis zu sechs Karts, viele fiese Tricks.',
    min: 1,
    max: 8,
    cover: kartCover,
    host: () => import('./kart/host.ts'),
    phone: () => import('./kart/phone.ts'),
  },
  {
    id: 'wrestle',
    name: 'Wabbel-Wrestling',
    tagline: 'Acht Wackelkämpfer, neun Maps. Wer oben bleibt, gewinnt.',
    min: 1,
    max: 8,
    cover: wrestleCover,
    host: () => import('./wrestle/host.ts'),
    phone: () => import('./wrestle/phone.ts'),
  },
  {
    id: 'heroes',
    name: 'Helden unter Strom',
    tagline: 'Acht Superhelden, eine Stadt voller Neon. Gegeneinander oder zusammen gegen Magna Carta.',
    min: 1,
    max: 8,
    cover: heroesCover,
    host: () => import('./heroes/host.ts'),
    phone: () => import('./heroes/phone.ts'),
  },
  {
    id: 'spiele',
    name: 'Wabbel-Spiele',
    tagline: 'Sport mit Wackeltieren. Stimmt ab, was gespielt wird. Mit Volleyball, Basketball, Boxen, Eishockey, Schneeballschlacht, Freestyle-Ski, Biken, Turmspringen, Sumo und Bobrennen.',
    min: 1,
    max: 8,
    cover: spieleCover,
    host: () => import('./spiele/host.ts'),
    phone: () => import('./spiele/phone.ts'),
  },
  {
    id: 'kutter',
    name: 'Kutter über Land',
    tagline: 'Alle zusammen: Bringt einen alten Fischkutter auf Rädern über die Düne.',
    min: 1,
    max: 8,
    cover: kutterCover,
    host: () => import('./kutter/host.ts'),
    phone: () => import('./kutter/phone.ts'),
  },
  {
    id: 'huette',
    name: 'Volle Hütte',
    tagline: 'Ein Restaurant, vier Jobs, null Plan: Schneiden, braten, bedienen und kassieren, bis die Bude brennt.',
    min: 1,
    max: 8,
    cover: huetteCover,
    host: () => import('./huette/host.ts'),
    phone: () => import('./huette/phone.ts'),
  },
  {
    id: 'foto',
    name: 'Foto-Roulette',
    tagline: 'Eure Fotos und Videos auf dem großen Bildschirm. Von wem ist das bloß?',
    min: 3,
    max: 8,
    cover: fotoCover,
    host: () => import('./foto/host.ts'),
    phone: () => import('./foto/phone.ts'),
  },
  {
    id: 'fuffziger',
    name: 'Falscher Fuffziger',
    tagline: 'Diebe unter Museumsgästen: abmalen, austauschen, abhauen. Wer ist hier nicht echt?',
    min: 3,
    max: 8,
    cover: fuffzigerCover,
    host: () => import('./fuffziger/host.ts'),
    phone: () => import('./fuffziger/phone.ts'),
  },
];

/** Why this many people cannot start it, or null if they can. */
export function blocked(g: GameInfo, count: number) {
  if (count < g.min) return g.min - count === 1 ? 'Noch 1 Person fehlt' : `Noch ${g.min - count} Personen fehlen`;
  if (count > g.max) return `Höchstens ${g.max} Personen`;
  return null;
}
export const crowd = (g: GameInfo) => (g.min === g.max ? `${g.min} Personen` : `${g.min} bis ${g.max} Personen`);
