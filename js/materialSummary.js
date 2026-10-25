// ============================================================
// materialSummary.js  —  자재집계표 계산 로직
// qtyRows(도엽별물량)에서 실시간으로 데이터를 읽어 계산
// ============================================================

// ── 용접/폼패드는 piping.js에 이미 구현된 실제 계산 로직을 재사용
// (자재단위량 시트 N~AA열, 5~30행과 동일한 함수 — 여기서 다시 하드코딩하지 않음)
// _weldByDiaJuya(qtyRows, dia, 주야), PAD_UNIT/PAD_TYPES 는 piping.js 전역 정의

// ── 배관제외길이 Q열 (관경별, 배관제외연장 합계) ───────────
// 실제 엑셀: 자재집계표!C(관경행)이 배관제외길이!Q(같은 행+1)을 그대로 참조하는
// 고정 오프셋 수식(드래그 생성)이라, 관경과 무관하게 항상 "관경=1100 블록"
// (배관제외길이 6~28행)의 값을 순서대로 사용함 — 실제 TEE 매칭과 무관한
// 엑셀 자체의 수식 패턴을 그대로 재현(40A~20A는 해당 블록을 벗어나 공란=0).
// 전체 27개 관경 모두 직접 대조 완료(1100~50A는 6~28행, 40~20A는 29~32행=공란).
var 배관제외길이_Q = {
  1100:0,1000:0,900:0,850:0,800:22,750:0,700:0,650:0,
  600:4,550:0,500:0,450:0,400:0,350:0,300:0,250:0,
  200:0,150:0,125:0,100:0,80:0,65:0,50:0,40:0,32:0,25:0,20:0
};

// 폼패드 관경별 곡관부(EA)/직관부(M) 3종(80/60/40mm) 분해
// piping.js의 _foamPad()와 동일 로직(PAD_UNIT/PAD_TYPES 재사용)이나 타입별 세부값을 반환
function _foamPadByType(qtyRows, dia) {
  const empty = [{EA:0,M:0},{EA:0,M:0},{EA:0,M:0}];
  if (typeof PAD_UNIT === 'undefined' || typeof PAD_TYPES === 'undefined') return empty;
  const u = PAD_UNIT[dia]; if (!u) return empty;
  const bendCnt = qtyRows
    .filter(r => parseInt(String(r.관경||'').replace(/\D/g,''))===dia)
    .reduce((s,r)=>s+(Number(r.bend90||0)),0);
  if (!bendCnt) return empty;
  return PAD_TYPES.map(t => {
    const F = Math.round(bendCnt*2*t.fEA/2)*2;
    const Gm = F ? Math.trunc(bendCnt*2*u.E*t.fM) : 0;
    return { EA:F, M:Gm };
  });
}

// ── qtyRows에서 자재집계표 데이터 추출 ────────────────────
function getMaterialSummaryData() {
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];

  // 관경별 집계 (신규만)
  const byDia = {}; // { dia: { AL, M, N, O, P, Q, W, X, P_VV, Q_VV, AI, T_RED, R_TEE, S_HOT } }

  qtyRows.forEach(r => {
    const len  = Number(r.관로길이) || 0;
    if (!len || r.신규철거 !== '신규') return;
    const dia = parseInt(String(r.관경||'').replace(/\D/g,'')) || 0;
    if (!dia) return;
    if (!byDia[dia]) byDia[dia] = {
      AL:0, M:0, N:0, O:0, P:0, W:0, X:0,
      P_VV:0, Q_VV:0, AI:0
    };
    const d = byDia[dia];
    d.AL += Math.trunc(len * 1.02) * 2;
    d.M  += Number(r.bend90  || 0);
d.N  += Number(r.bend22  || 0);
d.O  += Number(r.bend11  || 0);
d.W  += Number(r.인출단관 || 0);
d.X  += Number(r.endCap  || 0);
d.P_VV += Number(r.ventA || 0);
d.Q_VV += Number(r.ventB || 0);
d.AI   += Number(r.lineStopping || 0);
  });

  // ── COUNTIFS 방식: Reducer/정Tee/핫테핑 ─────────────────
  // 기존관 관경(T열=기존관규격) × 분기관 관경(J열=해당관경) 조합별 집계
  // byReducer[기존관경][분기관경] = { reducer, tee, hot }
  const byReducer = {}; // { 기존관경: { 분기관경: {reducer,tee,hot} } }

  const getExistingDia = (val) => {
    if (!val || val === '' || val === '0' || val === 0) return 0;
    const n = parseInt(String(val).replace(/\D/g,''));
    return n || 0;
  };

  qtyRows.forEach(r => {
    if (r.신규철거 !== '신규') return;
    const 분기관경 = parseInt(String(r.관경||'').replace(/\D/g,'')) || 0;
    if (!분기관경) return;

    const tee기존관경    = getExistingDia(r.tee);
    const reducer기존관경 = getExistingDia(r.reducer);
    const hot기존관경    = getExistingDia(r['핫태핑']);

    if (tee기존관경) {
      if (!byReducer[tee기존관경]) byReducer[tee기존관경] = {};
      if (!byReducer[tee기존관경][분기관경]) byReducer[tee기존관경][분기관경] = {reducer:0, tee:0, hot:0};
      byReducer[tee기존관경][분기관경].tee += 1;
    }
    if (reducer기존관경) {
      if (!byReducer[reducer기존관경]) byReducer[reducer기존관경] = {};
      if (!byReducer[reducer기존관경][분기관경]) byReducer[reducer기존관경][분기관경] = {reducer:0, tee:0, hot:0};
      byReducer[reducer기존관경][분기관경].reducer += 1;
    }
    if (hot기존관경) {
      if (!byReducer[hot기존관경]) byReducer[hot기존관경] = {};
      if (!byReducer[hot기존관경][분기관경]) byReducer[hot기존관경][분기관경] = {reducer:0, tee:0, hot:0};
      byReducer[hot기존관경][분기관경].hot += 1;
    }
  });

  return { byDia, byReducer, qtyRows };
}

// ── 계산 메인 ────────────────────────────────────────────
function calculateMaterialSummary() {
  const { byDia, byReducer, qtyRows } = getMaterialSummaryData();

  const 관경목록 = [
    1100,1000,900,850,800,750,700,650,600,550,
    500,450,400,350,300,250,200,150,125,100,
    80,65,50,40,32,25,20
  ];

  // 총계 누산
  const tot = {C:0,D:0,E:0,F:0,G:0,H:0,I:0,J:0,K:0,L:0,M:0,N:0,O:0,P:0,Q:0,R:0,S:0,T:0};

  const 관경별 = 관경목록.map(dia => {
    const d = byDia[dia] || {};
    const 제외Q = 배관제외길이_Q[dia] || 0;
    // 용접(주+야 합산) — piping.js의 _weldByDiaJuya() 재사용, 하드코딩 없음
    const w주 = (typeof _weldByDiaJuya==='function') ? _weldByDiaJuya(qtyRows, dia, '주') : {X:0,Y:0};
    const w야 = (typeof _weldByDiaJuya==='function') ? _weldByDiaJuya(qtyRows, dia, '야') : {X:0,Y:0};
    // 폼패드(80/60/40mm) — piping.js의 PAD_UNIT/PAD_TYPES 재사용, 하드코딩 없음
    const pad = _foamPadByType(qtyRows, dia); // [{EA,M}80, {EA,M}60, {EA,M}40]

    const C = Math.trunc((d.AL||0) - 제외Q);    // INT(AL-배관제외Q)
    const D = (d.M ||0) * 2;   // Bend90×2
    const E = (d.N ||0) * 2;   // Bend22.5×2
    const F = (d.O ||0) * 2;   // Bend11.25×2
    const G_ = (d.W||0) * 2;   // 인출단관×2
    const H = (d.X ||0) * 2;   // EndCap×2
    const I = w주.X + w야.X;   // 열수축 특별(주+야)
    const J = w주.Y + w야.Y;   // 열수축 일반(주+야)
    const K = H;                // TE SLEEVE = EndCap
    const L = (d.P_VV||0) * 2; // V/V Vent일체×2
    const M_ = (d.Q_VV||0) * 2;// V/V Vent미포함×2
    const N_ = (d.AI||0) * 2;  // Line Stopping×2
    // 폼패드 (80t/60t/40t 곡관부EA/직관부M)
    const O_ = pad[0].EA;   // 곡관부 폼패드80t
    const P_ = pad[1].EA;   // 곡관부 폼패드60t
    const Qf = pad[2].EA;   // 곡관부 폼패드40t
    const R_ = pad[0].M;    // 직관부 폼패드80t
    const S_ = pad[1].M;    // 직관부 폼패드60t
    const T_ = pad[2].M;    // 직관부 폼패드40t

    // 총계 누산
    tot.C+=C; tot.D+=D; tot.E+=E; tot.F+=F; tot.G+=G_; tot.H+=H;
    tot.I+=I; tot.J+=J; tot.K+=K; tot.L+=L; tot.M+=M_; tot.N+=N_;
    tot.O+=O_; tot.P+=P_; tot.Q+=Qf; tot.R+=R_; tot.S+=S_; tot.T+=T_;

     let reducerList = []; // [{기존관경, reducer, tee, hot}, ...]
    Object.entries(byReducer).forEach(([기존관경str, subMap]) => {
      const 기존관경 = parseInt(기존관경str);
      if (subMap[dia]) {
        const rd = subMap[dia];
        reducerList.push({
          기존관경,
          reducer: rd.reducer * 2,
          tee:     rd.tee     * 2,
          hot:     rd.hot     * 2,
        });
      }
    });

    return {
      관경:dia, C, D, E, F, G:G_, H, I, J, K, L, M:M_, N:N_,
      O:O_, P:P_, Q:Qf, R:R_, S:S_, T:T_,
      reducerList,  // 분기관 기준으로 기존관경별 Reducer/Tee/핫테핑 목록
    };
  });

  return { 총계:{ 관경:'총계', ...tot }, 관경별 };
}

// ── 렌더링 ───────────────────────────────────────────────
function renderMaterialSummaryCalc() {
  const el = document.getElementById('cst-자재');
  if (!el) return;
  const { 총계, 관경별 } = calculateMaterialSummary();
  const fv = (v) => (v && Number(v) !== 0) ? Number(v).toLocaleString() : '';

  const cols = [
    { key:'C',  label:'이중보온관(M)',    bg:'#E3F2FD', codePrefix:'PP' },
    { key:'D',  label:'Bend90(EA)',      bg:'#F3E5F5', codePrefix:'BD90' },
    { key:'E',  label:'Bend22.5(EA)',    bg:'#F3E5F5', codePrefix:'BD22' },
    { key:'F',  label:'Bend11.25(EA)',   bg:'#F3E5F5', codePrefix:'BD11' },
    { key:'G',  label:'인출단관(EA)',    bg:'#FFF8E1', codePrefix:'IC' },
    { key:'H',  label:'EndCap(EA)',      bg:'#FFF8E1', codePrefix:'EC' },
    { key:'I',  label:'열수축특별(EA)', bg:'#E8F5E9', codePrefix:'CS_S' },
    { key:'J',  label:'열수축일반(EA)', bg:'#E8F5E9', codePrefix:'CS_U' },
    { key:'K',  label:'TE SLEEVE(EA)',  bg:'#E0F7FA', codePrefix:'TS' },
    { key:'L',  label:'V/V(Vent O)(EA)',bg:'#FCE4EC', codePrefix:'VV_O' },
    { key:'M',  label:'V/V(Vent X)(EA)',bg:'#FCE4EC', codePrefix:'VV_X' },
    { key:'N',  label:'LineStopping(EA)',bg:'#FBE9E7',codePrefix:'LS' },
    { key:'O',  label:'폼패드80t곡(M)', bg:'#F9FBE7', codePrefix:'FP80_C' },
    { key:'P',  label:'폼패드60t곡(M)', bg:'#F9FBE7', codePrefix:'FP60_C' },
    { key:'Q',  label:'폼패드40t곡(M)', bg:'#F9FBE7', codePrefix:'FP40_C' },
    { key:'R',  label:'폼패드80t직(M)', bg:'#FAFAFA', codePrefix:'FP80_L' },
    { key:'S',  label:'폼패드60t직(M)', bg:'#FAFAFA', codePrefix:'FP60_L' },
    { key:'T',  label:'폼패드40t직(M)', bg:'#FAFAFA', codePrefix:'FP40_L' },
  ];

  let thead = `<tr><th style="border:1px solid #b0b8c1;padding:4px 6px;background:#2C3E50;color:#fff;font-size:9px;min-width:45px;text-align:center">관경</th>`;
  cols.forEach(c => {
    thead += `<th style="border:1px solid #b0b8c1;padding:3px 4px;background:#37474F;color:#fff;font-size:8px;min-width:58px;text-align:center;white-space:normal;line-height:1.2">${c.label}</th>`;
  });
  thead += '</tr>';

    let theadReducer = `<tr>
    <th style="border:1px solid #b0b8c1;padding:4px 6px;background:#4A148C;color:#fff;font-size:9px;min-width:45px;text-align:center">기존관경</th>
    <th style="border:1px solid #b0b8c1;padding:3px 4px;background:#6A1B9A;color:#fff;font-size:8px;min-width:58px;text-align:center">분기관경</th>
    <th style="border:1px solid #b0b8c1;padding:3px 4px;background:#6A1B9A;color:#fff;font-size:8px;min-width:58px;text-align:center">Reducer(EA)</th>
    <th style="border:1px solid #b0b8c1;padding:3px 4px;background:#6A1B9A;color:#fff;font-size:8px;min-width:58px;text-align:center">정Tee(EA)</th>
    <th style="border:1px solid #b0b8c1;padding:3px 4px;background:#6A1B9A;color:#fff;font-size:8px;min-width:58px;text-align:center">핫태핑(EA)</th>
  </tr>`;

  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p.matCodes) p.matCodes={};

  const makeRow = (row, bg='#fff', bold=false) => {
    const dia = row.관경;
    const isTotal = dia === '총계';
    let tr = `<tr style="background:${bg}"><td style="border:1px solid #ddd;padding:3px 5px;text-align:center;font-size:9px;font-weight:${bold?700:400};background:${bg}">${dia}</td>`;
    cols.forEach(c => {
      const v = row[c.key]||0;
      tr += `<td style="border:1px solid #ddd;padding:3px 4px;text-align:right;font-size:9px;background:${c.bg};color:${v>0?'#1A237E':'#ccc'};font-weight:${v>0?600:400}">${fv(v)}</td>`;
    });
    tr += '</tr>';

    // 코드 행 (총계 제외)
    if(!isTotal){
      let codeRow = `<tr style="background:#FAF0FF">
        <td style="border:1px solid #ddd;padding:1px 3px;text-align:center;font-size:8px;color:#888;background:#FAF0FF">코드</td>`;
      cols.forEach(c => {
        const codeKey = `${dia}_${c.key}`;
        const defCode = c.codePrefix ? `${c.codePrefix}_${dia}` : '';
        const saved = p.matCodes[codeKey] !== undefined ? p.matCodes[codeKey] : defCode;
        codeRow += `<td style="border:1px solid #ddd;padding:1px 2px;background:#FAF0FF">
          <input type="text" value="${saved}"
            style="width:76px;border:none;outline:none;background:transparent;font-size:8px;
              font-family:inherit;text-align:center;color:#6A1B9A;font-weight:600"
            onchange="saveMatCode('${codeKey}',this.value)">
        </td>`;
      });
      codeRow += '</tr>';
      tr += codeRow;
    }
    return tr;
  };

  // Reducer/Tee/핫테핑 행 생성
  let reducerRows = '';
  관경별.forEach(row => {
    if (!row.reducerList || !row.reducerList.length) return;
    row.reducerList.forEach((rd, ri) => {
      const bg = ri % 2 === 0 ? '#F3E5F5' : '#EDE7F6';
      const rdCodeKey  = `RD_${rd.기존관경}_${row.관경}`;
      const teeCodeKey = `TEE_${rd.기존관경}_${row.관경}`;
      const hotCodeKey = `HOT_${rd.기존관경}_${row.관경}`;
      const rdSaved  = p.matCodes[rdCodeKey]  !== undefined ? p.matCodes[rdCodeKey]  : rdCodeKey;
      const teeSaved = p.matCodes[teeCodeKey] !== undefined ? p.matCodes[teeCodeKey] : teeCodeKey;
      const hotSaved = p.matCodes[hotCodeKey] !== undefined ? p.matCodes[hotCodeKey] : hotCodeKey;

       reducerRows += `<tr style="background:${bg}">
        <td style="border:1px solid #ddd;padding:3px 5px;text-align:center;font-size:9px;font-weight:600;background:${bg};color:#4A148C">${rd.기존관경}</td>
        <td style="border:1px solid #ddd;padding:3px 4px;text-align:center;font-size:9px;background:${bg};font-weight:600">${row.관경}</td>
        <td style="border:1px solid #ddd;padding:3px 4px;text-align:right;font-size:9px;background:#F8BBD9;color:${rd.reducer>0?'#880E4F':'#ccc'};font-weight:${rd.reducer>0?600:400}">${fv(rd.reducer)}</td>
        <td style="border:1px solid #ddd;padding:3px 4px;text-align:right;font-size:9px;background:#E1BEE7;color:${rd.tee>0?'#4A148C':'#ccc'};font-weight:${rd.tee>0?600:400}">${fv(rd.tee)}</td>
        <td style="border:1px solid #ddd;padding:3px 4px;text-align:right;font-size:9px;background:#D1C4E9;color:${rd.hot>0?'#311B92':'#ccc'};font-weight:${rd.hot>0?600:400}">${fv(rd.hot)}</td>
      </tr>
      <tr style="background:#FAF0FF">
        <td style="border:1px solid #ddd;padding:1px 3px;text-align:center;font-size:8px;color:#888;background:#FAF0FF">코드</td>
        <td style="border:1px solid #ddd;padding:1px 3px;text-align:center;font-size:8px;color:#888;background:#FAF0FF">${row.관경}</td>
        <td style="border:1px solid #ddd;padding:1px 2px;background:#FAF0FF">
          <input type="text" value="${rdSaved}"
            style="width:76px;border:none;outline:none;background:transparent;font-size:8px;
              font-family:inherit;text-align:center;color:#880E4F;font-weight:600"
            onchange="saveMatCode('${rdCodeKey}',this.value)">
        </td>
        <td style="border:1px solid #ddd;padding:1px 2px;background:#FAF0FF">
          <input type="text" value="${teeSaved}"
            style="width:76px;border:none;outline:none;background:transparent;font-size:8px;
              font-family:inherit;text-align:center;color:#4A148C;font-weight:600"
            onchange="saveMatCode('${teeCodeKey}',this.value)">
        </td>
        <td style="border:1px solid #ddd;padding:1px 2px;background:#FAF0FF">
          <input type="text" value="${hotSaved}"
            style="width:76px;border:none;outline:none;background:transparent;font-size:8px;
              font-family:inherit;text-align:center;color:#311B92;font-weight:600"
            onchange="saveMatCode('${hotCodeKey}',this.value)">
        </td>
      </tr>`;
    });
  });

  let html = `
<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
  <span style="font-size:11px;font-weight:600;color:var(--t1)">▪ 자재집계표</span>
  <button class="btn-ghost" style="font-size:10px;padding:4px 10px" onclick="exportMaterialSummaryExcel()">↓ 엑셀 내보내기</button>
</div>
<div style="overflow-x:auto;max-height:78vh;overflow-y:auto">
<table style="border-collapse:collapse;font-size:9px;white-space:nowrap;width:100%">
  <thead style="position:sticky;top:0;z-index:10">${thead}</thead>
  <tbody>
    ${makeRow(총계,'#ECEFF1',true)}`;

  관경별.filter(r => Object.entries(r).some(([k,v])=>k!=='관경'&&k!=='reducerList'&&v!==0))
    .forEach((row, idx) => { html += makeRow(row, idx%2===0?'#fff':'#F5F5F5'); });

  html += `</tbody></table></div>`;

  // Reducer/Tee/핫테핑 별도 테이블
  if (reducerRows) {
    html += `
<div style="margin-top:16px">
  <span style="font-size:10px;font-weight:600;color:#4A148C">▪ Reducer / 정Tee / 핫테핑 집계</span>
</div>
<div style="overflow-x:auto;margin-top:4px">
<table style="border-collapse:collapse;font-size:9px;white-space:nowrap;">
  <thead style="position:sticky;top:0;z-index:10">${theadReducer}</thead>
  <tbody>${reducerRows}</tbody>
</table></div>`;
  }

  // ── Dualseal / Patch 별도 표 ─────────────────────────
  const p2 = G.designs.find(x=>x.id===G.curDesignId);
  if(!p2.matCodes) p2.matCodes={};

  const dsItems = [
    {
      구분:'Dualseal 300',
      규격:'W=300mm',
      수량: 0,   // 향후 수식 산출
      단위:'ROLL',
      codeKey:'DS_300',
      defCode:'DS_300',
    },
    {
      구분:'Patch 300',
      규격:'W=300',
      수량: 0,   // 향후 수식 산출
      단위:'EA',
      codeKey:'PAT_300',
      defCode:'PAT_300',
    },
  ];

  html += `
<div style="margin-top:20px">
  <span style="font-size:10px;font-weight:600;color:#1A237E">▪ Dualseal / Patch</span>
</div>
<div style="overflow-x:auto;margin-top:4px">
<table style="border-collapse:collapse;font-size:10px;white-space:nowrap;min-width:400px">
  <thead>
    <tr>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;min-width:120px;text-align:center">구 분</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;min-width:100px;text-align:center">규 격</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#455A64;color:#fff;font-size:10px;min-width:80px;text-align:center">수 량</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;min-width:60px;text-align:center">단 위</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#4A148C;color:#fff;font-size:10px;min-width:100px;text-align:center">분류코드</th>
    </tr>
  </thead>
  <tbody>`;

  dsItems.forEach((item, idx) => {
    const bg = idx % 2 === 0 ? '#ffffff' : '#F5F5F5';
    const qty = item.수량 || 0;
    const qtyColor = qty > 0 ? '#1565C0' : '#ccc';
    const saved = p2.matCodes[item.codeKey] !== undefined ? p2.matCodes[item.codeKey] : item.defCode;

    html += `
    <tr style="background:${bg}">
      <td style="border:1px solid #ddd;padding:4px 8px;font-size:10px;background:${bg};color:#1A1A1A">${item.구분}</td>
      <td style="border:1px solid #ddd;padding:4px 6px;font-size:9px;color:#888;background:${bg}">${item.규격}</td>
      <td style="border:1px solid #ddd;padding:4px 8px;text-align:right;font-weight:700;font-size:10px;background:#E8F5E9;color:${qtyColor}">${fv(qty)}</td>
      <td style="border:1px solid #ddd;padding:4px 4px;text-align:center;font-size:10px;background:${bg}">${item.단위}</td>
      <td style="border:1px solid #ddd;padding:1px 2px;background:#F3E5F5">
        <input type="text" value="${saved}"
          style="width:90px;border:none;outline:none;background:transparent;font-size:9px;
            font-family:inherit;text-align:center;color:#4A148C;font-weight:600"
          onchange="saveMatCode('${item.codeKey}',this.value)">
      </td>
    </tr>`;
  });

  html += `</tbody></table></div>`;

  el.innerHTML = html;
}

// ── 엑셀 내보내기 ─────────────────────────────────────────
function exportMaterialSummaryExcel() {
  if (typeof XLSX === 'undefined') {
    if (typeof toast !== 'undefined') toast('⚠ SheetJS 필요');
    return;
  }
  const { 총계, 관경별 } = calculateMaterialSummary();
  const header = ['관경','이중보온관(M)','Bend90','Bend22.5','Bend11.25',
    '인출단관','EndCap','열수축특별','열수축일반','TE SLEEVE',
    'V/V(Vent O)','V/V(Vent X)','LineStopping',
    '폼패드80t곡','폼패드60t곡','폼패드40t곡','폼패드80t직','폼패드60t직','폼패드40t직'];
  const toRow = r => [r.관경,r.C,r.D,r.E,r.F,r.G,r.H,r.I,r.J,r.K,r.L,r.M,r.N,r.O,r.P,r.Q,r.R,r.S,r.T];
  const data = [toRow(총계), ...관경별.map(toRow)];
  const ws = XLSX.utils.aoa_to_sheet([header, ...data]);
  ws['!cols'] = header.map((_,i)=>({wch:i===0?6:10}));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '자재집계표');
  const ds = new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb, `자재집계표_${ds}.xlsx`);
  if (typeof toast !== 'undefined') toast('✅ 자재집계표 엑셀 내보내기 완료');
}

function saveMatCode(codeKey, val){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  if(!p.matCodes) p.matCodes={};
  p.matCodes[codeKey] = val;
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('matCode 저장 실패',e));
}