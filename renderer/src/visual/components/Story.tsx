// Story visuals: real-world props (shop, warehouse, home, bank, phone…) and something travelling between them.
// Used for the "use case" part of a video, before the technical explanation.
import React from 'react';
import {interpolate} from 'remotion';
import {COLORS, FONT, RADIUS, WEIGHT, withAlpha} from '../../theme';
import {VisualProps, ease, lerp, pair, pop} from '../parts';

const seg = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

// 48x48 line drawings
const PROP_ICONS: Record<string, React.ReactNode> = {
  user: (<><circle cx="24" cy="15" r="8" /><path d="M8 42c0-9 7-14 16-14s16 5 16 14" /></>),
  phone: (<><rect x="14" y="4" width="20" height="40" rx="4" /><path d="M21 38h6M19 9h10" /></>),
  laptop: (<><rect x="9" y="9" width="30" height="21" rx="2" /><path d="M4 37h40l-4-7H8z" /></>),
  server: (<><rect x="8" y="6" width="32" height="10" rx="2" /><rect x="8" y="19" width="32" height="10" rx="2" /><rect x="8" y="32" width="32" height="10" rx="2" /><path d="M14 11h2M14 24h2M14 37h2M26 11h8M26 24h8M26 37h8" /></>),
  database: (<><ellipse cx="24" cy="10" rx="15" ry="5" /><path d="M9 10v28c0 3 7 5 15 5s15-2 15-5V10M9 24c0 3 7 5 15 5s15-2 15-5" /></>),
  shop: (<><path d="M6 18l4-10h28l4 10" /><path d="M6 18c0 3 3 5 6 5s6-2 6-5c0 3 3 5 6 5s6-2 6-5c0 3 3 5 6 5s6-2 6-5" /><path d="M9 23v19h30V23M20 42V31h8v11" /></>),
  warehouse: (<><path d="M4 18 24 7l20 11v24H4z" /><path d="M12 42V25h24v17M12 30h24M12 35h24" /></>),
  home: (<><path d="M6 22 24 7l18 15" /><path d="M10 19v23h28V19M20 42V30h8v12" /></>),
  bank: (<><path d="M5 17 24 6l19 11z" /><path d="M9 21v15M17 21v15M31 21v15M39 21v15M5 40h38M7 36h34" /></>),
  cloud: (<path d="M14 38a9 9 0 0 1-1-18A12 12 0 0 1 36 18a9 9 0 0 1-1 20z" />),
  globe: (<><circle cx="24" cy="24" r="18" /><path d="M6 24h36M24 6c6 6 6 30 0 36M24 6c-6 6-6 30 0 36M9 14h30M9 34h30" /></>),
  office: (<><rect x="11" y="5" width="26" height="37" rx="2" /><path d="M17 12h4M27 12h4M17 19h4M27 19h4M17 26h4M27 26h4M21 42v-8h6v8" /></>),
  card: (<><rect x="5" y="11" width="38" height="26" rx="4" /><path d="M5 19h38" /><rect x="10" y="26" width="8" height="5" rx="1" /></>),
  document: (<><path d="M11 4h18l9 9v31H11z" /><path d="M29 4v9h9M17 22h15M17 29h15M17 36h10" /></>),
  robot: (<><rect x="9" y="14" width="30" height="24" rx="6" /><path d="M24 14V7M19 44v-6M29 44v-6" /><circle cx="24" cy="6" r="2" /><circle cx="18" cy="25" r="3" /><circle cx="30" cy="25" r="3" /><path d="M19 32h10" /></>),
  lock: (<><rect x="10" y="21" width="28" height="21" rx="4" /><path d="M16 21v-6a8 8 0 0 1 16 0v6M24 29v6" /></>),
};
const MOVER_ICONS: Record<string, React.ReactNode> = {
  parcel: (<><path d="M6 15 24 7l18 8v20l-18 8-18-8z" /><path d="M6 15l18 8 18-8M24 23v20M15 11l18 8" /></>),
  truck: (<><rect x="3" y="12" width="26" height="20" rx="2" /><path d="M29 18h9l7 8v6H29z" /><circle cx="12" cy="36" r="4" /><circle cx="37" cy="36" r="4" /></>),
  train: (<><rect x="8" y="5" width="32" height="32" rx="7" /><path d="M8 22h32M16 43l4-6M32 43l-4-6" /><rect x="13" y="10" width="22" height="8" rx="2" /><circle cx="16" cy="29" r="2" /><circle cx="32" cy="29" r="2" /></>),
  car: (<><path d="M5 31v-7l5-9h26l7 9v7z" /><path d="M12 15l-3 9h30l-5-9" /><circle cx="14" cy="33" r="4" /><circle cx="35" cy="33" r="4" /></>),
  plane: (<path d="M44 20c0-2-2-3-4-3H31L21 4h-5l5 13H11l-4-5H4l3 9-3 9h3l4-5h10l-5 13h5l10-13h9c2 0 4-1 4-3z" />),
  packet: (<><circle cx="24" cy="24" r="12" /><path d="M24 12v24M12 24h24" /></>),
  letter: (<><rect x="5" y="11" width="38" height="26" rx="3" /><path d="M5 13l19 13 19-13" /></>),
  coin: (<><circle cx="24" cy="24" r="17" /><circle cx="24" cy="24" r="11" /><path d="M24 17v14" /></>),
  person: (<><circle cx="26" cy="7" r="4" /><path d="M24 13l-6 13 8 4-4 14M24 13l8 9 7 1M18 26l-8 4" /></>),
};

export const PropIcon: React.FC<{name: string; size: number; color: string; mover?: boolean; stroke?: number}> = ({name, size, color, mover, stroke = 2.6}) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
    {(mover ? MOVER_ICONS : PROP_ICONS)[name] || PROP_ICONS.office}
  </svg>
);

export const Journey: React.FC<VisualProps> = (v) => {
  const {u, W, H, i, p, portrait} = v;
  const stops: {prop: string; label: string}[] = v.props.stops;
  const n = stops.length;
  const {prev, cur} = pair(v.steps, i);
  const card = Math.min(portrait ? 190 * u : 260 * u, portrait ? (H * 0.8) / n - 30 * u : (W * 0.86) / n - 40 * u);
  const pos = (k: number) =>
    portrait
      ? {x: W * 0.3, y: H * 0.08 + card / 2 + (n === 1 ? 0 : (k / (n - 1)) * (H * 0.84 - card))}
      : {x: W * 0.07 + card / 2 + (n === 1 ? 0 : (k / (n - 1)) * (W * 0.86 - card)), y: H * 0.46};
  const at = cur ? cur.at : 0;
  const from = prev ? prev.at : at;
  const t = ease(seg(p, 0.05, 0.95));
  const A = pos(from), B = pos(at);
  // the mover rides beside the road so it never covers the stop cards
  const off = portrait ? {x: card * 0.5 + 70 * u, y: 0} : {x: 0, y: -(card * 0.5 + 64 * u)};
  const mx = lerp(A.x, B.x, t) + off.x, my = lerp(A.y, B.y, t) + off.y;
  const moving = from !== at && p < 1;
  const bob = moving ? Math.sin(v.frame * 0.9) * 3 * u : 0;
  const ms = 92 * u;
  const road = (k: number) => {
    const a = pos(k), b = pos(k + 1);
    return {a, b};
  };
  return (
    <>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        {stops.slice(0, -1).map((_, k) => {
          const {a, b} = road(k);
          const done = at > k + 1 || (at === k + 1 && from === k + 1) ? 1 : at === k + 1 ? t : 0;
          const ax = a.x + off.x * (portrait ? 1 : 0), ay = a.y + (portrait ? 0 : off.y);
          const bx = b.x + off.x * (portrait ? 1 : 0), by = b.y + (portrait ? 0 : off.y);
          return (
            <React.Fragment key={k}>
              <line x1={ax} y1={ay} x2={bx} y2={by} stroke="rgba(255,255,255,0.12)" strokeWidth={8 * u} strokeLinecap="round" opacity={v.enter} />
              <line x1={ax} y1={ay} x2={bx} y2={by} stroke="rgba(255,255,255,0.35)" strokeWidth={2 * u} strokeDasharray={`${14 * u} ${12 * u}`} opacity={v.enter} />
              {done > 0 ? <line x1={ax} y1={ay} x2={lerp(ax, bx, done)} y2={lerp(ay, by, done)} stroke={v.accent} strokeWidth={8 * u} strokeLinecap="round" /> : null}
            </React.Fragment>
          );
        })}
      </svg>
      {stops.map((s, k) => {
        const P = pos(k);
        const reached = k < at || (k === at && (from === at || t > 0.92));
        const s0 = pop(seg(v.enter, k * 0.12, k * 0.12 + 0.6));
        const col = reached ? v.accent : COLORS.textMuted;
        return (
          <React.Fragment key={k}>
            <div style={{position: 'absolute', left: P.x - card / 2, top: P.y - card / 2, width: card, height: card, borderRadius: RADIUS.lg * u, border: `${3 * u}px solid ${reached ? v.accent : COLORS.border}`, background: `linear-gradient(${withAlpha(reached ? v.accent : '#ffffff', reached ? 0.16 : 0.03)}, ${withAlpha(reached ? v.accent : '#ffffff', reached ? 0.16 : 0.03)}), ${COLORS.bg1}`, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${s0 * (k === at && reached && from !== at ? 1 + 0.06 * Math.sin(seg(p, 0.85, 1) * Math.PI) : 1)})`, boxShadow: reached ? `0 0 ${30 * u}px ${withAlpha(v.accent, 0.35)}` : `0 ${8 * u}px ${24 * u}px rgba(0,0,0,0.35)`}}>
              <PropIcon name={s.prop} size={card * 0.58} color={col} />
            </div>
            <div style={{position: 'absolute', left: portrait ? P.x + card / 2 + 150 * u : P.x, top: portrait ? P.y : P.y + card / 2 + 34 * u, transform: portrait ? 'translate(0, -50%)' : 'translate(-50%, -50%)', fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 32 * u, color: reached ? COLORS.text : COLORS.textMuted, whiteSpace: 'nowrap', opacity: s0}}>
              {s.label}
            </div>
          </React.Fragment>
        );
      })}
      <div style={{position: 'absolute', left: mx - ms / 2, top: my - ms / 2 + bob, width: ms, height: ms, borderRadius: '50%', background: withAlpha(COLORS.accent2, 0.16), border: `${3 * u}px solid ${COLORS.accent2}`, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: v.enter, boxShadow: `0 0 ${moving ? 34 : 18}px ${withAlpha(COLORS.accent2, 0.5)}`, transform: `scale(${pop(v.enter)})`}}>
        <PropIcon name={v.props.mover} size={ms * 0.62} color={COLORS.accent2} mover stroke={3} />
      </div>
    </>
  );
};
