// The evening world all "message" stories play in: two homes in the valley and a post office (the server) on the hill.
import React from 'react';
import {FONT} from '../theme';
import {hash01} from '../motion';
import {CORAL, GREEN, INK, MINT, SUN, Pt, mix} from './kit';

export const A = {x: 90, y: 1900}; // Asha's room, 800 x 640
export const R = {x: 1010, y: 1900}; // Ravi's room
export const P = {x: 450, y: 700}; // post office, 1000 x 760
export const SPOT = {
  ashaPhone: {x: A.x + 545, y: A.y + 330},
  raviPhone: {x: R.x + 585, y: R.y + 392},
  counter: {x: P.x + 262, y: P.y + 520},
  door: {x: P.x + 500, y: P.y + 40},
};
/** Centre of slot k (0-3) in shelf row r (0 = Ravi). */
export const slot = (r: number, k: number): Pt => ({x: P.x + 568 + k * 112, y: P.y + 262 + r * 142});

export const Tree: React.FC<Pt & {s: number; c: string}> = ({x, y, s, c}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-7} y={-40} width={14} height={44} fill="#3a2745" />
    <path d="M0 -190L52 -90H28L64 -30H-64L-28 -90H-52z" fill={c} />
  </g>
);

/** Sky, moon and hills. `cam` shifts far layers less than near ones. */
export const Sky: React.FC<{f: number; cx: number; cy: number}> = ({f, cx, cy}) => {
  const dx = (cx - 950) * 0.45;
  const dy = (cy - 1650) * 0.45;
  return (
    <g>
      <rect x={-3000} y={-3500} width={8000} height={9000} fill="url(#sky)" />
      <g transform={`translate(${dx * 1.6} ${dy * 1.6})`}>
        {Array.from({length: 90}, (_, i) => (
          <circle key={i} cx={hash01(i) * 3400 - 750} cy={hash01(i + 200) * 2300 - 1000} r={2 + hash01(i + 400) * 3.5} fill="#fff" opacity={0.25 + 0.5 * Math.abs(Math.sin(f / 40 + i))} />
        ))}
        <circle cx={1500} cy={330} r={150} fill="#ffe9c9" opacity={0.13} />
        <circle cx={1500} cy={330} r={92} fill="#ffe9c9" />
        <circle cx={1470} cy={305} r={16} fill="#f0cfa4" />
        <circle cx={1525} cy={355} r={24} fill="#f0cfa4" />
      </g>
      <g transform={`translate(${dx} ${dy})`}>
        <path d="M-2500 1650Q-1200 1050 -300 1500T900 1300T2100 1450T4500 1300V5500H-2500z" fill="#6b4a86" />
        {[0, 1, 2].map((i) => {
          const x = ((f * 0.5 + i * 1300) % 4200) - 1200;
          return <g key={i} transform={`translate(${x} ${620 + i * 210})`} fill="#fff" opacity={0.13}><ellipse rx={170} ry={36} /><ellipse cx={-50} cy={-26} rx={80} ry={40} /><ellipse cx={46} cy={-34} rx={64} ry={44} /></g>;
        })}
      </g>
      <g transform={`translate(${dx * 0.4} ${dy * 0.4})`}>
        <path d="M-2500 2150Q-900 1500 200 1900T1900 1750T4500 1900V5500H-2500z" fill="#523a70" />
      </g>
      {/* the hill the post office stands on, and the valley */}
      <path d="M-2500 2560C-400 2560 200 1460 420 1455H1480C1700 1460 2300 2560 4500 2560V5500H-2500z" fill="#3d3160" />
      <path d="M-2500 2530H4500V5500H-2500z" fill="#2f2650" />
      <path d="M700 1460C660 1800 940 1720 940 2000S900 2400 950 2560" fill="none" stroke="#5d4c86" strokeWidth={42} strokeLinecap="round" />
      {[[250, 1800, 1], [60, 2010, 1.1], [1660, 1770, 1.1], [1850, 1990, 1], [360, 1560, 0.8], [1555, 1550, 0.85], [-60, 2540, 1.5], [1960, 2540, 1.5]].map(([x, y, s], i) => <Tree key={i} x={x} y={y} s={s} c={i % 2 ? '#2a5a5e' : '#24504f'} />)}
      {Array.from({length: 26}, (_, i) => <ellipse key={i} cx={hash01(i + 9) * 3600 - 850} cy={2640 + hash01(i + 50) * 900} rx={50 + hash01(i) * 70} ry={9} fill="#3d3266" />)}
    </g>
  );
};

/** Camera of the current shot. Name signs hide while they would sit under the header or behind the captions. */
export const Focus = React.createContext<{y: number; z: number} | null>(null);
export const Sign: React.FC<{y: number; name: string}> = ({y, name}) => {
  const cam = React.useContext(Focus);
  const sy = cam ? 770 + (y - 78 - cam.y) * cam.z : 600;
  const w = Math.max(224, name.length * 21 + 70);
  const o = Math.max(0, Math.min(1, (sy - 225) / 30, (1130 - sy) / 60));
  return o <= 0 ? null : (
    <g transform="translate(400 -78)" opacity={o}>
      <rect x={-w / 2} y={-34} width={w} height={68} rx={34} fill={INK} />
      <text y={14} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={40} fill="#fff">{name}</text>
    </g>
  );
};
export const House: React.FC<Pt & {wall: string; roof: string; floor: string; children: React.ReactNode; name: string}> = ({x, y, wall, roof, floor, children, name}) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M560 -150h84v120h-84z" fill="#7a3f55" />
    <path d="M-46 8L400 -215L846 8z" fill={roof} />
    <path d="M-46 8H846" stroke="#ffffff" strokeOpacity={0.16} strokeWidth={10} />
    <rect width={800} height={640} fill={wall} />
    <rect y={600} width={800} height={40} fill={floor} />
    {children}
    <rect x={-9} y={0} width={818} height={646} fill="none" stroke="#2a1d42" strokeWidth={18} />
    <Sign y={y} name={name} />
  </g>
);

export const Window: React.FC<Pt & {day?: boolean}> = ({x, y, day}) => (
  <g transform={`translate(${x} ${y})`}>
    <rect width={170} height={180} rx={8} fill={day ? '#a9dcf0' : '#4a3a7c'} />
    <circle cx={122} cy={50} r={20} fill={day ? '#fff3c4' : '#ffe9c9'} />
    <path d="M0 150Q60 100 170 140V180H0z" fill={day ? '#7fb98a' : '#33295a'} />
    <path d="M85 0V180M0 90H170" stroke="#f7ead8" strokeWidth={9} />
    <rect width={170} height={180} rx={8} fill="none" stroke="#f7ead8" strokeWidth={13} />
  </g>
);

export const AshaRoom: React.FC<{f: number; children: React.ReactNode}> = ({f, children}) => (
  <House x={A.x} y={A.y} wall="#e8927c" roof="#a8475d" floor="#8a4a4f" name="Asha">
    <circle cx={655} cy={215} r={330} fill="url(#lamp)" />
    <Window x={64} y={96} />
    <rect x={300} y={88} width={104} height={82} rx={5} fill="#fff3df" /><path d="M306 164l30 -40l22 24l16 -16l24 32z" fill="#5ba08f" /><circle cx={380} cy={110} r={9} fill={SUN} />
    {/* sofa */}
    <g transform="translate(60 400)">
      <rect x={0} y={0} width={300} height={150} rx={36} fill="#5a4a94" />
      <rect x={-26} y={62} width={352} height={112} rx={34} fill="#6c5bb0" />
      <path d="M150 78v80" stroke="#5a4a94" strokeWidth={6} />
      <rect x={26} y={22} width={86} height={74} rx={18} fill={SUN} transform="rotate(-8 70 60)" />
      <path d="M8 174v24M292 174v24" stroke="#3a2745" strokeWidth={14} strokeLinecap="round" />
    </g>
    {/* lamp + plant */}
    <path d="M700 596V260" stroke="#5b3040" strokeWidth={10} />
    <path d="M652 270l22 -92h52l22 92z" fill="#ffe2ad" />
    <path d="M668 598h64" stroke="#5b3040" strokeWidth={12} strokeLinecap="round" />
    <ellipse cx={440} cy={612} rx={210} ry={16} fill="#f3c9a5" opacity={0.5} />
    {/* cat on the sofa: breathes, tail swings */}
    <g transform="translate(262 470)" fill="#2f2440">
      <path d={`M36 -6q${40 + Math.sin(f / 14) * 9} -8 ${30 + Math.sin(f / 14) * 10} -44`} fill="none" stroke="#2f2440" strokeWidth={11} strokeLinecap="round" />
      <ellipse rx={46} ry={25 + Math.sin(f / 20) * 1.5} />
      <circle cx={-42} cy={-14} r={20} />
      <path d="M-59 -24l1 -21l16 12zM-41 -32l15 -12l3 21z" />
      <path d="M-52 -13q4 4 8 0M-40 -13q4 4 8 0" stroke="#fff" strokeWidth={2.500} fill="none" />
    </g>
    {children}
  </House>
);

/** power 0 = dead phone, dark room; 1 = plugged in, lights on. */
export const RaviRoom: React.FC<{f: number; power: number; plug: number; children: React.ReactNode; phoneGlow?: number}> = ({f, power, plug, children, phoneGlow = 0}) => {
  const px = mix(706, 604, plug);
  const py = mix(560, 456, plug);
  return (
    <House x={R.x} y={R.y} wall="#4f8f93" roof="#33596b" floor="#355a66" name="Ravi">
      <circle cx={150} cy={215} r={330} fill="url(#lamp)" opacity={power} />
      <Window x={566} y={90} />
      {/* shelf with books */}
      <rect x={256} y={196} width={250} height={13} rx={4} fill="#2c4a58" />
      {[[266, 70, CORAL], [292, 86, SUN], [320, 62, '#f7ead8'], [346, 80, '#8d86c9'], [374, 68, GREEN]].map(([x, h, c], i) => <rect key={i} x={x as number} y={196 - (h as number)} width={22} height={h as number} rx={3} fill={c as string} />)}
      <circle cx={455} cy={170} r={25} fill="#f7ead8" /><path d="M455 170v-14M455 170h10" stroke={INK} strokeWidth={4} strokeLinecap="round" />
      {/* lamp */}
      <path d="M112 596V260" stroke="#24404c" strokeWidth={10} />
      <path d="M64 270l22 -92h52l22 92z" fill={power > 0.5 ? '#ffe2ad' : '#6d8f93'} />
      <path d="M80 598h64" stroke="#24404c" strokeWidth={12} strokeLinecap="round" />
      {/* desk, stand and phone */}
      <rect x={440} y={470} width={310} height={22} rx={8} fill="#d9a066" />
      <path d="M466 492v106M724 492v106" stroke="#b07c48" strokeWidth={16} />
      <path d="M556 470l14 -30h40l14 30z" fill="#2c4a58" />
      <g transform="translate(585 392)">
        <circle r={150} fill={MINT} opacity={0.35 * phoneGlow} />
        <rect x={-40} y={-74} width={80} height={140} rx={14} fill="#17111f" stroke="#0d0913" strokeWidth={4} />
        <rect x={-32} y={-64} width={64} height={120} rx={8} fill="#dff5ea" opacity={power} />
        <rect x={-32} y={-64} width={64} height={24} rx={8} fill="#1f6f5c" opacity={power} />
        {power < 0.5 ? <g><rect x={-21} y={-15} width={36} height={22} rx={5} fill="none" stroke="#6b6385" strokeWidth={4} /><rect x={-16} y={-10} width={6} height={12} fill={CORAL} opacity={Math.floor(f / 14) % 2 ? 1 : 0.25} /><rect x={17} y={-9} width={5} height={10} fill="#6b6385" /></g> : null}
      </g>
      {/* socket + charger */}
      <rect x={700} y={330} width={52} height={62} rx={10} fill="#f7ead8" /><circle cx={717} cy={360} r={5} fill={INK} /><circle cx={736} cy={360} r={5} fill={INK} />
      <path d={`M726 362Q${mix(780, 742, plug)} ${mix(560, 480, plug)} ${px} ${py}`} fill="none" stroke="#f4f0ff" strokeWidth={8} strokeLinecap="round" />
      <rect x={px - 9} y={py - 13} width={18} height={24} rx={4} fill="#f4f0ff" />
      {children}
      <rect width={800} height={640} fill="#120c2b" opacity={0.56 * (1 - power)} />
    </House>
  );
};

/** The server. k = 0..1 rises out of the hill; row = highlight of Ravi's queue. */
export const PostOffice: React.FC<{f: number; k: number; row: number; children: React.ReactNode}> = ({f, k, row, children}) =>
  k <= 0 ? null : (
    <g transform={`translate(${P.x + 500} ${P.y + 760}) scale(${mix(0.6, 1, k)} ${k}) translate(${-P.x - 500} ${-P.y - 760})`}>
      <g transform={`translate(${P.x} ${P.y})`}>
        <circle cx={500} cy={380} r={760} fill="url(#lamp)" opacity={0.75} />
        {/* antenna */}
        <path d="M838 -120v-150" stroke="#cfc8f5" strokeWidth={10} />
        <circle cx={838} cy={-276} r={14} fill={CORAL} />
        {[0, 1].map((i) => { const t = ((f / 40 + i * 0.5) % 1); return <circle key={i} cx={838} cy={-276} r={20 + t * 90} fill="none" stroke={MINT} strokeWidth={6} opacity={(1 - t) * 0.7} />; })}
        <path d="M-54 10L90 -150H910L1054 10z" fill="#5a4a94" />
        <path d="M-54 10H1054" stroke="#fff" strokeOpacity={0.2} strokeWidth={10} />
        <rect width={1000} height={760} fill="#f0dfc6" />
        <path d="M0 640H1000V760H0z" fill="#b98a63" />
        <rect x={-9} width={1018} height={766} fill="none" stroke="#2a1d42" strokeWidth={18} />
        {/* sign */}
        <g transform="translate(500 -72)">
          <rect x={-300} y={-54} width={600} height={108} rx={54} fill={INK} stroke={MINT} strokeWidth={6} />
          <text x={-26} y={20} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={56} fill="#fff" letterSpacing={2}>THE SERVER</text>
          <circle cx={222} r={15} fill={GREEN} opacity={0.55 + 0.45 * Math.sin(f / 9)} />
        </g>
        {/* clock */}
        <g transform="translate(180 74) scale(.78)">
          <circle r={58} fill="#fff" stroke="#5a4a94" strokeWidth={10} />
          <path d="M0 0V-38" stroke={INK} strokeWidth={6} strokeLinecap="round" transform={`rotate(${f * 6})`} />
          <path d="M0 0V-26" stroke={INK} strokeWidth={8} strokeLinecap="round" transform={`rotate(${f * 0.5 + 60})`} />
          <text y={98} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={28} fill="#5a4a94">OPEN 24/7</text>
        </g>
        {/* shelf: one row per person */}
        <text x={672} y={150} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={34} fill="#5a4a94">Messages waiting for</text>
        {['Ravi', 'Meera', 'Sam'].map((n, r) => (
          <g key={n} transform={`translate(355 ${192 + r * 142})`} opacity={r ? 1 - 0.55 * row : 1}>
            <rect width={620} height={128} rx={16} fill="#8b6bb0" />
            {r === 0 ? <rect x={-7} y={-7} width={634} height={142} rx={22} fill="none" stroke={MINT} strokeWidth={9} opacity={row} /> : null}
            <text x={78} y={77} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={38} fill="#fff">{n}</text>
            {[0, 1, 2, 3].map((i) => <rect key={i} x={160 + i * 112} y={14} width={104} height={100} rx={10} fill="#4b3570" />)}
          </g>
        ))}
        {/* counter */}
        <rect x={40} y={600} width={300} height={160} rx={14} fill="#8a5b3d" />
        <rect x={22} y={584} width={336} height={28} rx={12} fill="#d9a066" />
        {children}
      </g>
    </g>
  );

export const Defs: React.FC = () => (
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.25" stopColor="#1e1740" /><stop offset="0.48" stopColor="#4a2f72" /><stop offset="0.6" stopColor="#a4577f" /><stop offset="0.68" stopColor="#ef9a7c" />
    </linearGradient>
    <radialGradient id="lamp"><stop offset="0" stopColor="#ffe7b0" stopOpacity="0.75" /><stop offset="1" stopColor="#ffe7b0" stopOpacity="0" /></radialGradient>
  </defs>
);

/** Daylight hillside with terraces: rooms stand on shelves one above the other, so a whole story fits a tall screen. */
export const LEFT = 60;
export const RIGHT = 1000;
export const level = (n: number) => n * 880;
export const roomShot = (x: number, n: number, z = 1.14) => ({x: x + 420, y: level(n) + 330, z});
export const Terraces: React.FC<{f: number; cx: number; cy: number; levels: number; sky: string[]; hills: [string, string]; ground: string; grass: string; tree: [string, string]}> = ({f, cx, cy, levels, sky, hills, ground, grass, tree}) => {
  const dx = (cx - 930) * 0.4;
  const dy = (cy - 900) * 0.4;
  return (
    <g>
      <linearGradient id="day" x1="0" y1="0" x2="0" y2="1">{sky.map((c, i) => <stop key={i} offset={0.3 + (i * 0.3) / Math.max(1, sky.length - 1)} stopColor={c} />)}</linearGradient>
      <rect x={-4000} y={-3800} width={10000} height={9000} fill="url(#day)" />
      <g transform={`translate(${dx} ${dy})`}>
        <circle cx={1560} cy={-420} r={210} fill="#fff6d8" opacity={0.25} /><circle cx={1560} cy={-420} r={125} fill="#fff6d8" />
        {[0, 1, 2, 3].map((i) => { const x = ((f * 0.6 + i * 900) % 3900) - 1000; return <g key={i} transform={`translate(${x} ${-640 + (i % 3) * 190})`} fill="#fff" opacity={0.6}><ellipse rx={170} ry={36} /><ellipse cx={-50} cy={-26} rx={80} ry={40} /><ellipse cx={46} cy={-34} rx={64} ry={44} /></g>; })}
        <path d="M-3000 500Q-900 -300 200 120T1700 -60T5000 300V5000H-3000z" fill={hills[0]} />
      </g>
      <path d="M-3000 900Q-700 40 400 260T1900 240T5000 900V6000H-3000z" fill={hills[1]} />
      {Array.from({length: levels}, (_, n) => {
        const y = level(n) + 630;
        return (
          <g key={n}>
            {[-150, 912, 1880, -420, 2130].map((x, i) => <Tree key={i} x={x + (n % 2) * 26} y={y + 14} s={0.8 + 0.25 * ((i + n) % 3)} c={tree[(i + n) % 2]} />)}
            <path d={`M-3000 ${y}H5000V${y + (n === levels - 1 ? 4000 : 420)}H-3000z`} fill={ground} />
            <path d={`M-3000 ${y}H5000V${y + 34}H-3000z`} fill={grass} />
            {Array.from({length: 22}, (_, i) => <ellipse key={i} cx={-900 + i * 175 + hash01(i + n * 40) * 90} cy={y + 90 + hash01(i * 3 + n) * 200} rx={24 + hash01(i) * 30} ry={9} fill="#000" opacity={0.09} />)}
          </g>
        );
      })}
    </g>
  );
};
