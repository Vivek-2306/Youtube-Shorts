// Growth phases A-E for workflows/all-in-one.json (channels/growth.json). Called by scripts/build-all-in-one.mjs.
//  A  competitor research (06:00 IST): last 30 Shorts of 10 channels -> outliers -> Hook Bank, Content Map, Competitors tabs
//  S1 style research (same run): Claude labels each new outlier's visual style from its thumbnail -> Style Bank tab
//  S2 competitor brief (every video): the most-viewed Shorts on the topic -> what they promise, cover, miss -> director + writer
//  S3 Art Director (every slides video): after the final script, Claude picks look, Bit, cards, pace, music, colours (guardrailed)
//  S5 beat check (every video with a brief): script vs competitor brief -> one targeted rewrite before the fact-check
//  S6 frame-check auto-fix (re-render once with shorter on-screen text) + YouTube shares in the analytics and lessons
//  S4 look learning (weekly): score + status per look (new/strong/ok/weak/resting/retry), Looks table in Stats, Monday report
//  B  proven topics feed the planner and the topic picker; hook patterns + lessons feed the writer; a 2nd fact-check round
//  C  weekly lessons from your own hits and flops (Lessons tab); a hit queues a follow-up episode in the Content Map
//  D  Instagram kit on Telegram after each upload (cover frame, MP4, caption): you post the Reel yourself
//  E  comment replies (09:00, 15:00, 20:00 IST): drafts on Telegram, posted on YouTube only after your tap
// Node code is written with String.raw so its regexes and \n stay as typed; ${...} is builder interpolation.
import fs from 'node:fs';
import path from 'node:path';

export function addGrowth(ctx) {
  const {ROOT, wf, node, swap, add, code, link, note, llmNode, roomAfter, J, NO_THINKING, READ_JSON, SHOWS} = ctx;
  const G = JSON.parse(fs.readFileSync(path.join(ROOT, 'channels/growth.json'), 'utf8'));
  const R = G.research, L = G.lessons, IG = G.instagram, C = G.comments, ST = G.styles, BR = G.brief, ART = G.art, BEAT = G.beat, FIX = G.fix;
  const strip = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k === '_' ? undefined : v)));
  // ---- checks
  for (const c of R.competitors) if (!/^UC[\w-]{22}$/.test(c.id) || !/^@/.test(c.handle)) throw new Error('channels/growth.json: bad competitor ' + J(c));
  if (R.competitors.length > 15) throw new Error('channels/growth.json: at most 15 competitors (quota and noise)');
  if (!(R.outlierX >= 2)) throw new Error('channels/growth.json: research.outlierX must be 2 or more');
  if (!C.hours.every((h) => Number.isInteger(h) && h >= 0 && h < 24)) throw new Error('channels/growth.json: comments.hours must be whole hours');
  const REPORT_DAY = (SHOWS.learning || {}).reportDay || 'Mon';
  const MIN_VIDEOS = (SHOWS.learning || {}).minChannelVideos || 6;
  const SHOW_NAMES = J(Object.fromEntries(SHOWS.shows.map((x) => [x.id, x.name])));

  // ---- node helpers
  const clone = (from, name, position, parameters, extra = {}) => {
    const x = structuredClone(node(from));
    delete x.id; delete x.notes;
    Object.assign(x, {name, position, parameters, ...extra});
    wf.nodes.push(x);
    return x;
  };
  const SHEET = "https://sheets.googleapis.com/v4/spreadsheets/{{ $('Config').first().json.sheetId || 'NOT_SET' }}";
  const SHEETS = {authentication: 'predefinedCredentialType', nodeCredentialType: 'googleSheetsOAuth2Api'};
  const YT = {authentication: 'predefinedCredentialType', nodeCredentialType: 'youTubeOAuth2Api'};
  const sheetsGet = (name, pos, url, notes) => clone('Read Content Plan', name, pos, {method: 'GET', url, ...SHEETS, options: {}}, notes ? {notes} : {});
  const sheetsPut = (name, pos) => clone('Write Stats Tab', name, pos, {
    method: 'PUT', url: `=${SHEET}/values/{{ encodeURIComponent($json.range) }}?valueInputOption=RAW`, ...SHEETS,
    sendBody: true, specifyBody: 'json', jsonBody: '={{ JSON.stringify({ values: $json.values }) }}', options: {}}, {onError: 'continueRegularOutput'});
  const ytGet = (name, pos, url) => clone('Get Channel Info', name, pos, {method: 'GET', url, ...YT, options: {timeout: 30000}},
    {onError: 'continueRegularOutput', alwaysOutputData: true, retryOnFail: true, maxTries: 2, waitBetweenTries: 5000});
  const renderer = (name, pos, method, pathname, jsonBody) => clone('Telegram: Show Report', name, pos, {
    method, url: 'http://renderer:3000' + pathname, ...(jsonBody ? {sendBody: true, specifyBody: 'json', jsonBody} : {}), options: {timeout: 180000}}, {onError: 'continueRegularOutput'});
  const notify = (name, pos) => renderer(name, pos, 'POST', '/notify', '={{ JSON.stringify({ text: $json.text }) }}');
  const trigger = (name, pos, hours, notes) => add(name, 'n8n-nodes-base.scheduleTrigger', 1.2, pos, {rule: {interval: hours.map((h) => ({field: 'days', daysInterval: 1, triggerAtHour: h}))}}, {notes});
  const rangesUrl = (list) => `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ($('Config').first().json.sheetId || 'NOT_SET') + '/values:batchGet?' + ((c) => [${list}])($('Config').first().json).map(r => 'ranges=' + encodeURIComponent(r)).join('&') + '&valueRenderOption=UNFORMATTED_VALUE' }}`;

  // ---- shared node code
  const SIMILAR = String.raw`const STOPW = new Set('the and for with how what why when your you are was this that from into does work works explained versus about every most'.split(' '));
const words = s => new Set((String(s || '').toLowerCase().replace(/^(dsa|system design|ai|news)\s*:\s*/, '').match(/[a-z0-9+#]{3,}/g) || []).map(w => w.replace(/s$/, '')).filter(w => !STOPW.has(w)));
const similar = (a, b) => { const A = words(a), B = words(b); if (!A.size || !B.size) return false; let n = 0; for (const w of A) if (B.has(w)) n++; return n >= Math.min(2, A.size, B.size) && n / Math.min(A.size, B.size) >= 0.6; };`;
  const HELPERS = String.raw`const clean = (s, n) => String(s == null ? '' : s).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const PILLARS = ['DSA', 'System design', 'AI', 'News'];
const pillarOf = p => PILLARS.find(x => x.toLowerCase() === String(p || '').trim().toLowerCase()) || 'Other';
const pad = (rows, oldLen, width) => { const out = [...rows]; while (out.length < oldLen) out.push(Array(width).fill('')); return out; };
const table = (name, head, rows, oldLen) => { const values = pad([head, ...rows], oldLen, head.length); return { range: "'" + name + "'!A1:" + String.fromCharCode(64 + head.length) + values.length, values }; };
const CM = ['Added', 'Topic', 'Angle', 'Pillar', 'Proof', 'Source', 'Status (made / planned / skip)', 'Note'];
const LH = ['Since', 'Lesson', 'Evidence', 'Applies to', 'Status (set "off" to ignore)', 'Checked'];`;
  // the main run reads Hook Bank, Content Map and Lessons once ("Read Growth Tabs"); tabs that do not exist yet = empty
  const GROWTH = String.raw`const growth = (() => { try { const j = $('Read Growth Tabs').first().json || {}; const v = j.valueRanges; const rows = i => (((v || [])[i] || {}).values || []).slice(1).filter(r => r && r[1]); return { ok: Array.isArray(v), hooks: rows(0), map: rows(1), lessons: rows(2), styles: rows(3) }; } catch (e) { return { ok: false, hooks: [], map: [], lessons: [], styles: [] }; } })();
const activeLessons = growth.lessons.filter(r => !/^(off|dropped|no)$/i.test(String(r[4] || '').trim())).map(r => String(r[1]));
const byProof = (a, b) => (/^follow-up/i.test(String(b[5])) - /^follow-up/i.test(String(a[5]))) || ((parseFloat(b[4]) || 0) - (parseFloat(a[4]) || 0));`;

  // ==== Config: growth settings + which run this is ===================================================================
  const cfgBlock = (k, v, comment) => `  ${k}: ${JSON.stringify(strip(v), null, 2).replace(/\n/g, '\n  ')},${comment ? '   // ' + comment : ''}\n`;
  swap('Config', [['  // Set automatically when you tap', `  // ---- Growth (channels/growth.json). Tabs are created in the sheet automatically by the first research run.
  hookBankTab: 'Hook Bank', contentMapTab: 'Content Map', competitorsTab: 'Competitors', lessonsTab: 'Lessons', styleBankTab: 'Style Bank',
  // A: every day at research.hour the last 30 Shorts of each competitor are read; a Short with outlierX times its channel's median
  // views is an outlier: its hook pattern goes to "Hook Bank" and its topic to "Content Map". Swap channels with ones from bench.
${cfgBlock('research', R)}  // S1: each new outlier's visual style (from its thumbnail) goes to "Style Bank"; look = our look for that style ('' = we can't draw it yet)
${cfgBlock('styles', ST)}  // S2: before each video, the most-viewed Shorts on its topic (YouTube search, 100 quota units) -> a brief for the director and writer
${cfgBlock('brief', BR)}  // S3: the Art Director picks the look (from the show's looks), Bit, cards, pace, music and colours for each finished script
${cfgBlock('art', ART)}  // S5: after the critic, the script is checked against the competitor brief; when it does not beat them, one targeted rewrite
${cfgBlock('beat', BEAT)}  // S6: text the frame review finds cut off / overlapping is shortened and the video re-rendered once
${cfgBlock('fix', FIX)}  // C: once a week the lesson writer keeps at most lessons.max lessons (Lessons tab); a video with hitX times your median views gets a follow-up
${cfgBlock('lessons', L)}  factRecheckAbove: ${G.factRecheckAbove},              // B: this many fact-check fixes or more = a second fact-check round. 0 = off
  // D: after each upload Telegram gets the Instagram kit (cover, MP4, caption). kit: false = off
${cfgBlock('instagram', IG)}  // E: new YouTube comments are read at these hours (Schedule: Comments); drafted replies wait for your tap in Telegram
${cfgBlock('comments', C)}  run: $input.first().json.run || 'video',   // 'research' | 'comments': set by those two schedule triggers
  // Set automatically when you tap`]]);
  const [cx, cy] = node('Config').position;
  add('Run Type', 'n8n-nodes-base.switch', 3.2, [cx + 120, cy + 220], {mode: 'expression', numberOutputs: 3, output: "={{ ({ research: 1, comments: 2 })[$json.run] || 0 }}"}, {notes: '0 = make a video, 1 = competitor research, 2 = comment replies'});
  wf.connections['Config'].main = [[]];
  link('Config', 'Run Type');
  link('Run Type', 'Read Topic History', 0);
  trigger('Schedule: Research', [0, -700], [R.hour], `Competitor research every day at ${R.hour}:00 (workflow time zone: Asia/Kolkata)`);
  code('Mark: Research', [240, -700], "return [{ json: { run: 'research' } }];");
  trigger('Schedule: Comments', [0, -1200], C.hours, 'Reads new comments and drafts replies');
  code('Mark: Comments', [240, -1200], "return [{ json: { run: 'comments' } }];");
  link('Schedule: Research', 'Mark: Research');
  link('Mark: Research', 'Config');
  link('Schedule: Comments', 'Mark: Comments');
  link('Mark: Comments', 'Config');

  // ==== A. Competitor research =========================================================================================
  const ay = -700;
  sheetsGet('Read Sheet Tabs', [840, ay], `=${SHEET}?fields=sheets.properties.title`);
  code('Missing Tabs', [1080, ay], String.raw`// Research writes to 5 tabs: they are created when missing.
const cfg = $('Config').first().json;
if (!cfg.sheetId) throw new Error('Competitor research needs the Google Sheet: fill in Config -> sheetId.');
const r = $input.first().json || {};
const have = (r.sheets || []).map(s => s.properties && s.properties.title);
if (!have.length) throw new Error('Could not read the Google Sheet: ' + JSON.stringify(r.error || r).slice(0, 200));
const add = [cfg.hookBankTab, cfg.contentMapTab, cfg.competitorsTab, cfg.lessonsTab, cfg.styleBankTab].filter(t => t && !have.includes(t));
return [{ json: { add, body: { requests: add.map(title => ({ addSheet: { properties: { title } } })) } } }];`);
  add('Tabs Missing?', 'n8n-nodes-base.switch', 3.2, [1320, ay], {mode: 'expression', numberOutputs: 2, output: '={{ $json.add.length ? 0 : 1 }}'}, {notes: '0 = create tabs first'});
  clone('Write Stats Tab', 'Add Missing Tabs', [1560, ay - 160], {method: 'POST', url: `=${SHEET}:batchUpdate`, ...SHEETS, sendBody: true, specifyBody: 'json', jsonBody: '={{ JSON.stringify($json.body) }}', options: {}}, {onError: 'continueRegularOutput'});
  sheetsGet('Read Research Tabs', [1800, ay], rangesUrl(`"'" + c.hookBankTab + "'!A:K", "'" + c.contentMapTab + "'!A:H", "'" + c.competitorsTab + "'!A:K", "'" + (c.planTab || 'Plan') + "'!A:G", 'A:C', "'" + c.styleBankTab + "'!A:L"`),
    'Hook Bank, Content Map, Competitors, Plan, the history (first tab), Style Bank');
  code('Research: Channels', [2040, ay], String.raw`// One item per competitor (Config -> research.competitors). 'UUSH' + channel id = that channel's Shorts-only uploads.
const cfg = $('Config').first().json;
const list = ((cfg.research || {}).competitors || []).filter(c => /^UC[\w-]{22}$/.test(String(c.id || '')));
if (!list.length) throw new Error('No competitor channels: add them in Config -> research.competitors');
return list.map(c => ({ json: { ...c, playlistId: 'UUSH' + c.id.slice(2) } }));`);
  ytGet('YT: Competitor Shorts', [2280, ay], '=https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=30&playlistId={{ $json.playlistId }}');
  code('Collect Shorts', [2520, ay], String.raw`// The video ids of each channel's last 30 Shorts (same order as "Research: Channels").
const chans = $('Research: Channels').all().map(i => i.json);
return $input.all().map((it, k) => {
  const j = it.json || {};
  const ids = (j.items || []).map(x => x.contentDetails && x.contentDetails.videoId).filter(Boolean);
  return { json: { ch: chans[k] || {}, ids: ids.join(','), error: j.error ? String(j.error.message || JSON.stringify(j.error)).slice(0, 160) : '' } };
});`);
  ytGet('YT: Short Stats', [2760, ay], "=https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&maxResults=50&id={{ $json.ids || 'none' }}");
  code('Find Outliers', [3000, ay], String.raw`// Outlier = a Short with outlierX times its own channel's median views (Shorts at least minAgeDays old, so new ones are not
// counted low). Promotions are left out. Only outliers not yet in the Hook Bank go to Claude.
const cfg = $('Config').first().json, R = cfg.research || {};
const vr = ($('Read Research Tabs').first().json || {}).valueRanges;
if (!Array.isArray(vr)) throw new Error('Could not read the research tabs (nothing was changed): ' + JSON.stringify($('Read Research Tabs').first().json.error || '').slice(0, 200));
const known = new Set((vr[0].values || []).slice(1).map(r => String((r && r[1]) || '')));
const now = Date.now();
const dur = s => { const m = String(s || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
const med = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
const promo = new RegExp((R.promoWords || []).map(w => w.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')).join('|') || '^$', 'i');
const stats = $input.all(), competitors = [], outliers = [];
$('Collect Shorts').all().forEach((it, k) => {
  const c = it.json.ch || {}, sj = (stats[k] || {}).json || {};
  const vids = (sj.items || []).map(v => ({ id: v.id, channel: String((v.snippet || {}).channelTitle || ''), title: String((v.snippet || {}).title || ''),
    desc: String((v.snippet || {}).description || '').slice(0, 240), age: (now - Date.parse((v.snippet || {}).publishedAt)) / 864e5,
    views: +((v.statistics || {}).viewCount) || 0, sec: dur((v.contentDetails || {}).duration),
    thumb: (((v.snippet || {}).thumbnails || {}).high || ((v.snippet || {}).thumbnails || {}).medium || {}).url || '' }))
    .filter(v => v.sec > 0 && v.sec <= 180 && Number.isFinite(v.age));
  const aged = vids.filter(v => v.age >= (R.minAgeDays || 3));
  const m = med(aged.map(v => v.views));
  const newest = vids.length ? Math.min(...vids.map(v => v.age)) : null;
  const outs = aged.filter(v => m > 0 && v.views >= (R.outlierX || 5) * m && v.age <= (R.maxAgeDays || 120) && !promo.test(v.title))
    .map(v => ({ ...v, x: v.views / m, handle: c.handle || v.channel }));
  outliers.push(...outs);
  const best = aged.reduce((b, v) => (!b || v.views > b.views ? v : b), null);
  const err = it.json.error || (sj.error ? String(sj.error.message || sj.error).slice(0, 80) : '');
  const status = err ? 'error: ' + err : !vids.length ? 'no Shorts found' : newest > (R.inactiveDays || 60) ? 'inactive' : aged.length < 8 ? 'few Shorts' : 'ok';
  competitors.push([c.handle || '', vids[0] ? vids[0].channel : '', c.id || '', vids.length, Math.round(m), outs.length,
    best && m ? (Math.round(best.views / m * 10) / 10) + 'x: ' + best.title.slice(0, 70) : '', newest == null ? '' : Math.round(newest), status, c.why || '', $now.toFormat('yyyy-MM-dd')]);
});
const fresh = outliers.filter(v => !known.has(v.id)).sort((a, b) => b.x - a.x).slice(0, 12);
${NO_THINKING}
const model = cfg.pickModel || 'claude-haiku-5-5';
const system = ${J(`You study YouTube Shorts that got far more views than their channel usually gets, for a faceless channel that explains software, system design, AI and DSA in under a minute. For each Short give:
- topic: the concept or story it is about, 2-8 words, as a neutral title (never its own title).
- pillar: DSA | System design | AI | News | Other.
- pattern: the structure of its title or hook with the subject replaced by placeholders, max 12 words. Examples: "Why [X] is secretly [Y]", "Stop doing [X]", "[X] in 60 seconds", "The [X] mistake everyone makes", "What happens when you [X]?".
- angle: one sentence (max 25 words), in your own words: why viewers wanted to watch it.
- fit: true if an original faceless explainer about this topic could work for our channel; false for personal stories, giveaways, drama, reactions, celebrity clips or product promotions.
Reply ONLY with JSON: {"items":[{"i":0,"topic":"...","pillar":"...","pattern":"...","angle":"...","fit":true}]}`)};
const user = 'SHORTS:\n' + fresh.map((v, i) => i + '. [' + v.handle + ', ' + v.x.toFixed(1) + 'x its channel median, ' + v.sec + 's] ' + v.title + (v.desc ? '\n   description: ' + v.desc.replace(/\s+/g, ' ').slice(0, 200) : '')).join('\n');
// S1: the visual style of each new outlier, from its thumbnail (a separate call: a thumbnail that fails cannot cost the hook patterns)
const S = cfg.styles || {}, labels = S.labels || {};
const smodel = S.model || model;
const sSystem = 'You label the VISUAL STYLE of YouTube Shorts from their thumbnail (usually a frame of the video) and title. Styles:\n' +
  Object.entries(labels).map(([k, v]) => '- ' + k + ': ' + v.doc).join('\n') +
  '\nKinds (what the video does): ' + (S.kinds || []).join(', ') + '.\nFor each Short give: style (one label above), style2 (a second label if two are clearly mixed, else ""), kind (one kind), ' +
  'elements (max 10 words: the stand-out visual devices you can see, e.g. "persistent title, 3-word captions, mascot points at diagram"). Judge only what is visible; never guess views. ' +
  'Reply ONLY with JSON: {"items":[{"i":0,"style":"...","style2":"","kind":"...","elements":"..."}]}';
const shown = fresh.map((v, i) => ({ v, i })).filter(x => /^https:\/\/i\d?\.ytimg\.com\//.test(x.v.thumb));
const sContent = shown.flatMap(({ v, i }) => [{ type: 'text', text: i + '. [' + v.handle + ', ' + v.x.toFixed(1) + 'x] ' + v.title }, { type: 'image', source: { type: 'url', url: v.thumb } }]);
return [{ json: { fresh, competitors, request: fresh.length
  ? { model, max_tokens: 4000, ...noThinking(model), system, messages: [{ role: 'user', content: user }] }
  : { model, max_tokens: 1, messages: [] },   // nothing new: an empty request fails fast
  styleRequest: shown.length
  ? { model: smodel, max_tokens: 3000, ...noThinking(smodel), system: sSystem, messages: [{ role: 'user', content: sContent }] }
  : { model: smodel, max_tokens: 1, messages: [] } } }];`);
  llmNode('LLM: Hook Patterns', [3240, ay], 'request');
  llmNode('LLM: Style Labels', [3240, ay + 200], 'styleRequest');
  node('LLM: Style Labels').parameters.jsonBody = "={{ JSON.stringify($('Find Outliers').first().json.styleRequest) }}";
  code('Update Growth Tabs', [3480, ay], String.raw`// Writes the Hook Bank (newest first), the Content Map (proven topics; made/planned ones are marked) and the Competitors tab.
const cfg = $('Config').first().json, R = cfg.research || {};
const prev = $('Find Outliers').first().json;
${READ_JSON}
${HELPERS}
${SIMILAR}
const o = readJson($('LLM: Hook Patterns').first().json) || {};
const so = readJson($input.first().json) || {};   // S1: style labels
const byI = {};
(Array.isArray(o.items) ? o.items : []).forEach(x => { if (x && Number.isInteger(x.i)) byI[x.i] = x; });
const vr = $('Read Research Tabs').first().json.valueRanges;
const tab = i => ((vr[i] || {}).values || []);
const today = $now.toFormat('yyyy-MM-dd');
const r1 = x => Math.round(x * 10) / 10;

const HB = ['Found', 'Video ID', 'Channel', 'Title', 'Views', 'x median', 'Pillar', 'Topic', 'Hook pattern', 'Why it worked', 'Fits us'];
const added = prev.fresh.map((v, k) => ({ v, a: byI[k] })).filter(x => x.a && clean(x.a.pattern, 120));
const hookNew = added.map(({ v, a }) => [today, v.id, v.handle, clean(v.title, 120), v.views, r1(v.x), pillarOf(a.pillar), clean(a.topic, 80), clean(a.pattern, 120), clean(a.angle, 220), a.fit === false ? 'no' : 'yes']);
const hookOld = tab(0).slice(1).filter(r => r && r[1]);
const hooks = [...hookNew, ...hookOld].slice(0, R.hookBankMax || 300);

const mapOld = tab(1).slice(1).filter(r => r && r[1]);
const mapRows = mapOld.map(r => CM.map((_, i) => (r[i] == null ? '' : r[i])));
let newTopics = 0;
for (const { v, a } of added) {
  const topic = clean(a.topic, 80), pillar = pillarOf(a.pillar);
  if (a.fit === false || pillar === 'Other' || !topic || mapRows.some(r => similar(r[1], topic))) continue;
  mapRows.push([today, topic, clean(a.angle, 220), pillar, r1(v.x) + 'x · ' + v.handle, 'https://youtube.com/shorts/' + v.id, '', '']);
  newTopics++;
}
// made (history titles) or planned (Plan tab) already? A status you typed yourself is kept.
const made = tab(4).slice(1).map(r => String((r && r[2]) || '')).filter(Boolean);
const planned = tab(3).slice(1).map(r => String((r && r[3]) || '')).filter(Boolean);
for (const r of mapRows) {
  if (String(r[6]).trim()) continue;
  r[6] = made.some(t => similar(t, r[1])) ? 'made' : planned.some(t => similar(t, r[1])) ? 'planned' : '';
}
const CP = ['Handle', 'Channel', 'Channel ID', 'Shorts read', 'Median views', 'Outliers', 'Best Short', 'Newest Short (days ago)', 'Status', 'Why it is on the list', 'Checked'];

// S1: Style Bank (newest first). Our look = the look that draws this style ('' = we cannot draw it yet).
const S = cfg.styles || {}, labels = S.labels || {};
const SB = ['Found', 'Video ID', 'Channel', 'Title', 'x median', 'Pillar', 'Kind', 'Style', 'Style 2', 'Our look', 'Elements', 'Thumbnail'];
const lab = x => { const k = clean(x, 30).toLowerCase(); return labels[k] ? k : ''; };
const kinds = (S.kinds || []).map(String);
const styleNew = (Array.isArray(so.items) ? so.items : []).filter(x => x && Number.isInteger(x.i) && prev.fresh[x.i] && lab(x.style)).map(x => {
  const v = prev.fresh[x.i], a = byI[x.i] || {}, st = lab(x.style), st2 = lab(x.style2);
  return [today, v.id, v.handle, clean(v.title, 120), r1(v.x), a.pillar ? pillarOf(a.pillar) : '', kinds.includes(clean(x.kind, 20).toLowerCase()) ? clean(x.kind, 20).toLowerCase() : '',
    st, st2 === st ? '' : st2, (labels[st] || {}).look || '', clean(String(x.elements || '').replace(/<[^>]*>/g, ''), 120), v.thumb];
});
const styleOld = tab(5).slice(1).filter(r => r && r[1]);
const asked = ($('Find Outliers').first().json.styleRequest.messages || []).length > 0;
const styleFail = asked && !styleNew.length ? clean((($input.first().json || {}).error || {}).message || 'no usable answer', 80) : '';
const seenS = new Set(styleNew.map(r => r[1]));
const styles = [...styleNew, ...styleOld.filter(r => !seenS.has(String(r[1])))].slice(0, S.bankMax || 400);

const weekly = $now.toFormat('ccc') === ${J(REPORT_DAY)};
// once a week: which styles win (last flagDays), and winning styles we cannot draw yet
const cut = Date.parse(today) - (S.flagDays || 30) * 864e5;
const recent = styles.filter(r => Date.parse(String(r[0])) >= cut);
const per = {};
for (const r of recent) for (const st of [r[7], r[8]].filter(Boolean)) { const p = per[st] || (per[st] = { n: 0, x: 0 }); p.n++; p.x += parseFloat(r[4]) || 0; }
const ranked = Object.entries(per).sort((a, b) => b[1].n - a[1].n || b[1].x - a[1].x);
const missing = ranked.filter(([st, p]) => p.n >= (S.flagMin || 3) && !(labels[st] || {}).look && (labels[st] || {}).flag !== false);
const styleReport = !weekly || !ranked.length ? '' : '\n\n🎨 <b>Winning styles</b> (last ' + (S.flagDays || 30) + ' days): ' + ranked.slice(0, 5).map(([st, p]) => esc(st) + ' ' + p.n + '× (avg ' + r1(p.x / p.n) + 'x)' + ((labels[st] || {}).look ? ' → ' + esc(labels[st].look) : '')).join(', ')
  + (missing.length ? '\n🧩 We can\'t draw yet: ' + missing.map(([st, p]) => esc(st) + ' (' + p.n + ' wins)').join(', ') + '. Worth a new look?' : '');

const weak = weekly ? prev.competitors.filter(r => r[8] !== 'ok') : [];   // channel problems: once a week
const open = mapRows.filter(r => !String(r[6]).trim()).length;
const report = !hookNew.length && !weak.length && !styleReport && !styleFail ? '' : '🔎 <b>Competitor research</b>: ' + hookNew.length + ' new outlier' + (hookNew.length === 1 ? '' : 's')
  + (newTopics ? ', ' + newTopics + ' new proven topic' + (newTopics === 1 ? '' : 's') : '') + ' · ' + open + ' open in the Content Map\n'
  + added.slice(0, 6).map(({ v, a }) => '• ' + r1(v.x) + 'x · ' + esc(v.handle) + ': ' + esc(clean(v.title, 70)) + '\n   ↳ ' + esc(clean(a.pattern, 90))).join('\n')
  + (weak.length ? '\n\n⚠️ Check these channels (Competitors tab): ' + weak.map(r => esc(r[0]) + ' (' + esc(r[8]) + ')').join(', ') + '. Swap one with a channel from research.bench in channels/growth.json.' : '')
  + (styleNew.length ? '\n🎨 Styles today: ' + Object.entries(styleNew.reduce((m, r) => (m[r[7]] = (m[r[7]] || 0) + 1, m), {})).map(([k, n]) => esc(k) + (n > 1 ? ' ×' + n : '')).join(', ') : '')
  + (styleFail ? '\n⚠️ Style labels failed today (' + esc(styleFail) + '); the rest of the research is saved.' : '')
  + styleReport;
return [
  { json: { ...table(cfg.hookBankTab, HB, hooks, hookOld.length + 1), report } },
  { json: table(cfg.contentMapTab, CM, mapRows, mapOld.length + 1) },
  { json: table(cfg.competitorsTab, CP, prev.competitors, tab(2).length) },
  { json: table(cfg.styleBankTab, SB, styles, styleOld.length + 1) },
];`);
  sheetsPut('Write Research Tab', [3720, ay]);
  code('Research Report?', [3720, ay + 200], "const t = $('Update Growth Tabs').first().json.report;\nreturn t ? [{ json: { text: t } }] : [];");
  notify('Telegram: Research', [3960, ay + 200]);
  link('Run Type', 'Read Sheet Tabs', 1);
  link('Read Sheet Tabs', 'Missing Tabs');
  link('Missing Tabs', 'Tabs Missing?');
  link('Tabs Missing?', 'Add Missing Tabs', 0);
  link('Tabs Missing?', 'Read Research Tabs', 1);
  link('Add Missing Tabs', 'Read Research Tabs');
  link('Read Research Tabs', 'Research: Channels');
  link('Research: Channels', 'YT: Competitor Shorts');
  link('YT: Competitor Shorts', 'Collect Shorts');
  link('Collect Shorts', 'YT: Short Stats');
  link('YT: Short Stats', 'Find Outliers');
  link('Find Outliers', 'LLM: Hook Patterns');
  link('LLM: Hook Patterns', 'LLM: Style Labels');
  link('LLM: Style Labels', 'Update Growth Tabs');
  link('Update Growth Tabs', 'Write Research Tab');
  link('Update Growth Tabs', 'Research Report?');
  link('Research Report?', 'Telegram: Research');
  note('Note: research', [800, ay - 420], 1100, 300, `## A. Competitor research (every day ${R.hour}:00)\nReads the last 30 Shorts of the ${R.competitors.length} channels in **Config → research.competitors** (YouTube Data API, ~20 of 10,000 free quota units). A Short with **${R.outlierX}×** its channel's median views is an outlier: Claude (Haiku) writes down its topic and hook *pattern*.\n\nTabs (created automatically): **Hook Bank** (patterns for the writer), **Content Map** (proven topics the planner uses first; type \`skip\` in Status to drop one), **Competitors** (health of each channel). Telegram gets a short summary when something new turns up.\n\n**S1 style research:** Claude (Haiku) also looks at each new outlier's thumbnail and labels its visual style → **Style Bank** tab (style, kind, our look, stand-out elements). Once a week the report lists the winning styles and the ones we can't draw yet.`);

  // ==== main run: read the growth tabs once ============================================================================
  const [px, py] = node('Read Content Plan').position;
  sheetsGet('Read Growth Tabs', [px + 120, py + 220], rangesUrl(`"'" + c.hookBankTab + "'!A:K", "'" + c.contentMapTab + "'!A:H", "'" + c.lessonsTab + "'!A:F", "'" + c.styleBankTab + "'!A:L"`),
    'Hook Bank, Content Map, Lessons, Style Bank. Empty until the first research run.');
  wf.connections['Read Content Plan'].main = [[]];
  link('Read Content Plan', 'Read Growth Tabs');
  link('Read Growth Tabs', 'Read YouTube Analytics');

  // ==== B. Proven topics, hook patterns, lessons, second fact-check ====================================================
  // planner: proven topics of the slots' pillars first, plus the lessons
  swap('Check Plan Length', [
    ['\nconst user = `PILLARS:', '\n' + GROWTH + String.raw`
const askPillars = new Set(ask.map(s => s.pillar.toLowerCase()));
const proven = growth.map.filter(r => !String(r[6] || '').trim() && askPillars.has(String(r[3] || '').toLowerCase())).sort(byProof).slice(0, 12)
  .map(r => '- ' + r[3] + ' | ' + r[1] + ' | ' + (r[2] || '') + ' (' + (r[4] || 'proven') + ')');
const provenBlock = (proven.length ? 'PROVEN TOPICS (beat competitor channels by 5x or more, or follow-ups of this channel\'s own hits). When one fits a slot of the same pillar, use it: write the topic in your own words and find your own angle. Never copy a title.\n' + proven.join('\n') + '\n\n' : '')
  + (activeLessons.length ? 'CHANNEL LESSONS (from this channel\'s own viewer data):\n' + activeLessons.map(l => '- ' + l).join('\n') + '\n\n' : '');
const user = ` + '`PILLARS:'],
    ['SLOTS TO FILL:\n${ask', '${provenBlock}SLOTS TO FILL:\n${ask'],
  ]);
  // topic picker (no plan row for today): up to 3 proven topics join the candidates
  swap('Build Candidates', [
    ["\nlet pool;\nif (cfg.type !== 'tech') {", '\n' + GROWTH + String.raw`
const PFX = { dsa: 'DSA', 'system design': 'System design', ai: 'AI' };
const proven = cfg.type !== 'tech' ? [] : growth.map
  .filter(r => !String(r[6] || '').trim() && PFX[String(r[3] || '').toLowerCase()] && !seen.has('map:' + r[1])).sort(byProof).slice(0, 3)
  .map(r => ({ key: 'map:' + r[1], title: PFX[String(r[3]).toLowerCase()] + ': ' + r[1], url: '', kind: 'evergreen', src: 'proven', angle: String(r[2] || '') }));
let pool;
if (cfg.type !== 'tech') {`],
    ['pool = [...news, ...ever];', 'pool = [...proven, ...news, ...ever];'],
    ["${c.kind === 'story' && c.angle ? ", "${(c.kind === 'story' || c.src === 'proven') && c.angle ? "],
    ['if no news item is good, pick an evergreen one. ', 'if no news item is good, pick an evergreen one. Candidates marked "proven" beat competitor channels by 5x or more: prefer one when it is about as good as the rest. '],
  ]);
  // creative director: the lessons
  swap('Build Director Request', [
    ["const user = 'TOPIC: ' + prev.topic.title", GROWTH + "\nconst user = 'TOPIC: ' + prev.topic.title"],
    [String.raw`'SOURCE (beginning): ' + (String(prev.article || '').slice(0, 1500) || '(none)') + '\n\nSHOWS:\n' + menu;`,
      String.raw`'SOURCE (beginning): ' + (String(prev.article || '').slice(0, 1500) || '(none)') + '\n\nSHOWS:\n' + menu +
  (activeLessons.length ? '\n\nCHANNEL LESSONS (from this channel\'s own viewer data):\n' + activeLessons.map(l => '- ' + l).join('\n') : '');`],
  ]);
  // script writer: 3 matching hook patterns + the lessons
  swap('Apply Show', [[String.raw`if (angle) user = 'SHOW ANGLE (build the episode on this): ' + angle + '\n' + user;`, String.raw`if (angle) user = 'SHOW ANGLE (build the episode on this): ' + angle + '\n' + user;
// Growth: hook patterns of competitor outliers that match this topic, and the channel's lessons (Hook Bank / Lessons tabs)
let hookPatterns = [];
{
  ${GROWTH}
  ${SIMILAR}
  const CAT = { dsa: 'dsa', system: 'system design', ai: 'ai', news: 'news' }[prev.category] || '';
  const tw = words(prev.topic.title + ' ' + angle);
  const scored = growth.hooks.filter(r => String(r[10] || 'yes') !== 'no' && r[8]).map(r => {
    let s = Math.log10(Math.max(1, parseFloat(r[5]) || 1));
    if (CAT && String(r[6] || '').toLowerCase() === CAT) s += 1;
    const hw = words(r[7] + ' ' + r[3]);
    for (const w of tw) if (hw.has(w)) s += 1.5;
    return { s, p: String(r[8]).trim(), x: r[5] };
  }).sort((a, b) => b.s - a.s);
  for (const h of scored) { if (hookPatterns.length >= 3) break; if (!hookPatterns.some(p => p.p.toLowerCase() === h.p.toLowerCase())) hookPatterns.push(h); }
  if (hookPatterns.length) user += '\n\nPROVEN HOOK PATTERNS (the structure of titles and hooks of Shorts that got 5x or more the usual views of their channel):\n'
    + hookPatterns.map(h => '- ' + h.p + ' (' + h.x + 'x)').join('\n')
    + '\nUse the STRUCTURE of one of them for at least one of your 3 hook options, filled with this video\'s own subject and only true claims. Never copy their words, topics or claims, and never force a pattern that does not fit the show.';
  if (activeLessons.length) user += '\n\nCHANNEL LESSONS (learned from this channel\'s own viewer data; follow them unless the show structure says otherwise):\n' + activeLessons.map(l => '- ' + l).join('\n');
  hookPatterns = hookPatterns.map(h => h.p);
}`],
  ["  scriptPrompt: prompt\n};", "  scriptPrompt: prompt,\n  hookPatterns\n};"]]);

  // ==== S2. Competitor brief ===========================================================================================
  // Parse Pick & Fetch Article -> Build Topic Search -> YT: Topic Search -> YT: Topic Stats -> Build Brief Request
  //   -> LLM: Competitor Brief -> Apply Brief -> Build Director Request. Any failure: no brief, the video goes on as before.
  const bx = roomAfter('Parse Pick & Fetch Article'); roomAfter('Parse Pick & Fetch Article');
  const by = node('Parse Pick & Fetch Article').position[1];
  code('Build Topic Search', [bx + 240, by], String.raw`// S2 competitor brief, step 1: the YouTube search for the most-viewed Shorts on this topic (100 quota units).
const prev = $('Parse Pick & Fetch Article').first().json;
const B = $('Config').first().json.brief || {};
const type = $('Settings for This Short').first().json.type;
const on = B.on !== false && (B.types || ['tech']).includes(type);
const q = String(prev.topic.title || '').replace(/^(DSA|System design|AI|News)\s*:\s*/i, '').replace(/[^\w\s+#.'-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
const after = new Date(Date.now() - (B.maxAgeDays || 730) * 864e5).toISOString().slice(0, 19) + 'Z';
const url = on && q ? 'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoDuration=short&order=viewCount&relevanceLanguage=en&safeSearch=strict'
  + '&maxResults=' + Math.min(50, B.maxResults || 15) + '&publishedAfter=' + encodeURIComponent(after) + '&q=' + encodeURIComponent(q) : '';
return [{ json: { on: !!url, q, url } }];`);
  ytGet('YT: Topic Search', [bx + 480, by], "={{ $json.url || 'https://www.googleapis.com/youtube/v3/brief-off' }}");   // off: a 404 that costs no quota
  ytGet('YT: Topic Stats', [bx + 720, by], "=https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&maxResults=50&id={{ (($json.items || []).map(i => i.id && i.id.videoId).filter(Boolean).join(',')) || 'none' }}");
  code('Build Brief Request', [bx + 960, by], String.raw`// S2 competitor brief, step 2: the top Shorts (by views, our own channel left out) and up to 4 thumbnails go to Claude.
const prev = $('Parse Pick & Fetch Article').first().json;
const S = $('Settings for This Short').first().json;
const B = $('Config').first().json.brief || {};
${NO_THINKING}
const dur = s => { const m = String(s || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
const own = String(S.channelName || '').toLowerCase();
const j = $input.first().json || {};
const top = (j.items || []).map(v => ({ id: v.id, title: String((v.snippet || {}).title || ''), channel: String((v.snippet || {}).channelTitle || ''),
    desc: String((v.snippet || {}).description || '').replace(/\s+/g, ' ').slice(0, 220), views: +((v.statistics || {}).viewCount) || 0,
    sec: dur((v.contentDetails || {}).duration), thumb: (((v.snippet || {}).thumbnails || {}).high || {}).url || '' }))
  .filter(v => v.sec > 0 && v.sec <= (B.maxSeconds || 180) && (!own || v.channel.toLowerCase() !== own))
  .sort((a, b) => b.views - a.views).slice(0, B.top || 8);
const model = B.model || 'claude-haiku-5-5';
if ($('Build Topic Search').first().json.on !== true || top.length < 2)
  return [{ json: { top, request: { model, max_tokens: 1, messages: [] } } }];   // nothing to compare: fails fast, no brief
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n);
const system = 'You brief the writer of a faceless YouTube Shorts channel for software developers. Below are the most-viewed Shorts on the topic the writer is about to cover (titles, descriptions, views; some thumbnails). ' +
  'Work out what made them watched and where a new Short can clearly beat them. Be concrete and short. Judge only from what is given: never invent what a video says beyond its title, description and thumbnail.\n' +
  'Reply ONLY with JSON: {"promise": "what the top Shorts promise the viewer, max 20 words", "covers": ["what they all cover, max 8 words each, max 4"], ' +
  '"angle": "the angle they all share, max 15 words", "gaps": ["what they miss, get wrong or leave vague that a viewer would want, max 12 words each, max 3"], ' +
  '"visuals": "how they look, from the thumbnails, max 12 words", "hookToBeat": "the strongest hook among them, paraphrased, max 14 words", ' +
  '"edge": "one sentence: how our Short can be clearly better (a missing piece, a sharper example, a truer claim), max 25 words", "avoid": "what would make ours a copy, max 15 words"}';
const thumbs = top.filter(v => /^https:\/\/i\d?\.ytimg\.com\//.test(v.thumb)).slice(0, B.thumbnails ?? 4);
const content = [{ type: 'text', text: 'TOPIC: ' + prev.topic.title + (prev.topic.angle ? '\nPLANNED ANGLE: ' + prev.topic.angle : '') + '\n\nTOP SHORTS:\n'
  + top.map((v, i) => i + '. ' + fmt(v.views) + ' views · ' + v.sec + 's · ' + v.channel + ': ' + v.title + (v.desc ? '\n   ' + v.desc : '')).join('\n') }];
for (const v of thumbs) content.push({ type: 'text', text: 'Thumbnail of ' + top.indexOf(v) + ':' }, { type: 'image', source: { type: 'url', url: v.thumb } });
return [{ json: { top, request: { model, max_tokens: 2000, ...noThinking(model), system, messages: [{ role: 'user', content }] } } }];`);
  llmNode('LLM: Competitor Brief', [bx + 1200, by], 'request');
  code('Apply Brief', [bx + 1440, by], String.raw`// S2 competitor brief, step 3: a clean brief (or none). Read by the Creative Director, the script writer and the approval message.
${READ_JSON}
const clean = (s, n) => String(s == null ? '' : s).replace(/<[^>]*>/g, '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const list = (v, n, k) => (Array.isArray(v) ? v : []).map(x => clean(x, k)).filter(Boolean).slice(0, n);
const top = $('Build Brief Request').first().json.top || [];
const o = readJson($input.first().json);
const brief = o && clean(o.edge, 200) ? {
  promise: clean(o.promise, 160), covers: list(o.covers, 4, 70), angle: clean(o.angle, 120), gaps: list(o.gaps, 3, 100),
  visuals: clean(o.visuals, 100), hookToBeat: clean(o.hookToBeat, 110), edge: clean(o.edge, 200), avoid: clean(o.avoid, 120),
  top: top.slice(0, 5).map(v => ({ title: clean(v.title, 100), channel: clean(v.channel, 40), views: v.views, url: 'https://youtube.com/shorts/' + v.id })),
  most: top.length ? top[0].views : 0,
} : null;
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n);
const text = !brief ? '' : 'COMPETITOR BRIEF (the most-viewed Shorts on this topic, up to ' + fmt(brief.most) + ' views):\n'
  + brief.top.map(v => '- ' + fmt(v.views) + ': ' + v.title).join('\n')
  + '\nThey promise: ' + brief.promise + '\nThey all cover: ' + brief.covers.join('; ') + '\nShared angle: ' + brief.angle
  + (brief.gaps.length ? '\nWhat they miss: ' + brief.gaps.join('; ') : '') + (brief.visuals ? '\nHow they look: ' + brief.visuals : '')
  + '\nHook to beat: ' + brief.hookToBeat + '\nOur edge: ' + brief.edge + '\nAvoid (would make ours a copy): ' + brief.avoid;
return [{ json: { brief, text } }];`);
  wf.connections['Parse Pick & Fetch Article'].main = [[]];
  link('Parse Pick & Fetch Article', 'Build Topic Search');
  link('Build Topic Search', 'YT: Topic Search');
  link('YT: Topic Search', 'YT: Topic Stats');
  link('YT: Topic Stats', 'Build Brief Request');
  link('Build Brief Request', 'LLM: Competitor Brief');
  link('LLM: Competitor Brief', 'Apply Brief');
  link('Apply Brief', 'Build Director Request');
  swap('Build Director Request', [[String.raw`(activeLessons.length ? '\n\nCHANNEL LESSONS (from this channel\'s own viewer data):\n' + activeLessons.map(l => '- ' + l).join('\n') : '');`,
    String.raw`(activeLessons.length ? '\n\nCHANNEL LESSONS (from this channel\'s own viewer data):\n' + activeLessons.map(l => '- ' + l).join('\n') : '') +
  ($('Apply Brief').first().json.text ? '\n\n' + $('Apply Brief').first().json.text + '\nPick the show and angle in which our Short is clearly better than these: built on their gaps, never a copy of their angle.' : '');`]]);
  swap('Apply Show', [[String.raw`  hookPatterns = hookPatterns.map(h => h.p);
}`, String.raw`  hookPatterns = hookPatterns.map(h => h.p);
}
// S2: what the most-viewed Shorts on this topic do, and how ours beats them
const brief = $('Apply Brief').first().json;
if (brief.text) user += '\n\n' + brief.text + '\nMake this Short clearly better than those: deliver the edge, fill at least one gap, and make the first line stronger than the hook to beat. '
  + 'Never copy their titles, hooks, examples or claims; every fact still comes from the SOURCE or is well established.';`],
  ["  scriptPrompt: prompt,\n  hookPatterns\n};", "  scriptPrompt: prompt,\n  hookPatterns,\n  brief: brief.brief || null\n};"]]);
  swap('Send for Approval', [["presenter: $('Apply Critic').first().json.presenter || null,", "presenter: $('Apply Critic').first().json.presenter || null, brief: (({ brief: b }) => b ? { most: b.most, edge: b.edge, hookToBeat: b.hookToBeat } : null)($('Apply Brief').first().json),"]], 'jsonBody');
  note('Note: competitor brief', [bx + 240, by - 330], 1400, 240, `## S2. Competitor brief (every tech video)\nYouTube search finds the most-viewed Shorts on the topic (≤${BR.maxSeconds}s, last ${BR.maxAgeDays} days, 100 quota units). Claude (Haiku) reads their titles, descriptions and ${BR.thumbnails} thumbnails and writes what they promise, cover and miss, the hook to beat and our edge. The **Creative Director** picks the show with that in mind and the **script writer** must beat them without copying. Off: \`brief.on: false\` in Config. Any failure: no brief, the video goes on.`);

  // ==== S3. Art Director ================================================================================================
  // the show carries the looks it may use
  swap('Apply Show', [["  show: { id: show.id, name: show.name, hashtag", "  show: { id: show.id, name: show.name, looks: Array.isArray(show.looks) && show.looks.length ? show.looks : [show.look || 'classic'], hashtag"]]);
  // S4 look learning: per-look score (same as the shows: 1.0 = channel median), status, best show, Looks table and report
  const LOOKS_ALL = J(Object.keys(ART.looks));
  const ARTL = J({minTries: ART.minTries, weakBelow: ART.weakBelow, restBelow: ART.restBelow, restDays: ART.restDays, strongAbove: ART.strongAbove});
  swap('Build Insights', [["const ranked = Object.entries(showStats)", String.raw`const AL = ${ARTL};   // channels/growth.json -> art
const lookLast = {};   // every video of a look, published or not
((($('Read Topic History').first().json || {}).values) || []).forEach(r => { const lk = String((r && r[15]) || ''), d = toDay(r && r[0]); if (lk && d && (!lookLast[lk] || d > lookLast[lk])) lookLast[lk] = d; });
const scoreOf = xs => { const pct = xs.reduce((s, v) => s + v.pct, 0) / xs.length, views = med(xs.map(v => v.views)); return { pct, views, score: 0.6 * (pct / basePct) + 0.4 * Math.max(0, 1 + Math.log10(Math.max(1, views) / baseViews)) }; };
const lookStats = {};
for (const lk of [...new Set([...${LOOKS_ALL}, ...tech.map(v => v.look).filter(Boolean)])]) {
  const xs = tech.filter(v => v.look === lk), n = xs.length;
  const s = n ? scoreOf(xs) : null;
  // best show with this look (2+ videos)
  let best = '', bestScore = -1;
  for (const sh of [...new Set(xs.map(v => v.show))]) { const ys = xs.filter(v => v.show === sh); if (ys.length < 2) continue; const sc = scoreOf(ys).score; if (sc > bestScore) { bestScore = sc; best = SHOW_NAMES[sh] || sh; } }
  const rested = age(lookLast[lk]);
  const status = !s || tech.length < LEARN.minChannelVideos || n < AL.minTries ? 'new'
    : s.score < AL.restBelow ? (rested >= AL.restDays ? 'retry' : 'resting')
    : s.score < AL.weakBelow ? 'weak' : s.score >= AL.strongAbove ? 'strong' : 'ok';
  lookStats[lk] = { n, score: s ? Math.round(s.score * 100) / 100 : null, pct: s ? Math.round(s.pct * 10) / 10 : 0, views: s ? Math.round(s.views) : 0, status, best, last: lookLast[lk] || '' };
}
const lookRank = Object.entries(lookStats).sort((a, b) => (b[1].score ?? -1) - (a[1].score ?? -1));
const looksTable = [['Look', 'Videos', 'Avg % watched', 'Median views', 'Score', 'Status', 'Best show', 'Last video', 'Updated'],
  ...lookRank.map(([lk, x]) => [lk, x.n, x.n ? x.pct : '', x.n ? x.views : '', x.score ?? '', x.status, x.best, x.last, updated])];
const LICON = { strong: '🟢', ok: '⚪', weak: '🟠', new: '🆕', resting: '😴', retry: '🔁' };
const lookReport = !tech.length ? '' : '🎨 <b>Looks this week</b>\n' + lookRank.filter(([, x]) => x.n).map(([lk, x]) => LICON[x.status] + ' ' + lk + ': ' + x.score + ' · ' + x.pct + '% watched · ' + x.views + ' views (' + x.n + ')' + (x.best ? ' · best with ' + x.best : '') + (x.status === 'resting' ? ' · resting' : '')).join('\n')
  + ((n => n.length ? '\n🆕 Still new: ' + n.join(', ') : '')(lookRank.filter(([, x]) => x.status === 'new').map(([lk]) => lk)));
const ranked = Object.entries(showStats)`],
  ["  showStats, showsTable, showReport,", "  showStats, showsTable, showReport: showReport && lookReport ? showReport + '\\n\\n' + lookReport : showReport || lookReport, lookStats, looksTable,"]]);
  swap('Prepare Stats', [["const shows = $('Build Insights').first().json.showsTable || [];", "const shows = $('Build Insights').first().json.showsTable || [];\nconst looks = $('Build Insights').first().json.looksTable || [];   // S4: per-look table further right"],
    ["values: shows } }] : [])];", "values: shows } }] : []),\n  ...(looks.length > 1 ? [{ json: { range: \"'\" + cfg.statsTab + \"'!AC1:AK\" + looks.length, values: looks } }] : [])];"]]);

  const [gx, gy] = node('Get Channel Info').position;
  const artX = roomAfter('Apply Story Plan'); roomAfter('Apply Story Plan');
  const artY = node('Apply Story Plan').position[1];
  code('Build Art Request', [artX + 240, artY], String.raw`// S3 Art Director, step 1: the finished script, the looks this show may use (with this channel's own results), what wins for
// competitors (Style Bank) and how the top Shorts on this topic look (competitor brief). Story videos have no look: skipped.
const cfg = $('Apply Show').first().json.cfg;
const A = $('Config').first().json.art || {};
const script = $('Apply Story Plan').first().json.script || {};
const scenes = script.scenes || [];
${NO_THINKING}
${GROWTH}
const model = A.model || 'claude-haiku-5-5';
const skip = !cfg.look || script.storyPlan || script.story || A.on === false || !scenes.length;
const allowed = ((cfg.show && cfg.show.looks) || [cfg.look]).filter(l => (A.looks || {})[l]);
const recent = ($getWorkflowStaticData('global').recentLooks || []).slice(-6);
const max = A.maxRepeat || 2;
const banned = allowed.length > 1 && recent.length >= max && recent.slice(-max).every(l => l === recent[recent.length - 1]) ? recent[recent.length - 1] : '';
let stats = {};
try { stats = $('Build Insights').first().json.lookStats || {}; } catch (e) {}
const status = l => (stats[l] && stats[l].status) || 'new';
const st = l => { const x = stats[l] || { n: 0 }, s = status(l);
  return s === 'new' ? 'new (' + x.n + ' videos: give it a fair chance when it fits)' : s === 'retry' ? 'rested after a weak run (score ' + x.score + '): one more try when it fits'
    : s === 'weak' ? 'weak (score ' + x.score + ', ' + x.n + ' videos: only when clearly best)' : (s === 'strong' ? 'strong, ' : '') + 'score ' + x.score + ' over ' + x.n + ' videos' + (x.best ? ', best with ' + x.best : ''); };
// S4: resting looks sit out (unless nothing else is left)
let choices = allowed.filter(l => l !== banned && status(l) !== 'resting');
if (!choices.length) choices = allowed.filter(l => l !== banned);
if (!choices.length) choices = allowed;
// best first (strong, ok, new, retry, weak; then score): the order the director reads and the fallback when it does not answer
const RANK = { strong: 0, ok: 1, new: 2, retry: 3, weak: 4, resting: 5 };
choices = [...choices].sort((a, b) => (RANK[status(a)] - RANK[status(b)]) || (((stats[b] || {}).score || 0) - ((stats[a] || {}).score || 0)));
const resting = allowed.filter(l => status(l) === 'resting' && !choices.includes(l));
// competitor styles that won lately (Style Bank), mapped to our looks
const labels = (($('Config').first().json.styles || {}).labels) || {};
const cut = Date.now() - 30 * 864e5;
const won = {};
for (const r of growth.styles) if (Date.parse(String(r[0])) >= cut) for (const s of [r[7], r[8]].filter(Boolean)) won[s] = (won[s] || 0) + 1;
const wins = Object.entries(won).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([s, n]) => s + ' ' + n + '×' + ((labels[s] || {}).look ? ' (our ' + labels[s].look + ')' : ''));
let brief = null;
try { brief = $('Apply Brief').first().json.brief; } catch (e) {}
const auto = cfg.presenter === 'auto';
const system = 'You are the art director of a faceless YouTube Shorts channel for software developers. The script below is final. Choose how it LOOKS so it is clearer and more watchable than the competition. ' +
  'Pick the look that shows THIS script best (its scene types, whether it is a step-by-step journey, code, numbers or a comparison), then the rest. Use the channel\'s own results and what wins for competitors as evidence, not as orders.\n' +
  'Reply ONLY with JSON: {"look": "<one of the looks offered>", ' + (auto ? '"presenter": true|false, ' : '') + '"cards": [<indexes of scenes whose app card (ui) to keep>], "pace": "calm|normal|fast", "mood": "focus|upbeat|tense|curious|chill", "theme": "<one theme or \\"\\">", "why": "max 15 words"}\n' +
  (auto ? 'presenter = Bit, the friendly pixel-art robot host who stands beside the captions and points at each new card: yes for step-by-step walkthroughs and dense topics that need a guide; no for busy code screens, news, serious, tragic or tense stories.\n' : '') +
  'cards: keep an app card only where it makes the stage clearer; never more than 2. pace: calm for dense ideas, fast for light lists and quizzes. theme only changes the colours of the classic look.';
const user = 'SHOW: ' + (cfg.show ? cfg.show.name : '') + '\nLOOKS YOU CAN PICK:\n' + choices.map(l => '- ' + l + ': ' + A.looks[l] + ' This channel: ' + st(l) + '.').join('\n')
  + (banned ? '\n(' + banned + ' was used ' + max + ' times in a row: not offered this time.)' : '')
  + (resting.length ? '\n(' + resting.join(', ') + ' resting after weak results: not offered this time.)' : '')
  + '\nTHEMES: midnight, aurora, ember, royal, sakura, ocean, lime, graphite'
  + (wins.length ? '\nCOMPETITOR STYLES WINNING LATELY (Style Bank, last 30 days): ' + wins.join(', ') : '')
  + (brief && brief.visuals ? '\nHOW THE TOP SHORTS ON THIS TOPIC LOOK: ' + brief.visuals : '')
  + '\n\nSCRIPT (' + scenes.length + ' scenes):\n' + scenes.map((s, i) => i + '. ' + s.type + (s.node ? ' [stage: ' + s.node + ']' : '') + (s.ui ? ' [app card: ' + s.ui.kind + ']' : '') + (s.visual ? ' [animation: ' + s.visual.component + ']' : '') + ' | ' + String(s.heading || '').slice(0, 70) + ' | ' + String(s.narration || '').slice(0, 140)).join('\n');
return [{ json: { skip, allowed, choices, banned, A: { paceRate: A.paceRate || {} }, request: skip || choices.length < 2 && !auto && !scenes.some(s => s.ui)
  ? { model, max_tokens: 1, messages: [] }   // nothing to choose: fails fast, "Apply Art Direction" uses the defaults
  : { model, max_tokens: 1500, ...noThinking(model), system, messages: [{ role: 'user', content: user }] } } }];`);
  llmNode('LLM: Art Director', [artX + 480, artY], 'request');
  code('Apply Art Direction', [artX + 720, artY], String.raw`// S3 Art Director, step 2: apply its choices inside the guardrails. Anything missing or out of bounds -> the show's defaults.
const cfg = $('Apply Show').first().json.cfg;
const req = $('Build Art Request').first().json;
const A = req.A || {};   // Config -> art, passed on by "Build Art Request"
const base = $('Apply Story Plan').first().json;
${READ_JSON}
const o = req.skip ? null : readJson($input.first().json);
let script = base.script || {};
if (req.skip) return [{ json: { art: null, script } }];
const choices = req.choices.length ? req.choices : req.allowed;
const look = o && choices.includes(String(o.look)) ? String(o.look) : choices.includes(cfg.look) ? cfg.look : choices[0] || cfg.look;
// app cards: only ones the writer made; keep at most 2, the ones the director named (no answer: the first 2)
const withUi = (script.scenes || []).map((s, i) => (s.ui ? i : -1)).filter(i => i >= 0);
const keep = new Set((o && Array.isArray(o.cards) ? o.cards.filter(i => withUi.includes(i)) : withUi).slice(0, 2));
if (withUi.length) script = { ...script, scenes: script.scenes.map((s, i) => (s.ui && !keep.has(i) ? (({ ui, ...rest }) => rest)(s) : s)) };
const MOODS = ['focus', 'upbeat', 'tense', 'curious', 'chill'], THEMES = ['midnight', 'aurora', 'ember', 'royal', 'sakura', 'ocean', 'lime', 'graphite'];
const pace = o && ['calm', 'normal', 'fast'].includes(o.pace) ? o.pace : 'normal';
const baseRate = parseInt(cfg.rate || '+5%', 10) || 0;
const rate = (r => (r >= 0 ? '+' : '') + r + '%')(baseRate + ((A.paceRate || {})[pace] || 0));
let presenter;
if (cfg.presenter === 'bit') presenter = true;
else if (cfg.presenter !== 'auto') presenter = false;
else if (o && typeof o.presenter === 'boolean') presenter = o.presenter;
else { try { presenter = !!$('Apply Critic').first().json.presenter.on; } catch (e) { presenter = false; } }   // the critic's call as a fallback
const art = {
  look, presenter, pace, rate, cards: [...keep],
  mood: o && MOODS.includes(o.mood) ? o.mood : cfg.mood,
  theme: o && THEMES.includes(o.theme) && look === 'classic' ? o.theme : cfg.theme,
  why: o ? String(o.why || '').replace(/[<>]/g, '').slice(0, 120) : 'defaults (no answer)', source: o ? 'claude' : 'defaults',
  banned: req.banned || '',
};
const mem = $getWorkflowStaticData('global');
mem.recentLooks = [...(mem.recentLooks || []), look].slice(-12);
return [{ json: { art, script } }];`);
  wf.connections['Apply Story Plan'].main = [[]];
  link('Apply Story Plan', 'Build Art Request');
  link('Build Art Request', 'LLM: Art Director');
  link('LLM: Art Director', 'Apply Art Direction');
  link('Apply Art Direction', 'Get Channel Info');
  // the render, the history and the approval use the Art Director's choices
  swap('Render Video (Remotion)', [
    ["  const cfg = $('Apply Show').first().json.cfg;\n", "  const cfg = $('Apply Show').first().json.cfg;\n  const AD = $('Apply Art Direction').first().json, art = AD.art || {};   // S3: the Art Director's choices (null for story videos)\n"],
    ["script: { ...$('Apply Story Plan').first().json.script, ...(cfg.voice ? { voice: cfg.voice } : {}), ...(cfg.rate ? { rate: cfg.rate } : {}), ...(cfg.mood ? { mood: cfg.mood } : {}), ...(cfg.look ? { look: cfg.look } : {}),",
     "script: { ...AD.script, ...(cfg.voice ? { voice: cfg.voice } : {}), ...((art.rate || cfg.rate) ? { rate: art.rate || cfg.rate } : {}), ...((art.mood || cfg.mood) ? { mood: art.mood || cfg.mood } : {}), ...((art.look || cfg.look) ? { look: art.look || cfg.look } : {}),"],
    ["...((() => { try { return $('Apply Critic').first().json.presenter.on; } catch (e) { return cfg.presenter === 'bit'; } })() ? { presenter: 'bit' } : {}) },",
     "...((typeof art.presenter === 'boolean' ? art.presenter : (() => { try { return $('Apply Critic').first().json.presenter.on; } catch (e) { return cfg.presenter === 'bit'; } })()) ? { presenter: 'bit' } : {}) },"],
    ["    theme: cfg.theme || 'random',", "    theme: art.theme || cfg.theme || 'random',"],
  ], 'jsonBody');
  swap('Log to Sheet', [["...((sc) => [(sc.show && sc.show.id) || '', sc.look || '', sc.voice || ''])(pick.cfg || {}),",
    "...((sc) => [(sc.show && sc.show.id) || '', (() => { try { return ($('Apply Art Direction').first().json.art || {}).look || sc.look || ''; } catch (e) { return sc.look || ''; } })(), sc.voice || ''])(pick.cfg || {}),"]], 'jsonBody');
  swap('Send for Approval', [["presenter: $('Apply Critic').first().json.presenter || null,",
    "presenter: ((a, c) => a ? { on: a.presenter, why: c && c.on === a.presenter ? c.why : 'art director' } : c)($('Apply Art Direction').first().json.art, $('Apply Critic').first().json.presenter), art: $('Apply Art Direction').first().json.art || null,"]], 'jsonBody');
  note('Note: art director', [artX + 240, artY - 330], 900, 240, `## S3. Art Director (every slides video)\nAfter the script is final, Claude (Haiku) picks the **look** (only from the show's \`looks\` in shows.json), **Bit** on/off, which **app cards** stay (max 2), the **pace** (voice speed), **music mood** and **colours**. It sees the script, this channel's score per look, the Style Bank and how the top Shorts on the topic look. Guardrails: never the same look ${ART.maxRepeat}+ times in a row; a look with <${ART.minTries} videos is "new" and gets a fair chance. No answer: the show's defaults.`);

  // ==== S5. Beat the competition =======================================================================================
  // Apply Critic -> Build Beat Request -> LLM: Beat Check -> Apply Beat Check -> LLM: Fact-check. No brief or no answer: unchanged.
  const kx = roomAfter('Apply Critic'), ky = node('Apply Critic').position[1];
  code('Build Beat Request', [kx + 240, ky], String.raw`// S5, step 1: does the script beat the most-viewed Shorts on this topic (competitor brief, S2)? Skipped without a brief.
const P = $('Apply Critic').first().json;
const cfg = $('Apply Show').first().json;
const B = $('Config').first().json.beat || {};
${NO_THINKING}
let brief = null;
try { brief = $('Apply Brief').first().json.brief; } catch (e) {}
const scenes = (P.script && P.script.scenes) || [];
const model = B.model || cfg.cfg.criticModel || cfg.cfg.factModel || 'claude-sonnet-5-5';
if (B.on === false || !brief || scenes.length < 3) return [{ json: { on: false, request: { model, max_tokens: 1, messages: [] } } }];
const system = 'You compare a draft YouTube Short script with the most-viewed Shorts on the same topic (summarised in a brief) and make sure ours is clearly better. Scene 0 is the hook.\n' +
  'Check: (1) edge: does the script deliver OUR EDGE? (2) gap: does it fill at least one thing they miss? (3) hook: is our first line stronger than their best hook (more specific, more surprising, a real number or a sharper question)? ' +
  '(4) copy: is any line, example or angle too close to theirs (see AVOID)?\n' +
  'If it does not clearly beat them, rewrite the FEWEST scenes that fix it (at most ' + (B.maxEdits || 3) + '): narration, and heading if needed. Use only facts already in the draft or in the SOURCE; never invent numbers, names or claims. ' +
  'Keep each narration about as long as before, keep the key word of every on-screen item in its narration, keep the show\'s structure, never touch the last scene\'s final sentence unless it copies them.\n' +
  'Reply ONLY with JSON: {"edge": true|false, "gap": "<the gap we fill, or empty>", "hook": "stronger|equal|weaker", "copy": ["<what is too close, max 12 words>"], "verdict": "beats|close|behind", "edits": [{"scene": <index>, "narration": "...", "heading": "optional"}]}. With verdict "beats" and no copy, return empty edits.';
const user = 'BRIEF:\nTop Shorts: ' + brief.top.map(v => v.title + ' (' + v.views + ' views)').join(' | ') + '\nThey promise: ' + brief.promise + '\nThey cover: ' + brief.covers.join('; ') +
  '\nShared angle: ' + brief.angle + '\nThey miss: ' + brief.gaps.join('; ') + '\nTheir best hook: ' + brief.hookToBeat + '\nOUR EDGE: ' + brief.edge + '\nAVOID: ' + brief.avoid +
  '\n\nSOURCE (beginning): ' + (String(cfg.article || '').slice(0, 3000) || '(none)') +
  '\n\nDRAFT:\n' + scenes.map((s, i) => JSON.stringify({ scene: i, type: s.type, heading: s.heading, text: s.text, narration: s.narration })).join('\n');
return [{ json: { on: true, request: { model, max_tokens: 5000, ...noThinking(model), system, messages: [{ role: 'user', content: user }] } } }];`);
  llmNode('LLM: Beat Check', [kx + 480, ky], 'request');
  code('Apply Beat Check', [kx + 720, ky], String.raw`// S5, step 2: apply the rewrite (narration/headings only, at most beat.maxEdits scenes) and hand the script to the fact-check.
const P = $('Apply Critic').first().json;
const B = $('Config').first().json.beat || {};
${READ_JSON}
const o = $('Build Beat Request').first().json.on ? readJson($input.first().json) : null;
if (!o) return [{ json: { ...P, beat: null } }];
const scenes = ((P.script && P.script.scenes) || []).map(s => ({ ...s }));
let hooks = (P.hooks || []).map(h => ({ ...h }));
const clean = (s, n) => String(s == null ? '' : s).replace(/<[^>]*>/g, '').replace(/[<>]/g, '').trim().slice(0, n);
const beat = { verdict: ['beats', 'close', 'behind'].includes(o.verdict) ? o.verdict : 'close', edge: o.edge === true, gap: clean(o.gap, 100),
  hook: ['stronger', 'equal', 'weaker'].includes(o.hook) ? o.hook : 'equal', copy: (Array.isArray(o.copy) ? o.copy : []).map(x => clean(x, 90)).filter(Boolean).slice(0, 3), edits: 0 };
if (beat.verdict !== 'beats' || beat.copy.length) {
  const seen = new Set();
  for (const e of (Array.isArray(o.edits) ? o.edits : [])) {
    if (seen.size >= (B.maxEdits || 3)) break;
    const s = scenes[e && e.scene];
    if (!s || seen.has(e.scene) || typeof e.narration !== 'string') continue;
    const words = e.narration.trim().split(/\s+/).length, before = String(s.narration || '').split(/\s+/).length;
    if (words < 3 || words > before * 1.3 + 4) continue;   // too short or much longer: skip (the length was sized for the video)
    s.narration = e.narration.replace(/[*_\`#]/g, '').trim();
    if (typeof e.heading === 'string' && e.heading.trim()) s.heading = clean(e.heading, 90);
    if (e.scene === 0 && hooks[0]) hooks[0] = { ...hooks[0], narration: s.narration, heading: s.heading };
    seen.add(e.scene);
  }
  beat.edits = seen.size;
}
if (!beat.edits) return [{ json: { ...P, beat } }];
const content = String(P.factRequest.messages[0].content);
const head = content.slice(0, content.indexOf('\n\nHOOK OPTIONS:\n'));
const factUser = head + '\n\nHOOK OPTIONS:\n' + JSON.stringify(hooks) + '\n\nSCRIPT:\n' + JSON.stringify(scenes.slice(1));
return [{ json: { ...P, hooks, script: { ...P.script, scenes }, beat, factRequest: { ...P.factRequest, messages: [{ role: 'user', content: factUser }] } } }];`);
  wf.connections['Apply Critic'].main = [[]];
  link('Apply Critic', 'Build Beat Request');
  link('Build Beat Request', 'LLM: Beat Check');
  link('LLM: Beat Check', 'Apply Beat Check');
  link('Apply Beat Check', 'LLM: Fact-check');
  // the fact-check nodes read the checked script
  for (const n of ['Apply Fact-check']) {   // ("Recheck?" below reads Apply Beat Check itself)
    const nd = node(n);
    if (!nd.parameters.jsCode.includes("$('Apply Critic').first().json;")) throw new Error(n + ': expected to read Apply Critic');
    nd.parameters.jsCode = nd.parameters.jsCode.split("$('Apply Critic').first().json;").join("$('Apply Beat Check').first().json;");
  }
  swap('Send for Approval', [["critic: $('Apply Critic').first().json.critic || null,", "critic: $('Apply Critic').first().json.critic || null, beat: $('Apply Beat Check').first().json.beat || null,"]], 'jsonBody');
  note('Note: beat check', [kx + 240, ky - 330], 900, 220, `## S5. Beat the competition\nAfter the critic, Claude (the critic's model) checks the script against the competitor brief: our edge delivered, a gap filled, an opening stronger than their best hook, nothing copied. If not, it rewrites at most ${BEAT.maxEdits} scenes (narration/headings, facts only from the draft or the source) before the fact-check. No brief: skipped. Off: \`beat.on: false\`.`);

  // second fact-check round when the first one had to fix many claims
  const fx = roomAfter('LLM: Fact-check'), fy = node('LLM: Fact-check').position[1];
  code('Recheck?', [fx + 240, fy], String.raw`// Second fact-check round: when the first check fixed factRecheckAbove or more problems, the corrected script is checked once
// more (fixes can leave gaps or new slips). Otherwise an empty request fails fast and "Pick Fact-check" keeps the first answer.
const first = $input.first().json;
${READ_JSON}
const fc = readJson(first);
const P = $('Apply Beat Check').first().json;
const above = Number($('Config').first().json.factRecheckAbove) || 0;
const issues = fc && Array.isArray(fc.issues) ? fc.issues.filter(Boolean) : [];
const orig = P.factRequest;
const skip = { json: { first, round2: false, recheck: { model: orig.model, max_tokens: 1, messages: [] } } };
if (!fc || !above || issues.length < above || !Array.isArray(fc.scenes)) return [skip];
const content = String(orig.messages[0].content);
const cut = content.lastIndexOf('\n\nSUMMARY:\n', content.lastIndexOf('\n\nHOOK OPTIONS:\n'));
if (cut < 0) return [skip];
const user = content.slice(0, cut) + '\n\nSUMMARY:\n' + String(fc.summary || '') + '\n\nHOOK OPTIONS:\n' + JSON.stringify(fc.hooks || []) + '\n\nSCRIPT:\n' + JSON.stringify(fc.scenes)
  + '\n\nSECOND CHECK: a first check of this script already found and fixed these problems:\n' + issues.map(i => '- ' + i).join('\n')
  + '\nCheck it again: every claim must be backed by the SOURCE or be well established. Fix anything still unsupported, and smooth the fixed lines so they read naturally when spoken. Keep the same number of scenes and hooks. In "issues", list only NEW problems.';
return [{ json: { first, round2: true, recheck: { ...orig, messages: [{ role: 'user', content: user }] } } }];`);
  llmNode('LLM: Fact-check (2nd round)', [fx + 480, fy], 'recheck');
  code('Pick Fact-check', [fx + 720, fy], String.raw`// The answer "Apply Fact-check" uses: the second round when it is complete, else the first.
const R = $('Recheck?').first().json;
if (!R.round2) return [{ json: R.first }];
${READ_JSON}
const a = readJson(R.first), b = readJson($input.first().json);
if (!b || !Array.isArray(b.scenes) || b.scenes.length !== (a.scenes || []).length) return [{ json: R.first }];
const sameHooks = Array.isArray(b.hooks) && Array.isArray(a.hooks) && b.hooks.length === a.hooks.length;
const merged = { ...a, ...b,
  hooks: sameHooks ? b.hooks : a.hooks,
  hookScores: sameHooks && Array.isArray(b.hookScores) && b.hookScores.length === b.hooks.length ? b.hookScores : a.hookScores,
  issues: [...(a.issues || []), ...(Array.isArray(b.issues) ? b.issues : []).map(x => '2nd check: ' + x)] };
return [{ json: { content: [{ type: 'text', text: JSON.stringify(merged) }] } }];`);
  wf.connections['LLM: Fact-check'].main = [[]];
  link('LLM: Fact-check', 'Recheck?');
  link('Recheck?', 'LLM: Fact-check (2nd round)');
  link('LLM: Fact-check (2nd round)', 'Pick Fact-check');
  link('Pick Fact-check', 'Apply Fact-check');
  note('Note: fact recheck', [fx + 200, fy + 200], 760, 200, `## Second fact-check\nWhen the fact-check had to fix **${G.factRecheckAbove}** or more claims, the corrected script is checked once more and the fixed lines are smoothed. \`factRecheckAbove: 0\` in Config switches it off.`);

  // ==== C. Lessons (weekly) ===========================================================================================
  swap('Build Insights', [
    ["hook: String(r[9] || ''),", "hook: String(r[9] || ''), duration: +r[8] || 0,"],
    ['return [{ json: {\n  showStats,', 'return [{ json: {\n  videos: ok.map(v => ({ id: v.id, date: v.date, title: v.title, category: v.category, show: v.show, look: v.look, voice: v.voice, hook: v.hook, duration: v.duration, views: v.views, pct: Math.round(v.pct * 10) / 10, sec: Math.round(v.sec), subs: v.subs, shares: v.shares || 0 })),\n  showStats,'],
  ]);
  const ly = 1100, lx = node('Build Insights').position[0] + 240;
  code('Lessons Due?', [lx, ly], String.raw`// Once a week (${REPORT_DAY}): the lesson writer compares this channel's hits and flops. Needs ${MIN_VIDEOS}+ videos with data.
const cfg = $('Config').first().json, L = cfg.lessons || {};
if (!cfg.sheetId || !(Number(L.max) > 0)) return [];
if ($now.toFormat('ccc') !== ${J(REPORT_DAY)}) return [];
const mem = $getWorkflowStaticData('global'), today = $now.toFormat('yyyy-MM-dd');
if (mem.lastLessons === today) return [];          // two runs a day: once
const vids = $('Build Insights').first().json.videos || [];
if (vids.length < ${MIN_VIDEOS}) return [];
${GROWTH}
if (!growth.ok) return [];                         // tabs not readable: try next week rather than overwrite them
mem.lastLessons = today;
const SHOW_NAMES = ${SHOW_NAMES};
const med = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
const mv = med(vids.map(v => v.views)) || 1, mp = med(vids.map(v => v.pct)) || 1;
const all = vids.map(v => ({ ...v, vx: Math.round(v.views / mv * 10) / 10, px: Math.round(v.pct / mp * 100) / 100 })).sort((a, b) => (b.vx + b.px) - (a.vx + a.px));
const line = v => '- ' + v.date + ' | ' + (SHOW_NAMES[v.show] || v.show || v.category || '?') + ' | look ' + (v.look || '-') + ' | ' + (v.duration ? Math.round(v.duration) + 's' : '?') + ' | '
  + v.pct + '% watched (' + v.px + 'x median) | ' + v.views + ' views (' + v.vx + 'x) | +' + v.subs + ' subs | ' + (v.shares || 0) + ' shares | "' + v.title + '" | hook: "' + v.hook + '"';
const done = new Set(growth.map.map(r => (String(r[5] || '').match(/follow-up of https:\/\/youtu\.be\/([\w-]{11})/) || [])[1]).filter(Boolean));
const hits = all.filter(v => v.vx >= (Number(L.hitX) || 2) && !done.has(v.id)).slice(0, 3);
const current = growth.lessons.map(r => ({ since: String(r[0] || ''), lesson: String(r[1] || '') })).filter(x => x.lesson);
${NO_THINKING}
const model = cfg.scriptModel || 'claude-sonnet-5-5';
const system = ${J(`You are the analyst of a faceless YouTube Shorts channel for software developers (recurring shows, drawn looks, AI narration). From the channel's own viewer data, write at most [MAX] LESSONS: patterns that separate its hits from its flops (topic, show, hook style, length, look, narrator).
Rules:
- A lesson needs evidence from at least 2 videos. Never build a lesson on one video.
- Each lesson says what to DO, in one sentence (max 25 words). Evidence: max 25 words, with the numbers.
- CURRENT LESSONS: keep one only if the data still supports it. One older than [RECHECK] days must be supported by videos published after its date; otherwise drop it or rewrite it.
- appliesTo: a show id, "hooks", "topics", "length" or "all".
For each video under FOLLOW-UPS (a hit), propose one follow-up episode: a NEW angle on it, or the next question a viewer would ask. Never the same video again.
Reply ONLY with JSON: {"lessons":[{"lesson":"...","evidence":"...","appliesTo":"...","keptFrom":"<the current lesson it continues, word for word, or empty>"}],"followUps":[{"video":"<id>","topic":"2-8 words","angle":"one sentence, max 25 words","pillar":"DSA|System design|AI|News"}]}`)}.split('[MAX]').join(String(L.max)).split('[RECHECK]').join(String(L.recheckDays || 30));
const user = 'TODAY: ' + today + '\nMEDIANS: ' + mv + ' views, ' + mp + '% watched (' + vids.length + ' videos with data)\n\nVIDEOS (best first):\n' + all.slice(0, 40).map(line).join('\n')
  + '\n\nCURRENT LESSONS:\n' + (current.map(x => '- [since ' + x.since + '] ' + x.lesson).join('\n') || '- (none yet)')
  + '\n\nFOLLOW-UPS:\n' + (hits.map(v => '- ' + v.id + ': "' + v.title + '" (' + v.vx + 'x the median views)').join('\n') || '- (none)');
return [{ json: { hits: hits.map(v => ({ id: v.id, title: v.title, vx: v.vx })), current, request: { model, max_tokens: 4000, ...noThinking(model), system, messages: [{ role: 'user', content: user }] } } }];`);
  llmNode('LLM: Lesson Writer', [lx + 240, ly], 'request');
  code('Apply Lessons', [lx + 480, ly], String.raw`// Lessons tab (rewritten every week) + one follow-up episode per hit in the Content Map.
const cfg = $('Config').first().json, L = cfg.lessons || {};
const prev = $('Lessons Due?').first().json;
${READ_JSON}
${HELPERS}
${GROWTH}
const o = readJson($input.first().json);
if (!o || !Array.isArray(o.lessons)) return [];       // no usable answer: the tabs stay as they are
const today = $now.toFormat('yyyy-MM-dd');
const since = l => { const k = String(l.keptFrom || '').trim(); const c = k && prev.current.find(x => x.lesson.slice(0, 50) === k.slice(0, 50)); return c ? c.since : today; };
const lessons = o.lessons.filter(l => l && clean(l.lesson, 200)).slice(0, Number(L.max) || 3)
  .map(l => [since(l), clean(l.lesson, 200), clean(l.evidence, 200), clean(l.appliesTo, 40) || 'all', 'active', today]);
const hits = Object.fromEntries(prev.hits.map(h => [h.id, h]));
const fu = (Array.isArray(o.followUps) ? o.followUps : []).filter(f => f && hits[String(f.video)] && clean(f.topic, 80) && pillarOf(f.pillar) !== 'Other')
  .map(f => [today, clean(f.topic, 80), clean(f.angle, 220), pillarOf(f.pillar), 'hit: ' + hits[String(f.video)].vx + 'x your median views', 'follow-up of https://youtu.be/' + f.video, '', '']);
const mapRows = growth.map.map(r => CM.map((_, i) => (r[i] == null ? '' : r[i])));
const out = [{ json: table(cfg.lessonsTab, LH, lessons, growth.lessons.length + 1) }];
if (fu.length) out.push({ json: table(cfg.contentMapTab, CM, [...mapRows, ...fu], mapRows.length + 1) });
const report = '🧠 <b>Lessons this week</b>\n' + (lessons.length ? lessons.map((l, i) => (i + 1) + '. ' + esc(l[1]) + '\n   <i>' + esc(l[2]) + '</i>').join('\n') : 'No clear pattern yet.')
  + (fu.length ? '\n\n🔁 <b>Follow-up episodes queued</b> (Content Map):\n' + fu.map(r => '• ' + esc(r[1])).join('\n') : '')
  + '\n\nThe planner, the Creative Director and the script writer follow these. Type "off" in the Status column to ignore one.';
out[0].json.report = report;
return out;`);
  sheetsPut('Write Lessons Tab', [lx + 720, ly]);
  code('Lessons Report', [lx + 720, ly + 200], "const t = $('Apply Lessons').first().json.report;\nreturn t ? [{ json: { text: t } }] : [];");
  notify('Telegram: Lessons', [lx + 960, ly + 200]);
  link('Build Insights', 'Lessons Due?');
  link('Lessons Due?', 'LLM: Lesson Writer');
  link('LLM: Lesson Writer', 'Apply Lessons');
  link('Apply Lessons', 'Write Lessons Tab');
  link('Apply Lessons', 'Lessons Report');
  link('Lessons Report', 'Telegram: Lessons');
  note('Note: lessons', [lx - 40, ly + 380], 900, 240, `## C. Lessons (every ${REPORT_DAY})\nOnce ${MIN_VIDEOS}+ videos have data, Claude compares hits and flops and keeps at most **${L.max}** lessons in the **Lessons** tab (each needs 2+ videos; old ones are rechecked after ${L.recheckDays} days). The planner, the Creative Director and the script writer follow them. A video with **${L.hitX}×** your median views gets a follow-up episode (new angle, never a re-upload) in the **Content Map**.`);

  // ==== D. Instagram kit ===============================================================================================
  swap('Apply Frame Review', [
    ["let review = null, error = '';", "let review = null, error = '', cover = '';"],
    ['      review = (Array.isArray(j.issues)', "      cover = String(j.cover || '').slice(0, 40);   // the frame Claude would use as the cover (Instagram kit)\n      review = (Array.isArray(j.issues)"],
    ['return [{ json: { review, reviewError: error } }];', 'return [{ json: { review, reviewError: error, cover } }];'],
  ]);
  const [mx, my] = node('Mark Topic Used').position;
  code('Instagram Kit?', [mx, my + 700], String.raw`// D. After the upload: the Instagram kit goes to Telegram (cover frame, MP4 file, caption to copy). You post the Reel yourself.
const cfg = $('Config').first().json, ig = cfg.instagram || {};
if (!ig.kit) return [];
const fc = $('Apply Visual Plan').first().json;
const r = $('Render Video (Remotion)').first().json;
const show = ($('Apply Show').first().json.cfg || {}).show;
let cover = '';
try { cover = $('Apply Frame Review').first().json.cover || ''; } catch (e) { cover = ''; }   // frame review off: the hook frame
const desc = String(fc.description || '');
const topicTags = (desc.split('\n').pop().match(/#\w+/g) || []).map(t => t.slice(1)).filter(t => !/^shorts$/i.test(t)).slice(0, 2);
const tags = [...new Set([...topicTags, ...(show && show.hashtag ? [show.hashtag] : []), ...(ig.hashtags || [])].map(t => String(t).replace(/[^\w]/g, '')).filter(Boolean).map(t => t.toLowerCase()))].slice(0, 5);
const caption = [fc.title, desc.split('\n\n')[0], fc.question ? '💬 ' + fc.question + ' Tell me in the comments.' : '', ig.cta, tags.map(t => '#' + t).join(' ')]
  .map(s => String(s || '').trim()).filter(Boolean).join('\n\n').slice(0, 2200);
return [{ json: { job: r.id, title: fc.title, caption, cover, bestTime: ig.bestTime || '' } }];`);
  renderer('Telegram: Instagram Kit', [mx + 240, my + 700], 'POST', '/instagram-kit', '={{ JSON.stringify($json) }}');
  link('Mark Topic Used', 'Instagram Kit?');
  link('Instagram Kit?', 'Telegram: Instagram Kit');
  note('Note: instagram', [mx - 40, my + 880], 640, 220, '## D. Instagram kit\nAfter each upload Telegram gets the **cover** (the frame review picks it), the **MP4** in full quality and the **caption** to copy. Save both to the phone and post the Reel. Nothing connects to Instagram. Off: `instagram.kit: false` in Config.');

  // ==== E. Comment replies =============================================================================================
  const ey = -1200;
  renderer('Get Approved Replies', [840, ey], 'GET', '/replies/approved');
  code('Replies To Post', [1080, ey], String.raw`// Replies you approved in Telegram (✅ or your own words), at most comments.maxRepliesPerDay a day.
const cfg = $('Config').first().json, C = cfg.comments || {};
const items = ($input.first().json || {}).items || [];
const mem = $getWorkflowStaticData('global'), today = $now.toFormat('yyyy-MM-dd');
if (!mem.replyDay || mem.replyDay.date !== today) mem.replyDay = { date: today, n: 0 };
const go = items.slice(0, Math.max(0, (Number(C.maxRepliesPerDay) || 15) - mem.replyDay.n));
mem.replyDay.n += go.length;
return go.map(x => ({ json: x }));`);
  clone('Get Channel Info', 'YT: Post Reply', [1320, ey], {method: 'POST', url: 'https://www.googleapis.com/youtube/v3/comments?part=snippet', ...YT, sendBody: true, specifyBody: 'json',
    jsonBody: '={{ JSON.stringify({ snippet: { parentId: $json.commentId, textOriginal: $json.reply } }) }}', options: {}}, {onError: 'continueRegularOutput'});
  code('Mark Replies Posted', [1560, ey], String.raw`const asked = $('Replies To Post').all().map(i => i.json);
const posted = [], failed = [];
$input.all().forEach((it, k) => {
  const x = asked[k], j = it.json || {};
  if (!x) return;
  if (j.id && j.snippet) posted.push(x.id);
  else failed.push({ id: x.id, error: String((j.error && (j.error.message || j.error)) || 'no answer from YouTube').slice(0, 200) });
});
return [{ json: { posted, failed } }];`);
  renderer('Replies Posted', [1800, ey], 'POST', '/replies/posted', '={{ JSON.stringify($json) }}');
  const dy = ey - 220;
  ytGet('YT: My Channel', [840, dy], 'https://www.googleapis.com/youtube/v3/channels?part=id&mine=true');
  ytGet('YT: New Comments', [1080, dy], "=https://www.googleapis.com/youtube/v3/commentThreads?part=snippet,replies&order=time&maxResults=50&textFormat=plainText&allThreadsRelatedToChannelId={{ (($json.items || [])[0] || {}).id || 'none' }}");
  code('Pick Comments', [1320, dy], String.raw`// New comments worth a reply: not yours, not answered by you, at most lookbackDays old, no links or spam.
const cfg = $('Config').first().json, C = cfg.comments || {};
const me = ((($('YT: My Channel').first().json || {}).items || [])[0] || {}).id;
const j = $input.first().json || {};
if (!me || !Array.isArray(j.items)) throw new Error('Could not read comments: ' + JSON.stringify(j.error || j).slice(0, 200));
const mem = $getWorkflowStaticData('global');
const seen = new Set(mem.seenComments || []);
const now = Date.now();
const SPAM = /(https?:\/\/|www\.|\.com\b|t\.me|telegram|whatsapp|wa\.me|sub ?4 ?sub|check (out )?my channel|subscribe to my|\+?\d[\d\s-]{9,}\d)/i;
const fresh = [];
for (const t of j.items) {
  const top = (t.snippet || {}).topLevelComment || {}, s = top.snippet || {};
  const id = top.id;
  if (!id || seen.has(id)) continue;
  const text = String(s.textOriginal || s.textDisplay || '').trim();
  const mine = ((s.authorChannelId || {}).value === me) || (((t.replies || {}).comments) || []).some(r => (((r.snippet || {}).authorChannelId) || {}).value === me);
  if (mine || (now - Date.parse(s.publishedAt)) / 864e5 > (Number(C.lookbackDays) || 7) || SPAM.test(text) || text.replace(/[\p{Extended_Pictographic}\s\p{P}]/gu, '').length < 2) { seen.add(id); continue; }
  fresh.push({ commentId: id, videoId: s.videoId, author: String(s.authorDisplayName || ''), text: text.slice(0, 600) });
}
mem.seenComments = [...seen].slice(-3000);
const pick = fresh.slice(0, Number(C.maxDraftsPerRun) || 8);     // the rest come next run
if (!pick.length) return [];
return [{ json: { comments: pick, ids: [...new Set(pick.map(c => c.videoId))].join(',') } }];`);
  ytGet('YT: Comment Videos', [1560, dy], '=https://www.googleapis.com/youtube/v3/videos?part=snippet&id={{ $json.ids }}');
  code('Build Reply Request', [1800, dy], String.raw`const P = $('Pick Comments').first().json;
const titles = Object.fromEntries((($input.first().json || {}).items || []).map(v => [v.id, String((v.snippet || {}).title || '')]));
const cfg = $('Config').first().json, C = cfg.comments || {};
${NO_THINKING}
const model = C.model || cfg.pickModel || 'claude-haiku-5-5';
const system = ${J(`You draft replies to comments on a faceless YouTube Shorts channel that explains software, system design, AI and DSA in under a minute. For each comment choose an action:
- reply: a real question, a correction, a thoughtful remark, or praise worth a short thank-you.
- skip: spam, abuse, bait, politics, self-promotion, or anything unclear.
Replies: friendly and plain, like the creator talking; 1-2 short sentences, max 40 words; no links, no hashtags; never ask for likes or subscribes.
Answer a question only with facts you are completely sure about. If you are not sure, or it needs a long answer, say it is a great idea for a future Short. If someone points out a mistake, thank them and say you will double-check it; never argue and never invent facts. Reply in Hinglish when the comment is in Hindi or Hinglish, otherwise in English.
Reply ONLY with JSON: {"items":[{"i":0,"action":"reply|skip","kind":"question|correction|praise|other","reply":"..."}]}`)};
const user = 'COMMENTS:\n' + P.comments.map((c, i) => i + '. [video: ' + (titles[c.videoId] || '?') + '] ' + c.author + ': ' + c.text.replace(/\s+/g, ' ')).join('\n');
return [{ json: { titles, request: { model, max_tokens: 3000, ...noThinking(model), system, messages: [{ role: 'user', content: user }] } } }];`);
  llmNode('LLM: Reply Drafts', [2040, dy], 'request');
  code('Parse Drafts', [2280, dy], String.raw`// Drafts go to Telegram (✅ Send / ✖ Skip, or reply with your own words). Nothing is posted here.
const P = $('Pick Comments').first().json, B = $('Build Reply Request').first().json;
${READ_JSON}
const o = readJson($input.first().json);
if (!o || !Array.isArray(o.items)) throw new Error('The reply drafter gave no usable answer; these comments come back on the next run.');
const mem = $getWorkflowStaticData('global');
mem.seenComments = [...new Set([...(mem.seenComments || []), ...P.comments.map(c => c.commentId)])].slice(-3000);
const BAD = /(https?:\/\/|www\.|\bsubscribe\b|smash that|hit the bell)/i;
const items = o.items.filter(x => x && x.action === 'reply' && Number.isInteger(x.i) && P.comments[x.i])
  .map(x => { const c = P.comments[x.i]; return { ...c, videoTitle: B.titles[c.videoId] || '', kind: String(x.kind || ''), reply: String(x.reply || '').replace(/\s+/g, ' ').trim().slice(0, 450) }; })
  .filter(x => x.reply.split(' ').length >= 2 && !BAD.test(x.reply));
return items.length ? [{ json: { items } }] : [];`);
  renderer('Telegram: Reply Drafts', [2520, dy], 'POST', '/replies', '={{ JSON.stringify({ items: $json.items }) }}');
  link('Run Type', 'Get Approved Replies', 2);
  link('Run Type', 'YT: My Channel', 2);
  link('Get Approved Replies', 'Replies To Post');
  link('Replies To Post', 'YT: Post Reply');
  link('YT: Post Reply', 'Mark Replies Posted');
  link('Mark Replies Posted', 'Replies Posted');
  link('YT: My Channel', 'YT: New Comments');
  link('YT: New Comments', 'Pick Comments');
  link('Pick Comments', 'YT: Comment Videos');
  link('YT: Comment Videos', 'Build Reply Request');
  link('Build Reply Request', 'LLM: Reply Drafts');
  link('LLM: Reply Drafts', 'Parse Drafts');
  link('Parse Drafts', 'Telegram: Reply Drafts');
  note('Note: comments', [800, dy - 340], 1100, 260, `## E. Comment replies (${C.hours.map((h) => h + ':00').join(', ')})\n**Top row:** replies you approved since the last run are posted on YouTube (max ${C.maxRepliesPerDay} a day).\n**Bottom row:** new comments (not yours, no links or spam, max ${C.lookbackDays} days old) → Claude (Haiku) drafts replies to real questions → Telegram: **✅ Send**, **✖ Skip**, or reply to the message with your own words. Nothing is posted without your tap.`);

  // ==== S6. Frame-check auto-fix + shares ==============================================================================
  // (b) shares: in the analytics query, the Stats tab (last column) and the lesson writer's per-video lines
  swap('Read YouTube Analytics', [['subscribersGained&dimensions', 'subscribersGained,shares&dimensions']], 'url');
  swap('Build Insights', [
    ["subs: +get(r, 'subscribersGained') || 0", "subs: +get(r, 'subscribersGained') || 0, shares: +get(r, 'shares') || 0"],
    ["'Subs gained', 'Updated', 'Show', 'Look', 'Voice']", "'Subs gained', 'Updated', 'Show', 'Look', 'Voice', 'Shares']"],
    [String.raw`String(v.voice || '').replace(/^en-\w+-|Neural$/g, '')])`, String.raw`String(v.voice || '').replace(/^en-\w+-|Neural$/g, ''), v.shares])`],
  ]);
  swap('Prepare Stats', [["'!A1:Q${rows.length}`", "'!A1:R${rows.length}`"]]);
  swap('Build Insights', [["lookStats[lk] = { n, score:", "const sh = xs.reduce((a, v) => a + (v.shares || 0), 0), vw = xs.reduce((a, v) => a + v.views, 0);\n  lookStats[lk] = { sharesPer1k: vw ? Math.round(sh / vw * 10000) / 10 : 0, n, score:"],
    ["const looksTable = [['Look', 'Videos', 'Avg % watched', 'Median views', 'Score', 'Status', 'Best show', 'Last video', 'Updated'],\n  ...lookRank.map(([lk, x]) => [lk, x.n, x.n ? x.pct : '', x.n ? x.views : '', x.score ?? '', x.status, x.best, x.last, updated])];",
     "const looksTable = [['Look', 'Videos', 'Avg % watched', 'Median views', 'Score', 'Status', 'Best show', 'Last video', 'Shares / 1k views'],\n  ...lookRank.map(([lk, x]) => [lk, x.n, x.n ? x.pct : '', x.n ? x.views : '', x.score ?? '', x.status, x.best, x.last, x.n ? x.sharesPer1k : ''])];"]]);
  // a new sheet tab has 27 columns (to AA), so the per-look table sits under the per-show table, not at AC-AL
  swap('Prepare Stats', [["\"'!AC1:AK\" + looks.length", "\"'!S\" + (shows.length + 3) + \":AA\" + (shows.length + 2 + looks.length)"]]);

  // (a) Apply Frame Review -> Plan Fix -> Fix Needed? -> LLM: Fix Text -> Apply Fix -> Re-render? -> Re-render (Remotion) -> Send for Approval
  //     (no fixable issue, no answer or nothing changed: straight to Send for Approval)
  const [ax0, ay0] = node('Apply Frame Review').position;
  const fy0 = ay0 + 420;
  code('Plan Fix', [ax0 + 120, fy0], String.raw`// S6 auto-fix, step 1: frame review issues that a shorter on-screen text fixes (cut off, overlapping, too small, outside the frame).
// Labels are "<scene number> · <type>", so each issue names its scene. Narration is never changed: voice and timing stay.
const F = $('Config').first().json.fix || {};
const fr = $('Apply Frame Review').first().json;
const script = $('Apply Art Direction').first().json.script || {};
const scenes = script.scenes || [];
const FIXABLE = /cut off|cut-off|cropped|clipped|truncat|overlap|outside (the )?frame|off[- ]screen|too long|does ?n[o']t fit|overflow|too small/i;
const by = {};
for (const t of fr.review || []) {
  const m = String(t).match(/Frame\s+(\d+)\s*·/i);
  if (!m || !FIXABLE.test(t)) continue;
  const i = Number(m[1]) - 1;
  if (scenes[i]) (by[i] = by[i] || []).push(String(t).slice(0, 160));
}
const idx = Object.keys(by).map(Number).slice(0, F.maxScenes || 3);
const model = F.model || 'claude-haiku-5-5';
if (F.on === false || !idx.length) return [{ json: { fix: false, idx: [] } }];
const FIELDS = ['heading', 'text', 'label', 'note', 'node', 'sub', 'teaser', 'bullets', 'steps', 'points', 'nodes', 'left', 'right'];
const show = i => Object.fromEntries(FIELDS.filter(k => scenes[i][k] != null).map(k => [k, scenes[i][k]]));
const system = 'Frames of an auto-generated YouTube Short had text that did not fit. For each scene below, shorten ONLY its on-screen text so it fits: headings at most 6 words, list items at most 4 words, sentences at most 12 words. ' +
  'Keep the meaning and the key word of each item (the item appears when that word is spoken). Keep the same number of list items. Never add facts. Return only the fields you changed.\n' +
  'Reply ONLY with JSON: {"scenes": [{"scene": <index>, "heading": "...", "bullets": ["..."], ...}]}';
const user = idx.map(i => 'SCENE ' + i + ' (' + scenes[i].type + ')\nPROBLEMS: ' + by[i].join(' | ') + '\nTEXT: ' + JSON.stringify(show(i)) + '\nNARRATION (do not change): ' + String(scenes[i].narration || '').slice(0, 200)).join('\n\n');
return [{ json: { fix: true, idx, issues: by, request: { model, max_tokens: 2000, ...(/haiku/.test(model) ? { thinking: { type: 'disabled' } } : {}), system, messages: [{ role: 'user', content: user }] } } }];`);
  add('Fix Needed?', 'n8n-nodes-base.switch', 3.2, [ax0 + 360, fy0], {mode: 'expression', numberOutputs: 2, output: '={{ $json.fix ? 0 : 1 }}'}, {notes: '0 = shorten the text and re-render, 1 = send as it is'});
  llmNode('LLM: Fix Text', [ax0 + 600, fy0 - 120], 'request');
  code('Apply Fix', [ax0 + 840, fy0 - 120], String.raw`// S6 auto-fix, step 2: take only shorter on-screen text (same number of list items) for the flagged scenes.
${READ_JSON}
const P = $('Plan Fix').first().json;
const script = $('Apply Art Direction').first().json.script || {};
const o = readJson($input.first().json);
const scenes = (script.scenes || []).map(s => ({ ...s }));
const clean = s => String(s).replace(/<[^>]*>/g, '').replace(/[<>*_\`#]/g, '').replace(/\s+/g, ' ').trim();
const shorter = (a, b) => typeof a === 'string' && typeof b === 'string' && clean(b) && clean(b).length < a.length ? clean(b) : null;
const list = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && b.every(x => typeof x === 'string' && clean(x))
  ? a.map((x, k) => (clean(b[k]).length <= String(x).length ? clean(b[k]) : x)) : null;
const fixed = [];
for (const e of (o && Array.isArray(o.scenes) ? o.scenes : [])) {
  const i = e && e.scene;
  if (!P.idx.includes(i) || !scenes[i]) continue;
  const s = scenes[i]; let n = 0;
  for (const k of ['heading', 'text', 'label', 'note', 'node', 'sub', 'teaser']) { const v = shorter(s[k], e[k]); if (v) { s[k] = v; n++; } }
  for (const k of ['bullets', 'steps', 'points', 'nodes']) { const v = list(s[k], e[k]); if (v && v.join() !== s[k].join()) { s[k] = v; n++; } }
  for (const k of ['left', 'right']) if (s[k] && e[k] && typeof e[k] === 'object') {
    const t = shorter(s[k].title, e[k].title), p = list(s[k].points, e[k].points);
    if (t || p) { s[k] = { ...s[k], ...(t ? { title: t } : {}), ...(p ? { points: p } : {}) }; n++; }
  }
  if (n) fixed.push(i);
}
return [{ json: { rerender: fixed.length > 0, fixed, script: { ...script, scenes } } }];`);
  add('Re-render?', 'n8n-nodes-base.switch', 3.2, [ax0 + 1080, fy0 - 120], {mode: 'expression', numberOutputs: 2, output: '={{ $json.rerender ? 0 : 1 }}'}, {notes: '0 = text changed: render again'});
  {
    const rr = structuredClone(node('Render Video (Remotion)'));
    delete rr.id;
    Object.assign(rr, {name: 'Re-render (Remotion)', position: [ax0 + 1320, fy0 - 240], onError: 'continueRegularOutput'});
    const from = "  const AD = $('Apply Art Direction').first().json, art = AD.art || {};";
    if (!rr.parameters.jsonBody.includes(from)) throw new Error('Re-render: render body changed');
    rr.parameters.jsonBody = rr.parameters.jsonBody.split(from).join("  const AD = { ...$('Apply Art Direction').first().json, script: $('Apply Fix').first().json.script }, art = AD.art || {};   // S6: the shortened text");
    wf.nodes.push(rr);
  }
  wf.connections['Apply Frame Review'].main = [[]];
  link('Apply Frame Review', 'Plan Fix');
  link('Plan Fix', 'Fix Needed?');
  link('Fix Needed?', 'LLM: Fix Text', 0);
  link('Fix Needed?', 'Send for Approval', 1);
  link('LLM: Fix Text', 'Apply Fix');
  link('Apply Fix', 'Re-render?');
  link('Re-render?', 'Re-render (Remotion)', 0);
  link('Re-render?', 'Send for Approval', 1);
  link('Re-render (Remotion)', 'Send for Approval');
  // everything after the review uses the re-render when it worked, else the first render
  const FINAL = "(() => { try { const f = $('Re-render (Remotion)').first().json; if (f && f.id && f.videoUrl) return f; } catch (e) {} return $('Render Video (Remotion)').first().json; })()";
  for (const n of ['Send for Approval', 'Download MP4', 'Upload Captions', 'Log to Sheet', 'Instagram Kit?']) {
    const nd = node(n), before = J(nd.parameters);
    const after = before.split("$('Render Video (Remotion)').first().json").join(FINAL.replace(/"/g, '\\"'));
    if (after === before) throw new Error(n + ': no render reference to replace');
    nd.parameters = JSON.parse(after);
  }
  swap('Send for Approval', [["    review: $('Apply Frame Review').first().json.review,",
    "    review: (() => { try { const f = $('Re-render (Remotion)').first().json, x = $('Apply Fix').first().json; if (f && f.id && f.videoUrl) return ['🔧 Auto-fixed and re-rendered: scene ' + x.fixed.map(i => i + 1).join(', ') + ' (text was cut off or overlapping)']; } catch (e) {} return $('Apply Frame Review').first().json.review; })(),"]], 'jsonBody');
  note('Note: auto-fix', [ax0 + 120, fy0 + 200], 1100, 200, `## S6. Frame-check auto-fix\nWhen the frame review finds text **cut off, overlapping or too small** in a scene, Claude (Haiku) shortens only that scene's on-screen text (max ${FIX.maxScenes} scenes; never the narration, so voice and timing stay) and the video is rendered once more. Approval, download, captions, the history log and the Instagram kit then use the new video; a failed re-render keeps the first. Off: \`fix.on: false\`.`);
}
