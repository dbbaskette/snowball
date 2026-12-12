// Rival athletes as jointed 3D figures: padded jacket, snow pants, mitts and boots built from rounded forms,
// lit by the scene's own sun and sky, under a modelled helmet, goggles, hair and hood, with each athlete's own
// photographed face on the head.
// Joints are driven by damped springs toward the pose each moment calls for, and the legs are solved so the
// boots stay planted on the snow.
import * as T from '../vendor/three.module.min.js';

const TAU = Math.PI * 2;
const SCALE = 1.06;
const { clamp, lerp } = T.MathUtils;
// Joint-to-joint lengths in metres for an eleven-year-old in winter gear.
export const LEN = { hip: .105, thigh: .37, shin: .37, ankle: .1, waist: .1, shoulderY: .3, shoulderX: .19, neck: .385, upper: .26, fore: .24, hand: .1, headY: .15, headR: [.103, .12, .112] };
export const outfits = [
  { jacket: '#c2511c', panel: '#2a2b31', pants: '#202125', glove: '#141518', boot: '#33343a', gaiter: '#1d1e22' },
  { jacket: '#1f6f6a', panel: '#1b2741', pants: '#a58652', glove: '#16171b', boot: '#3a3b40', gaiter: '#20242c' },
  { jacket: '#9c2b28', panel: '#56191d', pants: '#3a4050', glove: '#15161a', boot: '#34353b', gaiter: '#22252d' }
];

// ------------------------------------------------------------ surfaces
function sheet(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function rand(seed) { let s = seed * 9301 + 49297; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
// Fine weave and soft creases, shared by every fabric as a bump map.
export function fabricBump(seed = 3) {
  const [c, g] = sheet(128, 128), r = rand(seed);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 26; i++) {
    const x = r() * 128, y = r() * 128, len = 20 + r() * 50, tone = r() < .5 ? 60 : 190;
    g.strokeStyle = `rgba(${tone},${tone},${tone},.4)`; g.lineWidth = 3 + r() * 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len * .5, y + (r() - .5) * 26, x + len, y + (r() - .5) * 18); g.stroke();
  }
  const img = g.getImageData(0, 0, 128, 128), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - .5) * 34; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  const tex = new T.CanvasTexture(c); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(2, 2);
  return tex;
}
// The jacket body, unwrapped: the zip runs down the front where the two edges meet.
function jacketSkin(o) {
  const [c, g] = sheet(256, 256);
  g.fillStyle = o.jacket; g.fillRect(0, 0, 256, 256);
  g.fillStyle = o.panel;
  for (const x of [64, 192]) { g.beginPath(); g.moveTo(x - 30, 256); g.lineTo(x - 20, 70); g.lineTo(x + 20, 70); g.lineTo(x + 30, 256); g.fill(); }
  g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 0); g.lineTo(256, 62); g.quadraticCurveTo(192, 96, 128, 78); g.quadraticCurveTo(64, 96, 0, 62); g.fill();
  const shade = g.createLinearGradient(0, 0, 0, 256); shade.addColorStop(0, 'rgba(255,255,255,.05)'); shade.addColorStop(.55, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,10,.3)');
  g.fillStyle = shade; g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(8,9,14,.85)'; g.fillRect(0, 0, 3, 256); g.fillRect(253, 0, 3, 256);          // zip
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 244, 256, 12);                                      // hem
  g.strokeStyle = 'rgba(6,7,12,.6)'; g.lineWidth = 2.5;
  for (const [x, dx] of [[24, 12], [232, -12]]) { g.beginPath(); g.moveTo(x, 150); g.lineTo(x + dx, 196); g.stroke(); }
  g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 64); g.quadraticCurveTo(64, 98, 128, 80); g.quadraticCurveTo(192, 98, 256, 64); g.stroke();
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = T.RepeatWrapping;
  return tex;
}
// Snow pants pick up a dusting of snow below the knee.
function shinSkin(color, seed) {
  const [c, g] = sheet(64, 128), r = rand(seed);
  g.fillStyle = color; g.fillRect(0, 0, 64, 128);
  const dark = g.createLinearGradient(0, 0, 0, 128); dark.addColorStop(0, 'rgba(0,0,0,0)'); dark.addColorStop(1, 'rgba(0,0,8,.22)');
  g.fillStyle = dark; g.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 90; i++) {
    const y = 128 - Math.pow(r(), 2.6) * 70;
    g.fillStyle = `rgba(240,245,255,${.2 + r() * .5})`; g.beginPath(); g.arc(r() * 64, y, .4 + r() * 1.3, 0, TAU); g.fill();
  }
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = T.RepeatWrapping;
  return tex;
}
// What the ready-pose photograph gives each athlete: their own face (from under the goggles to the chin,
// feathered into their skin tone so it sits on a modelled head), and the colours of their helmet and gaiter.
function faceSkin(image, column) {
  const size = 512, [cell, sg] = sheet(size, size);
  sg.drawImage(image, column * size, 0, size, size, 0, 0, size, size);
  let y0 = 8, cx = size / 2, hw = 90, top = [40, 40, 46], low = [30, 32, 38], skin = [212, 160, 132];
  try {
    const a = sg.getImageData(0, 0, size, size).data;
    const solid = (x, y) => a[(y * size + x) * 4 + 3] > 128;
    const count = y => { let n = 0; for (let x = 0; x < size; x++) n += solid(x, y); return n; };
    y0 = 0; while (y0 < size / 2 && count(y0) < 8) y0++;
    let lo = size, hi = 0;
    for (let y = y0 + 10; y < y0 + 52; y++) for (let x = 0; x < size; x++) if (solid(x, y)) { if (x < lo) lo = x; if (x > hi) hi = x; }
    if (hi > lo) { cx = (lo + hi) / 2; hw = clamp(hi - lo, 70, 130); }
    const pick = (x, y) => { let n = 0; const sum = [0, 0, 0]; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const k = ((Math.round(y) + j) * size + Math.round(x) + i) * 4; if (a[k + 3] > 200) { sum[0] += a[k]; sum[1] += a[k + 1]; sum[2] += a[k + 2]; n++; } } return n ? sum.map(v => v / n) : null; };
    top = pick(cx, y0 + 16) || top;
    low = pick(cx, y0 + hw * 1.58) || low;
    skin = pick(cx + hw * .04, y0 + hw * 1.07) || skin;
  } catch { /* A canvas that cannot be read keeps the defaults, which are close. */ }
  const css = v => `rgb(${v.map(Math.round).join(',')})`, n = 128;
  const [f, fg] = sheet(n, n), [c, g] = sheet(n, n);
  fg.imageSmoothingQuality = 'high';
  fg.drawImage(cell, cx + hw * (.04 - FACE.w / 2), y0 + hw * FACE.top, hw * FACE.w, hw * FACE.h, 0, 0, n, n);
  const fade = fg.createRadialGradient(n / 2, n * .47, n * .27, n / 2, n * .47, n * .52);
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  fg.globalCompositeOperation = 'destination-in'; fg.fillStyle = fade; fg.fillRect(0, 0, n, n);
  g.fillStyle = css(skin); g.fillRect(0, 0, n, n); g.drawImage(f, 0, 0);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const tone = v => new T.Color().setRGB(v[0] / 255, v[1] / 255, v[2] / 255, T.SRGBColorSpace);
  return { tex, top: tone(top), low: tone(low), skin: tone(skin) };
}
// A mirrored goggle lens: sky above, a ridge line across the middle, and a streak of glare.
function lensSkin([light, mid, deep]) {
  const [c, g] = sheet(128, 64);
  g.beginPath();
  g.moveTo(14, 5); g.lineTo(114, 5); g.quadraticCurveTo(126, 7, 125, 24); g.quadraticCurveTo(123, 50, 100, 58);
  g.quadraticCurveTo(80, 62, 72, 46); g.quadraticCurveTo(64, 38, 56, 46); g.quadraticCurveTo(48, 62, 28, 58);
  g.quadraticCurveTo(5, 50, 3, 24); g.quadraticCurveTo(2, 7, 14, 5); g.closePath(); g.clip();
  const sky = g.createLinearGradient(0, 0, 0, 64); sky.addColorStop(0, light); sky.addColorStop(.5, mid); sky.addColorStop(1, deep);
  g.fillStyle = sky; g.fillRect(0, 0, 128, 64);
  g.fillStyle = 'rgba(255,255,255,.26)'; g.beginPath(); g.moveTo(0, 36);
  for (const [x, y] of [[18, 28], [34, 34], [52, 22], [70, 33], [88, 25], [108, 34], [128, 29]]) g.lineTo(x, y);
  g.lineTo(128, 40); g.lineTo(0, 42); g.fill();
  g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(20, 6); g.lineTo(44, 6); g.lineTo(26, 30); g.lineTo(10, 30); g.fill();
  g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(52, 6); g.lineTo(60, 6); g.lineTo(42, 30); g.lineTo(36, 30); g.fill();
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// ------------------------------------------------------------ shapes
// A limb that hangs down from its joint: rounded at both ends so neighbouring segments blend at the joint.
function limb(radius, length, squash = 1) {
  const geo = new T.CapsuleGeometry(radius, length, 6, 14);
  geo.translate(0, -length / 2, 0); geo.scale(1, 1, squash);
  return geo;
}
// The same, narrowing toward the far end.
function taper(top, bottom, length) {
  const points = [];
  for (let i = 8; i >= 0; i--) { const a = i / 8 * Math.PI / 2; points.push(new T.Vector2(Math.max(.001, Math.cos(a) * bottom), -length - Math.sin(a) * bottom)); }
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; points.push(new T.Vector2(Math.max(.001, Math.cos(a) * top), Math.sin(a) * top)); }
  return new T.LatheGeometry(points, 16);
}
// ------------------------------------------------------------ head
// The head is built the way the athletes are dressed in their photographs: a modelled head with the athlete's
// own face on the front, a hard-shell helmet with ear pads over it, mirrored goggles pushed up on the brow with
// their strap round the helmet, hair showing underneath, and a gaiter and bunched hood at the neck.
// Sizes are metres; the helmeted head is about a sixth of the athlete's height.
const HEAD = { skull: [.078, .1, .088], shell: [.103, .098, .112], shellAt: [0, .022, -.008], goggle: .036, scale: 1.08 };
// Where the face sits in the photograph, in helmet-widths from the helmet's top and centre, and on the head.
const FACE = { w: .72, top: .78, h: .64, wide: .148, crown: .043, tall: .132 };
const LENS = [['#ffd98a', '#f0641e', '#6e1408'], ['#a8f1ff', '#2a86e6', '#1b2c8c'], ['#ffc8f0', '#dc3f9f', '#52187a']];
const HAIR = ['#3d2a1e', '#5c3520', '#1c1517'];
function skull() {
  const [rx, ry, rz] = HEAD.skull, geo = new T.SphereGeometry(1, 36, 28), p = geo.attributes.position, uv = geo.attributes.uv;
  const bell = (x, y, cx, cy, s) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * s * s));
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    x *= 1 - T.MathUtils.smoothstep(-y, .15, .95) * .24;                                   // narrowing to the chin
    if (z > 0) z *= 1 + bell(x, y, 0, -.14, .15) * .16 + bell(x, y, 0, -.76, .2) * .06;     // nose and chin
    p.setXYZ(i, x * rx, y * ry, z * rz);
    // The photograph goes straight onto the front; everything else is plain skin.
    if (z > 0) uv.setXY(i, .5 + x * rx / FACE.wide, 1 - (FACE.crown - y * ry) / FACE.tall); else uv.setXY(i, 0, 0);
  }
  geo.computeVertexNormals();
  return geo;
}
function shell(color) {
  const [rx, ry, rz] = HEAD.shell, geo = new T.SphereGeometry(1, 44, 30), p = geo.attributes.position, ss = T.MathUtils.smoothstep;
  const colors = new Float32Array(p.count * 3), liner = new T.Color('#121317');
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const az = Math.atan2(x, z), a = Math.abs(az);
    // The rim runs at brow height across the face, down over the ears, and up a little at the nape.
    const rim = lerp(lerp(.3, -.72, ss(a, .62, 1)), -.42, ss(a, 1.9, 2.5)), under = rim - y;
    if (under > 0) {
      // Everything below the rim folds back inside, which gives the shell its edge and dark lining.
      const ring = Math.sqrt(1 - rim * rim) * (1 - Math.min(.3, under * .6));
      x = Math.sin(az) * ring; z = Math.cos(az) * ring; y = rim - Math.min(.25, under * .3);
    }
    (under > 0 ? liner : color).toArray(colors, i * 3);
    p.setXYZ(i, x * rx, y * ry, z * rz);
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}
// A band wrapped round the front of the head: the goggle lens and its frame.
function band(spread, half, radii) {
  return new T.SphereGeometry(1, 24, 6, Math.PI / 2 - spread, spread * 2, Math.PI / 2 - half, half * 2).scale(...radii);
}
// Turn a shape's faces the other way out.
const flip = geo => { const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t; } return geo; };
const blob = (x, y, z, segments = 10) => new T.SphereGeometry(1, segments, Math.max(6, segments - 2)).scale(x, y, z);
// Every piece of the head and neck: [shape, material, x, y, z, tilt]. Head pieces turn with the head; the rest
// ride on the shoulders.
function headParts(index, face, own) {
  const y = LEN.headY, [sx, sy, sz] = HEAD.shellAt, gy = y + HEAD.goggle, geo = {}, head = [], neck = [];
  const add = (list, name, shape, mat, x = 0, py = 0, z = 0, tilt = 0) => { geo[name] = geo[name] || own(shape()); list.push([geo[name], mat, x, py, z, tilt]); };
  add(head, 'skull', skull, 'face', 0, y, 0);
  add(head, 'shell', () => shell(face.top), 'helmet', sx, y + sy, sz);
  add(head, 'strap', () => new T.TorusGeometry(1, .04, 6, 36).rotateX(Math.PI / 2).scale(.097, .42, .1055), 'trim', 0, gy + .012, sz);
  add(head, 'frame', () => band(1.04, .43, [.0945, .1, .108]), 'trim', 0, gy, 0);
  add(head, 'lens', () => band(.97, .37, [.096, .1, .1105]), 'lens', 0, gy, 0);
  // Hair: tufts at the temples for everyone, then each athlete's own.
  for (const side of [-1, 1]) add(head, 'tuft', () => blob(.011, .034, .02), 'hair', side * .073, y - .018, .04);
  if (index === 1) {
    // A braid over the front of one shoulder.
    for (let i = 0; i < 8; i++) add(neck, 'plait', () => blob(.017, .024, .016), 'hair', -.07 - i * .003, LEN.neck + .1 - i * .03, .05 + Math.min(i, 4) * .013, i % 2 ? .4 : -.4);
  } else if (index === 2) {
    // Curls crowding out from under the helmet.
    for (const side of [-1, 1]) for (const [dx, dy, dz] of [[.074, .02, .04], [.08, -.012, .028], [.076, -.042, .02], [.066, -.03, .05], [.07, -.062, -.01], [.05, -.07, -.06]])
      add(head, 'curl', () => blob(.021, .021, .021, 8), 'hair', side * dx, y + dy, dz);
    add(head, 'curl', () => blob(.021, .021, .021, 8), 'hair', 0, y - .075, -.075);
  } else {
    for (const side of [-1, 1]) add(head, 'lock', () => blob(.018, .03, .03), 'hair', side * .072, y - .04, .012);
    add(head, 'nape', () => blob(.06, .03, .03), 'hair', 0, y - .055, -.07);
  }
  // Neck gaiter up to the chin, and the jacket's hood bunched behind it.
  add(neck, 'gaiter', () => new T.CylinderGeometry(.06, .078, .1, 18), 'gaiter', 0, LEN.neck + .03, .004);
  add(neck, 'hoodRoll', () => flip(new T.TorusGeometry(.094, .048, 10, 22, Math.PI * 1.3).rotateZ(-Math.PI * .15).rotateX(-Math.PI / 2).scale(1.05, 1.2, 1.1)), 'sleeve', 0, LEN.neck + .02, -.03);
  add(neck, 'hoodBag', () => blob(.125, .11, .065, 14), 'sleeve', 0, LEN.neck - .06, -.125);
  return { head, neck };
}

// Everything one athlete's figure shares: materials, textures and shapes.
export function makeKit(image, index, own, look = {}) {
  const o = outfits[index], face = faceSkin(image, index), bump = own(fabricBump(index + 3));
  const mats = [];
  const cloth = (color, extra = {}) => { const m = own(new T.MeshStandardMaterial({ color, roughness: .86, metalness: 0, bumpMap: bump, bumpScale: 3, ...extra })); mats.push(m); return m; };
  const jacketMap = own(jacketSkin(o)), shinMap = own(shinSkin(o.pants, index + 11)), faceMap = own(face.tex);
  const lensMap = own(lensSkin(LENS[index])), parts = headParts(index, face, own);
  // The hem hangs wider than the thighs, the way a padded jacket does.
  const profile = [[.02, -.19], [.226, -.2], [.24, -.165], [.23, -.07], [.208, .02], [.204, .12], [.214, .22], [.204, .29], [.16, .345], [.105, .375], [.08, .4], [.02, .41]].map(([r, y]) => new T.Vector2(r, y));
  const torso = own(new T.LatheGeometry(profile, 28)); torso.scale(.9, 1, .7);
  const plain = props => { const m = own(new T.MeshStandardMaterial(props)); mats.push(m); return m; };
  return {
    outfit: o, mats, head: parts.head, neck: parts.neck,
    geo: {
      torso,
      pelvis: own(new T.SphereGeometry(1, 20, 14).scale(.17, .12, .135)),
      shoulder: own(new T.SphereGeometry(.086, 16, 12)),
      upper: own(limb(.079, LEN.upper)), fore: own(taper(.074, .062, LEN.fore)),
      cuff: own(new T.CylinderGeometry(.066, .069, .05, 14)),
      mitt: own(new T.SphereGeometry(1, 14, 12).scale(.07, .09, .058)),
      thumb: own(new T.SphereGeometry(.03, 8, 8)),
      thigh: own(taper(.102, .092, LEN.thigh)), shin: own(new T.CylinderGeometry(.09, .1, LEN.shin, 18, 1).translate(0, -LEN.shin / 2, 0)),
      knee: own(new T.SphereGeometry(.092, 14, 10)),
      boot: own(new T.CapsuleGeometry(.07, .15, 5, 12).rotateX(Math.PI / 2).scale(1.05, .9, 1).translate(0, -.03, .055)),
      sole: own(new T.CapsuleGeometry(.074, .16, 4, 12).rotateX(Math.PI / 2).scale(1.1, .26, 1.03).translate(0, -.083, .055)),
      ball: own(new T.SphereGeometry(.075, 16, 12))
    },
    mat: {
      jacket: cloth('#ffffff', { map: jacketMap }), sleeve: cloth(o.jacket), panel: cloth(o.panel),
      pants: cloth(o.pants, { roughness: .9 }), shin: cloth('#ffffff', { map: shinMap, roughness: .9 }),
      glove: cloth(o.glove, { roughness: .7 }), boot: cloth(o.boot, { roughness: .6, bumpScale: .6 }), sole: cloth('#16171a', { roughness: .9 }),
      gaiter: cloth(o.gaiter, { roughness: .95 }),
      face: plain({ map: faceMap, roughness: .62, emissive: new T.Color(look.tint || '#ffffff'), emissiveMap: faceMap, emissiveIntensity: .3 }),
      helmet: plain({ vertexColors: true, roughness: .3 }),
      lens: plain({ map: lensMap, alphaTest: .5, roughness: .12, metalness: .35, emissive: '#ffffff', emissiveMap: lensMap, emissiveIntensity: .55 }),
      trim: plain({ color: '#17181c', roughness: .62 }),
      hair: cloth(HAIR[index], { roughness: .95, bumpScale: 5 }),
      ball: plain({ color: '#ffffff', roughness: .95, emissive: '#9fb4d6', emissiveIntensity: .25 })
    }
  };
}

// ------------------------------------------------------------ reach
const _d = new T.Vector3(), _p = new T.Vector3(), _x = new T.Vector3(), _y = new T.Vector3(), _z = new T.Vector3(), _m = new T.Matrix4(), _v = new T.Vector3();
// Aim a two-segment limb from one joint at a target, bending toward `pole`. The lower segment hinges on x.
export function reach(upper, lower, from, to, pole, a, b) {
  _d.subVectors(to, from);
  const far = Math.max(.05, _d.length()), dist = Math.min(a + b - .001, far);
  _d.divideScalar(far);
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)); if (_p.lengthSq() < 1e-6) _p.set(0, 0, 1); _p.normalize();
  const open = Math.acos(clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1));
  const bend = Math.PI - Math.acos(clamp((a * a + b * b - dist * dist) / (2 * a * b), -1, 1));
  _y.copy(_d).multiplyScalar(Math.cos(open)).addScaledVector(_p, Math.sin(open)).negate();
  _z.copy(_p).addScaledVector(_y, -_p.dot(_y)).normalize();
  _x.crossVectors(_y, _z);
  upper.position.copy(from); upper.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  lower.rotation.x = bend;
}

// ------------------------------------------------------------ motion
// Arms: A lifts out to the side, F swings forward, T turns the forearm up and back, E bends the elbow.
// l is the throwing arm (the athlete's right, on the left of the screen); r is the lead arm.
const KEYS = ['hipX', 'hipY', 'hipZ', 'turn', 'bow', 'tilt', 'twist', 'curl', 'headYaw', 'headPitch', 'headRoll',
  'lA', 'lF', 'lT', 'lE', 'rA', 'rF', 'rT', 'rE', 'stance', 'lZ', 'rZ', 'kick', 'hop', 'lTh', 'lSp', 'lK', 'rTh', 'rSp', 'rK'];
// [stiffness, damping] per joint: arms are loose and lively, hips are heavy.
const soft = [150, 16], arm = [170, 16];
const FEEL = { hipX: [190, 20], hipY: [230, 22], hipZ: [190, 20], turn: [120, 17], bow: [150, 18], tilt: [150, 15], twist: [150, 16], curl: [150, 18], headYaw: [130, 15], headPitch: [130, 16], headRoll: [120, 13],
  lA: arm, lF: arm, lT: arm, lE: [190, 16], rA: arm, rF: arm, rT: arm, rE: [190, 16], stance: [140, 20], lZ: [140, 20], rZ: [140, 20], kick: [220, 19], hop: [420, 30],
  lTh: soft, lSp: soft, lK: soft, rTh: soft, rSp: soft, rK: soft };
const REST = { hipX: 0, hipY: .8, hipZ: 0, turn: 0, bow: .12, tilt: 0, twist: 0, curl: .04, headYaw: 0, headPitch: -.05, headRoll: 0,
  lA: .16, lF: .3, lT: 0, lE: .95, rA: .16, rF: .3, rT: 0, rE: .95, stance: .36, lZ: 0, rZ: 0, kick: 0, hop: 0, lTh: 0, lSp: 0, lK: 0, rTh: 0, rSp: 0, rK: 0 };

export class Puppet {
  constructor(kit, own) {
    this.flash = { value: 0 };
    this.mats = [];
    const use = base => {
      const mat = own(base.clone());
      mat.onBeforeCompile = s => {
        s.uniforms.flash = this.flash;
        s.fragmentShader = 'uniform float flash;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(flash * 1.4);');
      };
      this.mats.push(mat); return mat;
    };
    const m = Object.fromEntries(Object.entries(kit.mat).map(([name, base]) => [name, use(base)]));
    const part = (parent, geo, mat, x = 0, y = 0, z = 0) => { const mesh = new T.Mesh(geo, mat); mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); return mesh; };
    const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    const G = kit.geo;
    const root = this.root = new T.Group(); root.scale.setScalar(SCALE);
    this.body = group(root); this.body.rotation.order = 'YXZ';
    part(this.body, G.pelvis, m.pants, 0, -.03, 0);
    this.spine = group(this.body, 0, LEN.waist, 0); this.spine.rotation.order = 'YXZ';
    part(this.spine, G.torso, m.jacket);
    this.head = group(this.spine, 0, LEN.neck, 0); this.head.rotation.order = 'YXZ'; this.head.scale.setScalar(HEAD.scale);
    const dress = (parent, list) => { for (const [geo, mat, x, y, z, tilt] of list) part(parent, geo, m[mat], x, y, z).rotation.z = tilt; };
    dress(this.spine, kit.neck); dress(this.head, kit.head);
    this.arms = [-1, 1].map(side => {
      part(this.spine, G.shoulder, m.sleeve, side * (LEN.shoulderX - .008), LEN.shoulderY - .004, 0);
      const upper = group(this.spine, side * LEN.shoulderX, LEN.shoulderY, 0); upper.rotation.order = 'ZXY';
      part(upper, G.upper, m.sleeve);
      const fore = group(upper, 0, -LEN.upper, 0); part(fore, G.fore, m.sleeve);
      part(fore, G.cuff, m.panel, 0, -LEN.fore + .01, 0);
      part(fore, G.mitt, m.glove, 0, -LEN.fore - .06, 0); part(fore, G.thumb, m.glove, -side * .06, -LEN.fore - .035, .025);
      const hand = group(fore, 0, -LEN.fore - LEN.hand - .01, .045);
      return { side, upper, fore, hand };
    });
    this.ball = part(this.arms[0].hand, G.ball, m.ball, 0, 0, .03);
    this.legs = [-1, 1].map(side => {
      const thigh = group(root); thigh.rotation.order = 'ZXY'; part(thigh, G.thigh, m.pants);
      const shin = group(thigh, 0, -LEN.thigh, 0); part(shin, G.knee, m.pants); part(shin, G.shin, m.shin);
      const boot = group(root); part(boot, G.boot, m.boot); part(boot, G.sole, m.sole);
      return { side, thigh, shin, boot };
    });
    this.p = { ...REST };
    this.v = Object.fromEntries(KEYS.map(k => [k, 0]));
    this.feet = [-1, 1].map(side => ({ side, x: 0, z: 0, lift: 0, t: 1, fromX: 0, fromZ: 0, moving: false, dur: .16 }));
    this.k = { state: '', age: 0, x: null, stride: 0, hitDir: 1, out: 0, landed: false, yaw: 0 };
    this.top = 1.7;
    this.loose = false;
    this.hip = new T.Vector3(); this.ankle = new T.Vector3(); this.pole = new T.Vector3();
  }
  handPosition(out) { return this.arms[0].hand.getWorldPosition(out); }
  settle(dt, target, boost = null) {
    for (const key of KEYS) {
      const [stiff, damp] = boost?.[key] || FEEL[key];
      this.v[key] += ((target[key] - this.p[key]) * stiff - this.v[key] * damp) * dt;
      this.p[key] += this.v[key] * dt;
    }
  }
  // Pick the pose this athlete is trying to reach right now.
  aim(s, dir) {
    const k = this.k, t = s.time, a = k.age, c = clamp(s.cover, 0, 1), g = { ...REST };
    const breathe = Math.sin(t * 2.1);
    // Behind the wall: a real squat, chest folded over the snowball the mitts are packing.
    g.hipY = lerp(.8, .33, c) + breathe * .006; g.hipZ = lerp(0, -.1, c);
    g.bow = lerp(.12, .7, c) + breathe * .012; g.curl = lerp(.04, .4, c);
    g.stance = lerp(.36, .5, c); g.headPitch = -lerp(.05, .75, c); g.headYaw = Math.sin(t * .9) * .2;
    const pat = Math.sin(t * 7.5) * .09 * c;
    g.lA = g.rA = lerp(.16, -.14, c); g.lF = g.rF = lerp(.3, 1.0, c); g.lE = lerp(.95, 1.45, c) + pat; g.rE = lerp(.95, 1.45, c) - pat;
    switch (s.state) {
      case 'fake':
        g.turn = -.38; g.lA = 1.55; g.lE = 1.1; g.headRoll = -.18;
        break;
      case 'peek':
        g.headYaw = Math.sin(a * 3.2) * .5; g.tilt = Math.sin(a * 3.2 - .6) * .05; g.twist = Math.sin(a * 3.2 - .3) * .12;
        if (s.taunt) { g.rA = 2.3 + Math.sin(a * 10) * .3; g.rF = .15; g.rT = 1.57; g.rE = .5 + Math.sin(a * 10 + 1) * .35; g.hop = Math.abs(Math.sin(a * 8)) * .09; g.headRoll = .14; g.headYaw = 0; }
        break;
      case 'step': case 'return': {
        // A low sideways dash: body turned toward the run, eyes still on you, arms pumping.
        k.stride += s.dt * 14;
        const pump = Math.sin(k.stride);
        g.turn = dir * .9; g.headYaw = -dir * .7; g.bow = .34; g.hipY -= .05; g.tilt = 0;
        g.lF = .15 + pump * .75; g.rF = .15 - pump * .75; g.lE = g.rE = 1.45; g.lA = g.rA = .14;
        break;
      }
      case 'windup': {
        // Side-on to the target, weight on the back foot, throwing arm cocked, lead arm pointing at you.
        const load = Math.min(1, a / s.windup), e = load * load * (3 - 2 * load), shake = load > .6 ? Math.sin(a * 40) * .04 * (load - .6) / .4 : 0;
        g.hop = Math.sin(load * Math.PI) * .055; g.turn = -.64 * e; g.twist = -.28 * e; g.headYaw = .7 * e; g.headPitch = -.02; g.headRoll = -.08 * e;
        g.bow = .1 - .16 * e; g.curl = 0; g.tilt = .08 * e; g.hipX = -.03 * e; g.hipZ = -.08 * e; g.hipY -= .03 + .04 * e;
        g.stance = .3; g.lZ = -.2 * e; g.rZ = .16 * e;
        g.lA = 1.7 + .1 * e; g.lF = -.1 - .2 * e; g.lT = 1.35 + .35 * e + shake; g.lE = 1.5;
        g.rA = 1.3; g.rF = .05; g.rT = 0; g.rE = .3;
        break;
      }
      case 'release': {
        // Hips and shoulders unwind, the arm whips over the top and the body follows through onto the front foot.
        const snap = a < .15;
        g.turn = snap ? .3 : .6; g.twist = snap ? .35 : .5; g.headYaw = snap ? -.5 : -.85; g.headPitch = -.25;
        g.bow = snap ? .38 : .55; g.curl = .15; g.hipZ = snap ? .1 : .16; g.hipY -= .09; g.hipX = .03;
        g.stance = .32; g.rZ = .4; g.lZ = -.18; g.kick = snap ? .1 : .2;
        g.lA = snap ? .95 : -.25; g.lF = snap ? 1.75 : 1.0; g.lT = snap ? -.1 : -.5; g.lE = snap ? .15 : .7;
        g.rA = .3; g.rF = -.55; g.rT = 0; g.rE = 1.7;
        break;
      }
      case 'flinch':
        g.hop = Math.sin(Math.min(1, a * 4) * Math.PI) * .14; g.bow = -.28; g.curl = -.05; g.tilt = k.hitDir * .16; g.headYaw = k.hitDir * .5; g.headPitch = .25; g.hipZ = -.08;
        g.lA = g.rA = .45; g.lF = g.rF = 1.55; g.lE = g.rE = 2.0; g.lT = g.rT = .3;
        break;
    }
    if (s.cheer > 0) {
      const beat = Math.sin(s.cheer * 11);
      g.lA = 2.6 + beat * .25; g.rA = 2.6 - beat * .25; g.lF = g.rF = .1; g.lT = g.rT = 1.2; g.lE = g.rE = .35;
      g.hop = Math.abs(beat) * .15; g.bow = -.05; g.curl = 0; g.hipY = .8; g.hipZ = 0; g.headPitch = -.25; g.headRoll = beat * .1; g.turn = 0;
    }
    if (s.scare > 0) {
      // Something enormous just ran past.
      const quake = Math.sin(s.time * 38) * .05, away = s.scareDir || 1;
      g.bow = -.26; g.curl = -.08; g.hipY = Math.min(g.hipY, .68); g.hipZ = -.14; g.turn = away * .35; g.headYaw = -away * .8 + quake; g.headPitch = -.3;
      g.lA = 2.1 + quake * 3; g.rA = 2.1 - quake * 3; g.lF = g.rF = .5; g.lT = g.rT = 1.1; g.lE = g.rE = .9; g.stance = .5;
    }
    if (s.calm) { g.hop = 0; g.headRoll = 0; }
    return g;
  }
  // Advance one frame. Returns the world x of each boot that just landed, for kicked-up snow.
  update(dt, s) {
    const k = this.k, p = this.p, landed = [];
    const restOf = f => [s.x + f.side * p.stance / 2 * SCALE, s.z + (f.side < 0 ? p.lZ : p.rZ) * SCALE];
    if (k.x === null) { k.x = s.x; this.feet.forEach(f => { [f.x, f.z] = restOf(f); }); }
    if (k.state !== s.state) {
      if (s.state === 'flinch') { k.hitDir = Math.random() < .5 ? -1 : 1; this.v.hipY -= 1.1; this.v.bow -= 4; this.v.headPitch += 5; }
      k.state = s.state; k.age = 0;
    }
    k.age += dt;
    const vx = (s.x - k.x) / Math.max(dt, .001); k.x = s.x;
    const speed = Math.abs(vx), dir = speed > .25 ? Math.sign(vx) : 0;
    const whip = s.state === 'release' ? { lA: [420, 30], lF: [520, 32], lT: [520, 32], lE: [460, 30], turn: [300, 26], twist: [320, 26], bow: [280, 24], hipZ: [280, 24] } : null;
    this.settle(dt, this.aim({ ...s, dt }, dir), whip);
    this.ball.visible = ['hide', 'peek', 'step', 'windup'].includes(s.state);
    // Boots stay planted until the body has moved far enough to need a step.
    for (const f of this.feet) {
      if (!f.moving) continue;
      const [rx, rz] = restOf(f);
      f.t += dt / f.dur;
      const e = Math.min(1, f.t), ease = e * e * (3 - 2 * e);
      f.x = f.fromX + (rx + vx * .08 - f.fromX) * ease; f.z = f.fromZ + (rz - f.fromZ) * ease;
      f.lift = Math.sin(e * Math.PI) * (.06 + Math.min(.12, speed * .05));
      if (f.t >= 1) { f.moving = false; f.lift = 0; if (speed > .6) landed.push(f.x); }
    }
    const miss = f => { const [rx, rz] = restOf(f); return Math.hypot(f.x - rx, f.z - rz); };
    const [l, r] = this.feet, next = miss(l) > miss(r) ? l : r, other = next === l ? r : l;
    if (!next.moving && (!other.moving || other.t > .6) && miss(next) > (speed > .5 ? .1 : .14)) {
      next.moving = true; next.t = 0; next.fromX = next.x; next.fromZ = next.z; next.dur = speed > 1 ? .13 : .19;
    }
    this.root.position.set(s.x, 0, s.z);
    this.root.rotation.set(0, s.yaw, 0);
    this.loose = false;
    this.pose();
    return landed;
  }
  // Back on their feet for the next round.
  revive() {
    this.k = { state: '', age: 0, x: null, stride: 0, hitDir: 1, out: 0, landed: false, yaw: 0 };
    this.p = { ...REST }; for (const key of KEYS) this.v[key] = 0;
    this.loose = false; this.root.visible = true; this.root.rotation.set(0, 0, 0);
    for (const m of this.mats) { m.transparent = false; m.opacity = 1; }
  }
  // Knocked out: lifted off the snow and tipped over backwards, limbs flailing, to land flat on their back.
  knock(dt, s) {
    const k = this.k, air = .85;
    if (!k.out) { this.v.lA = 9; this.v.rA = 9; this.v.bow = -5; k.state = 'out'; k.yaw = this.root.rotation.y; }
    const t = k.out += dt, u = Math.min(1, t / air), flying = t < air;
    const g = { ...REST, hipY: .8, bow: -.15, curl: -.1, stance: .4 };
    if (s.calm) { g.bow = -.2; g.lA = g.rA = .5; g.lF = g.rF = 1.5; g.lE = g.rE = 2; }
    else if (flying) {
      g.lA = 2.2 + Math.sin(t * 19) * .5; g.rA = 2.2 + Math.sin(t * 19 + 1.3) * .5; g.lF = g.rF = .4; g.lE = .5; g.rE = .6; g.lT = g.rT = 1;
      g.lTh = .5 + Math.sin(t * 17) * .5; g.rTh = .5 + Math.sin(t * 17 + 2.4) * .5; g.lSp = g.rSp = .3; g.lK = .9 + Math.sin(t * 15) * .4; g.rK = .7;
      g.headPitch = .3 + Math.sin(t * 15) * .2; g.headRoll = Math.sin(t * 13) * .2;
    } else { g.lA = 1.9; g.rA = 1.3; g.lF = g.rF = 0; g.lE = .5; g.rE = 1.1; g.lT = 1.5; g.rT = 1.2; g.lTh = .1; g.rTh = .45; g.lSp = .32; g.rSp = .25; g.lK = .2; g.rK = 1.0; g.headPitch = .2; g.headRoll = .2; }
    this.settle(dt, g);
    const mid = .82 * SCALE, flat = .17;
    const spin = s.calm ? 0 : -(u * u * .35 + u * .65) * (TAU + Math.PI / 2);
    const bounce = flying || s.calm ? 0 : Math.exp(-(t - air) * 7) * Math.abs(Math.sin((t - air) * 16)) * .1;
    const cx = s.x + (s.calm ? 0 : s.dir * u * .9), cz = s.z - (s.calm ? 0 : u * 1.5);
    const height = s.calm ? mid : lerp(mid, flat, u) + Math.sin(u * Math.PI) * 1.05 + bounce;
    // Tip about the body's middle, not the boots.
    this.root.rotation.set(spin, k.yaw + (s.calm ? 0 : s.dir * u * .7), 0, 'YXZ');
    _v.set(0, mid, 0).applyEuler(this.root.rotation);
    this.root.position.set(cx - _v.x, height - _v.y, cz - _v.z);
    this.ball.visible = false;
    this.loose = !s.calm;
    this.pose();
    const opacity = Math.max(0, 1 - Math.max(0, t - 2.1) * 1.5);
    for (const m of this.mats) { m.transparent = opacity < 1; m.opacity = opacity; }
    this.root.visible = opacity > 0;
    const first = !flying && !k.landed; if (first) k.landed = true;
    return { landed: first && !s.calm, x: cx, z: cz, grounded: !flying, visible: opacity > 0 };
  }
  // Place every joint from the current pose values.
  pose() {
    const p = this.p, root = this.root;
    this.body.position.set(p.hipX, p.hipY + p.hop, p.hipZ);
    this.body.rotation.set(p.bow, p.turn, p.tilt);
    this.spine.rotation.set(p.curl, p.twist, -p.tilt * .5);
    this.head.rotation.set(p.headPitch, p.headYaw, p.headRoll);
    for (const arm of this.arms) {
      const n = arm.side < 0 ? 'l' : 'r';
      arm.upper.rotation.set(-p[n + 'F'], arm.side * p[n + 'T'], arm.side * p[n + 'A']);
      arm.fore.rotation.x = -p[n + 'E'];
    }
    this.body.updateMatrix();
    const yaw = root.rotation.y, cos = Math.cos(yaw), sin = Math.sin(yaw);
    this.legs.forEach((leg, i) => {
      const side = leg.side, n = side < 0 ? 'l' : 'r';
      this.hip.set(side * LEN.hip, -.04, 0).applyMatrix4(this.body.matrix);
      if (this.loose) {
        leg.thigh.position.copy(this.hip);
        leg.thigh.rotation.set(-p[n + 'Th'], 0, side * p[n + 'Sp']); leg.shin.rotation.x = p[n + 'K'];
        leg.thigh.updateMatrix(); leg.shin.updateMatrix();
        leg.boot.position.set(0, -LEN.shin, 0).applyMatrix4(leg.shin.matrix).applyMatrix4(leg.thigh.matrix);
        leg.boot.quaternion.copy(leg.thigh.quaternion).multiply(leg.shin.quaternion);
        return;
      }
      // Reach from the hip to the planted boot, knees pointing where the hips face and a little outward.
      const foot = this.feet[i], dx = (foot.x - root.position.x) / SCALE, dz = (foot.z - root.position.z) / SCALE;
      const kick = i === 0 ? p.kick : 0;
      this.ankle.set(dx * cos - dz * sin, LEN.ankle + foot.lift + p.hop + kick * .7, dx * sin + dz * cos - kick);
      this.pole.set(Math.sin(p.turn) + side * .32 * Math.cos(p.turn), 0, Math.cos(p.turn) - side * .32 * Math.sin(p.turn));
      reach(leg.thigh, leg.shin, this.hip, this.ankle, this.pole, LEN.thigh, LEN.shin);
      leg.boot.position.copy(this.ankle);
      leg.boot.rotation.set(foot.lift * 2.5 + kick * 2.2, p.turn * .75 + side * .22, 0, 'YXZ');
    });
    root.updateMatrixWorld(true);
    this.top = this.head.getWorldPosition(_v).y + (LEN.headY + LEN.headR[1]) * HEAD.scale * SCALE * Math.max(.5, Math.cos(p.bow + p.curl + p.headPitch));
  }
}
