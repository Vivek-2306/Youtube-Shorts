// Simulators: turn validated props into the exact sequence of steps the animation shows.
// Every step carries a short caption, so the on-screen label always matches what the visual is doing.
// Pure functions: the same props always give the same steps (deterministic renders).

import {SIMS2, STEP_TAGS2} from './sims2';
import {SIMS3, STEP_TAGS3} from './sims3';
import {SIMS4, STEP_TAGS4} from './sims4';

export type Step = {caption: string; [k: string]: any};
type P = Record<string, any>;

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));

// ---------------------------------------------------------------- arrays
export const binarySearch = ({array: a, target: t}: P): Step[] => {
  const steps: Step[] = [];
  let lo = 0, hi = a.length - 1, checks = 0;
  const dropped = new Set<number>();
  steps.push({lo, hi, mid: -1, found: -1, dropped: [], caption: `Find ${fmt(t)}: look at the middle first`});
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    checks++;
    if (a[mid] === t) {
      steps.push({lo, hi, mid, found: mid, dropped: [...dropped], caption: `${fmt(a[mid])} = ${fmt(t)}: found in ${checks} check${checks > 1 ? 's' : ''}`});
      return steps;
    }
    steps.push({lo, hi, mid, found: -1, dropped: [...dropped], caption: `Middle is ${fmt(a[mid])}: ${a[mid] < t ? 'too small' : 'too big'}`});
    if (a[mid] < t) {
      for (let i = lo; i <= mid; i++) dropped.add(i);
      lo = mid + 1;
      steps.push({lo, hi, mid: -1, found: -1, dropped: [...dropped], caption: 'Drop the left half'});
    } else {
      for (let i = mid; i <= hi; i++) dropped.add(i);
      hi = mid - 1;
      steps.push({lo, hi, mid: -1, found: -1, dropped: [...dropped], caption: 'Drop the right half'});
    }
  }
  steps.push({lo, hi, mid: -1, found: -1, dropped: [...dropped], caption: `${fmt(t)} is not in the list (${checks} checks)`});
  return steps;
};

export const linearSearch = ({array: a, target: t}: P): Step[] => {
  const steps: Step[] = [{at: -1, found: -1, caption: `Find ${fmt(t)}: check one by one`}];
  for (let i = 0; i < a.length; i++) {
    if (a[i] === t) {
      steps.push({at: i, found: i, caption: `Found ${fmt(t)} after ${i + 1} check${i ? 's' : ''}`});
      return steps;
    }
    steps.push({at: i, found: -1, caption: `${fmt(a[i])} ≠ ${fmt(t)}, next`});
  }
  steps.push({at: a.length, found: -1, caption: `Not found: all ${a.length} checked`});
  return steps;
};

export const twoPointers = ({array: a, target: t}: P): Step[] => {
  const steps: Step[] = [{l: 0, r: a.length - 1, sum: null, found: false, caption: `Find two numbers that add up to ${fmt(t)}`}];
  let l = 0, r = a.length - 1;
  while (l < r && steps.length < 12) {
    const sum = a[l] + a[r];
    if (sum === t) {
      steps.push({l, r, sum, found: true, caption: `${fmt(a[l])} + ${fmt(a[r])} = ${fmt(t)}: found it`});
      return steps;
    }
    steps.push({l, r, sum, found: false, caption: `${fmt(a[l])} + ${fmt(a[r])} = ${fmt(sum)}: too ${sum < t ? 'small, move left →' : 'big, move right ←'}`});
    if (sum < t) l++;
    else r--;
  }
  steps.push({l, r, sum: null, found: false, caption: `No pair adds up to ${fmt(t)}`});
  return steps;
};

export const slidingWindow = ({array: a, k}: P): Step[] => {
  let sum = a.slice(0, k).reduce((x: number, y: number) => x + y, 0);
  let best = sum, bestAt = 0;
  const steps: Step[] = [{start: 0, sum, best, bestAt, caption: `First ${k}: sum = ${fmt(sum)}`}];
  for (let s = 1; s + k <= a.length; s++) {
    const out = a[s - 1], inn = a[s + k - 1];
    sum = sum - out + inn;
    if (sum > best) (best = sum), (bestAt = s);
    steps.push({start: s, sum, best, bestAt, caption: `Drop ${fmt(out)}, add ${fmt(inn)}: sum ${fmt(sum)}${sum === best && bestAt === s ? ' (new best)' : ''}`});
  }
  steps.push({start: bestAt, sum: best, best, bestAt, final: true, caption: `Best sum ${fmt(best)}, found in one pass`});
  return steps;
};

// ---------------------------------------------------------------- Big-O
export const BIGO: Record<string, {label: string; f: (n: number) => number; at1000: string}> = {
  '1': {label: 'O(1)', f: () => 1, at1000: '1 step'},
  logn: {label: 'O(log n)', f: (n) => Math.log2(Math.max(1, n)), at1000: '~10 steps'},
  n: {label: 'O(n)', f: (n) => n, at1000: '1,000 steps'},
  nlogn: {label: 'O(n log n)', f: (n) => n * Math.log2(Math.max(1, n)), at1000: '~10,000 steps'},
  n2: {label: 'O(n²)', f: (n) => n * n, at1000: '1,000,000 steps'},
};
export const bigO = ({show, focus}: P): Step[] => {
  const steps: Step[] = show.map((k: string, i: number) => ({shown: show.slice(0, i + 1), focus: '', caption: `${BIGO[k].label}: 1,000 items → ${BIGO[k].at1000}`}));
  if (focus) steps.push({shown: show, focus, caption: `${BIGO[focus].label}: 1,000 items → ${BIGO[focus].at1000}`});
  return steps;
};

// ---------------------------------------------------------------- hash map
export const hashOf = (key: string, buckets: number) => {
  let h = 0;
  for (const ch of key.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) % 1000003;
  return h % buckets;
};
export const hashMap = ({keys, buckets, lookup}: P): Step[] => {
  const table: string[][] = Array.from({length: buckets}, () => []);
  const steps: Step[] = [];
  for (const k of keys) {
    const b = hashOf(k, buckets);
    const collision = table[b].length > 0;
    table[b] = [...table[b], k];
    steps.push({table: table.map((x) => [...x]), key: k, bucket: b, mode: 'put', collision, caption: `hash("${k}") → bucket ${b}${collision ? ': collision, chain it' : ''}`});
  }
  const q = lookup || keys[keys.length - 1];
  const b = hashOf(q, buckets);
  const hit = table[b].includes(q);
  steps.push({table: table.map((x) => [...x]), key: q, bucket: b, mode: 'get', hit, caption: hit ? `get("${q}") → bucket ${b} → found, no scanning` : `get("${q}") → bucket ${b} → not there`});
  return steps;
};

// ---------------------------------------------------------------- stack / queue
const container = (lifo: boolean) => ({ops}: P): Step[] => {
  const items: string[] = [];
  const steps: Step[] = [];
  for (const o of ops) {
    if (o.op === 'add') {
      items.push(o.value);
      steps.push({items: [...items], op: 'add', value: o.value, caption: lifo ? `push("${o.value}")` : `enqueue("${o.value}")`});
    } else {
      const v = lifo ? items.pop() : items.shift();
      steps.push({items: [...items], op: 'remove', value: v, caption: lifo ? `pop() → "${v}" (last in, first out)` : `dequeue() → "${v}" (first in, first out)`});
    }
  }
  return steps;
};
export const stack = container(true);
export const queue = container(false);

// ---------------------------------------------------------------- graph BFS / DFS
export const graphSearch = ({nodes, edges, start, mode}: P): Step[] => {
  const adj: Record<string, string[]> = Object.fromEntries(nodes.map((n: string) => [n, []]));
  for (const [a, b] of edges) (adj[a].push(b), adj[b].push(a));
  for (const n of nodes) adj[n].sort((x, y) => nodes.indexOf(x) - nodes.indexOf(y));
  const visited: string[] = [];
  const tree: [string, string][] = [];
  const steps: Step[] = [];
  if (mode === 'dfs') {
    // recursive DFS: the "stack" shown is the path currently being explored
    const seen = new Set<string>();
    const path: string[] = [];
    steps.push({visited: [], current: '', frontier: [], tree: [], caption: `DFS from ${start}: go as deep as possible first`});
    const go = (u: string, from: string) => {
      seen.add(u);
      visited.push(u);
      if (from) tree.push([from, u]);
      path.push(u);
      const deeper = adj[u].some((n) => !seen.has(n));
      steps.push({visited: [...visited], current: u, frontier: [...path], tree: [...tree], caption: `Visit ${u}${deeper ? ', go deeper' : ': dead end, back up'}`});
      for (const n of adj[u]) if (!seen.has(n)) go(n, u);
      path.pop();
    };
    go(start, '');
  } else {
    const q: string[] = [start];
    const seen = new Set<string>([start]);
    steps.push({visited: [], current: '', frontier: [...q], tree: [], caption: `BFS from ${start}: nearest first (queue)`});
    while (q.length) {
      const cur = q.shift() as string;
      visited.push(cur);
      const added: string[] = [];
      for (const n of adj[cur]) if (!seen.has(n)) (seen.add(n), q.push(n), added.push(n), tree.push([cur, n]));
      steps.push({visited: [...visited], current: cur, frontier: [...q], tree: [...tree], caption: `Visit ${cur}${added.length ? `, queue ${added.join(', ')}` : ''}`});
    }
  }
  steps.push({visited: [...visited], current: '', frontier: [], tree: [...tree], final: true, caption: `Order: ${visited.join(' → ')}`});
  return steps;
};

// levels from the start node (used for the layout)
export const bfsLevels = (nodes: string[], edges: [string, string][], start: string) => {
  const lvl: Record<string, number> = {[start]: 0};
  const q = [start];
  while (q.length) {
    const c = q.shift() as string;
    for (const [a, b] of edges) {
      const n = a === c ? b : b === c ? a : null;
      if (n && lvl[n] === undefined) (lvl[n] = lvl[c] + 1), q.push(n);
    }
  }
  return nodes.map((n) => lvl[n] ?? 0);
};

// ---------------------------------------------------------------- heap top-K
export const heapTopK = ({stream, k}: P): Step[] => {
  const h: number[] = [];
  const up = (i: number) => {
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (h[p] <= h[i]) break;
      [h[p], h[i]] = [h[i], h[p]];
      i = p;
    }
  };
  const down = (i: number) => {
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      let m = i;
      if (l < h.length && h[l] < h[m]) m = l;
      if (r < h.length && h[r] < h[m]) m = r;
      if (m === i) break;
      [h[m], h[i]] = [h[i], h[m]];
      i = m;
    }
  };
  const steps: Step[] = [];
  stream.forEach((x: number, i: number) => {
    let action: string, caption: string;
    if (h.length < k) {
      h.push(x);
      up(h.length - 1);
      action = 'add';
      caption = `${fmt(x)}: heap not full, add it`;
    } else if (x > h[0]) {
      const old = h[0];
      h[0] = x;
      down(0);
      action = 'replace';
      caption = `${fmt(x)} > smallest ${fmt(old)}: replace it`;
    } else {
      action = 'skip';
      caption = `${fmt(x)} ≤ smallest ${fmt(h[0])}: skip`;
    }
    steps.push({heap: [...h], at: i, value: x, action, caption});
  });
  steps.push({heap: [...h], at: stream.length, value: null, action: 'done', final: true, caption: `Top ${k}: ${[...h].sort((a, b) => b - a).map(fmt).join(', ')}`});
  return steps;
};

// ---------------------------------------------------------------- architecture
export const architecture = ({nodes, events}: P): Step[] => {
  const label = (id: string) => (nodes.find((n: P) => n.id === id) || {label: id}).label;
  const failed = new Set<string>();
  const stored: Record<string, number> = {};
  const queued: Record<string, string[]> = {};
  const steps: Step[] = [];
  for (const e of events) {
    let caption = e.caption;
    let packet: P | null = null;
    let badge: P | null = null;
    switch (e.type) {
      case 'req':
        packet = {from: e.from, to: e.to, kind: 'req', label: e.label};
        caption ||= `${e.label || 'Request'} → ${label(e.to)}`;
        break;
      case 'res':
        packet = {from: e.from, to: e.to, kind: 'res', label: e.label};
        caption ||= `${e.label || 'Response'} → ${label(e.to)}`;
        break;
      case 'replicate':
        packet = {from: e.from, to: e.to, kind: 'rep', label: e.label || 'copy'};
        caption ||= `${label(e.from)} copies data to ${label(e.to)}`;
        break;
      case 'dequeue': {
        const item = (queued[e.from] || []).shift();
        packet = {from: e.from, to: e.to, kind: 'req', label: e.label || item || 'job'};
        caption ||= `${label(e.to)} takes ${e.label || item || 'the next job'} from ${label(e.from)}`;
        break;
      }
      case 'enqueue':
        queued[e.node] = [...(queued[e.node] || []), e.label || 'job'].slice(-4);
        badge = {node: e.node, kind: 'add', text: e.label || 'job'};
        caption ||= `${e.label || 'Job'} waits in ${label(e.node)}`;
        break;
      case 'hit':
        badge = {node: e.node, kind: 'good', text: e.label || 'HIT'};
        caption ||= `Cache hit: answered from memory`;
        break;
      case 'miss':
        badge = {node: e.node, kind: 'bad', text: e.label || 'MISS'};
        caption ||= `Cache miss: ask the database`;
        break;
      case 'store':
        stored[e.node] = (stored[e.node] || 0) + 1;
        badge = {node: e.node, kind: 'add', text: e.label || 'saved'};
        caption ||= `${label(e.node)} saves ${e.label || 'it'}`;
        break;
      case 'fail':
        failed.add(e.node);
        badge = {node: e.node, kind: 'bad', text: e.label || 'DOWN'};
        caption ||= `${label(e.node)} goes down`;
        break;
      case 'recover':
        failed.delete(e.node);
        badge = {node: e.node, kind: 'good', text: e.label || 'UP'};
        caption ||= `${label(e.node)} is back`;
        break;
      case 'reject':
        badge = {node: e.node, kind: 'bad', text: e.label || 'REJECTED'};
        caption ||= `${label(e.node)} rejects it${e.label ? ': ' + e.label : ''}`;
        break;
      default:
        badge = {node: e.node, kind: 'note', text: e.label || ''};
        caption ||= e.label || label(e.node);
    }
    steps.push({
      packet,
      badge,
      active: packet ? [packet.from, packet.to] : badge ? [badge.node] : [],
      failed: [...failed],
      stored: {...stored},
      queued: Object.fromEntries(Object.entries(queued).map(([k, v]) => [k, [...v]])),
      on: e.on || '',
      event: e.type,
      caption,
    });
  }
  return steps;
};

// layered layout: longest path from the sources along link direction (back edges ignored)
export const archLayers = (nodes: P[], links: [string, string][]) => {
  const ids = nodes.map((n) => n.id);
  const out: Record<string, string[]> = Object.fromEntries(ids.map((i) => [i, []]));
  const indeg: Record<string, number> = Object.fromEntries(ids.map((i) => [i, 0]));
  // drop edges that close a cycle (DFS order)
  const state: Record<string, number> = {};
  const keep: [string, string][] = [];
  const dfs = (u: string) => {
    state[u] = 1;
    for (const [a, b] of links) {
      if (a !== u) continue;
      if (state[b] === 1) continue;
      keep.push([a, b]);
      if (!state[b]) dfs(b);
    }
    state[u] = 2;
  };
  for (const i of ids) if (!state[i]) dfs(i);
  for (const [a, b] of keep) (out[a].push(b), indeg[b]++);
  const layer: Record<string, number> = {};
  const order = ids.filter((i) => indeg[i] === 0);
  for (const i of ids) layer[i] = 0;
  const q = [...order];
  const deg = {...indeg};
  while (q.length) {
    const u = q.shift() as string;
    for (const v of out[u]) {
      layer[v] = Math.max(layer[v], layer[u] + 1);
      if (--deg[v] === 0) q.push(v);
    }
  }
  return layer;
};

// ---------------------------------------------------------------- token bucket
export const rateLimiter = ({capacity, refill, requests}: P): Step[] => {
  let tokens = capacity, served = 0, rejected = 0, sent = 0;
  const steps: Step[] = [{tokens, req: 0, result: '', served, rejected, caption: `Bucket holds ${capacity} tokens, 1 per request`}];
  const burst = Math.min(requests, capacity + 2);
  const one = () => {
    sent++;
    if (tokens > 0) {
      tokens--;
      served++;
      steps.push({tokens, req: sent, result: 'ok', served, rejected, caption: `Request ${sent}: token used → 200 OK`});
    } else {
      rejected++;
      steps.push({tokens, req: sent, result: 'reject', served, rejected, caption: `Request ${sent}: bucket empty → 429 Too Many Requests`});
    }
  };
  for (let i = 0; i < burst; i++) one();
  while (sent < requests) {
    tokens = Math.min(capacity, tokens + refill);
    steps.push({tokens, req: sent, result: 'refill', served, rejected, caption: `A moment later: +${refill} token${refill > 1 ? 's' : ''}`});
    for (let i = 0; i < refill + 1 && sent < requests; i++) one();
  }
  return steps;
};

// ---------------------------------------------------------------- database index
const NAMES = ['aarav', 'maya', 'li.wei', 'sofia', 'omar', 'zoe', 'kenji', 'priya', 'lucas', 'amara', 'noah', 'ines'];
export const dbRows = (column: string, target: string) => {
  const isEmail = /mail/i.test(column);
  const rows = NAMES.slice(0, 10).map((n, i) => (isEmail ? `${n}@mail.com` : column.toLowerCase().includes('id') ? String(1040 + i * 7) : n));
  const at = 7;
  if (target) rows[at] = target;
  return {rows, at, target: rows[at]};
};
export const dbIndex = ({column, target}: P): Step[] => {
  const {rows, at} = dbRows(column, target);
  return [
    {phase: 'table', caption: `Find ${column} = ${rows[at]}`},
    {phase: 'scan', caption: `No index: check every row (${at + 1} checks here, millions in real life)`},
    {phase: 'index', caption: `Index: a sorted tree of ${column} values`},
    {phase: 'seek', caption: `3 hops down the tree, straight to the row`},
  ];
};

export const SIMS: Record<string, (p: P) => Step[]> = {
  'algo.binarySearch': binarySearch,
  'algo.linearSearch': linearSearch,
  'algo.twoPointers': twoPointers,
  'algo.slidingWindow': slidingWindow,
  'algo.bigO': bigO,
  'ds.hashMap': hashMap,
  'ds.stack': stack,
  'ds.queue': queue,
  'algo.graphSearch': graphSearch,
  'ds.heapTopK': heapTopK,
  'sys.architecture': architecture,
  'sys.rateLimiter': rateLimiter,
  'sys.dbIndex': dbIndex,
};

/** A name for each step, so a beat can say "jump to the first 429" instead of counting steps. Names per component
 *  are listed in spec.ts (BEAT_TAGS) and must match these. */
export const STEP_TAGS: Record<string, (s: Step) => string> = {
  'algo.binarySearch': (s) => (s.found >= 0 ? 'found' : s.mid >= 0 ? 'compare' : 'drop'),
  'algo.linearSearch': (s) => (s.found >= 0 ? 'found' : 'check'),
  'algo.twoPointers': (s) => (s.found ? 'found' : 'move'),
  'algo.slidingWindow': (s) => (s.final ? 'result' : s.bestAt === s.start && s.sum === s.best ? 'best' : 'slide'),
  'algo.bigO': (s) => (s.focus ? 'focus' : s.shown[s.shown.length - 1]),
  'ds.hashMap': (s) => (s.mode === 'get' ? 'lookup' : s.collision ? 'collision' : 'put'),
  'ds.stack': (s) => (s.op === 'add' ? 'push' : 'pop'),
  'ds.queue': (s) => (s.op === 'add' ? 'enqueue' : 'dequeue'),
  'algo.graphSearch': (s) => (s.final ? 'done' : s.current ? 'visit' : 'begin'),
  'ds.heapTopK': (s) => s.action,
  'sys.architecture': (s) => s.event,
  'sys.rateLimiter': (s) => s.result || 'begin',
  'sys.dbIndex': (s) => s.phase,
};

Object.assign(SIMS, SIMS2, SIMS3, SIMS4);
Object.assign(STEP_TAGS, STEP_TAGS2, STEP_TAGS3, STEP_TAGS4);
