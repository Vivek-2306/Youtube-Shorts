// Building blocks for "story" videos: one continuous drawn world explained by the voice.
// Everything is a pure function of the frame. Positions are in world units (see world.tsx).
import React from 'react';
import {Easing, continueRender, delayRender, interpolate, staticFile} from 'remotion';
import {FONT, WEIGHT, withAlpha} from '../theme';
import {phraseIndex} from '../visual/timeline';
import type {Scene, Sfx} from '../types';

export const HAND = 'PatrickHand, "Comic Sans MS", cursive';
if (typeof document !== 'undefined') {
  const wait = delayRender('handwriting font');
  const f = new FontFace('PatrickHand', `url(${staticFile('fonts/PatrickHand.ttf')})`);
  f.load().then(() => document.fonts.add(f)).catch(() => undefined).finally(() => continueRender(wait));
}

export const INK = '#241b3a';
export const MINT = '#5eead4';
export const CORAL = '#ff7a70';
export const SUN = '#ffd08a';
export const GREEN = '#4ade80';
export const PAPER = '#fbf6ea';

export type Pt = {x: number; y: number};
export type StoryProps = {frame: number; fps: number; scenes: Scene[]; starts: number[]; total: number};
export type StorySound = {frame: number; name: keyof Sfx; volume: number};

// ---- time -----------------------------------------------------------------------------------------------
/** Eased 0 -> 1 from frame `at`, over `d` frames. */
export const ramp = (f: number, at: number, d = 14, ease = Easing.out(Easing.cubic)) =>
  interpolate(f, [at, at + Math.max(1, d)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});
/** Like ramp, with a little overshoot. */
export const pop = (f: number, at: number, d = 14) => ramp(f, at, d, Easing.out(Easing.back(1.9)));
/** 1 while a <= f < b, with soft edges. */
export const during = (f: number, a: number, b: number, d = 10) => ramp(f, a, d) * (1 - ramp(f, b, d));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** cue(scene, phrase) = global frame at which `phrase` is spoken. A missing phrase is reported, so tests can catch it. */
export const makeCue = (scenes: Scene[], starts: number[], fps: number, missing?: string[]) => (i: number, phrase?: string, offset = 0) => {
  const s = scenes[i];
  if (!s) return 1e9;
  if (!phrase) return starts[i] + offset;
  const k = phraseIndex(phrase, s.words);
  if (k < 0) missing?.push(`${i}: ${phrase}`);
  return starts[i] + s.audioOffsetFrames + Math.round((k < 0 ? 0 : s.words[k].start) * fps) - 3 + offset;
};

/** Position that moves between keyframes. `arc` lifts the path so things fly instead of slide. */
export type Key = Pt & {at: number; d?: number; arc?: number};
export const travel = (f: number, keys: Key[]): Pt & {moving: number} => {
  let p: Pt = keys[0];
  let moving = 0;
  for (const k of keys.slice(1)) {
    if (f < k.at) break;
    const t = ramp(f, k.at, k.d ?? 24, Easing.inOut(Easing.cubic));
    moving = t < 1 ? Math.sin(t * Math.PI) : 0;
    p = {x: mix(p.x, k.x, t), y: mix(p.y, k.y, t) - Math.sin(t * Math.PI) * (k.arc ?? 0)};
  }
  return {...p, moving};
};

// ---- people ---------------------------------------------------------------------------------------------
export type Mood = 'calm' | 'happy' | 'worried' | 'surprised';
export type Look = {skin: string; hair: string; top: string; legs: string; style: 'bun' | 'curly' | 'short' | 'bob'; glasses?: boolean; beard?: string; coat?: boolean; hat?: 'chef' | 'beret'};
export const ASHA: Look = {skin: '#c98a62', hair: '#2b1a2e', top: '#f2a93b', legs: '#3b3a6b', style: 'bun'};
export const RAVI: Look = {skin: '#a86f4b', hair: '#1c1420', top: '#3fa796', legs: '#2f2c4f', style: 'curly'};

/** Standing person, feet at (0,0), about 440 tall. `hand` = where the right hand is, relative to the feet. */
export const Person: React.FC<{look: Look; f: number; mood?: Mood; hand: Pt; other?: Pt; gaze?: number; flip?: boolean}> = ({look, f, mood = 'calm', hand, other = {x: -62, y: -128}, gaze = 0, flip}) => {
  const breathe = Math.sin(f / 22) * 2.5;
  const c = f % 96;
  const blink = c < 5 ? Math.abs(c - 2.5) / 2.5 : 1;
  const arm = (sx: number, h: Pt, bend: number) => `M${sx} ${-268 + breathe}Q${mix(sx, h.x, 0.5) + bend} ${mix(-268, h.y, 0.5) + 44} ${h.x} ${h.y}`;
  const mouth = {calm: 'M-13 24q13 8 26 0', happy: 'M-19 18q19 26 38 0z', worried: 'M-14 31q14 -13 28 0', surprised: 'M-8 26a8 10 0 1 0 16 0a8 10 0 1 0 -16 0z'}[mood];
  const brow = {calm: 0, happy: -4, worried: 9, surprised: -10}[mood];
  return (
    <g transform={flip ? 'scale(-1 1)' : undefined}>
      <ellipse cx={0} cy={2} rx={92} ry={11} fill={INK} opacity={0.35} />
      <path d="M-26 -130L-32 -8M26 -130L32 -8" stroke={look.legs} strokeWidth={44} strokeLinecap="round" />
      <path d="M-58 -2h38M22 -2h38" stroke="#efe6f5" strokeWidth={18} strokeLinecap="round" />
      <path d={arm(-58, other, -30)} stroke={look.top} strokeWidth={34} strokeLinecap="round" fill="none" style={{filter: 'brightness(.82)'}} />
      <circle cx={other.x} cy={other.y + 14} r={16} fill={look.skin} />
      <path d={`M-70 ${-232 + breathe}q4 -62 70 -62t70 62l-8 122q-62 22 -124 0z`} fill={look.top} />
      {look.coat ? <g><path d={`M-22 ${-294 + breathe}L0 ${-196}L22 ${-294 + breathe}z`} fill="#7aa7c7" /><path d={`M0 ${-196}V-112M-46 -172h26M20 -172h26`} stroke={INK} strokeOpacity={0.25} strokeWidth={5} strokeLinecap="round" /></g> : null}
      <path d={`M0 ${-330 + breathe}v44`} stroke={look.skin} strokeWidth={36} strokeLinecap="round" style={{filter: 'brightness(.88)'}} />
      <path d={`M-26 ${-292 + breathe}q26 24 52 0`} stroke={withAlpha('#ffffff', 0.45)} strokeWidth={7} strokeLinecap="round" fill="none" />
      <g transform={`translate(0 ${-374 + breathe}) rotate(${gaze * 5 + Math.sin(f / 37) * 1.5})`}>
        {look.style === 'bun' ? (
          <>
            <circle cx={-20} cy={-78} r={32} fill={look.hair} />
            <path d="M-66 10q-8 -80 66 -80t66 80l-6 44q-60 24 -120 0z" fill={look.hair} />
          </>
        ) : null}
        {look.style === 'bob' ? <path d="M-70 6q-6 -82 70 -82t70 82q6 52 -8 66q-62 14 -124 0q-14 -14 -8 -66z" fill={look.hair} /> : null}
        <ellipse rx={55} ry={62} fill={look.skin} />
        {look.beard ? <path d="M-55 2q2 74 55 82q53 -8 55 -82q-10 24 -24 22q-31 -12 -62 0q-14 2 -24 -22z" fill={look.beard} /> : null}
        <circle cx={-55} cy={6} r={11} fill={look.skin} />
        <circle cx={55} cy={6} r={11} fill={look.skin} />
        {look.style === 'short' ? (
          <path d="M-60 2q-8 -70 60 -70t60 70q-8 -4 -10 -26q-20 -18 -54 -16q-36 0 -46 14q-2 24 -10 28z" fill={look.hair} />
        ) : look.style !== 'curly' ? (
          <path d="M-58 -8q6 -62 60 -58t54 54q-34 -8 -52 -34q-22 34 -62 38z" fill={look.hair} />
        ) : (
          <g fill={look.hair}>
            {[[-46, -36, 23], [-26, -58, 26], [4, -66, 27], [33, -54, 25], [50, -30, 20], [10, -48, 26], [-54, -14, 12], [56, -10, 11]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}
          </g>
        )}
        <g transform={`translate(${gaze * 8} 0)`}>
          {[-21, 21].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy={0} rx={6.5} ry={(mood === 'surprised' ? 10 : 8) * blink + 0.8} fill={INK} />
              <path d={`M${x - 12} ${-20 + (x < 0 || mood === 'surprised' ? brow : brow * 0.2)}L${x + 12} ${-20 + (x > 0 || mood === 'surprised' ? brow : brow * 0.2)}`} transform={mood === 'worried' ? `rotate(${x < 0 ? -14 : 14} ${x} -18)` : undefined} stroke={look.hair} strokeWidth={6} strokeLinecap="round" />
            </g>
          ))}
          {look.glasses ? <g fill="rgba(255,255,255,.18)" stroke={INK} strokeWidth={4.5}><circle cx={-21} r={17} /><circle cx={21} r={17} /><path d="M-4 0h8" /></g> : null}
          <path d="M0 6q6 9 -2 11" stroke={INK} strokeOpacity={0.35} strokeWidth={4} strokeLinecap="round" fill="none" />
          <path d={mouth} stroke={INK} strokeWidth={5} strokeLinecap="round" fill={mood === 'happy' ? '#fff' : mood === 'surprised' ? INK : 'none'} />
          <circle cx={-34} cy={20} r={9} fill={CORAL} opacity={0.3} />
          <circle cx={34} cy={20} r={9} fill={CORAL} opacity={0.3} />
        </g>
        {look.hat === 'chef' ? <g fill="#fff"><path d="M-46 -44h92v-34h-92z" /><circle cx={-34} cy={-92} r={28} /><circle cy={-104} r={34} /><circle cx={34} cy={-92} r={28} /></g> : null}
        {look.hat === 'beret' ? <path d="M-70 -34q-6 -52 66 -56q78 0 76 44q-2 20 -20 18q-60 -16 -122 -6z" fill="#3b2f4a" /> : null}
      </g>
      <path d={arm(58, hand, 34)} stroke={look.top} strokeWidth={34} strokeLinecap="round" fill="none" />
      <circle cx={hand.x} cy={hand.y} r={17} fill={look.skin} />
    </g>
  );
};

// ---- objects --------------------------------------------------------------------------------------------
/** Locked letter. `lock` 0..1 closes the padlock. */
export const Letter: React.FC<Pt & {s?: number; id?: string; lock?: number; o?: number; ghost?: boolean; tilt?: number; color?: string}> = ({x, y, s = 1, id, lock = 1, o = 1, ghost, tilt = 0, color = MINT}) =>
  o <= 0 ? null : (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${s})`} opacity={o}>
      <rect x={-46} y={-31} width={92} height={62} rx={9} fill={ghost ? withAlpha(color, 0.16) : color} stroke={ghost ? color : '#ffffff'} strokeWidth={4} strokeDasharray={ghost ? '9 7' : undefined} />
      <path d="M-42 -26L0 6L42 -26" fill="none" stroke={ghost ? color : INK} strokeOpacity={ghost ? 1 : 0.55} strokeWidth={4.5} strokeLinejoin="round" />
      {lock > 0 && !ghost ? (
        <g transform={`translate(0 6) scale(${lock})`}>
          <path d="M-9 -4v-8a9 9 0 0 1 18 0v8" fill="none" stroke={INK} strokeWidth={5} />
          <rect x={-15} y={-5} width={30} height={24} rx={5} fill={INK} />
          <circle cy={6} r={4} fill={color} />
        </g>
      ) : null}
      {id ? (
        <g transform="translate(40 -31)">
          <rect x={-22} y={-15} width={44} height={30} rx={15} fill={INK} stroke={color} strokeWidth={3} />
          <text y={7} textAnchor="middle" fontFamily={FONT} fontWeight={WEIGHT.heavy} fontSize={20} fill="#fff">{id}</text>
        </g>
      ) : null}
    </g>
  );

/** The server as a postmaster: a rack with a face. Feet at (0,0), 380 tall. */
export const Postmaster: React.FC<{f: number; hand: Pt; eyes?: 'open' | 'shrug' | 'happy'}> = ({f, hand, eyes = 'open'}) => {
  const c = f % 110;
  const blink = c < 5 ? Math.abs(c - 2.5) / 2.5 : 1;
  const b = Math.sin(f / 18) * 3;
  return (
    <g transform={`translate(0 ${b})`}>
      <ellipse cx={0} cy={2 - b} rx={96} ry={11} fill={INK} opacity={0.4} />
      <path d={`M-74 -190Q-124 -150 ${eyes === 'shrug' ? '-120 -230' : '-104 -96'}`} stroke="#8d86c9" strokeWidth={22} strokeLinecap="round" fill="none" />
      <rect x={-80} y={-330} width={160} height={322} rx={26} fill="#4b4590" stroke="#8d86c9" strokeWidth={7} />
      <rect x={-60} y={-306} width={120} height={92} rx={18} fill={INK} />
      {[-26, 26].map((x) => eyes === 'happy'
        ? <path key={x} d={`M${x - 13} -258q13 -17 26 0`} stroke={MINT} strokeWidth={8} strokeLinecap="round" fill="none" />
        : <ellipse key={x} cx={x} cy={-262} rx={9} ry={14 * blink + 1} fill={MINT} />)}
      <path d={eyes === 'shrug' ? 'M-12 -233h24' : 'M-14 -238q14 11 28 0'} stroke={MINT} strokeWidth={5} strokeLinecap="round" fill="none" />
      {[0, 1, 2].map((k) => (
        <g key={k} transform={`translate(0 ${-184 + k * 54})`}>
          <rect x={-60} width={120} height={40} rx={9} fill="#37326f" />
          <circle cx={-42} cy={20} r={6} fill={Math.floor(f / 6 + k * 2) % 3 ? GREEN : '#2a6b4a'} />
          <circle cx={-24} cy={20} r={6} fill={Math.floor(f / 9 + k) % 2 ? SUN : '#7a6540'} />
          <path d="M0 20h44" stroke="#6d66b3" strokeWidth={8} strokeLinecap="round" />
        </g>
      ))}
      {/* cap */}
      <path d="M-66 -330q0 -58 66 -58t66 58z" fill={CORAL} />
      <path d="M-78 -330h156" stroke="#d95a52" strokeWidth={14} strokeLinecap="round" />
      <rect x={-20} y={-368} width={40} height={26} rx={6} fill="#fff" />
      <path d="M-16 -364l16 11l16 -11" stroke={INK} strokeWidth={3.5} fill="none" />
      <path d={`M74 -190Q${mix(74, hand.x, 0.5) + 14} ${mix(-190, hand.y, 0.5) + 46} ${hand.x} ${hand.y}`} stroke="#8d86c9" strokeWidth={22} strokeLinecap="round" fill="none" />
      <circle cx={hand.x} cy={hand.y} r={17} fill="#c9c4f0" />
    </g>
  );
};

/** WhatsApp-like ticks without copying any artwork: 0 = clock, 1 = one tick, 2 = two ticks. */
export const Ticks: React.FC<{n: 0 | 1 | 2; size: number; color?: string}> = ({n, size, color = '#5f7a74'}) => (
  <svg width={size * 1.5} height={size} viewBox="0 0 36 24" fill="none" stroke={color} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" style={{display: 'block'}}>
    {n === 0 ? <><circle cx={20} cy={12} r={8} /><path d="M20 7.500v5l3 2" /></> : null}
    {n >= 1 ? <path d="M9 13l5 5L25 6" /> : null}
    {n >= 2 ? <path d="M19 18L31 6" /> : null}
  </svg>
);

export const Bubble: React.FC<{text: string; ticks?: 0 | 1 | 2; mine?: boolean; size: number; time?: string; style?: React.CSSProperties; tickScale?: number}> = ({text, ticks, mine = true, size, time = '7:12', style, tickScale = 1}) => (
  <div style={{alignSelf: mine ? 'flex-end' : 'flex-start', background: mine ? '#c8f7dc' : '#ffffff', color: '#17332b', fontFamily: FONT, fontWeight: WEIGHT.semibold, fontSize: size, lineHeight: 1.2, padding: `${size * 0.42}px ${size * 0.6}px`, borderRadius: size * 0.6, borderBottomRightRadius: mine ? size * 0.12 : undefined, borderBottomLeftRadius: mine ? undefined : size * 0.12, display: 'flex', alignItems: 'flex-end', gap: size * 0.45, boxShadow: '0 6px 18px rgba(20,10,40,.22)', ...style}}>
    <span>{text}</span>
    <span style={{display: 'flex', alignItems: 'center', gap: size * 0.12, fontSize: size * 0.56, color: '#5f7a74'}}>
      {time}
      {ticks !== undefined ? <span style={{display: 'inline-block', transform: `scale(${tickScale})`}}><Ticks n={ticks} size={size * 0.72} /></span> : null}
    </span>
  </div>
);

/** Big phone, screen content as children. on = 0..1 screen brightness. */
export const BigPhone: React.FC<{w: number; on: number; name: string; status?: string; children?: React.ReactNode; dead?: number}> = ({w, on, name, status, children, dead = 0}) => (
  <div style={{position: 'relative', width: w, height: w * 1.92, borderRadius: w * 0.15, background: '#15101f', padding: w * 0.032, boxSizing: 'border-box', boxShadow: `0 ${w * 0.07}px ${w * 0.18}px rgba(10,5,25,.55), inset 0 0 0 ${w * 0.008}px #5b5380`}}>
    <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: w * 0.12, overflow: 'hidden', background: '#08060d'}}>
      <div style={{position: 'absolute', inset: 0, opacity: on, background: 'linear-gradient(180deg,#e9f3ec,#d5e8dd)', display: 'flex', flexDirection: 'column'}}>
        <div style={{background: '#1f6f5c', color: '#fff', padding: `${w * 0.13}px ${w * 0.06}px ${w * 0.05}px`, display: 'flex', alignItems: 'center', gap: w * 0.04, fontFamily: FONT}}>
          <div style={{width: w * 0.15, height: w * 0.15, borderRadius: 99, background: SUN, color: INK, fontWeight: 900, fontSize: w * 0.085, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{name[0]}</div>
          <div>
            <div style={{fontWeight: 800, fontSize: w * 0.085}}>{name}</div>
            {status ? <div style={{fontSize: w * 0.055, opacity: 0.85}}>{status}</div> : null}
          </div>
        </div>
        <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: w * 0.035, padding: w * 0.05, paddingBottom: w * 0.14}}>{children}</div>
      </div>
      {dead > 0 ? (
        <div style={{position: 'absolute', inset: 0, opacity: dead, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: w * 0.06}}>
          <svg width={w * 0.42} viewBox="0 0 100 54"><rect x={3} y={3} width={84} height={48} rx={10} fill="none" stroke="#6b6385" strokeWidth={5} /><rect x={90} y={17} width={8} height={20} rx={3} fill="#6b6385" /><rect x={11} y={11} width={10} height={32} rx={3} fill={CORAL} /></svg>
          <div style={{fontFamily: FONT, fontWeight: 800, fontSize: w * 0.085, color: '#8f87ab'}}>OFF</div>
        </div>
      ) : null}
      <div style={{position: 'absolute', top: w * 0.035, left: '34%', width: '32%', height: w * 0.055, borderRadius: 99, background: '#000'}} />
    </div>
  </div>
);

export const Stamp: React.FC<{text: string; color: string; k: number; size: number; style?: React.CSSProperties}> = ({text, color, k, size, style}) =>
  k <= 0 ? null : (
    <div style={{fontFamily: FONT, fontWeight: 900, fontSize: size, letterSpacing: size * 0.05, color, border: `${size * 0.12}px solid ${color}`, borderRadius: size * 0.24, padding: `${size * 0.14}px ${size * 0.42}px`, whiteSpace: 'nowrap', background: withAlpha('#ffffff', 0.82), opacity: Math.min(1, k * 2), transform: `rotate(-7deg) scale(${1 + (1 - k) * 1.6})`, ...style}}>{text}</div>
  );

export const Pill: React.FC<{k: number; children: React.ReactNode; color?: string; size: number; style?: React.CSSProperties}> = ({k, children, color = MINT, size, style}) =>
  k <= 0 ? null : (
    <div style={{display: 'inline-flex', alignItems: 'center', gap: size * 0.4, fontFamily: FONT, fontWeight: 800, fontSize: size, color: '#fff', background: 'rgba(28,18,48,.93)', border: `${size * 0.09}px solid ${color}`, borderRadius: 999, padding: `${size * 0.36}px ${size * 0.8}px`, whiteSpace: 'nowrap', opacity: Math.min(1, k * 1.5), transform: `scale(${0.7 + 0.3 * k})`, boxShadow: '0 10px 30px rgba(10,5,25,.4)', ...style}}>{children}</div>
  );
