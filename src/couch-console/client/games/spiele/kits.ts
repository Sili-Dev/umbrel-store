import { brain as baller } from './basket.bots.ts';
import { cage } from './basket.show.ts';
import { Basketball } from './basket.ts';
import { brain as pilot } from './bob.bots.ts';
import { channel } from './bob.show.ts';
import { Bobsleigh } from './bob.ts';
import { brain as boxer } from './box.bots.ts';
import { hall } from './box.show.ts';
import { Boxing } from './box.ts';
import { brain as diver } from './dive.bots.ts';
import { pool } from './dive.show.ts';
import { Diving } from './dive.ts';
import { brain as freestyler } from './freestyle.bots.ts';
import { park } from './freestyle.show.ts';
import { Freestyle } from './freestyle.ts';
import { brain as skater } from './hockey.bots.ts';
import { lake } from './hockey.show.ts';
import { Hockey } from './hockey.ts';
import type { Brain, Game, Level, Options, SportId, Who } from './play.ts';
import type { Make } from './show.ts';
import { brain as racer } from './race.bots.ts';
import { mountain } from './race.show.ts';
import { Race } from './race.ts';
import { brain as thrower } from './snow.bots.ts';
import { village } from './snow.show.ts';
import { Snowfight } from './snow.ts';
import { brain as rikishi } from './sumo.bots.ts';
import { dohyo } from './sumo.show.ts';
import { Sumo } from './sumo.ts';
import { brain as volleyer } from './volley.bots.ts';
import { beach } from './volley.show.ts';
import { Volley } from './volley.ts';

/** What belongs to a sport: its rules, its computers and its place. */
export interface Kit<G extends Game> {
  make(who: Who[], o: Options, level: Level): G;
  /** `rise`: stronger with every fight, for people who are alone. */
  brain(rng: () => number, level: Level, rise: boolean): Brain;
  show: Make<G>;
}
// Each part only ever meets the game of its own sport.
const kit = <G extends Game>(k: { make: Kit<G>['make']; brain: (rng: () => number, level: Level, rise: boolean) => unknown; show: Make<G> }) => k as unknown as Kit<Game>;

export const KITS: Record<SportId, Kit<Game>> = {
  volley: kit({ make: (who, o) => new Volley(who, o), brain: (rng, level) => volleyer(rng, level), show: beach as Make<Volley> }),
  boxen: kit({ make: (who, o) => new Boxing(who, o), brain: boxer, show: hall }),
  hockey: kit({ make: (who, o, level) => new Hockey(who, { ...o, level }), brain: (rng, level) => skater(rng, level), show: lake }),
  basket: kit({ make: (who, o) => new Basketball(who, o), brain: (rng, level) => baller(rng, level), show: cage }),
  snow: kit({ make: (who, o) => new Snowfight(who, o), brain: (rng, level) => thrower(rng, level), show: village }),
  ski: kit({ make: (who, o) => new Freestyle(who, o), brain: (rng, level) => freestyler(rng, level), show: park }),
  bike: kit({ make: (who, o) => new Race(who, o), brain: (rng, level) => racer(rng, level), show: mountain }),
  dive: kit({ make: (who, o) => new Diving(who, o), brain: (rng, level) => diver(rng, level), show: pool }),
  sumo: kit({ make: (who, o) => new Sumo(who, o), brain: (rng, level) => rikishi(rng, level), show: dohyo }),
  bob: kit({ make: (who, o) => new Bobsleigh(who, o), brain: (rng, level) => pilot(rng, level), show: channel }),
};
