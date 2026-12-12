import test from 'node:test';
import assert from 'node:assert/strict';
import { Fort, makeShot, ballAt, firstContact, crosswind, flightTime, apex, windSpeed, yetiTargets, GRAVITY } from '../src/course.js';
import { Squad, Rival, rivalRules } from '../src/rivals.js';

const hand = { x: .3, y: 1.5, z: 8 };
// Step a shot through the world the way the arena does and report the first contact.
function fly(shot, forts, bodies, steps = 240) {
  let previous = { ...shot.start };
  for (let i = 1; i <= steps; i++) {
    const next = ballAt(shot, (shot.time + 1) * i / steps, {});
    const hit = firstContact(previous, next, forts, bodies);
    if (hit) return hit;
    previous = next;
  }
  return null;
}
const wall = () => new Fort({ x: 0, z: -1, columns: 4, rows: 3, blockW: .5, blockH: .36 });
const crouched = { x: 0, y: .25, z: -1.8, rx: .38, ry: .55 };
const standing = { x: 0, y: 1.2, z: -1.8, rx: .38, ry: .84 };

test('A shot with no wind lands exactly on its target at any charge', () => {
  for (const charge of [0, .3, .7, 1]) {
    const target = { x: 1.2, y: .9, z: -2 }, shot = makeShot(hand, target, charge, 0);
    const end = ballAt(shot, shot.time, {});
    for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(end[k] - target[k]) < 1e-9);
  }
  assert.ok(flightTime(1) > flightTime(0) * 2);
});
test('A fastball at a crouched rival hits the wall, and a full lob drops over it', () => {
  const target = { x: 0, y: .5, z: -1.8 };
  const fast = fly(makeShot(hand, target, 0, 0), [wall()], [crouched]);
  assert.equal(fast.kind, 'wall');
  const lob = fly(makeShot(hand, target, 1, 0), [wall()], [crouched]);
  assert.equal(lob.kind, 'body');
  assert.ok(apex(makeShot(hand, target, 1, 0)) > apex(makeShot(hand, target, 0, 0)) + 1);
});
test('A fastball tags a rival who stands up above the wall', () => {
  const hit = fly(makeShot(hand, { x: 0, y: 1.6, z: -1.8 }, 0, 0), [wall()], [standing]);
  assert.equal(hit.kind, 'body');
});
test('Wind bends lobs far more than fastballs and is stronger on higher courses', () => {
  const target = { x: 0, y: 1.4, z: -1.8 };
  const drift = charge => { const s = makeShot(hand, target, charge, .6); return ballAt(s, s.time, {}).x; };
  assert.ok(drift(0) > 0 && drift(1) > drift(0) * 4);
  assert.ok(drift(1) > standing.rx, 'a strong-wind lob misses unless the player aims off');
  const peak = g => Math.max(...Array.from({ length: 400 }, (_, i) => Math.abs(crosswind(i * .1, g))));
  assert.ok(peak(4) < peak(5) && peak(5) < peak(6));
  assert.equal(peak(0), 0); assert.equal(peak(1), 0);
  assert.ok(peak(2) > 0 && peak(2) < peak(3) && peak(3) < peak(4));
  assert.ok(windSpeed(peak(6)) <= 35);
});
test('A throw that misses everything lands on the snow', () => {
  const hit = fly(makeShot(hand, { x: 5, y: 1, z: -3 }, 0, 0), [wall()], [standing]);
  assert.equal(hit.kind, 'ground');
  assert.ok(GRAVITY > 0);
});
test('Blocks crack, then break, and the blocks above settle', () => {
  const fort = wall();
  assert.equal(fort.integrity(), 1);
  let r = fort.damage(-.8, .1, 1);
  assert.equal(r.cracked.length, 1); assert.equal(r.broken.length, 0); assert.equal(fort.height(0), 3 * .36);
  r = fort.damage(-.8, .1, 1);
  assert.equal(r.broken.length, 1); assert.ok(Math.abs(fort.height(0) - 2 * .36) < 1e-9);
  assert.equal(fort.stacks[0].every(b => b.hp === 2), true, 'the blocks that dropped are undamaged');
  r = fort.damage(-.8, 2, 2);
  assert.equal(r.broken.length, 1, 'an ice ball smashes a whole block');
  assert.equal(fort.damage(9, 1, 1).broken.length, 0, 'a hit beside the wall does nothing');
});
test('A broken column opens a lane for fastballs', () => {
  const fort = wall(), target = { x: .25, y: .4, z: -1.8 }, body = { ...crouched, x: .25 };
  assert.equal(fly(makeShot(hand, target, 0, 0), [fort], [body]).kind, 'wall');
  for (let i = 0; i < 6; i++) fort.damage(.25, .2, 1);
  assert.equal(fort.height(fort.column(.25)), 0);
  assert.equal(fly(makeShot(hand, target, 0, 0), [fort], [body]).kind, 'body');
});
test('Rebuilding heals cracks first, then restacks, and repair restores everything', () => {
  const fort = wall();
  assert.equal(fort.worn, false);
  fort.damage(-.8, .1, 1); for (let i = 0; i < 4; i++) fort.damage(.8, .1, 1);
  assert.equal(fort.worn, true);
  assert.ok(fort.restoreOne().healed !== undefined);
  assert.ok(fort.restoreOne().added !== undefined);
  assert.ok(fort.repair() > 0);
  assert.equal(fort.integrity(), 1); assert.equal(fort.restoreOne(), null);
  assert.equal(fort.worn, false);
});

function seeded(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
test('Every rival throw is announced by a full windup, one rival at a time', () => {
  for (let grade = 0; grade <= 6; grade++) {
    const squad = new Squad(grade, 3, seeded(grade * 91 + 7)), rules = rivalRules(grade);
    const windupAt = new Map(); let throws = 0, t = 0;
    for (let i = 0; i < 60 * 90; i++) {
      t += 1 / 60;
      for (const e of squad.update(1 / 60, { sideX: () => 1.5 })) {
        if (e.type === 'windup') windupAt.set(e.rival.index, t);
        if (e.type === 'throw') {
          throws++;
          assert.ok(t - windupAt.get(e.rival.index) >= rules.windup - .02, 'warning lasts the whole windup');
        }
      }
      assert.ok(squad.rivals.filter(r => r.winding).length <= 1);
    }
    assert.ok(throws >= (grade < 4 ? 5 : 12) && throws <= 50, 'grade ' + grade + ' threw ' + throws + ' times in 90 s');
  }
});
test('Higher courses give less warning and throw more often', () => {
  const [a, b, c] = [4, 5, 6].map(grade => rivalRules(grade));
  assert.ok(a.windup > b.windup && b.windup > c.windup);
  assert.ok(a.gap[0] > b.gap[0] && b.gap[0] > c.gap[0]);
  assert.ok(a.aimError > c.aimError);
  // Kindergarten to grade 6: every step up is a little quicker and a little more accurate.
  for (let grade = 1; grade <= 6; grade++) for (const round of [1, 2, 3]) {
    const easy = rivalRules(grade - 1, round), hard = rivalRules(grade, round);
    assert.ok(easy.windup > hard.windup && easy.flight > hard.flight && easy.gap[0] > hard.gap[0], 'grade ' + grade);
    assert.ok(easy.aimError > hard.aimError && easy.hp <= hard.hp && easy.rebuild > hard.rebuild && easy.duckAware <= hard.duckAware, 'grade ' + grade);
  }
  // The youngest rivals go down in one hit, never throw in volleys and linger in the open.
  assert.deepEqual([1, 2, 3].map(round => rivalRules(0, round).hp), [1, 1, 1]);
  assert.ok([0, 1].every(grade => [1, 2, 3].every(round => rivalRules(grade, round).volley === 0)));
  assert.ok(rivalRules(0).linger > rivalRules(3).linger && rivalRules(4).linger === 0);
});
test('Tagging a rival mid-windup is a counter that cancels the throw', () => {
  const squad = new Squad(5, 3, seeded(5)), r = squad.rivals[0];
  r.set('windup', 1);
  const res = r.hit(1);
  assert.equal(res.counter, true); assert.equal(res.out, false); assert.equal(r.hp, squad.rules.hp - 1);
  const events = []; for (let i = 0; i < 120; i++) r.update(1 / 60, events);
  assert.equal(events.filter(e => e.type === 'throw').length, 0);
});
test('Rivals drop out at zero hit points and the rest keep playing', () => {
  const squad = new Squad(4, 3, seeded(3));
  assert.equal(squad.rivals[0].hit(2).out, true);
  assert.equal(squad.rivals[0].hit(1).out, false, 'an out rival ignores more hits');
  assert.equal(squad.knockedOut, 1); assert.equal(squad.standing.length, 2);
  const events = []; for (let i = 0; i < 600; i++) events.push(...squad.update(1 / 60));
  assert.ok(events.length > 0 && events.every(e => e.rival.index !== 0));
});
test('A hidden rival patches its wall after a while', () => {
  const r = new Rival(0, rivalRules(6), () => .99), events = [];
  for (let i = 0; i < 60 * 8; i++) r.update(1 / 60, events);
  assert.ok(events.some(e => e.type === 'rebuild'));
});

test('Flattening a wall removes every block and it can be rebuilt', () => {
  const fort = new Fort({ columns: 4, rows: 3 });
  const fallen = fort.flatten();
  assert.equal(fallen.length, 12); assert.equal(fort.blocks().length, 0); assert.equal(fort.height(1), 0);
  assert.ok(fort.restoreOne()); assert.equal(fort.blocks().length, 1);
});
test('Each round the rivals come back sharper, and later rounds can throw in volleys', () => {
  for (const grade of [0, 1, 2, 3, 4, 5, 6]) {
    const [a, b, c] = [1, 2, 3].map(round => rivalRules(grade, round));
    assert.ok(a.windup > b.windup && b.windup > c.windup);
    assert.ok(a.gap[0] > b.gap[0] && b.gap[0] > c.gap[0]);
    assert.ok(a.aimError > b.aimError && b.aimError > c.aimError);
    assert.ok(c.hp >= a.hp); assert.equal(a.volley, 0); assert.ok(grade < 4 ? c.volley >= b.volley : c.volley > b.volley);
    assert.ok(c.windup >= .7, 'still time to react');
  }
  // Round one never has two rivals winding up together; the final round sometimes does.
  const overlap = round => {
    const squad = new Squad(6, 3, seeded(41), round); let most = 0;
    for (let i = 0; i < 60 * 240; i++) { squad.update(1 / 60); most = Math.max(most, squad.rivals.filter(r => ['step', 'windup'].includes(r.state)).length); }
    return most;
  };
  assert.equal(overlap(1), 1); assert.equal(overlap(3), 2);
});


test('The yeti picks one, two or three walls, never the same one twice, and prefers walls still standing', () => {
  let seed = 11; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sizes = new Set(), first = new Set();
  for (let i = 0; i < 300; i++) {
    const picks = yetiTargets([true, true, true], rng);
    assert.ok(picks.length >= 1 && picks.length <= 3);
    assert.equal(new Set(picks).size, picks.length);
    assert.ok(picks.every(p => p >= 0 && p <= 2));
    sizes.add(picks.length); if (picks.length === 1) first.add(picks[0]);
  }
  assert.deepEqual([...sizes].sort(), [1, 2, 3]);
  assert.deepEqual([...first].sort(), [0, 1, 2]);
  for (let i = 0; i < 50; i++) assert.deepEqual(yetiTargets([false, true, false], rng), [1]);
  for (let i = 0; i < 50; i++) assert.ok(!yetiTargets([true, false, true], rng).includes(1));
  for (let i = 0; i < 50; i++) assert.ok(yetiTargets([false, false, false], rng).length >= 1);
});
