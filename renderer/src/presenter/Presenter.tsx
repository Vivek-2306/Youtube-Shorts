// PRESENTER: "Bit", the channel's own pixel-art robot host (an original character, drawn in code: no image files).
// It stands at the bottom-left of the content area, on the caption line, and reacts to the video:
//   talks   its screen-face mouth follows the narration, syllable by syllable, shaped by the vowel
//   waves   at the start of the hook and in the outro
//   points  up at the card when a new stage/scene opens
//   thumbs  up as a stage finishes (the flow map ticks it), with happy eyes
//   wow     big eyes when a number lands (stat scenes)
// Idle: a one-pixel bob, blinks, a blinking antenna light. The last frames return to the first pose, so the loop holds.
import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import type {Layout} from '../layout';
import type {Scene} from '../types';

export type Pose = 'idle' | 'wave' | 'point' | 'thumbs';
export type Eyes = 'open' | 'blink' | 'happy' | 'wow' | 'side';
export type Mouth = 'closed' | 'smile' | 'o' | 'open' | 'wide';

// ---- palette (original): warm amber body, teal screen glow
const PAL = {
  line: '#0b1a1e', body: '#ffb547', shade: '#e0861b', light: '#ffe3a8', metal: '#8aa3a8', metalD: '#5d7479',
  screen: '#0f2328', glow: '#5eead4', glowD: '#2a9d8f', led: '#ff5d73', panel: '#ffd27a',
};
export const GRID_W = 36, GRID_H = 40;

type Cells = Map<string, string>;
const put = (m: Cells, x: number, y: number, c: string) => { if (x >= 0 && y >= 0 && x < GRID_W && y < GRID_H) m.set(x + ',' + y, c); };
const rect = (m: Cells, x: number, y: number, w: number, h: number, c: string) => { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) put(m, x + i, y + j, c); };
// a 2-pixel-thick stair-step line (arms)
const line = (m: Cells, x0: number, y0: number, x1: number, y1: number, c: string) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let k = 0; k <= n; k++) { const x = Math.round(x0 + ((x1 - x0) * k) / n), y = Math.round(y0 + ((y1 - y0) * k) / n); rect(m, x, y, 2, 2, c); }
};

/** Build the sprite for one moment: a map of cell -> colour, outlined. */
export const sprite = (pose: Pose, eyes: Eyes, mouth: Mouth, opts: {led?: boolean; wave?: number} = {}): Cells => {
  const m: Cells = new Map();
  // antenna
  rect(m, 15, 3, 2, 2, PAL.metal);
  rect(m, 14, 0, 4, 3, opts.led === false ? '#7a2b36' : PAL.led);
  put(m, 14, 0, PAL.line); put(m, 17, 0, PAL.line);   // round the ball
  // ears
  rect(m, 4, 10, 2, 5, PAL.metal); rect(m, 26, 10, 2, 5, PAL.metal);
  // head (rounded corners), shade on the right, light on the top-left
  rect(m, 6, 5, 20, 16, PAL.body);
  for (const [x, y] of [[6, 5], [25, 5], [6, 20], [25, 20]]) m.delete(x + ',' + y);
  rect(m, 23, 6, 2, 14, PAL.shade);
  rect(m, 7, 6, 6, 1, PAL.light); rect(m, 7, 7, 1, 3, PAL.light);
  // screen face
  rect(m, 9, 8, 14, 10, PAL.screen);
  for (const [x, y] of [[9, 8], [22, 8], [9, 17], [22, 17]]) put(m, x, y, PAL.body);
  // eyes (left eye at x 11-12, right at 19-20)
  const eye = (x: number) => {
    if (eyes === 'blink') rect(m, x, 12, 2, 1, PAL.glow);
    else if (eyes === 'happy') { put(m, x - 1, 12, PAL.glow); rect(m, x, 11, 2, 1, PAL.glow); put(m, x + 2, 12, PAL.glow); }
    else if (eyes === 'wow') { rect(m, x - 1, 10, 4, 4, PAL.glow); rect(m, x, 11, 2, 2, PAL.screen); }
    else if (eyes === 'side') rect(m, x + 1, 10, 2, 3, PAL.glow);
    else rect(m, x, 10, 2, 3, PAL.glow);
  };
  eye(11); eye(19);
  // mouth (centre x 15-16, rows 14-16)
  if (mouth === 'closed') rect(m, 13, 15, 6, 1, PAL.glow);
  else if (mouth === 'smile') { put(m, 12, 14, PAL.glow); rect(m, 13, 15, 6, 1, PAL.glow); put(m, 19, 14, PAL.glow); }
  else if (mouth === 'o') { rect(m, 14, 14, 4, 3, PAL.glow); rect(m, 15, 15, 2, 1, PAL.glowD); }
  else if (mouth === 'open') { rect(m, 13, 14, 6, 3, PAL.glow); rect(m, 14, 15, 4, 1, PAL.glowD); }
  else rect(m, 12, 14, 8, 2, PAL.glow);
  // neck + body + chest panel with three lights
  rect(m, 14, 21, 4, 2, PAL.metal);
  rect(m, 9, 23, 14, 11, PAL.body);
  m.delete('9,33'); m.delete('22,33');
  rect(m, 20, 24, 2, 9, PAL.shade);
  rect(m, 12, 25, 8, 4, PAL.panel);
  put(m, 13, 26, PAL.led); put(m, 15, 26, PAL.glow); put(m, 17, 26, '#ffffff');
  rect(m, 12, 30, 8, 1, PAL.shade);
  // legs + feet
  rect(m, 11, 34, 3, 3, PAL.metal); rect(m, 18, 34, 3, 3, PAL.metal);
  rect(m, 10, 37, 5, 2, PAL.metalD); rect(m, 17, 37, 5, 2, PAL.metalD);
  // left arm: always down (hand on the side)
  rect(m, 6, 24, 2, 7, PAL.metal); rect(m, 4, 31, 4, 3, PAL.body);
  // right arm by pose
  if (pose === 'idle') { rect(m, 24, 24, 2, 7, PAL.metal); rect(m, 24, 31, 4, 3, PAL.body); }
  else if (pose === 'point') {   // up and to the right, at the card
    line(m, 23, 24, 30, 17, PAL.metal);
    rect(m, 30, 13, 4, 4, PAL.body); rect(m, 31, 10, 2, 3, PAL.body);   // hand + finger
  } else if (pose === 'wave') {  // forearm up; the hand swings between two columns
    const sw = (opts.wave || 0) > 0 ? 1 : 0;
    line(m, 23, 24, 29, 21, PAL.metal);
    line(m, 29, 21, 29 + sw, 14, PAL.metal);
    rect(m, 28 + sw, 10, 4, 4, PAL.body); rect(m, 28 + sw, 9, 1, 1, PAL.body); rect(m, 30 + sw, 9, 1, 1, PAL.body);
  } else {                        // thumbs up in front of the body
    line(m, 24, 25, 27, 28, PAL.metal);
    rect(m, 27, 25, 4, 4, PAL.body); rect(m, 28, 21, 2, 4, PAL.body);
  }
  // outline: every empty cell that touches a filled one
  const out: [number, number][] = [];
  for (const k of m.keys()) {
    const [x, y] = k.split(',').map(Number);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!m.has(x + dx + ',' + (y + dy))) out.push([x + dx, y + dy]);
  }
  for (const [x, y] of out) put(m, x, y, PAL.line);
  return m;
};

/** Draw a sprite as crisp SVG squares (px = size of one pixel). */
export const Sprite: React.FC<{cells: Cells; px: number}> = ({cells, px}) => (
  <svg width={GRID_W * px} height={GRID_H * px} viewBox={`0 0 ${GRID_W} ${GRID_H}`} shapeRendering="crispEdges" style={{display: 'block', overflow: 'visible'}}>
    {[...cells].map(([k, c]) => { const [x, y] = k.split(','); return <rect key={k} x={x} y={y} width={1.02} height={1.02} fill={c} />; })}
  </svg>
);

// ---- what Bit does at a frame
const syllables = (w: string) => Math.max(1, (w.toLowerCase().match(/[aeiouy]+/g) || []).length);
const vowelAt = (w: string, k: number) => ((w.toLowerCase().match(/[aeiouy]+/g) || [])[k] || 'a')[0];

/** The mouth for scene-relative seconds t, from the word timings. */
export const mouthAt = (s: Scene, t: number): Mouth => {
  const w = s.words.find((x) => t >= x.start && t < x.end);
  if (!w) return 'closed';
  const n = syllables(w.text);
  const ph = ((t - w.start) / Math.max(0.05, w.end - w.start)) * n;
  const k = Math.min(n - 1, Math.floor(ph));
  const fr = ph - Math.floor(ph);
  if (fr < 0.12 || fr > 0.82) return 'closed';   // lips meet between syllables
  const v = vowelAt(w.text, k);
  return v === 'o' || v === 'u' ? 'o' : v === 'e' || v === 'i' || v === 'y' ? 'wide' : 'open';
};

export type BitState = {pose: Pose; eyes: Eyes; mouth: Mouth; wave: number; led: boolean; bob: number};

export const stateAt = (frame: number, fps: number, scenes: Scene[], starts: number[], total: number): BitState => {
  let i = 0;
  for (let k = 0; k < starts.length; k++) if (frame >= starts[k]) i = k;
  const s = scenes[i];
  const f = frame - starts[i];
  const t = (f - s.audioOffsetFrames) / fps;
  const end = s.durationFrames;
  const tail = total - frame;   // frames left in the video
  const sec = (x: number) => Math.round(x * fps);
  let pose: Pose = 'idle';
  let eyes: Eyes = 'open';
  if (s.type === 'hook') { if (f >= sec(0.25) && f < sec(1.6)) pose = 'wave'; }
  else if (s.type === 'outro') { if (f >= sec(0.3) && f < sec(1.7) && tail > sec(1)) { pose = 'wave'; eyes = 'happy'; } }
  else {
    if (f >= sec(0.15) && f < sec(1.3)) { pose = 'point'; eyes = 'side'; }
    if (s.type === 'stat' && f >= sec(0.15) && f < sec(1.6)) { pose = 'idle'; eyes = 'wow'; }
    if (f >= end - sec(0.7) && f < end - sec(0.1)) { pose = 'thumbs'; eyes = 'happy'; }
  }
  // blink every ~2.8 s (not while happy or amazed); never in the loop's last frames, so the end matches the start
  if (eyes === 'open' && frame % sec(2.8) < 4 && frame > 8 && tail > 12) eyes = 'blink';
  let mouth = mouthAt(s, t);
  if (mouth === 'closed' && (eyes === 'happy' || pose === 'thumbs')) mouth = 'smile';
  if (tail <= 12) { pose = 'idle'; eyes = 'open'; mouth = 'closed'; }
  return {pose, eyes, mouth, wave: Math.floor(frame / 5) % 2, led: Math.floor(frame / 20) % 3 !== 2 || tail <= 12, bob: tail <= 12 ? 0 : Math.floor(frame / 16) % 2};
};

/** Where Bit stands: the left end of the caption band (captions move right by PRESENTER_ROOM), never over the content. */
export const PRESENTER_ROOM = 175;   // * u
export const presenterBox = (layout: Layout) => {
  const px = Math.round(6 * layout.u);
  const c = layout.caption;
  return {px, left: c.left - 34 * layout.u, top: c.top + c.height - GRID_H * px + 6 * layout.u};
};
/** The caption box with room for Bit on the left. */
export const captionBoxWith = (layout: Layout) => ({...layout.caption, left: layout.caption.left + PRESENTER_ROOM * layout.u, width: layout.caption.width - PRESENTER_ROOM * layout.u});

export const Presenter: React.FC<{scenes: Scene[]; starts: number[]; total: number; layout: Layout}> = ({scenes, starts, total, layout}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (layout.orientation !== 'portrait' || !scenes.length) return null;
  const st = stateAt(frame, fps, scenes, starts, total);
  const {px, left, top} = presenterBox(layout);
  return (
    <div style={{position: 'absolute', left, top: top + st.bob * px, filter: `drop-shadow(0 ${px}px 0 rgba(0,0,0,.35))`}}>
      <div style={{position: 'absolute', left: 8 * px, top: (GRID_H - 1) * px - st.bob * px, width: 16 * px, height: 2 * px, borderRadius: 99, background: 'rgba(0,0,0,.35)'}} />
      <Sprite cells={sprite(st.pose, st.eyes, st.mouth, {led: st.led, wave: st.wave})} px={px} />
    </div>
  );
};
