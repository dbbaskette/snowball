import * as T from '../vendor/three.module.min.js';
import { World, lookFor, screenSplat } from './world.js';
import { Fort, makeShot, ballAt, firstContact, crosswind, apex, yetiTargets, BALL_RADIUS } from './course.js';
import { Squad } from './rivals.js';
import { ThrowingArm } from './glove.js';
import { Yeti } from './yeti.js';

export const names = ['Riley', 'Alex', 'Kai'];
const LANE = 1.25;
const EYE = { stand: 1.8, duck: .95 };
const COVER_GAP = 2.2;            // your snow wall stands this far in front of you
const depths = { 0: [-.4, -.8, -.5], 1: [-.5, -1.0, -.4], 2: [-.8, -1.2, -.6], 3: [-.7, -1.5, -1.0], 4: [-.9, -1.8, -1.1], 5: [-.5, -2.4, -1.4], 6: [-2.0, -.6, -2.8] };
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const lerpN = (a, b, t) => a + (b - a) * t;


// Scratch objects for aiming, reused every frame.
const AIM = { ray: new T.Raycaster(), point: new T.Vector2(), wall: new T.Plane(new T.Vector3(0, 0, 1), 0), ground: new T.Plane(new T.Vector3(0, 1, 0), 0) };

export class Arena {
  constructor(container, overlay, trail, events, art) {
    Object.assign(this, { container, overlay, trail, events, art });
    const location = trail.location ?? trail.grade;
    this.look = lookFor(location);
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(40, 1, .08, 140);
    this.canvas = document.createElement('canvas');
    container.style.setProperty('--panorama', 'url("' + art.panorama.src + '")');
    container.dataset.grade = location;
    container.append(this.canvas);
    this.mobile = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.pixelRatio = Math.min(devicePixelRatio, this.mobile ? 1.5 : 1.75);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setClearColor(0, 0);
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.look.exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.canvas.setAttribute('aria-label', 'Snowball court. Aim with the pointer, hold to lob, release to throw.');

    this.world = new World(this.scene, art, {...trail,grade:location}, { mobile: this.mobile });
    this.world.reflect(this.renderer);
    this.speed = trail.speed ?? trail.grade;
    this.boss = trail.mode === 'boss';
    this.practice = trail.mode === 'practice';
    this.squad = this.makeSquad(1); this.nextRound = null; this.mending = []; this.mendClock = 0;
    this.assist = trail.assist || 0;
    // Kindergarten and grade 1 walls crumble a block at a time: every hit knocks one out.
    this.forts = depths[location].map((z, i) => new Fort({ z, columns: [4,5,4][i], rows: 3,
      blockW: [ .46,.4,.46 ][i], blockH: [.32,.37,.34][i], hp: this.speed < 2 ? 1 : 2,
      profile: [[2,3,3,2],[3,2,3,2,3],[2,2,3,3]][i] }));
    this.cover = [-1, 0, 1].map(lane => new Fort({ x: lane * LANE, columns: 2, rows: 3, blockW: .62, blockH: .35, hp: 2 }));
    if (this.boss || this.practice) this.forts.forEach(f => f.flatten());
    this.fortViews = this.forts.map(f => this.world.addWall(f));
    this.coverViews = this.cover.map(f => this.world.addWall(f, { near: true }));
    this.names = this.boss ? ['Yeti'] : names;
    this.actors = this.names.map((_, i) => this.world.athlete(i));
    if (this.boss) {
      this.prepareYeti();
      this.actors[0].mesh.visible = false;
      this.actors[0].contact.visible = false;
      this.yeti.start({ from:-2.25, to:2.25, dir:1, depth:()=>-1.5, walls:[] });
    }
    if (this.practice) this.actors.forEach(a => this.world.addTarget(a.mesh));

    // Overlay: name tags, reticle, popups, glove
    this.tags = this.names.map((name, i) => {
      const tag = document.createElement('div'); tag.className = 'tag';
      tag.innerHTML = '<span class="tag-name"><b>' + (i + 1) + '</b>' + name + '</span><span class="pips"></span><small></small>';
      overlay.append(tag); return tag;
    });
    this.reticle = document.createElement('div'); this.reticle.className = 'reticle'; this.reticle.hidden = true;
    this.reticle.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle class="ring" cx="32" cy="32" r="22"/><circle class="charge" cx="32" cy="32" r="22" pathLength="100"/><path d="M32 4v14M32 46v14M4 32h14M46 32h14"/><circle class="dot" cx="32" cy="32" r="2.2"/></svg><span class="reticle-label"></span>';
    overlay.append(this.reticle);
    this.arm = new ThrowingArm(this.camera, this.world, trail.color || '#ff762a');
    this.splat = document.createElement('div'); this.splat.className = 'screen-splat'; container.append(this.splat);
    this.splats = [1, 2, 3].map(seed => screenSplat(seed, art.powder));
    this.flashEl = document.createElement('div'); this.flashEl.className = 'screen-flash'; container.append(this.flashEl);

    // Balls
    this.shots = []; this.incoming = []; this.gifts = [];
    this.ballPool = [];
    this.time = 0; this.timeScale = 1; this.slow = 0; this.shake = 0; this.kick = 0; this.freeze = 0; this.punch = 0; this.pull = 0;
    this.lane = 0; this.duckHeld = false; this.duck = 0; this.wind = 0; this.iceArmed = false;
    this.aim = null; this.pointer = { x: 0, y: 0, active: false }; this.cooldown = 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.frameTimes = [];

    this.intro = this.reduced ? 0 : 1.1;
    this.blizzard = 0;
    this.marker = document.createElement('div');
    this.marker.className = 'landing'; this.marker.hidden = true; overlay.append(this.marker);
    this.bindInput();
    this.resizeObserver = new ResizeObserver(() => this.resize()); this.resizeObserver.observe(container);
    this.resize();
    this.prev = performance.now();
    const frame = now => {
      const elapsed = (now - this.prev) / 1000; this.prev = now;
      const real = Math.min(.05, elapsed);
      if (!this.paused && !this.packing) {
        this.update(this.replay ? Math.min(.18,elapsed) : real);
        this.render();
        this.adapt(elapsed);
      }
      this.frame = requestAnimationFrame(frame);
    };
    this.frame = requestAnimationFrame(frame);
  }

  makeSquad(round) {
    const squad = new Squad(this.speed, this.trail.rivals, undefined, round);
    if (this.trail.mode === 'survival') {
      squad.rules.gap = squad.rules.gap.map(t => t * (1 - .075 * (round - 1)));
    }
    if (this.boss || this.practice) squad.rules.hp = this.boss ? 8 : 3;
    squad.rivals.forEach((r,i) => {
      r.hp = squad.rules.hp;
      if (this.practice || this.boss || i === 0 || i === 2) {
        r.cover = 0;
        r.set('peek', i ? 1.8 : 3.2);
      }
    });
    return squad;
  }
  setPacking(on) {
    this.packing = on;
    this.onCancel();
    this.prev = performance.now();
    this.drawOverlay();
  }
  // ------------------------------------------------------------ layout
  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight; if (!w || !h) return;
    this.width = w; this.height = h;
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = this.baseFov = aspect < .8 ? 54 : aspect < 1.25 ? 46 : 40;
    this.camera.updateProjectionMatrix();
    const tan = Math.tan(this.camera.fov * Math.PI / 360);
    // An upright phone is far taller than the court is wide: fitting all three walls would leave the rivals
    // tiny. So you stand closer there, and the view turns to follow your aim (see updateCamera).
    const fit = Math.max(8.4, 3.9 / (tan * aspect)), close = aspect < .7 ? 1.5 : 1;
    this.distance = Math.max(8.4, fit / (close > 1 ? 1.24 : 1));
    this.reach = close > 1 ? 1.6 : 0;
    this.spread = 3.15;
    this.forts.forEach((f, i) => { f.x = (i - 1) * this.spread; });
    this.cover.forEach(f => { f.z = this.distance - COVER_GAP; });
    this.fortViews.forEach(v => this.world.placeWall(v, 0));
    this.coverViews.forEach(v => this.world.placeWall(v, 0));
    this.renderer.setSize(w, h, false);
    this.world.resize(h, this.pixelRatio);
    this.camera.position.set(this.lane * LANE, EYE.stand, this.distance);
    this.updateCamera(1);
    this.updateActors(0);
    this.render();
  }
  // Drop resolution on slow devices so the match stays smooth, but only where that actually helps. A screen
  // capped at 30 frames a second (a phone saving battery, an embedded view) looks slow and is not: there a
  // lower resolution buys nothing, so the drop is tried once, measured, and taken back.
  adapt(dt) {
    if (document.hidden || dt > .75) { this.frameTimes.length = 0; return; }   // a hitch or a hidden tab says nothing
    this.frameTimes.push(Math.min(.12, dt));
    if (this.frameTimes.length < 48) return;
    const avg = this.frameTimes.reduce((a, b) => a + b) / this.frameTimes.length;
    this.frameTimes.length = 0;
    const set = ratio => {
      this.pixelRatio = ratio;
      this.renderer.setPixelRatio(ratio); this.renderer.setSize(this.width, this.height, false);
      this.world.resize(this.height, ratio);
    };
    const trial = this.trial;
    if (trial) {
      this.trial = null;
      if (avg > trial.avg * .88) { set(trial.from); this.floor = trial.from; return; }   // no faster: put it back and stop trying
    }
    if (avg > 1 / 40 && this.pixelRatio > Math.max(.8, this.floor || 0)) {
      this.trial = { from: this.pixelRatio, avg };
      set(Math.max(.8, this.pixelRatio - .25));
    }
  }
  // Build the yeti and compile its shaders ahead of time, so the charge starts without a stutter.
  prepareYeti() {
    if (this.yeti) return;
    this.yeti = new Yeti(x => this.world.own(x), this.world.env, { density: this.mobile ? .6 : 1 });
    this.scene.add(this.yeti.root); this.yetiShadow = this.world.groundShadow(this.scene, 2.6, 1.3); this.yetiShadow.visible = false;
    this.yeti.root.visible = true; this.yeti.root.position.set(0, -50, 0);
    try { this.renderer.compile(this.scene, this.camera); } catch {}
    this.yeti.root.visible = false;
  }

  // ------------------------------------------------------------ input
  bindInput() {
    const c = this.canvas;
    this.onMove = e => {
      if (this.aim && this.aim.id !== e.pointerId) return;
      const r = c.getBoundingClientRect();
      this.pointer.x = e.clientX - r.left; this.pointer.y = e.clientY - r.top; this.pointer.type = e.pointerType;
      if (e.pointerType === 'mouse') this.pointer.active = true;
      if (this.aim && this.aim.id === e.pointerId) {
        if (Math.hypot(this.pointer.x - this.aim.x0, this.pointer.y - this.aim.y0) > 14) this.aim.moved = true;
      }
    };
    this.onDown = e => {
      if (this.aim || e.button !== 0) return;
      this.onMove(e);
      if (!this.canThrow()) { if (this.events.canAct() && this.events.ammo() < 1) this.events.empty(); return; }
      this.pointer.active = true;
      c.setPointerCapture?.(e.pointerId);
      this.aim = { id: e.pointerId, start: performance.now(), x0: this.pointer.x, y0: this.pointer.y, touch: e.pointerType !== 'mouse', moved: false };
    };
    this.onUp = e => {
      if (!this.aim || this.aim.id !== e.pointerId) return;
      this.onMove(e);
      this.release();
    };
    this.onCancel = e => {
      if (e && this.aim?.id !== e.pointerId) return;
      this.aim = null; this.world.showPreview(null); this.marker.hidden = true;
      if (this.pointer.type !== 'mouse') this.pointer.active = false;
    };
    this.onLeave = e => { if (e.pointerType === 'mouse' && !this.aim) this.pointer.active = false; };
    c.addEventListener('pointermove', this.onMove);
    c.addEventListener('pointerdown', this.onDown);
    c.addEventListener('pointerup', this.onUp);
    c.addEventListener('pointercancel', this.onCancel);
    c.addEventListener('pointerleave', this.onLeave);
  }
  // Keyboard players: snap the reticle onto a rival, then hold and release a key to throw.
  snapTo(i) {
    const a = this.actors[i]; if (!a || this.squad.rivals[i].out) return;
    // Aim at the chest, or just over the wall when the rival is tucked in behind it.
    const f = this.forts[i], wall = Math.abs(a.mesh.position.x - f.x) < f.width / 2 + .1 ? f.height(Math.max(0, f.column(a.mesh.position.x))) : 0;
    const p = this.screen(vec(a.mesh.position.x, Math.max(wall + .14, a.puppet.top - .3), a.mesh.position.z));
    this.pointer.x = p.x; this.pointer.y = p.y; this.pointer.active = true; this.pointer.type = 'mouse';
  }
  nudge(dx, dy) {
    if (!this.pointer.active) { this.pointer.x = this.width / 2; this.pointer.y = this.height * .42; }
    this.pointer.active = true; this.pointer.type = 'mouse';
    this.pointer.x = T.MathUtils.clamp(this.pointer.x + dx, 0, this.width); this.pointer.y = T.MathUtils.clamp(this.pointer.y + dy, 0, this.height);
  }
  keyAim(down) {
    if (down) {
      if (this.aim || !this.canThrow()) { if (!this.aim && this.events.canAct() && this.events.ammo() < 1) this.events.empty(); return; }
      if (!this.pointer.active) this.nudge(0, 0);
      this.aim = { id: 'key', start: performance.now(), x0: this.pointer.x, y0: this.pointer.y, touch: false, moved: false };
    } else if (this.aim?.id === 'key') this.release();
  }
  canThrow() { return !this.nextRound && !this.packing && this.events.canAct() && this.duck < .35 && this.cooldown <= 0 && this.events.ammo() > 0; }
  // A touch reticle floats above the finger so the target stays visible.
  aimPoint() {
    const p = { x: this.pointer.x, y: this.pointer.y };
    if (this.aim?.touch) {
      const lift = this.aim.moved ? 1 : T.MathUtils.smoothstep(this.held(), .1, .25);
      p.y = Math.max(20, p.y - lift * Math.min(68, this.height * .13));
    }
    return p;
  }
  held() { return this.aim ? (performance.now() - this.aim.start) / 1000 : 0; }
  charge() {
    if (!this.aim) return 0;
    const t = this.held();
    return T.MathUtils.clamp((t - .13) / .62, 0, 1);
  }
  release() {
    const aim = this.aim;
    if (!aim) return;
    const tap = aim.touch && !aim.moved && this.held() < .18;
    const point = tap ? { x: aim.x0, y: aim.y0 } : this.aimPoint();
    const charge = tap ? 0 : this.charge();
    const perfect = this.held() >= .62 && this.held() <= .87;
    this.onCancel();
    if (!this.canThrow()) return;
    const rapid = this.events.rapid();
    const kind = this.events.takeBall(this.iceArmed);
    if (!kind) return;
    if (kind === 'ice') this.iceArmed = false;
    const shot = makeShot(this.handPosition(), this.targetFor(point), charge, this.wind);
    shot.rapid = rapid;
    shot.perfect = perfect;
    shot.ice = kind === 'ice'; shot.prev = { ...shot.start }; shot.mesh = this.ball(shot.ice ? .14 : .12, shot.ice);
    shot.apex = apex(shot);
    this.shots.push(shot);
    this.cooldown = shot.rapid ? .11 : .32; this.kick = 1;
    this.arm.t = 0; this.arm.root.visible = false;
    this.events.thrown(charge);
  }
  handPosition() {
    if (this.arm.root.visible) return this.arm.snowPosition(this.camera);
    // Keep a stable origin if a quick tap comes while scooping.
    const h = Math.tan(this.camera.fov*Math.PI/360)*.63;
    return this.camera.localToWorld(vec(Math.min(.27,h*this.camera.aspect*.58), -.64*h, -.63));
  }
  // Project the reticle onto the depth of the rival it is closest to on screen.
  targetFor(point) {
    let depth = this.forts[1].z - .8, best = Infinity, near = null, open = false;
    this.actors.forEach((a, i) => {
      if (this.squad.rivals[i].out) return;
      const s = this.screen(vec(a.mesh.position.x, a.puppet.top * .72, a.mesh.position.z));
      const d = Math.hypot(s.x - point.x, s.y - point.y);
      if (d < best) { best = d; depth = a.mesh.position.z; near = a; open = this.squad.rivals[i].cover < .6; }
    });
    // Younger arenas help the aim: a throw that is close to a rival in the open bends toward them.
    const reach = Math.min(this.width, this.height) * .17;
    if (this.assist && open && best < reach) {
      const pull = this.assist * (1 - (best / reach) ** 2), p = near.mesh.position, s = this.screen(vec(p.x, near.puppet.top * .62, p.z));
      point = { x: point.x + (s.x - point.x) * pull, y: point.y + (s.y - point.y) * pull };
    }
    const ray = AIM.ray, out = vec();
    ray.setFromCamera(AIM.point.set(point.x / this.width * 2 - 1, 1 - point.y / this.height * 2), this.camera);
    AIM.wall.constant = -depth;
    if (!ray.ray.intersectPlane(AIM.wall, out) || out.y < 0) {
      if (!ray.ray.intersectPlane(AIM.ground, out)) ray.ray.at(30, out);
    }
    return out;
  }
  previewPath() {
    this.marker.hidden = true;
    if (!this.aim || this.charge() < .04 || !this.canThrow()) { this.world.showPreview(null); return; }
    const shot = makeShot(this.handPosition(), this.targetFor(this.aimPoint()), this.charge(), this.wind);
    const pts = [], n = 26, o = {};
    for (let i = 1; i <= n; i++) { ballAt(shot, shot.time * i / n, o); pts.push({ ...o }); }
    this.world.showPreview(pts);
    const end = this.screen(vec(o.x, o.y, o.z));
    this.marker.hidden = false;
    this.marker.style.transform = 'translate(' + end.x + 'px,' + end.y + 'px)';
  }

  // ------------------------------------------------------------ player actions
  step(direction) {
    const next = T.MathUtils.clamp(this.lane + direction, -1, 1);
    if (next === this.lane) return false;
    this.lane = next; return true;
  }
  setDuck(on) { this.duckHeld = on; if (on) { this.aim = null; this.world.showPreview(null); } }
  // Walls are rebuilt in front of you, a block at a time, once the court is live again.
  mend(forts) {
    let any = false;
    for (const f of forts) if (f.worn && !this.mending.includes(f)) { this.mending.push(f); any = true; }
    return any;
  }
  repairCover() { return this.mend(this.cover); }
  updateMending(dt) {
    if (!this.mending.length || (this.mendClock -= dt) > 0) return;
    const f = this.mending.shift(), res = f.restoreOne();
    if (!res) return;
    this.mending.push(f); this.mendClock = .05;
    this.world.puff('healed' in res ? vec(f.x, f.height(1) * .6, f.z + .15) : this.world.blockCenter(f, res.column, res.row), { count: 3, speed: .6, size: .34, life: .6, up: .5 });
    this.events.sound('pat');
  }
  resupply(earned) {
    if (earned) {
      this.squad.hold(1.3);
      this.arm.t = .32;
    }
    this.setPacking(false);
  }
  clearFlight() {
    this.onCancel();
    for (const shot of [...this.shots, ...this.incoming]) this.free(shot.mesh);
    this.shots = []; this.incoming = [];
  }
  // The round is won: once the last rival has tumbled and faded, the squad comes back sharper.
  startRound(round, bonus) { this.clearFlight(); this.nextRound = { round, bonus, wait: 1.85 }; }
  beginRound() {
    const { round, bonus } = this.nextRound; this.nextRound = null;
    this.squad = this.makeSquad(round);
    this.blizzard = bonus ? 5 : 0;
    this.squad.hold(2.6);
    this.mend(this.forts);
    this.actors.forEach(a => { a.puppet.revive(); a.outTime = 0; a.state = ''; a.cheer = 1.8; a.scare = 0; a.splatLife = 0; a.splat.visible = false; a.contact.visible = true; });
    this.impact(0, -1);
    this.events.round(round);
  }

  // ------------------------------------------------------------ the yeti
  // A solved challenge: the yeti charges across the court and flattens one, two or all three rival walls,
  // swerving round the front of the ones he leaves alone.
  callYeti() {
    if (this.yeti?.active) return false;
    this.prepareYeti();
    const dir = Math.random() < .5 ? -1 : 1;
    const half = Math.tan(this.baseFov * Math.PI / 360) * this.camera.aspect * (this.distance + 3.5) + 2.6;
    const targets = yetiTargets(this.forts.map((f, i) => f.blocks().length > 0 && !this.squad.rivals[i].out));
    const line = this.forts.map((f, i) => [f.x, f.z + (targets.includes(i) ? 0 : 1.7)]).sort((a, b) => a[0] - b[0]);
    const depth = x => {
      if (x <= line[0][0]) return line[0][1];
      for (let i = 1; i < line.length; i++) if (x <= line[i][0]) { const t = (x - line[i - 1][0]) / (line[i][0] - line[i - 1][0]), e = t * t * (3 - 2 * t); return line[i - 1][1] + (line[i][1] - line[i - 1][1]) * e; }
      return line[line.length - 1][1];
    };
    this.yeti.start({ dir, from: -dir * half, to: dir * half, walls: targets.map(index => ({ x: this.forts[index].x, index })), depth });
    this.shake = 1; this.impact(0, -1.6); this.breath = 0;
    this.squad.hold(2 * half / 4.2 + .6);
    return true;
  }
  updateYeti(dt) {
    const y = this.yeti;
    if (y?.active) {
      const e = y.update(dt);
      this.yetiShadow.visible = !e.done; this.yetiShadow.position.set(e.x, .022, e.z + .1);
      const back = vec(-y.k.dir, 0, 0);
      // Snow sprays up behind him, and his roar comes out as a cloud of breath.
      this.breath = (this.breath || 0) + dt;
      if (this.breath > .04 && !this.reduced) {
        this.breath = 0;
        this.world.puff(vec(e.x - y.k.dir * .5, .15, e.z + .15), { count: 1, speed: 2.4, size: .55, life: .7, up: .5, spread: .5, dir: back });
        if (e.roar > .45 && e.mouth) this.world.puff(e.mouth, { count: 2, speed: 2.6, size: .3, life: .5, up: .1, spread: .35, dir: vec(this.camera.position.x - e.mouth.x, -1.2, this.camera.position.z - e.mouth.z).normalize() });
      }
      for (const sx of e.steps) {
        this.world.puff(vec(sx, .1, e.z + .2), { count: 12, speed: 1.8, size: .7, life: 1, up: .8 });
        this.world.chunk(vec(sx, .1, e.z + .2), { count: 5, speed: 2.4, up: 2.4 });
        if (!this.reduced) this.shake = Math.max(this.shake, .55);
        this.events.sound('stomp');
      }
      if (e.smash >= 0) this.smashWall(e.smash, y.k.dir);
      if (e.done) this.squad.hold(.9);
    }
    // The flattened walls fly to you as packed snowballs.
    for (let i = this.gifts.length - 1; i >= 0; i--) {
      const g = this.gifts[i]; g.t += dt / g.life;
      if (g.t < 0) continue;
      if (!g.mesh) g.mesh = this.ball(BALL_RADIUS * 1.15, false);
      const e = Math.min(1, g.t), ease = e * e * (3 - 2 * e), cam = this.camera.position;
      g.mesh.position.set(lerpN(g.from.x, cam.x + .55, ease), lerpN(g.from.y, cam.y - .62, ease) + Math.sin(e * Math.PI) * g.arc, lerpN(g.from.z, cam.z - 1.5, ease));
      g.mesh.userData.shadow.position.set(g.mesh.position.x, .02, g.mesh.position.z);
      if (g.t >= 1) { this.free(g.mesh); this.gifts.splice(i, 1); this.kick = Math.max(this.kick, .5); this.events.yetiSnow(); }
    }
  }
  smashWall(i, dir) {
    const f = this.forts[i], fallen = f.flatten(), a = this.actors[i];
    this.mending = this.mending.filter(x => x !== f);
    for (const b of fallen) this.world.chunk(this.world.blockCenter(f, b.column, b.row), { count: 5, size: .11, speed: 3.4, up: 3.6 });
    this.world.puff(vec(f.x, .5, f.z + .2), { count: 34, speed: 3.2, size: 1, life: 1.5, up: 1.6 });
    this.world.puff(vec(f.x, .2, f.z + .3), { count: 16, speed: 1.2, size: 1.3, life: 1.9, up: .4 });
    // A shock ring of powder racing out across the snow.
    for (let k = 0; k < 22; k++) { const a = k / 22 * Math.PI * 2; this.world.puff(vec(f.x + Math.cos(a) * .4, .12, f.z + Math.sin(a) * .3), { count: 1, speed: 4.2, size: .85, life: .8, up: .12, spread: 0, dir: vec(Math.cos(a), 0, Math.sin(a) * .7) }); }
    this.world.chunk(vec(f.x, .5, f.z + .2), { count: 14, speed: 4.4, up: 4.6, size: .12, dir: vec(dir * 1.6, 0, .8) });
    if (!this.reduced) this.shake = 1;
    this.impact(.1, 1.3, true); this.slow = Math.max(this.slow, .32);
    a.scare = 1.7; a.scareDir = dir;
    for (let n = 0; n < 3; n++) this.gifts.push({ mesh: null, t: -.18 - n * .16, life: .85, arc: 1.5 + n * .25, from: vec(f.x + (n - 1) * .4, .45, f.z + .2) });
    this.events.yetiSmash(names[i], fallen.length);
  }

  ball(radius, ice) {
    let m = this.ballPool.find(b => !b.visible);
    if (!m) { m = new T.Mesh(this.world.ballGeo, this.world.ballMat); m.castShadow = true; this.scene.add(m); this.ballPool.push(m); }
    m.material = ice ? this.world.iceMat : this.world.ballMat; m.scale.setScalar(radius); m.visible = true;
    if (!m.userData.shadow) m.userData.shadow = this.world.groundShadow(this.scene, .3, .3, .8);
    m.userData.shadow.visible = true;
    return m;
  }
  free(mesh) { mesh.visible = false; mesh.userData.shadow.visible = false; }

  // ------------------------------------------------------------ simulation
  body(i) {
    const a = this.actors[i], r = this.squad.rivals[i];
    if (this.boss) return {x:a.mesh.position.x, y:1.35, z:-1.5, rx:.83, ry:1.32, index:i, rival:r};
    // An ellipse from the snow to the top of the helmet, so a crouching rival is a smaller target.
    const p = a.mesh.position, half = a.puppet.top / 2;
    return { x: p.x, y: half + .02, z: p.z, rx: .34, ry: half, index: i, rival: r };
  }
  playerBody() {
    const eye = this.camera.position.y;
    return { x: this.camera.position.x, y: (eye + .18) / 2, z: this.distance - .1, rx: .3, ry: (eye + .18) / 2 };
  }
  sideFor(i) {
    // Rivals step into the gap between walls, where you can see (and tag) them.
    const f = this.forts[i], clear = f.width / 2 + .5, room = this.spread - f.width / 2 - .45;
    if (room < clear) return 0;
    if (i === 0) return clear;
    if (i === this.forts.length - 1) return -clear;
    return Math.random() < .5 ? -clear : clear;
  }
  update(real) {
    if (this.packing || this.paused) return;
    if (this.replay) {
      this.replayFrame(real);
      return;
    }
    const live = this.events.canAct() && !this.nextRound;
    if (live) {
      this.intro = Math.max(0, this.intro - real);
      this.blizzard = Math.max(0, this.blizzard - real);
    }
    if (this.slow > 0) { this.slow -= real; this.timeScale = this.slow > 0 ? .3 : 1; }
    // A beat of near-stillness on a big hit, so it lands.
    const stopped = this.freeze > 0; this.freeze = Math.max(0, this.freeze - real);
    const dt = real * (stopped ? .03 : this.timeScale);
    this.punch = T.MathUtils.damp(this.punch, 0, 5, real);
    const active = this.events.canAct();
    this.time += dt;
    this.wind = crosswind(this.time, this.speed);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.duck = T.MathUtils.damp(this.duck, this.duckHeld && active ? 1 : 0, 14, real);
    this.shake = Math.max(0, this.shake - real * 2.6); this.kick = Math.max(0, this.kick - real * 5);
    this.updateCamera(real);
    if (live && !this.practice) {
      const events = this.squad.update(dt * (this.blizzard ? .45 : 1), { canThrow: true, sideX: r => this.boss ? 0 : this.sideFor(r.index) });
      for (const e of events) this.rivalEvent(e);
    }
    this.updateActors(dt);
    if (live) this.updateShots(dt);
    if (this.events.canAct() && !this.nextRound) this.updateIncoming(dt);
    if (this.events.canAct() && !this.boss) this.updateYeti(dt);
    this.world.weather(this.trail.mode, this.blizzard, this.events.danger(), dt, this.reduced);
    // Rounds change and walls go back up only while you are on the court to see it.
    if (active) { this.updateMending(dt); if (this.nextRound && (this.nextRound.wait -= dt) <= 0) this.beginRound(); }
    this.fortViews.forEach(v => this.world.placeWall(v, dt));
    this.coverViews.forEach(v => this.world.placeWall(v, dt));
    this.arm.update(this,real);
    this.world.update(this.time, dt, this.wind, this.camera);
    if (active) this.previewPath(); else this.world.showPreview(null);
    this.events.frame(this, real);
  }
  updateCamera(dt) {
    const p = this.camera.position;
    const tx = this.lane * LANE;
    const before = p.x;
    p.x = T.MathUtils.damp(p.x, tx, 9, dt);
    const sway = this.reduced ? 0 : Math.sin(this.time * 1.3) * .012;
    const shake = this.reduced ? 0 : this.shake * this.shake;
    p.y = T.MathUtils.lerp(EYE.stand, EYE.duck, this.duck) + sway + (Math.random() - .5) * shake * .12;
    const descent = T.MathUtils.smoothstep(this.intro, 0, 1.1);
    p.z = this.distance - descent * 1.15;
    p.y += descent * 1.05;
    const lookY = T.MathUtils.lerp(1.12, 2.05, this.duck);
    this.camera.up.set(this.reduced ? 0 : (p.x - before) / Math.max(dt, .001) * -.006, 1, 0).normalize();
    // The view punches in on a hit, widens for the yeti, and leans toward him as he runs.
    const fov = this.baseFov - (this.reduced ? 0 : this.punch * 2.4);
    if (Math.abs(fov - this.camera.fov) > .01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    this.pull = T.MathUtils.damp(this.pull, this.yeti?.active && !this.reduced ? this.yeti.root.position.x * .1 : 0, 4, dt);
    // On an upright phone the view turns toward the side your finger is aiming at, past a calm middle zone.
    let turn = 0;
    if (this.reach && this.aim && (this.aim.moved || this.held() > .18)) {
      const f = this.pointer.x / this.width * 2 - 1;
      turn = Math.sign(f) * Math.max(0, Math.abs(f) - .25) / .75 * this.reach;
    }
    this.pan = T.MathUtils.damp(this.pan || 0, turn, turn ? 4.5 : 3, dt);
    const lookX = p.x * .45 + this.pull + this.pan;
    this.camera.lookAt(lookX + (Math.random() - .5) * shake * .1, lookY + (Math.random() - .5) * shake * .1, -2.2);
    this.camera.updateMatrixWorld();
    // The far scenery slides with the turn, by as much as the lens says it should.
    const lens = this.height / 2 / Math.tan(this.camera.fov * Math.PI / 360);
    this.container.style.setProperty('--parallax', (-p.x * 7 - this.pan / (p.z + 2.2) * lens).toFixed(1) + 'px');
    this.container.style.setProperty('--lift', (this.duck * 3).toFixed(2) + '%');
  }
  updateActors(dt) {
    const calm = this.reduced, cam = this.camera.position;
    if (this.boss) {
      const y = this.yeti, a = this.actors[0], r = this.squad.rivals[0];
      if (r.out) { y.root.rotation.z += dt * 1.8; y.root.position.y -= dt * 1.4; return; }
      if (!y.active) {
        const dir = -y.k.dir;
        y.start({from:-dir * 2.25, to:dir * 2.25, dir, depth:()=>-1.5, walls:[]});
      }
      const e = y.update(dt * (r.winding ? .055 : .24 + (8 - r.hp) * .025));
      y.root.rotation.y *= r.winding ? .16 : .72;
      y.root.position.y = r.hurt > 0 ? Math.sin(r.hurt * 6) * .3 : 0;
      a.mesh.position.copy(y.root.position); a.puppet.top = 2.85;
      this.yetiShadow.visible = true; this.yetiShadow.position.set(e.x, .022, -1.5);
      return;
    }
    this.squad.rivals.forEach((r, i) => {
      const a = this.actors[i], f = this.forts[i], puppet = a.puppet, z = f.z - .82;
      a.cheer = Math.max(0, (a.cheer || 0) - dt); a.scare = Math.max(0, (a.scare || 0) - dt);
      a.flash.value = Math.max(0, a.flash.value - dt * 4);
      if (r.out) {
        // A backwards tumble through the air, a landing in a burst of powder, then a slow fade.
        if (!a.outTime) { a.outTime = 0; a.outX = a.mesh.position.x; a.outDir = i === 0 ? -1 : i === 2 ? 1 : Math.random() < .5 ? -1 : 1; }
        a.outTime += dt;
        const fall = puppet.knock(dt, { x: a.outX, z, dir: a.outDir, calm });
        if (fall.landed) {
          const at = vec(fall.x, .15, fall.z + .1);
          this.world.puff(at, { count: 22, speed: 2.4, size: .7, life: 1.2, up: 1.4 });
          this.world.chunk(at, { count: 9, speed: 2.8, up: 2.6 });
          if (!calm) this.shake = Math.max(this.shake, .35);
          this.events.sound('thud');
        }
        a.contact.visible = fall.visible && fall.grounded;
        a.contact.position.set(fall.x, .02, fall.z); a.contact.scale.set(1.5, .5, 1);
        return this.fadeSplat(a, dt);
      }
      if (this.practice) {
        r.set('peek', 1);
        r.offset = Math.sin(this.time * (1.1 + i * .23) + i * 3) * .79;
      }
      if (a.state !== r.state) { a.state = r.state; a.taunt = r.state === 'peek' && ((this.time < 1 ? i === 0 : Math.random() < .32)); }
      // Rivals never stand perfectly still behind their wall.
      const shuffle = r.state === 'hide' && !calm ? Math.sin((this.time + i * 2.1) * .7) * .09 : 0;
      const x = f.x + r.offset + shuffle;
      const steps = puppet.update(dt, {
        x, z, yaw: Math.atan2(cam.x - x, cam.z - z) * .8, state: r.state, cover: r.cover, windup: this.squad.rules.windup,
        cheer: a.cheer, taunt: a.taunt, scare: a.scare, scareDir: a.scareDir, time: this.time + i * 2.1, calm
      });
      for (const sx of steps) this.world.imprint(sx,z,.54);
      if (!calm) for (const sx of steps) this.world.puff(vec(sx, .06, z + .12), { count: 3, speed: .5, size: .24, life: .5, up: .3 });
      a.contact.position.set(x + .1, .021, z + .05);
      const squat = 1.15 - puppet.top * .12;
      a.contact.scale.set(squat, .5, 1);
      this.fadeSplat(a, dt);
    });
  }
  fadeSplat(a, dt) {
    if (a.splatLife <= 0) return;
    a.splatLife -= dt;
    const t = a.splatLife;
    a.splat.scale.setScalar(Math.min(.46, (1.4 - t) * 4));
    a.splat.material.opacity = Math.min(1, t * 2);
    a.splat.position.y -= dt * .05;
    a.splat.visible = t > 0;
  }
  rivalEvent(e) {
    const r = e.rival, i = r.index, f = this.forts[i];
    if (e.type === 'windup') this.events.warn(this.names[i], i);
    else if (e.type === 'rebuild') {
      if (this.boss) return;
      const res = f.restoreOne();
      if (res) {
        const col = res.column ?? 1, row = res.row ?? 2;
        this.world.puff(this.world.blockCenter(f, col, row), { count: 4, speed: .4, size: .3, life: .7 });
        this.events.rebuilt(names[i]);
      }
    } else if (e.type === 'throw') {
      const a = this.actors[i], rules = this.squad.rules;
      const start = this.boss ? vec(a.mesh.position.x, 2.2, -1.4) : a.puppet.handPosition(vec()); start.z += .2;
      const ducked = this.duck > .5;
      const err = () => (Math.random() * 2 - 1) * rules.aimError;
      let target;
      if (this.trail.mode === 'fortress' || (ducked && Math.random() < rules.duckAware)) {
        // They saw you hide: pelt the wall in front of you.
        const wall = this.cover[this.lane + 1];
        target = vec(this.trail.mode === 'fortress' ? wall.x + err() * .17 : this.camera.position.x + err() * .6, .62 + Math.random() * .3, wall.z);
      } else target = vec(this.camera.position.x + err(), 1.45, this.distance);
      const shot = makeShot(start, target, 0, 0, rules.flight);
      shot.prev = { ...shot.start }; shot.mesh = this.ball(this.boss ? .27 : .13, this.boss); shot.from = i;
      shot.lane = this.lane; shot.ducked = ducked;
      this.incoming.push(shot);
      this.events.rivalThrew(this.names[i]);
    }
  }
  updateShots(dt) {
    const bodies = this.squad.rivals.map((r, i) => r.out ? null : this.body(i)).filter(Boolean);
    for (const shot of [...this.shots]) {
      shot.elapsed += dt;
      const next = ballAt(shot, shot.elapsed, {});
      const hit = firstContact(shot.prev, next, this.forts, bodies);
      shot.prev = next;
      const done = hit || shot.elapsed > shot.time + 1.2 || next.z < -40;
      if (!done) {
        shot.mesh.scale.setScalar(T.MathUtils.lerp(.057,shot.ice ? .14 : .12,T.MathUtils.smoothstep(shot.elapsed,0,.16)));
        this.place(shot, next);
        // A wake of powder behind every throw; ice balls and charged lobs leave a longer one.
        shot.wake = (shot.wake || 0) + dt;
        if (shot.wake > .03 && !this.reduced) { shot.wake = 0; this.world.puff(vec(next.x, next.y, next.z), { count: shot.ice ? 2 : 1, speed: .25, size: shot.ice ? .26 : .17, life: shot.ice ? .55 : .36, up: .1, spread: .6 }); }
        continue;
      }
      this.shots.splice(this.shots.indexOf(shot), 1); this.free(shot.mesh);
      const at = hit ? vec(hit.point.x, hit.point.y, hit.kind === 'ground' ? hit.point.z : (hit.fort?.z ?? hit.body.z)) : vec(next.x, next.y, next.z);
      const dir = vec(shot.v.x, 0, shot.v.z).normalize().multiplyScalar(-.6);
      let result = { kind: 'miss' };
      if (hit?.kind === 'wall') {
        const res = hit.fort.damage(hit.point.x, hit.point.y, shot.ice ? 2 : 1);
        this.world.burst(vec(at.x, at.y, at.z + .25), { power: res.broken.length ? 1.4 : 1, dir, ice: shot.ice });
        for (const b of res.broken) this.world.chunk(this.world.blockCenter(hit.fort, b.column, b.row), { count: 7, size: .09, speed: 1.6, up: 2.4 });
        result = { kind: 'wall', blocksBroken: res.broken.length };
        this.events.sound(res.broken.length ? 'crunch' : 'thud');
      } else if (hit?.kind === 'body') {
        const b = hit.body, r = b.rival, a = this.actors[b.index];
        const wasHiding = r.cover > .5 && Math.abs(r.offset) < .3;
        const moving = r.moving;
        const res = r.hit(shot.ice ? 2 : 1);
        a.flash.value = .85;
        this.world.splatOn(a, hit.point.x - a.mesh.position.x, hit.point.y);
        this.world.burst(vec(at.x, at.y, at.z + .15), { power: 1.1, dir, ice: shot.ice });
        result = { kind: 'tag', perfect:shot.perfect, counter: res.counter, moving, out: res.out, overTop: wasHiding && shot.apex > this.forts[b.index].height(1) + .6, rival: b.index };
        if (res.counter) this.squad.hold(1.2);
        this.impact(res.out ? .12 : res.counter ? .08 : .05, res.out ? 1.2 : res.counter ? .9 : .5, res.out);
        if (res.out) {
          this.slow = this.squad.standing.length ? .45 : 1.1; this.events.rivalOut(this.names[b.index], b.index);
          this.world.chunk(vec(at.x, at.y, at.z + .2), { count: 12, speed: 3.2, up: 3, size: .07 });
          this.shake = Math.max(this.shake, .5);
        }
        this.events.sound('tag');
      } else if (hit?.kind === 'ground') {
        this.world.imprint(at.x, at.z, 1.35);
        this.world.burst(vec(at.x, .05, at.z), { power: .8, dir });
        this.events.sound('thud');
      }
      if (result.out && !this.squad.standing.length && !this.reduced) {
        this.lastShot = {shot, at, elapsed:shot.elapsed};
      }
      const info = this.events.landed(result);
      this.popup(at, result, info);
      if (!this.events.canAct() || this.nextRound) return;
    }
  }
  updateIncoming(dt) {
    const body = this.playerBody();
    for (const shot of [...this.incoming]) {
      shot.elapsed += dt;
      const next = ballAt(shot, shot.elapsed, {});
      const hit = firstContact(shot.prev, next, this.cover, [body]);
      shot.prev = next;
      const past = next.z > this.distance + .8 || next.y < -.2 || shot.elapsed > shot.time + 1;
      if (!hit && !past) { this.place(shot, next); continue; }
      this.incoming.splice(this.incoming.indexOf(shot), 1); this.free(shot.mesh);
      if (hit?.kind === 'wall') {
        const res = hit.fort.damage(hit.point.x, hit.point.y, this.trail.mode === 'fortress' ? 4 : this.boss ? 2 : 1);
        const at = vec(hit.point.x, hit.point.y, hit.fort.z - .2);
        this.world.burst(at, { power: 1.3, dir: vec(0, 0, -1) });
        for (const b of res.broken) this.world.chunk(this.world.blockCenter(hit.fort, b.column, b.row), { count: 6, size: .09, speed: 1.4 });
        this.shake = Math.max(this.shake, .45);
        this.events.incoming(hit.fort.integrity() === 0 ? 'fallen' : res.broken.length ? 'breach' : 'blocked');
      } else if (hit?.kind === 'body') {
        this.shake = 1; this.hitSplat(); this.impact(.07, -.8);
        const thrower = this.actors[shot.from]; if (thrower) thrower.cheer = 1.1;
        this.events.incoming('hit');
      } else if (hit?.kind === 'ground') {
        this.world.burst(vec(hit.point.x, .05, hit.point.z), { power: .7 });
        this.events.incoming(shot.lane !== this.lane || this.duck > .5 ? 'dodge' : 'wide');
      } else this.events.incoming(shot.lane !== this.lane || this.duck > .5 ? 'dodge' : 'wide');
    }
  }
  place(shot, p) {
    shot.mesh.position.set(p.x, p.y, p.z);
    shot.mesh.rotation.x += .3; shot.mesh.rotation.y += .2;
    const s = shot.mesh.userData.shadow;
    s.position.set(p.x, .025, p.z);
    const fade = T.MathUtils.clamp(1 - p.y / 5, .25, 1);
    s.scale.set(.32 * fade + .05, .32 * fade + .05, 1);
  }
  // Hit-stop, a zoom punch and (for the biggest moments) a flash of white.
  impact(freeze, punch, flash = false) {
    if (this.reduced) return;
    this.freeze = Math.max(this.freeze, freeze); this.punch = Math.abs(punch) > Math.abs(this.punch) ? punch : this.punch;
    if (flash) { this.flashEl.classList.remove('show'); void this.flashEl.offsetWidth; this.flashEl.classList.add('show'); }    // Phones that can buzz give hits a thump in the hand.
    if (this.mobile && navigator.userActivation?.hasBeenActive) try { navigator.vibrate?.(flash ? [30, 40, 70] : freeze > .05 ? 28 : 12); } catch {}
  }
  hitSplat() {
    const el = this.splat;
    el.style.setProperty('--sx', (30 + Math.random() * 40).toFixed(0) + '%');
    el.style.setProperty('--sy', (28 + Math.random() * 30).toFixed(0) + '%');
    el.style.setProperty('--rot', (Math.random() * 50 - 25).toFixed(0) + 'deg');
    el.style.backgroundImage = 'url(' + this.splats[Math.floor(Math.random() * this.splats.length)] + ')';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  popup(at, result, info) {
    if (!info) return;
    const p = this.screen(at);
    const el = document.createElement('div');
    el.className = 'popup ' + result.kind + (result.counter ? ' counter' : '') + (result.out ? ' out' : '');
    let text = '';
    if (result.kind === 'tag') {
      text = '<b>+' + info.gained + '</b>' + (info.labels.length ? '<span>' + info.labels.join(' · ') + '</span>' : '<span>Tag</span>') + (info.multiplier > 1 ? '<em>×' + info.multiplier + '</em>' : '');
    } else if (result.kind === 'wall') text = result.blocksBroken ? '<b>+' + info.gained + '</b><span>Block smashed</span>' : '<span>Wall hit</span>';
    else text = '<span>Wide</span>';
    el.innerHTML = text;
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    this.overlay.append(el);
    setTimeout(() => el.remove(), 1400);
  }

  // Follow the winning flight a second time without advancing physics or scoring.
  replayWinner() {
    if (!this.lastShot || this.reduced) return false;
    this.clearFlight();
    const {shot, at, elapsed} = this.lastShot;
    this.replay = {shot, at, elapsed, age:0, mesh:this.ball(.125,shot.ice)};
    this.place(this.replay,shot.start);
    this.arm.root.visible=false;
    this.world.showPreview(null);
    this.marker.hidden=true;
    return true;
  }
  replayFrame(dt) {
    const r=this.replay;
    r.age+=dt;
    const p=ballAt(r.shot,r.elapsed*Math.min(1,r.age/1.05),vec());
    if (r.age < 1.05) {
      this.place(r,p);
      this.camera.position.set(p.x + .5, Math.max(1.45,p.y+.36), p.z + 2.5);
      this.camera.lookAt(p.clone().lerp(r.at,.45));
      this.camera.updateMatrixWorld();
    } else {
      if (r.mesh.visible) { this.free(r.mesh); this.world.burst(r.at,{power:1.35,dir:vec(0,0,1)}); }
      this.updateActors(dt * .55);
      if (r.age > 1.6) this.replay = null;
    }
    this.world.update(this.time, dt*.55, this.wind, this.camera);
  }

  // ------------------------------------------------------------ render
  screen(world) {
    const p = world.clone().project(this.camera);
    return { x: (p.x + 1) * this.width / 2, y: (1 - p.y) * this.height / 2, behind: p.z > 1 };
  }
  render() {
    this.renderer.render(this.scene, this.camera);
    this.drawOverlay();
  }
  drawOverlay() {
    const active = this.events.canAct();
    // Name tags
    this.squad.rivals.forEach((r, i) => {
      const tag = this.tags[i], a = this.actors[i], f = this.forts[i];
      const top = this.boss ? 3.9 : Math.max(a.puppet.top + .35, f.height(1) + .45);
      const p = this.screen(vec(a.mesh.position.x, top, a.mesh.position.z));
      const edge = Math.min(46, this.width / 2);   // keep the name readable when its wall is half off an upright phone
      tag.style.transform = 'translate(' + T.MathUtils.clamp(p.x, edge, this.width - edge).toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) translate(-50%,-100%)';
      const state = r.out ? 'out' : r.winding ? 'windup' : r.exposed ? 'open' : 'cover';
      if (r.winding) tag.style.setProperty('--remaining', String(Math.max(0,r.timer / r.rules.windup)));
      const key = state + r.hp;
      if (tag.dataset.key !== key) {
        tag.dataset.key = key; tag.dataset.state = state;
        tag.querySelector('.pips').innerHTML = Array.from({ length: r.rules.hp }, (_, k) => '<i class="' + (k < r.hp ? 'on' : '') + '"></i>').join('');
        tag.querySelector('small').textContent = state === 'windup' ? 'Duck!' : state === 'out' ? 'Out' : '';
      }
      tag.hidden = this.boss ? !r.winding : r.out && a.outTime > 1.8;
    });
    // Reticle
    const showReticle = active && !this.nextRound && this.pointer.active && this.duck < .35 && this.events.ammo() > 0 && !(this.pointer.type !== 'mouse' && !this.aim);
    this.reticle.hidden = !showReticle;
    if (showReticle) {
      const p = this.aimPoint();
      this.reticle.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
      const c = this.charge();
      this.reticle.style.setProperty('--charge', (c * 100).toFixed(1));
      this.reticle.dataset.mode = c > .55 ? 'lob' : c > .04 ? 'arc' : 'fast';
      const perfect = this.held() >= .62 && this.held() <= .87;
      this.reticle.classList.toggle('perfect', perfect);
      this.reticle.classList.toggle('ice', this.iceArmed);
      this.reticle.querySelector('.reticle-label').textContent = perfect ? 'Perfect' : c > .55 ? 'Lob' : c > .04 ? 'Arc' : '';
    }
  }
  dispose() {
    cancelAnimationFrame(this.frame); this.resizeObserver.disconnect();
    const c = this.canvas;
    c.removeEventListener('pointermove', this.onMove); c.removeEventListener('pointerdown', this.onDown);
    c.removeEventListener('pointerup', this.onUp); c.removeEventListener('pointercancel', this.onCancel); c.removeEventListener('pointerleave', this.onLeave);
    this.world.dispose();
    this.renderer.dispose(); this.renderer.forceContextLoss();
    this.container.replaceChildren(); this.overlay.replaceChildren();
  }
}
