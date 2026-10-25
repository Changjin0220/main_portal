// ============================================================
// subsidiary.js  —  부대공합계 계산 로직
// qtyRows(도엽별물량)에서 실시간으로 데이터를 읽어 계산
// ============================================================

// ── 자재단위량/배관합계 연동 계산 (하드코딩 제거) ──────────
// 관로표지기 — 자재단위량!C163:L163 = 이음쇠 종류별(직선/T분기/곡관/각도/구경변경) 표지기 개수
// 각 종류가 포장구간(C,E,G,I,K)/비포장구간(D,F,H,J,L)으로 나뉨 — 실제 수식 확인 완료:
//   직선(─) = 암구간(5%, round(길이*0.05)) — 해당 행의 포장/비포장 여부에 따라 배분
//   T분기(┬) = TEE분기개수(중복 세지 않고 필드값 존재시 1)×2
//   곡관(┌)  = Bend90개소×2
//   각도(120˚)= (Bend22.5+Bend11.25)×2
//   구경변경(ㅡD) = reducer 필드 존재시 1×2
function get자재단위량_관로표지기() {
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];
  const POJANG = ['대도로','중도로','콘크리트','투수콘','보도'];
  let total = 0;
  qtyRows.forEach(r => {
    const len = Number(r.관로길이) || 0;
    if (!len) return;
    const isPojang = POJANG.includes(r.구간상태);
    const rock = Math.round(len * 0.05);           // 직선(─)
    const teeCnt = r.tee ? 1 : 0;                    // T분기(┬)
    const bendCnt = Number(r.bend90) || 0;           // 곡관(┌)
    const angleCnt = (Number(r.bend22)||0) + (Number(r.bend11)||0); // 각도(120˚)
    const reducerCnt = r.reducer ? 1 : 0;             // 구경변경(ㅡD)
    total += rock + (teeCnt + bendCnt + angleCnt + reducerCnt) * 2;
    void isPojang; // 포장/비포장 구분은 합계에는 영향 없음(전부 합산)
  });
  return total;
}

// 공사실명표지판: 배관합계!N146(15x10, dia>=300)/R147(10x07, dia<=250)
// = 각각 그 관경대의 (일반용접+Miter) 합(주+야) — calculatePiping()의 관경별 결과 재사용
function get자재단위량_공사실명(sizeLarge) {
  if (typeof calculatePiping !== 'function') return 0;
  const { 관경별 } = calculatePiping();
  return 관경별
    .filter(r => sizeLarge ? r.관경 >= 300 : r.관경 <= 250)
    .reduce((s,r) => s + (r.E||0)+(r.F||0)+(r.G||0)+(r.H||0), 0);
}

// ── qtyRows에서 부대공 데이터 추출 ────────────────────────
function getSubsidiaryDataFromQtyRows() {
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];

  let 관로길이총계 = 0;  // AO열 = 관경별 관로길이 총계
  let TP_옥내   = 0;    // AA열
  let TP_옥외   = 0;    // AB열
  let WLU2CH_옥내 = 0;  // AC열
  let WLU2CH_옥외 = 0;  // AD열
  let WLU4CH_옥내 = 0;  // AE열
  let WLU4CH_옥외 = 0;  // AF열

  qtyRows.forEach(r => {
    관로길이총계 += Number(r.관로길이) || 0;
    TP_옥내     += Number(r.tpIn   || 0);
    TP_옥외     += Number(r.tpOut  || 0);
    WLU2CH_옥내 += Number(r.wlu2in || 0);
    WLU2CH_옥외 += Number(r.wlu2out|| 0);
    WLU4CH_옥내 += Number(r.wlu4in || 0);
    WLU4CH_옥외 += Number(r.wlu4out|| 0);
  });

  return { 관로길이총계, TP_옥내, TP_옥외, WLU2CH_옥내, WLU2CH_옥외, WLU4CH_옥내, WLU4CH_옥외 };
}

// ── 배관합계 용접수 가져오기 ─────────────────────────────
// K38 = SUM(배관합계!E5:H5) = 용접일반주+야+Miter주+야
function get배관합계용접수() {
  if (typeof calculatePiping === 'function') {
    const { 총계 } = calculatePiping();
    return (총계.E||0) + (총계.F||0) + (총계.G||0) + (총계.H||0);
  }
  return 170; // fallback: data_only 추출값
}

// ── 공통물량 참조 ────────────────────────────────────────
// 실제 구조(input_amount.js 확인): p.commonData[`${idx}_${항목명}`], chp1~chpN 합산
// (editable/directTotal 항목은 .total 직접 사용)
function get공통물량관로임시보호표지기() {
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  if (!p || !p.commonData || typeof COMMON_ITEMS === 'undefined') return 0;
  const idx = COMMON_ITEMS.findIndex(it => it.cat === '관로임시보호표시기');
  if (idx < 0) return 0;
  const item = COMMON_ITEMS[idx];
  const rowData = p.commonData[`${idx}_${item.cat}`] || {};
  const chpCount = p.commonChpCount || 10;
  let total = 0;
  for (let c=1;c<=chpCount;c++) total += Number(rowData[`chp${c}`])||0;
  return total;
}

// ── 계산 메인 ────────────────────────────────────────────
function calculateSubsidiary() {
  const { 관로길이총계, TP_옥내, TP_옥외, WLU2CH_옥내, WLU2CH_옥외, WLU4CH_옥내, WLU4CH_옥외 }
    = getSubsidiaryDataFromQtyRows();

  const 용접수 = get배관합계용접수();
  const 관로임시보호 = get공통물량관로임시보호표지기();

  // ── 중간계산 (K~N 열 재현) ──────────────────────────
  const K10 = TP_옥내;    const L10 = TP_옥외;
  const K11 = K10;        const L11 = L10 * 2;        // 무선2채널(옥내/옥외×2)
  const K12 = K11;                                     // TEST POINT BOX
  const K13 = K12 * 24;                                // 감지선 연결 (BOX×24)
  const K14 = K12 * 2;                                 // FLEX CONDUIT TP
  const L15 = L10;                                     // TEST POINT PANEL
  const K16 = K10 * 30;   const L16 = L10 * 30;       // 인출용CABLE 포설
  const K17 = K16 * 0.2;  const L17 = L16 * 0.2;     // 인출용CABLE 설치
  const K18 = K17 * 0.2;  const L18 = L17 * 0.2;     // 인출용케이블 연결 KIT
  const K19 = K16 + K17;  const L19 = L16 + L17;     // 파상형PE지중전선관

  const K22 = WLU2CH_옥내; const L22 = WLU2CH_옥외;
  const M22 = WLU4CH_옥내; const N22 = WLU4CH_옥외;
  const K23 = K22; const L23 = L22; const M23 = M22; const N23 = N22;

  const K24 = K22;                  const M24 = M22;
  const K25 = K24 * 24;             const M25 = M24 * 24;
  const K26 = K24 * 2;              const M26 = M24 * 2;
  const L27 = L22;                  const N27 = N22;
  const L28 = L22;                  const N28 = N22;
  const K29 = K22 > 0 ? 16 : 0;    const M29 = M22 > 0 ? 16 : 0;
  const K30 = K22; const L30 = L22; const M30 = M22; const N30 = N22;
  const L31 = L22 * 3;              const N31 = N22 * 3;
  const K32 = K30 * 20; const L32 = L30 * 20; const M32 = M30 * 20; const N32 = N30 * 20;
  const L33 = L22;                  const N33 = N22;
  const K34 = K22 * 30; const L34 = L22 * 30; const M34 = M22 * 30; const N34 = N22 * 30;
  const K35 = K34 * 0.2; const L35 = L34 * 0.2; const M35 = M34 * 0.2; const N35 = N34 * 0.2;
  const K36 = K35 * 0.2; const L36 = L35 * 0.2; const M36 = M35 * 0.2; const N36 = N35 * 0.2;
  const K37 = K34+K35; const L37 = L34+L35; const M37 = M34+M35; const N37 = N34+N35;
  const K38 = 용접수;      // 감지선 연결 = 용접수 합계
  const K39 = 관로길이총계 / 5000 * 6 * 2;  // 열배관상태점검
  const K40 = K22+L22+M22+N22+K10+L10;     // 열배관감시시스템운영

  // ── 결과 행 배열 ────────────────────────────────────
  const rows = [
    { 구분:'작업반장',                규격:'',                                          수량:1,                   단위:'인' },
    { 구분:'관로표지기',              규격:'포장구간',                                   수량:get자재단위량_관로표지기(), 단위:'EA' },
    { 구분:'관로임시보호표지기',       규격:'깃발 400mm×300mm',                           수량:관로임시보호,          단위:'EA' },
    { 구분:'공사실명표지판',           규격:'15x10cm,t=0.1mm',                           수량:get자재단위량_공사실명(true), 단위:'EA' },
    { 구분:'공사실명표지판',           규격:'10x07cm,t=0.1mm',                           수량:get자재단위량_공사실명(false), 단위:'EA' },
    // TEST POINT / TP
    { 구분:'무선열배관감시장치(4채널)', 규격:'BYS-W2040G',                               수량:M22+N22,             단위:'SET' },
    { 구분:'무선열배관감시장치(2채널)', 규격:'BYS-W2020G',                               수량:K22+L22,             단위:'SET' },
    { 구분:'TEST POINT BOX',          규격:'140mmx230mmx75mm',                         수량:K12,                 단위:'EA' },
    { 구분:'감지선 연결',              규격:'4 WIRE 연결',                               수량:Math.round(K38),     단위:'JOINT' },
    { 구분:'태양광 열배관감시장치PANEL', 규격:'BYS-5023PS, 700Wx1120Hx530D,옥외',        수량:L23+N23,             단위:'면' },
    { 구분:'TEST POINT PANEL',        규격:'BYS-5011, 310Wx360Hx100D,옥외',            수량:L15,                 단위:'면' },
    { 구분:'TEST POINT 단자대',        규격:'방수몰딩형, 10pin',                          수량:K11+L11,             단위:'EA' },
    { 구분:'인출용CABLE 포설',         규격:'CEE 9Cx1.5SQ',                             수량:K16+L16+K34+L34+M34+N34, 단위:'M' },
    { 구분:'인출용CABLE 설치',         규격:'CEE 9Cx1.5SQ',                             수량:K17+L17+K35+L35+M35+N35, 단위:'M' },
    { 구분:'PULL BOX',                규격:'150mmx150mmx150mm',                        수량:K12+K24+M24,          단위:'EA' },
    { 구분:'R.G.S CONDUIT',           규격:'22mm',                                     수량:K13+K25+M25,          단위:'M' },
    { 구분:'FLEX. CONDUIT',           규격:'22mm,SW,고장력방수',                        수량:K14+K26+M26,          단위:'M' },
    { 구분:'열배관감시장치PANEL기초',   규격:'1000Wx380Hx600D',                          수량:L33+N33,             단위:'개소' },
    { 구분:'TEST POINT PANEL기초',    규격:'400Wx400Hx200D',                           수량:L15,                 단위:'개소' },
    // 기타
    { 구분:'축전지',                   규격:'ES100A-12V',                               수량:L27+N27,             단위:'EA' },
    { 구분:'전력용CABLE',              규격:'F-CV,3Cx4.0SQ',                            수량:K29+M29,             단위:'M' },
    { 구분:'파상형PE지중전선관',        규격:'30mm',                                     수량:K19+L19+K37+L37+M37+N37, 단위:'M' },
    { 구분:'인출용케이블 연결 KIT',     규격:'JS-2',                                     수량:K18+L18+K36+L36+M36+N36, 단위:'개소' },
    { 구분:'태양광전원공급장치',        규격:'SOLAR, CONTROLLER, 부착형',                 수량:L28+N28,             단위:'개소' },
    { 구분:'접지봉(옥내)',             규격:'14mmx1000L(옥내)',                          수량:K30+M30,             단위:'개소' },
    { 구분:'접지봉(옥외)',             규격:'14mmx1000L(옥외)',                          수량:L30+N30,             단위:'개소' },
    { 구분:'접지봉CONNECTOR',          규격:'U-BOLT형,19mm',                            수량:L31+N31,             단위:'EA' },
    { 구분:'접지선(옥내)',             규격:'GV 4.0SQ',                                 수량:K32+M32,             단위:'M' },
    { 구분:'접지선(옥외)',             규격:'GV 10.0SQ',                                수량:L32+N32,             단위:'M' },
    { 구분:'열배관감시시스템종합운영',   규격:'감시시스템의 준공이전까지의 점검 및 운영',     수량:Math.round(K40),     단위:'회.인' },
    { 구분:'열배관상태점검',           규격:'배관5km',                                   수량:Math.round(K39 * 100) / 100, 단위:'회.인' },
    // Critical Point (현재 0)
    { 구분:'Critical Point 설치',     규격:'',                                          수량:0,                   단위:'' },
    { 구분:'REMOTE SUBSTATION',       규격:'',                                          수량:0,                   단위:'SET' },
    { 구분:'제어케이블 포설',           규격:'CVVS1.5㎟*2C',                             수량:0,                   단위:'M' },
    { 구분:'전원케이블 포설',           규격:'CVV 4㎟*3C',                               수량:0,                   단위:'M' },
    { 구분:'가요전선관',               규격:'22mm, SW',                                  수량:0,                   단위:'M' },
    { 구분:'아연전선관',               규격:'22mm',                                      수량:0,                   단위:'M' },
    { 구분:'도압관 설치',              규격:'1/2"*0.049t , SUS316',                      수량:0,                   단위:'M' },
    { 구분:'온도전송기',               규격:'0~200℃,Spring Return Type, RTD/Tx 분리형', 수량:0,                   단위:'EA' },
    { 구분:'압력전송기',               규격:'0~20kg/㎠',                                 수량:0,                   단위:'EA' },
    { 구분:'차압전송기',               규격:'0~6kg/㎠,Manifold 일체형',                  수량:0,                   단위:'EA' },
    { 구분:'온도센서 with well 설치',   규격:'PT-100ohm, 125mm, RTD Single, SUS316',    수량:0,                   단위:'SET' },
    { 구분:'PIPE STANCHION 설치',      규격:'5way, H:1500',                             수량:0,                   단위:'EA' },
    { 구분:'종합계통 TEST',            규격:'',                                          수량:0,                   단위:'식' },
    { 구분:'Needle v/v',              규격:'1/2", SUS316',                              수량:0,                   단위:'EA' },
    { 구분:'Union Tee',               규격:'1/2"*1/2"*1/2", SUS316',                   수량:0,                   단위:'EA' },
    { 구분:'Male Connector',          규격:'1/2"*1/2(NPT)", SUS316',                   수량:0,                   단위:'EA' },
    { 구분:'Male Connector',          규격:'1/2"*3/4(NPT)", SUS316',                   수량:0,                   단위:'EA' },
    { 구분:'Plug(port)',              규격:'1/2", SUS316',                              수량:0,                   단위:'EA' },
    { 구분:'전선관 컨넥터',            규격:'22mm(아연)',                                 수량:0,                   단위:'EA' },
    { 구분:'U볼트',                   규격:'B type, M10, 40(H)X34(P)X19€',             수량:0,                   단위:'EA' },
    { 구분:'앵커볼트',                 규격:'',                                          수량:0,                   단위:'EA' },
    { 구분:'용접봉',                   규격:'TIG, T-316 - Φ 24',                        수량:0,                   단위:'KG' },
  ];

  return rows;
}

// ── 렌더링 ───────────────────────────────────────────────
function renderSubsidiaryCalc() {
  const el = document.getElementById('cst-부대공');
  if (!el) return;
  const rows = calculateSubsidiary();
  const fv = (v) => (v && Number(v) !== 0) ? Number(v).toLocaleString() : '';

  let html = `
<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
  <span style="font-size:11px;font-weight:600;color:var(--t1)">▪ 부대공합계</span>
  <button class="btn-ghost" style="font-size:10px;padding:4px 10px" onclick="exportSubsidiaryExcel()">↓ 엑셀 내보내기</button>
</div>
<div style="overflow-x:auto;max-height:78vh;overflow-y:auto">
<table style="border-collapse:collapse;font-size:10px;white-space:nowrap;min-width:600px;width:100%">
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

   const criticalIdx = rows.findIndex(r => r.구분 === 'Critical Point 설치');
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p.subCodes) p.subCodes={};
  let displayNo = 0;
  let codeNo = 0;
  rows.forEach((row, idx) => {
    const isCriticalHeader = row.구분 === 'Critical Point 설치';

    if (!isCriticalHeader) displayNo++;

    const bg       = idx % 2 === 0 ? '#ffffff' : '#F8F9FA';
    const qty      = row.수량 ?? 0;
    const qtyColor = qty > 0 ? '#1565C0' : '#ccc';

    if (isCriticalHeader) {
      html += `
      <tr>
        <td colspan="6" style="border:1px solid #ddd;padding:6px 12px;font-size:11px;
          font-weight:700;color:#311B92;background:#B39DDB;letter-spacing:1px">
          ▶ ${row.구분}
        </td>
      </tr>`;
      return;
    }

    codeNo++;
    const defCode = 'BD' + String(codeNo).padStart(3,'0');
    const saved = p.subCodes[idx] !== undefined ? p.subCodes[idx] : defCode;

    html += `
    <tr style="background:${bg}">
      <td style="border:1px solid #ddd;padding:2px 2px;font-weight:700;font-size:9px;
        text-align:center;min-width:20px;max-width:20px;color:#555;background:${bg}">${displayNo}.</td>
      <td style="border:1px solid #ddd;padding:4px 8px;font-size:10px;
        color:#1A1A1A;background:${bg}">${row.구분||''}</td>
      <td style="border:1px solid #ddd;padding:4px 6px;font-size:9px;
        color:#888;background:${bg}">${row.규격||''}</td>
      <td style="border:1px solid #ddd;padding:4px 8px;text-align:right;font-weight:700;
        font-size:10px;background:#E8F5E9;color:${qtyColor}">${fv(qty)}</td>
      <td style="border:1px solid #ddd;padding:4px 4px;text-align:center;font-size:10px;
        background:${bg}">${row.단위||''}</td>
      <td style="border:1px solid #ddd;padding:1px 2px;background:#F3E5F5">
        <input type="text" value="${saved}"
          style="width:60px;border:none;outline:none;background:transparent;font-size:9px;
            font-family:inherit;text-align:center;color:#4A148C;font-weight:600"
          onchange="saveSubCode(${idx},this.value)">
      </td>
    </tr>`;
  });

  html += `</tbody></table></div>`;
  el.innerHTML = html;
}

// ── 엑셀 내보내기 ─────────────────────────────────────────
function exportSubsidiaryExcel() {
  if (typeof XLSX === 'undefined') {
    if (typeof toast !== 'undefined') toast('⚠ SheetJS 필요');
    return;
  }
  const rows = calculateSubsidiary();
  const header = ['구분', '규격', '수량', '단위'];
  const data = rows.map(r => [r.구분, r.규격, r.수량 ?? 0, r.단위]);
  const ws = XLSX.utils.aoa_to_sheet([header, ...data]);
  ws['!cols'] = [{ wch:30 }, { wch:24 }, { wch:12 }, { wch:8 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '부대공합계');
  const ds = new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb, `부대공합계_${ds}.xlsx`);
  if (typeof toast !== 'undefined') toast('✅ 부대공합계 엑셀 내보내기 완료');
}

function saveSubCode(idx, val){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  if(!p.subCodes) p.subCodes={};
  p.subCodes[idx] = val;
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('subCode 저장 실패',e));
}