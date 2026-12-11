import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, resultMedal, trails, MAX_AMMO, snowballsFor, comboMultiplier, points } from '../src/match.js';

const solve = m => m.submit(m.question.answer);

test('Snowballs are only earned by solving, and a miss costs one', () => {
  const m = new Match(trails[0]);
  assert.equal(m.phase, 'math'); assert.equal(m.throwBall(), false);
  assert.equal(m.submit('not a number').correct, false); assert.equal(m.ammo, 0);
  const r = solve(m);
  assert.equal(r.correct, true); assert.equal(m.phase, 'field');
  assert.equal(r.reward.snowballs, snowballsFor(1) - 1, 'one miss costs one snowball');
  assert.ok(snowballsFor(3) > snowballsFor(2) && snowballsFor(2) > snowballsFor(1));
});
test('Two first-try answers raise the tier and a second try lowers it', () => {
  const m = new Match(trails[1]);
  solve(m); assert.equal(m.tier, 1);
  m.openSideline(); solve(m); assert.equal(m.tier, 2);
  m.openSideline(); solve(m); m.openSideline(); solve(m); assert.equal(m.tier, 3);
  m.openSideline(); assert.equal(m.question.tier, 3);
  const before = m.ice, r = solve(m);
  assert.equal(r.reward.ice, 1, 'tier 3 on the first try packs an ice ball'); assert.equal(m.ice, Math.min(3, before + 1));
  m.openSideline(); m.submit('x'); solve(m); assert.equal(m.tier, 2);
});
test('Two misses reveal the solution and skipping gives an easier problem', () => {
  const m = new Match(trails[2]); m.tier = 3; m.question = m.nextQuestion();
  assert.equal(m.submit('x').reveal, false); assert.equal(m.submit('x').reveal, true);
  m.skip(); assert.equal(m.tier, 2); assert.equal(m.question.tier, 2); assert.equal(m.attempts, 0);
});
test('Ammo is capped and each throw spends one', () => {
  const m = new Match(trails[0]);
  for (let i = 0; i < 6; i++) { m.openSideline(); solve(m); }
  assert.equal(m.ammo, MAX_AMMO);
  assert.equal(m.throwBall(), 'snow'); assert.equal(m.ammo, MAX_AMMO - 1); assert.equal(m.shots, 1);
  const ice = m.ice; assert.ok(ice > 0);
  assert.equal(m.throwBall(true), 'ice'); assert.equal(m.ice, ice - 1);
});
test('Tags, counters and streaks score as described', () => {
  const m = new Match(trails[1]); solve(m);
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
    for (let i = 0; i < trail.rivals; i++) win.land({ kind: 'tag', out: true });
    assert.equal(win.phase, 'done'); assert.equal(win.result, 'won'); assert.equal(win.throwBall(), false);
    assert.equal(win.lifeBonus, trail.lives * points.life);
    const lose = new Match(trail); solve(lose);
    for (let i = 0; i < trail.lives - 1; i++) lose.tagged();
    assert.equal(lose.phase, 'field'); lose.tagged();
    assert.equal(lose.result, 'lost'); assert.equal(resultMedal(lose), null);
  }
});
test('Medals need a win; gold needs accuracy, a counter and first-try math', () => {
  const m = new Match(trails[0]); m.result = 'won'; m.solved = 4; m.firstTry = 2;
  m.shots = 10; m.hits = 3; assert.equal(resultMedal(m), 'Bronze');
  m.hits = 5; assert.equal(resultMedal(m), 'Silver');
  m.hits = 7; m.counters = 1; assert.equal(resultMedal(m), 'Silver', 'first-try math is too low for gold');
  m.firstTry = 4; assert.equal(resultMedal(m), 'Gold');
  m.counters = 0; assert.equal(resultMedal(m), 'Silver', 'gold needs a counter');
});
