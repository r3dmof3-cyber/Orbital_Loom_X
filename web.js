/* Orbital Loom X — on-screen tools. The eye and sound also ship in the desktop wallpaper;
 * export, fullscreen and the settings panel are web-only (window.OLX_DESKTOP hides them).
 * © 2026 Yousif Anwar Alkmali (يوسف أنور الكمالي) — MIT License
 *
 * Toolbar · clean-view eye · sound switch (sound.js makes the sound) · PNG / video export · fullscreen.
 */
(() => {
  'use strict';
  const E = window.__olx;
  if (!E) return;
  const $ = (id) => document.getElementById(id);
  const mk = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
  const toast = (msg) => { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 1900); };
  const shotId = () => E.SHOTS[E.shot()].id;
  const DESK = !!window.OLX_DESKTOP;

  /* ───────── toolbar ───────── */
  const tools = mk('div'); tools.id = 'tools'; document.body.appendChild(tools);
  const gear = $('gear'); if (gear) tools.appendChild(gear);
  const ICON = {
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18M10.6 5.2A9.7 9.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.2 6.6A16.600 16.600 0 0 0 2 12s3.6 7 10 7a9.600 9.600 0 0 0 4-.9M9.9 9.900a3 3 0 0 0 4.200 4.200"/>',
    sound: '<path d="M4 9v6h4l5 4V5L8 9H4Z"/><path d="M16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/>',
    mute: '<path d="M4 9v6h4l5 4V5L8 9H4Z"/><path d="M17 9.500l5 5M22 9.500l-5 5"/>',
    exp: '<path d="M12 3v12M7 10l5 5 5-5M4 19h16"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  };
  function tbtn(icon, title, fn) {
    const b = mk('button', 'tbtn', `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICON[icon]}</svg>`);
    b.type = 'button'; b.title = title; b.setAttribute('aria-label', title);
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(b); });
    tools.appendChild(b); return b;
  }
  const setIcon = (b, icon) => { b.firstChild.innerHTML = ICON[icon]; };

  /* ───────── eye: full → captions only → scene only ───────── */
  let clean = 0;
  const eyeBtn = tbtn('eye', 'إخفاء الأدوات · Hide the interface (V)', cycleClean);
  function cycleClean() {
    clean = (clean + 1) % 3;
    document.body.classList.toggle('clean1', clean === 1);
    document.body.classList.toggle('clean2', clean === 2);
    setIcon(eyeBtn, clean ? 'eyeOff' : 'eye');
    toast(['الواجهة كاملة · Full interface', 'الشرح فقط · Captions only', 'المشهد فقط · Scene only'][clean]);
  }
  let wakeT = 0;
  const wake = () => { document.body.classList.add('awake'); clearTimeout(wakeT); wakeT = setTimeout(() => document.body.classList.remove('awake'), 2600); };
  window.addEventListener('pointermove', wake, { passive: true }); window.addEventListener('pointerdown', wake, { passive: true });

  /* ───────── sound: made by sound.js as it plays, no audio files ───────── */
  /* 0 the music with the sounds of space, 1 the music, 2 the sounds of space, 3 silent */
  const MODES = [['الموسيقى مع أصوات الكون', 'Music and space'], ['الموسيقى فقط', 'Music only'], ['أصوات الكواكب والمجرات فقط', 'Planets and galaxies only'], ['صامت', 'Silent']];
  const A = { ctx: null, on: false, vol: 0.7, mode: 3, last: 0, MODES };
  function context() {
    if (A.ctx) return A.ctx;
    const C = new (window.AudioContext || window.webkitAudioContext)();
    A.ctx = C; A.out = C.createGain(); A.out.connect(C.destination);
    A.lab = C.createGain(); A.lab.connect(A.out);
    return C;
  }
  function initAudio() {
    const C = context();
    A.master = C.createGain(); A.master.gain.value = 0; A.master.connect(A.out);
    A.rec = C.createMediaStreamDestination(); A.master.connect(A.rec);
    A.meter = C.createAnalyser(); A.meter.fftSize = 1024;
    A.samples = new Float32Array(A.meter.fftSize);
    A.master.connect(A.meter);
    A.score = window.OLX_SOUND.create(C, A.master, { light: E.PHONE }); audioTick(); setInterval(audioTick, 60);
  }
  let finishCue, cueTimer;
  function stopSignal() {
    if (finishCue) finishCue();
    finishCue = null;
    clearTimeout(cueTimer);
  }
  function playSignal(spec) {
    stopSignal();
    if (!A.vol) return false;
    try {
      context();
      if (A.ctx.state === 'suspended') A.ctx.resume();
      A.lab.gain.value = A.vol;
      finishCue = window.OLX_SOUND.signal(A.ctx, A.lab, spec);
      cueTimer = setTimeout(() => { finishCue = null; }, spec.audible ? 2650 : 6900);
      return true;
    } catch { return false; }
  }
  /* the planet being heard: the one the visitor follows, or each planet in view in turn, placed where it is on the screen */
  let turnI = 0, turnAt = -1e9, marked = -1;
  function planetInTurn(s, story) {
    if (story && shotId() !== 'vortexmyth') return s.planet >= 0 ? { i: s.planet, pan: 0 } : null;
    const [w, height] = E.view(), see = E.onScreen().map((q) => ({ i: q.i, p: E.project(E.cam.vp, q.pos) })).filter((q) => q.p && q.p.x > 0 && q.p.x < w && q.p.y > 0 && q.p.y < height), f = E.followed(), t = A.ctx.currentTime;
    if (f >= 0) { turnI = f; turnAt = t; } else if (t - turnAt > 14 || (see.length && !see.some((q) => q.i === turnI))) { let n = turnI; for (let k = 1; k <= 8; k++) { n = (turnI + k) % 8; if (!see.length || see.some((q) => q.i === n)) break; } turnI = n; turnAt = t; }
    const q = see.find((v) => v.i === turnI); return { i: turnI, pan: q ? Math.max(-0.8, Math.min(0.8, (q.p.x / w - 0.5) * 1.6)) : 0 };
  }
  function mark(i) { if (i === marked) return; const at = (k) => k >= 0 && k < 8 && E.planetLabel(k); if (at(marked)) at(marked).classList.remove('heard'); if (at(i)) at(i).classList.add('heard'); marked = i; }
  function audioTick() {
    if (!A.ctx || A.ctx.state !== 'running') return;
    const subject = window.OLX_TIME?.voice();
    const s = !subject && window.OLX_STORIES?.audio || {}, story = !subject && !!E.SHOTS[E.shot()].story;
    const live = A.on && !E.sim.paused, planet = subject || planetInTurn(s, story), space = A.mode !== 1;
    mark(live && space && !story && planet ? planet.i : -1);
    // Sample the internal mix, never the microphone. The wallpaper's own
    // system-audio input stays separate to avoid feeding it back into itself.
    spectrum();
    E.sim.mixLevel = 0;
    if (live && E.S.audioReactive && !DESK && !document.hidden) {
      A.meter.getFloatTimeDomainData(A.samples);
      let energy = 0;
      for (const x of A.samples) energy += x*x;
      E.sim.mixLevel = Math.min(0.65, Math.sqrt(energy/A.samples.length)*7);
    }
    A.master.gain.setTargetAtTime(live ? A.vol * (finishCue ? 0.14 : 0.75) : 0, A.ctx.currentTime, live ? 0.25 : 0.12);
    A.score.step({ shot: subject ? 'sizes' : shotId(), fade: subject ? 1 : E.fade(), live, music: A.mode !== 2, space, planet, sun: story ? s.sun : 1, sunRate: story ? s.sunRate : 1, level: story ? s.level : undefined, bodies: story ? s.bodies : null, tick: story ? s.tick : 0, chirp: story ? s.chirp : 0, boom: s.boom || 0, cueN: s.cueN || 0, cue: s.cue, notes: s.notes, phases: story && shotId() !== 'tonight' && shotId() !== 'vortexmyth' ? null : E.sim.phases });
  }
  /* a video always carries its sound; if the visitor had it off, it is recorded without being heard */
  function hush(on) {
    if (on) { A.was = A.on; toggleSound(true); if (A.out) A.out.gain.value = A.was ? 1 : 0; } else if (A.was !== undefined) { toggleSound(A.was); if (A.out) setTimeout(() => { A.out.gain.value = 1; }, 700); A.was = undefined; }
  }
  const sndBtn = tbtn('mute', 'الصوت · Sound', () => openSound()); sndBtn.setAttribute('aria-haspopup', 'menu'); sndBtn.setAttribute('aria-expanded', 'false');
  /* browsers let a page make sound only after the visitor has touched it: a remembered choice waits for that */
  const allowed = () => DESK || !navigator.userActivation || navigator.userActivation.hasBeenActive;
  function wakeSound() {
    if (!A.on || !allowed()) return;
    if (!A.score) { try { initAudio(); } catch (e) { A.on = false; toast('الصوت غير مدعوم · Audio not supported'); return; } }
    if (A.ctx.state === 'suspended' && !(document.hidden && !DESK)) A.ctx.resume();
  }
  function applySound(m) { stopSignal(); A.on = m !== 3; if (m !== 3) A.last = m; A.mode = m; wakeSound(); setIcon(sndBtn, A.on ? 'sound' : 'mute'); sndBtn.classList.toggle('on', A.on); drawMenu(); window.dispatchEvent(new Event('olx:sound')); }
  /* a choice made by hand is remembered; one made for a recording is not */
  function setSound(m) { if (window.OLX_SETTINGS) window.OLX_SETTINGS.set('soundMode', m); else applySound(m); }
  function toggleSound(force) {
    const on = typeof force === 'boolean' ? force : !A.on, m = on ? (A.on ? A.mode : A.last) : 3;
    if (typeof force === 'boolean') { applySound(m); return; }
    setSound(m); toast(MODES[m].join(' · '));
  }
  /* the four choices, and what is playing now */
  const menu = mk('div'); menu.id = 'snd'; menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', 'الصوت · Sound'); menu.hidden = true; document.body.appendChild(menu);
  const words = (a) => (E.lang() === 1 ? a[1] : a[0]), nowText = () => { const n = A.on && A.ctx && A.score ? A.score.now() : {}; return [n.music, n.space].filter((v, i) => v && (i ? A.mode !== 1 : A.mode !== 2)).map(words); };
  // A live logarithmic spectrum for the mix, drawn only while the menu is open.
  const scope = mk('canvas');
  scope.width = 540; scope.height = 92; scope.setAttribute('aria-hidden','true');
  const pen = scope.getContext('2d'), bins = new Uint8Array(512);
  const shades = pen.createLinearGradient(0,0,540,0);
  shades.addColorStop(0,'#65d7fc'); shades.addColorStop(0.55,'#ad9aff'); shades.addColorStop(1,'#ffc087');
  function spectrum() {
    if (menu.hidden || !A.on || !A.meter || document.hidden) return;
    A.meter.getByteFrequencyData(bins);
    pen.clearRect(0,0,540,92); pen.fillStyle = shades;
    const nyquist = A.ctx.sampleRate / 2;
    for (let j=0;j<60;j++) {
      const bin = k => Math.min(511, Math.floor(512*55*Math.pow(220,k/60)/nyquist));
      let peak = bins[bin(j)];
      for (let i=bin(j)+1; i<bin(j+1); i++) peak = Math.max(peak,bins[i]);
      const h = 2+84*Math.pow(peak/255,1.6);
      pen.fillRect(j*9+1,46-h/2,6,h);
    }
  }
  let nowT = 0;
  function drawMenu() {
    if (menu.hidden) return; menu.dir = E.lang() === 1 ? 'ltr' : 'rtl';
    const say = nowText(), key = [A.mode, E.lang(), ...say].join('|'); if (menu._k === key) return; menu._k = key; const held = document.activeElement && menu.contains(document.activeElement); menu.textContent = '';
    MODES.forEach((m, i) => { const b = mk('button'); b.type = 'button'; b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(A.mode === i)); b.textContent = words(m); b.addEventListener('click', (e) => { e.stopPropagation(); setSound(i); }); menu.appendChild(b); });
    if (A.on) { menu.appendChild(scope); spectrum(); }
    if (say.length) { const p = mk('p'); say.forEach((v) => { const s = mk('span'); s.textContent = v; p.appendChild(s); }); menu.appendChild(p); }
    if (held) menu.children[A.mode].focus();
  }
  function openSound(open) {
    open = open === undefined ? menu.hidden : open; if (menu.hidden === !open) return; menu.hidden = !open; menu._k = ''; sndBtn.setAttribute('aria-expanded', String(open)); clearInterval(nowT); if (!open) return;
    drawMenu(); nowT = setInterval(drawMenu, 700); const r = sndBtn.getBoundingClientRect(), w = menu.offsetWidth, W = document.documentElement.clientWidth;
    menu.style.top = r.bottom + 8 + 'px'; menu.style.left = Math.max(10, Math.min(r.left + r.width / 2 - w / 2, W - w - 10)) + 'px'; menu.children[A.mode].focus({ preventScroll: true });
  }
  window.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && !sndBtn.contains(e.target)) openSound(false); }, true);
  menu.addEventListener('keydown', (e) => {
    const list = [...menu.querySelectorAll('button')], i = list.indexOf(document.activeElement); e.stopPropagation();
    if (e.key === 'Escape') { openSound(false); sndBtn.focus(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list[(i + (e.key === 'ArrowDown' ? 1 : 3)) % 4].focus(); }
  });
  // the settings panel's volume slider arrives through the property listener
  const prevListener = window.livelyPropertyListener;
  window.livelyPropertyListener = function (name, val) {
    const on = val === true || val === 'true' || val === 'True' || val === 1 || val === '1';
    prevListener(name, val);                                        // the settings panel remembers every value, these too
    if (name === 'volume') { A.vol = Math.max(0, Math.min(1, Number(val) / 100)); if (A.lab) A.lab.gain.setTargetAtTime(A.vol, A.ctx.currentTime, 0.03); }
    else if (name === 'soundMode') applySound(Math.max(0, Math.min(3, Number(val) | 0)));
    else if (name === 'sound') { if (on !== A.on) toggleSound(on); }          // the switch of versions before 4.2
    else if (name === 'showTools') { tools.style.display = on ? '' : 'none'; if (!on) openSound(false); }
  };

  /* ───────── export: PNG snapshot or a narrated-by-captions video ───────── */
  const expBtn = tbtn('exp', 'تصدير صورة أو فيديو · Export image or video (E)', () => openExport(true));
  const fullBtn = tbtn('full', 'ملء الشاشة · Fullscreen (F)', toggleFull);
  // inside another site's frame downloads are usually blocked, and fullscreen needs the frame's permission
  const FRAMED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
  const CAN_EXPORT = !DESK && !FRAMED, CAN_FULL = !DESK && !!document.fullscreenEnabled;
  if (!CAN_EXPORT) expBtn.remove();
  if (!CAN_FULL) fullBtn.remove();
  function toggleFull() { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); }

  const dlg = mk('div'); dlg.id = 'xdlg';
  const sceneIds = E.SHOTS.map((s, i) => i).filter((i) => i > 0 && i !== 7);
  dlg.innerHTML = `<div class="xbox" dir="rtl">
    <header><div class="set-title">تصدير <span>· Export</span></div><button type="button" class="set-x" data-x>✕</button></header>
    <div class="xrow"><label>النوع · Type</label><select id="xKind"><option value="video">فيديو · Video</option><option value="png">صورة PNG · Image</option></select></div>
    <div class="xrow"><label>الدقة · Resolution</label><select id="xRes"><option value="1080">1080p · Full HD</option><option value="1440">1440p · 2K</option><option value="2160">2160p · 4K</option></select></div>
    <div class="xrow"><label>الشكل · Shape</label><select id="xShape"><option value="16:9">أفقي 16:9 · Landscape</option><option value="9:16">عمودي 9:16 · Reel / Shorts</option><option value="1:1">مربع 1:1 · Square</option></select></div>
    <div class="xrow xv"><label>مدة كل مشهد · Seconds per scene</label><select id="xSecs"><option>6</option><option selected>10</option><option>15</option><option>25</option></select></div>
    <div class="xrow xv"><label>المشاهد · Scenes</label><div class="xscenes" id="xScenes"></div></div>
    <div class="xrow xchk"><label><input type="checkbox" id="xCaps" checked> الشرح والأسماء على الفيديو · Burn in captions and labels</label></div>
    <div class="xrow xchk xv"><label><input type="checkbox" id="xSnd" checked> مع الصوت · Include sound</label></div>
    <div class="xnote" id="xNote"></div>
    <footer><button type="button" class="xgo" id="xGo">ابدأ التصدير · Start export</button></footer>
  </div>
  <div class="xprog" id="xProg" hidden><div class="xbar"><i id="xBar"></i></div><div id="xMsg"></div><button type="button" class="set-reset" id="xStop">■ إيقاف وحفظ · Stop and save</button></div>`;
  document.body.appendChild(dlg);
  const scenesEl = $('xScenes');
  const sceneName = (id) => (E.lang() === 1 ? E.T.en : E.T.ar).modes[id];
  sceneIds.forEach((id) => { const l = mk('label', 'xsc', `<input type="checkbox" value="${id}"><span></span>`); scenesEl.appendChild(l); });
  function openExport(open) {
    if (open) { const cur = E.shot(); scenesEl.querySelectorAll('input').forEach((i) => { i.checked = +i.value === cur; i.nextSibling.textContent = sceneName(+i.value); }); dlg.firstChild.dir = E.lang() === 1 ? 'ltr' : 'rtl'; syncDlg(); }
    dlg.classList.toggle('open', open);
  }
  function syncDlg() {
    const video = $('xKind').value === 'video';
    dlg.querySelectorAll('.xv').forEach((e) => { e.style.display = video ? '' : 'none'; });
    const n = scenesEl.querySelectorAll('input:checked').length, secs = +$('xSecs').value;
    $('xNote').textContent = video ? `المدة التقريبية: ${n * secs} ثانية. يُسجَّل الفيديو بالزمن الحقيقي، فأبقِ هذه الصفحة ظاهرة. · About ${n * secs}s, recorded in real time: keep this tab visible.` : 'تُحفظ اللقطة الحالية بالدقة المختارة. · Saves the current view at the chosen resolution.';
  }
  dlg.addEventListener('change', syncDlg);
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.hasAttribute('data-x')) openExport(false); });
  dlg.addEventListener('keydown', (e) => e.stopPropagation());

  const comp = document.createElement('canvas'), cx = comp.getContext('2d');
  function sizeFor() {
    const r = +$('xRes').value, sh = $('xShape').value, long = Math.round(r * 16 / 9 / 2) * 2;
    return sh === '16:9' ? [long, r] : sh === '9:16' ? [r, long] : [r, r];
  }
  function wrap(text, maxW) {
    const words = text.split(/\s+/), lines = []; let line = '';
    words.forEach((w) => { const t = line ? line + ' ' + w : w; if (cx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line); return lines;
  }
  const FONT = '"Segoe UI Variable Display","Segoe UI",Tahoma,"Noto Sans Arabic",sans-serif';
  /* the names in the scene, drawn on the picture exactly where the page shows them */
  function drawNames(w, h) {
    const k = w / E.view()[0], px = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1;
    cx.save(); cx.shadowColor = '#000'; cx.textBaseline = 'alphabetic';
    document.querySelectorAll('#labels .lbl').forEach((el) => {
      const n = el._n; if (!n || n.a < 0.06) return;
      const nE = el.querySelector('.n'), dE = el.querySelector('.d'), name = nE ? nE.textContent : el.textContent; if (!name) return;
      const cs = getComputedStyle(nE || el), fs = parseFloat(cs.fontSize) * k, planet = el.classList.contains('planet'), pad = planet ? 22 * px * k : 0;
      const x0 = n.x * w, y0 = n.y * h, x1 = x0 + n.w * w, x = planet ? (n.flip ? x1 - pad : x0 + pad) : (x0 + x1) / 2;
      cx.globalAlpha = Math.min(1, n.a); cx.shadowBlur = 7 * k; cx.textAlign = planet ? (n.flip ? 'right' : 'left') : 'center'; cx.direction = /[\u0600-\u06ff]/.test(name) ? 'rtl' : 'ltr';
      if (planet) { const X = n.flip ? x1 : x0, e = n.flip ? -1 : 1, G = cx.createLinearGradient(X, 0, X + e * 18 * px * k, 0); G.addColorStop(0, 'transparent'); G.addColorStop(1, cs.color); cx.fillStyle = G; cx.fillRect(Math.min(X, X + e * 18 * px * k), y0 + 0.65 * fs, 18 * px * k, Math.max(1, k * 0.8)); }
      cx.font = `650 ${fs}px ${FONT}`; cx.fillStyle = cs.color; cx.fillText(name, x, y0 + 0.98 * fs);
      if (dE && dE.textContent && getComputedStyle(dE).display !== 'none') { cx.font = `${fs * 0.8}px ${FONT}`; cx.fillStyle = 'rgba(214,224,244,.78)'; cx.fillText(dE.textContent, x, y0 + 1.98 * fs); }
    });
    cx.restore();
  }
  function compose(caps) {
    const w = comp.width, h = comp.height, u = Math.min(w, h * 1.2) / 1080 * (h > w ? 1.4 : 1);
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.shadowBlur = 0;
    cx.drawImage(E.canvas, 0, 0, w, h);
    if (!caps) return;
    cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.shadowColor = '#000';
    drawNames(w, h);
    cx.globalAlpha = 1; cx.textAlign = 'center';
    // caption block
    const g = cx.createLinearGradient(0, h * 0.62, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.72)');
    cx.fillStyle = g; cx.fillRect(0, h * 0.62, w, h * 0.38);
    const desc = $('shotDesc'), en = desc.querySelector('.en'), ar = (desc.firstChild && desc.firstChild.nodeType === 3 ? desc.firstChild.textContent : desc.textContent) || '';
    const maxW = Math.min(w * 0.86, 1150 * u);
    cx.shadowBlur = 14 * u;
    cx.font = `${17 * u}px ${FONT}`; const enLines = en ? wrap(en.textContent, maxW) : [];
    cx.font = `${21 * u}px ${FONT}`; const arLines = wrap(ar, maxW);
    let y = h - 58 * u - enLines.length * 25 * u - arLines.length * 32 * u;
    cx.direction = E.S.language === 1 ? 'ltr' : 'rtl'; cx.font = `300 ${40 * u}px ${FONT}`; cx.fillStyle = '#fff'; cx.fillText($('shotName').textContent, w / 2, y - 22 * u);
    cx.font = `${21 * u}px ${FONT}`; cx.fillStyle = 'rgba(236,240,250,.94)';
    arLines.forEach((l) => { cx.fillText(l, w / 2, y + 18 * u); y += 32 * u; });
    cx.direction = 'ltr'; cx.font = `${17 * u}px ${FONT}`; cx.fillStyle = 'rgba(220,230,248,.7)';
    enLines.forEach((l) => { cx.fillText(l, w / 2, y + 16 * u); y += 25 * u; });
    cx.font = `${13.5 * u}px ${FONT}`; cx.fillStyle = `rgba(${getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim() || '100, 210, 255'}, .9)`;
    cx.fillText('Orbital Loom X  ·  Developed by Y.A Al-Kmali  ·  r3dmof3@gmail.com', w / 2, h - 22 * u);
    cx.shadowBlur = 0;
  }
  function download(blob, ext, name) {
    const a = document.createElement('a'), d = new Date(), p = (n) => String(n).padStart(2, '0');
    a.href = URL.createObjectURL(blob); a.download = `orbital-loom-x_${name || shotId()}_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${ext}`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let recording = null;
  async function startExport() {
    const [w, h] = sizeFor(), caps = $('xCaps').checked, kind = $('xKind').value;
    comp.width = w; comp.height = h;
    openExport(false);
    document.body.classList.add('exporting');
    E.setFixedSize([w, h]);
    try {
      if (kind === 'png') {
        E.renderNow(); compose(caps);
        const blob = await new Promise((r) => comp.toBlob(r, 'image/png'));
        download(blob, 'png'); toast(`حُفظت الصورة ${w}×${h} · Image saved`);
        return;
      }
      const ids = [...scenesEl.querySelectorAll('input:checked')].map((i) => +i.value); if (!ids.length) ids.push(E.shot());
      const secs = +$('xSecs').value, withSound = $('xSnd').checked;
      if (withSound) toggleSound(true);
      E.hooks.onFrame = () => compose(caps);
      const stream = comp.captureStream(60);
      if (withSound && A.rec) A.rec.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      const mime = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
      if (!mime) { toast('تسجيل الفيديو غير مدعوم في هذا المتصفح · Video recording is not supported here'); return; }
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: Math.round(w * h * 4) });
      const chunks = []; rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      const done = new Promise((r) => { rec.onstop = r; });
      recording = { stop: false };
      const prev = E.S.viewMode; $('xProg').hidden = false;
      E.selectMode(ids[0]); await wait(1300);
      rec.start(500);
      const total = ids.length * secs; let el = 0;
      for (let i = 0; i < ids.length && !recording.stop; i++) {
        if (i) E.selectMode(ids[i]);
        for (let t = 0; t < secs * 4 && !recording.stop; t++) { await wait(250); el += 0.25; $('xBar').style.width = (el / total * 100).toFixed(1) + '%'; $('xMsg').textContent = `${sceneName(ids[i])} · ${Math.ceil(total - el)}s`; }
      }
      rec.stop(); await done;
      download(new Blob(chunks, { type: mime.split(';')[0] }), mime.includes('mp4') ? 'mp4' : 'webm');
      toast('حُفظ الفيديو · Video saved');
      E.selectMode(prev);
    } catch (err) {
      console.error(err); toast('تعذّر التصدير · Export failed');
    } finally {
      E.hooks.onFrame = null; recording = null; $('xProg').hidden = true; $('xBar').style.width = '0';
      E.setFixedSize(null); document.body.classList.remove('exporting');
    }
  }

  /* ───────── the story player's pictures and videos: the scene, its names and whatever `paint` lays over them ───────── */
  const page = (w, h) => (h > w ? [390, 390 * h / w] : [1600, 1600 * h / w]);
  function shoot(o) { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.shadowBlur = 0; cx.drawImage(E.canvas, 0, 0, o.w, o.h); drawNames(o.w, o.h); if (o.paint) o.paint(cx, o.w, o.h); }
  const MIME = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
  const settle = (n) => { for (let i = 0; i < n; i++) E.renderNow(); };
  async function still(o) {
    comp.width = o.w; comp.height = o.h; document.body.classList.add('exporting'); E.setFixedSize([o.w, o.h, ...page(o.w, o.h)]);
    try { settle(2); shoot(o); download(await new Promise((r) => comp.toBlob(r, 'image/png')), 'png', o.name); }
    finally { E.setFixedSize(null); document.body.classList.remove('exporting'); }
  }
  /* o: { w, h, name, host, paint, start(), done(), tick() }; returns true when a file was saved */
  async function film(o) {
    const job = { stop: false, drop: false }; film.job = job;
    comp.width = o.w; comp.height = o.h; document.body.classList.add('exporting'); E.setFixedSize([o.w, o.h, ...page(o.w, o.h)]);
    if (o.host) o.host.appendChild(comp);
    try {
      hush(true);
      E.hooks.onFrame = () => shoot(o); o.start(); await wait(120);
      const stream = comp.captureStream(60); if (A.rec) A.rec.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      const rec = new MediaRecorder(stream, { mimeType: MIME, videoBitsPerSecond: Math.round(o.w * o.h * 5) }), chunks = [], end = new Promise((r) => { rec.onstop = r; });
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); }; rec.start(500);
      while (!job.stop && !job.drop && !o.done()) { await wait(80); if (o.tick) o.tick(); }
      rec.stop(); await end; stream.getVideoTracks().forEach((t) => t.stop());
      if (job.drop) return false;
      download(new Blob(chunks, { type: MIME.split(';')[0] }), MIME.includes('mp4') ? 'mp4' : 'webm', o.name); return true;
    } finally { E.hooks.onFrame = null; film.job = null; comp.remove(); hush(false); E.setFixedSize(null); document.body.classList.remove('exporting'); }
  }
  $('xGo').addEventListener('click', startExport);
  $('xStop').addEventListener('click', () => { if (recording) recording.stop = true; });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'v') cycleClean(); else if (k === 'm') toggleSound(); else if (DESK) return; else if (k === 'f') { if (CAN_FULL) toggleFull(); } else if (k === 'e') { if (CAN_EXPORT) openExport(!dlg.classList.contains('open')); }
    else if (k === 'escape') openExport(false);
  });
  const url = new URLSearchParams(location.search);
  if (url.has('clean')) { clean = Math.max(0, Math.min(2, +url.get('clean'))) - 1; cycleClean(); }
  if (url.has('export') && CAN_EXPORT) openExport(true);
  // a wallpaper host may start the audio context suspended until the first input: resume it then
  const resume = () => { if (!A.ctx || A.ctx.state === 'suspended') wakeSound(); };
  // the choices this browser remembers arrived before these controls existed
  if (window.OLX_SETTINGS) ['volume', 'soundMode', 'showTools'].forEach((k) => window.livelyPropertyListener(k, window.OLX_SETTINGS.get(k)));
  // no music from a page that is out of sight
  document.addEventListener('visibilitychange', () => { if (!A.ctx || DESK) return; if (document.hidden) A.ctx.suspend(); else if (A.on) A.ctx.resume(); });
  ['pointerdown', 'pointerup', 'keydown'].forEach((k) => window.addEventListener(k, resume, { passive: true }));
  window.OLX_WEB = { audio: A, playSignal, stopSignal, toggleSound, setSound, nowText, openExport, still, film, canFilm: CAN_EXPORT && !!MIME, canSave: CAN_EXPORT };
})();
