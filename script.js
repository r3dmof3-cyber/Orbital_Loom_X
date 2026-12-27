/* ════════════════════════════════════════════════════════════════════════
   ORBITAL LOOM X — Galactic Voyage
   WebGL2 cinematic wallpaper for Lively Wallpaper (Windows)
   · Analytic helical trails evaluated on the GPU (no history buffers → perfectly smooth, any length)
   · One continuous world: the Sun orbits the galactic centre with a vertical wave,
     planets orbit the Sun in the ecliptic (tilted 60.2° to the galactic plane)
   · HDR pipeline + dual-filter bloom + ACES tone-mapping
   ════════════════════════════════════════════════════════════════════════ */
'use strict';
(function () {
const TAU = Math.PI * 2;
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wrapPI = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const URLP = new URLSearchParams(location.search);
const DESK = !!window.OLX_DESKTOP;   // the Lively wallpaper build: lighter defaults (set by tools/build.py)

/* ───────────────────────── settings (mirrors LivelyProperties.json) ───────────────────────── */
const S = {
  language: 2, viewMode: 0, directorInterval: 30, timeSpeed: 1, sunVelocity: 10, trailLength: 1,
  trailStyle: 0, trailColor: 0, orbitModel: 0, planetStyle: 0, planetScale: 1, waveAmplitude: 40, waveCount: 4,
  background: 0, quality: 1, renderScale: 1, fpsLimit: DESK ? 0 : 1, bloom: 1, exposure: 1, sunGlow: 1, cinematicFx: true,
  showLabels: true, showDropLines: true, showExtinctions: true, showGalaxyGrid: true, heliosphere: 0,
  hudLayout: 0, hudOpacity: 0.9, showClock: true, accent: '#64D2FF', audioReactive: true, mouseParallax: true, directorStories: true, autoPerf: true, resolution: 0, photoMaps: true, showBelt: true, showMoons: true, atmospheres: true, toneMap: 0, starDensity: 45, weather: true,
  directorShuffle: false, journeyMode: 0, journeySeed: 2026, chapterLength: 15,
};

/* ───────────────────────── world constants ───────────────────────── */
const RG = 600;                 // galactocentric radius of the Sun (world units)
const TILT = 60.2 * Math.PI / 180;
// The ecliptic north pole points 30° above the galactic plane (galactic latitude +29.8°) and almost along the Sun's motion, so
// the side of the ecliptic that rises above the disc is the one that trails: e2 = up·sin 60.2° − forward·cos 60.2°
const COS_T = -Math.cos(TILT), SIN_T = Math.sin(TILT);
const THETA0 = 1.75;            // initial galactic longitude of the Sun
const PATTERN = 0.82;           // spiral-pattern speed relative to the Sun
const RS = 8;                   // Sgr A* Schwarzschild radius (world units, exaggerated)
const GAL_YEAR_MYR = 230;

const PLANETS = [
  { key: 'mercury', ar: 'عطارد',  en: 'Mercury', R: 3.0,  P: 0.2408, size: 0.30, col: [0.80, 0.76, 0.72], hAr: 'دورة كل 88 يوماً',   hEn: 'Orbits every 88 days',    obl: 0.03, spin: 0.10 },
  { key: 'venus',   ar: 'الزهرة', en: 'Venus',   R: 4.3,  P: 0.6152, size: 0.52, col: [1.00, 0.78, 0.42], hAr: 'دورة كل 225 يوماً',  hEn: 'Orbits every 225 days',   obl: 177,  spin: -0.05 },
  { key: 'earth',   ar: 'الأرض',  en: 'Earth',   R: 5.7,  P: 1.0,    size: 0.55, col: [0.30, 0.62, 1.00], hAr: 'دورة كل 365 يوماً',  hEn: 'Orbits every 365 days',   obl: 23.4, spin: 0.30 },
  { key: 'mars',    ar: 'المريخ', en: 'Mars',    R: 7.3,  P: 1.881,  size: 0.40, col: [1.00, 0.38, 0.22], hAr: 'دورة كل 687 يوماً',  hEn: 'Orbits every 687 days',   obl: 25.2, spin: 0.29 },
  { key: 'jupiter', ar: 'المشتري',en: 'Jupiter', R: 11.2, P: 11.86,  size: 1.25, col: [1.00, 0.68, 0.40], hAr: 'دورة كل 11.9 سنة',   hEn: 'Orbits every 11.9 years', obl: 3.1,  spin: 0.55 },
  { key: 'saturn',  ar: 'زحل',    en: 'Saturn',  R: 14.8, P: 29.46,  size: 1.05, col: [0.98, 0.86, 0.56], hAr: 'دورة كل 29.5 سنة',   hEn: 'Orbits every 29.5 years', obl: 26.7, spin: 0.50, ring: 2.36 },
  { key: 'uranus',  ar: 'أورانوس',en: 'Uranus',  R: 18.4, P: 84.0,   size: 0.78, col: [0.48, 0.95, 0.95], hAr: 'دورة كل 84 سنة',     hEn: 'Orbits every 84 years',   obl: 97.8, spin: -0.32, ring: 2.1 },
  { key: 'neptune', ar: 'نبتون',  en: 'Neptune', R: 21.8, P: 164.8,  size: 0.76, col: [0.36, 0.52, 1.00], hAr: 'دورة كل 165 سنة',    hEn: 'Orbits every 165 years',  obl: 28.3, spin: 0.36 },
];
const SUN_R = 1.7;

const EVENTS = [
  { myr: 443, ar: 'انقراض الأوردوفيشي', en: 'End-Ordovician extinction' },
  { myr: 372, ar: 'انقراض الديفوني المتأخر', en: 'Late Devonian extinction' },
  { myr: 252, ar: 'الموت العظيم (البرمي)', en: 'Great Dying (End-Permian)' },
  { myr: 201, ar: 'انقراض نهاية الترياسي', en: 'End-Triassic extinction' },
  { myr: 66,  ar: 'انقراض الديناصورات', en: 'K–Pg (dinosaurs)' },
];

/* frame: m = co-moving with the Sun's orbit, w = world, f = spacetime fabric plane */
const SHOTS = [
  null,
  { id: 'vortex',  tc: 0,    frame: 'm', yaw: 2.28, pitch: 0.56, dist: 57,   rate: 0.30, trail: 7,   gain: 1.0,  drift: 0.16, helio: 0, fabric: 0, grid: 0, ext: 0 },
  { id: 'side',    tc: 0,    frame: 'm', yaw: 1.42, pitch: 0.10, dist: 108,  rate: 0.38, trail: 15,  gain: 0.9,  drift: 0.10, helio: 0, fabric: 0, grid: 0, ext: 0 },
  { id: 'galaxy',  tc: 0.36, frame: 'm', yaw: 0.85, pitch: 0.50, dist: 2350, rate: 3.2,  trail: 140, gain: 0.24, drift: 0.12, helio: 0, fabric: 0, grid: 1, ext: 1 },
  { id: 'bh',      tc: 1,    frame: 'w', yaw: 0.30, pitch: 0.15, dist: 300,  rate: 0.9,  trail: 60,  gain: 0.5,  drift: 0.35, helio: 0, fabric: 0, grid: 0.5, ext: 0 },
  { id: 'helio',   tc: 0,    frame: 'm', yaw: 2.05, pitch: 0.30, dist: 330,  rate: 0.32, trail: 14,  gain: 0.45,  drift: 0.18, helio: 1, fabric: 0, grid: 0, ext: 0 },
  { id: 'fabric',  tc: 0,    frame: 'f', yaw: 0.50, pitch: 0.78, dist: 104,  rate: 0.22, trail: 3,   gain: 0.0,  drift: 0.20, helio: 0, fabric: 1, grid: 0, ext: 0 },
  { id: 'free',    tc: 0,    frame: 'm', yaw: 0.90, pitch: 0.35, dist: 90,   rate: 0.35, trail: 10,  gain: 1.0,  drift: 0.0,  helio: 0, fabric: 0, grid: 0, ext: 0 },
  /* deep-sky stories: drawn by stories.js in their own space centred on the origin */
  { id: 'pulsar',   story: 'pulsar',   tc: 1, frame: 'w', yaw: 0.6, pitch: 0.24, dist: 120, rate: 0.3, trail: 7, gain: 0, drift: 0.25, helio: 0, fabric: 0, grid: 0, ext: 0 },
  { id: 'trappist', story: 'trappist', tc: 1, frame: 'w', yaw: 0.4, pitch: 0.52, dist: 78,  rate: 0.3, trail: 7, gain: 0, drift: 0.20, helio: 0, fabric: 0, grid: 0, ext: 0 },
  { id: 'kilonova', story: 'kilonova', tc: 1, frame: 'w', yaw: 0.5, pitch: 0.62, dist: 100, rate: 0.3, trail: 7, gain: 0, drift: 0.20, helio: 0, fabric: 0, grid: 0, ext: 0 },
  { id: 'threebody',story: 'threebody',tc: 1, frame: 'w', yaw: 0.3, pitch: 0.78, dist: 112, rate: 0.3, trail: 7, gain: 0, drift: 0.18, helio: 0, fabric: 0, grid: 0, ext: 0 },
  { id: 'ton618',   story: 'ton618',   tc: 1, frame: 'w', yaw: 1.5708, pitch: 0.10, dist: 560, rate: 0.3, trail: 7, gain: 0, drift: 0.10, still: 1, helio: 0, fabric: 0, grid: 0, ext: 0 },
  { id: 'symphony', story: 'symphony', tc: 1, frame: 'w', yaw: 0.35, pitch: 0.40, dist: 230, rate: 0.3, trail: 7, gain: 0, drift: 0.30, helio: 0, fabric: 0, grid: 0, ext: 0 },
  { id: 'sizes',    story: 'sizes',    tc: 1, frame: 'w', yaw: 1.5708, pitch: 0.06, dist: 1,  rate: 0.3, trail: 7, gain: 0, drift: 0.05, still: 1, helio: 0, fabric: 0, grid: 0, ext: 0 },
  { id: 'skies',    story: 'skies',    tc: 1, frame: 'w', yaw: 0.9, pitch: 0.12, dist: 44, rate: 0.3, trail: 7, gain: 0, drift: 0.04, still: 1, helio: 0, fabric: 0, grid: 0, ext: 0 },
  { id: 'odyssey',  story: 'odyssey',  tc: 1, frame: 'w', yaw: 0.9, pitch: 0.16, dist: 44, rate: 0.3, trail: 7, gain: 0, drift: 0.04, still: 1, helio: 0, fabric: 0, grid: 0, ext: 0 },
  /* questions, told in short chapters (shorts.js and films.js): each one moves its own camera */
  ...['polestar', 'vortexmyth', 'nosun', 'comet', 'samestars', 's2', 'sundeath', 'timemachine', 'andromeda', 'tonight']
    .map((id) => ({ id, story: id, tc: 1, frame: 'w', yaw: 0.6, pitch: 0.3, dist: 60, rate: 0.3, trail: 7, gain: 0, drift: 0, still: 1, helio: 0, fabric: 0, grid: 0, ext: 0 })),
];
const DIRECTOR_SOLAR = [1, 2, 5, 3, 4, 3, 6];
const DIRECTOR_ALL = [1, 26, 2, 17, 8, 5, 19, 3, 25, 9, 4, 22, 15, 10, 18, 6, 16, 20, 12, 3, 21, 11, 14, 23, 13, 24];
/* the three shelves of the scene list */
const TAB_FROM = [0, 8, 17], tabOf = (i) => (i >= TAB_FROM[2] ? 2 : i >= TAB_FROM[1] ? 1 : 0);
/* the director's running order; shuffled (never the same shot twice in a row) when the viewer asks for it */
function shuffled(base) {
  const a = base.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  for (let i = 1; i < a.length; i++) if (a[i] === a[i - 1]) { const j = (i + 1) % a.length; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const directorBase = () => { const b = S.directorStories ? DIRECTOR_ALL : DIRECTOR_SOLAR; return S.directorShuffle ? shuffled(b) : b; };
let DIRECTOR_ORDER = DIRECTOR_ALL;
const storyOf = (i) => (SHOTS[i] && SHOTS[i].story) || null;

/* ───────────────────────── i18n ───────────────────────── */
const T = {
  ar: {
    subtitle: 'رحلة المجموعة الشمسية عبر مجرة درب التبانة',
    modes: ['المخرج السينمائي', 'جريان الشمس', 'المنظور الجانبي', 'الرحلة المجرية', 'قلب المجرة', 'الغلاف الشمسي', 'نسيج الزمكان', 'الكاميرا الحرة', 'النجم الطارق (النابض)', 'ترابيست-1', 'كيلونوفا', 'ثلاثة ثقوب سوداء', 'العملاق TON 618', 'السيمفونية الكونية', 'الأحجام الحقيقية', 'سماوات العوالم', 'رحلة لا تتكرر',
      'نجم الشمال', 'خرافة الدوامة', 'لو اختفت الشمس', 'موعد مع هالي', 'سر ثبات النجوم', 'ميزان الثقب الأسود', 'مصير الشمس', 'السماء آلة زمن', 'لقاء أندروميدا', 'كواكب الليلة'],
    tabs: ['الرحلة', 'قصص كونية', 'سؤال وجواب'],
    shots: {
      vortex: ['جريان الشمس', '﴿وَالشَّمْسُ تَجْرِي لِمُسْتَقَرٍّ لَّهَا﴾ [يس: 38]. تندفع الشمس بنحو 230 كم/ث حول مركز المجرة، فترسم الكواكب حولها لوالب ممتدة بدلاً من دوائر مغلقة.'],
      side: ['المنظور الجانبي', 'يميل مستوى مدارات الكواكب نحو 60° عن قرص المجرة، فيرسم كل كوكب لولباً يتسع كلما ابتعد عن الشمس وأبطأ في دورانه.'],
      galaxy: ['الرحلة المجرية', 'دورة كاملة حول درب التبانة تستغرق قرابة 230 مليون سنة، وتتمايل الشمس خلالها صعوداً وهبوطاً عبر قرص المجرة.'],
      bh: ['الرامي A*\u200e — قلب المجرة', 'ثقب أسود هائل كتلته نحو 4.3 مليون شمس، يلوي مسار الضوء حتى يظهر الجزء الخلفي من قرصه ملتفاً فوقه وتحته.'],
      helio: ['فقاعة الغلاف الشمسي', 'تنفخ الرياح الشمسية فقاعة واقية تشقّ الوسط بين النجمي كمقدمة سفينة، تاركةً خلفها ذيلاً طويلاً.'],
      fabric: ['نسيج الزمكان', 'تمثيل توضيحي: كتلة الشمس تحني الزمكان فتصنع بئراً عميقة، والكواكب في سقوط حرّ دائم حولها — وهذا هو المدار.'],
      free: ['الكاميرا الحرة', 'اسحب للتدوير • العجلة للتقريب • انقر على كوكب لتتبّعه • نقرتان لإعادة الضبط'],
      pulsar: ['النجم الطارق — النجم النابض', 'لبّ نجمٍ منهار بحجم مدينة وكتلة تفوق الشمس، يدور حول نفسه مرات عديدة في الثانية، وتمسح حزمتاه الفضاء كمنارة؛ فيصلنا منه طَرْقٌ منتظم تضاهي دقته الساعات الذرية.'],
      trappist: ['ترابيست-1 — سبعة عوالم', 'على بعد 40 سنة ضوئية فقط، قزم أحمر صغير تدور حوله سبعة كواكب بحجم الأرض، كلها أقرب إليه من عطارد إلى شمسنا، وثلاثة منها في المنطقة الصالحة للحياة.'],
      kilonova: ['كيلونوفا — مصنع الذهب', 'نجمان نيوترونيان يدور كلٌّ منهما حول الآخر، وتحمل أمواج الجاذبية طاقتهما بعيداً فيقتربان ويتسارعان حتى يندمجا في انفجار يصنع الذهب والبلاتين.'],
      threebody: ['ثلاثة ثقوب سوداء — مسألة الأجسام الثلاثة', 'جسمان يدوران في مدار منتظم، فإذا أُضيف إليهما جسم ثالث صارت الحركة فوضوية يستحيل التنبؤ بها على المدى البعيد، وكثيراً ما تنتهي بقذف أحدها بعيداً.'],
      ton618: ['TON 618 — عملاق الثقوب السوداء', 'ثقب أسود كتلته نحو 66 مليار شمس. أفق حدثه يتسع لمجموعتنا الشمسية أكثر من أربعين مرة؛ مدار نبتون كله يبدو نقطة صغيرة أمامه.'],
      symphony: ['السيمفونية الكونية', 'أعنف ظواهر الكون في مشهد واحد: ثقب أسود يلوي الضوء في القلب، ونجم طارق تمسح حزمتاه الفضاء، ونجمان نيوترونيان يقتربان حتى يندمجا فيرسلان أمواج الجاذبية عبر نسيج الزمكان، وعوالم تدور على حافة هذا كله.'],
      skies: ['سماوات العوالم', 'أربعة أغلفة جوية عن قرب، نراقب كلاً منها والشمس تغيب خلفه: زرقة هواء الأرض، وغبار المريخ الرقيق، وسحب الزهرة الخانقة، ورياح نبتون الزرقاء.'],
      odyssey: ['رحلة لا تتكرر', 'في كل مرة يُبنى نظام نجمي جديد من قوانين الفيزياء: نجم ومنطقة صالحة للحياة وكواكب تدور وفق قانون كبلر، ثم نزور أجمل عوالمه.'],
      polestar: ['نجم الشمال', 'محور الأرض يترنّح كالبلبل، فيتبدّل نجم الشمال كل بضعة آلاف سنة.'],
      vortexmyth: ['خرافة الدوامة', 'أين تقع الكواكب حقًا والشمس تسير بها حول المجرة؟'],
      nosun: ['لو اختفت الشمس', 'الضوء والجاذبية يحملان الخبر إلى الكواكب بالسرعة نفسها.'],
      comet: ['موعد مع هالي', 'مدار مذنب هالي وذيلاه، وموعد عودته في 28 يوليو 2061.'],
      samestars: ['سر ثبات النجوم', 'بنات نعش بأبعادها الحقيقية، ومئة ألف سنة من حركتها.'],
      s2: ['ميزان الثقب الأسود', 'مدار النجم S2 يكشف كتلة ما لا يُرى في قلب المجرة.'],
      sundeath: ['مصير الشمس', 'من يومنا هذا إلى العملاق الأحمر ثم جمرة بحجم الأرض.'],
      timemachine: ['السماء آلة زمن', 'كلما نظرت أبعد رأيت أقدم: من ثانية إلى 13 مليار سنة.'],
      andromeda: ['لقاء أندروميدا', 'محاكاة للقاء مجرتنا بأندروميدا، واحتمال حدوثه نحو النصف.'],
      tonight: ['كواكب الليلة', 'المواقع الحقيقية للكواكب والقمر في تاريخ اليوم.'],
      sizes: ['الأحجام الحقيقية', 'الكواكب والشمس بمقياس واحد: من عطارد الصغير إلى المشتري الذي يتسع لأكثر من 1300 أرض، ثم الشمس التي تتسع لنحو 1.3 مليون أرض.'],
      follow: ['تتبّع', 'تتبع الكاميرا الآن هذا الكوكب في مساره اللولبي — انقر في الفراغ أو اضغط Esc للعودة.'],
    },
    tele: 'قياسات الرحلة', speed: 'سرعة الشمس المدارية', height: 'الارتفاع عن قرص المجرة', gtime: 'الزمن المنقضي من الرحلة',
    dist: 'المسافة المقطوعة', lon: 'الزاوية على المدار المجري', moved: 'مسافتك منذ التشغيل',
    ly: 'سنة ضوئية', kly: 'ألف س.ض', myr: 'مليون سنة', north: 'شمال', south: 'جنوب',
    sun: 'الشمس', sunD: '≈ 230 كم/ث حول المجرة', solar: 'المجموعة الشمسية', bh: 'الرامي A*\u200e', bhD: '4.3 مليون كتلة شمسية',
    dir: 'اتجاه حركة الشمس', today: 'الحاضر', todayD: 'نحن هنا', ago: (n) => `قبل ${n} مليون سنة`,
    toastPause: 'إيقاف الزمن', toastPlay: 'استئناف الزمن', toastHud: 'الواجهة', toastFollow: 'تتبع: ',
    days: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
    months: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  },
  en: {
    subtitle: 'The Solar System’s voyage through the Milky Way',
    modes: ['Cinematic Director', 'The Sun’s Course', 'Side Profile', 'Galactic Voyage', 'Sagittarius A*', 'Heliosphere', 'Spacetime Fabric', 'Free Camera', 'Pulsar (Al-Tariq)', 'TRAPPIST-1', 'Kilonova', 'Three Black Holes', 'Giant TON 618', 'Cosmic Symphony', 'True to Scale', 'Skies of Other Worlds', 'Endless Odyssey',
      'The North Star', 'The Vortex Myth', 'If the Sun Vanished', 'A Date with Halley', 'Why the Stars Stay Put', 'Weighing a Black Hole', 'The Fate of the Sun', 'The Sky Is a Time Machine', 'Meeting Andromeda', 'Planets Tonight'],
    tabs: ['Voyage', 'Stories', 'Questions'],
    shots: {
      vortex: ['The Sun’s Course', 'The Sun is never still: racing ~230 km/s around the galactic centre, it drags every planet into a stretched helix instead of a closed loop.'],
      side: ['Side Profile', 'The planets’ orbital plane is tilted ~60° to the galactic disc, so each world traces a helix that widens with distance and slower orbits.'],
      galaxy: ['Galactic Voyage', 'One lap around the Milky Way takes ~230 million years, while the Sun bobs up and down through the galactic disc.'],
      bh: ['Sagittarius A*', 'A supermassive black hole (~4.3 million suns) bends light so strongly that the far side of its accretion disc arcs over and under it.'],
      helio: ['The Heliosphere', 'The solar wind inflates a protective bubble that ploughs through the interstellar medium like a bow, trailing a long heliotail.'],
      fabric: ['Spacetime Fabric', 'An illustrative embedding: the Sun’s mass curves spacetime into a deep well — the planets are in endless free fall around it. That is an orbit.'],
      free: ['Free Camera', 'Drag to orbit • Wheel to zoom • Click a planet to follow • Double-click to reset'],
      pulsar: ['Pulsar — the knocking star', 'The collapsed core of a dead star: city-sized, heavier than the Sun, spinning many times a second. Its twin beams sweep space like a lighthouse, giving a beat that rivals atomic clocks.'],
      trappist: ['TRAPPIST-1 — seven worlds', 'Just 40 light-years away, a tiny red dwarf hosts seven Earth-size planets. All orbit closer than Mercury does to our Sun, and three sit in the habitable zone.'],
      kilonova: ['Kilonova — the gold factory', 'Two neutron stars circle each other. Gravitational waves carry their energy away, so they spiral in faster and faster until they merge in a blast that forges gold and platinum.'],
      threebody: ['Three black holes — the three-body problem', 'Two bodies waltz in a regular orbit. Add a third and the motion turns chaotic and unpredictable in the long run, often ending with one of the three flung away.'],
      ton618: ['TON 618 — the giant', 'A black hole of about 66 billion Suns. Its event horizon could hold our Solar System more than forty times over; Neptune’s whole orbit is a small dot in front of it.'],
      symphony: ['Cosmic Symphony', 'The cosmos at its most extreme, in one scene: a black hole bending light at the centre, a pulsar sweeping space with its beams, two neutron stars spiralling into a merger that ripples spacetime with gravitational waves, and worlds circling at the edge of it all.'],
      skies: ['Skies of Other Worlds', 'Four atmospheres up close, each watched as its sun sinks behind it: Earth’s blue air, Mars’s thin dust, Venus’s scorching blanket and Neptune’s methane-blue winds.'],
      odyssey: ['Endless Odyssey', 'Each time a new star system is built from the laws of physics: a star, its habitable zone and planets that obey Kepler, and then we visit its most striking worlds.'],
      polestar: ['The North Star', 'The Earth’s axis wobbles like a top, so the North Star changes every few thousand years.'],
      vortexmyth: ['The Vortex Myth', 'Where the planets really are while the Sun carries them around the galaxy.'],
      nosun: ['If the Sun Vanished', 'Light and gravity carry the news to the planets at the same speed.'],
      comet: ['A Date with Halley', 'The orbit of Halley’s Comet, its two tails, and its return on 28 July 2061.'],
      samestars: ['Why the Stars Stay Put', 'The Big Dipper at its true distances, and 100,000 years of its motion.'],
      s2: ['Weighing a Black Hole', 'The orbit of the star S2 reveals the mass of what cannot be seen.'],
      sundeath: ['The Fate of the Sun', 'From today to a red giant, and then an ember the size of the Earth.'],
      timemachine: ['The Sky Is a Time Machine', 'The farther you look, the older the light: from one second to 13 billion years.'],
      andromeda: ['Meeting Andromeda', 'A simulation of our galaxy meeting Andromeda, and why it is about a coin toss.'],
      tonight: ['Planets Tonight', 'The real positions of the planets and the Moon on today’s date.'],
      sizes: ['True to Scale', 'The planets and the Sun on one scale: from little Mercury to Jupiter, which could hold more than 1,300 Earths, and then the Sun, which could hold 1.3 million.'],
      follow: ['Following', 'The camera now rides this planet along its helix — click empty space or press Esc to return.'],
    },
    tele: 'Voyage telemetry', speed: 'Solar orbital speed', height: 'Height above disc', gtime: 'Galactic time elapsed',
    dist: 'Distance travelled', lon: 'Galactic angle', moved: 'Your distance since start',
    ly: 'ly', kly: 'k ly', myr: 'Myr', north: 'N', south: 'S',
    sun: 'Sun', sunD: '≈ 230 km/s around the galaxy', solar: 'Solar System', bh: 'Sagittarius A*', bhD: '4.3 million solar masses',
    dir: 'Direction of Sun’s motion', today: 'Present day', todayD: 'You are here', ago: (n) => `${n} Myr ago`,
    toastPause: 'Time paused', toastPlay: 'Time resumed', toastHud: 'HUD', toastFollow: 'Following: ',
    days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  },
};
const L = () => (S.language === 1 ? T.en : T.ar);
const bi = () => S.language === 2;

/* ───────────────────────── WebGL setup ───────────────────────── */
const canvas = $('gl');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: URLP.has('capture') });
if (!gl) { $('fallback').hidden = false; $('hud').style.display = 'none'; return; }
/* rough GPU class from the renderer string: 0 integrated / mobile, 1 mid, 2 discrete high-end */
// (asked before any shader is queued: the answer is a round trip to the GPU process and would wait behind the builds)
const GPU_NAME = (() => { try { const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; } catch (e) { return ''; } })();
const GPU_TIER = /RTX|GTX 1[06-9]|GTX [2-9]|RX [5-9]\d{3}|Radeon Pro|Arc\(TM\) A|Apple M\d/i.test(GPU_NAME) ? 2 : /Intel.*(HD|UHD)|Mali|Adreno|PowerVR|SwiftShader|llvmpipe|Basic Render/i.test(GPU_NAME) ? 0 : 1;
const KHR_PAR = gl.getExtension('KHR_parallel_shader_compile');   // lets the driver build programs in the background
const HAS_FLOAT = !!gl.getExtension('EXT_color_buffer_float');
const HDR_FMT = HAS_FLOAT ? { internal: gl.RGBA16F, type: gl.HALF_FLOAT } : { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE };

/* a phone: a small screen worked by a finger. It gets lighter pictures and builds, which cannot be told apart at that size */
const PHONE = !DESK && !!window.matchMedia && matchMedia('(pointer: coarse)').matches && Math.min(screen.width || 9999, screen.height || 9999) < 600;

/* Programs are linked first and inspected later, so a driver that builds in parallel can do so. A program that a story will need
   can be started ahead of time (prebuild); asking for it later finds it finished instead of holding up the picture. */
const early = new Map();
let onlyStart = false;
function startProgram(vs, fs) {
  const p = gl.createProgram(), a = gl.createShader(gl.VERTEX_SHADER), b = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(a, vs); gl.compileShader(a); gl.shaderSource(b, fs); gl.compileShader(b);
  gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
  return { p, a, b };
}
function finishProgram({ p, a, b }) {
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const log = [gl.getShaderInfoLog(a), gl.getShaderInfoLog(b), gl.getProgramInfoLog(p)].join('\n'); console.error(log); throw new Error('Shader build failed: ' + log); }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace(/\[0\]$/, '')] = { loc: gl.getUniformLocation(p, info.name), type: info.type, size: info.size }; }
  gl.deleteShader(a); gl.deleteShader(b);
  return { p, u };
}
const programs = (list) => list.map(([vs, fs]) => startProgram(vs, fs)).map(finishProgram);
function program(vs, fs) {
  const k = vs + '\0' + fs, job = early.get(k);
  if (onlyStart) { if (!job) early.set(k, startProgram(vs, fs)); return null; }
  early.delete(k); return finishProgram(job || startProgram(vs, fs));
}
const waiting = [];                                      // builders of the stories' programs, started one at a time once the opening is over
const prebuild = (make) => waiting.push(make);
let nextEarly = 0;
function startEarly(now) {
  if (!waiting.length || !KHR_PAR || now < nextEarly || liteJobs) return;
  nextEarly = now + 220; onlyStart = true; try { waiting.shift()(); } finally { onlyStart = false; }
}
function use(prog, vals) {
  gl.useProgram(prog.p);
  for (const k in vals) {
    const u = prog.u[k]; if (!u) continue;
    const v = vals[k];
    switch (u.type) {
      case gl.FLOAT: u.size > 1 ? gl.uniform1fv(u.loc, v) : gl.uniform1f(u.loc, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break;
      case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.loc, false, v); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, v); break;
      default: gl.uniform1i(u.loc, v);
    }
  }
}

const SH = window.SH;
const P = {}, FIXED = {
  sky: [SH.VS_FULL, SH.FS_SKY],
  skyStars: [SH.VS_SKYSTARS, SH.FS_POINT],
  galaxy: [SH.VS_GALAXY, SH.FS_GALAXY],
  bh: [SH.VS_FULL, SH.FS_BH],
  belt: [SH.VS_BELT, SH.FS_BELT],
  corona: [SH.VS_BILL, SH.FS_CORONA],
  ring: [SH.VS_RING, SH.FS_RING],
  trail: [SH.VS_TRAIL, SH.FS_TRAIL],
  drop: [SH.VS_DROP, SH.FS_DROP],
  plane: [SH.VS_PLANE, SH.FS_PLANE],
  helio: [SH.VS_HELIO, SH.FS_HELIO],
  ism: [SH.VS_ISM, SH.FS_ISM],
  fabric: [SH.VS_FABRIC, SH.FS_FABRIC],
  pre: [SH.VS_FULL, SH.FS_PRE],
  down: [SH.VS_FULL, SH.FS_DOWN],
  up: [SH.VS_FULL, SH.FS_UP],
  comp: [SH.VS_COMP, SH.FS_COMP],
};
{ const names = Object.keys(FIXED); programs(names.map((k) => FIXED[k])).forEach((q, i) => { P[names[i]] = q; }); }
/* the deep-sky painter is slow to build on a first visit: where the driver can, it builds in the background and the
   sky is painted once it is ready (see nebula below) */
// one build per layer (deep sky, Milky Way band), and the octave loops take their count from a uniform
const nebSrc = (part) => SH.FS_NEBGEN.replace('#define PI', '#define NEB_PART ' + part + '\nuniform int uFbmOct;\n#define FBM_OCT uFbmOct\n#define PI');
let nebJobs = null;
P.nebgen = null;
if (KHR_PAR) nebJobs = [0, 1].map((k) => startProgram(SH.VS_FULL, nebSrc(k)));
else P.nebgen = [0, 1].map((k) => program(SH.VS_FULL, nebSrc(k)));
function nebReady() {
  if (P.nebgen) return true;
  if (!nebJobs || nebJobs.some((j) => !gl.getProgramParameter(j.p, KHR_PAR.COMPLETION_STATUS_KHR))) return false;
  try { P.nebgen = nebJobs.map((j) => finishProgram(j)); } catch (e) { console.warn(e); }
  nebJobs = null; return !!P.nebgen;
}
/* planet bodies: one program per type. A light build is ready at once; the detailed build (8-octave noise, craters,
   relief) takes the driver several seconds the first time, so it is compiled in the background and swapped in when done. */
const BODY_TYPES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];   // 9 = a generated world, painted from its own baked maps
// light builds read the noise octave count from a uniform, so the Direct3D compiler keeps the loop instead of unrolling it
const bodySrc = (t, lite) => SH.FS_BODY.replace('#define PI', '#define BT ' + t + (lite ? '\n#define LITE 1\nuniform int uFbmOct;\n#define FBM_OCT uFbmOct' : '') + '\n#define PI');
/* On a first visit (empty shader cache) even the light builds take Direct3D ~15 s. Where the driver compiles in the
   background they are started here and picked up when ready; a plain lit sphere stands in for each body until then. */
let liteJobs = null, liteNext = 0, liteWait = 3;
const LITE_ORDER = [8, 2, 4, 5, 3, 1, 0, 6, 7, 9];   // the Sun and the bright planets first, generated worlds last
if (KHR_PAR) {
  P.bodyMin = program(SH.VS_BILL, SH.FS_BODY_MIN);
  liteJobs = BODY_TYPES.map(() => null);
  P.bodyT = BODY_TYPES.map(() => null);
  P.body = P.bodyMin;
} else {
  P.bodyT = programs(BODY_TYPES.map((t) => [SH.VS_BILL, bodySrc(t, true)]));
  P.body = P.bodyT[2];
}
let fullJobs = null;
function upgradeBodies() {
  if (liteJobs) {
    // one new build per frame: the driver prepares each on its main thread, and a burst of them froze the screen
    if (liteWait > 0) { liteWait--; return; }
    if (liteNext < LITE_ORDER.length) { const t = LITE_ORDER[liteNext++]; liteJobs[t] = startProgram(SH.VS_BILL, bodySrc(t, true)); return; }
    let left = 0;
    liteJobs.forEach((j, t) => {
      if (!j) return;
      if (!gl.getProgramParameter(j.p, KHR_PAR.COMPLETION_STATUS_KHR)) { left++; return; }
      try { P.bodyT[t] = finishProgram(j); } catch (e) { console.warn(e); }
      liteJobs[t] = null;
    });
    if (left) return;          // the detailed builds start once every light one is in
    liteJobs = null; P.body = P.bodyT[2] || P.bodyMin;
  }
  if (fullJobs === 'done' || PHONE || S.quality === 0 || (!KHR_PAR && S.quality < 2)) return;
  if (!fullJobs) { fullJobs = BODY_TYPES.map(() => null); fullJobs.next = 0; }
  if (fullJobs.next < LITE_ORDER.length) { const t = LITE_ORDER[fullJobs.next++]; fullJobs[t] = startProgram(SH.VS_BILL, bodySrc(t, false)); return; }
  let left = 0;
  fullJobs.forEach((j, t) => {
    if (!j) return;
    if (KHR_PAR && !gl.getProgramParameter(j.p, KHR_PAR.COMPLETION_STATUS_KHR)) { left++; return; }
    try { P.bodyT[t] = finishProgram(j); } catch (e) { console.warn(e); }
    fullJobs[t] = null;
  });
  if (!left) fullJobs = 'done';
}
const emptyVAO = gl.createVertexArray();

/* deterministic RNG */
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function makeGauss(rnd) { return () => { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * rnd()); }; }

function makeVAO(attribs) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  attribs.forEach(([loc, data, size]) => {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  });
  gl.bindVertexArray(null);
  return vao;
}

/* ── background stars: a luminosity function N(>F) ~ F^-1.2 (many faint, few bright), blackbody colours, more of them
      along the band; the few brightest ("heroes") come first in the buffer and carry diffraction spikes ── */
function blackbody(T) {    // approximate colour of a blackbody, normalised to its brightest channel, linear
  const t = T / 100;
  let r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
  let g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
  let b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  r = clamp(r, 0, 255); g = clamp(g, 0, 255); b = clamp(b, 0, 255);
  const m = Math.max(r, g, b);
  return [Math.pow(r / m, 2.2), Math.pow(g / m, 2.2), Math.pow(b / m, 2.2)];
}
const sky = (() => {
  /* the brightest stars are the real ones, where they stand around the Sun: Orion, the Big Dipper and the Southern Cross are there
     to be found. Galactic axes in this scene: toward the centre is -r, along the rotation is t, the north pole is +y */
  const real = window.OLX_PHYS ? window.OLX_PHYS.BRIGHT : [], HEROES = real.length ? 8 : 6, N = DESK ? 7000 : 12000, rnd = mulberry32(77), ct0 = Math.cos(THETA0), st0 = Math.sin(THETA0);
  const dir = new Float32Array(N * 3), col = new Float32Array(N * 3), par = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const hero = i < HEROES;
    if (i < real.length) {
      const [ra, dec, V, T] = real[i], g = window.OLX_PHYS.galDir(ra, dec);
      dir.set([-ct0 * g[0] - st0 * g[1], g[2], -st0 * g[0] + ct0 * g[1]], i * 3);
      col.set(blackbody(T), i * 3); par.set([Math.min(13 * Math.pow(10, -0.4 * (V - 1)), 46), rnd(), hero ? 1 : 0], i * 3);
      continue;
    }
    let z;
    if (rnd() < 0.45) { let u = 0; while (!u) u = rnd(); z = clamp(Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * rnd()) * 0.15, -1, 1); }
    else z = rnd() * 2 - 1;
    const a = rnd() * TAU, r = Math.sqrt(1 - z * z);
    dir.set([r * Math.cos(a), z, r * Math.sin(a)], i * 3);
    const u = rnd();
    // the brightest naked-eye stars are often hot blue giants or cool orange giants
    const T = hero ? (rnd() < 0.55 ? 9000 + rnd() * 16000 : 3600 + rnd() * 1400)
      : u < 0.45 ? 3000 + rnd() * 1800 : u < 0.78 ? 4800 + rnd() * 1400 : u < 0.93 ? 6200 + rnd() * 2500 : 9000 + rnd() * 16000;
    const c = blackbody(T);
    const F = hero ? 14 + rnd() * 40 : Math.min(0.05 * Math.pow(Math.max(rnd(), 1e-4), -1 / 1.2), real.length ? 2.6 : 10);
    col.set(c, i * 3);
    par.set([F, rnd(), hero ? 1 : 0], i * 3);
  }
  return { vao: makeVAO([[0, dir, 3], [1, col, 3], [2, par, 3]]), count: N, heroes: Math.max(HEROES, real.length) };
})();
const skyCount = () => sky.heroes + Math.round((sky.count - sky.heroes) * Math.pow(clamp(S.starDensity, 0, 100) / 100, 1.3));

/* ── progressive bakes: weather maps and generated worlds are painted a few rows per frame, so nothing ever stalls ── */
const bakes = [];
function makeBakeTarget(w, h, srgb) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(w, h))), srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex: t, fbo, w, h };
}
/* the generators are big shaders: compiled only when first needed, in the background where the driver allows it,
   so they never hold up the first frame */
const GEN_SRC = { cloudgen: () => SH.FS_CLOUDGEN, worldgen: () => SH.FS_WORLDGEN }, genJobs = {};
function genProg(k) {
  if (P[k]) return P[k];
  const j = genJobs[k] || (genJobs[k] = startProgram(SH.VS_FULL, GEN_SRC[k]()));
  if (KHR_PAR && !gl.getProgramParameter(j.p, KHR_PAR.COMPLETION_STATUS_KHR)) return null;
  try { P[k] = finishProgram(j); } catch (e) { console.warn(e); P[k] = 'failed'; }
  return P[k];
}
const blankTex = (() => {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  return t;
})();
/* bake(kind, uniforms, w, h, srgb): a small preview as soon as the generator is ready, then the full size in the
   background. Returns a handle whose .tex is always bindable, .ready once the preview is in, .done once the full map is. */
function bake(kind, uni, w, h, srgb) {
  const job = { kind, uni, srgb, full: null, prev: null, row: 0, w, h, ready: false, done: false, dead: false, tex: blankTex };
  genProg(kind);
  bakes.push(job);
  return job;
}
function runRows(job, t, y0, rows) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, t.w, t.h);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y0, t.w, rows);
  gl.bindVertexArray(emptyVAO); use(P[job.kind], Object.assign({ uSize: [t.w, t.h] }, job.uni)); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function finishBake(t) {
  gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
}
function freeBake(job) {
  if (!job) return; job.dead = true;
  [job.prev, job.full].forEach((t) => { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); } });
}
function stepBakes() {     // ~0.2 Mpx of generator work per frame, shared by whatever is waiting
  let budget = DESK ? 120000 : 220000;
  for (let i = 0; i < bakes.length && budget > 0; i++) {
    const job = bakes[i];
    if (job.dead) { bakes.splice(i--, 1); continue; }
    const pg = genProg(job.kind);
    if (!pg) continue;
    if (pg === 'failed') { bakes.splice(i--, 1); continue; }
    if (!job.prev) {
      const pv = job.prev = makeBakeTarget(Math.max(64, job.w >> 3), Math.max(32, job.h >> 3), job.srgb);
      runRows(job, pv, 0, pv.h); finishBake(pv); job.tex = pv.tex; job.ready = true; budget -= pv.w * pv.h; continue;
    }
    if (!job.full) job.full = makeBakeTarget(job.w, job.h, job.srgb);
    const rows = Math.max(8, Math.min(job.h - job.row, Math.floor(budget / job.w)));
    runRows(job, job.full, job.row, rows); job.row += rows; budget -= rows * job.w;
    if (job.row >= job.h) {
      finishBake(job.full); job.tex = job.full.tex; job.done = true;
      gl.deleteTexture(job.prev.tex); gl.deleteFramebuffer(job.prev.fbo); job.prev = null;
      bakes.splice(i--, 1);
    }
  }
}
/* storms for a weather map, placed the way worldsmith's cloudStorms() does (MIT): mid-latitude lows in both
   hemispheres, a few tropical cyclones over the warm belts. Spin sense follows the Coriolis force. */
function stormSet(rnd, cyc, hur) {
  const dir = (latDeg, lon) => { const a = latDeg * Math.PI / 180; return [Math.cos(a) * Math.cos(lon), Math.cos(a) * Math.sin(lon), Math.sin(a)]; };
  const A = [], B = [];
  for (const hemi of [1, -1]) {
    const count = Math.round((3.2 + rnd() * 2.2) * cyc), lon0 = rnd() * TAU;
    for (let i = 0; i < count && A.length < 40; i++) {
      A.push(...dir(hemi * (36 + rnd() * 26), lon0 + (i / count) * TAU + (rnd() - 0.5) * 0.7), (0.15 + rnd() * 0.12));
      B.push(hemi, 0, 0.55 + rnd() * 0.45, 0);
    }
  }
  for (let m = 0; m < hur && A.length < 48; m++) {
    const hemi = rnd() < 0.65 ? 1 : -1;
    A.push(...dir(hemi * (10 + rnd() * 14), rnd() * TAU), 0.13 + rnd() * 0.07);
    B.push(hemi, 0.07 + rnd() * 0.03, m === 0 ? 1 : 0.6 + rnd() * 0.3, 1);
  }
  return { uCycN: A.length / 4, uCyc: A, uCycB: B };
}
function bakeClouds(seed, cover, cyc, hur) {
  const rnd = mulberry32(seed), w = DESK || GPU_TIER === 0 ? 1024 : 2048;
  return bake('cloudgen', Object.assign({ uSeed: (seed % 997) * 0.731, uCover: cover }, stormSet(rnd, cyc, hur)), w, w / 2, false);
}
let earthWx = null;
if (S.photoMaps) setTimeout(() => { try { wantMaps(); } catch (e) { /* maps arrive later */ } }, 300);
const wantWeather = () => { if (!earthWx) earthWx = bakeClouds(7, 0.46, 1.0, 2); };

/* ── the Milky Way ── */
let galaxy = null;
function buildGalaxy() {
  const counts = [70000, 150000, 260000, 400000];
  const N = counts[S.quality] || 150000;
  const rnd = mulberry32(2026), g = makeGauss(rnd);
  const nGlow = Math.floor(N * 0.035), nDust = Math.floor(N * 0.03), nLocal = 3200;
  const total = N + nGlow + nLocal + nDust;
  const pos = new Float32Array(total * 3), col = new Float32Array(total * 3), par = new Float32Array(total * 4);
  const B = 1 / Math.tan(12.5 * Math.PI / 180), R0 = 130;
  const armAngle = (r, off) => off - B * Math.log(Math.max(r, R0) / R0);
  const arms = [0, Math.PI, Math.PI / 2, Math.PI * 1.5];
  const pickArm = () => { const x = rnd(); return x < 0.34 ? 0 : x < 0.68 ? 1 : x < 0.84 ? 2 : 3; };
  let k = 0;
  const put = (x, y, z, c, size, alpha, kind) => {
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
    col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
    par[k * 4] = size; par[k * 4 + 1] = alpha; par[k * 4 + 2] = rnd(); par[k * 4 + 3] = kind; k++;
  };
  const expoR = (scale, min, max) => { let r; do { r = min - Math.log(1 - rnd()) * scale; } while (r > max); return r; };
  const barAng = 0.45;
  for (let i = 0; i < N; i++) {
    const t = rnd();
    if (t < 0.13) {                       // bulge
      const r = Math.abs(g()) * 70 + 4, ph = rnd() * TAU, z = rnd() * 2 - 1, s = Math.sqrt(1 - z * z);
      const w = rnd();
      put(Math.cos(ph) * s * r, z * r * 0.55, Math.sin(ph) * s * r, w < 0.6 ? [1.0, 0.80, 0.52] : [1.0, 0.68, 0.42], 1.5, 0.28 + rnd() * 0.3, 0);
    } else if (t < 0.21) {                // bar
      const x = g() * 150, z = g() * 38, y = g() * 18;
      const c = Math.cos(barAng), s = Math.sin(barAng);
      put(x * c - z * s, y, x * s + z * c, [1.0, 0.82, 0.58], 1.5, 0.5 + rnd() * 0.4, 0);
    } else if (t < 0.80) {                // spiral arms
      const a = pickArm(), major = a < 2;
      const r = expoR(430, R0 * 0.9, 1600);
      const spread = (major ? 0.16 : 0.24) * (0.7 + r / 1400);
      const th = armAngle(r, arms[a]) + g() * spread;
      const jitter = 6 + r * 0.018;
      const x = Math.cos(th) * r + g() * jitter, z = Math.sin(th) * r + g() * jitter;
      const y = g() * (4 + r * 0.011);
      const u = rnd();
      let c, size = 1.5, al = 0.55 + rnd() * 0.6;
      if (u < 0.035) { c = [1.0, 0.35, 0.58]; size = 3.2; al = 0.9; }        // HII regions
      else if (u < 0.55) c = [0.62, 0.76, 1.0];
      else if (u < 0.85) c = [0.95, 0.95, 1.0];
      else c = [1.0, 0.86, 0.66];
      put(x, y, z, c, size, al, 0);
    } else {                              // thin disc field
      const r = expoR(420, 60, 1650), th = rnd() * TAU;
      put(Math.cos(th) * r, g() * (6 + r * 0.012), Math.sin(th) * r, rnd() < 0.5 ? [1.0, 0.88, 0.72] : [0.85, 0.88, 1.0], 1.35, 0.3 + rnd() * 0.35, 0);
    }
  }
  // Solar neighbourhood (Orion spur) — gives parallax in close shots
  const sx = Math.cos(THETA0) * RG, sz = Math.sin(THETA0) * RG;
  for (let i = 0; i < nLocal; i++) {
    const u = rnd();
    put(sx + g() * 95, g() * 30, sz + g() * 95, u < 0.4 ? [0.7, 0.8, 1.0] : u < 0.8 ? [1.0, 0.96, 0.9] : [1.0, 0.75, 0.5], 1.2, 0.5 + rnd() * 0.7, 0);
  }
  // diffuse glow sprites (gas + unresolved starlight)
  for (let i = 0; i < nGlow; i++) {
    const t = rnd();
    if (t < 0.22) {
      const r = Math.abs(g()) * 85, ph = rnd() * TAU;
      put(Math.cos(ph) * r, g() * 22, Math.sin(ph) * r, [1.0, 0.62, 0.30], 70 + rnd() * 70, 0.03, 1);
    } else {
      const a = pickArm(), r = expoR(450, R0, 1500), th = armAngle(r, arms[a]) + g() * 0.14;
      const u = rnd();
      const c = u < 0.55 ? [0.36, 0.45, 1.0] : u < 0.8 ? [0.62, 0.36, 0.95] : [1.0, 0.36, 0.55];
      put(Math.cos(th) * r + g() * 20, g() * 8, Math.sin(th) * r + g() * 20, c, 45 + rnd() * 60, 0.035 + rnd() * 0.02, 1);
    }
  }
  const nAdd = k;
  // dust lanes on the inner (trailing) edge of the arms
  for (let i = 0; i < nDust; i++) {
    const a = rnd() < 0.7 ? (rnd() < 0.5 ? 0 : 1) : (rnd() < 0.5 ? 2 : 3);
    const r = expoR(380, 170, 1300), th = armAngle(r, arms[a]) - 0.13 + g() * 0.05;
    put(Math.cos(th) * r + g() * 9, g() * 3, Math.sin(th) * r + g() * 9, [0, 0, 0], 12 + rnd() * 16, 0.07 + rnd() * 0.07, 2);
  }
  if (galaxy) gl.deleteVertexArray(galaxy.vao);
  galaxy = { vao: makeVAO([[0, pos, 3], [1, col, 3], [2, par, 4]]), nAdd, nDust: k - nAdd };
}
buildGalaxy();

/* ── unit sphere mesh for the heliosphere ── */
const helioMesh = (() => {
  const SEG = 96, RINGS = 64, v = [], idx = [];
  for (let i = 0; i <= RINGS; i++) {
    const th = i / RINGS * Math.PI;
    for (let j = 0; j <= SEG; j++) { const ph = j / SEG * TAU; v.push(Math.cos(th), Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph)); }
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) {
    const a = i * (SEG + 1) + j, b = a + SEG + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const vao = makeVAO([[0, new Float32Array(v), 3]]);
  gl.bindVertexArray(vao);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { vao, count: idx.length };
})();

/* ── grid mesh for the spacetime fabric ── */
const fabricMesh = (() => {
  const N = 200, v = [], idx = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) v.push(j / N * 2 - 1, i / N * 2 - 1);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const vao = makeVAO([[0, new Float32Array(v), 2]]);
  gl.bindVertexArray(vao);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { vao, count: idx.length };
})();

/* ── render targets ── */
function makeTarget(w, h, depth) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, HDR_FMT.internal, w, h, 0, gl.RGBA, HDR_FMT.type, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  let rb = null;
  if (depth) {
    rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex, fbo, rb, w, h };
}
function freeTarget(t) { if (!t) return; gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); if (t.rb) gl.deleteRenderbuffer(t.rb); }

/* nebula equirect texture, generated once on the GPU */
/* ── the deep sky: baked tile by tile into two HDR layers (nebulae + galaxies, Milky Way band) ── */
const nebula = (() => {
  const rnd = mulberry32(2026);
  const unit = () => { const z = rnd() * 2 - 1, a = rnd() * TAU, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), z, r * Math.sin(a)]; };
  const PAL = [[1.0, 0.24, 0.36], [0.25, 0.75, 0.95], [1.0, 0.42, 0.22], [0.45, 0.5, 1.0], [0.95, 0.3, 0.7], [0.3, 0.9, 0.75], [1.0, 0.3, 0.3]];
  const nebD = [], nebP = [], nebC = [];
  for (let i = 0; i < 7; i++) {
    const d = unit(); d[1] *= 0.55;                            // keep them nearer the band, where nebulae live
    const l = Math.hypot(d[0], d[1], d[2]); nebD.push(d[0] / l, d[1] / l, d[2] / l, i < 2 ? 0.42 + rnd() * 0.14 : 0.20 + rnd() * 0.18);
    nebP.push(rnd() * 50, rnd() * TAU, 0.4 + rnd() * 0.6, rnd());
    const c = PAL[i % PAL.length]; nebC.push(c[0], c[1], c[2], rnd());
  }
  const galD = [], galP = [];
  for (let i = 0; i < 4; i++) {
    const d = unit(); galD.push(d[0], d[1], d[2], 0.012 + rnd() * (i === 0 ? 0.05 : 0.018));
    galP.push(rnd() * TAU, 0.25 + rnd() * 0.7, i === 0 ? 0.30 : 0.14 + rnd() * 0.14, rnd() < 0.75 ? 1 : 0);
  }
  const core = [Math.cos(THETA0 + Math.PI), 0, Math.sin(THETA0 + Math.PI)];   // toward the galactic centre from the Sun
  const uni = { uNebD: nebD, uNebP: nebP, uNebC: nebC, uGalD: galD, uGalP: galP, uCore: core, uGalN: galD.length / 4, uNebN: nebD.length / 4, uFbmOct: 5 };
  const make = (w, h) => {
    const mk = () => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, HDR_FMT.internal, w, h, 0, gl.RGBA, HDR_FMT.type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    const a = mk(), b = mk();
    const fbo = [a, b].map((x) => {          // one target per layer, painted by its own build
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0);
      return f;
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex: a, band: b, fbo, w, h, row: 0 };
  };
  const bakeRows = (t, rows) => {
    gl.viewport(0, 0, t.w, t.h);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, t.row, t.w, rows);
    gl.bindVertexArray(emptyVAO);
    t.fbo.forEach((f, k) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); use(P.nebgen[k], Object.assign({ uSize: [t.w, t.h] }, uni)); gl.drawArrays(gl.TRIANGLES, 0, 3); });
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    t.row += rows;
  };
  const finish = (t) => {
    [t.tex, t.band].forEach((x) => {
      gl.bindTexture(gl.TEXTURE_2D, x); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    });
  };
  // a small preview right away, then the full size a few rows per frame
  const prev = make(512, 256);
  let full = null, prevDone = false;
  const paintPrev = () => { if (!prevDone && nebReady()) { bakeRows(prev, 256); finish(prev); prevDone = true; } return prevDone; };
  paintPrev();
  const out = { tex: prev.tex, band: prev.band, done: false };
  out.step = () => {
    if (out.done || !paintPrev()) return;
    if (!full) { const fw = DESK || GPU_TIER === 0 ? 2048 : 4096; full = make(fw, fw / 2); }
    bakeRows(full, Math.max(16, Math.round(262144 / full.w)));   // ~0.26 Mpx per frame
    if (full.row >= full.h) {
      finish(full); out.tex = full.tex; out.band = full.band; out.done = true;
      gl.deleteTexture(prev.tex); gl.deleteTexture(prev.band); prev.fbo.concat(full.fbo).forEach((f) => gl.deleteFramebuffer(f));
    }
  };
  return out;
})();

let W = 1, Hh = 1, pxScale = 1, scene = null, bloom = [];
const MAX_PIXELS = 3840 * 2160;
let drs = GPU_TIER === 0 ? (PHONE ? 0.8 : 0.7) : 1, fixedSize = null;   // dynamic resolution scale (auto performance) and export override
let viewW = window.innerWidth || 1, viewH = window.innerHeight || 1;   // the page in CSS pixels; while a video is recorded, a page with the video's shape
function resize() {
  const virt = fixedSize && fixedSize[2], iw = virt ? fixedSize[2] : window.innerWidth, ih = virt ? fixedSize[3] : window.innerHeight;
  if (!(iw >= 2 && ih >= 2) && scene && !fixedSize) return;   // a hidden or minimised window reports 0×0: keep the last good size
  viewW = iw; viewH = ih;
  const portrait = iw < ih * 0.8;
  document.documentElement.style.setProperty('--s', (portrait ? clamp(iw / 520, 0.62, 1.1) : clamp(ih / 1080, 0.7, 2.2)).toFixed(3));
  document.body.classList.toggle('portrait', portrait);
  const dpr = Math.min(window.devicePixelRatio || 1, PHONE ? 2.25 : 3);
  let w = Math.max(64, Math.round(iw * dpr * S.renderScale * drs));
  let h = Math.max(64, Math.round(ih * dpr * S.renderScale * drs));
  if (S.resolution > 0) {   // explicit output resolution, independent of the window (4K on a 1080p screen supersamples)
    const t = [0, 720, 1080, 1440, 2160][S.resolution];
    if (iw >= ih) { h = t; w = Math.round(t * iw / ih); } else { w = t; h = Math.round(t * ih / iw); }
  }
  const cap = Math.sqrt(MAX_PIXELS / (w * h));           // never exceed a 4K frame
  if (cap < 1) { w = Math.round(w * cap); h = Math.round(h * cap); }
  if (fixedSize) { w = fixedSize[0]; h = fixedSize[1]; }
  labelEpoch++;
  if (w === W && h === Hh && scene) return;
  W = w; Hh = h; canvas.width = w; canvas.height = h;
  pxScale = Math.min(h, w * 0.9) / 1080;
  freeTarget(scene); bloom.forEach(freeTarget); bloom = [];
  scene = makeTarget(w, h, true);
  let bw = w >> 1, bh = h >> 1;
  for (let i = 0; i < 7 && bw >= 8 && bh >= 8; i++) { bloom.push(makeTarget(bw, bh, false)); bw >>= 1; bh >>= 1; }
}

/* ───────────────────────── math ───────────────────────── */
const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};
function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far), o = new Float32Array(16);
  o[0] = f / aspect; o[5] = f; o[10] = (far + near) * nf; o[11] = -1; o[14] = 2 * far * near * nf; return o;
}
function lookAt(eye, c, up) {
  const z = v3.norm(v3.sub(eye, c)), x = v3.norm(v3.cross(up, z)), y = v3.cross(z, x);
  const o = new Float32Array(16);
  o[0] = x[0]; o[1] = y[0]; o[2] = z[0]; o[4] = x[1]; o[5] = y[1]; o[6] = z[1]; o[8] = x[2]; o[9] = y[2]; o[10] = z[2];
  o[12] = -v3.dot(x, eye); o[13] = -v3.dot(y, eye); o[14] = -v3.dot(z, eye); o[15] = 1;
  return { m: o, x, y, z };
}
function mat4mul(a, b) {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s;
  }
  return o;
}
function project(vp, p) {
  const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12];
  const y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13];
  const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
  if (w <= 0.01) return null;
  return { x: (x / w * 0.5 + 0.5) * viewW, y: (0.5 - y / w * 0.5) * viewH, w };
}

/* ───────────────────────── simulation state ───────────────────────── */
/* The voyage starts with every planet where it really is today. Angles are counted from the direction away from the galactic
   centre (ecliptic longitude 86.8°), which is the engine's reference axis in the plane of the planets. */
const PHYS = window.OLX_PHYS || null, ANTICENTRE_LON = 86.84;
function phasesToday() {
  if (!PHYS) return PLANETS.map((p, i) => i * 2.399 + 0.6);
  const jd = PHYS.jdOf(Date.now());
  return PLANETS.map((p, i) => PHYS.mod((PHYS.eclLonLat(PHYS.planetPos(i, jd))[0] - ANTICENTRE_LON) * Math.PI / 180, TAU));
}
const sim = {
  T: 0, theta: THETA0, thetaU: THETA0, galRot: 0, phases: phasesToday(),
  paused: false, audio: 0, audioT: 0, realTime: 0, scrollY: 0,
};
const omega = () => S.sunVelocity / RG;
const periodOf = (p) => (S.orbitModel === 1 ? p.P : Math.pow(p.P, 0.65));
const wOf = (p) => TAU / periodOf(p);

function frameAt(theta) {
  const c = Math.cos(theta), s = Math.sin(theta);
  const amp = S.waveAmplitude, K = S.waveCount;
  const Sun = [RG * c, amp * Math.sin(K * theta), RG * s];
  const r = [c, 0, s], t = [-s, 0, c];
  const e2 = [-s * COS_T, SIN_T, c * COS_T];
  const n = v3.cross(r, e2);                       // ecliptic normal
  const nF = [t[0] * SIN_T, -COS_T, t[2] * SIN_T];  // the same normal: ecliptic north, also the fabric's "up"
  const m = v3.norm([-RG * s, amp * K * Math.cos(K * theta), RG * c]);
  return { Sun, r, t, e2, n, nF, m };
}

/* ───────────────────────── camera (critically-damped springs) ───────────────────────── */
class Spring {
  constructor(x) { this.x = x; this.v = 0; }
  step(target, dt, w, wrap) {
    let d = target - this.x; if (wrap) d = wrapPI(d);
    const a = w * w * d - 2 * w * this.v;
    this.v += a * dt; this.x += this.v * dt;
    return this.x;
  }
  snap(x) { this.x = x; this.v = 0; }
}
const cam = {
  yaw: new Spring(0.62), pitch: new Spring(0.3), logDist: new Spring(Math.log(58)), tc: new Spring(0), follow: new Spring(0),
  wM: 1, wW: 0, wF: 0, followIdx: -1, lastFollow: 2,
  userYaw: 0, userPitch: 0, zoom: 0, idle: 99, hoverX: 0, hoverY: 0, pX: 0, pY: 0,
  rate: 0.3, trail: 7, gain: 1, helio: 0, fabric: 0, grid: 0, ext: 0, labels: 1,
  view: null, proj: null, vp: null, eye: [0, 0, 0], basis: null, focal: 1, tanX: 1, tanY: 1, near: 0.1,
  sx: 0, sy: 0, uy: 0, up: 0,      // lens shift now in use; the viewer's own turn of the camera, smoothed
};
/* Where the subject sits on the screen. Captions take part of the picture, so the image is moved away from them with an
   off-centre lens (like the shift lens of an architect's camera: nothing tilts or stretches). sx, sy: shift in half-screens;
   fw, fh: share of the screen a scene may fill. The story player and the phone layout set it. */
const FRAME0 = { sx: 0, sy: 0, fw: 0.84, fh: 0.74 }, FRAME_TALL = { sx: 0, sy: 0.16, fw: 0.92, fh: 0.56 };
let frameBox = null;
const frameNow = () => frameBox || (W < Hh * 0.8 ? FRAME_TALL : FRAME0);
function setLens(fov, near, far) {
  const aspect = W / Hh, f = frameNow(), k = cam.lensSnap ? 1 : expK(sim.dtReal || 0, 2.6);
  cam.lensSnap = false; cam.sx += (f.sx - cam.sx) * k; cam.sy += (f.sy - cam.sy) * k;
  cam.proj = perspective(fov, aspect, near, far); cam.proj[8] = -cam.sx; cam.proj[9] = -cam.sy;
  cam.vp = mat4mul(cam.proj, cam.view); cam.near = near;
  cam.tanY = Math.tan(fov / 2); cam.tanX = cam.tanY * aspect; cam.focal = Hh / (2 * cam.tanY);
}
let activeShot = 1, directorIdx = 0, shotTimer = 0;

function currentShotId() { return S.viewMode === 0 ? DIRECTOR_ORDER[directorIdx % DIRECTOR_ORDER.length] : S.viewMode; }
let fade = 1, fadeDir = 0, pendingShot = -1, dipCb = null, skyDim = 1, nebDim = 1, immersive = false;   // immersive: the story player is open
/* a cut that was promised to a story and then replaced by a change of scene: the story must not go on waiting for it */
function dropDip() { if (dipCb) { dipCb = null; if (window.OLX_STORIES && window.OLX_STORIES.undip) window.OLX_STORIES.undip(); } }
function dip(cb) { if (fadeDir) return false; fadeDir = -1; pendingShot = -2; dipCb = cb; return true; }
function setShot(id, instant) {
  if (!instant && storyOf(id) !== storyOf(activeShot)) { dropDip(); pendingShot = id; fadeDir = -1; shotTimer = 0; return; }   // cut through black
  if (!instant && fadeDir < 0 && pendingShot >= 0) { pendingShot = -1; fadeDir = 1; }      // back to the scene we were just leaving: call the change off
  if (instant) clearLabels();
  activeShot = id; shotTimer = 0; cam.storyDist = 1; cam.lensSnap = instant || !!storyOf(id);
  document.body.classList.toggle('story', !!storyOf(id));
  // a story owns the camera: a planet clicked during the fade-out must not drag the view off to that planet
  if (storyOf(id)) { instant = true; cam.followIdx = -1; cam.follow.snap(0); }
  cam.userYaw *= 0.0; cam.userPitch = 0; cam.zoom = 0;
  updateCaption(true);
  updateModeButtons();
  if (instant) {
    const s = SHOTS[id];
    cam.pitch.snap(s.pitch); cam.logDist.snap(Math.log(s.dist)); cam.tc.snap(s.tc);
    cam.wM = s.frame === 'm' ? 1 : 0; cam.wW = s.frame === 'w' ? 1 : 0; cam.wF = s.frame === 'f' ? 1 : 0;
    cam.rate = s.rate; cam.trail = s.trail; cam.gain = s.gain; cam.helio = s.helio; cam.fabric = s.fabric; cam.grid = s.grid; cam.ext = s.ext;
    cam.yaw.snap(s.yaw);
  }
}

/* how long the director stays on the current shot: a story such as the odyssey may ask for its own length */
function directorHold() { const st = storyOf(activeShot), h = st && window.OLX_STORIES && window.OLX_STORIES.hold ? window.OLX_STORIES.hold(st) : 0; return h || S.directorInterval; }
function expK(dt, rate) { return 1 - Math.exp(-dt * rate); }

function updateSim(dt) {
  sim.dtReal = dt;
  if (fadeDir) {
    fade = clamp(fade + fadeDir * dt / 0.5, 0, 1);
    if (fadeDir < 0 && fade === 0 && pendingShot === -2) { pendingShot = -1; fadeDir = 1; const cb = dipCb; dipCb = null; clearLabels(); if (cb) cb(); }
    else if (fadeDir < 0 && fade === 0) { const id = pendingShot; pendingShot = -1; fadeDir = 1; setShot(id, true); if (!storyOf(id)) buildTelemetry(); }
    else if (fadeDir > 0 && fade === 1) fadeDir = 0;
  }
  // director
  if (S.viewMode === 0 && cam.followIdx < 0) {
    shotTimer += dt;
    if (shotTimer > directorHold()) {
      directorIdx = (directorIdx + 1) % DIRECTOR_ORDER.length;
      if (directorIdx === 0 && S.directorShuffle) { DIRECTOR_ORDER = directorBase(); if (DIRECTOR_ORDER[0] === activeShot && DIRECTOR_ORDER.length > 1) [DIRECTOR_ORDER[0], DIRECTOR_ORDER[1]] = [DIRECTOR_ORDER[1], DIRECTOR_ORDER[0]]; }
      setShot(DIRECTOR_ORDER[directorIdx]);
    }
  } else shotTimer += dt;
  const shot = SHOTS[activeShot];

  // smoothed scene parameters
  const k = expK(dt, 0.9);
  const following = cam.followIdx >= 0;
  const subject = following && PLANETS[cam.followIdx];
  // Slow the orbital clock while inspecting a body. Keep even Mercury's
  // portrait from sweeping the background around in a few seconds.
  const rateTarget = S.timeSpeed * (following ? Math.min(shot.rate * 0.45, periodOf(subject) / 65) : shot.rate);
  cam.rate = Math.exp(lerp(Math.log(cam.rate), Math.log(rateTarget), expK(dt, 0.7)));
  cam.trail = Math.exp(lerp(Math.log(cam.trail), Math.log(shot.trail * S.trailLength), expK(dt, 0.55)));
  cam.gain = lerp(cam.gain, shot.gain, k);
  cam.helio = lerp(cam.helio, S.heliosphere === 1 ? 1 : S.heliosphere === 2 ? 0 : shot.helio, k);
  cam.fabric = lerp(cam.fabric, shot.fabric, k);
  cam.grid = lerp(cam.grid, S.showGalaxyGrid ? shot.grid : 0, k);
  cam.ext = lerp(cam.ext, S.showExtinctions ? shot.ext : 0, k);
  cam.wM = lerp(cam.wM, following || shot.frame === 'm' ? 1 : 0, k);
  cam.wW = lerp(cam.wW, !following && shot.frame === 'w' ? 1 : 0, k);
  cam.wF = lerp(cam.wF, !following && shot.frame === 'f' ? 1 : 0, k);

  // advance time
  const sdt = sim.paused ? 0 : dt * cam.rate;
  const om = omega();
  sim.T += sdt;
  sim.theta = (sim.theta + om * sdt) % TAU;
  sim.thetaU += om * sdt;
  sim.galRot = (sim.galRot + om * PATTERN * sdt) % TAU;
  PLANETS.forEach((p, i) => { sim.phases[i] = (sim.phases[i] + wOf(p) * sdt) % TAU; });
  sim.scrollY = (sim.scrollY - S.sunVelocity * COS_T * sdt) % 1000;
  sim.realTime += dt;
  sim.audio = lerp(sim.audio, S.audioReactive ? Math.max(sim.audioT, sim.mixLevel || 0) : 0, expK(dt, 10));

  // camera
  cam.idle += dt;
  if (cam.idle > 6 && S.viewMode !== 7) {
    const d = expK(dt, 0.25);
    cam.userYaw *= 1 - d; cam.userPitch *= 1 - d; cam.zoom *= 1 - d;
  }
  cam.uy = lerp(cam.uy, cam.userYaw, expK(dt, 9)); cam.up = lerp(cam.up, cam.userPitch, expK(dt, 9));
  cam.pX = lerp(cam.pX, S.mouseParallax ? cam.hoverX : 0, expK(dt, 2));
  cam.pY = lerp(cam.pY, S.mouseParallax ? cam.hoverY : 0, expK(dt, 2));
  const drift = Math.sin(sim.realTime * 0.045) * shot.drift + (shot.frame === 'w' && !shot.still ? sim.realTime * 0.02 : 0);
  let yaw = shot.yaw + drift, pitch = shot.pitch, distT = shot.dist;
  if (following) {
    // View from the day side at an oblique phase, above the orbital plane.
    // Components in the moving camera frame (-t, vertical, radial).
    const a = sim.phases[cam.followIdx] + (subject.ring ? 0.70 : 1.16);
    const x = COS_T*Math.sin(a) - 0.32*SIN_T, z = -Math.cos(a);
    yaw = Math.atan2(z,x);
    pitch = Math.atan2(-SIN_T*Math.sin(a) + 0.32*COS_T, Math.hypot(x,z));
    distT = subject.size * S.planetScale * (subject.ring ? 9.4 : 5.8);
  }
  const yawT = yaw + cam.userYaw + cam.pX * 0.12;
  const pitchT = clamp(pitch + cam.userPitch - cam.pY * 0.06, -1.35, 1.35);
  if (shot.story) distT *= cam.storyDist || 1;
  distT *= Math.exp(cam.zoom);
  if (following) distT = Math.max(distT, subject.size * S.planetScale * 2.65);
  cam.yaw.step(yawT, dt, 1.25, true);
  cam.pitch.step(pitchT, dt, 1.25);
  cam.logDist.step(Math.log(distT), dt, 1.05);
  cam.tc.step(following ? 0 : shot.tc, dt, 1.0);
  cam.follow.step(following ? 1 : 0, dt, following ? 2.1 : 1.4);
}

function planetRenderPos(i, F) {
  const p = PLANETS[i], ph = sim.phases[i];
  const q = [p.R * Math.cos(ph), p.R * Math.sin(ph)];
  let pos = v3.add(F.Sun, v3.add(v3.mul(F.r, q[0]), v3.mul(F.e2, q[1])));
  if (cam.fabric > 0.001) pos = v3.sub(pos, v3.mul(F.nF, fabricDepth(q) * cam.fabric));
  return pos;
}
const FAB_L = 62;
function fabricMasses() {
  const m = [0, 0, 120, 3.6];
  PLANETS.forEach((p, i) => { const ph = sim.phases[i]; m.push(p.R * Math.cos(ph), p.R * Math.sin(ph), 1.5 + p.size * 5, 0.6 + p.size * 1.4); });
  return m;
}
let fabM = fabricMasses();
function fabricWell(q) { let d = 0; for (let i = 0; i < 9; i++) { const dx = q[0] - fabM[i * 4], dy = q[1] - fabM[i * 4 + 1]; d += fabM[i * 4 + 2] / Math.sqrt(dx * dx + dy * dy + fabM[i * 4 + 3] ** 2); } return d; }
function fabricDepth(q) { return Math.max(fabricWell(q) - fabricWell([FAB_L, 0]), 0); }

function computeCamera(F) {
  const story = storyOf(activeShot), rig = story && window.OLX_STORIES && window.OLX_STORIES.rig ? window.OLX_STORIES.rig(story, sim.dtReal || 0) : null;
  if (rig) {                                      // a story that moves its own camera
    const la = lookAt(rig.eye, rig.target, rig.up || [0, 1, 0]), d = rig.dist || v3.len(v3.sub(rig.eye, rig.target));
    cam.view = la.m; cam.eye = rig.eye; cam.basis = la; cam.dist = d; cam.target = rig.target;
    setLens(rig.fov, rig.near || clamp(d * 0.004, 0.03, 6), rig.far || d * 6 + 7000);
    return;
  }
  fabM = fabricMasses();
  // in the fabric view aim at the middle of the well so the rim and the Sun at its throat are both framed
  const sunR = v3.sub(F.Sun, v3.mul(F.nF, fabricDepth([0, 0]) * cam.fabric * 0.55));
  let target = v3.lerp(sunR, [0, 0, 0], clamp(cam.tc.x, 0, 1));
  if (cam.followIdx >= 0 || cam.follow.x > 0.001) {
    const idx = cam.followIdx >= 0 ? cam.followIdx : cam.lastFollow;
    target = v3.lerp(target, planetRenderPos(idx, F), clamp(cam.follow.x, 0, 1));
  }
  // blended reference frame
  const fr = [
    { w: cam.wM, X: v3.mul(F.t, -1), U: [0, 1, 0] },
    { w: cam.wW, X: [1, 0, 0], U: [0, 1, 0] },
    { w: cam.wF, X: v3.mul(F.e2, -1), U: F.nF },
  ];
  let X = [0, 0, 0], U = [0, 0, 0];
  fr.forEach((f) => { X = v3.add(X, v3.mul(f.X, f.w)); U = v3.add(U, v3.mul(f.U, f.w)); });
  U = v3.norm(U);
  X = v3.norm(v3.sub(X, v3.mul(U, v3.dot(X, U))));
  const Z = v3.cross(X, U);
  const aspect0 = W / Hh;
  const y = cam.yaw.x, p = cam.pitch.x, d = Math.exp(cam.logDist.x) * (aspect0 < 1 ? Math.min(2.4, Math.pow(1 / aspect0, 0.8)) : 1);
  const dir = v3.add(v3.add(v3.mul(X, Math.cos(p) * Math.cos(y)), v3.mul(Z, Math.cos(p) * Math.sin(y))), v3.mul(U, Math.sin(p)));
  const eye = v3.add(target, v3.mul(dir, d));
  const la = lookAt(eye, target, U);
  cam.view = la.m; cam.eye = eye; cam.basis = la; cam.dist = d; cam.target = target;
  setLens(50 * Math.PI / 180, clamp(d * 0.004, 0.03, 6), d * 6 + 7000);
}

/* ───────────────────────── rendering ───────────────────────── */
function hexToRgb(h) { const n = parseInt(String(h).replace('#', '').slice(0, 6), 16) || 0x64d2ff; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
function hsl(h, s, l) { const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; }
function trailColor(i) {
  if (S.trailColor === 1) return hsl(i / 8 * 0.85, 0.9, 0.6);
  if (S.trailColor === 2) { const a = hexToRgb(S.accent); return v3.lerp(a, [1, 1, 1], i / 14); }
  return PLANETS[i].col;
}

function pathUniforms(F) {
  return { uTheta: sim.theta, uOmega: omega(), uRg: RG, uAmp: S.waveAmplitude, uK: S.waveCount, uCosT: COS_T, uSinT: SIN_T };
}

/* a helix needs about 60 segments a turn to look round, and the arc of a slow outer planet far fewer than Mercury's coils */
const segsFor = (years, w, cap) => clamp(Math.ceil((years * Math.abs(w) / TAU) * 60 + years * 1.5 + 90), 160, cap);
function drawTrail(base, extra, segs) {
  use(P.trail, Object.assign({ uHeadP: [0, 0, 0], uDots: 0 }, base, extra, { uSegs: segs }));
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, segs);
}

/* every axis points where the real one does. The planets' plane is F.r (ecliptic longitude 86.8°), F.e2 (90° further on) and
   F.n (ecliptic north), so a pole only has to be turned into those three */
const POLES = PLANETS.map((p, i) => {
  const o = p.obl * Math.PI / 180, a = ANTICENTRE_LON * Math.PI / 180;
  if (!PHYS) return [0, -Math.sin(o), Math.cos(o)];
  const q = PHYS.northPole(i), c = Math.cos(a), s = Math.sin(a);
  return [q[0] * c + q[1] * s, q[1] * c - q[0] * s, q[2]];
});
function bodyBasis(i, F) {
  const q = POLES[i], axis = v3.norm(v3.add(v3.add(v3.mul(F.r, q[0]), v3.mul(F.e2, q[1])), v3.mul(F.n, q[2])));
  const a1 = v3.norm(v3.sub(F.r, v3.mul(axis, v3.dot(F.r, axis))));
  const a2 = v3.cross(axis, a1);
  return { a1, a2, axis };
}

/* ── optional photographic planet maps (textures/*.jpg, or embedded data URIs in the desktop build) ── */
const MAP_NAMES = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'sun'];
const maps = {}, mapQueue = []; let mapsAsked = false, nextMap = 0;
/* the pictures are decoded away from the page's own thread and handed to the graphics card one at a time, a few frames apart */
function loadMap(name) {
  const m = maps[name] = { tex: null, ready: false }, emb = window.OLX_MAPS && window.OLX_MAPS[name], img = new Image();
  img.onload = () => {
    const w = PHONE ? 1024 : 0, o = Object.assign({ imageOrientation: 'flipY' }, w && img.naturalWidth > w ? { resizeWidth: w, resizeHeight: Math.round(w * img.naturalHeight / img.naturalWidth), resizeQuality: 'medium' } : {});
    const whole = () => mapQueue.push([m, img, true]);
    if (window.createImageBitmap) createImageBitmap(img, o).then((b) => mapQueue.push([m, b, false]), whole); else whole();
  };
  img.src = emb || ('textures/' + name + '.jpg');
}
function sendMap(now) {
  if (!mapQueue.length || now < nextMap) return;
  nextMap = now + 120; const [m, src, flip] = mapQueue.shift();
  try {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const an = gl.getExtension('EXT_texture_filter_anisotropic');
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    m.tex = t; m.ready = true; if (src.close) src.close();
  } catch (e) { /* blocked (e.g. file:// origin): the procedural surface stays */ }
}
function wantMaps() {
  if (mapsAsked || !S.photoMaps) return;
  mapsAsked = true;
  MAP_NAMES.concat(['earth_night']).forEach(loadMap);
}
/* ── moons: [ar, en, size (× parent size), orbit (× parent size), period (days), tint, ecliptic plane?] ── */
const MOONS = {
  2: [['القمر', 'Moon', 0.27, 2.4, 27.3, [1.05, 1.03, 1.0], true]],
  3: [['فوبوس', 'Phobos', 0.22, 1.7, 0.32, [0.85, 0.74, 0.62]], ['ديموس', 'Deimos', 0.18, 2.5, 1.26, [0.92, 0.82, 0.70]]],
  4: [['آيو', 'Io', 0.11, 1.7, 1.77, [1.35, 1.12, 0.48]], ['يوروبا', 'Europa', 0.095, 2.15, 3.55, [1.25, 1.18, 1.02]],
      ['غانيميد', 'Ganymede', 0.135, 2.7, 7.15, [0.92, 0.86, 0.78]], ['كاليستو', 'Callisto', 0.125, 3.4, 16.7, [0.62, 0.58, 0.54]]],
  5: [['ريا', 'Rhea', 0.09, 2.75, 4.52, [1.1, 1.08, 1.05]], ['تيتان', 'Titan', 0.15, 3.4, 15.9, [1.3, 0.92, 0.42]]],
  6: [['تيتانيا', 'Titania', 0.13, 2.6, 8.7, [0.95, 0.92, 0.9]], ['أوبيرون', 'Oberon', 0.13, 3.2, 13.5, [0.85, 0.8, 0.78]]],
  7: [['تريتون', 'Triton', 0.17, 2.6, -5.88, [1.08, 1.0, 1.04]]],
};
const moonLabels = {};
function drawMoons(i, pos, R, b, F, sunV, parentPx) {
  const list = MOONS[i], following = cam.followIdx === i;
  list.forEach((m, k) => {
    const days = Math.abs(m[4]), dir = Math.sign(m[4]) * Math.sign(PLANETS[i].spin);   // moons circle the way their planet turns (Triton does not)
    const ph = (sim.T * TAU / (Math.pow(days / 365.25, 0.3) * 1.6)) * dir + k * 2.1 + i;
    const a1 = m[6] ? F.r : b.a1, a2 = m[6] ? F.e2 : b.a2;
    const orbit = R * m[3], c = Math.cos(ph) * orbit, s = Math.sin(ph) * orbit;
    const mp = v3.add(pos, v3.add(v3.mul(a1, c), v3.mul(a2, s)));
    const mr = Math.max(R * m[2], 0.045 * S.planetScale);
    const basis = { a1, a2, axis: v3.norm(v3.cross(a1, a2)) };
    const px = drawBody(mp, mr, 0, { uBasis: basisMat(basis), uSpin: ph, uEmis: 1, uColor: m[5], uSunV: sunV, uRingN: [0, 1, 0], uMoonTint: m[5] });
    if (following && S.showLabels) {
      const key = i + ':' + k;
      let el = moonLabels[key];
      if (!el) { el = moonLabels[key] = mkLabel('planet moon'); el.style.setProperty('--c', '#cfd8e8'); }
      el.querySelector('.n').textContent = S.language === 1 ? m[1] : bi() ? `${m[0]} · ${m[1]}` : m[0];
      place(el, project(cam.vp, mp), px > 0.3 ? 0.85 : 0, Math.max(px / (window.devicePixelRatio || 1), 2) + 5, 0, false, 1);
    }
  });
}
/* atmospheres: [thickness, scale height share, strength, aerosol g], molecular and aerosol optical depth (r, g, b) */
const ATMOS = {
  1: [0.050, 0.30, 2.2, 0.55, [0.30, 0.26, 0.16], [0.55, 0.48, 0.32]],     // Venus: thick sulphuric haze
  2: [0.045, 0.20, 1.9, 0.76, [0.10, 0.24, 0.58], [0.03, 0.03, 0.03]],   // Earth: blue Rayleigh limb, white aerosols
  3: [0.022, 0.30, 2.0, 0.70, [0.010, 0.012, 0.018], [0.16, 0.09, 0.05]],   // Mars: thin, butterscotch dust
  4: [0.018, 0.30, 1.6, 0.60, [0.04, 0.05, 0.07], [0.07, 0.06, 0.045]],      // Jupiter
  5: [0.020, 0.30, 1.6, 0.60, [0.04, 0.05, 0.06], [0.09, 0.08, 0.05]],       // Saturn
  6: [0.024, 0.28, 2.0, 0.62, [0.05, 0.13, 0.17], [0.03, 0.04, 0.045]],      // Uranus: cyan haze
  7: [0.024, 0.28, 2.0, 0.62, [0.05, 0.12, 0.30], [0.03, 0.035, 0.05]],      // Neptune
};
function drawBody(center, R, type, extra) {
  const d = v3.len(v3.sub(center, cam.eye));
  if (d <= R * 1.02) return 0;
  const pxR = R * cam.focal / d;
  if (pxR < 0.35) return pxR;
  const cv = mulPoint(cam.view, center);
  let air = (S.atmospheres && S.planetStyle === 0 && !(extra && extra.uMoonTint) && ATMOS[type]) || null;
  if (extra && 'atm' in extra) air = (S.atmospheres && S.planetStyle === 0 && extra.atm) || null;   // a generated world brings its own air, or none
  const Rq = air ? R * (1 + air[0]) : R;                    // the quad must also cover the air around the limb
  let q = Rq * d / Math.sqrt(Math.max(d * d - Rq * Rq, 1e-6)) * 1.06 + 2.5 * d / cam.focal;
  {  // off-axis a sphere projects to an ellipse wider than R: size the quad from the true silhouette, or its sides get cut
    const zc = -cv[2], off = Math.hypot(cv[0], cv[1]);
    if (zc > 1e-4) { const th = Math.atan2(off, zc), al = Math.asin(Math.min(Rq / d, 0.999)); q = Math.max(q, zc * (Math.tan(Math.min(th + al, 1.5)) - Math.tan(th)) * 1.08 + 2.5 * d / cam.focal); }
    else q = Math.max(q, R * 40);
  }
  const bodyP = P.bodyT[type] || P.body;
  const world = extra && extra.world;
  use(bodyP, Object.assign({
    uView: cam.view, uProj: cam.proj, uCenter: center, uQuad: q, uCenterV: cv, uR: R, uFocal: cam.focal,
    uTime: sim.realTime, uType: type, uStyle: S.planetStyle, uAudio: sim.audio,
    uLod: clamp((pxR - 22) / 200, 0, 1) * [0.5, 1, 1, 1][S.quality], uMap: 0, uMap2: 1, uUseMap: 0, uMoonTint: [0, 0, 0],
    uAtm: air ? [air[0], air[1], air[2], air[3]] : [0, 0, 0, 0], uAtmBeta: air ? air[4] : [0, 0, 0], uAtmMie: air ? air[5] : [0, 0, 0],
    uClouds: 2, uCloudAmt: 0, uCloudRot: sim.realTime * 0.0012, uWorldKind: world ? world.kind : 0,
    uLightTint: [1, 1, 1], uRingSeed: 0, uGlow: [0, 0, 0], uFbmOct: 5, uNight: 1,
  }, extra));
  if (type === 2 && S.weather && S.planetStyle === 0 && pxR > 3) {
    wantWeather();
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, earthWx.tex); gl.activeTexture(gl.TEXTURE0);
    if (bodyP.u.uCloudAmt) gl.uniform1f(bodyP.u.uCloudAmt.loc, extra && extra.cloudAmt !== undefined ? extra.cloudAmt : 1);
  }
  if (world && S.planetStyle === 0) {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, world.map.tex);
    if (world.wx) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, world.wx.tex); gl.activeTexture(gl.TEXTURE0); }
    if (bodyP.u.uUseMap) gl.uniform1f(bodyP.u.uUseMap.loc, 1);
    if (bodyP.u.uCloudAmt) gl.uniform1f(bodyP.u.uCloudAmt.loc, world.wx ? world.clouds : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return pxR;
  }
  if (S.photoMaps && S.planetStyle === 0 && pxR > 3) {
    wantMaps();
    const m = maps[MAP_NAMES[type]], n = maps.earth_night;
    if (m && m.ready && (type !== 2 || (n && n.ready))) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.tex);
      if (type === 2) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, n.tex); gl.activeTexture(gl.TEXTURE0); }
      if (bodyP.u.uUseMap) gl.uniform1f(bodyP.u.uUseMap.loc, 1);
    }
  }
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  return pxR;
}
function mulPoint(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; }
function mulDir(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]]; }

// The voyage and the time machine share a context, meshes, maps and HDR pass.
// Use the wide lens for sky directions and a narrow lens only for the inset.
let telescope = null;
function scopeCamera() {
  const eye = [0,0,0], la = lookAt(eye,telescope.direction,[0,0,1]);
  cam.view = la.m; cam.eye = eye; cam.basis = la; cam.sx = cam.sy = 0;
  cam.tanX = Math.min(2.6, Math.max(1.05, W/Hh * 0.92));
  cam.tanY = cam.tanX * Hh/W;
  cam.proj = perspective(2*Math.atan(cam.tanY), W/Hh, 0.1, 500);
  cam.vp = mat4mul(cam.proj,cam.view);
}
function scopeBody() {
  telescope.paint(cam.vp);
  if (!telescope.enlarged) return;
  const b = telescope.body, i = b.i, item = PLANETS[i], d = 42;
  const centre = v3.mul(b.dir,d), {axis:pole,node:a1,spin} = telescope.orientation;
  const a2 = v3.cross(pole,a1);
  const basis = { a1, a2, axis:pole };
  const sun = b.sunDir ? v3.add(centre,v3.mul(b.sunDir,10000)) : centre;
  const extent = item?.ring || 1;
  cam.focal = d*telescope.radius*Math.min(W,Hh)/extent;
  cam.proj = perspective(2*Math.atan(Hh/(2*cam.focal)), W/Hh, 0.1, 500);
  cam.vp = mat4mul(cam.proj,cam.view);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  drawBody(centre,1,i,{ uBasis:basisMat(basis), uSpin:spin, uEmis:1,
    uColor:item ? item.col : [1,0.8,0.4], uSunV:mulPoint(cam.view,sun), uRingN:mulDir(cam.view,pole) });
  gl.depthMask(false);
  if (item?.ring) {
    use(P.ring,{ uLightTint:[1,1,1], uRingSeed:0, uVP:cam.vp, uCenter:centre, uA1:a1, uA2:a2,
      uR:1, uOut:item.ring, uSun:sun, uCam:cam.eye, uN:pole, uType:i, uStyle:S.planetStyle, uTint:item.col });
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  } else if (i === 8) {
    gl.blendFunc(gl.ONE,gl.ONE);
    use(P.corona,{uView:cam.view,uProj:cam.proj,uCenter:centre,uQuad:2.6,uDisc:1/2.6,
      uTime:sim.realTime,uGain:S.sunGlow,uAudio:0,uTint:[1,0.72,0.38]});
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
}
const screenPlanets = [];
function render() {
  upgradeBodies();
  const F = frameAt(sim.theta);
  if (telescope) scopeCamera(); else computeCamera(F);
  const accent = hexToRgb(S.accent);
  const right = cam.basis.x, up = cam.basis.y;
  // the ray through the middle of the picture: straight ahead, moved by the lens shift (the full-screen shaders add x and y to it)
  const fwd = v3.sub(v3.mul(cam.basis.z, -1), v3.add(v3.mul(right, cam.sx * cam.tanX), v3.mul(up, cam.sy * cam.tanY)));
  const sunPos = v3.sub(F.Sun, v3.mul(F.nF, fabricDepth([0, 0]) * cam.fabric));
  const sunScale = 1 + (S.planetScale - 1) * 0.5;

  if (S.background === 0) nebula.step();
  stepBakes();   // bakes a few rows of the deep sky into its own target: before the scene target is bound
  gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo);
  gl.viewport(0, 0, W, Hh);
  gl.clearColor(0, 0, 0, 1); gl.clearDepth(1);
  gl.depthMask(true);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.bindVertexArray(emptyVAO);

  // ── sky ──
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  if (S.background === 0) {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, nebula.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, nebula.band); gl.activeTexture(gl.TEXTURE0);
    const inDisc = clamp((1250 - Math.hypot(cam.eye[0], cam.eye[2])) / 500, 0, 1) * clamp(1 - Math.abs(cam.eye[1]) / 420, 0, 1);
    nebDim += ((storyOf(activeShot) && window.OLX_STORIES ? window.OLX_STORIES.nebGain : 1) - nebDim) * expK(sim.dtReal || 0.016, 2.2);
    use(P.sky, { uNeb: 0, uBandT: 1, uFwd: fwd, uRight: right, uUp: up, uTan: [cam.tanX, cam.tanY], uGain: telescope ? 0.68 : nebDim,
      uBand: telescope ? 0.25 : storyOf(activeShot) ? 0.35 : 0.18 + 0.44 * inDisc });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  if (S.background < 2) {
    gl.bindVertexArray(sky.vao);
    const want = storyOf(activeShot) && window.OLX_STORIES && window.OLX_STORIES.skyDim ? window.OLX_STORIES.skyDim : 1;
    skyDim += (want - skyDim) * expK(sim.dtReal || 0.016, 1.5);
    use(P.skyStars, { uView: cam.view, uProj: cam.proj, uTime: sim.realTime, uScale: Math.max(1, pxScale), uGain: (0.55 + 0.45 * S.starDensity / 100) * skyDim });
    const skip = telescope ? sky.heroes : 0;
    gl.drawArrays(gl.POINTS, skip, skyCount()-skip);
    gl.bindVertexArray(emptyVAO);
  }

  const story = storyOf(activeShot);
  if (telescope) scopeBody();
  else if (story && window.OLX_STORIES) {
    screenPlanets.length = 0;
    window.OLX_STORIES.draw(story, { fwd, right, up, accent, W, Hh, pxScale, dt: sim.paused ? 0 : (sim.dtReal || 0) * (immersive ? 1 : S.timeSpeed) });
    gl.bindVertexArray(emptyVAO);
  } else {
  if (window.OLX_STORIES) window.OLX_STORIES.idle();
  // ── opaque bodies (premultiplied, depth written per pixel) ──
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const sunV = mulPoint(cam.view, sunPos);
  const sunRadius = SUN_R * sunScale;
  const sunBasis = { a1: F.r, a2: F.e2, axis: F.n };
  /* A star that is a few pixels wide has to be brilliant to read as a star; one that fills the view must not be, or it burns
     the picture and tires the eyes. Up close it settles to a level where its granulation and dark limb can be seen. */
  const sunPx = sunRadius * cam.focal / Math.max(v3.len(v3.sub(sunPos, cam.eye)), 1e-3) / pxScale;
  const sunEmis = (0.98 + 1.4 / (1 + (sunPx / 9) ** 2)) * (0.45 + 0.55 * S.sunGlow);
  drawBody(sunPos, sunRadius, 8, { uBasis: basisMat(sunBasis), uSpin: sim.realTime * 0.03, uEmis: sunEmis, uColor: [1, 0.8, 0.4], uSunV: sunV, uRingN: [0, 1, 0] });
  screenPlanets.length = 0;
  const ringJobs = [];
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  PLANETS.forEach((p, i) => {
    const pos = planetRenderPos(i, F);
    const R = p.size * S.planetScale;
    const b = bodyBasis(i, F);
    const ringN = mulDir(cam.view, b.axis);
    const pxR = drawBody(pos, R, i, {
      uBasis: basisMat(b), uSpin: sim.realTime * p.spin, uEmis: 1, uColor: trailColor(i), uSunV: sunV, uRingN: ringN,
    });
    screenPlanets.push({ i, pos, pxR });
    if (p.ring && pxR > 0.6) ringJobs.push({ i, pos, R, b });
    if (S.showMoons && MOONS[i] && pxR > 1.5) drawMoons(i, pos, R, b, F, sunV, pxR);
  });

  // ── black hole ──
  const bhD = v3.len(cam.eye);
  {
    const cv = mulPoint(cam.view, [0, 0, 0]);
    const z = Math.min(cv[2] + RS * 13, -cam.near * 1.05);
    const pr = cam.proj;
    const cz = pr[10] * z + pr[14], cw = pr[11] * z + pr[15];
    const depth = cw > 0 ? clamp((cz / cw) * 0.5 + 0.5, 0, 1) : 1;
    if (cw > 0 || bhD < RS * 16) {
      if (bhD > RS * 30 && cw > 0) {   // far away: only shade the pixels around the hole
        const ndcX = (pr[0] * cv[0] + pr[8] * cv[2]) / -cv[2], ndcY = (pr[5] * cv[1] + pr[9] * cv[2]) / -cv[2];
        const rpx = RS * 15 * cam.focal / Math.max(-cv[2] - RS * 14, 1) + 8;
        const x0 = Math.max(0, Math.floor((ndcX * 0.5 + 0.5) * W - rpx)), y0 = Math.max(0, Math.floor((ndcY * 0.5 + 0.5) * Hh - rpx));
        gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, Math.ceil(rpx * 2), Math.ceil(rpx * 2));
      }
      use(P.bh, { uCam: cam.eye, uFwd: fwd, uRight: right, uUp: up, uTan: [cam.tanX, cam.tanY], uRs: RS, uTime: (sim.realTime % 4000) + sim.T * 0.15,
        uDiskIn: 3.0, uDiskOut: 11.5, uDepth: depth, uBoost: 1 + sim.audio * 0.5, uBound: 13.0 });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
    }
  }

  // ── planetary rings (premultiplied, no depth write) ──
  gl.depthMask(false);
  ringJobs.forEach((j) => {
    const p = PLANETS[j.i];
    use(P.ring, { uLightTint: [1, 1, 1], uRingSeed: 0, uVP: cam.vp, uCenter: j.pos, uA1: j.b.a1, uA2: j.b.a2, uR: j.R, uOut: p.ring, uSun: sunPos, uCam: cam.eye, uN: j.b.axis,
      uType: j.i, uStyle: S.planetStyle, uTint: trailColor(j.i) });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  });

  // ── galaxy ──
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.bindVertexArray(galaxy.vao);
  const galU = { uVP: cam.vp, uRot: sim.galRot, uFocal: cam.focal, uTime: sim.realTime, uGain: (1.0 + sim.audio * 0.45) * lerp(0.15 + 0.5 * S.starDensity / 100, 1, clamp((cam.dist - 150) / 900, 0, 1)), uMaxStar: 4.5, uClear: clamp((1100 - v3.len(cam.eye)) / 600, 0, 1), uPx: Math.max(0.75, pxScale) };
  use(P.galaxy, galU);
  gl.drawArrays(gl.POINTS, 0, galaxy.nAdd);
  gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
  gl.drawArrays(gl.POINTS, galaxy.nAdd, galaxy.nDust);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.bindVertexArray(emptyVAO);

  // A single depth-tested point draw. Keep the diagram and story views clear.
  const beltGain = (1 - cam.fabric) * (1 - clamp((cam.dist - 80) / 120, 0, 1));
  if (S.showBelt && beltGain > 0.01) {
    use(P.belt, { uVP: cam.vp, uSun: F.Sun, uX: F.r, uY: F.e2, uNormal: F.n,
      uClock: sim.T, uPower: S.orbitModel === 1 ? 1 : 0.65, uFocal: cam.focal,
      uScale: Math.max(0.7, pxScale), uGain: beltGain });
    gl.drawArrays(gl.POINTS, 0, PHONE || DESK || GPU_TIER === 0 ? 1400 : 3600);
  }

  // ── galactic plane grid ──
  if (cam.grid > 0.01) {
    use(P.plane, { uVP: cam.vp, uSize: 1900, uColor: accent, uGain: 0.10 * cam.grid, uSunR: RG });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  const base = Object.assign(pathUniforms(F), { uVP: cam.vp, uViewport: [W, Hh], uFocal: cam.focal });
  const trailYears = cam.trail;
  const segs = [1500, 3000, 4500, 6500][S.quality] || 3000;
  const galacticP = TAU / omega();

  // ── galactic orbit ring + drop lines ──
  const ringGain = 0.10 + 0.25 * cam.grid;
  drawTrail(base, { uR: 0, uPhase: 0, uW: 0, uAge0: -galacticP * 0.5, uAge1: galacticP * 0.5, uWidth: 1.3 * pxScale, uWorldW: 0.08,
    uColor: [0.75, 0.8, 1.0], uColor2: [0.75, 0.8, 1.0], uGain: ringGain * (1 - cam.fabric), uFadePow: 0, uHead: 0, uClear: 0, uDash: 0, uStyle: 1 }, 2048);
  if (S.showDropLines && cam.fabric < 0.98) {
    const N = 110;
    use(P.drop, Object.assign(pathUniforms(F), { uVP: cam.vp, uViewport: [W, Hh], uStep: trailYears * 1.1 / N, uCount: N, uWidth: 1.4 * pxScale,
      uColor: [0.75, 0.82, 1.0], uGain: 0.16 * (1 - cam.fabric) }));
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, N);
  }

  // ── sun path: past (fading) and ahead (dashed) ──
  const sunCol = [1.0, 0.78, 0.42];
  drawTrail(base, { uR: 0, uPhase: 0, uW: 0, uAge0: 0, uAge1: trailYears * 1.25, uWidth: 2.2 * pxScale, uWorldW: 0.16, uColor: sunCol, uColor2: [1, 0.5, 0.2],
    uGain: 0.9 * (1 - cam.fabric), uFadePow: 1.3, uHead: 0, uDash: 0, uStyle: 0, uHeadP: sunPos, uClear: SUN_R * sunScale * 1.6 }, 420);
  drawTrail(base, { uR: 0, uPhase: 0, uW: 0, uAge0: 0, uAge1: -trailYears * 0.6, uWidth: 1.6 * pxScale, uWorldW: 0.1, uColor: sunCol, uColor2: sunCol,
    uGain: 0.45 * (1 - cam.fabric), uFadePow: 1.0, uHead: 0, uDash: 38, uStyle: 1, uHeadP: sunPos, uClear: SUN_R * sunScale * 1.6 }, 380);

  // ── planet helices ──
  const tGain = cam.gain * (1 - 0.88 * cam.follow.x) * (1 - cam.fabric) * (1 + sim.audio * 0.35);
  if (tGain > 0.003) {
    const width = (S.trailStyle === 1 ? 2.2 : S.trailStyle === 2 ? 5 : 7.5) * pxScale;
    PLANETS.forEach((p, i) => {
      const c = trailColor(i);
      drawTrail(base, { uR: p.R, uPhase: sim.phases[i], uW: wOf(p), uAge0: 0, uAge1: trailYears, uWidth: width, uWorldW: S.trailStyle === 1 ? 0.06 : 0.16,
        uColor: c, uColor2: v3.lerp(c, [0.35, 0.2, 0.6], 0.55), uGain: tGain * (S.trailStyle === 1 ? 2.2 : 1.35), uFadePow: 1.15, uHead: 1.2, uDash: 0, uStyle: S.trailStyle,
        uHeadP: planetRenderPos(i, F), uDots: trailYears * (Math.abs(wOf(p)) / TAU * 14 + 5), uClear: p.size * S.planetScale * (p.ring ? p.ring : 1) }, segsFor(trailYears, wOf(p), segs));
    });
  }

  // ── spacetime fabric ──
  if (cam.fabric > 0.01) {
    gl.bindVertexArray(fabricMesh.vao);
    use(P.fabric, { uVP: cam.vp, uSun: F.Sun, uE1: F.r, uE2: F.e2, uN: F.nF, uL: FAB_L, uMass: fabM, uSpacing: 2.4, uGain: cam.fabric, uDK: cam.fabric,
      uTime: sim.realTime, uScroll: [0, -sim.scrollY], uColor: [0.55, 0.32, 1.0], uOrb: PLANETS.map((p) => p.R), uWave: [0, 0, 0, 0] });
    gl.drawElements(gl.TRIANGLES, fabricMesh.count, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(emptyVAO);
  }

  // ── heliosphere ──
  if (cam.helio > 0.01) {
    const m = F.m;
    const b1 = v3.norm(v3.cross(m, [0, 1, 0])), b2 = v3.cross(b1, m);
    const R0 = 62;
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(helioMesh.vao);
    [[0.58, 1, 0.45], [1.0, 0, 0.6], [1.38, 2, 0.32]].forEach(([scale, layer, g]) => {
      use(P.helio, { uVP: cam.vp, uSun: sunPos, uM: m, uB1: b1, uB2: b2, uR0: R0, uScale: scale, uTime: sim.realTime, uCam: cam.eye, uGain: cam.helio * g, uLayer: layer });
      gl.drawElements(gl.TRIANGLES, helioMesh.count, gl.UNSIGNED_INT, 0);
    });
    gl.bindVertexArray(emptyVAO);
    use(P.ism, { uVP: cam.vp, uViewport: [W, Hh], uSun: sunPos, uM: m, uB1: b1, uB2: b2, uR0: R0, uTime: sim.realTime, uGain: cam.helio * 0.2 });
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 380);
  }

  // ── sun corona ──
  {
    const d = v3.len(v3.sub(sunPos, cam.eye));
    const q = clamp(sunRadius * 7.5, 30 * pxScale * d / cam.focal, Math.max(sunRadius * 2.2, 0.30 * Hh * d / cam.focal));   // never wider than a third of the view
    use(P.corona, { uView: cam.view, uProj: cam.proj, uCenter: sunPos, uQuad: q, uDisc: sunRadius / q, uTime: sim.realTime, uGain: S.sunGlow, uAudio: sim.audio, uTint: [1.0, 0.72, 0.38] });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  }
  gl.disable(gl.SCISSOR_TEST);
  gl.depthMask(true);
  gl.disable(gl.DEPTH_TEST);

  // ── bloom ──
  gl.disable(gl.BLEND);
  const fx = S.bloom > 0.001, BLOOM_REACH = 0.74;   // each wider ring of the bloom carries less light than the one inside it, so the glow stays near its source
  if (fx) {
    const b0 = bloom[0];
    gl.bindFramebuffer(gl.FRAMEBUFFER, b0.fbo); gl.viewport(0, 0, b0.w, b0.h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, scene.tex);
    use(P.pre, { uTex: 0, uTexel: [0.5 / W, 0.5 / Hh], uThresh: HAS_FLOAT ? 0.85 : 0.6 });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    for (let i = 1; i < bloom.length; i++) {
      const src = bloom[i - 1], dst = bloom[i];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo); gl.viewport(0, 0, dst.w, dst.h);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      use(P.down, { uTex: 0, uTexel: [0.5 / src.w, 0.5 / src.h] });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = bloom.length - 1; i > 0; i--) {
      const src = bloom[i], dst = bloom[i - 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo); gl.viewport(0, 0, dst.w, dst.h);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      use(P.up, { uTex: 0, uTexel: [0.5 / src.w, 0.5 / src.h], uW: BLOOM_REACH });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
  }

  // ── composite ──
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, W, Hh);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, scene.tex);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, bloom[0].tex);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, bloom[bloom.length - 1].tex);
  use(P.comp, { uScene: 0, uBloom: 1, uTiny: 2, uEye: fx ? 0.55 : 0, uBloomStr: fx ? S.bloom * 0.16 : 0, uExposure: S.exposure * 1.05 * (telescope ? 1 : fade * fade), uTone: S.toneMap, uTime: sim.realTime,
    uGrain: S.cinematicFx ? 1 : 0, uVig: S.cinematicFx ? 0.55 : 0.15, uCA: S.cinematicFx ? 0.0035 : 0, uRes: [W, Hh] });
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.activeTexture(gl.TEXTURE0);

  if (telescope) return;
  if (!storyOf(activeShot)) updateLabels(F, sunPos);
  layoutLabels(sim.dtReal || 0);
  if (hooks.onFrame) hooks.onFrame();
}
const hooks = { onFrame: null };
function basisMat(b) { return new Float32Array([b.a1[0], b.a1[1], b.a1[2], b.a2[0], b.a2[1], b.a2[2], b.axis[0], b.axis[1], b.axis[2]]); }

/* ───────────────────────── labels ───────────────────────── */
const labelLayer = $('labels');
function mkLabel(cls) { const el = document.createElement('div'); el.className = 'lbl ' + cls; el.innerHTML = '<span class="tick"></span><div class="n"></div><div class="d"></div>'; labelLayer.appendChild(el); return el; }
const labels = {
  planets: PLANETS.map((p) => { const el = mkLabel('planet'); el.style.setProperty('--c', `rgb(${p.col.map((x) => Math.round(x * 255)).join(',')})`); return el; }),
  sun: mkLabel('sun'), bh: mkLabel('bh'), arrow: mkLabel('arrow'), today: mkLabel('event today'),
  events: EVENTS.map(() => mkLabel('event')),
};
labels.arrow.innerHTML = '<div class="n"><span class="tx"></span><span class="ar">➝</span></div>';
function setLabelText() {
  const l = L(), en = T.en, both = bi();
  PLANETS.forEach((p, i) => {
    const el = labels.planets[i];
    el.querySelector('.n').textContent = S.language === 1 ? p.en : both ? `${p.ar} · ${p.en}` : p.ar;
    el.querySelector('.d').textContent = S.language === 1 ? p.hEn : both ? `${p.hAr} · ${p.hEn}` : p.hAr;
  });
  labels.bh.querySelector('.n').textContent = both ? `${T.ar.bh} · \u2066${en.bh}\u2069` : l.bh;
  labels.bh.querySelector('.d').textContent = l.bhD;
  labels.arrow.querySelector('.tx').textContent = both ? `${T.ar.dir} · ${en.dir}` : l.dir;
  labels.today.querySelector('.n').textContent = both ? `${T.ar.today} · ${en.today}` : l.today;
  labels.today.querySelector('.d').textContent = both ? `${T.ar.todayD} · ${en.todayD}` : l.todayD;
  EVENTS.forEach((e, i) => {
    labels.events[i].querySelector('.n').textContent = S.language === 1 ? e.en : both ? `${e.ar} · ${e.en}` : e.ar;
    labels.events[i].querySelector('.d').textContent = l.ago(e.myr);
  });
}
/* Labels are asked for while the scene is drawn and laid out together at the end of the frame, so none covers another:
   each one tries its usual side, then the other sides, and fades out if there is no room. The interface panels count as
   taken space too. A label keeps the side it has as long as that side works, and glides when it has to move. */
const askedLabels = [], everLabels = new Set();
let sunBox = null, labelEpoch = 0, panelBoxes = [], panelT = 0;
/* a cut: the names of the scene that has gone leave with it, at once, instead of fading over the next one */
function clearLabels() {
  panelT = 0; askedLabels.length = 0; everLabels.clear();
  const all = [...labelLayer.children];                  // also those already on their way out, whose fade has not ended
  all.forEach((el) => { el.style.transition = 'none'; el.style.opacity = 0; el._op = '0'; el._a = 0; el._n = null; });
  void labelLayer.offsetWidth; all.forEach((el) => { el.style.transition = ''; });
}
function place(el, p, alpha, dx, dy, center, pri) {
  if (!p || alpha < 0.02) return;
  el._ask = { x: p.x, y: p.y, a: alpha, gap: Math.max(dx || 0, 0), up: dy || 0, center: !!center, pri: pri || 0 };
  askedLabels.push(el);
}
function layoutLabels(dt) {
  const iw = viewW, ih = viewH, k = dt > 0 ? 1 - Math.exp(-dt * 8) : 1;
  panelT -= dt;
  if (panelT <= 0) {
    panelT = 0.4; panelBoxes = [];
    document.querySelectorAll('.modes, .legend, .telemetry, .caption, .clock, .brand, #tools, #openStories, [data-solid]').forEach((e) => {
      const st = getComputedStyle(e); if (st.display === 'none' || st.visibility === 'hidden' || +st.opacity < 0.1 || (e.closest('#hud') && hud.classList.contains('hidden'))) return;
      const b = e.getBoundingClientRect(); if (b.width > 4 && b.height > 4) panelBoxes.push([b.left - 4, b.top - 4, b.right + 4, b.bottom + 4]);
    });
  }
  const boxes = panelBoxes.slice(), hit = (b) => boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
  // Reserve the projected discs too, especially when several planets align.
  if (!storyOf(activeShot) && sunBox) boxes.push(sunBox);
  if (!storyOf(activeShot)) for (const body of screenPlanets) {
    const p = project(cam.vp, body.pos), r = Math.max(4, body.pxR * viewW / W);
    if (p) boxes.push([p.x-r, p.y-r, p.x+r, p.y+r]);
  }
  askedLabels.sort((a, b) => b._ask.pri - a._ask.pri);
  const live = new Set(askedLabels);
  for (const el of askedLabels) {
    const q = el._ask, key = labelEpoch + '|' + el.className;
    if (el._txt !== el.textContent.length || el._key !== key) { el._txt = el.textContent.length; el._key = key; el._w = el.offsetWidth; el._h = el.offsetHeight; }
    const w = el._w, h = el._h, g = q.gap + 4;
    // [left edge, top edge, tick on the right-hand side?]
    const spots = q.center
      ? [[q.x - w / 2, q.y + q.up - h, 0], [q.x - w / 2, q.y - q.up + 14, 0], [q.x + 14, q.y - h / 2, 0], [q.x - w - 14, q.y - h / 2, 1]]
      : [[q.x + g, q.y - h / 2, 0], [q.x - g - w, q.y - h / 2, 1], [q.x + g, q.y - h * 1.15, 0], [q.x + g, q.y + h * 0.15, 0], [q.x - g - w, q.y - h * 1.15, 1], [q.x - g - w, q.y + h * 0.15, 1]];
    let pick = -1; const order = el._spot > 0 && el._spot < spots.length ? [el._spot].concat(spots.map((_, i) => i).filter((i) => i !== el._spot)) : spots.map((_, i) => i);
    for (const i of order) {
      const s = spots[i], b = [s[0] - 3, s[1] - 1, s[0] + w + 3, s[1] + h + 1];
      if (b[0] < 2 || b[2] > iw - 2 || b[1] < 2 || b[3] > ih - 2 || hit(b)) continue;
      pick = i; boxes.push(b); break;
    }
    const seen = el._a > 0.02 && el._spot === pick, spot = pick < 0 ? (el._spot || 0) : pick, s = spots[spot] || spots[0], ox = s[0] - q.x, oy = s[1] - q.y;
    el._spot = spot;
    el._ox = seen ? el._ox + (ox - el._ox) * k : ox; el._oy = seen ? el._oy + (oy - el._oy) * k : oy;
    el._a = pick < 0 ? 0 : q.a;
    el.classList.toggle('flip', !!s[2]);
    el.style.transform = `translate(${(q.x + el._ox).toFixed(1)}px, ${(q.y + el._oy).toFixed(1)}px)`;
    const op = el._a.toFixed(2); if (el._op !== op) { el._op = op; el.style.opacity = op; }
    el._n = el._a > 0.02 ? { x: (q.x + el._ox) / iw, y: (q.y + el._oy) / ih, w: w / iw, h: h / ih, a: el._a, flip: !!s[2] } : null;
    everLabels.add(el);
  }
  everLabels.forEach((el) => { if (!live.has(el)) { el._a = 0; el._n = null; if (el._op !== '0') { el._op = '0'; el.style.opacity = 0; } everLabels.delete(el); } });
  askedLabels.length = 0;
}
function updateLabels(F, sunPos) {
  const show = S.showLabels && S.hudLayout !== 2 ? fade : 0;
  const vp = cam.vp, d = cam.dist;
  const near = show * clamp((620 - d) / 260, 0, 1);
  const s = Math.max(0.75, viewH / 1080);
  screenPlanets.forEach((sp) => {
    const pr = project(vp, sp.pos);
    const off = Math.max(sp.pxR * viewW / W, 3) + 6 * s;
    place(labels.planets[sp.i], pr, near * (cam.followIdx >= 0 && cam.followIdx !== sp.i ? 0.45 : 1), off, 0, false, cam.followIdx === sp.i ? 9 : 5);
  });
  const sp = project(vp, sunPos);
  const sunName = labels.sun.querySelector('.n'), sunD = labels.sun.querySelector('.d');
  const far = d > 700;
  const l = L();
  const name = far ? (bi() ? `${T.ar.solar} · ${T.en.solar}` : l.solar) : (bi() ? `${T.ar.sun} · ${T.en.sun}` : l.sun);
  if (sunName.textContent !== name) sunName.textContent = name;
  if (sunD.textContent !== l.sunD) sunD.textContent = l.sunD;
  const sr = sp ? Math.max(5, SUN_R * (0.5 + S.planetScale * 0.5) * cam.focal / sp.w * viewW / W) : 0;
  sunBox = sp && [sp.x-sr, sp.y-sr, sp.x+sr, sp.y+sr];
  place(labels.sun, sp, show * (1 - cam.fabric * 0.5), 0, -sr-6*s, true, 7);
  // direction of motion arrow
  const ahead = frameAt(sim.theta + Math.min(cam.trail * 0.45, 400) * omega());
  const ap = project(vp, ahead.Sun);
  if (ap && sp) {
    const ang = Math.atan2(ap.y - sp.y, ap.x - sp.x);
    labels.arrow.querySelector('.ar').style.transform = `rotate(${ang}rad)`;
  }
  place(labels.arrow, ap, show * (1 - cam.fabric) * 0.9, 0, -10 * s, true, 3);
  // black hole
  const bp = project(vp, [0, RS * 7, 0]);
  place(labels.bh, bp, show * clamp((cam.grid + (activeShot === 4 ? 1 : 0)), 0, 1), 0, -8 * s, true, 6);
  // extinction markers along the past galactic orbit
  const extA = show * cam.ext;
  const tNow = sim.thetaU;
  const gMyr = (tNow - THETA0) / TAU * GAL_YEAR_MYR;
  EVENTS.forEach((e, i) => {
    const th = THETA0 - TAU * e.myr / GAL_YEAR_MYR;
    const pos = frameAt(th).Sun;
    place(labels.events[i], project(vp, pos), extA, 0, 0, true, 2);
    if (i === 0) {
      const x = gMyr.toFixed(1);   // the present-day marker counts the simulated time that has passed since it
      labels.today.querySelector('.d').textContent = gMyr < 0.05 ? l.todayD : S.language === 1 ? `${x} Myr since then` : `مرّ عليه ${x} مليون سنة`;
    }
  });
  place(labels.today, project(vp, frameAt(THETA0).Sun), extA, 0, 0, true, 4);
}

/* ───────────────────────── HUD ───────────────────────── */
const hud = $('hud');
function applyLanguage() {
  const l = L();
  document.documentElement.lang = S.language === 1 ? 'en' : 'ar';
  document.documentElement.dir = S.language === 1 ? 'ltr' : 'rtl';
  hud.classList.toggle('bi', bi());
  $('subtitle').textContent = bi() ? `${T.ar.subtitle} · ${T.en.subtitle}` : l.subtitle;
  $('teleGrid')._by = '';
  $('teleTitle').textContent = bi() ? `${T.ar.tele} · ${T.en.tele}` : l.tele;
  buildModes(); buildLegend(); buildTelemetry(); setLabelText(); updateCaption(true);
}
/* one drawn sign per scene, all on the same 24-unit grid and line weight */
const MODE_ICONS = [
  'M4 10h16v9H4zM4 10l1-4.500 15.500-1.500.500 3.500zM9 5.200l1.500 3.900M14 4.700l1.500 3.900',
  'M7.500 12a2.700 2.700 0 1 1-5.400 0 2.700 2.700 0 0 1 5.400 0M8 12c1.300-6 3.200-6 4.500 0s3 6 4.300 0 2.700-5 4.700-3',
  'M2 12c1.700-6 3.300-6 5 0s3.300 6 5 0 3.300-6 5 0 3.300 6 5 0',
  'M12 12.500c-1.500-1.600.6-3.600 2.500-2.300 2.700 1.900.7 6-2.900 5.600-5-.500-6.200-6.500-2.200-9.200 5.200-3.400 12 .400 11.800 6.400M12 11.500c1.500 1.600-.6 3.600-2.500 2.300-2.700-1.900-.7-6 2.900-5.600',
  'M15.800 12a3.800 3.800 0 1 1-7.600 0 3.800 3.800 0 0 1 7.600 0M8.300 11c-3.700.500-6.300 1.300-6.300 2.300 0 1.500 4.500 2.400 10 2.400s10-.9 10-2.400c0-1-2.600-1.800-6.300-2.300',
  'M21 7.500C18 5.200 15 4 11.500 4a8 8 0 0 0 0 16c3.500 0 6.500-1.200 9.500-3.500M13 12a1.500 1.500 0 1 1-3 0 1.500 1.500 0 0 1 3 0',
  'M2 7c5 0 7 10 10 10S17 7 22 7M2 12c3.500 0 5 6.500 10 8.500M22 12c-3.500 0-5 6.500-10 8.500M7 7.500 6 16M17 7.500l1 8.500M13.500 8.500a1.500 1.500 0 1 1-3 0 1.500 1.500 0 0 1 3 0',
  'M12 2.500v19M2.500 12h19M9.500 5 12 2.500 14.500 5M9.500 19l2.500 2.500 2.500-2.500M5 9.500 2.500 12 5 14.500M19 9.500l2.500 2.500-2.500 2.500',
  'M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M13.200 10.200 18 2.500l3.500 3.500-7.700 4.800M10.800 13.800 6 21.500 2.500 18l7.700-4.800',
  'M13.500 12a1.500 1.500 0 1 1-3 0 1.500 1.500 0 0 1 3 0M17 12c0 1.700-2.200 3-5 3s-5-1.300-5-3 2.200-3 5-3 5 1.300 5 3M22 12c0 3.300-4.500 6-10 6S2 15.300 2 12s4.500-6 10-6 10 2.700 10 6',
  'M12 2v5M12 17v5M2 12h5M17 12h5M4.900 4.900l3.600 3.600M15.500 15.500l3.600 3.600M4.900 19.100l3.600-3.600M15.500 8.500l3.600-3.600M13.200 12a1.200 1.200 0 1 1-2.400 0 1.200 1.200 0 0 1 2.400 0',
  'M15.300 6.500a3.300 3.300 0 1 1-6.600 0 3.300 3.300 0 0 1 6.600 0M9.300 16.500a3.300 3.300 0 1 1-6.600 0 3.300 3.300 0 0 1 6.600 0M21.300 16.500a3.300 3.300 0 1 1-6.600 0 3.300 3.300 0 0 1 6.600 0',
  'M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M22 12h.010',
  'M13.500 12a1.500 1.500 0 1 1-3 0 1.500 1.500 0 0 1 3 0M8.200 8.200a5.400 5.400 0 0 0 0 7.600M15.800 8.200a5.400 5.400 0 0 1 0 7.600M5 5a9.900 9.900 0 0 0 0 14M19 5a9.900 9.900 0 0 1 0 14',
  'M4.500 14.500a1.200 1.200 0 1 1-2.400 0 1.200 1.200 0 0 1 2.400 0M11 13.200a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0M22 10.500a5 5 0 1 1-10 0 5 5 0 0 1 10 0M2 19h20',
  'M2 17h20M5.500 17a6.500 6.500 0 0 1 13 0M12 4v3M4.200 8.200l2 2M19.800 8.200l-2 2M6 21h12',
  'M21.500 12a9.500 9.500 0 1 1-19 0 9.500 9.500 0 0 1 19 0M15.800 8.200l-2.300 5.300-5.300 2.300 2.300-5.300z',
  'M12 3l1.700 5.300L19 10l-5.300 1.700L12 17l-1.700-5.300L5 10l5.300-1.700zM4 19.500c4.500 2 11.500 2 16 0',
  'M14.300 12.500a2.300 2.300 0 1 1-4.600 0 2.300 2.300 0 0 1 4.600 0M20 5.500c1.500 2-1.300 6.500-6.200 10.100S4 20.500 2.800 19s1.300-6.500 6.200-10.100 9.500-5.400 11-3.400M12 6V2M10 3.700 12 1.700l2 2',
  'M12 5v-.010M16.900 7.100l.010-.010M19 12h.010M16.900 16.900l.010.010M12 19v.010M7.100 16.900l-.010.010M5 12h-.010M7.100 7.100l-.010-.010M12 1.500v1M12 21.500v1M1.500 12h1M21.500 12h1M4.500 4.500l.700.700M18.800 18.800l.700.700M4.500 19.500l.700-.700M18.800 5.200l.700-.700',
  'M9.500 17.500a3 3 0 1 1-6 0 3 3 0 0 1 6 0M8 14.500 21 3M10 17 19.500 10.500M5.500 13.500 12 4.500',
  'M2.500 8 8 6.500l3.500 3L10.500 14l-5-1.500zM11.500 9.500 16 9l5.500-3.500M2.500 8h.010M8 6.500h.010M10.500 14h.010M5.500 12.500h.010M16 9h.010M21.500 5.500h.010M4 20h16',
  'M20.500 6.500c2.300 3-.5 8-6 11.300s-10.700 3.700-12 .7 2-7.700 7-11 9.500-3.500 11-1M7.500 15.500a1 1 0 1 1-2 0 1 1 0 0 1 2 0M19.500 5h.010',
  'M21.500 12a9.500 9.500 0 1 1-19 0 9.500 9.500 0 0 1 19 0M13.200 12a1.200 1.200 0 1 1-2.400 0 1.200 1.200 0 0 1 2.400 0M12 6.500v.010M12 17.500v.010M6.500 12h.010M17.500 12h.010',
  'M21.500 12a9.500 9.500 0 1 1-9.500-9.500M12 6.500V12l4 2.500M18.500 2.500l.8 2.200 2.200.800-2.200.800-.8 2.200-.8-2.200-2.200-.8 2.200-.800z',
  'M13.500 8.500c1.500 2.500-.3 5.500-3.500 7s-6.500 1.200-7.500-1 .500-5 3.700-6.500 6-1.700 7.300.500M10.500 15.500c-1.500-2.500.3-5.500 3.500-7s6.500-1.200 7.500 1-.5 5-3.700 6.500-6 1.700-7.300-.500',
  'M19.500 14.500A8 8 0 1 1 10 4a6.500 6.500 0 0 0 9.500 10.500M17.500 4l.7 1.800 1.800.7-1.800.7-.7 1.800-.7-1.800-1.800-.7 1.800-.7z',
];
const modeIcon = (i) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${MODE_ICONS[i]}"/></svg>`;
let modeTab = 0;
function buildModes() {
  const l = L(), el = $('modes');
  el.innerHTML = '';
  const tabs = document.createElement('div'); tabs.className = 'mode-tabs';
  l.tabs.forEach((t, i) => {
    const b = document.createElement('button'); b.className = 'mode-tab' + (i === modeTab ? ' on' : ''); b.textContent = bi() ? T.ar.tabs[i] : t;
    b.addEventListener('click', (e) => { e.stopPropagation(); modeTab = i; buildModes(); });
    tabs.appendChild(b);
  });
  el.appendChild(tabs);
  l.modes.forEach((name, i) => {
    if (tabOf(i) !== modeTab) return;
    const b = document.createElement('button');
    b.className = 'mode-btn';
    b.dataset.mode = i;
    b.innerHTML = `<span class="ic">${modeIcon(i)}</span><span class="lb">${bi() ? `${T.ar.modes[i]}<em class="en2">${T.en.modes[i]}</em>` : name}</span><span class="k">${i < 8 ? i : ''}</span>`;
    b.addEventListener('click', (e) => { e.stopPropagation(); selectMode(i); });
    el.appendChild(b);
  });
  updateModeButtons();
}
function updateModeButtons() {
  document.querySelectorAll('.mode-btn').forEach((b) => {
    const m = +b.dataset.mode;
    const on = m === S.viewMode, fresh = on && !b.classList.contains('active');
    b.classList.toggle('active', on);
    if (fresh) {        // bring the chosen scene to the middle of its list: a column on a wide screen, a strip on a phone
      const list = b.parentNode, q = list.getBoundingClientRect(), r = b.getBoundingClientRect();
      list.scrollBy(r.left + r.width / 2 - q.left - q.width / 2, r.top + r.height / 2 - q.top - q.height / 2);
    }
    b.classList.toggle('playing', S.viewMode === 0 && m === activeShot);
  });
}
function buildLegend() {
  const el = $('legend');
  el.innerHTML = '';
  PLANETS.forEach((p, i) => {
    const r = document.createElement('div');
    r.tabIndex = 0;
    r.setAttribute('role', 'button');
    r.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); r.click(); }
    });
    r.className = 'leg-row'; r.dataset.i = i;
    const c = trailColor(i).map((x) => Math.round(Math.min(1, x) * 255)).join(',');
    r.style.setProperty('--c', `rgb(${c})`);
    r.innerHTML = `<span class="sw"></span><span class="nm">${S.language === 1 ? p.en : p.ar}${bi() ? `<em class="en2">${p.en}</em>` : ''}</span><span class="hx">${S.language === 1 ? p.hEn : p.hAr}${bi() ? `<em class="en2">${p.hEn}</em>` : ''}</span>`;
    r.addEventListener('click', (e) => { e.stopPropagation(); followPlanet(cam.followIdx === i ? -1 : i); });
    el.appendChild(r);
  });
}
const teleKeys = ['speed', 'height', 'gtime', 'dist', 'lon', 'moved'];
function buildTelemetry() {
  const l = L(), g = $('teleGrid');
  g.innerHTML = ''; g._by = '';
  teleKeys.forEach((k) => {
    const d = document.createElement('div'); d.className = 'tv';
    d.innerHTML = `<div class="l">${l[k]}</div><div class="v" id="tv_${k}"></div>`;
    g.appendChild(d);
  });
}
let lastCaption = '';
function updateCaption(force) {
  const id = cam.followIdx >= 0 ? 'follow' : SHOTS[activeShot].id;
  const dc = window.OLX_STORIES && window.OLX_STORIES.caption, dyn = id !== 'follow' && dc && dc.id === id ? dc : null;
  const key = id + S.language + cam.followIdx + (dyn ? '#' + dyn.v : '');
  if (!force && key === lastCaption) return;
  lastCaption = key;
  const cap = $('caption');
  const ar = dyn ? dyn.ar : T.ar.shots[id], en = dyn ? dyn.en : T.en.shots[id], cur = S.language === 1 ? en : ar;
  let name = cur[0];
  if (id === 'follow') { const p = PLANETS[cam.followIdx]; name += ' — ' + (S.language === 1 ? p.en : p.ar); }
  $('shotName').textContent = bi() ? `${ar[0]}${id === 'follow' ? ' — ' + PLANETS[cam.followIdx].ar : ''}` : name;
  $('shotDesc').innerHTML = bi() ? `${ar[1]}<span class="en">${en[1]}</span>` : cur[1];
  $('shotIndex').textContent = S.viewMode === 0 ? (S.language === 1 ? T.en : T.ar).modes[0] : '';
  cap.classList.remove('swap'); void cap.offsetWidth; cap.classList.add('swap');
}
/* A reading that holds Arabic words runs from right to left. Its figures and Latin units keep their own order,
   so a date reads 28 يوليو 2061 and a share reads أحدب متناقص 87%. */
function reading(html) {
  if (S.language === 1 || !/[\u0600-\u06ff]/.test(html)) return html;
  return `<bdi dir="rtl">${html.replace(/<[^>]*>|(?:[+−~≈×#]\s?)?\d[\d,.:–°″′%×⁰¹²³⁴-⁹]*(?:\s?[A-Za-z☉]+)?/g, (m) => (m[0] === '<' ? m : `<bdi dir="ltr">${m}</bdi>`))}</bdi>`;
}
function fmt(n, d) { return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
let hudTimer = 1, fpsAcc = 0, fpsN = 0, fps = 60;
function updateHud(dt) {
  if (immersive) return;                       // the story player has its own text; the panels underneath are hidden
  fpsAcc += dt; fpsN++;
  hudTimer += dt;
  $('shotProgress').style.width = (S.viewMode === 0 && cam.followIdx < 0 ? clamp(shotTimer / directorHold(), 0, 1) * 100 : 100) + '%';
  if (hudTimer < 0.2) return;
  hudTimer = 0;
  if (fpsAcc > 1) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
  const l = L();
  if (storyOf(activeShot) && window.OLX_STORIES) window.OLX_STORIES.hud(storyOf(activeShot), $('teleGrid'), S.language);
  const F = frameAt(sim.theta);
  const h = S.waveAmplitude > 0 ? F.Sun[1] / S.waveAmplitude * 85 : 0;
  const gMyr = (sim.thetaU - THETA0) / TAU * GAL_YEAR_MYR;
  const ly = gMyr * 767;
  const set = (k, raw) => { const e = $('tv_' + k), html = reading(raw); if (e && e.innerHTML !== html) e.innerHTML = html; };
  set('speed', `230 <small>km/s</small>`);
  set('height', `<span class="${h >= 0 ? 'c' : 'a'}">${h >= 0 ? '+' : '−'}${fmt(Math.abs(h), 1)}</span> <small>${l.ly} ${h >= 0 ? '▲' : '▼'}</small>`);
  set('gtime', `${fmt(gMyr, 2)} <small>${l.myr}</small>`);
  set('dist', ly > 10000 ? `${fmt(ly / 1000, 1)} <small>${l.kly}</small>` : `${fmt(ly, 0)} <small>${l.ly}</small>`);
  set('lon', `${fmt(((sim.thetaU - THETA0) * 180 / Math.PI) % 360, 2)}°`);
  set('moved', `<span class="a">${fmt(230 * sim.realTime, 0)}</span> <small>km</small>`);
  $('teleFoot').textContent = `${Math.round(fps)} FPS · ${W}×${Hh}${drs < 0.99 ? ' (auto ' + Math.round(drs * 100) + '%)' : ''} · ${HAS_FLOAT ? 'HDR16F' : 'LDR'} · GPU${GPU_TIER} · ${(galaxy.nAdd / 1000).toFixed(0)}k ★${sim.paused ? ' · ⏸' : ''}`;
  drawWave(F);
  // clock
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0'), mm = String(now.getMinutes()).padStart(2, '0'), ss = String(now.getSeconds()).padStart(2, '0');
  const tHtml = `${hh}:${mm}<small>${ss}</small>`;
  if ($('clockTime').innerHTML !== tHtml) $('clockTime').innerHTML = tHtml;
  const dl = S.language === 1 ? T.en : T.ar;
  $('clockDate').textContent = `${dl.days[now.getDay()]} · ${now.getDate()} ${dl.months[now.getMonth()]} ${now.getFullYear()}`;
  updateCaption(false);
  document.querySelectorAll('.leg-row').forEach((r) => r.classList.toggle('on', +r.dataset.i === cam.followIdx));
}
const waveCtx = $('wave').getContext('2d');
function drawWave() {
  const c = waveCtx, w = c.canvas.width, h = c.canvas.height;
  c.clearRect(0, 0, w, h);
  c.strokeStyle = 'rgba(160,190,255,.18)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
  const K = S.waveCount, span = Math.PI * 0.9;
  const grad = c.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, 'rgba(127,220,255,0)'); grad.addColorStop(0.5, S.accent); grad.addColorStop(1, 'rgba(127,220,255,.15)');
  c.strokeStyle = grad; c.lineWidth = 2;
  c.beginPath();
  for (let x = 0; x <= w; x += 2) {
    const th = sim.theta + (x / w - 0.5) * span;
    const y = h / 2 - Math.sin(K * th) * (h * 0.38);
    x === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
  }
  c.stroke();
  const y0 = h / 2 - Math.sin(K * sim.theta) * (h * 0.38);
  c.fillStyle = '#fff'; c.shadowColor = S.accent; c.shadowBlur = 12;
  c.beginPath(); c.arc(w / 2, y0, 4, 0, TAU); c.fill(); c.shadowBlur = 0;
}
let toastT = 0;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1600); }
function applyHud() {
  hud.classList.toggle('hidden', S.hudLayout === 2);
  hud.classList.toggle('minimal', S.hudLayout === 1);
  document.documentElement.style.setProperty('--hud-opacity', S.hudOpacity);
  $('clock').classList.toggle('off', !S.showClock);
  const rgb = hexToRgb(S.accent).map((x) => Math.round(x * 255));
  document.documentElement.style.setProperty('--accent', `rgb(${rgb.join(',')})`);
  document.documentElement.style.setProperty('--accent-rgb', rgb.join(','));
}

/* ───────────────────────── interaction ───────────────────────── */
function selectMode(i) {
  S.viewMode = clamp(i | 0, 0, SHOTS.length - 1);
  cam.followIdx = -1;
  const tab = tabOf(S.viewMode); if (tab !== modeTab && S.viewMode !== 0) { modeTab = tab; buildModes(); }
  if (S.viewMode === 0) { directorIdx = 0; setShot(DIRECTOR_ORDER[0]); } else setShot(S.viewMode);
  window.dispatchEvent(new CustomEvent('olx:prop', { detail: { name: 'viewMode', value: S.viewMode } }));
}
function followPlanet(i) {
  if (storyOf(activeShot)) { cam.followIdx = -1; return; }
  if (i >= 0) { cam.followIdx = i; cam.lastFollow = i; cam.zoom = 0; cam.userYaw = 0; cam.userPitch = 0; toast(L().toastFollow + (S.language === 1 ? PLANETS[i].en : PLANETS[i].ar)); }
  else cam.followIdx = -1;
  updateCaption(true);
}
let drag = null;
canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  cam.hoverX = e.clientX / window.innerWidth * 2 - 1; cam.hoverY = e.clientY / window.innerHeight * 2 - 1;
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  drag.moved = true; canvas.classList.add('dragging');
  cam.userYaw += dx * 0.0055; cam.userPitch = clamp(cam.userPitch + dy * 0.0045, -1.6, 1.6);
  drag.x = e.clientX; drag.y = e.clientY; cam.idle = 0;
});
canvas.addEventListener('pointerup', (e) => {
  canvas.classList.remove('dragging');
  if (drag && !drag.moved) pick(e.clientX, e.clientY);
  drag = null;
});
const touches = new Map(); let pinch0 = 0;
canvas.addEventListener('pointerdown', (e) => { touches.set(e.pointerId, e); if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); drag = null; } });
canvas.addEventListener('pointermove', (e) => {
  if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, e);
  if (touches.size === 2) { const [a, b] = [...touches.values()]; const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch0 > 0) cam.zoom = clamp(cam.zoom - Math.log(d / pinch0), -2.2, 2.4); pinch0 = d; cam.idle = 0; drag = null; }
});
['pointerup', 'pointercancel'].forEach((t) => canvas.addEventListener(t, (e) => { touches.delete(e.pointerId); }));
canvas.addEventListener('wheel', (e) => { cam.zoom = clamp(cam.zoom + Math.sign(e.deltaY) * 0.12, -2.2, 2.4); cam.idle = 0; }, { passive: true });
canvas.addEventListener('dblclick', () => { cam.userYaw = 0; cam.userPitch = 0; cam.zoom = 0; followPlanet(-1); });
function pick(x, y) {
  let best = -1, bd = 1e9;
  const dpr = W / viewW;
  screenPlanets.forEach((sp) => {
    const p = project(cam.vp, sp.pos); if (!p) return;
    const d = Math.hypot(p.x - x, p.y - y), r = Math.max(sp.pxR / dpr, 4) + 16;
    if (d < r && d < bd) { bd = d; best = sp.i; }
  });
  if (best >= 0) followPlanet(best); else if (cam.followIdx >= 0) followPlanet(-1);
}
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k >= '0' && k <= '7') selectMode(+k);
  else if (k === ' ') { sim.paused = !sim.paused; toast(sim.paused ? L().toastPause : L().toastPlay); e.preventDefault(); }
  else if (k === 'h') window.livelyPropertyListener('hudLayout', S.hudLayout === 2 ? 0 : 2);
  else if (k === 'l') window.livelyPropertyListener('showLabels', !S.showLabels);
  else if (k === 'r') { cam.userYaw = 0; cam.userPitch = 0; cam.zoom = 0; followPlanet(-1); }
  else if (k === 'escape') followPlanet(-1);
  else if (k === ']') selectMode(S.viewMode >= SHOTS.length - 1 ? 1 : S.viewMode + 1);
  else if (k === '[') selectMode(S.viewMode <= 1 ? SHOTS.length - 1 : S.viewMode - 1);
  else if (k === 'arrowright') followPlanet((cam.followIdx + 1) % 8);
  else if (k === 'arrowleft') followPlanet((cam.followIdx + 7) % 8);
});

/* ───────────────────────── Lively bridge ───────────────────────── */
const bool = (v) => v === true || v === 1 || v === '1' || v === 'true' || v === 'True';
window.livelyPropertyListener = function (name, val) {
  const n = Number(val);
  switch (name) {
    case 'language': S.language = clamp(n | 0, 0, 2); applyLanguage(); break;
    case 'viewMode': selectMode(n); break;
    case 'directorInterval': S.directorInterval = clamp(n, 8, 300); break;
    case 'timeSpeed': S.timeSpeed = clamp(n / 100, 0.05, 5); break;
    case 'sunVelocity': S.sunVelocity = clamp(n, 1, 40); break;
    case 'trailLength': S.trailLength = clamp(n / 100, 0.1, 4); break;
    case 'trailStyle': S.trailStyle = clamp(n | 0, 0, 2); break;
    case 'trailColor': S.trailColor = clamp(n | 0, 0, 2); buildLegend(); break;
    case 'orbitModel': S.orbitModel = clamp(n | 0, 0, 1); break;
    case 'planetStyle': S.planetStyle = clamp(n | 0, 0, 2); break;
    case 'planetScale': S.planetScale = clamp(n / 100, 0.3, 4); break;
    case 'waveAmplitude': S.waveAmplitude = clamp(n, 0, 200); break;
    case 'waveCount': S.waveCount = clamp(Math.round(n), 1, 12); break;
    case 'background': S.background = clamp(n | 0, 0, 2); break;
    case 'quality': S.quality = clamp(n | 0, 0, 3); buildGalaxy(); break;
    case 'renderScale': S.renderScale = clamp(n / 100, 0.3, 2); resize(); break;
    case 'directorStories': S.directorStories = bool(val); DIRECTOR_ORDER = directorBase(); directorIdx = 0; if (S.viewMode === 0) setShot(DIRECTOR_ORDER[0]); break;
    case 'autoPerf': S.autoPerf = bool(val); if (!S.autoPerf) { drs = 1; resize(); } break;
    case 'photoMaps': S.photoMaps = bool(val); break;
    case 'showBelt': S.showBelt = bool(val); break;
    case 'showMoons': S.showMoons = bool(val); break;
    case 'atmospheres': S.atmospheres = bool(val); break;
    case 'starDensity': S.starDensity = clamp(n, 0, 100); break;
    case 'weather': S.weather = bool(val); break;
    case 'directorShuffle': S.directorShuffle = bool(val); DIRECTOR_ORDER = directorBase(); directorIdx = Math.max(0, DIRECTOR_ORDER.indexOf(activeShot)); break;
    case 'journeyMode': S.journeyMode = clamp(n | 0, 0, 2); if (window.OLX_STORIES && window.OLX_STORIES.regen) window.OLX_STORIES.regen(); break;
    case 'journeySeed': S.journeySeed = clamp(Math.round(n), 1, 9999); if (S.journeyMode === 2 && window.OLX_STORIES && window.OLX_STORIES.regen) window.OLX_STORIES.regen(); break;
    case 'chapterLength': S.chapterLength = clamp(n, 8, 60); break;
    case 'toneMap': S.toneMap = clamp(n | 0, 0, 1); break;
    case 'resolution': S.resolution = clamp(n | 0, 0, 4); drs = S.resolution ? 1 : GPU_TIER === 0 ? 0.7 : 1; resize(); break;
    case 'fpsLimit': S.fpsLimit = clamp(n | 0, 0, 2); break;
    case 'bloom': S.bloom = clamp(n / 100, 0, 3); break;
    case 'exposure': S.exposure = clamp(n / 100, 0.2, 3); break;
    case 'sunGlow': S.sunGlow = clamp(n / 100, 0, 3); break;
    case 'cinematicFx': S.cinematicFx = bool(val); break;
    case 'showLabels': S.showLabels = bool(val); break;
    case 'showDropLines': S.showDropLines = bool(val); break;
    case 'showExtinctions': S.showExtinctions = bool(val); break;
    case 'showGalaxyGrid': S.showGalaxyGrid = bool(val); break;
    case 'heliosphere': S.heliosphere = clamp(n | 0, 0, 2); break;
    case 'hudLayout': S.hudLayout = clamp(n | 0, 0, 2); applyHud(); break;
    case 'hudOpacity': S.hudOpacity = clamp(n / 100, 0, 1); applyHud(); break;
    case 'showClock': S.showClock = bool(val); applyHud(); break;
    case 'accent': S.accent = String(val); applyHud(); if (S.trailColor === 2) buildLegend(); break;
    case 'audioReactive': S.audioReactive = bool(val); break;
    case 'mouseParallax': S.mouseParallax = bool(val); break;
  }
};
window.livelyAudioListener = function (arr) {
  if (!S.audioReactive || !arr || !arr.length) return;
  let s = 0; const n = Math.min(16, arr.length);
  for (let i = 0; i < n; i++) { let v = Number(arr[i]) || 0; if (v > 1) v /= 255; s += v; }
  sim.audioT = clamp(s / n * 2.2, 0, 1);
};
let livelyPaused = false, chartOpen = false;
window.livelyWallpaperPlaybackState = function (state) {
  const s = typeof state === 'object' && state ? state : { isPaused: state };
  const p = s.isPaused !== undefined ? bool(s.isPaused) || /pause|stop/i.test(String(s.isPaused)) : /pause|stop/i.test(String(state));
  livelyPaused = p;
  if (p) window.OLX_WEB?.stopSignal();
  if (!p) last = performance.now();
};

/* ───────────────────────── main loop ───────────────────────── */
let last = performance.now(), lastDraw = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (chartOpen || livelyPaused || document.hidden) { last = now; return; }
  const cap = [30, 60, 0][S.fpsLimit];
  // Keep fractional frame time on 90/120/144 Hz panels. Drop missed
  // deadlines after stalls instead of trying to draw a burst of frames.
  const interval = cap ? 1000 / cap : 0, elapsed = now - lastDraw;
  if (elapsed < interval - 1.5) return;
  lastDraw = interval && elapsed < 2 * interval ? lastDraw + interval : now;
  // some hosts hand the first frame a timestamp older than the page clock: a negative step would run the
  // simulation backwards and freeze the HUD timer for as long as the gap, so never step below zero
  const wall = Math.max(0, (now - last) / 1000);
  const dt = Math.min(wall, 0.1);
  last = now;
  if (telescope) {
    telescope.tick(Math.min(wall,1));
    const building = liteJobs || (fullJobs && fullJobs !== 'done') || bakes.length ||
      (S.background === 0 && !nebula.done);
    if (!building && !mapQueue.length && !telescope.needsFrame() && !telescope.lastUpload) return;
    // The optical camera is temporary. Restore the director's exact pose.
    const saved = {...cam};
    try { render(); } finally { Object.assign(cam,saved); }
    telescope.lastUpload = mapQueue.length > 0;
    sendMap(now);
    return;
  }
  updateSim(dt);
  render();
  startEarly(now); sendMap(now);
  updateHud(wall);
  autoPerf(dt);
}
/* dynamic resolution: drop the render scale when frames run long, creep back up when there is headroom */
let apT = 0, apN = 0, apSlow = 0, apCool = 0, apCeil = 1;
function autoPerf(dt) {
  if (!S.autoPerf || fixedSize || S.resolution > 0) return;
  apT += dt; apN++;
  if (apT < 1.5) return;
  const avg = apT / apN, target = 1 / ([30, 60, 60][S.fpsLimit] || 60);
  apT = 0; apN = 0; apCool = Math.max(0, apCool - 1);
  if (avg > target * 1.22) {
    if (++apSlow >= 2 && drs > 0.5) { apCeil = Math.max(0.5, drs * 0.97); drs = Math.max(0.5, drs * 0.85); apSlow = 0; apCool = 8; resize(); }
  } else {
    apSlow = 0;
    if (avg < target * 1.06 && drs < 1 && apCool === 0) { drs = Math.min(1, drs * 1.08); if (drs > apCeil) { apCeil = Math.min(1, apCeil * 1.04); apCool = 14; } resize(); }
  }
}

// if the GPU driver resets, try to get the context back; if it does not come back, reload the page
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setTimeout(() => { if (gl.isContextLost()) location.reload(); }, 2500); }, false);
canvas.addEventListener('webglcontextrestored', () => location.reload(), false);
window.addEventListener('resize', resize);

// boot
document.body.classList.add('boot');
setTimeout(() => document.body.classList.remove('boot'), 400);
resize();
applyHud();
applyLanguage();
if (URLP.has('lang')) window.livelyPropertyListener('language', +URLP.get('lang'));
if (URLP.has('hud')) window.livelyPropertyListener('hudLayout', +URLP.get('hud'));
if (URLP.has('shot')) { S.viewMode = +URLP.get('shot'); modeTab = tabOf(S.viewMode); buildModes(); setShot(S.viewMode === 0 ? DIRECTOR_ORDER[0] : S.viewMode, true); }
else setShot(DIRECTOR_ORDER[0], true);
if (URLP.has('set')) URLP.get('set').split(',').forEach((kv) => { const [k, v] = kv.split(':'); if (k && v !== undefined) window.livelyPropertyListener(k, isNaN(+v) ? v : +v); });   // ?set=bloom:0,showMoons:0
if (URLP.has('follow')) { followPlanet(clamp(+URLP.get('follow') | 0, 0, 7)); cam.zoom = clamp(+(URLP.get('zoom') || 0), -2.2, 2.4); if (URLP.has('zoom')) cam.idle = -1e9; }
if (URLP.has('t')) { const t = +URLP.get('t'); for (let i = 0; i < t * 30; i++) updateSim(1 / 30); }
window.__olx = { prebuild, reading, PHONE, S, sim, cam, setShot, selectMode, followPlanet, gl, program, use, P, emptyVAO, drawBody, basisMat, mulPoint, mulDir, v3, project,
  fabricMesh, T, SHOTS, labelLayer, hooks, render, resize, canvas, clamp, lerp, PLANETS,
  size: () => [W, Hh], view: () => [viewW, viewH], place, shot: () => activeShot, fade: () => fade, lang: () => S.language,
  setFixedSize: (sz) => { fixedSize = sz; resize(); }, setFrame: (f, snap) => { frameBox = f; if (snap) cam.lensSnap = true; }, frame: frameNow,
  telescope: scope => { telescope = scope; },
  setChartOpen: (on) => { chartOpen = on; },
  setImmersive: (on) => { immersive = !!on; }, immersive: () => immersive, galaxy: () => galaxy, GAL: { RG, THETA0, RS }, hsl, tabOf, modeIcon, isPortrait: () => W < Hh * 0.8, onScreen: () => screenPlanets, planetLabel: (i) => labels.planets[i], followed: () => cam.followIdx, dip, maps, nebula, bake, freeBake, bakeClouds, blackbody, mulberry32, ATMOS, desk: DESK, tier: () => GPU_TIER, renderNow: () => { updateSim(0); render(); }, step: (dt) => { updateSim(dt); render(); } };
requestAnimationFrame(frame);
})();
