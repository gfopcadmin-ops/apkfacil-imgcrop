(function(){
  const L = CFG.labels || {};
  const m = boot();
  m.innerHTML = `
  <div class="card">
    <div class="drop" id="drop"><b>🖼️ ${esc(L.pick||'')}</b>${esc(L.pickHint||'')}</div>
    <div class="note" id="name"></div>
    <div class="field" style="margin-top:12px"><label>${esc(L.aspect||'')}</label>
      <div class="seg" id="asp">
        <button data-v="0" class="on">${esc(L.free||'')}</button>
        <button data-v="1">1:1</button>
        <button data-v="1.3333333">4:3</button>
        <button data-v="1.7777778">16:9</button>
      </div></div>
    <div class="row">
      <button class="btn ghost" id="rot" style="margin-top:0;padding:10px 8px;font-size:13.5px">↻ ${esc(L.rotate||'')}</button>
      <button class="btn ghost" id="rst" style="margin-top:0;padding:10px 8px;font-size:13.5px">${esc(L.reset||'')}</button>
    </div>
  </div>
  <div class="card">
    <h2>${esc(L.t2||'')}</h2>
    <div class="preview" style="background:#141c2b;padding:6px;min-height:140px"><canvas id="pv" style="touch-action:none;width:100%;height:auto;max-height:none;border-radius:10px"></canvas></div>
    <div class="note" id="info" style="margin-top:9px"></div>
    <div class="row" style="margin-top:6px">
      <button class="btn ghost" id="png">PNG</button>
      <button class="btn grad" id="jpg">JPG</button>
    </div>
    <div class="err" id="err"></div>
    <div class="note">${esc(L.hint||'')}</div>
  </div>`;
  const ACC = (CFG.theme && CFG.theme[0]) || '#10B981';
  let src = null, srcW = 0, srcH = 0, rot = 0, work = null, aspect = 0, crop = {x:0,y:0,w:0,h:0}, DW = 0, DH = 0, drag = null;
  const MIN = 24;
  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }
  function rebuild(){
    const q = ((rot % 360) + 360) % 360, swap = (q % 180) !== 0;
    const c = document.createElement('canvas');
    c.width = swap ? srcH : srcW; c.height = swap ? srcW : srcH;
    const x = c.getContext('2d');
    x.translate(c.width / 2, c.height / 2);
    x.rotate(q * Math.PI / 180);
    x.drawImage(src, -srcW / 2, -srcH / 2);
    work = c;
    fitCrop();
  }
  function fitCrop(){
    const WW = work.width, HH = work.height;
    if(aspect > 0){
      let w = WW, h = w / aspect;
      if(h > HH){ h = HH; w = h * aspect; }
      crop = {x: Math.round((WW - w) / 2), y: Math.round((HH - h) / 2), w: Math.round(w), h: Math.round(h)};
    } else {
      crop = {x: 0, y: 0, w: WW, h: HH};
    }
    draw();
  }
  function draw(){
    if(!work) return;
    const pv = $('#pv'), ctx = pv.getContext('2d');
    const k = Math.min(1, 720 / Math.max(work.width, work.height));
    DW = Math.max(1, Math.round(work.width * k)); DH = Math.max(1, Math.round(work.height * k));
    pv.width = DW; pv.height = DH;
    const sx = DW / work.width, sy = DH / work.height;
    ctx.clearRect(0, 0, DW, DH);
    ctx.drawImage(work, 0, 0, DW, DH);
    const x0 = crop.x * sx, y0 = crop.y * sy, x1 = (crop.x + crop.w) * sx, y1 = (crop.y + crop.h) * sy;
    ctx.fillStyle = 'rgba(8,14,28,.6)';
    ctx.fillRect(0, 0, DW, y0); ctx.fillRect(0, y1, DW, DH - y1);
    ctx.fillRect(0, y0, x0, y1 - y0); ctx.fillRect(x1, y0, DW - x1, y1 - y0);
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1;
    for(let i = 1; i <= 2; i++){
      const gx = x0 + (x1 - x0) * i / 3, gy = y0 + (y1 - y0) * i / 3;
      ctx.beginPath(); ctx.moveTo(gx, y0); ctx.lineTo(gx, y1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(x1, gy); ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    ctx.beginPath(); ctx.arc(x1, y1, 11, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = ACC; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1 - 5, y1); ctx.lineTo(x1 + 5, y1); ctx.moveTo(x1, y1 - 5); ctx.lineTo(x1, y1 + 5); ctx.stroke();
    const w = Math.round(crop.w), h = Math.round(crop.h);
    $('#info').textContent = (L.out || '') + ': ' + w + ' × ' + h + ' px · ' + Math.round(w * h / 1000) + 'K px';
  }
  function pos(ev){
    const pv = $('#pv'), r = pv.getBoundingClientRect();
    const cx = (ev.clientX - r.left) * (pv.width / r.width);
    const cy = (ev.clientY - r.top) * (pv.height / r.height);
    const kx = work.width / pv.width, ky = work.height / pv.height;
    return {cx: cx, cy: cy, x: cx * kx, y: cy * ky, kx: kx, ky: ky};
  }
  const pv = $('#pv');
  pv.addEventListener('pointerdown', function(ev){
    if(!work) return;
    const p = pos(ev);
    const sx = pv.width / work.width, sy = pv.height / work.height;
    const hx = (crop.x + crop.w) * sx, hy = (crop.y + crop.h) * sy;
    const nearHandle = Math.hypot(p.cx - hx, p.cy - hy) <= 38;
    const inside = p.x >= crop.x && p.x <= crop.x + crop.w && p.y >= crop.y && p.y <= crop.y + crop.h;
    if(nearHandle) drag = {mode: 'resize', c0: {x: crop.x, y: crop.y, w: crop.w, h: crop.h}};
    else if(inside) drag = {mode: 'move', px: p.x, py: p.y, c0: {x: crop.x, y: crop.y, w: crop.w, h: crop.h}};
    else drag = null;
    if(drag){
      drag.kx = p.kx; drag.ky = p.ky;
      try{ pv.setPointerCapture(ev.pointerId); }catch(e){}
      ev.preventDefault();
    }
  });
  pv.addEventListener('pointermove', function(ev){
    if(!drag || !work) return;
    const WW = work.width, HH = work.height, p = pos(ev);
    if(drag.mode === 'move'){
      const nx = clamp(drag.c0.x + (p.x - drag.px), 0, WW - drag.c0.w);
      const ny = clamp(drag.c0.y + (p.y - drag.py), 0, HH - drag.c0.h);
      crop = {x: nx, y: ny, w: drag.c0.w, h: drag.c0.h};
    } else {
      const c0 = drag.c0;
      let w = clamp(p.x - c0.x, MIN, WW - c0.x);
      let h = clamp(p.y - c0.y, MIN, HH - c0.y);
      if(aspect > 0){
        if(w / aspect <= HH - c0.y){ h = w / aspect; } else { h = HH - c0.y; w = h * aspect; }
        if(w > WW - c0.x){ w = WW - c0.x; h = w / aspect; }
      }
      crop = {x: c0.x, y: c0.y, w: Math.max(MIN, w), h: Math.max(MIN, h)};
    }
    draw();
    ev.preventDefault();
  });
  function endDrag(){ drag = null; }
  pv.addEventListener('pointerup', endDrag);
  pv.addEventListener('pointercancel', endDrag);
  $$('#asp button').forEach(function(b){
    b.onclick = function(){
      $$('#asp button').forEach(function(x){ x.classList.remove('on'); });
      b.classList.add('on');
      aspect = parseFloat(b.dataset.v) || 0;
      if(work) fitCrop();
    };
  });
  function setSource(st, name){
    src = st;
    srcW = st.naturalWidth || st.width;
    srcH = st.naturalHeight || st.height;
    rot = 0;
    if(name) $('#name').textContent = name + ' · ' + srcW + ' × ' + srcH + ' px · ' + (L.ready || '');
    $('#err').style.display = 'none';
    rebuild();
  }
  $('#drop').onclick = function(){
    pickFiles('image/*', false).then(function(fs){
      if(!fs.length) return;
      const f = fs[0];
      readImage(f).then(function(img){ setSource(img, f.name); }).catch(function(){ toast(T('err')); });
    });
  };
  $('#rot').onclick = function(){ if(!work) return; rot = (rot + 90) % 360; rebuild(); };
  $('#rst').onclick = function(){ if(!work) return; aspect = 0; $$('#asp button').forEach(function(x){ x.classList.toggle('on', x.dataset.v === '0'); }); rot = 0; rebuild(); };
  function output(){
    const w = Math.max(1, Math.round(crop.w)), h = Math.max(1, Math.round(crop.h));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(work, Math.round(crop.x), Math.round(crop.y), w, h, 0, 0, w, h);
    return {cv: c, w: w, h: h};
  }
  function save(kind){
    if(!work){ toast(T('err')); return; }
    const o = output(), cv = o.cv;
    if(kind === 'jpg'){
      const c2 = document.createElement('canvas'); c2.width = o.w; c2.height = o.h;
      const x2 = c2.getContext('2d'); x2.fillStyle = '#ffffff'; x2.fillRect(0, 0, o.w, o.h); x2.drawImage(cv, 0, 0);
      c2.toBlob(function(b){ if(b) saveBlob(b, 'crop-' + o.w + 'x' + o.h + '.jpg'); }, 'image/jpeg', 0.92);
    } else {
      cv.toBlob(function(b){ if(b) saveBlob(b, 'crop-' + o.w + 'x' + o.h + '.png'); }, 'image/png');
    }
  }
  $('#png').onclick = function(){ save('png'); };
  $('#jpg').onclick = function(){ save('jpg'); };
  const D = CFG.demo || {};
  if(isDemo()){
    const st = sampleCanvas(1200, 800, D.label || 'APK');
    setSource(st, 'demo-1200x800.png');
    if(D.aspect){
      aspect = parseFloat(D.aspect) || 0;
      $$('#asp button').forEach(function(x){ x.classList.toggle('on', Math.abs(parseFloat(x.dataset.v) - aspect) < 0.01); });
      fitCrop();
    }
  } else {
    $('#info').textContent = L.noimg || '';
  }
})();
