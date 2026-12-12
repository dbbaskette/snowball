import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, resultMedal, trails, MAX_AMMO, snowballsFor, comboMultiplier, points, CHALLENGE, ROUNDS, ROUND_HEAL } from '../src/match.js';

const solve = m => m.submit(m.question.answer);

// The arenas run from kindergarten (grade 0) to grade 6.
const trail = grade => trails.find(t => t.grade === grade);
test('Snowballs are only earned by solving, and a miss costs one', () => {
  const m = new Match(trail(4), Math.random, { challenges: false });
  assert.equal(m.phase, 'math'); assert.equal(m.throwBall(), false);
  assert.equal(m.submit('not a number').correct, false); assert.equal(m.ammo, 0);
  const r = solve(m);
  assert.equal(r.correct, true); assert.equal(m.phase, 'field');
  assert.equal(r.reward.snowballs, snowballsFor(1) - 1, 'one miss costs one snowball');
  assert.ok(snowballsFor(3) > snowballsFor(2) && snowballsFor(2) > snowballsFor(1));
});
test('Two first-try answers raise the tier and a second try lowers it', () => {
  const m = new Match(trail(5), Math.random, { challenges: false });
  solve(m); assert.equal(m.tier, 1);
  m.openSideline(); solve(m); assert.equal(m.tier, 2);
  m.openSideline(); solve(m); m.openSideline(); solve(m); assert.equal(m.tier, 3);
  m.openSideline(); assert.equal(m.question.tier, 3);
  const before = m.ice, r = solve(m);
  assert.equal(r.reward.ice, 1, 'tier 3 on the first try packs an ice ball'); assert.equal(m.ice, Math.min(3, before + 1));
  m.openSideline(); m.submit('x'); solve(m); assert.equal(m.tier, 2);
});
test('Two misses reveal the solution and skipping gives an easier problem', () => {
  const m = new Match(trail(6), Math.random, { challenges: false }); m.tier = 3; m.question = m.nextQuestion();
  assert.equal(m.submit('x').reveal, false); assert.equal(m.submit('x').reveal, true);
  m.skip(); assert.equal(m.tier, 2); assert.equal(m.question.tier, 2); assert.equal(m.attempts, 0);
});
test('Ammo is capped and each throw spends one', () => {
  const m = new Match(trail(4), Math.random, { challenges: false });
  for (let i = 0; i < 6; i++) { m.openSideline(); solve(m); }
  assert.equal(m.ammo, MAX_AMMO);
  assert.equal(m.throwBall(), 'snow'); assert.equal(m.ammo, MAX_AMMO - 1); assert.equal(m.shots, 1);
  const ice = m.ice; assert.ok(ice > 0);
  assert.equal(m.throwBall(true), 'ice'); assert.equal(m.ice, ice - 1);
});
test('Tags, counters and streaks score as described', () => {
  const m = new Match(trail(5), Math.random, { challenges: false }); solve(m);
  const base = m.score;
  assert.equal(m.land({ kind: 'tag' }).gained, points.tag);
  assert.equal(m.land({ kind: 'tag', counter: true }).gained, points.tag + points.counter);
  const third = m.land({ kind: 'tag', moving: true });
  assert.equal(third.multiplier, 1.5); assert.equal(third.gained, Math.round((points.tag + points.moving) * 1.5));
  assert.equal(m.land({ kind: 'wall', blocksBroken: 1 }).gained, points.block);
  assert.equal(m.combo, 0, 'a wall hit ends the streak'); assert.equal(m.bestCombo, 3);
  assert.equal(comboMultiplier(5), 2); assert.equal(m.counters, 1);
  assert.ok(m.score > base);
});
test('Knocking out every rival wins, and running out of hits loses', () => {
  for (const trail of trails) {
    const win = new Match(trail); solve(win);
    for (let round = 1; round <= ROUNDS; round++) {
      assert.equal(win.round, round); assert.equal(win.phase, 'field');
      for (let i = 0; i < trail.rivals; i++) {
        const info = win.land({ kind: 'tag', out: true });
        assert.equal(info.round, i === trail.rivals - 1 && round < ROUNDS ? round + 1 : 0, 'the clearing throw announces the next round');
      }
    }
    assert.equal(win.knockouts, trail.rivals * ROUNDS);
    assert.equal(win.phase, 'done'); assert.equal(win.result, 'won'); assert.equal(win.throwBall(), false);
    assert.equal(win.lifeBonus, trail.lives * points.life);
    const lose = new Match(trail); solve(lose);
    for (let i = 0; i < trail.lives - 1; i++) lose.tagged();
    assert.equal(lose.phase, 'field'); lose.tagged();
    assert.equal(lose.result, 'lost'); assert.equal(resultMedal(lose), null);
  }
});
test('Medals need a win; gold needs accuracy, a counter and first-try math', () => {
  const m = new Match(trail(4), Math.random, { challenges: false }); m.result = 'won'; m.solved = 4; m.firstTry = 2;
  m.shots = 10; m.hits = 3; assert.equal(resultMedal(m), 'Bronze');
  m.hits = 5; assert.equal(resultMedal(m), 'Silver');
  m.hits = 7; m.counters = 1; assert.equal(resultMedal(m), 'Silver', 'first-try math is too low for gold');
  m.firstTry = 4; assert.equal(resultMedal(m), 'Gold');
  m.counters = 0; assert.equal(resultMedal(m), 'Silver', 'gold needs a counter');
});

test('A challenge is one step harder and a first-try answer calls the yeti', () => {
  const m = new Match(trail(4), Math.random, { challenges: false });
  m.question = m.nextQuestion(true);
  assert.equal(m.question.challenge, true); assert.equal(m.question.tier, 2); assert.equal(m.question.grade, 4);
  const score = m.score, r = solve(m);
  assert.equal(r.reward.yeti, true); assert.equal(m.yetis, 1);
  m.ammo = 2; m.yetiSnow(20); assert.equal(m.ammo, MAX_AMMO);
  assert.equal(m.yetiBonus(), points.yeti); assert.ok(m.score >= score + points.yeti);
  m.tier = 3; m.openSideline(); m.question = m.nextQuestion(true);
  assert.equal(m.question.grade, 5, 'at the top tier a challenge previews the next grade'); assert.equal(m.question.tier, 2);
});
test('Missing a challenge costs nothing', () => {
  const m = new Match(trail(5), Math.random, { challenges: false });
  solve(m); m.openSideline(); solve(m); m.openSideline();
  const tier = m.tier, streak = m.mathStreak, solved = m.solved;
  m.question = m.nextQuestion(true);
  m.submit('x'); assert.equal(m.mathStreak, streak, 'the streak survives');
  const r = solve(m);
  assert.equal(r.reward.yeti, false); assert.equal(m.yetis, 0);
  assert.equal(m.tier, tier, 'the tier does not drop'); assert.equal(m.solved, solved, 'it does not count against the first-try rate');
});
test('Every match offers the yeti once, early, and stops after it comes', () => {
  for (let game = 0; game < 200; game++) {
    const m = new Match(trail(6));
    const seen = [];
    for (let i = 0; i < 12; i++) { if (m.question.challenge) seen.push(i); solve(m); m.openSideline(); }
    assert.equal(seen.length, 1, 'one challenge when it is solved first try');
    assert.ok(seen[0] >= CHALLENGE.first[0] && seen[0] <= CHALLENGE.first[1], 'as the third or fourth question');
    assert.equal(m.yetis, 1);
  }
});
test('A missed challenge comes round again until the yeti is called', () => {
  const m = new Match(trail(4));
  const seen = [];
  for (let i = 0; i < 12; i++) {
    if (m.question.challenge) { seen.push(i); if (seen.length < 3) m.submit('x'); }
    solve(m); m.openSideline();
  }
  assert.equal(seen.length, 3, 'two misses, then the one that calls the yeti');
  assert.equal(seen[1] - seen[0], CHALLENGE.retry + 1); assert.equal(seen[2] - seen[1], CHALLENGE.retry + 1);
  assert.equal(m.yetis, 1);
});
test('Clearing a round gives two hits back and a bonus, up to full health', () => {
  const m = new Match(trail(4), Math.random, { challenges: false }); solve(m);
  m.tagged(); m.tagged(); m.tagged();
  const before = m.score;
  for (let i = 0; i < 3; i++) m.land({ kind: 'miss' }), m.land({ kind: 'tag', out: true });
  assert.equal(m.round, 2); assert.equal(m.down, 0); assert.equal(m.lives, trail(4).lives - 3 + ROUND_HEAL);
  assert.ok(m.score >= before + points.round);
  for (let i = 0; i < 3; i++) m.land({ kind: 'tag', out: true });
  assert.equal(m.round, 3); assert.equal(m.lives, trail(4).lives, 'never above the starting hits');
});

test('There is an arena for every grade from kindergarten to grade 6', () => {
  assert.deepEqual(trails.map(t => t.grade), [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(new Set(trails.map(t => t.name)).size, 7);
  for (const t of trails) {
    const m = new Match(t);
    assert.equal(m.question.grade, t.grade); assert.equal(m.lives, t.lives);
    // Younger arenas help the aim more; the three oldest give none.
    assert.equal(!!t.assist, t.grade < 4);
  }
  assert.ok(trail(0).assist > trail(1).assist && trail(1).assist > trail(2).assist && trail(2).assist > trail(3).assist);
});
test('Kindergarten and grade 1 answer by tapping, and a challenge borrows from the next grade up', () => {
  for (const grade of [0, 1]) {
    const m = new Match(trail(grade), Math.random, { challenges: false });
    for (let i = 0; i < 60; i++) {
      const q = m.question;
      if (q.format === 'number') { assert.equal(q.taps.length, 4); assert.ok(q.taps.includes(q.answer)); } else assert.equal(q.taps, null);
      assert.ok(m.submit(q.answer).correct); m.openSideline();
    }
  }
  assert.equal(new Match(trail(2), Math.random, { challenges: false }).question.taps, undefined);
  const m = new Match(trail(0), Math.random, { challenges: false }); m.tier = 3;
  const q = m.nextQuestion(true);
  assert.equal(q.grade, 1); assert.equal(q.tier, 2); assert.ok(q.challenge);
});
