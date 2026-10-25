// ============================================================
// pavement.js  —  포장합계 계산 로직
// ============================================================

const ri  = (v) => Math.trunc(v);
const sub = (...vals) => Math.round(vals.reduce((a, x) => a + (x||0), 0));

// 포장 복구폭: 대도로/중도로/콘크리트는 '기울기=0' 표 기준 = 바닥폭(G)+0.4
// 투수콘/보도는 기울기가 있는 자체 표(N, 터파기폭)+0.4를 씀 — 확인됨(AI 단위표와 정확히 일치)
function _pavWidth(pipe, ground){
  const n = (typeof _pipeNum === 'function') ? _pipeNum(pipe) : (parseInt(String(pipe).replace(/\D/g,''))||0);
  if (ground==='투수콘' || ground==='보도') {
    const u = (typeof calcUnitPojang === 'function') ? calcUnitPojang(n, ground) : null;
    return u ? Math.round((u.N + 0.4)*100)/100 : 0;
  }
  const L = (typeof _getL === 'function') ? _getL(n) : 0;
  return L ? Math.round((L + 0.4)*100)/100 : 0;
}

// 보조기층(AO)/동상방지층(AP) 전용 단위폭 — _pavWidth와 다른 별도 물리 상수(참고파일에서 추출)
// 대도로/중도로는 동일 테이블, 콘크리트는 보조기층만 있고 동상방지층 없음(AP 없음)
const SUBBASE_AO = { // 보조기층 단위폭 (대도로/중도로 공용)
  1100:1.36,1000:1.28,900:1.2,850:1.2,800:1.12,750:1.08,700:1.04,650:0.96,
  600:0.92,550:0.84,500:0.84,450:0.78,400:0.7,350:0.66,300:0.62,250:0.43,
  200:0.38,150:0.34,125:0.31,100:0.3,80:0.26,65:0.24,50:0.24,40:0.21,32:0.21,25:0.2,20:0.2,
};
const SUBBASE_AP = { // 동상방지층 단위폭 (대도로/중도로 공용)
  1100:1.32,1000:1.24,900:1.17,850:1.17,800:1.09,750:1.05,700:1.01,650:0.93,
  600:0.89,550:0.82,500:0.82,450:0.76,400:0.69,350:0.64,300:0.6,250:0.56,
  200:0.49,150:0.44,125:0.4,100:0.39,80:0.33,65:0.32,50:0.31,40:0.28,32:0.28,25:0.26,20:0.26,
};
const SUBBASE_AO_CONC = { // 콘크리트구간 보조기층 단위폭
  1100:0.68,1000:0.64,900:0.6,850:0.6,800:0.56,750:0.54,700:0.52,650:0.48,
  600:0.46,550:0.42,500:0.42,450:0.39,400:0.35,350:0.33,300:0.31,250:0.29,
  200:0.25,150:0.23,125:0.21,100:0.2,80:0.17,65:0.16,50:0.16,40:0.14,32:0.14,25:0.13,20:0.13,
};

const DEMOLISH_AC_DAERO = { // 아스팔트포장철거 단위량(대도로)
  1100:0.79,1000:0.75,900:0.71,850:0.71,800:0.67,750:0.65,700:0.63,650:0.58,
  600:0.56,550:0.52,500:0.52,450:0.49,400:0.45,350:0.43,300:0.4,250:0.38,
  200:0.35,150:0.32,125:0.3,100:0.29,80:0.26,65:0.25,50:0.25,40:0.23,32:0.23,25:0.22,20:0.22,
};
const DEMOLISH_AC_JUNGDO = { // 아스팔트포장철거 단위량(중도로, 콘크리트포장철거도 동일값 사용)
  1100:0.76,1000:0.72,900:0.68,850:0.68,800:0.64,750:0.62,700:0.6,650:0.56,
  600:0.54,550:0.5,500:0.5,450:0.47,400:0.43,350:0.41,300:0.39,250:0.37,
  200:0.33,150:0.31,125:0.29,100:0.28,80:0.25,65:0.24,50:0.24,40:0.22,32:0.22,25:0.21,20:0.21,
};
const DEMOLISH_AC_TUSUKON = { // 투수콘포장철거 단위량
  1100:0.41,1000:0.39,900:0.37,850:0.37,800:0.35,750:0.34,700:0.34,650:0.31,
  600:0.31,550:0.29,500:0.29,450:0.27,400:0.26,350:0.25,300:0.24,250:0.18,
  200:0.17,150:0.16,125:0.15,100:0.14,80:0.13,65:0.13,50:0.13,40:0.12,32:0.12,25:0.12,20:0.12,
};

const SANDLAY_TUSUKON = { // 투수콘구간 모래깔기 단위량(AO)
  1100:0.16,1000:0.15,900:0.14,850:0.14,800:0.13,750:0.13,700:0.13,650:0.12,
  600:0.11,550:0.11,500:0.11,450:0.1,400:0.09,350:0.09,300:0.08,250:0.06,
  200:0.05,150:0.05,125:0.05,100:0.04,80:0.04,65:0.04,50:0.04,40:0.03,32:0.03,25:0.03,20:0.03,
};
const SANDLAY_BODO = { // 보도구간 모래깔기 단위량(AO)
  1100:0.54,1000:0.51,900:0.48,850:0.48,800:0.46,750:0.45,700:0.43,650:0.4,
  600:0.39,550:0.37,500:0.37,450:0.35,400:0.32,350:0.31,300:0.29,250:0.21,
  200:0.19,150:0.18,125:0.17,100:0.16,80:0.15,65:0.14,50:0.14,40:0.13,32:0.13,25:0.13,20:0.13,
};

const CRUSHED_TUSUKON = { // 투수콘구간 쇄석기층 단위량(AN)
  1100:0.54,1000:0.51,900:0.49,850:0.49,800:0.46,750:0.45,700:0.43,650:0.4,
  600:0.39,550:0.37,500:0.37,450:0.35,400:0.32,350:0.31,300:0.3,250:0.22,
  200:0.19,150:0.18,125:0.17,100:0.16,80:0.15,65:0.14,50:0.14,40:0.13,32:0.13,25:0.13,20:0.13,
};

function getPavementDataFromQtyRows() {
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];

  const sn    = {};
  const sc    = {};
  const ex_sn = {};
  const ex_sc = {};

  const 포장목록   = ['대도로','중도로','콘크리트','보도','투수콘'];
  const 비포장목록 = ['토사','녹지','하천','하천횡단','암'];

  qtyRows.forEach(r => {
    const len  = Number(r.관로길이) || 0;
    const 보도 = Number(r.보도길이) || 0;
    const 신규 = r.신규철거 === '신규';
    const 구간 = r.구간상태 || '';
    const 주야 = r.주야 || '주';
    if (!len && !보도) return;

    // 보도길이는 구간상태와 무관하게 '보도' 자체 블록(보도블럭 등)에도 별도로 더해짐
    // (엑셀 B320=SUMIFS(K,H='보도',...)+SUMIFS(L열,관경/주야/신규철거만 필터, 구간상태 무관)-SUMIFS(AM,H='보도',...))
    if (보도 > 0) {
      const tB = 신규 ? sn : sc;
      if (!tB['보도']) tB['보도'] = { 주:0, 야:0, 보도주:0, 보도야:0, 주적:0, 야적:0, 토류벽중층주:0, 주적95:0, 야적95:0, 주보조:0, 야보조:0, 주동상:0, 야동상:0 };
      const diaBodo = (typeof _pipeNum === 'function') ? _pipeNum(r.관경) : (parseInt(String(r.관경||'').replace(/\D/g,''))||0);
      const wBodo = _pavWidth(r.관경, '보도');
      if (주야 === '주') { tB['보도'].주 += 보도; tB['보도'].주적 += 보도*wBodo; }
      else               { tB['보도'].야 += 보도; tB['보도'].야적 += 보도*wBodo; }
    }

    if (포장목록.includes(구간)) {
      const t = 신규 ? sn : sc;
      if (!t[구간]) t[구간] = { 주:0, 야:0, 보도주:0, 보도야:0, 주적:0, 야적:0, 토류벽중층주:0, 주적95:0, 야적95:0, 주보조:0, 야보조:0, 주동상:0, 야동상:0 };
      const w = _pavWidth(r.관경, 구간);
      if (주야 === '주') { t[구간].주 += len; t[구간].보도주 += 보도; t[구간].주적 += len*w; }
      else               { t[구간].야 += len; t[구간].보도야 += 보도; t[구간].야적 += len*w; }
      // 95%기준 면적(토류벽 30% 구간 제외) — 기층/보조기층/동상방지층/택코팅/프라임코팅/
      // 콘크리트포장/와이어메쉬 등 대부분 항목은 이 기준을 씀(중층·절단만 예외)
      const P = (typeof POJANG_PARAMS !== 'undefined') ? POJANG_PARAMS[구간] : null;
      const lenFactor = P ? P.lenFactor : 1.0;
      const boSign = P ? P.boSign : 0;
      const 기준len = lenFactor < 1 ? Math.ceil(len*lenFactor) : len;
      const surfLen = 기준len + boSign*보도;
      if (주야 === '주') { t[구간].주적95 += surfLen*w; t[구간].주적95길이 = (t[구간].주적95길이||0)+surfLen; }
      else               { t[구간].야적95 += surfLen*w; t[구간].야적95길이 = (t[구간].야적95길이||0)+surfLen; }
      // 포장철거(ASP철거량) — AC 단위표 × surfLen (폭 곱하지 않음, M/R/V열 확인됨)
      const diaForAC = (typeof _pipeNum === 'function') ? _pipeNum(r.관경) : (parseInt(String(r.관경||'').replace(/\D/g,''))||0);
      {
        let acUnit = 0;
        if (구간==='대도로') acUnit = DEMOLISH_AC_DAERO[diaForAC]||0;
        else if (구간==='중도로' || 구간==='콘크리트') acUnit = DEMOLISH_AC_JUNGDO[diaForAC]||0;
        else if (구간==='투수콘') acUnit = DEMOLISH_AC_TUSUKON[diaForAC]||0;
        if (주야 === '주') t[구간].주철거 = (t[구간].주철거||0) + surfLen*acUnit;
        else               t[구간].야철거 = (t[구간].야철거||0) + surfLen*acUnit;
      }
      // 절삭후아스팔트덧씌우기(대도로/중도로만) — surfLen × unit(300A 기준 7/3.5)
      if (구간==='대도로' || 구간==='중도로') {
        const overlayU = diaForAC>=300 ? 7 : 3.5;
        if (주야 === '주') t[구간].주덧씌우기 = (t[구간].주덧씌우기||0) + surfLen*overlayU;
        else               t[구간].야덧씌우기 = (t[구간].야덧씌우기||0) + surfLen*overlayU;
      }
      // 모래깔기(투수콘/보도) — 순수길이(rock 제외, B열 기준) × 전용 단위량
      let netLen2 = 0;
      if (구간==='투수콘' || 구간==='보도') {
        const rock2 = Math.round(len*0.05);
        netLen2 = surfLen - rock2;
        const su = 구간==='투수콘' ? (SANDLAY_TUSUKON[diaForAC]||0) : (SANDLAY_BODO[diaForAC]||0);
        if (주야 === '주') t[구간].주모래깔기 = (t[구간].주모래깔기||0) + netLen2*su;
        else               t[구간].야모래깔기 = (t[구간].야모래깔기||0) + netLen2*su;
        // 쇄석기층(투수콘만 확인됨, 보도는 샘플상 0) = AN단위*순수길이 + AC단위*rock
        if (구간==='투수콘') {
          const acU = DEMOLISH_AC_TUSUKON[diaForAC]||0;
          const crushed = netLen2*(CRUSHED_TUSUKON[diaForAC]||0) + rock2*acU;
          if (주야 === '주') t[구간].주쇄석 = (t[구간].주쇄석||0) + crushed;
          else               t[구간].야쇄석 = (t[구간].야쇄석||0) + crushed;
        }
      }
      // 콘크리트포장/와이어메쉬 전용: 폭 3.8m 고정(참고파일 AI35), 콘크리트포장은 surfLen 기준,
      // 와이어메쉬는 rock(5%) 제외한 순수 길이 기준 — 서로 다름(엑셀 R/V열 확인됨)
      if (구간 === '콘크리트') {
        const rock = Math.round(len*0.05);
        const netLen = surfLen - rock;
        if (주야 === '주') { t[구간].주콘크영역 = (t[구간].주콘크영역||0) + surfLen*3.8; t[구간].주와이어 = (t[구간].주와이어||0) + netLen*3.8; }
        else               { t[구간].야콘크영역 = (t[구간].야콘크영역||0) + surfLen*3.8; t[구간].야와이어 = (t[구간].야와이어||0) + netLen*3.8; }
      }
      // 보조기층/동상방지층 — 대도로/중도로만 해당(엑셀 F32/H32 확인: 콘크리트 열 없음)
      const dia = (typeof _pipeNum === 'function') ? _pipeNum(r.관경) : (parseInt(String(r.관경||'').replace(/\D/g,''))||0);
      let wAO=0, wAP=0;
      if (구간==='대도로' || 구간==='중도로') { wAO = SUBBASE_AO[dia]||0; wAP = SUBBASE_AP[dia]||0; }
      if (주야 === '주') { t[구간].주보조 += Math.floor(surfLen*wAO); t[구간].주동상 += Math.floor(surfLen*wAP); }
      else               { t[구간].야보조 += Math.floor(surfLen*wAO); t[구간].야동상 += Math.floor(surfLen*wAP); }
      // 쇄석기층(콘크리트) = AO단위(콘크리트 전용, SUBBASE_AO_CONC) × surfLen
      if (구간==='콘크리트') {
        const cCrushed = Math.floor(surfLen*(SUBBASE_AO_CONC[dia]||0));
        if (주야 === '주') t[구간].주쇄석 = (t[구간].주쇄석||0) + cCrushed;
        else               t[구간].야쇄석 = (t[구간].야쇄석||0) + cCrushed;
      }
      // 중층(대도로, 주간, 신규)만 토류벽 30% 면적이 별도로 두 번(신규측+철거측 계산 모두에) 더해짐
      // — 엑셀 F20/L20이 둘 다 '+토류벽!T31'을 포함하는 구조를 그대로 재현
      if (신규 && 구간==='대도로' && 주야==='주') {
        t[구간].토류벽중층주 += Math.ceil(len*0.3)*w;
      }
    } else if (비포장목록.includes(구간)) {
      const t = 신규 ? ex_sn : ex_sc;
      if (!t[구간]) t[구간] = { 주:0, 야:0 };
      if (주야 === '주') t[구간].주 += len;
      else               t[구간].야 += len;
    }
  });

  return { sn, sc, ex_sn, ex_sc };
}

function g(obj, 구간, 주야) {
  return (obj[구간] && obj[구간][주야]) ? obj[구간][주야] : 0;
}
// 관경별 폭이 반영된 면적(㎡) — 길이×폭을 행 단위로 이미 합산한 값
function gArea(obj, 구간, 주야) {
  const key = 주야==='야' ? '야적' : '주적';
  return (obj[구간] && obj[구간][key]) ? obj[구간][key] : 0;
}
// 95%기준(토류벽 제외) 면적 — 기층/보조기층/동상방지층/택코팅/프라임코팅 등에 사용
function gArea95(obj, 구간, 주야) {
  const key = 주야==='야' ? '야적95' : '주적95';
  return Math.floor((obj[구간] && obj[구간][key]) ? obj[구간][key] : 0);
}
function gBoJo(obj, 구간, 주야) {
  const key = 주야==='야' ? '야보조' : '주보조';
  return (obj[구간] && obj[구간][key]) ? obj[구간][key] : 0;
}
function gDemo(obj, 구간, 주야) {
  const key = 주야==='야' ? '야철거' : '주철거';
  return Math.floor((obj[구간] && obj[구간][key]) ? obj[구간][key] : 0);
}
function gDongsang(obj, 구간, 주야) {
  const key = 주야==='야' ? '야동상' : '주동상';
  return (obj[구간] && obj[구간][key]) ? obj[구간][key] : 0;
}

// (기존 고정 폭 테이블 제거 — 이제 _pavWidth(관경)으로 관경별 계산)

// ── 공통물량 헬퍼 (경계석/차선/미끄럼/중앙분리대/볼라드 등) ──
// 실제 데이터 구조(input_amount.js) 확인: p.commonRows 배열이 아니라
// p.commonData[`${idx}_${항목명}`] 객체(chp1~chpN 합산, 또는 editable/directTotal 항목은 .total)이며
// 항목별 주/야 구분 필드 자체가 없음(공통물량은 블록별 슬롯만 존재).
// → 전체 수량을 '주'로 반환하고 '야'는 0으로 처리(데이터 구조상 분리 불가, 확인 필요 사항으로 남김)
function _findCommonIdx(fieldLabel) {
  if (typeof COMMON_ITEMS === 'undefined') return -1;
  const map = {
    '미끄럼방지':'미끄럼방지포장', '차선도색':'차선도색', '횡단보도도색':'횡단보도도색',
    '경계석':'경계석 설치복구', '중앙분리대':'중앙부리대 설치복구', '볼라드':'볼라드 설치/철거',
    '정원석':'정원석 설치/철거', '차선규제봉':'차선규제봉 설치/철거', '도로표지병':'도로표지병 설치/철거',
    '초화류':'초화합식재',
    '관목현장H03미만':'관목이식(현장내이식)', '관목현장H03~07':'관목이식(현장내이식)',
    '수목현장B10':'수목이식(현장내이식)', '수목현장R20':'수목이식(현장내이식)',
    '관목가식H03미만':'관목이식(가식장이식)', '관목가식H03~07':'관목이식(가식장이식)',
    '수목가식B10':'수목이식(가식장이식)', '수목가식B20':'수목이식(가식장이식)',
  };
  const specMap = {
    '관목현장H03미만':'나무높이 H0.3미만', '관목현장H03~07':'나무높이 H0.3~0.7',
    '수목현장B10':'흉고직경B10', '수목현장R20':'흉고직경B20',
    '관목가식H03미만':'나무높이 H0.3미만', '관목가식H03~07':'나무높이 H0.3~0.7',
    '수목가식B10':'흉고직경B10', '수목가식B20':'흉고직경B20',
  };
  const cat = map[fieldLabel]; if (!cat) return -1;
  const spec = specMap[fieldLabel];
  return COMMON_ITEMS.findIndex(it => it.cat===cat && (spec===undefined || it.spec===spec));
}
function getCommonQty(field, 주야구분) {
  if (주야구분 === '야') return 0; // 공통물량 데이터엔 주/야 구분이 없음
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  if (!p || !p.commonData) return 0;
  const idx = _findCommonIdx(field);
  if (idx < 0 || typeof COMMON_ITEMS === 'undefined') return 0;
  const item = COMMON_ITEMS[idx];
  const key = `${idx}_${item.cat}`;
  const rowData = p.commonData[key] || {};
  if (item.editable || item.directTotal) return Number(rowData.total)||0;
  const chpCount = p.commonChpCount || 10;
  let total = 0;
  for (let c=1;c<=chpCount;c++) total += Number(rowData[`chp${c}`])||0;
  return total;
}

function calculatePavement() {
  const { sn, sc, ex_sn, ex_sc } = getPavementDataFromQtyRows();
  const rows = [];

  const add = (구분, 규격, 단위, cols = {}) => {
    const { F=0, G=0, H=0, I=0, J=0, L=0, M=0, N=0, O=0, P=0 } = cols;
    const K = sub(F, G, H, I, J);
    const Q = sub(L, M, N, O, P);
    const E = K + Q;
    rows.push({
      구분, 규격, 단위, E,
      F: Math.round(F), G: Math.round(G), H: Math.round(H),
      I: Math.round(I), J: Math.round(J), K,
      L: Math.round(L), M: Math.round(M), N: Math.round(N),
      O: Math.round(O), P: Math.round(P), Q
    });
  };

  const addS = (구분, 규격, 단위, E) =>
    rows.push({ 구분, 규격, 단위, E: Math.round(E)||0,
      F:0,G:0,H:0,I:0,J:0,K:0,L:0,M:0,N:0,O:0,P:0,Q:0 });

  // ── 포장 절단 ────────────────────────────────────────────
  // (참고: g()는 관로길이 원본 합계라 0.7/토류벽30%/암5% 분할과 무관하게 이미 전체길이임 — 별도 합산 불필요)
  add('아스팔트포장절단',       'T=20.0cm', 'M', {
    G: g(sn,'중도로','주')*2,  M: g(sc,'중도로','주')*2 });
  add('아스팔트포장절단(야간)', 'T=20.0cm', 'M', {
    G: g(sn,'중도로','야')*2,  M: g(sc,'중도로','야')*2 });
  add('아스팔트포장절단',       'T=30.0cm', 'M', {
    F: g(sn,'대도로','주')*2,  L: g(sc,'대도로','주')*2 });
  add('아스팔트포장절단(야간)', 'T=30.0cm', 'M', {
    F: g(sn,'대도로','야')*2,  L: g(sc,'대도로','야')*2 });
  add('콘크리트포장절단',       'T=20.0cm', 'M', {
    H: ((sn['콘크리트']&&sn['콘크리트'].주적95길이)||0)*2, N: g(sc,'콘크리트','주')*2 });
  add('콘크리트포장절단(야간)', 'T=20.0cm', 'M', {
    H: ((sn['콘크리트']&&sn['콘크리트'].야적95길이)||0)*2, N: g(sc,'콘크리트','야')*2 });
  add('투수콘포장절단',         'T=07cm', 'M', {
    I: ((sn['투수콘']&&sn['투수콘'].주적95길이)||0)*2,  O: g(sc,'투수콘','주')*2 });
  add('투수콘포장절단(야간)',   'T=07cm', 'M', {
    I: ((sn['투수콘']&&sn['투수콘'].야적95길이)||0)*2,  O: g(sc,'투수콘','야')*2 });

  // ── 포장 철거 ────────────────────────────────────────────
  add('아스팔트포장철거(30CM미만)',       '대형브레이카06+BH06[보통](상차포함)', 'M3', {
    F: gDemo(sn,'대도로','주'),
    G: gDemo(sn,'중도로','주'),
    L: gDemo(sc,'대도로','주'),
    M: gDemo(sc,'중도로','주'),
  });
  add('아스팔트포장철거(30CM미만)(야간)', '대형브레이카06+BH06[보통](상차포함)', 'M3', {
    F: gDemo(sn,'대도로','야'),
    G: gDemo(sn,'중도로','야'),
    L: gDemo(sc,'대도로','야'),
    M: gDemo(sc,'중도로','야'),
  });
  add('콘크리트포장철거',       'T=30cm미만[보통](무근,상차포함)', 'M3', {
    H: gDemo(sn,'콘크리트','주'),
    N: gDemo(sc,'콘크리트','주'),
  });
  add('콘크리트포장철거(야간)', 'T=30cm미만[보통](무근,상차포함)', 'M3', {
    H: gDemo(sn,'콘크리트','야'),
    N: gDemo(sc,'콘크리트','야'),
  });
  add('투수콘포장철거',         'T=20cm미만[보통](상차포함)', 'M3', {
    I: gDemo(sn,'투수콘','주'),
    O: gDemo(sc,'투수콘','주'),
  });
  add('투수콘포장철거(야간)',   'T=20cm미만[보통](상차포함)', 'M3', {
    I: gDemo(sn,'투수콘','야'),
    O: gDemo(sc,'투수콘','야'),
  });

  // ── 절삭후 아스팔트 덧씌우기 ────────────────────────────
  // 자재단위량 시트 참조 → 현재는 공통물량에서 가져오는 구조로 처리
  addS('절삭후아스팔트덧씌우기',       '불연속구간(T=5cm)', 'M2',
    Math.floor((sn['대도로']&&sn['대도로'].주덧씌우기)||0) + Math.floor((sn['중도로']&&sn['중도로'].주덧씌우기)||0));
  addS('절삭후아스팔트덧씌우기(야간)', '불연속구간(T=5cm)', 'M2',
    Math.floor((sn['대도로']&&sn['대도로'].야덧씌우기)||0) + Math.floor((sn['중도로']&&sn['중도로'].야덧씌우기)||0));

  // ── 아스팔트포장(중층) ───────────────────────────────────
  const aD주n = gArea(sn,'대도로','주');
  const aD주c = gArea(sc,'대도로','주');
  const aD야n = gArea(sn,'대도로','야');
  const aD야c = gArea(sc,'대도로','야');
  const aM주n = gArea(sn,'중도로','주');
  const aM주c = gArea(sc,'중도로','주');
  const aM야n = gArea(sn,'중도로','야');
  const aM야c = gArea(sc,'중도로','야');

  // 중층(대도로, 주간) — 엑셀은 T31(신규측 95%기준, 자체 INT)과 토류벽!T31(자체 INT)을
  // 각각 따로 절사한 뒤 더함 — gArea95(이미 INT 적용됨)에 토류벽분(별도 INT)을 더해 재현
  const aD95주n = gArea95(sn,'대도로','주'); const aD95주c = gArea95(sc,'대도로','주');
  const aD95야n = gArea95(sn,'대도로','야'); const aD95야c = gArea95(sc,'대도로','야');
  const toryu중층주 = Math.floor((sn['대도로'] && sn['대도로'].토류벽중층주) || 0);
  const jD주n = aD95주n + toryu중층주;      // 신규측(F): 95%기준 + 토류벽
  const jD주c = aD95주c + toryu중층주;      // 철거측(L): 철거 자체값(보통 0) + 토류벽(동일하게 한 번 더 가산)
  const F20 = ri(jD주n * 0.2); const L20 = ri(jD주c * 0.2);
  add('아스팔트포장(중층)',       '#57 인력T=11.0cm(소규모장비) 20%', 'M2', { F:F20, L:L20 });
  add('아스팔트포장(중층)',       '#67 기계T=11.0cm 80%',             'M2', { F:jD주n-F20, L:jD주c-L20 });
  const F22 = ri(aD95야n * 0.2); const L22 = ri(aD95야c * 0.2);
  add('아스팔트포장(중층)(야간)', '#57 인력T=11.0cm(소규모장비) 20%', 'M2', { F:F22, L:L22 });
  add('아스팔트포장(중층)(야간)', '#67 기계T=11.0cm 80%',             'M2', { F:aD95야n-F22, L:aD95야c-L22 });

  // ── 기층 대도로 ───────────────────────────────────────── (95%기준, 토류벽 미포함)
  const F24 = ri(aD95주n * 0.2); const L24 = ri(aD95주c * 0.2);
  add('아스팔트포장(기층, 대도로)',       '#467 인력T=10.0cm(소규모장비) 20%', 'M2', { F:F24, L:L24 });
  add('아스팔트포장(기층, 대도로)',       '#467 기계T=10.0cm 80%',             'M2', { F:aD95주n-F24, L:aD95주c-L24 });
  const F26 = ri(aD95야n * 0.2); const L26 = ri(aD95야c * 0.2);
  add('아스팔트포장(기층, 대도로)(야간)', '#467 인력T=10.0cm(소규모장비) 20%', 'M2', { F:F26, L:L26 });
  add('아스팔트포장(기층, 대도로)(야간)', '#467 기계T=10.0cm 80%',             'M2', { F:aD95야n-F26, L:aD95야c-L26 });

  // ── 기층 중도로 ───────────────────────────────────────── (95%기준, 토류벽 미포함)
  const aM95주n = gArea95(sn,'중도로','주'); const aM95주c = gArea95(sc,'중도로','주');
  const aM95야n = gArea95(sn,'중도로','야'); const aM95야c = gArea95(sc,'중도로','야');
  const G28 = ri(aM95주n * 0.2); const M28 = ri(aM95주c * 0.2);
  add('아스팔트포장(기층)',       '#467 인력T=20.0cm(소규모장비) 20%', 'M2', { G:G28, M:M28 });
  add('아스팔트포장(기층)',       '#467 기계T=20.0cm 80%',             'M2', { G:aM95주n-G28, M:aM95주c-M28 });
  const G30 = ri(aM95야n * 0.2); const M30 = ri(aM95야c * 0.2);
  add('아스팔트포장(기층)(야간)', '#467 인력T=20.0cm(소규모장비) 20%', 'M2', { G:G30, M:M30 });
  add('아스팔트포장(기층)(야간)', '#467 기계T=20.0cm 80%',             'M2', { G:aM95야n-G30, M:aM95야c-M30 });

  // ── 보조기층 / 동상방지층 / 코팅 ──────────────────────── (전용 단위폭 테이블 사용)
  add('보조기층',         '본선포장', 'M3', {
    F: gBoJo(sn,'대도로','주'), G: gBoJo(sn,'중도로','주'), L: gBoJo(sc,'대도로','주'), M: gBoJo(sc,'중도로','주') });
  add('보조기층(야간)',   '본선포장', 'M3', {
    F: gBoJo(sn,'대도로','야'), G: gBoJo(sn,'중도로','야'), L: gBoJo(sc,'대도로','야'), M: gBoJo(sc,'중도로','야') });
  add('동상방지층',       '본선포장', 'M3', {
    F: gDongsang(sn,'대도로','주'), G: gDongsang(sn,'중도로','주'), L: gDongsang(sc,'대도로','주'), M: gDongsang(sc,'중도로','주') });
  add('동상방지층(야간)', '본선포장', 'M3', {
    F: gDongsang(sn,'대도로','야'), G: gDongsang(sn,'중도로','야'), L: gDongsang(sc,'대도로','야'), M: gDongsang(sc,'중도로','야') });
  add('택코팅',           'RSC-4', 'M2', {
    F: Math.floor(((sn['대도로']&&sn['대도로'].주적95)||0)*2), G: Math.floor(((sn['중도로']&&sn['중도로'].주적95)||0)*2),
    L: Math.floor(((sc['대도로']&&sc['대도로'].주적95)||0)*2), M: Math.floor(((sc['중도로']&&sc['중도로'].주적95)||0)*2) });
  add('택코팅(야간)',     'RSC-4', 'M2', {
    F: Math.floor(((sn['대도로']&&sn['대도로'].야적95)||0)*2), G: Math.floor(((sn['중도로']&&sn['중도로'].야적95)||0)*2),
    L: Math.floor(((sc['대도로']&&sc['대도로'].야적95)||0)*2), M: Math.floor(((sc['중도로']&&sc['중도로'].야적95)||0)*2) });
  add('프라임코팅',       'RSC-3', 'M2', {
    F: aD95주n, G: aM95주n, L: aD95주c, M: aM95주c });
  add('프라임코팅(야간)', 'RSC-3', 'M2', {
    F: aD95야n, G: aM95야n, L: aD95야c, M: aM95야c });

  // ── 콘크리트포장 ────────────────────────────────────────
  const cK주n = (sn['콘크리트']&&sn['콘크리트'].주콘크영역)||0;
  const cK주c = (sc['콘크리트']&&sc['콘크리트'].주콘크영역)||0;
  const cK야n = (sn['콘크리트']&&sn['콘크리트'].야콘크영역)||0;
  const cK야c = (sc['콘크리트']&&sc['콘크리트'].야콘크영역)||0;
  const wM주n = (sn['콘크리트']&&sn['콘크리트'].주와이어)||0;
  const wM주c = (sc['콘크리트']&&sc['콘크리트'].주와이어)||0;
  const wM야n = (sn['콘크리트']&&sn['콘크리트'].야와이어)||0;
  const wM야c = (sc['콘크리트']&&sc['콘크리트'].야와이어)||0;
  add('콘크리트포장',         '인력시공(40-18-8,T=20cm)', 'M2', { H:cK주n, N:cK주c });
  add('콘크리트포장(야간)',   '인력시공(40-18-8,T=20cm)', 'M2', { H:cK야n, N:cK야c });
  add('와이어메쉬깔기',       '#8 100*100', 'M2', { H:wM주n, N:wM주c });
  add('와이어메쉬깔기(야간)', '#8 100*100', 'M2', { H:wM야n, N:wM야c });

  // ── 투수콘포장 ──────────────────────────────────────────
  const tS주n = gArea95(sn,'투수콘','주');
  const tS주c = gArea(sc,'투수콘','주');
  const tS야n = gArea95(sn,'투수콘','야');
  const tS야c = gArea(sc,'투수콘','야');
  add('투수콘포장(적색)',       'T=07cm(보도,자전거도로용)', 'M2', { I:tS주n, O:tS주c });
  add('투수콘포장(적색)(야간)', 'T=07cm(보도,자전거도로용)', 'M2', { I:tS야n, O:tS야c });

  // ── 모래깔기 (투수콘+보도) ──────────────────────────────
  const bD주n = gArea(sn,'보도','주');
  const bD주c = gArea(sc,'보도','주');
  const bD야n = gArea(sn,'보도','야');
  const bD야c = gArea(sc,'보도','야');
  add('모래깔기(토사구간,비다짐)',       'B/H06[보통]', 'M3', {
    I: (sn['투수콘']&&sn['투수콘'].주모래깔기)||0, J: (sn['보도']&&sn['보도'].주모래깔기)||0,
    O: tS주c*0.1, P: bD주c*0.1 });
  add('모래깔기(토사구간,비다짐)(야간)', 'B/H06[보통]', 'M3', {
    I: (sn['투수콘']&&sn['투수콘'].야모래깔기)||0, J: (sn['보도']&&sn['보도'].야모래깔기)||0,
    O: tS야c*0.1, P: bD야c*0.1 });

  // ── 보도블럭 ────────────────────────────────────────────
  add('보도블럭철거',         '소형고압블럭(T=6~8cm)', 'M2', { J:bD주n, P:bD주c });
  add('보도블럭재설치',       '소형고압블럭(T=6~8cm)', 'M2', { J:bD주n });
  add('보도블럭철거(야간)',   '소형고압블럭(T=6~8cm)', 'M2', { J:bD야n, P:bD야c });
  add('보도블럭재설치(야간)', '소형고압블럭(T=6~8cm)', 'M2', { J:bD야n });

  // ── 쇄석기층 (콘크리트+투수콘+보도 통합) ───────────────
  add('쇄석기층',       '인력(소규모장비)', 'M3', {
    H: (sn['콘크리트']&&sn['콘크리트'].주쇄석)||0,
    I: (sn['투수콘']&&sn['투수콘'].주쇄석)||0,
    J: 0,
    N: (sc['콘크리트']&&sc['콘크리트'].주쇄석)||0,
    O: cK주c*0.15, P: bD주c*0.15 });
  add('쇄석기층(야간)', '인력(소규모장비)', 'M3', {
    H: (sn['콘크리트']&&sn['콘크리트'].야쇄석)||0,
    I: (sn['투수콘']&&sn['투수콘'].야쇄석)||0,
    J: 0,
    N: (sc['콘크리트']&&sc['콘크리트'].야쇄석)||0,
    O: cK야c*0.15, P: bD야c*0.15 });

  // ── 경계석 ──────────────────────────────────────────────
  const 경계석주 = getCommonQty('경계석','주');
  const 경계석야 = getCommonQty('경계석','야');
  addS('경계석철거',           '화강경계석', 'EA', 경계석주);
  addS('경계석 재설치',        '화강경계석', 'EA', 경계석주);
  addS('경계석철거(야간)',      '화강경계석', 'EA', 경계석야);
  addS('경계석 재설치(야간)',   '화강경계석', 'EA', 경계석야);

  // ── 차선도색 ────────────────────────────────────────────
  // 엑셀 공통물량!E58/E59 수식: 차선도색길이(m)*0.15 + 횡단보도도색(칸)*0.45, ROUNDUP
  const 차선도색주 = Math.ceil(getCommonQty('차선도색','주')*0.15 + getCommonQty('횡단보도도색','주')*0.45);
  const 차선도색야 = Math.ceil(getCommonQty('차선도색','야')*0.15 + getCommonQty('횡단보도도색','야')*0.45);
  addS('차선도색',       '융착식도료수동식(공용구간)', 'M2', 차선도색주);
  addS('차선도색(야간)', '융착식도료수동식(공용구간)', 'M2', 차선도색야);

  // ── 미끄럼방지포장 ──────────────────────────────────────
  addS('미끄럼방지포장',       '일반칼라', 'M2', getCommonQty('미끄럼방지','주'));
  addS('미끄럼방지포장(야간)', '일반칼라', 'M2', getCommonQty('미끄럼방지','야'));

  // ── 중앙분리대 ──────────────────────────────────────────
  addS('중앙분리대철거 및 복구',       '가드레일식', 'M', getCommonQty('중앙분리대','주'));
  addS('중앙분리대철거 및 복구(야간)', '가드레일식', 'M', getCommonQty('중앙분리대','야'));

  // ── 잔디식재 ────────────────────────────────────────────
  const 잔주n = g(ex_sn,'녹지','주');
  const 잔주c = g(ex_sc,'녹지','주');
  const 잔야n = g(ex_sn,'녹지','야');
  const 잔야c = g(ex_sc,'녹지','야');
  add('잔디식재',       '평떼',       'M2', { F:잔주n, L:잔주c });
  add('잔디식재(야간)', '평떼(야간)', 'M2', { F:잔야n, L:잔야c });

  // ── 볼라드 ──────────────────────────────────────────────
  addS('볼라드철거 및 복구',       '기존자재유용', 'EA', getCommonQty('볼라드','주'));
  addS('볼라드철거 및 복구(야간)', '기존자재유용', 'EA', getCommonQty('볼라드','야'));

  // ── 정원석 ──────────────────────────────────────────────
  addS('정원석 철거 및 놓기',       '', 'EA', getCommonQty('정원석','주'));
  addS('정원석 철거 및 놓기(야간)', '', 'EA', getCommonQty('정원석','야'));

  // ── 차선규제봉 ──────────────────────────────────────────
  const 규제봉주 = getCommonQty('차선규제봉','주');
  const 규제봉야 = getCommonQty('차선규제봉','야');
  addS('차선규제봉철거',                   '높이 450mm~750mm', 'EA', 규제봉주);
  addS('차선규제봉설치(기존자재유용)',      '높이 450mm~750mm', 'EA', 규제봉주);
  addS('차선규제봉철거(야간)',              '높이 450mm~750mm', 'EA', 규제봉야);
  addS('차선규제봉설치(기존자재유용,야간)', '높이 450mm~750mm', 'EA', 규제봉야);

  // ── 도로표지병 ──────────────────────────────────────────
  const 표지병주 = getCommonQty('도로표지병','주');
  const 표지병야 = getCommonQty('도로표지병','야');
  addS('도로표지병철거',                   '130x110x30', 'EA', 표지병주);
  addS('도로표지병설치(기존자재유용)',      '130x110x30', 'EA', 표지병주);
  addS('도로표지병철거(야간)',              '130x110x30', 'EA', 표지병야);
  addS('도로표지병설치(기존자재유용,야간)', '130x110x30', 'EA', 표지병야);

  // ── 초화류/수목 ─────────────────────────────────────────
  addS('초화류식재',             '갈대8cm(16주/M2)', 'M2', getCommonQty('초화류','주'));
  addS('관목이식(현장내이식)',   '나무높이 H0.3미만', '주', getCommonQty('관목현장H03미만','주'));
  addS('관목이식(현장내이식)',   '나무높이 H0.3~0.7', '주', getCommonQty('관목현장H03~07','주'));
  addS('수목이식(현장내이식)',   '흉고직경B10',       '주', getCommonQty('수목현장B10','주'));
  addS('수목이식(현장내이식)',   '근원직경R20',       '주', getCommonQty('수목현장R20','주'));
  addS('관목이식(가식장이식)',   '나무높이 H0.3미만', '주', getCommonQty('관목가식H03미만','주'));
  addS('관목이식(가식장이식)',   '나무높이 H0.3~0.7', '주', getCommonQty('관목가식H03~07','주'));
  addS('수목이식(가식장이식)',   '흉고직경B10',       '주', getCommonQty('수목가식B10','주'));
  addS('수목이식(가식장이식)',   '흉고직경B20',       '주', getCommonQty('수목가식B20','주'));

  // ── 폐기물 처리비 ───────────────────────────────────────
  // 엑셀 자재집계표!E35 = 아스팔트철거(주)+투수콘철거(주)+절삭덧씌우기(주)*0.05, 밀도 2.35 TON/M3
  const getE = (label) => { const r = rows.find(x=>x.구분===label); return r ? r.E : 0; };
  const 아스콘철거주 = getE('아스팔트포장철거(30CM미만)') + getE('투수콘포장철거') + getE('절삭후아스팔트덧씌우기')*0.05;
  const 아스콘철거야 = getE('아스팔트포장철거(30CM미만)(야간)') + getE('투수콘포장철거(야간)') + getE('절삭후아스팔트덧씌우기(야간)')*0.05;
  const 폐아스콘운반주 = Math.round(아스콘철거주 * 2.35);
  const 폐아스콘운반야 = Math.round(아스콘철거야 * 2.35);
  addS('폐아스콘 운반비',       '', 'TON', 폐아스콘운반주);
  addS('폐아스콘 운반비(야간)', '', 'TON', 폐아스콘운반야);
  addS('폐아스콘 처리비',       '', 'TON', 폐아스콘운반주 + 폐아스콘운반야);

  // 폐콘크리트: 콘크리트철거량 합산 (밀도 2.35)
  const 폐콘운반주 = Math.round(getE('콘크리트포장철거') * 2.35);
  const 폐콘운반야 = Math.round(getE('콘크리트포장철거(야간)') * 2.35);
  addS('폐콘크리트 운반비',       '', 'TON', 폐콘운반주);
  addS('폐콘크리트 운반비(야간)', '', 'TON', 폐콘운반야);
  addS('폐콘크리트 처리비',       '', 'TON', 폐콘운반주 + 폐콘운반야);

  return rows;
}

function renderPavementCalc(){
  const el = document.getElementById('cst-포장');
  if(!el) return;
  const rows = calculatePavement();

  let html = `
  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
    <span style="font-size:11px;font-weight:600;color:var(--t1)">📋 포장합계</span>
    <button class="btn-ghost" style="font-size:10px;padding:4px 10px" onclick="exportPavementExcel()">⬇ 엑셀 내보내기</button>
  </div>
  <div style="overflow-x:auto;max-height:78vh;overflow-y:auto">
  <table style="border-collapse:collapse;font-size:10px;white-space:nowrap">
    <thead style="position:sticky;top:0;z-index:10">
      <tr>
        <th rowspan="2" style="border:1px solid #b0b8c1;padding:5px 4px;background:#2C3E50;color:#fff;font-size:10px;min-width:22px;max-width:22px;text-align:center">No.</th>
        <th rowspan="2" style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;text-align:center">구 분</th>
        <th rowspan="2" style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;text-align:center">규 격</th>
        <th rowspan="2" style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;min-width:30px;text-align:center">단위</th>
        <th rowspan="2" style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;min-width:60px;text-align:center">총 계</th>
        <th rowspan="2" style="border:1px solid #b0b8c1;padding:5px 8px;background:#4A148C;color:#fff;font-size:10px;min-width:64px;text-align:center">분류코드</th>
        <th colspan="6" style="border:1px solid #b0b8c1;padding:5px 8px;background:#388E3C;color:#fff;font-size:10px;text-align:center">신규</th>
        <th colspan="6" style="border:1px solid #b0b8c1;padding:5px 8px;background:#C2185B;color:#fff;font-size:10px;text-align:center">철거</th>
      </tr>
      <tr>
        <th style="border:1px solid #b0b8c1;padding:4px 5px;background:#43A047;color:#fff;font-size:9px;min-width:55px;text-align:center">대도로</th>
        <th style="border:1px solid #b0b8c1;padding:4px 5px;background:#43A047;color:#fff;font-size:9px;min-width:55px;text-align:center">중도로</th>
        <th style="border:1px solid #b0b8c1;padding:4px 5px;background:#43A047;color:#fff;font-size:9px;min-width:55px;text-align:center">콘크리트</th>
        <th style="border:1px solid #b0b8c1;padding:4px 5px;background:#43A047;color:#fff;font-size:9px;min-width:55px;text-align:center">투수콘</th>
        <th style="border:1px solid #b0b8c1;padding:4px 5px;background:#43A047;color:#fff;font-size:9px;min-width:55px;text-align:center">보도</th>
        <th style="border:1px solid #b0b8c1;padding:4px 5px;background:#2E7D32;color:#fff;font-size:9px;font-weight:700;min-width:60px;text-align:center">소 계</th>
        <th style="border:1px solid #b0b8c1;padding:4px 5px;background:#E91E63;color:#fff;font-size:9px;min-width:55px;text-align:center">대도로</th>
        <th style="border:1px solid #b0b8c1;padding:4px 5px;background:#E91E63;color:#fff;font-size:9px;min-width:55px;text-align:center">중도로</th>
        <th style="border:1px solid #b0b8c1;padding:4px 5px;background:#E91E63;color:#fff;font-size:9px;min-width:55px;text-align:center">콘크리트</th>
        <th style="border:1px solid #b0b8c1;padding:4px 5px;background:#E91E63;color:#fff;font-size:9px;min-width:55px;text-align:center">투수콘</th>
        <th style="border:1px solid #b0b8c1;padding:4px 5px;background:#E91E63;color:#fff;font-size:9px;min-width:55px;text-align:center">보도</th>
        <th style="border:1px solid #b0b8c1;padding:4px 5px;background:#C2185B;color:#fff;font-size:9px;font-weight:700;min-width:60px;text-align:center">소 계</th>
      </tr>
    </thead>
    <tbody>`;

  const bgN  = '#E8F5E9';
  const bgNS = '#C8E6C9';
  const bgC  = '#FCE4EC';
  const bgCS = '#F8BBD0';

  // 폐기물 처리비 구분선 표시용
  const 폐기물시작 = rows.findIndex(r => r.구분 === '폐아스콘 운반비');

  rows.forEach((row, idx) => {
    const bg = idx % 2 === 0 ? '#ffffff' : '#F5F5F5';

    // 폐기물 처리비 섹션 구분선
     const fv = (v) => (v && Number(v) !== 0) ? Number(v).toLocaleString() : '';
    const isYard  = row.구분.includes('야간');
    const borderTop = idx === 폐기물시작 ? 'border-top:3px solid #455A64;' : '';
    const rowBg = isYard ? '#FFFDE7' : (idx%2===0?'#ffffff':'#F8F9FA');
    const rowFg = isYard ? '#5D4037' : '#1A1A1A';

    const bgN  = isYard ? '#F1F8E9' : '#E8F5E9';
    const bgNS = isYard ? '#DCEDC8' : '#C8E6C9';
    const bgC  = isYard ? '#FFF3E0' : '#FCE4EC';
    const bgCS = isYard ? '#FFE0B2' : '#F8BBD0';

    const tdN  = (v) => `<td style="border:1px solid #ddd;padding:3px 6px;
      text-align:right;font-size:10px;background:${bgN};
      color:${Number(v)>0?'#1565C0':'#aaa'}">${fv(v)}</td>`;
    const tdNS = (v) => `<td style="border:1px solid #ddd;padding:3px 6px;
      text-align:right;font-size:10px;font-weight:700;background:${bgNS};
      color:${Number(v)>0?'#0D47A1':'#aaa'}">${fv(v)}</td>`;
    const tdC  = (v) => `<td style="border:1px solid #ddd;padding:3px 6px;
      text-align:right;font-size:10px;background:${bgC};
      color:${Number(v)>0?'#B71C1C':'#aaa'}">${fv(v)}</td>`;
    const tdCS = (v) => `<td style="border:1px solid #ddd;padding:3px 6px;
      text-align:right;font-size:10px;font-weight:700;background:${bgCS};
      color:${Number(v)>0?'#7F0000':'#aaa'}">${fv(v)}</td>`;

    html += `<tr style="background:${rowBg};${borderTop}">
      <td style="border:1px solid #ddd;padding:2px 2px;font-weight:700;font-size:9px;
        text-align:center;min-width:22px;max-width:22px;color:${rowFg};background:${rowBg}">${idx+1}.</td>
      <td style="border:1px solid #ddd;padding:3px 8px;font-size:10px;
        font-weight:500;color:${rowFg};background:${rowBg}">${row.구분||''}</td>
      <td style="border:1px solid #ddd;padding:3px 6px;font-size:9px;
        color:${isYard?'#795548':'#777'};background:${rowBg}">${row.규격||''}</td>
      <td style="border:1px solid #ddd;padding:3px 4px;text-align:center;font-size:10px;
        color:${rowFg};background:${rowBg}">${row.단위||''}</td>
      <td style="border:1px solid #ddd;padding:3px 6px;text-align:right;font-weight:700;font-size:10px;
        background:${rowBg};color:${Number(row.E)>0?'#1A237E':'#333'}">${fv(row.E)}</td>
      ${(()=>{
        const p = G.designs.find(x=>x.id===G.curDesignId);
        if(!p.pavCodes) p.pavCodes={};
        const def = 'PJ'+String(idx+1).padStart(3,'0');
        const saved = p.pavCodes[idx]!==undefined ? p.pavCodes[idx] : def;
        return `<td style="border:1px solid #ddd;padding:1px 2px;background:#F3E5F5">
          <input type="text" value="${saved}"
            style="width:60px;border:none;outline:none;background:transparent;font-size:9px;
              font-family:inherit;text-align:center;color:#4A148C;font-weight:600"
            onchange="savePavCode(${idx},this.value)">
        </td>`;
      })()}
      ${tdN(row.F)}${tdN(row.G)}${tdN(row.H)}${tdN(row.I)}${tdN(row.J)}
      ${tdNS(row.K)}
      ${tdC(row.L)}${tdC(row.M)}${tdC(row.N)}${tdC(row.O)}${tdC(row.P)}
      ${tdCS(row.Q)}
    </tr>`;
  });

  html += `</tbody></table></div>`;
  el.innerHTML = html;
}

function exportPavementExcel(){
  if(typeof XLSX === 'undefined'){
    if(typeof toast !== 'undefined') toast('⚠️ SheetJS 필요');
    return;
  }
  const rows = calculatePavement();
  const header = [
    'No.','구분','규격','단위','총계',
    '대도로(신규)','중도로(신규)','콘크리트(신규)','투수콘(신규)','보도(신규)','소계(신규)',
    '대도로(철거)','중도로(철거)','콘크리트(철거)','투수콘(철거)','보도(철거)','소계(철거)'
  ];
  const data = rows.map((r,i) => [
    i+1, r.구분, r.규격, r.단위, r.E,
    r.F, r.G, r.H, r.I, r.J, r.K,
    r.L, r.M, r.N, r.O, r.P, r.Q
  ]);
  const ws = XLSX.utils.aoa_to_sheet([header, ...data]);
  ws['!cols'] = [
    {wch:5},{wch:35},{wch:30},{wch:6},{wch:10},
    {wch:10},{wch:10},{wch:10},{wch:10},{wch:10},{wch:10},
    {wch:10},{wch:10},{wch:10},{wch:10},{wch:10},{wch:10}
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '포장합계');
  const ds = new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb, `포장합계_${ds}.xlsx`);
  if(typeof toast !== 'undefined') toast('✅ 포장합계 엑셀 내보내기 완료');
}

function savePavCode(idx, val){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  if(!p.pavCodes) p.pavCodes={};
  p.pavCodes[idx] = val;
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('pavCode 저장 실패',e));
}

window.calculatePavement = calculatePavement;