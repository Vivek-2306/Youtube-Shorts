// CODE look: the whole video happens inside a code editor. Scenes are files, comments and terminal runs;
// the code is typed as it is read, the terminal prints the real output. Made for "Guess the Output".
import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {CATEGORY_LABEL, MONO, WEIGHT, withAlpha} from '../theme';
import {fitFont} from '../layout';
import {highlightLine} from '../components/highlight';
import {springAt} from '../motion';
import {useCueFrames, useSpeech, type SceneProps} from '../scenes/common';
import type {BackgroundProps, Look} from './types';
import {emphasisSet, items, pulse, rise, wordHits} from './kit';
import {norm} from '../timing';
import {useLayout} from '../layout';

const ED = {bg: '#0d1117', panel: '#161b22', line: '#30363d', comment: '#8b949e', text: '#e6edf3', gutter: '#484f58', str: '#a5d6ff', red: '#ff7b72', green: '#7ee787'};
const FILE: Record<string, string> = {python: 'main.py', javascript: 'index.js', typescript: 'index.ts', go: 'main.go', rust: 'main.rs', java: 'Main.java', sql: 'query.sql', bash: 'run.sh'};
const fileOf = (scenes: BackgroundProps['scenes']) => FILE[String(scenes.find((s) => s.lang)?.lang || '').toLowerCase()] || 'index.js';

// ---- the editor window, behind every scene
const Background: React.FC<BackgroundProps> = ({accent, scenes, category}) => {
  const {u, content, W} = useLayout();
  const frame = useCurrentFrame();
  const top = content.top - 64 * u, bottom = content.top + content.height + 46 * u;
  const file = fileOf(scenes);
  return (
    <AbsoluteFill style={{background: 'radial-gradient(120% 80% at 50% 0%, #1b2433 0%, #05070b 70%)'}}>
      <AbsoluteFill style={{backgroundImage: `radial-gradient(${withAlpha('#ffffff', 0.05)} ${1.4 * u}px, transparent ${1.6 * u}px)`, backgroundSize: `${40 * u}px ${40 * u}px`, backgroundPosition: `0 ${(frame * 0.4 * u) % (40 * u)}px`}} />
      <div style={{position: 'absolute', left: 34 * u, width: W - 34 * u - 84 * u, top, height: bottom - top, borderRadius: 22 * u, background: ED.bg, border: `${2 * u}px solid ${ED.line}`, boxShadow: `0 ${30 * u}px ${80 * u}px rgba(0,0,0,.6)`, overflow: 'hidden'}}>
        {/* title bar + tab */}
        <div style={{height: 56 * u, background: ED.panel, borderBottom: `${2 * u}px solid ${ED.line}`, display: 'flex', alignItems: 'center', gap: 12 * u, paddingLeft: 22 * u}}>
          {['#ff5f57', '#febc2e', '#28c840'].map((c) => <div key={c} style={{width: 18 * u, height: 18 * u, borderRadius: 99, background: c}} />)}
          <div style={{marginLeft: 24 * u, height: 56 * u, display: 'flex', alignItems: 'center', gap: 10 * u, padding: `0 ${22 * u}px`, background: ED.bg, borderTop: `${3 * u}px solid ${accent}`, fontFamily: MONO, fontSize: 24 * u, color: ED.text}}>
            <span style={{color: accent}}>●</span>{file}
          </div>
          <div style={{fontFamily: MONO, fontSize: 22 * u, color: ED.comment, marginLeft: 14 * u}}>{(category && CATEGORY_LABEL[category] || 'shorts').toLowerCase().replace(/\s+/g, '-')}.md</div>
        </div>
        {/* status bar */}
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 40 * u, background: withAlpha(accent, 0.9), display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${18 * u}px`, fontFamily: MONO, fontSize: 20 * u, color: '#05070b', fontWeight: WEIGHT.bold}}>
          <span>⎇ main</span><span>{file.split('.').pop()?.toUpperCase()} · UTF-8 · LF</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---- typed, highlighted code lines with a gutter (no extra window: the editor is the frame)
const Lines: React.FC<{lines: string[]; size: number; typed: number; focus?: number; focusOn: number; accent: string; u: number; plain?: boolean}> = ({lines, size, typed, focus, focusOn, accent, u, plain}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const total = lines.reduce((n, l) => n + l.length + 1, 0);
  let budget = typed;
  const cursorOn = Math.floor(frame / (fps / 2)) % 2 === 0;
  return (
    <div style={{fontFamily: MONO, fontSize: size, lineHeight: 1.6}}>
      {lines.map((line, i) => {
        const show = Math.max(0, Math.min(line.length, budget));
        const typing = budget >= 0 && budget <= line.length && typed < total;
        budget -= line.length + 1;
        let left = show;
        const isFocus = focus === i + 1;
        const toks = plain ? [{text: line, color: ED.text}] : highlightLine(line);
        return (
          <div key={i} style={{display: 'flex', position: 'relative', whiteSpace: 'pre', opacity: focusOn && !isFocus ? 1 - 0.5 * focusOn : 1}}>
            {isFocus ? <div style={{position: 'absolute', left: -30 * u, right: -30 * u, top: 0, bottom: 0, background: withAlpha(accent, 0.18), borderLeft: `${6 * u}px solid ${accent}`, transform: `scaleX(${focusOn})`, transformOrigin: 'left'}} /> : null}
            <span style={{width: 64 * u, flexShrink: 0, color: ED.gutter, textAlign: 'right', paddingRight: 26 * u, position: 'relative'}}>{i + 1}</span>
            <span style={{position: 'relative'}}>
              {toks.map((t, k) => { const part = t.text.slice(0, Math.max(0, left)); left -= t.text.length; return part ? <span key={k} style={{color: t.color}}>{part}</span> : null; })}
              {typing ? <span style={{background: cursorOn ? accent : 'transparent'}}>{' '}</span> : null}
              {line.length === 0 ? ' ' : null}
            </span>
            {isFocus && focusOn > 0.5 ? <span style={{position: 'absolute', right: 0, color: accent, fontSize: size * 0.8}}>{'◀'}</span> : null}
          </div>
        );
      })}
    </div>
  );
};

const Comment: React.FC<{text: string; u: number; size?: number; k?: number}> = ({text, u, size = 40, k = 1}) => (
  <div style={{fontFamily: MONO, fontSize: size * u, color: ED.comment, fontStyle: 'italic', opacity: k, transform: `translateY(${(1 - k) * 12 * u}px)`}}>{'// '}{text}</div>
);

// ---- hook: the challenge, in big monospace with a block cursor. Fully readable on frame 0.
const Hook: React.FC<SceneProps> = ({scene, accent, layout, category}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content} = layout;
  const heading = scene.heading || scene.narration;
  const words = heading.split(/\s+/).filter(Boolean);
  const hits = wordHits(heading, scene, fps);
  const em = emphasisSet(scene);
  const size = fitFont(heading, 112 * u, 56 * u, content.width - 40 * u, content.height * 0.62, 1.15, 0.62);
  const cursorOn = Math.floor(frame / (fps / 2)) % 2 === 0;
  return (
    <div style={{position: 'absolute', left: content.left + 20 * u, top: content.top + 40 * u, width: content.width - 40 * u, height: content.height - 40 * u, display: 'flex', flexDirection: 'column', gap: 36 * u}}>
      <Comment text={(category && CATEGORY_LABEL[category] ? CATEGORY_LABEL[category] + ' · ' : '') + 'pause before the answer'} u={u} />
      <div style={{fontFamily: MONO, fontWeight: WEIGHT.heavy, fontSize: size, lineHeight: 1.15, color: ED.text, display: 'flex', flexWrap: 'wrap', columnGap: size * 0.5, letterSpacing: -0.02 * size}}>
        {words.map((w, i) => {
          const hit = pulse(frame, hits[i], 7);
          const isEm = em.has(norm(w));
          return <span key={i} style={{display: 'inline-block', color: isEm ? accent : undefined, transform: `scale(${1 + 0.12 * hit}) translateY(${-8 * u * hit}px)`, textShadow: isEm ? `0 0 ${30 * u}px ${withAlpha(accent, 0.6)}` : undefined}}>{w}</span>;
        })}
        <span style={{display: 'inline-block', width: size * 0.55, height: size * 0.95, background: cursorOn ? accent : 'transparent', alignSelf: 'center'}} />
      </div>
      <div style={{marginTop: 'auto', marginBottom: 40 * u, fontFamily: MONO, fontSize: 34 * u, color: ED.gutter}}>{'$ run --guess'}</div>
    </div>
  );
};

// ---- code: big typed listing, the focus line glows when it is done
const Code: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const {u, content} = layout;
  const sp = useSpeech(scene);
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const lines = String(scene.code || '').replace(/\t/g, '  ').split('\n').slice(0, 12);
  const longest = Math.max(10, ...lines.map((l) => l.length));
  const size = Math.max(24 * u, Math.min(54 * u, (content.width - 110 * u) / (longest * 0.6), (content.height * 0.72) / (lines.length * 1.6)));
  const total = lines.reduce((n, l) => n + l.length + 1, 0);
  const to = sp.start + Math.max(fps, Math.round((sp.end - sp.start) * 0.6));
  const typed = Math.floor(interpolate(frame, [sp.start + 4, to], [0, total], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  const focusOn = scene.focus ? springAt(frame, fps, to + 4, 'soft') : 0;
  return (
    <div style={{position: 'absolute', left: content.left + 10 * u, top: content.top + 30 * u, width: content.width - 20 * u, display: 'flex', flexDirection: 'column', gap: 34 * u}}>
      {scene.heading ? <Comment text={scene.heading} u={u} k={rise(frame, 0, 10)} /> : null}
      <Lines lines={lines} size={size} typed={typed} focus={scene.focus} focusOn={focusOn} accent={accent} u={u} />
    </div>
  );
};

// ---- terminal: the integrated terminal slides up and runs the command
const Terminal: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const {u, content} = layout;
  const sp = useSpeech(scene);
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const up = springAt(frame, fps, 0, 'snappy');
  const cmd = String(scene.command || '');
  const out = String(scene.output || '').split('\n').slice(0, 6);
  const size = Math.max(26 * u, Math.min(50 * u, (content.width - 80 * u) / (Math.max(cmd.length + 2, ...out.map((l) => l.length), 14) * 0.6)));
  const typedTo = sp.start + Math.round(Math.max(fps * 0.6, (sp.end - sp.start) * 0.3));
  const typed = Math.floor(interpolate(frame, [sp.start, typedTo], [0, cmd.length], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  const outAt = (i: number) => typedTo + Math.round(fps * 0.35) + i * Math.round(fps * 0.3);
  const h = content.height * 0.7;
  return (
    <div style={{position: 'absolute', left: content.left - 20 * u, width: content.width + 40 * u, top: content.top + content.height - h + (1 - up) * h, height: h, background: '#010409', borderTop: `${3 * u}px solid ${accent}`, padding: `${20 * u}px ${36 * u}px`, boxSizing: 'border-box'}}>
      <div style={{display: 'flex', gap: 30 * u, fontFamily: MONO, fontSize: 24 * u, color: ED.comment, marginBottom: 30 * u}}>
        <span style={{color: ED.text, borderBottom: `${3 * u}px solid ${accent}`, paddingBottom: 6 * u}}>TERMINAL</span><span>OUTPUT</span><span>PROBLEMS</span>
      </div>
      {scene.heading ? <Comment text={scene.heading} u={u} size={32} /> : null}
      <div style={{fontFamily: MONO, fontSize: size, lineHeight: 1.6, color: ED.text, marginTop: 16 * u}}>
        <div><span style={{color: ED.green}}>❯ </span>{cmd.slice(0, typed)}{typed < cmd.length ? <span style={{background: accent}}>{' '}</span> : null}</div>
        {out.map((l, i) => frame >= outAt(i) ? <div key={i} style={{color: i === out.length - 1 ? accent : ED.text, fontWeight: i === out.length - 1 ? WEIGHT.bold : 400, transform: `scale(${1 + 0.06 * pulse(frame, outAt(i), 6)})`, transformOrigin: 'left'}}>{l || ' '}</div> : null)}
      </div>
    </div>
  );
};

// ---- text: a comment heading and the line itself, typed
const Text: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const {u, content} = layout;
  const sp = useSpeech(scene);
  const frame = useCurrentFrame();
  const body = scene.text || scene.narration;
  const size = fitFont(body, 76 * u, 40 * u, content.width - 60 * u, content.height * 0.6, 1.3, 0.6);
  const n = Math.floor(interpolate(frame, [sp.start, sp.start + (sp.end - sp.start) * 0.55], [0, body.length], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  return (
    <div style={{position: 'absolute', left: content.left + 20 * u, top: content.top + 60 * u, width: content.width - 40 * u, display: 'flex', flexDirection: 'column', gap: 40 * u}}>
      {scene.heading ? <Comment text={scene.heading} u={u} size={52} k={rise(frame, 0, 10)} /> : null}
      <div style={{fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: size, lineHeight: 1.3, color: ED.text}}>
        <span style={{color: accent}}>{'> '}</span>{body.slice(0, n)}<span style={{color: 'transparent'}}>{body.slice(n)}</span>
      </div>
    </div>
  );
};

// ---- steps / bullets / takeaway: numbered lines; the current one is highlighted, finished ones get a check
const List: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const {u, content} = layout;
  const frame = useCurrentFrame();
  const list = items(scene);
  const cues = useCueFrames(scene, list);
  const size = Math.min(58 * u, fitFont(list.join(' '), 58 * u, 34 * u, content.width - 160 * u, content.height * 0.7 / Math.max(1, list.length) * list.length, 1.5, 0.6));
  let now = -1;
  cues.forEach((c, i) => { if (frame >= c) now = i; });
  return (
    <div style={{position: 'absolute', left: content.left + 10 * u, top: content.top + 40 * u, width: content.width - 20 * u, display: 'flex', flexDirection: 'column', gap: 30 * u}}>
      {scene.heading ? <Comment text={scene.heading} u={u} size={46} k={rise(frame, 0, 10)} /> : null}
      {list.map((t, i) => {
        const k = rise(frame, cues[i], 8);
        return (
          <div key={i} style={{display: 'flex', alignItems: 'baseline', gap: 26 * u, fontFamily: MONO, fontSize: size, lineHeight: 1.35, color: ED.text, opacity: 0.15 + 0.85 * k, padding: `${10 * u}px ${18 * u}px`, borderLeft: `${6 * u}px solid ${i === now ? accent : 'transparent'}`, background: i === now ? withAlpha(accent, 0.12) : 'transparent', transform: `translateX(${(1 - k) * 30 * u}px)`}}>
            <span style={{color: i < now ? ED.green : ED.gutter, minWidth: size * 1.2}}>{i < now ? '✓' : String(i + 1).padStart(2, '0')}</span>
            <span style={{color: i === now ? '#ffffff' : ED.text}}>{t}</span>
          </div>
        );
      })}
    </div>
  );
};

// ---- compare: a diff. Left lines are removed (-), right lines are added (+)
const Compare: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const {u, content} = layout;
  const frame = useCurrentFrame();
  const L = scene.left || {title: 'before', points: []}, R = scene.right || {title: 'after', points: []};
  const cues = useCueFrames(scene, [L.title, ...L.points, R.title, ...R.points]);
  const size = 44 * u;
  const block = (side: typeof L, c0: number, color: string, sign: string, bg: string) => (
    <div style={{background: ED.panel, borderRadius: 12 * u, overflow: 'hidden', border: `${2 * u}px solid ${ED.line}`}}>
      <div style={{padding: `${14 * u}px ${22 * u}px`, fontFamily: MONO, fontSize: 30 * u, color, borderBottom: `${2 * u}px solid ${ED.line}`, opacity: rise(frame, cues[c0], 8)}}>{side.title}</div>
      {side.points.map((p, i) => <div key={i} style={{fontFamily: MONO, fontSize: size, lineHeight: 1.5, padding: `${6 * u}px ${22 * u}px`, background: bg, color: ED.text, opacity: rise(frame, cues[c0 + 1 + i], 8)}}><span style={{color, marginRight: 22 * u}}>{sign}</span>{p}</div>)}
    </div>
  );
  return (
    <div style={{position: 'absolute', left: content.left + 10 * u, top: content.top + 30 * u, width: content.width - 20 * u, display: 'flex', flexDirection: 'column', gap: 28 * u}}>
      {scene.heading ? <Comment text={scene.heading} u={u} size={44} k={rise(frame, 0, 10)} /> : null}
      {block(L, 0, ED.red, '-', 'rgba(248,81,73,.12)')}
      {block(R, 1 + L.points.length, ED.green, '+', 'rgba(63,185,80,.14)')}
    </div>
  );
};

// ---- stat: the value printed like a REPL result
const Stat: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const {u, content} = layout;
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const [cue] = useCueFrames(scene, [scene.value || '']);
  const v = String(scene.value || '');
  const k = springAt(frame, fps, cue, 'bouncy');
  return (
    <div style={{position: 'absolute', left: content.left + 20 * u, top: content.top + 60 * u, width: content.width - 40 * u, display: 'flex', flexDirection: 'column', gap: 30 * u}}>
      {scene.heading ? <Comment text={scene.heading} u={u} size={46} /> : null}
      <div style={{fontFamily: MONO, fontSize: 40 * u, color: ED.gutter}}>{'>>> result'}</div>
      <div style={{fontFamily: MONO, fontWeight: WEIGHT.black, fontSize: fitFont(v, 260 * u, 90 * u, content.width - 40 * u, 300 * u, 1, 0.62), color: accent, transform: `scale(${0.6 + 0.4 * k})`, transformOrigin: 'left', textShadow: `0 0 ${50 * u}px ${withAlpha(accent, 0.5)}`}}>{v}</div>
      {scene.label ? <Comment text={scene.label} u={u} size={44} k={rise(frame, cue + 8, 10)} /> : null}
      {scene.note ? <div style={{fontFamily: MONO, fontSize: 30 * u, color: ED.gutter}}>{scene.note}</div> : null}
    </div>
  );
};

// ---- flow: a call chain. Each node is a function call; the arrow and the next call appear as they are said
const Flow: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const {u, content} = layout;
  const frame = useCurrentFrame();
  const nodes = (scene.nodes || []).slice(0, 6);
  const cues = useCueFrames(scene, nodes);
  const fn = (t: string) => t.trim().replace(/[^A-Za-z0-9 ]+/g, '').split(/\s+/).filter(Boolean).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join('') || 'step';
  let now = -1;
  cues.forEach((c, i) => { if (frame >= c) now = i; });
  const size = Math.min(50 * u, ...nodes.map((t) => (content.width - 160 * u) / ((fn(t).length + 2) * 0.6)));
  return (
    <div style={{position: 'absolute', left: content.left + 10 * u, top: content.top + 30 * u, width: content.width - 20 * u, display: 'flex', flexDirection: 'column', gap: 8 * u}}>
      {scene.heading ? <Comment text={scene.heading} u={u} size={44} k={rise(frame, 0, 10)} /> : null}
      <div style={{height: 20 * u}} />
      {nodes.map((t, i) => {
        const k = rise(frame, cues[i] - 2, 8);
        return (
          <React.Fragment key={i}>
            {i ? <div style={{fontFamily: MONO, fontSize: 36 * u, color: i <= now ? accent : ED.gutter, paddingLeft: 40 * u, opacity: k}}>{'│'}<br />{'▼'}</div> : null}
            <div style={{display: 'flex', alignItems: 'baseline', gap: 18 * u, padding: `${14 * u}px ${22 * u}px`, borderRadius: 10 * u, border: `${2 * u}px solid ${i === now ? accent : ED.line}`, background: i === now ? withAlpha(accent, 0.12) : ED.panel, opacity: 0.15 + 0.85 * k, transform: `translateX(${(1 - k) * 30 * u}px)`}}>
              <span style={{fontFamily: MONO, fontSize: size, color: '#d2a8ff'}}>{fn(t)}<span style={{color: ED.text}}>()</span></span>
              <span style={{marginLeft: 'auto', fontFamily: MONO, fontSize: 26 * u, color: ED.comment}}>{'// '}{t}</span>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

export const codeLook: Look = {
  id: 'code',
  Background,
  scenes: {hook: Hook, flow: Flow, code: Code, terminal: Terminal, text: Text, steps: List, bullets: List, takeaway: List, compare: Compare, stat: Stat},
  caption: 'mono',
  camera: 'cut',
};
