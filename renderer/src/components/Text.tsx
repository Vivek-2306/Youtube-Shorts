import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, FONT, RADIUS, WEIGHT, withAlpha} from '../theme';
import {norm} from '../timing';
import {springAt} from '../motion';

const isEmphasis = (word: string, emphasis: string[]) => {
  const w = norm(word);
  return !!w && emphasis.some((e) => String(e).split(/\s+/).some((p) => norm(p) === w));
};

/**
 * Headline that reveals word by word; emphasised words get the accent color and a marker highlight.
 */
export const AnimatedTitle: React.FC<{
  text: string;
  size: number;
  accent: string;
  emphasis?: string[];
  delay?: number;
  align?: 'left' | 'center';
  weight?: number;
  lineHeight?: number;
  color?: string;
}> = ({text, size, accent, emphasis = [], delay = 0, align = 'left', weight = WEIGHT.heavy, lineHeight = 1.12, color = COLORS.text}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const stagger = Math.max(1, Math.round(fps / 15));
  return (
    <div
      style={{
        fontFamily: FONT,
        fontWeight: weight,
        fontSize: size,
        lineHeight,
        letterSpacing: -0.02 * size,
        color,
        textAlign: align,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: align === 'center' ? 'center' : 'flex-start',
        columnGap: size * 0.26,
      }}
    >
      {words.map((w, i) => {
        const s = springAt(frame, fps, delay + i * stagger, 'snappy');
        const em = isEmphasis(w, emphasis);
        const mark = springAt(frame, fps, delay + words.length * stagger + 4, 'soft');
        return (
          <span
            key={i}
            style={{
              position: 'relative',
              display: 'inline-block',
              isolation: 'isolate',
              opacity: s,
              transform: `translateY(${(1 - s) * size * 0.45}px)`,
              color: em ? accent : undefined,
            }}
          >
            {em ? (
              <span
                style={{
                  position: 'absolute',
                  left: -size * 0.06,
                  right: -size * 0.06,
                  bottom: size * 0.06,
                  height: size * 0.3,
                  background: withAlpha(accent, 0.22),
                  borderRadius: size * 0.08,
                  transform: `scaleX(${mark})`,
                  transformOrigin: 'left center',
                  zIndex: -1,
                }}
              />
            ) : null}
            {w}
          </span>
        );
      })}
    </div>
  );
};

/**
 * Hook headline synced to the voice. All words are on screen within the first second (readable with the sound off);
 * each one bounces as it is spoken and emphasised words slam in the accent colour. `hits[i]` = frame word i is spoken.
 */
export const KineticTitle: React.FC<{text: string; size: number; accent: string; emphasis?: string[]; hits: number[]; align?: 'left' | 'center'}> = ({
  text,
  size,
  accent,
  emphasis = [],
  hits,
  align = 'left',
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words = String(text || '').split(/\s+/).filter(Boolean);
  return (
    <div style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: size, lineHeight: 1.1, letterSpacing: -0.02 * size, color: COLORS.text, display: 'flex', flexWrap: 'wrap', justifyContent: align === 'center' ? 'center' : 'flex-start', columnGap: size * 0.26}}>
      {words.map((w, i) => {
        const em = isEmphasis(w, emphasis);
        const inn = springAt(frame, fps, Math.round(i * 0.8) - 16, 'snappy'); // the headline is readable on frame 0
        const since = frame - hits[i];
        const spoken = since >= 0;
        const hit = spoken ? springAt(frame, fps, hits[i], 'bouncy') : 0;
        const kick = spoken ? Math.exp(-since / (fps * 0.12)) : 0;
        return (
          <span
            key={i}
            style={{
              position: 'relative',
              display: 'inline-block',
              isolation: 'isolate',
              opacity: inn,
              transform: `translateY(${(1 - inn) * size * 0.5 - kick * size * 0.08}px) scale(${1 + kick * (em ? 0.32 : 0.07)}) rotate(${em ? -kick * 4 : 0}deg)`,
              transformOrigin: 'left center', // grow away from the previous word
              color: em && spoken ? accent : undefined,
              textShadow: em && spoken ? `0 0 ${size * (0.25 + kick * 0.5)}px ${withAlpha(accent, 0.35 + 0.4 * kick)}` : undefined,
              zIndex: em ? 1 : undefined,
            }}
          >
            {em ? (
              <span style={{position: 'absolute', left: -size * 0.06, right: -size * 0.06, bottom: size * 0.04, height: size * 0.28, background: withAlpha(accent, 0.28), borderRadius: size * 0.08, transform: `scaleX(${hit})`, transformOrigin: 'left center', zIndex: -1}} />
            ) : null}
            {w}
          </span>
        );
      })}
    </div>
  );
};

/** Paragraph text with emphasised words tinted (no per-word motion). */
export const HighlightText: React.FC<{
  text: string;
  size: number;
  accent: string;
  emphasis?: string[];
  color?: string;
  weight?: number;
  align?: 'left' | 'center';
}> = ({text, size, accent, emphasis = [], color = COLORS.textMuted, weight = WEIGHT.semibold, align = 'left'}) => (
  <div style={{fontFamily: FONT, fontSize: size, fontWeight: weight, color, lineHeight: 1.32, textAlign: align}}>
    {String(text || '')
      .split(/(\s+)/)
      .map((w, i) =>
        isEmphasis(w, emphasis) ? (
          <span key={i} style={{color: accent, fontWeight: WEIGHT.bold}}>
            {w}
          </span>
        ) : (
          <React.Fragment key={i}>{w}</React.Fragment>
        ),
      )}
  </div>
);

/** Small uppercase label pill, e.g. the topic category. */
export const Kicker: React.FC<{text: string; accent: string; u: number; delay?: number}> = ({text, accent, u, delay = 0}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = springAt(frame, fps, delay, 'snappy');
  const w = interpolate(s, [0, 1], [0.6, 1]);
  return (
    <div
      style={{
        alignSelf: 'flex-start',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 12 * u,
        padding: `${10 * u}px ${22 * u}px`,
        borderRadius: RADIUS.pill,
        background: withAlpha(accent, 0.14),
        border: `${2 * u}px solid ${withAlpha(accent, 0.45)}`,
        color: accent,
        fontFamily: FONT,
        fontWeight: WEIGHT.heavy,
        fontSize: 28 * u,
        letterSpacing: 3 * u,
        textTransform: 'uppercase',
        opacity: s,
        transform: `scale(${w})`,
        transformOrigin: 'left center',
      }}
    >
      <span style={{width: 12 * u, height: 12 * u, borderRadius: 99, background: accent}} />
      {text}
    </div>
  );
};

/** Card with an accent edge, used for callouts and list items. */
export const Card: React.FC<{
  accent: string;
  u: number;
  active?: boolean;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({accent, u, active = false, style, children}) => (
  <div
    style={{
      position: 'relative',
      background: active ? withAlpha(accent, 0.1) : COLORS.surface,
      border: `${2 * u}px solid ${active ? withAlpha(accent, 0.6) : COLORS.border}`,
      borderRadius: RADIUS.md * u,
      boxShadow: active ? `0 ${12 * u}px ${48 * u}px ${withAlpha(accent, 0.18)}` : `0 ${10 * u}px ${30 * u}px rgba(0,0,0,0.25)`,
      ...style,
    }}
  >
    {children}
  </div>
);
