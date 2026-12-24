// The little forest village inside the glass. Origin = centre of the glass sphere.
import * as THREE from 'three';
import { Bag, T, rng, box, ball, cyl, cap, ring, lathe, turned, tube, extrude, grid, snowCap, velvet, canvas, tex } from './kit.js';

export const R = 2, INNER = 1.955;
const SNOW = '#f3f1f6';

export function ground(x, z) {
  const r2 = x * x + z * z;
  return -0.98 + 0.2 * (1 - r2 / 3.2) + 0.035 * Math.sin(x * 2.3 + 1) * Math.cos(z * 2.1) + 0.05 * Math.max(0, -z - 0.7);
}

const PATH = new THREE.CatmullRomCurve3([[-0.31, 0, 0.06], [-0.2, 0, 0.4], [-0.27, 0, 0.8], [-0.12, 0, 1.2], [-0.1, 0, 1.62]].map(p => new THREE.Vector3(...p)));

export function buildVillage() {
  const world = new THREE.Group(), rand = rng(77);
  const std = (o, rim, gl) => velvet(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), rim, gl);
  const mats = {
    matte: std({ roughness: 0.82 }, 0.7),
    snow: std({ roughness: 0.88 }, 0.35, 5),
    gloss: std({ roughness: 0.28 }, 0.3),
    metal: std({ roughness: 0.3, metalness: 0.9 }, 0),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    win: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
  const bag = new Bag(), blobs = [], bulbs = [], spots = [];
  const place = (x, z, ry = 0, s = 1, dy = 0) => T(x, ground(x, z) + dy, z, 0, ry, 0, s);
  const shade = (x, z, r, a = 0.5) => blobs.push([x, z, r, a]);
  const bulbAt = (x, y, z, c, r = 0.017) => bulbs.push({ p: new THREE.Vector3(x, y, z).applyMatrix4(bag.top()), c, r });

  /* ---------- cedars ---------- */
  function cedar(x, z, h, { deep = '#2f6b57', tip = '#5fa07a', lights = 0, tiers = 4, snow = 1, seed = 1 } = {}) {
    bag.push(place(x, z, seed, h));
    shade(x, z, h * 0.36, 0.55);
    bag.add('matte', cyl(0.045, 0.062, 0.24, 12), '#7a5238', T(0, 0.08, 0));
    const k = 9;
    for (let i = 0; i < tiers; i++) {
      const f = i / (tiers - 1), rad = 0.30 - 0.175 * f, hh = 0.40 - 0.09 * f, top = 0.54 + 0.46 * f, ph = i * 1.7 + seed;
      const surf = (u, t, off = 0) => {
        const a = u * Math.PI * 2, w = Math.cos(k * a + ph), e = t * t;
        const r = rad * (Math.pow(t, 0.82) * (1 + 0.075 * w * e)) + off;
        return [r * Math.cos(a), top - hh * (0.86 * Math.pow(t, 1.25) + 0.14 * e * e) - 0.022 * w * e + off * 0.8, r * Math.sin(a)];
      };
      bag.add('matte', grid(72, 14, (u, t) => {
        if (t <= 0.8) return surf(u, t / 0.8);
        const q = (t - 0.8) / 0.2, p = surf(u, 1), s = 1 - q * 0.62; // curl under the skirt
        return [p[0] * s, p[1] - 0.018 * Math.sin(q * Math.PI) + q * 0.05, p[2] * s];
      }, true), deep, null, { top: tip, low: 0.72 });
      if (snow) bag.add('snow', grid(72, 12, (u, t) => {
        const a = u * Math.PI * 2;
        const end = (0.56 + 0.1 * f) * snow + 0.13 * Math.cos(k * a + ph) + 0.05 * Math.sin(4 * a + ph * 3);
        return surf(u, Math.min(1, t * end), 0.017 * (Math.sqrt(Math.max(0, 1 - t ** 5)) * 1.2 - 0.2));
      }, true), SNOW);
      if (lights) {
        const n = Math.round(13 - 6 * f), cols = ['#ff5a3c', '#ffc53d', '#59c9ff', '#ff8fb8', '#8be36b'];
        for (let j = 0; j < n; j++) {
          const p = surf((j + 0.5 * (i % 2)) / n, 0.93, 0.012);
          bulbAt(p[0], p[1] + 0.012 * Math.sin(j * 2), p[2], cols[(j + i) % 5], 0.0205);
        }
      }
    }
    if (lights) {
      const st = extrude(s => { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? 0.026 : 0.054; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); }, 0.012, 0.009);
      bag.add('glow', st, '#ffc44d', T(0, 1.055, 0, 0, -seed, 0), { hdr: 2.6 });
    }
    bag.pop();
  }
  cedar(0.95, -0.62, 1.72, { lights: 1, tiers: 5, deep: '#2a6450', tip: '#4f9672', seed: 0.6 });
  cedar(-1.24, -0.72, 1.12, { seed: 2.2 });
  cedar(-0.8, -1.28, 1.42, { deep: '#2b5f57', tip: '#5a9a86', seed: 3.4 });
  cedar(0.12, -1.42, 1.58, { deep: '#2f6b57', seed: 4.6 });
  cedar(1.45, -0.12, 0.8, { deep: '#3a7a58', tip: '#77b27c', tiers: 3, seed: 5.3 });
  cedar(1.36, -0.98, 0.98, { deep: '#2b5f57', tip: '#5a9a86', seed: 1.2 });
  cedar(-1.55, -0.22, 0.62, { deep: '#3a7a58', tip: '#77b27c', tiers: 3, seed: 2.9 });

  /* ---------- round orange tree ---------- */
  bag.push(place(-1.24, 0.24, 0.4, 0.95));
  shade(-1.24, 0.24, 0.3, 0.5);
  bag.add('matte', turned([[0.075, 0], [0.05, 0.08], [0.043, 0.25], [0.06, 0.4]], 14, 16), '#86603f');
  [[0, 0.56, 0, 0.235], [0.16, 0.48, 0.05, 0.16], [-0.16, 0.49, 0.03, 0.165], [0.02, 0.47, 0.17, 0.155], [0, 0.49, -0.16, 0.16]].forEach(([x, y, z, r], i) => {
    bag.add('matte', ball(r, 26, 18), '#4f8f52', T(x, y, z, 0, 0, 0, [1, 0.9, 1]), { top: '#8dbf63', low: 0.68 });
    bag.push(T(x, y, z)).add('snow', snowCap(r, r * 0.9, r, 0.95, 0.024, 5, i * 2), SNOW).pop();
  });
  [[0.12, 0.42, 0.2], [-0.1, 0.45, 0.19], [-0.27, 0.42, 0.08], [0.27, 0.42, 0.12], [0.02, 0.55, 0.225]].forEach(p => {
    bag.add('gloss', ball(0.036, 16, 12), '#f58a26', T(...p, 0, 0, 0, [1, 0.9, 1]));
    bag.add('matte', ball(0.01, 8, 6), '#3c6b36', T(p[0], p[1] + 0.034, p[2]));
  });
  bag.pop();

  /* ---------- cottage ---------- */
  const H = { x: -0.44, z: -0.5, ry: 0.26, s: 1.2 };
  bag.push(place(H.x, H.z, H.ry, H.s, -0.02));
  shade(H.x, H.z, 0.82, 0.62);
  const w = 0.98, d = 0.8, hw = 0.46, hr = 0.88, al = Math.atan((hr - hw) / (w / 2)), sa = Math.sin(al), ca = Math.cos(al), L = (w / 2 + 0.13) / ca;
  const PL = '#f6e7c9', WD = '#9a6540', WDD = '#7a4c30';
  bag.add('matte', box(w + 0.07, 0.13, d + 0.07, 0.03), '#a79c94', T(0, 0.045, 0));
  for (let i = 0; i < 13; i++) bag.add('matte', box(0.09 + rand() * 0.03, 0.05, 0.03, 0.014), ['#b8ada3', '#988d88', '#c6b9aa'][i % 3], T(-0.47 + i * 0.079, 0.05 + (i % 2) * 0.035, d / 2 + 0.035));
  bag.add('matte', extrude(s => { s.moveTo(-w / 2, 0.08); s.lineTo(w / 2, 0.08); s.lineTo(w / 2, hw); s.lineTo(0, hr); s.lineTo(-w / 2, hw); s.closePath(); }, d - 0.03, 0.014), PL, null, { low: 0.78 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bag.add('matte', box(0.065, hw - 0.04, 0.065, 0.015), WD, T(sx * w / 2, hw / 2 + 0.06, sz * d / 2));
  bag.add('matte', box(w + 0.04, 0.055, 0.05, 0.014), WD, T(0, hw + 0.01, d / 2 + 0.005));
  bag.add('matte', box(0.045, 0.32, 0.035, 0.01), WD, T(0, hw + 0.17, d / 2 + 0.005));
  for (const s of [-1, 1]) bag.add('matte', box(0.038, 0.21, 0.032, 0.01), WD, T(s * 0.17, hw + 0.1, d / 2 + 0.005, 0, 0, s * 0.62));
  // roof slabs, barge boards and scalloped shingles
  const roof = (q, n, side) => [side * (q * ca + n * sa), hr + 0.03 - q * sa + n * ca];
  const tiles = ['#d9694a', '#e07a55', '#cc5b41', '#e58a62'];
  for (const s of [-1, 1]) {
    const [mx, my] = roof(L / 2, 0, s);
    bag.add('matte', box(L, 0.045, d + 0.2, 0.016), '#a8482f', T(mx, my, 0, 0, 0, -s * al));
    for (const e of [-1, 1]) { const [bx, by] = roof(L / 2 - 0.005, -0.012, s); bag.add('matte', box(L + 0.03, 0.075, 0.035, 0.014), '#f1dfbd', T(bx, by, e * (d / 2 + 0.105), 0, 0, -s * al)); }
    for (let r = 0; r < 8; r++) for (let c = 0; c < 9; c++) {
      const q = L - 0.03 - r * 0.103, zz = -0.44 + (c + (r % 2) * 0.5) * 0.105;
      if (zz > 0.47) continue;
      const [tx, ty] = roof(q, 0.03, s);
      bag.add('matte', cyl(0.06, 0.06, 0.02, 14), tiles[Math.floor(rand() * 4)], T(tx, ty, zz, 0, 0, -s * (al - 0.13)), { low: 1 });
    }
    for (let i = 0; i < 9; i++) { // icicles
      const [ix, iy] = roof(L, -0.01, s), len = 0.03 + rand() * 0.065;
      bag.add('gloss', new THREE.ConeGeometry(0.011, len, 7), '#d7ecfb', T(ix, iy - len / 2, -0.42 + i * 0.105 + rand() * 0.03, Math.PI, 0, 0));
    }
  }
  // snow blanket draped over the ridge
  bag.add('snow', grid(64, 44, (u, t) => {
    const z = (u - 0.5) * (d + 0.24), v = t * 2 - 1, s = Math.sign(v) || 1;
    const end = 0.66 + 0.1 * Math.sin(z * 11 + s * 1.3) + 0.055 * Math.sin(z * 23 + s * 2);
    const q = Math.abs(v) * L * end, e = Math.sqrt(Math.max(0, 1 - v ** 10)) * Math.sqrt(Math.max(0, 1 - Math.abs(u * 2 - 1) ** 16));
    const n = 0.02 + 0.062 * e, k = Math.tanh(q / 0.09), nl = Math.hypot(sa * k, ca);
    return [s * (q * ca) + s * n * sa * k / nl, hr + 0.045 - (Math.sqrt((q * sa) ** 2 + 0.0016) - 0.04) + n * ca / nl, z];
  }), SNOW);
  // door
  const arch = (hw2, h) => s => { s.moveTo(-hw2, 0); s.lineTo(hw2, 0); s.lineTo(hw2, h); s.absarc(0, h, hw2, 0, Math.PI); s.lineTo(-hw2, 0); };
  bag.push(T(-0.16, 0.09, d / 2 + 0.012));
  bag.add('matte', extrude(arch(0.145, 0.22), 0.02, 0.012), '#fbf0d9');
  bag.add('matte', extrude(arch(0.112, 0.22), 0.02, 0.008), '#3f8f86', T(0, 0.005, 0.02));
  for (const x of [-0.055, 0, 0.055]) bag.add('matte', box(0.006, 0.27, 0.005, 0.002), '#2f6f69', T(x, 0.145, 0.04));
  bag.add('metal', ball(0.015, 12, 10), '#ffcf6b', T(0.08, 0.15, 0.052));
  bag.add('matte', ring(0.052, 0.018, 8, 22), '#3f7f4a', T(0, 0.255, 0.05));
  for (let i = 0; i < 7; i++) bag.add('gloss', ball(0.0085, 8, 6), '#e2452f', T(Math.cos(i * 0.9) * 0.052, 0.255 + Math.sin(i * 0.9) * 0.052, 0.068));
  bag.add('matte', box(0.03, 0.02, 0.012, 0.005), '#e2452f', T(-0.014, 0.203, 0.07, 0, 0, 0.5)).add('matte', box(0.03, 0.02, 0.012, 0.005), '#e2452f', T(0.014, 0.203, 0.07, 0, 0, -0.5));
  bag.add('matte', box(0.36, 0.035, 0.15, 0.014), '#b9aca0', T(0, -0.06, 0.07));
  bag.pop();
  // windows
  function windowAt(m, ww = 0.2, hh = 0.2, shutters = true) {
    bag.push(m);
    bag.add('matte', box(ww + 0.05, hh + 0.05, 0.03, 0.012), '#fbf0d9');
    bag.add('win', box(ww, hh, 0.012, 0.004), '#ff9a3c', T(0, 0, 0.014), { hdr: 1.5, top: '#ffd28a' });
    bag.add('matte', box(0.014, hh, 0.014, 0.004), '#fbf0d9', T(0, 0, 0.022)).add('matte', box(ww, 0.014, 0.014, 0.004), '#fbf0d9', T(0, 0.01, 0.022));
    bag.add('matte', box(ww + 0.09, 0.028, 0.06, 0.01), WD, T(0, -hh / 2 - 0.03, 0.022));
    bag.add('snow', grid(24, 10, (u, t) => { const x = (u - 0.5) * (ww + 0.07), e = Math.sqrt(Math.max(0, 1 - Math.abs(u * 2 - 1) ** 6)) * Math.sin(t * Math.PI) ** 0.6; return [x, -hh / 2 - 0.018 + 0.026 * e, 0.0 + t * 0.055]; }).scale(1, 1, 1), SNOW);
    if (shutters) for (const s of [-1, 1]) {
      bag.add('matte', box(0.065, hh + 0.02, 0.018, 0.008), '#3f8f86', T(s * (ww / 2 + 0.065), 0, 0.012));
      for (let i = 0; i < 4; i++) bag.add('matte', box(0.042, 0.012, 0.01, 0.004), '#57a99f', T(s * (ww / 2 + 0.065), -hh / 2 + 0.035 + i * (hh / 4), 0.022));
    }
    bag.pop();
  }
  windowAt(T(0.225, 0.275, d / 2 + 0.012), 0.17, 0.18);
  windowAt(T(w / 2 + 0.012, 0.28, 0, 0, Math.PI / 2, 0), 0.24, 0.18);
  windowAt(T(-w / 2 - 0.012, 0.28, 0, 0, -Math.PI / 2, 0), 0.24, 0.18);
  windowAt(T(0, 0.28, -d / 2 - 0.012, 0, Math.PI, 0), 0.24, 0.18);
  bag.add('matte', cyl(0.062, 0.062, 0.03, 24), '#fbf0d9', T(0, hw + 0.16, d / 2 + 0.03, Math.PI / 2, 0, 0));
  bag.add('win', cyl(0.044, 0.044, 0.02, 24), '#ffb258', T(0, hw + 0.16, d / 2 + 0.04, Math.PI / 2, 0, 0), { hdr: 1.7 });
  // chimney
  bag.push(T(0.27, 0.86, -0.18));
  for (let r = 0; r < 6; r++) for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, off = r % 2 ? 0.018 : -0.018;
    bag.add('matte', box(0.095, 0.036, 0.05, 0.008), ['#b5634a', '#c47759', '#a4553f'][Math.floor(rand() * 3)], T(Math.cos(a) * 0.05 + Math.sin(a) * off, -0.13 + r * 0.04, Math.sin(a) * 0.05 + Math.cos(a) * off, 0, Math.PI / 2 - a, 0), { low: 0.9 });
  }
  bag.add('matte', box(0.19, 0.035, 0.19, 0.012), '#8b7f7a', T(0, 0.12, 0));
  bag.add('snow', ring(0.07, 0.03, 10, 24), SNOW, T(0, 0.15, 0, Math.PI / 2, 0, 0, [1, 1, 0.8]));
  const smokeAt = new THREE.Vector3(0, 0.18, 0).applyMatrix4(bag.top());
  bag.pop();
  // fairy lights along the front gable
  const cols = ['#ffd36b', '#ff7a4d', '#ffe9b0', '#8fd6ff', '#ff9ec2'];
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const [bx, by] = roof(0.04 + i * 0.118, -0.075 - 0.014 * Math.sin(i * Math.PI / 1.5), s);
    if (i || s > 0) bulbAt(bx, by, d / 2 + 0.128, cols[(i + (s > 0 ? 0 : 2)) % 5], 0.0145);
  }
  const winLight = new THREE.Vector3(0.05, 0.3, d / 2 + 0.42).applyMatrix4(bag.top());
  const winLight2 = new THREE.Vector3(w / 2 + 0.35, 0.3, 0).applyMatrix4(bag.top());
  bag.pop();

  /* ---------- path of round pavers ---------- */
  const pavers = [];
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {
    const t = (i + 0.35 + (s > 0 ? 0.4 : 0)) / 12.6, p = PATH.getPointAt(Math.min(1, t)), tg = PATH.getTangentAt(Math.min(1, t));
    const x = p.x - tg.z * s * 0.062 + (rand() - 0.5) * 0.02, z = p.z + tg.x * s * 0.062, r = 0.048 + rand() * 0.018;
    if (Math.hypot(x, z) > 1.62) continue;
    bag.add('matte', turned([[0, 0.02], [r * 0.7, 0.021], [r, 0.012], [r * 1.02, -0.02]], 12, 10), ['#e0cdb2', '#cdb9a2', '#ecdcc0', '#c4b2a2'][Math.floor(rand() * 4)], T(x, ground(x, z) + 0.009, z, 0, rand() * 6, 0, [1, 1, 0.86]), { low: 0.85 });
    pavers.push([x, z, r]);
  }

  /* ---------- lamp post, mailbox, signpost ---------- */
  const lampXZ = [-0.66, 0.3];
  bag.push(place(...lampXZ, 0.3, 1.08));
  shade(...lampXZ, 0.12, 0.5);
  bag.add('matte', turned([[0.055, 0], [0.05, 0.03], [0.022, 0.06], [0.016, 0.12], [0.016, 0.42], [0.024, 0.45], [0.012, 0.47]], 14, 30), '#3b4a48');
  bag.add('matte', cyl(0.05, 0.03, 0.02, 6), '#3b4a48', T(0, 0.475, 0));
  bag.add('glow', cyl(0.046, 0.032, 0.085, 6), '#ff9d3f', T(0, 0.525, 0), { hdr: 2.6, top: '#ffd894' });
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; bag.add('matte', box(0.006, 0.09, 0.006, 0.002), '#3b4a48', T(Math.sin(a) * 0.041, 0.525, Math.cos(a) * 0.041)); }
  bag.add('matte', new THREE.ConeGeometry(0.068, 0.05, 6), '#3b4a48', T(0, 0.592, 0));
  bag.push(T(0, 0.568, 0)).add('snow', snowCap(0.066, 0.054, 0.066, 1.2, 0.014, 4, 1), SNOW).pop();
  bag.add('matte', ring(0.03, 0.012, 8, 18), '#3f7f4a', T(0, 0.4, 0.02)).add('gloss', ball(0.01, 8, 6), '#e2452f', T(0, 0.372, 0.034));
  const lampPos = new THREE.Vector3(0, 0.53, 0).applyMatrix4(bag.top());
  bag.pop();

  bag.push(place(0.13, 0.16, 0.35, 1));
  shade(0.13, 0.16, 0.1, 0.45);
  bag.add('matte', box(0.028, 0.2, 0.028, 0.008), WDD, T(0, 0.09, 0));
  bag.add('matte', extrude(s => { s.moveTo(-0.048, 0); s.lineTo(0.048, 0); s.lineTo(0.048, 0.045); s.absarc(0, 0.045, 0.048, 0, Math.PI); s.lineTo(-0.048, 0); }, 0.12, 0.008), '#e9b23f', T(0, 0.19, 0));
  bag.add('matte', box(0.055, 0.007, 0.006, 0.002), '#7a4c30', T(0, 0.235, 0.069));
  bag.add('matte', box(0.008, 0.06, 0.014, 0.003), '#d8472f', T(0.062, 0.255, 0)).add('matte', box(0.008, 0.024, 0.034, 0.003), '#d8472f', T(0.062, 0.28, 0.012));
  bag.push(T(0, 0.235, 0)).add('snow', snowCap(0.055, 0.056, 0.076, 1.15, 0.018, 4, 2), SNOW).pop();
  bag.pop();

  /* ---------- fence ---------- */
  for (const [a0, a1] of [[0.3, 1.12], [-1.05, -0.28]]) {
    const rf = 1.47, n = Math.round((a1 - a0) * rf / 0.095);
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * i / n, x = Math.sin(a) * rf, z = Math.cos(a) * rf, hh = 0.125 + rand() * 0.015;
      bag.push(place(x, z, a, 1, -0.01));
      shade(x, z, 0.055, 0.35);
      bag.add('matte', extrude(s => { s.moveTo(-0.02, 0); s.lineTo(0.02, 0); s.lineTo(0.02, hh); s.quadraticCurveTo(0.016, hh + 0.022, 0, hh + 0.03); s.quadraticCurveTo(-0.016, hh + 0.022, -0.02, hh); s.closePath(); }, 0.012, 0.006), '#fbf3e4', null, { low: 0.75 });
      bag.push(T(0, hh + 0.012, 0)).add('snow', snowCap(0.026, 0.02, 0.016, 1.3, 0.012, 3, i), SNOW).pop();
      bag.pop();
      if (i < n) { const b = a + (a1 - a0) / n / 2, bx = Math.sin(b) * (rf - 0.014), bz = Math.cos(b) * (rf - 0.014); for (const y of [0.045, 0.1]) bag.add('matte', box(0.1, 0.018, 0.012, 0.005), '#efe3cd', place(bx, bz, b, 1, y - 0.01)); }
    }
  }

  /* ---------- campfire ---------- */
  const F = [0.6, 0.56];
  bag.push(place(...F));
  shade(...F, 0.2, 0.75);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; bag.add('matte', ball(0.034, 12, 9), ['#9b9390', '#b3a9a2', '#857d7c'][i % 3], T(Math.cos(a) * 0.125, 0.012, Math.sin(a) * 0.125, 0, -a, 0, [0.9, 0.75, 1.1])); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; bag.add('matte', cap(0.017, 0.12, 9), '#6d4630', T(Math.cos(a) * 0.045, 0.05, Math.sin(a) * 0.045, Math.sin(a) * 0.75, 0, Math.cos(a) * -0.75 + Math.PI)); }
  bag.add('glow', ball(0.05, 12, 8), '#ff4a12', T(0, 0.015, 0, 0, 0, 0, [1, 0.35, 1]), { hdr: 2 });
  bag.pop();
  const fire = new THREE.Group();
  fire.position.set(F[0], ground(...F) + 0.03, F[1]);
  const flameGeo = (r, h, c1, c2, k) => {
    const b = new Bag();
    b.add('glow', turned([[0, 0], [r * 0.8, h * 0.1], [r, h * 0.28], [r * 0.62, h * 0.6], [r * 0.16, h * 0.9], [0, h]], 16, 24), c1, null, { hdr: k, top: c2 });
    return b.build(mats, new THREE.Group()).glow;
  };
  const outer = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.86, depthWrite: false });
  const flames = [[0, 0, 0.062, 0.21, '#ff7a1c', '#ff3d0a', 2.2], [0.03, 0.012, 0.034, 0.13, '#ff8a22', '#ff4a10', 2.2], [-0.032, 0.008, 0.032, 0.12, '#ff8a22', '#ff4a10', 2.2], [0, 0.03, 0.036, 0.12, '#ffe08a', '#ffb02e', 3]].map(([x, z, r, h, a, b, k]) => {
    const m = flameGeo(r, h, a, b, k); m.position.set(x, 0, z); fire.add(m);
    if (k < 3) { m.material = outer; m.renderOrder = 2; } // see-through outer flame over a bright core
    return m;
  });
  world.add(fire);
  // log stools
  for (const [x, z] of [[1.0, 0.66], [0.62, 0.98]]) {
    bag.push(place(x, z, x * 3));
    shade(x, z, 0.12, 0.6);
    bag.add('matte', cyl(0.085, 0.09, 0.11, 18), '#8a5a3a', T(0, 0.045, 0));
    bag.add('matte', cyl(0.074, 0.074, 0.006, 18), '#e2bd8c', T(0, 0.102, 0)).add('matte', ring(0.045, 0.003, 5, 20), '#c79a68', T(0, 0.105, 0, Math.PI / 2, 0, 0));
    bag.pop();
  }
  bag.push(place(0.62, 0.98)).push(T(0, 0.1, 0)).add('snow', snowCap(0.08, 0.02, 0.08, 1.5, 0.018, 4, 3, 0.08), SNOW).pop().pop();

  /* ---------- presents ---------- */
  function present(m, s, c, rib) {
    bag.push(m);
    bag.add('matte', box(s, s * 0.8, s, 0.01), c, T(0, s * 0.4, 0)).add('matte', box(s * 1.08, s * 0.2, s * 1.08, 0.008), c, T(0, s * 0.8, 0), { low: 1 });
    bag.add('gloss', box(s * 0.2, s * 0.93, s * 1.1, 0.004), rib, T(0, s * 0.45, 0)).add('gloss', box(s * 1.1, s * 0.93, s * 0.2, 0.004), rib, T(0, s * 0.45, 0));
    for (const k of [-1, 1]) bag.add('gloss', ring(s * 0.16, s * 0.055, 8, 16), rib, T(k * s * 0.16, s * 1.02, 0, 0.3, 0, k * 0.5, [1, 0.75, 1]));
    bag.pop();
  }
  shade(0.98, -0.2, 0.3, 0.4);
  present(place(0.86, -0.13, 0.3), 0.13, '#d9553f', '#ffe3a1');
  present(place(1.07, -0.2, -0.25), 0.16, '#5a9fb8', '#fff3dc');
  present(place(1.03, -0.02, 0.7), 0.09, '#f0b745', '#d9553f');

  /* ---------- holly bushes and stones ---------- */
  for (const [x, z, s] of [[0.27, -0.24, 0.9], [-1.05, -0.12, 1.05], [1.42, 0.3, 0.85], [-1.38, 0.62, 0.8]]) {
    bag.push(place(x, z, x * 5, s));
    shade(x, z, 0.17 * s, 0.5);
    [[0, 0.07, 0, 0.1], [0.085, 0.05, 0.02, 0.075], [-0.085, 0.052, 0.01, 0.078]].forEach(([a, b, c, r], i) => {
      bag.add('matte', ball(r, 18, 12), '#356b4a', T(a, b, c), { top: '#5b9a63', low: 0.6 });
      bag.push(T(a, b, c)).add('snow', snowCap(r, r, r, 0.85, 0.016, 5, i + x * 4), SNOW).pop();
    });
    for (let i = 0; i < 9; i++) { const a = -0.3 + i * 0.45; bag.add('gloss', ball(0.012, 8, 6), '#e2402c', T(Math.cos(a) * 0.12, 0.055 + 0.02 * (i % 3), Math.sin(a) * 0.092)); }
    bag.pop();
  }
  for (const [x, z, s] of [[0.36, 1.25, 0.07], [-0.5, 1.2, 0.055], [1.52, 0.02, 0.06]]) {
    shade(x, z, s * 1.5, 0.5);
    bag.push(place(x, z, x * 9)).add('matte', ball(s, 14, 10), '#9a9294', T(0, s * 0.3, 0, 0, 0, 0, [1.2, 0.75, 1])).push(T(0, s * 0.3, 0)).add('snow', snowCap(s * 1.2, s * 0.75, s, 1, 0.014, 4, x), SNOW).pop().pop();
  }

  /* ---------- snowman ---------- */
  const sm = new THREE.Group(), sb = new Bag(), SM = [-0.88, 0.8];
  shade(...SM, 0.2, 0.6);
  sm.position.set(SM[0], ground(...SM), SM[1]); sm.rotation.y = 0.45;
  sb.add('snow', ball(0.145, 30, 22), '#f5f3f8', T(0, 0.115, 0, 0, 0, 0, [1, 0.93, 1]));
  sb.add('snow', ball(0.115, 30, 22), '#f8f6fa', T(0, 0.315, 0));
  for (const s of [-1, 1]) {
    sb.add('gloss', ball(0.014, 12, 10), '#33292b', T(s * 0.042, 0.335, 0.103, 0, 0, 0, [1, 1.25, 0.6]));
    sb.add('matte', ball(0.017, 12, 8), '#ffb3a6', T(s * 0.068, 0.3, 0.088, 0, s * 0.6, 0, [1, 0.7, 0.3]));
    sb.add('matte', tube([[s * 0.12, 0.16, 0], [s * 0.2, 0.215, 0.01], [s * 0.265, 0.25, 0.02]], 0.0085, 10, 6), '#7a5238');
    sb.add('matte', tube([[s * 0.215, 0.225, 0.01], [s * 0.235, 0.265, 0.02]], 0.006, 6, 5), '#7a5238');
  }
  sb.add('matte', new THREE.ConeGeometry(0.017, 0.075, 10), '#f0822e', T(0, 0.315, 0.145, Math.PI / 2, 0, 0));
  sb.add('matte', tube([[-0.026, 0.283, 0.108], [0, 0.274, 0.113], [0.026, 0.283, 0.108]], 0.004, 8, 5), '#4a3a38');
  sb.add('matte', ring(0.09, 0.028, 10, 28), '#4f9a8f', T(0, 0.215, 0, Math.PI / 2, 0, 0, [1, 1, 0.8])).add('matte', box(0.05, 0.12, 0.02, 0.009), '#4f9a8f', T(0.055, 0.15, 0.115, -0.15, 0, 0.15));
  sb.add('matte', cyl(0.05, 0.068, 0.085, 20), '#d8553d', T(0.022, 0.445, -0.005, 0, 0, -0.18)).add('matte', ring(0.066, 0.009, 8, 24), '#b8402c', T(0.015, 0.405, -0.005, Math.PI / 2, 0.18, 0));
  for (const y of [0.09, 0.15]) sb.add('gloss', ball(0.012, 10, 8), '#5a4640', T(0, y, 0.138, 0, 0, 0, [1, 1, 0.6]));
  sb.build(mats, sm);
  world.add(sm);

  /* ---------- villagers ---------- */
  function villager(o) {
    const g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), eyes = new THREE.Group();
    const sit = o.sit, b = new Bag(), h = new Bag(), e = new Bag(), y0 = sit ? 0.075 : 0.055;
    // legs + boots
    for (const s of [-1, 1]) {
      if (sit) b.add('matte', cap(0.027, 0.05, 12), o.fur, T(s * 0.036, y0 + 0.012, 0.05, Math.PI / 2 - 0.15, 0, 0)).add('matte', ball(0.034, 14, 10), o.boot, T(s * 0.037, y0 - 0.004, 0.105, -0.3, 0, 0, [0.95, 1.1, 0.85]));
      else b.add('matte', cap(0.026, 0.03, 12), o.fur, T(s * 0.034, 0.04, 0)).add('matte', ball(0.034, 14, 10), o.boot, T(s * 0.035, 0.018, 0.008, 0, 0, 0, [0.95, 0.75, 1.25]));
    }
    b.add('matte', turned([[0, 0], [0.066, 0.006], [0.078, 0.04], [0.062, 0.1], [0.036, 0.14], [0, 0.15]], 26, 26), o.coat, T(0, y0, 0), { low: 0.7 });
    b.add('matte', ring(0.074, 0.0085, 8, 30), o.trim, T(0, y0 + 0.03, 0, Math.PI / 2, 0, 0));
    for (const y of [0.066, 0.092]) b.add('gloss', ball(0.007, 8, 6), o.trim, T(0, y0 + y, 0.077 - (y - 0.05) * 0.42));
    // arms
    o.arms.forEach(([x, y, z, rx, rz], i) => {
      const s = i ? 1 : -1;
      b.push(T(s * 0.058, y0 + 0.108, 0.004, rx, 0, rz * s));
      b.add('matte', cap(0.021, 0.05, 10), o.coat, T(0, -0.032, 0)).add('matte', ring(0.019, 0.007, 7, 16), o.trim, T(0, -0.062, 0, Math.PI / 2, 0, 0)).add('matte', ball(0.022, 12, 10), o.fur, T(0, -0.077, 0));
      b.pop();
    });
    // scarf
    b.add('matte', ring(0.05, 0.022, 10, 26), o.scarf, T(0, y0 + 0.142, 0, Math.PI / 2, 0, 0, [1, 1, 0.85])).add('matte', box(0.036, 0.085, 0.016, 0.007), o.scarf, T(0.035, y0 + 0.095, 0.07, -0.25, 0, 0.12));
    if (o.tail === 'puff') b.add('matte', ball(0.03, 12, 10), '#fffaf2', T(0, y0 + 0.035, -0.082));
    if (o.tail === 'long') b.add('matte', tube([[0, y0 + 0.03, -0.07], [0.02, y0 + 0.04, -0.13], [0.05, y0 + 0.11, -0.145], [0.035, y0 + 0.16, -0.13]], 0.015, 16, 8), o.fur);
    // head
    head.position.y = y0 + 0.225;
    h.add('matte', ball(0.112, 34, 24), o.fur, T(0, 0, 0, 0, 0, 0, [1.08, 0.93, 0.98]), { low: 0.85 });
    h.add('matte', ball(0.046, 20, 14), o.snout, T(0, -0.032, 0.088, 0, 0, 0, [1.15, 0.78, 0.75]), { low: 0.95 });
    h.add('gloss', ball(0.014, 12, 10), o.nose, T(0, -0.012, 0.121, 0, 0, 0, [1.25, 0.8, 0.7]));
    h.add('matte', tube([[-0.016, -0.036, 0.119], [-0.007, -0.043, 0.121], [0, -0.036, 0.1225], [0.007, -0.043, 0.121], [0.016, -0.036, 0.119]], 0.0025, 14, 5), '#4d3530');
    for (const s of [-1, 1]) {
      h.add('matte', ball(0.02, 14, 10), o.blush, T(s * 0.078, -0.03, 0.072, 0, s * 0.75, 0, [1, 0.68, 0.3]), { low: 1 });
      e.add('gloss', ball(0.0175, 16, 12), '#2a2022', T(s * 0.05, 0, 0, 0, s * 0.42, 0, [0.78, 1.25, 0.5]));
      e.add('glow', ball(0.0052, 8, 6), '#ffffff', T(s * 0.05 - 0.004, 0.009, 0.0095), { hdr: 1.1 });
      if (o.ears === 'round') h.add('matte', ball(0.04, 18, 14), o.fur, T(s * 0.082, 0.082, -0.005, 0, 0, 0, [1, 1, 0.6])).add('matte', ball(0.025, 14, 10), o.inner, T(s * 0.082, 0.082, 0.016, 0, 0, 0, [1, 1, 0.4]));
      if (o.ears === 'long') h.add('matte', cap(0.027, 0.12, 14), o.fur, T(s * 0.05, 0.165, -0.01, -0.1, 0, -s * 0.16, [1, 1, 0.65])).add('matte', cap(0.0145, 0.1, 10), o.inner, T(s * 0.05, 0.162, 0.006, -0.1, 0, -s * 0.16, [1, 1, 0.5]));
      if (o.ears === 'cat') h.add('matte', new THREE.ConeGeometry(0.042, 0.075, 18), o.fur, T(s * 0.074, 0.098, 0, 0, 0, -s * 0.42, [1, 1, 0.65])).add('matte', new THREE.ConeGeometry(0.024, 0.046, 14), o.inner, T(s * 0.072, 0.093, 0.017, 0, 0, -s * 0.42, [1, 1, 0.5]));
    }
    if (o.hat) {
      h.push(T(0, 0.045, -0.012, -0.12, 0, 0));
      h.add('matte', new THREE.SphereGeometry(0.108, 26, 12, 0, Math.PI * 2, 0, 1.45), o.hat, T(0, 0, 0, 0, 0, 0, [0.98, 0.8, 0.95])).add('matte', ring(0.101, 0.019, 10, 32), '#fff4e2', T(0, 0.012, 0, Math.PI / 2, 0, 0, [1, 1, 1.1])).add('matte', ball(0.029, 14, 10), '#fff4e2', T(0, 0.098, 0));
      h.pop();
    }
    if (o.extra) o.extra(b, y0);
    eyes.position.set(0, 0.012, 0.0965);
    b.build(mats, body); h.build(mats, head); e.build(mats, eyes);
    head.add(eyes); body.add(head); g.add(body);
    g.position.set(o.at[0], ground(o.at[0], o.at[1]) + (o.lift || 0), o.at[1]);
    g.rotation.y = o.ry; g.scale.setScalar(o.s || 1);
    shade(o.at[0], o.at[1], 0.14, 0.55);
    world.add(g);
    return { g, body, head, eyes, y0: g.position.y, hop: 0, vy: 0, seed: o.at[0] * 7, name: o.name };
  }
  const villagers = [
    villager({ name: 'bear', at: [1.0, 0.67], ry: -0.75, lift: 0.045, sit: true, s: 1.08, fur: '#a8714a', snout: '#f3dcbc', nose: '#4a2f28', inner: '#e9b48e', blush: '#f08a70', ears: 'round', coat: '#d8573f', trim: '#ffe9c4', boot: '#6b4630', scarf: '#f5e3bf', arms: [[0, 0, 0, -0.95, 0.25], [0, 0, 0, -0.95, 0.25]],
      extra: (b, y) => b.add('matte', cyl(0.022, 0.019, 0.04, 14), '#5aa3b5', T(0, y + 0.07, 0.108)).add('matte', cyl(0.018, 0.018, 0.004, 12), '#6d412a', T(0, y + 0.09, 0.108)) }),
    villager({ name: 'rabbit', at: [0.2, 0.72], ry: 0.85, s: 1.02, fur: '#fbf1e4', snout: '#fffaf2', nose: '#e88a86', inner: '#f7b9b0', blush: '#f79f92', ears: 'long', coat: '#4f9a8f', trim: '#fff0d0', boot: '#8a5a3a', scarf: '#f2b33c', tail: 'puff', arms: [[0, 0, 0, -0.5, 0.35], [0, 0, 0, -1.25, 0.1]],
      extra: (b, y) => b.add('matte', tube([[0.06, y + 0.06, 0.06], [0.05, y + 0.1, 0.17], [0.04, y + 0.125, 0.28]], 0.0045, 10, 5), '#8a5a3a').add('snow', cyl(0.019, 0.019, 0.032, 14), '#fff6e8', T(0.039, y + 0.127, 0.285, 1.3, 0, 0)) }),
    villager({ name: 'cat', at: [0.41, 0.05], ry: 0.2, s: 0.98, fur: '#8d95a8', snout: '#f7f1ea', nose: '#e88a86', inner: '#f3b7ae', blush: '#ef9a92', ears: 'cat', coat: '#f0b745', trim: '#fff6e0', boot: '#5b4a56', scarf: '#d8573f', hat: '#d8573f', tail: 'long', arms: [[0, 0, 0, -1.2, 0.05], [0, 0, 0, -1.2, 0.05]],
      extra: (b, y) => b.add('matte', box(0.085, 0.07, 0.075, 0.008), '#8bbf72', T(0, y + 0.075, 0.115)).add('gloss', box(0.018, 0.074, 0.079, 0.003), '#fff3dc', T(0, y + 0.075, 0.115)).add('gloss', ring(0.012, 0.005, 6, 12), '#fff3dc', T(-0.012, y + 0.118, 0.115, 0.3, 0, -0.5)).add('gloss', ring(0.012, 0.005, 6, 12), '#fff3dc', T(0.012, y + 0.118, 0.115, 0.3, 0, 0.5)) }),
  ];

  /* ---------- floating balloon present ---------- */
  const balloon = new THREE.Group(), bb = new Bag();
  bb.add('gloss', turned([[0, 0.2], [0.012, 0.202], [0.06, 0.25], [0.098, 0.33], [0.088, 0.41], [0.045, 0.45], [0, 0.457]], 30, 40), '#f6c33c', null, { low: 0.9 });
  bb.add('gloss', new THREE.ConeGeometry(0.014, 0.02, 10), '#e0a82a', T(0, 0.193, 0)).add('matte', tube([[0, 0.19, 0], [0.006, 0.13, 0], [0, 0.07, 0]], 0.0028, 10, 5), '#fff6e0');
  bb.add('matte', box(0.09, 0.075, 0.09, 0.009), '#e8705a', T(0, 0.03, 0)).add('gloss', box(0.018, 0.078, 0.094, 0.003), '#fff3dc', T(0, 0.03, 0)).add('gloss', box(0.094, 0.078, 0.018, 0.003), '#fff3dc', T(0, 0.03, 0));
  bb.build(mats, balloon);
  balloon.position.set(0.3, 0.42, 0.2);
  world.add(balloon);

  /* ---------- snowy ground ---------- */
  const S = 1024, toPx = v => (v / 4 + 0.5) * S;
  const groundCanvas = canvas(S, S, c => {
    c.fillStyle = '#f3f0f5'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 90; i++) { // soft drifts
      const x = rand() * S, y = rand() * S, r = 40 + rand() * 110, g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, i % 2 ? 'rgba(214,222,242,.28)' : 'rgba(255,252,246,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    c.lineCap = c.lineJoin = 'round';
    for (const [lw, st] of [[76, 'rgba(205,190,182,.28)'], [58, 'rgba(196,176,162,.4)'], [42, 'rgba(180,158,142,.4)']]) { // trodden path
      c.lineWidth = lw; c.strokeStyle = st; c.beginPath();
      PATH.getPoints(40).forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](toPx(p.x) + Math.sin(i) * 3, toPx(p.z))); c.stroke();
    }
    const disc = (x, z, r, a) => { const g = c.createRadialGradient(toPx(x), toPx(z), 0, toPx(x), toPx(z), r / 4 * S); g.addColorStop(0, `rgba(74,66,104,${a})`); g.addColorStop(0.45, `rgba(84,76,116,${a * 0.62})`); g.addColorStop(1, 'rgba(110,104,150,0)'); c.fillStyle = g; const q = r / 4 * S; c.fillRect(toPx(x) - q, toPx(z) - q, 2 * q, 2 * q); };
    blobs.forEach(([x, z, r, a]) => disc(x, z, r * 1.5, a * 0.85));
    pavers.forEach(([x, z, r]) => disc(x, z, r * 1.35, 0.26));
    // footprints: rabbit to the fire, cat from the house
    const steps = (x0, z0, x1, z1, bend) => {
      const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.062), a = Math.atan2(z1 - z0, x1 - x0);
      for (let i = 0; i < n; i++) {
        const t = i / n, q = Math.sin(t * Math.PI) * bend, s = i % 2 ? 1 : -1;
        const x = x0 + (x1 - x0) * t - Math.sin(a) * (q + s * 0.022), z = z0 + (z1 - z0) * t + Math.cos(a) * (q + s * 0.022);
        c.save(); c.translate(toPx(x), toPx(z)); c.rotate(a); c.fillStyle = 'rgba(128,124,168,.5)'; c.beginPath(); c.ellipse(0, 0, 6.5, 4, 0, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(1.5, 1.5, 4.5, 2.4, 0, 0, 7); c.fill(); c.restore();
      }
    };
    steps(-0.18, 0.54, 0.14, 0.72, 0.03); steps(-0.12, 0.22, 0.34, 0.07, -0.05); steps(0.66, 0.06, 1.0, 0.55, -0.05); steps(-0.3, 0.86, -0.72, 0.8, 0.05);
  });
  const gm = velvet(new THREE.MeshStandardMaterial({ map: tex(groundCanvas), roughness: 0.9 }), 0.3, 6);
  const edge = (cx, cz) => { let re = 1.7; for (let i = 0; i < 8; i++) re = Math.sqrt(INNER * INNER - ground(cx * re, cz * re) ** 2); return re; };
  const gg = grid(160, 60, (u, t) => {
    const a = u * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a), r = edge(cx, cz) * t;
    return [cx * r, ground(cx * r, cz * r), cz * r];
  }, true);
  { const p = gg.attributes.position, uv = []; for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / 4 + 0.5, 0.5 - p.getZ(i) / 4); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); }
  const gmesh = new THREE.Mesh(gg, gm);
  gmesh.receiveShadow = true;
  world.add(gmesh);
  // packed snow pressed against the glass below ground level
  const pack = new Bag();
  pack.add('snow', grid(128, 16, (u, t) => {
    const a = u * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a), re = edge(cx, cz);
    const y = ground(cx * re, cz * re) - t * 0.62, r = Math.sqrt(Math.max(0, INNER * INNER - y * y));
    return [cx * r, y, cz * r];
  }, true), '#fbf6f8', null, { hdr: 1.25 });
  pack.build(mats, world).snow.receiveShadow = false;

  bag.build(mats, world);

  /* ---------- fairy-light bulbs ---------- */
  const bulbMesh = new THREE.InstancedMesh(ball(1, 10, 8), new THREE.MeshBasicMaterial(), bulbs.length);
  bulbs.forEach((b, i) => { b.col = new THREE.Color(b.c); bulbMesh.setMatrixAt(i, T(b.p.x, b.p.y, b.p.z, 0, 0, 0, b.r)); bulbMesh.setColorAt(i, b.col); });
  world.add(bulbMesh);

  /* ---------- lights that live in the village ---------- */
  const light = (c, i, dist, p) => { const l = new THREE.PointLight(c, i, dist, 2); l.position.copy(p); l.userData.base = i; world.add(l); return l; };
  const lights = {
    window: light('#ff9d45', 0.34, 1.7, winLight),
    side: light('#ff9d45', 0.2, 1.4, winLight2),
    lamp: light('#ffb35c', 0.36, 1.9, lampPos.clone().add(new THREE.Vector3(0, 0.02, 0.05))),
    fire: light('#ff8436', 0.5, 2.1, new THREE.Vector3(F[0], ground(...F) + 0.3, F[1] + 0.03)),
  };

  // things that react when tapped
  spots.push({ kind: 'house', p: new THREE.Vector3(H.x, -0.3, H.z), r: 0.55 }, { kind: 'tree', p: new THREE.Vector3(0.95, 0.05, -0.62), r: 0.5 }, { kind: 'snowman', p: new THREE.Vector3(SM[0], -0.58, SM[1]), r: 0.24 }, { kind: 'fire', p: new THREE.Vector3(F[0], -0.7, F[1]), r: 0.15 });
  villagers.forEach((v, i) => spots.push({ kind: 'villager', i, p: v.g.position.clone().add(new THREE.Vector3(0, 0.2, 0)), r: 0.21 }));

  return { world, mats, bulbs, bulbMesh, lights, villagers, snowman: sm, balloon, fire, flames, smokeAt, firePos: new THREE.Vector3(F[0], ground(...F) + 0.15, F[1]), spots };
}
