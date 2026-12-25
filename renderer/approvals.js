// Telegram approval: send the rendered MP4 with buttons, then poll Telegram (getUpdates) for the tap.
// The same poll also takes topic requests: "/short <topic> | <use case>" (or any plain message, after a confirm tap)
// starts the n8n workflow through its "Telegram request" webhook.
// Polling means no public URL / webhook is needed: this works on a laptop behind NAT.
// State lives in /data/approvals.json so a container restart doesn't lose a pending approval.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const CHAT_ID = process.env.TELEGRAM_CHAT_ID || '';
const API = (process.env.TELEGRAM_API || 'https://api.telegram.org').replace(/\/$/, '');
const MAX_UPLOAD = 49 * 1024 * 1024; // Bot API upload limit is 50 MB
const N8N_TOPIC_WEBHOOK = process.env.N8N_TOPIC_WEBHOOK || 'http://n8n:5678/webhook/shorts-topic';
const MAX_REQUESTS_PER_DAY = Number(process.env.MAX_REQUESTS_PER_DAY || 5);
const SEND_FRAMES = !/^(0|off|false|no)$/i.test(process.env.APPROVAL_FRAMES || 'on'); // QC frames as an album under the video

const ACTIONS = {
  publish: {button: '✅ Publish', label: '✅ Approved: uploading to YouTube'},
  newtopic: {button: '🔁 New topic', label: '🔁 Skipped: making a new video on another topic'},
  skip: {button: '❌ Skip', label: '❌ Skipped: nothing will be uploaded'},
};

let STATE_FILE = '/data/approvals.json';
let state = {offset: 0, items: {}, requests: {}, started: [], replies: {}};
let polling = false;

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const save = () => {
  // Forget decided approvals after 14 days so the file stays small.
  const cutoff = Date.now() - 14 * 864e5;
  for (const [id, it] of Object.entries(state.items)) if (it.status !== 'pending' && it.createdAt < cutoff) delete state.items[id];
  for (const [id, r] of Object.entries(state.requests || {})) if (r.createdAt < Date.now() - 864e5) delete state.requests[id];
  state.started = (state.started || []).filter((t) => t > Date.now() - 864e5);
  // comment replies: forget them a week after they were drafted
  for (const [id, r] of Object.entries(state.replies || {})) if (r.createdAt < Date.now() - 7 * 864e5) delete state.replies[id];
  fs.writeFileSync(STATE_FILE + '.tmp', JSON.stringify(state));
  fs.renameSync(STATE_FILE + '.tmp', STATE_FILE);
};

export const telegramConfigured = () => Boolean(TOKEN && CHAT_ID);

async function tg(method, body, timeoutMs = 30000) {
  const isForm = body instanceof FormData;
  const r = await fetch(`${API}/bot${TOKEN}/${method}`, {
    method: 'POST',
    headers: isForm ? undefined : {'Content-Type': 'application/json'},
    body: isForm ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const j = await r.json().catch(() => ({ok: false, description: `HTTP ${r.status}`}));
  if (!j.ok) throw new Error(`Telegram ${method}: ${j.description || r.status}`);
  return j.result;
}

// Plain notification to the owner's chat (HTML parse mode, max 4096 chars).
export async function notify(text) {
  if (!telegramConfigured()) throw new Error('TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not set for the renderer');
  const t = String(text || '').slice(0, 4000);
  if (!t.trim()) throw new Error('text is empty');
  const m = await tg('sendMessage', {chat_id: CHAT_ID, text: t, parse_mode: 'HTML', disable_web_page_preview: true});
  return {ok: true, messageId: m.message_id};
}

const keyboard = (id) => ({
  inline_keyboard: [[
    {text: ACTIONS.publish.button, callback_data: `ap:${id}:publish`},
    {text: ACTIONS.newtopic.button, callback_data: `ap:${id}:newtopic`},
  ], [{text: ACTIONS.skip.button, callback_data: `ap:${id}:skip`}]],
});

// Telegram captions are capped at 1024 characters. Never cut through an HTML tag (Telegram rejects the whole
// message): shorten the fact-check list first, and only as a last resort drop the formatting.
const CAPTION_BUDGET = 900; // leaves room for the decision line added by finish()
function fitHtml(html, max) {
  if (html.length <= max) return html;
  const plain = html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  return esc(plain.slice(0, max - 40)) + '…';
}
function captionFor(o) {
  const all = o.issues || [];
  const build = (n, len) => {
    const issues = all.slice(0, n);
    let c = `🎬 <b>Review new Short</b>\n${esc(o.title)}\n${o.durationSec ? Math.round(o.durationSec) + 's · ' : ''}will upload as <b>${esc(o.privacy || 'private')}</b>`;
    if (o.requested) c += `\n📨 <b>Your Telegram request</b> (🔁 makes a fresh version of it)`;
    if (o.show) c += `\n\n📺 <b>Show:</b> ${esc(String(o.show).slice(0, 120))}`;
    if (o.beat && o.beat.verdict) c += `\n🏁 <b>vs competition:</b> ${{beats: 'beats them ✅', close: 'close', behind: 'behind ⚠️'}[o.beat.verdict] || esc(o.beat.verdict)} · edge ${o.beat.edge ? '✓' : '✗'} · hook ${esc(o.beat.hook || '')}${o.beat.gap ? ' · fills: ' + esc(String(o.beat.gap).slice(0, 80)) : ''}${o.beat.edits ? ` · ${o.beat.edits} line(s) rewritten` : ''}${o.beat.copy && o.beat.copy.length ? ' · too close: ' + esc(o.beat.copy.join('; ').slice(0, 120)) : ''}`;
    if (o.art && o.art.look) c += `\n🎨 <b>Look:</b> ${esc(o.art.look)} · ${esc(o.art.pace || 'normal')} pace · ${esc(o.art.mood || '')}${o.art.why ? ' · ' + esc(String(o.art.why).slice(0, 120)) : ''}`;
    if (o.brief && o.brief.edge) c += `\n🥊 <b>Competition:</b> top Short ${Number(o.brief.most) >= 1e6 ? (Number(o.brief.most) / 1e6).toFixed(1) + 'M' : Math.round(Number(o.brief.most) / 1e3) + 'K'} views · <b>our edge:</b> ${esc(String(o.brief.edge).slice(0, 200))}`;
    if (o.presenter && o.presenter.why) c += `\n🤖 <b>Bit:</b> ${o.presenter.on ? 'on' : 'off'} · ${esc(String(o.presenter.why))}`;
    if (o.critic && o.critic.score) c += `\n✍️ <b>Script critic:</b> ${o.critic.score}/10${o.critic.edits || o.critic.cut ? ` · ${o.critic.edits} line(s) rewritten${o.critic.cut ? `, ${o.critic.cut} scene(s) cut` : ''}` : ' · kept as written'}`;
    if (o.hook) c += `${o.show ? '\n' : '\n\n'}🎣 <b>Hook:</b> ${esc(String(o.hook).slice(0, 160))}`;
    if (o.theme) c += `\n🎨 <b>Theme:</b> ${esc(o.theme)}`;
    if (Array.isArray(o.visuals) && o.visuals.length) c += `\n🎞 <b>Animated:</b> ${esc(o.visuals.slice(0, 4).map((v) => String(v).split('.').pop().replace(/([A-Z])/g, ' $1').toLowerCase()).join(', ').slice(0, 120))}`;
    if (o.question) c += `\n💬 <b>Comment question:</b> ${esc(String(o.question).slice(0, 140))}`;
    const cut = (s, l) => esc(String(s).length > l ? String(s).slice(0, l - 1) + '…' : String(s));
    if (o.qc) {
      const w = o.qc.warnings || [];
      const lufs = o.qc.loudness ? (o.qc.loudness.after ?? o.qc.loudness.before) : null;
      c += `\n🔎 <b>Checks:</b> ${w.length ? w.length + ' warning(s)' : 'all good'}${Number.isFinite(lufs) ? ` · ${lufs.toFixed(0)} LUFS` : ''}`;
      c += w.slice(0, Math.min(2, n)).map((x) => '\n• ' + cut(x, len || 60)).join('');
    }
    if (Array.isArray(o.review)) {
      c += `\n👁 <b>Frame review:</b> ${o.review.length ? o.review.length + ' issue(s)' : 'looks fine'}`;
      c += o.review.slice(0, Math.min(2, n)).map((x) => '\n• ' + cut(x, len || 60)).join('');
    }
    if (all.length) {
      c += `\n\n⚠️ Fact-check fixed ${all.length} issue(s):`;
      c += issues.map((i) => '\n• ' + esc(String(i).length > len ? String(i).slice(0, len - 1) + '…' : String(i))).join('');
      if (all.length > n) c += `\n• …and ${all.length - n} more`;
    } else c += '\n\n✔ Fact-check: no issues';
    c += `\n\n<i>No answer in ${o.timeoutHours}h → ${o.timeoutAction === 'publish' ? 'publish' : 'skip'}</i>`;
    return c;
  };
  for (const [n, len] of [[5, 140], [5, 90], [3, 90], [3, 60], [2, 60], [1, 60], [0, 0]]) {
    const c = build(n, len);
    if (c.length <= CAPTION_BUDGET) return c;
  }
  return fitHtml(build(0, 0), CAPTION_BUDGET);
}

async function finish(it, status, note) {
  it.status = status;
  it.decidedAt = Date.now();
  save();
  const text = fitHtml(`${it.caption}\n\n<b>${esc(note)}</b>`, it.isVideo ? 1020 : 4090);
  const base = {chat_id: it.chatId, message_id: it.messageId, parse_mode: 'HTML', reply_markup: {inline_keyboard: []}};
  try {
    await (it.isVideo ? tg('editMessageCaption', {...base, caption: text}) : tg('editMessageText', {...base, text}));
  } catch (e) {
    console.warn('approval: could not edit message:', e.message);
  }
}

function expireDue() {
  for (const it of Object.values(state.items)) {
    if (it.status === 'pending' && Date.now() > it.expiresAt) {
      const act = it.timeoutAction === 'publish' ? 'publishing anyway' : 'skipped';
      finish(it, 'timeout', `⏰ No answer in ${it.timeoutHours}h: ${act}`);
    }
  }
}

// ---------- topic requests from Telegram ----------
const HELP = [
  '🎬 <b>Make a Short on any topic</b>',
  '',
  '<code>/short Consistent hashing</code>',
  '<code>/short Database indexing | why a search on 10M rows takes seconds</code>  (text after | = the use case)',
  '<code>/short https://example.com/article</code>  (a link: the video is based on that page)',
  '',
  'Or just send the topic as a message and tap 🎬 Make it.',
  'The video comes back here for review in about 5 minutes. Limit: ' + MAX_REQUESTS_PER_DAY + ' requests a day.',
].join('\n');

function parseRequest(text) {
  const url = (String(text).match(/https?:\/\/[^\s|]+/) || [])[0] || '';
  const [topic, ...rest] = String(text).replace(url, ' ').split('|');
  const clean = (x, n) => String(x || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  return {topic: clean(topic, 150), angle: clean(rest.join(' '), 300), url};
}
const describe = (r) => esc(r.topic || r.url) + (r.angle ? '\n<i>Use case:</i> ' + esc(r.angle) : '') + (r.topic && r.url ? '\n' + esc(r.url) : '');
const say = (text, extra = {}) => tg('sendMessage', {chat_id: CHAT_ID, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra});

async function startRequest(r) {
  state.started = (state.started || []).filter((t) => t > Date.now() - 864e5);
  if (state.started.length >= MAX_REQUESTS_PER_DAY) {
    return `⏳ Daily limit reached (${MAX_REQUESTS_PER_DAY} requests in 24 hours, to stay under YouTube's upload limit). Try again later.`;
  }
  try {
    const res = await fetch(N8N_TOPIC_WEBHOOK, {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({request: {topic: r.topic, angle: r.angle, url: r.url}}),
      signal: AbortSignal.timeout(15000),
    });
    if (res.status === 404) return '⚠️ n8n did not take the request: open the workflow in n8n and make sure it is <b>Active</b> (toggle at the top), then send it again.';
    if (!res.ok) return `⚠️ n8n answered HTTP ${res.status}. Check the workflow's executions.`;
  } catch (e) {
    return '⚠️ Could not reach n8n (' + esc(e.message) + '). Is the n8n container running?';
  }
  state.started.push(Date.now());
  save();
  return '🎬 <b>On it:</b> ' + describe(r) + '\n\nThe video comes here for review in about 5 minutes.';
}

async function handleMessage(msg) {
  if (String(msg.chat?.id) !== String(CHAT_ID)) return;            // the bot only listens to you
  if (msg.date * 1000 < Date.now() - 15 * 60e3) return;              // ignore old messages after downtime
  const text = String(msg.text || '').trim();
  if (!text) return;
  // a Telegram reply to a drafted comment reply = your own wording, approved
  const to = msg.reply_to_message && msg.reply_to_message.message_id;
  const own = to && Object.values(state.replies || {}).find((r) => r.messageId === to);
  if (own) return replyOwnText(own, text);
  const cmd = /^\/(\w+)(?:@\w+)?\s*([\s\S]*)$/.exec(text);
  if (cmd && !/^short$/i.test(cmd[1])) return say(HELP);
  const r = parseRequest(cmd ? cmd[2] : text);
  if (!r.topic && !r.url) return say(HELP);
  if (cmd) return say(await startRequest(r));
  // plain message: confirm first, so a stray "ok" doesn't make a video
  const id = crypto.randomBytes(5).toString('hex');
  state.requests = state.requests || {};
  state.requests[id] = {...r, createdAt: Date.now()};
  save();
  return say('🎬 Make a Short about this?\n\n' + describe(r), {
    reply_markup: {inline_keyboard: [[{text: '🎬 Make it', callback_data: `rq:${id}:go`}, {text: '✖ Cancel', callback_data: `rq:${id}:no`}]]},
  });
}

async function handleRequestTap(cq, id, action, answer) {
  const r = (state.requests || {})[id];
  const edit = (text) => tg('editMessageText', {chat_id: CHAT_ID, message_id: cq.message.message_id, text, parse_mode: 'HTML', disable_web_page_preview: true}).catch(() => {});
  if (!r) { await answer('This request has expired'); return edit('Expired. Send the topic again.'); }
  delete state.requests[id];
  save();
  await answer(action === 'go' ? '🎬 Starting' : 'Cancelled');
  return edit(action === 'go' ? await startRequest(r) : '✖ Cancelled: ' + describe(r));
}

async function handleCallback(cq) {
  const answer = (text) => tg('answerCallbackQuery', {callback_query_id: cq.id, text}).catch(() => {});
  // Only the configured chat may approve or request.
  if (String(cq.message?.chat?.id) !== String(CHAT_ID)) return answer('Not allowed');
  const rq = /^rq:([a-f0-9]+):(go|no)$/.exec(cq.data || '');
  if (rq) return handleRequestTap(cq, rq[1], rq[2], answer);
  const rp = /^rp:([a-f0-9]+):(send|skip)$/.exec(cq.data || '');
  if (rp) return handleReplyTap(rp[1], rp[2], answer);
  const m = /^ap:([a-f0-9]+):(publish|newtopic|skip)$/.exec(cq.data || '');
  if (!m) return;
  const it = state.items[m[1]];
  if (!it) return answer('This video is no longer waiting for review');
  if (it.status !== 'pending') return answer('Already decided');
  await answer(ACTIONS[m[2]].button);
  await finish(it, m[2], ACTIONS[m[2]].label);
}

async function pollLoop() {
  if (polling) return;
  polling = true;
  try {
    // Always on: approvals and topic requests both arrive through this poll.
    while (telegramConfigured()) {
      expireDue();
      try {
        const updates = await tg('getUpdates', {offset: state.offset, timeout: 25, allowed_updates: ['callback_query', 'message']}, 40000);
        for (const u of updates) {
          state.offset = u.update_id + 1;
          try {
            if (u.callback_query) await handleCallback(u.callback_query);
            else if (u.message) await handleMessage(u.message);
          } catch (e) {
            console.warn('telegram update:', e.message);
          }
        }
        if (updates.length) save();
      } catch (e) {
        console.warn('approval poll:', e.message); // 409 = a webhook is set on this bot; delete it to use polling
        await sleep(5000);
      }
    }
  } finally {
    polling = false;
  }
}

export function initApprovals(dataDir) {
  STATE_FILE = path.join(dataDir, 'approvals.json');
  try {
    state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  } catch {
    /* first run */
  }
  if (telegramConfigured()) pollLoop();
}

export const pendingJobs = () =>
  new Set(Object.values(state.items).filter((i) => i.status === 'pending').map((i) => i.job));

// The QC frames (one per scene, two per animation) as one album, replying to the review message.
async function sendFrames(dir, frames, replyTo) {
  try {
    const form = new FormData();
    form.set('chat_id', CHAT_ID);
    form.set('reply_to_message_id', String(replyTo));
    form.set('disable_notification', 'true');
    const media = [];
    for (const [k, f] of frames.slice(0, 10).entries()) {
      if (!/^qc-\d+\.jpg$/.test(f.file) || !fs.existsSync(path.join(dir, f.file))) continue;
      form.set(`f${k}`, await fs.openAsBlob(path.join(dir, f.file), {type: 'image/jpeg'}), f.file);
      media.push({type: 'photo', media: `attach://f${k}`, caption: String(f.label || '').slice(0, 100)});
    }
    if (media.length < 2) return; // an album needs 2-10 items
    form.set('media', JSON.stringify(media));
    await tg('sendMediaGroup', form, 120000);
  } catch (e) {
    console.warn('review frames not sent:', e.message);
  }
}

export async function createApproval(o, videoFile) {
  if (!telegramConfigured()) {
    throw new Error('Approval needs TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in .env (then: docker compose up -d renderer), or set approval: false in the n8n Config node');
  }
  const id = crypto.randomBytes(5).toString('hex');
  const timeoutHours = Math.min(Math.max(Number(o.timeoutHours) || 12, 0.05), 72);
  const timeoutAction = o.timeoutAction === 'publish' ? 'publish' : 'skip';
  let qc = null;
  try {
    qc = JSON.parse(fs.readFileSync(path.join(path.dirname(videoFile), 'qc.json'), 'utf8'));
  } catch { /* older render, or QC off */ }
  const caption = captionFor({...o, qc, timeoutHours, timeoutAction});
  const reply_markup = keyboard(id);

  let msg;
  let isVideo = true;
  const size = fs.existsSync(videoFile) ? fs.statSync(videoFile).size : 0;
  if (size && size <= MAX_UPLOAD) {
    const form = new FormData();
    form.set('chat_id', CHAT_ID);
    form.set('caption', caption);
    form.set('parse_mode', 'HTML');
    form.set('supports_streaming', 'true');
    form.set('reply_markup', JSON.stringify(reply_markup));
    form.set('video', await fs.openAsBlob(videoFile, {type: 'video/mp4'}), 'short.mp4');
    msg = await tg('sendVideo', form, 180000);
  } else {
    isVideo = false;
    const note = `\n\n(Video too large for a Telegram preview: open data/jobs/${o.job}/out.mp4)`;
    msg = await tg('sendMessage', {chat_id: CHAT_ID, text: caption + note, parse_mode: 'HTML', reply_markup});
  }

  if (SEND_FRAMES && qc && qc.frames && qc.frames.length) await sendFrames(path.dirname(videoFile), qc.frames, msg.message_id);

  state.items[id] = {
    id, job: o.job, chatId: CHAT_ID, messageId: msg.message_id, isVideo,
    caption, status: 'pending', createdAt: Date.now(),
    expiresAt: Date.now() + timeoutHours * 3600e3, timeoutHours, timeoutAction,
  };
  save();
  pollLoop();
  return {id, status: 'pending'};
}

// Long-poll: returns as soon as a decision exists, or after waitSec with status 'pending'.
export async function getApproval(id, waitSec = 0) {
  const deadline = Date.now() + Math.min(Math.max(waitSec, 0), 55) * 1000;
  for (;;) {
    const it = state.items[id];
    if (!it) return null;
    if (it.status === 'pending' && Date.now() > it.expiresAt) expireDue();
    if (it.status !== 'pending' || Date.now() >= deadline) {
      const decision = it.status === 'timeout' ? it.timeoutAction : it.status; // what n8n should do
      return {id, job: it.job, status: it.status, decision};
    }
    await sleep(1000);
  }
}

// ---------- comment replies (Phase E) ----------
// n8n drafts replies to new YouTube comments; each one comes here as a message with ✅ Send / ✖ Skip.
// Replying to that message in Telegram sends your own words instead. n8n collects the approved ones on its next
// comment run (GET /replies/approved), posts them with the YouTube credential and reports back (POST /replies/posted).
const REPLY_MAX = 450;
const replyText = (r) => {
  const head = `💬 <b>${esc(r.author || 'Viewer')}</b>${r.videoTitle ? ' on <i>' + esc(String(r.videoTitle).slice(0, 80)) + '</i>' : ''}${r.kind ? ' · ' + esc(r.kind) : ''}\n${esc(String(r.text || '').slice(0, 700))}`;
  const body = `\n\n✍️ <b>Reply:</b> ${esc(r.reply)}`;
  const foot = {pending: '\n\n<i>Tap ✅ to post it, or reply to this message with your own words.</i>', approved: '\n\n✅ <b>Approved:</b> posts on the next comment run', posted: '\n\n✅ <b>Posted on YouTube</b>', skipped: '\n\n✖ Skipped', failed: `\n\n⚠️ <b>Could not post:</b> ${esc(r.error || '')}`}[r.status] || '';
  return (head + body + foot).slice(0, 4000);
};
const replyKeyboard = (id) => ({inline_keyboard: [[{text: '✅ Send', callback_data: `rp:${id}:send`}, {text: '✖ Skip', callback_data: `rp:${id}:skip`}]]});
async function showReply(r, keepButtons = false) {
  try {
    await tg('editMessageText', {chat_id: CHAT_ID, message_id: r.messageId, text: replyText(r), parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: keepButtons ? replyKeyboard(r.id) : {inline_keyboard: []}});
  } catch (e) {
    if (!/not modified/.test(e.message)) console.warn('reply: could not edit message:', e.message);
  }
}
async function handleReplyTap(id, action, answer) {
  const r = (state.replies || {})[id];
  if (!r) return answer('This draft has expired');
  if (r.status !== 'pending') return answer('Already decided');
  r.status = action === 'send' ? 'approved' : 'skipped';
  r.decidedAt = Date.now();
  save();
  await answer(action === 'send' ? '✅ Will be posted' : 'Skipped');
  await showReply(r);
}
async function replyOwnText(r, text) {
  if (!['pending', 'approved'].includes(r.status)) return say('That comment is already done (' + esc(r.status) + ').');
  r.reply = text.replace(/\s+/g, ' ').trim().slice(0, REPLY_MAX);
  r.status = 'approved';
  r.own = true;
  r.decidedAt = Date.now();
  save();
  await showReply(r);
  return say('✅ Your reply will be posted on the next comment run.', {reply_to_message_id: r.messageId});
}

export async function createReplies(items) {
  if (!telegramConfigured()) throw new Error('TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not set for the renderer');
  state.replies = state.replies || {};
  const known = new Set(Object.values(state.replies).map((r) => r.commentId));
  const out = [];
  for (const x of Array.isArray(items) ? items.slice(0, 20) : []) {
    const commentId = String(x.commentId || '');
    const reply = String(x.reply || '').replace(/\s+/g, ' ').trim().slice(0, REPLY_MAX);
    if (!/^[\w-]{10,}$/.test(commentId) || !reply || known.has(commentId)) continue;
    const id = crypto.randomBytes(5).toString('hex');
    const r = {id, commentId, videoId: String(x.videoId || ''), videoTitle: String(x.videoTitle || ''), author: String(x.author || '').slice(0, 60),
      text: String(x.text || ''), kind: String(x.kind || '').slice(0, 20), reply, status: 'pending', createdAt: Date.now()};
    const m = await tg('sendMessage', {chat_id: CHAT_ID, text: replyText(r), parse_mode: 'HTML', disable_web_page_preview: true, disable_notification: out.length > 0, reply_markup: replyKeyboard(id)});
    r.messageId = m.message_id;
    state.replies[id] = r;
    known.add(commentId);
    out.push(id);
  }
  save();
  pollLoop();
  return {ok: true, sent: out.length};
}
export const approvedReplies = () => Object.values(state.replies || {}).filter((r) => r.status === 'approved')
  .sort((a, b) => a.decidedAt - b.decidedAt).map((r) => ({id: r.id, commentId: r.commentId, reply: r.reply, own: !!r.own}));
export async function markReplies(posted = [], failed = []) {
  for (const id of posted) { const r = state.replies[id]; if (r) { r.status = 'posted'; await showReply(r); } }
  for (const f of failed) { const r = state.replies[f && f.id]; if (r) { r.status = 'failed'; r.error = String(f.error || 'unknown error').slice(0, 200); await showReply(r); } }
  save();
  return {ok: true};
}

// ---------- Instagram kit (Phase D) ----------
// After a Short is uploaded: the cover frame and the MP4 as files (full quality, ready to save to the phone) and the
// caption in a tap-to-copy block. Nothing is posted to Instagram: you post the Reel yourself.
export async function sendInstagramKit(dir, o, coverFile) {
  if (!telegramConfigured()) throw new Error('TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not set for the renderer');
  const video = path.join(dir, 'out.mp4');
  if (!fs.existsSync(video)) throw new Error('no video for this job (it may have been cleaned up)');
  const doc = async (file, name, type, caption) => {
    const form = new FormData();
    form.set('chat_id', CHAT_ID);
    form.set('caption', caption);
    form.set('parse_mode', 'HTML');
    form.set('disable_notification', 'true');
    form.set('document', await fs.openAsBlob(file, {type}), name);
    return tg('sendDocument', form, 180000);
  };
  const first = await say(`📲 <b>Instagram kit</b> · ${esc(String(o.title || '').slice(0, 100))}\n1. Save the video and the cover below to your phone.\n2. Instagram → ＋ → Reel → pick the video.\n3. Edit cover → Add from camera roll → the cover image.\n4. Paste the caption, then Share.${o.bestTime ? '\n\nBest time to post: <b>' + esc(o.bestTime) + '</b>' : ''}`);
  if (fs.statSync(video).size <= MAX_UPLOAD) await doc(video, 'reel.mp4', 'video/mp4', '🎬 Reel video (original quality)');
  else await say('The video is larger than 50 MB: copy it from data/jobs/' + esc(o.job) + '/out.mp4');
  if (coverFile && fs.existsSync(coverFile)) await doc(coverFile, 'cover.jpg', 'image/jpeg', '🖼 Cover frame' + (o.coverLabel ? ' (' + esc(o.coverLabel) + ')' : ''));
  const cap = String(o.caption || '').slice(0, 2200);
  if (cap) await say('📝 <b>Caption</b> (tap to copy)\n<pre>' + esc(cap) + '</pre>');
  return {ok: true, messageId: first.message_id};
}
