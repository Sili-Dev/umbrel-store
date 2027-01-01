import { COLORS, MAX_PLAYERS, NAME_MAX, type PlayerInfo, type ToClient } from '../shared/protocol.ts';

/** How long an unreachable phone keeps its seat. */
export const SEAT_MS = 10 * 60_000;
/** How long photos and videos wait for the big screen to come back. */
export const MEDIA_MS = 5 * 60_000;

/** Where the photos and videos are, see media.ts. */
export interface Store { open(): void; close(): void; drop(seat: number): void }

interface Conn {
  send: (m: ToClient) => void;
  close: () => void;
}
interface Seat {
  id: number;
  token: string;
  name: string;
  color: number;
  conn: Conn | null;
  goneAt: number;
}

const isToken = (v: unknown): v is string => typeof v === 'string' && v.length >= 8 && v.length <= 64;
const cut = (s: string, n: number) => [...s].slice(0, n).join('').trim();

/** The one living room: a host screen and the seats around it. Knows no game. */
export class Room {
  private host: { conn: Conn; token: string } | null = null;
  private seats: Seat[] = [];
  private phones = new Set<Conn>();
  private nextId = 1;
  private now: () => number;
  private store: Store | null;
  private lastHost = '';
  private hostGoneAt = 0;

  constructor(now: () => number = Date.now, store: Store | null = null) {
    this.now = now;
    this.store = store;
  }

  connect(send: (m: ToClient) => void, close: () => void) {
    const conn: Conn = { send, close };
    return {
      receive: (text: string) => this.receive(conn, text),
      closed: () => this.closed(conn),
    };
  }

  /** Frees the seats of phones that stayed away too long. */
  sweep() {
    const gone = this.seats.filter((s) => !s.conn && this.now() - s.goneAt > SEAT_MS);
    for (const s of gone) this.store?.drop(s.id);
    this.seats = this.seats.filter((s) => !gone.includes(s));
    if (gone.length) this.changed();
    if (!this.host && this.now() - this.hostGoneAt > MEDIA_MS) this.store?.close();
  }

  /** Whose token this is. */
  seatOf(token: string) {
    return this.seats.find((s) => s.token === token)?.id ?? null;
  }

  private receive(conn: Conn, text: string) {
    let m: Record<string, unknown>;
    try {
      m = JSON.parse(text);
    } catch {
      return;
    }
    if (!m || typeof m !== 'object') return;

    if (this.host?.conn === conn) {
      if (m.t === 'kick') this.remove(this.seats.find((s) => s.id === m.id));
      if (m.t === 'media') m.open === true ? this.store?.open() : this.store?.close();
      if (m.t === 'view') this.seats.find((s) => s.id === m.id)?.conn?.send({ t: 'view', d: m.d });
      return;
    }
    const seat = this.seats.find((s) => s.conn === conn);
    switch (m.t) {
      case 'host':
        if (!seat && isToken(m.token)) this.claimHost(conn, m.token, m.takeover === true);
        break;
      case 'hello':
        if (!seat && isToken(m.token)) this.hello(conn, m.token);
        break;
      case 'join':
        if (!seat && isToken(m.token)) this.join(conn, m.token, m.name, m.color);
        break;
      case 'leave':
        this.remove(seat);
        break;
      case 'input':
        if (seat && m.d !== undefined) this.host?.conn.send({ t: 'input', id: seat.id, d: m.d });
        break;
    }
  }

  private closed(conn: Conn) {
    this.phones.delete(conn);
    if (this.host?.conn === conn) {
      this.host = null;
      this.hostGoneAt = this.now();
      this.tellPhones();
      return;
    }
    const seat = this.seats.find((s) => s.conn === conn);
    if (!seat) return;
    seat.conn = null;
    seat.goneAt = this.now();
    this.changed();
  }

  private claimHost(conn: Conn, token: string, takeover: boolean) {
    const old = this.host;
    if (old && old.token !== token && !takeover) return conn.send({ t: 'host-taken' });
    this.host = { conn, token };
    // Another screen knows nothing of the game these belong to.
    if (this.lastHost !== token) this.store?.close();
    this.lastHost = token;
    if (old) {
      old.conn.send({ t: 'host-lost' });
      old.conn.close();
    }
    conn.send({ t: 'host-ok' });
    this.changed();
    this.tellPhones();
  }

  private hello(conn: Conn, token: string) {
    this.phones.add(conn);
    const seat = this.seats.find((s) => s.token === token);
    if (seat) this.sit(conn, seat);
    else this.noSeat(conn);
  }

  private join(conn: Conn, token: string, rawName: unknown, rawColor: unknown) {
    this.phones.add(conn);
    const known = this.seats.find((s) => s.token === token);
    if (known) return this.sit(conn, known);
    const name = typeof rawName === 'string' ? cut(rawName.replace(/\s+/g, ' ').trim(), NAME_MAX) : '';
    const free = this.freeColors();
    if (!name || !free.length || this.seats.length >= MAX_PLAYERS) return this.noSeat(conn);
    const seat: Seat = {
      id: this.nextId++,
      token,
      name: this.unique(name),
      color: free.find((c) => c === rawColor) ?? free[0]!,
      conn: null,
      goneAt: 0,
    };
    this.seats.push(seat);
    this.sit(conn, seat);
    for (const p of this.phones) if (!this.seats.some((s) => s.conn === p)) this.noSeat(p);
  }

  private unique(name: string) {
    const taken = (n: string) => this.seats.some((s) => s.name.toLowerCase() === n.toLowerCase());
    let out = name;
    for (let i = 2; taken(out); i++) out = `${cut(name, NAME_MAX - 2)} ${i}`;
    return out;
  }

  private sit(conn: Conn, seat: Seat) {
    const old = seat.conn;
    seat.conn = conn;
    if (old && old !== conn) old.close();
    conn.send({ t: 'seat', me: this.info(seat) });
    conn.send({ t: 'host-online', online: !!this.host });
    this.changed();
    this.host?.conn.send({ t: 'joined', id: seat.id });
  }

  private remove(seat: Seat | undefined) {
    if (!seat) return;
    this.store?.drop(seat.id);
    this.seats = this.seats.filter((s) => s !== seat);
    this.changed();
    for (const p of this.phones) if (!this.seats.some((s) => s.conn === p)) this.noSeat(p);
  }

  private noSeat(conn: Conn) {
    const free = this.seats.length >= MAX_PLAYERS ? [] : this.freeColors();
    conn.send({ t: 'no-seat', free, full: !free.length });
  }

  private freeColors() {
    return Array.from({ length: COLORS }, (_, i) => i).filter((c) => !this.seats.some((s) => s.color === c));
  }

  private info(s: Seat): PlayerInfo {
    return { id: s.id, name: s.name, color: s.color, connected: !!s.conn };
  }

  private changed() {
    this.host?.conn.send({ t: 'players', players: this.seats.map((s) => this.info(s)) });
  }

  private tellPhones() {
    for (const p of this.phones) p.send({ t: 'host-online', online: !!this.host });
  }
}
