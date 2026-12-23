// NEWSROOM look: a tech news broadcast. LIVE badge, a ticker, a breaking-news banner for the hook,
// a scoreboard for comparisons, headline cards for lists and a lower-third for captions.
// Made for "Versus", "By the Numbers" and "Myth Busted".
import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {CATEGORY_LABEL, FONT, WEIGHT, withAlpha} from '../theme';
import {fitFont, useLayout} from '../layout';
import {springAt} from '../motion';
import {norm} from '../timing';
import {AnimatedCounter} from '../components/Counter';
import {useCueFrames, type SceneProps} from '../scenes/common';
import type {BackgroundProps, Look} from './types';
import {emphasisSet, items, pulse, rise, wordHits} from './kit';

const NEWS = {bg0: '#0a0a0f', bg1: '#16161f', red: '#ef233c', white: '#ffffff', grey: '#a1a1aa', card: '#1c1c26'};

const Background: React.FC<BackgroundProps> = ({accent}) => {
  const frame = useCurrentFrame();
  const {u, W} = useLayout();
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${NEWS.bg1} 0%, ${NEWS.bg0} 70%)`}}>
      {/* studio light bars */}
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} style={{position: 'absolute', left: (i * W) / 4 - 60 * u + Math.sin(frame / 50 + i) * 30 * u, top: -200 * u, width: 120 * u, height: 1800 * u, transform: 'rotate(12deg)', background: `linear-gradient(180deg, ${withAlpha(i % 2 ? accent : NEWS.red, 0.08)} 0%, transparent 70%)`}} />
      ))}
      <AbsoluteFill style={{backgroundImage: `linear-gradient(${withAlpha('#ffffff', 0.03)} ${1 * u}px, transparent ${1 * u}px)`, backgroundSize: `100% ${6 * u}px`}} />
    </AbsoluteFill>
  );
};

// LIVE badge + ticker under the header (above the scenes)
const Overlay: NonNullable<Look['Overlay']> = ({scenes, category, frame}) => {
  const {u, W, content} = useLayout();
  const {fps} = useVideoConfig();
  const heads = scenes.map((s) => s.heading).filter(Boolean).join('   ◆   ');
  const text = `${(category && CATEGORY_LABEL[category]) || 'TECH'} DESK   ◆   ${heads}   ◆   `.toUpperCase();
  const charW = 26 * u * 0.62;
  const len = text.length * charW;
  const x = -((frame * 3.2 * u) % len);
  const y = content.top - 58 * u;
  const blink = 0.55 + 0.45 * Math.abs(Math.sin((frame / fps) * Math.PI));
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 0, width: W, top: y, height: 52 * u, background: 'rgba(0,0,0,.72)', borderTop: `${2 * u}px solid ${NEWS.red}`, overflow: 'hidden', display: 'flex', alignItems: 'center'}}>
        <div style={{position: 'absolute', left: x, whiteSpace: 'nowrap', fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: 26 * u, color: NEWS.grey, letterSpacing: 1 * u}}>{text}{text}{text}</div>
        <div style={{position: 'relative', height: '100%', display: 'flex', alignItems: 'center', gap: 10 * u, padding: `0 ${20 * u}px`, background: NEWS.red, fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 26 * u, color: '#fff', letterSpacing: 2 * u}}>
          <span style={{width: 14 * u, height: 14 * u, borderRadius: 99, background: '#fff', opacity: blink}} />LIVE
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Kicker: React.FC<{text: string; u: number; color?: string; k?: number}> = ({text, u, color = NEWS.red, k = 1}) => (
  <div style={{alignSelf: 'flex-start', fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 30 * u, letterSpacing: 3 * u, color: '#fff', background: color, padding: `${8 * u}px ${18 * u}px`, transform: `translateX(${(1 - k) * -60 * u}px)`, opacity: k}}>{text.toUpperCase()}</div>
);

const Headline: React.FC<{text: string; scene: SceneProps['scene']; size: number; accent: string; at?: number}> = ({text, scene, size, accent, at = 0}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words = text.split(/\s+/).filter(Boolean);
  const hits = wordHits(text, scene, fps);
  const em = emphasisSet(scene);
  return (
    <div style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: size, lineHeight: 1.02, letterSpacing: -0.035 * size, color: NEWS.white, display: 'flex', flexWrap: 'wrap', columnGap: size * 0.24, textTransform: 'uppercase'}}>
      {words.map((w, i) => {
        const k = rise(frame, at + i * 2, 6);
        const hit = pulse(frame, hits[i], 6);
        const isEm = em.has(norm(w));
        return <span key={i} style={{display: 'inline-block', color: isEm ? accent : undefined, transform: `translateY(${(1 - k) * size * 0.4}px) scale(${1 + 0.08 * hit})`, opacity: k, clipPath: 'inset(-20% -10% -20% -10%)'}}>{w}</span>;
      })}
    </div>
  );
};

// ---- hook: BREAKING banner slams in; the headline is readable on frame 0
const Hook: React.FC<SceneProps> = ({scene, layout, accent}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content} = layout;
  const heading = scene.heading || scene.narration;
  const size = fitFont(heading.toUpperCase(), 124 * u, 60 * u, content.width - 40 * u, content.height * 0.55, 1.02, 0.62);
  const bar = springAt(frame, fps, 0, 'snappy');
  return (
    <div style={{position: 'absolute', left: content.left, top: content.top + 30 * u, width: content.width, height: content.height - 30 * u, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 30 * u}}>
      <div style={{display: 'flex', alignItems: 'stretch', transform: `scaleX(${0.6 + 0.4 * bar})`, transformOrigin: 'left'}}>
        <div style={{background: NEWS.red, color: '#fff', fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 46 * u, padding: `${10 * u}px ${24 * u}px`, letterSpacing: 2 * u}}>BREAKING</div>
        <div style={{background: '#fff', color: NEWS.bg0, fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 32 * u, padding: `${10 * u}px ${24 * u}px`, display: 'flex', alignItems: 'center'}}>TECH DESK</div>
      </div>
      <Headline text={heading} scene={scene} size={size} accent={accent} at={-30} />
      <div style={{height: 8 * u, width: `${100 * rise(frame, 0, 30)}%`, background: `linear-gradient(90deg, ${NEWS.red}, ${accent})`}} />
    </div>
  );
};

// ---- text: a quote card
const Text: React.FC<SceneProps> = ({scene, layout, accent}) => {
  const frame = useCurrentFrame();
  const {u, content} = layout;
  const body = scene.text || scene.narration;
  const size = fitFont(body, 76 * u, 40 * u, content.width - 120 * u, content.height * 0.55, 1.2);
  return (
    <div style={{position: 'absolute', left: content.left, top: content.top + 40 * u, width: content.width, height: content.height - 40 * u, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 26 * u}}>
      {scene.heading ? <Kicker text={scene.heading} u={u} k={rise(frame, 0, 10)} color={accent} /> : null}
      <div style={{background: NEWS.card, borderLeft: `${10 * u}px solid ${accent}`, padding: `${40 * u}px ${44 * u}px`, transform: `translateY(${(1 - rise(frame, 2, 12)) * 40 * u}px)`}}>
        <div style={{fontFamily: 'Georgia, serif', fontSize: 120 * u, lineHeight: 0.6, color: accent, height: 60 * u}}>“</div>
        <div style={{fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: size, lineHeight: 1.2, color: NEWS.white}}>{body}</div>
      </div>
    </div>
  );
};

// ---- steps / bullets / takeaway: headline cards that slide in one by one
const Cards: React.FC<SceneProps> = ({scene, layout, accent}) => {
  const frame = useCurrentFrame();
  const {u, content} = layout;
  const list = items(scene).slice(0, 5);
  const cues = useCueFrames(scene, list);
  const avail = content.height - (scene.heading ? 110 * u : 0) - 20 * u * list.length;
  const size = Math.min(...list.map((t) => fitFont(t, 54 * u, 30 * u, content.width - 170 * u, avail / Math.max(1, list.length) - 40 * u, 1.12)), 54 * u);
  return (
    <div style={{position: 'absolute', left: content.left, top: content.top + 10 * u, width: content.width, height: content.height - 10 * u, display: 'flex', flexDirection: 'column', gap: 20 * u}}>
      {scene.heading ? <Kicker text={scene.heading} u={u} k={rise(frame, 0, 10)} /> : null}
      <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 20 * u}}>
        {list.map((t, i) => {
          const k = rise(frame, cues[i] - 2, 10);
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', background: NEWS.card, transform: `translateX(${(1 - k) * 120 * u}px)`, opacity: k, boxShadow: `0 ${10 * u}px ${30 * u}px rgba(0,0,0,.4)`}}>
              <div style={{alignSelf: 'stretch', width: 100 * u, display: 'flex', alignItems: 'center', justifyContent: 'center', background: i % 2 ? accent : NEWS.red, fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 48 * u, color: '#fff'}}>{i + 1}</div>
              <div style={{padding: `${22 * u}px ${28 * u}px`, fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: size, lineHeight: 1.12, color: NEWS.white}}>{t}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ---- compare: a scoreboard. Each side's points count up as they are said
const Compare: React.FC<SceneProps> = ({scene, layout, accent}) => {
  const frame = useCurrentFrame();
  const {u, content} = layout;
  const L = scene.left || {title: '', points: []}, R = scene.right || {title: '', points: []};
  const cues = useCueFrames(scene, [L.title, ...L.points, R.title, ...R.points]);
  const scoreL = L.points.filter((_, i) => frame >= cues[1 + i]).length;
  const scoreR = R.points.filter((_, i) => frame >= cues[2 + L.points.length + i]).length;
  const half = content.width / 2 - 10 * u;
  const all = [...L.points, ...R.points];
  const size = Math.min(...all.map((t) => fitFont(t, 40 * u, 26 * u, half - 40 * u, 110 * u, 1.15)), 40 * u);
  const side = (s: typeof L, c0: number, score: number, color: string) => (
    <div style={{width: half, display: 'flex', flexDirection: 'column', gap: 14 * u}}>
      <div style={{background: color, padding: `${16 * u}px ${20 * u}px`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: rise(frame, cues[c0] - 4, 8)}}>
        <span style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: fitFont(s.title.toUpperCase(), 44 * u, 26 * u, half - 140 * u, 60 * u, 1), color: '#fff'}}>{s.title.toUpperCase()}</span>
        <span style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 64 * u, color: '#fff', fontVariantNumeric: 'tabular-nums', transform: `scale(${1 + 0.25 * pulse(frame, cues[c0 + score] || 0, 6)})`}}>{score}</span>
      </div>
      {s.points.map((p, i) => <div key={i} style={{background: NEWS.card, padding: `${14 * u}px ${18 * u}px`, fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: size, lineHeight: 1.15, color: NEWS.white, opacity: rise(frame, cues[c0 + 1 + i], 8), transform: `translateY(${(1 - rise(frame, cues[c0 + 1 + i], 8)) * 20 * u}px)`}}>{p}</div>)}
    </div>
  );
  return (
    <div style={{position: 'absolute', left: content.left, top: content.top + 10 * u, width: content.width, display: 'flex', flexDirection: 'column', gap: 24 * u}}>
      {scene.heading ? <Kicker text={scene.heading} u={u} k={rise(frame, 0, 10)} /> : null}
      <div style={{display: 'flex', gap: 20 * u}}>
        {side(L, 0, scoreL, NEWS.red)}
        {side(R, 1 + L.points.length, scoreR, accent)}
      </div>
    </div>
  );
};

// ---- stat: a big counter card with a red rule
const Stat: React.FC<SceneProps> = ({scene, layout, accent}) => {
  const frame = useCurrentFrame();
  const {u, content} = layout;
  const [cue] = useCueFrames(scene, [scene.value || '']);
  const v = String(scene.value || '');
  const size = fitFont(v, 250 * u, 90 * u, content.width - 80 * u, 280 * u, 1, 0.6);
  return (
    <div style={{position: 'absolute', left: content.left, top: content.top + 40 * u, width: content.width, height: content.height - 40 * u, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 26 * u}}>
      {scene.heading ? <Kicker text={scene.heading} u={u} k={rise(frame, 0, 10)} /> : null}
      <div style={{background: NEWS.card, padding: `${40 * u}px ${40 * u}px`, borderTop: `${10 * u}px solid ${NEWS.red}`, display: 'flex', flexDirection: 'column', gap: 20 * u, transform: `translateY(${(1 - rise(frame, 0, 12)) * 40 * u}px)`}}>
        <AnimatedCounter value={v} size={size} accent={accent} from={Math.max(0, cue - 6)} />
        {scene.label ? <div style={{fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: fitFont(scene.label, 52 * u, 30 * u, content.width - 80 * u, 150 * u, 1.15), color: NEWS.white, textTransform: 'uppercase', opacity: interpolate(frame, [cue + 20, cue + 30], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>{scene.label}</div> : null}
        {scene.note ? <div style={{fontFamily: FONT, fontSize: 30 * u, color: NEWS.grey}}>{scene.note}</div> : null}
      </div>
    </div>
  );
};

export const newsLook: Look = {
  id: 'newsroom',
  Background,
  Overlay,
  scenes: {hook: Hook, text: Text, steps: Cards, bullets: Cards, takeaway: Cards, compare: Compare, stat: Stat},
  caption: 'lower',
  camera: 'cut',
  colors: {bg0: NEWS.bg0, bg1: NEWS.bg1},
};
