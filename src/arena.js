import * as T from '../vendor/three.module.min.js';
import { World, lookFor, screenSplat } from './world.js';
import { Fort, makeShot, ballAt, firstContact, crosswind, apex, BALL_RADIUS } from './course.js';
import { Squad } from './rivals.js';

export const names = ['Riley', 'Alex', 'Kai'];
const LANE = 1.25;
const EYE = { stand: 1.8, duck: .95 };
const COVER_GAP = 2.2;            // your snow wall stands this far in front of you
const depths = { 4: [-.9, -1.8, -1.1], 5: [-.5, -2.4, -1.4], 6: [-2.0, -.6, -2.8] };
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// A damped spring: values overshoot their target a little and settle, which reads as weight.
function spring(o, key, vel, target, stiff, damp, dt) {
  o[vel] += ((target - o[key]) * stiff - o[vel] * damp) * dt;
  o[key] += o[vel] * dt;
}

export class Arena {
  constructor(container, overlay, trail, events, art) {
    Object.assign(this, { container, overlay, trail, events, art });
    this.look = lookFor(trail.grade);
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(40, 1, .08, 140);
    this.canvas = document.createElement('canvas');
    container.style.setProperty('--panorama', 'url("' + art.panorama.src + '")');
    container.dataset.grade = trail.grade;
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

    this.world = new World(this.scene, art, trail, { mobile: this.mobile });
    this.squad = new Squad(trail.grade, trail.rivals);
    this.forts = depths[trail.grade].map(z => new Fort({ z, columns: 4, rows: 3, blockW: .5, blockH: .36, hp: 2 }));
    this.cover = [-1, 0, 1].map(lane => new Fort({ x: lane * LANE, columns: 2, rows: 3, blockW: .62, blockH: .35, hp: 2 }));
    this.fortViews = this.forts.map(f => this.world.addWall(f));
    this.coverViews = this.cover.map(f => this.world.addWall(f, { near: true }));
    this.actors = names.map((_, i) => this.world.athlete(i));

    // Overlay: name tags, reticle, popups, glove
    this.tags = names.map((name, i) => {
      const tag = document.createElement('div'); tag.className = 'tag';
      tag.innerHTML = '<span class="tag-name"><b>' + (i + 1) + '</b>' + name + '</span><span class="pips"></span><small></small>';
      overlay.append(tag); return tag;
    });
    this.reticle = document.createElement('div'); this.reticle.className = 'reticle'; this.reticle.hidden = true;
    this.reticle.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle class="ring" cx="32" cy="32" r="22"/><circle class="charge" cx="32" cy="32" r="22" pathLength="100"/><path d="M32 4v14M32 46v14M4 32h14M46 32h14"/><circle class="dot" cx="32" cy="32" r="2.2"/></svg><span class="reticle-label"></span>';
    overlay.append(this.reticle);
    this.glove = document.createElement('img'); this.glove.className = 'glove'; this.glove.src = art.glove.src; this.glove.alt = '';
    container.append(this.glove);
    this.splat = document.createElement('div'); this.splat.className = 'screen-splat'; container.append(this.splat);
    this.splats = [1, 2, 3].map(seed => screenSplat(seed, art.powder));

    // Balls
    this.shots = []; this.incoming = [];
    this.ballPool = [];
    this.time = 0; this.timeScale = 1; this.slow = 0; this.shake = 0; this.kick = 0;
    this.lane = 0; this.duckHeld = false; this.duck = 0; this.wind = 0; this.iceArmed = false;
    this.aim = null; this.pointer = { x: 0, y: 0, active: false }; this.cooldown = 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.frameTimes = [];

    this.bindInput();
    this.resizeObserver = new ResizeObserver(() => this.resize()); this.resizeObserver.observe(container);
    this.resize();
    this.prev = performance.now();
    const frame = now => {
      const real = Math.min(.05, (now - this.prev) / 1000); this.prev = now;
      if (!this.paused) {
        this.update(real);
        this.render();
        this.adapt(real);
      }
      this.frame = requestAnimationFrame(frame);
    };
    this.frame = requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------ layout
  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight; if (!w || !h) return;
    this.width = w; this.height = h;
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < .8 ? 54 : aspect < 1.25 ? 46 : 40;
    this.camera.updateProjectionMatrix();
    const tan = Math.tan(this.camera.fov * Math.PI / 360);
    this.distance = Math.max(8.4, 3.9 / (tan * aspect));
    this.spread = Math.min(3.35, tan * (this.distance + 1.5) * aspect * .62);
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
  // Drop resolution on slow devices so the match stays smooth.
  adapt(dt) {
    this.frameTimes.push(dt);
    if (this.frameTimes.length < 90) return;
    const avg = this.frameTimes.reduce((a, b) => a + b) / this.frameTimes.length;
    this.frameTimes.length = 0;
    if (avg > 1 / 40 && this.pixelRatio > .8) {
      this.pixelRatio = Math.max(.8, this.pixelRatio - .25);
      this.renderer.setPixelRatio(this.pixelRatio); this.renderer.setSize(this.width, this.height, false);
      this.world.resize(this.height, this.pixelRatio);
    }
  }

  // ------------------------------------------------------------ input
  bindInput() {
    const c = this.canvas;
    this.onMove = e => {
      const r = c.getBoundingClientRect();
      this.pointer.x = e.clientX - r.left; this.pointer.y = e.clientY - r.top; this.pointer.type = e.pointerType;
      if (e.pointerType === 'mouse') this.pointer.active = true;
      if (this.aim && this.aim.id === e.pointerId) {
        if (Math.hypot(this.pointer.x - this.aim.x0, this.pointer.y - this.aim.y0) > 14) this.aim.moved = true;
      }
    };
    this.onDown = e => {
      if (e.button !== 0) return;
      this.onMove(e);
      if (!this.canThrow()) { if (this.events.canAct() && this.events.ammo() < 1) this.events.empty(); return; }
      c.setPointerCapture?.(e.pointerId);
      this.aim = { id: e.pointerId, start: performance.now(), x0: this.pointer.x, y0: this.pointer.y, touch: e.pointerType !== 'mouse', moved: false };
    };
    this.onUp = e => {
      if (!this.aim || this.aim.id !== e.pointerId) return;
      this.onMove(e);
      this.release();
    };
    this.onCancel = () => { this.aim = null; this.world.showPreview(null); };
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
    const p = this.screen(vec(a.mesh.position.x, Math.max(1.2, a.mesh.position.y + 1.65), a.mesh.position.z));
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
  canThrow() { return this.events.canAct() && this.duck < .35 && this.cooldown <= 0 && this.events.ammo() > 0; }
  // A touch reticle floats above the finger so the target stays visible.
  aimPoint() {
    const p = { x: this.pointer.x, y: this.pointer.y };
    if (this.aim?.touch && (this.aim.moved || this.held() > .18)) p.y -= 70;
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
    this.aim = null; this.world.showPreview(null);
    if (!this.canThrow()) return;
    const kind = this.events.takeBall(this.iceArmed);
    if (!kind) return;
    if (kind === 'ice') this.iceArmed = false;
    const shot = makeShot(this.handPosition(), this.targetFor(point), charge, this.wind);
    shot.ice = kind === 'ice'; shot.prev = { ...shot.start }; shot.mesh = this.ball(shot.ice ? .14 : .12, shot.ice);
    shot.apex = apex(shot);
    this.shots.push(shot);
    this.cooldown = .32; this.kick = 1;
    this.glove.classList.remove('throwing'); void this.glove.offsetWidth; this.glove.classList.add('throwing');
    this.events.thrown(charge);
  }
  handPosition() { return this.camera.localToWorld(vec(.3, -.3, -.55)); }
  // Project the reticle onto the depth of the rival it is closest to on screen.
  targetFor(point) {
    let depth = this.forts[1].z - .8, best = Infinity;
    this.actors.forEach((a, i) => {
      if (this.squad.rivals[i].out) return;
      const s = this.screen(vec(a.mesh.position.x, a.mesh.position.y + 1.3, a.mesh.position.z));
      const d = Math.hypot(s.x - point.x, s.y - point.y);
      if (d < best) { best = d; depth = a.mesh.position.z; }
    });
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(point.x / this.width * 2 - 1, 1 - point.y / this.height * 2), this.camera);
    const out = vec();
    if (!ray.ray.intersectPlane(new T.Plane(vec(0, 0, 1), -depth), out) || out.y < 0) {
      if (!ray.ray.intersectPlane(new T.Plane(vec(0, 1, 0), 0), out)) out.copy(ray.ray.at(30, vec()));
    }
    return out;
  }
  previewPath() {
    if (!this.aim || this.charge() < .04 || !this.canThrow()) { this.world.showPreview(null); return; }
    const shot = makeShot(this.handPosition(), this.targetFor(this.aimPoint()), this.charge(), 0);
    const pts = [], n = 26, o = {};
    for (let i = 1; i <= n; i++) { ballAt(shot, shot.time * i / n, o); pts.push({ ...o }); }
    this.world.showPreview(pts);
  }

  // ------------------------------------------------------------ player actions
  step(direction) {
    const next = T.MathUtils.clamp(this.lane + direction, -1, 1);
    if (next === this.lane) return false;
    this.lane = next; return true;
  }
  setDuck(on) { this.duckHeld = on; if (on) { this.aim = null; this.world.showPreview(null); } }
  repairCover() {
    let n = 0; for (const f of this.cover) n += f.repair();
    if (n) this.cover.forEach((f, i) => this.world.puff(vec(f.x, .9, f.z + .2), { count: 5, speed: .6, size: .5, life: .9 }));
    return n;
  }
  resupply() { this.squad.hold(1.3); this.prev = performance.now(); }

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
    const p = a.mesh.position, sy = a.mesh.scale.y;
    return { x: p.x, y: p.y + 1.22 * sy, z: p.z, rx: .38, ry: .84 * sy, index: i, rival: r };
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
    if (this.slow > 0) { this.slow -= real; this.timeScale = this.slow > 0 ? .3 : 1; }
    const dt = real * this.timeScale;
    const active = this.events.canAct();
    this.time += dt;
    this.wind = crosswind(this.time, this.trail.grade);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.duck = T.MathUtils.damp(this.duck, this.duckHeld && active ? 1 : 0, 14, real);
    this.shake = Math.max(0, this.shake - real * 2.6); this.kick = Math.max(0, this.kick - real * 5);
    this.updateCamera(real);
    if (active) {
      const events = this.squad.update(dt, { canThrow: true, sideX: r => this.sideFor(r.index) });
      for (const e of events) this.rivalEvent(e);
    }
    this.updateActors(dt);
    this.updateShots(dt);
    this.updateIncoming(dt);
    this.fortViews.forEach(v => this.world.placeWall(v, dt));
    this.coverViews.forEach(v => this.world.placeWall(v, dt));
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
    p.z = this.distance;
    const lookY = T.MathUtils.lerp(1.12, 2.05, this.duck);
    this.camera.up.set(this.reduced ? 0 : (p.x - before) / Math.max(dt, .001) * -.006, 1, 0).normalize();
    this.camera.lookAt(p.x * .45 + (Math.random() - .5) * shake * .1, lookY + (Math.random() - .5) * shake * .1, -2.2);
    this.camera.updateMatrixWorld();
    this.container.style.setProperty('--parallax', (-p.x * 7).toFixed(1) + 'px');
    this.container.style.setProperty('--lift', (this.duck * 3).toFixed(2) + '%');
  }
  updateActors(dt) {
    const calm = this.reduced, rules = this.squad.rules;
    this.squad.rivals.forEach((r, i) => {
      const a = this.actors[i], f = this.forts[i], m = a.mesh;
      const k = a.anim ||= { y: -1.25, vy: 0, bend: 0, vb: 0, lean: 0, vl: 0, tall: 1, vt: 0, state: '', age: 0, stride: 0, step: 0, taunt: false, cheer: 0, hitDir: 1, x: f.x, seed: i * 2.1 };
      if (r.out) return this.wipeout(a, k, f, i, dt);
      if (k.state !== r.state) {
        // Each change of intent gets a physical kick so the body overshoots and settles.
        if (r.state === 'release') { k.vl += 3.2; k.vt += 1.6; }
        else if (r.state === 'flinch') { k.hitDir = Math.random() < .5 ? -1 : 1; k.vt -= 2.4; k.vl -= 2.2; k.vb += k.hitDir * 2; }
        else if (r.state === 'windup' && k.state === 'step') k.vt -= 1.4;
        else if (r.state === 'peek') k.taunt = Math.random() < .4;
        if (r.state !== 'peek') k.taunt = false;
        k.state = r.state; k.age = 0;
      }
      k.age += dt; k.cheer = Math.max(0, k.cheer - dt);
      const t = this.time + k.seed, breathe = Math.sin(t * 2.1) * .012;
      const shuffle = r.state === 'hide' && !calm ? Math.sin(t * .7) * .09 : 0;
      const x = f.x + r.offset + shuffle;
      const vx = (x - k.x) / Math.max(dt, .001); k.x = x;
      const moving = r.moving && Math.abs(vx) > .25 ? Math.sign(vx) : 0;
      let bend = 0, lean = 0, tall = 1 + breathe, hop = 0;
      if (r.state === 'hide') bend = Math.sin(t * .8) * .02;
      else if (r.state === 'peek') {
        bend = Math.sin(k.age * 4.2) * .07;
        if (k.taunt) { hop = Math.abs(Math.sin(k.age * 9)) * .15; bend *= 1.6; }
      } else if (r.moving) {
        k.stride += dt * 9.5;
        bend = moving * .15; lean = .04;
        hop = Math.abs(Math.sin(k.stride)) * .12; tall = 1 + Math.sin(k.stride * 2) * .04;
        const beat = Math.floor(k.stride / Math.PI);
        if (beat !== k.step && !calm) { k.step = beat; this.world.puff(vec(x, .06, f.z - .7), { count: 3, speed: .5, size: .24, life: .5, up: .3 }); }
      } else if (r.state === 'windup') {
        // Coil back and down, trembling as the throw gets close.
        const load = Math.min(1, k.age / rules.windup);
        lean = -.08 - .13 * load; tall = 1 - .09 * load;
        bend = .05 * load + (load > .6 ? Math.sin(k.age * 38) * .012 * (load - .6) / .4 : 0);
      } else if (r.state === 'release') {
        const q = k.age / .45;
        lean = q < .4 ? .3 : .05; tall = q < .3 ? 1.1 : 1;
        hop = Math.sin(Math.min(1, q / .6) * Math.PI) * .12;
      } else if (r.state === 'flinch') { lean = -.2; bend = k.hitDir * .16; tall = .9; }
      if (k.cheer > 0) { hop = Math.abs(Math.sin(k.cheer * 10)) * .2; tall = 1.05; bend = Math.sin(k.cheer * 10) * .05; }
      if (calm) { bend = lean = hop = 0; tall = 1; }
      spring(k, 'y', 'vy', -r.cover * 1.22 - .03, 210, 17, dt);
      spring(k, 'bend', 'vb', bend, 160, 13, dt);
      spring(k, 'lean', 'vl', lean, 170, 12, dt);
      spring(k, 'tall', 'vt', tall, 190, 13, dt);
      const frame = k.cheer > 0 || (k.taunt && r.state === 'peek') ? 3 : r.frame;
      this.world.pose(a, frame, dt);
      const flip = frame === 2 && moving < 0 ? -1 : 1;
      const stretch = T.MathUtils.clamp(k.tall, .75, 1.25);
      m.position.set(x, Math.min(.5, k.y) + hop, f.z - .82);
      m.scale.set(flip, 1, 1);
      a.body.set(k.bend * flip, k.lean, 1 / Math.sqrt(stretch), stretch * (1 - r.cover * .06));
      const hurt = r.hurt > 0 && !calm ? Math.sin(r.hurt * 30) * r.hurt * .12 : 0;
      m.rotation.z = hurt;
      m.rotation.y = Math.atan2(this.camera.position.x - m.position.x, this.camera.position.z - m.position.z) * .8;
      a.flash.value = Math.max(0, a.flash.value - dt * 4);
      a.contact.position.set(m.position.x + .1, .021, m.position.z + .05);
      const air = 1 - Math.min(.5, hop * 2);
      a.contact.scale.set((1.1 - r.cover * .3) * air, .5 * air, 1);
      this.fadeSplat(a, dt);
    });
  }
  // Knocked out: a backwards tumble through the air, a landing in a burst of powder, then a slow fade.
  wipeout(a, k, f, i, dt) {
    const m = a.mesh, air = .8;
    if (!a.outTime) {
      a.outTime = 0; a.outFrom = { x: m.position.x, y: Math.max(-.4, m.position.y) };
      a.outDir = i === 0 ? -1 : i === 2 ? 1 : Math.random() < .5 ? -1 : 1;
    }
    const t = a.outTime += dt, u = Math.min(1, t / air), dir = a.outDir;
    this.world.pose(a, 3, dt);
    const angle = this.reduced ? 0 : -dir * (u * u * .4 + u * .6) * (Math.PI * 2 + 1.45);
    const settle = t > air ? Math.exp(-(t - air) * 7) * Math.abs(Math.sin((t - air) * 16)) * .12 : 0;
    const cx = a.outFrom.x + dir * u * 1.3, cy = a.outFrom.y * (1 - u) + Math.sin(u * Math.PI) * 1.05 - u * 1.0 + settle;
    // The sprite pivots at its boots, so shift it to spin about its middle.
    m.position.set(cx + Math.sin(angle) * 1.125, cy + 1.125 - Math.cos(angle) * 1.125, f.z - .82 - u * .8);
    m.rotation.set(0, 0, angle); m.scale.set(1, 1, 1);
    a.body.set(0, 0, 1, t < air ? 1.06 : 1);
    if (t >= air && !a.landed) {
      a.landed = true;
      const at = vec(cx, .15, m.position.z + .1);
      this.world.puff(at, { count: 22, speed: 2.4, size: .7, life: 1.2, up: 1.4 });
      this.world.chunk(at, { count: 9, speed: 2.8, up: 2.6 });
      if (!this.reduced) this.shake = Math.max(this.shake, .35);
      this.events.sound('thud');
    }
    a.mat.transparent = true; a.mat.opacity = Math.max(0, 1 - Math.max(0, t - 1.9) * 1.5);
    a.flash.value = Math.max(0, a.flash.value - dt * 4);
    m.visible = a.mat.opacity > 0; a.contact.visible = m.visible && t > air * .5;
    a.contact.position.set(cx, .02, m.position.z); a.contact.scale.set(1.5, .5, 1);
    this.fadeSplat(a, dt);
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
    if (e.type === 'windup') this.events.warn(names[i], i);
    else if (e.type === 'rebuild') {
      const res = f.restoreOne();
      if (res) {
        const col = res.column ?? 1, row = res.row ?? 2;
        this.world.puff(this.world.blockCenter(f, col, row), { count: 4, speed: .4, size: .3, life: .7 });
        this.events.rebuilt(names[i]);
      }
    } else if (e.type === 'throw') {
      const a = this.actors[i], rules = this.squad.rules;
      const start = vec(a.mesh.position.x - .42 * a.mesh.scale.x, a.mesh.position.y + 2.0, a.mesh.position.z + .2);
      const ducked = this.duck > .5;
      const err = () => (Math.random() * 2 - 1) * rules.aimError;
      let target;
      if (ducked && Math.random() < rules.duckAware) {
        // They saw you hide: pelt the wall in front of you.
        const wall = this.cover[this.lane + 1];
        target = vec(this.camera.position.x + err() * .6, .62 + Math.random() * .3, wall.z);
      } else target = vec(this.camera.position.x + err(), 1.45, this.distance);
      const shot = makeShot(start, target, 0, 0, rules.flight);
      shot.prev = { ...shot.start }; shot.mesh = this.ball(.13, false); shot.from = i;
      shot.lane = this.lane; shot.ducked = ducked;
      this.incoming.push(shot);
      this.events.rivalThrew(names[i]);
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
      if (!done) { this.place(shot, next); continue; }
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
        this.world.splatOn(a, (hit.point.x - a.mesh.position.x) * a.mesh.scale.x, (hit.point.y - a.mesh.position.y) / a.mesh.scale.y);
        this.world.burst(vec(at.x, at.y, at.z + .15), { power: 1.1, dir, ice: shot.ice });
        result = { kind: 'tag', counter: res.counter, moving, out: res.out, overTop: wasHiding && shot.apex > this.forts[b.index].height(1) + .6, rival: b.index };
        if (res.counter) this.squad.hold(1.2);
        if (res.out) { this.slow = this.squad.standing.length ? .45 : 1.1; this.events.rivalOut(names[b.index], b.index); }
        this.events.sound('tag');
      } else if (hit?.kind === 'ground') {
        this.world.burst(vec(at.x, .05, at.z), { power: .8, dir });
        this.events.sound('thud');
      }
      const info = this.events.landed(result);
      this.popup(at, result, info);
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
        const res = hit.fort.damage(hit.point.x, hit.point.y, 1);
        const at = vec(hit.point.x, hit.point.y, hit.fort.z - .2);
        this.world.burst(at, { power: 1.3, dir: vec(0, 0, -1) });
        for (const b of res.broken) this.world.chunk(this.world.blockCenter(hit.fort, b.column, b.row), { count: 6, size: .09, speed: 1.4 });
        this.shake = Math.max(this.shake, .45);
        this.events.incoming(res.broken.length ? 'breach' : 'blocked');
      } else if (hit?.kind === 'body') {
        this.shake = 1; this.hitSplat();
        const thrower = this.actors[shot.from]?.anim; if (thrower) thrower.cheer = 1.1;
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

  // ------------------------------------------------------------ render
  screen(world) {
    const p = world.clone().project(this.camera);
    return { x: (p.x + 1) * this.width / 2, y: (1 - p.y) * this.height / 2, behind: p.z > 1 };
  }
  render() {
    this.scene.updateMatrixWorld();
    this.renderer.render(this.scene, this.camera);
    this.drawOverlay();
  }
  drawOverlay() {
    const active = this.events.canAct();
    // Name tags
    this.squad.rivals.forEach((r, i) => {
      const tag = this.tags[i], a = this.actors[i], f = this.forts[i];
      const top = Math.max(a.mesh.position.y + 2.32, f.height(1) + .45);
      const p = this.screen(vec(a.mesh.position.x, top, a.mesh.position.z));
      tag.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) translate(-50%,-100%)';
      const state = r.out ? 'out' : r.winding ? 'windup' : r.exposed ? 'open' : 'cover';
      const key = state + r.hp;
      if (tag.dataset.key !== key) {
        tag.dataset.key = key; tag.dataset.state = state;
        tag.querySelector('.pips').innerHTML = Array.from({ length: r.rules.hp }, (_, k) => '<i class="' + (k < r.hp ? 'on' : '') + '"></i>').join('');
        tag.querySelector('small').textContent = state === 'windup' ? 'Winding up' : state === 'out' ? 'Out' : '';
      }
      tag.hidden = r.out && a.outTime > 1.8;
    });
    // Reticle
    const showReticle = active && this.pointer.active && this.duck < .35 && this.events.ammo() > 0 && !(this.pointer.type !== 'mouse' && !this.aim);
    this.reticle.hidden = !showReticle;
    if (showReticle) {
      const p = this.aimPoint();
      this.reticle.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
      const c = this.charge();
      this.reticle.style.setProperty('--charge', (c * 100).toFixed(1));
      this.reticle.dataset.mode = c > .55 ? 'lob' : c > .04 ? 'arc' : 'fast';
      this.reticle.classList.toggle('ice', this.iceArmed);
      this.reticle.querySelector('.reticle-label').textContent = c > .55 ? 'Lob' : c > .04 ? 'Arc' : '';
    }
    // Glove
    const hasBall = this.events.ammo() > 0;
    this.glove.hidden = !active || !hasBall;
    this.glove.style.setProperty('--charge', this.charge().toFixed(3));
    this.glove.style.setProperty('--duck', this.duck.toFixed(3));
    this.glove.classList.toggle('ice', this.iceArmed);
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
