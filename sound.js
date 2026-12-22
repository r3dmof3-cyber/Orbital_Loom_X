/* Orbital Loom X — the sound of the voyage, synthesised as it plays: there are no audio files
 * © 2026 Yousif Anwar Alkmali (يوسف أنور الكمالي) — MIT License
 *
 * Space is silent; this is a score, but its events are real ones:
 *   planets      a bell each time one completes an orbit; its pitch is 1/period, folded into the audible octaves and moved to the nearest note
 *   TRAPPIST-1   the same bells with nothing moved: the periods of the seven planets are in near-simple ratios, so they are in tune by themselves
 *   inspirals    a tone that climbs as f ∝ (time left)^(-3/8), the law two merging stars follow in general relativity
 *   pulsars      one click per turn; above 60 turns a second the clicks become a note of that frequency
 *
 * create(C, out) builds everything on any audio context, so the same code can be rendered offline and measured (tools/test_sound.html).
 */
(() => {
'use strict';
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(Math.max(x, a), b), st = (n) => Math.pow(2, n / 12);

/* chords as semitones above the scene's root, played in turn by four voices */
const MOOD = {
  voyage: [[0, 7, 14, 16], [-3, 4, 12, 19], [-7, 0, 9, 16], [-5, 2, 9, 14]],
  wonder: [[0, 7, 11, 16], [2, 9, 14, 18], [-3, 7, 12, 16], [-5, 2, 11, 14]],
  night:  [[0, 7, 14, 15], [-4, 3, 10, 15], [-2, 5, 10, 17], [-5, 2, 10, 14]],
  abyss:  [[0, 7, 12, 15], [-4, 3, 12, 14], [0, 5, 12, 15], [-1, 6, 11, 14]],
  open:   [[0, 7, 12, 19], [5, 12, 14, 19], [-5, 2, 7, 14], [0, 7, 14, 21]],
};
/* scene: pad level, wind, rumble, root in hertz, mood, brightness (upper limit of the pad's filter) */
const SCN = {
  vortex: [0.50, 0.10, 0.00, 55.0, 'voyage', 1000], side: [0.46, 0.14, 0.00, 61.7, 'voyage', 900], galaxy: [0.46, 0.26, 0.05, 49.0, 'open', 1200], bh: [0.26, 0.10, 0.60, 41.2, 'abyss', 480],
  helio: [0.34, 0.50, 0.00, 55.0, 'open', 900], fabric: [0.50, 0.05, 0.22, 65.4, 'wonder', 900], free: [0.50, 0.10, 0.00, 55.0, 'voyage', 1000],
  pulsar: [0.26, 0.14, 0.05, 61.7, 'night', 700], trappist: [0.30, 0.08, 0.00, 73.4, 'open', 700], kilonova: [0.30, 0.10, 0.26, 55.0, 'night', 700], threebody: [0.24, 0.06, 0.66, 43.6, 'abyss', 520],
  ton618: [0.20, 0.05, 0.85, 32.7, 'abyss', 420], sizes: [0.52, 0.05, 0.00, 65.4, 'wonder', 1100], symphony: [0.42, 0.12, 0.45, 49.0, 'night', 900], skies: [0.42, 0.34, 0.00, 58.3, 'wonder', 900], odyssey: [0.46, 0.22, 0.04, 51.9, 'wonder', 1000],
  polestar: [0.44, 0.12, 0.00, 58.3, 'night', 800], vortexmyth: [0.50, 0.10, 0.00, 55.0, 'voyage', 1000], nosun: [0.32, 0.12, 0.34, 46.2, 'abyss', 600], comet: [0.42, 0.24, 0.00, 65.4, 'open', 1200], samestars: [0.44, 0.10, 0.00, 61.7, 'wonder', 900],
  s2: [0.28, 0.08, 0.50, 43.6, 'abyss', 560], sundeath: [0.40, 0.10, 0.30, 49.0, 'night', 760], timemachine: [0.46, 0.14, 0.00, 51.9, 'open', 1100], andromeda: [0.44, 0.18, 0.12, 46.2, 'night', 900], tonight: [0.42, 0.10, 0.00, 58.3, 'voyage', 900],
};
const SOLAR = { vortex: 1, side: 1, helio: 0.6, fabric: 0.9, free: 1, vortexmyth: 0.8, tonight: 0.5 };
const CHORD_S = 13, PENTA = [0, 2, 4, 7, 9, 12];
/* a planet's note: its orbital frequency against the Earth's, folded into one octave and moved to the nearest note of the scale */
const YEARS = [0.2408, 0.6152, 1, 1.881, 11.86, 29.46, 84, 164.8], OCT = [2, 1, 1, 1, 0, 0, 0, -1];
const planetNote = (i) => { let s = 12 * Math.log2(1 / YEARS[i]); s = ((s % 12) + 12) % 12; return PENTA.reduce((a, b) => (Math.abs(b - s) < Math.abs(a - s) ? b : a)) % 12 + 12 * OCT[i]; };
/* the inspiral: c runs from 0 to 1 at the merger */
const chirpHz = (c) => 34 * Math.pow(1 - 0.9994 * clamp(c, 0, 1), -3 / 8);

function create(C, out) {
  const A = {}, gain = (v, to) => { const n = C.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
  const osc = (type, f, to) => { const o = C.createOscillator(); o.type = type; o.frequency.value = f; if (to) o.connect(to); o.start(); return o; };
  const filt = (type, f, q, to) => { const n = C.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (to) n.connect(to); return n; };
  const pan = (p, to) => { if (!C.createStereoPanner) return to; const n = C.createStereoPanner(); n.pan.value = p; n.connect(to); return n; };
  const set = (p, v, k) => p.setTargetAtTime(v, C.currentTime, k || 0.6);

  /* master: a gentle limiter, so no meeting of events can ever be loud */
  const lim = C.createDynamicsCompressor(); lim.threshold.value = -14; lim.knee.value = 10; lim.ratio.value = 10; lim.attack.value = 0.004; lim.release.value = 0.3;
  const hp = filt('highpass', 28, 0.7, lim); lim.connect(out); const dry = gain(0.9, hp);

  /* a hall made of noise that dies away, the high notes first */
  const IR = C.createBuffer(2, Math.round(C.sampleRate * 4.2), C.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = IR.getChannelData(ch); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / C.sampleRate, k = 0.55 * Math.exp(-t * 0.9) + 0.03; lp += k * (Math.random() * 2 - 1 - lp); d[i] = lp * Math.exp(-t * 1.55) * Math.min(t / 0.018, 1); } }
  const hall = C.createConvolver(); hall.buffer = IR; const wetOut = gain(0.85, hp); hall.connect(wetOut); const wet = gain(1, hall);
  const both = (send) => { const n = gain(1, dry), s = gain(send, wet); n.connect(s); return n; };

  /* noise, long enough not to be heard repeating */
  const noise = C.createBuffer(2, C.sampleRate * 7, C.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = noise.getChannelData(ch); let b = 0; for (let i = 0; i < d.length; i++) { b = 0.985 * b + 0.15 * (Math.random() * 2 - 1); d[i] = b; } const n = 4000; for (let i = 0; i < n; i++) { const k = i / n; d[i] = d[i] * k + d[d.length - n + i] * (1 - k); } }

  /* the pad: two sets of four voices that cross-fade from chord to chord */
  const padBus = gain(0, both(0.75)), tone = filt('lowpass', 700, 0.5, padBus), breath = gain(150, tone.frequency); osc('sine', 0.047, breath);
  const layers = [0, 1].map(() => {
    const g = gain(0, tone), v = [-0.55, 0.35, -0.2, 0.6].map((p, i) => { const e = gain([0.42, 0.30, 0.26, 0.20][i], pan(p, g)), o1 = osc('triangle', 110, e), sw = gain(0.16, e), o2 = osc('sawtooth', 110, sw); o1.detune.value = -4 - i; o2.detune.value = 5 + i; const wob = gain(3.5, o1.detune); osc('sine', 0.07 + i * 0.023, wob); return [o1, o2]; });
    return { g, v };
  });
  const sub = gain(0, dry), subO = osc('sine', 55, sub);
  /* wind, rumble */
  const windBus = gain(0, both(0.3)), bp = filt('bandpass', 420, 0.6, filt('lowpass', 1300, 0.5, windBus)), ns = C.createBufferSource(); ns.buffer = noise; ns.loop = true; ns.loopEnd = 7 - 4000 / C.sampleRate; ns.connect(bp); ns.start(); osc('sine', 0.09, gain(260, bp.frequency));
  const rum = gain(0, dry); osc('sine', 36, gain(0.8, rum)); osc('sine', 49.7, gain(0.35, rum)); { const b = filt('lowpass', 95, 0.8, gain(2.2, rum)), n2 = C.createBufferSource(); n2.buffer = noise; n2.loop = true; n2.playbackRate.value = 0.5; n2.connect(b); n2.start(); }
  /* the inspiral and the fast pulsar */
  const chG = gain(0, both(0.35)), ch1 = osc('sine', 40, chG), ch2 = osc('triangle', 80, gain(0.22, chG));
  const toG = gain(0, both(0.2)), toF = filt('lowpass', 1500, 0.5, toG), toO = osc('triangle', 716, toF);

  /* ── single events ── */
  const end = (nodes, t) => nodes.forEach((n) => n.stop(t));
  function bell(f, vol, p, len, t) {
    t = t || C.currentTime + 0.01; len = len || 3.6; const g = gain(0, pan(p || 0, bells)), os = [];
    [[1, 1, 1], [2.001, 0.34, 0.62], [3.01, 0.13, 0.4], [4.17, 0.06, 0.22]].forEach(([m, a, d]) => { if (f * m > 9000) return; const e = gain(0, g), o = C.createOscillator(); o.frequency.value = f * m; o.connect(e); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a, t + 0.006); e.gain.exponentialRampToValueAtTime(0.0004, t + len * d); o.start(t); os.push(o); });
    g.gain.value = vol; end(os, t + len + 0.05);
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
  function swell(root) {                                                 // a story opens: air rising into a low note
    const t = C.currentTime + 0.01, s = C.createBufferSource(), m = gain(0, booms), f = filt('bandpass', 300, 0.9, m); s.buffer = noise; f.frequency.setValueAtTime(240, t); f.frequency.exponentialRampToValueAtTime(2400, t + 1.15);
    m.gain.setValueAtTime(0.0001, t); m.gain.exponentialRampToValueAtTime(0.34, t + 1.05); m.gain.exponentialRampToValueAtTime(0.0001, t + 1.9); s.connect(f); s.start(t); s.stop(t + 2);
    const o = C.createOscillator(), e = gain(0, booms); o.frequency.setValueAtTime(root * 1.06, t + 1); o.frequency.exponentialRampToValueAtTime(root, t + 1.4);
    e.gain.setValueAtTime(0.0001, t + 1); e.gain.exponentialRampToValueAtTime(0.42, t + 1.08); e.gain.exponentialRampToValueAtTime(0.0001, t + 3.6); o.connect(e); o.start(t + 1); o.stop(t + 3.7);
  }

  /* ── what is playing now ── */
  let cur = null, chord = -1, layer = 0, nextChord = 0, nextTick = 0, side = 1, lastCue = 0, lastBoom = 0, turns = null, count = new Array(8).fill(0), lastBell = 0;
  function play(ch, root, quick) {
    layer ^= 1; const L = layers[layer], t = C.currentTime, k = quick ? 0.9 : 2.2;
    L.v.forEach((v, i) => v.forEach((o) => { o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(root * 2 * st(ch[i]), t); })); set(L.g.gain, 1, k); set(layers[layer ^ 1].g.gain, 0, k); set(subO.frequency, root * st(ch[0]) * (root * st(ch[0]) < 38 ? 2 : 1), 1.2);
  }
  /* w: { shot, fade 0…1, live, tick, chirp, boom, cueN, cue, notes, phases } */
  A.step = (w) => {
    const t = C.currentTime, id = SCN[w.shot] ? w.shot : 'vortex', p = SCN[id], prog = MOOD[p[4]], f = w.fade, root = p[3], live = w.live ? 1 : 0;
    if (id !== cur) { cur = id; chord = 0; play(prog[0], root, true); nextChord = t + CHORD_S; turns = null; }
    else if (t >= nextChord) { chord = (chord + 1) % prog.length; play(prog[chord], root, false); nextChord = t + CHORD_S; }
    set(padBus.gain, p[0] * (0.25 + 0.75 * f) * 0.62, 0.9); set(tone.frequency, p[5], 1.5); set(sub.gain, p[0] * f * 0.16, 0.9); set(windBus.gain, p[1] * f * 0.42); set(rum.gain, p[2] * f * 0.17);
    // chapters
    if (w.cueN !== undefined && w.cueN !== lastCue) {
      const first = lastCue === 0 && w.cueN > 1; lastCue = w.cueN;
      if (live && !first) { if (w.cue === 'open') swell(root); const c = prog[Math.max(chord, 0)]; [0, 1, 2, 3].forEach((i) => bell(root * 4 * st(c[i]), 0.10, [-0.4, 0.3, -0.15, 0.45][i], 3.2, t + 0.02 + i * 0.075 + (w.cue === 'open' ? 1.0 : 0))); }
    }
    // planets
    if (w.phases && SOLAR[id]) {
      const now = w.phases.slice();
      if (turns) now.forEach((a, i) => { if (a < turns[i] - 3 && live && f > 0.5) { count[i]++; const skip = [6, 3, 2, 1, 1, 1, 1, 1][i]; if (count[i] % skip === 0 && t - lastBell > 0.55) { lastBell = t; bell(root * 8 * st(planetNote(i)), 0.105 * SOLAR[id], (i - 3.5) / 5, i > 3 ? 6 : 4); } } });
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
  A.bell = bell; A.swell = swell; A.boom = boom;
  return A;
}
window.OLX_SOUND = { create, SCN, MOOD, planetNote, chirpHz };
})();
