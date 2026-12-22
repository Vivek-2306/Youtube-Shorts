import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, MONO, FONT, RADIUS, WEIGHT, withAlpha} from '../theme';
import {highlightLine} from './highlight';
import {springAt} from '../motion';

const LANG_FILE: Record<string, string> = {
  python: 'main.py', py: 'main.py', javascript: 'index.js', js: 'index.js', typescript: 'index.ts', ts: 'index.ts',
  go: 'main.go', rust: 'main.rs', java: 'Main.java', sql: 'query.sql', bash: 'run.sh', sh: 'run.sh', c: 'main.c', cpp: 'main.cpp',
};

const Window: React.FC<{accent: string; u: number; title: string; children: React.ReactNode; enter: number}> = ({
  accent, u, title, children, enter,
}) => (
  <div
    style={{
      background: COLORS.codeBg,
      border: `${2 * u}px solid ${withAlpha(accent, 0.35)}`,
      borderRadius: RADIUS.lg * u,
      boxShadow: `0 ${24 * u}px ${80 * u}px rgba(0,0,0,0.5), 0 0 ${90 * u}px ${withAlpha(accent, 0.14)}`,
      overflow: 'hidden',
      opacity: enter,
      transform: `translateY(${(1 - enter) * 50 * u}px) scale(${0.96 + 0.04 * enter})`,
    }}
  >
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12 * u,
        padding: `${20 * u}px ${28 * u}px`,
        background: 'rgba(255,255,255,0.04)',
        borderBottom: `${1.5 * u}px solid ${COLORS.border}`,
      }}
    >
      {['#ff5f56', '#ffbd2e', '#27c93f'].map((c) => (
        <div key={c} style={{width: 18 * u, height: 18 * u, borderRadius: 99, background: c}} />
      ))}
      <div style={{marginLeft: 16 * u, fontFamily: FONT, fontWeight: WEIGHT.semibold, fontSize: 26 * u, color: COLORS.textDim}}>{title}</div>
    </div>
    {children}
  </div>
);

/** Syntax-highlighted code that types itself in, then spotlights `focus` (1-based). */
export const CodeBlock: React.FC<{
  code: string;
  lang?: string;
  focus?: number;
  accent: string;
  u: number;
  width: number;
  maxHeight: number;
  typeFrom: number;
  typeTo: number;
}> = ({code, lang, focus, accent, u, width, maxHeight, typeFrom, typeTo}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const lines = String(code || '').replace(/\t/g, '  ').split('\n').slice(0, 12);
  const longest = Math.max(...lines.map((l) => l.length), 10);
  const padX = 32 * u;
  // fit font to width (mono glyph ~0.6em) and to height
  const byWidth = (width - padX * 2 - 70 * u) / (longest * 0.6);
  const byHeight = (maxHeight - 120 * u) / (lines.length * 1.55);
  const size = Math.max(20 * u, Math.min(48 * u, byWidth, byHeight));
  const total = lines.reduce((n, l) => n + l.length + 1, 0);
  const typed = Math.floor(interpolate(frame, [typeFrom, typeTo], [0, total], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  const enter = springAt(frame, fps, 0, 'soft');
  const focusOn = focus && focus >= 1 && focus <= lines.length ? springAt(frame, fps, typeTo + 4, 'soft') : 0;
  const cursorOn = Math.floor(frame / (fps / 2)) % 2 === 0;

  let budget = typed;
  return (
    <Window accent={accent} u={u} title={LANG_FILE[String(lang || '').toLowerCase()] || 'snippet'} enter={enter}>
      <div style={{padding: `${24 * u}px ${padX}px ${30 * u}px`, fontFamily: MONO, fontSize: size, lineHeight: 1.55}}>
        {lines.map((line, i) => {
          const show = Math.max(0, Math.min(line.length, budget));
          const isTyping = budget >= 0 && budget <= line.length;
          budget -= line.length + 1;
          const tokens = highlightLine(line);
          let left = show;
          const isFocus = focus === i + 1;
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                position: 'relative',
                whiteSpace: 'pre',
                opacity: focusOn && !isFocus ? 1 - 0.55 * focusOn : 1,
              }}
            >
              {isFocus ? (
                <div
                  style={{
                    position: 'absolute',
                    left: -padX,
                    right: -padX,
                    top: 0,
                    bottom: 0,
                    background: withAlpha(accent, 0.16),
                    borderLeft: `${6 * u}px solid ${accent}`,
                    transform: `scaleX(${focusOn})`,
                    transformOrigin: 'left',
                  }}
                />
              ) : null}
              <span style={{width: 56 * u, flexShrink: 0, color: '#4b5563', textAlign: 'right', paddingRight: 22 * u, position: 'relative'}}>
                {i + 1}
              </span>
              <span style={{position: 'relative'}}>
                {tokens.map((t, k) => {
                  const part = t.text.slice(0, Math.max(0, left));
                  left -= t.text.length;
                  return part ? (
                    <span key={k} style={{color: t.color}}>
                      {part}
                    </span>
                  ) : null;
                })}
                {isTyping && typed < total ? (
                  <span style={{background: cursorOn ? accent : 'transparent', marginLeft: 2 * u}}>{' '}</span>
                ) : null}
                {line.length === 0 ? ' ' : null}
              </span>
            </div>
          );
        })}
      </div>
    </Window>
  );
};

/** Terminal: types the command, then prints output lines one by one. */
export const Terminal: React.FC<{
  command: string;
  output?: string;
  accent: string;
  u: number;
  width: number;
  typeFrom: number;
  typeTo: number;
  outputTo: number;
}> = ({command, output = '', accent, u, width, typeFrom, typeTo, outputTo}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = springAt(frame, fps, 0, 'soft');
  const outLines = String(output || '').split('\n').slice(0, 8);
  const longest = Math.max(command.length + 2, ...outLines.map((l) => l.length), 12);
  const size = Math.max(22 * u, Math.min(46 * u, (width - 90 * u) / (longest * 0.6)));
  const typed = Math.floor(interpolate(frame, [typeFrom, typeTo], [0, command.length], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  const shown = Math.floor(
    interpolate(frame, [typeTo + 6, Math.max(typeTo + 7, outputTo)], [0, outLines.length], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
  );
  const cursorOn = Math.floor(frame / (fps / 2)) % 2 === 0;
  return (
    <Window accent={accent} u={u} title="terminal" enter={enter}>
      <div style={{padding: `${28 * u}px ${32 * u}px ${34 * u}px`, fontFamily: MONO, fontSize: size, lineHeight: 1.6, color: COLORS.text}}>
        <div style={{whiteSpace: 'pre-wrap', wordBreak: 'break-all'}}>
          <span style={{color: accent, fontWeight: WEIGHT.bold}}>$ </span>
          {command.slice(0, typed)}
          {typed < command.length || shown === 0 ? (
            <span style={{background: cursorOn ? COLORS.text : 'transparent'}}>{' '}</span>
          ) : null}
        </div>
        {outLines.slice(0, shown).map((l, i) => (
          <div key={i} style={{whiteSpace: 'pre-wrap', color: /error|fail/i.test(l) ? COLORS.bad : /ok|success|done|✓/i.test(l) ? COLORS.good : COLORS.textMuted}}>
            {l || ' '}
          </div>
        ))}
      </div>
    </Window>
  );
};
