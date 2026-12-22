// Programming visuals: code tracer (line by line with variables and output), call stack, JS event loop.
import React from 'react';
import {interpolate} from 'remotion';
import {COLORS, FONT, MONO, RADIUS, WEIGHT, withAlpha} from '../../theme';
import {Box, VisualProps, ease, lerp, pair, pop} from '../parts';

const seg = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

const Panel: React.FC<{box: Box; title: string; u: number; accent?: string; children?: React.ReactNode; opacity?: number}> = ({box, title, u, accent, children, opacity = 1}) => (
  <div style={{position: 'absolute', ...box, borderRadius: RADIUS.md * u, border: `${2.5 * u}px solid ${accent || COLORS.border}`, background: `linear-gradient(rgba(255,255,255,0.03), rgba(255,255,255,0.03)), ${COLORS.bg1}`, opacity, overflow: 'hidden'}}>
    <div style={{padding: `${10 * u}px ${18 * u}px`, fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 22 * u, letterSpacing: 1.5 * u, textTransform: 'uppercase', color: accent || COLORS.textDim}}>{title}</div>
    {children}
  </div>
);

// light syntax colouring (keywords, numbers, strings)
const KW = /^(let|const|var|for|of|in|while|if|else|elif|break|return|range|print|console|log|len|and|or|not|True|False|None|true|false|null)$/;
const colour = (line: string, accent: string, accent2: string) =>
  line.split(/("[^"]*"|'[^']*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b)/).map((t, k) =>
    !t ? null : /^["']/.test(t) ? <span key={k} style={{color: '#86efac'}}>{t}</span> : /^\d/.test(t) ? <span key={k} style={{color: '#fbbf24'}}>{t}</span> : KW.test(t) ? <span key={k} style={{color: accent2}}>{t}</span> : <span key={k}>{t}</span>,
  );

// ---------------------------------------------------------------- code tracer
export const CodeTrace: React.FC<VisualProps> = (v) => {
  const {u, W, H, i, p, portrait} = v;
  const lines: string[] = String(v.props.code).split('\n');
  const {prev, cur} = pair(v.steps, i);
  const gap = 18 * u;
  const code: Box = portrait ? {left: 0, top: 0, width: W, height: H * 0.58} : {left: 0, top: 0, width: W * 0.6, height: H};
  const side = portrait ? {left: 0, top: code.height + gap, width: W, height: H - code.height - gap} : {left: code.width + gap, top: 0, width: W - code.width - gap, height: H};
  const varsB: Box = portrait ? {left: 0, top: side.top, width: (W - gap) * 0.5, height: side.height} : {left: side.left, top: 0, width: side.width, height: (H - gap) * 0.55};
  const outB: Box = portrait ? {left: varsB.width + gap, top: side.top, width: W - varsB.width - gap, height: side.height} : {left: side.left, top: varsB.height + gap, width: side.width, height: H - varsB.height - gap};
  const longest = Math.max(...lines.map((l) => l.length), 10);
  const font = Math.min(32 * u, (code.width - 110 * u) / (longest * 0.62), (code.height - 70 * u) / (lines.length * 1.55));
  const lh = font * 1.55;
  const y0 = 56 * u;
  const lineY = (ln: number) => y0 + (ln - 1) * lh;
  const curLine = cur && cur.line > 0 ? cur.line : 0;
  const prevLine = prev && prev.line > 0 ? prev.line : curLine;
  const barY = curLine ? lerp(lineY(prevLine || curLine), lineY(curLine), ease(seg(p, 0, 0.6))) : 0;
  const vars: [string, string][] = cur ? cur.vars : [];
  const out: string[] = cur ? cur.out : [];
  const newOut = cur && prev ? out.length > prev.out.length : !!(cur && out.length);
  const vf = Math.min(28 * u, (varsB.height - 60 * u) / Math.max(3, vars.length) / 1.5);
  return (
    <>
      <Panel box={code} title={v.props.lang === 'python' ? 'python' : 'javascript'} u={u} opacity={v.enter}>
        {curLine ? <div style={{position: 'absolute', left: 0, top: barY - 4 * u, width: code.width, height: lh, background: withAlpha(v.accent, 0.18), borderLeft: `${6 * u}px solid ${v.accent}`}} /> : null}
        {lines.map((l, k) => (
          <div key={k} style={{position: 'absolute', left: 0, top: lineY(k + 1), height: lh, display: 'flex', alignItems: 'center', fontFamily: MONO, fontSize: font, whiteSpace: 'pre', color: k + 1 === curLine ? COLORS.text : COLORS.textMuted, fontWeight: k + 1 === curLine ? WEIGHT.bold : WEIGHT.regular}}>
            <span style={{display: 'inline-block', width: 64 * u, textAlign: 'right', paddingRight: 22 * u, color: withAlpha(COLORS.textDim, 0.6)}}>{k + 1}</span>
            {colour(l, v.accent, COLORS.accent2)}
          </div>
        ))}
      </Panel>
      <Panel box={varsB} title="variables" u={u} opacity={v.enter}>
        {vars.map(([name, val], k) => {
          const changed = cur && cur.changed === name;
          const flash = changed ? 1 - seg(p, 0.4, 1) * 0.6 : 0;
          return (
            <div key={name} style={{margin: `${4 * u}px ${12 * u}px`, padding: `${4 * u}px ${12 * u}px`, borderRadius: RADIUS.sm * u, background: withAlpha(v.accent, 0.22 * flash), display: 'flex', gap: 14 * u, fontFamily: MONO, fontSize: vf, color: COLORS.text, whiteSpace: 'nowrap', overflow: 'hidden', transform: changed ? `scale(${1 + 0.05 * Math.sin(Math.min(1, p * 2) * Math.PI)})` : undefined, transformOrigin: 'left center'}}>
              <span style={{color: COLORS.accent2, fontWeight: WEIGHT.bold}}>{name}</span>
              <span style={{color: COLORS.textDim}}>=</span>
              <span style={{fontWeight: WEIGHT.bold}}>{val}</span>
            </div>
          );
        })}
      </Panel>
      <Panel box={outB} title="output" u={u} opacity={v.enter}>
        {out.slice(-5).map((o, k, arr) => {
          const isNew = newOut && k === arr.length - 1;
          return (
            <div key={out.length - arr.length + k} style={{margin: `${2 * u}px ${18 * u}px`, fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: Math.min(28 * u, (outB.height - 60 * u) / 5.5), color: isNew ? COLORS.good : COLORS.text, opacity: isNew ? seg(p, 0.1, 0.5) : 1, whiteSpace: 'nowrap'}}>
              <span style={{color: COLORS.textDim}}>› </span>
              {o}
            </div>
          );
        })}
      </Panel>
    </>
  );
};

// ---------------------------------------------------------------- call stack
export const CallStack: React.FC<VisualProps> = (v) => {
  const {u, W, H, i, p} = v;
  const {prev, cur} = pair(v.steps, i);
  const frames: {name: string}[] = cur ? cur.frames : [];
  const maxDepth = Math.max(3, ...v.steps.map((s) => s.frames.length + (s.popped ? 1 : 0)));
  const fh = Math.min(92 * u, (H * 0.84) / (maxDepth + 0.6));
  const fw = Math.min(W * 0.62, 520 * u);
  const bottom = H * 0.95;
  const x = W / 2 - fw / 2;
  const yOf = (k: number) => bottom - (k + 1) * (fh + 10 * u);
  const t = ease(p);
  const added = cur && cur.op === 'call' && (!prev || frames.length > prev.frames.length);
  return (
    <>
      <div style={{position: 'absolute', left: x - 18 * u, top: yOf(maxDepth - 1) - 30 * u, width: fw + 36 * u, height: bottom - yOf(maxDepth - 1) + 30 * u, borderLeft: `${4 * u}px solid ${COLORS.textDim}`, borderRight: `${4 * u}px solid ${COLORS.textDim}`, borderBottom: `${4 * u}px solid ${COLORS.textDim}`, borderRadius: `0 0 ${RADIUS.md * u}px ${RADIUS.md * u}px`, opacity: v.enter * 0.8}} />
      <div style={{position: 'absolute', left: W / 2, top: yOf(maxDepth - 1) - 56 * u, transform: 'translate(-50%, -50%)', fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 24 * u, letterSpacing: 1.5 * u, textTransform: 'uppercase', color: COLORS.textDim, opacity: v.enter}}>call stack</div>
      {frames.map((f, k) => {
        const top = k === frames.length - 1;
        const isNew = added && top;
        const y = isNew ? lerp(Math.max(yOf(k) - 200 * u, yOf(maxDepth - 1) - 12 * u), yOf(k), t) : yOf(k); // drops in from the top of the container
        return (
          <div key={k + f.name} style={{position: 'absolute', left: x, top: y, width: fw, height: fh, borderRadius: RADIUS.sm * u, border: `${3 * u}px solid ${top ? v.accent : COLORS.border}`, background: `linear-gradient(${withAlpha(top ? v.accent : '#ffffff', top ? 0.18 : 0.03)}, ${withAlpha(top ? v.accent : '#ffffff', top ? 0.18 : 0.03)}), ${COLORS.bg1}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${22 * u}px`, opacity: isNew ? Math.min(1, p * 3) : 1, boxShadow: top ? `0 0 ${24 * u}px ${withAlpha(v.accent, 0.3)}` : 'none'}}>
            <span style={{fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: Math.min(34 * u, fh * 0.42), color: COLORS.text}}>{f.name}</span>
            <span style={{fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: Math.min(22 * u, fh * 0.3), color: top ? v.accent : COLORS.textDim}}>{top ? 'running' : 'waiting'}</span>
          </div>
        );
      })}
      {cur && cur.popped ? (() => {
        const k = frames.length;
        const y = lerp(yOf(k), Math.max(yOf(k) - 160 * u, yOf(maxDepth - 1) - 12 * u), t); // stays inside the container, under its label
        return (
          <div style={{position: 'absolute', left: x, top: y, width: fw, height: fh, borderRadius: RADIUS.sm * u, border: `${3 * u}px solid ${COLORS.good}`, background: `linear-gradient(${withAlpha(COLORS.good, 0.2)}, ${withAlpha(COLORS.good, 0.2)}), ${COLORS.bg1}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${22 * u}px`, opacity: 1 - seg(p, 0.65, 1)}}>
            <span style={{fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: Math.min(34 * u, fh * 0.42), color: COLORS.text}}>{cur.popped.name}</span>
            {cur.popped.ret ? <span style={{padding: `${4 * u}px ${14 * u}px`, borderRadius: RADIUS.pill, background: COLORS.good, color: '#0b1020', fontFamily: MONO, fontWeight: WEIGHT.black, fontSize: Math.min(26 * u, fh * 0.34), transform: `scale(${pop(seg(p, 0, 0.4))})`}}>returns {cur.popped.ret}</span> : null}
          </div>
        );
      })() : null}
    </>
  );
};

// ---------------------------------------------------------------- event loop
const STMT = (c: {type: string; text: string}) => (c.type === 'log' ? `console.log("${c.text}")` : c.type === 'timeout' ? `setTimeout(() => log("${c.text}"))` : `promise.then(() => log("${c.text}"))`);

export const EventLoop: React.FC<VisualProps> = (v) => {
  const {u, W, H, i, p, portrait} = v;
  const code: {type: string; text: string}[] = v.props.code;
  const {cur} = pair(v.steps, i);
  const gap = 18 * u;
  const codeB: Box = portrait ? {left: 0, top: 0, width: W, height: H * 0.34} : {left: 0, top: 0, width: W * 0.46, height: H * 0.66};
  const rest = portrait ? {left: 0, top: codeB.height + gap, width: W, height: H - codeB.height - gap} : {left: codeB.width + gap, top: 0, width: W - codeB.width - gap, height: H * 0.66};
  const third = (rest.height - 2 * gap) / 3;
  const stackB: Box = portrait ? {left: 0, top: rest.top, width: (W - gap) * 0.36, height: rest.height * 0.62} : {left: rest.left, top: 0, width: rest.width, height: third};
  const microB: Box = portrait ? {left: stackB.width + gap, top: rest.top, width: W - stackB.width - gap, height: (rest.height * 0.62 - gap) / 2} : {left: rest.left, top: third + gap, width: rest.width, height: third};
  const taskB: Box = portrait ? {left: microB.left, top: microB.top + microB.height + gap, width: microB.width, height: microB.height} : {left: rest.left, top: 2 * (third + gap), width: rest.width, height: third};
  const outB: Box = portrait ? {left: 0, top: rest.top + rest.height * 0.62 + gap, width: W, height: rest.height * 0.38 - gap} : {left: 0, top: H * 0.66 + gap, width: W, height: H * 0.34 - gap};
  const codeIdx = i >= 0 && i < code.length ? i : -1;
  const cf = Math.min(28 * u, (codeB.width - 60 * u) / (Math.max(...code.map((c) => STMT(c).length)) * 0.6), (codeB.height - 60 * u) / (code.length * 1.6));
  const chipF = Math.min(28 * u, (Math.min(stackB.height, microB.height, outB.height) - 44 * u) * 0.42);
  const chip = (t: string, col: string, isNew: boolean, k: number) => (
    <span key={k + t} style={{display: 'inline-block', margin: `0 ${6 * u}px`, padding: `${chipF * 0.2}px ${chipF * 0.55}px`, borderRadius: RADIUS.sm * u, background: withAlpha(col, 0.22), border: `${2.5 * u}px solid ${col}`, fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: chipF, color: COLORS.text, transform: `scale(${isNew ? pop(seg(p, 0, 0.5)) : 1})`}}>{t}</span>
  );
  const row = {display: 'flex', alignItems: 'center', padding: `0 ${12 * u}px`, flexWrap: 'wrap' as const, gap: 6 * u};
  const prevS = i > 0 ? v.steps[i - 1] : null;
  return (
    <>
      <Panel box={codeB} title="script" u={u} opacity={v.enter}>
        {code.map((c, k) => (
          <div key={k} style={{margin: `${2 * u}px 0`, padding: `${3 * u}px ${18 * u}px`, fontFamily: MONO, fontSize: cf, whiteSpace: 'nowrap', color: k === codeIdx ? COLORS.text : COLORS.textMuted, background: k === codeIdx ? withAlpha(v.accent, 0.18) : 'transparent', borderLeft: `${5 * u}px solid ${k === codeIdx ? v.accent : 'transparent'}`, fontWeight: k === codeIdx ? WEIGHT.bold : WEIGHT.regular}}>{STMT(c)}</div>
        ))}
      </Panel>
      <Panel box={stackB} title="call stack" u={u} accent={cur && cur.run ? v.accent : undefined} opacity={v.enter}>
        <div style={{...row, justifyContent: 'center'}}>{cur && cur.run ? chip(`log("${cur.run}")`, v.accent, true, 0) : null}</div>
      </Panel>
      <Panel box={microB} title="microtask queue (promises)" u={u} opacity={v.enter}>
        <div style={row}>{(cur ? cur.micro : []).map((t: string, k: number) => chip(t, '#a78bfa', !!(cur && cur.added === 'micro' && k === cur.micro.length - 1), k))}</div>
      </Panel>
      <Panel box={taskB} title="task queue (setTimeout)" u={u} opacity={v.enter}>
        <div style={row}>{(cur ? cur.tasks : []).map((t: string, k: number) => chip(t, '#fbbf24', !!(cur && cur.added === 'tasks' && k === cur.tasks.length - 1), k))}</div>
      </Panel>
      <Panel box={outB} title="console output" u={u} opacity={v.enter}>
        <div style={row}>{(cur ? cur.out : []).map((t: string, k: number) => chip(t, COLORS.good, !!(prevS ? k >= prevS.out.length : cur && cur.out.length), k))}</div>
      </Panel>
    </>
  );
};
