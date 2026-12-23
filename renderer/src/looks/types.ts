// A "look" is a complete art direction for slides videos: background, the scene types it draws its own way,
// caption style, how scenes change (cut or a camera that pans across one big canvas) and an optional overlay.
// Each show in channels/shows.json names its look, so a quiz never looks like a news report.
import type React from 'react';
import type {SceneType, Scene} from '../types';
import type {SceneProps} from '../scenes/common';

export type LookId = 'classic' | 'code' | 'blueprint' | 'iso' | 'newsroom';
export const LOOK_IDS: LookId[] = ['classic', 'code', 'blueprint', 'iso', 'newsroom'];

export type CaptionVariant = 'pill' | 'mono' | 'marker' | 'lower' | 'bold';

export type BackgroundProps = {
  accent: string;
  sceneStarts: number[];
  scenes: Scene[];
  cam?: {x: number; y: number; z: number}; // camera position (pan looks), for parallax
  channel: string;
  category?: string;
};

export type Look = {
  id: LookId;
  Background: React.FC<BackgroundProps>;
  /** drawn above the scenes, below the captions (IDE chrome, news ticker...) */
  Overlay?: React.FC<BackgroundProps & {frame: number; total: number}>;
  scenes: Partial<Record<SceneType, React.FC<SceneProps>>>;
  caption: CaptionVariant;
  camera: 'cut' | 'pan';
  /** fixed accent, so the look stays recognisable whatever the theme */
  accent?: string;
  /** colour overrides applied after the theme (text, surfaces...) */
  colors?: Record<string, string>;
  /** world-space decoration between two pan tiles (the path the camera follows) */
  Connector?: React.FC<{from: {x: number; y: number}; to: {x: number; y: number}; k: number; accent: string; u: number}>;
};
