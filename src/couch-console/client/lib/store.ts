const memory = new Map<string, string>();

/** Browser storage that never throws (private mode, full, switched off). */
function wrap(kind: 'localStorage' | 'sessionStorage') {
  return {
    get(key: string): string | null {
      try {
        return window[kind].getItem(key) ?? memory.get(key) ?? null;
      } catch {
        return memory.get(key) ?? null;
      }
    },
    set(key: string, value: string | null) {
      try {
        if (value === null) window[kind].removeItem(key);
        else window[kind].setItem(key, value);
        memory.delete(key);
      } catch {
        if (value === null) memory.delete(key);
        else memory.set(key, value);
      }
    },
  };
}
/** Stays on this device. */
export const local = wrap('localStorage');
/** Stays in this tab, also through a reload. */
export const tab = wrap('sessionStorage');

/** A secret this device or tab is recognised by. Works without HTTPS, unlike crypto.randomUUID. */
export function token(store: typeof local, key: string) {
  let t = store.get(key);
  if (!t) {
    t = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    store.set(key, t);
  }
  return t;
}
