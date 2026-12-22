import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, Composition, Easing, continueRender, delayRender, interpolate, registerRoot, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const FPS = 30;
type V3 = [number, number, number];
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const mix = (t: number, a: number, b: number) => a + (b - a) * t;
const ramp = (() => { const d = new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const outline = (w: number) => { const m = new THREE.MeshBasicMaterial({color: '#1c1020', side: THREE.BackSide}); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${w.toFixed(4)};`); }; return m; };

const useModel = (file: string) => {
  const [g, set] = useState<any>(null);
  const [h] = useState(() => delayRender('load ' + file));
  useEffect(() => { new GLTFLoader().load(staticFile(file), (x) => { set(x); continueRender(h); }); }, [file, h]);
  return g;
};

/** Cartoon person: a clip per time range, cross-faded; pure function of the frame. */
const Actor: React.FC<{gltf: any; t: number; clips: {name: string; from: number; speed?: number}[]; pos: V3; rot?: number; hide?: RegExp; held?: React.ReactNode | THREE.Object3D; tint?: string}> = ({gltf, t, clips, pos, rot = 0, hide = /Axe|Shield|Mug|Knife|Crossbow|Throwable|Spellbook|Wand|Staff/, held}) => {
  const a = useMemo(() => {
    const root = SkeletonUtils.clone(gltf.scene) as THREE.Object3D;
    const add: [THREE.Object3D, THREE.Object3D][] = [];
    root.traverse((o: any) => {
      if (!o.isMesh) return;
      if (hide.test(o.name)) { o.visible = false; return; }
      o.frustumCulled = false; o.castShadow = true;
      o.material = new THREE.MeshToonMaterial({map: o.material.map, gradientMap: ramp});
      const l = o.clone(); l.material = outline(0.018); l.castShadow = false;
      if (o.isSkinnedMesh) l.bind(o.skeleton, o.bindMatrix);
      add.push([o.parent, l]);
    });
    add.forEach(([p, l]) => p.add(l));
    if (held) { let hand: any = null; root.traverse((o) => { if (/handslot\.?r/i.test(o.name)) hand = hand || o; }); hand?.add((held as THREE.Object3D)); }
    const mixer = new THREE.AnimationMixer(root);
    const acts = clips.map((c) => { const k = mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, c.name)); k.play(); return k; });
    return {root, mixer, acts};
  }, [gltf]);
  a.acts.forEach((k, i) => {
    const inn = i ? interpolate(t, [clips[i].from, clips[i].from + 0.3], [0, 1], cl) : 1;
    const out = i + 1 < clips.length ? interpolate(t, [clips[i + 1].from, clips[i + 1].from + 0.3], [1, 0], cl) : 1;
    k.enabled = true; k.setEffectiveWeight(inn * out); k.time = (Math.max(0, t - clips[i].from) * (clips[i].speed || 1)) % k.getClip().duration;
  });
  a.mixer.update(0);
  return <primitive object={a.root} position={pos} rotation={[0, rot, 0]} />;
};

const stick = (color: string, brush = false) => {
  const g = new THREE.Group(); const m = (c: string) => new THREE.MeshToonMaterial({color: c, gradientMap: ramp});
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.8), m(color)); g.add(h);
  const o = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.84), new THREE.MeshBasicMaterial({color: '#1c1020', side: THREE.BackSide})); g.add(o);
  if (brush) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.1), m('#ffffff')); b.position.set(0.08, 0.3, 0); g.add(b); }
  else { const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), m('#5fae4a')); l.scale.set(1, 1.6, 0.4); l.position.set(0.05, 0.42, 0); g.add(l); }
  return g;
};
const Toon: React.FC<{c: string}> = ({c}) => <meshToonMaterial color={c} gradientMap={ramp} />;
const Cam: React.FC<{p: V3; look: V3; fov?: number}> = ({p, look, fov = 35}) => { const {camera} = useThree(); const c = camera as THREE.PerspectiveCamera; c.position.set(...p); c.fov = fov; c.lookAt(...look); c.updateProjectionMatrix(); return null; };
const Sun: React.FC<{c: string; i: number; p: V3}> = ({c, i, p}) => <directionalLight color={c} intensity={i} position={p} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} />;
const rnd = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

const Camp: React.FC<{t: number}> = ({t}) => (
  <>
    <fog attach="fog" args={['#f08a5d', 9, 34]} />
    <hemisphereLight args={['#ffd9a8', '#5b3a5e', 1.5]} /><Sun c="#ffd29a" i={2.6} p={[5, 8, 5]} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[60, 40]} /><Toon c="#c9874f" /></mesh>
    <mesh position={[3, 5, -28]}><circleGeometry args={[4.6, 40]} /><meshBasicMaterial color="#ffe9a8" fog={false} /></mesh>
    {[...Array(9)].map((_, k) => <mesh key={k} position={[-18 + k * 4.6, 0, -17 - rnd(k) * 5]} castShadow><coneGeometry args={[3 + rnd(k + 4) * 2.5, 4 + rnd(k) * 6, 5]} /><Toon c={k % 2 ? '#8f4a55' : '#a85a55'} /></mesh>)}
    {[...Array(12)].map((_, k) => <group key={k} position={[(k % 2 ? 1 : -1) * (3.4 + rnd(k) * 6), 0, -2 - k * 1.05]}><mesh position={[0, 0.9, 0]} castShadow><cylinderGeometry args={[0.13, 0.22, 1.8, 6]} /><Toon c="#6b3f33" /></mesh><mesh position={[0, 2.6, 0]} castShadow><icosahedronGeometry args={[1.1 + rnd(k + 9) * 0.5, 0]} /><Toon c={k % 3 ? '#5f8f4a' : '#7da34f'} /></mesh></group>)}
    <group position={[1.7, 0, 0.5]}>
      {[0, 1, 2].map((k) => <mesh key={k} rotation={[0, k * 1.05, Math.PI / 2 - 0.25]} position={[0, 0.13, 0]} castShadow><cylinderGeometry args={[0.1, 0.1, 1.2, 6]} /><Toon c="#5a3428" /></mesh>)}
      {[0, 1, 2].map((k) => <mesh key={'f' + k} position={[Math.sin(t * 9 + k * 2) * 0.06, 0.5 + k * 0.05, 0]} scale={[1 - k * 0.27, (1 + 0.18 * Math.sin(t * 14 + k)) * (1 - k * 0.25), 1 - k * 0.27]}><coneGeometry args={[0.38, 1, 7]} /><meshBasicMaterial color={['#ff6a2b', '#ffb02e', '#fff1a6'][k]} fog={false} /></mesh>)}
      <pointLight color="#ff8a3c" intensity={9 + 3 * Math.sin(t * 17)} position={[0, 1.1, 0.3]} distance={7} />
    </group>
  </>
);
const Prison: React.FC = () => (
  <>
    <hemisphereLight args={['#8fa6d8', '#1d2036', 1.1]} /><Sun c="#cfe0ff" i={2.4} p={[-4, 7, 6]} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[30, 30]} /><Toon c="#4b5170" /></mesh>
    <mesh position={[0, 4, -3]} receiveShadow><planeGeometry args={[30, 10]} /><Toon c="#5d6485" /></mesh>
    {[...Array(30)].map((_, k) => <mesh key={k} position={[-6 + (k % 6) * 2.3 + (Math.floor(k / 6) % 2) * 1.1, 0.5 + Math.floor(k / 6) * 1.25, -2.95]}><boxGeometry args={[2.1, 1.1, 0.14]} /><Toon c={rnd(k) > 0.5 ? '#6a7296' : '#737ba0'} /></mesh>)}
    {[...Array(9)].map((_, k) => <mesh key={'b' + k} position={[-4 + k, 3, 3]} castShadow><cylinderGeometry args={[0.07, 0.07, 6.4, 8]} /><Toon c="#23273c" /></mesh>)}
    <mesh position={[0, 0.3, -0.2]} castShadow><boxGeometry args={[2.4, 0.6, 1]} /><Toon c="#7a5238" /></mesh>
  </>
);
const Today: React.FC<{t: number}> = ({t}) => (
  <>
    <hemisphereLight args={['#ffffff', '#8fd3e8', 1.9]} /><Sun c="#ffffff" i={2} p={[3, 8, 6]} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[30, 30]} /><Toon c="#e8f7fb" /></mesh>
    {[...Array(48)].map((_, k) => <mesh key={k} position={[-5.4 + (k % 8) * 1.55, 0.7 + Math.floor(k / 8) * 1.55, -3]}><boxGeometry args={[1.45, 1.45, 0.1]} /><Toon c={(k + Math.floor(k / 8)) % 2 ? '#6fd0e6' : '#8fe0ee'} /></mesh>)}
    <mesh position={[1.9, 0.6, -1.3]} castShadow><boxGeometry args={[1.8, 1.2, 1]} /><Toon c="#ffffff" /></mesh>
    <mesh position={[1.9, 3, -2.85]}><circleGeometry args={[1, 32]} /><meshBasicMaterial color="#d9fbff" /></mesh>
    {[...Array(26)].map((_, k) => { const y = (rnd(k) * 6 + t * (0.7 + rnd(k + 3))) % 6; return <mesh key={'o' + k} position={[-3 + rnd(k + 7) * 6, y, -1.5 + rnd(k + 5) * 2.6]}><sphereGeometry args={[0.06 + rnd(k + 1) * 0.12, 12, 10]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.75} /></mesh>; })}
  </>
);

const Caption: React.FC<{text: string; hot: string; f: number}> = ({text, hot, f}) => (
  <div style={{position: 'absolute', left: 60, right: 60, bottom: 380, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 22px', fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: 92, lineHeight: 1.12}}>
    {text.split(' ').map((w, k) => { const s = spring({frame: f - 5 - k * 4, fps: FPS, config: {damping: 11, stiffness: 170}}); return <span key={k} style={{transform: `scale(${s}) rotate(${(1 - s) * -14}deg)`, color: hot.includes(w) ? '#ffd23f' : '#fff', WebkitTextStroke: '16px #1c1020', paintOrder: 'stroke fill'}}>{w}</span>; })}
  </div>
);
const SHOTS = [0, 80, 165, 250, 330];
const Toons: React.FC = () => {
  const f = useCurrentFrame(); const {width, height} = useVideoConfig();
  const barb = useModel('Barbarian.glb'), rogue = useModel('Rogue.glb'), mage = useModel('Mage.glb');
  const n = SHOTS.filter((s, k) => k < 4 && f >= s).length - 1; const g = f - SHOTS[n], t = g / FPS, d = SHOTS[n + 1] - SHOTS[n], q = g / d;
  const props = useMemo(() => ({a: stick('#8a5a35'), b: stick('#8a5a35'), c: stick('#fff3d6', true), d: stick('#ff4f81', true)}), []);
  const e = Easing.inOut(Easing.cubic)(q);
  const walk = interpolate(t, [0, 1.7], [0, 1], cl);
  const cam = [
    <Cam p={[mix(e, -4.5, 0.6), mix(e, 1.2, 2.1), mix(e, 9, 7.4)]} look={[mix(e, -1, 0.3), 1.5, 0]} />,
    <Cam p={[mix(e, 2.6, -1.2), mix(e, 1.7, 1.9), mix(e, 5.2, 4.3)]} look={[0, 1.25, 0]} fov={36} />,
    <Cam p={[mix(e, 0.6, -0.4), 1.9, mix(e, 8.6, 4.8)]} look={[0, 1.35, 0]} fov={38} />,
    <Cam p={[Math.sin(-0.7 + e * 1.1) * 6, mix(e, 0.9, 1.9), Math.cos(-0.7 + e * 1.1) * 6]} look={[0, 1.45, 0]} fov={38} />,
  ][n];
  // circle wipe between shots
  const inn = n ? interpolate(g, [0, 9], [0, 1], {...cl, easing: Easing.out(Easing.cubic)}) : 1;
  const out = n < 3 ? interpolate(g, [d - 8, d], [1, 0], {...cl, easing: Easing.in(Easing.cubic)}) : 1;
  const r = Math.min(inn, out);
  const sky = ['linear-gradient(#5b3a7a,#f08a5d 60%)', 'linear-gradient(#5b3a7a,#f08a5d 60%)', '#2a2e47', '#8fe0ee'][n];
  return (
    <AbsoluteFill style={{background: ['#ffd23f', '#ffd23f', '#38bdf8', '#ff4f81'][r === inn && inn < 1 ? n : Math.min(3, n + 1)]}}>
      <AbsoluteFill style={{clipPath: r < 1 ? `circle(${r * 115}% at 50% 45%)` : undefined, background: sky}}>
        {barb && rogue && mage ? (
          <ThreeCanvas width={width} height={height} shadows flat gl={{antialias: true}}>
            {cam}
            {n < 2 ? <Camp t={f / FPS} /> : n === 2 ? <Prison /> : <Today t={t} />}
            {n === 0 ? <Actor key="0" gltf={barb} t={t} clips={[{name: 'Walking_A', from: 0, speed: 1.15}, {name: 'Interact', from: 1.7}]} pos={[mix(walk, -3.4, 0), 0, mix(walk, -1, 0.2)]} rot={mix(interpolate(t, [1.4, 1.9], [0, 1], cl), 1.2, 0.35)} held={props.a} /> : null}
            {n === 1 ? <Actor key="1" gltf={barb} t={t} clips={[{name: 'Sit_Floor_Idle', from: 0}, {name: 'Use_Item', from: 0.4, speed: 0.8}]} pos={[0, 0, 0]} rot={0.2} held={props.b} /> : null}
            {n === 2 ? <Actor key="2" gltf={rogue} t={t} clips={[{name: 'Idle', from: 0}, {name: 'Use_Item', from: 0.5}, {name: 'Cheer', from: 1.8}]} pos={[0, 0, 1]} rot={0.15} held={props.c} /> : null}
            {n === 3 ? <Actor key="3" gltf={mage} t={t} clips={[{name: 'Jump_Full_Short', from: 0}, {name: 'Cheer', from: 0.9}]} pos={[0, 0, 0]} hide={/Spellbook|Wand|Staff|Hat/} held={props.d} /> : null}
          </ThreeCanvas>
        ) : null}
      </AbsoluteFill>
      <Caption key={n} f={g} text={['Long ago, people chewed twigs', 'to scrub their teeth', 'Then one prisoner used a bone', 'and now you have this!'][n]} hot={['twigs', 'scrub', 'prisoner bone', 'this!'][n]} />
    </AbsoluteFill>
  );
};
registerRoot(() => <Composition id="Toon" component={Toons} width={1080} height={1920} fps={FPS} durationInFrames={330} />);
