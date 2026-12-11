// Rival behaviour, free of rendering so it can be tested. Each rival hides behind a
// snow wall, peeks, steps out, winds up and throws. A squad director makes sure throws
// come one at a time and get more frequent as rivals are knocked out.

const between = (rng, [a, b]) => a + (b - a) * rng();

export function rivalRules(grade) {
  const g = Math.max(0, Math.min(2, grade - 4));
  return {
    hp: [2, 3, 3][g],
    windup: [1.25, 1.05, .9][g],          // seconds of visible warning before release
    flight: [.8, .72, .64][g],             // seconds for a rival snowball to reach you
    gap: [[3.2, 4.8], [2.6, 3.9], [2.1, 3.2]][g], // seconds between throws, before knockouts speed it up
    strafe: [.2, .32, .45][g],             // chance a rival steps out from the wall to throw
    peek: [.4, .45, .5][g],
    rebuild: [4.6, 3.6, 2.8][g],           // seconds hidden before patching a block
    aimError: [.34, .24, .15][g],          // meters of random aim error
    duckAware: [.25, .45, .65][g],         // chance to aim low at your wall when you are ducking
    grace: [4.5, 4, 3.5][g]
  };
}

export class Rival {
  constructor(index, rules, rng = Math.random) {
    Object.assign(this, { index, rules, rng });
    this.hp = rules.hp;
    this.state = 'hide';
    this.timer = .6 + rng() * 1.4;
    this.offset = 0;          // meters left/right of the wall centre
    this.side = 0;            // where the rival is heading when stepping out
    this.cover = 1;           // 1 crouched, 0 standing
    this.frame = 0;           // 0 ready, 1 windup, 2 stride, 3 follow-through
    this.hidden = 0;          // time spent hidden, for rebuilding
    this.hurt = 0;
    this.thrown = 0;
  }
  get out() { return this.state === 'out'; }
  get winding() { return this.state === 'windup'; }
  get moving() { return this.state === 'step' || this.state === 'return'; }
  // Exposed rivals are standing or out from behind their wall.
  get exposed() { return !this.out && (this.cover < .35 || Math.abs(this.offset) > .2); }
  set(state, timer) { this.state = state; this.timer = timer; }
  startThrow(sideX) {
    if (this.out || !['hide', 'peek'].includes(this.state)) return false;
    if (sideX && this.rng() < this.rules.strafe) { this.side = sideX; this.set('step', .42); }
    else this.set('windup', this.rules.windup);
    return true;
  }
  // Returns the damage taken and whether the hit interrupted a windup.
  hit(amount = 1) {
    if (this.out) return { counter: false, out: false };
    const counter = this.state === 'windup';
    this.hp = Math.max(0, this.hp - amount);
    if (!this.hp) { this.set('out', 0); return { counter, out: true }; }
    this.hurt = .55;
    this.set('flinch', .5);
    return { counter, out: false };
  }
  update(dt, events) {
    if (this.out) { this.cover = Math.min(1, this.cover + dt * 2); return; }
    this.hurt = Math.max(0, this.hurt - dt);
    this.timer -= dt;
    const r = this.rules;
    let targetCover = 1, targetOffset = 0;
    this.frame = 0;
    switch (this.state) {
      case 'hide':
        this.hidden += dt;
        if (this.timer <= 0) {
          if (this.rng() < r.peek) this.set('peek', .65 + this.rng() * .7);
          else this.set('hide', .8 + this.rng() * 1.6);
        }
        break;
      case 'peek':
        targetCover = 0; this.hidden = 0;
        if (this.timer <= 0) this.set('hide', 1 + this.rng() * 1.6);
        break;
      case 'step':
        targetCover = 0; targetOffset = this.side; this.frame = 2; this.hidden = 0;
        if (this.timer <= 0) { this.set('windup', r.windup); events.push({ type: 'windup', rival: this }); }
        break;
      case 'windup':
        targetCover = 0; targetOffset = this.side; this.frame = 1; this.hidden = 0;
        if (this.timer <= 0) { this.set('release', .45); this.thrown++; events.push({ type: 'throw', rival: this }); }
        break;
      case 'release':
        targetCover = 0; targetOffset = this.side; this.frame = 3;
        if (this.timer <= 0) this.side ? this.set('return', .42) : this.set('hide', 1.1 + this.rng() * 1.4);
        break;
      case 'return':
        targetCover = 0; targetOffset = 0; this.frame = 2;
        if (this.timer <= 0) { this.side = 0; this.set('hide', 1 + this.rng() * 1.4); }
        break;
      case 'flinch':
        targetCover = .6; targetOffset = this.offset;
        if (this.timer <= 0) { this.side = 0; this.set(Math.abs(this.offset) > .2 ? 'return' : 'hide', Math.abs(this.offset) > .2 ? .42 : 1.4 + this.rng()); }
        break;
    }
    const ease = 1 - Math.exp(-dt * (this.state === 'flinch' ? 14 : 10));
    this.cover += (targetCover - this.cover) * ease;
    const moveRate = this.moving ? 1 - Math.exp(-dt * 7) : ease;
    this.offset += (targetOffset - this.offset) * moveRate;
    if (this.state === 'hide' && this.hidden >= r.rebuild) { this.hidden = 0; events.push({ type: 'rebuild', rival: this }); }
  }
}

export class Squad {
  constructor(grade, count, rng = Math.random) {
    this.rules = rivalRules(grade);
    this.rng = rng;
    this.rivals = Array.from({ length: count }, (_, i) => new Rival(i, this.rules, rng));
    this.cooldown = this.rules.grace;
    this.last = -1;
  }
  get standing() { return this.rivals.filter(r => !r.out); }
  get knockedOut() { return this.rivals.filter(r => r.out).length; }
  hold(seconds) { this.cooldown = Math.max(this.cooldown, seconds); }
  // sideX(rival) gives the signed distance a rival steps to clear its wall (0 to stay behind it).
  update(dt, { canThrow = true, sideX = () => 1.5 } = {}) {
    const events = [];
    for (const r of this.rivals) r.update(dt, events);
    const busy = this.rivals.some(r => ['step', 'windup', 'release'].includes(r.state));
    if (canThrow && !busy) this.cooldown -= dt;
    if (canThrow && !busy && this.cooldown <= 0) {
      const ready = this.rivals.filter(r => ['hide', 'peek'].includes(r.state));
      if (ready.length) {
        // Prefer a rival that did not throw last time.
        const pool = ready.length > 1 ? ready.filter(r => r.index !== this.last) : ready;
        const rival = pool[Math.floor(this.rng() * pool.length)];
        rival.startThrow(sideX(rival));
        this.last = rival.index;
        if (rival.state === 'windup') events.push({ type: 'windup', rival });
        const speedUp = Math.pow(.84, this.knockedOut);
        this.cooldown = between(this.rng, this.rules.gap) * speedUp;
      }
    }
    return events;
  }
}
