import { BRAWL } from './bar.ts';
import { FOOD, HEAT, isDrawn, partsOf, SOURCE, wrong, type Food, type Part } from './menu.ts';
import { DT, isPlate, partOf, ready, REST, state, type Group, type Input, type Item, type Player, type Role, type Shift, type Station } from './sim.ts';

/** What a computer does in one step: buttons and stick like a phone, and what a phone sends from its forms. */
export interface Deed { input: Input; form?: { t: 'order'; d: unknown } | { t: 'change'; cents: number } | { t: 'check'; ok: boolean } }
/** Go there, then press. */
export interface Plan { at: Station; press: 'main' | 'second'; hold?: boolean; /** From behind the counter. */ inside?: boolean }
interface Memory { wait: number; think: number; stuck: number; x: number; z: number; dodge: number; side: number }

const TOPS: Part[] = ['tomate', 'kaese', 'salami', 'pilze', 'ananas'];
const missing = (want: readonly Part[], has: readonly Part[]) => want.filter((p) => !has.includes(p));
const fits = (want: readonly Part[], has: readonly Part[]) => has.every((p) => want.includes(p));
/** What is on it already, the base of a pizza included. */
const holds = (i: Item): Part[] => (i.k === 'teig' ? ['teig', ...i.on] : i.on);

/** The computers of a crew. */
/** A plate somebody could take from the stack. */
const EMPTY: Item = { id: 1e9, k: 'teller', cut: false, heat: 0, on: [], n: 1 };
/** Who does everything shares in this order: of three, one has the whole dining room and nobody has the door and the stove. */
const SHARE: Role[] = ['till', 'cook', 'prep', 'service'];
/** Computers with the same jobs share them, or they would all reach for the same plate. A computer beside a person does everything: it cannot know what they are up to. */
function does(t: Shift, p: Player, r: Role) {
  const i = (p.roles.length === SHARE.length ? SHARE : p.roles).indexOf(r);
  if (i < 0 || !p.bot) return i >= 0;
  const team = t.players.filter((x) => x.bot && x.roles.length === p.roles.length && x.roles.every((y) => p.roles.includes(y)));
  const n = Math.min(team.length, p.roles.length);
  return i % n === team.indexOf(p) % n;
}

export function helpers(rng: () => number = Math.random) {
  const minds = new Map<number, Memory>();

  const at = (t: Shift, p: Player, ok: (s: Station) => boolean) => {
    let [best, far]: [Station | null, number] = [null, 1e9];
    for (const s of t.stations) {
      if (!ok(s)) continue;
      const d = reach(t, p, s).left;
      if (d < far) [best, far] = [s, d];
    }
    return best;
  };
  /** The nearest place to stand next to a station. */
  function reach(t: Shift, p: Player, s: Station, inside = false) {
    let [best, to] = [1e9, { x: s.x, z: s.z }];
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const [x, z] = [s.x + a, s.z + b];
      if (!t.mayStand(p, x, z) || t.floorAt(x, z) === 3) continue;
      // From the right side of the wall.
      const outside = !inside && ['chute', 'table', 'till', 'door'].includes(s.kind) || (!inside && (s.kind === 'hatch' || s.kind === 'belt') && t.has(p, 'service') && !p.item);
      if ((t.floorAt(x, z) === 2) !== outside) continue;
      const way = t.way(p, x, z, false);
      if (way.left < best) [best, to] = [way.left, { x, z }];
    }
    return { ...to, left: best };
  }

  /** Lies somewhere in the kitchen and nobody else is after it. */
  const away = (s: Station) => s.kind === 'hatch' || s.kind === 'belt';
  const lying = (t: Shift) => t.stations.filter((s) => s.item && !s.fire && s.toss === null && !away(s));
  const items = (t: Shift) => [...t.stations.flatMap((s) => (s.item ? [s.item] : [])), ...t.players.flatMap((p) => (p.item ? [p.item] : []))];

  /** Orders for which there is no full plate yet, the oldest first; each plate counts for one. */
  function open(t: Shift) {
    const full = items(t).filter(isPlate);
    return t.tickets.filter((k) => {
      const i = full.findIndex((x) => x.on.length === k.parts.length && fits(k.parts, x.on));
      if (i < 0) return true;
      full.splice(i, 1);
      return false;
    });
  }
  /** What still has to be fetched and cut, in the order it is needed. */
  function shopping(t: Shift): Food[] {
    const stock: (Part | 'steak')[] = items(t).flatMap((i): (Part | 'steak')[] => {
      if (state(i) === 'black') return [];
      if (i.k === 'teller') return i.on.map((p) => (p.startsWith('steak') ? 'steak' : p));
      if (i.k === 'dreck') return [];
      return [i.k === 'kartoffel' ? 'pommes' : i.k === 'fleisch' ? 'steak' : (i.k as Part), ...i.on];
    });
    const out: Food[] = [];
    for (const k of open(t)) for (const part of k.parts) {
      const f = SOURCE(part);
      if (!f || isDrawn(f)) continue;
      const i = stock.indexOf(part.startsWith('steak') ? 'steak' : part);
      if (i >= 0) stock.splice(i, 1);
      else out.push(f);
    }
    return out;
  }
  const free = (t: Shift, p: Player) => at(t, p, (s) => s.kind === 'counter' && !s.item);
  const bin = (t: Shift, p: Player) => at(t, p, (s) => s.kind === 'bin');
  const go = (s: Station | null, press: Plan['press'], hold = false): Plan | null => s && { at: s, press, hold };
  const trouble = (t: Shift, p: Player) => (p.item && !isPlate(p.item) ? null : go(at(t, p, (s) => s.fire || s.mad > 0), 'second', true));

  /** Wood for the stove, or something for the dragon, before it gets cold. Never too much. */
  function stoke(t: Shift, p: Player): Plan | null {
    const [fire, h] = [t.hearth, p.item];
    if (!fire) return null;
    const wood = fire.kind === 'firebox';
    const fuel = (i: Item | null) => !!i && (wood ? i.k === 'holz' : !isPlate(i) && i.k !== 'dreck' && (state(i) === 'raw' || state(i) === 'black'));
    if (h) {
      if (wood) return h.k !== 'holz' ? null : t.ember < 0.85 ? go(fire, 'main') : go(free(t, p), 'main') ?? go(bin(t, p), 'main');
      return fuel(h) && t.tickle === null && t.ember < (state(h) === 'black' ? 0.5 : 0.4) ? go(fire, 'main') : null;
    }
    if (t.ember > 0.4 || !does(t, p, 'prep') || t.players.some((x) => x !== p && x.bot && fuel(x.item))) return null;
    return go(at(t, p, (s) => (s.kind === 'crate' ? (wood ? s.food === 'holz' : !!FOOD[s.food!].cut) : s.kind === 'counter' && fuel(s.item))), 'main');
  }

  function prep(t: Shift, p: Player): Plan | null {
    const h = p.item;
    const stove = stoke(t, p);
    if (stove) return stove;
    const turn = t.players.filter((x) => does(t, x, 'prep') && !x.item).indexOf(p);
    if (h) {
      if (h.k === 'teller' || h.k === 'dreck') return null;
      if (FOOD[h.k].cut && !h.cut) return go(at(t, p, (s) => s.kind === 'board' && !s.item), 'main') ?? go(free(t, p), 'main');
      return does(t, p, 'cook') ? null : go(free(t, p), 'main') ?? go(at(t, p, (s) => s.kind === 'board' && !s.item), 'main') ?? go(bin(t, p), 'main');
    }
    const fix = trouble(t, p);
    if (fix) return fix;
    // Somebody else may stand at the board already.
    const taken = (s: Station) => t.players.some((x) => x !== p && does(t, x, 'prep') && !x.item && Math.hypot(x.x - s.x, x.z - s.z) < 1.15 && Math.hypot(p.x - s.x, p.z - s.z) > 1.15);
    const raw = at(t, p, (s) => s.kind === 'board' && !!s.item && s.item.k !== 'teller' && s.item.k !== 'dreck' && !!FOOD[s.item.k].cut && !s.item.cut && !taken(s));
    if (raw) return go(raw, 'second', !FOOD[raw.item!.k as Food].toss);
    const sink = t.dirty ? at(t, p, (s) => s.kind === 'sink') : null;
    if (sink && t.clean < 2) return go(sink, 'second', true);
    const list = shopping(t);
    const boards = t.stations.filter((s) => s.kind === 'board');
    if (list.length && boards.every((s) => s.item)) {
      // The boards are full of things nobody took away.
      const s = free(t, p) && at(t, p, (x) => x.kind === 'board' && !!x.item);
      if (s) return go(s, 'main');
    }
    const lies = t.stations.find((s) => s.kind === 'counter' && s.item && s.item.k !== 'teller' && s.item.k !== 'dreck' && FOOD[s.item.k].cut && !s.item.cut);
    if (lies && boards.some((s) => !s.item)) return go(lies, 'main');
    const need = list[Math.min(turn, list.length - 1)];
    if (need) return go(at(t, p, (s) => s.kind === 'crate' && s.food === need), 'main');
    return sink && go(sink, 'second', true);
  }

  /** Something that would go on this, or something to do to get it. */
  function add(t: Shift, p: Player, base: Item, want: Part[]): Plan | null {
    // What belongs on a pizza goes there before it is baked, not on the plate.
    const pie = want.includes('teig');
    // First the pasta or the rice, then what goes on it: a sauce alone only takes the tomato away from a pizza.
    const bare = (['nudeln', 'reis', 'spaetzle'] as const).find((x) => want.includes(x) && !holds(base).includes(x));
    const lack = missing(want, holds(base)).filter((x) => !bare || x === bare).filter((x) => (base.k === 'teig' ? TOPS.includes(x) : !pie || !TOPS.includes(x)));
    const s = at(t, p, (x) => !!x.item && !x.fire && x.toss === null && !away(x) && !isPlate(x.item) && !!partOf(x.item) && lack.includes(partOf(x.item)!) && x.item.on.every((y) => want.includes(y))
      // A pizza that is baked must be the right one.
      && (x.item.k !== 'teig' || want.filter((y) => y !== 'teig' && TOPS.includes(y)).every((y) => x.item!.on.includes(y))));
    if (s) return go(s, 'main');
    if (base.k === 'teig') return null;
    if (lack.includes('doener')) return go(at(t, p, (x) => x.kind === 'spit' && x.mad <= 0), 'second', true);
    if (lack.includes('bier')) return go(at(t, p, (x) => x.kind === 'tap'), 'second', true);
    if (lack.length === 1 && lack[0] === t.menu.sauce) return go(at(t, p, (x) => x.kind === 'sauce'), 'main');
    return null;
  }

  /** Across the counter: hand it over, or ask what it should be. */
  function counter(t: Shift, p: Player): Plan | null {
    if (!t.bar) return null;
    const h = p.item;
    const k = isPlate(h) && h.on.length ? t.tickets.find((x) => x.parts.length === h.on.length && fits(x.parts, h.on)) : null;
    if (k) return { at: k.group.table!, press: 'main', inside: true };
    if (h) return null;
    const near = (s: Station) => t.players.some((x) => x !== p && x.bot && !x.item && t.inKitchen(x) && Math.hypot(x.x - s.x, x.z - s.z) < Math.hypot(p.x - s.x, p.z - s.z) - 0.4);
    const calls = t.tables.filter((s) => t.mine(s)?.state === 'order' && !(t.brawl && t.brawl.t >= 0 && t.fights(t.mine(s)!)) && !t.players.some((x) => x.mode?.group.table === s) && !near(s)).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
    return calls[0] ? { at: calls[0], press: 'second', inside: true } : null;
  }
  function cook(t: Shift, p: Player): Plan | null {
    const h = p.item;
    const across = counter(t, p);
    if (across) return across;
    const stove = stoke(t, p);
    if (stove) return stove;
    const orders = open(t);
    const inHands = (i: Item) => t.players.some((x) => x !== p && x.item === i);
    // Which ticket a plate or a pizza is meant for: the first it fits.
    const goal = (i: Item) => {
      // An empty plate is only worth taking for an order that something is ready for.
      const later = isPlate(i) && !i.on.length;
      const have = holds(i);
      const list = i.k === 'teig' ? orders.filter((k) => k.parts.includes('teig')) : orders.filter((k) => !k.parts.includes('teig') || !have.length || have.includes('teig'));
      const others = items(t).filter((x) => x !== i && x.k === i.k && holds(x).length > have.length && (inHands(x) || x.id < i.id));
      const spoken = new Set(others.map((x) => list.find((k) => fits(k.parts, holds(x)))));
      if (later) {
        const could = list.filter((k) => !spoken.has(k) && !!add(t, p, i, k.parts));
        return could.find((k) => add(t, p, i, k.parts)!.at.kind === 'heat') ?? could[0] ?? null;
      }
      return list.find((k) => fits(k.parts, have) && !spoken.has(k)) ?? list.find((k) => fits(k.parts, have)) ?? null;
    };
    const full = (i: Item) => t.tickets.some((k) => k.parts.length === i.on.length && fits(k.parts, i.on));
    const pans = t.stations.filter((s) => s.kind === 'heat');
    /** The steak has to be right, not only done. */
    const due = (s: Station) => {
      const i = s.item;
      if (!i || s.fire || i.k === 'teller' || i.k === 'dreck' || state(i) !== 'done') return false;
      if (i.k !== 'fleisch') return true;
      const levels = orders.flatMap((k) => k.parts.filter((x) => x.startsWith('steak')));
      return levels.includes(partOf(i)!) || !levels.length;
    };
    const load = (i: Item) => {
      if (i.k === 'teller' || i.k === 'dreck') return null;
      const f = FOOD[i.k].heat;
      if (!f || !ready(i, f) || state(i) === 'done') return null;
      if (i.k === 'teig') {
        const g = goal(i);
        if (!g || missing(g.parts, holds(i)).some((x) => TOPS.includes(x))) return null;
      }
      return at(t, p, (s) => s.kind === 'heat' && s.heat === f && !s.item && !s.fire);
    };

    /** Done, and nobody comes for it yet: goes before everything that can wait. */
    const urgent = pans.some((s) => s.heat === 'oven' && due(s) && !!goal(EMPTY) && !t.players.some((x) => x !== p && isPlate(x.item) && !x.item.on.length));
    if (h && h.k !== 'dreck') {
      if (urgent && h.k === 'teig' && !h.heat && t.clean && free(t, p)) return go(free(t, p), 'main');
      if (isPlate(h)) {
        if (h.on.length && full(h)) return go(at(t, p, (s) => away(s) && !s.item), 'main') ?? go(free(t, p), 'main');
        const g = goal(h);
        if (!g) return h.on.length ? go(bin(t, p), 'main') : go(at(t, p, (s) => s.kind === 'plates'), 'main');
        return add(t, p, h, g.parts) ?? trouble(t, p) ?? go(free(t, p), 'main');
      }
      if (state(h) === 'black') return go(bin(t, p), 'main');
      if (state(h) === 'raw' && does(t, p, 'prep')) return null;
      const pan = load(h);
      if (pan) return go(pan, 'main');
      if (h.k === 'teig' && h.cut && !h.heat) {
        const g = goal(h);
        return (g && add(t, p, h, g.parts)) ?? go(free(t, p), 'main') ?? go(bin(t, p), 'main');
      }
      const part = partOf(h);
      if (part) {
        const dish = at(t, p, (s) => !!s.item && isPlate(s.item) && !away(s) && !!goal(s.item)?.parts.includes(part) && !s.item.on.includes(part));
        if (dish) return go(dish, 'main');
      }
      return go(free(t, p), 'main') ?? go(bin(t, p), 'main');
    }
    const fix = trouble(t, p);
    if (fix) return fix;
    const dish = urgent && t.clean ? at(t, p, (s) => s.kind === 'plates') : null;
    if (dish) return go(dish, 'main');
    const coal = pans.find((s) => s.item && !s.fire && state(s.item) === 'black');
    if (coal) return go(coal, 'main');
    // Whatever could be heated, as long as somebody wants it.
    const loads = lying(t).filter((s) => s.kind !== 'heat' && load(s.item!));
    // No more than can be taken off again in time.
    const cooks = t.players.filter((x) => does(t, x, 'cook')).length;
    if (loads.length && pans.filter((s) => s.item && !s.fire).length < 2 * cooks) return go(at(t, p, (s) => loads.includes(s)), 'main');
    // A pizza that waits for its toppings.
    const pie = at(t, p, (s) => !!s.item && s.item.k === 'teig' && s.item.cut && !s.item.heat && !away(s) && !!goal(s.item) && !!add(t, p, s.item, goal(s.item)!.parts));
    if (pie) return go(pie, 'main');
    const started = at(t, p, (s) => {
      if (!isPlate(s.item) || away(s)) return false;
      if (full(s.item)) return true;
      const g = goal(s.item);
      if (!s.item.on.length) return !!g;
      return !g || !!add(t, p, s.item, g.parts);
    });
    if (started) return go(started, 'main');
    const busy = items(t).filter((i) => isPlate(i) && i.on.length && !full(i)).length;
    // Whoever also has to chop does not begin with everything at once.
    const most = does(t, p, 'prep') ? Math.min(3, orders.length) : orders.length;
    if ((busy < most && goal(EMPTY)) || pans.some(due)) {
      const rack = t.clean ? at(t, p, (s) => s.kind === 'plates') : null;
      if (rack) return go(rack, 'main');
      // No plate: off the heat at least before it burns.
      const hot = pans.find((s) => s.item && due(s) && s.item.heat > HEAT[s.heat!].black - 2.5);
      if (hot && free(t, p)) return go(hot, 'main');
    }
    // Nobody wants it any more, and it blocks the way.
    const counters = t.stations.filter((s) => s.kind === 'counter');
    if (counters.every((s) => s.item)) return go(at(t, p, (s) => s.kind === 'counter' && !!s.item && !isPlate(s.item)), 'main');
    return null;
  }

  function service(t: Shift, p: Player): Plan | null {
    const h = p.item;
    if (t.bar && isPlate(h)) return null;
    const wants = (i: Item) => t.tickets.find((k) => k.parts.length === i.on.length && fits(k.parts, i.on));
    const chute = () => go(at(t, p, (s) => s.kind === 'chute'), 'main');
    if (isPlate(h)) {
      // Half done and still in the kitchen.
      if (t.has(p, 'cook') && t.inKitchen(p) && !wants(h)) return null;
      const k = wants(h) ?? t.tickets.find((x) => wrong(h.on, partsOf(t.menu, x.group.guests[x.guest]!.order)) <= 1);
      return k ? go(k.group.table, 'main') : chute();
    }
    // Only computers are sure to come.
    const others = t.players.filter((x) => x !== p && x.bot && does(t, x, 'service'));
    const near = (s: Station) => others.some((x) => !x.item && Math.hypot(x.x - s.x, x.z - s.z) < Math.hypot(p.x - s.x, p.z - s.z) - 0.4);
    if (!h) {
      // Whoever sits at the belt takes it from there.
      const carry = (i: Item) => !t.tickets.some((k) => k.group.table && t.byBelt(k.group.table) && !wrong(i.on, k.parts));
      const food = at(t, p, (s) => !!s.item && !near(s) && (s.kind === 'hatch' || (s.kind === 'belt' && carry(s.item))));
      if (food) return go(food, 'main');
      const ask = !t.bar && at(t, p, (s) => s.kind === 'table' && t.mine(s)?.state === 'order' && !t.players.some((x) => x !== p && x.mode?.group.table === s) && !near(s));
      if (ask) return go(ask, 'second');
    }
    if (!h || (h.k === 'dreck' && h.n < 3)) {
      const plates = at(t, p, (s) => s.kind === 'table' && s.dirty > 0 && !near(s));
      if (plates) return go(plates, 'main');
    }
    if (h) return chute();
    const row = quiet(t);
    if (row) return row;
    return t.bar && t.paying().some((g) => g.t > 0) && !t.players.some((x) => x.mode?.k === 'cash') ? go(t.desk(), 'main') : dig(t);
  }
  /** The entrance is full of snow. */
  const dig = (t: Shift) => (t.door().mad > 0 ? go(t.door(), 'second', true) : null);

  /** Two are staring at each other; a word in time saves a chair. */
  const quiet = (t: Shift) => (t.brawl && t.brawl.t < 0 ? go(t.brawl.sides[0].table, 'second', true) : null);

  function till(t: Shift, p: Player): Plan | null {
    if (p.lead) return go(at(t, p, (s) => s.kind === 'table' && s.seats === t.tableFor(p.lead!)?.seats && t.rival(p.lead!, s) === t.rival(p.lead!, t.tableFor(p.lead!)!) && !s.dirty && !t.mine(s)), 'main') ?? go(t.door(), 'main');
    if (p.item) return null;
    if (quiet(t)) return quiet(t);
    if (t.paying().some((g) => g.t > 0) && !t.players.some((x) => x.mode?.k === 'cash')) return go(t.desk(), 'main');
    if (t.door().mad > 0) return dig(t);
    if (t.bar) {
      if (t.queue().some((g) => g.t > 0 && g.seen < g.guests.length && !t.players.some((x) => x.mode?.group === g))) return go(t.door(), 'main');
    } else {
    const led = t.players.flatMap((x) => (x.lead ? [x.lead.guests.length] : []));
    const room = (g: Group) => t.tables.filter((s) => !s.dirty && !t.mine(s) && s.seats! >= g.guests.length).length > led.length;
    if (t.queue().some((g) => g.t > 0 && room(g))) return go(t.door(), 'main');
    }
    const sad = (g: ReturnType<Shift['mine']>) => !!g && g.calm <= 0 && g.mood < 0.55 && (g.state === 'wait' || g.state === 'order');
    return go(at(t, p, (s) => s.kind === 'table' && sad(t.mine(s))), 'second', true);
  }
  const JOBS: Record<Role, (t: Shift, p: Player) => Plan | null> = { cook, prep, service, till };
  // The end of the chain first, so that nothing piles up.
  const RANK: Role[] = ['till', 'service', 'cook', 'prep'];

  /** Where to go with the cake, or to get it. People may try first; there is only one. */
  function bake(t: Shift, p: Player): { x: number; z: number } | null {
    const y = t.party;
    if (t.carries(p)) return y;
    const c = y?.cake;
    const can = (x: Player) => !x.item && !x.lead && !x.mode && x.down <= 0 && x.roles.some((r) => r === 'service' || r === 'till');
    if (!c || c.by || !can(p) || (c.t < 20 && t.players.some((x) => !x.bot && x.roles.some((r) => r === 'service' || r === 'till')))) return null;
    const far = (x: Player) => t.way(x, c.x, c.z, false).left;
    return t.players.some((x) => x !== p && x.bot && can(x) && far(x) < far(p)) ? null : c;
  }
  /** Klaus wants to be led out, or fists fly; the nearest one does it. */
  function bounce(t: Shift, p: Player) {
    const b = t.brawl && t.brawl.t >= 0 ? t.brawl : null;
    const k = b ?? t.klaus;
    const can = (x: Player) => !x.item && !x.lead && !x.mode && x.down <= 0 && x.roles.some((r) => r === 'service' || r === 'till');
    if (!k || ('out' in k && k.out) || k.t < (b ? 1 : 2.5) || t.floorAt(k.x, k.z) !== 2 || !can(p)) return null;
    const far = (x: Player) => t.way(x, k.x, k.z, false).left;
    return t.players.some((x) => x !== p && x.bot && can(x) && far(x) < far(p)) ? null : k;
  }
  function memory(p: Player) {
    let m = minds.get(p.who.id);
    if (!m) minds.set(p.who.id, (m = { wait: 0, think: 0, stuck: 0, x: p.x, z: p.z, dodge: 0, side: 1 }));
    return m;
  }
  /** What makes the most sense now, for a computer or for a person who asks. */
  function choose(t: Shift, p: Player): Plan | null {
    // Dirty plates and plates with food know where they belong; the rest goes by rank.
    let plan: Plan | null = null;
    // Before it burns.
    if (t.has(p, 'cook') && t.has(p, 'service') && !p.lead && t.stations.some((x) => x.fire || (x.kind === 'heat' && x.item && x.item.heat > HEAT[x.heat!].done))) plan = cook(t, p);
    for (const r of RANK) if (!plan && does(t, p, r) && allowed(p, r)) plan = JOBS[r](t, p);
    // Took over with something in the hands that is not its share: that has to go first.
    if (!plan && (p.item || p.lead)) for (const r of RANK) if (!plan && t.has(p, r) && allowed(p, r)) plan = JOBS[r](t, p);
    return plan;
  }
  function deed(t: Shift, p: Player): Deed {
    const m = memory(p);
    m.wait -= DT;
    if (p.down > 0) return { input: REST };
    if (p.mode) {
      m.think += DT;
      if (m.think < (p.mode.k === 'order' ? 1.6 : 2)) return { input: REST };
      m.think = 0;
      const g = p.mode.group;
      // Even a computer is charmed now and then.
      if (p.mode.k === 'check') return { input: REST, form: { t: 'check', ok: !g.guests[g.seen]!.pass!.fake || rng() < 0.05 } };
      return p.mode.k === 'order' ? { input: REST, form: { t: 'order', d: g.guests[p.mode.guest]!.order } } : { input: REST, form: { t: 'change', cents: g.given - g.bill } };
    }
    m.think = 0;
    const plan = choose(t, p);
    const out = t.floorAt(p.x, p.z) === 2;
    /** Is a child about to run into them on the way there? Then they wait until it has turned around. */
    const child = (x: number, z: number) => out && !!t.party && !t.party.end && t.party.kids.some((k) => {
      const [dx, dz] = [k.x - p.x, k.z - p.z];
      return k.moving && Math.hypot(dx, dz) < 1.15 && dx * x + dz * z > -0.1;
    });
    const cake = bake(t, p);
    if (cake) {
      const w = t.way(p, cake.x, cake.z, t.carries(p));
      if (Math.hypot(cake.x - p.x, cake.z - p.z) < 0.5) {
        if (m.wait > 0) return { input: REST };
        m.wait = 0.35;
        return { input: { ...REST, mainTap: true } };
      }
      return child(w.x, w.z) ? { input: REST } : { input: { ...REST, x: w.x * 0.92, z: w.z * 0.92 } };
    }
    const guest = bounce(t, p);
    if (guest) {
      if (t.floorAt(p.x, p.z) === 2 && Math.hypot(guest.x - p.x, guest.z - p.z) < (guest === t.brawl ? BRAWL.reach - 0.15 : 1.3)) {
        // Whoever has nothing but the door to look after rolls up the sleeves; the others prefer to talk.
        const fists = guest === t.brawl && t.has(p, 'till') && !t.has(p, 'service') && !t.brawl.work;
        return { input: { ...REST, second: !fists, mainTap: fists && p.punch > 0.4 } };
      }
      const w = t.way(p, guest.x, guest.z, false);
      return { input: { ...REST, x: w.x * 0.92, z: w.z * 0.92 } };
    }
    return plan ? carryOut(t, p, m, plan, child) : { input: REST };
  }
  /** Goes there and presses. */
  function carryOut(t: Shift, p: Player, m: Memory, plan: Plan, child: (x: number, z: number) => boolean): Deed {
    const s = plan.at;
    const to = reach(t, p, s, plan.inside);
    if (to.left > 900) return { input: REST };
    if (Math.hypot(to.x - p.x, to.z - p.z) > 0.2) {
      const act = t.acts(p)[plan.press];
      // Close enough already?
      if (act?.at !== s) {
        const w = t.way(p, to.x, to.z, false);
        if (child(w.x, w.z)) return { input: REST };
        // Two who want to pass each other step aside. To which side is a matter of luck, or they do it at the same time forever.
        m.stuck = Math.hypot(p.x - m.x, p.z - m.z) < 0.008 ? m.stuck + DT : Math.max(0, m.stuck - DT);
        [m.x, m.z] = [p.x, p.z];
        if (m.stuck > 0.4) [m.dodge, m.stuck, m.side] = [0.35, 0, rng() < 0.5 ? 1 : -1];
        m.dodge -= DT;
        const k = m.dodge > 0 ? m.side : 0;
        return { input: { ...REST, x: (w.x - w.z * k) * 0.92, z: (w.z + w.x * k) * 0.92 } };
      }
    }
    // Looks at it, then presses.
    const [dx, dz] = [s.x - p.x, s.z - p.z];
    const l = Math.hypot(dx, dz) || 1;
    const look = { x: (dx / l) * 0.2, z: (dz / l) * 0.2 };
    const act = t.acts(p)[plan.press];
    if (act?.at !== s) return { input: { ...REST, ...look } };
    if (plan.press === 'second' && act.hold) return { input: { ...REST, ...look, second: true } };
    if (s.toss !== null) {
      // Now and then it slips through the fingers.
      if (s.toss < 0.75 || (s.toss < 0.8 && rng() < 0.03)) return { input: { ...REST, ...look } };
      return { input: { ...REST, ...look, secondTap: true } };
    }
    if (m.wait > 0) return { input: { ...REST, ...look } };
    m.wait = 0.35;
    return { input: { ...REST, ...look, mainTap: plan.press === 'main', secondTap: plan.press === 'second' } };
  }
  /** With something in the hands only the job that it belongs to counts. */
  function allowed(p: Player, r: Role) {
    if (p.lead) return r === 'till';
    const h = p.item;
    if (!h) return true;
    if (h.k === 'dreck') return r === 'service';
    if (isPlate(h)) return r === 'service' ? !p.roles.includes('cook') || h.on.length > 0 : r === 'cook';
    return r === 'prep' || r === 'cook';
  }

  return Object.assign((t: Shift): Map<number, Deed> => new Map(t.players.filter((p) => p.bot).map((p) => [p.who.id, deed(t, p)])), {
    choose,
    /** Does what somebody was told, for the tests. */
    follow(t: Shift, p: Player, plan: Plan) {
      const m = memory(p);
      m.wait -= DT;
      return carryOut(t, p, m, plan, () => false).input;
    },
  });
}
/** Does what a computer or a phone has decided. */
export function obey(t: Shift, p: Player, form: Deed['form']) {
  if (form?.t === 'order') t.type(p, form.d);
  if (form?.t === 'check') t.check(p, form.ok);
  if (form?.t === 'change') t.change(p, form.cents);
}
