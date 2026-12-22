// Places for the anime scenes, in metres. Drawn slightly out of focus behind the people, like a painted anime background.
import React from 'react';
import * as THREE from 'three';
import {SETS as TOON_SETS, ramp} from '../toon/stage';

type V3 = [number, number, number];
const rnd = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const Box: React.FC<{p: V3; s: V3; c: string; glow?: boolean; r?: V3; o?: number}> = ({p, s, c, glow, r, o}) => (
  <mesh position={p} rotation={r}><boxGeometry args={s} />{glow ? <meshBasicMaterial color={c} transparent={o != null} opacity={o ?? 1} fog={false} /> : <meshToonMaterial color={c} gradientMap={ramp} />}</mesh>
);
const Floor: React.FC<{c: string}> = ({c}) => <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[60, 60]} /><meshToonMaterial color={c} gradientMap={ramp} /></mesh>;
const Light: React.FC<{a: string; g: string; sun: string; i: number; k: number; from?: V3}> = ({a, g, sun, i, k, from = [3, 6, 4]}) => <><hemisphereLight args={[a, g, i]} /><directionalLight color={sun} intensity={k} position={from} /></>;
const Skyline: React.FC<{z: number; n: number; c: string[]; lit: string; seed: number; t: number; h?: number}> = ({z, n, c, lit, seed, t, h = 1}) => (
  <>{[...Array(n)].map((_, k) => {
    const w = 1 + rnd(seed + k) * 1.3, tall = (2.5 + rnd(seed + k * 3) * 6) * h, x = (k - n / 2) * 1.7;
    return <group key={k} position={[x, 0, z]}><Box p={[0, tall / 2 - 1, 0]} s={[w, tall, 1]} c={c[k % c.length]} glow />{[...Array(Math.floor(tall * 3))].map((_, j) => rnd(seed + k * 17 + j) > 0.5 ? <Box key={j} p={[(rnd(k + j * 7) - 0.5) * w * 0.75, -0.8 + (j / 3), 0.52]} s={[0.17, 0.12, 0.02]} c={lit} o={0.55 + 0.45 * Math.sin(t * 0.8 + j + k)} glow /> : null)}</group>;
  })}</>
);
const Clouds: React.FC<{t: number; c: string[]; y: number; z: number}> = ({t, c, y, z}) => (
  <>{[...Array(9)].map((_, k) => <group key={k} position={[((k * 5.3 + t * 0.25) % 40) - 20, y + ((k * 3) % 5) * 1.5, z - k * 0.5]} scale={0.5 + rnd(k) * 0.5}>
    {[0, 1].map((layer) => <group key={layer} position={[0, layer ? 0.28 : 0, layer ? 0.2 : 0]}>{[...Array(7)].map((_, j) => <mesh key={j} position={[j * 0.95 - 2.85, 0.3 + 0.75 * Math.sin((j / 6) * Math.PI) * (0.7 + rnd(j + k) * 0.6), 0]}><circleGeometry args={[(0.45 + 0.6 * Math.sin((j / 6) * Math.PI)) * (layer ? 0.85 : 1), 28]} /><meshBasicMaterial color={c[layer]} fog={false} /></mesh>)}<mesh position={[0, 0.1, 0]}><planeGeometry args={[5.9, 0.7]} /><meshBasicMaterial color={c[layer]} fog={false} /></mesh></group>)}
  </group>)}</>
);

const Bedroom: React.FC<{t: number}> = ({t}) => (
  <>
    <Light a="#8f8cff" g="#3b2a6b" sun="#c9b8ff" i={1.5} k={1.2} /><Floor c="#4a3a78" />
    <Box p={[0, 2, -2.7]} s={[14, 5, 0.1]} c="#4b3f88" />
    <Box p={[0.75, 1.85, -2.62]} s={[1.9, 1.7, 0.06]} c="#1b1f52" glow />
    <group position={[0.75, 1.15, -2.58]} scale={[0.115, 0.13, 0.02]}><Skyline z={0} n={9} c={['#2d2f78', '#3c3a92', '#262963']} lit="#ffd98a" seed={3} t={t} /></group>
    <mesh position={[1.25, 2.4, -2.56]}><circleGeometry args={[0.17, 32]} /><meshBasicMaterial color="#fff3c9" /></mesh>
    {[-0.2, 0.75, 1.7].map((x) => <Box key={x} p={[x, 1.85, -2.53]} s={[0.06, 1.8, 0.06]} c="#e9e4ff" />)}{[0.98, 2.72].map((y) => <Box key={y} p={[0.75, y, -2.53]} s={[2, 0.07, 0.08]} c="#e9e4ff" />)}
    <Box p={[-1.35, 1.35, -2.5]} s={[1.1, 0.05, 0.3]} c="#c79bff" />{[...Array(9)].map((_, k) => <Box key={k} p={[-1.8 + k * 0.11, 1.51 + rnd(k) * 0.03, -2.5]} s={[0.085, 0.26 + rnd(k) * 0.06, 0.2]} c={['#ff6fa8', '#6fe3ff', '#ffd36f', '#8f7bff'][k % 4]} />)}
    <Box p={[-1.35, 2.15, -2.6]} s={[0.75, 0.95, 0.03]} c="#ff7ab8" /><Box p={[-1.35, 2.15, -2.58]} s={[0.6, 0.8, 0.03]} c="#2a2460" /><mesh position={[-1.35, 2.2, -2.55]}><circleGeometry args={[0.2, 6]} /><meshBasicMaterial color="#6fe3ff" /></mesh>
    <Box p={[0, 2.95, -2.6]} s={[7, 0.05, 0.05]} c={`hsl(${290 + 40 * Math.sin(t)}, 100%, 72%)`} glow />
  </>
);
const ServerRoom: React.FC<{t: number}> = ({t}) => (
  <>
    <Light a="#7fd6ff" g="#0f2147" sun="#bfe9ff" i={1.4} k={1.1} /><Floor c="#1f3a68" /><fog attach="fog" args={['#12305e', 4, 15]} />
    {[-1, 1].flatMap((side) => [0, 1, 2, 3, 4].map((k) => (
      <group key={side + ':' + k} position={[side * 1.35, 0, -0.9 - k * 1.5]} rotation={[0, -side * 0.5, 0]}>
        <Box p={[0, 1.3, 0]} s={[1.1, 2.6, 0.7]} c="#26457c" />
        {[...Array(11)].map((_, j) => <group key={j}><Box p={[0, 0.25 + j * 0.215, 0.36]} s={[0.96, 0.17, 0.03]} c="#152a52" />{[0, 1, 2, 3].map((l) => <Box key={l} p={[-0.38 + l * 0.09, 0.25 + j * 0.215, 0.39]} s={[0.045, 0.045, 0.02]} c={rnd(j * 7 + l + k * 31) > 0.85 ? '#ff8f6b' : '#5dffc9'} o={Math.sin(t * (3 + rnd(j + l * 5) * 9) + j) > -0.2 ? 1 : 0.15} glow />)}<Box p={[0.2, 0.25 + j * 0.215, 0.385]} s={[0.4, 0.02, 0.02]} c="#47b8ff" glow /></group>)}
      </group>)))}
    {[0, 1, 2, 3, 4].map((k) => <Box key={k} p={[0, 2.95, -0.8 - k * 1.6]} s={[1, 0.04, 0.25]} c="#d5f3ff" glow />)}
    <Box p={[0, 1.4, -9]} s={[5, 3, 0.1]} c="#5cc8ff" glow />
  </>
);
const Cafe: React.FC<{t: number}> = ({t}) => (
  <>
    <Light a="#fff1dc" g="#a5684a" sun="#ffe0b0" i={1.7} k={1.5} /><Floor c="#a9714c" /><Box p={[0, 2, -2.9]} s={[14, 5, 0.1]} c="#c98a5e" />
    <Box p={[1, 1.75, -2.82]} s={[2.1, 1.7, 0.05]} c="#bdeaff" glow /><Box p={[1, 1.2, -2.79]} s={[2.1, 0.6, 0.03]} c="#9ad68a" glow />{[-0.05, 1, 2.05].map((x) => <Box key={x} p={[x, 1.75, -2.75]} s={[0.07, 1.8, 0.07]} c="#6b3f2a" />)}
    <Box p={[-1.35, 2.05, -2.8]} s={[1.3, 0.95, 0.05]} c="#2e4a3f" />{[0, 1, 2, 3].map((k) => <Box key={k} p={[-1.5 + rnd(k) * 0.1, 2.35 - k * 0.2, -2.76]} s={[0.6 + rnd(k) * 0.3, 0.05, 0.02]} c="#fff3d6" glow />)}
    <Box p={[-1.3, 0.55, -2]} s={[2, 1.1, 0.6]} c="#7a4a32" /><Box p={[-1.3, 1.13, -2]} s={[2.15, 0.07, 0.7]} c="#f0d3ab" />{[0, 1, 2].map((k) => <Box key={k} p={[-1.9 + k * 0.4, 1.25, -1.95]} s={[0.15, 0.19, 0.15]} c={['#ff8f8f', '#ffffff', '#8fd0ff'][k]} />)}
    {[-1.3, 0, 1.3].map((x, k) => <group key={x} position={[x, 2.75 + 0.02 * Math.sin(t + k), -1.6]}><Box p={[0, 0.7, 0]} s={[0.02, 1.4, 0.02]} c="#4a2f24" /><mesh><coneGeometry args={[0.23, 0.22, 20]} /><meshToonMaterial color="#3f8f7a" gradientMap={ramp} /></mesh><mesh position={[0, -0.12, 0]}><sphereGeometry args={[0.09, 16, 12]} /><meshBasicMaterial color="#fff0b8" /></mesh></group>)}
  </>
);
const Street: React.FC<{t: number}> = ({t}) => (
  <>
    <Light a="#a48bff" g="#2d2350" sun="#ffb3e0" i={1.5} k={1.2} /><Floor c="#3a3163" /><fog attach="fog" args={['#5a3f8f', 7, 26]} />
    <Skyline z={-15} n={20} c={['#4a3a8a', '#5a4499', '#3d3179']} lit="#ffd98a" seed={11} t={t} h={1.3} />
    {[-1, 1].flatMap((side) => [0, 1, 2].map((k) => <group key={side + ':' + k} position={[side * (2.3 + k * 0.25), 0, -2.2 - k * 2.6]}>
      <Box p={[0, 2.5, 0]} s={[1.9, 5, 2.4]} c={['#574a96', '#6b4f9f', '#4a4188'][k]} />
      <Box p={[-side * 0.99, 0.95, 0]} s={[0.04, 1.3, 1.8]} c={['#ffd08a', '#8af0ff', '#ff9ad0'][k]} glow />
      <Box p={[-side * 1.15, 2.3 + k * 0.3, 0.7]} s={[0.35, 1, 0.1]} c={['#ff5fa8', '#46e6ff', '#ffd23f'][(k + (side > 0 ? 1 : 0)) % 3]} o={Math.sin(t * 11 + k * 4) > -0.93 ? 1 : 0.4} glow />
      <Box p={[-side * 0.99, 1.85, 0]} s={[0.12, 0.13, 1.9]} c={k % 2 ? '#46e6ff' : '#ff5fa8'} glow /></group>))}
    {[...Array(18)].map((_, k) => <mesh key={k} position={[(rnd(k) - 0.5) * 5, 0.6 + rnd(k + 4) * 3, -4 - rnd(k + 9) * 5]}><circleGeometry args={[0.05 + rnd(k + 2) * 0.09, 20]} /><meshBasicMaterial color={['#ffd98a', '#ff9ad0', '#8af0ff'][k % 3]} transparent opacity={0.35 + 0.3 * Math.sin(t * 1.5 + k)} /></mesh>)}
  </>
);
const Rooftop: React.FC<{t: number}> = ({t}) => (
  <>
    <Light a="#ffe3cf" g="#a06a9a" sun="#ffc890" i={1.7} k={1.5} from={[-3, 4, 2]} /><Floor c="#c08aa5" />
    <mesh position={[2.6, 3.6, -27]}><circleGeometry args={[1.5, 48]} /><meshBasicMaterial color="#fff2c4" fog={false} /></mesh>
    <Clouds t={t} c={['#ffb3b0', '#ffe6d2']} y={3.4} z={-20} /><Skyline z={-13} n={20} c={['#a8648f', '#b8709a', '#955a86']} lit="#ffe3a0" seed={5} t={t} h={0.62} />
    <Box p={[0, 1.12, -2.3]} s={[16, 0.07, 0.07]} c="#f3e6f0" /><Box p={[0, 0.65, -2.3]} s={[16, 0.05, 0.05]} c="#f3e6f0" />{[...Array(17)].map((_, k) => <Box key={k} p={[-6.4 + k * 0.8, 0.56, -2.3]} s={[0.05, 1.12, 0.05]} c="#f3e6f0" />)}
    {[...Array(14)].map((_, k) => <mesh key={k} position={[((rnd(k) * 6 + t * 0.5) % 6) - 3, 3.2 - ((rnd(k + 3) * 3.4 + t * 0.35) % 3.4), -1.2 + rnd(k + 6) * 0.7]} rotation={[t + k, t * 1.3 + k, k]}><planeGeometry args={[0.055, 0.04]} /><meshBasicMaterial color="#ff9fc0" side={THREE.DoubleSide} /></mesh>)}
  </>
);
const small = (name: string): React.FC<{t: number}> => { const S = TOON_SETS[name].Set; return ({t}) => <group scale={0.66} position={[0, 0, -0.4]}><S t={t} /></group>; };
export type Look = {Set: React.FC<{t: number}>; sky: string; sun: string; fill: string; rim: string; k: number};
export const A_SETS: Record<string, Look> = {
  bedroom: {Set: Bedroom, sky: '#4b3f88', sun: '#fff0ff', fill: '#9a8fe0', rim: '#ff8fe0', k: 0.92},
  serverroom: {Set: ServerRoom, sky: '#12305e', sun: '#e6f6ff', fill: '#6fa6e0', rim: '#58d6ff', k: 0.92},
  cafe: {Set: Cafe, sky: '#c98a5e', sun: '#fff3df', fill: '#d9a88a', rim: '#ffe0a0', k: 1},
  street: {Set: Street, sky: 'linear-gradient(#2b1f5e, #8a4fa8 58%, #ff8fc0)', sun: '#fff0fa', fill: '#9a86e0', rim: '#ff7ac8', k: 0.94},
  rooftop: {Set: Rooftop, sky: 'linear-gradient(#5f7fd8, #ffa79a 45%, #ffdca0 62%)', sun: '#fff0dc', fill: '#d99ab0', rim: '#ffd9a0', k: 1},
  office: {Set: small('office'), sky: '#3f4f86', sun: '#ffffff', fill: '#a3b0dd', rim: '#ffd9a0', k: 1},
  classroom: {Set: small('classroom'), sky: '#ffe7a8', sun: '#ffffff', fill: '#d8bfa0', rim: '#ffffff', k: 1},
};
