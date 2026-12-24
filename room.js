// Everything outside the glass: turned walnut base, table, cocoa, candle, and the blurred evening room.
import * as THREE from 'three';
import { Bag, T, rng, box, ball, cyl, ring, turned, tube, grid, velvet, canvas, tex } from './kit.js';

export const CENTER_Y = 2.33; // height of the glass centre above the globe's foot

// Shared by the glass reflections and the image-based lighting
export const ROOM_ENV = /* glsl */`
  uniform float uNight;
  float softBox(vec2 q, vec2 h, float e){ vec2 d = smoothstep(h+e, h-e, abs(q)); return d.x*d.y; }
  vec3 roomEnv(vec3 d){
    vec3 lo = mix(vec3(.16,.075,.035), vec3(.07,.035,.03), uNight), hi = mix(vec3(.42,.24,.13), vec3(.10,.075,.09), uNight);
    vec3 c = mix(lo, hi, smoothstep(-.4, .9, d.y));
    vec3 n = normalize(vec3(-.77,.60,-.02)), x = normalize(cross(vec3(0,1,0), n)), y = cross(n, x);
    float k = dot(d, n);
    if (k > .1) {
      vec2 q = vec2(dot(d,x), dot(d,y))/k;
      float pane = softBox(q, vec2(.40,.52), .025);
      pane *= smoothstep(.016,.04,abs(q.x)) * smoothstep(.016,.04,abs(q.y-.08));
      c += pane * mix(vec3(3.4,2.35,1.45), vec3(.75,1.0,1.7), uNight) * (.75+.5*q.y);
    }
    vec3 l = normalize(vec3(.95,.12,-.42));
    c += vec3(2.6,1.4,.6) * smoothstep(.93,.99,dot(d,l));
    c += vec3(1.2,.55,.18) * smoothstep(.5,1.,dot(d,normalize(vec3(.9,.1,-.35))))*.5;
    return c;
  }`;

export function wood(w, h, base, dark, light, seed, planks = 0) {
  const r = rng(seed);
  return canvas(w, h, c => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    const rows = planks || 1, ph = h / rows;
    for (let k = 0; k < rows; k++) {
      c.save(); c.beginPath(); c.rect(0, k * ph, w, ph); c.clip();
      if (planks) { c.fillStyle = r() > 0.5 ? dark : light; c.globalAlpha = 0.1 + r() * 0.16; c.fillRect(0, k * ph, w, ph); }
      const f1 = 1 + Math.floor(r() * 2), p1 = r() * 6, p2 = r() * 6;
      for (let i = 0; i < 150 / Math.sqrt(rows); i++) {
        const y0 = k * ph + r() * ph, a = 3 + r() * 7;
        c.globalAlpha = 0.05 + r() * 0.17; c.strokeStyle = r() > 0.42 ? dark : light; c.lineWidth = 0.6 + r() * 2.6;
        c.beginPath();
        for (let x = 0; x <= w; x += 16) { const t = x / w * Math.PI * 2; c.lineTo(x, y0 + Math.sin(t * f1 + p1 + y0 * 0.012) * a + Math.sin(t * 3 + p2) * 2); }
        c.stroke();
      }
      c.restore();
      if (planks) { c.globalAlpha = 0.75; c.fillStyle = '#1d0f08'; c.fillRect(0, k * ph - 1.5, w, 3); c.globalAlpha = 0.14; c.fillStyle = '#ffd9a8'; c.fillRect(0, k * ph + 2, w, 2); }
    }
    c.globalAlpha = 1;
  });
}

export function buildBase(mats) {
  const g = new THREE.Group();
  const wt = tex(wood(2048, 512, '#7b4526', '#3a1c0d', '#b97a48', 5));
  wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(2, 1);
  const wm = velvet(new THREE.MeshPhysicalMaterial({ map: wt, roughness: 0.48, clearcoat: 0.45, clearcoatRoughness: 0.28 }), 0.15);
  const prof = [[0, 0], [1.72, 0], [1.8, 0.035], [1.82, 0.1], [1.79, 0.17], [1.7, 0.21], [1.665, 0.24], [1.66, 0.3], [1.635, 0.46], [1.585, 0.62], [1.555, 0.68], [1.57, 0.72], [1.625, 0.75], [1.64, 0.8], [1.62, 0.86], [1.56, 0.9], [1.5, 0.91], [1.38, 0.9]];
  const base = new THREE.Mesh(turned(prof, 128, 140), wm);
  base.castShadow = base.receiveShadow = true;
  g.add(base);
  const b = new Bag();
  b.add('metal', ring(1.462, 0.034, 14, 128), '#e2b160', T(0, 0.925, 0, Math.PI / 2, 0, 0));
  b.add('metal', ring(1.668, 0.013, 10, 128), '#e2b160', T(0, 0.232, 0, Math.PI / 2, 0, 0));
  for (let i = 0; i < 88; i++) { const a = i / 88 * Math.PI * 2; b.add('metal', ball(0.019, 10, 8), '#edc377', T(Math.sin(a) * 1.562, 0.69, Math.cos(a) * 1.562)); }
  // little brass leaves inlaid around the base (gap for the plaque)
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2; if (Math.cos(a) > 0.86 || Math.abs(a - Math.PI / 2) < 0.12 || (a > 0.4 && a < 0.95)) continue;
    b.push(T(Math.sin(a) * 1.633, 0.46, Math.cos(a) * 1.633, -0.13, a, 0, 1));
    for (const s of [-1, 1]) b.add('metal', ball(0.05, 12, 8), '#cf9d50', T(s * 0.042, 0, 0, 0, 0, s * 0.75, [0.42, 1, 0.16]));
    b.add('metal', ball(0.05, 12, 8), '#cf9d50', T(0, 0.035, 0, 0, 0, 0, [0.42, 1.1, 0.16]));
    b.pop();
  }
  b.build(mats, g);
  // plaque that follows the curve of the base
  const pc = canvas(1024, 320, () => {}), pt = tex(pc);
  const drawPlaque = () => {
    const c = pc.getContext('2d'); c.clearRect(0, 0, 1024, 320);
    const gr = c.createLinearGradient(0, 0, 1024, 320); gr.addColorStop(0, '#dfb05f'); gr.addColorStop(0.45, '#f4d596'); gr.addColorStop(1, '#c78f43');
    c.fillStyle = gr; c.fillRect(0, 0, 1024, 320);
    c.strokeStyle = 'rgba(92,52,18,.75)'; c.lineWidth = 5; c.beginPath(); c.roundRect(26, 26, 972, 268, 110); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '128px Jua, sans-serif';
    c.fillStyle = 'rgba(255,240,200,.8)'; c.fillText('포근한 숲마을', 512, 171);
    c.fillStyle = '#5a3413'; c.fillText('포근한 숲마을', 512, 167);
    pt.needsUpdate = true;
  };
  drawPlaque();
  const half = 0.31, ph = 0.31;
  const outline = v => Math.sqrt(Math.max(0, 1 - Math.max(0, (Math.abs(v) - 0) / 1) ** 2)); // rounded ends
  const face = grid(60, 16, (u, t) => {
    const v = t * 2 - 1, wEnd = half - 0.095 + 0.095 * outline(v), a = (u * 2 - 1) * wEnd;
    const y = 0.455 - v * ph / 2, rr = 1.665 - (y - 0.455) * 0.2;
    return [Math.sin(a) * rr, y, Math.cos(a) * rr];
  });
  { const p = face.attributes.position, uv = []; for (let i = 0; i < p.count; i++) uv.push(Math.atan2(p.getX(i), p.getZ(i)) / half / 2 + 0.5, (p.getY(i) - 0.455) / ph + 0.5); face.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); }
  const plaque = new THREE.Mesh(face, new THREE.MeshStandardMaterial({ map: pt, metalness: 0.55, roughness: 0.38, side: THREE.DoubleSide }));
  plaque.receiveShadow = true;
  g.add(plaque);
  const rb = new Bag(), pts = [];
  for (let i = 0; i <= 80; i++) {
    const s = i / 80 * Math.PI * 2, v = Math.sin(s), sg = Math.sign(Math.cos(s)) * Math.min(1, Math.abs(Math.cos(s)) * 60);
    const a = Math.abs(Math.cos(s)) < 0.02 ? 0 : sg * (half - 0.095) + Math.cos(s) * 0.095, y = 0.455 + v * ph / 2, rr = 1.668 - (y - 0.455) * 0.2;
    pts.push([Math.sin(a) * rr, y, Math.cos(a) * rr]);
  }
  rb.add('metal', tube(pts, 0.013, 200, 8), '#e9bd6e'); rb.build(mats, g);
  // music-box winding key
  const key = new THREE.Group(), kb = new Bag();
  kb.add('metal', cyl(0.035, 0.035, 0.24, 16), '#d9a656', T(0.09, 0, 0, 0, 0, Math.PI / 2)).add('metal', cyl(0.075, 0.085, 0.03, 24), '#e2b160', T(0, 0, 0, 0, 0, Math.PI / 2));
  for (const s of [-1, 1]) kb.add('metal', ring(0.075, 0.024, 12, 28), '#e2b160', T(0.24, s * 0.085, 0, 0, 0, 0, [0.85, 1, 1]));
  kb.add('metal', ball(0.036, 14, 10), '#e2b160', T(0.22, 0, 0));
  kb.build(mats, key); key.position.set(1.63, 0.46, 0); g.add(key);
  // the music box's own little stop lever: a brass plate, a note, and a knob that slides in a slot
  const music = new THREE.Group(), mb = new Bag(), MA = 0.66;
  music.position.set(Math.sin(MA) * 1.652, 0.462, Math.cos(MA) * 1.652);
  music.rotation.set(-0.13, MA, 0, 'YXZ');
  mb.add('brass', box(0.46, 0.37, 0.05, 0.024, 4), '#a8742f').add('brass', box(0.42, 0.33, 0.05, 0.02, 4), '#f2cb82', T(0, 0, 0.008));
  for (const x of [-1, 1]) for (const y of [-1, 1]) mb.add('brass', ball(0.014, 10, 8), '#b98238', T(x * 0.178, y * 0.133, 0.034, 0, 0, 0, [1, 1, 0.5]));
  mb.add('matte', box(0.25, 0.05, 0.012, 0.024, 4), '#2c1a10', T(0, -0.093, 0.031), { low: 1 });
  mb.build({ ...mats, brass: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.4 }) }, music);
  const noteMat = new THREE.MeshStandardMaterial({ color: '#4a2a14', roughness: 0.5, emissive: '#ff8a1e', emissiveIntensity: 0 });
  const nb = new Bag();
  for (const x of [-0.052, 0.052]) nb.add('n', ball(0.031, 18, 12), '#fff', T(x - 0.012, 0.004 + x * 0.12, 0.038, 0, 0, 0.35, [1.15, 0.82, 0.4])).add('n', box(0.013, 0.115, 0.014, 0.005), '#fff', T(x + 0.016, 0.062 + x * 0.12, 0.038));
  nb.add('n', box(0.118, 0.03, 0.014, 0.005), '#fff', T(0.016, 0.115, 0.038, 0, 0, 0.12));
  nb.build({ n: noteMat }, music);
  const knob = new THREE.Group(), kn = new Bag();
  kn.add('metal', cyl(0.014, 0.018, 0.06, 14), '#c08a3e', T(0, 0, 0.03, Math.PI / 2, 0, 0)).add('gloss', ball(0.036, 22, 16), '#fff0d2', T(0, 0, 0.068));
  kn.build(mats, knob); knob.position.set(-0.085, -0.093, 0.03); music.add(knob);
  g.add(music);
  return { g, key, drawPlaque, music, knob, noteMat };
}

export function buildRoom(mats) {
  const room = new THREE.Group(), b = new Bag(), rand = rng(9);
  const tt = tex(wood(2048, 2048, '#8a5a38', '#43240f', '#c08a58', 21, 7));
  tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(2.2, 1.6); tt.offset.set(0.13, 0.05);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(44, 24).rotateX(-Math.PI / 2).translate(0, 0, 3.5), velvet(new THREE.MeshStandardMaterial({ map: tt, roughness: 0.5 }), 0.1));
  table.receiveShadow = true;
  room.add(table);

  // crocheted mat
  const cream = '#eadcc0';
  b.add('matte', cyl(2.12, 2.12, 0.03, 96), cream, T(0, 0.018, 0), { low: 1 });
  for (let k = 0; k < 4; k++) b.add('matte', ring(1.93 + k * 0.065, 0.022, 6, 110), k % 2 ? '#d8c39d' : cream, T(0, 0.036, 0, Math.PI / 2, 0, 0));
  for (let i = 0; i < 34; i++) { const a = i / 34 * Math.PI * 2; b.add('matte', cyl(0.215, 0.215, 0.022, 20), cream, T(Math.sin(a) * 2.13, 0.014, Math.cos(a) * 2.13), { low: 1 }).add('matte', ring(0.17, 0.022, 6, 22), '#d8c39d', T(Math.sin(a) * 2.17, 0.028, Math.cos(a) * 2.17, Math.PI / 2, 0, 0)); }

  // cocoa mug
  b.push(T(3.35, 0, -1.35, 0, -0.5, 0, 1.15));
  b.add('gloss', turned([[0, 0.02], [0.36, 0.02], [0.43, 0.07], [0.46, 0.3], [0.46, 0.78], [0.47, 0.86], [0.445, 0.875], [0.42, 0.85], [0.415, 0.7]], 48, 60), '#c9503b');
  b.add('gloss', ring(0.464, 0.013, 8, 48), '#fff0d6', T(0, 0.66, 0, Math.PI / 2, 0, 0)).add('gloss', ring(0.464, 0.013, 8, 48), '#fff0d6', T(0, 0.25, 0, Math.PI / 2, 0, 0));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; for (let q = 0; q < 3; q++) b.add('gloss', box(0.025, 0.17, 0.016, 0.006), '#fff0d6', T(Math.sin(a) * 0.463, 0.455, Math.cos(a) * 0.463, 0, a, q * Math.PI / 3)); }
  b.add('gloss', ring(0.21, 0.058, 14, 36, Math.PI * 1.25), '#c9503b', T(0.47, 0.46, 0, 0, 0, -Math.PI * 0.625, [0.95, 1.15, 1]));
  b.add('gloss', cyl(0.42, 0.42, 0.02, 40), '#5f3420', T(0, 0.77, 0), { low: 1 });
  for (let i = 0; i < 6; i++) { const a = i * 1.1, r = i ? 0.2 : 0; b.add('matte', turned([[0, -0.06], [0.075, -0.055], [0.085, 0], [0.075, 0.055], [0, 0.06]], 18, 16), '#fff5e6', T(Math.cos(a) * r, 0.8 + rand() * 0.02, Math.sin(a) * r, rand() * 0.5, 0, rand() * 0.5), { low: 0.9 }); }
  b.pop();

  // candle in a glass cup
  b.push(T(-3.4, 0, -1.55, 0, 0, 0, 1.1));
  b.add('matte', cyl(0.5, 0.46, 0.05, 40), '#8a5a3a', T(0, 0.03, 0));
  b.add('matte', turned([[0, 0.06], [0.34, 0.06], [0.355, 0.1], [0.35, 0.58], [0.31, 0.62], [0.2, 0.58], [0, 0.565]], 40, 40), '#ffe2b0', null, { low: 0.75, top: '#ffd08a' });
  b.add('matte', cyl(0.012, 0.012, 0.1, 8), '#4a3328', T(0, 0.61, 0));
  b.add('glow', turned([[0, 0], [0.04, 0.03], [0.052, 0.08], [0.03, 0.17], [0, 0.26]], 16, 20), '#ff9a3a', T(0, 0.64, 0), { hdr: 5, top: '#ffd58a' });
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; b.add('matte', ball(0.1, 12, 8), i % 2 ? '#3f7350' : '#52895c', T(Math.cos(a) * 0.44, 0.09, Math.sin(a) * 0.44, 0, -a, 0.3, [1, 0.35, 0.6])); if (i % 2) b.add('gloss', ball(0.035, 12, 10), '#d8402c', T(Math.cos(a + 0.3) * 0.44, 0.13, Math.sin(a + 0.3) * 0.44)); }
  b.pop();

  // tangerines
  for (const [x, z, s, q] of [[-3.05, 0.95, 1, 0.1], [-2.6, 1.42, 0.92, -0.2], [-3.45, 1.6, 0.96, 0.25]]) {
    b.push(T(x, 0.24 * s, z, q, x, q, s));
    b.add('gloss', turned([[0, -0.235], [0.14, -0.225], [0.29, -0.09], [0.3, 0.05], [0.2, 0.19], [0.06, 0.225], [0, 0.215]], 36, 40), '#f08422', null, { low: 0.75 });
    for (let i = 0; i < 5; i++) b.add('matte', ball(0.035, 8, 6), '#4d7d3c', T(Math.cos(i * 1.257) * 0.03, 0.228, Math.sin(i * 1.257) * 0.03, 0, -i * 1.257, 0, [1.2, 0.3, 0.55]));
    b.pop();
  }
  // pine cones and a cinnamon bundle
  for (const [x, z, s, rx, rz] of [[2.85, 1.0, 1, 0.25, -0.3], [3.45, 0.62, 0.8, -1.2, 0.5]]) {
    b.push(T(x, 0.2 * s, z, rx, 1, rz, s));
    b.add('matte', ball(0.17, 14, 10), '#5b3622', T(0, 0.03, 0, 0, 0, 0, [0.8, 1.25, 0.8]));
    for (let i = 0; i < 64; i++) { const t = i / 63, a = i * 2.39996, y = -0.17 + t * 0.42, r = 0.185 * Math.sin(Math.PI * (0.16 + 0.8 * t)) + 0.02; b.add('matte', ball(0.058, 9, 7), i % 3 ? '#8d5b39' : '#a87048', T(Math.cos(a) * r, y, Math.sin(a) * r, 0, -a, 0.45, [1, 0.32, 0.8]), { low: 0.7 }); }
    b.pop();
  }
  for (let i = 0; i < 3; i++) b.add('matte', cyl(0.055, 0.055, 1.0, 14), ['#9a5a32', '#ab683c', '#8b4f2c'][i], T(2.62 + (i - 1) * 0.115, i === 1 ? 0.14 : 0.055, 1.75, Math.PI / 2, 0, 0.75));
  b.build(mats, room);

  // blurred room wall + evening window (painted in the shader, already out of focus)
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(64, 30), new THREE.ShaderMaterial({
    uniforms: { uNight: { value: 0 }, uTime: { value: 0 } }, depthWrite: false,
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`
      varying vec2 p; uniform float uNight, uTime;
      float bx(vec2 q, vec2 h, float e){ vec2 d = smoothstep(h+e, h-e, abs(q)); return d.x*d.y; }
      float h1(float n){ return fract(sin(n)*43758.5453); }
      void main(){
        float N = uNight;
        vec3 wall = mix(vec3(.42,.215,.115), vec3(.085,.043,.036), N);
        wall *= .55 + .75*exp(-dot(p-vec2(-11.,-1.), p-vec2(-11.,-1.))*.012) + .55*exp(-dot(p-vec2(12.,-2.), p-vec2(12.,-2.))*.016);
        vec3 c = wall;
        vec2 w = p - vec2(0.,3.4);
        float pane = bx(w, vec2(6.7,6.4), .55);
        vec3 sky = mix(mix(vec3(1.02,.47,.23), vec3(.40,.25,.33), smoothstep(-5.2,1.5,w.y)), mix(vec3(.10,.15,.33), vec3(.025,.045,.14), smoothstep(-5.,5.,w.y)), N);
        float hill = -4.6 + 1.0*sin(w.x*.45+.6) + .5*sin(w.x*1.1);
        sky = mix(sky, mix(vec3(.46,.25,.26), vec3(.045,.07,.16), N), smoothstep(.7,-.7, w.y-hill));
        float pine = -5.4 + 1.5*abs(sin(w.x*.95+.4)) + .5*sin(w.x*2.3);
        sky = mix(sky, mix(vec3(.21,.125,.15), vec3(.022,.035,.085), N), smoothstep(.5,-.5, w.y-pine));
        for (int i=0;i<16;i++){ float f=float(i); vec2 q=vec2(h1(f*3.1)*14.-7. + sin(uTime*.3+f)*.4, mod(h1(f*7.7)*14. - uTime*(.35+h1(f)*.35), 14.)-7.);
          sky += vec3(.42,.37,.38)*mix(1.,.5,N)*smoothstep(.24+.16*h1(f*1.7), .06, distance(w,q))*.55; }
        c = mix(c, sky, pane);
        float fr = max(bx(w, vec2(.17,6.7), .2), bx(w-vec2(0.,.6), vec2(7.,.15), .2));
        fr = max(fr, bx(w, vec2(7.35,7.), .35) - bx(w, vec2(6.65,6.35), .35));
        fr = max(fr, bx(w+vec2(0.,6.8), vec2(7.9,.3), .22));
        c = mix(c, mix(vec3(.50,.29,.165), vec3(.13,.08,.07), N), clamp(fr,0.,1.));
        for (int s=-1;s<=1;s+=2){ float x = p.x*float(s) - 8.4; float cu = smoothstep(-1.7-.35*sin(p.y*.35),-1.0-.35*sin(p.y*.35),x)*smoothstep(2.6,1.9,x);
          float f = .62+.38*sin(x*7.+sin(p.y*.25)); c = mix(c, mix(vec3(.50,.17,.10), vec3(.15,.05,.045), N)*f, cu); }
        gl_FragColor = vec4(c, 1.);
      }` }));
  bg.position.set(0, 2.3, -15); bg.renderOrder = -10;
  room.add(bg);

  // soft bokeh discs: a garland over the window and a tree in the corner
  const list = [], cols = ['#ffb14e', '#ffd894', '#ff7d3e', '#ffc46b', '#ff9a66'];
  for (let i = 0; i < 26; i++) { const t = i / 25, x = -11 + 22 * t; list.push([x, 4.7 - 1.7 * Math.abs(Math.sin(t * Math.PI * 3)) ** 0.8, 0.2 + rand() * 0.1, cols[i % 5], 1.25]); }
  for (let i = 0; i < 62; i++) { const t = Math.sqrt(rand()), y = 5.6 - 8.4 * t, x = 8.7 + (rand() * 2 - 1) * 3.1 * t; list.push([x, y, 0.2 + rand() * 0.24, i % 7 === 0 ? '#ff5a3e' : i % 9 === 0 ? '#7fd0ff' : cols[i % 5], 0.7]); }
  for (let i = 0; i < 12; i++) list.push([-10.5 + rand() * 3.6, -1 + rand() * 3.4, 0.3 + rand() * 0.3, cols[i % 3], 0.45]);
  const bok = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uNight: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 q; varying vec3 c; varying float f; void main(){ q = position.xy; c = instanceColor; f = float(gl_InstanceID); gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 q; varying vec3 c; varying float f; uniform float uTime,uNight; void main(){ float d = length(q); float a = smoothstep(1.,.86,d)*(.62+.38*smoothstep(.5,.95,d)); a *= .72+.28*sin(uTime*(.6+fract(f*.37))+f*2.1); gl_FragColor = vec4(c*a*(.85+.35*uNight), 1.); }',
  }), list.length);
  list.forEach(([x, y, r, c, k], i) => { bok.setMatrixAt(i, T(x, y, -14.2, 0, 0, 0, r)); bok.setColorAt(i, new THREE.Color(c).multiplyScalar(k)); });
  bok.frustumCulled = false; bok.renderOrder = -8;
  // the dark mass of the corner tree
  const tree = new THREE.Mesh(new THREE.PlaneGeometry(10, 13), new THREE.ShaderMaterial({
    uniforms: bg.material.uniforms, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 p; uniform float uNight; void main(){ float t = (5.4-p.y)/10.8; float w = 3.6*t + .25*sin(p.y*3.2); float a = smoothstep(w+.55, w-.55, abs(p.x))*smoothstep(-.02,.1,t)*smoothstep(1.,.95,t); gl_FragColor = vec4(mix(vec3(.10,.115,.06), vec3(.03,.045,.035), uNight), a); }',
  }));
  tree.position.set(8.7, 0.6, -14.5); tree.renderOrder = -9;
  room.add(tree, bok);

  // warm pool of light the globe throws on the table
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 1 } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 p; uniform float uK; void main(){ float r = length(p); gl_FragColor = vec4(vec3(.55,.24,.075)*uK*smoothstep(5.2,1.6,r)*.3, 1.); }',
  }));
  pool.position.y = 0.006; room.add(pool);

  const candle = new THREE.PointLight('#ff9c44', 6, 9, 2); candle.position.set(-3.4, 1.25, -1.5); room.add(candle);
  return { room, bg, bok, pool, candle, steamAt: new THREE.Vector3(3.35, 0.95, -1.35) };
}
