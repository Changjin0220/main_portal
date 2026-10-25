// ============================================================
// piping.js  —  배관합계 계산 로직
// qtyRows(도엽별물량)에서 실시간으로 데이터를 읽어 계산
// ============================================================

// ── 용접 계산 (자재단위량 시트 N~AA열 수식 그대로 구현) ────
// N/S(일반용접) = Σ(용접개소 AK)*2 + Σ(TEE기존관 매칭 행수)*2 + Σ(핫테핑기존관 매칭 행수)*2
// AK(용접개소)는 calc-earth.js의 earthCalcWeldCnt(row)와 동일 공식(자재단위량 시트에서 검증 완료)
function _weldByDiaJuya(qtyRows, dia, 주야) {
  let ak2 = 0, teeCnt = 0, hotCnt = 0, jichu2 = 0;
  qtyRows.forEach(r => {
    if ((r.주야||'주') !== 주야) return;
    const rDia = parseInt(String(r.관경||'').replace(/\D/g,'')) || 0;
    if (rDia === dia) {
      ak2 += (typeof earthCalcWeldCnt==='function' ? earthCalcWeldCnt(r) : 0) * 2;
      jichu2 += (Number(r['추가용접개소']||r.추가용접||0)) * 2;
    }
    const teeDia = parseInt(String(r.tee||'').replace(/\D/g,'')) || 0;
    if (teeDia === dia) teeCnt += 1;
    const hotDia = parseInt(String(r.핫태핑||'').replace(/\D/g,'')) || 0;
    if (hotDia === dia) hotCnt += 1;
  });
  const N = ak2 + teeCnt*2 + hotCnt*2; // 일반용접(합, miter 포함 전)
  const O = jichu2;                     // 추가용접
  const P = (N>0 && Math.round(N*0.2/2)*2 < 2) ? 2 : Math.round(N*0.2/2)*2; // Miter
  const Q = N - P;                      // 일반용접(miter 제외)
  const R = Q + O + P;                  // 용접합계
  const X = Math.ceil(R*0.1);           // 특별(10%, 열수축)
  const Y = R - X;                      // 일반(90%, 열수축)
  return { N, O, P, Q, R, X, Y };
}

// ── 폼패드(Foam Pad) 계산 — 자재단위량 시트 5~30행 수식 그대로 구현 ──
// Bend90개소 기준, 80mm(5%)/60mm(20~25%)/40mm(75~70%) 세 종류로 분배
const PAD_UNIT = {
  1100:{D:2,E:14}, 1000:{D:2,E:14}, 900:{D:2,E:14}, 850:{D:2,E:14}, 800:{D:2,E:14},
  750:{D:2,E:14},  700:{D:2,E:14},  650:{D:2,E:12}, 600:{D:2,E:12}, 550:{D:2,E:12},
  500:{D:2,E:10},  450:{D:2,E:10},  400:{D:2,E:10}, 350:{D:2,E:8},  300:{D:2,E:8},
  250:{D:2,E:8},   200:{D:2,E:8},   150:{D:1,E:10}, 125:{D:1,E:8},  100:{D:1,E:8},
   80:{D:1,E:6},    65:{D:1,E:6},    50:{D:1,E:6},   40:{D:1,E:6},   32:{D:1,E:4}, 25:{D:1,E:4},
};
const PAD_TYPES = [ // [수량계수, 직관계수]
  { fEA:0.05, fM:0.05 }, // 80mm
  { fEA:0.20, fM:0.25 }, // 60mm
  { fEA:0.75, fM:0.70 }, // 40mm
];
function _foamPad(qtyRows, dia, 주야) {
  const u = PAD_UNIT[dia]; if (!u) return 0;
  const bendCnt = qtyRows
    .filter(r => (parseInt(String(r.관경||'').replace(/\D/g,''))===dia) && ((r.주야||'주')===주야))
    .reduce((s,r)=>s+(Number(r.bend90||0)),0);
  if (!bendCnt) return 0;
  let total = 0;
  PAD_TYPES.forEach(t => {
    const F = Math.round(bendCnt*2*t.fEA/2)*2;             // 곡관부(EA)
    const Gm = F ? Math.trunc(bendCnt*2*u.E*t.fM) : 0;      // 직관부(M)
    total += u.D*F + Gm;                                    // 설치길이(M)
  });
  return total;
}
// AL열 = INT(관로길이 * 1.02) * 2 (2% 할증 후 2배, 왕복)
// AK열 = 용접개소 (자동계산)
function getPipingDataFromQtyRows() {
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];

  // 관경별 집계
  const 부설주 = {};  // AL열 주간 신규 합산
  const 부설야 = {};  // AL열 야간 신규 합산
  const 철거주 = {};  // AL열 주간 철거 합산
  const 철거야 = {};  // AL열 야간 철거 합산
  // EndCap: X열(주간), Y열(야간) → 도엽별물량 X=End Cap개소, Y=보온관절단개소
  const EndCap주 = {};
  const EndCap야 = {};
  const 절단주 = {};
  const 절단야 = {};

  qtyRows.forEach(r => {
    const len  = Number(r.관로길이) || 0;
    if (!len) return;
    const dia  = parseInt(String(r.관경||'').replace(/\D/g,'')) || 0;
    if (!dia) return;
    const 주야 = r.주야 || '주';
    const 신규 = r.신규철거 === '신규';
    const 철거 = r.신규철거 === '철거';

    // AL = INT(관로길이 * 1.02) * 2
    const AL = Math.trunc(len * 1.02) * 2;

    if (신규) {
      if (주야 === '주') 부설주[dia] = (부설주[dia]||0) + AL;
      else               부설야[dia] = (부설야[dia]||0) + AL;
    } else if (철거) {
      if (주야 === '주') 철거주[dia] = (철거주[dia]||0) + AL;
      else               철거야[dia] = (철거야[dia]||0) + AL;
    }

    // EndCap(X열, 설치보온용) / 보온관절단(Y열, 절단용) — 서로 다른 컬럼
    const ecap = Number(r.endCap || 0);
    const jeoldan = Number(r.보온관 || 0);
    if (신규 && (ecap || jeoldan)) {
      if (주야 === '주') { EndCap주[dia] = (EndCap주[dia]||0) + ecap; 절단주[dia] = (절단주[dia]||0) + jeoldan; }
      else               { EndCap야[dia] = (EndCap야[dia]||0) + ecap; 절단야[dia] = (절단야[dia]||0) + jeoldan; }
    }
  });

  return { 부설주, 부설야, 철거주, 철거야, EndCap주, EndCap야, 절단주, 절단야, qtyRows };
}

// ── 계산 메인 ────────────────────────────────────────────
function calculatePiping() {
  const { 부설주, 부설야, 철거주, 철거야, EndCap주, EndCap야, 절단주, 절단야, qtyRows }
    = getPipingDataFromQtyRows();

  const 관경목록 = [
    1100,1000,900,850,800,750,700,650,600,550,
    500,450,400,350,300,250,200,150,125,100,
    80,65,50,40,32,25,20
  ];

  // 총계 누산
  let totC=0,totD=0,totE=0,totF=0,totG=0,totH=0;
  let totI=0,totJ=0,totK=0,totL=0,totM=0,totN=0;
  let totO=0,totP=0,totQ=0,totS=0,totT=0,totU=0,totV=0,totW=0,totX=0;

  const byDia = [];

  관경목록.forEach(dia => {
    const C = Math.ceil(부설주[dia]||0);  // ROUNDUP
    const D = Math.ceil(부설야[dia]||0);
    const U = 철거주[dia]||0;
    const V = 철거야[dia]||0;

    // 용접 — 자재단위량 N~AA열 수식을 qtyRows에서 직접 계산 (하드코딩 표 아님)
    const w주 = _weldByDiaJuya(qtyRows, dia, '주');
    const w야 = _weldByDiaJuya(qtyRows, dia, '야');
    const E_v = w주.Q + w주.O;   // 일반용접(주, miter 제외) + 추가용접(주) — 배관합계!E=자재단위량!Q+O
    const F_v = w야.Q + w야.O;   // 일반용접(야, miter 제외) + 추가용접(야) — 배관합계!F=자재단위량!T+V
    const G_v = w주.P;   // Miter 주
    const H_v = w야.P;   // Miter 야
    const I_v = w주.X;   // 특별(열수축, 주, 10%)
    const J_v = w야.X;   // 특별(열수축, 야, 10%)
    const K_v = w주.Y;   // 일반(열수축, 주, 90%)
    const L_v = w야.Y;   // 일반(열수축, 야, 90%)

    // 폼패드 — Bend90개소 기반 실제 산식
    const M_v = _foamPad(qtyRows, dia, '주');
    const N_v = _foamPad(qtyRows, dia, '야');

    // EndCap (도엽별물량 X열 주야)
    const O_v = (EndCap주[dia]||0) * 2;  // SUMIFS(X, 관경, 주간)*2
    const P_v = (EndCap야[dia]||0) * 2;

    // 이중보온관 운반비 — 배관합계!Q = ROUND((자재집계표!C + 배관제외길이!Q)*(1+AN),0)
    // 자재집계표!C가 이미 배관제외길이!Q를 뺀 값이라 서로 상쇄되어 실질적으로
    // SUM(AL)*(1+요율)과 거의 동일함(배관제외길이 부분 생략 근사)
    // 요율(AN): 관경 구간별 — 400A이상 1%, 350~125A 2%, 100A이하 3%
    const markupRate = dia >= 400 ? 0.01 : (dia >= 125 ? 0.02 : 0.03);
    const AL합 = qtyRows
      .filter(r => parseInt(String(r.관경||'').replace(/\D/g,''))===dia)
      .reduce((s,r)=>s + Math.trunc((Number(r.관로길이)||0)*1.02)*2, 0);
    const Q_v = Math.round(AL합 * (1 + markupRate));

    // 절단(보온관절단개소 Y열 기준, TEE기존관 매칭 시 *4 가산) — 배관합계!S/T
    const teeCnt주 = qtyRows.filter(r => parseInt(String(r.tee||'').replace(/\D/g,''))===dia && (r.주야||'주')==='주').length;
    const teeCnt야 = qtyRows.filter(r => parseInt(String(r.tee||'').replace(/\D/g,''))===dia && (r.주야||'주')==='야').length;
    const W_v     = (절단주[dia]||0)*2 + teeCnt주*4; // 절단 주간
    const CUT_Y_v = (절단야[dia]||0)*2 + teeCnt야*4; // 절단 야간

    byDia.push({
      관경: dia,
      C:C, D:D, E:E_v, F:F_v, G:G_v, H:H_v,
      I:I_v, J:J_v, K:K_v, L:L_v, M:M_v, N:N_v,
      O:O_v, P:P_v, Q:Q_v, W:W_v, CUT_Y:CUT_Y_v, U:U, V:V,
    });
    // 총계 누산
    totC+=C; totD+=D; totE+=E_v; totF+=F_v; totG+=G_v; totH+=H_v;
    totI+=I_v; totJ+=J_v; totK+=K_v; totL+=L_v; totM+=M_v; totN+=N_v;
     totO+=O_v; totP+=P_v; totQ+=Q_v; totW+=W_v; totX+=CUT_Y_v; totU+=U; totV+=V;
  });  // ← forEach 닫기

  const 총계 = {
    관경:'총계',
    C:totC, D:totD, E:totE, F:totF, G:totG, H:totH,
    I:totI, J:totJ, K:totK, L:totL, M:totM, N:totN,
    O:totO, P:totP, Q:totQ, W:totW, CUT_Y:totX, U:totU, V:totV,
  };
  return { 총계, 관경별: byDia };
}

// ── 렌더링 ───────────────────────────────────────────────
function renderPipingCalc() {
  const el = document.getElementById('cst-배관');
  if (!el) return;
  const { 총계, 관경별 } = calculatePiping();
  const fv = (v) => (v && Number(v) !== 0) ? Number(v).toLocaleString() : '';

  const cols = [
  { key:'C', label:'부설 주', sub:'주', grp:'이중보온관 부설', grpSpan:2, bg:'#E3F2FD', codePrefix:'BGBS_S' },
  { key:'D', label:'부설 야', sub:'야', bg:'#E3F2FD', codePrefix:'BGBS_M' },
  { key:'E', label:'용접일반 주', sub:'주', grp:'용접 일반', grpSpan:2, bg:'#F3E5F5', codePrefix:'WD_S' },
  { key:'F', label:'용접일반 야', sub:'야', bg:'#F3E5F5', codePrefix:'WD_M' },
  { key:'G', label:'Miter 주', sub:'주', grp:'Miter 용접', grpSpan:2, bg:'#FFF8E1', codePrefix:'MWD_S' },
  { key:'H', label:'Miter 야', sub:'야', bg:'#FFF8E1', codePrefix:'MWD_M' },
  { key:'I', label:'특별 주', sub:'주', grp:'열수축 특별', grpSpan:2, bg:'#E8F5E9', codePrefix:'CS_S_S' },
  { key:'J', label:'특별 야', sub:'야', bg:'#E8F5E9', codePrefix:'CS_S_M' },
  { key:'K', label:'일반 주', sub:'주', grp:'열수축 일반', grpSpan:2, bg:'#E8F5E9', codePrefix:'CS_U_S' },
  { key:'L', label:'일반 야', sub:'야', bg:'#E8F5E9', codePrefix:'CS_U_M' },
  { key:'M', label:'폼패드 주', sub:'주', grp:'폼패드 설치', grpSpan:2, bg:'#FBE9E7', codePrefix:'FP_S' },
  { key:'N', label:'폼패드 야', sub:'야', bg:'#FBE9E7', codePrefix:'FP_M' },
  { key:'O', label:'EndCap 주', sub:'주', grp:'End Cap', grpSpan:2, bg:'#E0F7FA', codePrefix:'EC_S' },
  { key:'P', label:'EndCap 야', sub:'야', bg:'#E0F7FA', codePrefix:'EC_M' },
  { key:'Q', label:'이중보온관', sub:'주', grp:'이중보온관 운반', grpSpan:1, bg:'#F9FBE7', codePrefix:'PM_S' },
  { key:'W', label:'절단 주', sub:'주', grp:'이중보온관 절단', grpSpan:2, bg:'#EDE7F6', codePrefix:'PC_S' },
  { key:'CUT_Y', label:'절단 야', sub:'야', bg:'#EDE7F6', codePrefix:'PC_M' },
  { key:'U', label:'운반 주', sub:'주', grp:'철거운반', grpSpan:2, bg:'#FCE4EC', codePrefix:'CM_S' },
  { key:'V', label:'운반 야', sub:'야', bg:'#FCE4EC', codePrefix:'CM_M' },
];

  // 헤더 1행: 그룹
  let grpRow = `<tr><th rowspan="2" style="border:1px solid #b0b8c1;padding:4px 6px;background:#2C3E50;color:#fff;font-size:9px;min-width:50px">관경</th>`;
  let usedGrp = new Set();
  cols.forEach(c => {
    if (c.grp && !usedGrp.has(c.grp)) {
      grpRow += `<th colspan="${c.grpSpan}" style="border:1px solid #b0b8c1;padding:3px 4px;background:#37474F;color:#fff;font-size:9px;text-align:center">${c.grp}</th>`;
      usedGrp.add(c.grp);
    }
  });
  grpRow += '</tr>';

  // 헤더 2행: 주/야
  let subRow = '<tr>';
  cols.forEach(c => {
    const isYard = c.sub === '야';
    subRow += `<th style="border:1px solid #b0b8c1;padding:3px 4px;background:${isYard?'#546E7A':'#455A64'};color:#fff;font-size:9px;min-width:48px;text-align:center">${c.sub}</th>`;
  });
  subRow += '</tr>';

  const tdStyle = (bg, v) => {
    const qty = Number(v)||0;
    const color = qty > 0 ? '#1A237E' : '#ccc';
    return `<td style="border:1px solid #ddd;padding:3px 5px;text-align:right;font-size:9px;background:${bg};color:${color};font-weight:${qty>0?'600':'400'}">${fv(v)}</td>`;
  };

  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p.pipCodes) p.pipCodes={};

  const makeRow = (row, bg='#fff', bold=false) => {
    const dia = row.관경;
    const isTotal = dia === '총계';
    let tr = `<tr style="background:${bg}">
      <td style="border:1px solid #ddd;padding:3px 5px;text-align:center;font-size:10px;font-weight:${bold?'700':'400'};background:${bg}">${dia}</td>`;
    cols.forEach(c => { tr += tdStyle(c.bg, row[c.key]); });
    tr += '</tr>';

    // 코드 행 (총계 행은 제외)
    if(!isTotal){
      let codeRow = `<tr style="background:#FAF0FF">
        <td style="border:1px solid #ddd;padding:1px 3px;text-align:center;font-size:8px;color:#888;background:#FAF0FF">코드</td>`;
      cols.forEach(c => {
        const codeKey = `${dia}_${c.key}`;
        const defCode = c.codePrefix ? `${c.codePrefix}_${dia}` : '';
        const saved = p.pipCodes[codeKey] !== undefined ? p.pipCodes[codeKey] : defCode;
        codeRow += `<td style="border:1px solid #ddd;padding:1px 2px;background:#FAF0FF">
          <input type="text" value="${saved}"
            style="width:80px;border:none;outline:none;background:transparent;font-size:8px;
              font-family:inherit;text-align:center;color:#6A1B9A;font-weight:600"
            onchange="savePipCode('${codeKey}',this.value)">
        </td>`;
      });
      codeRow += '</tr>';
      tr += codeRow;
    }
    return tr;
  };

  let html = `
<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
  <span style="font-size:11px;font-weight:600;color:var(--t1)">▪ 배관합계</span>
  <button class="btn-ghost" style="font-size:10px;padding:4px 10px" onclick="exportPipingExcel()">↓ 엑셀 내보내기</button>
</div>
<div style="overflow-x:auto;max-height:78vh;overflow-y:auto">
<table style="border-collapse:collapse;font-size:9px;white-space:nowrap;width:100%">
  <thead style="position:sticky;top:0;z-index:10">
    ${grpRow}${subRow}
  </thead>
  <tbody>
    ${makeRow(총계, '#ECEFF1', true)}`;

  관경별.filter(r => Object.entries(r).some(([k,v]) => k !== '관경' && v !== 0))
    .forEach((row, idx) => {
      html += makeRow(row, idx%2===0?'#ffffff':'#F5F5F5');
    });

  html += `</tbody></table></div>`;

  // ── 전기예열 별도 표 ─────────────────────────────────
  const pEH = G.designs.find(x=>x.id===G.curDesignId);
  if(!pEH.pipCodes) pEH.pipCodes={};

  // ── 전기예열 / 경고테이프 수량 계산 ──────────────────
  const pQty = G.designs.find(x=>x.id===G.curDesignId);
  const qtyRows = (pQty && pQty.qtyRows) ? pQty.qtyRows : [];

  // 경고테이프: 전체 관로길이 합계 * 2
  const totalLen = qtyRows.reduce((s, r) => s + (Number(r.관로길이)||0), 0);
  const WNTP_qty = totalLen * 2;

  // 전기예열: 관경별 전기예열 합계
  let eh750=0, eh500=0, eh200=0; // Hr용 (×8)
  let ehs750=0, ehs200=0;        // 개소용

  qtyRows.forEach(r => {
    const dia = parseInt(String(r.관경||'').replace(/\D/g,'')) || 0;
    const eh  = Number(r.전기예열) || 0;
    if (!eh || !dia) return;

    if (dia >= 550 && dia <= 750) {
      eh750  += eh;
      ehs750 += eh;
    } else if (dia >= 250 && dia < 550) {
      eh500  += eh;
      ehs750 += eh;
    } else if (dia <= 200) {
      eh200  += eh;
      ehs200 += eh;
    }
  });

  const ehItems = [
    { 구분:'전기예열',           규격:'750A~550A',    수량:eh750*8,  단위:'Hr',   codeKey:'EH_750',  defCode:'EH_750'  },
    { 구분:'전기예열',           규격:'500A~250A',    수량:eh500*8,  단위:'Hr',   codeKey:'EH_500',  defCode:'EH_500'  },
    { 구분:'전기예열',           규격:'200A이하',     수량:eh200*8,  단위:'Hr',   codeKey:'EH_200',  defCode:'EH_200'  },
    { 구분:'전기예열 설치/철거', 규격:'750A~250A',    수량:ehs750,   단위:'개소', codeKey:'EHS_750', defCode:'EHS_750' },
    { 구분:'전기예열 설치/철거', 규격:'200A이하',     수량:ehs200,   단위:'개소', codeKey:'EHS_200', defCode:'EHS_200' },
    { 구분:'경고테이프',         규격:'WARNING TAPE', 수량:WNTP_qty, 단위:'M',    codeKey:'WNTP',    defCode:'WNTP'    },
  ];

  html += `
<div style="margin-top:20px">
  <span style="font-size:10px;font-weight:600;color:#1A237E">&#9642; 전기예열 / 경고테이프</span>
</div>
<div style="overflow-x:auto;margin-top:4px">
<table style="border-collapse:collapse;font-size:10px;white-space:nowrap;min-width:400px">
  <thead>
    <tr>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;min-width:140px;text-align:center">구 분</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;min-width:100px;text-align:center">규 격</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#455A64;color:#fff;font-size:10px;min-width:80px;text-align:center">수 량</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;min-width:60px;text-align:center">단 위</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#4A148C;color:#fff;font-size:10px;min-width:100px;text-align:center">분류코드</th>
    </tr>
  </thead>
  <tbody>`;

  ehItems.forEach(function(item, idx) {
    var bg = idx % 2 === 0 ? '#ffffff' : '#F5F5F5';
    var qty = item.수량 || 0;
    var qtyColor = qty > 0 ? '#1565C0' : '#ccc';
    var saved = pEH.pipCodes[item.codeKey] !== undefined ? pEH.pipCodes[item.codeKey] : item.defCode;

    html += '<tr style="background:' + bg + '">'
      + '<td style="border:1px solid #ddd;padding:4px 8px;font-size:10px;background:' + bg + ';color:#1A1A1A">' + item.구분 + '</td>'
      + '<td style="border:1px solid #ddd;padding:4px 6px;font-size:9px;color:#888;background:' + bg + '">' + item.규격 + '</td>'
      + '<td style="border:1px solid #ddd;padding:4px 8px;text-align:right;font-weight:700;font-size:10px;background:#E8F5E9;color:' + qtyColor + '">' + fv(qty) + '</td>'
      + '<td style="border:1px solid #ddd;padding:4px 4px;text-align:center;font-size:10px;background:' + bg + '">' + item.단위 + '</td>'
      + '<td style="border:1px solid #ddd;padding:1px 2px;background:#F3E5F5">'
      + '<input type="text" value="' + saved + '"'
      + ' style="width:90px;border:none;outline:none;background:transparent;font-size:9px;font-family:inherit;text-align:center;color:#4A148C;font-weight:600"'
      + ' onchange="savePipCode(\'' + item.codeKey + '\',this.value)">'
      + '</td>'
      + '</tr>';
  });

  html += '</tbody></table></div>';

  el.innerHTML = html;
}

// ── 엑셀 내보내기 ─────────────────────────────────────────
function exportPipingExcel() {
  if (typeof XLSX === 'undefined') {
    if (typeof toast !== 'undefined') toast('⚠ SheetJS 필요');
    return;
  }
  const { 총계, 관경별 } = calculatePiping();
  const header = ['관경','부설주','부설야','용접일반주','용접일반야','Miter주','Miter야',
    '특별용접주','특별용접야','열수축주','열수축야','폼패드설치주','폼패드설치야',
    'EndCap주','EndCap야','이중보온관운반','이중보온관절단주','이중보온관절단야','철거운반주','철거운반야'];
  const toRow = r => [r.관경,r.C,r.D,r.E,r.F,r.G,r.H,r.I,r.J,r.K,r.L,r.M,r.N,r.O,r.P,r.Q,r.W,r.CUT_Y,r.U,r.V];
  const data = [toRow(총계), ...관경별.map(toRow)];
  const ws = XLSX.utils.aoa_to_sheet([header, ...data]);
  ws['!cols'] = header.map((_,i) => ({ wch: i===0?8:10 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '배관합계');
  const ds = new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb, `배관합계_${ds}.xlsx`);
  if (typeof toast !== 'undefined') toast('✅ 배관합계 엑셀 내보내기 완료');
}

function savePipCode(codeKey, val){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  if(!p.pipCodes) p.pipCodes={};
  p.pipCodes[codeKey] = val;
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('pipCode 저장 실패',e));
}