// Visuals for the non-tech channels: true-size maps, "how X evolved" stories and bar comparisons.
import React, {useMemo} from 'react';
import {interpolate} from 'remotion';
import {COLORS, FONT, RADIUS, WEIGHT, withAlpha} from '../../theme';
import {Label, VisualProps, ease, lerp, pair, pop} from '../parts';
import {Pt, bounds, centre, labelPoint, mercatorShape, pack, path, trueShape, worldCountry, worldLand} from '../geo/geo.ts';
import {compareValue} from '../sims3';

const clamp = (t: number, a = 0, b = 1) => interpolate(t, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
const PALETTE = ['#fbbf24', '#f472b6', '#34d399', '#a78bfa', '#38bdf8', '#fb923c'];
export const EMOJI = '"Noto Color Emoji", "Apple Color Emoji", sans-serif';

// ---------------------------------------------------------------- geo.compare
export const GeoCompare: React.FC<VisualProps> = ({props, steps, i, p, W, H, u, accent, enter}) => {
  const {base, others} = props as {base: string; others: string[]};
  const g = useMemo(() => {
    const B = trueShape(base), b = bounds(B);
    const k = Math.min((W * 0.96) / b.w, (H * 0.94) / b.h);
    const at = ([x, y]: Pt): Pt => [W / 2 + (x - b.cx) * k, H / 2 + (y - b.cy) * k];
    const off = pack(base, others) || others.map((): Pt => [b.cx, b.cy]);
    return {
      base: path(B, at),
      items: others.map((o, n) => {
        const S = trueShape(o), s = bounds(S);
        const [lx, ly] = labelPoint(S);
        const [cx, cy] = at([lx + off[n][0], ly + off[n][1]]);
        return {d: path(S, ([x, y]) => at([x + off[n][0], y + off[n][1]])), cx, cy, w: s.w * k};
      }),
    };
  }, [base, others, W, H]);
  const cur = i >= 0 ? steps[i] : null;
  const shown = cur ? cur.shown : 0;
  const adding = cur && !cur.final && shown > 0;
  return (
    <>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
        <path d={g.base} fill={withAlpha(accent, 0.2)} stroke={accent} strokeWidth={4 * u} strokeLinejoin="round" opacity={enter} />
        {g.items.map((it, n) => {
          if (n >= shown) return null;
          const t = adding && n === shown - 1 ? ease(p) : 1;
          const c = PALETTE[n % PALETTE.length];
          return <path key={n} d={it.d} fill={withAlpha(c, 0.78)} stroke={c} strokeWidth={2.5 * u} strokeLinejoin="round" opacity={clamp(t, 0, 0.4)} transform={`translate(0 ${-(1 - t) * H * 0.35})`} />;
        })}
      </svg>
      {g.items.map((it, n) => {
        if (n >= shown) return null;
        const t = adding && n === shown - 1 ? clamp(p, 0.6, 1) : 1;
        const size = Math.max(17 * u, Math.min(32 * u, (it.w * 1.05) / Math.max(3.4, others[n].length * 0.62)));
        return (
          <div key={n} style={{position: 'absolute', left: it.cx, top: it.cy, transform: 'translate(-50%, -50%)', opacity: t, fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: size, color: '#fff', whiteSpace: 'nowrap', textShadow: `0 0 ${6 * u}px #000, 0 0 ${3 * u}px #000, 0 ${2 * u}px ${2 * u}px #000`}}>
            {others[n]}
          </div>
        );
      })}
    </>
  );
};

// ---------------------------------------------------------------- geo.trueSize
export const GeoTrueSize: React.FC<VisualProps> = ({props, i, p, W, H, u, accent, enter}) => {
  const g = useMemo(() => ({m: mercatorShape(props.country), t: trueShape(props.country)}), [props.country]);
  const b = bounds(g.m), tb = bounds(g.t);
  const mapH = H - 70 * u; // the name sits below the shape
  const k = Math.min((W * 0.94) / b.w, (mapH * 0.96) / b.h);
  const t = i < 1 ? 0 : i === 1 ? ease(p) : 1;
  const M = (q: Pt): Pt => [W / 2 + (q[0] - b.cx) * k, mapH / 2 + (q[1] - b.cy) * k];
  const shape = g.m.map((r, a) => r.map((q, n): Pt => {
    const [mx, my] = M(q);
    const z = g.t[a][n];
    return [lerp(mx, W / 2 + (z[0] - tb.cx) * k, t), lerp(my, mapH / 2 + (z[1] - tb.cy) * k, t)];
  }));
  return (
    <>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
        {[...Array(9)].map((_, n) => (
          <React.Fragment key={n}>
            <line x1={(W * n) / 8} y1={0} x2={(W * n) / 8} y2={H} stroke="rgba(255,255,255,0.06)" strokeWidth={2 * u} />
            <line x1={0} y1={(H * n) / 8} x2={W} y2={(H * n) / 8} stroke="rgba(255,255,255,0.06)" strokeWidth={2 * u} />
          </React.Fragment>
        ))}
        <path d={path(g.m, M)} fill={withAlpha(COLORS.bad, 0.08 * t)} stroke={COLORS.bad} strokeWidth={3 * u} strokeDasharray={`${12 * u} ${9 * u}`} opacity={0.85 * t} />
        <path d={path(shape)} fill={withAlpha(accent, 0.45)} stroke={accent} strokeWidth={4 * u} strokeLinejoin="round" opacity={enter} />
      </svg>
      <Label x={W / 2} y={H - 26 * u} text={props.country} size={42 * u} color="#fff" weight={WEIGHT.black} opacity={enter} />
      <Label x={W * 0.02} y={26 * u} align="left" text="map size" size={26 * u} color={COLORS.bad} opacity={t} />
      <Label x={W * 0.98} y={26 * u} align="right" text="true size" size={26 * u} color={accent} opacity={t} />
    </>
  );
};

// ---------------------------------------------------------------- geo.locate
export const GeoLocate: React.FC<VisualProps> = ({props, steps, i, p, W, H, u, accent, enter}) => {
  const places: {country: string; note: string}[] = props.places;
  const g = useMemo(() => ({land: path(worldLand()), c: places.map((x) => ({d: path(worldCountry(x.country)), at: centre(x.country), b: bounds(worldCountry(x.country))}))}), [places]);
  const view = (n: number) => {
    if (n < 0) return {x: 180, y: 66, k: W / 360};
    const {at, b} = g.c[n];
    return {x: at[0], y: at[1], k: Math.min(W / 62, Math.max(W / 210, (W * 0.5) / Math.max(b.w, b.h * 1.1)))};
  };
  const {prev, cur} = pair(steps, i);
  const A = view(prev ? prev.at : -1), B = view(cur ? cur.at : -1), t = ease(p);
  // zoom out a little while travelling between two places
  const hop = prev && prev.at >= 0 ? 1 - 0.35 * Math.sin(Math.PI * t) : 1;
  const k = Math.exp(lerp(Math.log(A.k), Math.log(B.k), t)) * hop;
  const cx = lerp(A.x, B.x, t), cy = lerp(A.y, B.y, t);
  const at = cur ? cur.at : -1;
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: RADIUS.lg * u, background: withAlpha(accent, 0.05), border: `${2 * u}px solid ${COLORS.border}`, opacity: enter}}>
      <svg width={W} height={H}>
        <g transform={`translate(${W / 2} ${H / 2}) scale(${k}) translate(${-cx} ${-cy})`}>
          <path d={g.land} fill="rgba(255,255,255,0.13)" />
          {g.c.map((c, n) => (n <= at ? <path key={n} d={c.d} fill={withAlpha(n === at ? accent : COLORS.accent2, n === at ? 0.35 + 0.5 * t : 0.55)} stroke={n === at ? accent : COLORS.accent2} strokeWidth={(3 * u) / k} /> : null))}
        </g>
      </svg>
      {at >= 0 ? <Label x={W / 2} y={H - 46 * u} text={places[at].country} size={44 * u} color={COLORS.text} weight={WEIGHT.black} opacity={clamp(p, 0.5, 0.9)} /> : null}
    </div>
  );
};

// ---------------------------------------------------------------- story.evolution
export const Evolution: React.FC<VisualProps> = ({props, steps, i, p, W, H, u, accent, portrait, enter, frame, fps}) => {
  const stages: {icon: string; label: string; when: string}[] = props.stages;
  const {prev, cur} = pair(steps, i);
  const at = cur ? cur.at : 0;
  const n = stages.length;
  const t = prev ? ease(p) : 1;
  const big = Math.min(W * 0.62, H * (portrait ? 0.6 : 0.56));
  const cy = big * 0.52;
  const trackY = H * 0.88;
  const x = (k: number) => W * 0.1 + (W * 0.8 * k) / Math.max(1, n - 1);
  const small = Math.min(104 * u, (W * 0.8) / n - 12 * u);
  const bob = Math.sin((frame / fps) * 2) * 6 * u;
  const hero = (s: {icon: string; label: string; when: string}, o: number, dx: number, z: number) => (
    <div style={{position: 'absolute', left: W / 2 - W / 2 + dx, top: 0, width: W, height: trackY - small * 0.8, opacity: o}}>
      <div style={{position: 'absolute', left: W / 2 - big / 2, top: cy - big / 2, width: big, height: big, borderRadius: '50%', background: `radial-gradient(circle, ${withAlpha(accent, 0.34)} 0%, ${withAlpha(accent, 0.07)} 58%, transparent 72%)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: EMOJI, fontSize: big * 0.5, lineHeight: 1, transform: `translateY(${bob}px) scale(${z})`}}>{s.icon}</div>
      {s.when ? <Label x={W / 2} y={big + 8 * u} text={s.when} size={58 * u} color={accent} weight={WEIGHT.black} /> : null}
      <Label x={W / 2} y={big + (s.when ? 66 : 20) * u} text={s.label} size={36 * u} color={COLORS.text} weight={WEIGHT.heavy} />
    </div>
  );
  return (
    <div style={{position: 'absolute', inset: 0, opacity: enter}}>
      {prev && t < 1 ? hero(stages[prev.at], 1 - clamp(t, 0, 0.6), -W * 0.45 * t, 1 - 0.3 * t) : null}
      {hero(stages[at], prev ? clamp(t, 0.25, 0.8) : 1, prev ? W * 0.45 * (1 - t) : 0, prev ? pop(clamp(t, 0.2, 1)) : 1)}
      <div style={{position: 'absolute', left: x(0), top: trackY - 4 * u, width: x(n - 1) - x(0), height: 8 * u, borderRadius: 8 * u, background: 'rgba(255,255,255,0.12)'}} />
      <div style={{position: 'absolute', left: x(0), top: trackY - 4 * u, width: lerp(x(prev ? prev.at : 0), x(at), t) - x(0), height: 8 * u, borderRadius: 8 * u, background: accent}} />
      {stages.map((s, k) => {
        const on = k < at || (k === at && t > 0.6);
        return (
          <div key={k} style={{position: 'absolute', left: x(k) - small / 2, top: trackY - small / 2, width: small, height: small, borderRadius: '50%', boxSizing: 'border-box', background: COLORS.bg1, border: `${4 * u}px solid ${on ? accent : COLORS.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: on ? EMOJI : FONT, fontWeight: WEIGHT.black, fontSize: small * 0.48, color: COLORS.textDim, transform: `scale(${k === at ? 1.14 : 1})`}}>
            {on ? s.icon : '?'}
          </div>
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------- data.bars
export const Bars: React.FC<VisualProps> = ({props, steps, i, p, W, H, u, accent, enter}) => {
  const bars: {label: string; value: number}[] = props.bars;
  const unit: string = props.unit;
  const max = Math.max(...bars.map((b) => b.value));
  const cur = i >= 0 ? steps[i] : null;
  const row = Math.min(190 * u, H / bars.length);
  const top = (H - row * bars.length) / 2;
  const top1 = bars.findIndex((b) => b.value === max);
  return (
    <>
      {bars.map((b, k) => {
        const shown = cur && k < cur.shown;
        const t = !shown ? 0 : k === cur!.shown - 1 ? ease(p) : 1;
        const c = k === top1 ? accent : COLORS.accent2;
        const w = Math.max(10 * u, (W * 0.74 * b.value * t) / max);
        const v = b.value * t;
        const shownValue = Number.isInteger(b.value) && b.value < 1e4 ? Math.round(v) : v;
        return (
          <div key={k} style={{position: 'absolute', left: 0, top: top + k * row, width: W, height: row, opacity: enter * (shown ? 1 : 0.35)}}>
            <Label x={0} y={row * 0.22} align="left" text={b.label} size={34 * u} color={COLORS.text} weight={WEIGHT.heavy} />
            <div style={{position: 'absolute', left: 0, top: row * 0.42, width: W * 0.74, height: row * 0.38, borderRadius: 12 * u, background: 'rgba(255,255,255,0.06)'}} />
            {shown ? <div style={{position: 'absolute', left: 0, top: row * 0.42, width: w, height: row * 0.38, borderRadius: 12 * u, background: `linear-gradient(90deg, ${withAlpha(c, 0.55)}, ${c})`, boxShadow: `0 0 ${20 * u}px ${withAlpha(c, 0.35)}`}} /> : null}
            {shown ? <Label x={W * 0.76} y={row * 0.61} align="left" text={`${unit === '%' ? '' : unit}${compareValue(shownValue)}${unit === '%' ? '%' : ''}`} size={38 * u} color={c} weight={WEIGHT.black} /> : null}
          </div>
        );
      })}
    </>
  );
};
