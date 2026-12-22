// Places of the automatic stories: twelve drawn sets (800 x 640), a table, and the world around them.
import React from 'react';
import {hash01} from '../../motion';
import {CORAL, GREEN, INK, MINT, SUN} from '../kit';
import {House, Sign, Window} from '../world';
import type {Room, StoryPlan} from './spec';

export type World = {sky: string[]; hills: [string, string]; ground: string; grass: string; tree: [string, string]; shade: string; accent: string; day: boolean};
export const WORLDS: Record<StoryPlan['palette'], World> = {
  day: {sky: ['#6fb3d9', '#bfe0e6', '#ffe9c0'], hills: ['#8fc3b0', '#6fa98f'], ground: '#a9764f', grass: '#7fb069', tree: ['#3f8a68', '#2f7560'], shade: '43,24,16', accent: '#ffd24a', day: true},
  night: {sky: ['#1e1740', '#4a2f72', '#a4577f'], hills: ['#5b4180', '#473467'], ground: '#2f2650', grass: '#4d3f7a', tree: ['#2a5a5e', '#24504f'], shade: '18,12,43', accent: '#5eead4', day: false},
  sunset: {sky: ['#7a4d86', '#e58a6f', '#ffd9a0'], hills: ['#b46a6b', '#8d5262'], ground: '#6d4048', grass: '#a8714f', tree: ['#5d4a5e', '#4d3d55'], shade: '48,20,28', accent: '#ffb35c', day: true},
  sea: {sky: ['#3f8fc4', '#a5dcea', '#e9f6e6'], hills: ['#5fb0c4', '#3f90ad'], ground: '#c9a877', grass: '#e6cf9b', tree: ['#3f8a68', '#2f7560'], shade: '8,34,54', accent: '#4fd8eb', day: true},
  forest: {sky: ['#86c5bd', '#cfe9cf', '#f7f0c8'], hills: ['#6aa587', '#4c8a6c'], ground: '#6b5138', grass: '#5c9a55', tree: ['#2f7550', '#235f45'], shade: '16,38,28', accent: '#8be28b', day: true},
};

// wall, roof, floor: two variants per kind so two similar places in one story still look different
const TONE: Record<string, [string, string, string][]> = {
  home: [['#e8a58c', '#a8475d', '#8a4a4f'], ['#8fb8b0', '#33596b', '#5a6f70']],
  office: [['#f0cf9c', '#a55a3f', '#8f5f43'], ['#b9cbe6', '#4d5f94', '#6c7896']],
  lab: [['#bcd9e2', '#3f6785', '#6f8a97'], ['#cfe0c8', '#4f7a62', '#7a9080']],
  kitchen: [['#f3dfb4', '#c06a3a', '#a9744c'], ['#cfe6dc', '#3f8a7a', '#7d9a8e']],
  shop: [['#f2d7c4', '#c2505a', '#9a6a55'], ['#d9e0f2', '#5a5fb0', '#7a7fa0']],
  workshop: [['#d8bf9c', '#7a5438', '#7b5a42'], ['#b8c4c8', '#55666e', '#6a767c']],
  datacenter: [['#3d3a72', '#5a4a94', '#27244e'], ['#2f4f66', '#3f7a94', '#213a4c']],
  school: [['#f0e3b8', '#4f8a6a', '#a8794c'], ['#cde0ee', '#c2703f', '#8a7a6a']],
  hall: [['#d8c3e6', '#5d4a80', '#7b5a46'], ['#ecd9b0', '#8a5a3c', '#7d5a40']],
};
const Shelf: React.FC<{x: number; y: number; w: number; seed: number; bottle?: boolean}> = ({x, y, w, seed, bottle}) => (
  <g transform={`translate(${x} ${y})`}>
    <rect width={w} height={11} rx={4} fill={INK} opacity={0.45} />
    {Array.from({length: Math.floor(w / 34)}, (_, i) => { const h = 34 + hash01(seed + i) * 34; return <rect key={i} x={7 + i * 33} y={-h} width={24} height={h} rx={bottle ? 8 : 3} fill={[CORAL, SUN, '#f7ead8', '#8d86c9', GREEN, '#63b7ea'][Math.floor(hash01(seed * 3 + i) * 6)]} />; })}
  </g>
);

const Decor: Record<Room['kind'], React.FC<{f: number; day: boolean}>> = {
  home: ({day}) => <g><Window x={30} y={56} day={day} /><circle cx={742} cy={250} r={210} fill="url(#lamp)" opacity={day ? 0.4 : 1} /><path d="M742 596V262" stroke={INK} strokeOpacity={0.6} strokeWidth={10} /><path d="M700 272l20 -86h44l20 86z" fill="#ffe2ad" /><g transform="translate(20 430)"><rect width={230} height={130} rx={34} fill="#5a4a94" /><rect x={-14} y={62} width={258} height={104} rx={30} fill="#6c5bb0" /></g></g>,
  office: ({day}) => <g><Window x={30} y={56} day={day} /><g transform="translate(222 60)"><rect width={150} height={104} rx={8} fill="#fff" stroke="#b9845a" strokeWidth={7} /><path d="M18 82l28 -26l26 12l30 -36l30 -14" stroke={CORAL} strokeWidth={7} fill="none" strokeLinecap="round" /></g><g transform="translate(700 400)"><rect width={86} height={198} rx={6} fill="#8d99ad" />{[0, 1, 2].map((k) => <g key={k}><rect x={9} y={12 + k * 62} width={68} height={50} rx={4} fill="#a9b4c6" /><path d={`M32 ${36 + k * 62}h22`} stroke={INK} strokeWidth={5} strokeLinecap="round" /></g>)}</g></g>,
  lab: ({day}) => <g><Window x={30} y={56} day={day} /><Shelf x={224} y={128} w={176} seed={3} bottle /><Shelf x={224} y={222} w={176} seed={8} bottle /><g transform="translate(706 440)"><rect width={84} height={158} rx={8} fill="#e8eef2" stroke="#8ba0ae" strokeWidth={5} /><circle cx={42} cy={44} r={24} fill="#8fd3c8" stroke="#8ba0ae" strokeWidth={5} /><path d="M18 96h48M18 120h48" stroke="#8ba0ae" strokeWidth={6} strokeLinecap="round" /></g></g>,
  kitchen: ({f, day}) => <g><Window x={30} y={56} day={day} /><path d="M218 74H420" stroke={INK} strokeOpacity={0.55} strokeWidth={8} strokeLinecap="round" />{[0, 1, 2].map((k) => <g key={k} transform={`translate(${250 + k * 66} 76) rotate(${Math.sin(f / 24 + k) * 3})`}><path d="M0 0V44" stroke="#77695a" strokeWidth={7} /><circle cy={64} r={24} fill={['#8a8f9c', '#c98f55', '#6d7480'][k]} /></g>)}<g transform="translate(640 420)"><rect width={150} height={178} rx={8} fill="#f4f1ea" stroke="#9a8f80" strokeWidth={5} /><rect x={18} y={58} width={114} height={92} rx={8} fill="#3b3346" /><rect x={28} y={68} width={94} height={72} rx={5} fill="#f0a63c" opacity={0.55 + 0.25 * Math.sin(f / 7)} />{[0, 1, 2].map((k) => <circle key={k} cx={38 + k * 37} cy={30} r={10} fill="#9a8f80" />)}</g></g>,
  shop: () => <g>{Array.from({length: 8}, (_, i) => <path key={i} d={`M${i * 100} 0h100v34a50 30 0 0 1 -100 0z`} fill={i % 2 ? '#fff' : CORAL} />)}<Shelf x={26} y={178} w={210} seed={12} /><Shelf x={26} y={282} w={210} seed={17} bottle /><Shelf x={570} y={178} w={206} seed={23} bottle /><Shelf x={570} y={282} w={206} seed={29} /></g>,
  workshop: ({f}) => <g><rect x={30} y={56} width={340} height={150} rx={8} fill="#b08a5c" />{[[80, 0], [160, 1], [240, 2], [318, 0]].map(([x, t], i) => <g key={i} transform={`translate(${x} 78)`} strokeLinecap="round"><path d="M0 0V96" stroke="#5b3c24" strokeWidth={11} />{t === 0 ? <path d="M-24 8H24" stroke="#77808c" strokeWidth={22} /> : t === 1 ? <path d="M-14 -4a18 18 0 1 0 28 0" stroke="#77808c" strokeWidth={11} fill="none" /> : <path d="M-14 30L14 30L10 96L-10 96z" fill="#9aa4b0" />}</g>)}<g transform={`translate(728 500) rotate(${f * 1.2})`}>{Array.from({length: 8}, (_, i) => <rect key={i} x={-11} y={-76} width={22} height={30} rx={4} fill="#77808c" transform={`rotate(${i * 45})`} />)}<circle r={58} fill="#77808c" /><circle r={22} fill="#4b535e" /></g></g>,
  datacenter: ({f}) => <g>{[22, 172, 520, 666].map((x, r) => <g key={x} transform={`translate(${x} 96)`}><rect width={124} height={502} rx={10} fill="#1d1a3e" stroke="#6d66b3" strokeWidth={5} />{Array.from({length: 9}, (_, k) => <g key={k} transform={`translate(12 ${14 + k * 54})`}><rect width={100} height={42} rx={6} fill="#37326f" /><circle cx={16} cy={21} r={6} fill={Math.floor(f / 6 + k * 2 + r) % 3 ? GREEN : '#2a6b4a'} /><circle cx={34} cy={21} r={6} fill={Math.floor(f / 9 + k + r * 2) % 2 ? SUN : '#7a6540'} /><path d="M52 21h36" stroke="#6d66b3" strokeWidth={7} strokeLinecap="round" /></g>)}</g>)}<path d="M0 40H800" stroke="#6d66b3" strokeWidth={12} />{[0, 1, 2, 3, 4].map((k) => <circle key={k} cx={(f * 5 + k * 170) % 800} cy={40} r={8} fill={MINT} />)}</g>,
  school: ({day}) => <g><g transform="translate(222 48)"><rect width={360} height={176} rx={8} fill="#2f5d50" stroke="#8a6a45" strokeWidth={11} /><path d="M30 40h120M30 72h84M220 126q30 -90 60 0t50 0" stroke="#fff" strokeOpacity={0.45} strokeWidth={6} fill="none" strokeLinecap="round" /></g><Window x={26} y={56} day={day} /></g>,
  hall: () => <g>{[40, 220, 440, 620].map((x, i) => <g key={x} transform={`translate(${x} 56)`}><path d="M0 210V70a70 70 0 0 1 140 0V210z" fill={['#7db4e8', '#ffd24a', '#8fd3c8', '#f2a59a'][i]} stroke="#6d5b93" strokeWidth={9} /><path d="M70 0V210M0 116H140" stroke="#6d5b93" strokeWidth={6} /></g>)}<path d="M0 330H800" stroke="#fff" strokeOpacity={0.25} strokeWidth={10} /></g>,
  field: ({f, day}) => <g><Air day={day} f={f} /><path d="M0 380Q200 270 420 340T800 300V640H0z" fill="#8bbf6d" /><path d="M0 470Q300 400 800 450V640H0z" fill="#6fa757" />{Array.from({length: 26}, (_, i) => <path key={i} d={`M${20 + i * 31} ${500 + hash01(i) * 90}q${Math.sin(f / 20 + i) * 5} -20 ${Math.sin(f / 20 + i) * 9} -34`} stroke="#d9c25a" strokeWidth={6} strokeLinecap="round" fill="none" />)}</g>,
  street: ({f, day}) => <g><Air day={day} f={f} />{[[0, 300, '#c97b63'], [150, 380, '#7d8fb8'], [310, 260, '#d9b26a'], [470, 350, '#6fa28f'], [630, 300, '#b286b0']].map(([x, h, c], i) => <g key={i}><rect x={x as number} y={540 - (h as number)} width={156} height={h as number} fill={c as string} />{Array.from({length: 6}, (_, k) => <rect key={k} x={(x as number) + 26 + (k % 2) * 62} y={566 - (h as number) + Math.floor(k / 2) * 68} width={40} height={44} rx={4} fill={day ? '#d6eef7' : hash01(i * 7 + k) > 0.35 ? '#ffe2ad' : '#4a4468'} />)}</g>)}<path d="M0 530H800V640H0z" fill="#5d5a6b" /><path d="M20 616H780" stroke="#fff" strokeOpacity={0.6} strokeWidth={8} strokeDasharray="60 40" /></g>,
  harbor: ({f, day}) => <g><Air day={day} f={f} /><path d="M0 330H800V640H0z" fill="#3f90ad" />{[0, 1, 2].map((r) => <path key={r} d={`M${-60 + ((f * (0.5 + r * 0.2)) % 60)} ${360 + r * 44}${'q15 -13 30 0t30 0'.repeat(15)}`} stroke="#bfe6ee" strokeOpacity={0.7} strokeWidth={5} fill="none" />)}<g transform={`translate(${400 + Math.sin(f / 60) * 20} ${326 + Math.sin(f / 18) * 4})`}><path d="M-110 0H110L84 46H-84z" fill="#7a4f2a" /><path d="M0 0V-170" stroke="#5b3c24" strokeWidth={9} /><path d="M8 -160Q90 -100 8 -20z" fill="#fff" /><path d="M-8 -150Q-70 -90 -8 -24z" fill="#f2e2c0" /></g><path d="M0 540H800V640H0z" fill="#a9764f" /><path d="M0 562H800M0 598H800M140 540V640M330 540V640M520 540V640M700 540V640" stroke="#7a4f2a" strokeWidth={5} /></g>,
};
const Air: React.FC<{f: number; day: boolean}> = ({f, day}) => (
  <g>
    <rect width={800} height={640} fill={day ? '#a9dcf0' : '#3a2f66'} />
    <circle cx={690} cy={92} r={44} fill={day ? '#fff3c4' : '#ffe9c9'} />
    {[0, 1].map((i) => <g key={i} transform={`translate(${((f * 0.4 + i * 420) % 960) - 80} ${70 + i * 66})`} fill="#fff" opacity={day ? 0.8 : 0.15}><ellipse rx={64} ry={17} /><ellipse cx={-16} cy={-13} rx={30} ry={18} /><ellipse cx={18} cy={-16} rx={24} ry={18} /></g>)}
  </g>
);
export const OPEN_AIR = ['field', 'street', 'harbor'];

export const Place: React.FC<{room: Room; index: number; x: number; y: number; f: number; day: boolean; children: React.ReactNode}> = ({room, index, x, y, f, day, children}) => {
  const Set = Decor[room.kind];
  if (OPEN_AIR.includes(room.kind)) {
    const id = `cut${index}`;
    return (
      <g transform={`translate(${x} ${y})`}>
        <clipPath id={id}><rect width={800} height={640} rx={26} /></clipPath>
        <g clipPath={`url(#${id})`}><Set f={f} day={day} /></g>
        {children}
        <rect x={-6} y={-6} width={812} height={652} rx={30} fill="none" stroke="#2a1d42" strokeWidth={16} />
        <Sign y={y} name={room.name} />
      </g>
    );
  }
  const [wall, roof, floor] = TONE[room.kind][index % 2];
  return <House x={x} y={y} wall={wall} roof={roof} floor={floor} name={room.name}><Set f={f} day={day} />{children}</House>;
};
export const Table: React.FC<{open: boolean}> = ({open}) => open
  ? <g><path d="M246 456h308l-16 142H262z" fill="#a9764f" stroke="#7a4f2a" strokeWidth={6} /><path d="M254 502H546M258 550H542" stroke="#7a4f2a" strokeWidth={6} /><rect x={234} y={442} width={332} height={24} rx={8} fill="#d9a066" /></g>
  : <g><path d="M262 460v138M538 460v138" stroke="#94603a" strokeWidth={16} /><rect x={228} y={446} width={344} height={24} rx={9} fill="#c98a55" /><path d="M236 452H564" stroke="#fff" strokeOpacity={0.3} strokeWidth={5} strokeLinecap="round" /></g>;
