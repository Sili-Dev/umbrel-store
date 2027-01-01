// What a guest looks like. The big screen builds a figure of it, the phone draws a portrait, so people find themselves.

export const SKIN = ['#ffd9b8', '#f0b98c', '#c98a5c', '#8f5c3c', '#ffe3cf'];
export const HAIR = ['#3a2a22', '#8a5228', '#e0ac48', '#c04f2c', '#d9d7e2', '#23232e'];
export const CLOTHES = ['#3f86f0', '#f0503c', '#2f9a70', '#a374f2', '#ff9a3a', '#ffd23c', '#ff86bc', '#f4f0e4'];
export const STYLES = ['kurz', 'dutt', 'zoepfe', 'muetze', 'glatze'] as const;
export const EXTRAS = ['nichts', 'brille', 'bart', 'schal', 'tasche'] as const;
export interface Look { skin: number; hair: number; wear: number; style: number; extra: number }

export function shuffle<T>(list: T[], rnd: () => number) {
  for (let i = list.length - 1; i > 0; i--) {
    const k = Math.floor(rnd() * (i + 1));
    [list[i], list[k]] = [list[k]!, list[i]!];
  }
  return list;
}
/** No two are the same in what can be told from the sofa: clothes, head and what they wear with it. */
export function looks(n: number, rnd: () => number): Look[] {
  const all: Look[] = [];
  const pick = (k: number) => Math.floor(rnd() * k);
  for (let wear = 0; wear < CLOTHES.length; wear++)
    for (let style = 0; style < STYLES.length; style++)
      for (let extra = 0; extra < EXTRAS.length; extra++) all.push({ wear, style, extra, skin: pick(SKIN.length), hair: pick(HAIR.length) });
  return shuffle(all, rnd).slice(0, n);
}
