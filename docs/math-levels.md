# Math levels: audit and question bank

The bank lives in `src/questions.js` (`makeQuestion(grade, tier, { rng, avoid })`), with tests in `test/questions.test.js`. This file covers grades 4–6 (CCSS), with three tiers per grade.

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

## How answers are checked

- `parseAnswer(text)` accepts several typed forms:
  - integers and decimals, with optional thousands commas (`1,482`), a leading `.` (`.5`) or trailing zeros (`0.50`);
  - a leading `-` or Unicode `−`;
  - fractions (`12/8`) and mixed numbers (`1 3/4`).

  It returns `null` for empty input, garbage, `3//4`, `1.2.3` and zero denominators.
- `checkAnswer(q, text)` handles the two formats differently:
  - For `number` and `fraction` questions, the parsed value must equal `q.value` within 1e-9. Any equivalent form is therefore correct: `3/4`, `6/8`, `0.75` and `.75` all match `3/4`, and `1 1/2`, `3/2` and `1.5` all match each other.
  - `choice` questions (`>`/`<`/`=`, prime/composite) need an exact match after trimming.
- The canonical `answer` string has a fixed form:
  - fraction answers are in simplest form: improper for bare arithmetic, mixed numbers for mixed-number contexts;
  - decimal answers terminate with at most 3 places, and generators never produce a repeating decimal.
- The test suite does three things:
  - It generates 400 seeded questions per grade × tier.
  - It recomputes each answer from `q.data` with an independent solver table.
  - It checks answer format, hint leakage, worked-step consistency, mental-math size limits and how `avoid` steers generator choice.

  Run `QSAMPLES=20000 node --test test/questions.test.js` for a deeper sweep.
