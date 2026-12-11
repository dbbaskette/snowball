import test from 'node:test';
import assert from 'node:assert/strict';
import { TIERS, makeQuestion, parseAnswer, checkAnswer } from '../src/questions.js';

function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const G = (a, b) => (b ? G(b, a % b) : Math.abs(a));
const sgn = (x, y) => (x > y ? '>' : x < y ? '<' : '=');
const sum = xs => xs.reduce((s, x) => s + x, 0);

// Independent solvers: recompute the expected value (or choice) from q.data only.
const SOLVE = {
  'g4-mult-3x1': d => d.a * d.b,
  'g4-div-3by1': d => d.a / d.b,
  'g4-frac-like': d => (d.op === '+' ? d.a + d.b : d.a - d.b) / d.d,
  'g4-rect-area-perim': d => (d.kind === 'area' ? d.l * d.w : 2 * d.l + 2 * d.w),
  'g4-round': d => Math.floor(d.n / d.place + 0.5) * d.place,
  'g4-prime-composite': d => {
    for (let k = 2; k < d.n; k++) if (d.n % k === 0) return 'composite';
    return 'prime';
  },
  'g4-mult-2x2': d => d.a * d.b,
  'g4-mult-4x1': d => d.a * d.b,
  'g4-div-remainder': d => (d.ask === 'full' ? Math.floor(d.n / d.c) : d.n % d.c),
  'g4-whole-x-frac': d => d.k * d.a / d.b,
  'g4-decimal-fractions': d => ({ add: () => d.t / 10 + d.h / 100, todec: () => d.h / 100, tohund: () => d.t * 10 })[d.kind](),
  'g4-convert': d => d.n * d.factor + d.e,
  'g4-angle': d => d.total - sum(d.known),
  'g4-remainder-word': d => (d.mode === 'ceil' ? Math.ceil(d.g * d.s / d.c) : Math.floor(d.g * d.s / d.c)),
  'g4-mixed-like': d => (d.op === '+' ? d.n1 + d.n2 : d.n1 - d.n2) / d.d,
  'g4-compare-frac': d => sgn(d.a * d.d, d.c * d.b),
  'g4-area-to-perim': d => 2 * (d.side + d.area / d.side),
  'g4-pattern': d => { let t = d.start; for (let i = 1; i < d.nth; i++) t = t * d.m + d.sign * d.k; return t; },
  'g4-multistep': d => d.c * d.p + d.b - d.t,

  'g5-dec-addsub': d => (d.op === '+' ? d.a + d.b : d.a - d.b) / 100,
  'g5-pow10': d => (d.op === '*' ? d.m / 10 ** d.p * 10 ** d.k : d.m / 10 ** d.p / 10 ** d.k),
  'g5-mult-3x2': d => d.a * d.b,
  'g5-order-ops': d => [
    () => d.a * (d.b + d.c) - d.d,
    () => (d.a - d.b) * d.c + d.d,
    () => (d.a + d.b * d.c) / d.e,
    () => d.a * (d.b - (d.c - d.d)),
  ][d.t](),
  'g5-compare-dec': d => sgn(d.x, d.y),
  'g5-div-4by2': d => d.n / d.d,
  'g5-frac-unlike': d => (d.op === '+' ? d.a / d.b + d.c / d.d : d.a / d.b - d.c / d.d),
  'g5-frac-mult': d => (d.a / d.b) * (d.c / d.d),
  'g5-dec-mult': d => (d.m1 / 10 ** d.p1) * (d.m2 / 10 ** d.p2),
  'g5-volume': d => (d.mode === 'volume' ? d.l * d.w * d.h : (d.l * d.w * d.h) / (d.l * d.w)),
  'g5-round-dec': d => { const u = 10 ** (3 - d.places); return Math.floor(d.x / u + 0.5) * u / 1000; },
  'g5-unitfrac-div': d => (d.mode === 'frac/whole' ? 1 / d.a / d.w : d.w * d.a),
  'g5-dec-div': d => (d.m * d.q / 10 ** d.p) / (d.m / 10 ** d.p),
  'g5-mixed-mult': d => (d.n1 / d.b) * (d.n2 / d.d),
  'g5-metric-dec': d => (d.dir === 'down' ? d.n / 10 ** d.p * d.factor : d.n / 10 ** d.p / d.factor),
  'g5-composite-volume': d => d.A[0] * d.A[1] * d.A[2] + d.B[0] * d.B[1] * d.B[2],
  'g5-frac-word': d => d.T - d.a / d.b - d.c / d.d,

  'g6-equiv-ratio': d => d.b * d.c / d.a,
  'g6-unit-rate': d => (d.kind === 'money' ? d.cents / d.n / 100 : d.dist / d.h),
  'g6-percent-of': d => d.p / 100 * d.w,
  'g6-exponent': d => (d.n / d.d) ** d.e,
  'g6-gcf-lcm': d => (d.kind === 'gcf' ? G(d.a, d.b) : d.a * d.b / G(d.a, d.b)),
  'g6-dec-addsub': d => (d.a + d.b + (d.op === '+' ? d.c : -d.c)) / 100,
  'g6-dec-mult': d => (d.m1 / 10 ** d.p1) * (d.m2 / 10 ** d.p2),
  'g6-frac-div': d => (d.a / d.b) / (d.c / d.d),
  'g6-eval-expr': d => [
    () => d.a * d.x ** 2 - d.b,
    () => d.x ** 3 + d.a * d.x,
    () => d.a * (d.x + d.b) ** 2,
    () => (d.x ** 2 + d.a) / d.b,
  ][d.t](),
  'g6-one-step-eq': d => ({
    div: () => d.c * d.a, add: () => d.c - d.a, sub: () => d.c + d.a, mul: () => d.c / d.a, frac: () => d.c * d.ad / d.an,
  })[d.kind](),
  'g6-percent-whole': d => d.part / (d.p / 100),
  'g6-dec-div': d => (d.m * d.q / 10 ** (d.pm + d.pq)) / (d.m / 10 ** d.pm),
  'g6-multidigit-div': d => d.n / d.d,
  'g6-mean-median': d => {
    if (d.stat === 'mean') return sum(d.values) / d.values.length;
    const s = [...d.values].sort((a, b) => a - b), n = s.length;
    return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  },
  'g6-area-poly': d => ({
    tri: () => 0.5 * d.b * d.h, trap: () => 0.5 * (d.b1 + d.b2) * d.h, house: () => d.w * d.hr + 0.5 * d.w * d.ht,
  })[d.kind](),
  'g6-coord-distance': d => Math.hypot(d.P[0] - d.Q[0], d.P[1] - d.Q[1]),
  'g6-compare-rational': d => sgn(d.an * d.bd, d.bn * d.ad),
  'g6-ratio-convert': d => (d.dir === 'up' ? d.given / d.factor : d.given * d.factor),
  'g6-volume-frac': d => d.E.reduce((v, [n, m]) => v * n / m, 1),
  'g6-distributive': d => [
    () => d.a * (d.x + d.b) + d.c * d.x,
    () => d.a * (d.x + d.b) - d.c * d.x,
    () => d.a * d.x + d.b + d.c * d.x - d.d,
  ][d.t](),
};

const withCommas = s => s.replace(/^(-?)(\d+)/, (_, m, i) => m + i.replace(/\B(?=(\d{3})+(?!\d))/g, ','));
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const standalone = (text, tok) => new RegExp(`(^|[^\\d./])${esc(tok)}(?![\\d/]|\\.\\d)`).test(text);

function isNice(q) {
  const a = q.answer;
  if (q.format === 'number') return /^-?\d+(\.\d{1,3})?$/.test(a) && !/\.\d*0$/.test(a);
  let m = a.match(/^(-?\d+)\/(\d+)$/);
  if (m) return +m[2] > 1 && G(+m[1], +m[2]) === 1;
  m = a.match(/^(\d+) (\d+)\/(\d+)$/);
  if (m) return +m[2] < +m[3] && G(+m[2], +m[3]) === 1 && +m[1] > 0;
  return /^-?\d+$/.test(a);
}

const SAMPLES = Number(process.env.QSAMPLES) || 400;
for (const grade of [4, 5, 6]) {
  for (let tier = 1; tier <= TIERS; tier++) {
    test(`grade ${grade} tier ${tier}: ${SAMPLES} questions are well-formed and correct`, () => {
      const rng = mulberry32(grade * 1000 + tier);
      const ids = new Set();
      for (let i = 0; i < SAMPLES; i++) {
        const q = makeQuestion(grade, tier, { rng });
        const ctx = `${q.id}: ${q.prompt}`;
        ids.add(q.id);
        assert.equal(q.grade, grade); assert.equal(q.tier, tier);
        for (const k of ['id', 'topic', 'standard', 'prompt', 'answer', 'format', 'hint']) assert.equal(typeof q[k], 'string', `${ctx} ${k}`);
        assert.ok(q.standard.startsWith(`${grade}.`), ctx);
        assert.ok(['number', 'fraction', 'choice'].includes(q.format), ctx);
        assert.ok(q.prompt.length <= 160, ctx);
        assert.ok(Array.isArray(q.steps) && q.steps.length >= 1 && q.steps.length <= 4, ctx);
        assert.ok(q.data && typeof q.data === 'object', ctx);
        if (q.unit !== undefined) assert.equal(typeof q.unit, 'string');
        const all = JSON.stringify(q);
        for (const bad of ['NaN', 'undefined', 'Infinity']) assert.ok(!all.includes(bad), `${ctx} contains ${bad}`);
        assert.ok(checkAnswer(q, q.answer), ctx);
        const solver = SOLVE[q.id];
        assert.ok(solver, `missing solver for ${q.id}`);
        if (q.format === 'choice') {
          assert.equal(q.value, null);
          assert.ok(Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 4 && q.options.includes(q.answer), ctx);
          assert.equal(solver(q.data), q.answer, ctx);
        } else {
          assert.equal(q.options, undefined, ctx);
          assert.ok(Number.isFinite(q.value) && !Object.is(q.value, -0), ctx);
          assert.ok(Math.abs(q.value) < 100000, ctx);
          assert.ok(Math.abs(solver(q.data) - q.value) < 1e-9, `${ctx} expected ${solver(q.data)} got ${q.value}`);
          assert.ok(checkAnswer(q, String(q.value)), ctx);
          assert.equal(checkAnswer(q, String(q.value + 1)), false, ctx);
          assert.ok(isNice(q), `${ctx} answer not nice: ${q.answer}`);
          assert.ok(Math.abs(parseAnswer(q.answer) - q.value) < 1e-9, ctx);
        }
        const forms = [q.answer, withCommas(q.answer)];
        if (q.answer.length >= 2) for (const fm of forms) assert.ok(!standalone(q.hint, fm), `${ctx} hint leaks ${fm}`);
        const last = q.steps[q.steps.length - 1];
        assert.ok(forms.some(fm => last.includes(fm)), `${ctx} last step "${last}" lacks ${q.answer}`);
      }
      assert.ok(ids.size >= 4, `only ${ids.size} generators`);
    });
  }
}

// Mental-math size rules: every item should be doable in ~10–20 s.
const MAX_VALUE = {
  'g4-frac-like': 2, 'g4-whole-x-frac': 9, 'g4-decimal-fractions': 90, 'g5-frac-unlike': 2, 'g5-frac-mult': 1,
  'g4-mult-3x1': 9000, 'g4-div-3by1': 200, 'g4-rect-area-perim': 225, 'g4-round': 95000, 'g4-mult-2x2': 4500,
  'g4-mult-4x1': 60000, 'g4-div-remainder': 33, 'g4-convert': 10000, 'g4-angle': 180, 'g4-remainder-word': 24,
  'g4-mixed-like': 13, 'g4-area-to-perim': 42, 'g4-pattern': 120, 'g4-multistep': 300,
  'g5-dec-addsub': 20, 'g5-pow10': 9990, 'g5-mult-3x2': 30000, 'g5-order-ops': 150, 'g5-div-4by2': 90,
  'g5-dec-mult': 40, 'g5-volume': 300, 'g5-round-dec': 100, 'g5-unitfrac-div': 81, 'g5-dec-div': 40,
  'g5-mixed-mult': 50, 'g5-metric-dec': 100000, 'g5-composite-volume': 250, 'g5-frac-word': 4,
  'g6-equiv-ratio': 90, 'g6-unit-rate': 13, 'g6-percent-of': 300, 'g6-exponent': 10000, 'g6-gcf-lcm': 60,
  'g6-dec-addsub': 10, 'g6-dec-mult': 25, 'g6-frac-div': 8, 'g6-eval-expr': 200, 'g6-one-step-eq': 60,
  'g6-percent-whole': 400, 'g6-dec-div': 90, 'g6-multidigit-div': 150, 'g6-mean-median': 25, 'g6-area-poly': 100,
  'g6-coord-distance': 24, 'g6-ratio-convert': 300, 'g6-volume-frac': 30, 'g6-distributive': 150,
};
const MAX_DEN = { 'g4-decimal-fractions': 100, 'g5-unitfrac-div': 81, 'g5-frac-mult': 30, 'g6-exponent': 25, 'g6-frac-div': 40 };
const BIG_INT_OK = new Set(['g4-mult-4x1']); // 4-digit × 1-digit with zeros, e.g. 3,020 × 4
const sigDigits = a => a.replace(/[-.]/g, '').replace(/^0+/, '').replace(/0+$/, '').length;

test('every generator stays within mental-math size limits', () => {
  for (const grade of [4, 5, 6]) for (let tier = 1; tier <= TIERS; tier++) {
    const rng = mulberry32(31 * grade + tier);
    for (let i = 0; i < 3000; i++) {
      const q = makeQuestion(grade, tier, { rng }), ctx = `${q.id}: ${q.prompt} -> ${q.answer}`;
      if (q.format === 'choice') continue;
      assert.ok(q.id in MAX_VALUE, `no size limit for ${q.id}`);
      assert.ok(Math.abs(q.value) <= MAX_VALUE[q.id], ctx);
      if (q.format === 'number') {
        if (q.answer.includes('.')) assert.ok(sigDigits(q.answer) <= 3, `${ctx}: decimal answer has > 3 significant digits`);
        else assert.ok(sigDigits(q.answer) <= (BIG_INT_OK.has(q.id) ? 5 : 4), `${ctx}: too many significant digits`);
      } else {
        const den = +q.answer.split('/')[1];
        assert.ok(den <= (MAX_DEN[q.id] ?? 24), `${ctx}: denominator too large`);
      }
      // operand checks
      const d = q.data;
      if (q.id === 'g4-div-remainder') assert.ok(d.n <= 99, ctx);
      if (q.id === 'g4-remainder-word') assert.ok(d.g * d.s <= 72 && d.c <= 9, ctx);
      if (q.id === 'g5-dec-mult') assert.ok(d.p1 + d.p2 <= 2, `${ctx}: grade 5 products stay to hundredths`);
      if (q.id === 'g5-frac-unlike') assert.ok(d.b * d.d / G(d.b, d.d) <= 24, ctx);
      if (q.id === 'g6-mean-median') assert.ok(d.values.length <= 6 && Math.max(...d.values) <= 25, ctx);
      if (q.id === 'g4-mult-3x1') assert.ok(d.a % 100 % 10 === 0 || d.a % 100 < 10, `${ctx}: needs a zero digit`);
    }
  }
});

test('grade 4 mixed numbers keep like denominators in the prompt', () => {
  const rng = mulberry32(4);
  for (let i = 0; i < 300; i++) {
    const q = makeQuestion(4, 3, { rng, avoid: ['g4-remainder-word', 'g4-compare-frac', 'g4-area-to-perim', 'g4-pattern', 'g4-multistep'] });
    const dens = [...q.prompt.matchAll(/\d+ \d+\/(\d+)/g)].map(m => m[1]);
    assert.equal(dens.length, 2, q.prompt);
    assert.equal(dens[0], dens[1], q.prompt);
  }
});

test('fraction-division servings context always has more than one serving', () => {
  const rng = mulberry32(6);
  for (let i = 0; i < 2000; i++) {
    const q = makeQuestion(6, 2, { rng });
    if (q.id === 'g6-frac-div' && q.prompt.includes('servings')) assert.ok(q.value > 1, q.prompt);
  }
});

test('every grade × tier offers at least 4 generators and ids are unique across the bank', () => {
  const owner = new Map();
  for (const grade of [4, 5, 6]) for (let tier = 1; tier <= TIERS; tier++) {
    const rng = mulberry32(7 + grade * tier), seen = new Set();
    for (let i = 0; i < 300; i++) seen.add(makeQuestion(grade, tier, { rng }).id);
    assert.ok(seen.size >= 4);
    for (const id of seen) {
      assert.ok(id.startsWith(`g${grade}-`), id);
      assert.ok(!owner.has(id) || owner.get(id) === `${grade}/${tier}`, `${id} reused`);
      owner.set(id, `${grade}/${tier}`);
    }
  }
});

test('avoid steers away from recently used generators, with fallback', () => {
  for (const grade of [4, 5, 6]) for (let tier = 1; tier <= TIERS; tier++) {
    const rng = mulberry32(99 + grade + tier), all = new Set();
    for (let i = 0; i < 300; i++) all.add(makeQuestion(grade, tier, { rng }).id);
    const ids = [...all], keep = ids[0], avoid = ids.slice(1);
    for (let i = 0; i < 50; i++) assert.equal(makeQuestion(grade, tier, { rng, avoid }).id, keep);
    const partial = ids.slice(0, 2);
    for (let i = 0; i < 50; i++) assert.ok(!partial.includes(makeQuestion(grade, tier, { rng, avoid: partial }).id));
    assert.ok(ids.includes(makeQuestion(grade, tier, { rng, avoid: ids }).id));
  }
});

test('makeQuestion rejects unknown grade or tier', () => {
  assert.throws(() => makeQuestion(3, 1));
  assert.throws(() => makeQuestion(4, 4));
});

test('parseAnswer accepts common typed forms', () => {
  const cases = [['1482', 1482], ['1,482', 1482], [' 1482 ', 1482], ['-7', -7], ['−7', -7], ['.5', 0.5], ['0.50', 0.5],
    ['3/4', 0.75], ['12/8', 1.5], ['1 3/4', 1.75], ['-1/2', -0.5], ['0', 0], ['12,345.5', 12345.5]];
  for (const [s, v] of cases) assert.ok(Math.abs(parseAnswer(s) - v) < 1e-12, s);
  assert.ok(!Object.is(parseAnswer('-0'), -0));
});

test('parseAnswer rejects garbage', () => {
  for (const s of ['abc', '1/0', '', '   ', '3//4', '1.2.3', '1 0/0', '1,2', '--3', '3/', '/4', 'x5', '1 1/2/3', null, undefined]) {
    assert.equal(parseAnswer(s), null, String(s));
  }
});

test('checkAnswer accepts equivalent forms and exact choice matches', () => {
  const f = { format: 'fraction', answer: '3/4', value: 0.75 };
  for (const s of ['3/4', '0.75', '6/8', '.75']) assert.ok(checkAnswer(f, s), s);
  assert.equal(checkAnswer(f, '0.7'), false);
  const m = { format: 'fraction', answer: '3/2', value: 1.5 };
  assert.ok(checkAnswer(m, '1 1/2')); assert.ok(checkAnswer(m, '1.5'));
  const c = { format: 'choice', answer: '>', value: null, options: ['>', '<', '='] };
  assert.ok(checkAnswer(c, ' > ')); assert.equal(checkAnswer(c, '<'), false);
});
