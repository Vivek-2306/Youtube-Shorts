// App-UI cards: a small, original mock of the screen where a stage happens (see ./spec.ts for the kinds).
// Drawn inside a look's card body (w x h). f = frame inside the scene, at = the scene's first frame (for counters).
// Every element appears when the narration reaches it (cue frames), so the card plays along with the voice.
import React from 'react';
import {interpolate} from 'remotion';
import {FONT, MONO, WEIGHT, withAlpha} from '../theme';
import {fitFont} from '../layout';
import type {Scene} from '../types';
import {AnimatedCounter} from '../components/Counter';
import {useCueFrames} from '../scenes/common';
import {rise} from '../looks/kit';
import {uiCues} from './spec';
import type {UiSpec} from './spec';

export type UiColors = {ink: string; dim: string; accent: string; warm: string; panel: string; bg: string};
type P<K extends UiSpec['kind']> = {ui: Extract<UiSpec, {kind: K}>; cues: number[]; f: number; at: number; w: number; h: number; u: number; fps: number; c: UiColors};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const initial = (t: string) => (t.trim()[0] || '•').toUpperCase();
// a stable colour per app name, so "WhatsApp" is always the same tile
const tint = (name: string) => ['#22c55e', '#3b82f6', '#a855f7', '#f97316', '#ec4899', '#14b8a6', '#eab308'][[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 7];

const AppTile: React.FC<{name: string; size: number}> = ({name, size}) => (
  <div style={{width: size, height: size, borderRadius: size * 0.28, background: tint(name), flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: size * 0.52, color: '#fff'}}>{initial(name)}</div>
);

// three bouncing dots ("typing...")
const Dots: React.FC<{f: number; u: number; color: string}> = ({f, u, color}) => (
  <div style={{display: 'flex', gap: 8 * u, padding: `${18 * u}px ${22 * u}px`}}>
    {[0, 1, 2].map((k) => <div key={k} style={{width: 12 * u, height: 12 * u, borderRadius: 99, background: color, opacity: 0.5 + 0.5 * Math.max(0, Math.sin((f - k * 4) / 3)), transform: `translateY(${-5 * u * Math.max(0, Math.sin((f - k * 4) / 3))}px)`}} />)}
  </div>
);

// ---- chat: bubbles appear one by one; replies show typing dots first
const Chat: React.FC<P<'chat'>> = ({ui, cues, f, w, h, u, c}) => {
  const n = ui.messages.length;
  const size = Math.min(34 * u, fitFont(ui.messages.map((m) => m.text).join(' '), 34 * u, 24 * u, w * 0.72, (h - 110 * u) * 0.62 / 1, 1.25));
  const headH = 80 * u;
  return (
    <div style={{height: h, borderRadius: 26 * u, background: c.bg, border: `${2 * u}px solid rgba(255,255,255,.07)`, overflow: 'hidden', display: 'flex', flexDirection: 'column'}}>
      <div style={{height: headH, flex: 'none', display: 'flex', alignItems: 'center', gap: 16 * u, padding: `0 ${22 * u}px`, background: c.panel, borderBottom: `${2 * u}px solid rgba(255,255,255,.06)`}}>
        <AppTile name={ui.app || 'Chat'} size={46 * u} />
        <div style={{fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 30 * u, color: c.ink}}>{ui.app || 'Chat'}</div>
        <div style={{marginLeft: 'auto', width: 14 * u, height: 14 * u, borderRadius: 99, background: '#22c55e'}} />
      </div>
      <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 14 * u, padding: 20 * u, overflow: 'hidden'}}>
        {ui.messages.map((m, k) => {
          const mine = m.from === 'me';
          const typing = !mine && k > 0 ? 12 : 0;   // replies "type" for a moment
          const show = f >= cues[k];
          const near = f >= cues[k] - typing;
          if (!near) return null;
          const inn = rise(f, cues[k], 8);
          return (
            <div key={k} style={{alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '78%', display: 'flex', flexDirection: 'column', alignItems: mine ? 'flex-end' : 'flex-start', gap: 4 * u}}>
              {m.from === 'bot' && show ? <div style={{fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 20 * u, color: c.accent, letterSpacing: 1 * u}}>🤖 AI</div> : null}
              <div style={{borderRadius: 24 * u, borderBottomRightRadius: mine ? 6 * u : 24 * u, borderBottomLeftRadius: mine ? 24 * u : 6 * u,
                background: mine ? c.accent : m.from === 'bot' ? withAlpha(c.accent, 0.14) : 'rgba(255,255,255,.09)',
                border: m.from === 'bot' ? `${2 * u}px solid ${withAlpha(c.accent, 0.45)}` : 'none',
                transform: `scale(${0.85 + 0.15 * (show ? inn : 1)})`, transformOrigin: mine ? '100% 100%' : '0 100%'}}>
                {show ? <div style={{fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: size, lineHeight: 1.25, color: mine ? c.bg : c.ink, padding: `${14 * u}px ${20 * u}px`}}>{m.text}</div>
                  : <Dots f={f} u={u} color={c.dim} />}
              </div>
              {mine && show && k < n ? <div style={{fontFamily: FONT, fontSize: 18 * u, fontWeight: WEIGHT.bold, color: f >= cues[k] + 10 ? c.accent : c.dim}}>{f >= cues[k] + 10 ? '✓✓' : '✓'}</div> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ---- notify: banners drop in from the top, the newest pushes the others down
const Notify: React.FC<P<'notify'>> = ({ui, cues, f, w, h, u, c}) => {
  const n = ui.items.length;
  const gap = 18 * u;
  const bh = Math.min(170 * u, (h - gap * (n - 1)) / n);
  const shown = ui.items.map((_, k) => rise(f, cues[k], 10));
  // newest first: an item's slot index = number of LATER items already in
  return (
    <div style={{height: h, position: 'relative'}}>
      {ui.items.map((it, k) => {
        const later = shown.slice(k + 1).reduce((a, b) => a + b, 0);
        const inn = shown[k];
        if (inn <= 0) return null;
        const y = later * (bh + gap) - (1 - inn) * (bh * 0.8);
        return (
          <div key={k} style={{position: 'absolute', left: 0, top: y, width: w, height: bh, borderRadius: 28 * u, boxSizing: 'border-box', padding: `${16 * u}px ${22 * u}px`,
            background: 'rgba(255,255,255,.1)', border: `${2 * u}px solid rgba(255,255,255,.12)`, boxShadow: `0 ${12 * u}px ${30 * u}px rgba(0,0,0,.35)`,
            display: 'flex', gap: 18 * u, alignItems: 'center', opacity: inn}}>
            <AppTile name={it.app} size={Math.min(72 * u, bh * 0.5)} />
            <div style={{flex: 1, minWidth: 0}}>
              <div style={{display: 'flex', justifyContent: 'space-between', fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: 21 * u, color: c.dim, letterSpacing: 0.5 * u}}>
                <span>{it.app.toUpperCase()}</span><span>now</span>
              </div>
              <div style={{fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: Math.min(31 * u, bh * 0.2), color: c.ink, lineHeight: 1.15, marginTop: 4 * u}}>{it.title}</div>
              {it.text && bh > 120 * u ? <div style={{fontFamily: FONT, fontWeight: WEIGHT.semibold, fontSize: Math.min(25 * u, bh * 0.15), color: c.dim, lineHeight: 1.2, marginTop: 2 * u, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{it.text}</div> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ---- screen: a phone with an app screen; rows fill in, then a finger taps the button
const Screen: React.FC<P<'screen'>> = ({ui, cues, f, w, h, u, fps, c}) => {
  const ph = h, pw = Math.min(w * 0.7, h * 0.66, 560 * u);
  const rows = ui.rows;
  const tapAt = ui.button ? cues[rows.length] : Infinity;
  const press = ui.button ? interpolate(f, [tapAt, tapAt + 4, tapAt + 10], [1, 0.92, 1], clamp) : 1;
  const ring = ui.button ? interpolate(f, [tapAt, tapAt + Math.round(fps * 0.5)], [0, 1], clamp) : 0;
  const done = f >= tapAt + 8;
  const fingerIn = ui.button ? rise(f, tapAt - 14, 12) : 0;
  const top = (ui.title ? 250 : 150) * u;
  const room = ph - top - (ui.button ? 160 : 40) * u;   // rows never run under the button
  const rowH = Math.max(40 * u, Math.min(92 * u, (room - (rows.length - 1) * 12 * u) / rows.length));
  return (
    <div style={{height: h, display: 'flex', justifyContent: 'center'}}>
      <div style={{width: pw, height: ph, borderRadius: 54 * u, background: '#0b0f12', border: `${6 * u}px solid #2a3439`, boxSizing: 'border-box', position: 'relative', overflow: 'hidden', boxShadow: `0 ${20 * u}px ${50 * u}px rgba(0,0,0,.5)`}}>
        <div style={{position: 'absolute', top: 14 * u, left: pw / 2 - 60 * u, width: 120 * u, height: 30 * u, borderRadius: 99, background: '#000'}} />
        <div style={{position: 'absolute', top: 70 * u, left: 26 * u, right: 26 * u, display: 'flex', alignItems: 'center', gap: 14 * u}}>
          <AppTile name={ui.app} size={48 * u} />
          <div style={{fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 30 * u, color: '#fff'}}>{ui.app}</div>
        </div>
        {ui.title ? <div style={{position: 'absolute', top: 150 * u, left: 26 * u, right: 26 * u, fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: fitFont(ui.title, 44 * u, 26 * u, pw - 52 * u, 90 * u, 1.1), color: '#fff', lineHeight: 1.1}}>{ui.title}</div> : null}
        <div style={{position: 'absolute', top, left: 22 * u, right: 22 * u, display: 'flex', flexDirection: 'column', gap: 12 * u}}>
          {rows.map((r, k) => {
            const inn = rise(f, cues[k], 8);
            return (
              <div key={k} style={{height: rowH, borderRadius: 18 * u, background: 'rgba(255,255,255,.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${18 * u}px`, opacity: 0.15 + 0.85 * inn, transform: `translateY(${(1 - inn) * 14 * u}px)`}}>
                <span style={{fontFamily: FONT, fontWeight: WEIGHT.semibold, fontSize: Math.min(26 * u, rowH * 0.34), color: '#9fb1b6'}}>{r.label}</span>
                {r.value ? <span style={{fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: Math.min(28 * u, rowH * 0.36), color: '#fff'}}>{r.value}</span> : null}
              </div>
            );
          })}
        </div>
        {ui.button ? (
          <div style={{position: 'absolute', left: 26 * u, right: 26 * u, bottom: 44 * u, height: 92 * u, borderRadius: 26 * u, background: done ? '#22c55e' : c.accent,
            display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${press})`, fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 34 * u, color: '#05171b'}}>
            {done ? '✓ Done' : ui.button}
            {ring > 0 && ring < 1 ? <div style={{position: 'absolute', left: '50%', top: '50%', width: 40 * u + ring * 260 * u, height: 40 * u + ring * 260 * u, borderRadius: 999, border: `${4 * u}px solid rgba(255,255,255,${0.7 * (1 - ring)})`, transform: 'translate(-50%,-50%)'}} /> : null}
          </div>
        ) : null}
        {ui.button && fingerIn > 0 ? (
          <div style={{position: 'absolute', left: pw / 2 + 30 * u, bottom: 44 * u - 10 * u + (1 - fingerIn) * -120 * u, width: 64 * u, height: 64 * u, borderRadius: 99,
            background: 'rgba(255,255,255,.85)', border: `${4 * u}px solid rgba(0,0,0,.25)`, opacity: fingerIn * (done ? Math.max(0, 1 - (f - tapAt - 8) / 10) : 1), transform: `scale(${press})`}} />
        ) : null}
      </div>
    </div>
  );
};

// ---- dashboard: metric tiles count up over a trend line that draws itself
const Dashboard: React.FC<P<'dashboard'>> = ({ui, cues, f, at, w, h, u, fps, c}) => {
  const m = ui.metrics;
  const cols = m.length === 1 ? 1 : 2;
  const titleH = ui.title ? 64 * u : 0;
  const chartH = Math.max(140 * u, h * 0.3);
  const gridH = h - titleH - chartH - 36 * u;
  const rows = Math.ceil(m.length / cols);
  const tileH = (gridH - (rows - 1) * 18 * u) / rows;
  const tileW = (w - (cols - 1) * 18 * u) / cols;
  const down = ui.trend === 'down';
  const pts = Array.from({length: 12}, (_, k) => {
    const t = k / 11;
    const wob = Math.sin(k * 1.9 + (ui.title || '').length) * 0.12;
    return [t * w, chartH * (down ? 0.2 + 0.6 * t + wob : 0.8 - 0.6 * t + wob)] as const;
  });
  const draw = rise(f, cues[0] || 6, Math.round(fps * 1.4));
  const path = pts.map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(1)},${Math.max(4, Math.min(chartH - 4, y)).toFixed(1)}`).join(' ');
  const lineCol = down ? '#f87171' : c.accent;
  return (
    <div style={{height: h, display: 'flex', flexDirection: 'column', gap: 18 * u}}>
      {ui.title ? <div style={{height: titleH - 18 * u, display: 'flex', alignItems: 'center', gap: 14 * u, fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 32 * u, color: c.ink}}>
        <div style={{width: 14 * u, height: 14 * u, borderRadius: 99, background: '#ef4444', opacity: Math.floor(f / 15) % 2 ? 0.35 : 1}} />{ui.title}
        <span style={{marginLeft: 'auto', fontSize: 20 * u, color: c.dim, letterSpacing: 2 * u}}>LIVE</span></div> : null}
      <div style={{display: 'flex', flexWrap: 'wrap', gap: 18 * u, height: gridH}}>
        {m.map((x, k) => {
          const inn = rise(f, cues[k], 9);
          const num = /\d/.test(x.value);
          return (
            <div key={k} style={{width: tileW, height: tileH, borderRadius: 22 * u, background: c.panel, border: `${2 * u}px solid rgba(255,255,255,.07)`, boxSizing: 'border-box', padding: 20 * u,
              display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 * u, opacity: 0.2 + 0.8 * inn}}>
              <div style={{fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: Math.min(24 * u, tileH * 0.17), color: c.dim, letterSpacing: 0.5 * u}}>{x.label.toUpperCase()}</div>
              {num && f >= cues[k] ? <AnimatedCounter value={x.value} size={fitFont(x.value, Math.min(72 * u, tileH * 0.45), 30 * u, tileW - 40 * u, tileH * 0.5, 1)} accent={c.warm} from={at + cues[k]} />
                : <div style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: Math.min(60 * u, tileH * 0.4), color: c.ink, opacity: num ? 0 : 1}}>{x.value}</div>}
            </div>
          );
        })}
      </div>
      <svg width={w} height={chartH} style={{flex: 'none', borderRadius: 18 * u, background: 'rgba(255,255,255,.03)'}}>
        {[0.25, 0.5, 0.75].map((g) => <line key={g} x1={0} x2={w} y1={chartH * g} y2={chartH * g} stroke="rgba(255,255,255,.06)" strokeWidth={2 * u} />)}
        <path d={path} fill="none" stroke={lineCol} strokeWidth={6 * u} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
      </svg>
    </div>
  );
};

// ---- api: request out, spinner, status back, then the JSON body line by line
const Api: React.FC<P<'api'>> = ({ui, cues, f, w, h, u, fps, c}) => {
  const typed = Math.round(interpolate(f, [cues[0], cues[0] + Math.round(fps * 0.6)], [0, ui.url.length], clamp));
  const back = cues[1];
  const ok = (ui.status || 200) < 400;
  const statusTxt = ui.status ? `${ui.status} ${ok ? 'OK' : 'ERROR'}` : '200 OK';
  const lines = (ui.body || '').split('\n').filter((l) => l.length);
  const bodyAt = cues[2] ?? back + 8;
  const per = Math.max(3, Math.round((fps * 0.9) / Math.max(1, lines.length)));
  const size = Math.min(30 * u, (w - 60 * u) / Math.max(22, ...lines.map((l) => l.length)) / 0.6);
  const waiting = f >= cues[0] + Math.round(fps * 0.6) && f < back;
  const methodCol = ui.method === 'GET' ? '#22c55e' : ui.method === 'DELETE' ? '#ef4444' : c.warm;
  return (
    <div style={{height: h, display: 'flex', flexDirection: 'column', gap: 18 * u}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 16 * u, borderRadius: 20 * u, background: c.panel, border: `${2 * u}px solid rgba(255,255,255,.08)`, padding: `${18 * u}px ${20 * u}px`}}>
        <div style={{fontFamily: MONO, fontWeight: WEIGHT.black, fontSize: 26 * u, color: '#05171b', background: methodCol, borderRadius: 10 * u, padding: `${6 * u}px ${12 * u}px`}}>{ui.method}</div>
        <div style={{fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: fitFont(ui.url, 30 * u, 20 * u, w - 220 * u, 40 * u, 1), color: c.ink, flex: 1, whiteSpace: 'nowrap', overflow: 'hidden'}}>{ui.url.slice(0, typed)}<span style={{opacity: typed < ui.url.length ? 1 : 0, color: c.accent}}>▍</span></div>
        <div style={{width: 40 * u, height: 40 * u, flex: 'none', borderRadius: 99, border: `${5 * u}px solid ${waiting ? withAlpha(c.accent, 0.25) : 'transparent'}`, borderTopColor: waiting ? c.accent : 'transparent', transform: `rotate(${f * 18}deg)`}} />
      </div>
      {/* the request travels: a dot along a line */}
      <div style={{height: 34 * u, position: 'relative'}}>
        <div style={{position: 'absolute', left: 30 * u, right: 30 * u, top: 15 * u, height: 4 * u, background: 'rgba(255,255,255,.08)', borderRadius: 99}} />
        {f >= cues[0] && f < back + 6 ? <div style={{position: 'absolute', top: 7 * u, width: 20 * u, height: 20 * u, borderRadius: 99, background: c.accent,
          left: 30 * u + (w - 80 * u) * (((f - cues[0]) % 20) / 20)}} /> : null}
      </div>
      <div style={{display: 'flex', alignItems: 'center', gap: 14 * u, opacity: rise(f, back, 6), transform: `scale(${0.9 + 0.1 * rise(f, back, 6)})`, transformOrigin: '0 50%'}}>
        <div style={{fontFamily: MONO, fontWeight: WEIGHT.black, fontSize: 34 * u, color: '#05171b', background: ok ? '#22c55e' : '#ef4444', borderRadius: 12 * u, padding: `${8 * u}px ${18 * u}px`}}>{statusTxt}</div>
      </div>
      {lines.length ? (
        <div style={{flex: 1, minHeight: 0, borderRadius: 20 * u, background: '#061215', border: `${2 * u}px solid rgba(255,255,255,.07)`, padding: 20 * u, overflow: 'hidden'}}>
          {lines.map((l, k) => (
            <div key={k} style={{fontFamily: MONO, fontSize: size, lineHeight: 1.5, whiteSpace: 'pre', color: /"\s*:/.test(l) ? c.ink : c.dim, opacity: f >= bodyAt + k * per ? 1 : 0}}>
              {l.split(/("[^"]*")/).map((t, j) => <span key={j} style={{color: /^".*"$/.test(t) ? (j % 4 === 1 ? c.accent : c.warm) : undefined}}>{t}</span>)}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
};

/** The card for a scene's ui (call only when scene.ui is set). */
export const UiCard: React.FC<{s: Scene; ui: UiSpec; f: number; at: number; w: number; h: number; u: number; fps: number; c: UiColors}> = ({s, ui, ...rest}) => {
  const raw = useCueFrames(s, uiCues(ui));
  // cues never run backwards and never sit closer than 6 frames (so every element gets its own moment)
  const cues: number[] = [];
  raw.forEach((t, k) => cues.push(Math.max(t, k ? cues[k - 1] + 6 : 4)));
  const p = {cues, ...rest};
  switch (ui.kind) {
    case 'chat': return <Chat ui={ui} {...p} />;
    case 'notify': return <Notify ui={ui} {...p} />;
    case 'screen': return <Screen ui={ui} {...p} />;
    case 'dashboard': return <Dashboard ui={ui} {...p} />;
    case 'api': return <Api ui={ui} {...p} />;
  }
};
