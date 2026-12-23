// Phase 4 visuals for AI systems: the agent loop, retrieval-augmented generation and the Model Context Protocol.
import React from 'react';
import {COLORS, FONT, MONO, RADIUS, WEIGHT, withAlpha} from '../../theme';
import {Label, Packet, VisualProps, ease, lerp} from '../parts';
import {NodeBox} from './Infra';
import {ragScores} from '../sims4';

const Card: React.FC<{x: number; y: number; w: number; color: string; u: number; title?: string; children: React.ReactNode; opacity?: number; glow?: number}> = ({x, y, w, color, u, title, children, opacity = 1, glow = 0}) => (
  <div style={{position: 'absolute', left: x, top: y, width: w, padding: `${12 * u}px ${18 * u}px`, borderRadius: RADIUS.md * u, border: `${3 * u}px solid ${color}`, background: withAlpha(color, 0.08 + 0.12 * glow), opacity, boxSizing: 'border-box', boxShadow: glow ? `0 0 ${26 * u}px ${withAlpha(color, 0.45 * glow)}` : 'none'}}>
    {title ? <div style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 20 * u, letterSpacing: 2 * u, color}}>{title}</div> : null}
    <div style={{fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: 27 * u, color: COLORS.text, lineHeight: 1.2, marginTop: title ? 4 * u : 0}}>{children}</div>
  </div>
);

// ---------------------------------------------------------------- agent loop
export const Agent: React.FC<VisualProps> = (v) => {
  const {u, W, H, accent, props} = v;
  const cur = v.i >= 0 ? v.steps[v.i] : null;
  const t = ease(v.p);
  const tools: string[] = [...new Set<string>(props.steps.map((s: any) => s.tool))];
  const brain = {x: W * 0.3, y: H * 0.36};
  const toolAt = (name: string) => ({x: W * 0.78, y: H * 0.2 + tools.indexOf(name) * Math.min(150 * u, (H * 0.36) / Math.max(1, tools.length - 1 || 1))});
  const step = cur && cur.k >= 0 && cur.k < props.steps.length ? props.steps[cur.k] : null;
  // scratchpad: every finished think / result line so far
  const log: {kind: string; text: string}[] = [];
  props.steps.forEach((s: any, k: number) => {
    log.push({kind: 'think', text: s.think});
    log.push({kind: 'obs', text: `${s.tool} → ${s.result}`});
    void k;
  });
  const shownLog = cur ? log.slice(0, cur.phase === 'think' || cur.phase === 'act' ? cur.k * 2 + 1 : cur.phase === 'observe' ? cur.k * 2 + 2 : cur.phase === 'answer' ? log.length : 0) : [];
  const thinking = cur?.phase === 'think';
  return (
    <>
      <Card x={0} y={0} w={W} color={COLORS.accent2} u={u} title="GOAL" opacity={v.enter} glow={cur?.phase === 'goal' ? 1 - t * 0.5 : 0}>{props.goal}</Card>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        {tools.map((tl) => <line key={tl} x1={brain.x} y1={brain.y} x2={toolAt(tl).x} y2={toolAt(tl).y} stroke={step && step.tool === tl && cur?.phase !== 'think' ? accent : COLORS.border} strokeWidth={3 * u} strokeDasharray={`${8 * u} ${8 * u}`} />)}
        {/* the loop arrow around the model */}
        <circle cx={brain.x} cy={brain.y} r={120 * u} fill="none" stroke={withAlpha(accent, 0.35)} strokeWidth={4 * u} strokeDasharray={`${16 * u} ${12 * u}`} strokeDashoffset={-v.frame * 2 * u} />
      </svg>
      <NodeBox at={brain} w={200 * u} label="LLM" kind="llm" color={accent} u={u} glow={thinking ? 0.6 + 0.4 * Math.sin(v.frame / 4) : cur?.phase === 'answer' ? 1 : 0.2} />
      {thinking && step ? <div style={{position: 'absolute', left: brain.x - 40 * u, top: brain.y - 170 * u, transform: 'translate(-30%, -100%)', maxWidth: W * 0.62, padding: `${10 * u}px ${18 * u}px`, borderRadius: RADIUS.md * u, background: COLORS.surfaceStrong, border: `${2 * u}px solid ${COLORS.border}`, fontFamily: FONT, fontStyle: 'italic', fontWeight: WEIGHT.semibold, fontSize: 24 * u, color: COLORS.textMuted, opacity: t}}>💭 {step.think}</div> : null}
      {tools.map((tl) => <NodeBox key={tl} at={toolAt(tl)} w={Math.min(230 * u, W * 0.36)} label={tl} kind="worker" color={step && step.tool === tl && (cur?.phase === 'act' || cur?.phase === 'observe') ? COLORS.good : COLORS.textMuted} u={u} glow={step && step.tool === tl && cur?.phase === 'act' ? t : 0} />)}
      {cur?.phase === 'act' && step ? <Packet x1={brain.x + 100 * u} y1={brain.y} x2={toolAt(step.tool).x - 110 * u} y2={toolAt(step.tool).y} t={v.p} color="#38bdf8" u={u} label={step.input ? `${step.tool}(${step.input})` : step.tool} /> : null}
      {cur?.phase === 'observe' && step ? <Packet x1={toolAt(step.tool).x - 110 * u} y1={toolAt(step.tool).y} x2={brain.x + 100 * u} y2={brain.y} t={v.p} color={COLORS.good} u={u} label={step.result.length > 18 ? step.result.slice(0, 17) + '…' : step.result} /> : null}
      {/* scratchpad */}
      <div style={{position: 'absolute', left: 0, top: H * 0.62, width: W, display: 'flex', flexDirection: 'column', gap: 8 * u}}>
        {shownLog.slice(-4).map((l, k, arr) => (
          <div key={k + l.text} style={{fontFamily: MONO, fontSize: 23 * u, color: l.kind === 'obs' ? COLORS.good : COLORS.textMuted, opacity: k === arr.length - 1 && (cur?.phase === 'observe' || cur?.phase === 'think') ? t : 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
            {l.kind === 'obs' ? '↳ ' : '· '}{l.text}
          </div>
        ))}
      </div>
      {cur?.phase === 'answer' ? <Card x={0} y={H - 110 * u} w={W} color={COLORS.good} u={u} title="ANSWER" opacity={t} glow={1}>{props.answer}</Card> : null}
    </>
  );
};

// ---------------------------------------------------------------- RAG
export const Rag: React.FC<VisualProps> = (v) => {
  const {u, W, H, accent, props} = v;
  const cur = v.i >= 0 ? v.steps[v.i] : null;
  const order = ['ask', 'embed', 'search', 'context', 'answer'];
  const k = cur ? order.indexOf(cur.phase) : -1;
  const t = ease(v.p);
  const scores: number[] = React.useMemo(() => ragScores(props), [props]);
  const hits = new Set<number>(props.hits);
  const docTop = H * 0.3, docH = Math.min(70 * u, (H * 0.42) / props.docs.length);
  const docW = W * 0.56;
  const promptX = W * 0.62, promptW = W * 0.38;
  return (
    <>
      <Card x={0} y={0} w={W} color="#38bdf8" u={u} title="QUESTION" opacity={k >= 0 ? 1 : 0.3}>{props.question}</Card>
      {/* embedding vector */}
      <div style={{position: 'absolute', left: 0, top: H * 0.19, width: W, display: 'flex', alignItems: 'center', gap: 6 * u, opacity: k >= 1 ? (k === 1 ? t : 1) : 0.08}}>
        <span style={{fontFamily: MONO, fontSize: 22 * u, color: COLORS.textMuted, marginRight: 10 * u}}>vector</span>
        {Array.from({length: 14}, (_, i) => {
          const h = (0.3 + 0.7 * Math.abs(Math.sin(i * 1.7 + props.question.length))) * 40 * u;
          return <div key={i} style={{width: 14 * u, height: h * (k === 1 ? t : 1), background: accent, borderRadius: 3 * u, opacity: 0.85}} />;
        })}
      </div>
      <Label x={0} y={docTop - 24 * u} text="vector store" size={22 * u} color={COLORS.textDim} align="left" mono />
      {props.docs.map((d: string, i: number) => {
        const hit = hits.has(i);
        const lit = k >= 2 && hit;
        const moving = k === 3 && hit;
        const inPrompt = k >= 3 && hit;
        const slot = [...hits].indexOf(i);
        const y0 = docTop + i * docH, y1 = H * 0.42 + slot * (docH + 6 * u);
        const x = moving ? lerp(0, promptX + 12 * u, t) : inPrompt ? promptX + 12 * u : 0;
        const y = moving ? lerp(y0, y1, t) : inPrompt ? y1 : y0;
        const w = moving ? lerp(docW, promptW - 24 * u, t) : inPrompt ? promptW - 24 * u : docW;
        return (
          <React.Fragment key={i}>
            {inPrompt ? <div style={{position: 'absolute', left: 0, top: y0, width: docW, height: docH - 8 * u, borderRadius: 10 * u, border: `${2 * u}px dashed ${COLORS.border}`}} /> : null}
            <div style={{position: 'absolute', left: x, top: y, width: w, height: docH - 8 * u, borderRadius: 10 * u, background: lit ? withAlpha(COLORS.good, 0.2) : COLORS.surfaceStrong, border: `${2.5 * u}px solid ${lit ? COLORS.good : COLORS.border}`, display: 'flex', alignItems: 'center', gap: 10 * u, padding: `0 ${12 * u}px`, boxSizing: 'border-box', opacity: k >= 2 && !hit ? 0.45 : 1}}>
              <span style={{fontSize: 24 * u}}>📄</span>
              <span style={{fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: Math.min(24 * u, (w / Math.max(8, d.length)) * 1.5), color: COLORS.text, whiteSpace: 'nowrap', overflow: 'hidden'}}>{d}</span>
            </div>
            {k === 2 && !inPrompt ? <Label x={docW + 14 * u} y={y0 + docH / 2 - 4 * u} text={(scores[i] * t).toFixed(2)} size={24 * u} color={hit ? COLORS.good : COLORS.textDim} weight={WEIGHT.heavy} align="left" mono /> : null}
          </React.Fragment>
        );
      })}
      {/* the prompt the model actually gets */}
      <div style={{position: 'absolute', left: promptX, top: H * 0.33, width: promptW, height: H * 0.4, borderRadius: RADIUS.md * u, border: `${3 * u}px solid ${k >= 3 ? accent : COLORS.border}`, background: withAlpha(accent, k >= 3 ? 0.08 : 0.02), boxSizing: 'border-box', padding: `${10 * u}px ${12 * u}px`, opacity: k >= 2 ? 1 : 0.3}}>
        <div style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 20 * u, letterSpacing: 2 * u, color: accent}}>PROMPT</div>
        <div style={{fontFamily: MONO, fontSize: 18 * u, color: COLORS.textMuted, marginTop: 4 * u}}>question + context</div>
      </div>
      <NodeBox at={{x: promptX + promptW / 2, y: H * 0.82}} w={promptW} label="LLM" kind="llm" color={accent} u={u} glow={k === 4 ? 1 : 0} opacity={k >= 3 ? 1 : 0.3} />
      {k === 4 ? <Card x={0} y={H * 0.76} w={W * 0.58} color={COLORS.good} u={u} title="ANSWER" opacity={t} glow={1}>{props.answer || 'from the documents'}</Card> : null}
    </>
  );
};

// ---------------------------------------------------------------- MCP
export const Mcp: React.FC<VisualProps> = (v) => {
  const {u, W, H, accent, props} = v;
  const cur = v.i >= 0 ? v.steps[v.i] : null;
  const order = ['connect', 'list', 'call', 'result', 'answer'];
  const k = cur ? order.indexOf(cur.phase) : -1;
  const t = ease(v.p);
  const n = props.servers.length;
  const host = {x: W / 2, y: H * 0.13};
  const sx = (i: number) => (W / n) * (i + 0.5);
  const sy = H * 0.52;
  const sw = Math.min(280 * u, W / n - 20 * u);
  const target = props.servers.findIndex((s: any) => s.name === props.call.server);
  return (
    <>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        {props.servers.map((_: any, i: number) => <line key={i} x1={host.x} y1={host.y + 60 * u} x2={sx(i)} y2={sy - 70 * u} stroke={k >= 0 ? (k >= 2 && i === target ? accent : withAlpha(accent, 0.45)) : COLORS.border} strokeWidth={(k >= 2 && i === target ? 5 : 3) * u} pathLength={1} strokeDasharray={1} strokeDashoffset={k === 0 ? 1 - t : k > 0 ? 0 : 1} />)}
      </svg>
      <NodeBox at={host} w={Math.min(300 * u, W * 0.5)} label={props.host} kind="llm" color={accent} u={u} glow={k === 4 ? 1 : k === 2 ? 0.5 : 0.15} sub="MCP client" />
      {k === 0 ? <Label x={W / 2} y={H * 0.3} text="handshake" size={24 * u} color={COLORS.textMuted} mono opacity={t} /> : null}
      {props.servers.map((s: any, i: number) => (
        <div key={i} style={{position: 'absolute', left: sx(i) - sw / 2, top: sy - 70 * u, width: sw, borderRadius: RADIUS.md * u, border: `${3 * u}px solid ${k >= 3 && i === target ? COLORS.good : COLORS.textMuted}`, background: COLORS.bg1, padding: `${12 * u}px ${14 * u}px`, boxSizing: 'border-box'}}>
          <div style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 26 * u, color: COLORS.text, textAlign: 'center'}}>{s.name}</div>
          <div style={{fontFamily: MONO, fontSize: 18 * u, color: COLORS.textDim, textAlign: 'center', marginBottom: 8 * u}}>MCP server</div>
          {s.tools.map((tl: string, j: number) => {
            const chosen = k >= 2 && i === target && tl === props.call.tool;
            return <div key={tl} style={{marginTop: 6 * u, padding: `${6 * u}px ${10 * u}px`, borderRadius: 8 * u, background: chosen ? withAlpha(accent, 0.3) : COLORS.surfaceStrong, border: `${2 * u}px solid ${chosen ? accent : 'transparent'}`, fontFamily: MONO, fontWeight: WEIGHT.bold, fontSize: Math.min(22 * u, (sw / Math.max(8, tl.length)) * 1.4), color: COLORS.text, opacity: k >= 1 ? (k === 1 ? ease(Math.min(1, v.p * 2 - j * 0.3)) : 1) : 0, whiteSpace: 'nowrap', overflow: 'hidden'}}>🔧 {tl}</div>;
          })}
        </div>
      ))}
      {k === 2 ? <Packet x1={host.x} y1={host.y + 60 * u} x2={sx(target)} y2={sy - 70 * u} t={v.p} color="#38bdf8" u={u} label={`${props.call.tool}(${props.call.input ? `"${props.call.input}"` : ''})`} /> : null}
      {k === 3 ? <Packet x1={sx(target)} y1={sy - 70 * u} x2={host.x} y2={host.y + 60 * u} t={v.p} color={COLORS.good} u={u} label={props.call.result} /> : null}
      {k >= 3 ? <div style={{position: 'absolute', left: 0, width: W, top: H * 0.86, textAlign: 'center', fontFamily: MONO, fontSize: 22 * u, color: COLORS.textDim, opacity: k === 3 ? t : 1}}>{'{"jsonrpc":"2.0","method":"tools/call"}'}</div> : null}
    </>
  );
};
