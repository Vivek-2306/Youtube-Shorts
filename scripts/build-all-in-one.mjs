// Builds one n8n workflow that makes every content type for ONE YouTube channel: workflows/all-in-one.json
//   node --experimental-strip-types scripts/build-all-in-one.mjs
// Base = workflows/shorts-factory.json (tech; only read) + channels/{origins,maps,business}.json.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {catalogText, COMPONENT_NAMES} from '../renderer/src/visual/spec.ts';
import {ROOT, read, J, scriptPrompt, retention, visualSystem, mapFacts, mapTable, BANNED} from './build-channels.mjs';

const STORY = ['origins', 'maps', 'business'].map((s) => read(`channels/${s}.json`));
const TITLE = {origins: 'Origins', maps: 'Maps', business: 'Business story'};
const PICK = 'Settings for This Short';
// readable multi-line text inside the generated code
const T = (s) => '`' + s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${') + '`';

const wf = structuredClone(read('workflows/shorts-factory.json'));
const node = (n) => { const x = wf.nodes.find((k) => k.name === n); if (!x) throw new Error('base workflow has no node ' + n); return x; };
const count = (s, a) => a instanceof RegExp ? (s.match(new RegExp(a.source, a.flags.replace('g', '') + 'g')) || []).length : s.split(a).length - 1;
// Every replacement must match exactly once, so a changed base workflow fails loudly.
const swap = (n, pairs, field = 'jsCode') => {
  let s = node(n).parameters[field];
  for (const [a, b] of pairs) {
    if (count(s, a) !== 1) throw new Error(`${n}: expected 1 match, found ${count(s, a)}: ${String(a).slice(0, 80)}`);
    s = s.replace(a, typeof b === 'function' ? b : () => b);
  }
  node(n).parameters[field] = s;
};
// ---- video length: each Settings node has targetSeconds; its prompt holds [SECONDS], [SCENES], [WORDS], ... which "Settings for This Short" fills in
const TARGET_SECONDS = 82;
const LONGER = '\nIf the scene count above is higher than the number of steps listed, give the steps with the most to tell a second scene. Never pad or repeat; if the SOURCE has too little for this length, write a shorter script.';
const sized = (prompt, pairs) => {
  for (const [a, b] of [...pairs, [/STORY ARC \(\d+ to \d+ scenes/, 'STORY ARC ([SCENES] scenes']]) {
    if (count(prompt, a) !== 1) throw new Error(`length text: expected 1 match, found ${count(prompt, a)}: ${a}`);
    prompt = prompt.replace(a, () => b);
  }
  if (count(prompt, '\n\nSCENE TYPES.') !== 1) throw new Error('length text: no SCENE TYPES section');
  return prompt.replace('\n\nSCENE TYPES.', () => LONGER + '\n\nSCENE TYPES.');
};
const TARGET_LINE = `targetSeconds: ${TARGET_SECONDS},                 // video length to aim for, in seconds (30-160). Words, scenes and limits follow from it`;
// ---- daily schedule (written into Config -> slots and the Schedule trigger)
const SLOTS = [
  {publish: 9, type: 'tech'},
  {publish: 13, type: ['origins', 'business', 'maps']},
  {publish: 18, type: 'tech'},
  {publish: 21, type: ['business', 'maps', 'origins']},
];
const MAKE_BEFORE = 2;
const TECH_ROTATION = ['System design', 'AI', 'DSA', 'System design', 'AI', 'News'];
const take = (s, re, what) => { const m = s.match(re); if (!m) throw new Error('not found in base: ' + what); return m[0]; };

for (const k of ['id', 'versionId', 'meta', 'active', 'pinData']) delete wf[k];
wf.name = 'Shorts: All in One';
const base = Object.fromEntries(wf.nodes.map((n) => [n.name, n.parameters.jsCode]));

// ---- make room between "Build Insights" and "Build Candidates"
for (const n of wf.nodes) if (n.position[0] >= 2280 && !['Append to Plan', 'Telegram: Plan Added'].includes(n.name)) n.position[0] += 1920;

const add = (name, type, typeVersion, position, parameters, extra = {}) => wf.nodes.push({parameters, name, type, typeVersion, position, ...extra});
const code = (name, position, jsCode, notes) => add(name, 'n8n-nodes-base.code', 2, position, {jsCode}, notes ? {notes} : {});
const link = (from, to, out = 0) => {
  const main = ((wf.connections[from] ||= {main: []}).main);
  while (main.length <= out) main.push([]);
  main[out].push({node: to, type: 'main', index: 0});
};

// ---- "Run manually" is a form: type a topic, or leave it empty
Object.assign(node('Run manually'), {
  type: 'n8n-nodes-base.formTrigger', typeVersion: 2.2,
  notes: 'Click Execute workflow: a form opens. Topic empty = automatic topic.',
  parameters: {
    formTitle: 'Make a Short',
    formDescription: 'Type a topic, or leave it empty to let the workflow choose one. The finished video arrives in Telegram for your approval.',
    formFields: {values: [
      {fieldLabel: 'Topic', placeholder: 'e.g. Who invented the zipper?'},
      {fieldLabel: 'Content type', fieldType: 'dropdown', fieldOptions: {values: ['Auto', 'Tech', ...Object.values(TITLE)].map((option) => ({option}))}},
      {fieldLabel: 'Angle', placeholder: 'Optional: what should the video focus on?'},
      {fieldLabel: 'Link', placeholder: 'Optional: https://... (the script uses only facts from this page)'},
    ]},
    options: {path: 'make-a-short', buttonLabel: 'Make the Short', respondWithOptions: {values: {respondWith: 'text', formSubmittedText: 'Started. The video arrives in Telegram when it is ready.'}}},
  },
});

// ---- Config: shared settings only; what differs per type lives in the four "Settings: ..." nodes
const techCfg = base.Config;
const techStyle = take(techCfg, /style: \{[\s\S]*?\n  \},\n/, 'style').replace(/,\n$/, '');
swap('Config', [
  [/  theme: 'random',.*\n/, `  // ---- ${SLOTS.length} videos a day: when each goes public (IST) and what it is (tech | origins | maps | business).
  // A list of types takes turns day by day. If you change a publish hour, change the "Schedule" trigger too:
  // it starts each video makeHoursBefore hours earlier, which leaves time to approve it in Telegram.
  slots: [
${SLOTS.map((x) => `    { publish: ${x.publish}, type: ${typeof x.type === 'string' ? `'${x.type}'` : `[${x.type.map((t) => `'${t}'`).join(', ')}]`} },`).join('\n')}
  ],
  makeHoursBefore: ${MAKE_BEFORE},
  techRotation: ${J(TECH_ROTATION).replace(/","/g, '", "').replace(/"/g, "'")},   // tech pillars in turn (plan refill)
  // Colours and narrator are set per content type (the four "Settings: ..." nodes). Fill these in to use the same for every type:
  theme: '',                         // 'random' | midnight, aurora, ember, royal, sakura, ocean, lime, graphite
  voice: '', rate: '',               // e.g. 'en-US-AndrewNeural' and '+6%'
`],
  [/news: 'Tech News in 60 Seconds'\n/, `news: 'Tech News in 60 Seconds',\n    ${STORY.map((c) => `${c.category}: ${J(c.playlist)}`).join(', ')}\n`],
  [/  visualMax: \d+,.*\n/, ''],
  [/  publishHour: (\d+),.*\n/, (m, h) => `  publishHour: ${h},                   // your own topics (form or Telegram) go live at this hour (IST); null = right after upload. Only used when privacy is 'public'\n`],
  ["  excludeKeys: ($input.first().json.excludeKeys || []),\n", "  excludeKeys: ($input.first().json.excludeKeys || []),\n  slot: Number.isInteger($input.first().json.slot) ? $input.first().json.slot : null,   // a \"New topic\" retry keeps its time slot\n"],
  [/  animeScenes: .*\n/, ''],
  [/  \/\/ ---- Channel voice:.*\n  style: \{[\s\S]*?\n  \},\n/, ''],
  [/  \/\/ Set automatically by a Telegram request[\s\S]*$/, `  // Set automatically by the "Run manually" form or a Telegram request ("/short <topic> | <angle>"): {topic, angle, url, type}
  request: (() => {
    const j = $input.first().json;
    if (j.body && j.body.request) return j.body.request;
    if (j.request) return j.request;
    let topic = String(j['Topic'] || '').trim(), url = String(j['Link'] || '').trim();
    if (!url && /^https?:\\/\\/\\S+$/.test(topic)) { url = topic; topic = ''; }     // a link typed as the topic
    if (url && !/^https?:\\/\\//.test(url)) url = 'https://' + url;
    const type = { 'Tech': 'tech', ${STORY.map((c) => `${J(TITLE[c.slug])}: '${c.slug}'`).join(', ')} }[j['Content type']] || '';
    return topic || url || type ? { topic, url, type, angle: String(j['Angle'] || '').trim() } : null;
  })()
}}];
`],
]);

// ---- which type?
const NO_THINK = `const noThinking = (model) => /haiku/.test(model) ? { thinking: { type: 'disabled' } }
  : /sonnet-5-5/.test(model) ? { thinking: { type: 'between_tools' } }
  : { output_config: { effort: 'low' } };`;
code('Content Type?', [1680, 300], `// Decides which kind of Short this run makes.
// Your own topic: Claude sorts it (unless you chose the type) and finds its Wikipedia article. No topic: the time slot (Config -> slots).
${NO_THINK}
const cfg = $('Config').first().json;
const TYPES = ['tech', ${STORY.map((c) => `'${c.slug}'`).join(', ')}];
const req = cfg.request || {};
const chosen = TYPES.includes(req.type) ? req.type : '';
if (!req.topic && !req.url) {
  // Automatic run: which of Config -> slots is this? The slot whose start time (publish - makeHoursBefore) passed last.
  const now = $now.setZone('Asia/Kolkata');
  const dayNo = Math.floor(Date.parse(now.toFormat('yyyy-MM-dd') + 'T00:00:00Z') / 864e5);
  const slots = cfg.slots || [];
  const typeOf = s => Array.isArray(s.type) ? s.type[dayNo % s.type.length] : s.type;
  const before = Number(cfg.makeHoursBefore ?? 2);
  let i = Number.isInteger(cfg.slot) && slots[cfg.slot] ? cfg.slot : -1;      // a "New topic" retry keeps its slot
  if (i < 0 && slots.length) {
    const h = now.hour + now.minute / 60 + 0.25;                              // a run that starts a few minutes early still counts
    const started = slots.map((s, j) => ({ j, at: s.publish - before })).filter(x => x.at <= h).sort((a, b) => b.at - a.at);
    i = started.length ? started[0].j : 0;
  }
  const s = slots[i] || { type: 'tech', publish: cfg.publishHour };
  const type = chosen || (TYPES.includes(typeOf(s)) ? typeOf(s) : 'tech');
  // the 2nd slot of the same type on one day takes the 2nd Plan row of that day ("Build Candidates")
  const ordinal = slots.slice(0, Math.max(0, i)).filter(x => typeOf(x) === type).length;
  return [{ json: { type, chosen, sortRequest: null, slot: i, ordinal, publishHour: s.publish } }];
}
const system = ${T(`You sort topics for a YouTube Shorts channel. Content types:
- tech: anything about software, programming, algorithms, system design, AI or tech news.
${STORY.map((c) => `- ${c.slug}: ${c.about}.`).join('\n')}
Choose the closest type. The history of an object, food, habit or word is origins; a company, brand or product that was sold is business; sizes, borders and locations of countries are maps.
Also give:
- title: the topic as a short clean title, 2-10 words. Keep the user's meaning and names.
- wiki: the exact title of the English Wikipedia article that is mainly about this topic's main subject. Use "" for tech topics, or when you are not sure such an article exists.
Reply ONLY with JSON: {"type": "tech|${STORY.map((c) => c.slug).join('|')}", "title": "...", "wiki": "..."}`)};
const user = 'Topic: ' + (req.topic || '(see link)') + (req.angle ? '\\nAngle: ' + req.angle : '') + (req.url ? '\\nLink: ' + req.url : '') + (chosen ? '\\nThe user already chose the type: ' + chosen : '');
return [{ json: { type: chosen, chosen, slot: -1, ordinal: 0, publishHour: cfg.publishHour, sortRequest: { model: cfg.pickModel, max_tokens: 1000, ...noThinking(cfg.pickModel), system, messages: [{ role: 'user', content: user }] } } }];`);
add('Own Topic?', 'n8n-nodes-base.switch', 3.2, [1920, 300], {mode: 'expression', numberOutputs: 2, output: '={{ $json.sortRequest ? 0 : 1 }}'}, {notes: '0 = you gave a topic, 1 = automatic'});
const llm = node('LLM: Pick Topic');
const sorter = structuredClone(llm);
Object.assign(sorter, {name: 'LLM: Sort Topic', position: [2160, 200], onError: 'continueRegularOutput'});
sorter.parameters.jsonBody = '={{ JSON.stringify($json.sortRequest) }}';
wf.nodes.push(sorter);
code('Set Content Type', [2400, 300], `// The final type of this Short, plus the clean title and Wikipedia article for your own topic.
const ask = $('Content Type?').first().json;
const TYPES = ['tech', ${STORY.map((c) => `'${c.slug}'`).join(', ')}];
let o = {};
if (ask.sortRequest) {
  const t = (($input.first().json || {}).content || []).filter(b => b.type === 'text').map(b => b.text).join(' ');
  try { o = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)) || {}; } catch (e) {}
}
const type = ask.chosen || (TYPES.includes(o.type) ? o.type : '') || ask.type;
// Never guess: a history topic written with the tech prompt would be a bad video.
if (!type) throw new Error('Could not sort this topic (Claude did not answer). Try again, or choose the Content type in the form.');
const clean = (s, n) => String(s || '').replace(/[<>]/g, '').trim().slice(0, n);
return [{ json: { type, title: clean(o.title, 100), wiki: clean(o.wiki, 120) } }];`);
add('Which Type?', 'n8n-nodes-base.switch', 3.2, [2640, 300], {mode: 'expression', numberOutputs: 4, output: `={{ ['tech', ${STORY.map((c) => `'${c.slug}'`).join(', ')}].indexOf($json.type) }}`}, {notes: `0 tech, ${STORY.map((c, i) => `${i + 1} ${c.slug}`).join(', ')}`});

// ---- per-type settings
const pick = base['Parse Pick & Fetch Article'];
const evalText = (src) => new Function('return ' + src)();
const techPrompt = evalText(take(pick, /const system = ("(?:[^"\\]|\\.)*");/, 'script prompt').replace(/^const system = |;$/g, ''));
const techRetention = evalText(take(pick, /const retention = `[\s\S]*?`;/, 'retention').replace(/^const retention = |;$/g, ''));
const num = (k) => Number(take(techCfg, new RegExp(`${k}: \\d+`), k).split(': ')[1]);
const techTags = take(base['Apply Fact-check'], /const CAT_TAGS = (\{.*\});/, 'tags').replace(/^const CAT_TAGS = |;$/g, '');
code('Settings: Tech', [3600, 60], `// TECH Shorts: colours, narrator, style and script prompt. (Topics: "Build Candidates". Animations: "Build Visual Request".)
return [{ json: {
  type: 'tech',
  ${TARGET_LINE}
  theme: 'random',                   // 'random' (never the same twice in a row) | 'category' | midnight, aurora, ember, royal, sakura, ocean, lime, graphite
  voice: '', rate: '',               // empty = VOICE and TTS_RATE from docker-compose.yml
  visualMax: ${num('visualMax')},                      // at most this many animated scenes per video, anime scenes included (0-6)
  animeScenes: ${num('animeScenes')},                    // how many of them may be 3D anime scenes. 0 = no anime
  youtubeCategoryId: ${J(node('Upload to YouTube').parameters.categoryId)},
  descriptionLine: 'New short explainers every day. Subscribe so you do not miss one.',
  hashtags: ${techTags},
  ${techStyle},
  angleLabel: 'USE CASE TO BUILD THE VIDEO AROUND: ',
  factAudience: 'for short developer videos',
  factOrder: 'Keep the story order: use case, problem, solution, how it works. Do not move the solution earlier.',
  fallbackOutro: 'Now you know what really happens behind the screen.',
  scriptPrompt: ${T(sized(techPrompt, [['60-70 second vertical', 'about [SECONDS]-second vertical'], ['...6 to 8 scene objects', '...[SCENES AFTER HOOK] scene objects'], ['140-165 words (about 60-70 seconds)', '[WORDS] words (about [SECONDS] seconds)']]))},
  retention: ${T(techRetention)}
} }];`);
STORY.forEach((c, i) => {
  for (const x of c.components) if (!COMPONENT_NAMES.includes(x)) throw new Error('unknown visual ' + x);
  const topics = c.topics.map((t) => ({title: t.title, wiki: t.wiki, angle: t.angle, ...(c.category === 'maps' ? {facts: mapFacts(t)} : {})}));
  code('Settings: ' + TITLE[c.slug], [3600, 260 + i * 200], `// ${TITLE[c.slug].toUpperCase()} Shorts: topics, colours, narrator, style and prompts.
return [{ json: {
  type: ${J(c.slug)}, category: ${J(c.category)}, label: ${J(c.label)},
  ${TARGET_LINE}
  theme: ${J(c.theme)},
  voice: ${J(c.voice)}, rate: ${J(c.rate)},
  visualMax: ${c.visualMax},                      // at most this many animated scenes per video (0-6)
  youtubeCategoryId: ${J(c.youtubeCategoryId)},
  descriptionLine: ${J(c.descriptionLine)},
  hashtags: ${J(c.hashtags)},
  // wiki = the Wikipedia article the script is written from and fact-checked against
  topics: ${JSON.stringify(topics, null, 1).replace(/\n/g, '\n  ')},
  style: ${JSON.stringify({...c.style, banned: BANNED}, null, 2).replace(/\n/g, '\n  ')},
  about: ${J(c.about)},
  angleLabel: 'ANGLE: ',
  factAudience: ${J(`for a YouTube Shorts channel that ${c.about}`)},
  factOrder: 'Keep the story order. If the SOURCE calls something a legend, disputed or uncertain, the script must say so.',
  fallbackOutro: ${J(c.fallbackOutro)},
  scriptPrompt: ${T(sized(scriptPrompt(c), [['40-60 second vertical', 'about [SECONDS]-second vertical'], [`${c.words} words`, '[WORDS] words (about [SECONDS] seconds)']]))},
  retention: ${T(retention(c))},
  components: ${J(c.components)},
  visualPrompt: ${T(visualSystem(c) + catalogText(c.components))}${c.category === 'maps' ? `,\n  mapData: ${T(mapTable())}` : ''}
} }];`);
});
code(PICK, [3900, 300], `// Config + the settings of the chosen content type. Every node after this one reads its settings here.
const cfg = $('Config').first().json;
const type = $input.first().json;
const same = Object.fromEntries(['theme', 'voice', 'rate'].filter(k => cfg[k]).map(k => [k, cfg[k]]));   // set in Config = used for every type
const out = { ...cfg, ...type, ...same };

// Video length. Measured on finished videos: 3.2 spoken words per second plus about 1 second per scene (at a voice rate of +5%).
const t = Math.round(Math.max(30, Math.min(160, Number(out.targetSeconds) || ${TARGET_SECONDS})));
const pace = 3.2 * (1 + (parseInt(out.rate || '+5%', 10) || 0) / 100) / 1.05;
const mid = Math.max(6, Math.round(t / 9));                                   // about one scene every 9 seconds
const w = (t - mid * 1.05) * pace, r5 = x => Math.round(x / 5) * 5;
out.targetSeconds = t;
out.length = { pace, perScene: 1.05, trimAbove: t + 8, maxSeconds: t + 15 };  // trim the script above the first, refuse longer fact-check edits above the second
const fill = { '[SECONDS]': t, '[SCENES]': (mid - 1) + ' to ' + (mid + 1), '[SCENES AFTER HOOK]': (mid - 2) + ' to ' + mid, '[WORDS]': r5(w * 0.95) + '-' + r5(w * 1.05) };
for (const [k, v] of Object.entries(fill)) out.scriptPrompt = out.scriptPrompt.split(k).join(String(v));
return [{ json: out }];`);

// ---- shared nodes, now driven by those settings
const CFG = `$('${PICK}').first().json`;
swap('Build Candidates', [
  ['clear 60-second short. ', "clear ' + cfg.targetSeconds + '-second short. "],
  ["const cfg = $('Config').first().json;", `const cfg = ${CFG};
const own = $('Set Content Type').first().json;         // clean title and Wikipedia article of your own topic
const STORY = { ${STORY.map((c) => `${J(c.label.toLowerCase())}: '${c.slug}'`).join(', ')} };   // Plan tab pillar -> type; every other pillar is tech
const mine = p => (STORY[p.pillar.toLowerCase()] || 'tech') === cfg.type;          // only plan rows of today's type`],
  ["const devto = $('Search dev.to').all()", "const all = n => { try { return $(n).all(); } catch (e) { return []; } };   // the news searches only run for tech\nconst devto = all('Search dev.to')"],
  ["const hits = ($('Search Hacker News').first().json.hits) || [];\n", ''],
  ["const lobsters = $('Search Lobsters').all()", "const hits = ((all('Search Hacker News')[0] || {}).json || {}).hits || [];\nconst lobsters = all('Search Lobsters')"],
  ['&& p.topic && !p.status && p.date <= today)', '&& p.topic && !p.status && p.date <= today && mine(p))'],
  ["const open = (($('Read Content Plan').first().json || {}).values || [])\n", "const planRows = (($('Read Content Plan').first().json || {}).values || [])\n"],
  ["status: String(r[5] || '').trim() }))\n  .filter(p => /^", "status: String(r[5] || '').trim() }));\nconst open = planRows\n  .filter(p => /^"],
  ['const plan = req ? null : (open[0] || null);', `// Two slots of one type on the same day (two tech videos) each take their own row: the 2nd slot starts at the 2nd row
// of today, so it never takes the row the 1st slot is still waiting to have approved. A slot whose row is done or missing takes a leftover row of an earlier day.
let plan = null;
if (!req) {
  const k = $('Content Type?').first().json.ordinal || 0;
  const todays = planRows.filter(p => p.date === today && p.topic && mine(p));
  plan = (open.includes(todays[k]) ? todays[k] : null) || open.filter(p => p.date < today)[Math.max(0, k - todays.length)] || null;
}`],
  ['// asked for in Telegram', '// your own topic (form or Telegram)'],
  ['\nlet pool;\nif (req) {', `
let pool;
if (cfg.type !== 'tech') {
  const same = (a, b) => a.toLowerCase().trim() === b.toLowerCase().trim();
  const known = t => cfg.topics.find(x => same(x.title, t)) || {};
  if (req) {
    const title = own.title || req.topic || req.url, k = known(req.topic || '');
    const slug = String(req.topic || req.url).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    pool = [{ wiki: own.wiki, wikiGuess: !k.wiki, ...k, key: 'req:' + today + ':' + slug, title: k.title || title, url: req.url || '', kind: 'story', src: 'request', angle: req.angle || k.angle || '' }];
  } else if (plan) {
    const k = known(plan.topic);
    pool = [{ ...k, key: 'plan:' + plan.date + ':' + plan.topic, title: plan.topic, url: '', kind: 'story', src: 'plan', angle: plan.angle || k.angle || '' }];
  } else {
    const planned = ((($('Read Content Plan').first().json || {}).values) || []).map(r => String((r && r[3]) || ''));
    pool = cfg.topics.filter(t => !seen.has('ev:' + t.title) && !planned.some(p => same(p, t.title)))
      .sort(() => Math.random() - 0.5).slice(0, 8).map(t => ({ ...t, key: 'ev:' + t.title, url: '', kind: 'story', src: 'list' }));
  }
} else if (req) {`],
  ["throw new Error('No candidates available')", "throw new Error(cfg.type === 'tech' ? 'No candidates available' : 'Every built-in ' + cfg.type + ' topic is used. Add topics to its Settings node or to the Plan tab.')"],
  ['${c.src ? \' - \' + c.src : \'\'}] ${c.title}`', '${c.src ? \' - \' + c.src : \'\'}] ${c.title}${c.kind === \'story\' && c.angle ? \' (\' + c.angle + \')\' : \'\'}`'],
  ["const system = 'You are the editor", "const sysStory = 'You are the editor of a YouTube Shorts channel that ' + cfg.about + '. Pick the ONE candidate that would make the most surprising, clear short for a viewer who is scrolling. Reply ONLY with JSON: {\"index\": <number>, \"reason\": \"<short>\"}';\nconst system = 'You are the editor"],
  ['system: req ? sysRequest : system,', "system: cfg.type !== 'tech' ? sysStory : req ? sysRequest : system,"],
  ['content: req\n', "content: req && cfg.type === 'tech'\n"],
]);

swap('Parse Pick & Fetch Article', [
  ["const prev = $('Build Candidates').first().json;", `const prev = $('Build Candidates').first().json;\nconst cfg = ${CFG};`],
  ["if (c.src === 'request') {", "if (c.src === 'request' && cfg.type === 'tech') {"],
  ['// topic asked for in Telegram: pillar', '// your own tech topic: pillar'],
  [/let article = '';\nif \(c\.url\) \{/, `let article = '';
// Origins, maps and business are grounded on Wikipedia (plain text). Topics without an article are looked up by title.
const wikiApi = async (qs) => {
  const r = await this.helpers.httpRequest({ url: 'https://en.wikipedia.org/w/api.php', qs: { format: 'json', formatversion: 2, redirects: 1, ...qs }, timeout: 15000, headers: { 'User-Agent': 'ShortsBot/1.0' } });
  return typeof r === 'string' ? JSON.parse(r) : r;
};
const readWiki = async (name) => {
  if (!name) return;
  const p = (((await wikiApi({ action: 'query', prop: 'extracts|pageprops', ppprop: 'disambiguation', explaintext: 1, titles: name })).query || {}).pages || [])[0] || {};
  if (p.pageprops && 'disambiguation' in p.pageprops) return;      // a list of meanings, not an article
  article = String(p.extract || '').split(/\\n==+ (?:See also|References|Notes|Further reading|External links)/)[0].replace(/\\n{2,}/g, '\\n').slice(0, 16000);
  if (article) c.url = 'https://en.wikipedia.org/wiki/' + encodeURIComponent(String(p.title || name).replace(/ /g, '_'));
};
if (!c.url && cfg.type !== 'tech') {
  try {
    await readWiki(c.wiki);
    if (!article && (!c.wiki || c.wikiGuess)) {
      const hits = ((await wikiApi({ action: 'query', list: 'search', srsearch: c.title, srlimit: 5 })).query || {}).search || [];
      const w = s => new Set((String(s).toLowerCase().match(/[a-z]{4,}/g) || []).map(x => x.replace(/s$/, '')));
      const want = w(c.title);
      // only accept an article whose whole title is about the topic: a wrong source is worse than none
      await readWiki((hits.find(h => { const k = [...w(h.title)]; return k.length && k.every(x => want.has(x)); }) || {}).title);
    }
  } catch (e) { article = ''; }
  // a built-in topic must have its source; without one the script would be written from memory
  if (c.wiki && !c.wikiGuess && !article) throw new Error('Could not load the Wikipedia article "' + c.wiki + '". Try again later.');
} else if (c.url) {`],
  [/const system = "(?:[^"\\]|\\.)*";/, `if (c.src === 'request' && c.url && !article) throw new Error('Could not read this link: ' + c.url + '. Try another page, or enter the topic without a link.');
if (cfg.mapData) article += '\\n\\nMAP DATA (computed from the shapes shown on screen; trust it over other size figures):\\n' + (c.facts ? c.facts + '\\n' : '') + cfg.mapData;
const system = cfg.scriptPrompt;                 // edit it in the "Settings: ..." node of the content type`],
  ["// ---- Channel voice (edit in Config → style) and retention rules ----\nconst st = $('Config').first().json.style || {};", '// ---- Voice and style (edit in the "Settings: ..." node) and retention rules ----\nconst st = cfg.style || {};'],
  [/const retention = `[\s\S]*?`;/, 'const retention = cfg.retention;'],
  ["'USE CASE TO BUILD THE VIDEO AROUND: '", 'cfg.angleLabel'],
  ['const category = /^DSA', "const category = cfg.type !== 'tech' ? cfg.category : /^DSA"],
]);

const ICON = "narration: x.narration.replace(/[*_`#]/g, '').trim()";
const SECONDS = [/const seconds = a => .*/, 'const seconds = a => words(a) / cfg.length.pace + a.length * cfg.length.perScene;   // measured on finished videos'];
swap('Parse Script', [
  SECONDS,
  [/\/\/ Keep the video under ~73s.*/, '// Keep the video near targetSeconds: drop the longest middle scene until it fits.'],
  ['seconds(scenes) > 73', 'seconds(scenes) > cfg.length.trimAbove'],
  ["const prev = $('Parse Pick & Fetch Article').first().json;", `const prev = $('Parse Pick & Fetch Article').first().json;\nconst cfg = ${CFG};`],
  [ICON, `icon: str(x.icon, 16), ${ICON}`],
  ["'Now you know what really happens behind the screen.'", 'cfg.fallbackOutro'],
  ['for short developer videos.', '${cfg.factAudience}.'],
  ['points, teaser, narration)', 'points, teaser, icon, narration)'],
  ["((($('Config').first().json.style || {}).banned) || [])", '((cfg.style || {}).banned || [])'],
  ['Keep the story order: use case, problem, solution, how it works. Do not move the solution earlier.', '${cfg.factOrder}'],
]);
swap('Apply Fact-check', [
  SECONDS,
  ['seconds(scenes) > 75', 'seconds(scenes) > cfg.length.maxSeconds'],
  ["const base = $('Parse Script').first().json;", `const base = $('Parse Script').first().json;\nconst cfg = ${CFG};`],
  [ICON, `icon: str(x.icon, 16), ${ICON}`],
  [/const CAT_TAGS = .*\n.*;/, 'const cat = Array.isArray(cfg.hashtags) ? cfg.hashtags : (cfg.hashtags[pick.category] || cfg.hashtags.news);'],
  [", 'LearnToCode'", ", ...(cfg.type === 'tech' ? ['LearnToCode'] : [])"],
  ["'New short developer explainers every day. Subscribe so you do not miss one.'", 'cfg.descriptionLine'],
]);

swap('Visuals Off?', [["$('Config').first().json", CFG]]);
swap('Build Visual Request', [
  ["const cfg = $('Config').first().json;", `const cfg = ${CFG};`],
  ['const system = `', "const techSystem = `"],
  ['of a 60-70 second YouTube Short', 'of a ${cfg.targetSeconds}-second YouTube Short'],
  ["\nconst user = 'SCENES:", `
// Tech uses the prompt above; the other types bring their own from their Settings node.
const system = cfg.type === 'tech' ? techSystem : cfg.visualPrompt + '\\n\\nPick at most ' + max + ' scenes. Return ONLY JSON: {"visuals": [{"scene": <scene index>, "why": "max 10 words", "visual": {"component": "<name>", "props": {...}, "beats": [...], "camera": "push"}}]}';
const user = 'SCENES:`],
]);
swap('Apply Visual Plan', [
  ["const cfg = $('Config').first().json;", `const cfg = ${CFG};`],
  ['const COMPONENTS = [', 'const COMPONENTS = cfg.components || ['],
  ["const isAnime = vis.component === 'anime.scene';   // the only visual allowed on the hook", "const isAnime = vis.component === 'anime.scene';\n  const hookOk = isAnime || vis.component === 'toon.scene';   // only characters may open the video"],
  ['(i === 0 && !isAnime)', '(i === 0 && !hookOk)'],
]);
swap('Build Story Request', [["$('Config').first().json", CFG]]);
swap('Story Off?', [["$('Config').first().json", CFG]]);
swap('Apply Story Plan', [["$('Config').first().json", CFG]]);
swap('Render Video (Remotion)', [
  ["    format: cfg.format || '9:16',", "    format: cfg.format || '9:16',\n    targetSeconds: cfg.targetSeconds,"],
  ["const cfg = $('Config').first().json;", `const cfg = ${CFG};`],
  ["script: $('Apply Story Plan').first().json.script,", "script: { ...$('Apply Story Plan').first().json.script, ...(cfg.voice ? { voice: cfg.voice } : {}), ...(cfg.rate ? { rate: cfg.rate } : {}) },"],
], 'jsonBody');
node('Upload to YouTube').parameters.categoryId = `={{ ${CFG}.youtubeCategoryId }}`;
const LABEL = `(${CFG}.label || 'Tech')`;
swap('Send for Approval', [
  ['title: fc.title,', `title: '[' + ${LABEL} + '] ' + fc.title,`],
  ['requested: !!cfg.request,', 'requested: !!(cfg.request && (cfg.request.topic || cfg.request.url)),'],
], 'jsonBody');
swap('Telegram: Notify', [["<b>New Short uploaded</b> (' +", `<b>New Short uploaded</b> · ' + esc(${LABEL}) + ' (' +`]], 'text');
swap('Mark Topic & Retry', [
  ['a Telegram request is made again', 'your own topic is made again'],
  ["decision: 'new topic', ", "decision: 'new topic', slot: $('Content Type?').first().json.slot, "],
]);
// publish time: the slot's hour (your own topics: Config -> publishHour)
swap('Publish Time', [['const h = cfg.publishHour;', "const h = $('Content Type?').first().json.publishHour;   // the time slot's hour (Config -> slots)"]]);
swap('Telegram: Notify', [["const ph = $('Config').first().json.publishHour;", "const ph = $('Content Type?').first().json.publishHour;"]], 'text');
node('Schedule (daily)').parameters.rule.interval = SLOTS.map((x) => ({field: 'days', daysInterval: 1, triggerAtHour: x.publish - MAKE_BEFORE}));
node('Schedule (daily)').notes = 'Starts one video at each of these hours. Keep them ' + MAKE_BEFORE + ' hours before the publish hours in Config -> slots.';
swap('Telegram: Plan Added', [["+ p.values.map(v => v[0].slice(5) + ' ' + v[1] + ' · ' + esc(v[2]) + ': ' + esc(v[3])).join('\\n')", "+ p.values.slice(0, 30).map(v => v[0].slice(5) + ' ' + v[1] + ' · ' + esc(v[2]) + ': ' + esc(v[3])).join('\\n') + (p.values.length > 30 ? '\\n… and ' + (p.values.length - 30) + ' more' : '')"]], 'jsonBody');
swap('Build Insights', [[/const PILLAR = \{ (.*) \};/, `const PILLAR = { dsa: 'DSA', system: 'System design', ai: 'AI', news: 'News', ${STORY.map((c) => `${c.category}: ${J(c.label)}`).join(', ')} };`]]);

// ---- plan refill: fills every free slot (Config -> slots) of the next days; tech slots take turns through techRotation
swap('Check Plan Length', [
  [/const left = rows\.filter[\s\S]*?\nconst ask = [^\n]*\n/, `// Every day has the slots in Config -> slots. A slot is free when no row of the day has its pillar (or at least its type).
// The refill runs when a slot in the next whenLeft days is free, and then fills every free slot of the next \`days\` days.
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TECH = (cfg.techRotation || []).length ? cfg.techRotation : ['DSA', 'System design', 'AI', 'News'];
const LABEL = { ${STORY.map((c) => `${c.slug}: ${J(c.label)}`).join(', ')} };
const typeOfPillar = p => ({ ${STORY.map((c) => `${J(c.label.toLowerCase())}: '${c.slug}'`).join(', ')} })[String(p).toLowerCase()] || 'tech';
const dayNo = d => Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5);
const dow = d => DAYS[new Date(d + 'T00:00:00Z').getUTCDay()];
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const SLOTS = cfg.slots || [{ type: 'tech' }];
const freeOn = date => {
  const types = SLOTS.map(s => Array.isArray(s.type) ? s.type[dayNo(date) % s.type.length] : s.type);
  const nTech = types.filter(t => t === 'tech').length;
  let t = 0;
  const free = types.map(type => type === 'tech' ? TECH[(dayNo(date) * nTech + t++) % TECH.length] : LABEL[type] || type);
  const rest = [];
  for (const p of rows.filter(r => r.date === date).map(r => r.pillar)) {
    const i = free.findIndex(x => x.toLowerCase() === p.toLowerCase());
    if (i >= 0) free.splice(i, 1); else rest.push(p);
  }
  for (const p of rest) { const i = free.findIndex(x => typeOfPillar(x) === typeOfPillar(p)); if (i >= 0) free.splice(i, 1); }
  return free;
};
const dates = Array.from({ length: Math.min(rf.days, 31) }, (_, i) => addDays(today, i));
if (!dates.slice(0, rf.whenLeft || 7).some(d => freeOn(d).length)) return [];
const left = dates.filter(d => !freeOn(d).length).length;      // days ahead that are fully planned
const slots = dates.flatMap(date => freeOn(date).map(pillar => ({ date, day: dow(date), pillar, news: /^news$/i.test(pillar) })));
const ask = slots.filter(s => !s.news).map((s, i) => ({ ...s, slot: i + 1 }));
`],
  ['max_tokens: 6000', 'max_tokens: 12000'],
  [/const system = `[\s\S]*?`;/, `const system = ${T(`You plan a YouTube Shorts channel that mixes software concepts with true stories. Each slot names a PILLAR; follow that pillar's rules.
For each slot write:
- topic: 2-8 words. For DSA, System design and AI: one well-established concept (no product news, no opinions), small enough for one minute. For every other pillar: include the exact name of the main subject as its English Wikipedia article is titled, because the script is written from that article.
- angle: one sentence (max 25 words). For DSA, System design and AI: a concrete situation the viewer recognises and the PROBLEM it causes, without giving away the solution. For every other pillar: the most surprising well-documented part.
Rules: only facts you are certain about; never repeat or closely overlap an already covered topic; vary the subjects from day to day.
Reply ONLY with JSON: {"items":[{"slot":1,"topic":"...","angle":"..."}]} with exactly one item per slot, in order.`)};`],
  ['- AI = how LLMs and machine learning work under the hood\n', `- AI = how LLMs and machine learning work under the hood\n${STORY.map((c) => `- ${c.label} = ${c.planner}`).join('\n')}\n`],
  [/examples \|\| '- DSA \| Hash maps[^\n]*'\}/, `[examples, ${STORY.map((c) => J(`- ${c.label} | ${c.planExample}`)).join(', ')}].filter(Boolean).join('\\n')}`],
]);

// ---- wiring
wf.connections['Build Insights'].main[0].find((l) => l.node === 'Search Hacker News').node = 'Content Type?';
wf.connections['Search Lobsters'].main = [];
link('Content Type?', 'Own Topic?');
link('Own Topic?', 'LLM: Sort Topic', 0);
link('Own Topic?', 'Set Content Type', 1);
link('LLM: Sort Topic', 'Set Content Type');
link('Set Content Type', 'Which Type?');
link('Which Type?', 'Search Hacker News', 0);
['Search Hacker News', 'Search dev.to', 'Search Lobsters'].forEach((n, i) => { node(n).position = [2880 + i * 240, 60]; node(n).alwaysOutputData = true; });   // an empty feed must not end the run
link('Search Lobsters', 'Settings: Tech');
STORY.forEach((c, i) => link('Which Type?', 'Settings: ' + TITLE[c.slug], i + 1));
for (const t of ['Tech', ...Object.values(TITLE)]) link('Settings: ' + t, PICK);
link(PICK, 'Build Candidates');

const note = (name, position, width, height, content) => add(name, 'n8n-nodes-base.stickyNote', 1, position, {content, width, height});
note('Note: start', [-80, -180], 520, 330, '## Start\n**Run manually** opens a form: type a topic, or leave it empty.\n\nTopic given: Claude picks the content type, unless you choose it.\nNo topic: the time slot decides the type (**Config → slots**: 2 tech + 2 stories a day).\n\nYou can also send `/short <topic>` to the Telegram bot (workflow must be Active).');
note('Note: types', [2860, -300], 960, 260, '## One settings node per content type\nColours, narrator, topics, style and prompts for each type. Everything after **Settings for This Short** is shared.\n\nTech searches the news first; the other types write from Wikipedia.');

// ---- new ids: importing this can never overwrite another workflow's nodes
const uid = (s) => { const h = crypto.createHash('sha256').update('all-in-one:' + s).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`; };
for (const n of wf.nodes) { n.id = uid(n.name); if (n.webhookId || n.type.endsWith('formTrigger')) n.webhookId = uid('wh:' + n.name); }

// ---- checks
const names = new Set(wf.nodes.map((n) => n.name));
if (names.size !== wf.nodes.length) throw new Error('duplicate node name');
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
for (const n of wf.nodes) if (n.parameters.jsCode) { try { new AsyncFunction(n.parameters.jsCode); } catch (e) { throw new Error(`${n.name}: ${e.message}`); } }
for (const [a, o] of Object.entries(wf.connections)) for (const l of (o.main || []).flat()) if (!names.has(a) || !names.has(l.node)) throw new Error(`broken link ${a} -> ${l.node}`);
if (/cfg\.week\b/.test(J(wf))) throw new Error('something still reads Config -> week');
for (const m of J(wf).matchAll(/\$\('([^']+)'\)/g)) if (!names.has(m[1])) throw new Error('code refers to missing node ' + m[1]);
// a setting that moved out of Config must not be read from there any more
for (const n of wf.nodes) {
  const text = J(n.parameters);
  if (n.name !== PICK && /\$\('Config'\)/.test(text) && /cfg\.(style|visualMax|animeScenes|theme|voice|rate|hashtags)\b/.test(text)) throw new Error(`${n.name} still reads type settings from Config`);
}

fs.writeFileSync(path.join(ROOT, 'workflows/all-in-one.json'), JSON.stringify(wf, null, 2));
console.log(`workflows/all-in-one.json  ${wf.nodes.length} nodes`);
