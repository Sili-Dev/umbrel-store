import type { Block } from '../wrestle/arenas.ts';
import { CHARS, type Char } from '../wrestle/chars.ts';
import { Ragdoll } from '../wrestle/ragdoll.ts';
import { aim } from './moves.ts';

// What all sports have in common. No pictures in here.

export const DT = 1 / 60;
/** The legs only help whoever has not touched the stick for a while, and then slowly. */
export const HELP = { after: 0.9, pace: 0.55 };
export const GRAVITY = 21;
/** Seconds before it starts. */
export const COUNTDOWN = 3;
export type SportId = 'volley' | 'boxen' | 'hockey' | 'basket' | 'snow' | 'ski' | 'bike' | 'dive' | 'sumo' | 'bob';
export type Level = 0 | 1 | 2;
/** 0 late or early, 1 good, 2 perfect. */
export type Grade = 0 | 1 | 2;

export interface Who {
  id: number;
  name: string;
  color: number;
  human: boolean;
  char: number;
  team: 0 | 1;
}
/** Two big buttons and the special one. What they do depends on the sport. */
export interface Input {
  mx: number;
  mz: number;
  /** Pressed and let go since the last step. */
  main: boolean;
  mainUp: boolean;
  second: boolean;
  secondUp: boolean;
  extra: boolean;
  /** Leave walking to the game when the stick is not touched. */
  help: boolean;
  /** A mark from the jury, 1 to 10. */
  mark?: number;
}
export const REST: Input = { mx: 0, mz: 0, main: false, mainUp: false, second: false, secondUp: false, extra: false, help: false };

/** An animal that does sports. */
export interface Athlete {
  who: Who;
  char: Char;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number;
  ground: Block | null;
  air: number;
  state: 'free' | 'down';
  /** Seconds until it gets up. */
  t: number;
  act: { move: string; t: number; long: number } | null;
  /** Pressing in vain costs a moment. */
  lock: number;
  /** Since when the stick is not touched. */
  idle: number;
  /** How full the special is, 0 to 1. */
  charge: number;
  armed: string | null;
  glide: number;
  body: Ragdoll;
  // What poses of fighters ask for.
  item: null;
  holding: null;
  chain: number;
}
export interface Shout {
  kind: string;
  x: number;
  y: number;
  z: number;
  text: string;
  size: number;
}

/** What a phone shows during the game. */
export interface Says {
  main: string;
  second: string;
  hint: string;
  /** Important: shown big, and the phone shakes. */
  loud: boolean;
  /** The main button shines. */
  glow: boolean;
  /** The jury is asked: ten buttons instead. What was given, or 0. */
  rate?: number;
}
/** What is at the top of the big screen. */
export interface Board {
  score: [number, number] | null;
  clock: number | null;
  note: string;
  /** How far down the mountain everyone is, in percent, and how far across, -1 to 1. */
  way?: { color: number; at: number; x: number }[];
}
export interface Result {
  /** Which team has won, or null where everyone is on their own. */
  winner: 0 | 1 | null;
  score: [number, number];
  /** The people from first to last. Equal points share a place. */
  ranks: { id: number; place: number; points: number; text?: string }[] | null;
  star: { id: number; name: string; did: string } | null;
}
export interface Options {
  mishaps?: boolean;
  rng?: () => number;
  /** Without bodies the rules run much faster, for tests. */
  bodies?: boolean;
  /** All people are in team 0, against computers. */
  together?: boolean;
}

/** A match, whatever the sport. The host does not need to know more. */
export interface Game {
  players: Athlete[];
  phase: string;
  /** Seconds in this phase. */
  t: number;
  time: number;
  /** Seconds of slow motion that are due. */
  drama: number;
  /** What went wrong on purpose, once a match. */
  mishap: string | null;
  log: Shout[];
  step(dt: number, inputs: readonly Input[]): void;
  trouble(what: never): void;
  /** Over, and it has been seen. */
  readonly done: boolean;
  /** Getting exciting: the music plays faster. */
  readonly wild: boolean;
  tag(p: Athlete): { bars: number[]; full: boolean; turn: boolean };
  cheers(p: Athlete): boolean;
  says(p: Athlete): Says;
  board(): Board;
  result(): Result;
}
export type Brain = (g: Game, p: Athlete) => Input;

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** The way from one angle to another, the short way round. */
export const angle = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
export function turnTo(p: { heading: number }, to: number, k: number) {
  p.heading += angle(p.heading, to) * (1 - Math.exp(-k));
}
/** Solid ground everywhere. */
export const FLOOR = { x: 0, z: 0, top: 0, hx: 60, hz: 60, h: 5, look: 'sand', dx: 0, dz: 0 } as Block;

export function athlete(who: Who): Athlete {
  const char = CHARS[who.char] ?? CHARS[0]!;
  return { who, char, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, heading: 0, ground: FLOOR, air: 0, state: 'free', t: 0, act: null, lock: 0, idle: 9, charge: 0, armed: null, glide: 0, body: new Ragdoll(char), item: null, holding: null, chain: 0 };
}
/** Nobody plays; they only stand there. Those who won cheer. */
export function idle(list: Athlete[], dt: number, time: number, cheer: (p: Athlete) => boolean = () => false) {
  for (const p of list) p.body.step(dt, p, { aim: aim(p, time, cheer(p), false), tone: 1, hold: 1, blocks: [FLOOR], grip: 5 });
}
/** „2 Tore, 1 Vorlage“, without what did not happen. */
export const many = (...list: [number, string, string][]) => list.filter(([n]) => n > 0).map(([n, one, more]) => `${n} ${n === 1 ? one : more}`).join(', ');
