// BLUEPRINT look: an engineer's sketch on blue grid paper. Everything is drawn by hand while the voice
// explains it: boxes and arrows draw themselves, key words get underlined, numbers get circled.
// Made for "Interview Trap" and "Explained". The camera pans across one big sheet (see Camera.tsx).
import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {WEIGHT, withAlpha} from '../theme';
import {fitFont, useLayout} from '../layout';
import {HAND} from '../story/kit';
import {useCueFrames, useSpeech, type SceneProps} from '../scenes/common';
import {norm} from '../timing';
import type {BackgroundProps, Look} from './types';
import {Drawn, arrowHead, roughCircle, roughLine, roughRect} from './draw';
import {emphasisSet, items, pulse, rise, wordHits} from './kit';

const BP = {paper: '#0e3a6b', deep: '#082849', line: '#dbeafe', minor: 'rgba(219,234,254,.08)', major: 'rgba(219,234,254,.18)', mark: '#fde047', red: '#fca5a5'};
const ACC = '#fde047'; // yellow pencil: fixed, so the look is always recognisable

// ---- paper: grid lines that move with the camera, a title block in the corner
const Background: React.FC<BackgroundProps> = ({cam, scenes}) => {
  const {u, W, H} = useLayout();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const minor = 36 * u, major = minor * 5;
  const ox = -(cam?.x || 0), oy = -(cam?.y || 0);
  const z = cam?.z || 1;
  // which sheet we are on = nearest tile
  const sheet = Math.max(1, Math.min(scenes.length, Math.round((cam?.x || 0) / (W * 1.15)) + 1));
  return (
    <AbsoluteFill style={{background: `radial-gradient(130% 90% at 50% 30%, ${BP.paper} 0%, ${BP.deep} 100%)`}}>
      <AbsoluteFill style={{
        backgroundImage: `linear-gradient(${BP.major} ${1.5 * u}px, transparent ${1.5 * u}px), linear-gradient(90deg, ${BP.major} ${1.5 * u}px, transparent ${1.5 * u}px), linear-gradient(${BP.minor} ${1 * u}px, transparent ${1 * u}px), linear-gradient(90deg, ${BP.minor} ${1 * u}px, transparent ${1 * u}px)`,
        backgroundSize: `${major * z}px ${major * z}px, ${major * z}px ${major * z}px, ${minor * z}px ${minor * z}px, ${minor * z}px ${minor * z}px`,
        backgroundPosition: `${ox * z}px ${oy * z + frame * 0}px`,
      }} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,0,0,.45) 100%)'}} />
      {/* title block */}
      <div style={{position: 'absolute', right: 150 * u, bottom: H - (250 * u + H * 0.56) - 20 * u, border: `${2 * u}px solid ${withAlpha(BP.line, 0.5)}`, fontFamily: HAND, color: withAlpha(BP.line, 0.75), fontSize: 26 * u, display: 'flex'}}>
        <div style={{padding: `${4 * u}px ${14 * u}px`, borderRight: `${2 * u}px solid ${withAlpha(BP.line, 0.5)}`}}>SHEET</div>
        <div style={{padding: `${4 * u}px ${14 * u}px`, fontVariantNumeric: 'tabular-nums'}}>{String(sheet).padStart(2, '0')}/{String(scenes.length).padStart(2, '0')}</div>
      </div>
      <div style={{position: 'absolute', left: 40 * u, top: 200 * u, fontFamily: HAND, fontSize: 22 * u, color: withAlpha(BP.line, 0.35), transform: 'rotate(-90deg)', transformOrigin: 'left top', whiteSpace: 'nowrap'}}>{`REV ${Math.floor(frame / fps / 10) + 1} · NOT TO SCALE`}</div>
    </AbsoluteFill>
  );
};

// a line of handwriting whose emphasis words get underlined (or circled) as they are said
const Hand: React.FC<{text: string; scene: SceneProps['scene']; size: number; width: number; color?: string; align?: 'left' | 'center'; at?: number}> = ({text, scene, size, width, color = BP.line, align = 'left', at = 0}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words = text.split(/\s+/).filter(Boolean);
  const hits = wordHits(text, scene, fps);
  const em = emphasisSet(scene);
  return (
    <div style={{fontFamily: HAND, fontSize: size, lineHeight: 1.2, color, width, display: 'flex', flexWrap: 'wrap', columnGap: size * 0.28, justifyContent: align === 'center' ? 'center' : 'flex-start'}}>
      {words.map((w, i) => {
        const k = rise(frame, Math.min(at + i * 2, hits[i] - 6), 6);
        const isEm = em.has(norm(w));
        const draw = isEm ? rise(frame, hits[i], 10) : 0;
        const wpx = w.length * size * 0.46;
        return (
          <span key={i} style={{position: 'relative', display: 'inline-block', opacity: 0.25 + 0.75 * k, color: isEm ? ACC : undefined, transform: `translateY(${-6 * pulse(frame, hits[i], 6) * size / 60}px)`}}>
            {w}
            {isEm ? (
              <svg style={{position: 'absolute', left: -size * 0.1, top: size * 0.9, overflow: 'visible'}} width={wpx} height={size * 0.3}>
                <Drawn d={roughLine(0, size * 0.1, wpx + size * 0.2, size * 0.04, i + 3, size * 0.08)} k={draw} stroke={ACC} width={size * 0.07} />
              </svg>
            ) : null}
          </span>
        );
      })}
    </div>
  );
};

const Label: React.FC<{text: string; u: number; k?: number}> = ({text, u, k = 1}) => (
  <div style={{fontFamily: HAND, fontSize: 46 * u, color: withAlpha(BP.line, 0.8), letterSpacing: 1.5 * u, opacity: k, lineHeight: 1.1}}>{text.toUpperCase()}</div>
);

// ---- hook: one big handwritten question, boxed by a drawn frame. Readable on frame 0.
const Hook: React.FC<SceneProps> = ({scene, layout}) => {
  const frame = useCurrentFrame();
  const {u, content} = layout;
  const heading = scene.heading || scene.narration;
  const size = fitFont(heading, 130 * u, 64 * u, content.width - 100 * u, content.height * 0.55, 1.2, 0.46);
  const w = content.width - 20 * u, h = content.height * 0.7;
  return (
    <div style={{position: 'absolute', left: content.left + 10 * u, top: content.top + content.height * 0.12, width: w, height: h}}>
      <svg width={w} height={h} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <Drawn d={roughRect(6 * u, 6 * u, w - 12 * u, h - 12 * u, 7, 10 * u)} k={0.55 + 0.45 * rise(frame, 0, 18)} stroke={BP.line} width={4 * u} />
        <Drawn d={roughLine(w * 0.08, h - 2 * u, w * 0.92, h + 8 * u, 9, 6 * u)} k={rise(frame, 6, 20)} stroke={ACC} width={6 * u} />
      </svg>
      <div style={{position: 'absolute', inset: 50 * u, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 30 * u}}>
        <Label text="problem 01" u={u} />
        <Hand text={heading} scene={scene} size={size} width={w - 100 * u} at={-20} />
      </div>
    </div>
  );
};

// ---- text: a note in a drawn box, with the heading as a label
const Text: React.FC<SceneProps> = ({scene, layout}) => {
  const frame = useCurrentFrame();
  const {u, content} = layout;
  const body = scene.text || scene.narration;
  const size = fitFont(body, 84 * u, 44 * u, content.width - 120 * u, content.height * 0.55, 1.2, 0.46);
  const w = content.width - 20 * u, h = Math.min(content.height * 0.8, 200 * u + (size * 1.2) * Math.ceil(body.length * size * 0.46 / (w - 120 * u)));
  return (
    <div style={{position: 'absolute', left: content.left + 10 * u, top: content.top + (content.height - h) / 2, width: w, height: h}}>
      <svg width={w} height={h} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <Drawn d={roughRect(4 * u, 4 * u, w - 8 * u, h - 8 * u, 11, 8 * u)} k={rise(frame, 0, 16)} stroke={BP.line} width={3.5 * u} />
      </svg>
      <div style={{position: 'absolute', inset: 56 * u, display: 'flex', flexDirection: 'column', gap: 26 * u}}>
        {scene.heading ? <Label text={scene.heading} u={u} k={rise(frame, 4, 10)} /> : null}
        <Hand text={body} scene={scene} size={size} width={w - 112 * u} />
      </div>
    </div>
  );
};

// ---- flow: boxes drawn in a zig-zag, arrows drawn between them as each node is said
const Flow: React.FC<SceneProps> = ({scene, layout}) => {
  const frame = useCurrentFrame();
  const {u, content} = layout;
  const nodes = (scene.nodes || []).slice(0, 6);
  const edges = (scene.edges && scene.edges.length ? scene.edges : nodes.slice(1).map((_, i) => [i, i + 1] as [number, number])).filter(([a, b]) => a < nodes.length && b < nodes.length && a !== b);
  const cues = useCueFrames(scene, nodes);
  const top = scene.heading ? 90 * u : 0;
  const n = Math.max(1, nodes.length);
  const rowH = (content.height - top) / n;
  const bw = content.width * 0.56, bh = Math.min(130 * u, rowH * 0.62);
  const pos = nodes.map((_, i) => ({x: (i % 2 ? content.width - bw / 2 - 20 * u : bw / 2 + 20 * u), y: top + rowH * (i + 0.5)}));
  return (
    <div style={{position: 'absolute', left: content.left, top: content.top, width: content.width, height: content.height}}>
      {scene.heading ? <Label text={scene.heading} u={u} k={rise(frame, 0, 10)} /> : null}
      <svg width={content.width} height={content.height} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        {edges.map(([a, b], k) => {
          const A = pos[a], B = pos[b];
          const down = B.y > A.y;
          const y1 = A.y + (down ? bh / 2 : -bh / 2), y2 = B.y + (down ? -bh / 2 : bh / 2);
          const x1 = A.x + (B.x - A.x) * 0.25, x2 = B.x - (B.x - A.x) * 0.25;
          const kk = rise(frame, Math.max(cues[a], cues[b]) - 2, 12);
          return (
            <g key={k}>
              <Drawn d={roughLine(x1, y1 + 6 * u, x2, y2 - 6 * u, k + 20, 22 * u)} k={kk} stroke={BP.line} width={4 * u} />
              <Drawn d={arrowHead(x1, y1, x2, y2 - 6 * u, 22 * u)} k={kk > 0.9 ? 1 : 0} stroke={BP.line} width={4 * u} />
            </g>
          );
        })}
        {nodes.map((_, i) => <Drawn key={i} d={roughRect(pos[i].x - bw / 2, pos[i].y - bh / 2, bw, bh, i + 40, 7 * u)} k={rise(frame, cues[i] - 4, 14)} stroke={i === 0 ? ACC : BP.line} width={4 * u} />)}
      </svg>
      {nodes.map((t, i) => (
        <div key={i} style={{position: 'absolute', left: pos[i].x - bw / 2, top: pos[i].y - bh / 2, width: bw, height: bh, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: HAND, fontSize: fitFont(t, 54 * u, 28 * u, bw - 40 * u, bh - 20 * u, 1.1, 0.46), color: BP.line, opacity: rise(frame, cues[i], 8), lineHeight: 1.1}}>{t}</div>
      ))}
    </div>
  );
};

// ---- steps / bullets / takeaway: a handwritten checklist, each line ticked as it is said
const List: React.FC<SceneProps> = ({scene, layout}) => {
  const frame = useCurrentFrame();
  const {u, content} = layout;
  const list = items(scene).slice(0, 6);
  const cues = useCueFrames(scene, list);
  const size = Math.min(...list.map((t) => fitFont(t, 66 * u, 36 * u, content.width - 150 * u, (content.height - 120 * u) / Math.max(1, list.length) - 30 * u, 1.15, 0.46)), 66 * u);
  const numbered = scene.type === 'steps';
  return (
    <div style={{position: 'absolute', left: content.left + 10 * u, top: content.top + 20 * u, width: content.width - 20 * u, height: content.height - 20 * u, display: 'flex', flexDirection: 'column', gap: 30 * u}}>
      {scene.heading ? <Hand text={scene.heading} scene={scene} size={72 * u} width={content.width - 20 * u} color={ACC} at={-20} /> : null}
      <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 30 * u}}>
        {list.map((t, i) => {
          const k = rise(frame, cues[i], 10);
          const tick = rise(frame, cues[i] + 6, 10);
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 30 * u, opacity: 0.2 + 0.8 * k}}>
              <svg width={70 * u} height={70 * u} style={{flexShrink: 0, overflow: 'visible'}}>
                <Drawn d={numbered ? roughCircle(35 * u, 35 * u, 30 * u, 28 * u, i + 5) : roughRect(6 * u, 6 * u, 58 * u, 58 * u, i + 5, 4 * u)} k={k} stroke={BP.line} width={3.5 * u} />
                <Drawn d={`M${14 * u} ${36 * u} L${30 * u} ${54 * u} L${64 * u} ${8 * u}`} k={tick} stroke={ACC} width={7 * u} />
              </svg>
              <div style={{fontFamily: HAND, fontSize: size, color: BP.line, lineHeight: 1.15}}>{numbered ? <span style={{color: withAlpha(BP.line, 0.6)}}>{i + 1}. </span> : null}{t}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ---- compare: two columns split by a drawn line, a big "vs" in the middle
const Compare: React.FC<SceneProps> = ({scene, layout}) => {
  const frame = useCurrentFrame();
  const {u, content} = layout;
  const L = scene.left || {title: '', points: []}, R = scene.right || {title: '', points: []};
  const cues = useCueFrames(scene, [L.title, ...L.points, R.title, ...R.points]);
  const colW = content.width / 2 - 40 * u;
  const all = [...L.points, ...R.points];
  const size = Math.min(...all.map((t) => fitFont(t, 50 * u, 30 * u, colW - 20 * u, 150 * u, 1.15, 0.46)), 50 * u);
  const col = (side: typeof L, c0: number, x: number, color: string) => (
    <div style={{position: 'absolute', left: x, top: 230 * u, width: colW, display: 'flex', flexDirection: 'column', gap: 26 * u}}>
      <div style={{fontFamily: HAND, fontSize: 70 * u, color, opacity: rise(frame, cues[c0], 8), textAlign: 'center'}}>{side.title}</div>
      {side.points.map((p, i) => <div key={i} style={{fontFamily: HAND, fontSize: size, color: BP.line, opacity: rise(frame, cues[c0 + 1 + i], 8), lineHeight: 1.15}}>– {p}</div>)}
    </div>
  );
  return (
    <div style={{position: 'absolute', left: content.left, top: content.top, width: content.width, height: content.height}}>
      {scene.heading ? <Label text={scene.heading} u={u} k={rise(frame, 0, 10)} /> : null}
      <svg width={content.width} height={content.height} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <Drawn d={roughLine(content.width / 2, 230 * u, content.width / 2 + 6 * u, content.height - 20 * u, 3, 14 * u)} k={rise(frame, 2, 18)} stroke={withAlpha(BP.line, 0.6)} width={3 * u} />
        <Drawn d={roughCircle(content.width / 2, 170 * u, 46 * u, 40 * u, 4)} k={rise(frame, 8, 14)} stroke={ACC} width={4 * u} />
      </svg>
      <div style={{position: 'absolute', left: content.width / 2 - 40 * u, top: 140 * u, width: 80 * u, textAlign: 'center', fontFamily: HAND, fontSize: 48 * u, color: ACC}}>vs</div>
      {col(L, 0, 10 * u, BP.red)}
      {col(R, 1 + L.points.length, content.width / 2 + 30 * u, '#86efac')}
    </div>
  );
};

// ---- stat: a big number circled twice, the label written underneath with an arrow
const Stat: React.FC<SceneProps> = ({scene, layout}) => {
  const frame = useCurrentFrame();
  const {u, content} = layout;
  const [cue] = useCueFrames(scene, [scene.value || '']);
  const v = String(scene.value || '');
  const size = fitFont(v, 240 * u, 90 * u, content.width * 0.8, 260 * u, 1, 0.5);
  const cx = content.width / 2, cy = content.height * 0.38;
  const rx = Math.min(content.width * 0.48, v.length * size * 0.3 + 70 * u), ry = size * 0.75;
  return (
    <div style={{position: 'absolute', left: content.left, top: content.top, width: content.width, height: content.height}}>
      {scene.heading ? <Label text={scene.heading} u={u} k={rise(frame, 0, 10)} /> : null}
      <svg width={content.width} height={content.height} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <Drawn d={roughCircle(cx, cy, rx, ry, 2)} k={rise(frame, cue + 4, 14)} stroke={ACC} width={6 * u} />
        <Drawn d={roughCircle(cx + 6 * u, cy - 4 * u, rx * 1.04, ry * 0.96, 8)} k={rise(frame, cue + 12, 14)} stroke={ACC} width={3 * u} opacity={0.6} />
        <Drawn d={roughLine(cx - rx * 0.3, cy + ry + 20 * u, cx - rx * 0.5, cy + ry + 110 * u, 5, 12 * u)} k={rise(frame, cue + 18, 10)} stroke={BP.line} width={4 * u} />
      </svg>
      <div style={{position: 'absolute', left: 0, width: content.width, top: cy - size * 0.55, textAlign: 'center', fontFamily: HAND, fontWeight: WEIGHT.bold, fontSize: size, lineHeight: 1.1, color: BP.line, transform: `scale(${0.85 + 0.15 * rise(frame, cue, 10)})`, opacity: rise(frame, cue - 4, 6)}}>{v}</div>
      {scene.label ? <div style={{position: 'absolute', left: 40 * u, right: 40 * u, top: cy + ry + 120 * u, textAlign: 'center', fontFamily: HAND, fontSize: fitFont(scene.label, 64 * u, 34 * u, content.width - 80 * u, 160 * u, 1.15, 0.46), color: BP.line, opacity: rise(frame, cue + 20, 10)}}>{scene.label}</div> : null}
      {scene.note ? <div style={{position: 'absolute', left: 40 * u, right: 40 * u, bottom: 20 * u, textAlign: 'center', fontFamily: HAND, fontSize: 34 * u, color: withAlpha(BP.line, 0.6)}}>{scene.note}</div> : null}
    </div>
  );
};

// dashed pencil line from one sheet to the next: the camera travels along it
const Connector: NonNullable<Look['Connector']> = ({from, to, k, u}) => (
  <Drawn d={roughLine(from.x, from.y, to.x, to.y, Math.round(from.x) % 97, 60 * u)} k={k} stroke={withAlpha(BP.line, 0.45)} width={4 * u} dash={`${18 * u} ${14 * u}`} />
);

export const blueprintLook: Look = {
  id: 'blueprint',
  Background,
  scenes: {hook: Hook, text: Text, flow: Flow, steps: List, bullets: List, takeaway: List, compare: Compare, stat: Stat},
  caption: 'marker',
  camera: 'pan',
  accent: ACC,
  Connector,
};
