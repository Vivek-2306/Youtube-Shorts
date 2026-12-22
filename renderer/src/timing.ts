// Narration sync: find when the voiceover says something, so visuals appear on cue.
import type {Word} from './types';

const STOP = new Set(
  'a an the and or but of to in on at for with by from is are was were be been it its this that these those as if then than so do does did can will just into over not no yes you your we our they their there here what when how why which who also more most very only'.split(
    ' ',
  ),
);

export const norm = (s: string) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.]/g, '')
    .replace(/\.+$/, '');

const keyWords = (s: string) =>
  String(s || '')
    .split(/[\s/\-_,:()]+/)
    .map(norm)
    .filter((w) => w.length > 2 && !STOP.has(w));

// Loose match: "caching" matches "cache", "servers" matches "server".
const same = (a: string, b: string) => {
  if (!a || !b) return false;
  if (a === b) return true;
  const n = Math.min(a.length, b.length);
  return n >= 4 && a.slice(0, Math.max(4, n - 2)) === b.slice(0, Math.max(4, n - 2));
};

/**
 * For each item, the time (s) the narrator first says one of its key words, searching forward
 * from the previous item. Items with no match are spread evenly between their neighbours.
 */
export const cueTimes = (items: string[], words: Word[], speechEnd: number): number[] => {
  const spoken = words.map((w) => norm(w.text));
  const out: (number | null)[] = [];
  let from = 0;
  for (const item of items) {
    const keys = keyWords(item);
    let hit = -1;
    for (let i = from; i < spoken.length && hit < 0; i++) {
      if (keys.some((k) => same(k, spoken[i]))) hit = i;
    }
    if (hit >= 0) {
      out.push(words[hit].start);
      from = hit + 1;
    } else out.push(null);
  }
  // fill gaps evenly
  const end = Math.max(0.6, speechEnd * 0.85);
  const res: number[] = [];
  for (let i = 0; i < out.length; i++) {
    if (out[i] != null) {
      res.push(out[i] as number);
      continue;
    }
    const prev = i > 0 ? res[i - 1] : 0;
    let j = i + 1;
    while (j < out.length && out[j] == null) j++;
    const next = j < out.length ? (out[j] as number) : end;
    const gap = j - i + 1;
    res.push(prev + (next - prev) / gap);
  }
  // keep strictly increasing with a small minimum spacing
  for (let i = 1; i < res.length; i++) res[i] = Math.max(res[i], res[i - 1] + 0.25);
  return res.map((t, i) => (i === 0 ? Math.min(t, 0.4) : t)); // the first item shows almost immediately
};

export const speechEnd = (words: Word[], fallback: number) => (words.length ? words[words.length - 1].end : fallback);

// Even word timings for previews (Studio / stills) when there is no TTS.
export const evenWords = (text: string, secondsPerWord = 0.38): Word[] =>
  String(text)
    .split(/\s+/)
    .filter(Boolean)
    .map((t, i) => ({text: t.replace(/[^\w'+#.%-]/g, ''), start: i * secondsPerWord, end: (i + 1) * secondsPerWord - 0.04}));
