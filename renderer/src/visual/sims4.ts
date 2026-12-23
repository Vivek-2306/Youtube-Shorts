// Simulators for the Phase 4 visuals: sorting, recursion, dynamic programming, AI agents, RAG, MCP, Kafka,
// load balancing, DNS + CDN, JWT, Docker, Git and SQL joins. Same rules as sims.ts: pure, deterministic,
// every step has a caption that says exactly what the picture shows.
import type {Step} from './sims';

type P = Record<string, any>;
type Item = {v: number; id: number};

const h01 = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 100000) / 100000;
};

// ---------------------------------------------------------------- sorting
// Every step: the array (items keep their id, so bars can slide to their new place), what is being compared,
// which items are final, and (merge sort) the groups.
export const sortSteps = ({array, mode}: P): Step[] => {
  let a: Item[] = array.map((v: number, id: number) => ({v, id}));
  const n = a.length;
  const steps: Step[] = [];
  const snap = (extra: P) => steps.push({arr: a.map((x) => ({...x})), cmp: [], done: [], groups: [], caption: '', ...extra});
  const name = {bubble: 'Bubble sort', insertion: 'Insertion sort', selection: 'Selection sort', merge: 'Merge sort'}[mode as string] || 'Bubble sort';
  snap({tag: 'start', caption: `${name}: ${n} numbers to sort`});
  const fixed: number[] = [];
  if (mode === 'insertion') {
    for (let i = 1; i < n; i++) {
      let j = i;
      snap({tag: 'pick', cmp: [a[i].id], caption: `Take ${a[i].v}, slide it left into place`});
      while (j > 0 && a[j - 1].v > a[j].v) {
        [a[j - 1], a[j]] = [a[j], a[j - 1]];
        j--;
        snap({tag: 'swap', cmp: [a[j].id, a[j + 1].id], caption: `${a[j + 1].v} > ${a[j].v} → move ${a[j].v} left`});
      }
      snap({tag: 'place', cmp: [a[j].id], sortedTo: i, caption: `${a[j].v} is in place: first ${i + 1} sorted`});
    }
  } else if (mode === 'selection') {
    for (let i = 0; i < n - 1; i++) {
      let m = i;
      for (let j = i + 1; j < n; j++) if (a[j].v < a[m].v) m = j;
      snap({tag: 'compare', cmp: [a[m].id], done: [...fixed], caption: `Smallest left is ${a[m].v}`});
      if (m !== i) [a[i], a[m]] = [a[m], a[i]];
      fixed.push(a[i].id);
      snap({tag: 'swap', cmp: [a[i].id], done: [...fixed], caption: `Swap it to position ${i + 1}`});
    }
    fixed.push(a[n - 1].id);
  } else if (mode === 'merge') {
    // bottom-up: groups of 1, 2, 4...
    let size = 1;
    snap({tag: 'split', groups: a.map((_, i) => [i, i]), caption: `Split into ${n} groups of one (already sorted)`});
    while (size < n) {
      const groups: number[][] = [];
      for (let s = 0; s < n; s += size * 2) {
        const mid = Math.min(s + size, n), e = Math.min(s + size * 2, n);
        const merged = [...a.slice(s, e)].sort((x, y) => x.v - y.v || x.id - y.id);
        a = [...a.slice(0, s), ...merged, ...a.slice(e)];
        groups.push([s, e - 1]);
        if (mid < e) snap({tag: 'merge', groups: [...groups, ...rangeGroups(e, n, size)], active: [s, e - 1], caption: `Merge two sorted halves → ${merged.map((x) => x.v).join(' ')}`});
      }
      size *= 2;
    }
  } else {
    for (let pass = 0; pass < n - 1; pass++) {
      let swapped = false;
      for (let j = 0; j < n - 1 - pass; j++) {
        const big = a[j].v > a[j + 1].v;
        if (big) {
          [a[j], a[j + 1]] = [a[j + 1], a[j]];
          swapped = true;
        }
        snap({tag: big ? 'swap' : 'compare', cmp: [a[j].id, a[j + 1].id], done: [...fixed], caption: big ? `${a[j + 1].v} > ${a[j].v} → swap` : `${a[j].v} ≤ ${a[j + 1].v} → keep`});
      }
      fixed.push(a[n - 1 - pass].id);
      if (!swapped) break;
    }
  }
  snap({tag: 'done', done: a.map((x) => x.id), caption: `Sorted: ${a.map((x) => x.v).join(' ')}`});
  // long runs: keep the first steps of each kind, then jump (a 7-number bubble sort is 21 compares)
  return thin(steps, 18);
};
const rangeGroups = (from: number, n: number, size: number) => {
  const out: number[][] = [];
  for (let s = from; s < n; s += size) out.push([s, Math.min(s + size, n) - 1]);
  return out;
};
/** At most `max` steps: always the first and last, then evenly spaced (swaps kept before compares). */
const thin = (steps: Step[], max: number) => {
  if (steps.length <= max) return steps;
  const keep = new Set([0, steps.length - 1]);
  const ix = steps.map((s, i) => i).slice(1, -1);
  const swaps = ix.filter((i) => steps[i].tag !== 'compare');
  for (const i of [...swaps, ...ix.filter((i) => steps[i].tag === 'compare')]) {
    if (keep.size >= max) break;
    keep.add(i);
  }
  return [...keep].sort((x, y) => x - y).map((i) => steps[i]);
};

// ---------------------------------------------------------------- recursion tree
// nodes: {id, parent, label, value?, x, depth}; each step reveals a call or a return.
export const recursionTree = ({fn, n, memo}: P) => {
  type N = {id: number; parent: number; arg: number; depth: number; value: number; cached: boolean; leaf: boolean};
  const nodes: N[] = [];
  const order: {type: 'call' | 'return' | 'cached'; id: number}[] = [];
  const cache = new Map<number, number>();
  const base = fn === 'fib' ? (k: number) => k <= 1 : (k: number) => k <= 1;
  const go = (k: number, parent: number, depth: number): number => {
    const id = nodes.length;
    nodes.push({id, parent, arg: k, depth, value: 0, cached: false, leaf: false});
    if (memo && fn === 'fib' && cache.has(k)) {
      nodes[id].value = cache.get(k)!;
      nodes[id].cached = true;
      nodes[id].leaf = true;
      order.push({type: 'cached', id});
      return nodes[id].value;
    }
    order.push({type: 'call', id});
    let v: number;
    if (base(k)) {
      v = fn === 'fib' ? k : fn === 'sum' ? k : 1;
      nodes[id].leaf = true;
    } else if (fn === 'fib') v = go(k - 1, id, depth + 1) + go(k - 2, id, depth + 1);
    else if (fn === 'sum') v = k + go(k - 1, id, depth + 1);
    else v = k * go(k - 1, id, depth + 1);
    nodes[id].value = v;
    if (memo && fn === 'fib') cache.set(k, v);
    order.push({type: 'return', id});
    return v;
  };
  go(n, -1, 0);
  // x = leaf order (in-order spread), parents centred over their children
  let leafX = 0;
  const xs: number[] = new Array(nodes.length).fill(0);
  const kids = (id: number) => nodes.filter((m) => m.parent === id).map((m) => m.id);
  const place = (id: number) => {
    const c = kids(id);
    if (!c.length) xs[id] = leafX++;
    else {
      c.forEach(place);
      xs[id] = (xs[c[0]] + xs[c[c.length - 1]]) / 2;
    }
  };
  place(0);
  return {nodes: nodes.map((m) => ({...m, x: xs[m.id]})), order, leaves: Math.max(1, leafX), depth: Math.max(...nodes.map((m) => m.depth)) + 1};
};
const fnLabel = (fn: string, k: number) => `${fn === 'factorial' ? 'fact' : fn}(${k})`;
export const recursionSteps = (p: P): Step[] => {
  const t = recursionTree(p);
  const steps: Step[] = [];
  const shown = new Set<number>(), returned = new Set<number>();
  for (const o of t.order) {
    const node = t.nodes[o.id];
    if (o.type === 'call') shown.add(o.id);
    if (o.type === 'cached') (shown.add(o.id), returned.add(o.id));
    if (o.type === 'return') returned.add(o.id);
    const parent = node.parent >= 0 ? t.nodes[node.parent] : null;
    steps.push({
      tag: o.type,
      active: o.id,
      shown: [...shown],
      returned: [...returned],
      caption:
        o.type === 'call' ? (node.leaf ? `${fnLabel(p.fn, node.arg)} is a base case` : `${fnLabel(p.fn, node.arg)} calls itself`)
          : o.type === 'cached' ? `${fnLabel(p.fn, node.arg)} is already known: ${node.value} (memo)`
            : parent ? `${fnLabel(p.fn, node.arg)} returns ${node.value} to ${fnLabel(p.fn, parent.arg)}` : `${fnLabel(p.fn, node.arg)} = ${node.value}`,
    });
  }
  steps[steps.length - 1] = {...steps[steps.length - 1], tag: 'done', caption: `${fnLabel(p.fn, p.n)} = ${t.nodes[0].value} · ${t.nodes.length} calls${p.memo ? ' with memo' : ''}`};
  return thin(steps, 22);
};

// ---------------------------------------------------------------- dynamic programming table
export const dpTable = ({problem, n, coins, amount, a, b}: P) => {
  if (problem === 'lcs') {
    const R = a.length + 1, C = b.length + 1;
    const t: number[][] = Array.from({length: R}, () => new Array(C).fill(0));
    for (let i = 1; i < R; i++) for (let j = 1; j < C; j++) t[i][j] = a[i - 1] === b[j - 1] ? t[i - 1][j - 1] + 1 : Math.max(t[i - 1][j], t[i][j - 1]);
    return {rows: R, cols: C, cells: t};
  }
  if (problem === 'coins') {
    const INF = 1e9;
    const t = new Array(amount + 1).fill(INF);
    t[0] = 0;
    const from: number[] = new Array(amount + 1).fill(-1);
    for (let x = 1; x <= amount; x++) for (const c of coins) if (c <= x && t[x - c] + 1 < t[x]) (t[x] = t[x - c] + 1), (from[x] = c);
    return {rows: 1, cols: amount + 1, cells: [t.map((v) => (v >= INF ? -1 : v))], from};
  }
  const t = new Array(n + 1).fill(0);
  t[0] = problem === 'stairs' ? 1 : 0;
  if (n >= 1) t[1] = 1;
  for (let k = 2; k <= n; k++) t[k] = t[k - 1] + t[k - 2];
  return {rows: 1, cols: n + 1, cells: [t]};
};
export const dpSteps = (p: P): Step[] => {
  const T = dpTable(p);
  const steps: Step[] = [];
  const filled: string[] = [];
  const add = (r: number, c: number, deps: [number, number][], tag: string, caption: string) => {
    filled.push(`${r},${c}`);
    steps.push({tag, cell: [r, c], deps, filled: [...filled], caption});
  };
  if (p.problem === 'lcs') {
    for (let j = 0; j < T.cols; j++) filled.push(`0,${j}`);
    for (let i = 1; i < T.rows; i++) filled.push(`${i},0`);
    steps.push({tag: 'base', cell: null, deps: [], filled: [...filled], caption: 'Empty string vs anything: 0 in common'});
    for (let i = 1; i < T.rows; i++) {
      for (let j = 1; j < T.cols; j++) {
        const same = p.a[i - 1] === p.b[j - 1];
        const r = T.cells[i][j];
        const last = i === T.rows - 1 && j === T.cols - 1;
        // keep the table readable: a step for matches, the last cell and each row's end; other cells fill silently
        if (same || last || j === T.cols - 1) add(i, j, same ? [[i - 1, j - 1]] : [[i - 1, j], [i, j - 1]], last ? 'result' : 'fill', same ? `'${p.a[i - 1]}' matches → diagonal + 1 = ${r}` : `No match → best of top and left = ${r}`);
        else filled.push(`${i},${j}`);
      }
    }
    steps[steps.length - 1].caption = `Longest common subsequence: ${T.cells[T.rows - 1][T.cols - 1]}`;
    return steps;
  }
  if (p.problem === 'coins') {
    add(0, 0, [], 'base', `0 coins make amount 0`);
    for (let x = 1; x < T.cols; x++) {
      const v = T.cells[0][x], c = T.from![x];
      add(0, x, c > 0 ? [[0, x - c]] : [], x === T.cols - 1 ? 'result' : 'fill', v < 0 ? `${x}: impossible with these coins` : `${x} = coin ${c} + best(${x - c}) → ${v} coin${v > 1 ? 's' : ''}`);
    }
    steps[steps.length - 1].caption = T.cells[0][T.cols - 1] < 0 ? `Amount ${p.amount} cannot be made` : `Fewest coins for ${p.amount}: ${T.cells[0][T.cols - 1]}`;
    return steps;
  }
  const what = p.problem === 'stairs' ? 'ways' : 'fib';
  add(0, 0, [], 'base', p.problem === 'stairs' ? '0 steps: 1 way (stand still)' : 'fib(0) = 0');
  if (T.cols > 1) add(0, 1, [], 'base', p.problem === 'stairs' ? '1 step: 1 way' : 'fib(1) = 1');
  for (let k = 2; k < T.cols; k++) add(0, k, [[0, k - 1], [0, k - 2]], k === T.cols - 1 ? 'result' : 'fill', `${what}(${k}) = ${T.cells[0][k - 1]} + ${T.cells[0][k - 2]} = ${T.cells[0][k]}`);
  steps[steps.length - 1].caption = p.problem === 'stairs' ? `${p.n} stairs: ${T.cells[0][p.n]} ways, ${p.n + 1} cells instead of a huge tree` : `fib(${p.n}) = ${T.cells[0][p.n]}, each value computed once`;
  return steps;
};

// ---------------------------------------------------------------- AI agent loop
export const agentSteps = ({goal, steps: acts, answer}: P): Step[] => {
  const out: Step[] = [{tag: 'goal', phase: 'goal', k: -1, log: 0, caption: `Goal: ${goal}`}];
  acts.forEach((s: P, k: number) => {
    out.push({tag: 'think', phase: 'think', k, log: k * 2, caption: `Think: ${s.think}`});
    out.push({tag: 'act', phase: 'act', k, log: k * 2, caption: `Call tool ${s.tool}${s.input ? `(${s.input})` : ''}`});
    out.push({tag: 'observe', phase: 'observe', k, log: k * 2 + 2, caption: `Result: ${s.result}`});
  });
  out.push({tag: 'answer', phase: 'answer', k: acts.length, log: acts.length * 2, caption: `Done: ${answer}`});
  return out;
};

// ---------------------------------------------------------------- RAG
export const ragScores = ({question, docs, hits}: P) => docs.map((d: string, i: number) => (hits.includes(i) ? 0.82 + 0.1 * h01(question + d) : 0.12 + 0.35 * h01(d + question)));
export const ragSteps = ({question, docs, hits, answer}: P): Step[] => [
  {tag: 'ask', phase: 'ask', caption: `Question: ${question}`},
  {tag: 'embed', phase: 'embed', caption: 'Turn the question into a vector (embedding)'},
  {tag: 'search', phase: 'search', caption: `Find the closest of ${docs.length} documents`},
  {tag: 'context', phase: 'context', caption: `Put the top ${hits.length} into the prompt`},
  {tag: 'answer', phase: 'answer', caption: answer ? `Answer, grounded in the docs: ${answer}` : 'The model answers from those documents'},
];

// ---------------------------------------------------------------- MCP
export const mcpSteps = ({host, servers, call}: P): Step[] => [
  {tag: 'connect', phase: 'connect', caption: `${host} connects to ${servers.length} MCP server${servers.length > 1 ? 's' : ''}`},
  {tag: 'list', phase: 'list', caption: 'Each server lists its tools'},
  {tag: 'call', phase: 'call', caption: `The model picks ${call.tool}${call.input ? `("${call.input}")` : ''} on ${call.server}`},
  {tag: 'result', phase: 'result', caption: `${call.server} runs it and sends back: ${call.result}`},
  {tag: 'answer', phase: 'answer', caption: `${host} uses the result in its answer`},
];

// ---------------------------------------------------------------- Kafka
export const kafkaPlan = ({partitions, messages, consumers}: P) => {
  const logs: {key: string; value: string; offset: number}[][] = Array.from({length: partitions}, () => []);
  const placed = messages.map((m: P) => {
    const part = Math.floor(h01('k:' + m.key) * partitions);
    const offset = logs[part].length;
    logs[part].push({key: m.key, value: m.value, offset});
    return {...m, part, offset};
  });
  const owner = Array.from({length: partitions}, (_, pi) => pi % consumers);
  return {placed, logs, owner};
};
export const kafkaSteps = (p: P): Step[] => {
  const K = kafkaPlan(p);
  const steps: Step[] = [{tag: 'start', produced: 0, assigned: false, read: new Array(p.partitions).fill(0), caption: `Topic "${p.topic}" with ${p.partitions} partitions`}];
  K.placed.forEach((m: P, k: number) => steps.push({tag: 'produce', produced: k + 1, assigned: false, read: new Array(p.partitions).fill(0), msg: k, caption: `key "${m.key}" → hash → partition ${m.part}, offset ${m.offset}`}));
  steps.push({tag: 'assign', produced: K.placed.length, assigned: true, read: new Array(p.partitions).fill(0), caption: p.consumers === 1 ? 'One consumer reads every partition' : `Consumer group: each partition has one consumer`});
  const read = new Array(p.partitions).fill(0);
  const maxLen = Math.max(...K.logs.map((l) => l.length));
  for (let r = 0; r < maxLen; r++) {
    for (let pi = 0; pi < p.partitions; pi++) if (read[pi] < K.logs[pi].length) read[pi]++;
    steps.push({tag: 'consume', produced: K.placed.length, assigned: true, read: [...read], caption: r === 0 ? 'Each consumer reads its partition in order, offset by offset' : `Offsets move to ${read.join(', ')}: same key, same order`});
  }
  steps[steps.length - 1] = {...steps[steps.length - 1], tag: 'done', caption: 'All read. The log stays: another group can replay it'};
  return steps;
};

// ---------------------------------------------------------------- load balancer
export const lbSteps = ({servers, requests, algo, fail}: P): Step[] => {
  const n = servers.length;
  const count = new Array(n).fill(0);
  const active = new Array(n).fill(0); // least connections: open connections
  const down = new Set<number>();
  const ends: number[][] = Array.from({length: n}, () => []);
  let rr = 0;
  const steps: Step[] = [{tag: 'start', req: 0, to: -1, count: [...count], active: [...active], down: [], caption: `${n} servers behind a load balancer (${algo === 'leastConn' ? 'least connections' : algo === 'hash' ? 'hash by user' : 'round robin'})`}];
  for (let r = 1; r <= requests; r++) {
    if (fail && fail.at === r && !down.has(fail.server)) {
      down.add(fail.server);
      steps.push({tag: 'fail', req: r - 1, to: -1, count: [...count], active: [...active], down: [...down], caption: `${servers[fail.server]} fails its health check → taken out`});
    }
    const up = [...Array(n).keys()].filter((i) => !down.has(i));
    if (!up.length) break;
    // connections finish over time (deterministic): each request stays open 1-4 rounds
    for (let i = 0; i < n; i++) active[i] = ends[i].filter((e) => e > r).length;
    let to: number;
    let why: string;
    if (algo === 'leastConn') {
      to = up.reduce((m, i) => (active[i] < active[m] ? i : m), up[0]);
      why = `fewest open connections (${active[to]})`;
    } else if (algo === 'hash') {
      const user = `user${1 + Math.floor(h01('u' + r) * 3)}`;
      to = up[Math.floor(h01('h' + user) * up.length)];
      why = `${user} always lands here`;
    } else {
      while (down.has(rr % n)) rr++;
      to = rr % n;
      rr++;
      why = 'next in turn';
    }
    count[to]++;
    active[to]++;
    ends[to].push(r + 2 + Math.floor(h01('len' + r) * 3));
    steps.push({tag: 'route', req: r, to, count: [...count], active: [...active], down: [...down], caption: `Request ${r} → ${servers[to]}: ${why}`});
  }
  steps[steps.length - 1] = {...steps[steps.length - 1], tag: 'done', caption: `Spread: ${servers.map((s: string, i: number) => `${s} ${count[i]}`).join(' · ')}`};
  return steps;
};

// ---------------------------------------------------------------- DNS + CDN
export const fakeIp = (domain: string) => `203.0.113.${1 + Math.floor(h01(domain) * 250)}`; // documentation range
export const dnsSteps = ({domain, ip, cdn}: P): Step[] => {
  const tld = domain.split('.').pop();
  const addr = ip || fakeIp(domain);
  const s: Step[] = [
    {tag: 'ask', at: 'browser', to: 'resolver', caption: `Browser: where is ${domain}? Not in its cache`},
    {tag: 'root', at: 'resolver', to: 'root', caption: `Resolver asks a root server → "ask the .${tld} servers"`},
    {tag: 'tld', at: 'resolver', to: 'tld', caption: `.${tld} server → "ask ${domain}'s name server"`},
    {tag: 'auth', at: 'resolver', to: 'auth', caption: `${domain}'s name server → ${addr}`},
    {tag: 'answer', at: 'resolver', to: 'browser', caption: `Resolver caches it (TTL) and answers ${addr}`},
  ];
  if (cdn) {
    s.push({tag: 'connect', at: 'browser', to: 'edge', caption: `${addr} is the nearest CDN edge, a few ms away`});
    s.push({tag: 'hit', at: 'edge', to: 'browser', caption: 'Edge has a cached copy → served instantly'});
    s.push({tag: 'miss', at: 'edge', to: 'origin', caption: 'Not cached? The edge fetches from the origin once, then keeps it'});
  } else s.push({tag: 'connect', at: 'browser', to: 'server', caption: `Browser connects to ${addr}`});
  s.push({tag: 'cache', at: 'browser', to: 'browser', caption: 'Next visit: answered from cache, no lookups'});
  return s;
};

// ---------------------------------------------------------------- JWT
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const b64url = (s: string) => {
  const bytes = Array.from(new TextEncoder().encode(s));
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b = 0, c = 0] = bytes.slice(i, i + 3);
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '') + (i + 2 < bytes.length ? B64[n & 63] : '');
  }
  return out;
};
export const fakeSig = (s: string) => Array.from({length: 22}, (_, i) => B64[Math.floor(h01(s + i) * 64)]).join('');
export const jwtParts = (claims: [string, string][], tamper?: [string, string] | null) => {
  const json = (c: [string, string][]) => '{' + c.map(([k, v]) => `"${k}":${/^-?\d+$/.test(v) ? v : `"${v}"`}`).join(',') + '}';
  const header = b64url('{"alg":"HS256","typ":"JWT"}');
  const payload = b64url(json(claims));
  const sig = fakeSig(header + '.' + payload);
  const bad = tamper ? claims.map(([k, v]) => [k, k === tamper[0] ? tamper[1] : v] as [string, string]) : null;
  const badPayload = bad ? b64url(json(bad)) : '';
  return {header, payload, sig, badPayload, badSig: bad ? fakeSig(header + '.' + badPayload) : '', bad};
};
export const jwtSteps = ({claims, tamper}: P): Step[] => {
  const s: Step[] = [
    {tag: 'header', phase: 'header', caption: 'Header: which algorithm signs it (HS256)'},
    {tag: 'payload', phase: 'payload', caption: `Payload: the claims (${claims.map((c: string[]) => c[0]).join(', ')}). Encoded, not encrypted`},
    {tag: 'sign', phase: 'sign', caption: 'Signature: HMAC of header.payload with a secret only the server knows'},
    {tag: 'token', phase: 'token', caption: 'The token: three parts joined by dots'},
    {tag: 'verify', phase: 'verify', caption: 'Server recomputes the signature → it matches → trusted'},
  ];
  if (tamper) {
    s.push({tag: 'tamper', phase: 'tamper', caption: `Someone edits ${tamper[0]} to "${tamper[1]}"`});
    s.push({tag: 'reject', phase: 'reject', caption: 'Signature no longer matches → 401 rejected'});
  }
  return s;
};

// ---------------------------------------------------------------- Docker
export const dockerSteps = ({layers, changed, containers}: P): Step[] => {
  const s: Step[] = layers.map((l: string, k: number) => ({tag: 'layer', built: k + 1, cached: 0, rebuilt: 0, run: 0, caption: `${l} → layer ${k + 1}${k === 0 ? ' (the base image)' : ''}`}));
  s.push({tag: 'image', built: layers.length, cached: 0, rebuilt: 0, run: 0, caption: `${layers.length} read-only layers = one image`});
  for (let c = 1; c <= containers; c++) s.push({tag: 'run', built: layers.length, cached: 0, rebuilt: 0, run: c, caption: c === 1 ? 'docker run: a container = the image + a thin writable layer' : `Container ${c}: same image, its own writable layer`});
  if (changed) {
    s.push({tag: 'cached', built: layers.length, cached: changed - 1, rebuilt: 0, run: containers, caption: `Rebuild after editing line ${changed}: layers 1-${changed - 1} come from cache`});
    s.push({tag: 'rebuild', built: layers.length, cached: changed - 1, rebuilt: layers.length - changed + 1, run: containers, caption: `Line ${changed} and every layer after it are rebuilt`});
  }
  return s;
};

// ---------------------------------------------------------------- Git
// commits: {id, msg, lane, parents, x}; lanes per branch (main = 0)
export const gitSteps = ({ops}: P): Step[] => {
  type C = {id: string; msg: string; lane: number; parents: string[]; x: number; gone?: boolean; copy?: boolean};
  const commits: C[] = [];
  const branches: Record<string, string> = {};
  const lane: Record<string, number> = {main: 0};
  let head = 'main';
  let x = 0;
  const steps: Step[] = [];
  const mk = (msg: string, parents: string[], l: number, copy = false) => {
    const c: C = {id: 'c' + commits.length, msg, lane: l, parents, x: x++, copy};
    commits.push(c);
    return c;
  };
  const root = mk('init', [], 0);
  branches.main = root.id;
  const snap = (tag: string, caption: string) => steps.push({tag, commits: commits.map((c) => ({...c})), branches: {...branches}, head, lanes: {...lane}, caption});
  snap('start', 'main: one commit');
  for (const o of ops) {
    if (o.op === 'commit') {
      const c = mk(o.arg, branches[head] ? [branches[head]] : [], lane[head] ?? 0);
      branches[head] = c.id;
      snap('commit', `Commit "${o.arg}" on ${head}`);
    } else if (o.op === 'branch') {
      if (!(o.arg in branches)) {
        branches[o.arg] = branches[head];
        lane[o.arg] = Object.keys(lane).length;
      }
      head = o.arg;
      snap('branch', `New branch ${o.arg}: just a pointer to the same commit`);
    } else if (o.op === 'checkout') {
      if (o.arg in branches) {
        head = o.arg;
        snap('checkout', `Switch to ${o.arg}`);
      }
    } else if (o.op === 'merge') {
      if (o.arg in branches && o.arg !== head) {
        const c = mk(`merge ${o.arg}`, [branches[head], branches[o.arg]], lane[head] ?? 0);
        branches[head] = c.id;
        snap('merge', `Merge ${o.arg} into ${head}: a commit with two parents`);
      }
    } else if (o.op === 'rebase') {
      if (o.arg in branches && o.arg !== head) {
        // commits on head that are not reachable from the target
        const reach = new Set<string>();
        const walk = (id: string) => { if (reach.has(id)) return; reach.add(id); commits.find((c) => c.id === id)?.parents.forEach(walk); };
        walk(branches[o.arg]);
        const mine: C[] = [];
        for (let id: string | undefined = branches[head]; id && !reach.has(id); ) {
          const c: C = commits.find((k) => k.id === id)!;
          mine.unshift(c);
          id = c.parents[0];
        }
        let base = branches[o.arg];
        for (const c of mine) {
          c.gone = true;
          const n = mk(c.msg, [base], lane[head] ?? 0, true);
          base = n.id;
        }
        branches[head] = base;
        snap('rebase', `Rebase ${head} onto ${o.arg}: ${mine.length} commit${mine.length === 1 ? '' : 's'} copied on top, history stays a line`);
      }
    }
  }
  return steps;
};

// ---------------------------------------------------------------- SQL join
export const joinSteps = ({left, right, type}: P): Step[] => {
  const out: string[][] = [];
  const steps: Step[] = [{tag: 'start', row: -1, matches: [], out: [], caption: `${type === 'left' ? 'LEFT JOIN' : 'INNER JOIN'} ${left.name} and ${right.name} ON ${left.cols[0]}`}];
  left.rows.forEach((r: string[], i: number) => {
    const m = right.rows.map((x: string[], j: number) => (x[0] === r[0] ? j : -1)).filter((j: number) => j >= 0);
    if (m.length) m.forEach((j: number) => out.push([r[0], r[1], right.rows[j][1]]));
    else if (type === 'left') out.push([r[0], r[1], 'NULL']);
    steps.push({tag: m.length ? 'match' : 'nomatch', row: i, matches: m, out: out.map((x) => [...x]), caption: m.length ? `${left.cols[0]} ${r[0]}: ${m.length} match${m.length > 1 ? 'es' : ''} → ${m.length} row${m.length > 1 ? 's' : ''}` : type === 'left' ? `${left.cols[0]} ${r[0]}: no match → kept with NULL` : `${left.cols[0]} ${r[0]}: no match → dropped`});
  });
  steps.push({tag: 'result', row: -1, matches: [], out: out.map((x) => [...x]), caption: `Result: ${out.length} row${out.length === 1 ? '' : 's'}`});
  return steps;
};

export const SIMS4: Record<string, (p: P) => Step[]> = {
  'algo.sort': sortSteps,
  'prog.recursion': recursionSteps,
  'algo.dp': dpSteps,
  'ai.agent': agentSteps,
  'ai.rag': ragSteps,
  'ai.mcp': mcpSteps,
  'sys.kafka': kafkaSteps,
  'sys.loadBalancer': lbSteps,
  'sys.dns': dnsSteps,
  'sec.jwt': jwtSteps,
  'dev.docker': dockerSteps,
  'dev.git': gitSteps,
  'db.join': joinSteps,
};

export const STEP_TAGS4: Record<string, (s: Step) => string> = Object.fromEntries(Object.keys(SIMS4).map((k) => [k, (s: Step) => s.tag]));
