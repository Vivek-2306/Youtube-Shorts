import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, FONT, RADIUS, WEIGHT, withAlpha} from '../theme';
import {fitFont} from '../layout';
import {springAt, progress} from '../motion';

type Pt = {x: number; y: number};

/**
 * Boxes-and-arrows diagram. Nodes are placed in layers by their distance from node 0
 * (rows in portrait/square, columns in landscape). Each node appears at its cue frame,
 * edges draw in after both ends exist, and a "packet" dot travels the edges in order.
 */
export const FlowDiagram: React.FC<{
  nodes: string[];
  edges: [number, number][];
  cues: number[]; // frame each node appears
  accent: string;
  u: number;
  width: number;
  height: number;
  horizontal: boolean;
}> = ({nodes, edges, cues, accent, u, width, height, horizontal}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const n = nodes.length;

  // layer = BFS depth from node 0 (unreached nodes go after the deepest layer)
  const depth = new Array(n).fill(-1);
  depth[0] = 0;
  const q = [0];
  while (q.length) {
    const a = q.shift() as number;
    for (const [x, y] of edges) if (x === a && depth[y] < 0) (depth[y] = depth[a] + 1), q.push(y);
  }
  let maxD = Math.max(...depth);
  depth.forEach((d, i) => {
    if (d < 0) depth[i] = ++maxD;
  });
  const layers: number[][] = [];
  depth.forEach((d, i) => (layers[d] = [...(layers[d] || []), i]));
  const L = layers.length;
  const widest = Math.max(...layers.map((l) => l.length));

  // node box size
  const mainGap = (horizontal ? 70 : 64) * u;
  const crossGap = 28 * u;
  const boxW = horizontal ? (width - mainGap * (L - 1)) / L : Math.min(width * 0.72, (width - crossGap * (widest - 1)) / widest);
  const boxH = horizontal ? Math.min(170 * u, (height - crossGap * (widest - 1)) / widest) : Math.min(150 * u, (height - mainGap * (L - 1)) / L);
  const fontSize = Math.min(
    ...nodes.map((t) => fitFont(t, 44 * u, 24 * u, boxW - 40 * u, boxH - 30 * u, 1.15)),
  );

  const pos: Pt[] = new Array(n);
  layers.forEach((ids, li) => {
    ids.forEach((id, k) => {
      const cross = (k - (ids.length - 1) / 2) * ((horizontal ? boxH : boxW) + crossGap);
      if (horizontal) {
        const totalMain = L * boxW + (L - 1) * mainGap;
        pos[id] = {x: (width - totalMain) / 2 + li * (boxW + mainGap) + boxW / 2, y: height / 2 + cross};
      } else {
        const totalMain = L * boxH + (L - 1) * mainGap;
        pos[id] = {x: width / 2 + cross, y: (height - totalMain) / 2 + li * (boxH + mainGap) + boxH / 2};
      }
    });
  });

  // edge endpoints on box borders
  const anchor = (a: Pt, b: Pt): [Pt, Pt] => {
    if (horizontal) {
      const dir = b.x >= a.x ? 1 : -1;
      return [
        {x: a.x + (dir * boxW) / 2, y: a.y},
        {x: b.x - (dir * boxW) / 2, y: b.y},
      ];
    }
    const dir = b.y >= a.y ? 1 : -1;
    return [
      {x: a.x, y: a.y + (dir * boxH) / 2},
      {x: b.x, y: b.y - (dir * boxH) / 2},
    ];
  };
  const pathFor = (p: Pt, q2: Pt) =>
    horizontal
      ? `M ${p.x} ${p.y} C ${(p.x + q2.x) / 2} ${p.y}, ${(p.x + q2.x) / 2} ${q2.y}, ${q2.x} ${q2.y}`
      : `M ${p.x} ${p.y} C ${p.x} ${(p.y + q2.y) / 2}, ${q2.x} ${(p.y + q2.y) / 2}, ${q2.x} ${q2.y}`;
  const lerpBezier = (p: Pt, q2: Pt, t: number): Pt => {
    const c1 = horizontal ? {x: (p.x + q2.x) / 2, y: p.y} : {x: p.x, y: (p.y + q2.y) / 2};
    const c2 = horizontal ? {x: (p.x + q2.x) / 2, y: q2.y} : {x: q2.x, y: (p.y + q2.y) / 2};
    const mt = 1 - t;
    return {
      x: mt ** 3 * p.x + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t ** 3 * q2.x,
      y: mt ** 3 * p.y + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t ** 3 * q2.y,
    };
  };

  const edgeStart = edges.map(([a, b]) => Math.max(cues[a] ?? 0, cues[b] ?? 0));
  const allIn = Math.max(...edgeStart, ...cues) + Math.round(fps * 0.5);
  // packet: travels each edge in order, 0.6s per edge, looping
  const per = Math.round(fps * 0.6);
  const loop = Math.max(1, edges.length) * per;
  const pf = frame - allIn;
  const pe = pf >= 0 ? Math.floor((pf % loop) / per) : -1;
  const pt = pf >= 0 ? ((pf % loop) % per) / per : 0;

  return (
    <div style={{position: 'relative', width, height}}>
      <svg width={width} height={height} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth={6} markerHeight={6} orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={accent} />
          </marker>
        </defs>
        {edges.map(([a, b], i) => {
          if (!pos[a] || !pos[b]) return null;
          const [p, q2] = anchor(pos[a], pos[b]);
          const d = progress(frame, edgeStart[i] + 2, edgeStart[i] + 2 + Math.round(fps * 0.45));
          const len = Math.hypot(q2.x - p.x, q2.y - p.y) * 1.25 + 1;
          return (
            <path
              key={i}
              d={pathFor(p, q2)}
              stroke={accent}
              strokeWidth={4 * u}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={len}
              strokeDashoffset={len * (1 - d)}
              markerEnd={d > 0.95 ? 'url(#arrow)' : undefined}
              opacity={0.85}
            />
          );
        })}
        {pe >= 0 && edges[pe] && pos[edges[pe][0]] && pos[edges[pe][1]]
          ? (() => {
              const [p, q2] = anchor(pos[edges[pe][0]], pos[edges[pe][1]]);
              const c = lerpBezier(p, q2, pt);
              return (
                <g>
                  <circle cx={c.x} cy={c.y} r={16 * u} fill={withAlpha(accent, 0.25)} />
                  <circle cx={c.x} cy={c.y} r={8 * u} fill="#ffffff" />
                </g>
              );
            })()
          : null}
      </svg>
      {nodes.map((label, i) => {
        if (!pos[i]) return null;
        const s = springAt(frame, fps, cues[i] ?? 0, 'bouncy');
        const active = pe >= 0 && edges[pe] && (edges[pe][1] === i ? pt > 0.85 : false);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: pos[i].x - boxW / 2,
              top: pos[i].y - boxH / 2,
              width: boxW,
              height: boxH,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              padding: `0 ${18 * u}px`,
              boxSizing: 'border-box',
              borderRadius: RADIUS.md * u,
              background: i === 0 ? withAlpha(accent, 0.18) : COLORS.surfaceStrong,
              border: `${2.5 * u}px solid ${i === 0 || active ? accent : withAlpha('#ffffff', 0.16)}`,
              boxShadow: active ? `0 0 ${50 * u}px ${withAlpha(accent, 0.55)}` : `0 ${12 * u}px ${36 * u}px rgba(0,0,0,0.35)`,
              fontFamily: FONT,
              fontWeight: WEIGHT.bold,
              fontSize,
              lineHeight: 1.15,
              color: COLORS.text,
              opacity: Math.min(1, s * 1.2),
              transform: `scale(${0.6 + 0.4 * s})`,
            }}
          >
            {label}
          </div>
        );
      })}
    </div>
  );
};
