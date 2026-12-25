// Builds one n8n workflow that makes every content type for ONE YouTube channel: workflows/all-in-one.json
//   node --experimental-strip-types scripts/build-all-in-one.mjs
// Base = workflows/shorts-factory.json (tech; only read) + channels/{origins,maps,business}.json.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {catalogText, COMPONENT_NAMES} from '../renderer/src/visual/spec.ts';
import {ROOT, read, J, scriptPrompt, retention, visualSystem, mapFacts, mapTable, BANNED} from './build-channels.mjs';
import {addGrowth} from './growth-nodes.mjs';

const STORY = ['origins', 'maps', 'business'].map((s) => read(`channels/${s}.json`));
const SHOWS = read('channels/shows.json');   // recurring formats of the tech videos (see the Shows section below)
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
const TARGET_SECONDS = 50; // shorter Shorts keep more viewers to the end (Phase 1); each show gets its own length in Phase 2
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
// 2 tech videos a day (13:00 IST for India's lunch break, 21:00 IST = US morning). Story types can come back as slots later.
const SLOTS = [
  {publish: 13, type: 'tech'},
  {publish: 21, type: 'tech'},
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
      {fieldLabel: 'Show', fieldType: 'dropdown', fieldOptions: {values: ['Auto', ...SHOWS.shows.map((x) => x.name)].map((option) => ({option}))}},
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
    const show = (${J(Object.fromEntries(SHOWS.shows.map((x) => [x.name, x.id])))})[j['Show']] || '';   // a show is always tech
    const type = show ? 'tech' : { 'Tech': 'tech', ${STORY.map((c) => `${J(TITLE[c.slug])}: '${c.slug}'`).join(', ')} }[j['Content type']] || '';
    return topic || url || type ? { topic, url, type, show, angle: String(j['Angle'] || '').trim() } : null;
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
  voice: '', rate: '',               // one fixed narrator, e.g. 'en-US-AndrewNeural'. Empty = take turns with "voices"
  voices: ['en-US-AndrewNeural', 'en-US-BrianNeural', 'en-US-AvaNeural', 'en-US-EmmaNeural'],   // narrators in turn, never the same twice in a row (similar speed, so video length stays right)
  visualMax: ${num('visualMax')},                      // at most this many animated scenes per video, anime scenes included (0-6)
  animeScenes: 0,                    // how many of them may be 3D anime scenes. 0 = no anime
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

// Narrator: a fixed "voice" wins; otherwise the next one in "voices" (remembered between runs; a retry keeps the same one).
// Tech videos: "Apply Show" then gives each show its own narrator from the same list (show -> voiceSlot).
out.voiceFixed = !!out.voice;
if (!out.voice && Array.isArray(out.voices) && out.voices.length) {
  const mem = $getWorkflowStaticData('global');
  const retry = (cfg.excludeKeys || []).length > 0;   // "Run Again (new topic)" passes the topics to skip
  const at = out.voices.indexOf(mem.lastVoice);
  out.voice = retry && at >= 0 ? mem.lastVoice : out.voices[(at + 1) % out.voices.length];
  mem.lastVoice = out.voice;
}

// Video length. Measured on finished videos: 3.2 spoken words per second plus about 1 second per scene (at a voice rate of +5%).
const t = Math.round(Math.max(30, Math.min(160, Number(out.targetSeconds) || ${TARGET_SECONDS})));
const pace = 3.2 * (1 + (parseInt(out.rate || '+5%', 10) || 0) / 100) / 1.05;
const mid = Math.max(6, Math.round(t / 9));                                   // about one scene every 9 seconds
const w = (t - mid * 1.05) * pace, r5 = x => Math.round(x / 5) * 5;
out.targetSeconds = t;
out.length = { pace, perScene: 1.05, trimAbove: t + 8, maxSeconds: t + 15 };  // trim the script above the first, refuse longer fact-check edits above the second
const fill = { '[SECONDS]': t, '[SCENES]': (mid - 1) + ' to ' + (mid + 1), '[SCENES AFTER HOOK]': (mid - 2) + ' to ' + mid, '[WORDS]': r5(w * 0.95) + '-' + r5(w * 1.05) };
out.scriptTemplate = out.scriptPrompt;                                        // unfilled copy: "Apply Show" fills it again with the show's own length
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
  [ICON, `icon: str(x.icon, 16), node: str(x.node, 22), sub: str(x.sub, 40), ui: x.ui && typeof x.ui === 'object' && !Array.isArray(x.ui) && JSON.stringify(x.ui).length < 1500 ? x.ui : undefined, ${ICON}`],
  ["'Now you know what really happens behind the screen.'", 'cfg.fallbackOutro'],
  ['for short developer videos.', '${cfg.factAudience}.'],
  ['points, teaser, narration)', 'points, teaser, icon, node, sub, ui, narration)'],
  ['- Code must be valid and do what the narration says.', '- Names and numbers inside a "ui" card (chat, notification, screen, dashboard, api) follow the same rules: real or clearly an example, never a made-up statistic. A ui card you cannot fix: remove the "ui" field.\n- Code must be valid and do what the narration says.'],
  ["((($('Config').first().json.style || {}).banned) || [])", '((cfg.style || {}).banned || [])'],
  ['Keep the story order: use case, problem, solution, how it works. Do not move the solution earlier.', '${cfg.factOrder}'],
]);
swap('Apply Fact-check', [
  SECONDS,
  ['seconds(scenes) > 75', 'seconds(scenes) > cfg.length.maxSeconds'],
  ["const base = $('Parse Script').first().json;", `const base = $('Parse Script').first().json;\nconst cfg = ${CFG};`],
  [ICON, `icon: str(x.icon, 16), node: str(x.node, 22), sub: str(x.sub, 40), ui: x.ui && typeof x.ui === 'object' && !Array.isArray(x.ui) && JSON.stringify(x.ui).length < 1500 ? x.ui : undefined, ${ICON}`],
  [/const CAT_TAGS = .*\n.*;/, 'const cat = Array.isArray(cfg.hashtags) ? cfg.hashtags : (cfg.hashtags[pick.category] || cfg.hashtags.news);'],
  [", 'LearnToCode'", ", ...(cfg.type === 'tech' ? ['LearnToCode'] : [])"],
  ["'New short developer explainers every day. Subscribe so you do not miss one.'", 'cfg.descriptionLine'],
]);

swap('Parse Script', [['const script = { scenes, channel: prev.channelName, category: prev.category };',
  "const script = { scenes, channel: prev.channelName, category: prev.category, screenTitle: String(s.screenTitle || '').replace(/<[^>]*>/g, '').replace(/[*_`#<>\"]/g, '').trim().split(/\\s+/).slice(0, 7).join(' ').slice(0, 42) || undefined };"]]);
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
note('Note: start', [-80, -180], 520, 330, '## Start\n**Run manually** opens a form: type a topic, or leave it empty.\n\nTopic given: Claude picks the content type, unless you choose it.\nNo topic: the time slot decides the type (**Config → slots**: 2 tech videos a day). For tech, the **Creative Director** then picks the show.\n\nYou can also send `/short <topic>` to the Telegram bot (workflow must be Active).');
note('Note: types', [2860, -300], 960, 260, '## One settings node per content type\nColours, narrator, topics, style and prompts for each type. Everything after **Settings for This Short** is shared.\n\nTech searches the news first; the other types write from Wikipedia.');

// ==== Shows (channels/shows.json, read at the top): a Creative Director picks one recurring format per tech video, and a critic tightens the script.
//   Parse Pick & Fetch Article -> Build Director Request -> LLM: Creative Director -> Apply Show -> LLM: Write Script
//   Parse Script -> Build Critic Request -> LLM: Script Critic -> Apply Critic -> LLM: Fact-check
// "Apply Show" carries the topic + article on, plus "cfg" = Settings for This Short with the show's own settings on top
// (length, style, look, narrator, music). Every node after it reads cfg from there.
{
  const ids = new Set();
  const themes = Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'renderer/src/themes.json'), 'utf8')));
  for (const s of SHOWS.shows) {
    const bad = (m) => { throw new Error(`channels/shows.json, show ${s.id}: ${m}`); };
    if (!/^[a-z0-9-]+$/.test(s.id || '') || ids.has(s.id)) bad('id must be unique, lowercase, with dashes');
    ids.add(s.id);
    if (!s.name || !s.fits) bad('needs name and fits');
    if (!(s.seconds >= 20 && s.seconds <= 160)) bad('seconds must be 20-160');
    if (!(s.scenes >= 4 && s.scenes <= 14)) bad('scenes must be 4-14');
    if (!['slides', 'story'].includes(s.style)) bad("style must be 'slides' or 'story'");
    if (s.style === 'slides' && s.theme && !themes.includes(s.theme)) bad('unknown theme ' + s.theme);
    if (s.look && !['classic', 'code', 'blueprint', 'iso', 'newsroom', 'flowmap'].includes(s.look)) bad('unknown look ' + s.look + ' (renderer/src/looks)');
    if (s.looks !== undefined && (!Array.isArray(s.looks) || !s.looks.length || s.looks.some(l => !['classic', 'code', 'blueprint', 'iso', 'newsroom', 'flowmap'].includes(l)) || !s.looks.includes(s.look))) bad('looks must list known looks and include look');
    if (s.presenter !== undefined && !['', 'bit', 'auto'].includes(s.presenter)) bad('presenter must be "auto", "bit" or "" (renderer/src/presenter)');
    if (s.style === 'story' && s.palette && !['day', 'night', 'sunset', 'sea', 'forest'].includes(s.palette)) bad('unknown palette ' + s.palette);
    if (!String(s.arc).startsWith('STORY ARC (')) bad('arc must start with "STORY ARC ("');
    if (!String(s.hooks).startsWith('HOOKS: ')) bad('hooks must start with "HOOKS: "');
  }
}
// the tech prompt must still have the two parts a show replaces
{
  const sp = node('Settings: Tech').parameters.jsCode;
  for (const [a, b] of [['STORY ARC (', '\n\nSCENE TYPES.'], ['HOOKS: ', '\n\nReturn ONLY valid JSON']]) {
    if (count(sp, a) !== 1 || !sp.includes(b)) throw new Error('Settings: Tech prompt: cannot find the part between ' + J(a) + ' and ' + J(b));
  }
}
swap('Settings: Tech', [["  type: 'tech',\n", `  type: 'tech',
  // ---- SHOWS: recurring formats. The Creative Director picks one per video (never one of the last avoidLast).
  // Edit them in channels/shows.json and rebuild, or here. critic: false switches the script critic off.
  avoidLast: ${SHOWS.avoidLast ?? 2},
  critic: true,
  screenTitle: true,   // a short title at the top of the screen for the whole video (written by the script writer)
  // On-screen host for slides videos: 'auto' = the script critic reads each finished script and decides if Bit (the pixel-art
  // robot) helps it; 'bit' = always; '' = never. A show can set its own ("presenter" in channels/shows.json).
  presenter: 'auto',
  shows: ${JSON.stringify(SHOWS.shows, null, 2).replace(/\n/g, '\n  ')},
`]]);
// the video now loops back into the hook by itself: no like button any more
for (const n of wf.nodes.filter((x) => x.name.startsWith('Settings: '))) {
  let c = n.parameters.jsCode;
  c = c.split('Never ask for a like, follow or subscribe: the video shows a like button by itself').join('Never ask for a like, follow or subscribe');
  c = c.split('{"type":"outro","heading":"Follow for more","teaser":"optional related topic for a next video, max 8 words",').join('{"type":"outro","heading":"the closing line shown on screen, max 7 words: a punchline that answers the hook",');
  c = c.split('(never a request to like, follow or subscribe: the video shows a like button by itself)').join('(never a request to like, follow or subscribe)');
  c = c.split('RETENTION RULES (viewers swipe away the moment a Short gets predictable):\n').join('RETENTION RULES (viewers swipe away the moment a Short gets predictable):\n- First words: the hook\'s first sentence is at most 8 words, and its heading makes sense on the first frame with the sound off.\n- Change the picture: never two scenes of the same type in a row.\n- Pace: something new lands on screen about every 2 seconds (every 5-6 spoken words): a list item, a number, a step or a card element. Name each on-screen item in the narration as it appears.\n');
  // V4: a short on-screen title that stays at the top for the whole video (slides videos)
  c = c.split('"summary":"1-2 plain sentences: what the viewer learns",').join('"summary":"1-2 plain sentences: what the viewer learns","screenTitle":"max 6 words, shown at the top of the screen for the whole video so a viewer who joins late knows what this is (e.g. How UPI moves your money). Not a copy of the hook.",');
  n.parameters.jsCode = c;
}

// ---- make room: 3 nodes after "Parse Pick & Fetch Article", 3 after "Parse Script"
const px = (n) => node(n).position[0];
const roomAfter = (name) => { const x0 = px(name); for (const n of wf.nodes) if (n.position[0] > x0 && !['n8n-nodes-base.stickyNote'].includes(n.type)) n.position[0] += 720; return x0; };
const llmNode = (name, position, body) => {
  const x = structuredClone(node('LLM: Pick Topic'));
  Object.assign(x, {name, position, onError: 'continueRegularOutput'});
  x.parameters.jsonBody = `={{ JSON.stringify($json.${body}) }}`;
  wf.nodes.push(x);
};
const NO_THINKING = "const noThinking = (m) => /haiku/.test(m) ? { thinking: { type: 'disabled' } } : /sonnet-5-5/.test(m) ? { thinking: { type: 'between_tools' } } : { output_config: { effort: 'low' } };";
const READ_JSON = "const readJson = (r) => { const t = ((r && r.content) || []).filter(b => b.type === 'text').map(b => b.text).join(' ').replace(/```(?:json)?/gi, ''); try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) { return null; } };";

const dx = roomAfter('Parse Pick & Fetch Article'), dy = node('Parse Pick & Fetch Article').position[1];
code('Build Director Request', [dx + 240, dy], `// Creative Director, step 1: which show fits this topic? Only tech videos have shows (Settings: Tech -> shows).
const prev = $('Parse Pick & Fetch Article').first().json;
const cfg = $('${PICK}').first().json;
const shows = cfg.type === 'tech' && Array.isArray(cfg.shows) ? cfg.shows : [];
${NO_THINKING}
const avoid = Number(cfg.avoidLast) || 0;
const recent = avoid ? ($getWorkflowStaticData('global').recentShows || []).slice(-avoid) : [];   // the last shows used
const asked = shows.filter(s => cfg.request && s.id === cfg.request.show);   // chosen in the form: that show, whatever was used before
let eligible = asked.length ? asked : shows.filter(s => !recent.includes(s.id));
if (!eligible.length) eligible = shows;
const model = cfg.pickModel || 'claude-haiku-5-5';
const menu = eligible.map(s => '- ' + s.id + ' (' + s.name + '): ' + s.fits + (s.needsSource ? ' Needs a real source (an article with the facts).' : '')).join('\\n');
const system = 'You are the creative director of a faceless YouTube Shorts channel for software developers. Every video is an episode of one SHOW (a recurring format). ' +
  'Pick the ONE show in which this topic makes the most gripping, clear Short. A show only fits when the topic genuinely works in its format; never force a topic into a show. ' +
  'Then give the angle: the specific situation, question or story this episode is built on. ' +
  'Reply ONLY with JSON: {"show": "<id>", "angle": "<one sentence, max 25 words>", "why": "<max 12 words>"}';
const user = 'TOPIC: ' + prev.topic.title + '\\n' + (prev.topic.angle ? 'PLANNED ANGLE: ' + prev.topic.angle + '\\n' : '') +
  'SOURCE (beginning): ' + (String(prev.article || '').slice(0, 1500) || '(none)') + '\\n\\nSHOWS:\\n' + menu;
return [{ json: { eligible: eligible.map(s => s.id), directorRequest: shows.length
  ? { model, max_tokens: 1000, ...noThinking(model), system, messages: [{ role: 'user', content: user }] }
  : { model, max_tokens: 1, messages: [] } } }];   // not tech: an empty request fails fast and "Apply Show" passes everything on`);
llmNode('LLM: Creative Director', [dx + 480, dy], 'directorRequest');
code('Apply Show', [dx + 720, dy], `// Creative Director, step 2: apply the chosen show: its story arc and hooks go into the script prompt, and its length, look,
// narrator and music go into "cfg", which every later node reads (so one show never looks or sounds like another).
const prev = $('Parse Pick & Fetch Article').first().json;
const base = $('${PICK}').first().json;
const shows = base.type === 'tech' && Array.isArray(base.shows) ? base.shows : [];
if (!shows.length) return [{ json: { ...prev, cfg: base } }];
${READ_JSON}
const o = readJson($input.first().json) || {};
const mem = $getWorkflowStaticData('global');
const used = mem.recentShows || [];
const eligible = shows.filter(s => $('Build Director Request').first().json.eligible.includes(s.id));
const lru = list => [...list].sort((a, b) => used.lastIndexOf(a.id) - used.lastIndexOf(b.id))[0];   // least recently used
let show = eligible.find(s => s.id === String(o.show || '').trim()) || lru(eligible);
let angle = String(o.angle || '').replace(/[<>]/g, '').trim().slice(0, 220);

// Shows built on facts (disasters, numbers) need a source. No article yet: look the topic up on Wikipedia.
let article = prev.article || '', url = prev.topic.url || '';
if (show.needsSource && !article) {
  try {
    const api = async qs => { const r = await this.helpers.httpRequest({ url: 'https://en.wikipedia.org/w/api.php', qs: { format: 'json', formatversion: 2, redirects: 1, ...qs }, timeout: 15000, headers: { 'User-Agent': 'ShortsBot/1.0' } }); return typeof r === 'string' ? JSON.parse(r) : r; };
    const q = String(prev.topic.title).replace(/^(DSA|System design|AI)\\s*:\\s*/i, '');
    const hit = ((((await api({ action: 'query', list: 'search', srsearch: q, srlimit: 1 })).query || {}).search) || [])[0];
    if (hit) {
      const p = ((((await api({ action: 'query', prop: 'extracts', explaintext: 1, titles: hit.title })).query || {}).pages) || [])[0] || {};
      article = String(p.extract || '').split(/\\n==+ (?:See also|References|Notes|Further reading|External links)/)[0].replace(/\\n{2,}/g, '\\n').slice(0, 16000);
      if (article) url = 'https://en.wikipedia.org/wiki/' + encodeURIComponent(String(p.title || hit.title).replace(/ /g, '_'));
    }
  } catch (e) { article = ''; }
  if (article.length < 800) { article = prev.article || ''; url = prev.topic.url || ''; show = lru(eligible.filter(s => !s.needsSource)) || lru(shows.filter(s => !s.needsSource)); angle = ''; }
}
mem.recentShows = [...used, show.id].slice(-12);

// the show's own length (same measured model as "Settings for This Short")
const t = Math.round(Number(show.seconds) || base.targetSeconds);
const n = Math.round(Number(show.scenes) || 6);
const pace = 3.2 * (1 + (parseInt(base.rate || '+5%', 10) || 0) / 100) / 1.05;
const words = (t - n * 1.05) * pace, r5 = x => Math.round(x / 5) * 5;
const fill = s => String(s).split('[SECONDS]').join(String(t)).split('[SCENES AFTER HOOK]').join(String(n - 1)).split('[SCENES]').join(String(n))
  .split('[WORDS]').join(r5(words * 0.95) + '-' + r5(words * 1.05));
const cut = (s, from, to, put) => { const a = s.indexOf(from), b = s.indexOf(to, a); if (a < 0 || b < 0) throw new Error('Script prompt: cannot find ' + from + ' (Settings: Tech)'); return s.slice(0, a) + put + s.slice(b); };
let prompt = cut(base.scriptTemplate || base.scriptPrompt, 'STORY ARC (', '\\n\\nSCENE TYPES.', show.arc);
prompt = cut(prompt, 'HOOKS: ', '\\n\\nReturn ONLY valid JSON', show.hooks);
prompt = 'THIS VIDEO IS AN EPISODE OF THE SHOW "' + show.name + '". Follow its STORY ARC exactly: the same scenes, in the same order.\\n' + fill(prompt);

const sys = String(prev.request.system || '');
const system = sys.startsWith(base.scriptPrompt) ? prompt + sys.slice(base.scriptPrompt.length) : prompt + sys;   // + voice, style and retention rules
let user = String(prev.request.messages[0].content);
if (article && !prev.article) user = user.replace('SOURCE (may be empty):\\n(none)', 'SOURCE (may be empty):\\n' + article);
if (angle) user = 'SHOW ANGLE (build the episode on this): ' + angle + '\\n' + user;

const voices = Array.isArray(base.voices) ? base.voices : [];
const cfg = { ...base,
  show: { id: show.id, name: show.name, hashtag: show.hashtag || '', arc: fill(show.arc), why: String(o.why || '').slice(0, 100) },
  label: 'Tech · ' + show.name,
  targetSeconds: t,
  length: { pace, perScene: 1.05, trimAbove: t + 8, maxSeconds: t + 15 },
  videoStyle: show.style || base.videoStyle,
  visualMax: show.visualMax ?? base.visualMax,
  theme: show.style === 'slides' && show.theme ? show.theme : base.theme,
  palette: show.style === 'story' ? (show.palette || '') : '',
  mood: show.mood || '',
  look: show.style === 'slides' ? (show.look || 'classic') : '',
  presenter: show.style === 'slides' ? (show.presenter ?? base.presenter ?? '') : '',
  voice: base.voiceFixed || !voices.length ? base.voice : voices[(Number(show.voiceSlot) || 0) % voices.length],
  scriptPrompt: prompt
};
return [{ json: { ...prev, article, hasSource: !!article, topic: { ...prev.topic, url }, request: { ...prev.request, system, messages: [{ role: 'user', content: user }] }, cfg } }];`);
wf.connections['Parse Pick & Fetch Article'].main = [[]];
link('Parse Pick & Fetch Article', 'Build Director Request');
link('Build Director Request', 'LLM: Creative Director');
link('LLM: Creative Director', 'Apply Show');
link('Apply Show', 'LLM: Write Script');

const cx = roomAfter('Parse Script'), cy = node('Parse Script').position[1];
code('Build Critic Request', [cx + 240, cy], `// Script critic, step 1: a retention editor scores the draft and suggests the smallest fixes (before the fact-check).
const P = $('Parse Script').first().json;
const cfg = $('Apply Show').first().json.cfg;
${NO_THINKING}
const model = cfg.criticModel || cfg.factModel || 'claude-sonnet-5-5';
const scenes = (P.script && P.script.scenes) || [];
const system = 'You are the retention editor of a faceless YouTube Shorts channel for software developers. A draft script is below; scene 0 is the hook, the last scene is the ending.' +
  (cfg.show ? '\\nThis video is an episode of the show "' + cfg.show.name + '". The show\\'s structure:\\n' + cfg.show.arc : '') + '\\n\\n' +
  'Score the draft from 1 to 10: how many viewers would watch to the end and share it. Check:\\n' +
  '1. First words: the hook\\'s first sentence is at most 8 words and makes the viewer need the next one.\\n' +
  '2. Every scene adds something new. A scene that repeats or pads should be cut.\\n' +
  '3. Concrete: one running example with real names or numbers, not abstractions.\\n' +
  '4. One surprise or aha the viewer would repeat to a friend.\\n' +
  '5. A turn line ("Here\\'s the trick", "But here\\'s the catch") right before the key moment.\\n' +
  '6. The final sentence answers or echoes the hook, so the replay feels seamless. No request for likes or subscribes.\\n' +
  '7. Spoken English: short sentences, contractions, no unexplained jargon.\\n' +
  (cfg.show ? '8. The show\\'s structure is followed.\\n' : '') +
  '\\nMake the SMALLEST edits that fix real problems: rewrite a scene\\'s narration (and heading if needed), or cut a scene. ' +
  'Never add facts, numbers or names that are not already in the draft. Keep the key word of every on-screen item in its narration (visuals appear when their words are spoken). ' +
  'Keep each narration as long as it was or shorter. Never cut scene 0 or the last scene.\\n' +
  (cfg.presenter === 'auto' ? '\\nALSO decide if this video gets Bit, the channel\\'s friendly pixel-art robot host: it stands beside the captions, talks along, waves, points at each new card and gives a thumbs up. ' +
    'YES when the video walks through a process, a system or a concept step by step and a guide helps the viewer follow, or when a dense topic needs a friendly face. ' +
    'NO when the screen is already busy (dense code, many numbers at once), for serious or tragic events (outages that hurt people, layoffs, breaches with victims), for news, or when the tone is tense or eerie. Judge the content, not the topic name.\\n' : '') +
  'Return ONLY JSON: {"score": <1-10>, "problems": ["max 12 words each"], "edits": [{"scene": <index>, "narration": "...", "heading": "optional"}], "cut": [<index>]' +
  (cfg.presenter === 'auto' ? ', "presenter": true|false, "presenterWhy": "max 10 words"' : '') + '}. With a score of 8 or more, return empty edits and cut.';
const user = (cfg.look ? 'LOOK: ' + cfg.look + (cfg.show ? ', SHOW: ' + cfg.show.name : '') + '\\n' : '') + 'DRAFT:\\n' + scenes.map((s, i) => JSON.stringify({ scene: i, type: s.type, heading: s.heading, text: s.text, narration: s.narration })).join('\\n');
return [{ json: { criticRequest: cfg.critic === false || !scenes.length
  ? { model, max_tokens: 1, messages: [] }    // off: fails fast, "Apply Critic" keeps the draft
  : { model, max_tokens: 6000, ...noThinking(model), system, messages: [{ role: 'user', content: user }] } } }];`);
llmNode('LLM: Script Critic', [cx + 480, cy], 'criticRequest');
code('Apply Critic', [cx + 720, cy], `// Script critic, step 2: apply its edits (narration and headings only, plus cuts), then hand the script to the fact-check.
const P = $('Parse Script').first().json;
${READ_JSON}
const o = readJson($input.first().json);
const scenes = ((P.script && P.script.scenes) || []).map(s => ({ ...s }));
let hooks = (P.hooks || []).map(h => ({ ...h }));
const critic = { score: o && Number(o.score) || null, problems: (o && Array.isArray(o.problems) ? o.problems : []).map(x => String(x).slice(0, 90)).slice(0, 6), edits: 0, cut: 0 };
// Presenter (Bit), decided from the content. 'auto': the critic's call; no answer: a simple rule (walkthrough looks, enough scenes, no code).
const cfgP = $('Apply Show').first().json.cfg;
const ruleP = ['flowmap', 'iso', 'blueprint'].includes(cfgP.look) && scenes.length >= 6 && !scenes.some(s => s.type === 'code' || s.type === 'terminal');
const presenter = !cfgP.look ? { on: false, why: '' }
  : cfgP.presenter === 'bit' ? { on: true, why: 'always on (settings)' }
  : cfgP.presenter !== 'auto' ? { on: false, why: 'off (settings)' }
  : o && typeof o.presenter === 'boolean' ? { on: o.presenter, why: String(o.presenterWhy || '').replace(/[<>]/g, '').slice(0, 80) || (o.presenter ? 'helps this one' : 'not needed') }
  : { on: ruleP, why: 'rule: ' + (ruleP ? 'step-by-step look' : 'not a walkthrough') };
if (o && Number(o.score) < 8) {
  for (const e of Array.isArray(o.edits) ? o.edits : []) {
    const s = scenes[e && e.scene];
    if (!s || typeof e.narration !== 'string' || e.narration.trim().split(/\\s+/).length < 3) continue;
    s.narration = e.narration.replace(/[*_\`#]/g, '').trim();
    if (typeof e.heading === 'string' && e.heading.trim()) s.heading = e.heading.trim().slice(0, 90);
    if (e.scene === 0 && hooks[0]) hooks[0] = { ...hooks[0], narration: s.narration, heading: s.heading };
    critic.edits++;
  }
  const drop = new Set((Array.isArray(o.cut) ? o.cut : []).filter(i => Number.isInteger(i) && i > 0 && i < scenes.length - 1));
  if (drop.size && scenes.length - drop.size >= 4) { for (const i of [...drop].sort((a, b) => b - a)) scenes.splice(i, 1); critic.cut = drop.size; }
}
const content = String(P.factRequest.messages[0].content);
const head = content.slice(0, content.indexOf('\\n\\nHOOK OPTIONS:\\n'));
const factUser = head + '\\n\\nHOOK OPTIONS:\\n' + JSON.stringify(hooks) + '\\n\\nSCRIPT:\\n' + JSON.stringify(scenes.slice(1));
return [{ json: { ...P, hooks, script: { ...P.script, scenes }, critic, presenter, factRequest: { ...P.factRequest, messages: [{ role: 'user', content: factUser }] } } }];`);
wf.connections['Parse Script'].main = [[]];
link('Parse Script', 'Build Critic Request');
link('Build Critic Request', 'LLM: Script Critic');
link('LLM: Script Critic', 'Apply Critic');
link('Apply Critic', 'LLM: Fact-check');

// ---- everything after "Apply Show" reads the show's settings and its (maybe new) source
{
  const after = new Set(), todo = ['LLM: Write Script'];
  while (todo.length) { const n = todo.pop(); if (after.has(n)) continue; after.add(n); for (const l of ((wf.connections[n] || {}).main || []).flat()) todo.push(l.node); }
  for (const n of wf.nodes) {
    if (!after.has(n.name) || ['Build Critic Request', 'Apply Critic'].includes(n.name)) continue;
    const t = J(n.parameters).split(`$('${PICK}').first().json`).join("$('Apply Show').first().json.cfg")
      .split("$('Parse Pick & Fetch Article').first().json").join("$('Apply Show').first().json")
      .split("$('Parse Script').first().json").join("$('Apply Critic').first().json");
    n.parameters = JSON.parse(t);
  }
  for (const n of wf.nodes) if (after.has(n.name) && new RegExp(`\\$\\('(${PICK}|Parse Pick & Fetch Article)'\\)`).test(J(n.parameters))) throw new Error(n.name + ' still reads ' + PICK + ' or Parse Pick directly');
}
// story world light from the show; music mood; the show's hashtag
swap('Send for Approval', [["question: fc.question || '',", "question: fc.question || '', show: (() => { const x = $('Apply Show').first().json.cfg.show; return x ? x.name + (x.why ? ' (' + x.why + ')' : '') : ''; })(), critic: $('Apply Critic').first().json.critic || null, presenter: $('Apply Critic').first().json.presenter || null,"]], 'jsonBody');
swap('Build Story Request', [["const user = 'TITLE: '", "const user = (cfg.palette ? 'PALETTE: use \"' + cfg.palette + '\" (chosen by the show).\\n' : '') + 'TITLE: '"]]);
swap('Apply Story Plan', [["    if (plan && !Array.isArray(plan.scenes)) { plan = null; error = 'the story plan had no scenes'; }", "    if (plan && !Array.isArray(plan.scenes)) { plan = null; error = 'the story plan had no scenes'; }\n    if (plan && cfg.palette) plan.palette = cfg.palette;   // the show's look wins"]]);
swap('Render Video (Remotion)', [['...(cfg.rate ? { rate: cfg.rate } : {}) },', '...(cfg.rate ? { rate: cfg.rate } : {}), ...(cfg.mood ? { mood: cfg.mood } : {}), ...(cfg.look ? { look: cfg.look } : {}), ...(cfg.screenTitle === false ? { screenTitle: \'\' } : {}), ...((() => { try { return $(\'Apply Critic\').first().json.presenter.on; } catch (e) { return cfg.presenter === \'bit\'; } })() ? { presenter: \'bit\' } : {}) },']], 'jsonBody');
swap('Apply Fact-check', [["(base.hashtags || []).slice(0, 1), cat[0], ", "(base.hashtags || []).slice(0, 1), cat[0], ...(cfg.show && cfg.show.hashtag ? [cfg.show.hashtag] : []), "]]);
note('Note: shows', [dx + 200, dy - 330], 760, 280, '## Shows\n**Creative Director** (Haiku) picks the show for this topic: Guess the Output, What Really Happens, Explained in 40 Seconds, Interview Trap, X vs Y, Tech Disasters, By the Numbers, Myth Busted. Never one of the last `avoidLast`.\n\n**Apply Show** puts the show\'s structure into the script prompt and its length, look, narrator and music into the settings every later node reads. Edit shows in `channels/shows.json`.');
note('Note: critic', [cx + 200, cy - 330], 760, 240, '## Script critic\nA retention editor (Sonnet) scores the draft 1-10. Below 8 it rewrites lines or cuts filler scenes (never adds facts). The fact-check then checks the result. Off: `critic: false` in **Settings: Tech**.');

// ---- Phase 5: viewer data per show steers the Creative Director ---------------------------------------------
// History sheet gets 4 more columns (O-R: show, look, voice, critic score). Build Insights scores every show against the
// channel (channels/shows.json -> learning), writes a Shows table into the Stats tab, and the director sees the scores:
// strong shows win ties, weak ones rest for a while and then get one more try, new ones get a fair chance.
{
  const L = SHOWS.learning || {};
  for (const k of ['minVideos', 'minChannelVideos', 'restBelow', 'restDays', 'strongAbove']) if (!(Number(L[k]) > 0)) throw new Error('channels/shows.json: learning.' + k + ' must be a positive number');
  if (!['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].includes(L.reportDay)) throw new Error('channels/shows.json: learning.reportDay must be Sun..Sat');
  const LEARN = J({minVideos: L.minVideos, minChannelVideos: L.minChannelVideos, restBelow: L.restBelow, restDays: L.restDays, strongAbove: L.strongAbove});
  const NAMES = J(Object.fromEntries(SHOWS.shows.map((x) => [x.id, x.name])));

  swap('Log to Sheet', [["fc.question || '', r.theme || ''\n  ]] };", `fc.question || '', r.theme || '',
    ...((sc) => [(sc.show && sc.show.id) || '', sc.look || '', sc.voice || ''])(pick.cfg || {}),
    (() => { try { const c = $('Apply Critic').first().json.critic; return c && c.score != null ? c.score : ''; } catch (e) { return ''; } })()
  ]] };`]], 'jsonBody');
  swap('Read Topic History', [['/values/A:N?', '/values/A:R?']], 'url');
  swap('Build Insights', [
    ["// History sheet: Date | Topic key | Title | Category | Source | Decision | Video URL | Video ID | Duration | Hook | Hook score | Fixes | Question | Theme",
     "// History sheet: Date | Topic key | Title | Category | Source | Decision | Video URL | Video ID | Duration | Hook | Hook score | Fixes | Question | Theme | Show | Look | Voice | Critic"],
    ["theme: String(r[13] || '')", "theme: String(r[13] || ''), show: String(r[14] || ''), look: String(r[15] || ''), voice: String(r[16] || '')"],
    ["'Subs gained', 'Updated']", "'Subs gained', 'Updated', 'Show', 'Look', 'Voice']"],
    ["v.subs, updated])", "v.subs, updated, SHOW_NAMES[v.show] || v.show || '', v.look || '', String(v.voice || '').replace(/^en-\\w+-|Neural$/g, '')])"],
    ['return [{ json: {\n  analytics:', `// ---- Shows: how each recurring format does against the channel (Phase 5) ----
const LEARN = ${LEARN};   // from channels/shows.json -> learning
const med = xs => { const s = xs.filter(x => Number.isFinite(x)).sort((a, b) => a - b); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
const lastUsed = {};   // every video of a show, published or not
((($('Read Topic History').first().json || {}).values) || []).forEach(r => { const sh = String((r && r[14]) || ''), d = toDay(r && r[0]); if (sh && d && (!lastUsed[sh] || d > lastUsed[sh])) lastUsed[sh] = d; });
const tech = ok.filter(v => v.show);
const basePct = med(tech.map(v => v.pct)) || 1, baseViews = med(tech.map(v => v.views)) || 1;
const showStats = {};
for (const id of Object.keys(SHOW_NAMES)) {
  const xs = tech.filter(v => v.show === id), n = xs.length;
  const pct = n ? xs.reduce((s, v) => s + v.pct, 0) / n : 0;
  const views = med(xs.map(v => v.views));
  const allViews = xs.reduce((s, v) => s + v.views, 0);
  const subsPer1k = allViews ? xs.reduce((s, v) => s + v.subs, 0) / allViews * 1000 : 0;
  const score = n ? 0.6 * (pct / basePct) + 0.4 * Math.max(0, 1 + Math.log10(Math.max(1, views) / baseViews)) : null;
  const rested = age(lastUsed[id]);
  const status = tech.length < LEARN.minChannelVideos || n < LEARN.minVideos ? 'new'
    : score < LEARN.restBelow ? (rested >= LEARN.restDays ? 'retry' : 'resting')
    : score >= LEARN.strongAbove ? 'strong' : 'ok';
  showStats[id] = { n, pct: Math.round(pct * 10) / 10, views: Math.round(views), subsPer1k: Math.round(subsPer1k * 10) / 10, score: score == null ? null : Math.round(score * 100) / 100, status, last: lastUsed[id] || '' };
}
const ranked = Object.entries(showStats).sort((a, b) => (b[1].score ?? -1) - (a[1].score ?? -1));
const showsTable = [['Show', 'Videos', 'Avg % watched', 'Median views', 'Subs / 1k views', 'Score', 'Status', 'Last video', 'Updated'],
  ...ranked.map(([id, x]) => [SHOW_NAMES[id], x.n, x.n ? x.pct : '', x.n ? x.views : '', x.n ? x.subsPer1k : '', x.score ?? '', x.status, x.last, updated])];
const ICON = { strong: '🟢', ok: '⚪', new: '🆕', resting: '😴', retry: '🔁' };
const showReport = tech.length ? '📺 <b>Shows this week</b> (score 1.0 = channel median, ' + tech.length + ' videos with data)\\n'
  + ranked.map(([id, x]) => ICON[x.status] + ' ' + SHOW_NAMES[id] + ': ' + (x.n ? x.score + ' · ' + x.pct + '% watched · ' + x.views + ' views (' + x.n + ')' : 'no data yet') + (x.status === 'resting' ? ' · resting' : '')).join('\\n')
  + '\\n\\n🟢 picked more often · 😴 rests ' + LEARN.restDays + ' days, then gets one more try · 🆕 needs ' + LEARN.minVideos + ' videos first' : '';

return [{ json: {
  showStats, showsTable, showReport,
  analytics:`],
  ]);
  swap('Build Insights', [["const PILLAR = {", `const SHOW_NAMES = ${NAMES};\nconst PILLAR = {`]]);
  swap('Prepare Stats', [
    ["return [{ json: { range: `'${cfg.statsTab}'!A1:N${rows.length}`, values: rows } }];",
     "const shows = $('Build Insights').first().json.showsTable || [];\nreturn [{ json: { range: `'${cfg.statsTab}'!A1:Q${rows.length}`, values: rows } },\n  ...(shows.length > 1 ? [{ json: { range: `'${cfg.statsTab}'!S1:AA${shows.length}`, values: shows } }] : [])];   // per-show table to the right"],
  ]);

  // the director sees the scores; resting shows are left out (unless chosen in the form)
  swap('Build Director Request', [
    ["let eligible = asked.length ? asked : shows.filter(s => !recent.includes(s.id));\nif (!eligible.length) eligible = shows;",
     `let stats = {};
try { stats = $('Build Insights').first().json.showStats || {}; } catch (e) { stats = {}; }   // no analytics yet: every show counts as new
const fresh = shows.filter(s => !recent.includes(s.id));
const awake = fresh.filter(s => !stats[s.id] || stats[s.id].status !== 'resting');
let eligible = asked.length ? asked : awake.length ? awake : fresh;
if (!eligible.length) eligible = shows;
const PERF = { strong: x => ' [STRONG with viewers: ' + x.pct + '% watched, score ' + x.score + ']', ok: x => ' [average with viewers: score ' + x.score + ']',
  new: () => ' [new: not enough data yet, give it a fair chance]', retry: x => ' [back from a rest after a weak run (score ' + x.score + '): one more try if it truly fits]', resting: () => '' };
const perf = s => stats[s.id] ? PERF[stats[s.id].status](stats[s.id]) : '';`],
    ["(s.needsSource ? ' Needs a real source (an article with the facts).' : '')).join('\\n');", "(s.needsSource ? ' Needs a real source (an article with the facts).' : '') + perf(s)).join('\\n');"],
    ["'Then give the angle:", "'Some shows carry notes from real viewer data. When two shows fit about equally well, choose the STRONG one; a new show deserves a fair chance; never pick a show that does not fit just because it performs well. ' +\n  'Then give the angle:"],
    ["return [{ json: { eligible: eligible.map(s => s.id),", "return [{ json: { eligible: eligible.map(s => s.id), stats,"],
  ]);
  swap('Apply Show', [["  show: { id: show.id, name: show.name, hashtag: show.hashtag || '', arc: fill(show.arc), why: String(o.why || '').slice(0, 100) },",
    "  show: { id: show.id, name: show.name, hashtag: show.hashtag || '', arc: fill(show.arc), why: String(o.why || '').slice(0, 100),\n    perf: (() => { const x = ($('Build Director Request').first().json.stats || {})[show.id]; return !x ? '' : x.status === 'new' ? 'new show' : x.status + ', score ' + x.score; })() },"]]);
  swap('Send for Approval', [["return x ? x.name + (x.why ? ' (' + x.why + ')' : '') : '';", "return x ? x.name + (x.why ? ' (' + x.why + ')' : '') + (x.perf ? ' · ' + x.perf : '') : '';"]], 'jsonBody');

  // weekly show report on Telegram
  const [rx, ry] = node('Prepare Stats').position;
  code('Show Report Due?', [rx, ry + 200], `// Once a week (channels/shows.json -> learning.reportDay): how each show is doing, on Telegram.
const b = $('Build Insights').first().json;
if (!b.showReport) return [];
if ($now.toFormat('ccc') !== ${J(L.reportDay)}) return [];
const mem = $getWorkflowStaticData('global');
const today = $now.toFormat('yyyy-MM-dd');
if (mem.lastShowReport === today) return [];   // two runs a day: report once
mem.lastShowReport = today;
return [{ json: { text: b.showReport } }];`);
  const tg = structuredClone(node('Telegram: Plan Added'));
  Object.assign(tg, {name: 'Telegram: Show Report', position: [rx + 240, ry + 200]});
  delete tg.id;
  tg.parameters.jsonBody = '={{ JSON.stringify({ text: $json.text }) }}';
  wf.nodes.push(tg);
  link('Build Insights', 'Show Report Due?');
  link('Show Report Due?', 'Telegram: Show Report');
  note('Note: show learning', [rx - 40, ry + 380], 760, 260, '## Shows learn from viewers\\n**Build Insights** scores each show against the channel (1.0 = median; 60% average % watched, 40% views) and writes a **Shows** table next to the Stats tab. The **Creative Director** prefers strong shows when two fit, lets weak ones (below ' + L.restBelow + ') rest ' + L.restDays + ' days before one more try, and gives new shows ' + L.minVideos + ' videos first. Telegram gets a report every ' + L.reportDay + '. Tune it in `channels/shows.json` -> `learning`.');
}

// ---- Growth phases A-E (channels/growth.json): competitor research, proven topics, lessons, Instagram kit, comment replies
addGrowth({ROOT, wf, node, swap, add, code, link, note, llmNode, roomAfter, J, NO_THINKING, READ_JSON, SHOWS});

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
