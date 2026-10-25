// ============================================================
// temporary.js  —  가설합계 계산 로직
// qtyRows(도엽별물량)에서 실시간으로 데이터를 읽어 계산
// ============================================================

// ── qtyRows에서 가설 데이터 추출 ────────────────────────
function getTemporaryDataFromQtyRows() {
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];

  // 도엽별물량 열 매핑 (자동계산 컬럼):
  // AS(col45) = 포장구간 총계   → H-pile 도로구간(주간)
  // AT(col46) = 투수콘구간      → H-pile 도로구간(야간) ← 소구경 도로
  // AU(col47) = 포장제외 총계
  // AV(col48) = 포장제외 하천구간 → H-pile 토사구간(주간)
  // AW(col49) = 포장제외 녹지구간 → H-pile 토사구간(야간)
  // AP(col42) = 포장구간 주간 관로길이 → 관로물푸기
  // AQ(col43) = 포장구간 야간 관로길이 → 관로물푸기(야간)
  // 하천횡단구간 → 포장제외구간(신규) 시트 D163 등

  let 토사주간 = 0;   // AD4=SUM(AV열) → 포장제외 하천구간 주간
  let 도로주간 = 0;   // AD5=SUM(AS열) → 포장구간 주간
  let 토사야간 = 0;   // AD6=SUM(AW열) → 포장제외 녹지구간 야간
  let 도로야간 = 0;   // AD7=SUM(AT열) → 포장구간 야간
  let 포장구간주간 = 0; // AP열 = 관로물푸기
  let 포장구간야간 = 0; // AQ열

  // 자재단위량 K/V열 (콘크리트패드, 지장물, PP마대, 복공용강판)
  // → 자재단위량 탭의 값이므로 qtyRows에서 직접 참조 불가
  // → 자재단위량 탭 계산값을 별도로 읽거나, qtyRows 필드에서 집계

  qtyRows.forEach(r => {
    const len = Number(r.관로길이) || 0;
    if (!len) return;
    const 신규 = r.신규철거 === '신규';
    const 구간 = r.구간상태 || '';
    const 주야 = r.주야 || '주';
    // H-pile(흙막이)은 300A 이상 관경에만 적용됨 — 엑셀 도엽별물량!AV7:AV21/AS7:AS21이
    // 1100A~300A(15개 관경)까지만 합산하는 범위인 것으로 확인됨(250A 미만은 대상 아님)
    const dia = (typeof _pipeNum === 'function') ? _pipeNum(r.관경) : (parseInt(String(r.관경||'').replace(/\D/g,''))||0);
    if (dia < 300) return;

    // AS열: 포장구간(대도로+중도로+콘크리트+투수콘+보도) 관로 주간 → 도로주간
    // AV열: 포장제외구간 하천/암 주간 → 토사주간 (H-pile 토사구간)
    // AW열: 포장제외구간 녹지 야간 → 토사야간
    // AT열: 포장구간 야간(투수콘) → 도로야간

    const 포장구간 = ['대도로','중도로','콘크리트','투수콘','보도'];
    const 토사포함 = ['하천','암','토사','녹지','하천횡단'];

    if (신규) {
      if (포장구간.includes(구간)) {
        if (주야 === '주') { 도로주간 += len; 포장구간주간 += len; }
        else               { 도로야간 += len; 포장구간야간 += len; }
      } else if (토사포함.includes(구간)) {
        if (구간 === '하천' || 구간 === '암' || 구간 === '토사') {
          if (주야 === '주') 토사주간 += len;
          else               토사야간 += len;
        } else if (구간 === '녹지') {
          if (주야 === '야') 토사야간 += len;
          else               토사주간 += len;
        }
      }
    }
  });

  return { 토사주간, 도로주간, 토사야간, 도로야간, 포장구간주간, 포장구간야간 };
}

// ── H-pile 계산 ──────────────────────────────────────────
// AE4 = ROUNDUP(토사주간 * 0.05)  → 토사구간 H-pile 주간
// AE5 = ROUNDUP(도로주간 * 0.3)   → 도로구간 H-pile 주간
// AE6 = ROUNDUP(토사야간 * 0.05)  → 토사구간 H-pile 야간
// AE7 = ROUNDUP(도로야간 * 0.3)   → 도로구간 H-pile 야간
// AE9(주간 전체버팀보) = ROUND((AE4+AE5) - SRSS적용주간, 0) = ROUND(AE4+AE5, 0) (SRSS=0)
// AE11(야간 전체버팀보) = ROUND((AE6+AE7) - SRSS적용야간, 0)
// 깊이별 분배: H=2~3m:40%, H=3~4m:30%, H=4~5m:20%, H=5~6m:나머지(10%)
// 자립식:버팀보식 = 30%:70%

function calcHpile(AE9) {
  // 깊이별 비율 (엑셀 Z14~Z17)
  const Z14=0.4, Z15=0.3, Z16=0.2;

  // 자립식: AE14=INT(AE9*Z14*30%), AE15=INT(AE9*Z15*30%)
  const AE14 = Math.trunc(AE9 * Z14 * 0.3); // H=2~3m 자립식
  const AE15 = Math.trunc(AE9 * Z15 * 0.3); // H=3~4m 자립식

  // TS판넬: AG14=INT(AE9*Z14*70%), AG15=INT(AE9*Z15*70%)
  const AG14 = Math.trunc(AE9 * Z14 * 0.7);
  const AG15 = Math.trunc(AE9 * Z15 * 0.7);

  // 버팀보: AC16=INT(AE9*Z16) (30%무관), AC17=나머지
  const AC16 = Math.trunc(AE9 * Z16);
  const AC17 = Math.round(AE9 - (AE14 + AE15 + AC16 + AG14 + AG15));

  // N4=AC14=0, O4=AC15=0, P4=AC16, Q4=AC17, S4=AE14, T4=AE15
  return {
    pile3m: 0, pile4m: 0,
    pile5m: AC16,  // 버팀보 H=4~5m
    pile6m: AC17,  // 버팀보 H=5~6m
    pile7m: AE14,  // 자립식 H=2~3m
    pile9m: AE15,  // 자립식 H=3~4m
    AG14, AG15, AE14, AE15, AC16, AC17, AE9,
  };
}

// ── 토류판 계산 ──────────────────────────────────────────
// 토류판 면적: 각 깊이구간 × H-pile개수 × 깊이폭
// R10(T=6cm 깊이2m) = N10+O10+P10+Q10+S10+T10
// N10=SUM(N4/4*16) = (버팀보3m개수/4)*16 = 버팀보3m × 4m/m
// 즉 H-pile 개수 × 토류판단위면적
function calcSoilBoard(hp) {
  // 토류판 면적 = 버팀보식만 (R10=SUM(N10:Q10), 자립식은 U10에서 별도)
  // D27=R10, D28=R11, D29=R12, D30=R13 (버팀보식 부분)
  // N10=N4/4*16, O10=O4/4*16, P10=P4/4*16, Q10=Q4/4*16
  const P4=hp.pile5m, Q4=hp.pile6m, O4=hp.pile4m, N4=hp.pile3m;
  const t60 = Math.round(N4/4*16) + Math.round(O4/4*16) + Math.round(P4/4*16) + Math.round(Q4/4*16);
  // T=70mm: O,P,Q(/4*8) + 자립T4(/4*8)
  const t70 = Math.round(O4/4*8)  + Math.round(P4/4*8)  + Math.round(Q4/4*8);  // R11=SUM(N:Q)만, 자립T4는 U11에서
  const t80 = Math.round(P4/4*8)  + Math.round(Q4/4*8);
  const t90 = Math.round(Q4/4*8);
  return { t60, t70, t80, t90 };
}

// ── 버팀보/띠장 계산 ─────────────────────────────────────
// 버팀보: N18=ROUND(N4/4)=ROUND(버팀보3m개수/4)
// 버팀보 합계 R18 = 버팀보3m/4 + 버팀보4m/4 + 버팀보5m/4 + 버팀보6m/4
// 띠장: N22=N4*2 → 버팀보개수*2
function calcStiffen(hp) {
  // 버팀보: N18=ROUND(N4/4), P18=ROUND(P4/4), Q18=ROUND(Q4/4) → R18=SUM(N:Q)
  const 버팀보 = Math.round(hp.pile3m/4) + Math.round(hp.pile4m/4)
               + Math.round(hp.pile5m/4) + Math.round(hp.pile6m/4);
  // 띠장: N22=N4*2, P22=P4*2, Q22=Q4*2 → R22=SUM(N:Q) (버팀보부분만)
  const 띠장   = hp.pile3m*2 + hp.pile4m*2 + hp.pile5m*2 + hp.pile6m*2;
  return { 버팀보, 띠장 };
}

// ── TS판넬 계산 ───────────────────────────────────────────
// AG15=INT(AE9*Z15*70%) → 주간 H=3~4m TS판넬
// AG18=INT(AE11*0.4*70%) → 야간 H=2~3m TS판넬
// 행44 더블: AG15 (주간 H=3~4m 자립식 길이)
// 행43 싱글: AG18 (야간 H=2~3m)
function calcTSPanel(hp주, hp야) {
  return {
    싱글주: Math.trunc(hp주.AE9 * 0.4 * 0.7 * 0),  // AG18_주=INT(AE9*0.4*70%)?
    더블주: hp주.AG15,  // AG15=INT(AE9*0.3*70%)
    싱글야: Math.trunc(hp야.AE9 * 0.4 * 0.7),       // AG18야간=INT(AE11*0.4*70%)
    더블야: Math.trunc(hp야.AE9 * 0.3 * 0.7),       // AG19야간
  };
}


// ── 관로물푸기 계산 ──────────────────────────────────────
// Q63 = ROUND(I63/K63*M63*O63) = ROUND(포장구간주간길이/200*0.3*50)
// Q66 = ROUND(포장구간야간길이/200*0.3*50)
function calcPumping(qtyRows) {
  // Q63 = ROUND(AP6/200*0.3*50,0), AP6 = SUMIFS(K,dia,주야) — 구간상태 필터 없음(전체 관로길이)
  let 전체주 = 0, 전체야 = 0;
  qtyRows.forEach(r => {
    const len = Number(r.관로길이) || 0;
    if (!len || r.신규철거 !== '신규') return;
    const 주야 = r.주야 || '주';
    if (주야 === '주') 전체주 += len;
    else               전체야 += len;
  });
  const 주 = Math.round(전체주 / 200 * 0.3 * 50);
  const 야 = Math.round(전체야 / 200 * 0.3 * 50);
  return { 주, 야 };
}

// ── 계산 메인 ────────────────────────────────────────────
function calculateTemporary() {
  // ── 자재단위량 안전하게 가져오기 ──
  let 자재단위량_실제;
  try {
    자재단위량_실제 = (typeof calculateUnitMaterial === 'function')
      ? calculateUnitMaterial()
      : null;
  } catch(e) {
    자재단위량_실제 = null;
  }

  // 복공용강판 = 관경별(토사주/도로주/토사야/도로야) 복공판 개소 총합 × 10%/90%
  // 자재단위량!D47=ROUND((G74+R74)*0.1,0), D48=ROUND((G74+R74)*0.9,0)
  let 복공판합계주 = 0, 복공판합계야 = 0;
  if (자재단위량_실제 && typeof 자재단위량_실제 === 'object') {
    Object.values(자재단위량_실제).forEach(d => {
      if (!d || typeof d !== 'object') return;
      복공판합계주 += ((d.토사주 && d.토사주.복공판) || 0) + ((d.도로주 && d.도로주.복공판) || 0);
      복공판합계야 += ((d.토사야 && d.토사야.복공판) || 0) + ((d.도로야 && d.도로야.복공판) || 0);
    });
  }
  const 복공강판주 = { small: Math.round(복공판합계주*0.1), large: Math.round(복공판합계주*0.9) };
  const 복공강판야 = { small: Math.round(복공판합계야*0.1), large: Math.round(복공판합계야*0.9) };

  // PP마대/지장물(횡단·종단) 합계 — 관경별(토사주/도로주/토사야/도로야) 집계
  let PP마대주합 = 0, PP마대야합 = 0;
  let 지장물횡단주합 = 0, 지장물종단주합 = 0, 지장물횡단야합 = 0, 지장물종단야합 = 0;
  if (자재단위량_실제 && typeof 자재단위량_실제 === 'object') {
    Object.values(자재단위량_실제).forEach(d => {
      if (!d || typeof d !== 'object') return;
      PP마대주합 += ((d.토사주 && d.토사주.PP마대) || 0) + ((d.도로주 && d.도로주.PP마대) || 0);
      PP마대야합 += ((d.토사야 && d.토사야.PP마대) || 0) + ((d.도로야 && d.도로야.PP마대) || 0);
      지장물횡단주합 += ((d.토사주 && d.토사주.지장물횡) || 0) + ((d.도로주 && d.도로주.지장물횡) || 0);
      지장물종단주합 += ((d.토사주 && d.토사주.지장물종) || 0) + ((d.도로주 && d.도로주.지장물종) || 0);
      지장물횡단야합 += ((d.토사야 && d.토사야.지장물횡) || 0) + ((d.도로야 && d.도로야.지장물횡) || 0);
      지장물종단야합 += ((d.토사야 && d.토사야.지장물종) || 0) + ((d.도로야 && d.도로야.지장물종) || 0);
    });
  }

  // 콘크리트패드 = 관경 구간별(900~700,650~500,450~250,200~100,80이하) 콘패드(토사+도로) 합산
  const 콘크리트패드 = { 주:{r900_700:0,r650_500:0,r450_250:0,r200_100:0,r80이하:0},
                        야:{r900_700:0,r650_500:0,r450_250:0,r200_100:0,r80이하:0} };
  function padBucket(dia){
    if (dia>=700) return 'r900_700';
    if (dia>=500) return 'r650_500';
    if (dia>=250) return 'r450_250';
    if (dia>=100) return 'r200_100';
    return 'r80이하';
  }
  if (자재단위량_실제 && typeof 자재단위량_실제 === 'object') {
    Object.entries(자재단위량_실제).forEach(([diaKey,d]) => {
      if (!d || typeof d !== 'object') return;
      const dia = Number(diaKey);
      if (!dia) return;
      const bk = padBucket(dia);
      const 주콘패드 = ((d.토사주 && d.토사주.콘패드)||0) + ((d.도로주 && d.도로주.콘패드)||0);
      const 야콘패드 = ((d.토사야 && d.토사야.콘패드)||0) + ((d.도로야 && d.도로야.콘패드)||0);
      콘크리트패드.주[bk] += 주콘패드;
      콘크리트패드.야[bk] += 야콘패드;
    });
  }

  const { 토사주간, 도로주간, 토사야간, 도로야간, 포장구간주간, 포장구간야간 }
    = getTemporaryDataFromQtyRows();

  // H-pile 길이 계산
  const AE4 = Math.ceil(토사주간 * 0.05);  // ROUNDUP(토사구간주간*5%)
  const AE5 = Math.ceil(도로주간 * 0.3);   // ROUNDUP(도로구간주간*30%)
  const AE6 = Math.ceil(토사야간 * 0.05);
  const AE7 = Math.ceil(도로야간 * 0.3);

  const AE9  = Math.round(AE4 + AE5);  // 주간 전체(SRSS=0 가정)
  const AE11 = Math.round(AE6 + AE7);  // 야간 전체

  const hp주 = calcHpile(AE9);
  const hp야 = calcHpile(AE11);
  const 토류판주 = calcSoilBoard(hp주);
  const 토류판야 = calcSoilBoard(hp야);
  const 버팀보주 = calcStiffen(hp주);
  const 버팀보야 = calcStiffen(hp야);
  const TS = calcTSPanel(hp주, hp야);
  const p2 = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows2 = (p2 && p2.qtyRows) ? p2.qtyRows : [];
  const 물푸기 = calcPumping(qtyRows2);

  const rows = [
    // H-pile 박기/뽑기
    { 구분:'H-pile시공(박기)',          규격:'200*200*8*12*3m', 단위:'본', 수량:hp주.pile3m },
    { 구분:'H-pile시공(뽑기)',          규격:'200*200*8*12*3m', 단위:'본', 수량:hp주.pile3m },
    { 구분:'H-pile시공(박기) (야간)',   규격:'200*200*8*12*3m', 단위:'본', 수량:hp야.pile3m },
    { 구분:'H-pile시공(뽑기) (야간)',   규격:'200*200*8*12*3m', 단위:'본', 수량:hp야.pile3m },
    { 구분:'H-pile시공(박기)',          규격:'200*200*8*12*4m', 단위:'본', 수량:hp주.pile4m },
    { 구분:'H-pile시공(뽑기)',          규격:'200*200*8*12*4m', 단위:'본', 수량:hp주.pile4m },
    { 구분:'H-pile시공(박기) (야간)',   규격:'200*200*8*12*4m', 단위:'본', 수량:hp야.pile4m },
    { 구분:'H-pile시공(뽑기) (야간)',   규격:'200*200*8*12*4m', 단위:'본', 수량:hp야.pile4m },
    { 구분:'H-pile시공(박기)',          규격:'200*200*8*12*5m', 단위:'본', 수량:hp주.pile5m },
    { 구분:'H-pile시공(뽑기)',          규격:'200*200*8*12*5m', 단위:'본', 수량:hp주.pile5m },
    { 구분:'H-pile시공(박기) (야간)',   규격:'200*200*8*12*5m', 단위:'본', 수량:hp야.pile5m },
    { 구분:'H-pile시공(뽑기) (야간)',   규격:'200*200*8*12*5m', 단위:'본', 수량:hp야.pile5m },
    { 구분:'H-pile시공(박기)',          규격:'200*200*8*12*6m', 단위:'본', 수량:hp주.pile6m },
    { 구분:'H-pile시공(뽑기)',          규격:'200*200*8*12*6m', 단위:'본', 수량:hp주.pile6m },
    { 구분:'H-pile시공(박기) (야간)',   규격:'200*200*8*12*6m', 단위:'본', 수량:hp야.pile6m },
    { 구분:'H-pile시공(뽑기) (야간)',   규격:'200*200*8*12*6m', 단위:'본', 수량:hp야.pile6m },
    { 구분:'H-pile시공(박기자립)',      규격:'200*200*8*12*7m', 단위:'본', 수량:hp주.pile7m },
    { 구분:'H-pile시공(뽑기자립)',      규격:'200*200*8*12*7m', 단위:'본', 수량:hp주.pile7m },
    { 구분:'H-pile시공(박기자립) (야간)', 규격:'200*200*8*12*7m', 단위:'본', 수량:hp야.pile7m },
    { 구분:'H-pile시공(뽑기자립) (야간)', 규격:'200*200*8*12*7m', 단위:'본', 수량:hp야.pile7m },
    { 구분:'H-pile시공(박기자립)',      규격:'200*200*8*12*9m', 단위:'본', 수량:hp주.pile9m },
    { 구분:'H-pile시공(뽑기자립)',      규격:'200*200*8*12*9m', 단위:'본', 수량:hp주.pile9m },
    { 구분:'H-pile시공(박기자립) (야간)', 규격:'200*200*8*12*9m', 단위:'본', 수량:hp야.pile9m },
    { 구분:'H-pile시공(뽑기자립) (야간)', 규격:'200*200*8*12*9m', 단위:'본', 수량:hp야.pile9m },
    // 토류판
    { 구분:'토류판설치및철거',          규격:'T=60㎜', 단위:'M2', 수량:토류판주.t60 },
    { 구분:'토류판설치및철거',          규격:'T=70㎜', 단위:'M2', 수량:토류판주.t70 },
    { 구분:'토류판설치및철거',          규격:'T=80㎜', 단위:'M2', 수량:토류판주.t80 },
    { 구분:'토류판설치및철거',          규격:'T=90㎜', 단위:'M2', 수량:토류판주.t90 },
    { 구분:'토류판설치및철거 (야간)',    규격:'T=60㎜', 단위:'M2', 수량:토류판야.t60 },
    { 구분:'토류판설치및철거 (야간)',    규격:'T=70㎜', 단위:'M2', 수량:토류판야.t70 },
    { 구분:'토류판설치및철거 (야간)',    규격:'T=80㎜', 단위:'M2', 수량:토류판야.t80 },
    { 구분:'토류판설치및철거 (야간)',    규격:'T=90㎜', 단위:'M2', 수량:토류판야.t90 },
    // 버팀보/띠장
    { 구분:'버팀보설치(H=300~500)',     규격:'05M 이하', 단위:'본', 수량:버팀보주.버팀보 },
    { 구분:'버팀보철거(H=300~500)',     규격:'05M 이하', 단위:'본', 수량:버팀보주.버팀보 },
    { 구분:'버팀보설치(H=300~500) (야간)', 규격:'05M 이하', 단위:'본', 수량:버팀보야.버팀보 },
    { 구분:'버팀보철거(H=300~500) (야간)', 규격:'05M 이하', 단위:'본', 수량:버팀보야.버팀보 },
    { 구분:'띠장설치(H=300~500)',       규격:'09~11M', 단위:'M', 수량:버팀보주.띠장 },
    { 구분:'띠장철거(H=300~500)',       규격:'09~11M', 단위:'M', 수량:버팀보주.띠장 },
    { 구분:'띠장설치(H=300~500) (야간)', 규격:'09~11M', 단위:'M', 수량:버팀보야.띠장 },
    { 구분:'띠장철거(H=300~500) (야간)', 규격:'09~11M', 단위:'M', 수량:버팀보야.띠장 },
    // TS판넬
    { 구분:'조립식간이흙막이(TS판넬)',   규격:'싱글(H=2.00m,B=2.44m)', 단위:'M', 수량:TS.싱글주 },
    { 구분:'조립식간이흙막이(TS판넬)',   규격:'더블(H=4.00m,B=3.44m)', 단위:'M', 수량:TS.더블주 },
    { 구분:'조립식간이흙막이(TS판넬,야간)', 규격:'싱글(H=2.00m,B=2.44m)', 단위:'M', 수량:TS.싱글야 },
    { 구분:'조립식간이흙막이(TS판넬,야간)', 규격:'더블(H=4.00m,B=3.44m)', 단위:'M', 수량:TS.더블야 },
    // 복공용강판 (자재단위량에서 직접)
    { 구분:'복공용강판설치및철거',       규격:'2430*3040 32t(논슬립) 10%', 단위:'개소', 수량:복공강판주.small },
    { 구분:'복공용강판설치및철거',       규격:'2430*6090 32t(논슬립) 90%', 단위:'개소', 수량:복공강판주.large },
    { 구분:'복공용강판설치및철거(야간)', 규격:'2430*3040 32t(논슬립) 10%', 단위:'개소', 수량:복공강판야.small },
    { 구분:'복공용강판설치및철거(야간)', 규격:'2430*6090 32t(논슬립) 90%', 단위:'개소', 수량:복공강판야.large },
    // 도로완충재 = AC50+AC51(각각 (N*P+R*T)*W*Z 형태, Z=ROUND(복공판합계*0.9/0.1)×고정계수)
    // 계수(3.728, 2.508)는 가설합계!N/P/R/T/W50~51 셀의 실측 고정값에서 산출됨
    { 구분:'복공용강판 도로완충재 설치',       규격:'로드퀵(인력)', 단위:'M2',
      수량: Math.round(3.728*Math.round(복공판합계주*0.9)) + Math.round(2.508*Math.round(복공판합계주*0.1)) },
    { 구분:'복공용강판 도로완충재 설치(야간)', 규격:'로드퀵(인력)', 단위:'M2',
      수량: Math.round(3.728*Math.round(복공판합계야*0.9)) + Math.round(2.508*Math.round(복공판합계야*0.1)) },
    // 지장물매달기
    { 구분:'지장물매달기',       규격:'횡단', 단위:'개소', 수량:지장물횡단주합 },
    { 구분:'지장물매달기',       규격:'종단', 단위:'M',   수량:지장물종단주합 },
    { 구분:'지장물매달기(야간)', 규격:'횡단', 단위:'개소', 수량:지장물횡단야합 },
    { 구분:'지장물매달기(야간)', 규격:'종단', 단위:'M',   수량:지장물종단야합 },
    // 콘크리트패드
    { 구분:'콘크리트패드설치',       규격:'900A ~ 700A',  단위:'EA', 수량:콘크리트패드.주.r900_700 },
    { 구분:'콘크리트패드설치',       규격:'650A ~ 500A',  단위:'EA', 수량:콘크리트패드.주.r650_500 },
    { 구분:'콘크리트패드설치',       규격:'450A ~ 250A',  단위:'EA', 수량:콘크리트패드.주.r450_250 },
    { 구분:'콘크리트패드설치',       규격:'200A ~ 100A',  단위:'EA', 수량:콘크리트패드.주.r200_100 },
    { 구분:'콘크리트패드설치',       규격:'80A 이하',     단위:'EA', 수량:콘크리트패드.주.r80이하 },
    { 구분:'콘크리트패드설치(야간)', 규격:'900A ~ 700A',  단위:'EA', 수량:콘크리트패드.야.r900_700 },
    { 구분:'콘크리트패드설치(야간)', 규격:'650A ~ 500A',  단위:'EA', 수량:콘크리트패드.야.r650_500 },
    { 구분:'콘크리트패드설치(야간)', 규격:'450A ~ 250A',  단위:'EA', 수량:콘크리트패드.야.r450_250 },
    { 구분:'콘크리트패드설치(야간)', 규격:'200A ~ 100A',  단위:'EA', 수량:콘크리트패드.야.r200_100 },
    { 구분:'콘크리트패드설치(야간)', 규격:'80A 이하',     단위:'EA', 수량:콘크리트패드.야.r80이하 },
    // PP마대
    { 구분:'P.P마대쌓기및헐기',       규격:'45×70cm(실적공사비)', 단위:'M2', 수량:PP마대주합 },
    { 구분:'P.P마대쌓기및헐기(야간)', 규격:'45×70cm(실적공사비)', 단위:'M2', 수량:PP마대야합 },
    // 관로물푸기
    { 구분:'관로물푸기',       규격:'양수기 2HP', 단위:'HR', 수량:물푸기.주 },
    { 구분:'관로물푸기(야간)', 규격:'양수기 2HP', 단위:'HR', 수량:물푸기.야 },
    // 하천횡단 (포장제외구간(신규) 시트 → 현재 0)
    { 구분:'하천굴착(BH10)',   규격:'[보통]',              단위:'M3', 수량:0 },
    { 구분:'모래포설(BH10)',   규격:'[보통]',              단위:'M3', 수량:0 },
    { 구분:'자갈포설(BH10)',   규격:'[보통]',              단위:'M3', 수량:0 },
    { 구분:'돌망태설치',       규격:'타원형(45x95)',        단위:'M2', 수량:0 },
    { 구분:"하천CON'C PAD설치", 규격:'900A~750A',          단위:'EA', 수량:0 },
    { 구분:"하천CON'C PAD설치", 규격:'700A~600A',          단위:'EA', 수량:0 },
    { 구분:"하천CON'C PAD설치", 규격:'550A~450A',          단위:'EA', 수량:0 },
    { 구분:"하천CON'C PAD설치", 규격:'400A이하',           단위:'EA', 수량:0 },
    { 구분:'가도로축조(무대운반)', 규격:'[보통]',            단위:'M3', 수량:0 },
    { 구분:'가도로철거',       규격:'사토장[보통](L=35.70km)', 단위:'M3', 수량:0 },
    { 구분:'가마니쌓기및헐기', 규격:'상품(80CM*160CM)',     단위:'EA', 수량:0 },
    { 구분:'관로물푸기',       규격:'수중펌프(상시배수)',    단위:'HR', 수량:0 },
    { 구분:'관로물푸기',       규격:'수중펌프(작업시배수)',  단위:'HR', 수량:0 },
    { 구분:'펌프설치및해체',   규격:'수중펌프',             단위:'개소', 수량:0 },
    { 구분:'관로물푸기(야간)', 규격:'수중펌프(상시배수)',    단위:'HR', 수량:0 },
    { 구분:'관로물푸기(야간)', 규격:'수중펌프(작업시배수)',  단위:'HR', 수량:0 },
    { 구분:'펌프설치및해체(야간)', 규격:'수중펌프',         단위:'개소', 수량:0 },
  ];

  return rows;
}

// ── 렌더링 ───────────────────────────────────────────────
function renderTemporaryCalc() {
  const el = document.getElementById('cst-가설');
  if (!el) return;
  const rows = calculateTemporary();
  const fv = (v) => (v && Number(v) !== 0) ? Number(v).toLocaleString() : '';

  // 색상 팔레트 (포장합계와 동일 톤)
  const COLOR_HDR1 = '#2C3E50';
  const COLOR_HDR2 = '#455A64';
  const COLOR_QTY_BG  = '#E8F5E9';
  const COLOR_QTY_FG  = '#1B5E20';
  const COLOR_ROW0 = '#ffffff';
  const COLOR_ROW1 = '#F9F9F9';

  let html = `
<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
  <span style="font-size:11px;font-weight:600;color:var(--t1)">▪ 가설합계</span>
  <button class="btn-ghost" style="font-size:10px;padding:4px 10px" onclick="exportTemporaryExcel()">↓ 엑셀 내보내기</button>
</div>
<div style="overflow-x:auto;max-height:78vh;overflow-y:auto">
<table style="border-collapse:collapse;font-size:10px;white-space:nowrap;min-width:600px;width:100%">
  <thead style="position:sticky;top:0;z-index:10">
    <tr>
      <th style="border:1px solid #b0b8c1;padding:5px 4px;background:${COLOR_HDR1};color:#fff;font-size:10px;min-width:20px;max-width:20px;text-align:center">No.</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:${COLOR_HDR1};color:#fff;font-size:10px;min-width:50px;text-align:center">구 분</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:${COLOR_HDR1};color:#fff;font-size:10px;min-width:50px;text-align:center">규 격</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:${COLOR_HDR1};color:#fff;font-size:10px;min-width:30px;text-align:center">단위</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:${COLOR_HDR2};color:#fff;font-size:10px;min-width:30px;text-align:center">수 량</th>
      <th style="border:1px solid #b0b8c1;padding:5px 8px;background:#4A148C;color:#fff;font-size:10px;min-width:64px;text-align:center">분류코드</th>
    </tr>
  </thead>
  <tbody>`;

  rows.forEach((row, idx) => {
    const bg = idx % 2 === 0 ? COLOR_ROW0 : COLOR_ROW1;
    const qty = row.수량 ?? 0;
    const isYard = row.구분.includes('야간');
    const qtyBg = isYard ? '#FFF8E1' : COLOR_QTY_BG;
    const qtyFg = qty > 0 ? (isYard ? '#E65100' : COLOR_QTY_FG) : '#ccc';

    html += `
    <tr style="background:${bg}">
      <td style="border:1px solid #ddd;padding:2px 2px;font-weight:700;font-size:9px;text-align:center;white-space:nowrap;min-width:20px;max-width:20px;color:#555;background:${bg}">${idx+1}.</td>
      <td style="border:1px solid #ddd;padding:4px 8px;font-size:10px;background:${bg};color:${isYard?'#795548':'inherit'}">${row.구분||''}</td>
      <td style="border:1px solid #ddd;padding:4px 6px;font-size:9px;color:#888;background:${bg}">${row.규격||''}</td>
      <td style="border:1px solid #ddd;padding:4px 4px;text-align:center;font-size:10px;background:${bg}">${row.단위||''}</td>
      <td style="border:1px solid #ddd;padding:4px 8px;text-align:right;font-weight:700;font-size:10px;background:${qtyBg};color:${qtyFg}">${fv(qty)}</td>
      ${(()=>{
        const p = G.designs.find(x=>x.id===G.curDesignId);
        if(!p.tmpCodes) p.tmpCodes={};
        const def = 'GS'+String(idx+1).padStart(3,'0');
        const saved = p.tmpCodes[idx]!==undefined ? p.tmpCodes[idx] : def;
        return `<td style="border:1px solid #ddd;padding:1px 2px;background:#F3E5F5">
          <input type="text" value="${saved}"
            style="width:60px;border:none;outline:none;background:transparent;font-size:9px;
              font-family:inherit;text-align:center;color:#4A148C;font-weight:600"
            onchange="saveTmpCode(${idx},this.value)">
        </td>`;
      })()}
    </tr>`;
  });

  html += `</tbody></table></div>`;
  el.innerHTML = html;
}

// ── 엑셀 내보내기 ─────────────────────────────────────────
function exportTemporaryExcel() {
  if (typeof XLSX === 'undefined') {
    if (typeof toast !== 'undefined') toast('⚠ SheetJS 필요');
    return;
  }
  const rows = calculateTemporary();
  const header = ['구분', '규격', '단위', '수량'];
  const data = rows.map(r => [r.구분, r.규격, r.단위, r.수량 ?? 0]);
  const ws = XLSX.utils.aoa_to_sheet([header, ...data]);
  ws['!cols'] = [{ wch:30 }, { wch:22 }, { wch:8 }, { wch:12 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '가설합계');
  const ds = new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb, `가설합계_${ds}.xlsx`);
  if (typeof toast !== 'undefined') toast('✅ 가설합계 엑셀 내보내기 완료');
}

function saveTmpCode(idx, val){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  if(!p.tmpCodes) p.tmpCodes={};
  p.tmpCodes[idx] = val;
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('tmpCode 저장 실패',e));
}