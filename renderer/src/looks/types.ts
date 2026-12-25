// A "look" is a complete art direction for slides videos: background, the scene types it draws its own way,
// caption style, how scenes change (cut or a camera that pans across one big canvas) and an optional overlay.
// Each show in channels/shows.json names its look, so a quiz never looks like a news report.
import type React from 'react';
import type {SceneType, Scene, Sfx} from '../types';
import type {SceneProps} from '../scenes/common';
import type {Layout} from '../layout';

export type LookId = 'classic' | 'code' | 'blueprint' | 'iso' | 'newsroom' | 'flowmap';
export const LOOK_IDS: LookId[] = ['classic', 'code', 'blueprint', 'iso', 'newsroom', 'flowmap'];

/** A "map" look draws the whole video itself: one world with every scene in it (see flowmap.tsx). */
export type WorldProps = {
  scenes: Scene[];
  starts: number[];
  lengths: number[];
  accent: string;
  layout: Layout;
  sfx?: Sfx;
  /** the normal scene element of scene i (used for animated visuals), drawn with scene-relative frames */
  renderScene: (i: number, patch?: Partial<Scene>) => React.ReactNode; // patch: e.g. {heading: ""} when the card already shows the title
};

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
  camera: 'cut' | 'pan' | 'map';
  /** camera 'map': draws every scene (and the camera) itself */
  World?: React.FC<WorldProps>;
  /** fixed accent, so the look stays recognisable whatever the theme */
  accent?: string;
  /** colour overrides applied after the theme (text, surfaces...) */
  colors?: Record<string, string>;
  /** world-space decoration between two pan tiles (the path the camera follows) */
  Connector?: React.FC<{from: {x: number; y: number}; to: {x: number; y: number}; k: number; accent: string; u: number}>;
};
