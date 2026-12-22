// Build an .srt caption file from the TTS word timings (the same timings the on-screen captions use).
// edge-tts word boundaries carry no punctuation, so words are matched back to the narration text to restore it.

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

// Attach the original narration token (with punctuation/casing) to each timed word.
function withPunctuation(words, narration) {
  const tokens = String(narration || '').split(/\s+/).filter(Boolean);
  let t = 0;
  return words.map((w) => {
    const nw = norm(w.text);
    for (let k = t; k < Math.min(t + 4, tokens.length); k++) {
      const nt = norm(tokens[k]);
      if (nt && nw && (nt === nw || nt.startsWith(nw) || nw.startsWith(nt))) {
        t = k + 1;
        return {...w, text: tokens[k]};
      }
    }
    return w;
  });
}

const ts = (sec) => {
  const ms = Math.max(0, Math.round(sec * 1000));
  const p = (n, l = 2) => String(n).padStart(l, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};

/**
 * scenes: [{narration, words:[{text,start,end}], startSec}] where startSec is when the scene's audio starts.
 * Cues: at most ~7 words / 42 chars / 3.2 s, split on sentence ends, pauses and scene changes.
 */
export function buildSrt(scenes) {
  const cues = [];
  for (const s of scenes) {
    const words = withPunctuation(s.words || [], s.narration).map((w) => ({
      text: w.text,
      start: s.startSec + w.start,
      end: s.startSec + Math.max(w.end, w.start + 0.05),
    }));
    let cur = [];
    const flush = () => {
      if (cur.length) cues.push({start: cur[0].start, end: cur[cur.length - 1].end, text: cur.map((w) => w.text).join(' ')});
      cur = [];
    };
    words.forEach((w, i) => {
      const prev = cur[cur.length - 1];
      const line = cur.map((x) => x.text).join(' ') + ' ' + w.text;
      const endsSentence = /[.!?]["')\]]?$/.test(w.text) || i === words.length - 1;
      // A sentence's last word may stretch the cue a little rather than sit alone on screen.
      const overflowOk = endsSentence && cur.length < 9 && line.length <= 50;
      if (prev && (w.start - prev.end > 0.6 ||
        (!overflowOk && (cur.length >= 7 || w.end - cur[0].start > 3.2 || line.length > 42)))) flush();
      cur.push(w);
      if (/[.!?]["')\]]?$/.test(w.text) || i === words.length - 1) flush();
    });
  }
  // Never overlap the next cue; hold short cues a little longer so they're readable.
  cues.forEach((c, i) => {
    const next = cues[i + 1];
    c.end = Math.max(c.end, Math.min(c.start + 1.0, next ? next.start : Infinity));
    if (next) c.end = Math.min(c.end, next.start - 0.01);
  });
  return cues.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`).join('\n');
}
