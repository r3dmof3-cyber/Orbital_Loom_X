/* Orbital Loom X — four skies: a sunset seen from the Earth, from Mars, from under the clouds of Venus and above those of Neptune
 * © 2026 Yousif Anwar Alkmali (يوسف أنور الكمالي) — MIT License
 *
 * The colours are computed, not painted: sunlight is followed through the air of each world (physics.js, AIR) into a small table
 * once per frame, and the picture reads the table. Venus is the exception: light there bounces between the ground and the clouds
 * so many times that a single pass says nothing, so its dim orange is set by hand.
 */
(() => {
'use strict';
const O = window.OLX_STORIES, E = window.__olx, PH = window.OLX_PHYS;
if (!O || !E || !PH || !O.kit.tools) return;
const { gl, program, use, v3, cam, sim, drawBody, basisMat, mulPoint, mulDir, clamp, lerp } = E;
const { label, tx, stateBodies, stateGlow, corona, smooth, HDR, TAU } = O.kit, { lazy, num, gaze, fit, D, UP } = O.kit.tools;

const TW = 96, TH = 128, target = lazy(() => {
  const tex = gl.createTexture(), fbo = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, TW, TH);
  [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
  return { tex, fbo };
});
/* the same sums as PH.skyLight: across, the angle from the Sun along the horizon; up, the elevation, finest near the horizon */
const pTable = lazy(() => program(window.SH.VS_FULL, HDR + `in vec2 vUv; out vec4 o;
  uniform vec4 uGeo; uniform vec3 uGas, uDust, uKeep, uLobe, uSoak; uniform vec2 uH, uSoakAt; uniform float uShare, uLean, uMs, uSunE; uniform int uN, uM;
  vec3 dens(float h){ return vec3(exp(-h / uH.x), exp(-h / uH.y), uSoakAt.y > 0.0 ? max(0.0, 1.0 - abs(h - uSoakAt.x) / uSoakAt.y) : exp(-h / uSoakAt.x)); }
  float way(float r, float mu){ return -r * mu + sqrt(max(uGeo.y * uGeo.y - r * r * (1.0 - mu * mu), 0.0)); }
  vec3 depth(float r, float mu){ float L = way(r, mu); vec3 t = vec3(0.0); for (int i = 0; i < uM; i++) { float a = float(i) / float(uM), b = float(i + 1) / float(uM), x = L * (a * a + b * b) * 0.5, dx = L * (b * b - a * a);
    vec3 q = dens(max(sqrt(r * r + x * x + 2.0 * r * x * mu) - uGeo.x, 0.0)); t += (uGas * q.x + uDust * q.y + uSoak * q.z) * dx; } return t; }
  void main(){
    float v = vUv.y * 2.0 - 1.0, el = sign(v) * v * v * 1.5708, z = vUv.x * vUv.x * 3.14159, r0 = uGeo.x + uGeo.z;
    vec3 d = vec3(cos(el) * cos(z), sin(el), cos(el) * sin(z)), s = vec3(cos(uSunE), sin(uSunE), 0.0); float ct = clamp(dot(d, s), -1.0, 1.0), th = acos(ct);
    float disc = r0 * r0 * d.y * d.y - (r0 * r0 - uGeo.x * uGeo.x), L = d.y < 0.0 && disc > 0.0 ? -r0 * d.y - sqrt(disc) : way(r0, d.y);
    float pg = 0.0596831 * (1.0 + ct * ct), hg = (1.0 - uLean * uLean) / (12.56637 * pow(1.0 + uLean * uLean - 2.0 * uLean * ct, 1.5));
    vec3 w2 = uLobe * 2.2, pd = uShare * (0.6 * exp(-th * th / (2.0 * uLobe * uLobe)) / (6.28319 * uLobe * uLobe) + 0.4 * exp(-th * th / (2.0 * w2 * w2)) / (6.28319 * w2 * w2)) + (1.0 - uShare) * uKeep * hg, alb = uShare + (1.0 - uShare) * uKeep;
    vec3 c = vec3(0.0), tv = vec3(0.0);
    for (int i = 0; i < uN; i++) {
      float a = float(i) / float(uN), b = float(i + 1) / float(uN), t = L * (a * a + b * b) * 0.5, dt = L * (b * b - a * a); vec3 p = vec3(0.0, r0, 0.0) + d * t;
      float r = length(p), mu = dot(p, s) / r, low = mu < 0.0 ? r * sqrt(max(1.0 - mu * mu, 0.0)) - uGeo.x : 99.0; vec3 q = dens(max(r - uGeo.x, 0.0)), ext = uGas * q.x + uDust * q.y + uSoak * q.z, ts = depth(r, mu);
      c += dt * exp(-tv - ext * dt * 0.5) * ((uGas * q.x * pg + uDust * q.y * pd) * exp(-ts) * smoothstep(-1.0, 3.0, low) + uMs * 0.0795775 * (uGas * q.x + uDust * q.y * alb) * alb * exp(-0.45 * ts) * smoothstep(-25.0, 15.0, low));
      tv += ext * dt;
    }
    o = vec4(c, 1.0);
  }`));
/* the whole view: sky, the disc of the Sun, and what lies below the horizon */
const pView = lazy(() => program(window.SH.VS_FULL, HDR + `in vec2 vUv; out vec4 o;
  uniform vec3 uFwd, uRight, uUp, uSun, uSunC, uAmb; uniform vec2 uTan; uniform sampler2D uSky; uniform float uExp, uSunR, uT, uPix; uniform int uKind, uOct;
  float h2(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < uOct; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; a *= 0.5; } return s; }
  vec3 venus(float y){ return mix(vec3(0.150, 0.066, 0.017), vec3(0.260, 0.135, 0.045), smoothstep(-0.02, 0.75, y)); }
  vec3 sky(vec3 d){
    if (uKind == 2) return venus(d.y);
    float el = asin(clamp(d.y, -1.0, 1.0)), z = acos(clamp(dot(normalize(d.xz + 1e-6), normalize(uSun.xz)), -1.0, 1.0));
    return texture(uSky, vec2(sqrt(z / 3.14159), 0.5 + 0.5 * sign(el) * sqrt(abs(el) / 1.5708))).rgb * uExp; }
  float ridge(float a, float s, float k){ return n2(vec2(a * k + s, s)) * 0.62 + n2(vec2(a * k * 2.7 + s, s + 4.0)) * 0.26 + n2(vec2(a * k * 7.0, s + 9.0)) * 0.12 - 0.5; }
  void main(){
    vec2 n = vUv * 2.0 - 1.0; vec3 d = normalize(uFwd + n.x * uTan.x * uRight + n.y * uTan.y * uUp), sunH = normalize(vec3(uSun.x, 0.0, uSun.z)), side = vec3(-sunH.z, 0.0, sunH.x);
    float az = atan(dot(d, side), dot(d, sunH)), y = d.y, aa = uPix; vec3 col = sky(vec3(d.x, max(y, 0.0004), d.z)), hor = sky(normalize(vec3(d.x, 0.004, d.z)));
    float th = acos(clamp(dot(d, uSun), -1.0, 1.0)), lens = max(uSunR, aa * 1.7);
    if (uKind != 2) col += uSunC * (1.0 - smoothstep(lens - aa, lens + aa, th)) * (0.55 + 0.45 * sqrt(max(1.0 - th * th / (lens * lens), 0.0)));
    if (uKind == 0 && y < 0.0) {                                   // the sea: each wave a small mirror of the sky
      float t = 1.0 / max(-y, 1e-4), foot = t * t * uPix * 2.0; vec2 p = vec2(dot(d, side), dot(d, sunH)) * t * 2.0, s = vec2(0.0); float a = 0.115, f = 0.42, lost = 0.0;
      p += vec2(n2(p * 0.11), n2(p * 0.13 + 5.0)) * 5.0;
      for (int i = 0; i < uOct + 3; i++) { float g = float(i) * 2.399 + 0.6, k = 1.0 / (1.0 + f * f * foot * foot * 0.5); vec2 w = vec2(sin(g), cos(g)); w.y *= 1.5; w = normalize(w); s += w * cos(dot(p, w) * f + uT * sqrt(3.2 * f) + g * 3.0) * a * k; lost += a * a * (1.0 - k * k) * 0.5; f *= 1.62; a *= 0.90; }
      s *= 0.42; lost *= 0.18; vec3 nn = normalize(vec3(0.0, 1.0, 0.0) - side * s.x - sunH * s.y), r = reflect(d, nn); r.y = abs(r.y) + 0.01; r = normalize(r);
      float F = 0.02 + 0.98 * pow(1.0 - max(dot(-d, nn), 0.0), 5.0), rough = 0.0016 + lost, q = 1.0 - max(dot(r, uSun), 0.0);
      vec3 sea = mix(vec3(0.004, 0.013, 0.022) * (0.3 + uAmb * 3.0), sky(r), clamp(F, 0.0, 0.92)) + uSunC * F * exp(-q / rough) * min(0.0011 / rough, 0.55);
      col = mix(sea, col, smoothstep(-aa * 1.5, 0.0, y) * 0.6 + 0.4 * exp(y * 300.0));
    }
    if (uKind == 1) for (int i = 0; i < 4; i++) {                   // dunes in front of a crater rim, each nearer one with less dust between
      float f = float(i), h = (i == 0 ? 0.016 + 0.020 * ridge(az, 3.0, 5.0) : 0.004 - f * f * 0.017 + (0.012 + f * 0.022) * ridge(az, 11.0 * f, 5.5 - f * 1.15)), in_ = smoothstep(-aa, aa, h - y), far = exp(-f * 1.25), crest = exp(-max(h - y, 0.0) * (70.0 - f * 15.0));
      float t = 1.0 / max(0.03 + (h - y), 0.03), rip = n2(vec2(az * (26.0 + f * 9.0) + n2(vec2(az * 9.0, y * 60.0)) * 2.0, t * (3.0 + f))) - 0.5, stone = i == 3 ? smoothstep(0.80, 0.86, n2(vec2(az * 70.0, t * 9.0))) * smoothstep(0.0, 0.05, h - y) : 0.0;
      vec3 sand = vec3(0.46, 0.235, 0.120) * (uAmb * (0.95 + 0.22 * rip * (1.0 - far)) + hor * crest * 0.42 * (1.0 + rip * 0.6)); sand *= 1.0 - 0.45 * stone;
      col = mix(col, mix(sand, hor, far * 0.80), in_);
    }
    if (uKind == 2 && y < 0.012) {                                 // Venus: flat slabs of dark basalt, as in the pictures of the Venera landers
      float t = 1.0 / max(0.012 - y, 1e-3); vec2 p = vec2(dot(d, side), dot(d, sunH)) * t * 0.62; vec2 g = p + (vec2(n2(p * 0.7), n2(p * 0.7 + 9.0)) - 0.5) * 1.6, ip = floor(g), fp = fract(g); float d1 = 9.0, d2 = 9.0, id = 0.0;
      for (int k = 0; k < 9; k++) { vec2 c = vec2(float(k % 3 - 1), float(k / 3 - 1)), q = c + vec2(h2(ip + c), h2(ip + c + 31.7)) * 0.85 - fp; float e = dot(q, q); if (e < d1) { d2 = d1; d1 = e; id = h2(ip + c + 3.3); } else if (e < d2) d2 = e; }
      float gap = smoothstep(0.008, 0.045 + t * t * uPix * 0.4, sqrt(d2) - sqrt(d1)), grit = fbm(p * 5.0) * 0.6 + n2(p * 1.3) * 0.4, fog = 1.0 - exp(-t * 0.016);
      vec3 rock = venus(0.8) * (0.23 + 0.13 * id + 0.24 * (grit - 0.45)) * mix(0.34, 1.0, mix(gap, 0.85, smoothstep(8.0, 60.0, t))); col = mix(mix(rock, venus(0.0), fog), col, smoothstep(0.004, 0.012, y));
    }
    if (uKind == 3) {                                              // Neptune: the tops of methane clouds, drawn out by the wind
      float t = 1.0 / max(0.018 - y, 1e-3), in_ = smoothstep(0.018, -0.030, y); vec2 p = vec2(dot(d, side) * t * 0.42 + uT * 0.10, dot(d, sunH) * t * 1.15); vec2 q = p + (vec2(fbm(p * 0.6), fbm(p * 0.6 + 3.7)) - 0.5) * 2.4;
      float a = fbm(q), b = fbm(q + vec2(0.0, 0.16)), k = exp(-t * 0.028), lit = clamp(0.5 + (a - b) * 3.4, 0.0, 1.0), top = smoothstep(0.30, 0.72, a);
      vec3 cloud = mix(vec3(0.020, 0.055, 0.150), vec3(0.42, 0.62, 0.86), top * (0.30 + 0.70 * lit)) * (uAmb * 1.5 + uSunC * 0.010); col = mix(col, mix(hor, cloud, k), in_);
    }
    o = vec4(col, 1.0);
  }`));

/* ═════════ the story ═════════ */
const CUT = 4.2, BEAT = 13, SCENE = [
  { air: PH.AIR.earth, type: 2, kind: 0, sun: [5.4, -0.35], ar: 'الأرض', en: 'Earth', sAr: 'الشمس من الأرض', sEn: 'the Sun from the Earth', f: [['الضغط', 'Pressure', '1 bar'], ['لون الغروب', 'Sunset', ['أحمر برتقالي', 'red-orange']], ['السبب', 'Why', ['الهواء يبعثر الأزرق', 'air scatters blue']]] },
  { air: PH.AIR.mars, type: 3, kind: 1, sun: [6.6, 0.9], ar: 'المريخ', en: 'Mars', sAr: 'الشمس من المريخ: أصغر بالثلث', sEn: 'the Sun from Mars: a third smaller', f: [['الضغط', 'Pressure', '0.006 bar'], ['لون الغروب', 'Sunset', ['أزرق حول الشمس', 'blue around the Sun']], ['السبب', 'Why', ['غبار دقيق معلّق', 'fine dust']]] },
  { air: null, type: 1, kind: 2, sun: [30, 30], ar: 'الزهرة', en: 'Venus', f: [['الضغط', 'Pressure', '92 bar'], ['الحرارة', 'Surface', '465 °C'], ['الشمس', 'The Sun', ['لا تُرى من السطح', 'never seen from the ground']]] },
  { air: PH.AIR.neptune, type: 7, kind: 3, sun: [15, 11], ar: 'نبتون', en: 'Neptune', sAr: 'الشمس من نبتون', sEn: 'the Sun from Neptune', f: [['الرياح', 'Winds', '2,100 km/h'], ['حجم الشمس في سمائه', 'Sun in its sky', '1/30'], ['السبب', 'Why blue', ['الميثان يمتص الأحمر', 'methane absorbs red']]] },
];
const down = (x) => x.s >= CUT, sunEl = (w, x) => lerp(w.sun[0], w.sun[1], clamp((x.s - CUT) / (BEAT - CUT), 0, 1));
let dipAt = -1;
const cutAt = (x, t) => { if (x.s > t - 0.5 && x.s < t && dipAt !== x.b * 2 + (t === CUT ? 0 : 1)) { dipAt = x.b * 2 + (t === CUT ? 0 : 1); E.dip(() => {}); } };
O.add('skies', {
  q: ['ما لون الغروب على المريخ؟', 'What colour is a sunset on Mars?'], kind: 'film', sky: (x) => (down(x) ? 0 : 0.6), neb: (x) => (down(x) ? 0 : 0.6),
  beats: [
    { s: BEAT, ar: 'هواء الأرض يبعثر الضوء الأزرق في كل اتجاه، فتبدو سماؤنا زرقاء و*غروبنا أحمر*.', en: 'The Earth’s air scatters blue light every way, so our sky is blue and *our sunsets are red*.' },
    { s: BEAT, ar: 'وعلى المريخ يحدث العكس: غبار دقيق يصفّر السماء، ويترك حول الشمس *هالة زرقاء*.', en: 'On Mars it is the other way round: fine dust yellows the sky and leaves *a blue glow* around the Sun.' },
    { s: BEAT, ar: 'وعلى الزهرة لا غروب يُرى. غيوم لا تنقطع، وهواء يضغط *92 ضعف* هوائنا، وحرارة تذيب الرصاص.', en: 'On Venus there is no sunset to see: unbroken cloud, air pressing *92 times* harder than ours, and heat that melts lead.' },
    { s: BEAT, ar: 'أما نبتون فلا أرض فيه تقف عليها. ومن فوق غيومه تبدو الشمس *نقطة ساطعة* لا أكثر.', en: 'Neptune has no ground to stand on. From above its clouds the Sun is *a bright point*, nothing more.' },
  ],
  seek() { dipAt = -1; }, enter() { dipAt = -1; },
  cam(x) {
    const w = SCENE[x.b], tall = E.isPortrait();
    if (down(x)) { const e = sunEl(w, x), pan = (x.s - CUT) * 0.004; return gaze(x, [0, 0, 0], [Math.cos(pan), Math.tan((w.kind === 2 ? 1.5 : tall ? 5.5 : 5.0) * D), Math.sin(pan)], UP, tall ? 46 : w.kind === 2 ? 42 : 30, { near: 0.1, far: 4000 }); }
    const k = Math.pow(clamp(x.s / CUT, 0, 1), 3), d = fit(11.5, 11.5, 40) * lerp(1, 0.62, k), a = 0.5 + cam.uy, p = 0.10 + cam.up;
    return { eye: [Math.cos(p) * Math.cos(a) * d, Math.sin(p) * d, Math.cos(p) * Math.sin(a) * d], target: [0, 0, 0], up: UP, fov: 40 * D, dist: d, near: 0.1, far: 9000 };
  },
  draw(c, x) {
    O.audio.planet = [2, 3, 1, 7][x.b];
    const w = SCENE[x.b], tall = E.isPortrait(); cutAt(x, CUT); if (x.b < 3) cutAt(x, BEAT);
    if (!down(x)) {
      const to = v3.norm(cam.eye), right = v3.norm(v3.cross(UP, to)), a = 0.95 + 0.10 * x.s, L = v3.norm(v3.add(v3.add(v3.mul(to, Math.cos(a)), v3.mul(right, Math.sin(a))), v3.mul(UP, 0.15))), t = (E.PLANETS[w.type].obl || 0) * D, axis = v3.norm([Math.sin(t), Math.cos(t), 0]), a1 = v3.norm(v3.cross(axis, [0, 0, 1])), a2 = v3.cross(axis, a1);
      stateBodies(); drawBody([0, 0, 0], 10, w.type, { uBasis: basisMat({ a1, a2, axis }), uSpin: x.t * 0.03 + x.b * 1.7, uEmis: 1, uColor: E.PLANETS[w.type].col, uSunV: mulPoint(cam.view, v3.mul(L, 4000)), uRingN: mulDir(cam.view, axis) });
      stateGlow(); label([0, 11.8, 0], tx(w.ar, w.en), '', '#ffd9a0', true); return;
    }
    const e = sunEl(w, x), sun = [Math.cos(e * D), Math.sin(e * D), 0], q = w.air; let amb = [0.24, 0.13, 0.05], exp = 1, sc = [0, 0, 0];
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND); gl.bindVertexArray(E.emptyVAO);
    if (q) {
      const T = target(), back = gl.getParameter(gl.FRAMEBUFFER_BINDING), lum = (v) => v[0] * 0.3 + v[1] * 0.55 + v[2] * 0.15, tier = E.tier();
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.tex, 0); gl.viewport(0, 0, TW, TH);
      use(pTable(), { uGeo: [q.R, q.R + q.top, q.eye, 0], uGas: q.gas, uDust: q.dust, uKeep: q.keep, uLobe: q.lobe, uSoak: q.soak, uH: [q.gasH, q.dustH], uSoakAt: q.soakAt, uShare: q.share, uLean: q.lean, uMs: q.ms, uSunE: e * D, uN: tier === 0 ? 18 : 32, uM: tier === 0 ? 6 : 10 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, back); gl.viewport(0, 0, c.W, c.Hh); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.tex);
      // the eye adapts: exposure from the light 14 degrees beside the Sun, and never quite enough to undo the dusk
      const ref = PH.skyLight(q, e, 6, 14, 14, 7), near = lum(PH.skyLight(q, e, Math.max(e, 0) + 2, 1, 14, 7)), key = Math.max(lum(ref), near * [0.55, 0.62, 0, 0.6][w.kind], 1e-5); exp = [0.23, 0.30, 0, 0.17][w.kind] * Math.pow(key / 0.05, 0.10) / key; const s = PH.sunLight(q, e), m = Math.max(...s, 1e-6); amb = PH.skyLight(q, e, 45, 90, 14, 7).map((v) => v * exp * 1.6);
      sc = s.map((v) => v / m * (w.kind === 3 ? 16 : 2.6) * smooth((e + 1.4) / 1.2)); if (w.kind === 1) sc = [1.5, 1.85, 2.3];
    }
    use(pView(), { uFwd: c.fwd, uRight: c.right, uUp: c.up, uTan: [cam.tanX, cam.tanY], uSun: sun, uSunC: sc, uAmb: amb, uSky: 0, uExp: exp, uSunR: (q ? q.sun : 0) * D, uT: sim.realTime, uPix: 2 * cam.tanY / c.Hh, uKind: w.kind, uOct: E.tier() === 0 ? 3 : 5 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    stateGlow(); if (q) label(v3.mul(v3.add(sun, [0, tall ? 0.058 : 0.026, 0]), 50), tx(w.sAr, w.sEn), '', '#ffe2b8', true, 0.85 * smooth((x.s - CUT - 1) / 1) * smooth((e + 0.6) / 0.8));
  },
  count(x) { const w = SCENE[x.b], q = down(x) && x.b < 2 && sunEl(w, x); return x.b === 3 ? { k: ['سرعة الرياح', 'Wind speed'], v: '2,100', u: ['كم/س', 'km/h'] } : q !== false && q > 0 ? { k: ['ارتفاع الشمس عن الأفق', 'Sun above the horizon'], v: num(q, 1) + '°', u: ['', ''] } : q !== false ? { k: ['الشمس', 'The Sun'], v: num(-q, 1) + '°', u: ['تحت الأفق', 'below the horizon'] } : { k: ['ضغط الهواء', 'Air pressure'], v: ['1', '0.006', '92'][x.b], u: ['ضغط أرضي', '× the Earth’s'] }; },
  facts: (x) => { const w = SCENE[x.b]; return [['العالم', 'World', tx(w.ar, w.en)]].concat(w.f.map((r) => [r[0], r[1], Array.isArray(r[2]) ? tx(r[2][0], r[2][1]) : r[2]])); },
});
})();
