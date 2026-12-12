// Problems written as plain entries in problems/*.js, one file per grade.
// This module turns each entry into a generator the question bank can use,
// and checks entries so a typo is reported instead of breaking a match.
// The entry format is described in problems/README.md.

export const PROBLEM_FILES = { 0: 'kindergarten.js', 1: 'grade-1.js', 2: 'grade-2.js', 3: 'grade-3.js', 4: 'grade-4.js', 5: 'grade-5.js', 6: 'grade-6.js' };
const KEYS = new Set(['id', 'tier', 'topic', 'standard', 'ask', 'vars', 'where', 'answer', 'fraction', 'mixed', 'choices', 'correct',
  'shuffle', 'unit', 'hint', 'steps', 'art', 'max']);

// ---------- numbers as text ----------
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const clean = x => { const v = Number(x.toFixed(6)); return Object.is(v, -0) ? 0 : v; };
function show(x) {
  if (typeof x !== 'number') return String(x);
  x = clean(x);
  const [i, d] = String(Math.abs(x)).split('.');
  return (x < 0 ? '−' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (d ? '.' + d : '');
}
const row = (n, pic) => Array.from({ length: n }, (_, i) => pic + (i === n - 1 ? '' : i % 10 === 9 ? '\n' : i % 5 === 4 ? ' ' : '')).join('');

const whole = (name, v) => { if (!Number.isInteger(v)) throw new Error(`${name} needs whole numbers`); return v; };
const FUNCTIONS = {
  min: Math.min, max: Math.max, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: (x, places = 0) => clean(Math.round(x * 10 ** places) / 10 ** places),
  pow: Math.pow, sqrt: Math.sqrt,
  gcd: (a, b) => gcd(whole('gcd', a), whole('gcd', b)),
  lcm: (a, b) => whole('lcm', a) / gcd(a, whole('lcm', b)) * b,
  row: (n, pic) => row(whole('row', n), String(pic)),
  plural: (n, one, many) => (n === 1 ? one : many ?? one + 's'),
  choose: (i, ...xs) => { if (!(whole('choose', i) in xs)) throw new Error('choose index out of range'); return xs[i]; },
  money: x => clean(x).toFixed(2),
  fixed: (x, places) => clean(x).toFixed(places),
  frac: (n, d) => { const g = gcd(whole('frac', n), whole('frac', d)) || 1; return d / g === 1 ? String(n / g) : `${n / g}/${d / g}`; },
  mixed: (n, d) => {
    const g = gcd(whole('mixed', n), whole('mixed', d)) || 1; n /= g; d /= g;
    return d === 1 ? String(n) : n < d ? `${n}/${d}` : `${Math.floor(n / d)} ${n % d}/${d}`;
  },
};

// ---------- a small expression language: numbers, 'text', names, + - * / %, comparisons, and/or/not, a ? b : c, calls ----------
function tokens(src) {
  const out = [], re = /\s*(\d+\.\d+|\.\d+|\d+|'[^']*'|"[^"]*"|[A-Za-z_]\w*|==|!=|<=|>=|&&|\|\||[-+*/%()<>?:,!=×÷−])/y;
  let at = 0;
  while (at < src.length) {
    re.lastIndex = at;
    const m = re.exec(src);
    if (!m) { if (!src.slice(at).trim()) break; throw new Error(`cannot read "${src.slice(at).trim()}"`); }
    out.push(m[1]); at = re.lastIndex;
  }
  return out;
}

// Compiles an expression to a function of the variables. `names` collects every variable it reads.
function compile(src, names = new Set()) {
  const t = tokens(String(src)); let i = 0;
  const peek = () => t[i], take = x => (t[i] === x ? (i++, true) : false);
  const need = x => { if (!take(x)) throw new Error(`expected "${x}" in "${src}"`); };
  const binary = (next, ops) => () => {
    let left = next();
    for (;;) {
      const op = ops[peek()];
      if (!op) return left;
      i++;
      const a = left, b = next();
      left = v => op(a(v), b(v));
    }
  };
  function atom() {
    const x = t[i++];
    if (x === undefined) throw new Error(`"${src}" ends too soon`);
    if (x === '(') { const e = ternary(); need(')'); return e; }
    if (/^[\d.]/.test(x)) { const n = Number(x); return () => n; }
    if (x[0] === "'" || x[0] === '"') { const s = x.slice(1, -1); return () => s; }
    if (/^[A-Za-z_]/.test(x)) {
      if (take('(')) {
        const fn = FUNCTIONS[x], args = [];
        if (!fn) throw new Error(`unknown function ${x}()`);
        if (!take(')')) { do args.push(ternary()); while (take(',')); need(')'); }
        return v => fn(...args.map(a => a(v)));
      }
      names.add(x);
      return v => { if (!(x in v)) throw new Error(`unknown name "${x}"`); return v[x]; };
    }
    throw new Error(`unexpected "${x}" in "${src}"`);
  }
  function unary() {
    if (take('-') || take('−')) { const e = unary(); return v => -e(v); }
    if (take('!')) { const e = unary(); return v => !e(v); }
    return atom();
  }
  const mul = (a, b) => a * b, div = (a, b) => a / b;
  const term = binary(unary, { '*': mul, '×': mul, '/': div, '÷': div, '%': (a, b) => a % b });
  const sum = binary(term, { '+': (a, b) => a + b, '-': (a, b) => a - b, '−': (a, b) => a - b });
  const eq = (a, b) => a === b;
  const cmp = binary(sum, { '==': eq, '=': eq, '!=': (a, b) => a !== b, '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b });
  const and = binary(cmp, { '&&': (a, b) => a && b });
  const or = binary(and, { '||': (a, b) => a || b });
  function ternary() {
    const c = or();
    if (!take('?')) return c;
    const a = ternary(); need(':');
    const b = ternary();
    return v => (c(v) ? a(v) : b(v));
  }
  const e = ternary();
  if (i < t.length) throw new Error(`unexpected "${t[i]}" in "${src}"`);
  return e;
}

// Text with {expression} blanks, e.g. "{a} + {b} = {a + b}".
function template(text, names) {
  if (typeof text !== 'string') throw new Error('text must be in quotes');
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(/\{([^{}]*)\}/g)) {
    parts.push(text.slice(last, m.index), compile(m[1], names));
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  if (/[{}]/.test(parts.filter(p => typeof p === 'string').join(''))) throw new Error(`unmatched { or } in "${text}"`);
  return v => parts.map(p => (typeof p === 'string' ? p : show(p(v)))).join('');
}

// ---------- one entry -> one generator ----------
function build(entry, grade, index) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error('entry must be { ... }');
  for (const k of Object.keys(entry)) if (!KEYS.has(k)) throw new Error(`unknown field "${k}"`);
  for (const k of ['topic', 'standard', 'ask', 'hint']) if (typeof entry[k] !== 'string' || !entry[k].trim()) throw new Error(`"${k}" is missing`);
  if (![1, 2, 3].includes(entry.tier)) throw new Error('"tier" must be 1, 2 or 3');
  const kinds = ['answer', 'fraction', 'choices'].filter(k => entry[k] !== undefined);
  if (kinds.length !== 1) throw new Error('give exactly one of "answer", "fraction" or "choices"');

  const known = new Set(), used = new Set();
  const expr = src => compile(src, used), text = src => template(src, used);
  const settle = () => { for (const n of used) if (!known.has(n)) throw new Error(`"${n}" is not one of the vars`); used.clear(); };
  const vars = Object.entries(entry.vars ?? {}).map(([name, spec]) => {
    if (!/^[A-Za-z_]\w*$/.test(name) || name in FUNCTIONS) throw new Error(`"${name}" cannot be used as a var name`);
    let draw;
    if (Array.isArray(spec)) {
      if (spec.length < 2 || spec.length > 3) throw new Error(`${name}: a range is [low, high] or [low, high, step]`);
      const [lo, hi, step] = spec.map(expr);
      draw = (v, r) => {
        const a = lo(v), b = hi(v), s = step ? step(v) : 1;
        if (![a, b, s].every(Number.isFinite) || s <= 0 || b < a) return undefined;
        return clean(a + s * Math.floor(r() * (Math.floor((b - a) / s + 1e-9) + 1)));
      };
    } else if (spec && typeof spec === 'object') {
      if (!Array.isArray(spec.of) || !spec.of.length) throw new Error(`${name}: use { of: [ ... ] } to pick from a list`);
      draw = (v, r) => spec.of[Math.floor(r() * spec.of.length)];
    } else if (typeof spec === 'string') { const e = expr(spec); draw = v => e(v); }
    else if (typeof spec === 'number') draw = () => spec;
    else throw new Error(`${name}: not a range, a list or a formula`);
    settle(); known.add(name);
    return [name, draw];
  });
  const where = [entry.where ?? []].flat().map(expr);
  const ask = text(entry.ask), hint = text(entry.hint), art = entry.art === undefined ? null : text(entry.art);
  if (!Array.isArray(entry.steps) || entry.steps.length < 1 || entry.steps.length > 4) throw new Error('"steps" needs 1 to 4 lines');
  const steps = entry.steps.map(text);
  let answer;
  if (entry.answer !== undefined) {
    const e = expr(entry.answer);
    answer = v => {
      const x = e(v);
      if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error('answer is not a number');
      const value = clean(x);
      // Money shows dollars and cents ("5.50") unless it is a whole number of dollars.
      const cents = entry.unit === '$' && !Number.isInteger(value);
      return { answer: cents ? value.toFixed(2) : String(value), value, format: 'number' };
    };
  } else if (entry.fraction !== undefined) {
    if (!Array.isArray(entry.fraction) || entry.fraction.length !== 2) throw new Error('"fraction" is [top, bottom]');
    const [top, bottom] = entry.fraction.map(expr);
    answer = v => {
      const n = top(v), d = bottom(v);
      if (!Number.isInteger(n) || !Number.isInteger(d) || d <= 0 || n < 0) throw new Error('fraction needs whole numbers and a bottom above 0');
      const g = gcd(n, d) || 1;
      return { answer: entry.mixed ? FUNCTIONS.mixed(n, d) : FUNCTIONS.frac(n, d), value: n / d, format: d / g === 1 ? 'number' : 'fraction' };
    };
  } else {
    if (!Array.isArray(entry.choices) || entry.choices.length < 2 || entry.choices.length > 4) throw new Error('"choices" needs 2 to 4 options');
    if (typeof entry.correct !== 'string') throw new Error('"correct" is missing (the text of the right choice)');
    const options = entry.choices.map(text), correct = text(entry.correct);
    answer = (v, r) => {
      const list = options.map(o => o(v)), right = correct(v);
      if (new Set(list).size !== list.length) return null;   // two options came out the same: draw again
      if (!list.includes(right)) throw new Error(`correct answer "${right}" is not one of the choices`);
      if (entry.shuffle) for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      return { answer: right, value: null, format: 'choice', options: list };
    };
  }
  settle();
  if (entry.unit !== undefined && typeof entry.unit !== 'string') throw new Error('"unit" must be text');

  const strict = r => {
    const v = {};
    for (const [name, draw] of vars) { v[name] = draw(v, r); if (v[name] === undefined) return null; }
    if (!where.every(w => w(v))) return null;
    const a = answer(v, r);
    if (!a) return null;
    const q = { prompt: ask(v), hint: hint(v), steps: steps.map(s => s(v)), data: v, ...a };
    if (art) q.art = art(v);
    if (entry.unit) q.unit = entry.unit;
    return q;
  };
  const prefix = grade === 0 ? 'gk' : 'g' + grade;
  return { id: entry.id ?? `${prefix}-p${index + 1}`, topic: entry.topic, standard: entry.standard, file: true, entry, strict,
    gen(r) { try { return strict(r); } catch { return null; } } };
}

// Turns a file's entries into generators by tier. Entries that cannot be read are listed in `errors` and left out.
export function compileProblems(entries, grade) {
  const tiers = { 1: [], 2: [], 3: [] }, errors = [], ids = new Set();
  if (!Array.isArray(entries)) return { tiers, errors: ['the file must `export default [ ... ]`'] };
  entries.forEach((entry, index) => {
    try {
      const g = build(entry, grade, index);
      if (ids.has(g.id)) throw new Error(`id "${g.id}" is used twice`);
      ids.add(g.id);
      tiers[entry.tier].push(g);
    } catch (e) { errors.push(`problem ${index + 1}${entry?.topic ? ` (${entry.topic})` : ''}: ${e.message}`); }
  });
  return { tiers, errors };
}

// Loads every grade's file. A file that is missing or broken is reported and skipped, so the game still starts.
async function load() {
  const out = {};
  await Promise.all(Object.entries(PROBLEM_FILES).map(async ([grade, name]) => {
    let result;
    try { result = compileProblems((await import('../problems/' + name)).default, Number(grade)); }
    catch (e) { result = { tiers: { 1: [], 2: [], 3: [] }, errors: [`could not be loaded: ${e.message}`] }; }
    for (const e of result.errors) console.warn(`problems/${name}: ${e}`);
    out[grade] = { name, ...result };
  }));
  return out;
}
export const LOADED = await load();
