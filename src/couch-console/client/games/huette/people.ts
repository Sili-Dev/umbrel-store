import * as THREE from 'three';
import { ball, box, hoop, limb, melt, put, rod, turned } from '../kutter/parts.ts';
import { P } from './food.ts';
import type { GuestKind } from './guests.ts';

const SKIN = ['#ffd9b8', '#f0b98c', '#c98a5c', '#8f5c3c', '#ffe3cf'];
const HAIR = ['#3a2a22', '#7a4a26', '#d9a441', '#b8452a', '#20202a', '#9a9aa4'];
const CLOTHES = ['#4f97ff', '#ff5a47', '#35a37a', '#b086ff', '#ff963a', '#2f6a8a', '#ff8cc0', '#a5b93f'];

export type Person = ReturnType<typeof person>;
/** A guest: looks to +x, stands on 0, about a metre and a bit tall. */
export function person(kind: GuestKind, look: number) {
  const group = new THREE.Group();
  const up = limb(group);
  const pick = (l: string[], k: number) => l[Math.floor(look / k) % l.length]!;
  const skin = P(pick(SKIN, 1), 0.75);
  const hair = P(kind === 'oma' ? '#e4e2ee' : pick(HAIR, 7));
  const wear = P({ normal: pick(CLOTHES, 3), influencer: '#ff5fb0', oma: '#8a6bb8', eilig: '#2b3648', kritiker: '#3a2f3a', party: pick(['#19e0c8', '#ffe53a', '#ff4fd8'], 3) }[kind]);
  const ink = P('#17131c', 0.3);
  turned([[0, 0.22], [0.2, 0.22], [0.25, 0.34], [0.23, 0.56], [0.12, 0.7], [0, 0.72]], wear, up, 20);
  ball(0.235, skin, 0.01, 0.9, 0, up, 1, 0.98, 1);
  ball(0.05, skin, 0.24, 0.87, 0, up);
  const eyes = limb(up, 0.2, 0.94, 0);
  for (const s of [-1, 1]) ball(0.032, ink, 0.01, 0, s * 0.085, eyes, 0.7, 1.25, 1);
  // Hair
  const style = Math.floor(look / 11) % 4;
  if (kind === 'oma') {
    ball(0.24, hair, -0.04, 0.97, 0, up, 1, 0.95, 1.04);
    ball(0.12, hair, -0.12, 1.2, 0, up);
    for (const s of [-1, 1]) hoop(0.06, 0.012, P('#c9a13a', 0.3), 0.235, 0.93, s * 0.085, up).rotation.y = Math.PI / 2;
    box(0.12, 0.16, 0.22, P('#c0447a'), 0.05, 0.42, 0.34, up, 0.03);
  } else if (kind === 'kritiker') {
    rod(0.17, 0.18, 0.2, ink, -0.02, 1.2, 0, up);
    rod(0.29, 0.29, 0.03, ink, -0.02, 1.11, 0, up);
    for (const s of [-1, 1]) ball(0.07, ink, 0.24, 0.82, s * 0.05, up, 0.6, 0.35, 1.2).rotation.x = s * 0.35;
    hoop(0.055, 0.01, P('#d9b23a', 0.3), 0.24, 0.94, 0.09, up).rotation.y = Math.PI / 2;
  } else if (kind === 'eilig') {
    ball(0.235, hair, -0.05, 0.98, 0, up, 0.98, 0.88, 1.03);
    box(0.03, 0.26, 0.07, P('#ff5a47'), 0.225, 0.5, 0, up, 0.01).rotation.z = 0.12;
    box(0.3, 0.2, 0.09, P('#7a4a26'), 0.02, 0.3, -0.36, up, 0.03);
  } else if (kind === 'influencer') {
    ball(0.25, P('#ffd45a'), -0.05, 0.97, 0, up, 1, 0.95, 1.05);
    for (const s of [-1, 1]) ball(0.11, P('#ffd45a'), -0.1, 0.72, s * 0.19, up, 0.8, 1.7, 0.8);
    for (const s of [-1, 1]) ball(0.075, P('#17131c', 0.15), 0.215, 0.95, s * 0.09, up, 0.4, 0.8, 1.05);
    // Never without it.
    rod(0.012, 0.012, 0.34, P('#dfe6ee', 0.3), 0.32, 0.72, 0.3, up, 6).rotation.z = -0.7;
    box(0.03, 0.2, 0.12, ink, 0.44, 0.86, 0.3, up, 0.02);
    box(0.012, 0.17, 0.1, P('#8fe3ff', 0.2), 0.424, 0.86, 0.3, up, 0.01);
  } else if (kind === 'party') {
    for (let i = 0; i < 5; i++) put(new THREE.ConeGeometry(0.065, 0.26, 7), P(['#19e0c8', '#ff4fd8', '#ffe53a'][Math.floor(look / 5) % 3]!), 0.14 - i * 0.085, 1.17 - Math.abs(i - 1.5) * 0.03, 0, up).rotation.z = i * 0.28 - 0.4;
    for (const s of [-1, 1]) hoop(0.065, 0.016, P('#b8ff3a', 0.2), 0.235, 0.94, s * 0.085, up).rotation.y = Math.PI / 2;
  } else {
    ball(0.24, hair, -0.045, 0.985, 0, up, 0.98, 0.9, 1.04);
    if (style === 0) ball(0.1, hair, -0.2, 1.12, 0, up);
    if (style === 1) for (const s of [-1, 1]) ball(0.09, hair, -0.02, 0.9, s * 0.25, up, 1, 1.5, 0.8);
    if (style === 2) {
      put(new THREE.SphereGeometry(0.25, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), wear, -0.03, 1.0, 0, up);
      box(0.18, 0.025, 0.26, wear, 0.26, 1.02, 0, up, 0.01);
    }
    if (style === 3) for (const s of [-1, 1]) hoop(0.06, 0.012, ink, 0.235, 0.935, s * 0.085, up).rotation.y = Math.PI / 2;
  }
  const arms = [-1, 1].map((s) => {
    const a = limb(up, 0.02, 0.62, s * 0.22);
    ball(0.065, wear, 0, -0.1, 0, a, 1, 2, 1);
    ball(0.06, skin, 0, -0.25, 0, a);
    return a;
  });
  const feet = [-1, 1].map((s) => {
    const f = limb(group, 0, 0, s * 0.1);
    rod(0.05, 0.05, 0.22, P('#3a4456'), 0, 0.14, 0, f, 8);
    // One of the night owls has lost a shoe.
    ball(0.075, kind === 'party' && s > 0 ? skin : ink, 0.03, 0.04, 0, f, 1.4, 0.6, 1);
    return f;
  });
  melt(group);
  return { group, up, eyes, arms, feet };
}

/** Rosi, the house bull. Looks to +x. */
export function bullModel() {
  const group = new THREE.Group();
  const up = limb(group);
  const [fur, dark, horn] = [P('#7a4630'), P('#4a2a1e'), P('#fff0d0', 0.4)];
  ball(0.42, fur, -0.1, 0.72, 0, up, 1.45, 0.95, 0.9);
  ball(0.38, dark, 0.28, 0.85, 0, up, 1, 1, 0.95);
  const head = limb(up, 0.62, 0.82, 0);
  ball(0.27, fur, 0.05, 0, 0, head, 1.1, 0.95, 0.9);
  ball(0.17, P('#e8b49a'), 0.3, -0.09, 0, head, 0.8, 0.75, 1.1);
  for (const s of [-1, 1]) {
    ball(0.035, dark, 0.42, -0.08, s * 0.07, head);
    ball(0.05, P('#ffffff'), 0.22, 0.09, s * 0.12, head);
    ball(0.028, P('#17131c'), 0.26, 0.09, s * 0.12, head);
    ball(0.1, fur, -0.05, 0.08, s * 0.28, head, 0.6, 0.5, 1.3);
    const h = put(new THREE.ConeGeometry(0.055, 0.34, 10), horn, 0.02, 0.26, s * 0.26, head);
    h.rotation.x = s * 0.5;
  }
  hoop(0.07, 0.016, P('#ffd23c', 0.25), 0.44, -0.17, 0, head).rotation.y = Math.PI / 2;
  // A bow, because she is a lady.
  for (const s of [-1, 1]) ball(0.1, P('#ff5fb0'), -0.02, 0.27, s * 0.09, head, 0.6, 0.8, 1.1);
  const legs = [[0.3, 1], [0.3, -1], [-0.5, 1], [-0.5, -1]].map(([x, s]) => {
    const l = limb(group, x!, 0.42, s! * 0.22);
    rod(0.09, 0.07, 0.36, fur, 0, -0.16, 0, l, 10);
    rod(0.08, 0.09, 0.09, dark, 0, -0.37, 0, l, 10);
    return l;
  });
  const tail = limb(up, -0.7, 0.85, 0);
  rod(0.02, 0.03, 0.42, fur, -0.1, -0.14, 0, tail, 6).rotation.z = -0.6;
  ball(0.06, dark, -0.24, -0.34, 0, tail);
  melt(group);
  return { group, up, head, legs, tail };
}
