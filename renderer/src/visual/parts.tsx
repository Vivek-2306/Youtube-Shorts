// Shared building blocks for visual components: cells, pointers, nodes, packets, step caption.
import React from 'react';
import {Easing, interpolate} from 'remotion';
import {COLORS, FONT, MONO, RADIUS, WEIGHT, withAlpha} from '../theme';
import type {Step} from './sims';

export type Box = {left: number; top: number; width: number; height: number};

/** Everything a visual component needs. Coordinates are local to the stage (0,0 = stage top-left). */
export type VisualProps = {
  props: Record<string, any>;
  steps: Step[];
  i: number; // current step (-1 = before the first step: structure only)
  p: number; // 0..1 progress into the current step's transition
  W: number;
  H: number;
  u: number;
  accent: string;
  portrait: boolean;
  enter: number; // 0..1 entrance
  q: number; // 0..1 progress through the whole current step (until the next one starts)
  frame: number;
  fps: number;
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => Easing.inOut(Easing.cubic)(Math.max(0, Math.min(1, t)));
export const pop = (t: number) => interpolate(t, [0, 0.6, 1], [0, 1.08, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

/** previous and current step (null before step 0) */
export const pair = (steps: Step[], i: number) => ({prev: i > 0 ? steps[i - 1] : null, cur: i >= 0 ? steps[i] : null});

export type CellState = 'idle' | 'dim' | 'active' | 'good' | 'bad' | 'window';

export const Cell: React.FC<{x: number; y: number; w: number; h?: number; value: React.ReactNode; state: CellState; accent: string; u: number; scale?: number; opacity?: number; font?: number}> = ({
  x, y, w, h, value, state, accent, u, scale = 1, opacity = 1, font,
}) => {
  const hh = h ?? w;
  const c = {
    idle: {bg: COLORS.surfaceStrong, bd: COLORS.border, fg: COLORS.text},
    dim: {bg: 'rgba(255,255,255,0.02)', bd: 'rgba(255,255,255,0.05)', fg: withAlpha(COLORS.textDim, 0.45)},
    active: {bg: withAlpha(accent, 0.22), bd: accent, fg: COLORS.text},
    good: {bg: withAlpha(COLORS.good, 0.25), bd: COLORS.good, fg: COLORS.text},
    bad: {bg: withAlpha(COLORS.bad, 0.2), bd: COLORS.bad, fg: COLORS.text},
    window: {bg: withAlpha(COLORS.accent2, 0.16), bd: withAlpha(COLORS.accent2, 0.8), fg: COLORS.text},
  }[state];
  return (
    <div
      style={{
        position: 'absolute',
        left: x - w / 2,
        top: y - hh / 2,
        width: w,
        height: hh,
        borderRadius: Math.min(RADIUS.sm * u, w * 0.22),
        background: c.bg,
        border: `${Math.max(2, 3 * u)}px solid ${c.bd}`,
        color: c.fg,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: MONO,
        fontWeight: WEIGHT.bold,
        fontSize: font ?? Math.min(w * 0.42, hh * 0.5),
        transform: `scale(${scale})`,
        opacity,
        boxShadow: state === 'active' || state === 'good' ? `0 0 ${24 * u}px ${withAlpha(state === 'good' ? COLORS.good : accent, 0.35)}` : 'none',
      }}
    >
      {value}
    </div>
  );
};

/** Labelled arrow pointing at (x, y). `below` = the tag sits under the point and points up. */
export const Pointer: React.FC<{x: number; y: number; label: string; color: string; u: number; below?: boolean; opacity?: number}> = ({
  x, y, label, color, u, below = true, opacity = 1,
}) => {
  const size = 30 * u;
  return (
    <div style={{position: 'absolute', left: x, top: y, opacity, transform: `translate(-50%, ${below ? '0' : '-100%'})`, display: 'flex', flexDirection: below ? 'column' : 'column-reverse', alignItems: 'center'}}>
      <svg width={size} height={size * 0.7} viewBox="0 0 30 21" style={{transform: below ? 'none' : 'rotate(180deg)'}}>
        <path d="M15 2 L27 19 L3 19 Z" fill={color} />
      </svg>
      <div style={{marginTop: below ? 4 * u : 0, marginBottom: below ? 0 : 4 * u, padding: `${4 * u}px ${12 * u}px`, borderRadius: RADIUS.pill, background: color, color: '#0b1020', fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 26 * u, whiteSpace: 'nowrap'}}>
        {label}
      </div>
    </div>
  );
};

export const Label: React.FC<{x: number; y: number; text: React.ReactNode; size: number; color?: string; weight?: number; align?: 'center' | 'left' | 'right'; mono?: boolean; opacity?: number}> = ({
  x, y, text, size, color = COLORS.textDim, weight = WEIGHT.semibold, align = 'center', mono = false, opacity = 1,
}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      transform: `translate(${align === 'center' ? '-50%' : align === 'right' ? '-100%' : '0'}, -50%)`,
      fontFamily: mono ? MONO : FONT,
      fontWeight: weight,
      fontSize: size,
      color,
      whiteSpace: 'nowrap',
      opacity,
    }}
  >
    {text}
  </div>
);

/** Caption pill under the visual: what the current step is doing. Cross-fades on each step. */
export const StepCaption: React.FC<{text: string; prevText: string; p: number; box: Box; u: number; accent: string; enter: number}> = ({text, prevText, p, box, u, accent, enter}) => {
  const tIn = interpolate(p, [0, 0.35], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const one = (t: string, o: number, dy: number) =>
    t ? (
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: `translate(-50%, calc(-50% + ${dy}px))`,
          opacity: o,
          maxWidth: box.width,
          padding: `${14 * u}px ${30 * u}px`,
          borderRadius: RADIUS.pill,
          background: 'rgba(8,12,24,0.78)',
          border: `${2 * u}px solid ${withAlpha(accent, 0.45)}`,
          color: COLORS.text,
          fontFamily: FONT,
          fontWeight: WEIGHT.bold,
          fontSize: 34 * u,
          lineHeight: 1.2,
          textAlign: 'center',
          whiteSpace: 'normal',
          width: 'max-content',
        }}
      >
        {t}
      </div>
    ) : null;
  return (
    <div style={{position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height, opacity: enter}}>
      {prevText && prevText !== text && tIn < 0.5 ? one(prevText, 1 - tIn * 2, -12 * u * tIn) : null}
      {one(text, prevText && prevText !== text ? Math.max(0, tIn * 2 - 1) : 1, prevText && prevText !== text ? 12 * u * (1 - tIn) : 0)}
    </div>
  );
};

// ---------------------------------------------------------------- architecture icons (24x24 line icons)
const ICONS: Record<string, React.ReactNode> = {
  client: (<><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>),
  user: (<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>),
  cdn: (<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>),
  gateway: (<><path d="M4 21V9l8-6 8 6v12" /><path d="M9 21v-6h6v6" /></>),
  lb: (<><circle cx="5" cy="12" r="2" /><path d="M7 12h4M11 12l6-6M11 12l6 6M11 12h6" /><circle cx="19" cy="6" r="1.5" /><circle cx="19" cy="12" r="1.5" /><circle cx="19" cy="18" r="1.5" /></>),
  service: (<><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M9 9h6v6H9z" /></>),
  cache: (<path d="M13 2 4 14h7l-1 8 9-12h-7z" />),
  db: (<><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></>),
  replica: (<><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" /><path d="M9 13l2 2 4-4" /></>),
  queue: (<><rect x="3" y="7" width="4" height="10" rx="1" /><rect x="10" y="7" width="4" height="10" rx="1" /><rect x="17" y="7" width="4" height="10" rx="1" /></>),
  worker: (<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" /></>),
  auth: (<><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>),
  shard: (<><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M12 8v14" /></>),
  external: (<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z" />),
  llm: (<><path d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4z" /><path d="M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" /></>),
  vector: (<><circle cx="6" cy="7" r="1.6" /><circle cx="17" cy="5" r="1.6" /><circle cx="9" cy="16" r="1.6" /><circle cx="18" cy="17" r="1.6" /><circle cx="13" cy="11" r="2.2" /><path d="M13 11 6 7M13 11l4-6M13 11l-4 5" /></>),
  doc: (<><path d="M6 2h9l5 5v15H6z" /><path d="M14 2v6h6M9 13h8M9 17h6" /></>),
  dns: (<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /><path d="M16 16l5 5" /></>),
};
export const KindIcon: React.FC<{kind: string; size: number; color: string}> = ({kind, size, color}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    {ICONS[kind] || ICONS.service}
  </svg>
);

/** A dot travelling from (x1,y1) to (x2,y2), with an optional label riding along. */
export const Packet: React.FC<{x1: number; y1: number; x2: number; y2: number; t: number; color: string; u: number; label?: string}> = ({x1, y1, x2, y2, t, color, u, label}) => {
  const e = ease(t);
  const x = lerp(x1, x2, e), y = lerp(y1, y2, e);
  const o = interpolate(t, [0, 0.08, 0.9, 1], [0, 1, 1, 0.0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const r = 13 * u;
  return (
    <>
      {[0.12, 0.06].map((lag, k) => {
        const e2 = ease(Math.max(0, t - lag));
        return <div key={k} style={{position: 'absolute', left: lerp(x1, x2, e2) - r * (0.7 - k * 0.2), top: lerp(y1, y2, e2) - r * (0.7 - k * 0.2), width: r * (1.4 - k * 0.4), height: r * (1.4 - k * 0.4), borderRadius: '50%', background: color, opacity: o * (0.18 + k * 0.17)}} />;
      })}
      <div style={{position: 'absolute', left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderRadius: '50%', background: color, opacity: o, boxShadow: `0 0 ${18 * u}px ${color}`}} />
      {label ? (
        <div style={{position: 'absolute', left: x, top: y - r - 10 * u, transform: 'translate(-50%, -100%)', opacity: o, padding: `${3 * u}px ${12 * u}px`, borderRadius: RADIUS.pill, background: 'rgba(8,12,24,0.9)', border: `${1.5 * u}px solid ${color}`, color: COLORS.text, fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: 22 * u, whiteSpace: 'nowrap'}}>
          {label}
        </div>
      ) : null}
    </>
  );
};
