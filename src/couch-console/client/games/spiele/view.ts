import type { Bots, BotsView } from '../bots.ts';
import type { Level, Says } from './play.ts';

export interface Options {
  rounds: 3 | 5 | 7;
  level: Level;
  mishaps: boolean;
  /** Up to four people play together against computers. */
  together: boolean;
  bots: Bots;
}
/** What a phone shows. */
export type SpieleView =
  | { phase: 'lobby'; char: number; opts: Options; people: number; bots: BotsView }
  | { phase: 'vote'; open: boolean[]; mine: number | null; round: number; rounds: number }
  | { phase: 'draw'; won: number | null; mine: number | null }
  | { phase: 'how'; sport: number; char: number; team: 0 | 1 | null }
  | { phase: 'watch' }
  /** `team`: null where everyone is on their own. */
  | { phase: 'play'; sport: number; char: number; team: 0 | 1 | null; says: Says; charge: number; armed: boolean }
  /** `place`: where everyone is on their own. Then `score` is [their points, nothing]. */
  | { phase: 'after'; won: boolean; place: number | null; score: [number, number]; got: number; star: boolean; text: string | null }
  | { phase: 'table'; place: number | null; points: number; left: number }
  /** `together`: how many rounds were won, if everyone was in the same team. */
  | { phase: 'final'; place: number | null; points: number; together: number | null };
export const points = (n: number) => (n === 1 ? '1 Punkt' : `${n} Punkte`);
