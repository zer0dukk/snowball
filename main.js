import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { buildVillage, ground, R, INNER } from './village.js';
import { buildBase, buildRoom, ROOM_ENV, CENTER_Y } from './room.js';
import { canvas, tex, rng } from './kit.js';
import { setMusic, tinkle, hush } from './audio.js';

const $ = id => document.getElementById(id), cv = $('c');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: cv, powerPreference: 'high-performance' }); }
catch (e) { $('loadmsg').textContent = '이 브라우저에서는 3D(WebGL)를 켤 수 없어요. 다른 브라우저로 열어 주세요.'; throw e; }
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;

/* ---------------- scene ---------------- */
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(27, 1, 0.5, 60);
const V = buildVillage(), B = buildBase(V.mats), RM = buildRoom(V.mats);
const globe = new THREE.Group(), spin = new THREE.Group(); // globe: position + tilt, spin: turntable
V.world.position.y = CENTER_Y;
spin.add(B.g, V.world); globe.add(spin);
const REST = 0.045;
globe.position.y = REST;
scene.add(globe, RM.room);
document.fonts?.load('128px Jua', '포근한 숲마을').then(B.drawPlaque, () => {});

const key = new THREE.DirectionalLight('#ffd0a0', 3);
key.position.set(-5.2, 8.2, 6.4); key.target.position.set(0, 1.6, 0);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -5, right: 5, top: 4.6, bottom: -4.6, near: 2, far: 20 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 4;
const hemi = new THREE.HemisphereLight('#c3ccff', '#ffb98a', 1);
const back = new THREE.DirectionalLight('#ffb38a', 1); back.position.set(3, 4, -8); // window light from behind
scene.add(key, key.target, hemi, back);

const uNight = { value: 0 };
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uNight }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: ROOM_ENV + 'varying vec3 d; void main(){ gl_FragColor = vec4(roomEnv(normalize(d)),1.); }' })));
const pm = new THREE.PMREMGenerator(renderer);
const envs = [0, 1].map(n => { uNight.value = n; return pm.fromScene(envScene, 0.02).texture; });
uNight.value = 0;

/* ---------------- snow ---------------- */
const N = 3400, rand = rng(4), lifeAt = new Float32Array(N);
const P = new Float32Array(N * 3), W = new Float32Array(N * 3), A = new Float32Array(N), S = new Float32Array(N), st = new Uint8Array(N), drag = new Float32Array(N), fall = new Float32Array(N);
function inBall(i, yMin = -0.6) { let x, y, z; do { x = rand() * 2 - 1; y = rand() * 2 - 1; z = rand() * 2 - 1; } while (x * x + y * y + z * z > 0.92 || y * INNER < yMin || y * INNER < ground(x * INNER, z * INNER)); P[i * 3] = x * INNER; P[i * 3 + 1] = y * INNER; P[i * 3 + 2] = z * INNER; }
function toRest(i) { const a = rand() * 6.283, r = Math.sqrt(rand()) * 1.6, x = Math.cos(a) * r, z = Math.sin(a) * r; P[i * 3] = x; P[i * 3 + 2] = z; P[i * 3 + 1] = ground(x, z) + 0.006; W[i * 3] = W[i * 3 + 1] = W[i * 3 + 2] = 0; st[i] = 1; lifeAt[i] = rand() * 9; }
let aloft = 0;
for (let i = 0; i < N; i++) {
  S[i] = 0.011 + rand() ** 2.2 * 0.021; if (rand() < 0.07) S[i] = -S[i] * 0.8; // negative size = gold glitter
  drag[i] = 2 + rand() * 2.5; fall[i] = 0.10 + Math.abs(S[i]) * 6 + rand() * 0.06; A[i] = 1;
  if (i < N * 0.36) { inBall(i); aloft++; } else toRest(i);
}
const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
snowGeo.setAttribute('aA', new THREE.BufferAttribute(A, 1).setUsage(THREE.DynamicDrawUsage));
snowGeo.setAttribute('aS', new THREE.BufferAttribute(S, 1));
const lampsU = [V.lights.fire, V.lights.lamp, V.lights.window].map(l => l.position);
const snowMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: true, // depth keeps airborne flakes sharp against the blurred room
  uniforms: { uPx: { value: 1 }, uAmb: { value: new THREE.Color() }, uL: { value: lampsU }, uLk: { value: 1 }, uTime: { value: 0 } },
  vertexShader: /* glsl */`
    attribute float aA, aS; uniform float uPx, uLk, uTime; uniform vec3 uAmb, uL[3]; varying vec4 vC;
    void main(){
      vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv;
      float s = abs(aS); gl_PointSize = max(1.6, s*uPx/-mv.z);
      vec3 l = uAmb; for (int i=0;i<3;i++){ vec3 q = position-uL[i]; l += vec3(1.5,.68,.24)*uLk/(1.+18.*dot(q,q)); }
      if (aS < 0.) { float g = pow(.5+.5*sin(uTime*3.+position.x*31.+position.y*47.+position.z*23.),6.); l = mix(vec3(.75,.48,.2)*.7, vec3(4.,2.6,1.2), g); }
      vC = vec4(l, aA);
    }`,
  fragmentShader: 'varying vec4 vC; void main(){ float d = length(gl_PointCoord-.5)*2.; float a = smoothstep(1.,.55,d); if (a*vC.a < .12) discard; gl_FragColor = vec4(vC.rgb*(1.08-.22*d), a*vC.a*.96); }',
});
const snow = new THREE.Points(snowGeo, snowMat); snow.frustumCulled = false; snow.renderOrder = 5;
V.world.add(snow);

let energy = 0, swirl = 0;
function stepSnow(dt, t, acc, spinV) {
  const e = energy, want = N * 0.36;
  aloft = 0;
  for (let i = 0; i < N; i++) {
    const k = i * 3; let x = P[k], y = P[k + 1], z = P[k + 2];
    if (st[i]) { // resting on the ground
      if (e > 0.35 && Math.random() < dt * e * 3.2) { st[i] = 0; W[k] = (Math.random() - 0.5) * e * 1.6; W[k + 1] = (0.5 + Math.random()) * e * 1.25; W[k + 2] = (Math.random() - 0.5) * e * 1.6; A[i] = 1; }
      else {
        lifeAt[i] -= dt;
        if (lifeAt[i] < 0) { if (aloftPrev < want) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 1.5; P[k] = Math.cos(a) * r; P[k + 2] = Math.sin(a) * r; P[k + 1] = Math.sqrt(INNER * INNER - r * r) * (0.72 + Math.random() * 0.26); W[k] = W[k + 1] = W[k + 2] = 0; A[i] = 0; st[i] = 0; aloftPrev++; } else lifeAt[i] = Math.random() * 5; }
        continue;
      }
    }
    aloft++;
    if (A[i] < 1) A[i] = Math.min(1, A[i] + dt * 0.8);
    // slow curling currents, stronger while the water is stirred
    const f = 0.055 + e * 0.75, q = 1.5 + e * 0.35, s = t * (0.35 + e * 0.2);
    const ux = (Math.sin(y * 2.1 * q + s * 1.3) + Math.cos(z * 1.7 * q - s)) * f * 0.6 - z * swirl;
    const uy = (Math.sin(z * 1.9 * q + s * 0.9) + Math.cos(x * 2.3 * q + s * 1.1)) * f * 0.6 + e * 0.12 * (1.2 - y);
    const uz = (Math.sin(x * 2.0 * q - s * 1.2) + Math.cos(y * 1.8 * q + s * 0.8)) * f * 0.6 + x * swirl;
    const d = Math.min(1, drag[i] * dt);
    W[k] += (ux - W[k]) * d - acc.x * dt * 0.2; W[k + 1] += (uy - fall[i] - W[k + 1]) * d - acc.y * dt * 0.2; W[k + 2] += (uz - W[k + 2]) * d - acc.z * dt * 0.2;
    x += W[k] * dt; y += W[k + 1] * dt; z += W[k + 2] * dt;
    const r2 = x * x + y * y + z * z, lim = INNER - 0.03;
    if (r2 > lim * lim) { const r = Math.sqrt(r2), nx = x / r, ny = y / r, nz = z / r, vn = W[k] * nx + W[k + 1] * ny + W[k + 2] * nz; x = nx * lim; y = ny * lim; z = nz * lim; if (vn > 0) { W[k] -= vn * 1.25 * nx; W[k + 1] -= vn * 1.25 * ny; W[k + 2] -= vn * 1.25 * nz; } }
    const g = ground(x, z) + 0.006;
    if (y < g) { y = g; if (e > 0.6) W[k + 1] = Math.abs(W[k + 1]) * 0.6 + e * 0.3; else { st[i] = 1; lifeAt[i] = 1 + Math.random() * 8; } }
    P[k] = x; P[k + 1] = y; P[k + 2] = z;
  }
  aloftPrev = aloft;
  snowGeo.attributes.position.needsUpdate = snowGeo.attributes.aA.needsUpdate = true;
}
let aloftPrev = aloft;
function burst(p, n, r, up) { // a puff of snow knocked off something
  for (let i = 0, c = 0; i < N && c < n; i++) if (st[i]) { st[i] = 0; A[i] = 1; c++; const k = i * 3, a = Math.random() * 6.283, q = r * Math.sqrt(Math.random()); P[k] = p.x + Math.cos(a) * q; P[k + 1] = p.y + (Math.random() - 0.3) * r; P[k + 2] = p.z + Math.sin(a) * q; W[k] = Math.cos(a) * 0.5; W[k + 1] = up * Math.random(); W[k + 2] = Math.sin(a) * 0.5; }
}

/* ---------------- smoke, steam, sparks ---------------- */
function puffs(n, o) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) a[i] = Math.random();
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime: { value: 0 }, uPx: snowMat.uniforms.uPx, uC: { value: new THREE.Color(o.c) }, uLean: { value: new THREE.Vector3() } },
    vertexShader: `uniform float uTime,uPx; uniform vec3 uLean; varying float a; void main(){ float t = fract(uTime*${o.v.toFixed(3)}*(.8+.4*position.y)+position.x);
      vec3 p = vec3((position.y-.5)*${o.w.toFixed(3)}, t*${o.h.toFixed(3)}, (position.z-.5)*${o.w.toFixed(3)}); p.x += sin(t*5.+position.z*6.+uTime*.6)*${o.sway.toFixed(3)}*t; p.z += cos(t*4.+position.y*6.)*${o.sway.toFixed(3)}*t; p += uLean*t*t;
      vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = mix(${o.s0.toFixed(3)},${o.s1.toFixed(3)},t)*uPx/-mv.z; a = smoothstep(0.,.15,t)*pow(1.-t,${o.fade || 1.3})*${o.a.toFixed(3)}; }`,
    fragmentShader: 'uniform vec3 uC; varying float a; void main(){ float d = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(uC, a*smoothstep(1.,0.,d)); }' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 6; return p;
}
const smoke = puffs(26, { c: '#e9dfe2', v: 0.13, w: 0.03, h: 0.85, sway: 0.09, s0: 0.05, s1: 0.2, a: 0.34 }); smoke.position.copy(V.smokeAt); V.world.add(smoke);
const sparks = puffs(16, { c: '#ff9a3c', v: 0.4, w: 0.09, h: 0.6, sway: 0.09, s0: 0.022, s1: 0.012, a: 1, add: true, fade: 0.7 }); sparks.material.uniforms.uC.value.multiplyScalar(4); sparks.position.copy(V.firePos); V.world.add(sparks);
const steam = puffs(26, { c: '#fff0e0', v: 0.1, w: 0.4, h: 1.5, sway: 0.24, s0: 0.25, s1: 0.75, a: 0.085 }); steam.position.copy(RM.steamAt); scene.add(steam);

/* ---------------- emotes ---------------- */
const draws = {
  heart: c => { c.fillStyle = '#ef5f5a'; c.beginPath(); c.moveTo(64, 88); c.bezierCurveTo(18, 58, 30, 26, 50, 30); c.quadraticCurveTo(61, 32, 64, 44); c.quadraticCurveTo(67, 32, 78, 30); c.bezierCurveTo(98, 26, 110, 58, 64, 88); c.fill(); },
  note: c => { c.fillStyle = c.strokeStyle = '#3f8f86'; c.lineWidth = 7; c.beginPath(); c.ellipse(48, 78, 12, 9, -0.3, 0, 7); c.ellipse(84, 70, 12, 9, -0.3, 0, 7); c.fill(); c.beginPath(); c.moveTo(57, 77); c.lineTo(57, 36); c.lineTo(93, 28); c.lineTo(93, 68); c.stroke(); },
  wow: c => { c.fillStyle = '#f0952e'; c.beginPath(); c.roundRect(56, 24, 16, 40, 8); c.fill(); c.beginPath(); c.arc(64, 80, 9, 0, 7); c.fill(); },
};
const emoteMats = Object.fromEntries(Object.entries(draws).map(([k, d]) => [k, new THREE.SpriteMaterial({ depthWrite: false, transparent: true, map: tex(canvas(128, 128, c => {
  c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(64, 56, 46, 0, 7); c.fill(); c.beginPath(); c.moveTo(50, 92); c.lineTo(64, 118); c.lineTo(78, 92); c.fill(); d(c); })) })]));
V.villagers.forEach(v => { v.em = new THREE.Sprite(emoteMats.heart); v.em.center.set(0.5, 0); v.em.position.y = 0.52; v.em.scale.setScalar(0); v.em.renderOrder = 8; v.emT = 0; v.g.add(v.em); });
const emote = (v, k, s = 1.8) => { v.em.material = emoteMats[k]; v.emT = v.emD = s; };

/* ---------------- glass + post pipeline ---------------- */
const rtOpt = { type: THREE.HalfFloatType, samples: 4 };
const rtA = new THREE.WebGLRenderTarget(4, 4, rtOpt); rtA.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
const rtD = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
const rtB = new THREE.WebGLRenderTarget(4, 4, { ...rtOpt, depthBuffer: false });
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.4, 0.7, 1.2);
const U = { tA: { value: rtA.texture }, tD: { value: rtD.texture }, tZ: { value: rtA.depthTexture }, uRes: { value: new THREE.Vector2() }, uFocus: { value: 10 }, uNear: { value: cam.near }, uFar: { value: cam.far }, uNight };
const COMMON = /* glsl */`
  uniform sampler2D tA, tD, tZ; uniform vec2 uRes; uniform float uFocus, uNear, uFar;
  float viewZ(vec2 uv){ float d = texture2D(tZ, uv).x; return uNear*uFar/(uFar - d*(uFar-uNear)); }
  float coc(float z){ return clamp(max((z-uFocus-2.1)/7., (uFocus-3.-z)/3.5), 0., 1.); }`;
const quadV = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }';
const dofQ = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: U, vertexShader: quadV, depthTest: false, depthWrite: false, fragmentShader: COMMON + /* glsl */`
  varying vec2 vUv; void main(){ float c0 = coc(viewZ(vUv)); vec3 s = texture2D(tA,vUv).rgb*.02; float w = .02;
    if (c0 > .01) { float asp = uRes.y/uRes.x; for (int i=0;i<34;i++){ float f = float(i)+.5, r = sqrt(f/34.)*.014*max(c0,.25), a = f*2.39996; vec2 u = vUv + vec2(cos(a)*asp, sin(a))*r; float k = coc(viewZ(u))+.0001; vec3 q = min(texture2D(tA,u).rgb, vec3(6.)); s += q*k; w += k; } }
    gl_FragColor = vec4(s/w, c0); }` }));
const baseQ = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: U, vertexShader: quadV, depthTest: false, depthWrite: false, fragmentShader: COMMON + 'varying vec2 vUv; void main(){ vec4 d = texture2D(tD,vUv); gl_FragColor = vec4(mix(texture2D(tA,vUv).rgb, d.rgb, smoothstep(.02,.25,d.a)),1.); }' }));
const glassScene = new THREE.Scene();
const cut = Math.PI - Math.asin(1.46 / R);
const glass = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 96, 0, Math.PI * 2, 0, cut), new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec3 vN, vP; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: COMMON + ROOM_ENV + /* glsl */`
    varying vec3 vN, vP;
    vec3 scn(vec2 uv){ vec4 d = texture2D(tD,uv); return mix(texture2D(tA,uv).rgb, d.rgb, smoothstep(.02,.25,d.a)); }
    void main(){
      vec2 uv = gl_FragCoord.xy/uRes; if (texture2D(tZ,uv).x < gl_FragCoord.z) discard;
      vec3 N = normalize(vN), I = normalize(vP-cameraPosition); float nv = clamp(-dot(N,I),0.,1.);
      vec2 dir = normalize((viewMatrix*vec4(N,0.)).xy + 1e-5); float e = 1.-nv;
      float bend = .075*pow(e,5.) + .012*e*e; vec2 k = -dir*bend*vec2(uRes.y/uRes.x,1.);
      vec3 c = vec3(scn(uv+k*.93).r, scn(uv+k).g, scn(uv+k*1.07).b);
      c *= mix(vec3(1.), vec3(.60,.62,.68), pow(e,5.)*.9);                       // thickness at the rim
      float F = .035 + .965*pow(e,5.);
      vec3 r1 = roomEnv(reflect(I,N)); c = mix(c, r1, clamp(F*.62,0.,1.)) + r1*.075;
      float b = 2.*nv; vec3 Q = vP + I*b*${R.toFixed(1)}; vec3 N2 = -normalize(Q-(vP-N*${R.toFixed(1)}));      // reflection on the far inner wall
      c += roomEnv(reflect(I,N2))*.022*smoothstep(.15,.6,nv);
      c += vec3(1.,.72,.45)*pow(e,9.)*.22;
      gl_FragColor = vec4(c,1.);
    }` }));
glass.matrixAutoUpdate = false; glass.frustumCulled = false;
glassScene.add(glass);
const finalQ = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tB: { value: rtB.texture }, uE: { value: 1 }, uNight, uTime: { value: 0 }, uAsp: { value: 1 } }, vertexShader: quadV, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: /* glsl */`
  uniform sampler2D tB; uniform float uE, uNight, uTime, uAsp; varying vec2 vUv;
  vec3 aces(vec3 v){ v = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a = v*(v+.0245786)-.000090537, b = v*(.983729*v+.4329510)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
  void main(){
    vec3 c = texture2D(tB,vUv).rgb*uE; vec2 q = (vUv-.5)*vec2(min(uAsp,1.3),1.);
    c *= mix(1., .42, smoothstep(.35,1.05,length(q)*1.25));
    c = aces(c);
    c = mix(vec3(dot(c,vec3(.2126,.7152,.0722))), c, 1.1);
    c = pow(c, vec3(1./2.2)); c = mix(c, c*c*(3.-2.*c), .16);
    c += mix(vec3(.022,.010,.0), vec3(.006,.006,.022), uNight)*(1.-c);
    c += (fract(sin(dot(gl_FragCoord.xy+uTime, vec2(12.9898,78.233)))*43758.5453)-.5)*.012;
    gl_FragColor = vec4(c,1.);
  }` }));

let pr = Math.min(devicePixelRatio || 1, 2), W0 = 1, H0 = 1, fit = 12;
function resize() {
  W0 = innerWidth; H0 = innerHeight;
  renderer.setPixelRatio(pr); renderer.setSize(W0, H0, false);
  const w = Math.max(2, Math.floor(W0 * pr)), h = Math.max(2, Math.floor(H0 * pr));
  rtA.setSize(w, h); rtB.setSize(w, h); rtD.setSize(w >> 1, h >> 1); bloom.setSize(w, h);
  U.uRes.value.set(w, h); finalQ.material.uniforms.uAsp.value = W0 / H0;
  cam.aspect = W0 / H0; cam.updateProjectionMatrix();
  const tn = Math.tan(cam.fov * Math.PI / 360);
  fit = Math.max(5.9 / (2 * tn), 4.6 / (2 * tn * cam.aspect));
  snowMat.uniforms.uPx.value = h / tn;
}
addEventListener('resize', resize); resize();

/* ---------------- mood: dusk <-> night ---------------- */
let mood = 0, moodT = 0;
const col = (a, b) => { const x = new THREE.Color(a), y = new THREE.Color(b), o = new THREE.Color(); return t => o.lerpColors(x, y, t); };
const cKey = col('#ffd3a6', '#8ea4ff'), cSky = col('#c9c6ff', '#5c6fd0'), cGr = col('#ffc39c', '#8a4b38'), cBack = col('#ff9d6e', '#7f95ff'), cAmb = col('#fff1ea', '#8391d6');
let houseOn = 1, houseK = 1;
function applyMood() {
  const n = mood; uNight.value = n; RM.bg.material.uniforms.uNight.value = n; RM.bok.material.uniforms.uNight.value = n;
  key.color.copy(cKey(n)); key.intensity = lerp(3.0, 0.8, n);
  hemi.color.copy(cSky(n)); hemi.groundColor.copy(cGr(n)); hemi.intensity = lerp(1.25, 0.5, n);
  back.color.copy(cBack(n)); back.intensity = lerp(1.3, 0.32, n);
  scene.environment = envs[n > 0.5 ? 1 : 0]; scene.environmentIntensity = lerp(0.42, 0.5, n);
  snowMat.uniforms.uAmb.value.copy(cAmb(n)).multiplyScalar(lerp(1.0, 0.62, n)); snowMat.uniforms.uLk.value = lerp(0.7, 1.25, n);
  smoke.material.uniforms.uC.value.copy(cAmb(n)).multiplyScalar(lerp(0.85, 0.35, n));
  steam.material.uniforms.uC.value.copy(cAmb(n)).multiplyScalar(lerp(0.95, 0.4, n));
  RM.pool.material.uniforms.uK.value = lerp(0.7, 1.15, n);
  finalQ.material.uniforms.uE.value = lerp(0.98, 1.16, n);
}

/* ---------------- shaking ---------------- */
const pos = new THREE.Vector3(), vel = new THREE.Vector3(), tgt = new THREE.Vector3(), prevV = new THREE.Vector3(), acc = new THREE.Vector3(), aL = new THREE.Vector3();
let tx = 0, tz = 0, vx = 0, vz = 0, yaw = -0.12, yawV = 0, pitch = 0.235, pitchT = 0.235, zoom = 1, zoomT = 1, held = false, autoT = 0, playing = false, idle = 0, shaken = 0;
function autoShake() { autoT = calm ? 0.7 : 1.5; hintDone(); }
const hintDone = () => { if (++shaken === 2) $('hint').classList.add('off'); };
function motion(dt, t) {
  if (autoT > 0) { autoT -= dt; const k = Math.min(1, autoT * 3) * (calm ? 0.3 : 1); tgt.set(Math.sin(t * 15) * 0.52 * k, 0.55 * k + Math.sin(t * 22) * 0.2 * k, Math.cos(t * 12) * 0.15 * k); }
  else if (!held && !motionOn) tgt.set(0, 0, 0);
  if (motionOn) { if (performance.now() - lastEv > 400 && !held && autoT <= 0) tgt.set(0, 0, 0); energy = Math.max(energy, sensorE); sensorE *= Math.exp(-dt * 6); }
  const on = held || autoT > 0 || (motionOn && tgt.lengthSq() > 0.001), k = on ? 260 : 95, c = on ? 17 : 11;
  vel.x += ((tgt.x - pos.x) * k - vel.x * c) * dt; vel.y += ((tgt.y - pos.y) * k - vel.y * c) * dt; vel.z += ((tgt.z - pos.z) * k - vel.z * c) * dt;
  pos.addScaledVector(vel, dt);
  if (pos.y < 0) { pos.y = 0; if (vel.y < 0) { if (vel.y < -0.8) { vz += vel.x * 0.05; energy = Math.min(2.2, energy - vel.y * 0.05); } vel.y *= -0.22; } }
  const lift = clamp(pos.y * 1.5, 0, 1), wx = clamp((tgt.z - pos.z) * 0.5 + vel.z * 0.035, -0.5, 0.5) * lift, wz = clamp(-pos.x * 0.12 - vel.x * 0.045, -0.5, 0.5) * lift;
  vx += ((wx - tx) * 160 - vx * 13) * dt; vz += ((wz - tz) * 160 - vz * 13) * dt; tx += vx * dt; tz += vz * dt;
  const mx = 0.012 + pos.y * 0.55; tx = clamp(tx, -mx, mx); tz = clamp(tz, -mx, mx);
  acc.subVectors(vel, prevV).divideScalar(dt).clampLength(0, 60); prevV.copy(vel);
  const a = acc.length(); energy = clamp(energy + Math.max(0, a - 5) * dt * 0.105, 0, 2.2);
  energy *= Math.exp(-dt * (on ? 0.25 : 0.62)); if (a > 22) tinkle(a / 40);
  // turntable
  if (dragBg) idle = 0; else { idle += dt; yawV *= Math.exp(-dt * 2.2); if (!calm) { if (playing) yawV += (0.3 - yawV) * dt * 3; else if (idle > 5) yawV += (Math.sin(t * 0.22) * 0.05 - yawV) * dt * 2; } }
  yaw += yawV * dt;
  swirl += ((yawV * -0.12 + vz * 0.12) - swirl) * dt * 1.5;
  aL.copy(acc).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw);
  globe.position.set(pos.x, REST + pos.y, pos.z); globe.rotation.set(tx, 0, tz); spin.rotation.y = yaw;
  if (playing) B.key.rotation.x += dt * 1.1;
}

/* ---------------- pointer: grab, turn, tap, zoom ---------------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), hit = new THREE.Vector3(), grab = new THREE.Vector3(), ctr = new THREE.Vector3(), tmp = new THREE.Vector3(), sph = new THREE.Sphere();
const ptr = new Map(); let dragBg = false, moved = 0, pinch = 0;
const aim = e => { ndc.set(e.clientX / W0 * 2 - 1, 1 - e.clientY / H0 * 2); ray.setFromCamera(ndc, cam); };
const onGlobe = () => { V.world.getWorldPosition(ctr); sph.set(ctr, R); return ray.ray.intersectSphere(sph, hit); };
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0;
  if (ptr.size === 2) { held = dragBg = false; const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); return; }
  aim(e);
  if (onGlobe()) { held = 'maybe'; plane.setFromNormalAndCoplanarPoint(tmp.set(cam.position.x, 0, cam.position.z).normalize(), ctr); ray.ray.intersectPlane(plane, grab); grab.sub(pos); held = false; downOn = true; } else { dragBg = true; downOn = false; }
  cv.style.cursor = 'grabbing';
});
let downOn = false;
cv.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId);
  if (!p) { if (e.pointerType === 'mouse') { aim(e); cv.style.cursor = onGlobe() && pick() ? 'pointer' : 'grab'; } return; }
  const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); zoomT = clamp(zoomT * pinch / q, 0.42, 1.12); pinch = q; return; }
  if (downOn && moved > 7) { if (!held) { held = true; hintDone(); } aim(e); if (ray.ray.intersectPlane(plane, hit)) { tgt.copy(hit).sub(grab); const m = Math.hypot(tgt.x, tgt.z), lim = 1.5; if (m > 0) { const s = lim * Math.tanh(m / lim) / m; tgt.x *= s; tgt.z *= s; } tgt.y = 0.28 + 1.1 * Math.tanh(Math.max(-0.25, tgt.y) / 1.1); } }
  if (dragBg) { yawV = lerp(yawV, dx * 0.0062 * 60, 0.35); yaw += dx * 0.0062; yawV = clamp(yawV, -4, 4); pitchT = clamp(pitchT + dy * 0.0028, 0.05, 0.75); }
});
const up = e => { if (!ptr.delete(e.pointerId)) return; if (e.type === 'pointerup' && downOn && moved <= 7) { aim(e); if (onGlobe()) tap(pick()); } held = dragBg = downOn = false; cv.style.cursor = 'grab'; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); zoomT = clamp(zoomT * Math.exp(e.deltaY * 0.0011), 0.42, 1.12); }, { passive: false });
cv.addEventListener('keydown', e => {
  const k = e.key; if (k === ' ' || k === 'Enter') autoShake(); else if (k === 'ArrowLeft') yawV -= 1.2; else if (k === 'ArrowRight') yawV += 1.2; else if (k === 'ArrowUp') pitchT = clamp(pitchT + 0.08, 0.05, 0.75); else if (k === 'ArrowDown') pitchT = clamp(pitchT - 0.08, 0.05, 0.75); else if (k === '+' || k === '=') zoomT = clamp(zoomT * 0.88, 0.42, 1.12); else if (k === '-') zoomT = clamp(zoomT / 0.88, 0.42, 1.12); else return;
  e.preventDefault();
});
function pick() { // nearest interactive thing along the ray
  let best = null, bd = 1e9;
  for (const s of V.spots) { V.world.localToWorld(tmp.copy(s.p)); const d = ray.ray.distanceToPoint(tmp), z = tmp.distanceTo(ray.ray.origin) + (s.kind === 'house' || s.kind === 'tree' ? 0.4 : 0); if (d < s.r && z < bd) { bd = z; best = s; } }
  return best;
}
let smHop = 0, fireBoost = 0;
function tap(s) {
  if (!s) return;
  if (s.kind === 'villager') { const v = V.villagers[s.i]; v.vy = 1.5; emote(v, playing ? 'note' : 'heart'); }
  if (s.kind === 'house') { houseOn = houseOn ? 0 : 1; }
  if (s.kind === 'tree') burst(s.p, 150, 0.42, 0.7);
  if (s.kind === 'snowman') { smHop = 1; burst(s.p, 40, 0.18, 0.8); }
  if (s.kind === 'fire') fireBoost = 1;
}

/* ---------------- buttons ---------------- */
$('shake').onclick = autoShake;
$('music').onclick = async () => { playing = !playing; $('music').setAttribute('aria-pressed', playing); try { await setMusic(playing); } catch { playing = false; $('music').setAttribute('aria-pressed', false); } if (playing) V.villagers.forEach((v, i) => setTimeout(() => emote(v, 'note', 2.6), 500 + i * 500)); };
$('night').onclick = () => { moodT = moodT ? 0 : 1; $('night').setAttribute('aria-pressed', !!moodT); };
document.addEventListener('visibilitychange', () => hush(document.hidden));
// Shaking a real phone. Once allowed it is remembered: later visits just work.
let motionOn = false, perms = null, permState = '', heard = false, gInit = false, sensorE = 0, lastEv = 0, noteT;
const lp = new THREE.Vector3(), touch = matchMedia('(pointer: coarse)').matches, needsAsk = () => typeof DeviceMotionEvent !== 'undefined' && !!DeviceMotionEvent.requestPermission;
const memo = { get: () => { try { return localStorage.getItem('globe-motion') === '1'; } catch { return false; } }, set: v => { try { localStorage.setItem('globe-motion', v ? '1' : '0'); } catch { /* private mode */ } } };
const LINK = location.href.split('#')[0];
function note(text, link) {
  const n = $('note'); clearTimeout(noteT); n.hidden = false; $('notetext').textContent = text; $('copy').hidden = !link; $('copy').textContent = '링크 복사';
  noteT = setTimeout(() => { n.hidden = true; }, link ? 15000 : 5000);
}
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(LINK); $('copy').textContent = '복사했어요'; } catch { $('notetext').textContent = LINK; $('copy').hidden = true; } };

function onMotion(e) {
  const a = e.acceleration?.x != null ? e.acceleration : null, g = e.accelerationIncludingGravity; if (!a && g?.x == null) return;
  heard = true; lastEv = performance.now();
  let x, y, z;
  if (a) ({ x, y, z } = a);
  else { if (!gInit) { gInit = true; lp.set(g.x, g.y, g.z); } lp.lerp(tmp.set(g.x, g.y, g.z), 0.1); x = g.x - lp.x; y = g.y - lp.y; z = g.z - lp.z; }
  const r = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); // follow the screen in landscape
  [x, y] = [x * c + y * s, y * c - x * s];
  if (held || autoT > 0) return;
  const m = Math.hypot(x, y, z);
  if (m < 2) { tgt.multiplyScalar(0.8); if (tgt.lengthSq() < 0.002) tgt.set(0, 0, 0); return; }
  tgt.set(clamp(-x * 0.075, -1.1, 1.1), clamp(0.22 + Math.abs(y) * 0.05 + m * 0.012, 0, 1.1), clamp(-z * 0.035, -0.45, 0.45));
  sensorE = Math.max(sensorE, Math.min(2.2, (m - 2) * 0.11)); // snow answers the hand directly, not only the glass
  if (m > 6) $('hint').classList.add('off');
}
function setMotion(v) {
  motionOn = v; $('motion').setAttribute('aria-pressed', v); removeEventListener('devicemotion', onMotion);
  if (v) { gInit = heard = false; addEventListener('devicemotion', onMotion); } else tgt.set(0, 0, 0);
}
async function startMotion(asked, ask = true) {
  let refused = false;
  try {
    // Ask the viewer only when it is not already granted: iOS needs its own request inside the tap itself.
    if (perms && permState !== 'granted' && permState !== 'unavailable') { memo.set(true); const r = await perms.request(['motion']); permState = await perms.state?.('motion') ?? (typeof r === 'string' ? r : r?.motion) ?? ''; }
    if (permState === 'unavailable') throw 'here';
    if (permState === 'denied') throw 'denied';
    if (ask && needsAsk()) try { refused = await DeviceMotionEvent.requestPermission() !== 'granted'; } catch { refused = true; }
    // Judge by whether readings arrive, not by the answer: engines differ in what they reply.
    memo.set(true); setMotion(true);
    for (let i = 0; i < 25 && !heard && motionOn; i++) await new Promise(r => setTimeout(r, 100));
    if (!motionOn) return true;
    if (!heard) throw refused ? 'ios' : 'silent';
    if (asked) note('이제 폰을 흔들어 보세요!');
    return true;
  } catch (why) {
    setMotion(false);
    if (!asked) return false;
    if (why === 'denied') note('움직임 권한이 꺼져 있어요. 화면 메뉴의 권한에서 움직임을 허용해 주세요.');
    else if (why === 'ios') note('움직임 접근이 허용되지 않았어요. 폰 흔들기를 한 번 더 누르고 허용을 눌러 주세요. 그래도 안 되면 페이지를 새로 열어 주세요.');
    else note('여기서는 폰 움직임을 읽을 수 없어요. 링크를 복사해 사파리나 크롬에서 열면 폰을 흔들 수 있어요.', true);
  }
}
$('motion').onclick = () => { if (motionOn) { memo.set(false); setMotion(false); } else startMotion(true); };
if (touch) {
  $('motion').hidden = false;
  const resume = async () => { // allowed before: start right away, or on the first touch where iOS insists on one
    if (motionOn || !memo.get() || await startMotion(false, false) || !needsAsk()) return;
    addEventListener('pointerup', e => { if (!motionOn && memo.get() && !e.target.closest?.('#motion')) startMotion(false); }, { once: true });
  };
  resume();
}

/* ---------------- living details ---------------- */
const cT = new THREE.Color(), balloonHome = V.balloon.position.clone(), sway = new THREE.Vector3(), swayV = new THREE.Vector3(); let wowAt = 0;
function animate(dt, t) {
  const tt = calm ? 0 : t;
  V.bulbs.forEach((b, i) => { const k = 0.55 + 0.45 * Math.sin(tt * 1.7 + i * 2.4); V.bulbMesh.setColorAt(i, cT.copy(b.col).multiplyScalar(lerp(1.6, 1.8, mood) + 2 * k * k)); }); V.bulbMesh.instanceColor.needsUpdate = true;
  const fl = 1 + 0.13 * Math.sin(tt * 11) + 0.09 * Math.sin(tt * 17.3 + 1) + fireBoost * 0.9; fireBoost *= Math.exp(-dt * 1.6);
  V.flames.forEach((f, i) => { f.scale.set(1 + 0.08 * Math.sin(tt * 9 + i * 2), (1 + 0.16 * Math.sin(tt * 12.7 + i * 1.7) + 0.08 * Math.sin(tt * 21 + i)) * (1 + fireBoost * 0.6), 1 + 0.08 * Math.cos(tt * 10 + i)); f.rotation.set(0.06 * Math.sin(tt * 7 + i) + aL.z * 0.004, 0, 0.07 * Math.sin(tt * 8.3 + i * 3) - aL.x * 0.004); });
  houseK += (houseOn - houseK) * dt * 7; V.mats.win.color.setScalar(lerp(0.05, lerp(1.15, 1.7, mood), houseK));
  const L = V.lights, g = lerp(1, 1.7, mood);
  L.window.intensity = L.window.userData.base * g * houseK; L.side.intensity = L.side.userData.base * g * houseK; L.lamp.intensity = L.lamp.userData.base * g; L.fire.intensity = L.fire.userData.base * g * fl;
  RM.candle.intensity = lerp(5, 8, mood) * (1 + 0.06 * Math.sin(tt * 9) + 0.04 * Math.sin(tt * 14.3));
  // balloon drifts and lags behind the shake
  swayV.addScaledVector(aL, -dt * 0.09); swayV.addScaledVector(sway, -dt * 9); swayV.multiplyScalar(Math.exp(-dt * 1.7)); sway.addScaledVector(swayV, dt).clampLength(0, 0.45);
  V.balloon.position.set(balloonHome.x + sway.x + 0.09 * Math.sin(tt * 0.5), balloonHome.y + sway.y + 0.045 * Math.sin(tt * 0.9), balloonHome.z + sway.z + 0.07 * Math.cos(tt * 0.43)); V.balloon.rotation.set(sway.z * 0.8, tt * 0.25, -sway.x * 0.8 + 0.05 * Math.sin(tt * 0.8));
  smHop *= Math.exp(-dt * 2.4); V.snowman.rotation.z = 0.16 * smHop * Math.sin(t * 13) + clamp(-aL.x * 0.004, -0.12, 0.12); V.snowman.scale.y = 1 + 0.1 * smHop * Math.sin(t * 15);
  if (energy > 1.05 && t > wowAt) { wowAt = t + 5; V.villagers.forEach((v, i) => setTimeout(() => emote(v, 'wow', 1.5), i * 130)); }
  V.villagers.forEach((v, i) => {
    const beat = playing ? Math.sin(t / 0.62 * Math.PI) : 0;
    if (energy > 0.7 && v.hop <= 0 && Math.random() < dt * 5) v.vy = 0.5 + Math.random() * 0.7;
    v.vy -= dt * 7; v.hop += v.vy * dt; if (v.hop < 0) { v.hop = 0; v.vy = 0; }
    v.g.position.y = v.y0 + v.hop; const sq = v.hop > 0 ? 1.04 : 1 + 0.012 * Math.sin(tt * 2.1 + v.seed);
    v.body.scale.set(2 - sq, sq, 2 - sq).multiplyScalar(1); v.body.rotation.z = clamp(-aL.x * 0.006, -0.2, 0.2) + beat * 0.045 * (i % 2 ? 1 : -1);
    v.head.rotation.set(0.05 * Math.sin(tt * 0.8 + v.seed) + (v.hop > 0 ? -0.2 : 0), 0.22 * Math.sin(tt * 0.37 + v.seed * 2), 0.05 * Math.sin(tt * 0.6 + v.seed) + beat * 0.08);
    const bl = (tt * 0.31 + v.seed * 0.37) % 1; v.eyes.scale.y = bl > 0.965 && bl > 0 ? 0.12 : 1;
    if (v.emT > 0) { v.emT -= dt; const q = Math.min(1, (v.emD - v.emT) * 6), o = Math.min(1, Math.max(0, v.emT) * 5); v.em.scale.setScalar(0.235 * o * (q < 1 ? q * (2.4 - 1.4 * q) : 1)); v.em.position.y = 0.44 + 0.02 * Math.sin(t * 5); if (i === 1) v.em.position.y += 0.1; } else v.em.scale.setScalar(0);
  });
  for (const p of [smoke, sparks, steam]) p.material.uniforms.uTime.value = tt + 20;
  smoke.material.uniforms.uLean.value.set(clamp(-aL.x * 0.012, -0.3, 0.3), 0, clamp(-aL.z * 0.012, -0.3, 0.3));
  snowMat.uniforms.uTime.value = RM.bg.material.uniforms.uTime.value = RM.bok.material.uniforms.uTime.value = tt;
}

/* ---------------- frame ---------------- */
const look = new THREE.Vector3();
function render(t) {
  const D = fit * zoom, close = clamp((1 - zoom) / 0.58, 0, 1), portrait = clamp(1.1 - cam.aspect, 0, 0.6);
  look.set(0, lerp(1.9 - portrait * 0.35, CENTER_Y - 0.42, close), 0);
  cam.position.set(0, look.y + Math.sin(pitch) * D, Math.cos(pitch) * D); cam.lookAt(look);
  U.uFocus.value = D;
  globe.updateMatrixWorld(true); glass.matrixWorld.copy(V.world.matrixWorld);
  glass.matrix.copy(glass.matrixWorld);
  renderer.setRenderTarget(rtA); renderer.render(scene, cam);
  renderer.setRenderTarget(rtD); dofQ.render(renderer);
  renderer.autoClear = false;
  renderer.setRenderTarget(rtB); renderer.clear(); baseQ.render(renderer); renderer.render(glassScene, cam);
  bloom.render(renderer, null, rtB, 0, false);
  finalQ.material.uniforms.uTime.value = t % 7; renderer.setRenderTarget(null); finalQ.render(renderer);
  renderer.autoClear = true;
}
let last = 0, T0 = 0, slow = 0, frames = 0;
function tick(dt) {
  T0 += dt;
  const n = Math.ceil(dt / 0.0085); for (let i = 0; i < n; i++) motion(dt / n, T0 - dt + dt * (i + 1) / n);
  stepSnow(dt, T0, aL, yawV);
  if (mood !== moodT) { mood = Math.abs(moodT - mood) < 0.004 ? moodT : mood + (moodT - mood) * Math.min(1, dt * 2.4); applyMood(); }
  pitch += (pitchT - pitch) * Math.min(1, dt * 8); zoom += (zoomT - zoom) * Math.min(1, dt * 7);
  animate(dt, T0);
}
function frame(now) {
  const raw = (now - last) / 1000; last = now;
  if (raw < 0.5) { slow = lerp(slow, raw, 0.05); if (++frames > 80 && slow > 0.027 && pr > 0.8) { pr = Math.max(0.8, pr * 0.82); frames = 0; slow = 0; resize(); } }
  tick(clamp(raw, 0.001, 1 / 25)); render(T0);
  requestAnimationFrame(frame);
}
applyMood();
window.__globe = { get motionOn() { return motionOn; }, tick, render, get energy() { return energy; }, get pos() { return pos; }, get aloft() { return aloft; }, set: o => { if ('yaw' in o) yaw = o.yaw; if ('pitch' in o) pitch = pitchT = o.pitch; if ('zoom' in o) zoom = zoomT = o.zoom; if ('night' in o) { mood = moodT = o.night; applyMood(); } }, info: () => renderer.info };
tick(0.016); render(0);
document.documentElement.classList.add('ready');
if (!window.__manual) requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
