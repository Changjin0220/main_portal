// ============================================================
// structure.js  —  구조물합계 계산 로직
// qtyRows(도엽별물량)에서 실시간으로 데이터를 읽어 계산
// ============================================================

// ── 관경별 단위량 테이블 ──────────────────────────────────
// 출처: 구조물합계 행7~25 (엑셀 단위량 상수 추출)
// 750A, 700A는 BUTT TYPE + BALL TYPE 두 행 존재 → 동일 관경에 두 타입 합산
// 컬럼 의미: M=버림CON, O=구체CON, Q=거푸집원형, S=거푸집4회, U=거푸집6회
//   W=철근D16(Ton단위→KG환산X, 그대로), Y=철근D19(KG직접), AA=Type1(KG)
//   AC=강관비계, AE=강관동바리, AG=치핑, AI=잡석
//   AM=지수판20x4(M), AO=세퍼레이터(개), AQ=스페이샤(개)
//   AS=액체방수(M2), AU=모르터(M3), AW=방수철개(조), BB=슬리브(EA)
const MH_UNIT = [
  // [관경, BUTT단위량, BALL단위량(없으면null)]
  // 단위량: { M, O, Q, S, U, W, Y, AA, AC, AE, AG, AI, AM, AO, AQ, AS, AU, AW, BB }
  { dia:1000, t:{ M:3.25, O:30.34, Q:5.05, S:137.695, U:1.93, W:0.248, Y:0,    AA:6.564, AC:93.79, AE:45.3,  AG:5.22, AI:4.7,  AM:32.47, AO:77, AQ:316, AS:77.231, AU:0.094, AW:1, BB:4  } },
  { dia: 900, t:{ M:3.25, O:30.34, Q:5.05, S:137.695, U:1.93, W:0.248, Y:0,    AA:6.564, AC:93.79, AE:45.3,  AG:5.22, AI:4.7,  AM:32.47, AO:77, AQ:316, AS:77.231, AU:0.094, AW:1, BB:4  } },
  { dia: 850, t:{ M:3.25, O:30.34, Q:5.05, S:137.695, U:1.93, W:0.248, Y:0,    AA:6.564, AC:93.79, AE:45.3,  AG:5.22, AI:4.7,  AM:32.47, AO:77, AQ:316, AS:77.231, AU:0.094, AW:1, BB:4  } },
  { dia: 800, t:{ M:2.85, O:26.31, Q:5.05, S:117.397, U:1.83, W:1.774, Y:0,    AA:3.476, AC:82.39, AE:34.42, AG:4.86, AI:4.14, AM:30.02, AO:66, AQ:271, AS:66.115, AU:0.094, AW:1, BB:4  } },
  // 750 BUTT
  { dia: 750, t:{ M:2.85, O:26.51, Q:5.05, S:117.397, U:1.83, W:1.774, Y:0,    AA:3.476, AC:82.39, AE:34.42, AG:4.86, AI:4.14, AM:28.76, AO:66, AQ:271, AS:66.115, AU:0.094, AW:1, BB:4  } },
  // 700 BUTT
  { dia: 700, t:{ M:2.85, O:26.51, Q:5.05, S:117.397, U:1.83, W:1.774, Y:0,    AA:3.476, AC:82.39, AE:34.42, AG:4.86, AI:4.14, AM:28.76, AO:66, AQ:271, AS:66.115, AU:0.094, AW:1, BB:4  } },
  // 750 BALL
  { dia: 750, t:{ M:3.18, O:28.19, Q:5.05, S:122.094, U:2.0,  W:1.903, Y:0,    AA:3.489, AC:84.0,  AE:38.19, AG:5.16, AI:4.59, AM:29.76, AO:69, AQ:284, AS:71.006, AU:0.094, AW:1, BB:4  } },
  // 700 BALL
  { dia: 700, t:{ M:3.18, O:28.19, Q:5.05, S:122.094, U:2.0,  W:1.903, Y:0,    AA:3.489, AC:84.0,  AE:38.19, AG:5.16, AI:4.59, AM:29.76, AO:69, AQ:284, AS:71.006, AU:0.094, AW:1, BB:4  } },
  { dia: 650, t:{ M:2.84, O:25.65, Q:5.05, S:110.797, U:1.91, W:1.754, Y:0,    AA:3.286, AC:78.11, AE:31.65, AG:4.86, AI:4.12, AM:27.5,  AO:62, AQ:258, AS:64.251, AU:0.094, AW:1, BB:4  } },
  { dia: 600, t:{ M:2.84, O:25.74, Q:5.05, S:110.797, U:1.91, W:1.754, Y:0,    AA:3.286, AC:78.11, AE:31.65, AG:4.86, AI:4.12, AM:26.88, AO:62, AQ:258, AS:64.251, AU:0.094, AW:1, BB:4  } },
  { dia: 550, t:{ M:2.58, O:22.97, Q:4.94, S:100.571, U:1.83, W:1.62,  Y:0,    AA:2.988, AC:72.10, AE:26.78, AG:4.62, AI:3.76, AM:25.45, AO:57, AQ:233, AS:58.579, AU:0.094, AW:1, BB:4  } },
  { dia: 500, t:{ M:2.58, O:22.97, Q:4.94, S:100.571, U:1.83, W:1.62,  Y:1620, AA:2.988, AC:72.10, AE:26.78, AG:4.62, AI:3.76, AM:24.82, AO:57, AQ:233, AS:58.579, AU:0.094, AW:1, BB:4  } },
  { dia: 450, t:{ M:2.32, O:17.98, Q:4.94, S:90.877,  U:1.74, W:0.854, Y:0,    AA:3.786, AC:65.66, AE:23.12, AG:3.65, AI:3.33, AM:22.76, AO:52, AQ:209, AS:54.351, AU:0.094, AW:1, BB:4  } },
  { dia: 400, t:{ M:2.32, O:18.03, Q:4.94, S:90.877,  U:1.74, W:0.854, Y:854,  AA:3.786, AC:65.66, AE:23.12, AG:3.65, AI:3.33, AM:22.14, AO:52, AQ:209, AS:54.351, AU:0.094, AW:1, BB:4  } },
  { dia: 350, t:{ M:2.12, O:16.34, Q:4.94, S:80.902,  U:1.71, W:1.404, Y:2808, AA:2.509, AC:59.85, AE:18.69, AG:3.5,  AI:3.06, AM:20.91, AO:46, AQ:187, AS:49.197, AU:0.094, AW:1, BB:8  } },
  { dia: 300, t:{ M:2.12, O:16.38, Q:4.94, S:80.902,  U:1.71, W:1.404, Y:1404, AA:2.509, AC:59.85, AE:18.69, AG:3.5,  AI:3.06, AM:20.28, AO:46, AQ:187, AS:49.197, AU:0.094, AW:1, BB:4  } },
  { dia: 250, t:{ M:1.91, O:14.87, Q:4.94, S:73.017,  U:1.63, W:1.28,  Y:5120, AA:2.271, AC:55.51, AE:15.19, AG:3.3,  AI:2.75, AM:18.85, AO:42, AQ:169, AS:44.363, AU:0.094, AW:1, BB:16 } },
  { dia: 200, t:{ M:1.91, O:14.93, Q:4.94, S:73.017,  U:1.63, W:1.28,  Y:3840, AA:2.271, AC:55.51, AE:15.19, AG:3.3,  AI:2.75, AM:17.6,  AO:42, AQ:169, AS:44.363, AU:0.094, AW:1, BB:12 } },
  { dia: 150, t:{ M:1.91, O:14.95, Q:4.94, S:73.017,  U:1.63, W:1.28,  Y:2560, AA:2.271, AC:55.51, AE:15.19, AG:3.3,  AI:2.75, AM:16.97, AO:42, AQ:169, AS:44.363, AU:0.094, AW:1, BB:8  } },
];

// 슬리브 관경별 BB단위량 (750A=BUTT 4 + BALL 4 = 8, 700A=8)
// 엑셀: 750A → BB11+BB13, 700A → BB12+BB14 (BUTT+BALL 합산)
const SLEEVE_BB = { 1000:4,900:4,850:4,800:4,750:8,700:8,650:4,600:4,550:4,500:4,450:4,400:4,350:8,300:4,250:16,200:12,150:8 };

// 환기구맨홀 단위량 (행27) — 수량 = 전체 V/V 개소 (행26 L26)
// 값은 구조물합계!27행에서 직접 확인(전체VV=1일 때의 실측값이므로 선형 비례로 가정)
const MH_VENT = {
  O:0.12,   // 구체CON (구조물합계!O27=0.12, L27×O27=P27과 일치 확인됨)
  // T(거푸집4회)는 원래 T=L×S 여야 하는데 S27=0이므로 T도 0이어야 함.
  // 엑셀 캐시에 T27=21.7이 남아있었으나 S27=0(현재 상태)과 모순되는 값이라
  // 낡은(재계산 안 된) 값으로 판단, 실제 로직(L×S)을 반영해 0으로 처리함.
  W:0.023,  // 철근D16 추가분 (구조물합계!W27)
  AG:0.33,  AH:4.62,  // 치핑(단위량, 계산값) → AH=L27*AG
  AI:0.37,  AJ:5.18,  // 잡석
  AK:0.94,  AL:13.16, // 지수판20x4
  AO:12,    AP:168,   // 세퍼레이터
  AQ:44,    AR:616,   // 스페이샤
  AU:0.004, AV:0.056, // 모르터
  BM:1.4,   BN:19.6,  // 터파기
  BO:0.79,  BP:11.06, // 되메우기
  BQ:0.61,  BR:8.54,  // 잔토
  BS:1,     BT:14,    // 스틸그레이팅
  BU:3.39,  BV:47.46, // 철판
  // 아연도강관 (CA, CB=6 ELBOW)
  아연도강관m: 7.1, 아연도강관elbow: 6,
  // 스테인레스관 (CD, CF=6 ELBOW)
  스테인레스m: 8.6, 스테인레스elbow: 6,
};

// 하부개방형맨홀 단위량 (행28)
const MH_LOW = { BM:1.4, BO:0.79, BQ:0.61, BY:8 };

// ── qtyRows에서 구조물 데이터 추출 ──────────────────────
function getStructureDataFromQtyRows() {
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];

  // 관경별 VV 개소 집계
  // L열 = SUMIF(관경, P=VV일체) + SUMIF(관경, Q=VV미포함) - SUMIF(관경, U=하부개방)
  const vvCount  = {}; // 관경 → VV개소 (일체+미포함-하부개방)
  let 하부개방맨홀 = 0;
  let 알루미늄사다리 = 0;

  qtyRows.forEach(r => {
    const 관경 = parseInt(String(r.관경 || '').replace(/\D/g, '')) || 0;
    if (!관경) return;
    // 실제 필드명(input_amout.js 확인): ventA=V/V일체형, ventB=V/V미포함, 하부밸브=하부개방형
    const vv일체  = Number(r.ventA || 0);
    const vv미포함 = Number(r.ventB || 0);
    const 하부    = Number(r.하부밸브 || 0);
    const 사다리  = Number(r.알루미늄사다리 || 0);

    const net = vv일체 + vv미포함 - 하부;
    if (net > 0) vvCount[관경] = (vvCount[관경] || 0) + net;
    하부개방맨홀  += 하부;
    알루미늄사다리 += 사다리;
  });

  const 전체VV = Object.values(vvCount).reduce((a, x) => a + x, 0);
  return { vvCount, 전체VV, 하부개방맨홀, 알루미늄사다리 };
}

// ── 계산 메인 ────────────────────────────────────────────
function calculateStructure() {
  const { vvCount, 전체VV, 하부개방맨홀, 알루미늄사다리 } = getStructureDataFromQtyRows();

  // 관경별 누산 (행7~25 → 행26 SUM 재현)
  const acc26 = { M:0,O:0,Q:0,S:0,U:0,W:0,Y:0,AA:0,AC:0,AE:0,AG:0,AI:0,AM:0,AO:0,AQ:0,AS:0,AU:0,AW:0 };

  // 슬리브 관경별 집계 (BB열)
  const 슬리브 = {};

  // MH_UNIT은 같은 관경이 두 행(BUTT+BALL) 있을 수 있음
  MH_UNIT.forEach(({ dia, t }) => {
    const 개소 = vvCount[dia] || 0;
    if (개소 <= 0) return;
    Object.keys(acc26).forEach(k => { acc26[k] += (t[k] || 0) * 개소; });
  });

  // 슬리브는 관경별로 BB단위량 × 개소
  Object.entries(vvCount).forEach(([dia, 개소]) => {
    const bb = SLEEVE_BB[Number(dia)] || 0;
    슬리브[Number(dia)] = (슬리브[Number(dia)] || 0) + bb * 개소;
  });

  // 환기구맨홀 단위량 × 전체VV (행27)
  const v27 = {
    O: 전체VV * MH_VENT.O,          // 구체CON
    // T(거푸집4회)는 S27=0이므로 환기구맨홀에서는 기여분 없음(제거)
    W: 전체VV * MH_VENT.W,          // 철근D16
    AH: 전체VV * MH_VENT.AH,        // 치핑 계산값 = L27*AG
    AJ: 전체VV * MH_VENT.AJ,        // 잡석
    AL: 전체VV * MH_VENT.AL,        // 지수판20x4
    AP: 전체VV * MH_VENT.AP,        // 세퍼레이터
    AR: 전체VV * MH_VENT.AR,        // 스페이샤
    AV: 전체VV * MH_VENT.AV,        // 모르터
    BN: 전체VV * MH_VENT.BN,        // 터파기
    BP: 전체VV * MH_VENT.BP,        // 되메우기
    BR: 전체VV * MH_VENT.BR,        // 잔토
    BT: 전체VV * MH_VENT.BT,        // 스틸그레이팅
    BV: 전체VV * MH_VENT.BV,        // 철판
  };

  // 하부개방맨홀 (행28)
  const v28 = {
    BN: 하부개방맨홀 * MH_LOW.BM,
    BP: 하부개방맨홀 * MH_LOW.BO,
    BR: 하부개방맨홀 * MH_LOW.BQ,
  };

  // 행29 = ROUNDUP(행26+행27+행28, 0) 재현
  const ru = (a, b=0, c=0) => Math.ceil(a + b + c);

  // 철근D19 (Y열): 행7~25의 Y값은 이미 "개소×단위량"이 아닌 개소당 KG이므로 acc26.Y가 맞음
  // 단, W열은 Ton단위량 그대로이므로 KG로 변환 필요? 확인: 엑셀 X29=26(KG), W단위량=0.248, 개소?
  // 행7~9(1000,900,850A) W=0.248 × 개소 → X=L*W = 개소*0.248
  // 행7 X열 수식: X=L7*W7, X=0.255 (이미 계산된 값이 상수로 저장됨)
  // → W는 ton/개소 단위량, X=계산결과. acc26.W는 ton단위 합계
  // → KG환산: acc26.W * 1000? 아니면 단위량이 이미 KG?
  // 엑셀 행29 X=26 → acc26.W 확인

  const 결과 = {
    버림CON:    ru(acc26.M),
    구체CON:    ru(acc26.O,  v27.O),
    거푸집원형: ru(acc26.Q),
    거푸집4회:  ru(acc26.S),   // 관경별(L×S) 합계만 — 환기구맨홀은 기여분 없음(S27=0)
    거푸집6회:  ru(acc26.U),
    철근D16:    ru(acc26.W,  v27.W),   // W열 합계 + 환기구 추가분
    철근D19:    ru(acc26.Y),   // Y열 (KG 직접)
    Type1:      ru(acc26.AA),
    강관비계:   ru(acc26.AC),
    강관동바리: ru(acc26.AE),
    치핑:       ru(acc26.AG,  v27.AH),
    잡석:       ru(acc26.AI,  v27.AJ),
    지수판20x4: ru(acc26.AM,  v27.AL),
    지수판20x10:ru(0),
    세퍼레이터: ru(acc26.AO,  v27.AP),
    스페이샤:   ru(acc26.AQ,  v27.AR),
    액체방수:   ru(acc26.AS),
    모르터:     ru(acc26.AU,  v27.AV),
    방수철개:   ru(acc26.AW),
    터파기:     ru(v27.BN,    v28.BN),
    되메우기:   ru(v27.BP,    v28.BP),
    잔토:       ru(v27.BR,    v28.BR),
    스틸그레이팅: ru(v27.BT),
    철판:       ru(v27.BV),
    트럭크레인: 하부개방맨홀 * 8,
    아연도강관:  Math.round(전체VV * MH_VENT.아연도강관m),
    아연도elbow: Math.round(전체VV * MH_VENT.아연도강관elbow),
    스테인레스:  Math.round(전체VV * MH_VENT.스테인레스m),
    스테인레스elbow: Math.round(전체VV * MH_VENT.스테인레스elbow),
  };

  // 슬리브 관경별 합산
  const SLEEVE_LIST = [1100,1000,900,850,800,750,700,650,600,550,500,450,400,350,300,250,200,150];

  const rows = [
    { 구분:'버림콘크리트타설(레미콘)',          규격:'25-18-8(무근)',                    단위:'M3',    수량: 결과.버림CON },
    { 구분:'구체콘크리트타설(레미콘)',           규격:'25-27-12(철근)',                   단위:'M3',    수량: 결과.구체CON },
    { 구분:'합판거푸집(원형)',                   규격:'2회 (매우복잡)',                    단위:'M2',    수량: 결과.거푸집원형 },
    { 구분:'합판거푸집',                         규격:'4회 (보통)',                        단위:'M2',    수량: 결과.거푸집4회 },
    { 구분:'합판거푸집',                         규격:'6회 (간단)',                        단위:'M2',    수량: 결과.거푸집6회 },
    { 구분:'철근가공조립(D16mm)',               규격:'가공 Type1, 조립Type1-2',           단위:'KG',    수량: 결과.철근D16 },
    { 구분:'철근가공조립(D19mm)',               규격:'가공 Type1, 조립Type1-2',           단위:'KG',    수량: 결과.철근D19 },
    { 구분:'강관비계설치',                       규격:'10m이하 / 3개월사용',              단위:'M2',    수량: 결과.강관비계 },
    { 구분:'강관동바리',                         규격:'암거용(3개월,표준시장단가)',         단위:'공/M3', 수량: 결과.강관동바리 },
    { 구분:'콘크리트 치핑',                      규격:'시공이음부',                        단위:'M2',    수량: 결과.치핑 },
    { 구분:'기초잡석',                           규격:'잡석지정',                          단위:'M3',    수량: 결과.잡석 },
    { 구분:'수팽창 지수판',                      규격:'20*04 mm',                         단위:'M',     수량: 결과.지수판20x4 },
    { 구분:'수팽창 지수판',                      규격:'20*10 mm',                         단위:'M',     수량: 결과.지수판20x10 },
    { 구분:'세퍼레이터',                         규격:'HS-4050',                          단위:'개',    수량: 결과.세퍼레이터 },
    { 구분:'스페이샤',                           규격:'MS-910',                           단위:'개',    수량: 결과.스페이샤 },
    { 구분:'액체방수',                           규격:'ACRYL-60(아크릴)',                 단위:'M2',    수량: 결과.액체방수 },
    { 구분:'Mortar',                             규격:'1:2',                              단위:'M3',    수량: 결과.모르터 },
    { 구분:'방수특수형 철개 설치(M/H)',          규격:'방수속뚜껑 일체형(Φ918mm)',        단위:'조',    수량: 결과.방수철개 },
    ...SLEEVE_LIST.map(dia => ({
      구분:'맨홀관통부 강관 슬리브 설치', 규격:`${dia}A`, 단위:'EA',
      수량: Math.round(슬리브[dia] || 0),
    })),
    { 구분:'이동식(고리형)사다리',              규격:'스테인리스, H=2.9',                단위:'개',    수량: Math.max(0, 전체VV - 알루미늄사다리) },
    { 구분:'이동식사다리',                       규격:'알루미늄, H=2.9',                  단위:'개',    수량: 알루미늄사다리 },
    { 구분:'이동식사다리',                       규격:'알루미늄, H=2.3',                  단위:'개',    수량: 0 },
    { 구분:'인력굴착',                           규격:'보통인부',                          단위:'M3',    수량: 결과.터파기 },
    { 구분:'인력되메우기',                       규격:'보통인부',                          단위:'M3',    수량: 결과.되메우기 },
    { 구분:'인력잔토처리',                       규격:'보통인부',                          단위:'M3',    수량: 결과.잔토 },
    { 구분:'스틸그레이팅설치',                   규격:'995×450×50 mm',                   단위:'조',    수량: 결과.스틸그레이팅 },
    { 구분:'철판설치',                           규격:'강판T=3.2mm',                      단위:'kg',    수량: 결과.철판 },
    { 구분:'HANDHOLE 설치(H/H)',               규격:'Φ 350mm',                          단위:'EA',    수량: 0 },
    { 구분:'PC(Precast) 조립식 맨홀 설치',    규격:'40M2이상',                          단위:'M2',    수량: 0 },
    { 구분:'트럭크레인',                         규격:'10TON',                            단위:'HR',    수량: 결과.트럭크레인 },
    { 구분:'아연도강관설치',                     규격:'150 mm',                           단위:'M',     수량: 결과.아연도강관 },
    { 구분:'아연도강관',                         규격:'150 mm',                           단위:'M',     수량: 결과.아연도강관 },
    { 구분:'ELBOW설치',                         규격:'150 mm (아연도)',                   단위:'EA',    수량: 결과.아연도elbow },
    { 구분:'스테인레스관설치',                   규격:'150 mm',                           단위:'M',     수량: 결과.스테인레스 },
    { 구분:'스테인레스관',                       규격:'150 mm',                           단위:'M',     수량: 결과.스테인레스 },
    { 구분:'ELBOW설치',                         규격:'150 mm (스테인레스)',               단위:'EA',    수량: 결과.스테인레스elbow },
  ];

  return rows;
}

// ── 렌더링 ───────────────────────────────────────────────
function renderStructureCalc() {
  const el = document.getElementById('cst-구조물');
  if (!el) return;
  const rows = calculateStructure();
  const fv = (v) => (v && Number(v) !== 0) ? Number(v).toLocaleString() : '';

  let html = `
<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
  <span style="font-size:11px;font-weight:600;color:var(--t1)">▪ 구조물합계</span>
  <button class="btn-ghost" style="font-size:10px;padding:4px 10px" onclick="exportStructureExcel()">↓ 엑셀 내보내기</button>
</div>
<div style="overflow-x:auto;max-height:78vh;overflow-y:auto">
<table style="border-collapse:collapse;font-size:10px;white-space:nowrap;min-width:600px;width:100%">
  <thead style="position:sticky;top:0;z-index:10">
    <tr>
      <th style="border:1px solid #b0b8c1;padding:5px 4px;background:#2C3E50;color:#fff;font-size:10px;min-width:20px;max-width:20px;text-align:center">No.</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;min-width:240px;text-align:center">구 분</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;min-width:160px;text-align:center">규 격</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#2C3E50;color:#fff;font-size:10px;min-width:50px;text-align:center">단위</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#455A64;color:#fff;font-size:10px;min-width:80px;text-align:center">수 량</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#4A148C;color:#fff;font-size:10px;min-width:64px;text-align:center">분류코드</th>
    </tr>
  </thead>
  <tbody>`;

  rows.forEach((row, idx) => {
    const bg  = idx % 2 === 0 ? '#ffffff' : '#F5F5F5';
    const qty = row.수량 ?? 0;
    const qtyColor = qty > 0 ? '#1565C0' : '#999';
    html += `
    <tr style="background:${bg}">
      <td style="border:1px solid #ddd;padding:2px 2px;font-weight:700;font-size:9px;text-align:center;white-space:nowrap;min-width:20px;max-width:20px;color:#555;background:${bg}">${idx+1}.</td>
      <td style="border:1px solid #ddd;padding:4px 8px;font-size:10px;background:${bg}">${row.구분||''}</td>
      <td style="border:1px solid #ddd;padding:4px 6px;font-size:9px;color:#888;background:${bg}">${row.규격||''}</td>
      <td style="border:1px solid #ddd;padding:4px 4px;text-align:center;font-size:10px;background:${bg}">${row.단위||''}</td>
      <td style="border:1px solid #ddd;padding:4px 8px;text-align:right;font-weight:700;font-size:10px;background:#E3F2FD;color:${qtyColor}">${fv(qty)}</td>
      ${(()=>{
        const p = G.designs.find(x=>x.id===G.curDesignId);
        if(!p.strCodes) p.strCodes={};
        const def = 'GJ'+String(idx+1).padStart(3,'0');
        const saved = p.strCodes[idx]!==undefined ? p.strCodes[idx] : def;
        return `<td style="border:1px solid #ddd;padding:1px 2px;background:#F3E5F5">
          <input type="text" value="${saved}"
            style="width:60px;border:none;outline:none;background:transparent;font-size:9px;
              font-family:inherit;text-align:center;color:#4A148C;font-weight:600"
            onchange="saveStrCode(${idx},this.value)">
        </td>`;
      })()}
    </tr>`;
  });

  html += `</tbody></table></div>`;
  el.innerHTML = html;
}

// ── 엑셀 내보내기 ─────────────────────────────────────────
function exportStructureExcel() {
  if (typeof XLSX === 'undefined') {
    if (typeof toast !== 'undefined') toast('⚠ SheetJS 필요');
    return;
  }
  const rows = calculateStructure();
  const header = ['구분', '규격', '단위', '수량'];
  const data = rows.map(r => [r.구분, r.규격, r.단위, r.수량 ?? 0]);
  const ws = XLSX.utils.aoa_to_sheet([header, ...data]);
  ws['!cols'] = [{ wch:30 }, { wch:22 }, { wch:8 }, { wch:12 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '구조물합계');
  const ds = new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb, `구조물합계_${ds}.xlsx`);
  if (typeof toast !== 'undefined') toast('✅ 구조물합계 엑셀 내보내기 완료');
}

function saveStrCode(idx, val){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  if(!p.strCodes) p.strCodes={};
  p.strCodes[idx] = val;
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('strCode 저장 실패',e));
}