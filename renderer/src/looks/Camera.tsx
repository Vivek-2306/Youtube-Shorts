// Camera for "pan" looks: every scene is a tile on one big canvas and the camera travels from tile to tile
// at each cut (with a small zoom-out on the way), instead of cutting. Only the visuals move:
// narration, captions and the header stay in screen space.
import React from 'react';
import {AbsoluteFill, Easing, Freeze, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import type {Look} from './types';

export type Cam = {x: number; y: number; z: number};

const GAP = 1.15; // tile spacing, in screen widths
export const tileAt = (i: number, W: number, H: number) => ({x: i * W * GAP, y: i === 0 ? 0 : (i % 2 ? 1 : -1) * H * 0.07});
export const panLength = (fps: number) => Math.round(fps * 0.9);

/** Where the camera is at `frame` (top-left of the screen in world space) and its zoom. */
export const cameraAt = (frame: number, starts: number[], W: number, H: number, fps: number): Cam => {
  const T = panLength(fps);
  let i = 0;
  while (i + 1 < starts.length && frame >= starts[i + 1] - T / 2) i++;
  const to = tileAt(i, W, H);
  if (i === 0) return {...to, z: 1};
  const t = interpolate(frame, [starts[i] - T / 2, starts[i] + T / 2], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic)});
  const from = tileAt(i - 1, W, H);
  return {x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: 1 - 0.18 * Math.sin(Math.PI * t)};
};

/** How far the pan into scene i has got (0..1), for connectors. */
const panK = (frame: number, start: number, T: number) => interpolate(frame, [start - T, start + T / 2], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

export const CameraWorld: React.FC<{
  starts: number[];
  lengths: number[];
  accent: string;
  u: number;
  look: Look;
  render: (i: number) => React.ReactNode; // the visuals of scene i (scene-relative frames)
}> = ({starts, lengths, accent, u, look, render}) => {
  const frame = useCurrentFrame();
  const {fps, width: W, height: H} = useVideoConfig();
  const T = panLength(fps);
  const cam = cameraAt(frame, starts, W, H, fps);
  const Connector = look.Connector;
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `translate(${W / 2}px, ${H / 2}px) scale(${cam.z}) translate(${-cam.x - W / 2}px, ${-cam.y - H / 2}px)`}}>
        {Connector ? (
          <svg width={1} height={1} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
            {starts.slice(1).map((st, k) => {
              const a = tileAt(k, W, H), b = tileAt(k + 1, W, H);
              const kk = panK(frame, st, T);
              return kk > 0 ? <Connector key={k} from={{x: a.x + W * 0.92, y: a.y + H * 0.42}} to={{x: b.x + W * 0.08, y: b.y + H * 0.42}} k={kk} accent={accent} u={u} /> : null;
            })}
          </svg>
        ) : null}
        {starts.map((st, i) => {
          const dur = lengths[i];
          const before = frame < st, after = frame >= st + dur;
          if (frame < st - T || frame > st + dur + T) return null; // off camera
          const p = tileAt(i, W, H);
          return (
            <div key={i} style={{position: 'absolute', left: p.x, top: p.y, width: W, height: H}}>
              {before || after ? (
                <Freeze frame={before ? 0 : dur - 1}>{render(i)}</Freeze>
              ) : (
                <Sequence from={st} durationInFrames={dur} name={`tile ${i + 1}`}>{render(i)}</Sequence>
              )}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
