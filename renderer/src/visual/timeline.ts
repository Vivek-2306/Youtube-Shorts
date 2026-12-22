// Timeline: when each animation step starts, driven by the voiceover's word timestamps.
// Steps pinned to a narration phrase land on that word; the rest are spread evenly between pins.
import type {Word} from '../types';
import {norm} from '../timing';

const STOP = new Set('a an the and or but of to in on at for with by from is are was were be it its this that as if then so do can will just you your we they there here what when how why which who not no'.split(' '));
const keys = (s: string) => String(s || '').split(/[\s/\-_,:()]+/).map(norm).filter((w) => w.length > 1 && !STOP.has(w));
const same = (a: string, b: string) => {
  if (!a || !b) return false;
  if (a === b) return true;
  const n = Math.min(a.length, b.length);
  return n >= 4 && a.slice(0, Math.max(4, n - 2)) === b.slice(0, Math.max(4, n - 2));
};

/** Index of the word where `phrase` is spoken (searching from `from`), or -1. */
export const phraseIndex = (phrase: string, words: Word[], from = 0): number => {
  const k = keys(phrase);
  if (!k.length) return -1;
  const spoken = words.map((w) => norm(w.text));
  // best: first keyword followed by the second within a few words
  for (let i = from; i < spoken.length; i++) {
    if (!same(k[0], spoken[i])) continue;
    if (k.length === 1 || spoken.slice(i + 1, i + 5).some((w) => same(k[1], w))) return i;
  }
  for (let i = from; i < spoken.length; i++) if (k.some((x) => same(x, spoken[i]))) return i;
  return -1;
};

export type Pin = {step: number; on: string};

/**
 * Start time (seconds from narration start) of each of `n` steps.
 * Unpinned steps are spread between pins; the first defaults to just after the narration starts,
 * the last to ~80% of the narration so the result stays on screen while it's explained.
 */
export const stepTimes = (n: number, words: Word[], pins: Pin[], speechEnd: number): number[] => {
  if (n <= 0) return [];
  const t0 = Math.min(0.5, speechEnd * 0.08);
  const tEnd = Math.max(t0 + 0.3 * (n - 1), speechEnd * 0.8);
  const fixed: (number | null)[] = Array(n).fill(null);
  let from = 0;
  let lastT = -1;
  let lastStep = -1;
  for (const p of [...pins].sort((a, b) => a.step - b.step)) {
    if (p.step < 0 || p.step >= n || p.step <= lastStep) continue;
    const idx = phraseIndex(p.on, words, from);
    if (idx < 0) continue;
    const t = Math.max(0, words[idx].start - 0.15); // land just before the word
    if (t <= lastT) continue; // pins must move forward in time
    fixed[p.step] = t;
    lastT = t;
    lastStep = p.step;
    from = idx + 1;
  }
  if (fixed[0] == null) fixed[0] = Math.min(t0, ...(fixed.filter((x) => x != null) as number[]).map((x) => x - 0.3), t0);
  if (fixed[n - 1] == null) {
    const rem = n - 1 - lastStep;
    if (lastStep >= 0 && speechEnd - lastT < 0.5 * rem) {
      // the narrator's last cue comes too late to show what follows: hold that step until the scene ends
      for (let k = lastStep + 1; k < n; k++) fixed[k] = 1e6 + k;
    } else fixed[n - 1] = Math.max(tEnd, (lastStep >= 0 ? lastT : 0) + 0.5 * rem);
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    if (fixed[i] != null) {
      out.push(fixed[i] as number);
      continue;
    }
    let j = i + 1;
    while (fixed[j] == null) j++;
    const a = out[i - 1], b = fixed[j] as number;
    out.push(a + (b - a) / (j - i + 1));
  }
  for (let i = 1; i < n; i++) out[i] = Math.max(out[i], out[i - 1] + 0.28);
  out[0] = Math.max(0, out[0]);
  return out;
};

/** Beats -> step pins. start = step 0, end = last step, step = the next step, any other word = the next step whose
 *  name (STEP_TAGS) is that word. Beats that point backwards or to a missing name are ignored. */
export function beatPins(beats: {on: string; do: string}[], steps: unknown[], tagOf: (s: any) => string = () => ''): Pin[] {
  const n = steps.length;
  const pins: Pin[] = [];
  let next = 1;
  for (const b of beats) {
    if (b.do === 'start') pins.push({step: 0, on: b.on});
    else if (b.do === 'end') pins.push({step: n - 1, on: b.on}), (next = n);
    else if (b.do === 'step') {
      if (next < n) pins.push({step: next++, on: b.on});
    } else {
      let k = pins.length ? next : 0; // the first named beat may name step 0 itself
      while (k < n && tagOf(steps[k]) !== b.do) k++;
      if (k < n) pins.push({step: k, on: b.on}), (next = k + 1);
    }
  }
  return pins;
}
