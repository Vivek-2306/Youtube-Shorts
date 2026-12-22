// Map maths shared by the server (validation) and the components: projections, true-area packing, map stretch.
// Self-contained (Node runs it with type stripping). All distances are km.
import {LAND, SHAPES} from './shapes.ts';

export type Pt = [number, number];
const R = 6371.0088;
const rad = Math.PI / 180;

const ALIASES: Record<string, string> = {
  'united states': 'USA', 'united states of america': 'USA', us: 'USA', america: 'USA', 'united kingdom': 'UK', britain: 'UK', 'great britain': 'UK',
  'democratic republic of the congo': 'DR Congo', 'united arab emirates': 'UAE', 'cote d ivoire': 'Ivory Coast', 'czech republic': 'Czechia', turkiye: 'Turkey', burma: 'Myanmar',
};
const key = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z]+/g, ' ').replace(/^the /, '').trim();
const INDEX: Record<string, string> = Object.fromEntries(Object.keys(SHAPES).map((n) => [key(n), n]));
/** Country name as drawn, or '' when unknown or left out on purpose (disputed borders). */
export const country = (v: unknown): string => {
  const k = key(typeof v === 'string' ? v : '');
  return ALIASES[k] || INDEX[k] || '';
};
export const label = (n: string) => (SHAPES[n].mainland ? `${n} (mainland)` : n);
export const areaText = (km2: number) => (km2 >= 1e6 ? `${(km2 / 1e6).toFixed(1)}M km²` : `${Math.round(km2 / 1000)}K km²`);
export const ratioText = (r: number) => (r >= 10 ? String(Math.round(r)) : r.toFixed(1).replace(/\.0$/, ''));

/** Equal-area projection centred on the country: every country drawn this way is at its true relative size. */
export const trueShape = (n: string): Pt[][] => {
  const {c, rings} = SHAPES[n];
  const l0 = c[0] * rad, p0 = c[1] * rad;
  return rings.map((r) => {
    const out: Pt[] = [];
    for (let i = 0; i < r.length; i += 2) {
      const dl = r[i] * rad - l0, p = r[i + 1] * rad;
      const k = Math.sqrt(2 / Math.max(1e-6, 1 + Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(dl)));
      out.push([R * k * Math.cos(p) * Math.sin(dl), -R * k * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(dl))]);
    }
    return out;
  });
};
/** The same points on a Mercator map (the usual web map), at the scale the map has on the equator. */
export const mercatorShape = (n: string): Pt[][] => {
  const {c, rings} = SHAPES[n];
  const y = (lat: number) => -R * Math.log(Math.tan(Math.PI / 4 + (Math.max(-84, Math.min(84, lat)) * rad) / 2));
  const y0 = y(c[1]);
  return rings.map((r) => {
    const out: Pt[] = [];
    for (let i = 0; i < r.length; i += 2) {
      let dl = r[i] - c[0];
      if (dl > 180) dl -= 360;
      if (dl < -180) dl += 360;
      out.push([R * dl * rad, y(r[i + 1]) - y0]);
    }
    return out;
  });
};
const ringArea = (r: Pt[]) => Math.abs(r.reduce((s, [x, y], i) => { const [x2, y2] = r[(i + 1) % r.length]; return s + x * y2 - x2 * y; }, 0) / 2);
export const shapeArea = (s: Pt[][]) => s.reduce((a, r) => a + ringArea(r), 0);
/** How many times bigger (by area) a Mercator map shows this country than it would on the equator. */
export const stretch = (n: string) => shapeArea(mercatorShape(n)) / shapeArea(trueShape(n));

export const bounds = (s: Pt[][]) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of s) for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return {x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2};
};
/** Middle of the biggest piece: where a country's name goes. */
export const labelPoint = (s: Pt[][]): Pt => {
  const b = bounds([[...s].sort((p, q) => ringArea(q) - ringArea(p))[0]]);
  return [b.cx, b.cy];
};
const inside = (s: Pt[][], px: number, py: number) => {
  let c = false;
  for (const r of s) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

const cache = new Map<string, Pt[] | null>();
/**
 * Places every country inside the base at true size, not rotated and not overlapping. Returns the offset (km) of each
 * one in the order given, or null when they don't all fit, so a video can never claim a fit that isn't real.
 */
export const pack = (base: string, items: string[]): Pt[] | null => {
  const id = [base, ...items].join('|');
  if (cache.has(id)) return cache.get(id)!;
  let res: Pt[] | null = null;
  // countries hug one corner so one large free area is left for the rest; try each corner in turn
  for (const [vx, vy] of [[0.35, 1], [1, 0.35], [-0.35, 1], [-1, 0.35], [0.35, -1], [1, -0.35], [-0.35, -1], [-1, -0.35]]) if ((res = tryPack(base, items, vx, vy))) break;
  cache.set(id, res);
  return res;
};
const tryPack = (base: string, items: string[], vx: number, vy: number): Pt[] | null => {
  const B = trueShape(base), b = bounds(B);
  const cell = Math.max(b.w, b.h) / 110;
  const nx = Math.ceil(b.w / cell), ny = Math.ceil(b.h / cell);
  const free = new Uint8Array(nx * ny);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) free[y * nx + x] = inside(B, b.x0 + (x + 0.5) * cell, b.y0 + (y + 0.5) * cell) ? 1 : 0;
  const out: Pt[] = new Array(items.length);
  const order = items.map((_, i) => i).sort((p, q) => SHAPES[items[q]].area - SHAPES[items[p]].area);
  for (const i of order) {
    const S = trueShape(items[i]), s = bounds(S);
    const w = Math.ceil(s.w / cell) + 1, h = Math.ceil(s.h / cell) + 1;
    const mask: Pt[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inside(S, s.x0 + (x + 0.5) * cell, s.y0 + (y + 0.5) * cell)) mask.push([x, y]);
    if (!mask.length) mask.push([0, 0]);
    let best: Pt | null = null, score = Infinity;
    for (let oy = -1; oy <= ny - h + 1; oy++) for (let ox = -1; ox <= nx - w + 1; ox++) {
      const v = vy * oy + vx * ox;
      if (v >= score) continue;
      if (mask.every(([x, y]) => { const X = ox + x, Y = oy + y; return X >= 0 && Y >= 0 && X < nx && Y < ny && free[Y * nx + X]; })) (score = v), (best = [ox, oy]);
    }
    if (!best) return null;
    for (const [x, y] of mask) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = best[0] + x + dx, Y = best[1] + y + dy; if (X >= 0 && Y >= 0 && X < nx && Y < ny) free[Y * nx + X] = 0; }
    out[i] = [b.x0 + best[0] * cell - s.x0, b.y0 + best[1] * cell - s.y0];
  }
  return out;
};

export const path = (s: Pt[][], f: (p: Pt) => Pt = (p) => p) =>
  s.map((r) => 'M' + r.map((p) => f(p).map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z').join('');
/** World land without any country borders. x: 0-360, y: 0-145 (84N to 61S). */
export const worldXY = (lon: number, lat: number): Pt => [lon + 180, 84 - lat];
export const lonLat = (r: number[]): Pt[] => {
  const o: Pt[] = [];
  let add = 0;
  for (let i = 0; i < r.length; i += 2) {
    // a coast that crosses the date line continues past the map edge instead of jumping back across the whole map
    if (i && Math.abs(r[i] - r[i - 2]) > 180) add += r[i] < r[i - 2] ? 360 : -360;
    o.push(worldXY(r[i] + add, r[i + 1]));
  }
  return o;
};
const wrap = (rings: Pt[][]) => rings.flatMap((r) => { const b = bounds([r]); return b.x1 > 360 ? [r, r.map(([x, y]): Pt => [x - 360, y])] : b.x0 < 0 ? [r, r.map(([x, y]): Pt => [x + 360, y])] : [r]; });
export const worldLand = () => wrap(LAND.map(lonLat));
export const worldCountry = (n: string) => SHAPES[n].rings.map(lonLat);
export const centre = (n: string): Pt => worldXY(SHAPES[n].c[0], SHAPES[n].c[1]);
export const areaOf = (n: string) => SHAPES[n].area;
