/* ══════════════════════════════════════════
   계약관리
══════════════════════════════════════════ */

let _ctRevision = -1;   // -1=최초, 0=1차변경, 1=2차변경 ...
let _ccUploadedRows = null;  // 계약변경 모달 임시 업로드 (파싱된 행)
let _ccUploadedRaw  = null;  // 계약변경 모달 임시 업로드 (원본 raw rows)
let _ccPrevAmount   = 0;     // 증감액 계산용 이전 계약금액

async function renderContractContent() {
  const el = document.getElementById('mg-contractmgmt');
  const c = G.consts.find(x => x.id === G.curConstId);
  if (!c) { el.innerHTML = '<div style="color:var(--t3);padding:40px;text-align:center">공사를 선택하세요</div>'; return; }

  if (!c.contractData) c.contractData = { company: '', changes: [] };
  _ctRevision = -1;

  // 선급금: 착공 > 선급금신청에서 가져옴
  let advPayment = 0;
  try {
    const mgmtD = await A.g('/api/mgmt/' + G.curConstId);
    advPayment = Number(String(mgmtD?.['선급금신청']?.신청금액 || '').replace(/[^\d]/g, '')) || 0;
  } catch(e) {}

  const changes = c.contractData.changes || [];

  el.innerHTML = `
    <div class="mgmt-ct-ttl">계약관리<button class="btn-lawinfo" onclick="openTabLawModal('mg-contractmgmt')">관련 법령</button></div>
    <div class="tab-bar" style="max-width:260px;margin-bottom:14px" id="ct-tabbar">
      <div class="tab-btn on" data-tab="ct-status">계약현황</div>
      <div class="tab-btn" data-tab="ct-statement">내역서</div>
    </div>
    <div class="tab-content on" id="ct-status">
      ${buildCtStatusHtml(c, changes, advPayment)}
    </div>
    <div class="tab-content" id="ct-statement">
      ${buildCtStatementHtml(c, changes)}
    </div>
  `;

  document.getElementById('ct-tabbar').querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('ct-tabbar').querySelectorAll('.tab-btn').forEach(b => b.classList.remove('on'));
      btn.classList.add('on');
      el.querySelectorAll('.tab-content').forEach(tc => tc.classList.remove('on'));
      document.getElementById(btn.dataset.tab)?.classList.add('on');
    });
  });
}

/* ── 계약현황 탭 ── */
function buildCtStatusHtml(c, changes, advPayment) {
  const cd = c.contractData;
  const baseName   = c.name || '-';
  const basePeriod = (c.startDate && c.endDate) ? `${c.startDate} ~ ${c.endDate}` : '-';
  const baseAmt    = Number(c.totalCost) || 0;
  const company    = cd.company || '-';

  const rows = [{ seq:0, name:baseName, period:basePeriod, amount:baseAmt, company, advance:advPayment, reason:'최초 계약', date:'', diffAmt:0 }];
  changes.forEach((chg, i) => {
    const prev = rows[i];
    rows.push({
      seq: i+1,
      name: `${baseName}(변경${i+1}차)`,
      period: chg.newPeriod || prev.period,
      amount: Number(chg.newAmount) || 0,
      company: prev.company,
      advance: advPayment,
      reason: chg.reason || '',
      date: chg.date || '',
      diffAmt: (Number(chg.newAmount)||0) - (Number(prev.amount)||0)
    });
  });

  const latest = rows[rows.length - 1];

  return `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
      <div>
        <span style="font-size:11px;color:var(--t3)">총 ${changes.length}회 계약변경</span>
        ${changes.length > 0
          ? `<span style="font-size:12px;font-weight:700;color:var(--red);margin-left:10px">현 계약금액 ${f(latest.amount)}원</span>`
          : ''}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn-ghost" style="font-size:11px;padding:5px 12px" onclick="openCtInfoModal()">기본정보 수정</button>
        <button class="btn-red" style="font-size:11px;padding:5px 14px" onclick="openCtChangeModal()">+ 계약변경</button>
      </div>
    </div>

    <div style="overflow-x:auto;margin-bottom:16px">
      <table style="width:100%;border-collapse:collapse;font-size:11px;white-space:nowrap">
        <thead>
          <tr style="background:#37474F;color:#fff;font-weight:600">
            <th style="padding:8px 10px;border:1px solid #546E7A">공사명</th>
            <th style="padding:8px 10px;border:1px solid #546E7A">계약일</th>
            <th style="padding:8px 10px;border:1px solid #546E7A">공사기간</th>
            <th style="padding:8px 10px;border:1px solid #546E7A;text-align:right">계약금액</th>
            <th style="padding:8px 10px;border:1px solid #546E7A;text-align:right">증감액</th>
            <th style="padding:8px 10px;border:1px solid #546E7A">계약업체</th>
            <th style="padding:8px 10px;border:1px solid #546E7A;text-align:right">선급금</th>
            <th style="padding:8px 10px;border:1px solid #546E7A">변경사유</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((row, i) => {
            const isCur = i === rows.length - 1 && changes.length > 0;
            const diffColor = row.diffAmt > 0 ? 'var(--red)' : row.diffAmt < 0 ? 'var(--blue)' : 'var(--t3)';
            return `<tr style="background:${isCur ? '#FFFDF5' : '#fff'};${isCur ? 'font-weight:600' : ''}">
              <td style="padding:8px 10px;border:1px solid var(--cb);color:${isCur ? 'var(--red)' : 'var(--t1)'}">${row.name}</td>
              <td style="padding:8px 10px;border:1px solid var(--cb);color:var(--t3);font-size:10px">${row.date || '-'}</td>
              <td style="padding:8px 10px;border:1px solid var(--cb);color:var(--t2)">${row.period}</td>
              <td style="padding:8px 10px;border:1px solid var(--cb);text-align:right">${row.amount ? f(row.amount)+'원' : '-'}</td>
              <td style="padding:8px 10px;border:1px solid var(--cb);text-align:right;color:${diffColor}">
                ${i === 0 ? '-' : (row.diffAmt > 0 ? '+' : '') + f(row.diffAmt) + '원'}
              </td>
              <td style="padding:8px 10px;border:1px solid var(--cb);color:var(--t2)">${row.company}</td>
              <td style="padding:8px 10px;border:1px solid var(--cb);text-align:right;color:var(--blue)">${row.advance ? f(row.advance)+'원' : '-'}</td>
              <td style="padding:8px 10px;border:1px solid var(--cb);color:var(--t3);font-size:10px">${row.reason}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>

    ${changes.length > 0 ? `
      <div>
        <div style="font-size:11px;font-weight:600;color:var(--t2);margin-bottom:8px">내역서 바로가기</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button onclick="jumpToCtStatement(-1)" style="${_ctRevBtn(false)}">최초 내역서</button>
          ${changes.map((_,i) => `<button onclick="jumpToCtStatement(${i})" style="${_ctRevBtn(false)}">${i+1}차 변경내역서</button>`).join('')}
        </div>
      </div>
    ` : ''}
  `;
}

/* ── 내역서 탭 ── */
function buildCtStatementHtml(c, changes) {
  return `
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px" id="ct-rev-btns">
      <button onclick="selectCtRevision(-1)" data-rev="-1" style="${_ctRevBtn(_ctRevision===-1)}">최초</button>
      ${changes.map((_,i) => `<button onclick="selectCtRevision(${i})" data-rev="${i}" style="${_ctRevBtn(_ctRevision===i)}">${i+1}차변경</button>`).join('')}
    </div>
    <div id="ct-stmt-area">${buildCtStmtTableHtml(c, changes, _ctRevision)}</div>
  `;
}

function _ctRevBtn(active) {
  return `padding:5px 14px;border:1.5px solid ${active?'var(--red)':'var(--cb)'};background:${active?'var(--red)':'#fff'};color:${active?'#fff':'var(--t2)'};border-radius:6px;font-size:10px;font-weight:600;cursor:pointer;transition:.15s`;
}

function getCtRevisionRows(c, changes, rev) {
  if (rev === -1) return G.designs.find(x => x.id === c.fromDesignId)?.summaryRows || [];
  return changes[rev]?.summaryRows || [];
}

function buildCtStmtTableHtml(c, changes, rev) {
  // 변경차수이면서 원본 raw rows가 있을 경우 업로드 양식 그대로 표시
  if (rev >= 0 && changes[rev]?.rawRows?.length > 0) {
    return buildCtStmtRawHtml(c, changes, rev);
  }

  const rows = getCtRevisionRows(c, changes, rev);
  const revLabel = rev === -1 ? '최초' : `${rev+1}차 변경`;

  if (!rows.length) {
    return `
      <div style="text-align:center;padding:40px;color:var(--t3);border:1.5px dashed var(--cb);border-radius:10px">
        <div style="font-size:13px;font-weight:600;margin-bottom:8px">
          ${rev === -1 ? '연결된 설계 내역서가 없습니다' : `${rev+1}차 변경내역서가 없습니다`}
        </div>
        <div style="font-size:11px;margin-bottom:14px;color:var(--t4)">
          ${rev === -1
            ? '공사 등록 시 설계 프로젝트를 연결하면 자동 표시됩니다'
            : '아래 버튼으로 변경내역서 엑셀을 업로드하세요'}
        </div>
        ${rev !== -1 ? `<button class="btn-ghost" style="font-size:11px" onclick="uploadCtChangeStmt(${rev})">변경내역서 엑셀 업로드</button>` : ''}
      </div>`;
  }

  const qtyMap = (rev === -1 && typeof buildQtyCodeMap === 'function') ? buildQtyCodeMap() : {};
  let totMat=0, totLab=0, totExp=0, totAmt=0;

  const calcRow = r => {
    if (rev === -1 && typeof calcSummaryRow === 'function') return calcSummaryRow(r, qtyMap);
    const matA = Number(r.matAmt)||0, labA = Number(r.labAmt)||0, expA = Number(r.expAmt)||0;
    return { matA, labA, expA, totA: Number(r.totAmt)||(matA+labA+expA) };
  };

  // 합계 계산 (헤더행 제외)
  rows.forEach(r => {
    if (String(r.공종||'').match(/^\d+\.?$/)) return;
    const { matA, labA, expA, totA } = calcRow(r);
    totMat+=matA; totLab+=labA; totExp+=expA; totAmt+=totA;
  });

  return `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
      <div style="font-size:12px;font-weight:700;color:var(--t1)">${revLabel} 내역서</div>
      <div style="display:flex;gap:6px">
        ${rev !== -1 ? `<button class="btn-ghost" style="font-size:10px;padding:4px 10px" onclick="uploadCtChangeStmt(${rev})">내역서 재업로드</button>` : ''}
        <button onclick="exportCtStmtExcel(${rev})"
          style="font-size:10px;padding:4px 10px;background:#E8F5E9;color:#2E7D32;border:1px solid #A5D6A7;border-radius:6px;cursor:pointer">
          엑셀 내보내기
        </button>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px;
      background:linear-gradient(135deg,#FFF0F2,#FFF7ED);border:1.5px solid var(--rb);border-radius:10px;padding:12px">
      <div><div style="font-size:9px;color:var(--t3);margin-bottom:3px">재료비</div><div style="font-size:13px;font-weight:700;color:#C62828">${f(totMat)}원</div></div>
      <div><div style="font-size:9px;color:var(--t3);margin-bottom:3px">노무비</div><div style="font-size:13px;font-weight:700;color:#1565C0">${f(totLab)}원</div></div>
      <div><div style="font-size:9px;color:var(--t3);margin-bottom:3px">경비</div><div style="font-size:13px;font-weight:700;color:#2E7D32">${f(totExp)}원</div></div>
      <div><div style="font-size:9px;color:var(--t3);margin-bottom:3px">순공사비 합계</div><div style="font-size:15px;font-weight:700;color:var(--red)">${f(totAmt)}원</div></div>
    </div>

    <div style="overflow-x:auto;max-height:480px;overflow-y:auto;border-radius:8px;border:1px solid var(--cb)">
      <table style="width:100%;border-collapse:collapse;font-size:10px;min-width:880px">
        <thead style="position:sticky;top:0;z-index:1">
          <tr>
            <th style="background:#37474F;color:#fff;border:1px solid #546E7A;padding:6px 8px;width:50px;text-align:center">공종</th>
            <th style="background:#37474F;color:#fff;border:1px solid #546E7A;padding:6px 8px;min-width:150px">명칭</th>
            <th style="background:#37474F;color:#fff;border:1px solid #546E7A;padding:6px 8px;min-width:70px">규격</th>
            <th style="background:#37474F;color:#fff;border:1px solid #546E7A;padding:6px 8px;width:55px;text-align:right">수량</th>
            <th style="background:#37474F;color:#fff;border:1px solid #546E7A;padding:6px 8px;width:35px;text-align:center">단위</th>
            <th style="background:#C62828;color:#fff;border:1px solid #546E7A;padding:6px 8px;width:90px;text-align:right">재료비금액</th>
            <th style="background:#1565C0;color:#fff;border:1px solid #546E7A;padding:6px 8px;width:90px;text-align:right">노무비금액</th>
            <th style="background:#2E7D32;color:#fff;border:1px solid #546E7A;padding:6px 8px;width:90px;text-align:right">경비금액</th>
            <th style="background:#37474F;color:#fff;border:1px solid #546E7A;padding:6px 8px;width:90px;text-align:right">합계금액</th>
            <th style="background:#37474F;color:#fff;border:1px solid #546E7A;padding:6px 8px;width:65px">물량코드</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => {
            const isHeader = String(r.공종||'').match(/^\d+\.?$/) && !r.재료단가 && !r.matAmt;
            if (isHeader) return `<tr style="background:#ECEFF1"><td colspan="10" style="padding:5px 10px;font-weight:700;color:var(--t1);border:1px solid var(--cb)">${r.공종} ${r.명칭||''}</td></tr>`;
            const { matA, labA, expA, totA } = calcRow(r);
            return `<tr style="background:#fff" onmouseover="this.style.background='#F5F5F5'" onmouseout="this.style.background='#fff'">
              <td style="padding:5px 8px;border:1px solid var(--cb);text-align:center;color:var(--t3)">${r.공종||''}</td>
              <td style="padding:5px 8px;border:1px solid var(--cb)">${r.명칭||''}</td>
              <td style="padding:5px 8px;border:1px solid var(--cb);color:var(--t3)">${r.규격||''}</td>
              <td style="padding:5px 8px;border:1px solid var(--cb);text-align:right">${r.수량!=null ? Number(r.수량).toLocaleString() : ''}</td>
              <td style="padding:5px 8px;border:1px solid var(--cb);text-align:center;color:var(--t3)">${r.단위||''}</td>
              <td style="padding:5px 8px;border:1px solid var(--cb);text-align:right;color:#C62828">${matA ? f(matA) : ''}</td>
              <td style="padding:5px 8px;border:1px solid var(--cb);text-align:right;color:#1565C0">${labA ? f(labA) : ''}</td>
              <td style="padding:5px 8px;border:1px solid var(--cb);text-align:right;color:#2E7D32">${expA ? f(expA) : ''}</td>
              <td style="padding:5px 8px;border:1px solid var(--cb);text-align:right;font-weight:600">${totA ? f(totA) : ''}</td>
              <td style="padding:5px 8px;border:1px solid var(--cb);font-size:9px;color:var(--t3)">${r.분류코드||r.qtyCode||''}</td>
            </tr>`;
          }).join('')}
        </tbody>
        <tfoot>
          <tr style="background:#37474F;color:#fff;font-weight:700">
            <td colspan="5" style="padding:7px 10px;border:1px solid #546E7A">합계</td>
            <td style="padding:7px 8px;border:1px solid #546E7A;text-align:right">${f(totMat)}</td>
            <td style="padding:7px 8px;border:1px solid #546E7A;text-align:right">${f(totLab)}</td>
            <td style="padding:7px 8px;border:1px solid #546E7A;text-align:right">${f(totExp)}</td>
            <td style="padding:7px 8px;border:1px solid #546E7A;text-align:right">${f(totAmt)}</td>
            <td style="border:1px solid #546E7A"></td>
          </tr>
        </tfoot>
      </table>
    </div>
  `;
}

/* ── 내역서 revision 선택 ── */
function selectCtRevision(rev) {
  _ctRevision = rev;
  document.querySelectorAll('#ct-rev-btns button').forEach(btn => {
    const btnRev = Number(btn.dataset.rev);
    const active = btnRev === rev;
    btn.style.borderColor = active ? 'var(--red)' : 'var(--cb)';
    btn.style.background  = active ? 'var(--red)' : '#fff';
    btn.style.color       = active ? '#fff' : 'var(--t2)';
  });
  const c = G.consts.find(x => x.id === G.curConstId); if (!c) return;
  const area = document.getElementById('ct-stmt-area');
  if (area) area.innerHTML = buildCtStmtTableHtml(c, c.contractData?.changes||[], rev);
}

function jumpToCtStatement(rev) {
  _ctRevision = rev;
  const bar = document.getElementById('ct-tabbar');
  if (bar) {
    bar.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('on'));
    bar.querySelectorAll('.tab-btn')[1]?.classList.add('on');
  }
  document.getElementById('ct-status')?.classList.remove('on');
  const stmtEl = document.getElementById('ct-statement');
  if (!stmtEl) return;
  stmtEl.classList.add('on');
  const c = G.consts.find(x => x.id === G.curConstId); if (!c) return;
  stmtEl.innerHTML = buildCtStatementHtml(c, c.contractData?.changes||[]);
}

/* ── 계약변경 모달 ── */
function openCtChangeModal() {
  const c = G.consts.find(x => x.id === G.curConstId); if (!c) return;
  const changes = c.contractData?.changes || [];
  const nextSeq = changes.length + 1;
  _ccPrevAmount = changes.length
    ? (Number(changes[changes.length-1].newAmount) || 0)
    : (Number(c.totalCost) || 0);
  document.getElementById('cc-seq-label').textContent = `${nextSeq}차 계약변경`;
  document.getElementById('cc-date').value = new Date().toISOString().slice(0,10);
  document.getElementById('cc-reason').value = '';
  const amtInput = document.getElementById('cc-new-amount');
  amtInput.value = '';
  const diffEl = document.getElementById('cc-diff-amt');
  if (diffEl) diffEl.innerHTML = '';
  amtInput.oninput = () => {
    if (!diffEl) return;
    const newAmt = Number(String(amtInput.value).replace(/[^\d]/g,'')) || 0;
    if (!newAmt) { diffEl.innerHTML = ''; return; }
    const diff = newAmt - _ccPrevAmount;
    const sign = diff >= 0 ? '+' : '';
    const color = diff > 0 ? 'var(--red)' : diff < 0 ? 'var(--blue)' : 'var(--t3)';
    diffEl.innerHTML = `<span style="color:${color};font-weight:600">증감액: ${sign}${f(diff)}원</span><span style="color:var(--t4);font-size:10px;margin-left:6px">(기존 ${f(_ccPrevAmount)}원 대비)</span>`;
  };
  const prevPeriod = changes.length
    ? (changes[changes.length-1].newPeriod || `${c.startDate||''} ~ ${c.endDate||''}`)
    : `${c.startDate||''} ~ ${c.endDate||''}`;
  document.getElementById('cc-new-period').value = prevPeriod;
  document.getElementById('cc-stmt-status').textContent = '미업로드';
  _ccUploadedRows = null;
  _ccUploadedRaw  = null;
  openM('m-contract-change');
}

function uploadCCStmt() {
  if (typeof XLSX === 'undefined') { toast('⚠️ 엑셀 라이브러리가 로드되지 않았습니다'); return; }
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.xlsx,.xls';
  inp.onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const wb = XLSX.read(new Uint8Array(ev.target.result), {type:'array'});
        const ws = wb.Sheets[wb.SheetNames[0]];
        const raw = XLSX.utils.sheet_to_json(ws, {header:1, defval:''});
        _ccUploadedRows = _parseStmtExcel(raw);
        _ccUploadedRaw  = raw;
        const cnt = raw.filter(r => r.some(v => String(v||'').trim())).length - 1;
        document.getElementById('cc-stmt-status').textContent = `✅ ${cnt}행 로드됨`;
        toast(`변경내역서 ${cnt}행 로드 완료`);
      } catch(err) { toast('❌ 파일 오류: ' + err.message); }
    };
    reader.readAsArrayBuffer(file);
  };
  inp.click();
}

function _parseStmtExcel(raw) {
  const header = (raw[0]||[]).map(h => String(h).trim());
  const idx = (...cands) => { for (const c of cands) { const i=header.findIndex(h=>h.includes(c)); if(i>=0) return i; } return -1; };
  const parsed = [];
  raw.slice(1).forEach(row => {
    if (row.every(v => String(v).trim()==='')) return;
    const s = i => i>=0 ? String(row[i]||'').trim() : '';
    const n = i => i>=0 ? (Number(String(row[i]||'').replace(/,/g,''))||0) : 0;
    parsed.push({
      공종: s(idx('공종')), 명칭: s(idx('명칭','품명')), 규격: s(idx('규격')),
      수량: n(idx('수량')), 단위: s(idx('단위')),
      matAmt: n(idx('재료비금액')), labAmt: n(idx('노무비금액')),
      expAmt: n(idx('경비금액')), totAmt: n(idx('합계금액')),
      qtyCode: s(idx('물량코드','코드'))
    });
  });
  return parsed;
}

async function saveCtChange() {
  const c = G.consts.find(x => x.id === G.curConstId); if (!c) return;
  if (!c.contractData) c.contractData = {company:'', changes:[]};
  const date      = document.getElementById('cc-date')?.value || '';
  const reason    = document.getElementById('cc-reason')?.value?.trim() || '';
  const newAmount = Number(String(document.getElementById('cc-new-amount')?.value||'').replace(/[^\d]/g,'')) || 0;
  const newPeriod = document.getElementById('cc-new-period')?.value?.trim() || '';
  if (!reason)    { toast('변경사유를 입력하세요'); return; }
  if (!newAmount) { toast('변경 계약금액을 입력하세요'); return; }
  c.contractData.changes.push({ seq:c.contractData.changes.length+1, date, reason, newAmount, newPeriod, summaryRows:_ccUploadedRows||[], rawRows:_ccUploadedRaw||[] });
  _ccUploadedRows = null;
  _ccUploadedRaw  = null;
  try {
    await A.put('/api/construction/'+c.id, c);
    const seq = c.contractData.changes.length;
    toast(`✅ ${seq}차 계약변경 저장 완료`);
    closeM('m-contract-change');
    _ctRevision = seq - 1;
    renderContractContent();
  } catch(e) { toast('❌ 저장 실패: '+e.message); }
}

/* ── 기본정보 수정 모달 ── */
function openCtInfoModal() {
  const c = G.consts.find(x => x.id === G.curConstId); if (!c) return;
  if (!c.contractData) c.contractData = {company:'', changes:[]};
  document.getElementById('ci-company').value    = c.contractData.company    || '';
  document.getElementById('ci-contractno').value = c.contractData.contractNo || '';
  document.getElementById('ci-issuer').value     = c.contractData.issuer     || '';
  openM('m-contract-info');
}

async function saveCtInfo() {
  const c = G.consts.find(x => x.id === G.curConstId); if (!c) return;
  if (!c.contractData) c.contractData = {company:'', changes:[]};
  c.contractData.company    = document.getElementById('ci-company')?.value?.trim()    || '';
  c.contractData.contractNo = document.getElementById('ci-contractno')?.value?.trim() || '';
  c.contractData.issuer     = document.getElementById('ci-issuer')?.value?.trim()     || '';
  try {
    await A.put('/api/construction/'+c.id, c);
    toast('✅ 기본정보 저장 완료');
    closeM('m-contract-info');
    renderContractContent();
  } catch(e) { toast('❌ 저장 실패'); }
}

/* ── 기존 변경 차수 내역서 업로드 ── */
async function uploadCtChangeStmt(rev) {
  const c = G.consts.find(x => x.id === G.curConstId); if (!c) return;
  const changes = c.contractData?.changes||[]; if (!changes[rev]) return;
  if (typeof XLSX === 'undefined') { toast('⚠️ 엑셀 라이브러리 미로드'); return; }
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.xlsx,.xls';
  inp.onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = async ev => {
      try {
        const wb = XLSX.read(new Uint8Array(ev.target.result), {type:'array'});
        const ws = wb.Sheets[wb.SheetNames[0]];
        const raw = XLSX.utils.sheet_to_json(ws, {header:1, defval:''});
        const parsed = _parseStmtExcel(raw);
        changes[rev].summaryRows = parsed;
        changes[rev].rawRows = raw;
        await A.put('/api/construction/'+c.id, c);
        const cnt = raw.filter(r => r.some(v => String(v||'').trim())).length - 1;
        toast(`✅ ${rev+1}차 변경내역서 ${cnt}행 업로드 완료`);
        const area = document.getElementById('ct-stmt-area');
        if (area) area.innerHTML = buildCtStmtTableHtml(c, changes, rev);
      } catch(err) { toast('❌ 파일 오류: '+err.message); }
    };
    reader.readAsArrayBuffer(file);
  };
  inp.click();
}

/* ── 업로드 원본 양식 그대로 표시 ── */
function buildCtStmtRawHtml(c, changes, rev) {
  const rawRows = changes[rev].rawRows;
  const header = rawRows[0] || [];
  const body = rawRows.slice(1).filter(r => r.some(v => String(v != null ? v : '').trim() !== ''));
  const revLabel = `${rev+1}차 변경`;

  const colHtml = header.map(h =>
    `<th style="background:#37474F;color:#fff;border:1px solid #546E7A;padding:6px 8px;white-space:nowrap">${h != null ? h : ''}</th>`
  ).join('');

  const rowsHtml = body.map(row =>
    `<tr style="background:#fff" onmouseover="this.style.background='#F5F5F5'" onmouseout="this.style.background='#fff'">
      ${header.map((_, i) => `<td style="padding:5px 8px;border:1px solid var(--cb);white-space:nowrap">${row[i] != null ? row[i] : ''}</td>`).join('')}
    </tr>`
  ).join('');

  return `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
      <div style="font-size:12px;font-weight:700;color:var(--t1)">${revLabel} 내역서</div>
      <div style="display:flex;gap:6px">
        <button class="btn-ghost" style="font-size:10px;padding:4px 10px" onclick="uploadCtChangeStmt(${rev})">내역서 재업로드</button>
        <button onclick="downloadCtRawExcel(${rev})"
          style="font-size:10px;padding:4px 10px;background:#E8F5E9;color:#2E7D32;border:1px solid #A5D6A7;border-radius:6px;cursor:pointer">
          ↓ 엑셀 내려받기
        </button>
      </div>
    </div>
    <div style="overflow-x:auto;max-height:520px;overflow-y:auto;border-radius:8px;border:1px solid var(--cb)">
      <table style="width:100%;border-collapse:collapse;font-size:10px">
        <thead style="position:sticky;top:0;z-index:1">
          <tr>${colHtml}</tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
  `;
}

/* ── 업로드 원본 엑셀 내려받기 ── */
function downloadCtRawExcel(rev) {
  if (typeof XLSX === 'undefined') { toast('⚠️ 엑셀 라이브러리 미로드'); return; }
  const c = G.consts.find(x => x.id === G.curConstId); if (!c) return;
  const rawRows = c.contractData?.changes?.[rev]?.rawRows;
  if (!rawRows?.length) { toast('업로드된 내역서가 없습니다'); return; }
  const ws = XLSX.utils.aoa_to_sheet(rawRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `${rev+1}차변경`);
  const ds = new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb, `${c.name}_${rev+1}차변경내역서_${ds}.xlsx`);
  toast('✅ 엑셀 내려받기 완료');
}

/* ── 엑셀 내보내기 ── */
function exportCtStmtExcel(rev) {
  if (typeof XLSX === 'undefined') { toast('⚠️ 엑셀 라이브러리 미로드'); return; }
  const c = G.consts.find(x => x.id === G.curConstId); if (!c) return;
  const changes = c.contractData?.changes||[];
  const rows = getCtRevisionRows(c, changes, rev);
  if (!rows.length) { toast('내역서 데이터가 없습니다'); return; }
  const qtyMap = (rev===-1 && typeof buildQtyCodeMap==='function') ? buildQtyCodeMap() : {};
  const header = ['공종','명칭','규격','수량','단위','재료비금액','노무비금액','경비금액','합계금액','물량코드'];
  const body = rows.map(r => {
    let matA, labA, expA, totA;
    if (rev===-1 && typeof calcSummaryRow==='function') { ({matA,labA,expA,totA}=calcSummaryRow(r,qtyMap)); }
    else { matA=Number(r.matAmt)||0; labA=Number(r.labAmt)||0; expA=Number(r.expAmt)||0; totA=Number(r.totAmt)||(matA+labA+expA); }
    return [r.공종||'', r.명칭||'', r.규격||'', r.수량||'', r.단위||'', matA, labA, expA, totA, r.분류코드||r.qtyCode||''];
  });
  const ws = XLSX.utils.aoa_to_sheet([header, ...body]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, rev===-1 ? '최초내역서' : `${rev+1}차변경`);
  const ds = new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb, `${c.name}_${rev===-1?'최초':rev+1+'차변경'}_${ds}.xlsx`);
  toast('✅ 엑셀 내보내기 완료');
}
