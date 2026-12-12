// Snowball Showdown question bank for kindergarten to grade 3 (CCSS), in the same shape as questions.js.
// Kindergarten is grade 0. Kindergarten and grade 1 items are written to be heard as well as read: short
// sentences, small numbers and, where it helps, a row of pictures (`art`) to count.

const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const pick = (r, xs) => xs[Math.floor(r() * xs.length)];
const shuffle = (r, xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
const num = v => ({ answer: String(v), value: v, format: 'number' });
const choice = (answer, options) => ({ answer, value: null, format: 'choice', options });
const sgn = (x, y) => (x > y ? '>' : x < y ? '<' : '=');
const SIGNS = ['>', '<', '='];
const tens = n => Math.floor(n / 10);

// Things to count, and a way to lay them out: fives are spaced apart and every ten starts a new line, so a
// group can be seen at a glance.
export const THINGS = [['⛄', 'snowmen'], ['🌲', 'trees'], ['🧤', 'mittens'], ['🛷', 'sleds'], ['⭐', 'stars']];
const tally = (g, n) => Array.from({ length: n }, (_, i) => g + (i === n - 1 ? '' : i % 10 === 9 ? '\n' : i % 5 === 4 ? ' ' : '')).join('');
export const SHAPES = { circle: '●', square: '■', triangle: '▲', rectangle: '▬' };

// ---------- Kindergarten ----------
const GK = {
  1: [
    { id: 'gk-count', topic: 'Counting', standard: 'K.CC.B.5', gen(r) {
      const [g, name] = pick(r, THINGS), n = ri(r, 3, 10);
      return { prompt: `How many ${name}?`, art: tally(g, n), ...num(n),
        hint: 'Point to each one and count out loud.',
        steps: [`Count one at a time: ${Array.from({ length: n }, (_, i) => i + 1).join(', ')}`, `There are ${n} ${name}.`],
        data: { n, g } };
    } },
    { id: 'gk-next', topic: 'Counting on', standard: 'K.CC.A.2', gen(r) {
      const s = ri(r, 1, 7), v = s + 3;
      return { prompt: `What comes next?  ${s}, ${s + 1}, ${s + 2}, ?`, ...num(v),
        hint: 'Say the numbers out loud and keep counting.',
        steps: [`After ${s + 2} comes ${v}.`], data: { s } };
    } },
    { id: 'gk-add-5', topic: 'Adding within 5', standard: 'K.OA.A.5', gen(r) {
      const a = ri(r, 1, 4), b = ri(r, 1, 5 - a), [g] = pick(r, THINGS);
      return { prompt: `${a} + ${b} = ?`, art: `${g.repeat(a)}  +  ${g.repeat(b)}`, ...num(a + b),
        hint: 'Count all the pictures together.',
        steps: [`Start at ${a} and count on ${b} more.`, `${a} + ${b} = ${a + b}`], data: { a, b, g } };
    } },
    { id: 'gk-sub-5', topic: 'Subtracting within 5', standard: 'K.OA.A.5', gen(r) {
      const a = ri(r, 2, 5), b = ri(r, 1, a - 1);
      return { prompt: `${a} − ${b} = ?`, ...num(a - b),
        hint: 'Hold up fingers for the first number, then put some down.',
        steps: [`Start at ${a} and count back ${b}.`, `${a} − ${b} = ${a - b}`], data: { a, b } };
    } },
    { id: 'gk-bigger', topic: 'Comparing numbers', standard: 'K.CC.C.7', gen(r) {
      const a = ri(r, 1, 10), b = ri(r, 1, 10);
      if (a === b) return null;
      const big = r() < .6, v = big ? Math.max(a, b) : Math.min(a, b);
      return { prompt: `Which number is ${big ? 'bigger' : 'smaller'}?`, ...choice(String(v), [String(a), String(b)]),
        hint: big ? 'The bigger number comes later when you count.' : 'The smaller number comes first when you count.',
        steps: [`Counting up, ${Math.min(a, b)} comes before ${Math.max(a, b)}.`, `So the ${big ? 'bigger' : 'smaller'} number is ${v}.`],
        data: { a, b, ask: big ? 'bigger' : 'smaller' } };
    } },
    { id: 'gk-shape', topic: 'Naming shapes', standard: 'K.G.A.2', gen(r) {
      const shape = pick(r, Object.keys(SHAPES));
      const fact = { circle: 'A circle is round and has no corners.', square: 'A square has 4 sides that are all the same length.',
        triangle: 'A triangle has 3 sides and 3 corners.', rectangle: 'A rectangle has 4 sides: 2 long and 2 short.' }[shape];
      return { prompt: `Which shape is the ${shape}?`, ...choice(SHAPES[shape], shuffle(r, Object.values(SHAPES))),
        hint: shape === 'circle' ? 'Look for the round one.' : 'Count the sides and corners of each shape.',
        steps: [fact, `The ${shape} is ${SHAPES[shape]}`], data: { shape } };
    } },
  ],
  2: [
    { id: 'gk-add-10', topic: 'Adding within 10', standard: 'K.OA.A.2', gen(r) {
      const a = ri(r, 2, 8), b = ri(r, Math.max(1, 6 - a), 10 - a), [g] = pick(r, THINGS);
      return { prompt: `${a} + ${b} = ?`, art: `${g.repeat(a)}  +  ${g.repeat(b)}`, ...num(a + b),
        hint: 'Start with the bigger number and count on.',
        steps: [`Start at ${Math.max(a, b)} and count on ${Math.min(a, b)} more.`, `${a} + ${b} = ${a + b}`], data: { a, b, g } };
    } },
    { id: 'gk-sub-10', topic: 'Subtracting within 10', standard: 'K.OA.A.2', gen(r) {
      const a = ri(r, 6, 10), b = ri(r, 1, a - 1);
      return { prompt: `${a} − ${b} = ?`, ...num(a - b),
        hint: 'Count back from the first number.',
        steps: [`Start at ${a} and count back ${b}.`, `${a} − ${b} = ${a - b}`], data: { a, b } };
    } },
    { id: 'gk-make-10', topic: 'Making ten', standard: 'K.OA.A.4', gen(r) {
      const a = ri(r, 1, 9), v = 10 - a;
      return { prompt: `${a} + ? = 10`, ...num(v),
        hint: 'Hold up that many fingers. How many fingers are still down?',
        steps: [`Count up from ${a} until you reach 10.`, `${a} + ${v} = 10`], data: { a } };
    } },
    { id: 'gk-count-20', topic: 'Counting to 20', standard: 'K.CC.B.5', gen(r) {
      const [g, name] = pick(r, THINGS), n = ri(r, 11, 20);
      return { prompt: `How many ${name}?`, art: tally(g, n), ...num(n),
        hint: 'A full row has ten. Start at ten and count on.',
        steps: ['The top row has 10.', `Count on ${n - 10} more: there are ${n} ${name}.`], data: { n, g } };
    } },
    { id: 'gk-before-after', topic: 'Number order', standard: 'K.CC.A.2', gen(r) {
      const n = ri(r, 3, 18), after = r() < .5, v = after ? n + 1 : n - 1;
      return { prompt: `What number comes just ${after ? 'after' : 'before'} ${n}?`, ...num(v),
        hint: after ? 'Count up one more.' : 'Count back one.',
        steps: [after ? `${n} and one more is ${v}.` : `One less than ${n} is ${v}.`], data: { n, dir: after ? 1 : -1 } };
    } },
    { id: 'gk-story', topic: 'Story problems within 10', standard: 'K.OA.A.2', gen(r) {
      const [g, name] = pick(r, THINGS), add = r() < .5;
      const a = add ? ri(r, 2, 7) : ri(r, 4, 10), b = add ? ri(r, 1, 10 - a) : ri(r, 1, a - 1), v = add ? a + b : a - b;
      const q = { prompt: add ? `You have ${a} ${name}. You get ${b} more. How many ${name} now?` : `There are ${a} ${name}. ${b} ${b === 1 ? 'goes' : 'go'} away. How many are left?`,
        ...num(v), hint: add ? 'Getting more means add.' : 'Going away means take away.',
        steps: [`${a} ${add ? '+' : '−'} ${b} = ${v}`], data: { a, b, op: add ? '+' : '-', g } };
      if (add) q.art = `${g.repeat(a)}  +  ${g.repeat(b)}`;
      return q;
    } },
  ],
  3: [
    { id: 'gk-teen', topic: 'Teen numbers', standard: 'K.NBT.A.1', gen(r) {
      const n = ri(r, 1, 9), whole = r() < .5, v = whole ? 10 + n : n;
      return { prompt: whole ? `10 + ${n} = ?` : `${10 + n} = 10 + ?`, ...num(v),
        hint: 'A teen number is one ten and some extra ones.',
        steps: [`${10 + n} is 1 ten and ${n} ones.`, `10 + ${n} = ${10 + n}`], data: { n, ask: whole ? 'whole' : 'ones' } };
    } },
    { id: 'gk-count-on', topic: 'Counting to 20', standard: 'K.CC.A.2', gen(r) {
      const s = ri(r, 8, 17), v = s + 3;
      return { prompt: `What comes next?  ${s}, ${s + 1}, ${s + 2}, ?`, ...num(v),
        hint: 'Say the numbers out loud and keep counting.',
        steps: [`After ${s + 2} comes ${v}.`], data: { s } };
    } },
    { id: 'gk-tens', topic: 'Counting by tens', standard: 'K.CC.A.1', gen(r) {
      const s = 10 * ri(r, 1, 7), v = s + 30;
      return { prompt: `Count by tens:  ${s}, ${s + 10}, ${s + 20}, ?`, ...num(v),
        hint: 'Each jump adds one more ten.',
        steps: [`${s + 20} and ten more is ${v}.`], data: { s } };
    } },
    { id: 'gk-break', topic: 'Breaking numbers apart', standard: 'K.OA.A.3', gen(r) {
      const n = ri(r, 5, 10), a = ri(r, 1, n - 1), v = n - a;
      return { prompt: `${n} = ${a} + ?`, ...num(v),
        hint: 'Start at the number you know and count up to the whole.',
        steps: [`${a} and how many more make ${n}?`, `${n} = ${a} + ${v}`], data: { n, a } };
    } },
    { id: 'gk-more-group', topic: 'Comparing groups', standard: 'K.CC.C.6', gen(r) {
      const [A, B] = shuffle(r, THINGS), a = ri(r, 4, 10), b = ri(r, 4, 10);
      if (a === b || Math.abs(a - b) > 3) return null;
      const more = r() < .6, win = (a > b) === more ? A : B;
      return { prompt: `Which group has ${more ? 'more' : 'fewer'}?`, art: `${tally(A[0], a)}\n${tally(B[0], b)}`, ...choice(win[0], [A[0], B[0]]),
        hint: 'Count each row, then compare the two numbers.',
        steps: [`There are ${a} ${A[1]} and ${b} ${B[1]}.`, `${Math.max(a, b)} is more than ${Math.min(a, b)}, so the answer is ${win[0]}`],
        data: { a, b, A: A[0], B: B[0], ask: more ? 'more' : 'fewer' } };
    } },
  ],
};

// ---------- Grade 1 ----------
const G1 = {
  1: [
    { id: 'g1-add-facts', topic: 'Addition facts', standard: '1.OA.C.6', gen(r) {
      const a = ri(r, 2, 9), b = ri(r, 2, 9);
      if (a + b > 12 || a + b < 6) return null;
      return { prompt: `${a} + ${b} = ?`, ...num(a + b),
        hint: 'Start with the bigger number and count on.',
        steps: [`Start at ${Math.max(a, b)} and count on ${Math.min(a, b)}.`, `${a} + ${b} = ${a + b}`], data: { a, b } };
    } },
    { id: 'g1-sub-facts', topic: 'Subtraction facts', standard: '1.OA.C.6', gen(r) {
      const a = ri(r, 6, 12), b = ri(r, 2, 9);
      if (b >= a || a - b > 9) return null;
      return { prompt: `${a} − ${b} = ?`, ...num(a - b),
        hint: 'Think addition: what plus the second number makes the first?',
        steps: [`${b} + ${a - b} = ${a}`, `${a} − ${b} = ${a - b}`], data: { a, b } };
    } },
    { id: 'g1-missing', topic: 'Missing numbers', standard: '1.OA.D.8', gen(r) {
      const c = ri(r, 6, 10), a = ri(r, 1, c - 1), v = c - a;
      return { prompt: r() < .5 ? `? + ${a} = ${c}` : `${a} + ? = ${c}`, ...num(v),
        hint: 'Count up from the number you know to the total.',
        steps: [`${c} − ${a} = ${v}`, `${a} + ${v} = ${c}`], data: { a, c } };
    } },
    { id: 'g1-tens-ones', topic: 'Tens and ones', standard: '1.NBT.B.2', gen(r) {
      const t = ri(r, 1, 9), o = ri(r, 0, 9), n = t * 10 + o, kind = pick(r, ['value', 'value', 'tens', 'ones']);
      if (kind === 'value') return { prompt: `${t} tens and ${o} ones = ?`, ...num(n),
        hint: 'Each ten is worth ten ones. Count the tens first, then add the ones.',
        steps: [`${t} tens = ${t * 10}`, `${t * 10} + ${o} = ${n}`], data: { t, o, kind } };
      const v = kind === 'tens' ? t : o;
      return { prompt: `Which digit is in the ${kind} place of ${n}?`, ...num(v),
        hint: 'In a two-digit number the tens digit is on the left and the ones digit is on the right.',
        steps: [`${n} is ${t} tens and ${o} ones.`, `The ${kind} digit is ${v}.`], data: { t, o, kind } };
    } },
    { id: 'g1-compare', topic: 'Comparing numbers', standard: '1.NBT.B.3', gen(r) {
      const a = ri(r, 10, 99), b = r() < .25 ? (a % 10) * 10 + tens(a) : ri(r, 10, 99);
      if (b < 10) return null;
      const s = sgn(a, b);
      return { prompt: `Which sign makes it true?  ${a} ☐ ${b}`, ...choice(s, SIGNS),
        hint: 'Compare the tens first. If the tens match, compare the ones. The open side of the sign faces the bigger number.',
        steps: [a === b ? 'Both numbers are the same.' : tens(a) !== tens(b) ? `${a} has ${tens(a)} tens and ${b} has ${tens(b)} tens.` : `The tens match, so compare the ones: ${a % 10} and ${b % 10}.`,
          `${a} ${s} ${b}`], data: { a, b } };
    } },
    { id: 'g1-count-120', topic: 'Counting to 120', standard: '1.NBT.A.1', gen(r) {
      const s = 10 * ri(r, 3, 11) - ri(r, 1, 3), v = s + 3;
      return { prompt: `What comes next?  ${s}, ${s + 1}, ${s + 2}, ?`, ...num(v),
        hint: 'Keep counting by ones. After a number that ends in nine, the tens go up.',
        steps: [`After ${s + 2} comes ${v}.`], data: { s } };
    } },
  ],
  2: [
    { id: 'g1-add-20', topic: 'Adding within 20', standard: '1.OA.C.6', gen(r) {
      const a = ri(r, 5, 9), b = ri(r, 11 - a, 9), up = 10 - a;
      return { prompt: `${a} + ${b} = ?`, ...num(a + b),
        hint: 'Make a ten first, then add what is left.',
        steps: [`Make ten: ${a} + ${up} = 10`, `${b - up} more makes ${a + b}.`], data: { a, b } };
    } },
    { id: 'g1-sub-20', topic: 'Subtracting within 20', standard: '1.OA.C.6', gen(r) {
      const a = ri(r, 11, 18), b = ri(r, a - 9, 9);
      return { prompt: `${a} − ${b} = ?`, ...num(a - b),
        hint: 'Think addition, or go back to ten first.',
        steps: [`Think: ${b} + ${a - b} = ${a}`, `${a} − ${b} = ${a - b}`], data: { a, b } };
    } },
    { id: 'g1-ten-more', topic: 'Ten more, ten less', standard: '1.NBT.C.5', gen(r) {
      const n = ri(r, 12, 88), more = r() < .5, v = more ? n + 10 : n - 10;
      return { prompt: `What is 10 ${more ? 'more' : 'less'} than ${n}?`, ...num(v),
        hint: 'Only the tens digit changes. The ones digit stays the same.',
        steps: [`${n} has ${tens(n)} tens. One ${more ? 'more' : 'fewer'} ten makes ${tens(v)} tens.`, `10 ${more ? 'more' : 'less'} than ${n} is ${v}.`],
        data: { n, d: more ? 10 : -10 } };
    } },
    { id: 'g1-add-tens', topic: 'Adding tens', standard: '1.NBT.C.4', gen(r) {
      const a = ri(r, 11, 68), b = 10 * ri(r, 1, 3);
      if (a + b > 99) return null;
      return { prompt: `${a} + ${b} = ?`, ...num(a + b),
        hint: 'Add the tens. The ones stay the same.',
        steps: [`${tens(a)} tens + ${b / 10} tens = ${tens(a) + b / 10} tens`, `${a} + ${b} = ${a + b}`], data: { a, b } };
    } },
    { id: 'g1-story', topic: 'Story problems within 20', standard: '1.OA.A.1', gen(r) {
      const kind = pick(r, ['join', 'left', 'compare']);
      if (kind === 'join') {
        const a = ri(r, 6, 12), b = ri(r, Math.max(3, 11 - a), Math.min(9, 20 - a));
        return { prompt: `There are ${a} sleds on the hill. ${b} more come. How many sleds now?`, ...num(a + b),
          hint: 'More coming means add.', steps: [`${a} + ${b} = ${a + b}`], data: { a, b, kind } };
      }
      const a = ri(r, 11, 18), b = ri(r, 3, 9);
      return { prompt: kind === 'left' ? `You make ${a} snowballs. You throw ${b}. How many are left?` : `Ana has ${a} stars. Ben has ${b} stars. How many more stars does Ana have?`,
        ...num(a - b), hint: kind === 'left' ? 'Throwing some away means subtract.' : 'To find how many more, subtract the smaller number from the bigger one.',
        steps: [`${a} − ${b} = ${a - b}`], data: { a, b, kind } };
    } },
    { id: 'g1-three', topic: 'Adding three numbers', standard: '1.OA.A.2', gen(r) {
      const a = ri(r, 1, 9), c = ri(r, 2, 9), nums = shuffle(r, [a, 10 - a, c]);
      return { prompt: `${nums.join(' + ')} = ?`, ...num(10 + c),
        hint: 'Look for two numbers that make ten, then add the last one.',
        steps: [`${a} + ${10 - a} = 10`, `10 + ${c} = ${10 + c}`], data: { nums } };
    } },
  ],
  3: [
    { id: 'g1-missing-20', topic: 'Missing numbers', standard: '1.OA.D.8', gen(r) {
      const kind = pick(r, ['add', 'start', 'take']), hint = 'Use the other operation: adding undoes subtracting, and subtracting undoes adding.';
      if (kind === 'add') {
        const c = ri(r, 11, 18), a = ri(r, c - 9, 9), v = c - a;
        return { prompt: `${a} + ? = ${c}`, ...num(v), hint, steps: [`${c} − ${a} = ${v}`, `${a} + ${v} = ${c}`], data: { kind, a, c } };
      }
      if (kind === 'start') {
        const b = ri(r, 2, 9), c = ri(r, 2, 9), v = b + c;
        return { prompt: `? − ${b} = ${c}`, ...num(v), hint, steps: [`${c} + ${b} = ${v}`, `${v} − ${b} = ${c}`], data: { kind, b, c } };
      }
      const a = ri(r, 11, 18), v = ri(r, a - 9, 9), c = a - v;
      return { prompt: `${a} − ? = ${c}`, ...num(v), hint, steps: [`${a} − ${c} = ${v}`, `${a} − ${v} = ${c}`], data: { kind, a, c } };
    } },
    { id: 'g1-sub-tens', topic: 'Subtracting tens', standard: '1.NBT.C.6', gen(r) {
      const a = 10 * ri(r, 3, 9), b = 10 * ri(r, 1, a / 10 - 1);
      return { prompt: `${a} − ${b} = ?`, ...num(a - b),
        hint: 'Subtract the tens, just like subtracting small numbers.',
        steps: [`${a / 10} tens − ${b / 10} tens = ${(a - b) / 10} tens`, `${a} − ${b} = ${a - b}`], data: { a, b } };
    } },
    { id: 'g1-true-false', topic: 'The equal sign', standard: '1.OA.D.7', gen(r) {
      const a = ri(r, 2, 9), b = ri(r, 2, 9), sum = a + b, c = ri(r, Math.max(1, sum - 9), Math.min(9, sum - 1));
      const same = r() < .5, d = same ? sum - c : sum - c + pick(r, [-2, -1, 1, 2]);
      if (d < 1 || d > 9) return null;
      const ans = same ? 'true' : 'false';
      return { prompt: `True or false?  ${a} + ${b} = ${c} + ${d}`, ...choice(ans, ['true', 'false']),
        hint: 'Work out each side. The equal sign means both sides have the same value.',
        steps: [`Left side: ${a} + ${b} = ${sum}`, `Right side: ${c} + ${d} = ${c + d}`, `${same ? 'They match' : 'They do not match'}, so it is ${ans}.`],
        data: { a, b, c, d } };
    } },
    { id: 'g1-add-regroup', topic: 'Adding within 100', standard: '1.NBT.C.4', gen(r) {
      const a = ri(r, 14, 88), b = ri(r, 3, 9), up = 10 - a % 10;
      if (a % 10 + b < 10 || a % 10 === 0) return null;
      return { prompt: `${a} + ${b} = ?`, ...num(a + b),
        hint: 'Add enough ones to reach the next ten, then add the rest.',
        steps: [`${a} + ${up} = ${a + up}`, `${a + up} + ${b - up} = ${a + b}`], data: { a, b } };
    } },
    { id: 'g1-data', topic: 'Reading data', standard: '1.MD.C.4', gen(r) {
      const names = shuffle(r, ['sleds', 'skis', 'skates', 'snowshoes']).slice(0, 3), counts = names.map(() => ri(r, 2, 8));
      const total = counts[0] + counts[1] + counts[2], list = names.map((n, i) => `${n} ${counts[i]}`).join(', ');
      if (total > 20) return null;
      if (r() < .5) return { prompt: `Votes: ${list}. How many votes in all?`, ...num(total),
        hint: 'Add all three numbers.',
        steps: [`${counts[0]} + ${counts[1]} = ${counts[0] + counts[1]}`, `${counts[0] + counts[1]} + ${counts[2]} = ${total}`], data: { counts, ask: 'all' } };
      const [i, j] = shuffle(r, [0, 1, 2]);
      if (counts[i] <= counts[j]) return null;
      return { prompt: `Votes: ${list}. How many more votes did ${names[i]} get than ${names[j]}?`, ...num(counts[i] - counts[j]),
        hint: 'To find how many more, subtract the smaller number from the bigger one.',
        steps: [`${counts[i]} − ${counts[j]} = ${counts[i] - counts[j]}`], data: { counts, ask: 'more', i, j } };
    } },
  ],
};

// ---------- Grade 2 ----------
const G2 = {
  1: [
    { id: 'g2-add-100', topic: 'Adding within 100', standard: '2.NBT.B.5', gen(r) {
      const t1 = ri(r, 1, 6), o1 = ri(r, 1, 8), t2 = ri(r, 1, 8 - t1), o2 = ri(r, 1, 9 - o1), a = t1 * 10 + o1, b = t2 * 10 + o2;
      return { prompt: `${a} + ${b} = ?`, ...num(a + b),
        hint: 'Add the tens, add the ones, then put them together.',
        steps: [`Tens: ${t1 * 10} + ${t2 * 10} = ${(t1 + t2) * 10}`, `Ones: ${o1} + ${o2} = ${o1 + o2}`, `${(t1 + t2) * 10} + ${o1 + o2} = ${a + b}`], data: { a, b } };
    } },
    { id: 'g2-sub-100', topic: 'Subtracting within 100', standard: '2.NBT.B.5', gen(r) {
      const t1 = ri(r, 3, 9), o1 = ri(r, 2, 9), t2 = ri(r, 1, t1 - 1), o2 = ri(r, 1, o1), a = t1 * 10 + o1, b = t2 * 10 + o2;
      return { prompt: `${a} − ${b} = ?`, ...num(a - b),
        hint: 'Subtract the tens, subtract the ones, then put them together.',
        steps: [`Tens: ${t1 * 10} − ${t2 * 10} = ${(t1 - t2) * 10}`, `Ones: ${o1} − ${o2} = ${o1 - o2}`, `${(t1 - t2) * 10} + ${o1 - o2} = ${a - b}`], data: { a, b } };
    } },
    { id: 'g2-skip', topic: 'Skip counting', standard: '2.NBT.A.2', gen(r) {
      const step = pick(r, [5, 10, 100]), s = step === 5 ? 5 * ri(r, 2, 18) : step === 10 ? 10 * ri(r, 11, 95) : 100 * ri(r, 1, 6), v = s + 3 * step;
      return { prompt: `Skip count by ${step}s:  ${s}, ${s + step}, ${s + 2 * step}, ?`, ...num(v),
        hint: 'Every jump is the same size. Make one more jump.',
        steps: [`${s + 2 * step} + ${step} = ${v}`], data: { s, step } };
    } },
    { id: 'g2-odd-even', topic: 'Odd and even', standard: '2.OA.C.3', gen(r) {
      const n = ri(r, 3, 20), even = n % 2 === 0, h = Math.floor(n / 2);
      return { prompt: `Is ${n} odd or even?`, ...choice(even ? 'even' : 'odd', ['odd', 'even']),
        hint: 'Try to split it into pairs. If one is left over, the number is odd.',
        steps: even ? [`${n} = ${h} + ${h}, two equal groups.`, `Nothing is left over, so ${n} is even.`] : [`${n} = ${h} + ${h} + 1`, `One is left over, so ${n} is odd.`],
        data: { n } };
    } },
    { id: 'g2-place', topic: 'Hundreds, tens and ones', standard: '2.NBT.A.1', gen(r) {
      const h = ri(r, 1, 9), t = ri(r, 0, 9), o = ri(r, 0, 9), n = h * 100 + t * 10 + o;
      if (r() < .5) return { prompt: `${h} hundreds, ${t} tens and ${o} ones = ?`, ...num(n),
        hint: 'Write the hundreds digit, then the tens digit, then the ones digit.',
        steps: [`${h * 100} + ${t * 10} + ${o} = ${n}`], data: { h, t, o, kind: 'build' } };
      const [place, name, d] = pick(r, [[100, 'hundreds', h], [10, 'tens', t], [1, 'ones', o]]);
      if (!d || [h, t, o].filter(x => x === d).length > 1) return null;
      return { prompt: `In ${n}, what is the value of the digit ${d}?`, ...num(d * place),
        hint: 'The value depends on the place: hundreds, tens or ones.',
        steps: [`The ${d} is in the ${name} place.`, `${d} ${name} = ${d * place}`], data: { h, t, o, kind: 'digit', place } };
    } },
    { id: 'g2-ten-hundred', topic: 'Adding and subtracting 10 or 100', standard: '2.NBT.B.8', gen(r) {
      const n = ri(r, 120, 880), d = pick(r, [10, -10, 100, -100]), big = Math.abs(d) === 100, v = n + d;
      if (!big && tens(n) % 10 === (d > 0 ? 9 : 0)) return null;
      const digit = big ? Math.floor(n / 100) : tens(n) % 10, name = big ? 'hundreds' : 'tens';
      return { prompt: `${n} ${d > 0 ? '+' : '−'} ${Math.abs(d)} = ?`, ...num(v),
        hint: `Only the ${name} digit changes.`,
        steps: [`${n} has ${digit} ${name}. One ${d > 0 ? 'more' : 'fewer'} makes ${digit + Math.sign(d)}.`, `${n} ${d > 0 ? '+' : '−'} ${Math.abs(d)} = ${v}`], data: { n, d } };
    } },
  ],
  2: [
    { id: 'g2-add-regroup', topic: 'Adding with regrouping', standard: '2.NBT.B.5', gen(r) {
      const a = ri(r, 15, 68), b = ri(r, 13, 49), T = (tens(a) + tens(b)) * 10, O = a % 10 + b % 10;
      if (O < 10 || a + b > 99) return null;
      return { prompt: `${a} + ${b} = ?`, ...num(a + b),
        hint: 'Add the tens and the ones separately. When the ones make more than ten, that is one more ten.',
        steps: [`Tens: ${tens(a) * 10} + ${tens(b) * 10} = ${T}`, `Ones: ${a % 10} + ${b % 10} = ${O}`, `${T} + ${O} = ${a + b}`], data: { a, b } };
    } },
    { id: 'g2-sub-regroup', topic: 'Subtracting with regrouping', standard: '2.NBT.B.5', gen(r) {
      const a = ri(r, 31, 95), b = ri(r, 12, a - 8), mid = a - tens(b) * 10;
      if (a % 10 >= b % 10) return null;
      return { prompt: `${a} − ${b} = ?`, ...num(a - b),
        hint: 'Take away the tens first, then the ones.',
        steps: [`${a} − ${tens(b) * 10} = ${mid}`, `${mid} − ${b % 10} = ${a - b}`], data: { a, b } };
    } },
    { id: 'g2-array', topic: 'Rows and columns', standard: '2.OA.C.4', gen(r) {
      const rows = ri(r, 2, 5), cols = ri(r, 2, 5), [g, name] = pick(r, THINGS), v = rows * cols;
      return { prompt: `${rows} rows of ${cols} ${name}. How many in all?`, art: Array(rows).fill(g.repeat(cols)).join('\n'), ...num(v),
        hint: 'Add the same number once for every row.',
        steps: [`${Array(rows).fill(cols).join(' + ')} = ${v}`], data: { rows, cols, g } };
    } },
    { id: 'g2-money', topic: 'Counting coins', standard: '2.MD.C.8', gen(r) {
      const COINS = [['quarter', 'quarters', 25, 3], ['dime', 'dimes', 10, 4], ['nickel', 'nickels', 5, 3], ['penny', 'pennies', 1, 4]];
      const want = new Set(shuffle(r, [0, 1, 2, 3]).slice(0, ri(r, 2, 3)));
      const have = COINS.map((c, i) => (want.has(i) ? ri(r, 1, c[3]) : 0)), v = have.reduce((s, n, i) => s + n * COINS[i][2], 0);
      if (v > 99) return null;
      const used = COINS.map((c, i) => [c, have[i]]).filter(([, n]) => n);
      const words = used.map(([c, n]) => `${n} ${n === 1 ? c[0] : c[1]}`);
      return { prompt: `You have ${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}. How many cents is that?`, ...num(v), unit: '¢',
        hint: 'A quarter is 25¢, a dime is 10¢, a nickel is 5¢ and a penny is 1¢. Start with the biggest coins.',
        steps: [...used.map(([c, n]) => `${n} ${n === 1 ? c[0] : c[1]} = ${n * c[2]}¢`), `${used.map(([c, n]) => n * c[2]).join(' + ')} = ${v}`],
        data: { q: have[0], d: have[1], n: have[2], p: have[3] } };
    } },
    { id: 'g2-compare', topic: 'Comparing three-digit numbers', standard: '2.NBT.A.4', gen(r) {
      const a = ri(r, 101, 999), b = r() < .5 ? Math.floor(a / 100) * 100 + ri(r, 0, 99) : ri(r, 101, 999), s = sgn(a, b);
      const why = a === b ? 'Both numbers are the same.' : Math.floor(a / 100) !== Math.floor(b / 100) ? 'The hundreds are different, so compare the hundreds.'
        : tens(a) !== tens(b) ? 'The hundreds match, so compare the tens.' : 'The hundreds and tens match, so compare the ones.';
      return { prompt: `Which sign makes it true?  ${a} ☐ ${b}`, ...choice(s, SIGNS),
        hint: 'Compare the hundreds first, then the tens, then the ones.',
        steps: [why, `${a} ${s} ${b}`], data: { a, b } };
    } },
    { id: 'g2-story', topic: 'Story problems within 100', standard: '2.OA.A.1', gen(r) {
      const kind = pick(r, ['join', 'left', 'compare']), a = ri(r, 24, 75), b = ri(r, 12, 38);
      if (kind === 'join') {
        if (a + b > 99) return null;
        return { prompt: `A ski shop has ${a} hats. It gets ${b} more. How many hats does it have now?`, ...num(a + b),
          hint: 'Getting more means add.', steps: [`${a} + ${b} = ${a + b}`], data: { a, b, kind } };
      }
      if (b >= a) return null;
      return { prompt: kind === 'left' ? `There are ${a} sleds on the hill. ${b} slide away. How many are left?` : `The red team packed ${a} snowballs. The blue team packed ${b}. How many more did the red team pack?`,
        ...num(a - b), hint: kind === 'left' ? 'Sliding away means subtract.' : 'To find how many more, subtract the smaller number from the bigger one.',
        steps: [`${a} − ${b} = ${a - b}`], data: { a, b, kind } };
    } },
  ],
  3: [
    { id: 'g2-add-1000', topic: 'Adding within 1,000', standard: '2.NBT.B.7', gen(r) {
      const a = ri(r, 120, 640), b = ri(r, 110, 340), H = Math.floor(a / 100) * 100 + Math.floor(b / 100) * 100, R = a % 100 + b % 100;
      if (a % 10 + b % 10 > 9 || a + b > 999 || !(a % 100) || !(b % 100)) return null;
      return { prompt: `${a} + ${b} = ?`, ...num(a + b),
        hint: 'Add the hundreds, then add the tens and ones.',
        steps: [`Hundreds: ${a - a % 100} + ${b - b % 100} = ${H}`, `Tens and ones: ${a % 100} + ${b % 100} = ${R}`, `${H} + ${R} = ${a + b}`], data: { a, b } };
    } },
    { id: 'g2-sub-1000', topic: 'Subtracting within 1,000', standard: '2.NBT.B.7', gen(r) {
      const a = ri(r, 250, 990), b = ri(r, 110, a - 105), mid = a - (b - b % 100);
      if (a % 10 < b % 10 || !(b % 100)) return null;
      return { prompt: `${a} − ${b} = ?`, ...num(a - b),
        hint: 'Subtract the hundreds first, then the tens and ones.',
        steps: [`${a} − ${b - b % 100} = ${mid}`, `${mid} − ${b % 100} = ${a - b}`], data: { a, b } };
    } },
    { id: 'g2-two-step', topic: 'Two-step story problems', standard: '2.OA.A.1', gen(r) {
      const a = ri(r, 18, 45), b = ri(r, 5, 14), c = ri(r, 6, 25);
      if (r() < .5) return { prompt: `You pack ${a} snowballs. You throw ${b}. Then you pack ${c} more. How many snowballs do you have now?`, ...num(a - b + c),
        hint: 'Do one step at a time: first subtract what you threw, then add what you packed.',
        steps: [`${a} − ${b} = ${a - b}`, `${a - b} + ${c} = ${a - b + c}`], data: { a, b, c, kind: 'throw' } };
      if (c >= a + b) return null;
      return { prompt: `${a} kids are on the sled hill. ${b} more come. Then ${c} go home. How many kids are on the hill now?`, ...num(a + b - c),
        hint: 'Do one step at a time: first add the kids who came, then subtract the kids who left.',
        steps: [`${a} + ${b} = ${a + b}`, `${a + b} − ${c} = ${a + b - c}`], data: { a, b, c, kind: 'come' } };
    } },
    { id: 'g2-four-addends', topic: 'Adding four numbers', standard: '2.NBT.B.6', gen(r) {
      const nums = [0, 0, 0, 0].map(() => 5 * ri(r, 2, 7)), v = nums.reduce((s, n) => s + n, 0);
      if (v > 100) return null;
      return { prompt: `${nums.join(' + ')} = ?`, ...num(v),
        hint: 'Add two numbers at a time, then add the two totals.',
        steps: [`${nums[0]} + ${nums[1]} = ${nums[0] + nums[1]}`, `${nums[2]} + ${nums[3]} = ${nums[2] + nums[3]}`, `${nums[0] + nums[1]} + ${nums[2] + nums[3]} = ${v}`], data: { nums } };
    } },
    { id: 'g2-length', topic: 'Adding and subtracting lengths', standard: '2.MD.B.5', gen(r) {
      const thing = pick(r, ['scarf', 'sled', 'ski', 'rope']);
      if (r() < .5) {
        const a = ri(r, 35, 90), b = ri(r, 12, a - 9);
        return { prompt: `A red ${thing} is ${a} cm long. A blue ${thing} is ${b} cm long. How much longer is the red ${thing}?`, ...num(a - b), unit: 'cm',
          hint: 'To find how much longer, subtract the shorter length from the longer one.', steps: [`${a} − ${b} = ${a - b}`], data: { a, b, kind: 'longer' } };
      }
      const a = ri(r, 18, 55), b = ri(r, 15, 40);
      if (a + b > 99) return null;
      return { prompt: `A red ${thing} is ${a} cm long. A blue ${thing} is ${b} cm long. How long are they laid end to end?`, ...num(a + b), unit: 'cm',
        hint: 'End to end means add the two lengths.', steps: [`${a} + ${b} = ${a + b}`], data: { a, b, kind: 'together' } };
    } },
  ],
};

// ---------- Grade 3 ----------
const G3 = {
  1: [
    { id: 'g3-mult-easy', topic: 'Multiplication facts', standard: '3.OA.C.7', gen(r) {
      const a = pick(r, [2, 3, 4, 5, 10]), b = ri(r, 2, 10), [x, y] = r() < .5 ? [a, b] : [b, a];
      return { prompt: `${x} × ${y} = ?`, ...num(a * b),
        hint: 'Think of equal groups, or skip count.',
        steps: [`${x} groups of ${y}`, `${x} × ${y} = ${a * b}`], data: { a, b } };
    } },
    { id: 'g3-div-easy', topic: 'Division facts', standard: '3.OA.C.7', gen(r) {
      const d = pick(r, [2, 3, 4, 5, 10]), q = ri(r, 2, 10);
      return { prompt: `${d * q} ÷ ${d} = ?`, ...num(q),
        hint: 'Think multiplication: what times the second number makes the first?',
        steps: [`${d} × ${q} = ${d * q}`, `${d * q} ÷ ${d} = ${q}`], data: { n: d * q, d } };
    } },
    { id: 'g3-round', topic: 'Rounding', standard: '3.NBT.A.1', gen(r) {
      const place = pick(r, [10, 100]), n = ri(r, 112, 949);
      if (n % place === 0) return null;
      const v = Math.round(n / place) * place, name = place === 10 ? 'ten' : 'hundred', digit = Math.floor(n % place / (place / 10));
      return { prompt: `Round ${n} to the nearest ${name}.`, ...num(v),
        hint: `Look at the digit just to the right of the ${name}s place: 5 or more rounds up.`,
        steps: [`The digit to the right of the ${name}s place is ${digit}.`, `${digit >= 5 ? 'Round up' : 'Round down'}: ${n} → ${v}`], data: { n, place } };
    } },
    { id: 'g3-add-sub-1000', topic: 'Adding and subtracting within 1,000', standard: '3.NBT.A.2', gen(r) {
      const add = r() < .5, b = 10 * ri(r, 12, 39), a = add ? ri(r, 125, 590) : ri(r, b + 110, 950), v = add ? a + b : a - b, op = add ? '+' : '−';
      if (a % 10 === 0) return null;
      const mid = add ? a + (b - b % 100) : a - (b - b % 100);
      return { prompt: `${a} ${op} ${b} = ?`, ...num(v),
        hint: `${add ? 'Add' : 'Subtract'} the hundreds first, then the tens.`,
        steps: b % 100 ? [`${a} ${op} ${b - b % 100} = ${mid}`, `${mid} ${op} ${b % 100} = ${v}`] : [`${a} ${op} ${b} = ${v}`], data: { a, b, op: add ? '+' : '-' } };
    } },
    { id: 'g3-mult-10', topic: 'Multiplying by tens', standard: '3.NBT.A.3', gen(r) {
      const a = ri(r, 2, 9), t = ri(r, 2, 9);
      return { prompt: `${a} × ${t * 10} = ?`, ...num(a * t * 10),
        hint: 'Multiply the single digits, then make the answer ten times as big.',
        steps: [`${a} × ${t} = ${a * t}`, `${a * t} tens = ${a * t * 10}`], data: { a, b: t * 10 } };
    } },
  ],
  2: [
    { id: 'g3-mult-hard', topic: 'Multiplication facts', standard: '3.OA.C.7', gen(r) {
      const a = ri(r, 6, 9), b = ri(r, 6, 9);
      return { prompt: `${a} × ${b} = ?`, ...num(a * b),
        hint: 'Break one factor apart: five groups plus the rest.',
        steps: [`${a} × 5 = ${a * 5}`, `${a} × ${b - 5} = ${a * (b - 5)}`, `${a * 5} + ${a * (b - 5)} = ${a * b}`], data: { a, b } };
    } },
    { id: 'g3-unknown-factor', topic: 'Unknown factors', standard: '3.OA.A.4', gen(r) {
      const a = ri(r, 3, 9), b = ri(r, 3, 9), p = a * b, kind = pick(r, ['factor', 'factor', 'divisor', 'whole']);
      const hint = 'Use the fact family: multiplication and division undo each other.';
      if (kind === 'factor') return { prompt: r() < .5 ? `? × ${a} = ${p}` : `${a} × ? = ${p}`, ...num(b), hint, steps: [`${p} ÷ ${a} = ${b}`, `${b} × ${a} = ${p}`], data: { a, b, kind } };
      if (kind === 'divisor') return { prompt: `${p} ÷ ? = ${a}`, ...num(b), hint, steps: [`${a} × ${b} = ${p}`, `${p} ÷ ${b} = ${a}`], data: { a, b, kind } };
      return { prompt: `? ÷ ${a} = ${b}`, ...num(p), hint, steps: [`${b} × ${a} = ${p}`, `${p} ÷ ${a} = ${b}`], data: { a, b, kind } };
    } },
    { id: 'g3-fraction', topic: 'Naming fractions', standard: '3.NF.A.1', gen(r) {
      const d = pick(r, [2, 3, 4, 6, 8]), n = ri(r, 1, d - 1), [food, part] = pick(r, [['pizza', 'slices'], ['pie', 'slices'], ['granola bar', 'pieces'], ['waffle', 'pieces']]);
      if (gcd(n, d) !== 1) return null;
      return { prompt: `A ${food} is cut into ${d} equal ${part}. You eat ${n}. What fraction of the ${food} did you eat?`, answer: `${n}/${d}`, value: n / d, format: 'fraction',
        hint: 'The bottom number is how many equal parts in all. The top number is how many parts you ate.',
        steps: [`There are ${d} equal parts, so each part is 1/${d}.`, `${n} ${n === 1 ? 'part is' : 'parts are'} ${n}/${d}`], data: { n, d } };
    } },
    { id: 'g3-area-perim', topic: 'Area and perimeter', standard: '3.MD.C.7', gen(r) {
      const l = ri(r, 4, 9), w = ri(r, 2, l - 1), area = r() < .5, v = area ? l * w : 2 * (l + w);
      return { prompt: `A rectangle is ${l} units long and ${w} units wide. What is its ${area ? 'area' : 'perimeter'}?`, ...num(v),
        unit: area ? 'square units' : 'units', standard: area ? '3.MD.C.7' : '3.MD.D.8',
        hint: area ? 'Area counts the squares inside: multiply length by width.' : 'Perimeter is the distance all the way around: two lengths plus two widths.',
        steps: area ? ['Area = length × width', `${l} × ${w} = ${v}`] : [`${l} + ${w} = ${l + w}`, `2 × ${l + w} = ${v}`], data: { l, w, kind: area ? 'area' : 'perimeter' } };
    } },
    { id: 'g3-groups', topic: 'Equal groups', standard: '3.OA.A.3', gen(r) {
      const n = ri(r, 3, 9), k = ri(r, 2, 8), t = n * k;
      if (r() < .5) return { prompt: `${n} sleds each carry ${k} kids. How many kids is that in all?`, ...num(t),
        hint: 'Equal groups: multiply the number of groups by the size of each group.',
        steps: [`${n} groups of ${k}`, `${n} × ${k} = ${t}`], data: { n, k, kind: 'groups' } };
      return { prompt: `${t} mittens are shared equally among ${n} kids. How many mittens does each kid get?`, ...num(k),
        hint: 'Sharing equally means dividing.',
        steps: [`${n} × ${k} = ${t}`, `${t} ÷ ${n} = ${k}`], data: { n, t, kind: 'share' } };
    } },
    { id: 'g3-compare-frac', topic: 'Comparing fractions', standard: '3.NF.A.3.d', gen(r) {
      let a, b, c, d, why;
      if (r() < .5) { b = d = pick(r, [3, 4, 6, 8]); a = ri(r, 1, b - 1); c = ri(r, 1, b - 1); why = 'The pieces are the same size, so more pieces is more.'; }
      else { a = c = pick(r, [1, 1, 2, 3]); b = pick(r, [2, 3, 4, 6, 8]); d = pick(r, [2, 3, 4, 6, 8]); why = 'The number of pieces is the same, so the bigger pieces win. A smaller bottom number means bigger pieces.'; }
      if (a >= b || c >= d || (a === c && b === d)) return null;
      const s = sgn(a * d, c * b);
      return { prompt: `Which sign makes it true?  ${a}/${b} ☐ ${c}/${d}`, ...choice(s, SIGNS),
        hint: 'Same bottom number: more pieces is more. Same top number: the smaller bottom number has bigger pieces.',
        steps: [why, `${a}/${b} ${s} ${c}/${d}`], data: { a, b, c, d } };
    } },
  ],
  3: [
    { id: 'g3-two-step', topic: 'Two-step problems', standard: '3.OA.D.8', gen(r) {
      if (r() < .5) {
        const n = ri(r, 2, 6), p = ri(r, 2, 8), paid = pick(r, [10, 20, 50].filter(t => t > n * p && t - n * p < 30));
        if (!paid) return null;
        return { prompt: `You buy ${n} hot cocoas for $${p} each and pay with $${paid}. How many dollars of change do you get?`, ...num(paid - n * p), unit: 'dollars',
          hint: 'Find the total cost first, then subtract it from what you paid.',
          steps: [`${n} × ${p} = ${n * p}`, `${paid} − ${n * p} = ${paid - n * p}`], data: { kind: 'change', n, p, paid } };
      }
      const a = ri(r, 12, 40), n = ri(r, 2, 6), k = ri(r, 3, 9);
      return { prompt: `Your team has ${a} snowballs. You pack ${n} more boxes of ${k}. How many snowballs does the team have now?`, ...num(a + n * k),
        hint: 'Find how many are in the boxes first, then add them to what you had.',
        steps: [`${n} × ${k} = ${n * k}`, `${a} + ${n * k} = ${a + n * k}`], data: { kind: 'boxes', a, n, k } };
    } },
    { id: 'g3-equiv-frac', topic: 'Equivalent fractions', standard: '3.NF.A.3.b', gen(r) {
      const [a, b] = pick(r, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4]]), k = ri(r, 2, 4);
      if (b * k > 12) return null;
      return { prompt: `${a}/${b} = ?/${b * k}`, ...num(a * k),
        hint: 'Multiply the top and the bottom by the same number.',
        steps: [`${b} × ${k} = ${b * k}, so multiply the top by ${k} too.`, `${a} × ${k} = ${a * k}, so ${a}/${b} = ${a * k}/${b * k}`], data: { a, b, k } };
    } },
    { id: 'g3-elapsed', topic: 'Elapsed time', standard: '3.MD.A.1', gen(r) {
      const h = ri(r, 1, 11), m = 5 * ri(r, 0, 10), dur = 5 * ri(r, 3, 11), end = h * 60 + m + dur, h2 = Math.floor(end / 60), m2 = end % 60;
      const at = (hh, mm) => `${hh}:${String(mm).padStart(2, '0')}`;
      return { prompt: `Sled practice starts at ${at(h, m)} and ends at ${at(h2, m2)}. How many minutes long is it?`, ...num(dur), unit: 'minutes',
        hint: 'Count up from the start time to the end time. If you pass a new hour, jump to that hour first.',
        steps: h2 === h ? [`${m2} − ${m} = ${dur}`] : [`${at(h, m)} to ${at(h2, 0)} is ${60 - m} minutes.`, `${60 - m} + ${m2} = ${dur}`], data: { start: [h, m], end: [h2, m2] } };
    } },
    { id: 'g3-perim-missing', topic: 'Perimeter', standard: '3.MD.D.8', gen(r) {
      const l = ri(r, 5, 12), w = ri(r, 2, l - 1), p = 2 * (l + w);
      return { prompt: `A rectangle has a perimeter of ${p} units. It is ${l} units long. How wide is it?`, ...num(w), unit: 'units',
        hint: 'Half the perimeter is one length plus one width.',
        steps: [`${p} ÷ 2 = ${l + w}`, `${l + w} − ${l} = ${w}`], data: { p, l } };
    } },
    { id: 'g3-pattern', topic: 'Number patterns', standard: '3.OA.D.9', gen(r) {
      const k = ri(r, 3, 9), s = ri(r, 2, 12), v = s + 3 * k;
      return { prompt: `The rule is add ${k}. The pattern begins ${s}, ${s + k}, ${s + 2 * k}, … What number comes next?`, ...num(v),
        hint: 'Add the rule number to the last number shown.',
        steps: [`${s + 2 * k} + ${k} = ${v}`], data: { s, k } };
    } },
  ],
};

export const EARLY = { 0: GK, 1: G1, 2: G2, 3: G3 };
