// FLOW MAP look: the whole video is ONE connected map of a system. It opens on the whole map (the hook), the camera
// then travels stage by stage (every scene between the hook and the outro is a stage), each stage opens a card with
// its content and gets a tick when it is done, and the outro pulls back to the whole map, all ticked, so the last
// frame matches the first and the replay is seamless. Made for the show "Steal This System".
// Stage labels come from scene.node / scene.sub (written by the script), else from the heading.
import React from 'react';
import {AbsoluteFill, Audio, Easing, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONT, MONO, WEIGHT, withAlpha} from '../theme';
import {fitFont} from '../layout';
import type {Layout} from '../layout';
import {norm} from '../timing';
import type {Scene} from '../types';
import {AnimatedCounter} from '../components/Counter';
import {highlightLine} from '../components/highlight';
import {hasVisual} from '../visual/VisualScene';
import {useCueFrames} from '../scenes/common';
import type {BackgroundProps, Look, WorldProps} from './types';
import {emphasisSet, items, paceBeats, rise, wordHits} from './kit';
import {uiCues} from '../cards/spec';
import {UiCard} from '../cards/UiCard';

const FM = {
  bg: '#05171b', bg2: '#0a2a31', ink: '#e8fffb', dim: '#87a6ab', faint: '#3c5a60',
  card: '#0b2228', cardHead: '#0f2d34', chip: '#0c252b', line: 'rgba(135,166,171,.38)', grid: 'rgba(94,234,212,.07)',
};
const ACC = '#5eead4';   // teal: fixed, so the look is always recognisable
const WARM = '#fbbf24';  // the active stage's highlight

// ---- geometry (world units = px at zoom 1, times u)
const CHIP_W = 560, CHIP_H = 132, SX = 720, SY = 330;

type Cam = {wx: number; wy: number; ax: number; ay: number; z: number};

const isEnd = (s: Scene) => s.type === 'hook' || s.type === 'outro';
/** scene index -> stage number (or -1 for the hook and the outro) */
export const stagesOf = (scenes: Scene[]) => {
  const first = scenes[0] && scenes[0].type === 'hook' ? 1 : 0;
  const last = scenes.length > 2 && scenes[scenes.length - 1].type === 'outro' ? scenes.length - 2 : scenes.length - 1;
  const map: number[] = scenes.map(() => -1);
  let n = 0;
  for (let i = first; i <= last; i++) map[i] = n++;
  return {map, count: n};
};

const labelOf = (s: Scene) => {
  if (s.node) return s.node;
  const words = String(s.heading || s.label || s.type).replace(/[.?!:,]+$/g, '').split(/\s+/);
  let out = '';
  for (const w of words) { if ((out + ' ' + w).trim().length > 22) break; out = (out + ' ' + w).trim(); }
  return out || words[0] || s.type;
};

const gridOf = (count: number) => {
  const cols = count <= 8 ? 2 : 3;   // 2 columns keep the overview big enough to read
  const pos = (j: number) => {
    const r = Math.floor(j / cols);
    const c = r % 2 ? cols - 1 - (j % cols) : j % cols;   // serpentine: every other row runs right to left
    return {x: c * SX, y: r * SY, r, c};
  };
  const rows = Math.ceil(count / cols);
  return {cols, rows, pos, w: (cols - 1) * SX + CHIP_W, h: (rows - 1) * SY + CHIP_H};
};

// ---- screen boxes: where the overview sits and where a focused stage sits
const boxes = (layout: Layout) => {
  const {content, u} = layout;
  const headH = 330 * u;   // room for the hook / outro line above the overview
  const overview = {left: content.left, top: content.top + headH, width: content.width, height: content.height - headH};
  const chipY = content.top + content.height - (CHIP_H / 2) * u - 6 * u;   // the focused stage's chip sits at the bottom of the content box
  const cardH = Math.min(800 * u, content.height - CHIP_H * u - 46 * u);
  return {overview, chipY, cardH, cardW: content.width, cx: content.left + content.width / 2};
};

const camFor = (i: number, scenes: Scene[], stage: number[], count: number, layout: Layout): Cam => {
  const {u} = layout;
  const g = gridOf(count);
  const b = boxes(layout);
  if (stage[i] < 0) {
    const pad = 120;   // room for the loop line around the map
    const z = Math.min(b.overview.width / ((g.w + 2 * pad) * u), b.overview.height / ((g.h + 2 * pad) * u), 1);
    return {wx: ((g.w - CHIP_W) / 2) * u, wy: ((g.h - CHIP_H) / 2) * u, ax: b.overview.left + b.overview.width / 2, ay: b.overview.top + b.overview.height / 2, z};
  }
  const p = g.pos(stage[i]);
  return {wx: p.x * u, wy: p.y * u, ax: b.cx, ay: b.chipY, z: 1};
};

const ease = Easing.inOut(Easing.cubic);
const travelLen = (fps: number) => Math.round(fps * 0.8);

const cameraAt = (frame: number, scenes: Scene[], starts: number[], lengths: number[], stage: number[], count: number, layout: Layout, fps: number): Cam => {
  const T = travelLen(fps);
  let i = 0;
  while (i + 1 < starts.length && frame >= starts[i + 1] - T / 2) i++;
  const to = camFor(i, scenes, stage, count, layout);
  const drift = stage[i] >= 0 ? 1 + 0.035 * interpolate(frame, [starts[i], starts[i] + lengths[i]], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 1;
  if (i === 0) return {...to, z: to.z * drift};
  const t = interpolate(frame, [starts[i] - T / 2, starts[i] + T / 2], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});
  if (t >= 1) return {...to, z: to.z * drift};
  const from = camFor(i - 1, scenes, stage, count, layout);
  const fromDrift = stage[i - 1] >= 0 ? 1.035 : 1;
  const mix = (a: number, b: number) => a + (b - a) * t;
  const between = stage[i] >= 0 && stage[i - 1] >= 0;   // stage to stage: a small pull-back on the way
  return {wx: mix(from.wx, to.wx), wy: mix(from.wy, to.wy), ax: mix(from.ax, to.ax), ay: mix(from.ay, to.ay), z: mix(from.z * fromDrift, to.z) * (between ? 1 - 0.16 * Math.sin(Math.PI * t) : 1)};
};

// ---- background: deep teal with a soft glow (the dot grid is drawn in the world, so it moves with the camera)
const Background: React.FC<BackgroundProps> = () => (
  <AbsoluteFill style={{background: `radial-gradient(120% 80% at 50% 35%, ${FM.bg2} 0%, ${FM.bg} 70%)`}}>
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,0,0,.5) 100%)'}} />
  </AbsoluteFill>
);

// ---- one stage chip
const Chip: React.FC<{s: Scene; n: number; state: 'future' | 'active' | 'done'; tick: number; glow: number; u: number}> = ({s, n, state, tick, glow, u}) => {
  const active = state === 'active';
  const border = active ? WARM : state === 'done' ? withAlpha(ACC, 0.75) : FM.line;
  return (
    <div style={{position: 'absolute', left: -CHIP_W / 2 * u, top: -CHIP_H / 2 * u, width: CHIP_W * u, height: CHIP_H * u, borderRadius: 30 * u,
      background: active ? '#10343b' : FM.chip, border: `${(active ? 4 : 2.5) * u}px solid ${border}`, opacity: state === 'future' ? 0.62 : 1,
      boxShadow: active ? `0 0 ${70 * u * glow}px ${withAlpha(WARM, 0.45 * glow)}, 0 ${14 * u}px ${40 * u}px rgba(0,0,0,.45)` : `0 ${10 * u}px ${30 * u}px rgba(0,0,0,.35)`,
      display: 'flex', alignItems: 'center', gap: 22 * u, padding: `0 ${26 * u}px`, boxSizing: 'border-box'}}>
      <div style={{width: 80 * u, height: 80 * u, borderRadius: 22 * u, flex: 'none', background: active ? WARM : state === 'done' ? ACC : '#163a41',
        color: active || state === 'done' ? FM.bg : FM.ink, display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: (s.icon ? 44 : 38) * u}}>{s.icon || n + 1}</div>
      <div style={{minWidth: 0, flex: 1}}>
        <div style={{fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 40 * u, color: FM.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.1}}>{labelOf(s)}</div>
        {s.sub ? <div style={{fontFamily: FONT, fontWeight: WEIGHT.semibold, fontSize: 26 * u, color: FM.dim, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 4 * u}}>{s.sub}</div> : null}
      </div>
      {tick > 0 ? (
        <div style={{position: 'absolute', right: -18 * u, top: -18 * u, width: 54 * u, height: 54 * u, borderRadius: 99, background: ACC, color: FM.bg,
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34 * u, fontWeight: WEIGHT.black, fontFamily: FONT,
          transform: `scale(${tick})`, boxShadow: `0 0 ${24 * u}px ${withAlpha(ACC, 0.6)}`}}>✓</div>
      ) : null}
    </div>
  );
};

// ---- the path between stages (and the loop back to the start)
const routeBetween = (a: {x: number; y: number}, b: {x: number; y: number}) => {
  if (a.y === b.y) { const dir = Math.sign(b.x - a.x); return [{x: a.x + dir * CHIP_W / 2, y: a.y}, {x: b.x - dir * CHIP_W / 2, y: b.y}]; }
  return [{x: a.x, y: a.y + CHIP_H / 2}, {x: b.x, y: b.y - CHIP_H / 2}];   // serpentine: the next row starts right below
};
const loopRoute = (last: {x: number; y: number}, first: {x: number; y: number}) => {
  const mx = first.x - CHIP_W / 2 - 80;
  return [{x: last.x, y: last.y + CHIP_H / 2}, {x: last.x, y: last.y + CHIP_H / 2 + 60}, {x: mx, y: last.y + CHIP_H / 2 + 60}, {x: mx, y: first.y}, {x: first.x - CHIP_W / 2, y: first.y}];
};
const polyLen = (pts: {x: number; y: number}[]) => pts.slice(1).reduce((n, p, k) => n + Math.hypot(p.x - pts[k].x, p.y - pts[k].y), 0);
const pointAt = (pts: {x: number; y: number}[], d: number) => {
  for (let k = 1; k < pts.length; k++) {
    const l = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y);
    if (d <= l || k === pts.length - 1) { const t = l ? Math.min(1, d / l) : 0; return {x: pts[k - 1].x + (pts[k].x - pts[k - 1].x) * t, y: pts[k - 1].y + (pts[k].y - pts[k - 1].y) * t}; }
    d -= l;
  }
  return pts[pts.length - 1];
};
const Path: React.FC<{pts: {x: number; y: number}[]; k: number; u: number; dashed?: boolean; color?: string}> = ({pts, k, u, color = ACC}) => {
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x * u} ${p.y * u}`).join(' ');
  const len = polyLen(pts) * u;
  const head = pointAt(pts, polyLen(pts) * k);
  const end = pts[pts.length - 1], prev = pts[pts.length - 2];
  const ang = Math.atan2(end.y - prev.y, end.x - prev.x);
  const ah = 16 * u;
  return (
    <g>
      <path d={d} fill="none" stroke={FM.line} strokeWidth={4 * u} strokeDasharray={`${10 * u} ${12 * u}`} strokeLinecap="round" />
      {k > 0 ? <path d={d} fill="none" stroke={color} strokeWidth={6 * u} strokeLinecap="round" strokeDasharray={`${len * k} ${len}`} style={{filter: `drop-shadow(0 0 ${8 * u}px ${withAlpha(color, 0.7)})`}} /> : null}
      {k > 0 && k < 1 ? <circle cx={head.x * u} cy={head.y * u} r={11 * u} fill="#fff" style={{filter: `drop-shadow(0 0 ${12 * u}px ${color})`}} /> : null}
      <path d={`M${end.x * u} ${end.y * u} L${(end.x - Math.cos(ang - 0.5) * ah / u) * u} ${(end.y - Math.sin(ang - 0.5) * ah / u) * u} M${end.x * u} ${end.y * u} L${(end.x - Math.cos(ang + 0.5) * ah / u) * u} ${(end.y - Math.sin(ang + 0.5) * ah / u) * u}`}
        stroke={k >= 1 ? color : FM.line} strokeWidth={5 * u} strokeLinecap="round" fill="none" />
    </g>
  );
};

// ---- card bodies (f = frame inside the scene)
type BodyProps = {s: Scene; f: number; at: number; w: number; h: number; u: number; fps: number};

// words appear as they are spoken (typed, with a cursor)
const Typed: React.FC<{s: Scene; text: string; f: number; size: number; w: number; u: number; color?: string; lead?: number}> = ({s, text, f, size, w, u, color = FM.ink, lead = 0}) => {
  const {fps} = useVideoConfig();
  const hits = wordHits(text, s, fps);
  const em = emphasisSet(s);
  const words = text.split(/\s+/).filter(Boolean);
  const shown = words.filter((_, i) => f >= hits[i] - 3 - lead).length;
  return (
    <div style={{fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: size, lineHeight: 1.18, color, width: w}}>
      {words.map((wd, i) => (
        <React.Fragment key={i}>
          <span style={{opacity: i < shown ? 1 : 0.0, color: em.has(norm(wd)) ? WARM : undefined}}>{wd}</span>
          {/* the cursor follows the last typed word (hidden words still hold their place, so the text never reflows) */}
          {i === Math.max(0, shown - 1) && shown < words.length ? <span style={{display: 'inline-block', width: 5 * u, height: size * 0.9, marginLeft: 4 * u, marginRight: -9 * u, verticalAlign: 'text-bottom', background: ACC, opacity: Math.floor(f / 8) % 2 === 0 ? 1 : 0.2}} /> : null}
          {i < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </div>
  );
};

const TextBody: React.FC<BodyProps> = ({s, f, w, h, u}) => {
  const text = s.text || s.heading || s.narration;
  const size = fitFont(text, 64 * u, 34 * u, w, h * 0.8, 1.18);
  return <div style={{height: h, display: 'flex', alignItems: 'center'}}><Typed s={s} text={text} f={f} size={size} w={w} u={u} /></div>;
};

const ListBody: React.FC<BodyProps> = ({s, f, w, h, u, fps}) => {
  const list = items(s).slice(0, 5);
  const cues = useCueFrames(s, list);
  const rowH = Math.min(112 * u, (h - (list.length - 1) * 16 * u) / Math.max(1, list.length));
  const size = Math.min(40 * u, rowH * 0.4);
  const current = cues.filter((c) => f >= c).length - 1;
  return (
    <div style={{height: h, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16 * u}}>
      {list.map((t, k) => {
        const inn = rise(f, cues[k], 9);
        const done = f >= cues[k] + Math.round(fps * 0.5);
        const now = k === current;
        return (
          <div key={k} style={{height: rowH, display: 'flex', alignItems: 'center', gap: 20 * u, padding: `0 ${22 * u}px`, borderRadius: 20 * u, boxSizing: 'border-box',
            background: now ? withAlpha(ACC, 0.14) : 'rgba(255,255,255,.035)', border: `${2 * u}px solid ${now ? withAlpha(ACC, 0.7) : 'rgba(255,255,255,.06)'}`,
            opacity: 0.25 + 0.75 * inn, transform: `translateX(${(1 - inn) * 40 * u}px)`}}>
            <div style={{width: rowH * 0.56, height: rowH * 0.56, borderRadius: 14 * u, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: done ? ACC : '#163a41', color: done ? FM.bg : FM.dim, fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: size * 0.85}}>{done ? '✓' : k + 1}</div>
            <div style={{fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: size, color: FM.ink, lineHeight: 1.15, flex: 1}}>{t}</div>
          </div>
        );
      })}
    </div>
  );
};

const StatBody: React.FC<BodyProps> = ({s, f, at, w, h, u, fps}) => {
  const value = s.value || '';
  const big = fitFont(value, 190 * u, 80 * u, w, 230 * u, 1);
  const fill = rise(f, Math.round(fps * 0.4), Math.round(fps * 1.3));
  return (
    <div style={{height: h, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 18 * u}}>
      <AnimatedCounter value={value} size={big} accent={WARM} from={at + Math.round(fps * 0.3)} />
      {s.label ? <div style={{fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: fitFont(s.label, 48 * u, 30 * u, w, 130 * u, 1.15), color: FM.ink, lineHeight: 1.15}}>{s.label}</div> : null}
      <div style={{height: 14 * u, borderRadius: 99, background: 'rgba(255,255,255,.07)', overflow: 'hidden'}}>
        <div style={{width: `${fill * 100}%`, height: '100%', background: `linear-gradient(90deg, ${ACC}, ${WARM})`}} />
      </div>
      {s.note ? <div style={{fontFamily: FONT, fontWeight: WEIGHT.semibold, fontSize: 28 * u, color: FM.dim}}>{s.note}</div> : null}
    </div>
  );
};

const CompareBody: React.FC<BodyProps> = ({s, f, w, h, u}) => {
  const L = s.left || {title: '', points: []}, R = s.right || {title: '', points: []};
  const cuesL = useCueFrames(s, L.points), cuesR = useCueFrames(s, R.points);
  const col = (side: typeof L, cues: number[], color: string) => (
    <div style={{flex: 1, borderRadius: 22 * u, background: 'rgba(255,255,255,.04)', border: `${2 * u}px solid ${withAlpha(color, 0.5)}`, padding: 22 * u, display: 'flex', flexDirection: 'column', gap: 14 * u}}>
      <div style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 40 * u, color}}>{side.title}</div>
      {side.points.map((p, k) => (
        <div key={k} style={{fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: 30 * u, color: FM.ink, lineHeight: 1.2, opacity: 0.2 + 0.8 * rise(f, cues[k], 8)}}>• {p}</div>
      ))}
    </div>
  );
  return (
    <div style={{height: h, display: 'flex', gap: 22 * u, alignItems: 'stretch', position: 'relative'}}>
      {col(L, cuesL, FM.dim)}
      {col(R, cuesR, ACC)}
      <div style={{position: 'absolute', left: w / 2 - 38 * u, top: h / 2 - 38 * u, width: 76 * u, height: 76 * u, borderRadius: 99, background: WARM, color: FM.bg,
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 30 * u}}>VS</div>
    </div>
  );
};

const CodeBody: React.FC<BodyProps> = ({s, f, w, h, u, fps}) => {
  const term = s.type === 'terminal';
  const lines = term ? ['$ ' + (s.command || ''), ...String(s.output || '').split('\n')] : String(s.code || '').split('\n');
  const size = Math.min(36 * u, (h - 40 * u) / Math.max(4, lines.length) / 1.5, (w - 40 * u) / Math.max(20, ...lines.map((l) => l.length)) / 0.6);
  const per = Math.max(3, Math.round((fps * 1.6) / Math.max(1, lines.length)));
  return (
    <div style={{height: h, borderRadius: 22 * u, background: '#061215', border: `${2 * u}px solid rgba(255,255,255,.07)`, padding: 20 * u, boxSizing: 'border-box', overflow: 'hidden'}}>
      {lines.map((l, k) => {
        const on = f >= 6 + k * per;
        const focus = !term && s.focus === k + 1;
        return (
          <div key={k} style={{fontFamily: MONO, fontSize: size, lineHeight: 1.5, whiteSpace: 'pre', opacity: on ? 1 : 0, background: focus ? withAlpha(WARM, 0.16) : undefined, borderLeft: focus ? `${4 * u}px solid ${WARM}` : `${4 * u}px solid transparent`, paddingLeft: 10 * u}}>
            {term ? <span style={{color: k === 0 ? ACC : FM.ink}}>{l}</span> : highlightLine(l).map((t, j) => <span key={j} style={{color: t.color}}>{t.text}</span>)}
          </div>
        );
      })}
    </div>
  );
};

// app-UI card (chat, notifications, phone screen, dashboard, API call) when the script gave one
const UiBody: React.FC<BodyProps> = ({s, ...p}) => <UiCard s={s} ui={s.ui!} {...p} c={{ink: FM.ink, dim: FM.dim, accent: ACC, warm: WARM, panel: FM.cardHead, bg: '#061215'}} />;

const bodyFor = (s: Scene): React.FC<BodyProps> =>
  s.ui ? UiBody
  : s.type === 'stat' && s.value && /\d/.test(s.value) ? StatBody
    : s.type === 'compare' && s.left && s.right ? CompareBody
      : (s.type === 'code' && s.code) || (s.type === 'terminal' && s.command) ? CodeBody
        : items(s).length ? ListBody : TextBody;

// what a card reveals as it is spoken (for the pacing beats)
const cueTexts = (s: Scene): string[] =>
  s.ui ? uiCues(s.ui)
    : s.type === 'compare' && s.left && s.right ? [...s.left.points, ...s.right.points]
      : s.type === 'stat' ? [s.value || '', s.label || ''].filter(Boolean)
        : items(s).length ? items(s) : (s.emphasis || []);

// ---- the stage card (opens above the active chip)
const Card: React.FC<{s: Scene; i: number; n: number; count: number; start: number; dur: number; layout: Layout; renderScene: WorldProps['renderScene']}> = ({s, i, n, count, start, dur, layout, renderScene}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u} = layout;
  const T = travelLen(fps);
  const b = boxes(layout);
  const f = frame - start;
  const open = rise(frame, start + Math.round(T * 0.25), 10) * (1 - rise(frame, start + dur - Math.round(T * 0.55), 8));
  const cues = useCueFrames(s, cueTexts(s));   // hooks before the early return (React #310)
  if (open <= 0.001) return null;
  const W = b.cardW, H = b.cardH, headH = 118 * u, pad = 30 * u;
  const bodyW = W - 2 * pad, bodyH = H - headH - 2 * pad;
  const Body = bodyFor(s);
  const visual = hasVisual(s);
  // V4 pace: wherever nothing new appears for 2 s, a light sweep crosses the card and it pulses gently
  const openAt = Math.round(T * 0.25) + 10;
  const beats = visual || (s.type === 'code' || s.type === 'terminal') ? [] : paceBeats([openAt, ...cues], dur - Math.round(fps * 0.8), fps);
  const beat = beats.reduce((m, b) => (f >= b && f < b + 16 ? (f - b) / 16 : m), -1);   // 0..1 while a beat plays
  const pulse = beat >= 0 ? Math.sin(Math.PI * Math.min(1, beat * 1.6)) : 0;
  const {content} = layout;
  const vk = Math.min(bodyW / content.width, bodyH / content.height);   // visual scale: fit, then centre
  return (
    <div style={{position: 'absolute', left: -W / 2, top: -(CHIP_H / 2) * u - 26 * u - H, width: W, height: H, borderRadius: 36 * u, background: FM.card,
      border: `${2.5 * u}px solid ${withAlpha(ACC, 0.32)}`, boxShadow: `0 ${30 * u}px ${90 * u}px rgba(0,0,0,.55)`, overflow: 'hidden',
      opacity: open, transform: `translateY(${(1 - open) * 40 * u}px) scale(${(0.94 + 0.06 * open) * (1 + 0.012 * pulse)})`, transformOrigin: '50% 100%'}}>
      {beat >= 0 ? <div style={{position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 2, background: `linear-gradient(105deg, transparent ${beat * 140 - 40}%, ${withAlpha(ACC, 0.16)} ${beat * 140 - 20}%, transparent ${beat * 140}%)`}} /> : null}
      <div style={{height: headH, background: FM.cardHead, display: 'flex', alignItems: 'center', gap: 20 * u, padding: `0 ${pad}px`, borderBottom: `${2 * u}px solid rgba(255,255,255,.06)`}}>
        <div style={{width: 66 * u, height: 66 * u, borderRadius: 18 * u, background: WARM, color: FM.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: (s.icon ? 38 : 32) * u}}>{s.icon || n + 1}</div>
        <div style={{flex: 1, minWidth: 0}}>
          <div style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 40 * u, color: FM.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{s.heading && s.heading.length <= 34 ? s.heading : labelOf(s)}</div>
          {s.sub ? <div style={{fontFamily: FONT, fontWeight: WEIGHT.semibold, fontSize: 26 * u, color: FM.dim}}>{s.sub}</div> : null}
        </div>
        <div style={{fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 24 * u, color: FM.bg, background: ACC, borderRadius: 99, padding: `${8 * u}px ${18 * u}px`, letterSpacing: 1 * u}}>{n + 1}/{count}</div>
      </div>
      <div style={{position: 'absolute', left: pad, top: headH + pad, width: bodyW, height: bodyH}}>
        {visual ? (
          // an animated visual: the normal scene, cropped to its content box and scaled into the card
          <div style={{position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: 18 * u}}>
            <div style={{position: 'absolute', left: 0, top: 0, width: layout.W, height: layout.H, transformOrigin: '0 0',
              transform: `translate(${(bodyW - content.width * vk) / 2}px, ${(bodyH - content.height * vk) / 2}px) scale(${vk}) translate(${-content.left}px, ${-content.top}px)`}}>
              <Sequence from={start} durationInFrames={dur} layout="none">{renderScene(i, {heading: ''})}</Sequence>
            </div>
          </div>
        ) : <Body s={s} f={f} at={start} w={bodyW} h={bodyH} u={u} fps={fps} />}
      </div>
    </div>
  );
};

// ---- hook / outro line over the overview
const EndLine: React.FC<{s: Scene; start: number; layout: Layout; count: number; outro: boolean}> = ({s, start, layout, count, outro}) => {
  const frame = useCurrentFrame();
  const {u, content} = layout;
  const f = frame - start;
  const text = s.heading || s.narration;
  const size = fitFont(text, 82 * u, 48 * u, content.width, 250 * u, 1.12);
  return (
    <div style={{position: 'absolute', left: content.left, top: content.top, width: content.width}}>
      <div style={{display: 'inline-flex', alignItems: 'center', gap: 12 * u, fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 26 * u, color: FM.bg, background: ACC, borderRadius: 99, padding: `${8 * u}px ${20 * u}px`, marginBottom: 20 * u, letterSpacing: 2 * u}}>
        {outro ? `ALL ${count} STAGES ✓` : `THE SYSTEM · ${count} STAGES`}
      </div>
      <Typed s={s} text={text} f={f} size={size} w={content.width} u={u} lead={outro ? 0 : 20} />
    </div>
  );
};

const World: React.FC<WorldProps> = ({scenes, starts, lengths, layout, sfx, renderScene}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u} = layout;
  const {map: stage, count} = React.useMemo(() => stagesOf(scenes), [scenes]);
  const g = gridOf(count);
  const T = travelLen(fps);
  const cam = cameraAt(frame, scenes, starts, lengths, stage, count, layout, fps);
  let cur = 0;
  while (cur + 1 < starts.length && frame >= starts[cur + 1]) cur++;
  const stageScenes = scenes.map((s, i) => ({s, i})).filter((x) => stage[x.i] >= 0);
  const doneAt = (i: number) => starts[i] + lengths[i] - Math.round(T * 0.5);
  const lastI = stageScenes.length ? stageScenes[stageScenes.length - 1].i : 0;
  const outroI = scenes.length - 1;
  const loopK = stage[outroI] < 0 && outroI > lastI ? interpolate(frame, [starts[outroI], starts[outroI] + fps * 1.2], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 0;
  // a little dot grid in world space (moves with the camera)
  const gx = -1600 * u, gy = -1400 * u, gw = (g.w + 3200) * u, gh = (g.h + 2800) * u;
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: 1, height: 1, transformOrigin: '0 0', transform: `translate(${cam.ax}px, ${cam.ay}px) scale(${cam.z}) translate(${-cam.wx}px, ${-cam.wy}px)`}}>
        <div style={{position: 'absolute', left: gx, top: gy, width: gw, height: gh, backgroundImage: `radial-gradient(${FM.grid} ${3 * u}px, transparent ${3.5 * u}px)`, backgroundSize: `${48 * u}px ${48 * u}px`}} />
        <svg width={1} height={1} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
          {stageScenes.slice(1).map(({i}, k) => {
            const a = g.pos(k), bb = g.pos(k + 1);
            const kk = interpolate(frame, [starts[i] - T * 0.6, starts[i] + T * 0.4], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});
            return <Path key={k} pts={routeBetween(a, bb)} k={kk} u={u} />;
          })}
          {count > 2 ? <Path pts={loopRoute(g.pos(count - 1), g.pos(0))} k={loopK} u={u} color={WARM} /> : null}
        </svg>
        {stageScenes.map(({s, i}) => {
          const p = g.pos(stage[i]);
          const state = i === cur ? 'active' : frame >= doneAt(i) ? 'done' : 'future';
          const tick = frame >= doneAt(i) ? Math.min(1, rise(frame, doneAt(i), 7) * 1.15) : 0;
          const glow = state === 'active' ? 0.7 + 0.3 * Math.sin(frame / 6) : 0;
          return (
            <div key={i} style={{position: 'absolute', left: p.x * u, top: p.y * u, zIndex: state === 'active' ? 5 : 1}}>
              <Chip s={s} n={stage[i]} state={state} tick={tick} glow={glow} u={u} />
              <Card s={s} i={i} n={stage[i]} count={count} start={starts[i]} dur={lengths[i]} layout={layout} renderScene={renderScene} />
            </div>
          );
        })}
      </div>
      {/* the map fades out under the captions, so they always read cleanly */}
      <div style={{position: 'absolute', left: 0, right: 0, top: layout.content.top + layout.content.height - 10 * u, bottom: 0, background: `linear-gradient(${withAlpha(FM.bg, 0)} 0%, ${withAlpha(FM.bg, 0.92)} ${90 * u}px, ${FM.bg} 100%)`}} />
      {scenes.map((s, i) => (stage[i] < 0 && frame >= starts[i] - 2 && frame < starts[i] + lengths[i] + (i === 0 ? -Math.round(T * 0.3) : 0) ? (
        <div key={'end' + i} style={{opacity: i === 0 ? 1 - rise(frame, starts[i] + lengths[i] - T, Math.round(T * 0.6)) : rise(frame, starts[i], 8)}}>
          <EndLine s={s} start={starts[i]} layout={layout} count={count} outro={i > 0} />
        </div>
      ) : null))}
      {/* sounds: a pop when a card opens, a tick when a stage is done */}
      {stageScenes.map(({i}) => (
        <React.Fragment key={'snd' + i}>
          {sfx?.pop ? <Sequence from={starts[i] + Math.round(T * 0.25)} durationInFrames={fps} layout="none"><Audio src={sfx.pop} volume={0.22} /></Sequence> : null}
          {sfx?.tick ? <Sequence from={doneAt(i)} durationInFrames={fps} layout="none"><Audio src={sfx.tick} volume={0.3} /></Sequence> : null}
        </React.Fragment>
      ))}
    </AbsoluteFill>
  );
};

export const flowmapLook: Look = {id: 'flowmap', Background, World, scenes: {}, caption: 'bold', camera: 'map', accent: ACC};
