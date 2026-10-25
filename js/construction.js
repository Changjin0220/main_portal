
/* ══════════════════════════════════════════
   공사현황
══════════════════════════════════════════ */
function renderConstTable(){
  const tb  = document.getElementById('const-tbody');
  const cnt = G.consts.length;
  document.getElementById('const-cnt').textContent = cnt;
  document.getElementById('const-avg').textContent =
    (cnt ? (G.consts.reduce((s,c) => s + (parseFloat(c.rateKm) || 0), 0) / cnt).toFixed(1) : 0) + '%';
  document.getElementById('const-today').textContent =
    G.consts.filter(c => c.todayPlan && c.todayPlan.trim()).length + '개소';

  if(!cnt){
    tb.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:24px;color:var(--t3)">등록된 공사가 없습니다</td></tr>';
    return;
  }

  tb.innerHTML = G.consts.map(c => {
    const rKm = parseFloat(c.rateKm) || 0;
    const rEa = parseFloat(c.rateEa) || 0;
    const col  = rKm >= 80 ? 'var(--green)' : rKm >= 50 ? 'var(--ora)' : 'var(--blue)';

    return `<tr>
      <td><span class="cn-link" onclick="openMgmt('${c.id}')">${c.name}</span></td>
      <td style="font-size:10px;color:var(--t2)">
        ${c.totalKm || 0}km<br>
        <span style="color:var(--t3)">${c.totalEa || 0}개소</span>
      </td>
      <td style="font-size:10px;color:var(--t3)">${c.startDate || ''} ~ ${c.endDate || ''}</td>
      <td style="font-size:10px">
        ${c.planKm || 0}km<br>
        <span style="color:var(--t3)">${c.planEa || 0}개소</span>
      </td>
      <td style="font-size:10px">
        ${c.monthKm || 0}km<br>
        <span style="color:var(--t3)">${c.monthEa || 0}개소</span>
      </td>
      <td style="font-size:10px">
        ${c.accumKm || 0}km<br>
        <span style="color:var(--t3)">${c.accumEa || 0}개소</span>
      </td>
      <td>
        <div style="display:flex;flex-direction:column;gap:3px">
          <div style="display:flex;align-items:center;gap:4px">
            <div class="progress" style="width:44px">
              <div class="pf" style="width:${Math.min(rKm,100)}%;background:${col}"></div>
            </div>
            <span style="font-size:9px;font-weight:600;color:${col};min-width:34px">${rKm.toFixed(1)}%</span>
            <span style="font-size:8px;color:var(--t3)">km</span>
          </div>
          <div style="display:flex;align-items:center;gap:4px">
            <div class="progress" style="width:44px">
              <div class="pf" style="width:${Math.min(rEa,100)}%;background:var(--pur)"></div>
            </div>
            <span style="font-size:9px;font-weight:600;color:var(--pur);min-width:34px">${rEa.toFixed(1)}%</span>
            <span style="font-size:8px;color:var(--t3)">개소</span>
          </div>
        </div>
      </td>
      <td style="font-size:10px;color:var(--t2);max-width:120px;
                 overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
        ${c.todayPlan || '-'}
      </td>
      <td style="color:var(--t3)">${c.manager || '-'}</td>
      <td>
        <div style="display:flex;gap:3px">
          <button class="btn-blue" onclick="completeConst('${c.id}')">준공</button>
          <button class="btn-icon" onclick="editConst('${c.id}')">
            <i class="ico"><svg viewBox="0 0 24 24">
              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg></i>
          </button>
          <button class="btn-icon" onclick="deleteConst('${c.id}')" style="color:var(--red)">
            <i class="ico"><svg viewBox="0 0 24 24">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14H6L5 6"/>
              <path d="M10 11v6M14 11v6"/>
              <path d="M9 6V4h6v2"/>
            </svg></i>
          </button>
        </div>
      </td>
    </tr>`;
  }).join('');
}
let _editConstId=null;
/* ── 누적공정률 자동계산 ── */
function calcConstRate(){
  const totalKm = parseFloat(document.getElementById('c-km')?.value)      || 0;
  const totalEa = parseFloat(document.getElementById('c-ea')?.value)      || 0;
  const accumKm = parseFloat(document.getElementById('c-accum-km')?.value)|| 0;
  const accumEa = parseFloat(document.getElementById('c-accum-ea')?.value)|| 0;

  const rateKmEl = document.getElementById('c-rate-km');
  const rateEaEl = document.getElementById('c-rate-ea');

  if(rateKmEl){
    rateKmEl.value = totalKm > 0 ? (accumKm / totalKm * 100).toFixed(1) + '%' : '-';
  }
  if(rateEaEl){
    rateEaEl.value = totalEa > 0 ? (accumEa / totalEa * 100).toFixed(1) + '%' : '-';
  }
}
function openAddConst(){
  _editConstId = null;
  document.getElementById('m-const-ttl').textContent = '공사 추가';
  document.getElementById('c-submit-btn').textContent = '추가';

  ['c-name','c-km','c-ea',
   'c-plan-km','c-plan-ea',
   'c-start','c-end',
   'c-month-km','c-month-ea',
   'c-accum-km','c-accum-ea',
   'c-rate-km','c-rate-ea',
   'c-mgr','c-today'
  ].forEach(id => { const e = document.getElementById(id); if(e) e.value = ''; });

  ensureReviewStructure();
  const sel = document.getElementById('c-review-id');
  if(sel){
    sel.innerHTML = '<option value="">-- 선택 안함 --</option>' +
      (G.budget.투자심의 || []).map(p =>
        '<option value="' + p.id + '">' + (p.name || '미입력') +
        ' (잔액 ' + f(calcReviewRemain(p).remain) + '백만원)</option>'
      ).join('');
  }
  const infoEl = document.getElementById('c-review-info');
  if(infoEl) infoEl.style.display = 'none';
  openM('m-const');
}
function onConstReviewSelect(val){
  const infoEl=document.getElementById('c-review-info');if(!val){if(infoEl)infoEl.style.display='none';return;}
  const proj=(G.budget.투자심의||[]).find(p=>p.id===val);if(!proj||!infoEl) return;
  const{budget,remain}=calcReviewRemain(proj);
  document.getElementById('c-review-budget').textContent=f(budget)+'백만원';
  document.getElementById('c-review-remain').textContent=f(remain)+'백만원';
  infoEl.style.display='block';
}
function editConst(id){
  _editConstId = id;
  const c = G.consts.find(x => x.id === id);
  if(!c) return;

  document.getElementById('m-const-ttl').textContent = '공사 수정';
  document.getElementById('c-submit-btn').textContent = '수정';

  [
    ['c-name',     'name'],
    ['c-km',       'totalKm'],
    ['c-ea',       'totalEa'],
    ['c-plan-km',  'planKm'],
    ['c-plan-ea',  'planEa'],
    ['c-start',    'startDate'],
    ['c-end',      'endDate'],
    ['c-month-km', 'monthKm'],
    ['c-month-ea', 'monthEa'],
    ['c-accum-km', 'accumKm'],
    ['c-accum-ea', 'accumEa'],
    ['c-mgr',      'manager'],
    ['c-today',    'todayPlan'],
  ].forEach(([elId, key]) => {
    const e = document.getElementById(elId);
    if(e) e.value = c[key] || '';
  });

  calcConstRate();

  ensureReviewStructure();
  const sel = document.getElementById('c-review-id');
  if(sel){
    sel.innerHTML = '<option value="">-- 선택 안함 --</option>' +
      (G.budget.투자심의 || []).map(p =>
        '<option value="' + p.id + '">' + (p.name || '미입력') +
        ' (잔액 ' + f(calcReviewRemain(p).remain) + '백만원)</option>'
      ).join('');
    if(c.reviewId) sel.value = c.reviewId;
  }
  const infoEl = document.getElementById('c-review-info');
  if(infoEl) infoEl.style.display = 'none';
  openM('m-const');
}
async function submitConst(){
  const name = document.getElementById('c-name').value.trim();
  if(!name){ toast('공사명을 입력하세요'); return; }

  const reviewId = document.getElementById('c-review-id')?.value || '';

  const totalKm = parseFloat(document.getElementById('c-km').value)       || 0;
  const totalEa = parseFloat(document.getElementById('c-ea').value)       || 0;
  const accumKm = parseFloat(document.getElementById('c-accum-km').value) || 0;
  const accumEa = parseFloat(document.getElementById('c-accum-ea').value) || 0;
  const rateKm  = totalKm > 0 ? (accumKm / totalKm * 100).toFixed(1) : '0.0';
  const rateEa  = totalEa > 0 ? (accumEa / totalEa * 100).toFixed(1) : '0.0';

  const data = {
    name,
    totalKm:   document.getElementById('c-km').value,
    totalEa:   document.getElementById('c-ea').value,
    planKm:    document.getElementById('c-plan-km').value,
    planEa:    document.getElementById('c-plan-ea').value,
    startDate: document.getElementById('c-start').value,
    endDate:   document.getElementById('c-end').value,
    monthKm:   document.getElementById('c-month-km').value,
    monthEa:   document.getElementById('c-month-ea').value,
    accumKm:   document.getElementById('c-accum-km').value,
    accumEa:   document.getElementById('c-accum-ea').value,
    rateKm,
    rateEa,
    rate: rateKm,
    manager:   document.getElementById('c-mgr').value,
    todayPlan: document.getElementById('c-today').value,
    reviewId,
    kiseongList: []
  };

  try{
    if(_editConstId){
      const existing = G.consts.find(x => x.id === _editConstId);
      if(existing) data.kiseongList = existing.kiseongList || [];
      await A.put('/api/construction/' + _editConstId, data);
      const i = G.consts.findIndex(x => x.id === _editConstId);
      if(i >= 0) G.consts[i] = { ...G.consts[i], ...data };
      toast('수정되었습니다');
    } else {
      const res = await A.post('/api/construction', data);
      G.consts.push(res);
      if(reviewId){
        ensureReviewStructure();
        const proj = (G.budget.투자심의 || []).find(x => x.id === reviewId);
        if(proj){
          if(!proj.orders) proj.orders = [];
          proj.orders.push({ contractAmt:0, doneAmt:0, finalAmt:0, constId:res.id, kiseongList:[] });
          await A.put('/api/budget', G.budget);
          renderReviewBudget();
        }
      }
      toast('추가되었습니다.' + (reviewId ? ' 투자심의 예산에 연결되었습니다.' : ''));
    }
    closeM('m-const');
    renderConstTable();
    renderDash();
  } catch(e){
    toast('공사 추가/수정 실패: 서버를 확인하세요');
  }
}
async function deleteConst(id){if(!confirm('삭제하시겠습니까?'))return;await A.del('/api/construction/'+id);G.consts=G.consts.filter(x=>x.id!==id);renderConstTable();renderDash();toast('삭제되었습니다');}

/* ══════════════════════════════════════════
   준공자료실
══════════════════════════════════════════ */
function renderArchiveTable(){
  const tb=document.getElementById('archive-tbody');
  if(!G.archives.length){tb.innerHTML='<tr><td colspan="10" style="text-align:center;padding:24px;color:var(--t3)">등록된 준공자료가 없습니다</td></tr>';return;}
  tb.innerHTML=G.archives.map(a=>{
    const hasQty  = a.totalKm || a.totalEa;
    const hasRate = a.rateKm  || a.rateEa;
    return `<tr>
      <td style="font-weight:500">${a.name}</td>
      <td style="font-size:10px;color:var(--t2)">${hasQty ? `${a.totalKm||0}km<br><span style="color:var(--t3)">${a.totalEa||0}개소</span>` : '-'}</td>
      <td style="font-size:10px;color:var(--t3)">${a.period||'-'}</td>
      <td style="color:var(--t3)">${a.manager||'-'}</td>
      <td style="font-size:10px">${hasRate ? `${a.rateKm||0}%<br><span style="color:var(--t3)">${a.rateEa||0}%</span>` : '-'}</td>
      <td style="color:var(--t3)">${a.year||'-'}</td>
      <td>${a.company||'-'}</td>
      <td style="text-align:right" class="num">${a.contract?f(a.contract)+'원':'-'}</td>
      <td style="text-align:right;color:var(--green)" class="num">${a.finalCost?f(a.finalCost)+'원':'-'}</td>
      <td><div style="display:flex;gap:3px">
        <button class="btn-icon" style="font-size:10px;width:auto;padding:0 8px" onclick="viewArchive('${a.id}')">상세</button>
        <button class="btn-icon" onclick="editArchive('${a.id}')"><i class="ico"><svg viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></i></button>
        <button class="btn-icon" onclick="deleteArchive('${a.id}')" style="color:var(--red)"><i class="ico"><svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg></i></button>
      </div></td>
    </tr>`;
  }).join('');
}
let _editArchId=null;
function openAddArchive(){_editArchId=null;document.getElementById('m-arch-ttl').textContent='준공자료 등록';document.getElementById('a-submit-btn').textContent='등록';['a-name','a-year','a-company','a-mgr','a-period','a-contract','a-final','a-note'].forEach(id=>{const e=document.getElementById(id);if(e)e.value='';});openM('m-archive');}
function editArchive(id){_editArchId=id;const a=G.archives.find(x=>x.id===id);if(!a)return;document.getElementById('m-arch-ttl').textContent='수정';document.getElementById('a-submit-btn').textContent='수정';[['a-name','name'],['a-year','year'],['a-company','company'],['a-mgr','manager'],['a-period','period'],['a-contract','contract'],['a-final','finalCost'],['a-note','note']].forEach(([id,k])=>{const e=document.getElementById(id);if(e)e.value=a[k]||'';});openM('m-archive');}
async function submitArchive(){
  const name=document.getElementById('a-name').value.trim();if(!name){toast('공사명을 입력하세요');return;}
  const data={name,year:document.getElementById('a-year').value,company:document.getElementById('a-company').value,manager:document.getElementById('a-mgr').value,period:document.getElementById('a-period').value,contract:document.getElementById('a-contract').value,finalCost:document.getElementById('a-final').value,note:document.getElementById('a-note').value};
  if(_editArchId){await A.put('/api/completed/'+_editArchId,data);const i=G.archives.findIndex(x=>x.id===_editArchId);G.archives[i]={...G.archives[i],...data};toast('수정되었습니다');}
  else{const res=await A.post('/api/completed',data);G.archives.push(res);toast('등록되었습니다');}
  closeM('m-archive');renderArchiveTable();
}
async function deleteArchive(id){if(!confirm('삭제하시겠습니까?'))return;await A.del('/api/completed/'+id);G.archives=G.archives.filter(x=>x.id!==id);renderArchiveTable();toast('삭제되었습니다');}
function viewArchive(id){
  const a=G.archives.find(x=>x.id===id);if(!a) return;
  document.getElementById('arch-detail-ttl').textContent=a.name;
  const fields=[
    ['공사년도',a.year||'-'],['시공사',a.company||'-'],['담당자',a.manager||'-'],['공사기간',a.period||'-'],
  ];
  if(a.totalKm||a.totalEa) fields.push(['전체물량', `${a.totalKm||0}km / ${a.totalEa||0}개소`]);
  if(a.rateKm||a.rateEa)   fields.push(['누적공정률', `${a.rateKm||0}% (km) / ${a.rateEa||0}% (개소)`]);
  if(a.accumKm||a.accumEa) fields.push(['누적시공', `${a.accumKm||0}km / ${a.accumEa||0}개소`]);
  fields.push(['최초계약가',a.contract?f(a.contract)+'원':'-'], ['준공가',a.finalCost?f(a.finalCost)+'원':'-']);
  document.getElementById('arch-detail-body').innerHTML=`<div class="fg2" style="margin-bottom:12px">${fields.map(([l,v])=>`<div style="background:var(--bg);border-radius:8px;padding:10px;border:.5px solid var(--cb)"><div style="font-size:10px;color:var(--t3);margin-bottom:3px">${l}</div><div style="font-size:13px;font-weight:500">${v}</div></div>`).join('')}</div>${a.note?`<div style="background:var(--bg);border-radius:8px;padding:10px;font-size:12px;line-height:1.6;color:var(--t2)">${a.note}</div>`:''}`;
  openM('m-arch-detail');
}

/* ── 준공 처리: 공사현황 → 준공자료실로 이동 ── */
async function completeConst(id){
  if(!confirm('준공하시겠습니까?')) return;
  const c=G.consts.find(x=>x.id===id);
  if(!c) return;
  const period = (c.startDate && c.endDate) ? `${c.startDate} ~ ${c.endDate}` : '';
  const year   = (c.endDate || c.startDate || '').slice(0,4) || String(new Date().getFullYear());
  const archiveData = {
    name: c.name, year, company: c.contractData?.company || '', manager: c.manager || '',
    period, contract: c.totalCost || '', finalCost: '', note: c.todayPlan ? `최근 작업계획: ${c.todayPlan}` : '',
    totalKm: c.totalKm || 0, totalEa: c.totalEa || 0,
    planKm:  c.planKm  || 0, planEa:  c.planEa  || 0,
    monthKm: c.monthKm || 0, monthEa: c.monthEa || 0,
    accumKm: c.accumKm || 0, accumEa: c.accumEa || 0,
    rateKm:  c.rateKm  || '0.0', rateEa: c.rateEa || '0.0',
    startDate: c.startDate || '', endDate: c.endDate || '',
    origConstId: c.id
  };
  try{
    const res = await A.post('/api/completed', archiveData);
    G.archives.push(res);
    await A.del('/api/construction/'+id);
    G.consts = G.consts.filter(x=>x.id!==id);
    renderConstTable();
    renderArchiveTable();
    renderDash();
    switchConstSubTab('const-archive');
    toast('✅ 준공 처리되어 준공자료실로 이동되었습니다');
  }catch(e){
    toast('❌ 준공 처리 실패: 서버를 확인하세요');
  }
}
function switchConstSubTab(tabId){
  const bar=document.querySelector('#page-const .tab-bar');
  if(!bar) return;
  bar.querySelectorAll('.tab-btn').forEach(b=>b.classList.toggle('on', b.dataset.tab===tabId));
  document.querySelectorAll('#page-const .tab-content').forEach(el=>el.classList.toggle('on', el.id===tabId));
}


/* ══════════════════════════════════════════
   공사관리
══════════════════════════════════════════ */
function openMgmt(constId){
  G.curConstId=constId;
  const c=G.consts.find(x=>x.id===constId);
  document.getElementById('mgmt-proj-name').textContent=c?c.name:'-';
  document.querySelectorAll('.mg-item').forEach(i=>i.classList.remove('on'));
  const first=document.querySelector('.mg-item');
  if(first){first.classList.add('on');showMgmtCategory(first.dataset.mgmt);}
  navigate('mgmt');
}
document.querySelectorAll('.mg-item').forEach(item=>item.addEventListener('click',()=>{
  document.querySelectorAll('.mg-item').forEach(i=>i.classList.remove('on'));
  item.classList.add('on');showMgmtCategory(item.dataset.mgmt);
}));

/* ── 대표 항목(사이드바) → 카테고리 패널 전환 ── */
function showMgmtCategory(catId){
  document.querySelectorAll('.mgcat-panel').forEach(p=>p.classList.remove('on'));
  const panel=document.getElementById(catId);
  if(!panel) return;
  panel.classList.add('on');
  const onBtn=panel.querySelector('.tab-btn.on')||panel.querySelector('.tab-btn');
  if(onBtn) renderMgTab(onBtn.dataset.tab);
}

/* ── 카테고리 내부 탭(가로 tab-bar) → 실제 렌더 함수 매핑 ── */
function renderMgTab(tabId){
  switch(tabId){
    case 'mg-bojeung':          renderBojeungContent(); break;
    case 'mg-jaehae-contract':  renderGenericMgmt('재해예방기술지도','mg-jaehae-contract'); break;
    case 'mg-radio':            renderGenericMgmt('방사선투과협약','mg-radio'); break;
    case 'mg-surveyplan':       renderGenericMgmt('공공측량계획신고','mg-surveyplan'); break;

    case 'mg-chakong':          renderChakongContent(); break;
    case 'mg-advance':          renderGenericMgmt('선급금신청','mg-advance'); break;
    case 'mg-subcontract':      renderGenericMgmt('하도급계약','mg-subcontract'); break;
    case 'mg-material':         renderGenericMgmt('자재승인','mg-material'); break;
    case 'mg-drawing':          renderGenericMgmt('도면관리','mg-drawing'); break;
    case 'mg-orgchart':         renderGenericMgmt('현장조직도','mg-orgchart'); break;
    case 'mg-riskeval-initial': renderRiskEvalContent('위험성평가최초','mg-riskeval-initial'); break;

    case 'mg-inspect-before':   renderGenericMgmt('사용전검사','mg-inspect-before'); break;
    case 'mg-roadreview':       renderGenericMgmt('도로관리심의','mg-roadreview'); break;
    case 'mg-trafficplan':      renderGenericMgmt('교통소통대책','mg-trafficplan'); break;
    case 'mg-occupancy':        renderGenericMgmt('점용신청','mg-occupancy'); break;

    case 'mg-progress':         renderProgressContent(); break;
    case 'mg-docsend':          renderGenericMgmt('공문수발신','mg-docsend'); break;
    case 'mg-worknotice':       renderGenericMgmt('작업통보','mg-worknotice'); break;

    case 'mg-jungwichi':        renderGenericMgmt('정위치도','mg-jungwichi'); break;
    case 'mg-structdwg':        renderGenericMgmt('구조화도면','mg-structdwg'); break;

    case 'mg-contractmgmt':     renderContractContent(); break;
    case 'mg-kiseong':          renderKiseongContent(); break;

    case 'mg-jaehae-report':    renderDocListMgmt('재해예방기술지도보고서','mg-jaehae-report'); break;
    case 'mg-riskeval':         renderRiskEvalContent('위험성평가정기','mg-riskeval'); break;
    case 'mg-safetycost':       renderGenericMgmt('산안비관리','mg-safetycost'); break;

    case 'mg-compinspect':      renderGenericMgmt('준공계접수','mg-compinspect'); break;
    case 'mg-handover':         renderGenericMgmt('인수인계','mg-handover'); break;
    case 'mg-surveyresult':     renderGenericMgmt('공공측량성과심사','mg-surveyresult'); break;
    case 'mg-acqtax':           renderGenericMgmt('취득세신고','mg-acqtax'); break;
    case 'mg-compdocs':         renderCompDocsContent('mg-compdocs'); break;
  }
}

const MGMT={
  '선급금신청':{title:'선급금 신청',badge:'pend',badgeTxt:'처리중',fields:[{label:'신청일',id:'신청일',type:'date'},{label:'신청 금액(원)',id:'신청금액',type:'text'},{label:'지급 기준율(%)',id:'지급기준율',type:'number'},{label:'지급일',id:'지급일',type:'date'}],upload:'신청서 첨부'},
  '재해예방기술지도':{title:'재해예방기술지도',badge:'pend',badgeTxt:'진행중',fields:[{label:'기술지도기관',id:'기술지도기관',type:'text'},{label:'계약일',id:'계약일',type:'date'},{label:'최근 방문일',id:'최근방문일',type:'date'},{label:'다음 예정일',id:'다음예정일',type:'date'}],upload:'지도확인서 첨부'},
  '방사선투과협약':{title:'방사선투과 협약',badge:'pend',badgeTxt:'진행중',fields:[{label:'협약기관',id:'협약기관',type:'text'},{label:'협약일',id:'협약일',type:'date'},{label:'협약기간',id:'협약기간',type:'text'},{label:'협약금액(원)',id:'협약금액',type:'text'}],upload:'협약서 첨부'},
  '공공측량계획신고':{title:'공공측량 계획신고',badge:'pend',badgeTxt:'진행중',fields:[{label:'신고일',id:'신고일',type:'date'},{label:'신고기관',id:'신고기관',type:'text'},{label:'측량업체',id:'측량업체',type:'text'},{label:'처리상태',id:'처리상태',type:'select',opts:['접수','검토중','수리완료','반려']}],upload:'계획신고서 첨부'},
  '하도급계약':{title:'하도급계약',badge:'pend',badgeTxt:'진행중',fields:[{label:'하수급업체',id:'하수급업체',type:'text'},{label:'계약일',id:'계약일',type:'date'},{label:'공종',id:'공종',type:'text'},{label:'계약금액(원)',id:'계약금액',type:'text'}],upload:'하도급계약서 첨부'},
  '자재승인':{title:'자재공급원',badge:'pend',badgeTxt:'진행중',fields:[{label:'자재명',id:'자재명',type:'text'},{label:'규격',id:'규격',type:'text'},{label:'신청일',id:'신청일',type:'date'},{label:'승인 상태',id:'승인상태',type:'select',opts:['검토중','승인','반려']}],upload:'자재승인 서류 첨부'},
  '도면관리':{title:'시공도면',badge:'pend',badgeTxt:'진행중',fields:[{label:'도면명',id:'도면명',type:'text'},{label:'도면번호',id:'도면번호',type:'text'},{label:'버전',id:'버전',type:'text'},{label:'최종 수정일',id:'최종수정일',type:'date'}],upload:'도면 파일 첨부'},
  '현장조직도':{title:'현장조직도',badge:'pend',badgeTxt:'진행중',fields:[{label:'현장대리인',id:'현장대리인',type:'text'},{label:'안전관리자',id:'안전관리자',type:'text'},{label:'품질관리자',id:'품질관리자',type:'text'},{label:'구성일',id:'구성일',type:'date'}],upload:'조직도 첨부'},
  '사용전검사':{title:'사용전검사',badge:'pend',badgeTxt:'진행중',fields:[{label:'신청일',id:'신청일',type:'date'},{label:'검사기관',id:'검사기관',type:'text'},{label:'검사예정일',id:'검사예정일',type:'date'},{label:'검사결과',id:'검사결과',type:'select',opts:['미실시','합격','불합격']}],upload:'신청서 첨부'},
  '도로관리심의':{title:'도로관리심의',badge:'pend',badgeTxt:'진행중',fields:[{label:'심의신청일',id:'심의신청일',type:'date'},{label:'심의기관',id:'심의기관',type:'text'},{label:'심의결과',id:'심의결과',type:'select',opts:['접수','심의중','승인','조건부승인','반려']},{label:'심의일',id:'심의일',type:'date'}],upload:'심의 서류 첨부'},
  '교통소통대책':{title:'교통소통대책',badge:'pend',badgeTxt:'진행중',fields:[{label:'수립일',id:'수립일',type:'date'},{label:'대책 내용',id:'대책내용',type:'text'},{label:'승인기관',id:'승인기관',type:'text'},{label:'승인일',id:'승인일',type:'date'}],upload:'교통소통계획 첨부'},
  '점용신청':{title:'점용신청',badge:'pend',badgeTxt:'진행중',fields:[{label:'신청일',id:'신청일',type:'date'},{label:'점용기관',id:'점용기관',type:'text'},{label:'점용기간',id:'점용기간',type:'text'},{label:'처리상태',id:'처리상태',type:'select',opts:['접수','검토중','허가','반려']}],upload:'점용신청서 첨부'},
  '공문수발신':{title:'공문 수/발신',badge:'pend',badgeTxt:'진행중',fields:[{label:'문서번호',id:'문서번호',type:'text'},{label:'발신/수신',id:'발수신',type:'select',opts:['발신','수신']},{label:'제목',id:'제목',type:'text'},{label:'일자',id:'일자',type:'date'}],upload:'공문 첨부'},
  '작업통보':{title:'작업통보',badge:'pend',badgeTxt:'진행중',fields:[{label:'통보일',id:'통보일',type:'date'},{label:'작업구간',id:'작업구간',type:'text'},{label:'작업 내용',id:'작업내용',type:'text'},{label:'예상 완료일',id:'예상완료일',type:'date'}],note:'특이사항'},
  '정위치도':{title:'정위치도',badge:'pend',badgeTxt:'진행중',fields:[{label:'도면명',id:'도면명',type:'text'},{label:'작성일',id:'작성일',type:'date'},{label:'축척',id:'축척',type:'text'}],upload:'정위치도 파일 첨부',note:'비고'},
  '구조화도면':{title:'구조화도면',badge:'pend',badgeTxt:'진행중',fields:[{label:'도면명',id:'도면명',type:'text'},{label:'작성일',id:'작성일',type:'date'},{label:'버전',id:'버전',type:'text'}],upload:'구조화도면 파일 첨부',note:'비고'},
  '산안비관리':{title:'산안비 사용내역',badge:'pend',badgeTxt:'진행중',fields:[{label:'산안비 총액(원)',id:'산안비총액',type:'text'},{label:'기집행액(원)',id:'기집행액',type:'text'},{label:'집행률(%)',id:'집행률',type:'text'},{label:'기준일',id:'기준일',type:'date'}],upload:'집행 증빙 첨부'},
  '준공계접수':{title:'사용전검사 완료보고',badge:'pend',badgeTxt:'준비중',fields:[{label:'준공예정일',id:'준공예정일',type:'date'},{label:'최종 계약금액(원)',id:'최종계약금액',type:'text'},{label:'준공검사 신청일',id:'준공검사신청일',type:'date'},{label:'준공검사 결과',id:'준공검사결과',type:'select',opts:['미실시','합격','불합격']}],upload:'준공계·도면·검사성적서 첨부'},
  '인수인계':{title:'시설물 인수인계',badge:'pend',badgeTxt:'준비중',fields:[{label:'인수자',id:'인수자',type:'text'},{label:'인계자',id:'인계자',type:'text'},{label:'인수인계일',id:'인수인계일',type:'date'},{label:'서명 여부',id:'서명여부',type:'select',opts:['미완료','완료']}],upload:'인수인계서 첨부',note:'특이사항'},
  '공공측량성과심사':{title:'공공측량 성과심사',badge:'pend',badgeTxt:'진행중',fields:[{label:'신청일',id:'신청일',type:'date'},{label:'심사기관',id:'심사기관',type:'text'},{label:'심사결과',id:'심사결과',type:'select',opts:['접수','심사중','합격','불합격']},{label:'심사일',id:'심사일',type:'date'}],upload:'성과심사 서류 첨부'},
  '취득세신고':{title:'취득세 신고',badge:'pend',badgeTxt:'진행중',fields:[{label:'신고일',id:'신고일',type:'date'},{label:'과세표준액(원)',id:'과세표준액',type:'text'},{label:'세액(원)',id:'세액',type:'text'},{label:'납부일',id:'납부일',type:'date'}],upload:'납부영수증 첨부'}
};
async function renderGenericMgmt(key, containerId){
  const el=document.getElementById(containerId);
  if(!el) return;
  if(!G.curConstId){ el.innerHTML='<div style="color:var(--t3);padding:20px">공사를 선택하세요</div>'; return; }
  const frm=MGMT[key];if(!frm) return;
  let saved={};
  try{const d=await A.g('/api/mgmt/'+G.curConstId);saved=d[key]||{};}catch(e){}
  let html=`<div class="mgmt-ct-ttl">${frm.title} <span class="sbadge ${frm.badge||'pend'}">${frm.badgeTxt||''}</span><button class="btn-lawinfo" onclick="openTabLawModal('${containerId}')">관련 법령</button></div><div class="fg2">`;
  frm.fields.forEach(fd=>{const val=saved[fd.id]||'';const iid=`mf-${key}-${fd.id}`;html+=`<div class="fg"><label class="fl">${fd.label}</label>${fd.type==='select'?`<select class="fs" id="${iid}">${(fd.opts||[]).map(o=>`<option${val===o?' selected':''}>${o}</option>`).join('')}</select>`:`<input class="fi" id="${iid}" type="${fd.type||'text'}" value="${val}" placeholder="${fd.label}">`}</div>`;});
  html+='</div>';
  if(frm.upload) html+=`<hr class="fhr"><div class="fg"><label class="fl">${frm.upload}</label><div class="fup"><i class="ico"><svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg></i>파일을 끌어다 놓거나 클릭하여 업로드</div></div>`;
  if(frm.note) html+=`<div class="fg" style="margin-top:12px"><label class="fl">${frm.note}</label><textarea class="fta" id="mf-${key}-note">${saved.note||''}</textarea></div>`;
  html+=`<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px"><button class="btn-ghost">취소</button><button class="btn-red" onclick="saveMgmt('${key}')">저장</button></div>`;
  el.innerHTML=html;
}

/* ── 문서 반복입력형(보고서 업로드/이력관리) 탭 — 재해예방기술지도(안전관리), 위험성평가(정기) ── */
const DOC_LIST_CONFIGS={
  '재해예방기술지도보고서':{title:'재해예방기술지도 (보고서 관리)',cols:[
    {label:'방문일자',id:'방문일자',type:'date'},
    {label:'보고서명',id:'보고서명',type:'text'},
    {label:'지도기관',id:'지도기관',type:'text'},
    {label:'비고',id:'비고',type:'text'}
  ]}
};
let _docListState={};
async function renderDocListMgmt(key, containerId){
  const el=document.getElementById(containerId);
  if(!el) return;
  if(!G.curConstId){ el.innerHTML='<div style="color:var(--t3);padding:20px">공사를 선택하세요</div>'; return; }
  if(!_docListState[key]){
    let saved={};
    try{const d=await A.g('/api/mgmt/'+G.curConstId);saved=d[key]||{};}catch(e){}
    _docListState[key]=Array.isArray(saved.rows)?saved.rows:[];
  }
  _renderDocListTable(key, containerId);
}
function _renderDocListTable(key, containerId){
  const el=document.getElementById(containerId);
  if(!el) return;
  const cfg=DOC_LIST_CONFIGS[key];
  const rows=_docListState[key]||[];
  const bodyHtml=rows.length?rows.map((r,i)=>`
    <tr>
      ${cfg.cols.map(c=>`<td style="border:1px solid #ddd;padding:2px 4px">
        <input type="${c.type}" value="${r[c.id]||''}" style="width:100%;box-sizing:border-box;border:none;font-size:11px;font-family:inherit;background:transparent"
          onchange="upDocListRow('${key}','${containerId}',${i},'${c.id}',this.value)"></td>`).join('')}
      <td style="border:1px solid #ddd;padding:4px 6px">
        <div class="fup" style="padding:5px 8px;font-size:9.5px">파일을 끌어다 놓거나 클릭하여 업로드</div>
      </td>
      <td style="border:1px solid #ddd;text-align:center">
        <button onclick="delDocListRow('${key}','${containerId}',${i})"
          style="background:#FEE2E2;border:none;border-radius:4px;width:20px;height:20px;cursor:pointer;color:#DC2626">✕</button>
      </td>
    </tr>`).join(''):`<tr><td colspan="${cfg.cols.length+2}" style="text-align:center;padding:16px;color:var(--t3)">+ 행 추가 버튼으로 입력하세요</td></tr>`;

  el.innerHTML=`
    <div class="mgmt-ct-ttl">${cfg.title}<button class="btn-lawinfo" onclick="openTabLawModal('${containerId}')">관련 법령</button></div>
    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
      <button class="btn-red" style="font-size:10px;padding:4px 12px" onclick="addDocListRow('${key}','${containerId}')">+ 행 추가</button>
    </div>
    <div style="overflow-x:auto">
      <table style="width:100%;border-collapse:collapse;font-size:11px">
        <thead><tr style="background:#F8F8F8">
          ${cfg.cols.map(c=>`<th style="border:1px solid #ddd;padding:6px 8px">${c.label}</th>`).join('')}
          <th style="border:1px solid #ddd;padding:6px 8px;min-width:180px">첨부파일</th>
          <th style="border:1px solid #ddd;width:28px"></th>
        </tr></thead>
        <tbody>${bodyHtml}</tbody>
      </table>
    </div>
    <div style="display:flex;justify-content:flex-end;margin-top:14px">
      <button class="btn-red" onclick="saveDocListMgmt('${key}')">저장</button>
    </div>`;
}
function addDocListRow(key, containerId){
  if(!_docListState[key]) _docListState[key]=[];
  _docListState[key].push({});
  _renderDocListTable(key, containerId);
}
function upDocListRow(key, containerId, i, field, val){
  if(!_docListState[key]||!_docListState[key][i]) return;
  _docListState[key][i][field]=val;
}
function delDocListRow(key, containerId, i){
  if(!_docListState[key]) return;
  _docListState[key].splice(i,1);
  _renderDocListTable(key, containerId);
}
async function saveDocListMgmt(key){
  if(!G.curConstId) return;
  await A.put('/api/mgmt/'+G.curConstId, {key, data:{rows:_docListState[key]||[]}});
  toast('저장되었습니다');
}

/* ── 위험성평가(최초/정기) — 파일 업로드 + 확인/반려 ── */
const RISK_EVAL_CONFIGS={
  '위험성평가최초':{title:'위험성평가 (최초)'},
  '위험성평가정기':{title:'위험성평가 (정기)'}
};
let _riskEvalState={};
function _riskBadge(status){
  return status==='확인' ? {cls:'done',txt:'확인'} : status==='반려' ? {cls:'rej',txt:'반려'} : {cls:'pend',txt:'미확인'};
}
async function renderRiskEvalContent(key, containerId){
  const el=document.getElementById(containerId);
  if(!el) return;
  if(!G.curConstId){ el.innerHTML='<div style="color:var(--t3);padding:20px">공사를 선택하세요</div>'; return; }
  if(!_riskEvalState[key]){
    let saved={};
    try{const d=await A.g('/api/mgmt/'+G.curConstId);saved=d[key]||{};}catch(e){}
    _riskEvalState[key]={평가일:saved.평가일||'',평가자:saved.평가자||'',파일명:saved.파일명||'',상태:saved.상태||'',비고:saved.비고||''};
  }
  _renderRiskEval(key, containerId);
}
function _renderRiskEval(key, containerId){
  const el=document.getElementById(containerId);
  if(!el) return;
  const cfg=RISK_EVAL_CONFIGS[key];
  const st=_riskEvalState[key];
  const badge=_riskBadge(st.상태);
  el.innerHTML=`
<div class="mgmt-ct-ttl">${cfg.title} <span class="sbadge ${badge.cls}">${badge.txt}</span><button class="btn-lawinfo" onclick="openTabLawModal('${containerId}')">관련 법령</button></div>
<div class="fg2">
  <div class="fg"><label class="fl">평가일</label>
    <input class="fi" type="date" id="rk-${key}-평가일" value="${st.평가일}" onchange="upRiskEval('${key}','평가일',this.value)"></div>
  <div class="fg"><label class="fl">평가자</label>
    <input class="fi" type="text" id="rk-${key}-평가자" value="${st.평가자}" placeholder="성명" onchange="upRiskEval('${key}','평가자',this.value)"></div>
</div>
<hr class="fhr">
<div class="fg">
  <label class="fl">위험성평가표 첨부</label>
  <div class="fup" style="cursor:pointer" onclick="document.getElementById('rk-file-${key}').click()">
    <i class="ico"><svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg></i>
    ${st.파일명 ? `업로드됨: ${st.파일명}` : '파일을 끌어다 놓거나 클릭하여 업로드'}
  </div>
  <input type="file" id="rk-file-${key}" style="display:none" onchange="upRiskEvalFile('${key}','${containerId}',this.files[0])">
</div>
<div class="fg" style="margin-top:10px"><label class="fl">비고</label>
  <textarea class="fta" id="rk-${key}-비고" onchange="upRiskEval('${key}','비고',this.value)">${st.비고}</textarea></div>
<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;flex-wrap:wrap">
  <button class="btn-ghost" onclick="saveRiskEval('${key}')">저장</button>
  <button style="padding:7px 18px;border-radius:var(--rs);background:#1B5E20;color:#fff;font-size:11px;font-weight:700;border:none;cursor:pointer"
    onclick="approveRiskEval('${key}','${containerId}','확인')">✓ 확인</button>
  <button class="btn-red" onclick="approveRiskEval('${key}','${containerId}','반려')">✕ 반려</button>
</div>`;
}
function upRiskEval(key, field, val){
  if(!_riskEvalState[key]) return;
  _riskEvalState[key][field]=val;
}
function upRiskEvalFile(key, containerId, file){
  if(!_riskEvalState[key]||!file) return;
  _riskEvalState[key].파일명=file.name;
  _renderRiskEval(key, containerId);
}
async function saveRiskEval(key){
  if(!G.curConstId||!_riskEvalState[key]) return;
  await A.put('/api/mgmt/'+G.curConstId, {key, data:_riskEvalState[key]});
  toast('저장되었습니다');
}
async function approveRiskEval(key, containerId, result){
  if(!G.curConstId||!_riskEvalState[key]) return;
  if(!confirm(`위험성평가를 [${result}] 처리하시겠습니까?`)) return;
  _riskEvalState[key].상태=result;
  await A.put('/api/mgmt/'+G.curConstId, {key, data:_riskEvalState[key]});
  toast(result==='확인' ? '✅ 확인 처리 완료' : '❌ 반려 처리');
  _renderRiskEval(key, containerId);
}

/* ── 준공자료 — 항목별(준공검사원/준공보고서/준공도면/GIS측량성과/기타) 다중 파일 첨부 ── */
const COMPDOCS_TYPES=['준공검사원','준공보고서','준공도면','GIS측량성과','기타'];
let _compDocsState={};
async function renderCompDocsContent(containerId){
  const el=document.getElementById(containerId);
  if(!el) return;
  const cid=G.curConstId;
  if(!cid){ el.innerHTML='<div style="color:var(--t3);padding:20px">공사를 선택하세요</div>'; return; }
  if(!_compDocsState[cid]){
    let saved={};
    try{const d=await A.g('/api/mgmt/'+cid);saved=d['준공자료']||{};}catch(e){}
    const init={};
    COMPDOCS_TYPES.forEach(t=>{ init[t]=Array.isArray(saved[t])?saved[t]:[]; });
    _compDocsState[cid]=init;
  }
  _renderCompDocs(containerId);
}
function _renderCompDocs(containerId){
  const el=document.getElementById(containerId);
  if(!el) return;
  const cid=G.curConstId;
  const state=_compDocsState[cid]||{};
  el.innerHTML=`
<div class="mgmt-ct-ttl">준공자료<button class="btn-lawinfo" onclick="openTabLawModal('${containerId}')">관련 법령</button></div>
${COMPDOCS_TYPES.map(type=>{
  const files=state[type]||[];
  return `
  <div style="margin-bottom:14px;border:1px solid var(--cb);border-radius:8px;padding:12px 14px">
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
      <span style="font-size:12px;font-weight:700;color:var(--t1)">${type}</span>
      <span style="font-size:10px;color:var(--t3)">${files.length}개 파일</span>
    </div>
    <div class="fup" style="cursor:pointer;${files.length?'margin-bottom:8px':''}" onclick="document.getElementById('cd-file-${type}').click()">
      <i class="ico"><svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg></i>
      파일을 끌어다 놓거나 클릭하여 업로드 (여러 개 선택 가능)
    </div>
    <input type="file" id="cd-file-${type}" multiple style="display:none" onchange="addCompDocFiles('${type}','${containerId}',this.files)">
    ${files.length ? `<div style="display:flex;flex-direction:column;gap:4px">
      ${files.map((f,i)=>`
        <div style="display:flex;align-items:center;gap:8px;background:var(--bg);border-radius:6px;padding:5px 10px;font-size:11px">
          <i class="ico" style="width:14px;height:14px;flex-shrink:0;color:var(--t3)"><svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></i>
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${f}</span>
          <button onclick="delCompDocFile('${type}','${containerId}',${i})" style="background:#FEE2E2;border:none;border-radius:4px;width:18px;height:18px;cursor:pointer;color:#DC2626;font-size:10px;line-height:1;flex-shrink:0">✕</button>
        </div>`).join('')}
    </div>` : ''}
  </div>`;
}).join('')}
<div style="display:flex;justify-content:flex-end;margin-top:8px">
  <button class="btn-red" onclick="saveCompDocs()">저장</button>
</div>`;
}
function addCompDocFiles(type, containerId, fileList){
  const cid=G.curConstId;
  if(!cid||!_compDocsState[cid]) return;
  if(!_compDocsState[cid][type]) _compDocsState[cid][type]=[];
  Array.from(fileList).forEach(f=>_compDocsState[cid][type].push(f.name));
  _renderCompDocs(containerId);
}
function delCompDocFile(type, containerId, idx){
  const cid=G.curConstId;
  if(!cid||!_compDocsState[cid]?.[type]) return;
  _compDocsState[cid][type].splice(idx,1);
  _renderCompDocs(containerId);
}
async function saveCompDocs(){
  const cid=G.curConstId;
  if(!cid||!_compDocsState[cid]) return;
  await A.put('/api/mgmt/'+cid, {key:'준공자료', data:_compDocsState[cid]});
  toast('저장되었습니다');
}

/* ══════════════════════════════════════════
   공사관리 - 공정관리
══════════════════════════════════════════ */
const PROGRESS_SECTIONS = ['인입', '배관공사', '기타'];

function renderProgressContent(){
  const c = G.consts.find(x => x.id === G.curConstId);
  if(!c){ document.getElementById('mg-progress').innerHTML='<div style="color:var(--t3);padding:20px">공사를 선택하세요</div>'; return; }

  const design = G.designs.find(x => x.id === c.fromDesignId);
  const qtyRows = design?.qtyRows || [];

  if(!c.progressData)   c.progressData   = {};
  if(!c.progressManual) c.progressManual = {};

  // 설계에서 블록별/관경별 관로길이 합산 → 수동섹션에 자동반영
  const blockMap = {};
  qtyRows.forEach(r => {
    if(!r.관경 || !r.관로길이) return;
    const block = r.블록 || '(미입력)';
    const pipe  = r.관경;
    const len   = Number(r.관로길이) || 0;
    if(!blockMap[block]) blockMap[block] = {};
    if(!blockMap[block][pipe]) blockMap[block][pipe] = 0;
    blockMap[block][pipe] += len;
  });

  // 설계데이터가 있으면 progressManual에 자동 채워넣기 (최초 1회)
  if(qtyRows.length){
    PROGRESS_SECTIONS.forEach(sec => {
      if(!c.progressManual[sec]) c.progressManual[sec] = [];
    });
    // 인입 섹션에 설계 데이터 자동 반영 (이미 있으면 스킵)
    Object.entries(blockMap).forEach(([block, pipes]) => {
      Object.entries(pipes).forEach(([pipe, len]) => {
        // 인입 섹션에 같은 블록+관경 이미 있으면 스킵
        const sec = '인입';
        const exists = (c.progressManual[sec]||[]).some(r => r.block===block && r.pipe===pipe && r._fromDesign);
        if(!exists){
          if(!c.progressManual[sec]) c.progressManual[sec]=[];
          c.progressManual[sec].push({
            block, pipe, len, siGong:0, heatDate:'', checked:false, 비고:'', _fromDesign:true
          });
        } else {
          // 관로길이만 업데이트
          const row = (c.progressManual[sec]||[]).find(r => r.block===block && r.pipe===pipe && r._fromDesign);
          if(row) row.len = len;
        }
      });
    });
  }

  // 전체 공정률 계산
  let totalLen=0, totalDone=0;
  PROGRESS_SECTIONS.forEach(sec => {
    (c.progressManual[sec]||[]).forEach(row => {
      const len    = Number(row.len)||0;
      const siGong = Math.min(Number(row.siGong)||0, len);
      totalLen  += len;
      totalDone += siGong;
    });
  });
  const totalRate = totalLen>0 ? (totalDone/totalLen*100).toFixed(1) : '0.0';

  let html = `
    <div class="mgmt-ct-ttl">공정관리
      <span style="font-size:11px;background:var(--rl);color:var(--red);padding:3px 12px;border-radius:20px;font-weight:600;margin-left:8px">
        전체 공정률 ${totalRate}%
      </span>
      ${design
        ? `<span style="font-size:10px;color:var(--t3);margin-left:8px">📐 ${design.name}</span>`
        : `<span style="font-size:10px;color:var(--t3);margin-left:8px">(연결된 설계 없음 — 수동 입력)</span>`}
      <button class="btn-lawinfo" onclick="openTabLawModal('mg-progress')">관련 법령</button>
    </div>
    <iframe src="gis-progress/frontend/progress.html?embed=1&project=${encodeURIComponent(c.name)}"
      style="width:100%;height:760px;border:1px solid var(--cb);border-radius:8px;margin-top:10px;background:#fff"
      title="열배관공사 공정률 관리"></iframe>
    <div style="margin-top:10px">`;

  PROGRESS_SECTIONS.forEach(sec => {
    if(!c.progressManual[sec]) c.progressManual[sec] = [];
    const rows = c.progressManual[sec];

    // 섹션별 공정률
    let sTotalLen=0, sTotalDone=0;
    rows.forEach(r => {
      const len    = Number(r.len)||0;
      const siGong = Math.min(Number(r.siGong)||0, len);
      sTotalLen  += len;
      sTotalDone += siGong;
    });
    const secRate  = sTotalLen>0 ? (sTotalDone/sTotalLen*100).toFixed(1) : '-';
    const sRateCol = Number(secRate)>=100?'var(--green)':Number(secRate)>=50?'var(--ora)':'var(--blue)';

    html += `
      <div style="margin-bottom:14px;border:1px solid var(--cb);border-radius:8px;overflow:hidden">
        <div style="background:var(--bg);padding:8px 14px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--cb)">
          <div style="display:flex;align-items:center;gap:10px">
            <span style="font-size:12px;font-weight:700;color:var(--t1)">${sec}</span>
            ${sTotalLen>0
              ? `<span style="font-size:10px;font-weight:700;color:${sRateCol}">${secRate}%</span>`
              : `<span style="font-size:10px;color:var(--t3)">-</span>`}
          </div>
          <button class="btn-red" style="font-size:10px;padding:3px 12px"
            onclick="addManualProgressRow('${sec}')">+ 행 추가</button>
        </div>
        <div style="overflow-x:auto">
          <table style="width:100%;border-collapse:collapse;font-size:11px">
            <thead>
              <tr style="background:#F8F8F8">
                <th style="border:1px solid #ddd;padding:6px 8px;width:120px">블록명</th>
                <th style="border:1px solid #ddd;padding:6px 8px;width:30px;text-align:center">✓</th>
                <th style="border:1px solid #ddd;padding:6px 8px;width:60px;text-align:center">관경</th>
<th style="border:1px solid #ddd;padding:6px 8px;width:60px;text-align:right">관로길이(m)</th>
<th style="border:1px solid #ddd;padding:6px 8px;width:60px;text-align:right">시공길이(m)</th>
<th style="border:1px solid #ddd;padding:6px 8px;width:55px;text-align:center">공정률</th>
<th style="border:1px solid #ddd;padding:6px 8px;width:90px;text-align:center">열공급일정</th>
<th style="border:1px solid #ddd;padding:6px 8px;min-width:150px">비고</th>
<th style="border:1px solid #ddd;padding:6px 8px;width:28px"></th>
              </tr>
            </thead>
            <tbody>`;

    if(!rows.length){
      html += `<tr><td colspan="9" style="text-align:center;padding:16px;color:var(--t3)">+ 행 추가 버튼으로 입력하세요</td></tr>`;
    } else {
      rows.forEach((row, ri) => {
        const len      = Number(row.len)||0;
        const siGong   = Number(row.siGong)||0;
        const capped   = Math.min(siGong, len);
        const rate     = len>0 ? (capped/len*100).toFixed(1) : '0.0';
        const rateCol  = Number(rate)>=100?'var(--green)':Number(rate)>=50?'var(--ora)':'var(--blue)';
        const checked  = row.checked||false;
        const greenBg  = checked ? 'background:#D1FAE5;' : '';
        const yellowBg = checked ? 'background:#D1FAE5;' : 'background:#FFFDE7;';
        const fromDesign = row._fromDesign ? `style="background:transparent;border:none;font-size:10px;width:52px;text-align:right;pointer-events:none;color:var(--t2)"` : `style="border:1px solid #ddd;border-radius:4px;padding:3px 4px;font-size:10px;width:52px;text-align:right"`;

        html += `<tr>
          <td style="border:1px solid #ddd;padding:2px 4px;width:120px;${yellowBg}">
  <input style="border:none;padding:3px 4px;font-size:10px;width:100%;box-sizing:border-box;background:transparent;${row._fromDesign?'font-weight:600;color:#856404;':''}"
    value="${row.block||''}" placeholder="블록명"
    ${row._fromDesign ? 'readonly' : ''}
    onchange="upManualProgress('${sec}',${ri},'block',this.value)">
          </td>
          <td style="border:1px solid #ddd;padding:4px 6px;text-align:center;${greenBg}">
            <input type="checkbox" ${checked?'checked':''}
              onchange="upManualProgress('${sec}',${ri},'checked',this.checked);renderProgressContent()"
              style="width:14px;height:14px;cursor:pointer;accent-color:var(--green)">
          </td>
          <td style="border:1px solid #ddd;padding:2px 4px;${yellowBg}">
            <input style="border:none;border-radius:4px;padding:3px 4px;font-size:10px;width:52px;text-align:center;background:transparent;font-weight:600"
              value="${row.pipe||''}" placeholder="예) 200A"
              ${row._fromDesign ? 'readonly' : ''}
              onchange="upManualProgress('${sec}',${ri},'pipe',this.value)">
          </td>
          <td style="border:1px solid #ddd;padding:2px 4px;text-align:right;${yellowBg}">
            <input type="number" ${fromDesign}
              value="${row.len||''}" placeholder="0"
              ${row._fromDesign ? 'readonly' : ''}
              onchange="upManualProgress('${sec}',${ri},'len',this.value);renderProgressContent()">
          </td>
          <td style="border:1px solid #ddd;padding:2px 4px;${greenBg}">
            <input type="number" style="border:1px solid #ddd;border-radius:4px;padding:3px 4px;font-size:10px;width:52px;text-align:right;${greenBg}"
              value="${row.siGong||''}" placeholder="0"
              onchange="upManualProgress('${sec}',${ri},'siGong',this.value);renderProgressContent()">
          </td>
          <td style="border:1px solid #ddd;padding:4px 8px;text-align:center;font-weight:700;color:${rateCol}">${rate}%</td>
          <td style="border:1px solid #ddd;padding:2px 4px;text-align:center">
            <input type="date" style="border:1px solid #ddd;border-radius:4px;padding:3px 4px;font-size:10px;width:88px"
              value="${row.heatDate||''}"
              onchange="upManualProgress('${sec}',${ri},'heatDate',this.value)">
          </td>
          <td style="border:1px solid #ddd;padding:2px 4px">
  <input style="border:1px solid #ddd;border-radius:4px;padding:3px 4px;font-size:10px;width:100%;box-sizing:border-box"
    value="${row.비고||''}" placeholder="비고"
    onchange="upManualProgress('${sec}',${ri},'비고',this.value)">
          </td>
          <td style="border:1px solid #ddd;padding:4px 6px;text-align:center">
            <button onclick="delManualProgressRow('${sec}',${ri})"
              style="background:#FEE2E2;border:none;border-radius:4px;width:22px;height:22px;cursor:pointer;font-size:12px;color:#DC2626;line-height:1">✕</button>
          </td>
        </tr>`;
      });
    }

    html += `</tbody></table></div></div>`;
  });

  html += `</div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px">
      <button class="btn-ghost" onclick="renderProgressContent()">새로고침</button>
      <button class="btn-red" onclick="saveProgress()">저장</button>
    </div>`;

  document.getElementById('mg-progress').innerHTML = html;
}

function upProgress(block, pipe, field, val){
  const c = G.consts.find(x => x.id === G.curConstId);
  if(!c) return;
  if(!c.progressData) c.progressData = {};
  const key = `${block}__${pipe}`;
  if(!c.progressData[key]) c.progressData[key] = {};
  c.progressData[key][field] = (field==='siGong') ? (Number(val)||0)
                              : (field==='checked') ? val
                              : val;
}

function addManualProgressRow(sec){
  const c = G.consts.find(x => x.id === G.curConstId);
  if(!c) return;
  if(!c.progressManual)      c.progressManual = {};
  if(!c.progressManual[sec]) c.progressManual[sec] = [];
  c.progressManual[sec].push({ block:'', pipe:'', len:0, siGong:0, heatDate:'', checked:false });
  renderProgressContent();
  toast('✅ 행이 추가되었습니다');
}

function upManualProgress(sec, i, field, val){
  const c = G.consts.find(x => x.id === G.curConstId);
  if(!c || !c.progressManual?.[sec]?.[i]) return;
  c.progressManual[sec][i][field] = ['siGong','len'].includes(field) ? (Number(val)||0)
                                   : (field==='checked') ? val
                                   : val;
}

function delManualProgressRow(sec, i){
  const c = G.consts.find(x => x.id === G.curConstId);
  if(!c || !c.progressManual?.[sec]) return;
  c.progressManual[sec].splice(i, 1);
  renderProgressContent();
}

async function saveProgress(){
  const c = G.consts.find(x => x.id === G.curConstId);
  if(!c) return;
  await A.put('/api/construction/' + c.id, c);
  toast('✅ 공정관리 저장 완료');
}
async function saveMgmt(key){
  const frm=MGMT[key];if(!frm||!G.curConstId) return;
  const data={};frm.fields.forEach(fd=>{const e=document.getElementById(`mf-${key}-${fd.id}`);if(e) data[fd.id]=e.value;});
  const noteEl=document.getElementById(`mf-${key}-note`);if(noteEl) data.note=noteEl.value;
  await A.put('/api/mgmt/'+G.curConstId,{key,data});toast('저장되었습니다');
}