// The yeti: a huge snow beast that charges across the court when a challenge problem is solved, smashing
// the rival walls it has picked out. A pot-bellied body under a deep white pelt that hangs with gravity and streams
// behind it as it runs; a sculpted, leathery face with a heavy brow, deep-set ice-blue eyes that blink, a
// broad nose and a mouth full of fangs; long arms that go up for an overhead slam.
import * as T from '../vendor/three.module.min.js';
import { reach } from './puppet.js';

const { clamp, lerp, smoothstep } = T.MathUtils;
const L = { hipY: 1.08, hip: .32, thigh: .52, shin: .5, ankle: .13, shoulderY: 1.02, shoulderX: .66, upper: .62, fore: .6, headY: 1.3, headZ: .26 };
const SPEED = 5.8, STRIDE = .76, SCALE = 1.3;
const HEAD = { rx: .31, ry: .34, rz: .31, scale: 1.3 };

function rand(seed) { let s = seed * 9301 + 49297; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const bell = (d, width) => Math.exp(-(d * d) / (width * width));
function canvas(size) { const c = document.createElement('canvas'); c.width = c.height = size; return [c, c.getContext('2d')]; }

// Long streaks, as a bump map, so the hide under the pelt reads as combed fur.
function furBump() {
  const [c, g] = canvas(128), r = rand(5);
  g.fillStyle = '#7c7c7c'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const x = r() * 128, y = r() * 128, len = 8 + r() * 22, tone = r() < .5 ? 30 : 225;
    g.strokeStyle = `rgba(${tone},${tone},${tone},.35)`; g.lineWidth = .8 + r() * 1.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 5, y + len); g.stroke();
  }
  const tex = new T.CanvasTexture(c); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(3, 2);
  return tex;
}
// Leathery skin: pores and fine creases.
function skinBump() {
  const [c, g] = canvas(256), r = rand(23);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const t = r() < .6 ? 40 : 200; g.fillStyle = `rgba(${t},${t},${t},.3)`; g.beginPath(); g.arc(r() * 256, r() * 256, .6 + r() * 1.6, 0, 7); g.fill(); }
  for (let i = 0; i < 160; i++) {
    const x = r() * 256, y = r() * 256; g.strokeStyle = 'rgba(20,20,20,.28)'; g.lineWidth = .7 + r();
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - .5) * 30, y + (r() - .5) * 14, x + (r() - .5) * 50, y + (r() - .5) * 16); g.stroke();
  }
  const tex = new T.CanvasTexture(c); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(5, 4);
  return tex;
}
// One lock of fur: dozens of fine hairs fanning up from a dense root, darker at the root, wispy at the tip.
function tuftTexture() {
  const [c, g] = canvas(256), r = rand(11);
  const hair = (root, tip, top, wide) => {
    const shade = g.createLinearGradient(0, 256, 0, top);
    shade.addColorStop(0, '#62769f'); shade.addColorStop(.35, '#b9c7e0'); shade.addColorStop(.75, '#ffffff');
    g.fillStyle = shade; g.beginPath();
    const bend = (tip - root) * .25 + (r() - .5) * 40;
    g.moveTo(root - wide, 258); g.quadraticCurveTo(root - wide * .7 + bend, 150, tip, top);
    g.quadraticCurveTo(root + wide * .7 + bend, 150, root + wide, 258); g.fill();
  };
  for (let i = 0; i < 16; i++) hair(80 + r() * 96, 30 + r() * 196, 90 + r() * 80, 14 + r() * 10);   // dense undercoat
  for (let i = 0; i < 70; i++) hair(70 + r() * 116, 10 + r() * 236, 4 + r() * 110, 2.2 + r() * 3);    // fine guard hairs
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
// An eye, unwrapped so the pupil sits at the pole: pupil, amber-ringed ice-blue iris, dark limbal ring, sclera.
function eyeTexture() {
  const [c, g] = canvas(128), r = rand(31);
  g.fillStyle = '#ece8df'; g.fillRect(0, 0, 128, 128);
  const veins = g.createLinearGradient(0, 30, 0, 128); veins.addColorStop(0, 'rgba(190,120,120,0)'); veins.addColorStop(1, 'rgba(170,90,90,.55)');
  g.fillStyle = veins; g.fillRect(0, 30, 128, 98);
  for (let x = 0; x < 128; x++) {
    const iris = g.createLinearGradient(0, 9, 0, 27), light = .75 + r() * .5;
    iris.addColorStop(0, `rgb(${235 * light | 0},${178 * light | 0},${80 * light | 0})`);
    iris.addColorStop(.3, `rgb(${120 * light | 0},${214 * light | 0},${246 * light | 0})`);
    iris.addColorStop(1, `rgb(${26 * light | 0},${96 * light | 0},${170 * light | 0})`);
    g.fillStyle = iris; g.fillRect(x, 9, 1, 18);
  }
  const ring = g.createLinearGradient(0, 23, 0, 31); ring.addColorStop(0, 'rgba(8,18,44,0)'); ring.addColorStop(.5, 'rgba(8,18,44,.95)'); ring.addColorStop(1, 'rgba(8,18,44,0)');
  g.fillStyle = ring; g.fillRect(0, 23, 128, 8);
  g.fillStyle = '#04060b'; g.fillRect(0, 0, 128, 10);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
// A curved strip of two crossed cards, root at the origin, so a lock has body from every side. Both carry
// the same normal (the surface normal once placed), so the pelt is lit like the form underneath.
function tuftCards() {
  const pos = [], uv = [], normal = [], index = [], rows = 4;
  [0, 1].forEach(turn => {
    const base = pos.length / 3;
    for (let j = 0; j <= rows; j++) for (const x of [-.5, .5]) { const y = j / rows; pos.push(turn ? 0 : x, y, turn ? x : 0); uv.push(x + .5, y); normal.push(0, 0, 1); }
    for (let j = 0; j < rows; j++) { const a = base + j * 2; index.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); geo.setIndex(index);
  return geo;
}
function limb(top, bottom, length) {
  const points = [];
  for (let i = 8; i >= 0; i--) { const a = i / 8 * Math.PI / 2; points.push(new T.Vector2(Math.max(.001, Math.cos(a) * bottom), -length - Math.sin(a) * bottom)); }
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; points.push(new T.Vector2(Math.max(.001, Math.cos(a) * top), Math.sin(a) * top)); }
  return new T.LatheGeometry(points, 18);
}
// Push the vertices of a geometry around and paint them. `shape(p, colour)` edits both in place.
function sculpt(geo, shape) {
  const pos = geo.attributes.position, colours = new Float32Array(pos.count * 3), p = new T.Vector3(), c = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i); c.set('#ffffff'); shape(p, c);
    pos.setXYZ(i, p.x, p.y, p.z); colours.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new T.BufferAttribute(colours, 3)); geo.computeVertexNormals();
  return geo;
}
const EYE = { x: .108, y: .04, z: .222, r: .05 }, MOUTH = -.168;
// The face, pressed into the front of the skull: brow ridge, eye sockets, nose with nostrils, muzzle,
// cheekbones, and a hollow behind the upper lip for the mouth.
function skull() {
  const hide = new T.Color('#363d52'), pale = new T.Color('#6a748e'), deep = new T.Color('#11141d'), lip = new T.Color('#191c28'), maw = new T.Color('#4a0f1b');
  return sculpt(new T.SphereGeometry(1, 128, 96).scale(HEAD.rx, HEAD.ry, HEAD.rz), (p, c) => {
    const front = smoothstep(p.z, .02, .16), x = p.x, ax = Math.abs(x), y = p.y;
    const browLine = .112 + ax * .16;                                  // lower in the middle: a scowl
    const brow = bell(y - browLine, .036) * bell(x, .23);
    const socket = bell(ax - EYE.x, .05) * bell(y - EYE.y, .038);
    const bridge = bell(x, .034) * bell(y - .03, .07);
    const snout = bell(x, .07) * bell(y + .05, .042);
    const muzzle = bell(x, .15) * bell(y + .125, .085);
    const cheek = bell(ax - .19, .065) * bell(y + .015, .055);
    const fold = bell(ax - (.07 - (y + .2) * .55), .013) * smoothstep(y, -.2, -.1) * (1 - smoothstep(y, -.05, 0));  // nose to mouth corner
    const furrow = bell(ax - .022, .008) * bell(y - .1, .04);         // creases between the brows
    const snarl = Math.sin(y * 260) * bell(x, .05) * bell(y - .015, .035);  // wrinkled bridge
    const philtrum = bell(x, .009) * smoothstep(y, MOUTH, MOUTH + .03) * (1 - smoothstep(y, -.1, -.085));
    const bags = bell(ax - EYE.x, .05) * bell(y - (EYE.y - .052), .012);
    const hollow = (1 - smoothstep(y, MOUTH - .035, MOUTH)) * bell(x, .19);
    p.z += front * (brow * .062 - socket * .05 + bridge * .028 + snout * .05 + muzzle * .088 + cheek * .032 - fold * .014 - furrow * .01 + snarl * .0035 - philtrum * .008 + bags * .008 - hollow * .17);
    p.y += front * brow * -.014;
    const mouthEdge = bell(y - (MOUTH + .006), .012) * bell(x, .2);
    c.copy(hide).lerp(pale, clamp(muzzle * .55 + brow * .6 + cheek * .55 + bags * .3, 0, 1)).lerp(deep, clamp(socket * 1.1 + fold * .7 + furrow * .6 + philtrum * .5, 0, 1))
      .lerp(lip, clamp(mouthEdge, 0, 1)).lerp(maw, clamp(hollow * 1.6, 0, 1));
  });
}
// A broad, wet nose with two deep nostrils.
function snout() {
  const skin = new T.Color('#191c27'), dark = new T.Color('#010102');
  return sculpt(new T.SphereGeometry(1, 48, 32).scale(.074, .043, .042), (p, c) => {
    const ax = Math.abs(p.x), front = smoothstep(p.z, -.005, .02);
    const nostril = bell(ax - .033, .019) * bell(p.y + .004, .014) * front;
    const wing = bell(ax - .05, .022) * bell(p.y + .008, .026);
    const groove = bell(p.x, .007) * (1 - smoothstep(p.y, -.02, .012)) * front;
    p.z += wing * .012 - nostril * .034 - groove * .007;
    p.y += bell(p.x, .03) * smoothstep(p.y, 0, .04) * -.008 - nostril * .003;   // flatter on top
    c.copy(skin).lerp(dark, clamp(nostril * 3 + groove * .5, 0, 1));
  });
}
// The lower jaw: a heavy chin with a flat floor for the tongue and a lip all round.
function jawbone() {
  const hide = new T.Color('#323849'), lip = new T.Color('#191c28'), maw = new T.Color('#4a0f1b');
  return sculpt(new T.SphereGeometry(1, 36, 24).scale(.19, .1, .165), (p, c) => {
    const rim = Math.hypot(p.x / .19, p.z / .165);
    if (p.y > 0) p.y = p.y * .18 - (1 - smoothstep(rim, .62, .84)) * .022;
    c.copy(hide).lerp(lip, smoothstep(p.y, -.03, 0)).lerp(maw, p.y > -.012 ? 1 - smoothstep(rim, .66, .84) : 0);
  }).translate(0, -.07, .17);
}

export class Yeti {
  constructor(own, env, { density = 1 } = {}) {
    const lit = (m, power = .7) => { if (env) { m.envMap = env; m.envMapIntensity = power; } return own(m); };
    const bump = own(skinBump());
    const under = lit(new T.MeshStandardMaterial({ color: '#8c9dbd', roughness: 1, bumpMap: own(furBump()), bumpScale: 5 }), .4);
    const skin = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: .58, bumpMap: bump, bumpScale: 4 }), .9);
    const hide = lit(new T.MeshStandardMaterial({ color: '#2b3144', roughness: .6, bumpMap: bump, bumpScale: 3 }), .8);
    const nose = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: .24, bumpMap: bump, bumpScale: 1.2 }), 1.3);
    const horn = lit(new T.MeshStandardMaterial({ color: '#57503f', roughness: .5, bumpMap: bump, bumpScale: 5 }));
    const maw = own(new T.MeshStandardMaterial({ color: '#4a0f1b', roughness: .5 }));
    const gum = lit(new T.MeshStandardMaterial({ color: '#8d3a4c', roughness: .28 }), 1);
    const tongue = lit(new T.MeshStandardMaterial({ color: '#b3495f', roughness: .32, bumpMap: bump, bumpScale: 1.5 }), 1);
    const tooth = lit(new T.MeshStandardMaterial({ color: '#ece1c4', roughness: .2, emissive: '#5d5747', emissiveIntensity: .22 }), 1.1);
    const claw = lit(new T.MeshStandardMaterial({ color: '#cfc7b4', roughness: .3 }), 1);
    const eyeMap = own(eyeTexture());
    const eye = lit(new T.MeshStandardMaterial({ map: eyeMap, roughness: .06, emissive: '#ffffff', emissiveMap: eyeMap, emissiveIntensity: .55 }), 1.6);
    const glint = own(new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
    // The pelt. Every lock is lit by the surface it grows from; in the vertex shader its tip sags under
    // gravity (whichever way the limb is pointing), trails behind the run and ripples in the wind.
    this.fur = { time: { value: 0 }, drag: { value: new T.Vector3() }, droop: { value: .5 } };
    const pelt = lit(new T.MeshStandardMaterial({ color: '#ffffff', map: own(tuftTexture()), alphaTest: .4, alphaToCoverage: true, side: T.DoubleSide, roughness: 1, emissive: '#7f90b4', emissiveIntensity: .15 }), .35);
    pelt.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { furTime: this.fur.time, furDrag: this.fur.drag, furDroop: this.fur.droop });
      shader.vertexShader = 'uniform float furTime; uniform vec3 furDrag; uniform float furDroop;\n' + shader.vertexShader.replace('#include <project_vertex>', `
        vec4 furWorld = modelMatrix * instanceMatrix * vec4( transformed, 1.0 );
        float furLength = length( ( modelMatrix * instanceMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
        float furTip = uv.y * uv.y * furLength;
        furWorld.y -= furTip * furDroop;
        furWorld.xyz += furDrag * furTip;
        furWorld.x += sin( furTime * 6.0 + furWorld.y * 5.0 + furWorld.z * 4.0 ) * furTip * 0.1;
        furWorld.z += cos( furTime * 4.7 + furWorld.x * 4.0 + furWorld.y * 3.0 ) * furTip * 0.08;
        vec4 mvPosition = viewMatrix * furWorld;
        gl_Position = projectionMatrix * mvPosition;`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize( vNormal );');
    };
    const tuftGeo = own(tuftCards());
    const r = rand(17), up = new T.Vector3(0, 1, 0), dummy = new T.Object3D(), dir = new T.Vector3(), tone = new T.Color(), tmp = new T.Vector3(), ax = new T.Vector3(), az = new T.Vector3(), basis = new T.Matrix4();
    const part = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(own(geo), mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
    const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    const ball = (rx, ry, rz, w = 22, h = 16) => new T.SphereGeometry(1, w, h).scale(rx, ry, rz);
    // Grow `count` locks over a surface. `place` fills a point and its outward normal, or returns false to
    // leave that spot bare. Locks lean along `lay` (down the body, or toward the hand or foot on a limb).
    const fall = new T.Vector3(0, -1, 0);
    const shag = (parent, count, place, size = 1, flow = .7, lean = .55, lay = fall) => {
      count = Math.round(count * 1.8 * density);
      const mesh = new T.InstancedMesh(tuftGeo, pelt, count), at = new T.Vector3(), normal = new T.Vector3();
      let n = 0;
      for (let tries = 0; n < count && tries < count * 4; tries++) {
        if (place(at, normal) === false) continue;
        dir.copy(normal).multiplyScalar(flow).addScaledVector(lay, lean).add(tmp.set(r() - .5, r() - .5, r() - .5).multiplyScalar(.4)).normalize();
        az.copy(normal).addScaledVector(dir, -normal.dot(dir));
        if (az.lengthSq() < 1e-4) az.set(dir.y, -dir.x, 0);
        az.normalize(); ax.crossVectors(dir, az);
        dummy.position.copy(at).addScaledVector(normal, -.03);
        dummy.quaternion.setFromRotationMatrix(basis.makeBasis(ax, dir, az));
        dummy.rotateY((r() - .5) * 1.2);
        const wide = size * .17 * (.8 + r() * .6);
        dummy.scale.set(wide, size * .22 * (.7 + r() * .8), wide);
        dummy.updateMatrix(); mesh.setMatrixAt(n, dummy.matrix);
        const lift = clamp(normal.y * .5 + .5, 0, 1), s = lerp(.5, 1, lift * .7 + r() * .3);
        mesh.setColorAt(n, tone.setRGB(s * lerp(.8, .97, s), s * lerp(.86, .98, s), Math.min(1, s * 1.06)));
        n++;
      }
      mesh.count = n; mesh.castShadow = false; mesh.frustumCulled = false; parent.add(mesh); return mesh;
    };
    const onBall = (rx, ry, rz, cx = 0, cy = 0, cz = 0, bare = null) => (at, n) => {
      do { n.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); } while (n.lengthSq() > 1 || n.lengthSq() < .05);
      n.normalize(); at.set(n.x * rx + cx, n.y * ry + cy, n.z * rz + cz);
      const keep = !bare || !bare(n, at);
      n.set(n.x / rx, n.y / ry, n.z / rz).normalize();
      return keep;
    };
    const onLimb = (top, bottom, length) => (at, n) => {
      const a = r() * Math.PI * 2, t = r(), radius = lerp(top, bottom, t); n.set(Math.cos(a), 0, Math.sin(a)); at.set(n.x * radius, -t * length, n.z * radius);
    };

    const root = this.root = new T.Group(); root.visible = false; root.scale.setScalar(SCALE);
    this.body = group(root); this.body.rotation.order = 'YXZ';
    // A great round belly under a broad chest and a hump of shoulder.
    part(this.body, ball(.68, .58, .6, 28, 20), under, 0, .22, .05);
    part(this.body, ball(.6, .54, .5, 28, 20), under, 0, .72, 0);
    part(this.body, ball(.46, .36, .4), under, 0, 1.02, -.16);
    shag(this.body, 900, onBall(.68, .58, .6, 0, .22, .05), 1.25);
    shag(this.body, 700, onBall(.6, .54, .5, 0, .72, 0), 1.25);
    shag(this.body, 260, onBall(.46, .36, .4, 0, 1.02, -.16, n => n.y < -.3), 1.3);

    // ---- head
    const head = this.head = group(this.body, 0, L.headY, L.headZ); head.rotation.order = 'YXZ'; head.scale.setScalar(HEAD.scale);
    part(head, skull(), skin);
    part(head, snout(), nose, 0, -.058, .376).rotation.x = .18;
    const bareFace = n => n.z > .3 && n.y < .4 && Math.abs(n.x) < .76;
    shag(head, 460, onBall(HEAD.rx, HEAD.ry, HEAD.rz, 0, 0, 0, bareFace), .95, .8, .9, new T.Vector3(0, -.5, -1));
    shag(head, 280, onBall(HEAD.rx, HEAD.ry, HEAD.rz, 0, 0, 0, n => !(n.z > .15 && n.y > .36 && n.y < .85)), 1.05, .8, .9, new T.Vector3(0, .8, -.8));   // forehead, swept up and back
    shag(head, 170, onBall(.29, .2, .27, 0, .2, -.03, n => n.y < .25 || n.z > .55), 1.4, .9, 1.1, new T.Vector3(0, .25, -1));                          // a wild thatch on top
    shag(head, 200, onBall(HEAD.rx, HEAD.ry, HEAD.rz, 0, 0, 0, n => !(n.z > .05 && n.z < .42 && n.y < .2)), 1.45, .7, 1, new T.Vector3(0, -.8, -.6));  // mane round the cheeks
    // Shaggy brows over the ridge, sweeping up and out.
    for (const side of [-1, 1]) shag(head, 34, (at, n) => { const t = r(); n.set(side * (.2 + t * .5), .75, .55).normalize(); at.set(side * (.03 + t * .2), .155 + t * .05 + r() * .02, .3 - t * .03); }, .5, .9, 1, new T.Vector3(side * .8, .7, -.2));
    // Eyes: deep-set, glossy, lit from within so they hold in shadow; lids that hood them and blink.
    this.lids = [];
    for (const side of [-1, 1]) {
      const socket = group(head, side * EYE.x, EYE.y, EYE.z);
      const globe = part(socket, new T.SphereGeometry(EYE.r, 24, 18).rotateX(Math.PI / 2), eye); globe.castShadow = false;
      globe.rotation.set(.1, -side * .1, 0);
      const spark = part(socket, new T.SphereGeometry(.0065, 8, 6), glint, -.013, .016, EYE.r - .003); spark.castShadow = false;
      const upper = part(socket, new T.SphereGeometry(EYE.r + .004, 20, 10, 0, Math.PI * 2, 0, .95), hide); upper.rotation.order = 'ZXY'; upper.rotation.z = -side * .3;
      const lower = part(socket, new T.SphereGeometry(EYE.r + .003, 20, 8, 0, Math.PI * 2, 0, .72), hide); lower.rotation.set(Math.PI - .34, 0, side * .1);
      this.lids.push(upper);
      // Horns sweep out of the fur and curl forward.
      const curve = [[.25, .15, -.03], [.43, .2, -.06], [.56, .33, -.02], [.6, .5, .08], [.54, .64, .2], [.44, .7, .3]].map(([x, y, z]) => new T.Vector3(side * x, y, z));
      for (let i = 0; i < curve.length - 1; i++) {
        const a = curve[i], b = curve[i + 1], len = a.distanceTo(b), wide = lerp(.085, .014, i / (curve.length - 1)), thin = lerp(.085, .014, (i + 1) / (curve.length - 1));
        const bone = i >= curve.length - 3 ? tooth : horn;
        const seg = part(head, new T.CylinderGeometry(thin, wide, len * 1.06, 12), bone, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
        seg.quaternion.setFromUnitVectors(up, tmp.subVectors(b, a).normalize());
        part(head, new T.SphereGeometry(wide * 1.02, 12, 8), bone, a.x, a.y, a.z);
        for (const t of [.25, .6, .95]) { const ring = part(head, new T.TorusGeometry(lerp(wide, thin, t) * 1.0, .006, 6, 14).rotateX(Math.PI / 2), bone, lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t)); ring.quaternion.copy(seg.quaternion); }
      }
    }
    // Upper jaw: gums and a row of teeth with long canines, set just behind the lip.
    const arc = (t, rx, rz, cz) => [Math.sin(t) * rx, cz + Math.cos(t) * rz];
    part(head, ball(.15, .1, .15), maw, 0, MOUTH - .02, .13);
    for (let i = 0; i < 9; i++) {
      const t = (i - 4) / 4 * 1.15, [x, z] = arc(t, .128, .125, .2), fang = i === 1 || i === 7, tall = fang ? .1 : .042 - Math.abs(i - 4) * .003;
      part(head, ball(.019, .012, .014, 10, 8), gum, x, MOUTH + .006, z - .002);
      const tip = part(head, fang ? new T.ConeGeometry(.021, tall, 8).rotateX(Math.PI) : new T.CapsuleGeometry(.0105, tall * .6, 3, 8), tooth, x, MOUTH - tall * .5 - (fang ? 0 : .004), z + .004);
      tip.rotation.y = t; if (fang) tip.rotation.x = -.12;
    }
    // Lower jaw, hinged at the back so it drops open for a roar.
    this.jaw = group(head, 0, -.15, .02);
    part(this.jaw, jawbone(), skin);
    part(this.jaw, ball(.105, .022, .12, 16, 10), tongue, 0, -.052, .15).rotation.x = -.08;
    for (let i = 0; i < 8; i++) {
      const t = (i - 3.5) / 3.5 * 1.05, [x, z] = arc(t, .13, .118, .19), fang = i === 1 || i === 6, tall = fang ? .07 : .034;
      part(this.jaw, ball(.019, .014, .015, 10, 8), gum, x, -.056, z);
      const tip = part(this.jaw, fang ? new T.ConeGeometry(.019, tall, 8) : new T.CapsuleGeometry(.0115, tall * .6, 3, 8), tooth, x, -.054 + tall * .5, z + .003);
      tip.rotation.y = t;
    }
    shag(this.jaw, 150, (at, n) => { const a = r() * Math.PI - Math.PI / 2, d = .6 + r() * .4; n.set(Math.sin(a) * .7, -.75, Math.cos(a) * .35).normalize(); at.set(Math.sin(a) * .17 * d, -.13 - r() * .03, .16 + Math.cos(a) * .13 * d); }, 1.25, .5, .9);
    this.mouth = group(head, 0, MOUTH - .03, .4);
    // Teeth, gums, lids and the like are too small to need shadows of their own; the skull and horns cast them.
    head.traverse(o => { if (o.isMesh && o.material !== skin && o.material !== horn) o.castShadow = false; });

    // ---- limbs: long shaggy arms ending in huge leathery hands, short thick legs
    this.arms = [-1, 1].map(side => {
      part(this.body, new T.SphereGeometry(.3, 16, 12), under, side * (L.shoulderX - .06), L.shoulderY, 0);
      shag(this.body, 170, onBall(.3, .3, .3, side * (L.shoulderX - .06), L.shoulderY, 0, n => n.y < -.2), 1.25);
      const upper = group(this.body, side * L.shoulderX, L.shoulderY, 0); upper.rotation.order = 'ZXY';
      part(upper, limb(.23, .2, L.upper), under); shag(upper, 230, onLimb(.23, .2, L.upper), 1.2, .8, .5);
      const fore = group(upper, 0, -L.upper, 0); part(fore, limb(.2, .22, L.fore), under); shag(fore, 260, onLimb(.2, .24, L.fore), 1.3, .8, .5);
      part(fore, ball(.19, .17, .12, 16, 12), hide, 0, -L.fore - .14, .02);
      for (let i = 0; i < 4; i++) {
        const finger = part(fore, new T.CapsuleGeometry(.042, .14, 4, 8), hide, (i - 1.5) * .095, -L.fore - .33, .03); finger.rotation.z = (i - 1.5) * -.2;
        part(fore, new T.ConeGeometry(.028, .085, 6).rotateX(Math.PI), claw, (i - 1.5) * .12, -L.fore - .465, .03);
      }
      const thumb = part(fore, new T.CapsuleGeometry(.042, .1, 4, 8), hide, -side * .2, -L.fore - .18, .05); thumb.rotation.z = -side * 1.1;
      return { side, upper, fore };
    });
    this.legs = [-1, 1].map(side => {
      const thigh = group(root); part(thigh, limb(.3, .23, L.thigh), under); shag(thigh, 240, onLimb(.3, .23, L.thigh), 1.25, .8, .5);
      const shin = group(thigh, 0, -L.thigh, 0); part(shin, limb(.21, .22, L.shin), under); shag(shin, 220, onLimb(.22, .25, L.shin), 1.3, .8, .5);
      const foot = group(root);
      part(foot, ball(.22, .12, .34, 16, 12), hide, 0, -.02, .14);
      shag(foot, 60, onBall(.2, .1, .2, 0, .05, 0, n => n.y < 0), 1, 1.1, .3);
      for (let i = 0; i < 3; i++) { part(foot, new T.SphereGeometry(.08, 10, 8), hide, (i - 1) * .14, -.05, .45); part(foot, new T.ConeGeometry(.026, .1, 6).rotateX(Math.PI / 2), claw, (i - 1) * .14, -.05, .55); }
      return { side, thigh, shin, foot };
    });
    this.hip = new T.Vector3(); this.ankle = new T.Vector3(); this.pole = new T.Vector3(0, 0, 1);
    this.k = { active: false };
  }
  get active() { return this.k.active; }
  // Charge from `from` to `to` along x, following depth(x), slamming each wall in `walls` ({ x, index }) on the way.
  start({ from, to, dir, walls, depth }) {
    this.k = { active: true, x: from, to, dir, walls: walls.map(({ x, index }) => ({ x, index, hit: false })), depth, phase: 0, t: 0, arm: .3, bow: .4, jaw: 0, look: 0, blink: 1.2, lid: 0 };
    this.root.visible = true;
    this.update(0);
  }
  // Advance one frame. Returns { steps: [x…], smash: wall index or -1, roar: 0–1, mouth: world point, done }.
  update(dt) {
    const k = this.k, out = { steps: [], smash: -1, done: false, x: k.x, z: 0, roar: 0, mouth: null };
    if (!k.active) return out;
    k.t += dt;
    // Distance to the next wall ahead (negative just after passing it).
    let d = 99;
    for (const w of k.walls) { const gap = (w.x - k.x) * k.dir; if (gap > -1.3 && gap < d) d = gap; }
    const weight = d > 3.2 ? 0 : d > 1 ? 1 - (d - 1) / 2.2 : d > -.4 ? 1 : Math.max(0, 1 - (-.4 - d) / .9);
    const fall = clamp((1 - d) / 1.2, 0, 1), slam = fall * fall, pace = 1 - .42 * weight;
    k.x += k.dir * SPEED * pace * dt;
    const before = k.phase;
    k.phase += SPEED * pace * dt * Math.PI / (2 * STRIDE * SCALE);
    for (const off of [0, Math.PI]) { const a = Math.floor((before + off + Math.PI / 2) / (Math.PI * 2)), b = Math.floor((k.phase + off + Math.PI / 2) / (Math.PI * 2)); if (b > a) out.steps.push(k.x); }
    for (const w of k.walls) if (!w.hit && (w.x - k.x) * k.dir < .9) { w.hit = true; out.smash = w.index; }
    const swing = Math.sin(k.phase), ease = 1 - Math.exp(-dt * 12);
    // Arms: a big loping swing while running, both hands thrown overhead and then down for the slam.
    const smashArm = lerp(3.0, .55, slam);
    k.arm = lerp(k.arm, weight, ease); k.look = lerp(k.look, weight > .5 ? .25 : 1, 1 - Math.exp(-dt * 5));
    const bob = Math.abs(Math.cos(k.phase)) * .13;
    const bow = lerp(.36 + Math.cos(k.phase * 2) * .05, lerp(-.14, .8, slam), k.arm);
    k.bow = lerp(k.bow, bow, 1 - Math.exp(-dt * 16));
    this.body.position.set(0, L.hipY - .08 + bob - .18 * slam * k.arm, 0);
    this.body.rotation.set(k.bow, swing * .16 * (1 - k.arm), Math.cos(k.phase) * .08);
    this.arms.forEach(arm => {
      const run = .3 - arm.side * swing * .95;
      arm.upper.rotation.set(-lerp(run, smashArm, k.arm), 0, arm.side * lerp(.42, .28, k.arm));
      arm.fore.rotation.x = -lerp(.6 + Math.max(0, -arm.side * swing) * .6, .25 + .5 * (1 - slam), k.arm);
    });
    // Head turns to stare at you between walls; the jaw drops in a roar on entry and at every slam.
    const roar = Math.max(k.t < 1.1 ? Math.sin(Math.min(1, k.t / .25) * Math.PI / 2) * (1 - Math.max(0, k.t - .8) / .3) : 0, weight * .9, .16 + Math.sin(k.phase * 2) * .1);
    k.jaw = lerp(k.jaw, roar, 1 - Math.exp(-dt * 14));
    this.jaw.rotation.x = k.jaw * .62;
    this.head.rotation.set(-k.bow * .8 + .02 - k.jaw * .12, -k.dir * 1.05 * k.look, Math.sin(k.phase * 2) * .07);
    // Lids: hooded, narrowing in a roar, with a quick blink now and then.
    k.blink -= dt; if (k.blink < -.14) k.blink = 1.1 + Math.random() * 1.6;
    const shut = k.blink < 0 ? Math.sin(-k.blink / .14 * Math.PI) : 0;
    k.lid = lerp(k.lid, Math.max(shut, k.jaw * .3), 1 - Math.exp(-dt * 40));
    for (const lid of this.lids) lid.rotation.x = lerp(.2, 1.15, k.lid);
    // Fur trails behind the run and bounces with each stride.
    this.fur.time.value += dt;
    this.fur.drag.value.set(-k.dir * .34 * pace, Math.sin(k.phase * 2) * .14 + slam * k.arm * .3, 0);
    this.body.updateMatrix();
    this.legs.forEach(leg => {
      const phase = k.phase + (leg.side < 0 ? 0 : Math.PI);
      this.hip.set(leg.side * L.hip, -.05, 0).applyMatrix4(this.body.matrix);
      this.ankle.set(leg.side * .4, L.ankle + Math.max(0, Math.cos(phase)) * .42, Math.sin(phase) * STRIDE + .12);
      reach(leg.thigh, leg.shin, this.hip, this.ankle, this.pole, L.thigh, L.shin);
      leg.foot.position.copy(this.ankle);
      leg.foot.rotation.set(Math.max(0, Math.cos(phase)) * (Math.sin(phase) > 0 ? -.5 : .7), 0, 0);
    });
    out.x = k.x; out.z = k.depth(k.x); out.roar = k.jaw;
    this.root.position.set(k.x, 0, out.z);
    this.root.rotation.y = k.dir * (Math.PI / 2 - .42);
    this.root.updateMatrixWorld(true);
    out.mouth = this.mouth.getWorldPosition(new T.Vector3());
    if ((k.to - k.x) * k.dir <= 0) { k.active = false; this.root.visible = false; out.done = true; }
    return out;
  }
}
