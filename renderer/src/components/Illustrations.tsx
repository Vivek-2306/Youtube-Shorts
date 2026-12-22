// Animated illustrations, drawn in SVG so they always use the video's theme colours.
// Everything is a function of time `t` (seconds), so renders stay deterministic.
import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, FONT, WEIGHT, withAlpha} from '../theme';
import {clamp01, hash01, springAt} from '../motion';

type Art = React.FC<{a: string; t: number}>;
const W = '#f8fafc';
const DARK = '#0b1020';
const line = (color: string, w = 5) => ({stroke: color, strokeWidth: w, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none'});
const wave = (t: number, speed: number, phase = 0) => 0.5 + 0.5 * Math.sin(t * speed + phase);

const Server: Art = ({a, t}) => (
  <g>
    {[0, 1, 2].map((k) => {
      const y = 34 + k * 47;
      const load = 0.25 + 0.7 * wave(t, 2.1, k * 1.9);
      return (
        <g key={k}>
          <rect x={34} y={y} width={132} height={38} rx={9} fill={withAlpha(a, 0.2)} {...{stroke: a, strokeWidth: 4.5}} />
          <circle cx={52} cy={y + 19} r={5.5} fill={hash01(Math.floor(t * 5) + k * 13) > 0.35 ? '#34d399' : withAlpha('#34d399', 0.25)} />
          <circle cx={69} cy={y + 19} r={5.5} fill={hash01(Math.floor(t * 7) + k * 29) > 0.5 ? '#fbbf24' : withAlpha('#fbbf24', 0.25)} />
          <rect x={88} y={y + 14} width={64} height={10} rx={5} fill={withAlpha(W, 0.15)} />
          <rect x={88} y={y + 14} width={64 * load} height={10} rx={5} fill={W} />
        </g>
      );
    })}
  </g>
);

const Database: Art = ({a, t}) => {
  const scan = (t * 0.55) % 1;
  return (
    <g>
      <path d="M42 48v104c0 13 26 23 58 23s58-10 58-23V48" fill={withAlpha(a, 0.2)} stroke={a} strokeWidth={5} />
      {[82, 117].map((y) => (
        <path key={y} d={`M42 ${y}c0 13 26 23 58 23s58-10 58-23`} {...line(withAlpha(a, 0.75), 4.5)} />
      ))}
      <path d={`M42 ${48 + scan * 104}c0 13 26 23 58 23s58-10 58-23`} {...line(W, 6)} opacity={Math.sin(scan * Math.PI)} />
      <ellipse cx={100} cy={48} rx={58} ry={22} fill={a} />
      <ellipse cx={100} cy={48} rx={34} ry={11} fill={withAlpha(DARK, 0.35)} />
    </g>
  );
};

const Cloud: Art = ({a, t}) => (
  <g>
    <path d="M58 118a34 34 0 0 1 3-67 44 44 0 0 1 82 9 30 30 0 0 1 1 58z" fill={withAlpha(a, 0.28)} stroke={a} strokeWidth={5} strokeLinejoin="round" />
    {[0, 1].map((k) => {
      const p = (t * 0.8 + k * 0.5) % 1;
      const y = k ? 132 + p * 34 : 166 - p * 34;
      const x = k ? 122 : 80;
      const d = k ? 1 : -1;
      return <path key={k} d={`M${x} ${y - 14}v28M${x - 11} ${y + d * 3}l11 ${d * 11} 11 ${-d * 11}`} {...line(k ? a : W, 6)} opacity={Math.sin(p * Math.PI)} />;
    })}
  </g>
);

const Bolt: Art = ({a, t}) => {
  const s = 1 + 0.07 * Math.max(0, Math.sin(t * 5));
  return (
    <g>
      <circle cx={100} cy={100} r={76} {...line(withAlpha(a, 0.6), 5)} strokeDasharray="34 22" transform={`rotate(${t * 55} 100 100)`} />
      <circle cx={100} cy={100} r={58} fill={withAlpha(a, 0.2)} />
      <g transform={`translate(100 100) scale(${s}) translate(-100 -100)`}>
        <path d="M110 42L64 110h32l-8 48 48-70h-33z" fill={a} stroke={W} strokeWidth={4} strokeLinejoin="round" />
      </g>
      {[0, 1, 2].map((k) => {
        const p = (t * 1.6 + k / 3) % 1;
        return <path key={k} d={`M${26 - p * 18} ${74 + k * 26}h${22 * (1 - p)}`} {...line(W, 5)} opacity={1 - p} />;
      })}
    </g>
  );
};

const Lock: Art = ({a, t}) => {
  const loop = t % 4;
  const open = loop < 0.7 ? 1 : 1 - clamp01((loop - 0.7) / 0.18);
  const ring = clamp01((loop - 0.88) / 0.7);
  return (
    <g>
      <circle cx={100} cy={118} r={50 + 42 * ring} {...line(a, 5)} opacity={loop > 0.88 ? 1 - ring : 0} />
      <path d="M70 92V68a30 30 0 0 1 60 0v24" {...line(W, 11)} transform={`translate(0 ${-18 * open})`} />
      <rect x={50} y={90} width={100} height={78} rx={15} fill={a} />
      <circle cx={100} cy={122} r={10} fill={DARK} />
      <path d="M100 126v18" {...line(DARK, 8)} />
    </g>
  );
};

const Chip: Art = ({a, t}) => (
  <g>
    {[0, 1, 2].map((k) => {
      const o = 72 + k * 28;
      const p = (t * 0.9 + k * 0.31) % 1;
      const q = (t * 0.9 + k * 0.31 + 0.5) % 1;
      return (
        <g key={k}>
          <path d={`M${o} 54V18M${o} 146v36M54 ${o}H18M146 ${o}h36`} {...line(withAlpha(a, 0.65), 5)} />
          <circle cx={o} cy={18 + p * 36} r={5.5} fill={W} />
          <circle cx={o} cy={146 + q * 36} r={5.5} fill={W} />
          <circle cx={18 + q * 36} cy={o} r={5.5} fill={W} />
          <circle cx={146 + p * 36} cy={o} r={5.5} fill={W} />
        </g>
      );
    })}
    <rect x={52} y={52} width={96} height={96} rx={17} fill={withAlpha(a, 0.3)} stroke={a} strokeWidth={5} />
    <rect x={68} y={68} width={64} height={64} rx={11} fill={a} opacity={0.75 + 0.25 * wave(t, 4)} />
    <text x={100} y={112} textAnchor="middle" fontFamily={FONT} fontWeight={WEIGHT.black} fontSize={34} fill={DARK}>AI</text>
  </g>
);

const Phone: Art = ({a, t}) => {
  const loop = t % 2.6;
  const pop = loop < 0.25 ? loop / 0.25 : loop > 2.3 ? (2.6 - loop) / 0.3 : 1;
  const shake = loop < 0.5 ? Math.sin(loop * 50) * 2.5 * (1 - loop / 0.5) : 0;
  return (
    <g transform={`rotate(${shake} 100 100)`}>
      <rect x={58} y={20} width={84} height={160} rx={17} fill={withAlpha(a, 0.2)} stroke={a} strokeWidth={5} />
      <path d="M90 33h20" {...line(withAlpha(W, 0.5), 5)} />
      {[0, 1, 2, 3].map((k) => (
        <rect key={k} x={70} y={62 + k * 26} width={k % 2 ? 42 : 60} height={14} rx={7} fill={withAlpha(W, k === Math.floor(t * 2) % 4 ? 0.85 : 0.25)} />
      ))}
      <g transform={`translate(146 40) scale(${pop})`}>
        <circle r={24} fill="#f43f5e" />
        <text y={10} textAnchor="middle" fontFamily={FONT} fontWeight={WEIGHT.black} fontSize={29} fill="#fff">1</text>
      </g>
    </g>
  );
};

const Globe: Art = ({a, t}) => {
  const o = t * 1.7;
  const dot = {x: 100 + 88 * Math.cos(o), y: 100 + 26 * Math.sin(o)};
  const front = Math.sin(o) > 0;
  const Dot = <circle cx={dot.x} cy={dot.y} r={8} fill={W} />;
  return (
    <g>
      {front ? null : Dot}
      <circle cx={100} cy={100} r={62} fill={withAlpha(a, 0.28)} stroke={a} strokeWidth={5} />
      {[0, 1, 2].map((k) => (
        <ellipse key={k} cx={100} cy={100} rx={62 * Math.abs(Math.cos(t * 0.6 + (k * Math.PI) / 3))} ry={62} {...line(withAlpha(a, 0.75), 3.5)} />
      ))}
      <path d="M46 70h108M38 100h124M46 130h108" {...line(withAlpha(a, 0.6), 3.5)} />
      <ellipse cx={100} cy={100} rx={88} ry={26} {...line(withAlpha(W, 0.35), 3)} strokeDasharray="7 9" />
      {front ? Dot : null}
    </g>
  );
};

const Search: Art = ({a, t}) => {
  const pos = 1.5 - 1.5 * Math.cos(t * 1.3);
  const at = Math.round(pos);
  return (
    <g>
      {[0, 1, 2, 3].map((k) => (
        <rect key={k} x={26} y={26 + k * 38} width={120} height={28} rx={8} fill={k === at ? a : withAlpha(W, 0.14)} stroke={k === at ? W : withAlpha(a, 0.5)} strokeWidth={3} />
      ))}
      <g transform={`translate(${124 + 8 * Math.sin(t * 2)} ${44 + pos * 38})`}>
        <path d="M22 22l24 24" {...line(W, 13)} />
        <circle r={29} fill={withAlpha(DARK, 0.45)} stroke={W} strokeWidth={8} />
      </g>
    </g>
  );
};

const NODES = [[100, 34], [54, 94], [146, 94], [28, 158], [82, 158], [150, 160]];
const Graph: Art = ({a, t}) => {
  const step = (t * 1.6) % (NODES.length + 1);
  return (
    <g>
      {[[0, 1], [0, 2], [1, 3], [1, 4], [2, 5]].map(([x, y]) => (
        <path key={`${x}${y}`} d={`M${NODES[x][0]} ${NODES[x][1]}L${NODES[y][0]} ${NODES[y][1]}`} {...line(step >= y ? a : withAlpha(W, 0.25), 5)} />
      ))}
      {NODES.map(([x, y], k) => {
        const on = step >= k;
        const near = clamp01(1 - Math.abs(step - k - 0.3) * 2);
        return (
          <g key={k}>
            <circle cx={x} cy={y} r={19 + 13 * near} fill={withAlpha(a, 0.3 * near)} />
            <circle cx={x} cy={y} r={18} fill={on ? a : COLORS.bg1} stroke={on ? W : a} strokeWidth={4.5} />
          </g>
        );
      })}
    </g>
  );
};

const Queue: Art = ({a, t}) => (
  <g>
    <rect x={12} y={66} width={176} height={68} rx={34} fill={withAlpha(a, 0.16)} stroke={a} strokeWidth={5} />
    {[0, 1, 2].map((k) => {
      const p = (t * 0.32 + k / 3) % 1;
      const x = 16 + p * 126;
      return (
        <g key={k} opacity={Math.min(1, Math.sin(p * Math.PI) * 3)}>
          <rect x={x} y={84} width={44} height={32} rx={6} fill={k === 1 ? a : W} />
          <path d={`M${x + 5} 90l17 13 17-13`} {...line(DARK, 4)} />
        </g>
      );
    })}
    <path d="M70 38h60M118 26l13 12-13 12" {...line(withAlpha(W, 0.4 + 0.5 * wave(t, 4)), 6)} />
  </g>
);

const LINES = [[0, 62], [14, 78], [28, 48], [14, 86], [0, 30]];
const Code: Art = ({a, t}) => {
  const typed = (t * 2.2) % 7.5;
  return (
    <g>
      <rect x={20} y={30} width={160} height={140} rx={15} fill={withAlpha(a, 0.16)} stroke={a} strokeWidth={5} />
      <path d="M20 58h160" {...line(withAlpha(a, 0.7), 4)} />
      {['#f87171', '#fbbf24', '#34d399'].map((c, k) => <circle key={c} cx={38 + k * 16} cy={44} r={5} fill={c} />)}
      {LINES.map(([ind, len], k) => {
        const w = len * clamp01(typed - k);
        return (
          <g key={k}>
            <rect x={38 + ind} y={73 + k * 18} width={w} height={9} rx={4.5} fill={k % 2 ? a : W} opacity={0.9} />
            {typed >= k && typed < k + 1 ? <rect x={42 + ind + w} y={70 + k * 18} width={5} height={15} fill={W} /> : null}
          </g>
        );
      })}
    </g>
  );
};

const Rocket: Art = ({a, t}) => {
  const f = 1 + 0.25 * Math.sin(t * 31) + 0.15 * Math.sin(t * 47);
  return (
    <g>
      {[0, 1, 2, 3, 4].map((k) => {
        const p = (t * 1.5 + hash01(k)) % 1;
        const x = [24, 48, 152, 176, 36][k];
        return <path key={k} d={`M${x} ${10 + p * 150}v26`} {...line(withAlpha(W, 0.6), 4)} opacity={Math.sin(p * Math.PI)} />;
      })}
      <g transform={`translate(${Math.sin(t * 23) * 1.2} ${Math.sin(t * 2.4) * 6})`}>
        <path d={`M84 140q16 ${66 * f} 32 0z`} fill="#fb923c" />
        <path d={`M91 140q9 ${36 * f} 18 0z`} fill="#fde047" />
        <path d="M72 104l-24 34 26-4zM128 104l24 34-26-4z" fill={a} />
        <path d="M100 16c25 24 33 60 26 126H74c-7-66 1-102 26-126z" fill={W} />
        <path d="M100 16c11 11 19 24 23 40H77c4-16 12-29 23-40z" fill={a} />
        <circle cx={100} cy={86} r={14} fill={DARK} stroke={a} strokeWidth={6} />
      </g>
    </g>
  );
};

const Clock: Art = ({a, t}) => (
  <g>
    <circle cx={100} cy={100} r={74} fill={withAlpha(a, 0.18)} stroke={a} strokeWidth={6} />
    {Array.from({length: 12}, (_, k) => (
      <path key={k} d="M100 36v9" {...line(withAlpha(W, k % 3 ? 0.4 : 0.95), 5)} transform={`rotate(${k * 30} 100 100)`} />
    ))}
    <path d="M100 100V68" {...line(a, 9)} transform={`rotate(${t * 18} 100 100)`} />
    <path d="M100 108V48" {...line(W, 6)} transform={`rotate(${t * 150} 100 100)`} />
    <circle cx={100} cy={100} r={8} fill={W} />
  </g>
);

const Cart: Art = ({a, t}) => {
  const p = (t * 0.7) % 1;
  return (
    <g transform={`translate(${Math.sin(t * 2.2) * 5} 0)`}>
      <rect x={88} y={22 + 46 * clamp01(p * 2)} width={36} height={32} rx={6} fill={W} opacity={clamp01(p * 5) * clamp01((1 - p) * 5)} />
      <path d="M22 50h22l22 84h84l18-62H54" fill={withAlpha(a, 0.25)} stroke={a} strokeWidth={7} strokeLinejoin="round" strokeLinecap="round" />
      {[80, 136].map((x) => (
        <g key={x} transform={`rotate(${Math.sin(t * 2.2) * 40} ${x} 158)`}>
          <circle cx={x} cy={158} r={12} fill={DARK} stroke={W} strokeWidth={6} />
          <path d={`M${x} 150v16`} {...line(W, 3)} />
        </g>
      ))}
    </g>
  );
};

const Alert: Art = ({a, t}) => {
  const s = 1 + 0.05 * Math.sin(t * 6);
  return (
    <g>
      <circle cx={100} cy={108} r={64 + 26 * ((t * 0.9) % 1)} {...line('#f87171', 4)} opacity={1 - ((t * 0.9) % 1)} />
      <g transform={`translate(100 106) scale(${s}) translate(-100 -106)`}>
        <path d="M100 32l74 128H26z" fill="#f87171" stroke={a} strokeWidth={6} strokeLinejoin="round" />
        <path d="M100 78v38" {...line('#fff', 12)} />
        <circle cx={100} cy={138} r={7.5} fill="#fff" />
      </g>
    </g>
  );
};

const ART = {server: Server, database: Database, cloud: Cloud, bolt: Bolt, lock: Lock, chip: Chip, phone: Phone, globe: Globe, search: Search, graph: Graph, queue: Queue, code: Code, rocket: Rocket, clock: Clock, cart: Cart, alert: Alert};
export type ArtName = keyof typeof ART;
export const ART_NAMES = Object.keys(ART) as ArtName[];

// Whole-word matches ("api" must not match "rapid"); a trailing * matches any ending.
const WORDS: [ArtName, string][] = [
  ['lock', 'password* secur* auth* encrypt* hash hashes hashing token oauth jwt https login hacker* permission* secret*'],
  ['database', 'database* sql mysql postgres* nosql mongodb table* index indexes storage disk redis row rows record* replica* shard*'],
  ['queue', 'queue* message* kafka event* rabbitmq stream* pubsub async inbox email* notification*'],
  ['search', 'search* binary lookup find finds finding sorted sort sorting array* scan*'],
  ['graph', 'tree* graph* node nodes bfs dfs linked heap path paths trie recommendation*'],
  ['chip', 'ai llm* model models neural gpt claude gemini embedding* prompt* learning chatbot* transformer* gpu* rag agent*'],
  ['bolt', 'cache* caching fast faster fastest speed* latency performance instant* quick*'],
  ['server', 'server* backend load balancer traffic scale* scaling nginx container* docker kubernetes microservice* api apis request*'],
  ['cloud', 'cloud aws azure serverless deploy* cdn upload* download*'],
  ['globe', 'internet network* dns web website* browser* http tcp domain url distributed global world'],
  ['code', 'code coding function* javascript python typescript java rust recursion recursive loop* bug* compiler git variable* program* stack'],
  ['rocket', 'launch* release* released new update* announce* version startup*'],
  ['clock', 'time timeout* slow slower wait* second* minute* hour* millisecond* schedule* deadline'],
  ['cart', 'shop* cart order* checkout buy payment* store delivery'],
  ['alert', 'crash* fail* error* problem* down outage* broken wrong danger* attack*'],
  ['phone', 'phone* app apps mobile user* friend* photo* video* click* tap'],
];
const RULES = WORDS.map(([name, w]) => [name, new RegExp(`\\b(?:${w.split(' ').map((x) => (x.endsWith('*') ? x.slice(0, -1) + '\\w*' : x)).join('|')})\\b`, 'gi')] as const);
const FALLBACK: Record<string, ArtName> = {dsa: 'graph', system: 'server', ai: 'chip', news: 'rocket', origins: 'clock', maps: 'globe', business: 'cart'};

/** Illustration that fits the text best: heading matches count three times as much as narration matches. */
export const pickArt = (heading: string, body: string, category?: string): ArtName => {
  // the Node.js runtime is not a graph node
  const clean = (x: string) => x.replace(/\bnode(\.?js\b|\s+v?\d+)/gi, 'javascript');
  const [hd, bd] = [clean(heading), clean(body)];
  let best: ArtName | null = null;
  let top = 0;
  for (const [name, re] of RULES) {
    const score = 3 * (hd.match(re) || []).length + (bd.match(re) || []).length;
    if (score > top) {
      top = score;
      best = name;
    }
  }
  return best || FALLBACK[category || ''] || 'code';
};

export const Illustration: React.FC<{name: ArtName; size: number; accent: string}> = ({name, size, accent}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const A = ART[name];
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" style={{display: 'block', overflow: 'visible'}}>
      <A a={accent} t={frame / fps} />
    </svg>
  );
};

/**
 * The illustration on a 3D stage: a glass plate, an orbiting ring and the drawing sit at different depths and
 * swing slowly, so they shift against each other like a real object. CSS 3D only (no WebGL in the container).
 */
export const Hero3D: React.FC<{name: ArtName; size: number; accent: string; from?: number; instant?: boolean; icon?: string}> = ({name, size, accent, from = 0, instant = false, icon}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const s = springAt(frame, fps, from, 'bouncy');
  const scale = instant ? 0.86 + 0.14 * s : s;
  const spin = (1 - s) * (instant ? -40 : -110);
  const ry = Math.sin(t * 1.1) * 20 + spin;
  const rx = 10 + Math.cos(t * 0.9) * 6;
  const bob = Math.sin(t * 1.8) * size * 0.02;
  const plate = (z: number, alpha: number): React.CSSProperties => ({
    position: 'absolute',
    inset: '4%',
    borderRadius: size * 0.16,
    background: `linear-gradient(145deg, ${withAlpha(accent, alpha)}, ${withAlpha(accent, alpha * 0.25)})`,
    border: `${size * 0.007}px solid ${withAlpha(accent, 0.25 + alpha)}`,
    transform: `translateZ(${z}px)`,
  });
  return (
    <div style={{position: 'relative', width: size, height: size, flexShrink: 0, perspective: size * 2.6, opacity: instant ? 1 : clamp01(s * 2)}}>
      <div style={{position: 'absolute', left: '18%', right: '18%', bottom: -size * 0.03, height: size * 0.09, borderRadius: '50%', background: `radial-gradient(ellipse, ${withAlpha(accent, 0.5)}, transparent 70%)`, transform: `scale(${scale * (1 - bob / size)})`}} />
      <div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `translateY(${bob}px) scale(${scale}) rotateX(${rx}deg) rotateY(${ry}deg)`}}>
        <div style={plate(-size * 0.16, 0.1)} />
        <div style={plate(-size * 0.07, 0.22)} />
        <div style={{position: 'absolute', inset: '-9%', borderRadius: '50%', border: `${size * 0.012}px dashed ${withAlpha(accent, 0.8)}`, transform: `rotateX(74deg) rotateZ(${t * 40}deg)`}} />
        <div style={{position: 'absolute', inset: '12%', transform: `translateZ(${size * 0.12}px)`}}>
          {icon ? (
            <div style={{width: size * 0.76, height: size * 0.76, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: '"Noto Color Emoji", "Apple Color Emoji", sans-serif', fontSize: size * 0.54, lineHeight: 1}}>{icon}</div>
          ) : (
            <Illustration name={name} size={size * 0.76} accent={accent} />
          )}
        </div>
      </div>
    </div>
  );
};
