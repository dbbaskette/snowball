// Pure rules for flight, wind, snow walls and contact. Units are meters, y is up,
// and +z points from the rival line toward the player.

export const GRAVITY = 22;
export const BALL_RADIUS = .11;
export const WIND_ACCEL = 2;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// A tap throws a flat fastball. Holding longer lofts the ball into a lob.
export const flightTime = charge => .4 + .65 * clamp(charge, 0, 1);

// Solve the launch velocity that reaches `target` after `time` seconds with no wind.
export function launch(start, target, time, out = {}) {
  out.x = (target.x - start.x) / time;
  out.y = (target.y - start.y) / time + .5 * GRAVITY * time;
  out.z = (target.z - start.z) / time;
  return out;
}

export function makeShot(start, target, charge, wind = 0, time = flightTime(charge)) {
  return { start: { x: start.x, y: start.y, z: start.z }, v: launch(start, target, time), time, wind, charge, elapsed: 0 };
}

// Wind pushes sideways for the whole flight, so slow lobs drift far more than fastballs.
export function ballAt(shot, t, out = {}) {
  out.x = shot.start.x + shot.v.x * t + .5 * shot.wind * WIND_ACCEL * t * t;
  out.y = shot.start.y + shot.v.y * t - .5 * GRAVITY * t * t;
  out.z = shot.start.z + shot.v.z * t;
  return out;
}

// Highest point above the ground along the flight, used for the "over the top" bonus.
export function apex(shot) {
  const t = clamp(shot.v.y / GRAVITY, 0, shot.time);
  return ballAt(shot, t, {}).y;
}

export function crosswind(time, grade) {
  // No wind at all for kindergarten and grade 1, then a little more with every grade.
  const strength = [0, 0, .1, .18, .26, .55, .82][grade] ?? .5;
  return strength * (Math.sin(time * .23 + .8) * .78 + Math.sin(time * .61 - 1) * .32 + Math.sin(time * 1.7) * .06);
}

// Shown to players as km/h: one unit of wind is about 30 km/h of crosswind.
export const windSpeed = wind => Math.round(Math.abs(wind) * 30);

// Find where a segment crosses the plane z = depth, in either direction.
export function crossing(previous, next, depth) {
  const a = previous.z - depth, b = next.z - depth;
  if (a === b || a * b > 0) return null;
  const t = a / (a - b);
  return { x: previous.x + (next.x - previous.x) * t, y: previous.y + (next.y - previous.y) * t, t };
}

let blockId = 0;
// A snow wall is a row of stacked blocks. A block that breaks lets the blocks above it settle.
export class Fort {
  constructor({ x = 0, z = 0, columns = 4, rows = 3, blockW = .56, blockH = .36, hp = 2, profile } = {}) {
    Object.assign(this, { x, z, columns, rows, blockW, blockH, maxHp: hp });
    this.version = 0;
    this.profile = profile || Array(columns).fill(rows);
    this.stacks = this.profile.map(length => Array.from({ length }, () => this.newBlock()));
  }
  newBlock() { return { id: blockId++, hp: this.maxHp }; }
  get width() { return this.columns * this.blockW; }
  get left() { return this.x - this.width / 2; }
  column(x) {
    const c = Math.floor((x - this.left) / this.blockW);
    return c >= 0 && c < this.columns ? c : -1;
  }
  height(c) { return c < 0 ? 0 : this.stacks[c].length * this.blockH; }
  // Does a ball centred at `point` (on the wall plane) touch the wall?
  touches(point, radius = BALL_RADIUS) {
    const c = this.column(point.x);
    return c >= 0 && point.y - radius * .5 < this.height(c);
  }
  damage(x, y, amount = 1) {
    const c = this.column(x);
    if (c < 0 || !this.stacks[c].length) return { broken: [], cracked: [] };
    const stack = this.stacks[c];
    const row = clamp(Math.floor(y / this.blockH), 0, stack.length - 1);
    const out = { broken: [], cracked: [], column: c, row };
    this.version++;
    let left = amount, r = row;
    while (left > 0 && r >= 0 && r < stack.length) {
      const block = stack[r];
      const spend = Math.min(left, block.hp);
      block.hp -= spend; left -= spend;
      if (block.hp <= 0) { out.broken.push({ id: block.id, column: c, row: r }); stack.splice(r, 1); }
      else out.cracked.push({ id: block.id, column: c, row: r });
      if (left > 0 && r >= stack.length) r = stack.length - 1;
    }
    return out;
  }
  // Knock the whole wall down at once. Returns the blocks that fell.
  flatten() {
    this.version++;
    const fallen = this.blocks();
    this.stacks = this.stacks.map(() => []);
    return fallen;
  }
  blocks() {
    const list = [];
    this.stacks.forEach((stack, column) => stack.forEach((block, row) => list.push({ ...block, column, row })));
    return list;
  }
  total() { return this.profile.reduce((a,b) => a+b, 0) * this.maxHp; }
  integrity() { return this.stacks.reduce((sum, s) => sum + s.reduce((a, b) => a + b.hp, 0), 0) / this.total(); }
  // Heal the most damaged block, or add one to the shortest column.
  restoreOne() {
    let best = null;
    this.stacks.forEach(stack => stack.forEach(block => { if (block.hp < this.maxHp && (!best || block.hp < best.hp)) best = block; }));
    if (best) { this.version++; best.hp = this.maxHp; return { healed: best.id }; }
    let c = -1;
    this.stacks.forEach((stack, i) => { if (stack.length < this.profile[i] && (c < 0 || stack.length < this.stacks[c].length)) c = i; });
    if (c < 0) return null;
    this.version++;
    const block = this.newBlock();
    this.stacks[c].push(block);
    return { added: block.id, column: c, row: this.stacks[c].length - 1 };
  }
  // Any block missing or cracked?
  get worn() { return this.stacks.some((stack, i) => stack.length < this.profile[i] || stack.some(block => block.hp < this.maxHp)); }
  repair() {
    let changed = 0;
    while (this.restoreOne()) changed++;
    return changed;
  }
}

// Which walls the yeti goes for: one, two or all three, chosen at random. `worth` says, wall by wall, whether
// there is anything there to smash; he only picks a wall that is not worth it when none are.
export function yetiTargets(worth, rng = Math.random) {
  const all = worth.map((_, i) => i), standing = all.filter(i => worth[i]), pool = standing.length ? standing : all;
  const count = Math.min(pool.length, 1 + Math.floor(rng() * 3));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, count).sort((a, b) => a - b);
}

// Bodies are upright ellipses on a plane: {x, y, z, rx, ry}. Walls are Forts.
// Returns the earliest contact along the segment, or null.
export function firstContact(previous, next, forts, bodies, radius = BALL_RADIUS) {
  let best = null;
  for (const fort of forts) {
    const p = crossing(previous, next, fort.z);
    if (p && fort.touches(p, radius) && (!best || p.t < best.t)) best = { kind: 'wall', fort, point: p, t: p.t };
  }
  for (const body of bodies) {
    const p = crossing(previous, next, body.z);
    if (!p || (best && best.t <= p.t)) continue;
    const d = ((p.x - body.x) / (body.rx + radius)) ** 2 + ((p.y - body.y) / (body.ry + radius)) ** 2;
    if (d <= 1) best = { kind: 'body', body, point: p, t: p.t };
  }
  if (!best && next.y <= radius * .4 && previous.y > radius * .4) {
    const t = (previous.y - radius * .4) / (previous.y - next.y);
    best = { kind: 'ground', point: { x: previous.x + (next.x - previous.x) * t, y: 0, z: previous.z + (next.z - previous.z) * t, t }, t };
  }
  return best;
}
