/* Orbital Loom X — the sound of the voyage, played as it goes: there are no audio files
 * © 2026 Yousif Anwar Alkmali (يوسف أنور الكمالي) — MIT License
 *
 * Two orchestras that can be heard together or apart (A.step is told which: w.music, w.space).
 *
 * THE MUSIC is in the manner of the Andalusian muwashshah. The melodies are written for this project; what they borrow is the craft:
 *   maqam        each scene has its own, with the quarter tones where they belong, and the khana modulates to a neighbour, as singers do
 *   iqa          samai thaqil 10/8, samai darij 6/8, dawr hindi 7/8, aqsaq 9/8, nawakht 7/4, masmudi 8/4, or no beat at all: a taqsim
 *   wasla        a scene has a suite of pieces, not one: a piece, a short taqsim by one player, then the next piece, scored differently each time
 *   players      oud, qanun, ney, bowed strings, a wordless choir, plucked bass, darbuka and riqq. Plucked strings are strings in the literal
 *                sense: a burst of noise runs round a delay as long as one vibration and loses its high notes on the way (Karplus and Strong, 1983)
 *
 * THE SOUNDS OF SPACE. Space is silent, so these are translations: the pattern comes from a measurement or a law, the loudness from us.
 *   Sun          its real oscillation modes, near 3 millihertz and 135 microhertz apart, played 42,000 times faster
 *   Earth        whistlers and dawn chorus, radio waves that already lie at audible frequencies. A whistler obeys t = D / √f (Eckersley)
 *   Jupiter      radio storms: long bursts like surf, short ones like popping corn, and the whistlers of its lightning
 *   Saturn       gliding tones after its kilometric radiation, as Cassini heard it
 *   Neptune      supersonic wind, and whistlers with the long dispersion measured by Voyager 2, 26,000 s·√Hz, played faster
 *   Mars, Venus  wind: thin and dull under carbon dioxide on one, heavy and slow under 92 bar on the other
 *   Halley       after comet 67P, whose magnetic field hummed at 40 to 50 millihertz: 10,000 times faster, as ESA played it
 *   heliosphere  the plasma beyond it rings at 8980 √n hertz (n electrons per cm³): two to three kilohertz, heard as it is
 *   black holes  hot gas going round: brighter and higher when it comes toward us, D = 1 / γ(1 − β cos φ)
 *   inspirals    f ∝ (time left)^(-3/8); after the merger, the clicks of new heavy atoms decaying as t^(-1.3)
 *   planets      a bell each time one completes an orbit; TRAPPIST-1's seven bells are not tuned: their periods are in tune by themselves
 *   pulsars      one knock per turn; above 60 turns a second the knocks become a note of that frequency
 *
 * create(C, out) builds everything on any audio context, so the same code can be rendered offline and measured (tools/test_sound.html).
 */
(() => {
'use strict';
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(Math.max(x, a), b), lerp = (a, b, k) => a + (b - a) * k, st = (n) => Math.pow(2, n / 12);

/* ═════════ the maqamat: seven steps in semitones above the tonic (0.5 is a quarter tone), then the step just below it ═════════ */
const MAQAM = {
  nahawand: [[0, 2, 3, 5, 7, 8, 10], -1], rast: [[0, 2, 3.5, 5, 7, 9, 10.5], -1.5], bayati: [[0, 1.5, 3, 5, 7, 8, 10], -2], hijaz: [[0, 1.1, 3.9, 5, 7, 8, 10], -2],
  kurd: [[0, 1, 3, 5, 7, 8, 10], -2], saba: [[0, 1.5, 3, 4, 7, 8, 10], -2], ajam: [[0, 2, 4, 5, 7, 9, 11], -1],
  // where the khana goes: the lower half stays, the upper half changes colour
  nahawandHijaz: [[0, 2, 3, 5, 7, 8.1, 10.9], -1.1], nawaathar: [[0, 2, 3.1, 5.9, 7, 8.1, 10.9], -1.1], suznak: [[0, 2, 3.5, 5, 7, 8.1, 10.9], -1.1], nayruz: [[0, 2, 3.5, 5, 7, 8.5, 10], -2],
  shuri: [[0, 1.5, 3, 5, 6.1, 8.9, 10], -2], hijazRast: [[0, 1.1, 3.9, 5, 7, 8.5, 10], -2], hijazkar: [[0, 1.1, 3.9, 5, 7, 8.1, 10.9], -1.1], shawq: [[0, 2, 4, 5, 7, 8.1, 10.9], -1.1],
};
const NAME = {
  nahawand: ['نهاوند', 'Nahawand'], rast: ['راست', 'Rast'], bayati: ['بياتي', 'Bayati'], hijaz: ['حجاز', 'Hijaz'], kurd: ['كرد', 'Kurd'], saba: ['صبا', 'Saba'], ajam: ['عجم', 'Ajam'],
  samai: ['سماعي ثقيل', 'samai thaqil'], darij: ['سماعي دارج', 'samai darij'], hindi: ['دور هندي', 'dawr hindi'], aqsaq: ['أقصاق', 'aqsaq'], nawakht: ['نواخت', 'nawakht'], masmudi: ['مصمودي كبير', 'masmudi kabir'], taqsim: ['تقاسيم حرة', 'free taqsim'],
};
const degree = (m, d) => { const [s, lead] = MAQAM[m]; return d === -1 ? lead : s[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7); };

/* the drums, one letter per beat: D the deep stroke, T the dry one, k a light one between, s the small cymbals of the riqq */
const IQA = { samai: 'DskTsDDTsk', darij: 'DkTsTk', hindi: 'DTTDsTs', aqsaq: 'DsTkDsTsT', nawakht: 'Dks.TsDk.sTsTk', masmudi: 'D.Ds.kT.D.s.TsTk' };

/* ═════════ the tunes: step.beats, steps counted from the tonic (0); 7 is the octave, -1 the note under the tonic, _ a rest.
   a and b are the verse, c and d the khana that climbs, q the qafla that brings it home ═════════ */
const line = (s) => s.split(' ').filter((x) => x !== '|').map((x) => { const [d, n] = x.split('.'); return [+n, d === '_' ? null : +d]; });
const PIECE = (iqa, beat, parts) => ({ iqa, beat, parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, line(v)])) });
const TUNE = {
  sama: PIECE('samai', 0.34, {
    a: '4.3 5.2 4.1 3.1 4.3 | 3.2 2.1 3.2 2.1 1.1 2.3', b: '0.2 1.1 2.2 3.1 2.1 4.3 | 5.1 4.1 3.1 2.2 1.1 -1.1 0.3',
    c: '7.3 6.2 5.1 6.1 4.3 | 5.2 6.1 7.2 8.1 7.1 7.3', d: '8.1 7.1 6.1 7.2 6.1 5.1 4.3 | 3.2 4.1 5.1 4.1 3.1 2.1 3.3', q: '4.2 3.1 2.2 3.1 2.1 1.3 | 2.1 1.1 0.1 -1.2 1.1 -1.1 0.3' }),
  hilal: PIECE('samai', 0.33, {
    a: '0.2 1.1 2.2 3.1 4.1 3.3 | 3.1 2.1 4.1 5.2 4.1 3.1 2.3', b: '4.3 3.1 4.1 5.1 4.1 3.3 | 3.2 2.1 1.1 2.1 1.1 -1.1 0.3',
    c: '7.1 8.1 9.1 8.2 7.1 6.1 7.3 | 6.2 5.1 6.1 7.1 6.1 5.1 4.3', d: '4.1 5.1 6.1 7.2 6.1 5.1 6.3 | 5.2 4.1 5.1 4.1 3.1 2.1 3.3', q: '4.2 5.1 4.1 3.1 2.1 3.1 2.3 | 1.2 2.1 1.1 0.1 -1.1 1.1 0.3' }),
  wadaa: PIECE('samai', 0.41, {
    a: '7.3 6.1 5.1 4.2 5.3 | 4.2 3.1 4.2 3.1 2.1 2.3', b: '3.3 2.1 1.1 2.2 3.3 | 3.1 2.1 1.1 2.2 1.2 0.3',
    c: '8.3 7.1 8.1 9.2 8.3 | 7.2 6.1 5.1 6.1 7.2 7.3', d: '7.2 6.1 5.2 6.1 5.1 4.3 | 5.2 4.1 3.2 4.1 3.1 4.3', q: '5.1 4.1 3.1 4.2 3.1 2.1 1.3 | 2.1 1.1 0.1 -1.2 0.1 1.1 0.3' }),
  nasim: PIECE('darij', 0.30, {
    a: '0.2 1.1 2.2 3.1 | 4.3 4.3 | 5.1 4.1 3.1 4.2 2.1 | 3.6', b: '4.2 5.1 4.2 3.1 | 3.2 4.1 3.2 2.1 | 2.1 3.1 2.1 1.2 -1.1 | 0.6',
    c: '7.3 7.2 8.1 | 7.2 6.1 5.3 | 6.1 7.1 6.1 5.2 4.1 | 4.6', d: '5.2 6.1 5.2 4.1 | 4.2 5.1 4.2 3.1 | 3.1 4.1 3.1 2.1 1.1 2.1 | 4.6', q: '4.2 5.1 4.2 3.1 | 3.2 4.1 3.2 2.1 | 3.1 2.1 1.1 -1.2 1.1 | 0.6' }),
  mawj: PIECE('darij', 0.28, {
    a: '4.2 4.1 5.1 4.2 | 3.2 3.1 4.1 3.2 | 2.1 3.1 4.1 3.1 2.1 1.1 | 2.6', b: '2.2 2.1 3.1 2.2 | 1.2 1.1 2.1 1.2 | 0.1 1.1 2.1 1.1 0.1 -1.1 | 0.6',
    c: '7.3 6.1 7.2 | 8.2 7.1 6.1 5.2 | 6.3 5.1 6.2 | 7.6', d: '7.1 6.1 5.1 6.2 5.1 | 6.1 5.1 4.1 5.2 4.1 | 5.1 4.1 3.1 4.1 3.1 2.1 | 4.6', q: '4.1 3.1 2.1 3.2 2.1 | 3.1 2.1 1.1 2.2 1.1 | 2.1 1.1 0.1 -1.2 1.1 | 0.6' }),
  andalus: PIECE('hindi', 0.27, {
    a: '0.1 1.1 2.1 3.2 2.2 | 3.1 4.1 3.1 2.2 1.2 | 2.1 3.1 4.1 5.2 4.2 | 3.3 4.4', b: '4.1 5.1 4.1 3.2 4.2 | 3.1 2.1 1.1 2.2 3.2 | 2.1 1.1 0.1 1.2 -1.2 | 0.7',
    c: '7.3 6.2 7.2 | 8.1 7.1 6.1 5.2 6.2 | 7.3 6.2 5.2 | 4.1 5.1 6.1 7.4', d: '7.1 6.1 5.1 6.2 5.2 | 6.1 5.1 4.1 5.2 4.2 | 5.1 4.1 3.1 4.2 3.2 | 4.7', q: '4.1 3.1 2.1 3.2 2.2 | 3.1 2.1 1.1 2.2 1.2 | 2.1 1.1 0.1 -1.2 1.2 | 0.7' }),
  yasmin: PIECE('hindi', 0.29, {
    a: '4.3 4.1 5.1 4.2 | 3.3 3.1 4.1 3.2 | 2.1 3.1 4.1 3.1 2.1 1.2 | 2.7', b: '2.3 2.1 3.1 2.2 | 1.3 1.1 2.1 1.2 | 0.1 1.1 2.1 1.1 0.1 -1.2 | 0.7',
    c: '4.1 5.1 6.1 7.4 | 7.1 8.1 7.1 6.2 5.2 | 6.1 7.1 6.1 5.2 4.2 | 5.7', d: '5.1 6.1 5.1 4.4 | 4.1 5.1 4.1 3.4 | 3.1 4.1 5.1 6.2 5.2 | 4.7', q: '5.1 4.1 3.1 4.2 3.2 | 2.3 3.2 2.2 | 1.1 2.1 1.1 0.2 -1.2 | 0.7' }),
  layl: PIECE('nawakht', 0.31, {
    a: '0.4 1.1 2.1 3.4 2.2 3.2 | 4.4 5.1 4.1 3.2 2.2 1.1 3.1 2.2', b: '4.4 3.1 4.1 5.2 4.2 3.2 2.2 | 3.3 2.1 1.2 2.1 1.1 -1.2 0.4',
    c: '7.4 8.1 7.1 6.2 7.2 8.4 | 9.3 8.1 7.2 8.1 7.1 6.2 7.4', d: '7.3 6.1 5.2 6.3 5.1 4.4 | 5.3 4.1 3.2 4.1 3.1 2.2 4.4', q: '4.3 5.1 4.2 3.3 4.1 3.2 2.2 | 1.3 2.1 1.2 0.2 -1.2 0.4' }),
  qasr: PIECE('masmudi', 0.30, {
    a: '0.6 1.2 2.4 3.4 | 4.6 3.1 4.1 2.8', b: '4.4 5.2 4.2 3.4 2.4 | 1.4 2.2 1.2 0.8', c: '7.6 6.2 7.4 8.4 | 9.4 8.2 7.2 7.8', d: '8.4 7.2 6.2 5.4 6.4 | 5.4 4.2 3.2 4.8', q: '4.4 3.2 2.2 3.4 2.4 | 1.3 2.1 1.2 -1.2 0.8' }),
  ghazal: PIECE('aqsaq', 0.24, {
    a: '0.2 1.2 2.2 3.1 2.1 1.1 | 2.2 3.2 4.2 3.3 | 4.2 5.2 4.2 3.1 4.1 3.1 | 2.2 1.2 2.5', b: '4.2 4.2 5.2 4.1 3.1 2.1 | 3.2 3.2 4.2 3.1 2.1 1.1 | 2.2 1.2 0.2 1.1 0.1 -1.1 | 0.9',
    c: '7.2 7.2 8.2 7.3 | 6.2 6.2 7.2 6.3 | 5.2 6.2 7.2 8.1 7.1 6.1 | 7.9', d: '7.2 6.2 5.2 6.3 | 6.2 5.2 4.2 5.3 | 5.2 4.2 3.2 4.1 3.1 2.1 | 4.9', q: '4.2 3.2 2.2 3.1 2.1 1.1 | 2.2 1.2 0.2 1.3 | 2.1 1.1 0.1 1.1 0.1 -1.1 1.3 | 0.9' }),
  /* free: a sentence, then silence to hear it in */
  hayra: PIECE('taqsim', 0.44, { a: '0.2 -1.1 0.6 _.6', b: '0.1 1.1 2.1 3.3 2.1 1.1 2.5 _.5', c: '4.2 5.1 4.1 3.1 4.5 3.1 2.1 1.1 0.6 _.7', d: '4.1 5.1 6.1 7.5 6.1 5.1 4.6 _.5', q: '3.1 2.1 1.1 2.1 1.2 -1.1 0.7 _.8' }),
  sahar: PIECE('taqsim', 0.42, { a: '0.1 1.1 0.1 -1.1 0.6 _.5', b: '0.1 1.1 2.1 1.1 2.1 3.1 4.6 _.5', c: '4.1 3.1 4.1 5.4 4.1 3.1 2.1 3.5 _.6', d: '7.4 6.1 7.1 8.1 7.5 5.1 6.1 4.5 _.6', q: '4.1 3.1 2.1 3.1 2.1 1.1 2.1 1.1 0.1 -1.2 0.7 _.7' }),
};
/* who plays each part. O oud, K qanun, N ney, V strings, C choir lead; small letters shadow an octave away or hold the long notes. Every scoring grows */
const FORM = ['a', 'b', 'a2', 'b2', 'c', 'd', 'c2', 'q', 'r'];
const SCORE = [
  { a: 'O', b: 'Ov', a2: 'OKv', b2: 'NOk', c: 'Vk', d: 'No', c2: 'VCKo', q: 'OKVc' },
  { a: 'K', b: 'Kov', a2: 'VOk', b2: 'VOK', c: 'Nk', d: 'Vo', c2: 'NCKv', q: 'OKNV' },
  { a: 'N', b: 'No', a2: 'OKn', b2: 'VKo', c: 'Ck', d: 'Ok', c2: 'VCOk', q: 'OKVc' },
  { a: 'V', b: 'Vo', a2: 'OKv', b2: 'NKo', c: 'Nv', d: 'Ko', c2: 'CVKo', q: 'OKVN' },
];
const FORCE = { a: 0.80, b: 0.84, a2: 0.90, b2: 0.94, c: 0.92, d: 0.90, c2: 1.05, q: 1, r: 0.9 };
/* open fifths and fourths for the drone: a maqam is a line of melody, and full chords would hide its quarter tones */
const DRONE = [[0, 7, 12, 19], [0, 7, 12, 24], [-5, 0, 7, 12], [0, 7, 12, 19]], DRONE_SABA = [[0, 12, 15, 24], [0, 7, 12, 15]];

/* each scene: maqam, the maqam of its khana, tonic in hertz, drone level, brightness of the drone, its suite, level of the music.
   `solo`: a scene that makes its own notes has a tune only when the music is heard without the sounds of space */
const S = (mq, khana, root, pad, bright, suite, level, solo) => ({ mq, khana, root, pad, bright, suite, level, solo: !!solo });
const SCN = {
  vortex: S('nahawand', 'nahawandHijaz', 65.4, 0.42, 900, ['andalus', 'sama'], 1), side: S('bayati', 'shuri', 73.4, 0.40, 850, ['yasmin', 'layl'], 0.95), galaxy: S('rast', 'suznak', 65.4, 0.42, 1100, ['qasr', 'hilal'], 1),
  bh: S('hijaz', 'hijazRast', 73.4, 0.26, 480, ['hayra', 'sahar'], 0.9), helio: S('rast', 'nayruz', 65.4, 0.34, 850, ['ghazal', 'nasim'], 0.9), fabric: S('kurd', 'kurd', 73.4, 0.40, 850, ['layl', 'sahar'], 0.95), free: S('nahawand', 'nawaathar', 65.4, 0.42, 900, ['nasim', 'andalus'], 1),
  pulsar: S('kurd', 'kurd', 73.4, 0.26, 650, ['sahar', 'hayra'], 0.7), trappist: S('ajam', 'shawq', 73.4, 0.28, 650, ['mawj', 'nasim'], 0.9, 1), kilonova: S('saba', 'saba', 73.4, 0.28, 650, ['hayra', 'sahar'], 0.8), threebody: S('hijaz', 'hijazkar', 73.4, 0.24, 520, ['ghazal', 'sahar'], 0.85),
  ton618: S('hijaz', 'hijazkar', 65.4, 0.22, 420, ['sahar', 'hayra'], 0.85), sizes: S('ajam', 'shawq', 65.4, 0.42, 1000, ['nasim', 'ghazal'], 1), symphony: S('saba', 'saba', 73.4, 0.36, 800, ['wadaa', 'layl'], 0.9, 1), skies: S('bayati', 'shuri', 73.4, 0.38, 850, ['hilal', 'andalus'], 0.95), odyssey: S('hijaz', 'hijazkar', 73.4, 0.42, 950, ['andalus', 'qasr', 'ghazal'], 1),
  polestar: S('hijaz', 'hijazRast', 73.4, 0.40, 780, ['hilal', 'yasmin'], 1), vortexmyth: S('nahawand', 'nahawandHijaz', 65.4, 0.42, 900, ['yasmin', 'sama'], 1), nosun: S('saba', 'saba', 73.4, 0.30, 600, ['wadaa', 'hayra'], 0.9), comet: S('bayati', 'shuri', 73.4, 0.40, 1050, ['mawj', 'ghazal'], 1), samestars: S('rast', 'suznak', 65.4, 0.40, 850, ['layl', 'mawj'], 0.95),
  s2: S('kurd', 'kurd', 73.4, 0.28, 560, ['hayra', 'layl'], 0.9), sundeath: S('nahawand', 'nawaathar', 73.4, 0.36, 720, ['wadaa', 'qasr'], 0.95), timemachine: S('rast', 'nayruz', 65.4, 0.40, 1000, ['qasr', 'andalus'], 1), andromeda: S('nahawand', 'nawaathar', 65.4, 0.40, 850, ['wadaa', 'qasr'], 1), tonight: S('bayati', 'shuri', 73.4, 0.40, 850, ['nasim', 'layl'], 1),
};

/* ═════════ which sounds of space a scene has, and how loud. `voice` is the body being shown: 0…7 the planets, 8 the Sun ═════════ */
const BODY = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'sun'];
const voice = (w, v) => (w.planet ? { [BODY[w.planet.i]]: v } : {}), sun = (w, v) => ({ sun: v * (w.sun === undefined ? 1 : w.sun) });
const SPACE = {
  vortex: (w) => ({ ...sun(w, 0.4), ...voice(w, 1) }), side: (w) => ({ cosmos: 0.6, ...voice(w, 0.8) }), galaxy: () => ({ galaxy: 1 }), bh: () => ({ hole: 1 }), helio: () => ({ voyager: 1, sun: 0.3 }), fabric: (w) => ({ grav: 0.8, sun: 0.4, ...voice(w, 0.7) }), free: (w) => ({ ...sun(w, 0.4), ...voice(w, 1) }),
  pulsar: () => ({ field: 0.9 }), trappist: () => ({ dwarf: 0.8 }), kilonova: () => ({ grav: 0.8, decay: 1 }), threebody: () => ({ three: 1, grav: 0.4 }), ton618: () => ({ hole: 1, grav: 0.6 }), sizes: (w) => voice(w, 1.1), symphony: () => ({ hole: 0.6, grav: 0.5, decay: 0.8 }), skies: (w) => ({ cosmos: 0.2, ...voice(w, 1) }), odyssey: (w) => ({ cosmos: 0.7, ...voice(w, 0.9) }),
  polestar: () => ({ earth: 0.9, cosmos: 0.6 }), vortexmyth: (w) => ({ ...sun(w, 0.4), ...voice(w, 0.9) }), nosun: (w) => ({ ...sun(w, 1.1), earth: 0.55, cosmos: 0.4 }), comet: () => ({ comet: 1, cosmos: 0.25 }), samestars: () => ({ cosmos: 1.1 }), s2: () => ({ hole: 0.9, cosmos: 0.4 }), sundeath: (w) => ({ ...sun(w, 1.1), cosmos: 0.5 }), timemachine: () => ({ far: 1 }), andromeda: () => ({ galaxy: 1, grav: 0.35 }), tonight: () => ({ night: 1, cosmos: 0.4 }),
};
const HEARD = {
  sun: ['الشمس: اهتزازها الحقيقي مسرّعًا 42 ألف مرة', 'the Sun: its real oscillation, 42,000 times faster'], mercury: ['عطارد: الرياح الشمسية على غلافه المغناطيسي الصغير', 'Mercury: the solar wind on its small magnetic field'], venus: ['الزهرة: ريح ثقيلة تحت ضغط 92 ضعفًا', 'Venus: heavy wind under 92 times our pressure'],
  earth: ['الأرض: موجات البرق والشفق الراديوية', 'the Earth: radio waves of lightning and aurora'], mars: ['المريخ: ريح رقيقة مكتومة', 'Mars: a thin, muffled wind'], jupiter: ['المشتري: عواصفه الراديوية وبرقه', 'Jupiter: its radio storms and lightning'], saturn: ['زحل: نغماته الراديوية المنزلقة', 'Saturn: its gliding radio tones'],
  uranus: ['أورانوس: نبض مغناطيسي مائل', 'Uranus: the pulse of a tilted magnetic field'], neptune: ['نبتون: رياح أسرع من الصوت', 'Neptune: winds faster than sound'], galaxy: ['المجرة: همس الهيدروجين ونجوم متفرقة', 'the galaxy: a whisper of hydrogen and scattered stars'], cosmos: ['نجوم بعيدة', 'distant stars'], far: ['ضوء تتمدد موجته كلما ابتعد', 'light that stretches the farther it comes'],
  hole: ['غاز حار يدور حول الثقب الأسود', 'hot gas circling the black hole'], grav: ['نسيج الزمكان', 'the fabric of spacetime'], three: ['ثلاثة ثقوب سوداء تتجاذب', 'three black holes pulling at one another'], decay: ['ذرات ثقيلة تولد وتتحلل', 'heavy atoms, newly made, decaying'], field: ['مجال النابض المغناطيسي', 'the magnetic field of a pulsar'], dwarf: ['القزم الأحمر وكواكبه السبعة', 'the red dwarf and its seven planets'],
  comet: ['المذنب: على مثال غناء المذنب 67P', 'the comet: after the song of comet 67P'], voyager: ['رنين البلازما بين النجوم كما التقطته فوياجر', 'interstellar plasma ringing, as Voyager heard it'], night: ['ليل هادئ على الأرض', 'a quiet night on the Earth'],
};

/* a planet's note: its orbital frequency against the Earth's, folded into one octave and moved to the nearest steady note of the maqam */
const YEARS = [0.2408, 0.6152, 1, 1.881, 11.86, 29.46, 84, 164.8], OCT = [2, 1, 1, 1, 0, 0, 0, -1], SOLAR = { vortex: 1, side: 1, helio: 0.6, fabric: 0.9, free: 1, vortexmyth: 0.8, tonight: 0.5 };
const planetNote = (i, maqam) => { const set = [0, 2, 3, 4, 6].map((d) => degree(maqam || 'nahawand', d)).concat(12); let s = 12 * Math.log2(1 / YEARS[i]); s = ((s % 12) + 12) % 12; return set.reduce((a, b) => (Math.abs(b - s) < Math.abs(a - s) ? b : a)) % 12 + 12 * OCT[i]; };
/* the inspiral: c runs from 0 to 1 at the merger */
const chirpHz = (c) => 34 * Math.pow(1 - 0.9994 * clamp(c, 0, 1), -3 / 8);
/* a whistler: lightning sends out every frequency at once, and the high ones arrive first, t = D / √f */
const whistle = (D, hi, lo, n) => { const t0 = D / Math.sqrt(hi), len = D / Math.sqrt(lo) - t0, f = new Float32Array(n); for (let i = 0; i < n; i++) f[i] = Math.pow(D / (t0 + len * i / (n - 1)), 2); return { len, f }; };

/* ═════════ the workshop: strings, drums, the hall and the Sun are drawn once into memory, on another thread so the picture never waits ═════════
   (this function is sent to the worker as text, so it may use nothing from outside itself) */
function workshop() {
  const TAU = Math.PI * 2, RATE = 44100; let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };
  /* one course: several strings struck together. bright 0…1, ring in seconds, pick the point along the string, cents the tuning of each string */
  function pluck(f, o) {
    const n = Math.round(RATE * o.len), out = new Float32Array(n);
    o.cents.forEach((ct, k) => {
      const T = RATE / (f * Math.pow(2, ct / 1200)), b = 0.5 + 0.5 * o.bright, lag = 1 - b, M = Math.floor(T - lag - 0.12), fr = T - lag - M, c = (1 - fr) / (1 + fr);
      const g = Math.pow(10, -3 * T / (RATE * o.ring * (1 - 0.14 * k))), y = new Float32Array(n), N = Math.round(T), burst = new Float32Array(N);
      let lp = 0; const a = 0.25 + 0.7 * o.bright; for (let i = 0; i < N; i++) { lp += a * (rnd() - lp); burst[i] = lp; }
      const at = Math.max(1, Math.round(N * o.pick)); let mean = 0; const ex = burst.map((v, i) => v - 0.85 * burst[(i + N - at) % N]); ex.forEach((v) => { mean += v / N; });
      const late = Math.round(k * 0.0035 * RATE); let pv = 0, pl = 0, pa = 0;
      for (let i = 0; i < n; i++) {
        const v = i >= M ? y[i - M] : 0, l = b * v + (1 - b) * pv, ap = c * l + pl - c * pa; pv = v; pl = l; pa = ap;
        y[i] = (i >= late && i - late < N ? ex[i - late] - mean : 0) + g * ap; out[i] += y[i];
      }
    });
    // the wooden body answers at notes of its own, and the plectrum taps it
    const res = o.body.map(([hz, r, amp]) => ({ a1: 2 * r * Math.cos(TAU * hz / RATE), a2: -r * r, amp: amp * (1 - r), y1: 0, y2: 0 })); let peak = 0, kl = 0;
    for (let i = 0; i < n; i++) {
      const w = i < 260 ? rnd() * Math.exp(-i / 55) : 0; kl += 0.35 * (w - kl); const x = out[i] + kl * o.tap; let s = x; for (const q of res) { const y = x + q.a1 * q.y1 + q.a2 * q.y2; q.y2 = q.y1; q.y1 = y; s += y * q.amp; }
      out[i] = s * Math.min(1, i / 40) * Math.min(1, (n - i) / (RATE * 0.12)); peak = Math.max(peak, Math.abs(out[i]));
    }
    for (let i = 0; i < n; i++) out[i] /= peak;
    return { rate: RATE, ch: [out] };
  }
  const OUD = { len: 2.7, bright: 0.60, ring: 2.3, pick: 0.21, tap: 1.4, cents: [-2.5, 2.5], body: [[104, 0.988, 0.9], [198, 0.985, 0.8], [262, 0.984, 0.45], [395, 0.976, 0.55], [545, 0.97, 0.4], [770, 0.962, 0.35], [1190, 0.945, 0.25], [2150, 0.91, 0.14]] };
  const QANUN = { len: 3.0, bright: 0.88, ring: 2.8, pick: 0.09, tap: 0.5, cents: [-3, 0, 3.5], body: [[255, 0.978, 0.4], [430, 0.975, 0.35], [640, 0.965, 0.35], [1450, 0.94, 0.2]] };
  const BASS = { len: 2.0, bright: 0.24, ring: 1.7, pick: 0.30, tap: 0.6, cents: [0], body: [[62, 0.992, 0.7], [105, 0.99, 0.8], [178, 0.985, 0.4], [330, 0.97, 0.2]] };
  function drum(kind) {
    const D = kind[0] === 'D', T = kind[0] === 'T', k = kind[0] === 'k', b = kind[1] === '2', n = Math.round(RATE * (D ? 0.75 : T ? 0.24 : k ? 0.12 : 0.24)), d = new Float32Array(n); let ph = 0, lp = 0, hp = 0, peak = 0;
    const base = b ? 69 : 73;
    for (let i = 0; i < n; i++) {
      const t = i / RATE, w = rnd(); let v;
      if (D) { ph += TAU * (base + 58 * Math.exp(-t * 34)) / RATE; lp += 0.05 * (w - lp); v = Math.sin(ph) * Math.exp(-t * 7.2) + 0.34 * Math.sin(ph * 1.594) * Math.exp(-t * 17) + 0.15 * Math.sin(ph * 2.136) * Math.exp(-t * 26) + lp * 1.9 * Math.exp(-t * 45); }                 // the modes of a round skin: 1, 1.594, 2.136
      else if (T || k) { lp += (k ? 0.30 : 0.46) * (w - lp); hp += 0.11 * (lp - hp); const f = (b ? 352 : 372) * (k ? 1.12 : 1); v = (lp - hp) * Math.exp(-t * (k ? 110 : 70)) + 0.42 * Math.sin(TAU * f * t) * Math.exp(-t * (k ? 70 : 34)) + 0.24 * Math.sin(TAU * f * 1.594 * t) * Math.exp(-t * 48) + 0.13 * Math.sin(TAU * f * 2.92 * t) * Math.exp(-t * 60); }
      else { v = 0; [5230, 6170, 7340, 8110, 9470, 10900, 12700].forEach((f, j) => { v += Math.sin(TAU * f * (b ? 1.013 : 1) * t + j) * (0.6 + 0.4 * Math.sin(TAU * (23 + 7 * j) * t)); }); lp += 0.5 * (w - lp); v = (v * 0.11 + (w - lp) * 0.3) * Math.exp(-t * 24); }
      d[i] = v * Math.min(1, i / 30) * Math.min(1, (n - i) / 300); peak = Math.max(peak, Math.abs(d[i]));
    }
    for (let i = 0; i < n; i++) d[i] /= peak;
    return { rate: RATE, ch: [d] };
  }
  /* a room: a few distinct echoes from its walls, then a tail that loses its high notes first */
  function room(rate, sec, rt, pre, dark) {
    const n = Math.round(rate * sec), ch = [0, 1].map((c) => {
      const d = new Float32Array(n); let lp = 0; for (let i = 0; i < n; i++) { const t = i / rate - pre; if (t < 0) continue; const k = dark * Math.exp(-t * 1.3) + 0.03; lp += k * (rnd() - lp); d[i] = lp * Math.exp(-6.9 * t / rt) * Math.min(t / 0.03, 1); }
      let e = 0; for (const v of d) e += v * v; const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= g;
      [11.3, 17.9, 23.1, 31.7, 41.3, 53.9].forEach((ms, j) => { const at = Math.round((ms + (c ? 1.9 : -1.3) * (j % 2 ? 1 : -1) + pre * 400) / 1000 * rate), a = 0.16 * Math.pow(0.78, j) * (j % 2 === c ? 1 : 0.6); for (let i = 0; i < 24 && at + i < n; i++) d[at + i] += a * Math.sin(Math.PI * i / 24) * 0.5; });
      return d;
    });
    return { rate, ch };
  }
  /* the Sun rings in thousands of modes at once. ν = 135.1 (n + l/2 + 1.45) − 1.5 l(l+1) microhertz, strongest near 3,090; a loop of twelve seconds, 42,000 times faster */
  function sunHum() {
    const rate = 22050, len = 12, n = rate * len, d = new Float32Array(n), e = new Float32Array(n); let peak = 0;
    for (let k = 14; k <= 29; k++) for (let l = 0; l < 3; l++) {
      const nu = 135.1 * (k + l / 2 + 1.45) - 1.5 * l * (l + 1), a = Math.exp(-Math.pow((nu - 3090) / 420, 2)) * [1, 1.2, 0.75][l]; if (a < 0.02) continue;
      const f = Math.round(nu * 1e-6 * 42000 * len) / len, m = 1 + Math.floor((rnd() + 1) * 2), p = rnd() * 3, q = rnd() * 3, r = rnd() * 3, w = TAU * f / rate, c = 2 * Math.cos(w); let y1 = Math.sin(p - w), y2 = Math.sin(p - 2 * w), z1 = Math.sin(r - w), z2 = Math.sin(r - 2 * w);
      for (let i = 0; i < n; i++) { const y = c * y1 - y2, z = c * z1 - z2, g = a * (0.6 + 0.4 * Math.sin(TAU * m * i / n + q)); y2 = y1; y1 = y; z2 = z1; z1 = z; d[i] += g * y; e[i] += g * z; }
    }
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]), Math.abs(e[i])); for (let i = 0; i < n; i++) { d[i] /= peak; e[i] /= peak; }
    return { rate, ch: [d, e] };
  }
  /* soft noise that joins its own beginning */
  function noise(rate) {
    const n = rate * 7, x = 4000, ch = [0, 1].map(() => { const d = new Float32Array(n + x); let b = 0; for (let i = 0; i < n + x; i++) { b = 0.985 * b + 0.15 * rnd(); d[i] = b; } for (let i = 0; i < x; i++) { const k = i / x; d[i] = d[i] * Math.sqrt(k) + d[n + i] * Math.sqrt(1 - k); } return d.slice(0, n); });
    return { rate, ch };
  }
  const MAKE = { noise: (r) => noise(r), hall: (r) => room(r, 3.0, 2.7, 0.018, 0.62), oud2: () => pluck(138.6, OUD), D1: () => drum('D1'), T1: () => drum('T1'), k1: () => drum('k1'), s1: () => drum('s1') };
  [[1, 98], [3, 196], [0, 69.3], [4, 277.2], [5, 392]].forEach(([i, f]) => { MAKE['oud' + i] = () => pluck(f, OUD); });
  [[1, 349.2], [2, 493.9], [0, 246.9], [3, 698.5], [4, 987.8]].forEach(([i, f]) => { MAKE['qan' + i] = () => pluck(f, QANUN); });
  MAKE.sun = sunHum; MAKE.space = (r) => room(r, 4.4, 4.6, 0.035, 0.42);
  [[0, 65.4], [1, 98]].forEach(([i, f]) => { MAKE['bas' + i] = () => pluck(f, BASS); }); ['D2', 'T2', 's2'].forEach((k) => { MAKE[k] = () => drum(k); });
  let h = 0; return { names: Object.keys(MAKE), make: (n, rate) => { seed = 7919 * (Object.keys(MAKE).indexOf(n) + 1); h++; return MAKE[n](rate); } };
}
const OUD_AT = [69.3, 98, 138.6, 196, 277.2, 392], QAN_AT = [246.9, 349.2, 493.9, 698.5, 987.8], BAS_AT = [65.4, 98];
const SHOP = {};      // sample rate → { made, names, next }
function shop(rate) {
  if (SHOP[rate]) return SHOP[rate];
  const K = workshop(), Q = SHOP[rate] = { made: {}, names: K.names, hand: false };
  Q.now = () => { for (const n of Q.names) if (!Q.made[n]) { Q.made[n] = K.make(n, rate); return true; } return false; };
  try {
    const url = URL.createObjectURL(new Blob([`const K=(${workshop})();onmessage=(e)=>{for(const n of K.names){const b=K.make(n,e.data);postMessage([n,b],b.ch.map((c)=>c.buffer));}close();}`], { type: 'text/javascript' })), W = new Worker(url);
    W.onmessage = (e) => { if (!Q.made[e.data[0]]) Q.made[e.data[0]] = e.data[1]; }; W.onerror = () => { Q.hand = true; }; W.postMessage(rate); setTimeout(() => URL.revokeObjectURL(url), 8000);
  } catch (err) { Q.hand = true; }
  return Q;
}

/* o.light: a phone, which gets shorter rooms */
function create(C, out, o) {
  const A = {}, gain = (v, to) => { const n = C.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
  const osc = (type, f, to, cents) => { const o = C.createOscillator(); o.type = type; o.frequency.value = f; if (cents) o.detune.value = cents; if (to) o.connect(to); o.start(); return o; };
  const filt = (type, f, q, to, db) => { const n = C.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (db) n.gain.value = db; if (to) n.connect(to); return n; };
  const pan = (p, to) => { if (!C.createStereoPanner) return to; const n = C.createStereoPanner(); n.pan.value = clamp(p, -1, 1); n.connect(to); return n; };
  const set = (p, v, k) => { if (p._v === v) return; p._v = v; p.setTargetAtTime(v, C.currentTime, k || 0.6); };
  let seed = 11 + Math.floor((C.length ? 0 : Math.random()) * 1e6); const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; }, ran = (a, b) => a + (b - a) * (rnd() + 1) / 2, one = (list) => list[Math.floor(ran(0, list.length - 1e-6))];

  const Q = shop(C.sampleRate), store = {}, light = !!(o && o.light);
  const sample = (k) => store[k] || (Q.made[k] && (store[k] = (() => { const m = Q.made[k], b = C.createBuffer(m.ch.length, m.ch[0].length, m.rate); m.ch.forEach((d, i) => b.copyToChannel(d, i)); return b; })()));

  /* master: a gentle limiter, so no meeting of events can ever be loud */
  const lim = C.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.25; lim.connect(out);
  const hp = filt('highpass', 30, 0.7, lim);
  /* each side has its own fader and its own room. A side nobody is listening to is unplugged, so it costs nothing */
  const side = (ir, wetLevel) => { const end = gain(0), dry = gain(1, end), hall = C.createConvolver(); hall.normalize = false; hall.connect(gain(wetLevel, end)); const wet = gain(1, hall); let plugged = false, off = 0;
    return { end, dry, wet, hall, both(send) { const n = gain(1, dry); n.connect(gain(send, wet)); return n; }, room() {
      const m = !hall.buffer && Q.made[ir]; if (!m) return false; const n = light ? Math.round(m.rate * 1.7) : m.ch[0].length, b = C.createBuffer(2, n, m.rate);
      m.ch.forEach((d, i) => { const q = d.slice(0, n), x = Math.round(m.rate * 0.4); if (light) for (let k = 0; k < x; k++) q[n - 1 - k] *= k / x; b.copyToChannel(q, i); }); hall.buffer = b; return true; },
      fade(v, t, to) { set(end.gain, v, 0.35); if (v > 0) { off = 0; if (!plugged) { end.connect(to); plugged = true; } } else if (plugged) { if (!off) off = t; else if (t - off > 2.5) { end.disconnect(); plugged = false; } } } }; };
  const M = side('hall', 0.30), Z = side('space', 0.42), thin = filt('highpass', 75, 0.6, hp);      // deep rumble only eats the room the rest needs

  /* ═════════ the music ═════════ */
  /* the drone: two sets of four strings that cross-fade when the harmony moves */
  const padBus = gain(0, M.both(0.8)), tone = filt('lowpass', 700, 0.5, padBus); osc('sine', 0.047, gain(140, tone.frequency));
  const layers = [0, 1].map(() => {
    const g = gain(0, tone), v = [-0.55, 0.35, -0.2, 0.6].map((p, i) => { const e = gain([0.42, 0.30, 0.22, 0.12][i], pan(p, g)), o1 = osc('triangle', 110, e, -3 - i), o2 = osc('sawtooth', 110, gain(0.20, e), 4 + i); osc('sine', 0.07 + i * 0.023, gain(3.5, o1.detune)); return [o1, o2]; });
    return { g, v, on: true, off: 0 };
  });
  const glue = C.createDynamicsCompressor(); glue.threshold.value = -20; glue.knee.value = 14; glue.ratio.value = 2.2; glue.attack.value = 0.018; glue.release.value = 0.22; glue.connect(M.dry);
  const band = gain(0, filt('highshelf', 5200, 0.7, glue, 2)), bandWet = gain(0, M.wet), seat = (p, level, send, wait) => { const n = gain(level), q = pan(p, n), s = gain(send, bandWet); let on = !wait; if (on) { n.connect(band); n.connect(s); } q.plug = (v) => { if (v === on) return; on = v; if (v) { n.connect(band); n.connect(s); } else n.disconnect(); }; return q; };      // a player who is resting is unplugged
  const oudSeat = filt('peaking', 950, 0.7, seat(-0.30, 0.66, 0.42), 6), qanSeat = seat(0.38, 0.40, 0.60), basSeat = seat(-0.05, 0.30, 0.12), drumSeat = seat(0.06, 0.225, 0.30), riqSeat = seat(0.30, 0.30, 0.4), neySeat = seat(0.14, 0.20, 1, true), kamSeat = seat(-0.10, 0.16, 0.9, true), chSeat = seat(0, 0.17, 1.5, true);
  let voices = [];
  function strike(k, rate, t, vol, to, o) {
    const b = sample(k); if (!b) return; o = o || {}; const s = C.createBufferSource(), e = gain(vol, to), end = t + (o.hold || b.duration / rate); s.buffer = b; s.playbackRate.value = rate;
    if (o.soft) s.connect(filt('lowpass', 900 + 9500 * vol * vol, 0.3, e)); else s.connect(e);                                          // a string touched lightly is also a darker one
    if (o.hold) { e.gain.setValueAtTime(vol, end - 0.09); e.gain.linearRampToValueAtTime(0, end); }
    s.start(t); s.stop(end + 0.02); voices.push([s, end]); s.onended = () => e.disconnect();
  }
  const string = (tag, list, to) => (f, t, vol, hold) => { let i = -1; list.forEach((x, j) => { if (sample(tag + j) && (i < 0 || Math.abs(Math.log(f / x)) < Math.abs(Math.log(f / list[i])))) i = j; }); if (i >= 0) strike(tag + i, f / list[i] * (1 + rnd() * 0.0006), t, vol, to, { hold, soft: true }); };
  const oud = string('oud', OUD_AT, oudSeat), qanun = string('qan', QAN_AT, qanSeat), bass = string('bas', BAS_AT, basSeat);

  /* players that hold a note and lead it into the next: one line each */
  function singer(oscs, gate, o) {
    const vib = gain(0); osc('sine', o.rate, vib); oscs.forEach(([x]) => vib.connect(x.detune)); let F = 0, end = 0;
    const play = (f, t, vol, d) => {
      o.seat.plug(true);
      const joined = t - end < 0.06 && F, from = joined ? F : f * o.scoop, glide = joined ? o.glide : 0.10;
      oscs.forEach(([x, m]) => { x.frequency.setValueAtTime(from * m, t); x.frequency.exponentialRampToValueAtTime(f * m, t + glide); });
      gate.gain.setTargetAtTime(vol, t, joined ? o.attack * 0.6 : o.attack); if (o.also) o.also(f, t, vol, d, joined);
      vib.gain.setTargetAtTime(0, t, 0.04); if (d > 0.6) vib.gain.setTargetAtTime(o.vib, t + 0.30, 0.3);
      if (d > 0.9) { gate.gain.setTargetAtTime(vol * 1.12, t + d * 0.25, d * 0.2); gate.gain.setTargetAtTime(0, t + d - o.release * 1.6, o.release); } else gate.gain.setTargetAtTime(vol * o.dip, t + d - 0.05, 0.04);
      F = f; end = t + d;
    };
    play.rest = (t) => { if (t > end + 3) o.seat.plug(false); };
    play.hush = (t) => { [gate, vib].forEach((g) => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.07); }); oscs.forEach(([x]) => x.frequency.cancelScheduledValues(t)); F = 0; end = 0; if (o.quiet) o.quiet(t); };
    return play;
  }
  const nTone = filt('lowpass', 3000, 0.4, neySeat), nG = gain(0, nTone), nAir = gain(0, neySeat), nBand = filt('bandpass', 300, 5, nAir), nHigh = filt('bandpass', 2600, 0.8, gain(0.35, nAir));
  const ney = singer([[1, 1], [2, 0.26], [3, 0.10], [4, 0.03]].map(([m, a]) => [osc('sine', 300 * m, gain(a, nG)), m]), nG, { seat: neySeat, rate: 5.1, vib: 13, scoop: 0.965, glide: 0.055, attack: 0.08, release: 0.13, dip: 0.45,
    also(f, t, vol, d) { nBand.frequency.setValueAtTime(f, t); nAir.gain.setTargetAtTime(vol * 1.7, t, 0.03); nAir.gain.setTargetAtTime(vol * 0.8, t + 0.12, 0.12); nAir.gain.setTargetAtTime(0, t + d - 0.1, 0.08); }, quiet(t) { nAir.gain.cancelScheduledValues(t); nAir.gain.setTargetAtTime(0, t, 0.06); nBand.frequency.cancelScheduledValues(t); } });
  /* the bowed strings: four desks, slightly apart in tune and place, through the resonances of a violin's body */
  const kBody = filt('peaking', 290, 1.2, filt('peaking', 520, 1.4, filt('peaking', 1150, 1, filt('peaking', 2700, 1.1, kamSeat, 4), -4), 4), 5), kTone = filt('lowpass', 2600, 0.4, kBody), kG = gain(0, kTone);
  const kaman = singer([[-9, -0.5], [-3, -0.15], [4, 0.2], [10, 0.55]].map(([ct, p]) => [osc('sawtooth', 300, gain(0.27, pan(p, kG)), ct), 1]), kG, { seat: kamSeat, rate: 5.6, vib: 11, scoop: 0.985, glide: 0.07, attack: 0.10, release: 0.18, dip: 0.72, also(f, t, vol) { kTone.frequency.setTargetAtTime(1300 + 2300 * vol, t, 0.12); } });
  /* the choir sings "ah": the same kind of source, men an octave under the women, through the three resonances of an open mouth */
  const cG = gain(0), cMix = gain(1, chSeat); [[680, 7, 1], [1120, 9, 0.55], [2650, 11, 0.26], [3300, 12, 0.14]].forEach(([f, q, a]) => cG.connect(filt('bandpass', f, q, gain(a * 2.2, cMix)))); cG.connect(filt('lowpass', 420, 0.5, gain(0.40, cMix)));
  const choir = singer([[-11, 1, -0.6], [7, 1, 0.55], [-5, 0.5, -0.25], [12, 0.5, 0.3], [2, 1, 0]].map(([ct, m, p]) => [osc('sawtooth', 300 * m, gain(m === 1 ? 0.20 : 0.26, pan(p, cG)), ct), m]), cG, { seat: chSeat, rate: 4.7, vib: 16, scoop: 0.98, glide: 0.09, attack: 0.16, release: 0.26, dip: 0.85 });
  const holders = [ney, kaman, choir];

  /* one sentence of the tune becomes a list of strokes in time; they are handed to the players just before they are due */
  let book = [], plan = [], nextT = 0, suite = 0, lastScore = -1, playing = null;
  const melodyAt = (tune, b) => { let q = 0; for (const [n, d] of tune) { q += n; if (b < q) return d; } return null; };
  function compose(p) {
    const name = p.suite[suite % p.suite.length], T = TUNE[name], free = T.iqa === 'taqsim'; suite++;
    if (free) { const who = ['O', 'N', 'V', 'O', 'K'], x = Math.floor(ran(0, 5)); [['a', 0], ['b', 0], ['c', 0], ['d', 1], ['q', 1], ['b', 2], ['d', 2], ['c', 3], ['q', 3]].forEach(([k, w], i) => plan.push({ T, part: k, who: (i ? who[(x + w) % 5] : 'O') + (k === 'q' || k === 'd' ? 'c' : ''), force: 0.95, mq: k === 'd' ? p.khana : p.mq })); return; }
    let s = Math.floor(ran(0, SCORE.length)); if (s === lastScore) s = (s + 1) % SCORE.length; lastScore = s;
    FORM.forEach((k) => plan.push({ T, part: k[0], who: SCORE[s][k] || '', force: FORCE[k], mq: k[0] === 'c' || k[0] === 'd' ? p.khana : p.mq, last: k === 'q' || k === 'b2' }));
    const solo = one(['O', 'N', 'K', 'V']), F = TUNE[one(['hayra', 'sahar'])]; ['b', one(['c', 'd']), 'q'].forEach((k) => plan.push({ T: F, part: k, who: solo, force: 0.85, mq: p.mq }));    // the taqsim between two pieces
  }
  function sentence(t0, p) {
    if (!plan.length) compose(p); const { T, part, who, force, mq, last } = plan.shift(), { iqa, beat } = T, free = iqa === 'taqsim', bars = free ? 0 : IQA[iqa].length, tune = part === 'r' ? [[bars, null]] : T.parts[part], root = p.root; playing = { iqa };
    const hz = (d, oct) => root * oct * st(degree(mq, d)), has = (c) => who.includes(c), add = (at, fn) => book.push([at, fn]); let b = 0;
    tune.forEach(([n, d], i) => {
      const t = t0 + b * beat, len = n * beat, wob = free ? rnd() * 0.035 : rnd() * 0.007, down = !free && b % bars === 0, v = force * (down ? 1 : n >= 3 ? 0.96 : n === 2 ? 0.86 : 0.74) * (0.95 + 0.05 * rnd()); b += n; if (d === null) return;
      if (has('O') || has('o')) {
        const lead = has('O'), k = lead ? (free && part !== 'a' ? 4 : 2) : 1, vv = v * (lead ? 0.88 : 0.5);
        if (n >= 3 && i && lead) add(t + wob - 0.075, (q) => oud(hz(d + 1, k), q, vv * 0.4, 0.09));                                                                               // leaned on from the note above
        else if (n === 2 && lead && !free && rnd() > 0.35) add(t + beat, (q) => oud(hz(d, k), q, vv * 0.45, 0));
        add(t + wob, (q) => oud(hz(d, k), q, vv, 0));
        if (n >= 3 && lead) { const m = free ? Math.min(Math.floor(len / 0.13) - 2, 11) : n >= 5 ? 6 : 2, gap = free ? 0.115 : beat / 2; for (let j = 1; j <= m; j++) add(t + len * (free ? 0.30 : 0.34) + j * gap, (q) => oud(hz(d, k), q, vv * (free ? 0.42 : 0.44) * (1 - j / (m + 3)), 0)); }
        if (free && lead && (i === 0 || n >= 5)) add(t + 0.012, (q) => oud(hz(0, 1), q, 0.5, 0));                                                                              // the open bass string
      }
      if (has('K') || has('k')) {
        const lead = has('K'), k = lead ? 4 : 8, vv = v * (lead ? 0.92 : 0.42); add(t - wob, (q) => qanun(hz(d, k), q, vv, 0));
        if (n >= 3) { const m = Math.min(Math.floor(len / 0.105) - 1, 14); for (let j = 1; j <= m; j++) add(t + j * 0.105, (q) => qanun(hz(d, k), q, vv * 0.42 * (0.7 + 0.3 * Math.cos(j)) * (1 - j / (m + 2)), 0)); }
        else if (n === 2 && lead) { if (rnd() > 0) { add(t + beat * 0.5, (q) => qanun(hz(d + 1, k), q, vv * 0.45, 0)); add(t + beat, (q) => qanun(hz(d, k), q, vv * 0.5, 0)); } else add(t + beat, (q) => qanun(hz(d, k / 2), q, vv * 0.5, 0)); }
      }
      if (has('N')) add(t + (free ? wob : 0), (q) => ney(hz(d, 4), q, 0.58 + 0.24 * v, len)); if (has('V')) add(t + 0.004, (q) => kaman(hz(d, 4), q, 0.55 + 0.35 * v, len)); if (has('C')) add(t, (q) => choir(hz(d, 4), q, 0.55 + 0.3 * v, len));
    });
    /* the shadows of the sustaining players hold only the notes the tune rests on */
    [['v', kaman, 2, 0.46], ['c', choir, 4, 0.32], ['n', ney, 4, 0.42]].forEach(([c, player, oct, vol]) => { if (!who.includes(c)) return; const held = []; let q = 0; tune.forEach(([n, d]) => { if (d !== null && (n >= 2 || !held.length)) held.push([q, d]); else if (d === null) held.push([q, null]); q += n; }); held.forEach(([at, d], i) => { if (d !== null) add(t0 + at * beat, (x) => player(hz(d, oct), x, vol * force, ((i + 1 < held.length ? held[i + 1][0] : q) - at) * beat)); }); });
    if (!free) {
      const hits = IQA[iqa], full = part === 'c' || part === 'q' || part === 'r' || who.length > 2;
      for (let i = 0; i < b; i++) {
        const h = hits[i % bars], t = t0 + i * beat + rnd() * 0.004, end = last && i >= b - 3;
        if (h === 'D' || h === 'T') add(t, (q) => strike(h + (rnd() > 0 ? 1 : sample(h + '2') ? 2 : 1), 1 + rnd() * 0.012, q, (h === 'D' ? 0.85 : 0.44) * (force + 0.05) * (i % bars === 0 ? 1.08 : 1), drumSeat)); else if (h === 'k' && full) add(t, (q) => strike('k1', 1 + rnd() * 0.02, q, 0.24, drumSeat));
        if (h !== 'D' && (h === 's' || full)) add(t + 0.003, (q) => strike(rnd() > 0 && sample('s2') ? 's2' : 's1', 1 + rnd() * 0.01, q, (h === 's' ? 0.20 : 0.11) * force, riqSeat));
        if (end || (part === 'r' && i % 2)) add(t + beat / 2, (q) => strike('k1', 1.03 + rnd() * 0.02, q, 0.26, drumSeat));                                                       // a turn of the fingers into the next part
        if (h === 'D') { const d = melodyAt(tune, i), s = d === null ? 0 : ((d % 7) + 7) % 7, note = i % bars === 0 || mq === 'saba' ? 0 : s === 1 || s === 4 || s === 6 ? 4 : s === 3 || s === 5 ? 3 : 0; add(t, (q) => bass(hz(note, note ? 0.5 : 1) * (root * 0.5 * st(degree(mq, note)) < 44 && note ? 2 : 1), q, 0.80 * force, 0)); }
      }
    }
    book.sort((x, y) => x[0] - y[0]); nextT = t0 + b * beat;
    const L = p.mq === 'saba' ? DRONE_SABA : DRONE; chord(L[part === 'c' || part === 'd' ? 2 % L.length : part === 'b' ? 1 : 0], root, false);
  }
  /* a story opens: the qanun runs up the maqam and rests on the octave; a new chapter: three notes down to the fifth */
  function flourish(p, open) {
    const t = C.currentTime + 0.03, run = open ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4], gap = open ? 0.085 : 0.11;
    run.forEach((d, i) => qanun(p.root * 4 * st(degree(p.mq, d)), t + i * gap, (open ? 0.42 + 0.05 * i : 0.62 - 0.06 * i), 0)); if (open) oud(p.root, t + run.length * gap, 0.7, 0);
  }
  let layer = 0, chordKey = '';
  function chord(ch, root, quick) {
    const key = ch + '/' + root; if (key === chordKey) return; chordKey = key;
    layer ^= 1; const L = layers[layer], t = C.currentTime, k = quick ? 0.9 : 1.6; layers[layer ^ 1].off = t; if (!L.on) { L.g.connect(tone); L.on = true; }
    L.v.forEach((v, i) => v.forEach((o) => { o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(root * 2 * st(ch[i]), t); })); set(L.g.gain, 1, k); set(layers[layer ^ 1].g.gain, 0, k);
  }
  function restart(t) { book = []; plan = []; nextT = t + 1.5; voices.forEach(([s, e]) => { if (e > t) try { s.stop(t + 0.5); } catch (x) { /* over */ } }); voices = []; holders.forEach((h) => h.hush(t)); playing = null; }

  /* ═════════ the sounds of space ═════════
     Each is a small instrument: built when a scene first asks for it, faded, and taken apart a few seconds after nobody needs it */
  const bells = Z.both(0.9), ticks = Z.both(0.35), booms = Z.both(0.6);
  function bell(f, vol, p, len, t, to) {
    t = t || C.currentTime + 0.01; len = len || 3.6; const g = gain(vol, pan(p || 0, to || bells)), os = [];
    [[1, 1, 1], [2.001, 0.34, 0.62], [3.01, 0.13, 0.4], [4.17, 0.06, 0.22]].forEach(([m, a, d]) => { if (f * m > 9000) return; const e = gain(0, g), o = C.createOscillator(); o.frequency.value = f * m; o.connect(e); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a, t + 0.006); e.gain.exponentialRampToValueAtTime(0.0004, t + len * d); o.start(t); o.stop(t + len + 0.05); os.push(o); });
    if (os[0]) os[0].onended = () => g.disconnect();
  }
  const LAYER = {
    sun(L) {
      const lo = L.loop('sun', L.out(0, 0.25)), hi = L.loop('sun', gain(0.55, L.out(-0.2, 0.4))), top = L.loop('sun', gain(0.28, L.out(0.25, 0.5))), grain = filt('bandpass', 520, 0.5, L.out(0, 0.3)), g = gain(0.10, grain); L.noise(g); L.osc('sine', 0.13, gain(0.05, g.gain));
      return (t, w) => { const r = clamp(w.sunRate || 1, 0.22, 3); set(lo.playbackRate, r, 0.5); set(hi.playbackRate, 2 * r, 0.5); set(top.playbackRate, 4 * r, 0.5); set(grain.frequency, 520 * Math.sqrt(r), 0.6); };
    },
    dwarf(L) {
      const lo = L.loop('sun', L.out(0, 0.4)); lo.playbackRate.value = 1.7; let next = 0; const f = filt('bandpass', 900, 0.8, L.out(-0.2, 0.7)), g = gain(0, f); L.noise(g);
      return (t) => { if (t > next) { next = t + ran(6, 12); g.gain.setTargetAtTime(0.30, t + 0.05, 0.05); g.gain.setTargetAtTime(0, t + 0.25, ran(0.6, 1.4)); f.frequency.setValueAtTime(2200, t); f.frequency.exponentialRampToValueAtTime(420, t + 3); } };      // a flare
    },
    earth(L, w0) {
      const o = L.out(0, 0.9), pg = gain(0.045, L.out(0, 0.6)), pad = filt('lowpass', 420, 0.5, pg), hiss = filt('bandpass', 480, 0.7, L.out(0, 0.3)), h = gain(0.09, hiss); L.noise(h); L.osc('sine', 0.08, gain(0.06, h.gain)); L.osc('sine', 0.055, gain(0.035, pg.gain));
      [[2, -4], [3, 3], [4, 6]].forEach(([m, c], i) => L.osc('triangle', w0.root * m, gain([1, 0.6, 0.35][i], pad), c)); let chorus = 0, bolt = 2;
      return (t) => {
        if (t > chorus) { chorus = t + ran(1.4, 3.6); const n = Math.floor(ran(3, 8)), base = ran(700, 1300), p = ran(-0.8, 0.8); for (let i = 0; i < n; i++) L.sweep(t + 0.05 + i * ran(0.09, 0.17), base * ran(0.9, 1.15), base * ran(1.35, 1.9), ran(0.10, 0.20), 0.075 * ran(0.5, 1), p, o); }      // dawn chorus: short rising calls
        if (t > bolt) { bolt = t + ran(5, 10); L.whistler(60, 6000, 520, 0.72, ran(0.08, 0.12), ran(-0.6, 0.6), o); }
      };
    },
    mercury(L) {
      const w1 = filt('bandpass', 1700, 0.6, L.out(0.2, 0.3)), g = gain(0.10, w1), hum = gain(0.05, L.out(0, 0.6)), am = gain(0.5, hum), o = L.out(0, 0.8); L.noise(g, 1.4); L.osc('sine', 0.31, gain(0.04, g.gain)); L.osc('triangle', 174.6, am); L.osc('sine', 262.3, am); L.osc('sine', 0.21, gain(0.5, am.gain)); let a = 0, b = 0;
      return (t) => { while (a < t + 0.1) { a = Math.max(a, t) + ran(0.03, 0.30); L.click(a, ran(1800, 4200), 0.09, ran(-0.9, 0.9), o); } if (t > b) { b = t + ran(2, 4.5); const n = Math.floor(ran(4, 9)), f = ran(1200, 1800); for (let i = 0; i < n; i++) L.sweep(t + 0.05 + i * 0.075, f, f * 1.5, 0.07, 0.08, ran(-0.5, 0.5), o); } };
    },
    venus(L) {
      const low = filt('lowpass', 230, 0.6, L.out(0, 0.25)), g = gain(0.2, low), mid = filt('bandpass', 390, 1.2, L.out(-0.3, 0.4)), m = gain(0.22, mid), deep = gain(0.09, L.out(0, 0.2)); L.noise(g, 0.7); L.noise(m, 0.8); L.osc('sine', 55, deep); L.osc('sine', 82.8, deep); L.osc('sine', 0.09, gain(0.15, m.gain)); const o = L.out(0.2, 0.9); let sw = 0, th = 4;
      return (t) => { if (t > sw) { const d = ran(4, 7); sw = t + d; const v = ran(0.10, 0.95); g.gain.setTargetAtTime(v * 0.42, t, d * 0.3); low.frequency.setTargetAtTime(160 + 170 * v, t, d * 0.3); mid.frequency.setTargetAtTime(ran(300, 520), t, d * 0.4); } if (t > th) { th = t + ran(8, 14); L.gust(t + 0.05, 420, 70, 0.10, 3.4, 0.9, ran(-0.6, 0.6), o); } };
    },
    mars(L) {
      const low = filt('lowpass', 420, 0.7, L.out(0, 0.12)), g = gain(0.10, low), whistle = filt('bandpass', 540, 3.5, L.out(0.35, 0.3)), h = gain(0.10, whistle), o = L.out(0, 0.15); L.noise(g, 1); L.noise(h, 1.2); let sw = 0, a = 0;
      return (t) => { if (t > sw) { const d = ran(1.6, 4); sw = t + d; const v = Math.pow(ran(0.2, 1), 2); g.gain.setTargetAtTime(v * 0.42, t, d * 0.28); h.gain.setTargetAtTime(v * 0.55, t, d * 0.3); low.frequency.setTargetAtTime(240 + 330 * v, t, d * 0.35); whistle.frequency.setTargetAtTime(380 + 420 * v, t, d * 0.4); } while (a < t + 0.1) { a = Math.max(a, t) + ran(0.05, 0.6); L.click(a, ran(700, 1500), 0.08, ran(-0.7, 0.7), o); } };      // grains of dust on the microphone
    },
    jupiter(L) {
      const sf = filt('bandpass', 700, 0.55, L.out(-0.15, 0.5)), surf = gain(0, sf), sf2 = filt('bandpass', 1100, 0.6, L.out(0.45, 0.5)), surf2 = gain(0, sf2), deep = filt('lowpass', 210, 0.8, L.out(0, 0.3)), d1 = gain(0.10, deep), o = L.out(0, 0.6); L.noise(surf); L.noise(surf2, 1.2); L.osc('sawtooth', 55, d1); L.osc('sawtooth', 82.7, gain(0.7, d1)); L.noise(gain(0.12, deep), 0.6); const at = [0, 1.8]; let pop = 1.5, bolt = 5;
      const wave = (g, f, t, base) => { const r = ran(0.7, 1.6), v = ran(0.45, 1.0); g.gain.setTargetAtTime(v, t, r * 0.5); g.gain.setTargetAtTime(0.03, t + r, ran(0.7, 1.4)); f.frequency.setTargetAtTime(base * 1.5, t, r * 0.5); f.frequency.setTargetAtTime(base * 0.7, t + r, 1.2); return t + r + ran(1.8, 3.4); };
      return (t) => { if (t > at[0]) at[0] = wave(surf, sf, t, 620); if (t > at[1]) at[1] = wave(surf2, sf2, t, 950); if (t > pop) { pop = t + ran(2.4, 5.5); const n = Math.floor(ran(6, 18)); let q = t + 0.05; const p = ran(-0.6, 0.6); for (let i = 0; i < n; i++) { q += ran(0.025, 0.10); L.sweep(q, ran(1700, 2700), ran(700, 1000), 0.045, 0.14, p + ran(-0.2, 0.2), o); } } if (t > bolt) { bolt = t + ran(7, 13); L.whistler(46, 5200, 420, 0.6, 0.15, ran(-0.7, 0.7), o); } };
    },
    saturn(L) {
      const v = [-0.7, 0.5, -0.25, 0.75, 0].map((p, i) => { const g = gain(0, L.out(p, 0.9)), a = L.osc('sine', 400, g), b = L.osc('triangle', 800, gain(0.13, g)); L.osc('sine', 3.1 + i * 0.7, gain(9, a.detune)); return { g, a, b, f: ran(280, 900), next: i * 0.9 }; }), dust = L.out(0, 0.8); let gr = 0;
      return (t) => {
        v.forEach((x) => { if (t < x.next) return; const d = ran(1.8, 4.6), f = clamp(x.f * Math.pow(2, ran(-1.1, 1.1)), 230, 1250), hush = rnd() > 0.35; [[x.a, 1], [x.b, 2.003]].forEach(([o, m]) => { o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(x.f * m, t); o.frequency.exponentialRampToValueAtTime(f * m, t + d); }); x.g.gain.setTargetAtTime(hush ? 0.004 : ran(0.045, 0.085) * Math.pow(500 / f, 0.35), t, d * 0.28); x.f = f; x.next = t + d; });
        while (gr < t + 0.1) { gr = Math.max(gr, t) + ran(0.08, 0.5); L.click(gr, ran(3200, 6400), 0.020, ran(-1, 1), dust); }           // the rings, ice on ice
      };
    },
    uranus(L) {
      const turn = pan(0, L.out(0, 0.7)), a = gain(0.055, turn), band2 = filt('bandpass', 392, 7, gain(0.8, turn)), o = L.out(0, 0.9); if (turn.pan) L.osc('sine', 0.061, gain(0.8, turn.pan)); L.osc('sine', 196, a); L.osc('sine', 196.9, a); L.osc('sine', 294.4, gain(0.35, a)); L.noise(band2); L.osc('sine', 0.05, gain(120, band2.frequency)); L.osc('sine', 0.17, gain(0.05, a.gain)); let next = 1;
      return (t) => { if (t > next) { next = t + ran(2.2, 4.8); const f = one([392, 441, 523, 588]), g = gain(0, pan(ran(-0.6, 0.6), o)), q = C.createOscillator(), am = C.createOscillator(), d = ran(1.2, 2.4); q.frequency.setValueAtTime(f * 1.05, t); q.frequency.exponentialRampToValueAtTime(f * 0.96, t + d); am.frequency.value = 8.5; const k = gain(0.5, g); q.connect(k); am.connect(gain(0.4, k.gain)); g.gain.setTargetAtTime(0.10, t, d * 0.2); g.gain.setTargetAtTime(0, t + d * 0.55, d * 0.13); q.start(t); am.start(t); q.stop(t + d + 0.5); am.stop(t + d + 0.5); q.onended = () => g.disconnect(); } };
    },
    neptune(L) {
      const b1 = filt('bandpass', 520, 8, L.out(-0.35, 0.55)), g1 = gain(0.55, b1), b2 = filt('bandpass', 1150, 13, L.out(0.5, 0.7)), g2 = gain(0.30, b2), low = filt('lowpass', 190, 0.7, L.out(0, 0.2)), g3 = gain(0.16, low), o = L.out(0, 1); L.noise(g1); L.noise(g2, 1.1); L.noise(g3, 0.6); let sw = 0, bolt = 3;
      return (t) => { if (t > sw) { const d = ran(1.6, 3.8), v = ran(0, 1); sw = t + d; b1.frequency.setTargetAtTime(330 + 520 * v, t, d * 0.4); b2.frequency.setTargetAtTime(800 + 900 * v, t, d * 0.45); g1.gain.setTargetAtTime(0.20 + 1.1 * v * v, t, d * 0.35); g2.gain.setTargetAtTime(0.10 + 1.0 * v * v, t, d * 0.35); } if (t > bolt) { bolt = t + ran(10, 16); L.whistler(26000, 12000, 6100, 0.11, 0.09, ran(-0.5, 0.5), o, 9); } };
    },
    galaxy(L, w0) {
      const h = filt('bandpass', 1420, 0.5, L.out(0, 0.4)), g = gain(0.055, h), low = filt('lowpass', 420, 0.5, L.out(0, 0.5)), p = gain(0.075, low); L.noise(g, 1.3); L.osc('sine', 0.06, gain(0.03, g.gain)); L.osc('triangle', w0.root, p, -4); L.osc('triangle', w0.root * 1.5, gain(0.7, p), 3); L.osc('triangle', w0.root * 2, gain(0.8, p), 5); L.osc('triangle', w0.root * 3, gain(0.5, p), -4); L.osc('sine', 0.05, gain(0.04, p.gain)); return L.stars(2.4, 0.11, () => 1);
    },
    cosmos(L, w0) { const h = filt('bandpass', 900, 0.4, L.out(0, 0.4)), g = gain(0.045, h), low = filt('lowpass', 420, 0.5, L.out(0, 0.5)), p = gain(0.055, low); L.noise(g); L.osc('triangle', w0.root, p, -3); L.osc('triangle', w0.root * 2, gain(0.9, p), 4); L.osc('triangle', w0.root * 3, gain(0.5, p), -5); L.osc('sine', 0.07, gain(0.03, p.gain)); return L.stars(1.1, 0.13, () => 1); },
    far(L, w0) {                                                                                                                    // the farther the light has come, the lower and dimmer it sounds
      const h = filt('bandpass', 2000, 0.6, L.out(0, 0.5)), g = gain(0.075, h), low = filt('lowpass', 420, 0.5, L.out(0, 0.5)), p = gain(0.075, low); let z = 0; L.noise(g); L.osc('triangle', w0.root, p); L.osc('triangle', w0.root * 3, gain(0.6, p), 5); const stars = L.stars(1.8, 0.14, () => 1 / (1 + 3 * z));
      return (t, w) => { z = clamp(w.level || 0, 0, 1); set(h.frequency, 2300 * Math.pow(0.14, z), 1); stars(t, w); };
    },
    hole(L) {
      const spots = [0, Math.PI * 0.8].map((ph) => { const out = L.out(0, 0.35), P = C.createStereoPanner ? C.createStereoPanner() : gain(1); P.connect(out); const g = gain(0, P), f = filt('bandpass', 380, 1.7, g), f2 = filt('bandpass', 1500, 2.2, gain(0.25, g)); L.noise(f); L.noise(f2, 1.3); return { ph, g, f, f2, P }; });
      const d = gain(0.20, filt('lowpass', 260, 0.6, L.out(0, 0.5))); L.osc('sawtooth', 58.27, gain(0.8, d)); L.osc('sawtooth', 58.6, gain(0.8, d)); L.osc('triangle', 116.9, gain(0.5, d)); L.osc('sine', 0.11, gain(0.07, d.gain));      // B flat, the note of the Perseus cluster's black hole, 57 octaves up
      return (t, w) => { const T = w.shot === 'ton618' ? 6.5 : 2.9, beta = 0.42, gam = 1 / Math.sqrt(1 - beta * beta); spots.forEach((s, i) => { const a = TAU * t / (T * (i ? 1.31 : 1)) + s.ph, D = 1 / (gam * (1 - beta * Math.cos(a))); set(s.g.gain, 0.30 * Math.pow(D, 2.2) * (i ? 0.6 : 1), 0.05); set(s.f.frequency, 360 * D, 0.05); set(s.f2.frequency, 1400 * D, 0.05); if (s.P.pan) set(s.P.pan, 0.85 * Math.sin(a), 0.05); }); };
    },
    grav(L, w0) {
      const a = gain(0.14, L.out(0, 0.3)), b = filt('bandpass', 330, 7, L.out(0, 0.7)), n = gain(1.3, b); L.osc('sine', w0.root, a); L.osc('sine', w0.root * 1.007, a); L.osc('triangle', w0.root * 2.004, gain(0.7, a)); L.osc('triangle', w0.root * 4.01, gain(0.22, a)); L.osc('sine', 0.13, gain(0.07, a.gain)); L.noise(n, 0.8); L.osc('sine', 0.083, gain(150, b.frequency)); return () => {};
    },
    three(L) {
      const v = [0, 1, 2].map((i) => { const out = L.out(0, 0.5), P = C.createStereoPanner ? C.createStereoPanner() : gain(1); P.connect(out); const g = gain(0, P), f = filt('lowpass', 700, 1.5, g); return { P, g, f, a: L.osc('sawtooth', 70, f, -5), b: L.osc('triangle', 140, gain(0.6, f), 6) }; });
      return (t, w) => (w.bodies || []).forEach(([x, speed, m], i) => { const q = v[i], f = [58, 77, 103][i] * (1 + clamp(speed / 26, 0, 2.2)); set(q.a.frequency, f, 0.08); set(q.b.frequency, f * 2.003, 0.08); set(q.f.frequency, 220 + 60 * speed, 0.1); set(q.g.gain, 0.055 + 0.16 * clamp(speed / 24, 0, 1), 0.12); if (q.P.pan) set(q.P.pan, clamp(x, -0.9, 0.9), 0.1); });
    },
    decay(L) {
      const o = L.out(0, 0.45), glow = filt('lowpass', 520, 0.5, L.out(0, 0.6)), g = gain(0, glow); L.noise(g); let a = 0;
      return (t) => { const age = lastBoom ? t - boomAt : 1e9, rate = age < 45 ? Math.min(34, 46 * Math.pow(Math.max(age, 0.3) + 0.4, -1.3)) : 0; set(g.gain, rate ? 0.22 * Math.pow(rate / 34, 0.5) : 0, 0.4); if (rate > 0.25) while (a < t + 0.1) { a = Math.max(a, t) - Math.log(ran(0.02, 1)) / rate; L.click(a, ran(900, 5200), ran(0.03, 0.12), ran(-0.9, 0.9), o); } };
    },
    field(L, w0) { const b = filt('bandpass', 620, 3, L.out(0, 0.6)), n = gain(0.24, b), d = filt('lowpass', 520, 0.6, L.out(0, 0.5)), g = gain(0.15, d); L.noise(n); L.osc('sine', 0.10, gain(260, b.frequency)); L.osc('sawtooth', w0.root, g, -4); L.osc('sawtooth', w0.root * 1.5, gain(0.6, g), 5); L.osc('sine', 0.17, gain(200, d.frequency)); return () => {}; },
    comet(L) {
      const song = gain(0, L.out(-0.1, 0.8)), purr = gain(0.5, song), a = L.osc('sine', 450, purr), b = L.osc('triangle', 452, gain(0.35, purr)), am = L.osc('sawtooth', 7, gain(0.45, purr.gain)), ion = filt('bandpass', 2300, 0.7, L.out(0.3, 0.4)), g = gain(0, ion), dust = filt('bandpass', 700, 0.6, L.out(-0.4, 0.4)), h = gain(0, dust); L.noise(g, 1.4); L.noise(h); let next = 0;
      return (t, w) => { const k = clamp(w.level === undefined ? 0.5 : w.level, 0, 1); if (t > next) { next = t + ran(0.25, 0.9); const f = ran(400, 500); a.frequency.setTargetAtTime(f, t, 0.12); b.frequency.setTargetAtTime(f * 1.004, t, 0.12); am.frequency.setTargetAtTime(ran(5, 10), t, 0.2); } set(song.gain, 0.16 + 0.16 * k, 0.5); set(g.gain, 0.02 + 0.16 * k, 0.6); set(h.gain, 0.05 + 0.20 * k, 0.6); };
    },
    voyager(L) {
      const o = L.out(0.25, 0.7), wind = filt('bandpass', 560, 0.6, L.out(0, 0.3)), g = gain(0.11, wind); L.noise(g); L.osc('sine', 0.10, gain(0.06, g.gain)); L.osc('sine', 0.07, gain(220, wind.frequency)); let next = 1, n = 0.055;
      return (t) => { if (t > next) { const d = ran(1.6, 3.2), f = 8980 * Math.sqrt(n); next = t + d + ran(0.6, 2.2); n = n > 0.105 ? 0.055 : n + ran(0.004, 0.011); L.sweep(t + 0.05, f, f * 1.025, d, 0.032, ran(-0.3, 0.6), o, true); L.sweep(t + 0.05, f / 4, f * 1.025 / 4, d, 0.075, ran(-0.3, 0.6), o, true); } };        // the plasma note as it is, and two octaves under it for company
    },
    night(L) {
      const w1 = filt('lowpass', 380, 0.6, L.out(0, 0.2)), g = gain(0.12, w1), o = L.out(0, 0.35); L.noise(g); L.osc('sine', 0.07, gain(0.08, g.gain)); const cr = [[4250, -0.6, 0.62], [4620, 0.7, 0.71]].map(([f, p, every]) => ({ f, p, every, next: ran(0, 1), rest: 0 }));
      return (t) => cr.forEach((c) => { while (c.next < t + 0.12) { c.next = Math.max(c.next, t); if (rnd() > 0.8) c.next += ran(1.5, 4); for (let i = 0; i < 3; i++) L.sweep(c.next + 0.02 + i * 0.042, c.f, c.f * 0.985, 0.028, 0.035, c.p, o); c.next += c.every * ran(0.97, 1.03); } });
    },
  };
  function build(id, w) {
    // Keep reflections wide while the direct planetary voice follows the image.
    const seat = BODY.includes(id) && id !== 'sun' ? pan(0, Z.dry) : Z.dry;
    const g = gain(0, seat), gw = gain(0, Z.wet), src = [], keep = (s) => { src.push(s); return s; }, L = {
      out(p, send) { const n = gain(1), q = pan(p, g); n.connect(q); n.connect(gain(send, gw)); return n; },
      osc: (type, f, to, ct) => keep(osc(type, f, to, ct)), loop(k, to, rate) { const n = C.createBufferSource(); n.buffer = sample(k); n.loop = true; n.playbackRate.value = rate || 1; n.connect(to); n.start(0, ran(0, 5)); return keep(n); }, noise: (to, rate) => L.loop('noise', to, rate),
      sweep(t, f0, f1, d, vol, p, to, slow) { const o = C.createOscillator(), e = gain(0, pan(p, to)); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(vol, t + d * (slow ? 0.4 : 0.25)); e.gain.linearRampToValueAtTime(0, t + d); o.connect(e); o.start(t); o.stop(t + d + 0.02); o.onended = () => e.disconnect(); },
      click(t, f, vol, p, to) { const o = C.createOscillator(), e = gain(0, pan(p, to)); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.014); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(vol, t + 0.001); e.gain.exponentialRampToValueAtTime(0.0002, t + 0.020); o.connect(e); o.start(t); o.stop(t + 0.024); o.onended = () => e.disconnect(); },
      whistler(D, hi, lo, shift, vol, p, to, dur) { const W = whistle(D, hi, lo, 64), d = dur || W.len, t = C.currentTime + 0.05, o = C.createOscillator(), o2 = C.createOscillator(), e = gain(0, pan(p, to)); o.frequency.setValueCurveAtTime(W.f.map((x) => x * shift), t, d); o2.frequency.setValueCurveAtTime(W.f.map((x) => x * shift * 1.006), t, d); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(vol, t + d * 0.15); e.gain.linearRampToValueAtTime(vol * 0.7, t + d * 0.6); e.gain.linearRampToValueAtTime(0, t + d); [o, o2].forEach((x, i) => { x.connect(i ? gain(0.6, e) : e); x.start(t); x.stop(t + d + 0.02); }); o.onended = () => e.disconnect(); },
      gust(t, f0, f1, up, d, vol, p, to) { const s = C.createBufferSource(), e = gain(0, pan(p, to)), f = filt('lowpass', f0, 0.5, e); s.buffer = sample('noise'); f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(vol, t + up); e.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f); s.start(t, ran(0, 2)); s.stop(t + d + 0.05); s.onended = () => e.disconnect(); },
      /* stars: soft glassy notes of the scene's maqam, far apart in place and in pitch */
      stars(rate, vol, shift) { const o = L.out(0, 1.2); let a = 0; return (t, w2) => { while (a < t + 0.12) { a = Math.max(a, t) - Math.log(ran(0.05, 1)) / rate; const d = one([0, 2, 4, 6, 7, 9, 11, 14]), f = w2.root * 8 * st(degree(w2.mq, d)) * shift(); bell(f, vol * ran(0.35, 1) * Math.pow(700 / Math.max(f, 300), 0.4), ran(-0.95, 0.95), ran(2, 4), a + 0.02, o); } }; },
    };
    const step = LAYER[id](L, w); return { g, gw, seat, step, off: 0, end() { if (seat !== Z.dry) seat.disconnect(); src.forEach((s) => { try { s.stop(); } catch (e) { /* over */ } }); g.disconnect(); gw.disconnect(); } };
  }
  /* so that every sound sits at a similar loudness (measured, tools/test_sound.html) */
  const TRIM = { sun: 0.24, dwarf: 0.34, earth: 1.1, mercury: 1.6, venus: 0.5, mars: 1, jupiter: 0.6, saturn: 1, uranus: 0.62, neptune: 1.1, galaxy: 0.85, cosmos: 1, far: 1, hole: 0.8, grav: 0.8, three: 0.8, decay: 1, field: 0.8, comet: 1, voyager: 1.5, night: 0.9 };
  const live = {}; let main = '';
  function voicesOfSpace(t, w, on) {
    const want = on ? (SPACE[w.shot] || SPACE.vortex)(w) : {}; let best = 0; main = '';
    Object.entries(want).forEach(([id, v]) => { if (v > best && !(id === 'decay' && !lastBoom)) { best = v; main = id; } if (!live[id] && v > 0.01 && sample('noise') && (!/sun|dwarf/.test(id) || sample('sun'))) live[id] = build(id, w); });
    Object.entries(live).forEach(([id, L]) => {
      if (L.seat.pan) {
        const x = w.planet && BODY[w.planet.i] === id ? w.planet.pan || 0 : 0;
        set(L.seat.pan, clamp(x, -0.8, 0.8), 0.14);
      }
      const v = (want[id] || 0) * TRIM[id] * w.f; set(L.g.gain, v, 0.7); set(L.gw.gain, v, 0.7); if (v > 0.003) { L.off = 0; L.step(t, w); } else if (!L.off) L.off = t; else if (t - L.off > 5) { L.end(); delete live[id]; } });
  }
  /* the inspiral and the fast pulsar */
  const chG = gain(0, Z.both(0.35)), ch1 = osc('sine', 40, chG), ch2 = osc('triangle', 80, gain(0.22, chG)), toG = gain(0, Z.both(0.2)), toO = osc('triangle', 716, filt('lowpass', 1500, 0.5, toG));
  function tick(t, p, slow) {                                             // one turn of a pulsar: a short knock with a little body, and the beam going by
    const o = C.createOscillator(), e = gain(0, pan(p, ticks)); o.type = 'triangle'; o.frequency.setValueAtTime(1150, t); o.frequency.exponentialRampToValueAtTime(210, t + 0.022);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(0.34, t + 0.002); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.045); o.connect(e); o.start(t); o.stop(t + 0.06); o.onended = () => e.disconnect();
    if (slow && sample('noise')) { const s = C.createBufferSource(), P = pan(-p * 2, ticks), g = gain(0, P), f = filt('bandpass', 500, 1.2, g); s.buffer = sample('noise'); s.connect(f); f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(1500, t + 0.16); f.frequency.exponentialRampToValueAtTime(380, t + 0.42); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.28, t + 0.15); g.gain.linearRampToValueAtTime(0, t + 0.42); if (P.pan) { P.pan.setValueAtTime(clamp(-p * 2, -1, 1), t); P.pan.linearRampToValueAtTime(clamp(p * 2, -1, 1), t + 0.42); } s.start(t, ran(0, 5)); s.stop(t + 0.45); s.onended = () => g.disconnect(); }
  }
  function boom() {
    const t = C.currentTime + 0.01, o = C.createOscillator(), e = gain(0, booms); o.frequency.setValueAtTime(82, t); o.frequency.exponentialRampToValueAtTime(30, t + 2.4);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(0.42, t + 0.05); e.gain.exponentialRampToValueAtTime(0.0001, t + 4); o.connect(e); o.start(t); o.stop(t + 4.1); o.onended = () => e.disconnect(); if (!sample('noise')) return;
    const s = C.createBufferSource(), m = gain(0, booms), f = filt('lowpass', 1800, 0.4, m); s.buffer = sample('noise'); f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(110, t + 2.8);
    m.gain.setValueAtTime(0.0001, t); m.gain.exponentialRampToValueAtTime(0.62, t + 0.07); m.gain.exponentialRampToValueAtTime(0.0001, t + 3.4); s.connect(f); s.start(t); s.stop(t + 3.5); s.onended = () => m.disconnect();
  }

  /* ═════════ what is playing now ═════════ */
  let cur = null, nextTick = 0, hand = 1, lastCue = 0, lastBoom = 0, boomAt = 0, turns = null, count = new Array(8).fill(0), lastBell = 0, was = 0, turn = 0, nextTurn = 0, airs = 0;
  /* w: { shot, fade 0…1, live, music, space, tick, chirp, boom, cueN, cue, notes, phases, planet: { i, pan }, sun, sunRate, level, bodies } */
  A.step = (w) => {
    if (Q.hand) Q.now();
    if (!airs && sample('noise')) { airs = 1; [[nBand, 1], [nHigh, 1.3]].forEach(([to, r]) => { const n = C.createBufferSource(); n.buffer = sample('noise'); n.loop = true; n.playbackRate.value = r; n.connect(to); n.start(); }); }
    if (!M.room()) Z.room();                                         // one at a time: preparing a room takes a moment
    const t = C.currentTime, id = SCN[w.shot] ? w.shot : 'vortex', p = SCN[id], f = w.fade, alive = !!w.live, music = w.music !== false, space = w.space !== false, set0 = p.mq === 'saba' ? DRONE_SABA : DRONE;
    if (id !== cur) { cur = id; turn = 0; suite = Math.floor(ran(0, p.suite.length)); chord(set0[0], p.root, true); nextTurn = t + 13; turns = null; restart(t); }
    M.fade(music && alive ? 1 : 0, t, hp); Z.fade(space && alive ? (music ? 0.50 : 0.95) : 0, t, thin);                       // together, the music leads
    set(padBus.gain, p.pad * (0.25 + 0.75 * f) * 0.40, 0.9); set(tone.frequency, p.bright, 1.5);
    holders.forEach((h) => h.rest(t)); const idle = layers[layer ^ 1]; if (idle.on && t - idle.off > 9) { idle.g.disconnect(); idle.on = false; }
    // the music. It waits while the visitor has paused, and takes the sentence up again from its beginning
    const tuneful = !p.solo || !space, on = alive && music && tuneful && sample('oud3') && sample('s1'); set(band.gain, on ? p.level * f : 0, 0.22); set(bandWet.gain, on ? p.level * f : 0, 0.22);
    if (on) {
      if (!was || nextT < t - 1) { const again = was === 0 && plan.length; restart(t); nextT = t + (again ? 0.3 : 0.8); }
      if (t > nextT - 0.4) sentence(Math.max(nextT, t + 0.05), p);
      while (book.length && book[0][0] < t + 0.32) { const [at, fn] = book.shift(); fn(Math.max(at, t + 0.004)); }
      if (voices.length > 60) voices = voices.filter((v) => v[1] > t);
    } else {
      if (was) restart(t);
      if (!tuneful && t >= nextTurn) { turn = (turn + 1) % set0.length; chord(set0[turn], p.root, false); nextTurn = t + 13; }
    }
    was = on ? 1 : 0;
    if (w.cueN !== undefined && w.cueN !== lastCue) { const first = lastCue === 0 && w.cueN > 1; lastCue = w.cueN; if (on && !first) flourish(p, w.cue === 'open'); }
    // the sounds of space
    if (w.boom > lastBoom) { lastBoom = w.boom; boomAt = t; if (alive && space) boom(); }
    voicesOfSpace(t, { ...w, shot: id, root: p.root, mq: p.mq, f }, alive && space);
    const ring = alive && space && f > 0.5;
    if (w.phases && SOLAR[id]) {
      const now = w.phases.slice();
      if (turns) now.forEach((a, i) => { if (a < turns[i] - 3 && ring) { count[i]++; const skip = [6, 3, 2, 1, 1, 1, 1, 1][i]; if (count[i] % skip === 0 && t - lastBell > 0.55) { lastBell = t; bell(p.root * 8 * st(planetNote(i, p.mq)), 0.085 * SOLAR[id], (i - 3.5) / 5, i > 3 ? 6 : 4); } } });
      turns = now;
    } else turns = null;
    if (w.notes && w.notes.length) { if (alive && space && f > 0.4) w.notes.slice(0, 4).forEach((n) => bell(n[0], 0.24 * n[2], n[1], 4.5)); w.notes.length = 0; }      // notes a scene asks for: [hertz, pan, level]
    const hz = w.tick || 0; set(toG.gain, hz > 60 && alive ? 0.07 * f : 0, 0.1); if (hz > 60) set(toO.frequency, hz, 0.05);
    if (hz > 0 && hz <= 60 && ring) { if (nextTick < t) nextTick = t + 0.02; while (nextTick < t + 0.15) { tick(nextTick, 0.35 * hand, hz < 3); hand = -hand; nextTick += 1 / hz; } }
    // inspiral: louder as it climbs, as the waves are
    const c = w.chirp || 0, F = chirpHz(c), fall = F > 300 ? Math.pow(300 / F, 0.7) : 1; set(chG.gain, c > 0 && alive ? Math.min(0.06 + 0.32 * Math.pow(F / 300, 2 / 3), 0.34) * fall * f : 0, 0.07); if (c > 0) { set(ch1.frequency, F, 0.03); set(ch2.frequency, F * 2, 0.03); }
  };
  /* what is being heard, in words: { music: [ar, en], space: [ar, en] } */
  A.now = () => { const p = SCN[cur]; if (!p) return {}; return { music: was && playing ? [`مقام ${NAME[p.mq][0]}، ${NAME[playing.iqa][0]}`, `maqam ${NAME[p.mq][1]}, ${NAME[playing.iqa][1]}`] : null, space: cur === 'odyssey' && BODY.includes(main) && main !== 'sun' ? ['عالم متخيَّل، بصوت أقرب كوكب يشبهه', 'an imagined world, with the voice of the planet most like it'] : HEARD[main] || null }; };
  A.lim = lim; A.ready = () => Q.names.every((n) => Q.made[n]); A.prepare = () => { while (Q.now()); };
  A.tap = (to) => { band.gain.value = 1; band.gain._v = 1; band.connect(to); };       // the players alone, for measuring
  A.bell = bell; A.boom = boom; A.oud = oud; A.qanun = qanun; A.ney = ney; A.kaman = kaman; A.choir = choir; A.bass = bass; A.layers = () => Object.keys(live);
  return A;
}
// Observatory cues. One short-lived bus per demonstration. Cancel the bus
// as well as the scheduled oscillators when the visitor changes the date.
function signal(C, output, options) {
  const bus = C.createGain(), start = C.currentTime + 0.025, voices = [];
  bus.gain.value = 0.14;
  bus.connect(output);
  function sweep(delay, length, from, to, position, level) {
    const t = start + delay, end = t + length;
    const src = C.createOscillator(), env = C.createGain();
    const pan = C.createStereoPanner ? C.createStereoPanner() : null;
    src.frequency.setValueAtTime(from, t);
    src.frequency.exponentialRampToValueAtTime(to, end);
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(level,t+Math.min(0.035,length/5));
    env.gain.setValueAtTime(level,end-length*0.35);
    env.gain.exponentialRampToValueAtTime(0.0001,end);
    src.connect(env);
    if (pan) { pan.pan.value = position; env.connect(pan); pan.connect(bus); }
    else env.connect(bus);
    src.start(t); src.stop(end+0.01);
    voices.push(src);
  }
  if (options.audible) {
    sweep(0,1.15,440,440,0,0.83);
    sweep(1.4,1.15,options.audible,options.audible,0,0.83);
  } else {
    const [earth, planet] = options.pan;
    sweep(0,0.36,330,890,earth,0.75);
    sweep(options.relay,0.42,1170,780,planet,0.59);
    sweep(6,0.65,670,335,earth,0.7);
    sweep(6.12,0.63,670,335,earth,0.23);
  }
  voices[voices.length-1].onended = () => bus.disconnect();
  return () => {
    bus.gain.setTargetAtTime(0,C.currentTime,0.008);
    voices.forEach(v => v.stop(C.currentTime+0.05));
  };
}
window.OLX_SOUND = { signal, create, SCN, SPACE, HEARD, BODY, MAQAM, NAME, TUNE, FORM, SCORE, IQA, degree, planetNote, chirpHz, whistle };
})();
