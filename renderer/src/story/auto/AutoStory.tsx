// Draws any checked story plan (see spec.ts) as one continuous world: places, people, notebook pages, recap, ending.
import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {FONT, MONO, applyTheme} from '../../theme';
import {hash01} from '../../motion';
import {useLayout} from '../../layout';
import type {Scene, Sfx} from '../../types';
import {VisualScene} from '../../visual/VisualScene';
import {CORAL, GREEN, HAND, INK, Look, Mood, Person, Pill, Pt, SUN, Stamp, mix, pop, ramp, travel} from '../kit';
import {Ending, HookTitle, Label, Page, Shade, Sketch, World, camera} from '../stage';
import {Defs, LEFT, RIGHT, Terraces, level, roomShot} from '../world';
import {OPEN_AIR, Place, Table, WORLDS} from './places';
import {Obj, ObjBox} from './objects';
import {Placed, Run, Timed, buildTimeline} from './timeline';
import type {Cast, StoryPlan, Tone, View} from './spec';

const SKIN = ['#f0c4a0', '#e3ab86', '#c98a62', '#a86f4b', '#7a4b33'];
const HAIRS = {black: '#1f1720', brown: '#5a3a28', red: '#a8482a', blond: '#d9ae5c', grey: '#8f8a90', white: '#e9e4e0'};
const TOPC = {blue: '#4d6fa8', red: '#c2505a', green: '#5b9a7d', yellow: '#f2a93b', purple: '#7a5fb8', orange: '#d9763f', teal: '#3fa796', white: '#f4f1ea', brown: '#8a5f43'};
const TONEC: Record<Tone, string> = {info: SUN, good: GREEN, bad: CORAL};
const BAD = '#c2402f', GOOD = '#1f8a5b';
const lookOf = (c: Cast, i: number): Look => ({skin: SKIN[c.skin - 1], hair: HAIRS[c.hair], top: c.coat ? '#f4f1ea' : TOPC[c.top], legs: ['#3b3a6b', '#2f2c4f', '#4a4a5c', '#39365a'][i % 4], style: c.style, glasses: c.glasses, coat: c.coat, beard: c.beard ? HAIRS[c.hair] : undefined, hat: c.hat === 'none' ? undefined : c.hat});

// ---- people in a place: feet positions, poses
const PX = [140, 660];
const POSE: Record<string, [Pt, Pt]> = {
  rest: [{x: 66, y: -134}, {x: -62, y: -128}], hold: [{x: 92, y: -232}, {x: -62, y: -128}], point: [{x: 138, y: -268}, {x: -62, y: -128}], raise: [{x: 104, y: -430}, {x: -62, y: -128}],
  shrug: [{x: 106, y: -240}, {x: -106, y: -240}], reach: [{x: 150, y: -206}, {x: -62, y: -128}], cheer: [{x: 98, y: -446}, {x: -98, y: -446}],
};
const Actor: React.FC<{who: Cast; index: number; side: number; f: number; run: Run | null; item?: Placed}> = ({who, index, side, f, run, item}) => {
  const mine = (run?.beats || []).filter((b) => b.who === who.id && b.at <= f);
  const mood = [...mine].reverse().find((b) => b.do === 'mood')?.mood || 'calm';
  const holding = (at: number) => !!run?.items.some((x) => x.spot === 'hand' && x.who === who.id && x.from <= at && x.to > at);
  const acts = mine.filter((b) => b.do === 'act');
  const act = acts[acts.length - 1];
  const shows = (run?.beats || []).filter((b) => b.at <= f && b.who === who.id && b.do === 'show' && (b.spot === 'table' || b.spot === 'air'));
  const put = shows[shows.length - 1]; // whoever brings an object reaches for it
  const base = (at: number) => (holding(at) ? 'hold' : 'rest');
  let from = base(f), to = base(f), k = 1;
  if (act) { from = acts.length > 1 ? acts[acts.length - 2].act! : base(act.at); to = act.act!; k = ramp(f, act.at - 3, 10); if (f > act.at + 48) { from = act.act!; to = base(f); k = ramp(f, act.at + 48, 12); } }
  if (put && f < put.at + 26 && (!act || put.at > act.at)) { const back = to; from = back; to = put.spot === 'air' ? 'point' : 'reach'; k = ramp(f, put.at - 2, 7) * (1 - ramp(f, put.at + 16, 10)); }
  const at = (n: 0 | 1): Pt => ({x: mix(POSE[from][n].x, POSE[to][n].x, k), y: mix(POSE[from][n].y, POSE[to][n].y, k)});
  const wave = f > (act?.at ?? 0) + 48 ? 0 : to === 'cheer' || to === 'raise' ? Math.sin(f / 4) * 7 * k : 0;
  const hop = to === 'cheer' ? Math.abs(Math.sin(f / 6)) * 16 * k : 0;
  const talking = [...(run?.beats || [])].reverse().find((b) => b.do === 'say' && b.at <= f && f < b.at + 50 && b.who === who.id);
  const hand = at(0);
  hand.x += wave;
  return (
    <g transform={`translate(${PX[side]} ${598 - hop}) scale(.92)`}>
      <g transform={talking ? `rotate(${Math.sin(f / 4) * 1.2})` : undefined}>
        <Person look={lookOf(who, index)} f={f + index * 31} mood={mood as Mood} hand={hand} other={at(1)} gaze={0.8} flip={side === 1} />
        {item ? <Obj name={item.object} x={(side ? -1 : 1) * (hand.x + 12)} y={hand.y - 34} size={118} f={f} k={pop(f, item.from)} /> : null}
      </g>
    </g>
  );
};

const NameTag: React.FC<{name: string; x: number}> = ({name, x}) => {
  const w = name.length * 16 + 34;
  return name ? <g transform={`translate(${x} 622)`}><rect x={-w / 2} y={-19} width={w} height={38} rx={19} fill={INK} /><text y={10} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={27} fill="#fff">{name}</text></g> : null;
};
const Speech: React.FC<{b: Timed; side: number; f: number}> = ({b, side, f}) => {
  const words = b.text!.split(' ');
  let lines = [b.text!];
  if (b.text!.length > 13 && words.length > 1) {
    let best = 1, gap = 99;
    for (let k = 1; k < words.length; k++) { const d = Math.abs(words.slice(0, k).join(' ').length - words.slice(k).join(' ').length); if (d < gap) { gap = d; best = k; } }
    lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
  }
  const w = Math.max(120, Math.max(...lines.map((l) => l.length)) * 24 + 56), h = lines.length * 48 + 30;
  const x = side ? 788 - w : 12, y = 146 - h, tip = PX[side];
  const k = pop(f, b.at, 10);
  return (
    <g transform={`translate(${tip} 170) scale(${k}) translate(${-tip} -170)`}>
      <path d={`M${tip - 20} ${y + h - 6}L${tip + (side ? -4 : 4)} ${y + h + 34}L${tip + 22} ${y + h - 6}z`} fill="#fff" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      <rect x={x} y={y} width={w} height={h} rx={28} fill="#fff" stroke={INK} strokeWidth={6} />
      <path d={`M${tip - 17} ${y + h - 6}h36`} stroke="#fff" strokeWidth={10} />
      {lines.map((l, i) => <text key={i} x={x + w / 2} y={y + 53 + i * 48} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={42} fill={INK}>{l}</text>)}
    </g>
  );
};
const Rays: React.FC<{x: number; y: number; r: number; k: number; c: string; n?: number}> = ({x, y, r, k, c, n = 12}) =>
  k <= 0 || k >= 1 ? null : <g transform={`translate(${x} ${y})`} stroke={c} strokeWidth={11 * (1 - k) + 2} strokeLinecap="round">{Array.from({length: n}, (_, i) => { const a = (i / n) * Math.PI * 2 + 0.2; const p = r * (0.6 + k * 0.9), q = p + r * 0.4 * (1 - k); return <path key={i} d={`M${Math.cos(a) * p} ${Math.sin(a) * p}L${Math.cos(a) * q} ${Math.sin(a) * q}`} />; })}</g>;

const SLOT = [400, 306, 494];
const FLOOR = [400, 270, 530];
const Items: React.FC<{run: Run; f: number; spot: Placed['spot']}> = ({run, f, spot}) => (
  <g>
    {run.items.filter((x) => x.spot === spot && f >= x.from && f < x.to + 9).map((x, i) => {
      const k = pop(f, x.from, 12) * (1 - ramp(f, x.to, 8));
      const flash = x.swap ? ramp(f, x.from, 16) : 1;
      if (spot === 'many') {
        return <g key={i}>{Array.from({length: 26}, (_, n) => <Obj key={n} name={x.object} x={50 + (n % 7) * 117 + hash01(n + 3) * 30} y={70 + Math.floor(n / 7) * 140 + hash01(n + 40) * 46} size={96} f={f} r={hash01(n) * 40 - 20} k={pop(f, x.from + ((n * 11) % 26) * 1.1, 10) * (1 - ramp(f, x.to, 8))} />)}</g>;
      }
      const one = !run.items.some((q) => q !== x && q.spot === spot && q.slot !== x.slot && q.from <= f && q.to > f);
      const p = spot === 'table' ? {x: SLOT[x.slot], y: one ? 372 : 390, s: one ? 160 : 122} : spot === 'floor' ? {x: FLOOR[x.slot], y: 538, s: 132} : spot === 'wall' ? {x: 588, y: 118, s: 116} : {x: 400, y: 196 + Math.sin(f / 16) * 5, s: 204};
      return (
        <g key={i}>
          {spot === 'air' ? <circle cx={p.x} cy={p.y} r={132 * Math.min(1, k)} fill="#fff" opacity={0.82} /> : null}
          {spot === 'air' ? <circle cx={p.x} cy={p.y} r={132 * Math.min(1, k)} fill="none" stroke={INK} strokeWidth={8} /> : null}
          {spot === 'wall' ? <rect x={p.x - 76} y={p.y - 72} width={152} height={144} rx={10} fill="#fff" stroke="#8a6a45" strokeWidth={9} /> : null}
          <Obj name={x.object} x={p.x} y={p.y} size={p.s} f={f} k={k} />
          <Rays x={p.x} y={p.y} r={p.s * 0.62} k={flash} c={SUN} />
        </g>
      );
    })}
  </g>
);

// ---- notebook pages
const hand = (text: string, max: number, width: number, min = 30) => Math.max(min, Math.min(max, width / Math.max(1, text.length * 0.43)));
const PageDraw: React.FC<{v: Extract<View, {view: 'page'}>; f: number; t: number[]; start: number}> = ({v, f, t, start}) => {
  const stamped = v.beats.some((b) => b.do === 'stamp');
  const d = v.draw, blue = v.tone === 'blue';
  const ink = blue ? '#ffffff' : INK, dim = blue ? 'rgba(255,255,255,.7)' : '#6b5f86', bad = blue ? '#ff9a90' : BAD, good = blue ? '#7df0b0' : GOOD;
  const top = v.title ? 160 : 80;
  const H = (stamped ? 860 : 1000) - top; // a stamp gets its own strip at the bottom
  const full: React.CSSProperties = {position: 'absolute', inset: 0};
  if (d.kind === 'flow' || d.kind === 'timeline') {
    const n = d.items.length, row = H / n, s = Math.min(190, row * 0.72);
    return (
      <>
        <svg width={930} height={1040} style={full}>
          {d.kind === 'timeline' ? <path d={`M240 ${top + row / 2}V${mix(top + row / 2, top + row * (n - 0.5), ramp(f, t[0], Math.max(20, t[n - 1] - t[0]), (x) => x))}`} stroke={dim} strokeWidth={9} strokeLinecap="round" /> : null}
          {d.items.map((x, i) => {
            const y = top + row * (i + 0.5);
            const k = ramp(f, t[i + 1] !== undefined ? t[i + 1] - 12 : 1e9, 12);
            const broken = i === d.broken;
            const y0 = y + s * 0.54, y1 = y + row - s * 0.54;
            const run = ((f - (t[i + 1] || 0)) % 40) / 40;
            return (
              <g key={i}>
                {d.kind === 'flow' && i < n - 1 ? <g><Sketch k={k} d={`M240 ${y0}V${broken ? mix(y0, y1, 0.55) : y1}`} c={broken ? bad : ink} w={9} />{broken ? null : <Sketch k={ramp(f, t[i + 1], 6)} d={`M218 ${y1 - 22}L240 ${y1}L262 ${y1 - 22}`} c={ink} w={9} />}{broken ? <Sketch k={ramp(f, t[i + 1], 8)} d={`M212 ${mix(y0, y1, 0.5) - 26}l56 52m0 -52l-56 52`} c={bad} w={13} /> : f > t[i + 1] + 12 ? <circle cx={240} cy={mix(y0, y1, run)} r={10} fill={CORAL} opacity={Math.sin(run * Math.PI)} /> : null}</g> : null}
                <circle cx={240} cy={y} r={s * 0.56 * pop(f, t[i])} fill={blue ? '#fff' : '#efe6ff'} opacity={blue ? 0.92 : 1} />
                <Obj name={x.object} x={240} y={y} size={s * 0.8} f={f} k={pop(f, t[i])} />
              </g>
            );
          })}
        </svg>
        {d.items.map((x, i) => (
          <div key={i} style={{position: 'absolute', left: 380, width: 520, top: top + row * i, height: row, display: 'flex', flexDirection: 'column', justifyContent: 'center', opacity: ramp(f, t[i], 9), transform: `translateX(${(1 - ramp(f, t[i], 12)) * 40}px)`, fontFamily: HAND, color: ink}}>
            {x.when ? <div style={{fontSize: 60, lineHeight: 1, color: blue ? '#ffe45c' : '#4b3f9e'}}>{x.when}</div> : null}
            <div style={{fontSize: x.text.length > 12 ? 62 : 76, lineHeight: 1.02, textWrap: 'balance'}}>{x.text}</div>
          </div>
        ))}
      </>
    );
  }
  if (d.kind === 'compare') {
    const most = Math.max(d.left!.points.length, d.right!.points.length), pic = !!(d.left!.object || d.right!.object);
    const ch = Math.min(H - 20, 130 + (pic ? 280 : 0) + most * 145), cy = top + (H - ch) / 2 - 20;
    return <>{[d.left!, d.right!].map((s, i) => {
      const k = ramp(f, t[i], 12), c = {info: '#4b3f9e', good: GOOD, bad: BAD}[s.tone];
      return (
        <div key={i} style={{position: 'absolute', left: 104 + i * 404, top: cy, width: 390, height: ch, borderRadius: 26, background: '#fff', border: `7px solid ${c}`, boxSizing: 'border-box', padding: '24px 20px', opacity: k, transform: `translateY(${(1 - k) * 60}px)`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22, fontFamily: HAND, color: INK, textAlign: 'center'}}>
          <div style={{fontSize: s.title.length > 10 ? 54 : 68, lineHeight: 1, color: c, textWrap: 'balance'}}>{s.title}</div>
          {s.object ? <ObjBox name={s.object} size={s.points.length > 2 ? 190 : 250} f={f} k={pop(f, t[i] + 3)} /> : null}
          {s.points.map((p, j) => <div key={j} style={{fontSize: 48, lineHeight: 1.02, textWrap: 'balance', opacity: ramp(f, t[i] + 14 + j * 12, 9), borderTop: `3px dashed rgba(60,40,90,.2)`, paddingTop: 14, width: '100%'}}>{p}</div>)}
        </div>
      );
    })}</>;
  }
  if (d.kind === 'number') {
    const m = d.value.match(/^(\D*)([\d,]*\.?\d+)(.*)$/);
    const raw = m ? Number(m[2].replace(/,/g, '')) : 0;
    const isYear = m && !m[1] && !m[3] && /^(1\d|20)\d\d$/.test(m[2]);
    const at = t[0], p = ramp(f, at - 22, 24);
    const dec = m?.[2].split('.')[1]?.length || 0;
    const shown = m && !isYear && p < 1 ? m[1] + (m[2].includes(',') ? Number((raw * p).toFixed(dec)).toLocaleString('en-US') : (raw * p).toFixed(dec)) + m[3] : d.value;
    return (
      <div style={{position: 'absolute', left: 104, width: 800, top, height: H, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 34, fontFamily: HAND}}>
        <ObjBox name={d.object} size={300} f={f} k={pop(f, start + 6)} />
        <div style={{fontSize: Math.min(290, 780 / (d.value.length * 0.5)), lineHeight: 0.95, color: blue ? '#ffe45c' : BAD, whiteSpace: 'nowrap', opacity: ramp(f, at - 22, 6), transform: `scale(${1 + 0.12 * Math.sin(Math.PI * ramp(f, at, 12))})`}}>{shown}</div>
        <div style={{fontSize: hand(d.text, 74, 1450, 54), lineHeight: 1.05, textAlign: 'center', color: ink, textWrap: 'balance', opacity: ramp(f, at + 6, 10)}}>{d.text}</div>
      </div>
    );
  }
  if (d.kind === 'share') {
    const on = Number(d.value), cols = d.total <= 10 ? 5 : Math.min(7, Math.ceil(d.total / 3)), rows = Math.ceil(d.total / cols), cw = 790 / cols, z = Math.min(cw / 130, 460 / rows / 190);
    return (
      <>
        <svg width={930} height={1040} style={full}>{Array.from({length: d.total}, (_, i) => { const lit = i < on ? ramp(f, t[0] + i * 2.5, 6) : 0; const c = lit > 0.5 ? CORAL : blue ? '#54789c' : '#cbbfd9'; return <g key={i} transform={`translate(${110 + cw * ((i % cols) + 0.5)} ${top + 90 + Math.floor(i / cols) * 190 * z + 40}) scale(${z * (1 + 0.2 * Math.sin(Math.PI * lit))})`}><circle cy={-50} r={32} fill={c} /><path d="M-50 70q4 -78 50 -78t50 78z" fill={c} /></g>; })}</svg>
        <div style={{position: 'absolute', left: 104, width: 800, top: 690, textAlign: 'center', fontFamily: HAND, color: ink, opacity: ramp(f, t[0], 10)}}><div style={{fontSize: 130, lineHeight: 1, color: bad}}>{on} in {d.total}</div><div style={{fontSize: 64, lineHeight: 1.05, textWrap: 'balance', marginTop: 12}}>{d.text}</div></div>
      </>
    );
  }
  if (d.kind === 'bars') {
    const max = Math.max(...d.items.map((x) => x.value)), n = d.items.length, row = H / n;
    return <>{d.items.map((x, i) => { const k = ramp(f, t[i], 24); const c = ['#6c5bb0', '#f0a63c', '#3fa796', CORAL][i % 4]; const w = Math.max(16, 540 * (x.value / max)); return (
      <div key={i} style={{position: 'absolute', left: 120, top: top + row * i, width: 790, height: row, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10, opacity: ramp(f, t[i] - 6, 8), fontFamily: HAND, color: ink}}>
        <div style={{fontSize: 62, lineHeight: 1}}>{x.text}</div>
        <div style={{display: 'flex', alignItems: 'center', gap: 20}}><div style={{width: w * k, height: Math.min(90, row * 0.4), borderRadius: 14, background: c}} /><div style={{fontSize: 62, whiteSpace: 'nowrap'}}>{Number.isInteger(x.value) ? Math.round(x.value * k).toLocaleString('en-US') : (x.value * k).toFixed(1)}{d.unit ? (/^[%°]/.test(d.unit) ? '' : ' ') + d.unit : ''}</div></div>
      </div>); })}</>;
  }
  if (d.kind === 'parts') {
    const cy = top + H / 2, spots = d.items.length === 2 ? [[1, 0], [1, 1]] : [[0, 0], [1, 0], [0, 1], [1, 1]];
    return (
      <>
        <svg width={930} height={1040} style={full}>
          {d.items.map((_, i) => { const [a, b] = d.items.length === 2 ? [0.5, spots[i][1]] : spots[i]; return <Sketch key={i} k={ramp(f, t[i], 10)} d={`M${505 + (a - 0.5) * 230} ${cy + (b - 0.5) * 270}L${505 + (a - 0.5) * 430} ${cy + (b - 0.5) * (H - 330)}`} c={bad} w={8} />; })}
          <circle cx={505} cy={cy} r={185 * pop(f, start + 6)} fill={blue ? '#fff' : '#efe6ff'} />
          <Obj name={d.object} x={505} y={cy} size={270} f={f} k={pop(f, start + 6)} r={Math.sin(f / 22) * 3} />
        </svg>
        {d.items.map((x, i) => { const two = d.items.length === 2, [a, b] = spots[i]; return <div key={i} style={{position: 'absolute', left: two ? 120 : 104 + a * 410, width: two ? 770 : 390, height: 150, top: b ? top + H - 165 : top + 6, display: 'flex', alignItems: b ? 'flex-start' : 'flex-end', justifyContent: 'center', textAlign: 'center', fontFamily: HAND, fontSize: 62, lineHeight: 1, color: ink, textWrap: 'balance', opacity: ramp(f, t[i], 8), transform: `scale(${0.8 + 0.2 * pop(f, t[i])})`}}>{x.text}</div>; })}
      </>
    );
  }
  if (d.kind === 'list') {
    const n = d.items.length, row = Math.min(210, H / n), off = top + (H - row * n) / 2;
    return <>{d.items.map((x, i) => (
      <div key={i} style={{position: 'absolute', left: 120, width: 790, top: off + row * i, height: row, display: 'flex', alignItems: 'center', gap: 28, opacity: ramp(f, t[i], 8), transform: `translateX(${(1 - ramp(f, t[i], 12)) * 50}px)`, fontFamily: HAND, color: ink}}>
        <svg width={92} height={92} viewBox="-46 -46 92 92" style={{flexShrink: 0}}>{x.ok ? <Sketch k={ramp(f, t[i] + 3, 9)} d="M-28 2L-8 24L30 -24" c={good} w={14} /> : <Sketch k={ramp(f, t[i] + 3, 9)} d="M-24 -24L24 24M24 -24L-24 24" c={bad} w={14} />}</svg>
        <ObjBox name={x.object} size={Math.min(130, row * 0.8)} f={f} k={pop(f, t[i])} />
        <div style={{fontSize: x.text.length > 18 ? 60 : 72, lineHeight: 1.02, textWrap: 'balance'}}>{x.text}</div>
      </div>
    ))}</>;
  }
  // code
  const lines = d.code.split('\n'), long = Math.max(...lines.map((l) => l.length)), size = Math.min(44, 740 / (long * 0.61));
  return (
    <div style={{position: 'absolute', left: 104, width: 800, top: top + Math.max(20, (H - lines.length * size * 1.62 - 70) / 2 - 60), borderRadius: 24, background: '#17122b', boxSizing: 'border-box', padding: '34px 24px', boxShadow: '0 18px 40px rgba(10,5,25,.4)'}}>
      {lines.map((l, i) => { const hot = i + 1 === d.focus && f > t[0]; return <div key={i} style={{fontFamily: MONO, fontWeight: 600, fontSize: size, lineHeight: 1.62, minHeight: size * 1.62, whiteSpace: 'pre', color: hot ? '#fff' : '#cfc8f5', background: hot ? 'rgba(94,234,212,.24)' : undefined, borderRadius: 8, padding: '0 6px', opacity: ramp(f, start + 8 + i * 4, 8)}}>{l}</div>; })}
    </div>
  );
};

export const autoAccent = (plan: StoryPlan) => WORLDS[plan.palette].accent;
type Props = {plan: StoryPlan; frame: number; fps: number; scenes: Scene[]; starts: number[]; total: number; theme?: string; category?: string; sfx?: Sfx; channel: string};

export const AutoStory: React.FC<Props> = ({plan, frame: f, fps, scenes, starts, category, sfx, theme, channel}) => {
  applyTheme(theme); // colours of the embedded animations
  const layout = useLayout();
  const T = React.useMemo(() => buildTimeline(plan, scenes, starts, fps), [plan, scenes, starts.join(), fps]);
  const w = WORLDS[plan.palette];
  const n = plan.rooms.length;
  const pos = plan.rooms.map((_, i) => (n === 2 ? [{x: LEFT, n: 0}, {x: RIGHT, n: 1}] : [{x: LEFT, n: 0}, {x: RIGHT, n: 0}, {x: LEFT, n: 1}, {x: RIGHT, n: 1}])[i]);
  const rix = (id?: string) => plan.rooms.findIndex((r) => r.id === id);
  const WIDE = {x: 930, y: 790, z: 0.5};

  // ---- camera: into the place of each scene; under a page it already travels to the next place
  const shots = [{at: 0, ...WIDE}];
  let visits = 0;
  plan.scenes.forEach((v, i) => {
    if (v.view === 'room') {
      const p = pos[rix(v.room)], prev = plan.scenes[i - 1];
      const stay = prev?.view === 'room' && prev.room === v.room;
      visits = stay ? visits + 1 : 0;
      const covered = prev && ['page', 'screen', 'recap'].includes(prev.view);
      shots.push({at: covered ? starts[i - 1] + 22 : starts[i] - 8, ...roomShot(p.x, p.n, visits % 2 ? 1.2 : 1.12), ...(covered ? {d: 40} : {})});
    } else if (v.view === 'wide' || v.view === 'end') shots.push({at: starts[i] - 8, ...WIDE, ...{d: 36}});
  });
  const booms = T.beats.flat().filter((b) => b.do === 'boom');
  const quake = booms.reduce((m, b) => Math.max(m, f >= b.at ? Math.exp(-(f - b.at) / 9) : 0), 0);
  const cam = camera(f, shots);
  cam.x += Math.sin(f * 2.3) * 16 * quake;
  cam.y += Math.cos(f * 2.9) * 14 * quake;

  let now = 0;
  starts.forEach((s, i) => { if (f >= s) now = i; });
  const showing = (i: number) => (f > starts[i] - 6 && f < T.ends[i] + 20 ? ramp(f, starts[i] - 4, 16) * (1 - ramp(f, T.ends[i] - 2, 14)) : 0);

  return (
    <AbsoluteFill>
      <World cam={cam}>
        <Defs />
        <Terraces f={f} cx={cam.x} cy={cam.y} levels={2} sky={w.sky} hills={w.hills} ground={w.ground} grass={w.grass} tree={w.tree} />
        {plan.rooms.map((room, i) => {
          const run = [...T.runs].reverse().find((r) => r.room === room.id && r.start - 8 <= f) || T.runs.find((r) => r.room === room.id) || null;
          const live = run && run.start - 8 <= f ? run : run ? {...run, beats: [], items: run.items.filter((x) => x.from < 0)} : null;
          const beats = (live?.beats || []).filter((b) => b.at <= f && b.scene === now);
          const say = [...beats].reverse().find((b) => b.do === 'say' && f < b.at + 78);
          const light = [...(live?.beats || [])].reverse().find((b) => (b.do === 'night' || b.do === 'day') && b.at <= f);
          const dark = light ? (light.do === 'night' ? ramp(f, light.at, 16) : (live!.beats.some((b) => b.do === 'night' && b.at < light.at) ? 1 - ramp(f, light.at, 16) : 0)) : 0;
          const near = 1 - Math.max(0, Math.min(1, (Math.abs(level(pos[i].n) + 330 - cam.y) - 380) / 260));
          const seen = mix(1, near, Math.max(0, Math.min(1, (cam.z - 0.62) / 0.3))); // other floors fade away in close-ups
          if (seen <= 0.01) return null;
          const boom = [...beats].reverse().find((b) => b.do === 'boom');
          const people = room.who.map((id) => plan.cast.find((c) => c.id === id)!);
          const table = !OPEN_AIR.includes(room.kind) || !!live?.items.some((x) => x.spot === 'table');
          return (
            <g key={room.id} opacity={seen}><Place room={room} index={i} x={pos[i].x} y={level(pos[i].n)} f={f} day={w.day}>
              {live ? <Items run={live} f={f} spot="wall" /> : null}
              {dark > 0 ? <g opacity={dark}><rect width={800} height={640} rx={8} fill="#120c3a" opacity={0.62} />{Array.from({length: 14}, (_, n) => OPEN_AIR.includes(room.kind) ? <circle key={n} cx={hash01(n + 5) * 780 + 10} cy={hash01(n + 60) * 190 + 14} r={3 + hash01(n) * 3} fill="#fff" opacity={0.5 + 0.4 * Math.sin(f / 9 + n)} /> : null)}</g> : null}
              {live ? <Items run={live} f={f} spot="many" /> : null}
              {table ? <Table open={OPEN_AIR.includes(room.kind)} /> : null}
              {live ? <Items run={live} f={f} spot="table" /> : null}
              {live ? <Items run={live} f={f} spot="floor" /> : null}
              {people.map((c, k) => <Actor key={c.id} who={c} index={plan.cast.indexOf(c)} side={k} f={f} run={live} item={live?.items.find((x) => x.spot === 'hand' && x.who === c.id && x.from <= f && x.to > f)} />)}
              {people.map((c, k) => <NameTag key={c.id} name={c.name} x={PX[k]} />)}
              {live ? <Items run={live} f={f} spot="air" /> : null}
              {boom ? <g>{[0, 5].map((dly) => <Rays key={dly} x={400} y={300} r={170 + dly * 14} k={ramp(f, boom.at + dly, 22)} c={dly ? '#fff' : SUN} n={16} />)}<circle cx={400} cy={300} r={430 * ramp(f, boom.at, 12)} fill="#fff" opacity={0.75 * (1 - ramp(f, boom.at, 16))} /></g> : null}
              {say && say.who ? <Speech b={say} side={Math.max(0, room.who.indexOf(say.who))} f={f} /> : null}
            </Place></g>
          );
        })}
        {T.beats.flat().filter((b) => b.do === 'send' && f >= b.at && f < T.ends[b.scene] + 6).map((b, i) => {
          const a = pos[rix(b.from)], z = pos[rix(b.to)];
          const A = {x: a.x + 400, y: level(a.n) + 250}, Z = {x: z.x + 400, y: level(z.n) + 250};
          const q = travel(f, [{at: 0, ...A}, {at: b.at + 6, ...Z, d: 34, arc: 260}]);
          const mid = {x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 - 500};
          const gone = 1 - ramp(f, T.ends[b.scene] - 8, 8);
          return <g key={i} opacity={gone}><path d={`M${A.x} ${A.y}Q${mid.x} ${mid.y} ${Z.x} ${Z.y}`} fill="none" stroke="#fff" strokeWidth={13} strokeDasharray="4 34" strokeLinecap="round" opacity={0.85 * ramp(f, b.at, 10)} /><circle cx={q.x} cy={q.y} r={170} fill="#fff" opacity={0.88 * ramp(f, b.at, 6)} /><circle cx={q.x} cy={q.y} r={170} fill="none" stroke={INK} strokeWidth={12} opacity={ramp(f, b.at, 6)} /><Obj name={b.object!} x={q.x} y={q.y} size={240} f={f} k={pop(f, b.at)} r={q.moving * 12} /></g>;
        })}
      </World>
      <Shade c={w.shade} />

      {plan.scenes.map((v, i) => {
        if (f < starts[i] - 6 || f > T.ends[i] + 20) return null;
        const label = [...T.beats[i]].reverse().find((b) => b.do === 'label' && b.at <= f);
        const stamp = T.beats[i].find((b) => b.do === 'stamp' && b.at <= f);
        const out = 1 - ramp(f, T.ends[i] - 8, 8);
        return (
          <React.Fragment key={i}>
            {(v.view === 'room' || v.view === 'wide') && label && !(stamp && stamp.at >= label.at) ? <Label k={ramp(f, label.at, 9) * out} y={1165}><Pill k={1} size={Math.min(52, 830 / (label.text!.length * 0.62))} color={TONEC[label.tone || 'info']}>{label.text}</Pill></Label> : null}
            {(v.view === 'room' || v.view === 'wide') && stamp && !(label && label.at > stamp.at) ? <Label k={out} y={1135}><Stamp k={ramp(f, stamp.at, 9)} text={stamp.text!.toUpperCase()} color={stamp.tone === 'bad' ? BAD : GOOD} size={Math.min(92, 800 / (stamp.text!.length * 0.8 + 1))} /></Label> : null}
            {v.view === 'page' ? (
              <Page k={showing(i)} title="" tone={v.tone}>
                {v.title ? <div style={{position: 'absolute', left: 116, top: 38, width: 790, whiteSpace: 'nowrap', fontFamily: HAND, fontSize: hand(v.title, 84, 780), lineHeight: 1.1, color: v.tone === 'blue' ? '#ffe45c' : '#4b3f9e'}}>{v.title}</div> : null}
                <PageDraw v={v} f={f} t={T.marks[i]} start={starts[i]} />
                {stamp ? <div style={{position: 'absolute', left: 60, right: 0, bottom: 36, display: 'flex', justifyContent: 'center'}}><Stamp k={ramp(f, stamp.at, 9)} text={stamp.text!.toUpperCase()} color={stamp.tone === 'bad' ? BAD : GOOD} size={Math.min(84, 700 / (stamp.text!.length * 0.8 + 1))} /></div> : null}
              </Page>
            ) : null}
            {v.view === 'screen' ? (
              <div style={{position: 'absolute', inset: 0, transform: `translateY(${(1 - showing(i)) * 1500}px)`}}>
                <div style={{position: 'absolute', left: 36, top: 226, width: 978, height: 1116, borderRadius: 44, background: '#0b0f20', border: `10px solid ${INK}`, boxSizing: 'border-box', boxShadow: '0 40px 90px rgba(10,5,25,.6)'}} />
                <Sequence from={starts[i]} durationInFrames={scenes[i].durationFrames + 16} layout="none"><VisualScene scene={scenes[i]} accent={w.accent} layout={layout} brand={{channel}} category={category} index={i} sfx={sfx} /></Sequence>
              </div>
            ) : null}
            {v.view === 'recap' ? (
              <AbsoluteFill style={{opacity: ramp(f, starts[i] - 6, 12) * (1 - ramp(f, T.ends[i], 12))}}>
                <AbsoluteFill style={{background: `rgba(${w.shade},.72)`}} />
                {v.items.map((x, k) => {
                  const at = T.marks[i][k], few = v.items.length < 4;
                  const p = v.items.length === 2 ? [[285, 640], [745, 640]][k] : few ? [[285, 440], [745, 440], [515, 830]][k] : [[285, 440], [745, 440], [285, 830], [745, 830]][k];
                  return <div key={k} style={{position: 'absolute', left: p[0] - 210, top: p[1] - 165, width: 420, height: 350, borderRadius: 34, background: '#fbf6ea', boxShadow: '0 24px 60px rgba(10,5,25,.5)', transform: `rotate(${[-3, 3, 2, -2][k]}deg) scale(${pop(f, at)})`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12}}><ObjBox name={x.object} size={200} f={f} /><div style={{fontFamily: HAND, fontSize: hand(x.text, 66, 390), color: INK, whiteSpace: 'nowrap'}}>{x.text}</div></div>;
                })}
                {v.text ? <div style={{position: 'absolute', left: 60, width: 910, top: 1085, textAlign: 'center', opacity: ramp(f, T.marks[i][v.items.length], 10), fontFamily: FONT, fontWeight: 900, fontSize: v.text.length > 30 ? 60 : 70, lineHeight: 1.1, textWrap: 'balance', color: w.accent, textShadow: '0 8px 30px rgba(0,0,0,.8)'}}>{v.text}</div> : null}
              </AbsoluteFill>
            ) : null}
            {v.view === 'end' ? (
              <Ending f={f} start={starts[i]} like={T.like} next={T.next} shade={w.shade} accent={w.accent} icon={<ObjBox name={v.icon} size={380} f={f} />} title={v.title || 'Something new tomorrow'}>
                {v.object ? <div style={{display: 'flex', justifyContent: 'center', marginTop: 70}}><ObjBox name={v.object} size={400} f={f} k={pop(f, T.next + 10)} style={{transform: `rotate(${Math.sin(f / 14) * 4}deg)`}} /></div> : null}
              </Ending>
            ) : null}
          </React.Fragment>
        );
      })}
      <Hook plan={plan} f={f} out={ramp(f, (starts[1] ?? 1e9) - 8, 18)} shade={w.shade} accent={w.accent} />
    </AbsoluteFill>
  );
};

const Hook: React.FC<{plan: StoryPlan; f: number; out: number; shade: string; accent: string}> = ({plan, f, out, shade, accent}) => {
  if (out >= 1) return null;
  const h = plan.hook, who = plan.cast[0];
  return (
    <AbsoluteFill style={{opacity: 1 - out, transform: `scale(${1 + out * 0.35})`}}>
      <AbsoluteFill style={{background: `rgba(${shade},.66)`}} />
      <HookTitle small={h.small} big={h.big} color={accent} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <circle cx={630} cy={940} r={318 + 8 * Math.sin(f / 10)} fill={accent} opacity={0.22} /><circle cx={630} cy={940} r={262} fill="#fff" opacity={0.92} />
        <Obj name={h.object} x={630} y={940 + Math.sin(f / 12) * 10} size={410} f={f} k={0.96 + 0.04 * pop(f, 0)} r={Math.sin(f / 18) * 4} />
        <g transform="translate(215 1330) scale(1.18)"><Person look={lookOf(who, 0)} f={f} mood="surprised" hand={{x: 128, y: -276 + Math.sin(f / 7) * 8}} gaze={1} /></g>
        {h.also.map((o, i) => <g key={i}><circle cx={[890, 380][i]} cy={[1215, 690][i]} r={92 * pop(f, 14 + i * 12)} fill="#fff" opacity={0.95} /><Obj name={o} x={[890, 380][i]} y={[1215, 690][i]} size={128} f={f} k={pop(f, 14 + i * 12)} /></g>)}
      </svg>
    </AbsoluteFill>
  );
};
