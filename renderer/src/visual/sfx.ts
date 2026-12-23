// Contextual sound effects for animated scenes: each step plays a quiet sound that fits what happened
// (a tick for a comparison, a pop when something is added, a chime when it is found, a buzz on a miss).
// Pure function so it can be tested without rendering.

import type {SfxName} from '../types';
export type {SfxName};

const SOUND: Record<string, SfxName> = {
  // success / the answer
  found: 'ding', best: 'ding', result: 'ding', hit: 'chime', recover: 'chime', nearest: 'chime',
  output: 'chime', done: 'chime', arrive: 'chime', count: 'chime',
  // something went wrong
  collision: 'buzz', miss: 'buzz', fail: 'wrong', reject: 'wrong',
  // something was added or removed
  push: 'pop', pop: 'pop', enqueue: 'pop', dequeue: 'pop', put: 'pop', add: 'pop', replace: 'pop', store: 'pop',
  call: 'pop', return: 'pop', promise: 'pop', timeout: 'pop', query: 'pop', print: 'pop', split: 'pop', ids: 'pop',
  shock: 'impact', idea: 'sparkle', panic: 'glitch', facepalm: 'wrong', wave: 'pop',
  cheer: 'chime', jump: 'pop', give: 'pop', pick: 'pop', surprise: 'pop', throw: 'pop', fall: 'buzz',
  swap: 'click', merge: 'pop', cached: 'sparkle', base: 'pop', goal: 'pop', act: 'click', observe: 'pop',
  answer: 'ding', ask: 'pop', embed: 'pop', context: 'pop', connect: 'click', list: 'pop', produce: 'pop', assign: 'click',
  route: 'click', cache: 'sparkle', header: 'pop', payload: 'pop', sign: 'stamp', token: 'ding', verify: 'ding', tamper: 'glitch',
  layer: 'pop', image: 'ding', run: 'pop', rebuild: 'click', commit: 'pop', branch: 'click', checkout: 'click', rebase: 'swish',
  match: 'pop', nomatch: 'buzz',
  groups: 'pop', replicate: 'pop', stage: 'pop', place: 'pop', shrink: 'pop', bar: 'pop', last: 'sparkle',
};

export const VOLUME: Record<SfxName, number> = {tick: 0.09, pop: 0.16, chime: 0.2, buzz: 0.14, ding: 0.16, wrong: 0.15, impact: 0.26, sparkle: 0.13, glitch: 0.13,
  whoosh: 0.16, swish: 0.13, riser: 0.11, typing: 0.12, click: 0.14, stamp: 0.24};

/**
 * tags[k] = step k's name, times[k] = its start frame (scene-relative). Step 0 is skipped (the scene's
 * whoosh already marks it), as are held steps past the scene end. Ticks are thinned out so fast runs
 * of steps (a code trace) don't rattle: one tick per `minGap` seconds, at most 8 per scene.
 */
export function stepSounds(tags: string[], times: number[], fps: number, sceneFrames: number, minGap = 0.45): {frame: number; name: SfxName; volume: number}[] {
  const out: {frame: number; name: SfxName; volume: number}[] = [];
  let last = -1e9;
  let ticks = 0;
  for (let k = 1; k < times.length; k++) {
    const f = times[k];
    if (!(f >= 0) || f >= sceneFrames - 2) continue;
    const name: SfxName = SOUND[tags[k]] || 'tick';
    if (name === 'tick' && (f - last < minGap * fps || ticks >= 8)) continue;
    if (name !== 'tick' && f - last < 0.12 * fps) continue; // two sounds on top of each other
    if (name === 'tick') ticks++;
    out.push({frame: f, name, volume: VOLUME[name]});
    last = f;
  }
  return out;
}
