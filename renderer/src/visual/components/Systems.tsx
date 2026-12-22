// System design: architecture diagram with live requests, token-bucket rate limiter, database index.
import React from 'react';
import {interpolate} from 'remotion';
import {COLORS, FONT, MONO, RADIUS, WEIGHT, withAlpha} from '../../theme';
import {springAt} from '../../motion';
import {archLayers, dbRows} from '../sims';
import {KindIcon, Label, Packet, VisualProps, ease, lerp, pair, pop} from '../parts';

const clampT = (t: number) => Math.max(0, Math.min(1, t));
const seg = (p: number, a: number, b: number) => clampT((p - a) / (b - a));

// ---------------------------------------------------------------- architecture
export const archGeometry = (props: Record<string, any>, W: number, H: number, u: number, portrait: boolean) => {
  const nodes: {id: string; kind: string; label: string}[] = props.nodes;
  const layer = archLayers(nodes, props.links);
  const nL = Math.max(...Object.values(layer)) + 1;
  const byLayer: string[][] = Array.from({length: nL}, () => []);
  nodes.forEach((n) => byLayer[layer[n.id]].push(n.id));
  const maxRow = Math.max(...byLayer.map((r) => r.length));
  const across = portrait ? W : H, along = portrait ? H : W;
  const cw = Math.min(portrait ? 250 * u : 270 * u, (portrait ? across : along) / (portrait ? maxRow : nL) - 40 * u);
  const ch = Math.min(150 * u, (portrait ? along / nL : across / maxRow) - 40 * u);
  const pos: Record<string, {x: number; y: number}> = {};
  byLayer.forEach((row, l) => {
    row.forEach((id, j) => {
      const a = (j + 0.5) / row.length, d = (l + 0.5) / nL;
      pos[id] = portrait ? {x: a * W, y: d * H} : {x: d * W, y: a * H};
    });
  });
  return {pos, cw, ch};
};

const PACKET: Record<string, string> = {req: '#38bdf8', res: '#34d399', rep: '#c084fc'};
const BADGE: Record<string, string> = {good: '#34d399', bad: '#f87171', add: '#fbbf24', note: '#cbd5e1'};

export const Architecture: React.FC<VisualProps> = (v) => {
  const {u, W, H, portrait} = v;
  const nodes: {id: string; kind: string; label: string}[] = v.props.nodes;
  const links: [string, string][] = v.props.links;
  const {pos, cw, ch} = archGeometry(v.props, W, H, u, portrait);
  const {cur} = pair(v.steps, v.i);
  const failed = new Set<string>(cur ? cur.failed : []);
  const active = new Set<string>(cur ? cur.active : []);
  const pk = cur?.packet;
  const linkActive = (a: string, b: string) => pk && ((pk.from === a && pk.to === b) || (pk.from === b && pk.to === a));
  return (
    <>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        {links.map(([a, b], k) => {
          const s = springAt(v.frame, v.fps, 6 + k * 3, 'soft');
          const on = linkActive(a, b);
          const x1 = pos[a].x, y1 = pos[a].y, x2 = pos[b].x, y2 = pos[b].y;
          const len = Math.hypot(x2 - x1, y2 - y1);
          return (
            <line key={k} x1={x1} y1={y1} x2={lerp(x1, x2, s)} y2={lerp(y1, y2, s)} stroke={on ? PACKET[pk.kind] : withAlpha(COLORS.textDim, 0.55)} strokeWidth={(on ? 5 : 3) * u} strokeDasharray={on ? 'none' : `${10 * u} ${10 * u}`} strokeDashoffset={-v.frame * 0.6 * u} opacity={len ? 1 : 0} strokeLinecap="round" />
          );
        })}
      </svg>
      {pk ? <Packet x1={pos[pk.from].x} y1={pos[pk.from].y} x2={pos[pk.to].x} y2={pos[pk.to].y} t={v.p} color={PACKET[pk.kind]} u={u} label={pk.label || undefined} /> : null}
      {nodes.map((n, k) => {
        const s = springAt(v.frame, v.fps, 2 + k * 3, 'snappy');
        const isFail = failed.has(n.id);
        const isOn = active.has(n.id) && !isFail;
        const queued: string[] = (cur?.queued || {})[n.id] || [];
        const color = isFail ? COLORS.bad : isOn ? v.accent : COLORS.border;
        return (
          <div key={n.id} style={{position: 'absolute', left: pos[n.id].x - cw / 2, top: pos[n.id].y - ch / 2, width: cw, height: ch, opacity: s * (isFail ? 0.75 : 1), transform: `scale(${(0.85 + 0.15 * s) * (isOn ? 1.04 : 1)})`, borderRadius: RADIUS.md * u, background: `linear-gradient(${isFail ? withAlpha(COLORS.bad, 0.14) : isOn ? withAlpha(v.accent, 0.16) : 'rgba(255,255,255,0.03)'}, ${isFail ? withAlpha(COLORS.bad, 0.14) : isOn ? withAlpha(v.accent, 0.16) : 'rgba(255,255,255,0.03)'}), ${COLORS.bg1}`, border: `${3 * u}px solid ${color}`, boxShadow: isOn ? `0 0 ${34 * u}px ${withAlpha(v.accent, 0.35)}` : `0 ${8 * u}px ${24 * u}px rgba(0,0,0,0.35)`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 * u}}>
            <KindIcon kind={n.kind} size={Math.min(56 * u, ch * 0.42)} color={isFail ? COLORS.bad : isOn ? v.accent : COLORS.textMuted} />
            <div style={{fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: Math.min(30 * u, (cw / Math.max(6, n.label.length)) * 1.6), color: COLORS.text, textAlign: 'center', lineHeight: 1.1, padding: `0 ${8 * u}px`}}>{n.label}</div>
            {isFail ? <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: ch * 0.7, color: withAlpha(COLORS.bad, 0.5), fontFamily: FONT, fontWeight: WEIGHT.black}}>✕</div> : null}
            {queued.length ? (
              <div style={{position: 'absolute', bottom: -18 * u, display: 'flex', gap: 6 * u}}>
                {queued.map((q, j) => <div key={j} style={{padding: `${2 * u}px ${8 * u}px`, borderRadius: RADIUS.sm * u, background: withAlpha(COLORS.accent2, 0.9), color: '#0b1020', fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: 18 * u}}>{q}</div>)}
              </div>
            ) : null}
          </div>
        );
      })}
      {cur?.badge && cur.badge.text ? (() => {
        const b = cur.badge;
        const s = pop(seg(v.p, 0.1, 0.6));
        return (
          <div style={{position: 'absolute', left: pos[b.node].x + cw / 2 - 12 * u, top: pos[b.node].y - ch / 2 + 4 * u, transform: `translate(-50%, -50%) scale(${s})`, zIndex: 2, padding: `${6 * u}px ${16 * u}px`, borderRadius: RADIUS.pill, background: BADGE[b.kind], color: '#0b1020', fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 26 * u, whiteSpace: 'nowrap'}}>
            {b.text}
          </div>
        );
      })() : null}
    </>
  );
};

// ---------------------------------------------------------------- token bucket rate limiter
export const RateLimiter: React.FC<VisualProps> = (v) => {
  const {u, W, H, portrait} = v;
  const cap: number = v.props.capacity;
  const {prev, cur} = pair(v.steps, v.i);
  const tokens = cur ? cur.tokens : cap;
  const prevTokens = prev ? prev.tokens : cap;
  const client = {x: W * 0.12, y: H * 0.45}, gate = {x: W * 0.5, y: H * 0.45}, server = {x: W * 0.88, y: H * 0.45};
  const bw = Math.min(300 * u, W * 0.36), bh = Math.min(230 * u, H * 0.34);
  const tr = Math.min(28 * u, (bw - 40 * u) / (Math.min(cap, 3) * 2.6));
  const tokenPos = (k: number) => {
    const perRow = 3;
    const row = Math.floor(k / perRow), col = k % perRow;
    return {x: gate.x + (col - 1) * tr * 2.6, y: gate.y + bh / 2 - 30 * u - tr - row * tr * 2.4};
  };
  const res = cur?.result;
  const t = ease(v.p);
  const box = (x: number, y: number, label: string, kind: string, color: string) => (
    <div style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%, -50%)', width: Math.min(170 * u, W * 0.2), padding: `${16 * u}px 0`, borderRadius: RADIUS.md * u, border: `${3 * u}px solid ${color}`, background: COLORS.bg1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 * u, opacity: v.enter}}>
      <KindIcon kind={kind} size={46 * u} color={color} />
      <div style={{fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: 24 * u, color: COLORS.text}}>{label}</div>
    </div>
  );
  return (
    <>
      {box(client.x, client.y, 'Clients', 'user', COLORS.textMuted)}
      {box(server.x, server.y, 'API', 'service', res === 'ok' ? COLORS.good : COLORS.textMuted)}
      {/* bucket */}
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        <path d={`M ${gate.x - bw / 2} ${gate.y - bh / 2} L ${gate.x - bw / 2 + 24 * u} ${gate.y + bh / 2} H ${gate.x + bw / 2 - 24 * u} L ${gate.x + bw / 2} ${gate.y - bh / 2}`} fill={withAlpha(v.accent, 0.08)} stroke={v.accent} strokeWidth={4 * u} strokeLinejoin="round" opacity={v.enter} />
        <line x1={client.x + 90 * u} y1={client.y} x2={gate.x - bw / 2} y2={gate.y} stroke={COLORS.border} strokeWidth={3 * u} strokeDasharray={`${8 * u} ${8 * u}`} />
        <line x1={gate.x + bw / 2} y1={gate.y} x2={server.x - 90 * u} y2={server.y} stroke={COLORS.border} strokeWidth={3 * u} strokeDasharray={`${8 * u} ${8 * u}`} />
      </svg>
      <Label x={gate.x} y={gate.y - bh / 2 - 30 * u} text={`token bucket · ${tokens}/${cap}`} size={28 * u} color={COLORS.text} weight={WEIGHT.heavy} opacity={v.enter} />
      {Array.from({length: cap}, (_, k) => {
        const p = tokenPos(k);
        const has = k < tokens;
        const had = k < prevTokens;
        const o = has && had ? 1 : has && !had ? t : !has && had ? 1 - t : 0;
        const dy = has && !had ? (1 - t) * -bh * 0.8 : !has && had ? -t * 40 * u : 0;
        return <div key={k} style={{position: 'absolute', left: p.x - tr, top: p.y - tr + dy, width: 2 * tr, height: 2 * tr, borderRadius: '50%', background: COLORS.accent2, boxShadow: `0 0 ${14 * u}px ${withAlpha(COLORS.accent2, 0.6)}`, opacity: o}} />;
      })}
      {/* the request of this step */}
      {cur && (res === 'ok' || res === 'reject') ? (() => {
        const toOk = res === 'ok';
        const x = t < 0.5 ? lerp(client.x, gate.x, t * 2) : toOk ? lerp(gate.x, server.x, (t - 0.5) * 2) : gate.x + (t - 0.5) * 60 * u;
        const y = t < 0.5 ? client.y : toOk ? server.y : lerp(gate.y, gate.y + bh * 0.95, (t - 0.5) * 2);
        return (
          <div style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%, -50%)', padding: `${6 * u}px ${14 * u}px`, borderRadius: RADIUS.pill, background: t > 0.5 ? (toOk ? COLORS.good : COLORS.bad) : '#38bdf8', color: '#0b1020', fontFamily: MONO, fontWeight: WEIGHT.heavy, fontSize: 24 * u, whiteSpace: 'nowrap', opacity: interpolate(t, [0, 0.05, 0.92, 1], [0, 1, 1, toOk ? 0 : 1])}}>
            {t > 0.5 ? (toOk ? '200' : '429') : `req ${cur.req}`}
          </div>
        );
      })() : null}
      {res === 'refill' ? <Label x={gate.x} y={gate.y - bh / 2 - 80 * u} text={`+${v.props.refill} refill`} size={30 * u} color={COLORS.accent2} weight={WEIGHT.heavy} opacity={1 - seg(v.p, 0.7, 1) * 0.6} /> : null}
      <div style={{position: 'absolute', left: W / 2, top: H * 0.9, transform: 'translate(-50%, -50%)', display: 'flex', gap: (portrait ? 30 : 60) * u, fontFamily: MONO, fontWeight: WEIGHT.heavy, fontSize: 30 * u, opacity: v.enter}}>
        <span style={{color: COLORS.good}}>✓ served {cur ? cur.served : 0}</span>
        <span style={{color: COLORS.bad}}>✕ 429 {cur ? cur.rejected : 0}</span>
      </div>
    </>
  );
};

// ---------------------------------------------------------------- database index
export const DbIndex: React.FC<VisualProps & {q: number}> = (v) => {
  const {u, W, H, portrait} = v;
  const {rows, at} = dbRows(v.props.column, v.props.target);
  const phase: string = v.i >= 0 ? v.steps[v.i].phase : 'table';
  const q = v.q;
  // table
  const TW = portrait ? W * 0.9 : W * 0.5, TX = portrait ? W * 0.05 : W * 0.02;
  // portrait: the index tree is anchored to the bottom of the stage, the table fills what is left above it
  const pLvl = 78 * u, pIY = H - 27 * u - 70 * u - 2 * pLvl;
  const rowH = portrait ? Math.min(50 * u, (pIY - 27 * u - 70 * u - H * 0.02) / (rows.length + 1)) : Math.min(50 * u, (H * 0.85) / (rows.length + 1));
  const TY = portrait ? H * 0.02 : (H - rowH * (rows.length + 1)) / 2;
  const scanned = phase === 'scan' ? Math.min(at, Math.floor(q * 1.25 * (at + 1))) : phase === 'table' ? -1 : at;
  const scanDone = phase === 'scan' ? q * 1.25 >= 1 : phase !== 'table';
  const seekHit = phase === 'seek' && q > 0.7;
  // index tree
  const sorted = [...rows].sort();
  // 4 leaves of sorted values; separators: root = first of leaf 2, left = first of leaf 1, right = first of leaf 3
  const bounds = [0, 1, 2, 3, 4].map((k) => Math.round((k * sorted.length) / 4));
  const leaves = [0, 1, 2, 3].map((k) => sorted.slice(bounds[k], bounds[k + 1]));
  const leaf = leaves.findIndex((g) => g.includes(rows[at]));
  const short = (s: string, n = 5) => (s.length > n ? s.slice(0, n) + '…' : s);
  const IX = portrait ? W * 0.5 : W * 0.78, IY = portrait ? pIY : H * 0.12;
  const lvlH = portrait ? pLvl : H * 0.3;
  const span = portrait ? W * 0.85 : W * 0.4;
  const nodeW = Math.min(170 * u, span / 4 - 14 * u), nodeH = 54 * u;
  const tree = [
    [{x: IX, label: `< ${short(leaves[2][0])} ≤`}],
    [{x: IX - span / 4, label: `< ${short(leaves[1][0])} ≤`}, {x: IX + span / 4, label: `< ${short(leaves[3][0])} ≤`}],
    [0, 1, 2, 3].map((k) => ({x: IX + (k - 1.5) * (span / 4), label: `${short(leaves[k][0], 4)}–${short(leaves[k][leaves[k].length - 1], 4)}`})),
  ];
  const path = [0, leaf < 2 ? 0 : 1, leaf];
  const showIndex = phase === 'index' || phase === 'seek';
  const hop = phase === 'seek' ? Math.floor(q * 4) : -1; // 0 root, 1 mid, 2 leaf, 3 row
  return (
    <>
      <div style={{position: 'absolute', left: TX, top: TY, width: TW, opacity: v.enter, fontFamily: MONO, fontSize: rowH * (portrait ? 0.58 : 0.48), color: COLORS.textMuted}}>
        <div style={{height: rowH, display: 'flex', alignItems: 'center', gap: 16 * u, padding: `0 ${14 * u}px`, color: COLORS.textDim, fontFamily: FONT, fontWeight: WEIGHT.bold, borderBottom: `${2 * u}px solid ${COLORS.border}`}}>
          <span style={{width: '18%'}}>id</span><span>{v.props.table}.{v.props.column}</span>
        </div>
        {rows.map((r, k) => {
          const isScan = phase === 'scan' && k === scanned && !scanDone;
          const checked = k < scanned || (scanDone && phase === 'scan' && k <= at);
          const hit = (k === at && ((phase === 'scan' && scanDone) || seekHit || phase === 'index'));
          return (
            <div key={k} style={{height: rowH, display: 'flex', alignItems: 'center', gap: 16 * u, padding: `0 ${14 * u}px`, borderRadius: RADIUS.sm * u, background: hit ? withAlpha(COLORS.good, 0.22) : isScan ? withAlpha(COLORS.bad, 0.22) : checked && phase === 'scan' ? 'rgba(255,255,255,0.05)' : 'transparent', color: hit ? COLORS.text : COLORS.textMuted, fontWeight: hit ? WEIGHT.heavy : WEIGHT.semibold}}>
              <span style={{width: '18%', color: COLORS.textDim}}>{k + 1}</span><span>{r}</span>
            </div>
          );
        })}
      </div>
      {phase === 'scan' ? <Label x={TX + TW / 2} y={TY + rowH * (rows.length + 1) + 30 * u} text={`checked ${Math.min(at + 1, scanned + 1)} row${scanned ? 's' : ''}`} size={28 * u} color={COLORS.bad} weight={WEIGHT.heavy} /> : null}
      {showIndex ? (
        <>
          <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
            {[[0, 0, 1, 0], [0, 0, 1, 1], [1, 0, 2, 0], [1, 0, 2, 1], [1, 1, 2, 2], [1, 1, 2, 3]].map(([l1, a, l2, b], k) => {
              const on = phase === 'seek' && path[l1] === a && path[l2] === b && hop >= l2;
              return <line key={k} x1={tree[l1][a].x} y1={IY + l1 * lvlH + nodeH / 2} x2={tree[l2][b].x} y2={IY + l2 * lvlH - nodeH / 2} stroke={on ? COLORS.good : COLORS.border} strokeWidth={(on ? 5 : 3) * u} />;
            })}
            {phase === 'seek' && hop >= 3 ? (
              <path d={`M ${tree[2][leaf].x} ${IY + 2 * lvlH + nodeH / 2} Q ${portrait ? tree[2][leaf].x : IX - span * 0.6} ${portrait ? IY + 2 * lvlH + 120 * u : TY + rowH * (at + 1.5)} ${portrait ? TX + TW * 0.6 : TX + TW} ${TY + rowH * (at + 1.5)}`} fill="none" stroke={COLORS.good} strokeWidth={4 * u} strokeDasharray={`${10 * u} ${8 * u}`} />
            ) : null}
          </svg>
          {tree.map((lvl, l) => lvl.map((nd, k) => {
            const on = phase === 'seek' && path[l] === k && hop >= l;
            const s = springAt(v.frame - 0, v.fps, 0, 'snappy');
            return (
              <div key={`${l}-${k}`} style={{position: 'absolute', left: nd.x - nodeW / 2, top: IY + l * lvlH - nodeH / 2, width: nodeW, height: nodeH, borderRadius: RADIUS.sm * u, border: `${3 * u}px solid ${on ? COLORS.good : v.accent}`, background: `linear-gradient(${on ? withAlpha(COLORS.good, 0.2) : withAlpha(v.accent, 0.1)}, ${on ? withAlpha(COLORS.good, 0.2) : withAlpha(v.accent, 0.1)}), ${COLORS.bg1}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: Math.min(22 * u, nodeW / 9), color: COLORS.text, opacity: phase === 'index' ? seg(v.p, l * 0.25, l * 0.25 + 0.5) : s}}>
                {nd.label}
              </div>
            );
          }))}
          <Label x={IX} y={IY - nodeH / 2 - 34 * u} text={`index on ${v.props.column}`} size={26 * u} color={v.accent} weight={WEIGHT.heavy} />
          {phase === 'seek' ? <Label x={IX} y={IY + 2 * lvlH + nodeH / 2 + 44 * u} text={`${Math.min(3, hop + 1)} hop${hop ? 's' : ''}`} size={28 * u} color={COLORS.good} weight={WEIGHT.heavy} /> : null}
        </>
      ) : null}
    </>
  );
};
