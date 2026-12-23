// Drawing helpers shared by the looks: hand-drawn (slightly wobbly) shapes that draw themselves, and isometric blocks.
// Everything is deterministic (seeded), so a re-render gives the same frames.
import React from 'react';
import {hash01} from '../motion';

const j = (seed: number, k: number, amt: number) => (hash01(seed * 31 + k) - 0.5) * 2 * amt;

/** A rectangle drawn by hand: corners overshoot a little and edges bow. */
export const roughRect = (x: number, y: number, w: number, h: number, seed = 1, wob = 6) => {
  const p = (k: number) => j(seed, k, wob);
  return [
    `M${x + p(1)} ${y + p(2)}`,
    `Q${x + w / 2 + p(3)} ${y + p(4) - wob * 0.4} ${x + w + p(5)} ${y + p(6)}`,
    `Q${x + w + p(7) + wob * 0.4} ${y + h / 2 + p(8)} ${x + w + p(9)} ${y + h + p(10)}`,
    `Q${x + w / 2 + p(11)} ${y + h + p(12) + wob * 0.4} ${x + p(13)} ${y + h + p(14)}`,
    `Q${x + p(15) - wob * 0.4} ${y + h / 2 + p(16)} ${x + p(1) + wob * 0.3} ${y + p(2) - wob * 0.6}`,
  ].join(' ');
};

/** A slightly curved hand-drawn line. */
export const roughLine = (x1: number, y1: number, x2: number, y2: number, seed = 1, wob = 8) =>
  `M${x1} ${y1} Q${(x1 + x2) / 2 + j(seed, 1, wob)} ${(y1 + y2) / 2 + j(seed, 2, wob)} ${x2} ${y2}`;

/** An arrow head at (x2,y2) pointing along (x1,y1)->(x2,y2). */
export const arrowHead = (x1: number, y1: number, x2: number, y2: number, size: number) => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const p = (d: number) => `${x2 - size * Math.cos(a + d)} ${y2 - size * Math.sin(a + d)}`;
  return `M${p(0.5)} L${x2} ${y2} L${p(-0.5)}`;
};

/** A loose circle around a point (to circle a number). */
export const roughCircle = (cx: number, cy: number, rx: number, ry: number, seed = 1) => {
  const pts = Array.from({length: 13}, (_, i) => {
    const a = -0.4 + (i / 12) * Math.PI * 2.15;
    const r = 1 + j(seed, i, 0.05);
    return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r];
  });
  return pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
};

/** An SVG path that draws itself: k = 0 (nothing) .. 1 (whole path). */
export const Drawn: React.FC<{d: string; k: number; stroke: string; width: number; opacity?: number; fill?: string; dash?: string}> = ({d, k, stroke, width, opacity = 1, fill = 'none', dash}) =>
  k <= 0 ? null : (
    <path
      d={d}
      pathLength={1}
      fill={fill}
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={opacity}
      strokeDasharray={dash || 1}
      strokeDashoffset={dash ? 0 : 1 - Math.min(1, k)}
    />
  );

// ---- isometric: x to the lower right, y to the lower left, z up (screen units)
export const ISO = {cos: Math.cos(Math.PI / 6), sin: Math.sin(Math.PI / 6)};
export const iso = (x: number, y: number, z = 0) => ({sx: (x - y) * ISO.cos, sy: (x + y) * ISO.sin - z});

const shade = (hex: string, f: number) => {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(Math.max(0, Math.min(255, f > 1 ? v + (255 - v) * (f - 1) : v * f))));
  return `rgb(${c.join(',')})`;
};

/** An isometric block centred at (cx, cy) on screen: size = footprint side, h = height (grows from 0). */
export const IsoBlock: React.FC<{cx: number; cy: number; size: number; h: number; color: string; glow?: number; children?: React.ReactNode}> = ({cx, cy, size, h, color, glow = 0}) => {
  const s = size / 2;
  const P = (x: number, y: number, z: number) => { const p = iso(x, y, z); return `${(cx + p.sx).toFixed(1)},${(cy + p.sy).toFixed(1)}`; };
  const top = [P(-s, -s, h), P(s, -s, h), P(s, s, h), P(-s, s, h)].join(' ');
  const left = [P(-s, s, h), P(s, s, h), P(s, s, 0), P(-s, s, 0)].join(' ');
  const right = [P(s, -s, h), P(s, s, h), P(s, s, 0), P(s, -s, 0)].join(' ');
  return (
    <g>
      {glow > 0 ? <ellipse cx={cx} cy={cy + size * 0.05} rx={size * 1.05} ry={size * 0.6} fill={color} opacity={0.22 * glow} filter="url(#isoGlow)" /> : null}
      <polygon points={left} fill={shade(color, 0.55)} />
      <polygon points={right} fill={shade(color, 0.75)} />
      <polygon points={top} fill={shade(color, 1.18)} />
      <polyline points={[P(-s, s, h), P(s, s, h), P(s, -s, h)].join(' ')} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth={2} />
    </g>
  );
};

/** Defs every isometric SVG needs once. */
export const IsoDefs: React.FC = () => (
  <defs>
    <filter id="isoGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
  </defs>
);
