import type { Level } from './volley.ts';

export interface Options {
  rounds: 3 | 5 | 7;
  level: Level;
  mishaps: boolean;
  /** Up to four people play together against computers. */
  together: boolean;
}
/** What a phone shows. */
export type SpieleView =
  | { phase: 'lobby'; char: number; opts: Options; people: number }
  | { phase: 'vote'; open: boolean[]; mine: number | null; round: number; rounds: number }
  | { phase: 'draw'; won: number | null; mine: number | null }
  | { phase: 'how'; sport: number; char: number; team: 0 | 1 }
  | { phase: 'watch' }
  | { phase: 'play'; char: number; team: 0 | 1; serve: boolean; hint: Hint; charge: number; armed: boolean }
  | { phase: 'after'; won: boolean; score: [number, number]; got: number; star: boolean }
  | { phase: 'table'; place: number | null; points: number; left: number }
  /** `together`: how many rounds were won, if everyone was in the same team. */
  | { phase: 'final'; place: number | null; points: number; together: number | null };
export type Hint = '' | 'serve' | 'power' | 'turn' | 'mate' | 'down';
export const points = (n: number) => (n === 1 ? '1 Punkt' : `${n} Punkte`);
