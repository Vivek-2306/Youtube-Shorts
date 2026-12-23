// Automatic stories: the plan Claude writes ("story director") and the checks it must pass.
// Shared by the render server, the workflow builder and the Remotion component, so it stays self-contained
// (erasable TypeScript, imports with .ts). The plan says WHO is WHERE and WHAT happens on which spoken phrase;
// AutoStory.tsx draws it. Anything invalid is repaired or dropped; a scene without a usable view gets one made from
// the script itself, and a plan that is mostly unusable returns null (the video is then rendered as normal slides).
import {emoji} from '../../visual/spec.ts';

export const DRAWN = ['server', 'database', 'browser', 'code', 'chip', 'queue', 'note', 'letter', 'box', 'paper'] as const;
export const PALETTES = ['day', 'night', 'sunset', 'sea', 'forest'] as const;
export const ROOMS = ['home', 'office', 'lab', 'kitchen', 'shop', 'workshop', 'datacenter', 'school', 'hall', 'field', 'street', 'harbor'] as const;
export const HAIR = ['black', 'brown', 'red', 'blond', 'grey', 'white'] as const;
export const STYLES = ['short', 'bob', 'bun', 'curly'] as const;
export const TOPS = ['blue', 'red', 'green', 'yellow', 'purple', 'orange', 'teal', 'white', 'brown'] as const;
export const HATS = ['none', 'chef', 'beret'] as const;
export const MOODS = ['calm', 'happy', 'worried', 'surprised'] as const;
export const ACTS = ['rest', 'point', 'raise', 'shrug', 'reach', 'cheer'] as const;
export const SPOTS = ['table', 'hand', 'air', 'wall', 'floor'] as const;
export const TONES = ['info', 'good', 'bad'] as const;
export const DRAWS = ['flow', 'timeline', 'compare', 'number', 'share', 'bars', 'parts', 'list', 'code'] as const;

export type Tone = (typeof TONES)[number];
export type Cast = {id: string; name: string; skin: number; hair: (typeof HAIR)[number]; style: (typeof STYLES)[number]; top: (typeof TOPS)[number]; glasses: boolean; beard: boolean; coat: boolean; hat: (typeof HATS)[number]};
export type Room = {id: string; name: string; kind: (typeof ROOMS)[number]; who: string[]; table: string; wall: string};
export type Beat = {on: string; do: 'show' | 'change' | 'remove' | 'many' | 'mood' | 'act' | 'say' | 'label' | 'stamp' | 'boom' | 'send' | 'night' | 'day'; object?: string; to?: string; from?: string; spot?: (typeof SPOTS)[number]; who?: string; mood?: (typeof MOODS)[number]; act?: (typeof ACTS)[number]; text?: string; tone?: Tone};
export type Item = {on: string; object: string; text: string; when: string; ok: boolean; value: number};
export type Draw = {kind: (typeof DRAWS)[number]; items: Item[]; object: string; value: string; unit: string; text: string; total: number; broken: number; left?: Side; right?: Side; code: string; focus: number};
export type Side = {title: string; object: string; points: string[]; tone: Tone; on: string};
export type View =
  | {view: 'hook'}
  | {view: 'room'; room: string; beats: Beat[]}
  | {view: 'wide'; beats: Beat[]}
  | {view: 'page'; title: string; tone: 'paper' | 'blue'; draw: Draw; beats: Beat[]}
  | {view: 'screen'}
  | {view: 'recap'; items: Item[]; text: string}
  | {view: 'end'; title: string; object: string; icon: string};
export type StoryPlan = {palette: (typeof PALETTES)[number]; hook: {small: string; big: string; object: string; also: string[]}; cast: Cast[]; rooms: Room[]; scenes: View[]};

type Any = Record<string, any>;
export type ScriptScene = Any & {type: string; narration: string};

// ---------- small sanitizers ----------
const txt = (v: unknown, n: number): string => {
  const s = typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[<>{}`*]/g, '').replace(/\s+/g, ' ').trim() : '';
  if (s.length <= n) return s;
  const cut = s.slice(0, n + 1).replace(/\s+\S*$/, ''); // never cut a word in half
  return (cut || s.slice(0, n)).replace(/[\s,;:.-]+$/, '');
};
const one = <T extends string>(v: unknown, list: readonly T[], dflt: T): T => (list as readonly string[]).includes(String(v)) ? (v as T) : dflt;
const arr = (v: unknown, max: number): any[] => (Array.isArray(v) ? v.slice(0, max) : []);
const objOf = (v: unknown): Any => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Any) : {});
/** A drawn object name or one emoji; '' when neither. */
export const object = (v: unknown): string => {
  const s = typeof v === 'string' ? v.trim().toLowerCase() : '';
  if ((DRAWN as readonly string[]).includes(s)) return s;
  const flag = /[\u{1F1E6}-\u{1F1FF}]{2}/u.exec(s.slice(0, 20));
  return flag ? flag[0] : emoji(v);
};
const norm = (s: unknown) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// ---------- numbers: a label may only show a number that the fact-checked script contains ----------
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'x x twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
export const spokenNumbers = (text: string): Set<string> => {
  const out = new Set<string>();
  const t = String(text).toLowerCase();
  for (const m of t.matchAll(/\d[\d,]*(?:\.\d+)?/g)) out.add(m[0].replace(/,/g, ''));
  const w = t.replace(/-/g, ' ').match(/[a-z]+/g) || [];
  for (let i = 0; i < w.length; i++) {
    // every run of number words starting here: cardinals ("two hundred and five") and years ("nineteen sixty eight")
    let total = 0, cur = 0, parts: number[] = [], seen = false, j = i;
    for (; j < w.length && j < i + 10; j++) {
      const a = ONES.indexOf(w[j]), b = TENS.indexOf(w[j]);
      if (a >= 0) { cur += a; if (a >= 10 || !parts.length || parts[parts.length - 1] % 10 !== 0 || parts[parts.length - 1] === 10) parts.push(a); else parts[parts.length - 1] += a; }
      else if (b > 1) { cur += b * 10; parts.push(b * 10); }
      else if (w[j] === 'hundred' && seen) { cur *= 100; parts.push(-1); }
      else if (w[j] === 'thousand' && seen) { total += cur * 1000; cur = 0; parts.push(-1); }
      else if (w[j] === 'million' && seen) { total += cur * 1e6; cur = 0; out.add(String(total / 1e6)); parts.push(-1); }
      else if (w[j] === 'billion' && seen) { total += cur * 1e9; cur = 0; out.add(String(total / 1e9)); parts.push(-1); }
      else if (w[j] === 'point' && seen && ONES.indexOf(w[j + 1]) >= 0) { out.add(`${total + cur}.${ONES.indexOf(w[j + 1])}`); break; }
      else if (w[j] === 'and' && seen) continue;
      else break;
      seen = true;
      out.add(String(total + cur));
      if (parts.length === 2 && parts[0] >= 10 && parts[0] <= 20 && parts[1] >= 0 && parts[1] < 100) out.add(String(parts[0] * 100 + parts[1])); // year
      if (parts.length === 2 && parts[1] === -1 && w[j] === 'hundred') out.add(String(parts[0] * 100));
    }
  }
  // "nineteen oh five" = 1905, "fourteen-oh-one" = 1401
  for (let i = 0; i + 2 < w.length; i++) { const a = ONES.indexOf(w[i]), b = ONES.indexOf(w[i + 2]); if (/^o+h?$/.test(w[i + 1]) && a >= 1 && b >= 1 && b < 10) out.add(String(a * 100 + b)); }
  return out;
};
const numbersIn = (s: string) => (s.match(/\d[\d,]*(?:\.\d+)?/g) || []).map((x) => x.replace(/,/g, ''));

const EMPTY: Draw = {kind: 'list', items: [], object: '', value: '', unit: '', text: '', total: 0, broken: -1, code: '', focus: 0};
const item = (o: Partial<Item>): Item => ({on: '', object: '', text: '', when: '', ok: true, value: 0, ...o});

/** A view made from the script's own fields, so a scene is never empty when the plan misses it. */
const fallbackView = (s: ScriptScene, i: number, rooms: Room[], iconOf: (s: ScriptScene) => string): View => {
  const title = txt(s.heading, 26);
  const page = (draw: Partial<Draw>): View => ({view: 'page', title, tone: i % 2 ? 'paper' : 'blue', draw: {...EMPTY, ...draw}, beats: []});
  if (s.visual) return {view: 'screen'};
  if (s.type === 'code' && s.code) return page({kind: 'code', code: s.code, focus: s.focus || 0});
  if (s.type === 'terminal' && s.command) return page({kind: 'code', code: '$ ' + s.command + (s.output ? '\n' + s.output : ''), focus: 0});
  if (s.type === 'stat' && s.value) return page({kind: 'number', value: txt(s.value, 12), text: txt(s.label, 40), object: iconOf(s)});
  if (s.type === 'compare' && s.left && s.right) {
    const side = (x: Any, tone: Tone): Side => ({title: txt(x.title, 18), object: '', points: arr(x.points, 3).map((p) => txt(p, 26)), tone, on: txt(x.title, 40)});
    return page({kind: 'compare', left: side(s.left, 'bad'), right: side(s.right, 'good')});
  }
  const list = s.steps || s.nodes || s.bullets || s.points;
  if (Array.isArray(list) && list.length >= 2) return page({kind: 'list', items: list.slice(0, 5).map((x: string) => item({text: txt(x, 30), on: txt(x, 40)}))});
  const beats: Beat[] = [{on: '', do: 'show', object: iconOf(s), spot: 'air'}];
  if (title) beats.push({on: '', do: 'label', text: title, tone: 'info'});
  return {view: 'room', room: rooms[i % rooms.length].id, beats};
};

/** Checks and repairs a plan. `scenes` = the script's scenes in render order. Returns null when it is not worth using. */
export const normalizeStory = (raw: unknown, scenes: ScriptScene[], notes: string[] = []): StoryPlan | null => {
  const p = objOf(raw);
  const n = scenes.length;
  const lastBody = n - 1;
  const fields = scenes.map((s) => [s.narration, s.heading, s.text, s.value, s.label, s.note, ...(s.bullets || []), ...(s.steps || []), ...(s.nodes || []), ...(s.points || []), ...(s.left?.points || []), ...(s.right?.points || []), s.teaser].filter(Boolean).join(' . '));
  const known = spokenNumbers(fields.join(' . '));
  /** On-screen text: capped, and dropped when it shows a number that the checked script does not contain. */
  const say = (v: unknown, max: number, where: string): string => {
    const t = txt(v, max);
    const bad = numbersIn(t).filter((x) => !known.has(x) && !known.has(String(Number(x))));
    if (bad.length) { notes.push(`${where}: "${t}" dropped (number not in the script)`); return ''; }
    return t;
  };

  const cast: Cast[] = [];
  for (const c of arr(p.cast, 5)) {
    const id = norm(objOf(c).id || objOf(c).name).replace(/ /g, '-').slice(0, 20);
    if (!id || cast.some((x) => x.id === id)) continue;
    cast.push({id, name: txt(c.name, 16), skin: Math.max(1, Math.min(5, Math.round(Number(c.skin)) || 1 + (cast.length * 2) % 5)), hair: one(c.hair, HAIR, HAIR[cast.length % 3]), style: one(c.style, STYLES, STYLES[cast.length % 4]), top: one(c.top, TOPS, TOPS[cast.length % TOPS.length]), glasses: c.glasses === true, beard: c.beard === true, coat: c.coat === true, hat: one(c.hat, HATS, 'none')});
  }
  const rooms: Room[] = [];
  for (const r of arr(p.rooms, 4)) {
    const id = norm(objOf(r).id || objOf(r).name).replace(/ /g, '-').slice(0, 20);
    if (!id || rooms.some((x) => x.id === id)) continue;
    const who = [...new Set(arr(r.who, 4).map((w) => norm(w).replace(/ /g, '-')))].filter((w) => cast.some((c) => c.id === w)).slice(0, 2);
    rooms.push({id, name: say(r.name, 20, `room ${id}`) || id.slice(0, 20), kind: one(r.kind, ROOMS, 'home'), who, table: object(r.table), wall: object(r.wall)});
  }
  if (!cast.length || rooms.length < 2) { notes.push('plan has no cast or fewer than 2 places'); return null; }
  const roomId = (v: unknown) => { const id = norm(v).replace(/ /g, '-'); return rooms.some((r) => r.id === id) ? id : ''; };

  const iconOf = (s: ScriptScene) => object(s.icon) || object(objOf(p.hook).object) || rooms[0].table || '💡';
  const phrase = (v: unknown, i: number): string => {
    const t = txt(v, 48), k = norm(t);
    if (!k) return '';
    if ((' ' + norm(scenes[i].narration) + ' ').includes(' ' + k + ' ')) return t;
    notes.push(`scene ${i}: "${t}" is not spoken there`);
    return '';
  };

  let visit = {room: '', scene: -9, there: new Set<string>()}; // what is in the place, across scenes in a row there
  const beatsOf = (v: unknown, i: number, room: Room | null): Beat[] => {
    const out: Beat[] = [];
    if (room && !(visit.room === room.id && visit.scene === i - 1)) visit = {room: room.id, scene: i, there: new Set([room.table, room.wall].filter(Boolean))};
    if (room) visit.scene = i;
    const onTable = room ? visit.there : new Set<string>();
    for (const b0 of arr(v, 9)) {
      const b = objOf(b0), on = phrase(b.on, i), o = object(b.object);
      // people can only act in the place they are in
      const who = room ? (room.who.includes(norm(b.who).replace(/ /g, '-')) ? norm(b.who).replace(/ /g, '-') : room.who[0]) : undefined;
      const tone = one(b.tone, TONES, 'info');
      switch (b.do) {
        case 'show': if (o && room) { const spot = one(b.at, SPOTS, 'table'); out.push({on, do: 'show', object: o, spot: spot === 'hand' && !who ? 'table' : spot, who}); onTable.add(o); } break;
        case 'change': { const to = object(b.to); if (room && o && to && onTable.has(o)) { out.push({on, do: 'change', object: o, to}); onTable.delete(o); onTable.add(to); } else if (room && to) { out.push({on, do: 'show', object: to, spot: 'table', who}); onTable.add(to); } break; }
        case 'remove': if (room && o && onTable.has(o)) { out.push({on, do: 'remove', object: o}); onTable.delete(o); } break;
        case 'many': if (room && o) out.push({on, do: 'many', object: o}); break;
        case 'mood': if (who) out.push({on, do: 'mood', who, mood: one(b.mood, MOODS, 'happy')}); break;
        case 'act': if (who) out.push({on, do: 'act', who, act: one(b.act, ACTS, 'point')}); break;
        case 'say': { const t = say(b.text, 26, `scene ${i}`); if (who && t) out.push({on, do: 'say', who, text: t}); break; }
        case 'label': { const t = say(b.text, 34, `scene ${i}`); if (t) out.push({on, do: 'label', text: t, tone}); break; }
        case 'stamp': { const t = say(b.text, 20, `scene ${i}`); if (t) out.push({on, do: 'stamp', text: t, tone: tone === 'info' ? 'good' : tone}); break; }
        case 'boom': case 'night': case 'day': if (room) out.push({on, do: b.do}); break;
        case 'send': { const a = roomId(b.from), z = roomId(b.to); if (!room && o && a && z && a !== z) out.push({on, do: 'send', object: o, from: a, to: z}); break; }
        default: break;
      }
    }
    return out;
  };

  const itemsOf = (v: unknown, i: number, max: number, need: 'text' | 'object' | 'both', cap = 24): Item[] => arr(v, max).map((x0) => {
    const x = typeof x0 === 'string' ? {text: x0} : objOf(x0);
    const text = say(x.text ?? x.label, cap, `scene ${i}`);
    return item({on: phrase(x.on, i) || phrase(x.text ?? x.label, i), object: object(x.object), text, when: say(x.when, 12, `scene ${i}`), ok: x.ok !== false, value: Number.isFinite(Number(x.value)) ? Number(x.value) : 0});
  }).filter((x) => (need === 'object' ? x.object : need === 'text' ? x.text : x.object && x.text));

  const drawOf = (v: unknown, i: number): Draw | null => {
    const d = objOf(v), kind = one(d.kind, DRAWS, 'list'), s = scenes[i];
    const base: Draw = {...EMPTY, kind, object: object(d.object), text: say(d.text ?? d.label, 40, `scene ${i}`), unit: txt(d.unit, 10)};
    if (kind === 'flow') { const items = itemsOf(d.items, i, 4, 'both', 16); return items.length >= 2 ? {...base, items, broken: Number.isInteger(d.broken) && d.broken >= 0 && d.broken < items.length - 1 ? d.broken : -1} : null; }
    if (kind === 'timeline') { const items = itemsOf(d.items, i, 5, 'both', 22); return items.length >= 2 ? {...base, items} : null; }
    if (kind === 'parts') { const items = itemsOf(d.items, i, 4, 'text', 20); return base.object && items.length >= 2 ? {...base, items} : null; }
    if (kind === 'list') { const items = itemsOf(d.items, i, 5, 'text', 30); return items.length >= 2 ? {...base, items} : null; }
    if (kind === 'number') { const value = say(d.value, 12, `scene ${i}`); return value && /\d/.test(value) ? {...base, value} : null; }
    if (kind === 'share') { const value = Math.round(Number(d.value)), total = Math.round(Number(d.total)); return total >= 2 && total <= 20 && value >= 0 && value <= total && known.has(String(value)) ? {...base, value: String(value), total} : null; }
    if (kind === 'bars') { const items = itemsOf(d.items, i, 4, 'text', 18).filter((x) => x.value > 0 && known.has(String(x.value))); return items.length >= 2 ? {...base, items} : null; }
    if (kind === 'compare') {
      const side = (x0: unknown, tone: Tone): Side => { const x = objOf(x0); return {title: say(x.title, 18, `scene ${i}`), object: object(x.object), points: arr(x.points, 3).map((q) => say(q, 26, `scene ${i}`)).filter(Boolean), tone: one(x.tone, TONES, tone), on: phrase(x.on, i) || phrase(x.title, i)}; };
      const left = side(d.left, 'bad'), right = side(d.right, 'good');
      return left.title && right.title && (left.object || left.points.length) && (right.object || right.points.length) ? {...base, left, right} : null;
    }
    if (kind === 'code') return s.code || s.command ? {...base, code: s.code || '$ ' + s.command + (s.output ? '\n' + s.output : ''), focus: s.focus || 0} : null;
    return null;
  };

  const given = new Map<number, Any>();
  for (const v of arr(p.scenes, 40)) { const i = Number(objOf(v).scene); if (Number.isInteger(i) && i >= 0 && i < n && !given.has(i)) given.set(i, objOf(v)); }

  let used = 0, screens = 0;
  const hook = objOf(p.hook), end = objOf(p.next);
  const views: View[] = scenes.map((s, i): View => {
    if (i === 0) return {view: 'hook'};
    const g = given.get(i);
    if (i === lastBody && (s.type === 'outro' || !g)) return {view: 'end', title: say(end.title, 44, 'next') || txt(s.teaser, 44), object: object(end.object), icon: object(end.icon) || object(hook.object) || iconOf(s)};
    if (g) {
      if (g.view === 'room' && roomId(g.room)) { const room = rooms.find((r) => r.id === roomId(g.room))!; const beats = beatsOf(g.beats, i, room); if (beats.length) { used++; return {view: 'room', room: room.id, beats}; } }
      if (g.view === 'wide') { const beats = beatsOf(g.beats, i, null); if (beats.length) { used++; return {view: 'wide', beats}; } }
      if (g.view === 'screen' && s.visual && !['toon.scene', 'anime.scene'].includes(s.visual.component) && screens < 4) { used++; screens++; return {view: 'screen'}; }
      if (g.view === 'recap') { const items = itemsOf(g.items, i, 4, 'both', 18); if (items.length >= 2) { used++; return {view: 'recap', items, text: say(g.text, 44, `scene ${i}`)}; } }
      if (g.view === 'page') { const draw = drawOf(g.draw, i); if (draw) { used++; return {view: 'page', title: say(g.title, 26, `scene ${i}`), tone: one(g.tone, ['paper', 'blue'] as const, 'paper'), draw, beats: beatsOf(g.beats, i, null).filter((b) => b.do === 'stamp').slice(0, 1)}; } }
      notes.push(`scene ${i}: view "${txt(g.view, 12)}" not usable, made from the script`);
    } else notes.push(`scene ${i}: missing in the plan`);
    if (s.visual && ['toon.scene', 'anime.scene'].includes(s.visual.component)) s = {...s, visual: undefined};
    return fallbackView(s, i, rooms, iconOf);
  });
  const body = Math.max(1, n - 2);
  if (used < body * 0.6) { notes.push(`only ${used} of ${body} scenes usable`); return null; }

  return {
    palette: one(p.palette, PALETTES, 'day'),
    hook: {small: say(hook.small, 30, 'hook'), big: say(hook.big, 40, 'hook') || txt(scenes[0].heading, 60), object: object(hook.object) || iconOf(scenes[0]), also: arr(hook.also, 2).map(object).filter(Boolean)},
    cast, rooms, scenes: views,
  };
};

// ---------- what Claude is told ----------
export const storyPrompt = (): string => `You are the story director of a YouTube Shorts channel. A voiceover script is finished and fact-checked. You decide what the viewer SEES while it plays: one continuous drawn world with a few places and people, where every step of the explanation happens as a picture. Reply with ONE JSON plan. The renderer draws it.

GOAL: someone watching with the sound off should still understand the idea. Show the thing happening. Do not decorate, and do not repeat the narration as text.

THE WORLD
- 2 to 4 "rooms" (places), used again and again, so the viewer learns where things are. 1 to 4 people in "cast". A person belongs to the rooms that list them in "who" (at most 2 per room).
- Give people simple first names only when the script names them or the story needs a "you" figure; otherwise use a role such as "Clerk". Real people from the script keep their real name. Never use a brand's logo or a famous cartoon character.
- An OBJECT is one emoji (choose the one that looks most like the real thing) or one of these drawn names: ${DRAWN.join(', ')}. Never a word that is not in this list.
- palette: ${PALETTES.join(' | ')} (night = tech and mystery, day = everyday life, sunset = history, sea = maps and travel, forest = nature).
- room kind: ${ROOMS.join(' | ')}.
- cast fields: id, name, skin 1-5 (light to dark), hair ${HAIR.join('|')}, style ${STYLES.join('|')}, top ${TOPS.join('|')}, and optional true/false glasses, beard, coat (lab coat), and hat ${HATS.join('|')}.

VIEWS: give every scene from 1 to the one before the last exactly one view. Scene 0 (hook) and the last scene (ending) are drawn from "hook" and "next".
1. {"scene":N,"view":"room","room":"<room id>","beats":[...]}  the camera goes into a place. The main view for story moments.
   beats, each with "on" and "do":
   show {object, at: table|hand|air|wall|floor, who?}  an object appears (air = big, in the middle; hand = held by who)
   change {object, to}  an object that is there turns into another one
   remove {object}
   many {object}  the place fills up with copies
   mood {who, mood: ${MOODS.join('|')}}
   act {who, act: ${ACTS.join('|')}}
   say {who, text}  speech bubble, max 5 words
   label {text, tone: info|good|bad}  one short caption under the place, max 5 words
   stamp {text, tone: good|bad}  a verdict, max 3 words, for the peak of the scene
   night {} / day {}  the light in the place changes (when the story says night, evening or morning)
   boom {}  a burst with a camera shake, for one explosion, crash or shock
2. {"scene":N,"view":"wide","beats":[...]}  the camera pulls back and shows all places. Use it when something travels: send {object, from, to} with room ids, plus label.
3. {"scene":N,"view":"page","title":"max 4 words","tone":"paper|blue","draw":{...},"beats":[optional stamp]}  a notebook page for the mechanism, a number or a comparison. draw is one of:
   {"kind":"flow","items":[2-4 {object,text,on}],"broken":<index of the arrow that fails, optional>}  cause and effect, or a path
   {"kind":"timeline","items":[2-5 {when?,object,text,on}]}  how something changed
   {"kind":"compare","left":{title,object,points:[max 3],tone,on},"right":{...}}
   {"kind":"number","value":"the number as digits","text":"what it means, max 6 words","object":"..."}
   {"kind":"share","value":9,"total":10,"text":"..."}  9 out of 10 people
   {"kind":"bars","items":[2-4 {text,value,on}],"unit":"..."}
   {"kind":"parts","object":"...","items":[2-4 {text,on}]}  one thing with its parts or properties called out
   {"kind":"list","items":[2-5 {text,ok:true|false,on}]}  ticks and crosses
   {"kind":"code"}  shows the scene's own code or terminal lines
4. {"scene":N,"view":"screen"}  plays the ready-made animation listed for that scene (ANIMATION). Use it when that animation is the real explanation. Only for scenes that have one.
5. {"scene":N,"view":"recap","items":[3-4 {object,text (max 2 words),on}],"text":"the lesson, max 7 words"}  once, for the takeaway or the last scene before the ending.

"on" = 1 to 3 words copied exactly from that scene's narration: the moment it happens. Keep beats in spoken order. 3 to 6 beats per room scene, so that something changes about every 2 seconds.

RULES
- Never add a fact. Every number, date, name or claim on screen must be in the script; write numbers as digits.
- Change the view often: never three pages in a row, at least half of the scenes in rooms or wide. Go back to a place when the story does.
- Do not explain with text what a picture can show. No sentence on screen.
- Objects must fit the time and place of the story.

"hook": {"small":"max 5 words, sets up the surprise","big":"the question, max 7 words","object":"the main object, drawn very large","also":[0-2 objects beside it]}
"next": {"title":"the last scene's closing line, max 8 words: a short punchline that answers or echoes the hook's question (the video then loops back to the hook)","object":"the object for that line, drawn large","icon":"a second object, used when object is missing"}

Return ONLY this JSON:
{"palette":"...","hook":{...},"cast":[...],"rooms":[{"id":"...","name":"max 3 words","kind":"...","who":["<cast id>"],"table":"<object, optional>","wall":"<object, optional>"}],"scenes":[...],"next":{...}}`;
