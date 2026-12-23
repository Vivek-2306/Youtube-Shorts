import React, {useMemo} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {FONT, MONO, TYPE, WEIGHT, withAlpha} from '../theme';
import {HAND} from '../story/kit';
import type {CaptionVariant} from '../looks/types';
import type {Word} from '../types';
import {norm} from '../timing';
import {springAt} from '../motion';
import type {Box} from '../layout';

type CapWord = Word & {display: string; brk: boolean; em: boolean};

// Restore case/punctuation from the narration text and decide phrase breaks.
const prepare = (words: Word[], narration: string, emphasis: string[]): CapWord[] => {
  const toks = String(narration || '').split(/\s+/).filter(Boolean);
  const em = new Set(emphasis.flatMap((e) => String(e).split(/\s+/)).map(norm).filter(Boolean));
  let p = 0;
  return words.map((w) => {
    const nw = norm(w.text);
    let tok = w.text;
    for (let k = p; k < Math.min(toks.length, p + 4); k++) {
      if (norm(toks[k]).startsWith(nw) || nw.startsWith(norm(toks[k]))) {
        tok = toks[k];
        p = k + 1;
        // the voice sometimes joins tokens ("In 1968", "750 pounds"): show all of them, not just the first
        while (p < toks.length && norm(toks[p]) && nw.length > norm(tok).length && nw.startsWith(norm(tok) + norm(toks[p]))) tok += ` ${toks[p++]}`;
        break;
      }
    }
    return {
      ...w,
      display: tok.replace(/[",;:()[\]]/g, '').replace(/\.$/, ''),
      brk: /[.,!?;:]$/.test(tok),
      em: em.has(nw),
    };
  });
};

const group = (ws: CapWord[], maxWords: number, maxChars: number) => {
  const groups: CapWord[][] = [];
  let cur: CapWord[] = [];
  let chars = 0;
  ws.forEach((w, i) => {
    const gap = i > 0 ? w.start - ws[i - 1].end : 0;
    if (cur.length && (cur.length >= maxWords || chars + w.display.length > maxChars || gap > 0.35)) {
      groups.push(cur);
      cur = [];
      chars = 0;
    }
    cur.push(w);
    chars += w.display.length + 1;
    if (w.brk) {
      groups.push(cur);
      cur = [];
      chars = 0;
    }
  });
  if (cur.length) groups.push(cur);
  return groups;
};

// Caption styles, one per look. pill = the classic dark pill with a moving accent box on the spoken word.
type Style = {font: string; weight: number; scale: number; charW: number; radius: number; box: string; stripe?: boolean; prompt?: string; pop: number;
  fill?: (a: string) => string; currentText: (a: string) => string; emText: (a: string) => string; text: string; dim: string; shadow: (u: number) => string; stroke?: number; underline?: boolean};
const dark = (u: number) => `0 ${4 * u}px ${18 * u}px rgba(0,0,0,0.85)`;
const STYLES: Record<CaptionVariant, Style> = {
  pill: {font: FONT, weight: WEIGHT.black, scale: 1, charW: 0.58, radius: 24, box: 'rgba(5,8,18,0.55)', pop: 1, fill: (a) => a, currentText: () => '#0b1020', emText: (a) => a, text: '#ffffff', dim: withAlpha('#ffffff', 0.55), shadow: dark},
  mono: {font: MONO, weight: WEIGHT.bold, scale: 0.86, charW: 0.62, radius: 10, box: 'rgba(8,10,18,0.86)', prompt: '›', pop: 0.4, currentText: (a) => a, emText: (a) => a, text: '#e6edf3', dim: withAlpha('#e6edf3', 0.45), shadow: () => 'none', underline: true},
  marker: {font: HAND, weight: 400, scale: 1.2, charW: 0.5, radius: 0, box: 'transparent', pop: 0.7, fill: () => 'rgba(255,209,102,0.92)', currentText: () => '#10233d', emText: () => '#ffd166', text: '#f4f8ff', dim: withAlpha('#f4f8ff', 0.6), shadow: dark},
  lower: {font: FONT, weight: WEIGHT.black, scale: 0.9, charW: 0.58, radius: 4, box: '#f8fafc', stripe: true, pop: 0.5, currentText: (a) => a, emText: (a) => a, text: '#0b1220', dim: withAlpha('#0b1220', 0.45), shadow: () => 'none'},
  bold: {font: FONT, weight: WEIGHT.black, scale: 1.08, charW: 0.6, radius: 0, box: 'transparent', pop: 1.2, currentText: (a) => a, emText: (a) => a, text: '#ffffff', dim: withAlpha('#ffffff', 0.7), shadow: (u) => `0 ${6 * u}px ${24 * u}px rgba(0,0,0,0.9)`, stroke: 3},
};

/** Phrase-grouped captions; the spoken word pops in the accent color. */
export const Captions: React.FC<{
  words: Word[];
  narration: string;
  emphasis?: string[];
  accent: string;
  offsetFrames: number;
  box: Box;
  u: number;
  variant?: CaptionVariant; // the look's caption style (pill = the classic one)
}> = ({words, narration, emphasis = [], accent, offsetFrames, box, u, variant = 'pill'}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const V = STYLES[variant] || STYLES.pill;
  const size = TYPE.caption * u * V.scale;
  const maxChars = Math.max(10, Math.floor(box.width / (size * V.charW)));
  const groups = useMemo(() => group(prepare(words, narration, emphasis), 4, maxChars), [words, narration, emphasis, maxChars]);
  if (!groups.length) return null;
  const t = (frame - offsetFrames) / fps;
  if (t < groups[0][0].start - 0.1) return null;
  let gi = groups.findIndex((g) => t < g[g.length - 1].end + 0.08);
  if (gi === -1) gi = groups.length - 1;
  const g = groups[gi];
  const gStart = offsetFrames + Math.round(g[0].start * fps);
  const enter = springAt(frame, fps, gStart - 2, 'snappy');
  return (
    <div
      style={{
        position: 'absolute',
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'baseline',
          columnGap: size * 0.13,
          rowGap: size * 0.1,
          fontFamily: V.font,
          fontWeight: V.weight,
          fontSize: size,
          lineHeight: 1.1,
          letterSpacing: -0.01 * size,
          padding: `${14 * u}px ${28 * u}px`,
          borderRadius: V.radius * u,
          background: V.box,
          borderLeft: V.stripe ? `${14 * u}px solid ${accent}` : undefined,
          boxShadow: V.stripe ? `0 ${10 * u}px ${30 * u}px rgba(0,0,0,.35)` : undefined,
          opacity: enter,
          transform: variant === 'lower' ? `translateX(${(1 - enter) * -40 * u}px)` : `translateY(${(1 - enter) * 24 * u}px) scale(${0.94 + 0.06 * enter})`,
        }}
      >
        {V.prompt ? <span style={{color: accent, marginRight: size * 0.1}}>{V.prompt}</span> : null}
        {g.map((w, i) => {
          const spoken = t >= w.start - 0.02;
          const current = spoken && t < w.end + 0.05 && !(g[i + 1] && t >= g[i + 1].start - 0.02); // one box at a time
          const pop = springAt(frame, fps, offsetFrames + Math.round(w.start * fps) - 1, 'bouncy');
          return (
            <span
              key={i}
              style={{
                display: 'inline-block',
                // same padding on every word, so the moving box never shifts the line
                padding: `${size * 0.02}px ${size * 0.13}px`,
                borderRadius: size * 0.18,
                background: current && V.fill ? V.fill(accent) : 'transparent',
                color: current ? V.currentText(accent) : w.em ? V.emText(accent) : spoken ? V.text : V.dim,
                transform: current ? `scale(${0.88 + (w.em ? 0.2 : 0.17) * pop * V.pop}) rotate(${(w.em ? -2 : variant === 'marker' ? -1.5 : 0) * pop}deg)` : undefined,
                position: 'relative',
                zIndex: current ? 1 : undefined,
                textShadow: current && V.fill ? undefined : V.shadow(u),
                WebkitTextStroke: V.stroke ? `${V.stroke * u}px #05070d` : undefined,
                paintOrder: V.stroke ? 'stroke fill' : undefined,
                borderBottom: current && V.underline ? `${5 * u}px solid ${accent}` : undefined,
              }}
            >
              {w.display}
            </span>
          );
        })}
      </div>
    </div>
  );
};
