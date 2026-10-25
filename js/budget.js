/* ══════════════════════════════════════════
   예산 (월별 테이블)
══════════════════════════════════════════ */
document.getElementById('budget-prev-yr').addEventListener('click', ()=>{
  G.budgetYear--;
  document.getElementById('budget-year-label').textContent = G.budgetYear;
  renderBudget();
});
document.getElementById('budget-next-yr').addEventListener('click', ()=>{
  G.budgetYear++;
  document.getElementById('budget-year-label').textContent = G.budgetYear;
  renderBudget();
});

function renderBudget(){
  document.getElementById('budget-year-label').textContent = G.budgetYear;
  renderReviewBudget();
  renderBudgetType('운영예산','op');
  renderBudgetType('투자예산','inv');
  renderDash();
}

function renderBudgetType(type, prefix){
  const yr   = G.budgetYear;
  const chps = ['위례CHP','하남CHP'];
  const ms   = [1,2,3,4,5,6,7,8,9,10,11,12];
  const CC   = {'위례CHP':'#EA580C','하남CHP':'#2563EB'};
  const CB   = {'위례CHP':'#FFF7ED','하남CHP':'#EFF6FF'};
  const gPM  = {}; ms.forEach(m=>gPM[m]=0);
  const gEM  = {}; ms.forEach(m=>gEM[m]=0);
  let gPS=0, gES=0;

  const tip = type==='투자예산'
    ? `<div style="font-size:10px;color:var(--t3);background:var(--oral);border-radius:6px;padding:5px 10px;margin-bottom:6px;border:1px solid #FDDBA8">
         💡 집행실적은 기성관리 저장 시 자동 연동됩니다.</div>`
    : '';

  const addBtns = `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:5px">
    <button class="btn-ghost" style="font-size:9px;padding:2px 10px;border-color:#16A34A;color:#16A34A"
      onclick="exportBudgetExcel('${type}','${prefix}')">엑셀 내보내기</button>
    <div style="display:flex;gap:6px">
    <button class="btn-ghost" style="font-size:9px;padding:2px 10px;border-color:#EA580C;color:#EA580C"
      onclick="addBudgetItem('${type}','위례CHP')">+ 위례CHP 항목추가</button>
    <button class="btn-ghost" style="font-size:9px;padding:2px 10px;border-color:#2563EB;color:#2563EB"
      onclick="addBudgetItem('${type}','하남CHP')">+ 하남CHP 항목추가</button>
    </div>
  </div>`;

  let rows = '';

  chps.forEach(chp=>{
    const items = (G.budget[type]||{})[chp]?.항목||[];
    const cc=CC[chp], cb=CB[chp];
    const cEM={}; ms.forEach(m=>cEM[m]=0);
    const cPM={}; ms.forEach(m=>cPM[m]=0);
    let cPS=0, cES=0;

    // rowspan: 항목 없으면 1행, 있으면 (계획+실적)*n + 소계1
    const rowspan = items.length===0 ? 1 : items.length*2+1;
    const chpTd = `<td rowspan="${rowspan}"
      style="background:${cb};border-left:3px solid ${cc};border-top:2px solid ${cc};
             writing-mode:vertical-rl;text-orientation:mixed;text-align:center;
             font-size:11px;font-weight:700;color:${cc};padding:6px 2px;
             white-space:nowrap;width:22px;min-width:22px">${chp.replace('CHP','')}</td>`;

    if(!items.length){
      rows+=`<tr>${chpTd}<td colspan="18" style="padding:6px 12px;color:var(--t3);font-size:10px;text-align:center;border-top:2px solid ${cc}">항목을 추가하세요</td></tr>`;
    } else {
      items.forEach((it,idx)=>{
        const mo=it.monthly?.[yr]||{};
        const pm=mo.plan||{}, em=mo.exec||{};
        let pT=0,eT=0,pC='',eC='';

        ms.forEach(m=>{
          const pv=Number(pm[m])||0, ev=Number(em[m])||0;
          pT+=pv; eT+=ev; cPM[m]+=pv; cEM[m]+=ev; gPM[m]+=pv; gEM[m]+=ev;
          pC+=`<td><input class="budget-input-sm" type="number" value="${pv||''}" placeholder="0"
            onchange="upBudgetMonth('${type}','${chp}',${idx},${m},'plan',this.value)"></td>`;
          if(m===3||m===6||m===9||m===12){
            const q=(Number(pm[m-2])||0)+(Number(pm[m-1])||0)+pv;
            pC+=`<td class="quarter">${q?f(q):''}</td>`;
          }
          eC+=`<td><input class="budget-input-sm" type="number" value="${ev||''}" placeholder="0"
            onchange="upBudgetMonth('${type}','${chp}',${idx},${m},'exec',this.value)"
            style="color:var(--green)"></td>`;
          if(m===3||m===6||m===9||m===12){
            const q=(Number(em[m-2])||0)+(Number(em[m-1])||0)+ev;
            eC+=`<td class="quarter" style="color:var(--green)">${q?f(q):''}</td>`;
          }
        });
        cPS+=pT; cES+=eT; gPS+=pT; gES+=eT;

        const firstCell = idx===0 ? chpTd : '';
        const bt = idx===0 ? `border-top:2px solid ${cc}` : 'border-top:2px solid #CBD5E1';

        rows+=`
        <tr class="plan" style="${bt}">
          ${firstCell}
          <td class="label-col" style="padding:2px 6px">
            <div style="display:flex;align-items:center;gap:3px">
              <span style="font-size:9px;color:${cc};font-weight:700;white-space:nowrap">계획</span>
              <input style="border:none;outline:none;background:transparent;color:var(--t1);font-size:10px;flex:1;min-width:0;font-family:inherit"
                value="${it.name||''}" onchange="upBudgetName('${type}','${chp}',${idx},this.value)">
              <button onclick="delBudgetItem('${type}','${chp}',${idx})"
                style="flex-shrink:0;background:#FEE2E2;border:none;border-radius:3px;width:15px;height:15px;cursor:pointer;font-size:10px;color:#DC2626;line-height:1">✕</button>
            </div>
          </td>
          <td class="total-col" style="font-size:10px">${pT?f(pT):''}</td>${pC}
        </tr>
        <tr class="exec">
          <td class="label-col" style="padding:2px 6px">
            <span style="font-size:9px;color:var(--green);font-weight:700">실적</span>
          </td>
          <td class="total-col" style="color:var(--green);font-size:10px">${eT?f(eT):''}</td>${eC}
        </tr>`;
      });

      // 실적 소계 (1행)
      let seC='';
      ms.forEach(m=>{
        seC+=`<td style="text-align:right;font-size:9px;padding:2px 3px;font-weight:600;color:var(--green)">${cEM[m]?f(cEM[m]):''}</td>`;
        if(m===3||m===6||m===9||m===12){
          const q=[m-2,m-1,m].reduce((s,mm)=>s+(cEM[mm]||0),0);
          seC+=`<td class="quarter" style="color:var(--green);font-size:9px">${q?f(q):''}</td>`;
        }
      });
      rows+=`
      <tr style="background:${cb};border-top:1px solid ${cc}">
        <td class="label-col" style="color:var(--green);font-size:10px;font-weight:700;padding:3px 8px">실적소계</td>
        <td class="total-col" style="color:var(--green);font-size:10px;font-weight:700">${f(cES)}</td>
        ${seC}
      </tr>`;
    }
  });

  // 합계 (계획/실적 2행)
  let gPC='',gEC='';
  ms.forEach(m=>{
    gPC+=`<td class="total-col" style="font-size:9px">${gPM[m]?f(gPM[m]):''}</td>`;
    if(m===3||m===6||m===9||m===12){
      const q=[m-2,m-1,m].reduce((s,mm)=>s+(gPM[mm]||0),0);
      gPC+=`<td class="quarter" style="font-size:9px">${q?f(q):''}</td>`;
    }
    gEC+=`<td class="total-col" style="font-size:9px;color:var(--green)">${gEM[m]?f(gEM[m]):''}</td>`;
    if(m===3||m===6||m===9||m===12){
      const q=[m-2,m-1,m].reduce((s,mm)=>s+(gEM[mm]||0),0);
      gEC+=`<td class="quarter" style="font-size:9px;color:var(--green)">${q?f(q):''}</td>`;
    }
  });

  const html=`<div style="margin-bottom:20px">${tip}${addBtns}
    <div class="budget-monthly-wrap">
      <table class="budget-monthly-table">
        <thead><tr>
          <th style="width:22px;min-width:22px"></th>
          <th class="label-col">항목 (백만원)</th>
          <th class="total-col">전체합계</th>
          <th>1월</th><th>2월</th><th>3월</th><th class="quarter">Q1소계</th>
          <th>4월</th><th>5월</th><th>6월</th><th class="quarter">Q2소계</th>
          <th>7월</th><th>8월</th><th>9월</th><th class="quarter">Q3소계</th>
          <th>10월</th><th>11월</th><th>12월</th><th class="quarter">Q4소계</th>
        </tr></thead>
        <tbody>${rows}
          <tr style="background:#FFF7F0;font-weight:700;border-top:2px solid var(--cb)">
            <td rowspan="2" style="background:#FFF7F0;border-top:2px solid var(--cb)"></td>
            <td class="label-col" style="font-size:10px">합계 계획</td>
            <td class="total-col">${f(gPS)}</td>${gPC}
          </tr>
          <tr style="background:#FFF7F0;font-weight:700">
            <td class="label-col" style="font-size:10px;color:var(--green)">합계 실적</td>
            <td class="total-col" style="color:var(--green)">${f(gES)}</td>${gEC}
          </tr>
        </tbody>
      </table>
    </div>
  </div>`;

  document.getElementById(prefix+'-content').innerHTML=html;
}

function exportBudgetExcel(type, prefix){
  if(typeof XLSX==='undefined'){ toast('⚠️ SheetJS 필요'); return; }
  const src = document.querySelector('#'+prefix+'-content table');
  if(!src){ toast('내보낼 예산 표가 없습니다'); return; }
  const tbl = src.cloneNode(true);
  tbl.querySelectorAll('input').forEach(inp=>{
    const span = document.createElement('span');
    span.textContent = inp.value || '';
    inp.replaceWith(span);
  });
  const ws = XLSX.utils.table_to_sheet(tbl);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `${type}_${G.budgetYear}`);
  XLSX.writeFile(wb, `${type}_${G.budgetYear}.xlsx`);
  toast('✅ 엑셀 내보내기 완료');
}

function addBudgetItem(type, chp){
  if(!G.budget[type])       G.budget[type]={};
  if(!G.budget[type][chp])  G.budget[type][chp]={항목:[]};
  G.budget[type][chp].항목.push({name:'새 항목', monthly:{}});
  renderBudget();
}

function upBudgetName(type, chp, idx, val){
  if(G.budget[type]?.[chp]?.항목)
    G.budget[type][chp].항목[idx].name = val;
}

function delBudgetItem(type, chp, idx){
  if(!G.budget[type]?.[chp]?.항목) return;
  G.budget[type][chp].항목.splice(idx,1);
  renderBudget();
}

function upBudgetMonth(type, chp, idx, month, planOrExec, val){
  if(!G.budget[type]?.[chp]?.항목) return;
  const it = G.budget[type][chp].항목[idx];
  const yr = G.budgetYear;
  if(!it.monthly)        it.monthly={};
  if(!it.monthly[yr])    it.monthly[yr]={plan:{},exec:{}};
  it.monthly[yr][planOrExec][month] = Number(val)||0;
}

async function saveBudget(){
  await A.put('/api/budget', G.budget);
  renderBudget();
  toast('예산 저장 완료');
}

/* ══════════════════════════════════════════
   투자심의예산
══════════════════════════════════════════ */
function ensureReviewStructure(){
  if(!G.budget.투자심의) G.budget.투자심의=[];
  G.budget.투자심의.forEach(proj=>{
    if(typeof proj.budget!=='object'||!proj.budget||Array.isArray(proj.budget))
      proj.budget={위례CHP:0, 하남CHP:0};
    if(proj.budget.위례CHP===undefined) proj.budget.위례CHP=0;
    if(proj.budget.하남CHP===undefined) proj.budget.하남CHP=0;
    (proj.orders||[]).forEach(ord=>{
      if(!ord.위례CHP) ord.위례CHP={contractAmt:0, doneAmt:0, finalAmt:0};
      if(!ord.하남CHP) ord.하남CHP={contractAmt:0, doneAmt:0, finalAmt:0};
    });
  });
}

function calcReviewRemain(proj){
  const b위례=Number(proj.budget?.위례CHP)||0;
  const b하남=Number(proj.budget?.하남CHP)||0;
  const budget=b위례+b하남;
  let ps위례=0,ps하남=0,ds위례=0,ds하남=0;
  (proj.orders||[]).forEach(ord=>{
    ps위례+=Number(ord.위례CHP?.contractAmt)||0;
    ps하남+=Number(ord.하남CHP?.contractAmt)||0;
    ds위례+=Number(ord.위례CHP?.doneAmt)||0;
    ds하남+=Number(ord.하남CHP?.doneAmt)||0;
  });
  const planSum=ps위례+ps하남, doneSum=ds위례+ds하남;
  return{budget,planSum,doneSum,remain:budget-planSum-doneSum,
    b위례,b하남,ps위례,ps하남,ds위례,ds하남,
    r위례:b위례-ps위례, r하남:b하남-ps하남};
}

function renderReviewBudget(){
  ensureReviewStructure();
  const list=G.budget.투자심의;
  const el=document.getElementById('review-content');
  if(!el) return;

  let html=`
  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
    <div style="font-size:10px;color:var(--t3)">
      💡 투자심의 완료된 프로젝트를 등록하고 설계·공사와 연동하세요. 단위: 백만원
    </div>
    <button class="btn-red" style="font-size:11px" onclick="addReviewProj()">
      <i class="ico"><svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></i>
      투자심의 프로젝트 추가
    </button>
  </div>`;

  if(!list.length){
    html+=`<div style="text-align:center;padding:40px;color:var(--t3);border:1.5px dashed var(--cb);border-radius:var(--r)">
      투자심의 프로젝트를 추가하세요</div>`;
    el.innerHTML=html; return;
  }

  list.forEach((proj,pi)=>{
    const{budget,planSum,doneSum,remain,b위례,b하남,ps위례,ps하남,ds위례,ds하남,r위례,r하남}=calcReviewRemain(proj);
    const orders=proj.orders||[];

    html+=`
    <div style="margin-bottom:20px;border:1px solid var(--cb);border-radius:var(--r);overflow:hidden">
      <div style="background:var(--rl);padding:10px 16px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;border-bottom:1px solid var(--rb)">
        <input class="inv-review-inp"
          style="font-size:13px;font-weight:700;color:var(--red);width:180px"
          value="${proj.name||''}" placeholder="투자심의 프로젝트명"
          onchange="upReviewProj(${pi},'name',this.value)">
        <div style="display:flex;align-items:center;gap:5px;border:1.5px solid #EA580C;border-radius:6px;padding:3px 8px;background:#FFF7ED">
          <span style="font-size:9px;color:#EA580C;font-weight:700">위례</span>
          <input class="inv-review-inp" type="number"
            style="width:80px;color:#EA580C;font-weight:700;font-size:12px"
            value="${b위례||''}" placeholder="0"
            onchange="upReviewBudget(${pi},'위례CHP',this.value);renderReviewBudget()">
          <span style="font-size:9px;color:var(--t3)">백만</span>
        </div>
        <div style="display:flex;align-items:center;gap:5px;border:1.5px solid #2563EB;border-radius:6px;padding:3px 8px;background:#EFF6FF">
          <span style="font-size:9px;color:#2563EB;font-weight:700">하남</span>
          <input class="inv-review-inp" type="number"
            style="width:80px;color:#2563EB;font-weight:700;font-size:12px"
            value="${b하남||''}" placeholder="0"
            onchange="upReviewBudget(${pi},'하남CHP',this.value);renderReviewBudget()">
          <span style="font-size:9px;color:var(--t3)">백만</span>
        </div>
        <div style="margin-left:auto;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span style="font-size:10px;color:var(--t3)">총 심의예산</span>
          <span style="font-size:14px;font-weight:700;color:var(--red)">${f(budget)}백만원</span>
          <span style="font-size:10px;color:var(--t3)">잔액</span>
          <span style="font-size:14px;font-weight:700;color:${remain<0?'var(--red)':'var(--pur)'}">${f(remain)}백만원</span>
          <button class="btn-ghost" style="font-size:10px;padding:3px 10px" onclick="addReviewOrder(${pi})">+ 차수 추가</button>
          <button onclick="delReviewProj(${pi})"
            style="background:#FEE2E2;border:none;border-radius:5px;padding:3px 8px;font-size:10px;color:#DC2626;cursor:pointer">삭제</button>
        </div>
      </div>
      <div style="overflow-x:auto">
        <table class="inv-review-table">
          <thead>
            <tr>
              <th rowspan="2" style="min-width:70px">구분</th>
              <th rowspan="2" style="min-width:45px">CHP</th>
              <th colspan="2" class="sub">집행예정 (백만원)</th>
              <th colspan="2">집행완료 (백만원)</th>
              <th rowspan="2" style="min-width:80px;background:#EFF6FF;color:var(--blue)">집행합계</th>
              <th rowspan="2" style="min-width:80px;background:#F3F0FF;color:var(--pur)">잔액</th>
              <th rowspan="2" style="min-width:120px">연결 공사</th>
            </tr>
            <tr>
              <th class="sub" style="min-width:90px">계약금액</th>
              <th class="sub" style="min-width:90px">집행예정잔액</th>
              <th style="min-width:90px">기성누계</th>
              <th style="min-width:90px">준공금액</th>
            </tr>
          </thead>
          <tbody>`;

    orders.forEach((ord,oi)=>{
      const wc=ord.위례CHP||{contractAmt:0,doneAmt:0,finalAmt:0};
      const hc=ord.하남CHP||{contractAmt:0,doneAmt:0,finalAmt:0};
      const wcC=Number(wc.contractAmt)||0, wcD=Number(wc.doneAmt)||0, wcF=Number(wc.finalAmt)||0;
      const wcE=wcF||wcD, wcP=Math.max(wcC-wcE,0);
      const hcC=Number(hc.contractAmt)||0, hcD=Number(hc.doneAmt)||0, hcF=Number(hc.finalAmt)||0;
      const hcE=hcF||hcD, hcP=Math.max(hcC-hcE,0);

      html+=`
      <tr>
        <td rowspan="2" class="order-cell" style="font-weight:700;color:var(--t2);vertical-align:middle;text-align:center">
          ${oi+1}차
          <button onclick="delReviewOrder(${pi},${oi})"
            style="background:#FEE2E2;border:none;border-radius:3px;width:16px;height:16px;cursor:pointer;font-size:10px;color:#DC2626;line-height:1;display:block;margin:3px auto 0">✕</button>
        </td>
        <td style="color:#EA580C;font-weight:700;font-size:10px;padding:4px 6px;background:#FFF7ED;text-align:center">위례</td>
        <td class="exec-plan">
          <input class="inv-review-inp" type="number" value="${wc.contractAmt||''}" placeholder="0"
            onchange="upReviewOrder(${pi},${oi},'위례CHP','contractAmt',this.value);renderReviewBudget()">
        </td>
        <td class="exec-plan">${f(wcP)}</td>
        <td class="exec-done">${f(wcD)}</td>
        <td class="exec-done">
          <input class="inv-review-inp" type="number" value="${wc.finalAmt||''}" placeholder="준공후입력"
            style="color:var(--green)"
            onchange="upReviewOrder(${pi},${oi},'위례CHP','finalAmt',this.value);renderReviewBudget()">
        </td>
        <td class="exec-sum">${f(wcE)}</td>
        <td class="remain" style="color:${r위례<0?'var(--red)':'var(--pur)'}">${f(r위례)}</td>
        <td rowspan="2" class="order-cell" style="font-size:10px;vertical-align:middle">
          <select style="border:none;outline:none;background:transparent;font-size:10px;font-family:inherit;width:100%;cursor:pointer"
            onchange="linkReviewConst(${pi},${oi},this.value)">
            <option value="">-- 공사 선택 --</option>
            ${G.consts.map(c=>`<option value="${c.id}"${ord.constId===c.id?' selected':''}>${c.name}</option>`).join('')}
          </select>
        </td>
      </tr>
      <tr>
        <td style="color:#2563EB;font-weight:700;font-size:10px;padding:4px 6px;background:#EFF6FF;text-align:center">하남</td>
        <td class="exec-plan">
          <input class="inv-review-inp" type="number" value="${hc.contractAmt||''}" placeholder="0"
            onchange="upReviewOrder(${pi},${oi},'하남CHP','contractAmt',this.value);renderReviewBudget()">
        </td>
        <td class="exec-plan">${f(hcP)}</td>
        <td class="exec-done">${f(hcD)}</td>
        <td class="exec-done">
          <input class="inv-review-inp" type="number" value="${hc.finalAmt||''}" placeholder="준공후입력"
            style="color:var(--green)"
            onchange="upReviewOrder(${pi},${oi},'하남CHP','finalAmt',this.value);renderReviewBudget()">
        </td>
        <td class="exec-sum">${f(hcE)}</td>
        <td class="remain" style="color:${r하남<0?'var(--red)':'var(--pur)'}">${f(r하남)}</td>
      </tr>`;
    });

    html+=`
    <tr style="background:#FFF7ED;font-weight:700">
      <td style="text-align:center;color:#EA580C;font-size:10px;padding:5px 8px">위례 합계</td><td></td>
      <td class="exec-plan">${f(ps위례)}</td>
      <td class="exec-plan">${f(Math.max(ps위례-ds위례,0))}</td>
      <td class="exec-done">${f(ds위례)}</td><td></td>
      <td class="exec-sum">${f(ds위례)}</td>
      <td class="remain" style="color:${r위례<0?'var(--red)':'var(--pur)'}">${f(r위례)}</td><td></td>
    </tr>
    <tr style="background:#EFF6FF;font-weight:700">
      <td style="text-align:center;color:#2563EB;font-size:10px;padding:5px 8px">하남 합계</td><td></td>
      <td class="exec-plan">${f(ps하남)}</td>
      <td class="exec-plan">${f(Math.max(ps하남-ds하남,0))}</td>
      <td class="exec-done">${f(ds하남)}</td><td></td>
      <td class="exec-sum">${f(ds하남)}</td>
      <td class="remain" style="color:${r하남<0?'var(--red)':'var(--pur)'}">${f(r하남)}</td><td></td>
    </tr>
    </tbody></table></div></div>`;
  });

  el.innerHTML=html;
}

function addReviewProj(){
  ensureReviewStructure();
  G.budget.투자심의.push({id:'rev_'+Date.now(), name:'', budget:{위례CHP:0,하남CHP:0}, orders:[]});
  renderReviewBudget();
}

function delReviewProj(pi){
  if(!confirm('삭제하시겠습니까?')) return;
  ensureReviewStructure();
  const proj=G.budget.투자심의[pi];
  if(proj){
    (proj.orders||[]).forEach((_,oi)=>{
      const sid=`${proj.id}_${oi}`;
      ['위례CHP','하남CHP'].forEach(chp=>{
        const items=G.budget.투자예산?.[chp]?.항목;
        if(items){ const i=items.findIndex(x=>x.syncId===sid); if(i>=0) items.splice(i,1); }
      });
    });
  }
  G.budget.투자심의.splice(pi,1);
  renderReviewBudget();
  renderBudgetType('투자예산','inv');
}

function upReviewProj(pi, field, val){
  ensureReviewStructure();
  const proj=G.budget.투자심의[pi]; if(!proj) return;
  proj[field]=val;
}

function upReviewBudget(pi, chp, val){
  ensureReviewStructure();
  const proj=G.budget.투자심의[pi]; if(!proj) return;
  if(typeof proj.budget!=='object'||!proj.budget) proj.budget={위례CHP:0,하남CHP:0};
  proj.budget[chp]=Number(val)||0;
}

function addReviewOrder(pi){
  ensureReviewStructure();
  const proj=G.budget.투자심의[pi]; if(!proj) return;
  if(!proj.orders) proj.orders=[];
  const oi=proj.orders.length;
  proj.orders.push({
    위례CHP:{contractAmt:0,doneAmt:0,finalAmt:0},
    하남CHP:{contractAmt:0,doneAmt:0,finalAmt:0},
    constId:''
  });
  _ensureInvestItem(proj.id, oi, proj.name);
  renderReviewBudget();
  renderBudgetType('투자예산','inv');
}

function delReviewOrder(pi, oi){
  ensureReviewStructure();
  const proj=G.budget.투자심의[pi]; if(!proj||!proj.orders) return;
  const sid=`${proj.id}_${oi}`;
  ['위례CHP','하남CHP'].forEach(chp=>{
    const items=G.budget.투자예산?.[chp]?.항목;
    if(items){ const i=items.findIndex(x=>x.syncId===sid); if(i>=0) items.splice(i,1); }
  });
  proj.orders.splice(oi,1);
  renderReviewBudget();
  renderBudgetType('투자예산','inv');
}

function upReviewOrder(pi, oi, chp, field, val){
  ensureReviewStructure();
  const ord=G.budget.투자심의[pi]?.orders?.[oi]; if(!ord) return;
  if(!ord[chp]) ord[chp]={contractAmt:0,doneAmt:0,finalAmt:0};
  ord[chp][field]=Number(val)||0;
}

function linkReviewConst(pi, oi, constId){
  ensureReviewStructure();
  const ord=G.budget.투자심의[pi]?.orders?.[oi]; if(!ord) return;
  ord.constId=constId;
  renderReviewBudget();
}

function _ensureInvestItem(projId, oi, projName){
  const sid=`${projId}_${oi}`;
  const name=`${projName||'투자심의'}(${oi+1}차)`;
  ['위례CHP','하남CHP'].forEach(chp=>{
    if(!G.budget.투자예산) G.budget.투자예산={};
    if(!G.budget.투자예산[chp]) G.budget.투자예산[chp]={항목:[]};
    const items=G.budget.투자예산[chp].항목;
    const idx=items.findIndex(x=>x.syncId===sid);
    if(idx<0) items.push({name, monthly:{}, syncId:sid});
    else items[idx].name=name;
  });
}

function syncKiseongToReview(constId){
  ensureReviewStructure();
  const c=G.consts.find(x=>x.id===constId); if(!c) return;
  const tot={위례CHP:0,하남CHP:0};
  (c.kiseongList||[]).forEach(k=>{
    tot.위례CHP+=Number(k.위례CHP?.execAmt)||0;
    tot.하남CHP+=Number(k.하남CHP?.execAmt)||0;
  });
  (G.budget.투자심의||[]).forEach(proj=>{
    (proj.orders||[]).forEach(ord=>{
      if(ord.constId===constId){
        if(!ord.위례CHP) ord.위례CHP={contractAmt:0,doneAmt:0,finalAmt:0};
        if(!ord.하남CHP) ord.하남CHP={contractAmt:0,doneAmt:0,finalAmt:0};
        ord.위례CHP.doneAmt=Math.round(tot.위례CHP/1000000);
        ord.하남CHP.doneAmt=Math.round(tot.하남CHP/1000000);
      }
    });
  });
}

function syncKiseongToDesignBudget(c){
  if(!c?.fromDesignId) return;
  const sid='design_'+c.fromDesignId;
  ['위례CHP','하남CHP'].forEach(chp=>{
    const item=(G.budget.투자예산?.[chp]?.항목||[]).find(x=>x.syncId===sid);
    if(!item) return;
    if(!item.monthly) item.monthly={};
    const years=new Set((c.kiseongList||[]).map(k=>k.reqDate?.split('-')?.[0]).filter(Boolean));
    years.forEach(yr=>{ if(item.monthly[yr]) item.monthly[yr].exec={}; });
    (c.kiseongList||[]).forEach(k=>{
      if(!k.reqDate) return;
      const [y,m]=k.reqDate.split('-').map(Number);
      const amt=Math.round((Number(k[chp]?.execAmt)||0)/1000000);
      if(!amt) return;
      if(!item.monthly[y]) item.monthly[y]={plan:{},exec:{}};
      item.monthly[y].exec[m]=(item.monthly[y].exec[m]||0)+amt;
    });
  });
}

function syncKiseongToInvestBudget(){
  ensureReviewStructure();
  (G.budget.투자심의||[]).forEach((proj,pi)=>{
    (proj.orders||[]).forEach((ord,oi)=>{
      const sid=`${proj.id}_${oi}`;
      const c=G.consts.find(x=>x.id===ord.constId);
      ['위례CHP','하남CHP'].forEach(chp=>{
        const item=(G.budget.투자예산?.[chp]?.항목||[]).find(x=>x.syncId===sid);
        if(!item) return;
        if(!item.monthly) item.monthly={};
        const allYears=new Set((c?.kiseongList||[]).map(k=>k.reqDate?.split('-')?.[0]).filter(Boolean));
        allYears.forEach(yr=>{ if(item.monthly[yr]) item.monthly[yr].exec={}; });
        (c?.kiseongList||[]).forEach(k=>{
          if(!k.reqDate) return;
          const parts=k.reqDate.split('-');
          const kyr=parseInt(parts[0]), km=parseInt(parts[1]);
          const amt=Math.round((Number(k[chp]?.execAmt)||0)/1000000);
          if(!amt) return;
          if(!item.monthly[kyr]) item.monthly[kyr]={plan:{},exec:{}};
          item.monthly[kyr].exec[km]=(item.monthly[kyr].exec[km]||0)+amt;
        });
      });
    });
  });
}