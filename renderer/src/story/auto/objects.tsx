// Objects of the automatic stories: ten drawn ones, everything else is a (vector) emoji.
import React from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';
import {CORAL, GREEN, INK, MINT, SUN} from '../kit';

const EMOJI = 'StoryEmoji';
if (typeof document !== 'undefined') {
  const wait = delayRender('emoji font');
  const f = new FontFace(EMOJI, `url(${staticFile('fonts/NotoEmojiColor.ttf')})`);
  f.load().then(() => document.fonts.add(f)).catch(() => undefined).finally(() => continueRender(wait));
}

// each drawing fills a 100 x 100 box around (0, 0)
const DRAW: Record<string, (f: number) => React.ReactNode> = {
  server: (f) => <g><rect x={-36} y={-50} width={72} height={100} rx={9} fill="#4b4590" stroke="#8d86c9" strokeWidth={4} />{[0, 1, 2].map((k) => <g key={k} transform={`translate(0 ${-39 + k * 28})`}><rect x={-27} width={54} height={21} rx={4} fill="#2d2860" /><circle cx={-18} cy={10.500} r={3.500} fill={Math.floor(f / 6 + k * 2) % 3 ? GREEN : '#2a6b4a'} /><circle cx={-7} cy={10.500} r={3.500} fill={Math.floor(f / 9 + k) % 2 ? SUN : '#7a6540'} /><path d="M4 10.500h17" stroke="#8d86c9" strokeWidth={4} strokeLinecap="round" /></g>)}</g>,
  database: () => <g stroke={INK} strokeWidth={4}>{[24, -4, -32].map((y, k) => <g key={k}><path d={`M-38 ${y}v20a38 13 0 0 0 76 0v-20z`} fill={['#3f8fc4', '#4fa3d8', '#63b7ea'][k]} /><ellipse cy={y} rx={38} ry={13} fill="#a8dcf7" /></g>)}</g>,
  browser: () => <g><rect x={-50} y={-38} width={100} height={76} rx={8} fill="#fff" stroke={INK} strokeWidth={4} /><path d="M-48 -20V-30a6 6 0 0 1 6 -6h84a6 6 0 0 1 6 6v10z" fill="#6c5bb0" /><circle cx={-39} cy={-28} r={3} fill={CORAL} /><circle cx={-29} cy={-28} r={3} fill={SUN} /><circle cx={-19} cy={-28} r={3} fill={GREEN} /><rect x={-38} y={-10} width={34} height={36} rx={4} fill="#bfe0ec" /><path d="M6 -6h32M6 7h32M6 20h20" stroke="#b9b2cc" strokeWidth={6} strokeLinecap="round" /></g>,
  code: () => <g><rect x={-50} y={-38} width={100} height={76} rx={8} fill="#17122b" stroke="#6c5bb0" strokeWidth={4} /><g strokeWidth={6} strokeLinecap="round"><path d="M-36 -20h24" stroke={CORAL} /><path d="M-2 -20h30" stroke="#8fa3ff" /><path d="M-24 -5h34" stroke={MINT} /><path d="M-24 10h18M4 10h26" stroke={SUN} /><path d="M-36 25h16" stroke={CORAL} /></g></g>,
  chip: (f) => <g><path d={[-24, -8, 8, 24].map((v) => `M${v} -48V48M-48 ${v}H48`).join('')} stroke="#c9a24a" strokeWidth={6} /><rect x={-34} y={-34} width={68} height={68} rx={7} fill="#241b3a" stroke="#6c5bb0" strokeWidth={4} /><rect x={-16} y={-16} width={32} height={32} rx={5} fill={MINT} opacity={0.55 + 0.45 * Math.sin(f / 8)} /></g>,
  queue: (f) => <g>{[0, 1, 2, 3].map((k) => <rect key={k} x={-49 + k * 25 + 2 * Math.sin(f / 9)} y={-14} width={21} height={28} rx={4} fill={k === 3 ? MINT : '#8d86c9'} stroke={INK} strokeWidth={3} />)}<path d="M-50 -24H50M-50 24H50" stroke={INK} strokeWidth={5} strokeLinecap="round" /></g>,
  note: () => <g><path d="M-42 -42H42V34Q0 46 -42 34z" fill="#ffe45c" /><path d="M-42 -42H42V-30H-42z" fill="#000" opacity={0.07} /><path d="M-26 -14h50M-26 2h40M-26 18h46" stroke={INK} strokeOpacity={0.55} strokeWidth={5} strokeLinecap="round" /></g>,
  letter: () => <g><rect x={-46} y={-31} width={92} height={62} rx={8} fill={MINT} stroke="#fff" strokeWidth={4} /><path d="M-42 -26L0 8L42 -26" fill="none" stroke={INK} strokeOpacity={0.6} strokeWidth={5} strokeLinejoin="round" /></g>,
  box: () => <g><path d="M-42 -24L0 -42L42 -24V26L0 46L-42 26z" fill="#c98f55" stroke="#7a4f2a" strokeWidth={4} strokeLinejoin="round" /><path d="M-42 -24L0 -6L42 -24M0 -6V46" fill="none" stroke="#7a4f2a" strokeWidth={4} /><path d="M-21 -33L21 -15V0" fill="none" stroke="#f3d9a8" strokeWidth={9} /></g>,
  paper: () => <g><path d="M-34 -46H16L34 -28V46H-34z" fill="#fff" stroke={INK} strokeWidth={4} strokeLinejoin="round" /><path d="M16 -46V-28H34" fill="#d9d3e8" stroke={INK} strokeWidth={4} strokeLinejoin="round" /><path d="M-20 -14h38M-20 2h38M-20 18h26" stroke="#8d86c9" strokeWidth={6} strokeLinecap="round" /></g>,
};

/** Object centred on (x, y), `size` wide. */
export const Obj: React.FC<{name: string; x: number; y: number; size: number; f: number; k?: number; r?: number; o?: number}> = ({name, x, y, size, f, k = 1, r = 0, o = 1}) => {
  if (!name || k <= 0 || o <= 0) return null;
  const F = size / 1.2;
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${k})`} opacity={o}>
      {DRAW[name] ? <g transform={`scale(${size / 100})`}>{DRAW[name](f)}</g> : <text y={F * 0.345} textAnchor="middle" fontSize={F} fontFamily={`${EMOJI}, "Noto Color Emoji", "Apple Color Emoji"`}>{name}</text>}
    </g>
  );
};
/** The same object inside HTML layouts. */
export const ObjBox: React.FC<{name: string; size: number; f: number; k?: number; style?: React.CSSProperties}> = ({name, size, f, k = 1, style}) =>
  name ? <svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} style={{overflow: 'visible', display: 'block', flexShrink: 0, ...style}}><Obj name={name} x={0} y={0} size={size * 0.94} f={f} k={k} /></svg> : null;
