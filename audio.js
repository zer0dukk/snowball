// A small music box: an original lullaby in F, synthesised with decaying partials and a soft room.
let ctx, out, timer, next = 0, bar = 0;
const MEL = [[81, 0, 84], [82, 81, 79], [81, 0, 77], [79, 0, 0], [74, 77, 82], [81, 0, 77], [79, 81, 82], [84, 0, 0],
  [84, 0, 81], [86, 84, 81], [82, 0, 86], [84, 0, 0], [82, 81, 79], [81, 79, 76], [77, 0, 0], [0, 0, 0]];
const CH = [[53, 60, 65, 69], [48, 55, 64, 70], [50, 57, 62, 65], [48, 55, 60, 64], [46, 53, 58, 62], [45, 53, 60, 65], [43, 50, 58, 62], [48, 55, 60, 64],
  [53, 60, 65, 69], [50, 57, 62, 65], [46, 53, 58, 62], [53, 60, 65, 69], [43, 50, 58, 62], [48, 55, 58, 64], [53, 60, 65, 69], [53, 60, 65, 72]];
const Q = 0.62; // seconds per beat

function init() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  out = ctx.createGain(); out.gain.value = 0;
  const len = ctx.sampleRate * 2.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
  const rv = ctx.createConvolver(), wet = ctx.createGain(); rv.buffer = ir; wet.gain.value = 0.32;
  out.connect(ctx.destination); out.connect(rv).connect(wet).connect(ctx.destination);
}
function ding(m, t, v) {
  const f = 440 * 2 ** ((m - 69) / 12);
  for (const [k, a, d] of [[1, 1, 1.9], [2, 0.18, 0.9], [3.01, 0.22, 0.5], [6.27, 0.09, 0.12]]) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = f * k;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.05);
  }
}
function schedule() {
  while (next < ctx.currentTime + 0.5) {
    const i = bar % 16, sl = i === 15 ? 1.12 : 1; // the spring slows a touch at the end of the phrase
    MEL[i].forEach((n, b) => n && ding(n, next + b * Q * sl + Math.random() * 0.012, 0.15));
    [0, 1, 2, 3, 2, 1].forEach((k, e) => ding(CH[i][k] + 12, next + e * Q / 2 * sl + Math.random() * 0.01, e ? 0.042 : 0.07));
    next += 3 * Q * sl; bar++;
  }
}
export async function setMusic(on) {
  if (on) {
    if (!ctx) init();
    await ctx.resume();
    next = ctx.currentTime + 0.15; bar = 0;
    out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(0.9, ctx.currentTime, 0.05);
    schedule(); clearInterval(timer); timer = setInterval(schedule, 150);
  } else if (ctx) { clearInterval(timer); out.gain.setTargetAtTime(0, ctx.currentTime, 0.25); }
}
let lastT = 0;
export function tinkle(k) { // glassy sparkle while shaking, only when sound is on
  if (!ctx || out.gain.value < 0.3 || ctx.currentTime - lastT < 0.07) return;
  lastT = ctx.currentTime;
  ding([89, 91, 93, 96, 98, 101][Math.floor(Math.random() * 6)], lastT, Math.min(0.06, 0.02 + k * 0.03));
}
export function hush(h) { if (ctx) h ? ctx.suspend() : ctx.resume(); }
export function click(low = 1) { // the snap of a switch
  if (!ctx) init();
  ctx.resume();
  if (ctx.state !== 'running' && navigator.userActivation && !navigator.userActivation.isActive) return;
  const t = ctx.currentTime, n = ctx.createBufferSource(), b = ctx.createBuffer(1, 1200, ctx.sampleRate), d = b.getChannelData(0), f = ctx.createBiquadFilter(), g = ctx.createGain();
  for (let i = 0; i < 1200; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 130);
  n.buffer = b; f.type = 'bandpass'; f.frequency.value = 2100 * low; f.Q.value = 1.4; g.gain.value = 0.35;
  n.connect(f).connect(g).connect(ctx.destination); n.start(t);
}
