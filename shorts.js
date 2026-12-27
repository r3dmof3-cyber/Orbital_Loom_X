/* Orbital Loom X — short stories: one question each, answered in five chapters
 * © 2026 Yousif Anwar Alkmali (يوسف أنور الكمالي) — MIT License
 *
 * The pole star · the vortex myth · if the Sun vanished · why the stars stay put · the planets tonight.
 * Every position, date and distance comes from physics.js; what is exaggerated for the eye says so on screen.
 * The first part of the file is a small toolbox (lines, stars, cameras, ground) that films.js uses as well.
 */
(() => {
'use strict';
const O = window.OLX_STORIES, E = window.__olx, PH = window.OLX_PHYS;
if (!O || !E || !PH) return;
const K = O.kit, { gl, program, use, v3, cam, sim, S, drawBody, basisMat, mulPoint, mulDir, clamp, lerp } = E;
const { label, tx, stateBodies, stateGlow, corona, sprite, upBasis, smooth, HDR, TAU } = K;
const D = Math.PI / 180, W = PH.eclToWorld, UP = [0, 1, 0];
/* shaders are finished when a story first needs them; plain ones are started in the background before that */
const lazy = (make) => { let p = null; if (/^\(\) => program\(/.test(make.toString())) E.prebuild(() => p || make()); return () => p || (p = make()); };
const win = (x, a, b, soft) => smooth((x - a) / (soft || 0.12)) * (1 - smooth((x - b) / (soft || 0.12)));   // 0 → 1 → 0
const num = (x, d) => x.toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
const px = () => E.size()[1] / (E.isPortrait() ? 1500 : 1080) * (E.isPortrait() ? 1.15 : 1);              // line and star widths follow the picture

/* ───────── lines: every line of a frame goes into one buffer and one draw call ───────── */
const pLine = lazy(() => program(HDR + `layout(location=0) in vec4 aP; layout(location=1) in vec3 aC; out vec3 vC; out float vE;
  void main(){ vC = aC; vE = aP.w; gl_Position = vec4(aP.xyz, 1.0); }`,
HDR + `in vec3 vC; in float vE; out vec4 o; void main(){ float e = 1.0 - vE * vE; o = vec4(vC * e * e, 0.0); }`));
const lineVAO = gl.createVertexArray(), lineBuf = gl.createBuffer();
gl.bindVertexArray(lineVAO); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0);
gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
gl.bindVertexArray(null);
let LA = new Float32Array(7 * 16384), LN = 0;
const rx = [], ry = [], rz = [], ra = [];
function putRun(w, r, g, b) {
  const n = rx.length; if (n < 2) { rx.length = ry.length = rz.length = ra.length = 0; return; }
  const [sw, sh] = E.size();
  if (LN + (n * 2 + 4) * 7 > LA.length) { const q = new Float32Array(Math.max(LA.length * 2, LN + (n * 2 + 4) * 7)); q.set(LA); LA = q; }
  const vtx = (x, y, z, e, a) => { LA[LN++] = x; LA[LN++] = y; LA[LN++] = z; LA[LN++] = e; LA[LN++] = r * a; LA[LN++] = g * a; LA[LN++] = b * a; };
  for (let i = 0; i < n; i++) {
    const a = i ? i - 1 : 0, c = i < n - 1 ? i + 1 : i;
    let dx = (rx[c] - rx[a]) * sw, dy = (ry[c] - ry[a]) * sh; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const nx = -dy * w / sw, ny = dx * w / sh;
    if (!i && LN) vtx(rx[0] + nx, ry[0] + ny, rz[0], 1, ra[0]);                  // two repeated corners lift the pen between lines
    vtx(rx[i] + nx, ry[i] + ny, rz[i], 1, ra[i]); vtx(rx[i] - nx, ry[i] - ny, rz[i], -1, ra[i]);
    if (i === n - 1) vtx(rx[i] - nx, ry[i] - ny, rz[i], -1, ra[i]);
  }
  rx.length = ry.length = rz.length = ra.length = 0;
}
/* o: fade (power; faint at the start, full at the end) · dash [on, off] in points · alpha (share along the line) => 0…1 */
function line(pts, col, width, gain, o) {
  const m = cam.vp, n = pts.length, w = width * px() * 1.6, NW = 0.01; let prev = null;
  o = o || {};
  for (let i = 0; i < n; i++) {
    const p = pts[i], f = n > 1 ? i / (n - 1) : 1;
    let a = gain; if (o.fade) a *= Math.pow(f, o.fade); if (o.alpha) a *= o.alpha(f, i);
    const off = o.dash && i % (o.dash[0] + o.dash[1]) >= o.dash[0];
    const c = [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
      m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14], m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15], a];
    const cross = prev && (prev[3] > NW) !== (c[3] > NW);
    const put = (q) => { rx.push(q[0] / q[3]); ry.push(q[1] / q[3]); rz.push(q[2] / q[3]); ra.push(q[4]); };
    if (cross) { const k = (NW - prev[3]) / (c[3] - prev[3]); put(prev.map((v, j) => v + (c[j] - v) * k)); if (c[3] <= NW) putRun(w, col[0], col[1], col[2]); }
    if (c[3] > NW) put(c);
    if (off || a <= 0.0005) putRun(w, col[0], col[1], col[2]);
    prev = c;
  }
  putRun(w, col[0], col[1], col[2]);
}
/* a filled band between two curves; ca, cb: colour at point j */
function strip(A, B, ca, cb) {
  const m = cam.vp, n = Math.min(A.length, B.length); if (LN + (n * 2 + 4) * 7 > LA.length) { const q = new Float32Array(Math.max(LA.length * 2, LN + (n * 2 + 4) * 7)); q.set(LA); LA = q; }
  let first = true;
  const put = (p, c) => { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; if (w < 0.0005) return false;
    const v = [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w, 0, c[0], c[1], c[2]];
    for (let r = first && LN ? 2 : 1; r > 0; r--) for (let i = 0; i < 7; i++) LA[LN++] = v[i]; first = false; return v; };
  let last = null; for (let j = 0; j < n; j++) { put(A[j], ca(j)); last = put(B[j], cb(j)) || last; }
  if (last) for (let i = 0; i < 7; i++) LA[LN++] = last[i];
}
const seg = (a, b, n) => Array.from({ length: (n || 1) + 1 }, (_, i) => v3.lerp(a, b, i / (n || 1)));
const ring = (c, a1, a2, r, n) => K.circle(c, a1, a2, r, n || 128);
function drawLines() {
  if (!LN) return;
  gl.bindVertexArray(lineVAO); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); gl.bufferData(gl.ARRAY_BUFFER, LA.subarray(0, LN), gl.STREAM_DRAW);
  use(pLine(), {}); gl.drawArrays(gl.TRIANGLE_STRIP, 0, LN / 7); LN = 0; gl.bindVertexArray(E.emptyVAO);
}

/* ───────── stars and specks: position, colour, size on screen ───────── */
const pDot = lazy(() => program(HDR + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; uniform mat4 uVP; uniform float uPx; out vec3 vC; out float vS;
  void main(){ gl_Position = uVP * vec4(aP, 1.0); vS = aC.w * uPx; gl_PointSize = clamp(vS, 1.5, 180.0); vC = aC.rgb * min(vS / 1.5, 1.0); }`,
HDR + `in vec3 vC; in float vS; out vec4 o; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0) discard;
  float w = (1.0 - r) * (1.0 - r); o = vec4(vC * (exp(-r * 22.0) * 1.5 + w * exp(-r * 4.0) * 0.30 + w * 0.03), 0.0); }`));
const dotVAO = gl.createVertexArray(), dotBuf = gl.createBuffer();
gl.bindVertexArray(dotVAO); gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
gl.bindVertexArray(null);
let DA = new Float32Array(7 * 4096), DN = 0;
function dot(p, col, size, gain) {
  if (DN + 7 > DA.length) { const q = new Float32Array(DA.length * 2); q.set(DA); DA = q; }
  DA[DN++] = p[0]; DA[DN++] = p[1]; DA[DN++] = p[2]; DA[DN++] = col[0] * gain; DA[DN++] = col[1] * gain; DA[DN++] = col[2] * gain; DA[DN++] = size;
}
function drawDots() {
  if (!DN) return;
  gl.bindVertexArray(dotVAO); gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf); gl.bufferData(gl.ARRAY_BUFFER, DA.subarray(0, DN), gl.STREAM_DRAW);
  use(pDot(), { uVP: cam.vp, uPx: px() }); gl.drawArrays(gl.POINTS, 0, DN / 7); DN = 0; gl.bindVertexArray(E.emptyVAO);
}
const magSize = (m) => clamp(24 - m * 3.6, 5, 30), magGain = (m) => clamp(1.9 - m * 0.30, 0.28, 2.0);

/* ───────── the ground under a night sky: dunes, or the pyramids of Giza ───────── */
const pGround = lazy(() => program(window.SH.VS_FULL, HDR + `in vec2 vUv; out vec4 o;
  uniform vec3 uFwd, uRight, uUp, uZen, uNorth; uniform vec2 uTan; uniform float uAmt, uPyr, uGlowSide, uGlowAmt;
  float h1(float x){ return fract(sin(x * 127.1) * 43758.5453); }
  float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
  float dune(float a, float s, float k){ return n1(a * k + s) * 0.7 + n1(a * k * 2.3 + s * 1.7) * 0.3; }
  void main(){
    vec2 n = vUv * 2.0 - 1.0; vec3 d = normalize(uFwd + n.x * uTan.x * uRight + n.y * uTan.y * uUp), east = cross(uNorth, uZen);
    float y = dot(d, uZen), hx = dot(d, east), hz = dot(d, uNorth), az = atan(hx, hz), t = y / max(length(vec2(hx, hz)), 1e-4), aa = max(fwidth(t), 1e-5) * 1.2;
    // light that lingers over the horizon: faint airglow, and the colours of dusk or dawn on one side
    float low = exp(-max(t, 0.0) * 5.0), side = smoothstep(-1.1, 1.1, uGlowSide * az);
    vec3 col = vec3(0.010, 0.013, 0.020) * low;
    col += uGlowAmt * (side * side * vec3(0.46, 0.150, 0.036) * exp(-max(t, 0.0) * 10.0) + side * vec3(0.085, 0.030, 0.040) * exp(-max(t, 0.0) * 4.2) + vec3(0.010, 0.017, 0.040) * exp(-max(t, 0.0) * 1.3));
    float a = 0.0;
    if (uPyr > 0.0) for (int i = 0; i < 3; i++) {
      float c = i == 0 ? 0.30 : i == 1 ? -0.02 : -0.27, h = i == 0 ? 0.150 : i == 1 ? 0.158 : 0.078, x = (az - c) / (h * 1.27), e = h * (1.0 - abs(x));
      float in_ = smoothstep(-aa, aa, e - t) * step(abs(x), 1.0) * uPyr;
      float course = 0.88 + 0.12 * smoothstep(0.2, 0.8, fract(t * 260.0));
      vec3 face = (x < 0.10 ? vec3(0.052, 0.043, 0.036) : vec3(0.017, 0.015, 0.016)) * course;
      col = mix(col, face, in_); a = max(a, in_);
    }
    for (int i = 0; i < 3; i++) {
      float f = float(i), h = 0.030 - f * 0.070 + (0.060 + f * 0.050) * (dune(az, 3.0 + f * 7.3, 5.2 - f * 1.1) - 0.5);
      float in_ = smoothstep(-aa, aa, h - t), crest = exp(-max(h - t, 0.0) * (34.0 - f * 7.0));
      float grain = 0.92 + 0.16 * n1((t * 90.0 + dune(az, f, 9.0) * 5.0) * (1.0 + f));
      vec3 sand = mix(vec3(0.0052, 0.0047, 0.0056), vec3(0.030, 0.025, 0.023), crest * 0.75) * (1.05 - f * 0.22) * grain;
      sand += uGlowAmt * side * vec3(0.060, 0.022, 0.010) * crest * (1.0 - f * 0.3);
      col = mix(col, sand, in_); a = max(a, in_);
    }
    o = vec4(col * uAmt, a * uAmt);
  }`));
function ground(c, zen, north, amt, o) {
  if (amt < 0.004) return;
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(E.emptyVAO);
  use(pGround(), Object.assign({ uFwd: c.fwd, uRight: c.right, uUp: c.up, uTan: [cam.tanX, cam.tanY], uZen: zen, uNorth: north, uAmt: amt, uPyr: 0, uGlowSide: 1, uGlowAmt: 0 }, o));
  gl.drawArrays(gl.TRIANGLES, 0, 3); gl.blendFunc(gl.ONE, gl.ONE);
}

/* ───────── cameras: placed by the story, still turned and zoomed by the viewer's hand ───────── */
/* the distance at which half-widths hw × hh fill the part of the screen left free by the text */
function fit(hw, hh, fovDeg) {
  const f = E.frame(), [w, h] = E.size(), tY = Math.tan(fovDeg * D / 2), tX = tY * w / h;
  return Math.max(hw / (tX * f.fw), hh / (tY * f.fh));
}
function orbit(x, at, yaw, pitch, dist, fovDeg, o) {
  o = o || {};
  const y = yaw + cam.uy + cam.pX * 0.05, p = clamp(pitch + cam.up - cam.pY * 0.03, -1.5, 1.5), d = dist * Math.exp(x.ease('_zoom', cam.zoom, 7));
  const dir = [Math.cos(p) * Math.cos(y), Math.sin(p), Math.cos(p) * Math.sin(y)];
  return { eye: v3.add(at, v3.mul(dir, d)), target: at, up: o.up || UP, fov: fovDeg * D, dist: d, near: o.near || d * 0.006, far: o.far || d * 40 };
}
/* standing at a point and looking along a direction */
function gaze(x, eye, dir, up, fovDeg, o) {
  o = o || {};
  const z = x.ease('_zoom', cam.zoom, 7), f = v3.norm(dir), r = v3.norm(v3.cross(f, up)), u = v3.cross(r, f), a = -(cam.uy + cam.pX * 0.04) * 0.6, b = (cam.up - cam.pY * 0.03) * 0.6;
  const t = v3.norm(v3.add(v3.add(v3.mul(f, Math.cos(a) * Math.cos(b)), v3.mul(r, Math.sin(a) * Math.cos(b))), v3.mul(u, Math.sin(b))));
  return { eye, target: v3.add(eye, t), up, fov: clamp(fovDeg * Math.exp(z * 0.6), 8, 110) * D, dist: 1, near: o.near || 0.02, far: o.far || 4000 };
}
const mixCam = (x, key, c, rate) => {                                        // glides from one view to the next, turning the line of sight itself
  const g = (k, v) => x.ease(key + k, v, rate), dir = v3.norm(v3.sub(c.target, c.eye)), eye = g('eye', c.eye), look = v3.norm(g('dir', dir)), up = v3.norm(g('up', c.up)), dist = g('dist', c.dist);
  return { eye, target: v3.add(eye, v3.mul(look, Math.max(dist, 1))), up, fov: g('fov', c.fov), dist, near: g('near', c.near), far: c.far };
};
const starCol = (T) => { const b = E.blackbody(T); return v3.lerp(b, [1, 1, 1], 0.25); };
const body = (pos, R, type, sunPos, o) => drawBody(pos, R, type, Object.assign({ uBasis: upBasis(), uSpin: sim.realTime * 0.12, uEmis: 1, uColor: E.PLANETS[type] ? E.PLANETS[type].col : [1, 0.8, 0.4], uSunV: mulPoint(cam.view, sunPos), uRingN: mulDir(cam.view, UP) }, o));
const sunBall = (pos, R, emis, o) => drawBody(pos, R, 8, Object.assign({ uBasis: upBasis(), uSpin: sim.realTime * 0.03, uEmis: emis === undefined ? 1.05 : emis, uColor: [1, 0.8, 0.4], uSunV: [0, 0, 0], uRingN: UP }, o));
const css = (c) => `rgb(${c.map((v) => Math.round(clamp(v, 0, 1) * 255)).join(',')})`;
const GOLD = '#ffd9a0', SKY = '#bfe3ff';
/* a year as people write it */
const yearText = (y) => { const r = Math.round(y); return r > 0 ? { v: r >= 10000 ? num(r) : String(r), u: ['ميلادية', 'CE'] } : { v: 1 - r >= 10000 ? num(1 - r) : String(1 - r), u: ['قبل الميلاد', 'BCE'] }; };
K.tools = { lazy, win, num, px, line, strip, seg, ring, drawLines, dot, drawDots, magSize, magGain, ground, fit, orbit, gaze, mixCam, starCol, body, sunBall, css, yearText, GOLD, SKY, D, UP, W };

/* ═════════ 1 · the pole star: the Earth's axis among real stars, 13,000 years either way ═════════ */
{
  const R = 40, RE = 4.4, NOW = 2000 + (PH.jdOf(Date.now()) - PH.J2000) / PH.YEAR_D, LAT = 25 * D;
  const rnd = E.mulberry32(77), faint = [];
  while (faint.length < 520) { const z = rnd() * 2 - 1, a = rnd() * TAU, s = Math.sqrt(1 - z * z); faint.push({ d: [Math.cos(a) * s, z, Math.sin(a) * s], mag: 3.9 + 2.3 * Math.sqrt(rnd()), T: 3600 + rnd() * rnd() * 14000 }); }
  const cols = {}; PH.STARS.forEach((s) => { cols[s.id] = starCol(s.T); }); faint.forEach((s) => { s.c = starCol(s.T); });
  const GROUND = [1, 0, 1, 0, 1];
  const year = (x) => [NOW, NOW + PH.PRECESSION_YR * smooth((x.u - 0.1) / 0.82), -2800, NOW + (13679 - NOW) * smooth((x.u - 0.08) / 0.74), NOW + (2102 - NOW) * smooth((x.u - 0.2) / 0.5)][x.b];
  const pole = (y) => W(PH.poleDir(y));
  /* the ground frame of an observer who sees the pole at height LAT, with the ecliptic pole straight above it */
  function horizon(p) { const u = v3.norm(v3.sub(UP, v3.mul(p, p[1]))); return { zen: v3.add(v3.mul(p, Math.sin(LAT)), v3.mul(u, Math.cos(LAT))), north: v3.sub(v3.mul(p, Math.cos(LAT)), v3.mul(u, Math.sin(LAT))) }; }
  const spin = (d, k, a) => { const c = Math.cos(a), s = Math.sin(a), q = v3.dot(k, d) * (1 - c), e = v3.cross(k, d); return [d[0] * c + e[0] * s + k[0] * q, d[1] * c + e[1] * s + k[1] * q, d[2] * c + e[2] * s + k[2] * q]; };
  const NAMED = [['polaris', 2102], ['errai', 4150], ['alderamin', 7530], ['deneb', 9800], ['fawaris', 11300], ['vega', 13679], ['thuban', -2840], ['kochab', -1080]];
  O.add('polestar', {
    q: ['هل يبقى نجم الشمال شمالًا؟', 'Will the North Star stay north?'], kind: 'reel',
    beats: [
      { s: 9, ar: 'طوال الليل تدور النجوم كلها فوقنا، إلا نجمًا واحدًا *يكاد لا يتحرك*: نجم الشمال.', en: 'All night long the stars wheel above us. One of them *barely moves*: the North Star.' },
      { s: 11, ar: 'السر أن محور الأرض يشير إليه. لكن المحور نفسه *يترنّح ببطء* كالبلبل، ويرسم دائرة بين النجوم كل 26 ألف سنة.', en: 'The Earth’s axis points at it. But the axis itself *wobbles slowly*, like a spinning top, and draws a circle among the stars every 26,000 years.' },
      { s: 9, ar: 'أيام بناء الأهرامات لم يكن نجم الشمال نجمَنا. كانت السماء تدور حول نجم *الثعبان*.', en: 'When the pyramids rose, the North Star was not ours. The sky turned around *Thuban*.' },
      { s: 12, ar: 'وبعد نحو 12 ألف سنة يأتي دور *النسر الواقع*، أحد ألمع نجوم السماء.', en: 'In about 12,000 years the turn comes to *Vega*, one of the brightest stars in the sky.' },
      { s: 9, ar: 'أما نحن فمحظوظون: نجمنا ما زال يقترب من الشمال، وأقرب موعد له *عام 2102*.', en: 'We are lucky: our star is still closing in on true north, and comes closest *in 2102*.' },
    ],
    sky: (x) => (GROUND[x.b] ? 0 : 0.22), neb: (x) => (GROUND[x.b] ? 0.16 : 0.4),
    cam(x) {
      const p = pole(year(x)), g = horizon(p);
      if (GROUND[x.b]) return mixCam(x, 'c', gaze(x, [0, 0, 0], p, g.zen, E.isPortrait() ? 82 : 62), 2.6);
      const d = fit(E.isPortrait() ? 18.5 : 17.5, E.isPortrait() ? 24 : 24.5, 40);
      return mixCam(x, 'c', orbit(x, [0, E.isPortrait() ? 17.5 : 19, 0], 0.5 + x.t * 0.018, -0.62, d, 40, { near: 0.5, far: 4000 }), 2.0);
    },
    draw(c, x) {
      const y = year(x), p = pole(y), onGround = GROUND[x.b], g = horizon(p), gA = x.ease('ground', onGround ? 1 : 0, onGround ? 3 : 5), out = 1 - gA;
      const turn = onGround ? -(x.t * 0.075) : 0, L = onGround ? 0.06 + 1.15 * smooth(x.s / 7) : 0;
      const dirs = {}; PH.STARS.forEach((s) => { const d = W(PH.starDir(s, y)); dirs[s.id] = onGround ? spin(d, p, turn) : d; });
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      const above = (d) => v3.dot(d, g.zen) > -0.06;
      const star = (d, col, mag) => {
        const q = onGround ? above(d) : v3.dot(d, UP) > 0.05 && mag < 5.2; if (!q) return;
        dot(v3.mul(d, R), col, magSize(mag), magGain(mag) * (onGround ? 1 : 0.95));
        if (gA > 0.02 && L > 0.05) {                                              // the trail a camera with an open shutter would record
          const n = Math.max(6, Math.round(L * 26)), pts = []; for (let i = 0; i <= n; i++) pts.push(v3.mul(spin(d, p, L * (1 - i / n)), R));
          line(pts, col, mag < 2.6 ? 1.25 : 0.85, magGain(mag) * 0.68 * gA, { fade: 1.0 });
        }
      };
      PH.STARS.forEach((s) => star(dirs[s.id], cols[s.id], s.mag));
      faint.forEach((s) => star(onGround ? spin(s.d, p, turn) : s.d, s.c, s.mag));
      // the figures people drew between them
      PH.FIGURES.forEach((f, k) => { for (let i = 1; i < f.length; i++) { const a = dirs[f[i - 1]], b = dirs[f[i]]; if (onGround && (!above(a) || !above(b))) continue;
        line(seg(v3.mul(a, R), v3.mul(b, R)), [0.45, 0.68, 1.0], 0.8, (onGround ? (k === 0 || k > 6 ? 0.20 : 0.07) : 0.17)); } });
      if (out > 0.02) {
        // the circle of the axis among the stars, with a mark every thousand years
        const circ = []; for (let i = 0; i <= 200; i++) circ.push(v3.mul(pole(2000 + i / 200 * PH.PRECESSION_YR), R)); line(circ, [1.0, 0.78, 0.42], 1.1, 0.34 * out);
        const y0 = NOW, n = Math.max(2, Math.ceil(Math.abs(y - y0) / 130)), past = []; for (let i = 0; i <= n; i++) past.push(v3.mul(pole(y0 + (y - y0) * i / n), R)); line(past, [1.0, 0.72, 0.32], 2.6, 1.0 * out);
        for (let k = 0; k < 26; k++) { const q = pole(2000 + k * 1000), up = v3.norm(v3.cross(q, v3.cross(UP, q))); line(seg(v3.mul(v3.add(q, v3.mul(up, -0.011)), R), v3.mul(v3.add(q, v3.mul(up, 0.011)), R)), [1, 0.8, 0.5], 0.9, 0.45 * out); }
        line(seg(v3.mul(p, -RE * 1.7), v3.mul(p, R), 60), [1.0, 0.86, 0.6], 1.6, 0.85 * out, { alpha: (f) => 0.35 + 0.65 * f });
      }
      stateGlow(); drawLines(); drawDots();
      if (out > 0.02) {
        sprite(v3.mul(p, R), 1.5, 0, [1.0, 0.8, 0.45], 0.8 * out);
        const a1 = v3.norm(v3.cross(p, [0, 0, 1])), a2 = v3.cross(p, a1);
        stateBodies(); drawBody([0, 0, 0], RE, 2, { uBasis: basisMat({ a1, a2, axis: p }), uSpin: x.t * 0.5, uEmis: 1, uColor: [0.3, 0.62, 1], uSunV: mulPoint(cam.view, [130, 60, 40]), uRingN: UP });
        stateGlow();
      }
      ground(c, g.zen, g.north, gA, { uPyr: x.b === 2 ? 1 : 0 });
      // names: on the ground only the star of the moment, in space the whole line of future pole stars
      if (onGround) { const id = x.b === 2 ? 'thuban' : 'polaris', s = PH.starById[id]; label(v3.mul(dirs[id], R), tx(s.ar, s.en), x.b === 2 ? tx('نجم الشمال قبل 4,800 سنة', 'the pole star 4,800 years ago') : tx('نجم الشمال', 'the North Star'), GOLD, false, gA); }
      else NAMED.forEach(([id, yr]) => { const s = PH.starById[id], t = yearText(yr), near = PH.angle(PH.poleDir(y), PH.starDir(s, y)) < 6; label(v3.mul(dirs[id], R), tx(s.ar, s.en), t.v + ' ' + tx(t.u[0], t.u[1]), near ? GOLD : SKY, false, out * (near ? 1 : 0.72)); });
    },
    count(x) { const t = yearText(year(x)); return { k: ['السنة', 'Year'], v: t.v, u: t.u }; },
    facts(x) {
      const y = year(x), s = PH.poleStar(y), t = yearText(y), n = PH.starById[s.id];
      return [['السنة', 'Year', t.v + ' ' + tx(t.u[0], t.u[1])], ['أقرب نجم لامع إلى القطب', 'Bright star nearest the pole', tx(n.ar, n.en)], ['بُعده عن القطب', 'Its distance from the pole', s.dist.toFixed(1) + '°'],
        ['ميل محور الأرض', 'Tilt of the axis', '23.4°'], ['دورة كاملة للمحور', 'One turn of the axis', num(PH.PRECESSION_YR) + ' ' + tx('سنة', 'years')], ['سرعة الترنّح', 'Speed of the wobble', '50.3″/' + tx('سنة', 'yr')]];
    },
  });
}

/* ═════════ 2 · the vortex myth: where the planets really are as the Sun travels ═════════ */
{
  const M = W(PH.sunCourse), PL = E.PLANETS, lon0 = PL.map((_, i) => PH.eclLonLat(PH.planetPos(i, PH.jdOf(Date.now())))[0] * D);
  const inDisc = v3.norm(v3.sub(M, v3.mul(UP, v3.dot(M, UP)))), side = v3.norm(v3.cross(M, UP)), TRUE_V = 52.3 * PL[2].R;   // 248 km/s is 52 AU a year
  const YEAR = new Date().getFullYear() + 1, peak = PH.jdOf(Date.UTC(YEAR, 8, 3)), spring = PH.jdOf(Date.UTC(YEAR, 2, 4));
  const motes = (() => { const r = E.mulberry32(5), a = []; for (let i = 0; i < 260; i++) a.push([r() * 2 - 1, r() * 2 - 1, r()]); return a; })();
  /* the plane of the orbits: ecliptic (w = 0), or square to the motion as the popular clip has it (w = 1) */
  const plane = (w) => { const n = v3.norm(v3.lerp(UP, M, w)), a = v3.norm(v3.cross(side, n)); return { n, a, b: v3.cross(n, a) }; };
  const at = (i, t, q, w, V) => { const l = lon0[i] + TAU * t / PL[i].P, r = PL[i].R; return v3.add(v3.add(v3.mul(q.a, r * Math.cos(l)), v3.mul(q.b, r * Math.sin(l))), v3.mul(M, -w * r * 1.35)); };
  const jdAt = (x) => spring + (peak - spring) * smooth((x.u - 0.08) / 0.55);
  O.add('vortexmyth', {
    q: ['هل تجري الكواكب خلف الشمس؟', 'Do the planets trail behind the Sun?'], kind: 'reel', sky: 0.4,
    beats: [
      { s: 9, ar: 'انتشر مقطع شهير يُظهر الكواكب *تلاحق الشمس* كذيل مذنّب. الفكرة جميلة، لكن الرسم خاطئ.', en: 'A famous clip shows the planets *chasing the Sun* like the tail of a comet. A lovely idea, and a wrong picture.' },
      { s: 10, ar: 'الحقيقة أنها في قرص واحد يميل *60 درجة* على خط السير: نصفه يسبق الشمس، ونصفه يتأخر عنها.', en: 'They really share one flat disc, tilted *60 degrees* to the line of travel: half of it runs ahead of the Sun, half behind.' },
      { s: 11, ar: 'حتى الأرض تسبق الشمس! في مطلع سبتمبر نتقدّم عليها *74 مليون كيلومتر*، وفي مارس نتأخر.', en: 'Even the Earth overtakes the Sun: in early September we lead it by *74 million kilometres*, and in March we fall behind.' },
      { s: 11, ar: 'وبالمقياس الحقيقي يكاد اللولب يصير *خطًا مستقيمًا*: نتقدّم في السنة 50 ضعف بُعدنا عن الشمس.', en: 'Drawn to true scale the coil is *almost a straight line*: each year we advance 50 times our distance from the Sun.' },
      { s: 8, ar: 'لا أحد يلاحق أحدًا. المجموعة كلها تسافر معًا حول المجرة، *230 كيلومترًا كل ثانية*.', en: 'Nobody is chasing anybody. The whole family travels together around the galaxy, *230 kilometres every second*.' },
    ],
    cam(x) {
      const tall = E.isPortrait(), b = x.b;
      // the Sun travels up the screen on a phone and across it on a wide screen
      const upv = tall ? v3.norm(v3.add(M, v3.mul(side, 0.10))) : v3.norm(v3.add(v3.cross(side, M), v3.mul(M, 0.22)));
      const k = [[24, 21, 7], [25, 20, 2], [15, 14, 0], [24, 46, 60], [24, 26, 12]][b], tilt = [0.34, 0.20, 0.30, 0.30, 0.42][b];
      const dir = v3.norm(v3.add(v3.mul(side, Math.cos(tilt)), v3.mul(v3.cross(M, side), -Math.sin(tilt)))), yaw = (cam.uy + 0.10 * Math.sin(x.t * 0.16)), u = v3.norm(upv);
      const rot = (v, a, ax) => { const c = Math.cos(a), s = Math.sin(a), e = v3.cross(ax, v), q = v3.dot(ax, v) * (1 - c); return [0, 1, 2].map((j) => v[j] * c + e[j] * s + ax[j] * q); };
      let d = rot(dir, yaw, u); const r = v3.norm(v3.cross(u, d)); d = rot(d, -clamp(cam.up, -1.2, 1.2), r);
      const zoom = b === 3 ? lerp(1, 5.2, smooth((x.u - 0.12) / 0.6)) : 1, along = b === 3 ? zoom : 1;
      const dist = x.ease('d', (tall ? fit(k[0], k[1] + 2, 38) : fit(k[1] + 6, k[0] * 0.86, 38)) * zoom, 2.2) * Math.exp(x.ease('_zoom', cam.zoom, 7));
      const tgt = x.ease('t', v3.mul(M, -k[2] * along * 0.55), 2.2);
      return { eye: v3.add(tgt, v3.mul(d, dist)), target: tgt, up: u, fov: 38 * D, dist, near: dist * 0.01, far: dist * 30 + 4000 };
    },
    draw(c, x) {
      const b = x.b, w = x.ease('w', b === 0 ? 1 : 0, 1.7), solo = x.ease('solo', b === 2 ? 1 : 0, 2.4), q = plane(w);
      const V = Math.exp(x.ease('v', Math.log(b === 3 ? lerp(10, TRUE_V, Math.pow(smooth((x.u - 0.1) / 0.6), 2.2)) : b === 4 ? 14 : 10), 2.6));
      const t = x.t * (b === 3 ? 0.10 : 0.16), pos = PL.map((_, i) => at(i, t, q, w, V)), jd = jdAt(x);
      const eScale = 11.5, eDir = v3.mul(W(PH.planetPos(2, jd)), eScale);                                    // chapter three: the Earth on the real date
      pos[2] = v3.lerp(pos[2], eDir, solo);
      const show = PL.map((_, i) => (i === 2 ? 1 : 1 - solo));
      stateGlow(); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE);
      // specks of the space we cross
      const span = cam.dist * 1.6, fl = (x.t * V * 0.16) / span;
      const e1 = side, e2 = v3.cross(M, side);
      motes.forEach((m) => { const s = PH.mod(m[2] - fl, 1) - 0.5, p = v3.add(v3.add(v3.mul(e1, m[0] * span * 0.62), v3.mul(e2, m[1] * span * 0.62)), v3.mul(M, s * span)), a = (1 - Math.abs(s) * 2); line([p, v3.add(p, v3.mul(M, span * 0.012))], [0.6, 0.72, 1], 0.7, 0.20 * a); });
      // the Sun's own path, and each planet's
      const years = b === 3 ? lerp(6, 5.0, x.u) : 6;
      line(seg(v3.mul(M, -V * years), [0, 0, 0], 40), [1.0, 0.78, 0.42], 1.8, 0.75, { fade: 1.2 });
      line(seg([0, 0, 0], v3.mul(M, cam.dist * 0.42), 40), [1.0, 0.84, 0.55], 1.1, 0.40, { dash: [1, 1] });
      PL.forEach((p, i) => {
        if (show[i] < 0.03) return;
        const n = Math.min(900, Math.ceil(years / p.P * 64) + 60), pts = [];
        for (let k = 0; k <= n; k++) { const age = years * (1 - k / n); let s = at(i, t - age, q, w, V); if (i === 2 && solo > 0.001) s = v3.lerp(s, v3.mul(W(PH.planetPos(2, jd - age * PH.YEAR_D)), eScale), solo); pts.push(v3.add(s, v3.mul(M, -V * age))); }
        line(pts, w > 0.5 ? v3.lerp(p.col, [0.75, 0.72, 0.72], 0.35) : p.col, 2.1, 0.62 * show[i], { fade: 1.35 });
        if (b === 1 || b === 2) line(ring([0, 0, 0], q.a, q.b, i === 2 ? lerp(p.R, eScale, solo) : p.R, 160), p.col, 0.8, 0.16 * show[i] * (1 - w));
      });
      const disc = x.ease('disc', b === 1 ? 1 : b === 2 ? 0.55 : 0, 2.2);
      if (disc > 0.01) { const Rm = lerp(PL[7].R + 1.2, eScale * 1.25, solo); for (let k = 1; k <= 14; k++) line(ring([0, 0, 0], q.a, q.b, Rm * k / 14, 96), [0.35, 0.65, 1.0], 1.6, 0.045 * disc); line(ring([0, 0, 0], q.a, q.b, Rm, 160), [0.45, 0.75, 1.0], 1.4, 0.55 * disc); }
      const ang = x.ease('ang', b === 1 ? smooth((x.s - 2.2) / 1.2) : 0, 5);
      if (ang > 0.01) {                                                                                       // the 60° between the disc and the way we go
        const pts = []; for (let k = 0; k <= 40; k++) { const a = k / 40 * PH.angle(inDisc, M) * D * ang, o = v3.norm(v3.sub(M, v3.mul(inDisc, v3.dot(M, inDisc)))); pts.push(v3.mul(v3.add(v3.mul(inDisc, Math.cos(a)), v3.mul(o, Math.sin(a))), 13)); }
        line(pts, [1, 0.88, 0.6], 2.4, 1.0 * ang); line(seg([0, 0, 0], v3.mul(inDisc, PL[7].R + 1.2), 30), [1, 0.88, 0.6], 1.1, 0.5 * ang, { dash: [1, 1] });
        label(v3.mul(v3.norm(v3.add(inDisc, M)), 15), '60°', tx('بين القرص وخط السير', 'between the disc and our course'), GOLD, true, ang);
      }
      if (solo > 0.02) {                                                                                      // the start line: whatever is past it leads the Sun
        const lead = v3.dot(eDir, M), foot = v3.sub(eDir, v3.mul(M, lead)), a = v3.norm(foot), bb = v3.norm(v3.cross(M, a));
        line(ring([0, 0, 0], a, bb, eScale * 1.05, 120), [1, 1, 1], 1.0, 0.30 * solo, { dash: [2, 2] }); line(seg(v3.mul(a, -eScale * 1.05), v3.mul(a, eScale * 1.05), 60), [1, 1, 1], 1.0, 0.30 * solo, { dash: [1, 1] });
        line(seg(foot, eDir, 24), lead > 0 ? [0.5, 0.95, 0.75] : [1, 0.62, 0.45], 2.4, 1.0 * solo);
        label(v3.lerp(foot, eDir, 0.5), num(Math.abs(PH.earthLead(jd)) / 1e6, 0) + ' ' + tx('مليون كم', 'million km'), lead > 0 ? tx('الأرض تسبق الشمس', 'the Earth leads the Sun') : tx('الأرض خلف الشمس', 'the Earth is behind the Sun'), lead > 0 ? '#9ff0c8' : '#ffb59a', false, solo);
      }
      drawLines();
      const k = Math.max(1, cam.dist / 78);                                                                   // bodies are enlarged, and more so from afar
      stateBodies(); sunBall([0, 0, 0], 1.55 * k);
      PL.forEach((p, i) => { if (show[i] > 0.4 && (b !== 3 || k < 2.6 || i > 3)) body(pos[i], p.size * 1.15 * k * show[i], i, [0, 0, 0]); });
      stateGlow(); corona([0, 0, 0], 9 * k, [1.0, 0.72, 0.38], 0.75 * S.sunGlow);
      label(v3.mul(M, 1.7 * k), tx('الشمس', 'the Sun'), '', GOLD, true, 0.9);
      if (b < 2 || b === 4) [2, 4, 5, 7].forEach((i) => label(pos[i], tx(PL[i].ar, PL[i].en), '', css(PL[i].col), false, 0.8 * show[i])); else if (b === 2) label(pos[2], tx('الأرض', 'Earth'), '', css(PL[2].col), false, solo);
      if (b === 0) label(v3.mul(M, -PL[7].R * 1.35), tx('كما في المقطع المنتشر', 'as in the popular clip'), tx('رسم خاطئ', 'not how it is'), '#ff9d8a', true, w * smooth((x.s - 4) / 1));
    },
    count(x) {
      if (x.b === 2) { const jd = jdAt(x), d = PH.dateOf(jd), l = PH.earthLead(jd) / 1e6; return { k: l >= 0 ? ['الأرض متقدّمة', 'Earth ahead by'] : ['الأرض متأخرة', 'Earth behind by'], v: num(Math.abs(l), 1), u: ['مليون كم', 'million km'], sub: [d.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long' }), d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })] }; }
      return { k: ['قطعنا منذ بدأت القصة', 'Travelled since this began'], v: num(x.t * 230), u: ['كم', 'km'] };
    },
    facts(x) {
      const now = PH.earthLead(PH.jdOf(Date.now())) / 1e6;
      return [['ميل قرص الكواكب على خط السير', 'Disc against our course', '60°'], ['سرعة المجموعة حول المجرة', 'Speed around the galaxy', '~230 km/s'], ['أقصى تقدّم للأرض', 'Earth’s greatest lead', '74.1 ' + tx('مليون كم', 'M km')],
        ['موعده', 'When', tx('3 سبتمبر', '3 September')], [now >= 0 ? 'الأرض اليوم متقدّمة' : 'الأرض اليوم متأخرة', now >= 0 ? 'Earth today: ahead' : 'Earth today: behind', num(Math.abs(now), 0) + ' ' + tx('مليون كم', 'M km')], ['التقدّم في سنة', 'Advance in a year', '~50 AU']];
    },
  });
}

/* ═════════ 3 · if the Sun vanished: true distances, light and gravity leaving at the same speed ═════════ */
{
  const PL = E.PLANETS, jd = PH.jdOf(Date.now()), P0 = PL.map((_, i) => W(PH.planetPos(i, jd)));
  const VEL = PL.map((_, i) => v3.sub(W(PH.planetPos(i, jd + 0.5)), W(PH.planetPos(i, jd - 0.5)))), DIST = P0.map(v3.len), HIT = DIST.map((d) => d * PH.LIGHT_AU_S), ORB = PL.map((_, i) => PH.planetEllipse(i, jd, 220).map(W));   // AU, AU per day, seconds
  const pLight = lazy(() => program(HDR + `uniform mat4 uVP; uniform float uSize; out vec2 vQ; void main(){ vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0; vQ = q * uSize; gl_Position = uVP * vec4(vQ.x, 0.0, vQ.y, 1.0); }`,
  HDR + `in vec2 vQ; out vec4 o; uniform float uFront, uOn, uSize; void main(){
    float r = length(vQ), aa = fwidth(r) * 1.5, w = uSize * 0.0024 + aa * 0.6;
    float lit = mix(smoothstep(uFront - aa, uFront + aa, r), 1.0, uOn);                       // light that left before the Sun went is still travelling
    float q = r / uSize;
    vec3 c = vec3(1.0, 0.66, 0.32) * lit * 0.0065 / (0.10 + 9.0 * q * q + q);
    float edge = exp(-max(r - uFront, 0.0) / (w * 14.0)) * step(uFront, r) * 0.10 + exp(-pow((r - uFront) / w, 2.0)) * 0.62;
    c += vec3(1.0, 0.68, 0.34) * edge * (1.0 - uOn);
    o = vec4(c * smoothstep(1.0, 0.55, r / uSize), 0.0); }`));
  const clock = (s) => { s = Math.max(0, s); return s < 3600 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}`; };
  const mins = (s) => `${Math.floor(s / 60)}`, E8 = HIT[2];
  /* seconds since the Sun went */
  function since(x) {
    if (x.b === 0) return x.u < 0.72 ? -1 : (x.s - 0.72 * 6.5) * 6;
    if (x.b === 1) return 11 + (E8 - 11) * Math.min(x.u / 0.86, 1);
    if (x.b === 2) return E8 * Math.pow(HIT[7] * 1.06 / E8, smooth(x.u / 0.92) * 0.98 + 0.02 * x.u);
    if (x.b === 3) return HIT[7] + 86400 * 330 * Math.pow(clamp((x.u - 0.04) / 0.94, 0, 1), 1.5);
    return -1;
  }
  const lightText = (i, ar) => { const m = HIT[i] / 60; return m < 100 ? (ar ? `${Math.round(m)} دقيقة` : `${Math.round(m)} minutes`) : (ar ? `${(m / 60).toFixed(1)} ساعات` : `${(m / 60).toFixed(1)} hours`); };
  O.add('nosun', {
    q: ['لو اختفت الشمس الآن، متى نعلم؟', 'If the Sun vanished now, when would we know?'], kind: 'reel', sky: 0.5,
    beats: [
      { s: 6.5, ar: 'تخيّل أن الشمس *اختفت في هذه اللحظة*، بضوئها وجاذبيتها معًا.', en: 'Imagine the Sun *vanishing this very moment*, its light and its gravity together.' },
      { s: 12, ar: `لن نلاحظ شيئًا. آخر ضوئها ما زال في الطريق إلينا، ويصل بعد *${Math.floor(E8 / 60)} دقائق و${Math.round(E8 % 60)} ثانية*.`, en: `We would notice nothing. Its last light is still on the way, and arrives after *${Math.floor(E8 / 60)} minutes ${Math.round(E8 % 60)} seconds*.` },
      { s: 12, ar: `الخبر يسافر بسرعة الضوء: يبلغ المشتري بعد *${lightText(4, true)}*، ونبتون بعد *${lightText(7, true)}*.`, en: `The news travels at the speed of light: *${lightText(4)}* to Jupiter, *${lightText(7)}* to Neptune.` },
      { s: 11, ar: 'ومن غير جاذبيتها يفلت كل كوكب من مداره *في خط مستقيم*. الأرض وحدها تنطلق بسرعة 30 كيلومترًا في الثانية.', en: 'With nothing to hold them, the planets leave *in straight lines*. The Earth flies off at 30 kilometres per second.' },
      { s: 9, ar: 'الضوء والجاذبية يسيران بالسرعة نفسها. والشمس التي تراها كل صباح هي شمس *ما قبل ثماني دقائق*.', en: 'Light and gravity travel at the same speed. The Sun you see every morning is the Sun *of eight minutes ago*.' },
    ],
    cam(x) {
      const b = x.b, s = since(x), front = Math.max(0, s) / PH.LIGHT_AU_S;
      const view = b === 0 ? 1.5 : b === 1 ? 1.42 : b === 2 ? clamp(front * 1.10, 1.5, 33) : b === 3 ? 7.0 : 1.9;
      const pitch = x.ease('p', [0.62, 0.78, 0.86, 0.95, 0.46][b], 1.4), Rv = Math.exp(x.ease('v', Math.log(view), b === 2 ? 4 : 1.8));
      const el = Math.atan2(P0[2][2], P0[2][0]);                                          // the Earth starts in front, to the side
      const d = fit(Rv, Rv * Math.max(0.35, Math.sin(pitch)) * 1.02, 40);
      return orbit(x, [0, 0, 0], el + (E.isPortrait() ? 0.95 : 0.75) + x.t * 0.012, pitch, d, 40, { near: d * 0.01, far: d * 30 });
    },
    draw(c, x) {
      const b = x.b, s = since(x), on = s < 0, front = Math.max(0, s) / PH.LIGHT_AU_S, k = cam.dist, sunA = x.ease('sun', on ? 1 : 0, on ? 1.6 : 14);
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); stateGlow();
      O.audio.sun = on || s < HIT[2] ? 1 : 0;                                              // the hum stops when the last light has reached the Earth
      const size = Math.max(k * 1.5, 3); use(pLight(), { uVP: cam.vp, uSize: size, uFront: Math.min(front, size * 2), uOn: on ? 1 : 0 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const days = Math.max(0, s) / 86400, pos = P0.map((p, i) => (on ? p : v3.add(p, v3.mul(VEL[i], Math.max(0, s - HIT[i]) / 86400))));
      const lit = PL.map((_, i) => (on || s < HIT[i] ? 1 : 0));
      PL.forEach((p, i) => {
        const aLit = x.ease('l' + i, lit[i], 9);
        line(ORB[i], p.col, 1.0, (0.10 + 0.26 * aLit) * (b === 3 ? 0.55 : 1));
        if (!on && s > HIT[i] && days > 0.5) { line(seg(P0[i], pos[i], 30), [1, 0.86, 0.66], 1.9, 0.9, { fade: 0.8 }); line(seg(pos[i], v3.add(pos[i], v3.mul(VEL[i], Math.min(60, days))), 24), [1, 0.86, 0.66], 1.0, 0.5, { dash: [1, 1] }); }
      });
      drawLines(); stateBodies();
      if (sunA > 0.01) sunBall([0, 0, 0], k * 0.026, 1.0 * sunA);
      PL.forEach((p, i) => { const l = 0.05 + 0.95 * x.eased['l' + i]; body(pos[i], k * (i < 4 ? 0.0075 : i < 6 ? 0.0145 : 0.0115) * (i === 2 ? 1.3 : 1), i, [0, 0, 0], { uLightTint: [l, l * (0.9 + 0.1 * l), l], uNight: i === 2 ? 0.35 : 1 }); });
      stateGlow(); if (sunA > 0.01) corona([0, 0, 0], k * 0.17, [1.0, 0.72, 0.38], 0.8 * sunA * S.sunGlow);
      if (!on && s < 60) sprite([0, 0, 0], k * 0.10 * (1 + s / 20), 0, [1, 0.8, 0.5], 0.8 * (1 - s / 60));
      PL.forEach((p, i) => {
        const vis = clamp((DIST[i] / k - 0.05) / 0.05, 0, 1) * clamp((1.0 - DIST[i] / k) / 0.12, 0, 1); if (vis < 0.05) return;
        const dark = !on && s >= HIT[i], fast = v3.len(VEL[i]) * PH.AU_KM / 86400;
        label(pos[i], tx(p.ar, p.en), b === 3 ? fast.toFixed(0) + ' ' + tx('كم/ث', 'km/s') : dark ? tx('وصل الخبر', 'the news is here') : HIT[i] < 3600 ? clock(HIT[i]) : clock(HIT[i]) + ' ' + tx('ساعة', 'h'), dark ? '#9fb0c8' : css(p.col), false, vis);
      });
    },
    count(x) {
      const s = since(x); if (s < 0) return x.b === 4 ? { k: ['ضوء الشمس يصلنا بعد', 'Sunlight takes'], v: clock(E8), u: ['دقيقة', 'min'] } : { k: ['الشمس', 'The Sun'], v: '0:00', u: ['دقيقة', 'min'] };
      if (s > 86400) return { k: ['منذ اختفت', 'Since it vanished'], v: num(s / 86400), u: ['يومًا', 'days'] };
      return { k: ['منذ اختفت', 'Since it vanished'], v: clock(s), u: s < 3600 ? ['دقيقة', 'min'] : ['ساعة', 'hours'] };
    },
    facts: () => [['الضوء إلى عطارد', 'Light to Mercury', clock(HIT[0])], ['الضوء إلى الأرض', 'Light to the Earth', clock(E8)], ['الضوء إلى المشتري', 'Light to Jupiter', clock(HIT[4])], ['الضوء إلى نبتون', 'Light to Neptune', clock(HIT[7]) + ' h'],
      ['سرعة الأرض في مدارها', 'Earth’s orbital speed', '29.8 km/s'], ['سرعة الضوء والجاذبية', 'Speed of light and gravity', '299,792 km/s']],
  });
}

/* ═════════ 4 · why the stars stay put: the Big Dipper in depth, and 100,000 years either way ═════════ */
{
  const RV = { dubhe: -9.4, merak: -13.1, phecda: -12.6, megrez: -13.4, alioth: -9.3, mizar: -6.3, alkaid: -13.4 };        // km/s along the line of sight
  const DIP = PH.DIPPER.map((id) => {
    const s = PH.starById[id], p = W(PH.starSpace(s, 2000)), a = W(PH.starSpace(s, 2000 + 500)), b = W(PH.starSpace(s, 2000 - 500)), r = v3.norm(p);
    return { s, p, v: v3.add(v3.mul(v3.sub(a, b), 1 / 1000), v3.mul(r, RV[id] * PH.YEAR_D * PH.DAY_S / PH.LY_KM)), col: starCol(s.T), group: id !== 'dubhe' && id !== 'alkaid' };   // light-years, light-years per year
  });
  const at = (k, yr) => v3.add(DIP[k].p, v3.mul(DIP[k].v, yr - 2000)), LINES = [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]];
  const MID = v3.norm(DIP.reduce((a, d) => v3.add(a, v3.norm(d.p)), [0, 0, 0])), CEN = v3.mul(DIP.reduce((a, d) => v3.add(a, d.p), [0, 0, 0]), 1 / 7), M = W(PH.sunCourse);
  const upS = v3.norm(v3.sub(W(PH.starDir(PH.starById.polaris, 2000)), v3.mul(MID, v3.dot(MID, W(PH.starDir(PH.starById.polaris, 2000)))))), LYS = 230 * PH.YEAR_D * PH.DAY_S / PH.LY_KM;
  const rnd = E.mulberry32(41), field = []; for (let i = 0; i < 420; i++) { const z = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - z * z); field.push({ d: v3.mul([Math.cos(a) * q, z, Math.sin(a) * q], 900 + rnd() * 700), m: 4 + rnd() * 2.2, c: starCol(3800 + rnd() * rnd() * 12000) }); }
  const NOW = new Date().getFullYear();
  const year = (x) => (x.b === 3 ? NOW + 1e5 * smooth((x.u - 0.12) / 0.7) : x.b === 4 ? NOW + (-1e5 + 2e5 * smooth((x.u - 0.08) / 0.8)) : NOW);
  O.add('samestars', {
    q: ['نسير بهذه السرعة، فلماذا لا تتغيّر النجوم؟', 'We move so fast. Why do the stars stay put?'], kind: 'reel', sky: 0.15,
    beats: [
      { s: 9, ar: 'منذ بدأت تقرأ هذه الجملة حملتك الشمس أكثر من *ألف كيلومتر* حول المجرة. ومع ذلك تبقى السماء كما هي كل ليلة.', en: 'Since you began this sentence the Sun has carried you over *a thousand kilometres* around the galaxy. Yet the sky looks the same every night.' },
      { s: 11, ar: 'السبب هو البُعد. نجوم بنات نعش تبدو على لوحة واحدة، لكنها *متفرقة في العمق*: من 80 إلى 123 سنة ضوئية.', en: 'Distance is the reason. The Big Dipper looks flat, but its stars are *scattered in depth*, from 80 to 123 light-years away.' },
      { s: 10, ar: 'والنجوم القريبة تدور حول المجرة *معنا* بالسرعة نفسها تقريبًا، كسيارات على طريق واحد.', en: 'And the stars around us circle the galaxy *with us* at nearly the same speed, like cars on one road.' },
      { s: 11, ar: 'لكن انتظر *مئة ألف سنة* وسينكسر الشكل: خمسة نجوم تسافر معًا، واثنان يذهبان في طريق آخر.', en: 'Wait *100,000 years*, though, and the shape breaks: five stars travel together while two go another way.' },
      { s: 10, ar: 'الإنسان القديم رأى شكلًا غير الذي نراه، وأحفادنا البعيدون سيرون *شكلًا ثالثًا*.', en: 'Early humans saw a figure unlike ours, and our distant descendants will see *a third one*.' },
    ],
    cam(x) {
      const tall = E.isPortrait(), roll = tall ? 0.95 : 0.12, r0 = v3.cross(MID, upS), up0 = v3.add(v3.mul(upS, Math.cos(roll)), v3.mul(r0, Math.sin(roll)));   // the figure is long: it stands up on a phone
      if (x.b === 1 || x.b === 2) {
        const side = v3.norm(v3.cross(MID, up0)), a = x.b === 1 ? 1.02 * smooth((x.u - 0.04) / 0.5) : 1.25, mid = v3.mul(CEN, 0.56);
        const dir = v3.norm(v3.add(v3.mul(MID, -Math.cos(a)), v3.add(v3.mul(side, Math.sin(a)), v3.mul(up0, 0.34 * Math.sin(a))))), d = fit(tall ? 36 : 58, tall ? 66 : 36, 40) * Math.exp(x.ease('_zoom', cam.zoom, 7));
        const yaw = cam.uy, dd = v3.norm(v3.add(v3.mul(dir, Math.cos(yaw)), v3.mul(v3.cross(up0, dir), Math.sin(yaw))));
        return mixCam(x, 'c', { eye: v3.add(mid, v3.mul(dd, d)), target: mid, up: tall ? v3.norm(v3.add(MID, v3.mul(up0, 0.25))) : up0, fov: 40 * D, dist: d, near: 0.5, far: 5000 }, 1.7);
      }
      const wide = x.b === 0 ? 1 : 1.16, f = E.frame(), [w, h] = E.size(), half = (tall ? 8.2 : 15.5) * D * wide, fov = 2 * Math.atan(Math.max(Math.tan(half) / (w / h * f.fw), Math.tan((tall ? 14.5 : 8.6) * D * wide) / f.fh)) / D;
      return mixCam(x, 'c', gaze(x, [0, 0, 0], MID, up0, Math.min(fov, 96), { near: 0.2, far: 5000 }), 2.2);
    },
    draw(c, x) {
      const y = year(x), space = x.ease('space', x.b === 1 || x.b === 2 ? 1 : 0, 2), P = DIP.map((_, k) => at(k, y)), moving = x.b >= 3;
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      field.forEach((s) => dot(s.d, s.c, magSize(s.m), magGain(s.m) * 0.75));
      LINES.forEach(([a, b]) => line(seg(P[a], P[b]), [0.55, 0.78, 1.0], 1.5, 0.62));
      if (moving) LINES.forEach(([a, b]) => line(seg(DIP[a].p, DIP[b].p, 16), [0.75, 0.75, 0.85], 1.0, 0.24, { dash: [1, 1] }));   // as we know it today
      if (space > 0.02 && x.b < 3) DIP.forEach((d, k) => line(seg([0, 0, 0], P[k], 40), d.col, 1.0, 0.34 * space, { alpha: (f) => 0.25 + 0.75 * f }));
      const road = x.ease('road', x.b === 2 ? 1 : 0, 2);
      if (road > 0.02) DIP.concat([{ p: [0, 0, 0], v: [0, 0, 0], col: [1, 0.85, 0.5] }]).forEach((d) => {          // everyone's motion around the galaxy: the same long arrow, bent a little by each star's own
        const v = v3.add(v3.mul(M, LYS), d.v), e = v3.norm(v), n = v3.mul(e, 26 * road / Math.max(Math.sqrt(1 - Math.min(v3.dot(e, c.fwd) ** 2, 1)), 0.3)), tip = v3.add(d.p, n), s = v3.norm(v3.cross(v, v3.sub(cam.eye, d.p)));
        line(seg(d.p, tip, 48), [1.0, 0.80, 0.45], 2.2, 0.95 * road, { alpha: (f) => 0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.cos((f - x.t * 0.55) * TAU), 6) });
        [1, -1].forEach((q) => line([tip, v3.add(tip, v3.add(v3.mul(v3.norm(v), -3.6), v3.mul(s, 1.9 * q)))], [1.0, 0.80, 0.45], 2.2, 0.9 * road));
      });
      if (moving) DIP.forEach((d, k) => { const pts = []; for (let i = 0; i <= 30; i++) pts.push(at(k, NOW + (y - NOW) * i / 30)); line(pts, d.group ? [0.45, 0.8, 1.0] : [1.0, 0.62, 0.35], 1.8, 0.75, { fade: 0.6 }); });
      P.forEach((p, k) => dot(p, moving && !DIP[k].group ? [1.0, 0.72, 0.48] : DIP[k].col, magSize(DIP[k].s.mag) * 1.5, 1.7));
      if (space > 0.02) dot([0, 0, 0], [1, 0.86, 0.55], 34, 1.6 * space);
      stateGlow(); drawLines(); drawDots();
      DIP.forEach((d, k) => { const lyr = v3.len(P[k]); label(P[k], tx(d.s.ar, d.s.en), space > 0.5 || moving ? num(lyr) + ' ' + tx('سنة ضوئية', 'light-years') : '', moving && !d.group ? '#ffb48a' : SKY, false, x.b === 0 ? 0.85 : 0.9); });
      if (space > 0.3) label([0, 0, 0], tx('نحن هنا', 'We are here'), '', GOLD, true, space);
    },
    count(x) {
      if (x.b < 3) return { k: ['قطعت الشمس منذ بدأت', 'The Sun has moved since you began'], v: num(x.t * 230), u: ['كم', 'km'] };
      const d = Math.round((year(x) - NOW) / 100) * 100; return { k: d < 0 ? ['قبل', 'Ago'] : ['بعد', 'From now'], v: num(Math.abs(d)), u: ['سنة', 'years'] };
    },
    facts: () => [['أقرب نجوم الشكل', 'Nearest star of the figure', tx('المراق', 'Merak') + ' · 80 ' + tx('س.ض', 'ly')], ['أبعدها', 'Farthest', tx('الدب', 'Dubhe') + ' · 123 ' + tx('س.ض', 'ly')], ['سرعة الشمس حول المجرة', 'The Sun around the galaxy', '~230 km/s'],
      ['حركتها أمامنا', 'Their drift across the sky', '0.08–0.14″/' + tx('سنة', 'yr')], ['نجوم تسافر معًا', 'Stars travelling together', '5 / 7'], ['لتتحرك بعرض القمر', 'To drift one Moon-width', '~15,000 ' + tx('سنة', 'yr')]],
  });
}

/* ═════════ 5 · tonight: where the planets really are, computed for the viewer's own date ═════════ */
{
  const PL = E.PLANETS, R = 30, EYE5 = [0, 1, 3, 4, 5];
  let day = -1, info = null;
  const and = (l, ar) => (l.length < 2 ? l.join('') : ar ? l.slice(0, -1).join('، ') + ' و' + l[l.length - 1] : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
  function tonight() {
    const key = Math.floor(Date.now() / 3600000); if (key === day && info) return info; day = key;
    const jd = PH.jdOf(Date.now()), now = new Date(), sky = PL.map((_, i) => (i === 2 ? null : PH.skyOf(i, jd))), moon = PH.moon(jd), name = PH.moonName(moon.phase);
    const pick = (f) => EYE5.filter((i) => f(sky[i])), eve = pick((s) => s.when === 'evening' || s.when === 'night'), morn = pick((s) => s.when === 'morning'), hid = pick((s) => s.when === 'hidden');
    const say = (l, ar) => and(l.map((i) => (ar ? `${PL[i].ar} في ${sky[i].con.ar}` : `${PL[i].en} in ${sky[i].con.en}`)), ar), only = (l, ar) => and(l.map((i) => (ar ? PL[i].ar : PL[i].en)), ar);
    const dAr = now.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }), dEn = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const lit = Math.round(moon.lit * 100);
    info = { jd, sky, moon, eve, morn, hid, dAr, dEn, pos: PL.map((_, i) => W(PH.planetPos(i, jd))), name, text: [
      { ar: `هذه مواقع الكواكب *الحقيقية اليوم*، ${dAr}. لنقف على الأرض وننظر إليها.`, en: `This is where the planets *really are today*, ${dEn}. Let us stand on the Earth and look.` },
      eve.length ? { ar: `بعد الغروب ابحث عن *${say(eve, true)}*.`, en: `After sunset, look for *${say(eve)}*.` } : { ar: 'بعد الغروب *لا كوكب ساطع* هذه الليلة. فرصة لمراقبة النجوم.', en: 'After sunset there is *no bright planet* tonight. A good evening for the stars.' },
      morn.length ? { ar: `وقبل الشروق يظهر *${say(morn, true)}*.`, en: `Before sunrise comes *${say(morn)}*.` } : { ar: 'وقبل الشروق *السماء خالية* من الكواكب الساطعة هذه الأيام.', en: 'Before sunrise the sky has *no bright planet* these days.' },
      { ar: `والقمر الليلة *${name[0]}*، وجهه مضاء بنسبة ${lit}%.`, en: `The Moon tonight is a *${name[1]}*, ${lit}% lit.`.replace('a *full', 'a *full') },
      { ar: (hid.length ? `أما ${only(hid, true)} ${hid.length > 1 ? 'فتختفي' : 'فيختفي'} في ضوء الشمس. ` : '') + '*عُد غدًا*: هذه القصة تتغيّر كل يوم.', en: (hid.length ? `${only(hid)} ${hid.length > 1 ? 'are' : 'is'} lost in the Sun’s light. ` : '') + '*Come back tomorrow*: this story changes every day.' },
    ] };
    return info;
  }
  const far = (r) => 3.0 + 9.2 * Math.log2(1 + r * 1.15);                                   // distances are squeezed so all eight fit; directions are exact
  const S0 = [8, 11, 10, 8, 9];
  O.add('tonight', {
    q: ['أي الكواكب تراها الليلة؟', 'Which planets can you see tonight?'], kind: 'reel', daily: true,
    beats: S0.map((s) => ({ s, ar: '', en: '' })), text: (b) => tonight().text[b],
    sky: (x) => (x.b === 0 || x.b === 4 ? 0.45 : 0.55),
    cam(x) {
      if (x.b === 0 || x.b === 4) { const r = far(30.5), p = 0.92; return orbit(x, [0, 0, 0], 0.6 + x.t * 0.03, p, fit(r, r * Math.sin(p), 40), 40); }
      if (x.b === 3) return orbit(x, [0, 0, 0], Math.PI / 2, 0, fit(9.5, 9.5, 30), 30);
      const d = fit(R * 1.10, R * 0.62, 46), yaw = Math.PI / 2 + cam.uy * 0.5;
      return { eye: [Math.cos(yaw) * d, 1.2, Math.sin(yaw) * d], target: [0, R * 0.50 + cam.up * 8, 0], up: UP, fov: 46 * D * Math.exp(x.ease('_zoom', cam.zoom, 7) * 0.5), dist: d, near: 0.5, far: 4000 };
    },
    draw(c, x) {
      const t = tonight(), b = x.b; gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); stateGlow();
      if (b === 0 || b === 4) {
        const pos = t.pos.map((p) => v3.mul(v3.norm(p), far(v3.len(p))));
        PL.forEach((p, i) => line(ring([0, 0, 0], [1, 0, 0], [0, 0, 1], far(v3.len(t.pos[i])), 180), p.col, 1.0, 0.24));
        if (b === 0) EYE5.forEach((i) => { const a = smooth((x.s - 3 - i * 0.35) / 1.2); if (a > 0) line(seg(pos[2], v3.lerp(pos[2], pos[i], a), 40), PL[i].col, 1.1, 0.5 * a, { dash: [1, 1] }); });
        drawLines(); stateBodies(); sunBall([0, 0, 0], 1.7);
        PL.forEach((p, i) => { const rb = [0.62, 0.85, 0.95, 0.75, 1.9, 1.55, 1.25, 1.2][i] * (E.isPortrait() ? 1.45 : 1.1); body(pos[i], rb, i, [0, 0, 0]); });
        stateGlow(); corona([0, 0, 0], 9.5, [1.0, 0.72, 0.38], 0.7 * S.sunGlow);
        PL.forEach((p, i) => label(pos[i], i === 2 ? tx('الأرض', 'Earth') : tx(p.ar, p.en), i === 2 ? tx('نحن هنا', 'we are here') : num(t.sky[i].dist * PH.AU_KM / 1e6) + ' ' + tx('مليون كم', 'M km'), css(p.col), false, 0.95));
        return;
      }
      if (b === 3) {                                                                        // the Moon with tonight's light on it
        const a = t.moon.phase * D, L = [Math.sin(a) * 400, 0, -Math.cos(a) * 400]; stateBodies();
        body([0, 0, 0], 7.4, 0, L, { uMoonTint: [0.74, 0.72, 0.69], uColor: [0.7, 0.7, 0.7], uSpin: -0.6 }); stateGlow(); return;
      }
      // the arc of the sky the planets keep to, from the horizon where the Sun went down (right) or will rise (left)
      const eve = b === 1, sgn = eve ? 1 : -1, list = eve ? t.eve : t.morn, arc = []; for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI; arc.push([Math.cos(a) * R, Math.sin(a) * R * 0.86, 0]); }
      line(arc, [0.95, 0.80, 0.55], 1.1, 0.30, { dash: [1, 1] }); drawLines();
      const where = (i) => { const e = clamp(t.sky[i].elong, 0, 176) * D, k = smooth((x.s - 0.6 - list.indexOf(i) * 0.5) / 1.6), a = e * (0.55 + 0.45 * k); return { p: [sgn * Math.cos(a) * R, Math.sin(a) * R * 0.86, 0], k }; };
      stateBodies();
      list.forEach((i) => { const q = where(i); body(q.p, [0.8, 1.25, 1, 1.0, 1.75, 1.45][i] * (0.4 + 0.6 * q.k), i, v3.add(q.p, [sgn * 40, -20, 55])); });
      stateGlow(); list.forEach((i) => { const q = where(i); sprite(q.p, 3.4, 0, PL[i].col, 0.16 * q.k); });
      ground(c, UP, [0, 0, -1], 1, { uGlowSide: sgn, uGlowAmt: 0.62 });
      label([sgn * R * 0.98, 1.6, 0], eve ? tx('مغيب الشمس', 'sunset') : tx('شروق الشمس', 'sunrise'), '', '#ffb98a', true, 0.75);
      list.forEach((i) => { const q = where(i), s = t.sky[i]; label(q.p, tx(PL[i].ar, PL[i].en), tx(`في ${s.con.ar} · ${Math.round(s.elong)}° عن الشمس`, `in ${s.con.en} · ${Math.round(s.elong)}° from the Sun`), css(PL[i].col), true, q.k); });
    },
    count(x) { const t = tonight(), n = new Date(); return x.b === 3 ? { k: ['إضاءة القمر', 'Moon lit'], v: String(Math.round(t.moon.lit * 100)), u: ['%', '%'] } : { k: ['الليلة', 'Tonight'], v: n.toLocaleDateString('en-GB', { day: 'numeric', month: 'numeric' }).replace('/', ' / '), u: [String(n.getFullYear()), String(n.getFullYear())] }; },
    facts() {
      const t = tonight(), w = { hidden: ['قرب الشمس', 'near the Sun'], evening: ['مساءً', 'evening'], morning: ['قبل الشروق', 'before dawn'], night: ['طوال الليل', 'all night'] };
      return EYE5.map((i) => [PL[i].ar, PL[i].en, tx(...w[t.sky[i].when])]).concat([['القمر', 'Moon', tx(t.name[0], t.name[1]) + ' ' + Math.round(t.moon.lit * 100) + '%']]);
    },
  });
}
})();
