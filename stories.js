/* Orbital Loom X — deep-sky stories
 * © 2026 Yousif Anwar Alkmali (يوسف أنور الكمالي) — MIT License
 *
 * Nine extra scenes drawn in their own space centred on the origin:
 * pulsar, TRAPPIST-1, kilonova, three black holes, TON 618, cosmic symphony, parade of sizes,
 * and the endless odyssey (a planetary system generated from physics, different every time).
 * The engine (script.js) owns the camera, sky, bloom and HUD; this file only
 * draws the scene and reports a few live facts.
 */
(() => {
  'use strict';
  const E = window.__olx;
  if (!E) return;
  const { gl, program, use, P, v3, cam, sim, S, T, project, mulPoint, mulDir, basisMat, drawBody, clamp, lerp } = E;
  const SH = window.SH, TAU = Math.PI * 2;
  const HDR = '#version 300 es\nprecision highp float;\n';

  /* ── screen-space ribbon for orbits and trails (positions projected on the CPU) ── */
  const pPath = program(HDR + `layout(location=0) in vec3 aP; layout(location=1) in vec2 aS; out vec2 vS;
    void main(){ vS = aS; gl_Position = vec4(aP, 1.0); }`,
  HDR + `in vec2 vS; out vec4 o; uniform vec3 uColor; uniform float uGain;
    void main(){ float e = 1.0 - vS.x * vS.x; o = vec4(uColor * e * e * vS.y * uGain, 0.0); }`);
  const pathVAO = gl.createVertexArray(), pathBuf = gl.createBuffer();
  gl.bindVertexArray(pathVAO); gl.bindBuffer(gl.ARRAY_BUFFER, pathBuf);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
  gl.bindVertexArray(null);
  let pathArr = new Float32Array(4096);
  /* opts: fade (alpha rises tail→head), dash (segments per dash) */
  function drawPath(pts, color, widthPx, gain, opts) {
    const n = pts.length; if (n < 2) return;
    const [W, H] = E.size(), vp = cam.vp, o = opts || {};
    if (pathArr.length < n * 10) pathArr = new Float32Array(n * 10);
    const sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), ok = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12], y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13];
      const z = vp[2] * p[0] + vp[6] * p[1] + vp[10] * p[2] + vp[14], w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
      ok[i] = w > 0.02 ? 1 : 0; const iw = 1 / Math.max(w, 0.02);
      sx[i] = x * iw; sy[i] = y * iw; sz[i] = z * iw;
    }
    let k = 0;
    for (let i = 0; i < n; i++) {
      const a = Math.max(i - 1, 0), b = Math.min(i + 1, n - 1);
      let dx = (sx[b] - sx[a]) * W, dy = (sy[b] - sy[a]) * H; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const nx = -dy * widthPx / W, ny = dx * widthPx / H;
      let al = ok[i] && ok[a] && ok[b] ? 1 : 0;
      if (o.fade) al *= Math.pow(i / (n - 1), o.fade);
      if (o.dash && (Math.floor(i / o.dash) & 1)) al = 0;
      pathArr[k++] = sx[i] + nx; pathArr[k++] = sy[i] + ny; pathArr[k++] = sz[i]; pathArr[k++] = 1; pathArr[k++] = al;
      pathArr[k++] = sx[i] - nx; pathArr[k++] = sy[i] - ny; pathArr[k++] = sz[i]; pathArr[k++] = -1; pathArr[k++] = al;
    }
    gl.bindVertexArray(pathVAO); gl.bindBuffer(gl.ARRAY_BUFFER, pathBuf);
    gl.bufferData(gl.ARRAY_BUFFER, pathArr.subarray(0, k), gl.DYNAMIC_DRAW);
    use(pPath, { uColor: color, uGain: gain });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2);
  }
  function circle(c, a1, a2, r, n) {
    const out = [];
    for (let i = 0; i <= n; i++) { const t = i / n * TAU, cs = Math.cos(t) * r, sn = Math.sin(t) * r; out.push([c[0] + a1[0] * cs + a2[0] * sn, c[1] + a1[1] * cs + a2[1] * sn, c[2] + a1[2] * cs + a2[2] * sn]); }
    return out;
  }

  /* ── sprites: 0 soft glow · 1 black hole with photon ring · 2 expanding shell ── */
  const pSprite = program(SH.VS_BILL, HDR + `in vec2 vQ; out vec4 o; uniform vec3 uTint; uniform float uGain, uParam; uniform int uMode;
    void main(){
      float r = length(vQ); if (r > 1.0) discard;
      float edge = 1.0 - smoothstep(0.86, 1.0, r);
      if (uMode == 0) { float win = (1.0 - r) * (1.0 - r); float f = exp(-r * 8.0) * 2.4 * (1.0 - r) + win * win * 0.75; o = vec4(uTint * f * uGain, 0.0); }   // reaches zero smoothly: no rim
      else if (uMode == 1) {
        float hole = 1.0 - smoothstep(0.30, 0.33, r);
        float ring = exp(-pow((r - 0.36) / 0.035, 2.0)) * 5.0 + exp(-max(r - 0.36, 0.0) * 7.0) * 0.8 * step(0.33, r);
        o = vec4(uTint * ring * uGain * edge * (1.0 - hole), hole);
      } else {
        float sh = exp(-pow((r - uParam) / 0.05, 2.0)) + exp(-pow((r - uParam * 0.8) / 0.12, 2.0)) * 0.35;
        o = vec4(uTint * sh * uGain * edge, 0.0);
      }
    }`);
  function sprite(pos, size, mode, tint, gain, param) {
    use(pSprite, { uView: cam.view, uProj: cam.proj, uCenter: pos, uQuad: size, uMode: mode, uTint: tint, uGain: gain, uParam: param || 0 });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function corona(pos, size, tint, gain) {
    use(P.corona, { uView: cam.view, uProj: cam.proj, uCenter: pos, uQuad: size, uDisc: 0, uTime: sim.realTime, uGain: gain, uAudio: 0, uTint: tint });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /* ── pulsar: ray-traced lighthouse beams ── */
  const pPulsar = program(SH.VS_FULL, HDR + `in vec2 vUv; out vec4 o;
    uniform vec3 uCam, uFwd, uRight, uUp, uAxis; uniform vec2 uTan; uniform float uFlash;
    float beam(vec3 ro, vec3 rd, vec3 ax){
      float b = dot(rd, ax), d0 = dot(ro, rd), d1 = dot(ro, ax), den = max(1.0 - b * b, 1e-3);
      float t = (b * d1 - d0) / den, s = (d1 - b * d0) / den;
      if (t < 0.0) return 0.0;
      float dist = length(ro + rd * t - ax * s), as = abs(s), rad = 0.22 + as * 0.075;
      return exp(-dist * dist / (rad * rad)) * exp(-as / 36.0) * smoothstep(0.6, 2.4, as) * min(1.0 / sqrt(den), 5.0);
    }
    void main(){
      vec2 n = vUv * 2.0 - 1.0;
      vec3 rd = normalize(uFwd + n.x * uTan.x * uRight + n.y * uTan.y * uUp);
      float tc = max(-dot(uCam, rd), 0.0), dm = length(uCam + rd * tc);
      float star = exp(-dm * dm / 0.5) * 9.0 + exp(-dm / 2.2) * 0.55 + exp(-dm / 9.0) * 0.10;
      vec3 col = vec3(0.72, 0.86, 1.0) * star * (1.0 + uFlash * 5.0);
      col += vec3(0.45, 0.68, 1.0) * beam(uCam, rd, uAxis) * 1.6;
      col += vec3(0.9, 0.95, 1.0) * uFlash * exp(-dm / 14.0) * 1.5;
      o = vec4(col, 0.0);
    }`);

  /* ── labels (own pool, same styling as the engine's) ── */
  /* a name keeps its own element for as long as it is on the screen, so no word ever turns into another one in place */
  const pool = [], byName = new Map(); let used = 0, tickNo = 0, asked = new Map();
  /* inside an Arabic page a figure and its Latin unit (32 M☉, 1.05 R⊕) are isolated, or the two trade places */
  const apart = (s) => (S.language === 1 ? s : s.replace(/[\d.,]+(?: [A-Za-z☉⊕]+)+/g, '\u2066$&\u2069'));
  function label(pos, name, sub, color, center, alpha) {
    if (!used) { tickNo++; asked = new Map(); }
    used++;
    const base = st.id + name.replace(/[\d.,\u0660-\u0669]+/g, '#'), nth = asked.get(base) || 0, key = base + '|' + nth; asked.set(base, nth + 1);
    let el = byName.get(key);
    if (!el) {
      el = pool.find((e) => tickNo - e._tick > 1 && !(e._a > 0.02));
      if (el) byName.delete(el._name); else { el = document.createElement('div'); el.innerHTML = '<span class="tick"></span><div class="n"></div><div class="d"></div>'; E.labelLayer.appendChild(el); pool.push(el); }
      el._name = key; el._spot = 0; el._a = 0; byName.set(key, el);
      el.style.transition = 'none'; el.style.opacity = 0; el._op = '0'; void el.offsetWidth; el.style.transition = '';
    }
    el._tick = tickNo;
    const cls = 'lbl ' + (center ? 'bh' : 'planet'); if (el._cls !== cls) { el._cls = cls; el.className = cls; }
    const nEl = el.children[1], dEl = el.children[2];
    const n = apart(name), d = apart(sub || '');
    if (nEl.textContent !== n) nEl.textContent = n;
    if (dEl.textContent !== d) dEl.textContent = d;
    if (el._c !== color) { el._c = color; el.style.setProperty('--c', color || '#fff'); }
    E.place(el, project(cam.vp, pos), E.immersive() || (S.showLabels && S.hudLayout !== 2) ? E.fade() * (alpha === undefined ? 1 : alpha) : 0, center ? 0 : 6, center ? -4 : 0, center, 100 - used);
  }
  const tx = (ar, en) => (S.language === 1 ? en : S.language === 2 && !E.isPortrait() ? `${ar} · \u2066${en}\u2069` : ar);

  /* ── fabric helper ── */
  const FAB_L = 62, NO_ORB = new Array(8).fill(1e5);
  let fabM = new Array(36).fill(0);
  function setMasses(list) { fabM = new Array(36).fill(0); list.forEach((m, i) => { fabM[i * 4] = m[0]; fabM[i * 4 + 1] = m[1]; fabM[i * 4 + 2] = m[2]; fabM[i * 4 + 3] = m[3]; }); for (let i = list.length; i < 9; i++) fabM[i * 4 + 3] = 1; }
  function well(x, z) { let d = 0; for (let i = 0; i < 9; i++) { const dx = x - fabM[i * 4], dz = z - fabM[i * 4 + 1]; d += fabM[i * 4 + 2] / Math.sqrt(dx * dx + dz * dz + fabM[i * 4 + 3] ** 2); } return d; }
  let fabL = FAB_L;
  const depth = (x, z) => Math.max(well(x, z) - well(fabL, 0), 0);
  function drawFabric(color, wave, gain, o) {
    o = o || {};
    gl.bindVertexArray(E.fabricMesh.vao);
    use(P.fabric, { uVP: cam.vp, uSun: o.origin || [0, 0, 0], uE1: [1, 0, 0], uE2: [0, 0, 1], uN: [0, 1, 0], uL: o.L || FAB_L, uMass: fabM, uSpacing: o.spacing || 2.4, uGain: gain || 1, uDK: 1,
      uTime: sim.realTime, uScroll: [0, 0], uColor: color, uOrb: NO_ORB, uWave: wave || [0, 0, 0, 0], uWaveC: o.waveC || [0, 0] });
    gl.drawElements(gl.TRIANGLES, E.fabricMesh.count, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(E.emptyVAO);
  }
  function stateBodies() { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.bindVertexArray(E.emptyVAO); }
  function stateGlow() { gl.depthMask(false); gl.bindVertexArray(E.emptyVAO); }
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const upBasis = () => basisMat({ a1: X, a2: Z, axis: Y });

  const audio = { tick: 0, chirp: 0, boom: 0, notes: [] };
  const ping = (hz, pan, vol) => { if (audio.notes.length < 6) audio.notes.push([hz, pan, vol]); };
  /* what a story tells the sound besides its events: the body in view (0…7 the planets, 8 the Sun), how loud and how high the Sun rings, … */
  const still = () => { audio.planet = -1; audio.sun = 1; audio.sunRate = 1; audio.level = undefined; audio.bodies = null; }; still();
  let facts = [];
  const st = { id: '', t: 0 };
  let ST0 = +(new URLSearchParams(location.search).get('st') || 0);   // ?st=seconds starts a story part-way in

  /* ═════════ pulsar ═════════ */
  const PULSARS = [
    { n: 'PSR B0329+54', hz: 1.4, vis: 0.35, ar: 'نابض عادي', en: 'ordinary pulsar' },
    { n: 'PSR B0833−45 (Vela)', hz: 11.2, vis: 0.8, ar: 'نابض الشراع', en: 'Vela pulsar' },
    { n: 'PSR B0531+21 (Crab)', hz: 29.9, vis: 1.5, ar: 'نابض السرطان', en: 'Crab pulsar' },
    { n: 'PSR J1748−2446ad', hz: 716, vis: 3.0, ar: 'أسرع نابض معروف', en: 'fastest known pulsar' },
  ];
  let pulPhase = 0;
  function pulsar(c) {
    const idx = Math.floor(st.t / 10) % PULSARS.length, pz = PULSARS[idx];
    pulPhase = (pulPhase + c.dt * pz.vis * TAU) % TAU;
    const tilt = 0.62, ax = [Math.sin(tilt) * Math.cos(pulPhase), Math.cos(tilt), Math.sin(tilt) * Math.sin(pulPhase)];
    const toCam = v3.norm(cam.eye), flash = Math.pow(Math.abs(v3.dot(ax, toCam)), 46) * (1 + sim.audio * 1.5) + sim.audio * 0.15;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(E.emptyVAO);
    use(pPulsar, { uCam: cam.eye, uFwd: c.fwd, uRight: c.right, uUp: c.up, uTan: [cam.tanX, cam.tanY], uAxis: ax, uFlash: flash });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // dipole magnetic field lines, locked to the magnetic axis
    const e1 = v3.norm(v3.cross(ax, [0.3, 0.1, 0.9])), e2 = v3.cross(ax, e1);
    for (let j = 0; j < 8; j++) {
      const az = j / 8 * TAU, d = v3.add(v3.mul(e1, Math.cos(az)), v3.mul(e2, Math.sin(az))), L = j % 2 ? 13 : 8, pts = [];
      for (let i = 2; i <= 46; i++) { const th = i / 48 * Math.PI, r = L * Math.sin(th) ** 2; pts.push(v3.add(v3.mul(ax, r * Math.cos(th)), v3.mul(d, r * Math.sin(th)))); }
      drawPath(pts, [0.35, 0.75, 1.0], 1.4 * c.pxScale, 0.22);
    }
    drawPath([v3.mul(Y, -9), v3.mul(Y, 9)], [1, 1, 1], 1.1 * c.pxScale, 0.12, { dash: 1 });
    label([0, 3.2, 0], pz.n, tx(pz.ar, pz.en), '#bfe0ff', true);
    label(v3.mul(ax, 20), tx('حزمة راديوية', 'radio beam'), '', '#8fc4ff');
    label(v3.mul(Y, 9.5), tx('محور الدوران', 'spin axis'), '', '#ffffff');
    audio.tick = pz.hz;
    facts = [['النجم', 'Pulsar', pz.n], ['الدوران', 'Spin', `${pz.hz} <small>${tx('مرة/ث', 'times/s')}</small>`], ['القطر', 'Diameter', '≈ 20 <small>km</small>'],
      ['الكتلة', 'Mass', '≈ 1.4 <small>M☉</small>'], ['العرض', 'Shown', tx('حركة مبطّأة', 'slowed down')], ['ملعقة منه تزن', 'One teaspoon', '≈ 10⁹ <small>t</small>']];
  }

  /* ═════════ TRAPPIST-1 ═════════ */
  const TR = [['b', 4.6, 1.51, 1.12, 0], ['c', 6.3, 2.42, 1.10, 1], ['d', 8.9, 4.05, 0.79, 3], ['e', 11.7, 6.10, 0.92, 2], ['f', 15.4, 9.21, 1.05, 2], ['g', 18.8, 12.35, 1.13, 7], ['h', 24.8, 18.77, 0.76, 0]];
  const TRC = ['#c9b8a6', '#e8c98a', '#d98a66', '#7fc4ff', '#8fd6c0', '#9fb4ff', '#b9c2cc'];
  const trTurns = [];
  function trappist(c) {
    const sunV = mulPoint(cam.view, [0, 0, 0]);
    stateBodies();
    drawBody([0, 0, 0], 1.5, 8, { uBasis: upBasis(), uSpin: sim.realTime * 0.05, uEmis: 4.5, uColor: [1.0, 0.36, 0.14], uSunV: sunV, uRingN: [0, 1, 0] });
    const pos = TR.map((p, i) => { const a = st.t * TAU / p[2] * 0.55 + i * 2.1; return [p[1] * Math.cos(a), 0, p[1] * Math.sin(a)]; });
    TR.forEach((p, i) => drawBody(pos[i], p[3] * 0.5, p[4], { uBasis: upBasis(), uSpin: st.t * 0.3, uEmis: 1, uColor: [0.8, 0.7, 0.6], uSunV: sunV, uRingN: mulDir(cam.view, Y) }));
    stateGlow();
    TR.forEach((p, i) => { const hz = i >= 3 && i <= 5; drawPath(circle([0, 0, 0], X, Z, p[1], 160), hz ? [0.35, 1.0, 0.6] : [0.8, 0.85, 1.0], 1.3 * c.pxScale, hz ? 0.5 : 0.3); });
    [10.3, 21.0].forEach((r) => drawPath(circle([0, 0, 0], X, Z, r, 220), [0.3, 1.0, 0.55], 2.2 * c.pxScale, 0.4, { dash: 3 }));
    drawPath(circle([0, 0, 0], X, Z, 155, 300), [1.0, 0.8, 0.5], 1.4 * c.pxScale, 0.35, { dash: 4 });
    corona([0, 0, 0], 16, [1.0, 0.3, 0.12], 0.9);
    TR.forEach((p, i) => { const n = Math.floor((st.t * TAU / p[2] * 0.55 + i * 2.1) / TAU); if (trTurns[i] !== undefined && n === trTurns[i] + 1) ping(880 * TR[0][2] / p[2], (i - 3) / 4.5, 0.55 + i * 0.09); trTurns[i] = n; });   // one bell per orbit, pitched by its true period
    TR.forEach((p, i) => label(pos[i], E.isPortrait() ? p[0] : 'TRAPPIST-1' + p[0], `${p[2]} ${tx('يوم', 'd')} · ${p[3]} R⊕`, TRC[i]));
    label([0, 2.4, 0], 'TRAPPIST-1', tx('قزم أحمر', 'red dwarf'), '#ff8a66', true);
    label([0, 0, -21], tx('المنطقة الصالحة للحياة', 'Habitable zone'), '', '#6dffa8', true);
    label([0, 0, -155], tx('مدار عطارد للمقارنة', 'Mercury’s orbit, for scale'), '', '#ffd9a0', true);
    audio.tick = 0;
    facts = [['البعد', 'Distance', '40 <small>ly</small>'], ['الكواكب', 'Planets', '7'], ['في المنطقة الصالحة', 'In habitable zone', '3'], ['كتلة النجم', 'Star mass', '0.09 <small>M☉</small>'],
      ['أقصر سنة', 'Shortest year', '1.5 <small>' + tx('يوم', 'days') + '</small>'], ['أطول سنة', 'Longest year', '18.8 <small>' + tx('يوم', 'days') + '</small>']];
  }

  /* ═════════ kilonova ═════════ */
  let kPhase = 0;
  function kilonova(c) {
    const T1 = 22, T2 = 8, t = st.t % (T1 + T2), merged = t >= T1, tau = Math.min(t / T1, 1);
    const a = merged ? 0 : Math.max(22 * Math.pow(1 - tau, 0.25), 1.6), om = Math.min(0.9 * Math.pow(22 / Math.max(a, 1.6), 1.5), 16);
    if (t < 0.1) kPhase = 0;
    kPhase += om * c.dt;
    const m1 = 1.6, m2 = 1.2, M = m1 + m2, r1 = a * m2 / M, r2 = a * m1 / M;
    const p1 = [Math.cos(kPhase) * r1, 0, Math.sin(kPhase) * r1], p2 = [-Math.cos(kPhase) * r2, 0, -Math.sin(kPhase) * r2];
    const tm = t - T1;
    fabL = FAB_L;
    if (merged) setMasses([[0, 0, 92, 3.2]]); else setMasses([[p1[0], p1[2], 52, 2.6], [p2[0], p2[2], 40, 2.6]]);
    p1[1] = -depth(p1[0], p1[2]) + 1.2; p2[1] = -depth(p2[0], p2[2]) + 1.2;
    const amp = (merged ? 2.2 * Math.exp(-tm * 0.7) : 0.2 + 1.9 * tau * tau) + sim.audio * 0.9;
    const wave = [amp, clamp(om * 0.22, 0.22, 1.5), 2 * kPhase + (merged ? tm * 14 : 0), merged ? 3 : a * 0.6 + 3];
    stateBodies(); stateGlow();
    drawFabric([0.45, 0.4, 1.0], wave, 1);
    if (!merged) {
      drawPath(circle([0, p1[1], 0], X, Z, r1, 90), [0.5, 0.9, 1.0], 1.2 * c.pxScale, 0.3);
      drawPath(circle([0, p2[1], 0], X, Z, r2, 90), [1.0, 0.55, 0.9], 1.2 * c.pxScale, 0.3);
      corona(p1, 7, [0.45, 0.85, 1.0], 1.2); corona(p2, 6, [1.0, 0.5, 0.85], 1.2);
      label(p1, tx('النجم أ', 'Star A'), '1.6 M☉', '#8fe3ff'); label(p2, tx('النجم ب', 'Star B'), '1.2 M☉', '#ff9fe0');
    } else {
      const c0 = [0, -depth(0, 0) * 0.35 + 2, 0], f = Math.exp(-tm * 1.6);
      sprite(c0, 52, 0, [1.0, 0.90, 0.74], 3.4 * f * smooth(tm / 0.5) + 0.42);
      sprite(c0, 12 + tm * 11, 2, [0.38, 0.60, 1.0], 0.95 * Math.exp(-tm * 0.30), 0.82);
      sprite(c0, 9 + tm * 6.5, 2, [1.0, 0.40, 0.16], 1.25 * Math.exp(-tm * 0.22), 0.7);
      label([0, c0[1] + 6, 0], tx('كيلونوفا', 'Kilonova'), tx('ذهب · بلاتين · يورانيوم', 'gold · platinum · uranium'), '#ffd27a', true);
      if (tm < 0.1) audio.boom = performance.now();
    }
    audio.tick = 0; audio.chirp = merged ? 0 : 0.02 + tau;
    const fHz = merged ? 0 : 24 * Math.pow(22 / a, 1.5), sepKm = merged ? 0 : a * 14, vc = merged ? 0 : Math.min(0.04 + 0.34 * tau * tau, 0.38);
    facts = [['المسافة بينهما', 'Separation', merged ? '—' : `${sepKm.toFixed(0)} <small>km</small>`], ['دورات في الثانية', 'Orbits per second', merged ? '—' : fHz.toFixed(0)],
      ['السرعة', 'Speed', merged ? '—' : `${(vc * 100).toFixed(0)}% <small>c</small>`], ['أمواج الجاذبية', 'Gravitational waves', `${(amp / 2.2 * 100).toFixed(0)}%`],
      ['الحالة', 'Status', merged ? tx('اندماج!', 'Merged!') : tx('اقتراب لولبي', 'Inspiral')], ['حدث مرصود', 'Observed event', 'GW170817']];
  }

  /* ═════════ three black holes ═════════ */
  let tb = null;
  function tbInit() {
    const r = () => Math.random() - 0.5;
    tb = { m: [3.2, 2.6, 2.0], p: [[-11, 4 + r() * 3], [10, 6 + r() * 3], [1 + r() * 4, -11]], v: [[0.6 + r(), -1.6], [-1.2, 0.9 + r()], [1.4, 0.8]], tr: [[], [], []], t: 0, out: 0, vmax: 0 };
    const M = tb.m[0] + tb.m[1] + tb.m[2]; let cx = 0, cz = 0, vx = 0, vz = 0;
    tb.m.forEach((m, i) => { cx += m * tb.p[i][0]; cz += m * tb.p[i][1]; vx += m * tb.v[i][0]; vz += m * tb.v[i][1]; });
    tb.p.forEach((p, i) => { p[0] -= cx / M; p[1] -= cz / M; tb.v[i][0] -= vx / M; tb.v[i][1] -= vz / M; });
    tb.e0 = tbEnergy();
  }
  /* Yoshida's fourth-order symplectic integrator (1990): three leapfrog steps whose errors cancel, so the energy of the
     system does not drift. The step shrinks as two holes approach each other, where the forces change fastest. */
  const TBG = 55, TBS = 1.4, Y1 = 1 / (2 - Math.cbrt(2)), Y0 = -Math.cbrt(2) * Y1;
  function tbKick(h) {
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
      const dx = tb.p[j][0] - tb.p[i][0], dz = tb.p[j][1] - tb.p[i][1], d2 = dx * dx + dz * dz + TBS, f = TBG * h / (d2 * Math.sqrt(d2));
      tb.v[i][0] += f * tb.m[j] * dx; tb.v[i][1] += f * tb.m[j] * dz; tb.v[j][0] -= f * tb.m[i] * dx; tb.v[j][1] -= f * tb.m[i] * dz;
    }
  }
  const tbDrift = (h) => { for (let i = 0; i < 3; i++) { tb.p[i][0] += tb.v[i][0] * h; tb.p[i][1] += tb.v[i][1] * h; } };
  function tbStep(h) { [Y1, Y0, Y1].forEach((w) => { tbDrift(w * h / 2); tbKick(w * h); tbDrift(w * h / 2); }); }
  function tbEnergy() {
    let e = 0;
    for (let i = 0; i < 3; i++) { e += 0.5 * tb.m[i] * (tb.v[i][0] ** 2 + tb.v[i][1] ** 2); for (let j = i + 1; j < 3; j++) e -= TBG * tb.m[i] * tb.m[j] / Math.sqrt((tb.p[i][0] - tb.p[j][0]) ** 2 + (tb.p[i][1] - tb.p[j][1]) ** 2 + TBS); }
    return e;
  }
  function tbAdvance(dt) {
    for (let left = dt, n = 0; left > 1e-7 && n < 400; n++) {
      let h = 0.02;
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { const d2 = (tb.p[i][0] - tb.p[j][0]) ** 2 + (tb.p[i][1] - tb.p[j][1]) ** 2 + TBS; h = Math.min(h, 0.06 * Math.sqrt(d2 * Math.sqrt(d2) / (TBG * (tb.m[i] + tb.m[j])))); }
      h = Math.min(h, left); tbStep(h); left -= h;
    }
  }
  const TBC = [[1.0, 0.75, 0.4], [0.5, 0.85, 1.0], [0.95, 0.55, 1.0]], TBH = ['#ffc070', '#8fdcff', '#f09aff'];
  function threebody(c) {
    if (!tb || st.t < 0.05) tbInit();
    tbAdvance(c.dt);
    tb.t += c.dt;
    let far = 0, minD = 1e9; tb.vmax = 0;
    tb.p.forEach((p, i) => { far = Math.max(far, Math.hypot(p[0], p[1])); tb.vmax = Math.max(tb.vmax, Math.hypot(tb.v[i][0], tb.v[i][1])); for (let j = i + 1; j < 3; j++) minD = Math.min(minD, Math.hypot(p[0] - tb.p[j][0], p[1] - tb.p[j][1])); });
    if (far > 52) tb.out += c.dt;
    audio.bodies = tb.p.map((p, i) => [p[0] / 30, Math.hypot(tb.v[i][0], tb.v[i][1]), tb.m[i]]);
    if (tb.out > 2.5 || tb.t > 60) tbInit();
    fabL = FAB_L;
    setMasses(tb.p.map((p, i) => [p[0], p[1], tb.m[i] * 14, 2.6]));
    const pos = tb.p.map((p) => [p[0], -depth(p[0], p[1]) + 1.6, p[1]]);
    pos.forEach((p, i) => { if (c.dt > 0) { tb.tr[i].push(p); if (tb.tr[i].length > 260) tb.tr[i].shift(); } });
    stateBodies(); stateGlow();
    drawFabric([0.5, 0.36, 1.0], null, 1);
    pos.forEach((p, i) => drawPath(tb.tr[i], TBC[i], 2.2 * c.pxScale, 0.9, { fade: 1.6 }));
    gl.depthMask(false);
    pos.map((p, i) => [v3.len(v3.sub(p, cam.eye)), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => sprite(pos[i], 3.2 + tb.m[i] * 1.5, 1, TBC[i], 1.0));
    pos.forEach((p, i) => label(v3.add(p, [0, 2.5, 0]), `${(tb.m[i] * 10).toFixed(0)} M☉`, '', TBH[i], true));
    audio.tick = 0; audio.chirp = 0;
    facts = [['الزمن', 'Time', `${tb.t.toFixed(1)} <small>s</small>`], ['أقرب مسافة', 'Closest pair', `${(minD * 40).toFixed(0)} <small>km</small>`],
      ['أسرع ثقب', 'Fastest', `${(tb.vmax * 520).toFixed(0)} <small>km/s</small>`], ['الحالة', 'Status', far > 52 ? tx('قُذف أحدها بعيداً!', 'One was flung out!') : tx('حركة فوضوية', 'Chaotic motion')],
      ['الكتل', 'Masses', '32 · 26 · 20 <small>M☉</small>'], ['انحراف الطاقة في الحساب', 'Energy drift', `${(Math.abs(tbEnergy() / tb.e0 - 1) * 100).toFixed(4)}%`]];
  }

  /* ═════════ TON 618 ═════════ */
  const AU = [0.39, 0.72, 1, 1.52, 5.2, 9.58, 19.2, 30.1];
  function ton618(c) {
    const RS = 60, k = RS / 1300, centre = [0, 0, -RS * 1.04];
    const ph = (st.t % 36) / 36, e = ph < 0.5 ? ph * 2 : 2 - ph * 2, ease = E.immersive() ? smooth((st.t - 5) / 13) : e * e * (3 - 2 * e);
    cam.storyDist = Math.exp(lerp(Math.log(7 / 560), 0, clamp(ease * 1.25 - 0.05, 0, 1)));
    stateBodies(); gl.bindVertexArray(E.emptyVAO);
    const cv = mulPoint(cam.view, centre), z = Math.min(cv[2] + RS * 13, -cam.near * 1.05), pr = cam.proj;
    const cz = pr[10] * z + pr[14], cw = pr[11] * z + pr[15], dep = cw > 0 ? clamp((cz / cw) * 0.5 + 0.5, 0, 1) : 1;
    use(P.bh, { uCam: v3.sub(cam.eye, centre), uFwd: c.fwd, uRight: c.right, uUp: c.up, uTan: [cam.tanX, cam.tanY], uRs: RS, uTime: sim.realTime % 4000,
      uDiskIn: 3.0, uDiskOut: 11.5, uDepth: dep, uBoost: 1, uBound: 13.0 });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE);
    const a2 = v3.norm([0, 0.34, 0.94]);
    AU.forEach((au, i) => drawPath(circle([0, 0, 0], X, a2, au * k, 96), i === 7 ? [0.6, 0.75, 1.0] : [0.85, 0.85, 0.9], (i === 7 ? 1.8 : 1.1) * c.pxScale, i === 7 ? 0.9 : 0.5));
    corona([0, 0, 0], Math.max(0.5 * k * 6, cam.dist * 0.012), [1.0, 0.8, 0.45], 1.4);
    label([0, 30.1 * k, 0], tx('المجموعة الشمسية', 'Solar System'), tx('قطر مدار نبتون: 60 وحدة فلكية', 'Neptune’s orbit: 60 AU across'), '#ffd9a0', true);
    if (cam.dist > 150) label([0, RS * 1.02, centre[2]], 'TON 618', tx('قطر أفق الحدث: 2600 وحدة فلكية', 'event horizon: 2,600 AU across'), '#ffcf8a', true);
    audio.tick = 0; audio.chirp = 0;
    facts = [['الكتلة', 'Mass', '66 <small>' + tx('مليار شمس', 'billion M☉') + '</small>'], ['قطر الأفق', 'Horizon width', '2,600 <small>AU</small>'], ['مقارنة بنبتون', 'vs Neptune’s orbit', '× 43'],
      ['البعد', 'Distance', '10.4 <small>' + tx('مليار س.ض', 'billion ly') + '</small>'], ['مقارنة بالرامي A*\u200e', 'vs Sagittarius A*', '× 15,000'], ['الضوء يعبره في', 'Light crosses in', '15 <small>' + tx('يوماً', 'days') + '</small>']];
  }

  /* ═════════ parade of sizes ═════════ */
  const SZ = [[0, 0.383], [3, 0.532], [1, 0.949], [2, 1], [7, 3.88], [6, 4.01], [5, 9.45], [4, 11.21], [8, 109]];
  /* every body keeps its real axial tilt, so Saturn's rings are inclined and Uranus's stand almost upright.
     ext = half-width the body really occupies along the line-up, rings included, so nothing overlaps its neighbour */
  const SZB = SZ.map(([type, R]) => {
    const pl = E.PLANETS[type], o = (pl ? pl.obl : 7) * Math.PI / 180;
    const axis = v3.norm([Math.sin(o) * 0.45, Math.cos(o), Math.sin(o) * 0.89]);
    const a1 = v3.norm(v3.cross(axis, Math.abs(axis[2]) > 0.95 ? X : Z)), a2 = v3.cross(axis, a1);
    const ring = pl && pl.ring ? pl.ring : 1;
    return { axis, a1, a2, ext: Math.max(R, R * ring * Math.sqrt(1 - axis[0] * axis[0])) };
  });
  const SZX = (() => { const xs = [0]; for (let i = 1; i < SZ.length; i++) xs.push(xs[i - 1] + (SZB[i - 1].ext + SZB[i].ext) * 1.2 + (SZ[i - 1][1] + SZ[i][1]) * 0.2); return xs; })();
  const SZ_STEP = 3.6, SZ_PLAN = 8 * SZ_STEP, SZ_MOVE = 5.5, SZ_HOLD = 10, SZ_LOOP = SZ_PLAN + SZ_MOVE + SZ_HOLD;
  let szT = 0, szDip = false;
  const smooth = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
  function sizes(c) {
    szT = st.t;
    if (szT > SZ_LOOP - 0.55 && !szDip && !E.immersive()) {      // fade through black and start again from Mercury
      szDip = E.dip(() => { st.t = 0; szT = 0; szDip = false; st.snap = 2; });
    }
    const [W, H] = E.size(), aspect = W / H;
    const portrait = aspect < 1 ? Math.min(2.4, Math.pow(1 / aspect, 0.8)) : 1;
    // close-up framing for the planet in focus
    const f = clamp(szT / SZ_STEP, 0, 7), i0 = Math.floor(f), i1 = Math.min(i0 + 1, 7);
    let u = f - i0; u = clamp((u - 0.45) / 0.55, 0, 1); u = u * u * (3 - 2 * u);
    audio.planet = szT > SZ_PLAN + 1 ? 8 : SZ[Math.min(7, Math.round(f))][0];
    let fx = lerp(SZX[i0], SZX[i1], u), fr = Math.exp(lerp(Math.log(SZ[i0][1]), Math.log(SZ[i1][1]), u));
    const fe = Math.exp(lerp(Math.log(SZB[i0].ext), Math.log(SZB[i1].ext), u));
    let dist = Math.max(fr * 4.6, fe * 2.9);
    // final framing: the whole line-up with the Sun filling the right side
    const sunX = SZX[8], left = SZX[0] - 3, right = sunX + 109 * 1.08;
    const tanX = Math.tan(25 * Math.PI / 180) * aspect;
    const fxF = (left + right) / 2, distF = Math.max((right - left) / 2 / tanX, 109 * 1.6 / Math.tan(25 * Math.PI / 180)) / portrait * (E.immersive() && aspect > 1 ? 1.22 : 1);
    const k = smooth((szT - SZ_PLAN) / SZ_MOVE);          // 0 → 1 during the reveal
    const hold = clamp((szT - SZ_PLAN - SZ_MOVE) / SZ_HOLD, 0, 1);
    if (k > 0) {
      fx = lerp(fx, fxF, k);
      dist = Math.exp(lerp(Math.log(dist), Math.log(distF * (1 - 0.06 * hold)), k));
    }
    cam.storyDist = dist;
    // during the reveal the story drives the distance itself (smooth by construction), so a lagging spring can never carry the camera into the Sun
    if (k > 0) cam.logDist.snap(Math.log(dist * Math.exp(cam.zoom)));
    // one light for everything: the Sun itself, nudged toward the camera so the planets read as 3/4 lit
    const light = [sunX - fx, 60, 260];
    const sunV = mulPoint(cam.view, light);
    stateBodies();
    const jobs = [];
    SZ.forEach(([type, R], i) => {
      const pos = [SZX[i] - fx, 0, 0];
      if (Math.abs(pos[0]) - R > cam.dist * 3.2) return;
      const pl = E.PLANETS[type], B = SZB[i];
      drawBody(pos, R, type, { uBasis: basisMat(B), uSpin: sim.realTime * (type === 8 ? 0.02 : 0.12), uEmis: type === 8 ? 0.85 : 1, uColor: type === 8 ? [1, 0.8, 0.4] : pl.col, uSunV: sunV, uRingN: mulDir(cam.view, B.axis) });
      if (pl && pl.ring) jobs.push([pos, R, pl, type, B]);
      const near = type !== 8 && k < 0.35 && Math.abs(i - f) < 1.6;
      if (near) label([pos[0], R * 1.12, 0], tx(pl.ar, pl.en), `${R >= 10 ? R.toFixed(0) : R.toFixed(2)} × ${tx('الأرض', 'Earth')}`, `rgb(${pl.col.map((x) => Math.round(x * 255)).join(',')})`, true);
    });
    gl.depthMask(false);
    jobs.forEach(([pos, R, pl, type, B]) => {
      use(P.ring, { uLightTint: [1, 1, 1], uRingSeed: 0, uVP: cam.vp, uCenter: pos, uA1: B.a1, uA2: B.a2, uR: R, uOut: pl.ring, uSun: light, uCam: cam.eye, uN: B.axis, uType: type, uStyle: S.planetStyle, uTint: pl.col });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
    const sunPos = [sunX - fx, 0, 0];
    if (k > 0.02) {
      corona(sunPos, 109 * 2.4, [1.0, 0.72, 0.38], 0.55 * k);
      label([sunPos[0], 109 * 1.08, 0], tx('الشمس', 'Sun'), `109 × ${tx('الأرض', 'Earth')} · ${tx('تتسع لـ 1.3 مليون أرض', 'holds 1.3 million Earths')}`, '#ffd38a', true);
      label([(SZX[0] + SZX[7]) / 2 - fx, 26, 0], tx('الكواكب الثمانية', 'The eight planets'), tx('بالمقياس الحقيقي', 'true to scale'), '#cfe0ff', true);
    }
    audio.tick = 0; audio.chirp = 0;
    const cur = k > 0.5 ? SZ[8] : SZ[Math.round(f)], cpl = E.PLANETS[cur[0]];
    facts = [['الجرم', 'Body', cur[0] === 8 ? tx('الشمس', 'Sun') : tx(cpl.ar, cpl.en)], ['القطر', 'Diameter', `${(cur[1] * 12742).toLocaleString('en-US', { maximumFractionDigits: 0 })} <small>km</small>`],
      ['مقارنة بالأرض', 'vs Earth', `× ${cur[1]}`], ['يتسع لـ', 'Could hold', `${Math.pow(cur[1], 3) >= 10 ? Math.round(Math.pow(cur[1], 3)).toLocaleString('en-US') : Math.pow(cur[1], 3).toFixed(2)} <small>${tx('أرض', 'Earths')}</small>`],
      ['المقياس', 'Scale', tx('حقيقي', 'true to size')], ['الترتيب', 'Order', `${k > 0.5 ? 9 : Math.round(f) + 1} / ${SZ.length}`]];
  }

  /* ═════════ cosmic symphony: black hole, pulsar, kilonova, worlds and spacetime in one scene ═════════ */
  const SY = { loop: 48, merge: 34, rs: 3.2, fabY: -26, L: 150 };
  const SYW = [[2, 1.6, 104, 31, 0.3], [3, 1.1, 118, 41, 2.4], [7, 2.2, 133, 55, 4.1], [4, 3.2, 148, 70, 1.2]];
  let syDip = false, syPhase = 0, syPulse = 0, syOrbit = 0, syTrails = [[], [], [], []];
  function symphony(c) {
    const T = st.t;
    if (T < 0.05) { syPhase = 0; syTrails = [[], [], [], []]; }
    if (T > SY.loop - 0.55 && !syDip && !E.immersive()) syDip = E.dip(() => { st.t = 0; syDip = false; syPhase = 0; syTrails = [[], [], [], []]; });
    const tt = T % SY.loop, au = sim.audio;
    cam.storyDist = 1 + 0.08 * Math.sin(T * 0.11);
    // pulsar on a 46-unit orbit, binary neutron stars on the far side, worlds further out
    const pa = T * TAU / 26 + 0.6, pul = [Math.cos(pa) * 46, 3 * Math.sin(pa * 2), Math.sin(pa) * 46];
    syPulse = (syPulse + c.dt * 1.25 * TAU) % TAU;
    const pax = [Math.sin(0.55) * Math.cos(syPulse), Math.cos(0.55), Math.sin(0.55) * Math.sin(syPulse)];
    const ba = T * TAU / 60 + 3.4, bc = [Math.cos(ba) * 78, 0, Math.sin(ba) * 78];
    const merged = tt >= SY.merge, tau = Math.min(tt / SY.merge, 1);
    const sep = merged ? 0 : Math.max(10 * Math.pow(1 - tau, 0.28), 1.0), om = Math.min(1.1 * Math.pow(10 / Math.max(sep, 1), 1.5), 18);
    syPhase += om * c.dt;
    const nA = [bc[0] + Math.cos(syPhase) * sep * 0.43, 0, bc[2] + Math.sin(syPhase) * sep * 0.43];
    const nB = [bc[0] - Math.cos(syPhase) * sep * 0.57, 0, bc[2] - Math.sin(syPhase) * sep * 0.57];
    const worlds = SYW.map(([type, R, r, per, p0]) => { const a = T * TAU / per + p0; return [Math.cos(a) * r, 0, Math.sin(a) * r]; });
    // spacetime sheet below, with a well under every mass
    fabL = SY.L;
    const masses = [[0, 0, 360, 9], [pul[0], pul[2], 46, 3.2]];
    if (merged) masses.push([bc[0], bc[2], 70, 3.4]); else masses.push([nA[0], nA[2], 38, 2.8], [nB[0], nB[2], 32, 2.8]);
    SYW.forEach((w, i) => masses.push([worlds[i][0], worlds[i][2], 4 + w[1] * 3, 2 + w[1]]));
    setMasses(masses.slice(0, 9));
    const tm = tt - SY.merge;
    const wAmp = (merged ? 3.4 * Math.exp(-tm * 0.32) : 0.25 + 1.6 * tau * tau) + au * 1.4;
    const wave = [wAmp, clamp(om * 0.12, 0.16, 0.9), 2 * syPhase + (merged ? tm * 9 : 0), merged ? 2 : sep + 3];
    stateBodies(); stateGlow();
    drawFabric([0.42, 0.34, 1.0], wave, 0.85, { origin: [0, SY.fabY, 0], L: SY.L, spacing: 5.2, waveC: [bc[0], bc[2]] });
    // orbits and world trails
    drawPath(circle([0, 0, 0], X, Z, 46, 180), [0.55, 0.75, 1.0], 1.1 * c.pxScale, 0.22, { dash: 3 });
    SYW.forEach((w, i) => {
      drawPath(circle([0, 0, 0], X, Z, w[2], 220), [0.75, 0.8, 1.0], 1.0 * c.pxScale, 0.14);
      if (c.dt > 0) { syTrails[i].push(worlds[i]); if (syTrails[i].length > 90) syTrails[i].shift(); }
      drawPath(syTrails[i], [0.95, 0.85, 0.65], 2.0 * c.pxScale, 0.55, { fade: 1.4 });
    });
    // worlds (opaque, depth-tested) — lit by the accretion disc's glow at the centre
    stateBodies();
    const sunV = mulPoint(cam.view, [0, 40, 0]);
    SYW.forEach(([type, R], i) => drawBody(worlds[i], R, type, { uBasis: upBasis(), uSpin: T * 0.3 - i, uEmis: 1, uColor: E.PLANETS[type].col, uSunV: sunV, uRingN: mulDir(cam.view, Y) }));
    // the black hole: ray-marched, bends the light of everything behind it
    const cv = mulPoint(cam.view, [0, 0, 0]), z = Math.min(cv[2] + SY.rs * 13, -cam.near * 1.05), pr = cam.proj;
    const cz = pr[10] * z + pr[14], cw = pr[11] * z + pr[15], dep = cw > 0 ? clamp((cz / cw) * 0.5 + 0.5, 0, 1) : 1;
    use(P.bh, { uCam: cam.eye, uFwd: c.fwd, uRight: c.right, uUp: c.up, uTan: [cam.tanX, cam.tanY], uRs: SY.rs, uTime: (sim.realTime % 4000) + T * 0.3,
      uDiskIn: 3.0, uDiskOut: 11.5, uDepth: dep, uBoost: 1 + au * 0.8, uBound: 13.0 });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // glows: pulsar beams, neutron stars / kilonova
    gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE);
    gl.disable(gl.DEPTH_TEST);
    const toCam = v3.norm(v3.sub(cam.eye, pul)), flash = Math.pow(Math.abs(v3.dot(pax, toCam)), 46) * (1 + au * 1.5);
    use(pPulsar, { uCam: v3.sub(cam.eye, pul), uFwd: c.fwd, uRight: c.right, uUp: c.up, uTan: [cam.tanX, cam.tanY], uAxis: pax, uFlash: flash });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    if (!merged) {
      corona(nA, 9, [0.45, 0.85, 1.0], 1.3); corona(nB, 8, [1.0, 0.5, 0.85], 1.3);
      if (sep > 2.5) { drawPath(circle(bc, X, Z, sep * 0.43, 60), [0.5, 0.9, 1.0], 1.0 * c.pxScale, 0.3); drawPath(circle(bc, X, Z, sep * 0.57, 60), [1.0, 0.55, 0.9], 1.0 * c.pxScale, 0.3); }
    } else {
      const fl = Math.exp(-tm * 1.4);
      sprite(bc, 40, 0, [1.0, 0.90, 0.74], 3.6 * fl * smooth(tm / 0.5) + 0.30);
      sprite(bc, 12 + tm * 5.5, 2, [0.38, 0.60, 1.0], 0.85 * Math.exp(-tm * 0.28), 0.82);
      sprite(bc, 9 + tm * 3.4, 2, [1.0, 0.40, 0.16], 1.1 * Math.exp(-tm * 0.22), 0.7);
      if (tm < 0.1) audio.boom = performance.now();
    }
    // labels
    label([0, SY.rs * 7, 0], tx('ثقب أسود', 'Black hole'), tx('يلوي الضوء والزمن', 'bends light and time'), '#ffcf8a', true);
    label(v3.add(pul, [0, 4, 0]), tx('النجم الطارق', 'Pulsar'), tx('منارة كونية', 'a cosmic lighthouse'), '#bfe0ff', true);
    if (merged) label(v3.add(bc, [0, 10, 0]), tx('كيلونوفا', 'Kilonova'), tx('ولادة الذهب', 'gold is born'), '#ffd27a', true);
    else label(v3.add(bc, [0, 6, 0]), tx('نجمان نيوترونيان', 'Neutron stars'), tx('يقتربان في مسار لولبي', 'spiralling in'), '#9fe8ff', true);
    SYW.forEach(([type], i) => label(worlds[i], tx(E.PLANETS[type].ar, E.PLANETS[type].en), '', `rgb(${E.PLANETS[type].col.map((x) => Math.round(x * 255)).join(',')})`));
    audio.tick = 1.25; audio.chirp = merged ? 0 : 0.03 + tau * 0.9;
    facts = [['المشهد', 'Scene', tx('خمس ظواهر معاً', 'five phenomena at once')], ['النابض', 'Pulsar', `1.25 <small>${tx('دورة/ث', 'rev/s')}</small>`],
      ['النجمان', 'Neutron stars', merged ? tx('اندمجا!', 'merged!') : `${(sep * 14).toFixed(0)} <small>km</small>`], ['أمواج الجاذبية', 'Grav. waves', `${Math.min(100, wAmp / 3.4 * 100).toFixed(0)}%`],
      ['العوالم', 'Worlds', '4'], ['تفاعل مع الصوت', 'Audio reactive', au > 0.02 ? `${(au * 100).toFixed(0)}%` : tx('ينتظر الصوت', 'waiting')]];
  }

  /* ═════════ Endless Odyssey: a planetary system composed from real physics, different every time ═════════
     One number, the journey, decides everything through a seeded random generator:
       · the star: a mass drawn from the stellar population; luminosity from the mass–luminosity relation, radius from
         the mass–radius relation, surface temperature from L = 4πR²σT⁴, colour from Planck's law;
       · the habitable zone: Kopparapu et al. (2014), from the runaway greenhouse to the maximum greenhouse;
       · the planets: spacings like those of known systems, rock inside the snow line and giants mostly beyond it,
         sizes from Chen & Kipping (2017) (giants anchored on Saturn and Jupiter), years from Kepler's third law,
         temperatures from radiative balance, tidal locking from Peale's scaling, giants coloured by Sudarsky's classes;
       · the ranking: the Earth Similarity Index (Schulze-Makuch et al. 2011) and what makes each world unusual.
     The script then picks the worlds worth visiting, frames each one, and writes the narration from what it found. */
  const OD_NAMES = [['السراج', 'Siraj'], ['القنديل', 'Qindeel'], ['المنار', 'Manar'], ['الفنار', 'Fanar'], ['الضياء', 'Diyaa'],
    ['الشهاب', 'Shihab'], ['السنا', 'Sana'], ['البريق', 'Bareeq'], ['اللؤلؤة', 'Lulua'], ['الياقوتة', 'Yaquta'], ['المرجانة', 'Marjana'],
    ['الكهرمان', 'Kahraman'], ['الزمرّدة', 'Zumurruda'], ['العقيق', 'Aqeeq'], ['الندى', 'Nada'], ['الفجر', 'Fajr'], ['الشفق', 'Shafaq'],
    ['الوهج', 'Wahaj'], ['السَّحَر', 'Sahar'], ['الغسق', 'Ghasaq']];
  // stellar masses are drawn from these bins: [share, from, to] in solar masses (red dwarfs are the commonest stars)
  const OD_BINS = [[0.30, 0.12, 0.50], [0.27, 0.50, 0.80], [0.24, 0.80, 1.10], [0.13, 1.10, 1.45], [0.06, 1.45, 2.10]];
  // spectral classes by surface temperature: [class, from K, to K, ar, en]
  const OD_CLS = [['A', 7300, 10500, 'نجم أبيض ساطع', 'brilliant white star'], ['F', 5950, 7300, 'نجم أبيض مصفرّ', 'yellow-white star'],
    ['G', 5300, 5950, 'نجم أصفر شبيه بالشمس', 'yellow, Sun-like star'], ['K', 3900, 5300, 'قزم برتقالي', 'orange dwarf'], ['M', 2300, 3900, 'قزم أحمر', 'red dwarf']];
  // habitable-zone edges for an Earth-mass planet (Kopparapu et al. 2014): the stellar flux at the runaway greenhouse
  // (inner edge) and at the maximum greenhouse (outer edge), as a polynomial in the star's temperature
  const HZK = [[1.107, 1.332e-4, 1.580e-8, -8.308e-12, -1.931e-15], [0.356, 6.171e-5, 1.698e-9, -3.198e-12, -5.575e-16]];
  const hzEdge = (L, T, k) => { const t = clamp(T, 2600, 7200) - 5780, c = HZK[k]; return Math.sqrt(L / (c[0] + t * (c[1] + t * (c[2] + t * (c[3] + t * c[4]))))); };
  // mass → radius in Earth units, log-linear between anchors: rock R ∝ M^0.28, Neptunes ∝ M^0.55, giants stop growing
  const MR = [[0.01, 0.276], [2.04, 1.22], [17, 3.9], [95, 9.45], [318, 11.2], [4000, 10.2]];
  function odRadius(M) {
    M = clamp(M, MR[0][0], MR[MR.length - 1][0]);
    for (let i = 1; i < MR.length; i++) if (M <= MR[i][0]) { const [m0, r0] = MR[i - 1], [m1, r1] = MR[i]; return r0 * Math.pow(r1 / r0, Math.log(M / m0) / Math.log(m1 / m0)); }
    return MR[MR.length - 1][1];
  }
  const esiTerm = (x, x0, w) => Math.pow(1 - Math.abs((x - x0) / (x + x0)), w / 4);
  // each kind of world: its name, Bond albedo, how much the story wants to visit it, and its colour on the system map
  const OD_KIND = {
    terran: { ar: 'عالم معتدل', en: 'temperate world', A: 0.30, score: 10, col: [0.24, 0.46, 0.78] },
    ocean: { ar: 'عالم محيطي', en: 'ocean world', A: 0.25, score: 9, col: [0.16, 0.38, 0.86] },
    colddesert: { ar: 'صحراء باردة', en: 'cold desert', A: 0.25, score: 5, col: [0.78, 0.46, 0.30] },
    ice: { ar: 'عالم جليدي', en: 'ice world', A: 0.65, score: 6, col: [0.86, 0.91, 0.96] },
    desert: { ar: 'عالم صحراوي جاف', en: 'dry desert world', A: 0.28, score: 4, col: [0.84, 0.62, 0.38] },
    venus: { ar: 'توأم الزهرة', en: 'Venus twin', A: 0.76, score: 6, col: [0.96, 0.86, 0.60] },
    lava: { ar: 'عالم الحمم', en: 'lava world', A: 0.10, score: 8, col: [1.0, 0.42, 0.16] },
    airless: { ar: 'عالم بلا غلاف جوي', en: 'airless rock', A: 0.12, score: 3, col: [0.66, 0.64, 0.62] },
    icegiant: { ar: 'عملاق جليدي', en: 'ice giant', A: 0.30, score: 6, col: [0.48, 0.78, 0.92] },
    neptune: { ar: 'نبتون دافئ', en: 'warm Neptune', A: 0.30, score: 5, col: [0.50, 0.60, 0.90] },
    giant: { ar: 'عملاق غازي', en: 'gas giant', A: 0.50, score: 6, col: [0.90, 0.78, 0.60] },
  };
  // Sudarsky et al. (2000): which clouds a giant can make depends on how hot it is
  // [up to Teq (K), albedo, ar, en, belt colours A B C, air: thickness, scale-height share, strength, g, molecules, aerosols]
  const SUDARSKY = [
    [150, 0.57, 'سحب الأمونيا', 'ammonia clouds', [0.86, 0.76, 0.60], [0.58, 0.42, 0.28], [0.95, 0.90, 0.80], [0.018, 0.30, 1.6, 0.60, [0.04, 0.05, 0.07], [0.07, 0.06, 0.045]]],
    [300, 0.81, 'سحب الماء', 'water clouds', [0.93, 0.94, 0.95], [0.74, 0.77, 0.82], [0.99, 0.99, 1.0], [0.02, 0.30, 1.7, 0.60, [0.05, 0.06, 0.08], [0.08, 0.08, 0.08]]],
    [850, 0.12, 'بلا سحب', 'cloudless', [0.30, 0.46, 0.80], [0.20, 0.32, 0.64], [0.44, 0.60, 0.88], [0.025, 0.30, 2.2, 0.60, [0.05, 0.12, 0.32], [0.02, 0.025, 0.03]]],
    [1400, 0.03, 'معادن قلوية', 'alkali metals', [0.16, 0.12, 0.11], [0.08, 0.06, 0.06], [0.26, 0.16, 0.12], [0.02, 0.30, 1.2, 0.60, [0.03, 0.03, 0.04], [0.05, 0.03, 0.02]]],
    [1e9, 0.55, 'سحب السيليكات', 'silicate clouds', [0.55, 0.40, 0.32], [0.30, 0.18, 0.14], [0.75, 0.55, 0.40], [0.025, 0.30, 1.6, 0.60, [0.04, 0.035, 0.03], [0.20, 0.12, 0.08]]],
  ];
  const AIR = {
    terran: [0.045, 0.20, 1.9, 0.76, [0.10, 0.24, 0.58], [0.03, 0.03, 0.03]],
    ice: [0.035, 0.22, 1.5, 0.72, [0.08, 0.19, 0.45], [0.03, 0.03, 0.035]],
    desert: [0.040, 0.25, 1.6, 0.70, [0.05, 0.08, 0.14], [0.16, 0.11, 0.07]],
    lava: [0.030, 0.30, 1.4, 0.60, [0.04, 0.035, 0.03], [0.22, 0.12, 0.06]],
  };

  function odBuild(seed) {
    const rnd = E.mulberry32(seed * 7919 + 104729), pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    /* the star */
    let x = rnd(), bin = 0;
    while (bin < OD_BINS.length - 1 && x > OD_BINS[bin][0]) { x -= OD_BINS[bin][0]; bin++; }
    const M = seed === 1679 ? 0.16 + 0 * rnd() : OD_BINS[bin][1] + (OD_BINS[bin][2] - OD_BINS[bin][1]) * rnd();
    const L = M < 0.43 ? 0.23 * Math.pow(M, 2.3) : Math.pow(M, 4);            // mass–luminosity relation (L☉)
    const Rs = M < 1 ? Math.pow(M, 0.8) : Math.pow(M, 0.57);                   // R☉
    const T = 5772 * Math.pow(L / (Rs * Rs), 0.25);                             // L = 4πR²σT⁴ in solar units
    const cls = OD_CLS.find((c) => T >= c[1]) || OD_CLS[OD_CLS.length - 1];
    const life = 10 * M / L, age = Math.min(life * 0.9, 12) * (0.12 + 0.85 * rnd());   // billions of years: fuel ∝ M, burn ∝ L
    const nm0 = pick(OD_NAMES), nm = seed === 1679 ? ['نيميسيس', 'Nemesis'] : nm0, col = E.blackbody(T), sun = E.blackbody(5772);
    const ratio = col.map((c, k) => c / sun[k]), rm = Math.max(...ratio);
    const light = col.map((c) => 0.35 + 0.65 * c), lm = Math.max(...light);       // our eyes adapt: the light is tinted, not dyed
    const star = { M, L, R: Rs, T, life, age, cls: cls[0], spec: `${cls[0]}${clamp(Math.floor(10 * (cls[2] - T) / (cls[2] - cls[1])), 0, 9)}V`,
      ar: cls[3], en: cls[4], nameAr: nm[0], nameEn: nm[1], col, peak: 2.898e6 / T,
      tint8: [ratio[0] / rm, 0.8 * ratio[1] / rm, 0.4 * ratio[2] / rm], light: light.map((c) => c / lm) };
    const hz = [hzEdge(L, T, 0), hzEdge(L, T, 1)], snow = 2.7 * Math.sqrt(L);
    /* orbits: each planet 1.5–2.2 times farther out than the last, as in the systems found so far */
    const n = 4 + Math.floor(rnd() * 3);
    let a = [], ax = Math.sqrt(L) * (0.08 + 0.5 * rnd());
    for (let i = 0; i < n; i++) { a.push(ax); ax *= 1.5 + 0.7 * rnd(); }
    let hzi = -1;
    if (rnd() < 0.8) {        // most journeys visit a world in the habitable zone (a choice of the story, not a statistic),
      hzi = Math.floor(rnd() * (n - 1));                       // placed anywhere but last, so hot and cold worlds balance
      const f = Math.sqrt(hz[0] * hz[1]) * Math.exp((rnd() - 0.5) * 0.5 * Math.log(hz[1] / hz[0])) / a[hzi];
      a = a.map((v) => v * f);
    }
    const aMin = Math.max(0.012, Rs * 0.00465 * 5);     // well clear of the star's surface
    if (hzi !== 0 && a.length >= 4 && rnd() < 0.16) a[0] = Math.min(a[0], Math.max(aMin * (1 + 0.4 * rnd()), Math.sqrt(L) * (0.025 + 0.06 * rnd())));
    while (a.length > 3 && a[0] < aMin) { a.shift(); hzi--; }
    if (a[0] < aMin) { const f = aMin / a[0]; a = a.map((v) => v * f); }
    const lockA = 0.4 * Math.cbrt(M) * Math.pow(age / 4.5, 1 / 6);     // AU inside which tides have stopped the spin (a ∝ (t·M²)^1/6)
    const plant = cls[0] === 'M' ? [0.55, 0.42, 0.62] : cls[0] === 'K' ? [1.12, 1.0, 0.72] : cls[0] === 'G' ? [1, 1, 1] : [0.82, 1.04, 1.08];
    /* the planets */
    const worlds = a.map((ai, i) => {
      const inHZ = ai >= hz[0] && ai <= hz[1], flux = L / (ai * ai);
      const teq = (A) => 278.6 * Math.pow(1 - A, 0.25) * Math.pow(flux, 0.25);   // radiative balance (K)
      const T0 = teq(0.3);
      let giant;
      if (i === hzi) giant = rnd() < 0.15;
      else if (i === 0 && rnd() < 0.08) giant = true;      // a hot Jupiter: rare, yet hundreds have been found
      else giant = ai > snow * 0.8 && rnd() < 0.62;
      const Mp = giant ? (rnd() < 0.4 ? 10 + 32 * rnd() : 45 + 1100 * Math.pow(rnd(), 2.2))
        : i === hzi ? 0.12 + 3.4 * Math.pow(rnd(), 1.5) : 0.03 + 6 * Math.pow(rnd(), 2.4);
      let R = odRadius(Mp);
      const v0 = 11.19 * Math.sqrt(Mp / R);
      let kind, sud = null;
      if (giant) { kind = Mp < 45 ? (T0 < 200 ? 'icegiant' : 'neptune') : 'giant'; if (kind !== 'icegiant') sud = SUDARSKY.find((q) => T0 <= q[0]); }
      else if (T0 > 800) kind = 'lava';
      else if (v0 < 2 || flux > Math.pow(v0 / 4.5, 4) * (cls[0] === 'M' ? 0.1 : 1)) kind = 'airless';   // beyond the cosmic shoreline the air escapes
      else if (inHZ) kind = Mp < 0.3 ? 'colddesert' : rnd() < 0.25 ? 'ocean' : 'terran';
      else if (ai < hz[0]) kind = Mp > 0.35 && rnd() < 0.5 ? 'venus' : 'desert';
      else kind = T0 < 165 || Mp > 0.6 ? 'ice' : 'colddesert';
      const K = OD_KIND[kind], Teq = teq(sud ? sud[1] : K.A);
      if (giant && Mp >= 45 && Teq > 1000) R *= 1 + 0.4 * clamp((Teq - 1000) / 1000, 0, 1);   // heat puffs hot Jupiters up
      // surface (or cloud-top) temperature: greenhouse warming by kind; in the habitable zone CO₂ builds up farther out
      const hx = inHZ ? Math.log(ai / hz[0]) / Math.log(hz[1] / hz[0]) : 0;
      const Ts = { terran: Teq + 33 + 60 * hx, ocean: Teq + 38 + 60 * hx, colddesert: Teq + 5, ice: Teq + 8, desert: Teq + 20, venus: Teq * 3.2, lava: Teq * 1.15, airless: Teq }[kind] || Teq * 1.08;
      const P = Math.sqrt(ai * ai * ai / M);                                     // Kepler's third law (years)
      const locked = ai < lockA;
      const day = locked ? P * 365.25 * 24 : giant ? 8 + 10 * rnd() : 12 + 36 * Math.pow(rnd(), 1.3);   // hours
      const obl = locked ? 0 : rnd() < 0.07 ? 60 + 40 * rnd() : 35 * Math.pow(rnd(), 1.5);
      const rho = Mp / (R * R * R), g = Mp / (R * R), vesc = 11.19 * Math.sqrt(Mp / R);
      const esi = esiTerm(R, 1, 0.57) * esiTerm(rho, 1, 1.07) * esiTerm(vesc / 11.19, 1, 0.70) * esiTerm(Ts, 288, 5.58);
      const w = { i, letter: 'bcdefgh'[i], a: ai, inHZ, hx, flux, M: Mp, R, kind, K, sud, Teq, Ts, P, locked, day, obl, rho, g, vesc, esi, giant,
        hotJ: giant && Mp >= 45 && ai < 0.1, starSize: Rs / ai, ph: rnd() * TAU, moons: [], rings: 0, ringTint: [1, 1, 1], col: K.col };
      /* what the world generator will paint */
      const gen = { uSeed: (seed * 0.618 + i * 7.31) % 61, uSea: 0, uTemp: 0, uWet: 0, uBands: 18, uKind: 0, uColA: [1, 1, 1], uColB: [1, 1, 1], uColC: [1, 1, 1] };
      let atm = null, cloud = null;
      switch (kind) {
        case 'terran': Object.assign(gen, { uSea: -0.02 + 0.14 * rnd(), uTemp: (Ts - 288) / 55, uWet: -0.1 + 0.3 * rnd(), uColA: plant }); atm = AIR.terran;
          cloud = [0.40 + 0.15 * rnd(), 0.8 + 0.6 * rnd(), Ts > 299 ? 2 + Math.floor(rnd() * 3) : 1]; break;
        case 'ocean': Object.assign(gen, { uSea: 0.30 + 0.1 * rnd(), uTemp: (Ts - 288) / 55, uWet: 0.2, uColA: plant }); atm = AIR.terran;
          cloud = [0.50, 1.0 + 0.5 * rnd(), Ts > 299 ? 3 + Math.floor(rnd() * 2) : 1]; break;
        case 'ice': Object.assign(gen, { uSea: 0.1, uTemp: -1.2 - 0.5 * rnd(), uWet: -0.2 }); atm = AIR.ice; cloud = [0.30, 0.6, 0]; break;
        case 'desert': Object.assign(gen, { uSea: -0.9, uTemp: 0.9, uWet: -0.9 }); atm = AIR.desert; break;
        case 'colddesert': Object.assign(gen, { uKind: 3, uColA: [0.66, 0.38, 0.24] }); atm = E.ATMOS[3]; break;
        case 'venus': Object.assign(gen, { uKind: 1, uBands: 5, uColA: [0.93, 0.86, 0.66], uColB: [0.82, 0.72, 0.50], uColC: [0.96, 0.92, 0.78] }); atm = E.ATMOS[1]; break;
        case 'lava': Object.assign(gen, { uKind: 2, uSea: 0.05 + 0.1 * rnd(), uColA: [1, 0.9, 0.8] }); atm = AIR.lava; break;
        case 'airless': { const c = pick([[0.55, 0.53, 0.50], [0.62, 0.52, 0.44], [0.74, 0.73, 0.71]]); Object.assign(gen, { uKind: 3, uColA: c }); w.col = c; break; }
        case 'icegiant': { const deep = rnd() < 0.5; Object.assign(gen, { uKind: 1, uBands: 8 + 6 * rnd(), uColA: deep ? [0.30, 0.45, 0.90] : [0.50, 0.78, 0.86],
          uColB: deep ? [0.20, 0.32, 0.75] : [0.36, 0.60, 0.80], uColC: deep ? [0.55, 0.70, 0.95] : [0.66, 0.88, 0.92] }); atm = E.ATMOS[deep ? 7 : 6]; w.col = gen.uColA; break; }
        default: Object.assign(gen, { uKind: 1, uBands: 12 + 160 / day, uColA: sud[4], uColB: sud[5], uColC: sud[6] }); atm = sud[7]; w.col = sud[4];
      }
      w.gen = gen; w.atm = atm; w.cloud = cloud;
      w.glow = giant && Teq > 900 ? E.blackbody(Math.max(Teq, 1000)).map((c) => c * 0.35 * clamp((Teq - 900) / 900, 0, 1)) : [0, 0, 0];
      const nMoons = giant ? 1 + Math.floor(rnd() * 3) : kind !== 'lava' && kind !== 'airless' && rnd() < 0.45 ? 1 : 0;
      for (let j = 0; j < nMoons; j++) w.moons.push({ tint: giant ? pick([[0.82, 0.82, 0.86], [0.62, 0.58, 0.54], [0.92, 0.80, 0.45]]) : [0.62, 0.60, 0.58], size: giant ? 0.9 + 0.7 * rnd() : 1.2 + 0.5 * rnd() });
      if (giant && Teq < 300 && rnd() < (Teq < 150 ? 0.55 : 0.25)) { w.rings = 0.05 + 0.9 * rnd(); w.ringTint = Teq < 150 ? [0.92, 0.88, 0.80] : [0.70, 0.58, 0.46]; }
      return w;
    });
    /* which worlds to visit: the most telling ones, and not two of a kind when there is a choice; then fly outward */
    worlds.forEach((w) => { w.score = w.K.score + (w.rings ? 4 : 0) + (w.hotJ ? 3 : 0) + (w.locked && !w.giant ? 1 : 0) + w.esi * 3 + rnd() * 2.5; });
    const visit = [], seen = {};
    while (visit.length < Math.min(n >= 5 ? 4 : 3, worlds.length)) {
      let best = null, bs = -1e9;
      worlds.forEach((w) => { if (visit.includes(w)) return; const sc = w.score - (seen[w.kind] ? 4 : 0); if (sc > bs) { bs = sc; best = w; } });
      visit.push(best); seen[best.kind] = 1;
    }
    visit.sort((p, q) => p.a - q.a);
    return { seed, star, hz, snow, worlds, visit, n: worlds.length };
  }

  /* ── running the journey ── */
  const OD = { sys: null, plan: [], t: 0, tk: 0, ch: -1, cutCh: -1, seekN: 0, short: false, bakes: [], capV: 0, endDip: false, regenAt: 0, lang: -1,
    forced: +(new URLSearchParams(location.search).get('journey') || 0) };
  const CAP = { cur: null };
  function odFree() { OD.bakes.forEach((j) => E.freeBake(j)); OD.bakes = []; }
  function odLeave() { odFree(); OD.sys = null; CAP.cur = null; }
  function odSeed() {
    if (OD.forced) return clamp(OD.forced | 0, 1, 9999);
    if (S.journeyMode === 2) return clamp(S.journeySeed | 0, 1, 9999);
    if (S.journeyMode === 1) { const d = new Date(); return 1 + Math.floor(E.mulberry32(d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate())() * 9999); }
    return 1 + Math.floor(Math.random() * 9999);
  }
  const odShort = () => (E.immersive() ? 2 : S.viewMode === 0 ? 1 : 0);      // which cut of the journey: whole, for the director, for the story player
  function odPlan() {
    const sys = OD.sys; OD.short = odShort();
    let worlds = sys.visit;
    if (OD.short === 2) worlds = worlds.slice().sort((p, q) => q.score - p.score).slice(0, 2).sort((p, q) => p.a - q.a);      // in the story player: the two best worlds
    else if (OD.short) {          // inside the director: the system, then as many of the best worlds as fit its rhythm
      const k = clamp(Math.round(S.directorInterval / S.chapterLength) - 1, 1, worlds.length);
      worlds = worlds.slice().sort((p, q) => q.score - p.score).slice(0, k).sort((p, q) => p.a - q.a);
    }
    const rnd = E.mulberry32(sys.seed * 31 + 7);
    OD.plan = (OD.short === 1 ? [] : [{ k: 'star' }]).concat([{ k: 'system' }], worlds.map((w) => ({ k: 'world', w })), OD.short === 1 ? [] : [{ k: 'finale' }]);
    OD.plan.forEach((c) => { c.side = rnd() < 0.5 ? -1 : 1; c.push = rnd() < 0.7; c.r = rnd(); });
    OD.ch = -1; OD.cutCh = -1;
  }
  function odStart(seed) {
    odFree();
    OD.sys = odBuild(seed); odPlan(); OD.endDip = false;
    // the worlds we fly past are painted first and at full size; the rest only small, as they are seen from afar
    const sys = OD.sys, full = E.desk || E.tier() === 0 ? 1024 : 2048;
    sys.worlds.filter((w) => !sys.visit.includes(w)).concat(sys.visit).forEach((w) => {
      const big = sys.visit.includes(w), wd = big ? full : 512;
      w.map = E.bake('worldgen', w.gen, wd, wd / 2, true); OD.bakes.push(w.map);
      w.wx = w.cloud && big ? E.bakeClouds(sys.seed * 13 + w.i, w.cloud[0], w.cloud[1], w.cloud[2]) : null;
      if (w.wx) OD.bakes.push(w.wx);
    });
  }

  /* ── narration: the facts of each chapter and a caption written from them ── */
  const nf = (x, d) => x.toLocaleString('en-US', { maximumFractionDigits: d });
  const sig = (x) => nf(x, x >= 100 ? 0 : x >= 10 ? 1 : x >= 1 ? 2 : 3);
  const degC = (K) => Math.round(K - 273.15);
  const sm = (s) => ` <small>${s}</small>`;
  const cssCol = (c) => `rgb(${c.map((v) => Math.round(255 * Math.pow(clamp(v, 0, 1), 1 / 2.2))).join(',')})`;
  const arDays = (d) => { const s = sig(d); if (s.includes('.') || d < 3) return `${s} يوم`; return Math.round(d) <= 10 ? `${s} أيام` : `${s} يوماً`; };
  const yearFact = (P) => { const d = P * 365.25; return d < 1000 ? `${sig(d)}${sm(tx('يوم', 'days'))}` : `${sig(P)}${sm(tx('سنة', 'years'))}`; };
  function odInsights(sys, w) {
    const s = sys.star, Tc = degC(w.Ts), d = w.P * 365.25, g = nf(w.g, 2), out = [], rnd = E.mulberry32(sys.seed * 17 + w.i);
    const add = (p, ar, en) => out.push([p + rnd() * 1.5, ar, en]);
    let head;
    switch (w.kind) {
      case 'terran': head = [`يدور داخل «المنطقة الصالحة»: على هذا البعد يبقى الماء سائلاً، لا يغلي ولا يتجمد، ومتوسط حرارته ${Tc}°م.`, `It orbits inside the habitable zone: at this distance water stays liquid, neither boiling nor freezing; it averages ${Tc} °C.`]; break;
      case 'ocean': head = [`عالم محيطي داخل المنطقة الصالحة: الماء يغطي سطحه كله تقريباً، ولا تظهر منه إلا جزر متناثرة.`, `An ocean world in the habitable zone: water covers almost all of it, broken only by scattered islands.`]; break;
      case 'colddesert': head = w.inHZ ? [`يقع في المنطقة الصالحة لكنه صغير: جاذبيته لم تحتفظ بهواء كثيف، فصار صحراء باردة مثل المريخ (${Tc}°م).`, `It lies in the habitable zone but is small: its gravity could not keep a thick atmosphere, so it became a cold desert like Mars (${Tc} °C).`]
        : [`صحراء باردة بهواء رقيق مثل المريخ (${Tc}°م): الغبار الصدئ يلوّن سماءه.`, `A cold desert with thin air, like Mars (${Tc} °C): rusty dust tints its sky.`]; break;
      case 'ice': head = [`أبعد من المنطقة الصالحة: الماء هنا جليد (${Tc}°م)، والجليد الأبيض يعكس معظم الضوء فيزيده برودة.`, `Beyond the habitable zone water is ice (${Tc} °C), and white ice reflects most of the light, which makes it colder still.`]; break;
      case 'desert': head = [`أقرب إلى نجمه من المنطقة الصالحة: تبخّر ماؤه وتسرّب إلى الفضاء، فبقي عالماً من الكثبان والصخر (${Tc}°م).`, `Closer to its star than the habitable zone: its water evaporated and leaked away to space, leaving a world of dunes and rock (${Tc} °C).`]; break;
      case 'venus': head = [`توأم للزهرة: غلاف سميك من ثاني أكسيد الكربون يحبس الحرارة (احتباس حراري جامح)، فيبلغ سطحه ${Tc}°م.`, `A Venus twin: a thick carbon-dioxide atmosphere traps the heat (a runaway greenhouse), so its surface reaches ${Tc} °C.`]; break;
      case 'lava': head = [`حرارته ${Tc}°م تكفي لصهر الصخور: بحار من الحمم تتوهج في جانبه المظلم.`, `At ${Tc} °C the rock itself melts: seas of lava glow on its night side.`]; break;
      case 'airless': head = [`سرعة الإفلات منه ${nf(w.vesc, 1)} كم/ث فقط: جاذبيته أضعف من أن تمسك هواءً، فتبقى فوهاته محفوظة مليارات السنين.`, `Its escape velocity is only ${nf(w.vesc, 1)} km/s, too weak to hold any air, so its craters survive for billions of years.`]; break;
      case 'icegiant': head = [`عملاق جليدي (${Tc}°م): الميثان في هوائه يمتص الضوء الأحمر، فيبدو أزرق مثل أورانوس ونبتون.`, `An ice giant (${Tc} °C): methane in its air absorbs red light, so it looks blue, like Uranus and Neptune.`]; break;
      case 'neptune': head = [`كوكب بحجم نبتون لكنه أقرب كثيراً إلى نجمه (${Tc}°م): هواؤه من الهيدروجين والهيليوم ساخن ومنتفخ.`, `Neptune-sized but far closer to its star (${Tc} °C): its hydrogen–helium air is hot and swollen.`]; break;
      default: head = [
        [`عملاق غازي بارد (${Tc}°م): سحب الأمونيا ترسم عليه أحزمة ملوّنة كأحزمة المشتري.`, `A cold gas giant (${Tc} °C): ammonia clouds paint belts on it like Jupiter's.`],
        [`عملاق أدفأ قليلاً (${Tc}°م): سحبه من بخار الماء، فيعكس معظم الضوء ويبدو أبيض ناصعاً.`, `A slightly warmer giant (${Tc} °C): its clouds are water, so it reflects most of the light and shines brilliant white.`],
        [`عملاق حار بلا سحب (${Tc}°م): هواؤه الصافي يشتّت الضوء الأزرق، فيبدو بلون السماء.`, `A hot giant with no clouds at all (${Tc} °C): its clear air scatters blue light, so it is sky-coloured.`],
        [`عملاق شديد الحرارة (${Tc}°م): بخار الصوديوم والبوتاسيوم يمتص الضوء، فيبدو أظلم من الفحم.`, `A scorching giant (${Tc} °C): sodium and potassium vapour drink the light, leaving it darker than coal.`],
        [`أحرّ أنواع العمالقة (${Tc}°م): سحبه حبيبات من الصخر، ويتوهج بلون أحمر خافت من شدة حرارته.`, `The hottest kind of giant (${Tc} °C): its clouds are grains of rock, and it glows a dull red with its own heat.`],
      ][SUDARSKY.indexOf(w.sud)];
    }
    const lush = w.kind === 'terran' || w.kind === 'ocean';
    if (w.hotJ) add(9, `«مشتري حار»: عملاق أقرب إلى نجمه من عطارد إلى الشمس، يكمل سنته في ${arDays(d)} فقط${w.R > 11.6 ? '، والحرارة نفخته فصار أكبر من المشتري' : ''}.`, `A "hot Jupiter": a giant closer to its star than Mercury is to the Sun, circling it in just ${sig(d)} days${w.R > 11.6 ? ', puffed up by the heat beyond Jupiter\'s size' : ''}.`);
    if (w.locked) add(8.5, `مقيّد مدّياً: يواجه نجمه بوجه واحد دائماً، فنصفه نهار لا ينتهي ونصفه ليل لا ينتهي.`, `Tidally locked: it always turns the same face to its star, endless day on one side and endless night on the other.`);
    if (w.rings) add(9, `حلقاته داخل «حد روش» (نحو 2.4 من نصف قطره): هناك يمزّق المدّ أي قمر يحاول أن يتكوّن، فيبقى الركام حلقات.`, `Its rings lie inside the Roche limit, about 2.4 radii out: there tides tear apart any moon trying to form, so the debris stays a ring.`);
    if (w.giant && w.inHZ) add(9.5, `عملاق داخل المنطقة الصالحة: لا سطح يُوقف عليه، لكن أقماره الصخرية قد تحمل ماءً سائلاً.`, `A giant inside the habitable zone: there is nowhere to stand, but its rocky moons could hold liquid water.`);
    if (w.giant && w.Teq < 200 && w.moons.length) add(6, `قد تخفي أقماره الجليدية محيطات تحت قشرتها يدفئها المدّ، كما في قمر المشتري يوروبا.`, `Its icy moons may hide oceans beneath their crust, warmed by tides, as on Jupiter's moon Europa.`);
    if (s.cls === 'M' && w.inHZ) add(8, `نجمه قزم أحمر خافت، فالمنطقة الصالحة قريبة منه جداً: سنة هذا العالم ${arDays(d)} فقط.`, `Its star is a faint red dwarf, so the habitable zone hugs it: a year here lasts only ${sig(d)} days.`);
    if (lush && s.cls === 'M') add(7, `تحت ضوء أحمر خافت قد تكون النباتات داكنة، بل سوداء، لتلتقط كل ما تستطيع من الضوء.`, `Under dim red light, plants might be dark, even black, to catch every bit of light they can.`);
    if (lush && (s.cls === 'F' || s.cls === 'A')) add(6.5, `ضوء نجمه أزرق قوي، وقد تعكس نباتاته شيئاً منه لتحمي نفسها.`, `Its star's light is strong and blue; plants here might reflect some of it to protect themselves.`);
    if (lush && w.hx > 0.55) add(7, `بعيد نسبياً عن نجمه، لكن ثاني أكسيد الكربون يتراكم في هوائه فيدفئه: إنها دورة الكربونات والسيليكات التي تضبط حرارة الأرض أيضاً.`, `Fairly far from its star, but carbon dioxide builds up in its air and keeps it warm: the carbonate–silicate cycle that also regulates Earth.`);
    if (lush && w.Ts > 299) add(6.5, `بحاره أدفأ من 26°م، وهي الحرارة التي تحتاجها الأعاصير لتولد.`, `Its seas are warmer than 26 °C, warm enough to breed hurricanes.`);
    if (!w.giant && w.g > 1.6) add(6.5, `جاذبيته ${g} ضعف جاذبية الأرض: من يزن 70 كغ عندنا يشعر هنا أنه ${Math.round(70 * w.g)} كغ.`, `Gravity is ${g} times Earth's: someone who weighs 70 kg at home would feel like ${Math.round(70 * w.g)} kg here.`);
    if (!w.giant && w.g < 0.45) add(6, `جاذبيته ${g} فقط من جاذبية الأرض: لو قفزت هنا لبلغت قفزتك ${sig(1 / w.g)} ضعف ارتفاعها على الأرض.`, `Gravity is only ${g} of Earth's: a jump here would carry you ${sig(1 / w.g)} times higher.`);
    if (!w.giant && w.M > 2) add(6, `«أرض فائقة» كتلتها ${sig(w.M)} ضعف كتلة الأرض: لا يدور مثلها حول الشمس، لكنها من أكثر الكواكب شيوعاً في المجرة.`, `A "super-Earth" of ${sig(w.M)} Earth masses: none orbit our Sun, yet they are among the commonest planets in the galaxy.`);
    if (w.esi > 0.8 && lush) add(7.5, `مؤشر تشابهه مع الأرض ${w.esi.toFixed(2)} من 1: من أقرب ما يمكن أن نجده لكوكبنا.`, `Its Earth Similarity Index is ${w.esi.toFixed(2)} out of 1, about as close to home as worlds get.`);
    else if (w.esi > 0.75) add(7.5, `على الورق يشبه الأرض كثيراً (مؤشر التشابه ${w.esi.toFixed(2)})، لكن المؤشر لا يرى الماء ولا الهواء: الحجم والحرارة وحدهما لا يصنعان بيتاً.`, `On paper it is very Earth-like (similarity ${w.esi.toFixed(2)}), but the index sees neither water nor air: size and warmth alone do not make a home.`);
    if (w.starSize > 3) add(5.5, `يبدو قرص نجمه في سمائه ${sig(w.starSize)} ضعف قرص الشمس في سمائنا.`, `Its star looks ${sig(w.starSize)} times wider in its sky than our Sun does in ours.`);
    out.sort((p, q) => q[0] - p[0]);
    return out.length ? [head, [out[0][1], out[0][2]]] : [head];
  }
  function odNarrate(C) {
    const sys = OD.sys, s = sys.star, n = sys.n, nA = s.nameAr, nE = s.nameEn;
    const say = (title, desc) => { CAP.cur = { id: 'odyssey', v: ++OD.capV, ar: [title[0], desc[0]], en: [title[1], desc[1]] }; };
    if (C.k === 'star') {
      const lum = s.L >= 1 ? [`أسطع من الشمس ${sig(s.L)} مرة`, `${sig(s.L)} times brighter than the Sun`] : [`أخفت من الشمس ${sig(1 / s.L)} مرة`, `${sig(1 / s.L)} times fainter than the Sun`];
      const life = sig(s.life), age = sig(s.age), pk = Math.round(s.peak);
      const about = {
        M: [`قزم أحمر ${lum[0]}. ثلاثة من كل أربعة نجوم في المجرة مثله، وسيعيش أطول من عمر الكون الحالي بكثير.`, `A red dwarf, ${lum[1]}. Three in four stars in the galaxy are like it, and it will outlive the present age of the universe many times over.`],
        K: [`قزم برتقالي أبرد من الشمس قليلاً ويعيش أطول منها، نحو ${life} مليار سنة. يرى كثير من العلماء أن نجوماً مثله أنسب النجوم للحياة.`, `An orange dwarf, a little cooler than the Sun and longer-lived, about ${life} billion years. Many scientists think stars like it are the kindest to life.`],
        G: [`نجم شبيه بالشمس، حرارة سطحه ${nf(s.T, 0)} كلفن، مضى من عمره ${age} مليار سنة من نحو ${life} مليار.`, `A Sun-like star with a ${nf(s.T, 0)} K surface, ${age} billion years into a life of about ${life} billion.`],
        F: [`أسخن من الشمس وأكبر وضوءه أبيض مائل للزرقة، لكنه يحرق وقوده أسرع: سيعيش نحو ${life} مليار سنة فقط.`, `Hotter and larger than the Sun, with a bluish-white light, it burns its fuel faster: about ${life} billion years in all.`],
        A: [`نجم أبيض ${lum[0]}، لكنه يستهلك وقوده بسرعة: لن يعيش أكثر من ${life} مليار سنة.`, `A white star ${lum[1]}, burning through its fuel: it will live no more than ${life} billion years.`],
      }[s.cls];
      const where = pk > 750 ? ['في الأشعة تحت الحمراء التي لا تراها أعيننا', 'in the infrared, invisible to our eyes'] : pk < 450 ? ['في الأزرق والبنفسجي', 'in the blue and violet'] : ['في الضوء الذي نراه', 'in the light we see'];
      say([`رحلة #${sys.seed} · ${nA}`, `Journey #${sys.seed} · ${nE}`],
        [`${about[0]} ذروة ضوئه عند ${pk} نانومتر، ${where[0]} (قانون فين: كلما سخن النجم قصرت موجة ضوئه).`,
         `${about[1]} Its light peaks at ${pk} nm, ${where[1]} (Wien's law: the hotter the star, the shorter the wave).`]);
      C.fig = { k: ['حرارة سطح النجم', 'Surface of the star'], v: nf(s.T, 0), u: ['كلفن', 'kelvin'] };
      C.facts = [['النجم', 'Star', `${tx(nA, nE)}${sm(s.spec)}`], ['حرارة السطح', 'Surface', `${nf(s.T, 0)}${sm('K')}`], ['الكتلة', 'Mass', `${sig(s.M)}${sm('M☉')}`],
        ['اللمعان', 'Luminosity', `${sig(s.L)}${sm('L☉')}`], ['ذروة الضوء', 'Light peak', `${pk}${sm('nm')}`], ['المنطقة الصالحة', 'Habitable zone', `${sig(sys.hz[0])}–${sig(sys.hz[1])}${sm('AU')}`]];
    } else if (C.k === 'system' || C.k === 'finale') {
      const rocky = sys.worlds.filter((w) => !w.giant).length, hzW = sys.worlds.filter((w) => w.inHZ);
      if (C.k === 'system') {
        const hzS = hzW.length ? [`والحزام الأخضر هو المنطقة الصالحة للحياة، وفيه ${hzW.map((w) => `${nA} ${w.letter}`).join(' و')}.`, `The green band is the habitable zone, home to ${hzW.map((w) => `${nE} ${w.letter}`).join(' and ')}.`]
          : ['ولا يدور أي كوكب داخل المنطقة الصالحة (الحزام الأخضر) هذه المرة.', 'This time no planet orbits inside the habitable zone, the green band.'];
        say([`نظام ${nA}`, `The ${nE} system`],
          [`${n} كواكب تدور حول ${nA}. القريبة تسرع والبعيدة تتمهل: قانون كبلر الثالث، مربع زمن الدوران يتناسب مع مكعب البعد. ${hzS[0]}`,
           `${n} planets circle ${nE}. The inner ones race and the outer ones crawl: Kepler's third law, the square of the year grows as the cube of the distance. ${hzS[1]}`]);
        C.fig = { k: ['كواكب هذا النظام', 'Planets in this system'], v: String(n), u: ['', ''] };
        C.facts = [['صخرية + عملاقة', 'Rocky + giant', `${rocky} + ${n - rocky}`], ['في المنطقة الصالحة', 'In habitable zone', `${hzW.length}`],
          ['المنطقة الصالحة', 'Habitable zone', `${sig(sys.hz[0])}–${sig(sys.hz[1])}${sm('AU')}`], ['خط الجليد', 'Snow line', `${sig(sys.snow)}${sm('AU')}`],
          ['سنة الأقرب', 'Innermost year', yearFact(sys.worlds[0].P)], ['سنة الأبعد', 'Outermost year', yearFact(sys.worlds[n - 1].P)]];
      } else {
        const best = sys.worlds.reduce((p, q) => (q.esi > p.esi ? q : p));
        const tail = sys.seed === 1679 ? ['1679 = 23 × 73. هل تعرف من أرسل هذا العدد إلى النجوم، ولماذا اختار عددين أوليين؟', '1679 = 23 × 73. Do you know who sent this number to the stars, and why two primes?']
          : OD.forced || S.journeyMode === 2 ? [`رحلة محفوظة بالرقم ${sys.seed}؛ غيّر الرقم من الإعدادات لتنطلق إلى نظام آخر.`, `A saved journey, number ${sys.seed}; change the number in the settings to fly somewhere else.`]
          : S.journeyMode === 1 ? ['هذه رحلة اليوم، وغداً نظام آخر.', "This is today's journey; tomorrow brings another system."]
          : [`في المرة القادمة يُبنى نظام جديد كلياً. لتعود إلى هذا النظام اختر «رحلة محفوظة» بالرقم ${sys.seed}.`, `Next time a whole new system is built. To come back to this one, choose a saved journey, number ${sys.seed}.`];
        say([`نهاية الرحلة #${sys.seed}`, `End of journey #${sys.seed}`],
          [`أكثر عوالم ${nA} شبهاً بالأرض هو ${nA} ${best.letter}، بمؤشر تشابه ${best.esi.toFixed(2)}. ${tail[0]}`, `The most Earth-like world here is ${nE} ${best.letter}, with a similarity index of ${best.esi.toFixed(2)}. ${tail[1]}`]);
        C.fig = { k: ['شبه أقرب عوالمه إلى الأرض', 'Likeness of its most Earth-like world'], v: nf(best.esi * 100, 0), u: ['%', '%'] };
        C.facts = [['الرحلة', 'Journey', `#${sys.seed}`], ['النجم', 'Star', `${tx(nA, nE)}${sm(s.spec)}`], ['الكواكب', 'Planets', `${n}`], ['عوالم زرناها', 'Worlds visited', `${sys.visit.length}`],
          ['الأشبه بالأرض', 'Most Earth-like', tx(`${nA} ${best.letter}`, `${nE} ${best.letter}`)], ['مؤشر التشابه', 'Similarity index', best.esi.toFixed(2)]];
      }
    } else {
      const w = C.w, kn = w.sud && w.kind === 'giant' ? [`${w.K.ar} · ${w.sud[2]}`, `${w.K.en} · ${w.sud[3]}`] : [w.K.ar, w.K.en];
      const lines = odInsights(sys, w);
      say([`${nA} ${w.letter} · ${kn[0]}`, `${nE} ${w.letter} · ${kn[1]}`], [lines.map((l) => l[0]).join(' '), lines.map((l) => l[1]).join(' ')]);
      C.fig = { k: w.giant ? ['حرارة أعالي السحب', 'Cloud tops'] : ['حرارة سطحه', 'Surface temperature'], v: String(degC(w.Ts)), u: ['°م', '°C'] };
      C.facts = [['البعد عن النجم', 'Distance', `${sig(w.a)}${sm('AU')}`], ['السنة', 'Year', yearFact(w.P)], [w.giant ? 'حرارة أعالي السحب' : 'الحرارة', w.giant ? 'Cloud tops' : 'Temperature', `${degC(w.Ts)}${sm('°C')}`],
        ['الجاذبية', 'Gravity', `${nf(w.g, 2)}${sm('g')}`], ['القطر', 'Diameter', `${sig(w.R)}${sm(tx('× الأرض', '× Earth'))}`], ['التشابه مع الأرض', 'Earth similarity', w.esi.toFixed(2)]];
    }
  }

  /* ── drawing ── */
  function odBasis(axis) { const a1 = v3.norm(v3.cross(axis, Math.abs(axis[1]) < 0.9 ? Y : X)), a2 = v3.cross(axis, a1); return { a1, a2, axis }; }
  function odDrawWorld(w, pos, R, sunV, B, spin, light) {
    if (!w.map || !w.map.ready) return 0;    // not painted yet: the generator is still at work
    return drawBody(pos, R, 9, { uBasis: basisMat(B), uSpin: spin, uEmis: 1, uColor: w.col, uSunV: sunV, uRingN: mulDir(cam.view, B.axis),
      uLightTint: light, uRingSeed: w.rings || 0, uGlow: w.glow, atm: w.atm, world: { map: w.map, wx: w.wx, clouds: w.wx ? 1 : 0, kind: w.gen.uKind } });
  }
  function odRing(w, pos, R, B, sunPos, light) {
    use(P.ring, { uVP: cam.vp, uCenter: pos, uA1: B.a1, uA2: B.a2, uR: R, uOut: 2.6, uSun: sunPos, uCam: cam.eye, uN: B.axis, uType: 9, uStyle: S.planetStyle,
      uTint: w.ringTint, uRingSeed: w.rings, uLightTint: light });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  const camAxes = () => { const toCam = v3.norm(cam.eye), right = v3.norm(v3.cross(Y, toCam)); return { toCam, right, up: v3.cross(toCam, right) }; };
  // the camera distance that keeps every point in the frame, perspective included (the near side of a tilted ring
  // looks bigger than the far side); m = share of the half-frame to use: [sideways, above, below the centre]
  function fitDist(pts, m) {
    const { toCam, right, up } = camAxes(); let D = 1;
    for (const p of pts) {
      const z = v3.dot(p, toCam), x = Math.abs(v3.dot(p, right)), y = v3.dot(p, up);
      D = Math.max(D, z + x / (cam.tanX * m[0]), z + (y > 0 ? y / (cam.tanY * m[1]) : -y / (cam.tanY * m[2])));
    }
    return D;
  }

  // chapter: the star up close, then a slow pull back that reveals the Sun's outline drawn to the same scale
  function odStarScene(c, C, u) {
    const s = OD.sys.star, R = 10, { right, up } = camAxes();
    const rSun = R / s.R, tan = Math.min(cam.tanX, cam.tanY), fit = (r) => Math.max(1, r / tan / 44);
    const near = fit(R * 1.3), far = rSun > R * 1.15 ? fit(rSun * 1.12) : near;
    cam.storyDist = far > near * 1.02 ? lerp(near * 0.94, far, smooth((u - 0.2) / 0.6)) : near * (C.push ? 1 - 0.08 * smooth(u) : 0.93 + 0.07 * smooth(u));
    stateBodies();
    drawBody([0, 0, 0], R, 8, { uBasis: upBasis(), uSpin: OD.tk * 0.02, uEmis: 0.85, uColor: s.tint8, uSunV: [0, 0, 0], uRingN: [0, 1, 0] });
    gl.depthMask(false);
    corona([0, 0, 0], R * 2.7, s.col, 0.6);
    gl.disable(gl.DEPTH_TEST);
    drawPath(circle([0, 0, 0], right, up, rSun, 240), [1.0, 0.84, 0.5], 1.4 * c.pxScale, 0.55, { dash: 3 });
    label([0, R * 1.2, 0], tx(s.nameAr, s.nameEn), `${s.spec} · ${tx('المتقطعة: الشمس بالمقياس نفسه', 'dashed: the Sun to scale')}`, cssCol(s.col), true);
  }

  // chapter: the whole system from above its plane; the planets move by Kepler's third law (exact ratios, sped up)
  function odSystemScene(c, C, u, finale) {
    const sys = OD.sys, ws = sys.worlds, n = ws.length, s = sys.star, O = [0, 0, 0];
    if (!C.basis) { const { toCam, right, up } = camAxes(), nrm = v3.norm(v3.add(up, v3.mul(toCam, finale ? 1.35 : 0.95))); C.basis = { e1: right, e2: v3.norm(v3.cross(nrm, right)), nrm }; }
    const { e1, e2, nrm } = C.basis;
    const Rst = 1.6 + 1.3 * Math.sqrt(clamp(s.R, 0.15, 2.5)), r0 = Rst * 2.4 + 2.5, r1 = 34;
    const la0 = Math.log(ws[0].a), span = Math.max(Math.log(ws[n - 1].a) - la0, 1e-3), rOf = (a) => r0 + (r1 - r0) * (Math.log(a) - la0) / span;
    const asp = cam.tanX / cam.tanY;      // the outermost orbit and its planet, in perspective (again if the screen changes shape)
    if (!C.fit || Math.abs(C.fitA - asp) > 0.01) { C.fit = fitDist(circle(O, e1, e2, r1 + 3.5, 48), [0.9, 0.8, 0.52]); C.fitA = asp; }
    cam.storyDist = C.fit / 44 * (finale ? 1.02 + 0.1 * smooth(u) : C.push ? 1.04 - 0.06 * smooth(u) : 0.98 + 0.05 * smooth(u));
    const ppu = cam.focal / Math.max(v3.len(cam.eye), 1), lw = c.pxScale;           // screen pixels per unit at the star
    // orbits, the habitable zone (a soft green band) and the snow line, under the planets
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    if (sys.hz[1] > ws[0].a / 1.8 && sys.hz[0] < ws[n - 1].a * 1.8) {
      const h0 = clamp(rOf(sys.hz[0]), r0 * 0.55, r1 * 1.25), h1 = clamp(rOf(sys.hz[1]), r0 * 0.55, r1 * 1.25), NB = 14, bw = Math.max((h1 - h0) / NB * ppu * 2.2, 1.5);
      for (let k = 0; k < NB; k++) drawPath(circle(O, e1, e2, lerp(h0, h1, (k + 0.5) / NB), 160), [0.20, 0.80, 0.40], bw, 0.011 * Math.sin(Math.PI * (k + 0.5) / NB) + 0.004);
      drawPath(circle(O, e1, e2, h0, 200), [0.35, 1.0, 0.55], 1.1 * lw, 0.22, { dash: 2 });
      drawPath(circle(O, e1, e2, h1, 200), [0.35, 1.0, 0.55], 1.1 * lw, 0.22, { dash: 2 });
      const hm = (h0 + h1) / 2;
      label(v3.add(v3.mul(e1, -0.72 * hm), v3.mul(e2, -0.69 * hm)), tx('المنطقة الصالحة للحياة', 'habitable zone'), `${sig(sys.hz[0])}–${sig(sys.hz[1])} AU`, '#7dffa8');
    }
    if (sys.snow > ws[0].a / 1.5 && sys.snow < ws[n - 1].a * 1.2) {
      const rs = rOf(sys.snow);
      drawPath(circle(O, e1, e2, rs, 200), [0.55, 0.8, 1.0], 1.1 * lw, 0.3, { dash: 3 });
      if (!finale) label(v3.add(v3.mul(e1, -0.56 * rs), v3.mul(e2, 0.83 * rs)), tx('خط الجليد', 'snow line'), `${sig(sys.snow)} AU`, '#9fd0ff', true);
    }
    ws.forEach((w) => drawPath(circle(O, e1, e2, rOf(w.a), 200), w.col.map((v) => 0.35 + 0.65 * v), 1.1 * lw, 0.26));
    // the star and its planets
    stateBodies();
    const sunV = mulPoint(cam.view, O), w0 = TAU / 9, jobs = [];
    drawBody(O, Rst, 8, { uBasis: upBasis(), uSpin: OD.tk * 0.02, uEmis: 0.9, uColor: s.tint8, uSunV: sunV, uRingN: [0, 1, 0] });
    ws.forEach((w) => {
      const r = rOf(w.a), th = w.ph + OD.tk * w0 * Math.pow(ws[0].a / w.a, 1.5);     // ω ∝ a^-3/2
      const pos = v3.add(v3.mul(e1, Math.cos(th) * r), v3.mul(e2, Math.sin(th) * r)), rp = 0.75 + 0.55 * Math.sqrt(w.R);
      const ob = w.obl * Math.PI / 180, B = odBasis(v3.norm(v3.add(v3.mul(nrm, Math.cos(ob)), v3.mul(e1, Math.sin(ob)))));
      odDrawWorld(w, pos, rp, sunV, B, w.locked ? th : OD.tk * 0.3 - w.ph, s.light);
      if (w.rings) jobs.push([w, pos, rp, B]);
      label(v3.add(pos, v3.mul(nrm, rp * 1.4 + 0.6)), w.letter, finale ? '' : tx(w.K.ar, w.K.en), cssCol(w.col));
    });
    gl.depthMask(false);
    jobs.forEach(([w, pos, rp, B]) => odRing(w, pos, rp, B, O, s.light));
    corona(O, Rst * 5.5, s.col, 0.5);
  }

  // chapter: one world up close while its star swings from behind us to behind it (day side, terminator, glowing air)
  function odWorldScene(c, C, u) {
    const sys = OD.sys, w = C.w, s = sys.star, R = 10, { toCam, right, up } = camAxes();
    if (!C.basis) {
      let axis;
      if (w.rings) { const op = 0.36 + 0.14 * C.r; axis = v3.norm(v3.add(v3.mul(up, Math.cos(op)), v3.mul(toCam, Math.sin(op)))); }   // rings opened toward us
      else { const ob = Math.min(w.obl, 50) * Math.PI / 180; axis = v3.norm(v3.add(v3.mul(up, Math.cos(ob)), v3.mul(right, C.side * Math.sin(ob)))); }
      C.basis = odBasis(axis);
    }
    const B = C.basis, ringed = !!w.rings, pts = [v3.mul(right, R * 1.08), v3.mul(right, -R * 1.08), v3.mul(up, R * 1.08), v3.mul(up, -R * 1.08)];
    if (ringed) for (let k = 0; k < 32; k++) { const t = k / 32 * TAU; pts.push(v3.add(v3.mul(B.a1, Math.cos(t) * R * 2.55), v3.mul(B.a2, Math.sin(t) * R * 2.55))); }
    cam.storyDist = Math.max(fitDist(pts, [0.93, 0.86, 0.84]), 42) / 44 * (C.push ? 1.06 - 0.09 * smooth(u) : 0.97 + 0.08 * smooth(u));
    const a0 = 0.5 + 0.3 * C.r, a1 = w.kind === 'lava' ? 2.5 : w.atm ? 2.15 + 0.45 * C.r : 1.7 + 0.2 * C.r, a = lerp(a0, a1, smooth(u * 1.05));
    const ld = v3.norm(v3.add(v3.add(v3.mul(toCam, Math.cos(a)), v3.mul(right, C.side * Math.sin(a))), v3.mul(up, 0.16)));
    const sunPos = v3.mul(ld, 4000), sunV = mulPoint(cam.view, sunPos);
    stateBodies();
    odDrawWorld(w, [0, 0, 0], R, sunV, B, w.locked ? -0.4 * C.side : OD.tk * clamp(1.4 / w.day, 0.02, 0.18) - C.r * TAU, s.light);
    w.moons.slice(0, 2).forEach((m, j) => {
      const mp = j === 0 ? v3.add(v3.add(v3.mul(toCam, cam.dist * 0.42), v3.mul(right, -C.side * cam.dist * 0.58 * Math.min(cam.tanX * 0.55, 0.28))), v3.mul(up, -cam.dist * 0.115))
        : v3.add(v3.add(v3.mul(right, C.side * R * 2.0), v3.mul(toCam, -R * 2.6)), v3.mul(up, R * 0.55));
      drawBody(mp, j === 0 ? m.size : m.size * 0.8, 0, { uBasis: upBasis(), uSpin: -0.4 - j * 2.1, uEmis: 1, uColor: m.tint, uSunV: sunV, uRingN: [0, 1, 0], uMoonTint: m.tint, uLightTint: s.light });
    });
    gl.depthMask(false);
    if (ringed) odRing(w, [0, 0, 0], R, B, sunPos, s.light);
    corona(v3.mul(ld, 160), 26 * clamp(Math.sqrt(w.starSize), 0.45, 3.2), s.col, 0.9 * (1 - 0.8 * smooth((a - 2.2) / 0.45)));
    label([0, R * (ringed ? 1.3 : 1.16), 0], tx(`${s.nameAr} ${w.letter}`, `${s.nameEn} ${w.letter}`), tx(w.K.ar, w.K.en), cssCol(w.col), true);
  }

  function odyssey(c) {
    if (OD.regenAt && performance.now() > OD.regenAt && !OD.endDip) {        // a journey setting changed: cut to black and set off again
      if (E.dip(() => { OD.endDip = false; odStart(odSeed()); OD.t = 0; st.snap = 2; })) { OD.regenAt = 0; OD.endDip = true; }
    }
    if (!OD.sys) { odStart(odSeed()); OD.t = st.t; }
    if (OD.short !== odShort()) { odPlan(); OD.t = 0; }
    if (st.seekN !== OD.seekN) { OD.seekN = st.seekN; OD.t = st.t; OD.ch = -1; }
    const LEN = S.chapterLength, plan = OD.plan, total = plan.length * LEN;
    OD.t += E.immersive() ? c.dt : S.timeSpeed > 0 ? c.dt / S.timeSpeed : 0;      // chapters run on real time, so there is time to read
    OD.tk += c.dt;                                         // the planets follow the time-speed setting
    if (!OD.short && !E.immersive() && OD.t > total - 0.55 && !OD.endDip) {   // the end: a new system, or the same one again
      OD.endDip = E.dip(() => { OD.endDip = false; const sd = odSeed(); if (sd !== OD.sys.seed) odStart(sd); else odPlan(); OD.t = 0; st.snap = 2; });
    }
    const ch = clamp(Math.floor(OD.t / LEN), 0, plan.length - 1), u = clamp(OD.t / LEN - ch, 0, 1), C = plan[ch];
    if (ch < plan.length - 1 && OD.t > (ch + 1) * LEN - 0.55 && OD.cutCh !== ch && !OD.endDip) { if (E.dip(() => {})) OD.cutCh = ch; }
    if (ch !== OD.ch || S.language !== OD.lang) { if (ch !== OD.ch) { C.basis = null; C.fit = 0; st.snap = 2; } OD.ch = ch; OD.lang = S.language; odNarrate(C); }
    audio.planet = C.k === 'star' ? 8 : C.k !== 'world' ? -1 : C.w.giant ? (C.w.rings ? 5 : C.w.hotJ ? 4 : 7) : C.w.locked ? 0 : C.w.inHZ ? 3 : 1;      // an invented world borrows the voice of the nearest thing we know
    if (C.k === 'star') odStarScene(c, C, u);
    else if (C.k === 'world') odWorldScene(c, C, u);
    else odSystemScene(c, C, u, C.k === 'finale');
    facts = C.facts;
    audio.tick = 0; audio.chirp = 0;
  }

  const SCENES = { pulsar, trappist, kilonova, threebody, ton618, symphony, sizes, odyssey };
  const LEAVE = { odyssey: odLeave };      // stories that hold GPU memory free it when we leave them

  /* ═════════ stories told in chapters (shorts.js, films.js) ═════════
     A definition is { q: [ar, en], beats: [{ s: seconds, ar, en }], cam(x) → camera, draw(c, x), count(x), facts(x), enter(), leave() }.
     x is the moment being told: x.b the chapter, x.u how far through it (0…1), x.s seconds into it, x.t seconds into the
     story, and x.ease(key, value, rate), which glides toward a value and jumps to it when the story is cut or rewound. */
  const DEFS = {}, TALES = {};
  const total = (d) => d.beats.reduce((a, b) => a + b.s, 0);
  const X0 = { b: 0, u: 0, s: 0, t: 0, dt: 0, id: '', eased: {}, cut: true,
    ease(key, v, rate) {
      const e = X0.eased, arr = Array.isArray(v), k = X0.cut || !(key in e) ? 1 : 1 - Math.exp(-X0.dt * (rate || 2.2));
      e[key] = arr ? v.map((q, i) => (k === 1 ? q : e[key][i] + (q - e[key][i]) * k)) : k === 1 ? v : e[key] + (v - e[key]) * k;
      return e[key];
    } };
  function moment(def, t) {
    let b = 0, t0 = 0; const n = def.beats.length;
    while (b < n - 1 && t >= t0 + def.beats[b].s) t0 += def.beats[b++].s;
    X0.b = b; X0.s = Math.max(0, t - t0); X0.u = clamp(X0.s / def.beats[b].s, 0, 1); X0.t = t;
    return X0;
  }
  function begin(id) {
    if (st.id === id) return;
    if (LEAVE[st.id]) LEAVE[st.id]();
    if (DEFS[st.id] && DEFS[st.id].leave) DEFS[st.id].leave();
    st.id = id; st.t = ST0; st.snap = ST0 > 0 ? 3 : 0; ST0 = 0; st.dip = false; audio.tick = 0; audio.chirp = 0; audio.cue = ''; still(); facts = [];
    X0.id = id; X0.eased = {}; X0.cut = true; X0.beat = -1; cam.lensSnap = true;
    if (DEFS[id] && DEFS[id].enter) DEFS[id].enter();
  }
  let factsKey = '';
  const odTale = () => ({ q: ['كيف يبدو نظام كوكبي لم يره أحد؟', 'What does a planetary system nobody has seen look like?'], kind: 'film', beats: (OD.sys && OD.plan ? OD.plan : [0, 0, 0, 0]).map(() => ({ s: S.chapterLength, ar: '', en: '' })) });
  const say = (d, b) => (d.text ? d.text(b) : d.beats[b]);
  /* the wallpaper has room for the whole account; the story player takes its opening sentences */
  const brief = (t, n) => { const p = t.replace(/([.؟?!])\s+/g, '$1\n').split('\n'); let o = p[0]; for (let i = 1; i < p.length && (o + p[i]).length < n; i++) o += ' ' + p[i]; return o; };
  window.OLX_STORIES = {
    audio,
    /* the camera of a story that brings its own; asked for before anything is drawn */
    rig(id, dt) {
      const d = DEFS[id]; if (!d) return null;
      begin(id); X0.dt = dt; return d.cam(moment(d, st.t));
    },
    draw(id, c) {
      if (!DEFS[id] && !SCENES[id]) return;                  // its file has not arrived yet (the first frames of a visit)
      begin(id);
      used = 0;
      const d = DEFS[id];
      if (d) {
        const x = moment(d, st.t), dt = E.immersive() || !S.timeSpeed ? c.dt : c.dt / S.timeSpeed;   // chapters run on real time, so there is time to read
        if (x.beat !== x.b) { audio.cue = x.b === 0 ? 'open' : 'turn'; audio.cueN = (audio.cueN || 0) + 1; x.beat = x.b; }
        d.draw(c, x); facts = d.facts ? d.facts(x) : [];
        X0.cut = false; st.t += dt;
        // on its own in the wallpaper a story starts over; the director and the story player move on by themselves
        if (S.viewMode !== 0 && !E.immersive() && st.t > total(d) - 0.5 && !st.dip) st.dip = E.dip(() => { st.t = 0; st.dip = false; X0.cut = true; X0.beat = -1; cam.lensSnap = true; });
      } else {
        SCENES[id](c);
        if (st.snap) { st.snap--; cam.logDist.snap(Math.log(E.SHOTS[E.shot()].dist * (cam.storyDist || 1))); }
        const q = TALES[id], b = id === 'odyssey' ? OD.ch : q ? moment(q, st.t % total(q)).b : -1;
        if (b >= 0 && X0.beat !== b) { audio.cue = b === 0 ? 'open' : 'turn'; audio.cueN = (audio.cueN || 0) + 1; X0.beat = b; }
        X0.cut = false; st.t += c.dt;
      }
      gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    },
    seek(t) { st.t = t; st.snap = 2; st.seekN = (st.seekN || 0) + 1; st.dip = false; X0.beat = -1; if (DEFS[st.id] && DEFS[st.id].seek) DEFS[st.id].seek(t); },   // jump to a moment of the current story
    idle() { if (st.id) { if (LEAVE[st.id]) LEAVE[st.id](); if (DEFS[st.id] && DEFS[st.id].leave) DEFS[st.id].leave(); st.id = ''; used = 0; audio.tick = 0; audio.chirp = 0; still(); factsKey = ''; } },
    get caption() {
      const d = DEFS[st.id]; if (!d) return CAP.cur;
      const b = moment(d, st.t).b, w = say(d, b); return { id: st.id, v: b + w.ar, ar: [d.q[0], plain(w.ar)], en: [d.q[1], plain(w.en)] };
    },
    get skyDim() {
      const d = DEFS[st.id]; if (d) return typeof d.sky === 'function' ? d.sky(X0) : d.sky === undefined ? 0.5 : d.sky;
      const C = st.id === 'odyssey' && OD.sys && OD.plan[OD.ch]; return C ? (C.k === 'world' ? 0.75 : C.k === 'star' ? 0.4 : 0.26) : 1;
    },
    /* brightness of the painted nebulae behind a story */
    get nebGain() { const d = DEFS[st.id]; return d ? (typeof d.neb === 'function' ? d.neb(X0) : d.neb === undefined ? 0.6 : d.neb) : 1; },
    undip() { st.dip = false; OD.endDip = false; },
    regen() { if (st.id === 'odyssey') OD.regenAt = performance.now() + 700; else if (OD.sys) odLeave(); },
    hold(id) { if (DEFS[id]) return total(DEFS[id]); return id === 'odyssey' && OD.sys && OD.short ? OD.plan.length * S.chapterLength : 0; },
    /* what the story player shows: the question, the chapters, the running figure */
    tale(id) { return id === 'odyssey' ? odTale() : DEFS[id] || TALES[id] || null; },
    state(id) {
      if (id === 'odyssey') {
        if (st.id !== id || !OD.sys || OD.ch < 0 || !CAP.cur) return null;
        const LEN = S.chapterLength, T = OD.plan.length * LEN, C = CAP.cur;
        const say1 = (k, j) => `*${C[k][0].replace(' · ', OD.ch ? j : ': ')}*. ${brief(C[k][1], k === 'ar' ? 125 : 150)}`;
        return { id, def: odTale(), b: OD.ch, u: clamp(OD.t / LEN - OD.ch, 0, 1), s: OD.t - OD.ch * LEN, t: OD.t, total: T, done: OD.t >= T - 0.05, count: OD.plan[OD.ch].fig || null, text: { ar: say1('ar', '، '), en: say1('en', ', ') } };
      }
      const d = DEFS[id] || TALES[id]; if (!d || st.id !== id) return null;
      const T = total(d), old = !DEFS[id], t = old ? st.t % T : st.t, x = moment(d, t), w = say(d, x.b);
      return { id, def: d, b: x.b, u: x.u, s: x.s, t, total: T, text: w, done: st.t >= T - 0.02, count: d.count && !X0.cut ? d.count(x) : null };
    },
    startOf(id, b) { if (id === 'odyssey') return b * S.chapterLength + 0.01; const d = DEFS[id] || TALES[id]; let t = 0; for (let i = 0; i < b && i < d.beats.length; i++) t += d.beats[i].s; return t; },
    add(id, def) { DEFS[id] = def; }, addTale(id, def) { TALES[id] = def; },
    total(id) { const d = DEFS[id] || TALES[id]; return d ? total(d) : 0; },
    get facts() { return facts; },
    kit: { st, X: X0, drawPath, circle, sprite, corona, label, tx, setMasses, depth, setWell: (L) => { fabL = L; }, drawFabric, stateBodies, stateGlow, upBasis, smooth, HDR, audio, TAU },
    odyssey: { build: odBuild, get sys() { return OD.sys; }, get chapter() { return OD.ch; }, get plan() { return OD.plan; } },
    hud(id, grid, lang) {
      const html = facts.map((f) => `<div class="tv"><div class="l">${lang === 1 ? f[1] : lang === 2 ? f[0] + ' · ' + f[1] : f[0]}</div><div class="v">${E.reading(String(f[2]))}</div></div>`).join('');
      if (html !== factsKey || grid._by !== id || (html && !grid.firstChild)) { factsKey = html; grid._by = id; grid.innerHTML = html; }
    },
  };
  const plain = (t) => t.replace(/[*]/g, '');     // *…* marks the words the story player brings forward
})();
