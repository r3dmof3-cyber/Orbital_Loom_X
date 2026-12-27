/* Orbital Loom X — longer short stories
 * © 2026 Yousif Anwar Alkmali (يوسف أنور الكمالي) — MIT License
 *
 * Halley's comet with tails computed grain by grain · the star that weighs a black hole · the death of the Sun ·
 * the sky as a time machine · a simulated meeting with Andromeda. Uses the toolbox of shorts.js.
 */
(() => {
'use strict';
const O = window.OLX_STORIES, E = window.__olx, PH = window.OLX_PHYS;
if (!O || !O.kit.tools) return;
const { gl, program, use, P, v3, cam, sim, S, drawBody, mulPoint, mulDir, clamp, lerp } = E;
const { label, tx, stateBodies, stateGlow, corona, sprite, smooth, HDR, TAU } = O.kit;
const { lazy, win, num, px, line, strip, seg, ring, drawLines, dot, drawDots, ground, fit, orbit, mixCam, starCol, body, sunBall, css, GOLD, SKY, D, UP, W } = O.kit.tools;
const PL = E.PLANETS;
const glow = () => { stateGlow(); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); };
const rot = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), e = v3.cross(k, v), q = v3.dot(k, v) * (1 - c); return [v[0] * c + e[0] * s + k[0] * q, v[1] * c + e[1] * s + k[1] * q, v[2] * c + e[2] * s + k[2] * q]; };
const cut = (x, w) => x.b === w;

/* ═════════ 6 · Halley's comet ═════════ */
{
  const H = PH.HALLEY, NEXT = H.nextPeri, DAY = 864e5, GMd = 0.01720209895 ** 2;                       // AU³/day²
  const wrap = (x, y) => W(PH.planeToEcl(x, y, H.w, H.I, H.node)), days = () => (Date.now() - NEXT) / DAY;
  const Eof = (d) => PH.halley(d).E, dOf = (e) => (e - H.e * Math.sin(e)) / H.n, N = v3.norm(v3.cross(wrap(1, 0), wrap(0, 1)));
  const PATH = Array.from({ length: 401 }, (_, i) => { const e = i / 400 * TAU - Math.PI; return wrap(H.a * (Math.cos(e) - H.e), H.a * Math.sqrt(1 - H.e * H.e) * Math.sin(e)); });
  /* the dust tail as Finson and Probstein (1968) worked it out: every grain leaves the nucleus and then feels a Sun weakened by the
     push of light, by a share β that depends on its size. One curve per β, sampled by age; the sheet between them is the tail. */
  const NA = 40, NB = 15, AGE = 62, sheet = { d: 1e9, p: [], q: [] };
  function dust(d) {
    if (Math.abs(d - sheet.d) < 0.12) return sheet; sheet.d = d; sheet.p = []; sheet.q = [];
    for (let k = 0; k < NB; k++) {
      const beta = 0.9 * Math.pow(k / (NB - 1), 1.7) + 0.004, mu = GMd * (1 - beta), row = [], qr = [];
      for (let j = 0; j < NA; j++) {
        const age = AGE * Math.pow(j / (NA - 1), 1.6), s = PH.halley(d - age); let X = s.x, Y = s.y, U = s.vx, V = s.vy; const n = Math.max(2, Math.ceil(age / 3.2)), h = age / n;
        const ax = (a, b) => { const r2 = a * a + b * b, f = -mu / (r2 * Math.sqrt(r2)); return [a * f, b * f]; };
        for (let i = 0; i < n && age > 0; i++) {                                                          // velocity Verlet
          const a = ax(X, Y), hx = U + a[0] * h / 2, hy = V + a[1] * h / 2; X += hx * h; Y += hy * h; const b = ax(X, Y); U = hx + b[0] * h / 2; V = hy + b[1] * h / 2;
        }
        const burst = 0.72 + 0.28 * Math.sin((d - age) * 1.7) * Math.sin((d - age) * 0.63 + 1);          // the nucleus turns: jets switch on and off, and leave bands in the tail
        row.push(wrap(X, Y)); qr.push(Math.min(1.4, Math.pow(1.1 / s.r, 2.4)) * burst * Math.exp(-2.1 * age / AGE) * Math.sin(Math.PI * Math.pow((k + 0.35) / NB, 0.62)));
      }
      sheet.p.push(row); sheet.q.push(qr);
    }
    return sheet;
  }
  const act = (r) => clamp((3.2 - r) / 2.2, 0, 1) ** 1.5;                                                 // ice wakes up inside about three astronomical units
  function drawComet(d, k, x) {
    const s = PH.halley(d), p = wrap(s.x, s.y), a = act(s.r), out = v3.norm(p), vel = wrap(s.vx, s.vy), vk = v3.mul(vel, PH.AU_KM / PH.DAY_S);
    if (a > 0.004) {
      const T = dust(d);
      for (let q = 0; q < NB - 1; q++) {
        const near = (pt) => 1 / (0.35 + v3.len(v3.sub(pt, p)) / 0.16);
        strip(T.p[q], T.p[q + 1], (j) => { const g = 0.46 * a * T.q[q][j] * near(T.p[q][j]) * Math.min(1, j / 2); return [1.0 * g, 0.74 * g, 0.42 * g]; },
          (j) => { const g = 0.46 * a * T.q[q + 1][j] * near(T.p[q + 1][j]) * Math.min(1, j / 2); return [1.0 * g, 0.74 * g, 0.42 * g]; });
      }
      const ion = v3.norm(v3.sub(v3.mul(out, 400), vk)), e1 = v3.norm(v3.cross(ion, N)), e2 = v3.cross(ion, e1), L = 0.95 * a;      // gas is carried off by the solar wind at 400 km/s: almost straight away from the Sun
      for (let i = 0; i < 20; i++) {
        const an = i * 2.4, sp = 0.052 * Math.sqrt((i + 0.5) / 20), pts = [];
        for (let j = 0; j <= 36; j++) { const f = j / 36, l = L * f * (0.75 + 0.25 * Math.sin(i * 1.9)), w = f * 0.010 * Math.sin(f * 13 - x.t * 1.7 + i * 1.1); pts.push(v3.add(p, v3.add(v3.mul(ion, l), v3.add(v3.mul(e1, l * sp * Math.cos(an) + w), v3.mul(e2, l * sp * Math.sin(an) + w * 0.6))))); }
        line(pts, [0.34, 0.60, 1.0], 2.3, 0.115 * a, { alpha: (f) => (1 - f) ** 1.3 * (0.75 + 0.25 * Math.sin(f * 24 - x.t * 3 + i)) });
      }
    }
    return { p, r: s.r, v: s.v, a, out, k };
  }
  function when(x) {
    const T0 = days(); if (x.b === 0) return T0;
    if (x.b === 1) return dOf(lerp(Eof(T0), Eof(-46), smooth((x.u - 0.04) / 0.92)));
    if (x.b === 2) return lerp(-34, -11, x.u); if (x.b === 3) return lerp(-13, 42, smooth(x.u) * 0.7 + x.u * 0.3); return 9 + x.s * 0.12;
  }
  const until = () => { const now = new Date(), a = new Date(NEXT); let y = a.getUTCFullYear() - now.getUTCFullYear(), t = Date.UTC(now.getUTCFullYear() + y, now.getUTCMonth(), now.getUTCDate()); if (t > NEXT) t = Date.UTC(now.getUTCFullYear() + --y, now.getUTCMonth(), now.getUTCDate()); return { y, d: Math.round((NEXT - t) / DAY) }; };
  O.add('comet', {
    q: ['متى يعود مذنب هالي؟', 'When will Halley’s Comet return?'], kind: 'film', sky: (x) => (x.b === 4 ? 0.6 : 0.35), neb: (x) => (x.b === 4 ? 0.15 : 0.45),
    beats: [
      { s: 9, ar: 'في ديسمبر 2023 بلغ مذنب هالي أبعد نقطة في رحلته، وراء نبتون، ثم *استدار عائدًا إلينا*.', en: 'In December 2023 Halley’s Comet reached the far end of its journey, beyond Neptune, and *turned back toward us*.' },
      { s: 11, ar: 'كلما اقترب من الشمس تسارع: من أقل من كيلومتر في الثانية إلى *54 كيلومترًا في الثانية*.', en: 'The closer it falls the faster it goes: from under one kilometre per second to *54 kilometres per second*.' },
      { s: 11, ar: 'توقظ الحرارة جليده فيولد *ذيلان*: غبار ذهبي منحنٍ، وغاز أزرق تدفعه الرياح الشمسية.', en: 'Heat wakes its ice and *two tails* are born: a curve of golden dust, and blue gas driven by the solar wind.' },
      { s: 11, ar: 'والذيل لا يتبع المذنب دائمًا، بل يهرب من الشمس. لذلك يغادرها المذنب *وذيله أمامه*.', en: 'A tail does not follow its comet: it flees the Sun. So on the way out the comet travels *tail first*.' },
      { s: 10, ar: 'موعدنا معه في *28 يوليو 2061*. من رآه طفلًا عام 1986 قد يراه مرة ثانية.', en: 'Our appointment is on *28 July 2061*. Anyone who saw it as a child in 1986 may see it twice.' },
    ],
    cam(x) {
      const d = when(x), s = PH.halley(d), p = wrap(s.x, s.y), out = v3.norm(p), tall = E.isPortrait(), zoom = Math.exp(x.ease('_zoom', cam.zoom, 7));
      const face = (at, half, tilt, up, fov, far) => { const r = v3.norm(v3.cross(up, N)), dir = rot(v3.norm(v3.add(v3.mul(N, -Math.cos(tilt)), v3.mul(r, Math.sin(tilt)))), up, cam.uy), rr = v3.norm(v3.cross(up, dir)), dr = rot(dir, rr, -cam.up); const dist = fit(half[0], half[1], fov) * zoom; return { eye: v3.add(at, v3.mul(dr, dist)), target: at, up, fov: fov * D, dist, near: dist * 0.004, far: far || dist * 60 }; };
      const mid = wrap(-H.a * H.e * 1.02, 0), long = v3.norm(mid), across = v3.norm(v3.cross(N, long));
      if (x.b === 0) return mixCam(x, 'c', face(v3.mul(mid, 0.92), tall ? [13, 21] : [25, 13], 0.55, tall ? v3.mul(long, 1) : across, 40), 2.4);
      if (x.b === 1) { const R = Math.max(s.r * 0.62, 0.9); return mixCam(x, 'c', face(v3.mul(p, 0.5), tall ? [R * 0.62, R] : [R * 1.1, R * 0.62], 0.55, tall ? long : across, 40), 3.2); }
      if (x.b === 2) { const u = tall ? v3.norm(v3.add(out, v3.mul(v3.cross(N, out), 0.35))) : v3.norm(v3.add(v3.cross(N, out), v3.mul(out, 0.30))); return mixCam(x, 'c', face(v3.add(p, v3.mul(out, 0.30)), tall ? [0.24, 0.40] : [0.44, 0.24], 0.62, u, 38), 1.9); }
      if (x.b === 3) { const c = wrap(0.05, 0); return mixCam(x, 'c', face(c, tall ? [0.86, 1.02] : [1.45, 0.92], 0.42, tall ? long : across, 40), 1.9); }
      const u = v3.norm(v3.add(v3.mul(out, 0.94), v3.mul(v3.cross(N, out), tall ? -0.42 : -0.70)));                  // seen from a quiet place on the ground
      return mixCam(x, 'c', face(v3.sub(p, v3.mul(u, tall ? 0.085 : 0.10)), tall ? [0.26, 0.42] : [0.62, 0.36], 0.75, u, 46), 2.6);
    },
    draw(c, x) {
      const d = when(x), b = x.b, k = cam.dist; glow();
      const g = x.ease('ground', b === 4 ? 1 : 0, 2.6), solar = 1 - g, jd = PH.jdOf(NEXT) + d, C = drawComet(d, k, x); O.audio.level = C.a * (1 - 0.6 * g);
      if (solar > 0.02) {
        line(PATH, [0.62, 0.80, 1.0], 1.2, 0.30 * solar);
        const pts = [], eN = Eof(d), e0 = b < 2 ? Eof(days()) : eN - 0.55; for (let i = 0; i <= 160; i++) { const e = lerp(e0, eN, i / 160); pts.push(wrap(H.a * (Math.cos(e) - H.e), H.a * Math.sqrt(1 - H.e * H.e) * Math.sin(e))); } line(pts, [0.75, 0.9, 1.0], 2.2, 0.8 * solar, { fade: 1.2 });
        PL.forEach((p, i) => { const r = v3.len(PH.planetPos(i, jd)), vis = clamp((r / k - 0.05) / 0.06, 0, 1) * clamp((1.9 - r / k) / 0.4, 0, 1); if (vis > 0.02) line(PH.planetEllipse(i, jd, 160).map(W), p.col, 0.9, 0.24 * vis * solar); });
      }
      drawLines();
      sprite(C.p, Math.max(0.012 + 0.020 * C.a, k * (0.020 + 0.006 * C.a)), 0, [0.72, 1.0, 0.90], 0.55 + 0.35 * C.a); dot(C.p, [0.95, 1, 1], 15, 1.5); drawDots();
      if (solar > 0.3) {
        stateBodies(); sunBall([0, 0, 0], Math.max(0.022, k * 0.013));
        PL.forEach((p, i) => { const q = W(PH.planetPos(i, jd)), r = v3.len(q), vis = r / k > 0.08 && r / k < 1.9; if (vis) { body(q, k * (i < 4 ? 0.0060 : i < 6 ? 0.0125 : 0.0100), i, [0, 0, 0]); label(q, tx(p.ar, p.en), '', css(p.col), false, 0.62 * solar); } });
        glow(); corona([0, 0, 0], Math.max(0.12, k * 0.075), [1.0, 0.72, 0.38], 0.75 * S.sunGlow);
      }
      if (g > 0.01) ground(c, cam.basis.y, v3.mul(cam.basis.z, -1), g, { uGlowSide: 1, uGlowAmt: 0.20 });
      label(C.p, tx('مذنب هالي', 'Halley’s Comet'), b < 2 ? num(C.r, 1) + ' ' + tx('وحدة فلكية عن الشمس', 'AU from the Sun') : '', SKY, false, b === 4 ? 0.7 : 0.95);
      if (b === 2 && x.s > 2.5) { const a = smooth((x.s - 2.5) / 1.2), T = dust(d), o = v3.norm(v3.sub(v3.mul(C.out, 400), v3.mul(wrap(PH.halley(d).vx, PH.halley(d).vy), PH.AU_KM / PH.DAY_S)));
        label(v3.add(C.p, v3.mul(o, 0.52)), tx('ذيل الغاز', 'gas tail'), tx('أيونات تدفعها الرياح الشمسية', 'ions carried by the solar wind'), '#9cc4ff', false, a); label(T.p[Math.floor(NB * 0.62)][Math.floor(NA * 0.60)], tx('ذيل الغبار', 'dust tail'), tx('حبيبات يدفعها الضوء', 'grains pushed by light'), GOLD, false, a); }
    },
    count(x) {
      if (x.b === 4) { const u = until(); return { k: ['باقي على الموعد', 'Until it returns'], v: String(u.y), u: ['سنة', 'years'], sub: [`و${u.d} يومًا`, `and ${u.d} days`] }; }
      const s = PH.halley(when(x)); if (x.b === 1 || x.b === 3) return { k: ['سرعته', 'Its speed'], v: num(s.v, 1), u: ['كم/ث', 'km/s'] };
      return { k: ['بُعده عن الشمس', 'Distance from the Sun'], v: num(s.r * PH.AU_KM / 1e6), u: ['مليون كم', 'million km'] };
    },
    facts() {
      const s = PH.halley(days()), u = until();
      return [['بُعده اليوم عن الشمس', 'From the Sun today', num(s.r, 2) + ' AU'], ['سرعته اليوم', 'Its speed today', num(s.v, 2) + ' km/s'], ['سرعته قرب الشمس', 'Speed near the Sun', '54.5 km/s'], ['زمن الدورة', 'One orbit', '~75.5 ' + tx('سنة', 'yr')],
        ['أقرب نقطة من الشمس', 'Closest to the Sun', '0.587 AU'], ['الموعد القادم', 'Next return', tx('28 يوليو 2061', '28 July 2061')], ['المتبقي', 'Time left', tx(`${u.y} سنة و${u.d} يومًا`, `${u.y} yr ${u.d} d`)]].slice(0, 6);
    },
  });
}

/* ═════════ 7 · S2: weighing the invisible ═════════ */
{
  /* orbits measured star by star at the galactic centre: Gillessen et al. 2017, table 3 — a (arcsec), e, i, Ω, ω (degrees), pericentre (year), period (years) */
  const TAB = [['S1', 0.595, 0.556, 119.14, 342.04, 122.3, 2001.80, 166], ['S4', 0.3570, 0.3905, 80.33, 258.84, 290.8, 1957.4, 77], ['S6', 0.6574, 0.84, 87.24, 85.07, 116.23, 2108.61, 192], ['S8', 0.4047, 0.8031, 74.37, 315.43, 346.70, 1983.64, 92.9],
    ['S9', 0.2724, 0.644, 82.41, 156.60, 150.6, 1976.71, 51.3], ['S12', 0.2987, 0.8883, 33.56, 230.1, 317.9, 1995.59, 58.9], ['S13', 0.2641, 0.425, 24.70, 74.5, 245.2, 2004.86, 49], ['S14', 0.2863, 0.9761, 100.59, 226.38, 334.59, 2000.12, 55.3],
    ['S17', 0.3559, 0.397, 96.83, 191.62, 326.0, 1991.19, 76.6], ['S18', 0.2379, 0.471, 110.67, 49.11, 349.46, 1993.86, 41.9], ['S19', 0.520, 0.750, 71.96, 344.60, 155.2, 2005.39, 135], ['S21', 0.2190, 0.764, 58.8, 259.64, 166.4, 2027.40, 37],
    ['S29', 0.428, 0.728, 105.8, 161.96, 346.5, 2025.96, 101], ['S31', 0.449, 0.5497, 109.03, 137.16, 308.0, 2018.07, 108], ['S33', 0.657, 0.608, 60.5, 100.1, 303.7, 1928, 192], ['S38', 0.1416, 0.8201, 171.1, 101.06, 17.99, 2003.19, 19.2],
    ['S39', 0.370, 0.9236, 89.36, 159.03, 23.3, 2000.06, 81.1], ['S55', 0.1078, 0.7209, 150.1, 325.5, 331.5, 2009.34, 12.8], ['S60', 0.3877, 0.7179, 126.87, 170.54, 29.37, 2023.89, 87.1]];
  const U = 1 / 20, Q = PH.S2, toW = (x, y, w, i, o) => { const v = PH.planeToEcl(x, y, w, i, o); return [-v[1], v[0], -v[2]]; };             // on the sky: north up, east to the left, the viewer in front
  const STAR = TAB.map(([n, a, e, i, o, w, T, P]) => { const au = a * Q.Rpc * U, at = (yr) => { const s = PH.orbitState(au, e, TAU * (yr - T) / P, TAU / P); return toW(s.x, s.y, w, i, o); }; return { n, P, at, path: Array.from({ length: 161 }, (_, k) => { const E_ = k / 160 * TAU; return toW(au * (Math.cos(E_) - e), au * Math.sqrt(1 - e * e) * Math.sin(E_), w, i, o); }), col: n === 'S38' || n === 'S55' ? [1, 0.86, 0.66] : [0.66, 0.80, 1.0] }; });
  const A = Q.a * U, B = A * Math.sqrt(1 - Q.e * Q.e), at2 = (yr, dw) => { const s = PH.s2(yr); return toW(s.x * U, s.y * U, Q.w + (dw || 0), Q.I, Q.node); }, ell = (dw) => Array.from({ length: 241 }, (_, k) => { const E_ = k / 240 * TAU; return toW(A * (Math.cos(E_) - Q.e), B * Math.sin(E_), Q.w + (dw || 0), Q.I, Q.node); });
  const ELL = ell(0), far = toW(-A * (1 + Q.e), 0, Q.w, Q.I, Q.node), near = toW(A * (1 - Q.e), 0, Q.w, Q.I, Q.node), axis = v3.norm(far), nrm = v3.norm(v3.cross(toW(1, 0, Q.w, Q.I, Q.node), toW(0, 1, Q.w, Q.I, Q.node)));
  const MAG = 45, PREC = Q.precess / D, year = (x) => [1994 + 15 * x.u + x.s * 0.05, 2010.6 + 8.9 * (0.5 * x.u + 0.5 * smooth(x.u)), 2019.5 + x.s * 0.5, Q.T - Q.P * 0.5, 2026][x.b];
  O.add('s2', {
    q: ['كيف نزن ثقبًا أسود لا يُرى؟', 'How do you weigh a black hole you cannot see?'], kind: 'film', sky: 0.12, neb: 0.35,
    beats: [
      { s: 9, ar: 'في قلب مجرتنا نقطة *لا يظهر فيها شيء*، ومع ذلك تدور النجوم حولها كأن فيها عملاقًا.', en: 'At the centre of our galaxy is a point where *nothing can be seen*, yet stars swing around it as if a giant were there.' },
      { s: 12, ar: 'أشهرها النجم S2: يكمل دورته كل *16 سنة*، وعند أقرب نقطة يندفع بسرعة 7,700 كيلومتر في الثانية.', en: 'The most famous is S2: once around every *16 years*, and 7,700 kilometres per second at its closest.' },
      { s: 11, ar: 'مكعب المسافة على مربع الزمن، قانون كبلر البسيط، يعطينا الوزن: *4.15 مليون شمس*.', en: 'Distance cubed over time squared, Kepler’s simple law, gives the weight: *4.15 million Suns*.' },
      { s: 11, ar: 'ومداره لا يُغلق على نفسه: ينحرف *12 دقيقة قوسية* في كل لفة، تمامًا كما توقّع أينشتاين.', en: 'And its orbit never closes: it swings by *12 arcminutes* every lap, exactly as Einstein predicted.' },
      { s: 10, ar: 'ثلاثون سنة من تتبّع هذه النقاط انتهت بجائزة *نوبل 2020*، وبيقين أن هنا ثقبًا أسود.', en: 'Thirty years of following these specks ended in the *2020 Nobel Prize*, and the certainty that a black hole is here.' },
    ],
    cam(x) {
      const tall = E.isPortrait(), b = x.b, z = Math.exp(x.ease('_zoom', cam.zoom, 7));
      if (b === 0) { const d = fit(tall ? 125 : 210, 150, 40); return mixCam(x, 'c', orbit(x, [0, 0, 0], Math.PI / 2 + 0.25 * Math.sin(x.t * 0.12), 0.12, d, 40), 2.2); }
      if (b === 4) { const lg = lerp(Math.log(130), Math.log(0.105), smooth((x.u - 0.02) / 0.72)), d = Math.exp(lg) * z * (tall ? 1.75 : 1); const y = 0.7 + x.s * 0.03; return mixCam(x, 'z', { eye: rot([0, d * 0.16, d], UP, y + cam.uy), target: [0, 0, 0], up: UP, fov: 40 * D, dist: d, near: d * 0.01, far: 6000 }, 9); }
      const mid = v3.mul(v3.add(far, near), 0.5), up = tall ? axis : v3.norm(v3.cross(nrm, axis)), tilt = 0.34 + 0.05 * Math.sin(x.t * 0.2), r = v3.norm(v3.cross(up, nrm)), dir = rot(v3.norm(v3.add(v3.mul(nrm, -Math.cos(tilt)), v3.mul(r, Math.sin(tilt)))), up, cam.uy);
      const half = b === 3 ? [A * 1.35, A * 1.35] : tall ? [B * 1.35, A * 1.12] : [A * 1.15, B * 1.25], d = fit(half[0], half[1], 38) * z, at = b === 3 ? v3.mul(mid, 0.25) : mid;
      return mixCam(x, 'c', { eye: v3.add(at, v3.mul(rot(dir, v3.norm(v3.cross(up, dir)), -cam.up), d)), target: at, up, fov: 38 * D, dist: d, near: d * 0.01, far: 6000 }, 2.0);
    },
    draw(c, x) {
      const b = x.b, y = year(x), k = cam.dist, far_ = b === 4 ? clamp(Math.log(k / 2.2) / Math.log(9), 0, 1) : 1, all = x.ease('all', b === 0 ? 1 : b === 4 ? 0.5 : 0.16, 2.4) * far_; glow();
      STAR.forEach((s) => { line(s.path, s.col, 0.8, 0.15 * all); const p = s.at(y), pts = []; for (let i = 0; i <= 26; i++) pts.push(s.at(y - s.P * 0.10 * (1 - i / 26))); line(pts, s.col, 1.7, 0.60 * all, { fade: 1.3 }); if (all > 0.1) dot(p, s.col, 15, 1.35 * all); });
      const prec = x.ease('prec', b === 3 ? 1 : 0, 3) * far_, keep = (1 - prec) * far_;
      if (keep > 0.02) line(ELL, [0.75, 0.88, 1.0], 1.5, (b === 0 ? 0.26 : 0.55) * keep);
      let p2 = at2(y);
      if (prec > 0.02) {                                                                                       // the rosette, with the swing enlarged so it can be seen
        const laps = 9 * clamp((x.u - 0.04) / 0.9, 0, 1), pts = [], n = Math.ceil(laps * 150);
        const walk = (l) => { const s = PH.orbitState(A, Q.e, TAU * l, 1); return toW(s.x, s.y, Q.w + PREC * MAG * l, Q.I, Q.node); };
        const even = (l) => { const w = Math.floor(l), f = l - w, e = f * TAU; return w + (e - Q.e * Math.sin(e)) / TAU; };
        for (let i = 0; i <= n; i++) pts.push(walk(even(laps * i / Math.max(n, 1)))); line(pts, [1.0, 0.80, 0.45], 1.8, 0.9 * prec, { alpha: (f) => 0.30 + 0.70 * f * f }); p2 = walk(even(laps));
        label(v3.mul(axis, A * 1.55), tx('الانحراف مكبّر 45 مرة', 'swing enlarged 45 times'), '', GOLD, true, 0.8 * prec);
      } else { const pts = []; for (let i = 0; i <= 60; i++) pts.push(at2(y - 2.6 * (1 - i / 60))); line(pts, [0.8, 0.92, 1.0], 3.0, far_, { fade: 1.4 }); }
      if (b === 2) {
        const a = smooth((x.s - 0.8) / 1.4), h = smooth((x.s - 4) / 1.4);
        line(seg(near, v3.lerp(near, far, a), 60), [1, 0.85, 0.55], 1.4, 0.8, { dash: [1, 1] }); label(v3.lerp(near, far, 0.62), num(2 * Q.a) + ' ' + tx('ضعف المسافة بين الأرض والشمس', 'Earth–Sun distances'), tx('طول المدار', 'length of the orbit'), GOLD, false, a);
        const e1 = v3.norm(near), e2 = v3.cross(nrm, e1); line(ring([0, 0, 0], e1, e2, 30.1 * U, 90), [0.45, 0.62, 1.0], 1.4, 0.9 * h); if (h > 0.1) label(v3.mul(e2, 30.1 * U), tx('مدار نبتون للمقارنة', 'Neptune’s orbit, for scale'), '', '#9db8ff', false, h);
      }
      const rs = Q.rs * U, seen = rs * 13 / k * cam.focal > 3;
      if (!seen) { const m = k * 0.012, r = cam.basis.x, u = cam.basis.y; [[r, 1], [r, -1], [u, 1], [u, -1]].forEach(([v, s]) => line([v3.mul(v, m * s), v3.mul(v, m * 2.4 * s)], [1, 0.72, 0.5], 1.6, 0.9)); }
      dot(p2, [0.80, 0.90, 1.0], b === 0 ? 18 : 28, 1.7 * (b === 4 ? clamp(k / 20, 0, 1) : 1)); drawLines(); drawDots();
      if (seen) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(E.emptyVAO);
        use(P.bh, { uCam: cam.eye, uFwd: c.fwd, uRight: c.right, uUp: c.up, uTan: [cam.tanX, cam.tanY], uRs: rs, uTime: (sim.realTime % 4000), uDiskIn: 3.0, uDiskOut: 11.5, uDepth: 0.5, uBoost: 1, uBound: 13.0 }); gl.drawArrays(gl.TRIANGLES, 0, 3); glow();
      }
      if (b < 4) label(p2, 'S2', b === 1 ? num(PH.s2(y).v) + ' ' + tx('كم/ث', 'km/s') : '', SKY, false, 1);
      if (!seen) label([0, 0, 0], tx('الرامي A*\u200e', 'Sagittarius A*'), b === 0 ? tx('لا شيء يُرى هنا', 'nothing to be seen here') : '', '#ffb99a', true, b === 4 ? 1 - smooth(x.u * 5) : 1);
    },
    count(x) {
      const y = year(x); if (x.b === 1) return { k: ['سرعة النجم S2', 'Speed of S2'], v: num(PH.s2(y).v), u: ['كم/ث', 'km/s'], sub: [String(Math.floor(y)), String(Math.floor(y))] };
      if (x.b === 2) return { k: ['وزن ما لا يُرى', 'Weight of the unseen'], v: num(Q.M / 1e6 * smooth((x.u - 0.05) / 0.5), 2), u: ['مليون شمس', 'million Suns'] };
      if (x.b === 3) return { k: ['انحراف المدار كل لفة', 'Swing per lap'], v: '0.2', u: ['درجة', 'degrees'] };
      if (x.b === 4) return { k: ['المسافة إلى الثقب الأسود', 'Distance to the black hole'], v: num(cam.dist / U * PH.AU_KM / 1e6, cam.dist / U * PH.AU_KM / 1e6 < 100 ? 1 : 0), u: ['مليون كم', 'million km'] };
      return { k: ['السنة', 'Year'], v: String(Math.floor(y)), u: ['', ''] };
    },
    facts: () => [['كتلة الثقب الأسود', 'Mass of the black hole', '4.15×10⁶ M☉'], ['زمن دورة S2', 'One lap of S2', '16.05 ' + tx('سنة', 'yr')], ['أقرب مسافة', 'Closest approach', '118 AU'], ['أقصى سرعة', 'Top speed', '7,700 km/s'], ['انحراف المدار', 'Swing of the orbit', '12′ / ' + tx('لفة', 'lap')], ['قطر أفق الحدث', 'Width of the horizon', '24.5 ' + tx('مليون كم', 'M km')]],
  });
}

/* ═════════ 8 · the fate of the Sun ═════════ */
{
  const AU = PH.EARTH_AU_RSUN, AX = [0.387, 0.723, 1.0, 1.524];                                                // everything in solar radii: one astronomical unit is 215 of them
  /* a 64³ block of tiling noise, drawn once by the GPU slice by slice: one texture read then stands for dozens of hashes */
  const vol = lazy(() => {
    const N = 64, t = gl.createTexture(), f = gl.createFramebuffer(), old = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), vp = gl.getParameter(gl.VIEWPORT);
    const p = program(window.SH.VS_FULL, HDR + `out vec4 o; uniform float uZ; float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x, float m){ vec3 i = floor(x), f = fract(x), a = mod(i, m), b = mod(i + 1.0, m); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(a), h(vec3(b.x, a.yz)), f.x), mix(h(vec3(a.x, b.y, a.z)), h(vec3(b.xy, a.z)), f.x), f.y), mix(mix(h(vec3(a.xy, b.z)), h(vec3(b.x, a.y, b.z)), f.x), mix(h(vec3(a.x, b.yz)), h(b), f.x), f.y), f.z); }
      void main(){ vec3 q = vec3(gl_FragCoord.xy - 0.5, uZ) / 64.0; o = vec4(n3(q * 8.0, 8.0) * 0.50 + n3(q * 16.0, 16.0) * 0.27 + n3(q * 32.0, 32.0) * 0.15 + n3(q * 64.0, 64.0) * 0.08); }`);
    gl.activeTexture(gl.TEXTURE0 + 9); gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R8, N, N, N);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, N, N); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(E.emptyVAO);
    for (let z = 0; z < N; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, z); use(p, { uZ: z }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, old); gl.deleteFramebuffer(f); gl.viewport(vp[0], vp[1], vp[2], vp[3]); gl.activeTexture(gl.TEXTURE0); return t;
  });
  const pNeb = lazy(() => program(window.SH.VS_BILL, HDR + `in vec2 vQ; out vec4 o; uniform float uAge, uGain; uniform highp sampler3D uVol;
    float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float fb(vec3 p){ return texture(uVol, p * 0.125).r; }
    uniform int uSteps;
    void main(){
      float r = length(vQ); if (r > 1.0) discard; float s = max(uAge, 0.02), zm = sqrt(1.0 - r * r), dz = 2.0 * zm / float(uSteps);
      vec3 ax = normalize(vec3(0.55, 0.62, 0.56)), col = vec3(0.0); float jit = h(vec3(gl_FragCoord.xy, 1.0));
      for (int i = 0; i < uSteps; i++) {
        vec3 p = vec3(vQ, -zm + (float(i) + jit) * dz) / s; float along = dot(p, ax), l2 = dot(p, p); if (l2 > 1.4) continue;
        float rr = sqrt(max(l2 - along * along * 0.42, 0.0)), waist = 1.0 - 0.72 * along * along / max(l2, 1e-3);      // stretched along its axis, thick round the middle
        vec3 dir = p / max(sqrt(l2), 1e-3); float lump = fb(dir * 2.3 + 4.0), fine = fb(dir * 10.0 + rr * 8.0), thread = fb(p * 6.5 + 11.0), web = fb(dir * 5.0 + rr * 3.0 + 21.0);
        rr += (lump - 0.48) * 0.34 + (web - 0.48) * 0.10;
        float shell = exp(-pow((rr - 0.58) / 0.042, 2.0)) * waist, inn = exp(-pow((rr - 0.47) / 0.070, 2.0)), out_ = exp(-pow((rr - 0.70) / 0.075, 2.0)) * waist;
        float knot = smoothstep(0.44, 0.70, fine);
        col += vec3(1.0, 0.46, 0.16) * shell * (0.30 + 1.9 * knot) + vec3(0.90, 0.13, 0.11) * out_ * (0.08 + 1.5 * knot * web * 1.6) + vec3(0.09, 0.50, 0.50) * inn * (0.20 + 1.5 * thread * thread * 1.8) + vec3(0.07, 0.17, 0.42) * exp(-rr * rr * 7.0) * 0.30;
      }
      o = vec4(col * dz * 1.15 * uGain * smoothstep(0.0, 0.16, 1.0 - r), 0.0);
    }`));
  /* the time at which the Sun has grown to a given radius (the table read backwards) */
  const tOf = (R) => { let lo = 5.0, hi = 7.59; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (PH.sunAt(m).R < R) lo = m; else hi = m; } return (lo + hi) / 2; };
  const time = (x) => [0, 1.1 * smooth((x.u - 0.08) / 0.75), x.b === 2 ? tOf(Math.exp(lerp(Math.log(1.35), Math.log(255.9), smooth((x.u - 0.03) / 0.80)))) : 0, 7.6, 7.6][x.b];
  const heat = (T) => { const b = E.blackbody(T); return [1, 0.8 * clamp(b[1] / 0.78, 0.18, 1.15), 0.4 * clamp(b[2] / 0.62, 0.05, 1.6)]; };
  const seeds = (() => { const r = E.mulberry32(9), a = []; for (let i = 0; i < 900; i++) a.push([r() * TAU, Math.pow(r(), 0.6), r(), r()]); return a; })();
  O.add('sundeath', {
    q: ['كيف ستموت الشمس؟', 'How will the Sun die?'], kind: 'film', sky: 0.45, neb: 0.5,
    beats: [
      { s: 9, ar: 'الشمس اليوم في *منتصف عمرها*. أضاءت 4.6 مليار سنة، ووقودها يكفي أكثر من ذلك.', en: 'The Sun today is *middle-aged*. It has shone for 4.6 billion years, with fuel for longer still.' },
      { s: 10, ar: 'لكنها تسطع أكثر ببطء شديد. بعد نحو *مليار سنة* تصير الأرض أحرّ من أن تحتفظ ببحارها.', en: 'But it is very slowly brightening. In about *a billion years* the Earth will be too hot to keep its seas.' },
      { s: 13, ar: 'ثم تنتفخ عملاقًا أحمر أعرض 256 مرة، فيبتلع عطارد والزهرة، *والأرض على الأغلب*.', en: 'Then it swells into a red giant 256 times wider, swallowing Mercury, Venus and, *most likely, the Earth*.' },
      { s: 11, ar: 'وتنفض غلافها سحابة مضيئة في الفضاء، ويبقى في وسطها *جمرة بحجم الأرض*.', en: 'It sheds its outer layers as a glowing cloud, and in the middle remains *an ember the size of the Earth*.' },
      { s: 9, ar: 'ومن غبار نجوم ماتت قبل الشمس *تكوّنت الأرض*، وتكوّنّا نحن.', en: 'It was from the dust of stars that died before the Sun that *the Earth was made*, and so were we.' },
    ],
    cam(x) {
      const b = x.b, s = PH.sunAt(time(x)), tall = E.isPortrait();
      if (b === 0) return mixCam(x, 'c', orbit(x, [0, 0, 0], 0.4 + x.t * 0.03, 0.10, fit(1.45, 1.45, 34), 34, { near: 0.05, far: 6000 }), 2.4);
      if (b === 1) return mixCam(x, 'c', orbit(x, [0, 0, 0], 0.55 + x.s * 0.015, 0.06, fit(1.7, 1.7, 34), 34, { near: 0.05, far: 6000 }), 2.6);
      if (b === 2) return mixCam(x, 'g', orbit(x, [0, 0, 0], 0.9 + x.s * 0.02, 0.62, fit(Math.max(AU * 1.62, 1), AU * 1.25, 40) * lerp(0.42, 1, smooth(x.u / 0.55)), 40, { near: 2, far: 20000 }), 2.4);
      return mixCam(x, 'n', orbit(x, [0, 0, 0], 0.9 + x.t * 0.01, b === 3 ? 0.30 : 0.22, fit(b === 3 ? 8.2 : 2.1, b === 3 ? 8.2 : 2.1, 40), 40, { near: 0.05, far: 6000 }), 1.5);
    },
    draw(c, x) {
      const b = x.b, t = time(x), s = PH.sunAt(t), k = cam.dist; stateBodies();
      O.audio.sun = b < 3 ? 1 : 0; O.audio.sunRate = Math.pow(s.M / (s.R * s.R) * Math.sqrt(5772 / s.T), 0.3);      // a swelling star rings lower: ν ∝ M / (R² √T). The power 0.3 keeps the giant within hearing
      if (b === 0) { sunBall([0, 0, 0], 1, 0.66); glow(); corona([0, 0, 0], 2.6, [1.0, 0.70, 0.36], 0.55 * S.sunGlow); return; }
      if (b === 1) {                                                                                          // the Earth under a brighter Sun: more and more of its water goes up as steam
        const f = smooth((x.u - 0.08) / 0.75), L = v3.mul(v3.norm([0.9, 0.35, 0.75]), 60);
        body([0, 0, 0], 1, 2, L, { uSpin: x.t * 0.05 - 1.9, uLightTint: [1 + 0.55 * f, 1 + 0.18 * f, 1 - 0.20 * f], cloudAmt: 1 + 1.9 * f, uNight: 1 - f });
        glow(); sprite([0, 0, 0], 1.75, 0, [1.0, 0.62, 0.34], 0.10 * f); return;
      }
      if (b === 2) {
        const grow = s.R, wide = 1 / s.M, last = smooth((s.R - 150) / 100); glow();
        const orb = AX.map((a, i) => a * AU * (i === 2 ? lerp(wide, 1.12, last) : wide)), P0 = [2.1, 4.0, 5.55, 0.6];     // lost mass loosens every orbit; the giant's tides drag the Earth back in
        orb.forEach((r, i) => line(ring([0, 0, 0], [1, 0, 0], [0, 0, 1], r, 220), PL[i].col, 1.2, 0.42 * (r > grow ? 1 : 0.08))); drawLines();
        const cool = heat(s.T); stateBodies(); sunBall([0, 0, 0], Math.max(grow, k * 0.010), lerp(0.80, 0.50, smooth(Math.log(grow) / 5)), { uColor: cool, uSpin: x.t * 0.02 });
        AX.forEach((a, i) => { const ang = P0[i] + x.t * 0.35 / Math.pow(a, 1.5), p = [Math.cos(ang) * orb[i], 0, Math.sin(ang) * orb[i]], gone = orb[i] < grow * 1.01; if (!gone) body(p, k * 0.0095 * (i === 2 ? 1.25 : i === 0 ? 0.8 : 1), i, [0, 0, 0], { cloudAmt: 0, uLightTint: [1.2, 0.8, 0.6] }); label(p, tx(PL[i].ar, PL[i].en), gone ? tx('ابتلعها العملاق', 'swallowed') : '', gone ? '#ff9d7c' : css(PL[i].col), false, gone ? 0.75 : 0.95); });
        glow(); corona([0, 0, 0], Math.max(grow * 1.9, k * 0.05), [1.0, 0.45, 0.20], 0.42 * S.sunGlow); return;
      }
      glow(); const age = b === 3 ? 0.10 + 0.84 * Math.pow(smooth(x.u / 0.92), 0.7) : 0.94 + 0.3 * x.u, fade = b === 3 ? 1 : 1 - smooth((x.u - 0.02) / 0.35);
      if (fade > 0.01) { const tex = vol(); glow(); gl.activeTexture(gl.TEXTURE0 + 9); gl.bindTexture(gl.TEXTURE_3D, tex); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(E.emptyVAO); use(pNeb(), { uVol: 9, uView: cam.view, uProj: cam.proj, uCenter: [0, 0, 0], uQuad: b === 3 ? 9.6 : 9.6 * (1 + x.u * 0.6), uAge: Math.min(age, 1), uGain: 0.95 * fade, uSteps: E.desk || E.tier() > 1 ? 36 : E.tier() === 1 ? 26 : 18 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      if (b === 3) { sprite([0, 0, 0], 0.95, 0, [0.62, 0.78, 1.0], 0.85); dot([0, 0, 0], [0.8, 0.9, 1.0], 26, 1.6); drawDots(); label([0, 0, 0], tx('قزم أبيض', 'white dwarf'), tx('نصف كتلة الشمس بحجم الأرض', 'half the Sun, the size of the Earth'), '#cfe2ff', false, smooth((x.u - 0.45) / 0.2)); return; }
      const g = smooth((x.u - 0.12) / 0.5);                                                                    // dust falls together and becomes a world
      seeds.forEach((q) => { const f = clamp((g * 1.5 - q[2] * 0.5), 0, 1), r = lerp(4.6 * (0.25 + q[1]), 0.9, f), a = q[0] + 3.2 * f + x.t * 0.05, h = (q[3] - 0.5) * lerp(1.6, 0.10, f) * r; if (f < 1) dot([Math.cos(a) * r, h, Math.sin(a) * r], v3.lerp([1.0, 0.62, 0.35], [0.62, 0.74, 1.0], q[3]), 6 + 5 * q[2], 0.85 * (1 - f * 0.55) * smooth(x.u * 6)); }); drawDots();
      if (g > 0.35) { const a = smooth((g - 0.35) / 0.5); stateBodies(); body([0, 0, 0], 1.02 * lerp(0.55, 1, a), 2, [40, 22, 44], { uSpin: x.t * 0.05 - 1.9, uLightTint: [a, a * (0.62 + 0.38 * a), a * (0.42 + 0.58 * a)], cloudAmt: a, uGlow: [0, 0, 0] }); glow(); }
    },
    count(x) {
      const s = PH.sunAt(time(x)); if (x.b === 0) return { k: ['عمر الشمس', 'Age of the Sun'], v: '4.6', u: ['مليار سنة', 'billion years'] };
      if (x.b === 4) return { k: ['وُلدت الأرض قبل', 'The Earth was born'], v: '4.5', u: ['مليار سنة', 'billion years ago'] };
      return { k: ['بعد', 'From now'], v: num(Math.min(s.t, 7.6), 2), u: ['مليار سنة', 'billion years'], sub: x.b === 2 ? [`الشمس أعرض ${num(s.R)} مرة`, `the Sun is ${num(s.R)} times wider`] : null };
    },
    facts(x) {
      const s = PH.sunAt(Math.min(time(x), 7.59));
      return [['نصف قطر الشمس', 'Radius of the Sun', num(s.R, s.R < 10 ? 2 : 0) + ' R☉'], ['سطوعها', 'Brightness', num(s.L, s.L < 10 ? 2 : 0) + ' L☉'], ['حرارة سطحها', 'Surface', num(s.T) + ' K'], ['كتلتها', 'Mass', num(s.M, 2) + ' M☉'], ['مدار الأرض اليوم', 'Earth’s orbit today', '215 R☉'], ['أقصى اتساع', 'Greatest width', '256 R☉']];
    },
  });
}

/* ═════════ 9 · the sky is a time machine: a ladder of light, ten times farther at every rung ═════════ */
{
  const YR = PH.YEAR_D * PH.DAY_S, L = 60, sOf = (sec) => L * Math.log10(sec), neptune = v3.len(PH.planetPos(7, PH.jdOf(Date.now()))) * PH.LIGHT_AU_S, jupiter = v3.len(PH.planetPos(4, PH.jdOf(Date.now()))) * PH.LIGHT_AU_S;
  const RUNGS = [[1, 'ثانية', '1 second'], [60, 'دقيقة', '1 minute'], [3600, 'ساعة', '1 hour'], [86400, 'يوم', '1 day'], [YR, 'سنة', '1 year'], [10 * YR, '10 سنوات', '10 years'], [100 * YR, '100 سنة', '100 years'], [1e3 * YR, 'ألف سنة', '1,000 years'], [1e4 * YR, '10 آلاف سنة', '10,000 years'], [1e5 * YR, '100 ألف سنة', '100,000 years'], [1e6 * YR, 'مليون سنة', '1 million years'], [1e7 * YR, '10 ملايين سنة', '10 million years'], [1e8 * YR, '100 مليون سنة', '100 million years'], [1e9 * YR, 'مليار سنة', '1 billion years']];
  const OBJ = [   // id, light time (s), side offset, height, size, name, and what was happening here when that light set out
    ['moon', 1.28, 0, 0, 4.4, 'القمر', 'the Moon', 'قبل ثانية وثلث', '1.3 seconds ago'], ['sun', PH.LIGHT_AU_S, -4, 1, 6.4, 'الشمس', 'the Sun', 'قبل 8 دقائق', '8 minutes ago'], ['jupiter', jupiter, 9, -1, 4.6, 'المشتري', 'Jupiter', 'قبل نحو 45 دقيقة', 'about 45 minutes ago'], ['neptune', neptune, -8, 1.5, 3.6, 'نبتون', 'Neptune', 'قبل 4 ساعات', '4 hours ago'],
    ['voyager', 86400, 7, 2, 1, 'فوياجر 1', 'Voyager 1', 'بلغ يومًا ضوئيًا في نوفمبر 2026', 'one light-day away since November 2026'], ['proxima', 4.24 * YR, 0, 0, 3.0, 'أقرب نجم', 'the nearest star', 'قبل 4 سنوات', '4 years ago'], ['vega', 25 * YR, 10, 3, 3, 'النسر الواقع', 'Vega', 'قبل 25 سنة', '25 years ago'],
    ['polaris', 433 * YR, 0, 0, 5, 'نجم الشمال', 'the North Star', 'قبل اختراع التلسكوب', 'before the telescope was invented'], ['centre', 26700 * YR, -13, -2, 17, 'مركز مجرتنا', 'centre of our galaxy', 'في العصر الجليدي', 'during the last ice age'], ['andromeda', 2.5e6 * YR, 0, 0, 23, 'مجرة أندروميدا', 'the Andromeda galaxy', 'قبل ظهور الإنسان', 'before there were humans'],
    ['m87', 5.4e7 * YR, 14, 3, 4, 'مجرة M87', 'galaxy M87', 'بعد الديناصورات بقليل', 'soon after the dinosaurs'], ['first', 1.35e10 * YR, 0, 0, 5, 'أبعد مجرة رصدناها', 'the farthest galaxy seen', 'والكون عمره 280 مليون سنة', 'when the universe was 280 million years old']];
  const at = (o) => [sOf(o[1]), o[3], o[2]], by = {}; OBJ.forEach((o) => { by[o[0]] = o; });
  const mul4 = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  /* the engine's own Milky Way, placed anywhere at any size (the factor k keeps its near-camera fading out of play) */
  function galaxyAt(pos, R, tilt, turn, spin, gain, tint) {
    const g = E.galaxy(); if (!g) return; const s = R / 1600, k = 1 / s, n = rot(rot(UP, [1, 0, 0], tilt), [0, 1, 0], turn), a = v3.norm(v3.cross(n, [0.3, 0.1, 0.9])), b = v3.cross(n, a);
    const m = [a[0] * s, a[1] * s, a[2] * s, 0, n[0] * s, n[1] * s, n[2] * s, 0, b[0] * s, b[1] * s, b[2] * s, 0, pos[0], pos[1], pos[2], 1], vp = mul4(cam.vp, m).map((v) => v * k);
    glow(); gl.bindVertexArray(g.vao); use(P.galaxy, { uVP: vp, uRot: spin, uFocal: cam.focal, uTime: sim.realTime, uGain: gain, uMaxStar: 3.2, uClear: 0, uPx: px() }); gl.drawArrays(gl.POINTS, 0, g.nAdd);
    gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.POINTS, g.nAdd, g.nDust); glow();
  }
  O.kit.tools.galaxyAt = galaxyAt;
  const KEYS = [[[0, -6], [0.35, sOf(1.28)], [1, sOf(1.28) + 3]], [[0, sOf(6)], [0.30, sOf(PH.LIGHT_AU_S)], [0.44, sOf(PH.LIGHT_AU_S) + 3], [0.62, sOf(neptune)], [0.70, sOf(neptune) + 3], [0.90, sOf(4.24 * YR)], [1, sOf(4.24 * YR) + 2]], [[0, sOf(12 * YR)], [0.5, sOf(433 * YR)], [1, sOf(433 * YR) + 3]], [[0, sOf(2000 * YR)], [0.26, sOf(26700 * YR)], [0.40, sOf(26700 * YR) + 5], [0.74, sOf(2.5e6 * YR)], [1, sOf(2.5e6 * YR) + 3]], [[0, sOf(1e7 * YR)], [0.48, sOf(1.35e10 * YR)], [1, sOf(1.35e10 * YR) + 2]]];
  const reach = (x) => { const k = KEYS[x.b]; let i = 1; while (i < k.length - 1 && x.u > k[i][0]) i++; const a = k[i - 1], b = k[i]; return lerp(a[1], b[1], smooth((x.u - a[0]) / (b[0] - a[0]))); };
  const ago = (s) => { const t = Math.min(Math.pow(10, s / L), 1.353e10 * YR);      // nothing we have seen is older than the light of the farthest galaxy
    return t < 60 ? { v: num(t, 1), u: ['ثانية', 'seconds'] } : t < 3600 ? { v: num(t / 60, 1), u: ['دقيقة', 'minutes'] } : t < 86400 ? { v: num(t / 3600, 1), u: ['ساعة', 'hours'] } : t < YR ? { v: num(t / 86400), u: ['يومًا', 'days'] } : t < 1e6 * YR ? { v: num(t / YR, t < 10 * YR ? 1 : 0), u: ['سنة', 'years'] } : t < 1e9 * YR ? { v: num(t / YR / 1e6, 1), u: ['مليون سنة', 'million years'] } : { v: num(t / YR / 1e9, 1), u: ['مليار سنة', 'billion years'] }; };
  O.add('timemachine', {
    q: ['إلى أي زمن تنظر الآن؟', 'How far into the past are you looking?'], kind: 'film', sky: 0.5, neb: 0.35,
    beats: [
      { s: 9, ar: 'الضوء يحتاج وقتًا ليصل. لذلك ترى القمر كما كان قبل *ثانية وثلث*، لا كما هو الآن.', en: 'Light needs time to arrive. So you see the Moon as it was *1.3 seconds* ago, not as it is now.' },
      { s: 13, ar: 'والشمس كما كانت قبل 8 دقائق، ونبتون قبل 4 ساعات، وأقرب نجم قبل *أربع سنوات*.', en: 'The Sun as it was 8 minutes ago, Neptune 4 hours ago, and the nearest star *four years* ago.' },
      { s: 10, ar: 'ضوء نجم الشمال الذي يصلك الليلة غادره قبل نحو *430 سنة*، قبل اختراع التلسكوب.', en: 'The light that reaches you tonight from the North Star set out about *430 years* ago, before the telescope.' },
      { s: 12, ar: 'وأبعد ما تراه العين المجردة مجرة أندروميدا. ضوؤها *أقدم من الإنسان*: مليونان ونصف المليون سنة.', en: 'The farthest thing the naked eye can see is Andromeda. Its light is *older than humankind*: two and a half million years.' },
      { s: 10, ar: 'السماء ليست صورة للحاضر. إنها *ألبوم للماضي* كله، مفتوح فوقنا كل ليلة.', en: 'The sky is not a picture of the present. It is *an album of the whole past*, open above us every night.' },
    ],
    cam(x) {
      const s = reach(x), back = x.b === 3 ? 34 : x.b === 4 ? 30 : 19, d = fit(back * 0.42, back * 0.42, 46), h = d * 0.20, z = Math.exp(x.ease('_zoom', cam.zoom, 7));
      const at0 = [s, 0, 0], yaw = Math.PI + 0.34 + 0.06 * Math.sin(x.t * 0.3) + cam.uy, p = Math.asin(clamp(h / d, 0, 0.9)) + cam.up;
      const eye = v3.add(at0, v3.mul([Math.cos(p) * Math.cos(yaw), Math.sin(p), Math.cos(p) * Math.sin(yaw)], x.ease('d', d, 1.8) * z));
      return { eye, target: at0, up: UP, fov: 46 * D, dist: d * z, near: 0.3, far: 6000 };
    },
    draw(c, x) {
      const s = reach(x), front = s + 4; glow(); O.audio.level = clamp(s / sOf(1.35e10 * YR), 0, 1);
      line(seg([-14, 0, 0], [front + 420, 0, 0], 220), [1.0, 0.82, 0.55], 1.5, 0.34, { alpha: (f) => Math.exp(-Math.abs(-14 + f * (front + 434) - s) / 120) });
      const run = PH.mod(x.t * 0.9, 1);                                                                       // light on its way to us
      for (let i = -2; i < 7; i++) { const q = s + 60 - (i + run) * 22; if (q > -12) line(seg([q, 0, 0], [q + 7, 0, 0], 8), [1.0, 0.9, 0.7], 2.4, 0.9, { alpha: (f) => (1 - f) ** 1.5 }); }
      RUNGS.forEach(([sec, ar, en]) => { const q = sOf(sec), v = clamp(1 - Math.abs(q - s) / 130, 0, 1); if (v <= 0 || q < cam.eye[0] + 3) return; line(ring([q, 0, 0], [0, 1, 0], [0, 0, 1], 15, 96), [0.45, 0.68, 1.0], 1.1, 0.42 * v); line(ring([q, 0, 0], [0, 1, 0], [0, 0, 1], 14.4, 96), [0.45, 0.68, 1.0], 0.7, 0.18 * v, { dash: [2, 1] }); label([q, 15, 0], tx(ar, en), '', '#9dbde8', true, 0.75 * v * (q - s < 90 ? 1 : 0)); });
      drawLines(); stateBodies();
      const near = (o) => { const q = sOf(o[1]); return q > cam.eye[0] + 2 && Math.abs(q - s) < 150; }, side = v3.add([s - 30, 26, 0], [0, 0, 34]);
      if (cam.eye[0] < 6) body([-14, -1, 0], 3.2, 2, [30, 24, 34]);
      if (near(by.moon)) body(at(by.moon), by.moon[4], 0, v3.add(at(by.moon), [-26, 18, 30]), { uMoonTint: [0.72, 0.71, 0.69], uColor: [0.7, 0.7, 0.7], uSpin: -0.6 });
      if (near(by.sun)) sunBall(at(by.sun), by.sun[4], 0.95); if (near(by.jupiter)) body(at(by.jupiter), by.jupiter[4], 4, v3.add(at(by.jupiter), [-40, 22, 34])); if (near(by.neptune)) body(at(by.neptune), by.neptune[4], 7, v3.add(at(by.neptune), [-40, 22, 34]));
      if (near(by.proxima)) sunBall(at(by.proxima), by.proxima[4], 0.8, { uColor: [1, 0.42, 0.14] });
      glow(); if (near(by.sun)) corona(at(by.sun), 17, [1.0, 0.72, 0.38], 0.65 * S.sunGlow); if (near(by.proxima)) corona(at(by.proxima), 10, [1.0, 0.42, 0.2], 0.6 * S.sunGlow);
      if (near(by.voyager)) dot(at(by.voyager), [1, 1, 1], 14, 1.4);
      if (near(by.vega)) { sprite(at(by.vega), 5, 0, [0.72, 0.84, 1], 0.7); dot(at(by.vega), [0.85, 0.92, 1], 34, 1.8); } if (near(by.polaris)) { sprite(at(by.polaris), 3.6, 0, [1.0, 0.84, 0.58], 0.22); corona(at(by.polaris), 6, [1.0, 0.84, 0.58], 0.22 * S.sunGlow); dot(at(by.polaris), [1, 0.94, 0.82], 52, 1.7); }
      if (near(by.m87)) sprite(at(by.m87), 7, 0, [1.0, 0.82, 0.58], 0.7); if (near(by.first)) { sprite(at(by.first), 5.5, 0, [1.0, 0.36, 0.20], 0.75); dot(at(by.first), [1, 0.55, 0.35], 26, 1.4); }
      drawDots();
      if (near(by.centre)) galaxyAt(at(by.centre), by.centre[4], 0.55, 0.3, sim.realTime * 0.02, 0.62); if (near(by.andromeda)) galaxyAt(at(by.andromeda), by.andromeda[4], 0.98, 1.0, 2 + sim.realTime * 0.015, 0.75);
      OBJ.forEach((o) => { const q = sOf(o[1]), v = near(o) ? clamp(1.4 - Math.abs(q - s) / 28, 0, 1) : 0; if (v > 0.02) label(v3.add(at(o), [0, o[4] * 1.12 + 0.6, 0]), tx(o[5], o[6]), tx(o[7], o[8]), GOLD, true, v); });
    },
    count(x) { const a = ago(reach(x)); return { k: ['ترى الماضي قبل', 'You are seeing the past'], v: a.v, u: [a.u[0], a.u[1] + ' ago'] }; },
    facts: () => [['القمر', 'Moon', '1.3 s'], ['الشمس', 'Sun', '8 min 19 s'], ['أقرب نجم', 'Nearest star', '4.24 ' + tx('سنة', 'yr')], ['مركز المجرة', 'Galactic centre', '26,700 ' + tx('سنة', 'yr')], ['أندروميدا', 'Andromeda', '2.5 ' + tx('مليون سنة', 'M yr')], ['أبعد مجرة (MoM-z14)', 'Farthest galaxy (MoM-z14)', '13.5 ' + tx('مليار سنة', 'B yr')]],
  });
}

/* ═════════ 10 · meeting Andromeda: every star a test particle in the pull of both galaxies ═════════ */
{
  const G = 4.30091e-6, MW = { m: 1.2e12 * G, a: 25 }, M31 = { m: 1.6e12 * G, a: 30 }, GYR = 0.9778, DT = 0.0045, T0 = -0.62, T1 = 3.4;       // kpc, km/s; one time unit is 0.978 billion years
  const NP = E.desk ? 42000 : E.tier() === 0 ? 12000 : E.tier() === 1 ? 24000 : 42000, STEPS = Math.ceil((T1 - T0) / DT);
  const acc = (g, d) => { const r = v3.len(d) + 1e-6; return v3.mul(d, -g.m / (r * (r + g.a) ** 2)); };
  /* the two centres: a two-body fall with dynamical friction, the drag of one dark halo inside the other */
  const track = (() => {
    const mt = MW.m + M31.m, f1 = M31.m / mt, f2 = MW.m / mt; let r = [168, 26, 0], v = [-296, 34, 58]; const out = [];
    const a = (r_, v_) => { const d = v3.len(r_), fr = 2.5 * Math.exp(-d / 34); return v3.add(v3.mul(r_, -mt / (d * (d + 40) ** 2)), v3.mul(v_, -fr)); };
    for (let i = 0; i <= STEPS + 1; i++) { out.push([v3.mul(r, -f1), v3.mul(r, f2)]); for (let s = 0; s < 4; s++) { const h = DT / 4, a0 = a(r, v), vh = v3.add(v, v3.mul(a0, h / 2)); r = v3.add(r, v3.mul(vh, h)); v = v3.add(vh, v3.mul(a(r, vh), h / 2)); } }
    return out;
  })();
  const pSim = lazy(() => {
    const vs = HDR + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aV; uniform vec3 uA0, uB0, uA1, uB1; uniform vec4 uM; uniform float uDt; out vec3 vP; out vec3 vV;
      vec3 pull(vec3 p, vec3 a, vec3 b){ vec3 d = p - a, e = p - b; float r = length(d) + 0.35, q = length(e) + 0.35; return -d * uM.x / (r * (r + uM.y) * (r + uM.y)) - e * uM.z / (q * (q + uM.w) * (q + uM.w)); }
      void main(){ vec3 v = aV + pull(aP, uA0, uB0) * uDt * 0.5; vP = aP + v * uDt; vV = v + pull(vP, uA1, uB1) * uDt * 0.5; gl_Position = vec4(0.0); }`, fs = HDR + 'out vec4 o; void main(){ o = vec4(0.0); }';
    const p = gl.createProgram(); [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); });
    gl.transformFeedbackVaryings(p, ['vP', 'vV'], gl.INTERLEAVED_ATTRIBS); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('galaxy simulation: ' + gl.getProgramInfoLog(p));
    const u = {}; for (const n of ['uA0', 'uB0', 'uA1', 'uB1', 'uM', 'uDt']) u[n] = gl.getUniformLocation(p, n); return { p, u };
  });
  const pStar = lazy(() => program(HDR + `layout(location=0) in vec3 aP; layout(location=2) in vec4 aC; uniform mat4 uVP; uniform float uPx, uSoft, uScale, uBurst; out vec3 vC;
    void main(){ gl_Position = uVP * vec4(aP, 1.0); float w = gl_Position.w, k = abs(aC.w), rho = 3.0 + 9.0 * k * k * k, young = step(aC.g * 3.0, aC.r); float s = mix(1.7 * uPx * (0.65 + k) * (1.0 + young * uBurst * 0.7), uScale * rho * 2.0 / w, uSoft); gl_PointSize = clamp(s, 1.0, 230.0); vC = aC.rgb * mix(1.0, 0.115 / (rho * rho), uSoft) * (1.0 + young * uBurst * 2.2); if (uSoft > 0.5 && aC.w < 0.0) { gl_Position = vec4(3.0, 3.0, 3.0, 1.0); gl_PointSize = 1.0; } }`,
  HDR + `in vec3 vC; out vec4 o; uniform float uGain, uSoft; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0) discard; float w = 1.0 - r; o = vec4(vC * uGain * mix(exp(-r * 2.4), w * w * w, uSoft), 0.0); }`));
  let S0 = null;
  function build() {
    const r = E.mulberry32(31), g = () => { const a = Math.sqrt(-2 * Math.log(1 - r())), b = r() * TAU; return a * Math.cos(b); }, st = new Float32Array(NP * 6), col = new Float32Array(NP * 4);
    const disc = [[MW, v3.norm([0.25, 0.86, 0.44]), 3.4, 19, 0, 0.46], [M31, v3.norm([-0.62, 0.62, 0.48]), 5.2, 30, 1, 0.54]]; let n = 0;
    disc.forEach(([gal, nrm, h, rmax, who, share], q) => {
      const count = q ? NP - n : Math.round(NP * share), a = v3.norm(v3.cross(nrm, [0.2, 0.3, 0.93])), b = v3.cross(nrm, a), c0 = track[0][who], v0 = v3.mul(v3.sub(track[1][who], track[0][who]), 1 / DT);
      for (let i = 0; i < count; i++, n++) {
        const bulge = r() < 0.16; let R; do { R = bulge ? Math.abs(g()) * h * 0.42 : -h * Math.log(1 - r() * r() * 0 - r()); } while (R > rmax || R < 0.12);
        const arm = !bulge && r() < 0.62, th = arm ? (r() < 0.5 ? 0 : Math.PI) + 3.0 * Math.log(1 + R / 3) * (q ? -1 : 1) + g() * 0.30 : r() * TAU, z = g() * (bulge ? h * 0.22 : 0.25);
        const vc = Math.sqrt(gal.m * R) / (R + gal.a) * (bulge ? 0.72 : 1), er = v3.add(v3.mul(a, Math.cos(th)), v3.mul(b, Math.sin(th))), et = v3.add(v3.mul(a, -Math.sin(th)), v3.mul(b, Math.cos(th))), disp = bulge ? vc * 0.45 : 9;
        const p = v3.add(c0, v3.add(v3.mul(er, R), v3.mul(nrm, z))), v = v3.add(v0, v3.add(v3.mul(et, vc + g() * disp), v3.add(v3.mul(er, g() * disp), v3.mul(nrm, g() * disp * 0.6)))); st.set([...p, ...v], n * 6);
        const age = bulge ? 1 : clamp(1 - R / (h * 2.6), 0, 1), warm = [1.0, 0.60, 0.28], cool = q ? [0.50, 0.68, 1.0] : [0.34, 0.60, 1.0], pink = [1.0, 0.20, 0.42], cc = arm && r() < 0.08 ? pink : v3.lerp(cool, warm, age), l = (0.55 + 0.75 * r()) * (bulge ? 0.085 : clamp(0.10 + 0.46 * R / h, 0.10, 1.10)), w = 0.02 + 0.97 * r(); col.set([cc[0] * l, cc[1] * l, cc[2] * l, bulge || R < h * 0.5 ? -w : w], n * 4);
      }
    });
    const buf = [0, 1, 2].map((i) => { const h = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, h); gl.bufferData(gl.ARRAY_BUFFER, i === 2 ? col : i === 0 ? st : st.byteLength, i === 2 ? gl.STATIC_DRAW : gl.DYNAMIC_COPY); return h; });
    const vao = [0, 1].map((i) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, buf[i]); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindBuffer(gl.ARRAY_BUFFER, buf[2]); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 16, 0); return v; });
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null); S0 = { st, buf, vao, cur: 0, step: 0, tf: gl.createTransformFeedback() };
  }
  function advance(want) {
    if (!S0) build(); want = clamp(Math.round(want), 0, STEPS);
    if (want < S0.step - 1) { gl.bindBuffer(gl.ARRAY_BUFFER, S0.buf[S0.cur]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, S0.st); gl.bindBuffer(gl.ARRAY_BUFFER, null); S0.step = 0; }
    if (want <= S0.step) return; const q = pSim(), most = E.tier() === 0 ? 60 : 260; gl.useProgram(q.p); gl.uniform4f(q.u.uM, MW.m, MW.a, M31.m, M31.a); gl.uniform1f(q.u.uDt, DT); gl.enable(gl.RASTERIZER_DISCARD);
    for (let i = 0; i < most && S0.step < want; i++) {
      const [a0, b0] = track[S0.step], [a1, b1] = track[S0.step + 1]; gl.uniform3fv(q.u.uA0, a0); gl.uniform3fv(q.u.uB0, b0); gl.uniform3fv(q.u.uA1, a1); gl.uniform3fv(q.u.uB1, b1);
      gl.bindVertexArray(S0.vao[S0.cur]); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, S0.tf); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, S0.buf[1 - S0.cur]); gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, NP); gl.endTransformFeedback(); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); S0.cur = 1 - S0.cur; S0.step++;
    }
    gl.disable(gl.RASTERIZER_DISCARD); gl.bindVertexArray(E.emptyVAO);
  }
  /* forty futures: the same fall, with a different unseen sideways push each time */
  const FUT = (() => { const r = E.mulberry32(12), out = []; for (let i = 0; i < 40; i++) { let p = [770, 0], v = [-110, 4 + 68 * ((i + r() * 0.8) / 40)], pts = [], hit = false; const mt = MW.m + M31.m, dip_ = r() * 0.9 - 0.45, h = 0.02; for (let t = 0; t < 10 / GYR && !hit; t += h) { const d = Math.hypot(p[0], p[1]), fr = 1.5 * Math.exp(-d / 40), a = -mt * 0.72 / (d * (d + 60) ** 2); v = [v[0] + (a * p[0] - fr * v[0]) * h, v[1] + (a * p[1] - fr * v[1]) * h]; p = [p[0] + v[0] * h, p[1] + v[1] * h]; if (pts.length === 0 || Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1]) > 9) pts.push([p[0], p[1] * Math.cos(dip_), p[1] * Math.sin(dip_)]); if (d < 24) hit = true; } out.push({ pts, hit }); } return out; })();
  const step = (x) => (x.b === 1 ? lerp(0, 0.42, smooth(x.u) * 0.5 + x.u * 0.5) : x.b === 2 ? lerp(0.42, 1, x.u) : 0) * STEPS;
  O.add('andromeda', {
    q: ['هل ستصطدم مجرتنا بأندروميدا؟', 'Will our galaxy collide with Andromeda?'], kind: 'film', sky: 0.25, neb: 0.3,
    beats: [
      { s: 10, ar: 'أقرب مجرة كبيرة إلينا تقترب منا *110 كيلومترات كل ثانية*. اسمها أندروميدا.', en: 'The nearest large galaxy is coming closer by *110 kilometres every second*. Its name is Andromeda.' },
      { s: 14, ar: 'لو التقتا فلن تتصادم النجوم، فالمسافات بينها هائلة. لكن الجاذبية *ستمزّق الشكلين*.', en: 'If they meet, the stars will not crash: the gaps between them are vast. But gravity *will tear both shapes apart*.' },
      { s: 13, ar: 'وبعد مليارات السنين تهدأ العاصفة في *مجرة واحدة* كبيرة بلا أذرع.', en: 'Billions of years later the storm settles into *a single* large galaxy without arms.' },
      { s: 12, ar: 'لكن هل سيحدث ذلك؟ دراسة عام 2025 قدّرت الاحتمال بنحو *النصف* خلال 10 مليارات سنة، والنقاش مستمر.', en: 'But will it happen? A 2025 study put the odds at about *one in two* within 10 billion years, and the debate goes on.' },
    ],
    cam(x) {
      const tall = E.isPortrait(), b = x.b;
      if (b === 0) return mixCam(x, 'c', orbit(x, [0, 0, 0], Math.PI / 2 - 0.5 + x.t * 0.012, 0.42, fit(tall ? 250 : 430, tall ? 455 : 250, 40) * lerp(0.80, 1, smooth(x.u * 1.4)), 40, { up: tall ? v3.norm([1, 0.25, 0]) : UP, near: 4, far: 20000 }), 3);
      if (b === 3) return mixCam(x, 'f', orbit(x, [330, 10, 0], Math.PI / 2 + 0.12 * Math.sin(x.t * 0.15), 0.5, fit(tall ? 285 : 470, tall ? 545 : 260, 40), 40, { up: tall ? v3.norm([1, 0.2, 0]) : UP, near: 4, far: 20000 }), 2.6);
      const T = track[clamp(Math.round(step(x)), 0, STEPS)], sep = v3.len(v3.sub(T[0], T[1])), half = clamp(sep * 0.56 + 24, 42, 112);
      return mixCam(x, 's', orbit(x, [0, 0, 0], 1.15 + x.t * 0.022, 0.52, fit(half, half * 0.92, 40), 40, { up: tall ? v3.norm(v3.lerp([1, 0.35, 0], UP, smooth((x.b - 1 + x.u) / 1.2))) : UP, near: 2, far: 9000 }), 1.4);
    },
    draw(c, x) {
      const b = x.b; glow();
      if (b === 0) {                                                                                            // true distance against true size: about 25 galaxies would fit in the gap
        const f = x.t * 0.7; line(seg([-385, 0, 0], [385, 0, 0], 60), [0.7, 0.82, 1.0], 1.1, 0.35, { dash: [1, 1] }); for (let i = 0; i < 3; i++) { const q = 330 - ((f * 60 + i * 200) % 600); line([[q + 16, 9, 0], [q, 0, 0], [q + 16, -9, 0]], [1.0, 0.82, 0.55], 1.8, 0.6); } drawLines();
        O.kit.tools.galaxyAt([-385, 0, 0], 40, 0.95, 0.4, sim.realTime * 0.02, 0.62); O.kit.tools.galaxyAt([385, 0, 0], 60, 0.75, -0.9, 1.5 - sim.realTime * 0.02, 0.66);
        label(v3.add([-385, 0, 0], v3.mul(cam.basis.y, 48)), tx('درب التبانة', 'the Milky Way'), tx('نحن هنا', 'we are here'), GOLD, true, 1); label(v3.add([385, 0, 0], v3.mul(cam.basis.y, 68)), tx('أندروميدا', 'Andromeda'), tx('2.5 مليون سنة ضوئية', '2.5 million light-years away'), SKY, true, 1); return;
      }
      if (b === 3) {
        const g = clamp((x.u - 0.06) / 0.62, 0, 1);
        FUT.forEach((f, i) => { const n = Math.max(2, Math.ceil(f.pts.length * g)), col = f.hit ? [1.0, 0.58, 0.30] : [0.42, 0.68, 1.0]; line(f.pts.slice(0, n), col, 1.5, 0.44, { alpha: (q) => 0.35 + 0.65 * q }); if (n > 2) dot(f.pts[Math.min(n, f.pts.length) - 1], col, 9, 1.1); });
        drawLines(); drawDots(); O.kit.tools.galaxyAt([0, 0, 0], 34, 0.95, 0.4, sim.realTime * 0.02, 0.62); O.kit.tools.galaxyAt([770, 0, 0], 48, 0.75, -0.9, 1.5, 0.62);
        label(v3.mul(cam.basis.y, -46), tx('درب التبانة', 'the Milky Way'), '', GOLD, true, 1); label(v3.add([770, 0, 0], v3.mul(cam.basis.y, 58)), tx('أندروميدا اليوم', 'Andromeda today'), '', SKY, true, 1);
        const a = smooth((x.s - 4) / 1.5); label([40, -46, 0], tx('مسارات تندمج', 'paths that merge'), '', '#ffb084', false, a); label([90, 210, 0], tx('مسارات تنجو', 'paths that miss'), tx('رسم توضيحي: 40 مستقبلًا محتملًا', 'an illustration of 40 possible futures'), '#9cc2ff', false, a); return;
      }
      advance(step(x)); glow();
      const T = track[S0.step], sep = v3.len(v3.sub(T[0], T[1])), n1 = Math.round(NP * 0.46), nS = E.desk || E.tier() > 1 ? 1500 : E.tier() === 1 ? 900 : 520, burst = smooth((step(x) / STEPS - 0.14) / 0.10) * (1 - smooth((step(x) / STEPS - 0.62) / 0.3));
      const q = pStar(), k = { uVP: cam.vp, uPx: px(), uScale: cam.focal, uBurst: burst }, dens = Math.sqrt(42000 / NP); gl.bindVertexArray(S0.vao[S0.cur]);
      use(q, Object.assign(k, { uSoft: 1, uGain: 1500 / nS })); gl.drawArrays(gl.POINTS, 0, nS); gl.drawArrays(gl.POINTS, n1, Math.round(nS * 1.25));
      use(q, Object.assign(k, { uSoft: 0, uGain: 0.62 * dens })); gl.drawArrays(gl.POINTS, 0, NP); gl.bindVertexArray(E.emptyVAO);
      const apart = clamp((sep - 34) / 40, 0, 1) * (b === 1 ? 1 : 0.6); label(v3.add(T[0], v3.mul(cam.basis.y, 21)), tx('درب التبانة', 'the Milky Way'), '', GOLD, true, apart); label(v3.add(T[1], v3.mul(cam.basis.y, 30)), tx('أندروميدا', 'Andromeda'), '', SKY, true, apart);
    },
    count(x) {
      if (x.b === 0) return { k: ['تقترب منا كل ثانية', 'Closer every second by'], v: '110', u: ['كم', 'km'] };
      if (x.b === 3) return { k: ['احتمال الاندماج', 'Chance of merging'], v: '≈ 50', u: ['%', '%'], sub: ['خلال 10 مليارات سنة', 'within 10 billion years'] };
      return { k: ['لو التقتا: بعد', 'If they meet: in'], v: num(4.0 + (step(x) * DT) * GYR, 1), u: ['مليار سنة', 'billion years'] };
    },
    facts: () => [['المسافة إليها', 'Distance', '2.5 ' + tx('مليون سنة ضوئية', 'M ly')], ['سرعة الاقتراب', 'Approach speed', '110 km/s'], ['احتمال الاندماج', 'Chance of merging', tx('نحو النصف', 'about half')], ['خلال', 'Within', '10 ' + tx('مليارات سنة', 'B yr')], ['نجوم في المحاكاة', 'Stars simulated', num(NP)], ['المصدر', 'Source', 'Sawala et al. 2025']],
  });
}

/* ═════════ chapters for the older deep-sky stories: the same scenes, told as questions ═════════ */
{
  const fig = (k, v, u, sub) => ({ k, v, u, sub }), T = O.addTale;
  T('pulsar', {
    q: ['أي نجم يدور 716 مرة في الثانية؟', 'Which star spins 716 times a second?'], kind: 'reel',
    beats: [
      { s: 10, ar: 'حين يموت نجم عملاق قد يبقى منه قلب بعرض مدينة، لكنه *أثقل من الشمس*. وهذا القلب يدور.', en: 'When a giant star dies it can leave a heart as wide as a city, yet *heavier than the Sun*. And that heart spins.' },
      { s: 10, ar: 'ومن قطبيه المغناطيسيين يخرج شعاعان كمنارة بحرية. كلما مرّ أحدهما بنا التقطنا *نبضة*.', en: 'Two beams leave its magnetic poles, like a lighthouse. Each time one sweeps past us we pick up *a pulse*.' },
      { s: 10, ar: 'هذا نابض السرطان، يدور 30 مرة في الثانية. رأى الناس انفجار نجمه *سنة 1054* في وضح النهار.', en: 'This is the Crab pulsar, 30 turns a second. People saw its star explode *in 1054*, in broad daylight.' },
      { s: 10, ar: 'وأسرع نابض معروف يدور *716 مرة في الثانية*. سطحه يندفع بأكثر من عُشر سرعة الضوء.', en: 'The fastest one known turns *716 times a second*. Its surface moves at more than a tenth of the speed of light.' },
    ],
    count: (x) => fig(['دورات في الثانية', 'Turns per second'], ['1.4', '11', '30', '716'][x.b], ['دورة', 'turns']),
  });
  T('trappist', {
    q: ['هل توجد سبع أراضٍ حول نجم واحد؟', 'Are there seven Earths around one star?'], kind: 'reel',
    beats: [
      { s: 11, ar: 'على بعد *40 سنة ضوئية* نجم أحمر صغير، تدور حوله سبعة كواكب صخرية قريبة من حجم الأرض.', en: 'Forty light-years away a small red star has *seven rocky planets*, all close to the size of the Earth.' },
      { s: 10, ar: 'النظام كله أصغر من *مدار عطارد*. والسنة على أقرب كواكبه يوم ونصف فقط.', en: 'The whole system would fit inside *the orbit of Mercury*. A year on its nearest planet lasts a day and a half.' },
      { s: 10, ar: 'ثلاثة منها داخل *المنطقة الصالحة للحياة*، حيث يمكن أن يبقى الماء سائلًا.', en: 'Three of them sit in the *habitable zone*, where water could stay liquid.' },
      { s: 10, ar: 'ولو وقفت على أحدها لرأيت جيرانه في السماء، وقد يبدو بعضها *أكبر من قمرنا*.', en: 'Standing on one of them you would see its neighbours in the sky, some of them *larger than our Moon*.' },
    ],
    count: () => fig(['المسافة إليه', 'How far it is'], '40', ['سنة ضوئية', 'light-years']),
  });
  T('kilonova', {
    q: ['من أين جاء الذهب في خاتمك؟', 'Where did the gold in your ring come from?'], kind: 'reel',
    beats: [
      { s: 11, ar: 'نجمان نيوترونيان، كل منهما بعرض مدينة و*أثقل من الشمس*، يدور أحدهما حول الآخر.', en: 'Two neutron stars, each as wide as a city and *heavier than the Sun*, circle one another.' },
      { s: 11, ar: 'تأخذ أمواج الجاذبية من طاقتهما، فيقتربان ويتسارعان حتى *مئات الدورات في الثانية*.', en: 'Gravitational waves drain their energy, so they close in and speed up to *hundreds of orbits a second*.' },
      { s: 8, ar: 'ثم يندمجان، ويولد في لحظات *ذهب وبلاتين* يفوق وزنه وزن الأرض. رُصد اندماج كهذا عام 2017.', en: 'Then they merge, and *gold and platinum* outweighing the Earth are born in moments. One was seen in 2017.' },
    ],
    count(x) { const tau = Math.min(x.t / 22, 1), a = Math.max(22 * Math.pow(1 - tau, 0.25), 1.6); return x.b === 2 ? fig(['رُصد اندماج كهذا عام', 'One was observed in'], '2017', ['', '']) : fig(['المسافة بينهما', 'Distance between them'], num(a * 14), ['كم', 'km']); },
  });
  T('threebody', {
    q: ['لماذا لا نستطيع التنبؤ بحركة ثلاثة أجسام؟', 'Why can no one predict three bodies?'], kind: 'reel',
    beats: [
      { s: 10, ar: 'جسمان يدور أحدهما حول الآخر حركتهما منتظمة، ويمكن حسابها *لملايين السنين*.', en: 'Two bodies circling each other move like clockwork, predictable *for millions of years*.' },
      { s: 10, ar: 'أضف إليهما ثالثًا فينهار النظام: *لا معادلة عامة* تخبرك أين ستكون بعد زمن طويل.', en: 'Add a third and the order breaks: *no general formula* says where they will be much later.' },
      { s: 10, ar: 'فرق أصغر من شعرة في البداية يصنع *نهاية مختلفة تمامًا*. هذه هي الفوضى.', en: 'A difference thinner than a hair at the start leads to *a completely different ending*. This is chaos.' },
      { s: 10, ar: 'وغالبًا ما ينتهي الأمر بأن *يُقذف أحدها* بعيدًا، ويبقى الاثنان معًا.', en: 'It often ends with *one thrown out* for good, while the other two stay together.' },
    ],
    count: () => { const f = O.facts[2], v = f ? String(f[2]).replace(/<[^>]*>|km\/s/g, '').trim() : ''; return fig(['سرعة أسرعها', 'The fastest one'], v ? num(+v) : '—', ['كم/ث', 'km/s']); },
  });
  T('ton618', {
    q: ['كم يبلغ حجم ثقب أسود بكتلة 66 مليار شمس؟', 'How big is a black hole of 66 billion Suns?'], kind: 'film',
    beats: [
      { s: 9, ar: 'هذه مجموعتنا الشمسية كلها، حتى *مدار نبتون*. والآن ابتعد قليلًا.', en: 'This is our whole Solar System, out to *the orbit of Neptune*. Now step back.' },
      { s: 14, ar: 'هذا TON 618، من أضخم الثقوب السوداء المعروفة. أفقه أعرض من مدار نبتون *43 مرة*.', en: 'This is TON 618, one of the most massive black holes known. Its horizon is *43 times* wider than the orbit of Neptune.' },
      { s: 13, ar: 'الضوء نفسه، أسرع ما في الكون، يحتاج *15 يومًا* ليقطعه من طرف إلى طرف.', en: 'Light itself, the fastest thing there is, needs *15 days* to cross it from side to side.' },
    ],
    count: (x) => (x.b === 2 ? fig(['الضوء يعبره في', 'Light crosses it in'], '15', ['يومًا', 'days']) : fig(['كتلته', 'Its mass'], '66', ['مليار شمس', 'billion Suns'])),
  });
  T('symphony', {
    q: ['كيف يبدو الكون لو اجتمعت عجائبه؟', 'What if the wonders of the cosmos met in one place?'], kind: 'film',
    beats: [
      { s: 12, ar: 'في الوسط ثقب أسود *يلوي الضوء* حوله، فترى ما خلفه وما تحته في الوقت نفسه.', en: 'In the middle a black hole *bends light* around itself, so you see behind it and beneath it at once.' },
      { s: 11, ar: 'وحوله نابض يدور كمنارة، يكنس الفضاء *بشعاعيه* مرة بعد مرة.', en: 'Around it a pulsar turns like a lighthouse, sweeping space *with its beams* again and again.' },
      { s: 11, ar: 'ونجمان نيوترونيان يقتربان، فيهتز *نسيج الزمكان* تحتهما.', en: 'Two neutron stars close in, and *the fabric of spacetime* trembles beneath them.' },
      { s: 14, ar: 'ثم يندمجان في ومضة تصنع الذهب. المشهد متخيّل، لكن *كل قطعة فيه حقيقية*.', en: 'Then they merge in a flash that makes gold. The scene is imagined, but *every piece of it is real*.' },
    ],
    count(x) { const tau = Math.min(x.t / 34, 1), s = Math.max(10 * Math.pow(1 - tau, 0.28), 1); return x.t >= 34 ? fig(['ظواهر في مشهد واحد', 'Wonders in one scene'], '5', ['', '']) : fig(['بين النجمين', 'Between the two stars'], num(s * 14), ['كم', 'km']); },
  });
  const SZ = [['عطارد', 'Mercury', 0.383], ['المريخ', 'Mars', 0.532], ['الزهرة', 'Venus', 0.949], ['الأرض', 'Earth', 1], ['نبتون', 'Neptune', 3.88], ['أورانوس', 'Uranus', 4.01], ['زحل', 'Saturn', 9.45], ['المشتري', 'Jupiter', 11.21], ['الشمس', 'The Sun', 109]];
  T('sizes', {
    q: ['كم أرضًا تتسع لها الشمس؟', 'How many Earths fit inside the Sun?'], kind: 'film',
    beats: [
      { s: 14.4, ar: 'نبدأ بالعوالم الصخرية: عطارد ثم المريخ ثم الزهرة، وأكبرها *الأرض*.', en: 'We start with the rocky worlds: Mercury, Mars, Venus, and the largest of them, *the Earth*.' },
      { s: 14.4, ar: 'ثم العمالقة. المشتري وحده أعرض من الأرض *11 مرة*.', en: 'Then come the giants. Jupiter alone is *11 times* as wide as the Earth.' },
      { s: 15.5, ar: 'أما الشمس فتصطف على عرضها 109 أراضٍ، ويتسع جوفها لنحو *1.3 مليون أرض*.', en: 'As for the Sun, 109 Earths fit across it, and about *1.3 million* fit inside.' },
    ],
    count(x) { const i = x.t > 31.5 ? 8 : Math.min(7, Math.round(x.t / 3.6)), z = SZ[i]; return fig([z[0], z[1]], '×' + (z[2] >= 10 || z[2] === 1 ? num(z[2]) : num(z[2], 2)), ['عرض الأرض', 'the width of the Earth']); },
  });
}
})();
