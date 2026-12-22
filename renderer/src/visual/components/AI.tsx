// AI visuals: tokenizer, embeddings / vector search, context window, temperature, neural network.
import React from 'react';
import {interpolate} from 'remotion';
import {COLORS, FONT, MONO, RADIUS, WEIGHT, withAlpha} from '../../theme';
import {Label, VisualProps, ease, lerp, pair, pop} from '../parts';
import {embeddingLayout, forward, tokenId} from '../sims2';

const seg = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
const HUES = ['#60a5fa', '#f472b6', '#34d399', '#fbbf24', '#a78bfa', '#fb923c'];

/** Greedy wrap of chips into centred rows. Returns x (centre) / row per item and the row count. */
const wrapChips = (widths: number[], maxW: number, gap: number) => {
  const rows: number[][] = [[]];
  let w = 0;
  widths.forEach((cw, k) => {
    if (w > 0 && w + gap + cw > maxW) (rows.push([]), (w = 0));
    rows[rows.length - 1].push(k);
    w += (w > 0 ? gap : 0) + cw;
  });
  const pos: {x: number; row: number}[] = [];
  rows.forEach((r, ri) => {
    const tot = r.reduce((a, k) => a + widths[k], 0) + gap * (r.length - 1);
    let x = -tot / 2;
    r.forEach((k) => ((pos[k] = {x: x + widths[k] / 2, row: ri}), (x += widths[k] + gap)));
  });
  return {pos, rows: rows.length};
};

// ---------------------------------------------------------------- tokenizer
export const Tokenizer: React.FC<VisualProps> = (v) => {
  const {u, W, H, i, p} = v;
  const tokens: string[] = v.props.tokens;
  const phase = i >= 0 ? v.steps[i].phase : 'text';
  const at = ['text', 'split', 'ids', 'count'].indexOf(phase);
  let font = 56 * u;
  const chipW = (t: string, f: number) => t.trim().length * f * 0.62 + (t.startsWith(' ') ? f * 0.5 : 0) + 30 * u;
  let lay = wrapChips(tokens.map((t) => chipW(t, font)), W * 0.94, 12 * u);
  while ((lay.rows > 3 || lay.rows * (font * 1.7 + 44 * u) > H * 0.6) && font > 24 * u) (font -= 4 * u), (lay = wrapChips(tokens.map((t) => chipW(t, font)), W * 0.94, 12 * u));
  const rowH = font * 1.7 + (at >= 2 ? 44 * u : 30 * u);
  const top = H * 0.42 - ((lay.rows - 1) * rowH) / 2;
  const textY = Math.max(40 * u, top - font * 2.4);
  const split = at >= 1 ? (at === 1 ? p : 1) : 0;
  return (
    <>
      <div style={{position: 'absolute', left: 0, top: textY, width: W, textAlign: 'center', transform: 'translateY(-50%)', fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: Math.min(46 * u, (W * 0.94) / Math.max(10, v.props.text.length * 0.52)), color: COLORS.text, opacity: v.enter * (1 - 0.55 * split)}}>
        “{v.props.text}”
      </div>
      {tokens.map((t, k) => {
        const s = at >= 1 ? pop(seg(split, k * 0.05, k * 0.05 + 0.45)) : 0;
        const pos = lay.pos[k];
        const cx = W / 2 + pos.x, cy = top + pos.row * rowH;
        const col = HUES[k % HUES.length];
        const idS = at >= 2 ? pop(seg(at === 2 ? p : 1, k * 0.04, k * 0.04 + 0.4)) : 0;
        return (
          <React.Fragment key={k}>
            <div style={{position: 'absolute', left: cx, top: cy, transform: `translate(-50%, -50%) scale(${s})`, opacity: Math.min(1, s * 1.5), padding: `${font * 0.22}px ${12 * u}px`, borderRadius: RADIUS.sm * u, background: withAlpha(col, 0.2), border: `${2.5 * u}px solid ${withAlpha(col, 0.85)}`, color: COLORS.text, fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: font, whiteSpace: 'pre'}}>
              {t.startsWith(' ') ? <span style={{color: withAlpha(col, 0.9)}}>·</span> : null}
              {t.trim()}
            </div>
            {idS > 0 ? <Label x={cx} y={cy + font * 0.95 + 16 * u} text={tokenId(t.trim().toLowerCase())} size={Math.min(24 * u, font * 0.62)} color={withAlpha(col, 1)} mono weight={WEIGHT.bold} opacity={idS} /> : null}
          </React.Fragment>
        );
      })}
      {at >= 3 ? (
        <div style={{position: 'absolute', left: W / 2, top: Math.min(H * 0.92, top + lay.rows * rowH + 40 * u), transform: `translate(-50%, -50%) scale(${pop(p)})`, padding: `${12 * u}px ${30 * u}px`, borderRadius: RADIUS.pill, background: withAlpha(v.accent, 0.18), border: `${2.5 * u}px solid ${v.accent}`, color: COLORS.text, fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 40 * u, whiteSpace: 'nowrap'}}>
          {tokens.length} tokens
        </div>
      ) : null}
    </>
  );
};

// ---------------------------------------------------------------- embeddings
export const Embeddings: React.FC<VisualProps> = (v) => {
  const {u, W, H, i, p} = v;
  const L = embeddingLayout(v.props);
  const at = i >= 0 ? ['points', 'groups', 'query', 'nearest'].indexOf(v.steps[i].phase) : -1;
  const sh = H * 0.96, sw = Math.min(W * 0.96, sh * (v.portrait ? 1 : 1.9));
  const size = Math.min(sw, sh);
  const ox = (W - sw) / 2, oy = (H - sh) / 2;
  const X = (x: number) => ox + x * sw, Y = (y: number) => oy + y * sh;
  const groups: any[] = v.props.groups;
  const near = new Set(at >= 3 ? L.nearest : []);
  const lineT = at === 3 ? ease(seg(p, 0, 0.8)) : at > 3 ? 1 : 0;
  const font = 26 * u;
  return (
    <>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        <rect x={ox} y={oy} width={sw} height={sh} rx={RADIUS.md * u} fill="rgba(255,255,255,0.02)" stroke={COLORS.border} strokeWidth={2 * u} opacity={v.enter} />
        {[0.25, 0.5, 0.75].map((g) => (
          <React.Fragment key={g}>
            <line x1={X(g)} y1={oy} x2={X(g)} y2={oy + sh} stroke="rgba(255,255,255,0.04)" strokeWidth={2 * u} />
            <line x1={ox} y1={Y(g)} x2={ox + sw} y2={Y(g)} stroke="rgba(255,255,255,0.04)" strokeWidth={2 * u} />
          </React.Fragment>
        ))}
        {groups.map((g, gi) => {
          const ps = L.pts.filter((pt) => pt.group === gi);
          const cx = ps.reduce((a, pt) => a + pt.x, 0) / ps.length, cy = ps.reduce((a, pt) => a + pt.y, 0) / ps.length;
          const o = at >= 1 ? (at === 1 ? ease(seg(p, gi * 0.12, gi * 0.12 + 0.5)) : 1) : 0;
          return <ellipse key={gi} cx={X(cx)} cy={Y(cy)} rx={sw * 0.2} ry={sh * 0.2} fill={withAlpha(HUES[gi], 0.07)} stroke={withAlpha(HUES[gi], 0.6)} strokeWidth={2.5 * u} strokeDasharray={`${10 * u} ${8 * u}`} opacity={o} />;
        })}
        {L.nearest.map((k, n) => {
          const pt = L.pts[k];
          const t = seg(lineT, n * 0.15, n * 0.15 + 0.6);
          return <line key={k} x1={X(L.q.x)} y1={Y(L.q.y)} x2={lerp(X(L.q.x), X(pt.x), t)} y2={lerp(Y(L.q.y), Y(pt.y), t)} stroke={COLORS.good} strokeWidth={3.5 * u} opacity={t > 0 ? 1 : 0} />;
        })}
      </svg>
      {groups.map((g, gi) => {
        const ps = L.pts.filter((pt) => pt.group === gi);
        const cx = ps.reduce((a, pt) => a + pt.x, 0) / ps.length, cy = Math.min(...ps.map((pt) => pt.y));
        const o = at >= 1 ? (at === 1 ? ease(seg(p, gi * 0.12, gi * 0.12 + 0.5)) : 1) : 0;
        return <Label key={gi} x={X(cx)} y={Y(cy) - sh * 0.06} text={g.label} size={26 * u} color={HUES[gi]} weight={WEIGHT.black} opacity={o} />;
      })}
      {L.pts.map((pt, k) => {
        const s = at >= 0 ? pop(at === 0 ? seg(p, k * 0.04, k * 0.04 + 0.4) : 1) : 0;
        const hot = near.has(k) && lineT > 0.5;
        const col = hot ? COLORS.good : HUES[pt.group];
        return (
          <React.Fragment key={k}>
            <div style={{position: 'absolute', left: X(pt.x) - 11 * u, top: Y(pt.y) - 11 * u, width: 22 * u, height: 22 * u, borderRadius: '50%', background: col, transform: `scale(${s * (hot ? 1.25 : 1)})`, boxShadow: hot ? `0 0 ${20 * u}px ${col}` : 'none'}} />
            <div style={{position: 'absolute', left: X(pt.x) + (pt.left ? -18 * u : 18 * u), top: Y(pt.y), transform: pt.left ? 'translate(-100%, -50%)' : 'translateY(-50%)', opacity: s, fontFamily: FONT, fontWeight: hot ? WEIGHT.black : WEIGHT.bold, fontSize: font, color: hot ? COLORS.text : COLORS.textMuted, whiteSpace: 'nowrap'}}>{pt.label}</div>
          </React.Fragment>
        );
      })}
      {at >= 2 ? (() => {
        const s = pop(at === 2 ? seg(p, 0, 0.6) : 1);
        return (
          <>
            <div style={{position: 'absolute', left: X(L.q.x) - 17 * u, top: Y(L.q.y) - 17 * u, width: 34 * u, height: 34 * u, background: v.accent, transform: `rotate(45deg) scale(${s})`, borderRadius: 6 * u, boxShadow: `0 0 ${28 * u}px ${v.accent}`}} />
            <div style={{position: 'absolute', left: X(L.q.x), top: Y(L.q.y) + 30 * u, transform: `translate(-50%, 0) scale(${s})`, padding: `${4 * u}px ${14 * u}px`, borderRadius: RADIUS.pill, background: v.accent, color: '#0b1020', fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 26 * u, whiteSpace: 'nowrap'}}>{v.props.query}</div>
          </>
        );
      })() : null}
    </>
  );
};

// ---------------------------------------------------------------- context window
export const ContextWindow: React.FC<VisualProps> = (v) => {
  const {u, W, H, i, p} = v;
  const tokens: string[] = v.props.tokens;
  const size: number = v.props.size;
  const {prev, cur} = pair(v.steps, i);
  const shown = cur ? cur.shown : 0;
  const prevShown = prev ? prev.shown : 0;
  let font = 34 * u;
  const cw = (t: string, f: number) => t.length * f * 0.6 + 28 * u;
  let lay = wrapChips(tokens.map((t) => cw(t, font)), W * 0.94, 12 * u);
  while (lay.rows > 4 && font > 22 * u) (font -= 3 * u), (lay = wrapChips(tokens.map((t) => cw(t, font)), W * 0.94, 12 * u));
  const rowH = font * 2.1;
  const top = H * 0.45 - ((lay.rows - 1) * rowH) / 2;
  const t = ease(p);
  const winStart = Math.max(0, shown - size);
  const prevWinStart = Math.max(0, prevShown - size);
  return (
    <>
      <div style={{position: 'absolute', left: W / 2, top: Math.max(30 * u, top - rowH * 1.1), transform: 'translate(-50%, -50%)', padding: `${8 * u}px ${22 * u}px`, borderRadius: RADIUS.pill, border: `${2.5 * u}px solid ${v.accent}`, background: withAlpha(v.accent, 0.12), color: COLORS.text, fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 30 * u, opacity: v.enter, whiteSpace: 'nowrap'}}>
        context window: {size} tokens
      </div>
      {tokens.map((tok, k) => {
        if (k >= Math.max(shown, 0) && !(k < shown)) return null;
        const isNew = k >= prevShown && k < shown;
        const appear = isNew ? (cur && i === 0 ? seg(v.enter, (k / Math.max(1, shown)) * 0.5, (k / Math.max(1, shown)) * 0.5 + 0.5) : seg(p, 0, 0.5)) : 1;
        const inWin = k >= winStart;
        const wasIn = k >= prevWinStart;
        const leaving = wasIn && !inWin;
        const pos = lay.pos[k];
        const winT = leaving ? t : inWin ? 1 : 0;
        const o = inWin ? 1 : leaving ? lerp(1, 0.28, t) : 0.28;
        return (
          <div key={k} style={{position: 'absolute', left: W / 2 + pos.x, top: top + pos.row * rowH + (1 - appear) * 30 * u, transform: `translate(-50%, -50%) scale(${pop(appear)})`, opacity: Math.min(appear * 2, 1) * o, padding: `${font * 0.25}px ${12 * u}px`, borderRadius: RADIUS.sm * u, background: inWin ? withAlpha(v.accent, 0.2) : 'rgba(255,255,255,0.03)', border: `${2.5 * u}px solid ${inWin ? v.accent : withAlpha(COLORS.bad, 0.4 + 0.3 * winT)}`, color: inWin ? COLORS.text : COLORS.textDim, fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: font, textDecoration: inWin ? 'none' : 'line-through', whiteSpace: 'nowrap'}}>
            {tok}
          </div>
        );
      })}
      <Label x={W / 2} y={Math.min(H - 24 * u, top + lay.rows * rowH + 10 * u)} text={`the model sees ${Math.min(shown, size)} · forgot ${Math.max(0, shown - size)}`} size={28 * u} color={COLORS.textMuted} weight={WEIGHT.bold} opacity={i >= 0 ? 1 : 0} />
    </>
  );
};

// ---------------------------------------------------------------- temperature
export const Temperature: React.FC<VisualProps> = (v) => {
  const {u, W, H, i, p, portrait} = v;
  const opts: {token: string}[] = v.props.options;
  const {prev, cur} = pair(v.steps, i);
  const t = ease(p);
  const probs = opts.map((_, k) => (cur ? lerp(prev ? prev.probs[k] : 1 / opts.length, cur.probs[k], t) : 1 / opts.length));
  const temp = cur ? lerp(prev ? prev.t : cur.t, cur.t, t) : v.props.temps[0];
  const hot = Math.min(1, temp / 2);
  const hx = (x: number) => Math.round(x).toString(16).padStart(2, '0');
  const tCol = `#${hx(lerp(96, 248, hot))}${hx(lerp(165, 113, hot))}${hx(lerp(250, 113, hot))}`;
  const rowH = Math.min(86 * u, (H * 0.56) / opts.length);
  const top = H * (portrait ? 0.32 : 0.3);
  const labW = W * 0.22, barX = W * 0.04 + labW, barW = W * 0.92 - labW - 110 * u;
  const picked = cur && p > 0.6 ? cur.pick : -1;
  return (
    <>
      <div style={{position: 'absolute', left: W / 2, top: H * 0.08, transform: 'translate(-50%, -50%)', fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 40 * u, color: COLORS.text, whiteSpace: 'nowrap', opacity: v.enter}}>
        “{v.props.prompt} <span style={{color: picked >= 0 ? v.accent : COLORS.textDim, borderBottom: `${3 * u}px solid ${v.accent}`, padding: `0 ${8 * u}px`}}>{picked >= 0 ? opts[picked].token : '___'}</span>”
      </div>
      <div style={{position: 'absolute', left: W / 2, top: H * 0.19, transform: 'translate(-50%, -50%)', display: 'flex', alignItems: 'center', gap: 14 * u, padding: `${8 * u}px ${22 * u}px`, borderRadius: RADIUS.pill, border: `${2.5 * u}px solid ${tCol}`, background: 'rgba(8,12,24,0.6)', fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 30 * u, color: COLORS.text, opacity: v.enter, whiteSpace: 'nowrap'}}>
        <span style={{display: 'inline-block', width: 120 * u, height: 12 * u, borderRadius: 6 * u, background: 'rgba(255,255,255,0.1)', overflow: 'hidden'}}>
          <span style={{display: 'block', width: `${hot * 100}%`, height: '100%', background: tCol}} />
        </span>
        temperature {temp.toFixed(1)}
      </div>
      {opts.map((o, k) => {
        const y = top + k * rowH;
        const isPick = k === picked;
        return (
          <React.Fragment key={k}>
            <div style={{position: 'absolute', left: W * 0.04, top: y, width: labW - 16 * u, height: rowH * 0.7, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: Math.min(32 * u, rowH * 0.42), color: isPick ? v.accent : COLORS.text, whiteSpace: 'nowrap'}}>{o.token}</div>
            <div style={{position: 'absolute', left: barX, top: y, width: barW, height: rowH * 0.7, borderRadius: RADIUS.sm * u, background: 'rgba(255,255,255,0.05)'}} />
            <div style={{position: 'absolute', left: barX, top: y, width: Math.max(4 * u, barW * probs[k] * v.enter), height: rowH * 0.7, borderRadius: RADIUS.sm * u, background: isPick ? v.accent : withAlpha(tCol, 0.75), boxShadow: isPick ? `0 0 ${24 * u}px ${withAlpha(v.accent, 0.5)}` : 'none'}} />
            <div style={{position: 'absolute', left: barX + barW + 14 * u, top: y, height: rowH * 0.7, display: 'flex', alignItems: 'center', fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: Math.min(28 * u, rowH * 0.38), color: COLORS.textMuted}}>{Math.round(probs[k] * 100)}%</div>
          </React.Fragment>
        );
      })}
    </>
  );
};

// ---------------------------------------------------------------- neural network
export const NeuralNet: React.FC<VisualProps> = (v) => {
  const {u, W, H, i, p, portrait} = v;
  const layers: number[] = v.props.layers;
  const {acts, probs} = forward(v.props);
  const cur = i >= 0 ? v.steps[i].layer : -1;
  const n = layers.length;
  const lab = portrait ? 0 : 140 * u;
  const pos = (l: number, k: number) => {
    const cnt = layers[l];
    if (portrait) {
      const y = H * 0.1 + (l / (n - 1)) * H * 0.72;
      const span = Math.min(W * 0.86, cnt * 150 * u);
      return {x: W / 2 + (cnt === 1 ? 0 : (k / (cnt - 1) - 0.5) * span), y};
    }
    const x = lab + W * 0.06 + (l / (n - 1)) * (W - 2 * lab - W * 0.12);
    const span = Math.min(H * 0.84, cnt * 120 * u);
    return {x, y: H / 2 + (cnt === 1 ? 0 : (k / (cnt - 1) - 0.5) * span)};
  };
  const r = Math.min(34 * u, (portrait ? W / Math.max(...layers) : H / Math.max(...layers)) * 0.22);
  const lit = (l: number) => (l < cur ? 1 : l === cur ? ease(seg(p, 0.35, 1)) : 0);
  const flow = (l: number) => (l === cur ? seg(p, 0, 0.6) : l < cur ? 1 : 0); // signal travelling into layer l
  return (
    <>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        {layers.slice(1).map((cnt, li) => {
          const l = li + 1;
          return Array.from({length: layers[l - 1]}, (_, a) =>
            Array.from({length: cnt}, (_, b) => {
              const A = pos(l - 1, a), B = pos(l, b);
              const f = flow(l);
              const w = acts[l - 1][a] * acts[l][b];
              return (
                <React.Fragment key={`${l}-${a}-${b}`}>
                  <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="rgba(255,255,255,0.08)" strokeWidth={2 * u} opacity={v.enter} />
                  {f > 0 ? <line x1={A.x} y1={A.y} x2={lerp(A.x, B.x, f)} y2={lerp(A.y, B.y, f)} stroke={v.accent} strokeWidth={(1.5 + 3 * w) * u} opacity={0.25 + 0.6 * w} /> : null}
                </React.Fragment>
              );
            }),
          );
        })}
      </svg>
      {layers.map((cnt, l) =>
        Array.from({length: cnt}, (_, k) => {
          const P = pos(l, k);
          const a = acts[l][k] * lit(l);
          const win = l === n - 1 && k === v.props.winner && lit(l) > 0.5;
          const col = win ? COLORS.good : v.accent;
          return (
            <div key={`${l}-${k}`} style={{position: 'absolute', left: P.x - r, top: P.y - r, width: 2 * r, height: 2 * r, borderRadius: '50%', border: `${3 * u}px solid ${a > 0.05 ? col : COLORS.border}`, background: `linear-gradient(${withAlpha(col, 0.1 + 0.75 * a)}, ${withAlpha(col, 0.1 + 0.75 * a)}), ${COLORS.bg1}`, boxShadow: a > 0.4 ? `0 0 ${24 * u * a}px ${withAlpha(col, 0.7)}` : 'none', opacity: v.enter, transform: `scale(${win ? 1.15 : 1})`}} />
          );
        }),
      )}
      {v.props.inputs.map((t: string, k: number) => {
        if (!t) return null;
        const P = pos(0, k);
        return <Label key={'i' + k} x={portrait ? P.x : P.x - r - 16 * u} y={portrait ? P.y - r - 26 * u : P.y} text={t} size={24 * u} color={COLORS.textMuted} weight={WEIGHT.bold} align={portrait ? 'center' : 'right'} opacity={v.enter} />;
      })}
      {v.props.outputs.map((t: string, k: number) => {
        const P = pos(n - 1, k);
        const win = k === v.props.winner && lit(n - 1) > 0.5;
        const txt = t || `#${k + 1}`;
        const label = lit(n - 1) > 0.5 ? `${txt} ${Math.round(probs[k] * 100)}%` : txt;
        return <Label key={'o' + k} x={portrait ? P.x : P.x + r + 16 * u} y={portrait ? P.y + r + 28 * u : P.y} text={label} size={(win ? 28 : 24) * u} color={win ? COLORS.good : COLORS.textMuted} weight={win ? WEIGHT.black : WEIGHT.bold} align={portrait ? 'center' : 'left'} opacity={v.enter} />;
      })}
    </>
  );
};
