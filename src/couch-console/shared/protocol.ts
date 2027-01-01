// Messages between the browsers and the server. The server only relays: what
// is inside `input` and `view` is between a game and its own phone screen.

export const MAX_PLAYERS = 8;
export const NAME_MAX = 12;
export const COLORS = 8;
/** Close code: a newer tab or screen took this one's place, so do not reconnect. */
export const REPLACED = 4001;

/** The largest photo or video a phone may send, in bytes. */
export const MEDIA_MAX = 200 * 1024 * 1024;
/** What phones may send, and as what the server hands it out: browsers play most MOV files, if nobody calls them that. */
export const MEDIA_TYPES = new Map([['image/jpeg', 'image/jpeg'], ['video/mp4', 'video/mp4'], ['video/quicktime', 'video/mp4'], ['video/webm', 'video/webm']]);

export interface PlayerInfo {
  id: number;
  name: string;
  /** Index into the eight pawn colours, unique per player. */
  color: number;
  connected: boolean;
}

export type ToServer =
  | { t: 'host'; token: string; takeover?: boolean }
  | { t: 'hello'; token: string }
  | { t: 'join'; token: string; name: string; color: number }
  | { t: 'leave' }
  | { t: 'kick'; id: number }
  | { t: 'input'; d: unknown }
  /** From the big screen: phones may send photos and videos, or everything they sent is deleted. */
  | { t: 'media'; open: boolean }
  | { t: 'view'; id: number; d: unknown };

export type ToClient =
  /** Sent every few seconds so a phone notices a dead connection. */
  | { t: 'beat' }
  /** Comes first on every connection: which build of the pages the server hands out. */
  | { t: 'build'; id: string }
  | { t: 'host-ok' }
  | { t: 'host-taken' }
  /** Another screen took over. */
  | { t: 'host-lost' }
  | { t: 'players'; players: PlayerInfo[] }
  /** This player (re)connected and needs its view. */
  | { t: 'joined'; id: number }
  | { t: 'input'; id: number; d: unknown }
  /** Answer to `hello`: this phone has no seat; these colours are free. */
  | { t: 'no-seat'; free: number[]; full: boolean }
  | { t: 'seat'; me: PlayerInfo }
  | { t: 'host-online'; online: boolean }
  | { t: 'view'; d: unknown };
