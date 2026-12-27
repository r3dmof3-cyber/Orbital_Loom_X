/* Interplanetary time machine · all directions in the J2000 ecliptic frame. */
(() => {
  'use strict';
  const E = window.__olx, P = window.OLX_PHYS;
  if (!E || !P) return;
  const params = new URLSearchParams(location.search);
  const t = (a,b) => E.lang() === 1 ? b : a;
  const planets = E.PLANETS.concat({key:'sun',ar:'الشمس',en:'Sun',col:[1,.77,.4]});
  const name = i => planets[i][t('ar','en')];
  const dateOf = day => P.dateOf(Math.floor(day-.5)+.5).toISOString().slice(0,10);
  const clip = jd => E.clamp(jd,P.SKY_START,P.SKY_END);
  const now = () => clip(P.jdOf(Date.now()));
  // One millisecond absorbs the rounding of a Julian date, so 12:23 never reads 12:22.
  const stamp = () => new Date(P.dateOf(day).getTime()+1).toISOString();
  const parse = str => {
    const jd = P.jdOf(Date.parse(str));
    return Number.isFinite(jd) && jd>=P.SKY_START && jd<=P.SKY_END && dateOf(jd) === str ? jd : null;
  };
  const key = param => planets.findIndex(p=>p.key===params.get(param));
  let observer = key('skyfrom'), target = key('target'), day = parse(params.get('date')) ?? now();
  if (parse(params.get('date'))!==null && /^([01]\d|2[0-3]):[0-5]\d$/.test(params.get('time'))) {
    day=clip(P.jdOf(Date.parse(params.get('date')+'T'+params.get('time')+'Z')));
  }
  if (observer<0 || observer===8) observer=3;
  if (target<0 || target===observer) target=observer===2 ? 3 : 2;
  let playing=false, speed=1/24, shown=null, shownFor, settled=true, slowed=false, copied, manual='', yaw=0, tilt=0, current, lastDay, dirty=true, drag, picks=[];
  const box = document.createElement('dialog'), launch = document.createElement('button');
  launch.className='tbtn'; launch.id='timeLaunch';
  launch.title='آلة الزمن الكونية · Time machine (T)';
  launch.setAttribute('aria-label',launch.title);
  launch.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 9A9 9 0 1 1 4 15M4 4v5h5M12 7v5l4 2"/></svg><span></span>';
  document.getElementById('tools').append(launch);
  const label=()=>{launch.lastChild.textContent=t('آلة الزمن','Time machine');};
  label(); window.addEventListener('olx:prop',e=>{if(e.detail.name==='language')label();});
  box.id='timeScope'; box.setAttribute('aria-labelledby','timeTitle');
  document.body.append(box);
  const $ = id => box.querySelector('#time'+id);
  const color = arr => 'rgb('+arr.map(v=>Math.round(255*Math.sqrt(v))).join(',')+')';
  const opt = i => '<option value="'+i+'">'+name(i)+'</option>';
  const scope = {enlarged:true,radius:0.205,tick,paint,needsFrame:()=>dirty};
  function open(from,date) {
    if(box.open || E.immersive() || document.querySelector('#echo[open], .gal.on, body.exporting, body.set-open, #xdlg.open')) return;
    if(Number.isInteger(from)) {observer=from; target=2; day=clip(P.jdOf(Date.parse(date)));}
    box.dir=t('rtl','ltr');
    box.innerHTML=`
      <canvas id="timeChart" aria-label="${t('خريطة السماء','Sky chart')}"></canvas>
      <header>
        <div class="timeBrand"><small dir="ltr">ORBITAL LOOM X &nbsp; / &nbsp; 4.5</small><h2 id="timeTitle">${t('آلة الزمن الكونية','Cosmic time machine')}</h2></div>
        <div class="timeRoute">
          <label>${t('أرصد من','View from')}<select id="timeObserver">${E.PLANETS.map((_,i)=>opt(i)).join('')}</select></label>
          <button id="timeSwap" aria-label="${t('اعكس اتجاه الرصد','Swap viewpoints')}">⇄</button>
          <label>${t('أنظر إلى','Look at')}<select id="timeTarget"></select></label>
        </div>
        <button id="timeClose" aria-label="${t('إغلاق','Close')}">×</button>
      </header>
      <aside>
        <div>${t('المسافة','Distance')}<strong id="timeDist" dir="ltr"></strong></div>
        <div>${t('عمر الضوء','Light time')}<strong id="timeAge" dir="ltr"></strong></div>
        <div>${t('الجزء المضاء','Illuminated')}<strong id="timePhase" dir="ltr"></strong></div>
        <div>${t('الاستطالة الشمسية','Solar elongation')}<strong id="timeAngle" dir="ltr"></strong></div>
      </aside>
      <section class="timeDeck">
        <div class="timeCaption"><b id="timeSummary"></b><small id="timeClock" dir="ltr"></small><span class="timeTools"><button id="timeLink"></button><button id="timeLens"></button></span></div>
        <input type="range" dir="ltr" id="timeSeek" aria-label="${t('يوم السنة','Day of year')}" step="1">
        <div class="timeControls">
          <button id="timePlay"></button>
          <select id="timeRate" dir="ltr" aria-label="${t('سرعة الزمن','Rate')}">${[-12,-1,1/24,1,12].map(n=>`<option value="${n}">${n===1/24?t('ساعة/ث','1 h/s'):n+' '+t('يوم/ث','d/s')}</option>`).join('')}</select>
          <input type="date" id="timeDate" dir="ltr" min="${dateOf(P.SKY_START)}" max="${dateOf(P.SKY_END)}" aria-label="${t('التاريخ العالمي','UTC date')}">
          <button id="timeNow">${t('الآن','Now')}</button>
        </div>
        <p id="timeNote"></p>
      </section>`;
    $('Close').onclick=()=>box.close();
    $('Observer').onchange=e=>{
      const old=observer; observer=+e.target.value;
      if(observer===target) target=old;
      aim();
    };
    $('Swap').onclick=()=>{if(target!==8){[observer,target]=[target,observer];aim();}};
    $('Target').onchange=e=>{target=+e.target.value;aim();};
    $('Lens').onclick=()=>{scope.enlarged=!scope.enlarged; aim();};
    $('Play').onclick=()=>play(!playing);
    $('Rate').value=speed; $('Rate').onchange=e=>{speed=+e.target.value;};
    $('Now').onclick=()=>seek(now());
    $('Link').onclick=copyLink;
    $('Date').onfocus=()=>play(false);
    $('Date').onchange=e=>{const jd=parse(e.target.value);if(jd!==null)seek(jd);};
    $('Date').onblur=e=>{e.target.value=dateOf(day);};
    $('Seek').oninput=e=>seek(+e.target.value);
    const chart=$('Chart');
    chart.onpointerdown=e=>{
      if(drag) return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,tilt,moved:false};
      chart.setPointerCapture(e.pointerId);
    };
    chart.onpointermove=e=>{
      if(!drag || drag.id!==e.pointerId) return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved && Math.hypot(dx,dy)<5) return;
      drag.moved=true;
      yaw=drag.yaw+dx*145/innerWidth; tilt=E.clamp(drag.tilt+dy*100/innerHeight,-84,84);
      if(scope.enlarged){scope.enlarged=false;lens();}
      dirty=true;
    };
    chart.onpointerup=e=>{
      if(!drag || drag.id!==e.pointerId) return;
      if(!drag.moved){
        const hit=picks.find(p=>Math.hypot(p.x-e.clientX,p.y-e.clientY)<22);
        if(hit){target=hit.i;scope.enlarged=true;aim();}
      }
      drag=null;
    };
    chart.onpointercancel=()=>{drag=null;};
    document.body.classList.add('timeOpen');
    box.showModal(); scope.bounds=null; scope.enlarged=true; shown=null; manual=''; linked(false); aim(); play(false);
    E.telescope(scope);
  }
  box.onclose=()=>{
    if(box.open)return;
    E.telescope(null); playing=false;drag=null;clearTimeout(copied);
    document.body.classList.remove('timeOpen'); box.replaceChildren();
  };
  launch.onclick=()=>open();
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(box.open){
      e.stopImmediatePropagation();
      if(e.key===' ' && !/INPUT|SELECT|BUTTON/.test(e.target.tagName)){e.preventDefault();play(!playing);}
      if(e.key.toLowerCase()==='t') box.close();
    } else if(e.key.toLowerCase()==='t' && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))open();
  },true);
  window.addEventListener('resize',()=>{dirty=true;});
  function lens(){
    $('Lens').textContent=scope.enlarged?t('عرض السماء','Wide sky'):t('تتبّع وتكبير','Track & enlarge');
    $('Lens').setAttribute('aria-pressed',scope.enlarged);
  }
  function aim(){
    yaw=tilt=0;
    $('Observer').value=observer;
    $('Target').innerHTML=planets.map((_,i)=>i===observer?'':opt(i)).join('');
    $('Target').value=target; $('Swap').disabled=target===8;
    lens();dirty=true;tick(0);
  }
  function play(on){
    playing=on; settled=false; $('Play').textContent=on?t('إيقاف','Pause'):t('تشغيل','Play');
    $('Play').setAttribute('aria-pressed',on);
  }
  function note(){
    const s=manual || (slowed ? t('دوران الكوكب مبطّأ لراحة العين. المواضع والقياسات تتبع السرعة المختارة.','Spin slowed for comfort. Positions and readings follow the chosen rate.')
      : t('من مركز الكوكب بتوقيت UTC. مواضع تقريبية، والأجرام مكبّرة. اسحب لاستكشاف السماء.','Planet-centred view · UTC · Approximate positions, enlarged bodies. Drag to explore.'));
    if($('Note').textContent!==s)$('Note').textContent=s;
    $('Note').classList.toggle('link',!!manual);
  }
  function linked(done){
    const s=done?t('نُسخ الرابط','Link copied'):t('انسخ الرابط','Copy link');
    $('Link').innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+(done?'M5 13l4 4L19 7':'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1-1')+'"/></svg><span role="status">'+s+'</span>';
    $('Link').title=t('انسخ رابط هذه اللحظة','Copy a link to this moment');
    $('Link').setAttribute('aria-label',done?s:$('Link').title);
  }
  // The link carries the viewpoint, target, UTC minute and language.
  function link(){
    const web=/^https?:$/.test(location.protocol) && !window.OLX_DESKTOP;
    const url=new URL(web?location.origin+location.pathname:'https://r3dmof3-cyber.github.io/Orbital_Loom_X/'), at=stamp();
    url.search=new URLSearchParams({skyfrom:planets[observer].key,target:planets[target].key,date:at.slice(0,10)})
      +'&time='+at.slice(11,16)+(E.lang()===1?'&lang=1':'');
    return url.href;
  }
  async function copyLink(){
    const url=link(); let ok=false;
    try { await navigator.clipboard.writeText(url); ok=true; }
    catch {
      // Wallpaper hosts may refuse the clipboard API. The field must sit inside the modal dialog to take focus.
      const field=document.createElement('textarea');
      field.value=url; field.style.cssText='position:fixed;opacity:0'; box.append(field); field.select();
      try { ok=document.execCommand('copy'); } catch { /* shown below */ }
      field.remove();
    }
    if(!box.open)return;
    clearTimeout(copied);
    manual=ok?'':url; linked(ok); note();
    copied=setTimeout(()=>{manual='';if(box.open){linked(false);note();}},ok?2000:12000);
  }
  // A day a second would spin Jupiter more than twice a second. Cap the drawn spin at SPIN_CAP,
  // then ease back to the computed angle once the rate allows it.
  const SPIN_CAP=40*P.D2R;
  function turn(dt,light){
    const o=P.orientation(target,day-light/P.DAY_S), id=observer+':'+target;
    const rate=playing?speed*o.rate*P.D2R:0;
    slowed=scope.enlarged && Math.abs(rate)>SPIN_CAP;
    if(shown===null || shownFor!==id || !scope.enlarged){shown=o.spin;shownFor=id;}
    else {
      shown+=E.clamp(rate,-SPIN_CAP,SPIN_CAP)*dt;
      if(!slowed){
        const gap=P.wrap180((o.spin-shown)*P.R2D)*P.D2R, size=Math.abs(gap);
        shown=size<0.004?o.spin:shown+Math.sign(gap)*Math.min(size,Math.min(size*5,2.1)*dt);
      }
    }
    settled=slowed||shown===o.spin;
    scope.orientation={...o,spin:shown};
  }
  function seek(jd){play(false); day=clip(jd);dirty=true;tick(0);}
  function tick(dt){
    if(!box.open)return;
    if(playing){
      day=clip(day+dt*speed);
      if((day===P.SKY_END && speed>0)||(day===P.SKY_START && speed<0))play(false);
    }
    if(!dirty && lastDay===day && settled)return;
    if(day!==lastDay || current?.observer!==observer){
      current=P.skyFrom(observer,day);current.observer=observer;lastDay=day;
    }
    const b=scope.body=current.bodies.find(q=>q.i===target);
    const [lon,lat]=P.eclLonLat(b.dir);
    scope.direction=scope.enlarged?b.dir:P.fromLonLat(lon+yaw,E.clamp(lat+tilt,-87,87));
    const maxR = Math.max(50, innerHeight/2 - (innerHeight<521 ? 80 : innerWidth<761 ? 193 : 190));
    scope.radius=Math.min(innerWidth<600?0.29:0.195,maxR/(1.18*Math.min(innerWidth,innerHeight)));
    turn(dt,b.light);
    note();
    $('Clock').textContent=stamp().slice(11,16)+' UTC';
    const date=dateOf(day), yr=+date.slice(0,4);
    if($('Date').value!==date && document.activeElement!==$('Date'))$('Date').value=date;
    const range=$('Seek'),start=clip(P.jdOf(Date.UTC(yr,0,1)));
    range.min=start;range.max=clip(P.jdOf(Date.UTC(yr,11,31)));range.value=Math.floor(day-.5)+.5;
    range.setAttribute('aria-valuetext',date);
    const sec=Math.round(b.light);
    $('Age').textContent=[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':');
    $('Dist').textContent=b.dist.toFixed(3)+' AU';
    $('Phase').textContent=(100*b.phase).toFixed(1)+'%';
    $('Angle').textContent=target===8?'—':b.elong.toFixed(1)+'°';
    $('Summary').textContent=t('رصد ','')+name(target)+t(' من ',' from ')+name(observer);
    dirty=true;
  }
  function paint(vp){
    if(!dirty || !box.open)return;
    dirty=false;
    const canvas=$('Chart'), c=canvas.getContext('2d'), w=innerWidth,h=innerHeight;
    const scale=Math.min(devicePixelRatio||1,2,2400/Math.max(w,h));
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    }
    c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,w,h);
    const r=scope.radius*Math.min(w,h),cx=w/2,cy=h/2;
    const point=d=>E.project(vp,d);
    // Reserve screen space when sizing the annotations. Avoid layout reads
    // during playback once the panels have settled.
    if (!scope.bounds || scope.bounds.w!==w || scope.bounds.h!==h) {
      scope.bounds={w,h,rects:['header','aside','.timeDeck'].map(s=>box.querySelector(s).getBoundingClientRect())};
    }
    const covered=(x,y,pad)=>scope.bounds.rects.some(b=>x+pad>b.left-5 && x-pad<b.right+5 && y>b.top-10 && y<b.bottom+10);
    const inFrame=p=>p&&p.x>0&&p.y>0&&p.x<w&&p.y<h&&!covered(p.x,p.y,6);
    const subject=point(scope.body.dir);
    scope.pan=subject ? E.clamp(1.6*(subject.x/w-.5),-.8,.8) : 0;
    c.save();
    if(scope.enlarged){
      c.beginPath();c.rect(0,0,w,h);c.arc(cx,cy,r*1.08,0,P.TAU);c.clip('evenodd');
    }
    c.lineWidth=1;c.strokeStyle='#93c6ff35'; c.setLineDash([3,7]);
    c.beginPath();let prev=null;
    for(let i=0;i<=360;i+=2){
      const p=point(P.fromLonLat(i,0));
      if(p){if(prev)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);}
      prev=p;
    }
    c.stroke();c.setLineDash([]);
    const stars=new Map(), taken=[], dots=current.bodies.map(b=>point(b.dir)).filter(p=>p&&inFrame(p));
    const text=(p,s,color,offset)=>{
      if(!s)return;
      const width=c.measureText(s).width+12;
      // Above the dot, or below it when that place is taken. Beside the enlarged
      // planet the whole name moves outwards, since the disc is masked out, but
      // stays by its own dot and never covers another body's.
      const place=[p.y-offset,p.y+offset+11].map(y=>{
        let x=p.x;
        if(scope.enlarged){
          const reach=r*1.08+3,dy=Math.max(0,Math.abs(y-5-cy)-10);
          const gap=dy<reach?Math.sqrt(reach*reach-dy*dy)+width/2:0;
          if(Math.abs(x-cx)<gap)x=cx+(p.x<cx?-gap:gap);
        }
        return {x:Math.max(width/2,Math.min(w-width/2,x)),y,width};
      }).find(({x,y})=>Math.abs(x-p.x)<=width*.65&&!dots.some(q=>Math.hypot(q.x-p.x,q.y-p.y)>1&&Math.abs(q.x-x)<width/2&&q.y>y-18&&q.y<y+8)&&y>=12&&y<h-4&&!covered(x,y,width/2)&&!taken.some(q=>Math.abs(q.x-x)<(width+q.width)/2&&Math.abs(q.y-y)<20));
      if(!place)return;
      const {x,y}=place;
      taken.push(place); c.strokeStyle='#030912';c.lineWidth=3;c.strokeText(s,x,y);c.fillStyle=color;c.fillText(s,x,y);
    };
    for(const s of current.stars) stars.set(s.id,point(s.dir));
    c.strokeStyle='#89caff4d';c.beginPath();
    for(const ids of P.FIGURES) for(let j=1;j<ids.length;j++){
      const a=stars.get(ids[j-1]),b=stars.get(ids[j]);
      if(a&&b){c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);}
    }
    c.stroke();picks=[];c.textAlign='center';c.font='600 14px Segoe UI, sans-serif';
    for(const b of [scope.body,...current.bodies.filter(b=>b.i!==target)]){
      if(scope.enlarged && b.i===target)continue;
      const p=point(b.dir);if(!inFrame(p))continue;
      if(scope.enlarged && Math.hypot(p.x-cx,p.y-cy)<r*1.08)continue;
      picks.push({...p,i:b.i});
      const ink=color(planets[b.i].col);
      c.fillStyle=ink;c.shadowColor=ink;c.shadowBlur=14;
      c.beginPath();c.arc(p.x,p.y,b.i===8?8:4,0,P.TAU);c.fill();c.shadowBlur=0;
      text(p,name(b.i),ink,13);
    }
    c.font='12px Segoe UI, sans-serif';
    for(const s of current.stars){
      const p=stars.get(s.id);if(!inFrame(p))continue;
      const size=E.clamp(2.45-.48*s.mag,.7,3.5);
      c.fillStyle=color(E.blackbody(s.T));c.shadowColor=c.fillStyle;c.shadowBlur=size*3;
      c.beginPath();c.arc(p.x,p.y,size,0,P.TAU);c.fill();c.shadowBlur=0;
      if(s.mag<1.6)text(p,t(s.ar,s.en),'#c6d6e9',9);
    }
    c.restore();
    if(scope.enlarged){
      c.save();c.translate(cx,cy);
      c.strokeStyle='#a1dfff50'; c.beginPath();c.arc(0,0,r*1.17,0,P.TAU);c.stroke();
      for(let i=0;i<120;i++){
        c.strokeStyle=i%10?'#99d6ff57':'#c7ebffdb';
        c.beginPath();c.moveTo(r*1.17,0);c.lineTo(r*1.17+(i%10?3:10),0);c.stroke();c.rotate(P.TAU/120);
      }
      c.restore();
    }
  }
  window.OLX_TIME={open, voice:()=>box.open ? {i:target,pan:scope.pan||0} : null};
  document.addEventListener('visibilitychange',()=>{dirty=true;});
  window.addEventListener('olx:prop',()=>{dirty=true;});
  if(params.has('skyfrom')&&!params.has('story')&&!params.has('echo')&&!params.has('lab'))open();
})();
