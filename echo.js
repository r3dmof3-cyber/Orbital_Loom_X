/* Orbital Loom X · Light Observatory. The chart is independent of cinematic time. */
(() => {
  'use strict';
  const E = window.__olx, P = window.OLX_PHYS;
  if (!E || !P) return;
  const planets = [0, 1, 3, 4, 5, 6, 7], params = new URLSearchParams(location.search);
  const launch = document.createElement('button'), box = document.createElement('dialog');
  launch.className = 'tbtn';
  launch.id = 'echoLaunch';
  launch.title = 'مرصد الضوء · Light Observatory (O)';
  launch.setAttribute('aria-label', launch.title);
  launch.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="5" cy="19" r="2"/><path d="M5 12a7 7 0 0 1 7 7M5 7a12 12 0 0 1 12 12M5 2a17 17 0 0 1 17 17"/></svg><span></span>';
  document.getElementById('tools').append(launch);
  box.id = 'echo';
  box.setAttribute('aria-labelledby', 'echoTitle');
  document.body.append(box);
  const $ = s => box.querySelector(s), en = () => E.lang() === 1;
  const t = (a,b) => en() ? b : a;
  const name = i => E.PLANETS[i][en() ? 'en' : 'ar'];
  const title = () => t('مرصد الضوء','Light Observatory');
  function label() { launch.lastChild.textContent = title(); }
  label();
  window.addEventListener('olx:prop', e => { if (e.detail.name === 'language') label(); });
  const iso = jd => P.dateOf(jd).toISOString().slice(0,10);
  const today = () => new Date().toISOString().slice(0,10);
  const valid = d => /^\d{4}-\d\d-\d\d$/.test(d) && d >= '1800-01-01' && d <= '2049-12-31' &&
    Number.isFinite(Date.parse(d)) && iso(P.jdOf(Date.parse(d))) === d;
  const clock = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2,'0')).join(':');
  let target = 3, date = valid(params.get('date')) ? params.get('date') : valid(today()) ? today() : '2049-12-31';
  const audio = window.OLX_WEB;
  let lab = params.get('lab') === 'doppler', cueOn, endDemo;
  function cancelDemo() {
    clearTimeout(endDemo);
    pulse?.cancel();
    pulse = null;
    audio.stopSignal();
    box.classList.remove('listening');
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && box.open) { cancelDemo(); update(); }
  });
  let stars, series, flight, pulse, selected, pending;
  function open() {
    if (box.open || document.getElementById('timeScope')?.open || E.immersive() || document.querySelector('.gal.on, body.exporting, body.set-open, #xdlg.open')) return;
    if (planets.includes(E.followed())) target = E.followed();
    box.dir = en() ? 'ltr' : 'rtl';
    box.innerHTML = `
      <header><div><small dir="ltr">ORBITAL LOOM X &nbsp; / &nbsp; 299 792 km/s</small><h2 id="echoTitle">${title()}</h2></div>
      <div class="experiments"><button class="echoTab">${t('زمن الضوء','Light time')}</button><button class="waveTab">${t('مختبر دوبلر','Doppler lab')}</button><button class="timeTab">${t('آلة الزمن','Time machine')}</button></div>
      <button class="dismiss" aria-label="${t('إغلاق','Close')}">×</button></header>
      <div class="echoGrid">
        <section class="sky" dir="ltr"><canvas width="1200" height="1200" role="img"></canvas><i></i><div class="readHead"></div></section>
        <section class="deck">
          <div class="route"><b></b><div><small>${t('إشارة من الأرض إلى','Signal from Earth to')}</small>
          <select aria-label="${t('الوجهة','Destination')}">${planets.map(i => `<option value="${i}">${name(i)}</option>`).join('')}</select></div></div>
          <div class="dates"><input type="date" dir="ltr" min="1800-01-01" max="2049-12-31" aria-label="${t('تاريخ الإرسال','Transmission date')}"><button class="today">${t('اليوم','Today')}</button><small dir="ltr">00:00 UTC</small></div>
          <div class="numbers"><div>${t('وصول الإشارة','One way')}<strong dir="ltr"></strong></div>
          <div>${t('وصول الرد','Round trip')}<strong dir="ltr"></strong></div></div>
          <div class="distance" dir="ltr"></div>
          <div class="actions"><button class="send"></button><button class="cues"></button></div>
          <div class="year"></div>
          <div class="curve" dir="ltr"><svg viewBox="0 0 360 66" preserveAspectRatio="none" aria-hidden="true"><path fill="none" stroke="#80e6ff" stroke-width="2" /></svg>
          <input type="range" min="0" aria-label="${t('يوم السنة','Day of year')}"></div>
          <div class="ends"><button></button><button></button></div>
          <p>${t('خريطة من أعلى، بأحجام مكبّرة ومسافات مدارية بمقياس واحد. زمن تقريبي لردّ فوري في الفراغ، دون احتساب حجب الشمس.','Top view with enlarged bodies and a linear orbital scale. Approximate vacuum travel times with instant reply, ignoring solar blockage.')}</p>
        </section>
      </div>`;
    cueOn = audio.audio.on && audio.audio.mode !== 1;
    $('.echoTab').onclick = () => { lab = false; update(); };
    $('.waveTab').onclick = () => { lab = true; update(); };
    $('.cues').onclick = () => { cueOn = !cueOn; update(); };
    $('select').value = target;
    $('.timeTab').disabled = date < '1800-01-02';
    $('.timeTab').onclick = () => {
      box.addEventListener('close', () => window.OLX_TIME.open(target,date), {once:true});
      box.close();
    };
    $('.dismiss').onclick = () => box.close();
    $('select').onchange = e => { target = +e.target.value; update(); };
    $('[type=date]').onblur = e => { if (!valid(e.target.value)) e.target.value = date; };
    $('.today').disabled = !valid(today());
    $('.today').onclick = () => { date = today(); update(); };
    $('[type=date]').onchange = e => {
      if (valid(e.target.value)) { date = e.target.value; update(); }
      else if (!e.target.value) e.target.value = date;
    };
    $('[type=range]').oninput = e => {
      date = iso(series.start + +e.target.value);
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(update);
    };
    $('.send').onclick = transmit;
    box.showModal();
    E.setChartOpen(true);
    box.scrollTop = 0;
    update();
  }
  box.onclose = () => { if (box.open) return; cancelAnimationFrame(pending); cancelDemo(); stars = null; box.replaceChildren(); E.setChartOpen(false); };
  launch.onclick = open;
  window.addEventListener('keydown', e => {
    if (box.open) { e.stopImmediatePropagation(); return; }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'o' && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) open();
  }, true);

  // Cache an entire calendar year. The curve and extrema refer to daily UTC samples.
  function yearData(year) {
    if (series?.year === year && series.target === target && series.lab === lab) return series;
    const start = P.jdOf(Date.UTC(year,0,1)), days = P.jdOf(Date.UTC(year+1,0,1)) - start;
    const samples = Array.from({length: days}, (_,i) => lab ? P.doppler(target,start+i) : P.lightEcho(target, start+i));
    const values = samples.map(q => lab ? q.shiftHz : q.total), lo = Math.min(...values), hi = Math.max(...values);
    const path = values.map((v,i) => (i ? 'L' : 'M') + (360*i/(days-1)).toFixed(2) + ' ' + (60-54*(v-lo)/(hi-lo)).toFixed(2)).join('');
    const orbits = lab ? [] : [2,target].map(i => P.planetEllipse(i,start+days/2,256));
    return series = { year, target, lab, start, days, samples, path, orbits, ends: [values.indexOf(lo), values.indexOf(hi)] };
  }
  function update() {
    if (!box.open) return;
    cancelAnimationFrame(pending);
    cancelDemo();
    box.classList.toggle('doppler',lab);
    $('.echoTab').setAttribute('aria-pressed',String(!lab));
    $('.waveTab').setAttribute('aria-pressed',String(lab));
    $('.cues').hidden = lab;
    $('.cues').setAttribute('aria-pressed',String(cueOn));
    $('.cues').textContent = cueOn ? t('صوت ✓','Cues ✓') : t('صوت','Cues');
    $('.cues').title = t('صوت النبضة فقط','Pulse sounds only');
    $('.route small').textContent = lab ? t('إشارة إلى الأرض من','Signal to Earth from') : t('إشارة من الأرض إلى','Signal from Earth to');
    const s = yearData(+date.slice(0,4)), day = P.jdOf(Date.parse(date)) - s.start;
    selected = s.samples[day];
    const key = E.PLANETS[target].key, globe = $('.route b');
    if (globe.dataset.key !== key) {
      globe.dataset.key = key;
      globe.style.backgroundImage = 'url("' + (window.OLX_MAPS?.[key] || 'textures/'+key+'.jpg') + '")';
    }
    $('.timeTab').disabled = date < '1800-01-02';
    $('[type=date]').value = date;
    const range = $('[type=range]');
    range.max = s.days-1; range.value = day; range.setAttribute('aria-valuetext', date);
    const labels = box.querySelectorAll('.numbers div');
    if (lab) {
      const d = selected, signed = x => (x>0 ? '+' : '') + x.toFixed(2);
      labels[0].firstChild.nodeValue = t('السرعة الشعاعية','Radial speed');
      labels[1].firstChild.nodeValue = t('انزياح إشارة ١ غيغاهرتز','Shift at 1 GHz');
      $('strong').textContent = signed(d.speed)+' km/s';
      $('.numbers div:last-child strong').textContent = signed(d.shiftHz/1000)+' kHz';
      const color = d.speed < 0 ? '#7ae4ff' : '#ff9876';
      box.style.setProperty('--shift', color);
      $('.distance').textContent = '440 Hz   →   '+d.audible.toFixed(2)+' Hz';
      $('.send').textContent = t('استمع للمرجع ثم الإشارة','Play reference then signal');
      $('.year').textContent = t('انزياح التردد خلال ','Frequency shift in ')+s.year;
      $('p').textContent = t('إشارة راديوية افتراضية. الاقتراب يرفع التردد والابتعاد يخفضه. نكبّر الفرق النسبي ١٥٠٠ مرة لتسمعه وترى أثره على الموجة.',
        'Simulated radio signal. Approach raises pitch and recession lowers it. The sound and wave magnify the fractional shift 1,500 times.');
    } else {
      labels[0].firstChild.nodeValue = t('وصول الإشارة','One way');
      labels[1].firstChild.nodeValue = t('وصول الرد','Round trip');
      $('p').textContent = t('خريطة من أعلى، بأحجام مكبّرة ومسافات مدارية بمقياس واحد. زمن تقريبي لردّ فوري في الفراغ، دون احتساب حجب الشمس.','Top view with enlarged bodies and a linear orbital scale. Approximate vacuum travel times with instant reply, ignoring solar blockage.');
      $('strong').textContent = clock(Math.round(selected.outbound));
      $('.numbers div:last-child strong').textContent = clock(Math.round(selected.total));
      $('.distance').textContent = (selected.outbound/P.LIGHT_AU_S).toFixed(3)+' AU   ·   '+Math.round(selected.outbound*P.C_KMS).toLocaleString('en-US')+' km';
      $('.send').textContent = t('أرسل نبضة ضوئية','Send light pulse') + '   ·   ' + t('عرض في ٦ ثوانٍ','6 s replay');
      $('.year').textContent = t('زمن الذهاب والعودة خلال ','Round-trip time in ') + s.year;
    }
    if ($('path').getAttribute('d') !== s.path) $('path').setAttribute('d', s.path);
    box.querySelectorAll('.ends button').forEach((b,i) => {
      const d = iso(s.start+s.ends[i]);
      b.textContent = (lab ? (i ? t('الأعلى','Highest') : t('الأدنى','Lowest')) : (i ? t('الأطول','Longest') : t('الأقصر','Shortest'))) + '  ·  ' + new Intl.DateTimeFormat(en() ? 'en-GB' : 'ar-KW-u-nu-latn', {day:'numeric', month:'short', timeZone:'UTC'}).format(new Date(d));
      b.onclick = () => { date = d; update(); };
    });
    draw(s, selected);
  }
  function draw(s,q) {
    const canvas = $('canvas'), c = canvas.getContext('2d');
    if (!stars) {
      stars = document.createElement('canvas');
      stars.width = stars.height = 1200;
      const sky = stars.getContext('2d'), rnd = E.mulberry32(127);
      for (let i=0; i<920; i++) {
        sky.fillStyle = 'rgba(187,219,255,'+rnd()*.56+')';
        const r = .6 + rnd()*2.6;
        sky.fillRect(rnd()*1200,rnd()*1200,r,r);
      }
    }
    canvas.setAttribute('aria-label', name(2)+' → '+name(target)+' → '+name(2));
    c.clearRect(0,0,1200,1200);
    c.drawImage(stars,0,0);
    if (lab) return drawDoppler(c,q);
    const scale = 480 / Math.max(...s.orbits.flat().map(p => Math.hypot(...p)));
    const xy = p => [600+p[0]*scale,600-p[1]*scale];
    const earth = xy(q.earth), relay = xy(q.relay), home = xy(q.home);
    const line = (pts,color,width) => {
      c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.strokeStyle = color; c.lineWidth = width; c.stroke();
    };
    const cyan = '#74deff', gold = '#ffc183';
    s.orbits.forEach((orbit,i) => line(orbit.map(xy), i ? '#ffc18370' : '#74deff80', 2));
    c.setLineDash([7,9]); line([earth,relay],'#edfaffbb',3); c.setLineDash([]);
    function body([x,y],color,r) {
      const g = c.createRadialGradient(x,y,0,x,y,r*6);
      g.addColorStop(0,color+'aa'); g.addColorStop(.24,color+'33'); g.addColorStop(1,color+'00');
      c.fillStyle = g; c.fillRect(x-r*6,y-r*6,r*12,r*12);
      c.fillStyle = color; c.beginPath(); c.arc(x,y,r,0,P.TAU); c.fill();
    }
    body([600,600],'#ffe3a6', Math.min(22,scale*.24));
    body(earth,cyan,12); body(relay,gold,15);
    c.font = '600 36px Segoe UI, sans-serif'; c.textAlign='center';
    for (const [p,i,color,side] of [[earth,2,cyan,earth[1]<relay[1]?-1:1],[relay,target,gold,earth[1]<relay[1]?1:-1]]) {
      const x = Math.max(105,Math.min(1095,p[0])), y = p[1]+side*55+10;
      c.strokeStyle='#060e1e'; c.lineWidth=9; c.strokeText(name(i),x,y); c.fillStyle=color; c.fillText(name(i),x,y);
    }
    flight = [earth,relay,home].map(([x,y],i) => ({left:x/12+'%',top:y/12+'%',opacity:1,offset:[0,q.outbound/q.total,1][i]}));
  }
  function drawDoppler(c,d) {
    const approaching = d.speed < 0, color = approaching ? '#7ae4ff' : '#ff9876';
    const label = approaching ? t('يقترب من الأرض','Approaching Earth') : t('يبتعد عن الأرض','Receding from Earth');
    c.canvas.setAttribute('aria-label',name(target)+' · '+label);
    c.textAlign = 'center';
    c.font = '600 54px Segoe UI, sans-serif';
    c.fillStyle = color; c.fillText(label,600,150);
    // Two traces share the same time window. Only the centre filament
    // carries the measurement. Fine translucent layers form its envelope.
    function trace(y,hz,ink,caption) {
      const glow = c.createRadialGradient(600,y,0,600,y,540);
      glow.addColorStop(0,ink+'23'); glow.addColorStop(1,ink+'00');
      c.fillStyle = glow; c.save(); c.translate(600,y); c.scale(1,0.32); c.translate(-600,-y); c.fillRect(40,y-550,1120,1100); c.restore();
      c.lineWidth=1; c.strokeStyle=ink+'44'; c.beginPath();
      for (let j=0;j<=20;j++) {
        const x = 80+52*j;
        c.moveTo(x,y-120); c.lineTo(x,y+120);
      }
      c.moveTo(80,y); c.lineTo(1120,y); c.stroke();
      c.font='500 36px Segoe UI, sans-serif'; c.fillStyle=ink;
      c.direction = en() ? 'ltr' : 'rtl'; c.fillText(caption,600,y-158);
      for (let j=-12;j<=12;j++) {
        c.beginPath();
        for (let k=0;k<=780;k++) {
          const u=k/780, phi=P.TAU*u*hz*0.02;
          const amp=111*(1-Math.abs(j)*0.035);
          c.lineTo(80+1040*u,y+amp*Math.sin(phi+j*0.084*Math.sin(3*Math.PI*u)));
        }
        c.strokeStyle = j ? ink+'37' : ink;
        c.lineWidth = j ? 1.6 : 5; c.stroke();
      }
    }
    trace(455,440,'#cedbf2',t('المرجع','Reference')+'   ·   \u2066440 Hz\u2069');
    trace(875,d.audible,color,name(target)+'   ·   \u2066'+d.audible.toFixed(2)+' Hz\u2069');
    c.fillStyle='#a8bbd2'; c.font='31px Consolas, monospace';
    c.direction='ltr'; c.fillText('0 ms',115,1080); c.fillText('20 ms',1080,1080);
  }
  function transmit() {
    if (box.classList.contains('listening')) { update(); return; }
    cancelDemo();
    if (lab) {
      if (!audio.playSignal(selected)) {
        $('.send').textContent = t('تحقّق من مستوى الصوت','Check sound volume');
        return;
      }
      box.classList.add('listening');
      $('.send').textContent = t('إيقاف المقارنة','Stop comparison');
      endDemo = setTimeout(update,2670);
      return;
    }
    if (cueOn && !audio.playSignal({relay:6*selected.outbound/selected.total,
      pan:flight.slice(0,2).map(p => (parseFloat(p.left)-50)/62.5)})) {
      $('.cues').textContent = t('تحقّق من الصوت','Check volume');
    }
    pulse = $('.sky i').animate(flight,{duration:6000,easing:'linear'});
    $('.send').textContent = t('النبضة في الطريق · إعادة','In flight · Restart');
    pulse.onfinish = () => { $('.send').textContent = t('وصل الرد · أعد الإرسال','Reply received · Send again'); };
  }
  const deep = planets.find(i => E.PLANETS[i].key === params.get('echo'));
  if ((deep !== undefined || lab) && !params.has('story')) { target = deep ?? 3; open(); }
})();
