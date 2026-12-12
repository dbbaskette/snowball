import * as T from '../vendor/three.module.min.js';
import { dressCourse } from './alpine.js';
import { Puppet, makeKit } from './puppet.js';

// ---------------------------------------------------------------- art loading
const images = new Map();
function loadImage(file) {
  if (!images.has(file)) {
    const img = new Image(); img.src = 'assets/' + file;
    images.set(file, img.decode().then(() => img).catch(error => { images.delete(file); throw error; }));
  }
  return images.get(file);
}
export async function loadArt(grade) {
  const [panorama, players, powder, glove] = await Promise.all([
    loadImage('course-' + grade + '.webp'), loadImage('players.webp'), loadImage('packed-snow.webp'), loadImage('glove.webp')
  ]);
  return { panorama, players, powder, glove };
}

// ---------------------------------------------------------------- noise
function hash3(x, y, z) { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return l(l(l(c(0,0,0), c(1,0,0), u), l(c(0,1,0), c(1,1,0), u), v), l(l(c(0,0,1), c(1,0,1), u), l(c(0,1,1), c(1,1,1), u), v), w) * 2 - 1;
}
function fbm(x, y, z, octaves = 3) {
  let sum = 0, amp = .5, f = 1;
  for (let i = 0; i < octaves; i++) { sum += amp * noise3(x * f, y * f, z * f); f *= 2.03; amp *= .5; }
  return sum;
}
const rand = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

// ---------------------------------------------------------------- geometry
// Average face normals per position so displaced, unwelded geometry shades smoothly.
function smoothNormals(geo) {
  const p = geo.attributes.position, idx = geo.index, count = idx ? idx.count : p.count;
  const key = i => Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4);
  const sums = new Map(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3();
  const at = k => idx ? idx.getX(k) : k;
  for (let k = 0; k < count; k += 3) {
    const i0 = at(k), i1 = at(k + 1), i2 = at(k + 2);
    a.fromBufferAttribute(p, i0); b.fromBufferAttribute(p, i1); c.fromBufferAttribute(p, i2);
    n.subVectors(c, b).cross(a.sub(b));
    for (const i of [i0, i1, i2]) {
      const id = key(i); const s = sums.get(id) || [0, 0, 0];
      s[0] += n.x; s[1] += n.y; s[2] += n.z; sums.set(id, s);
    }
  }
  const normals = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const s = sums.get(key(i)) || [0, 1, 0], len = Math.hypot(s[0], s[1], s[2]) || 1;
    normals[i * 3] = s[0] / len; normals[i * 3 + 1] = s[1] / len; normals[i * 3 + 2] = s[2] / len;
  }
  geo.setAttribute('normal', new T.BufferAttribute(normals, 3));
  return geo;
}

// A moulded snow brick: rounded edges, slightly slumped top, packed-snow lumps.
function blockGeometry(w, h, d, seed) {
  const g = new T.BoxGeometry(w, h, d, 12, 8, 9);
  const p = g.attributes.position, r = Math.min(w, h, d) * .13;
  const v = new T.Vector3(), inner = new T.Vector3(), dir = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    inner.set(T.MathUtils.clamp(v.x, -w / 2 + r, w / 2 - r), T.MathUtils.clamp(v.y, -h / 2 + r, h / 2 - r), T.MathUtils.clamp(v.z, -d / 2 + r, d / 2 - r));
    dir.subVectors(v, inner).normalize();
    v.copy(inner).addScaledVector(dir, r);
    const edge = Math.min(1, dir.lengthSq());
    const lump = fbm(v.x * 4 + seed, v.y * 4, v.z * 4) * .028 + noise3(v.x * 16 + seed, v.y * 16, v.z * 16) * .009 + noise3(v.x * 40, v.y * 40 + seed, v.z * 40) * .003;
    const chip = Math.min(0, noise3(v.x * 7 + seed * 3, v.y * 7, v.z * 7) + .35) * .05; // bites out of the corners
    v.addScaledVector(dir, lump + chip * edge);
    v.y -= Math.max(0, v.y) * .08 * (1 - (2 * v.x / w) ** 2); // packed top sags a little
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return smoothNormals(g);
}
function lumpGeometry(detail, amount, seed = 0) {
  const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + fbm(v.x * 1.7 + seed, v.y * 1.7, v.z * 1.7) * amount + noise3(v.x * 6, v.y * 6 + seed, v.z * 6) * amount * .35);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return smoothNormals(g);
}
// Wind-sculpted drift: a soft heightfield with a steeper lee side.
function driftGeometry(w, d, h, seed) {
  const g = new T.PlaneGeometry(w, d, 28, 14); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), u = 2 * x / w, v = 2 * z / d;
    const lee = v > 0 ? Math.pow(Math.max(0, 1 - v * v), .7) : Math.pow(Math.max(0, 1 - v * v), 1.5);
    const bump = Math.pow(Math.max(0, 1 - u * u), 1.3) * lee;
    const y = h * bump * (1 + .28 * fbm(x * .8 + seed, 0, z * .8)) + bump * .05 * noise3(x * 4, seed, z * 4);
    p.setY(i, Math.max(-.02, y - .02));
  }
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- textures
function canvas(size, paint) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  paint(c.getContext('2d'), size); return c;
}
function powderNormals(image) {
  const size = 512, c = canvas(size, (x, n) => x.drawImage(image, 0, 0, n, n));
  const ctx = c.getContext('2d'), src = ctx.getImageData(0, 0, size, size), out = ctx.createImageData(size, size);
  const lum = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) lum[i] = (src.data[i * 4] * .3 + src.data[i * 4 + 1] * .59 + src.data[i * 4 + 2] * .11) / 255;
  const at = (x, y) => lum[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
    const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
    const nx = -dx * 2.2, ny = -dy * 2.2, len = Math.hypot(nx, ny, 1), i = (y * size + x) * 4;
    out.data[i] = (nx / len * .5 + .5) * 255; out.data[i + 1] = (ny / len * .5 + .5) * 255; out.data[i + 2] = (1 / len * .5 + .5) * 255; out.data[i + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  return c;
}
function softDot(size = 64, hard = .35) {
  return canvas(size, (c, n) => {
    const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(hard, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, n, n);
  });
}
// Cloudy powder puff with a broken edge.
function puffTexture() {
  return canvas(128, (c, n) => {
    const r = rand(7);
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, d = r() * n * .22, x = n / 2 + Math.cos(a) * d, y = n / 2 + Math.sin(a) * d, s = n * (.12 + r() * .2);
      const g = c.createRadialGradient(x, y, 0, x, y, s);
      g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, n, n);
    }
  });
}
export function splatImage(size = 256, seed = 3, color = '#ffffff') {
  return canvas(size, (c, n) => {
    const r = rand(seed); c.fillStyle = color;
    const blob = (x, y, s) => { c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.fill(); };
    blob(n / 2, n / 2, n * .2);
    for (let i = 0; i < 16; i++) { const a = r() * Math.PI * 2, d = n * (.12 + r() * .16); blob(n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d, n * (.04 + r() * .08)); }
    for (let i = 0; i < 22; i++) { const a = r() * Math.PI * 2, d = n * (.28 + r() * .16); blob(n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d, n * (.008 + r() * .022)); }
  });
}
// A wet snow splat for the screen: packed-snow texture clipped to a ragged shape,
// with thickness shading, loose chunks and slushy runs.
export function screenSplat(seed = 1, powder = null) {
  return canvas(512, (c, n) => {
    const r = rand(seed * 977 + 13), cx = n / 2, cy = n * .44;
    const blob = (x, y, radius, rough, s2) => {
      c.beginPath();
      for (let k = 0; k <= 120; k++) {
        const a = k / 120 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const d = radius * (1 + rough * (.55 * noise3(ca * 1.6 + s2, sa * 1.6, s2) + .3 * noise3(ca * 5 + s2, sa * 5, s2 * 2) + .15 * noise3(ca * 14, sa * 14 + s2, s2)));
        c[k ? 'lineTo' : 'moveTo'](x + ca * d, y + sa * d * .9);
      }
      c.closePath();
    };
    const pieces = [[cx, cy, n * .2, .5, seed]];
    for (let i = 0; i < 9; i++) { const a = r() * Math.PI * 2, d = n * (.17 + r() * .13); pieces.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d * .9, n * (.025 + r() * .045), .7, seed + i * 3.1]); }
    const runs = [];
    for (let i = 0; i < 3 + Math.floor(r() * 3); i++) runs.push([cx + (r() - .5) * n * .3, cy + n * (.08 + r() * .08), n * (.01 + r() * .014), n * (.09 + r() * .2)]);
    const silhouette = () => {
      for (const p of pieces) { blob(...p); c.fill(); }
      for (const [x, y, w, h] of runs) {
        c.beginPath(); c.moveTo(x - w, y); c.bezierCurveTo(x - w * .9, y + h * .5, x - w * .5, y + h * .9, x, y + h);
        c.bezierCurveTo(x + w * .6, y + h * .9, x + w * .8, y + h * .45, x + w, y); c.closePath(); c.fill();
      }
    };
    // Soft contact shadow on the lens
    c.save(); c.filter = 'blur(10px)'; c.fillStyle = 'rgba(30,52,80,.35)'; c.translate(4, 9); silhouette(); c.restore();
    c.fillStyle = '#eef4f9'; silhouette();
    c.globalCompositeOperation = 'source-atop';
    if (powder) { c.globalAlpha = .9; c.drawImage(powder, 0, 0, powder.width * .55, powder.height * .55, 0, 0, n, n); c.globalAlpha = 1; }
    // Thickness: bright crown, cool translucent rim
    const g = c.createRadialGradient(cx - n * .04, cy - n * .06, n * .02, cx, cy, n * .34);
    g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.5, 'rgba(240,246,251,.1)'); g.addColorStop(1, 'rgba(138,168,200,.55)');
    c.fillStyle = g; c.fillRect(0, 0, n, n);
    for (let i = 0; i < 900; i++) {
      const x = r() * n, y = r() * n, s = .8 + r() * 1.8;
      c.fillStyle = r() < .5 ? 'rgba(110,140,175,' + (.1 + r() * .2) + ')' : 'rgba(255,255,255,' + (.35 + r() * .5) + ')';
      c.fillRect(x, y, s, s);
    }
    c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 30; i++) {
      const a = r() * Math.PI * 2, d = n * (.28 + r() * .18), s = n * (.003 + r() * .009);
      c.fillStyle = 'rgba(248,251,255,.9)'; blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s, .8, i); c.fill();
    }
  }).toDataURL('image/png');
}
function shadowBlob() {
  return canvas(128, (c, n) => {
    const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(30,45,70,.55)'); g.addColorStop(.5, 'rgba(40,58,84,.26)'); g.addColorStop(1, 'rgba(50,70,95,0)');
    c.fillStyle = g; c.fillRect(0, 0, n, n);
  });
}
// Churned snow where players have been standing and running.
function trampleTexture() {
  return canvas(256, (c, n) => {
    const r = rand(11);
    for (let i = 0; i < 260; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * n * .4, x = n / 2 + Math.cos(a) * d, y = n / 2 + Math.sin(a) * d * .8;
      const g = c.createRadialGradient(x, y, 0, x, y, 6 + r() * 14);
      g.addColorStop(0, r() < .5 ? 'rgba(92,118,150,.22)' : 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(92,118,150,0)');
      c.fillStyle = g; c.fillRect(0, 0, n, n);
    }
    const fade = c.createRadialGradient(n / 2, n / 2, n * .2, n / 2, n / 2, n / 2);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = fade; c.fillRect(0, 0, n, n);
  });
}
function bootprintTexture() {
  return canvas(128, (c, n) => {
    c.fillStyle = 'rgba(78,104,136,.42)';
    c.beginPath(); c.ellipse(n / 2, n * .36, n * .17, n * .24, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(n / 2, n * .76, n * .14, n * .13, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(235,243,250,.55)'; c.lineWidth = 4;
    for (let y = n * .18; y < n * .58; y += 11) { c.beginPath(); c.moveTo(n * .36, y); c.lineTo(n * .64, y + 3); c.stroke(); }
  });
}

// Glints that twinkle as the camera moves, only where the sun reaches.
function addSparkle(material, { scale = 38, strength = 1.6, reach = 16 } = {}) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vSparkle;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vSparkle = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
      #else
        vSparkle = (modelMatrix * vec4(transformed, 1.0)).xyz;
      #endif`);
    shader.fragmentShader = 'varying vec3 vSparkle;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      {
        float dist = length(cameraPosition - vSparkle);
        float density = ${scale.toFixed(1)} * exp2(floor(log2(8.0 / max(dist, 1.0))));
        vec3 cell = floor(vSparkle * density);
        float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        vec3 toEye = normalize(cameraPosition - vSparkle);
        float glint = fract(h * 91.7 + dot(toEye, vec3(5.3, 2.9, 4.1)) * 1.6);
        float sparkle = smoothstep(.95, 1.0, glint) * step(.78, h);
        float lit = clamp(dot(reflectedLight.directDiffuse, vec3(.4)) * 1.6, 0.0, 1.0);
        float near = smoothstep(${reach.toFixed(1)}, 3.0, dist);
        outgoingLight += vec3(1.0, .97, .92) * sparkle * lit * near * ${strength.toFixed(2)};
      }
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'sparkle' + scale + strength + reach;
  return material;
}

// ---------------------------------------------------------------- lighting presets
const looks = {
  0: { fog: '#e9dfcb', fogDensity: .014, sky: '#d6e2ee', ground: '#a39a8c', hemi: .86, sun: '#ffe6bd', sunI: 3.4, sunPos: [-7, 7, -9], tint: '#f7f0e2', snow: '#fffdf8', exposure: 1.0 },
  1: { fog: '#e3cfe0', fogDensity: .016, sky: '#dcc6e4', ground: '#9388ad', hemi: .86, sun: '#ffd0c4', sunI: 3.3, sunPos: [-9, 5.5, -10], tint: '#f6e6ea', snow: '#fdf6fa', exposure: 1.0 },
  2: { fog: '#d6e8ee', fogDensity: .013, sky: '#cfe6fb', ground: '#93aab8', hemi: .86, sun: '#fff4dc', sunI: 3.6, sunPos: [3.5, 13, -7], tint: '#f6f7f4', snow: '#fcfeff', exposure: .98 },
  3: { fog: '#d6d9e1', fogDensity: .018, sky: '#cdd2de', ground: '#8f95a6', hemi: .95, sun: '#f3f1f6', sunI: 2.9, sunPos: [-9, 7, -10], tint: '#eef0f4', snow: '#fafbfe', exposure: 1.0 },
  4: { fog: '#d4e3f1', fogDensity: .016, sky: '#c9defa', ground: '#8aa0bd', hemi: .8, sun: '#fff0d8', sunI: 3.5, sunPos: [-6, 9, -9], tint: '#f4f1ea', snow: '#ffffff', exposure: .98 },
  5: { fog: '#d3e7f3', fogDensity: .014, sky: '#cfe6ff', ground: '#8ea8c4', hemi: .84, sun: '#fffaf1', sunI: 3.6, sunPos: [-3.5, 13, -7], tint: '#f5f8fb', snow: '#fbfdff', exposure: .98 },
  6: { fog: '#c6b3c8', fogDensity: .02, sky: '#a3a6d6', ground: '#5f5b80', hemi: .78, sun: '#ffb586', sunI: 3.7, sunPos: [-9, 5.2, -10], tint: '#f2d9d0', snow: '#f7ecf2', exposure: 1.0 }
};
export const lookFor = grade => looks[grade] || looks[4];

// ---------------------------------------------------------------- world
export class World {
  constructor(scene, art, trail, { mobile = false } = {}) {
    this.scene = scene; this.art = art; this.trail = trail; this.look = lookFor(trail.grade);
    this.disposables = [];
    const look = this.look;
    scene.fog = new T.FogExp2(look.fog, look.fogDensity);

    // Light
    this.hemi = new T.HemisphereLight(look.sky, look.ground, look.hemi); scene.add(this.hemi);
    const sun = new T.DirectionalLight(look.sun, look.sunI);
    sun.position.set(...look.sunPos); sun.target.position.set(0, 0, -1);
    sun.castShadow = true; sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 });
    sun.shadow.bias = -.0005; sun.shadow.normalBias = .03; sun.shadow.radius = 3;
    scene.add(sun, sun.target); this.sun = sun;

    // Textures and materials
    const powderNormal = this.own(new T.CanvasTexture(powderNormals(art.powder)));
    powderNormal.wrapS = powderNormal.wrapT = T.RepeatWrapping;
    const colorMap = (repeat) => {
      const t = this.own(new T.Texture(art.powder)); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.set(repeat, repeat); t.anisotropy = 8; t.needsUpdate = true; return t;
    };
    const normalMap = repeat => { const t = this.own(powderNormal.clone()); t.repeat.set(repeat, repeat); t.needsUpdate = true; return t; };
    this.snow = this.own(addSparkle(new T.MeshStandardMaterial({ color: look.snow, map: colorMap(.55), normalMap: normalMap(.55), normalScale: new T.Vector2(.7, .7), roughness: .82 }), { scale: 46, strength: 1.4, reach: 12 }));
    this.packed = this.own(addSparkle(new T.MeshStandardMaterial({ color: look.snow, map: colorMap(.45), normalMap: normalMap(.45), normalScale: new T.Vector2(.85, .85), roughness: .86 }), { scale: 40, strength: 1.2, reach: 14 }));
    this.ballMat = this.own(new T.MeshStandardMaterial({ color: '#ffffff', map: colorMap(.35), normalMap: normalMap(.35), normalScale: new T.Vector2(1.1, 1.1), roughness: .78, emissive: '#a9bcd9', emissiveIntensity: .5 }));
    this.iceMat = this.own(new T.MeshPhysicalMaterial({ color: '#bfe6ff', roughness: .18, metalness: 0, clearcoat: 1, clearcoatRoughness: .2, emissive: '#2c7fc0', emissiveIntensity: .35, normalMap: normalMap(.5) }));

    // Ground: rolling snowfield, flattened and churned where the match is played.
    const groundGeo = this.own(new T.PlaneGeometry(90, 72, 150, 120)); groundGeo.rotateX(-Math.PI / 2); groundGeo.translate(0, 0, -14);
    const pos = groundGeo.attributes.position, colors = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const court = Math.exp(-((x / 6.5) ** 4) - (((z - 2) / 9) ** 4));
      const roll = fbm(x * .09, 0, z * .09, 4) * 1.3 + fbm(x * .5, 3, z * .5, 2) * .12;
      const y = (1 - court) * (roll * .8 + Math.max(0, (Math.abs(x) - 8) * .09)) + court * fbm(x * 1.2, 7, z * 1.2, 2) * .03;
      pos.setY(i, y);
      const hollow = T.MathUtils.clamp(.5 - roll * .5, 0, 1);
      const shade = .95 + roll * .04;
      const fade = 1 - T.MathUtils.smoothstep(-z, 16, 33);
      colors.push(shade * (1 - hollow * .05), shade * (1 - hollow * .025), Math.min(1, shade * (1 + hollow * .02)), fade);
    }
    groundGeo.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
    groundGeo.computeVertexNormals();
    this.groundMat = this.own(addSparkle(new T.MeshStandardMaterial({ color: look.snow, map: colorMap(36), normalMap: normalMap(36), normalScale: new T.Vector2(.9, .9), roughness: .9, vertexColors: true, transparent: true }), { scale: 34, strength: 1.8, reach: 15 }));
    this.ground = new T.Mesh(groundGeo, this.groundMat); this.ground.receiveShadow = true; this.ground.renderOrder = -1;
    scene.add(this.ground);
    this.groundHeight = (x, z) => {
      const court = Math.exp(-((x / 6.5) ** 4) - (((z - 2) / 9) ** 4));
      const roll = fbm(x * .09, 0, z * .09, 4) * 1.3 + fbm(x * .5, 3, z * .5, 2) * .12;
      return (1 - court) * (roll * .8 + Math.max(0, (Math.abs(x) - 8) * .09)) + court * fbm(x * 1.2, 7, z * 1.2, 2) * .03;
    };

    // Shared geometry and decals
    this.plane = this.own(new T.PlaneGeometry(1, 1));
    this.ballGeo = this.own(lumpGeometry(3, .07, 2));
    this.chunkGeo = this.own(lumpGeometry(1, .32, 5));
    this.shadowMat = this.own(new T.MeshBasicMaterial({ map: this.own(new T.CanvasTexture(shadowBlob())), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.trampleMat = this.own(new T.MeshBasicMaterial({ map: this.own(new T.CanvasTexture(trampleTexture())), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, fog: true }));
    this.trample(0, 4.5, 9, 6); this.trample(0, -1.2, 12, 5); this.trample(-3.5, 1.5, 5, 8); this.trample(3.6, 2, 5, 7);
    this.footprints();

    this.scenery();
    this.lift = dressCourse(this, rand(21 + trail.grade));
    this.snowfall(mobile ? 580 : 1050);
    this.effects();
    this.players();
  }
  own(x) { this.disposables.push(x); return x; }
  trample(x, z, w, d) {
    const m = new T.Mesh(this.plane, this.trampleMat); m.rotation.x = -Math.PI / 2; m.position.set(x, .012, z); m.scale.set(w, d, 1); this.scene.add(m); return m;
  }
  // Boot tracks wandering between the walls and the sidelines.
  footprints() {
    const mat = this.own(new T.MeshBasicMaterial({ map: this.own(new T.CanvasTexture(bootprintTexture())), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, opacity: .75 }));
    const count = 150, mesh = new T.InstancedMesh(this.plane, mat, count), d = new T.Object3D(), r = rand(this.trail.grade * 7 + 1);
    let i = 0;
    const trail = (x, z, heading, steps) => {
      for (let k = 0; k < steps && i < count; k++, i++) {
        heading += (r() - .5) * .35;
        x += Math.sin(heading) * .42; z += Math.cos(heading) * .42;
        const side = k % 2 ? 1 : -1;
        d.position.set(x + Math.cos(heading) * .1 * side, .014, z - Math.sin(heading) * .1 * side);
        d.rotation.set(-Math.PI / 2, 0, heading + Math.PI); d.scale.set(.16, .3, 1); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
      }
    };
    for (let t = 0; t < 9; t++) trail((r() - .5) * 9, 6 - r() * 9, r() * Math.PI * 2, 10 + Math.floor(r() * 14));
    mesh.count = i; mesh.renderOrder = 1; this.scene.add(mesh); this.tracks = mesh;
  }
  groundShadow(parent, w, d, opacity = 1) {
    const m = new T.Mesh(this.plane, opacity === 1 ? this.shadowMat : this.own(Object.assign(this.shadowMat.clone(), { opacity })));
    m.rotation.x = -Math.PI / 2; m.scale.set(w, d, 1); m.position.y = .02; parent.add(m); return m;
  }

  scenery() {
    const scene = this.scene;
    // Drifts frame the court and lead the eye into the panorama.
    const r = rand(this.trail.grade * 13);
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1, w = 3 + r() * 5, d = 1.6 + r() * 2.2, h = .35 + r() * .8;
      const drift = new T.Mesh(this.own(driftGeometry(w, d, h, i * 3.1)), this.snow);
      const x = side * (7.2 + r() * 6 + (i > 9 ? 5 : 0)), z = 3 - r() * 26;
      drift.position.set(x, this.groundHeight(x, z) - .05, z); drift.rotation.y = (r() - .5) * .6 + (side > 0 ? .2 : -.2);
      drift.receiveShadow = true; drift.castShadow = i < 10; scene.add(drift);
    }
    // Course gates: poles with stretched banners on both sidelines.
    this.flags = [];
    const poleMat = this.own(new T.MeshStandardMaterial({ color: '#2a3138', metalness: .6, roughness: .35 }));
    const capMat = this.own(new T.MeshStandardMaterial({ color: '#ff7a33', roughness: .5 }));
    const pole = this.own(new T.CylinderGeometry(.028, .036, 2.6, 12)), cap = this.own(new T.SphereGeometry(.055, 12, 8));
    const bannerMat = color => {
      const tex = this.own(new T.CanvasTexture(canvas(256, (c, n) => {
        c.fillStyle = color; c.fillRect(0, 0, n, n);
        c.fillStyle = 'rgba(255,255,255,.92)'; c.fillRect(0, n * .08, n, n * .05); c.fillRect(0, n * .87, n, n * .05);
        c.fillStyle = 'rgba(255,255,255,.9)';
        for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(n * (.18 + k * .2), n * .7); c.lineTo(n * (.28 + k * .2), n * .7); c.lineTo(n * (.42 + k * .2), n * .3); c.lineTo(n * (.32 + k * .2), n * .3); c.fill(); }
        const g = c.createLinearGradient(0, 0, 0, n); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.18)'); c.fillStyle = g; c.fillRect(0, 0, n, n);
      })));
      tex.colorSpace = T.SRGBColorSpace;
      return this.own(new T.MeshStandardMaterial({ map: tex, side: T.DoubleSide, roughness: .9 }));
    };
    const banners = [bannerMat('#e8662a'), bannerMat('#17405c')];
    for (const side of [-1, 1]) for (let row = 0; row < 3; row++) {
      const x = side * (5.8 + row * .9), z = 2.5 - row * 5.5, y = this.groundHeight(x, z);
      for (const dx of [0, 1.3]) {
        const p = new T.Mesh(pole, poleMat); p.position.set(x + dx * side, y + 1.25, z); p.castShadow = true; scene.add(p);
        const c = new T.Mesh(cap, capMat); c.position.set(x + dx * side, y + 2.56, z); scene.add(c);
      }
      const geo = this.own(new T.PlaneGeometry(1.3, .62, 16, 4)); geo.translate(.65, 0, 0);
      const flag = new T.Mesh(geo, banners[row % 2]); flag.position.set(Math.min(x, x + 1.3 * side), y + 2.05, z);
      flag.castShadow = true; scene.add(flag); this.flags.push(flag);
      const rest = geo.attributes.position.array.slice(); flag.userData.rest = rest;
    }
  }

  snowfall(count) {
    const geo = this.own(new T.BufferGeometry());
    const pos = new Float32Array(count * 3), seed = new Float32Array(count * 2);
    const r = rand(5);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = r() * 30 - 15; pos[i * 3 + 1] = r() * 12; pos[i * 3 + 2] = r() * 30 - 20;
      seed[i * 2] = .6 + r() * .9; seed[i * 2 + 1] = r() * 6.28;
    }
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('seed', new T.BufferAttribute(seed, 2));
    this.flakeUniforms = { time: { value: 0 }, drift: { value: 0 }, scale: { value: 300 }, map: { value: this.own(new T.CanvasTexture(softDot(64, .25))) } };
    const mat = this.own(new T.ShaderMaterial({
      uniforms: this.flakeUniforms, transparent: true, depthWrite: false,
      vertexShader: `attribute vec2 seed; uniform float time, drift, scale; varying float vAlpha;
        void main(){
          vec3 p = position;
          p.y = mod(p.y - time * (.55 + seed.x * .45), 12.0);
          p.x = mod(p.x + drift * (1.0 + seed.x * .4) + sin(time * 1.3 + seed.y) * .25 + 15.0, 30.0) - 15.0;
          p.z += cos(time * .9 + seed.y) * .2;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float d = -mv.z;
          gl_PointSize = clamp(scale * .022 * seed.x / d, 1.0, 22.0);
          vAlpha = smoothstep(.4, 1.6, d) * (1.0 - smoothstep(16.0, 26.0, d)) * .85;
        }`,
      fragmentShader: `uniform sampler2D map; varying float vAlpha;
        void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(1.0, 1.0, 1.0, t.a * vAlpha); }`
    }));
    this.flakeCount = count;
    this.flakes = new T.Points(geo, mat); this.flakes.frustumCulled = false; this.scene.add(this.flakes);
  }

  effects() {
    // Powder puffs: soft cloud sprites that billow out and fade.
    const max = 520;
    const geo = this.own(new T.BufferGeometry());
    this.puffPos = new Float32Array(max * 3); this.puffData = new Float32Array(max * 2);
    geo.setAttribute('position', new T.BufferAttribute(this.puffPos, 3));
    geo.setAttribute('data', new T.BufferAttribute(this.puffData, 2));
    this.puffs = Array.from({ length: max }, () => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, size: 1, grow: 1 }));
    this.puffUniforms = { scale: { value: 300 }, map: { value: this.own(new T.CanvasTexture(puffTexture())) }, tint: { value: new T.Color(this.look.sun).lerp(new T.Color('#ffffff'), .75) } };
    const mat = this.own(new T.ShaderMaterial({
      uniforms: this.puffUniforms, transparent: true, depthWrite: false,
      vertexShader: `attribute vec2 data; uniform float scale; varying float vAlpha;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = min(scale * data.x / -mv.z, 360.0); vAlpha = data.y; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 tint; varying float vAlpha;
        void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(tint, t.a * vAlpha); }`
    }));
    this.puffPoints = new T.Points(geo, mat); this.puffPoints.frustumCulled = false; this.puffPoints.renderOrder = 5; this.scene.add(this.puffPoints);

    // Chunks: packed snow fragments that tumble, bounce and settle.
    this.chunkMax = 200;
    this.chunkMesh = new T.InstancedMesh(this.chunkGeo, this.packed, this.chunkMax);
    this.chunkMesh.castShadow = true; this.chunkMesh.receiveShadow = true; this.chunkMesh.count = 0;
    this.chunkMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.scene.add(this.chunkMesh);
    this.chunks = [];
    this.dummy = new T.Object3D();

    // Throw preview
    const dots = 26, dgeo = this.own(new T.BufferGeometry());
    this.previewPos = new Float32Array(dots * 3);
    dgeo.setAttribute('position', new T.BufferAttribute(this.previewPos, 3));
    this.preview = new T.Points(dgeo, this.own(new T.PointsMaterial({ size: .075, map: this.own(new T.CanvasTexture(softDot(64, .5))), transparent: true, opacity: 1, depthWrite: false, color: '#ff8a28', toneMapped:false, fog: false })));
    this.preview.frustumCulled = false; this.preview.visible = false; this.preview.renderOrder = 6; this.scene.add(this.preview);
  }

  puff(at, { count = 10, speed = 1.6, size = .5, life = .9, up = .8, spread = 1, dir = null } = {}) {
    for (let k = 0; k < count; k++) {
      const p = this.puffs.find(q => q.life <= 0); if (!p) return;
      const a = Math.random() * Math.PI * 2, s = speed * (.35 + Math.random() * .75);
      p.x = at.x + (Math.random() - .5) * .1 * spread; p.y = at.y + (Math.random() - .5) * .1; p.z = at.z + (Math.random() - .5) * .1 * spread;
      p.vx = Math.cos(a) * s * spread + (dir ? dir.x * speed * .5 : 0);
      p.vy = up * s * (.6 + Math.random() * .8) + (dir ? dir.y * speed * .3 : 0);
      p.vz = Math.sin(a) * s * spread * .6 + (dir ? dir.z * speed * .5 : 0);
      p.size = size * (.6 + Math.random() * .7); p.grow = 1.2 + Math.random(); p.max = p.life = life * (.7 + Math.random() * .6);
    }
  }
  chunk(at, { count = 6, speed = 2.6, size = .07, up = 2.2, dir = null } = {}) {
    for (let k = 0; k < count; k++) {
      if (this.chunks.length >= this.chunkMax) this.chunks.shift();
      const a = Math.random() * Math.PI * 2, s = speed * (.4 + Math.random() * .8);
      this.chunks.push({
        p: new T.Vector3(at.x, at.y, at.z), v: new T.Vector3(Math.cos(a) * s + (dir?.x || 0), up * (.5 + Math.random()), Math.sin(a) * s * .7 + (dir?.z || 0)),
        r: new T.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6), spin: new T.Vector3(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4),
        s: size * (.55 + Math.random() * .9), age: 0, rest: 2.5 + Math.random() * 2
      });
    }
  }
  burst(at, { power = 1, dir = null, ice = false } = {}) {
    this.puff(at, { count: Math.round(9 * power), speed: 1.5 * power, size: .42 * power, life: .85, dir });
    this.puff(at, { count: Math.round(4 * power), speed: .5, size: .8 * power, life: 1.3, up: .3 });
    this.chunk(at, { count: Math.round((ice ? 9 : 6) * power), speed: 2.2 * power, size: ice ? .05 : .06, dir });
  }

  showPreview(points) {
    if (!points) { this.preview.visible = false; return; }
    const n = this.previewPos.length / 3;
    for (let i = 0; i < n; i++) {
      const p = points[Math.min(points.length - 1, i)];
      this.previewPos[i * 3] = p.x; this.previewPos[i * 3 + 1] = p.y; this.previewPos[i * 3 + 2] = p.z;
    }
    this.preview.geometry.attributes.position.needsUpdate = true;
    this.preview.geometry.setDrawRange(0, Math.min(n, points.length));
    this.preview.visible = true;
  }

  // ------------------------------------------------------------ snow walls
  addWall(fort, { near = false } = {}) {
    const depth = near ? .42 : .48;
    const geo = this.own(blockGeometry(fort.blockW * .97, fort.blockH * .95, depth, fort.x * 3 + fort.z));
    const mesh = this.own(new T.InstancedMesh(geo, this.packed, fort.columns * fort.rows));
    mesh.frustumCulled = false;
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(fort.columns * fort.rows * 3), 3);
    this.scene.add(mesh);
    // A loose skirt of snow banked against the base.
    const skirt = new T.Mesh(this.own(driftGeometry(fort.width + .7, depth + 1.1, .24, fort.x)), this.snow);
    skirt.receiveShadow = true; this.scene.add(skirt);
    const view = { fort, mesh, skirt, depth, state: new Map(), near };
    this.placeWall(view, 0);
    return view;
  }
  placeWall(view, dt) {
    const { fort, mesh } = view;
    if (dt && !view.moving && view.version === fort.version) return;
    view.version = fort.version; view.moving = false;
    const d = this.dummy, color = new T.Color();
    const r = id => hash3(id * 1.7, fort.x, 3.3);
    let i = 0;
    const seen = new Set();
    fort.stacks.forEach((stack, column) => stack.forEach((block, row) => {
      seen.add(block.id);
      let s = view.state.get(block.id);
      const targetY = row * fort.blockH + fort.blockH * .48;
      if (!s) { s = { y: dt ? targetY + .02 : targetY, grow: dt ? 0 : 1 }; view.state.set(block.id, s); }
      s.y = dt ? T.MathUtils.damp(s.y, targetY, 9, dt) : targetY;
      if (s.y > targetY) s.y = Math.max(targetY, s.y - dt * 1.8);
      s.grow = Math.min(1, s.grow + dt * 3.2);
      if (s.grow < 1 || Math.abs(s.y - targetY) > .002) view.moving = true;
      const cracked = block.hp < fort.maxHp, k = r(block.id);
      const stagger = (row % 2 ? 1 : -1) * fort.blockW * .12 * (column === 0 ? 0 : column === fort.columns - 1 ? 0 : 1);
      d.position.set(fort.left + (column + .5) * fort.blockW + stagger + (k - .5) * .05, s.y - (cracked ? .03 : 0), fort.z + (r(block.id + 9) - .5) * .07);
      d.rotation.set((k - .5) * .06 + (cracked ? .07 : 0), (r(block.id + 3) - .5) * .16, (r(block.id + 5) - .5) * .07 + (cracked ? (k - .5) * .2 : 0));
      const shrink = cracked ? .88 : 1, g = T.MathUtils.smootherstep(s.grow, 0, 1);
      d.scale.set(shrink * g * (.95 + k * .1), shrink * g * (.92 + r(block.id + 7) * .12), shrink * g * (.94 + r(block.id + 1) * .1));
      d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
      const tone = .9 + k * .1;
      color.setRGB(tone * (cracked ? .42 : .985), tone * (cracked ? .69 : .99), tone * (cracked ? .96 : 1)); mesh.setColorAt(i, color);
      i++;
    }));
    for (const id of view.state.keys()) if (!seen.has(id)) view.state.delete(id);
    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    view.skirt.position.set(fort.x, -.03, fort.z + .02);
  }
  blockCenter(fort, column, row) {
    return new T.Vector3(fort.left + (column + .5) * fort.blockW, row * fort.blockH + fort.blockH * .5, fort.z);
  }

  // Sky above and bright snow below, as soft reflected light for the figures standing on the court.
  reflect(renderer) {
    const look = this.look, room = new T.Scene();
    const geo = new T.SphereGeometry(20, 32, 16), p = geo.attributes.position, colors = new Float32Array(p.count * 3);
    const sky = new T.Color(look.sky).multiplyScalar(1.25), haze = new T.Color(look.fog), snow = new T.Color(look.ground).lerp(new T.Color(look.snow), .25), c = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 20;
      if (y > 0) c.copy(haze).lerp(sky, Math.min(1, y * 1.6)); else c.copy(haze).lerp(snow, Math.min(1, -y * 3));
      c.toArray(colors, i * 3);
    }
    geo.setAttribute('color', new T.BufferAttribute(colors, 3));
    const dome = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }));
    const glow = new T.Mesh(new T.SphereGeometry(1.6, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(look.sun).multiplyScalar(7) }));
    glow.position.set(...look.sunPos).normalize().multiplyScalar(17);
    room.add(dome, glow);
    const pmrem = new T.PMREMGenerator(renderer);
    this.env = this.own(pmrem.fromScene(room, .03).texture);
    this.ballMat.envMap = this.env; this.ballMat.envMapIntensity = .6; this.ballMat.needsUpdate = true;
    pmrem.dispose(); geo.dispose(); dome.material.dispose(); glow.geometry.dispose(); glow.material.dispose();
    return this.env;
  }

  // ------------------------------------------------------------ athletes
  players() {
    this.kits = [0, 1, 2].map(i => makeKit(this.art.players, i, x => this.own(x), this.look));
    this.splatTex = this.own(new T.CanvasTexture(splatImage(128, 5)));
  }
  athlete(i) {
    const puppet = new Puppet(this.kits[i], x => this.own(x));
    if (this.env) for (const m of puppet.mats) { m.envMap = this.env; m.envMapIntensity = .75; }
    this.scene.add(puppet.root);
    const contact = this.groundShadow(this.scene, 1.2, .55);
    const splatMat = this.own(new T.MeshBasicMaterial({ map: this.splatTex, transparent: true, depthWrite: false, toneMapped: false, color: '#ffffff' }));
    const splat = new T.Mesh(this.plane, splatMat); splat.visible = false; puppet.root.add(splat);
    return { puppet, mesh: puppet.root, flash: puppet.flash, contact, splat, splatLife: 0, index: i };
  }
  splatOn(a, localX, localY) {
    a.splat.visible = true; a.splatLife = 1.4; a.splat.position.set(localX, localY, .24);
    a.splat.rotation.z = Math.random() * 6; a.splat.scale.setScalar(.01);
  }

  addTarget(parent) {
    for (const [i, color] of [0xf4531b,0xffffff,0x153653,0xffb243].entries()) {
      const ring = new T.Mesh(this.own(new T.CircleGeometry(.36 - i*.094,32)),
        this.own(new T.MeshBasicMaterial({color, toneMapped:false})));
      ring.position.set(0,1.06,.36+i*.008);parent.add(ring);
    }
  }
  weather(mode, blizzard, danger, dt, calm) {
    const storm = Math.max(danger, blizzard ? 1 : 0, mode === 'survival' ? .72 : 0);
    this.calm = calm;
    this.scene.fog.density = this.look.fogDensity + .022 * storm;
    this.flakes.geometry.setDrawRange(0, Math.round(this.flakeCount * (calm ? .12 : .52 + storm * .48)));
    this.flakeUniforms.drift.value += calm ? 0 : dt * storm * 3.5;
  }
  // ------------------------------------------------------------ per frame
  update(time, dt, wind, camera) {
    this.lift(time, this.calm);
    this.flakeUniforms.time.value = this.calm ? 0 : time;
    if (!this.calm) this.flakeUniforms.drift.value += dt * (wind * 1.8 + .12);
    for (const flag of this.flags) {
      const p = flag.geometry.attributes.position, rest = flag.userData.rest;
      for (let j = 0; j < p.count; j++) {
        const x = rest[j * 3], y = rest[j * 3 + 1];
        const hold = Math.sin(Math.PI * x / 1.3);
        p.setZ(j, hold * ((.09 * Math.sin(time * 5.2 - x * 4.5 + flag.position.z) + .04 * Math.sin(time * 9 - x * 9 + y * 3)) * (.6 + Math.abs(wind) * 1.4) + wind * .14));
      }
      p.needsUpdate = true;
    }
    // Puffs
    for (let i = 0; i < this.puffs.length; i++) {
      const p = this.puffs[i];
      if (p.life > 0) {
        p.life -= dt;
        const drag = Math.exp(-dt * 3.2);
        p.vx = p.vx * drag + wind * dt * 1.6; p.vy = p.vy * drag - dt * 1.2; p.vz *= drag;
        p.x += p.vx * dt; p.y = Math.max(.02, p.y + p.vy * dt); p.z += p.vz * dt;
        const t = 1 - Math.max(0, p.life) / p.max;
        this.puffPos[i * 3] = p.x; this.puffPos[i * 3 + 1] = p.y; this.puffPos[i * 3 + 2] = p.z;
        this.puffData[i * 2] = p.size * (1 + t * p.grow); this.puffData[i * 2 + 1] = Math.min(1, (1 - t) * 1.6) * (p.life > 0 ? 1 : 0);
      } else this.puffData[i * 2 + 1] = 0;
    }
    this.puffPoints.geometry.attributes.position.needsUpdate = true; this.puffPoints.geometry.attributes.data.needsUpdate = true;
    // Chunks
    const d = this.dummy;
    this.chunks = this.chunks.filter(c => c.age < c.rest + .6);
    this.chunks.forEach((c, i) => {
      c.age += dt;
      if (c.p.y > c.s * .5 || c.v.y > 0) {
        c.v.y -= 15 * dt; c.v.x += wind * dt * .4;
        c.p.addScaledVector(c.v, dt);
        c.r.x += c.spin.x * dt; c.r.y += c.spin.y * dt; c.r.z += c.spin.z * dt;
        if (c.p.y < c.s * .5) { c.p.y = c.s * .5; c.v.y *= -.25; c.v.x *= .5; c.v.z *= .5; c.spin.multiplyScalar(.5); if (Math.abs(c.v.y) < .4) c.v.set(0, 0, 0); }
      }
      const fade = c.age > c.rest ? Math.max(0, 1 - (c.age - c.rest) / .6) : 1;
      d.position.copy(c.p); d.rotation.copy(c.r); d.scale.set(c.s, c.s * .8, c.s).multiplyScalar(fade); d.updateMatrix();
      this.chunkMesh.setMatrixAt(i, d.matrix);
    });
    this.chunkMesh.count = this.chunks.length; this.chunkMesh.instanceMatrix.needsUpdate = true;
  }
  resize(height, pixelRatio) {
    const s = height * pixelRatio / 1.1;
    this.flakeUniforms.scale.value = s; this.puffUniforms.scale.value = s;
  }
  dispose() {
    this.sun.shadow.dispose?.();
    this.chunkMesh.dispose(); this.tracks?.dispose();
    for (const x of this.disposables) x.dispose?.();
  }
}
