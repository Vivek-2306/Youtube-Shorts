// Direction tools shared by all stories: camera, labels, notebook page, recap and ending.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {FONT} from '../theme';
import {ThumbIcon} from '../components/Icons';
import {Focus} from './world';
import {HAND, INK, PAPER, Pill, SUN, during, mix, ramp, travel} from './kit';

// ---- camera: world point (x, y) sits at screen (515, 770), z = zoom
export type Shot = {at?: number; x: number; y: number; z: number; d?: number};
export const camera = (f: number, shots: (Shot & {at: number})[]) => {
  let s: Shot = shots[0];
  let whip = 0;
  for (const n of shots.slice(1)) {
    if (f < n.at) break;
    const t = travel(f, [{at: 0, x: 0, y: 0}, {at: n.at, d: n.d ?? 30, x: 1, y: 0}]);
    whip = t.moving;
    s = {x: mix(s.x, n.x, t.x), y: mix(s.y, n.y, t.x), z: Math.exp(mix(Math.log(s.z), Math.log(n.z), t.x))};
  }
  return {...s, z: s.z * (1 + 0.012 * Math.sin(f / 60)), whip};
};
/** Drawn world seen through the camera. Slight blur while it moves fast. */
export const World: React.FC<{cam: Shot & {whip: number}; children: React.ReactNode}> = ({cam, children}) => (
  <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, filter: cam.whip > 0.25 ? `blur(${cam.whip * 3.5}px)` : undefined}}>
    <g transform={`translate(515 770) scale(${cam.z}) translate(${-cam.x} ${-cam.y})`}><Focus.Provider value={cam}>{children}</Focus.Provider></g>
  </svg>
);
/** Soft shade behind header and captions. */
export const Shade: React.FC<{c: string}> = ({c}) => (
  <AbsoluteFill style={{background: `linear-gradient(180deg, rgba(${c},.74) 0%, rgba(${c},0) 15%, rgba(${c},0) 62%, rgba(${c},.62) 76%, rgba(${c},.86) 100%)`}} />
);

export const Sketch: React.FC<{d: string; k: number; c?: string; w?: number; dash?: boolean}> = ({d, k, c = INK, w = 7, dash}) => (
  <path d={d} pathLength={100} stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={dash ? '3 3' : '100 100'} strokeDashoffset={dash ? 0 : 100 * (1 - k)} opacity={k > 0 ? (dash ? k : 1) : 0} />
);
export const Page: React.FC<{k: number; title: string; tone?: 'paper' | 'blue'; children: React.ReactNode}> = ({k, title, tone = 'paper', children}) =>
  k <= 0 ? null : (
    <div style={{position: 'absolute', left: 50, top: 262, width: 930, height: 1040, transform: `translateY(${(1 - k) * 1500}px) rotate(${-1.4 + (1 - k) * 9}deg)`, background: tone === 'blue' ? '#1d4e79' : PAPER, borderRadius: 16, boxShadow: '0 40px 90px rgba(10,5,25,.6)', backgroundImage: `repeating-linear-gradient(180deg, transparent 0 62px, ${tone === 'blue' ? 'rgba(255,255,255,.1)' : 'rgba(90,120,190,.17)'} 62px 65px)`, overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 84, top: 0, bottom: 0, width: 4, background: 'rgba(255,122,112,.45)'}} />
      {[170, 520, 870].map((y) => <div key={y} style={{position: 'absolute', left: 26, top: y, width: 34, height: 34, borderRadius: 99, background: '#4a3560'}} />)}
      <div style={{position: 'absolute', left: 116, top: 34, width: 790, fontFamily: HAND, fontSize: 84, lineHeight: 1, color: tone === 'blue' ? '#ffffff' : '#4b3f9e'}}>{title}</div>
      {children}
    </div>
  );

export const Label: React.FC<{k: number; y: number; children: React.ReactNode}> = ({k, y, children}) =>
  k <= 0 ? null : <div style={{position: 'absolute', left: 50, width: 930, top: y, display: 'flex', justifyContent: 'center', opacity: k, transform: `translateY(${(1 - k) * 26}px) scale(${0.9 + 0.1 * k})`}}>{children}</div>;

/** Ending: a like button (pressed as the voice says "like", or soon after the ending starts), then the next question with the button still below it. */
export const Ending: React.FC<{f: number; start: number; like: number; next: number; shade: string; accent: string; icon: React.ReactNode; title: React.ReactNode; children?: React.ReactNode}> = ({f, start, like, next, shade, accent, icon, title, children}) => {
  if (f < start) return null;
  const nx = ramp(f, next + 4, 14);
  const liked = f >= like + 3;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: `rgba(${shade},${0.66 + 0.22 * nx})`, opacity: ramp(f, start, 14)}} />
      <div style={{position: 'absolute', left: 70, width: 890, top: 400, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 50, opacity: (1 - nx) * ramp(f, start + 4, 12)}}>
        <div style={{transform: `scale(${1 + 0.04 * Math.sin(f / 10)}) rotate(${Math.sin(f / 16) * 2}deg)`}}>{icon}</div>
        <div style={{height: 134}} />
      </div>
      {/* the like button stays on screen below the next story, so the reminder is seen even when nobody says "like" */}
      <div style={{position: 'absolute', left: 70, width: 890, top: 400 + 380 + 50 + 360 * nx, display: 'flex', justifyContent: 'center', opacity: ramp(f, start + 4, 12)}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 24, padding: '30px 64px', borderRadius: 999, background: liked ? accent : '#fff', color: INK, fontFamily: FONT, fontWeight: 900, fontSize: 62, boxShadow: '0 10px 30px rgba(0,0,0,.35)', transform: `scale(${(1 - 0.2 * nx) * (1 - 0.12 * during(f, like - 2, like + 3, 3))})`}}><ThumbIcon size={74} color={INK} filled={liked} />{liked ? 'Liked!' : 'Like'}</div>
      </div>
      {nx > 0 ? (
        <div style={{position: 'absolute', left: 70, width: 890, top: 290, opacity: nx, transform: `translateY(${(1 - nx) * 80}px)`, textAlign: 'center', fontFamily: FONT, color: '#fff'}}>
          <Pill k={1} size={40} color={SUN}>NEXT STORY</Pill>
          <div style={{fontWeight: 900, fontSize: 80, lineHeight: 1.08, margin: '30px 0', letterSpacing: -1, textWrap: 'balance'}}>{title}</div>
          {children}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
/** Loop ending: the closing line with its picture. No "next story" card and no like button: the last frames
 *  fade back into the hook (AutoStory), so the video replays without a seam instead of giving a reason to swipe. */
export const LoopEnd: React.FC<{f: number; start: number; until: number; shade: string; accent: string; icon: React.ReactNode; title: React.ReactNode}> = ({f, start, until, shade, accent, icon, title}) => {
  if (f < start) return null;
  const k = ramp(f, start + 4, 14);
  return (
    <AbsoluteFill style={{opacity: 1 - ramp(f, until, 12)}}>
      <AbsoluteFill style={{background: `rgba(${shade},.74)`, opacity: ramp(f, start, 14)}} />
      <div style={{position: 'absolute', left: 70, width: 890, top: 330, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 64, opacity: k, transform: `translateY(${(1 - k) * 60}px)`}}>
        <div style={{transform: `scale(${1 + 0.04 * Math.sin(f / 10)}) rotate(${Math.sin(f / 16) * 2}deg)`}}>{icon}</div>
        <div style={{fontFamily: FONT, fontWeight: 900, fontSize: 84, lineHeight: 1.08, letterSpacing: -1, textAlign: 'center', color: '#fff', textWrap: 'balance', textShadow: '0 8px 30px rgba(0,0,0,.6)'}}>
          <span style={{color: accent}}>{title}</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
/** Hook headline: small line, then the big question. Readable on frame 0. */
export const HookTitle: React.FC<{small: string; big: string; color?: string}> = ({small, big, color = SUN}) => (
  <div style={{position: 'absolute', left: 60, top: 228, width: 910, fontFamily: FONT, fontWeight: 900, textAlign: 'center', color: '#fff', textShadow: '0 6px 30px rgba(0,0,0,.65)'}}>
    <div style={{fontSize: 56, color}}>{small}</div>
    <div style={{fontSize: 92, lineHeight: 1.04, letterSpacing: -2, marginTop: 6, textWrap: 'balance'}}>{big}</div>
  </div>
);
