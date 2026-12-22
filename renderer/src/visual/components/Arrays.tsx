// Array algorithms: binary search, linear search, two pointers, sliding window.
import React from 'react';
import {COLORS, FONT, RADIUS, WEIGHT, withAlpha} from '../../theme';
import {springAt} from '../../motion';
import {Cell, CellState, Label, Pointer, VisualProps, ease, lerp, pair} from '../parts';

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));

/** Geometry of a horizontal strip of n cells centred in the stage. */
const strip = (n: number, W: number, H: number, u: number, yFrac = 0.45) => {
  const gapF = 0.14;
  const cell = Math.min(W / (n + (n - 1) * gapF), 150 * u, H * 0.3);
  const gap = cell * gapF;
  const total = n * cell + (n - 1) * gap;
  const x0 = (W - total) / 2 + cell / 2;
  // keep the strip low enough that a pointer above it (≈120u) clears the target chip
  const y = Math.max(H * yFrac, chipY(H, u) + 165 * u + cell / 2);
  return {cell, gap, xs: Array.from({length: n}, (_, i) => x0 + i * (cell + gap)), y};
};

const chipY = (H: number, u: number) => Math.max(H * 0.07, 34 * u);

/** Cells with a staggered entrance + index numbers. */
const Cells: React.FC<VisualProps & {state: (i: number) => CellState; scaleOf?: (i: number) => number}> = (v) => {
  const a: number[] = v.props.array;
  const g = strip(a.length, v.W, v.H, v.u);
  return (
    <>
      {a.map((val, k) => {
        const s = springAt(v.frame, v.fps, 2 + k * 2, 'snappy');
        return (
          <React.Fragment key={k}>
            <Cell x={g.xs[k]} y={g.y + (1 - s) * 40 * v.u} w={g.cell} value={fmt(val)} state={v.state(k)} accent={v.accent} u={v.u} opacity={s} scale={v.scaleOf ? v.scaleOf(k) : 1} />
            <Label x={g.xs[k]} y={g.y - g.cell / 2 - 22 * v.u} text={k} size={Math.min(22 * v.u, g.cell * 0.3)} color={withAlpha(COLORS.textDim, 0.6)} opacity={s} mono />
          </React.Fragment>
        );
      })}
    </>
  );
};

const TargetChip: React.FC<{text: string; v: VisualProps; x?: number}> = ({text, v, x}) => (
  <div style={{position: 'absolute', left: x ?? v.W / 2, top: chipY(v.H, v.u), transform: 'translate(-50%, -50%)', opacity: v.enter, padding: `${10 * v.u}px ${26 * v.u}px`, borderRadius: RADIUS.pill, border: `${2 * v.u}px solid ${withAlpha(v.accent, 0.6)}`, background: withAlpha(v.accent, 0.12), color: COLORS.text, fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 34 * v.u, whiteSpace: 'nowrap'}}>
    {text}
  </div>
);

/** x of a pointer that moves from its previous index to the current one during the step's transition. */
const px = (xs: number[], prevIdx: number | null | undefined, curIdx: number, p: number) => {
  const c = xs[Math.max(0, Math.min(xs.length - 1, curIdx))];
  if (prevIdx == null || prevIdx < 0) return c;
  return lerp(xs[Math.max(0, Math.min(xs.length - 1, prevIdx))], c, ease(p));
};

// ---------------------------------------------------------------- binary search
export const BinarySearch: React.FC<VisualProps> = (v) => {
  const a: number[] = v.props.array;
  const {prev, cur} = pair(v.steps, v.i);
  const g = strip(a.length, v.W, v.H, v.u);
  const dropped = new Set<number>(cur ? cur.dropped : []);
  const state = (k: number): CellState => (!cur ? 'idle' : cur.found === k ? 'good' : cur.mid === k ? 'active' : dropped.has(k) ? 'dim' : 'idle');
  const showRange = cur && cur.lo <= cur.hi && cur.found < 0;
  const yPtr = g.y + g.cell / 2 + 14 * v.u;
  return (
    <>
      <TargetChip text={`target = ${fmt(v.props.target)}`} v={v} x={v.portrait ? undefined : v.W * 0.32} />
      {showRange ? (
        <div style={{position: 'absolute', left: px(g.xs, prev?.lo, cur.lo, v.p) - g.cell / 2 - g.gap / 2, top: g.y - g.cell / 2 - g.gap / 2, width: px(g.xs, prev?.hi, cur.hi, v.p) - px(g.xs, prev?.lo, cur.lo, v.p) + g.cell + g.gap, height: g.cell + g.gap, borderRadius: RADIUS.md * v.u, border: `${2 * v.u}px dashed ${withAlpha(v.accent, 0.55)}`}} />
      ) : null}
      <Cells {...v} state={state} scaleOf={(k) => (cur && (cur.mid === k || cur.found === k) ? 1 + 0.08 * Math.sin(Math.min(1, v.p) * Math.PI) + 0.04 : 1)} />
      {showRange ? (
        <>
          <Pointer x={px(g.xs, prev?.lo, cur.lo, v.p)} y={yPtr} label="L" color={COLORS.textMuted} u={v.u} />
          <Pointer x={px(g.xs, prev?.hi, cur.hi, v.p)} y={yPtr} label="R" color={COLORS.textMuted} u={v.u} />
        </>
      ) : null}
      {cur ? (
        <div style={{position: 'absolute', left: v.portrait ? v.W / 2 : v.W * 0.66, top: v.portrait ? Math.min(v.H * 0.86, g.y + g.cell / 2 + 150 * v.u) : chipY(v.H, v.u), transform: 'translate(-50%, -50%)', display: 'flex', gap: 46 * v.u, fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 34 * v.u, color: COLORS.textMuted, whiteSpace: 'nowrap'}}>
          <span>checks <span style={{color: v.accent}}>{v.steps.slice(0, v.i + 1).filter((s) => s.mid >= 0 || s.found >= 0).length}</span></span>
          <span>left to search <span style={{color: COLORS.text}}>{cur.found >= 0 ? 1 : Math.max(0, cur.hi - cur.lo + 1)}</span></span>
        </div>
      ) : null}
      {cur && (cur.mid >= 0 || cur.found >= 0) ? (
        <Pointer x={g.xs[cur.found >= 0 ? cur.found : cur.mid]} y={g.y - g.cell / 2 - 50 * v.u} label={cur.found >= 0 ? 'found' : 'mid'} color={cur.found >= 0 ? COLORS.good : v.accent} u={v.u} below={false} opacity={Math.min(1, v.p * 3)} />
      ) : null}
    </>
  );
};

// ---------------------------------------------------------------- linear search
export const LinearSearch: React.FC<VisualProps> = (v) => {
  const {prev, cur} = pair(v.steps, v.i);
  const g = strip(v.props.array.length, v.W, v.H, v.u);
  const at = cur ? cur.at : -1;
  const state = (k: number): CellState => (!cur ? 'idle' : cur.found === k ? 'good' : k === at ? 'active' : k < at ? 'dim' : 'idle');
  return (
    <>
      <TargetChip text={`target = ${fmt(v.props.target)}`} v={v} />
      <Cells {...v} state={state} />
      {cur && at >= 0 && at < v.props.array.length ? (
        <Pointer x={px(g.xs, prev?.at, at, v.p)} y={g.y - g.cell / 2 - 50 * v.u} label={cur.found >= 0 ? 'found' : 'check'} color={cur.found >= 0 ? COLORS.good : v.accent} u={v.u} below={false} />
      ) : null}
      {cur ? <Label x={v.W / 2} y={g.y + g.cell / 2 + 70 * v.u} text={`checks: ${Math.min(at + 1, v.props.array.length)}`} size={32 * v.u} color={COLORS.textMuted} weight={WEIGHT.bold} /> : null}
    </>
  );
};

// ---------------------------------------------------------------- two pointers
export const TwoPointers: React.FC<VisualProps> = (v) => {
  const a: number[] = v.props.array;
  const {prev, cur} = pair(v.steps, v.i);
  const g = strip(a.length, v.W, v.H, v.u);
  const l = cur ? cur.l : 0, r = cur ? cur.r : a.length - 1;
  const state = (k: number): CellState => (!cur ? 'idle' : cur.found && (k === l || k === r) ? 'good' : k === l || k === r ? 'active' : k < l || k > r ? 'dim' : 'idle');
  const yPtr = g.y + g.cell / 2 + 14 * v.u;
  const sumColor = !cur || cur.sum == null ? COLORS.textMuted : cur.found ? COLORS.good : cur.sum < v.props.target ? COLORS.accent2 : COLORS.bad;
  return (
    <>
      <TargetChip text={`target sum = ${fmt(v.props.target)}`} v={v} />
      <Cells {...v} state={state} />
      {cur ? (
        <>
          <Pointer x={px(g.xs, prev?.l, l, v.p)} y={yPtr} label="L" color={v.accent} u={v.u} />
          <Pointer x={px(g.xs, prev?.r, r, v.p)} y={yPtr} label="R" color={v.accent} u={v.u} />
        </>
      ) : null}
      {cur && cur.sum != null ? (
        <Label x={v.W / 2} y={g.y - g.cell / 2 - 80 * v.u} text={`${fmt(a[l])} + ${fmt(a[r])} = ${fmt(cur.sum)}`} size={44 * v.u} color={sumColor} weight={WEIGHT.heavy} mono opacity={Math.min(1, v.p * 3)} />
      ) : null}
    </>
  );
};

// ---------------------------------------------------------------- sliding window
export const SlidingWindow: React.FC<VisualProps> = (v) => {
  const a: number[] = v.props.array;
  const k: number = v.props.k;
  const {prev, cur} = pair(v.steps, v.i);
  const g = strip(a.length, v.W, v.H, v.u, 0.46);
  const start = cur ? cur.start : 0;
  const x = px(g.xs, prev?.start, start, v.p);
  const inWin = (j: number) => cur && j >= start && j < start + k;
  const state = (j: number): CellState => (!cur ? 'idle' : inWin(j) ? (cur.final ? 'good' : 'window') : 'idle');
  const w = k * g.cell + (k - 1) * g.gap + g.gap * 1.2;
  return (
    <>
      <TargetChip text={`best sum of ${k} in a row`} v={v} />
      <Cells {...v} state={state} />
      {cur ? (
        <>
          <div style={{position: 'absolute', left: x - g.cell / 2 - g.gap * 0.6, top: g.y - g.cell / 2 - g.gap * 0.6, width: w, height: g.cell + g.gap * 1.2, borderRadius: RADIUS.md * v.u, border: `${4 * v.u}px solid ${cur.final ? COLORS.good : COLORS.accent2}`, boxShadow: `0 0 ${30 * v.u}px ${withAlpha(cur.final ? COLORS.good : COLORS.accent2, 0.35)}`}} />
          <Label x={x - g.cell / 2 + w / 2 - g.gap * 0.6} y={g.y + g.cell / 2 + 60 * v.u} text={`sum ${fmt(cur.sum)}`} size={38 * v.u} color={cur.final ? COLORS.good : COLORS.accent2} weight={WEIGHT.heavy} mono />
          <Label x={v.W / 2} y={g.y + g.cell / 2 + 130 * v.u} text={`best so far: ${fmt(cur.best)}`} size={30 * v.u} color={COLORS.textMuted} weight={WEIGHT.bold} />
        </>
      ) : null}
    </>
  );
};
