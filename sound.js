/* Orbital Loom X — the sound of the voyage, played as it goes: there are no audio files
 * © 2026 Yousif Anwar Alkmali (يوسف أنور الكمالي) — MIT License
 *
 * The music is in the manner of the Andalusian muwashshah. The melodies are written for this project; what they borrow is the craft:
 *   maqam        each scene has its own, with the quarter tones where they belong (Rast, Bayati, Saba), not rounded to piano keys
 *   iqa          the slow samai thaqil in ten, the samai darij in six, or no beat at all: a taqsim, for the black holes
 *   form         the opening is played twice, the khana climbs, the qafla brings it home, then the drums keep time alone for a while
 *   players      oud, qanun, ney, a low string drone, a frame drum. The strings are plucked strings in the literal sense: a burst of
 *                noise runs round a delay as long as one vibration and loses its high notes on the way (Karplus and Strong, 1983)
 *
 * Space is silent; the music is a score, but the events heard over it are real ones:
 *   planets      a bell each time one completes an orbit; its pitch is 1/period, folded into the audible octaves and moved to the nearest
 *                note of the scene's maqam
 *   TRAPPIST-1   the same bells with nothing moved: the periods of the seven planets are in near-simple ratios, so they are in tune by themselves
 *   inspirals    a tone that climbs as f ∝ (time left)^(-3/8), the law two merging stars follow in general relativity
 *   pulsars      one click per turn; above 60 turns a second the clicks become a note of that frequency
 *
 * create(C, out) builds everything on any audio context, so the same code can be rendered offline and measured (tools/test_sound.html).
 */
(() => {
'use strict';
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(Math.max(x, a), b), st = (n) => Math.pow(2, n / 12);

/* seven steps in semitones above the tonic (0.5 is a quarter tone), then the step just below the tonic */
const MAQAM = {
  nahawand: [[0, 2, 3, 5, 7, 8, 10], -1],
  rast:     [[0, 2, 3.5, 5, 7, 9, 10.5], -1.5],
  bayati:   [[0, 1.5, 3, 5, 7, 8, 10], -2],
  hijaz:    [[0, 1.1, 3.9, 5, 7, 8, 10], -2],
  kurd:     [[0, 1, 3, 5, 7, 8, 10], -2],
  saba:     [[0, 1.5, 3, 4, 7, 8, 10], -2],
  ajam:     [[0, 2, 4, 5, 7, 9, 11], -1],
};
const degree = (m, d) => { const [s, lead] = MAQAM[m]; return d === -1 ? lead : s[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7); };

/* scene: drone level, wind, rumble, tonic in hertz, maqam, brightness (upper limit of the drone's filter), iqa, seconds per beat, melody level */
const SCN = {
  vortex: [0.42, 0.08, 0.00, 65.4, 'nahawand', 900, 'samai', 0.34, 1], side: [0.40, 0.12, 0.00, 73.4, 'bayati', 850, 'samai', 0.35, 0.95], galaxy: [0.42, 0.22, 0.05, 65.4, 'rast', 1100, 'samai', 0.36, 1],
  bh: [0.26, 0.10, 0.55, 73.4, 'hijaz', 480, 'taqsim', 0.44, 0.9], helio: [0.34, 0.42, 0.00, 65.4, 'rast', 850, 'darij', 0.30, 0.9], fabric: [0.42, 0.05, 0.20, 73.4, 'kurd', 850, 'taqsim', 0.40, 1], free: [0.42, 0.08, 0.00, 65.4, 'nahawand', 900, 'darij', 0.30, 1],
  pulsar: [0.26, 0.12, 0.05, 73.4, 'kurd', 650, 'taqsim', 0.46, 0.55], trappist: [0.28, 0.06, 0.00, 73.4, 'ajam', 650, '', 0.4, 0], kilonova: [0.28, 0.10, 0.24, 73.4, 'saba', 650, 'taqsim', 0.44, 0.75], threebody: [0.24, 0.06, 0.60, 73.4, 'hijaz', 520, 'taqsim', 0.38, 0.9],
  ton618: [0.22, 0.05, 0.80, 65.4, 'hijaz', 420, 'taqsim', 0.50, 0.85], sizes: [0.42, 0.05, 0.00, 65.4, 'ajam', 1000, 'darij', 0.29, 1], symphony: [0.36, 0.10, 0.42, 73.4, 'saba', 800, '', 0.4, 0], skies: [0.38, 0.28, 0.00, 73.4, 'bayati', 850, 'samai', 0.38, 0.95], odyssey: [0.42, 0.18, 0.04, 73.4, 'hijaz', 950, 'samai', 0.33, 1],
  polestar: [0.40, 0.10, 0.00, 73.4, 'hijaz', 780, 'samai', 0.36, 1], vortexmyth: [0.42, 0.08, 0.00, 65.4, 'nahawand', 900, 'samai', 0.33, 1], nosun: [0.30, 0.10, 0.30, 73.4, 'saba', 600, 'taqsim', 0.44, 0.9], comet: [0.40, 0.20, 0.00, 73.4, 'bayati', 1050, 'darij', 0.28, 1], samestars: [0.40, 0.08, 0.00, 65.4, 'rast', 850, 'darij', 0.31, 0.95],
  s2: [0.28, 0.08, 0.46, 73.4, 'kurd', 560, 'taqsim', 0.40, 0.9], sundeath: [0.36, 0.10, 0.28, 73.4, 'saba', 720, 'samai', 0.42, 0.9], timemachine: [0.40, 0.12, 0.00, 65.4, 'rast', 1000, 'samai', 0.37, 1], andromeda: [0.40, 0.16, 0.10, 65.4, 'nahawand', 850, 'samai', 0.39, 1], tonight: [0.40, 0.08, 0.00, 73.4, 'bayati', 850, 'darij', 0.31, 1],
};

/* The tunes, as [beats, step]; a string is a rest. Steps count from the tonic (0), 7 is the octave, -1 the note under it. */
const _ = null;
const TUNE = {
  samai: {                                                                  // two measures of ten each
    a: [[3, 4], [2, 5], [1, 4], [1, 3], [3, 4], [2, 3], [1, 2], [2, 3], [1, 2], [1, 1], [3, 2]],
    b: [[2, 0], [1, 1], [2, 2], [1, 3], [1, 2], [3, 4], [1, 5], [1, 4], [1, 3], [2, 2], [1, 1], [1, -1], [3, 0]],
    c: [[3, 7], [2, 6], [1, 5], [1, 6], [3, 4], [2, 5], [1, 6], [2, 7], [1, 8], [1, 7], [3, 7]],
    d: [[1, 8], [1, 7], [1, 6], [2, 7], [1, 6], [1, 5], [3, 4], [2, 3], [1, 4], [1, 5], [1, 4], [1, 3], [1, 2], [3, 3]],
    q: [[2, 4], [1, 3], [2, 2], [1, 3], [1, 2], [3, 1], [1, 2], [1, 1], [1, 0], [2, -1], [1, 1], [1, -1], [3, 0]],
    r: [[10, _], [10, _]],
  },
  darij: {                                                                  // four measures of six each
    a: [[2, 0], [1, 1], [2, 2], [1, 3], [3, 4], [3, 4], [1, 5], [1, 4], [1, 3], [2, 4], [1, 2], [6, 3]],
    b: [[2, 4], [1, 5], [2, 4], [1, 3], [2, 3], [1, 4], [2, 3], [1, 2], [1, 2], [1, 3], [1, 2], [2, 1], [1, -1], [6, 0]],
    c: [[3, 7], [2, 7], [1, 8], [2, 7], [1, 6], [3, 5], [1, 6], [1, 7], [1, 6], [2, 5], [1, 4], [6, 4]],
    d: [[2, 5], [1, 6], [2, 5], [1, 4], [2, 4], [1, 5], [2, 4], [1, 3], [1, 3], [1, 4], [1, 3], [1, 2], [1, 1], [1, 2], [6, 4]],
    q: [[2, 4], [1, 5], [2, 4], [1, 3], [2, 3], [1, 4], [2, 3], [1, 2], [1, 3], [1, 2], [1, 1], [2, -1], [1, 1], [6, 0]],
    r: [[24, _]],
  },
  taqsim: {                                                                 // free: a sentence, then silence to hear it in
    a: [[2, 0], [1, -1], [6, 0], [6, _]],
    b: [[1, 0], [1, 1], [1, 2], [3, 3], [1, 2], [1, 1], [5, 2], [5, _]],
    c: [[2, 4], [1, 5], [1, 4], [1, 3], [5, 4], [1, 3], [1, 2], [1, 1], [6, 0], [7, _]],
    d: [[1, 4], [1, 5], [1, 6], [5, 7], [1, 6], [1, 5], [6, 4], [5, _]],
    q: [[1, 3], [1, 2], [1, 1], [1, 2], [2, 1], [1, -1], [7, 0], [8, _]],
    r: [[8, _]],
  },
};
/* who plays what: o oud, k qanun, n ney; capitals lead, small letters shadow an octave away */
const FORM = {
  samai: [['a', 'O'], ['b', 'O'], ['a', 'OK'], ['b', 'NOk'], ['c', 'Ko'], ['d', 'N'], ['c', 'NKo'], ['q', 'OK'], ['r', '']],
  darij: [['a', 'K'], ['b', 'O'], ['a', 'OK'], ['b', 'NO'], ['c', 'N'], ['d', 'Ko'], ['q', 'OKN'], ['r', '']],
  taqsim: [['a', 'O'], ['b', 'O'], ['c', 'O'], ['d', 'N'], ['q', 'N'], ['r', ''], ['b', 'N'], ['d', 'O'], ['c', 'K'], ['q', 'O'], ['r', '']],
};
/* the drum: beat → [stroke, strength]. D the deep stroke in the middle of the skin, T the dry one at the rim, s the small cymbals */
const IQA = {
  samai: [10, { 0: ['D', 1], 3: ['T', 0.8], 5: ['D', 0.8], 6: ['D', 0.62], 7: ['T', 0.85], 2: ['s', 0.4], 4: ['s', 0.5], 8: ['s', 0.35], 9: ['s', 0.6] }],
  darij: [6, { 0: ['D', 1], 2: ['T', 0.62], 3: ['T', 0.8], 1: ['s', 0.35], 4: ['s', 0.5], 5: ['s', 0.35] }],
};
/* open fifths and fourths for the strings: a maqam is a line of melody, and full chords would hide its quarter tones */
const DRONE = [[0, 7, 12, 19], [0, 7, 12, 24], [-5, 0, 7, 12], [0, 7, 12, 19]], DRONE_SABA = [[0, 12, 15, 24], [0, 7, 12, 15]];

const SOLAR = { vortex: 1, side: 1, helio: 0.6, fabric: 0.9, free: 1, vortexmyth: 0.8, tonight: 0.5 };
/* a planet's note: its orbital frequency against the Earth's, folded into one octave and moved to the nearest steady note of the maqam */
const YEARS = [0.2408, 0.6152, 1, 1.881, 11.86, 29.46, 84, 164.8], OCT = [2, 1, 1, 1, 0, 0, 0, -1];
const planetNote = (i, maqam) => { const set = [0, 2, 3, 4, 6].map((d) => degree(maqam || 'nahawand', d)).concat(12); let s = 12 * Math.log2(1 / YEARS[i]); s = ((s % 12) + 12) % 12; return set.reduce((a, b) => (Math.abs(b - s) < Math.abs(a - s) ? b : a)) % 12 + 12 * OCT[i]; };
/* the inspiral: c runs from 0 to 1 at the merger */
const chirpHz = (c) => 34 * Math.pow(1 - 0.9994 * clamp(c, 0, 1), -3 / 8);

/* ── the strings and the drum, drawn once into memory ── */
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };
const RATE = 32000;
/* one course: several strings struck together. bright 0…1, ring in seconds, pick the point along the string, cents the tuning of each string */
function pluck(f, o) {
  const n = Math.round(RATE * o.len), out = new Float32Array(n);
  o.cents.forEach((ct, k) => {
    const T = RATE / (f * Math.pow(2, ct / 1200)), b = 0.5 + 0.5 * o.bright, lag = 1 - b, M = Math.floor(T - lag - 0.12), fr = T - lag - M, c = (1 - fr) / (1 + fr);
    const g = Math.pow(10, -3 * T / (RATE * o.ring)), y = new Float32Array(n), N = Math.round(T), burst = new Float32Array(N);
    let lp = 0; const a = 0.25 + 0.7 * o.bright; for (let i = 0; i < N; i++) { lp += a * (rnd() - lp); burst[i] = lp; }
    const at = Math.max(1, Math.round(N * o.pick)); let mean = 0; const ex = burst.map((v, i) => v - 0.85 * burst[(i + N - at) % N]); ex.forEach((v) => { mean += v / N; });
    const late = Math.round(k * 0.0035 * RATE); let pv = 0, pl = 0, pa = 0;
    for (let i = 0; i < n; i++) {
      const v = i >= M ? y[i - M] : 0, l = b * v + (1 - b) * pv, ap = c * l + pl - c * pa; pv = v; pl = l; pa = ap;
      y[i] = (i >= late && i - late < N ? ex[i - late] - mean : 0) + g * ap; out[i] += y[i];
    }
  });
  // the wooden body answers at a few notes of its own
  const res = o.body.map(([hz, r, amp]) => ({ a1: 2 * r * Math.cos(TAU * hz / RATE), a2: -r * r, amp: amp * (1 - r), y1: 0, y2: 0 })); let peak = 0;
  for (let i = 0; i < n; i++) { const x = out[i]; let s = x; for (const q of res) { const y = x + q.a1 * q.y1 + q.a2 * q.y2; q.y2 = q.y1; q.y1 = y; s += y * q.amp; } out[i] = s * Math.min(1, i / 40) * Math.min(1, (n - i) / (RATE * 0.12)); peak = Math.max(peak, Math.abs(out[i])); }
  for (let i = 0; i < n; i++) out[i] /= peak;
  return out;
}
const OUD = { len: 2.6, bright: 0.56, ring: 2.1, pick: 0.21, cents: [-2.5, 2.5], body: [[108, 0.985, 0.9], [205, 0.98, 0.8], [390, 0.965, 0.5]] };
const QANUN = { len: 2.8, bright: 0.86, ring: 2.6, pick: 0.09, cents: [-3, 0, 3.5], body: [[260, 0.97, 0.4], [620, 0.95, 0.35]] };
const OUD_AT = [69.3, 98, 138.6, 196, 277.2, 392], QANUN_AT = [246.9, 349.2, 493.9, 698.5, 987.8];
function drum(kind) {
  const n = Math.round(RATE * (kind === 'D' ? 0.62 : kind === 'T' ? 0.16 : 0.22)), d = new Float32Array(n); let ph = 0, lp = 0, hp = 0, peak = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, w = rnd(); let v;
    if (kind === 'D') { ph += TAU * (72 + 46 * Math.exp(-t * 30)) / RATE; lp += 0.05 * (w - lp); v = Math.sin(ph) * Math.exp(-t * 8.5) + 0.35 * Math.sin(ph * 1.59) * Math.exp(-t * 19) + lp * 1.6 * Math.exp(-t * 40); }
    else if (kind === 'T') { lp += 0.42 * (w - lp); hp += 0.12 * (lp - hp); v = (lp - hp) * Math.exp(-t * 62) + 0.4 * Math.sin(TAU * 365 * t) * Math.exp(-t * 46) + 0.2 * Math.sin(TAU * 612 * t) * Math.exp(-t * 60); }
    else { v = 0; [5230, 6170, 7340, 8110, 9470, 10900].forEach((f, k) => { v += Math.sin(TAU * f * t + k) * (0.6 + 0.4 * Math.sin(TAU * (23 + 7 * k) * t)); }); lp += 0.5 * (w - lp); v = (v * 0.12 + (w - lp) * 0.3) * Math.exp(-t * 26); }
    d[i] = v * Math.min(1, i / 24) * Math.min(1, (n - i) / 300); peak = Math.max(peak, Math.abs(d[i]));
  }
  for (let i = 0; i < n; i++) d[i] /= peak;
  return d;
}
const DRAWN = {}, PARTS = [...OUD_AT.map((f, i) => ['o' + i, () => pluck(f, OUD)]), ...['D', 'T', 's'].map((k) => [k, () => drum(k)]), ...QANUN_AT.map((f, i) => ['k' + i, () => pluck(f, QANUN)])];

function create(C, out) {
  const A = {}, gain = (v, to) => { const n = C.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
  const osc = (type, f, to) => { const o = C.createOscillator(); o.type = type; o.frequency.value = f; if (to) o.connect(to); o.start(); return o; };
  const filt = (type, f, q, to) => { const n = C.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (to) n.connect(to); return n; };
  const pan = (p, to) => { if (!C.createStereoPanner) return to; const n = C.createStereoPanner(); n.pan.value = p; n.connect(to); return n; };
  const set = (p, v, k) => p.setTargetAtTime(v, C.currentTime, k || 0.6);

  /* master: a gentle limiter, so no meeting of events can ever be loud */
  const lim = C.createDynamicsCompressor(); lim.threshold.value = -14; lim.knee.value = 10; lim.ratio.value = 10; lim.attack.value = 0.004; lim.release.value = 0.3;
  const hp = filt('highpass', 28, 0.7, lim); lim.connect(out); const dry = gain(0.9, hp);

  /* a courtyard made of noise that dies away, the high notes first */
  const IR = C.createBuffer(2, Math.round(C.sampleRate * 3.2), C.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = IR.getChannelData(ch); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / C.sampleRate, k = 0.55 * Math.exp(-t * 1.1) + 0.03; lp += k * (Math.random() * 2 - 1 - lp); d[i] = lp * Math.exp(-t * 1.9) * Math.min(t / 0.018, 1); } }
  const hall = C.createConvolver(); hall.buffer = IR; const wetOut = gain(0.85, hp); hall.connect(wetOut); const wet = gain(1, hall);
  const both = (send) => { const n = gain(1, dry), s = gain(send, wet); n.connect(s); return n; };

  /* noise, long enough not to be heard repeating */
  const noise = C.createBuffer(2, C.sampleRate * 7, C.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = noise.getChannelData(ch); let b = 0; for (let i = 0; i < d.length; i++) { b = 0.985 * b + 0.15 * (Math.random() * 2 - 1); d[i] = b; } const n = 4000; for (let i = 0; i < n; i++) { const k = i / n; d[i] = d[i] * k + d[d.length - n + i] * (1 - k); } }

  /* the drone: two sets of four strings that cross-fade when the harmony moves */
  const padBus = gain(0, both(0.7)), tone = filt('lowpass', 700, 0.5, padBus), breath = gain(140, tone.frequency); osc('sine', 0.047, breath);
  const layers = [0, 1].map(() => {
    const g = gain(0, tone), v = [-0.55, 0.35, -0.2, 0.6].map((p, i) => { const e = gain([0.42, 0.30, 0.22, 0.12][i], pan(p, g)), o1 = osc('triangle', 110, e), sw = gain(0.20, e), o2 = osc('sawtooth', 110, sw); o1.detune.value = -3 - i; o2.detune.value = 4 + i; const wob = gain(3.5, o1.detune); osc('sine', 0.07 + i * 0.023, wob); return [o1, o2]; });
    return { g, v };
  });
  const sub = gain(0, dry), subO = osc('sine', 55, sub);
  /* wind, rumble */
  const loopEnd = 7 - 4000 / C.sampleRate, hiss = (to, rate) => { const n = C.createBufferSource(); n.buffer = noise; n.loop = true; n.loopEnd = loopEnd; n.playbackRate.value = rate || 1; n.connect(to); n.start(); return n; };
  const windBus = gain(0, both(0.3)), bp = filt('bandpass', 420, 0.6, filt('lowpass', 1300, 0.5, windBus)); hiss(bp); osc('sine', 0.09, gain(260, bp.frequency));
  const rum = gain(0, dry); osc('sine', 36, gain(0.8, rum)); osc('sine', 49.7, gain(0.35, rum)); hiss(filt('lowpass', 95, 0.8, gain(2.2, rum)), 0.5);
  /* the inspiral and the fast pulsar */
  const chG = gain(0, both(0.35)), ch1 = osc('sine', 40, chG), ch2 = osc('triangle', 80, gain(0.22, chG));
  const toG = gain(0, both(0.2)), toF = filt('lowpass', 1500, 0.5, toG), toO = osc('triangle', 716, toF);

  /* ── the players ── */
  const band = gain(0, dry), bandWet = gain(0, wet), seat = (p, level, send) => { const n = gain(level), q = pan(p, n); n.connect(band); const s = gain(send, bandWet); n.connect(s); return q; };
  const oudSeat = filt('peaking', 950, 0.7, seat(-0.28, 0.74, 0.40)), qanunSeat = seat(0.36, 0.42, 0.55), drumSeat = seat(0.05, 0.27, 0.3), neySeat = seat(0.12, 0.20, 0.9);
  oudSeat.gain.value = 7;                                                // the wood and the plectrum, so it can be heard on a phone's small speaker
  const store = {}, sample = (k) => store[k] || (DRAWN[k] && (store[k] = (() => { const b = C.createBuffer(1, DRAWN[k].length, RATE); b.copyToChannel(DRAWN[k], 0); return b; })()));
  let made = 0; const ready = () => { if (made < PARTS.length) { const [k, f] = PARTS[made++]; if (!DRAWN[k]) DRAWN[k] = f(); return false; } return true; };   // one per call: never a pause in the picture
  let voices = [];
  function strike(k, rate, t, vol, to, hold) {
    const b = sample(k); if (!b) return; const s = C.createBufferSource(), e = gain(vol, to), end = t + (hold || b.duration / rate); s.buffer = b; s.playbackRate.value = rate; s.connect(e);
    if (hold) { e.gain.setValueAtTime(vol, end - 0.09); e.gain.linearRampToValueAtTime(0, end); }
    s.start(t); s.stop(end + 0.02); voices.push([s, end]); s.onended = () => e.disconnect();
  }
  const near = (list, f) => list.reduce((a, x, i) => (Math.abs(Math.log(f / x)) < Math.abs(Math.log(f / list[a])) ? i : a), 0);
  const string = (tag, list, seatOf) => (f, t, vol, hold) => { const i = near(list, f); strike(tag + i, f / list[i], t, vol, seatOf, hold); };
  const oud = string('o', OUD_AT, oudSeat), qanun = string('k', QANUN_AT, qanunSeat);
  /* the ney: one breath, one line. A little air, a slow vibrato that comes in late, and each note reached from the one before */
  const nTone = filt('lowpass', 3000, 0.4, neySeat), nG = gain(0, nTone), nOsc = [[1, 1], [2, 0.26], [3, 0.10], [4, 0.03]].map(([m, a]) => [osc('sine', 300 * m, gain(a, nG)), m]);
  const nAir = gain(0, neySeat), nBand = filt('bandpass', 300, 5, nAir), nHigh = filt('bandpass', 2600, 0.8, gain(0.35, nAir)); hiss(nBand); hiss(nHigh, 1.3);
  const vib = gain(0); osc('sine', 5.1, vib); nOsc.forEach(([o]) => vib.connect(o.detune));
  let neyF = 0, neyEnd = 0;
  function ney(f, t, vol, d) {
    const joined = t - neyEnd < 0.06 && neyF, from = joined ? neyF : f * 0.965, glide = joined ? 0.055 : 0.10;
    nOsc.forEach(([o, m]) => { o.frequency.setValueAtTime(from * m, t); o.frequency.exponentialRampToValueAtTime(f * m, t + glide); }); nBand.frequency.setValueAtTime(f, t);
    nG.gain.setTargetAtTime(vol, t, joined ? 0.05 : 0.09); nAir.gain.setTargetAtTime(vol * 1.7, t, 0.03); nAir.gain.setTargetAtTime(vol * 0.8, t + 0.12, 0.12);
    vib.gain.setTargetAtTime(0, t, 0.04); if (d > 0.7) vib.gain.setTargetAtTime(13, t + 0.38, 0.35);
    nG.gain.setTargetAtTime(d > 0.9 ? 0 : vol * 0.45, t + d - (d > 0.9 ? 0.22 : 0.05), d > 0.9 ? 0.11 : 0.04); nAir.gain.setTargetAtTime(0, t + d - 0.1, 0.08);
    neyF = f; neyEnd = t + d;
  }
  function hush(t) { [nG, nAir, vib].forEach((g) => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.06); }); nOsc.forEach(([o]) => o.frequency.cancelScheduledValues(t)); nBand.frequency.cancelScheduledValues(t); neyF = 0; neyEnd = 0; }

  /* one sentence of the tune becomes a list of strokes in time; they are handed to the players just before they are due */
  let book = [], place = 0, nextT = 0;
  function sentence(t0, p, id) {
    const [, , , root, mq, , iqa, beat] = p, form = FORM[iqa], [part, who] = form[place % form.length], tune = TUNE[iqa][part], free = iqa === 'taqsim'; place++;
    const hz = (d, oct) => root * oct * st(degree(mq, d)), has = (c) => who.includes(c); let b = 0;
    tune.forEach(([n, d], i) => {
      const t = t0 + b * beat, len = n * beat, wob = free ? rnd() * 0.035 : rnd() * 0.008, v = (n >= 3 ? 1 : n === 2 ? 0.88 : 0.72) * (0.94 + 0.06 * rnd()); b += n; if (d === _) return;
      const add = (at, fn) => book.push([at, fn]);
      if (has('O') || has('o')) {
        const k = has('O') ? (free && part !== 'a' ? 4 : 2) : 1, vv = v * (has('O') ? 0.85 : 0.5);
        if (n >= 3 && i && has('O')) add(t + wob - 0.075, (q) => oud(hz(d + 1, k), q, vv * 0.35, 0.09));                                  // leaned on from the note above
        add(t + wob, (q) => oud(hz(d, k), q, vv, 0));
        if (n >= 3 && has('O')) { const m = free ? Math.min(Math.floor(len / 0.13) - 2, 9) : n >= 5 ? 6 : 2, gap = free ? 0.115 : beat / 2; for (let j = 1; j <= m; j++) add(t + len * (free ? 0.30 : 0.34) + j * gap, (q) => oud(hz(d, k), q, vv * (free ? 0.30 : 0.36) * (1 - j / (m + 3)), 0)); }
        if ((free ? i === 0 || n >= 5 : b - n === 0 || (b - n) % (iqa === 'samai' ? 10 : 12) === 0) && has('O')) add(t + 0.012, (q) => oud(hz(0, 1), q, 0.42, 0));   // the open bass string
      }
      if (has('K') || has('k')) {
        const k = has('K') ? 4 : 8, vv = v * (has('K') ? 0.9 : 0.4); add(t - wob, (q) => qanun(hz(d, k), q, vv, 0));
        if (n >= 3) { const m = Math.min(Math.floor(len / 0.105) - 1, 12); for (let j = 1; j <= m; j++) add(t + j * 0.105, (q) => qanun(hz(d, k), q, vv * 0.34 * (0.7 + 0.3 * Math.cos(j)) * (1 - j / (m + 2)), 0)); }
        else if (n === 2 && i % 3 === 1) { add(t + beat * 0.5, (q) => qanun(hz(d + 1, k), q, vv * 0.4, 0)); add(t + beat, (q) => qanun(hz(d, k), q, vv * 0.45, 0)); }
      }
      if (has('N')) add(t + (free ? wob : 0), (q) => ney(hz(d, 4), q, (0.62 + 0.2 * v), len));
    });
    if (IQA[iqa]) { const [m, hits] = IQA[iqa], lift = part === 'r' ? 1.12 : place % form.length < 3 ? 0.72 : 0.95; for (let i = 0; i < b; i++) { const h = hits[i % m]; if (h) book.push([t0 + i * beat + rnd() * 0.004, (q) => strike(h[0], 1 + rnd() * 0.012, q, h[1] * lift * (h[0] === 's' ? 0.17 : h[0] === 'T' ? 0.42 : 0.80), drumSeat)]); } }
    book.sort((x, y) => x[0] - y[0]); nextT = t0 + b * beat;
    const line = mq === 'saba' ? DRONE_SABA : DRONE; if (place > 1) play(line[(part === 'c' || part === 'd' ? 2 : place) % line.length], root, false);
  }

  /* ── single events ── */
  const end = (nodes, t) => nodes.forEach((n) => n.stop(t));
  function bell(f, vol, p, len, t) {
    t = t || C.currentTime + 0.01; len = len || 3.6; const g = gain(0, pan(p || 0, bells)), os = [];
    [[1, 1, 1], [2.001, 0.34, 0.62], [3.01, 0.13, 0.4], [4.17, 0.06, 0.22]].forEach(([m, a, d]) => { if (f * m > 9000) return; const e = gain(0, g), o = C.createOscillator(); o.frequency.value = f * m; o.connect(e); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a, t + 0.006); e.gain.exponentialRampToValueAtTime(0.0004, t + len * d); o.start(t); os.push(o); });
    g.gain.value = vol; end(os, t + len + 0.05); if (os[0]) os[0].onended = () => g.disconnect();
  }
  const bells = both(0.9);
  function tick(t, p) {                                                  // one turn of a pulsar: a short knock with a little body
    const o = C.createOscillator(), e = gain(0, pan(p, ticks)); o.type = 'triangle'; o.frequency.setValueAtTime(1150, t); o.frequency.exponentialRampToValueAtTime(210, t + 0.022);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(0.34, t + 0.002); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.045); o.connect(e); o.start(t); o.stop(t + 0.06);
  }
  const ticks = both(0.35);
  function boom() {
    const t = C.currentTime + 0.01, o = C.createOscillator(), e = gain(0, booms); o.frequency.setValueAtTime(82, t); o.frequency.exponentialRampToValueAtTime(30, t + 2.4);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(0.62, t + 0.05); e.gain.exponentialRampToValueAtTime(0.0001, t + 4); o.connect(e); o.start(t); o.stop(t + 4.1);
    const s = C.createBufferSource(), m = gain(0, booms), f = filt('lowpass', 1800, 0.4, m); s.buffer = noise; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(110, t + 2.8);
    m.gain.setValueAtTime(0.0001, t); m.gain.exponentialRampToValueAtTime(0.75, t + 0.07); m.gain.exponentialRampToValueAtTime(0.0001, t + 3.4); s.connect(f); s.start(t); s.stop(t + 3.5);
  }
  const booms = both(0.6);
  /* a story opens: the qanun runs up the maqam and rests on the octave; a new chapter: three notes down to the fifth */
  function flourish(p, open) {
    const [, , , root, mq] = p, t = C.currentTime + 0.03, run = open ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4], gap = open ? 0.085 : 0.11;
    run.forEach((d, i) => qanun(root * 4 * st(degree(mq, d)), t + i * gap, (open ? 0.42 + 0.05 * i : 0.62 - 0.06 * i), 0)); if (open) oud(root, t + run.length * gap, 0.6, 0);
  }

  /* ── what is playing now ── */
  let cur = null, layer = 0, nextTick = 0, side = 1, lastCue = 0, lastBoom = 0, turns = null, count = new Array(8).fill(0), lastBell = 0, was = 0, turn = 0, nextTurn = 0;
  function play(ch, root, quick) {
    layer ^= 1; const L = layers[layer], t = C.currentTime, k = quick ? 0.9 : 1.8;
    L.v.forEach((v, i) => v.forEach((o) => { o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(root * 2 * st(ch[i]), t); })); set(L.g.gain, 1, k); set(layers[layer ^ 1].g.gain, 0, k); set(subO.frequency, root * st(ch[0]), 1.2);
  }
  function restart(t) { book = []; place = 0; nextT = t + 1.5; voices.forEach(([s, e]) => { if (e > t) try { s.stop(t + 0.5); } catch (x) { /* over */ } }); voices = []; hush(t); }
  /* w: { shot, fade 0…1, live, tick, chirp, boom, cueN, cue, notes, phases } */
  A.step = (w) => {
    const t = C.currentTime, id = SCN[w.shot] ? w.shot : 'vortex', p = SCN[id], f = w.fade, root = p[3], live = w.live ? 1 : 0, set0 = p[4] === 'saba' ? DRONE_SABA : DRONE;
    if (id !== cur) { cur = id; turn = 0; play(set0[0], root, true); nextTurn = t + 13; turns = null; restart(t); }
    set(padBus.gain, p[0] * (0.25 + 0.75 * f) * 0.40, 0.9); set(tone.frequency, p[5], 1.5); set(sub.gain, p[0] * f * 0.11, 0.9); set(windBus.gain, p[1] * f * 0.36); set(rum.gain, p[2] * f * 0.10);
    // the music. It waits while the visitor has paused, and takes the sentence up again from its beginning
    const on = ready() && live && p[6]; set(band.gain, on ? p[8] * f : 0, 0.22); set(bandWet.gain, on ? p[8] * f : 0, 0.22);
    if (on) {
      if (!was || nextT < t - 1) { restart(t); nextT = t + (was ? 0.3 : 0.9); }
      if (t > nextT - 0.4) sentence(Math.max(nextT, t + 0.05), p, id);
      while (book.length && book[0][0] < t + 0.32) { const [at, fn] = book.shift(); fn(Math.max(at, t + 0.004)); }
      if (voices.length > 60) voices = voices.filter((v) => v[1] > t);
    } else {
      if (was) restart(t);
      if (!p[6] && t >= nextTurn) { turn = (turn + 1) % set0.length; play(set0[turn], root, false); nextTurn = t + 13; }
    }
    was = on ? 1 : 0;
    // chapters
    if (w.cueN !== undefined && w.cueN !== lastCue) { const first = lastCue === 0 && w.cueN > 1; lastCue = w.cueN; if (live && !first && p[6]) flourish(p, w.cue === 'open'); }
    // planets
    if (w.phases && SOLAR[id]) {
      const now = w.phases.slice();
      if (turns) now.forEach((a, i) => { if (a < turns[i] - 3 && live && f > 0.5) { count[i]++; const skip = [6, 3, 2, 1, 1, 1, 1, 1][i]; if (count[i] % skip === 0 && t - lastBell > 0.55) { lastBell = t; bell(root * 8 * st(planetNote(i, p[4])), 0.062 * SOLAR[id], (i - 3.5) / 5, i > 3 ? 6 : 4); } } });
      turns = now;
    } else turns = null;
    // notes a scene asks for: [hertz, pan, level]
    if (w.notes && w.notes.length) { if (live && f > 0.4) w.notes.slice(0, 4).forEach((n) => bell(n[0], 0.15 * n[2], n[1], 4.5)); w.notes.length = 0; }
    // pulsar
    const hz = w.tick || 0; set(toG.gain, hz > 60 ? 0.045 * live * f : 0, 0.1); if (hz > 60) set(toO.frequency, hz, 0.05);
    if (hz > 0 && hz <= 60 && live && f > 0.5) { if (nextTick < t) nextTick = t + 0.02; while (nextTick < t + 0.15) { tick(nextTick, 0.35 * side); side = -side; nextTick += 1 / hz; } }
    // inspiral: louder as it climbs, as the waves are
    const c = w.chirp || 0, F = chirpHz(c), fall = F > 300 ? Math.pow(300 / F, 0.7) : 1; set(chG.gain, c > 0 ? Math.min(0.04 + 0.22 * Math.pow(F / 300, 2 / 3), 0.24) * fall * live * f : 0, 0.07); if (c > 0) { set(ch1.frequency, F, 0.03); set(ch2.frequency, F * 2, 0.03); }
    if (w.boom > lastBoom) { lastBoom = w.boom; if (live) boom(); }
  };
  A.tap = (to) => { band.gain.value = 1; band.connect(to); };                 // the players alone, for measuring
  A.bell = bell; A.boom = boom; A.oud = oud; A.qanun = qanun; A.ney = ney; A.prepare = () => { while (!ready()); };
  return A;
}
window.OLX_SOUND = { create, SCN, MAQAM, TUNE, FORM, IQA, degree, planetNote, chirpHz };
})();
