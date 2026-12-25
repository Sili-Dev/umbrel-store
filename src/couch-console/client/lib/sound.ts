import { local } from './store.ts';

// Sound of the big screen. Browsers keep a page silent until someone clicks or presses a key
// on it, and the games are started from the phones: so this may have to wait for a while.

export interface Desk {
  ctx: AudioContext;
  fx: GainNode;
  music: GainNode;
}

let desk: Desk | null = null;
let main: GainNode;
let broken = false;
let muted = local.get('cc-muted') === '1';
const watchers = new Set<() => void>();
const tell = () => watchers.forEach((f) => f());

function open() {
  if (desk || broken) return;
  try {
    const ctx = new AudioContext();
    main = new GainNode(ctx, { gain: muted ? 0 : 1 });
    // Eight animals at once must not crackle.
    const limit = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 12, knee: 8, attack: 0.003, release: 0.2 });
    main.connect(limit).connect(ctx.destination);
    const fx = new GainNode(ctx, { gain: 0.8 });
    const music = new GainNode(ctx, { gain: 0.4 });
    fx.connect(main);
    music.connect(main);
    desk = { ctx, fx, music };
    ctx.addEventListener('statechange', tell);
  } catch {
    // No sound on this device; the games work without.
    broken = true;
  }
}
function wake() {
  open();
  if (desk && desk.ctx.state !== 'running') void desk.ctx.resume().catch(() => {});
}
for (const e of ['pointerup', 'click', 'keydown']) addEventListener(e, wake, true);

export const sound = {
  /** Null while nothing can be heard. What is played before that would come all at once later. */
  get desk(): Desk | null {
    return desk?.ctx.state === 'running' ? desk : null;
  },
  get state(): 'none' | 'locked' | 'muted' | 'on' {
    return broken ? 'none' : desk?.ctx.state !== 'running' ? 'locked' : muted ? 'muted' : 'on';
  },
  /** Tries without a click; works if there was one earlier or the browser is set to allow it. */
  wake,
  toggle() {
    muted = !muted;
    local.set('cc-muted', muted ? '1' : null);
    if (desk) main.gain.setTargetAtTime(muted ? 0 : 1, desk.ctx.currentTime, 0.02);
    tell();
  },
  /** Returns how to stop watching. */
  watch(f: () => void) {
    watchers.add(f);
    return () => void watchers.delete(f);
  },
};
