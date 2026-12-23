// Visual spec: the "what to animate" part of a scene, written by the visual-director LLM.
// This file is shared by the render server (input cleaning, plain Node with type stripping) and the
// Remotion components, so it must stay self-contained: only erasable TypeScript, and only imports of other
// self-contained files written with their .ts extension (Node needs it).
import {trace} from './mini.ts';
import {ACTIONS, HOLD, PLACES, SHOTS, WHO, choose} from './toon/cast.ts';
import {A_ACTIONS, A_PLACES, A_SHOTS, A_WHO, chooseA} from './anime/cast.ts';
import {areaOf, country, pack, stretch} from './geo/geo.ts';
//
// Rule: the LLM chooses WHAT to show and gives the inputs (an array, a target, a diagram).
// Code computes every step (see sims.ts), so an algorithm animation is correct by construction.
// Anything invalid is repaired or dropped; a dropped visual makes the scene render as its normal layout type.

/** do: 'start' (first step), 'step' (next step), 'end' (last step) or a step name from BEAT_TAGS (next step with that name). */
export type Beat = {on: string; do: string};
export type Camera = 'push' | 'static' | 'focus';
export type VisualSpec = {component: string; props: Record<string, any>; beats: Beat[]; camera: Camera};

type Props = Record<string, any>;

// ---------- small sanitizers ----------
const num = (v: unknown): number => {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) return Number(v);
  return Number.NaN;
};
const int = (v: unknown, min: number, max: number, dflt: number) => {
  const n = Math.round(num(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt;
};
const txt = (v: unknown, n: number) =>
  typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[<>{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, n) : '';
const nums = (v: unknown, max: number) =>
  Array.isArray(v)
    ? v.map(num).filter((x) => Number.isFinite(x) && Math.abs(x) <= 99999).map((x) => Math.round(x * 100) / 100).slice(0, max)
    : [];
const uniqSorted = (a: number[]) => [...new Set(a)].sort((x, y) => x - y);

/** One emoji, or '' (the text around it is dropped). */
export const emoji = (v: unknown): string =>
  typeof v === 'string' ? (/\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*/u.exec(v.slice(0, 40)) || [''])[0] : '';

// ---------- components ----------
// For each: a one-line description (used to build the visual-director prompt) and a normalizer.
type Def = {doc: string; normalize: (p: Props) => Props | null};

const searchArray = (p: Props, sorted: boolean) => {
  let array = nums(p.array, 12);
  if (sorted) array = uniqSorted(array);
  const target = num(p.target);
  if (array.length < 4 || !Number.isFinite(target)) return null;
  return {array, target};
};

const parseOps = (raw: unknown, add: string[], remove: string[]) => {
  const ops: {op: 'add' | 'remove'; value?: string}[] = [];
  let size = 0;
  for (const o of Array.isArray(raw) ? raw.slice(0, 10) : []) {
    let op = '';
    let value = '';
    if (typeof o === 'string') {
      const m = /^\s*([a-z]+)\s*\(?\s*["']?([^"')]*)["']?\s*\)?\s*$/i.exec(o);
      if (m) [op, value] = [m[1].toLowerCase(), m[2]];
    } else if (o && typeof o === 'object') {
      const k = Object.keys(o)[0] || '';
      op = k.toLowerCase();
      value = typeof (o as Props)[k] === 'boolean' ? '' : String((o as Props)[k] ?? '');
      if (op === 'op') [op, value] = [String((o as Props).op).toLowerCase(), String((o as Props).value ?? '')];
    }
    if (add.includes(op) && txt(value, 12)) {
      if (size >= 6) continue;
      ops.push({op: 'add', value: txt(value, 12)});
      size++;
    } else if (remove.includes(op) && size > 0) {
      ops.push({op: 'remove'});
      size--;
    }
  }
  return ops.slice(0, 8);
};

export const NODE_KINDS = ['client', 'user', 'cdn', 'gateway', 'lb', 'service', 'cache', 'db', 'replica', 'queue', 'worker', 'auth', 'shard', 'external', 'llm', 'vector', 'doc', 'dns'] as const;
// Common names a model may use instead of the kind names above.
const KIND_ALIASES: Record<string, string> = {
  server: 'service', api: 'service', app: 'service', backend: 'service', microservice: 'service',
  database: 'db', sql: 'db', postgres: 'db', mysql: 'db', storage: 'db', redis: 'cache', memcached: 'cache',
  loadbalancer: 'lb', balancer: 'lb', apigateway: 'gateway', browser: 'client', phone: 'client', mobile: 'client', users: 'user',
  kafka: 'queue', broker: 'queue', messagequeue: 'queue', consumer: 'worker', job: 'worker', thirdparty: 'external', partition: 'shard',
  model: 'llm', ai: 'llm', gpt: 'llm', claude: 'llm', embedding: 'vector', embeddings: 'vector', vectordb: 'vector', vectorstore: 'vector', index: 'vector',
  document: 'doc', docs: 'doc', documents: 'doc', file: 'doc', pdf: 'doc', resolver: 'dns', prompt: 'client',
};
const EVENT_TYPES = ['req', 'res', 'hit', 'miss', 'store', 'fail', 'recover', 'enqueue', 'dequeue', 'replicate', 'reject', 'note'] as const;

const architecture = (p: Props): Props | null => {
  const nodes: {id: string; kind: string; label: string}[] = [];
  for (const n of Array.isArray(p.nodes) ? p.nodes.slice(0, 7) : []) {
    const id = txt(n && typeof n === 'object' ? n.id ?? n.label : n, 16).toLowerCase().replace(/\s+/g, '_');
    if (!id || nodes.some((x) => x.id === id)) continue;
    const raw = txt(n && n.kind, 16).toLowerCase().replace(/[^a-z]/g, '');
    const kind = KIND_ALIASES[raw] || raw;
    nodes.push({id, kind: (NODE_KINDS as readonly string[]).includes(kind) ? kind : 'service', label: txt(n && (n.label ?? n.id), 16) || id});
  }
  if (nodes.length < 2) return null;
  const has = (id: string) => nodes.some((n) => n.id === id);
  const key = (v: unknown) => txt(v, 16).toLowerCase().replace(/\s+/g, '_');
  const links: [string, string][] = [];
  for (const l of Array.isArray(p.links) ? p.links.slice(0, 10) : []) {
    const [a, b] = Array.isArray(l) ? l.map(key) : [key(l && l.from), key(l && l.to)];
    if (has(a) && has(b) && a !== b && !links.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) links.push([a, b]);
  }
  if (!links.length) return null;
  const linked = (a: string, b: string) => links.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const events: Props[] = [];
  for (const e of Array.isArray(p.events) ? p.events.slice(0, 10) : []) {
    if (!e || typeof e !== 'object') continue;
    const type = txt(e.type, 10).toLowerCase();
    if (!(EVENT_TYPES as readonly string[]).includes(type)) continue;
    const ev: Props = {type, label: txt(e.label, 14), caption: txt(e.caption, 60), on: txt(e.on, 40)};
    if (['req', 'res', 'replicate', 'dequeue'].includes(type) && (type !== 'dequeue' || e.to)) {
      const from = key(e.from ?? e.node), to = key(e.to);
      if (!has(from) || !has(to) || !linked(from, to)) continue;
      Object.assign(ev, {from, to});
    } else {
      const node = key(e.node ?? e.at ?? e.to ?? e.from);
      if (!has(node)) continue;
      ev.node = node;
      if (type === 'note' && !ev.caption) ev.caption = txt(e.text, 60);
    }
    events.push(ev);
  }
  if (!events.length) return null;
  return {nodes, links, events, title: txt(p.title, 30)};
};


// ---------- AI / programming / story helpers ----------
const words = (v: unknown, max: number, len: number) =>
  (Array.isArray(v) ? v : typeof v === 'string' ? v.split(/\s+/) : []).map((x: unknown) => txt(x, len)).filter(Boolean).slice(0, max) as string[];

const SUFFIXES = ['ization', 'ation', 'tion', 'ness', 'ment', 'able', 'ing', 'est', 'ers', 'ed', 'er', 'ly', 's'];
/** Illustrative tokenizer (real ones differ per model): words keep a leading space, long words split into pieces. */
export const splitTokens = (text: string): string[] => {
  const out: string[] = [];
  for (const m of text.matchAll(/(\s?)([A-Za-z]+|\d+|[^\sA-Za-z\d])/g)) {
    const [, sp, w] = m;
    if (/^[A-Za-z]+$/.test(w) && w.length > 9) {
      const suf = SUFFIXES.find((x) => w.toLowerCase().endsWith(x) && w.length - x.length >= 4);
      const stem = suf ? w.slice(0, w.length - suf.length) : w;
      const pieces = stem.length > 9 ? [stem.slice(0, Math.ceil(stem.length / 2)), stem.slice(Math.ceil(stem.length / 2))] : [stem];
      if (suf) pieces.push(w.slice(w.length - suf.length));
      pieces[0] = sp + pieces[0];
      out.push(...pieces);
    } else if (/^\d{4,}$/.test(w)) {
      for (let i = 0; i < w.length; i += 3) out.push((i ? '' : sp) + w.slice(i, i + 3));
    } else out.push(sp + w);
  }
  return out;
};

export const PROPS = ['user', 'phone', 'laptop', 'server', 'database', 'shop', 'warehouse', 'home', 'bank', 'cloud', 'globe', 'office', 'card', 'document', 'robot', 'lock'] as const;
export const MOVERS = ['parcel', 'truck', 'train', 'car', 'plane', 'packet', 'letter', 'coin', 'person'] as const;
const PROP_ALIASES: Record<string, string> = {
  store: 'shop', seller: 'shop', restaurant: 'shop', house: 'home', door: 'home', customer: 'user', person: 'user', people: 'user', you: 'user',
  computer: 'laptop', pc: 'laptop', browser: 'laptop', mobile: 'phone', app: 'phone', datacenter: 'server', backend: 'server', api: 'server',
  db: 'database', storage: 'database', company: 'office', building: 'office', payment: 'card', wallet: 'card', file: 'document', pdf: 'document',
  internet: 'globe', web: 'globe', ai: 'robot', llm: 'robot', model: 'robot', chatbot: 'robot', security: 'lock', vault: 'lock', depot: 'warehouse',
};
const MOVER_ALIASES: Record<string, string> = {package: 'parcel', box: 'parcel', order: 'parcel', van: 'truck', lorry: 'truck', delivery: 'truck', airplane: 'plane', flight: 'plane',
  request: 'packet', data: 'packet', message: 'letter', email: 'letter', mail: 'letter', money: 'coin', payment: 'coin', user: 'person', courier: 'person', bus: 'car', taxi: 'car'};
const pick = (v: unknown, list: readonly string[], alias: Record<string, string>, dflt: string) => {
  const k = txt(v, 20).toLowerCase().replace(/[^a-z]/g, '');
  const a = alias[k] || alias[k.replace(/s$/, '')] || k.replace(/s$/, '');
  return list.includes(k) ? k : list.includes(a) ? a : dflt;
};

const parseCalls = (raw: unknown) => {
  const calls: {op: 'call' | 'return'; name?: string; value?: string}[] = [];
  let depth = 0;
  for (const c of Array.isArray(raw) ? raw.slice(0, 14) : []) {
    const str = typeof c === 'string' ? c : c && typeof c === 'object' ? (c.call ? 'call ' + c.call : c.return !== undefined ? 'return ' + c.return : String(c.op || '') + ' ' + String(c.name || c.value || '')) : '';
    const m = /^\s*return\b\s*(.*)$/i.exec(str);
    if (m) {
      if (depth > 0) (calls.push({op: 'return', value: txt(m[1], 12)}), depth--);
    } else {
      const name = txt(str.replace(/^\s*call\s+/i, ''), 18);
      if (name && depth < 6) (calls.push({op: 'call', name: /\)$/.test(name) ? name : name + '()'}), depth++);
    }
  }
  return calls.slice(0, 12);
};

const parseEvents = (raw: unknown) => {
  const out: {type: 'log' | 'timeout' | 'promise'; text: string}[] = [];
  for (const c of Array.isArray(raw) ? raw.slice(0, 8) : []) {
    let type = '', text = '';
    if (typeof c === 'string') {
      type = /setTimeout|setInterval|setImmediate/.test(c) ? 'timeout' : /Promise|\.then|queueMicrotask|await/.test(c) ? 'promise' : /log|print/.test(c) ? 'log' : '';
      text = (/["'`]([^"'`]{1,12})["'`]/.exec(c) || [])[1] || '';
    } else if (c && typeof c === 'object') {
      const t = String(c.type || c.kind || '').toLowerCase();
      type = /timeout|task|macro/.test(t) ? 'timeout' : /promise|micro|then|await/.test(t) ? 'promise' : /log|sync|print/.test(t) ? 'log' : '';
      text = txt(c.text ?? c.label ?? c.value, 12);
    }
    if (type && text) out.push({type: type as 'log', text});
  }
  return out.slice(0, 6);
};

export const COMPONENTS: Record<string, Def> = {
  'algo.binarySearch': {
    doc: 'Binary search on a sorted array: left/right/middle pointers, comparisons, halves dropped. props {array: 4-12 numbers, target: number}',
    normalize: (p) => searchArray(p, true),
  },
  'algo.linearSearch': {
    doc: 'Linear search: checks elements one by one (good as the "slow way" before a faster idea). props {array: 4-12 numbers, target: number}',
    normalize: (p) => searchArray(p, false),
  },
  'algo.twoPointers': {
    doc: 'Two pointers on a sorted array finding a pair that adds up to target. props {array: 4-12 numbers, target: number}',
    normalize: (p) => {
      const r = searchArray(p, true);
      return r && r.array.length >= 4 ? r : null;
    },
  },
  'algo.slidingWindow': {
    doc: 'Sliding window: best (max) sum of k consecutive elements, window slides and the sum updates. props {array: 5-12 numbers, k: 2-5}',
    normalize: (p) => {
      const array = nums(p.array, 12);
      if (array.length < 5) return null;
      return {array, k: int(p.k, 2, Math.min(5, array.length - 1), 3)};
    },
  },
  'algo.bigO': {
    doc: 'Big-O growth chart: how steps grow with input size for O(1), O(log n), O(n), O(n log n), O(n^2). props {show?: subset of ["1","logn","n","nlogn","n2"], focus?: one of them}',
    normalize: (p) => {
      const all = ['1', 'logn', 'n', 'nlogn', 'n2'];
      const k = (v: unknown) => String(v ?? '').toLowerCase().replace(/²/g, '2').replace(/[^a-z0-9]/g, '').replace(/^o/, '').replace(/^n\^?2$|^nsquared$/, 'n2').replace(/^log2?n$/, 'logn');
      let show = Array.isArray(p.show) ? p.show.map(k).filter((x: string) => all.includes(x)) : [];
      show = all.filter((x) => show.includes(x));
      if (show.length < 2) show = all;
      const focus = all.includes(k(p.focus)) ? k(p.focus) : '';
      return {show, focus};
    },
  },
  'ds.hashMap': {
    doc: 'Hash map: keys go through a hash function into buckets (collisions chain), then a lookup jumps straight to one bucket. props {keys: 2-5 short strings, buckets?: 4-8, lookup?: a key}',
    normalize: (p) => {
      const keys = [...new Set((Array.isArray(p.keys) ? p.keys : []).map((k: unknown) => txt(typeof k === 'object' && k ? (k as Props).key : k, 12)).filter(Boolean))].slice(0, 5);
      if (keys.length < 2) return null;
      return {keys, buckets: int(p.buckets, 4, 8, 6), lookup: txt(p.lookup, 12)};
    },
  },
  'ds.stack': {
    doc: 'Stack (last in, first out) with push/pop operations, e.g. undo history or function calls. props {ops: 2-8 items like "push A" / "pop", title?: short label}',
    normalize: (p) => {
      const ops = parseOps(p.ops, ['push', 'add'], ['pop', 'remove']);
      return ops.length >= 2 ? {ops, title: txt(p.title, 22)} : null;
    },
  },
  'ds.queue': {
    doc: 'Queue (first in, first out) with enqueue/dequeue, e.g. a print queue or tasks waiting. props {ops: 2-8 items like "enqueue A" / "dequeue", title?: short label}',
    normalize: (p) => {
      const ops = parseOps(p.ops, ['enqueue', 'push', 'add'], ['dequeue', 'pop', 'remove']);
      return ops.length >= 2 ? {ops, title: txt(p.title, 22)} : null;
    },
  },
  'algo.graphSearch': {
    doc: 'Graph traversal (BFS level by level with a queue, or DFS deep first with a stack), visited nodes light up. props {nodes: 4-8 short labels, edges: [[a,b],...] using labels, start: label, mode: "bfs"|"dfs"}',
    normalize: (p) => {
      const nodes = [...new Set((Array.isArray(p.nodes) ? p.nodes : []).map((n: unknown) => txt(n, 10)).filter(Boolean))].slice(0, 8) as string[];
      if (nodes.length < 4) return null;
      const id = (v: unknown) => (typeof v === 'number' && nodes[v] ? nodes[v] : nodes.find((n) => n.toLowerCase() === txt(v, 10).toLowerCase()));
      const edges: [string, string][] = [];
      for (const e of Array.isArray(p.edges) ? p.edges.slice(0, 14) : []) {
        if (!Array.isArray(e) || e.length < 2) continue;
        const a = id(e[0]), b = id(e[1]);
        if (a && b && a !== b && !edges.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) edges.push([a, b]);
      }
      const start = id(p.start) || nodes[0];
      // keep only nodes reachable from start
      const seen = new Set([start]);
      for (let grew = true; grew; ) {
        grew = false;
        for (const [a, b] of edges) if (seen.has(a) !== seen.has(b)) (seen.add(seen.has(a) ? b : a), (grew = true));
      }
      if (seen.size < 4) return null;
      return {
        nodes: nodes.filter((n) => seen.has(n)),
        edges: edges.filter(([a]) => seen.has(a)),
        start,
        mode: String(p.mode).toLowerCase() === 'dfs' ? 'dfs' : 'bfs',
      };
    },
  },
  'ds.heapTopK': {
    doc: 'Min-heap keeping the top K of a stream: each number is added, replaces the smallest, or is skipped. props {stream: 5-10 numbers, k: 2-4}',
    normalize: (p) => {
      const stream = nums(p.stream ?? p.array, 10);
      if (stream.length < 5) return null;
      return {stream, k: int(p.k, 2, Math.min(4, stream.length - 1), 3)};
    },
  },
  'sys.architecture': {
    doc:
      'System diagram with animated requests. props {nodes: 2-7 {id, kind, label}, links: [[fromId,toId],...] (request direction), events: 1-10 steps in order}. ' +
      'kinds: client, user, cdn, gateway, lb, service, cache, db, replica, queue, worker, auth, shard, external, llm, vector (vector DB), doc (documents), dns. ' +
      'events: {type:"req"|"res"|"replicate", from, to, label?} (only along links), {type:"dequeue", from(queue), to}, ' +
      '{type:"hit"|"miss"|"store"|"fail"|"recover"|"enqueue"|"reject"|"note", node, label?}. Any event may add on: "<narration words>" and caption: "<short text>"',
    normalize: architecture,
  },
  'sys.rateLimiter': {
    doc: 'Token bucket rate limiter: a burst of requests uses up the tokens, extra ones get 429, tokens refill over time. props {capacity?: 2-6, refill?: 1-3 tokens per tick, requests?: 6-12}',
    normalize: (p) => ({capacity: int(p.capacity, 2, 6, 4), refill: int(p.refill, 1, 3, 2), requests: int(p.requests, 6, 12, 9)}),
  },
  'sys.dbIndex': {
    doc: 'Database index: a full table scan checks rows one by one, then an index (B-tree) jumps to the row in a few hops. props {table?: name, column?: name, target?: a value to find}',
    normalize: (p) => ({table: txt(p.table, 14) || 'users', column: txt(p.column, 14) || 'email', target: txt(p.target, 22)}),
  },

  'ai.tokenizer': {
    doc: 'How an LLM reads text: the sentence splits into tokens (word pieces), each becomes a number, then the count. Illustrative split. props {text: a short sentence, max 48 characters}',
    normalize: (p) => {
      let text = txt(p.text ?? p.sentence, 48);
      if (text.length < 3) return null;
      let tokens = splitTokens(text);
      while (tokens.length > 14) (text = text.replace(/\s*\S+$/, '')), (tokens = splitTokens(text));
      return tokens.length >= 2 ? {text, tokens} : null;
    },
  },
  'ai.embeddings': {
    doc: 'Embeddings / vector search: words become points, similar meanings cluster, a query point finds its nearest neighbours. props {groups: 2-4 {label, items: 2-4 short words}, query: a word, near: the label of the group the query belongs to}',
    normalize: (p) => {
      const seen = new Set<string>();
      const groups = (Array.isArray(p.groups) ? p.groups.slice(0, 4) : [])
        .map((g: Props) => ({label: txt(g && g.label, 12), items: words(g && g.items, 4, 10).filter((w) => !seen.has(w.toLowerCase()) && (seen.add(w.toLowerCase()), true))}))
        .filter((g: Props) => g.label && g.items.length >= 2);
      const query = txt(p.query, 12);
      if (groups.length < 2 || !query) return null;
      const near = groups.find((g: Props) => g.label.toLowerCase() === txt(p.near, 12).toLowerCase())?.label || groups[0].label;
      return {groups, query, near};
    },
  },
  'ai.contextWindow': {
    doc: 'Context window: tokens stream in, the model only sees the last N, older ones fall out and are forgotten. props {text: 6-16 words (or tokens: [...]), size: 3-8}',
    normalize: (p) => {
      const tokens = words(p.tokens ?? p.text, 16, 10);
      if (tokens.length < 5) return null;
      return {tokens, size: int(p.size, 3, Math.min(8, tokens.length - 1), Math.min(5, tokens.length - 2))};
    },
  },
  'ai.temperature': {
    doc: 'Temperature: next-token probabilities for a prompt; low temperature = one safe choice, high = flatter odds and surprising picks. props {prompt: text that ends before the next word, options: 2-5 {token, prob (0-1)}, temps?: 1-4 values 0.1-2}',
    normalize: (p) => {
      const prompt = txt(p.prompt, 40);
      const raw = (Array.isArray(p.options) ? p.options.slice(0, 5) : []).map((o: unknown, k: number) => {
        const token = txt(o && typeof o === 'object' ? (o as Props).token ?? (o as Props).text : o, 10);
        let pr = num(o && typeof o === 'object' ? (o as Props).prob ?? (o as Props).p : NaN);
        if (pr > 1) pr /= 100;
        const sc = num(o && typeof o === 'object' ? (o as Props).score ?? (o as Props).logit : NaN);
        return {token, score: Number.isFinite(sc) ? sc : pr > 0 ? Math.log(pr) : 2.5 - k * 1.1};
      }).filter((o: Props) => o.token);
      if (!prompt || raw.length < 2) return null;
      let temps = nums(p.temps ?? p.temperatures, 4).map((t) => Math.min(2, Math.max(0.1, t)));
      if (!temps.length) temps = [0.2, 1, 1.8];
      return {prompt, options: raw, temps};
    },
  },
  'ai.neuralNet': {
    doc: 'Neural network forward pass: inputs light up layer by layer until one output wins (illustrative weights). props {layers?: 2-5 sizes 1-6 like [3,4,4,2], inputs?: labels for the first layer, outputs: labels for the last layer, winner: the output that wins}',
    normalize: (p) => {
      let layers = nums(p.layers, 5).map((x) => Math.min(6, Math.max(1, Math.round(x))));
      const outputs0 = words(p.outputs, 6, 10);
      if (layers.length < 2) layers = [3, 4, 4, Math.max(2, Math.min(4, outputs0.length || 2))];
      const inputs = Array.from({length: layers[0]}, (_, k) => words(p.inputs, 6, 10)[k] || '');
      const outputs = Array.from({length: layers[layers.length - 1]}, (_, k) => outputs0[k] || '');
      const w = typeof p.winner === 'number' ? Math.round(p.winner) : outputs.findIndex((o) => o && o.toLowerCase() === txt(p.winner, 10).toLowerCase());
      return {layers, inputs, outputs, winner: w >= 0 && w < outputs.length ? w : 0};
    },
  },
  'prog.codeTrace': {
    doc: 'Runs a short code snippet line by line: the current line lights up, variables update, output prints. Supported (one statement per line): variables, + - * / % //, if/else if/elif/else, for (classic or for-of / for in range or list), while, break, arrays with [i], length/len, push/append, console.log/print, Math.max/min, max/min. No functions or imports. props {code: 3-12 lines, max 46 characters each, lang: "js"|"python"}',
    normalize: (p) => {
      const code = String(p.code ?? '').replace(/\r/g, '').split('\n').slice(0, 12).map((l) => l.replace(/\s+$/, '').slice(0, 46)).join('\n').trim();
      if (!code || code.split('\n').length < 2) return null;
      const lang = /^py/i.test(String(p.lang || '')) ? 'python' : /^(js|javascript|ts|typescript)$/i.test(String(p.lang || '')) ? 'js' : undefined;
      try {
        const r = trace(code, lang, 2000);
        if (!r.finished || r.steps.length < 3) return null;
        return {code, lang: r.lang};
      } catch {
        return null;
      }
    },
  },
  'prog.callStack': {
    doc: 'Call stack: frames pile up as functions call each other, then pop off as they return (recursion). props {fn: "factorial" (n 2-5) | "fib" (n 2-4) | "custom", n?, calls?: for custom, 2-12 items like "main()", "getUser(42)", "return user"}',
    normalize: (p) => {
      const fn = /fact/i.test(String(p.fn ?? p.program ?? '')) ? 'factorial' : /fib/i.test(String(p.fn ?? p.program ?? '')) ? 'fib' : 'custom';
      if (fn === 'factorial') return {fn, n: int(p.n, 2, 5, 4), calls: []};
      if (fn === 'fib') return {fn, n: int(p.n, 2, 4, 4), calls: []};
      const calls = parseCalls(p.calls ?? p.ops);
      return calls.length >= 2 ? {fn, n: 0, calls} : null;
    },
  },
  'prog.eventLoop': {
    doc: 'JavaScript event loop: synchronous logs run first, Promise callbacks (microtasks) next, setTimeout callbacks (tasks) last. The output order is computed. props {code: 2-6 items in source order, each {type: "log"|"promise"|"timeout", text: what it prints}}',
    normalize: (p) => {
      const code = parseEvents(p.code ?? p.items ?? p.lines ?? p.steps);
      return code.length >= 2 ? {code} : null;
    },
  },
  'story.journey': {
    doc: 'Real-world story: something travels between 2-4 places (an order from shop to warehouse to home, a payment from phone to bank). Use for the use case. props {stops: 2-4 {prop, label}, mover: what travels, legs?: one short caption per move}. props: user, phone, laptop, server, database, shop, warehouse, home, bank, cloud, globe, office, card, document, robot, lock. movers: parcel, truck, train, car, plane, packet, letter, coin, person',
    normalize: (p) => {
      const stops = (Array.isArray(p.stops) ? p.stops.slice(0, 4) : [])
        .map((st: unknown) => {
          const o = (st && typeof st === 'object' ? st : {prop: st, label: st}) as Props;
          return {prop: pick(o.prop ?? o.kind ?? o.label, PROPS, PROP_ALIASES, 'office'), label: txt(o.label ?? o.prop, 14)};
        })
        .filter((x: Props) => x.label);
      if (stops.length < 2) return null;
      const legs = Array.from({length: stops.length - 1}, (_, k) => txt(Array.isArray(p.legs) ? p.legs[k] : '', 40));
      return {stops, mover: pick(p.mover, MOVERS, MOVER_ALIASES, 'parcel'), legs};
    },
  },
  'toon.scene': {
    doc: `Full-screen 3D cartoon: 1-2 people act out what the narration says, in a place. props {place: ${PLACES.join('|')}, people: 1-2 {who: ${WHO.join('|')}, hold?: ${HOLD.join('|')}}, actions: 1-5 {by: 0 or 1 (which person), do: ${ACTIONS.join('|')}, on: 1-3 consecutive words copied exactly from the narration where it happens, show?: ONE emoji for a thought bubble}, shot: ${SHOTS.join('|')}}. enter = walks in, use = uses the held object, work = hammers or builds, talk = speaks. Put "enter" first for a person who arrives. No beats needed; each action has its own "on"`,
    normalize: (p) => {
      const place = choose(p.place, PLACES);
      const people = (Array.isArray(p.people) ? p.people.slice(0, 2) : []).map((x: unknown) => {
        const o = (x && typeof x === 'object' ? x : {who: x}) as Props;
        return {who: choose(o.who, WHO), hold: choose(o.hold, HOLD)};
      });
      if (!place || !people.length || people.some((x: Props) => !x.who)) return null;
      const actions = (Array.isArray(p.actions) ? p.actions.slice(0, 5) : [])
        .map((a: Props) => ({by: int(a && a.by, 0, people.length - 1, 0), do: choose(a && a.do, ACTIONS), on: txt(a && a.on, 40), show: emoji(a && a.show)}))
        .filter((a: Props) => a.do);
      if (!actions.length) actions.push({by: 0, do: 'talk', on: '', show: ''});
      return {place, people, actions, shot: choose(p.shot, SHOTS) || 'follow'};
    },
  },
  'anime.scene': {
    doc: `Full-screen 3D anime scene: 1-2 characters act out the narration with real facial expressions; the speaking character's lips follow the voiceover. props {place: ${A_PLACES.join('|')}, people: 1-2 {who: ${A_WHO.join('|')}}, actions: 1-5 {by: 0 or 1 (which person), do: ${A_ACTIONS.join('|')}, on: 1-3 consecutive words copied exactly from the narration where it happens, show?: ONE emoji, or a short label of max 8 characters such as 404 or O(1), in a bubble}, shot: ${A_SHOTS.join('|')}}. dev = the channel's host in a blue hoodie, senior = expert woman, coworker = office man, user = customer, hacker = dark hoodie. talk/point = explains to the viewer, type = sits coding at a desk (only with one person), idea = eureka, shock/panic/facepalm = something breaks, cheer = it works. The first action starts at once. No beats needed`,
    normalize: (p) => {
      const place = chooseA(p.place, A_PLACES);
      const people = (Array.isArray(p.people) ? p.people.slice(0, 2) : []).map((x: unknown) => ({who: chooseA(x && typeof x === 'object' ? (x as Props).who : x, A_WHO)}));
      if (!place || !people.length || people.some((x: Props) => !x.who)) return null;
      const actions = (Array.isArray(p.actions) ? p.actions.slice(0, 5) : [])
        .map((a: Props) => ({by: int(a && a.by, 0, people.length - 1, 0), do: chooseA(a && a.do, A_ACTIONS), on: txt(a && a.on, 40), show: emoji(a && a.show) || txt(a && a.show, 8)}))
        .map((a: Props) => (a.do === 'type' && people.length > 1 ? {...a, do: 'phone'} : a))
        .filter((a: Props) => a.do);
      if (!actions.length) actions.push({by: 0, do: 'talk', on: '', show: ''});
      return {place, people, actions, shot: chooseA(p.shot, A_SHOTS) || 'mid'};
    },
  },
  'story.evolution': {
    doc: 'How a thing changed over time, or how raw material becomes a product: 3-6 stages shown one after another, each a big picture with an optional date. props {stages: 3-6 {icon: ONE emoji that shows the thing, label: max 22 characters, when?: a date or period the narration says, max 12 characters, note?: short caption}}',
    normalize: (p) => {
      const stages = (Array.isArray(p.stages) ? p.stages.slice(0, 6) : [])
        .map((s: Props) => ({icon: emoji(s && s.icon), label: txt(s && s.label, 22), when: txt(s && s.when, 12), note: txt(s && s.note, 44)}))
        .filter((s: Props) => s.icon && s.label);
      return stages.length >= 3 ? {stages} : null;
    },
  },
  'geo.compare': {
    doc: 'True-size map: one country, then 1-6 smaller countries drop inside it at the same scale. Code checks that they really fit and works out the sizes. props {base: the big country, others: 1-6 country names in the order they are spoken}',
    normalize: (p) => {
      const base = country(p.base);
      const others = [...new Set((Array.isArray(p.others) ? p.others : [p.others]).map(country))].slice(0, 6) as string[];
      if (!base || !others.length || others.includes('') || others.includes(base)) return null;
      // one country may also just be laid over the other to compare sizes; several must really fit
      return (others.length === 1 ? areaOf(base) >= areaOf(others[0]) : pack(base, others)) ? {base, others} : null;
    },
  },
  'geo.trueSize': {
    doc: 'Shows how much a flat web map (Mercator) stretches one country far from the equator, then shrinks it to its true size. Code works out the numbers. props {country}',
    normalize: (p) => {
      const c = country(p.country);
      return c && stretch(c) >= 1.5 ? {country: c} : null;
    },
  },
  'geo.locate': {
    doc: 'World map that flies to 1-4 countries and lights each one up. props {places: 1-4 {country, note?: short caption}}',
    normalize: (p) => {
      const raw = Array.isArray(p.places) ? p.places.slice(0, 4) : [];
      const places = raw.map((x: unknown) => ({country: country(typeof x === 'string' ? x : (x as Props)?.country), note: txt((x as Props)?.note, 44)}));
      return places.length && places.every((x: Props) => x.country) ? {places} : null;
    },
  },
  'data.bars': {
    doc: 'Bar comparison of 2-5 numbers that the narration says and the source supports. props {bars: 2-5 {label: max 18 characters, value: a plain number, e.g. 2500000}, unit: "" | "$" | "₹" | "€" | "£" | "%"}',
    normalize: (p) => {
      const bars = (Array.isArray(p.bars) ? p.bars.slice(0, 5) : []).map((b: Props) => ({label: txt(b && b.label, 18), value: num(b && b.value)})).filter((b: Props) => b.label && Number.isFinite(b.value) && b.value > 0);
      return bars.length >= 2 ? {bars, unit: ['$', '₹', '€', '£', '%'].includes(p.unit) ? p.unit : ''} : null;
    },
  },

  // ---------------------------------------------------------------- Phase 4: concepts that had no animation
  'algo.sort': {
    doc: 'Sorting animation on bars: bubble (neighbours compared and swapped), insertion (each number slides left into place), selection (smallest swapped to the front) or merge (groups merged bottom-up). props {array: 4-7 numbers, mode: "bubble"|"insertion"|"selection"|"merge"}',
    normalize: (p) => {
      const array = nums(p.array, 7);
      if (array.length < 4) return null;
      const m = String(p.mode || p.algorithm || '').toLowerCase();
      const mode = ['bubble', 'insertion', 'selection', 'merge'].find((x) => m.includes(x)) || 'bubble';
      return {array, mode};
    },
  },
  'prog.recursion': {
    doc: 'Recursion tree: each call spawns smaller calls down to the base case, then values return up. With memo, repeated calls are answered from the cache (shows why memoization helps). props {fn: "fib"|"factorial"|"sum", n: 2-5 (fib without memo: 2-4), memo?: true|false}',
    normalize: (p) => {
      const f = String(p.fn || p.function || '').toLowerCase();
      const fn = /fib/.test(f) ? 'fib' : /fact/.test(f) ? 'factorial' : /sum/.test(f) ? 'sum' : 'fib';
      const memo = fn === 'fib' && (p.memo === true || p.memo === 'true');
      return {fn, n: int(p.n, 2, fn === 'fib' && !memo ? 4 : 5, fn === 'fib' ? 4 : 4), memo};
    },
  },
  'algo.dp': {
    doc: 'Dynamic programming table filling cell by cell, arrows from the cells each value is built from. problem "fib" or "stairs" (n: 2-9), "coins" (fewest coins: coins: 1-3 values, amount: 3-10) or "lcs" (longest common subsequence: a, b: 2-5 letters each). props {problem, n?, coins?, amount?, a?, b?}',
    normalize: (p) => {
      const pr = String(p.problem || '').toLowerCase();
      if (/lcs|subseq/.test(pr)) {
        const w = (v: unknown) => txt(v, 5).replace(/\s/g, '').toUpperCase();
        const a = w(p.a), b = w(p.b);
        return a.length >= 2 && b.length >= 2 ? {problem: 'lcs', a, b} : null;
      }
      if (/coin|change/.test(pr)) {
        const coins = uniqSorted(nums(p.coins, 3).map((x) => Math.round(x)).filter((x) => x >= 1 && x <= 10));
        return coins.length ? {problem: 'coins', coins, amount: int(p.amount, 3, 10, 6)} : null;
      }
      return {problem: /stair|climb/.test(pr) ? 'stairs' : 'fib', n: int(p.n, 2, 9, 6)};
    },
  },
  'ai.agent': {
    doc: 'AI agent loop: the model thinks, calls a tool, reads the result, repeats until the goal is met, then answers. props {goal: max 40 chars, steps: 1-3 {think: max 32 chars, tool: short name like "search", input?: max 20 chars, result: max 28 chars}, answer: max 32 chars}',
    normalize: (p) => {
      const steps = (Array.isArray(p.steps) ? p.steps : []).slice(0, 3).map((s: Props) => ({think: txt(s && s.think, 32), tool: txt(s && s.tool, 14).replace(/\s+/g, '_'), input: txt(s && s.input, 20), result: txt(s && s.result, 28)})).filter((s: Props) => s.tool && s.result && s.think);
      const goal = txt(p.goal, 40), answer = txt(p.answer, 32);
      return steps.length && goal && answer ? {goal, steps, answer} : null;
    },
  },
  'ai.rag': {
    doc: 'Retrieval-augmented generation: the question is embedded, the closest documents are found in a vector store, pasted into the prompt, and the model answers from them. props {question: max 40 chars, docs: 3-6 short document titles, hits: 1-3 indexes (0-based) of the relevant docs, answer?: max 36 chars}',
    normalize: (p) => {
      const docs = (Array.isArray(p.docs) ? p.docs : []).map((d: unknown) => txt(typeof d === 'object' && d ? (d as Props).title : d, 22)).filter(Boolean).slice(0, 6);
      const question = txt(p.question, 40);
      if (docs.length < 3 || !question) return null;
      let hits = [...new Set((Array.isArray(p.hits) ? p.hits : []).map((h: unknown) => (typeof h === 'number' ? h : docs.findIndex((d: string) => d.toLowerCase() === txt(h, 22).toLowerCase()))).filter((h: number) => h >= 0 && h < docs.length))].slice(0, 3) as number[];
      if (!hits.length) hits = [0];
      return {question, docs, hits, answer: txt(p.answer, 36)};
    },
  },
  'ai.mcp': {
    doc: 'Model Context Protocol: an AI app (host) connects to MCP servers, each lists its tools, the model calls one tool and gets the result back. props {host: max 14 chars (e.g. "Claude"), servers: 1-3 {name: max 12 chars, tools: 1-3 short names}, call: {server: one of the names, tool: one of its tools, input?: max 18 chars, result: max 26 chars}}',
    normalize: (p) => {
      const servers = (Array.isArray(p.servers) ? p.servers : []).slice(0, 3).map((s: Props) => ({name: txt(s && s.name, 12), tools: (Array.isArray(s && s.tools) ? s.tools : []).map((t: unknown) => txt(t, 14).replace(/\s+/g, '_')).filter(Boolean).slice(0, 3)})).filter((s: Props) => s.name && s.tools.length);
      const c = (p.call && typeof p.call === 'object' ? p.call : {}) as Props;
      const server = servers.find((s: Props) => s.name.toLowerCase() === txt(c.server, 12).toLowerCase()) || servers[0];
      if (!server) return null;
      const tool = server.tools.find((t: string) => t.toLowerCase() === txt(c.tool, 14).replace(/\s+/g, '_').toLowerCase()) || server.tools[0];
      const result = txt(c.result, 26);
      return result ? {host: txt(p.host, 14) || 'AI app', servers, call: {server: server.name, tool, input: txt(c.input, 18), result}} : null;
    },
  },
  'sys.kafka': {
    doc: 'Kafka topic: producers send messages, the key picks the partition (same key → same partition, in order), each partition is an append-only log with offsets, and a consumer group splits the partitions. props {topic: max 14 chars, partitions: 2-3, messages: 3-7 {key: max 8 chars, value?: max 10 chars}, consumers: 1-3}',
    normalize: (p) => {
      const messages = (Array.isArray(p.messages) ? p.messages : []).slice(0, 7).map((m: unknown) => (typeof m === 'object' && m ? {key: txt((m as Props).key, 8), value: txt((m as Props).value, 10)} : {key: txt(m, 8), value: ''})).filter((m: Props) => m.key);
      if (messages.length < 3) return null;
      const partitions = int(p.partitions, 2, 3, 3);
      return {topic: txt(p.topic, 14) || 'events', partitions, messages, consumers: int(p.consumers, 1, Math.min(3, partitions), 2)};
    },
  },
  'sys.loadBalancer': {
    doc: 'Load balancer spreading requests over servers: round robin (in turn), least connections, or hash (the same user always goes to the same server); optionally a server fails its health check and is taken out. props {servers: 2-4 short names, requests: 4-9, algo: "roundRobin"|"leastConn"|"hash", fail?: {server: 0-based index, at: request number}}',
    normalize: (p) => {
      let servers = (Array.isArray(p.servers) ? p.servers : []).map((s: unknown) => txt(s, 10)).filter(Boolean).slice(0, 4);
      if (servers.length < 2) servers = Array.from({length: int(p.servers, 2, 4, 3)}, (_, i) => `server ${i + 1}`);
      const a = String(p.algo || p.algorithm || '').toLowerCase();
      const algo = /least/.test(a) ? 'leastConn' : /hash|sticky|ip/.test(a) ? 'hash' : 'roundRobin';
      const f = p.fail && typeof p.fail === 'object' ? (p.fail as Props) : null;
      const requests = int(p.requests, 4, 9, 6);
      const fail = f && Number.isFinite(num(f.server)) ? {server: int(f.server, 0, servers.length - 1, 0), at: int(f.at, 2, requests, Math.ceil(requests / 2))} : null;
      return {servers, requests, algo, fail};
    },
  },
  'sys.dns': {
    doc: 'DNS lookup: browser → resolver → root → TLD → the domain\'s name server → IP address, then cached; with cdn, the IP is the nearest CDN edge that serves a cached copy (and fetches from the origin on a miss). props {domain: e.g. "example.com", ip?: the address if the narration says one, cdn?: true|false}',
    normalize: (p) => {
      const domain = txt(p.domain, 24).toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) return null;
      const ip = /^\d{1,3}(\.\d{1,3}){3}$/.test(txt(p.ip, 15)) ? txt(p.ip, 15) : '';
      return {domain, ip, cdn: p.cdn === true || p.cdn === 'true'};
    },
  },
  'sec.jwt': {
    doc: 'JSON Web Token: header + payload (claims, only encoded) + signature (HMAC with the server secret) joined by dots; the server verifies the signature; if someone edits a claim the signature no longer matches and the token is rejected. props {claims: 2-4 {key: max 8 chars, value: max 12 chars}, tamper?: {key, value} (a claim changed by an attacker)}',
    normalize: (p) => {
      const raw = Array.isArray(p.claims) ? p.claims.map((c: Props) => [c && c.key, c && c.value]) : p.claims && typeof p.claims === 'object' ? Object.entries(p.claims) : [];
      const claims = raw.map(([k, v]: unknown[]) => [txt(k, 8).replace(/[^\w]/g, ''), txt(v, 12).replace(/"/g, '')]).filter(([k, v]: string[]) => k && v).slice(0, 4);
      if (claims.length < 2) return null;
      const t = p.tamper && typeof p.tamper === 'object' ? (p.tamper as Props) : null;
      const tk = t ? claims.find(([k]: string[]) => k.toLowerCase() === txt(t.key, 8).toLowerCase()) : null;
      const tv = t ? txt(t.value, 12).replace(/"/g, '') : '';
      return {claims, tamper: tk && tv && tv !== tk[1] ? [tk[0], tv] : null};
    },
  },
  'dev.docker': {
    doc: 'Docker image layers: each Dockerfile line adds a read-only layer, the stack is the image, containers run from it with their own writable layer; on a rebuild, layers before the changed line come from cache and the rest are rebuilt. props {layers: 3-6 Dockerfile lines (max 30 chars, e.g. "FROM node:20", "COPY . ."), changed?: 1-based line that changed, containers?: 1-3}',
    normalize: (p) => {
      const layers = (Array.isArray(p.layers) ? p.layers : []).map((l: unknown) => txt(l, 30)).filter((l: string) => /^[A-Z]+\s/.test(l)).slice(0, 6);
      if (layers.length < 3) return null;
      const changed = Number.isFinite(num(p.changed)) ? int(p.changed, 2, layers.length, layers.length) : 0;
      return {layers, changed, containers: int(p.containers, 1, 3, 2)};
    },
  },
  'dev.git': {
    doc: 'Git commit graph: commits, branches (just pointers), switching, merge (a commit with two parents) or rebase (commits copied on top, a straight line). props {ops: 3-9 items like "commit login form", "branch feature", "checkout main", "merge feature", "rebase main"} (starts on main with one commit)',
    normalize: (p) => {
      const ops: {op: string; arg: string}[] = [];
      for (const o of Array.isArray(p.ops) ? p.ops.slice(0, 9) : []) {
        const m = /^\s*(?:git\s+)?(commit|branch|checkout|switch|merge|rebase)\b\s*(-[mbc]\s*)?["']?([^"']*)["']?\s*$/i.exec(txt(o, 40));
        if (!m) continue;
        const verb = m[1].toLowerCase(), flag = (m[2] || '').trim();
        const op = (verb === 'checkout' || verb === 'switch') && /^-[bc]$/.test(flag) ? 'branch' : verb === 'switch' ? 'checkout' : verb;
        m[2] = m[3];
        const arg = txt(m[2], op === 'commit' ? 16 : 12).replace(op === 'commit' ? /$^/ : /\s+/g, '-') || (op === 'commit' ? 'change' : '');
        if (arg) ops.push({op, arg});
      }
      return ops.length >= 3 ? {ops} : null;
    },
  },
  'db.join': {
    doc: 'SQL join: for each row of the left table, matching rows of the right table (same key) are found and combined; INNER keeps only matches, LEFT keeps every left row (NULL when nothing matches). props {left: {name, cols: [key, column], rows: 2-5 [key, value]}, right: same shape (same key column first), type: "inner"|"left"}',
    normalize: (p) => {
      const table = (t: unknown) => {
        const o = (t && typeof t === 'object' ? t : {}) as Props;
        const cols = (Array.isArray(o.cols) ? o.cols : Array.isArray(o.columns) ? o.columns : []).map((c: unknown) => txt(c, 10)).slice(0, 2);
        const rows = (Array.isArray(o.rows) ? o.rows : []).map((r: unknown) => (Array.isArray(r) ? r.slice(0, 2).map((x) => txt(x, 10)) : [])).filter((r: string[]) => r.length === 2 && r[0] && r[1]).slice(0, 5);
        return cols.length === 2 && rows.length >= 2 ? {name: txt(o.name, 12) || 'table', cols, rows} : null;
      };
      const left = table(p.left), right = table(p.right);
      if (!left || !right) return null;
      return {left, right, type: /left/i.test(String(p.type)) ? 'left' : 'inner'};
    },
  },
};

export const COMPONENT_NAMES = Object.keys(COMPONENTS);

const BEAT_DO = ['start', 'step', 'end'];
/** Step names a beat may jump to, per component (must match STEP_TAGS in sims.ts). */
export const BEAT_TAGS: Record<string, string[]> = {
  'algo.binarySearch': ['compare', 'drop', 'found'],
  'algo.linearSearch': ['check', 'found'],
  'algo.twoPointers': ['move', 'found'],
  'algo.slidingWindow': ['slide', 'best', 'result'],
  'algo.bigO': ['1', 'logn', 'n', 'nlogn', 'n2', 'focus'],
  'ds.hashMap': ['put', 'collision', 'lookup'],
  'ds.stack': ['push', 'pop'],
  'ds.queue': ['enqueue', 'dequeue'],
  'algo.graphSearch': ['visit', 'done'],
  'ds.heapTopK': ['add', 'replace', 'skip', 'done'],
  'sys.architecture': ['req', 'res', 'replicate', 'dequeue', 'hit', 'miss', 'store', 'fail', 'recover', 'enqueue', 'reject', 'note'],
  'sys.rateLimiter': ['ok', 'reject', 'refill'],
  'sys.dbIndex': ['scan', 'index', 'seek'],
  'ai.tokenizer': ['split', 'ids', 'count'],
  'ai.embeddings': ['groups', 'query', 'nearest'],
  'ai.contextWindow': ['slide', 'done'],
  'ai.temperature': ['low', 'mid', 'high'],
  'ai.neuralNet': ['layer', 'output'],
  'prog.codeTrace': ['line', 'loop', 'print', 'done'],
  'prog.callStack': ['call', 'return', 'done'],
  'prog.eventLoop': ['sync', 'promise', 'timeout', 'empty', 'micro', 'task', 'done'],
  'story.journey': ['move', 'arrive'],
  'toon.scene': [...ACTIONS],
  'anime.scene': [...A_ACTIONS],
  'story.evolution': ['stage', 'last'],
  'geo.compare': ['base', 'add', 'result'],
  'geo.trueSize': ['map', 'shrink', 'result'],
  'geo.locate': ['world', 'place'],
  'data.bars': ['bar', 'last'],
  'algo.sort': ['compare', 'swap', 'pick', 'place', 'split', 'merge', 'done'],
  'prog.recursion': ['call', 'return', 'cached', 'done'],
  'algo.dp': ['base', 'fill', 'result'],
  'ai.agent': ['goal', 'think', 'act', 'observe', 'answer'],
  'ai.rag': ['ask', 'embed', 'search', 'context', 'answer'],
  'ai.mcp': ['connect', 'list', 'call', 'result', 'answer'],
  'sys.kafka': ['produce', 'assign', 'consume', 'done'],
  'sys.loadBalancer': ['route', 'fail', 'done'],
  'sys.dns': ['ask', 'root', 'tld', 'auth', 'answer', 'connect', 'hit', 'miss', 'cache'],
  'sec.jwt': ['header', 'payload', 'sign', 'token', 'verify', 'tamper', 'reject'],
  'dev.docker': ['layer', 'image', 'run', 'cached', 'rebuild'],
  'dev.git': ['commit', 'branch', 'checkout', 'merge', 'rebase'],
  'db.join': ['match', 'nomatch', 'result'],
};

/** Components the tech visual director may choose from (the other channels list their own in channels/*.json). */
export const TECH_COMPONENTS = [
  'algo.binarySearch', 'algo.linearSearch', 'algo.twoPointers', 'algo.slidingWindow', 'algo.bigO', 'algo.sort', 'algo.dp',
  'ds.hashMap', 'ds.stack', 'ds.queue', 'algo.graphSearch', 'ds.heapTopK',
  'sys.architecture', 'sys.rateLimiter', 'sys.dbIndex', 'sys.kafka', 'sys.loadBalancer', 'sys.dns', 'db.join',
  'ai.tokenizer', 'ai.embeddings', 'ai.contextWindow', 'ai.temperature', 'ai.neuralNet', 'ai.agent', 'ai.rag', 'ai.mcp',
  'prog.codeTrace', 'prog.callStack', 'prog.eventLoop', 'prog.recursion', 'sec.jwt', 'dev.docker', 'dev.git',
  'story.journey', 'anime.scene',
];

/** Clean an LLM-written visual spec. Returns null when it can't be rendered correctly. */
export function normalizeVisual(v: unknown): VisualSpec | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Props;
  const component = txt(o.component, 40);
  const def = COMPONENTS[component];
  if (!def) return null;
  let props: Props | null = null;
  try {
    props = def.normalize(o.props && typeof o.props === 'object' ? o.props : {});
  } catch {
    props = null;
  }
  if (!props) return null;
  const beats: Beat[] = (Array.isArray(o.beats) ? o.beats : [])
    .map((b: Props) => {
      const d = String((b && b.do) || '').trim().toLowerCase().replace(/²/g, '2').replace(/^o\((.*)\)$/, '$1').replace(/[^a-z0-9]/g, '');
      return {on: txt(b && b.on, 40), do: BEAT_DO.includes(d) || (BEAT_TAGS[component] || []).includes(d) ? d : 'step'};
    })
    .filter((b: Beat) => b.on)
    .slice(0, 8);
  const camera: Camera = ['push', 'static', 'focus'].includes(o.camera) ? o.camera : 'push';
  return {component, props, beats, camera};
}

/** Text for the visual-director prompt: one line per component. */
export const catalogText = (only: string[] = COMPONENT_NAMES) => only.map((n) => `- ${n}: ${COMPONENTS[n].doc} Step names: ${BEAT_TAGS[n].join(', ')}.`).join('\n');
