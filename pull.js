// A pull-cord light switch hanging from the top edge of the screen: brass housing, twisted cord, turned wooden handle.
// It lives in screen space: local x/y are parallel to the screen, the origin is on the top edge.
import * as THREE from 'three';
import { Bag, T, box, ball, cyl, ring, turned, extrude, tex } from './kit.js';
import { wood } from './room.js';

const LEN = 1.22, TOP = -0.2, TRAVEL = 0.3, RINGS = 110, SIDES = 14;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt), clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function buildPull(mats, onToggle) {
  const g = new THREE.Group(), BR = '#e6b767';
  const std = o => new THREE.MeshPhysicalMaterial({ roughness: 0.4, ...o });
  const brass = std({ vertexColors: true, metalness: 0.72, roughness: 0.26, emissive: '#6a4212', emissiveIntensity: 0.35 });

  // housing on the ceiling
  const hb = new Bag();
  hb.add('b', turned([[0.05, -0.215], [0.085, -0.2], [0.1, -0.165], [0.17, -0.135], [0.28, -0.075], [0.315, -0.02], [0.32, 0.12]], 72, 60), BR, null, { low: 0.75 });
  hb.add('b', ring(0.3, 0.018, 12, 72), '#f3cd86', T(0, -0.045, 0, Math.PI / 2, 0, 0)).add('b', ring(0.052, 0.017, 12, 40), '#f3cd86', T(0, -0.213, 0, Math.PI / 2, 0, 0));
  hb.build({ b: brass }, g);

  // handle: walnut body, brass fittings, a sun on one face and a moon on the other
  const handle = new THREE.Group(), turn = new THREE.Group(), b = new Bag();
  const wt = tex(wood(512, 512, '#a86a3c', '#5d3318', '#dba468', 33)); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.rotation = Math.PI / 2;
  const body = new THREE.Mesh(turned([[0.075, -0.7], [0.13, -0.68], [0.185, -0.6], [0.205, -0.48], [0.19, -0.36], [0.14, -0.25], [0.085, -0.17], [0.07, -0.12]], 72, 80), std({ map: wt, roughness: 0.42, clearcoat: 0.9, clearcoatRoughness: 0.16, emissive: '#5a2f14', emissiveIntensity: 0.4 }));
  b.add('b', turned([[0.08, -0.17], [0.092, -0.15], [0.085, -0.1], [0.05, -0.045], [0.034, 0.02], [0, 0.025]], 48, 40), BR, null, { low: 0.8 }).add('b', ring(0.083, 0.014, 12, 48), '#f3cd86', T(0, -0.165, 0, Math.PI / 2, 0, 0));
  b.add('b', turned([[0, -0.79], [0.035, -0.78], [0.05, -0.745], [0.038, -0.715], [0.08, -0.7], [0.082, -0.685], [0, -0.68]], 40, 40), BR, null, { low: 0.8 });
  b.build({ b: brass }, turn);
  const face = (ry, plate, glow, draw) => {
    const f = new THREE.Group(), p = new Bag();
    f.position.set(Math.sin(ry) * 0.186, -0.48, Math.cos(ry) * 0.186); f.rotation.y = ry;
    p.add('b', ring(0.112, 0.013, 12, 56), '#f3cd86', T(0, 0, 0.012)).add('p', cyl(0.11, 0.11, 0.03, 48), plate, T(0, 0, 0, Math.PI / 2, 0, 0), { low: 1 });
    draw(p);
    p.build({ b: brass, p: std({ vertexColors: true, clearcoat: 0.8, emissive: plate, emissiveIntensity: 0.18 }), i: std({ vertexColors: true, emissive: glow, emissiveIntensity: 0.45 }) }, f);
    turn.add(f);
  };
  face(0, '#fff2d6', '#e88a12', p => {
    p.add('i', ball(0.04, 24, 16), '#f3a11f', T(0, 0, 0.016, 0, 0, 0, [1, 1, 0.5]));
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p.add('i', box(0.014, 0.027, 0.014, 0.006), '#f3a11f', T(Math.sin(a) * 0.069, Math.cos(a) * 0.069, 0.019, 0, 0, -a), { low: 1 }); }
  });
  face(Math.PI, '#34467e', '#ffd98a', p => {
    p.add('i', extrude(s => { s.absarc(0, 0, 0.062, 0.95, Math.PI * 2 - 0.25, false); s.absarc(0.034, 0.016, 0.05, -0.72, 1.4, true); s.closePath(); }, 0.01, 0.004), '#ffe2a0', T(-0.006, 0, 0.02), { low: 1 });
  });
  turn.add(body); handle.add(turn); g.add(handle);

  // twisted two-ply cord, a real tube that bends with the handle
  const cg = new THREE.BufferGeometry(), pos = new Float32Array((RINGS + 1) * SIDES * 3), nor = new Float32Array(pos.length), col = new Float32Array(pos.length), idx = [];
  const c1 = new THREE.Color('#fff0d0'), c2 = new THREE.Color('#d9a566'), c = new THREE.Color();
  for (let j = 0; j <= RINGS; j++) for (let i = 0; i < SIDES; i++) {
    const k = j * SIDES + i, q = Math.cos(2 * (i / SIDES * Math.PI * 2 - j * 0.42)); // 1 on a strand, -1 in the groove
    c.copy(Math.cos(i / SIDES * Math.PI * 2 - j * 0.42) > 0 ? c1 : c2).multiplyScalar(0.72 + 0.28 * q); c.toArray(col, k * 3);
    if (j < RINGS) { const n = j * SIDES + (i + 1) % SIDES; idx.push(k, k + SIDES, n, n, k + SIDES, n + SIDES); }
  }
  cg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); cg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); cg.setAttribute('color', new THREE.BufferAttribute(col, 3)); cg.setIndex(idx);
  const cord = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, emissive: '#7a5430', emissiveIntensity: 0.3, side: THREE.DoubleSide }));
  cord.frustumCulled = false; g.add(cord);
  g.traverse(o => { o.castShadow = o.receiveShadow = false; });

  function drawCord(hx, hy, bend) {
    const mx = hx / 2 + bend, my = (TOP + hy) / 2;
    for (let j = 0; j <= RINGS; j++) {
      const t = j / RINGS, u = 1 - t, x = 2 * u * t * mx + t * t * hx, y = u * u * TOP + 2 * u * t * my + t * t * hy;
      let dx = 2 * u * mx + 2 * t * (hx - mx), dy = 2 * u * (my - TOP) + 2 * t * (hy - my); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      for (let i = 0; i < SIDES; i++) {
        const a = i / SIDES * Math.PI * 2, q = a - j * 0.42, r = 0.031 * (0.84 + 0.16 * Math.cos(2 * q)), dr = 0.17 * Math.sin(2 * q);
        const ca = Math.cos(a), sa = Math.sin(a), na = ca + dr * sa, nb = sa - dr * ca, k = (j * SIDES + i) * 3; // side = (-dy, dx, 0), depth = z
        pos[k] = x - dy * ca * r; pos[k + 1] = y + dx * ca * r; pos[k + 2] = sa * r;
        nor[k] = -dy * na; nor[k + 1] = dx * na; nor[k + 2] = nb;
      }
    }
    cg.attributes.position.needsUpdate = cg.attributes.normal.needsUpdate = true;
  }

  // One damped pendulum with a springy length: nothing to jitter, and it comes to a complete stop.
  let th = 0, om = 0, len = LEN, lv = 0, tilt = 0, spin = 0, bend = 0, auto = 0, armed = true, hold = null, side = 1, push = 0;
  const hx = () => Math.sin(th) * len, hy = () => TOP - Math.cos(th) * len;
  function step(dt, on, shake) {
    const n = Math.ceil(dt / 0.009), h = dt / n;
    push += ((Math.abs(shake) > 0.35 ? shake : 0) - push) * ease(7, dt); // ignore the small noise of a hand-held phone
    for (let i = 0; i < n; i++) {
      if (hold) {
        const dx = hold.x, dy = Math.min(-0.12, hold.y - TOP), d = Math.hypot(dx, dy), old = th;
        th += (clamp(Math.atan2(dx, -dy), -1.1, 1.1) - th) * ease(26, h); len += (clamp(d, 0.45, LEN + TRAVEL) - len) * ease(26, h);
        om += (clamp((th - old) / h, -2.2, 2.2) - om) * ease(20, h); lv = 0;
      } else {
        const goal = auto > 0 ? LEN + TRAVEL : LEN; auto = Math.max(0, auto - h);
        lv += ((goal - len) * 420 - lv * 38) * h; len += lv * h;
        om += (-24 * Math.sin(th) - om * 3.4 + push * 5) * h; th = clamp(th + om * h, -0.9, 0.9);
      }
    }
    if (!hold && Math.abs(om) < 0.004 && Math.abs(th) < 0.0015) th = om = 0;
    const tug = len - LEN;
    if (armed && tug > TRAVEL * 0.7) { armed = false; onToggle(); }
    if (tug < TRAVEL * 0.25) armed = true;
    if (Math.abs(th) > 0.05) side = Math.sign(th);
    bend += (Math.max(0, -tug) * 0.55 * side - om * 0.03 - bend) * ease(14, dt);
    tilt += (th - tilt) * ease(16, dt); spin += ((on ? 0 : Math.PI) - spin) * ease(7, dt);
    handle.position.set(hx(), hy(), 0); handle.rotation.set(0.1, 0, tilt); turn.rotation.y = -0.28 + spin + th * 0.8;
    drawCord(hx(), hy() + 0.02, bend);
  }
  return {
    g, step, still: () => th === 0 && om === 0, state: () => [th, len / LEN],
    knob: () => [hx(), hy() - 0.45],
    hit(x, y, pad) {
      const dx = x - hx(), dy = y - hy() + 0.42; if (Math.abs(dx) < 0.24 + pad && Math.abs(dy) < 0.42 + pad) return 'handle';
      const t = (y - TOP) / (hy() - TOP); return t > -0.2 && t < 1 && Math.abs(x - hx() * t) < 0.08 + pad * 0.6 ? 'cord' : null;
    },
    grab(x, y) { this.off = [x - hx(), y - hy()]; hold = { x: hx(), y: hy() }; auto = 0; },
    drag(x, y) { if (hold) { hold.x = x - this.off[0]; hold.y = y - this.off[1]; } },
    release() { hold = null; },
    pull() { if (!hold && auto <= 0) auto = 0.2; },
  };
}
