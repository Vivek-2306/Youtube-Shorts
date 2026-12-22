// 3D cartoon scene, full screen: 1-2 animated people in a place, acting in time with the voiceover.
// Characters: KayKit Adventurers by Kay Lousberg (CC0, see public/toon/LICENSE.txt). Same frame in = same picture out.
import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, Easing, continueRender, delayRender, cancelRender, interpolate, staticFile, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {springAt} from '../../motion';
import type {Step} from '../sims';
import {INK, SETS, held, ramp} from './stage';

type V3 = [number, number, number];
type Gltf = {scene: THREE.Object3D; animations: THREE.AnimationClip[]};
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const mix = (t: number, a: number, b: number) => a + (b - a) * t;
const inOut = Easing.inOut(Easing.cubic);

// ---------------------------------------------------------------- people
const WEAPONS = 'Axe|Shield|Mug|Knife|Crossbow|Throwable|Spellbook|Wand|Staff|Sword';
const LOOKS: Record<string, {file: string; hide: string; tint: string; scale?: number}> = {
  caveman: {file: 'Barbarian', hide: WEAPONS, tint: '#ffffff'},
  worker: {file: 'Barbarian', hide: WEAPONS + '|Hat|Cape', tint: '#ffd9a0'},
  boss: {file: 'Barbarian', hide: WEAPONS + '|Hat|Cape', tint: '#9fb4ff'},
  woman: {file: 'Rogue', hide: WEAPONS + '|Cape', tint: '#ffffff'},
  villager: {file: 'Barbarian', hide: WEAPONS + '|Hat|Cape', tint: '#b5e08c'},
  man: {file: 'Mage', hide: WEAPONS + '|Hat|Cape', tint: '#ffffff'},
  scholar: {file: 'Mage', hide: WEAPONS + '|Hat', tint: '#ffc9b0'},
  knight: {file: 'Knight', hide: WEAPONS, tint: '#ffffff'},
};
const cache: Record<string, Promise<Gltf>> = {};
const load = (f: string) => (cache[f] = cache[f] || new Promise<Gltf>((ok, bad) => new GLTFLoader().load(staticFile(`toon/${f}.glb`), (g) => ok(g as unknown as Gltf), undefined, bad)));
const useModels = (files: string[]) => {
  const id = files.join(',');
  const [m, set] = useState<Record<string, Gltf> | null>(null);
  const [h] = useState(() => delayRender('3D characters', {timeoutInMilliseconds: 90000}));
  useEffect(() => {
    Promise.all(files.map(load)).then((all) => { set(Object.fromEntries(files.map((f, i) => [f, all[i]]))); continueRender(h); }).catch((e) => cancelRender(e));
  }, [id, h]);
  return m;
};

// action -> animation. once: plays one time, then back to standing (or `then`).
const MOVES: Record<string, {clip: string; speed?: number; once?: boolean; then?: string}> = {
  enter: {clip: 'Walking_A', speed: 1.15}, run: {clip: 'Running_A'}, leave: {clip: 'Walking_A', speed: 1.15},
  idle: {clip: 'Idle'}, talk: {clip: 'Interact', speed: 0.8}, use: {clip: 'Use_Item', speed: 0.85}, work: {clip: '1H_Melee_Attack_Chop', speed: 0.85},
  pick: {clip: 'PickUp', once: true}, give: {clip: 'Interact', once: true}, cheer: {clip: 'Cheer'}, jump: {clip: 'Jump_Full_Short', once: true, then: 'Cheer'},
  sit: {clip: 'Sit_Floor_Down', once: true, then: 'Sit_Floor_Idle'}, fall: {clip: 'Lie_Down', once: true, then: 'Lie_Idle'}, throw: {clip: 'Throw', once: true}, surprise: {clip: 'Hit_A', once: true},
};
export const WALK = 1.5; // seconds to walk to the mark
type Seg = {clip: string; from: number; speed: number; once: boolean};
export type Role = {who: string; hold: string; acts: {do: string; at: number}[]; mark: V3; side: number; face: number};

const timeline = (r: Role, clips: THREE.AnimationClip[]): Seg[] => {
  const segs: Seg[] = [{clip: 'Idle', from: 0, speed: 1, once: false}];
  r.acts.forEach((a, k) => {
    const m = MOVES[a.do] || MOVES.idle;
    const len = (THREE.AnimationClip.findByName(clips, m.clip)?.duration || 1) / (m.speed || 1);
    const next = r.acts[k + 1]?.at ?? Infinity;
    segs.push({clip: m.clip, from: a.at, speed: m.speed || 1, once: !!m.once});
    const back = a.do === 'enter' ? a.at + WALK : a.do === 'run' ? a.at + WALK * 0.7 : m.once ? a.at + Math.max(0.3, len - 0.2) : Infinity;
    if (back < next) segs.push({clip: m.then || 'Idle', from: back, speed: 1, once: false});
  });
  return segs;
};
/** Where a person stands at time t: they come in from their side, and leave to it. */
const place = (r: Role, t: number): {p: V3; rot: number} => {
  const off: V3 = [r.side * 4.2, 0, r.mark[2] - 0.8];
  const inn = r.acts.find((a) => a.do === 'enter' || a.do === 'run'), out = r.acts.find((a) => a.do === 'leave');
  let k = 1, turn = 0;
  if (inn) { const d = inn.do === 'run' ? WALK * 0.7 : WALK; k = interpolate(t, [inn.at, inn.at + d], [0, 1], cl); turn = interpolate(t, [inn.at + d - 0.25, inn.at + d + 0.25], [1, 0], cl); }
  let rot = mix(turn, r.face, -r.side * 1.25);
  if (out && t > out.at) { k = interpolate(t, [out.at, out.at + WALK * 1.2], [1, 0], cl); rot = mix(interpolate(t, [out.at, out.at + 0.3], [0, 1], cl), r.face, r.side * 1.4); }
  return {p: [mix(k, off[0], r.mark[0]), 0, mix(k, off[2], r.mark[2])], rot};
};

const Person: React.FC<{gltf: Gltf; role: Role; t: number; twin: boolean}> = ({gltf, role, t, twin}) => {
  const look = twin ? {...LOOKS[role.who], tint: '#8fc4ff'} : LOOKS[role.who]; // two people from one model get different clothes
  const a = useMemo(() => {
    const root = SkeletonUtils.clone(gltf.scene);
    const hide = new RegExp(look.hide);
    const lines: [THREE.Object3D, THREE.Object3D][] = [];
    let hand: THREE.Object3D | null = null, head: THREE.Object3D | null = null;
    root.traverse((o: any) => {
      if (/^handslot\.?r$/i.test(o.name)) hand = o;
      if (/^head$/i.test(o.name) && !o.isMesh) head = o;
      if (!o.isMesh) return;
      if (hide.test(o.name)) { o.visible = false; return; }
      o.frustumCulled = false; o.castShadow = true;
      const body = /_(Body|Arm|Leg)/.test(o.name);
      o.material = new THREE.MeshToonMaterial({map: o.material.map, gradientMap: ramp, color: body ? look.tint : '#ffffff'});
      const l = o.clone();
      const ink = new THREE.MeshBasicMaterial({color: INK, side: THREE.BackSide});
      ink.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.018;'); };
      l.material = ink; l.castShadow = false;
      if (o.isSkinnedMesh) l.bind(o.skeleton, o.bindMatrix);
      lines.push([o.parent, l]);
    });
    lines.forEach(([p, l]) => p.add(l));
    const item = held(role.hold);
    if (item && hand) (hand as THREE.Object3D).add(item);
    const segs = timeline(role, gltf.animations);
    const mixer = new THREE.AnimationMixer(root);
    // every segment gets its own copy of the clip, so the same move can play twice
    const acts = segs.map((s) => { const c = THREE.AnimationClip.findByName(gltf.animations, s.clip)!.clone(); const k = mixer.clipAction(c); k.play(); return k; });
    return {root, mixer, acts, segs, head: head as THREE.Object3D | null};
  }, [gltf, role, twin]);
  a.acts.forEach((k, i) => {
    const s = a.segs[i], n = a.segs[i + 1], d = k.getClip().duration;
    const w = (i ? interpolate(t, [s.from, s.from + 0.25], [0, 1], cl) : 1) * (n ? interpolate(t, [n.from, n.from + 0.25], [1, 0], cl) : 1);
    k.enabled = true;
    k.setEffectiveWeight(w);
    const e = Math.max(0, t - s.from) * s.speed;
    k.time = s.once ? Math.min(d - 0.01, e) : e % d;
  });
  a.mixer.update(0);
  const cur = [...role.acts].reverse().find((x) => t >= x.at);
  if (a.head && cur?.do === 'talk') a.head.rotation.x += Math.sin(t * 13) * 0.07; // nods along while talking
  const {p, rot} = place(role, t);
  return <primitive object={a.root} position={p} rotation={[0, rot, 0]} />;
};

// ---------------------------------------------------------------- camera
type Pose = {p: V3; look: V3; fov: number};
/** The camera always moves. Two people = further back. `look` sits low so the people stay above the captions. */
const pose = (shot: string, q: number, two: boolean, wide: boolean): Pose => {
  const e = inOut(q), z = (two ? 2.3 : 0) + (wide ? -0.6 : 0.7), y = wide ? 1.35 : 0.92;
  if (shot === 'close') return {p: [mix(e, 1.7, -0.7), mix(e, 1.7, 1.95), mix(e, 6.6, 4.9) + z], look: [0, y + 0.12, 0], fov: 38};
  if (shot === 'orbit') return {p: [Math.sin(mix(e, -0.6, 0.45)) * (7 + z), mix(e, 1, 2.1), Math.cos(mix(e, -0.6, 0.45)) * (7 + z)], look: [0, y, 0], fov: 38};
  if (shot === 'wide') return {p: [mix(e, -0.8, 0.5), mix(e, 3.4, 2), mix(e, 11.5, 8.2) + z], look: [0, y, 0], fov: 38};
  return {p: [mix(e, -3.2, 0.6), mix(e, 1.2, 2), mix(e, 8.6, 6.7) + z], look: [mix(e, -0.5, 0), y, 0], fov: 38};
};
const Cam: React.FC<{v: Pose}> = ({v}) => {
  const c = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  c.position.set(...v.p); c.fov = v.fov; c.lookAt(...v.look); c.updateProjectionMatrix();
  return null;
};

export const ToonScene: React.FC<{props: Record<string, any>; steps: Step[]; times: number[]; frame: number; duration: number; accent: string; u: number}> = ({props, steps, times, frame, duration, accent, u}) => {
  const {width: W, height: H, fps} = useVideoConfig();
  const t = frame / fps;
  const people: {who: string; hold: string}[] = props.people;
  const two = people.length > 1;
  const roles = useMemo(() => people.map((x, n): Role => ({
    ...x, side: n ? 1 : -1, face: two ? (n ? -0.5 : 0.5) : 0.15, mark: two ? [n ? 1.15 : -1.15, 0, 0] : [0, 0, 0],
    acts: steps.map((s, k) => ({do: s.do as string, at: times[k] / fps, by: s.by as number})).filter((s) => s.by === n),
  })), [people, steps, times, fps]);
  const models = useModels([...new Set(people.map((x) => LOOKS[x.who].file))]);
  const v = pose(props.shot, Math.min(1, frame / duration), two, W > H * 0.8);
  const {Set: Place, sky} = SETS[props.place];

  // thought bubble above whoever is acting
  let b = -1;
  for (let k = 0; k < steps.length; k++) if (frame >= times[k] && steps[k].show) b = k;
  let bubble: {x: number; y: number; s: number; icon: string} | null = null;
  if (b >= 0) {
    const r = roles[steps[b].by], cam = new THREE.PerspectiveCamera(v.fov, W / H, 0.1, 100);
    cam.position.set(...v.p); cam.lookAt(...v.look); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const low = r.acts.some((a) => (a.do === 'sit' || a.do === 'fall') && t > a.at + 0.4);
    const h = place(r, t).p, at = new THREE.Vector3(h[0], low ? 2.1 : 2.75, h[2]).project(cam);
    const size = 190 * u;
    bubble = {
      x: Math.max(size * 0.7, Math.min(W - size * 0.8, ((at.x + 1) / 2) * W + (two ? 0 : 330 * u))), y: Math.max(620 * u, ((1 - at.y) / 2) * H - 30 * u),
      s: springAt(frame, fps, times[b] + (steps[b].do === 'enter' ? Math.round(WALK * 0.8 * fps) : 2), 'bouncy'), icon: steps[b].show,
    };
  }
  const wipe = interpolate(frame, [0, 0.36 * fps], [0, 1], {...cl, easing: Easing.out(Easing.cubic)});
  return (
    <AbsoluteFill style={{background: accent, clipPath: wipe < 1 ? `circle(${4 + wipe * 116}% at 50% 45%)` : undefined}}>
      <AbsoluteFill style={{background: sky, clipPath: wipe < 1 ? `circle(${Math.max(0, wipe * 130 - 14)}% at 50% 45%)` : undefined}}>
        {models ? (
          <ThreeCanvas width={W} height={H} shadows flat gl={{antialias: true}}>
            <Cam v={v} />
            <Place t={t} />
            {roles.map((r, n) => <Person key={n} gltf={models[LOOKS[r.who].file]} role={r} t={t} twin={n > 0 && LOOKS[r.who].file === LOOKS[roles[0].who].file} />)}
          </ThreeCanvas>
        ) : null}
        <AbsoluteFill style={{background: 'linear-gradient(rgba(8,8,20,0.72) 0%, rgba(8,8,20,0.45) 15%, transparent 27%, transparent 74%, rgba(8,8,20,0.45) 100%)'}} />
        {bubble && bubble.s > 0.01 ? (
          <div style={{position: 'absolute', left: bubble.x, top: bubble.y, transform: `translate(-50%, -100%) scale(${bubble.s}) rotate(${Math.sin(t * 2.4) * 4}deg)`, transformOrigin: '40% 110%'}}>
            <div style={{width: 190 * u, height: 170 * u, borderRadius: '50%', background: '#fff', border: `${7 * u}px solid ${INK}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 98 * u, lineHeight: 1, fontFamily: '"Noto Color Emoji", "Apple Color Emoji", sans-serif', boxSizing: 'border-box'}}>{bubble.icon}</div>
            <div style={{position: 'absolute', left: 38 * u, top: 166 * u, width: 34 * u, height: 34 * u, borderRadius: '50%', background: '#fff', border: `${6 * u}px solid ${INK}`, boxSizing: 'border-box'}} />
          </div>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
