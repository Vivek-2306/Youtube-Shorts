import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, withAlpha} from '../theme';
import {useLayout} from '../layout';

// Slow, continuous background shared by all scenes, so cuts feel like one piece.
// Two dot layers at different depths: at every scene change the "camera" glides sideways and the near
// layer moves further than the far one (parallax), so a cut feels like moving through one space.
export const Background: React.FC<{accent: string; sceneStarts?: number[]}> = ({accent, sceneStarts = []}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u} = useLayout();
  const t = frame / fps;
  // two glow blobs drifting on slow sine paths
  const ax = 25 + Math.sin(t * 0.25) * 12;
  const ay = 18 + Math.cos(t * 0.21) * 8;
  const bx = 80 + Math.cos(t * 0.17) * 10;
  const by = 78 + Math.sin(t * 0.23) * 9;
  const grid = 54 * u;
  const drift = (t * 6 * u) % grid;
  const glide = 0.7 * fps;
  const cam = sceneStarts.slice(1).reduce((acc, st, k) => acc + (k % 2 ? -1 : 1) * interpolate(frame, [st - glide / 2, st + glide / 2], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic)}), 0);
  const far = 96 * u;
  const mask = 'radial-gradient(ellipse at 50% 40%, black 30%, transparent 80%)';
  return (
    <AbsoluteFill style={{background: `linear-gradient(170deg, ${COLORS.bg1} 0%, ${COLORS.bg0} 100%)`}}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${ax}% ${ay}%, ${withAlpha(accent, 0.28)} 0%, transparent 46%), radial-gradient(circle at ${bx}% ${by}%, ${withAlpha(accent, 0.14)} 0%, transparent 42%)`,
        }}
      />
      {/* dot grid, slowly drifting */}
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(${withAlpha('#ffffff', 0.07)} ${1.6 * u}px, transparent ${1.8 * u}px)`,
          backgroundSize: `${grid}px ${grid}px`,
          backgroundPosition: `${cam * 70 * u}px ${drift}px`,
          maskImage: mask,
          WebkitMaskImage: mask,
        }}
      />
      {/* far layer: bigger, fainter, slower */}
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(${withAlpha(accent, 0.1)} ${2.4 * u}px, transparent ${2.8 * u}px)`,
          backgroundSize: `${far}px ${far}px`,
          backgroundPosition: `${cam * 24 * u + far / 2}px ${(t * 2.5 * u) % far}px`,
          maskImage: mask,
          WebkitMaskImage: mask,
        }}
      />
      {/* vignette */}
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,0,0,0.55) 100%)'}} />
    </AbsoluteFill>
  );
};
