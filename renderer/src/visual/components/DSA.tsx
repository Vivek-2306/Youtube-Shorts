// Data structures: Big-O chart, hash map, stack, queue, graph BFS/DFS, heap top-K.
import React from 'react';
import {interpolate} from 'remotion';
import {COLORS, FONT, MONO, RADIUS, WEIGHT, withAlpha} from '../../theme';
import {springAt} from '../../motion';
import {BIGO, bfsLevels, hashOf} from '../sims';
import {Cell, Label, Pointer, VisualProps, ease, lerp, pair} from '../parts';

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));
const clampT = (t: number) => Math.max(0, Math.min(1, t));
const seg = (p: number, a: number, b: number) => clampT((p - a) / (b - a));

// ---------------------------------------------------------------- Big-O growth chart
const CURVE_COLORS: Record<string, string> = {'1': '#34d399', logn: '#22d3ee', n: '#fbbf24', nlogn: '#fb923c', n2: '#f87171'};
export const BigO: React.FC<VisualProps> = (v) => {
  const {u, W, H} = v;
  const show: string[] = v.props.show;
  const cur = v.i >= 0 ? v.steps[v.i] : null;
  const shown: string[] = cur ? cur.shown : [];
  const focus: string = cur ? cur.focus : '';
  const L = 90 * u, R = W - 30 * u, T = 40 * u, B = H - 80 * u;
  const NX = 16, NY = 40;
  const X = (n: number) => L + ((n - 1) / (NX - 1)) * (R - L);
  const Y = (s: number) => B - (Math.min(s, NY * 1.08) / NY) * (B - T);
  const axisO = v.enter;
  return (
    <>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
        <defs>
          <clipPath id="bigo-clip"><rect x={L} y={T - 6 * u} width={R - L + 4 * u} height={B - T + 8 * u} /></clipPath>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1={L} x2={R} y1={B - f * (B - T)} y2={B - f * (B - T)} stroke={COLORS.border} strokeWidth={1.5 * u} opacity={axisO} />
        ))}
        <line x1={L} x2={R} y1={B} y2={B} stroke={COLORS.textDim} strokeWidth={3 * u} opacity={axisO} />
        <line x1={L} x2={L} y1={T} y2={B} stroke={COLORS.textDim} strokeWidth={3 * u} opacity={axisO} />
        <g clipPath="url(#bigo-clip)">
          {show.map((k) => {
            const idx = shown.indexOf(k);
            if (idx < 0) return null;
            const isNew = cur && idx === shown.length - 1 && !focus;
            const draw = isNew ? ease(v.p) : 1;
            const pts = Array.from({length: 61}, (_, j) => 1 + (j / 60) * (NX - 1)).map((n) => `${X(n)},${Y(BIGO[k].f(n))}`).join(' ');
            const dim = focus && focus !== k ? 0.22 : 1;
            return (
              <polyline key={k} points={pts} fill="none" stroke={CURVE_COLORS[k]} strokeWidth={(focus === k ? 9 : 6) * u} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} opacity={dim} />
            );
          })}
        </g>
      </svg>
      {show.map((k) => {
        const idx = shown.indexOf(k);
        if (idx < 0) return null;
        // label where the curve leaves the chart (or at its end)
        let n = NX;
        for (let j = 1; j <= NX; j += 0.25) if (BIGO[k].f(j) > NY) { n = j; break; }
        const isNew = cur && idx === shown.length - 1 && !focus;
        const o = (isNew ? seg(v.p, 0.6, 1) : 1) * (focus && focus !== k ? 0.3 : 1);
        const top = n < NX;
        return (
          <div key={k} style={{position: 'absolute', left: Math.min(X(n), R - 10 * u), top: top ? T - 8 * u : Y(BIGO[k].f(n)), transform: `translate(${top ? '-50%' : '-100%'}, ${top ? '-100%' : '-120%'})`, opacity: o, padding: `${4 * u}px ${12 * u}px`, borderRadius: RADIUS.pill, background: withAlpha(CURVE_COLORS[k], 0.18), border: `${2 * u}px solid ${CURVE_COLORS[k]}`, color: COLORS.text, fontFamily: MONO, fontWeight: WEIGHT.heavy, fontSize: 28 * u, whiteSpace: 'nowrap'}}>
            {BIGO[k].label}
          </div>
        );
      })}
      <Label x={(L + R) / 2} y={B + 42 * u} text="input size (n) →" size={28 * u} opacity={axisO} />
      <div style={{position: 'absolute', left: L - 50 * u, top: (T + B) / 2, transform: 'translate(-50%, -50%) rotate(-90deg)', fontFamily: FONT, fontWeight: WEIGHT.semibold, fontSize: 28 * u, color: COLORS.textDim, opacity: axisO, whiteSpace: 'nowrap'}}>steps →</div>
    </>
  );
};

// ---------------------------------------------------------------- hash map
export const HashMap: React.FC<VisualProps> = (v) => {
  const {u, W, H, portrait} = v;
  const keys: string[] = v.props.keys;
  const nb: number = v.props.buckets;
  const {cur} = pair(v.steps, v.i);
  // geometry: keys -> hash box -> buckets
  const chipW = Math.min(170 * u, (W - 40 * u) / Math.max(keys.length, 3) - 14 * u), chipH = 58 * u;
  const keyPos = (k: number) => (portrait ? {x: W / 2 + (k - (keys.length - 1) / 2) * (chipW + 14 * u), y: H * 0.08} : {x: W * 0.12, y: H * 0.5 + (k - (keys.length - 1) / 2) * (chipH + 18 * u)});
  const hash = portrait ? {x: W / 2, y: H * 0.3} : {x: W * 0.4, y: H * 0.5};
  const bW = portrait ? Math.min(118 * u, (W - 20 * u) / nb - 10 * u) : 200 * u;
  const bH = portrait ? 60 * u : Math.min(64 * u, (H - 40 * u) / nb - 10 * u);
  const bucketPos = (b: number) => (portrait ? {x: W / 2 + (b - (nb - 1) / 2) * (bW + 10 * u), y: H * 0.5} : {x: W * 0.7, y: H * 0.5 + (b - (nb - 1) / 2) * (bH + 10 * u)});
  const slotPos = (b: number, depth: number) => {
    const p = bucketPos(b);
    return portrait ? {x: p.x, y: p.y + bH / 2 + 16 * u + (depth + 0.5) * (chipH * 0.9 + 8 * u)} : {x: p.x + bW / 2 + 16 * u + (depth + 0.5) * (chipW * 0.85 + 8 * u), y: p.y};
  };
  const table: string[][] = cur ? cur.table : Array.from({length: nb}, () => []);
  const placedBefore = (key: string) => cur && !(cur.mode === 'put' && cur.key === key) && table.some((c) => c.includes(key));
  const moving = cur ? cur.key : '';
  const t1 = seg(v.p, 0, 0.35), t2 = seg(v.p, 0.35, 0.6), t3 = seg(v.p, 0.6, 1);
  const chip = (text: string, x: number, y: number, state: 'idle' | 'active' | 'good' | 'bad', w = chipW, h = chipH, key?: string, o = 1) => (
    <Cell key={key} x={x} y={y} w={w} h={h} value={text} state={state} accent={v.accent} u={u} font={Math.min(28 * u, w / Math.max(4, text.length) * 1.5)} opacity={o} />
  );
  const activeBucket = cur ? cur.bucket : -1;
  return (
    <>
      {/* key source chips */}
      {keys.map((k, idx) => {
        const s = springAt(v.frame, v.fps, 2 + idx * 3, 'snappy');
        const gone = placedBefore(k) || (k === moving && cur?.mode === 'put');
        const p = keyPos(idx);
        return gone ? null : chip(k, p.x, p.y, 'idle', chipW, chipH, 'src' + k, s);
      })}
      {/* hash function */}
      <div style={{position: 'absolute', left: hash.x, top: hash.y, transform: 'translate(-50%, -50%)', opacity: v.enter, padding: `${16 * u}px ${30 * u}px`, borderRadius: RADIUS.md * u, background: withAlpha(v.accent, cur && t1 >= 1 && t3 < 1 ? 0.22 : 0.1), border: `${3 * u}px solid ${withAlpha(v.accent, 0.7)}`, fontFamily: MONO, fontWeight: WEIGHT.heavy, fontSize: 32 * u, color: COLORS.text, whiteSpace: 'nowrap', textAlign: 'center'}}>
        {cur && t2 > 0 && t3 < 1 ? `hash("${moving}") % ${nb} = ${activeBucket}` : 'hash(key) % ' + nb}
      </div>
      {/* buckets */}
      {Array.from({length: nb}, (_, b) => {
        const p = bucketPos(b);
        const hot = b === activeBucket && t3 > 0;
        return (
          <React.Fragment key={'b' + b}>
            <div style={{position: 'absolute', left: p.x - bW / 2, top: p.y - bH / 2, width: bW, height: bH, borderRadius: RADIUS.sm * u, border: `${2.5 * u}px solid ${hot ? v.accent : COLORS.border}`, background: hot ? withAlpha(v.accent, 0.15) : COLORS.surface, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: 26 * u, color: COLORS.textDim, opacity: v.enter}}>
              {b}
            </div>
            {table[b].map((k, depth) => {
              if (k === moving && cur?.mode === 'put') return null; // drawn while flying
              const s = slotPos(b, depth);
              const isLookup = cur?.mode === 'get' && cur.key === k && t3 > 0.5;
              return chip(k, s.x, s.y, isLookup ? 'good' : 'idle', portrait ? bW : chipW * 0.85, chipH * 0.9, `t${b}-${k}`);
            })}
          </React.Fragment>
        );
      })}
      {/* the key currently travelling */}
      {cur ? (() => {
        const fromP = cur.mode === 'put' ? keyPos(keys.indexOf(moving)) : portrait ? {x: W / 2, y: H * 0.08} : {x: W * 0.12, y: H * 0.12};
        const depth = cur.mode === 'put' ? table[activeBucket].indexOf(moving) : table[activeBucket].length;
        const toP = slotPos(activeBucket, Math.max(0, depth));
        const x = t3 > 0 ? lerp(hash.x, toP.x, ease(t3)) : lerp(fromP.x, hash.x, ease(t1));
        const y = t3 > 0 ? lerp(hash.y, toP.y, ease(t3)) : lerp(fromP.y, hash.y - chipH * 1.4, ease(t1));
        const done = t3 >= 1;
        if (cur.mode === 'get' && done && cur.hit) return null;
        const state = cur.mode === 'get' ? (done ? (cur.hit ? 'good' : 'bad') : 'active') : done ? 'idle' : 'active';
        return chip(cur.mode === 'get' ? `get ${moving}` : moving, x, y, state, portrait ? (done ? bW : chipW) : done ? chipW * 0.85 : chipW, done ? chipH * 0.9 : chipH, 'moving');
      })() : null}
    </>
  );
};

// ---------------------------------------------------------------- stack & queue
const Container: React.FC<VisualProps & {lifo: boolean}> = (v) => {
  const {u, W, H} = v;
  const {prev, cur} = pair(v.steps, v.i);
  const items: string[] = cur ? cur.items : [];
  const removed = cur && cur.op === 'remove' ? cur.value : null;
  const t = ease(v.p);
  if (v.lifo) {
    const boxW = Math.min(380 * u, W * 0.6), slotH = Math.min(86 * u, (H * 0.9 - 80 * u) / 6.5 - 10 * u);
    const bx = W / 2, bottom = H * 0.9;
    const slotY = (k: number) => bottom - 14 * u - slotH / 2 - k * (slotH + 10 * u);
    return (
      <>
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
          <path d={`M ${bx - boxW / 2 - 16 * u} ${bottom - 6.5 * (slotH + 10 * u)} V ${bottom} H ${bx + boxW / 2 + 16 * u} V ${bottom - 6.5 * (slotH + 10 * u)}`} fill="none" stroke={COLORS.textDim} strokeWidth={4 * u} strokeLinecap="round" opacity={v.enter} />
        </svg>
        {v.props.title ? <Label x={bx} y={bottom - 6.5 * (slotH + 10 * u) - 40 * u} text={v.props.title} size={30 * u} weight={WEIGHT.bold} color={COLORS.textMuted} opacity={v.enter} /> : null}
        {items.map((it, k) => {
          const isNew = cur?.op === 'add' && k === items.length - 1;
          const y = isNew ? lerp(slotY(k) - 260 * u, slotY(k), t) : slotY(k);
          return <Cell key={k + it} x={bx} y={y} w={boxW} h={slotH} value={it} state={isNew ? 'active' : k === items.length - 1 ? 'window' : 'idle'} accent={v.accent} u={u} opacity={isNew ? Math.min(1, v.p * 3) : 1} font={34 * u} />;
        })}
        {removed != null ? <Cell x={lerp(bx, bx + boxW * 0.75, t)} y={lerp(slotY(items.length), slotY(items.length) - 240 * u, t)} w={boxW} h={slotH} value={removed} state="good" accent={v.accent} u={u} opacity={1 - seg(v.p, 0.6, 1)} font={34 * u} /> : null}
        {items.length ? <Pointer x={bx + boxW / 2 + 40 * u} y={slotY(items.length - 1)} label="top" color={COLORS.accent2} u={u} below={false} opacity={v.enter} /> : null}
      </>
    );
  }
  // queue: front on the left, back on the right
  const n = 6;
  const cw = Math.min(150 * u, (W * 0.86) / n - 12 * u), ch = Math.min(110 * u, H * 0.22);
  const y = H * 0.48;
  const x0 = W / 2 - ((n - 1) * (cw + 12 * u)) / 2;
  const slotX = (k: number) => x0 + k * (cw + 12 * u);
  const shift = cur?.op === 'remove' ? 1 - t : 0; // items slide left after a dequeue
  return (
    <>
      <div style={{position: 'absolute', left: x0 - cw / 2 - 18 * u, top: y - ch / 2 - 18 * u, width: (n - 1) * (cw + 12 * u) + cw + 36 * u, height: ch + 36 * u, borderTop: `${4 * u}px solid ${COLORS.textDim}`, borderBottom: `${4 * u}px solid ${COLORS.textDim}`, opacity: v.enter}} />
      <Label x={x0 - cw / 2} y={y + ch / 2 + 60 * u} text="← front (out)" size={28 * u} align="left" opacity={v.enter} />
      <Label x={slotX(n - 1) + cw / 2} y={y + ch / 2 + 60 * u} text="back (in) ←" size={28 * u} align="right" opacity={v.enter} />
      {v.props.title ? <Label x={W / 2} y={y - ch / 2 - 70 * u} text={v.props.title} size={30 * u} weight={WEIGHT.bold} color={COLORS.textMuted} opacity={v.enter} /> : null}
      {items.map((it, k) => {
        const isNew = cur?.op === 'add' && k === items.length - 1;
        const x = isNew ? lerp(slotX(n - 1) + 260 * u, slotX(k), t) : slotX(k) + shift * (cw + 12 * u);
        return <Cell key={k + it} x={x} y={y} w={cw} h={ch} value={it} state={isNew ? 'active' : k === 0 ? 'window' : 'idle'} accent={v.accent} u={u} opacity={isNew ? Math.min(1, v.p * 3) : 1} font={34 * u} />;
      })}
      {removed != null ? <Cell x={lerp(slotX(0), slotX(0) - 220 * u, t)} y={lerp(y, y - 140 * u, t)} w={cw} h={ch} value={removed} state="good" accent={v.accent} u={u} opacity={1 - seg(v.p, 0.6, 1)} font={34 * u} /> : null}
      {prev == null && !cur ? null : null}
    </>
  );
};
export const Stack: React.FC<VisualProps> = (v) => <Container {...v} lifo />;
export const Queue: React.FC<VisualProps> = (v) => <Container {...v} lifo={false} />;

// ---------------------------------------------------------------- graph BFS / DFS
export const GraphSearch: React.FC<VisualProps> = (v) => {
  const {u, W, H, portrait} = v;
  const nodes: string[] = v.props.nodes;
  const edges: [string, string][] = v.props.edges;
  const {cur} = pair(v.steps, v.i);
  const levels = bfsLevels(nodes, edges, v.props.start);
  const maxL = Math.max(...levels);
  const panel = portrait ? 150 * u : 0;
  const GW = portrait ? W : W * 0.72, GH = H - panel;
  const pos: Record<string, {x: number; y: number}> = {};
  for (let l = 0; l <= maxL; l++) {
    const row = nodes.filter((_, k) => levels[k] === l);
    row.forEach((n, j) => {
      const along = (j + 1) / (row.length + 1);
      const depth = (l + 0.5) / (maxL + 1);
      pos[n] = portrait ? {x: along * GW, y: depth * GH} : {x: depth * GW, y: along * GH};
    });
  }
  const r = Math.min(58 * u, GW / 9, GH / ((maxL + 1) * 2.6));
  const visited = new Set<string>(cur ? cur.visited : []);
  const tree = new Set<string>((cur ? cur.tree : []).map(([a, b]: string[]) => a + '|' + b));
  const isTree = (a: string, b: string) => tree.has(a + '|' + b) || tree.has(b + '|' + a);
  const frontier: string[] = cur ? cur.frontier : [];
  const mode = v.props.mode === 'dfs' ? 'Stack (path)' : 'Queue';
  return (
    <>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        {edges.map(([a, b], k) => (
          <line key={k} x1={pos[a].x} y1={pos[a].y} x2={pos[b].x} y2={pos[b].y} stroke={isTree(a, b) ? v.accent : COLORS.border} strokeWidth={(isTree(a, b) ? 6 : 3) * u} opacity={v.enter} strokeLinecap="round" />
        ))}
      </svg>
      {nodes.map((n, k) => {
        const s = springAt(v.frame, v.fps, 2 + levels[k] * 4 + k, 'snappy');
        const isCur = cur && cur.current === n;
        const vis = visited.has(n);
        const inF = frontier.includes(n);
        const bg = isCur ? v.accent : vis ? withAlpha(v.accent, 0.35) : inF ? withAlpha(COLORS.accent2, 0.25) : COLORS.bg1;
        const bd = isCur ? v.accent : vis ? v.accent : inF ? COLORS.accent2 : COLORS.textDim;
        const pulse = isCur ? 1 + 0.12 * Math.sin(Math.min(1, v.p) * Math.PI) : 1;
        const order = cur ? cur.visited.indexOf(n) : -1;
        return (
          <React.Fragment key={n}>
            <div style={{position: 'absolute', left: pos[n].x - r, top: pos[n].y - r, width: 2 * r, height: 2 * r, borderRadius: '50%', background: bg, border: `${4 * u}px solid ${bd}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: Math.min(r * 0.8, (r * 2.6) / Math.max(1, n.length)), color: isCur ? '#0b1020' : COLORS.text, opacity: s, transform: `scale(${s * pulse})`, boxShadow: isCur ? `0 0 ${30 * u}px ${withAlpha(v.accent, 0.6)}` : 'none'}}>
              {n}
            </div>
            {order >= 0 ? <Label x={pos[n].x + r * 0.95} y={pos[n].y - r * 0.95} text={order + 1} size={22 * u} color={COLORS.text} weight={WEIGHT.heavy} mono /> : null}
          </React.Fragment>
        );
      })}
      {/* queue / stack panel */}
      <div style={{position: 'absolute', left: portrait ? 0 : GW + 30 * u, top: portrait ? GH + 10 * u : H * 0.2, width: portrait ? W : W - GW - 30 * u, opacity: v.enter, display: 'flex', flexDirection: 'column', gap: 10 * u, alignItems: portrait ? 'center' : 'flex-start'}}>
        <div style={{fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: 26 * u, color: COLORS.textDim}}>{mode}</div>
        <div style={{display: 'flex', flexDirection: portrait ? 'row' : 'column', gap: 10 * u, minHeight: 64 * u}}>
          {frontier.length ? frontier.map((n) => (
            <div key={n} style={{minWidth: 64 * u, padding: `${8 * u}px ${16 * u}px`, borderRadius: RADIUS.sm * u, background: withAlpha(COLORS.accent2, 0.18), border: `${2 * u}px solid ${COLORS.accent2}`, fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: 28 * u, color: COLORS.text, textAlign: 'center'}}>{n}</div>
          )) : <div style={{fontFamily: MONO, fontSize: 26 * u, color: COLORS.textDim}}>empty</div>}
        </div>
      </div>
    </>
  );
};

// ---------------------------------------------------------------- heap top-K
export const HeapTopK: React.FC<VisualProps> = (v) => {
  const {u, W, H} = v;
  const stream: number[] = v.props.stream;
  const k: number = v.props.k;
  const {prev, cur} = pair(v.steps, v.i);
  const heap: number[] = cur ? cur.heap : [];
  const prevHeap: number[] = prev ? prev.heap : [];
  // stream strip
  const n = stream.length;
  const cw = Math.min(100 * u, (W * 0.94) / n - 10 * u);
  const sx = (j: number) => W / 2 + (j - (n - 1) / 2) * (cw + 10 * u);
  const sy = H * 0.1;
  // tree (k <= 4: 3 levels)
  const levelH = Math.min(150 * u, H * 0.2);
  const r0 = Math.min(62 * u, levelH * 0.42);
  // the action pointer under the stream needs ~90u; keep the heap label below it
  const treeTop = Math.max(H * 0.38, sy + cw / 2 + 90 * u + 70 * u + r0);
  const nodePos = (idx: number) => {
    const level = Math.floor(Math.log2(idx + 1));
    const first = 2 ** level - 1;
    const span = W * 0.62 / 2 ** level;
    return {x: W / 2 + (idx - first - (2 ** level - 1) / 2) * span, y: treeTop + level * levelH};
  };
  const r = r0;
  return (
    <>
      <Label x={W / 2} y={sy - cw * 0.75} text="incoming numbers" size={24 * u} opacity={v.enter} />
      {stream.map((x, j) => {
        const st = cur ? (j < cur.at ? 'dim' : j === cur.at ? (cur.action === 'skip' ? 'bad' : 'active') : 'idle') : 'idle';
        return <Cell key={j} x={sx(j)} y={sy} w={cw} value={fmt(x)} state={st} accent={v.accent} u={u} opacity={springAt(v.frame, v.fps, 2 + j * 2, 'snappy')} />;
      })}
      {cur && cur.at < n ? <Pointer x={sx(cur.at)} y={sy + cw / 2 + 8 * u} label={cur.action} color={cur.action === 'skip' ? COLORS.bad : cur.action === 'replace' ? COLORS.accent2 : v.accent} u={u} /> : null}
      <Label x={W / 2} y={treeTop - r - 40 * u} text={`min-heap · keeps the top ${k}`} size={26 * u} color={COLORS.textMuted} weight={WEIGHT.bold} opacity={v.enter} />
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        {heap.map((_, idx) => (idx === 0 ? null : <line key={idx} x1={nodePos((idx - 1) >> 1).x} y1={nodePos((idx - 1) >> 1).y} x2={nodePos(idx).x} y2={nodePos(idx).y} stroke={COLORS.border} strokeWidth={4 * u} />))}
      </svg>
      {heap.map((x, idx) => {
        const p = nodePos(idx);
        const changed = prevHeap[idx] !== x;
        const s = changed ? interpolate(v.p, [0, 0.5, 1], [0.6, 1.12, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 1;
        return (
          <React.Fragment key={idx}>
            <div style={{position: 'absolute', left: p.x - r, top: p.y - r, width: 2 * r, height: 2 * r, borderRadius: '50%', background: idx === 0 ? withAlpha(COLORS.accent2, 0.22) : withAlpha(v.accent, 0.16), border: `${4 * u}px solid ${idx === 0 ? COLORS.accent2 : v.accent}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontWeight: WEIGHT.heavy, fontSize: r * 0.75, color: COLORS.text, transform: `scale(${s})`}}>
              {fmt(x)}
            </div>
            {idx === 0 ? <Label x={p.x + r + 16 * u} y={p.y} text="smallest" size={24 * u} color={COLORS.accent2} align="left" weight={WEIGHT.bold} /> : null}
          </React.Fragment>
        );
      })}
    </>
  );
};

export {hashOf};
