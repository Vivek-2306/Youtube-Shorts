// "The failed glue on your desk" - business story. Facts: Wikipedia (Post-it note), MNopedia, Lemelson-MIT.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {FONT} from '../theme';
import {hash01} from '../motion';
import {worldCountry} from '../visual/geo/geo';
import {CORAL, GREEN, HAND, INK, Look, MINT, PAPER, Person, Pill, Pt, SUN, Stamp, StoryProps, StorySound, during, makeCue, mix, pop, ramp, travel} from './kit';
import {Ending, HookTitle, Label, Page, Shade, Sketch, World, camera} from './stage';
import {Defs, House, LEFT, RIGHT, Terraces, Window, level, roomShot} from './world';

const YELLOW = '#ffe45c';
const SILVER: Look = {skin: '#e3ab86', hair: '#6d5a50', top: '#f4f1ea', legs: '#4a4a5c', style: 'short', glasses: true, coat: true};
const FRY: Look = {skin: '#d99c74', hair: '#3a2a22', top: '#b5533c', legs: '#3d3f5c', style: 'short', beard: '#3a2a22'};
const BOSS: Look = {skin: '#8f5b3f', hair: '#1f1720', top: '#4d6fa8', legs: '#2f2c44', style: 'bob'};
const CLERK: Look = {skin: '#c98a62', hair: '#7a3b22', top: '#5b9a7d', legs: '#39365a', style: 'bun'};

export const cues = (p: Pick<StoryProps, 'scenes' | 'starts' | 'fps'>, missing?: string[]) => {
  const c = makeCue(p.scenes, p.starts, p.fps, missing);
  return {
    failure: c(0, 'failure'), peel0: c(0, 'peel'), desk: c(0, 'desk'),
    lab: c(1), super: c(1, 'super'),
    opp: c(2), sticks: c(2, 'sticks'), peels: c(2, 'peels'), again: c(2, 'again'),
    closer: c(3), normal: c(3, 'Normal'), balls: c(3, 'balls'), here: c(3, 'only here'), weak: c(3, 'Weak'),
    years: c(4), nobody: c(4, 'Nobody'), solution: c(4, 'solution'), without: c(4, 'without a problem'),
    church: c(5), fall: c(5, 'falling'),
    clicks: c(6), what: c(6, 'bookmark'), stays: c(6, 'stays'), tears: c(6, 'tears'),
    team: c(7), scrap: c(7, 'scrap'), yellow: c(7, 'yellow'),
    sale: c(8), four: c(8, 'four'), flop: c(8, 'flop'),
    guess: c(9), try: c(9, 'People'),
    one: c(10), boise: c(10, 'Boise'), free: c(10, 'Free'), offices: c(10, 'offices'),
    nine: c(11, 'Nine'), buy: c(11, 'buy'),
    y1980: c(12), across: c(12, 'across'), know: c(12, 'know'),
    recap: c(13), r1: c(13, 'weak'), r2: c(13, 'falling'), r3: c(13, 'scrap'), r4: c(13, 'free'), moral: c(13, 'failure'),
    outro: c(14), like: c(14, 'like'), next: c(14, 'Next'), bubble: c(14, 'bubble'),
  };
};
type C = ReturnType<typeof cues>;
export const sounds = (p: Pick<StoryProps, 'scenes' | 'starts' | 'fps'>): StorySound[] => {
  const c = cues(p);
  const s = (frame: number, name: StorySound['name'], volume = 0.2): StorySound => ({frame: Math.round(frame), name, volume});
  return [
    s(c.failure, 'buzz', 0.16), s(c.peel0, 'whoosh', 0.2), s(c.desk, 'pop'), s(c.lab, 'whoosh', 0.2), s(c.super, 'chime', 0.12), s(c.sticks, 'pop', 0.16), s(c.peels, 'whoosh', 0.16), s(c.again, 'pop'),
    s(c.closer, 'whoosh', 0.18), s(c.balls, 'pop'), s(c.weak, 'tick'), s(c.years, 'whoosh', 0.18), ...[0, 1, 2, 3, 4].map((k) => s(c.years + 14 + k * 9, 'tick', 0.12)), s(c.nobody, 'buzz', 0.14), s(c.without, 'buzz', 0.2),
    s(c.church, 'whoosh', 0.18), s(c.fall - 6, 'tick'), s(c.fall + 6, 'tick'), s(c.clicks + 8, 'chime', 0.22), s(c.stays, 'pop'), s(c.team, 'whoosh', 0.18), s(c.scrap, 'pop'), s(c.yellow, 'chime', 0.14),
    s(c.sale, 'whoosh', 0.18), ...[0, 1, 2, 3].map((k) => s(c.four + k * 6, 'pop', 0.14)), s(c.flop, 'buzz', 0.25), s(c.try, 'tick'), s(c.boise, 'pop', 0.25), s(c.free, 'whoosh', 0.18), ...[0, 1, 2, 3, 4].map((k) => s(c.offices + k * 7, 'pop', 0.12)),
    s(c.nine, 'pop'), s(c.buy, 'chime', 0.22), s(c.y1980, 'whoosh', 0.2), s(c.know, 'chime', 0.22), ...[c.r1, c.r2, c.r3, c.r4].map((f) => s(f, 'pop', 0.18)), s(c.moral, 'chime', 0.18), s(c.outro, 'whoosh', 0.18), s(c.like + 3, 'pop', 0.3), s(c.bubble, 'pop', 0.2),
  ].filter((x) => x.frame >= 0 && x.frame < 1e8);
};

/** Sticky note. lift 0..1 peels it from the bottom. */
const Note: React.FC<Pt & {s: number; r?: number; k?: number; color?: string; lift?: number; children?: React.ReactNode}> = ({x, y, s, r = 0, k = 1, color = YELLOW, lift = 0, children}) =>
  k <= 0 ? null : (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s * k})`}>
      <path d={`M-48 -50H48V${mix(46, 10, lift)}Q0 ${mix(52, -8, lift)} -48 ${mix(46, 10, lift)}z`} fill="#000" opacity={0.2} transform={`translate(${4 + lift * 8} ${7 + lift * 26})`} />
      <path d={`M-50 -50H50V${mix(44, 2, lift)}Q0 ${mix(54, -14, lift)} -50 ${mix(44, 2, lift)}z`} fill={color} />
      {lift > 0.02 ? <path d={`M-50 ${mix(44, 2, lift)}Q0 ${mix(54, -14, lift)} 50 ${mix(44, 2, lift)}L${50 + 6 * lift} ${mix(44, 34, lift)}Q0 ${mix(54, 24, lift)} ${-50 - 6 * lift} ${mix(44, 34, lift)}z`} fill="#fff3a8" /> : null}
      <path d="M-50 -50H50V-38H-50z" fill="#000" opacity={0.06} />
      {children}
    </g>
  );
const Scribble: React.FC<{n: number}> = ({n}) => <g stroke={INK} strokeOpacity={0.55} strokeWidth={5} strokeLinecap="round" fill="none">{Array.from({length: 1 + (n % 3)}, (_, i) => <path key={i} d={`M-32 ${-16 + i * 20}h${36 + ((n * 17 + i * 23) % 28)}`} />)}</g>;

const Flask: React.FC<Pt & {c: string; f: number; s?: number}> = ({x, y, c, f, s = 1}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-12 -92h24v34l30 50q4 12 -10 12h-64q-14 0 -10 -12l30 -50z" fill="rgba(255,255,255,.5)" stroke="#5c6f86" strokeWidth={5} />
    <path d="M-26 -30h52l14 24q2 6 -6 6h-68q-8 0 -6 -6z" fill={c} />
    {[0, 1, 2].map((i) => { const t = ((f + i * 14) % 42) / 42; return <circle key={i} cx={-12 + i * 12} cy={-6 - t * 90} r={4 + i} fill={c} opacity={1 - t} />; })}
  </g>
);

const Lab: React.FC<{f: number; c: C}> = ({f, c}) => {
  const lift = ramp(f, c.peels - 2, 12) * (1 - ramp(f, c.again - 6, 8));
  return (
    <House x={LEFT} y={level(0)} wall="#bcd9e2" roof="#3f6785" floor="#6f8a97" name="The lab">
      <Window x={60} y={90} day />
      <g transform="translate(296 80)"><rect width={230} height={150} rx={8} fill="#2f5d50" stroke="#8a6a45" strokeWidth={10} />
        <text x={115} y={62} textAnchor="middle" fontFamily={HAND} fontSize={40} fill="#fff">Goal:</text>
        <text x={115} y={112} textAnchor="middle" fontFamily={HAND} fontSize={45} fill={SUN} opacity={ramp(f, c.super - 4, 8)}>SUPER GLUE</text>
        <Sketch k={ramp(f, c.opp + 10, 10)} d="M16 22L214 130" c={CORAL} w={10} />
      </g>
      <g transform="translate(560 100)">{[0, 1].map((k) => <rect key={k} x={0} y={56 + k * 84} width={200} height={12} fill="#7c93a3" />)}{[[20, 50, CORAL], [62, 38, MINT], [110, 46, SUN], [160, 36, '#b9a7ea'], [30, 40, GREEN], [90, 48, '#7db4e8'], [150, 40, CORAL]].map(([x, h, col], i) => <rect key={i} x={x as number} y={(i < 4 ? 56 : 140) - (h as number)} width={28} height={h as number} rx={5} fill={col as string} />)}</g>
      {/* bench */}
      <rect x={400} y={430} width={370} height={24} rx={8} fill="#e8eef2" /><path d="M424 454v144M746 454v144" stroke="#8ba0ae" strokeWidth={16} />
      <Flask x={480} y={426} c="#ffd24a" f={f} s={1.15} /><Flask x={724} y={426} c="#8fd3c8" f={f + 20} s={0.8} />
      {/* test block with a strip that sticks, peels and sticks again */}
      <rect x={560} y={330} width={110} height={100} rx={8} fill="#a06d49" />
      {f > c.opp ? <Note x={615} y={378} s={0.8} color="#fff" lift={lift} k={pop(f, c.sticks - 8, 10)} /> : null}
      <g transform="translate(200 598)"><Person look={SILVER} f={f} mood={f < c.opp ? 'calm' : f < c.again ? 'surprised' : 'calm'} hand={f > c.opp ? {x: 312 + 18 * lift, y: -178 - 40 * lift} : {x: 246 + Math.sin(f / 8) * 9, y: -262}} gaze={0.9} /></g>
      {f < c.opp ? <path d={`M${446 + Math.sin(f / 8) * 9} 330L${476 + Math.sin(f / 8) * 7} 408`} stroke="#8a6a45" strokeWidth={7} strokeLinecap="round" /> : null}
    </House>
  );
};

const Office: React.FC<{f: number; c: C}> = ({f, c}) => {
  const inTeam = f >= c.team - 10;
  const yellowK = (i: number) => ramp(f, c.scrap - 4 + i * 5, 10);
  return (
    <House x={LEFT} y={level(1)} wall="#f0cf9c" roof="#a55a3f" floor="#8f5f43" name="The office">
      <Window x={570} y={84} day />
      <g transform="translate(352 84)"><rect width={196} height={150} rx={8} fill="#fff" stroke="#b9845a" strokeWidth={9} /><path d="M22 118l36 -34l34 16l38 -50l42 -22" stroke={CORAL} strokeWidth={8} fill="none" strokeLinecap="round" /></g>
      {/* calendar of wasted years */}
      <g transform="translate(70 90)"><rect width={134} height={136} rx={10} fill="#fff" stroke="#8a5a44" strokeWidth={6} /><rect width={134} height={38} rx={10} fill={CORAL} />
        <text x={67} y={104} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={50} fill={INK}>{inTeam ? 1974 : 1968 + Math.min(5, Math.max(0, Math.floor((f - c.years - 6) / 9)))}</text></g>
      <rect x={330} y={446} width={330} height={24} rx={8} fill="#b97c4e" /><path d="M356 470v128M634 470v128" stroke="#94603a" strokeWidth={16} />
      {inTeam
        ? Array.from({length: 7}, (_, i) => { const q = travel(f, [{at: 0, x: 900, y: 260}, {at: c.scrap - 6 + i * 5, d: 12, x: 500 + (i % 2) * 6, y: 424 - i * 9, arc: 90}]); return f > c.scrap - 6 + i * 5 ? <rect key={i} x={q.x - 44} y={q.y - 8} width={92} height={24} rx={3} fill={yellowK(i) > 0.9 && i % 2 ? '#ffd93b' : YELLOW} stroke="#c9a92c" strokeWidth={2} /> : null; })
        : <Flask x={498} y={442} c="#ffd24a" f={f} />}
      <g transform="translate(286 598)"><Person look={inTeam ? FRY : SILVER} f={f} mood={inTeam ? 'happy' : f > c.without ? 'worried' : 'happy'} hand={inTeam ? {x: 130, y: -230} : {x: 120, y: -230 - 24 * during(f, c.years, c.nobody)}} other={f > c.nobody && !inTeam ? {x: -96, y: -150} : undefined} gaze={1} /></g>
      <g transform="translate(704 598)"><Person look={BOSS} f={f + 30} mood={inTeam ? 'happy' : 'worried'} flip hand={f > c.nobody && !inTeam ? {x: 104, y: -238} : {x: 66, y: -134}} other={f > c.nobody && !inTeam ? {x: -104, y: -238} : undefined} gaze={0.9} /></g>
      {!inTeam && f > c.nobody ? <text x={704} y={138 - 8 * Math.sin(f / 8)} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={96} fill={CORAL} stroke="#fff" strokeWidth={10} paintOrder="stroke">?</text> : null}
    </House>
  );
};

const Church: React.FC<{f: number; c: C}> = ({f, c}) => (
  <House x={RIGHT} y={level(0)} wall="#d8c3e6" roof="#5d4a80" floor="#7b5a46" name="Church choir">
    {[90, 330, 570].map((x, i) => <g key={x} transform={`translate(${x} 70)`}><path d="M0 200V70a70 70 0 0 1 140 0V200z" fill={['#7db4e8', '#ffd24a', '#8fd3c8'][i]} stroke="#6d5b93" strokeWidth={10} /><path d="M70 0V200M0 110H140" stroke="#6d5b93" strokeWidth={7} /></g>)}
    {[0, 1, 2, 3].map((i) => { const t = ((f / 50 + i * 0.25) % 1); return f > c.church && f < c.clicks ? <text key={i} x={300 + i * 70 + Math.sin(t * 6) * 16} y={300 - t * 190} fontSize={52} fontFamily={FONT} fontWeight={900} fill="#5d4a80" opacity={1 - t}>{i % 2 ? '♪' : '♫'}</text> : null; })}
    <g transform="translate(620 598) scale(.94)"><Person look={BOSS} f={f + 11} mood="happy" hand={{x: 56, y: -190}} other={{x: -56, y: -190}} /></g>
    <g transform="translate(170 598) scale(.94)"><Person look={CLERK} f={f + 53} mood="happy" hand={{x: 56, y: -190}} other={{x: -56, y: -190}} /></g>
    {/* the bookmarks that won't stay */}
    <g transform="translate(400 598)"><Person look={FRY} f={f} mood={f > c.clicks ? 'happy' : f > c.fall - 8 ? 'worried' : 'happy'} hand={{x: 62, y: -196}} other={{x: -62, y: -196}} /></g>
    <g transform="translate(400 392)"><path d="M-92 -34Q-44 -52 0 -30Q44 -52 92 -34V34Q44 18 0 38Q-44 18 -92 34z" fill="#fff" stroke="#8a3f3f" strokeWidth={9} /><path d="M0 -30V38" stroke="#8a3f3f" strokeWidth={5} /></g>
    {[0, 1, 2].map((i) => { const at = c.fall - 14 + i * 12; const t = ramp(f, at, 34, (x) => x); return f < c.clicks + 12 ? <rect key={i} x={-15} y={-34} width={30} height={68} rx={3} fill={['#fff', '#ffe9c4', '#e4f3ff'][i]} stroke="#9a86b4" strokeWidth={3} transform={`translate(${360 + i * 40 + Math.sin(t * 9 + i) * 34 * t} ${352 + t * 236}) rotate(${Math.sin(t * 8 + i * 2) * 50 * t + (t >= 1 ? 80 : 0)})`} /> : null; })}
    {f > c.clicks ? <g transform={`translate(400 118) scale(${pop(f, c.clicks + 4)})`}><circle r={104} fill={SUN} opacity={0.35 + 0.15 * Math.sin(f / 6)} /><path d="M-34 20a48 48 0 1 1 68 0q-10 12 -12 26h-44q-2 -14 -12 -26z" fill="#fff3a8" stroke={INK} strokeWidth={7} /><path d="M-20 60h40M-14 74h28" stroke={INK} strokeWidth={8} strokeLinecap="round" /></g> : null}
  </House>
);

const spots = Array.from({length: 26}, (_, i) => ({x: 70 + (i % 9) * 82 + hash01(i) * 20, y: 80 + Math.floor(i / 9) * 98 + hash01(i + 7) * 22, r: hash01(i + 3) * 18 - 9}));
const Boise: React.FC<{f: number; c: C}> = ({f, c}) => (
  <House x={RIGHT} y={level(1)} wall="#a9d3c1" roof="#2f6f63" floor="#5c7f70" name="Offices in Boise">
    {spots.map((q, i) => <Note key={i} x={q.x} y={q.y} s={0.72} r={q.r} k={pop(f, c.offices - 14 + i * 2.2, 10)} color={i % 5 ? YELLOW : '#ffd93b'}><Scribble n={i} /></Note>)}
    <rect x={250} y={446} width={330} height={24} rx={8} fill="#b97c4e" /><path d="M276 470v128M554 470v128" stroke="#94603a" strokeWidth={16} />
    <g transform="translate(415 446)"><rect x={-70} y={-96} width={140} height={78} rx={10} fill="#efe6d6" stroke="#77695a" strokeWidth={6} /><rect x={-86} y={-24} width={172} height={24} rx={8} fill="#77695a" />{[0, 1, 2, 3, 4].map((k) => <circle key={k} cx={-54 + k * 27} cy={-12} r={7} fill="#efe6d6" />)}<path d="M-46 -96v-40h92v40" fill="#fff" stroke="#77695a" strokeWidth={5} /></g>
    <g transform="translate(150 598)"><Person look={CLERK} f={f} mood={f > c.free ? 'happy' : 'calm'} hand={{x: 84, y: -300 + Math.sin(f / 7) * 8 * during(f, c.free, c.recap)}} gaze={0.6} /></g>
    <Note x={238} y={278 + Math.sin(f / 7) * 8} s={0.8} k={pop(f, c.free)} r={-8}><Scribble n={2} /></Note>
    <g transform="translate(680 598)"><Person look={BOSS} f={f + 20} mood={f > c.free ? 'happy' : 'calm'} flip hand={{x: 84, y: -290}} gaze={0.6} /></g>
    <Note x={592} y={290} s={0.8} k={pop(f, c.free + 8)} r={7}><Scribble n={4} /></Note>
  </House>
);

const Shops: React.FC<{f: number; c: C}> = ({f, c}) => (
  <g transform={`translate(${LEFT} ${level(2) + 90})`}>
    {[0, 1, 2, 3].map((i) => {
      const col = [CORAL, '#5b9a7d', '#6c5bb0', '#4d8fc4'][i];
      const k = pop(f, c.four - 10 + i * 6, 12);
      return (
        <g key={i} transform={`translate(${i * 440} 0)`}>
          <rect y={60} width={410} height={480} fill="#f7ead8" stroke="#3b2f4a" strokeWidth={12} />
          <path d="M-14 60H424V130" fill="none" /><path d="M-16 60h442l-24 -60h-394z" fill={col} />
          {Array.from({length: 6}, (_, j) => <path key={j} d={`M${-16 + j * 73.6} 60h73.600v26a36.800 34 0 0 1 -73.600 0z`} fill={j % 2 ? '#fff' : col} />)}
          <rect x={36} y={170} width={210} height={210} rx={6} fill="#bfe0ec" stroke="#8a6a45" strokeWidth={9} />
          <rect x={282} y={210} width={96} height={330} rx={6} fill="#8a5b3d" /><circle cx={362} cy={380} r={7} fill={SUN} />
          {/* the stock that nobody touches */}
          {[0, 1, 2].map((r) => [0, 1, 2].map((q) => <rect key={`${r}${q}`} x={56 + q * 60} y={306 - r * 36 * k} width={52} height={30} rx={3} fill={r % 2 ? '#ffd93b' : YELLOW} opacity={k > 0.1 ? 1 : 0} />))}
          <text x={141} y={440} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={38} fill={INK}>City {i + 1}</text>
          <text x={141} y={494} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={34} fill={f > c.across ? '#1f8a5b' : '#a05040'} opacity={ramp(f, c.flop - 10 + i * 4, 8)}>{f > c.across ? 'sold out' : 'unsold'}</text>
        </g>
      );
    })}
  </g>
);

const Hook: React.FC<{f: number; c: C}> = ({f, c}) => {
  if (f > c.lab + 14) return null;
  const out = ramp(f, c.lab - 6, 18);
  const lift = ramp(f, c.peel0 - 4, 14) * (1 - ramp(f, c.desk - 26, 10)) * 0.95 + 0.06 + 0.05 * Math.sin(f / 9);
  return (
    <AbsoluteFill style={{opacity: 1 - out, transform: `scale(${1 + out * 0.35})`}}>
      <AbsoluteFill style={{background: 'rgba(43,24,16,.72)'}} />
      <HookTitle small="This glue was a FAILURE." big="So why is it on your desk?" color={YELLOW} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <rect x={-20} y={1190} width={1120} height={60} fill="#8a5b3d" /><rect x={-20} y={1190} width={1120} height={14} fill="#b97c4e" />
        <g transform="translate(515 880)"><rect x={-330} y={-250} width={660} height={440} rx={34} fill="#2d2735" /><rect x={-304} y={-224} width={608} height={372} rx={14} fill="#5f8fb0" /><path d="M-304 60Q-120 -60 40 40T304 -10V148H-304z" fill="#4a7393" /><path d="M-50 190h100l22 118h-144z" fill="#3b3346" /><rect x={-150} y={296} width={300} height={22} rx={11} fill="#3b3346" /></g>
        <Note x={210} y={1060} s={1.35} r={-7} k={pop(f, c.desk - 4)}><text y={14} textAnchor="middle" fontFamily={HAND} fontSize={34} fill={INK}>call mum</text></Note>
        <Note x={830} y={760} s={1.35} r={9} k={pop(f, c.desk + 2)}><text y={14} textAnchor="middle" fontFamily={HAND} fontSize={34} fill={INK}>lunch!</text></Note>
        <Note x={515} y={880} s={3.7} r={-3} lift={lift}><text y={-12} textAnchor="middle" fontFamily={HAND} fontSize={30} fill={INK} opacity={Math.max(0, 1 - lift * 2.2)}>too weak</text></Note>
        <g transform={`translate(${mix(1000, 620, ramp(f, c.failure, 16))} ${1130 - lift * 150})`}><path d="M10 14Q120 90 300 190" stroke="#d99c74" strokeWidth={84} strokeLinecap="round" /><path d="M0 0L60 40" stroke="#d99c74" strokeWidth={42} strokeLinecap="round" /><path d="M-8 -12q14 -12 26 0" stroke="#fff" strokeOpacity={0.6} strokeWidth={9} fill="none" strokeLinecap="round" /></g>
      </svg>
    </AbsoluteFill>
  );
};

/** USA outline on a flat page with a pin on Boise, Idaho (43.6 N, 116.2 W). */
const Usa: React.FC<{k: number; pin: number}> = ({k, pin}) => {
  const q = (lon: number, lat: number) => [(lon + 125) * 13.4 * 0.98 + 130, (50 - lat) * 13.4 * 1.28 + 250];
  const d = worldCountry('USA').map((r) => 'M' + r.map(([x, y]) => q(x - 180, 84 - y).map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z').join('');
  const [bx, by] = q(-116.2, 43.6);
  return (
    <svg width={930} height={1040} style={{position: 'absolute', inset: 0}}>
      <path d={d} fill="#cfe6d6" stroke="#2f6f63" strokeWidth={5} opacity={k} strokeLinejoin="round" />
      <g transform={`translate(${bx} ${by - (1 - pin) * 200})`} opacity={Math.min(1, pin * 2)}><ellipse rx={18} ry={6} fill="#000" opacity={0.25} /><path d="M0 0q-44 -52 -44 -84a44 44 0 0 1 88 0q0 32 -44 84z" fill={CORAL} stroke={INK} strokeWidth={6} /><circle cy={-84} r={17} fill="#fff" /></g>
      <text x={bx + 62} y={by - 66} fontFamily={HAND} fontSize={70} fill={INK} opacity={pin > 0.8 ? 1 : 0}>Boise</text>
    </svg>
  );
};

export const WeakGlue: React.FC<StoryProps> = (p) => {
  const {frame: f} = p;
  const c = React.useMemo(() => cues(p), [p.scenes, p.starts.join(), p.fps]);
  const WIDE = {x: 930, y: 1230, z: 0.5};
  const cam = camera(f, [
    {at: 0, ...WIDE}, {at: c.lab - 8, ...roomShot(LEFT, 0)}, {at: c.opp + 4, x: LEFT + 470, y: level(0) + 330, z: 1.27, d: 24}, {at: c.years - 6, ...roomShot(LEFT, 1), d: 28},
    {at: c.church - 6, ...roomShot(RIGHT, 0)}, {at: c.team - 6, ...roomShot(LEFT, 1)}, {at: c.sale - 6, x: 930, y: level(2) + 330, z: 0.555, d: 32}, {at: c.offices - 26, ...roomShot(RIGHT, 1), d: 1}, {at: c.y1980 - 6, ...WIDE, d: 40},
  ]);
  const page1 = f > c.closer - 6 && f < c.years + 20 ? ramp(f, c.closer - 4, 16) * (1 - ramp(f, c.years - 2, 14)) : 0;
  const pageB = f > c.what - 24 && f < c.team + 20 ? ramp(f, c.what - 22, 16) * (1 - ramp(f, c.team - 2, 14)) : 0;
  const pageU = f > c.guess - 6 && f < c.offices + 20 ? ramp(f, c.guess - 4, 16) * (1 - ramp(f, c.offices - 14, 14)) : 0;
  const everywhere = f > c.across - 10;
  return (
    <AbsoluteFill>
      <World cam={cam}>
        <Defs />
        <Terraces f={f} cx={cam.x} cy={cam.y} levels={3} sky={['#6fb3d9', '#bfe0e6', '#ffe9c0']} hills={['#8fc3b0', '#6fa98f']} ground="#a9764f" grass="#7fb069" tree={['#3f8a68', '#2f7560']} />
        <Church f={f} c={c} /><Lab f={f} c={c} /><Office f={f} c={c} /><Boise f={f} c={c} /><Shops f={f} c={c} />
        {everywhere ? Array.from({length: 70}, (_, i) => <Note key={i} x={40 + hash01(i * 3 + 1) * 1780} y={level(i % 3) + (i % 3 === 2 ? 120 : 40) + hash01(i * 5 + 2) * 480} s={0.95} r={hash01(i) * 40 - 20} k={pop(f, c.across - 8 + i * 0.7, 10)} color={i % 4 ? YELLOW : '#ffd93b'}><Scribble n={i} /></Note>) : null}
      </World>
      <Shade c="43,24,16" />

      <Label k={during(f, c.lab + 14, c.opp - 6)} y={1165}><Pill k={1} size={48} color={SUN}>1968 · Spencer Silver, 3M</Pill></Label>
      <Label k={during(f, c.sticks - 4, c.closer - 6)} y={1165}><Pill k={1} size={50} color={f >= c.peels - 3 && f < c.again - 6 ? CORAL : GREEN}>{f < c.peels - 3 ? 'It sticks' : f < c.again - 6 ? 'It peels right off' : 'It sticks again'}</Pill></Label>
      <Label k={during(f, c.years + 8, c.nobody - 6)} y={1165}><Pill k={1} size={48} color={SUN}>“Who wants a weak glue?”</Pill></Label>
      <div style={{position: 'absolute', left: 50, width: 930, top: 1130, display: 'flex', justifyContent: 'center', opacity: during(f, c.solution, c.church - 6)}}><Stamp k={ramp(f, c.solution, 9)} text={f < c.without - 4 ? 'A SOLUTION' : 'NO PROBLEM TO SOLVE'} color="#c2402f" size={62} /></div>
      <Label k={during(f, c.church + 12, c.what - 26)} y={1165}><Pill k={1} size={48} color={f > c.clicks ? GREEN : CORAL}>{f > c.clicks ? 'Wait. The weak glue!' : 'Art Fry keeps losing his page'}</Pill></Label>
      <Label k={during(f, c.scrap, c.sale - 6)} y={1165}><Pill k={1} size={50} color={YELLOW}>{f < c.yellow - 4 ? 'Scrap paper from next door' : 'It just happened to be yellow'}</Pill></Label>
      <Label k={during(f, c.sale + 10, c.guess - 6)} y={478}><Pill k={1} size={50} color={SUN}>1977 · test sale in 4 cities</Pill></Label>
      <div style={{position: 'absolute', left: 50, width: 930, top: 960, display: 'flex', justifyContent: 'center', opacity: during(f, c.flop - 2, c.guess)}}><Stamp k={ramp(f, c.flop, 9)} text="FLOP" color="#c2402f" size={130} /></div>
      <Label k={during(f, c.y1980 + 10, c.recap - 6)} y={690}><Pill k={1} size={f > c.know ? 62 : 54} color={YELLOW}>{f > c.know ? 'Post-it Notes' : '1980 · all over America'}</Pill></Label>

      {/* close-up of the two glues */}
      <Page k={page1} title="Under the microscope">
        <svg width={930} height={1040} style={{position: 'absolute', inset: 0}}>
          <g transform="translate(120 230)" opacity={ramp(f, c.normal - 6, 10)}>
            <text y={-24} fontFamily={HAND} fontSize={56} fill={INK}>Normal glue: touches everywhere</text>
            <rect width={720} height={34} rx={6} fill="#cfe0ee" stroke={INK} strokeWidth={5} /><rect y={36} width={720 * ramp(f, c.normal, 16)} height={40} fill="#f0a63c" /><rect y={78} width={720} height={44} rx={6} fill="#b98a63" stroke={INK} strokeWidth={5} />
          </g>
          <g transform="translate(120 540)" opacity={ramp(f, c.balls - 14, 10)}>
            <text y={-24} fontFamily={HAND} fontSize={56} fill={INK}>His glue: tiny balls</text>
            <g transform={`translate(0 ${-26 * during(f, c.weak, c.weak + 22, 9)})`}><rect width={720} height={34} rx={6} fill={YELLOW} stroke={INK} strokeWidth={5} />
              {Array.from({length: 13}, (_, i) => { const small = i % 3 !== 1; return <circle key={i} cx={32 + i * 55} cy={small ? 48 : 58} r={(small ? 12 : 21) * pop(f, c.balls - 6 + i * 1.5, 9)} fill="#f0a63c" stroke="#b86f14" strokeWidth={3} />; })}</g>
            <rect y={82} width={720} height={44} rx={6} fill="#b98a63" stroke={INK} strokeWidth={5} />
            {[1, 4, 7, 10].map((i) => <Sketch key={i} k={ramp(f, c.here + i, 8)} d={`M${32 + i * 55} 214v-70m-14 18l14 -18l14 18`} c="#c2402f" w={7} />)}
            <text x={360} y={270} textAnchor="middle" fontFamily={HAND} fontSize={52} fill="#c2402f" opacity={ramp(f, c.here, 10)}>touches only here and there</text>
          </g>
        </svg>
        <div style={{position: 'absolute', left: 0, right: 0, top: 880, display: 'flex', justifyContent: 'center'}}><Stamp k={ramp(f, c.weak + 4, 9)} text="WEAK, BUT REUSABLE" color="#1f8a5b" size={58} /></div>
      </Page>

      {/* the idea */}
      <Page k={pageB} title="What if…">
        <svg width={930} height={1040} style={{position: 'absolute', inset: 0}}>
          <g transform="translate(490 540)">
            <path d="M-330 -210Q-160 -260 0 -196Q160 -260 330 -210V230Q160 180 0 244Q-160 180 -330 230z" fill="#fff" stroke="#8a3f3f" strokeWidth={14} strokeLinejoin="round" /><path d="M0 -196V244" stroke="#8a3f3f" strokeWidth={8} />
            {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M-280 ${-140 + i * 52}q120 -26 240 0M40 ${-140 + i * 52}q120 -26 240 0`} stroke="#c9bfd6" strokeWidth={7} fill="none" />)}
            <g transform={`translate(${mix(420, 150, ramp(f, c.what, 16))} ${mix(-420, -130, ramp(f, c.what, 16))}) rotate(${6 + Math.sin(f / 7) * 5 * during(f, c.stays, c.tears)})`}><rect x={-46} y={-130} width={92} height={260} rx={5} fill={YELLOW} stroke="#c9a92c" strokeWidth={4} /><rect x={-46} y={70} width={92} height={60} fill="#f0a63c" opacity={0.6} />{[-20, 0, 20].map((x) => <circle key={x} cx={x} cy={100} r={8} fill="#b86f14" />)}</g>
          </g>
          <text x={490} y={880} textAnchor="middle" fontFamily={HAND} fontSize={64} fill={INK} opacity={ramp(f, c.stays, 9)}>✓ stays on the page</text>
          <text x={490} y={962} textAnchor="middle" fontFamily={HAND} fontSize={64} fill={INK} opacity={ramp(f, c.tears - 6, 9)}>✓ never tears it</text>
        </svg>
      </Page>

      {/* why it flopped, then one city */}
      <Page k={pageU} title={f < c.one - 4 ? 'Why did nobody buy it?' : 'New plan: one city'}>
        {f < c.one + 2 ? (
          <svg width={930} height={1040} style={{position: 'absolute', inset: 0, opacity: 1 - ramp(f, c.one - 8, 8)}}>
            <g transform="translate(300 420)"><rect x={-150} y={-170} width={300} height={340} rx={10} fill="#fff" stroke={INK} strokeWidth={6} /><Note x={0} y={-40} s={1.5} /><text y={120} textAnchor="middle" fontFamily={HAND} fontSize={48} fill={INK}>“sticky paper”</text></g>
            <text x={300} y={690} textAnchor="middle" fontFamily={HAND} fontSize={50} fill="#c2402f">Hear about it: “So what?”</text>
            <g opacity={ramp(f, c.try - 10, 10)}><Note x={680} y={420} s={2.1} lift={0.35 + 0.35 * Math.sin(f / 7)}><Scribble n={2} /></Note><text x={640} y={800} textAnchor="middle" fontFamily={HAND} fontSize={64} fill="#1f8a5b">Try it: “I need this!”</text></g>
          </svg>
        ) : <Usa k={ramp(f, c.one, 12)} pin={pop(f, c.boise - 4, 14)} />}
        <div style={{position: 'absolute', left: 0, right: 0, top: 790, display: 'flex', justifyContent: 'center'}}><Stamp k={f > c.free - 4 ? ramp(f, c.free - 2, 9) : 0} text="FREE SAMPLES" color="#1f8a5b" size={80} /></div>
      </Page>

      {/* nine in ten */}
      {f > c.nine - 8 && f < c.y1980 + 8 ? (
        <div style={{position: 'absolute', left: 60, width: 910, top: 1095, opacity: during(f, c.nine - 6, c.y1980 - 6), background: 'rgba(43,24,16,.93)', border: `5px solid ${YELLOW}`, borderRadius: 34, padding: '18px 0 14px'}}>
          <svg width={900} height={130}>{Array.from({length: 10}, (_, i) => { const on = i < 9 ? ramp(f, c.nine + i * 3, 6) : 0; const col = on > 0.5 ? YELLOW : '#7d6a60'; return <g key={i} transform={`translate(${65 + i * 86} 62) scale(${1 + 0.2 * during(f, c.nine + i * 3, c.nine + i * 3 + 5, 4)})`}><circle cy={-24} r={19} fill={col} /><path d="M-30 44q4 -46 30 -46t30 46z" fill={col} /></g>; })}</svg>
          <div style={{textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 46, color: '#fff'}}>about 9 in 10 would buy it</div>
        </div>
      ) : null}

      {/* recap on sticky notes */}
      {f >= c.recap - 6 && f < c.outro + 14 ? (
        <AbsoluteFill style={{opacity: 1 - ramp(f, c.outro, 14)}}>
          <AbsoluteFill style={{background: 'rgba(43,24,16,.62)', opacity: ramp(f, c.recap - 6, 14)}} />
          <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
            {([['A weak', 'glue', c.r1, 285, 480, -5], ['A falling', 'bookmark', c.r2, 745, 500, 4], ['Scrap', 'paper', c.r3, 285, 900, 3], ['A free', 'sample', c.r4, 745, 920, -4]] as const).map(([a, b, at, x, y, r], i) => (
              <Note key={a} x={x} y={y} s={3.9} r={r} k={pop(f, at - 2, 12)} color={i % 2 ? '#ffd93b' : YELLOW} lift={0.05}><text y={-8} textAnchor="middle" fontFamily={HAND} fontSize={25} fill={INK}>{a}</text><text y={20} textAnchor="middle" fontFamily={HAND} fontSize={25} fill={INK}>{b}</text></Note>
            ))}
          </svg>
          <div style={{position: 'absolute', left: 50, width: 930, top: 1130, textAlign: 'center', opacity: ramp(f, c.moral, 10), transform: `scale(${0.8 + 0.2 * pop(f, c.moral)})`, fontFamily: FONT, fontWeight: 900, fontSize: 62, lineHeight: 1.1, textWrap: 'balance', color: YELLOW, textShadow: '0 8px 30px rgba(0,0,0,.8)'}}>A failure that needed the right problem</div>
        </AbsoluteFill>
      ) : null}

      <Ending f={f} start={c.outro} like={c.like} next={c.next} shade="43,24,16" accent={YELLOW} icon={<svg width={380} height={380} viewBox="-60 -60 120 120"><Note x={0} y={0} s={1} r={-5} lift={0.12 + 0.08 * Math.sin(f / 9)}><text y={8} textAnchor="middle" fontFamily={HAND} fontSize={30} fill={INK}>got one?</text></Note></svg>} title="The wallpaper that became bubble wrap">
        <svg width={890} height={560}><rect x={65} y={10} width={760} height={520} rx={18} fill="#cfe6f2" />{Array.from({length: 54}, (_, i) => { const popped = ramp(f, c.bubble - 8 + ((i * 7) % 54) * 0.7, 5) > 0.5 && i % 3 === 0; return <g key={i} transform={`translate(${112 + (i % 9) * 83} ${58 + Math.floor(i / 9) * 85})`}><circle r={popped ? 27 : 34} fill={popped ? '#a5c4d6' : '#eaf6fc'} stroke="#8fb4c9" strokeWidth={4} />{popped ? null : <path d="M-16 -12q8 -12 20 -10" stroke="#fff" strokeWidth={7} strokeLinecap="round" fill="none" />}</g>; })}</svg>
      </Ending>
      <Hook f={f} c={c} />
    </AbsoluteFill>
  );
};
void PAPER; void MINT;
