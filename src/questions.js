// Snowball Showdown question bank: on-grade (CCSS) questions for kindergarten to
// grade 6, three difficulty tiers each. Kindergarten is grade 0; kindergarten to
// grade 3 live in questions-early.js. No dependencies.
import { EARLY } from './questions-early.js';
import { LOADED } from './problem-files.js';

export const TIERS = 3;

// ---------- helpers ----------
const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const pick = (r, xs) => xs[Math.floor(r() * xs.length)];
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const lcm = (a, b) => a / gcd(a, b) * b;
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = n => String(n).split('').map(c => SUP[c]).join('');

// Clean a float produced from exact integer/10^k arithmetic.
const clean = x => { const v = Number(x.toFixed(6)); return Object.is(v, -0) ? 0 : v; };
// Display form for prompts/steps: thousands separators, Unicode minus.
function f(x) {
  x = clean(x);
  const neg = x < 0;
  const [i, d] = String(Math.abs(x)).split('.');
  return (neg ? '−' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (d ? '.' + d : '');
}
const plain = x => String(clean(x));

function fracStr(n, d) {
  const g = gcd(n, d) || 1; n /= g; d /= g;
  if (d < 0) { n = -n; d = -d; }
  return d === 1 ? String(n) : `${n}/${d}`;
}
function mixedStr(n, d) {
  const g = gcd(n, d) || 1; n /= g; d /= g;
  if (d === 1) return String(n);
  if (n < d) return `${n}/${d}`;
  return `${Math.floor(n / d)} ${n % d}/${d}`;
}
const showMixed = (n, d) => mixedStr(n, d);
// Answer pieces
const num = v => ({ answer: plain(v), value: clean(v), format: 'number' });
const frac = (n, d, mixed = false) => {
  const g = gcd(n, d);
  return { answer: mixed ? mixedStr(n, d) : fracStr(n, d), value: n / d, format: d / g === 1 ? 'number' : 'fraction' };
};
const choice = (answer, options) => ({ answer, value: null, format: 'choice', options });
// "a = b = c" without repeating identical neighbours.
const chain = (...parts) => parts.filter((p, i) => p !== parts[i - 1]).join(' = ');

// ---------- Grade 4 ----------
// Mental-math rule: every item is solvable in ~10–20 s with at most two short
// mental steps. Grade level comes from the idea, not from long computation.
const G4 = {
  1: [
    { id: 'g4-mult-3x1', topic: 'Multi-digit multiplication', standard: '4.NBT.B.5', gen(r) {
      // A zero in the tens or ones place keeps it to two partial products.
      const h = ri(r, 1, 9), x = ri(r, 1, 9), zeroTens = r() < 0.5, b = ri(r, 2, 9);
      const a = h * 100 + (zeroTens ? x : x * 10), v = a * b, rest = a - h * 100;
      return { prompt: `${f(a)} × ${b} = ?`, ...num(v),
        hint: 'Multiply the hundreds and the rest separately, then add the two products.',
        steps: [`${h * 100} × ${b} = ${f(h * 100 * b)}`, `${rest} × ${b} = ${rest * b}`, `${f(h * 100 * b)} + ${rest * b} = ${f(v)}`],
        data: { a, b } };
    } },
    { id: 'g4-div-3by1', topic: 'Division (3-digit ÷ 1-digit)', standard: '4.NBT.B.6', gen(r) {
      const form = ri(r, 0, 2);
      let b, q;
      if (form === 0) { b = ri(r, 2, 9); q = ri(r, 2, 20) * 10; }          // 360 ÷ 4
      else if (form === 1) { b = ri(r, 2, 5); q = ri(r, 2, 9) * 10 + ri(r, 1, 9); } // 128 ÷ 4
      else { b = ri(r, 2, 5); q = 100 + ri(r, 1, 12); }                    // 505 ÷ 5
      const a = b * q;
      if (a < 100 || a > 999) return null;
      return { prompt: `${f(a)} ÷ ${b} = ?`, ...num(q),
        hint: 'Split the number into friendly parts that the divisor goes into evenly.',
        steps: [`Think: ${b} × ? = ${f(a)}`, `${b} × ${q} = ${f(a)}`, `${f(a)} ÷ ${b} = ${q}`], data: { a, b } };
    } },
    { id: 'g4-frac-like', topic: 'Like-denominator fractions', standard: '4.NF.B.3', gen(r) {
      const d = pick(r, [3, 4, 5, 6, 8, 10, 12]), add = r() < 0.6;
      let a, b;
      if (add) { a = ri(r, 1, d - 1); b = ri(r, 1, d - 1); } else { a = ri(r, 2, 2 * d - 1); b = ri(r, 1, a - 1); }
      const n = add ? a + b : a - b, op = add ? '+' : '−', ans = frac(n, d);
      return { prompt: `${a}/${d} ${op} ${b}/${d} = ?`, ...ans,
        hint: 'The pieces are the same size, so combine the numerators and keep the denominator.',
        steps: [`Same denominator: ${a} ${op} ${b} = ${n}`, chain(`${a}/${d} ${op} ${b}/${d}`, `${n}/${d}`, ans.answer)],
        data: { a, b, d, op: add ? '+' : '-' } };
    } },
    { id: 'g4-rect-area-perim', topic: 'Area and perimeter', standard: '4.MD.A.3', gen(r) {
      const l = ri(r, 11, 25), w = ri(r, 3, 9), area = r() < 0.5;
      const thing = pick(r, ['ice rink', 'snow fort floor', 'sled shed floor', 'hot cocoa tent floor']);
      const v = area ? l * w : 2 * (l + w);
      return { prompt: `A rectangular ${thing} is ${l} m long and ${w} m wide. What is its ${area ? 'area' : 'perimeter'}?`,
        ...num(v), unit: area ? 'm²' : 'm',
        hint: area ? 'Area counts square units: multiply length by width.' : 'Perimeter is the distance all the way around: two lengths plus two widths.',
        steps: area ? ['Area = length × width', `${l} × ${w} = ${v}`]
          : ['Perimeter = 2 × (length + width)', `2 × ${l + w} = ${v}`],
        data: { l, w, kind: area ? 'area' : 'perimeter' } };
    } },
    { id: 'g4-round', topic: 'Rounding whole numbers', standard: '4.NBT.A.3', gen(r) {
      const place = pick(r, [10, 100, 1000]);
      const n = ri(r, 1000, 94999);
      if (n % place === 0) return null;
      const v = Math.round(n / place) * place, name = { 10: 'ten', 100: 'hundred', 1000: 'thousand' }[place];
      const digit = Math.floor(n % place / (place / 10));
      return { prompt: `Round ${f(n)} to the nearest ${name}.`, ...num(v),
        hint: `Look at the digit just to the right of the ${name}s place: 5 or more rounds up.`,
        steps: [`The digit to the right of the ${name}s place is ${digit}.`, `${digit >= 5 ? 'Round up' : 'Round down'}: ${f(n)} → ${f(v)}`],
        data: { n, place } };
    } },
    { id: 'g4-prime-composite', topic: 'Prime or composite', standard: '4.OA.B.4', gen(r) {
      const primes = [11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];
      const tricky = [21, 27, 33, 39, 49, 51, 57, 63, 69, 77, 81, 87, 91, 93, 99];
      const n = r() < 0.5 ? pick(r, primes) : (r() < 0.7 ? pick(r, tricky) : ri(r, 10, 99));
      let p = 0;
      for (let k = 2; k * k <= n; k++) if (n % k === 0) { p = k; break; }
      const ans = p ? 'composite' : 'prime';
      return { prompt: `Is ${n} prime or composite?`, ...choice(ans, ['prime', 'composite']),
        hint: 'Test whether any whole number from 2 up to 10 divides it with no remainder.',
        steps: p ? [`Factor pair: ${p} × ${n / p} = ${n}`, `It has a factor other than 1 and itself, so it is composite.`]
          : [`No whole number from 2 to ${Math.floor(Math.sqrt(n))} divides ${n} evenly.`, `Its only factors are 1 and ${n}, so it is prime.`],
        data: { n } };
    } },
  ],
  2: [
    { id: 'g4-mult-2x2', topic: 'Multi-digit multiplication', standard: '4.NBT.B.5', gen(r) {
      const form = ri(r, 0, 3);
      let a, b, steps;
      if (form === 0) { a = 25; b = ri(r, 2, 12) * 4 + pick(r, [0, 0, 2]); if (b < 12) return null;  // 25 × 12
        steps = b % 4 ? ['25 × 4 = 100', `25 × ${b - 2} = ${25 * (b - 2)}, plus 25 × 2 = 50`] : ['25 × 4 = 100', `${b} ÷ 4 = ${b / 4}, so ${b / 4} × 100`]; }
      else if (form === 1) { a = ri(r, 2, 9) * 10; b = ri(r, 11, 49);                                  // 30 × 47
        steps = [`${a / 10} × ${b} = ${a / 10 * b}`, `Then × 10`]; }
      else if (form === 2) { a = 11; b = ri(r, 12, 45);                                                // 11 × 34
        steps = [`${b} × 10 = ${b * 10}`, `${b * 10} + ${b}`]; }
      else { a = pick(r, [12, 15, 20]); b = ri(r, 11, 25); if (b % 10 === 0) return null;                                           // 15 × 22
        steps = [`${a} × ${b - b % 10} = ${a * (b - b % 10)}`, `${a} × ${b % 10} = ${a * (b % 10)}`]; }
      const v = a * b;
      if (r() < 0.5) [a, b] = [b, a];
      return { prompt: `${a} × ${b} = ?`, ...num(v),
        hint: 'Look for a friendly split: tens and ones, a factor of ten, or groups of 25.',
        steps: [...steps, `${a} × ${b} = ${f(v)}`], data: { a, b } };
    } },
    { id: 'g4-mult-4x1', topic: 'Multi-digit multiplication', standard: '4.NBT.B.5', gen(r) {
      const T = ri(r, 1, 9), x = ri(r, 1, 9) * pick(r, [100, 10, 1]), b = ri(r, 2, 6), a = T * 1000 + x, v = a * b;
      return { prompt: `${f(a)} × ${b} = ?`, ...num(v),
        hint: 'Multiply the thousands and the rest separately, then add.',
        steps: [`${f(T * 1000)} × ${b} = ${f(T * 1000 * b)}`, `${x} × ${b} = ${f(x * b)}`, `${f(T * 1000 * b)} + ${f(x * b)} = ${f(v)}`], data: { a, b } };
    } },
    { id: 'g4-div-remainder', topic: 'Division with remainders', standard: '4.NBT.B.6', gen(r) {
      const c = ri(r, 3, 9), q = ri(r, 3, 12), rem = ri(r, 1, c - 1), n = c * q + rem, ask = r() < 0.5 ? 'full' : 'left';
      if (n > 99) return null;
      return { prompt: `${n} snowballs are packed into crates that hold ${c} each. ${ask === 'full' ? 'How many crates are completely full?' : 'How many snowballs are left over?'}`,
        ...num(ask === 'full' ? q : rem),
        hint: 'Find the biggest multiple of the crate size that fits, then decide whether the question wants the quotient or the remainder.',
        steps: [`${c} × ${q} = ${c * q}, and ${n} − ${c * q} = ${rem}`, `${n} ÷ ${c} = ${q} R ${rem}`, ask === 'full' ? `${q} crates are full.` : `${rem} snowballs are left over.`],
        data: { n, c, ask } };
    } },
    { id: 'g4-whole-x-frac', topic: 'Whole number × fraction', standard: '4.NF.B.4', gen(r) {
      const b = pick(r, [3, 4, 5, 6, 8, 10, 12]), a = ri(r, 1, b - 1), k = ri(r, 2, 9), n = k * a, ans = frac(n, b);
      if (gcd(a, b) !== 1) return null;
      const word = r() < 0.5;
      return { prompt: word ? `Each sled run takes ${a}/${b} of an hour. How many hours do ${k} runs take?` : `${k} × ${a}/${b} = ?`,
        ...ans, ...(word ? { unit: 'h' } : {}),
        hint: 'Multiply the whole number by the numerator and keep the denominator.',
        steps: [`${k} × ${a}/${b} = (${k} × ${a})/${b}`, chain(`${n}/${b}`, ans.answer)], data: { k, a, b } };
    } },
    { id: 'g4-decimal-fractions', topic: 'Tenths, hundredths and decimals', standard: '4.NF.C.5', gen(r) {
      const kind = pick(r, ['add', 'todec', 'tohund']);
      if (kind === 'add') {
        const t = ri(r, 1, 9), h = ri(r, 0, 9) * 10 + pick(r, [1, 3, 7, 9]), n = 10 * t + h;
        if (n >= 100) return null;
        return { prompt: `${t}/10 + ${h}/100 = ?`, ...frac(n, 100), hint: 'Rewrite the tenths as hundredths first, then add.',
          steps: [`${t}/10 = ${10 * t}/100`, `${10 * t}/100 + ${h}/100 = ${n}/100`], data: { kind, t, h } };
      }
      if (kind === 'todec') {
        const h = ri(r, 1, 99);
        if (h % 10 === 0) return null;
        return { prompt: `Write ${h}/100 as a decimal.`, ...num(h / 100), standard: '4.NF.C.6',
          hint: 'Hundredths fill two places to the right of the decimal point.',
          steps: [`${h}/100 means ${h} hundredths.`, `${h}/100 = ${plain(h / 100)}`], data: { kind, h } };
      }
      const t = ri(r, 1, 9);
      return { prompt: `0.${t} = ?/100`, ...num(10 * t), standard: '4.NF.C.6',
        hint: 'One tenth is the same as ten hundredths.',
        steps: [`0.${t} = ${t}/10`, `${t}/10 = ${10 * t}/100`], data: { kind, t } };
    } },
    { id: 'g4-convert', topic: 'Measurement conversion', standard: '4.MD.A.1', gen(r) {
      const U = [['km', 'm', 1000, 'kilometer', 'meters'], ['h', 'min', 60, 'hour', 'minutes'], ['lb', 'oz', 16, 'pound', 'ounces'],
        ['ft', 'in', 12, 'foot', 'inches'], ['kg', 'g', 1000, 'kilogram', 'grams'], ['min', 's', 60, 'minute', 'seconds'],
        ['yd', 'ft', 3, 'yard', 'feet'], ['gal', 'qt', 4, 'gallon', 'quarts']];
      const [big, small, factor, bigS, smallW] = pick(r, U);
      const n = ri(r, 2, factor === 16 || factor === 12 ? 5 : 9);
      const e = r() < 0.5 ? 0 : (factor === 1000 ? ri(r, 1, 19) * 50 : ri(r, 1, factor - 1));
      const v = n * factor + e;
      return { prompt: `Convert: ${n} ${big}${e ? ` ${f(e)} ${small}` : ''} = ? ${small}`, ...num(v), unit: small,
        hint: `Each ${bigS} is worth a fixed number of ${smallW}; multiply, then add any extra.`,
        steps: [`1 ${big} = ${f(factor)} ${small}`, `${n} × ${f(factor)} = ${f(n * factor)}`, ...(e ? [`${f(n * factor)} + ${f(e)} = ${f(v)}`] : [])],
        data: { n, e, factor } };
    } },
    { id: 'g4-angle', topic: 'Unknown angles', standard: '4.MD.C.7', gen(r) {
      const total = r() < 0.4 ? 90 : 180;
      let known;
      if (total === 90) known = [ri(r, 15, 75)];
      else if (r() < 0.5) known = [ri(r, 25, 155)];
      else { const a = ri(r, 4, 12) * 10; known = [a, ri(r, 2, 16 - a / 10) * 10 - pick(r, [0, 5])]; }
      const v = total - known.reduce((s, x) => s + x, 0);
      if (v <= 0) return null;
      const prompt = total === 90 ? `Two angles together make a right angle. One measures ${known[0]}°. What does the other measure?`
        : known.length === 1 ? `Two angles sit side by side on a straight line. One measures ${known[0]}°. What does the other measure?`
          : `Three angles share a vertex and together form a straight angle. Two are ${known[0]}° and ${known[1]}°. What is the third?`;
      return { prompt, ...num(v), unit: '°',
        hint: total === 90 ? 'A right angle is a square corner; subtract what you know from its measure.' : 'A straight angle is a half turn; subtract what you know from its measure.',
        steps: [`A ${total === 90 ? 'right' : 'straight'} angle measures ${total}°.`, `${total} − ${known.join(' − ')} = ${v}`], data: { total, known } };
    } },
  ],
  3: [
    { id: 'g4-remainder-word', topic: 'Interpreting remainders', standard: '4.OA.A.3', gen(r) {
      const mode = r() < 0.5 ? 'ceil' : 'floor';
      const g = ri(r, 2, 6), s = ri(r, 4, 12), c = mode === 'ceil' ? ri(r, 3, 6) : ri(r, 4, 9), n = g * s;
      if (n % c === 0 || n > 72) return null;
      const q = Math.floor(n / c), rem = n % c, v = mode === 'ceil' ? q + 1 : q;
      return { prompt: mode === 'ceil'
        ? `${g} ski clubs of ${s} skiers each line up for a lift. Each chair holds ${c} riders. How many chairs are needed to carry everyone?`
        : `A team makes ${g} batches of ${s} snowballs and packs them in crates of ${c}. How many crates can be completely filled?`,
        ...num(v),
        hint: mode === 'ceil' ? 'Find the total, divide, and decide what to do with the riders who are left over.' : 'Find the total, divide, and decide whether a partly filled crate counts.',
        steps: [`${g} × ${s} = ${n}`, `${n} ÷ ${c} = ${q} R ${rem}`,
          mode === 'ceil' ? `The ${rem} extra rider${rem > 1 ? 's need' : ' needs'} one more chair: ${q} + 1 = ${v}` : `A partly filled crate does not count, so ${v} crates.`],
        data: { g, s, c, mode } };
    } },
    { id: 'g4-mixed-like', topic: 'Mixed numbers (like denominators)', standard: '4.NF.B.3c', gen(r) {
      const d = pick(r, [3, 4, 5, 6, 8, 10, 12]), add = r() < 0.5;
      let n1 = ri(r, 1, 6) * d + ri(r, 1, d - 1), n2 = ri(r, 1, 5) * d + ri(r, 1, d - 1);
      if (!add) { if (n1 === n2) return null; if (n1 < n2) [n1, n2] = [n2, n1]; }
      const n = add ? n1 + n2 : n1 - n2, op = add ? '+' : '−', ans = frac(n, d, true);
      // Operands keep the shared denominator (4 4/6, not 4 2/3) so the like-denominator idea is visible.
      const like = k => `${Math.floor(k / d)} ${k % d}/${d}`, m1 = like(n1), m2 = like(n2), word = r() < 0.5;
      const prompt = !word ? `${m1} ${op} ${m2} = ?`
        : add ? `Ava skied ${m1} km before lunch and ${m2} km after. How many km did she ski in all?`
          : `A trail is ${m1} km long. Theo has skied ${m2} km. How many km are left?`;
      return { prompt, ...ans, ...(word ? { unit: 'km' } : {}),
        hint: add ? 'Add wholes and fractions separately, then regroup if the fraction part is a whole or more.'
          : 'If the first fraction part is too small, trade one whole for fraction pieces before subtracting.',
        steps: [`Rewrite: ${n1}/${d} ${op} ${n2}/${d}`, chain(`${n}/${d}`, ans.answer)], data: { n1, n2, d, op: add ? '+' : '-' } };
    } },
    { id: 'g4-compare-frac', topic: 'Comparing fractions', standard: '4.NF.A.2', gen(r) {
      let a, b, c, d;
      if (r() < 0.2) { b = pick(r, [2, 3, 4, 5, 6]); const k = pick(r, [2, 3, 4].filter(k => b * k <= 12)); d = b * k; a = ri(r, 1, b - 1); c = a * k; }
      else {
        const D = [2, 3, 4, 5, 6, 8, 10, 12]; b = pick(r, D); d = pick(r, D);
        if (b === d) return null;
        a = ri(r, 1, b - 1); c = ri(r, 1, d - 1);
        if (a * d === c * b || gcd(a, b) !== 1 || gcd(c, d) !== 1) return null;
      }
      if (r() < 0.5) [a, b, c, d] = [c, d, a, b];
      const ans = a * d > c * b ? '>' : a * d < c * b ? '<' : '=', L = lcm(b, d);
      return { prompt: `Which sign makes it true?  ${a}/${b} ☐ ${c}/${d}`, ...choice(ans, ['>', '<', '=']),
        hint: 'Rename both fractions with a common denominator, or compare each one to a benchmark like one half.',
        steps: [`Common denominator ${L}: ${a}/${b} = ${a * L / b}/${L} and ${c}/${d} = ${c * L / d}/${L}`, `${a * L / b} ${ans} ${c * L / d}, so ${a}/${b} ${ans} ${c}/${d}`],
        data: { a, b, c, d } };
    } },
    { id: 'g4-area-to-perim', topic: 'Missing side, then perimeter', standard: '4.MD.A.3', gen(r) {
      const w = ri(r, 3, 9), l = ri(r, w + 1, 12), area = l * w, side = r() < 0.5 ? w : l, other = area / side, v = 2 * (l + w);
      return { prompt: `A rectangular snow fort has a floor area of ${area} m². One side is ${side} m long. What is the perimeter of the floor?`,
        ...num(v), unit: 'm',
        hint: 'Use the area to find the missing side first, then go all the way around.',
        steps: [`Missing side: ${area} ÷ ${side} = ${other} m`, `Perimeter = 2 × (${side} + ${other})`, `2 × ${side + other} = ${v}`],
        data: { area, side } };
    } },
    { id: 'g4-pattern', topic: 'Number patterns', standard: '4.OA.C.5', gen(r) {
      // The first two numbers are given, so the rule is shown working once before it has to be used.
      const m = pick(r, [2, 3]), k = ri(r, 1, 5), sign = r() < 0.5 ? 1 : -1, start = ri(r, 2, 6), nth = 4;
      const terms = [start];
      while (terms.length < nth) {
        const t = terms[terms.length - 1] * m + sign * k;
        if (t <= terms[terms.length - 1]) return null;
        terms.push(t);
      }
      const v = terms[nth - 1];
      if (v > 120) return null;
      const op = sign > 0 ? '+' : '−', word = sign > 0 ? 'add' : 'subtract', place = ['1st', '2nd', '3rd', '4th'];
      const step = i => `${place[i]} number: ${terms[i - 1]} × ${m} ${op} ${k} = ${terms[i]}`;
      return { prompt: `To get the next number in this pattern, multiply by ${m}, then ${word} ${k}. The pattern begins ${terms[0]}, ${terms[1]}, … What is the 4th number?`, ...num(v),
        hint: `See how the 2nd number was made: ${terms[0]} × ${m} ${op} ${k} = ${terms[1]}. Do the same to ${terms[1]}, then once more.`,
        steps: [step(1) + ' (given)', step(2), step(3)],
        data: { start, m, k, sign, nth } };
    } },
    { id: 'g4-multistep', topic: 'Multi-step word problems', standard: '4.OA.A.3', gen(r) {
      const c = ri(r, 2, 6), p = pick(r, [10, 12, 15, 20, 25, 30, 50]), b = ri(r, 1, 4) * 5, t = ri(r, 2, Math.floor((c * p + b) / 10)) * 10 - pick(r, [0, 5]);
      const v = c * p + b - t;
      if (v <= 0) return null;
      return { prompt: pick(r, [
        `A team packs ${c} crates with ${p} snowballs each, rolls ${b} more, then throws ${t}. How many snowballs are left?`,
        `The lodge buys ${c} boxes of ${p} cocoa packets, gets ${b} extra free, and serves ${t} cups. How many packets are left?`]),
        ...num(v),
        hint: 'Find the starting total, add what was gained, then take away what was used.',
        steps: [`${c} × ${p} = ${c * p}`, `${c * p} + ${b} = ${c * p + b}`, `${c * p + b} − ${t} = ${v}`],
        data: { c, p, b, t } };
    } },
  ],
};

// ---------- Grade 5 ----------
const G5 = {
  1: [
    { id: 'g5-dec-addsub', topic: 'Decimal addition and subtraction', standard: '5.NBT.B.7', gen(r) {
      // values in hundredths
      const form = ri(r, 0, 2);
      let a, b, op;
      if (form === 0) { a = ri(r, 11, 79) * 10; b = ri(r, 11, 299); op = '+'; if (b % 10 === 0) return null; }  // 4.7 + 2.85
      else if (form === 1) { a = ri(r, 2, 20) * 100; b = ri(r, 11, 99) * 10; op = '-'; if (b % 100 === 0 || b >= a) return null; } // 10 − 3.6
      else { a = ri(r, 150, 950); b = ri(r, 11, 49) * 10; op = '-'; if (a % 10 === 0 || b >= a) return null; }    // 6.45 − 2.3
      const v = (op === '+' ? a + b : a - b) / 100, sym = op === '+' ? '+' : '−';
      if (v >= 10 && v * 100 % 10 !== 0) return null;
      return { prompt: `${f(a / 100)} ${sym} ${f(b / 100)} = ?`, ...num(v),
        hint: `Line up the decimal points and write zeros in empty places before you ${op === '+' ? 'add' : 'subtract'}.`,
        steps: [`Line up: ${(a / 100).toFixed(2)} ${sym} ${(b / 100).toFixed(2)}`, `= ${f(v)}`], data: { a, b, op } };
    } },
    { id: 'g5-pow10', topic: 'Powers of ten', standard: '5.NBT.A.2', gen(r) {
      const k = ri(r, 1, 3), mult = r() < 0.5;
      let m, p, v;
      if (mult) { p = ri(r, 1, 2); m = p === 1 ? ri(r, 11, 99) : ri(r, 101, 999); if (m % 10 === 0) return null; v = m * 10 ** k / 10 ** p; }
      else { p = k === 3 ? 0 : ri(r, 0, 1); m = p === 0 ? ri(r, 12, 999) : ri(r, 11, 999); if (m % 10 === 0) return null; v = m / 10 ** (p + k); }
      const x = m / 10 ** p, op = mult ? '×' : '÷';
      return { prompt: `${f(x)} ${op} 10${sup(k)} = ?`, ...num(v),
        hint: `Each factor of ten shifts every digit one place to the ${mult ? 'left' : 'right'}; the exponent says how many shifts.`,
        steps: [`10${sup(k)} = ${f(10 ** k)}`, `Shift the digits ${k} place${k > 1 ? 's' : ''} to the ${mult ? 'left' : 'right'}.`, `${f(x)} ${op} ${f(10 ** k)} = ${f(v)}`],
        data: { m, p, k, op: mult ? '*' : '/' } };
    } },
    { id: 'g5-mult-3x2', topic: 'Multi-digit multiplication', standard: '5.NBT.B.5', gen(r) {
      const form = ri(r, 0, 3);
      let a, b, steps;
      if (form === 0) { a = ri(r, 1, 9) * 100; b = ri(r, 11, 32); steps = [`${a / 100} × ${b} = ${a / 100 * b}`, 'Then × 100']; }           // 300 × 21
      else if (form === 1) { a = 250; b = ri(r, 3, 12) * 2; steps = ['250 × 4 = 1,000', `${b} = ${b - b % 4} + ${b % 4}`]; }            // 250 × 12
      else if (form === 2) { a = 125; b = pick(r, [8, 16, 24, 32, 40, 12, 20]); steps = ['125 × 8 = 1,000', `${b} = ${b / 4} × 4, and 125 × 4 = 500`]; } // 125 × 8
      else { a = ri(r, 11, 49) * 10; b = pick(r, [11, 12, 13, 15, 21, 22]); steps = [`${a} × ${b - b % 10} = ${f(a * (b - b % 10))}`, `${a} × ${b % 10} = ${f(a * (b % 10))}`]; } // 140 × 12
      const v = a * b;
      return { prompt: `${a} × ${b} = ?`, ...num(v),
        hint: 'Look for a friendly split: a power of ten, 25s and 4s, or tens and ones.',
        steps: [...steps, `${a} × ${b} = ${f(v)}`], data: { a, b } };
    } },
    { id: 'g5-order-ops', topic: 'Order of operations', standard: '5.OA.A.1', gen(r) {
      const t = ri(r, 0, 3);
      let a, b, c, d = 0, e = 0, expr, v, steps;
      if (t === 0) {
        a = ri(r, 2, 6); b = ri(r, 2, 9); c = ri(r, 1, 6); d = ri(r, 1, a * (b + c) - 1);
        expr = `${a} × (${b} + ${c}) − ${d}`; v = a * (b + c) - d;
        steps = [`Parentheses: ${b} + ${c} = ${b + c}`, `${a} × ${b + c} = ${a * (b + c)}`, `${a * (b + c)} − ${d} = ${v}`];
      } else if (t === 1) {
        a = ri(r, 8, 20); b = ri(r, 1, a - 2); c = ri(r, 2, 9); d = ri(r, 2, 30);
        if ((a - b) * c > 60) return null;
        expr = `(${a} − ${b}) × ${c} + ${d}`; v = (a - b) * c + d;
        steps = [`Parentheses: ${a} − ${b} = ${a - b}`, `${a - b} × ${c} = ${(a - b) * c}`, `${(a - b) * c} + ${d} = ${v}`];
      } else if (t === 2) {
        e = ri(r, 2, 9); const q = ri(r, 3, 12), sum = e * q; b = ri(r, 2, 6);
        if (sum - 1 < 2 * b) return null;
        c = ri(r, 2, Math.floor((sum - 1) / b)); a = sum - b * c;
        expr = `[${a} + ${b} × ${c}] ÷ ${e}`; v = q;
        steps = [`Inside the brackets, multiply first: ${b} × ${c} = ${b * c}`, `${a} + ${b * c} = ${sum}`, `${sum} ÷ ${e} = ${v}`];
      } else {
        a = ri(r, 2, 5); b = ri(r, 16, 25); c = ri(r, 5, 15); d = ri(r, 1, c - 1);
        expr = `${a} × [${b} − (${c} − ${d})]`; v = a * (b - (c - d));
        steps = [`Innermost: ${c} − ${d} = ${c - d}`, `Brackets: ${b} − ${c - d} = ${b - (c - d)}`, `${a} × ${b - (c - d)} = ${v}`];
      }
      return { prompt: `${expr} = ?`, ...num(v),
        hint: 'Work inside parentheses and brackets first, then multiply or divide, then add or subtract.',
        steps, data: { t, a, b, c, d, e } };
    } },
    { id: 'g5-compare-dec', topic: 'Comparing decimals', standard: '5.NBT.A.3b', gen(r) {
      const w = ri(r, 0, 9);
      let x, y, sx, sy;
      if (r() < 0.15) { x = y = w * 1000 + ri(r, 1, 99) * 10; sx = (x / 1000).toFixed(2); sy = (y / 1000).toFixed(3); }
      else {
        x = w * 1000 + ri(r, 1, 999); y = (r() < 0.75 ? w : ri(r, 0, 9)) * 1000 + ri(r, 1, 999);
        if (x === y) return null;
        sx = plain(x / 1000); sy = plain(y / 1000);
      }
      if (r() < 0.5 && x === y) [sx, sy] = [sy, sx];
      const ans = x > y ? '>' : x < y ? '<' : '=';
      return { prompt: `Which sign makes it true?  ${sx} ☐ ${sy}`, ...choice(ans, ['>', '<', '=']),
        hint: 'Compare place by place from the left; write zeros so both numbers have three decimal places.',
        steps: [`As thousandths: ${(x / 1000).toFixed(3)} and ${(y / 1000).toFixed(3)}`, `${sx} ${ans} ${sy}`], data: { x, y } };
    } },
  ],
  2: [
    { id: 'g5-div-4by2', topic: 'Division with 2-digit divisors', standard: '5.NBT.B.6', gen(r) {
      const form = ri(r, 0, 1);
      let d, q;
      if (form === 0) { d = ri(r, 2, 9) * 10; q = ri(r, 2, 9) * pick(r, [10, 1]); if (d * q < 400) return null; } // 4,500 ÷ 90
      else { d = pick(r, [12, 15, 25, 11]); q = ri(r, 2, 9) * 10; }                                              // 840 ÷ 12
      const n = d * q, word = r() < 0.5;
      return { prompt: word ? `${f(n)} trail markers are shared equally among ${d} ski patrol teams. How many markers does each team get?` : `${f(n)} ÷ ${d} = ?`,
        ...num(q),
        hint: 'Look for a basic fact hiding inside: cancel matching zeros or think of the divisor’s multiples.',
        steps: [`Think: ${d} × ? = ${f(n)}`, `${d} × ${q} = ${f(n)}`, `${f(n)} ÷ ${d} = ${q}`], data: { n, d } };
    } },
    { id: 'g5-frac-unlike', topic: 'Unlike-denominator fractions', standard: '5.NF.A.1', gen(r) {
      const D = [2, 3, 4, 5, 6, 8, 10, 12];
      let b = pick(r, D), d = pick(r, D);
      if (b === d || lcm(b, d) > 24) return null;
      let a = ri(r, 1, b - 1), c = ri(r, 1, d - 1);
      if (gcd(a, b) !== 1 || gcd(c, d) !== 1) return null;
      const add = r() < 0.6;
      if (!add) { if (a * d === c * b) return null; if (a * d < c * b) [a, b, c, d] = [c, d, a, b]; }
      const L = lcm(b, d), x = a * L / b, y = c * L / d, n = add ? x + y : x - y, op = add ? '+' : '−', ans = frac(n, L);
      return { prompt: `${a}/${b} ${op} ${c}/${d} = ?`, ...ans,
        hint: 'Rename both fractions so they share a common denominator, then combine the numerators.',
        steps: [`Common denominator: ${L}`, chain(`${x}/${L} ${op} ${y}/${L}`, `${n}/${L}`, ans.answer)], data: { a, b, c, d, op: add ? '+' : '-' } };
    } },
    { id: 'g5-frac-mult', topic: 'Fraction × fraction', standard: '5.NF.B.4', gen(r) {
      const b = ri(r, 2, 8), d = ri(r, 2, 8), a = ri(r, 1, b - 1), c = ri(r, 1, d - 1);
      if (gcd(a, b) !== 1 || gcd(c, d) !== 1 || b * d > 30) return null;
      const ans = frac(a * c, b * d), word = r() < 0.4;
      return { prompt: word ? `A ski trail is ${c}/${d} km long. Mia has skied ${a}/${b} of it. How many km has she skied?` : `${a}/${b} × ${c}/${d} = ?`,
        ...ans, ...(word ? { unit: 'km' } : {}),
        hint: 'Multiply the numerators together and the denominators together, then simplify.',
        steps: [`(${a} × ${c})/(${b} × ${d})`, chain(`${a * c}/${b * d}`, ans.answer)], data: { a, b, c, d } };
    } },
    { id: 'g5-dec-mult', topic: 'Decimal multiplication', standard: '5.NBT.B.7', gen(r) {
      // Products stay to hundredths (5.NBT.B.7) and are mental-sized.
      const form = ri(r, 0, 3);
      let m1, p1, m2, p2;
      if (form === 0) { m1 = ri(r, 2, 9); p1 = 1; m2 = ri(r, 2, 9); p2 = 1; }                     // 0.6 × 0.7
      else if (form === 1) { m1 = pick(r, [15, 25, 35, 45]); p1 = 1; m2 = ri(r, 1, 4) * 2; p2 = 0; } // 2.5 × 4
      else if (form === 2) { m1 = ri(r, 11, 25); p1 = 1; m2 = ri(r, 2, 4); p2 = 1; if (m1 % 10 === 0) return null; } // 1.2 × 0.3
      else { m1 = pick(r, [25, 75, 5]); p1 = m1 === 5 ? 1 : 2; m2 = ri(r, 2, 12); p2 = 0; }      // 0.25 × 8
      const x = m1 / 10 ** p1, y = m2 / 10 ** p2, v = m1 * m2 / 10 ** (p1 + p2);
      const swap = r() < 0.5;
      return { prompt: swap ? `${f(y)} × ${f(x)} = ?` : `${f(x)} × ${f(y)} = ?`, ...num(v),
        hint: 'Multiply as if they were whole numbers, then count the decimal places in both factors.',
        steps: [`${m1} × ${m2} = ${m1 * m2}`, `${p1 + p2} decimal place${p1 + p2 > 1 ? 's' : ''} in all`, `${f(x)} × ${f(y)} = ${f(v)}`],
        data: { m1, p1, m2, p2 } };
    } },
    { id: 'g5-volume', topic: 'Volume of rectangular prisms', standard: '5.MD.C.5', gen(r) {
      const l = ri(r, 2, 10), w = ri(r, 2, 6), h = ri(r, 2, 5), V = l * w * h, mode = r() < 0.5 ? 'volume' : 'edge';
      return mode === 'volume'
        ? { prompt: `An ice block is ${l} cm long, ${w} cm wide and ${h} cm tall. What is its volume?`, ...num(V), unit: 'cm³',
          hint: 'Volume is the area of the base times the height.',
          steps: [`Base area = ${l} × ${w} = ${l * w}`, `Volume = ${l * w} × ${h} = ${V}`], data: { l, w, h, mode } }
        : { prompt: `A snowball crate has a volume of ${V} cm³. Its base is ${l} cm by ${w} cm. How tall is it?`, ...num(h), unit: 'cm',
          hint: 'Find the area of the base, then divide the volume by it.',
          steps: [`Base area = ${l} × ${w} = ${l * w}`, `Height = ${V} ÷ ${l * w} = ${h}`], data: { l, w, h, mode } };
    } },
    { id: 'g5-round-dec', topic: 'Rounding decimals', standard: '5.NBT.A.4', gen(r) {
      const pd = ri(r, 0, 2), x = pd === 2 ? ri(r, 1001, 9999) : ri(r, 1001, 99999), unit = 10 ** (3 - pd);
      if (x % 10 === 0 || x % unit === 0) return null;
      const R = Math.round(x / unit) * unit, v = R / 1000, digit = Math.floor(x % unit / (unit / 10));
      const name = ['whole number', 'tenth', 'hundredth'][pd], place = ['ones', 'tenths', 'hundredths'][pd];
      return { prompt: `Round ${f(x / 1000)} to the nearest ${name}.`, ...num(v),
        hint: `Look at the digit one place to the right of the ${place} place; 5 or more rounds up.`,
        steps: [`The digit right of the ${place} place is ${digit}.`, `${digit >= 5 ? 'Round up' : 'Round down'}: ${f(x / 1000)} → ${f(v)}`],
        data: { x, places: pd } };
    } },
  ],
  3: [
    { id: 'g5-unitfrac-div', topic: 'Dividing unit fractions', standard: '5.NF.B.7', gen(r) {
      const a = ri(r, 2, 9), w = ri(r, 2, 9), mode = r() < 0.5 ? 'frac/whole' : 'whole/frac', word = r() < 0.5;
      if (mode === 'frac/whole') {
        const ans = frac(1, a * w);
        return { prompt: word ? `${w} skiers share 1/${a} of a pan of cocoa fudge equally. What fraction of the whole pan does each get?` : `1/${a} ÷ ${w} = ?`,
          ...ans, standard: '5.NF.B.7a',
          hint: 'Sharing a piece among several people makes each share smaller; think how many shares fill the whole pan.',
          steps: [`1/${a} ÷ ${w} = 1/${a} × 1/${w}`, `= ${ans.answer}`], data: { a, w, mode } };
      }
      return { prompt: word ? `How many 1/${a}-liter cups can be filled from ${w} liters of hot cocoa?` : `${w} ÷ 1/${a} = ?`,
        ...num(w * a), standard: '5.NF.B.7b',
        hint: 'Count how many of these unit-fraction pieces fit in one whole, then in all of them.',
        steps: [`Each whole holds ${a} pieces of size 1/${a}.`, `${w} × ${a} = ${w * a}`], data: { a, w, mode } };
    } },
    { id: 'g5-dec-div', topic: 'Decimal division', standard: '5.NBT.B.7', gen(r) {
      // dividend = (m × q) / 10^p, divisor = m / 10^p, so the quotient is the whole number q.
      const form = ri(r, 0, 2);
      let m, p, q;
      if (form === 0) { m = ri(r, 2, 9); p = 1; q = ri(r, 2, 9); }                   // 7.2 ÷ 0.9
      else if (form === 1) { m = 5; p = 1; q = ri(r, 3, 19); }                       // 4.5 ÷ 0.5
      else { m = pick(r, [25, 2, 5]); p = m === 25 ? 2 : 1; q = ri(r, 2, 10) * (m === 25 ? 4 : m === 2 ? 5 : 2); } // 6 ÷ 0.25
      const D = m * q / 10 ** p, s = m / 10 ** p;
      if (q > 40) return null;
      return { prompt: `${f(D)} ÷ ${f(s)} = ?`, ...num(q),
        hint: 'Multiply both numbers by the same power of ten so the divisor becomes a whole number.',
        steps: [`Multiply both by ${10 ** p}: ${f(m * q)} ÷ ${m}`, `${f(m * q)} ÷ ${m} = ${q}`], data: { m, q, p } };
    } },
    { id: 'g5-mixed-mult', topic: 'Multiplying mixed numbers', standard: '5.NF.B.6', gen(r) {
      const b = pick(r, [2, 3, 4]), fb = ri(r, 1, b - 1), n1 = ri(r, 1, 3) * b + fb;
      if (gcd(fb, b) !== 1) return null;
      let n2, d;
      if (r() < 0.6) { d = 1; n2 = r() < 0.6 ? b * ri(r, 1, 3) : ri(r, 2, 5); } else { d = 2; n2 = ri(r, 1, 2) * 2 + 1; if (b !== 2) return null; }
      const ans = frac(n1 * n2, b * d, true), m1 = showMixed(n1, b), m2 = showMixed(n2, d);
      const prompt = d === 1 ? `A sled team runs a ${m1} km loop ${n2} times. How far does it travel?`
        : `A rectangular section of ice rink is ${m1} m by ${m2} m. What is its area?`;
      return { prompt, ...ans, unit: d === 1 ? 'km' : 'm²',
        hint: 'Rewrite each mixed number as an improper fraction, multiply, then simplify.',
        steps: [`${m1} = ${n1}/${b}${d > 1 ? `, ${m2} = ${n2}/${d}` : ''}`, `${n1}/${b} × ${n2}${d > 1 ? `/${d}` : ''} = ${n1 * n2}/${b * d}`, `= ${ans.answer}`],
        data: { n1, b, n2, d } };
    } },
    { id: 'g5-metric-dec', topic: 'Metric conversion with decimals', standard: '5.MD.A.1', gen(r) {
      const [big, small, factor] = pick(r, [['km', 'm', 1000], ['m', 'cm', 100], ['kg', 'g', 1000], ['L', 'mL', 1000], ['cm', 'mm', 10]]);
      const down = r() < 0.6;
      let n, p, v;
      if (down) { p = factor === 10 ? 1 : ri(r, 1, 2); n = ri(r, 11, 999); if (n % 10 === 0) return null; v = n * factor / 10 ** p; }
      else { p = 0; n = factor === 1000 ? ri(r, 5, 999) * 10 : ri(r, 5, 999); if (n % factor === 0) return null; v = n / factor; }
      const x = n / 10 ** p;
      return { prompt: down ? `${f(x)} ${big} = ? ${small}` : `${f(x)} ${small} = ? ${big}`, ...num(v), unit: down ? small : big,
        hint: down ? 'A larger unit holds many smaller ones, so multiply by the conversion factor.' : 'It takes many small units to make one large unit, so divide by the conversion factor.',
        steps: [`1 ${big} = ${f(factor)} ${small}`, `${f(x)} ${down ? '×' : '÷'} ${f(factor)} = ${f(v)}`], data: { n, p, factor, dir: down ? 'down' : 'up' } };
    } },
    { id: 'g5-composite-volume', topic: 'Composite volume', standard: '5.MD.C.5c', gen(r) {
      const A = [ri(r, 2, 6), ri(r, 2, 5), ri(r, 2, 5)], B = [ri(r, 2, 5), ri(r, 2, 4), ri(r, 2, 4)];
      const V1 = A[0] * A[1] * A[2], V2 = B[0] * B[1] * B[2], V = V1 + V2;
      return { prompt: `A snow sculpture is built from two rectangular ice blocks: ${A.join(' ft × ')} ft and ${B.join(' ft × ')} ft. What is its total volume?`,
        ...num(V), unit: 'ft³',
        hint: 'Find the volume of each block separately, then add them.',
        steps: [`${A.join(' × ')} = ${V1}`, `${B.join(' × ')} = ${V2}`, `${V1} + ${V2} = ${V}`], data: { A, B } };
    } },
    { id: 'g5-frac-word', topic: 'Fraction word problems', standard: '5.NF.A.2', gen(r) {
      // Denominator families with small common multiples: 2/4/8, 3/6, 5/10.
      const [b, d] = pick(r, [[2, 4], [2, 8], [4, 8], [3, 6], [5, 10], [2, 6], [2, 10]]);
      const T = ri(r, 2, 4), a = ri(r, 1, b - 1), c = ri(r, 1, d - 1), L = lcm(b, d), u = a * L / b + c * L / d, n = T * L - u;
      if (gcd(a, b) !== 1 || gcd(c, d) !== 1) return null;
      const ans = frac(n, L, true), cocoa = r() < 0.5, [p, q, pp, qq] = r() < 0.5 ? [a, b, c, d] : [c, d, a, b];
      return { prompt: cocoa ? `The lodge starts with ${T} liters of hot cocoa. Skiers drink ${p}/${q} L, then ${pp}/${qq} L more. How much is left?`
        : `A trail is ${T} km long. Nora skis ${p}/${q} km, rests, then skis ${pp}/${qq} km more. How many km are left?`,
        ...ans, unit: cocoa ? 'L' : 'km',
        hint: 'Add the two amounts using a common denominator, then subtract from the total.',
        steps: [`${a}/${b} + ${c}/${d} = ${a * L / b}/${L} + ${c * L / d}/${L} = ${u}/${L}`, chain(`${T} − ${u}/${L}`, `${n}/${L}`, ans.answer)],
        data: { T, a, b, c, d } };
    } },
  ],
};

// ---------- Grade 6 ----------
const signed = n => (n < 0 ? '−' : '') + Math.abs(n);
const cx = c => (c === 1 ? '' : c) + 'x';
const G6 = {
  1: [
    { id: 'g6-equiv-ratio', topic: 'Equivalent ratios', standard: '6.RP.A.3a', gen(r) {
      const p = ri(r, 2, 9), q = ri(r, 2, 9), m1 = ri(r, 2, 6), m2 = ri(r, 2, 10);
      if (p === q || gcd(p, q) !== 1 || m2 % m1 === 0 || m1 % m2 === 0) return null;
      const a = p * m1, b = q * m1, c = p * m2, v = q * m2;
      return { prompt: r() < 0.5 ? `${a} : ${b} = ${c} : ?` : `A hot cocoa recipe uses ${a} scoops of cocoa for every ${b} cups of milk. How many cups of milk go with ${c} scoops?`,
        ...num(v),
        hint: 'Simplify the first ratio to its smallest whole-number form, then scale it up.',
        steps: [`${a} : ${b} = ${p} : ${q}`, `${c} ÷ ${p} = ${m2}`, `${q} × ${m2} = ${v}`], data: { a, b, c } };
    } },
    { id: 'g6-unit-rate', topic: 'Unit rates', standard: '6.RP.A.3b', gen(r) {
      if (r() < 0.5) {
        const n = ri(r, 2, 6), u = ri(r, 3, 18) * 25, cents = n * u, v = u / 100, tot = (cents / 100).toFixed(2);
        return { prompt: `${n} cups of hot cocoa cost $${tot}. What does 1 cup cost?`, ...num(v), answer: Number.isInteger(v) ? String(v) : v.toFixed(2), unit: '$',
          hint: 'Divide the total cost by the number of cups.',
          steps: [`Unit price = total ÷ number of cups`, `$${tot} ÷ ${n} = $${v.toFixed(2)}`], data: { kind: 'money', cents, n } };
      }
      const h = ri(r, 2, 5), k = ri(r, 9, 25), dist = h * k / 2, v = k / 2;
      if (k % 2 === 0) return null;
      return { prompt: `A cross-country skier covers ${f(dist)} km in ${h} hours at a steady pace. How many km per hour is that?`, ...num(v), unit: 'km/h',
        hint: 'Divide the distance by the number of hours.',
        steps: ['Rate = distance ÷ time', `${f(dist)} ÷ ${h} = ${f(v)}`], data: { kind: 'speed', dist, h } };
    } },
    { id: 'g6-percent-of', topic: 'Percent of a quantity', standard: '6.RP.A.3c', gen(r) {
      const p = pick(r, [10, 20, 25, 50, 75, 5, 15, 30, 40, 60]);
      const w = pick(r, [20, 40, 60, 80, 100, 120, 160, 200, 240, 300, 400]), v = p * w / 100;
      if (!Number.isInteger(v) || ((p === 5 || p === 15) && w > 200)) return null;
      return { prompt: r() < 0.5 ? `${p}% of ${w} = ?` : `${p}% of the ${w} skiers at the lodge ordered hot cocoa. How many skiers is that?`, ...num(v),
        hint: 'Find ten percent or one percent first, then build up to the percent you need.',
        steps: [`${p}% = ${p}/100`, `${p}/100 × ${w} = ${f(v)}`], data: { p, w } };
    } },
    { id: 'g6-exponent', topic: 'Whole-number exponents', standard: '6.EE.A.1', gen(r) {
      const kind = r() < 0.6 ? 'int' : r() < 0.5 ? 'dec' : 'frac';
      let n, d, e, base, ans;
      if (kind === 'int') { n = pick(r, [2, 3, 4, 5, 10]); d = 1; e = ri(r, 2, n === 2 ? 8 : 4); if (n ** e > 1000 && n !== 10 || (e === 2 && n < 6)) return null; base = `${n}`; }
      else if (kind === 'dec') { d = 10; e = ri(r, 2, 3); n = e === 2 ? pick(r, [2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 15]) : ri(r, 2, 5); base = `(${f(n / 10)})`; }
      else { d = ri(r, 2, 5); n = ri(r, 1, d - 1); e = d === 2 ? ri(r, 2, 4) : 2; if (gcd(n, d) !== 1) return null; base = `(${n}/${d})`; }
      ans = kind === 'frac' ? frac(n ** e, d ** e) : num(n ** e / d ** e);
      const factor = kind === 'int' ? `${n}` : kind === 'dec' ? f(n / 10) : `${n}/${d}`;
      return { prompt: `${base}${sup(e)} = ?`, ...ans,
        hint: 'The exponent tells how many times to use the base as a factor.',
        steps: [`${base}${sup(e)} = ${Array(e).fill(factor).join(' × ')}`, `= ${kind === 'int' ? f(ans.value) : ans.answer}`], data: { n, d, e } };
    } },
    { id: 'g6-gcf-lcm', topic: 'GCF and LCM', standard: '6.NS.B.4', gen(r) {
      if (r() < 0.5) {
        const g = ri(r, 4, 12), x = ri(r, 2, 6), y = ri(r, 2, 6);
        if (x === y || gcd(x, y) !== 1 || g * x > 100 || g * y > 100 || g * Math.max(x, y) < 24) return null;
        const a = g * x, b = g * y;
        return { prompt: `What is the greatest common factor of ${a} and ${b}?`, ...num(g),
          hint: 'List the factors of each number and find the largest one they share.',
          steps: [`${a} = ${g} × ${x} and ${b} = ${g} × ${y}`, `${x} and ${y} share no factor but 1, so the GCF is ${g}`], data: { kind: 'gcf', a, b } };
      }
      const a = ri(r, 4, 12), b = ri(r, 4, 12);
      if (a === b || a % b === 0 || b % a === 0 || lcm(a, b) > 60) return null;
      const L = lcm(a, b), big = Math.max(a, b), small = Math.min(a, b), mults = [];
      for (let m = big; m <= L; m += big) mults.push(m);
      return { prompt: r() < 0.5 ? `What is the least common multiple of ${a} and ${b}?`
        : `Cocoa cups come in stacks of ${a} and lids in stacks of ${b}. What is the smallest number of cups you can buy to have exactly as many lids?`,
        ...num(L),
        hint: 'List multiples of the larger number until you reach one the smaller number also divides.',
        steps: [`Multiples of ${big}: ${mults.join(', ')}`, `The first that ${small} divides evenly is ${L}`], data: { kind: 'lcm', a, b } };
    } },
    { id: 'g6-dec-addsub', topic: 'Multi-digit decimal addition and subtraction', standard: '6.NS.B.3', gen(r) {
      // three terms in hundredths, chosen so a pair combines to a friendly number: 3.25 + 4.6 − 1.25
      const a = ri(r, 101, 899), b = ri(r, 11, 59) * 10, op2 = r() < 0.5 ? '+' : '-';
      const c = op2 === '-' ? a % 100 + 100 * ri(r, 0, Math.floor(a / 100) - 1) : (100 - a % 100) % 100 + 100 * ri(r, 0, 2);
      if (a % 10 === 0 || c === 0) return null;
      const v = (a + b + (op2 === '+' ? c : -c)) / 100;
      if (v <= 0 || v >= 10) return null;
      const s2 = op2 === '+' ? '+' : '−';
      return { prompt: `${f(a / 100)} + ${f(b / 100)} ${s2} ${f(c / 100)} = ?`, ...num(v),
        hint: 'Look for two numbers that combine to a whole number, and line up the decimal points.',
        steps: [`${f(a / 100)} ${s2} ${f(c / 100)} = ${f((a + (op2 === '+' ? c : -c)) / 100)}`, `${f((a + (op2 === '+' ? c : -c)) / 100)} + ${f(b / 100)} = ${f(v)}`],
        data: { a, b, c, op: op2 } };
    } },
  ],
  2: [
    { id: 'g6-dec-mult', topic: 'Multi-digit decimal multiplication', standard: '6.NS.B.3', gen(r) {
      const [m1, p1] = pick(r, [[5, 1], [15, 1], [25, 1], [25, 2], [75, 2], [12, 1], [4, 1], [8, 1], [125, 3]]);
      const m2 = ri(r, 2, 30), p2 = ri(r, 0, 1);
      if (m2 % 10 === 0) return null;
      const x = m1 / 10 ** p1, y = m2 / 10 ** p2, v = m1 * m2 / 10 ** (p1 + p2), sig = String(m1 * m2).replace(/0+$/, '').length;
      if (sig > 3 || p1 + p2 > 3 || p1 + p2 < 2) return null;
      return { prompt: `${f(x)} × ${f(y)} = ?`, ...num(v),
        hint: 'Multiply as whole numbers, then place the decimal point using the total number of decimal places.',
        steps: [`${m1} × ${m2} = ${m1 * m2}`, `${p1 + p2} decimal places in all`, `${f(x)} × ${f(y)} = ${f(v)}`], data: { m1, p1, m2, p2 } };
    } },
    { id: 'g6-frac-div', topic: 'Fraction ÷ fraction', standard: '6.NS.A.1', gen(r) {
      let b = ri(r, 2, 8), d = ri(r, 2, 8), a = ri(r, 1, b - 1), c = ri(r, 1, d - 1);
      if (a * d === b * c || gcd(a, b) !== 1 || gcd(c, d) !== 1) return null;
      const word = r() < 0.4;
      // In the servings context the amount must be larger than one serving.
      if (word && a * d < b * c) [a, b, c, d] = [c, d, a, b];
      const ans = frac(a * d, b * c);
      if (b * c > 40) return null;
      return { prompt: word ? `How many ${c}/${d}-cup servings are in ${a}/${b} cup of cocoa mix?` : `${a}/${b} ÷ ${c}/${d} = ?`, ...ans,
        hint: 'Multiply the first fraction by the reciprocal of the second.',
        steps: [`${a}/${b} ÷ ${c}/${d} = ${a}/${b} × ${d}/${c}`, chain(`${a * d}/${b * c}`, ans.answer)], data: { a, b, c, d } };
    } },
    { id: 'g6-eval-expr', topic: 'Evaluating expressions', standard: '6.EE.A.2c', gen(r) {
      const t = ri(r, 0, 3);
      let x, a, b = 0, expr, v, steps;
      if (t === 0) { x = ri(r, 2, 6); a = ri(r, 2, 5); b = ri(r, 1, Math.min(20, a * x * x - 1)); expr = `${a}x² − ${b}`; v = a * x * x - b;
        steps = [`x² = ${x}² = ${x * x}`, `${a} × ${x * x} = ${a * x * x}`, `${a * x * x} − ${b} = ${v}`]; }
      else if (t === 1) { x = ri(r, 2, 4); a = ri(r, 2, 9); expr = `x³ + ${a}x`; v = x ** 3 + a * x;
        steps = [`x³ = ${x}³ = ${x ** 3}`, `${a}x = ${a} × ${x} = ${a * x}`, `${x ** 3} + ${a * x} = ${v}`]; }
      else if (t === 2) { x = ri(r, 1, 5); a = ri(r, 2, 3); b = ri(r, 1, 4); expr = `${a}(x + ${b})²`; v = a * (x + b) ** 2;
        if (x + b > 7) return null;
        steps = [`x + ${b} = ${x + b}`, `${x + b}² = ${(x + b) ** 2}`, `${a} × ${(x + b) ** 2} = ${v}`]; }
      else { x = ri(r, 3, 9); b = ri(r, 2, 7); a = (b - x * x % b) % b + b * ri(r, 0, 2); if (a === 0) a = b; expr = `(x² + ${a}) ÷ ${b}`; v = (x * x + a) / b;
        steps = [`x² = ${x * x}`, `${x * x} + ${a} = ${x * x + a}`, `${x * x + a} ÷ ${b} = ${v}`]; }
      return { prompt: `Evaluate ${expr} when x = ${x}.`, ...num(v),
        hint: 'Substitute for x, then follow the order of operations: exponents before multiplication.',
        steps, data: { t, a, b, x } };
    } },
    { id: 'g6-one-step-eq', topic: 'One-step equations', standard: '6.EE.B.7', gen(r) {
      const kind = pick(r, ['div', 'add', 'sub', 'mul', 'frac']);
      let eq, v, inv, data;
      if (kind === 'div') { const a = ri(r, 2, 6), k = ri(r, 3, 19); const c = k / 2; v = a * k / 2; // x ÷ 4 = 7.5
        eq = `x ÷ ${a} = ${f(c)}`; inv = `x = ${f(c)} × ${a}`; data = { kind, a, c }; }
      else if (kind === 'add' || kind === 'sub') { const A = ri(r, 11, 99) * 10, X = ri(r, 101, 999); if (A % 100 === 0 || X % 10 === 0) return null;
        const a = A / 100; v = X / 100;
        const c = kind === 'add' ? (X + A) / 100 : (X - A) / 100;
        if (c <= 0 || (X + A) >= 1000) return null;
        eq = kind === 'add' ? `x + ${f(a)} = ${f(c)}` : `x − ${f(a)} = ${f(c)}`;
        inv = kind === 'add' ? `x = ${f(c)} − ${f(a)}` : `x = ${f(c)} + ${f(a)}`; data = { kind, a, c }; }
      else if (kind === 'mul') { const a = ri(r, 2, 5), k = ri(r, 11, 25); if (k % 10 === 0) return null; v = k / 10; const c = a * k / 10;
        eq = `${a}x = ${f(c)}`; inv = `x = ${f(c)} ÷ ${a}`; data = { kind, a, c }; }
      else { const b = ri(r, 2, 6), a = ri(r, 1, b - 1), k = ri(r, 2, 8); if (gcd(a, b) !== 1) return null; v = b * k; const c = a * k;
        eq = `(${a}/${b})x = ${c}`; inv = `x = ${c} ÷ ${a}/${b} = ${c} × ${b}/${a}`; data = { kind, an: a, ad: b, c }; }
      return { prompt: `Solve for x:  ${eq}`, ...num(v),
        hint: 'Undo the operation on x by doing the inverse operation to both sides.',
        steps: [inv, `x = ${f(v)}`], data };
    } },
    { id: 'g6-percent-whole', topic: 'Finding the whole from a percent', standard: '6.RP.A.3c', gen(r) {
      const p = pick(r, [10, 20, 25, 50, 75]), step = 100 / gcd(p, 100);
      const W = step * ri(r, Math.ceil(20 / step), Math.floor(400 / step)), part = p * W / 100;
      if (W % (p === 25 || p === 75 ? 20 : 10) !== 0) return null;
      const k = 100 / gcd(p, 100), unitPart = part / (p / gcd(p, 100));
      return { prompt: r() < 0.5 ? `${part} is ${p}% of what number?` : `${part} skiers rode the gondola. That is ${p}% of all skiers on the mountain. How many skiers are on the mountain?`,
        ...num(W),
        hint: 'Think of the percent as a fraction of the whole, find one equal part, then scale up to the whole.',
        steps: [`${p}% = ${fracStr(p, 100)} of the whole`, `${k === 2 ? 'Half' : `1/${k}`} of the whole = ${unitPart}`, `Whole = ${unitPart} × ${k} = ${W}`], data: { part, p } };
    } },
    { id: 'g6-dec-div', topic: 'Multi-digit decimal division', standard: '6.NS.B.3', gen(r) {
      // divisor m/10^pm, quotient q/10^pq
      const form = ri(r, 0, 2);
      let m, pm, q, pq;
      if (form === 0) { m = ri(r, 2, 9); pm = 1; q = ri(r, 2, 9); pq = 0; }          // 4.8 ÷ 0.6
      else if (form === 1) { m = pick(r, [12, 15, 25]); pm = 2; q = ri(r, 2, 9) * 10; pq = 0; } // 3.6 ÷ 0.12
      else { m = ri(r, 2, 9); pm = 1; q = ri(r, 11, 19); pq = 1; }                    // 0.84 ÷ 0.7
      const D = m * q / 10 ** (pm + pq), s = m / 10 ** pm, v = q / 10 ** pq;
      return { prompt: `${f(D)} ÷ ${f(s)} = ?`, ...num(v),
        hint: 'Multiply both numbers by the same power of ten so the divisor is a whole number, then divide.',
        steps: [`Multiply both by ${10 ** pm}: ${f(m * q / 10 ** pq)} ÷ ${m}`, `${f(m * q / 10 ** pq)} ÷ ${m} = ${f(v)}`], data: { m, pm, q, pq } };
    } },
    { id: 'g6-multidigit-div', topic: 'Multi-digit division', standard: '6.NS.B.2', gen(r) {
      const d = pick(r, [12, 15, 16, 24, 25, 45, 75, 125]), q = ri(r, 2, 15) * 10;
      const n = d * q;
      if (n < 1000 || n > 9999) return null;
      return { prompt: r() < 0.5 ? `${f(n)} ÷ ${d} = ?` : `${f(n)} kg of snow is split evenly among ${d} sculpture teams. How many kg does each team get?`,
        ...num(q),
        hint: 'Drop a matching zero or look for a known multiple of the divisor, such as 4 × 25 = 100 or 12 × 12 = 144.',
        steps: [`${f(n)} ÷ ${d} = (${f(n / 10)} ÷ ${d}) × 10`, `${f(n / 10)} ÷ ${d} = ${q / 10}`, `${f(n)} ÷ ${d} = ${q}`], data: { n, d } };
    } },
  ],
  3: [
    { id: 'g6-mean-median', topic: 'Mean and median', standard: '6.SP.B.5c', gen(r) {
      const n = pick(r, [5, 6]), stat = r() < 0.5 ? 'mean' : 'median', vals = [];
      for (let i = 0; i < n; i++) vals.push(ri(r, 2, 20));
      let v, steps;
      if (stat === 'mean') {
        const s0 = vals.reduce((s, x) => s + x, 0), fix = (n - s0 % n) % n; vals[n - 1] += fix;
        const s = s0 + fix; v = s / n;
        steps = [`Sum = ${vals.join(' + ')} = ${s}`, `${s} ÷ ${n} = ${v}`];
      } else {
        const sorted = [...vals].sort((x, y) => x - y);
        v = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
        steps = [`In order: ${sorted.join(', ')}`, n % 2 ? `The middle value is ${v}` : `Halfway between ${sorted[n / 2 - 1]} and ${sorted[n / 2]} is ${f(v)}`];
      }
      const [what, unit] = pick(r, [['Snowfall (cm) over several days', 'cm'], ['Sled run times (seconds)', 's'], ['Snowballs thrown by each player', ''], ['Ski lift rides per hour', '']]);
      return { prompt: `${what}: ${vals.join(', ')}. What is the ${stat}?`, ...num(v), ...(unit ? { unit } : {}),
        hint: stat === 'mean' ? 'Add all the values, then divide by how many there are.' : 'Put the values in order; the median is the middle value, or halfway between the middle two.',
        steps, data: { values: vals, stat } };
    } },
    { id: 'g6-area-poly', topic: 'Area of triangles and trapezoids', standard: '6.G.A.1', gen(r) {
      const kind = pick(r, ['tri', 'trap', 'house']);
      if (kind === 'tri') {
        const b = ri(r, 3, 12), h = ri(r, 2, 10), v = b * h / 2;
        return { prompt: `A triangular team pennant has a base of ${b} cm and a height of ${h} cm. What is its area?`, ...num(v), unit: 'cm²',
          hint: 'A triangle is half of a rectangle with the same base and height.',
          steps: [`Rectangle: ${b} × ${h} = ${b * h}`, `Half of it: ${b * h} ÷ 2 = ${f(v)}`], data: { kind, b, h } };
      }
      if (kind === 'trap') {
        const b1 = ri(r, 2, 8), b2 = b1 + ri(r, 2, 6), h = ri(r, 2, 8), rect = b1 * h, tri = (b2 - b1) * h / 2, v = rect + tri;
        return { prompt: `A right trapezoid has parallel sides of ${b1} m and ${b2} m and a height of ${h} m. What is its area?`, ...num(v), unit: 'm²',
          hint: 'Split it into a rectangle and a right triangle, find each area, then add.',
          steps: [`Rectangle: ${b1} × ${h} = ${rect}`, `Triangle: ${b2 - b1} × ${h} ÷ 2 = ${f(tri)}`, `${rect} + ${f(tri)} = ${f(v)}`], data: { kind, b1, b2, h } };
      }
      const w = ri(r, 2, 10), hr = ri(r, 2, 6), ht = ri(r, 2, 6), rect = w * hr, tri = w * ht / 2, v = rect + tri;
      return { prompt: `A snow fort wall is a rectangle, ${w} m wide and ${hr} m tall, with a triangle on top (base ${w} m, height ${ht} m). What is the total area?`, ...num(v), unit: 'm²',
        hint: 'Find the rectangle and the triangle separately, then add the two areas.',
        steps: [`Rectangle: ${w} × ${hr} = ${rect}`, `Triangle: ${w} × ${ht} ÷ 2 = ${f(tri)}`, `${rect} + ${f(tri)} = ${f(v)}`], data: { kind, w, hr, ht } };
    } },
    { id: 'g6-coord-distance', topic: 'Distance on the coordinate plane', standard: '6.NS.C.8', gen(r) {
      const s = ri(r, -9, 9);
      let a = ri(r, -12, 12), b = ri(r, -12, 12);
      if (a === b) return null;
      if (a >= 0 && b >= 0 && r() < 0.7) a = -a;
      if (a === b) return null;
      const sharedX = r() < 0.5, P = sharedX ? [s, a] : [a, s], Q = sharedX ? [s, b] : [b, s], v = Math.abs(a - b);
      const pt = p => `(${signed(p[0])}, ${signed(p[1])})`;
      return { prompt: `How far apart are the points ${pt(P)} and ${pt(Q)}?`, ...num(v), unit: 'units',
        hint: 'Only one coordinate changes; if the signs differ, add the distances to zero, otherwise subtract them.',
        steps: [`Only the ${sharedX ? 'y' : 'x'}-coordinate changes: ${signed(a)} to ${signed(b)}`,
          (a < 0) !== (b < 0) ? `${Math.abs(a)} + ${Math.abs(b)} = ${v}` : `${Math.max(Math.abs(a), Math.abs(b))} − ${Math.min(Math.abs(a), Math.abs(b))} = ${v}`],
        data: { P, Q } };
    } },
    { id: 'g6-compare-rational', topic: 'Comparing rational numbers', standard: '6.NS.C.7a', gen(r) {
      const make = () => {
        const sgn = r() < 0.75 ? -1 : 1;
        if (r() < 0.5) { const d = pick(r, [2, 3, 4, 5, 8]), n = ri(r, 1, 3 * d); if (n % d === 0 || gcd(n, d) !== 1) return null; return { n: sgn * n, d, s: `${sgn < 0 ? '−' : ''}${n}/${d}` }; }
        const k = ri(r, 1, 500); if (k % 10 === 0) return null; return { n: sgn * k, d: 100, s: f(sgn * k / 100) };
      };
      let x = make(), y;
      if (!x) return null;
      if (r() < 0.2 && [2, 4, 5, 8].includes(x.d)) y = { n: x.n * 1000 / x.d, d: 1000, s: f(x.n / x.d) };
      else { y = make(); if (!y || x.n * y.d === y.n * x.d) return null; }
      if (r() < 0.5) [x, y] = [y, x];
      const L = x.n * y.d, R = y.n * x.d, ans = L > R ? '>' : L < R ? '<' : '=';
      // "= 0.75" when exact, "≈ −2.333" when the decimal repeats.
      const asDec = q => { const v = q.n / q.d, c = clean(Number(v.toFixed(3))); return `${Math.abs(v - c) < 1e-12 ? '=' : '≈'} ${f(c)}`; };
      return { prompt: `Which sign makes it true?  ${x.s} ☐ ${y.s}`, ...choice(ans, ['>', '<', '=']),
        hint: 'On a number line the number farther left is less; for negatives, farther from zero means smaller.',
        steps: [`As decimals: ${[x, y].map(q => (q.d === 100 || q.d === 1000 ? q.s : `${q.s} ${asDec(q)}`)).join(', ')}`, `${x.s} ${ans} ${y.s}`],
        data: { an: x.n, ad: x.d, bn: y.n, bd: y.d } };
    } },
    { id: 'g6-ratio-convert', topic: 'Unit conversion with ratios', standard: '6.RP.A.3d', gen(r) {
      const C = pick(r, [
        { small: 'in', big: 'ft', factor: 12, up: n => `A sled rope is ${n} inches long. How many feet is that? (12 in = 1 ft)`, down: x => `A sled rope is ${x} feet long. How many inches is that? (12 in = 1 ft)` },
        { small: 'oz', big: 'lb', factor: 16, up: n => `A bag of cocoa mix weighs ${n} ounces. How many pounds is that? (16 oz = 1 lb)`, down: x => `A bag of cocoa mix weighs ${x} pounds. How many ounces is that? (16 oz = 1 lb)` },
        { small: 'min', big: 'h', factor: 60, up: n => `A backcountry ski tour lasts ${n} minutes. How many hours is that?`, down: x => `A ski trip lasts ${x} hours. How many minutes is that?` },
        { small: 'qt', big: 'gal', factor: 4, up: n => `The lodge brewed ${n} quarts of hot cocoa. How many gallons is that? (4 qt = 1 gal)`, down: x => `The lodge brewed ${x} gallons of hot cocoa. How many quarts is that? (4 qt = 1 gal)` },
      ]);
      // The amount in large units is a whole number plus 1/4, 1/2 or 3/4.
      const big4 = ri(r, 1, 4) * 4 + pick(r, [1, 2, 3]), x = big4 / 4;
      if (r() < 0.6) {
        const n = x * C.factor;
        return { prompt: C.up(n), ...num(x), unit: C.big,
          hint: 'There are many small units in each large unit, so divide by the number per large unit.',
          steps: [`${C.factor} ${C.small} = 1 ${C.big}`, `${n} ÷ ${C.factor} = ${f(x)}`], data: { given: n, factor: C.factor, dir: 'up' } };
      }
      const v = x * C.factor;
      return { prompt: C.down(f(x)), ...num(v), unit: C.small,
        hint: 'Each large unit is worth a fixed number of small units, so multiply.',
        steps: [`1 ${C.big} = ${C.factor} ${C.small}`, `${f(x)} × ${C.factor} = ${f(v)}`], data: { given: x, factor: C.factor, dir: 'down' } };
    } },
    { id: 'g6-volume-frac', topic: 'Volume with fractional edges', standard: '6.G.A.2', gen(r) {
      const edge = () => (r() < 0.5 ? [ri(r, 2, 4), 1] : pick(r, [[1, 2], [3, 2], [5, 2], [1, 4], [3, 4]]));
      const E = [edge(), edge(), edge()];
      if (E.every(e => e[1] === 1) || E.filter(e => e[1] === 4).length > 1) return null;
      const N = E[0][0] * E[1][0] * E[2][0], D = E[0][1] * E[1][1] * E[2][1], ans = frac(N, D, true);
      if (N > 60) return null;
      const show = e => showMixed(e[0], e[1]);
      return { prompt: `A rectangular ice block measures ${show(E[0])} ft by ${show(E[1])} ft by ${show(E[2])} ft. What is its volume?`, ...ans, unit: 'ft³',
        hint: 'Write each edge as a fraction, then multiply length × width × height.',
        steps: [`${E.map(e => (e[1] === 1 ? `${e[0]}` : `${e[0]}/${e[1]}`)).join(' × ')}`, chain(`${N}/${D}`, ans.answer)], data: { E } };
    } },
    { id: 'g6-distributive', topic: 'Equivalent expressions', standard: '6.EE.A.3', gen(r) {
      const t = ri(r, 0, 2), x = ri(r, 2, 10), a = ri(r, 2, 6), b = ri(r, 1, 9);
      let c = ri(r, 1, 9), d = 0, expr, coef, k;
      if (t === 0) { expr = `${a}(x + ${b}) + ${cx(c)}`; coef = a + c; k = a * b; }
      else if (t === 1) { c = ri(r, 1, a - 1); expr = `${a}(x + ${b}) − ${cx(c)}`; coef = a - c; k = a * b; }
      else { d = ri(r, 1, b + a * x); expr = `${a}x + ${b} + ${cx(c)} − ${d}`; coef = a + c; k = b - d; }
      const v = coef * x + k, simp = `${cx(coef)} ${k < 0 ? '−' : '+'} ${Math.abs(k)}`;
      if (k === 0 || v > 150) return null;
      return { prompt: `Simplify, then evaluate when x = ${x}:  ${expr}`, ...num(v),
        hint: 'Distribute, combine the x terms, then substitute the value of x.',
        steps: [`${expr} = ${simp}`, `${coef} × ${x} ${k < 0 ? '−' : '+'} ${Math.abs(k)} = ${v}`], data: { t, a, b, c, d, x } };
    } },
  ],
};

// ---------- public API ----------
// Built-in generators, plus the entries from problems/*.js (see problems/README.md).
const BUILT_IN = { ...EARLY, 4: G4, 5: G5, 6: G6 };
const BANK = {};
for (const [grade, tiers] of Object.entries(BUILT_IN)) {
  BANK[grade] = {};
  for (const tier of Object.keys(tiers)) BANK[grade][tier] = [...tiers[tier], ...(LOADED[grade]?.tiers[tier] ?? [])];
}
export const GRADES = Object.keys(BANK).map(Number).sort((a, b) => a - b);
export const gradeName = grade => (grade === 0 ? 'Kindergarten' : 'Grade ' + grade);

export function generatorIds(grade, tier) {
  return (BANK[grade]?.[tier] ?? []).map(g => g.id);
}

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function leaks(text, q) {
  if (q.answer.length < 2) return false;
  const forms = new Set([q.answer]);
  if (q.format !== 'choice') forms.add(f(q.value));
  return [...forms].some(a => new RegExp(`(^|[^\\d./])${esc(a)}(?![\\d/]|\\.\\d)`).test(text));
}

export function makeQuestion(grade, tier, { rng = Math.random, avoid = [] } = {}) {
  const list = BANK[grade]?.[tier];
  if (!list) throw new RangeError(`No questions for grade ${grade}, tier ${tier}`);
  const skip = new Set(avoid);
  const pool = list.filter(g => !skip.has(g.id));
  // A generator that cannot produce a question (a problem-file entry with impossible limits, say) gives way to another.
  const first = pick(rng, pool.length ? pool : list);
  for (const g of [first, ...list.filter(x => x !== first)]) for (let i = 0; i < 200; i++) {
    const q = g.gen(rng);
    if (!q || leaks(q.hint, q)) continue;
    const out = { id: g.id, grade, tier, topic: q.topic ?? g.topic, standard: q.standard ?? g.standard,
      prompt: q.prompt, answer: q.answer, value: q.value, format: q.format };
    if (q.format === 'choice') out.options = [...q.options];
    if (q.unit) out.unit = q.unit;
    if (q.art) out.art = q.art;
    Object.assign(out, { hint: q.hint, steps: q.steps, data: q.data });
    return out;
  }
  throw new Error(`No generator for grade ${grade}, tier ${tier} could produce a question`);
}

export function parseAnswer(text) {
  if (text == null) return null;
  let s = String(text).trim().replace(/[−–—]/g, '-').replace(/\s+/g, ' ');
  if (!s) return null;
  let sign = 1;
  if (s[0] === '$') s = s.slice(1).trim();
  if (s[0] === '-' || s[0] === '+') { if (s[0] === '-') sign = -1; s = s.slice(1).trim(); }
  const D = '(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|\\.\\d+';
  let m, v = null;
  if (new RegExp(`^(?:${D})$`).test(s)) v = Number(s.replace(/,/g, ''));
  else if ((m = s.match(/^(\d+) ?\/ ?(\d+)$/))) v = +m[2] === 0 ? null : +m[1] / +m[2];
  else if ((m = s.match(/^(\d+) (\d+)\/(\d+)$/))) v = +m[3] === 0 ? null : +m[1] + +m[2] / +m[3];
  if (v === null || !Number.isFinite(v)) return null;
  v *= sign;
  return Object.is(v, -0) ? 0 : v;
}

// An answer with its unit, as it is shown to the player: "$5.50", "12 cm", "3/4".
export function answerLabel(question, answer = question.answer) {
  if (question.unit === '$') return '$' + answer;
  return answer + (question.unit ? ' ' + question.unit : '');
}

export function checkAnswer(question, text) {
  if (question.format === 'choice') return String(text ?? '').trim() === question.answer;
  const v = parseAnswer(text);
  return v !== null && Math.abs(v - question.value) < 1e-9;
}

// Tap-to-answer options for the youngest players: the answer and three near misses, in counting order.
// Near misses are one or two away, ten away for bigger numbers, or the same digits swapped.
export function tapChoices(question, rng = Math.random) {
  const v = question.value;
  if (question.format !== 'number' || !Number.isInteger(v) || v < 0) return null;
  const swapped = v >= 10 && v < 100 ? (v % 10) * 10 + Math.floor(v / 10) : -1;
  const near = [v - 1, v + 1, v - 2, v + 2, ...(v >= 20 ? [v - 10, v + 10] : []), swapped].filter(n => n >= 0 && n !== v);
  for (let i = near.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [near[i], near[j]] = [near[j], near[i]]; }
  const options = [...new Set([v, ...near, v + 3, v + 4, v + 5])].slice(0, 4);
  return options.sort((a, b) => a - b).map(String);
}

// A prompt or hint as it should be read aloud: signs become words and a blank becomes "what number".
export function spoken(text) {
  return String(text)
    .replace(/\?\/(\d+)/g, ' what number over $1')
    .replace(/(^|[\s,])\?(?=$|\s)/g, '$1what number')
    .replace(/(\d+)\/(\d+)/g, '$1 over $2')
    .replace(/☐/g, ' blank ').replace(/\+/g, ' plus ').replace(/−/g, ' minus ').replace(/×/g, ' times ').replace(/÷/g, ' divided by ')
    .replace(/=/g, ' equals ').replace(/¢/g, ' cents').replace(/…/g, ' ')
    .replace(/\s+/g, ' ').replace(/ ([,.?!])/g, '$1').trim();
}
