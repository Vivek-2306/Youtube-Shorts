// Pronunciation fixes: the voice reads "engine x", the captions still show "nginx".
// speak() rewrites the narration word by word before TTS; unspeak() merges the voice's word timings
// back onto the original words, so captions, the .srt and animation beats keep the real spelling.
// Extra entries can go in data/pronounce.json: {"Kubernetes": "koo-ber-net-eez", ...}.
import fs from 'node:fs';
import path from 'node:path';

const BUILTIN = {
  nginx: 'engine x',
  sql: 'sequel',
  mysql: 'my sequel',
  postgresql: 'postgres Q L',
  sqlite: 'sequel light',
  nosql: 'no sequel',
  graphql: 'graph Q L',
  json: 'jason',
  yaml: 'yamel',
  gui: 'gooey',
  saas: 'sass',
  oauth: 'oh auth',
  k8s: 'kubernetes',
  kubectl: 'cube control',
  npm: 'N P M',
  cli: 'C L I',
  regex: 'rej ex',
  async: 'ay sync',
  stdin: 'standard in',
  stdout: 'standard out',
  'c#': 'C sharp',
  'c++': 'C plus plus',
  'i/o': 'I O',
  'tcp/ip': 'T C P I P',
  'e.g.': 'for example',
  'i.e.': 'that is',
  vs: 'versus',
  'vs.': 'versus',
  '2fa': 'two factor',
  sha256: 'shaw two fifty six',
  utf8: 'U T F eight',
  'utf-8': 'U T F eight',
};

let extra = null;
function dictionary(dataDir) {
  if (extra === null) {
    extra = {};
    try {
      const f = path.join(dataDir || '/data', 'pronounce.json');
      if (fs.existsSync(f)) for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(f, 'utf8')))) if (typeof v === 'string') extra[k.toLowerCase()] = v;
    } catch (e) {
      console.warn('pronounce.json ignored:', e.message);
    }
  }
  return {...BUILTIN, ...extra};
}

const LEAD = /^[("'“‘\[]+/;
const TRAIL = /[)"'”’\],.!?;:]+$/;
const SUP = {'²': ' squared', '³': ' cubed'};

/** One narration token -> what the voice should say (same token when nothing changes). */
function sayToken(tok, dict) {
  const lead = (tok.match(LEAD) || [''])[0];
  let core = tok.slice(lead.length);
  // keep "e.g." whole, otherwise split off trailing punctuation
  const whole = dict[core.toLowerCase()];
  if (whole) return lead + whole;
  const trail = (core.match(TRAIL) || [''])[0];
  core = core.slice(0, core.length - trail.length);
  // Big-O: O(n) / O(1) / O(n²) / O(n^2) / O(log n) split over two tokens
  const big = core.match(/^O\((.*)$/);
  if (big) {
    let inner = big[1].replace(/\)$/, '').replace(/\^2/, '²').replace(/[²³]/g, (m) => SUP[m]);
    inner = inner.replace(/^1$/, 'one').replace(/^logn$/i, 'log n').replace(/^nlogn$/i, 'n log n');
    return `${lead}O of ${inner}`.trim() + (trail.replace(/^\)/, '') || '');
  }
  const hit = dict[core.toLowerCase()];
  if (hit) return lead + hit + trail;
  if (/^[\w-]+\.js$/i.test(core)) return lead + core.replace(/\.js$/i, ' J S') + trail; // Node.js, Next.js
  return tok;
}

export function speak(narration, dataDir) {
  const dict = dictionary(dataDir);
  const tokens = String(narration || '').split(/\s+/).filter(Boolean);
  const said = tokens.map((t) => sayToken(t, dict));
  return {text: said.join(' '), tokens, said, changed: said.some((s, k) => s !== tokens[k])};
}

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * words: the voice's timings for the spoken text. Returns timings for the original words: a replaced
 * token's spoken words become one word with the original text. If the voice's words can't be lined up
 * with what was sent (unexpected splitting), the words are returned unchanged.
 */
export function unspeak(words, sp) {
  if (!sp.changed || !Array.isArray(words)) return words;
  const out = [];
  let w = 0;
  for (let k = 0; k < sp.tokens.length; k++) {
    const target = norm(sp.said[k]);
    if (!target) continue; // a bare dash or quote: the voice has no word for it
    let acc = '';
    const start = w;
    while (w < words.length && acc.length < target.length) {
      const nw = norm(words[w].text);
      if (!target.startsWith(acc + nw) && nw) return words; // out of step: keep what the voice gave
      acc += nw;
      w++;
    }
    if (acc !== target || w === start) return words;
    if (sp.said[k] === sp.tokens[k]) out.push(...words.slice(start, w));
    else out.push({...words[start], text: sp.tokens[k].replace(/^["'“‘]+/, '').replace(/[,.!?;:"'”’]+$/, ''), end: words[w - 1].end});
  }
  return w === words.length ? out : words;
}
