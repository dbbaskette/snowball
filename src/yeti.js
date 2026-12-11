// The yeti: a huge shaggy 3D creature that charges across the court when a challenge problem is solved,
// smashing every rival wall it passes. Built from rounded forms covered in hanging tufts of fur, with a loping
// run and an overhead double-fisted slam timed to each wall.
import * as T from '../vendor/three.module.min.js';
import { reach } from './puppet.js';

const { clamp, lerp } = T.MathUtils;
const L = { hipY: 1.12, hip: .3, thigh: .56, shin: .54, ankle: .13, shoulderY: .98, shoulderX: .6, upper: .62, fore: .58, headY: 1.2, headZ: .2 };
const SPEED = 5.8, STRIDE = .78, SCALE = 1.28;

function rand(seed) { let s = seed * 9301 + 49297; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
// Long streaks, as a bump map, so the big forms read as combed fur rather than plastic.
function furBump() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = rand(5);
  g.fillStyle = '#7c7c7c'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const x = r() * 128, y = r() * 128, len = 8 + r() * 22, tone = r() < .5 ? 30 : 225;
    g.strokeStyle = `rgba(${tone},${tone},${tone},.35)`; g.lineWidth = .8 + r() * 1.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 5, y + len); g.stroke();
  }
  const tex = new T.CanvasTexture(c); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(3, 2);
  return tex;
}
function limb(radius, length) { return new T.CapsuleGeometry(radius, length, 6, 16).translate(0, -length / 2, 0); }

export class Yeti {
  constructor(own, env) {
    const bump = own(furBump());
    const lit = m => { if (env) { m.envMap = env; m.envMapIntensity = .8; } return own(m); };
    const fur = lit(new T.MeshPhysicalMaterial({ color: '#edf2f9', roughness: 1, sheen: 1, sheenRoughness: .55, sheenColor: new T.Color('#ffffff'), bumpMap: bump, bumpScale: 5 }));
    const tuftMat = lit(new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }));
    const skin = lit(new T.MeshStandardMaterial({ color: '#3a465e', roughness: .65 }));
    const dark = lit(new T.MeshStandardMaterial({ color: '#1d2433', roughness: .8 }));
    const maw = own(new T.MeshStandardMaterial({ color: '#3b0d18', roughness: .6 }));
    const tooth = lit(new T.MeshStandardMaterial({ color: '#f7f1e2', roughness: .35 }));
    const eye = own(new T.MeshBasicMaterial({ color: '#b9f3ff', toneMapped: false }));
    this.mats = [fur, tuftMat, skin, dark, maw, tooth, eye];
    const tuftGeo = own(new T.ConeGeometry(.075, .2, 5).translate(0, .08, 0));
    const r = rand(17), up = new T.Vector3(0, 1, 0), down = new T.Vector3(0, -.8, 0), dummy = new T.Object3D(), dir = new T.Vector3(), tone = new T.Color();
    const part = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(own(geo), mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
    const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    // Scatter hanging tufts over a surface. `place` fills a point and its outward normal.
    const shag = (parent, count, place, size = 1) => {
      const mesh = new T.InstancedMesh(tuftGeo, tuftMat, count), at = new T.Vector3(), normal = new T.Vector3();
      for (let i = 0; i < count; i++) {
        place(at, normal);
        dir.copy(normal).multiplyScalar(.45).add(down).normalize();
        dummy.position.copy(at).addScaledVector(normal, -.05);
        dummy.quaternion.setFromUnitVectors(up, dir);
        dummy.scale.set(size * (.8 + r() * .9), size * (.7 + r() * 1.1), size * (.8 + r() * .9));
        dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
        const shade = .8 + r() * .2; mesh.setColorAt(i, tone.setRGB(shade * .95, shade * .98, shade * 1.03));
      }
      mesh.castShadow = false; parent.add(mesh); return mesh;
    };
    const onBall = (rx, ry, rz, cy = 0, cz = 0, front = -1) => (at, n) => {
      do { n.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); } while (n.lengthSq() > 1 || n.lengthSq() < .05 || (front > -1 && n.z / n.length() > front && Math.abs(n.y / n.length()) < .55));
      n.normalize(); at.set(n.x * rx, n.y * ry + cy, n.z * rz + cz);
      n.set(n.x / rx, n.y / ry, n.z / rz).normalize();
    };
    const onLimb = (radius, length) => (at, n) => {
      const a = r() * Math.PI * 2; n.set(Math.cos(a), 0, Math.sin(a)); at.set(n.x * radius, -r() * length, n.z * radius);
    };

    const root = this.root = new T.Group(); root.visible = false; root.scale.setScalar(SCALE);
    this.body = group(root); this.body.rotation.order = 'YXZ';
    part(this.body, new T.SphereGeometry(1, 28, 20).scale(.58, .7, .52), fur, 0, .5, 0);
    part(this.body, new T.SphereGeometry(1, 20, 14).scale(.5, .4, .46), fur, 0, .06, 0);
    shag(this.body, 300, onBall(.58, .7, .52, .5), 1.25);
    shag(this.body, 90, onBall(.5, .4, .46, .06), 1.1);
    // Head: set low between the shoulders, heavy brow, glowing eyes, a mouth that opens to roar.
    this.head = group(this.body, 0, L.headY, L.headZ); this.head.rotation.order = 'YXZ';
    part(this.head, new T.SphereGeometry(1, 24, 18).scale(.31, .3, .3), fur);
    shag(this.head, 130, onBall(.31, .3, .3, 0, 0, .35), .9);
    part(this.head, new T.SphereGeometry(1, 20, 14).scale(.2, .2, .12), skin, 0, -.02, .22);
    part(this.head, new T.SphereGeometry(1, 16, 10).scale(.25, .075, .1), fur, 0, .1, .26);
    part(this.head, new T.SphereGeometry(1, 12, 10).scale(.05, .04, .04), dark, 0, -.02, .335);
    for (const side of [-1, 1]) part(this.head, new T.SphereGeometry(.036, 12, 10), eye, side * .088, .04, .305);
    part(this.head, new T.SphereGeometry(1, 16, 12).scale(.115, .05, .06), maw, 0, -.1, .285);
    for (const x of [-.07, -.025, .025, .07]) part(this.head, new T.ConeGeometry(.016, .05, 6).rotateX(Math.PI), tooth, x, -.105, .335);
    this.jaw = group(this.head, 0, -.1, .2);
    part(this.jaw, new T.SphereGeometry(1, 16, 12).scale(.15, .07, .13), skin, 0, -.035, .06);
    part(this.jaw, new T.SphereGeometry(1, 14, 10).scale(.105, .03, .08), maw, 0, -.005, .075);
    for (const x of [-.075, .075]) part(this.jaw, new T.ConeGeometry(.022, .085, 6), tooth, x, .03, .13);
    shag(this.jaw, 26, (at, n) => { const a = Math.PI + r() * Math.PI; n.set(Math.cos(a) * .6, -.8, Math.abs(Math.sin(a)) * .4).normalize(); at.set(Math.cos(a) * .14, -.07, .06 + Math.sin(a) * -.1); }, .7);
    // Long arms that hang past the knees.
    this.arms = [-1, 1].map(side => {
      part(this.body, new T.SphereGeometry(.27, 16, 12), fur, side * (L.shoulderX - .05), L.shoulderY, 0);
      const upper = group(this.body, side * L.shoulderX, L.shoulderY, 0); upper.rotation.order = 'ZXY';
      part(upper, limb(.21, L.upper), fur); shag(upper, 60, onLimb(.21, L.upper), 1.1);
      const fore = group(upper, 0, -L.upper, 0); part(fore, limb(.19, L.fore), fur); shag(fore, 60, onLimb(.19, L.fore), 1.1);
      part(fore, new T.SphereGeometry(1, 16, 12).scale(.2, .22, .19), skin, 0, -L.fore - .13, 0);
      for (let i = 0; i < 4; i++) part(fore, new T.ConeGeometry(.03, .14, 6).rotateX(Math.PI), tooth, (i - 1.5) * .09, -L.fore - .34, .06);
      return { side, upper, fore };
    });
    this.legs = [-1, 1].map(side => {
      const thigh = group(root); part(thigh, limb(.26, L.thigh), fur); shag(thigh, 70, onLimb(.26, L.thigh), 1.15);
      const shin = group(thigh, 0, -L.thigh, 0); part(shin, limb(.2, L.shin), fur); shag(shin, 55, onLimb(.2, L.shin), 1.05);
      const foot = group(root);
      part(foot, new T.SphereGeometry(1, 16, 12).scale(.21, .13, .36), fur, 0, -.01, .13);
      shag(foot, 30, onBall(.21, .13, .36, -.01, .13), .7);
      for (let i = 0; i < 3; i++) part(foot, new T.SphereGeometry(.07, 10, 8), skin, (i - 1) * .12, -.06, .45);
      return { side, thigh, shin, foot };
    });
    this.hip = new T.Vector3(); this.ankle = new T.Vector3(); this.pole = new T.Vector3(0, 0, 1);
    this.k = { active: false };
  }
  get active() { return this.k.active; }
  // Charge from `from` to `to` along x, following depth(x), slamming each wall in `walls` on the way.
  start({ from, to, dir, walls, depth }) {
    this.k = { active: true, x: from, to, dir, walls: walls.map((x, index) => ({ x, index, hit: false })), depth, phase: 0, t: 0, arm: .3, bow: .4, jaw: 0, look: 0 };
    this.root.visible = true;
    this.update(0);
  }
  // Advance one frame. Returns { steps: [x…], smash: wall index or -1, roar, done }.
  update(dt) {
    const k = this.k, out = { steps: [], smash: -1, done: false, x: k.x, z: 0 };
    if (!k.active) return out;
    k.t += dt;
    // Distance to the next wall ahead (negative just after passing it).
    let d = 99;
    for (const w of k.walls) { const gap = (w.x - k.x) * k.dir; if (gap > -1.3 && gap < d) d = gap; }
    const weight = d > 3.2 ? 0 : d > 1 ? 1 - (d - 1) / 2.2 : d > -.4 ? 1 : Math.max(0, 1 - (-.4 - d) / .9);
    const fall = clamp((1 - d) / 1.2, 0, 1), slam = fall * fall;
    k.x += k.dir * SPEED * (1 - .42 * weight) * dt;
    const before = k.phase;
    k.phase += SPEED * (1 - .42 * weight) * dt * Math.PI / (2 * STRIDE * SCALE);
    for (const off of [0, Math.PI]) { const a = Math.floor((before + off + Math.PI / 2) / (Math.PI * 2)), b = Math.floor((k.phase + off + Math.PI / 2) / (Math.PI * 2)); if (b > a) out.steps.push(k.x); }
    for (const w of k.walls) if (!w.hit && (w.x - k.x) * k.dir < .9) { w.hit = true; out.smash = w.index; }
    const swing = Math.sin(k.phase), ease = 1 - Math.exp(-dt * 12);
    // Arms: loping swing while running, both fists overhead and then down for the slam.
    const smashArm = lerp(3.0, .55, slam);
    k.arm = lerp(k.arm, weight, ease); k.look = lerp(k.look, weight > .5 ? 0 : 1, 1 - Math.exp(-dt * 5));
    const bob = Math.abs(Math.cos(k.phase)) * .12;
    const bow = lerp(.42 + Math.cos(k.phase * 2) * .05, lerp(-.1, .8, slam), k.arm);
    k.bow = lerp(k.bow, bow, 1 - Math.exp(-dt * 16));
    this.body.position.set(0, L.hipY - .1 + bob - .18 * slam * k.arm, 0);
    this.body.rotation.set(k.bow, swing * .12 * (1 - k.arm), Math.cos(k.phase) * .05);
    this.arms.forEach(arm => {
      const run = .25 - arm.side * swing * .85;
      arm.upper.rotation.set(-lerp(run, smashArm, k.arm), 0, arm.side * lerp(.28, .22, k.arm));
      arm.fore.rotation.x = -lerp(.55 + Math.max(0, -arm.side * swing) * .5, .25 + .5 * (1 - slam), k.arm);
    });
    // Head turns to glare at you between walls; jaw drops in a roar on entry and at every slam.
    const roar = Math.max(k.t < 1 ? Math.sin(Math.min(1, k.t / .25) * Math.PI / 2) * (1 - Math.max(0, k.t - .7) / .3) : 0, weight * .9);
    k.jaw = lerp(k.jaw, roar, 1 - Math.exp(-dt * 14));
    this.jaw.rotation.x = k.jaw * .7; this.jaw.position.y = -.1 - k.jaw * .03;
    this.head.rotation.set(-k.bow * .7 + .1, -k.dir * .95 * k.look, Math.sin(k.phase * 2) * .04);
    this.body.updateMatrix();
    this.legs.forEach(leg => {
      const phase = k.phase + (leg.side < 0 ? 0 : Math.PI);
      this.hip.set(leg.side * L.hip, -.05, 0).applyMatrix4(this.body.matrix);
      this.ankle.set(leg.side * .34, L.ankle + Math.max(0, Math.cos(phase)) * .42, Math.sin(phase) * STRIDE + .12);
      reach(leg.thigh, leg.shin, this.hip, this.ankle, this.pole, L.thigh, L.shin);
      leg.foot.position.copy(this.ankle);
      leg.foot.rotation.set(Math.max(0, Math.cos(phase)) * (Math.sin(phase) > 0 ? -.5 : .7), 0, 0);
    });
    out.x = k.x; out.z = k.depth(k.x); out.roar = k.jaw;
    this.root.position.set(k.x, 0, out.z);
    this.root.rotation.y = k.dir * (Math.PI / 2 - .32);
    if ((k.to - k.x) * k.dir <= 0) { k.active = false; this.root.visible = false; out.done = true; }
    return out;
  }
}
