// A tiny, safe interpreter for short teaching snippets (JavaScript-like or Python-like), used by prog.codeTrace.
// It never uses eval: code is parsed into a small tree and run by hand, with hard limits on steps and loop
// iterations. Self-contained (no imports) because spec.ts, which the render server loads with plain Node, uses it.
//
// Supported, one statement per line:
//   JS:     let/const/var x = e;  x = e;  x += e;  x++;  arr[i] = e;  arr.push(e);  console.log(a, b);
//           for (let i = a; i < b; i++) {   for (const x of arr) {   while (c) {   if (c) {   } else if (c) {   } else {   }   break;
//   Python: x = e   x += e   arr[i] = e   arr.append(e)   print(a, b)
//           for i in range(a, b, s):   for x in arr:   while c:   if c:   elif c:   else:   break
// Expressions: numbers, strings, true/false/None/null, [a, b], a[i], a.length, len(a), + - * / // % **,
//   comparisons, && || ! and or not, Math.max/min/floor/abs/round, max/min/abs/round, str(x)/String(x).

export type Val = number | string | boolean | null | Val[];
type Expr =
  | {k: 'num'; v: number}
  | {k: 'str'; v: string}
  | {k: 'lit'; v: Val}
  | {k: 'var'; name: string}
  | {k: 'arr'; items: Expr[]}
  | {k: 'idx'; obj: Expr; i: Expr}
  | {k: 'len'; obj: Expr}
  | {k: 'call'; fn: string; args: Expr[]}
  | {k: 'un'; op: string; a: Expr}
  | {k: 'bin'; op: string; a: Expr; b: Expr};

export type Stmt =
  | {t: 'assign'; line: number; name: string; index?: Expr; op: string; e: Expr}
  | {t: 'print'; line: number; args: Expr[]}
  | {t: 'push'; line: number; name: string; e: Expr}
  | {t: 'if'; line: number; cond: Expr; then: Stmt[]; else: Stmt[]}
  | {t: 'while'; line: number; cond: Expr; body: Stmt[]}
  | {t: 'for'; line: number; v: string; from: Expr; to: Expr; step: Expr; cmp: string; body: Stmt[]}
  | {t: 'each'; line: number; v: string; iter: Expr; body: Stmt[]}
  | {t: 'break'; line: number}
  | {t: 'nop'; line: number};

export type TraceStep = {line: number; vars: [string, string][]; out: string[]; caption: string; kind: 'line' | 'loop' | 'print' | 'done'; changed?: string};

class ParseError extends Error {}

// ---------------------------------------------------------------- expressions
const TOKEN = /\s*(\d+\.\d+|\d+|"[^"]*"|'[^']*'|[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*|\*\*|\/\/|===|!==|==|!=|<=|>=|&&|\|\||[-+*/%<>!()[\],])/y;

const tokenize = (s: string) => {
  const out: string[] = [];
  TOKEN.lastIndex = 0;
  let pos = 0;
  while (pos < s.length) {
    if (/^\s*$/.test(s.slice(pos))) break;
    TOKEN.lastIndex = pos;
    const m = TOKEN.exec(s);
    if (!m) throw new ParseError('cannot read: ' + s.slice(pos, pos + 12));
    out.push(m[1]);
    pos = TOKEN.lastIndex;
  }
  return out;
};

const PREC: Record<string, number> = {
  '||': 1, or: 1, '&&': 2, and: 2,
  '==': 3, '===': 3, '!=': 3, '!==': 3, '<': 4, '>': 4, '<=': 4, '>=': 4,
  '+': 5, '-': 5, '*': 6, '/': 6, '//': 6, '%': 6, '**': 7,
};
const FUNCS = ['max', 'min', 'abs', 'floor', 'round', 'str', 'string', 'len', 'sum'];

export function parseExpr(src: string): Expr {
  const t = tokenize(src);
  let i = 0;
  const peek = () => t[i];
  const eat = (x?: string) => {
    const v = t[i++];
    if (x !== undefined && v !== x) throw new ParseError(`expected ${x}`);
    if (v === undefined) throw new ParseError('unexpected end');
    return v;
  };
  const list = (close: string) => {
    const items: Expr[] = [];
    if (peek() !== close) for (;;) {
      items.push(expr(0));
      if (peek() === ',') eat(',');
      else break;
    }
    eat(close);
    return items;
  };
  const primary = (): Expr => {
    const v = eat();
    if (v === '(') {
      const e = expr(0);
      eat(')');
      return post(e);
    }
    if (v === '[') return post({k: 'arr', items: list(']')});
    if (v === '-' ) return {k: 'un', op: '-', a: unary()};
    if (/^\d/.test(v)) return post({k: 'num', v: Number(v)});
    if (/^["']/.test(v)) return post({k: 'str', v: v.slice(1, -1)});
    if (v === 'true' || v === 'True') return {k: 'lit', v: true};
    if (v === 'false' || v === 'False') return {k: 'lit', v: false};
    if (v === 'null' || v === 'None' || v === 'undefined') return {k: 'lit', v: null};
    if (/^[A-Za-z_]/.test(v)) {
      const parts = v.split('.');
      if (peek() === '(') {
        eat('(');
        const args = list(')');
        const fn = parts[parts.length - 1].toLowerCase();
        if (fn === 'len' && args.length === 1) return post({k: 'len', obj: args[0]});
        if (!FUNCS.includes(fn) || (parts.length > 1 && parts[0] !== 'Math')) throw new ParseError('unknown function ' + v);
        return post({k: 'call', fn, args});
      }
      if (parts.length === 2 && parts[1] === 'length') return post({k: 'len', obj: {k: 'var', name: parts[0]}});
      if (parts.length > 1) throw new ParseError('unknown property ' + v);
      return post({k: 'var', name: v});
    }
    throw new ParseError('unexpected ' + v);
  };
  const post = (e: Expr): Expr => {
    while (peek() === '[') {
      eat('[');
      const ix = expr(0);
      eat(']');
      e = {k: 'idx', obj: e, i: ix};
    }
    if (peek() && /^\.length$/.test(peek())) (eat(), (e = {k: 'len', obj: e}));
    return e;
  };
  const unary = (): Expr => {
    if (peek() === '!' || peek() === 'not') return (eat(), {k: 'un', op: '!', a: unary()});
    if (peek() === '-') return (eat(), {k: 'un', op: '-', a: unary()});
    return primary();
  };
  const expr = (min: number): Expr => {
    let a = unary();
    for (;;) {
      const op = peek();
      const p = op !== undefined ? PREC[op] : undefined;
      if (p === undefined || p < min) break;
      eat();
      const b = expr(op === '**' ? p : p + 1);
      a = {k: 'bin', op, a, b};
    }
    return a;
  };
  const e = expr(0);
  if (i < t.length) throw new ParseError('unexpected ' + t[i]);
  return e;
}

// ---------------------------------------------------------------- statements
const stripJs = (l: string) => l.replace(/\/\/.*$/, '').replace(/;\s*$/, '').trim();
const stripPy = (l: string) => l.replace(/#.*$/, '').trimEnd();

/** Parse a snippet. lang: 'python' | 'js' (auto when omitted). Throws on anything unsupported. */
export function parseProgram(code: string, lang?: string): {lang: 'python' | 'js'; body: Stmt[]; lines: string[]} {
  const lines = code.replace(/\t/g, '    ').split('\n').map((l) => l.replace(/\s+$/, ''));
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const py = lang ? /^py/i.test(lang) : !lines.some((l) => /[{};]\s*$/.test(l)) && lines.some((l) => /:\s*$/.test(l) || /^\s*print\(/.test(l));
  return {lang: py ? 'python' : 'js', body: py ? parsePy(lines) : parseJs(lines), lines};
}

function simple(s: string, line: number, py: boolean): Stmt {
  let m: RegExpExecArray | null;
  if (!s) return {t: 'nop', line};
  if (s === 'break') return {t: 'break', line};
  if ((m = /^(?:console\.log|print)\((.*)\)$/.exec(s))) {
    const e = parseExpr('[' + m[1] + ']');
    return {t: 'print', line, args: e.k === 'arr' ? e.items : [e]};
  }
  if ((m = /^([A-Za-z_]\w*)\.(push|append)\((.*)\)$/.exec(s))) return {t: 'push', line, name: m[1], e: parseExpr(m[3])};
  if ((m = /^([A-Za-z_]\w*)(\+\+|--)$/.exec(s))) return {t: 'assign', line, name: m[1], op: m[2] === '++' ? '+=' : '-=', e: {k: 'num', v: 1}};
  if (!py && (m = /^(?:let|const|var)\s+([A-Za-z_]\w*)\s*=\s*(.+)$/.exec(s))) return {t: 'assign', line, name: m[1], op: '=', e: parseExpr(m[2])};
  if ((m = /^([A-Za-z_]\w*)\s*(\[[^\]]+\])?\s*(=|\+=|-=|\*=|\/=)\s*(.+)$/.exec(s)) && !/^[=]/.test(m[4])) {
    return {t: 'assign', line, name: m[1], index: m[2] ? parseExpr(m[2].slice(1, -1)) : undefined, op: m[3], e: parseExpr(m[4])};
  }
  throw new ParseError('unsupported line: ' + s);
}

function parseJs(lines: string[]): Stmt[] {
  let i = 0;
  const block = (top: boolean): Stmt[] => {
    const out: Stmt[] = [];
    while (i < lines.length) {
      const line = i + 1;
      const s = stripJs(lines[i]);
      if (s === '}' || /^}\s*else/.test(s)) {
        if (top) throw new ParseError('unexpected }');
        return out;
      }
      i++;
      let m: RegExpExecArray | null;
      if ((m = /^if\s*\((.+)\)\s*{$/.exec(s))) out.push(ifChain(m[1], line));
      else if ((m = /^while\s*\((.+)\)\s*{$/.exec(s))) out.push({t: 'while', line, cond: parseExpr(m[1]), body: close(block(false))});
      else if ((m = /^for\s*\(\s*(?:let|var|const)?\s*([A-Za-z_]\w*)\s*=\s*([^;]+);\s*\1\s*(<=|<|>=|>)\s*([^;]+);\s*\1\s*(\+\+|--|\+=\s*\d+|-=\s*\d+)\s*\)\s*{$/.exec(s))) {
        const st = m[5] === '++' ? 1 : m[5] === '--' ? -1 : (m[5][0] === '-' ? -1 : 1) * Number(m[5].slice(2));
        out.push({t: 'for', line, v: m[1], from: parseExpr(m[2]), cmp: m[3], to: parseExpr(m[4]), step: {k: 'num', v: st}, body: close(block(false))});
      } else if ((m = /^for\s*\(\s*(?:let|var|const)\s+([A-Za-z_]\w*)\s+of\s+(.+)\)\s*{$/.exec(s))) out.push({t: 'each', line, v: m[1], iter: parseExpr(m[2]), body: close(block(false))});
      else if (/{$/.test(s)) throw new ParseError('unsupported block: ' + s);
      else out.push(simple(s, line, false));
    }
    if (!top) throw new ParseError('missing }');
    return out;
  };
  // consumes a closing "}" (not "} else")
  const close = (b: Stmt[]) => {
    const s = stripJs(lines[i] || '');
    if (s !== '}') throw new ParseError('missing }');
    i++;
    return b;
  };
  const ifChain = (cond: string, line: number): Stmt => {
    const then = block(false);
    const s = stripJs(lines[i] || '');
    let m: RegExpExecArray | null;
    if ((m = /^}\s*else\s+if\s*\((.+)\)\s*{$/.exec(s))) {
      const l2 = i + 1;
      i++;
      return {t: 'if', line, cond: parseExpr(cond), then, else: [ifChain(m[1], l2)]};
    }
    if (/^}\s*else\s*{$/.test(s)) {
      i++;
      return {t: 'if', line, cond: parseExpr(cond), then, else: close(block(false))};
    }
    return {t: 'if', line, cond: parseExpr(cond), then: close(then), else: []};
  };
  return block(true);
}

function parsePy(lines: string[]): Stmt[] {
  let i = 0;
  const indent = (l: string) => l.length - l.trimStart().length;
  const skipBlank = () => {
    while (i < lines.length && !stripPy(lines[i]).trim()) i++;
  };
  const block = (level: number): Stmt[] => {
    const out: Stmt[] = [];
    for (;;) {
      skipBlank();
      if (i >= lines.length) return out;
      const raw = stripPy(lines[i]);
      const ind = indent(raw);
      if (ind < level) return out;
      if (ind > level) throw new ParseError('unexpected indent');
      const s = raw.trim();
      const line = i + 1;
      i++;
      let m: RegExpExecArray | null;
      if ((m = /^if\s+(.+):$/.exec(s))) out.push(ifChain(m[1], line, level));
      else if ((m = /^while\s+(.+):$/.exec(s))) out.push({t: 'while', line, cond: parseExpr(m[1]), body: sub(level)});
      else if ((m = /^for\s+([A-Za-z_]\w*)\s+in\s+range\((.+)\):$/.exec(s))) {
        const a = parseExpr('[' + m[2] + ']');
        const args = a.k === 'arr' ? a.items : [];
        if (args.length < 1 || args.length > 3) throw new ParseError('range() needs 1-3 arguments');
        const [from, to] = args.length === 1 ? [{k: 'num', v: 0} as Expr, args[0]] : [args[0], args[1]];
        const step = args[2] || ({k: 'num', v: 1} as Expr);
        const neg = step.k === 'un' || (step.k === 'num' && step.v < 0);
        out.push({t: 'for', line, v: m[1], from, to, step, cmp: neg ? '>' : '<', body: sub(level)});
      } else if ((m = /^for\s+([A-Za-z_]\w*)\s+in\s+(.+):$/.exec(s))) out.push({t: 'each', line, v: m[1], iter: parseExpr(m[2]), body: sub(level)});
      else if (/:$/.test(s)) throw new ParseError('unsupported block: ' + s);
      else if (s === 'pass') out.push({t: 'nop', line});
      else out.push(simple(s, line, true));
    }
  };
  const sub = (level: number) => {
    skipBlank();
    const ind = i < lines.length ? indent(stripPy(lines[i])) : -1;
    if (ind <= level) throw new ParseError('expected an indented block');
    const b = block(ind);
    if (!b.length) throw new ParseError('empty block');
    return b;
  };
  const ifChain = (cond: string, line: number, level: number): Stmt => {
    const then = sub(level);
    skipBlank();
    const s = i < lines.length && indent(stripPy(lines[i])) === level ? stripPy(lines[i]).trim() : '';
    let m: RegExpExecArray | null;
    if ((m = /^elif\s+(.+):$/.exec(s))) {
      const l2 = i + 1;
      i++;
      return {t: 'if', line, cond: parseExpr(cond), then, else: [ifChain(m[1], l2, level)]};
    }
    if (/^else\s*:$/.test(s)) {
      i++;
      return {t: 'if', line, cond: parseExpr(cond), then, else: sub(level)};
    }
    return {t: 'if', line, cond: parseExpr(cond), then, else: []};
  };
  const body = block(0);
  skipBlank();
  if (i < lines.length) throw new ParseError('unexpected indent');
  return body;
}

// ---------------------------------------------------------------- run
export const show = (v: Val, py: boolean): string => {
  if (Array.isArray(v)) return '[' + v.map((x) => (typeof x === 'string' ? (py ? `'${x}'` : `"${x}"`) : show(x, py))).join(', ') + ']';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000);
  if (typeof v === 'boolean') return py ? (v ? 'True' : 'False') : String(v);
  if (v === null) return py ? 'None' : 'null';
  return v;
};

class RunError extends Error {}
class Break {}

/** Run a parsed program. Returns the steps to show (at most maxSteps) and whether it finished. */
export function trace(code: string, lang?: string, maxSteps = 40): {steps: TraceStep[]; finished: boolean; lang: 'python' | 'js'} {
  const prog = parseProgram(code, lang);
  const py = prog.lang === 'python';
  const vars = new Map<string, Val>();
  const out: string[] = [];
  const steps: TraceStep[] = [];
  let ops = 0;
  const snap = () => [...vars.entries()].map(([k, v]) => [k, show(v, py)] as [string, string]);
  const src = (line: number) => (prog.lines[line - 1] || '').trim();
  const record = (line: number, caption: string, kind: TraceStep['kind'], changed?: string) => {
    if (steps.length >= maxSteps) throw new Stop();
    steps.push({line, vars: snap(), out: [...out], caption: caption.slice(0, 60), kind, changed});
  };
  const truthy = (v: Val) => (Array.isArray(v) ? (py ? v.length > 0 : true) : !!v);
  const numOf = (v: Val) => {
    if (typeof v !== 'number') throw new RunError('expected a number');
    return v;
  };
  const ev = (e: Expr): Val => {
    if (++ops > 4000) throw new RunError('too much work');
    switch (e.k) {
      case 'num': case 'str': case 'lit': return e.v;
      case 'var':
        if (!vars.has(e.name)) throw new RunError(`${e.name} is not defined`);
        return vars.get(e.name)!;
      case 'arr': return e.items.map(ev);
      case 'idx': {
        const o = ev(e.obj), ix = numOf(ev(e.i));
        if (!Array.isArray(o) && typeof o !== 'string') throw new RunError('cannot index');
        const k = ix < 0 && py ? o.length + ix : ix;
        if (k < 0 || k >= o.length || !Number.isInteger(k)) throw new RunError('index out of range');
        return o[k] as Val;
      }
      case 'len': {
        const o = ev(e.obj);
        if (!Array.isArray(o) && typeof o !== 'string') throw new RunError('no length');
        return o.length;
      }
      case 'call': {
        const a = e.args.map(ev);
        const flat = (a.length === 1 && Array.isArray(a[0]) ? a[0] : a) as Val[];
        if (e.fn === 'max') return Math.max(...flat.map(numOf));
        if (e.fn === 'min') return Math.min(...flat.map(numOf));
        if (e.fn === 'sum') return flat.map(numOf).reduce((x, y) => x + y, 0);
        if (e.fn === 'abs') return Math.abs(numOf(a[0]));
        if (e.fn === 'floor') return Math.floor(numOf(a[0]));
        if (e.fn === 'round') return Math.round(numOf(a[0]));
        return show(a[0], py); // str / String
      }
      case 'un': {
        const v = ev(e.a);
        return e.op === '-' ? -numOf(v) : !truthy(v);
      }
      case 'bin': {
        if (e.op === '&&' || e.op === 'and') return truthy(ev(e.a)) ? ev(e.b) : ev(e.a);
        if (e.op === '||' || e.op === 'or') return truthy(ev(e.a)) ? ev(e.a) : ev(e.b);
        const a = ev(e.a), b = ev(e.b);
        switch (e.op) {
          case '+':
            if (typeof a === 'string' || typeof b === 'string') return show(a, py) + show(b, py);
            if (Array.isArray(a) && Array.isArray(b)) return [...a, ...b];
            return numOf(a) + numOf(b);
          case '-': return numOf(a) - numOf(b);
          case '*': return numOf(a) * numOf(b);
          case '/': {
            if (numOf(b) === 0) throw new RunError('division by zero');
            return numOf(a) / numOf(b);
          }
          case '//': {
            if (numOf(b) === 0) throw new RunError('division by zero');
            return Math.floor(numOf(a) / numOf(b));
          }
          case '%': {
            if (numOf(b) === 0) throw new RunError('division by zero');
            const r = numOf(a) % numOf(b);
            return py && r !== 0 && Math.sign(r) !== Math.sign(numOf(b)) ? r + numOf(b) : r;
          }
          case '**': return numOf(a) ** numOf(b);
          case '==': case '===': return JSON.stringify(a) === JSON.stringify(b);
          case '!=': case '!==': return JSON.stringify(a) !== JSON.stringify(b);
          case '<': return (a as any) < (b as any);
          case '>': return (a as any) > (b as any);
          case '<=': return (a as any) <= (b as any);
          case '>=': return (a as any) >= (b as any);
        }
        throw new RunError('bad operator');
      }
    }
  };
  const condText = (line: number) => src(line).replace(/^(}\s*)?(else\s+)?(if|elif|while)\s*\(?/, '').replace(/\)?\s*[{:]\s*$/, '').trim();
  const exec = (body: Stmt[]): void => {
    for (const s of body) {
      if (++ops > 4000) throw new RunError('too much work');
      switch (s.t) {
        case 'nop': break;
        case 'break': record(s.line, 'break: leave the loop', 'line'); throw new Break();
        case 'print': {
          const text = s.args.map((a) => show(ev(a), py)).join(' ');
          out.push(text.slice(0, 40));
          record(s.line, `prints ${text}`.slice(0, 60), 'print');
          break;
        }
        case 'push': {
          const arr = vars.get(s.name);
          if (!Array.isArray(arr)) throw new RunError(`${s.name} is not a list`);
          if (arr.length >= 12) throw new RunError('list too long');
          arr.push(ev(s.e));
          record(s.line, `${s.name} = ${show(arr, py)}`, 'line', s.name);
          break;
        }
        case 'assign': {
          let v = ev(s.e);
          if (s.index) {
            const arr = vars.get(s.name);
            if (!Array.isArray(arr)) throw new RunError(`${s.name} is not a list`);
            const k = numOf(ev(s.index));
            if (k < 0 || k >= arr.length) throw new RunError('index out of range');
            if (s.op !== '=') v = applyOp(arr[k] as Val, s.op, v);
            arr[k] = v;
            record(s.line, `${s.name}[${k}] = ${show(v, py)}`, 'line', s.name);
          } else {
            if (s.op !== '=') {
              if (!vars.has(s.name)) throw new RunError(`${s.name} is not defined`);
              v = applyOp(vars.get(s.name)!, s.op, v);
            }
            vars.set(s.name, Array.isArray(v) ? [...v] : v);
            record(s.line, `${s.name} = ${show(v, py)}`, 'line', s.name);
          }
          break;
        }
        case 'if': {
          const c = truthy(ev(s.cond));
          record(s.line, `${condText(s.line)}? ${c ? 'yes' : 'no'}`, 'line');
          exec(c ? s.then : s.else);
          break;
        }
        case 'while': {
          for (let n = 0; ; n++) {
            if (n > 200) throw new RunError('loop runs too long');
            const c = truthy(ev(s.cond));
            record(s.line, `${condText(s.line)}? ${c ? 'yes, loop again' : 'no, loop ends'}`, 'loop');
            if (!c) break;
            try { exec(s.body); } catch (e) { if (e instanceof Break) break; throw e; }
          }
          break;
        }
        case 'for': {
          const step = numOf(ev(s.step));
          if (step === 0) throw new RunError('step is 0');
          let v = numOf(ev(s.from));
          const to = numOf(ev(s.to));
          for (let n = 0; ; n++) {
            if (n > 200) throw new RunError('loop runs too long');
            const go = s.cmp === '<' ? v < to : s.cmp === '<=' ? v <= to : s.cmp === '>' ? v > to : v >= to;
            if (!go) {
              record(s.line, `${s.v} reached ${show(v, py)}: loop ends`, 'loop');
              break;
            }
            vars.set(s.v, v);
            record(s.line, `${s.v} = ${show(v, py)}`, 'loop', s.v);
            try { exec(s.body); } catch (e) { if (e instanceof Break) break; throw e; }
            v = numOf(vars.get(s.v)!) + step;
          }
          break;
        }
        case 'each': {
          const it = ev(s.iter);
          if (!Array.isArray(it) && typeof it !== 'string') throw new RunError('can only loop over a list');
          const items = [...(it as Val[])];
          let broke = false;
          for (const x of items) {
            vars.set(s.v, x);
            record(s.line, `${s.v} = ${show(x, py)}`, 'loop', s.v);
            try { exec(s.body); } catch (e) { if (e instanceof Break) { broke = true; break; } throw e; }
          }
          if (!broke) record(s.line, 'no items left: loop ends', 'loop');
          break;
        }
      }
    }
  };
  const applyOp = (a: Val, op: string, b: Val): Val => ev({k: 'bin', op: op[0], a: {k: 'lit', v: a}, b: {k: 'lit', v: b}});
  let finished = true;
  try {
    exec(prog.body);
    if (steps.length < maxSteps) steps.push({line: 0, vars: snap(), out: [...out], caption: out.length ? `Output: ${out.join(' ')}`.slice(0, 60) : 'Done', kind: 'done'});
  } catch (e) {
    if (e instanceof Stop) finished = false;
    else throw e;
  }
  return {steps, finished, lang: prog.lang};
}
class Stop {}
