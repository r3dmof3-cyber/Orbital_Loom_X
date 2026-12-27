/* Orbital Loom X — story player (web only)
 * © 2026 Yousif Anwar Alkmali (يوسف أنور الكمالي) — MIT License
 *
 * Shows the stories of stories.js, shorts.js and films.js one after another: full-height on an upright phone (tap for the
 * next chapter, swipe up for the next story, drag sideways to turn the camera, hold to pause), and as a cinema with the text
 * beside the scene on a wide screen. The scene is live: every figure on the screen is read from the running simulation.
 * ?story=<id> opens one directly.
 */
(() => {
'use strict';
const E = window.__olx, O = window.OLX_STORIES;
if (!E || !O || !O.tale || window.OLX_DESKTOP) return;
const { cam, sim, S, clamp } = E;
const URLP = new URLSearchParams(location.search), HOOK = 2.5;
const SITE = 'https://r3dmof3-cyber.github.io/Orbital_Loom_X/';
const FRAMED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const CALM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* the running order: the question the project was born from first, then a change of scale every time */
const ORDER = ['vortexmyth', 'nosun', 'polestar', 'comet', 'kilonova', 'tonight', 'sundeath', 'sizes', 's2', 'samestars', 'skies', 'andromeda', 'pulsar', 'timemachine', 'ton618', 'trappist', 'threebody', 'symphony', 'odyssey'];
const LIST = ORDER.map((id) => ({ id, shot: E.SHOTS.findIndex((s) => s && s.id === id) })).filter((q) => q.shot > 0 && O.tale(q.id));
const at = (id) => LIST.findIndex((q) => q.id === id);
const en = () => S.language === 1, both = () => S.language === 2, L = (a) => (Array.isArray(a) ? a[en() ? 1 : 0] : a);
const TXT = {
  stories: ['القصص', 'Stories'], all: ['كل القصص', 'All stories'], sound: ['الصوت', 'Sound'], save: ['حفظ', 'Save'], share: ['مشاركة', 'Share'], close: ['إغلاق القصص والعودة إلى المشهد', 'Close the stories and return to the scene'],
  pause: ['إيقاف مؤقت', 'Pause'], play: ['متابعة', 'Play'], next: ['التالي', 'Next'], chapter: ['الفصل', 'Chapter'], copied: ['نُسخ رابط القصة', 'Story link copied'], hint: ['اضغط للفصل التالي\nواسحب للأعلى لقصة أخرى', 'Tap for the next chapter\nSwipe up for another story'],
  hintWide: ['اسحب المشهد لتديره، واستخدم الأسهم للتنقل', 'Drag the scene to turn it, use the arrow keys to move on'], secs: ['ثانية', 'seconds'], fresh: ['رحلة جديدة كل مرة', 'a new journey every time'], free: ['المشهد الحر بلا قصص', 'The free view, without stories'],
  tall: ['فيديو عمودي 9:16', 'Upright video 9:16'], wideV: ['فيديو أفقي 16:9', 'Wide video 16:9'], pic: ['صورة لهذه اللحظة', 'Picture of this moment'], saveT: ['حفظ القصة', 'Save this story'], cancel: ['إلغاء', 'Cancel'],
  soundT: ['ماذا تريد أن تسمع؟', 'What would you like to hear?'], done: ['تم', 'Done'],
  saveN: ['يُسجَّل الفيديو أثناء عرض القصة، فأبقِ الصفحة ظاهرة حتى تنتهي.', 'The video is recorded while the story plays, so keep this page visible until it ends.'], lang: ['Switch to English', 'التبديل إلى العربية'], stop: ['إيقاف وحفظ', 'Stop and save'], failed: ['لم يكتمل التسجيل. جرّب متصفح Chrome أو Edge على الكمبيوتر.', 'The recording did not finish. Try Chrome or Edge on a computer.'], savedV: ['حُفظ الفيديو في مجلد التنزيلات', 'Video saved to your downloads'], savedP: ['حُفظت الصورة في مجلد التنزيلات', 'Picture saved to your downloads'], by: ['برمجة يوسف أنور الكمالي', 'Developed by Y.A Al-Kmali'],
};
const T = (k) => L(TXT[k]);
const mk = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const IC = {
  close: '<path d="M5.500 5.500l13 13M18.500 5.500l-13 13"/>', pause: '<path d="M8.500 5.500v13M15.500 5.500v13"/>', play: '<path d="M8 5.500v13l10.500-6.500z"/>',
  sound: '<path d="M4 9.500v5h3.800l4.700 4V5.500l-4.700 4zM16 9a4.400 4.400 0 0 1 0 6M18.700 6.500a8 8 0 0 1 0 11"/>', mute: '<path d="M4 9.500v5h3.800l4.700 4V5.500l-4.700 4zM16.500 9.700l4.600 4.600M21.100 9.700l-4.600 4.600"/>',
  save: '<path d="M12 4v11M7.500 10.700 12 15.200l4.500-4.500M5 19.500h14"/>', share: '<path d="M12 15V4M7.800 8 12 3.800 16.200 8M6 12v7.500h12V12"/>', all: '<path d="M4 4.500h6.500v9H4zM13.500 4.500H20v5h-6.500zM4 16.500h6.500v3H4zM13.500 12.500H20v7h-6.500z"/>',
};
const icon = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
const MARK = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="5.500" fill="var(--accent)"/><ellipse cx="24" cy="24" rx="19" ry="7.500" fill="none" stroke="var(--accent)" stroke-width="1.800" transform="rotate(-28 24 24)"/><circle cx="41" cy="15" r="2.600" fill="#cfe4ff"/></svg>';
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } } };
const seen = new Set((store.get('olx-seen') || '').split(',').filter(Boolean));

/* ───────── the page ───────── */
const root = mk('div', 'pl'); root.id = 'player'; root.hidden = true; root.tabIndex = -1; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
root.innerHTML = `<div class="pl-shade"></div><div class="pl-touch"></div>
  <div class="pl-count" data-solid><div class="k"></div><div class="n"><span class="v"></span><span class="u"></span></div><div class="s"></div></div>
  <div class="pl-text" data-solid><h2 class="pl-hook"></h2><h2 class="pl-q"></h2><p class="pl-say" aria-live="polite"></p><p class="pl-sub"></p><button type="button" class="pl-next"></button></div>
  <div class="pl-bars" role="group"></div>
  <div class="pl-top" data-solid><div class="pl-brand">${MARK}<span>Orbital Loom X</span></div><div class="pl-acts"></div></div>
  <div class="pl-rail"></div>
  <div class="pl-held"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></div>
  <div class="pl-toast" role="status"></div>`;
document.body.appendChild(root);
const q = (s) => root.querySelector(s), touch = q('.pl-touch'), bars = q('.pl-bars'), acts = q('.pl-acts'), rail = q('.pl-rail'), textEl = q('.pl-text'), countEl = q('.pl-count');
const hookEl = q('.pl-hook'), qEl = q('.pl-q'), sayEl = q('.pl-say'), subEl = q('.pl-sub'), nextEl = q('.pl-next'), kEl = q('.pl-count .k'), vEl = q('.pl-count .v'), uEl = q('.pl-count .u'), sEl = q('.pl-count .s');
const buttons = [];
function button(host, name, cls, fn, words) {
  const b = mk('button', cls); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
  const r = { b, name, words, set(ic, on) { b.innerHTML = icon(ic) + (words ? `<span>${T(name)}</span>` : ''); b.classList.toggle('on', !!on); r.ic = ic; r.on = on; b.setAttribute('aria-label', T(r.say || name)); if (!words) b.title = T(r.say || name); } };
  host.appendChild(b); buttons.push(r); return r;
}
const soundA = button(acts, 'sound', 'pl-ib only-wide', openSound), saveA = button(acts, 'save', 'pl-ib only-wide', openSave), shareA = button(acts, 'share', 'pl-ib only-wide', share), allA = button(acts, 'all', 'pl-ib only-wide', () => gallery(true));
const langA = mk('button', 'pl-ib'); langA.type = 'button'; langA.style.fontWeight = '650'; acts.appendChild(langA);
langA.addEventListener('click', () => { const set = window.OLX_SETTINGS ? window.OLX_SETTINGS.set : window.livelyPropertyListener; set('language', en() ? 2 : 1); relabel(); layout(false); refill(); });
const pauseA = button(acts, 'pause', 'pl-ib', () => hold(!P.paused)), closeA = button(acts, 'close', 'pl-ib', close);
const soundB = button(rail, 'sound', '', openSound, true), saveB = button(rail, 'save', '', openSave, true), shareB = button(rail, 'share', '', share, true), allB = button(rail, 'all', '', () => gallery(true), true);
allB.name = 'stories';
if (window.OLX_WEB && !window.OLX_WEB.canSave) [saveA, saveB].forEach((b) => { b.b.hidden = true; });
let toastT = 0;
function toast(msg) { const e = q('.pl-toast'); e.textContent = msg; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 2200); }

/* ───────── state ───────── */
const P = { open: false, i: 0, b: -1, ready: false, hook: true, paused: false, prev: 0, wide: false, words: [], shown: 0, leaving: false, count: null, text: null, st: null, rec: false };
const audio = () => (window.OLX_WEB && window.OLX_WEB.audio) || { on: false };
function toggleSound() { if (window.OLX_WEB) window.OLX_WEB.toggleSound(); }
window.addEventListener('olx:sound', () => relabel());
function relabel() {
  root.dir = en() ? 'ltr' : 'rtl'; root.setAttribute('aria-label', T('stories'));
  const on = audio().on; [soundA, soundB].forEach((b) => b.set(on ? 'sound' : 'mute', on)); [saveA, saveB].forEach((b) => b.set('save')); [shareA, shareB].forEach((b) => b.set('share')); [allA, allB].forEach((b) => b.set('all'));
  pauseA.say = P.paused ? 'play' : 'pause'; pauseA.set(P.paused ? 'play' : 'pause'); closeA.set('close');
  langA.textContent = en() ? 'ع' : 'EN'; langA.lang = en() ? 'ar' : 'en'; langA.setAttribute('aria-label', TXT.lang[en() ? 1 : 0]); langA.title = TXT.lang[en() ? 1 : 0];
  if (entry) entryText();
}
/* where the subject may sit: between the figure and the text on a phone, beside the text on a wide screen */
function frameFor(w, h) {
  if (w > h * 0.95) return { sx: en() ? 0.36 : -0.36, sy: 0.09, fw: 0.60, fh: 0.74 };
  const u = w / 390, say = clamp(20.3 * u, 19 * Math.min(u, 1), 25 * Math.max(1, u)), top = 78 + 114 * u, low = 30 + 29 + 4.3 * 1.68 * say + (both() ? 71 : 0);
  const k = Math.max(1, u / 1.4), a = top / h, b = clamp(1 - low * k / h, 0.42, 0.9);
  return { sx: 0, sy: clamp(1 - (a + b), -0.1, 0.4), fw: 0.94, fh: clamp((b - a) * 1.02, 0.30, 0.62) };
}
function layout(snap) {
  P.wide = innerWidth > innerHeight * 0.95; root.classList.toggle('wide', P.wide);
  if (!P.rec) E.setFrame(frameFor(innerWidth, innerHeight), snap);
}

/* ───────── opening, closing, moving between stories ───────── */
let raf = 0;
function open(id, seekB) {
  const i = Math.max(0, at(id));
  if (!P.open) {
    P.open = true; P.prev = S.viewMode; root.hidden = false; void root.offsetWidth; root.classList.add('on'); document.body.classList.add('playing');
    document.querySelectorAll('#settings, #xdlg').forEach((e) => { e.inert = true; }); document.body.classList.remove('set-open');
    E.setImmersive(true); awake(true); raf = requestAnimationFrame(tick);
  }
  relabel(); layout(true); show(i, 0, seekB); root.focus({ preventScroll: true }); poke();
}
function show(i, dir, b) {
  i = (i + LIST.length) % LIST.length; const Q = LIST[i];
  hold(false); P.i = i; P.b = -1; P.ready = false; P.leaving = false; P.hook = !b; P.count = null; P.startB = b || 0;
  if (dir) { root.classList.add(dir > 0 ? 'up' : 'down'); setTimeout(() => root.classList.remove('up', 'down'), 620); }
  closeSheet(); countEl.classList.add('off'); root.classList.remove('last'); buildBars(O.tale(Q.id)); [...bars.children].forEach((e) => { e.firstChild.style.transform = 'scaleX(0)'; });
  if (E.shot() === Q.shot) O.seek(0); E.selectMode(Q.shot);
  const d = O.tale(Q.id); document.title = L(d.q) + ' | Orbital Loom X'; hookEl.textContent = L(d.q); qEl.textContent = L(d.q); P.say = ''; sayEl.textContent = ''; subEl.textContent = ''; P.spans = []; P.words = []; P.shown = 0; textEl.classList.toggle('hooked', P.hook);
  if (!FRAMED) { const u = new URL(location.href); u.search = '?story=' + Q.id; try { history.replaceState(null, '', u); } catch (e) { /* file:// */ } }
}
const go = (d) => { if (!P.rec) show(P.i + d, d); };
function close() {
  if (!P.open || P.rec) return;
  P.open = false; cancelAnimationFrame(raf); closeSheet(); dropHint(); letGo(); hold(false); awake(false); root.classList.remove('on'); setTimeout(() => { if (!P.open) root.hidden = true; }, 350);
  document.body.classList.remove('playing'); document.querySelectorAll('#settings, #xdlg').forEach((e) => { e.inert = false; });
  E.setImmersive(false); E.setFrame(null); E.selectMode(P.prev); window.dispatchEvent(new Event('resize')); document.title = 'Orbital Loom X — Galactic Voyage';
  if (!FRAMED) { const u = new URL(location.href); u.searchParams.delete('story'); try { history.replaceState(null, '', u.pathname + u.search); } catch (e) { /* file:// */ } }
  entryText(); if (entry) entry.focus({ preventScroll: true });
}
/* the screen stays lit while a story plays */
let lamp = null;
function awake(on) { if (!navigator.wakeLock) return; if (on && !lamp) { lamp = 'asked'; navigator.wakeLock.request('screen').then((w) => { if (!P.open) { w.release(); lamp = null; return; } lamp = w; w.addEventListener('release', () => { lamp = null; }); }, () => { lamp = null; }); } else if (!on && lamp && lamp.release) lamp.release(); }
function hold(on) { P.paused = on; sim.paused = on; root.classList.toggle('paused', on); pauseA.say = on ? 'play' : 'pause'; pauseA.set(on ? 'play' : 'pause'); }
function jump(b) {
  const Q = LIST[P.i], n = O.tale(Q.id).beats.length;
  if (b >= n) return go(1); if (b < 0) return P.st && P.st.b === 0 && P.st.s < 2 ? go(-1) : jump(0);
  hold(false); P.hook = false; textEl.classList.remove('hooked'); O.seek(O.startOf(Q.id, b) + 0.01); P.b = -1;
}
const step = (d) => { const b = P.st ? P.st.b : 0; if (d < 0 && P.st && P.st.s > 2.2) jump(b); else jump(b + d); };

/* ───────── what is on the screen ───────── */
function buildBars(d) {
  bars.innerHTML = ''; bars.setAttribute('aria-label', T('chapter'));
  d.beats.forEach((k, i) => { const b = mk('button', '', '<i></i>'); b.type = 'button'; b.style.flexGrow = k.s; b.setAttribute('aria-label', `${T('chapter')} ${i + 1}`); b.addEventListener('click', (e) => { e.stopPropagation(); jump(i); }); bars.appendChild(b); });
}
/* "a *bold* word" → one span per word, so a sentence can arrive word by word without breaking a joined Arabic letter */
function words(str) {
  let bold = false; const out = [];
  str.split(/\s+/).forEach((w) => {
    let html = '', first = bold, txt = '';
    w.split('*').forEach((p, i) => { if (i) bold = !bold; if (!p) return; html += bold ? `<b>${p}</b>` : p; txt += p; });
    out.push({ txt, html, bold: w.includes('*') ? first || bold || /\*.+\*/.test(w) : bold });
  });
  return out;
}
function chapter(st) {
  P.b = st.b; P.text = st.text; P.say = st.text.ar; P.shown = 0;
  P.words = words(L([st.text.ar, st.text.en]));
  sayEl.innerHTML = P.words.map((w) => `<span class="w">${w.html}</span>`).join(' '); P.spans = [...sayEl.children];
  subEl.textContent = both() ? st.text.en.replace(/[*]/g, '') : ''; subEl.style.display = both() ? '' : 'none';
  textEl.classList.remove('swap'); void textEl.offsetWidth; textEl.classList.add('swap');
  const last = st.b === st.def.beats.length - 1; root.classList.toggle('last', last);
  if (last) { const nx = O.tale(LIST[(P.i + 1) % LIST.length].id); nextEl.innerHTML = `<span>${T('next')}: </span>${L(nx.q)}`; if (st.id !== 'odyssey' || !seen.has(st.id)) { seen.add(st.id); store.set('olx-seen', [...seen].join(',')); } }
}
function refill() { if (!P.open) return; const d = O.tale(LIST[P.i].id); hookEl.textContent = L(d.q); qEl.textContent = L(d.q); P.b = -1; if (gal && !gal.hidden) fillGallery(); }
const setText = (e, v) => { if (e._v !== v) { e._v = v; e.textContent = v; } };
function figure(c) {
  countEl.classList.toggle('off', !c); if (!c) return;
  setText(kEl, L(c.k)); const v = String(c.v); setText(vEl, v); vEl.classList.toggle('long', v.length > 6); setText(uEl, L(c.u) || ''); setText(sEl, c.sub ? L(c.sub) : '');
}
function tick() {
  if (!P.open) return; raf = requestAnimationFrame(tick);
  const Q = LIST[P.i], st = E.shot() === Q.shot ? O.state(Q.id) : null; if (!st) return;
  P.st = st;
  if (!P.ready) { P.ready = true; if (P.startB) { O.seek(O.startOf(Q.id, P.startB) + 0.01); P.startB = 0; return; } if (st.def.beats.length !== bars.children.length) buildBars(st.def); hint(); }
  if (P.hook && st.t >= HOOK) { P.hook = false; textEl.classList.remove('hooked'); textEl.classList.remove('swap'); void textEl.offsetWidth; textEl.classList.add('swap'); }
  if (st.b !== P.b || st.text.ar !== P.say) chapter(st);
  for (let i = 0; i < bars.children.length; i++) { const f = i < st.b ? 1 : i > st.b ? 0 : st.u, e = bars.children[i].firstChild; if (e._f !== f) { e._f = f; e.style.transform = `scaleX(${f.toFixed(4)})`; } }
  // the narration keeps pace with the chapter: the last word lands with time left to read it
  const lead = st.b === 0 ? HOOK : 0.2, n = CALM ? P.words.length : Math.ceil(P.words.length * clamp((st.s - lead) / Math.max(1.5, st.def.beats[st.b].s * 0.44), 0, 1));
  P.shown = n; for (let i = 0; i < P.spans.length; i++) { const on = i < n; if (P.spans[i]._o !== on) { P.spans[i]._o = on; P.spans[i].classList.toggle('in', on); } }
  P.count = st.count; if (st.t > 0.7) figure(st.count);
  if (st.done && !P.leaving && !P.rec) { P.leaving = true; show(P.i + 1, 1); }
}

/* ───────── touch, mouse, keys ───────── */
const fingers = new Map(); let g = null, pinch = 0, quietT = 0;
function poke() { root.classList.remove('quiet'); clearTimeout(quietT); quietT = setTimeout(() => { if (P.open && !P.paused && !root.querySelector('.pl-acts :focus-visible')) root.classList.add('quiet'); }, 3200); }
touch.addEventListener('pointerdown', (e) => {
  if (e.isPrimary) letGo();
  try { touch.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } fingers.set(e.pointerId, e); dropHint();
  if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (g) { clearTimeout(g.t); if (g.held) release(); } g = null; return; }
  g = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: performance.now(), mode: '', mouse: e.pointerType === 'mouse', held: false };
  if (!g.mouse) g.t = setTimeout(() => { if (g && !g.mode) { g.held = true; g.was = P.paused; hold(true); root.classList.add('holding'); } }, 260);
});
function release() { root.classList.remove('holding'); if (g && !g.was) hold(false); }
touch.addEventListener('pointermove', (e) => {
  poke(); if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, e);
  if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch > 0) cam.zoom = clamp(cam.zoom - Math.log(d / pinch), -1.6, 1.8); pinch = d; cam.idle = 0; return; }
  if (!g) return; const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
  if (!g.mode && Math.hypot(dx, dy) > 9) { clearTimeout(g.t); g.mode = g.mouse || g.held || Math.abs(dx) > Math.abs(dy) * 0.9 ? 'turn' : 'swipe'; touch.classList.add('turning'); }
  if (g.mode === 'turn') { cam.userYaw += (e.clientX - g.x) * 0.0055; if (g.mouse || g.held) cam.userPitch = clamp(cam.userPitch + (e.clientY - g.y) * 0.0045, -1.3, 1.3); cam.idle = 0; }
  g.x = e.clientX; g.y = e.clientY;
});
/* the system can take a finger away without a word (a call, a notification, the app switcher): start clean after that */
function letGo() { fingers.clear(); pinch = 0; if (g) { clearTimeout(g.t); if (g.held) release(); g = null; } root.classList.remove('holding'); touch.classList.remove('turning'); }
document.addEventListener('visibilitychange', () => { letGo(); if (!document.hidden && P.open) { awake(true); if (P.st) root.classList.remove('up', 'down'); } });
window.addEventListener('blur', letGo);
function up(e) {
  fingers.delete(e.pointerId); if (fingers.size === 0) pinch = 0; touch.classList.remove('turning'); if (!g) return;
  clearTimeout(g.t); const dx = e.clientX - g.x0, dy = e.clientY - g.y0, dt = performance.now() - g.at;
  if (g.held) release();
  else if (g.mode === 'swipe') { if (Math.abs(dy) > 54 || Math.abs(dy) / dt > 0.55) go(dy < 0 ? 1 : -1); }
  else if (!g.mode && e.type === 'pointerup') { if (P.wide) hold(!P.paused); else { const fwd = en() ? e.clientX > innerWidth * 0.33 : e.clientX < innerWidth * 0.67; step(fwd ? 1 : -1); } }
  g = null;
}
touch.addEventListener('pointerup', up); touch.addEventListener('pointercancel', up);
touch.addEventListener('contextmenu', (e) => e.preventDefault());
touch.addEventListener('wheel', (e) => { cam.zoom = clamp(cam.zoom + Math.sign(e.deltaY) * 0.10, -1.6, 1.8); cam.idle = 0; }, { passive: true });
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.getElementById('echo')?.open || document.getElementById('timeScope')?.open) return;
  const k = e.key, typing = /^(INPUT|SELECT|TEXTAREA)$/.test((e.target && e.target.tagName) || '');
  if (!P.open && !(gal && !gal.hidden)) { if (k === 'g' && !typing && !document.body.classList.contains('exporting')) { gallery(true); e.stopImmediatePropagation(); } return; }
  if (k === 'Tab' || k === 'Enter') return;
  if (gal && !gal.hidden) { if (k === 'Escape') gallery(false); e.stopImmediatePropagation(); return; }
  if (sheet && !sheet.hidden) { if (k === 'Escape') closeSheet(true); e.stopImmediatePropagation(); return; }
  if (k === ' ' && document.activeElement && document.activeElement.tagName === 'BUTTON') { e.stopImmediatePropagation(); return; }
  const fwd = en() ? 'ArrowRight' : 'ArrowLeft', bck = en() ? 'ArrowLeft' : 'ArrowRight';
  if (P.rec) { e.stopImmediatePropagation(); return; }
  if (k === ' ') hold(!P.paused); else if (k === fwd) step(1); else if (k === bck) step(-1); else if (k === 'ArrowDown' || k === 'PageDown') go(1); else if (k === 'ArrowUp' || k === 'PageUp') go(-1);
  else if (k === 'Escape') close(); else if (k.toLowerCase() === 'm') toggleSound(); else if (k.toLowerCase() === 'g') gallery(true); else if (k.toLowerCase() === 'f') return;
  else { if (k.length === 1) e.stopImmediatePropagation(); return; }                                 // F5, F12 and the like belong to the browser
  e.preventDefault(); e.stopImmediatePropagation(); poke();
}, true);
nextEl.addEventListener('click', (e) => { e.stopPropagation(); go(1); });
root.addEventListener('pointermove', poke, { passive: true });
window.addEventListener('resize', () => { if (P.open) layout(true); });
let hintEl = null;
function dropHint() { if (hintEl) { hintEl.remove(); hintEl = null; } }
function hint() { if (store.get('olx-hint') || P.rec) return; store.set('olx-hint', '1'); hintEl = mk('div', 'pl-hint'); hintEl.setAttribute('data-solid', ''); hintEl.style.whiteSpace = 'pre-line'; hintEl.textContent = P.wide ? T('hintWide') : T('hint'); if (P.wide) { hintEl.style.top = 'auto'; hintEl.style.bottom = '16vh'; } root.appendChild(hintEl); setTimeout(dropHint, 5200); }

/* ───────── share and save ───────── */
async function share() {
  const Q = LIST[P.i], d = O.tale(Q.id), url = (FRAMED || location.protocol === 'file:' ? SITE : new URL('.', location.href.split(/[?#]/)[0]).href) + `s/${Q.id}/`;
  try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: L(d.q), url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast(T('copied')); } catch (e) { window.prompt(T('share'), url); }
}
let sheet = null, wasHeld = false;
function closeSheet(resume) { if (!sheet || sheet.hidden) return; sheet.hidden = true; clearInterval(nowT); if (resume && !sheet.classList.contains('light')) hold(wasHeld); }
function makeSheet() { if (sheet) return; sheet = mk('div', 'pl-sheet'); sheet.setAttribute('role', 'dialog'); root.appendChild(sheet); sheet.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === sheet) closeSheet(true); }); }
/* what to hear. The story goes on meanwhile, so every choice is heard at once */
let nowT = 0;
function openSound() {
  const W = window.OLX_WEB; if (!W) return; makeSheet(); sheet.classList.add('light'); sheet.innerHTML = ''; sheet.hidden = false; clearInterval(nowT);
  const box = mk('div', 'bx', `<h3>${T('soundT')}</h3>`), group = mk('div'), now = mk('p', 'now'); group.setAttribute('role', 'radiogroup');
  const row = W.audio.MODES.map((m, i) => { const b = mk('button', 'op pick'); b.type = 'button'; b.setAttribute('role', 'radio'); b.textContent = L(m); b.addEventListener('click', () => { W.setSound(i); mark(); }); group.appendChild(b); return b; });
  const mark = () => { row.forEach((b, i) => b.setAttribute('aria-checked', String(W.audio.mode === i))); const say = W.nowText(); if (now._k !== say.join()) { now._k = say.join(); now.textContent = ''; say.forEach((v) => { const s = mk('span'); s.textContent = v; now.appendChild(s); }); } };
  const c = mk('button', 'no', T('done')); c.type = 'button'; c.addEventListener('click', () => closeSheet()); box.append(group, now, c); sheet.appendChild(box); mark(); nowT = setInterval(mark, 700); if (!matchMedia('(pointer: coarse)').matches) row[W.audio.mode].focus();
}
function openSave() {
  if (!window.OLX_WEB || !window.OLX_WEB.canSave) return;
  makeSheet(); sheet.classList.remove('light'); clearInterval(nowT);
  wasHeld = P.paused; hold(true); sheet.innerHTML = ''; sheet.hidden = false; const box = mk('div', 'bx', `<h3>${T('saveT')}</h3>`), row = (k, fn) => { const b = mk('button', 'op', T(k)); b.type = 'button'; b.addEventListener('click', () => { sheet.hidden = true; fn(); }); box.appendChild(b); };
  if (window.OLX_WEB.canFilm) { row('tall', () => film(9, 16)); row('wideV', () => film(16, 9)); }
  row('pic', still); if (window.OLX_WEB.canFilm) box.appendChild(mk('p', '', T('saveN'))); const c = mk('button', 'no', T('cancel')); c.type = 'button'; c.addEventListener('click', () => closeSheet(true)); box.appendChild(c); sheet.appendChild(box); box.querySelector('button').focus();
}
const big = () => (E.tier() === 0 ? 720 : 1080);
async function film(a, b) {
  const s = big(), w = a > b ? Math.round(s * 16 / 9 / 2) * 2 : s, h = a > b ? s : Math.round(s * 16 / 9 / 2) * 2, Q = LIST[P.i];
  const pane = mk('div', 'pl-rec', `<div class="fr"></div><div class="ln"><span class="tx"></span><button type="button" class="st">${T('stop')}</button><button type="button" class="no">${T('cancel')}</button></div>`), tx = pane.querySelector('.tx');
  root.appendChild(pane); P.rec = true; hold(false); E.setFrame(frameFor(w, h), true);
  const job = () => window.OLX_WEB.film.job; pane.querySelector('.st').addEventListener('click', () => { if (job()) job().stop = true; }); pane.querySelector('.no').addEventListener('click', () => { if (job()) job().drop = true; });
  let saved = false;
  try {
    saved = await window.OLX_WEB.film({ w, h, name: Q.id, paint, host: pane.querySelector('.fr'),
      start: () => { P.hook = true; P.b = -1; textEl.classList.add('hooked'); O.seek(0); },
      tick: () => { const s = P.st ? Math.ceil(P.st.total - P.st.t) : 0; tx.textContent = en() ? `Recording, ${s} seconds left` : `جارٍ التسجيل، بقي ${s} ثانية`; }, done: () => P.st && P.st.done });
  } catch (e) { console.error(e); toast(T('failed')); }
  P.rec = false; pane.remove(); layout(true); relabel(); if (saved) toast(T('savedV')); show(P.i, 0);
}
async function still() {
  const w = P.wide ? 2560 : 1440, h = P.wide ? 1440 : 2560; E.setFrame(frameFor(w, h), true);
  try { await window.OLX_WEB.still({ w, h, name: LIST[P.i].id, paint }); toast(T('savedP')); } catch (e) { console.error(e); } finally { layout(true); hold(false); }
}
/* the same page drawn on a canvas, for saved pictures and videos */
const FONT = getComputedStyle(document.documentElement).getPropertyValue('--font') || 'sans-serif';
function paint(cx, w, h) {
  const st = P.st; if (!st) return; const wide = w > h, u = wide ? w / 1600 : w / 390, rtl = !en(), A = rtl ? 'right' : 'left', B = rtl ? 'left' : 'right', pad = (wide ? 67 : 20) * u, X = rtl ? w - pad : pad, Z = rtl ? pad : w - pad;
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#64d2ff', ink = '#f3f6fc', soft = 'rgba(226,234,248,.80)', dim = 'rgba(206,218,240,.62)';
  const grad = (x0, y0, x1, y1, stops) => { const G = cx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, a]) => G.addColorStop(p, `rgba(0,0,0,${a})`)); cx.fillStyle = G; cx.fillRect(0, 0, w, h); };
  cx.shadowBlur = 0; cx.globalAlpha = 1; cx.textBaseline = 'alphabetic';
  if (wide) { grad(0, h, 0, h * 0.7, [[0, 0.62], [1, 0]]); grad(X === pad ? 0 : w, 0, X === pad ? w * 0.66 : w * 0.34, 0, [[0.03, 0.66], [0.24, 0.57], [0.45, 0.40], [0.65, 0.20], [0.82, 0.07], [1, 0]]); } else { grad(0, 0, 0, h * 0.24, [[0, 0.5], [1, 0]]); grad(0, h, 0, h * 0.46, [[0.06, 0.84], [0.5, 0.52], [1, 0]]); }
  const font = (px, wt) => { cx.font = `${wt} ${px * u}px ${FONT}`; }, put = (s, x, y, al, dir) => { cx.textAlign = al; cx.direction = dir || (rtl ? 'rtl' : 'ltr'); cx.fillText(s, x, y); };
  const lines = (list, max) => { const out = []; let cur = []; list.forEach((k) => { const t = cur.concat(k); if (cur.length && cx.measureText(t.map((q) => q.txt).join(' ')).width > max) { out.push(cur); cur = [k]; } else cur = t; }); if (cur.length) out.push(cur); return out; };
  const plain = (s) => s.split(/\s+/).map((txt) => ({ txt, bold: false }));
  cx.shadowColor = 'rgba(0,0,0,.8)'; cx.shadowBlur = 12 * u;
  // chapters
  const by = wide ? h - 34 * u : 14 * u, gap = (wide ? 6 : 4) * u, W0 = w - pad * 2, tot = st.def.beats.reduce((a, k) => a + k.s, 0), un = W0 - gap * (st.def.beats.length - 1); let x = 0;
  st.def.beats.forEach((k, i) => { const l = un * k.s / tot, f = i < st.b ? 1 : i > st.b ? 0 : st.u; cx.shadowBlur = 0; cx.fillStyle = 'rgba(214,226,250,.28)'; cx.fillRect(rtl ? w - pad - x - l : pad + x, by, l, 3 * u); cx.fillStyle = ink; cx.fillRect(rtl ? w - pad - x - l * f : pad + x, by, l * f, 3 * u); x += l + gap; });
  cx.shadowBlur = 12 * u;
  // name of the project and of its author
  const ty = (wide ? 48 : 44) * u; cx.fillStyle = soft; font(wide ? 15 : 13, 600); put('Orbital Loom X', X, ty, A, 'ltr'); cx.fillStyle = dim; font(wide ? 14 : 12, 500); put(T('by'), Z, ty, B);
  // the figure
  const c = st.count; if (c && st.t > 0.7) {
    const v = String(c.v), un_ = L(c.u) || '', long = v.length > 6, vs = wide ? (long ? 76 : 102) : (long ? 48 : 66), us = wide ? 21 : 17; cx.globalAlpha = clamp((st.t - 0.7) / 0.5, 0, 1);
    font(vs, 300); const vw = cx.measureText(v).width; font(us, 500); const uw = un_ ? cx.measureText(un_).width + 10 * u : 0, base = wide ? h - 108 * u - (c.sub ? 24 * u : 0) : (108 + vs * 0.86) * u, mid = w / 2, left = wide ? (rtl ? pad : w - pad - vw - uw) : mid - (vw + uw) / 2;
    cx.fillStyle = ink; font(vs, 300); put(v, rtl ? left + uw : left, base, 'left', 'ltr'); cx.fillStyle = soft; font(us, 500); if (un_) put(un_, rtl ? left + uw - 10 * u : left + vw + 10 * u, base, rtl ? 'right' : 'left');
    font(wide ? 18 : 15, 500); put(L(c.k), wide ? Z : mid, base - vs * 0.86 * u - 6 * u, wide ? B : 'center'); if (c.sub) { cx.fillStyle = dim; font(wide ? 16 : 14, 500); put(L(c.sub), wide ? Z : mid, base + 26 * u, wide ? B : 'center'); } cx.globalAlpha = 1;
  }
  // the question, then the narration
  const max = wide ? 576 * u : w - pad * 2, qText = L(st.def.q);
  if (P.hook) { font(wide ? 62 : 35, 700); const l = lines(plain(qText), max), lh = (wide ? 80 : 47) * u; let y = wide ? h * 0.31 + lh * 0.72 : h - 46 * u - (l.length - 1) * lh; cx.fillStyle = ink; cx.globalAlpha = clamp(st.t / 0.5, 0, 1); l.forEach((r) => { put(r.map((k) => k.txt).join(' '), X, y, A); y += lh; }); cx.globalAlpha = 1; cx.shadowBlur = 0; return; }
  const ss = wide ? 24 : 20.3, slh = (wide ? 43 : 34) * u, qs = wide ? 32.8 : 15, qlh = (wide ? 45 : 23) * u, es = wide ? 15.7 : 14, elh = (wide ? 25 : 21) * u;
  font(qs, wide ? 650 : 600); const ql = lines(plain(qText), max); font(ss, 500); const sl = lines(P.words, max), el = both() ? (font(es, 400), lines(plain(P.text.en.replace(/[*]/g, '')), max)) : [];
  const H = ql.length * qlh + (wide ? 22 : 7) * u + sl.length * slh + (el.length ? 8 * u + el.length * elh : 0); let y = wide ? h * 0.31 : h - 34 * u - H;
  font(qs, wide ? 650 : 600); cx.fillStyle = wide ? ink : dim; ql.forEach((r) => { put(r.map((k) => k.txt).join(' '), X, y + qlh * 0.72, A); y += qlh; }); y += (wide ? 22 : 7) * u;
  let n0 = 0; font(ss, 500);
  sl.forEach((r) => {
    const s = r.map((k) => k.txt).join(' '), a = clamp((P.shown - n0) / Math.min(4, r.length), 0, 1), yy = y + slh * 0.70; cx.globalAlpha = a; cx.fillStyle = soft; put(s, X, yy, A);
    for (let i = 0; i < r.length; i++) if (r[i].bold) { let j = i; while (j + 1 < r.length && r[j + 1].bold) j++; const pre = r.slice(0, i).map((k) => k.txt).join(' '), run = r.slice(i, j + 1).map((k) => k.txt).join(' '), pw = pre ? cx.measureText(pre + ' ').width : 0, rw = cx.measureText(run).width; cx.save(); cx.beginPath(); cx.rect(rtl ? X - pw - rw - 1 : X + pw - 1, y, rw + 2, slh); cx.clip(); cx.fillStyle = '#fff'; put(s, X, yy, A); put(s, X, yy, A); cx.restore(); i = j; }
    n0 += r.length; y += slh;
  });
  cx.globalAlpha = 1; if (el.length) { y += 8 * u; font(es, 400); cx.fillStyle = dim; el.forEach((r) => { put(r.map((k) => k.txt).join(' '), X, y + elh * 0.72, A, 'ltr'); y += elh; }); }
  cx.shadowBlur = 0;
}

/* ───────── all the stories, and the way in ───────── */
let gal = null, back = null;
const poster = (id) => `posters/${id}.jpg`;
function fillGallery() {
  gal.dir = en() ? 'ltr' : 'rtl'; const now = P.open ? LIST[P.i].id : '';
  gal.innerHTML = `<div class="gal-head"><h2>${T('stories')}</h2><button type="button" aria-label="${T('cancel')}"><svg viewBox="0 0 24 24" aria-hidden="true">${IC.close}</svg></button></div><div class="gal-grid"></div>${P.open ? `<div class="gal-free"><button type="button">${T('free')}</button></div>` : ''}`;
  const grid = gal.querySelector('.gal-grid');
  LIST.forEach(({ id }) => { const d = O.tale(id), a = mk('a', id === now ? 'now' : ''); a.href = '?story=' + id; a.innerHTML = `<span class="im"><img src="${poster(id)}" width="360" height="520" alt="" loading="lazy" decoding="async"></span><span class="t"></span><span class="m"></span>`; a.querySelector('.t').textContent = L(d.q); a.querySelector('.m').textContent = id === 'odyssey' ? T('fresh') : `${Math.round(O.total(id))} ${T('secs')}`;
    a.querySelector('img').addEventListener('error', (e) => e.target.remove()); a.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); gallery(false, true); open(id); }); grid.appendChild(a); });
  gal.querySelector('.gal-head button').addEventListener('click', () => gallery(false)); const f = gal.querySelector('.gal-free button'); if (f) f.addEventListener('click', () => { gallery(false, true); close(); });
}
function gallery(on, keep) {
  if (P.rec) return;
  if (on) { back = document.activeElement; if (!gal) { gal = mk('div', 'gal'); gal.setAttribute('role', 'dialog'); gal.setAttribute('aria-modal', 'true'); document.body.appendChild(gal); } gal.setAttribute('aria-label', T('stories')); fillGallery(); P.was = P.paused; if (P.open) hold(true); gal.hidden = false; gal.scrollTop = 0; void gal.offsetWidth; gal.classList.add('on'); gal.querySelector('.gal-head button').focus({ preventScroll: true }); }
  else if (gal) { gal.classList.remove('on'); gal.hidden = true; if (P.open && !keep) hold(P.was); if (back && !keep && back.focus) back.focus({ preventScroll: true }); }
}
let entry = null;
const upNext = () => { const n = LIST.find((k) => !seen.has(k.id)); return n ? n.id : LIST[0].id; };
function entryText() { if (!entry) return; const id = upNext(); entry.dir = en() ? 'ltr' : 'rtl'; entry.querySelector('.th').style.backgroundImage = `url(${poster(id)})`; entry.querySelector('.a').textContent = T('stories'); entry.querySelector('.b').textContent = L(O.tale(id).q); entry._id = id; }
entry = mk('button', '', '<span class="th"></span><span><span class="a"></span><span class="b"></span></span>'); entry.id = 'openStories'; entry.type = 'button'; entry.addEventListener('click', (e) => { e.stopPropagation(); gallery(true); }); document.body.appendChild(entry);
relabel();
window.addEventListener('olx:prop', (e) => { if (e.detail.name === 'language') { relabel(); refill(); } });
window.OLX_PLAYER = { open, close, go, jump, gallery, paint, state: P, list: LIST, frameFor };

/* a phone held upright starts with the stories; a wide screen starts with the living wallpaper */
const want = URLP.get('story'), plain = ['shot', 'hud', 'clean', 'export', 'follow', 'set', 'free', 'echo', 'lab', 'skyfrom'].some((k) => URLP.has(k));
if (want && at(want) >= 0) open(want, Math.max(0, (+URLP.get('ch') || 1) - 1));
else if (!plain && innerWidth < innerHeight * 0.8 && matchMedia('(pointer: coarse)').matches) open(upNext());
})();
