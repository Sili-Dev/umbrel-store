import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ToClient } from '../shared/protocol.ts';
import { MEDIA_MS, Room, SEAT_MS } from '../server/room.ts';

let now = 0;
let room: Room;

function client() {
  const got: ToClient[] = [];
  const c = { got, closed: false, conn: null as unknown as ReturnType<Room['connect']>, last: (t: ToClient['t']) => got.filter((m) => m.t === t).at(-1) as any, send: (m: unknown) => c.conn.receive(typeof m === 'string' ? m : JSON.stringify(m)) };
  c.conn = room.connect((m) => got.push(m), () => { c.closed = true; });
  return c;
}
function host(token = 'host-token-1', takeover = false) {
  const c = client();
  c.send({ t: 'host', token, takeover });
  return c;
}
function player(n: number, color = n) {
  const c = client();
  c.send({ t: 'join', token: `player-token-${n}`, name: `P${n}`, color });
  return c;
}

beforeEach(() => { now = 1000; room = new Room(() => now); });

describe('seats', () => {
  it('gives a seat with the wanted colour, or the next free one', () => {
    expect(player(1, 3).last('seat').me).toMatchObject({ name: 'P1', color: 3, connected: true });
    expect(player(2, 3).last('seat').me.color).not.toBe(3);
  });
  it('gives the same seat back to the same phone', () => {
    const a = player(1);
    const id = a.last('seat').me.id;
    a.conn.closed();
    const b = client();
    b.send({ t: 'hello', token: 'player-token-1' });
    expect(b.last('seat').me).toMatchObject({ id, name: 'P1' });
  });
  it('replaces an older tab of the same phone without marking it gone', () => {
    const h = host();
    const a = player(1);
    const b = player(1);
    expect(a.closed).toBe(true);
    a.conn.closed();
    expect(h.last('players').players).toEqual([expect.objectContaining({ connected: true })]);
    b.send({ t: 'input', d: 1 });
    expect(h.last('input').d).toBe(1);
  });
  it('refuses the ninth player', () => {
    for (let i = 0; i < 8; i++) player(i);
    const c = player(9);
    expect(c.last('seat')).toBeUndefined();
    expect(c.last('no-seat')).toMatchObject({ full: true, free: [] });
  });
  it('tidies names and refuses empty ones', () => {
    const c = client();
    c.send({ t: 'join', token: 'player-token-x', name: '   ', color: 0 });
    expect(c.last('seat')).toBeUndefined();
    c.send({ t: 'join', token: 'player-token-x', name: '  Anna   Lena mit langem Namen', color: 0 });
    expect(c.last('seat').me.name).toBe('Anna Lena mi');
  });
  it('tells two people with one name apart', () => {
    const names = [1, 2].map((n) => { const c = client(); c.send({ t: 'join', token: `same-name-${n}`, name: 'Alexandra123', color: n }); return c.last('seat').me.name; });
    expect(new Set(names).size).toBe(2);
    expect(names[1].length).toBeLessThanOrEqual(12);
  });
  it('keeps a seat for ten minutes', () => {
    const h = host();
    player(1).conn.closed();
    now += SEAT_MS - 1; room.sweep();
    expect(h.last('players').players).toHaveLength(1);
    now += 2; room.sweep();
    expect(h.last('players').players).toHaveLength(0);
  });
  it('frees the seat on leave and on kick', () => {
    const h = host();
    const a = player(1), b = player(2);
    a.send({ t: 'leave' });
    h.send({ t: 'kick', id: b.last('seat').me.id });
    expect(h.last('players').players).toHaveLength(0);
    expect(b.last('no-seat')).toBeTruthy();
  });
});

describe('host', () => {
  it('is not displaced by a second screen unless asked', () => {
    const a = host('host-token-1');
    const b = host('host-token-2');
    expect(b.last('host-taken')).toBeTruthy();
    expect(a.last('host-lost')).toBeUndefined();
    b.send({ t: 'host', token: 'host-token-2', takeover: true });
    expect(b.last('host-ok')).toBeTruthy();
    expect(a.last('host-lost')).toBeTruthy();
  });
  it('comes back after a reload even before the old connection closed', () => {
    const a = host();
    player(1);
    const b = host();
    expect(b.last('host-ok')).toBeTruthy();
    expect(b.last('players').players).toHaveLength(1);
    a.conn.closed();
    const c = player(2);
    expect(c.last('host-online').online).toBe(true);
  });
  it('phones hear when the host goes and comes', () => {
    const h = host();
    const p = player(1);
    h.conn.closed();
    expect(p.last('host-online').online).toBe(false);
    host('host-token-2');
    expect(p.last('host-online').online).toBe(true);
  });
  it('hears who needs a view', () => {
    const h = host();
    const p = player(1);
    expect(h.last('joined').id).toBe(p.last('seat').me.id);
  });
});

describe('relay', () => {
  it('sends input to the host and a view to one player only', () => {
    const h = host(), a = player(1), b = player(2);
    a.send({ t: 'input', d: { x: 1 } });
    expect(h.last('input')).toEqual({ t: 'input', id: a.last('seat').me.id, d: { x: 1 } });
    expect(b.last('input')).toBeUndefined();
    h.send({ t: 'view', id: a.last('seat').me.id, d: 'v' });
    expect(a.last('view').d).toBe('v');
    expect(b.last('view')).toBeUndefined();
  });
  it('lets no phone act as the host', () => {
    host();
    const a = player(1), b = player(2);
    a.send({ t: 'view', id: b.last('seat').me.id, d: 'fake' });
    a.send({ t: 'kick', id: b.last('seat').me.id });
    expect(b.last('view')).toBeUndefined();
    expect(b.last('no-seat')).toBeUndefined();
  });
  it('ignores nonsense', () => {
    const h = host();
    const c = client();
    for (const m of ['', '{', 'null', '[]', '{"t":"join"}', '{"t":"join","token":5,"name":{}}', '{"t":"__proto__"}', '{"t":"input"}', '{"t":"join","token":"abcdefghij","name":"A","color":"x"}']) c.send(m);
    expect(h.got.filter((m) => m.t === 'input')).toHaveLength(0);
    expect(c.last('seat').me.color).toBe(0);
  });
});

describe('photos and videos', () => {
  const store = { open: vi.fn(), close: vi.fn(), drop: vi.fn() };
  beforeEach(() => { vi.clearAllMocks(); room = new Room(() => now, store); });

  it('are opened and closed by the big screen alone', () => {
    const h = host();
    store.close.mockClear();
    player(1).send({ t: 'media', open: true });
    expect(store.open).not.toHaveBeenCalled();
    h.send({ t: 'media', open: true });
    expect(store.open).toHaveBeenCalledOnce();
    h.send({ t: 'media', open: false });
    expect(store.close).toHaveBeenCalledOnce();
  });
  it('survive a reload of the big screen, but not another screen', () => {
    host().conn.closed();
    store.close.mockClear();
    host();
    expect(store.close).not.toHaveBeenCalled();
    host('host-token-2', true);
    expect(store.close).toHaveBeenCalledOnce();
  });
  it('go when the big screen stays away', () => {
    host().conn.closed();
    store.close.mockClear();
    now += MEDIA_MS;
    room.sweep();
    expect(store.close).not.toHaveBeenCalled();
    now += 1;
    room.sweep();
    expect(store.close).toHaveBeenCalled();
  });
  it('go with the seat', () => {
    const a = player(1);
    const b = player(2);
    expect(room.seatOf('player-token-1')).toBe(a.last('seat').me.id);
    a.send({ t: 'leave' });
    expect(store.drop).toHaveBeenLastCalledWith(a.last('seat').me.id);
    expect(room.seatOf('player-token-1')).toBeNull();
    b.conn.closed();
    now += SEAT_MS + 1;
    room.sweep();
    expect(store.drop).toHaveBeenLastCalledWith(b.last('seat').me.id);
  });
});
