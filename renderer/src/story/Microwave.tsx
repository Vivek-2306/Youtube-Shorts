// "The melted snack that made your microwave" - origins story. Facts: history.com, APS News, Wikipedia (Microwave oven).
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {FONT} from '../theme';
import {hash01} from '../motion';
import {CORAL, GREEN, HAND, INK, Look, MINT, Person, Pill, Pt, SUN, Stamp, StoryProps, StorySound, during, makeCue, mix, pop, ramp, travel} from './kit';
import {Ending, HookTitle, Label, Page, Shade, Sketch, World, camera} from './stage';
import {Defs, House, LEFT, RIGHT, Terraces, Window, level, roomShot} from './world';

const ORANGE = '#ff9f5a';
const CHOC = '#6b3a24';
const PERCY: Look = {skin: '#e3ab86', hair: '#4a3428', top: '#5d7fa3', legs: '#4c4038', style: 'short', glasses: true};
const PAL: Look = {skin: '#d2946b', hair: '#2a1d1a', top: '#a5653f', legs: '#3d3f5c', style: 'short'};
const COOK: Look = {skin: '#8f5b3f', hair: '#1f1720', top: '#f4f1ea', legs: '#4a4a5c', style: 'short', hat: 'chef'};
const MUM: Look = {skin: '#e0a880', hair: '#a34a2a', top: '#3fa796', legs: '#7a4a63', style: 'bob'};

export const cues = (p: Pick<StoryProps, 'scenes' | 'starts' | 'fps'>, missing?: string[]) => {
  const c = makeCue(p.scenes, p.starts, p.fps, missing);
  return {
    ruined: c(0, 'ruined'), melted: c(0, 'melted'), hot: c(0, 'nothing hot'),
    lab: c(1), magnet: c(1, 'magnetrons'), radar: c(1, 'radar'),
    story: c(2), front: c(2, 'front'), pocket: c(2, 'pocket'), mess: c(2, 'sticky'),
    others: c(3), curious: c(3, 'curious'), cook: c(3, 'cook'),
    corn: c(4), pops: c(4, 'pop'),
    egg: c(5), leans: c(5, 'leans'), boom: c(5, 'explodes'),
    why: c(6), waves: c(6, 'waves'), water: c(6, 'water'), wiggle: c(6, 'wiggle'), heat: c(6, 'becomes heat'),
    loose: c(7), box: c(7, 'metal box'), bounce: c(7, 'bounce'), soaks: c(7, 'soaks'),
    y1947: c(8), sale: c(8, 'sale'), tall: c(8, 'feet'), pounds: c(8, 'weighs', 8), dollars: c(8, 'dollars'),
    twenty: c(9), counter: c(9, 'counter'), price: c(9, 'dollars'),
    recap: c(10), r1: c(10, 'melted'), r2: c(10, 'popcorn'), r3: c(10, 'egg'), r4: c(10, 'box'), moral: c(10, 'Every'),
    outro: c(11), like: c(11, 'like'), next: c(11, 'Next'), pencil: c(11, 'pencils'),
  };
};
type C = ReturnType<typeof cues>;
export const sounds = (p: Pick<StoryProps, 'scenes' | 'starts' | 'fps'>): StorySound[] => {
  const c = cues(p);
  const s = (frame: number, name: StorySound['name'], volume = 0.2): StorySound => ({frame: Math.round(frame), name, volume});
  return [
    s(c.ruined, 'pop', 0.16), s(c.melted, 'buzz', 0.12), s(c.hot, 'tick'), s(c.lab, 'whoosh', 0.2), s(c.magnet, 'pop'), s(c.radar, 'chime', 0.12), s(c.front, 'buzz', 0.08), s(c.pocket, 'tick'), s(c.mess, 'buzz', 0.18), s(c.curious, 'chime', 0.18),
    s(c.corn, 'whoosh', 0.18), ...Array.from({length: 11}, (_, k) => s(c.pops - 8 + k * 5, 'pop', 0.12 + (k % 3) * 0.04)), s(c.egg, 'tick'), s(c.leans, 'tick'), s(c.boom, 'pop', 0.4), s(c.boom + 2, 'buzz', 0.3),
    s(c.why, 'whoosh', 0.18), s(c.water, 'pop'), s(c.wiggle, 'buzz', 0.08), s(c.heat, 'chime', 0.18), s(c.box, 'pop', 0.25), ...[0, 1, 2, 3].map((k) => s(c.bounce + k * 6, 'tick', 0.12)), s(c.soaks, 'chime', 0.16),
    s(c.y1947, 'whoosh', 0.2), s(c.sale, 'chime', 0.14), s(c.tall, 'tick'), s(c.pounds, 'tick'), s(c.dollars, 'pop'), s(c.twenty, 'whoosh', 0.2), s(c.counter, 'pop', 0.25), s(c.price, 'chime', 0.2),
    ...[c.r1, c.r2, c.r3, c.r4].map((f) => s(f, 'pop', 0.18)), s(c.moral, 'chime', 0.18), s(c.outro, 'whoosh', 0.18), s(c.like + 3, 'pop', 0.3), s(c.pencil, 'pop', 0.2),
  ].filter((x) => x.frame >= 0 && x.frame < 1e8);
};

/** Candy bar, melt 0..1: the bottom sags and drips. About 120 x 220. */
const Bar: React.FC<Pt & {s: number; r?: number; melt: number; f: number}> = ({x, y, s, r = 0, melt, f}) => {
  const drip = (i: number) => melt * (40 + 46 * hash01(i + 2)) * (0.9 + 0.1 * Math.sin(f / 9 + i));
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <path d={`M-60 -100H60V${20 + drip(0)}Q48 ${44 + drip(0)} 36 ${20 + drip(1) * 0.4}Q24 ${36 + drip(1)} 10 ${24 + drip(2) * 0.3}Q-4 ${52 + drip(2)} -20 ${22 + drip(3) * 0.4}Q-32 ${40 + drip(3)} -44 ${22 + drip(4) * 0.4}Q-54 ${36 + drip(4)} -60 ${20 + drip(5) * 0.5}z`} fill={CHOC} />
      {[0, 1, 2].map((q) => [0, 1].map((w) => <rect key={`${q}${w}`} x={-52 + w * 54} y={-92 + q * 38} width={48} height={32} rx={6 + melt * 8} fill="#8a4f32" opacity={1 - melt * 0.55} />))}
      <path d="M-68 -46H68V-108H-68z" fill="#d9d4e2" /><path d="M-68 -46l14 14l14 -14l14 14l14 -14l14 14l14 -14l14 14l14 -14l14 14l10 -14" fill="#d9d4e2" /><path d="M-68 -100H68V-64H-68z" fill={CORAL} />
      <text y={-72} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={26} fill="#fff">CANDY</text>
    </g>
  );
};
const Waves: React.FC<{x: number; y: number; to: number; f: number; k: number; n?: number; color?: string}> = ({x, y, to, f, k, n = 3, color = ORANGE}) =>
  k <= 0 ? null : <g opacity={k}>{Array.from({length: n}, (_, i) => { const t = ((f / 24 + i / n) % 1); const h = 26 + t * 60; return <path key={i} d={`M${mix(x, to, t)} ${y - h}q${to < x ? -22 : 22} ${h} 0 ${h * 2}`} stroke={color} strokeWidth={9} strokeLinecap="round" fill="none" opacity={Math.sin(t * 3.14)} />; })}</g>;
/** The tube at the heart of radar. */
const Tube: React.FC<Pt & {s?: number; f: number; on: number}> = ({x, y, s = 1, f, on}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle r={66} fill={ORANGE} opacity={on * (0.25 + 0.12 * Math.sin(f / 4))} />
    <rect x={-34} y={-50} width={68} height={100} rx={14} fill="#c98a4b" stroke="#7a4d24" strokeWidth={6} />{[-26, -6, 14].map((q) => <rect key={q} x={-46} y={q} width={92} height={11} rx={4} fill="#e8b97c" />)}
    <path d="M0 -50v-24M-16 50v18M16 50v18" stroke="#7a4d24" strokeWidth={9} strokeLinecap="round" /><circle cy={-78} r={9} fill={on > 0.5 ? '#fff3a8' : '#a08a70'} />
  </g>
);

const Lab: React.FC<{f: number; c: C}> = ({f, c}) => {
  const on = f > c.front - 10 && f < c.curious ? 1 : 0.2;
  return (
    <House x={LEFT} y={level(0)} wall="#c4cfae" roof="#5c6b4a" floor="#77694f" name="1945 · radar lab">
      <Window x={60} y={90} day />
      {/* radar screen */}
      <g transform="translate(430 170)"><rect x={-86} y={-90} width={172} height={176} rx={16} fill="#3f4a3a" /><circle r={66} fill="#143226" stroke="#7fae8d" strokeWidth={5} /><path d="M0 0L0 -62" stroke={GREEN} strokeWidth={6} transform={`rotate(${f * 4})`} /><circle r={32} fill="none" stroke="#7fae8d" strokeOpacity={0.5} strokeWidth={3} />{f > c.radar - 6 ? <circle cx={24} cy={-30} r={8} fill={GREEN} opacity={0.5 + 0.5 * Math.sin(f / 5)} /> : null}</g>
      {/* console with the tube on top */}
      <g transform="translate(560 300)"><rect y={60} width={210} height={238} rx={14} fill="#7d8a78" stroke="#4b5748" strokeWidth={8} />{[0, 1, 2].map((k) => <g key={k}><circle cx={44 + k * 60} cy={116} r={21} fill="#f7ead8" stroke="#4b5748" strokeWidth={5} /><path d="M0 0V-15" stroke={CORAL} strokeWidth={5} transform={`translate(${44 + k * 60} 116) rotate(${Math.sin(f / 9 + k) * 40 + on * 30})`} /></g>)}{[0, 1, 2, 3].map((k) => <rect key={k} x={30 + k * 40} y={178} width={26} height={18} rx={4} fill={Math.floor(f / 7 + k) % 3 && on > 0.5 ? GREEN : '#4b5748'} />)}<path d="M28 236h154M28 258h154" stroke="#4b5748" strokeWidth={7} /></g>
      <Tube x={665} y={300} f={f} on={on} s={1 + 0.35 * during(f, c.magnet, c.radar - 4)} />
      <Waves x={600} y={330} to={330} f={f} k={during(f, c.front - 8, c.curious - 4)} />
      <g transform="translate(270 598)"><Person look={PERCY} f={f} mood={f < c.pocket ? 'calm' : f < c.others ? 'surprised' : f > c.curious ? 'happy' : 'worried'} hand={f < c.front ? {x: 128, y: -262} : f < c.mess - 6 ? {x: 44, y: -150} : {x: 104, y: -280}} gaze={0.8} />
        <path d="M22 -176h44v40q-22 12 -44 0z" fill="#4a6888" stroke="#3b546e" strokeWidth={4} />
        {f > c.mess - 6 ? <g><Bar x={112} y={-300} s={0.62} r={12} melt={1} f={f} />{[0, 1].map((i) => <circle key={i} cx={104 + i * 22} cy={-262 + ((f * 3 + i * 40) % 120)} r={7} fill={CHOC} />)}</g> : f > c.front - 20 ? <Bar x={44} y={-172} s={0.34} melt={ramp(f, c.front, 30)} f={f} /> : null}
      </g>
    </House>
  );
};

const Kernel: React.FC<{i: number; f: number; at: number}> = ({i, f, at}) => {
  const t0 = at + i * 2.1;
  const popped = f > t0;
  const t = Math.min(1, (f - t0) / 46);
  const vx = (hash01(i) - 0.5) * 620, h = 200 + hash01(i + 9) * 230;
  const x0 = 510 + (i % 9) * 15 - 60, y0 = 424;
  if (!popped) return <ellipse cx={x0} cy={y0 - 5} rx={8} ry={6} fill="#f0a63c" transform={`translate(0 ${-Math.abs(Math.sin(f * 0.9 + i)) * 7 * during(f, at - 20, t0, 6)})`} />;
  const floor = 588 - hash01(i + 4) * 14;
  const x = Math.max(30, Math.min(770, x0 + vx * t)), y = t < 1 ? y0 + (floor - y0) * t * t - Math.sin(t * Math.PI) * h : floor;
  return <g transform={`translate(${x} ${y}) rotate(${t * 300 * (hash01(i) - 0.5)})`}><circle cx={-9} r={13} fill="#fff" /><circle cx={9} cy={-4} r={14} fill="#fff8e2" /><circle cy={-13} r={12} fill="#fff" /><circle cy={2} r={6} fill="#f7cf6b" /></g>;
};

const Tests: React.FC<{f: number; c: C}> = ({f, c}) => {
  const eggs = f >= c.egg - 8;
  const b = f - c.boom;
  const lean = ramp(f, c.leans, 14) * (1 - ramp(f, c.boom + 2, 6));
  return (
    <House x={RIGHT} y={level(0)} wall="#efc48c" roof="#a8643a" floor="#8b5d3c" name="The experiments">
      <g transform="translate(246 80)"><rect width={260} height={170} rx={8} fill="#2f5d50" stroke="#8a6a45" strokeWidth={10} /><text x={24} y={56} fontFamily={HAND} fontSize={42} fill="#fff">{f > c.pops + 30 ? '✓' : '○'} popcorn</text><text x={24} y={104} fontFamily={HAND} fontSize={42} fill="#fff">{b > 20 ? '✓' : '○'} egg</text><text x={24} y={150} fontFamily={HAND} fontSize={38} fill={SUN} opacity={ramp(b, 24, 10)}>(too well)</text></g>
      <Window x={570} y={90} day />
      <rect x={300} y={430} width={420} height={24} rx={8} fill="#b97c4e" /><path d="M326 454v144M694 454v144" stroke="#94603a" strokeWidth={16} />
      <Tube x={356} y={360} f={f} on={during(f, c.corn + 6, c.pops + 60) + during(f, c.egg + 12, c.boom + 8)} s={0.95} />
      <Waves x={400} y={370} to={500} f={f} k={during(f, c.corn + 6, c.pops + 60) + during(f, c.egg + 12, c.boom + 4)} n={2} />
      {!eggs ? <rect x={440} y={424} width={150} height={10} rx={5} fill="#f7ead8" /> : null}
      {f > c.corn - 20 ? Array.from({length: 34}, (_, i) => (eggs && f < c.pops ? null : <g key={i} opacity={eggs && f - (c.pops - 10 + i * 2.1) < 46 ? 0 : 1}><Kernel i={i} f={f} at={c.pops - 10} /></g>)) : null}
      {/* kettle and egg */}
      {eggs ? <g transform={`translate(510 ${430 - Math.abs(Math.sin(f * 1.4)) * 7 * during(f, c.leans, c.boom)})`}><path d="M-58 0Q-74 -92 0 -98Q74 -92 58 0z" fill="#9db0bd" stroke="#5c6f86" strokeWidth={7} /><path d="M56 -62q34 -6 46 -34" stroke="#5c6f86" strokeWidth={16} strokeLinecap="round" /><path d="M-52 -84q52 -70 104 0" fill="none" stroke="#5c6f86" strokeWidth={10} />{b < 0 ? <ellipse cy={-106 + 40 * (1 - pop(f, c.egg))} rx={26} ry={33} fill="#fff6e8" stroke="#e0c9a8" strokeWidth={4} /> : null}</g> : null}
      <g transform={`translate(150 598)`}><Person look={PERCY} f={f} mood={f > c.pops ? (b > 0 && b < 40 ? 'surprised' : 'happy') : 'calm'} hand={!eggs && f < c.pops ? {x: 130, y: -176} : {x: 80, y: -250}} gaze={0.9} /></g>
      {eggs ? <g transform={`translate(${mix(860, 690, ramp(f, c.egg, 18)) - lean * 60} 598) rotate(${-lean * 13})`}><Person look={PAL} f={f + 20} mood={b > 0 ? 'surprised' : 'calm'} flip hand={{x: 60, y: -150}} gaze={1} />{b > 0 ? <g transform="translate(0 -372)"><path d="M-46 -30q20 -26 44 -10q30 -12 44 16q20 26 -6 34q4 40 -14 30q-10 22 -22 -8q-26 16 -30 -14q-30 -14 -16 -48z" fill="#ffd24a" stroke="#fff" strokeWidth={9} /><circle cx={-20} cy={0} r={6} fill={INK} /><circle cx={20} cy={0} r={6} fill={INK} /></g> : null}</g> : null}
      {b >= 0 && b < 26 ? <g transform="translate(510 300)">{Array.from({length: 18}, (_, i) => { const t = b / 26; return <circle key={i} cx={Math.cos(i * 0.35) * 330 * t * (0.6 + hash01(i))} cy={Math.sin(i * 0.35) * 260 * t * (0.6 + hash01(i + 5))} r={(9 + hash01(i) * 17) * (1 - t)} fill={i % 3 ? '#ffd24a' : '#fff'} />; })}<path d="M0 -150L38 -54L140 -78L74 2L150 74L46 58L0 150L-44 58L-148 78L-74 2L-140 -78L-38 -54z" fill={SUN} stroke={CORAL} strokeWidth={12} transform={`scale(${pop(b, 0, 8) * (1 - ramp(b, 14, 12))})`} /></g> : null}
    </House>
  );
};

const Oven: React.FC<{w: number; h: number; f: number; glow: number; old?: boolean}> = ({w, h, f, glow, old}) => (
  <g>
    <rect x={-w / 2} y={-h} width={w} height={h} rx={Math.min(20, h * 0.1)} fill={old ? '#b9c2c9' : '#e9e4da'} stroke="#5c6670" strokeWidth={8} />
    {old ? <>{[0, 1, 2, 3].map((k) => <path key={k} d={`M${-w / 2 + 30} ${-46 - k * 18}h${w - 60}`} stroke="#7f8a93" strokeWidth={7} />)}<path d={`M${w / 2 - 6} ${-h + 40}q46 10 40 ${h * 0.5}t-20 ${h * 0.42}`} fill="none" stroke="#5f8fb0" strokeWidth={12} /></> : null}
    <rect x={-w / 2 + w * 0.1} y={-h + h * (old ? 0.14 : 0.16)} width={w * 0.56} height={h * (old ? 0.32 : 0.66)} rx={12} fill={glow > 0.4 ? '#ffd98a' : '#3b3a44'} stroke="#5c6670" strokeWidth={6} />
    {[0, 1].map((k) => <circle key={k} cx={w * 0.33} cy={-h + h * (old ? 0.2 + k * 0.13 : 0.32 + k * 0.32)} r={Math.min(22, h * 0.1)} fill="#5c6670" />)}
    <path d="M0 0V-13" stroke="#fff" strokeWidth={5} transform={`translate(${w * 0.33} ${-h + h * (old ? 0.2 : 0.32)}) rotate(${f * 3})`} />
  </g>
);

const Y1947: React.FC<{f: number; c: C}> = ({f, c}) => (
  <House x={LEFT} y={level(1)} wall="#9fc6cf" roof="#33596b" floor="#54707b" name="1947 · restaurant">
    <Window x={56} y={84} day />
    <path d="M250 110h180" stroke="#54707b" strokeWidth={9} />{[280, 330, 384].map((x, i) => <g key={x}><path d={`M${x} 110v34`} stroke="#54707b" strokeWidth={6} /><circle cx={x} cy={166} r={24} fill={['#c98a4b', '#7d8a94', '#c98a4b'][i]} /></g>)}
    <g transform="translate(230 598)"><Person look={COOK} f={f} mood={f > c.tall ? 'surprised' : 'happy'} hand={{x: 150, y: -262}} gaze={0.9} /></g>
    <g transform="translate(560 598)"><Oven w={270} h={446 * Math.max(0.02, pop(f, c.y1947 + 2, 18))} f={f} glow={0.5 + 0.5 * Math.sin(f / 10)} old /></g>
    <g opacity={ramp(f, c.tall - 6, 8)} stroke={INK} strokeWidth={8} strokeLinecap="round"><path d={`M748 598V${598 - 446 * ramp(f, c.tall - 6, 16)}M728 598h40M728 ${598 - 446 * ramp(f, c.tall - 6, 16)}h40`} /></g>
  </House>
);
const Y1967: React.FC<{f: number; c: C}> = ({f, c}) => (
  <House x={RIGHT} y={level(1)} wall="#f2b98f" roof="#b0503c" floor="#a3623f" name="1967 · your kitchen">
    <Window x={400} y={84} day />
    <g transform="translate(60 150)"><rect width={170} height={448} rx={26} fill="#8fd3c8" stroke="#4b8f86" strokeWidth={8} /><path d="M0 160h170M140 60v66M140 200v90" stroke="#4b8f86" strokeWidth={9} strokeLinecap="round" /></g>
    <rect x={400} y={420} width={400} height={26} fill="#fff3df" /><rect x={412} y={446} width={388} height={152} fill="#d9824f" /><path d="M540 446v152M670 446v152" stroke="#b0633a" strokeWidth={7} />
    <g transform={`translate(640 ${420 - (1 - ramp(f, c.counter - 12, 14, (x) => x * x)) * 270})`} opacity={f > c.counter - 14 ? 1 : 0}><Oven w={230} h={130} f={f} glow={0.5 + 0.5 * Math.sin(f / 8)} /></g>
    <g transform="translate(320 598)"><Person look={MUM} f={f} mood="happy" hand={{x: f > c.counter ? 176 : 90, y: -236}} gaze={0.9} /></g>
  </House>
);

const Hook: React.FC<{f: number; c: C}> = ({f, c}) => {
  if (f > c.lab + 14) return null;
  const out = ramp(f, c.lab - 6, 18);
  const melt = 0.28 + 0.72 * ramp(f, c.melted - 16, 50);
  return (
    <AbsoluteFill style={{opacity: 1 - out, transform: `scale(${1 + out * 0.35})`}}>
      <AbsoluteFill style={{background: 'rgba(48,20,14,.7)'}} />
      <HookTitle small="A ruined snack started this." big="What melted the candy bar?" color={ORANGE} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <g transform="translate(515 1210)"><path d="M-330 0Q-360 -330 -270 -470H270Q360 -330 330 0Q0 90 -330 0z" fill="#5d7fa3" /><path d="M-270 -470H270" stroke="#89a7c4" strokeWidth={26} strokeLinecap="round" /><path d="M-282 -420Q0 -380 282 -420" stroke="#89a7c4" strokeWidth={7} strokeDasharray="22 16" fill="none" /></g>
        <g transform={`translate(0 ${Math.sin(f / 14) * 8})`}><Bar x={515} y={840} s={2.5} r={-6} melt={melt} f={f} /></g>
        <path d="M200 962Q515 1010 830 962L842 1200Q515 1290 188 1200z" fill="#5d7fa3" /><path d="M200 962Q515 1010 830 962" stroke="#89a7c4" strokeWidth={22} fill="none" strokeLinecap="round" />
        {[0, 1, 2, 3].map((i) => { const t = ramp(f, c.melted + i * 7, 34); return <path key={i} d={`M${330 + i * 118} 980v${t * (110 + hash01(i) * 110)}`} stroke={CHOC} strokeWidth={34 - i * 3} strokeLinecap="round" opacity={t > 0 ? 1 : 0} />; })}
        {[0, 1, 2].map((i) => <path key={i} d={`M${380 + i * 130} ${660 - ((f * 1.2 + i * 30) % 60)}q22 -26 0 -52t0 -52`} stroke="#fff" strokeOpacity={0.45} strokeWidth={10} strokeLinecap="round" fill="none" />)}
        <g opacity={during(f, c.hot, c.lab, 8)}>{[[190, 760, '🔥'], [850, 760, '☀️']].map(([x, y, e], i) => <g key={i} transform={`translate(${x} ${y}) scale(${pop(f, c.hot + i * 6)})`}><circle r={82} fill="#fff" /><text y={32} textAnchor="middle" fontSize={92}>{e}</text><path d="M-58 -58L58 58" stroke="#e0483e" strokeWidth={18} strokeLinecap="round" /><circle r={82} fill="none" stroke="#e0483e" strokeWidth={16} /></g>)}</g>
      </svg>
    </AbsoluteFill>
  );
};

/** Water molecule wiggling by `a` degrees. */
const Water: React.FC<Pt & {r: number; hot: number}> = ({x, y, r, hot}) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}><circle cx={-32} cy={24} r={20} fill="#fff" stroke={INK} strokeWidth={4} /><circle cx={32} cy={24} r={20} fill="#fff" stroke={INK} strokeWidth={4} /><circle r={33} fill={hot > 0.5 ? CORAL : '#7db4e8'} stroke={INK} strokeWidth={4} /></g>
);

export const Microwave: React.FC<StoryProps> = (p) => {
  const {frame: f} = p;
  const c = React.useMemo(() => cues(p), [p.scenes, p.starts.join(), p.fps]);
  const WIDE = {x: 930, y: 760, z: 0.5};
  const jolt = during(f, c.boom, c.boom + 6, 4) * 16;
  const cam = camera(f, [
    {at: 0, ...WIDE}, {at: c.lab - 8, ...roomShot(LEFT, 0)}, {at: c.pocket - 6, x: LEFT + 330, y: level(0) + 340, z: 1.55, d: 24}, {at: c.corn - 6, ...roomShot(RIGHT, 0)}, {at: c.leans - 6, x: RIGHT + 450, y: level(0) + 330, z: 1.35, d: 24},
    {at: c.y1947 - 4, ...roomShot(LEFT, 1), d: 1}, {at: c.twenty - 6, ...roomShot(RIGHT, 1)}, {at: c.recap - 6, ...WIDE, d: 34},
  ]);
  const shaken = {...cam, x: cam.x + Math.sin(f * 2.4) * jolt, y: cam.y + Math.cos(f * 1.9) * jolt};
  const page1 = f > c.why - 6 && f < c.loose + 20 ? ramp(f, c.why - 4, 16) * (1 - ramp(f, c.loose - 2, 14)) : 0;
  const page2 = f > c.loose - 6 && f < c.y1947 + 20 ? ramp(f, c.loose + 2, 16) * (1 - ramp(f, c.y1947, 14)) : 0;
  const wig = ramp(f, c.waves, 30);
  const hot = ramp(f, c.heat - 8, 14);
  const box = ramp(f, c.box - 10, 20);
  // a wave that bounces inside the box
  const ray = [[250, 300], [700, 420], [420, 690], [250, 480], [560, 290], [700, 600], [480, 520]];
  const rk = f > c.bounce - 6 ? Math.min(ray.length - 1, (f - c.bounce + 6) / 9) : 0;
  return (
    <AbsoluteFill>
      <World cam={shaken}>
        <Defs />
        <Terraces f={f} cx={cam.x} cy={cam.y} levels={2} sky={['#e9825a', '#f7b26f', '#ffe0a8']} hills={['#c9785a', '#a85f4c']} ground="#7a4a3a" grass="#a8894a" tree={['#7d7a3e', '#5f6b3a']} />
        <Tests f={f} c={c} /><Lab f={f} c={c} /><Y1947 f={f} c={c} /><Y1967 f={f} c={c} />
      </World>
      <Shade c="48,20,14" />

      <Label k={during(f, c.lab + 14, c.magnet - 8)} y={1165}><Pill k={1} size={50} color={SUN}>Percy Spencer</Pill></Label>
      <Label k={during(f, c.magnet - 2, c.story - 6)} y={1165}><Pill k={1} size={50} color={ORANGE}>Magnetron: the heart of radar</Pill></Label>
      <Label k={during(f, c.front - 4, c.pocket - 8)} y={1165}><Pill k={1} size={50} color={ORANGE}>Invisible waves</Pill></Label>
      <Label k={during(f, c.curious - 4, c.corn - 6)} y={1165}><Pill k={1} size={54} color={GREEN}>“Can it cook?”</Pill></Label>
      <Label k={during(f, c.corn + 8, c.egg - 6)} y={1165}><Pill k={1} size={50} color={SUN}>{f < c.pops - 6 ? 'Test 1: corn kernels' : 'Popcorn!'}</Pill></Label>
      <Label k={during(f, c.egg + 6, c.boom - 2, 6)} y={1165}><Pill k={1} size={50} color={SUN}>Test 2: an egg in a kettle</Pill></Label>
      <div style={{position: 'absolute', left: 50, width: 930, top: 1120, display: 'flex', justifyContent: 'center', opacity: during(f, c.boom, c.why - 4)}}><Stamp k={ramp(f, c.boom + 6, 8)} text="BOOM" color="#d8432f" size={104} /></div>
      {f > c.sale - 4 && f < c.twenty ? (
        <div style={{position: 'absolute', left: 50, width: 930, top: 1150, display: 'flex', justifyContent: 'center', gap: 20, opacity: 1 - ramp(f, c.twenty - 10, 8)}}>
          {([['almost 6 ft', c.tall], ['750 lb', c.pounds], ['about $5,000', c.dollars]] as const).map(([t, at]) => <Pill key={t} k={pop(f, at - 6, 12)} size={42} color={CORAL}>{t}</Pill>)}
        </div>
      ) : null}
      <Label k={during(f, c.counter - 4, c.recap - 6)} y={1165}><Pill k={1} size={54} color={GREEN}>{f < c.price - 14 ? 'Fits on the counter' : '$495'}</Pill></Label>

      <Page k={page1} title="Inside the food" tone="blue">
        <svg width={930} height={1040} style={{position: 'absolute', inset: 0}}>
          <g transform="translate(490 480)"><path d="M-300 40Q-330 -200 -60 -230Q250 -260 320 -20Q340 200 60 240Q-250 260 -300 40z" fill={hot > 0.5 ? '#e08a4a' : '#c99b63'} stroke="#fff" strokeWidth={8} /></g>
          {f > c.waves - 6 ? [0, 1, 2].map((i) => { const x0 = 40; const len = 860; return <path key={i} d={Array.from({length: 44}, (_, j) => { const x = x0 + (j / 43) * len * ramp(f, c.waves - 4 + i * 4, 26); return `${j ? 'L' : 'M'}${x} ${340 + i * 140 + Math.sin(j * 0.62 - f * 0.55) * 26}`; }).join('')} stroke={SUN} strokeWidth={8} fill="none" opacity={0.75} />; }) : null}
          {f > c.water - 10 ? [[330, 380], [500, 340], [660, 420], [390, 560], [560, 520], [700, 590], [480, 660]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y}) scale(${pop(f, c.water - 8 + i * 2)}) translate(${-x} ${-y})`}><Water x={x + Math.sin(f * 1.1 + i) * 5 * wig} y={y} r={Math.sin(f * 1.25 + i * 1.3) * 42 * wig} hot={hot} /></g>) : null}
          <text x={490} y={830} textAnchor="middle" fontFamily={HAND} fontSize={64} fill="#fff" opacity={ramp(f, c.wiggle - 4, 9)}>water wiggles billions of times</text>
          <text x={490} y={896} textAnchor="middle" fontFamily={HAND} fontSize={64} fill="#fff" opacity={ramp(f, c.wiggle - 4, 9)}>a second</text>
          <text x={490} y={986} textAnchor="middle" fontFamily={HAND} fontSize={82} fill={SUN} opacity={hot}>wiggling = heat</text>
        </svg>
      </Page>
      <Page k={page2} title="Trap the waves" tone="blue">
        <svg width={930} height={1040} style={{position: 'absolute', inset: 0}}>
          <g opacity={1 - box}>{Array.from({length: 8}, (_, i) => { const t = ((f / 30 + i / 8) % 1); const a = i * 0.785; return <path key={i} d={`M${490 + Math.cos(a) * 90} ${490 + Math.sin(a) * 90}L${490 + Math.cos(a) * (90 + t * 330)} ${490 + Math.sin(a) * (90 + t * 330)}`} stroke={CORAL} strokeWidth={9} strokeLinecap="round" opacity={1 - t} />; })}<Tube x={490} y={490} f={f} on={1} /></g>
          <rect x={210} y={250} width={530} height={480} rx={18} fill="none" stroke="#dfe8ee" strokeWidth={22} pathLength={100} strokeDasharray={`${box * 100} 100`} />
          <g opacity={box}><Tube x={252} y={322} s={0.6} f={f} on={1} />
            {rk > 0 ? <path d={'M' + ray.slice(0, Math.floor(rk) + 1).map((q) => q.join(' ')).join('L') + (rk % 1 ? `L${mix(ray[Math.floor(rk)][0], ray[Math.floor(rk) + 1][0], rk % 1)} ${mix(ray[Math.floor(rk)][1], ray[Math.floor(rk) + 1][1], rk % 1)}` : '')} stroke={SUN} strokeWidth={10} strokeLinejoin="round" strokeLinecap="round" fill="none" /> : null}
            <g transform="translate(480 620)"><ellipse cy={48} rx={150} ry={22} fill="#fff" /><path d="M-96 44Q-110 -46 0 -54Q110 -46 96 44z" fill={f > c.soaks ? '#e0713c' : '#c99b63'} stroke="#fff" strokeWidth={6} />{f > c.soaks ? [0, 1, 2].map((i) => <path key={i} d={`M${-50 + i * 50} ${-74 - ((f + i * 9) % 26)}q14 -18 0 -36`} stroke="#fff" strokeWidth={8} strokeLinecap="round" fill="none" />) : null}</g></g>
          <text x={490} y={830} textAnchor="middle" fontFamily={HAND} fontSize={66} fill="#fff" opacity={during(f, c.loose + 8, c.box - 8)}>loose waves are dangerous</text>
          <text x={490} y={830} textAnchor="middle" fontFamily={HAND} fontSize={66} fill="#fff" opacity={ramp(f, c.box, 9)}>metal walls bounce them back</text>
          <text x={490} y={922} textAnchor="middle" fontFamily={HAND} fontSize={74} fill={SUN} opacity={ramp(f, c.soaks - 4, 9)}>the food soaks them up</text>
        </svg>
      </Page>

      {f >= c.recap - 6 && f < c.outro + 14 ? (
        <AbsoluteFill style={{opacity: 1 - ramp(f, c.outro, 14)}}>
          <AbsoluteFill style={{background: 'rgba(48,20,14,.6)', opacity: ramp(f, c.recap - 6, 14)}} />
          <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
            {([['A melted snack', c.r1, 285, 480], ['Popcorn', c.r2, 745, 480], ['One exploded egg', c.r3, 285, 890], ['A metal box', c.r4, 745, 890]] as const).map(([t, at, x, y], i) => (
              <g key={t} transform={`translate(${x} ${y}) scale(${pop(f, at - 2, 12)})`}>
                <rect x={-208} y={-190} width={416} height={380} rx={40} fill="#fff3df" stroke={[CORAL, SUN, ORANGE, MINT][i]} strokeWidth={12} />
                {i === 0 ? <Bar x={0} y={-10} s={1.05} r={-6} melt={0.8} f={f} /> : i === 1 ? <g transform="translate(0 -10)"><path d="M-70 0h140l-20 108h-100z" fill={CORAL} /><path d="M-32 0l6 108M32 0l-6 108" stroke="#fff" strokeWidth={14} />{Array.from({length: 9}, (_, j) => <circle key={j} cx={-60 + (j % 5) * 30} cy={-14 - Math.floor(j / 5) * 30} r={25} fill={j % 2 ? '#fff8e2' : '#fff'} stroke="#e8cf9a" strokeWidth={3} />)}</g> : i === 2 ? <g transform="translate(0 -20)"><path d="M-70 20q0 -110 70 -120q70 10 70 120l-26 -24l-22 28l-22 -28l-24 28l-22 -28z" fill="#fff" stroke="#c9b08a" strokeWidth={6} /><path d="M-62 60q62 -30 124 0q10 44 -62 46t-62 -46z" fill="#fff" stroke="#c9b08a" strokeWidth={6} /><circle cy={62} r={28} fill="#ffc83d" /></g> : <g transform="translate(0 78)"><Oven w={290} h={166} f={f} glow={1} /></g>}
                <text y={160} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={43} fill={INK}>{t}</text>
              </g>
            ))}
          </svg>
          <div style={{position: 'absolute', left: 50, width: 930, top: 1135, textAlign: 'center', opacity: ramp(f, c.moral, 10), transform: `scale(${0.8 + 0.2 * pop(f, c.moral)})`, fontFamily: FONT, fontWeight: 900, fontSize: 62, lineHeight: 1.1, color: ORANGE, textShadow: '0 8px 30px rgba(0,0,0,.8)'}}>That's every microwave today</div>
        </AbsoluteFill>
      ) : null}

      <Ending f={f} start={c.outro} like={c.like} next={c.next} shade="48,20,14" accent={ORANGE} icon={<svg width={520} height={330} viewBox="-170 -200 340 215"><Oven w={320} h={190} f={f} glow={0.5 + 0.5 * Math.sin(f / 7)} /></svg>} title="Why do pencils have no lead?">
        <svg width={890} height={520} viewBox="-445 -260 890 520"><g transform={`rotate(-14) translate(${(1 - pop(f, c.pencil - 8, 18)) * 700} 0)`}><rect x={-300} y={-60} width={470} height={120} fill="#ffc83d" /><rect x={-300} y={-20} width={470} height={40} fill="#f0a63c" /><rect x={-350} y={-60} width={52} height={120} fill="#c9ced6" /><rect x={-412} y={-56} width={64} height={112} rx={22} fill="#f08a8a" /><path d="M170 -60L330 0L170 60z" fill="#f3d3a5" /><path d="M276 -20L330 0L276 20z" fill="#3b3a44" /></g><text x={250} y={-90} fontFamily={FONT} fontWeight={900} fontSize={150} fill={CORAL} opacity={ramp(f, c.pencil + 8, 10)}>?</text></svg>
      </Ending>
      <Hook f={f} c={c} />
    </AbsoluteFill>
  );
};
void travel; void Sketch;
