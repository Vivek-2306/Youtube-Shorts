// Simulators for AI, programming and story visuals (same rules as sims.ts: pure, deterministic, captioned).
import {trace} from './mini';
import type {Step} from './sims';

type P = Record<string, any>;
const pct = (x: number) => (x >= 0.995 ? '>99%' : x < 0.01 ? '<1%' : Math.round(x * 100) + '%');
/** small deterministic hash -> 0..1 */
export const h01 = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 100000) / 100000;
};

// ---------------------------------------------------------------- AI
export const tokenizer = ({text, tokens}: P): Step[] => {
  const words = String(text).split(/\s+/).filter(Boolean).length;
  return [
    {phase: 'text', caption: 'Text goes in as letters'},
    {phase: 'split', caption: `Split into ${tokens.length} tokens (word pieces)`},
    {phase: 'ids', caption: 'Each token becomes a number the model reads'},
    {phase: 'count', caption: `${words} word${words > 1 ? 's' : ''} = ${tokens.length} tokens`},
  ];
};
export const tokenId = (t: string) => 100 + Math.floor(h01('tok:' + t) * 49000);

const CENTRES = [[0.24, 0.28], [0.74, 0.3], [0.3, 0.74], [0.76, 0.74]];
export const embeddingLayout = ({groups, query, near}: P) => {
  const pts: {label: string; group: number; x: number; y: number; left: boolean}[] = [];
  groups.forEach((g: P, gi: number) => {
    const [cx, cy] = CENTRES[gi];
    const away = Math.atan2(cy - 0.5, cx - 0.5); // items fan out away from the plot centre, the query comes from the centre side
    g.items.forEach((it: string, k: number) => {
      const a = away + (g.items.length === 1 ? 0 : (k / (g.items.length - 1) - 0.5) * 2.2);
      const r = 0.11 + 0.02 * h01(it + 'r');
      pts.push({label: it, group: gi, x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, left: Math.cos(a) < -0.2});
    });
  });
  const ng = Math.max(0, groups.findIndex((g: P) => g.label === near));
  const [cx, cy] = CENTRES[ng];
  const q = {label: query, x: cx + (0.5 - cx) * 0.3, y: cy + (0.5 - cy) * 0.3};
  const nearest = [...pts].map((p, i) => ({i, d: Math.hypot(p.x - q.x, p.y - q.y)})).sort((a, b) => a.d - b.d).slice(0, Math.min(3, pts.length)).map((x) => x.i);
  return {pts, q, nearest, group: ng};
};
export const embeddings = (p: P): Step[] => {
  const L = embeddingLayout(p);
  return [
    {phase: 'points', caption: 'Every word becomes a point (a list of numbers)'},
    {phase: 'groups', caption: 'Similar meanings land close together'},
    {phase: 'query', caption: `"${p.query}" becomes a point too`},
    {phase: 'nearest', caption: `Closest: ${L.nearest.map((i) => L.pts[i].label).join(', ')}`},
  ];
};

export const contextWindow = ({tokens, size}: P): Step[] => {
  const steps: Step[] = [{shown: size, caption: `The model can see ${size} tokens at a time`}];
  for (let n = size + 1; n <= tokens.length; n++) {
    const lost = tokens[n - size - 1];
    steps.push({shown: n, caption: `"${tokens[n - 1]}" comes in, "${lost}" falls out`});
  }
  const gone = tokens.slice(0, Math.max(0, tokens.length - size));
  steps.push({shown: tokens.length, final: true, caption: gone.length ? `Forgotten: ${gone.slice(0, 4).join(' ')}${gone.length > 4 ? '…' : ''}` : 'Everything still fits'});
  return steps;
};

export const softmax = (scores: number[], t: number) => {
  const z = scores.map((s) => s / Math.max(0.05, t));
  const m = Math.max(...z);
  const e = z.map((x) => Math.exp(x - m));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / sum);
};
export const temperature = ({prompt, options, temps}: P): Step[] => {
  const scores = options.map((o: P) => o.score);
  return temps.map((t: number) => {
    const probs = softmax(scores, t);
    // deterministic "sample": the same video always picks the same token
    const u = h01(`${prompt}|${t}`);
    let acc = 0, pick = probs.length - 1;
    for (let k = 0; k < probs.length; k++) if ((acc += probs[k]) >= u) { pick = k; break; }
    if (t <= 0.3) pick = probs.indexOf(Math.max(...probs));
    const top = probs.indexOf(Math.max(...probs));
    return {t, probs, pick, caption: `Temperature ${t}: picks "${options[pick].token}"`};
  });
};

export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
export const forward = ({layers, winner}: P) => {
  const acts: number[][] = [layers[0] === 1 ? [1] : Array.from({length: layers[0]}, (_, k) => 0.35 + 0.65 * h01('in' + k))];
  for (let l = 1; l < layers.length; l++) {
    const prev = acts[l - 1];
    const cur = Array.from({length: layers[l]}, (_, j) => {
      let s = 0;
      prev.forEach((a, i) => (s += a * (h01(`w${l}.${i}.${j}`) * 2 - 1) * 1.6));
      if (l === layers.length - 1 && j === winner) s += 2.2;
      return sigmoid(s);
    });
    acts.push(cur);
  }
  const last = acts[acts.length - 1];
  return {acts, probs: softmax(last.map((x) => x * 4), 1)};
};
export const neuralNet = (p: P): Step[] => {
  const {probs} = forward(p);
  const out = p.outputs[p.winner] || `output ${p.winner + 1}`;
  const steps: Step[] = [{layer: 0, caption: `Input: ${p.inputs.filter(Boolean).slice(0, 3).join(', ') || 'numbers'}`}];
  for (let l = 1; l < p.layers.length - 1; l++) steps.push({layer: l, caption: `Layer ${l}: each neuron weighs every input`});
  steps.push({layer: p.layers.length - 1, final: true, caption: `Output: ${out} (${pct(probs[p.winner])})`});
  return steps;
};

// ---------------------------------------------------------------- programming
export const codeTrace = ({code, lang}: P): Step[] => trace(code, lang, 40).steps.map((s) => ({...s}));

type Frame = {name: string; ret?: string};
export const callStack = ({fn, n, calls}: P): Step[] => {
  const steps: Step[] = [];
  const stack: Frame[] = [];
  const push = (name: string, caption: string) => (stack.push({name}), steps.push({frames: stack.map((f) => ({...f})), op: 'call', caption}));
  const popRet = (ret: string, caption: string) => {
    const f = stack.pop()!;
    steps.push({frames: stack.map((x) => ({...x})), op: 'return', popped: {...f, ret}, caption});
  };
  if (fn === 'factorial') {
    const go = (k: number): number => {
      push(`fact(${k})`, k > 1 ? `fact(${k}) needs fact(${k - 1}) first` : `fact(1): base case`);
      if (k <= 1) return (popRet('1', 'fact(1) returns 1'), 1);
      const r = go(k - 1) * k;
      popRet(String(r), `fact(${k}) returns ${k} × ${r / k} = ${r}`);
      return r;
    };
    go(n);
  } else if (fn === 'fib') {
    const go = (k: number): number => {
      push(`fib(${k})`, k > 1 ? `fib(${k}) calls fib(${k - 1}) and fib(${k - 2})` : `fib(${k}): base case`);
      if (k <= 1) return (popRet(String(k), `fib(${k}) returns ${k}`), k);
      const a = go(k - 1), b = go(k - 2);
      popRet(String(a + b), `fib(${k}) returns ${a} + ${b} = ${a + b}`);
      return a + b;
    };
    go(n);
  } else {
    for (const c of calls) {
      if (c.op === 'call') push(c.name, `${c.name} is called: new frame on top`);
      else if (stack.length) popRet(c.value || '', `${stack[stack.length - 1].name} returns${c.value ? ' ' + c.value : ''}: frame removed`);
    }
  }
  const result = fn === 'factorial' ? `fact(${n}) = ${[...Array(n)].reduce((a, _, k) => a * (k + 1), 1)}` : fn === 'fib' ? `fib(${n}) = ${steps.filter((x) => x.popped).at(-1)!.popped.ret}` : '';
  steps.push({frames: stack.map((f) => ({...f})), op: 'done', final: true, caption: stack.length ? 'Waiting on the stack' : result ? `Stack empty. ${result}` : 'Stack empty: everything returned'});
  return steps;
};

export const eventLoop = ({code}: P): Step[] => {
  const steps: Step[] = [];
  const out: string[] = [];
  const micro: string[] = [], tasks: string[] = [];
  const snap = (extra: P & {caption: string}) => steps.push({out: [...out], micro: [...micro], tasks: [...tasks], ...extra});
  for (const c of code) {
    if (c.type === 'log') (out.push(c.text), snap({run: c.text, from: 'code', tag: 'sync', caption: `console.log("${c.text}") runs right away`}));
    else if (c.type === 'timeout') (tasks.push(c.text), snap({run: '', from: 'code', added: 'tasks', tag: 'timeout', caption: `setTimeout: "${c.text}" waits in the task queue`}));
    else (micro.push(c.text), snap({run: '', from: 'code', added: 'micro', tag: 'promise', caption: `Promise.then: "${c.text}" waits in the microtask queue`}));
  }
  snap({run: '', tag: 'empty', caption: 'Script done: the call stack is empty'});
  while (micro.length) {
    const x = micro.shift()!;
    out.push(x);
    snap({run: x, from: 'micro', tag: 'micro', caption: `Microtasks first: "${x}" runs`});
  }
  while (tasks.length) {
    const x = tasks.shift()!;
    out.push(x);
    snap({run: x, from: 'tasks', tag: 'task', caption: `Then the task queue: "${x}" runs`});
  }
  snap({run: '', tag: 'done', final: true, caption: `Output: ${out.join(' ')}`});
  return steps;
};

// ---------------------------------------------------------------- story
export const journey = ({stops, legs}: P): Step[] => {
  const steps: Step[] = [{at: 0, caption: stops[0].label}];
  for (let k = 1; k < stops.length; k++) {
    steps.push({at: k, final: k === stops.length - 1, caption: legs[k - 1] || `${stops[k - 1].label} → ${stops[k].label}`});
  }
  return steps;
};

export const SIMS2: Record<string, (p: P) => Step[]> = {
  'ai.tokenizer': tokenizer,
  'ai.embeddings': embeddings,
  'ai.contextWindow': contextWindow,
  'ai.temperature': temperature,
  'ai.neuralNet': neuralNet,
  'prog.codeTrace': codeTrace,
  'prog.callStack': callStack,
  'prog.eventLoop': eventLoop,
  'story.journey': journey,
};

export const STEP_TAGS2: Record<string, (s: Step) => string> = {
  'ai.tokenizer': (s) => s.phase,
  'ai.embeddings': (s) => s.phase,
  'ai.contextWindow': (s) => (s.final ? 'done' : 'slide'),
  'ai.temperature': (s) => (s.t < 0.7 ? 'low' : s.t <= 1.3 ? 'mid' : 'high'),
  'ai.neuralNet': (s) => (s.final ? 'output' : s.layer === 0 ? 'input' : 'layer'),
  'prog.codeTrace': (s) => s.kind,
  'prog.callStack': (s) => s.op,
  'prog.eventLoop': (s) => s.tag,
  'story.journey': (s) => (s.final ? 'arrive' : 'move'),
};
