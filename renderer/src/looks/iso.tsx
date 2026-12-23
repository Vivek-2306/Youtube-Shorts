// ISO look: a small 3D (isometric) world. Systems are glowing blocks on a floor grid, data is a packet that
// travels between them, steps are stairs, numbers stand on pedestals. Made for "What Happens When".
// The camera pans across the floor between scenes (see Camera.tsx).
import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONT, WEIGHT, withAlpha} from '../theme';
import {fitFont, useLayout} from '../layout';
import {springAt} from '../motion';
import {norm} from '../timing';
import {useCueFrames, type SceneProps} from '../scenes/common';
import type {BackgroundProps, Look} from './types';
import {IsoBlock, IsoDefs, iso} from './draw';
import {emphasisSet, items, pulse, rise, wordHits} from './kit';

const NAVY = {bg0: '#050816', bg1: '#0b1433', grid: 'rgba(125,211,252,.12)', text: '#e0f2fe'};
const PALETTE = ['#38bdf8', '#a78bfa', '#34d399', '#f472b6', '#fbbf24', '#fb7185'];

// ---- an isometric floor grid that slides with the camera
const Background: React.FC<BackgroundProps> = ({cam, accent}) => {
  const {u, W, H} = useLayout();
  const s = 90 * u;
  const ox = -(cam?.x || 0) * 0.6, oy = -(cam?.y || 0) * 0.6;
  return (
    <AbsoluteFill style={{background: `radial-gradient(120% 70% at 50% 35%, ${NAVY.bg1} 0%, ${NAVY.bg0} 75%)`}}>
      <AbsoluteFill style={{
        backgroundImage: `repeating-linear-gradient(30deg, ${NAVY.grid} 0 ${1.5 * u}px, transparent ${1.5 * u}px ${s}px), repeating-linear-gradient(150deg, ${NAVY.grid} 0 ${1.5 * u}px, transparent ${1.5 * u}px ${s}px)`,
        backgroundPosition: `${ox}px ${oy}px`,
        maskImage: 'linear-gradient(180deg, transparent 0%, black 30%, black 85%, transparent 100%)',
        WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, black 30%, black 85%, transparent 100%)',
      }} />
      <div style={{position: 'absolute', left: W * 0.1, top: H * 0.25, width: W * 0.8, height: H * 0.5, background: `radial-gradient(closest-side, ${withAlpha(accent, 0.16)}, transparent)`}} />
    </AbsoluteFill>
  );
};

const Title: React.FC<{text: string; u: number; k?: number; size?: number}> = ({text, u, k = 1, size = 56}) => (
  <div style={{fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: size * u, color: NAVY.text, letterSpacing: -0.5 * u, opacity: k, transform: `translateY(${(1 - k) * 20 * u}px)`, lineHeight: 1.1}}>{text}</div>
);

const Tag: React.FC<{x: number; y: number; text: string; k: number; u: number; color: string; size?: number}> = ({x, y, text, k, u, color, size = 38}) => (
  <div style={{position: 'absolute', left: x - 200 * u, top: y, width: 400 * u, textAlign: 'center', opacity: k, transform: `translateY(${(1 - k) * 14 * u}px)`}}>
    <span style={{display: 'inline-block', fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: size * u, color: NAVY.text, background: 'rgba(5,8,22,.78)', border: `${2 * u}px solid ${withAlpha(color, 0.7)}`, borderRadius: 14 * u, padding: `${6 * u}px ${16 * u}px`, lineHeight: 1.15, maxWidth: 380 * u}}>{text}</span>
  </div>
);

// ---- hook: the line stands up out of the floor, tilted in 3D. Fully readable on frame 0.
const Hook: React.FC<SceneProps> = ({scene, layout, accent}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content} = layout;
  const heading = scene.heading || scene.narration;
  const words = heading.split(/\s+/).filter(Boolean);
  const hits = wordHits(heading, scene, fps);
  const em = emphasisSet(scene);
  const size = fitFont(heading, 128 * u, 64 * u, content.width - 60 * u, content.height * 0.55, 1.05, 0.6);
  const tilt = 18 - 6 * Math.min(1, frame / (fps * 3));
  const cx = content.left + content.width / 2, by = content.top + content.height * 0.86;
  return (
    <>
      <svg style={{position: 'absolute', inset: 0}} width="100%" height="100%"><IsoDefs />
        <IsoBlock cx={cx} cy={by} size={260 * u} h={60 * u} color={accent} glow={0.8 + 0.2 * Math.sin(frame / 10)} />
        <IsoBlock cx={cx - 260 * u} cy={by - 60 * u} size={120 * u} h={30 * u + 10 * u * Math.sin(frame / 14)} color={PALETTE[1]} />
        <IsoBlock cx={cx + 250 * u} cy={by - 80 * u} size={100 * u} h={50 * u + 10 * u * Math.cos(frame / 12)} color={PALETTE[2]} />
      </svg>
      <div style={{position: 'absolute', left: content.left + 30 * u, top: content.top + 30 * u, width: content.width - 60 * u, perspective: 1400 * u}}>
        <div style={{transform: `rotateX(${tilt}deg) rotateZ(-2deg)`, transformOrigin: '50% 100%', fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: size, lineHeight: 1.05, letterSpacing: -0.03 * size, color: NAVY.text, display: 'flex', flexWrap: 'wrap', columnGap: size * 0.26, textShadow: `0 ${size * 0.08}px 0 ${withAlpha('#000000', 0.5)}, 0 ${size * 0.16}px ${size * 0.3}px ${withAlpha(accent, 0.35)}`}}>
          {words.map((w, i) => {
            const hit = pulse(frame, hits[i], 7);
            return <span key={i} style={{display: 'inline-block', color: em.has(norm(w)) ? accent : undefined, transform: `translateY(${-14 * u * hit}px)`}}>{w}</span>;
          })}
        </div>
      </div>
    </>
  );
};

// ---- flow: each node is a block; edges are glowing floor paths with a travelling packet
const Flow: React.FC<SceneProps> = ({scene, layout}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content} = layout;
  const nodes = (scene.nodes || []).slice(0, 6);
  const edges = (scene.edges && scene.edges.length ? scene.edges : nodes.slice(1).map((_, i) => [i, i + 1] as [number, number])).filter(([a, b]) => a < nodes.length && b < nodes.length && a !== b);
  const cues = useCueFrames(scene, nodes);
  const n = Math.max(1, nodes.length);
  // zig-zag down the screen in iso space: every block one step along x, alternating y
  const top = content.top + (scene.heading ? 150 * u : 60 * u);
  const span = content.height - (top - content.top) - 120 * u;
  const pos = nodes.map((_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    return {x: content.left + content.width * (i % 2 ? 0.7 : 0.3), y: top + 60 * u + span * t};
  });
  const size = Math.min(170 * u, span / n * 1.1);
  const lastCue = Math.max(...cues, 0);
  const loop = Math.round(fps * 1.2);
  return (
    <>
      {scene.heading ? <div style={{position: 'absolute', left: content.left, top: content.top, width: content.width}}><Title text={scene.heading} u={u} k={rise(frame, 0, 10)} /></div> : null}
      <svg style={{position: 'absolute', inset: 0}} width="100%" height="100%"><IsoDefs />
        {edges.map(([a, b], k) => {
          const kk = rise(frame, Math.max(cues[a], cues[b]), 14);
          const A = pos[a], B = pos[b];
          const x2 = A.x + (B.x - A.x) * kk, y2 = A.y + (B.y - A.y) * kk;
          const t = ((frame - lastCue - k * 8) % loop) / loop;
          const live = frame > Math.max(cues[a], cues[b]) + 14;
          return (
            <g key={k}>
              <line x1={A.x} y1={A.y} x2={x2} y2={y2} stroke={PALETTE[a % PALETTE.length]} strokeWidth={14 * u} opacity={0.25} strokeLinecap="round" filter="url(#isoGlow)" />
              <line x1={A.x} y1={A.y} x2={x2} y2={y2} stroke={PALETTE[a % PALETTE.length]} strokeWidth={4 * u} strokeLinecap="round" strokeDasharray={`${14 * u} ${10 * u}`} strokeDashoffset={-frame * 2 * u} />
              {live && t >= 0 ? <circle cx={A.x + (B.x - A.x) * t} cy={A.y + (B.y - A.y) * t} r={11 * u} fill="#ffffff" style={{filter: `drop-shadow(0 0 ${10 * u}px ${PALETTE[a % PALETTE.length]})`}} /> : null}
            </g>
          );
        })}
        {nodes.map((_, i) => {
          const g = springAt(frame, fps, cues[i] - 4, 'bouncy');
          const lit = pulse(frame, cues[i], 12);
          return g > 0.01 ? <IsoBlock key={i} cx={pos[i].x} cy={pos[i].y} size={size} h={size * 0.45 * g} color={PALETTE[i % PALETTE.length]} glow={0.5 + lit} /> : null;
        })}
      </svg>
      {nodes.map((t, i) => <Tag key={i} x={pos[i].x} y={pos[i].y + size * 0.42} text={t} k={rise(frame, cues[i] + 2, 8)} u={u} color={PALETTE[i % PALETTE.length]} size={fitFont(t, 40, 26, 340, 100, 1.15)} />)}
    </>
  );
};

// ---- steps / bullets / takeaway: a staircase, one stair per item, climbing as they are said
const Stairs: React.FC<SceneProps> = ({scene, layout, accent}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content} = layout;
  const list = items(scene).slice(0, 5);
  const cues = useCueFrames(scene, list);
  const n = Math.max(1, list.length);
  const step = 120 * u;
  const base = {x: content.left + content.width * 0.18, y: content.top + content.height - 60 * u};
  const P = (i: number) => {
    const p = iso(i * step * 0.45, -i * step * 0.2, 0);
    return {x: base.x + p.sx, y: base.y + p.sy - i * (content.height - 300 * u) / n};
  };
  let now = -1;
  cues.forEach((c, i) => { if (frame >= c) now = i; });
  return (
    <>
      {scene.heading ? <div style={{position: 'absolute', left: content.left, top: content.top, width: content.width}}><Title text={scene.heading} u={u} k={rise(frame, 0, 10)} /></div> : null}
      <svg style={{position: 'absolute', inset: 0}} width="100%" height="100%"><IsoDefs />
        {list.map((_, i) => {
          const g = springAt(frame, fps, cues[i] - 6, 'snappy');
          const p = P(i);
          return g > 0.01 ? <IsoBlock key={i} cx={p.x} cy={p.y} size={step * 1.4} h={(40 + i * 10) * u * g} color={i === now ? accent : PALETTE[(i + 1) % PALETTE.length]} glow={i === now ? 1 : 0.2} /> : null;
        })}
        {now >= 0 ? (() => { const p = P(now); const b = Math.abs(Math.sin(frame / 6)) * 18 * u; return <circle cx={p.x} cy={p.y - (50 + now * 10) * u - 30 * u - b} r={20 * u} fill="#ffffff" style={{filter: `drop-shadow(0 0 ${14 * u}px ${accent})`}} />; })() : null}
      </svg>
      {list.map((t, i) => {
        const p = P(i);
        const k = rise(frame, cues[i], 10);
        const x = p.x + step * 0.95;
        return (
          <div key={i} style={{position: 'absolute', left: x, width: content.left + content.width - x, top: p.y - (50 + i * 10) * u - 40 * u, opacity: 0.25 + 0.75 * k, textAlign: 'left', transform: `translateX(${(1 - k) * 30 * u}px)`, fontFamily: FONT, fontWeight: i === now ? WEIGHT.heavy : WEIGHT.semibold, fontSize: fitFont(t, 46 * u, 28 * u, content.left + content.width - x, 120 * u, 1.15), lineHeight: 1.15, color: i === now ? '#ffffff' : NAVY.text, textShadow: '0 2px 10px rgba(0,0,0,.8)'}}>
            <span style={{color: accent}}>{i + 1}</span> {t}
          </div>
        );
      })}
    </>
  );
};

// ---- stat: the number on a glowing pedestal
const Stat: React.FC<SceneProps> = ({scene, layout, accent}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content} = layout;
  const [cue] = useCueFrames(scene, [scene.value || '']);
  const v = String(scene.value || '');
  const g = springAt(frame, fps, cue - 6, 'bouncy');
  const cx = content.left + content.width / 2, cy = content.top + content.height * 0.78;
  const size = fitFont(v, 230 * u, 90 * u, content.width - 40 * u, 260 * u, 1, 0.6);
  return (
    <>
      {scene.heading ? <div style={{position: 'absolute', left: content.left, top: content.top, width: content.width, textAlign: 'center'}}><Title text={scene.heading} u={u} k={rise(frame, 0, 10)} /></div> : null}
      <svg style={{position: 'absolute', inset: 0}} width="100%" height="100%"><IsoDefs />
        <IsoBlock cx={cx} cy={cy} size={420 * u} h={140 * u * g} color={accent} glow={1.2} />
      </svg>
      <div style={{position: 'absolute', left: content.left, width: content.width, top: cy - 140 * u * g - size * 1.15, textAlign: 'center', fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: size, color: '#ffffff', letterSpacing: -0.04 * size, transform: `scale(${0.7 + 0.3 * g}) rotate(-3deg)`, textShadow: `0 ${size * 0.06}px 0 ${withAlpha(accent, 0.8)}, 0 0 ${size * 0.3}px ${withAlpha(accent, 0.6)}`, opacity: rise(frame, cue - 4, 6)}}>{v}</div>
      {scene.label ? <div style={{position: 'absolute', left: content.left + 40 * u, width: content.width - 80 * u, top: cy + 160 * u, textAlign: 'center', fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: fitFont(scene.label, 50 * u, 30 * u, content.width - 80 * u, 130 * u, 1.15), color: NAVY.text, opacity: rise(frame, cue + 14, 10)}}>{scene.label}</div> : null}
    </>
  );
};

// ---- compare: two towers; each point adds a floor to its side
const Compare: React.FC<SceneProps> = ({scene, layout}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content} = layout;
  const L = scene.left || {title: '', points: []}, R = scene.right || {title: '', points: []};
  const cues = useCueFrames(scene, [L.title, ...L.points, R.title, ...R.points]);
  const by = content.top + content.height - 120 * u;
  const tower = (side: typeof L, c0: number, cx: number, color: string) => {
    const floors = side.points.map((_, i) => springAt(frame, fps, cues[c0 + 1 + i] - 4, 'snappy'));
    const fh = 70 * u;
    return (
      <g>
        <IsoBlock cx={cx} cy={by} size={230 * u} h={30 * u} color={color} glow={0.6} />
        {floors.map((g, i) => g > 0.01 ? <IsoBlock key={i} cx={cx} cy={by - 30 * u - i * fh - (1 - g) * 60 * u} size={200 * u} h={fh * 0.9} color={color} /> : null)}
      </g>
    );
  };
  const col = (side: typeof L, c0: number, x: number, color: string) => (
    <div style={{position: 'absolute', left: x, width: content.width / 2 - 20 * u, top: content.top + (scene.heading ? 110 * u : 20 * u), display: 'flex', flexDirection: 'column', gap: 14 * u}}>
      <div style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 60 * u, color, opacity: rise(frame, cues[c0], 8)}}>{side.title}</div>
      {side.points.map((p, i) => <div key={i} style={{fontFamily: FONT, fontWeight: WEIGHT.semibold, fontSize: fitFont(p, 38 * u, 26 * u, content.width / 2 - 30 * u, 100 * u, 1.15), color: NAVY.text, opacity: rise(frame, cues[c0 + 1 + i], 8), lineHeight: 1.15}}>{p}</div>)}
    </div>
  );
  return (
    <>
      {scene.heading ? <div style={{position: 'absolute', left: content.left, top: content.top, width: content.width}}><Title text={scene.heading} u={u} k={rise(frame, 0, 10)} size={50} /></div> : null}
      <svg style={{position: 'absolute', inset: 0}} width="100%" height="100%"><IsoDefs />
        {tower(L, 0, content.left + content.width * 0.25, '#fb7185')}
        {tower(R, 1 + L.points.length, content.left + content.width * 0.75, '#34d399')}
      </svg>
      {col(L, 0, content.left, '#fb7185')}
      {col(R, 1 + L.points.length, content.left + content.width / 2 + 20 * u, '#34d399')}
    </>
  );
};

// a glowing floor path between two tiles
const Connector: NonNullable<Look['Connector']> = ({from, to, k, accent, u}) => {
  const x2 = from.x + (to.x - from.x) * k, y2 = from.y + (to.y - from.y) * k;
  return (
    <g>
      <line x1={from.x} y1={from.y} x2={x2} y2={y2} stroke={accent} strokeWidth={30 * u} opacity={0.12} strokeLinecap="round" />
      <line x1={from.x} y1={from.y} x2={x2} y2={y2} stroke={accent} strokeWidth={5 * u} opacity={0.6} strokeDasharray={`${24 * u} ${16 * u}`} strokeLinecap="round" />
    </g>
  );
};

export const isoLook: Look = {
  id: 'iso',
  Background,
  scenes: {hook: Hook, flow: Flow, steps: Stairs, bullets: Stairs, takeaway: Stairs, stat: Stat, compare: Compare},
  caption: 'bold',
  camera: 'pan',
  colors: {bg0: NAVY.bg0, bg1: NAVY.bg1},
  Connector,
};
