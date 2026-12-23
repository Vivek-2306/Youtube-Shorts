// Phase 4 visuals for infrastructure and security: Kafka partitions, load balancing, DNS + CDN, JWT, Docker layers.
import React from 'react';
import {interpolate} from 'remotion';
import {COLORS, FONT, MONO, RADIUS, WEIGHT, withAlpha} from '../../theme';
import {KindIcon, Label, Packet, VisualProps, ease, lerp, pair} from '../parts';
import {fakeIp, jwtParts, kafkaPlan} from '../sims4';

type Pt = {x: number; y: number};

/** A rounded node with an icon and a name (used by most of these diagrams). */
export const NodeBox: React.FC<{at: Pt; w: number; label: string; kind: string; color: string; u: number; glow?: number; sub?: string; opacity?: number; dim?: boolean}> = ({at, w, label, kind, color, u, glow = 0, sub, opacity = 1, dim}) => (
  <div style={{position: 'absolute', left: at.x, top: at.y, transform: 'translate(-50%, -50%)', width: w, padding: `${12 * u}px ${8 * u}px`, borderRadius: RADIUS.md * u, border: `${3 * u}px solid ${color}`, background: glow ? withAlpha(color, 0.12 + 0.12 * glow) : COLORS.bg1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 * u, opacity: opacity * (dim ? 0.4 : 1), boxShadow: glow ? `0 0 ${30 * u * glow}px ${withAlpha(color, 0.55)}` : 'none'}}>
    <KindIcon kind={kind} size={40 * u} color={color} />
    <div style={{fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: Math.min(24 * u, (w / Math.max(4, label.length)) * 1.6), color: COLORS.text, textAlign: 'center', lineHeight: 1.1}}>{label}</div>
    {sub ? <div style={{fontFamily: MONO, fontSize: 20 * u, color: COLORS.textMuted, whiteSpace: 'nowrap'}}>{sub}</div> : null}
  </div>
);

const PART_COLORS = ['#38bdf8', '#a78bfa', '#34d399'];

// ---------------------------------------------------------------- Kafka
export const Kafka: React.FC<VisualProps> = (v) => {
  const {u, W, H, accent, props} = v;
  const K = React.useMemo(() => kafkaPlan(props), [props]);
  const {prev, cur} = pair(v.steps, v.i);
  const produced = cur ? cur.produced : 0;
  const read: number[] = cur ? cur.read : new Array(props.partitions).fill(0);
  const t = ease(v.p);
  const prodAt = {x: W / 2, y: 60 * u};
  const laneTop = 170 * u, laneH = Math.min(120 * u, (H - 420 * u) / props.partitions);
  const maxLen = Math.max(...K.logs.map((l) => l.length), 1);
  const cell = Math.min(110 * u, (W - 200 * u) / Math.max(maxLen, 4));
  const laneX = 150 * u;
  const slot = (part: number, off: number) => ({x: laneX + off * cell + cell / 2, y: laneTop + part * laneH + laneH / 2});
  const consY = laneTop + props.partitions * laneH + 110 * u;
  const consX = (c: number) => (W / (props.consumers + 1)) * (c + 1);
  return (
    <>
      <NodeBox at={prodAt} w={190 * u} label="Producer" kind="service" color={COLORS.textMuted} u={u} glow={cur?.tag === 'produce' ? 1 - t : 0} />
      <Label x={W / 2} y={laneTop - 26 * u} text={`topic: ${props.topic}`} size={26 * u} color={accent} weight={WEIGHT.heavy} mono />
      {K.logs.map((log, pi) => (
        <React.Fragment key={pi}>
          <div style={{position: 'absolute', left: 10 * u, top: laneTop + pi * laneH + laneH * 0.15, height: laneH * 0.7, width: W - 20 * u, borderRadius: 12 * u, border: `${2 * u}px solid ${withAlpha(PART_COLORS[pi], 0.5)}`, background: withAlpha(PART_COLORS[pi], 0.06)}} />
          <Label x={30 * u} y={laneTop + pi * laneH + laneH / 2} text={`P${pi}`} size={28 * u} color={PART_COLORS[pi]} weight={WEIGHT.heavy} align="left" mono />
          {log.map((m, off) => {
            const idx = K.placed.findIndex((x: any) => x.part === pi && x.offset === off);
            if (idx >= produced) return null;
            const s = slot(pi, off);
            const arriving = cur?.tag === 'produce' && cur.msg === idx;
            const consumed = off < read[pi];
            const from = prodAt;
            const x = arriving ? lerp(from.x, s.x, t) : s.x, y = arriving ? lerp(from.y + 40 * u, s.y, t) : s.y;
            return (
              <div key={off} style={{position: 'absolute', left: x - cell * 0.44, top: y - laneH * 0.28, width: cell * 0.88, height: laneH * 0.56, borderRadius: 8 * u, background: consumed ? withAlpha(PART_COLORS[pi], 0.25) : PART_COLORS[pi], color: consumed ? COLORS.textMuted : '#0b1020', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontWeight: WEIGHT.heavy, fontSize: Math.min(24 * u, cell * 0.24), lineHeight: 1.05}}>
                <span>{m.key}</span>
                <span style={{fontSize: Math.min(17 * u, cell * 0.17), fontWeight: WEIGHT.semibold}}>#{off}</span>
              </div>
            );
          })}
          {/* consumer offset pointer */}
          {cur?.assigned ? <div style={{position: 'absolute', left: laneX + read[pi] * cell - 2 * u + (prev && prev.read && prev.read[pi] !== read[pi] ? (t - 1) * cell : 0), top: laneTop + pi * laneH + laneH * 0.1, width: 4 * u, height: laneH * 0.8, background: '#fff', borderRadius: 2 * u, boxShadow: '0 0 8px #fff'}} /> : null}
        </React.Fragment>
      ))}
      {cur?.assigned ? (
        <>
          <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
            {K.owner.map((c, pi) => <line key={pi} x1={consX(c)} y1={consY - 50 * u} x2={W - 30 * u} y2={laneTop + pi * laneH + laneH / 2} stroke={withAlpha(PART_COLORS[pi], 0.7)} strokeWidth={3 * u} strokeDasharray={`${8 * u} ${8 * u}`} opacity={cur.tag === 'assign' ? t : 1} />)}
          </svg>
          {Array.from({length: props.consumers}, (_, c) => <NodeBox key={c} at={{x: consX(c), y: consY}} w={Math.min(200 * u, W / (props.consumers + 0.6))} label={`Consumer ${c + 1}`} kind="worker" color={COLORS.good} u={u} sub={`reads P${K.owner.map((o, pi) => (o === c ? pi : -1)).filter((x) => x >= 0).join(', P')}`} opacity={cur.tag === 'assign' ? t : 1} />)}
        </>
      ) : null}
    </>
  );
};

// ---------------------------------------------------------------- load balancer
export const LoadBalancer: React.FC<VisualProps> = (v) => {
  const {u, W, H, accent, props} = v;
  const cur = v.i >= 0 ? v.steps[v.i] : v.steps[0];
  const n = props.servers.length;
  const t = v.p;
  const client = {x: W / 2, y: 70 * u}, lb = {x: W / 2, y: H * 0.38};
  const sv = (i: number) => ({x: (W / (n + 1)) * (i + 1), y: H * 0.78});
  const down = new Set<number>(cur.down);
  const bw = Math.min(200 * u, W / (n + 0.4));
  return (
    <>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        <line x1={client.x} y1={client.y} x2={lb.x} y2={lb.y} stroke={COLORS.border} strokeWidth={3 * u} />
        {props.servers.map((_: string, i: number) => <line key={i} x1={lb.x} y1={lb.y} x2={sv(i).x} y2={sv(i).y} stroke={down.has(i) ? withAlpha(COLORS.bad, 0.4) : cur.to === i ? accent : COLORS.border} strokeWidth={(cur.to === i ? 5 : 3) * u} strokeDasharray={down.has(i) ? `${8 * u} ${10 * u}` : undefined} />)}
      </svg>
      <NodeBox at={client} w={180 * u} label="Users" kind="user" color={COLORS.textMuted} u={u} />
      <NodeBox at={lb} w={240 * u} label="Load balancer" kind="lb" color={accent} u={u} glow={cur.tag === 'route' ? 1 - ease(t) * 0.7 : 0} sub={props.algo === 'leastConn' ? 'least connections' : props.algo === 'hash' ? 'hash' : 'round robin'} />
      {props.servers.map((s: string, i: number) => (
        <React.Fragment key={i}>
          <NodeBox at={sv(i)} w={bw} label={s} kind="service" color={down.has(i) ? COLORS.bad : cur.to === i ? COLORS.good : COLORS.textMuted} u={u} glow={cur.to === i ? 1 : 0} dim={down.has(i)} sub={props.algo === 'leastConn' ? `${cur.active[i]} open` : undefined} />
          {down.has(i) ? <Label x={sv(i).x} y={sv(i).y} text="✕" size={110 * u} color={COLORS.bad} weight={WEIGHT.black} /> : null}
          <Label x={sv(i).x} y={sv(i).y + 110 * u} text={`${cur.count[i]} req`} size={30 * u} color={COLORS.text} weight={WEIGHT.heavy} mono />
        </React.Fragment>
      ))}
      {cur.tag === 'route' && cur.to >= 0 ? (
        <>
          {t < 0.5 ? <Packet x1={client.x} y1={client.y + 50 * u} x2={lb.x} y2={lb.y - 50 * u} t={t * 2} color="#38bdf8" u={u} label={`req ${cur.req}`} /> : <Packet x1={lb.x} y1={lb.y + 50 * u} x2={sv(cur.to).x} y2={sv(cur.to).y - 50 * u} t={(t - 0.5) * 2} color="#38bdf8" u={u} label={`req ${cur.req}`} />}
        </>
      ) : null}
    </>
  );
};

// ---------------------------------------------------------------- DNS (+ CDN)
export const Dns: React.FC<VisualProps> = (v) => {
  const {u, W, H, accent, props} = v;
  const cur = v.i >= 0 ? v.steps[v.i] : null;
  const t = v.p;
  const cdn = props.cdn;
  const ip = props.ip || fakeIp(props.domain);
  const tld = '.' + props.domain.split('.').pop();
  const top = cdn ? 0.14 : 0.18;
  const pos: Record<string, Pt> = {
    browser: {x: W * 0.2, y: H * top}, resolver: {x: W * 0.2, y: H * (cdn ? 0.47 : 0.6)},
    root: {x: W * 0.76, y: H * top}, tld: {x: W * 0.76, y: H * (cdn ? 0.36 : 0.45)}, auth: {x: W * 0.76, y: H * (cdn ? 0.58 : 0.74)},
    edge: {x: W * 0.2, y: H * 0.84}, origin: {x: W * 0.76, y: H * 0.84}, server: {x: W * 0.2, y: H * 0.88},
  };
  const order = v.steps.map((s) => s.tag);
  const reached = (tag: string) => cur && order.indexOf(tag) >= 0 && order.indexOf(tag) <= v.i;
  const box = (id: string, label: string, kind: string, sub?: string) => {
    const on = cur && (cur.at === id || cur.to === id);
    const seen = id === 'browser' || id === 'resolver' || reached(id === 'edge' ? 'connect' : id === 'origin' ? 'miss' : id === 'server' ? 'connect' : id);
    return <NodeBox at={pos[id]} w={Math.min(250 * u, W * 0.34)} label={label} kind={kind} color={on ? accent : COLORS.textMuted} u={u} glow={on ? 0.8 : 0} sub={sub} opacity={seen ? 1 : 0.25} />;
  };
  // replies travel back to the resolver
  const back = cur && ['root', 'tld', 'auth'].includes(cur.tag);
  const reply = cur?.tag === 'root' ? `ask ${tld}` : cur?.tag === 'tld' ? 'ask NS' : cur?.tag === 'auth' ? ip : '';
  const legs = cur ? (back ? [[cur.at, cur.to, '?'], [cur.to, cur.at, reply]] : [[cur.at, cur.to, cur.tag === 'answer' ? ip : cur.tag === 'ask' ? props.domain : cur.tag === 'hit' ? '200 OK' : cur.tag === 'miss' ? 'fetch' : 'GET']]) : [];
  const leg = legs.length === 2 ? (t < 0.5 ? 0 : 1) : 0;
  const lt = legs.length === 2 ? (t < 0.5 ? t * 2 : (t - 0.5) * 2) : t;
  return (
    <>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        {[['browser', 'resolver'], ['resolver', 'root'], ['resolver', 'tld'], ['resolver', 'auth'], ...(cdn ? [['browser', 'edge'], ['edge', 'origin']] : [['browser', 'server']])].map(([a, b], k) => (
          <line key={k} x1={pos[a].x} y1={pos[a].y} x2={pos[b].x} y2={pos[b].y} stroke={COLORS.border} strokeWidth={2.5 * u} strokeDasharray={`${8 * u} ${8 * u}`} />
        ))}
      </svg>
      {box('browser', 'Browser', 'client', reached('cache') ? `${props.domain} → cached` : undefined)}
      {box('resolver', 'Resolver', 'dns', reached('answer') ? `cached ${ip}` : undefined)}
      {box('root', 'Root server', 'dns', '.')}
      {box('tld', `${tld} server`, 'dns', tld)}
      {box('auth', 'Name server', 'dns', props.domain)}
      {cdn ? <>{box('edge', 'CDN edge', 'cdn', 'near you')}{box('origin', 'Origin', 'service', 'far away')}</> : box('server', 'Web server', 'service', ip)}
      {cur && legs[leg] && legs[leg][0] !== legs[leg][1] ? (() => {
        const [a, b, lab] = legs[leg] as string[];
        return <Packet x1={pos[a].x} y1={pos[a].y} x2={pos[b].x} y2={pos[b].y} t={lt} color={leg ? COLORS.good : '#38bdf8'} u={u} label={lab} />;
      })() : null}
      {cur?.tag === 'cache' ? <Label x={pos.browser.x} y={pos.browser.y + 110 * u} text="⚡ 0 ms" size={40 * u} color={COLORS.good} weight={WEIGHT.black} opacity={ease(t)} /> : null}
    </>
  );
};

// ---------------------------------------------------------------- JWT
export const Jwt: React.FC<VisualProps> = (v) => {
  const {u, W, H, props} = v;
  const J = React.useMemo(() => jwtParts(props.claims, props.tamper), [props]);
  const cur = v.i >= 0 ? v.steps[v.i] : null;
  const order = v.steps.map((s) => s.tag);
  const at = (tag: string) => (cur ? order.indexOf(tag) >= 0 && order.indexOf(tag) <= v.i : false);
  const t = ease(v.p);
  const isNow = (tag: string) => cur?.tag === tag;
  const tampered = at('tamper');
  const C = {h: '#fb7185', p: '#c084fc', s: '#22d3ee'};
  const boxW = W - 20 * u;
  const part = (y: number, color: string, title: string, body: React.ReactNode, on: boolean, now: boolean) => (
    <div style={{position: 'absolute', left: 10 * u, top: y, width: boxW, padding: `${14 * u}px ${20 * u}px`, borderRadius: RADIUS.md * u, border: `${3 * u}px solid ${color}`, background: withAlpha(color, now ? 0.16 : 0.06), opacity: on ? (now ? 0.3 + 0.7 * t : 1) : 0.12, boxSizing: 'border-box'}}>
      <div style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 24 * u, color, letterSpacing: 2 * u}}>{title}</div>
      <div style={{fontFamily: MONO, fontSize: 26 * u, color: COLORS.text, marginTop: 6 * u, wordBreak: 'break-all'}}>{body}</div>
    </div>
  );
  const claims = (tampered && J.bad ? J.bad : props.claims) as string[][];
  const pay = tampered ? J.badPayload : J.payload;
  const sig = J.sig; // the attacker cannot recompute it without the secret
  const tokH = H * 0.6;
  const verdict = at('reject') ? 'bad' : at('verify') && !tampered ? 'good' : '';
  return (
    <>
      {part(0, C.h, 'HEADER', '{"alg":"HS256","typ":"JWT"}', at('header'), isNow('header'))}
      {part(H * 0.15, C.p, 'PAYLOAD', <>{'{'}{claims.map(([k, val], i) => <span key={k} style={{color: tampered && props.tamper && k === props.tamper[0] ? COLORS.bad : undefined}}>"{k}":"{val}"{i < claims.length - 1 ? ',' : ''}</span>)}{'}'}</>, at('payload'), isNow('payload') || isNow('tamper'))}
      {part(H * 0.32, C.s, 'SIGNATURE', 'HMAC-SHA256(header.payload, 🔑 secret)', at('sign'), isNow('sign'))}
      {/* the token */}
      <div style={{position: 'absolute', left: 10 * u, top: H * 0.5, width: boxW, fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: 25 * u, lineHeight: 1.35, wordBreak: 'break-all', opacity: at('token') ? (isNow('token') ? t : 1) : 0, padding: `${14 * u}px ${18 * u}px`, borderRadius: RADIUS.sm * u, background: 'rgba(0,0,0,.35)', boxSizing: 'border-box'}}>
        <span style={{color: C.h}}>{J.header}</span>.<span style={{color: tampered ? COLORS.bad : C.p}}>{pay}</span>.<span style={{color: C.s}}>{sig}</span>
      </div>
      {verdict ? (
        <div style={{position: 'absolute', left: W / 2, top: tokH + H * 0.22, transform: `translate(-50%, -50%) scale(${(isNow('verify') || isNow('reject')) ? 0.6 + 0.4 * t : 1})`, display: 'flex', alignItems: 'center', gap: 16 * u, padding: `${16 * u}px ${30 * u}px`, borderRadius: RADIUS.pill, background: verdict === 'good' ? COLORS.good : COLORS.bad, color: '#0b1020', fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 40 * u, whiteSpace: 'nowrap'}}>
          {verdict === 'good' ? '✓ signature matches' : '✕ 401: signature mismatch'}
        </div>
      ) : null}
    </>
  );
};

// ---------------------------------------------------------------- Docker layers
export const Docker: React.FC<VisualProps> = (v) => {
  const {u, W, H, accent, props} = v;
  const {cur} = pair(v.steps, v.i);
  const built = cur ? cur.built : 0, run = cur ? cur.run : 0, cached = cur ? cur.cached : 0, rebuilt = cur ? cur.rebuilt : 0;
  const t = ease(v.p);
  const n = props.layers.length;
  const lh = Math.min(84 * u, (H - 140 * u) / n);
  const stackW = W * (run ? 0.6 : 0.9);
  const sx = 10 * u + (run ? 0 : W * 0.04);
  const bottom = H - 40 * u;
  const y = (k: number) => bottom - (k + 1) * lh;
  const ctrW = (W - stackW - 40 * u) * 0.95;
  return (
    <>
      {props.layers.map((l: string, k: number) => {
        if (k >= built) return null;
        const arriving = cur?.tag === 'layer' && k === built - 1;
        const isCached = (cur?.tag === 'cached' || cur?.tag === 'rebuild') && k < cached;
        const isRebuilt = cur?.tag === 'rebuild' && k >= cached;
        const color = isRebuilt ? accent : isCached ? COLORS.good : k === 0 ? '#60a5fa' : withAlpha('#ffffff', 0.5);
        return (
          <div key={k} style={{position: 'absolute', left: sx + (stackW - (stackW - k * 6 * u)) / 2, top: y(k) - (arriving ? (1 - t) * 80 * u : 0), width: stackW - k * 6 * u, height: lh - 8 * u, borderRadius: 10 * u, border: `${3 * u}px solid ${color}`, background: withAlpha(color, isRebuilt ? 0.25 * (0.6 + 0.4 * Math.sin(v.frame / 3)) : 0.1), display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${16 * u}px`, boxSizing: 'border-box', opacity: arriving ? t : 1}}>
            <span style={{fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: Math.min(26 * u, (stackW / Math.max(12, l.length)) * 1.45), color: COLORS.text, whiteSpace: 'nowrap', overflow: 'hidden'}}>{l}</span>
            {isCached ? <span style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 20 * u, color: COLORS.good}}>CACHED</span> : isRebuilt ? <span style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 20 * u, color: accent}}>BUILD</span> : null}
          </div>
        );
      })}
      {cur && built === n && cur.tag !== 'layer' ? (
        <div style={{position: 'absolute', left: sx, top: y(n - 1) - 54 * u, width: stackW, textAlign: 'center', fontFamily: MONO, fontWeight: WEIGHT.heavy, fontSize: 28 * u, color: accent}}>image · {n} read-only layers</div>
      ) : null}
      {Array.from({length: run}, (_, c) => {
        const k = cur?.tag === 'run' && c === run - 1 ? t : 1;
        const cy = 30 * u + c * Math.min(240 * u, (H - 60 * u) / 3);
        const cx = stackW + 40 * u;
        return (
          <div key={c} style={{position: 'absolute', left: cx + (1 - k) * -60 * u, top: cy, width: ctrW, opacity: k}}>
            <div style={{height: 46 * u, borderRadius: `${10 * u}px ${10 * u}px 0 0`, border: `${3 * u}px dashed ${COLORS.accent2}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 19 * u, color: COLORS.accent2}}>writable</div>
            <div style={{height: 84 * u, borderRadius: `0 0 ${10 * u}px ${10 * u}px`, background: withAlpha('#60a5fa', 0.15), border: `${3 * u}px solid #60a5fa`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: 22 * u, color: COLORS.text}}>
              <KindIcon kind="service" size={30 * u} color="#60a5fa" />container {c + 1}
            </div>
          </div>
        );
      })}
      {cur?.tag === 'rebuild' ? <Label x={sx + stackW / 2} y={bottom + 20 * u} text={`${cached} cached · ${rebuilt} rebuilt`} size={26 * u} color={COLORS.textMuted} weight={WEIGHT.bold} opacity={interpolate(v.p, [0.3, 0.6], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})} /> : null}
    </>
  );
};
