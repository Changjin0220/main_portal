/* ══════════════════════════════════════════
   착공계 접수/승인 — 착공신고서 검토결과
══════════════════════════════════════════ */

const CHAKONG_ITEMS = [
  { no:1,  구분:'착공신고서',
    규정:'공사계약 특수조건 제7조제1항(착공)[별표1]',
    기본검토:'계약내용과 동일 여부' },
  { no:2,  구분:'현장대리인신고서\n(보안각서 포함)',
    규정:'∙ 공사계약 특수조건 제21조(자격기준)\n∙ 건설산업기본법 제40조제1항(건설기술자 배치)\n∙ 건설산업기본법 시행령 제35조 제2항(건설기술자의 현장 배치기준 등)\n  - 공사예정금액 30억원 미만: 해당 직무분야의 중급기술인 이상인 자\n∙ 공사계약 일반조건 제23조(비밀준수의무)',
    기본검토:'기술자 등급 적정 여부\n- 현장대리인:\n- 제출여부:' },
  { no:3,  구분:'본사, 현장조직표',
    규정:'공사계약 특수조건 제20조(현장조직의 구성)제2항',
    기본검토:'필수: 현장대리인, 현장기술관리자' },
  { no:4,  구분:'예정공정표',
    규정:'공사계약 일반조건 제2조제1항(계약자의 역무수행)',
    기본검토:'제출 여부:' },
  { no:5,  구분:'동원장비계획표',
    규정:'공사계약 특수조건 제7조제1항(착공)[별표1]',
    기본검토:'제출 여부:' },
  { no:6,  구분:'동원인원계획표',
    규정:'공사계약 특수조건 제7조제1항(착공)[별표1]',
    기본검토:'제출 여부:' },
  { no:7,  구분:'건설기술인\n경력/자격 증빙서류',
    규정:'공사계약 특수조건 제7조제1항(착공)[별표1]',
    기본검토:'제출 여부:' },
  { no:8,  구분:'자재 수급계획',
    규정:'공사계약 특수조건 제7조제1항(착공)[별표1]',
    기본검토:'제출 여부:' },
  { no:9,  구분:'공종별 시공계획',
    규정:'공사계약 특수조건 제7조제1항(착공)[별표1]',
    기본검토:'제출 여부:' },
  { no:10, 구분:'안전관리계획서\n(안전관리자 선임 포함)',
    규정:'∙ 산업안전보건법 시행령 제16조(안전관리자의 선임 등)[별표3]\n  - 총 공사비가 50억원 이상 120억원 미만(토목 150억원 미만)인 공사\n  - 안전관리자 1명 이상 배치',
    기본검토:'안전관리자 선임 여부:\n- 총 공사비:' },
  { no:11, 구분:'품질관리계획서\n(품질관리자 선임 포함)',
    규정:'∙ 공사계약 특수조건 제20조(현장조직의 구성)\n∙ 건설기술진흥법 시행규칙 제50조(품질시험 및 검사의 실시)[별표5]\n  - 초급 품질관리 대상공사\n  - 시행령 제89조 제3항에 따라 품질시험계획을 수립해야 하는 건설공사로서 중급품질관리 대상 공사가 아닌 건설공사\n  - 초급기술인 1인 이상 배치\n∙ 공사계약 일반조건 제23조(비밀준수의무)',
    기본검토:'품질관리자 선임 여부:\n- 품질관리자:\n- 제출여부:' },
  { no:12, 구분:'환경관리계획서',
    규정:'∙ 건설기술진흥법 제66조(건설공사의 환경관리)\n∙ 공사계약 특수조건 제44조(환경관리)',
    기본검토:'환경관리계획 수립 여부:' },
  { no:13, 구분:'가설물 설치계획서',
    규정:'∙ 건설기술진흥법 제101조의2제1항 각 가설구조물을 사용하는 건설공사\n  - 높이가 2미터 이상인 흙막이 지보공',
    기본검토:'가설물 설치계획 제출 여부:' },
  { no:14, 구분:'착공 전 현장사진',
    규정:'공사계약 일반조건 제7조제1항(착공)[별표1]',
    기본검토:'제출여부:' },
  { no:15, 구분:'보험증서 및 보증증서',
    규정:'공사계약 특수조건 제55조(손해보험)',
    기본검토:'제출여부:' }
];

// 검토결과 셀렉트 색상
function _ckColor(v){
  return v==='적정'?'#1B5E20': v==='해당없음'?'#1565C0': v==='부적정'?'#B71C1C':'#6B7280';
}

async function renderChakongContent(){
  const ct = document.getElementById('mg-chakong');
  const c  = G.consts.find(x => x.id === G.curConstId);
  if(!c){ ct.innerHTML='<div style="color:var(--t3);padding:20px">공사를 선택하세요</div>'; return; }

  let saved = {};
  try{ const d = await A.g('/api/mgmt/'+G.curConstId); saved = d['착공계접수승인'] || {}; }catch(e){}

  const review      = Array.isArray(saved.review) ? saved.review : [];
  const finalResult = saved.최종결과 || '';
  const badgeCls    = finalResult==='승인' ? 'done' : finalResult==='반려' ? 'rej' : 'pend';
  const badgeTxt    = finalResult || '처리중';

  const rowsHtml = CHAKONG_ITEMS.map((item, i) => {
    const r   = review[i] || {};
    const res = r.검토결과 || '';
    const bg  = i%2===0 ? '#FAFAFA' : '#fff';
    return `<tr style="background:${bg};border-bottom:1px solid #E5E7EB">
      <td style="text-align:center;font-weight:700;padding:5px 4px;vertical-align:top">${item.no}</td>
      <td style="white-space:pre-line;padding:5px 6px;font-weight:600;font-size:10.5px;vertical-align:top;line-height:1.5">${item.구분}</td>
      <td style="white-space:pre-line;padding:5px 6px;font-size:10px;color:#374151;line-height:1.6;vertical-align:top">${item.규정}</td>
      <td style="padding:4px;vertical-align:top">
        <textarea id="ck-내용-${i}" rows="3"
          style="width:100%;border:1px solid #D1D5DB;border-radius:4px;padding:4px 6px;font-size:10.5px;resize:vertical;font-family:inherit;line-height:1.5;background:#fff;box-sizing:border-box"
          placeholder="${item.기본검토}">${r.검토내용||''}</textarea>
      </td>
      <td style="padding:4px;text-align:center;vertical-align:top">
        <select id="ck-결과-${i}"
          style="width:66px;padding:5px 3px;border:1px solid #D1D5DB;border-radius:4px;font-size:10.5px;font-weight:700;color:${_ckColor(res)};background:#fff;cursor:pointer"
          onchange="this.style.color=_ckColor(this.value)">
          <option value="">-</option>
          <option value="적정"    ${res==='적정'   ?'selected':''}>적정</option>
          <option value="해당없음" ${res==='해당없음'?'selected':''}>해당없음</option>
          <option value="부적정"  ${res==='부적정' ?'selected':''}>부적정</option>
        </select>
      </td>
    </tr>`;
  }).join('');

  ct.innerHTML = `
<div class="mgmt-ct-ttl">착공계 접수/승인
  <span class="sbadge ${badgeCls}">${badgeTxt}</span>
  <button class="btn-lawinfo" onclick="openTabLawModal('mg-chakong')">관련 법령</button>
</div>

<div class="fg2">
  <div class="fg"><label class="fl">착공일</label>
    <input class="fi" type="date" id="mf-착공일" value="${saved.착공일||''}"></div>
  <div class="fg"><label class="fl">공사 종료 예정일</label>
    <input class="fi" type="date" id="mf-종료예정일" value="${saved.종료예정일||''}"></div>
  <div class="fg"><label class="fl">시공사</label>
    <input class="fi" type="text" id="mf-시공사" value="${saved.시공사||''}" placeholder="시공사명"></div>
  <div class="fg"><label class="fl">현장 대리인</label>
    <input class="fi" type="text" id="mf-현장대리인" value="${saved.현장대리인||''}" placeholder="성명"></div>
  <div class="fg"><label class="fl">계약금액(원)</label>
    <input class="fi" type="text" id="mf-계약금액" value="${saved.계약금액||''}" placeholder="0"></div>
  <div class="fg"><label class="fl">안전관리자</label>
    <input class="fi" type="text" id="mf-안전관리자" value="${saved.안전관리자||''}" placeholder="성명"></div>
</div>

<hr class="fhr">
<div class="fg"><label class="fl">착공계 첨부</label>
  <div class="fup">
    <i class="ico"><svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg></i>
    파일을 끌어다 놓거나 클릭하여 업로드
  </div>
</div>

<hr class="fhr" style="margin-top:20px">
<div style="font-size:13px;font-weight:700;color:var(--t1);margin-bottom:10px">착공신고서 검토결과</div>

<div style="overflow-x:auto">
  <table style="width:100%;border-collapse:collapse;font-size:11px;table-layout:fixed">
    <colgroup>
      <col style="width:34px">
      <col style="width:108px">
      <col style="width:255px">
      <col style="width:auto">
      <col style="width:72px">
    </colgroup>
    <thead>
      <tr style="background:#E8ECF0;border-bottom:2px solid #B0BEC5">
        <th style="padding:7px 4px;text-align:center;font-size:10.5px;font-weight:700;color:#1A237E">No</th>
        <th style="padding:7px 6px;text-align:center;font-size:10.5px;font-weight:700;color:#1A237E">구분</th>
        <th style="padding:7px 6px;text-align:left;font-size:10.5px;font-weight:700;color:#1A237E">관련규정</th>
        <th style="padding:7px 6px;text-align:left;font-size:10.5px;font-weight:700;color:#1A237E">검토내용</th>
        <th style="padding:7px 4px;text-align:center;font-size:10.5px;font-weight:700;color:#1A237E">검토결과</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</div>

<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;flex-wrap:wrap">
  <button class="btn-ghost" onclick="saveChakongReview()">저장</button>
  <button style="padding:7px 18px;border-radius:var(--rs);background:#1B5E20;color:#fff;font-size:11px;font-weight:700;border:none;cursor:pointer"
    onclick="approveChakong('승인')">✓ 승인</button>
  <button class="btn-red" onclick="approveChakong('반려')">✕ 반려</button>
</div>`;
}

function _collectChakongData(){
  const data = {};
  ['착공일','종료예정일','시공사','현장대리인','계약금액','안전관리자'].forEach(id => {
    const el = document.getElementById('mf-'+id);
    if(el) data[id] = el.value;
  });
  data.review = CHAKONG_ITEMS.map((_,i) => ({
    검토내용: (document.getElementById('ck-내용-'+i)||{}).value || '',
    검토결과: (document.getElementById('ck-결과-'+i)||{}).value || ''
  }));
  return data;
}

async function saveChakongReview(){
  if(!G.curConstId) return;
  const data = _collectChakongData();
  try{
    const d = await A.g('/api/mgmt/'+G.curConstId);
    data.최종결과 = (d['착공계접수승인']||{}).최종결과 || '';
  }catch(e){}
  await A.put('/api/mgmt/'+G.curConstId, {key:'착공계접수승인', data});
  toast('✅ 착공계 검토 저장 완료');
}

async function approveChakong(result){
  if(!G.curConstId) return;
  if(!confirm(`착공을 [${result}] 처리하시겠습니까?`)) return;
  const data = _collectChakongData();
  data.최종결과 = result;
  await A.put('/api/mgmt/'+G.curConstId, {key:'착공계접수승인', data});
  toast(result==='승인' ? '✅ 착공 승인 완료' : '❌ 착공 반려 처리');
  renderChakongContent();
}
