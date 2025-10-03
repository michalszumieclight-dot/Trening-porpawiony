
// ==== Plan ABC with alternatives ====
const PLAN = {
  "Dzień A": [
    ["Przysiad klasyczny (3x10)", "Front squat (3x10)", "Goblet squat (3x12)"],
    ["Wyciskanie hantli leżąc skos dodatni (4x12)", "Wyciskanie sztangi skos dodatni (4x10-12)"],
    ["Rozpiętki skos dodatni (3x10)", "Rozpiętki na linkach (3x12-15)"],
    ["Unoszenie hantli bokiem (3x12)", "Unoszenia bokiem na linkach (3x12-15)"],
    ["Biceps hantle z supinacją (4x12)", "Uginanie młotkowe (4x12)"]
  ],
  "Dzień B": [
    ["Martwy ciąg klasyczny (3x10)", "RDL — rumuński (3x10-12)"],
    ["OHP — wyciskanie nad głowę (4x12)", "Wyciskanie hantli siedząc (4x10-12)"],
    ["Podciąganie sztangi wzdłuż tułowia (2x12)", "Wiosłowanie sztangą (4x8-10)", "Face pull (3x12-15)"],
    ["Rozpiętki na bramie stojąc (4x12)", "Pec-deck (4x12-15)"],
    ["Triceps francuz leżąc (3x12)", "Prostowanie na wyciągu (3x10-15)"]
  ],
  "Dzień C": [
    ["Wykroki 4x12 na nogę", "Bułgarskie przysiady (3x8-12)"],
    ["Podciąganie na drążku (3xMAX)", "Ściąganie drążka (4x8-12)"],
    ["Arnoldki (3x12)", "Wyciskanie hantli siedząc (4x10-12)"],
    ["Plank (4x1 min)", "Brzuszki na wyciągu (3x15-20)"],
    ["Dipy + Pompki (superseria) 2xMAX", "Dipy (3x max)", "Pompki klasyczne (3x max)"]
  ]
};

// Tutorial links (fallback to search)
const VIDS = {
  "Przysiad klasyczny (3x10)": "https://www.youtube.com/watch?v=8Kls95w2jFA",
  "RDL — rumuński (3x10-12)": "https://www.youtube.com/watch?v=_oyxCn2iSjU",
  "OHP — wyciskanie nad głowę (4x12)": "https://www.youtube.com/watch?v=_RlRDWO2jfg",
  "Wiosłowanie sztangą (4x8-10)": "https://www.youtube.com/watch?v=axoeDmW0oAY",
  "Face pull (3x12-15)": "https://www.youtube.com/watch?v=ljgqer1ZpXg"
};
function yt(name){ return 'https://www.youtube.com/results?search_query='+encodeURIComponent(name+' technika'); }

// ==== Storage ====
const KEY='michal-abc-v2'; const BASE_KEY='ppl-baselines-v1';
function loadAll(){ try{ return JSON.parse(localStorage.getItem(KEY))||{entries:{}} }catch(e){ return {entries:{}} } }
function saveAll(db){ localStorage.setItem(KEY, JSON.stringify(db)); }
function loadBase(){ try{ return JSON.parse(localStorage.getItem(BASE_KEY))||{} }catch(e){ return {} } }
function saveBase(b){ localStorage.setItem(BASE_KEY, JSON.stringify(b)); }
function fmtKey(dateStr, day, week){ return `${dateStr}__${day}__w${week}`; }
function $(q, el=document){ return el.querySelector(q); }
function todayISO(){ const t=new Date(); return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`; }

// ==== Helpers ====
function isBase(name){
  const baseList = ["Przysiad", "Martwy ciąg", "OHP", "Wiosłowanie sztangą", "Wyciskanie sztangi", "Wyciskanie hantli leżąc"];
  return baseList.some(x=> name.includes(x));
}
function repWindow(name, week){
  if(week === 8) return isBase(name) ? "6–8 (deload)" : "10–12 (deload)";
  if(isBase(name)) return ([1,3,5,7].includes(week)) ? "6–8" : "8–10";
  if(name.includes("Plank") || name.includes("MAX")) return "wg zadania";
  return "10–12";
}
function parseWin(txt){
  const m = txt.match(/(\d+)[^\d]+(\d+)/);
  if(!m) return {lo:0, hi:0};
  return {lo: parseInt(m[1],10), hi: parseInt(m[2],10)};
}

// Find last session for exercise before given date
function lastSession(exName, beforeDate){
  const db = loadAll(); let best = null;
  for(const k of Object.keys(db.entries)){
    const [d] = k.split('__');
    if(d >= beforeDate) continue;
    const entry = db.entries[k];
    if(!entry.slots) continue;
    for(const s of entry.slots){
      if(s.name !== exName) continue;
      let topW = 0, topR = 0;
      (s.sets||[]).forEach(a => {
        const w = parseFloat(a.w||'0'); const r = parseInt(a.r||'0',10);
        if(w>0 && r>0 && w>=topW){ topW=w; topR=r; }
      });
      if(topW>0){ best = {date:d, w:topW, r:topR}; }
    }
  }
  return best;
}

// Proposed weight logic
function proposedWeight(exName, week, baseline, dateStr){
  const last = lastSession(exName, dateStr);
  const inc = isBase(exName) ? 2.5 : 1.0;
  const win = parseWin(repWindow(exName, week));
  if(last){
    if(win.hi && last.r >= win.hi) return Math.round((last.w + inc)*2)/2;
    if(win.lo && last.r < win.lo)  return Math.max(0, Math.round((last.w - inc)*2)/2);
    return last.w; // w środku zakresu — powtórz ciężar
  }
  // fallback: baseline + tygodniowy przyrost
  const base = Number(baseline||0);
  if(!base) return "";
  let add = 0;
  if(isBase(exName)){ if(week>=3) add+=2.5; if(week>=5) add+=2.5; if(week>=7) add+=2.5; }
  else { if(week>=3) add+=1.0; if(week>=5) add+=1.0; if(week>=7) add+=1.0; }
  return Math.round((base+add)*2)/2;
}

// ==== UI ====
function setRow(data={w:'',r:'',notes:''}){
  const row=document.createElement('div'); row.className='set-row';
  row.innerHTML=`
    <input inputmode="decimal" placeholder="Ciężar" value="${data.w??''}">
    <input inputmode="numeric" placeholder="Powtórzenia / czas" value="${data.r??''}">
    <input placeholder="Notatka (RPE, tempo, MAX...)" value="${data.notes??''}">
    <button class="ghost remove">✕</button>`;
  row.querySelector('.remove').onclick=()=>row.remove();
  return row;
}

function slotView(day, idx, saved){
  const options = PLAN[day][idx];
  const chosen = (saved && saved.name && options.includes(saved.name)) ? saved.name : options[0];
  const baseDB = loadBase();
  const baseline = baseDB[chosen] ?? "";
  const wrap=document.createElement('div'); wrap.className='card';
  wrap.innerHTML=`
    <div class="exercise">
      <div class="name">Slot ${idx+1}</div>
      <div class="badge">Ciężar</div><div class="badge">Powtórzenia</div><div class="badge">Notatka</div><div></div>
      <header>Serie</header>
    </div>
    <div class="select-ex">
      <span class="small">Ćwiczenie:</span>
      <select class="chooser"></select>
      <a class="link vid" href="#" target="_blank">🎥 Wideo</a>
      <span class="badge">Target: <span class="repwin"></span></span>
      <span class="badge">Proponowany: <span class="prop"></span></span>
    </div>
    <div class="small">Baza (T1): <input style="width:110px" inputmode="decimal" class="baseline" placeholder="np. 60" value="${baseline}"></div>
    <div class="sets"></div>
    <div class="footer">
      <button class="ghost add-set">+ Dodaj serię</button>
      <button class="ghost auto-fill">Auto‑wypełnij</button>
      <button class="ghost clear-ex">Wyczyść ćwiczenie</button>
    </div>`;

  const chooser=wrap.querySelector('.chooser');
  options.forEach(n=>{ const o=document.createElement('option'); o.value=n;o.textContent=n;if(n===chosen)o.selected=true; chooser.appendChild(o); });
  const setsBox=wrap.querySelector('.sets');
  (saved?.sets?.length? saved.sets : [{},{},{},{}]).forEach(s=> setsBox.appendChild(setRow(s)));
  const vidA=wrap.querySelector('.vid');
  const bInp=wrap.querySelector('.baseline'); const repEl=wrap.querySelector('.repwin'); const propEl=wrap.querySelector('.prop');

  function refreshBadges(){
    const week = Number(document.getElementById('week').value);
    const dateStr = document.getElementById('date').value;
    const name = chooser.value;
    repEl.textContent = repWindow(name, week);
    const prop = proposedWeight(name, week, bInp.value, dateStr);
    propEl.textContent = prop!==""? (prop+" kg"):"—";
    vidA.href = (VIDS[name] || yt(name));
  }
  refreshBadges();

  // events
  wrap.querySelector('.add-set').onclick = ()=> setsBox.appendChild(setRow({}));
  wrap.querySelector('.clear-ex').onclick = ()=> setsBox.innerHTML='';
  wrap.querySelector('.auto-fill').onclick = ()=>{
    const week = Number(document.getElementById('week').value);
    const dateStr = document.getElementById('date').value;
    const name = chooser.value;
    const prop = proposedWeight(name, week, bInp.value, dateStr);
    Array.from(setsBox.querySelectorAll('.set-row')).forEach(r=>{
      const [w,rp] = r.querySelectorAll('input');
      if(prop!=="") w.value = prop;
      const win = repWindow(name, week);
      const m = win.match(/(\d+).+(\d+)/);
      if(m){ const lo=+m[1], hi=+m[2]; rp.value = Math.round((lo+hi)/2); }
    });
  };
  chooser.onchange = ()=>{ setsBox.innerHTML=''; [{},{},{},{}].forEach(s=> setsBox.appendChild(setRow(s))); bInp.value = loadBase()[chooser.value]||""; refreshBadges(); };
  bInp.onchange = ()=>{ const baseDB=loadBase(); const nm=chooser.value; const v=bInp.value.trim(); if(v==="") delete baseDB[nm]; else baseDB[nm]=v; saveBase(baseDB); refreshBadges(); };

  return wrap;
}

function renderJournal(){
  const date = document.getElementById('date').value;
  const day = document.getElementById('day').value;
  const week = Number(document.getElementById('week').value);
  const root = document.getElementById('root'); root.innerHTML='';
  const db = loadAll(); const key = fmtKey(date, day, week); const saved = db.entries[key]||{}; const slots = saved.slots||[];
  PLAN[day].forEach((_,i)=> root.appendChild(slotView(day,i,slots[i])));
}
function saveToday(){
  const date = document.getElementById('date').value;
  const day = document.getElementById('day').value;
  const week = Number(document.getElementById('week').value);
  const db = loadAll(); const key = fmtKey(date, day, week);
  const slots=[];
  document.querySelectorAll('#root .card').forEach(card=>{
    const name = card.querySelector('.chooser').value;
    const sets = Array.from(card.querySelectorAll('.set-row')).map(r=>{
      const ins=r.querySelectorAll('input'); return {w:ins[0].value.trim(), r:ins[1].value.trim(), notes:ins[2].value.trim()};
    });
    slots.push({name, sets});
  });
  db.entries[key]={slots}; saveAll(db);
  toast('Zapisano ✅');
}

// ==== Progress tab ====
let chart;
function listExercises(){
  const s=new Set(); Object.values(PLAN).flat().forEach(lst=> lst.forEach(arr=> arr.forEach(n=> s.add(n)))); return Array.from(s);
}
function calcMetrics(name){
  const db = loadAll(); const pts=[];
  Object.keys(db.entries).forEach(k=>{
    const entry=db.entries[k]; const date=k.split('__')[0];
    (entry.slots||[]).forEach(s=>{
      if(s.name !== name) return;
      let topW=0, topR=0, vol=0;
      (s.sets||[]).forEach(a=>{ const w=parseFloat(a.w||'0'); const r=parseInt(a.r||'0',10); if(w>0&&r>0){ vol+=w*r; if(w>=topW){topW=w; topR=r;} } });
      const e1rm = (topW>0 && topR>0) ? Math.round((topW*(1+topR/30))*2)/2 : 0;
      pts.push({date, top_weight:topW, top_reps:topR, volume:vol, e1rm});
    });
  });
  pts.sort((a,b)=> a.date.localeCompare(b.date)); return pts;
}
function renderChart(){
  const ex = document.getElementById('exSelect').value;
  const metric = document.getElementById('metric').value;
  const pts = calcMetrics(ex); const labels = pts.map(p=>p.date); const data = pts.map(p=>p[metric]);
  const ctx = document.getElementById('chart').getContext('2d'); if(chart) chart.destroy();
  chart = new Chart(ctx,{type:'line',data:{labels,datasets:[{label:ex,data}]},options:{responsive:true,plugins:{legend:{display:true}},scales:{x:{ticks:{autoSkip:true,maxTicksLimit:10}}}}});
  document.getElementById('vidLink').href = VIDS[ex] || yt(ex);
}

// ==== Export/Import ====
function exportData(){
  const blob = new Blob([JSON.stringify(loadAll(),null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='michal_abc_backup.json'; a.click();
}
function importData(file){
  const r=new FileReader(); r.onload=()=>{ try{ const db=JSON.parse(r.result); localStorage.setItem(KEY,JSON.stringify(db)); renderJournal(); toast('Zaimportowano ✅'); }catch(e){ alert('Błąd importu'); } }; r.readAsText(file);
}

// ==== Utils ====
function toast(msg){
  let t=document.getElementById('toast'); if(!t){ t=document.createElement('div'); t.id='toast'; t.style.position='fixed'; t.style.left='50%'; t.style.bottom='24px'; t.style.transform='translateX(-50%)'; t.style.background='var(--accent)'; t.style.color='#fff'; t.style.padding='10px 14px'; t.style.borderRadius='12px'; t.style.boxShadow='0 8px 30px rgba(0,0,0,.35)'; document.body.appendChild(t); }
  t.textContent=msg; t.style.opacity='1'; setTimeout(()=>t.style.opacity='0',1800);
}
function showTab(id){ ['dziennik','progres'].forEach(t=>{ document.getElementById('tab-'+t).classList.toggle('hidden',t!==id); document.querySelector(`.tab[data-tab="${t}"]`).classList.toggle('active',t===id); }); if(id==='progres') fillExercises(); }
function fillExercises(){ const sel=document.getElementById('exSelect'); sel.innerHTML=listExercises().map(n=>`<option>${n}</option>`).join(''); }

// ==== Init ====
document.addEventListener('DOMContentLoaded',()=>{
  document.getElementById('date').value = todayISO();
  document.querySelectorAll('.tab').forEach(t=> t.onclick=()=> showTab(t.dataset.tab));
  document.getElementById('day').onchange=renderJournal;
  document.getElementById('week').onchange=renderJournal;
  document.getElementById('date').onchange=renderJournal;
  document.getElementById('save').onclick=saveToday;
  document.getElementById('auto').onclick=()=>{ document.querySelectorAll('#root .card .auto-fill').forEach(b=>b.click()); toast('Auto‑progresja zastosowana 💪'); };
  document.getElementById('refreshChart').onclick=renderChart;
  document.getElementById('csv').onclick=()=>{
    const ex=document.getElementById('exSelect').value; const pts=calcMetrics(ex);
    let csv="date,top_weight,top_reps,e1rm,volume\n"; pts.forEach(p=> csv+=`${p.date},${p.top_weight},${p.top_reps},${p.e1rm},${p.volume}\n`);
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download='progress_'+ex.replace(/\\s+/g,'_')+'.csv'; a.click();
  };
  document.getElementById('export').onclick=exportData;
  document.getElementById('import').onchange=(e)=> importData(e.target.files[0]);
  renderJournal(); fillExercises();
  if('serviceWorker' in navigator){ navigator.serviceWorker.register('./sw.js'); }
});
