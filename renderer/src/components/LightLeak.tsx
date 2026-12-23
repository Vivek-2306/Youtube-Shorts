// A film-style light leak over a cut: two soft coloured glows that drift across the frame and fade out.
// Plain CSS (no WebGL), so it renders the same on a CPU-only server. Use a few per video, on cuts that matter.
import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';

const PALETTES = [
  ['255,170,80', '255,90,120'], // warm: amber + rose
  ['120,200,255', '170,120,255'], // cool: sky + violet
  ['255,220,120', '255,140,60'], // gold
  ['110,255,210', '90,160,255'], // mint + blue
];

/** seed picks the colours and the direction, so two leaks in one video (and two videos) differ. */
export const LightLeak: React.FC<{length: number; seed: number; strength?: number}> = ({length, seed, strength = 0.55}) => {
  const f = useCurrentFrame();
  const [a, b] = PALETTES[Math.abs(seed) % PALETTES.length];
  const dir = seed % 2 ? 1 : -1;
  const t = f / Math.max(1, length);
  // rises fast, lingers, fades: peaks about a third of the way in, right on the cut
  const k = interpolate(t, [0, 0.35, 1], [0, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) * strength;
  if (k <= 0.001) return null;
  const x = 50 + dir * interpolate(t, [0, 1], [-38, 38]);
  const y = interpolate(t, [0, 1], [30, 62]);
  return (
    <AbsoluteFill style={{pointerEvents: 'none', mixBlendMode: 'screen', opacity: k}}>
      <AbsoluteFill style={{background: `radial-gradient(60% 45% at ${x}% ${y}%, rgba(${a},.95) 0%, rgba(${a},.35) 40%, rgba(${a},0) 72%)`}} />
      <AbsoluteFill style={{background: `radial-gradient(48% 38% at ${100 - x}% ${y + 14}%, rgba(${b},.8) 0%, rgba(${b},.25) 45%, rgba(${b},0) 75%)`}} />
      <AbsoluteFill style={{background: `linear-gradient(${dir > 0 ? 115 : 245}deg, rgba(${a},0) 30%, rgba(255,255,255,.35) 50%, rgba(${b},0) 70%)`, opacity: 0.6}} />
    </AbsoluteFill>
  );
};

/** A stable number from text, so the same script always gets the same leaks (renders are repeatable). */
export const seedOf = (text: string) => {
  let h = 7;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
};
