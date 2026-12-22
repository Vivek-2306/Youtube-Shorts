// Anime scene, full screen: 1-2 VRM characters with real faces (blinking, expressions, lip sync to the voiceover),
// hair that swings, a soft-focus background and anime effects. Characters: VRoid sample models (CC0, see public/anime/LICENSE.txt).
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, Easing, cancelRender, continueRender, delayRender, interpolate, staticFile, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {VRM, VRMLoaderPlugin, VRMUtils} from '@pixiv/three-vrm';
import {springAt} from '../../motion';
import type {Word} from '../../types';
import type {Step} from '../sims';
import {Act, TALKS, applyFace, applyPose, poseAt} from './pose';
import {A_SETS, Look} from './sets';

type V3 = [number, number, number];
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const inOut = Easing.inOut(Easing.cubic);
const mix = (k: number, a: number, b: number) => a + (b - a) * k;
const rnd = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const INK = '#1c1430';

// ---------------------------------------------------------------- cast
// tint: clothes only (matched by material name).
const CAST: Record<string, {file: string; tint?: string; cloth?: RegExp}> = {
  dev: {file: 'hoodie', tint: '#7fb4ff', cloth: /Tops/},
  hacker: {file: 'hoodie', tint: '#5a5470', cloth: /Tops/},
  coworker: {file: 'vest'},
  senior: {file: 'red'},
  user: {file: 'dress', tint: '#ffd3a8', cloth: /Tops/},
};
const bytes: Record<string, Promise<ArrayBuffer>> = {};
/** Every scene gets its own copy: two scenes are on screen at once during a transition. */
const loadVrm = async (file: string): Promise<VRM> => {
  bytes[file] = bytes[file] || fetch(staticFile(`anime/${file}.vrm`)).then((r) => { if (!r.ok) throw new Error(`Missing anime/${file}.vrm`); return r.arrayBuffer(); });
  const loader = new GLTFLoader();
  loader.register((p) => new VRMLoaderPlugin(p));
  const vrm = (await loader.parseAsync((await bytes[file]).slice(0), '')).userData.vrm as VRM;
  VRMUtils.removeUnnecessaryVertices(vrm.scene);
  VRMUtils.combineSkeletons(vrm.scene);
  VRMUtils.rotateVRM0(vrm);
  return vrm;
};
const dress = (vrm: VRM, who: string) => {
  const c = CAST[who];
  vrm.scene.traverse((o: any) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    for (const m of [o.material].flat()) {
      if (/_Body_.*SKIN/.test(m.name)) { m.polygonOffset = true; m.polygonOffsetFactor = 2; m.polygonOffsetUnits = 3500; } // sleeves win over the arm under them
      if (c.tint && c.cloth?.test(m.name) && !m.isOutline) { m.color?.multiply(new THREE.Color(c.tint)); m.shadeColorFactor?.multiply(new THREE.Color(c.tint)); }
    }
  });
};
const useCast = (who: string[]) => {
  const [cast, set] = useState<VRM[] | null>(null);
  const [h] = useState(() => delayRender('anime characters', {timeoutInMilliseconds: 110000}));
  const id = who.join(',');
  useEffect(() => {
    let mine: VRM[] = [], gone = false;
    Promise.all(who.map((w) => loadVrm(CAST[w].file))).then((all) => {
      mine = all;
      if (gone) return;
      all.forEach((v, i) => dress(v, who[i]));
      set(all);
      continueRender(h);
    }).catch((e) => cancelRender(e));
    return () => { gone = true; mine.forEach((v) => VRMUtils.deepDispose(v.scene)); };
  }, [id, h]);
  return cast;
};

// ---------------------------------------------------------------- one person
type Role = {who: string; n: number; acts: Act[]; mark: V3; side: number; face: number; seated: boolean};
export const WALK = 1.3;
const place = (r: Role, t: number): {p: V3; rot: number} => {
  const inn = r.acts.find((a) => a.do === 'enter' || a.do === 'run'), out = r.acts.find((a) => a.do === 'leave');
  let k = 1, turn = 0, rot = r.face;
  if (inn && !r.seated) { k = interpolate(t, [inn.at, inn.at + WALK], [0, 1], {...cl, easing: Easing.out(Easing.quad)}); turn = interpolate(t, [inn.at + WALK - 0.4, inn.at + WALK + 0.1], [1, 0], cl); rot = mix(turn, r.face, -r.side * 1.1); }
  if (out && t > out.at) { k = interpolate(t, [out.at, out.at + WALK * 1.2], [1, 0], cl); rot = mix(interpolate(t, [out.at, out.at + 0.3], [0, 1], cl), r.face, r.side * 1.3); }
  return {p: [mix(k, r.side * 1.9, r.mark[0]), 0, r.mark[2]], rot};
};
const current = (acts: Act[], t: number) => [...acts].reverse().find((a) => t >= a.at);

const mat = (c: string) => new THREE.MeshToonMaterial({color: c});
const part = (g: THREE.BufferGeometry, c: string, p: V3, r: V3 = [0, 0, 0]) => { const m = new THREE.Mesh(g, mat(c)); m.position.set(...p); m.rotation.set(...r); return m; };
/** Things for the right hand. y is up when the thumb is up. */
const props = () => {
  const phone = new THREE.Group(), mug = new THREE.Group();
  phone.add(part(new THREE.BoxGeometry(0.15, 0.011, 0.075), '#2a2740', [0, 0, 0]));
  mug.add(part(new THREE.CylinderGeometry(0.042, 0.036, 0.1, 20), '#ffffff', [0, 0, 0]), part(new THREE.CylinderGeometry(0.037, 0.037, 0.004, 20), '#6b3f2a', [0, 0.05, 0]), part(new THREE.TorusGeometry(0.028, 0.008, 8, 18), '#ffffff', [-0.05, 0, 0]));
  return {phone, mug};
};

const Person: React.FC<{vrm: VRM; role: Role; t: number; fps: number; words: Word[]}> = ({vrm, role, t, fps, words}) => {
  const sim = useRef(-1);
  const things = useMemo(() => {
    const p = props(), old = (vrm.meta as any)?.metaVersion === '0';
    const hold = new THREE.Group();
    // hand space (thumb = z) -> thing space (up = y)
    p.mug.rotation.x = Math.PI / 2; p.mug.position.set(-0.085, -0.055, 0.005);
    p.phone.position.set(-0.12, -0.035, 0.01);
    hold.add(p.mug, p.phone);
    const flip = new THREE.Group();
    if (old) flip.rotation.y = Math.PI;
    flip.add(hold);
    vrm.humanoid.getNormalizedBoneNode('rightHand')?.add(flip);
    return p;
  }, [vrm]);
  const root = useMemo(() => { const g = new THREE.Group(); g.add(vrm.scene); return g; }, [vrm]);
  // Hair and clothes are simulated, so walk through the frames in order; every browser tab gets the same result.
  const now = Math.round(t * fps);
  const step = (f: number, dt: number) => {
    const at = f / fps, pose = poseAt(role.acts, at, role.seated), a = place(role, at), act = current(role.acts, at);
    root.position.set(...a.p); root.rotation.y = a.rot;
    applyPose(vrm, pose);
    const talking = act && TALKS.includes(act.do) && at < act.until + 0.4;
    applyFace(vrm, pose, at, role.n * 5 + 2, talking ? words : null);
    vrm.update(dt);
  };
  if (now !== sim.current) {
    if (sim.current < 0 || now < sim.current) { step(0, 0); root.updateMatrixWorld(true); vrm.springBoneManager?.reset(); for (let k = 0; k < 12; k++) step(0, 1 / fps); sim.current = 0; }
    for (let f = sim.current + 1; f <= now; f++) step(f, 1 / fps);
    sim.current = now;
  }
  const act = current(role.acts, t)?.do;
  things.phone.visible = act === 'phone'; things.mug.visible = act === 'drink';
  return <primitive object={root} />;
};

const Desk: React.FC<{x: number; t: number}> = ({x, t}) => (
  <group position={[x, 0, 0.42]}>
    <mesh position={[0, 0.655, 0.05]}><boxGeometry args={[1.5, 0.045, 0.62]} /><meshToonMaterial color="#f2e6dc" /></mesh>
    <mesh position={[0, 0.3, 0.33]}><boxGeometry args={[1.42, 0.68, 0.03]} /><meshToonMaterial color="#8c7bc0" /></mesh>
    <mesh position={[0, 0.685, 0.02]}><boxGeometry args={[0.36, 0.016, 0.24]} /><meshToonMaterial color="#c9cbe0" /></mesh>
    <group position={[0, 0.69, 0.14]} rotation={[0.32, 0, 0]}>
      <mesh position={[0, 0.095, 0]}><boxGeometry args={[0.34, 0.19, 0.01]} /><meshToonMaterial color="#d9dbee" /></mesh>
      <mesh position={[0, 0.1, 0.007]}><circleGeometry args={[0.028, 6]} /><meshBasicMaterial color="#6fe3ff" /></mesh>
    </group>
    <mesh position={[-0.48, 0.725, 0.05]}><cylinderGeometry args={[0.042, 0.036, 0.1, 20]} /><meshToonMaterial color="#ff8fb0" /></mesh>
    {[0, 1, 2].map((k) => <mesh key={k} position={[-0.48 + 0.012 * Math.sin(t * 2 + k), 0.8 + ((t * 0.12 + k * 0.05) % 0.15), 0.05]}><sphereGeometry args={[0.012, 8, 6]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.28} /></mesh>)}
    {[0, 1, 2].map((k) => <mesh key={'b' + k} position={[0.48, 0.695 + k * 0.035, 0.03]} rotation={[0, k * 0.2, 0]}><boxGeometry args={[0.24, 0.033, 0.17]} /><meshToonMaterial color={['#5fc9c0', '#ffd36f', '#ff7a90'][k]} /></mesh>)}
  </group>
);

// ---------------------------------------------------------------- camera
type Pose = {p: V3; look: V3; fov: number; roll: number};
const Cam: React.FC<{v: Pose}> = ({v}) => {
  const c = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  aim(c, v);
  return null;
};
const aim = (c: THREE.PerspectiveCamera, v: Pose) => { c.position.set(...v.p); c.fov = v.fov; c.near = 0.05; c.far = 80; c.lookAt(...v.look); c.rotateZ(v.roll); c.updateProjectionMatrix(); c.updateMatrixWorld(); };
/** size = metres visible from top to bottom. The people stay between the heading and the captions. */
const camera = (shot: string, t: number, dur: number, two: boolean, wide: boolean, acts: Act[], head: number, seated: boolean, mx: number): Pose => {
  const q = Math.min(1, t / dur), e = inOut(q), top = head + 0.2 + (seated ? -0.36 : 0);
  let size = shot === 'close' ? mix(e, 1.02, 0.86) : shot === 'full' ? mix(e, 2.7, 2.2) : mix(e, 1.5, 1.28), ang = mix(e, -0.16, 0.12), tilt = mix(e, 0.02, 0.1);
  if (shot === 'orbit') { ang = mix(e, -0.62, 0.5); tilt = mix(e, -0.08, 0.16); }
  if (shot === 'close') ang = mix(e, 0.2, -0.1);
  if (seated) { tilt = mix(e, 0.2, 0.34); ang = mix(e, -0.5, -0.22); }
  if (two) size = shot === 'close' ? mix(e, 1.75, 1.6) : shot === 'full' ? size : mix(e, 2.1, 1.9);
  const enters = acts.find((a) => (a.do === 'enter' || a.do === 'run') && a.at < 0.5);
  if (enters && !seated) size = mix(interpolate(t, [0.5, WALK + 0.7], [0, 1], {...cl, easing: inOut}), Math.max(size, 2.3), size);
  if (wide) size *= 0.82;
  // punch in when something happens
  for (const a of acts) { const d = t - a.at; if (d >= 0 && a.at > 0.2) size *= 1 - (a.do === 'shock' ? 0.17 : a.do === 'panic' || a.do === 'idea' ? 0.1 : 0.045) * Math.min(1, d / 0.12) * Math.exp(-Math.max(0, d - 0.5) * 1.2); }
  const shake = acts.reduce((m, a) => { const d = t - a.at; return d >= 0 && (a.do === 'shock' || a.do === 'panic') ? Math.max(m, Math.exp(-d * 3.5)) : m; }, 0) * 0.018;
  const fov = 26, d = size / 2 / Math.tan((fov * Math.PI) / 360);
  const y = top - size * (wide ? 0.27 : two ? 0.15 : shot === 'close' ? 0.19 : 0.22) + shake * Math.sin(t * 60); // head top sits 27% from the top edge
  return {p: [mx + Math.sin(ang) * d + 0.01 * Math.sin(t * 0.9), y + Math.sin(tilt) * d, Math.cos(ang) * d], look: [mx + shake * Math.sin(t * 47), y, 0], fov, roll: 0.012 * Math.sin(t * 0.7) + (shot === 'orbit' ? mix(e, 0.05, -0.03) : 0)};
};

// ---------------------------------------------------------------- effects drawn on top
const FocusLines: React.FC<{W: number; H: number; x: number; y: number; k: number; f: number; c: string}> = ({W, H, x, y, k, f, c}) => (
  <svg width={W} height={H} style={{position: 'absolute', opacity: k}}>
    {[...Array(64)].map((_, i) => {
      const a = ((i + rnd(i + Math.floor(f / 2) * 7) * 0.8) / 64) * Math.PI * 2, r0 = W * (0.52 + rnd(i * 3 + Math.floor(f / 2)) * 0.3), R = H, w = 0.004 + rnd(i * 5) * 0.012;
      return <polygon key={i} fill={c} points={`${x + Math.cos(a) * r0},${y + Math.sin(a) * r0 * 1.15} ${x + Math.cos(a - w) * R},${y + Math.sin(a - w) * R} ${x + Math.cos(a + w) * R},${y + Math.sin(a + w) * R}`} />;
    })}
  </svg>
);
const Star: React.FC<{x: number; y: number; r: number; c: string; o: number}> = ({x, y, r, c, o}) => <path d={`M${x},${y - r}Q${x},${y} ${x + r},${y}Q${x},${y} ${x},${y + r}Q${x},${y} ${x - r},${y}Q${x},${y} ${x},${y - r}Z`} fill={c} opacity={o} />;

export const AnimeScene: React.FC<{props: Record<string, any>; steps: Step[]; times: number[]; words: Word[]; frame: number; duration: number; accent: string; u: number}> = ({props: P, steps, times, words, frame, duration, accent, u}) => {
  const {width: W, height: H, fps} = useVideoConfig();
  const t = frame / fps, dur = duration / fps;
  const people: {who: string}[] = P.people, two = people.length > 1, wide = W > H * 0.8;
  const roles = useMemo(() => people.map((x, n): Role => {
    const mine = steps.map((s, k) => ({do: s.do as string, at: times[k] / fps, by: s.by as number})).filter((s) => s.by === n);
    const LEN: Record<string, number> = {enter: WALK, run: WALK, wave: 1.9, shock: 2.2, idea: 2.6, cheer: 2.6, laugh: 2.4, drink: 3.4};
    const acts: Act[] = [];
    mine.forEach((a, k) => {
      const next = mine[k + 1]?.at ?? Infinity, until = Math.min(next, a.at + (LEN[a.do] ?? Infinity));
      acts.push({do: a.do, at: a.at, until});
      // after a quick move the voice goes on: talk (alone) or listen (in company)
      if (until < next && a.do !== 'leave') acts.push({do: two ? 'idle' : 'talk', at: until, until: next});
    });
    if (!acts.length) acts.push({do: 'idle', at: 0, until: Infinity});
    return {who: x.who, n, acts, side: n ? 1 : -1, face: two ? (n ? -0.42 : 0.42) : 0.06, mark: two ? [n ? 0.27 : -0.27, 0, 0] : [0, 0, 0], seated: !two && mine.some((a) => a.do === 'type')};
  }), [people, steps, times, fps, two]);
  const cast = useCast(people.map((x) => x.who));
  const headY = useMemo(() => cast ? Math.max(...cast.map((v) => v.humanoid.getNormalizedBoneNode('head')!.getWorldPosition(new THREE.Vector3()).y)) : 1.45, [cast]);
  const seated = roles[0].seated;
  const all = roles.flatMap((r) => r.acts);
  const v = camera(P.shot, t, dur, two, wide, all, headY, seated, 0);
  const look: Look = A_SETS[P.place];
  const Set = look.Set;

  // where heads are on screen, for bubbles and effects
  const spot = (n: number, dy: number): {x: number; y: number} => {
    const c = new THREE.PerspectiveCamera(v.fov, W / H, 0.05, 80); aim(c, v);
    const p = place(roles[n], t).p, q = new THREE.Vector3(p[0], headY + dy + (roles[n].seated ? -0.4 : 0), p[2]).project(c);
    return {x: ((q.x + 1) / 2) * W, y: ((1 - q.y) / 2) * H};
  };
  let b = -1;
  for (let k = 0; k < steps.length; k++) if (frame >= times[k] && steps[k].show) b = k;
  const fx = roles.map((r) => { const a = current(r.acts, t); return a ? {do: a.do, e: t - a.at, n: r.n} : null; }).filter(Boolean) as {do: string; e: number; n: number}[];
  const wipe = interpolate(frame, [0, 0.36 * fps], [0, 1], {...cl, easing: Easing.out(Easing.cubic)});
  const px = 1 / (2 * Math.tan((v.fov * Math.PI) / 360) * Math.hypot(v.p[0] - v.look[0], v.p[1] - v.look[1], v.p[2] - v.look[2])) * H; // pixels per metre
  const gloom = Math.max(0, ...fx.map((f) => (['sad', 'panic', 'facepalm'].includes(f.do) ? Math.min(1, f.e / 0.4) : 0)));

  let bubble: React.ReactNode = null;
  if (b >= 0) {
    const r = roles[steps[b].by], at = spot(r.n, 0.16), text = String(steps[b].show), pic = /\p{Extended_Pictographic}/u.test(text);
    const s = springAt(frame, fps, times[b] + 2, 'bouncy') * interpolate(frame, [times[b] + 3.6 * fps, times[b] + 3.9 * fps], [1, 0], cl), size = 200 * u, w = pic ? size : Math.max(size, text.length * 44 * u + 80 * u);
    const x = Math.max(w / 2 + 30 * u, Math.min(W - w / 2 - 40 * u, two ? at.x : at.x + 0.26 * px)), y = Math.max(610 * u, at.y + (two ? -20 * u : 40 * u));
    bubble = s > 0.01 ? (
      <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -100%) scale(${s}) rotate(${Math.sin(t * 2.4) * 3}deg)`, transformOrigin: '30% 110%'}}>
        <div style={{width: w, height: pic ? 180 * u : 130 * u, borderRadius: pic ? '50%' : 34 * u, background: '#fff', border: `${7 * u}px solid ${INK}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: (pic ? 104 : 64) * u, fontWeight: 800, color: INK, lineHeight: 1, whiteSpace: 'nowrap', fontFamily: pic ? '"Noto Color Emoji", "Apple Color Emoji", sans-serif' : '"JetBrains Mono", monospace', boxSizing: 'border-box', boxShadow: `${8 * u}px ${10 * u}px 0 ${accent}`}}>{text}</div>
        <div style={{position: 'absolute', left: '24%', top: (pic ? 184 : 134) * u, width: 34 * u, height: 34 * u, borderRadius: '50%', background: '#fff', border: `${6 * u}px solid ${INK}`, boxSizing: 'border-box'}} />
      </div>
    ) : null;
  }

  return (
    <AbsoluteFill style={{background: accent, clipPath: wipe < 1 ? `circle(${4 + wipe * 116}% at 50% 45%)` : undefined}}>
      <AbsoluteFill style={{background: look.sky, clipPath: wipe < 1 ? `circle(${Math.max(0, wipe * 130 - 14)}% at 50% 45%)` : undefined}}>
        {cast ? (
          <>
{/* drawn at a third of the size and enlarged: out of focus like a camera background, and much faster */}
            <div style={{position: 'absolute', left: 0, top: 0, width: W / 3, height: H / 3, transform: 'scale(3)', transformOrigin: '0 0', filter: P.shot === 'close' ? 'blur(1.6px)' : undefined}}>
              <ThreeCanvas width={W / 3} height={H / 3} flat gl={{antialias: false}}><Cam v={v} /><Set t={t} /></ThreeCanvas>
            </div>
            <AbsoluteFill style={{background: `radial-gradient(circle at 78% 22%, ${look.rim}55 0%, transparent 45%)`, mixBlendMode: 'screen'}} />
            {gloom ? <AbsoluteFill style={{background: 'linear-gradient(#2a2f7acc, #2a2f7a66 60%, transparent)', opacity: gloom}} /> : null}
            {fx.filter((f) => ['shock', 'run', 'idea', 'panic'].includes(f.do)).map((f, k) => { const h = spot(f.n, 0); return <FocusLines key={k} W={W} H={H} x={h.x} y={h.y} f={frame} c={f.do === 'panic' ? '#151a4d' : '#ffffff'} k={Math.min(1, f.e / 0.1) * (f.do === 'panic' ? 0.55 : interpolate(f.e, [0.9, 1.6], [0.8, 0], cl))} />; })}
            <AbsoluteFill>
              <ThreeCanvas width={W} height={H} flat gl={{antialias: true, alpha: true}}>
                <Cam v={v} />
                <ambientLight color={look.fill} intensity={1.15 * look.k} />
                <directionalLight color={look.sun} intensity={2.05 * look.k} position={[1.6, 2.4, 3]} />
                {cast.map((m, n) => <Person key={n} vrm={m} role={roles[n]} t={t} fps={fps} words={words} />)}
                {seated ? <Desk x={0} t={t} /> : null}
              </ThreeCanvas>
            </AbsoluteFill>
          </>
        ) : null}
        <svg width={W} height={H} style={{position: 'absolute'}}>
          {fx.map((f, k) => {
            const h = spot(f.n, 0.06), r = 0.17 * px;
            if (['cheer', 'laugh', 'wave', 'idea'].includes(f.do)) return <g key={k}>{[...Array(9)].map((_, i) => { const a = (i / 9) * Math.PI * 2 + 0.4, d = r * (1.5 + rnd(i) * 0.9) * Math.min(1, 0.5 + f.e * 2), tw = Math.max(0, Math.sin(f.e * 5 + i * 2)); return <Star key={i} x={h.x + Math.cos(a) * d} y={h.y + Math.sin(a) * d * 0.9} r={0.045 * px * (0.6 + rnd(i + 5)) * tw} c={i % 2 ? '#fff6b8' : '#ffffff'} o={Math.min(1, f.e * 4) * interpolate(f.e, [2, 2.6], [1, 0], cl)} />; })}</g>;
            if (['panic', 'facepalm', 'shrug', 'sad'].includes(f.do)) { const y = h.y - r * 0.1 + (f.e % 1.4) * 0.05 * px, x = h.x - r * 0.95, z = 0.028 * px; return <path key={k} d={`M${x},${y - z * 1.7}C${x + z * 1.3},${y} ${x + z},${y + z} ${x},${y + z}C${x - z},${y + z} ${x - z * 1.3},${y} ${x},${y - z * 1.7}Z`} fill="#9fe4ff" stroke={INK} strokeWidth={4 * u} opacity={Math.min(1, f.e * 4)} />; }
            if (f.do === 'angry') { const x = h.x + r * 0.75, y = h.y - r * 0.6, z = 0.04 * px * (1 + 0.12 * Math.sin(f.e * 12)); return <g key={k} stroke="#ff3b52" strokeWidth={9 * u} fill="none" strokeLinecap="round" opacity={Math.min(1, f.e * 5)}>{[0, 90, 180, 270].map((a) => <path key={a} transform={`translate(${x} ${y}) rotate(${a})`} d={`M${z * 0.3},${-z}Q${z * 0.3},${-z * 0.3} ${z},${-z * 0.3}`} />)}</g>; }
            return null;
          })}
        </svg>
        <AbsoluteFill style={{background: 'linear-gradient(rgba(12,8,30,0.74) 0%, rgba(12,8,30,0.42) 14%, transparent 26%, transparent 72%, rgba(12,8,30,0.5) 100%)'}} />
        {bubble}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
