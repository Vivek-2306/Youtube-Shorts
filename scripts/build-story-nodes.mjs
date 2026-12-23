// Writes the "story director" step into workflows/shorts-factory.json (the base of all channels):
//   Apply Visual Plan -> Build Story Request -> LLM: Story Plan -> Apply Story Plan -> Get Channel Info
// The prompt comes from renderer/src/story/auto/spec.ts, so run this again after changing that file, then the builders:
//   node --experimental-strip-types scripts/build-story-nodes.mjs
//   node --experimental-strip-types scripts/build-channels.mjs
//   node --experimental-strip-types scripts/build-all-in-one.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {storyPrompt} from '../renderer/src/story/auto/spec.ts';
import {TECH_COMPONENTS, catalogText} from '../renderer/src/visual/spec.ts';

const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../workflows/shorts-factory.json');
const wf = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const node = (n) => wf.nodes.find((x) => x.name === n);
const once = (name, field, from, to, done) => {
  const p = node(name).parameters;
  if (p[field].includes(done)) return; // already there
  if (p[field].split(from).length !== 2) throw new Error(`${name}: expected 1 match for ${from.slice(0, 60)}`);
  p[field] = p[field].replace(from, () => to);
};

const BUILD = `// Story director, step 1: ask Claude to turn the finished script into a drawn story (places, people, what happens on which word).
// Returns nothing when Config -> videoStyle is 'slides' (then "Story Off?" passes the script straight on).
const cfg = $('Config').first().json;
if (cfg.videoStyle === 'slides') return [];
const base = $('Apply Visual Plan').first().json;
const model = cfg.storyModel || cfg.visualModel || 'claude-sonnet-5-5';
const noThinking = (m) => /haiku/.test(m) ? { thinking: { type: 'disabled' } }
  : /sonnet-5-5/.test(m) ? { thinking: { type: 'between_tools' } }
  : { output_config: { effort: 'low' } };
// Written by scripts/build-story-nodes.mjs from renderer/src/story/auto/spec.ts (the renderer checks the plan again).
const system = ${JSON.stringify(storyPrompt())};
const KEEP = ['heading', 'text', 'value', 'label', 'note', 'bullets', 'steps', 'nodes', 'points', 'left', 'right', 'code', 'command', 'teaser', 'icon'];
const line = (s, i) => JSON.stringify({ scene: i, type: s.type, narration: s.narration, ...Object.fromEntries(KEEP.filter(k => s[k] && String(s[k]).length).map(k => [k, s[k]])),
  ...(s.visual ? { ANIMATION: { component: s.visual.component, props: s.visual.props } } : {}) });
const user = 'TITLE: ' + String(base.title || '').replace(/ *#Shorts/i, '') + '\\nTOPIC TYPE: ' + (base.script.category || 'general') + '\\n\\nSCENES (scene 0 is the hook, scene ' + (base.script.scenes.length - 1) + ' is the ending):\\n' + base.script.scenes.map(line).join('\\n');
return [{ json: { storyRequest: { model, max_tokens: 12000, ...noThinking(model), system, messages: [{ role: 'user', content: user }] } } }];
`;
const OFF = `// Story style is off: hand the script straight to "Apply Story Plan" (the video is made of slides).
const cfg = $('Config').first().json;
return cfg.videoStyle === 'slides' ? [$input.first()] : [];
`;
const APPLY = `// Story director, step 2: attach the plan to the script. The renderer checks and repairs it; without a usable plan
// the video is made of slides, and the Telegram preview says so.
const base = $('Apply Visual Plan').first().json;
const cfg = $('Config').first().json;
let plan = null, error = '';
if (cfg.videoStyle !== 'slides') {
  const r = $input.first().json || {};
  if (Array.isArray(r.content)) {
    const t = r.content.filter(b => b.type === 'text').map(b => b.text).join(' ').replace(/\`\`\`(?:json)?/gi, '');
    try { plan = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) { error = r.stop_reason === 'max_tokens' ? 'the story plan was too long' : 'the story plan was not valid JSON'; }
    if (plan && !Array.isArray(plan.scenes)) { plan = null; error = 'the story plan had no scenes'; }
  } else error = String((r.error && r.error.message) || r.error || 'no answer from Claude').slice(0, 120);
}
const script = { ...base.script, ...(plan ? { storyPlan: plan } : {}), ...(error ? { storyError: error } : {}) };
return [{ json: { ...base, script, story: { style: plan ? 'story' : 'slides', error } } }];
`;

const NAMES = ['Build Story Request', 'LLM: Story Plan', 'Apply Story Plan', 'Story Off?'];
const id = (s) => { const h = crypto.createHash('sha256').update('story:' + s).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`; };
if (!node(NAMES[0])) {
  const at = [...node('Get Channel Info').position];
  for (const n of wf.nodes) if (n.position[0] >= at[0]) n.position[0] += 720; // make room
  const [x, y] = at;
  const code = (name, position) => ({id: id(name), name, type: 'n8n-nodes-base.code', typeVersion: 2, position, parameters: {jsCode: ''}});
  const llm = structuredClone(node('LLM: Visual Plan'));
  Object.assign(llm, {id: id(NAMES[1]), name: NAMES[1], position: [x + 240, y]});
  llm.parameters.jsonBody = '={{ JSON.stringify($json.storyRequest) }}';
  wf.nodes.push(code(NAMES[0], [x, y]), llm, code(NAMES[2], [x + 480, y]), code(NAMES[3], [x + 240, y + 200]));
  const to = (n) => ({node: n, type: 'main', index: 0});
  wf.connections['Apply Visual Plan'] = {main: [[to(NAMES[0]), to(NAMES[3])]]};
  wf.connections[NAMES[0]] = {main: [[to(NAMES[1])]]};
  wf.connections[NAMES[1]] = {main: [[to(NAMES[2])]]};
  wf.connections[NAMES[3]] = {main: [[to(NAMES[2])]]};
  wf.connections[NAMES[2]] = {main: [[to('Get Channel Info')]]};
}
node(NAMES[0]).parameters.jsCode = BUILD;
node(NAMES[2]).parameters.jsCode = APPLY;
node(NAMES[3]).parameters.jsCode = OFF;

once('Config', 'jsCode', "  // ---- Animated visuals:", `  // ---- Look of the video: a drawn story (one world with places and people, every step shown as a picture) or slides.
  videoStyle: 'story',               // 'story' | 'slides'
  storyModel: 'claude-sonnet-5-5',   // directs the story. 'claude-opus-5-5' = better, about twice the price of this step
  // ---- Animated visuals:`, 'videoStyle:');
once('Config', 'jsCode', "0 = no anime\n", "0 = no anime. Only used when videoStyle is 'slides'\n", 'Only used when videoStyle');
once('Build Visual Request', 'jsCode', 'const anime = Math.max(', "const anime = cfg.videoStyle !== 'slides' ? 0 : Math.max(", "cfg.videoStyle !== 'slides' ? 0");
once('Build Visual Request', 'jsCode', "narration: s.narration })).join('\\n');", `narration: s.narration })).join('\\n')
  + (cfg.videoStyle !== 'slides' ? '\\n\\nThis video is a drawn story that already has people and places. Never use toon.scene or anime.scene. Pick only components that show a mechanism, a map or numbers, for at most 3 scenes.' : '');`, 'already has people and places');
once('Apply Visual Plan', 'jsCode', "  // beats / event cues must be", "  if (cfg.videoStyle !== 'slides' && /^(toon|anime)\\./.test(vis.component)) { dropped.push(`scene ${i}: the story has its own people`); continue; }\n  // beats / event cues must be", 'the story has its own people');
once('Render Video (Remotion)', 'jsonBody', "script: $('Apply Visual Plan')", "script: $('Apply Story Plan')", 'Apply Story Plan');

// The tech visual director's catalog and allowed components always come from renderer/src/visual/spec.ts.
const setOne = (name, field, re, to) => {
  const p = node(name).parameters;
  if ((p[field].match(re) || []).length !== 1) throw new Error(`${name}: expected 1 match for ${re}`);
  p[field] = p[field].replace(re, () => to);
};
setOne('Build Visual Request', 'jsCode', /const CATALOG = "(?:[^"\\]|\\.)*";/, `const CATALOG = ${JSON.stringify(catalogText(TECH_COMPONENTS.filter((c) => c !== 'anime.scene')))};`);
setOne('Apply Visual Plan', 'jsCode', /const COMPONENTS = \[[^\]]*\];/, `const COMPONENTS = ${JSON.stringify(TECH_COMPONENTS)};`);
once('Build Visual Request', 'jsCode', '- camera: "focus" for sys.architecture', `- Pick the component made for the concept: sorting → algo.sort; recursion and memoization → prog.recursion; dynamic programming → algo.dp; AI agents and tool use → ai.agent; RAG → ai.rag; MCP → ai.mcp; Kafka, event streams, partitions → sys.kafka; load balancing → sys.loadBalancer; DNS, CDNs, "what happens when you type a URL" → sys.dns; JWT and auth tokens → sec.jwt; Docker images and containers → dev.docker; git branches, merge, rebase → dev.git; SQL joins → db.join. Use sys.architecture only for a system that none of these covers.
- camera: "focus" for sys.architecture`, 'made for the concept');

const Fn = Object.getPrototypeOf(async function () {}).constructor;
for (const n of wf.nodes) if (n.parameters.jsCode) new Fn(n.parameters.jsCode); // syntax check
fs.writeFileSync(FILE, JSON.stringify(wf, null, 2));
console.log(`workflows/shorts-factory.json  ${wf.nodes.length} nodes, story prompt ${storyPrompt().length} characters`);
