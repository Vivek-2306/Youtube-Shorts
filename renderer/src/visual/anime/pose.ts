// Body language for VRM characters. A pose says where the hands go; the arms are solved from that (two-bone IK),
// so poses can be blended freely. Units: arm lengths from the shoulder, x = outward, y = up, z = forward.
import * as THREE from 'three';
import type {VRM} from '@pixiv/three-vrm';

type V3 = [number, number, number];
export type Hand = {at: V3; pole: V3; f?: V3; n?: V3; curl: number; index?: number}; // f = where the fingers point, n = where the palm faces
export type Pose = {L: Hand; R: Hand; spine: V3; head: V3; eyes: [number, number]; y: number; legs: [number, number, number, number]; face: Record<string, number>};

const POLE: V3 = [0.35, -0.5, -0.8];
const hang = (): Hand => ({at: [0.2, -0.95, 0.1], pole: POLE, f: [0.05, -1, 0.12], n: [-1, 0, 0.1], curl: 0.35});
const base = (t: number): Pose => {
  const b = Math.sin(t * 1.9);
  return {L: hang(), R: hang(), spine: [0.01 * b, 0.02 * Math.sin(t * 0.7), 0.012 * Math.sin(t * 0.9)], head: [0.02 * Math.sin(t * 1.1), 0.04 * Math.sin(t * 0.6), 0.02 * Math.sin(t * 0.8)], eyes: [0, 0], y: 0.003 * b, legs: [0, 0, 0, 0], face: {}};
};
const s = Math.sin;
type Move = (e: number, t: number) => Partial<Pose>; // e = seconds since the action started
const walk = (rate: number, amp: number): Move => (_, t) => {
  const p = t * rate, a = s(p), up = (x: number) => Math.max(0, x);
  const arm = (k: number): Hand => amp > 0.6
    ? {at: [0.12, -0.5 + 0.12 * k, 0.32 + 0.4 * k], pole: [0.2, -0.4, -1], curl: 0.9}
    : {at: [0.16, -0.93, 0.12 + 0.3 * k], pole: POLE, f: [0, -1, 0.25 * k + 0.1], n: [-1, 0, 0], curl: 0.4};
  return {L: arm(-a), R: arm(a), legs: [amp * a, up(s(p + 1.9)) * amp * 1.7, -amp * a, up(s(p + 1.9 + Math.PI)) * amp * 1.7], spine: [amp > 0.6 ? 0.2 : 0.03, 0.09 * a, 0], y: 0.018 * Math.abs(Math.cos(p)) * (amp > 0.6 ? 2 : 1) - 0.02, face: {happy: 0.25}};
};
export const MOVES: Record<string, Move> = {
  enter: walk(7, 0.45), leave: walk(7, 0.45), run: walk(12, 0.85),
  idle: () => ({face: {relaxed: 0.2}}),
  talk: (e) => {
    const g = 0.5 + 0.5 * s(e * 2.1), h = 0.5 + 0.5 * s(e * 1.3 + 2);
    return {
      R: {at: [0.08 + 0.1 * g, -0.42 + 0.14 * g, 0.62], pole: [0.5, -0.8, -0.3], f: [0.25, 0.35, 1], n: [-0.35, 0.9, 0.1], curl: 0.22},
      L: {at: [0.06 + 0.1 * h, -0.62 + 0.2 * h, 0.52], pole: [0.5, -0.8, -0.3], f: [0.2, 0.2, 1], n: [-0.5, 0.8, 0], curl: 0.3},
      head: [0.03 * s(e * 4.2), 0.07 * s(e * 1.1), 0.05 * s(e * 1.7)], spine: [0.02, 0.05 * s(e * 1.1), 0.02 * s(e * 1.6)], face: {happy: 0.18},
    };
  },
  point: (e) => ({
    R: {at: [0.3, 0.02 + 0.05 * s(e * 5) * Math.exp(-e), 0.55], pole: [0.6, -1, -0.1], f: [0, 1, 0.12], n: [0.1, 0, 1], curl: 1, index: 0},
    L: {at: [0.12, -0.68, 0.06], pole: [1, 0, -0.35], f: [-0.6, -0.5, 0.6], n: [-1, 0, 0.1], curl: 0.35},
    head: [0.03 * s(e * 3.6), -0.05, -0.07], spine: [0.03, 0, -0.03], face: {happy: 0.4},
  }),
  think: (e) => ({
    R: {at: [-0.3, -0.14, 0.45], pole: [0.25, -1, 0.1], f: [-0.2, 1, -0.1], n: [-0.3, 0, -1], curl: 0.8, index: 0.35},
    L: {at: [-0.42, -0.62, 0.42], pole: [0.5, -0.8, 0], f: [-1, 0.15, 0.2], n: [0, 1, -0.2], curl: 0.4},
    head: [-0.07 + 0.02 * s(e * 1.3), 0.16, 0.1], eyes: [18, 12], spine: [0, 0.05, 0.03], face: {sad: 0.12},
  }),
  idea: (e) => ({
    R: {at: [0.25, 0.42 + 0.06 * s(e * 7) * Math.exp(-e * 1.5), 0.45], pole: [0.8, -1, 0], f: [0, 1, 0], n: [0, 0, 1], curl: 1, index: 0},
    L: {at: [0.18, -0.4, 0.4], pole: [0.8, -0.7, -0.5], f: [0, 0.4, 1], n: [-1, 0, 0], curl: 1},
    head: [-0.1, 0, -0.06], spine: [-0.05, 0, -0.03], y: 0.03 * Math.exp(-e * 3) * Math.abs(s(e * 9)), face: {happy: 0.55, surprised: Math.exp(-e * 1.8)},
  }),
  type: (e) => ({
    R: {at: [-0.12, -0.6 + 0.012 * s(e * 19), 0.68], pole: [0.7, -0.8, -0.2], f: [-0.25, -0.12 + 0.05 * s(e * 23), 1], n: [0, -1, 0], curl: 0.35 + 0.12 * s(e * 21)},
    L: {at: [-0.12, -0.6 + 0.012 * s(e * 17 + 1), 0.68], pole: [0.7, -0.8, -0.2], f: [-0.25, -0.12 + 0.05 * s(e * 25 + 2), 1], n: [0, -1, 0], curl: 0.35 + 0.12 * s(e * 18 + 2)},
    head: [0.2 + 0.02 * s(e * 2), 0.03 * s(e * 1.3), 0], eyes: [3 * s(e * 2.2), -7], spine: [0.1, 0, 0],
  }),
  phone: (e) => ({
    R: {at: [-0.1, -0.3, 0.62], pole: [0.5, -1, 0], f: [-0.35, 0.8, 0.35], n: [-0.2, 0.35, -1], curl: 0.62},
    L: {at: [0.02, -0.62, 0.3], pole: [0.8, -0.6, -0.4], f: [-0.4, 0, 1], n: [-1, 0, 0], curl: 0.5},
    head: [0.2, -0.1, 0.03 * s(e * 1.5)], eyes: [-4, -8], spine: [0.03, 0, 0], face: {happy: 0.15},
  }),
  drink: (e) => {
    const k = Math.min(1, e / 0.8) * (0.5 + 0.5 * Math.cos(Math.max(0, e - 1.8) * 1.6));
    return {
      R: {at: [-0.32 * k + 0.05, -0.42 + 0.32 * k, 0.55 - 0.02 * k], pole: [0.8, -0.7, 0], f: [-1, 0.1, 0.25], n: [-0.25, 0, -1], curl: 0.72},
      head: [-0.06 * k, 0, 0], face: {relaxed: 0.5},
    };
  },
  wave: (e) => ({
    R: {at: [0.42 + 0.1 * s(e * 9), 0.3, 0.4], pole: [0.9, -1, 0], f: [0.3 * s(e * 9), 1, 0], n: [0, 0, 1], curl: 0.06},
    head: [0, 0, -0.1], spine: [0, 0, -0.04], face: {happy: 0.65},
  }),
  shrug: (e) => ({
    R: {at: [0.5, -0.36 + 0.05 * s(e * 3), 0.48], pole: [0.2, -1, -0.3], f: [0.8, 0.1, 0.6], n: [0, 1, 0.1], curl: 0.15},
    L: {at: [0.5, -0.36 + 0.05 * s(e * 3), 0.48], pole: [0.2, -1, -0.3], f: [0.8, 0.1, 0.6], n: [0, 1, 0.1], curl: 0.15},
    head: [0, 0, 0.16], spine: [-0.03, 0, 0.02], eyes: [8, 6], face: {sad: 0.2},
  }),
  cheer: (e) => ({
    R: {at: [0.34, 0.76 + 0.08 * s(e * 8), 0.2], pole: [1, 0, 0.1], f: [0, 1, 0], n: [-1, 0, 0.2], curl: 1},
    L: {at: [0.34, 0.76 + 0.08 * s(e * 8), 0.2], pole: [1, 0, 0.1], f: [0, 1, 0], n: [-1, 0, 0.2], curl: 1},
    head: [-0.1, 0, 0.05 * s(e * 4)], spine: [-0.06, 0, 0], y: 0.07 * Math.abs(s(e * 4)), legs: [0.1, 0.25 * Math.abs(s(e * 4)), -0.05, 0.25 * Math.abs(s(e * 4))], face: {happy: 0.95, aa: 0.45},
  }),
  laugh: (e) => ({
    R: {at: [-0.34, -0.02, 0.38], pole: [0.6, -0.9, 0], f: [-0.7, 0.8, 0], n: [-0.2, 0, -1], curl: 0.55},
    head: [-0.06 + 0.03 * s(e * 14), 0, 0.08], spine: [0.03 + 0.02 * s(e * 14), 0, 0], face: {happy: 0.95, aa: 0.25 + 0.15 * s(e * 14)},
  }),
  shock: (e) => {
    const j = 0.014 * s(e * 55) * Math.exp(-e * 2);
    return {
      R: {at: [0.22, -0.08 + j, 0.46], pole: [0.7, -1, 0], f: [0.15, 1, 0.1], n: [-0.1, 0, 1], curl: 0.02},
      L: {at: [0.22, -0.08 - j, 0.46], pole: [0.7, -1, 0], f: [0.15, 1, 0.1], n: [-0.1, 0, 1], curl: 0.02},
      head: [-0.12 + j, 0, 0], spine: [-0.13, 0, 0], face: {surprised: 1, oh: 0.35},
    };
  },
  panic: (e) => ({
    R: {at: [-0.02, 0.36, 0.2], pole: [1, 0, 0.35], f: [-0.7, 0.75, -0.2], n: [-0.8, -0.5, -0.1], curl: 0.4},
    L: {at: [-0.02, 0.36, 0.2], pole: [1, 0, 0.35], f: [-0.7, 0.75, -0.2], n: [-0.8, -0.5, -0.1], curl: 0.4},
    head: [0.08, 0.16 * s(e * 11), 0], spine: [0.06, 0.03 * s(e * 11), 0], face: {surprised: 0.6, sad: 0.6, ee: 0.5},
  }),
  facepalm: (e) => ({
    R: {at: [-0.33, 0.12, 0.44], pole: [0.5, -1, 0.3], f: [-0.2, 1, -0.15], n: [0, 0, -1], curl: 0.2},
    L: {at: [0.12, -0.68, 0.06], pole: [1, 0, -0.35], f: [-0.6, -0.5, 0.6], n: [-1, 0, 0.1], curl: 0.35},
    head: [0.24 + 0.02 * s(e * 1.4), 0.05 * s(e * 2.5), 0.04], spine: [0.08, 0, 0], face: {blink: 1, sad: 0.4},
  }),
  sad: (e) => ({head: [0.3, 0.04 * s(e), 0.05], spine: [0.14 + 0.01 * s(e * 1.2), 0, 0], eyes: [0, -10], face: {sad: 0.9}}),
  angry: (e) => ({
    R: {at: [0.12, -0.68, 0.06], pole: [1, 0, -0.35], f: [-0.6, -0.5, 0.6], n: [-1, 0, 0.1], curl: 0.35},
    L: {at: [0.12, -0.68, 0.06], pole: [1, 0, -0.35], f: [-0.6, -0.5, 0.6], n: [-1, 0, 0.1], curl: 0.35},
    head: [0.08 + 0.015 * s(e * 9), 0, 0.03], spine: [0.06, 0, 0], face: {angry: 0.9},
  }),
};
export const TALKS = ['talk', 'point', 'wave', 'shrug', 'idea', 'angry'];
export const SEATED = {y: -0.4, legs: [1.45, 1.5, 1.45, 1.5] as [number, number, number, number]};

const mixV = (a: number[], b: number[], k: number) => a.map((x, i) => x + (b[i] - x) * k) as any;
const mixHand = (a: Hand, b: Hand, k: number): Hand => ({at: mixV(a.at, b.at, k), pole: mixV(a.pole, b.pole, k), f: mixV(a.f || [0, -1, 0.1], b.f || [0, -1, 0.1], k), n: mixV(a.n || [-1, 0, 0], b.n || [-1, 0, 0], k), curl: a.curl + (b.curl - a.curl) * k, index: (a.index ?? a.curl) + ((b.index ?? b.curl) - (a.index ?? a.curl)) * k});
const mixFace = (a: Record<string, number>, b: Record<string, number>, k: number) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((n) => [n, (a[n] || 0) * (1 - k) + (b[n] || 0) * k]));
const mix = (a: Pose, b: Pose, k: number): Pose => k <= 0 ? a : k >= 1 ? b : {L: mixHand(a.L, b.L, k), R: mixHand(a.R, b.R, k), spine: mixV(a.spine, b.spine, k), head: mixV(a.head, b.head, k), eyes: mixV(a.eyes, b.eyes, k), y: a.y + (b.y - a.y) * k, legs: mixV(a.legs, b.legs, k), face: mixFace(a.face, b.face, k)};
const smooth = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };

export type Act = {do: string; at: number; until: number}; // until: when the move ends (then standing)
/** The pose at time t: every action blends in over a third of a second; quick ones snap. */
export const poseAt = (acts: Act[], t: number, seated: boolean): Pose => {
  const b = base(t);
  const full = (a: Act): Pose => ({...b, ...MOVES[a.do](t - a.at, t)});
  let out: Pose = b;
  acts.forEach((a, k) => {
    if (t < a.at) return;
    const sudden = a.do === 'shock' || a.do === 'idea';
    out = mix(out, full(a), k || a.at > 0 ? smooth((t - a.at) / (sudden ? 0.16 : 0.34)) : 1);
    if (t > a.until) out = mix(out, {...b, face: {happy: 0.15}}, smooth((t - a.until) / 0.3));
  });
  return seated ? {...out, y: SEATED.y + out.y * 0.2, legs: SEATED.legs} : out;
};

// ---------------------------------------------------------------- pose -> bones
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
const basis = (x: THREE.Vector3, y: THREE.Vector3) => { // x is kept, y is made perpendicular
  X.copy(x).normalize(); Z.crossVectors(X, y).normalize(); Y.crossVectors(Z, X);
  return new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(X, Y, Z));
};
const vec = (v: V3, side: number) => new THREE.Vector3(v[0] * side, v[1], v[2]);

export const applyPose = (vrm: VRM, p: Pose) => {
  const old = (vrm.meta as any)?.metaVersion === '0'; // VRM 0 rigs look the other way: x and z are mirrored
  const h = vrm.humanoid;
  const set = (name: string, q: THREE.Quaternion) => { const n = h.getNormalizedBoneNode(name as any); if (n) n.quaternion.set(old ? -q.x : q.x, q.y, old ? -q.z : q.z, q.w); };
  const eul = (name: string, x: number, y = 0, z = 0) => set(name, new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')));
  for (const n of ['spine', 'chest', 'upperChest']) eul(n, p.spine[0] / 3, p.spine[1] / 3, p.spine[2] / 3);
  for (const n of ['neck', 'head']) eul(n, p.head[0] / 2, p.head[1] / 2, p.head[2] / 2);
  const hips = h.getNormalizedBoneNode('hips')!, rest = h.normalizedRestPose.hips!.position!;
  hips.position.set(rest[0], rest[1] + p.y, rest[2]);
  eul('leftUpperLeg', -p.legs[0], 0, 0.03); eul('leftLowerLeg', p.legs[1]); eul('rightUpperLeg', -p.legs[2], 0, -0.03); eul('rightLowerLeg', p.legs[3]);

  for (const [name, side, hand] of [['left', 1, p.L], ['right', -1, p.R]] as [string, number, Hand][]) {
    const a = h.getNormalizedBoneNode((name + 'LowerArm') as any)!.position.length(), c = h.getNormalizedBoneNode((name + 'Hand') as any)!.position.length();
    const to = vec(hand.at, side).multiplyScalar(a + c);
    const d = Math.min(to.length(), (a + c) * 0.995);
    const dir = to.normalize();
    const bend = vec(hand.pole, side).addScaledVector(dir, -vec(hand.pole, side).dot(dir)).normalize();
    const ca = Math.max(-1, Math.min(1, (a * a + d * d - c * c) / (2 * a * d)));
    const elbow = dir.clone().multiplyScalar(a * ca).addScaledVector(bend, a * Math.sqrt(1 - ca * ca));
    const fore = dir.clone().multiplyScalar(d).sub(elbow).normalize();
    // the elbow is a hinge: both arm bones share its axis
    const axis = new THREE.Vector3().crossVectors(dir, bend).multiplyScalar(side).normalize();
    const up = basis(elbow.clone().multiplyScalar(side), axis);
    const lowFlat = basis(fore.clone().multiplyScalar(side), axis);
    const palm = basis(vec(hand.f || [0, -1, 0], side).multiplyScalar(side), vec(hand.n || [-1, 0, 0], side).negate());
    // half of the hand's twist happens in the forearm, as in a real arm
    const rel = lowFlat.clone().invert().multiply(palm);
    const twist = new THREE.Quaternion(rel.x, 0, 0, rel.w).normalize();
    if (twist.w < 0) twist.set(-twist.x, 0, 0, -twist.w);
    const low = lowFlat.clone().multiply(new THREE.Quaternion().slerp(twist, 0.6));
    set(name + 'UpperArm', up); set(name + 'LowerArm', up.clone().invert().multiply(low)); set(name + 'Hand', low.clone().invert().multiply(palm));
    for (const f of ['Index', 'Middle', 'Ring', 'Little']) {
      const k = f === 'Index' ? hand.index ?? hand.curl : hand.curl;
      eul(name + f + 'Proximal', 0, 0, -side * k * 1.35); eul(name + f + 'Intermediate', 0, 0, -side * k * 1.6); eul(name + f + 'Distal', 0, 0, -side * k * 1);
    }
    eul(name + 'ThumbMetacarpal', 0, side * 0.35 * hand.curl, 0); eul(name + 'ThumbProximal', 0, side * 0.5 * hand.curl, 0); eul(name + 'ThumbDistal', 0, side * 0.7 * hand.curl, 0);
  }
};

// ---------------------------------------------------------------- face
const rnd = (n: number) => { const x = Math.sin(n * 91.7) * 43758.5453; return x - Math.floor(x); };
const blink = (t: number, seed: number) => {
  for (let k = 0, at = 0.9 + rnd(seed); at < t + 0.2; at += 1.9 + rnd(seed + ++k) * 2.6) { const d = t - at; if (d > -0.02 && d < 0.17) return Math.sin(((d + 0.02) / 0.19) * Math.PI); }
  return 0;
};
const VOWEL: Record<string, string> = {a: 'aa', e: 'ee', i: 'ih', o: 'oh', u: 'ou', y: 'ih'};
/** Mouth shape from the spoken words: one shape per vowel group, closed on m, b, p and between words. */
const mouth = (words: {text: string; start: number; end: number}[], t: number): Record<string, number> => {
  const w = words.find((x) => t >= x.start - 0.03 && t < x.end + 0.03);
  if (!w) return {};
  const v = /\d/.test(w.text) ? ['a', 'e', 'o'] : w.text.toLowerCase().match(/[aeiouy]+/g) || ['e'];
  const x = Math.max(0, Math.min(0.999, (t - w.start) / Math.max(0.08, w.end - w.start))) * v.length, k = Math.floor(x);
  return {[VOWEL[v[k][0]] || 'aa']: 0.75 * Math.sin(Math.PI * Math.min(1, Math.max(0, x - k))) + 0.08};
};
const FACES = ['happy', 'angry', 'sad', 'relaxed', 'aa', 'ih', 'ou', 'ee', 'oh', 'blink'];
export const applyFace = (vrm: VRM, p: Pose, t: number, seed: number, words: {text: string; start: number; end: number}[] | null) => {
  const m = vrm.expressionManager;
  if (!m) return;
  const f: Record<string, number> = {...p.face};
  if (words) { const k = mouth(words, t); for (const n of ['aa', 'ih', 'ou', 'ee', 'oh']) f[n] = k[n] || 0; f.happy = (f.happy || 0) * 0.6; }
  // strong smiles already close the eyes; wide eyes don't blink
  f.blink = Math.max(f.blink || 0, (f.happy || 0) > 0.7 || (f.surprised || 0) > 0.4 ? 0 : blink(t, seed));
  for (const n of FACES) m.setValue(n, Math.min(1, f[n] || 0));
  for (const n of ['surprised', 'Surprised']) if (m.getExpression(n)) m.setValue(n, Math.min(1, f.surprised || 0));
  if (vrm.lookAt) { vrm.lookAt.yaw = p.eyes[0]; vrm.lookAt.pitch = p.eyes[1]; }
};
