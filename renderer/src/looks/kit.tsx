// Small helpers shared by the looks' scenes.
import {norm} from '../timing';
import type {Scene} from '../types';

/** Frame (scene-relative) at which each word of `text` is spoken; unspoken words follow the previous one closely. */
export const wordHits = (text: string, scene: Scene, fps: number) => {
  const spoken = scene.words.map((w) => norm(w.text));
  let from = 0;
  let last = scene.audioOffsetFrames;
  return String(text || '').split(/\s+/).filter(Boolean).map((w) => {
    const k = norm(w);
    const idx = k ? spoken.findIndex((x, i) => i >= from && i < from + 5 && (x === k || (x.length > 3 && k.startsWith(x)))) : -1;
    if (idx >= 0) {
      from = idx + 1;
      last = scene.audioOffsetFrames + Math.round(scene.words[idx].start * fps) - 1;
    } else last += Math.round(fps * 0.12);
    return last;
  });
};

export const emphasisSet = (scene: Scene) => new Set((scene.emphasis || []).flatMap((e) => String(e).split(/\s+/)).map(norm).filter(Boolean));

/** 0 -> 1 over d frames from `at`, eased out. */
export const rise = (f: number, at: number, d = 10) => {
  const t = Math.max(0, Math.min(1, (f - at) / d));
  return 1 - Math.pow(1 - t, 3);
};

/** A short decaying pulse after `at` (for a word landing). */
export const pulse = (f: number, at: number, d = 8) => (f >= at ? Math.exp(-(f - at) / d) : 0);

export const items = (scene: Scene): string[] =>
  scene.type === 'bullets' ? scene.bullets || [] : scene.type === 'steps' ? scene.steps || [] : scene.type === 'takeaway' ? scene.points || [] : scene.type === 'flow' ? scene.nodes || [] : [];
