import React, {useMemo} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {FONT, TYPE, WEIGHT, withAlpha} from '../theme';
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

/** Phrase-grouped captions; the spoken word pops in the accent color. */
export const Captions: React.FC<{
  words: Word[];
  narration: string;
  emphasis?: string[];
  accent: string;
  offsetFrames: number;
  box: Box;
  u: number;
}> = ({words, narration, emphasis = [], accent, offsetFrames, box, u}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const size = TYPE.caption * u;
  const maxChars = Math.max(10, Math.floor(box.width / (size * 0.58)));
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
          fontFamily: FONT,
          fontWeight: WEIGHT.black,
          fontSize: size,
          lineHeight: 1.1,
          letterSpacing: -0.01 * size,
          padding: `${14 * u}px ${28 * u}px`,
          borderRadius: 24 * u,
          background: 'rgba(5,8,18,0.55)',
          opacity: enter,
          transform: `translateY(${(1 - enter) * 24 * u}px) scale(${0.94 + 0.06 * enter})`,
        }}
      >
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
                background: current ? accent : 'transparent',
                color: current ? '#0b1020' : w.em ? accent : spoken ? '#ffffff' : withAlpha('#ffffff', 0.55),
                transform: current ? `scale(${0.88 + (w.em ? 0.2 : 0.17) * pop}) rotate(${w.em ? -2 * pop : 0}deg)` : undefined,
                position: 'relative',
                zIndex: current ? 1 : undefined,
                textShadow: current ? undefined : `0 ${4 * u}px ${18 * u}px rgba(0,0,0,0.85)`,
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
