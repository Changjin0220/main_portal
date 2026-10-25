/* ══════════════════════════════════════════
   공사관리 - 기성관리
══════════════════════════════════════════ */
function renderKiseongContent(){
  const c = G.consts.find(x=>x.id===G.curConstId); if(!c) return;
  if(!c.kiseongList) c.kiseongList=[];
  const list = c.kiseongList;

  ensureReviewStructure();
  let linkedReview=null, linkedOrderIdx=-1;
  (G.budget.투자심의||[]).forEach(proj=>{
    (proj.orders||[]).forEach((ord,oi)=>{
      if(ord.constId===c.id){ linkedReview=proj; linkedOrderIdx=oi; }
    });
  });

  const tot위례 = list.reduce((s,k)=>{ _migrateKiseong(k); return s+(Number(k.위례CHP?.execAmt)||0); },0);
  const tot하남 = list.reduce((s,k)=>s+(Number(k.하남CHP?.execAmt)||0),0);
  const totalExecAmt = tot위례 + tot하남;

  let html = `
  <div class="mgmt-ct-ttl" style="display:flex;align-items:center;flex-wrap:wrap;gap:6px">
    <span>기성실적</span>
    ${linkedReview
      ? `<span style="font-size:10px;background:var(--rl);color:var(--red);padding:3px 10px;border-radius:20px;font-weight:500">
           📎 ${linkedReview.name} ${linkedOrderIdx+1}차
         </span>
         <span style="font-size:10px;background:#FFF7ED;color:#EA580C;padding:2px 8px;border-radius:20px;border:1px solid #EA580C">위례CHP</span>
         <span style="font-size:10px;background:#EFF6FF;color:#2563EB;padding:2px 8px;border-radius:20px;border:1px solid #2563EB">하남CHP</span>`
      : `<span style="font-size:10px;color:var(--t3)">(투자심의 미연결 — 투자심의예산에서 공사를 연결하세요)</span>`}
    <button class="btn-lawinfo" onclick="openTabLawModal('mg-kiseong')">관련 법령</button>
  </div>
  <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-bottom:14px">
    <div class="card" style="padding:10px 14px">
      <div style="font-size:9px;color:var(--t3);margin-bottom:4px">계약금액</div>
      <div style="font-size:14px;font-weight:700;color:var(--red)">${c.totalCost?f(c.totalCost)+'원':'-'}</div>
    </div>
    <div class="card" style="padding:10px 14px;border:1px solid #EA580C">
      <div style="font-size:9px;color:#EA580C;margin-bottom:4px">위례CHP 기성</div>
      <div style="font-size:13px;font-weight:700;color:#EA580C">${f(tot위례)}원</div>
    </div>
    <div class="card" style="padding:10px 14px;border:1px solid #2563EB">
      <div style="font-size:9px;color:#2563EB;margin-bottom:4px">하남CHP 기성</div>
      <div style="font-size:13px;font-weight:700;color:#2563EB">${f(tot하남)}원</div>
    </div>
    <div class="card" style="padding:10px 14px">
      <div style="font-size:9px;color:var(--t3);margin-bottom:4px">기성 누계 (합계)</div>
      <div style="font-size:14px;font-weight:700;color:var(--blue)" id="ks-total-done">${f(totalExecAmt)}원</div>
    </div>
    <div class="card" style="padding:10px 14px">
      <div style="font-size:9px;color:var(--t3);margin-bottom:4px">잔여 기성 (${list.length}회차)</div>
      <div style="font-size:13px;font-weight:700;color:var(--green)">
        ${c.totalCost ? f(Number(c.totalCost)-totalExecAmt)+'원' : '-'}
      </div>
    </div>
  </div>
  <div style="display:flex;justify-content:flex-end;margin-bottom:6px">
    <button class="btn-red" style="font-size:10px;padding:4px 12px" onclick="addKiseongRow()">+ 회차 추가</button>
  </div>
  <div style="overflow-x:auto">
    <table class="kiseong-table">
      <thead>
        <tr>
          <th rowspan="2" style="width:40px">회차</th>
          <th rowspan="2" style="width:40px">CHP</th>
          <th rowspan="2" style="min-width:90px">신청일자</th>
          <th rowspan="2" style="min-width:100px">신청금액(원)</th>
          <th style="min-width:100px">집행예정금액(원)</th>
          <th style="min-width:90px">선급금공제(원)</th>
          <th style="min-width:100px">전회누계(원)</th>
          <th style="min-width:100px">금회기성(원)</th>
          <th style="min-width:120px">집행내용</th>
          <th rowspan="2" style="width:50px">준공여부</th>
          <th rowspan="2" style="width:28px"></th>
        </tr>
        <tr>
          <th style="font-size:9px;color:#EA580C;background:#FFF7ED">위례→</th>
          <th style="font-size:9px;color:#2563EB;background:#EFF6FF">하남→</th>
          <th colspan="4" style="font-size:9px;color:var(--t3)">CHP별 입력</th>
        </tr>
      </thead>
      <tbody id="kiseong-tbody"></tbody>
      <tfoot id="kiseong-tfoot"></tfoot>
    </table>
  </div>
  <div style="margin-top:10px;display:flex;justify-content:flex-end;gap:8px">
    <button class="btn-ghost" onclick="renderKiseongContent()">새로고침</button>
    <button class="btn-red" onclick="saveKiseong()">저장 및 투자심의·투자예산 연동</button>
  </div>`;

  document.getElementById('mg-kiseong').innerHTML = html;
  renderKiseongRows();
}

function _migrateKiseong(k){
  if(!k.위례CHP) k.위례CHP={execAmt:Number(k.execAmt)||0, deductAmt:Number(k.deductAmt)||0, note:k.note||''};
  if(!k.하남CHP) k.하남CHP={execAmt:0, deductAmt:0, note:''};
  return k;
}

function renderKiseongRows(){
  const c=G.consts.find(x=>x.id===G.curConstId);
  if(!c||!c.kiseongList) return;
  const list=c.kiseongList;
  const tbody=document.getElementById('kiseong-tbody');
  const tfoot=document.getElementById('kiseong-tfoot');
  if(!tbody) return;

  if(!list.length){
    tbody.innerHTML=`<tr><td colspan="11" style="text-align:center;padding:16px;color:var(--t3)">+ 회차 추가 버튼으로 기성을 입력하세요</td></tr>`;
    if(tfoot) tfoot.innerHTML='';
    return;
  }

  let cum위=0, cum하=0;
  tbody.innerHTML=list.map((k,i)=>{
    _migrateKiseong(k);
    const prev위=cum위, prev하=cum하;
    cum위+=Number(k.위례CHP.execAmt)||0;
    cum하+=Number(k.하남CHP.execAmt)||0;
    const wE=Number(k.위례CHP.execAmt)||0, hE=Number(k.하남CHP.execAmt)||0;
    return `<tr>
      <td rowspan="2" style="text-align:center;font-weight:700;color:var(--t2);vertical-align:middle">${i+1}회</td>
      <td style="text-align:center;color:#EA580C;font-weight:700;font-size:10px;background:#FFF7ED">위례</td>
      <td rowspan="2" style="vertical-align:middle">
        <input class="kiseong-inp" type="date" value="${k.reqDate||''}"
          onchange="upKiseong(${i},'reqDate',this.value)">
      </td>
      <td rowspan="2" style="vertical-align:middle">
        <input class="kiseong-inp right" type="number" value="${k.reqAmt||''}" placeholder="0"
          onchange="upKiseong(${i},'reqAmt',this.value)">
      </td>
      <td><input class="kiseong-inp right" type="number" value="${k.위례CHP.execAmt||''}" placeholder="0"
        onchange="upKiseong(${i},'위례CHP.execAmt',this.value);renderKiseongRows()"
        style="color:#EA580C"></td>
      <td><input class="kiseong-inp right" type="number" value="${k.위례CHP.deductAmt||''}" placeholder="0"
        onchange="upKiseong(${i},'위례CHP.deductAmt',this.value)"></td>
      <td style="text-align:right;color:var(--t3);padding:3px 8px;font-size:10px">${f(prev위)}</td>
      <td style="text-align:right;font-weight:600;color:#EA580C;padding:3px 8px">${f(wE)}</td>
      <td><input class="kiseong-inp" value="${k.위례CHP.note||''}" placeholder="집행내용"
        onchange="upKiseong(${i},'위례CHP.note',this.value)"></td>
      <td rowspan="2" style="text-align:center;vertical-align:middle">
        <select style="border:none;outline:none;background:transparent;font-size:10px;font-family:inherit;cursor:pointer"
          onchange="upKiseong(${i},'isFinal',this.value)">
          <option value="N"${k.isFinal!=='Y'?' selected':''}>진행중</option>
          <option value="Y"${k.isFinal==='Y'?' selected':''}>준공</option>
        </select>
      </td>
      <td rowspan="2" style="text-align:center;vertical-align:middle">
        <button onclick="delKiseongRow(${i})"
          style="background:#FEE2E2;border:none;border-radius:4px;width:20px;height:20px;cursor:pointer;font-size:11px;color:#DC2626;line-height:1">✕</button>
      </td>
    </tr>
    <tr>
      <td style="text-align:center;color:#2563EB;font-weight:700;font-size:10px;background:#EFF6FF">하남</td>
      <td><input class="kiseong-inp right" type="number" value="${k.하남CHP.execAmt||''}" placeholder="0"
        onchange="upKiseong(${i},'하남CHP.execAmt',this.value);renderKiseongRows()"
        style="color:#2563EB"></td>
      <td><input class="kiseong-inp right" type="number" value="${k.하남CHP.deductAmt||''}" placeholder="0"
        onchange="upKiseong(${i},'하남CHP.deductAmt',this.value)"></td>
      <td style="text-align:right;color:var(--t3);padding:3px 8px;font-size:10px">${f(prev하)}</td>
      <td style="text-align:right;font-weight:600;color:#2563EB;padding:3px 8px">${f(hE)}</td>
      <td><input class="kiseong-inp" value="${k.하남CHP.note||''}" placeholder="집행내용"
        onchange="upKiseong(${i},'하남CHP.note',this.value)"></td>
    </tr>`;
  }).join('');

  const tot위=list.reduce((s,k)=>s+(Number(k.위례CHP?.execAmt)||0),0);
  const tot하=list.reduce((s,k)=>s+(Number(k.하남CHP?.execAmt)||0),0);
  if(tfoot){
    tfoot.innerHTML=`
    <tr style="background:#FFF7ED;font-weight:700">
      <td style="text-align:right;padding:5px 8px;color:#EA580C" colspan="4">위례 합계</td>
      <td style="text-align:right;padding:5px 8px;color:#EA580C">${f(tot위)}</td>
      <td colspan="3"></td>
      <td style="text-align:right;padding:5px 8px;color:#EA580C">${f(tot위)}</td>
      <td colspan="2"></td>
    </tr>
    <tr style="background:#EFF6FF;font-weight:700">
      <td style="text-align:right;padding:5px 8px;color:#2563EB" colspan="4">하남 합계</td>
      <td style="text-align:right;padding:5px 8px;color:#2563EB">${f(tot하)}</td>
      <td colspan="3"></td>
      <td style="text-align:right;padding:5px 8px;color:#2563EB">${f(tot하)}</td>
      <td colspan="2"></td>
    </tr>`;
  }
}

function addKiseongRow(){
  const c=G.consts.find(x=>x.id===G.curConstId);
  if(!c){ toast('공사를 선택하세요'); return; }
  if(!c.kiseongList) c.kiseongList=[];
  c.kiseongList.push({
    reqDate:'', reqAmt:0,
    위례CHP:{execAmt:0, deductAmt:0, note:''},
    하남CHP:{execAmt:0, deductAmt:0, note:''},
    isFinal:'N'
  });
  renderKiseongRows();
}

function delKiseongRow(i){
  const c=G.consts.find(x=>x.id===G.curConstId);
  if(!c||!c.kiseongList) return;
  c.kiseongList.splice(i,1);
  renderKiseongRows();
}

function upKiseong(i, field, val){
  const c=G.consts.find(x=>x.id===G.curConstId);
  if(!c||!c.kiseongList||!c.kiseongList[i]) return;
  if(field.includes('.')){
    const [parent,child]=field.split('.');
    if(!c.kiseongList[i][parent]) c.kiseongList[i][parent]={};
    c.kiseongList[i][parent][child]=['execAmt','deductAmt'].includes(child)?(Number(val)||0):val;
  } else {
    c.kiseongList[i][field]=['reqAmt'].includes(field)?(Number(val)||0):val;
  }
}

async function saveKiseong(){
  const c=G.consts.find(x=>x.id===G.curConstId); if(!c) return;
  await A.put('/api/construction/'+c.id, c);
  syncKiseongToReview(c.id);
  syncKiseongToInvestBudget();
  syncKiseongToDesignBudget(c);
  await A.put('/api/budget', G.budget);
  renderReviewBudget();
  if(typeof renderBudgetType==='function') renderBudgetType('투자예산','inv');
  toast('✅ 기성 저장 및 투자심의·투자예산 연동 완료');
}