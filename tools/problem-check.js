// Checks every entry in problems/*.js by generating it many times. Used by `npm test` and `npm run problems`.
import { LOADED } from '../src/problem-files.js';
import { checkAnswer, parseAnswer, gradeName } from '../src/questions.js';

export function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const G = (a, b) => (b ? G(b, a % b) : Math.abs(a));
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const withCommas = s => s.replace(/^(-?)(\d+)/, (_, m, i) => m + i.replace(/\B(?=(\d{3})+(?!\d))/g, ','));
const standalone = (text, tok) => new RegExp(`(^|[^\\d./])${esc(tok)}(?![\\d/]|\\.\\d)`).test(text);
const sigDigits = a => a.replace(/[-.]/g, '').replace(/^0+/, '').replace(/0+$/, '').length;
function nice(q) {
  const a = q.answer;
  if (q.format === 'number' && q.unit === '$') return /^\d+(\.\d\d)?$/.test(a);   // dollars, or dollars and cents
  if (q.format === 'number') return /^-?\d+(\.\d{1,3})?$/.test(a) && !/\.\d*0$/.test(a);
  let m = a.match(/^(-?\d+)\/(\d+)$/);
  if (m) return +m[2] > 1 && G(+m[1], +m[2]) === 1;
  m = a.match(/^(\d+) (\d+)\/(\d+)$/);
  return !!m && +m[2] < +m[3] && G(+m[2], +m[3]) === 1 && +m[1] > 0;
}

// "3 + 4 = 7" written out in a prompt or step must be true.
const N = '(\\d[\\d,]*(?:\\.\\d+)?)';
const SUM = new RegExp(`(?<![\\d.,/+−×÷(=] ?)${N} ([+−×÷]) ${N} = ${N}(?![\\d,.]*[\\d/]| ?[+−×÷/]| R| r)`, 'g');
export function falseSums(text) {
  const bad = [];
  for (const [all, x, op, y, z] of text.matchAll(SUM)) {
    const [a, b, c] = [x, y, z].map(s => Number(s.replace(/,/g, '')));
    const v = op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;
    if (Math.abs(v - c) > 1e-9) bad.push(all);
  }
  return bad;
}

// Largest answer allowed in each grade unless the entry sets its own "max".
export const MAX = { 0: 20, 1: 120, 2: 1000, 3: 1000, 4: 99999, 5: 99999, 6: 99999 };
export const PROMPT = { 0: 90, 1: 100, 2: 160, 3: 160, 4: 160, 5: 160, 6: 160 };

// Returns a list of problems found with one generator; empty when it is fine.
export function auditGenerator(g, entry, grade, { samples = 300, seed = 1 } = {}) {
  const rng = seeded(seed), found = new Set(), questions = [];
  let made = 0, leaks = 0;
  const code = grade === 0 ? 'K' : String(grade);
  if (!g.standard.startsWith(code + '.')) found.add(`standard "${g.standard}" should start with "${code}."`);
  for (let i = 0; i < samples; i++) {
    let q;
    try { q = g.strict(rng); } catch (e) { found.add(e.message); continue; }
    if (!q) continue;
    made++;
    const ctx = `"${q.prompt}" -> ${q.answer}`, all = [q.prompt, q.hint, ...q.steps, q.art ?? ''].join('\n');
    for (const bad of ['NaN', 'undefined', 'Infinity']) if (all.includes(bad) || q.answer.includes(bad)) found.add(`${ctx}: shows "${bad}"`);
    if (q.prompt.length > PROMPT[grade]) found.add(`${ctx}: question is longer than ${PROMPT[grade]} characters`);
    if (q.steps.some(s => !s.trim()) || !q.hint.trim()) found.add(`${ctx}: empty hint or step`);
    if (q.art && q.art.split('\n').some(line => [...line].length > 16)) found.add(`${ctx}: a row of pictures is too long for a phone (16 at most)`);
    if (/^dollars?$/i.test(q.unit || '')) found.add(`${ctx}: use unit '$' for money so the answer shows as $5.50`);
    if (/\b1 (?!more\b|less\b|ten\b|hundred\b|of\b|is\b|and\b|to\b|or\b)[a-z]+(?<!ss)s\b/.test(q.prompt)) found.add(`${ctx}: reads like "1 things"; use plural() or start the range at 2`);
    for (const s of falseSums(all)) found.add(`${ctx}: "${s}" is not true`);
    if (!checkAnswer(q, q.answer)) found.add(`${ctx}: its own answer is not accepted`);
    const forms = [q.answer, withCommas(q.answer)], last = q.steps[q.steps.length - 1];
    // A negative answer is typed with a hyphen but printed with a minus sign.
    if (!forms.some(f => last.includes(f) || last.replace(/−/g, '-').includes(f))) found.add(`${ctx}: the last step "${last}" should show the answer`);
    if (q.answer.length >= 2 && forms.some(f => standalone(q.hint.replace(/−/g, '-'), f))) { leaks++; continue; }
    if (q.format === 'choice') {
      if (new Set(q.options).size !== q.options.length || !q.options.includes(q.answer)) found.add(`${ctx}: choices are wrong`);
    } else {
      const top = entry.max ?? MAX[grade];
      if (Math.abs(q.value) > top) found.add(`${ctx}: answer is above ${top} (set "max" to allow it)`);
      if (!nice(q)) found.add(`${ctx}: answer is not a tidy number`);
      if (Math.abs(parseAnswer(q.answer) - q.value) > 1e-9) found.add(`${ctx}: answer text and value differ`);
      if (grade <= 2 && !(Number.isInteger(q.value) && q.value >= 0)) found.add(`${ctx}: answers up to grade 2 are whole numbers`);
      if (q.format === 'number' && sigDigits(q.answer) > (q.answer.includes('.') ? 3 : 4)) found.add(`${ctx}: too many digits to work out in your head`);
      if (q.format === 'fraction' && +q.answer.split('/')[1] > 24) found.add(`${ctx}: bottom number above 24`);
    }
    questions.push(q);
  }
  if (made < samples * .1) found.add(`only ${made} of ${samples} tries made a question: loosen "where" or the ranges`);
  else if (leaks > made * .5) found.add('the hint gives the answer away most of the time');
  return { errors: [...found].slice(0, 6), questions };
}

// Every file, every entry: [{ grade, file, index, id, topic, tier, errors, questions }]
export function auditAll(options) {
  const out = [];
  for (const [grade, { name, tiers, errors }] of Object.entries(LOADED)) {
    for (const e of errors) out.push({ grade: +grade, file: name, id: '-', topic: '', tier: 0, errors: [e], questions: [] });
    for (const tier of [1, 2, 3]) for (const g of tiers[tier]) {
      out.push({ grade: +grade, file: name, id: g.id, topic: g.topic, tier, standard: g.standard, ...auditGenerator(g, g.entry, +grade, options) });
    }
  }
  return out;
}
export { gradeName };
