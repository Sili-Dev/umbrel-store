import * as THREE from 'three';
import { ball, box, hoop, limb, melt, put, rod, tube, turned } from '../kutter/parts.ts';
import { P } from './food.ts';
import type { GuestKind } from './guests.ts';

const SKIN = ['#ffd9b8', '#f0b98c', '#c98a5c', '#8f5c3c', '#ffe3cf'];
const HAIR = ['#3a2a22', '#7a4a26', '#d9a441', '#b8452a', '#20202a', '#9a9aa4'];
const CLOTHES = ['#4f97ff', '#ff5a47', '#35a37a', '#b086ff', '#ff963a', '#2f6a8a', '#ff8cc0', '#a5b93f'];

export type Person = ReturnType<typeof person>;
/** A guest: looks to +x, stands on 0, about a metre and a bit tall. */
/** `n` is the place in the group: the bride comes first; whoever has birthday is -1. */
export function person(kind: GuestKind | 'amt' | 'kalle' | 'klaus', look: number, n = 0) {
  const group = new THREE.Group();
  const up = limb(group);
  const pick = (l: string[], k: number) => l[Math.floor(look / k) % l.length]!;
  const skin = P(pick(SKIN, 1), 0.75);
  const hair = P(kind === 'oma' ? '#e4e2ee' : pick(HAIR, 7));
  const bride = kind === 'paar' && n === 0;
  // At a wedding every other one wears a dress.
  const gown = bride || (kind === 'feier' && look % 2 === 0);
  const wear = P({ paar: bride ? '#ffffff' : '#20222e', feier: gown ? pick(['#ff9ab8', '#8fd0c0', '#ffc46a', '#b9a2ee'], 3) : pick(['#2b3648', '#4a3a5a', '#33506a'], 3), rot: '#e0322a', blau: '#2a62d8', amt: '#8d9499', kalle: '#1c1c26', klaus: '#19a5b8', normal: pick(CLOTHES, 3), influencer: '#ff5fb0', oma: '#8a6bb8', eilig: '#2b3648', kritiker: '#3a2f3a', party: pick(['#19e0c8', '#ffe53a', '#ff4fd8'], 3), kind: pick(['#ff5a47', '#35b8e0', '#ffc928', '#6cc04a', '#b086ff'], 3), eltern: pick(['#7f8f9f', '#9a8a76', '#5f7f78'], 3) }[kind]);
  const ink = P('#17131c', 0.3);
  if (gown) turned([[0, 0.06], [bride ? 0.42 : 0.33, 0.06], [bride ? 0.36 : 0.28, 0.2], [0.24, 0.42], [0.21, 0.56], [0.12, 0.7], [0, 0.72]], wear, up, 22);
  else turned([[0, 0.22], [0.2, 0.22], [0.25, 0.34], [0.23, 0.56], [0.12, 0.7], [0, 0.72]], wear, up, 20);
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
  } else if (kind === 'paar') {
    if (bride) {
      ball(0.24, hair, -0.045, 0.985, 0, up, 0.98, 0.9, 1.04);
      ball(0.12, hair, -0.17, 1.12, 0, up);
      // A veil down to the floor, held by a crown of flowers.
      const veil = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, roughness: 0.9 });
      put(new THREE.CylinderGeometry(0.24, 0.46, 1.05, 18, 1, true, Math.PI, Math.PI), veil, -0.08, 0.66, 0, up);
      for (let i = 0; i < 9; i++) ball(0.045, P(i % 2 ? '#ffb3cb' : '#ffffff'), -0.02 + Math.cos(i * 0.7) * 0.2, 1.15, Math.sin(i * 0.7) * 0.2, up);
      for (let i = 0; i < 7; i++) ball(0.065, P(['#f0628f', '#ffffff', '#ffb3cb'][i % 3]!), 0.33 + Math.cos(i * 0.9) * 0.07, 0.52 + (i % 2) * 0.05, Math.sin(i * 0.9) * 0.09, up);
    } else {
      rod(0.16, 0.165, 0.27, ink, -0.02, 1.26, 0, up);
      rod(0.165, 0.165, 0.05, P('#f0628f'), -0.02, 1.15, 0, up);
      rod(0.27, 0.27, 0.03, ink, -0.02, 1.12, 0, up);
      box(0.05, 0.28, 0.15, P('#ffffff'), 0.205, 0.52, 0, up, 0.02);
      for (const s of [-1, 1]) ball(0.05, P('#f0628f'), 0.22, 0.65, s * 0.055, up, 0.7, 0.8, 1.2);
      ball(0.045, P('#ffffff'), 0.2, 0.55, 0.15, up);
    }
  } else if (kind === 'feier') {
    ball(0.24, hair, -0.045, 0.985, 0, up, 0.98, 0.9, 1.04);
    if (gown) {
      rod(0.31, 0.31, 0.03, wear, -0.03, 1.12, 0, up, 24).rotation.x = 0.18;
      ball(0.17, wear, -0.03, 1.13, 0, up, 1, 0.75, 1);
      for (const s of [-1, 1]) ball(0.07, P('#ffffff'), 0.1, 1.17, s * 0.09 + 0.08, up);
    } else {
      box(0.05, 0.26, 0.13, P('#ffffff'), 0.205, 0.53, 0, up, 0.02);
      for (const s of [-1, 1]) ball(0.05, P(pick(['#ff5fb0', '#ffc928', '#35c0b0'], 5)), 0.22, 0.65, s * 0.055, up, 0.7, 0.8, 1.2);
      ball(0.05, P('#f0628f'), 0.2, 0.55, 0.15, up);
    }
  } else if (kind === 'rot' || kind === 'blau') {
    const white = P('#ffffff');
    // Stripes, a scarf, and something on the head that cannot be washed.
    for (const y of [0.34, 0.5]) hoop(0.235, 0.032, white, 0, y, 0, up).rotation.x = Math.PI / 2;
    for (let i = 0; i < 10; i++) ball(0.06, i % 2 ? white : wear, Math.cos(i * 0.628) * 0.17, 0.7, Math.sin(i * 0.628) * 0.17, up);
    for (let i = 0; i < 4; i++) box(0.05, 0.08, 0.11, i % 2 ? white : wear, 0.24, 0.62 - i * 0.075, 0.11, up, 0.015);
    if (style % 2) {
      put(new THREE.SphereGeometry(0.26, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), wear, -0.02, 0.99, 0, up);
      rod(0.265, 0.265, 0.06, white, -0.02, 1.0, 0, up, 20);
      for (const s of [-1, 1]) put(new THREE.ConeGeometry(0.06, 0.26, 9), white, -0.02, 1.2, s * 0.25, up).rotation.x = s * 0.45;
    } else {
      put(new THREE.SphereGeometry(0.255, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), wear, -0.03, 1.0, 0, up);
      rod(0.265, 0.265, 0.07, white, -0.03, 1.01, 0, up, 20);
      ball(0.1, white, -0.03, 1.3, 0, up);
    }
    for (const s of [-1, 1]) ball(0.05, wear, 0.19, 0.84, s * 0.13, up, 0.5, 0.7, 1);
  } else if (kind === 'kind') {
    ball(0.24, hair, -0.045, 0.985, 0, up, 0.98, 0.9, 1.04);
    if (look % 2) for (const s of [-1, 1]) ball(0.1, hair, -0.08, 0.98, s * 0.27, up, 0.9, 1.3, 0.9);
    // Pointed hats, except for whoever it is all about.
    if (n < 0) {
      const gold = P('#ffc928', 0.3);
      rod(0.2, 0.19, 0.1, gold, -0.02, 1.2, 0, up, 20);
      for (let i = 0; i < 7; i++) put(new THREE.ConeGeometry(0.06, 0.17, 6), gold, -0.02 + Math.cos(i * 0.9) * 0.16, 1.32, Math.sin(i * 0.9) * 0.16, up);
      box(0.03, 0.2, 0.17, P('#ffffff'), 0.225, 0.48, 0, up, 0.02);
      // A seven, in case somebody has not heard yet.
      box(0.02, 0.025, 0.09, P('#e0322a'), 0.246, 0.54, 0, up, 0.004);
      box(0.02, 0.13, 0.025, P('#e0322a'), 0.246, 0.48, 0.015, up, 0.004).rotation.x = 0.35;
    } else {
      const [a, b] = [P(pick(['#ff5fb0', '#35c0b0', '#ffe53a', '#4f97ff'], 5)), P('#ffffff')];
      put(new THREE.ConeGeometry(0.17, 0.42, 16), a, -0.02, 1.36, 0, up);
      hoop(0.115, 0.02, b, -0.02, 1.3, 0, up).rotation.x = Math.PI / 2;
      ball(0.06, b, -0.02, 1.58, 0, up);
    }
    // Chocolate. Probably.
    ball(0.045, P('#6a3a1e'), 0.225, 0.81, 0.07, up, 0.4, 0.6, 1);
  } else if (kind === 'eltern') {
    ball(0.24, hair, -0.045, 0.985, 0, up, 0.98, 0.9, 1.04);
    if (look % 2) ball(0.12, hair, -0.17, 1.13, 0, up);
    // Awake since five.
    for (const s of [-1, 1]) ball(0.035, P('#a98a9a'), 0.21, 0.885, s * 0.09, up, 0.5, 0.45, 1.2);
    // A small rucksack that belongs to somebody else, and the mug that keeps them alive.
    box(0.17, 0.32, 0.3, P(pick(['#ff8cc0', '#6cc04a', '#ffc928'], 5)), -0.27, 0.5, 0, up, 0.06);
    for (const s of [-1, 1]) ball(0.06, P('#ffffff'), -0.34, 0.68, s * 0.1, up);
    rod(0.05, 0.045, 0.11, P('#ffffff'), 0.29, 0.45, 0.2, up, 12);
  } else if (kind === 'kalle') {
    // Shoulders like a wardrobe, and just as talkative.
    ball(0.21, wear, 0, 0.56, 0, up, 0.95, 0.75, 1.55);
    box(0.04, 0.24, 0.13, P('#ffffff'), 0.2, 0.55, 0, up, 0.02);
    box(0.03, 0.2, 0.05, ink, 0.225, 0.53, 0, up, 0.01);
    for (const s of [-1, 1]) box(0.05, 0.075, 0.15, ink, 0.22, 0.95, s * 0.085, up, 0.02);
    box(0.03, 0.025, 0.4, ink, 0.2, 0.97, 0, up, 0.005);
    tube([new THREE.Vector3(0, 0.9, 0.24), new THREE.Vector3(-0.06, 0.82, 0.24), new THREE.Vector3(-0.02, 0.76, 0.2), new THREE.Vector3(-0.06, 0.68, 0.16)], 0.014, P('#ffffff'), up);
    box(0.03, 0.09, 0.2, P('#ffd23c', 0.4), 0.17, 0.6, 0.24, up, 0.01);
    ball(0.07, P('#3a2a22'), 0.2, 0.74, 0, up, 0.6, 0.9, 1.1);
  } else if (kind === 'klaus') {
    // A shirt with flowers, a captain's cap, and a microphone he has brought himself.
    for (let i = 0; i < 12; i++) ball(0.045, P(['#ffe53a', '#ff5fb0', '#ffffff'][i % 3]!), Math.cos(i * 0.9) * 0.235, 0.36 + (i % 4) * 0.07, Math.sin(i * 0.9) * 0.235, up, 0.8, 1, 0.8);
    for (let i = 0; i < 11; i++) ball(0.05, P(i % 2 ? '#ff5fb0' : '#ffc928'), Math.cos(i * 0.571) * 0.17, 0.68, Math.sin(i * 0.571) * 0.17, up);
    ball(0.075, P('#e0322a', 0.4), 0.25, 0.87, 0, up);
    for (const s of [-1, 1]) ball(0.075, P('#d9d9e0'), 0.2, 0.8, s * 0.07, up, 0.6, 0.6, 1.2);
    rod(0.26, 0.22, 0.09, P('#ffffff'), -0.02, 1.19, 0, up, 22);
    rod(0.235, 0.235, 0.06, P('#1f3f6a'), -0.02, 1.1, 0, up, 22);
    box(0.16, 0.025, 0.28, ink, 0.24, 1.08, 0, up, 0.01);
    ball(0.045, P('#ffd23c', 0.3), 0.22, 1.13, 0, up);
    rod(0.025, 0.02, 0.2, ink, 0.34, 0.68, 0.12, up, 8).rotation.z = -0.5;
    ball(0.055, P('#c3ced6', 0.3), 0.29, 0.79, 0.12, up);
  } else if (kind === 'amt') {
    // A vest, a cap, a clipboard. He is prepared.
    turned([[0.262, 0.3], [0.268, 0.4], [0.25, 0.56], [0.15, 0.69]], new THREE.MeshStandardMaterial({ color: '#e4ff2a', emissive: '#8aa000', emissiveIntensity: 0.5, side: THREE.DoubleSide }), up, 20);
    hoop(0.262, 0.022, P('#ffffff', 0.2), 0, 0.42, 0, up).rotation.x = Math.PI / 2;
    ball(0.235, hair, -0.05, 0.97, 0, up, 0.98, 0.85, 1.03);
    rod(0.27, 0.23, 0.1, P('#1f3f6a'), -0.02, 1.16, 0, up, 22);
    rod(0.24, 0.24, 0.05, ink, -0.02, 1.09, 0, up, 22);
    box(0.16, 0.025, 0.3, ink, 0.25, 1.08, 0, up, 0.01);
    ball(0.04, P('#ffd23c', 0.3), 0.23, 1.17, 0, up);
    for (const s of [-1, 1]) hoop(0.06, 0.013, ink, 0.24, 0.94, s * 0.085, up).rotation.y = Math.PI / 2;
    box(0.13, 0.05, 0.02, ink, 0.24, 0.83, 0, up, 0.01).rotation.y = Math.PI / 2;
    box(0.04, 0.36, 0.28, P('#a5682f'), 0.38, 0.62, 0, up, 0.02).rotation.z = 0.5;
    box(0.03, 0.29, 0.23, P('#ffffff'), 0.36, 0.63, 0, up, 0.01).rotation.z = 0.5;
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

/** Heats the castle kitchen. His head lies on the hearth and looks at the crew; the rest of him did not fit in. Stands on the floor of the hearth. */
export function dragonModel(top: number) {
  const group = new THREE.Group();
  const [skin, dark, belly, horn, white, ink] = [P('#4aa85a', 0.55), P('#2f7a44', 0.6), P('#ffe08a', 0.7), P('#fff0d0', 0.4), P('#ffffff', 0.3), P('#17131c')];
  // Outside, behind the wall
  const back = limb(group, 0, 0, -2.5);
  ball(1, skin, 0, 0.75, 0, back, 1.7, 1, 0.95);
  for (let i = 0; i < 6; i++) put(new THREE.ConeGeometry(0.2, 0.42, 4), P('#ff9a3c'), -1.3 + i * 0.52, 1.62 + Math.sin(i * 0.63) * 0.22, 0, back);
  const wings = [-1, 1].map((s) => {
    const w = limb(group, s * 0.9, 1.6, -2.2);
    const f = new THREE.Shape();
    f.moveTo(0, 0);
    f.lineTo(s * 1.1, 1.15);
    f.quadraticCurveTo(s * 1.7, 0.95, s * 2.4, 0.5);
    f.quadraticCurveTo(s * 1.9, 0.45, s * 1.75, 0.05);
    f.quadraticCurveTo(s * 1.35, 0.25, s * 1.05, -0.15);
    f.quadraticCurveTo(s * 0.6, 0.1, 0, -0.2);
    put(new THREE.ExtrudeGeometry(f, { depth: 0.05, bevelEnabled: false }), P('#ffb35a', 0.8), 0, 0, 0, w);
    tube([new THREE.Vector3(0, 0, 0.03), new THREE.Vector3(s * 0.6, 0.7, 0.03), new THREE.Vector3(s * 1.1, 1.15, 0.03), new THREE.Vector3(s * 2.4, 0.5, 0.03)], 0.06, dark, w);
    return w;
  });
  tube([new THREE.Vector3(0, 0.9, -2.1), new THREE.Vector3(0, 1.95, -1.5), new THREE.Vector3(0, 2.05, -0.9), new THREE.Vector3(0, 1.45, -0.42)], 0.3, skin, group);
  for (let i = 0; i < 3; i++) put(new THREE.ConeGeometry(0.12, 0.26, 4), P('#ff9a3c'), 0, 2.37 - i * 0.05, -1.55 + i * 0.36, group);
  const head = limb(group, 0, top + 0.5, -0.3);
  ball(0.4, skin, 0, 0.1, 0, head, 1.05, 0.9, 1);
  ball(0.3, skin, 0, -0.03, 0.42, head, 1.12, 0.62, 1.05);
  for (const s of [-1, 1]) {
    ball(0.09, dark, s * 0.15, 0.1, 0.64, head, 1, 0.8, 1);
    ball(0.045, ink, s * 0.15, 0.12, 0.71, head);
    const h = put(new THREE.ConeGeometry(0.085, 0.42, 10), horn, s * 0.24, 0.52, -0.12, head);
    h.rotation.set(-0.4, 0, -s * 0.35);
    put(new THREE.ConeGeometry(0.13, 0.4, 4), P('#ff9a3c'), s * 0.5, 0.1, -0.08, head).rotation.z = -s * 1.3;
  }
  const eyes = limb(head, 0, 0.3, 0.24);
  for (const s of [-1, 1]) {
    ball(0.135, white, s * 0.18, 0, 0, eyes);
    ball(0.065, ink, s * 0.165, 0.01, 0.1, eyes, 0.7, 1.2, 0.7);
  }
  /** Turned down when he is hungry. */
  const lids = limb(head, 0, 0.33, 0.24);
  for (const s of [-1, 1]) put(new THREE.SphereGeometry(0.15, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), dark, s * 0.18, 0, 0, lids);
  const jaw = limb(head, 0, -0.14, 0.1);
  ball(0.27, belly, 0, -0.03, 0.3, jaw, 1.1, 0.36, 1.05);
  for (const s of [-1, 1]) put(new THREE.ConeGeometry(0.04, 0.11, 6), white, s * 0.2, 0.09, 0.5, jaw);
  // Table manners.
  const bib = put(new THREE.CircleGeometry(0.27, 20), P('#fffaf0', 0.9), 0, -0.36, 0.3, head);
  bib.rotation.x = -0.35;
  put(new THREE.CircleGeometry(0.08, 14), P('#e8392a'), 0, -0.36, 0.315, head).rotation.x = -0.35;
  melt(group);
  return { group, head, eyes, lids, jaw, wings, back };
}
