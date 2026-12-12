import { makeQuestion, checkAnswer, tapChoices } from './questions.js';

// Kindergarten is grade 0. In a `tap` arena whole-number answers are picked from four buttons instead of
// typed, and in a `reads` arena every problem is read aloud. `assist` (0 to 1) pulls a throw toward a rival
// the player is aiming close to.
export const trails = [
  { grade: 0, name: 'Cocoa Cabin', rivals: 3, lives: 5, wind: 'No wind', topics: 'Counting, comparing & adding within 10', tap: true, reads: true, assist: .9 },
  { grade: 1, name: 'Sunrise Hill', rivals: 3, lives: 5, wind: 'No wind', topics: 'Adding & subtracting within 20, tens & ones', tap: true, reads: true, assist: .7 },
  { grade: 2, name: 'Frosty Pond', rivals: 3, lives: 5, wind: 'Gentle breeze', topics: 'Adding & subtracting within 100, coins & place value', assist: .45 },
  { grade: 3, name: 'Silver Slopes', rivals: 3, lives: 5, wind: 'Light breeze', topics: 'Multiplication, division, fractions & area', assist: .25 },
  { grade: 4, name: 'Timberline Pass', rivals: 3, lives: 5, wind: 'Light wind', topics: 'Multi-digit operations, fractions & measurement' },
  { grade: 5, name: 'Glacier Lake', rivals: 3, lives: 5, wind: 'Shifting wind', topics: 'Decimals, fraction operations & volume' },
  { grade: 6, name: 'Summit Ridge', rivals: 3, lives: 5, wind: 'Strong wind', topics: 'Ratios, expressions, equations & statistics' }
];

export const MAX_AMMO = 9;
// Harder problems pack more snow. A third-tier problem solved first try also packs an ice ball.
export const snowballsFor = tier => [3, 4, 5][tier - 1];

export const points = { tag: 100, counter: 150, moving: 50, overTop: 75, out: 150, block: 10, dodge: 25, mathTier: 40, life: 150, clear: 300, yeti: 250, round: 200 };
// A match is three rounds. Clear the rivals and they come back faster; each round won gives two hits back.
export const ROUNDS = 3, ROUND_HEAL = 2;
// Every match has one yeti to call. A tougher problem comes up as the third or fourth question; solve it first
// try and the yeti charges the rival walls. Miss it and another challenge follows a couple of problems later.
export const CHALLENGE = { first: [2, 3], retry: 2 };
export const comboMultiplier = combo => combo >= 5 ? 2 : combo >= 3 ? 1.5 : 1;

export class Match {
  constructor(trail, rng = Math.random, { challenges = true, rounds = ROUNDS } = {}) {
    this.trail = trail;
    this.rounds = rounds;
    this.round = 1;
    this.down = 0;          // rivals knocked out this round
    this.rng = rng;
    this.challenges = challenges;
    this.phase = 'math';
    this.score = 0;
    this.ammo = 0;
    this.ice = 0;
    this.lives = trail.lives;
    this.taken = 0;
    this.knockouts = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.shots = 0;
    this.hits = 0;
    this.counters = 0;
    this.dodges = 0;
    this.blocks = 0;
    this.tier = 1;
    this.mathStreak = 0;
    this.solved = 0;
    this.firstTry = 0;
    this.asked = 0;
    this.skipped = 0;
    this.refunds = new Set();
    this.burst = 0;
    this.mode = trail.mode || 'classic';
    this.clock = trail.limit || 0;
    this.roundDamage = 0;
    this.challengeAt = CHALLENGE.first[0] + Math.floor(rng() * (CHALLENGE.first[1] - CHALLENGE.first[0] + 1));
    this.yetis = 0;
    this.recent = [];
    this.question = this.nextQuestion();
  }
  nextQuestion(force = false) {
    const challenge = force || (this.challenges && this.yetis < 1 && this.asked >= this.challengeAt);
    if (challenge) this.challengeAt = this.asked + 1 + CHALLENGE.retry;
    // A challenge is one step harder: the next tier up, or an early look at the next grade.
    let grade = this.trail.grade, tier = this.tier;
    if (challenge) { if (tier < 3) tier++; else if (grade < 6) { grade++; tier = 2; } }
    const q = makeQuestion(grade, tier, { rng: this.rng, avoid: this.recent });
    q.challenge = challenge;
    if (this.trail.tap) q.taps = tapChoices(q, this.rng);
    this.recent = [q.id, ...this.recent].slice(0, 4);
    this.attempts = 0;
    this.asked++;
    return q;
  }
  // Open the sideline at any time to pack more snow (the court pauses while you solve).
  openSideline() {
    if (this.phase === 'done') return false;
    this.phase = 'math';
    return true;
  }
  // Returns {correct, reveal, reward}. Two misses reveal a worked solution instead.
  submit(text) {
    if (this.phase !== 'math' || this.attempts >= 2) return { correct: false };
    const q = this.question;
    if (!checkAnswer(q, text)) {
      this.attempts++;
      // Missing a challenge costs nothing: it is a bonus, not a test.
      if (!q.challenge) this.mathStreak = 0;
      return { correct: false, reveal: this.attempts >= 2 };
    }
    const first = this.attempts === 0;
    const snowballs = Math.min(MAX_AMMO - this.ammo, snowballsFor(q.tier) - (q.challenge ? 0 : this.attempts));
    const ice = this.ice < 3 && first && (q.tier === 3 || (this.mathStreak + 1) % 3 === 0) ? 1 : 0;
    const bonus = first && snowballs ? points.mathTier * q.tier : 0;
    const yeti = q.challenge && first;
    if (!q.challenge || first) this.solved++;
    if (first) { this.firstTry++; this.mathStreak++; } else if (!q.challenge) this.mathStreak = 0;
    if (yeti) this.yetis++;
    const rapid = first && this.mathStreak % 5 === 0 && snowballs > 0;
    if (rapid) this.burst = 5;
    this.ammo = Math.min(MAX_AMMO, this.ammo + snowballs);
    this.ice = Math.min(3, this.ice + ice);
    this.score += bonus;
    const before = this.tier;
    // Two first-try answers in a row move up a tier; needing a second try steps down.
    if (first && this.mathStreak % 2 === 0) this.tier = Math.min(3, this.tier + 1);
    if (!first && !q.challenge) this.tier = Math.max(1, this.tier - 1);
    this.phase = 'field';
    this.question = this.nextQuestion();
    return { correct: true, reward: { snowballs, rapid, ice, bonus, first, yeti, tierChange: this.tier - before } };
  }
  // After a revealed solution, move on to a fresh, slightly easier problem.
  skip() {
    if (this.phase !== 'math' || this.attempts < 2) return;
    if (!this.question.challenge) this.skipped++;
    if (!this.question.challenge) this.tier = Math.max(1, this.tier - 1);
    this.question = this.nextQuestion();
  }
  // The yeti's rampage sends the rivals' snow your way.
  yetiSnow(count = 1) {
    this.ammo = Math.min(MAX_AMMO, this.ammo + count);
  }
  yetiBonus() { this.score += points.yeti; return points.yeti; }
  throwBall(ice = false) {
    if (this.phase !== 'field' || this.ammo < 1) return false;
    this.ammo--;
    this.shots++;
    if (this.burst) this.burst--;
    if (ice && this.ice > 0) { this.ice--; return 'ice'; }
    return 'snow';
  }
  // result: {kind:'tag'|'wall'|'miss', counter, moving, overTop, out, blocksBroken}
  tick(dt) {
    if (this.phase !== 'field' || !this.trail.limit) return;
    this.clock = Math.max(0, this.clock - dt);
    if (!this.clock) this.lose();
  }
  lose() {
    if (this.phase === 'field') { this.phase = 'done'; this.result = 'lost'; }
  }
  land(result) {
    if (this.phase !== 'field') return null;
    let gained = 0;
    const labels = [];
    if (result.kind === 'tag') {
      this.hits++;
      this.combo++;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      let base = points.tag;
      if (result.perfect) { base += 60; labels.push('Perfect'); }
      if (this.mode === 'escape') this.clock += 3;
      if (result.counter && this.ammo < MAX_AMMO && !this.refunds.has(result.rival)) {
        this.refunds.add(result.rival);
        this.ammo++;
        labels.push('+1 snow');
      }
      if (result.counter) { base += points.counter; this.counters++; labels.push('Counter'); }
      if (result.moving) { base += points.moving; labels.push('Moving target'); }
      if (result.overTop) { base += points.overTop; labels.push('Over the top'); }
      if (result.out) { base += points.out; this.knockouts++; this.down++; labels.push('Out'); }
      gained = Math.round(base * comboMultiplier(this.combo));
    } else {
      this.combo = 0;
    }
    if (result.blocksBroken) { this.blocks += result.blocksBroken; gained += points.block * result.blocksBroken; }
    this.score += gained;
    let round = 0, blizzard = false;
    if (this.down >= this.trail.rivals) {
      if (this.round >= this.rounds) this.win();
      else {
        blizzard = this.roundDamage === 0;
        this.roundDamage = 0;
        this.refunds.clear();
        this.round++; this.down = 0; round = this.round;
        this.score += points.round;
        if (this.mode !== 'survival') this.lives = Math.min(this.trail.lives, this.lives + ROUND_HEAL);
      }
    }
    // `round` is the round that now begins, when this throw cleared the one before.
    return { gained, blizzard, labels, multiplier: result.kind === 'tag' ? comboMultiplier(this.combo) : 1, round };
  }
  dodge() {
    if (this.phase !== 'field') return 0;
    this.dodges++;
    this.score += points.dodge;
    return points.dodge;
  }
  tagged() {
    if (this.phase !== 'field') return;
    this.roundDamage++;
    this.taken++;
    this.lives--;
    this.combo = 0;
    if (this.lives <= 0) { this.lives = 0; this.phase = 'done'; this.result = 'lost'; }
  }
  win() {
    if (this.phase === 'done') return;
    this.phase = 'done';
    this.result = 'won';
    this.lifeBonus = this.lives * points.life;
    this.score += points.clear + this.lifeBonus;
  }
  get accuracy() { return this.shots ? this.hits / this.shots : 0; }
  get mathRate() { return this.solved ? this.firstTry / (this.solved + this.skipped) : 0; }
}

export function resultMedal(match) {
  if (match.result !== 'won') return null;
  const math = match.mathRate;
  if (match.accuracy >= .6 && (match.counters > 0 || match.mode === 'practice') && math >= .75) return 'Gold';
  if (match.accuracy >= .4 && math >= .5) return 'Silver';
  return 'Bronze';
}
