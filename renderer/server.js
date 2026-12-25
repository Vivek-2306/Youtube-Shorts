// Render service: POST /render {script, format?, brand?} -> MP4.
// Steps: narration -> TTS service (mp3 + word timings) -> Remotion render -> /files/jobs/<id>/out.mp4
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import {buildSrt} from './captions.js';
import {speak, unspeak} from './pronounce.js';
import {preflight, postflight, grabFrame} from './qc.js';
import {initApprovals, createApproval, getApproval, pendingJobs, notify, createReplies, approvedReplies, markReplies, sendInstagramKit} from './approvals.js';
import {normalizeStory} from './src/story/auto/spec.ts';
import {emoji, normalizeVisual} from './src/visual/spec.ts';
import {normalizeUi} from './src/cards/spec.ts'; // app-UI cards (flow map look) // shared with the Remotion components (Node strips the types)

const PORT = 3000;
const FPS = 30;
const DATA = '/data';
const TTS_URL = process.env.TTS_URL || 'http://tts:8000';
const VOICE = process.env.VOICE || 'en-US-AndrewNeural';
const TTS_RATE = process.env.TTS_RATE || '+5%';
const CHANNEL_NAME = process.env.CHANNEL_NAME || 'YourChannel';
const CHANNEL_HANDLE = process.env.CHANNEL_HANDLE || '';
const ACCENT = process.env.ACCENT || ''; // empty = colour by topic category
const DEFAULT_FORMAT = process.env.FORMAT || '9:16';
const JOB_TTL_DAYS = Number(process.env.JOB_TTL_DAYS || 7); // finished render folders older than this are deleted
const THEME = process.env.THEME || 'random'; // random | category | a name from src/themes.json
const THEMES = JSON.parse(fs.readFileSync(path.resolve('./src/themes.json'), 'utf8'));
const LAST_THEME_FILE = path.join(DATA, 'last-theme.txt');

// Colour theme per video: a fixed name, 'category' (default colours + pillar accent), or random without repeating the last one.
function pickTheme(requested) {
  const want = String(requested || THEME).trim().toLowerCase();
  if (THEMES[want]) return want;
  if (want === 'category' || want === 'none') return '';
  let last = '';
  try { last = fs.readFileSync(LAST_THEME_FILE, 'utf8').trim(); } catch { /* first video */ }
  const options = Object.keys(THEMES).filter((k) => k !== last);
  const pick = options[crypto.randomInt(options.length)];
  try { fs.writeFileSync(LAST_THEME_FILE, pick); } catch (e) { console.warn('theme memory:', e.message); }
  return pick;
}
const SELF = `http://localhost:${PORT}`; // Chromium inside this container fetches audio from here

const FORMATS = {'9:16': 'Short', '1:1': 'Square', '16:9': 'Wide'};
const CATEGORIES = ['dsa', 'system', 'ai', 'news', 'origins', 'maps', 'business'];
const LEAD_FRAMES = 6; // scene entrance plays before the narration starts
const PAD = 0.45; // seconds of breathing room after each scene's narration
const QC = !/^(0|off|false|no)$/i.test(process.env.QC || 'on'); // quality checks after each render
const LOUDNESS_TARGET = /^(off|none)$/i.test(process.env.LOUDNESS_TARGET || '') ? NaN : Number(process.env.LOUDNESS_TARGET || -14); // LUFS

const app = express();
app.use(express.json({limit: '2mb'}));

// Static files (audio for Chromium, finished videos for n8n). CORS open: internal network only.
app.use('/files', (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  next();
}, express.static(DATA));

let serveUrlPromise = null;
function getServeUrl() {
  if (!serveUrlPromise) {
    console.log('Bundling Remotion project (first render only)...');
    serveUrlPromise = bundle({entryPoint: path.resolve('./src/index.ts')}).catch((e) => {
      serveUrlPromise = null;
      throw e;
    });
  }
  return serveUrlPromise;
}

// Only one render at a time: Chromium + ffmpeg are heavy.
let queue = Promise.resolve();
const enqueue = (fn) => {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
};

// ---------- input cleaning: the LLM output is untrusted, so cap every field ----------
const str = (v, n) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, n) || undefined : undefined);
const list = (v, max, n) => (Array.isArray(v) ? v.map((x) => str(x, n)).filter(Boolean).slice(0, max) : undefined);
const side = (v) => (v && typeof v === 'object' ? {title: str(v.title, 24) || '', points: list(v.points, 4, 40) || []} : undefined);

function cleanScene(s) {
  const type = str(s.type, 20);
  const o = {
    type: ['hook', 'text', 'bullets', 'stat', 'compare', 'steps', 'flow', 'code', 'terminal', 'takeaway', 'outro'].includes(type) ? type : 'text',
    heading: str(s.heading, 90),
    text: str(s.text, 160),
    emphasis: list(s.emphasis, 4, 24),
    bullets: list(s.bullets, 5, 60),
    value: str(s.value, 12),
    label: str(s.label, 60),
    note: str(s.note, 110),
    left: side(s.left),
    right: side(s.right),
    steps: list(s.steps, 5, 48),
    nodes: list(s.nodes, 6, 24),
    edges: Array.isArray(s.edges)
      ? s.edges.filter((e) => Array.isArray(e) && e.length === 2 && e.every(Number.isInteger)).slice(0, 8)
      : undefined,
    code: s.code ? String(s.code).split('\n').slice(0, 12).map((l) => l.slice(0, 48)).join('\n') : undefined,
    lang: str(s.lang, 12),
    focus: Number.isInteger(s.focus) ? s.focus : undefined,
    command: str(s.command, 70),
    output: s.output ? String(s.output).split('\n').slice(0, 6).map((l) => l.slice(0, 60)).join('\n') : undefined,
    points: list(s.points, 3, 60),
    teaser: str(s.teaser, 70),
    icon: emoji(s.icon) || undefined,
    node: str(s.node, 22), // flow map look: stage name and what it does
    sub: str(s.sub, 40),
    ui: normalizeUi(s.ui) || undefined, // invalid -> dropped, the card keeps its normal body
    narration: String(s.narration).trim(),
    // Optional animated visual (algorithm / data structure / architecture). Invalid -> dropped, the scene keeps its normal layout.
    visual: (() => { try { return normalizeVisual(s.visual) || undefined; } catch { return undefined; } })(),
  };
  // A scene that claims a visual type without its data falls back to something that can render.
  const need = {
    bullets: () => o.bullets?.length,
    stat: () => o.value && /\d/.test(o.value),
    compare: () => o.left?.points.length && o.right?.points.length,
    steps: () => o.steps?.length >= 2,
    flow: () => o.nodes?.length >= 2,
    code: () => o.code,
    terminal: () => o.command,
    takeaway: () => o.points?.length || o.bullets?.length,
  };
  if (need[o.type] && !need[o.type]()) {
    o.type = o.bullets?.length ? 'bullets' : 'text';
    if (!o.text && o.type === 'text') o.text = o.note || o.label || undefined;
  }
  return o;
}

function validateScript(script) {
  if (!script || !Array.isArray(script.scenes) || script.scenes.length < 2) {
    throw new Error('script.scenes must be an array with at least 2 scenes');
  }
  for (const s of script.scenes) {
    if (!s.narration || typeof s.narration !== 'string') throw new Error('every scene needs narration');
  }
}

// Download the channel avatar into the job folder so Chromium loads it locally (and a bad URL can't break the render).
async function fetchAvatar(url, dir, id) {
  if (!url || !/^https:\/\//.test(url)) return null;
  try {
    const r = await fetch(url, {signal: AbortSignal.timeout(8000)});
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !type.startsWith('image/')) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 3 * 1024 * 1024) return null;
    const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg';
    fs.writeFileSync(path.join(dir, `avatar.${ext}`), buf);
    return `${SELF}/files/jobs/${id}/avatar.${ext}`;
  } catch (e) {
    console.warn('avatar download failed:', e.message);
    return null;
  }
}

// Background music: data/music/<mood>/*.mp3. Mood = the script's "mood", else the category's default mood
// (MOOD_OF below), else any mood folder; then data/music/bg.mp3; otherwise none. Never the same track twice in a row.
const MOODS = ['focus', 'upbeat', 'tense', 'curious', 'chill'];
const MOOD_OF = {dsa: 'focus', system: 'curious', ai: 'upbeat', news: 'upbeat', origins: 'curious', business: 'upbeat', maps: 'chill'};
let lastTrack = '';
const tracks = (sub) => { try { return fs.readdirSync(path.join(DATA, 'music', sub)).filter((f) => /\.(mp3|m4a|wav)$/i.test(f)).map((f) => `${sub}/${f}`); } catch { return []; } };
function pickMusic(category, mood) {
  const want = (str(mood, 20) || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
  for (const list of [tracks(want), tracks(MOOD_OF[category] || ''), tracks(category || ''), MOODS.flatMap(tracks)]) {
    const pool = list.length > 1 ? list.filter((t) => t !== lastTrack) : list;
    if (pool.length) {
      lastTrack = pool[Math.floor(Math.random() * pool.length)];
      return `${SELF}/files/music/${lastTrack.split('/').map(encodeURIComponent).join('/')}`;
    }
  }
  return fs.existsSync(path.join(DATA, 'music', 'bg.mp3')) ? `${SELF}/files/music/bg.mp3` : null;
}

// Sound effects in data/sfx (scripts/make-sfx.sh builds them). Missing ones are simply not played.
const LOOKS = ['classic', 'code', 'blueprint', 'iso', 'newsroom', 'flowmap']; // src/looks (slides videos only)
const SFX_NAMES = ['whoosh', 'pop', 'tick', 'chime', 'buzz', 'swish', 'riser', 'impact', 'ding', 'wrong', 'typing', 'click', 'glitch', 'stamp', 'sparkle'];
const sfxUrl = (name) => (fs.existsSync(path.join(DATA, 'sfx', `${name}.mp3`)) ? `${SELF}/files/sfx/${name}.mp3` : null);

async function doRender(body) {
  const script = body.script;
  validateScript(script);
  const id = crypto.randomBytes(6).toString('hex');
  const dir = path.join(DATA, 'jobs', id);
  fs.mkdirSync(dir, {recursive: true});
  const clean = script.scenes.map(cleanScene);
  // Automatic story: the plan is LLM output too, so it is checked and repaired here. Not usable -> normal slides.
  const storyNotes = [];
  let storyPlan = null;
  if (script.storyPlan && !script.story) {
    try { storyPlan = normalizeStory(script.storyPlan, clean, storyNotes); } catch (e) { storyNotes.push('story plan failed: ' + String(e.message).slice(0, 80)); }
    console.log(`[${id}] story plan: ${storyPlan ? 'ok' : 'NOT usable, using slides'}${storyNotes.length ? ' | ' + storyNotes.join(' | ') : ''}`);
  }
  const isStory = !!(script.story || storyPlan);
  const slidesWhy = isStory ? '' : str(script.storyError, 120) || (script.storyPlan ? 'the story plan was not usable' : '');

  // 1) TTS (the voice reads a pronunciation-fixed copy; captions keep the original words)
  const spoken = clean.map((s) => speak(s.narration, DATA));
  const ttsRes = await fetch(`${TTS_URL}/tts`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      job: id,
      voice: script.voice || VOICE,
      rate: script.rate || TTS_RATE,
      scenes: spoken.map((sp) => ({narration: sp.text})),
    }),
  });
  if (!ttsRes.ok) throw new Error(`TTS failed: ${ttsRes.status} ${await ttsRes.text()}`);
  const tts = await ttsRes.json();

  // 2) Build props (scene length = entrance lead + speech + short pause)
  // stories run as one flow, so the voice's trailing silence is trimmed to a short breath
  const speechSec = (t) => (isStory && t.words.length ? Math.min(t.duration, t.words[t.words.length - 1].end + 0.12) : t.duration);
  const scenes = clean.map((s, i) => ({
    ...s,
    audioUrl: `${SELF}/files/jobs/${id}/${tts.scenes[i].file}`,
    audioOffsetFrames: LEAD_FRAMES,
    durationFrames: LEAD_FRAMES + Math.ceil((speechSec(tts.scenes[i]) + PAD) * FPS),
    words: unspeak(tts.scenes[i].words, spoken[i]),
  }));
  const totalFrames = scenes.reduce((n, s) => n + s.durationFrames, 0);
  const pre = preflight({raw: script.scenes, scenes, spokenText: spoken, voiceWords: tts.scenes.map((t) => t.words), totalSec: totalFrames / FPS, targetSec: Number(body.targetSeconds) || undefined});
  if (slidesWhy) pre.unshift(`Made with slides, not as a story: ${slidesWhy}`);
  if (pre.length) console.log(`[${id}] preflight:`, pre.join(' | '));

  // Captions file for YouTube, timed exactly like the narration in the video.
  let at = 0;
  const srt = buildSrt(scenes.map((s) => {
    const startSec = (at + s.audioOffsetFrames) / FPS;
    at += s.durationFrames;
    return {narration: s.narration, words: s.words, startSec};
  }));
  fs.writeFileSync(path.join(dir, 'captions.srt'), srt);

  const b = {...(script.brand || {}), ...(body.brand || {})};
  const channel = str(b.channel, 40) || str(script.channel, 40) || CHANNEL_NAME;
  let handle = str(b.handle, 40) || CHANNEL_HANDLE || null;
  if (handle && !handle.startsWith('@')) handle = '@' + handle;
  const avatarUrl = await fetchAvatar(b.avatarUrl, dir, id);

  const category = CATEGORIES.includes(script.category) ? script.category : undefined;
  const inputProps = {
    scenes,
    totalFrames,
    channel,
    brand: {channel, handle, avatarUrl},
    category,
    accent: str(script.accent, 9) || ACCENT, // a fixed brand accent (if set) wins over the theme's accent
    theme: pickTheme(body.theme || script.theme),
    musicUrl: pickMusic(category, script.mood),
    story: str(script.story, 40), // unknown names fall back to normal scenes
    storyPlan,
    sfx: Object.fromEntries(SFX_NAMES.map((n) => [n, sfxUrl(n)])),
    look: isStory ? undefined : LOOKS.includes(body.look || script.look) ? body.look || script.look : 'classic',
    presenter: !isStory && [body.presenter, script.presenter].includes('bit') ? 'bit' : undefined, // on-screen host (src/presenter)
    screenTitle: isStory ? undefined : str(script.screenTitle, 42), // title band at the top for the whole video
  };

  // 3) Render
  const format = body.format || script.format || DEFAULT_FORMAT;
  const compId = isStory ? 'Short' : FORMATS[format] || 'Short'; // stories are drawn for 9:16
  const serveUrl = await getServeUrl();
  // 3D scenes need WebGL; without a graphics card that is drawn by the CPU (swangle)
  const has3d = !storyPlan && scenes.some((s) => ['toon.scene', 'anime.scene'].includes(s.visual?.component));
  const hasAnime = !storyPlan && scenes.some((s) => s.visual?.component === 'anime.scene');
  let logged = 0;
  const gl = has3d ? {chromiumOptions: {gl: 'swangle'}, timeoutInMilliseconds: 120000} : {};
  const composition = await selectComposition({serveUrl, id: compId, inputProps, ...gl});
  const outputLocation = path.join(dir, 'out.mp4');
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    outputLocation,
    inputProps,
    concurrency: has3d && !hasAnime ? 4 : 2, // anime: the software 3D driver already uses every core, more tabs are slower
    onProgress: ({progress}) => { if (progress >= logged + 0.1) { logged = Math.floor(progress * 10) / 10; console.log(`[${id}] rendered ${Math.round(progress * 100)}%`); } },
    ...gl,
    crf: 20,
  });

  // 4) Quality checks (warn only; never fail the render)
  let qc = {warnings: [...pre], frames: [], loudness: null, silences: []};
  if (QC) {
    try {
      const post = await postflight({file: outputLocation, dir, scenes, fps: FPS, target: LOUDNESS_TARGET});
      qc = {...post, warnings: [...pre, ...post.warnings]};
    } catch (e) {
      qc.warnings.push('QC failed: ' + String(e.message).slice(0, 80));
    }
  }
  fs.writeFileSync(path.join(dir, 'qc.json'), JSON.stringify(qc, null, 1));

  return {
    id,
    format: Object.keys(FORMATS).find((k) => FORMATS[k] === compId),
    durationSec: +(totalFrames / FPS).toFixed(1),
    sceneTypes: scenes.map((s) => s.type),
    visuals: scenes.map((s) => s.visual?.component).filter(Boolean),
    theme: inputProps.theme || 'category',
    style: isStory ? 'story' : 'slides',
    look: inputProps.look || null,
    presenter: inputProps.presenter || null,
    storyNotes: storyNotes.slice(0, 20),
    videoPath: `/files/jobs/${id}/out.mp4`,
    srt,
    qc: {warnings: qc.warnings, loudness: qc.loudness, frames: qc.frames.map((f) => ({...f, url: `http://renderer:${PORT}/files/jobs/${id}/${f.file}`}))},
    // n8n runs on the same Docker network, so it downloads from here:
    videoUrl: `http://renderer:${PORT}/files/jobs/${id}/out.mp4`,
  };
}

app.get('/health', (_req, res) => res.json({ok: true}));

// ---------- cleanup: delete old job folders (never one still waiting for approval) ----------
function pruneJobs() {
  const root = path.join(DATA, 'jobs');
  if (!fs.existsSync(root) || !(JOB_TTL_DAYS > 0)) return;
  const cutoff = Date.now() - JOB_TTL_DAYS * 864e5;
  const keep = pendingJobs();
  let n = 0;
  for (const name of fs.readdirSync(root)) {
    const p = path.join(root, name);
    try {
      const st = fs.statSync(p);
      if (st.isDirectory() && st.mtimeMs < cutoff && !keep.has(name)) {
        fs.rmSync(p, {recursive: true, force: true});
        n++;
      }
    } catch (e) {
      console.warn('prune:', name, e.message);
    }
  }
  if (n) console.log(`pruned ${n} job folder(s) older than ${JOB_TTL_DAYS} days`);
}

// ---------- approval via Telegram ----------
// POST /approvals {job, title, privacy, durationSec, issues[], timeoutHours, timeoutAction} -> {id, status}
app.post('/approvals', async (req, res) => {
  try {
    const b = req.body || {};
    if (!/^[a-f0-9]{12}$/.test(String(b.job))) throw new Error('job must be the render id');
    const out = await createApproval(b, path.join(DATA, 'jobs', b.job, 'out.mp4'));
    res.json(out);
  } catch (e) {
    console.error(e);
    res.status(500).json({error: String(e.message || e)});
  }
});

// GET /qc/:job/review-request?model=...  -> a ready Anthropic Messages request that shows Claude the review
// frames (as images) and asks for visual problems. Used by the optional "LLM: Frame Review" node in n8n.
app.get('/qc/:job/review-request', (req, res) => {
  try {
    const job = String(req.params.job);
    if (!/^[a-f0-9]{12}$/.test(job)) throw new Error('bad job id');
    const dir = path.join(DATA, 'jobs', job);
    const qc = JSON.parse(fs.readFileSync(path.join(dir, 'qc.json'), 'utf8'));
    const frames = (qc.frames || []).slice(0, 8);
    if (!frames.length) throw new Error('no review frames for this job');
    const content = [];
    for (const f of frames) {
      content.push({type: 'text', text: `Frame ${f.label} at ${f.t}s:`});
      content.push({type: 'image', source: {type: 'base64', media_type: 'image/jpeg', data: fs.readFileSync(path.join(dir, f.file)).toString('base64')}});
    }
    content.push({type: 'text', text: 'Review these frames.'});
    const model = String(req.query.model || 'claude-haiku-5-5').replace(/[^a-z0-9.-]/gi, '').slice(0, 40);
    res.json({
      reviewRequest: {
        model,
        max_tokens: 800,
        // a short checklist answer: no long thinking needed
        ...(/haiku/.test(model) ? {thinking: {type: 'disabled'}} : /sonnet-5-5/.test(model) ? {thinking: {type: 'between_tools'}} : {output_config: {effort: 'low'}}),
        system: 'You check frames from an auto-generated YouTube Short before it is published. List only real, visible problems a viewer would notice: text cut off or overlapping, text too small to read on a phone, elements outside the frame, empty or broken-looking frames, unreadable colour contrast, captions covering the animation. Ignore style preferences. ' +
          'Also pick the frame that makes the best cover image (big readable heading, the topic clear without sound, nothing cut off). ' +
          'Return ONLY JSON: {"ok": true|false, "issues": ["Frame <label>: <problem, max 15 words>"], "cover": "<label of the best cover frame>"} with at most 5 issues.',
        messages: [{role: 'user', content}],
      },
    });
  } catch (e) {
    res.status(400).json({error: String(e.message || e)});
  }
});

// GET /approvals/:id?wait=50 -> {id, job, status: pending|publish|newtopic|skip|timeout, decision}
app.get('/approvals/:id', async (req, res) => {
  const out = await getApproval(req.params.id, Number(req.query.wait) || 0);
  if (!out) return res.status(404).json({error: 'unknown approval id'});
  res.json(out);
});

// POST /notify {text} -> sends an HTML message to TELEGRAM_CHAT_ID (used by side branches such as the plan refill)
app.post('/notify', async (req, res) => {
  try {
    res.json(await notify((req.body || {}).text));
  } catch (e) {
    console.error(e);
    res.status(500).json({error: String(e.message || e)});
  }
});

// ---------- comment replies (Phase E): drafts from n8n -> Telegram buttons -> n8n posts the approved ones ----------
// POST /replies {items: [{commentId, videoId, videoTitle, author, text, kind, reply}]}
app.post('/replies', async (req, res) => {
  try { res.json(await createReplies((req.body || {}).items)); } catch (e) { console.error(e); res.status(500).json({error: String(e.message || e)}); }
});
// GET /replies/approved -> {items: [{id, commentId, reply}]}
app.get('/replies/approved', (_req, res) => res.json({items: approvedReplies()}));
// POST /replies/posted {posted: [id], failed: [{id, error}]}
app.post('/replies/posted', async (req, res) => {
  try { const b = req.body || {}; res.json(await markReplies(b.posted || [], b.failed || [])); } catch (e) { console.error(e); res.status(500).json({error: String(e.message || e)}); }
});

// ---------- Instagram kit (Phase D) ----------
// POST /instagram-kit {job, title, caption, cover: '<frame label from the frame review>', bestTime}
app.post('/instagram-kit', async (req, res) => {
  try {
    const b = req.body || {};
    if (!/^[a-f0-9]{12}$/.test(String(b.job))) throw new Error('job must be the render id');
    const dir = path.join(DATA, 'jobs', b.job);
    let frames = [];
    try { frames = JSON.parse(fs.readFileSync(path.join(dir, 'qc.json'), 'utf8')).frames || []; } catch { /* QC off */ }
    // the frame review's pick, else the hook (the first frame is built to read without sound)
    const f = frames.find((x) => b.cover && String(x.label) === String(b.cover)) || frames[0];
    const cover = await grabFrame(path.join(dir, 'out.mp4'), f ? f.t : 0.8, path.join(dir, 'cover.jpg'));
    res.json(await sendInstagramKit(dir, {...b, coverLabel: f && f.label}, cover));
  } catch (e) {
    console.error(e);
    res.status(500).json({error: String(e.message || e)});
  }
});

app.post('/render', async (req, res) => {
  try {
    const out = await enqueue(() => doRender(req.body || {}));
    res.json(out);
  } catch (e) {
    console.error(e);
    res.status(500).json({error: String(e.message || e)});
  }
});

app.listen(PORT, () => {
  console.log(`renderer listening on :${PORT}`);
  getServeUrl().catch((e) => console.error('bundle failed', e)); // warm up
  initApprovals(DATA);
  pruneJobs();
  setInterval(pruneJobs, 6 * 3600e3);
});
