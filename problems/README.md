# Problem files

One file per grade. Each entry in a file is one kind of problem; the game fills in fresh numbers every time it asks it, so one entry gives hundreds of different questions.

| File | Grade |
|---|---|
| `kindergarten.js` | Kindergarten |
| `grade-1.js` … `grade-6.js` | Grades 1 to 6 |

Add, change or delete entries freely. Then check your work:

```bash
npm test
```

```bash
npm run problems -- 2
```

The first reports any entry that is broken, by file and problem number. The second prints sample questions for one grade (`k` or `0` for kindergarten) so you can read them through. An entry the game cannot read is skipped with a warning in the browser console; the rest keep working.

## An entry

```js
{ tier: 1, topic: 'Adding stories', standard: '1.OA.A.1',
  ask: '{name} has {a} mittens and finds {b} more. How many mittens now?',
  vars: { name: { of: ['Mia', 'Leo', 'Sam'] }, a: [3, 9], b: [2, 8] },
  where: 'a + b <= 15',
  answer: 'a + b',
  hint: 'Start at {a} and count on.',
  steps: ['{a} + {b} = {a + b}'] },
```

| Field | Meaning |
|---|---|
| `tier` | 1, 2 or 3. Tier 1 is the easiest; players move up a tier as they answer correctly. |
| `topic` | Short name shown above the question. |
| `standard` | The Common Core code. It must start with the grade (`K.`, `1.` … `6.`). |
| `ask` | The question. Anything in `{ }` is worked out and filled in. |
| `vars` | The numbers and words to fill in (see below). Leave it out for a fixed question. |
| `where` | Optional rule the numbers must pass, or a list of rules. Numbers are redrawn until they do. |
| `answer` | The formula for the right answer. |
| `hint` | Shown after a wrong try. It must not give the answer away. |
| `steps` | 1 to 4 lines shown when the answer is revealed. The last line must show the answer. |
| `unit` | Optional text shown after the answer box, such as `'cm'` or `'¢'`. Use `'$'` for money: the sign goes in front and the answer shows as `$5.50` (or `$12` for whole dollars). |
| `max` | Optional. Raises the largest answer allowed for this entry (see the limits below). |
| `art` | Optional row of pictures under the question, e.g. `'{row(a, "⭐")}'`. |
| `id` | Optional name. Without one the entry is numbered by its place in the file. |

Use plain quotes (`'…'` or `"…"`), not backticks. The file is ordinary JavaScript, so a list used by many entries can sit at the top (`const KIDS = ['Mia', 'Leo'];`) and be used as `{ of: KIDS }`.

## Vars

Vars are drawn in the order written, so a later one can use an earlier one.

| Written as | Gives |
|---|---|
| `a: [2, 9]` | A whole number from 2 to 9. |
| `a: [10, 90, 10]` | 10, 20, … 90 (the third number is the step). `[0.1, 0.9, 0.1]` gives tenths. |
| `b: [1, 'a - 1']` | A range whose ends are formulas. |
| `name: { of: ['Mia', 'Leo'] }` | One item from a list of words or numbers. |
| `total: 'a * b'` | A value worked out from earlier vars. |

## Other kinds of answer

A fraction, always shown in lowest terms. Add `mixed: true` to show 7/2 as 3 1/2.

```js
fraction: ['n', 'd'],          // top, bottom
```

A choice the player taps (2 to 4 options). `correct` is the text of the right option. Add `shuffle: true` to mix the order.

```js
choices: ['{a}', '{b}'], correct: '{max(a, b)}',
choices: ['odd', 'even'], correct: "{n % 2 == 0 ? 'even' : 'odd'}",
```

## Formulas

`+ - * / %` (`%` is the remainder), brackets, comparisons `== != < <= > >=`, `&&` (and), `||` (or), `!` (not), and `test ? this : that`.

| Helper | Gives |
|---|---|
| `min(a, b)`, `max(a, b)`, `abs(a)` | Smallest, largest, distance from zero. |
| `floor(x)`, `ceil(x)`, `round(x)`, `round(x, 2)` | Rounding down, up, to nearest, to 2 places. |
| `gcd(a, b)`, `lcm(a, b)`, `pow(a, b)`, `sqrt(a)` | Common factor and multiple, powers, square root. |
| `frac(n, d)`, `mixed(n, d)` | A fraction as text in lowest terms: `3/4`, `1 1/2`. |
| `money(x)`, `fixed(x, 1)` | A number with 2 (or the given) decimal places: `2.50`. |
| `plural(n, 'box', 'boxes')` | `box` when n is 1, else `boxes`. `plural(n, 'sled')` adds an s. |
| `choose(i, 'a', 'b', 'c')` | The item at position i, counting from 0. |
| `row(n, '⭐')` | n pictures, grouped in fives, for `art`. |

In `ask`, `hint` and `steps`, numbers of 1,000 and up get a comma and negatives a proper minus sign. Write `×`, `÷` and `−` in text for times, divide and minus.

## Limits the check enforces

- The question is at most 90 characters in kindergarten, 100 in grade 1 and 160 above. Kindergarten and grade 1 questions are read aloud and answered by tapping, so keep them short and their answers whole numbers.
- Answers are whole numbers through grade 2.
- The largest answer is 20 in kindergarten, 120 in grade 1 and 1,000 in grades 2 and 3, unless the entry sets `max`.
- Answers have at most 4 digits that matter (3 for decimals), and fraction bottoms stay at 24 or less: everything should be doable in the head in 10 to 20 seconds.
- Any sum written out in a question or step, such as `3 × 4 = 12`, must be true.
- At least 1 try in 10 must pass `where`.

The check cannot tell whether the formula matches the words of the question. Read the samples.
