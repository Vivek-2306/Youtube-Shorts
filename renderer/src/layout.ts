// Frame-size aware layout: safe areas and a unit scale, so one set of scenes works at 9:16, 1:1 and 16:9.
import React from 'react';
import {useVideoConfig} from 'remotion';
import {FONT} from './theme';

export type Orientation = 'portrait' | 'square' | 'landscape';

export type Box = {top: number; left: number; width: number; height: number};

export type Layout = {
  W: number;
  H: number;
  u: number; // multiply any token size by u
  orientation: Orientation;
  header: Box; // brand + progress
  content: Box; // scene visuals
  caption: Box; // subtitles
  title?: Box; // V4: the on-screen title band (between header and content), when the video has one
};

export const computeLayout = (W: number, H: number): Layout => {
  const u = Math.min(W, H) / 1080;
  const ratio = W / H;
  const orientation: Orientation = ratio < 0.8 ? 'portrait' : ratio > 1.25 ? 'landscape' : 'square';

  if (orientation === 'portrait') {
    // YouTube Shorts overlays: top bar (~170px), right action rail (~140px), bottom title/description (~380px).
    const side = 70 * u;
    const right = 120 * u;
    return {
      W, H, u, orientation,
      header: {top: 70 * u, left: side, width: W - side - right, height: 110 * u},
      content: {top: 250 * u, left: side, width: W - side - right, height: H * 0.56},
      caption: {top: 250 * u + H * 0.56 + 30 * u, left: side, width: W - side - right, height: 220 * u},
    };
  }
  if (orientation === 'square') {
    const side = 70 * u;
    return {
      W, H, u, orientation,
      header: {top: 40 * u, left: side, width: W - 2 * side, height: 80 * u},
      content: {top: 170 * u, left: side, width: W - 2 * side, height: H - 170 * u - 240 * u},
      caption: {top: H - 200 * u, left: side, width: W - 2 * side, height: 150 * u},
    };
  }
  const side = 110 * u;
  return {
    W, H, u, orientation,
    header: {top: 40 * u, left: side, width: W - 2 * side, height: 80 * u},
    content: {top: 170 * u, left: side, width: W - 2 * side, height: H - 170 * u - 230 * u},
    caption: {top: H - 190 * u, left: side, width: W - 2 * side, height: 140 * u},
  };
};

/** 4 bands: header, title, content, captions. The content gives up the room the title takes (portrait only). */
export const withTitleBand = (l: Layout): Layout => {
  if (l.orientation !== 'portrait') return l;
  const u = l.u, top = l.header.top + l.header.height + 14 * u, h = 84 * u;
  const shift = top + h + 28 * u - l.content.top;   // how far the content moves down
  return {...l, title: {top, left: l.header.left, width: l.header.width, height: h}, content: {...l.content, top: l.content.top + shift, height: l.content.height - shift}};
};

/** Short.tsx provides the layout it uses (e.g. with the title band), so every look and scene agrees on it. */
export const LayoutContext = React.createContext<Layout | null>(null);

export const useLayout = (): Layout => {
  const {width, height} = useVideoConfig();
  const ctx = React.useContext(LayoutContext);
  return ctx || computeLayout(width, height);
};

// Rough text measurement for Inter (no DOM measuring at render time => deterministic).
const AVG_CHAR = 0.54; // average glyph width / font size for Inter semibold-heavy
export const estimateLines = (text: string, fontSize: number, width: number, charW = AVG_CHAR) => {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  let lines = 1;
  let cur = 0;
  const space = fontSize * charW * 0.6;
  for (const w of words) {
    const ww = w.length * fontSize * charW;
    if (cur > 0 && cur + space + ww > width) {
      lines++;
      cur = ww;
    } else {
      cur += (cur > 0 ? space : 0) + ww;
    }
  }
  return lines;
};

// Largest font size (stepping down from `max`) that fits `text` into the box.
export const fitFont = (
  text: string,
  max: number,
  min: number,
  width: number,
  maxHeight: number,
  lineHeight = 1.15,
  charW = AVG_CHAR,
) => {
  let size = max;
  while (size > min) {
    const lines = estimateLines(text, size, width, charW);
    if (lines * size * lineHeight <= maxHeight) return size;
    size -= 2;
  }
  return min;
};

export const FONT_FAMILY = FONT;
