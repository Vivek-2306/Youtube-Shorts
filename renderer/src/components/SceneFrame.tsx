import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {MOTION, withAlpha} from '../theme';
import {springAt} from '../motion';

export type EnterStyle = 'rise' | 'zoom' | 'slide';

/**
 * Wraps one scene's content: entrance, a slow camera push while it is on screen, and an exit
 * in the last few frames so scenes hand over smoothly instead of hard-cutting.
 */
export const SceneFrame: React.FC<{
  duration: number;
  enter: EnterStyle;
  u: number;
  push?: number; // camera push-in amount over the scene (e.g. 0.04)
  isLast?: boolean;
  instant?: boolean; // fully visible from frame 0 (the hook: viewers decide on the very first frame)
  children: React.ReactNode;
}> = ({duration, enter, u, push = 0.025, isLast = false, instant = false, children}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const f = (n: number) => Math.round((n * fps) / 30);
  const s = springAt(frame, fps, 0, 'soft');
  const exitLen = f(MOTION.exit);
  const out = isLast
    ? 0
    : interpolate(frame, [duration - exitLen, duration], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.in(Easing.cubic),
      });
  const camera = 1 + push * interpolate(frame, [0, duration], [0, 1], {extrapolateRight: 'clamp'});

  // motion blur follows the actual speed of the move, so it is gone as soon as things settle
  const speed = Math.abs(s - springAt(frame - 1, fps, 0, 'soft'));
  let tx = 0;
  let ty = 0;
  let sc = 1;
  let blur = 0;
  if (enter === 'rise') ty = (1 - s) * 110 * u;
  if (enter === 'slide') tx = (1 - s) * 260 * u;
  if (enter === 'zoom') {
    sc = instant ? 1.05 - 0.05 * s : 1.16 - 0.16 * s;
  }
  if (!instant) blur = Math.min(14, speed * 90) * u;
  tx += -out * 160 * u; // leave sideways, the way the background glides
  sc *= 1 - out * 0.05;
  blur += out * 12 * u;

  return (
    <AbsoluteFill
      style={{
        opacity: (instant ? 1 : Math.min(1, 0.35 + s * 3)) * (1 - out * out * 0.85),
        transform: `translate(${tx}px, ${ty}px) scale(${sc * camera})`,
        filter: blur > 0.3 ? `blur(${blur}px)` : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/** Accent light-sweep that crosses the frame at a scene boundary (placed in a Sequence). */
export const SceneWipe: React.FC<{accent: string; length: number}> = ({accent, length}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, length], [-0.4, 1.4], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const o = interpolate(frame, [0, length * 0.3, length * 0.7, length], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill style={{pointerEvents: 'none', overflow: 'hidden', opacity: o}}>
      <AbsoluteFill
        style={{
          background: `linear-gradient(105deg, transparent ${p * 100 - 18}%, ${withAlpha(accent, 0.16)} ${p * 100 - 6}%, ${withAlpha(
            '#ffffff',
            0.12,
          )} ${p * 100}%, ${withAlpha(accent, 0.16)} ${p * 100 + 6}%, transparent ${p * 100 + 18}%)`,
        }}
      />
    </AbsoluteFill>
  );
};
