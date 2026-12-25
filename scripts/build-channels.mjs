// Builds one n8n workflow per channel: workflows/channel-<slug>.json
//   node --experimental-strip-types scripts/build-channels.mjs
// Base = workflows/shorts-factory.json (your tech channel; it is only read, never changed) + channels/<slug>.json.
// Edit channels/<slug>.json (topics, voice, style, story arc) and run this again; then re-import that workflow in n8n.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {catalogText, COMPONENT_NAMES} from '../renderer/src/visual/spec.ts';
import {SHAPES, BLOCKED} from '../renderer/src/visual/geo/shapes.ts';
import {pack, stretch, areaOf, ratioText} from '../renderer/src/visual/geo/geo.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const J = (v) => JSON.stringify(v);
const BANNED = ["in today's video", 'in this video', "let's dive in", 'dive into', 'delve', 'buckle up', 'ever wondered', 'game-changer', 'game changer', 'revolutionize', 'without further ado', "it's important to note", 'in conclusion', 'basically', 'essentially', 'smash that like button', 'little did they know', 'the rest is history'];

function scriptPrompt(c) {
  return `You write scripts for 40-60 second vertical YouTube Shorts for a channel that ${c.about}. The channel is faceless: a voiceover plays over animated visuals.
AUDIENCE: curious people anywhere in the world, with no background knowledge. English is a second language for many of them.

${c.arc}

SCENE TYPES. Choose the type that SHOWS the idea best. Never put two "text" scenes in a row.
{"type":"hook","heading":"max 12 words","emphasis":["1-2 key words from the heading"],"icon":"one emoji showing the subject","narration":"..."}
{"type":"text","heading":"max 6 words","text":"one sentence, max 20 words","emphasis":["key word"],"icon":"one emoji showing what this scene is about","narration":"..."}
{"type":"bullets","heading":"max 6 words","bullets":["2-4 items, max 6 words each"],"narration":"..."}
{"type":"stat","heading":"max 6 words","value":"a number such as 3x, 40%, 10,000","label":"what the number means, max 8 words","note":"optional short context, max 14 words","narration":"..."}
{"type":"compare","heading":"A vs B","left":{"title":"max 2 words","points":["2-3 items, max 4 words each"]},"right":{"title":"max 2 words","points":["2-3 items"]},"narration":"..."}
{"type":"steps","heading":"max 6 words","steps":["3-5 stages in order, max 6 words each"],"narration":"..."}
{"type":"outro","heading":"Follow for more","teaser":"optional related topic for a next video, max 8 words","narration":"one short line tied to the story, then one final sentence that loops back to the opening. Never ask for a like, follow or subscribe: the video shows a like button by itself"}

SYNC RULE: visuals appear when their words are spoken. In each scene's narration, say the key word of every visual item in the same order as on screen.

HOOKS: write 3 hook scenes (type hook) with different angles: (1) a surprising fact, (2) a sharp question the video answers, (3) something the viewer believes that is wrong. Each hook narration is at most 14 words, makes a promise the video really keeps, and leads naturally into the first scene of "scenes". No clickbait, no "you will not believe".

Return ONLY valid JSON with this shape:
{"title":"max 70 chars, curiosity-driven, no hashtags","summary":"1-2 plain sentences: what the viewer learns","question":"one short question inviting viewers to comment, max 15 words","hashtags":["2 topic hashtags in CamelCase without the # sign"],"tags":["5 to 8 tags"],"hooks":[ 3 hook scene objects ],"scenes":[ ...the scene objects that come AFTER the hook, following the STORY ARC... ]}

Narration is spoken English: no markdown, no emojis, no symbols; write numbers and units the way they are spoken. Total narration ${c.words} words, counting one hook.
SIMPLICITY RULES:
- Plain, everyday words and short sentences (about 8-14 words each). One idea per scene.
- On-screen text is short phrases readable in 2 seconds.
FACT RULES (very important):
- If SOURCE text is provided, use ONLY facts found in it. Tell them in your own words and never copy its sentences. If the TOPIC or ANGLE disagrees with the SOURCE, follow the SOURCE.
- Without a SOURCE, use only facts you are certain are well established.
- If the SOURCE calls something a legend, disputed or uncertain, say so. Never invent quotes, dates, numbers, names or motives.`;
}

function retention(c) {
  return `
RETENTION RULES (viewers swipe away the moment a Short gets predictable):
- Open a loop in the hook and don't close it before the second half.
- Re-hook at the turning point with a line such as ${c.reTurn}. Use fresh wording each time.
- No filler scenes: every scene must add something new or raise the stakes.
- Loop ending: the last sentence echoes or answers the opening, so the video replays into the hook. It must work with any of the 3 hooks.`;
}

const visualSystem = (c) => `You are the visual director of a YouTube Shorts channel that ${c.about}. Most scenes show text. Some can instead show an ANIMATION from the CATALOG. You choose the component and its inputs; code draws it and works out sizes and positions.

RULES
${c.components.includes('toon.scene') ? '- The hook (scene 0) may only use toon.scene, and usually should. Never use a visual on the outro.' : '- Never scene 0 (the hook) or the outro.'} A wrong picture is worse than none: skip a scene when nothing fits.
- Inputs must match the narration exactly: the same names, numbers, dates and order. Never add a fact, date or country the narration does not say.
- ${c.components.includes('toon.scene') ? 'toon.scene may be used 3-4 times, each with a different place, action or shot; every' : 'Every'} other component at most twice, and never the same inputs twice.
- beats tie the animation to spoken words: {"on": "<2-4 consecutive words copied exactly from that scene's narration>", "do": "<when>"}. "do" is "start" (first step), "end" (final step) or one of the component's Step names (jumps to the next step with that name). In narration order. Leave beats out rather than guess.
${c.visualGuide}

CATALOG
`;

function mapFacts(t) {
  const L = [];
  if (t.fit) {
    const {base, others} = t.fit;
    if (others.length === 1) L.push(`${base} is about ${ratioText(areaOf(base) / areaOf(others[0]))} times as big as ${others[0]} by area.`);
    else {
      if (!pack(base, others)) throw new Error(`${t.title}: these don't fit`);
      L.push(`VERIFIED FIT: these ${others.length} countries fit inside ${base} at the same time, at true size, without turning them or overlapping: ${others.join(', ')}. They cover about ${Math.round((100 * others.reduce((s, o) => s + areaOf(o), 0)) / areaOf(base))}% of it. Other combinations are NOT verified.`);
    }
  }
  if (t.stretch) L.push(`A flat web map (Mercator) shows ${t.stretch} about ${ratioText(stretch(t.stretch))} times bigger by area than the same land would look at the equator.`);
  return L.join('\n');
}
const mapTable = () => 'True areas in thousand km2 (mainland = far-away parts not counted; the map on screen uses exactly these): ' +
  Object.entries(SHAPES).filter(([, s]) => s.area > 30000).sort((a, b) => b[1].area - a[1].area).map(([n, s]) => `${n}${s.mainland ? ' (mainland)' : ''} ${Math.round(s.area / 1000)}`).join(', ') + '.';

function build(c) {
  const wf = structuredClone(read('workflows/shorts-factory.json'));
  const node = (n) => { const x = wf.nodes.find((k) => k.name === n); if (!x) throw new Error('base workflow has no node ' + n); return x; };
  // Every replacement must match exactly once, so a changed base workflow fails loudly instead of building a broken channel.
  const swap = (n, pairs, field = 'jsCode') => {
    let s = node(n).parameters[field];
    for (const [a, b] of pairs) {
      const hits = a instanceof RegExp ? (s.match(new RegExp(a.source, a.flags.replace('g', '') + 'g')) || []).length : s.split(a).length - 1;
      if (hits !== 1) throw new Error(`${c.slug} / ${n}: expected 1 match, found ${hits}: ${String(a).slice(0, 70)}`);
      s = s.replace(a, () => b);
    }
    node(n).parameters[field] = s;
  };
  for (const x of c.components) if (!COMPONENT_NAMES.includes(x)) throw new Error('unknown visual ' + x);

  wf.name = `Shorts: ${c.name}`;
  // new ids: importing a channel can never overwrite another workflow's nodes or webhook
  const uid = (s) => { const h = crypto.createHash('sha256').update(c.slug + ':' + s).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`; };
  for (const k of ['id', 'versionId', 'meta', 'active', 'pinData']) delete wf[k];
  for (const n of wf.nodes) { n.id = uid(n.name); if (n.webhookId) n.webhookId = uid('wh:' + n.name); }

  // ---- tech news sources out
  const NEWS = ['Search Hacker News', 'Search dev.to', 'Search Lobsters'];
  wf.nodes = wf.nodes.filter((n) => !NEWS.includes(n.name));
  NEWS.forEach((n) => delete wf.connections[n]);
  for (const outs of Object.values(wf.connections)) for (const arr of outs.main || []) for (const l of arr || []) if (NEWS.includes(l.node)) l.node = 'Build Candidates';

  // ---- one YouTube login per channel
  for (const n of wf.nodes) if (n.credentials?.youTubeOAuth2Api) n.credentials.youTubeOAuth2Api = {id: '', name: c.credential};
  node('Schedule (daily)').parameters.rule.interval[0].triggerAtHour = c.hour;
  node('Telegram request').parameters.path = 'shorts-topic-' + c.slug;
  node('Upload to YouTube').parameters.categoryId = c.youtubeCategoryId;

  swap('Config', [
    [/channelName: '[^']*',/, `channelName: ${J(c.name)},`],
    [/channelHandle: '[^']*',.*/, `channelHandle: ${J(c.handle)},`],
    [/theme: 'random',.*/, `theme: ${J(c.theme)},                    // this channel's fixed colours, so viewers recognise it\n  voice: ${J(c.voice)}, rate: ${J(c.rate)},   // narrator (edge-tts voice name) and speed`],
    [/publishHour: \d+,/, `publishHour: ${c.publishHour},`],
    [/playlists: \{[\s\S]*?\n  \},/, `playlists: ${J({[c.category]: c.playlist})},`],
    [/visualMax: \d+,.*/, `visualMax: ${c.visualMax},                      // at most this many animated scenes per video (0-6)`],
    [/  animeScenes: .*\n/, ''],
    [/  style: \{[\s\S]*?\n  \},\n/, `  style: ${JSON.stringify({...c.style, banned: BANNED}, null, 2).replace(/\n/g, '\n  ')},\n`],
  ]);

  const topics = c.topics.map((t) => ({title: t.title, wiki: t.wiki, angle: t.angle, ...(c.category === 'maps' ? {facts: mapFacts(t)} : {})}));
  node('Build Candidates').parameters.jsCode = `// Today's topic: Telegram request > content plan (Google Sheet) > the built-in topic list below.
const noThinking = (model) => /haiku/.test(model) ? { thinking: { type: 'disabled' } }
  : /sonnet-5-5/.test(model) ? { thinking: { type: 'between_tools' } }
  : { output_config: { effort: 'low' } };
const cfg = $('Config').first().json;
const sd = $getWorkflowStaticData('global');
const val = (n) => { try { return (($(n).first().json || {}).values) || []; } catch (e) { return []; } };
const seen = new Set([...(sd.seen || []), ...val('Read Topic History').map(r => r && r[1]).filter(Boolean), ...(cfg.excludeKeys || [])]);

// wiki = the Wikipedia article the script is written from and fact-checked against
const TOPICS = ${JSON.stringify(topics, null, 1)};

const today = $now.toFormat('yyyy-MM-dd');
const toDate = v => {
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
  const s = String(v || '').trim();
  const m = s.match(/^(\\d{1,2})[\\/.-](\\d{1,2})[\\/.-](\\d{4})$/);
  return m ? \`\${m[3]}-\${m[2].padStart(2, '0')}-\${m[1].padStart(2, '0')}\` : s.slice(0, 10);
};
const rows = val('Read Content Plan')
  .map((r, i) => ({ row: i + 1, date: toDate(r[0]), pillar: String(r[2] || '').trim(), topic: String(r[3] || '').trim(), angle: String(r[4] || '').trim(), status: String(r[5] || '').trim() }))
  .filter(p => /^\\d{4}-\\d{2}-\\d{2}$/.test(p.date) && p.topic);
const open = rows.filter(p => !p.status && p.date <= today && !seen.has('plan:' + p.date + ':' + p.topic))
  .sort((a, b) => (b.date === today) - (a.date === today) || a.date.localeCompare(b.date));
const req = cfg.request && (cfg.request.topic || cfg.request.url) ? cfg.request : null;
const plan = req ? null : (open[0] || null);
const same = (a, b) => a.toLowerCase().trim() === b.toLowerCase().trim();

let pool;
if (req) {
  const slug = String(req.topic || req.url).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  pool = [{ key: 'req:' + today + ':' + slug, title: req.topic || req.url, url: req.url || '', kind: 'story', src: 'request', angle: req.angle || '' }];
} else if (plan) {
  const known = TOPICS.find(t => same(t.title, plan.topic)) || {};
  pool = [{ ...known, key: 'plan:' + plan.date + ':' + plan.topic, title: plan.topic, url: '', kind: 'story', src: 'plan', angle: plan.angle || known.angle || '' }];
} else {
  pool = TOPICS.filter(t => !seen.has('ev:' + t.title) && !rows.some(p => same(p.topic, t.title)))
    .sort(() => Math.random() - 0.5).slice(0, 8)
    .map(t => ({ ...t, key: 'ev:' + t.title, url: '', kind: 'story', src: 'list' }));
}
const candidates = pool.map((c, i) => ({ ...c, i }));
if (!candidates.length) throw new Error('Every built-in topic is used. Add topics to the Plan tab or to channels/${c.slug}.json.');
const insights = (() => { try { return $('Build Insights').first().json.insightsPick || ''; } catch (e) { return ''; } })();
const system = ${J(`You are the editor of a YouTube Shorts channel that ${c.about}. Pick the ONE candidate that would make the most surprising, clear short for a viewer who is scrolling. Reply ONLY with JSON: {"index": <number>, "reason": "<short>"}`)};
return [{ json: {
  ...cfg, candidates, plan,
  request: {
    model: cfg.pickModel, max_tokens: 4000, ...noThinking(cfg.pickModel), system,
    messages: [{ role: 'user', content: 'Candidates:\\n' + candidates.map(c => c.i + '. ' + c.title + (c.angle ? ' (' + c.angle + ')' : '')).join('\\n') + (insights ? '\\n\\n' + insights : '') }]
  }
}}];`;

  swap('Parse Pick & Fetch Article', [
    [/if \(c\.src === 'request'\) \{[\s\S]*?\n\}\n/, ''],
    [/let article = '';\nif \(c\.url\) \{/, `let article = '';
// Grounding: the Wikipedia article (plain text). Plan and Telegram topics without one are looked up by title.
const wikiApi = async (qs) => {
  const r = await this.helpers.httpRequest({ url: 'https://en.wikipedia.org/w/api.php', qs: { format: 'json', formatversion: 2, redirects: 1, ...qs }, timeout: 15000, headers: { 'User-Agent': 'ShortsBot/1.0' } });
  return typeof r === 'string' ? JSON.parse(r) : r;
};
if (!c.url) {
  try {
    let name = c.wiki;
    if (!name) {
      const hits = ((await wikiApi({ action: 'query', list: 'search', srsearch: c.title, srlimit: 5 })).query || {}).search || [];
      const w = s => new Set((String(s).toLowerCase().match(/[a-z]{4,}/g) || []).map(x => x.replace(/s$/, '')));
      const want = w(c.title);
      // only accept an article whose whole title is about the topic: a wrong source is worse than none
      name = (hits.find(h => { const k = [...w(h.title)]; return k.length && k.every(x => want.has(x)); }) || {}).title || '';
    }
    if (name) {
      const p = (((await wikiApi({ action: 'query', prop: 'extracts', explaintext: 1, titles: name })).query || {}).pages || [])[0] || {};
      article = String(p.extract || '').split(/\\n==+ (?:See also|References|Notes|Further reading|External links)/)[0].replace(/\\n{2,}/g, '\\n').slice(0, 16000);
      if (article) c.url = 'https://en.wikipedia.org/wiki/' + encodeURIComponent(String(p.title || name).replace(/ /g, '_'));
    }
  } catch (e) { article = ''; }
  // a built-in topic must have its source; without one the script would be written from memory
  if (c.wiki && !article) throw new Error('Could not load the Wikipedia article "' + c.wiki + '". Try again later.');
} else {`],
    [/const system = "(?:[^"\\]|\\.)*";/, `${c.category === 'maps' ? `article += ${J('\n\nMAP DATA (computed from the shapes shown on screen; trust it over other size figures):\n')} + (c.facts ? c.facts + '\\n' : '') + ${J(mapTable())};\n` : ''}const system = ${J(scriptPrompt(c))};`],
    [/const retention = `[\s\S]*?`;/, `const retention = ${J(retention(c))};`],
    ['USE CASE TO BUILD THE VIDEO AROUND: ', 'ANGLE: '],
    [/const category = .*;/, `const category = ${J(c.category)};`],
  ]);

  const ICON = `narration: x.narration.replace(/[*_\`#]/g, '').trim()`;
  swap('Parse Script', [
    [ICON, `icon: str(x.icon, 16), ${ICON}`],
    ['Now you know what really happens behind the screen.', c.fallbackOutro.replace(/'/g, "\\'")],
    ['for short developer videos.', `for a YouTube Shorts channel that ${c.about}.`],
    ['points, teaser, narration)', 'points, teaser, icon, narration)'],
    ['Keep the story order: use case, problem, solution, how it works. Do not move the solution earlier.', 'Keep the story order. If the SOURCE calls something a legend, disputed or uncertain, the script must say so.'],
  ]);
  swap('Apply Fact-check', [
    [ICON, `icon: str(x.icon, 16), ${ICON}`],
    [/const CAT_TAGS = .*\n.*;/, `const cat = ${J(c.hashtags)};`],
    [", 'LearnToCode'", ''],
    ['New short developer explainers every day. Subscribe so you do not miss one.', c.descriptionLine.replace(/'/g, "\\'")],
  ]);

  swap('Build Visual Request', [
    [/\/\/ 3D anime scenes[\s\S]*?(?=const system = `)/, ''], // the anime cast belongs to the tech channel
    [/const CATALOG = "(?:[^"\\]|\\.)*";/, `const CATALOG = ${J(catalogText(c.components))};`],
    [/const system = `[\s\S]*?`;/, `const system = ${J(visualSystem(c))} + CATALOG + '\\n\\nPick at most ' + max + ' scenes. Return ONLY JSON: {"visuals": [{"scene": <scene index>, "why": "max 10 words", "visual": {"component": "<name>", "props": {...}, "beats": [...], "camera": "push"}}]}';`],
  ]);
  swap('Apply Visual Plan', [
    [/\nconst animeMax = .*/, ''],
    [/  if \(isAnime && used.*\n/, ''],
    [/const COMPONENTS = \[.*\];/, `const COMPONENTS = ${J(c.components)};`],
    ["const isAnime = vis.component === 'anime.scene';   // the only visual allowed on the hook\n  if (!sc || (i === 0 && !isAnime)", "if (!sc || (i === 0 && vis.component !== 'toon.scene')"],
  ]);

  swap('Render Video (Remotion)', [["script: $('Apply Story Plan').first().json.script,", "script: { ...$('Apply Story Plan').first().json.script, voice: cfg.voice, rate: cfg.rate },"]], 'jsonBody');
  swap('Send for Approval', [['title: fc.title,', `title: ${J('[' + c.name + '] ')} + fc.title,`]], 'jsonBody');
  swap('Telegram: Notify', [['<b>New Short uploaded</b>', `<b>${c.name}: new Short uploaded</b>`]], 'text');
  swap('Build Insights', [[/const PILLAR = \{.*\};/, `const PILLAR = ${J({[c.category]: c.label})};`]]);

  // ---- content plan refill
  swap('Check Plan Length', [
    [/const pattern = \{.*\};/, `const pattern = ${J(Object.fromEntries(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => [d, c.label])))};`],
    [/const system = `[\s\S]*?`;/, `const system = ${J(`You plan a YouTube Shorts channel that ${c.about}.
Topics must be: ${c.planner}
For each slot write:
- topic: 2-8 words. Include the exact name of the main subject as its English Wikipedia article is titled, because the script is written from that article.
- angle: one sentence (max 25 words) with the most surprising well-documented part of the story.
Rules: only true stories you are certain about; never repeat or closely overlap an already covered topic; vary the kind of subject from day to day.
Reply ONLY with JSON: {"items":[{"slot":1,"topic":"...","angle":"..."}]} with exactly one item per slot, in order.`)};`],
    [/PILLARS:\n(?:- .*\n)+\n/, ''],
    ['STYLE EXAMPLES (pillar | topic | angle)', 'STYLE EXAMPLES'],
    [/'- DSA \| Hash maps[^\n]*'\}/, `${J('- ' + c.planExample)}}`],
  ]);

  const text = J(wf);
  const left = text.match(/Hacker News|dev\.to|Lobsters|System design|software developers|LearnToCode|senior engineer/g);
  // "News" rows can only exist in the tech channel's plan; that branch stays unused here
  const bad = (left || []).filter((x) => !J(node('Parse New Plan')).includes(x));
  if (bad.length) throw new Error(`${c.slug}: tech wording left: ${[...new Set(bad)].join(', ')}`);
  for (const n of wf.nodes) if (n.parameters.jsCode) new (Object.getPrototypeOf(async function () {}).constructor)(n.parameters.jsCode); // syntax check
  const names = new Set(wf.nodes.map((n) => n.name));
  for (const [a, o] of Object.entries(wf.connections)) for (const l of (o.main || []).flat()) if (!names.has(a) || !names.has(l.node)) throw new Error(`broken link ${a} -> ${l.node}`);
  for (const m of text.matchAll(/\$\('([^']+)'\)/g)) if (!names.has(m[1])) throw new Error(`${c.slug}: code refers to missing node ${m[1]}`);

  fs.writeFileSync(path.join(ROOT, `workflows/channel-${c.slug}.json`), JSON.stringify(wf, null, 2));
  console.log(`workflows/channel-${c.slug}.json  ${wf.nodes.length} nodes, ${c.topics.length} topics, ${c.components.length} visuals`);
}

export {ROOT, read, J, scriptPrompt, retention, visualSystem, mapFacts, mapTable, BANNED};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const only = process.argv.slice(2);
  for (const f of fs.readdirSync(path.join(ROOT, 'channels')).filter((x) => x.endsWith('.json') && !['shows.json', 'growth.json'].includes(x)).sort()) {
    const c = read('channels/' + f);
    if (!only.length || only.includes(c.slug)) build(c);
  }
}
