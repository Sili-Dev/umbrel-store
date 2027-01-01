import type { PlayerInfo } from '../../shared/protocol.ts';

/**
 * How to add a game: write a host part (runs on the big screen and holds the
 * whole state) and a phone part (shows a view, sends input), then list it in
 * registry.ts. The server needs no change.
 */
export interface GameInfo {
  id: string;
  name: string;
  tagline: string;
  min: number;
  max: number;
  cover: string;
  host: () => Promise<{ default: (ctx: HostCtx) => HostGame }>;
  phone: () => Promise<{ default: (ctx: PhoneCtx) => PhoneGame }>;
}

export interface HostCtx {
  root: HTMLElement;
  /** Everyone in the room, also those whose phone is unreachable right now. */
  players(): PlayerInfo[];
  leader(): number | null;
  /** Sends a player (or everyone) their current view. */
  refresh(id?: number): void;
  /** Lets phones send photos and videos to `/media`, or deletes them all. The end of a game deletes them too. */
  media(open: boolean): void;
  /** Back to the menu. */
  end(): void;
  /** Keeps a state through a reload of the big screen; it comes back as `saved`. */
  save(state: unknown): void;
  saved: unknown;
}

export interface HostGame {
  /** Something a phone sent. Check it: anyone in the Wi-Fi can send anything. */
  input(id: number, d: unknown): void;
  /** Someone came, went, or lost their connection. */
  playersChanged(): void;
  /** What this player's phone shows now. Also asked for when a phone comes back. */
  view(id: number): unknown;
  destroy(): void;
}

export interface PhoneCtx {
  root: HTMLElement;
  me: PlayerInfo;
  send(d: unknown): void;
}

export interface PhoneGame {
  update(view: unknown, leader: boolean): void;
  destroy(): void;
}

/** Between the shell on the big screen and the shell on the phones. */
export type ShellView =
  | { s: 'menu'; leader: boolean; boss: string; selected: number; count: number }
  | { s: 'game'; leader: boolean; game: string; v: unknown };
export type ShellInput = { s: 'select'; i: number } | { s: 'start' } | { s: 'quit' } | { s: 'game'; d: unknown };
