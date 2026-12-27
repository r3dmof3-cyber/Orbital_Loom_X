/* Checks physics.js against published values. Run from the repository root:  node tools/test_physics.mjs */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'physics.js'), 'utf8');
const ctx = { Math, Date }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const P = ctx.OLX_PHYS;
let bad = 0;
const check = (name, got, want, tol, unit = '') => {
  const ok = Math.abs(got - want) <= tol; if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${typeof got === 'number' ? got.toFixed(3) : got}${unit} (expected ${want} ± ${tol}${unit})`);
};
const day = (y, m, d, h = 0) => P.jdOf(Date.UTC(y, m - 1, d, h));
const lonDiff = (i, jd) => P.wrap180(P.skyOf(i, jd).lon - P.skyOf(i, jd).sunLon);
// date (days from a guess) at which planet i reaches a given separation in longitude from the Sun
function when(i, target, guess) {
  let best = guess, bd = 1e9;
  for (let d = -60; d <= 60; d += 0.05) { const x = Math.abs(P.wrap180(lonDiff(i, guess + d) - target)); if (x < bd) { bd = x; best = guess + d; } }
  return best;
}

console.log('── light and gravity across the Solar System');
check('light from the Sun to the Earth', P.LIGHT_AU_S / 60, 8.317, 0.001, ' min');
check('… to Neptune', 30.07 * P.LIGHT_AU_S / 3600, 4.168, 0.003, ' h');

console.log('── planets on known dates (days from the published event)');
check('Jupiter at opposition, 10 Jan 2026', when(4, 180, day(2026, 1, 10)) - day(2026, 1, 10), 0.35, 0.8, ' d');
check('Saturn at opposition, 21 Sep 2025', when(5, 180, day(2025, 9, 21)) - day(2025, 9, 21), 0.25, 0.8, ' d');
check('Mars at opposition, 16 Jan 2025', when(3, 180, day(2025, 1, 16)) - day(2025, 1, 16), 0.1, 0.8, ' d');
check('Mars at opposition, 19 Feb 2027', when(3, 180, day(2027, 2, 19)) - day(2027, 2, 19), 0.65, 0.8, ' d');
check('Venus between us and the Sun, 23 Mar 2025', when(1, 0, day(2025, 3, 23)) - day(2025, 3, 23), 0.05, 0.8, ' d');
check('Earth–Sun distance at perihelion, 3 Jan 2026', Math.hypot(...P.planetPos(2, day(2026, 1, 3, 17))), 0.98330, 0.0002, ' AU');
check('Earth–Sun distance at aphelion, 6 Jul 2026', Math.hypot(...P.planetPos(2, day(2026, 7, 6, 17))), 1.01664, 0.0002, ' AU');

console.log('── the Moon');
check('full, 3 Jan 2026 10:03 UT', P.moon(day(2026, 1, 3, 10)).phase, 180, 2, '°');
check('new, 12 Aug 2026 17:37 UT (total solar eclipse)', P.wrap180(P.moon(day(2026, 8, 12, 17.6)).phase), 0, 2, '°');
check('full, 3 Mar 2026 11:38 UT (total lunar eclipse)', P.moon(day(2026, 3, 3, 11.6)).phase, 180, 2, '°');

console.log('── the wobbling axis (constant tilt model)');
let y0 = 0, d0 = 9; for (let y = 1900; y < 2400; y += 1) { const a = P.angle(P.poleDir(y), P.starDir(P.starById.polaris, y)); if (a < d0) { d0 = a; y0 = y; } }
check('Polaris closest to the pole (year)', y0, 2100, 15); check('… at', d0, 0.46, 0.06, '°');
y0 = 0; d0 = 90; for (let y = -4000; y < -1500; y += 1) { const a = P.angle(P.poleDir(y), P.starDir(P.starById.thuban, y)); if (a < d0) { d0 = a; y0 = y; } }
check('Thuban closest (astronomical year)', y0, -2786, 120); check('… at', d0, 0.1, 0.35, '°');
y0 = 0; d0 = 90; for (let y = 12000; y < 16000; y += 1) { const a = P.angle(P.poleDir(y), P.starDir(P.starById.vega, y)); if (a < d0) { d0 = a; y0 = y; } }
check('Vega closest (year)', y0, 13700, 500);

console.log('── where the planets\u2019 axes point');
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const orbitNorth = (i) => { const q = P.planetEl(i, P.J2000), I = q.I * P.D2R, O = q.node * P.D2R; return [Math.sin(I) * Math.sin(O), -Math.sin(I) * Math.cos(O), Math.cos(I)]; };
[['Mercury', 0.03], ['Venus', 2.64], ['Earth', 23.44], ['Mars', 25.19], ['Jupiter', 3.13], ['Saturn', 26.73], ['Uranus', 82.23], ['Neptune', 28.32]].forEach(([n, o], i) =>
  check(`${n}, axis to its own orbit`, P.angle(P.northPole(i), orbitNorth(i)), o, 0.12, '°'));
// height of the Sun over a planet's equator: zero at its equinoxes, when the Sun lights the rings edge-on
const sunLat = (i, jd) => { const p = P.planetPos(i, jd); return -Math.asin(dot3(p, P.northPole(i)) / Math.hypot(...p)) * P.R2D; };
const crossing = (i, guess, span) => { let b = 0, bd = 9; for (let d = -span; d <= span; d += 0.25) { const x = Math.abs(sunLat(i, guess + d)); if (x < bd) { bd = x; b = d; } } return b; };
check('Saturn\u2019s rings edge-on to the Sun, 6 May 2025', crossing(5, day(2025, 5, 6), 200), 0, 6, ' d');
check('Uranus\u2019s equinox, 7 Dec 2007', crossing(6, day(2007, 12, 7), 400), 0, 20, ' d');
check('Mars\u2019s spring equinox, 12 Nov 2024', crossing(3, day(2024, 11, 12), 60), 0, 1.5, ' d');
check('the Sun over the Earth\u2019s equator on 21 Dec 2026', sunLat(2, day(2026, 12, 21, 21)), -23.44, 0.02, '°');
const galLat = (i) => 90 - P.angle(P.northPole(i), P.GAL.z);
console.log(`     rings to the plane of the galaxy: Saturn ${(90 - galLat(5)).toFixed(1)}°, Uranus ${(90 - galLat(6)).toFixed(1)}°`);

console.log('── the course of the Sun');
const course = P.eclLonLat(P.sunCourse);
check('its angle to the plane of the planets', course[1], 60, 2.5, '°');
let jd0 = 0, l0 = -1e12; for (let d = 0; d < 365; d += 0.25) { const j = day(2026, 1, 1) + d, l = P.earthLead(j); if (l > l0) { l0 = l; jd0 = j; } }
console.log(`     the Earth is furthest ahead of the Sun on ${P.dateOf(jd0).toISOString().slice(0, 10)}, by ${(l0 / 1e6).toFixed(1)} million km`);

console.log('── the star S2 and the black hole');
check('mass of Sagittarius A* from Kepler’s third law', P.S2.M / 1e6, 4.154, 0.02, ' million Suns');
check('closest approach', P.S2.peri, 118, 3, ' AU'); check('speed there', P.s2(P.S2.T).v, 7650, 80, ' km/s');
check('Schwarzschild precession', P.S2.precess * P.R2D * 60, 12.1, 0.3, ' arcmin per orbit');

console.log('── Halley’s comet');
check('speed at perihelion', P.halley(0).v, 54.5, 0.4, ' km/s'); check('period', P.TAU / P.HALLEY.n / 365.25, 75.5, 1.2, ' yr');

console.log('── the death of the Sun');
check('radius at the red giant tip', P.sunAt(7.59).R, 256, 0.5, ' R☉'); check('one astronomical unit', P.EARTH_AU_RSUN, 215, 0.2, ' R☉');

console.log('── the colour of the sky');
const above = (name, got, least) => { const ok = got >= least; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${got.toFixed(2)} (at least ${least})`); };
const sky = (w, sun, el, az) => P.skyLight(P.AIR[w], sun, el, az), ratio = (c, i, j) => c[i] / c[j];
above('Earth, high Sun, overhead: blue over red', ratio(sky('earth', 60, 80, 90), 2, 0), 2.5);
above('Earth, sunset, beside the Sun: red over blue', ratio(sky('earth', 1, 2, 4), 0, 2), 3);
above('Mars, high Sun, away from the Sun: red over blue', ratio(sky('mars', 60, 40, 120), 0, 2), 1.4);
above('Mars, sunset, 3 degrees from the Sun: blue over red', ratio(sky('mars', 4, 7, 0), 2, 0), 1.15);
above('Mars, sunset, 60 degrees from the Sun: red over blue', ratio(sky('mars', 4, 7, 60), 0, 2), 1.4);
above('Neptune, low Sun, overhead: blue over red', ratio(sky('neptune', 5, 70, 90), 2, 0), 2);
// the real stars of the wallpaper's sky, in galactic longitude and latitude (SIMBAD)
const lb = (ra, dec) => { const g = P.galDir(ra, dec); return [(Math.atan2(g[1], g[0]) / P.D2R + 360) % 360, Math.asin(g[2]) / P.D2R]; };
[['Sirius', 227.23, -8.89], ['Betelgeuse', 199.79, -8.96], ['Vega', 67.45, 19.24], ['Antares', 351.95, 15.06], ['Deneb', 84.28, 2.00], ['Spica', 316.11, 50.84]].forEach(([n, l, b]) => {
  const at = { Sirius: [101.287, -16.716], Betelgeuse: [88.793, 7.407], Vega: [279.235, 38.784], Antares: [247.352, -26.432], Deneb: [310.358, 45.280], Spica: [201.298, -11.161] }[n];
  if (!P.BRIGHT.some((s) => s[0] === at[0] && s[1] === at[1])) { bad++; console.log('FAIL', n, 'missing from the list'); }
  const g = lb(...at); check(`${n}, galactic longitude`, g[0], l, 0.15, '°'); check(`${n}, galactic latitude`, g[1], b, 0.15, '°'); });
// Independent endpoint check, including a leap day and the date limits.
for (const i of [0, 1, 3, 4, 5, 6, 7]) {
  let residual = 0;
  for (const jd of [day(1800,1,1), day(2024,2,29), day(2049,12,31)]) {
    const q = P.lightEcho(i, jd);
    const dist = (a,b) => Math.hypot(...a.map((v,j) => v - b[j])) * P.AU_KM;
    const relay = P.planetPos(i, jd + q.outbound / 86400);
    const home = P.planetPos(2, jd + q.total / 86400);
    residual = Math.max(residual, Math.abs(dist(P.planetPos(2,jd), relay) - q.outbound * P.C_KMS),
      Math.abs(dist(relay, home) - q.inbound * P.C_KMS));
  }
  check('Echo path residual, planet ' + i, residual, 0, 0.01, ' km');
}
check('Mars during close approach, Aug 2003', P.lightEcho(3,day(2003,8,27)).outbound, 186, 2, ' s');
for (const i of [0,1,3,4,5,6,7]) {
  const jd = day(2026,12,27), d = P.doppler(i,jd);
  const v = (P.skyOf(i,jd+0.01).dist-P.skyOf(i,jd-0.01).dist)*P.AU_KM/(0.02*86400);
  check('Radial speed '+i, d.speed, v, 0.0001, ' km/s');
  check('Radio shift '+i, d.shiftHz, -v*1e9/P.C_KMS, 0.4, ' Hz');
  check('Audio mapping '+i, d.audible, 440*(1+d.shiftHz*1500/1e9), 1e-8);
}

console.log('── sky from every planet');
{
  const norm = v => Math.hypot(...v);
  const separation = (a, b) => norm(a.map((v, k) => v - b[k]));
  let directionError = 0, pathError = 0, phaseError = 0, starError = 0;
  for (let observer = 0; observer < 8; observer++) {
    for (const jd of [day(1800,1,2), P.J2000, day(2024,2,29), day(2049,12,31,23)]) {
      const origin = P.planetPos(observer, jd), view = P.skyFrom(observer, jd);
      const ids = new Set(view.bodies.map(b => b.i));
      if (ids.size !== 8 || ids.has(observer) || view.bodies.length !== 8 || !ids.has(8)) throw Error('Invalid sky membership');
      for (const b of view.bodies) {
        const source = b.i === 8 ? [0,0,0] : P.planetPos(b.i, jd - b.light / P.DAY_S);
        const reconstructed = b.dir.map((v,k) => origin[k] + v*b.dist);
        directionError = Math.max(directionError, Math.abs(norm(b.dir)-1));
        pathError = Math.max(pathError, separation(source, reconstructed)*P.AU_KM, Math.abs(b.light*P.C_KMS - b.dist*P.AU_KM));
        if (b.i === 8) {
          if (b.sunDir !== null || b.phase !== 1 || b.elong !== 0) throw Error('Invalid Sun values');
        } else {
          directionError = Math.max(directionError, separation(b.sunDir, source.map(v => -v/norm(source))));
          // Check the phase independently with all three sides of the triangle.
          const cosPhase = (norm(source)**2 + b.dist**2 - norm(origin)**2) / (2*norm(source)*b.dist);
          phaseError = Math.max(phaseError, Math.abs(b.phase - (1+cosPhase)/2));
        }
      }
      for (const s of view.stars) {
        directionError = Math.max(directionError, Math.abs(norm(s.dir)-1));
        if (s.ly === null) continue;
        const emitted = P.starSpace(P.starById[s.id], 2000+(jd-P.J2000)/P.YEAR_D);
        const relative = emitted.map((v,k) => v*P.LY_KM/P.AU_KM - origin[k]);
        starError = Math.max(starError, separation(s.dir, relative.map(v => v/norm(relative))));
      }
    }
  }
  check('Unit directions and solar lighting vectors', directionError, 0, 1e-10);
  check('Reconstructed emission position and light path', pathError, 0, 0.01, ' km');
  check('Illuminated fraction by triangle geometry', phaseError, 0, 1e-10);
  check('Stellar proper motion and parallax', starError, 0, 1e-12);
  const opposition = P.skyFrom(2,day(2026,1,10));
  check('Merged catalogue, 19 overlapping stars', opposition.stars.length, P.STARS.length + P.BRIGHT.length - 19, 0);
  check('Jupiter near opposition from Earth', opposition.bodies.find(b => b.i === 4).elong, 180, 1, '°');
  check('Venus near inferior conjunction from Earth', P.skyFrom(2,day(2025,3,23)).bodies.find(b => b.i === 1).phase, 0, 0.02);
  const echo = P.lightEcho(3, P.J2000);
  const earth = P.skyFrom(3, P.J2000 + echo.outbound/P.DAY_S).bodies.find(b => b.i === 2);
  check('Earth in the Martian sky at signal arrival', earth.light, echo.outbound, 1e-6, ' s');
  let rejected = 0;
  for (const [i,jd] of [[8,P.J2000],[-1,P.J2000],[2.5,P.J2000],[0,NaN],[0,P.SKY_START-1],[0,P.SKY_END+1]]) {
    try { P.skyFrom(i,jd); } catch (error) { if (error.name === 'RangeError') rejected++; }
  }
  check('Invalid observers and epochs rejected', rejected, 6, 0);
}
for (const i of [0,1,2,3,4,5,6,7,8]) {
  const a = P.orientation(i,P.J2000), b = P.orientation(i,P.J2000+0.125);
  check('Equatorial node orthogonal to pole '+i, a.node.reduce((sum,x,k)=>sum+x*a.axis[k],0), 0, 1e-12);
  const step = P.wrap180((b.spin-a.spin)*P.R2D);
  check('Signed rotation '+i, Math.sign(step), i===1||i===6?-1:1, 0);
}
check('Earth J2000 rotation in 6 hours', P.mod((P.orientation(2,P.J2000+.25).spin-P.orientation(2,P.J2000).spin)*P.R2D,360), 90.246405875, 1e-7);
console.log(bad ? `\n${bad} check(s) FAILED` : '\nall checks passed'); process.exit(bad ? 1 : 0);
