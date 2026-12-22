// "The country your map shrinks" - maps story. Areas and stretch come from the real outlines in geo/shapes.ts.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {FONT} from '../theme';
import {areaOf, bounds, mercatorShape, pack, path, shapeArea, stretch, trueShape, worldCountry, worldLand} from '../visual/geo/geo';
import type {Pt as P} from '../visual/geo/geo';
import {CORAL, GREEN, HAND, INK, Look, Person, Pill, SUN, Stamp, StoryProps, StorySound, during, makeCue, mix, pop, ramp} from './kit';
import {Ending, HookTitle, Label, Page, Shade, World, camera} from './stage';

const SEA = '#4fd8eb';
const ICE = '#eaf6ff';
const G = 'Greenland', D = 'DR Congo';
const MERCATOR: Look = {skin: '#e3b48f', hair: '#8a7a6c', top: '#7a3f56', legs: '#3b2f4a', style: 'short', beard: '#a89a8b', hat: 'beret'};

export const cues = (p: Pick<StoryProps, 'scenes' | 'starts' | 'fps'>, missing?: string[]) => {
  const c = makeCue(p.scenes, p.starts, p.fps, missing);
  return {
    hookG: c(0, 'Greenland'), hookD: c(0, 'Democratic'), lying: c(0, 'lying'),
    looks: c(1), fifteen: c(1, 'fifteen'),
    ball: c(2), flat: c(2, 'flat'),
    peel: c(3), strips: c(3, 'strips'), gaps: c(3, 'gaps'),
    nobody: c(4), sideways: c(4, 'sideways'), touch: c(4, 'touch'),
    squashed: c(5, 'squashed'), upwards: c(5, 'upwards'),
    merc: c(6), y1569: c(6, 'fifteen'), mistake: c(6, 'mistake'), sailors: c(6, 'sailors'),
    line0: c(7), line: c(7, 'straight'), hold: c(7, 'Hold'), arrive: c(7, 'arrive'),
    price: c(8), further: c(8, 'further'), bigger: c(8, 'bigger'),
    fair: c(9), slide: c(9, 'Slide'), shrink: c(9, 'shrink'),
    side: c(10), numG: c(10, 'two point two'), numD: c(10, 'Congo'), wins: c(10, 'wins'),
    every: c(11), size: c(11, 'size'), shape: c(11, 'shape'), dist: c(11, 'distance'), dir: c(11, 'direction'), trick: c(11, 'trick'),
    recap: c(12), r1: c(12, 'ball'), r2: c(12, 'strips'), r3: c(12, 'sailors'), r4: c(12, 'Greenland'),
    outro: c(13), like: c(13, 'like'), next: c(13, 'Next'), brazil: c(13, 'Brazil'),
  };
};
export const sounds = (p: Pick<StoryProps, 'scenes' | 'starts' | 'fps'>): StorySound[] => {
  const c = cues(p);
  const s = (frame: number, name: StorySound['name'], volume = 0.2): StorySound => ({frame: Math.round(frame), name, volume});
  return [
    s(c.hookG, 'pop'), s(c.hookD, 'pop'), s(c.lying, 'buzz', 0.2), s(c.looks + 8, 'whoosh', 0.16), s(c.fifteen, 'chime', 0.18), s(c.ball, 'whoosh', 0.2), s(c.flat, 'tick'), ...Array.from({length: 12}, (_, k) => s(c.peel + k * 4, 'tick', 0.12)), s(c.gaps, 'buzz', 0.12),
    s(c.sideways, 'whoosh', 0.22), s(c.touch, 'pop'), s(c.squashed, 'buzz', 0.12), s(c.upwards, 'whoosh', 0.24), s(c.y1569, 'pop'), s(c.mistake, 'tick'), s(c.sailors, 'chime', 0.14), s(c.line, 'whoosh', 0.16), s(c.arrive, 'chime', 0.22),
    s(c.price, 'whoosh', 0.16), s(c.further, 'tick'), s(c.bigger, 'pop'), s(c.slide, 'whoosh', 0.24), s(c.shrink + 20, 'pop'), s(c.numG, 'tick'), s(c.numD, 'tick'), s(c.wins, 'chime', 0.28),
    s(c.every, 'whoosh', 0.18), ...[c.size, c.shape, c.dist, c.dir, c.r1, c.r2, c.r3, c.r4].map((f) => s(f, 'pop', 0.18)), s(c.trick, 'chime', 0.14), s(c.outro, 'whoosh', 0.18), s(c.like + 3, 'pop', 0.3), s(c.brazil, 'pop', 0.2),
  ].filter((x) => x.frame >= 0 && x.frame < 1e8);
};

// ---- the map on the wall ------------------------------------------------------------------------------
const rad = Math.PI / 180;
const U = 2.4; // px per degree at the equator
const X0 = 515;
const merc = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (Math.max(-84, Math.min(84, lat)) * rad) / 2)) / rad;
const eq = (t: number) => mix(660, 742, t);
/** s closes the gaps between the strips, t stretches the map upwards. (1, 1) is the exact Mercator map. */
const flat = (lon: number, lat: number, gore: number, s: number, t: number): P => [X0 + U * (gore + (lon - gore) * mix(Math.cos(lat * rad), 1, s)), eq(t) - U * mix(lat, merc(lat), t)];
const at = (lon: number, lat: number): P => [X0 + U * lon, eq(1) - U * merc(lat)];

const dense = (r: P[], step = 3) => r.flatMap((a, i): P[] => {
  const b = r[(i + 1) % r.length];
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) / step));
  return Array.from({length: n}, (_, k): P => [mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)]);
});
const clip = (r: P[], v: number, keep: 1 | -1) => r.flatMap((a, i): P[] => {
  const b = r[(i + 1) % r.length];
  const ia = (a[0] - v) * keep >= 0, ib = (b[0] - v) * keep >= 0;
  const x: P = [v, a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0] || 1)];
  return ia ? (ib ? [a] : [a, x]) : ib ? [x] : [];
});
const GORES = Array.from({length: 12}, (_, i) => -165 + i * 30);
const deg = (rings: P[][]) => rings.map((r) => r.map(([x, y]): P => [x - 180, 84 - y]));
const cut = (rings: P[][]) => GORES.map((g) => deg(rings).map((r) => dense(clip(clip(r, g - 15, 1), g + 15, -1))).filter((r) => r.length > 2));
let memo: {land: P[][][]; g: P[][][]; d: P[][][]; ball: P[][]; all: P[][]} | null = null;
const data = () => (memo ??= {land: cut(worldLand()), g: cut(worldCountry(G)), d: cut(worldCountry(D)), ball: deg(worldLand()).map((r) => dense(r, 6)), all: deg(worldLand()).map((r) => dense(r))});

const Flat: React.FC<{f: number; s: number; t: number; fly: (i: number) => number; hideG?: number}> = ({s, t, fly, hideG = 0}) => {
  const m = data();
  // strips joined: draw one sheet, so no seams show
  if (s >= 1) {
    const pr = (q: P) => flat(q[0], q[1], 0, 1, t);
    const [x0, y0] = pr([-180, 84]), [x1, y1] = pr([180, -58]);
    return (
      <g>
        <clipPath id="sheet"><rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} /></clipPath>
        <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="#3f93b5" />
        <g clipPath="url(#sheet)"><path d={path(m.all, pr)} fill="#d9c48f" /><path d={path(deg(worldCountry(G)), pr)} fill={ICE} opacity={1 - hideG * 0.75} /><path d={path(deg(worldCountry(D)), pr)} fill={CORAL} /></g>
      </g>
    );
  }
  return (
    <g>
      {GORES.map((g, i) => {
        const k = fly(i);
        if (k <= 0) return null;
        const pr = (q: P) => flat(q[0], q[1], g, s, t);
        const edge: P[] = [...Array.from({length: 29}, (_, j): P => [g - 15, 84 - j * 5.07]), ...Array.from({length: 29}, (_, j): P => [g + 15, -58 + j * 5.07])];
        const cx = X0 + U * g, cy = eq(t);
        return (
          <g key={g} transform={k < 1 ? `translate(${mix(250, cx, k)} ${mix(1110, cy, k) - Math.sin(k * Math.PI) * 120}) rotate(${(1 - k) * (i - 6) * 14}) scale(${mix(0.35, 1, k)}) translate(${-cx} ${-cy})` : undefined}>
            <path d={path([edge], pr)} fill="#3f93b5" stroke="#3f93b5" strokeWidth={0.8} />
            <path d={path(m.land[i], pr)} fill="#d9c48f" />
            {m.g[i].length ? <path d={path(m.g[i], pr)} fill={ICE} /> : null}
            {m.d[i].length ? <path d={path(m.d[i], pr)} fill={CORAL} /> : null}
          </g>
        );
      })}
    </g>
  );
};
const Globe: React.FC<{x: number; y: number; r: number; f: number}> = ({x, y, r, f}) => {
  const l0 = -40 + f * 0.8, p0 = 14 * rad;
  const o = (q: P): [number, number, boolean] => {
    const a = (q[0] - l0) * rad, p = q[1] * rad;
    const X = Math.cos(p) * Math.sin(a), Y = Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(a);
    const front = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(a) > 0;
    const n = front ? 1 : 1 / Math.max(0.001, Math.hypot(X, Y));
    return [x + r * X * n, y - r * Y * n, front];
  };
  const draw = (rings: P[][]) => rings.map((ring) => { const q = ring.map(o); return q.some((v) => v[2]) ? 'M' + q.map((v) => `${v[0].toFixed(1)} ${v[1].toFixed(1)}`).join('L') + 'Z' : ''; }).join('');
  const m = data();
  return (
    <g>
      <path d={`M${x} ${y + r}v40M${x - 60} ${y + r + 46}h120`} stroke="#7a4d2f" strokeWidth={16} strokeLinecap="round" />
      <path d={`M${x - r * 0.62} ${y - r * 0.98}A${r * 1.16} ${r * 1.16} 0 0 0 ${x + r * 0.62} ${y + r * 0.98}`} stroke="#d9a35c" strokeWidth={9} fill="none" strokeLinecap="round" />
      <circle cx={x} cy={y} r={r} fill="#3f93b5" />
      <path d={draw(m.ball)} fill="#d9c48f" /><path d={draw(m.g.flat())} fill={ICE} /><path d={draw(m.d.flat())} fill={CORAL} />
      <circle cx={x} cy={y} r={r} fill="url(#ballshade)" />
    </g>
  );
};
/** Moves a real outline over the ball: the same shape and size, centred somewhere else, then drawn on the Mercator map. */
const R = 6371.0088;
const place = (shape: P[][], lon: number, lat: number): P[][] => shape.map((r) => r.map(([x, y0]): P => {
  const y = -y0, rho = Math.max(1e-6, Math.hypot(x, y)), k = 2 * Math.asin(Math.min(1, rho / (2 * R))), f0 = lat * rad;
  return [lon + Math.atan2(x * Math.sin(k), rho * Math.cos(f0) * Math.cos(k) - y * Math.sin(f0) * Math.sin(k)) / rad, Math.asin(Math.cos(k) * Math.sin(f0) + (y * Math.sin(k) * Math.cos(f0)) / rho) / rad];
}));
const kmPerDeg = R * rad;
const drawnKm2 = (s: P[][]) => shapeArea(s.map((r) => r.map(([a, b]): P => [a * kmPerDeg, merc(b) * kmPerDeg])));
const disc: P[][] = [Array.from({length: 48}, (_, i): P => [800 * Math.cos((i / 48) * 2 * Math.PI), 800 * Math.sin((i / 48) * 2 * Math.PI)])];
const mid = (n: string): P => { const b = bounds(deg(worldCountry(n))); return [b.cx, b.cy]; };

const Ship: React.FC<{x: number; y: number; s: number; f: number}> = ({x, y, s, f}) => (
  <g transform={`translate(${x} ${y}) scale(${s}) rotate(${Math.sin(f / 9) * 5})`}><path d="M-44 0h88l-18 30h-52z" fill="#8a4b2f" stroke={INK} strokeWidth={4} strokeLinejoin="round" /><path d="M0 0v-78" stroke={INK} strokeWidth={6} /><path d="M-5 -74Q-52 -40 -36 -12H-5zM6 -70Q46 -44 34 -12H6z" fill="#fff" stroke={INK} strokeWidth={4} strokeLinejoin="round" /><path d="M0 -78l24 8l-24 8z" fill={CORAL} /></g>
);
const Card: React.FC<{x: number; y: number; k: number; color: string; text: string; children: React.ReactNode}> = ({x, y, k, color, text, children}) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}><rect x={-208} y={-190} width={416} height={380} rx={40} fill="#f3fbfd" stroke={color} strokeWidth={12} />{children}<text y={158} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={40} fill={INK}>{text}</text></g>
);
const fit = (s: P[][], w: number, h: number) => { const b = bounds(s), k = Math.min(w / b.w, h / b.h); return path(s, ([x, y]) => [(x - b.cx) * k, (y - b.cy) * k]); };

export const MapLie: React.FC<StoryProps> = (p) => {
  const {frame: f} = p;
  const c = React.useMemo(() => cues(p), [p.scenes, p.starts.join(), p.fps]);
  const [gx, gy] = mid(G), [dx, dy] = mid(D);
  const HOOK = {x: 500, y: 462, z: 1.72};
  const WALL = {x: 515, y: 735, z: 1};
  const [ax, ay] = at(-34, 27);
  const [fx, fy] = at(12.5, -4);
  const cam = camera(f, [
    {at: 0, ...HOOK}, {at: c.looks - 4, x: 480, y: 610, z: 1.72, d: 24}, {at: c.ball - 6, x: 250, y: 1130, z: 2.3, d: 34}, {at: c.peel - 8, ...WALL, d: 34}, {at: c.merc - 4, x: 610, y: 960, z: 1.32, d: 30}, {at: c.line0 - 6, x: ax, y: ay + 14, z: 3.3, d: 32},
    {at: c.price - 6, x: 470, y: 590, z: 1.62, d: 30}, {at: c.slide - 6, x: 480, y: 590, z: 1.55, d: 20}, {at: c.shrink + 4, x: fx, y: fy + 4, z: 8.3, d: 54}, {at: c.every - 4, ...WALL, d: 34},
  ]);
  const z = cam.z;
  const blank = f > c.ball + 20 && f < c.peel;
  const fly = (i: number) => (f < c.ball + 24 ? 1 : f < c.peel ? 0 : ramp(f, c.peel + 2 + i * 4, 22));
  const again = f >= c.peel;
  const s = again ? ramp(f, c.sideways - 10, 34, (x) => x * x * (3 - 2 * x)) : 1;
  const t = again ? ramp(f, c.upwards - 10, 36, (x) => x * x * (3 - 2 * x)) : 1;

  // Greenland slides over the ball to the equator; its size on the map is measured, not animated by hand
  const sl = ramp(f, c.slide, Math.max(50, c.shrink - c.slide + 40), (x) => x * x * (3 - 2 * x));
  const moving = f > c.fair - 4;
  const gShape = React.useMemo(() => trueShape(G), []);
  const g0 = React.useMemo(() => { const b = bounds(deg(worldCountry(G))); return {lon: b.cx, lat: b.cy}; }, []);
  // start from the outline's own centre so that at sl = 0 it covers the drawn Greenland exactly
  const own = React.useMemo(() => { const m = shapeCentre(); return m ?? g0; }, [g0]);
  const gNow = moving ? place(gShape, mix(own.lon, -1, sl), mix(own.lat, -4, sl)) : null;
  const gArea = gNow ? drawnKm2(gNow) : 0;

  // ship
  const A = at(-9.5, 38.5), B = at(-60, 15);
  const sail = ramp(f, c.hold - 4, Math.max(30, c.arrive - c.hold + 6), (x) => x * x * (3 - 2 * x));
  const drawn = ramp(f, c.line, 18);
  const ang = (Math.atan2(B[1] - A[1], B[0] - A[0]) / rad) + 90;
  // coin
  const coinLat = mix(0, 70, ramp(f, c.further - 4, Math.max(40, c.bigger - c.further + 24), (x) => x * x * (3 - 2 * x)));
  const coin = (lat: number) => path(place(disc, -32, lat), (q) => at(q[0], q[1]));
  const coinK = during(f, c.price + 4, c.slide - 14);

  const congoTo: P = at(gx + 4, 71);
  const congoFrom: P = at(dx, dy);
  const hop = ramp(f, c.looks + 8, 22);
  const dMerc = React.useMemo(() => { const m = mercatorShape(D), b = bounds(m); return path(m, ([x, y]) => [((x - b.cx) / kmPerDeg) * U, ((y - b.cy) / kmPerDeg) * U]); }, []);
  const ratio = React.useMemo(() => (stretch(G) * shapeArea(trueShape(G))) / (stretch(D) * shapeArea(trueShape(D))), []);
  const count = Math.min(Math.floor(ratio), Math.floor(1 + (ratio - 1) * ramp(f, c.looks + 26, Math.max(12, c.fifteen - c.looks - 14))));

  return (
    <AbsoluteFill>
      <World cam={cam}>
        <defs><radialGradient id="ballshade" cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#fff" stopOpacity={0.35} /><stop offset="0.55" stopColor="#fff" stopOpacity={0} /><stop offset="1" stopColor="#06222e" stopOpacity={0.55} /></radialGradient></defs>
        {/* map maker's room */}
        <rect x={-1500} y={-1800} width={4000} height={3130} fill="#1f5a68" />{Array.from({length: 26}, (_, i) => <path key={i} d={`M${-1460 + i * 160} -1800V1330`} stroke="#1a4e5b" strokeWidth={8} />)}
        <rect x={-1500} y={1330} width={4000} height={1200} fill="#7a5238" /><path d="M-1500 1330H2500" stroke="#5f3e29" strokeWidth={26} />
        <path d="M-20 1290H520M20 1290v210M470 1290v210" stroke="#a5713f" strokeWidth={30} strokeLinecap="round" />
        <g transform="translate(400 1262)"><rect x={-60} y={-20} width={120} height={22} rx={5} fill={CORAL} /><rect x={-50} y={-42} width={104} height={22} rx={5} fill={SUN} /></g>
        {/* the wall map */}
        <path d="M300 200L515 90L730 200" stroke="#c9a66b" strokeWidth={6} fill="none" /><rect x={44} y={284} width={942} height={672} rx={10} fill="#000" opacity={0.25} transform="translate(8 16)" /><rect x={44} y={284} width={942} height={672} rx={10} fill="#f6ecd2" /><rect x={24} y={266} width={982} height={30} rx={15} fill="#8a5b3d" /><rect x={24} y={944} width={982} height={30} rx={15} fill="#8a5b3d" />
        {blank ? null : <Flat f={f} s={s} t={t} fly={fly} hideG={moving ? ramp(f, c.slide, 12) : 0} />}
        <Globe x={250} y={1110} r={118} f={f} />
        {/* one Congo hops onto Greenland */}
        {f > c.looks && f < c.ball + 24 ? <g transform={`translate(${mix(congoFrom[0], congoTo[0], hop)} ${mix(congoFrom[1], congoTo[1], hop) - Math.sin(hop * Math.PI) * 60})`}><path d={dMerc} fill={CORAL} stroke="#fff" strokeWidth={1.6} /></g> : null}
        {f < c.ball ? <path d={path(deg(worldCountry(D)), (q) => at(q[0], q[1]))} fill="none" stroke="#fff" strokeWidth={2 + 1.5 * Math.sin(f / 6)} /> : null}
        {f < c.ball ? <path d={path(deg(worldCountry(G)).slice(0, 1), (q) => at(q[0], q[1]))} fill="none" stroke={SEA} strokeWidth={2 + 1.5 * Math.sin(f / 6 + 2)} /> : null}
        {/* sailors */}
        {f > c.line - 4 && f < c.price + 24 ? <g opacity={1 - ramp(f, c.price, 14)}>
          <path d={`M${A.join(' ')}L${mix(A[0], B[0], drawn)} ${mix(A[1], B[1], drawn)}`} stroke={INK} strokeWidth={2.4} strokeDasharray="6 4" strokeLinecap="round" />
          {[A, B].map((q, i) => <circle key={i} cx={q[0]} cy={q[1]} r={4.4 * pop(f, c.line + i * 14)} fill={i ? GREEN : CORAL} stroke="#fff" strokeWidth={1.6} />)}
          <Ship x={mix(A[0], B[0], sail)} y={mix(A[1], B[1], sail) - 5} s={0.42} f={f} />
        </g> : null}
        {/* the same coin at every height */}
        {coinK > 0 ? <g opacity={coinK}>{[0, 30, 50, 62, 70].map((l) => (coinLat >= l ? <path key={l} d={coin(l)} fill="none" stroke="#fff" strokeWidth={2} strokeDasharray="5 4" /> : null))}<path d={coin(coinLat)} fill={SUN} stroke={INK} strokeWidth={2.4} opacity={0.94} /></g> : null}
        {gNow && f < c.every + 40 ? <path d={path(gNow, (q) => at(q[0], q[1]))} fill={ICE} stroke={INK} strokeWidth={3 / Math.sqrt(z)} strokeLinejoin="round" opacity={ramp(f, c.fair, 10) * (1 - ramp(f, c.every, 16))} /> : null}
        {f > c.side - 30 && f < c.every + 40 ? <path d={path(deg(worldCountry(D)), (q) => at(q[0], q[1]))} fill={CORAL} stroke={f > c.wins ? '#fff' : INK} strokeWidth={3 / Math.sqrt(z)} strokeLinejoin="round" opacity={1 - ramp(f, c.every, 16)} /> : null}
        <g transform="translate(850 1420) scale(1.02)" opacity={ramp(f, c.merc - 10, 10) * (1 - ramp(f, c.every - 10, 8))}><Person look={MERCATOR} f={f} mood={f > c.mistake ? 'happy' : 'calm'} flip hand={{x: 170, y: -400 + Math.sin(f / 10) * 8}} gaze={0.8} /></g>
      </World>
      <Shade c="6,34,46" />

      {/* hook */}
      <div style={{opacity: 1 - ramp(f, c.looks - 8, 10)}}><HookTitle small="Which one is bigger?" big="Greenland or DR Congo?" color={SEA} /></div>
      <div style={{position: 'absolute', left: 50, width: 930, top: 1130, display: 'flex', justifyContent: 'center', opacity: 1 - ramp(f, c.looks - 8, 8)}}><Stamp k={ramp(f, c.lying, 9)} text="THE MAP LIES" color="#d8432f" size={88} /></div>
      {f > c.looks && f < c.ball ? <div style={{position: 'absolute', left: 50, width: 930, top: 1085, textAlign: 'center', opacity: during(f, c.looks + 16, c.ball - 8)}}><div style={{fontFamily: FONT, fontWeight: 900, fontSize: 150, whiteSpace: 'nowrap', lineHeight: 1, color: SUN, textShadow: '0 8px 30px rgba(0,20,30,.9)'}}>{f >= c.fifteen ? 'almost 15×' : `${count}×`}</div><div style={{fontFamily: FONT, fontWeight: 800, fontSize: 46, color: '#fff', textShadow: '0 4px 16px rgba(0,20,30,.9)'}}>bigger on this map</div></div> : null}

      <Label k={during(f, c.ball + 26, c.peel - 6)} y={300}><Pill k={1} size={52} color={SEA}>{f < c.flat - 4 ? 'The Earth is a ball' : 'A map is flat'}</Pill></Label>
      <Label k={during(f, c.strips - 4, c.nobody - 4)} y={330}><Pill k={1} size={52} color={f > c.gaps - 4 ? CORAL : SEA}>{f > c.gaps - 4 ? 'Strips, with gaps' : 'Peel it like an orange'}</Pill></Label>
      <Label k={during(f, c.sideways - 6, c.squashed - 8)} y={330}><Pill k={1} size={52} color={SUN}>← stretch sideways →</Pill></Label>
      <Label k={during(f, c.squashed - 4, c.upwards - 14)} y={330}><Pill k={1} size={52} color={CORAL}>Now the top looks squashed</Pill></Label>
      <div style={{position: 'absolute', left: 400, width: 580, top: 1050, display: 'flex', justifyContent: 'center', opacity: during(f, c.upwards - 4, c.merc - 6)}}><Pill k={1} size={50} color={SUN}>↑ and upwards too ↑</Pill></div>
      <Label k={during(f, c.y1569 - 8, c.line0 - 6)} y={250}><Pill k={1} size={50} color={SEA}>{f < c.sailors - 8 ? '1569 · Gerardus Mercator' : 'A map made for sailors'}</Pill></Label>
      {/* compass */}
      {f > c.line0 && f < c.price ? <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: during(f, c.line0 + 14, c.price - 10)}}><g transform="translate(800 1130)"><circle r={135} fill="#f6ecd2" stroke="#8a5b3d" strokeWidth={16} />{['N', 'E', 'S', 'W'].map((q, i) => <text key={q} x={Math.sin(i * Math.PI / 2) * 98} y={-Math.cos(i * Math.PI / 2) * 98 + 14} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={40} fill={INK}>{q}</text>)}<g transform={`rotate(${ang + Math.sin(f / 5) * 2})`}><path d="M0 -82L17 0H-17z" fill={CORAL} /><path d="M0 60L13 0H-13z" fill="#8ea3ad" /></g><circle r={9} fill={INK} /></g></svg> : null}
      <Label k={during(f, c.line - 4, c.price - 8)} y={270}><Pill k={1} size={48} color={f > c.arrive ? GREEN : SEA}>{f > c.arrive ? 'You arrive' : 'Straight line = one compass direction'}</Pill></Label>
      <Label k={during(f, c.price + 6, c.fair - 6)} y={1165}><Pill k={1} size={50} color={SUN}>{f < c.further - 4 ? 'The price: size' : 'Same coin. Bigger and bigger.'}</Pill></Label>
      {/* live size of Greenland on the map */}
      {moving && f < c.side + 6 ? <div style={{position: 'absolute', left: 50, width: 930, top: 1080, textAlign: 'center', opacity: during(f, c.fair, c.side - 6)}}><div style={{fontFamily: FONT, fontWeight: 800, fontSize: 46, color: '#fff', textShadow: '0 4px 16px rgba(0,20,30,.9)'}}>Greenland on the map</div><div style={{fontFamily: FONT, fontWeight: 900, fontSize: 104, lineHeight: 1.1, color: ICE, textShadow: '0 8px 30px rgba(0,20,30,.9)', fontVariantNumeric: 'tabular-nums'}}>{(gArea / 1e6).toFixed(1)} million km²</div></div> : null}
      {f > c.side && f < c.every ? <div style={{position: 'absolute', left: 50, width: 930, top: 300, display: 'flex', justifyContent: 'space-between', opacity: 1 - ramp(f, c.every - 8, 8)}}>
        {([[G, c.numG, ICE], [D, c.numD, CORAL]] as const).map(([n, q, col]) => <div key={n} style={{width: 445, textAlign: 'center', background: 'rgba(6,34,46,.92)', border: `6px solid ${col}`, borderRadius: 32, padding: '18px 0', fontFamily: FONT, transform: `scale(${pop(f, q - 6)})`}}><div style={{fontSize: 46, fontWeight: 800, color: '#fff'}}>{n}</div><div style={{fontSize: 78, fontWeight: 900, color: col, lineHeight: 1.1}}>{(areaOf(n) / 1e6).toFixed(1)}M km²</div></div>)}
      </div> : null}
      <div style={{position: 'absolute', left: 50, width: 930, top: 1145, display: 'flex', justifyContent: 'center', opacity: 1 - ramp(f, c.every - 8, 8)}}><Stamp k={ramp(f, c.wins, 9)} text="THE CONGO WINS" color="#1f8a5b" size={84} /></div>

      <Page k={f > c.every - 6 && f < c.recap + 20 ? ramp(f, c.every - 2, 16) * (1 - ramp(f, c.recap - 4, 14)) : 0} title="Every flat map lies">
        <svg width={930} height={1040} style={{position: 'absolute', inset: 0}}>
          {([['size', c.size, 300, 360], ['shape', c.shape, 700, 360], ['distance', c.dist, 300, 690], ['direction', c.dir, 700, 690]] as const).map(([w, q, x, y], i) => (
            <g key={w} transform={`translate(${x} ${y}) scale(${pop(f, q - 4)})`}>
              <circle r={104} fill={[ICE, SUN, '#bfe8d2', '#ffd0cb'][i]} stroke={INK} strokeWidth={7} />
              {i === 0 ? <><circle cx={-34} cy={22} r={22} fill={CORAL} /><circle cx={28} cy={-6} r={48} fill="none" stroke={CORAL} strokeWidth={9} /></> : i === 1 ? <><rect x={-62} y={-28} width={52} height={52} fill="none" stroke={INK} strokeWidth={9} /><path d="M14 -50L62 -30L48 48L4 26z" fill="none" stroke={CORAL} strokeWidth={9} strokeLinejoin="round" /></> : i === 2 ? <path d="M-62 0H62M-62 -26V26M62 -26V26M-30 -14V14M0 -14V14M30 -14V14" stroke={INK} strokeWidth={9} strokeLinecap="round" /> : <path d="M0 -66L26 20L0 4L-26 20z" fill={CORAL} stroke={INK} strokeWidth={7} strokeLinejoin="round" transform={`rotate(${Math.sin(f / 9) * 40})`} />}
              <text y={168} textAnchor="middle" fontFamily={HAND} fontSize={68} fill={INK}>{w}</text>
            </g>
          ))}
          <text x={490} y={970} textAnchor="middle" fontFamily={HAND} fontSize={62} fill="#c2402f" opacity={ramp(f, c.trick, 10)}>Know which lie you're looking at</text>
        </svg>
      </Page>

      {f >= c.recap - 6 && f < c.outro + 14 ? <AbsoluteFill style={{opacity: 1 - ramp(f, c.outro, 14)}}>
        <AbsoluteFill style={{background: 'rgba(6,34,46,.66)', opacity: ramp(f, c.recap - 6, 14)}} />
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
          <Card x={285} y={520} k={pop(f, c.r1 - 2, 12)} color={SEA} text="A ball isn't flat"><g transform="translate(0 -40)"><Globe x={0} y={-10} r={98} f={f} /></g></Card>
          <Card x={745} y={520} k={pop(f, c.r2 - 2, 12)} color={SUN} text="Strips stretch">{[-2, -1, 0, 1, 2].map((i) => <path key={i} d={`M${i * 68} -140Q${i * 68 + 36} -36 ${i * 68} 68Q${i * 68 - 36} -36 ${i * 68} -140z`} fill="#3f93b5" stroke={INK} strokeWidth={5} />)}<path d="M-120 98H120M-96 84L-120 98L-96 112M96 84L120 98L96 112" stroke={CORAL} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Card>
          <Card x={285} y={930} k={pop(f, c.r3 - 2, 12)} color={CORAL} text="Good for sailors"><path d="M-150 60L150 -110" stroke={INK} strokeWidth={8} strokeDasharray="18 14" strokeLinecap="round" /><Ship x={0} y={-30} s={1.5} f={f} /></Card>
          <Card x={745} y={930} k={pop(f, c.r4 - 2, 12)} color={GREEN} text="Puffed-up size"><g transform={`translate(0 -34) scale(${1 + 0.05 * Math.sin(f / 8)})`}><path d={fit(mercatorShape(G), 330, 270)} fill="#cfeaf7" stroke={INK} strokeWidth={5} /><path d={fit(trueShape(G), 90, 84)} fill="#fff" stroke={CORAL} strokeWidth={5} /></g></Card>
        </svg>
      </AbsoluteFill> : null}

      <Ending f={f} start={c.outro} like={c.like} next={c.next} shade="6,34,46" accent={SEA} icon={<svg width={400} height={420} viewBox="-150 -140 300 320"><Globe x={0} y={0} r={118} f={f} /></svg>} title="How many countries fit inside Brazil?">
        <Brazil f={f} at={c.brazil} />
      </Ending>
    </AbsoluteFill>
  );
};
/** Projection centre used by trueShape for Greenland, found from its own maths: offset (0,0) sits there. */
const shapeCentre = () => {
  const d = deg(worldCountry(G)), s = trueShape(G);
  let best = {lon: 0, lat: 0, e: Infinity};
  for (let lat = 60; lat <= 82; lat += 0.5) for (let lon = -60; lon <= -20; lon += 1) {
    const q = place([s[0].filter((_, i) => i % 9 === 0)], lon, lat)[0], r = d[0].filter((_, i) => i % 9 === 0);
    const e = q.reduce((a, v, i) => a + (v[0] - r[i][0]) ** 2 + (v[1] - r[i][1]) ** 2, 0);
    if (e < best.e) best = {lon, lat, e};
  }
  return best;
};
const FITS = ['France', 'Germany', 'Japan', 'Spain'];
const Brazil: React.FC<{f: number; at: number}> = ({f, at: q}) => {
  const {d, items} = React.useMemo(() => {
    const B = trueShape('Brazil'), b = bounds(B), k = 540 / Math.max(b.w, b.h);
    const off = pack('Brazil', FITS) ?? [];
    return {d: path(B, ([x, y]) => [(x - b.cx) * k, (y - b.cy) * k]), items: off.map(([ox, oy], i) => path(trueShape(FITS[i]), ([x, y]) => [(x + ox - b.cx) * k, (y + oy - b.cy) * k]))};
  }, []);
  return <svg width={890} height={580} viewBox="-445 -290 890 580"><path d={d} fill="#3fae7a" stroke="#fff" strokeWidth={6} />{items.map((s, i) => <path key={i} d={s} fill={[SUN, CORAL, ICE, SEA][i]} stroke={INK} strokeWidth={3} opacity={ramp(f, q - 10 + i * 7, 8)} />)}<text x={300} y={-110} fontFamily={FONT} fontWeight={900} fontSize={200} fill={SUN} opacity={ramp(f, q + 14, 10)}>?</text></svg>;
};
