import React from 'react';
import {useVideoConfig} from 'remotion';
import type {Brand, Scene, Sfx} from '../types';
import type {Box, Layout} from '../layout';
import {estimateLines, fitFont} from '../layout';
import {AnimatedTitle} from '../components/Text';
import {TYPE} from '../theme';
import {cueTimes, speechEnd} from '../timing';

export type SceneProps = {
  scene: Scene;
  accent: string;
  layout: Layout;
  brand: Brand;
  category?: string;
  index: number;
  sfx?: Sfx; // sound effect URLs (animated scenes play them on their steps)
};

/** Content box as an absolutely positioned flex column. */
export const ContentBox: React.FC<{box: Box; children: React.ReactNode; justify?: React.CSSProperties['justifyContent']; gap?: number}> = ({
  box,
  children,
  justify = 'flex-start',
  gap = 0,
}) => (
  <div
    style={{
      position: 'absolute',
      left: box.left,
      top: box.top,
      width: box.width,
      height: box.height,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: justify,
      gap,
    }}
  >
    {children}
  </div>
);

/** Heading sized to fit; returns the element and the height it will take. */
export const useHeading = (scene: Scene, layout: Layout, accent: string, opts: {max?: number; maxLines?: number} = {}) => {
  const {u, content} = layout;
  const text = scene.heading || '';
  const max = (opts.max ?? TYPE.h1) * u;
  const maxH = (opts.maxLines ?? 3) * max * 1.12;
  const size = fitFont(text, max, 46 * u, content.width, maxH, 1.12);
  const est = text ? estimateLines(text, size, content.width) * size * 1.12 : 0;
  const el = text ? <AnimatedTitle text={text} size={size} accent={accent} emphasis={scene.emphasis} delay={-6} /> : null; // already arriving as the scene cuts in
  return {el, height: est, size};
};

/** Frame (scene-relative) at which each item is spoken, minus a small lead so it lands on the word. */
export const useCueFrames = (scene: Scene, items: string[]) => {
  const {fps} = useVideoConfig();
  const end = speechEnd(scene.words, (scene.durationFrames - scene.audioOffsetFrames) / fps);
  return cueTimes(items, scene.words, end).map((t) => Math.max(2, scene.audioOffsetFrames + Math.round(t * fps) - 4));
};

export const useSpeech = (scene: Scene) => {
  const {fps} = useVideoConfig();
  const endS = speechEnd(scene.words, (scene.durationFrames - scene.audioOffsetFrames) / fps);
  return {start: scene.audioOffsetFrames, end: scene.audioOffsetFrames + Math.round(endS * fps), fps};
};

/** Fills the space under the heading and centres its children vertically. */
export const Body: React.FC<{children: React.ReactNode; gap?: number}> = ({children, gap = 0}) => (
  <div style={{flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap, paddingBottom: '4%'}}>{children}</div>
);
