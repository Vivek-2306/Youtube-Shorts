// Simulators for map, origin-story and business visuals (same rules as sims.ts: pure, deterministic, captioned).
import type {Step} from './sims';
import {areaOf, areaText, label, ratioText, stretch} from './geo/geo.ts';

type P = Record<string, any>;

export const compareValue = (v: number) => {
  const a = Math.abs(v);
  const f = (n: number) => String(Math.round(n * 10 + 1e-6) / 10);
  return a >= 1e12 ? f(v / 1e12) + 'T' : a >= 1e9 ? f(v / 1e9) + 'B' : a >= 1e6 ? f(v / 1e6) + 'M' : a >= 1e4 ? f(v / 1e3) + 'K' : f(v);
};

export const SIMS3: Record<string, (p: P) => Step[]> = {
  'geo.compare': ({base, others}) => {
    const steps: Step[] = [{shown: 0, caption: `${label(base)}: ${areaText(areaOf(base))}`}];
    others.forEach((o: string, k: number) => steps.push({shown: k + 1, caption: `${label(o)}: ${areaText(areaOf(o))}`}));
    const sum = others.reduce((s: number, o: string) => s + areaOf(o), 0);
    steps.push({shown: others.length, final: true, caption: others.length === 1 ? `${base} is about ${ratioText(areaOf(base) / sum)}× as big` : `All ${others.length} fit inside ${base}`});
    return steps;
  },
  'geo.trueSize': ({country}) => [
    {phase: 'map', caption: `${country} on a flat web map`},
    {phase: 'shrink', caption: `Same country at its true size`},
    {phase: 'result', final: true, caption: `On the map: about ${ratioText(stretch(country))}× too big`},
  ],
  'geo.locate': ({places}) => [
    {at: -1, caption: 'The world'},
    ...places.map((x: P, k: number) => ({at: k, final: k === places.length - 1, caption: x.note || x.country})),
  ],
  // the first action starts with the scene; the rest wait for their words
  'toon.scene': ({actions}) => actions.map((a: P, k: number) => ({...a, on: k ? a.on : '', caption: ''})),
  'anime.scene': ({actions}) => actions.map((a: P, k: number) => ({...a, on: k ? a.on : '', caption: ''})),
  'story.evolution': ({stages}) => stages.map((s: P, k: number) => ({at: k, final: k === stages.length - 1, caption: s.note || s.label})),
  'data.bars': ({bars, unit}) => bars.map((b: P, k: number) => ({shown: k + 1, final: k === bars.length - 1, caption: `${b.label}: ${unit === '%' ? '' : unit}${compareValue(b.value)}${unit === '%' ? '%' : ''}`})),
};

export const STEP_TAGS3: Record<string, (s: Step) => string> = {
  'geo.compare': (s) => (s.final ? 'result' : s.shown ? 'add' : 'base'),
  'geo.trueSize': (s) => s.phase,
  'geo.locate': (s) => (s.at < 0 ? 'world' : 'place'),
  'toon.scene': (s) => s.do,
  'anime.scene': (s) => s.do,
  'story.evolution': (s) => (s.final ? 'last' : 'stage'),
  'data.bars': (s) => (s.final ? 'last' : 'bar'),
};
