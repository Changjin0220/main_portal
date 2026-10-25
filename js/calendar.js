/* ══════════════════════════════════════════
   캘린더
══════════════════════════════════════════ */
document.getElementById('clock-btn').addEventListener('click', async ()=>{
  document.getElementById('cal-overlay').classList.add('open');
  await renderCal();
  fetchWeather();
});
document.getElementById('cal-close').addEventListener('click',
  ()=>document.getElementById('cal-overlay').classList.remove('open'));
document.getElementById('cal-overlay').addEventListener('click', e=>{
  if(e.target === e.currentTarget) e.currentTarget.classList.remove('open');
});
document.getElementById('cal-prev').addEventListener('click', async ()=>{
  G.calMonth--;
  if(G.calMonth < 0){ G.calMonth=11; G.calYear--; }
  await renderCal();
});
document.getElementById('cal-next').addEventListener('click', async ()=>{
  G.calMonth++;
  if(G.calMonth > 11){ G.calMonth=0; G.calYear++; }
  await renderCal();
});

const WX_ICON = {
  0:'☀️',1:'🌤️',2:'⛅',3:'☁️',45:'🌫️',
  51:'🌦️',61:'🌧️',71:'🌨️',80:'🌦️',95:'⛈️'
};
const WX_DESC = {
  0:'맑음',1:'대체로 맑음',2:'구름 조금',3:'흐림',45:'안개',
  51:'이슬비',61:'비',71:'눈',80:'소나기',95:'뇌우'
};
let _wxCache = {};

async function fetchWeather(){
  try{
    const r = await fetch('/api/weather-proxy');
    const d = await r.json();
    const cur = d.current_weather;
    document.getElementById('cw-icon').textContent = WX_ICON[cur.weathercode] || '🌡️';
    document.getElementById('cw-temp').textContent = Math.round(cur.temperature) + '°C';
    document.getElementById('cw-desc').textContent = WX_DESC[cur.weathercode] || '';
    _wxCache = {};
    (d.daily?.time||[]).forEach((dt,i)=>{
      _wxCache[dt] = {
        icon: WX_ICON[d.daily.weathercode[i]] || '',
        max:  Math.round(d.daily.temperature_2m_max[i]),
        min:  Math.round(d.daily.temperature_2m_min[i])
      };
    });
    await renderCal();
  } catch(e){
    document.getElementById('cw-desc').textContent = '날씨 정보 없음';
  }
}

let _holidayCache = {};
function pad2(n){ return String(n).padStart(2,'0'); }

async function loadHolidays(year){
  if(_holidayCache[year]) return _holidayCache[year];
  const map = {};
  try{
    const controller = new AbortController();
    const t = setTimeout(()=>controller.abort(), 1500);
    const r = await fetch(`/api/holidays?year=${year}`, {signal:controller.signal});
    clearTimeout(t);
    if(r.ok){
      const arr = await r.json();
      if(Array.isArray(arr)){
        arr.forEach(h=>{
          if(h && h.date) map[h.date] = {name: h.name || '공휴일'};
        });
      }
    }
  } catch(e){}
  _holidayCache[year] = map;
  return map;
}

async function renderCal(){
  const mn = ['1월','2월','3월','4월','5월','6월','7월','8월','9월','10월','11월','12월'];
  document.getElementById('cal-title').textContent = `${G.calYear}년 ${mn[G.calMonth]}`;
  const gridEl = document.getElementById('cal-grid');
  if(!gridEl) return;

  const firstDow = new Date(G.calYear, G.calMonth, 1).getDay();
  const lastDay  = new Date(G.calYear, G.calMonth+1, 0).getDate();
  const today    = new Date();
  const isThisMon = today.getFullYear()===G.calYear && today.getMonth()===G.calMonth;

  const workByDate = {};
  (G.consts||[]).forEach(c=>{
    if(!c.startDate || !c.endDate) return;
    const s = new Date(c.startDate), e = new Date(c.endDate);
    for(let dt=new Date(s); dt<=e; dt.setDate(dt.getDate()+1)){
      if(dt.getFullYear()===G.calYear && dt.getMonth()===G.calMonth){
        const k = dt.getDate();
        if(!workByDate[k]) workByDate[k] = [];
        workByDate[k].push(c);
      }
    }
  });

  const totalCells = Math.ceil((firstDow+lastDay)/7)*7;
  let html = '';
  for(let i=0; i<totalCells; i++){
    const dayNum  = i - firstDow + 1;
    const isOther = dayNum<1 || dayNum>lastDay;
    const actualDay = isOther
      ? (dayNum<1 ? new Date(G.calYear,G.calMonth,dayNum).getDate() : dayNum-lastDay)
      : dayNum;
    const dow     = i % 7;
    const isToday = isThisMon && dayNum===today.getDate();
    const works   = workByDate[dayNum] || [];

    let wx = null;
    if(!isOther){
      const dtKey = `${G.calYear}-${pad2(G.calMonth+1)}-${pad2(dayNum)}`;
      try{ wx = (_wxCache||{})[dtKey]; } catch(e){ wx=null; }
    }

    let cls = 'cal-cell';
    if(isOther)  cls += ' other-month';
    if(isToday)  cls += ' today';
    if(dow===0)  cls += ' sun';
    if(dow===6)  cls += ' sat';
    const dateKey = !isOther ? `${G.calYear}-${pad2(G.calMonth+1)}-${pad2(dayNum)}` : '';

    html += `<div class="${cls}" data-date="${dateKey}">`;
    html += `<div class="cal-day-num">
      ${isToday
        ? `<span class="today-badge">${actualDay}</span>`
        : `<span>${isOther ? actualDay : dayNum}</span>`}
      ${wx && !isOther
        ? `<span class="cal-day-weather">${wx.icon} ${wx.max}°/${wx.min}°</span>`
        : ''}
    </div>`;
    if(!isOther && works.length){
      html += `<div class="cal-work-chips">`;
      works.slice(0,3).forEach((w,wi)=>{
        const chipCls = wi===0?'cal-chip': wi===1?'cal-chip green':'cal-chip blue';
        html += `<div class="${chipCls}">${w.name}</div>`;
      });
      if(works.length>3)
        html += `<div style="font-size:8px;color:var(--t3)">+${works.length-3}건 더</div>`;
      html += '</div>';
    }
    html += '</div>';
  }
  gridEl.innerHTML = html;

  const holidays = await loadHolidays(G.calYear);
  if(holidays && typeof holidays === 'object'){
    gridEl.querySelectorAll('.cal-cell[data-date]').forEach(cell=>{
      const d = cell.getAttribute('data-date');
      if(d && holidays[d]){
        cell.classList.add('holiday');
        const numRow = cell.querySelector('.cal-day-num');
        if(numRow && !numRow.querySelector('.cal-holiday-label')){
          numRow.insertAdjacentHTML('beforeend',
            `<span class="cal-holiday-label">${holidays[d].name||'공휴일'}</span>`);
        }
      }
    });
  }
}