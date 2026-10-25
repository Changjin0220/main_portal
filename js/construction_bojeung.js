/* ══════════════════════════════════════════
   대금지급보증 — 보증금액/보증료 세부산출
══════════════════════════════════════════ */

async function renderBojeungContent(){
  const ct = document.getElementById('mg-bojeung');
  const c  = G.consts.find(x => x.id === G.curConstId);
  if(!c){ ct.innerHTML='<div style="color:var(--t3);padding:20px">공사를 선택하세요</div>'; return; }

  let saved = {};
  try{ const d = await A.g('/api/mgmt/'+G.curConstId); saved = d['대금지급보증'] || {}; }catch(e){}

  ct.innerHTML = `
<div class="mgmt-ct-ttl">대금지급보증료 세부산출내역
  <span class="sbadge pend">처리중</span>
  <button class="btn-lawinfo" onclick="openTabLawModal('mg-bojeung')">관련 법령</button>
</div>

<!-- ① 기본정보 -->
<div style="font-size:11px;font-weight:700;color:var(--t3);margin-bottom:8px">기본정보</div>
<div class="fg2" style="margin-bottom:14px">
  <div class="fg"><label class="fl">보증기관</label>
    <input class="fi" id="bj-보증기관" type="text" value="${saved.보증기관||''}" placeholder="서울보증보험 등"></div>
  <div class="fg"><label class="fl">발주처</label>
    <input class="fi" id="bj-발주처" type="text" value="${saved.발주처||''}" placeholder=""></div>
</div>

<hr class="fhr">

<!-- ② 계약정보 -->
<div style="font-size:11px;font-weight:700;color:var(--t3);margin-bottom:8px">계약정보</div>
<div class="fg2" style="margin-bottom:6px">
  <div class="fg"><label class="fl">계약금액(VAT 포함, 원)</label>
    <input class="fi" id="bj-계약금액" type="text" value="${saved.계약금액||''}" placeholder="0"
      oninput="_bjFmt(this)" onchange="_bjCalc()"></div>
  <div class="fg"><label class="fl">선급금(원)</label>
    <input class="fi" id="bj-선급금" type="text" value="${saved.선급금||''}" placeholder="0"
      oninput="_bjFmt(this)" onchange="_bjCalc()">
    <span style="font-size:9.5px;color:var(--t3);margin-top:3px">미입력 시 계약금액의 10% 자동 적용</span>
  </div>
  <div class="fg"><label class="fl">계약시작일</label>
    <input class="fi" id="bj-계약시작" type="date" value="${saved.계약시작||''}" onchange="_bjCalc()"></div>
  <div class="fg"><label class="fl">계약종료일</label>
    <input class="fi" id="bj-계약종료" type="date" value="${saved.계약종료||''}" onchange="_bjCalc()"></div>
  <div class="fg"><label class="fl">보증가입일</label>
    <input class="fi" id="bj-보증가입일" type="date" value="${saved.보증가입일||''}"></div>
  <div class="fg"><label class="fl">보증요율(%)</label>
    <input class="fi" id="bj-요율" type="number" step="0.001" value="${saved.요율||'0.243'}" onchange="_bjCalc()"></div>
</div>

<hr class="fhr">

<!-- ③ 자동산출 결과 -->
<div style="font-size:11px;font-weight:700;color:var(--t3);margin-bottom:10px">산출결과 <span style="font-weight:400;font-size:10px">(계약정보 입력 시 자동 계산)</span></div>

<table style="width:100%;border-collapse:collapse;font-size:11.5px;margin-bottom:14px">
  <colgroup><col style="width:160px"><col></colgroup>
  <tbody>
    <tr style="background:#F8FAFC;border:1px solid #E2E8F0">
      <td style="padding:8px 12px;font-weight:600;color:var(--t2);border-right:1px solid #E2E8F0">공사기간</td>
      <td style="padding:8px 12px">
        <span id="bj-r-일" style="font-weight:700;color:var(--t1)">-</span>일
        &nbsp;/&nbsp;
        <span id="bj-r-월" style="font-weight:700;color:var(--t1)">-</span>개월
      </td>
    </tr>
    <tr style="border:1px solid #E2E8F0;border-top:none">
      <td style="padding:8px 12px;font-weight:600;color:var(--t2);border-right:1px solid #E2E8F0">기준금액 (계약금액 - 선급금)</td>
      <td style="padding:8px 12px;font-weight:600;color:#1565C0">
        <span id="bj-r-기준">-</span> 원
      </td>
    </tr>
    <tr style="background:#FFFDE7;border:1px solid #E2E8F0;border-top:none">
      <td style="padding:10px 12px;font-weight:700;color:#E65100;border-right:1px solid #E2E8F0">보증금액</td>
      <td style="padding:10px 12px">
        <span id="bj-r-보증금액" style="font-size:14px;font-weight:800;color:#E65100">-</span> 원
        <div style="font-size:9.5px;color:var(--t3);margin-top:2px">= (기준금액 ÷ 공사개월수) × 4</div>
      </td>
    </tr>
    <tr style="background:#F0FDF4;border:1px solid #E2E8F0;border-top:none">
      <td style="padding:10px 12px;font-weight:700;color:#1B5E20;border-right:1px solid #E2E8F0">보증료 (보험료)</td>
      <td style="padding:10px 12px">
        <span id="bj-r-보증료" style="font-size:14px;font-weight:800;color:#1B5E20">-</span> 원
        <div style="font-size:9.5px;color:var(--t3);margin-top:2px">= 보증금액 × (공사기간일 ÷ 365) × 요율 &nbsp;|&nbsp; 원미만 절사</div>
      </td>
    </tr>
  </tbody>
</table>

<!-- 착공계 첨부 -->
<hr class="fhr">
<div class="fg"><label class="fl">보증서 첨부</label>
  <div class="fup">
    <i class="ico"><svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg></i>
    파일을 끌어다 놓거나 클릭하여 업로드
  </div>
</div>
<div class="fg" style="margin-top:10px"><label class="fl">비고</label>
  <textarea class="fta" id="bj-비고" placeholder="특이사항">${saved.비고||''}</textarea>
</div>

<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
  <button class="btn-ghost" onclick="saveBojeung()">저장</button>
</div>`;

  // 저장된 값으로 결과 재계산
  _bjCalc();
}

// ── 숫자 포맷 입력 ──────────────────────────────────────────────
function _bjFmt(el){
  const raw = el.value.replace(/[^0-9]/g,'');
  el.value  = raw ? Number(raw).toLocaleString('ko-KR') : '';
}

function _bjNum(id){
  return Number(String(document.getElementById(id)?.value||'0').replace(/,/g,'')) || 0;
}

// ── 보증금액/보증료 자동계산 ────────────────────────────────────
function _bjCalc(){
  const 계약금액 = _bjNum('bj-계약금액');
  const 요율     = Number(document.getElementById('bj-요율')?.value || '0') || 0;
  const start    = document.getElementById('bj-계약시작')?.value;
  const end      = document.getElementById('bj-계약종료')?.value;

  // 선급금: 직접 입력 없으면 계약금액의 10%
  let 선급금 = _bjNum('bj-선급금');
  if(!선급금 && 계약금액) 선급금 = Math.round(계약금액 * 0.1);

  const setText = (id, txt) => { const el = document.getElementById(id); if(el) el.textContent = txt; };

  if(!start || !end || !계약금액){
    ['bj-r-일','bj-r-월','bj-r-기준','bj-r-보증금액','bj-r-보증료']
      .forEach(id => setText(id, '-'));
    return;
  }

  const msDay   = 1000 * 60 * 60 * 24;
  const 공사기간일 = Math.round((new Date(end) - new Date(start)) / msDay);
  const 공사개월수 = Math.ceil(공사기간일 * 12 / 365);

  const 기준금액  = 계약금액 - 선급금;
  const 보증금액  = 공사개월수 > 0 ? Math.round(기준금액 / 공사개월수 * 4) : 0;
  const 보증료   = Math.floor(보증금액 * (공사기간일 / 365) * (요율 / 100));

  setText('bj-r-일',      공사기간일.toLocaleString('ko-KR'));
  setText('bj-r-월',      공사개월수.toLocaleString('ko-KR'));
  setText('bj-r-기준',    기준금액.toLocaleString('ko-KR'));
  setText('bj-r-보증금액', 보증금액.toLocaleString('ko-KR'));
  setText('bj-r-보증료',  보증료.toLocaleString('ko-KR'));
}

// ── 저장 ────────────────────────────────────────────────────────
async function saveBojeung(){
  if(!G.curConstId) return;
  const data = {
    보증기관:  document.getElementById('bj-보증기관')?.value  || '',
    발주처:    document.getElementById('bj-발주처')?.value    || '',
    계약금액:  document.getElementById('bj-계약금액')?.value  || '',
    선급금:    document.getElementById('bj-선급금')?.value    || '',
    계약시작:  document.getElementById('bj-계약시작')?.value  || '',
    계약종료:  document.getElementById('bj-계약종료')?.value  || '',
    보증가입일: document.getElementById('bj-보증가입일')?.value || '',
    요율:      document.getElementById('bj-요율')?.value      || '0.243',
    비고:      document.getElementById('bj-비고')?.value      || '',
    // 계산 결과 스냅샷 (참조용)
    결과_보증금액: document.getElementById('bj-r-보증금액')?.textContent || '',
    결과_보증료:   document.getElementById('bj-r-보증료')?.textContent   || ''
  };
  await A.put('/api/mgmt/'+G.curConstId, {key:'대금지급보증', data});
  toast('✅ 대금지급보증 저장 완료');
}

// 관련 법령 내용은 js/app.js 의 TAB_LAW_DB['mg-bojeung']에 정의되어 있음 (공용 openTabLawModal 사용)
