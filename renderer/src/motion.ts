// Frame-based (deterministic) animation helpers.
import {Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {SPRING} from './theme';

export type SpringPreset = keyof typeof SPRING;

// Convert a duration authored at 30fps to the current fps.
export const useF = () => {
  const {fps} = useVideoConfig();
  return (frames30: number) => Math.round((frames30 * fps) / 30);
};

// 0 -> 1 spring that starts `delay` frames into the current Sequence.
export const useSpringIn = (delay = 0, preset: SpringPreset = 'snappy') => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return spring({frame: frame - delay, fps, config: SPRING[preset]});
};

export const springAt = (frame: number, fps: number, delay: number, preset: SpringPreset = 'snappy') =>
  spring({frame: frame - delay, fps, config: SPRING[preset]});

// Eased 0 -> 1 progress between two frames.
export const progress = (frame: number, from: number, to: number, ease = Easing.out(Easing.cubic)) =>
  interpolate(frame, [from, Math.max(from + 1, to)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: ease,
  });

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

// Small deterministic pseudo-random (no Math.random in renders).
export const hash01 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
