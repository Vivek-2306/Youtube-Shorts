// Quality checks around a render.
//   preflight(): before rendering — animations that were dropped, beat phrases the voice never says,
//                pronunciation fixes that could not be lined up, headings that may not fit, odd lengths.
//   postflight(): after rendering — loudness (normalised to the target, -14 LUFS like YouTube), long
//                silences, and still frames at every scene / animation step for a quick visual review.
// Everything here only warns: a QC problem never fails a render. Results go to data/jobs/<id>/qc.json,
// which the Telegram review picks up (warnings in the caption, frames as an album).
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

// ffmpeg: Remotion ships one inside node_modules (no extra install); fall back to the system one.
function ffmpeg() {
  const root = path.join(process.cwd(), 'node_modules', '@remotion');
  try {
    for (const d of fs.readdirSync(root)) {
      const bin = path.join(root, d, 'ffmpeg');
      if (d.startsWith('compositor-') && fs.existsSync(bin)) {
        const dir = path.dirname(bin);
        return {bin, env: {...process.env, LD_LIBRARY_PATH: [dir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':'), DYLD_LIBRARY_PATH: dir}};
      }
    }
  } catch {}
  return {bin: 'ffmpeg', env: process.env};
}

function run(args, timeoutMs = 120000) {
  const {bin, env} = ffmpeg();
  return new Promise((resolve) => {
    const p = spawn(bin, ['-hide_banner', '-nostdin', ...args], {env});
    let err = '';
    p.stderr.on('data', (d) => (err = (err + d).slice(-200000)));
    const t = setTimeout(() => p.kill('SIGKILL'), timeoutMs);
    p.on('error', (e) => (clearTimeout(t), resolve({code: -1, err: String(e.message)})));
    p.on('close', (code) => (clearTimeout(t), resolve({code, err})));
  });
}

// Same matching as the renderer's phraseIndex() (src/visual/timeline.ts): a beat lands if its first keyword
// is spoken (ideally followed by the second), else any keyword. So "not heard" here = really not timed.
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9+#.]/g, '');
const STOP = new Set('a an the and or but of to in on at for with by from is are was were be it its this that as if then so do can will just you your we they there here what when how why which who not no'.split(' '));
const keys = (s) => String(s || '').split(/[\s/\-_,:()]+/).map(norm).filter((w) => w.length > 1 && !STOP.has(w));
const same = (a, b) => {
  if (!a || !b) return false;
  if (a === b) return true;
  const n = Math.min(a.length, b.length);
  return n >= 4 && a.slice(0, Math.max(4, n - 2)) === b.slice(0, Math.max(4, n - 2));
};

/** 'exact' when the beat's first keywords are spoken together, 'loose' when only some keyword is, else false. */
export function spoken(words, phrase) {
  const k = keys(phrase);
  if (!k.length) return false;
  const ws = (words || []).map((w) => norm(w.text));
  for (let i = 0; i < ws.length; i++) if (same(k[0], ws[i]) && (k.length === 1 || ws.slice(i + 1, i + 5).some((w) => same(k[1], w)))) return 'exact';
  return ws.some((w) => k.some((x) => same(x, w))) ? 'loose' : false;
}

/**
 * raw: the scenes as sent; scenes: cleaned scenes with their voice words; spoken: speak() results;
 * voiceWords: the words exactly as the voice returned them (to spot pronunciation fallbacks).
 */
export function preflight({raw, scenes, spokenText, voiceWords, totalSec, targetSec}) {
  const w = [];
  scenes.forEach((s, i) => {
    const n = `Scene ${i + 1}`;
    const r = raw[i] || {};
    if (r.visual && !s.visual) w.push(`${n}: animation ${String(r.visual.component || '?').slice(0, 30)} was invalid, shown as text`);
    if (s.visual) {
      const ons = [...(s.visual.beats || []).map((b) => b.on), ...(s.visual.props?.events || []).map((e) => e.on)].filter(Boolean);
      const missing = ons.filter((on) => !spoken(s.words, on)).map((on) => `"${on}"`);
      const loose = ons.filter((on) => spoken(s.words, on) === 'loose').map((on) => `"${on}"`);
      if (missing.length) w.push(`${n}: beat ${missing.slice(0, 2).join(', ')} not heard in the voice, timed automatically`);
      if (loose.length) w.push(`${n}: beat ${loose.slice(0, 2).join(', ')} only partly matches the voice, check its timing`);
    }
    if (spokenText[i]?.changed && s.words === voiceWords[i]) w.push(`${n}: pronunciation fix could not be lined up, captions show the spoken spelling`);
    if (String(s.heading || '').length > 64) w.push(`${n}: heading is long (${String(s.heading).length} chars), may wrap to 3 lines`);
    if (!(s.words || []).length) w.push(`${n}: no voice timings, captions evenly spread`);
  });
  const maxSec = targetSec ? targetSec + 15 : 75;
  if (totalSec > maxSec) w.push(`Video is ${Math.round(totalSec)}s, above the ${maxSec}s cap`);
  if (targetSec && totalSec < targetSec * 0.8) w.push(`Video is ${Math.round(totalSec)}s, shorter than the ${targetSec}s target`);
  else if (totalSec < 25) w.push(`Video is only ${Math.round(totalSec)}s`);
  return w;
}

async function loudness(file) {
  const {code, err} = await run(['-i', file, '-vn', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']);
  if (code !== 0) return null;
  const a = err.lastIndexOf('{'), b = err.lastIndexOf('}');
  try {
    return JSON.parse(err.slice(a, b + 1));
  } catch {
    return null;
  }
}

async function silences(file, minSec) {
  const {err} = await run(['-i', file, '-vn', '-af', `silencedetect=noise=-45dB:d=${minSec}`, '-f', 'null', '-']);
  const out = [];
  const re = /silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g;
  let m;
  while ((m = re.exec(err))) out.push({start: +(m[1] - m[2]).toFixed(2), duration: +(+m[2]).toFixed(2)});
  return out;
}

/** Two-pass loudnorm to `target` LUFS (video copied, audio re-encoded). Replaces the file in place. */
async function normalise(file, target, m) {
  const tmp = file.replace(/\.mp4$/, '.norm.mp4');
  const af = `loudnorm=I=${target}:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  const {code, err} = await run(['-y', '-i', file, '-map', '0', '-c:v', 'copy', '-af', af, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', tmp], 300000);
  if (code !== 0 || !fs.existsSync(tmp)) {
    try { fs.unlinkSync(tmp); } catch {}
    throw new Error('loudnorm failed: ' + err.slice(-300));
  }
  fs.renameSync(tmp, file);
}

/** Frame times: the middle of each plain scene; two moments (mid-animation and the result) for animated ones. */
export function framePoints(scenes, fps, max = 10) {
  const pts = [];
  let at = 0;
  scenes.forEach((s, i) => {
    const d = s.durationFrames / fps;
    const name = s.visual ? s.visual.component.split('.').pop() : s.type;
    if (s.visual) {
      pts.push({t: at + d * 0.45, label: `${i + 1} · ${name} (middle)`, prio: 1});
      pts.push({t: at + d * 0.88, label: `${i + 1} · ${name} (result)`, prio: 0});
    } else pts.push({t: at + d * 0.6, label: `${i + 1} · ${name}`, prio: i === 0 ? 1 : 2});
    at += d;
  });
  return pts
    .map((p, k) => ({...p, k}))
    .sort((a, b) => a.prio - b.prio || a.k - b.k)
    .slice(0, max)
    .sort((a, b) => a.t - b.t)
    .map(({t, label}) => ({t: +t.toFixed(2), label}));
}

export async function postflight({file, dir, scenes, fps, target = -14}) {
  const warnings = [];
  const out = {loudness: null, silences: [], frames: [], warnings};
  // loudness
  const m = await loudness(file);
  if (!m || !isFinite(+m.input_i)) warnings.push('No audio could be measured (silent video?)');
  else {
    out.loudness = {before: +m.input_i, peak: +m.input_tp};
    if (Number.isFinite(target) && Math.abs(+m.input_i - target) > 1) {
      try {
        await normalise(file, target, m);
        const after = await loudness(file);
        out.loudness.after = after ? +after.input_i : null;
        out.loudness.peak = after ? +after.input_tp : out.loudness.peak;
      } catch (e) {
        warnings.push('Loudness not normalised: ' + String(e.message).slice(0, 80));
      }
    }
    const final = out.loudness.after ?? out.loudness.before;
    if (Number.isFinite(target) && Math.abs(final - target) > 2) warnings.push(`Loudness ${final.toFixed(1)} LUFS (target ${target})`);
  }
  // silences (scene gaps are ~0.7 s; anything near 2 s sounds like a dead spot)
  out.silences = (await silences(file, 1.6)).filter((s) => s.start > 0.5);
  if (out.silences.length) warnings.push(`Silence of ${out.silences[0].duration}s at ${out.silences[0].start}s` + (out.silences.length > 1 ? ` (+${out.silences.length - 1} more)` : ''));
  // frames
  const pts = framePoints(scenes, fps);
  for (let k = 0; k < pts.length; k++) {
    const name = `qc-${String(k).padStart(2, '0')}.jpg`;
    const {code} = await run(['-y', '-ss', String(pts[k].t), '-i', file, '-frames:v', '1', '-vf', 'scale=540:-2', '-q:v', '5', path.join(dir, name)], 60000);
    if (code === 0 && fs.existsSync(path.join(dir, name))) out.frames.push({file: name, t: pts[k].t, label: pts[k].label});
  }
  if (!out.frames.length) warnings.push('Could not grab review frames');
  return out;
}

// One full-resolution still (the Instagram cover). Returns the file, or '' when ffmpeg fails.
export async function grabFrame(file, t, out) {
  const {code} = await run(['-y', '-ss', String(Math.max(0, Number(t) || 0)), '-i', file, '-frames:v', '1', '-q:v', '2', out], 60000);
  return code === 0 && fs.existsSync(out) ? out : '';
}
