// The 3D sets and hand-held objects, built from simple shapes. No textures or downloads, all pure functions of time.
import React from 'react';
import * as THREE from 'three';

type V3 = [number, number, number];
export const INK = '#1c1020';
export const ramp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const rnd = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const Toon: React.FC<{c: string}> = ({c}) => <meshToonMaterial color={c} gradientMap={ramp} />;
const Box: React.FC<{p: V3; s: V3; c: string; r?: V3}> = ({p, s, c, r}) => <mesh position={p} rotation={r} castShadow receiveShadow><boxGeometry args={s} /><Toon c={c} /></mesh>;
const Cyl: React.FC<{p: V3; r: number; h: number; c: string; rot?: V3; top?: number}> = ({p, r, h, c, rot, top}) => <mesh position={p} rotation={rot} castShadow><cylinderGeometry args={[top ?? r, r, h, 12]} /><Toon c={c} /></mesh>;
const Floor: React.FC<{c: string}> = ({c}) => <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[80, 80]} /><Toon c={c} /></mesh>;
const Wall: React.FC<{c: string; z?: number}> = ({c, z = -3.2}) => <Box p={[0, 4.5, z - 0.1]} s={[34, 9, 0.2]} c={c} />;
const Light: React.FC<{sky: string; ground: string; sun: string; i?: number; k?: number}> = ({sky, ground, sun, i = 1.6, k = 2.3}) => (
  <>
    <hemisphereLight args={[sky, ground, i]} />
    <directionalLight color={sun} intensity={k} position={[5, 9, 7]} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} />
  </>
);
const Trees: React.FC<{n: number; leaf: string[]}> = ({n, leaf}) => (
  <>{[...Array(n)].map((_, k) => <group key={k} position={[(k % 2 ? 1 : -1) * (3.6 + rnd(k) * 6), 0, -2.5 - k * 1.05]}><Cyl p={[0, 0.9, 0]} r={0.22} top={0.13} h={1.8} c="#6b3f33" /><mesh position={[0, 2.6, 0]} castShadow><icosahedronGeometry args={[1.1 + rnd(k + 9) * 0.5, 0]} /><Toon c={leaf[k % leaf.length]} /></mesh></group>)}</>
);
const Motes: React.FC<{t: number; c: string; n?: number; o?: number}> = ({t, c, n = 22, o = 0.6}) => (
  <>{[...Array(n)].map((_, k) => <mesh key={k} position={[-3.4 + rnd(k + 7) * 6.8, (rnd(k) * 6 + t * (0.25 + rnd(k + 3) * 0.6)) % 6, -1.8 + rnd(k + 5) * 3]}><sphereGeometry args={[0.03 + rnd(k + 1) * 0.07, 10, 8]} /><meshBasicMaterial color={c} transparent opacity={o} /></mesh>)}</>
);
const Table: React.FC<{p?: V3; c?: string; w?: number}> = ({p = [2, 0, -1.4], c = '#8a5a3a', w = 2.2}) => (
  <group position={p}><Box p={[0, 1, 0]} s={[w, 0.14, 1.1]} c={c} />{[-1, 1].map((k) => <Box key={k} p={[k * (w / 2 - 0.15), 0.5, 0]} s={[0.14, 1, 0.9]} c={c} />)}</group>
);
const Shelf: React.FC<{p: V3; colors: string[]; c?: string}> = ({p, colors, c = '#7a5238'}) => (
  <group position={p}>{[0, 1, 2].map((row) => <group key={row} position={[0, 0.9 + row * 1.15, 0]}><Box p={[0, 0, 0]} s={[3, 0.1, 0.6]} c={c} />{[...Array(6)].map((_, k) => <Box key={k} p={[-1.2 + k * 0.48, 0.05 + (0.45 + rnd(k + row * 9) * 0.35) / 2, 0]} s={[0.36, 0.45 + rnd(k + row * 9) * 0.35, 0.36]} c={colors[(k + row) % colors.length]} />)}</group>)}</group>
);

const Camp: React.FC<{t: number}> = ({t}) => (
  <>
    <fog attach="fog" args={['#f08a5d', 10, 36]} />
    <Light sky="#ffd9a8" ground="#5b3a5e" sun="#ffd29a" /><Floor c="#c9874f" />
    <mesh position={[2.5, 6, -28]}><circleGeometry args={[4.6, 48]} /><meshBasicMaterial color="#ffe9a8" fog={false} /></mesh>
    {[...Array(9)].map((_, k) => <mesh key={k} position={[-18 + k * 4.6, 0, -17 - rnd(k) * 5]}><coneGeometry args={[3 + rnd(k + 4) * 2.5, 4 + rnd(k) * 6, 5]} /><Toon c={k % 2 ? '#8f4a55' : '#a85a55'} /></mesh>)}
    <Trees n={12} leaf={['#7da34f', '#5f8f4a', '#5f8f4a']} />
    <group position={[2.1, 0, -0.4]}>
      {[0, 1, 2].map((k) => <Cyl key={k} p={[0, 0.13, 0]} r={0.1} h={1.2} c="#5a3428" rot={[0, k * 1.05, Math.PI / 2 - 0.25]} />)}
      {[0, 1, 2].map((k) => <mesh key={'f' + k} position={[Math.sin(t * 9 + k * 2) * 0.06, 0.5 + k * 0.05, k * 0.08]} scale={[1 - k * 0.27, (1 + 0.18 * Math.sin(t * 14 + k)) * (1 - k * 0.25), 1 - k * 0.27]}><coneGeometry args={[0.38, 1, 7]} /><meshBasicMaterial color={['#ff6a2b', '#ffb02e', '#fff1a6'][k]} fog={false} /></mesh>)}
      <pointLight color="#ff8a3c" intensity={9 + 3 * Math.sin(t * 17)} position={[0, 1.1, 0.4]} distance={7} />
    </group>
    <Motes t={t} c="#ffd27a" n={16} o={0.8} />
  </>
);
const Village: React.FC<{t: number}> = ({t}) => (
  <>
    <fog attach="fog" args={['#bfe6f5', 14, 44]} />
    <Light sky="#ffffff" ground="#7fae6a" sun="#fff2cf" i={1.8} /><Floor c="#8cc465" />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow><planeGeometry args={[3.6, 60]} /><Toon c="#e0c48f" /></mesh>
    {[-1, 1].flatMap((s) => [0, 1, 2].map((k) => (
      <group key={s + ':' + k} position={[s * (4.3 + k * 0.5), 0, -4 - k * 4.5]} rotation={[0, -s * 0.35, 0]}>
        <Box p={[0, 1.3, 0]} s={[3, 2.6, 2.6]} c={['#f3dcb4', '#e9c9a0', '#f7e7c8'][k]} />
        <mesh position={[0, 3.4, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[2.6, 1.8, 4]} /><Toon c={['#c4533f', '#9c4a58', '#b8693a'][k]} /></mesh>
        <Box p={[0, 0.8, 1.32]} s={[0.8, 1.6, 0.08]} c="#6b4330" /><Box p={[-0.95, 1.5, 1.32]} s={[0.6, 0.6, 0.08]} c="#8fd3f0" /><Box p={[0.95, 1.5, 1.32]} s={[0.6, 0.6, 0.08]} c="#8fd3f0" />
      </group>)))}
    {[0, 1, 2, 3].map((k) => <group key={k} position={[((k * 7 + t * 0.4) % 26) - 13, 8 + (k % 2) * 2, -20]}>{[0, 1, 2].map((j) => <mesh key={j} position={[j * 1.2 - 1.2, j === 1 ? 0.4 : 0, 0]}><sphereGeometry args={[1 + (j === 1 ? 0.4 : 0), 12, 10]} /><meshBasicMaterial color="#ffffff" fog={false} /></mesh>)}</group>)}
  </>
);
const Prison: React.FC<{t: number}> = ({t}) => (
  <>
    <Light sky="#9db3e2" ground="#1d2036" sun="#cfe0ff" i={1.25} /><Floor c="#4b5170" /><Wall c="#5d6485" z={-3} />
    {[...Array(45)].map((_, k) => <Box key={k} p={[-9 + (k % 9) * 2.3 + (Math.floor(k / 9) % 2) * 1.1, 0.6 + Math.floor(k / 9) * 1.25, -2.95]} s={[2.15, 1.12, 0.14]} c={rnd(k) > 0.5 ? '#6a7296' : '#737ba0'} />)}
    <Box p={[2.3, 4.2, -2.85]} s={[1.5, 1.3, 0.1]} c="#bcd6ff" />{[-0.45, 0, 0.45].map((x) => <Cyl key={x} p={[2.3 + x, 4.2, -2.75]} r={0.05} h={1.3} c="#23273c" />)}
    {[-3.4, -2.3, 2.3, 3.4].map((x) => <Cyl key={x} p={[x, 3.4, 2.2]} r={0.08} h={7} c="#23273c" />)}
    <Box p={[-1.9, 0.35, -1.9]} s={[3, 0.7, 1.1]} c="#7a5238" /><Box p={[-3, 0.8, -1.9]} s={[0.7, 0.25, 0.9]} c="#c9cde0" />
    <Motes t={t} c="#cfe0ff" n={18} o={0.35} />
  </>
);
const Workshop: React.FC<{t: number}> = ({t}) => (
  <>
    <Light sky="#ffe6c2" ground="#6b4a3a" sun="#ffe0ad" /><Floor c="#a87850" /><Wall c="#d49a62" />
    {[...Array(12)].map((_, k) => <Box key={k} p={[-11 + k * 2, 4.5, -3.12]} s={[0.12, 9, 0.1]} c="#b57d4b" />)}
    <Table p={[2.1, 0, -1.6]} /><Box p={[1.7, 1.3, -1.6]} s={[0.6, 0.45, 0.5]} c="#4fa3c7" /><Box p={[2.6, 1.2, -1.5]} s={[0.4, 0.25, 0.4]} c="#e2b04a" />
    {[[-2.6, 3.6, 0.95, 1], [-1.2, 4.6, 0.6, -1.6], [2.6, 4.4, 1.1, 0.85]].map(([x, y, r, w], k) => (
      <group key={k} position={[x, y, -2.95]} rotation={[0, 0, t * w]}><mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[r, r, 0.2, 24]} /><Toon c={['#5b6b8c', '#c4533f', '#5b6b8c'][k]} /></mesh>{[...Array(8)].map((_, j) => <Box key={j} p={[Math.cos((j * Math.PI) / 4) * r, Math.sin((j * Math.PI) / 4) * r, 0]} s={[0.26, 0.26, 0.2]} c={['#5b6b8c', '#c4533f', '#5b6b8c'][k]} r={[0, 0, (j * Math.PI) / 4]} />)}<mesh position={[0, 0, 0.12]}><circleGeometry args={[r * 0.35, 20]} /><meshBasicMaterial color="#2c2333" /></mesh></group>))}
    <Box p={[-2.9, 0.55, -1.7]} s={[1.3, 1.1, 1.1]} c="#b98452" /><Motes t={t} c="#fff1cf" />
  </>
);
const Shop: React.FC<{t: number}> = ({t}) => (
  <>
    <Light sky="#fff4e6" ground="#a05a6a" sun="#ffffff" i={1.8} k={1.9} /><Floor c="#f0d9c0" /><Wall c="#ff9f80" />
    <Shelf p={[-2.3, 0, -2.6]} colors={['#ffd23f', '#3fb8af', '#ff5d73', '#5a7dff']} /><Shelf p={[2.3, 0, -2.6]} colors={['#ff5d73', '#5a7dff', '#ffd23f', '#3fb8af']} />
    {[...Array(12)].map((_, k) => <Box key={k} p={[-5.5 + k, 5, -2.2]} s={[1, 0.12, 1.6]} r={[0.45, 0, 0]} c={k % 2 ? '#ffffff' : '#e8415a'} />)}
    <Motes t={t} c="#ffffff" n={10} />
  </>
);
const Office: React.FC<{t: number}> = ({t}) => (
  <>
    <Light sky="#ffffff" ground="#5b6b9c" sun="#fff5e0" i={1.7} k={2} /><Floor c="#9aa9d4" /><Wall c="#3f4f86" />
    {[-3.2, 0.1, 3.4].map((x, k) => <group key={k} position={[x, 4, -3.02]}><Box p={[0, 0, 0]} s={[2.5, 3, 0.1]} c="#ffd9a0" />{[...Array(5)].map((_, j) => <Box key={j} p={[-0.95 + j * 0.48, -1 + rnd(j + k * 5) * 0.5, 0.07]} s={[0.4, 1 + rnd(j + k * 5) * 1, 0.04]} c="#e08a6a" />)}<Box p={[0, 0, 0.1]} s={[0.08, 3, 0.05]} c="#2b3763" /></group>)}
    <Table p={[2.1, 0, -1.4]} c="#e8e2d6" /><Box p={[2.2, 1.45, -1.6]} s={[1, 0.65, 0.08]} c="#23273c" /><Cyl p={[1.4, 1.2, -1.2]} r={0.1} h={0.28} c="#ff5d73" />
    <Cyl p={[-2.8, 0.4, -2]} r={0.35} h={0.8} c="#c4533f" /><mesh position={[-2.8, 1.5, -2]} castShadow><icosahedronGeometry args={[0.8, 0]} /><Toon c="#4fa35a" /></mesh><Motes t={t} c="#fff1cf" n={10} o={0.4} />
  </>
);
const Classroom: React.FC<{t: number}> = ({t}) => (
  <>
    <Light sky="#ffffff" ground="#b98a5a" sun="#fff2cf" i={1.8} k={1.9} /><Floor c="#dba867" /><Wall c="#ffe7a8" />
    <Box p={[0, 4, -3.05]} s={[5.6, 3, 0.12]} c="#8a5a3a" /><Box p={[0, 4, -2.98]} s={[5.3, 2.7, 0.1]} c="#2f7a5c" />
    {[-1.7, 0, 1.7].map((x, k) => <mesh key={k} position={[x, 4.1 + Math.sin(t * 2 + k) * 0.06, -2.9]} rotation={[0, 0, k * 0.4]}>{k === 1 ? <circleGeometry args={[0.6, 24]} /> : <circleGeometry args={[0.65, k ? 3 : 4]} />}<meshBasicMaterial color={['#ff9f80', '#ffd23f', '#8fe0ee'][k]} /></mesh>)}
    <Table p={[2.2, 0, -1.2]} w={1.8} c="#c98a4e" /><Box p={[1.8, 1.25, -1.2]} s={[0.35, 0.35, 0.35]} c="#ff5d73" /><Box p={[2.3, 1.25, -1.1]} s={[0.35, 0.35, 0.35]} c="#5a7dff" /><Box p={[2.05, 1.6, -1.15]} s={[0.35, 0.35, 0.35]} c="#ffd23f" />
    <Shelf p={[-3.6, 0, -2.5]} colors={['#5a7dff', '#ffd23f', '#4fa35a', '#ff5d73']} />
  </>
);
const Bathroom: React.FC<{t: number}> = ({t}) => (
  <>
    <Light sky="#ffffff" ground="#8fd3e8" sun="#ffffff" i={1.6} k={1.8} /><Floor c="#bfe9f3" /><Wall c="#8fe0ee" />
    {[...Array(60)].map((_, k) => <Box key={k} p={[-7 + (k % 10) * 1.55, 0.7 + Math.floor(k / 10) * 1.55, -3]} s={[1.46, 1.46, 0.1]} c={(k + Math.floor(k / 10)) % 2 ? '#5cc4dc' : '#7dd6e8'} />)}
    <Box p={[2.1, 0.6, -1.9]} s={[1.8, 1.2, 1]} c="#f4fbff" /><Cyl p={[2.1, 1.35, -2.2]} r={0.06} h={0.4} c="#aab7c9" /><mesh position={[2.1, 3.4, -2.9]}><circleGeometry args={[1, 40]} /><meshBasicMaterial color="#e6fdff" /></mesh>
    <Motes t={t} c="#ffffff" n={30} o={0.8} />
  </>
);
export const SETS: Record<string, {Set: React.FC<{t: number}>; sky: string}> = {
  camp: {Set: Camp, sky: 'linear-gradient(#5b3a7a, #f08a5d 62%)'},
  village: {Set: Village, sky: 'linear-gradient(#5fb7ea, #d6f1fb 60%)'},
  prison: {Set: Prison, sky: '#2a2e47'}, workshop: {Set: Workshop, sky: '#d49a62'}, shop: {Set: Shop, sky: '#ff9f80'},
  office: {Set: Office, sky: '#3f4f86'}, classroom: {Set: Classroom, sky: '#ffe7a8'}, bathroom: {Set: Bathroom, sky: '#8fe0ee'},
};

/** An object for the right hand, with the same ink outline as the characters. */
export const held = (kind: string): THREE.Group | null => {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, c: string, p: V3 = [0, 0, 0], s: V3 = [1, 1, 1], r: V3 = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({color: c, gradientMap: ramp}));
    m.position.set(...p); m.scale.set(...s); m.rotation.set(...r); m.castShadow = true;
    const mat = new THREE.MeshBasicMaterial({color: INK, side: THREE.BackSide});
    mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.02;'); };
    const l = new THREE.Mesh(geo, mat);
    l.position.copy(m.position); l.scale.copy(m.scale); l.rotation.copy(m.rotation);
    g.add(m, l);
  };
  const cyl = (r: number, h: number, r2 = r) => new THREE.CylinderGeometry(r2, r, h, 14);
  const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
  const ball = (r: number) => new THREE.SphereGeometry(r, 14, 10);
  if (kind === 'twig') { add(cyl(0.04, 0.85), '#8a5a35'); add(ball(0.1), '#5fae4a', [0.06, 0.44, 0], [1, 1.6, 0.4]); }
  else if (kind === 'bone' || kind === 'bonebrush') { add(cyl(0.055, 0.7), '#fff3d6'); for (const [x, y] of [[-0.07, -0.36], [0.07, -0.36], ...(kind === 'bone' ? [[-0.07, 0.36], [0.07, 0.36]] : [])]) add(ball(0.09), '#fff3d6', [x, y, 0]); if (kind === 'bonebrush') add(box(0.16, 0.26, 0.11), '#6b4a3a', [0.1, 0.24, 0]); }
  else if (kind === 'toothbrush') { add(cyl(0.05, 0.85), '#ff4f81'); add(box(0.15, 0.26, 0.11), '#ffffff', [0.1, 0.3, 0]); }
  else if (kind === 'book') { add(box(0.5, 0.62, 0.14), '#3f6fd1', [0, 0.25, 0]); add(box(0.44, 0.56, 0.16), '#fff6df', [0.05, 0.25, 0]); }
  else if (kind === 'letter') add(box(0.5, 0.62, 0.02), '#fff6df', [0, 0.28, 0]);
  else if (kind === 'box') { add(box(0.55, 0.5, 0.5), '#d9a066', [0, 0.25, 0]); add(box(0.12, 0.52, 0.52), '#f2e2c0', [0, 0.25, 0]); }
  else if (kind === 'coin') add(cyl(0.26, 0.07), '#ffd23f', [0, 0.25, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  else if (kind === 'hammer') { add(cyl(0.05, 0.8), '#8a5a35', [0, 0.15, 0]); add(box(0.46, 0.22, 0.22), '#7f8aa5', [0, 0.55, 0]); }
  else if (kind === 'cup') { add(cyl(0.15, 0.36, 0.2), '#ffffff', [0, 0.15, 0]); add(cyl(0.17, 0.03), '#6b3f2a', [0, 0.33, 0]); }
  else if (kind === 'phone') { add(box(0.3, 0.56, 0.06), '#23273c', [0, 0.25, 0]); add(box(0.25, 0.46, 0.075), '#8fe0ee', [0, 0.25, 0]); }
  else if (kind === 'clay') { add(ball(0.24), '#ffd23f', [0, 0.18, 0], [1.1, 0.9, 1]); add(ball(0.14), '#ff5d73', [0.14, 0.36, 0]); }
  else if (kind === 'bottle') { add(cyl(0.14, 0.45), '#4fa35a', [0, 0.15, 0]); add(cyl(0.06, 0.2), '#4fa35a', [0, 0.45, 0]); }
  else if (kind === 'pencil') { add(cyl(0.055, 0.7), '#ffd23f', [0, 0.1, 0]); add(cyl(0.055, 0.14, 0.005), '#f3dcb4', [0, 0.52, 0]); add(cyl(0.058, 0.1), '#ff8fa3', [0, -0.28, 0]); }
  else return null;
  return g;
};
