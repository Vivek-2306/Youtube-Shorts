// Phase 4 visuals for programming concepts: sorting, recursion trees, dynamic programming tables,
// git commit graphs and SQL joins. Every frame is a pure function of the current step and its progress.
import React from 'react';
import {interpolate} from 'remotion';
import {COLORS, FONT, MONO, RADIUS, WEIGHT, withAlpha} from '../../theme';
import {Label, VisualProps, ease, lerp, pair} from '../parts';
import {dpTable, recursionTree} from '../sims4';

const fade = (p: number) => interpolate(p, [0, 0.4], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

// ---------------------------------------------------------------- sorting
export const Sort: React.FC<VisualProps> = (v) => {
  const {u, W, H, accent} = v;
  const init = v.props.array.map((x: number, id: number) => ({v: x, id}));
  const {prev, cur} = pair(v.steps, v.i);
  const arr = cur ? cur.arr : init;
  const before = prev ? prev.arr : arr;
  const n = arr.length;
  const max = Math.max(...arr.map((x: any) => Math.abs(x.v)), 1);
  const slot = W / n, bw = slot * 0.7;
  const base = H * 0.78, top = H * 0.12;
  const t = ease(v.p);
  const idx = (list: any[], id: number) => list.findIndex((x) => x.id === id);
  const done = new Set<number>(cur ? cur.done : []);
  const cmp = new Set<number>(cur ? cur.cmp : []);
  return (
    <>
      {arr.map((it: any) => {
        const a = idx(before, it.id), b = idx(arr, it.id);
        const pos = lerp(a, b, t);
        const x = slot * (pos + 0.5);
        const h = Math.max(30 * u, ((base - top) * Math.abs(it.v)) / max);
        const lift = a !== b ? Math.sin(Math.PI * t) * 40 * u * (a < b ? 1 : -1) : 0;
        const color = done.has(it.id) ? COLORS.good : cmp.has(it.id) ? accent : withAlpha('#ffffff', 0.22);
        return (
          <React.Fragment key={it.id}>
            <div style={{position: 'absolute', left: x - bw / 2, top: base - h - lift, width: bw, height: h, borderRadius: `${10 * u}px ${10 * u}px ${4 * u}px ${4 * u}px`, background: color, boxShadow: cmp.has(it.id) ? `0 0 ${24 * u}px ${withAlpha(accent, 0.6)}` : 'none', opacity: v.enter}} />
            <Label x={x} y={base - h - lift - 26 * u} text={it.v} size={Math.min(40 * u, bw * 0.5)} color={COLORS.text} weight={WEIGHT.heavy} mono />
          </React.Fragment>
        );
      })}
      {/* merge sort: brackets under each group */}
      {cur && cur.groups && cur.groups.length ? cur.groups.map(([s, e]: number[], k: number) => {
        const on = cur.active && cur.active[0] === s && cur.active[1] === e;
        return <div key={k} style={{position: 'absolute', left: slot * s + slot * 0.08, width: slot * (e - s + 1) - slot * 0.16, top: base + 14 * u, height: 14 * u, borderBottom: `${4 * u}px solid ${on ? accent : COLORS.border}`, borderLeft: `${4 * u}px solid ${on ? accent : COLORS.border}`, borderRight: `${4 * u}px solid ${on ? accent : COLORS.border}`, borderRadius: `0 0 ${8 * u}px ${8 * u}px`}} />;
      }) : null}
      <div style={{position: 'absolute', left: 0, width: W, top: base, height: 3 * u, background: COLORS.border}} />
    </>
  );
};

// ---------------------------------------------------------------- recursion tree
export const Recursion: React.FC<VisualProps> = (v) => {
  const {u, W, H, accent} = v;
  const tree = React.useMemo(() => recursionTree(v.props), [v.props]);
  const cur = v.i >= 0 ? v.steps[v.i] : null;
  const shown = new Set<number>(cur ? cur.shown : []);
  const returned = new Set<number>(cur ? cur.returned : []);
  const rowH = Math.min(150 * u, (H - 40 * u) / tree.depth);
  const colW = W / tree.leaves;
  const P = (id: number) => ({x: (tree.nodes[id].x + 0.5) * colW, y: 40 * u + rowH * (tree.nodes[id].depth + 0.4)});
  const name = v.props.fn === 'factorial' ? 'fact' : v.props.fn;
  const bw = Math.min(170 * u, colW * 0.92), bh = Math.min(70 * u, rowH * 0.6);
  const font = Math.min(30 * u, bw / 5.2);
  const t = ease(v.p);
  return (
    <>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        {tree.nodes.filter((m) => m.parent >= 0 && shown.has(m.id)).map((m) => {
          const a = P(m.parent), b = P(m.id);
          const k = cur && cur.active === m.id && cur.tag !== 'return' ? t : 1;
          return <line key={m.id} x1={a.x} y1={a.y + bh / 2} x2={lerp(a.x, b.x, k)} y2={lerp(a.y + bh / 2, b.y - bh / 2, k)} stroke={returned.has(m.id) ? withAlpha(COLORS.good, 0.6) : COLORS.border} strokeWidth={3 * u} />;
        })}
      </svg>
      {tree.nodes.filter((m) => shown.has(m.id)).map((m) => {
        const p = P(m.id);
        const isCur = cur && cur.active === m.id;
        const done = returned.has(m.id);
        const color = m.cached ? COLORS.accent2 : isCur ? accent : done ? COLORS.good : COLORS.border;
        return (
          <div key={m.id} style={{position: 'absolute', left: p.x - bw / 2, top: p.y - bh / 2, width: bw, height: bh, borderRadius: RADIUS.sm * u, border: `${3 * u}px solid ${color}`, background: isCur ? withAlpha(accent, 0.2) : COLORS.bg1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 * u, fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: font, color: COLORS.text, boxShadow: isCur ? `0 0 ${24 * u}px ${withAlpha(accent, 0.5)}` : 'none', transform: `scale(${isCur && cur.tag === 'call' ? 0.7 + 0.3 * t : 1})`}}>
            {name}({m.arg}){done ? <span style={{color: m.cached ? COLORS.accent2 : COLORS.good}}>={m.value}</span> : null}
          </div>
        );
      })}
      {/* the value travelling up to the caller */}
      {cur && cur.tag === 'return' && tree.nodes[cur.active].parent >= 0 ? (() => {
        const a = P(cur.active), b = P(tree.nodes[cur.active].parent);
        return <div style={{position: 'absolute', left: lerp(a.x, b.x, t), top: lerp(a.y, b.y, t) - bh, transform: 'translate(-50%, -50%)', padding: `${4 * u}px ${12 * u}px`, borderRadius: RADIUS.pill, background: COLORS.good, color: '#0b1020', fontFamily: MONO, fontWeight: WEIGHT.heavy, fontSize: 26 * u, opacity: interpolate(t, [0, 0.1, 0.85, 1], [0, 1, 1, 0])}}>{tree.nodes[cur.active].value}</div>;
      })() : null}
      {v.props.memo ? <Label x={W - 10 * u} y={18 * u} text="memo on" size={26 * u} color={COLORS.accent2} weight={WEIGHT.heavy} align="right" /> : null}
    </>
  );
};

// ---------------------------------------------------------------- dynamic programming table
export const DP: React.FC<VisualProps> = (v) => {
  const {u, W, H, accent} = v;
  const T = React.useMemo(() => dpTable(v.props), [v.props]);
  const cur = v.i >= 0 ? v.steps[v.i] : null;
  const filled = new Set<string>(cur ? cur.filled : []);
  const lcs = v.props.problem === 'lcs';
  const head = lcs ? 1 : 0; // a header row/column of letters
  const cols = T.cols + head, rows = T.rows + head;
  const cs = Math.min(lcs ? 120 * u : 110 * u, (W - 20 * u) / cols, (H * (lcs ? 0.9 : 0.4)) / rows);
  const gx = (W - cs * cols) / 2, gy = lcs ? (H - cs * rows) / 2 : H * 0.42;
  const C = (r: number, c: number) => ({x: gx + (c + head) * cs + cs / 2, y: gy + (r + head) * cs + cs / 2});
  const t = ease(v.p);
  const isCur = (r: number, c: number) => cur && cur.cell && cur.cell[0] === r && cur.cell[1] === c;
  const label = v.props.problem === 'coins' ? 'amount' : v.props.problem === 'stairs' ? 'stairs' : 'n';
  return (
    <>
      {v.props.problem === 'coins' ? (
        <div style={{position: 'absolute', left: 0, width: W, top: H * 0.12, display: 'flex', justifyContent: 'center', gap: 20 * u, opacity: v.enter}}>
          {v.props.coins.map((c: number) => <div key={c} style={{width: 84 * u, height: 84 * u, borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, #fde68a, ${COLORS.accent2})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 38 * u, color: '#3b2a00'}}>{c}</div>)}
        </div>
      ) : null}
      {!lcs ? <Label x={gx} y={gy - 26 * u} text={label} size={24 * u} color={COLORS.textDim} align="left" /> : null}
      {lcs ? (
        <>
          {v.props.b.split('').map((ch: string, j: number) => <Label key={'b' + j} x={C(-1, j + 1).x} y={C(-1, 0).y} text={ch} size={cs * 0.42} color={COLORS.text} weight={WEIGHT.heavy} mono />)}
          {v.props.a.split('').map((ch: string, i: number) => <Label key={'a' + i} x={C(0, -1).x} y={C(i + 1, -1).y} text={ch} size={cs * 0.42} color={COLORS.text} weight={WEIGHT.heavy} mono />)}
        </>
      ) : null}
      {T.cells.map((row, r) => row.map((val, c) => {
        const p = C(r, c);
        const on = filled.has(`${r},${c}`);
        const now = isCur(r, c);
        const final = r === T.rows - 1 && c === T.cols - 1 && cur?.tag === 'result';
        return (
          <React.Fragment key={`${r},${c}`}>
            {!lcs ? <Label x={p.x} y={p.y - cs / 2 - 14 * u} text={c} size={22 * u} color={COLORS.textDim} mono /> : null}
            <div style={{position: 'absolute', left: p.x - cs / 2 + 3 * u, top: p.y - cs / 2 + 3 * u, width: cs - 6 * u, height: cs - 6 * u, borderRadius: 10 * u, border: `${3 * u}px solid ${final ? COLORS.good : now ? accent : COLORS.border}`, background: now ? withAlpha(accent, 0.25) : on ? COLORS.surfaceStrong : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontWeight: WEIGHT.heavy, fontSize: cs * 0.4, color: COLORS.text, transform: `scale(${now ? 0.8 + 0.2 * t : 1})`, boxShadow: now || final ? `0 0 ${20 * u}px ${withAlpha(final ? COLORS.good : accent, 0.5)}` : 'none'}}>
              {on ? (val < 0 ? '∞' : val) : ''}
            </div>
          </React.Fragment>
        );
      }))}
      {/* arrows from the cells this value is built from */}
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
        <defs><marker id="dpArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill={accent} /></marker></defs>
        {cur && cur.cell ? cur.deps.map(([r, c]: number[], k: number) => {
          const a = C(r, c), b = C(cur.cell[0], cur.cell[1]);
          const mx = (a.x + b.x) / 2, my = lcs ? (a.y + b.y) / 2 : a.y - cs * (0.9 + 0.3 * k);
          return <path key={k} d={`M${a.x} ${a.y - (lcs ? 0 : cs * 0.3)} Q${mx} ${my} ${b.x} ${b.y - (lcs ? 0 : cs * 0.3)}`} fill="none" stroke={accent} strokeWidth={4 * u} markerEnd="url(#dpArrow)" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - t} />;
        }) : null}
      </svg>
    </>
  );
};

// ---------------------------------------------------------------- git commit graph
const LANE_COLORS = ['#38bdf8', '#a78bfa', '#34d399', '#f472b6'];
export const Git: React.FC<VisualProps> = (v) => {
  const {u, W, H, accent} = v;
  const last = v.steps[v.steps.length - 1];
  const cur = v.i >= 0 ? v.steps[v.i] : v.steps[0];
  const prev = v.i > 0 ? v.steps[v.i - 1] : null;
  const total = last.commits.length;
  const lanes = Math.max(1, ...Object.values(last.lanes as Record<string, number>).map((l) => l + 1));
  const sx = Math.min(130 * u, (W - 100 * u) / Math.max(1, total - 1));
  const laneH = Math.min(190 * u, (H - 160 * u) / lanes);
  const P = (c: any) => ({x: 50 * u + c.x * sx, y: 110 * u + c.lane * laneH});
  const r = Math.min(26 * u, sx * 0.3);
  const t = ease(v.p);
  const isNew = (id: string) => !prev || !prev.commits.some((c: any) => c.id === id);
  const byId = Object.fromEntries(cur.commits.map((c: any) => [c.id, c]));
  const branchAt: Record<string, string[]> = {};
  Object.entries(cur.branches as Record<string, string>).forEach(([b, id]) => (branchAt[id] = [...(branchAt[id] || []), b]));
  return (
    <>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        {cur.commits.map((c: any) => c.parents.map((pid: string) => {
          const a = P(byId[pid]), b = P(c);
          const k = isNew(c.id) ? t : 1;
          const mid = (a.x + b.x) / 2;
          return <path key={c.id + pid} d={`M${a.x} ${a.y} C${mid} ${a.y} ${mid} ${b.y} ${b.x} ${b.y}`} fill="none" stroke={withAlpha(LANE_COLORS[c.lane % 4], c.gone ? 0.25 : 0.8)} strokeWidth={5 * u} pathLength={1} strokeDasharray={c.gone ? `${0.03} ${0.03}` : 1} strokeDashoffset={c.gone ? 0 : 1 - k} />;
        }))}
      </svg>
      {cur.commits.map((c: any) => {
        const p = P(c);
        const k = isNew(c.id) ? t : 1;
        const col = LANE_COLORS[c.lane % 4];
        return (
          <React.Fragment key={c.id}>
            <div style={{position: 'absolute', left: p.x - r, top: p.y - r, width: 2 * r, height: 2 * r, borderRadius: '50%', background: c.gone ? 'transparent' : col, border: `${4 * u}px ${c.gone ? 'dashed' : 'solid'} ${col}`, opacity: c.gone ? 0.35 : 1, transform: `scale(${k})`, boxShadow: isNew(c.id) && !c.gone ? `0 0 ${24 * u}px ${col}` : 'none', boxSizing: 'border-box'}} />
            <Label x={p.x} y={p.y + r + 22 * u} text={c.msg.length > 9 ? c.msg.slice(0, 8) + '…' : c.msg + (c.copy ? "'" : '')} size={Math.min(22 * u, sx * 0.2)} color={c.gone ? withAlpha(COLORS.textDim, 0.5) : COLORS.textMuted} opacity={k} mono />
          </React.Fragment>
        );
      })}
      {Object.entries(branchAt).map(([id, names]) => {
        const c = byId[id];
        if (!c) return null;
        const p = P(c);
        return (
          <div key={id} style={{position: 'absolute', left: p.x, top: p.y - r - 14 * u, transform: 'translate(-50%, -100%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 * u}}>
            {names.map((b) => (
              <div key={b} style={{padding: `${4 * u}px ${12 * u}px`, borderRadius: RADIUS.pill, background: b === cur.head ? accent : COLORS.surfaceStrong, color: b === cur.head ? '#0b1020' : COLORS.text, fontFamily: MONO, fontWeight: WEIGHT.heavy, fontSize: 22 * u, whiteSpace: 'nowrap', border: `${2 * u}px solid ${LANE_COLORS[(cur.lanes[b] ?? 0) % 4]}`}}>
                {b === cur.head ? 'HEAD → ' : ''}{b}
              </div>
            ))}
          </div>
        );
      })}
    </>
  );
};

// ---------------------------------------------------------------- SQL join
export const Join: React.FC<VisualProps> = (v) => {
  const {u, W, H, accent, props} = v;
  const cur = v.i >= 0 ? v.steps[v.i] : null;
  const t = fade(v.p);
  const outMax = v.steps[v.steps.length - 1].out.length;
  const rowH = Math.min(60 * u, (H - 130 * u) / (Math.max(props.left.rows.length, props.right.rows.length) + outMax + 4));
  const font = Math.min(26 * u, rowH * 0.46);
  const colW = (W - 30 * u) / 2;
  const table = (x: number, y: number, w: number, name: string, cols: string[], rows: string[][], state: (k: number) => string, extra = 0) => (
    <div style={{position: 'absolute', left: x, top: y, width: w, opacity: v.enter}}>
      <div style={{fontFamily: MONO, fontWeight: WEIGHT.heavy, fontSize: font * 1.05, color: COLORS.textMuted, marginBottom: 6 * u}}>{name}</div>
      <div style={{display: 'flex', height: rowH, background: COLORS.surfaceStrong, borderRadius: `${8 * u}px ${8 * u}px 0 0`}}>
        {cols.map((c, j) => <div key={j} style={{flex: 1, display: 'flex', alignItems: 'center', paddingLeft: 12 * u, fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: font, color: j === 0 ? accent : COLORS.text}}>{c}</div>)}
      </div>
      {rows.map((r, k) => {
        const s = state(k);
        const bg = s === 'cur' ? withAlpha(accent, 0.25) : s === 'match' ? withAlpha(COLORS.good, 0.25) : s === 'miss' ? withAlpha(COLORS.bad, 0.2) : s === 'new' ? withAlpha(COLORS.good, 0.2 * (1 - t) + 0.05) : 'rgba(255,255,255,0.02)';
        return (
          <div key={k} style={{display: 'flex', height: rowH, background: bg, borderBottom: `${1.5 * u}px solid ${COLORS.border}`, opacity: s === 'hidden' ? 0 : s === 'new' ? t : 1, transform: s === 'new' ? `translateY(${(1 - t) * -20 * u}px)` : undefined}}>
            {r.map((c, j) => <div key={j} style={{flex: 1, display: 'flex', alignItems: 'center', paddingLeft: 12 * u, fontFamily: MONO, fontSize: font, color: c === 'NULL' ? COLORS.textDim : COLORS.text, fontStyle: c === 'NULL' ? 'italic' : undefined}}>{c}</div>)}
          </div>
        );
      })}
      {extra ? <div style={{height: extra}} /> : null}
    </div>
  );
  const out: string[][] = cur ? cur.out : [];
  const prevOut = v.i > 0 ? v.steps[v.i - 1].out.length : 0;
  const topH = (Math.max(props.left.rows.length, props.right.rows.length) + 2) * rowH + 20 * u;
  return (
    <>
      {table(0, 0, colW, props.left.name, props.left.cols, props.left.rows, (k) => (cur && cur.row === k ? (cur.tag === 'nomatch' ? 'miss' : 'cur') : ''))}
      {table(colW + 30 * u, 0, colW, props.right.name, props.right.cols, props.right.rows, (k) => (cur && cur.matches.includes(k) ? 'match' : ''))}
      <Label x={W / 2} y={topH + 20 * u} text={`${props.type === 'left' ? 'LEFT' : 'INNER'} JOIN ON ${props.left.cols[0]} = ${props.right.cols[0]}`} size={26 * u} color={accent} weight={WEIGHT.heavy} mono />
      {table(W * 0.1, topH + 50 * u, W * 0.8, 'result', [props.left.cols[0], props.left.cols[1], props.right.cols[1]], out, (k) => (k >= prevOut ? 'new' : ''))}
    </>
  );
};

