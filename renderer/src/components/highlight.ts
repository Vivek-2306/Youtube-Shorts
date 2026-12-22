// Tiny syntax highlighter (no dependency). Good enough for 10-line snippets in common languages.
export type Token = {text: string; color: string};

export const CODE_COLORS = {
  plain: '#e6edf3',
  keyword: '#ff7b72',
  string: '#a5d6ff',
  number: '#79c0ff',
  comment: '#8b949e',
  func: '#d2a8ff',
  type: '#ffa657',
  punct: '#c9d1d9',
};

const KEYWORDS = new Set(
  (
    // JS/TS
    'const let var function return if else for while do switch case break continue new class extends import from export default async await try catch finally throw typeof instanceof in of this super yield null undefined true false void interface type enum implements public private protected static readonly ' +
    // Python
    'def lambda pass with as elif except raise None True False and or not is global nonlocal assert del print self ' +
    // Go / Rust / Java / C
    'func package go defer chan map struct range select fn let mut impl trait pub use mod match loop where int string bool float64 int64 void char long double ' +
    // SQL
    'SELECT FROM WHERE JOIN LEFT RIGHT INNER ON GROUP BY ORDER LIMIT INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE INDEX AND OR NOT NULL AS COUNT DISTINCT HAVING ' +
    // shell
    'echo cd export sudo curl docker git npm pip'
  ).split(/\s+/),
);

const RULES: [RegExp, keyof typeof CODE_COLORS][] = [
  [/^(\/\/.*|#(?![!\[]).*|--\s.*)/, 'comment'],
  [/^("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?|`(?:[^`\\]|\\.)*`?)/, 'string'],
  [/^\d[\d_]*(\.\d+)?/, 'number'],
  [/^[A-Za-z_$][\w$]*(?=\s*\()/, 'func'],
  [/^[A-Z][\w$]*/, 'type'],
  [/^[A-Za-z_$][\w$]*/, 'plain'],
  [/^\s+/, 'plain'],
  [/^[^\w\s]/, 'punct'],
];

export const highlightLine = (line: string): Token[] => {
  const out: Token[] = [];
  let rest = line;
  while (rest.length) {
    let matched = false;
    for (const [re, kind] of RULES) {
      const m = rest.match(re);
      if (m && m[0].length) {
        let k = kind;
        if ((k === 'plain' || k === 'type') && KEYWORDS.has(m[0])) k = 'keyword';
        out.push({text: m[0], color: CODE_COLORS[k]});
        rest = rest.slice(m[0].length);
        matched = true;
        break;
      }
    }
    if (!matched) {
      out.push({text: rest[0], color: CODE_COLORS.plain});
      rest = rest.slice(1);
    }
  }
  return out;
};
