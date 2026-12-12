import test from 'node:test';
import assert from 'node:assert/strict';
import { PROBLEM_FILES, compileProblems } from '../src/problem-files.js';
import { auditAll, auditGenerator, falseSums, seeded } from '../tools/problem-check.js';
import { makeQuestion, GRADES, TIERS, answerLabel, checkAnswer } from '../src/questions.js';

const one = (entry, grade = 2) => compileProblems([entry], grade);
const base = { tier: 1, topic: 'Adding', standard: '2.OA.B.2', ask: '{a} + {b} = ?', vars: { a: [1, 9], b: [1, 9] }, answer: 'a + b',
  hint: 'Count on from the bigger number.', steps: ['{a} + {b} = {a + b}'] };

test('every problem file loads and every entry in it makes sound questions', () => {
  const report = auditAll({ samples: Number(process.env.QSAMPLES) || 300 });
  const bad = report.filter(p => p.errors.length).map(p => `problems/${p.file} ${p.id} (${p.topic}):\n    ${p.errors.join('\n    ')}`);
  assert.equal(bad.length, 0, '\n' + bad.join('\n'));
  assert.deepEqual(Object.keys(PROBLEM_FILES).map(Number), GRADES);
});

test('each grade file adds problems to all three tiers', () => {
  const report = auditAll({ samples: 20 });
  for (const grade of GRADES) for (let tier = 1; tier <= TIERS; tier++) {
    const n = report.filter(p => p.grade === grade && p.tier === tier).length;
    assert.ok(n >= 8, `grade ${grade} tier ${tier} has only ${n} problems in its file`);
  }
});

test('file problems are served by the question bank', () => {
  for (const grade of GRADES) {
    const rng = seeded(grade + 5), ids = new Set();
    for (let i = 0; i < 400; i++) ids.add(makeQuestion(grade, 1, { rng }).id);
    assert.ok([...ids].some(id => /-p\d+$/.test(id)), `grade ${grade} served no file problems`);
  }
});

test('an entry becomes a question with its blanks filled in', () => {
  const { tiers, errors } = one(base);
  assert.deepEqual(errors, []);
  const q = tiers[1][0].gen(seeded(3));
  assert.match(q.prompt, /^\d \+ \d = \?$/);
  assert.equal(q.value, q.data.a + q.data.b);
  assert.equal(q.steps[0], `${q.data.a} + ${q.data.b} = ${q.value}`);
  assert.equal(tiers[1][0].id, 'g2-p1');
});

test('ranges can depend on earlier vars, lists pick a word, and where filters', () => {
  const { tiers, errors } = one({ ...base, ask: '{name} has {a} {thing} and gives away {b}. How many are left?',
    vars: { name: { of: ['Mia', 'Leo'] }, thing: { of: ['sleds', 'hats'] }, a: [10, 90, 10], b: [10, 'a - 10', 10] }, where: 'a != b',
    answer: 'a - b', steps: ['{a} − {b} = {a - b}'] });
  assert.deepEqual(errors, []);
  const rng = seeded(8);
  for (let i = 0; i < 200; i++) {
    const q = tiers[1][0].gen(rng);
    if (!q) continue;
    assert.ok(q.data.a % 10 === 0 && q.data.b % 10 === 0 && q.data.b < q.data.a && q.value > 0, q.prompt);
    assert.match(q.prompt, /^(Mia|Leo) has \d0 (sleds|hats)/);
  }
});

test('fractions are reduced, mixed numbers and choices work', () => {
  const frac = one({ ...base, standard: '3.NF.A.1', ask: 'Shade {n} of {d} parts. What fraction?', vars: { d: { of: [4, 6, 8] }, n: [1, 'd - 1'] },
    answer: undefined, fraction: ['n', 'd'], steps: ['{n}/{d} = {frac(n, d)}'] }, 3).tiers[1][0];
  const rng = seeded(2);
  for (let i = 0; i < 50; i++) { const q = frac.gen(rng); assert.match(q.answer, /^\d\/\d$/); assert.ok(Math.abs(q.value - q.data.n / q.data.d) < 1e-9); }
  const mixed = one({ ...base, answer: undefined, fraction: ['7', '2'], mixed: true, steps: ['7/2 = 3 1/2'] }).tiers[1][0].gen(rng);
  assert.equal(mixed.answer, '3 1/2');
  const pick = one({ ...base, answer: undefined, ask: 'Which is bigger?', choices: ['{a}', '{b}'], correct: '{max(a, b)}', where: 'a != b',
    steps: ['{max(a, b)} is bigger.'] }).tiers[1][0];
  for (let i = 0; i < 50; i++) { const q = pick.gen(rng); if (q) { assert.equal(q.format, 'choice'); assert.equal(q.answer, String(Math.max(q.data.a, q.data.b))); } }
});

test('formulas follow the usual order of operations and helpers', () => {
  const calc = (answer, vars = {}) => one({ ...base, ask: 'x', vars, answer, steps: ['{' + answer + '}'], max: 1e6 }).tiers[1][0].strict(seeded(1)).value;
  assert.equal(calc('2 + 3 * 4'), 14);
  assert.equal(calc('(2 + 3) * 4'), 20);
  assert.equal(calc('20 - 6 - 4'), 10);
  assert.equal(calc('17 % 5 + floor(17 / 5)'), 5);
  assert.equal(calc('a > 3 ? 100 : 7', { a: 5 }), 100);
  assert.equal(calc('gcd(12, 18) + lcm(4, 6) + max(1, 9) + abs(0 - 2)'), 29);
  assert.equal(calc('2 × 3 − 1'), 5);
  assert.equal(calc('round(2.345, 2) * 100'), 235);
});

test('mistakes in an entry are reported, not thrown', () => {
  const err = entry => one(entry).errors.join(' ');
  assert.match(err({ ...base, tier: 4 }), /tier/);
  assert.match(err({ ...base, answer: 'a + c' }), /"c" is not one of the vars/);
  assert.match(err({ ...base, ask: '{a} + {b = ?' }), /unmatched/);
  assert.match(err({ ...base, hints: 'x' }), /unknown field "hints"/);
  assert.match(err({ ...base, steps: [] }), /steps/);
  assert.match(err({ ...base, answer: 'a +' }), /ends too soon/);
  assert.match(err({ ...base, choices: ['1', '2'] }), /exactly one/);
  assert.equal(one(base).errors.length, 0);
  assert.match(compileProblems('nope', 2).errors[0], /export default/);
});

test('the checker catches wrong sums, missing answers and impossible limits', () => {
  const audit = (entry, grade = 2) => auditGenerator(one(entry, grade).tiers[entry.tier][0], entry, grade, { samples: 100 }).errors.join(' | ');
  assert.equal(audit(base), '');
  assert.match(audit({ ...base, steps: ['{a} + {b} = {a * b + 50}'] }), /is not true/);
  assert.match(audit({ ...base, steps: ['Add them up.'] }), /should show the answer/);
  assert.match(audit({ ...base, where: 'a > 9' }), /loosen/);
  assert.match(audit({ ...base, vars: { a: [600, 900], b: [600, 900] } }), /above 1000/);
  assert.match(audit({ ...base, answer: 'a / 4' }), /whole numbers|tidy/);
  assert.match(audit({ ...base, standard: '3.OA.A.1' }), /should start with "2\."/);
  assert.deepEqual(falseSums('12 × 3 = 36, then 36 + 4 = 41'), ['36 + 4 = 41']);
  assert.deepEqual(falseSums('2 + 3 × 4 = 14 and 17 ÷ 5 = 3 R 2 and 1/2 + 2 = 2 1/2'), []);
});

test('money answers show dollars and cents and accept a typed dollar sign', () => {
  const { tiers, errors } = compileProblems([
    { tier: 1, topic: 'Money', standard: '4.MD.A.2', ask: 'Pay ${money(a / 4)} twice. How much is that?', vars: { a: [1, 9] },
      answer: 'a / 2', unit: '$', hint: 'Double it.', steps: ['2 × ${money(a / 4)} = ${money(a / 2)}'] }
  ], 4);
  assert.deepEqual(errors, []);
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const q = tiers[1][0].gen(Math.random);
    seen.add(q.answer);
    assert.match(q.answer, /^\d+(\.\d\d)?$/);
    assert.equal(answerLabel(q), '$' + q.answer);
    assert.ok(checkAnswer(q, '$' + q.answer) && checkAnswer(q, String(q.value)));
  }
  assert.ok(seen.has('2.50') && seen.has('3'));
  assert.equal(answerLabel({ answer: '12', unit: 'cm' }), '12 cm');
});
