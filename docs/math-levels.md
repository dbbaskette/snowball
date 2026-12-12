# Math levels: audit and question bank

The bank lives in `src/questions.js` (`makeQuestion(grade, tier, { rng, avoid })`), with tests in `test/questions.test.js`. The audit and the first tables cover grades 4–6 (CCSS), with three tiers per grade; kindergarten to grade 3 were added later and have [their own section](#kindergarten-to-grade-3).

## Audit of the previous bank (`src/math.js`)

The old bank had five question kinds per grade, used small operands, and offered four multiple-choice options whose distractors were the answer ± 1–4 steps. Kids could often guess the answer from those options.

| Grade | Kind | Example | Standard it actually matches | Verdict |
|---|---|---|---|---|
| 4 | `n × b`, n 11–23, b 2–9 | `17 × 6` | 4.NBT.B.5 (lowest case: 2-digit × 1-digit) | Bottom edge of grade 4. Never 3- or 4-digit, never 2×2. |
| 4 | `ab ÷ b`, quotient 3–9 | `24 ÷ 8` | 3.OA.C.7 (division facts within 100) | Grade 3 fact. Below level. |
| 4 | like-denominator sum, numerators 1–3 | `2/8 + 3/8` | 4.NF.B.3a | On grade but the easiest case. Sum never exceeds 1, no subtraction, no mixed numbers. |
| 4 | "squads pack n each, use b" (`a·n − b`) | `5 squads × 14, use 6` | 4.OA.A.3 | On grade. Numbers ≤ 207, so it reads as a grade 3 two-step problem. |
| 4 | rope around an n × b court | `18 m by 4 m` | 3.MD.D.8 (perimeter) | Grade 3 skill. Below level. |
| 5 | tenths + hundredths | `4.7 + 0.35` | 5.NBT.B.7 (borderline 4.NF.C.5) | Low end of grade 5. Never subtracts, sums < 6.5. |
| 5 | decimal × 10/100/1000 | `3.7 × 100` | 5.NBT.A.2 (partial) | Leaves out the exponent notation (10²) that the standard requires, and never divides. |
| 5 | "unlike" fractions where one denominator is double the other | `1/3 + 2/6` | 4.NF.A.1 + 4.NF.B.3 (one equivalence step) | Not real 5.NF.A.1. It never needs a true common denominator such as `2/3 + 3/4`. Below level. |
| 5 | km per lap × laps | `2.3 km × 4` | 5.NBT.B.7 (decimal × whole) | On grade, easy. |
| 5 | volume a × b × 5 | `7 × 4 × 5` | 5.MD.C.5b | On grade, but height is always 5 and it never asks for a missing edge. |
| 6 | `a : b = 3a : ?` | `4 : 7 = 12 : ?` | 3.OA.C.7 (× 3 fact) | The scale factor is always 3 and visible. Below level. |
| 6 | absolute value | `\|−17\|` | 6.NS.C.7c (trivial case) | Just drop the sign. Well below grade-6 rigor. |
| 6 | `a × x = ab` | `6 × x = 42` | 3.OA.A.4 (unknown factor) | A division fact written as an equation. Below level. |
| 6 | p% of total, total ∈ {20, 40, 60, 80} | `35% of 80` | 6.RP.A.3c | On grade. Only the answer format (multiple choice ± 1) weakens it. |
| 6 | rate × 4 hours | `42 km in 6 h → 4 h?` | 6.RP.A.3b | On grade, but every number comes from the times tables. |

Summary: 5 of 15 kinds are below grade (one or more grades down), 7 sit at the very easiest edge of their standard, and 3 are fair. Grade 6 had no fraction division, exponents, expressions, statistics, geometry or coordinate-plane work at all.

## New bank

Answers are typed on a keypad. The grade level comes from the **idea**, not from long computation.

**Mental-math rule:** a player must be able to answer each item in about 10–20 seconds in the middle of a game. That means:
- at most two short mental steps;
- no multi-row written algorithm and no long division;
- friendly numbers, such as zeros (3,020 × 4), 25s and 125s, halves and quarters, and single-digit tenths (7.2 ÷ 0.9);
- answers with few digits: decimal answers have at most 3 significant digits, and fraction denominators stay small (common denominators ≤ 24 in grade 5).

The tiers differ in reasoning depth, not digit count:
- Tier 1: one step.
- Tier 2: two steps.
- Tier 3: reasoning or a word problem.

`test/questions.test.js` enforces per-generator bounds on answers and operands.

Every `standard` is a code from the player's own grade. The examples below were produced by running the code with `mulberry32(2026)`.

Specific choices:
- Grade 4 mixed numbers keep the shared denominator in the prompt (4 4/6 − 1 3/6).
- Grade 4 remainders always use a one-digit divisor.
- Grade 5 decimal products stay to hundredths.
- Grade 6 products to thousandths (0.125 × 28) are in tier 2.

### Grade 4

**Tier 1 — fluent on-grade skills**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g4-mult-3x1` | Multi-digit multiplication | 4.NBT.B.5 | 360 × 3 = ? → **1080** |
| `g4-div-3by1` | Division (3-digit ÷ 1-digit) | 4.NBT.B.6 | 520 ÷ 5 = ? → **104** |
| `g4-frac-like` | Like-denominator fractions | 4.NF.B.3 | 3/3 − 1/3 = ? → **2/3** |
| `g4-rect-area-perim` | Area and perimeter | 4.MD.A.3 | A rectangular sled shed floor is 15 m long and 5 m wide. What is its perimeter? → **40 m** |
| `g4-round` | Rounding whole numbers | 4.NBT.A.3 | Round 26,952 to the nearest ten. → **26950** |
| `g4-prime-composite` | Prime or composite | 4.OA.B.4 | Is 78 prime or composite? → **composite** |

**Tier 2 — standard on-grade**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g4-mult-2x2` | Multi-digit multiplication | 4.NBT.B.5 | 50 × 22 = ? → **1100** |
| `g4-mult-4x1` | Multi-digit multiplication | 4.NBT.B.5 | 3,900 × 2 = ? → **7800** |
| `g4-div-remainder` | Division with remainders | 4.NBT.B.6 | 83 snowballs are packed into crates that hold 8 each. How many snowballs are left over? → **3** |
| `g4-whole-x-frac` | Whole number × fraction | 4.NF.B.4 | 2 × 3/8 = ? → **3/4** |
| `g4-decimal-fractions` | Tenths, hundredths and decimals | 4.NF.C.6 | 0.8 = ?/100 → **80** |
| `g4-convert` | Measurement conversion | 4.MD.A.1 | Convert: 2 ft 7 in = ? in → **31 in** |
| `g4-angle` | Unknown angles | 4.MD.C.7 | Three angles share a vertex and together form a straight angle. Two are 80° and 45°. What is the third? → **55 °** |

**Tier 3 — multi-step / stretch**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g4-remainder-word` | Interpreting remainders | 4.OA.A.3 | 2 ski clubs of 4 skiers each line up for a lift. Each chair holds 6 riders. How many chairs are needed to carry everyone? → **2** |
| `g4-mixed-like` | Mixed numbers (like denominators) | 4.NF.B.3c | 3 2/4 + 2 3/4 = ? → **6 1/4** |
| `g4-compare-frac` | Comparing fractions | 4.NF.A.2 | Which sign makes it true? 1/2 ☐ 11/12 → **<** |
| `g4-area-to-perim` | Missing side, then perimeter | 4.MD.A.3 | A rectangular snow fort has a floor area of 108 m². One side is 9 m long. What is the perimeter of the floor? → **42 m** |
| `g4-pattern` | Number patterns | 4.OA.C.5 | A pattern starts at 6. Rule: × 2, then − 2. What is the 5th term? → **66** |
| `g4-multistep` | Multi-step word problems | 4.OA.A.3 | A team packs 2 crates with 10 snowballs each, rolls 10 more, then throws 25. How many snowballs are left? → **5** |

### Grade 5

**Tier 1 — fluent on-grade skills**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g5-dec-addsub` | Decimal addition and subtraction | 5.NBT.B.7 | 8.35 − 1.8 = ? → **6.55** |
| `g5-pow10` | Powers of ten | 5.NBT.A.2 | 2.18 × 10³ = ? → **2180** |
| `g5-mult-3x2` | Multi-digit multiplication | 5.NBT.B.5 | 125 × 16 = ? → **2000** |
| `g5-order-ops` | Order of operations | 5.OA.A.1 | (10 − 8) × 4 + 3 = ? → **11** |
| `g5-compare-dec` | Comparing decimals | 5.NBT.A.3b | Which sign makes it true? 3.837 ☐ 3.749 → **>** |

**Tier 2 — standard on-grade**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g5-div-4by2` | Division with 2-digit divisors | 5.NBT.B.6 | 600 ÷ 30 = ? → **20** |
| `g5-frac-unlike` | Unlike-denominator fractions | 5.NF.A.1 | 1/2 − 1/3 = ? → **1/6** |
| `g5-frac-mult` | Fraction × fraction | 5.NF.B.4 | 2/3 × 1/2 = ? → **1/3** |
| `g5-dec-mult` | Decimal multiplication | 5.NBT.B.7 | 1.9 × 0.4 = ? → **0.76** |
| `g5-volume` | Volume of rectangular prisms | 5.MD.C.5 | An ice block is 5 cm long, 5 cm wide and 4 cm tall. What is its volume? → **100 cm³** |
| `g5-round-dec` | Rounding decimals | 5.NBT.A.4 | Round 43.052 to the nearest tenth. → **43.1** |

**Tier 3 — multi-step / stretch**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g5-unitfrac-div` | Dividing unit fractions | 5.NF.B.7a | 4 skiers share 1/3 of a pan of cocoa fudge equally. What fraction of the whole pan does each get? → **1/12** |
| `g5-dec-div` | Decimal division | 5.NBT.B.7 | 1.2 ÷ 0.3 = ? → **4** |
| `g5-mixed-mult` | Multiplying mixed numbers | 5.NF.B.6 | A sled team runs a 1 1/4 km loop 5 times. How far does it travel? → **6 1/4 km** |
| `g5-metric-dec` | Metric conversion with decimals | 5.MD.A.1 | 40.1 L = ? mL → **40100 mL** |
| `g5-composite-volume` | Composite volume | 5.MD.C.5c | A snow sculpture is built from two rectangular ice blocks: 4 ft × 3 ft × 5 ft and 3 ft × 3 ft × 3 ft. What is its total volume? → **87 ft³** |
| `g5-frac-word` | Fraction word problems | 5.NF.A.2 | The lodge starts with 2 liters of hot cocoa. Skiers drink 1/2 L, then 1/6 L more. How much is left? → **1 1/3 L** |

### Grade 6

**Tier 1 — fluent on-grade skills**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g6-equiv-ratio` | Equivalent ratios | 6.RP.A.3a | A hot cocoa recipe uses 9 scoops of cocoa for every 6 cups of milk. How many cups of milk go with 6 scoops? → **4** |
| `g6-unit-rate` | Unit rates | 6.RP.A.3b | 4 cups of hot cocoa cost $3.00. What does 1 cup cost, in dollars? → **0.75** |
| `g6-percent-of` | Percent of a quantity | 6.RP.A.3c | 10% of 100 = ? → **10** |
| `g6-exponent` | Whole-number exponents | 6.EE.A.1 | 4⁴ = ? → **256** |
| `g6-gcf-lcm` | GCF and LCM | 6.NS.B.4 | Cocoa cups come in stacks of 9 and lids in stacks of 6. What is the smallest number of cups you can buy to have exactly as many lids? → **18** |
| `g6-dec-addsub` | Multi-digit decimal addition and subtraction | 6.NS.B.3 | 2.03 + 4.5 − 1.03 = ? → **5.5** |

**Tier 2 — standard on-grade**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g6-dec-mult` | Multi-digit decimal multiplication | 6.NS.B.3 | 2.5 × 2.9 = ? → **7.25** |
| `g6-frac-div` | Fraction ÷ fraction | 6.NS.A.1 | How many 1/4-cup servings are in 5/6 cup of cocoa mix? → **10/3** |
| `g6-eval-expr` | Evaluating expressions | 6.EE.A.2c | Evaluate (x² + 5) ÷ 3 when x = 8. → **23** |
| `g6-one-step-eq` | One-step equations | 6.EE.B.7 | Solve for x: (1/3)x = 8 → **24** |
| `g6-percent-whole` | Finding the whole from a percent | 6.RP.A.3c | 23 is 10% of what number? → **230** |
| `g6-dec-div` | Multi-digit decimal division | 6.NS.B.3 | 7.2 ÷ 0.12 = ? → **60** |
| `g6-multidigit-div` | Multi-digit division | 6.NS.B.2 | 6,750 ÷ 75 = ? → **90** |

**Tier 3 — multi-step / stretch**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g6-mean-median` | Mean and median | 6.SP.B.5c | Sled run times (seconds): 13, 11, 18, 17, 11. What is the mean? → **14 s** |
| `g6-area-poly` | Area of triangles and trapezoids | 6.G.A.1 | A triangular team pennant has a base of 6 cm and a height of 5 cm. What is its area? → **15 cm²** |
| `g6-coord-distance` | Distance on the coordinate plane | 6.NS.C.8 | How far apart are the points (−6, 3) and (−6, −4)? → **7 units** |
| `g6-compare-rational` | Comparing rational numbers | 6.NS.C.7a | Which sign makes it true? 3.91 ☐ −1.42 → **>** |
| `g6-ratio-convert` | Unit conversion with ratios | 6.RP.A.3d | A backcountry ski tour lasts 75 minutes. How many hours is that? → **1.25 h** |
| `g6-volume-frac` | Volume with fractional edges | 6.G.A.2 | A rectangular ice block measures 2 1/2 ft by 4 ft by 3/4 ft. What is its volume? → **7 1/2 ft³** |
| `g6-distributive` | Equivalent expressions | 6.EE.A.3 | Simplify, then evaluate when x = 8: 2x + 2 + 3x − 3 → **39** |

## Problem files

The tables in this document list the generators written in code (`src/questions.js` and `src/questions-early.js`). Each grade also has a file of plain entries in `problems/` that anyone can edit without touching the code: a question with blanks, the ranges for its numbers, and a formula for the answer. `src/problem-files.js` turns each entry into a generator and adds it to the same grade and tier pool, so built-in and file problems come up side by side. File problems have ids ending in `-p` and their place in the file (`g2-p7`).

- `problems/README.md` describes the entry format.
- `npm run problems -- 3` prints sample questions for grade 3.
- `test/problems.test.js` generates every entry 300 times and checks the same rules as the built-in bank (tidy answers, size limits, no hint that gives the answer away, a last step that shows the answer), plus that every sum written out in a question or step is true.
- An entry that cannot be read is left out with a console warning and the rest of the bank keeps working.

## Kindergarten to grade 3

These four grades live in `src/questions-early.js` and follow the same rules as the bank above, with four differences for young players:

- **Kindergarten is grade 0.** Its standards start with `K.` and its generator ids with `gk-`.
- **Pictures.** Counting, first addition and array problems carry an `art` string: rows of pictures, spaced in fives and wrapped at ten, that the quiz shows under the prompt.
- **Tap to answer.** In the kindergarten and grade 1 arenas a whole-number answer is picked from four buttons (`tapChoices`): the answer and three near misses, in counting order. Grades 2 and 3 type on the keypad like the older grades.
- **Read aloud.** Kindergarten and grade 1 problems and hints are spoken with the browser's speech voice; grades 2 and 3 have a Read it button. `spoken(text)` turns signs into words ("3 + 2 = ?" is read as "3 plus 2 equals what number").

Kindergarten prompts stay under 60 characters and answers stay within 20, apart from counting by tens to 100.

### Kindergarten

**Tier 1 — first skills**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `gk-count` | Counting | K.CC.B.5 | How many trees? 🌲🌲🌲🌲🌲 🌲🌲🌲 → **8** |
| `gk-next` | Counting on | K.CC.A.2 | What comes next? 2, 3, 4, ? → **5** |
| `gk-add-5` | Adding within 5 | K.OA.A.5 | 3 + 2 = ? 🌲🌲🌲  +  🌲🌲 → **5** |
| `gk-sub-5` | Subtracting within 5 | K.OA.A.5 | 2 − 1 = ? → **1** |
| `gk-bigger` | Comparing numbers | K.CC.C.7 | Which number is smaller? → **4** |
| `gk-shape` | Naming shapes | K.G.A.2 | Which shape is the circle? → **●** |

**Tier 2 — bigger numbers**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `gk-add-10` | Adding within 10 | K.OA.A.2 | 8 + 2 = ? 🌲🌲🌲🌲🌲🌲🌲🌲  +  🌲🌲 → **10** |
| `gk-sub-10` | Subtracting within 10 | K.OA.A.2 | 8 − 3 = ? → **5** |
| `gk-make-10` | Making ten | K.OA.A.4 | 8 + ? = 10 → **2** |
| `gk-count-20` | Counting to 20 | K.CC.B.5 | How many stars? ⭐⭐⭐⭐⭐ ⭐⭐⭐⭐⭐ / ⭐ → **11** |
| `gk-before-after` | Number order | K.CC.A.2 | What number comes just before 8? → **7** |
| `gk-story` | Story problems within 10 | K.OA.A.2 | There are 8 trees. 5 go away. How many are left? → **3** |

**Tier 3 — reasoning**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `gk-teen` | Teen numbers | K.NBT.A.1 | 11 = 10 + ? → **1** |
| `gk-count-on` | Counting to 20 | K.CC.A.2 | What comes next? 17, 18, 19, ? → **20** |
| `gk-tens` | Counting by tens | K.CC.A.1 | Count by tens: 20, 30, 40, ? → **50** |
| `gk-break` | Breaking numbers apart | K.OA.A.3 | 6 = 5 + ? → **1** |
| `gk-more-group` | Comparing groups | K.CC.C.6 | Which group has fewer? 🧤🧤🧤🧤🧤 🧤🧤 / ⛄⛄⛄⛄⛄ ⛄⛄⛄⛄ → **🧤** |

### Grade 1

**Tier 1 — first skills**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g1-add-facts` | Addition facts | 1.OA.C.6 | 4 + 2 = ? → **6** |
| `g1-sub-facts` | Subtraction facts | 1.OA.C.6 | 12 − 3 = ? → **9** |
| `g1-missing` | Missing numbers | 1.OA.D.8 | ? + 5 = 8 → **3** |
| `g1-tens-ones` | Tens and ones | 1.NBT.B.2 | Which digit is in the ones place of 90? → **0** |
| `g1-compare` | Comparing numbers | 1.NBT.B.3 | Which sign makes it true? 89 ☐ 98 → **<** |
| `g1-count-120` | Counting to 120 | 1.NBT.A.1 | What comes next? 69, 70, 71, ? → **72** |

**Tier 2 — bigger numbers**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g1-add-20` | Adding within 20 | 1.OA.C.6 | 9 + 9 = ? → **18** |
| `g1-sub-20` | Subtracting within 20 | 1.OA.C.6 | 11 − 9 = ? → **2** |
| `g1-ten-more` | Ten more, ten less | 1.NBT.C.5 | What is 10 more than 48? → **58** |
| `g1-add-tens` | Adding tens | 1.NBT.C.4 | 25 + 30 = ? → **55** |
| `g1-story` | Story problems within 20 | 1.OA.A.1 | You make 12 snowballs. You throw 3. How many are left? → **9** |
| `g1-three` | Adding three numbers | 1.OA.A.2 | 1 + 8 + 9 = ? → **18** |

**Tier 3 — reasoning**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g1-missing-20` | Missing numbers | 1.OA.D.8 | 12 − ? = 5 → **7** |
| `g1-sub-tens` | Subtracting tens | 1.NBT.C.6 | 30 − 20 = ? → **10** |
| `g1-true-false` | The equal sign | 1.OA.D.7 | True or false? 7 + 6 = 5 + 8 → **true** |
| `g1-add-regroup` | Adding within 100 | 1.NBT.C.4 | 26 + 9 = ? → **35** |
| `g1-data` | Reading data | 1.MD.C.4 | Votes: snowshoes 5, sleds 3, skis 2. How many votes in all? → **10** |

### Grade 2

**Tier 1 — first skills**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g2-add-100` | Adding within 100 | 2.NBT.B.5 | 17 + 71 = ? → **88** |
| `g2-sub-100` | Subtracting within 100 | 2.NBT.B.5 | 44 − 31 = ? → **13** |
| `g2-skip` | Skip counting | 2.NBT.A.2 | Skip count by 5s: 60, 65, 70, ? → **75** |
| `g2-odd-even` | Odd and even | 2.OA.C.3 | Is 20 odd or even? → **even** |
| `g2-place` | Hundreds, tens and ones | 2.NBT.A.1 | 4 hundreds, 6 tens and 7 ones = ? → **467** |
| `g2-ten-hundred` | Adding and subtracting 10 or 100 | 2.NBT.B.8 | 441 − 10 = ? → **431** |

**Tier 2 — bigger numbers**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g2-add-regroup` | Adding with regrouping | 2.NBT.B.5 | 18 + 29 = ? → **47** |
| `g2-sub-regroup` | Subtracting with regrouping | 2.NBT.B.5 | 42 − 17 = ? → **25** |
| `g2-array` | Rows and columns | 2.OA.C.4 | 4 rows of 4 trees. How many in all? 🌲🌲🌲🌲 / 🌲🌲🌲🌲 / 🌲🌲🌲🌲 / 🌲🌲🌲🌲 → **16** |
| `g2-money` | Counting coins | 2.MD.C.8 | You have 3 dimes, 1 nickel and 2 pennies. How many cents is that? → **37 ¢** |
| `g2-compare` | Comparing three-digit numbers | 2.NBT.A.4 | Which sign makes it true? 991 ☐ 379 → **>** |
| `g2-story` | Story problems within 100 | 2.OA.A.1 | There are 46 sleds on the hill. 26 slide away. How many are left? → **20** |

**Tier 3 — reasoning**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g2-add-1000` | Adding within 1,000 | 2.NBT.B.7 | 515 + 154 = ? → **669** |
| `g2-sub-1000` | Subtracting within 1,000 | 2.NBT.B.7 | 503 − 141 = ? → **362** |
| `g2-two-step` | Two-step story problems | 2.OA.A.1 | 18 kids are on the sled hill. 8 more come. Then 6 go home. How many kids are on the hill now? → **20** |
| `g2-four-addends` | Adding four numbers | 2.NBT.B.6 | 10 + 25 + 10 + 20 = ? → **65** |
| `g2-length` | Adding and subtracting lengths | 2.MD.B.5 | A red sled is 62 cm long. A blue sled is 34 cm long. How much longer is the red sled? → **28 cm** |

### Grade 3

**Tier 1 — first skills**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g3-mult-easy` | Multiplication facts | 3.OA.C.7 | 10 × 5 = ? → **50** |
| `g3-div-easy` | Division facts | 3.OA.C.7 | 45 ÷ 5 = ? → **9** |
| `g3-round` | Rounding | 3.NBT.A.1 | Round 375 to the nearest hundred. → **400** |
| `g3-add-sub-1000` | Adding and subtracting within 1,000 | 3.NBT.A.2 | 749 − 150 = ? → **599** |
| `g3-mult-10` | Multiplying by tens | 3.NBT.A.3 | 6 × 20 = ? → **120** |

**Tier 2 — bigger numbers**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g3-mult-hard` | Multiplication facts | 3.OA.C.7 | 8 × 8 = ? → **64** |
| `g3-unknown-factor` | Unknown factors | 3.OA.A.4 | ? ÷ 7 = 7 → **49** |
| `g3-fraction` | Naming fractions | 3.NF.A.1 | A waffle is cut into 3 equal pieces. You eat 2. What fraction of the waffle did you eat? → **2/3** |
| `g3-area-perim` | Area and perimeter | 3.MD.C.7 | A rectangle is 9 units long and 5 units wide. What is its area? → **45 square units** |
| `g3-groups` | Equal groups | 3.OA.A.3 | 54 mittens are shared equally among 9 kids. How many mittens does each kid get? → **6** |
| `g3-compare-frac` | Comparing fractions | 3.NF.A.3.d | Which sign makes it true? 1/3 ☐ 1/6 → **>** |

**Tier 3 — reasoning**

| Generator id | Topic | CCSS | Example (seed 2026) → answer |
|---|---|---|---|
| `g3-two-step` | Two-step problems | 3.OA.D.8 | Your team has 21 snowballs. You pack 2 more boxes of 7. How many snowballs does the team have now? → **35** |
| `g3-equiv-frac` | Equivalent fractions | 3.NF.A.3.b | 1/4 = ?/8 → **2** |
| `g3-elapsed` | Elapsed time | 3.MD.A.1 | Sled practice starts at 1:25 and ends at 1:45. How many minutes long is it? → **20 minutes** |
| `g3-perim-missing` | Perimeter | 3.MD.D.8 | A rectangle has a perimeter of 30 units. It is 9 units long. How wide is it? → **6 units** |
| `g3-pattern` | Number patterns | 3.OA.D.9 | The rule is add 9. The pattern begins 5, 14, 23, … What number comes next? → **32** |

## How answers are checked

- `parseAnswer(text)` accepts several typed forms:
  - integers and decimals, with optional thousands commas (`1,482`), a leading `.` (`.5`) or trailing zeros (`0.50`);
  - a leading `-` or Unicode `−`;
  - fractions (`12/8`) and mixed numbers (`1 3/4`).

  It returns `null` for empty input, garbage, `3//4`, `1.2.3` and zero denominators.
- `checkAnswer(q, text)` handles the two formats differently:
  - For `number` and `fraction` questions, the parsed value must equal `q.value` within 1e-9. Any equivalent form is therefore correct: `3/4`, `6/8`, `0.75` and `.75` all match `3/4`, and `1 1/2`, `3/2` and `1.5` all match each other.
  - `choice` questions (`>`/`<`/`=`, prime/composite, odd/even, a shape or a picture) need an exact match after trimming.
- The canonical `answer` string has a fixed form:
  - fraction answers are in simplest form: improper for bare arithmetic, mixed numbers for mixed-number contexts;
  - decimal answers terminate with at most 3 places, and generators never produce a repeating decimal.
- The test suite does three things:
  - It generates 400 seeded questions per grade × tier.
  - It recomputes each answer from `q.data` with an independent solver table.
  - It checks answer format, hint leakage, worked-step consistency, mental-math size limits and how `avoid` steers generator choice.

  Run `QSAMPLES=20000 node --test test/questions.test.js` for a deeper sweep.
