/* Orbital Loom X — the physics behind the stories
 * © 2026 Yousif Anwar Alkmali (يوسف أنور الكمالي) — MIT License
 *
 * Pure functions, no drawing: real star positions, planet positions for any date, precession of the Earth's axis,
 * the Moon's phase, Kepler orbits (Halley's comet, the star S2 around Sagittarius A*), the future of the Sun and
 * the speed of light across the Solar System. tools/test_physics.mjs checks them against published dates and values.
 */
(function (root) {
'use strict';
const D2R = Math.PI / 180, R2D = 180 / Math.PI, TAU = Math.PI * 2;

/* ── constants ── */
const AU_KM = 149597870.7, C_KMS = 299792.458, LY_KM = 9.4607304725808e12;
const LIGHT_AU_S = AU_KM / C_KMS;                        // 499.0048 s for light to cross one astronomical unit
const GM_SUN = 1.32712440018e11;                         // km³/s²
const GAUSS_K = 0.01720209895;                           // Gaussian constant: with AU, days and solar masses, GM = k²
const YEAR_D = 365.25, DAY_S = 86400;
const EPS = 23.4392911 * D2R;                            // obliquity of the ecliptic, J2000
const PRECESSION_YR = 25772;                             // one turn of the Earth's axis around the ecliptic pole (years)

const mod = (a, n) => ((a % n) + n) % n;
const wrap180 = (d) => mod(d + 180, 360) - 180;
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b))))) * R2D;

/* ── frames ── */
/* ecliptic J2000 (x to the March equinox, z to the ecliptic north pole) → engine world (y up), same handedness */
const eclToWorld = (p) => [p[0], p[2], -p[1]];
/* equatorial right ascension and declination (degrees) → unit vector in the ecliptic frame */
function eqToEcl(raDeg, decDeg) {
  const a = raDeg * D2R, d = decDeg * D2R, x = Math.cos(d) * Math.cos(a), y = Math.cos(d) * Math.sin(a), z = Math.sin(d);
  const c = Math.cos(EPS), s = Math.sin(EPS);
  return [x, y * c + z * s, -y * s + z * c];
}
const eclLonLat = (p) => [mod(Math.atan2(p[1], p[0]) * R2D, 360), Math.asin(p[2] / len(p)) * R2D];
const fromLonLat = (lon, lat) => { const a = lon * D2R, b = lat * D2R; return [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)]; };

/* ── time ── */
const jdOf = (date) => (date instanceof Date ? date.getTime() : +date) / 86400000 + 2440587.5;
const dateOf = (jd) => new Date((jd - 2440587.5) * 86400000);
const J2000 = 2451545.0;

/* ── stars: J2000 position (degrees), proper motion (mas/yr, the RA part already times cos δ), distance (light-years),
      visual magnitude, colour temperature (K), Arabic and English names. Positions and motions: Hipparcos. ── */
const STAR = (id, ra, dec, pmra, pmdec, ly, mag, T, ar, en) => ({ id, ra, dec, pmra, pmdec, ly, mag, T, ar, en });
const STARS = [
  // Ursa Minor
  STAR('polaris', 37.9546, 89.2641, 44.48, -11.85, 433, 1.98, 6000, 'الجدي (نجم القطب)', 'Polaris'),
  STAR('kochab', 222.6764, 74.1555, -32.61, 11.42, 131, 2.07, 4030, 'كوكب الشمال', 'Kochab'),
  STAR('pherkad', 230.1821, 71.8340, -17.73, 17.90, 487, 3.00, 8600, 'فرقد', 'Pherkad'),
  STAR('zetUMi', 236.0147, 77.7945, 19.97, -2.65, 369, 4.29, 8700, '', ''),
  STAR('etaUMi', 244.3761, 75.7553, -90.92, 257.69, 97, 4.95, 7000, '', ''),
  STAR('epsUMi', 251.4927, 82.0373, 20.04, 3.23, 347, 4.21, 5200, '', ''),
  STAR('yildun', 263.0541, 86.5865, 10.17, 53.97, 172, 4.35, 9900, '', ''),
  // Draco (with Thuban, the pole star of the pyramid builders)
  STAR('thuban', 211.0973, 64.3758, -56.34, 17.21, 303, 3.65, 9900, 'الثعبان', 'Thuban'),
  STAR('edasich', 231.2324, 58.9661, -8.27, 17.27, 101, 3.29, 4500, 'الذيخ', 'Edasich'),
  STAR('eltanin', 269.1515, 51.4889, -8.48, -22.79, 154, 2.24, 3930, 'رأس التنين', 'Eltanin'),
  STAR('rastaban', 262.6082, 52.3014, -15.59, 11.57, 380, 2.79, 5160, '', ''),
  STAR('xiDra', 268.3822, 56.8726, 93.82, 78.51, 113, 3.75, 4440, '', ''),
  STAR('nuDra', 263.0441, 55.1730, 147.79, 54.20, 99, 4.86, 7700, '', ''),
  STAR('lamDra', 172.8510, 69.3311, -41.04, -20.05, 333, 3.82, 3800, '', ''),
  STAR('kapDra', 188.3708, 69.7882, -57.13, 6.27, 490, 3.88, 12900, '', ''),
  STAR('thtDra', 240.4722, 58.5653, -319.51, 335.99, 68, 4.01, 6100, '', ''),
  STAR('etaDra', 245.9980, 61.5142, -17.02, 57.17, 92, 2.73, 5000, '', ''),
  STAR('zetDra', 257.1967, 65.7147, -20.70, 19.37, 330, 3.17, 12000, '', ''),
  STAR('chiDra', 275.2641, 72.7328, 531.08, -351.59, 26, 3.55, 6100, '', ''),
  STAR('epsDra', 297.0431, 70.2679, 78.29, 39.32, 148, 3.84, 5000, '', ''),
  STAR('delDra', 288.1387, 67.6615, 95.74, 91.92, 97, 3.07, 4800, '', ''),
  // Cepheus
  STAR('alderamin', 319.6449, 62.5856, 150.55, 49.09, 49, 2.45, 7700, 'الذراع اليمين', 'Alderamin'),
  STAR('alfirk', 322.1650, 70.5607, 12.54, 8.38, 690, 3.23, 24000, '', ''),
  STAR('errai', 354.8369, 77.6323, -47.95, 127.18, 44, 3.21, 4800, 'الراعي', 'Errai'),
  STAR('iotCep', 342.4201, 66.2004, -65.10, -125.15, 115, 3.52, 4700, '', ''),
  STAR('zetCep', 332.7137, 58.2013, 13.62, 4.49, 840, 3.39, 4000, '', ''),
  // Cygnus and Lyra
  STAR('deneb', 310.3580, 45.2803, 2.01, 1.85, 2600, 1.25, 8500, 'ذنب الدجاجة', 'Deneb'),
  STAR('sadr', 305.5571, 40.2567, 2.39, -0.91, 1800, 2.23, 6100, '', ''),
  STAR('aljanah', 311.5528, 33.9703, 355.66, 330.60, 73, 2.48, 4700, '', ''),
  STAR('fawaris', 296.2437, 45.1308, 43.05, 49.01, 165, 2.87, 10500, 'الفوارس', 'Fawaris'),
  STAR('albireo', 292.6803, 27.9597, -7.17, -6.15, 430, 3.05, 4400, '', ''),
  STAR('vega', 279.2347, 38.7837, 200.94, 286.23, 25, 0.03, 9600, 'النسر الواقع', 'Vega'),
  STAR('sheliak', 282.5200, 33.3627, 1.90, -3.53, 960, 3.52, 13000, '', ''),
  STAR('sulafat', 284.7359, 32.6896, -2.76, 1.77, 620, 3.24, 10000, '', ''),
  // Cassiopeia
  STAR('caph', 2.2945, 59.1498, 523.39, -180.42, 55, 2.28, 7000, '', ''),
  STAR('schedar', 10.1268, 56.5373, 50.36, -32.17, 228, 2.24, 4550, '', ''),
  STAR('gamCas', 14.1772, 60.7167, 25.65, -3.82, 550, 2.15, 25000, '', ''),
  STAR('ruchbah', 21.4540, 60.2353, 297.24, -49.49, 99, 2.68, 8000, '', ''),
  STAR('segin', 28.5988, 63.6701, 32.02, -18.90, 410, 3.35, 15000, '', ''),
  // Ursa Major: the Big Dipper (five of its stars travel together, the Ursa Major Moving Group)
  STAR('dubhe', 165.9320, 61.7510, -134.11, -34.70, 123, 1.79, 4660, 'الدب', 'Dubhe'),
  STAR('merak', 165.4603, 56.3824, 81.43, 33.49, 79.7, 2.37, 9400, 'المراق', 'Merak'),
  STAR('phecda', 178.4577, 53.6948, 107.68, 11.01, 83.2, 2.44, 9400, 'الفخذ', 'Phecda'),
  STAR('megrez', 183.8565, 57.0326, 104.11, 7.30, 80.5, 3.31, 8600, 'المغرز', 'Megrez'),
  STAR('alioth', 193.5073, 55.9598, 111.91, -8.24, 82.6, 1.77, 9000, 'الجون', 'Alioth'),
  STAR('mizar', 200.9814, 54.9254, 119.01, -25.97, 82.9, 2.04, 9000, 'المئزر', 'Mizar'),
  STAR('alkaid', 206.8852, 49.3133, -121.17, -14.91, 103.9, 1.86, 16800, 'القائد', 'Alkaid'),
];
const starById = {}; STARS.forEach((s) => { starById[s.id] = s; });
const FIGURES = [
  ['polaris', 'yildun', 'epsUMi', 'zetUMi', 'kochab', 'pherkad', 'etaUMi', 'zetUMi'],
  ['lamDra', 'kapDra', 'thuban', 'edasich', 'thtDra', 'etaDra', 'zetDra', 'chiDra', 'epsDra', 'delDra', 'xiDra', 'eltanin', 'rastaban', 'nuDra', 'xiDra'],
  ['alderamin', 'alfirk', 'errai', 'iotCep', 'zetCep', 'alderamin', 'iotCep'],
  ['deneb', 'sadr', 'albireo'], ['aljanah', 'sadr', 'fawaris'],
  ['vega', 'sheliak', 'sulafat', 'vega'],
  ['caph', 'schedar', 'gamCas', 'ruchbah', 'segin'],
  ['dubhe', 'merak', 'phecda', 'megrez', 'dubhe'], ['megrez', 'alioth', 'mizar', 'alkaid'],
];
const DIPPER = ['dubhe', 'merak', 'phecda', 'megrez', 'alioth', 'mizar', 'alkaid'];

/* where a star stands in a given year: J2000 position plus proper motion, as a unit vector in the ecliptic frame */
function starDir(s, year) {
  const t = (year - 2000) / 3600000;                                   // years → degrees per mas/yr
  return eqToEcl(s.ra + s.pmra * t / Math.cos(s.dec * D2R), s.dec + s.pmdec * t);
}
/* the same star in space (light-years from the Sun, ecliptic frame), moved along its proper motion and radial velocity */
function starSpace(s, year, rv) {
  const d = s.ly + (rv || 0) * (year - 2000) * YEAR_D * DAY_S / LY_KM;
  return starDir(s, year).map((v) => v * d);
}

/* ── precession: the celestial pole circles the ecliptic pole, 23.4° away, once every 25,772 years (constant tilt) ── */
/* where each planet's north pole points: right ascension and declination, J2000 (IAU Working Group on Cartographic Coordinates, 2015; Mars and Neptune with their
   periodic terms at that date).
   "North" is the pole on the Earth's north side of the Solar System, so Venus and Uranus turn backwards about theirs. */
const NORTH_POLE = [[281.0103, 61.4155], [272.76, 67.16], [0, 90], [317.681, 52.886], [268.0566, 64.4953], [40.589, 83.537], [257.311, -15.175], [299.334, 42.950]];
const northPole = (i) => eqToEcl(NORTH_POLE[i][0], NORTH_POLE[i][1]);       // unit vector, ecliptic axes
function poleDir(year) { return fromLonLat(90 - (year - 2000) * 360 / PRECESSION_YR, 90 - EPS * R2D); }
/* the bright star nearest the pole in a given year */
function poleStar(year, ids) {
  const p = poleDir(year); let best = null, d = 1e9;
  (ids || ['polaris', 'kochab', 'thuban', 'edasich', 'errai', 'alderamin', 'deneb', 'fawaris', 'vega']).forEach((id) => { const a = angle(p, starDir(starById[id], year)); if (a < d) { d = a; best = id; } });
  return { id: best, dist: d };
}

/* ── Kepler ── */
function keplerE(M, e) {
  M = mod(M + Math.PI, TAU) - Math.PI;
  let E = e < 0.8 ? M + e * Math.sin(M) : (M < 0 ? -1 : 1) * Math.PI * Math.pow(Math.abs(M) / Math.PI, 1 / 3) * (1 + 0.4 * (1 - e));
  for (let i = 0; i < 60; i++) {                                         // Newton with a guard for very eccentric orbits
    const f = E - e * Math.sin(E) - M, f1 = 1 - e * Math.cos(E); let d = f / f1; if (Math.abs(d) > 0.5) d = Math.sign(d) * 0.5;
    E -= d; if (Math.abs(d) < 1e-12) break;
  }
  return E;
}
/* rotate a vector in the orbital plane (x to perihelion) into the ecliptic frame: ω, i, Ω in degrees */
function planeToEcl(x, y, w, I, O) {
  const cw = Math.cos(w * D2R), sw = Math.sin(w * D2R), ci = Math.cos(I * D2R), si = Math.sin(I * D2R), co = Math.cos(O * D2R), so = Math.sin(O * D2R);
  return [(cw * co - sw * so * ci) * x + (-sw * co - cw * so * ci) * y, (cw * so + sw * co * ci) * x + (-sw * so + cw * co * ci) * y, (sw * si) * x + (cw * si) * y];
}
/* position (units of a) and velocity (units of a per time unit) in the orbital plane, from the mean anomaly and mean motion n */
function orbitState(a, e, M, n) {
  const E = keplerE(M, e), ce = Math.cos(E), se = Math.sin(E), b = Math.sqrt(1 - e * e), r = 1 - e * ce, Ed = n / r;
  return { x: a * (ce - e), y: a * b * se, vx: -a * se * Ed, vy: a * b * ce * Ed, r: a * r, E };
}

/* ── the planets: approximate elements by E. M. Standish (JPL), valid 1800–2050, relative to the J2000 ecliptic.
      Columns: a (AU), e, i, mean longitude L, longitude of perihelion ϖ, node Ω, and their rates per century ── */
const PLANET_EL = [
  [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255, 0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
  [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0],
  [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
];
function planetEl(i, jd) {
  const T = (jd - J2000) / 36525, p = PLANET_EL[i], v = [0, 1, 2, 3, 4, 5].map((k) => p[k] + p[k + 6] * T);
  return { a: v[0], e: v[1], I: v[2], L: v[3], peri: v[4], node: v[5], w: v[4] - v[5], M: v[3] - v[4] };
}
/* heliocentric position of planet i (0 = Mercury … 7 = Neptune) in AU, ecliptic J2000 */
function planetPos(i, jd) {
  const q = planetEl(i, jd), s = orbitState(q.a, q.e, q.M * D2R, 1);
  return planeToEcl(s.x, s.y, q.w, q.I, q.node);
}
// Instantaneous separation rate: sample symmetric about the epoch.
// Use one-sided differences at the edges of the element table.
function doppler(i, jd) {
  if (!Number.isInteger(i) || i < 0 || i > 7 || i === 2 || !Number.isFinite(jd)) throw new RangeError('Invalid transmitter');
  const h = 1/144, first = jdOf(Date.UTC(1800,0,1));
  const range = t => {
    const a = planetPos(2,t), b = planetPos(i,t);
    return Math.hypot(...a.map((x,k) => x-b[k]))*AU_KM;
  };
  const speed = jd-h < first ? (-3*range(jd)+4*range(jd+h)-range(jd+2*h))/(2*h*DAY_S)
    : (range(jd+h)-range(jd-h))/(2*h*DAY_S);
  // First order one-way radio Doppler. Only the listening example is exaggerated.
  return { speed, shiftHz: -1e9*speed/C_KMS, audible: 440*(1-1500*speed/C_KMS) };
}

// A radio echo with an instantaneous relay. Hold the transmitter at emission,
// iterate the receiver at arrival. Recompute the path for the return leg.
function lightEcho(i, jd) {
  if (!Number.isInteger(i) || i < 0 || i > 7 || i === 2 || !Number.isFinite(jd)) throw new RangeError('Invalid relay');
  function leg(from, to, start) {
    let seconds = 0, end;
    for (let n = 0; n < 5; n++) {
      end = planetPos(to, start + seconds / DAY_S);
      seconds = Math.hypot(end[0] - from[0], end[1] - from[1], end[2] - from[2]) * LIGHT_AU_S;
    }
    return { seconds, end };
  }
  const earth = planetPos(2, jd), out = leg(earth, i, jd);
  const back = leg(out.end, 2, jd + out.seconds / DAY_S);
  return { earth, relay: out.end, home: back.end, outbound: out.seconds, inbound: back.seconds, total: out.seconds + back.seconds };
}

/* the whole ellipse of planet i as n points (AU, ecliptic J2000) */
function planetEllipse(i, jd, n) {
  const q = planetEl(i, jd), b = Math.sqrt(1 - q.e * q.e), out = [];
  for (let k = 0; k <= n; k++) { const E = k / n * TAU; out.push(planeToEcl(q.a * (Math.cos(E) - q.e), q.a * b * Math.sin(E), q.w, q.I, q.node)); }
  return out;
}

/* ── tonight: how far each planet stands from the Sun in our sky, and on which side ── */
const ZODIAC = [[29.0, 'الحمل', 'Aries'], [53.4, 'الثور', 'Taurus'], [90.4, 'الجوزاء', 'Gemini'], [118.2, 'السرطان', 'Cancer'], [138.1, 'الأسد', 'Leo'],
  [173.9, 'العذراء', 'Virgo'], [217.8, 'الميزان', 'Libra'], [241.1, 'العقرب', 'Scorpius'], [247.6, 'الحوّاء', 'Ophiuchus'], [266.3, 'القوس', 'Sagittarius'],
  [299.7, 'الجدي', 'Capricornus'], [327.9, 'الدلو', 'Aquarius'], [351.6, 'الحوت', 'Pisces']];
/* the constellation the ecliptic crosses at a longitude (IAU boundaries, J2000) */
function constellationAt(lon) { lon = mod(lon, 360); let c = ZODIAC[ZODIAC.length - 1]; for (const z of ZODIAC) if (lon >= z[0]) c = z; return { ar: c[1], en: c[2] }; }
function skyOf(i, jd) {
  const e = planetPos(2, jd), p = planetPos(i, jd), g = [p[0] - e[0], p[1] - e[1], p[2] - e[2]], sun = [-e[0], -e[1], -e[2]];
  const [lon, lat] = eclLonLat(g), sunLon = eclLonLat(sun)[0], side = wrap180(lon - sunLon), el = angle(g, sun);
  return { lon, lat, sunLon, elong: el, side, dist: len(g), con: constellationAt(lon),
    when: el < 15 ? 'hidden' : el > 150 ? 'night' : side > 0 ? 'evening' : 'morning' };
}
/* ── the Moon: illuminated share and age (Meeus, Astronomical Algorithms, ch. 48, the short form) ── */
function moon(jd) {
  const T = (jd - J2000) / 36525, r = (x) => x * D2R;
  const D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, Mp = 134.9633964 + 477198.8675055 * T;
  const i = 180 - D - 6.289 * Math.sin(r(Mp)) + 2.100 * Math.sin(r(M)) - 1.274 * Math.sin(r(2 * D - Mp)) - 0.658 * Math.sin(r(2 * D)) - 0.214 * Math.sin(r(2 * Mp)) - 0.110 * Math.sin(r(D));
  const phase = mod(180 - i, 360);                                       // 0 new, 90 first quarter, 180 full, 270 last quarter
  return { lit: (1 + Math.cos(r(i))) / 2, phase, age: phase / 360 * 29.530589, waxing: phase < 180 };
}
const MOON_NAMES = [['محاق', 'new moon'], ['هلال متزايد', 'waxing crescent'], ['تربيع أول', 'first quarter'], ['أحدب متزايد', 'waxing gibbous'],
  ['بدر', 'full moon'], ['أحدب متناقص', 'waning gibbous'], ['تربيع أخير', 'last quarter'], ['هلال متناقص', 'waning crescent']];
const moonName = (phase) => MOON_NAMES[Math.floor(mod(phase + 22.5, 360) / 45)];

/* ── where the Solar System is heading: the Sun's velocity around the galaxy (km/s toward the centre, along the
      rotation, up), as a direction in the ecliptic frame. Schönrich et al. 2010 + a 236 km/s circular speed ── */
const V_SUN = [11.1, 236 + 12.24, 7.25];
const GAL = (() => {                                                     // galactic axes in the equatorial frame (J2000)
  const pole = eqToEcl(192.85948, 27.12825), centre = eqToEcl(266.40510, -28.93617);
  const y = [pole[1] * centre[2] - pole[2] * centre[1], pole[2] * centre[0] - pole[0] * centre[2], pole[0] * centre[1] - pole[1] * centre[0]];
  return { x: centre, y, z: pole };
})();
/* a direction on the sky (degrees, J2000) in galactic axes: toward the centre, along the rotation, toward the north pole */
const galDir = (ra, dec) => { const d = eqToEcl(ra, dec); return [dot(d, GAL.x), dot(d, GAL.y), dot(d, GAL.z)]; };
/* the brightest stars of the whole sky: right ascension, declination, magnitude, temperature */
const BRIGHT = [
  [101.287, -16.716, -1.46, 9900], [95.988, -52.696, -0.74, 7400], [219.902, -60.834, -0.27, 5790], [213.915, 19.182, -0.05, 4290], [279.235, 38.784, 0.03, 9600], [79.172, 45.998, 0.08, 4970], [78.634, -8.202, 0.13, 12100], [114.825, 5.225, 0.34, 6530],
  [24.429, -57.237, 0.46, 15000], [88.793, 7.407, 0.50, 3500], [210.956, -60.373, 0.61, 25000], [297.696, 8.868, 0.76, 7700], [186.650, -63.099, 0.76, 24000], [68.980, 16.509, 0.86, 3900], [247.352, -26.432, 0.96, 3570], [201.298, -11.161, 0.97, 25300],
  [116.329, 28.026, 1.14, 4870], [344.413, -29.622, 1.16, 8590], [310.358, 45.280, 1.25, 8500], [191.930, -59.689, 1.25, 27000], [152.093, 11.967, 1.39, 12460], [104.656, -28.972, 1.50, 22900], [113.650, 31.888, 1.58, 10300], [187.791, -57.113, 1.64, 3690],
  [263.402, -37.104, 1.62, 25000], [81.283, 6.350, 1.64, 21800], [81.573, 28.608, 1.65, 13800], [138.300, -69.717, 1.69, 9000], [84.053, -1.202, 1.69, 27000], [332.058, -46.961, 1.74, 13900], [85.190, -1.943, 1.77, 29500], [193.507, 55.960, 1.77, 9000],
  [276.043, -34.385, 1.85, 9960], [51.081, 49.861, 1.79, 6350], [165.932, 61.751, 1.79, 4660], [107.098, -26.393, 1.84, 6390], [206.885, 49.313, 1.86, 16800], [125.629, -59.510, 1.86, 4300], [264.330, -42.998, 1.87, 6800], [89.882, 44.948, 1.90, 9350],
  [252.166, -69.028, 1.91, 4150], [99.428, 16.399, 1.93, 9260], [306.412, -56.735, 1.94, 17700], [131.176, -54.709, 1.96, 9400], [37.955, 89.264, 1.98, 6000], [95.675, -17.956, 1.98, 25000], [141.897, -8.659, 1.98, 4120], [31.793, 23.462, 2.00, 4480],
  [10.897, -17.987, 2.04, 4800], [200.981, 54.925, 2.04, 9000], [283.816, -26.297, 2.05, 18900], [17.433, 35.621, 2.05, 3840], [2.097, 29.091, 2.06, 13000], [86.939, -9.670, 2.09, 26000], [222.676, 74.156, 2.07, 4030], [263.734, 12.560, 2.08, 7880],
  [340.667, -46.885, 2.11, 3480], [47.042, 40.956, 2.12, 13000], [177.265, 14.572, 2.14, 8500], [190.379, -48.960, 2.17, 9980], [305.557, 40.257, 2.23, 6100], [136.999, -43.433, 2.21, 3900], [233.672, 26.715, 2.23, 9700], [10.127, 56.537, 2.24, 4550],
  [269.152, 51.489, 2.24, 3930], [83.002, -0.299, 2.23, 29500], [30.975, 42.330, 2.26, 4500], [2.294, 59.150, 2.28, 7000], [240.083, -22.622, 2.32, 28000], [165.460, 56.382, 2.37, 9400], [326.046, 9.875, 2.39, 4380], [178.458, 53.695, 2.44, 9400],
  [345.944, 28.083, 2.42, 3690], [14.177, 60.717, 2.15, 25000], [346.190, 15.205, 2.49, 9800], [311.553, 33.970, 2.48, 4700], [154.993, 19.842, 2.08, 4470], [168.527, 20.524, 2.56, 8300], [21.454, 60.235, 2.68, 8000], [183.857, 57.033, 3.31, 8600], [28.599, 63.670, 3.35, 15000],
];
const sunCourse = (() => { const v = [0, 1, 2].map((k) => V_SUN[0] * GAL.x[k] + V_SUN[1] * GAL.y[k] + V_SUN[2] * GAL.z[k]), l = len(v); return v.map((c) => c / l); })();
/* how far the Earth is ahead of (+) or behind (−) the Sun along that course, in km */
const earthLead = (jd) => dot(planetPos(2, jd), sunCourse) * AU_KM;

/* ── Time machine: astrometric sky at the centre of a planet, ecliptic J2000 ── */
// Even the longest path takes less than a day. Reserve one day for emission.
// Linear prime meridian angles and signed rates (degrees per day).
// NAIF generic planetary constants pck00011.tpc, BODY*_PM. The reference
// direction is the ascending node on the J2000 equator, not ecliptic +X.
const MERIDIAN = [
  [329.5988,6.1385108],[160.20,-1.4813688],[190.147,360.9856235],
  [176.049863,350.891982443297],[284.95,870.536],[38.90,810.7939024],
  [203.81,-501.1600928],[249.978,541.1397757],[84.176,14.18440]
];
function orientation(i, emissionJD) {
  const [ra,dec] = i === 8 ? [286.13,63.87] : NORTH_POLE[i];
  const [w,rate] = MERIDIAN[i];
  return { axis:eqToEcl(ra,dec), node:eqToEcl(ra+90,0), rate,
    spin:mod(w+rate*(emissionJD-J2000),360)*D2R };
}
const SKY_START = jdOf(Date.UTC(1800, 0, 2)), SKY_END = jdOf(Date.UTC(2049, 11, 31));
// BRIGHT rounds coordinates to 0.001°. Prefer the full motion record on overlap.
const SKY_FIXED = BRIGHT.flatMap(([ra, dec, mag, T], i) => {
  if (STARS.some(s => Math.abs(ra - s.ra) < 0.002 && Math.abs(dec - s.dec) < 0.002)) return [];
  const id = 'bright-' + i, dir = Object.freeze(eqToEcl(ra, dec));
  return [Object.freeze({ id, name: id, ar: '', en: '', mag, T, ly: null, dir })];
});
function skyFrom(observer, jd) {
  if (!Number.isInteger(observer) || observer < 0 || observer > 7) throw new RangeError('Invalid observer');
  if (!Number.isFinite(jd) || jd < SKY_START || jd >= SKY_END + 1) throw new RangeError('Invalid sky date');
  const origin = planetPos(observer, jd), sun = origin.map(v => -v), sunDist = len(sun);
  const bodies = [];
  for (let i = 0; i < 8; i++) {
    if (i === observer) continue;
    // Reception is fixed. Iterate backwards for the planet at emission.
    let light = 0, source, ray, dist;
    for (let n = 0; n < 5; n++) {
      source = planetPos(i, jd - light / DAY_S);
      ray = source.map((v, k) => v - origin[k]);
      dist = len(ray);
      const next = dist * LIGHT_AU_S;
      if (Math.abs(next - light) < 1e-8) { light = next; break; }
      light = next;
    }
    const dir = ray.map(v => v / dist), radius = len(source), sunDir = source.map(v => -v / radius);
    // The target-to-observer vector points opposite the viewing ray.
    const phase = Math.max(0, Math.min(1, (1 - dot(dir, sunDir)) / 2));
    bodies.push({ i, dir, sunDir, dist, light, phase, elong: angle(dir, sun) });
  }
  bodies.push({ i: 8, dir: sun.map(v => v / sunDist), sunDir: null, dist: sunDist,
    light: sunDist * LIGHT_AU_S, phase: 1, elong: 0 });

  // Catalogue directions are already observed at an epoch. Apply proper motion
  // and the current observer's parallax without subtracting stellar light time again.
  const year = 2000 + (jd - J2000) / YEAR_D, originLY = origin.map(v => v * AU_KM / LY_KM);
  const stars = STARS.map(s => {
    const ray = starDir(s, year).map((v, k) => v * s.ly - originLY[k]), d = len(ray);
    return { id: s.id, name: s.en || s.id, ar: s.ar, en: s.en, mag: s.mag, T: s.T, ly: s.ly, dir: ray.map(v => v / d) };
  });
  return { bodies, stars: stars.concat(SKY_FIXED) };
}

/* ── Halley's comet: osculating elements of the 1986 return ── */
const HALLEY = { q: 0.5871, e: 0.96714, I: 162.262, w: 111.332, node: 58.420, T: 2446470.9589, nextPeri: Date.UTC(2061, 6, 28) };
HALLEY.a = HALLEY.q / (1 - HALLEY.e); HALLEY.n = GAUSS_K / Math.pow(HALLEY.a, 1.5);     // rad/day
/* days from perihelion → position in the orbital plane (AU), distance and speed */
function halley(days) {
  const s = orbitState(HALLEY.a, HALLEY.e, HALLEY.n * days, HALLEY.n);
  return { x: s.x, y: s.y, r: s.r, E: s.E, vx: s.vx, vy: s.vy, v: Math.sqrt(GM_SUN * (2 / (s.r * AU_KM) - 1 / (HALLEY.a * AU_KM))) };
}

/* ── S2 around Sagittarius A*: orbit from the GRAVITY Collaboration (2020), distance 8178 pc ── */
const S2 = { aMas: 125.058, e: 0.884649, I: 134.567, w: 66.263, node: 228.171, P: 16.0455, T: 2018.379, Rpc: 8178 };
S2.a = S2.aMas / 1000 * S2.Rpc;                                          // AU: one arcsecond at one parsec is one AU
S2.M = S2.a ** 3 / S2.P ** 2;                                            // Kepler's third law weighs the black hole, in Suns
S2.rs = 2 * GM_SUN * S2.M / (C_KMS * C_KMS) / AU_KM;                     // Schwarzschild radius, AU
S2.peri = S2.a * (1 - S2.e);
S2.precess = 3 * Math.PI * S2.rs / (S2.a * (1 - S2.e * S2.e));           // Schwarzschild precession per orbit (radians)
function s2(yr) {
  const s = orbitState(S2.a, S2.e, TAU * (yr - S2.T) / S2.P, TAU / S2.P), v = Math.hypot(s.vx, s.vy) * AU_KM / (YEAR_D * DAY_S);
  return { x: s.x, y: s.y, r: s.r, v, beta: v / C_KMS };
}

/* ── the life of the Sun: billions of years from now, radius, luminosity and mass (Sun today = 1), surface (K).
      Key points from Schröder & Smith (2008); interpolated in logarithms ── */
const SUN_LIFE = [
  [0, 1, 1, 1, 5772], [1.1, 1.05, 1.1, 1, 5800], [2.55, 1.11, 1.26, 1, 5820], [5.42, 1.37, 1.84, 1, 5751], [6.6, 2.3, 2.7, 1, 4900],
  [7.2, 9.5, 34, 0.99, 4500], [7.5, 40, 400, 0.94, 3800], [7.585, 150, 1600, 0.75, 2950], [7.59, 256, 2730, 0.668, 2602],
];
const EARTH_AU_RSUN = AU_KM / 695700;                                    // one astronomical unit in solar radii: 215
function sunAt(t) {
  const k = SUN_LIFE, n = k.length; if (t <= k[0][0]) return { t, R: 1, L: 1, M: 1, T: 5772 };
  if (t >= k[n - 1][0]) { const e = k[n - 1]; return { t, R: e[1], L: e[2], M: e[3], T: e[4] }; }
  let i = 1; while (t > k[i][0]) i++;
  const p = k[i - 1], q = k[i], f = (t - p[0]) / (q[0] - p[0]), ip = (a, b) => a * Math.pow(b / a, f);
  return { t, R: ip(p[1], q[1]), L: ip(p[2], q[2]), M: ip(p[3], q[3]), T: ip(p[4], q[4]) };
}

/* ── the colour of the sky: sunlight followed through the air of a world (skies.js runs the same sums on the GPU) ──
   Lengths in km; colours as [red, green, blue], near 650, 550 and 450 nm. gas: scattering per km at the ground and scale height;
   dust: extinction per km, scale height, share of light scattered by diffraction, width of its lobe (radians), what the rest keeps
   after absorption, and how much it leans forward; soak: absorption per km, [height, half-width] of its layer or [scale height, 0]. */
const AIR = {
  earth: { R: 6371, top: 90, gas: [5.80e-3, 13.56e-3, 33.1e-3], gasH: 8.0, dust: [4.4e-3, 4.4e-3, 4.4e-3], dustH: 1.2, lobe: [0.20, 0.17, 0.14], share: 0.35, keep: [0.90, 0.90, 0.88], lean: 0.70,
    soak: [0.65e-3, 1.88e-3, 0.085e-3], soakAt: [25, 15], ms: 0.9, eye: 0.002, sun: 0.2666 },
  // Martian dust: grains of about 1.5 micrometres. The lobe of light bent forward by a grain is λ/size wide, so blue stays closest to the Sun
  mars: { R: 3389.5, top: 80, gas: [0.057e-3, 0.111e-3, 0.249e-3], gasH: 11.1, dust: [0.060, 0.060, 0.060], dustH: 11.1, lobe: [0.095, 0.080, 0.064], share: 0.5, keep: [0.94, 0.74, 0.46], lean: 0.62,
    soak: [0, 0, 0], soakAt: [10, 0], ms: 1.3, eye: 0.002, sun: 0.1750 },
  // Neptune above its methane clouds: hydrogen and helium scatter blue, methane soaks up red
  neptune: { R: 24622, top: 180, gas: [4.97e-3, 11.6e-3, 28.4e-3], gasH: 20, dust: [0.9e-3, 0.9e-3, 0.9e-3], dustH: 12, lobe: [0.20, 0.17, 0.14], share: 0.35, keep: [0.95, 0.95, 0.95], lean: 0.6,
    soak: [16e-3, 9e-3, 0.2e-3], soakAt: [10, 0], ms: 1.1, eye: 40, sun: 0.0089 },
};
/* light of the sky (relative to sunlight above the air) seen at elevation el and azimuth az from the Sun, the Sun at elevation sunEl; degrees */
function skyLight(air, sunEl, el, az, n, m) {
  n = n || 40; m = m || 14; const q = air, r0 = q.R + q.eye, rt = q.R + q.top, e = sunEl * D2R, a = el * D2R, z = az * D2R;
  const d = [Math.cos(a) * Math.cos(z), Math.sin(a), Math.cos(a) * Math.sin(z)], s = [Math.cos(e), Math.sin(e), 0], ct = Math.max(-1, Math.min(1, dot(d, s))), th = Math.acos(ct);
  const dens = (h) => [Math.exp(-h / q.gasH), Math.exp(-h / q.dustH), q.soakAt[1] ? Math.max(0, 1 - Math.abs(h - q.soakAt[0]) / q.soakAt[1]) : Math.exp(-h / q.soakAt[0])];
  const out = (r, mu) => -r * mu + Math.sqrt(Math.max(rt * rt - r * r * (1 - mu * mu), 0));      // way out of the air
  const depth = (r, mu) => { const L = out(r, mu), t = [0, 0, 0]; for (let i = 0; i < m; i++) { const u0 = i / m, u1 = (i + 1) / m, x = L * (u0 * u0 + u1 * u1) / 2, dx = L * (u1 * u1 - u0 * u0), D = dens(Math.max(Math.sqrt(r * r + x * x + 2 * r * x * mu) - q.R, 0)); for (let k = 0; k < 3; k++) t[k] += (q.gas[k] * D[0] + q.dust[k] * D[1] + q.soak[k] * D[2]) * dx; } return t; };
  const disc = r0 * r0 * d[1] * d[1] - (r0 * r0 - q.R * q.R), L = d[1] < 0 && disc > 0 ? -r0 * d[1] - Math.sqrt(disc) : out(r0, d[1]);
  const pg = 3 / (16 * Math.PI) * (1 + ct * ct), g = q.lean, hg = (1 - g * g) / (4 * Math.PI * Math.pow(1 + g * g - 2 * g * ct, 1.5));
  const pd = q.lobe.map((w, k) => { const f = (v) => Math.exp(-th * th / (2 * v * v)) / (TAU * v * v); return q.share * (0.6 * f(w) + 0.4 * f(w * 2.2)) + (1 - q.share) * q.keep[k] * hg; }), alb = q.keep.map((v) => q.share + (1 - q.share) * v);
  const c = [0, 0, 0], tv = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const u0 = i / n, u1 = (i + 1) / n, t = L * (u0 * u0 + u1 * u1) / 2, dt = L * (u1 * u1 - u0 * u0), x = d[0] * t, y = r0 + d[1] * t, w = d[2] * t, r = Math.sqrt(x * x + y * y + w * w), h = Math.max(r - q.R, 0), D = dens(h), mu = (x * s[0] + y * s[1]) / r;
    const low = mu < 0 ? r * Math.sqrt(1 - mu * mu) - q.R : 99, sm = (a0, b0) => { const k = Math.max(0, Math.min(1, (low - a0) / (b0 - a0))); return k * k * (3 - 2 * k); }, lit = sm(-1, 3), soft = sm(-25, 15), ts = depth(r, mu);
    for (let k = 0; k < 3; k++) {
      const ext = q.gas[k] * D[0] + q.dust[k] * D[1] + q.soak[k] * D[2], half = tv[k] + ext * dt / 2; tv[k] += ext * dt;
      c[k] += dt * Math.exp(-half) * ((q.gas[k] * D[0] * pg + q.dust[k] * D[1] * pd[k]) * Math.exp(-ts[k]) * lit + q.ms / (4 * Math.PI) * (q.gas[k] * D[0] + q.dust[k] * D[1] * alb[k]) * alb[k] * Math.exp(-0.45 * ts[k]) * soft);
    }
  }
  return c;
}
/* what is left of direct sunlight at the eye */
function sunLight(air, sunEl) {
  const q = air, r = q.R + q.eye, mu = Math.sin(sunEl * D2R), rt = q.R + q.top, L = -r * mu + Math.sqrt(Math.max(rt * rt - r * r * (1 - mu * mu), 0)), m = 60, t = [0, 0, 0];
  for (let i = 0; i < m; i++) { const u0 = i / m, u1 = (i + 1) / m, x = L * (u0 * u0 + u1 * u1) / 2, dx = L * (u1 * u1 - u0 * u0), h = Math.max(Math.sqrt(r * r + x * x + 2 * r * x * mu) - q.R, 0), o = q.soakAt[1] ? Math.max(0, 1 - Math.abs(h - q.soakAt[0]) / q.soakAt[1]) : Math.exp(-h / q.soakAt[0]);
    for (let k = 0; k < 3; k++) t[k] += (q.gas[k] * Math.exp(-h / q.gasH) + q.dust[k] * Math.exp(-h / q.dustH) + q.soak[k] * o) * dx; }
  return t.map((v) => Math.exp(-v));
}

root.OLX_PHYS = { AIR, skyLight, sunLight, D2R, R2D, TAU, AU_KM, C_KMS, LY_KM, LIGHT_AU_S, GM_SUN, YEAR_D, DAY_S, EPS, PRECESSION_YR, J2000, mod, wrap180, angle,
  eclToWorld, eqToEcl, eclLonLat, fromLonLat, jdOf, dateOf, STARS, starById, FIGURES, DIPPER, starDir, starSpace, northPole, poleDir, poleStar,
  keplerE, orbitState, planeToEcl, planetEl, planetPos, planetEllipse, lightEcho, doppler, skyOf, skyFrom, orientation, SKY_START, SKY_END, constellationAt, moon, moonName, V_SUN, sunCourse, earthLead,
  HALLEY, halley, S2, s2, SUN_LIFE, sunAt, EARTH_AU_RSUN, GAL, galDir, BRIGHT };
})(typeof window !== 'undefined' ? window : globalThis);
