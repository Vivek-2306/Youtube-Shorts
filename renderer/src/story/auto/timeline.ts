// Turns a checked story plan into frame times: when each beat happens, what stands where, and which sound it makes.
import {phraseIndex, stepTimes} from '../../visual/timeline';
import {speechEnd} from '../../timing';
import type {Scene} from '../../types';
import type {StorySound} from '../kit';
import type {Beat, Item, StoryPlan, View} from './spec';

export type Timed = Beat & {at: number; scene: number};
export type Placed = {object: string; spot: 'table' | 'hand' | 'air' | 'wall' | 'floor' | 'many'; slot: number; who?: string; from: number; to: number; swap?: boolean};
export type Run = {room: string; start: number; end: number; beats: Timed[]; items: Placed[]};
export type Timeline = {ends: number[]; beats: Timed[][]; marks: number[][]; runs: Run[]; like: number; next: number; sounds: StorySound[]};

const FAR = 1e9;
export const drawItems = (v: View): Pick<Item, 'on'>[] => {
  if (v.view === 'recap') return [...v.items, {on: ''}];
  if (v.view !== 'page') return [];
  const d = v.draw;
  if (d.kind === 'compare') return [d.left!, d.right!];
  if (d.kind === 'number' || d.kind === 'share') return [{on: d.value}];
  if (d.kind === 'code') return [{on: ''}];
  return d.items;
};

export const buildTimeline = (plan: StoryPlan, scenes: Scene[], starts: number[], fps: number): Timeline => {
  const timesOf = (i: number, phrases: string[]): number[] => {
    const s = scenes[i];
    const end = speechEnd(s.words, (s.durationFrames - s.audioOffsetFrames) / fps);
    const pins = phrases.map((on, step) => ({step, on})).filter((p) => p.on);
    return stepTimes(phrases.length, s.words, pins, end).map((t) => starts[i] + s.audioOffsetFrames + Math.round(t * fps));
  };
  const ends = scenes.map((s, i) => starts[i] + s.durationFrames);
  const beats = plan.scenes.map((v, i) => {
    const list = 'beats' in v ? v.beats : [];
    const t = timesOf(i, list.map((b) => b.on));
    return list.map((b, k) => ({...b, at: t[k], scene: i}));
  });
  const marks = plan.scenes.map((v, i) => {
    const t = timesOf(i, drawItems(v).map((x) => x.on));
    // a page never opens empty: its first item is there about a second in, the rest follow the voice
    if (t.length > 1 && v.view === 'page') t[0] = Math.min(t[0], starts[i] + 26);
    return t;
  });

  // a "run" = one visit to a place (scenes in a row there); things put on the table stay for the visit
  const runs: Run[] = [];
  plan.scenes.forEach((v, i) => {
    if (v.view !== 'room') return;
    const last = runs[runs.length - 1];
    const before = plan.scenes[i - 1];
    if (last && before?.view === 'room' && before.room === v.room) { last.end = ends[i]; last.beats.push(...beats[i]); }
    else runs.push({room: v.room, start: starts[i], end: ends[i], beats: [...beats[i]], items: []});
  });
  for (const run of runs) {
    const room = plan.rooms.find((r) => r.id === run.room)!;
    const items = run.items;
    const alive = (spot: Placed['spot']) => items.filter((x) => x.spot === spot && x.to === FAR);
    if (room.table) items.push({object: room.table, spot: 'table', slot: 0, from: -FAR, to: FAR});
    if (room.wall) items.push({object: room.wall, spot: 'wall', slot: 0, from: -FAR, to: FAR});
    for (const b of run.beats) {
      const sceneEnd = ends[b.scene] - 4;
      const clearAir = (at: number) => items.forEach((x) => { if (x.spot === 'air' && x.to > at) x.to = at; });
      if (b.do === 'show') {
        const place = b.spot || 'table';
        if (place !== 'air' && place !== 'wall') clearAir(b.at); // never hide the new thing
        const now = alive(place).filter((x) => place !== 'hand' || x.who === b.who);
        if (place === 'table' || place === 'floor') {
          let slot = [0, 1, 2].find((k) => !now.some((x) => x.slot === k));
          if (slot === undefined) { now[0].to = b.at; slot = now[0].slot; }
          items.push({object: b.object!, spot: place, slot, from: b.at, to: FAR});
        } else {
          for (const x of now) x.to = b.at;
          if (place === 'air') clearAir(b.at);
          items.push({object: b.object!, spot: place, slot: 0, who: b.who, from: b.at, to: place === 'air' ? sceneEnd : FAR});
        }
      } else if (b.do === 'change' || b.do === 'remove') {
        const x = [...items].reverse().find((q) => q.object === b.object && q.to > b.at && q.spot !== 'many');
        if (x) { if (x.spot !== 'air') clearAir(b.at); const to = x.to; x.to = b.at; if (b.do === 'change') items.push({...x, object: b.to!, from: b.at, to, swap: true}); }
        else if (b.do === 'change') items.push({object: b.to!, spot: 'air', slot: 0, from: b.at, to: sceneEnd});
      } else if (b.do === 'many') items.push({object: b.object!, spot: 'many', slot: 0, from: b.at, to: sceneEnd});
    }
  }

  // ending: the like press, then the next topic
  const L = scenes.length - 1;
  const word = (list: string[], share: number) => {
    const s = scenes[L];
    for (const w of list) { const k = phraseIndex(w, s.words); if (k >= 0) return starts[L] + s.audioOffsetFrames + Math.round(s.words[k].start * fps); }
    return starts[L] + Math.round(s.durationFrames * share);
  };
  let like = word(['like', 'thumbs', 'subscribe', 'follow'], 0.2);
  let next = word(['next', 'tomorrow', 'coming up'], 0.5);
  if (next < like + 24) { if (next - starts[L] > 48) like = starts[L] + 14; else next = Math.max(next, like + 24); }

  const sounds: StorySound[] = [];
  const s = (frame: number, name: StorySound['name'], volume: number) => { if (!sounds.some((x) => Math.abs(x.frame - frame) < 4)) sounds.push({frame: Math.max(0, Math.round(frame)), name, volume}); };
  plan.scenes.forEach((v, i) => {
    if (i) s(starts[i] - 4, 'whoosh', 0.17);
    for (const b of beats[i]) {
      if (b.do === 'show') s(b.at, 'pop', 0.18);
      else if (b.do === 'change') s(b.at, 'pop', 0.22);
      else if (b.do === 'remove' || b.do === 'send') s(b.at, 'whoosh', 0.16);
      else if (b.do === 'many') [0, 1, 2, 3].forEach((k) => s(b.at + k * 6, 'pop', 0.12));
      else if (b.do === 'stamp') s(b.at, b.tone === 'bad' ? 'buzz' : 'chime', 0.2);
      else if (b.do === 'night' || b.do === 'day') s(b.at, 'whoosh', 0.12);
      else if (b.do === 'boom') s(b.at, 'buzz', 0.3);
      else if (b.do === 'say') s(b.at, 'tick', 0.16);
      else if (b.do === 'label') s(b.at, 'tick', 0.1);
    }
    if (v.view === 'page' && v.draw.kind === 'number') s(marks[i][0], 'chime', 0.2);
    else if (v.view === 'page' || v.view === 'recap') marks[i].forEach((m) => s(m, 'pop', 0.16));
  });
  s(like + 3, 'pop', 0.3);
  s(next + 4, 'whoosh', 0.16);
  return {ends, beats, marks, runs, like, next, sounds};
};
