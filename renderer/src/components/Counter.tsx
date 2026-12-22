import React from 'react';
import {Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONT, WEIGHT} from '../theme';

// "3x" -> {prefix:'', num:3, suffix:'x'}; "$1,200" -> {prefix:'$', num:1200, ...}; non-numeric -> null
export const parseStat = (value: string) => {
  const m = String(value || '').trim().match(/^([^\d-]*?)(-?\d[\d,]*(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  const raw = m[2];
  return {
    prefix: m[1],
    num: Number(raw.replace(/,/g, '')),
    suffix: m[3],
    decimals: (raw.split('.')[1] || '').length,
    commas: raw.includes(','),
  };
};

const fmt = (n: number, decimals: number, commas: boolean) => {
  const s = n.toFixed(decimals);
  if (!commas) return s;
  const [a, b] = s.split('.');
  return a.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (b ? '.' + b : '');
};

/** Big number that counts up from 0 starting at `from` (frame). */
export const AnimatedCounter: React.FC<{value: string; size: number; accent: string; from: number}> = ({value, size, accent, from}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = parseStat(value);
  const t = interpolate(frame, [from, from + fps * 1.3], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.exp),
  });
  const text = p ? `${p.prefix}${fmt(p.num * t, p.decimals, p.commas)}${p.suffix}` : value;
  const pop = interpolate(frame, [from + fps * 1.25, from + fps * 1.4, from + fps * 1.6], [1, 1.06, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <div
      style={{
        fontFamily: FONT,
        fontWeight: WEIGHT.black,
        fontSize: size,
        lineHeight: 1,
        letterSpacing: -0.04 * size,
        fontVariantNumeric: 'tabular-nums',
        background: `linear-gradient(180deg, #ffffff 0%, ${accent} 120%)`,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        transform: `scale(${pop})`,
        opacity: p ? 1 : interpolate(frame, [from, from + 8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
        filter: `drop-shadow(0 ${size * 0.06}px ${size * 0.2}px ${accent}55)`,
        whiteSpace: 'nowrap',
      }}
    >
      {text}
    </div>
  );
};
