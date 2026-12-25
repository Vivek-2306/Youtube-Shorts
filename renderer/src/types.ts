export type Word = {text: string; start: number; end: number}; // seconds, relative to narration start

export type SceneType =
  | 'hook'
  | 'text'
  | 'bullets'
  | 'stat'
  | 'compare'
  | 'steps'
  | 'flow'
  | 'code'
  | 'terminal'
  | 'takeaway'
  | 'outro';

export type CompareSide = {title: string; points: string[]};

import type {VisualSpec} from './visual/spec';
import type {StoryPlan} from './story/auto/spec';
import type {UiSpec} from './cards/spec';

export type Scene = {
  type: SceneType;
  node?: string; // flow map look: the stage name on the map, 1-3 words
  sub?: string; // flow map look: what the stage does, 2-5 words
  icon?: string; // one emoji: replaces the line-art illustration in hook and text scenes
  ui?: UiSpec; // app-UI card (chat, notify, screen, dashboard, api), drawn by looks that have cards (flowmap)
  visual?: VisualSpec; // animated visual (algorithm, diagram...) shown instead of the layout type
  heading?: string;
  text?: string;
  emphasis?: string[]; // words to highlight in headings and captions
  bullets?: string[];
  // stat
  value?: string;
  label?: string;
  note?: string;
  // compare
  left?: CompareSide;
  right?: CompareSide;
  // steps / flow
  steps?: string[];
  nodes?: string[];
  edges?: [number, number][];
  // code / terminal
  code?: string;
  lang?: string;
  focus?: number; // 1-based line to highlight
  command?: string;
  output?: string;
  // takeaway
  points?: string[];
  // outro
  teaser?: string;

  narration: string;
  audioUrl: string;
  audioOffsetFrames: number; // narration starts this many frames into the scene
  durationFrames: number;
  words: Word[];
};

export type Brand = {
  channel: string;
  handle?: string | null;
  avatarUrl?: string | null;
};

export type SfxName = 'whoosh' | 'pop' | 'tick' | 'chime' | 'buzz' | 'swish' | 'riser' | 'impact' | 'ding' | 'wrong' | 'typing' | 'click' | 'glitch' | 'stamp' | 'sparkle';
export type Sfx = Partial<Record<SfxName, string | null>>; // urls; a missing sound is simply not played

export type ShortProps = {
  scenes: Scene[];
  totalFrames: number;
  channel: string; // kept for backwards compatibility; brand.channel wins
  brand?: Brand;
  category?: string;
  accent: string;
  theme?: string; // colour theme name from themes.json (empty = default colours + pillar accent)
  musicUrl: string | null;
  story?: string; // a directed story from src/story (one continuous world instead of slides)
  storyPlan?: StoryPlan | null; // an automatic story: places, people and beats (src/story/auto)
  sfx?: Sfx;
  screenTitle?: string; // V4: short title kept at the top for the whole video (slides videos)
  presenter?: string; // on-screen host: 'bit' (pixel-art robot, src/presenter) or empty for none
  look?: string; // art direction for slides videos (src/looks): classic, code, blueprint, iso, newsroom, flowmap
};
