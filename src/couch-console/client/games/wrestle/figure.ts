import * as THREE from 'three';
import { pawnHex } from '../../lib/dom.ts';
import { ANIMALS, type P3 } from './animals.ts';
import { onHead, skin } from './body.ts';
import { pulse } from './poses.ts';
import { frameOf, LARGE, P, type Point } from './ragdoll.ts';
import { BONES, bones, restPose, sizes, type Bone } from './rig.ts';
import type { Char } from './chars.ts';
import type { Fighter } from './sim.ts';

const sphere = new THREE.SphereGeometry(1, 22, 16);
const lidShape = new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.33);
const SHAPES = { ball: sphere, cone: new THREE.ConeGeometry(1, 1, 18), box: new THREE.BoxGeometry(1, 1, 1) };
const soft = (color: THREE.ColorRepresentation, roughness = 0.5) => new THREE.MeshStandardMaterial({ color, roughness });

function part(to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, at: P3, scale: P3 | number, turn: P3 = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(...at);
  if (typeof scale === 'number') mesh.scale.setScalar(scale);
  else mesh.scale.set(...scale);
  mesh.rotation.set(...turn);
  mesh.castShadow = true;
  to.add(mesh);
  return mesh;
}

/** Eyes, beaks, horns, teeth: whatever is not soft. Placed in the resting pose. */
function face(c: Char, head: THREE.Group, trunk: THREE.Group) {
  const an = ANIMALS[c.id]!;
  const s = sizes(c);
  const r = s.radius;
  const paints = new Map<string, THREE.Material>();
  const paint = (color: string, rough?: number) => paints.get(color) ?? paints.set(color, soft(color, rough)).get(color)!;
  for (const x of an.hard) {
    const k = x.on === 'head' ? r : 1;
    part(x.on === 'head' ? head : trunk, SHAPES[x.shape], paint(x.color, 0.35), [x.at[0] * k, x.at[1] * k + (x.on === 'head' ? 0 : s.hip), x.at[2] * k], [x.size[0] * k, x.size[1] * k, x.size[2] * k], x.turn);
  }
  const eyes: THREE.Group[] = [];
  const awake: THREE.Object3D[] = [];
  const crosses: THREE.Object3D[] = [];
  const e = an.eyes;
  for (const k of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(e.at[0] * r, e.at[1] * r, e.at[2] * r * k);
    // They look a little outwards.
    eye.rotation.y = -k * 0.35;
    eye.scale.setScalar(e.r * r);
    part(eye, sphere, paint('#ffffff', 0.15), [0, 0, 0], 1);
    const pupil = part(eye, sphere, paint('#17131c', 0.15), [0.62, 0.02, -k * 0.1], [0.46, 0.56, 0.5]);
    const gleam = part(eye, sphere, paint('#ffffff'), [1.02, 0.3, -k * 0.1 + 0.14], 0.13);
    const lid = part(eye, lidShape, paint(e.lid), [0, 0, 0], 1.12, [-k * e.tilt, 0, -0.2]);
    awake.push(pupil, gleam, lid);
    for (const w of [-1, 1]) crosses.push(part(eye, SHAPES.box, paint('#17131c'), [0.95, 0, 0], [0.16, 1.5, 0.3], [w * 0.8, 0, 0]));
    head.add(eye);
    eyes.push(eye);
  }
  if (an.mouth) {
    const m = an.mouth;
    const line = Array.from({ length: 13 }, (_, i) => {
      const w = (i / 6 - 1) * m.wide;
      const [x, y, z] = onHead(c, m.y + m.smile * (i / 6 - 1) ** 2, w);
      return new THREE.Vector3(x, y - s.crown, z);
    });
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 32, 0.05 * r, 6), paint(m.color));
    head.add(tube);
  }
  return { eyes, awake, crosses, size: e.r * r };
}

/** The fur, and over it the wrestling suit in the colour of the player. */
function suit(c: Char, tint: THREE.Color) {
  const s = sizes(c);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  const trim = tint.clone().lerp(new THREE.Color('#ffffff'), 0.75);
  m.onBeforeCompile = (p) => {
    Object.assign(p.uniforms, { uTint: { value: tint }, uTrim: { value: trim }, uBody: { value: new THREE.Vector4(s.hip, s.chest, s.shoulder, s.g) } });
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    p.fragmentShader = p.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nuniform vec3 uTint;\nuniform vec3 uTrim;\nuniform vec4 uBody;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float hip = uBody.x, chest = uBody.y, g = uBody.w;
          float z = abs(vRest.z);
          // Below the arms, and not on the tail.
          float trunk = step(z, uBody.z + 0.13) * step(-0.33 * g, vRest.x) * step(vRest.y, chest + 0.24);
          float neckline = chest - 0.13 + smoothstep(0.03, 0.12, z / g) * 0.08;
          float straps = 1.0 - smoothstep(0.045, 0.055, abs(z - 0.125 * g));
          float low = hip - 0.17 + z * 0.12;
          float body = step(low, vRest.y) * max(step(vRest.y, neckline), straps);
          float edge = max(step(vRest.y, low + 0.045), step(neckline - 0.045, vRest.y) * (1.0 - straps));
          float belt = 1.0 - smoothstep(0.042, 0.05, abs(vRest.y - hip - 0.1));
          vec3 cloth = mix(uTint, uTrim, max(edge, belt));
          diffuseColor.rgb = mix(diffuseColor.rgb, cloth, trunk * body);
          float wrist = uBody.z + 0.36;
          float band = 1.0 - smoothstep(0.05, 0.06, abs(z - wrist));
          float isArm = step(chest - 0.25, vRest.y) * step(vRest.y, chest + 0.2) * step(-0.24, vRest.x) * step(vRest.x, 0.24);
          diffuseColor.rgb = mix(diffuseColor.rgb, uTint, band * isArm);
        }`);
  };
  return m;
}

const v = (p: P3) => new THREE.Vector3(...p);

/** What one sees of an animal, in any game. */
type Seen = Pick<Fighter, 'body' | 'state' | 'heading'> & { who: { id: number }; act: { move: string; t: number } | null };

/** A fighter as one sees it: a skin over the body that the rules move about. */
export class Figure {
  group = new THREE.Group();
  private c: Char;
  private rest: Record<Bone, [P3, P3]>;
  private bones = BONES.map(() => new THREE.Bone());
  private headAt = new THREE.Vector3();
  private face: ReturnType<typeof face>;
  private head = new THREE.Group();
  private trunk = new THREE.Group();
  private stars = new THREE.Group();
  private tongue: THREE.Group;
  private scale = LARGE;
  private flash = 0;
  private body: THREE.SkinnedMesh;
  private skinMat: THREE.MeshStandardMaterial;
  /** Where the right hand is, for what it holds. */
  hand = new THREE.Object3D();

  constructor(c: Char, color: number | string) {
    this.c = c;
    const tint = new THREE.Color(typeof color === 'number' ? pawnHex(color) : color);
    this.skinMat = suit(c, tint);
    this.rest = bones(c, restPose(c), [0, 0, 1]);
    const inverse = BONES.map((n) => new THREE.Matrix4().makeTranslation(...this.rest[n][0]).invert());
    this.body = new THREE.SkinnedMesh(skin(c), this.skinMat);
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    this.body.frustumCulled = false;
    for (const b of this.bones) b.matrixAutoUpdate = false;
    this.body.add(...this.bones);
    this.body.bind(new THREE.Skeleton(this.bones, inverse), new THREE.Matrix4());
    this.group.add(this.body, this.hand, this.stars);
    // Bone matrices start at the joint; the clothes are placed relative to that.
    this.face = face(c, this.head, this.trunk);
    this.trunk.position.y = -this.rest.belly[0][1];
    this.bones[BONES.indexOf('skull')]!.add(this.head);
    this.bones[BONES.indexOf('belly')]!.add(this.trunk);
    const star = soft('#ffd02e');
    for (let i = 0; i < 4; i++) part(this.stars, new THREE.OctahedronGeometry(0.1), star, [Math.cos((i * Math.PI) / 2) * 0.45, 0, Math.sin((i * Math.PI) / 2) * 0.45], 1);
    this.tongue = new THREE.Group();
    const pink = soft('#ff6f8e', 0.25);
    part(this.tongue, new THREE.CylinderGeometry(0.075, 0.1, 1, 12).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), pink, [0, 0, 0], 1);
    part(this.tongue, sphere, pink, [1, 0, 0], 0.17);
    this.group.add(this.tongue);
  }

  /** Where the mouth is, or the end of the trunk. */
  mouth(out: THREE.Vector3) {
    const far = this.c.id === 'moni' ? [2.45, -1.15] : [0.95, -0.25];
    return this.head.localToWorld(out.set(far[0]! * sizes(this.c).radius, far[1]! * sizes(this.c).radius, 0));
  }
  /** Something to put on; it is placed in the resting pose, with the feet at 0. */
  wear(o: THREE.Object3D) {
    this.trunk.add(o);
  }
  hit() {
    this.flash = 0.12;
  }
  top(out: THREE.Vector3) {
    return out.copy(this.headAt).setY(this.headAt.y + (sizes(this.c).radius * ANIMALS[this.c.id]!.tall + 0.18) * this.scale);
  }

  /** Puts the skin on the body. `part` is how far the picture is between the last two steps. */
  update(f: Seen, fight: { arena: { deep: number } }, dt: number, time: number, part = 1) {
    const { body } = f;
    this.group.visible = body.at('hipL')[1] > fight.arena.deep - 6;
    if (!this.group.visible) return;
    const s = (this.scale = body.size);
    const at = body.p.map((x, i) => body.was[i]! + (x - body.was[i]!) * part);
    const { hip, chest, up, right, front } = frameOf(at);
    const point = (n: Point) => new THREE.Vector3().fromArray(at, P[n] * 3);
    this.headAt.copy(point('head'));
    const breast = v(chest).addScaledVector(v(up), -0.06 * s);
    const now: Record<Bone, [THREE.Vector3, THREE.Vector3]> = {
      belly: [v(hip), breast],
      neck: [breast, this.headAt],
      skull: [this.headAt, this.headAt.clone().multiplyScalar(2).sub(breast)],
      armL: [point('shoulderL'), point('elbowL')], fistL: [point('elbowL'), point('handL')],
      armR: [point('shoulderR'), point('elbowR')], fistR: [point('elbowR'), point('handR')],
      thighL: [point('hipL'), point('kneeL')], shinL: [point('kneeL'), point('footL')],
      thighR: [point('hipR'), point('kneeR')], shinR: [point('kneeR'), point('footR')],
    };

    // Bones from joint to joint, turned with the torso, stretched where the joints are further apart than at rest.
    const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(front), v(up), v(right)));
    BONES.forEach((n, i) => {
      const rest = v(this.rest[n][1]).sub(v(this.rest[n][0]));
      const dir = now[n][1].clone().sub(now[n][0]);
      const long = n === 'skull' ? 1 : Math.max(0.55, dir.length() / (rest.length() * s || 1));
      const r = rest.clone().normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(r.clone().applyQuaternion(turn), dir.normalize()).multiply(turn);
      const e = long - 1;
      // Longer is thinner, but not much.
      const thin = 1 / Math.sqrt(Math.min(1.6, Math.max(0.8, long)));
      const g = (a: number, b: number) => (a === b ? thin : 0);
      const x = 1 + e - thin;
      const m = new THREE.Matrix4().set(
        s * (g(0, 0) + x * r.x * r.x), s * x * r.x * r.y, s * x * r.x * r.z, 0,
        s * x * r.y * r.x, s * (g(1, 1) + x * r.y * r.y), s * x * r.y * r.z, 0,
        s * x * r.z * r.x, s * x * r.z * r.y, s * (g(2, 2) + x * r.z * r.z), 0, 0, 0, 0, 1);
      const b = this.bones[i]!;
      b.matrix.makeRotationFromQuaternion(q).multiply(m).setPosition(now[n][0]);
      b.matrixWorldNeedsUpdate = true;
      if (n === 'fistR') {
        this.hand.position.copy(now[n][1]);
        this.hand.quaternion.copy(turn);
        this.hand.scale.setScalar(s);
      }
    });

    const asleep = f.state === 'ko';
    for (const x of this.face.awake) x.visible = !asleep;
    for (const x of this.face.crosses) x.visible = asleep;
    // They blink.
    for (const e of this.face.eyes) e.scale.y = this.face.size * (!asleep && (time + f.who.id * 0.7) % 3.4 < 0.1 ? 0.12 : 1);
    this.stars.visible = asleep;
    this.top(this.stars.position);
    this.stars.rotation.y = time * 5;
    this.tongue.visible = f.act?.move === 'zunge';
    if (f.act?.move === 'zunge') {
      const k = pulse(f.act.t, 0.12, 0.17, 0.3);
      this.mouth(this.tongue.position);
      this.tongue.rotation.y = -f.heading;
      const long = Math.max(0.01, 5.6 * k);
      this.tongue.children[0]!.scale.set(long, s, s);
      this.tongue.children[1]!.position.x = long;
      this.tongue.children[1]!.scale.setScalar(0.17 * s);
    }
    this.flash = Math.max(0, this.flash - dt);
    this.skinMat.emissive.setScalar(this.flash > 0 ? 0.55 : 0);
  }
}
