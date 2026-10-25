// ============================================================
// 공통 테이블 빌더 헬퍼 (전체 탭 공용)
// ============================================================
const CSTTable = {
    // 섹션 타이틀
    title: (text, colorClass='th-blue1') => {
        const colorMap = {
            'th-blue1':'#1565C0','th-green1':'#2E7D32','th-orange1':'#E65100',
            'th-pink1':'#AD1457','th-purple1':'#4527A0','th-teal1':'#00695C',
            'th-red1':'#BF360C','th-navy1':'#1A237E','th-dark':'#37474F'
        };
        const c = colorMap[colorClass] || '#1565C0';
        return `<div class="section-title" style="color:${c};border-color:${c};margin:12px 0 4px">
            ${text}</div>`;
    },

    // 테이블 래퍼
    wrap: (inner) =>
        `<div class="tbl-wrap"><table class="cst-table">${inner}</table></div>`,

    // 헤더 셀
    th: (text, cls='th-dark', rowspan=1, colspan=1, extra='') =>
        `<th class="${cls}" rowspan="${rowspan}" colspan="${colspan}" ${extra}>${text}</th>`,

    // Sticky 관경 헤더
    thDia: (rowspan=1) =>
        `<th class="th-dark th-dia" rowspan="${rowspan}">관경</th>`,

    // 데이터 셀
    td: (val, bgCls='', extraCls='') => {
        const v = (val===null||val===undefined||val===''||Number(val)===0) ? '' : val;
        const posClass = (v!=='' && Number(v)>0) ? 'val-pos' : (v==='' ? 'val-zero' : '');
        const display = (v!=='' && !isNaN(Number(v))) ? Number(v).toLocaleString() : v;
        return `<td class="${bgCls} ${posClass} ${extraCls}">${display}</td>`;
    },

    // 소수점 셀
    tdf: (val, dp=2, bgCls='') => {
        const v = (val===null||val===undefined||Number(val)===0) ? '' :
            Number(val).toFixed(dp);
        const posClass = v ? 'val-pos' : '';
        return `<td class="${bgCls} ${posClass}">${v}</td>`;
    },

    // Sticky 관경 데이터 셀
    tdDia: (dia, bg='') =>
        `<td class="td-dia ${bg}">${dia}</td>`,

    // 합계 행 래퍼
    sumRow: (cells) =>
        `<tr class="tr-sum">${cells}</tr>`,

    // 요약 칩
    chip: (label, val, cls='chip-blue') =>
        `<span class="summary-chip ${cls}">${label}: <strong>${
            typeof val==='number' ? val.toLocaleString() : val
        }</strong></span>`,

    // 요약 바
    summaryBar: (chips) =>
        `<div class="summary-bar">${chips}</div>`,
};

// ============================================================
// unitMaterial.js  —  자재단위량 계산 로직 (전면 재작성)
// 자재단위량로직.pdf 기준 전체 항목 구현
// ============================================================
function parseDia(raw) {
  if (typeof raw === 'number') return raw;
  return parseInt((String(raw || '')).replace(/\D/g, '')) || 0;
}

// ── 관경 목록 ─────────────────────────────────────────────
const DIA_LIST = [
  1100,1000,900,850,800,750,700,650,600,550,
  500,450,400,350,300,250,200,150,125,100,
  80,65,50,40,32,25,20
];

// ── 직관 단위길이 (M) - 자재단위량 E열 ───────────────────
const 직관단위길이 = {
  1100:14, 1000:14, 900:14, 850:14, 800:14, 750:14, 700:14,
   650:12,  600:12, 550:12, 500:10, 450:10, 400:10, 350:8,
   300:8,   250:8,  200:8,  150:10, 125:8,  100:8,   80:6,
    65:6,    50:6,   40:6,   32:4,   25:4,   20:4
};

// ── 곡관 단위개수 (EA/관경) - 자재단위량 D열 ─────────────
const 곡관단위개수 = {
  1100:2, 1000:2, 900:2, 850:2, 800:2, 750:2, 700:2,
   650:2,  600:2, 550:2, 500:2, 450:2, 400:2, 350:2,
   300:2,  250:2, 200:2, 150:1, 125:1, 100:1,  80:1,
    65:1,   50:1,  40:1,  32:1,  25:1,  20:1
};

// ── Foam Pad 비율계수 - 자재단위량 AJ4/AJ5(80mm), AK4/AK5(60mm), AL4/AL5(40mm)
// ※ 곡관부=EA수량 비율, 직관부=길이(M) 비율 — 이전 버전은 값이 한 칸씩 밀려 있었음(수정됨)
const foamPad단위길이 = {
  80: { 곡관부: 0.05, 직관부: 0.05 },
  60: { 곡관부: 0.20, 직관부: 0.25 },
  40: { 곡관부: 0.75, 직관부: 0.70 },
};

// ── 열수축재 단위길이 (M) - 자재단위량 K열 ───────────────
const 열수축재단위길이 = {
  1100:8.71, 1000:8.38, 900:7.57, 850:7.57, 800:6.91,
   750:6.41,  700:6.25, 650:5.76, 600:5.42, 550:4.80,
   500:4.80,  450:4.20, 400:3.80, 350:3.45, 300:3.12,
   250:2.78,  200:2.17, 150:1.85
};

// ── 열수축케이싱(PEX) 단위길이 (M) - 자재단위량 K열 야간 ─
const PEX단위길이 = {
  1100:4.43, 1000:4.09, 900:3.75, 850:3.75, 800:3.41,
   750:3.25,  700:3.07, 650:2.92, 600:2.76, 550:2.47,
   500:2.45,  450:2.20, 400:1.97, 350:1.76, 300:1.59,
   250:1.43,  200:1.15, 150:0.94, 125:0.86, 100:0.75,
    80:0.62,   65:0.56,  50:0.51
};

// ── 토사구간 단위면적 (M2) - 자재단위량 I열(=AE열=AC+AD) ─
const 토사단위면적 = {
  1100:50.7, 1000:46.78, 900:43,    850:43,
   800:39.36, 750:37.58,  700:35.86, 650:32.28,
   600:30.64, 550:27.82,  500:27.82, 450:25.38,
   400:22.92, 350:21.22,  300:19.84, 250:12.24,
   200:10.56, 150:9.34,   125:8.6,   100:8.16,
    80:7.2,    65:6.86,    50:6.62,   40:6.1,
    32:6.1,    25:5.8,     20:5.8
};

// ── 도로구간 단위면적 (M2) - 자재단위량 도로구간 T열(=I열과 동일 셀 AE 참조) ─
const 도로단위면적 = 토사단위면적;

// ── 관경별 구간 분류 ─────────────────────────────────────
const 포장구간유형  = ['대도로','중도로','콘크리트','투수콘','보도'];
const 비포장구간유형  = ['토사','하천','암','녹지','하천횡단'];

// ============================================================
// 메인 계산 함수
// ============================================================
function calculateUnitMaterial() {
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];

  // ── 관경별 관로길이 집계 ──────────────────────────────
  // M열: 관로길이(m) × 2 (왕복)
  // AJ열: 배관연장(2%할증) = INT(K*1.02)*2
  // 구간별 분류
  const lenByDia = {}; // 전체 관로길이
  const 주포장 = {}, 야포장 = {};
  const 주토사 = {}, 야토사 = {};
  const 주도로 = {}, 야도로 = {};

  DIA_LIST.forEach(d => {
    lenByDia[d] = 0;
    주포장[d]=0; 야포장[d]=0;
    주토사[d]=0; 야토사[d]=0;
    주도로[d]=0; 야도로[d]=0;
  });

  qtyRows.forEach(r => {
    // ✅ 수정: 숫자/문자 모두 안전하게 파싱
    const diaRaw = r.관경;
    const dia = typeof diaRaw === 'number'
      ? diaRaw
      : parseInt((String(diaRaw || '')).replace(/\D/g, '')) || 0;
    if (!dia) return;

    const len = Number(r.관로길이) || 0;
    if (!len) return;
    const 구간 = r.구간상태 || '';
    const 주야 = r.주야 || '주';

    // M/AJ(배관연장 등)는 신규 전용 — 도엽별물량 AK/AJ열과 동일하게 신규만 집계
    if (r.신규철거 === '신규') {
      lenByDia[dia] = (lenByDia[dia] || 0) + len;
    }

    // 가설공사(안전펜스 등)의 주포장/야포장/주토사/야토사는 신규+철거 구분 없이 전부 집계
    // (엑셀 도엽별물량!AV7/AS7 수식에 신규철거 필터가 없음을 확인)
    if (포장구간유형.includes(구간)) {
      if (주야 === '주') 주포장[dia] = (주포장[dia] || 0) + len;
      else               야포장[dia] = (야포장[dia] || 0) + len;
      if (주야 === '주') 주도로[dia] = (주도로[dia] || 0) + len;
      else               야도로[dia] = (야도로[dia] || 0) + len;
    } else if (비포장구간유형.includes(구간)) {
      if (주야 === '주') 주토사[dia] = (주토사[dia] || 0) + len;
      else               야토사[dia] = (야토사[dia] || 0) + len;
    }
});

  const ru = Math.ceil;
  const rd = (v,dp=0) => Math.round(v * Math.pow(10,dp)) / Math.pow(10,dp);

  // ── 관경별 계산 결과 ──────────────────────────────────
  const 관경별결과 = {};

  DIA_LIST.forEach(dia => {
    const M  = (lenByDia[dia]||0) * 2;   // 관로길이×2 (왕복)
    const AJ = Math.floor((lenByDia[dia]||0) * 1.02) * 2; // 배관연장 2%할증

    // ── Foam Pad (Bend90개소 기준, piping.js의 PAD_UNIT/PAD_TYPES와 동일 로직) ─
    const bend주 = qtyRows
      .filter(r=>r.신규철거==='신규' && parseDia(r.관경)===dia && (r.주야||'주')==='주')
      .reduce((s,r)=>s+(Number(r.bend90)||0),0);
    const bend야 = qtyRows
      .filter(r=>r.신규철거==='신규' && parseDia(r.관경)===dia && (r.주야||'주')==='야')
      .reduce((s,r)=>s+(Number(r.bend90)||0),0);
    const padU = (typeof PAD_UNIT !== 'undefined') ? PAD_UNIT[dia] : null;

    function foamPadCalc(bendCnt, fEA, fM) {
      if (!padU || !bendCnt) return { 곡:0, 직:0, 길이:0 };
      const 곡 = Math.round(bendCnt*2*fEA/2)*2;
      const 직 = 곡 ? Math.trunc(bendCnt*2*padU.E*fM) : 0;
      return { 곡, 직, 길이: padU.D*곡 + 직 };
    }
    const fp80r = foamPadCalc(bend주, 0.05, 0.05), fp80rY = foamPadCalc(bend야, 0.05, 0.05);
    const fp60r = foamPadCalc(bend주, 0.20, 0.25), fp60rY = foamPadCalc(bend야, 0.20, 0.25);
    const fp40r = foamPadCalc(bend주, 0.75, 0.70), fp40rY = foamPadCalc(bend야, 0.75, 0.70);
    const fp80곡주=fp80r.곡, fp80직주=fp80r.직, fp80주=fp80r.길이;
    const fp80곡야=fp80rY.곡, fp80직야=fp80rY.직, fp80야=fp80rY.길이;
    const fp60곡주=fp60r.곡, fp60직주=fp60r.직, fp60주=fp60r.길이;
    const fp60곡야=fp60rY.곡, fp60직야=fp60rY.직, fp60야=fp60rY.길이;
    const fp40곡주=fp40r.곡, fp40직주=fp40r.직, fp40주=fp40r.길이;
    const fp40곡야=fp40rY.곡, fp40직야=fp40rY.직, fp40야=fp40rY.길이;

    // ── 열수축재 W300 (자재단위량 행39~65) ───────────
    // 주간 = 자재집계표 H열/2 (용접개수 기반)
    // 수량 = 자재집계표 M열/2 + L열/2
    // 설치길이 = 수량 × 단위길이
    // 열수축재/PEX 산정용 용접개소 — piping.js의 _weldByDiaJuya() 재사용
    // (TEE/핫태핑 기존관 매칭 관경에도 용접이 발생하므로 이 함수가 정확함 — earthCalcWeldCnt만으로는 누락됨)
    const wJu = (typeof _weldByDiaJuya==='function') ? _weldByDiaJuya(qtyRows, dia, '주') : {R:0};
    const wYa = (typeof _weldByDiaJuya==='function') ? _weldByDiaJuya(qtyRows, dia, '야') : {R:0};
    const 용접주 = wJu.R;
    const 용접야 = wYa.R;

    // 열수축재 수량 (주간)
    const 열수축수량주 = 용접주; // _weldByDiaJuya의 R은 이미 자재단위량 N39처럼 ×2(왕복) 반영됨
    const 열수축길이주 = rd(열수축수량주 * (열수축재단위길이[dia]||0), 0);
    // 열수축재 수량 (야간)
    const 열수축수량야 = 용접야;
    const 열수축길이야 = rd(열수축수량야 * (열수축재단위길이[dia]||0), 0);

    // 특별구간(10%) / 일반구간(90%) 분리
    const 특별주 = Math.ceil(열수축수량주 * 0.1);
    const 일반주 = 열수축수량주 - 특별주;
    const 특별야 = Math.ceil(열수축수량야 * 0.1);
    const 일반야 = 열수축수량야 - 특별야;

    // ── PATCH WPCP-30 (자재단위량 행39~65) ───────────
    // 수량 = 열수축 일반 수량
    const patch주 = 일반주;
    const patch야 = 일반야;

    // ── 열수축케이싱 PEX (야간구간) ──────────────────
    const PEX수량주 = 용접주;
    const PEX길이주 = rd(PEX수량주 * (PEX단위길이[dia]||0), 0);
    const PEX수량야 = 용접야;
    const PEX길이야 = rd(PEX수량야 * (PEX단위길이[dia]||0), 0);

    // ── Valve Manhole (자재단위량 행75~) ─────────────
    // BALL TYPE V/V MANHOLE 16BAR
    const VV_주 = qtyRows
  .filter(r=>r.신규철거==='신규' && parseDia(r.관경)===dia && (r.주야||'주')==='주')
  .reduce((s,r)=>s+(Number(r.ventA)||0),0) * 2;
const VV_야 = qtyRows
  .filter(r=>r.신규철거==='신규' && parseDia(r.관경)===dia && (r.주야||'주')==='야')
  .reduce((s,r)=>s+(Number(r.ventA)||0),0) * 2;

    // ── 가설공사 (토사구간) ───────────────────────────
    const av주 = (주토사[dia]||0);
    const av야 = (야토사[dia]||0);
    const as주 = (주포장[dia]||0);
    const as야 = (야포장[dia]||0);
    const I토사 = 토사단위면적[dia]||0;

    // 주간 토사 — 엑셀: D=C(그대로), F=C*0.05, G=C/200 (도로측과 계수 다름)
    const 안전펜스주토사 = av주;
    const 지장물횡주토사 = ru(av주/200);
    const 지장물종주토사 = ru(av주*0.05);
    const 복공판주토사   = ru(av주/200);
    const 복공설치주토사 = ru(av주/200);
    const PP마대주토사   = ru(ru(av주/200) * I토사 * 0.5);
    const 콘패드주토사   = ru(av주*0.015);

    // 야간 토사
    const 안전펜스야토사 = av야;
    const 지장물횡야토사 = ru(av야/200);
    const 지장물종야토사 = ru(av야*0.05);
    const 복공판야토사   = ru(av야/200);
    const 복공설치야토사 = ru(av야/200);
    const PP마대야토사   = ru(ru(av야/200) * I토사 * 0.5);
    const 콘패드야토사   = ru(av야*0.015);

    // 주간 도로
    const 안전펜스주도로 = as주 * 2;
    const 지장물횡주도로 = ru(as주/200*2);
    const 지장물종주도로 = ru(as주*0.1);
    const 복공판주도로   = ru(as주/200*3);
    const 복공설치주도로 = ru(as주/200);
    const PP마대주도로   = ru(ru(as주/200) * I토사 * 0.5);
    const 콘패드주도로   = ru(as주*0.015);

    // 야간 도로
    const 안전펜스야도로 = as야 * 2;
    const 지장물횡야도로 = ru(as야/200*2);
    const 지장물종야도로 = ru(as야*0.1);
    const 복공판야도로   = ru(as야/200*3);
    const 복공설치야도로 = ru(as야/200);
    const PP마대야도로   = ru(ru(as야/200) * I토사 * 0.5);
    const 콘패드야도로   = ru(as야*0.015);

    관경별결과[dia] = {
      dia, M, AJ,
      // Foam Pad
      fp80: { 곡주:fp80곡주, 직주:fp80직주, 길이주:rd(fp80주,2), 곡야:fp80곡야, 직야:fp80직야, 길이야:rd(fp80야,2) },
      fp60: { 곡주:fp60곡주, 직주:fp60직주, 길이주:rd(fp60주,2), 곡야:fp60곡야, 직야:fp60직야, 길이야:rd(fp60야,2) },
      fp40: { 곡주:fp40곡주, 직주:fp40직주, 길이주:rd(fp40주,2), 곡야:fp40곡야, 직야:fp40직야, 길이야:rd(fp40야,2) },
      // 열수축재
      열수축: {
        수량주:열수축수량주, 길이주:열수축길이주, 특별주, 일반주,
        수량야:열수축수량야, 길이야:열수축길이야, 특별야, 일반야,
      },
      // PATCH
      patch: { 주:patch주, 야:patch야 },
      // PEX케이싱
      PEX: { 수량주:PEX수량주, 길이주:PEX길이주, 수량야:PEX수량야, 길이야:PEX길이야 },
      // Valve Manhole
      VV: { 주:VV_주, 야:VV_야 },
      // 가설 - 토사구간 주간
      토사주: {
        안전펜스:안전펜스주토사, 지장물횡:지장물횡주토사, 지장물종:지장물종주토사,
        복공판:복공판주토사, 복공설치:복공설치주토사, PP마대:PP마대주토사, 콘패드:콘패드주토사,
      },
      // 가설 - 토사구간 야간
      토사야: {
        안전펜스:안전펜스야토사, 지장물횡:지장물횡야토사, 지장물종:지장물종야토사,
        복공판:복공판야토사, 복공설치:복공설치야토사, PP마대:PP마대야토사, 콘패드:콘패드야토사,
      },
      // 가설 - 도로구간 주간
      도로주: {
        안전펜스:안전펜스주도로, 지장물횡:지장물횡주도로, 지장물종:지장물종주도로,
        복공판:복공판주도로, 복공설치:복공설치주도로, PP마대:PP마대주도로, 콘패드:콘패드주도로,
      },
      // 가설 - 도로구간 야간
      도로야: {
        안전펜스:안전펜스야도로, 지장물횡:지장물횡야도로, 지장물종:지장물종야도로,
        복공판:복공판야도로, 복공설치:복공설치야도로, PP마대:PP마대야도로, 콘패드:콘패드야도로,
      },
    };
  });

  return 관경별결과;
}
// ============================================================
// Foam Pad 통합 테이블 렌더링 (클래스 기반으로 통일)
// ============================================================
function renderFoamPadAndPEX() {
    const 관경별결과 = calculateUnitMaterial();
    const 사용관경 = DIA_LIST.filter(d =>
        관경별결과[d] && 관경별결과[d].M > 0
    );

    const fv  = v => (v && Number(v) !== 0) ? Number(v).toLocaleString() : '';
    const fvf = v => (v && Number(v) !== 0) ? Number(v).toFixed(2) : '';

    // ── 합계 헬퍼 ──────────────────────────────────────
    const sumFP = (key, k) => 사용관경.reduce((s, d) => {
        const r = 관경별결과[d];
        return s + (r && r[key] ? (r[key][k] || 0) : 0);
    }, 0);
    const sumPEX = k => 사용관경.reduce((s, d) => {
        const r = 관경별결과[d];
        return s + (r && r.PEX ? (r.PEX[k] || 0) : 0);
    }, 0);

    // ── 헤더 생성 ──────────────────────────────────────
    // calc-earth.js 패턴: 변수로 분리, 클래스 사용
    const thead = `
    <thead>
      <tr>
        <th class="col-dia" rowspan="3">관경</th>
        <th class="um-th-green1" colspan="6">── 80MM Foam Pad ──</th>
        <th class="um-th-blue1"  colspan="6">── 60MM Foam Pad ──</th>
        <th class="um-th-orange1"colspan="6">── 40MM Foam Pad ──</th>
        <th class="um-th-teal1"  colspan="4">── 열수축케이싱(PEX) ──</th>
      </tr>
      <tr>
        <th class="um-th-green1" colspan="3">주간</th>
        <th class="um-th-green2" colspan="3">야간</th>
        <th class="um-th-blue1"  colspan="3">주간</th>
        <th class="um-th-blue2"  colspan="3">야간</th>
        <th class="um-th-orange1"colspan="3">주간</th>
        <th class="um-th-orange2"colspan="3">야간</th>
        <th class="um-th-teal1"  colspan="2">주간</th>
        <th class="um-th-teal2"  colspan="2">야간</th>
      </tr>
      <tr>
        ${['곡관\n(EA)','직관\n(M)','길이\n(M)'].map(h =>
            `<th class="um-th-green1">${h}</th>`).join('')}
        ${['곡관\n(EA)','직관\n(M)','길이\n(M)'].map(h =>
            `<th class="um-th-green2">${h}</th>`).join('')}
        ${['곡관\n(EA)','직관\n(M)','길이\n(M)'].map(h =>
            `<th class="um-th-blue1">${h}</th>`).join('')}
        ${['곡관\n(EA)','직관\n(M)','길이\n(M)'].map(h =>
            `<th class="um-th-blue2">${h}</th>`).join('')}
        ${['곡관\n(EA)','직관\n(M)','길이\n(M)'].map(h =>
            `<th class="um-th-orange1">${h}</th>`).join('')}
        ${['곡관\n(EA)','직관\n(M)','길이\n(M)'].map(h =>
            `<th class="um-th-orange2">${h}</th>`).join('')}
        <th class="um-th-teal1">특별\n(10%)\nEA</th>
        <th class="um-th-teal1">일반\n(90%)\nEA</th>
        <th class="um-th-teal2">특별\n(10%)\nEA</th>
        <th class="um-th-teal2">일반\n(90%)\nEA</th>
      </tr>
    </thead>`;

    // ── 셀 생성 헬퍼 ───────────────────────────────────
    // calc-earth.js의 mkInp 패턴과 동일하게 클래스로
    const fpCells = (fp, bg1, bg2) => {
        fp = fp || {};
        return [
            `<td class="${bg1}">${fv(fp.곡주)}</td>`,
            `<td class="${bg1}">${fv(fp.직주)}</td>`,
            `<td class="${bg1}">${fvf(fp.길이주)}</td>`,
            `<td class="${bg2}">${fv(fp.곡야)}</td>`,
            `<td class="${bg2}">${fv(fp.직야)}</td>`,
            `<td class="${bg2}">${fvf(fp.길이야)}</td>`,
        ].join('');
    };

    const pexCells = (pex, bg1, bg2) => {
        pex = pex || {};
        const jt = pex.수량주 ? Math.ceil(pex.수량주  * 0.1) : 0;
        const ji = pex.수량주 ? Math.floor(pex.수량주 * 0.9) : 0;
        const yt = pex.수량야 ? Math.ceil(pex.수량야  * 0.1) : 0;
        const yi = pex.수량야 ? Math.floor(pex.수량야 * 0.9) : 0;
        return [
            `<td class="${bg1}">${jt || ''}</td>`,
            `<td class="${bg1}">${ji || ''}</td>`,
            `<td class="${bg2}">${yt || ''}</td>`,
            `<td class="${bg2}">${yi || ''}</td>`,
        ].join('');
    };

    // ── 합계 객체 ──────────────────────────────────────
    const mkSum = key => ({
        곡주:    sumFP(key, '곡주'),
        직주:    sumFP(key, '직주'),
        길이주:  sumFP(key, '길이주'),
        곡야:    sumFP(key, '곡야'),
        직야:    sumFP(key, '직야'),
        길이야:  sumFP(key, '길이야'),
    });
    const sumPEXObj = {
        수량주: sumPEX('수량주'),
        수량야: sumPEX('수량야'),
    };

    // ── 행 생성 (calc-earth 패턴: 합계 먼저) ──────────
    let bodyRows = `
    <tr class="tr-sum">
        <td class="col-dia">합계</td>
        ${fpCells(mkSum('fp80'), 'bg-green1', 'bg-green2')}
        ${fpCells(mkSum('fp60'), 'bg-blue1',  'bg-blue2')}
        ${fpCells(mkSum('fp40'), 'bg-orange1','bg-orange2')}
        ${pexCells(sumPEXObj,   'bg-teal1',  'bg-teal2')}
    </tr>`;

    사용관경.forEach(dia => {
        const r = 관경별결과[dia];
        if (!r) return;
        bodyRows += `
        <tr>
            <td class="col-dia">${dia}</td>
            ${fpCells(r.fp80, 'bg-green1', 'bg-green2')}
            ${fpCells(r.fp60, 'bg-blue1',  'bg-blue2')}
            ${fpCells(r.fp40, 'bg-orange1','bg-orange2')}
            ${pexCells(r.PEX, 'bg-teal1',  'bg-teal2')}
        </tr>`;
    });

    return `
    <div class="tbl-wrap">
        <table class="um-table">
            ${thead}
            <tbody>${bodyRows}</tbody>
        </table>
    </div>`;
}

// ============================================================
// 열배관 표지기 렌더링
// ============================================================
function renderHeatPipeMarker() {
    const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
    const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];
    const 관경별결과 = calculateUnitMaterial();
    const 사용관경 = DIA_LIST.filter(d => 관경별결과[d] && 관경별결과[d].M > 0);

    const fv = v => (v && Number(v) !== 0) ? Number(v).toLocaleString() : '';

    const 포장구간  = ['대도로','중도로','콘크리트','투수콘','보도'];
    const 비포장구간 = ['토사','하천','암','녹지'];

    const getMarkers = dia => {
        const rows = qtyRows.filter(r =>
    r.신규철거 === '신규' &&
    parseDia(r.관경) === dia
);
        const sumAJ = (구간list, 주야 = '주') => rows
            .filter(r => 구간list.includes(r.구간상태||'') && (r.주야||'주') === 주야)
            .reduce((s, r) => s + (Math.floor((Number(r.관로길이)||0) * 1.02) * 2), 0);
        const sumM = (구간list, 주야 = '주') => rows
            .filter(r => 구간list.includes(r.구간상태||'') && (r.주야||'주') === 주야)
            .reduce((s, r) => s + ((Number(r.관로길이)||0) * 2), 0);

        return {
            탑포장주:     sumAJ(포장구간,   '주'),
            탑비포장주:   sumAJ(비포장구간, '주'),
            탑포장야:     sumAJ(포장구간,   '야'),
            탑비포장야:   sumAJ(비포장구간, '야'),
            엘포장주:     sumAJ(포장구간,   '주'),
            엘비포장주:   sumAJ(비포장구간, '주'),
            엘포장야:     sumAJ(포장구간,   '야'),
            엘비포장야:   sumAJ(비포장구간, '야'),
            직포장주:     sumM(포장구간,    '주'),
            직비포장주:   sumM(비포장구간,  '주'),
            직포장야:     sumM(포장구간,    '야'),
            직비포장야:   sumM(비포장구간,  '야'),
            각120포장주:  sumM(포장구간,    '주'),
            각120비포장주:sumM(비포장구간,  '주'),
            D포장야:      sumM(포장구간,    '야'),
            D비포장야:    sumM(비포장구간,  '야'),
        };
    };

    // ── 헤더 (클래스 기반) ─────────────────────────────
     const thead = `
    <thead>
      <tr>
        <th class="col-dia" rowspan="2">관경</th>
        <th class="um-th-blue1"   colspan="2">─표지기 주(EA)</th>
        <th class="um-th-blue2"   colspan="2">─표지기 야(EA)</th>
        <th class="um-th-blue1"   colspan="2">┌표지기 주(EA)</th>
        <th class="um-th-blue2"   colspan="2">┌표지기 야(EA)</th>
        <th class="um-th-green1"  colspan="2">─표지기 주(EA)</th>
        <th class="um-th-green2"  colspan="2">─표지기 야(EA)</th>
        <th class="um-th-purple1" colspan="2">〈120°표지기(EA)</th>
        <th class="um-th-orange1" colspan="2">─D표지기 야(EA)</th>
      </tr>
      <tr>
        <th class="um-th-blue1">포장</th>   <th class="um-th-blue1">비포장</th>
        <th class="um-th-blue2">포장</th>   <th class="um-th-blue2">비포장</th>
        <th class="um-th-blue1">포장</th>   <th class="um-th-blue1">비포장</th>
        <th class="um-th-blue2">포장</th>   <th class="um-th-blue2">비포장</th>
        <th class="um-th-green1">포장</th>  <th class="um-th-green1">비포장</th>
        <th class="um-th-green2">포장</th>  <th class="um-th-green2">비포장</th>
        <th class="um-th-purple1">포장</th> <th class="um-th-purple1">비포장</th>
        <th class="um-th-orange1">포장</th> <th class="um-th-orange1">비포장</th>
      </tr>
    </thead>`;

    // ── 셀: 사진①처럼 흰색 기반, 값 있는 셀만 아주 연한 배경 ──
    const mkCells = m => `
        <td class="um-cell-blue-l">${fv(m.탑포장주)}</td>
        <td class="um-cell-blue-l">${fv(m.탑비포장주)}</td>
        <td class="um-cell-blue-m">${fv(m.탑포장야)}</td>
        <td class="um-cell-blue-m">${fv(m.탑비포장야)}</td>
        <td class="um-cell-blue-l">${fv(m.엘포장주)}</td>
        <td class="um-cell-blue-l">${fv(m.엘비포장주)}</td>
        <td class="um-cell-blue-m">${fv(m.엘포장야)}</td>
        <td class="um-cell-blue-m">${fv(m.엘비포장야)}</td>
        <td class="um-cell-green-l">${fv(m.직포장주)}</td>
        <td class="um-cell-green-l">${fv(m.직비포장주)}</td>
        <td class="um-cell-green-m">${fv(m.직포장야)}</td>
        <td class="um-cell-green-m">${fv(m.직비포장야)}</td>
        <td class="um-cell-purple-l">${fv(m.각120포장주)}</td>
        <td class="um-cell-purple-l">${fv(m.각120비포장주)}</td>
        <td class="um-cell-orange-l">${fv(m.D포장야)}</td>
        <td class="um-cell-orange-l">${fv(m.D비포장야)}</td>`;

    // ── 합계 ───────────────────────────────────────────
    const allMarkers = 사용관경.map(d => getMarkers(d));
    const sumK = key => allMarkers.reduce((s, m) => s + (m[key] || 0), 0);
    const sumObj = {
        탑포장주:     sumK('탑포장주'),    탑비포장주:   sumK('탑비포장주'),
        탑포장야:     sumK('탑포장야'),    탑비포장야:   sumK('탑비포장야'),
        엘포장주:     sumK('엘포장주'),    엘비포장주:   sumK('엘비포장주'),
        엘포장야:     sumK('엘포장야'),    엘비포장야:   sumK('엘비포장야'),
        직포장주:     sumK('직포장주'),    직비포장주:   sumK('직비포장주'),
        직포장야:     sumK('직포장야'),    직비포장야:   sumK('직비포장야'),
        각120포장주:  sumK('각120포장주'), 각120비포장주:sumK('각120비포장주'),
        D포장야:      sumK('D포장야'),     D비포장야:    sumK('D비포장야'),
    };

    // ── 바디 행 ────────────────────────────────────────
    let bodyRows = `
    <tr class="tr-sum">
        <td class="col-dia">합계</td>
        ${mkCells(sumObj)}
    </tr>`;

    사용관경.forEach(dia => {
        const m = getMarkers(dia);
        bodyRows += `
        <tr>
            <td class="col-dia">${dia}</td>
            ${mkCells(m)}
        </tr>`;
    });

    return `
    <div class="tbl-wrap">
        <table class="um-table">
            ${thead}
            <tbody>${bodyRows}</tbody>
        </table>
    </div>`;
}

// ============================================================
// 렌더링 함수
// ============================================================
function renderUnitMaterial() {
  const el = document.getElementById('cst-자재단위량');
  if (!el) return;

  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];

  if (qtyRows.length === 0) {
    el.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">' +
      '<span style="font-size:11px;font-weight:600;color:var(--t1)">▪ 자재단위량</span>' +
      '</div>' +
      '<div style="text-align:center;padding:40px;color:#999;font-size:12px">' +
      '⚠ 도엽별물량에 데이터를 입력하면 자재단위량이 자동 계산됩니다.' +
      '</div>';
    return;
  }

  const 관경별결과 = calculateUnitMaterial();

  // 사용된 관경만 필터
  const 사용관경 = DIA_LIST.filter(d => {
    const r = 관경별결과[d];
    return r && r.M > 0;
  });

  const fv = v => (v && Number(v) !== 0) ? Number(v).toLocaleString() : '';
  const fvf = v => (v && Number(v) !== 0) ? Number(v).toFixed(2) : '';

  // ── 합계 계산 ─────────────────────────────────────────
  const sumKey = (arr, fn) => arr.reduce((s,d) => { try { return s + (fn(d)||0); } catch(e) { return s; } }, 0);

  // ============================================================
  // 섹션별 테이블 생성 함수
  // ============================================================
  const thStyle = (bg='#37474F') =>
    `border:1px solid #b0b8c1;padding:3px 4px;background:${bg};color:#fff;
     font-size:8px;text-align:center;white-space:pre-line;line-height:1.3;min-width:55px`;
  const tdStyle = (bg='#fff', right=true) =>
    `border:1px solid #ddd;padding:3px 4px;text-align:${right?'right':'center'};
     font-size:9px;background:${bg}`;
  const stickyTh =
    `border:1px solid #b0b8c1;padding:4px 6px;background:#2C3E50;color:#fff;
     font-size:9px;min-width:45px;text-align:center;
     position:sticky;left:0;z-index:11`;
  const stickyTd = (bg='#fff') =>
    `border:1px solid #ddd;padding:3px 5px;text-align:center;font-size:9px;
     background:${bg};position:sticky;left:0;z-index:1`;

  const sectionTitle = (title, color='#1565C0') =>
    `<span class="cst-section-title" style="color:${color};border-color:${color}">${title}</span>`;

  const tableWrap = (content) =>
    `<div class="tbl-wrap">
    <table class="cst-table">${content}</table>
    </div>`;

  // ── 공통 관경 행 생성 ─────────────────────────────────
  const makeRows = (cols, rowFn, sumFn) => {
    let rows = '';
    // 합계 행
    let sumTr = `<tr style="background:#ECEFF1;font-weight:700">
      <td style="${stickyTd('#ECEFF1')}">합계</td>`;
    cols.forEach(c => {
      const v = sumFn(c.key);
      sumTr += `<td style="${tdStyle(c.bg||'#ECEFF1')}${v?';color:#1A237E':''}">
        ${c.fmt==='f' ? fvf(v) : fv(v)}</td>`;
    });
    sumTr += `</tr>`;
    rows += sumTr;

    사용관경.forEach((dia, idx) => {
        const r = 관경별결과[dia];
        if (!r) return;
        const bg = idx%2===0 ? '#fff' : '#F5F5F5';
      let tr = `<tr style="background:${bg}">
        <td style="${stickyTd(bg)}">${dia}</td>`;
      cols.forEach(c => {
        const v = rowFn(r, c.key);
        tr += `<td style="${tdStyle(c.bg||bg)}${v&&Number(v)>0?';color:#1A237E':''}">
          ${c.fmt==='f' ? fvf(v) : fv(v)}</td>`;
      });
      tr += `</tr>`;
      rows += tr;
    });
    return rows;
  };

  // ============================================================
  // ① 기본 배관 자재 (관로길이, 배관연장, Bend 등)
  // ============================================================
  const sec1Cols = [
    { key:'M',    label:'관로길이\n×2(m)',  bg:'#E3F2FD' },
    { key:'AJ',   label:'배관연장\n2%할증(m)', bg:'#BBDEFB' },
    { key:'bend90',  label:'Bend90°\n(EA)',  bg:'#E8F5E9' },
    { key:'bend22',  label:'Bend22.5°\n(EA)', bg:'#E8F5E9' },
    { key:'bend11',  label:'Bend11.25°\n(EA)', bg:'#E8F5E9' },
    { key:'TEE',  label:'TEE\n분기(EA)',  bg:'#FFF8E1' },
    { key:'REDUCER', label:'REDUCER\n(EA)', bg:'#FFF8E1' },
    { key:'EndCap',  label:'EndCap\n(EA)', bg:'#FFF8E1' },
    { key:'VV주',    label:'V/V\n주(EA)',   bg:'#FCE4EC' },
    { key:'VV야',    label:'V/V\n야(EA)',   bg:'#FCE4EC' },
    { key:'핫태핑',  label:'핫태핑\n(EA)',  bg:'#F3E5F5' },
    { key:'LineStopping', label:'Line\nStopping', bg:'#F3E5F5' },
    { key:'전기예열', label:'전기예열\n(EA)', bg:'#FBE9E7' },
    { key:'critical', label:'Critical\nPoint', bg:'#FBE9E7' },
    { key:'알루미늄', label:'알루미늄\n사다리', bg:'#E0F7FA' },
    { key:'인출단관', label:'인출단관\n(EA)', bg:'#E0F7FA' },
    { key:'보온관',  label:'보온관\n(EA)',  bg:'#E0F7FA' },
  ];

  const getBasicVal = (r, key) => {
  // ← 방어 코드 추가
  if (!r || r.dia === undefined) return 0;

  const rows = qtyRows.filter(rr =>
    rr.신규철거==='신규' &&
    parseDia(rr.관경) === r.dia
);
  const sum = (fn) => rows.reduce((s,rr)=>s+(Number(fn(rr))||0),0);
  switch(key) {
    case 'M':    return r.M || 0;
    case 'AJ':   return r.AJ || 0;
    case 'bend90': return sum(rr=>rr.bend90)*2;
    case 'bend22': return sum(rr=>rr.bend22)*2;
    case 'bend11': return sum(rr=>rr.bend11)*2;
    case 'TEE':  return sum(rr=>rr.tee)*2;
    case 'REDUCER': return sum(rr=>rr.reducer)*2;
    case 'EndCap':  return sum(rr=>rr.endCap)*2;
    case 'VV주': return (r.VV && r.VV.주) || 0;
    case 'VV야': return (r.VV && r.VV.야) || 0;
    case '핫태핑': return sum(rr=>rr.핫태핑)*2;
    case 'LineStopping': return sum(rr=>rr.lineStopping)*2;
    case '전기예열': return sum(rr=>rr.전기예열)*2;
    case 'critical': return sum(rr=>rr.critical);
    case '알루미늄': return sum(rr=>rr.알루미늄사다리);
    case '인출단관': return sum(rr=>rr.인출단관)*2;
    case '보온관': return sum(rr=>rr.보온관)*2;
    default: return 0;
  }
};

function renderPaveSection(관경별결과, 사용관경, tableWrap, thStyle, tdStyle, stickyTh, stickyTd, fv, fvf) {
    var p = (typeof G !== 'undefined') ? G.designs.find(function(x) { return x.id === G.curDesignId; }) : null;
    var qtyRows = (p && p.qtyRows) ? p.qtyRows : [];

    var 대도로구간 = ['대도로'];
    var 중도로구간 = ['중도로'];

    var 단위량 = {
        1100:7,1000:7,900:7,850:7,800:7,750:7,700:7,
        650:7,600:7,550:7,500:7,450:7,400:7,350:7,
        300:7,250:3.5,200:3.5,150:3.5,125:3.5,100:3.5,
        80:3.5,65:3.5,50:3.5,40:3.5,32:3.5,25:3.5,20:3.5
    };

    var getRow = function(dia, 구간list, 주야) {
        var rows = qtyRows.filter(function(r) {
    return r.신규철거 === '신규' &&
           parseDia(r.관경) === dia &&
           구간list.indexOf(r.구간상태||'') >= 0 &&
           (r.주야||'주') === 주야;
});
        var 신규관로   = rows.reduce(function(s,r){return s+(Number(r.관로길이)||0);},0);
        var 철거관로   = rows.reduce(function(s,r){return s+(Number(r.철거관로길이)||0);},0);
        var 단위       = 단위량[dia] || 7;
        var 신규포장   = Math.round(단위 * 신규관로);
        var 철거포장   = Math.round(단위 * 철거관로);
        var 신규철거량 = Math.round(신규포장 * 0.05);
        var 철거철거량 = Math.round(철거포장 * 0.05);
        return { 신규관로, 철거관로, 단위, 신규포장, 철거포장, 신규철거량, 철거철거량 };
    };

    // ── 사진② 스타일: 주간=파랑계열, 야간=주황계열 ──
    var makeTable = function(구간list, 주야) {
        var 도로명 = 구간list[0] === '대도로' ? '대도로' : '중도로';
        var isDay  = 주야 === '주';

        // 헤더 색상 클래스
        var thTitle  = isDay ? 'um-th-blue1'   : 'um-th-orange1';
        var thSub1   = isDay ? 'um-th-blue2'   : 'um-th-orange2';
        var thUnit   = isDay ? 'um-th-teal1'   : 'um-th-teal2';
        var thResult = isDay ? 'um-th-indigo'  : 'um-th-orange1';
        var thRed    = 'um-th-red1';

        // 셀 배경 클래스
        var tdNew    = isDay ? 'um-cell-blue-l'   : 'um-cell-orange-l';
        var tdOld    = isDay ? 'um-cell-blue-m'   : 'um-cell-orange-m';
        var tdUnit   = isDay ? 'um-cell-teal-l'   : 'um-cell-yellow-l';
        var tdResult = isDay ? 'um-cell-blue-d'   : 'um-cell-orange-d';
        var tdRed    = 'um-cell-pink-l';

        var thead =
            '<thead>' +
            '<tr>' +
            '<th class="' + thTitle + '" colspan="8">' +
            '절삭포장 ' + 도로명 + ' ' + 주야 +
            '</th></tr>' +
            '<tr>' +
            '<th class="col-dia">관경(A)</th>' +
            '<th class="' + thSub1  + '">신규관로길이(m)</th>' +
            '<th class="' + thSub1  + '">철거관로길이(m)</th>' +
            '<th class="' + thUnit  + '">단위량</th>' +
            '<th class="' + thResult+ '">신규포장(m2)</th>' +
            '<th class="' + thSub1  + '">철거(m2)</th>' +
            '<th class="' + thRed   + '">신규포장철거(m3)</th>' +
            '<th class="' + thRed   + '">철거포장철거(m3)</th>' +
            '</tr></thead>';

        // 합계
        var sumObj = {신규관로:0,철거관로:0,신규포장:0,철거포장:0,신규철거량:0,철거철거량:0};
        사용관경.forEach(function(dia) {
            var d = getRow(dia, 구간list, 주야);
            sumObj.신규관로   += d.신규관로;
            sumObj.철거관로   += d.철거관로;
            sumObj.신규포장   += d.신규포장;
            sumObj.철거포장   += d.철거포장;
            sumObj.신규철거량 += d.신규철거량;
            sumObj.철거철거량 += d.철거철거량;
        });

        var bodyRows =
            '<tr class="tr-sum">' +
            '<td class="col-dia">sum</td>' +
            '<td class="' + tdNew    + '">' + fv(sumObj.신규관로)   + '</td>' +
            '<td class="' + tdOld    + '">' + fv(sumObj.철거관로)   + '</td>' +
            '<td class="' + tdUnit   + '"></td>' +
            '<td class="' + tdResult + '">' + fv(sumObj.신규포장)   + '</td>' +
            '<td class="' + tdOld    + '">' + fv(sumObj.철거포장)   + '</td>' +
            '<td class="' + tdRed    + '">' + fv(sumObj.신규철거량) + '</td>' +
            '<td class="' + tdRed    + '">' + fv(sumObj.철거철거량) + '</td>' +
            '</tr>';

        사용관경.forEach(function(dia) {
            var d = getRow(dia, 구간list, 주야);
            bodyRows +=
                '<tr>' +
                '<td class="col-dia">'         + dia             + '</td>' +
                '<td class="' + tdNew    + '">' + fv(d.신규관로)   + '</td>' +
                '<td class="' + tdOld    + '">' + fv(d.철거관로)   + '</td>' +
                '<td class="' + tdUnit   + '">' + fvf(d.단위)      + '</td>' +
                '<td class="' + tdResult + '">' + fv(d.신규포장)   + '</td>' +
                '<td class="' + tdOld    + '">' + fv(d.철거포장)   + '</td>' +
                '<td class="' + tdRed    + '">' + fv(d.신규철거량) + '</td>' +
                '<td class="' + tdRed    + '">' + fv(d.철거철거량) + '</td>' +
                '</tr>';
        });

        return '<div class="tbl-wrap">' +
               '<table class="um-table">' +
               thead + '<tbody>' + bodyRows + '</tbody>' +
               '</table></div>';
    };

    var 대도로주 = makeTable(대도로구간, '주');
    var 대도로야 = makeTable(대도로구간, '야');
    var 중도로주 = makeTable(중도로구간, '주');
    var 중도로야 = makeTable(중도로구간, '야');

    return '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start">' +
           '<div style="flex:1;min-width:280px">' + 대도로주 + '</div>' +
           '<div style="flex:1;min-width:280px">' + 대도로야 + '</div>' +
           '<div style="flex:1;min-width:280px">' + 중도로주 + '</div>' +
           '<div style="flex:1;min-width:280px">' + 중도로야 + '</div>' +
           '</div>';
}

window.umTab = function(id, btn) {
  var contents = document.querySelectorAll('#um-fp, #um-const, #um-pave, #um-etc');
  contents.forEach(function(el) { el.classList.remove('on'); });
  var target = document.getElementById(id);
  if (target) target.classList.add('on');
  var bar = btn.closest('.tab-bar');
  if (bar) {
    bar.querySelectorAll('.tab-btn').forEach(function(b) { b.classList.remove('on'); });
  }
  btn.classList.add('on');
};

  const sec1Head = `<tr>
    <th style="${stickyTh}">관경</th>
    ${sec1Cols.map(c=>`<th style="${thStyle()}">${c.label}</th>`).join('')}
  </tr>`;

  const sec1Rows = makeRows(
  sec1Cols,
  (r,k) => getBasicVal(r,k),
  (k) => sumKey(사용관경, d => {
    const r = 관경별결과[d];
    return r ? getBasicVal(r, k) : 0;  // ← undefined 방어
  })
);

  // ============================================================
  // ② Foam Pad (80mm / 60mm / 40mm)
  // ============================================================
  const makeFPTable = (mm, fpKey, color) => {
    const cols = [
      { key:'곡주', label:`곡관부\n주(EA)`,   bg:'#E8F5E9' },
      { key:'직주', label:`직관부\n주(M)`,    bg:'#C8E6C9' },
      { key:'길이주',label:`설치길이\n주(M)`, bg:'#A5D6A7', fmt:'f' },
      { key:'곡야', label:`곡관부\n야(EA)`,   bg:'#FFF8E1' },
      { key:'직야', label:`직관부\n야(M)`,    bg:'#FFF9C4' },
      { key:'길이야',label:`설치길이\n야(M)`, bg:'#FFF59D', fmt:'f' },
    ];
    const head = `<tr>
      <th style="${stickyTh}">관경</th>
      ${cols.map(c=>`<th style="${thStyle(color)}">${c.label}</th>`).join('')}
    </tr>`;
    const rows = makeRows(
        cols,
        (r, k) => r && r[fpKey] ? r[fpKey][k] : 0,
        (k) => sumKey(사용관경, d => { const r = 관경별결과[d]; return r && r[fpKey] ? r[fpKey][k] : 0; })
    );
    return tableWrap(`<thead style="position:sticky;top:0;z-index:10">${head}</thead><tbody>${rows}</tbody>`);
  };

   // ============================================================
  // ③ 열수축재 W300 + PATCH (클래스 기반)
  // ============================================================
  const 열수축Cols = [
    { key:'수량주',  label:'수량\n주(EA)',       thCls:'um-th-blue1',  tdCls:'um-cell-blue-l',  fmt:'n' },
    { key:'길이주',  label:'설치길이\n주(M)',    thCls:'um-th-blue1',  tdCls:'um-cell-blue-l',  fmt:'f' },
    { key:'특별주',  label:'특별(10%)\n주(EA)',  thCls:'um-th-blue2',  tdCls:'um-cell-blue-m',  fmt:'n' },
    { key:'일반주',  label:'일반(90%)\n주(EA)',  thCls:'um-th-blue2',  tdCls:'um-cell-blue-m',  fmt:'n' },
    { key:'patch주', label:'PATCH\n주(EA)',       thCls:'um-th-indigo', tdCls:'um-cell-blue-d',  fmt:'n' },
    { key:'수량야',  label:'수량\n야(EA)',        thCls:'um-th-pink1',  tdCls:'um-cell-pink-l',  fmt:'n' },
    { key:'길이야',  label:'설치길이\n야(M)',     thCls:'um-th-pink1',  tdCls:'um-cell-pink-l',  fmt:'f' },
    { key:'특별야',  label:'특별(10%)\n야(EA)',   thCls:'um-th-pink2',  tdCls:'um-cell-pink-m',  fmt:'n' },
    { key:'일반야',  label:'일반(90%)\n야(EA)',   thCls:'um-th-pink2',  tdCls:'um-cell-pink-m',  fmt:'n' },
    { key:'patch야', label:'PATCH\n야(EA)',        thCls:'um-th-red1',   tdCls:'um-cell-pink-d',  fmt:'n' },
  ];

  const get열수축Val = (r, k) => {
    if (!r) return 0;
    if (k === 'patch주') return r.patch ? r.patch.주 : 0;
    if (k === 'patch야') return r.patch ? r.patch.야 : 0;
    return r.열수축 ? r.열수축[k] : 0;
  };

  const build열수축Table = () => {
    const thead = `
    <thead>
      <tr>
        <th class="col-dia">관경</th>
        ${열수축Cols.map(c => `<th class="${c.thCls}">${c.label}</th>`).join('')}
      </tr>
    </thead>`;

    const sumRow = `
    <tr class="tr-sum">
      <td class="col-dia">합계</td>
      ${열수축Cols.map(c => {
        const v = sumKey(사용관경, d => {
          const r = 관경별결과[d];
          return r ? get열수축Val(r, c.key) : 0;
        });
        return `<td class="${c.tdCls}">${c.fmt === 'f' ? fvf(v) : fv(v)}</td>`;
      }).join('')}
    </tr>`;

    const dataRows = 사용관경.map(dia => {
      const r = 관경별결과[dia];
      if (!r) return '';
      return `
      <tr>
        <td class="col-dia">${dia}</td>
        ${열수축Cols.map(c => {
          const v = get열수축Val(r, c.key);
          return `<td class="${c.tdCls}">${c.fmt === 'f' ? fvf(v) : fv(v)}</td>`;
        }).join('')}
      </tr>`;
    }).join('');

    return `
    <div class="tbl-wrap">
      <table class="um-table">
        ${thead}
        <tbody>${sumRow}${dataRows}</tbody>
      </table>
    </div>`;
  };

  // ============================================================
  // ④ 열수축케이싱 PEX (클래스 기반)
  // ============================================================
  const PEXCols = [
    { key:'수량주', label:'수량\n주(EA)',     thCls:'um-th-teal1', tdCls:'um-cell-teal-l',   fmt:'n' },
    { key:'길이주', label:'설치길이\n주(M)',  thCls:'um-th-teal1', tdCls:'um-cell-teal-l',   fmt:'f' },
    { key:'수량야', label:'수량\n야(EA)',     thCls:'um-th-teal2', tdCls:'um-cell-yellow-l', fmt:'n' },
    { key:'길이야', label:'설치길이\n야(M)',  thCls:'um-th-teal2', tdCls:'um-cell-yellow-l', fmt:'f' },
  ];

  const buildPEXTable = () => {
    const thead = `
    <thead>
      <tr>
        <th class="col-dia">관경</th>
        ${PEXCols.map(c => `<th class="${c.thCls}">${c.label}</th>`).join('')}
      </tr>
    </thead>`;

    const sumRow = `
    <tr class="tr-sum">
      <td class="col-dia">합계</td>
      ${PEXCols.map(c => {
        const v = sumKey(사용관경, d => {
          const r = 관경별결과[d];
          return r && r.PEX ? r.PEX[c.key] : 0;
        });
        return `<td class="${c.tdCls}">${c.fmt === 'f' ? fvf(v) : fv(v)}</td>`;
      }).join('')}
    </tr>`;

    const dataRows = 사용관경.map(dia => {
      const r = 관경별결과[dia];
      if (!r) return '';
      return `
      <tr>
        <td class="col-dia">${dia}</td>
        ${PEXCols.map(c => {
          const v = r.PEX ? r.PEX[c.key] : 0;
          return `<td class="${c.tdCls}">${c.fmt === 'f' ? fvf(v) : fv(v)}</td>`;
        }).join('')}
      </tr>`;
    }).join('');

    return `
    <div class="tbl-wrap">
      <table class="um-table">
        ${thead}
        <tbody>${sumRow}${dataRows}</tbody>
      </table>
    </div>`;
  };

  // ============================================================
  // ⑤ 가설공사 (클래스 기반)
  // ============================================================
  const make가설Table = (섹션Key, thClass) => {
    const cols = [
      { key:'안전펜스', label:'안전펜스\n(M)',          tdCls:'um-cell-blue-l'   },
      { key:'지장물횡', label:'지장물매달기\n횡(개소)',  tdCls:'um-cell-blue-m'   },
      { key:'지장물종', label:'지장물매달기\n종길이(m)', tdCls:'um-cell-blue-d'   },
      { key:'복공판',   label:'복공판\n(개소)',          tdCls:'um-cell-green-l'  },
      { key:'복공설치', label:'복공판설치\n(개소)',      tdCls:'um-cell-green-m'  },
      { key:'PP마대',   label:'PP마대\n(개소)',          tdCls:'um-cell-orange-l' },
      { key:'콘패드',   label:'콘크리트\nPAD(개소)',     tdCls:'um-cell-orange-m' },
    ];

    const thead = `
    <thead>
      <tr>
        <th class="col-dia">관경</th>
        ${cols.map(c => `<th class="${thClass}">${c.label}</th>`).join('')}
      </tr>
    </thead>`;

    const sumRow = `
    <tr class="tr-sum">
      <td class="col-dia">합계</td>
      ${cols.map(c => {
        const v = sumKey(사용관경, d => {
          const r = 관경별결과[d];
          return r && r[섹션Key] ? (r[섹션Key][c.key] || 0) : 0;
        });
        return `<td class="${c.tdCls}">${fv(v)}</td>`;
      }).join('')}
    </tr>`;

    const dataRows = 사용관경.map(dia => {
      const r = 관경별결과[dia];
      if (!r) return '';
      return `
      <tr>
        <td class="col-dia">${dia}</td>
        ${cols.map(c => {
          const v = r[섹션Key] ? (r[섹션Key][c.key] || 0) : 0;
          return `<td class="${c.tdCls}">${fv(v)}</td>`;
        }).join('')}
      </tr>`;
    }).join('');

    return `
    <div class="tbl-wrap">
      <table class="um-table">
        ${thead}
        <tbody>${sumRow}${dataRows}</tbody>
      </table>
    </div>`;
  };

  // ============================================================
  // 최종 HTML 조합 - 하위 탭 구조
  // ============================================================
  const subTabs = [
    { id:'um-fp',    label:'① Foam Pad + PEX' },
    { id:'um-const', label:'② 가설공사' },
    { id:'um-pave',  label:'③ 포장공사' },
    { id:'um-etc',   label:'④ 기타' },
  ];

  const tabBtns = subTabs.map(function(t, i) {
    return '<button class="tab-btn' + (i === 0 ? ' on' : '') +
           '" onclick="umTab(\'' + t.id + '\',this)">' + t.label + '</button>';
  }).join('');

  let html =
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">' +
    '<span style="font-size:12px;font-weight:700;color:var(--t1)">▪ 자재단위량</span>' +
    '<button class="btn-ghost" style="font-size:10px;padding:4px 10px"' +
    ' onclick="exportUnitMaterialExcel()">↓ 엑셀 내보내기</button>' +
    '</div>';

  html += '<div class="tab-bar" style="max-width:100%;margin-bottom:10px">' + tabBtns + '</div>';

  // ── 탭1: Foam Pad + PEX ──────────────────────────────
  html += '<div id="um-fp" class="tab-content on">';
  html += sectionTitle('Foam Pad (80/60/40mm) + 열수축케이싱(PEX타입)', '#2E7D32');
  html += renderFoamPadAndPEX();
  html += '</div>';

  // ── 탭2: 가설공사 ────────────────────────────────────
  html += '<div id="um-const" class="tab-content">';
  html += sectionTitle('가설공사 - 토사구간 (주간)', '#BF360C');
  html += make가설Table('토사주', 'um-th-orange1');
  html += sectionTitle('가설공사 - 토사구간 (야간)', '#B71C1C');
  html += make가설Table('토사야', 'um-th-orange2');
  html += sectionTitle('가설공사 - 도로구간 (주간)', '#1A237E');
  html += make가설Table('도로주', 'um-th-indigo');
  html += sectionTitle('가설공사 - 도로구간 (야간)', '#0D47A1');
  html += make가설Table('도로야', 'um-th-blue1');
  html += '</div>';

  // ── 탭3: 포장공사 ────────────────────────────────────
  html += '<div id="um-pave" class="tab-content">';
  html += sectionTitle('포장공사', '#1565C0');
  html += renderPaveSection(관경별결과, 사용관경, tableWrap, thStyle, tdStyle, stickyTh, stickyTd, fv, fvf);
  html += '</div>';

  // ── 탭4: 기타 ────────────────────────────────────────
  html += '<div id="um-etc" class="tab-content">';
  html += sectionTitle('① 열배관 표지기', '#1565C0');
  html += renderHeatPipeMarker();
  html += sectionTitle('② 열수축재(W300) + PATCH(WPCP-30)', '#4527A0');
  html += build열수축Table();
  html += sectionTitle('③ 열수축케이싱 PEX 요약', '#00695C');
  html += buildPEXTable();
  html += '</div>';

  el.innerHTML = html;
}

// ============================================================
// 엑셀 내보내기
// ============================================================
function exportUnitMaterialExcel() {
  if (typeof XLSX === 'undefined') {
    if (typeof toast !== 'undefined') toast('⚠ SheetJS 필요');
    return;
  }

  const 관경별결과 = calculateUnitMaterial();
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];

  const 사용관경 = DIA_LIST.filter(d => 관경별결과[d] && 관경별결과[d].M > 0);

  const wb = XLSX.utils.book_new();

  // ── 시트1: 기본배관 ───────────────────────────────────
  const sh1 = [
    ['관경','관로길이×2(m)','배관연장2%할증(m)',
     'Bend90(EA)','Bend22.5(EA)','Bend11.25(EA)',
     'TEE(EA)','REDUCER(EA)','EndCap(EA)',
     'V/V주(EA)','V/V야(EA)','핫태핑(EA)','LineStopping(EA)',
     '전기예열(EA)','CriticalPoint','알루미늄사다리','인출단관(EA)','보온관(EA)']
  ];
  사용관경.forEach(dia => {
    const r = 관경별결과[dia];
    const rows = qtyRows.filter(rr =>
  rr.신규철거==='신규' &&
  parseDia(rr.관경) === dia
);
    const sum = fn => rows.reduce((s,rr)=>s+(fn(rr)||0),0);
    sh1.push([
      dia, r.M, r.AJ,
      sum(rr=>Number(rr.bend90))*2,
      sum(rr=>Number(rr.bend22))*2,
      sum(rr=>Number(rr.bend11))*2,
      sum(rr=>Number(rr.tee))*2,
      sum(rr=>Number(rr.reducer))*2,
      sum(rr=>Number(rr.endCap))*2,
      r.VV.주, r.VV.야,
      sum(rr=>Number(rr.핫태핑))*2,
      sum(rr=>Number(rr.lineStopping))*2,
      sum(rr=>Number(rr.전기예열))*2,
      sum(rr=>Number(rr.critical)),
      sum(rr=>Number(rr.알루미늄사다리)),
      sum(rr=>Number(rr.인출단관))*2,
      sum(rr=>Number(rr.보온관))*2,
    ]);
  });
  const ws1 = XLSX.utils.aoa_to_sheet(sh1);
  XLSX.utils.book_append_sheet(wb, ws1, '배관자재');

  // ── 시트2: Foam Pad ───────────────────────────────────
  const sh2 = [
    ['관경',
     'FP80곡주(EA)','FP80직주(M)','FP80길이주(M)',
     'FP80곡야(EA)','FP80직야(M)','FP80길이야(M)',
     'FP60곡주(EA)','FP60직주(M)','FP60길이주(M)',
     'FP60곡야(EA)','FP60직야(M)','FP60길이야(M)',
     'FP40곡주(EA)','FP40직주(M)','FP40길이주(M)',
     'FP40곡야(EA)','FP40직야(M)','FP40길이야(M)']
  ];
  사용관경.forEach(dia => {
    const r = 관경별결과[dia];
    sh2.push([
      dia,
      r.fp80.곡주, r.fp80.직주, r.fp80.길이주,
      r.fp80.곡야, r.fp80.직야, r.fp80.길이야,
      r.fp60.곡주, r.fp60.직주, r.fp60.길이주,
      r.fp60.곡야, r.fp60.직야, r.fp60.길이야,
      r.fp40.곡주, r.fp40.직주, r.fp40.길이주,
      r.fp40.곡야, r.fp40.직야, r.fp40.길이야,
    ]);
  });
  const ws2 = XLSX.utils.aoa_to_sheet(sh2);
  XLSX.utils.book_append_sheet(wb, ws2, 'FoamPad');

  // ── 시트3: 열수축재+PATCH+PEX ─────────────────────────
  const sh3 = [
    ['관경',
     '열수축수량주(EA)','열수축길이주(M)','특별주(EA)','일반주(EA)','PATCH주(EA)',
     '열수축수량야(EA)','열수축길이야(M)','특별야(EA)','일반야(EA)','PATCH야(EA)',
     'PEX수량주(EA)','PEX길이주(M)','PEX수량야(EA)','PEX길이야(M)']
  ];
  사용관경.forEach(dia => {
    const r = 관경별결과[dia];
    sh3.push([
      dia,
      r.열수축.수량주, r.열수축.길이주, r.열수축.특별주, r.열수축.일반주, r.patch.주,
      r.열수축.수량야, r.열수축.길이야, r.열수축.특별야, r.열수축.일반야, r.patch.야,
      r.PEX.수량주, r.PEX.길이주, r.PEX.수량야, r.PEX.길이야,
    ]);
  });
  const ws3 = XLSX.utils.aoa_to_sheet(sh3);
  XLSX.utils.book_append_sheet(wb, ws3, '열수축재_PEX');

  // ── 시트4: 가설공사 ───────────────────────────────────
  const sh4 = [
    ['관경',
     '토사주_안전펜스(M)','토사주_지장물횡(개소)','토사주_지장물종(m)',
     '토사주_복공판(개소)','토사주_복공설치(개소)','토사주_PP마대(개소)','토사주_콘패드(개소)',
     '토사야_안전펜스(M)','토사야_지장물횡(개소)','토사야_지장물종(m)',
     '토사야_복공판(개소)','토사야_복공설치(개소)','토사야_PP마대(개소)','토사야_콘패드(개소)',
     '도로주_안전펜스(M)','도로주_지장물횡(개소)','도로주_지장물종(m)',
     '도로주_복공판(개소)','도로주_복공설치(개소)','도로주_PP마대(개소)','도로주_콘패드(개소)',
     '도로야_안전펜스(M)','도로야_지장물횡(개소)','도로야_지장물종(m)',
     '도로야_복공판(개소)','도로야_복공설치(개소)','도로야_PP마대(개소)','도로야_콘패드(개소)']
  ];
  사용관경.forEach(dia => {
    const r = 관경별결과[dia];
    sh4.push([
      dia,
      r.토사주.안전펜스, r.토사주.지장물횡, r.토사주.지장물종,
      r.토사주.복공판, r.토사주.복공설치, r.토사주.PP마대, r.토사주.콘패드,
      r.토사야.안전펜스, r.토사야.지장물횡, r.토사야.지장물종,
      r.토사야.복공판, r.토사야.복공설치, r.토사야.PP마대, r.토사야.콘패드,
      r.도로주.안전펜스, r.도로주.지장물횡, r.도로주.지장물종,
      r.도로주.복공판, r.도로주.복공설치, r.도로주.PP마대, r.도로주.콘패드,
      r.도로야.안전펜스, r.도로야.지장물횡, r.도로야.지장물종,
      r.도로야.복공판, r.도로야.복공설치, r.도로야.PP마대, r.도로야.콘패드,
    ]);
  });
  const ws4 = XLSX.utils.aoa_to_sheet(sh4);
  XLSX.utils.book_append_sheet(wb, ws4, '가설공사');

  const ds = new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb, `자재단위량_${ds}.xlsx`);
  if (typeof toast !== 'undefined') toast('✅ 자재단위량 엑셀 내보내기 완료');
}