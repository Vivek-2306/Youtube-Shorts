// Design tokens shared by every scene: colors, type, spacing, motion.
import THEME_DATA from './themes.json';
// Sizes are in "u" units: 1u = 1px on the short side of a 1080-wide frame (see layout.ts).

export const FONT = 'Inter, "Noto Sans", system-ui, sans-serif';
export const MONO = '"JetBrains Mono", "DejaVu Sans Mono", monospace';

export const COLORS = {
  bg0: '#070b16',
  bg1: '#0c1226',
  surface: 'rgba(255,255,255,0.045)',
  surfaceStrong: 'rgba(255,255,255,0.08)',
  border: 'rgba(255,255,255,0.10)',
  text: '#f8fafc',
  textMuted: '#cbd5e1',
  textDim: '#94a3b8',
  codeBg: '#0b1020',
  good: '#34d399',
  bad: '#f87171',
  accent2: '#fbbf24', // second accent (e.g. the left side of a compare scene)
};

// ---- Colour themes: only colours change per video; type, sizes, layout and motion stay the same.
// The renderer picks one per video (THEME=random) and passes its name in the props.
export type Theme = {label: string; bg0: string; bg1: string; codeBg: string; accent: string; accent2: string};
export const THEMES = THEME_DATA as Record<string, Theme>;
const BASE = {...COLORS};

// Applied once at the top of the composition, before any scene renders (same value for every frame of a video).
export const applyTheme = (name?: string): Theme | null => {
  const t = name ? THEMES[name] : undefined;
  Object.assign(COLORS, BASE, t ? {bg0: t.bg0, bg1: t.bg1, codeBg: t.codeBg, accent2: t.accent2} : {});
  return t || null;
};

// One accent per content pillar keeps the channel recognisable across videos.
export const CATEGORY_ACCENTS: Record<string, string> = {
  dsa: '#34d399',
  system: '#a78bfa',
  ai: '#f472b6',
  news: '#38bdf8',
  origins: '#fb923c',
  maps: '#22d3ee',
  business: '#facc15',
  default: '#38bdf8',
};

export const accentFor = (category?: string) => CATEGORY_ACCENTS[category || 'default'] || CATEGORY_ACCENTS.default;

export const CATEGORY_LABEL: Record<string, string> = {
  dsa: 'DSA',
  system: 'System Design',
  ai: 'AI',
  news: 'Tech News',
  origins: 'Origins',
  maps: 'Maps',
  business: 'Business Story',
};

export const TYPE = {
  display: 104, // hook headline
  h1: 80, // scene heading
  h2: 60,
  body: 50,
  small: 38,
  label: 30,
  caption: 64,
  code: 36,
};

export const WEIGHT = {regular: 500, semibold: 600, bold: 700, heavy: 800, black: 900};

export const SPACE = {xs: 12, sm: 20, md: 32, lg: 48, xl: 72};

export const RADIUS = {sm: 14, md: 24, lg: 36, pill: 999};

// Motion: all values are in frames at 30fps and are scaled by fps/30 where used.
export const MOTION = {
  enter: 14, // scene content entrance
  exit: 9, // scene content exit
  stagger: 5, // delay between sibling elements
  transition: 12, // accent wipe between scenes
  lead: 6, // frames before narration starts in each scene (lets the entrance land)
};

export const SPRING = {
  soft: {damping: 200, mass: 0.9},
  snappy: {damping: 16, stiffness: 140, mass: 0.7},
  bouncy: {damping: 11, stiffness: 120, mass: 0.6},
};

export const withAlpha = (hex: string, alpha: number) => {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${a}`;
};
