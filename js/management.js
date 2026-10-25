// ============================================================
// management.js  —  관리비합계 계산 로직
// qtyRows(도엽별물량)에서 실시간으로 데이터를 읽어 계산
// ============================================================

// ── 자재단위량 상수 (data_only 추출) ──────────────────────
// 행107: D=0, O=100(안전펜스야간), AA=29, AB=57(가드레일설치), AC=27.65, AD=55.3(가드레일이동)
// 행74: D=200(포장구간주간 설치길이합계)
// 행149(550A) S=6, 행151(450A) S=10, 행153(350A) S=1, 행155(250A) S=2, 행157(150A) S=2
const 자재단위량_안전 = {
  D74:  200,   // 포장구간 주간 설치길이
  O74:  660,   // 포장구간 주간 설치길이2 (O74=N74*2)
  D107: 0,     // 포장구간 야간
  O107: 100,   // 야간 설치길이
  Z107: 72,    // 비포장 야간
  AH107: 0,    // 가드레일 야간
  AA107: 29,   // 가드레일설치주간
  AB107: 57,   // 가드레일설치야간→주간합(AB107)
  AC107: 27.65,// 가드레일이동주간
  AD107: 55.3, // 가드레일이동야간→주간합(AD107)
  AI107: 0,    // 가드레일설치야간
  AJ107: 0,
  AK107: 0,    // 가드레일이동야간
  AL107: 0,
  // 교통안내간판 S149=6, PE드럼 S151=10, 쏠라경광등 S153=1, 쏠라유도등 S155=2, 쏠라갈매기 S157=2
  S149: 6, S151: 10, S153: 1, S155: 2, S157: 2,
  V160: 0,   // 로봇신호수
  O142: 0,   // 위험표지판 입상용
};

// 자재집계표 J35, J37 (폐기물)
const 자재집계표_폐기물 = { J35: 508, J37: 87 };

// ── qtyRows에서 관리비 데이터 추출 ────────────────────────
function getManagementDataFromQtyRows() {
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];

  let 포장구간관로 = 0;   // AR열 = 포장구간 관로길이 총계
  let 포장제외관로 = 0;   // AU열 = 포장제외 관로길이 총계

  qtyRows.forEach(r => {
    const len = Number(r.관로길이) || 0;
    if (!len || r.신규철거 !== '신규') return;
    const 구간 = r.구간상태 || '';
    const 포장 = ['대도로','중도로','콘크리트','투수콘','보도'];
    const 비포장 = ['토사','녹지','하천','암','하천횡단'];
    if (포장.includes(구간))   포장구간관로 += len;
    if (비포장.includes(구간)) 포장제외관로 += len;
  });

  return { 포장구간관로, 포장제외관로 };
}

// ── 공통물량 참조 ────────────────────────────────────────
// commonRows: 도엽(설계 행) 하나당 하나씩 있는 배열 — subsidiary.js에서 이미 확인된 구조.
// 공사기간/도면개수/가시설검토/공사안내표지판 등은 도엽별이 아니라 프로젝트 전체 단일값이라
// commonRows[0]의 필드로 저장된다고 가정(추후 실제 필드명 확인 필요).
function getCommonVal(fieldName) {
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const commonRows = (p && p.commonRows) ? p.commonRows : [];
  return commonRows.reduce((s,r)=>s+(Number(r[fieldName])||0), 0);
}

// ── 토공합계 되메우기 참조 ────────────────────────────────
function get토공합계되메우기() {
  if (typeof calculateEarthwork === 'function') {
    const rows = calculateEarthwork();
    return rows
      .filter(r => r.구분 && r.구분.startsWith('되메우기'))
      .reduce((s,r) => s + (Number(r.총계)||0), 0);
  }
  return 0; // calc-earth.js 미로딩 시 0 (하드코딩 fallback 제거)
}

// ── 비파괴검사 참조 ─────────────────────────────────────
function get비파괴데이터() {
  if (typeof calculateNDT === 'function') {
    return calculateNDT();
  }
  // fallback: data_only 추출값
  return {
    RT_내부주:  0,  RT_내부야:  96,
    PAUT_주:    264.3046, PAUT_야: 0,
    PT_주:      1.8502,   PT_야:   0.0804,
    MT_주:      0,        MT_야:   0,
    필름:       96,
  };
}

// ── 계산 메인 ────────────────────────────────────────────
function calculateManagement() {
  const { 포장구간관로, 포장제외관로 } = getManagementDataFromQtyRows();
  const 총관로 = 포장구간관로 + 포장제외관로;

  const 공사기간   = getCommonVal('공사기간') || 16;
  const 신규도면수 = getCommonVal('신규대지도면개수') || 23;
  const 추가도면수 = getCommonVal('추가인입도면개수') || 0;
  const 가시설검토 = getCommonVal('가시설구조검토') || 1;
  const 공사안내표 = getCommonVal('공사안내표지판') || 2;
  const 위험표지판 = getCommonVal('하천부위험표지판') || 0;
  const 품질관리자수 = getCommonVal('품질관리자') || 0;

  const ndt = get비파괴데이터();
  const 되메우기합계 = get토공합계되메우기();

  // WLU 통신비/가입비 — 관리비합계!D73/D74 = SUM(부대공합계!K22:N22)*6 / SUM(K22:N22)
  // K22:N22 = WLU2CH_옥내+WLU2CH_옥외+WLU4CH_옥내+WLU4CH_옥외
  const WLU합계 = (typeof getSubsidiaryDataFromQtyRows === 'function')
    ? (() => {
        const d = getSubsidiaryDataFromQtyRows();
        return (d.WLU2CH_옥내||0)+(d.WLU2CH_옥외||0)+(d.WLU4CH_옥내||0)+(d.WLU4CH_옥외||0);
      })()
    : 0;

  // ── 품질관리 계산 ────────────────────────────────────
  // 현장밀도시험: ROUNDUP(AU/400) + ROUNDUP(AR/400)
  const 현장밀도 = Math.ceil(포장제외관로 / 400) + Math.ceil(포장구간관로 / 400);
  // 채가름시험: ROUNDUP(토공합계E10~E17/50000)*1회×기간
  const 채가름 = Math.ceil(되메우기합계 / 50000) + Math.round(공사기간 / 3);
  // 아스콘 코어채취: IF(아스콘구간>0, 1) + ROUNDUP((아스콘-100)/300)
  const 아스콘길이 = 포장구간관로;  // AR6
  const 아스콘코어 = (아스콘길이 > 0 ? 1 : 0)
    + Math.ceil(아스콘길이 <= 100 ? 0 : (아스콘길이 - 100) / 300);
  // 기량시험: 용접공=INT(공사기간/6*0.6*6), 보온공=INT(공사기간/6*0.4*6)
  const 용접공기량 = Math.trunc(공사기간 / 6 * 0.6 * 6);
  const 보온공기량 = Math.trunc(공사기간 / 6 * 0.4 * 6);

  // ── 측량 계산 ────────────────────────────────────────
  // AR=포장구간, AU=포장제외구간 (km 단위)
  const 포장_km = 포장구간관로 / 1000;
  const 비포장_km = 포장제외관로 / 1000;
  // 평면기준점: H64=공통물량E5(신규도면수), I64=H64*3
  const 평면기준점_시가지 = 신규도면수 * 3;
  const 평면기준점_평지   = 추가도면수 * 3;
  // 지하시설물도작성 시가지=L60, 교외지=L61
  const GIS_시가지 = 포장_km;      // L60=AR/1000
  const GIS_교외지 = 비포장_km;    // L61=AU/1000
  // 도면제작편집: ROUNDUP(0.45*0.55*N60,0)
  const 도면수_시가지 = 신규도면수;  // N60=공통물량E6? 실제=0, N61=E5=23
  const 도면수_교외지 = 신규도면수;  // N61=E5=23
  const 도면제작_시가지 = Math.ceil(0.45 * 0.55 * 추가도면수);   // N60=0
  const 도면제작_교외지 = Math.ceil(0.45 * 0.55 * 신규도면수);   // N61=23
  const 최종출력        = Math.ceil(0.45 * 0.55 * (신규도면수 + 추가도면수));
  // 준공도면: ROUNDUP(L60/0.3) = ROUNDUP(AR/1000/0.3)
  const 준공도면 = 포장_km > 0 ? Math.ceil(포장_km / 0.3) : 0;

  // ── 결과 행 배열 ────────────────────────────────────
  const rows = [
    // 안전관리비
    { 구분:'__HEADER__', 규격:'안전관리비', 수량:0, 단위:'' },
    { 구분:'위험표지판',                        규격:'입상용',           수량:자재단위량_안전.O142,   단위:'EA' },
    { 구분:'위험표지판',                        규격:'중형',             수량:위험표지판,             단위:'EA' },
    { 구분:'트렌치보호용가드레일설치및철거',       규격:'H-200*200*8*12',  수량:자재단위량_안전.AA107+자재단위량_안전.AB107, 단위:'M' },
    { 구분:'트렌치보호용가드레일설치및철거(야간)', 규격:'H-200*200*8*12',  수량:자재단위량_안전.AI107+자재단위량_안전.AJ107, 단위:'M' },
    { 구분:'트렌치보호용가드레일 이동설치/철거',   규격:'H-200*200*8*12',  수량:자재단위량_안전.AC107+자재단위량_안전.AD107, 단위:'' },
    { 구분:'트렌치보호용가드레일 이동설치/철거(야간)',규격:'H-200*200*8*12',수량:자재단위량_안전.AK107+자재단위량_안전.AL107, 단위:'' },
    { 구분:'안전휀스(PE)',                      규격:'1.5×0.9',         수량:자재단위량_안전.D74+자재단위량_안전.O74+자재단위량_안전.D107+자재단위량_안전.O107, 단위:'M' },
    { 구분:'윙카',                              규격:'2회사용',          수량:자재단위량_안전.D74+자재단위량_안전.O74+자재단위량_안전.D107+자재단위량_안전.O107+자재단위량_안전.Z107+자재단위량_안전.AH107, 단위:'M' },
    { 구분:'공사안내표지판',                     규격:'900×1800',        수량:공사안내표,             단위:'EA' },
    { 구분:'교통안전처리인',                     규격:'주간',             수량:288,                   단위:'Hr' },  // 배열수식
    { 구분:'교통안전처리인',                     규격:'야간',             수량:96,                    단위:'Hr' },  // 배열수식
    { 구분:'교통안내간판(전면반사)',               규격:'900×1800',        수량:자재단위량_안전.S149,   단위:'EA' },
    { 구분:'PE드럼(분리형)',                     규격:'∮500×800MM',      수량:자재단위량_안전.S151,   단위:'EA' },
    { 구분:'쏠라장방형경광등(야간용)',             규격:'1190×300×155MM',  수량:자재단위량_안전.S153,   단위:'EA' },
    { 구분:'쏠라LED안전유도등(공사안내)',          규격:'900×1800',        수량:자재단위량_안전.S155,   단위:'EA' },
    { 구분:'쏠라LED방향표지등(쏠라갈매기)',        규격:'450×600MM',       수량:자재단위량_안전.S157,   단위:'EA' },
    { 구분:'로봇신호수(AC/DC겸용)',               규격:'양쪽팔구동',       수량:자재단위량_안전.V160,   단위:'일' },
    { 구분:'가설구조물 안전성 확보비용',           규격:'가시설 구조검토비 (기술사 날인)', 수량:가시설검토, 단위:'' },
    // 품질관리
    { 구분:'__HEADER__', 규격:'품질관리비', 수량:0, 단위:'' },
    { 구분:'현장밀도시험',    규격:'',  수량:현장밀도,        단위:'회' },
    { 구분:'채가름시험',      규격:'',  수량:채가름,          단위:'회' },
    { 구분:'아스콘 코어채취시험', 규격:'', 수량:아스콘코어,    단위:'회' },
    { 구분:'품질관리자',          규격:'', 수량:품질관리자수, 단위:'인' },
    { 구분:'용접공',          규격:'기량시험', 수량:용접공기량, 단위:'인' },
    { 구분:'보온공',          규격:'기량시험', 수량:보온공기량, 단위:'인' },
    // 비파괴검사
    { 구분:'__HEADER__', 규격:'비파괴검사 시험비', 수량:0, 단위:'' },
    { 구분:'방사선투과시험(R.T)', 규격:'3 1/3 x 12\"',      수량:ndt.RT_내부주, 단위:'' },
    { 구분:'방사선투과시험(R.T)', 규격:'3 1/3 x 12\"(야간)', 수량:ndt.RT_내부야, 단위:'' },
    { 구분:'위상배열초음파시험',  규격:'PAUT(주간)',         수량:ndt.PAUT_주,   단위:'' },
    { 구분:'위상배열초음파시험',  규격:'PAUT(야간)',         수량:ndt.PAUT_야,   단위:'' },
    { 구분:'침투탐상시험',       규격:'PT(주간)',           수량:ndt.PT_주,     단위:'' },
    { 구분:'침투탐상시험',       규격:'PT(야간)',           수량:ndt.PT_야,     단위:'' },
    { 구분:'자분탐상시험',       규격:'MT(주간)',           수량:ndt.MT_주,     단위:'' },
    { 구분:'자분탐상시험',       규격:'MT(야간)',           수량:ndt.MT_야,     단위:'' },
    { 구분:'제경비',              규격:'직접인건비의 110%', 수량:110,     단위:'식' },
    { 구분:'기술료',              규격:'직접인건비의20%', 수량:20, 단위:'식' },
    { 구분:'기술료',              규격:'제경비의20%', 수량:20, 단위:'식' },
    // 자재관리비
    { 구분:'__HEADER__', 규격:'자재관리비', 수량:0, 단위:'' },
    { 구분:'가설울타리설치및철거', 규격:'E.G.I휀스(H=2.4m)', 수량:0, 단위:'M' },
    { 구분:'야적장 골재포설',      규격:'T=20cm',            수량:0, 단위:'M2' },
    { 구분:'천막',                규격:'야적쉬트',           수량:0, 단위:'M2' },
    { 구분:'받침목',              규격:'각재(외송)',          수량:0, 단위:'M3' },
    { 구분:'무인경비시스템', 규격:'', 수량:0, 단위:'개월' },
    { 구분:'진입로',              규격:'보조기층포설다짐,폭5m,T=20cm', 수량:0, 단위:'M' },
    { 구분:'__HEADER__', 규격:'지급임차료', 수량:0, 단위:'' },
    { 구분:'사무실임차료',         규격:'',                   수량:1, 단위:'식' },
    { 구분:'부지임차료',           규격:'야적장,집토장',       수량:1, 단위:'식' },
    // 측량
    { 구분:'__HEADER__', 규격:'GIS측량 및 지하시설물도 작성', 수량:0, 단위:'' },
    { 구분:'평면기준점 측량(4급)', 규격:'시가지', 수량:평면기준점_시가지, 단위:'점' },
    { 구분:'평면기준점 측량(4급)', 규격:'평 지',  수량:평면기준점_평지,  단위:'점' },
    { 구분:'지하시설물도작성',     규격:'시가지', 수량:GIS_시가지,       단위:'㎞' },
    { 구분:'지하시설물도작성',     규격:'교외지', 수량:GIS_교외지,       단위:'㎞' },
    { 구분:'지하시설물정위치편집', 규격:'시가지', 수량:GIS_시가지,       단위:'㎞' },
    { 구분:'지하시설물정위치편집', 규격:'교외지', 수량:GIS_교외지,       단위:'㎞' },
    { 구분:'지하시설물구조화편집', 규격:'시가지', 수량:GIS_시가지,       단위:'㎞' },
    { 구분:'지하시설물구조화편집', 규격:'교외지', 수량:GIS_교외지,       단위:'㎞' },
    { 구분:'도면제작 편집',        규격:'시가지', 수량:도면제작_시가지,   단위:'㎢' },
    { 구분:'도면제작 편집',        규격:'교외지', 수량:도면제작_교외지,   단위:'㎢' },
    { 구분:'최종 도면 출력',       규격:'1/1,000',수량:최종출력,         단위:'㎢' },
    { 구분:'기준점표지 설치',      규격:'평면4급', 수량:평면기준점_시가지+평면기준점_평지, 단위:'개소' },
    { 구분:'준공도면 작성',        규격:'종평면도(300m)', 수량:준공도면,   단위:'도엽' },
    { 구분:'제경비',              규격:'직접인건비의 110%', 수량:110,     단위:'식' },
    { 구분:'기술료',              규격:'직접인건비의20%', 수량:20, 단위:'식' },
    { 구분:'기술료',              규격:'제경비의20%', 수량:20, 단위:'식' },
    { 구분:'__HEADER__', 규격:'지급수수료', 수량:0, 단위:'' },
    { 구분:'지급수수료',          규격:'도로점용, 녹지점용, 공유부지 점용료 및 검사 업무 수수료 등', 수량:1, 단위:'식' },
    { 구분:'WLU 통신비',          규격:'6개월,대당', 수량:WLU합계*6,   단위:'월, 대' },
    { 구분:'WLU 가입비',          규격:'1회,대당',   수량:WLU합계,     단위:'대' },
  ];

  return rows;
}

// ── 렌더링 ───────────────────────────────────────────────
function renderManagementCalc() {
  const el = document.getElementById('cst-관리비');
  if (!el) return;
  const rows = calculateManagement();
  const fv = (v) => (v != null && Number(v) !== 0) ? Number(v).toLocaleString() : '';

  let html = `
<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
  <span style="font-size:11px;font-weight:600;color:var(--t1)">▪ 관리비합계</span>
  <button class="btn-ghost" style="font-size:10px;padding:4px 10px" onclick="exportManagementExcel()">↓ 엑셀 내보내기</button>
</div>
<div style="overflow-x:auto;max-height:78vh;overflow-y:auto">
<table style="border-collapse:collapse;font-size:10px;white-space:nowrap;">
  <thead style="position:sticky;top:0;z-index:10">
    <tr>
      <th style="border:1px solid #b0b8c1;padding:5px 4px;background:#2C3E50;color:#fff;font-size:10px;min-width:20px;max-width:20px;text-align:center">No.</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;min-width:50px;text-align:center">구 분</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;min-width:50px;text-align:center">규 격</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#455A64;color:#fff;font-size:10px;min-width:30px;text-align:center">수 량</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;min-width:30px;text-align:center">단위</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#4A148C;color:#fff;font-size:10px;min-width:64px;text-align:center">분류코드</th>
    </tr>
  </thead>
  <tbody>`;

  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p.mgtCodes) p.mgtCodes={};
  let displayNo = 0;
  let codeNo = 0;
  rows.forEach((row, idx) => {
    if (row.구분 === '__HEADER__') {
      html += `
      <tr>
        <td colspan="6" style="border:1px solid #ddd;padding:6px 12px;font-size:11px;
          font-weight:700;color:#1A237E;background:#C5CAE9;letter-spacing:1px">
          ▶ ${row.규격}
        </td>
      </tr>`;
      return;
    }
    displayNo++;
    codeNo++;
    const isYard = row.구분.includes('야간');
    const qty = row.수량 || 0;
    const bg = isYard ? '#FFF3E0' : '#FFFFFF';
    const qtyBg = isYard ? '#FFF8E1' : '#E8F5E9';
    const qtyColor = qty > 0 ? (isYard ? '#E65100' : '#1565C0') : '#ccc';
    const defCode = 'GR' + String(codeNo).padStart(3,'0');
    const saved = p.mgtCodes[idx] !== undefined ? p.mgtCodes[idx] : defCode;
    html += `
    <tr style="background:${bg}">
      <td style="border:1px solid #ddd;padding:2px 2px;font-weight:700;font-size:9px;text-align:center;white-space:nowrap;min-width:20px;max-width:20px;color:#555;background:${bg}">${displayNo}.</td>
      <td style="border:1px solid #ddd;padding:4px 8px;font-size:10px;background:${bg}">${row.구분||''}</td>
      <td style="border:1px solid #ddd;padding:4px 6px;font-size:9px;color:#888;background:${bg}">${row.규격||''}</td>
      <td style="border:1px solid #ddd;padding:4px 8px;text-align:right;font-weight:700;font-size:10px;background:${qtyBg};color:${qtyColor}">${fv(qty)}</td>
      <td style="border:1px solid #ddd;padding:4px 4px;text-align:center;font-size:10px;background:${bg}">${row.단위||''}</td>
      <td style="border:1px solid #ddd;padding:1px 2px;background:#F3E5F5">
        <input type="text" value="${saved}"
          style="width:60px;border:none;outline:none;background:transparent;font-size:9px;
            font-family:inherit;text-align:center;color:#4A148C;font-weight:600"
          onchange="saveMgtCode(${idx},this.value)">
      </td>
    </tr>`;
  });

  html += `</tbody></table></div>`;
  el.innerHTML = html;
}

// ── 엑셀 내보내기 ─────────────────────────────────────────
function exportManagementExcel() {
  if (typeof XLSX === 'undefined') {
    if (typeof toast !== 'undefined') toast('⚠ SheetJS 필요');
    return;
  }
  const rows = calculateManagement();
  const header = ['구분', '규격', '수량', '단위'];
  const data = rows.map(r => [r.구분, r.규격, r.수량 ?? 0, r.단위]);
  const ws = XLSX.utils.aoa_to_sheet([header, ...data]);
  ws['!cols'] = [{ wch:32 }, { wch:24 }, { wch:12 }, { wch:8 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '관리비합계');
  const ds = new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb, `관리비합계_${ds}.xlsx`);
  if (typeof toast !== 'undefined') toast('✅ 관리비합계 엑셀 내보내기 완료');
}

function saveMgtCode(idx, val){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  if(!p.mgtCodes) p.mgtCodes={};
  p.mgtCodes[idx] = val;
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('mgtCode 저장 실패',e));
}