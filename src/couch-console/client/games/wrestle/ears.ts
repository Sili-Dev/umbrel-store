import { BALL_WARN, PRESS_EVERY } from './arenas.ts';
import type { Fight, Fighter, Item, Move, State } from './sim.ts';
import type { SoundName } from './sounds.ts';

/** Something to be heard: a sound, or the voice of an animal. `x` is where, `size` how hard. */
export type Cue = { name: SoundName; x: number; size: number } | { cry: number; mood: 'ko' | 'fall' | 'win'; x: number };

const SHOUTS: Record<string, SoundName> = {
  hit: 'smack', bang: 'thud', miss: 'swish', hop: 'hop', boom: 'boom', grab: 'grab', break: 'break', puff: 'puff', dig: 'dig', ko: 'stars',
  flat: 'squash', land: 'land', rope: 'rope', press: 'press', take: 'take', yum: 'munch', slip: 'slip', blast: 'blast', bump: 'bumper',
};
const WORDS: Record<string, SoundName> = { Klonk: 'clonk', Quietsch: 'squeak', Bonk: 'clonk', 'Riesig!': 'grow' };
const MOVES: Partial<Record<Move, SoundName>> = {
  uppercut: 'whoosh', suplex: 'whoosh', kick: 'whoosh', elbow: 'whoosh', dive: 'whoosh', slam: 'whoosh', smash: 'whoosh', throw: 'whoosh', swing: 'swish',
  zunge: 'tongue', sturm: 'stampede', pups: 'fart', dusche: 'water', flatter: 'flap', rutschen: 'slide',
};
/** What waits below. */
const DEEP: Record<string, SoundName> = { eis: 'splash', karussell: 'sizzle', wurst: 'grinder', dach: 'crash', laster: 'crash', schiff: 'splash', torte: 'splash', baum: 'crash', flipper: 'drain' };

/** Turns what happens in a fight into cues. The rules know nothing of it, like of the picture. */
export class Ears {
  private fight: Fight;
  private read: number;
  private was: Map<Fighter, { act: Fighter['act']; state: State }>;
  private fuses = new Map<Item, number>();
  private cracks = 0;
  private sign = Infinity;
  private press = 0;
  private ball = { at: Infinity, wait: 0 };
  private flip = 0;

  constructor(fight: Fight) {
    this.fight = fight;
    this.read = fight.log.length;
    this.was = new Map(fight.fighters.map((f) => [f, { act: f.act, state: f.state }]));
  }

  /** Everything since the last time. */
  listen(): Cue[] {
    const f = this.fight;
    const cues: Cue[] = [];
    const add = (name: SoundName | undefined, x: number, size = 1) => name && cues.push({ name, x, size });
    for (; this.read < f.log.length; this.read++) {
      const s = f.log[this.read]!;
      if (s.kind === 'out') add(DEEP[f.arena.id], s.x);
      else add(WORDS[s.text] ?? SHOUTS[s.kind], s.x, s.kind === 'bang' ? s.size : 1);
    }
    for (const p of f.fighters) {
      const was = this.was.get(p)!;
      if (p.act && p.act !== was.act) add(MOVES[p.act.move], p.x);
      if (p.state !== was.state) {
        if (p.state === 'ko') cues.push({ cry: p.who.char, mood: 'ko', x: p.x });
        if (p.state === 'out') cues.push({ cry: p.who.char, mood: 'fall', x: p.x });
        if (p.state === 'ledge') add('cling', p.x);
      }
      was.act = p.act;
      was.state = p.state;
    }
    // Every quarter of a second, a burning fuse ticks.
    for (const i of f.items) {
      if (i.fuse === null) continue;
      const left = Math.floor(i.fuse * 4);
      if (this.fuses.get(i) !== left) add('tick', i.x);
      this.fuses.set(i, left);
    }
    const cracks = f.blocks.filter((b) => b.crack !== undefined);
    if (cracks.length > this.cracks) add('crack', cracks.at(-1)!.x);
    this.cracks = cracks.length;
    for (const z of f.hazards) {
      if (z.kind === 'sign') {
        // A horn when it sets off, then the wind of it passing.
        if (z.at < 60 && this.sign >= 60) add('horn', 9);
        if (z.at < 12 && this.sign >= 12) add('zoom', 4);
        this.sign = z.at;
      }
      if (z.kind === 'press') {
        if (z.t > PRESS_EVERY - 1.2 && this.press <= PRESS_EVERY - 1.2) add('hiss', 0);
        this.press = z.t;
      }
      if (z.kind === 'ball') {
        // The fuse while one can still step aside, the shot, then the wind of it.
        if (z.wait < BALL_WARN && this.ball.wait >= BALL_WARN) add('hiss', z.x);
        if (z.wait <= 0 && this.ball.wait > 0) add('cannon', z.x);
        if (z.at > -25 && this.ball.at <= -25) add('zoom', z.x);
        this.ball = { at: z.at, wait: z.wait };
      }
      if (z.kind === 'flip') {
        if (z.t < this.flip) add('flip', 0);
        this.flip = z.t;
      }
    }
    return cues;
  }
}
