/* ══════════════════════════════════════════
   KPI
══════════════════════════════════════════ */
function renderKpi(){
  const items = G.kpi?.items || [];
  const el = document.getElementById('kpi-display');
  if(!el) return;
  
  if(!items.length){
    el.innerHTML='<div style="font-size:11px;color:var(--t3)">수정 버튼을 눌러 KPI를 입력하세요</div>';
    return;
  }
  el.innerHTML = items.map((it,i)=>{
    const plan   = Number(it.plan)  || 0;
    const result = Number(it.result)|| 0;
    const pct    = plan ? Math.min(Math.round(result/plan*100), 999) : 0;
    const col    = pct>=100 ? 'var(--green)' : pct>=70 ? 'var(--ora)' : 'var(--red)';
    return `
    ${i>0 ? '<hr class="kpi-hr">' : ''}
    <div class="kpi-item">
      <div class="kpi-text">${it.text||''}</div>
      <div class="kpi-row">
        <span class="kpi-detail">달성률</span>
        <div class="kpi-bar-w">
          <div class="kpi-bar-f" style="width:${Math.min(pct,100)}%;background:${col}"></div>
        </div>
        <span class="kpi-pct" style="color:${col}">${pct}%</span>
        <span class="kpi-detail">(계획 ${f(plan)} ${it.unit||''} / 실적 ${f(result)} ${it.unit||''})</span>
      </div>
    </div>`;
  }).join('');
}

function openKpiModal(){
  const items = G.kpi?.items || [];
  const body  = document.getElementById('kpi-modal-body');
  if(!body) return;
  
  body.innerHTML = items.map((it,i)=>`
    <div style="border:.5px solid var(--cb);border-radius:8px;padding:12px;
                background:var(--bg);margin-bottom:8px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span style="font-size:10px;font-weight:600;color:var(--t3)">KPI ${i+1}</span>
        <button class="btn-icon" onclick="deleteKpiItem(${i})" style="color:var(--red)" title="삭제">
          <i class="ico"><svg viewBox="0 0 24 24">
            <line x1="18" y1="6" x2="6" y2="18"/>
            <line x1="6" y1="6" x2="18" y2="18"/>
          </svg></i>
        </button>
      </div>
      <div class="fg" style="margin-bottom:8px">
        <label class="fl">내용</label>
        <textarea class="fta" id="ki-text-${i}" 
          style="min-height:52px">${it.text||''}</textarea>
      </div>
      <div class="fg3">
        <div class="fg">
          <label class="fl">계획 수치</label>
          <input class="fi" id="ki-plan-${i}" type="number" value="${it.plan||0}">
        </div>
        <div class="fg">
          <label class="fl">실적 수치</label>
          <input class="fi" id="ki-result-${i}" type="number" value="${it.result||0}">
        </div>
        <div class="fg">
          <label class="fl">단위</label>
          <input class="fi" id="ki-unit-${i}" value="${it.unit||''}">
        </div>
      </div>
    </div>`).join('') +
    `<button class="btn-ghost" style="width:100%;margin-top:4px" 
      onclick="addKpiItem()">+ KPI 항목 추가</button>`;
  
  openM('m-kpi');
}

function addKpiItem(){
  if(!G.kpi)       G.kpi       = {};
  if(!G.kpi.items) G.kpi.items = [];
  G.kpi.items.push({text:'', plan:0, result:0, unit:''});
  openKpiModal();
}

function deleteKpiItem(i){
  if(!G.kpi?.items) return;
  G.kpi.items.splice(i, 1);
  openKpiModal();
}

async function saveKpi(){
  if(!G.kpi?.items) return;
  
  G.kpi.items.forEach((it,i)=>{
    it.text   = document.getElementById(`ki-text-${i}`)?.value?.trim()   || '';
    it.plan   = Number(document.getElementById(`ki-plan-${i}`)?.value)   || 0;
    it.result = Number(document.getElementById(`ki-result-${i}`)?.value) || 0;
    it.unit   = document.getElementById(`ki-unit-${i}`)?.value?.trim()   || '';
  });
  
  try {
    await A.put('/api/kpi', G.kpi);
    closeM('m-kpi');
    renderKpi();
    toast('✅ KPI 저장 완료');
  } catch(e) {
    // A._fetch 에서 이미 toast 처리
  }
}

/* ══════════════════════════════════════════
   대시보드
══════════════════════════════════════════ */
function renderDash(){
  // ── 설계 목록 ──
  const dl = document.getElementById('dash-design-list');
  if(dl){
    dl.innerHTML = !G.designs?.length
      ? '<div style="color:var(--t3);font-size:11px;padding:16px 0;text-align:center">등록된 프로젝트가 없습니다</div>'
      : [...G.designs].reverse().slice(0,5).map(p=>`
          <div class="dl-row" onclick="openCalcPage('${p.id}')">
            <div class="dl-dot" 
              style="background:${p.totalFinal?'var(--red)':'var(--t4)'}"></div>
            <span class="dl-name">${p.name}</span>
            <span class="dl-designer">${p.designer||'-'}</span>
            <span class="dl-cost">
              ${p.totalFinal?(p.totalFinal/1e8).toFixed(2)+'억':'미산출'}
            </span>
          </div>`).join('');
  }

  // ── 공사 목록 ──
  const cl = document.getElementById('dash-const-list');
  if(cl){
    cl.innerHTML = !G.consts?.length
      ? '<div style="color:var(--t3);font-size:11px;padding:16px 0;text-align:center">등록된 공사가 없습니다</div>'
      : G.consts.slice(0,5).map(c=>{
          const r   = Number(c.rate)||0;
          const col = r>=80?'var(--green)':r>=50?'var(--ora)':'var(--blue)';
          return `
          <div class="cl-row" onclick="navigate('const')">
            <div class="cl-name">${c.name}</div>
            <div class="cl-plan">${c.todayPlan||'(작업계획 없음)'}</div>
            <div class="progress">
              <div class="pf" style="width:${r}%;background:${col}"></div>
            </div>
          </div>`;
        }).join('');
  }

  // ── 예산 바 ──
  const budgetEl = document.getElementById('dash-budget-bars');
  if(budgetEl){
    let bhtml = '';
    ['운영예산','투자예산'].forEach(t=>{
      ['하남CHP','위례CHP'].forEach(chp=>{
        const items = (G.budget?.[t]||{})[chp]?.항목 || [];
        const plan  = items.reduce((s,i)=>s+(Number(i.plan)||0), 0);
        const exec  = items.reduce((s,i)=>s+(Number(i.exec)||0), 0);
        const pct   = plan ? Math.min(Math.round(exec/plan*100), 100) : 0;
        const col   = t==='운영예산' ? 'var(--red)' : 'var(--ora)';
        bhtml += `
        <div class="brow">
          <span class="bn">${chp}
            <br><span style="font-size:9px;color:var(--t3)">${t}</span>
          </span>
          <div class="bwrap">
            <div class="bbar">
              <div class="bfill" style="width:${pct}%;background:${col}"></div>
            </div>
            <div class="bpct">${pct}%</div>
          </div>
        </div>`;
      });
    });
    budgetEl.innerHTML = bhtml ||
      '<div style="color:var(--t3);font-size:11px;padding:16px 0;text-align:center">예산 데이터 없음</div>';
  }
}

/* ══════════════════════════════════════════
   설계 - 목록
══════════════════════════════════════════ */
function renderDesignTable(){
  const tb = document.getElementById('design-tbody');
  if(!tb) return;
  
  if(!G.designs?.length){
    tb.innerHTML=`<tr><td colspan="10" 
      style="text-align:center;padding:24px;color:var(--t3)">
      프로젝트가 없습니다. 프로젝트 생성을 눌러 시작하세요.
    </td></tr>`;
    return;
  }
  
  tb.innerHTML = G.designs.map(p=>{
    const indirect = p.totalIndirect != null
      ? p.totalIndirect
      : (p.totalFinal && p.totalDirect
          ? p.totalFinal - p.totalDirect - (p.totalSafety||0)
          : null);
    
    const orderBtn = p.ordered
      ? `<button class="design-order-btn cancel" onclick="cancelOrder('${p.id}')">발주철회</button>`
      : p.totalFinal
        ? `<button class="design-order-btn" onclick="openOrderModal('${p.id}')">발주 →</button>`
        : `<button class="design-order-btn disabled" disabled>산출 필요</button>`;
    
    return `<tr>
      <td style="font-weight:500;cursor:pointer;color:var(--red)" 
        onclick="openCalcPage('${p.id}')">${p.name}</td>
      <td style="color:var(--t3)">${p.designer||'-'}</td>
      <td style="color:var(--t4);font-size:10px">${p.createdAt||'-'}</td>
      <td style="text-align:center;font-weight:600">
        ${p.duration ? p.duration+'개월' : '-'}
      </td>
      <td style="text-align:right" class="num">
        ${p.totalDirect  ? f(p.totalDirect)+'원'  : '-'}
      </td>
      <td style="text-align:right" class="num">
        ${p.totalSafety  ? f(p.totalSafety)+'원'  : '-'}
      </td>
      <td style="text-align:right" class="num">
        ${indirect!=null && indirect>0 ? f(indirect)+'원' : '-'}
      </td>
      <td style="text-align:right;font-weight:600;color:var(--red)" class="num">
        ${p.totalFinal   ? f(p.totalFinal)+'원'   : '-'}
      </td>
      <td style="text-align:center">${orderBtn}</td>
      <td>
        <div style="display:flex;gap:4px;justify-content:flex-end">
          <button class="btn-icon" onclick="openCalcPage('${p.id}')" title="물량산출">
            <i class="ico"><svg viewBox="0 0 24 24">
              <rect x="4" y="2" width="16" height="20" rx="2"/>
              <line x1="8" y1="6" x2="16" y2="6"/>
              <line x1="8" y1="10" x2="10" y2="10"/>
              <line x1="12" y1="10" x2="14" y2="10"/>
              <line x1="8" y1="14" x2="10" y2="14"/>
              <line x1="12" y1="14" x2="14" y2="14"/>
              <line x1="8" y1="18" x2="12" y2="18"/>
            </svg></i>
          </button>
          <button class="btn-icon" onclick="deleteDesign('${p.id}')" 
            style="color:var(--red)" title="삭제">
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

function openCreateDesign(){
  const nameEl     = document.getElementById('d-name');
  const designerEl = document.getElementById('d-designer');
  if(nameEl)     nameEl.value     = '';
  if(designerEl) designerEl.value = '';
  openM('m-design');
}

async function createDesign(){
  const nameEl = document.getElementById('d-name');
  const name   = nameEl?.value?.trim();
  if(!name){ toast('공사명을 입력하세요'); return; }

  try {
    const proj = await createDesignProject(name, document.getElementById('d-designer')?.value?.trim() || '');
    closeM('m-design');
    toast(`✅ 프로젝트가 생성되었습니다.${proj.summaryRows?.length ? ` (내역서 ${proj.summaryRows.length}줄 자동 포함)` : ''}`);
  } catch(e) {
    // A._fetch 에서 이미 toast 처리
  }
}

// 설계 프로젝트 생성 — 설계탭 모달과 GIS 노선설계(gis-board iframe)가 같이 쓴다
async function createDesignProject(name, designer){
  // ✅ 기본 내역서 템플릿 자동 로드
  let summaryRows = [];
  try {
    const rows = await A.g('/api/default-summary');
    if(rows && rows.length) summaryRows = rows;
  } catch(e) {
    console.log('기본 내역서 없음, 빈 상태로 생성');
  }

  const proj = await A.post('/api/design',{
      name,
      designer:      designer || '',
      pipes:         [],
      parts:         [],
      summaryRows,                // ✅ 자동 삽입
      totalMaterial: 0,
      totalLabor:    0,
      totalExpense:  0,
      totalDirect:   0,
      totalSafety:   0,
      totalOther:    0,
      totalFinal:    0,
      ordered:       false,
    });
  G.designs.push(proj);
  renderDesignTable();
  renderDash();
  return proj;
}

// GIS iframe용 — G는 let 선언이라 parent.G로 안 보인다
function getDesignProjects(){
  return G.designs;
}

// GIS 노선설계의 내역서 행을 설계 프로젝트 물량(qtyRows)에 반영 — 이전에 GIS에서 넣은 행(gisRoute)은 교체
async function applyGisQtyRows(id, rows){
  const p = G.designs.find(x=>x.id===id);
  if(!p) throw new Error('설계 프로젝트를 찾을 수 없습니다');
  // getMpricePerM은 G.curDesignId의 적용 단가를 보므로 계산하는 동안만 대상 프로젝트로 바꾼다
  const prevId = G.curDesignId;
  G.curDesignId = id;
  try {
    rows.forEach(r=>{
      const unitPrice = getMpricePerM(r.관경, r.구간상태, r.도심지구분);
      r.개략공사비 = Math.round(unitPrice * (Number(r.관로길이)||0));
      r.M당단가   = unitPrice;
    });
  } finally {
    G.curDesignId = prevId;
  }
  p.qtyRows = (p.qtyRows||[]).filter(r=>!r.gisRoute).concat(rows);
  await A.put('/api/design/'+p.id, p);
  if(G.curDesignId === id && typeof renderQtyRows === 'function'){
    renderQtyRows();
    renderQtySummary(p.qtyRows);
    _syncCalcTabs(p);
  }
  renderDesignTable();
  renderDash();
  return p.qtyRows.length;
}

async function deleteDesign(id){
  if(!confirm('정말 삭제하시겠습니까?\n삭제된 데이터는 복구할 수 없습니다.')) return;
  
  try {
    await A.del('/api/design/'+id);
    G.designs = G.designs.filter(p=>p.id!==id);
    renderDesignTable();
    renderDash();
    toast('삭제되었습니다');
  } catch(e) {
    // A._fetch 에서 이미 toast 처리
  }
}

/* ══════════════════════════════════════════
   설계 - 발주
══════════════════════════════════════════ */
function openOrderModal(id){
  G.orderDesignId = id;
  const p = G.designs.find(x=>x.id===id);
  if(!p) return;
  
  const nameEl = document.getElementById('ord-name');
  const costEl = document.getElementById('ord-cost');
  if(nameEl) nameEl.value = p.name;
  if(costEl) costEl.value = p.totalFinal ? f(p.totalFinal)+'원' : '';
  
  ['ord-km','ord-ea','ord-start','ord-end','ord-plan','ord-mgr'].forEach(elId=>{
    const e = document.getElementById(elId);
    if(e) e.value = '';
  });
  const budgetTypeInv = document.querySelector('input[name="ord-budget-type"][value="투자예산"]');
  if(budgetTypeInv) budgetTypeInv.checked = true;

  // 도엽별 물량(qtyRows)에서 전체 물량(km)·인입 개소 자동 계산
  // - 메인/분기: 관로길이를 모두 합산해 km로 환산
  // - 인입: 블록명이 같으면 여러 행이어도 1개소로만 카운트
  const qtyRows = p.qtyRows || [];
  let lenSumM = 0;
  const inletBlocks = new Set();
  qtyRows.forEach(r=>{
    const type = r.메인분기인입 || '메인';
    const len  = Number(r.관로길이) || 0;
    if(type === '인입'){
      inletBlocks.add(r.블록 || '(미입력)');
    } else {
      lenSumM += len;
    }
  });
  const kmEl = document.getElementById('ord-km');
  const eaEl = document.getElementById('ord-ea');
  if(kmEl && lenSumM > 0) kmEl.value = (lenSumM / 1000).toFixed(2);
  if(eaEl && inletBlocks.size > 0) eaEl.value = inletBlocks.size;
  
  ensureReviewStructure();
  
  const sel = document.getElementById('ord-review-id');
  if(sel){
    sel.innerHTML = '<option value="">-- 선택 안함 --</option>' +
      (G.budget?.투자심의||[]).map(proj=>{
        const {remain} = calcReviewRemain(proj);
        return `<option value="${proj.id}">
          ${proj.name||'미입력'} (잔액 ${f(remain)}백만원)
        </option>`;
      }).join('');
  }
  
  const infoEl = document.getElementById('ord-review-info');
  if(infoEl) infoEl.style.display = 'none';
  
  openM('m-order');
}

function onOrderReviewSelect(val){
  const infoEl = document.getElementById('ord-review-info');
  if(!val){
    if(infoEl) infoEl.style.display = 'none';
    return;
  }
  const proj = (G.budget?.투자심의||[]).find(p=>p.id===val);
  if(!proj || !infoEl) return;
  
  const {budget, remain} = calcReviewRemain(proj);
  const budgetEl = document.getElementById('ord-review-budget');
  const remainEl = document.getElementById('ord-review-remain');
  if(budgetEl) budgetEl.textContent = f(budget)+'백만원';
  if(remainEl) remainEl.textContent = f(remain)+'백만원';
  infoEl.style.display = 'block';
}

async function submitOrder(){
  const p = G.designs.find(x=>x.id===G.orderDesignId);
  if(!p){ toast('프로젝트를 찾을 수 없습니다'); return; }
  
  const reviewId = document.getElementById('ord-review-id')?.value || '';
  
  try {
    const res = await A.post('/api/construction',{
      name:         p.name,
      totalCost:    p.totalFinal,
      totalKm:      document.getElementById('ord-km')?.value    || '',
      totalEa:      document.getElementById('ord-ea')?.value    || '',
      startDate:    document.getElementById('ord-start')?.value || '',
      endDate:      document.getElementById('ord-end')?.value   || '',
      planKm:       document.getElementById('ord-plan')?.value  || '',
      monthKm:      '0',
      accumKm:      '0',
      rate:         '0',
      manager:      document.getElementById('ord-mgr')?.value   || '',
      todayPlan:    '',
      fromDesignId: p.id,
      reviewId,
      kiseongList:  [],
    });
    
    G.consts.push(res);
    p.ordered = true;
    p.orderedConstId = res.id;
    await A.put('/api/design/'+p.id, p);

    // 예산 구분(투자예산/운영예산) 연동 — 투자예산이면 예산탭에 위례CHP·하남CHP 항목 자동 추가
    // (기존 항목 자동생성 방식과 동일하게 syncId로 중복방지 — 이 설계로 재발주해도 항목이 늘어나지 않음)
    const budgetType = document.querySelector('input[name="ord-budget-type"]:checked')?.value || '투자예산';
    if(budgetType === '투자예산'){
      const sid = 'design_' + p.id;
      if(!G.budget.투자예산) G.budget.투자예산 = {};
      ['위례CHP','하남CHP'].forEach(chp=>{
        if(!G.budget.투자예산[chp]) G.budget.투자예산[chp] = {항목:[]};
        const items = G.budget.투자예산[chp].항목;
        const idx = items.findIndex(x=>x.syncId===sid);
        if(idx<0) items.push({name:p.name, monthly:{}, syncId:sid});
        else items[idx].name = p.name;
      });
      await A.put('/api/budget', G.budget);
      if(typeof renderBudget === 'function') renderBudget();
    }

    // 투자심의 연동
    if(reviewId){
      ensureReviewStructure();
      const reviewProj = (G.budget.투자심의||[]).find(x=>x.id===reviewId);
      if(reviewProj){
        if(!reviewProj.orders) reviewProj.orders = [];
        const contractAmt = Math.round((Number(p.totalFinal)||0) / 1000000);
        reviewProj.orders.push({
          contractAmt,
          doneAmt:    0,
          finalAmt:   0,
          constId:    res.id,
          kiseongList:[],
        });
        await A.put('/api/budget', G.budget);
        if(typeof renderReviewBudget === 'function') renderReviewBudget();
      }
    }
    
    closeM('m-order');
    renderDesignTable();
    renderConstTable();
    renderDash();
    toast('✅ 발주 완료! ' +
      (budgetType==='투자예산' ? `예산탭 투자예산에 위례CHP·하남CHP 항목이 추가되었습니다. ` : '') +
      (reviewId ? '투자심의 예산에 자동 등록되었습니다.' : '공사현황에 등록되었습니다.'));
      
  } catch(e) {
    // A._fetch 에서 이미 toast 처리
  }
}

// 발주철회 — 연결된 공사 항목을 삭제하고 다시 수정·발주할 수 있게 되돌림
async function cancelOrder(id){
  const p = G.designs.find(x=>x.id===id);
  if(!p) return;
  if(!confirm('발주를 철회하시겠습니까?\n연결된 공사 항목이 삭제되고, 수정 후 다시 발주할 수 있게 됩니다.')) return;

  if(p.orderedConstId){
    try{
      await A.del('/api/construction/'+p.orderedConstId);
      G.consts = G.consts.filter(c=>c.id !== p.orderedConstId);
    }catch(e){ console.warn('연결된 공사 삭제 실패', e); }
  }

  // 발주 시 자동 추가된 투자예산 위례CHP·하남CHP 항목도 같이 제거
  const sid = 'design_' + p.id;
  if(G.budget?.투자예산){
    ['위례CHP','하남CHP'].forEach(chp=>{
      const items = G.budget.투자예산[chp]?.항목;
      if(items){
        const idx = items.findIndex(x=>x.syncId===sid);
        if(idx>=0) items.splice(idx,1);
      }
    });
    await A.put('/api/budget', G.budget);
    if(typeof renderBudget === 'function') renderBudget();
  }

  p.ordered = false;
  p.orderedConstId = '';
  await A.put('/api/design/'+p.id, p);

  renderDesignTable();
  renderConstTable();
  renderDash();
  toast('↩ 발주 철회 완료 — 수정 후 다시 발주할 수 있습니다.');
}

/* ══════════════════════════════════════════
   설계 - 공사비 산출
══════════════════════════════════════════ */
const PIPES  = ['100A','150A','200A','250A','300A','350A','400A','500A','600A'];
const EARTHS = ['토사','녹지','도로(아스콘)','도로(콘크리트)'];

function openCalcPage(id){
  G.curDesignId = id;
  const p = G.designs.find(x=>x.id===id);
  if(!p){ toast('프로젝트를 찾을 수 없습니다'); return; }
  
  const nameEl     = document.getElementById('calc-proj-name');
  const designerEl = document.getElementById('calc-designer');
  const createdEl  = document.getElementById('calc-created');
  if(nameEl)     nameEl.textContent     = p.name;
  if(designerEl) designerEl.textContent = p.designer || '-';
  if(createdEl)  createdEl.textContent  = p.createdAt || '-';
  
  // 탭 초기화
  document.querySelectorAll('#design-calc .tab-btn')
    .forEach(b=>b.classList.remove('on'));
  document.querySelectorAll('#design-calc .tab-content')
    .forEach(c=>c.classList.remove('on'));
  
  const firstTab     = document.querySelector('#design-calc .tab-btn');
  const firstContent = document.getElementById('calc-tab-qty');
  if(firstTab)     firstTab.classList.add('on');
  if(firstContent) firstContent.classList.add('on');
  
  showSub('design','design-calc');
  navigate('design');
  
  // design_amount.js 로드 완료 대기 후 실행
  waitForCalcReady(id);
}

function waitForCalcReady(id, attempt=0){
  const MAX = 100; // 10초로 늘림
  
  if(typeof renderQtyRows === 'function'){
    console.log('✅ renderQtyRows 확인됨, initCalcPage 실행');
    initCalcPage(id);
  } else if(attempt < MAX){
    if(attempt === 0) console.log('⏳ design_amount.js 로드 대기 중...');
    setTimeout(()=> waitForCalcReady(id, attempt+1), 100);
  } else {
    console.error('❌ design_amount.js 로드 실패');
    // 강제로 script 재로드 시도
    const s = document.createElement('script');
    s.src = 'design_amount.js?t=' + Date.now(); // 캐시 방지
    s.onload = () => {
      console.log('✅ design_amount.js 재로드 성공');
      initCalcPage(id);
    };
    s.onerror = () => toast('❌ design_amount.js 파일을 찾을 수 없습니다');
    document.head.appendChild(s);
  }
}

function initCalcPage(id){
  const p = G.designs.find(x=>x.id===id);
  if(!p) return;
  
  if(typeof ensureUPStructure    === 'function') ensureUPStructure();
  if(typeof ensureRatioStructure === 'function') ensureRatioStructure();
  if(typeof fillUPProjectSelects === 'function') fillUPProjectSelects();
  
  if(typeof renderQtyRows        === 'function') renderQtyRows();
  if(typeof renderCommonTable    === 'function') renderCommonTable();
  if(typeof initSummaryOnLoad    === 'function') initSummaryOnLoad();
  
  updateTotals();
  
  if(typeof renderEarthCalc      === 'function') renderEarthCalc(p.qtyRows||[]);
  if(typeof renderPavementCalc   === 'function') renderPavementCalc();
  if(typeof renderStructureCalc  === 'function') renderStructureCalc();
  if(typeof renderTemporaryCalc  === 'function') renderTemporaryCalc();
  if(typeof renderPipingCalc     === 'function') renderPipingCalc();
  if(typeof renderSubsidiaryCalc === 'function') renderSubsidiaryCalc();
  if(typeof renderManagementCalc === 'function') renderManagementCalc();
  if(typeof renderMaterialSummaryCalc==='function') renderMaterialSummaryCalc();
  if(typeof renderNdtCalc        === 'function') renderNdtCalc();
  if(typeof renderUnitMaterial   === 'function') renderUnitMaterial();
}

/* ── 관로 입력 ── */
function addPipe(){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  if(!p.pipes) p.pipes = [];
  p.pipes.push({location:'', pipe:'200A', length:'', earth:'토사', material:''});
  renderPipes(p.pipes);
}

function renderPipes(rows){
  const c = document.getElementById('pipe-rows');
  if(!c) return;
  
  if(!rows?.length){
    c.innerHTML='<div style="color:var(--t3);font-size:11px;padding:6px 0">+ 행 추가 버튼으로 관로를 입력하세요</div>';
    return;
  }
  c.innerHTML = rows.map((r,i)=>`
    <div class="ir-pipe">
      <input class="fi" style="padding:6px 8px;font-size:11px" placeholder="구간명"
        value="${r.location||''}" 
        onchange="upPipe(${i},'location',this.value)">
      <select class="fs" style="padding:6px 8px;font-size:11px" 
        onchange="upPipe(${i},'pipe',this.value)">
        ${PIPES.map(o=>`<option${r.pipe===o?' selected':''}>${o}</option>`).join('')}
      </select>
      <input class="fi" style="padding:6px 8px;font-size:11px" 
        type="number" placeholder="연장(m)"
        value="${r.length||''}" 
        onchange="upPipe(${i},'length',this.value)">
      <select class="fs" style="padding:6px 8px;font-size:11px" 
        onchange="upPipe(${i},'earth',this.value)">
        ${EARTHS.map(o=>`<option${r.earth===o?' selected':''}>${o}</option>`).join('')}
      </select>
      <span class="num" style="font-size:11px;min-width:80px;text-align:right">
        ${r.material ? f(Number(r.material))+'원' : '-'}
      </span>
      <button class="btn-icon" onclick="delPipe(${i})" title="삭제">
        <i class="ico"><svg viewBox="0 0 24 24">
          <line x1="18" y1="6" x2="6" y2="18"/>
          <line x1="6" y1="6" x2="18" y2="18"/>
        </svg></i>
      </button>
    </div>`).join('');
}

function upPipe(i, fld, v){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p||!p.pipes?.[i]) return;
  p.pipes[i][fld] = v;
  
  if(['pipe','length','earth'].includes(fld)){
    const r   = p.pipes[i];
    const pu  = (G.up?.관종별단가||{})[r.pipe]?.재료비 || 0;
    const eu  = ((G.up?.토공단가||{})[r.earth]?.굴착   || 0)
              + ((G.up?.토공단가||{})[r.earth]?.되메우기|| 0);
    const len = Number(r.length) || 0;
    if(len){
      p.pipes[i].material = Math.round((pu+eu)*len);
      renderPipes(p.pipes);
    }
  }
}

function delPipe(i){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  p.pipes.splice(i, 1);
  renderPipes(p.pipes);
}

/* ── 부속품 입력 ── */
function addPart(){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  if(!p.parts) p.parts = [];
  const keys = Object.keys(G.up?.부속품단가||{});
  const kind  = keys[0] || '';
  p.parts.push({kind, qty:'', unitCost:(G.up?.부속품단가||{})[kind]||0});
  renderParts(p.parts);
}

function renderParts(rows){
  const c    = document.getElementById('part-rows');
  if(!c) return;
  const keys = Object.keys(G.up?.부속품단가||{});
  
  if(!rows?.length){
    c.innerHTML='<div style="color:var(--t3);font-size:11px;padding:6px 0">+ 행 추가 버튼으로 부속품을 입력하세요</div>';
    return;
  }
  c.innerHTML = rows.map((r,i)=>`
    <div class="ir-part">
      <select class="fs" style="padding:6px 8px;font-size:11px" 
        onchange="upPart(${i},'kind',this.value)">
        ${keys.map(k=>`<option${r.kind===k?' selected':''}>${k}</option>`).join('')}
      </select>
      <input class="fi" style="padding:6px 8px;font-size:11px" 
        type="number" placeholder="수량"
        value="${r.qty||''}" 
        onchange="upPart(${i},'qty',this.value)">
      <input class="fi" style="padding:6px 8px;font-size:11px" 
        type="number" placeholder="단가"
        value="${r.unitCost||''}" 
        onchange="upPart(${i},'unitCost',this.value)">
      <span class="num" style="font-size:11px;min-width:80px;text-align:right">
        ${r.qty && r.unitCost ? f(Number(r.qty)*Number(r.unitCost))+'원' : '-'}
      </span>
      <button class="btn-icon" onclick="delPart(${i})" title="삭제">
        <i class="ico"><svg viewBox="0 0 24 24">
          <line x1="18" y1="6" x2="6" y2="18"/>
          <line x1="6" y1="6" x2="18" y2="18"/>
        </svg></i>
      </button>
    </div>`).join('');
}

function upPart(i, fld, v){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p||!p.parts?.[i]) return;
  p.parts[i][fld] = v;
  if(fld==='kind'){
    p.parts[i].unitCost = (G.up?.부속품단가||{})[v] || 0;
    renderParts(p.parts);
  }
}

function delPart(i){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  p.parts.splice(i, 1);
  renderParts(p.parts);
}

/* ── 공사비 계산 ── */
function calcAll(){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p){ toast('프로젝트를 찾을 수 없습니다'); return; }
  
  const r   = G.up?.제비율 || {};
  let   mat = 0;
  
  // 관로 재료비
  (p.pipes||[]).forEach(row=>{
    const len = Number(row.length) || 0;
    if(row.material && Number(row.material)){
      mat += Number(row.material);
      return;
    }
    const pu = (G.up?.관종별단가||{})[row.pipe]?.재료비 || 0;
    const eu = ((G.up?.토공단가||{})[row.earth]?.굴착    || 0)
             + ((G.up?.토공단가||{})[row.earth]?.되메우기 || 0);
    mat += (pu+eu) * len;
  });
  
  // 부속품 재료비
  (p.parts||[]).forEach(row=>{
    const unitCost = Number(row.unitCost) || (G.up?.부속품단가||{})[row.kind] || 0;
    mat += (Number(row.qty)||0) * unitCost;
  });
  
  // 노무비
  const dirL    = mat * 0.32;
  const indL    = dirL * (r.간접노무비율         || 0.15);
  const labor   = dirL + indL;
  
  // 경비
  const 산재    = labor * (r.산재보험료율         || 0.034);
  const 고용    = labor * (r.고용보험료율         || 0.009);
  const 건강    = labor * (r.국민건강보험료율     || 0.0343);
  const 연금    = labor * (r.국민연금보험료율     || 0.045);
  const 퇴직    = labor * (r.퇴직공제부금비율     || 0.021);
  const 기타    = (mat+labor) * (r.기타경비율     || 0.06);
  const expense = 산재 + 고용 + 건강 + 연금 + 퇴직 + 기타;
  
  // 직접공사비 이하
  const direct   = mat + labor + expense;
  const safety   = direct * (r.산업안전보건관리비율 || 0.0235);
  const mgmt     = direct * (r.일반관리비율         || 0.06);
  const profit   = (direct+mgmt) * (r.이윤율         || 0.15);
  const other    = mgmt + profit;
  const subtotal = direct + safety + other;
  const vat      = subtotal * 0.1;
  const final    = subtotal + vat;
  const indirect = Math.round(final) - Math.round(direct) - Math.round(safety);
  
  const durEl    = document.getElementById('calc-duration');
  const duration = durEl ? Number(durEl.value)||0 : 0;
  
  Object.assign(p,{
    totalMaterial: Math.round(mat),
    totalLabor:    Math.round(labor),
    totalExpense:  Math.round(expense),
    totalDirect:   Math.round(direct),
    totalSafety:   Math.round(safety),
    totalIndirect: indirect,
    totalOther:    Math.round(other),
    totalFinal:    Math.round(final),
    duration,
  });
  
  updateTotals();
  
  // 상세 내역 테이블
  const rows = [
    ['관로·부속품 재료비', mat,  0,    0],
    ['직접노무비',          0,    dirL, 0],
    ['간접노무비',          0,    indL, 0],
    ['산재·고용보험',       0,    0,    산재+고용],
    ['4대보험(건강·연금·퇴직)', 0, 0,  건강+연금+퇴직],
    ['기타경비',            0,    0,    기타],
    ['산업안전보건관리비',  0,    0,    safety],
    ['일반관리비',          0,    0,    mgmt],
    ['이윤',                0,    0,    profit],
    ['부가가치세(10%)',      0,    0,    vat],
  ];
  
  const tbody = document.getElementById('calc-detail-body');
  if(tbody){
    tbody.innerHTML = rows.map(([nm,m,l,e])=>{
      const t = m+l+e;
      return `<tr>
        <td>${nm}</td>
        <td style="text-align:right" class="num">${m ? f(m) : '-'}</td>
        <td style="text-align:right" class="num">${l ? f(l) : '-'}</td>
        <td style="text-align:right" class="num">${e ? f(e) : '-'}</td>
        <td style="text-align:right;font-weight:500" class="num">${f(t)}</td>
      </tr>`;
    }).join('') + `
    <tr style="background:#FAFAFA;font-weight:700">
      <td>합 계</td>
      <td style="text-align:right" class="num">${f(mat)}</td>
      <td style="text-align:right" class="num">${f(labor)}</td>
      <td style="text-align:right" class="num">${f(expense+safety+other+vat)}</td>
      <td style="text-align:right;color:var(--red)" class="num">${f(final)}</td>
    </tr>`;
  }
  // 자동 저장 및 발주 버튼 활성화
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('calcAll 저장 실패',e));
  renderDesignTable();
  toast('✅ 계산 완료!');
}

/* ── M당단가 계산 ── */
function getMpricePerM(pipe, groundType, urbanType){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  const appliedId = p?.appliedUP?.mprice;
  if(!appliedId) return 0;
  
  const proj = (G.up?.mpriceProjects||[]).find(x=>x.id===appliedId);
  if(!proj?.items) return 0;
  
  const pipeNum   = parseInt(String(pipe).replace(/[^0-9]/g,'')) || 0;
  const 포장구간  = ['도로(아스콘)','도로(콘크리트)','대도로','중도로',
                     '콘크리트','보도','투수콘'].includes(groundType);
  const section   = 포장구간 ? '포장' : '비포장';
  const urban     = urbanType==='도심지' ? '도심지' : '비도심지';
  
  const row = proj.items.find(it=>{
    const itPipe = parseInt(String(it.관경||'').replace(/[^0-9]/g,'')) || 0;
    return itPipe === pipeNum;
  });
  if(!row) return 0;
  return Number(row[`${section}_${urban}_계`]) || 0;
}

function calcRowMprice(i){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p?.qtyRows?.[i]) return;
  const r          = p.qtyRows[i];
  const len        = Number(r.관로길이) || 0;
  const unitPrice  = getMpricePerM(r.관경, r.구간상태, r.도심지구분);
  p.qtyRows[i].개략공사비 = Math.round(unitPrice * len);
  p.qtyRows[i].M당단가   = unitPrice;
}

function calcAllRowMprice(){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p?.qtyRows) return;
  p.qtyRows.forEach((_,i)=> calcRowMprice(i));
}

function getTotalMprice(){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p?.qtyRows) return 0;
  return p.qtyRows.reduce((s,r)=> s+(Number(r.개략공사비)||0), 0);
}

function updateTotals(){
  const p = G.designs.find(x=>x.id===G.curDesignId) || {};
  
  [
    ['t-mat',    p.totalMaterial || 0],
    ['t-lab',    p.totalLabor    || 0],
    ['t-exp',    p.totalExpense  || 0],
    ['t-dir',    p.totalDirect   || 0],
    ['t-safety', p.totalSafety   || 0],
  ].forEach(([elId, val])=>{
    const el = document.getElementById(elId);
    if(el) el.textContent = fw(val);
  });
  
  const indirect   = p.totalIndirect || 0;
  const finExVat   = p.totalFinal || 0;  // totalFinal은 이미 VAT 제외 금액 — 여기서 또 나누면 안 됨
  
  const elInd = document.getElementById('t-indirect');
  if(elInd) elInd.textContent = fw(indirect > 0 ? indirect : 0);
  
  const elFinExVat = document.getElementById('t-fin-exvat');
  if(elFinExVat) elFinExVat.textContent = fw(finExVat);
  
  const elFin = document.getElementById('t-fin');
  if(elFin) elFin.textContent = fw(p.totalFinal || 0);
  
  // M당단가 합계
  calcAllRowMprice();
  const mpriceTotal = getTotalMprice();
  
  const elMprice = document.getElementById('t-mprice-total');
  if(elMprice) elMprice.textContent = fw(mpriceTotal);
  
  const elRatio = document.getElementById('t-mprice-ratio');
  if(elRatio){
    if(mpriceTotal > 0 && finExVat > 0){
      const ratio = Math.round(finExVat / mpriceTotal * 100);
      elRatio.textContent = ratio + '%';
      elRatio.style.color = (ratio>=90 && ratio<=110)
        ? 'var(--green)' : 'var(--pur)';
    } else {
      elRatio.textContent = '-%';
      elRatio.style.color = '';
    }
  }
}

function saveDuration(val){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  p.duration = Number(val) || 0;
}
/* ══════════════════════════════════════════
   기본 내역서 템플릿 관리
══════════════════════════════════════════ */

// 기본 내역서 불러와서 현재 프로젝트에 적용
async function loadDefaultSummary(){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p){ toast('프로젝트를 먼저 선택하세요'); return; }

  if(p.summaryRows?.length > 0){
    if(!confirm(`이미 ${p.summaryRows.length}줄의 내역서가 있습니다.\n덮어쓸까요?`)) return;
  }

  // ✅ 서버에서 기본 내역서 raw 데이터 가져오기
  let rawRows = [];
  try {
    rawRows = await A.g('/api/default-summary');
  } catch(e) {
    return toast('❌ 불러오기 실패: ' + e.message);
  }

  if(!rawRows || rawRows.length === 0){
    return toast('⚠ 등록된 기본 내역서가 없습니다.\n먼저 ⚙ 기본내역서 등록 버튼으로 등록하세요.');
  }

  // ✅ importSummaryExcel과 완전히 동일한 로직으로 변환
  if(!p.summaryRows) p.summaryRows = [];
  p.summaryRows = [];
  let added = 0;

  rawRows.forEach(row => {
    // 서버에서 오는 데이터는 객체 형태
    // uploadDefaultSummaryTemplate에서 저장한 필드명 그대로 사용
    const 공종val = String(row.공종 || row[0] || '').trim();
    const 명칭val = String(row.명칭 || row[1] || '').trim();
    if(!공종val && !명칭val) return;

    const nr = newSummaryRow();
    nr.공종     = 공종val;
    nr.명칭     = 명칭val;
    nr.규격     = String(row.규격     || row[2] || '').trim();
    nr.수량     = Number(String(row.수량     || row[3] || '0').replace(/,/g,'')) || 0;
    nr.단위     = String(row.단위     || row[4] || '').trim();
    nr.재료단가 = Number(String(row.재료단가 || row[5] || '0').replace(/,/g,'')) || 0;
    nr.노무단가 = Number(String(row.노무단가 || row[6] || '0').replace(/,/g,'')) || 0;
    nr.경비단가 = Number(String(row.경비단가 || row[7] || '0').replace(/,/g,'')) || 0;
    nr.분류코드 = String(row.분류코드 || row[8] || '').trim();
    nr.비고     = String(row.비고     || row[9] || '').trim();

    p.summaryRows.push(nr);
    added++;
  });

  try {
    await A.put('/api/design/'+p.id, p);
    if(typeof renderSummaryTable === 'function') renderSummaryTable();
    toast(`✅ 내역서 ${added}줄 불러오기 완료`);
  } catch(e) {
    toast('❌ 저장 실패: ' + e.message);
  }
}

// 엑셀 업로드해서 기본 템플릿으로 서버에 저장 (최초 1회)
function uploadDefaultSummaryTemplate(){
  if(!confirm('기본 내역서 템플릿을 엑셀로 등록합니다.\n기존 템플릿은 덮어씌워집니다.\n계속할까요?')) return;

  const input = document.createElement('input');
  input.type  = 'file';
  input.accept = '.xlsx,.xls';
  const reader = new FileReader();
  reader.onload = async (ev) => {
    let parsed;
    try {
      const wb   = XLSX.read(new Uint8Array(ev.target.result), {type:'array'});
      const ws   = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { header:1, defval:'' });
      parsed = parseDefaultSummaryRows(rows);
    } catch(e) {
      return toast('❌ 엑셀 읽기 오류: ' + e.message);
    }

    if(!parsed.length) return toast('⚠ 파싱된 데이터가 없습니다. 엑셀 형식을 확인하세요.');

    try {
      await A.put('/api/default-summary', parsed);
      const countEl = document.getElementById('default-summary-count');
      if(countEl) countEl.textContent = parsed.length + '줄';
      toast(`✅ 기본 내역서 템플릿 ${parsed.length}줄 등록 완료!\n이후 새 프로젝트에 자동 적용됩니다.`);
    } catch(e) {
      toast('❌ 서버 저장 실패: ' + e.message);
    }
  };
  input.onchange = (e) => {
    const file = e.target.files[0];
    if(!file) return;
    reader.readAsArrayBuffer(file);
  };
  input.click();
}

// 현재 프로젝트 내역서를 기본 템플릿으로 저장
async function saveCurrentAsDefault(){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p?.summaryRows?.length){
    return toast('⚠ 현재 프로젝트에 내역서가 없습니다.');
  }
  if(!confirm(`현재 내역서 ${p.summaryRows.length}줄을 기본 템플릿으로 저장할까요?\n이후 새 프로젝트 생성 시 자동으로 포함됩니다.`)) return;

  try {
    await A.put('/api/default-summary', p.summaryRows);

    const countEl = document.getElementById('default-summary-count');
    if(countEl) countEl.textContent = p.summaryRows.length + '줄';

    toast(`✅ ${p.summaryRows.length}줄 기본 템플릿 저장 완료!`);
  } catch(e) {
    toast('❌ 저장 실패: ' + e.message);
  }
}

// 엑셀 파싱 — 헤더 기반 컬럼 탐지 (defval:'' 전제)
function parseDefaultSummaryRows(rows){
  const parsed = [];
  // 공백 정규화 (글자 간격 대응)
  const N  = v => String(v).replace(/\s+/g,'');
  // 셀 문자열
  const cs = (row,i) => String(row[i]??'').trim();
  // 셀 숫자 (0도 올바르게 처리)
  const cn = (row,i) => {
    const v = row[i];
    if(v===''||v==null) return 0;
    if(typeof v==='number') return v;
    return Number(String(v).replace(/,/g,''))||0;
  };

  // 1. 헤더 행 탐색
  let headerIdx = -1;
  for(let i=0; i<Math.min(rows.length,15); i++){
    const r = rows[i];
    if(!Array.isArray(r)) continue;
    if(r.some(c=>N(c).includes('공종')||N(c).includes('명칭')||N(c).includes('규격'))){
      headerIdx=i; break;
    }
  }
  if(headerIdx<0) headerIdx=0;

  // 2. 2행 헤더 여부 (다음 행에 단가/금액 소헤더가 있는 경우)
  const subRow = Array.isArray(rows[headerIdx+1]) ? rows[headerIdx+1] : [];
  const hasTwoRowHdr = subRow.some(c=>N(c)==='단가'||N(c)==='금액');
  const dataStart = hasTwoRowHdr ? headerIdx+2 : headerIdx+1;

  // 3. 헤더/서브헤더로 컬럼 탐지
  const hdr = Array.isArray(rows[headerIdx]) ? rows[headerIdx] : [];

  const findCol = (...keywords) => {
    for(const kw of keywords){
      const nkw = N(kw);
      let idx = hdr.findIndex(c=>N(c).includes(nkw));
      if(idx>=0) return idx;
      idx = subRow.findIndex(c=>N(c).includes(nkw));
      if(idx>=0) return idx;
    }
    return -1;
  };
  const findDanGa = catKw => {
    const nkw = N(catKw);
    const catIdx = hdr.findIndex(c=>N(c).includes(nkw));
    if(catIdx<0) return -1;
    if(hasTwoRowHdr){
      for(let c=catIdx; c<subRow.length; c++){
        if(N(subRow[c])==='단가') return c;
      }
      return catIdx;
    }
    const combined = hdr.findIndex(c=>N(c).includes(nkw)&&N(c).includes('단가'));
    return combined>=0 ? combined : catIdx;
  };

  const colGJ   = findCol('공종');
  const colMC   = findCol('명칭','품명');
  const colGG   = findCol('규격');
  const colSL   = findCol('수량');
  const colDW   = findCol('단위');
  const colMat  = findDanGa('재료');
  const colLab  = findDanGa('노무');
  const colExp  = findDanGa('경비');
  const colCode = findCol('분류코드');
  const colBuho = findCol('비고');

  const cGJ   = colGJ  >=0 ? colGJ   : 0;
  const cMC   = colMC  >=0 ? colMC   : 1;
  const cGG   = colGG  >=0 ? colGG   : 2;
  const cSL   = colSL  >=0 ? colSL   : 3;
  const cDW   = colDW  >=0 ? colDW   : 4;
  const cMat  = colMat >=0 ? colMat  : 5;
  const cLab  = colLab >=0 ? colLab  : (hasTwoRowHdr?7:6);
  const cExp  = colExp >=0 ? colExp  : (hasTwoRowHdr?9:7);
  const cCode = colCode>=0 ? colCode : 13;
  const cBuho = colBuho>=0 ? colBuho : 14;

  // 4. 데이터 행 파싱
  rows.slice(dataStart).forEach(r => {
    if(!Array.isArray(r)) return;
    const 공종val = cs(r,cGJ);
    const 명칭val = cs(r,cMC);
    if(!공종val && !명칭val) return;
    parsed.push({
      공종:     공종val,
      명칭:     명칭val,
      규격:     cs(r,cGG),
      수량:     cn(r,cSL),
      단위:     cs(r,cDW),
      재료단가: cn(r,cMat),
      노무단가: cn(r,cLab),
      경비단가: cn(r,cExp),
      분류코드: cs(r,cCode),
      비고:     cs(r,cBuho),
    });
  });

  return parsed;
}

// ✅ 분류코드로 단가 자동 매칭
function applyUPToSummary(summaryRows){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return summaryRows;

  // 적용된 단가 프로젝트 찾기
  const laborProjId    = p.appliedUP?.labor;
  const materialProjId = p.appliedUP?.material;
  const standardProjId = p.appliedUP?.standard;

  const laborProj    = (G.up?.laborProjects   ||[]).find(x=>x.id===laborProjId);
  const materialProj = (G.up?.materialProjects ||[]).find(x=>x.id===materialProjId);
  const standardProj = (G.up?.standardProjects ||[]).find(x=>x.id===standardProjId);

  // 코드 → 단가 맵 생성
  const stdMap = {};
(standardProj?.items||[]).forEach(it=>{
  if(it.code){
    stdMap[String(it.code)] = {
      matUnit: Number(it.matUnit || it.재료비 || 0),
      labUnit: Number(it.labUnit || it.노무비 || 0),
      expUnit: Number(it.expUnit || it.경비   || 0),
    };
  }
});

// ✅ 자재단가, 노임단가는 보조 매핑 (표준품셈에 없을 때 fallback)
const matMap = {};
const labMap = {};
(materialProj?.items||[]).forEach(it=>{
  if(it.code) matMap[String(it.code)] = Number(it.price)||0;
});
(laborProj?.items||[]).forEach(it=>{
  if(it.code) labMap[String(it.code)] = Number(it.price)||0;
});

// 각 행에 단가 적용
 return summaryRows.map(row=>{
    const qty  = Number(row.수량) || 0;
    const code = String(row.분류코드 || '');

    const std     = stdMap[code] || {};

    // 표준품셈 우선 → 없으면 자재/노임단가 → 없으면 기존값 유지
    const matUnit = std.matUnit !== undefined
      ? std.matUnit
      : (matMap[code] !== undefined ? matMap[code] : (Number(row.재료단가)||0));
    const labUnit = std.labUnit !== undefined
      ? std.labUnit
      : (labMap[code] !== undefined ? labMap[code] : (Number(row.노무단가)||0));
    const expUnit = std.expUnit !== undefined
      ? std.expUnit
      : (Number(row.경비단가)||0);

    return {
      ...row,
      재료단가: matUnit,
      노무단가: labUnit,
      경비단가: expUnit,
    };
  });
}

async function saveCalc(){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p){ toast('저장할 프로젝트가 없습니다'); return; }
  
  try {
    await A.put('/api/design/'+p.id, p);
    renderDesignTable();
    renderDash();
    toast('✅ 저장되었습니다');
  } catch(e) {
    // A._fetch 에서 이미 toast 처리
  }
}