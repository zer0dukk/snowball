// Modelling kit: parametric shapes, snow caps, and a "Bag" that merges parts per material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Transform: position, euler rotation, scale (number or [x,y,z])
export function T(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
  const v = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), v);
}

export const box = (w, h, d, r = 0.012, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const ball = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
export const cyl = (r1, r2, h, n = 16) => new THREE.CylinderGeometry(r1, r2, h, n);
export const cap = (r, l, n = 12) => new THREE.CapsuleGeometry(r, l, 6, n);
export const ring = (r, t, a = 10, b = 32, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc);
export const lathe = (pts, n = 48) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);

// Smooth lathe profile through control points
export function turned(pts, n = 48, m = 60) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'catmullrom', 0.35);
  return lathe(c.getPoints(m).map(p => [Math.max(0, p.x), p.y]), n);
}

export function tube(points, r, seg = 24, rad = 6) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), seg, r, rad);
}

export function extrude(draw, depth, bevel = 0.012) {
  const s = new THREE.Shape();
  draw(s);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 20 });
  g.translate(0, 0, -depth / 2);
  return g;
}

// Parametric surface: fn(u in 0..1, t in 0..1) -> [x,y,z]
export function grid(nu, nv, fn, closed = false) {
  const cols = closed ? nu : nu + 1, pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) pos.push(...fn(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * cols + i, b = j * cols + (i + 1) % cols, c = a + cols, d = b + cols;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// A soft lump of snow resting on an ellipsoid, with a wavy melted edge
export function snowCap(rx, ry, rz, cover = 1.1, th = 0.02, k = 5, seed = 0, wav = 0.16) {
  return grid(40, 12, (u, t) => {
    const a = u * Math.PI * 2;
    const end = cover * (1 + wav * Math.sin(k * a + seed) + wav * 0.5 * Math.sin((2 * k + 1) * a + seed * 2.3));
    const p = t * end, n = th * (Math.sqrt(Math.max(0, 1 - t ** 5)) * 1.15 - 0.15);
    const s = Math.sin(p), c = Math.cos(p);
    return [s * Math.cos(a) * (rx + n), c * (ry + n), s * Math.sin(a) * (rz + n)];
  }, true);
}

const tmpC = new THREE.Color();
export class Bag {
  constructor() { this.kinds = {}; this.stack = [new THREE.Matrix4()]; }
  push(m) { this.stack.push(this.top().clone().multiply(m)); return this; }
  pop() { this.stack.pop(); return this; }
  top() { return this.stack[this.stack.length - 1]; }
  // opt.low: brightness at the bottom of the part (cheap ambient occlusion); opt.hdr: multiplier
  add(kind, geo, color, m, opt = {}) {
    const g = geo.clone();
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.morphAttributes = {};
    g.clearGroups();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox, p = g.attributes.position, n = p.count;
    const c = tmpC.set(color).clone().multiplyScalar(opt.hdr ?? 1);
    const top = opt.top ? new THREE.Color(opt.top) : c;
    const low = opt.low ?? (kind === 'matte' ? 0.8 : 1), arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const t = (p.getY(i) - min.y) / (max.y - min.y || 1), f = low + (1 - low) * Math.min(1, t * 1.6);
      arr[i * 3] = (c.r + (top.r - c.r) * t) * f;
      arr[i * 3 + 1] = (c.g + (top.g - c.g) * t) * f;
      arr[i * 3 + 2] = (c.b + (top.b - c.b) * t) * f;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    if (m) g.applyMatrix4(m);
    g.applyMatrix4(this.top());
    (this.kinds[kind] ||= []).push(g);
    return this;
  }
  build(mats, parent) {
    const out = {};
    for (const [k, list] of Object.entries(this.kinds)) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mats[k]);
      mesh.castShadow = k !== 'glow' && k !== 'win';
      mesh.receiveShadow = mesh.castShadow;
      parent.add(mesh);
      out[k] = mesh;
    }
    return out;
  }
}

// Velvety rim light + optional snow glitter on a standard material
export function velvet(mat, rim = 0.6, glitter = 0) {
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOP;
      float hash31(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }`)
      .replace('#include <opaque_fragment>', `
      vec3 vv = normalize(vViewPosition);
      float fr = pow(1. - saturate(dot(normal, vv)), 3.);
      outgoingLight += diffuseColor.rgb * fr * ${rim.toFixed(2)} * (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * 1.6;
      ${glitter ? `float gh = hash31(floor(vOP*85.));
      outgoingLight += step(.982, gh) * pow(.5+.5*sin(gh*900. + dot(vv, vec3(41.,57.,23.))), 14.) * reflectedLight.directDiffuse * ${glitter.toFixed(2)};` : ''}
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `velvet${rim}_${glitter}`;
  return mat;
}

export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
export function tex(cv, srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
