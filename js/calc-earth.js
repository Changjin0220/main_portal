/* ══════════════════════════════════════════
   calc-earth.js  v7 (암구간 중복 수정)
   - 터파기 행: 토사/녹지/하천만, 풍화암/연암 칸 비움
   - 기계터파기(풍화암): 풍화암 칸만
   - 기계터파기(연암): 연암 칸만
   - 잔토처리(풍화암/연암): 각각 해당 칸만
══════════════════════════════════════════ */

const EARTH_IS_POJANG = {
  '토사':false,'녹지':false,'하천':false,'암':false,'하천횡단':false,
  '대도로':true,'중도로':true,'콘크리트':true,'보도':true,'투수콘':true,
};

function _pipeNum(v){ return parseInt(String(v).replace(/\D/g,''))||0; }
function _r2e(v)    { return Math.round((v||0)*100)/100; }
function _roundE(v) { return Math.round(v||0); }

/* ─── 암구간 5% 배정 + 포장구간 0.7 길이계수 + 보도길이 보정 ───
   엑셀 '포장구간(신규)': 대도로/중도로/콘크리트/투수콘 블록은 보도길이만큼 빼고,
   보도 블록은 보도길이만큼 더함(SUMIFS(K)±SUMIFS(L)-SUMIFS(AM)). */
function _splitRockLen(len, ground, boLen){
  if(ground === '암') return { 실제len: len, 암len: 0 };
  const 암len = Math.round(len * 0.05);
  const P = (typeof POJANG_PARAMS !== 'undefined') ? POJANG_PARAMS[ground] : null;
  const lenFactor = P ? P.lenFactor : 1.0;
  const boSign = P ? P.boSign : 0;
  const 기준len = lenFactor < 1 ? Math.ceil(len * lenFactor) : len;
  const bo = boSign * (Number(boLen)||0);
  return {
    실제len: _r2e(기준len - 암len + bo),
    암len:   _r2e(암len),
  };
}

/* ─── 배관연장 산출 (2% 할증) ─── */
function calcPipeLen(len){
  return _r2e(len * 2 * 1.02);
}

/* ─── 용접 개소 계산 ─── */
function earthCalcWeldCnt(row){
  const len  = Number(row.관로길이)||0;
  const pipe = _pipeNum(row.관경);
  const type = (row.메인분기인입||'메인').trim();
  if(!len||!pipe) return 0;

  // 엑셀 수식: ROUND(K/interval * BA/2, 0) * 2, 최소 4
  // BA: 메인=1.29, 분기/인입=1.82
  // interval: >100A=12, ≤100A=6
  function weldCalc(interval, BA){
    const cnt = Math.round(len / interval * BA / 2) * 2;
    return (cnt < 4 && len > 0) ? 4 : cnt;
  }

  if(type === '메인')                return weldCalc(12, 1.29);
  if(type === '분기' && pipe > 100)  return weldCalc(12, 1.82);
  if(type === '분기' && pipe <= 100) return weldCalc(6,  1.82);
  if(type === '인입' && pipe > 100)  return weldCalc(12, 1.82);
  if(type === '인입' && pipe <= 100) return weldCalc(6,  1.82);
  return 0;
}

/* ─── 행별 토공 계산 ─── */
function earthCalcRow(row){
  const len    = Number(row.관로길이)||0;
  const pipe   = _pipeNum(row.관경);
  const ground = row.구간상태;
  if(!len||!pipe||!ground) return null;

  const { 실제len, 암len } = _splitRockLen(len, ground, row.보도길이);

  const unit = getUnitRow(pipe, ground, row.신규철거);
  if(!unit) return null;

  // 암구간 단위량 (참고파일 '암구간' 시트 기준, 기울기 0.2·재사용 없음)
  const unitAm = calcUnitAm(pipe);

  // 용접부
  const wCnt  = earthCalcWeldCnt(row);
  const wUnit = getWeldUnitRow(pipe, ground);

  let w터=0, w모=0, w잔=0, w바=0;
  if(wUnit && wCnt>0){
    w터 = _r2e(wUnit.추가터파기     * wCnt);
    w모 = _r2e(wUnit.추가모래       * wCnt);
    w잔 = _r2e(wUnit.잔토량         * wCnt);
    w바 = _r2e(wUnit.추가바닥면다짐 * wCnt);  // calc-earth-unit.js의 키명과 일치
  }

  // 암구간 물량 (풍화암 70%, 연암 30%)
  const 암터파기   = _r2e((unitAm?.터파기   ||0) * 암len);
  const 암모래1    = _r2e((unitAm?.모래1    ||0) * 암len);
  const 암모래2    = _r2e((unitAm?.모래2    ||0) * 암len);
  const 암되메우기 = _r2e((unitAm?.되메우기 ||0) * 암len);
  const 암잔토처리 = _r2e((unitAm?.잔토     ||0) * 암len);
  const 암바닥     = _r2e((unitAm?.바닥     ||0) * 암len);

  // 토류벽(대도로/중도로/콘크리트 신규 전용, 나머지 30% 구간) — 엑셀 '토류벽' 시트:
  // 길이=ROUNDUP(관로길이*0.3,0), 단위량은 포장구간 신규와 동일 표(calcUnitPojang) 사용.
  // 토공합계에서 터파기/되메우기(모래다짐)/잔토처리/바닥면다짐/모래깔기/모래채움에 전부 합산됨.
  const TORYU_GROUNDS = ['대도로','중도로']; // 콘크리트는 토류벽 시트에 수식이 비어있어 제외(확인됨)
  const 토류벽len = (TORYU_GROUNDS.includes(ground) && (row.신규철거||'신규')==='신규')
    ? Math.ceil(len * 0.3) : 0;

  return {
    구간상태:  ground,
    주야:      (row.주야||'주').startsWith('야') ? '야' : '주',
    신규철거:  (row.신규철거||'신규'),
    관로길이:  len,
    실제len,
    암len,
    토류벽len,
    배관연장:  calcPipeLen(len),
    용접개소:  wCnt,

    // 배관부 (실제len 기준, 용접부 제외 + 토류벽 30% 구간 합산)
    터파기:    _r2e(unit.터파기    * (실제len + 토류벽len)),
    // 모래1: 엑셀 '토류벽' 시트의 중도로 모래1 단위량이 실제로는 모래1이 아니라
    // L1(바닥폭, 기울기=0이라 바닥폭과 동일)을 잘못 참조하고 있음(원본 확인됨) — 그대로 재현
    모래1:     _r2e(unit.모래1 * 실제len + (ground==='중도로' ? _getL(pipe) : unit.모래1) * 토류벽len),
    모래2:     _r2e(unit.모래2     * (실제len + 토류벽len)),
    모래3:     _r2e((unit.모래3||0)* 실제len),
    되메우기:  _r2e(unit.되메우기  * (실제len + 토류벽len)),
    잔토처리:  _r2e(unit.잔토      * (실제len + 토류벽len)),
    바닥면다짐:_r2e(unit.바닥      * (실제len + 토류벽len)),

    // 암구간 → 풍화암(70%) / 연암(30%) 분리
    풍화암터파기:   _r2e(암터파기   * 0.7),
    풍화암모래1:    _r2e(암모래1    * 0.7),
    풍화암모래2:    _r2e(암모래2    * 0.7),
    풍화암되메우기: _r2e(암되메우기 * 0.7),
    풍화암잔토처리: _r2e(암잔토처리 * 0.7),
    풍화암바닥:     _r2e(암바닥     * 0.7),

    연암터파기:   _r2e(암터파기   * 0.3),
    연암모래1:    _r2e(암모래1    * 0.3),
    연암모래2:    _r2e(암모래2    * 0.3),
    연암되메우기: _r2e(암되메우기 * 0.3),
    연암잔토처리: _r2e(암잔토처리 * 0.3),
    연암바닥:     _r2e(암바닥     * 0.3),

    // 용접부 별도
    용접터파기:  w터,
    용접모래:    w모,   // 추가모래 (터파기와 동일)
    용접잔토:    w잔,   // 잔토량 (터파기와 동일)
    용접바닥다짐: w바,   // 0.96 × 개소
};
}

/* ─── 전체 집계 ─── */
function earthCalcAll(qtyRows){
  // 풍화암/연암을 암에서 분리하여 별도 그룹으로 관리
  const GROUPS = [
    '토사','녹지','하천','풍화암','연암',
    '대도로','중도로','콘크리트','투수콘','보도',
    '용접부_비포장','용접부_포장'
  ];
  const FIELDS = [
    '터파기','모래1','모래2','모래3',
    '되메우기','잔토처리','바닥면다짐'
  ];

  const R = {};
  ['주','야'].forEach(jy=>{
    R[jy]={};
    ['신규','철거'].forEach(sr=>{
      R[jy][sr]={};
      GROUPS.forEach(g=>{
        R[jy][sr][g]={};
        FIELDS.forEach(f=>R[jy][sr][g][f]=0);
      });
    });
  });

  const PIPE_SUM = { 주:{신규:0,철거:0}, 야:{신규:0,철거:0} };

  (qtyRows||[]).forEach(row=>{
    const c = earthCalcRow(row);
    if(!c) return;

    const jy = c.주야;
    const sr = c.신규철거==='철거' ? '철거' : '신규';
    const gs = c.구간상태;

    PIPE_SUM[jy][sr] = _r2e(PIPE_SUM[jy][sr] + c.배관연장);

    const gkey =
      gs==='토사'     ? '토사'    :
      gs==='녹지'     ? '녹지'    :
      (gs==='하천'||gs==='하천횡단') ? '하천' :
      gs==='암'       ? null      : // 암 직접입력은 별도처리
      gs==='대도로'   ? '대도로'  :
      gs==='중도로'   ? '중도로'  :
      gs==='콘크리트' ? '콘크리트':
      gs==='투수콘'   ? '투수콘'  :
      gs==='보도'     ? '보도'    : null;

    // 배관부 누적 (암 직접입력 제외)
    if(gkey){
      FIELDS.forEach(f=>{
        R[jy][sr][gkey][f] = _r2e(R[jy][sr][gkey][f] + (c[f]||0));
      });
    }

    // 보도길이: 구간상태와 무관하게 '보도' 블록에 별도로 더해짐(엑셀 '포장구간(신규)' 보도 블록의
    // SUMIFS(L열,관경/주야/신규철거)가 구간상태를 필터하지 않음을 확인)
    const 보도len = Number(row.보도길이) || 0;
    if(보도len > 0){
      const pipe = _pipeNum(row.관경);
      const uBodo = calcUnitPojang(pipe, '보도');
      if(uBodo){
        R[jy][sr]['보도']['터파기']   = _r2e(R[jy][sr]['보도']['터파기']   + _r2e(uBodo.터파기*보도len));
        R[jy][sr]['보도']['모래1']    = _r2e(R[jy][sr]['보도']['모래1']    + _r2e(uBodo.모래1*보도len));
        R[jy][sr]['보도']['모래2']    = _r2e(R[jy][sr]['보도']['모래2']    + _r2e(uBodo.모래2*보도len));
        R[jy][sr]['보도']['되메우기'] = _r2e(R[jy][sr]['보도']['되메우기'] + _r2e(uBodo.되메우기*보도len));
        R[jy][sr]['보도']['잔토처리'] = _r2e(R[jy][sr]['보도']['잔토처리'] + _r2e(uBodo.잔토*보도len));
        R[jy][sr]['보도']['바닥면다짐']=_r2e(R[jy][sr]['보도']['바닥면다짐']+ _r2e(uBodo.바닥*보도len));
      }
    }

    // 암 직접입력인 경우: 풍화암70% + 연암30%로 직접 분배
    if(gs === '암'){
      const ua = calcUnitTosa(_pipeNum(row.관경));
      const len = c.실제len; // 암구간이면 실제len=전체
      FIELDS.forEach(f=>{
        const v = _r2e((ua?.[f==='잔토처리'?'잔토':f==='바닥면다짐'?'바닥':f]||0) * len);
        R[jy][sr]['풍화암'][f] = _r2e(R[jy][sr]['풍화암'][f] + _r2e(v*0.7));
        R[jy][sr]['연암'][f]   = _r2e(R[jy][sr]['연암'][f]   + _r2e(v*0.3));
      });
    }

    // 암구간 5% 누적 (비암구간에서 자동 배정)
    if(gs !== '암' && c.암len > 0){
      // 풍화암 (70%)
      R[jy][sr]['풍화암']['터파기']    = _r2e(R[jy][sr]['풍화암']['터파기']    + c.풍화암터파기);
      R[jy][sr]['풍화암']['모래1']     = _r2e(R[jy][sr]['풍화암']['모래1']     + c.풍화암모래1);
      R[jy][sr]['풍화암']['모래2']     = _r2e(R[jy][sr]['풍화암']['모래2']     + c.풍화암모래2);
      R[jy][sr]['풍화암']['되메우기']  = _r2e(R[jy][sr]['풍화암']['되메우기']  + c.풍화암되메우기);
      R[jy][sr]['풍화암']['잔토처리']  = _r2e(R[jy][sr]['풍화암']['잔토처리']  + c.풍화암잔토처리);
      R[jy][sr]['풍화암']['바닥면다짐']= _r2e(R[jy][sr]['풍화암']['바닥면다짐']+ c.풍화암바닥);
      // 연암 (30%)
      R[jy][sr]['연암']['터파기']    = _r2e(R[jy][sr]['연암']['터파기']    + c.연암터파기);
      R[jy][sr]['연암']['모래1']     = _r2e(R[jy][sr]['연암']['모래1']     + c.연암모래1);
      R[jy][sr]['연암']['모래2']     = _r2e(R[jy][sr]['연암']['모래2']     + c.연암모래2);
      R[jy][sr]['연암']['되메우기']  = _r2e(R[jy][sr]['연암']['되메우기']  + c.연암되메우기);
      R[jy][sr]['연암']['잔토처리']  = _r2e(R[jy][sr]['연암']['잔토처리']  + c.연암잔토처리);
      R[jy][sr]['연암']['바닥면다짐']= _r2e(R[jy][sr]['연암']['바닥면다짐']+ c.연암바닥);
    }

    // 용접부 별도 누적 — 엑셀 '용접부' 시트는 비포장은 토사/녹지만, 포장은 대도로/중도로만 다룸
    // (하천/암/하천횡단/콘크리트/투수콘/보도는 용접부 추가터파기 대상이 아님— 원본 확인됨)
    const wkey = (gs==='토사'||gs==='녹지'||gs==='하천') ? '용접부_비포장'
               : (gs==='대도로'||gs==='중도로') ? '용접부_포장'
               : null;
    if(wkey){
      R[jy][sr][wkey]['터파기']    = _r2e(R[jy][sr][wkey]['터파기']    + c.용접터파기);
      R[jy][sr][wkey]['모래2']     = _r2e(R[jy][sr][wkey]['모래2']     + c.용접모래);
      R[jy][sr][wkey]['잔토처리']  = _r2e(R[jy][sr][wkey]['잔토처리']  + c.용접잔토);
      R[jy][sr][wkey]['바닥면다짐']= _r2e(R[jy][sr][wkey]['바닥면다짐']+ c.용접바닥다짐);
    }
  });

  return { R, PIPE_SUM };
}

/* ─── 수동 수정값 저장소 ─── */
let _earthOverride = {};
function _getKey(ri,ck){ return `${ri}_${ck}`; }
function _onEarthInput(ri,ck,val){
  _earthOverride[_getKey(ri,ck)] = Number(val)||0;
  _updateEarthTotals(ri);
}
function _updateEarthTotals(ri){
  const COLS_비신=['비신토사','비신녹지','비신하천','비신풍화암','비신연암','비신용접'];
  const COLS_포신=['포신대도로','포신중도로','포신콘크리트','포신투수콘','포신보도','포신용접'];
  const COLS_비철=['비철토사','비철녹지','비철하천','비철풍화암','비철연암','비철용접'];
  const COLS_포철=['포철대도로','포철중도로','포철콘크리트','포철투수콘','포철보도','포철용접'];
  const getV=ck=>{ const el=document.getElementById(`ec_${ri}_${ck}`); return el?Number(el.value)||0:0; };
  const 비신소=COLS_비신.reduce((s,c)=>s+getV(c),0);
  const 포신소=COLS_포신.reduce((s,c)=>s+getV(c),0);
  const 비철소=COLS_비철.reduce((s,c)=>s+getV(c),0);
  const 포철소=COLS_포철.reduce((s,c)=>s+getV(c),0);
  const 총=비신소+포신소+비철소+포철소;
  const set=(id,v)=>{ const el=document.getElementById(id); if(el) el.textContent=v?v.toLocaleString():'-'; };
  set(`ec_${ri}_비신소계`,비신소);
  set(`ec_${ri}_포신소계`,포신소);
  set(`ec_${ri}_비철소계`,비철소);
  set(`ec_${ri}_포철소계`,포철소);
  set(`ec_${ri}_총계`,총);
}

/* ─── 렌더링 ─── */
function renderEarthCalc(qtyRows){
  const el = document.getElementById('cst-토공');
  if(!el) return;
  _earthOverride = {};

 // qtyRows가 비어있어도 틀은 항상 표시
  const _qtyRows = qtyRows || [];

  const { R, PIPE_SUM } = earthCalcAll(_qtyRows);

  // ── 헬퍼: 그룹별 직접 접근 (풍화암/연암 분리) ──
  const g  = (jy,sr,gk,f)=> _roundE(R[jy]?.[sr]?.[gk]?.[f]||0);
  const gFloor = (jy,sr,gk,f)=> Math.floor(R[jy]?.[sr]?.[gk]?.[f]||0); // 엑셀 INT() 방식(풍화암/연암 최종값)
  const 용접비 = (jy,sr,f)=> _roundE(R[jy]?.[sr]?.['용접부_비포장']?.[f]||0);
  const 용접포 = (jy,sr,f)=> _roundE(R[jy]?.[sr]?.['용접부_포장']?.[f]||0);
  const 모래채움비 = (jy,sr,gk)=> g(jy,sr,gk,'모래2');
  const 모래채움포 = (jy,sr,gk)=> _roundE(
    (R[jy]?.[sr]?.[gk]?.['모래2']||0)+(R[jy]?.[sr]?.[gk]?.['모래3']||0)
  );

  const 배관연장_주신 = _roundE(PIPE_SUM['주']['신규']);
  const 배관연장_야신 = _roundE(PIPE_SUM['야']['신규']);
  const 배관연장_주철 = _roundE(PIPE_SUM['주']['철거']);
  const 배관연장_야철 = _roundE(PIPE_SUM['야']['철거']);
  const 배관연장_총   = 배관연장_주신+배관연장_야신+배관연장_주철+배관연장_야철;

  /*
   * 비(포장제외) 배열: [토사, 녹지, 하천, 풍화암, 연암, 용접부]
   * 포(포장구간)  배열: [대도로, 중도로, 콘크리트, 투수콘, 보도, 용접부]
   *
   * ★ 핵심 규칙 (두번째 사진 기준):
   *   터파기 행          → 비:[토사,녹지,하천, 0, 0, 용접비]  풍화암/연암 칸 비움
   *   기계터파기(풍화암) → 비:[0, 0, 0, 풍화암, 0, 0]
   *   기계터파기(연암)   → 비:[0, 0, 0, 0, 연암, 0]
   *   되메우기(현장토)   → 비:[토사×0.7, 녹지×0.7, 하천×0.7, 풍화암×0.7, 연암×0.7, 용접비×0.7]
   *   잔토처리(풍화암)   → 비:[0, 0, 0, 풍화암, 0, 0]
   *   잔토처리(연암)     → 비:[0, 0, 0, 0, 연암, 0]
   */
  const ROWS = [
    // ── 터파기: 풍화암/연암 칸 0 ──
    {구분:'터파기',규격:'택지[토사구간]',단위:'M3',
     fn:(jy,sr)=>({
       비:[g(jy,sr,'토사','터파기'),g(jy,sr,'녹지','터파기'),
           0, 0, 0, 용접비(jy,sr,'터파기')], // 하천은 '기계터파기(BH06 하천구간)' 행에서만 집계(중복방지)
       포:[null,null,null,null,null,null]})},
    {구분:'터파기(야간)',규격:'택지[토사구간]',단위:'M3',
     fn:(jy,sr)=>({
       비:[g(jy,sr,'토사','터파기'),g(jy,sr,'녹지','터파기'),
           0, 0, 0, 용접비(jy,sr,'터파기')],
       포:[null,null,null,null,null,null]})},
    {구분:'터파기',규격:'도심[도로구간]',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,null,null,null],
       포:[g(jy,sr,'대도로','터파기'),g(jy,sr,'중도로','터파기'),
           g(jy,sr,'콘크리트','터파기'),g(jy,sr,'투수콘','터파기'),
           g(jy,sr,'보도','터파기'),용접포(jy,sr,'터파기')]})},
    {구분:'터파기(야간)',규격:'도심[도로구간]',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,null,null,null],
       포:[g(jy,sr,'대도로','터파기'),g(jy,sr,'중도로','터파기'),
           g(jy,sr,'콘크리트','터파기'),g(jy,sr,'투수콘','터파기'),
           g(jy,sr,'보도','터파기'),용접포(jy,sr,'터파기')]})},
     // 기계터파기(하천)
    {구분:'기계터파기',규격:'BH06(하천구간)',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,g(jy,sr,'하천','터파기'),null,null,null],포:[null,null,null,null,null,null]})},
    {구분:'기계터파기(야간)',규격:'BH06(하천구간)',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,g(jy,sr,'하천','터파기'),null,null,null],포:[null,null,null,null,null,null]})},
    // 기계터파기(풍화암)
    {구분:'기계터파기(풍화암)',규격:'BH06+대형브레이커06',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,gFloor(jy,sr,'풍화암','터파기'),null,null],포:[null,null,null,null,null,null]})},
    {구분:'기계터파기(풍화암)(야간)',규격:'BH06+대형브레이커06',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,gFloor(jy,sr,'풍화암','터파기'),null,null],포:[null,null,null,null,null,null]})},
    // 기계터파기(연암)
    {구분:'기계터파기(연암)',규격:'BH06+대형브레이커06',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,null,gFloor(jy,sr,'연암','터파기'),null],포:[null,null,null,null,null,null]})},
    {구분:'기계터파기(연암)(야간)',규격:'BH06+대형브레이커06',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,null,gFloor(jy,sr,'연암','터파기'),null],포:[null,null,null,null,null,null]})},
    // 되메우기(현장토)
    {구분:'되메우기(현장토)',규격:'[양호](살수제외)',단위:'M3',
     fn:(jy,sr)=>({
       비:[_roundE(g(jy,sr,'토사','되메우기')*0.7),_roundE(g(jy,sr,'녹지','되메우기')*0.7),
           _roundE(g(jy,sr,'하천','되메우기')*0.7), 0,
           0,_roundE(용접비(jy,sr,'되메우기')*0.7)],
       포:[null,null,null,null,null,null]})},
    {구분:'되메우기(현장토)(야간)',규격:'[양호](살수제외)',단위:'M3',
     fn:(jy,sr)=>({
       비:[_roundE(g(jy,sr,'토사','되메우기')*0.7),_roundE(g(jy,sr,'녹지','되메우기')*0.7),
           _roundE(g(jy,sr,'하천','되메우기')*0.7), 0,
           0,_roundE(용접비(jy,sr,'되메우기')*0.7)],
       포:[null,null,null,null,null,null]})},
    // 되메우기(집토장토)-토사구간
    {구분:'되메우기(집토장토)',규격:'토사구간[양호](L=5.00km)',단위:'M3',
     fn:(jy,sr)=>({
       비:[_roundE(g(jy,sr,'토사','되메우기')*0.3),_roundE(g(jy,sr,'녹지','되메우기')*0.3),
           _roundE(g(jy,sr,'하천','되메우기')*0.3), 0,
           0,_roundE(용접비(jy,sr,'되메우기')*0.3)],
       포:[null,null,null,null,null,null]})},
    {구분:'되메우기(집토장토)(야간)',규격:'토사구간[보통](L=5.00km)',단위:'M3',
     fn:(jy,sr)=>({
       비:[_roundE(g(jy,sr,'토사','되메우기')*0.3),_roundE(g(jy,sr,'녹지','되메우기')*0.3),
           _roundE(g(jy,sr,'하천','되메우기')*0.3), 0,
           0,_roundE(용접비(jy,sr,'되메우기')*0.3)],
       포:[null,null,null,null,null,null]})},
    // 되메우기(집토장토)-도로구간: 엑셀상 이 행은 항상 공란(도로구간은 집토장토 되메우기 미사용)
    {구분:'되메우기(집토장토)',규격:'도로구간[보통](L=5.00km)',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,null,null,null],
       포:[null,null,null,null,null,null]})},
    {구분:'되메우기(집토장토)(야간)',규격:'도로구간[불량](L=5.00km)',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,null,null,null],
       포:[null,null,null,null,null,null]})},
     // ── 되메우기(모래다짐) ──
    {구분:'되메우기(모래다짐)',규격:'진동롤라[보통](2.5TON)',단위:'M3',
     fn:(jy,sr)=>({
       비:[null,null,null,null,null,
           용접비(jy,sr,'모래2')],
       포:[g(jy,sr,'대도로','되메우기'),g(jy,sr,'중도로','되메우기'),
           g(jy,sr,'콘크리트','되메우기'),g(jy,sr,'투수콘','되메우기'),
           g(jy,sr,'보도','되메우기'),용접포(jy,sr,'모래2')]})},
    {구분:'되메우기(모래다짐)(야간)',규격:'진동롤라[불량](2.5TON)',단위:'M3',
     fn:(jy,sr)=>({
       비:[null,null,null,null,null,
           용접비(jy,sr,'모래2')],
       포:[g(jy,sr,'대도로','되메우기'),g(jy,sr,'중도로','되메우기'),
           g(jy,sr,'콘크리트','되메우기'),g(jy,sr,'투수콘','되메우기'),
           g(jy,sr,'보도','되메우기'),용접포(jy,sr,'모래2')]})},
    // 잔토처리-토사구간
    {구분:'잔토처리(상차제외)',규격:'토사구간[양호](L=35.70km)',단위:'M3',
     fn:(jy,sr)=>({
       비:[g(jy,sr,'토사','잔토처리'),g(jy,sr,'녹지','잔토처리'),
           g(jy,sr,'하천','잔토처리'), 0, 0, 용접비(jy,sr,'잔토처리')],
       포:[null,null,null,null,null,null]})},
    {구분:'잔토처리(상차제외)(야간)',규격:'토사구간[불량](L=35.70km)',단위:'M3',
     fn:(jy,sr)=>({
       비:[g(jy,sr,'토사','잔토처리'),g(jy,sr,'녹지','잔토처리'),
           g(jy,sr,'하천','잔토처리'), 0, 0, 용접비(jy,sr,'잔토처리')],
       포:[null,null,null,null,null,null]})},
    // 잔토처리-도로구간
    {구분:'잔토처리(상차제외)',규격:'도로구간[보통](L=35.70km)',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,null,null,null],
       포:[g(jy,sr,'대도로','잔토처리'),g(jy,sr,'중도로','잔토처리'),
           g(jy,sr,'콘크리트','잔토처리'),g(jy,sr,'투수콘','잔토처리'),
           g(jy,sr,'보도','잔토처리'),용접포(jy,sr,'잔토처리')]})},
    {구분:'잔토처리(상차제외)(야간)',규격:'도로구간[불량](L=35.70km)',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,null,null,null],
       포:[g(jy,sr,'대도로','잔토처리'),g(jy,sr,'중도로','잔토처리'),
           g(jy,sr,'콘크리트','잔토처리'),g(jy,sr,'투수콘','잔토처리'),
           g(jy,sr,'보도','잔토처리'),용접포(jy,sr,'잔토처리')]})},
    // ── 잔토처리(풍화암): 기계터파기(풍화암) 물량과 동일 ──
    {구분:'잔토처리(풍화암)',규격:'사토장[보통](L=35.70km)',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,gFloor(jy,sr,'풍화암','터파기'),null,null],포:[null,null,null,null,null,null]})},
    {구분:'잔토처리(풍화암)(야간)',규격:'사토장[불량](L=35.70km)',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,gFloor(jy,sr,'풍화암','터파기'),null,null],포:[null,null,null,null,null,null]})},
    // ── 잔토처리(연암): 기계터파기(연암) 물량과 동일 ──
    {구분:'잔토처리(연암)',규격:'사토장[보통](L=35.70km)',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,null,gFloor(jy,sr,'연암','터파기'),null],포:[null,null,null,null,null,null]})},
    {구분:'잔토처리(연암)(야간)',규격:'사토장[불량](L=35.70km)',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,null,gFloor(jy,sr,'연암','터파기'),null],포:[null,null,null,null,null,null]})},
     // ── 바닥면다짐 ──
    {구분:'바닥면다짐',규격:'플레이트콤펙터[보통]',단위:'M2',
     fn:(jy,sr)=>({
       비:[g(jy,sr,'토사','바닥면다짐'),g(jy,sr,'녹지','바닥면다짐'),
           g(jy,sr,'하천','바닥면다짐'),g(jy,sr,'풍화암','바닥면다짐'),
           g(jy,sr,'연암','바닥면다짐'),용접비(jy,sr,'바닥면다짐')],
       포:[g(jy,sr,'대도로','바닥면다짐'),g(jy,sr,'중도로','바닥면다짐'),
           g(jy,sr,'콘크리트','바닥면다짐'),g(jy,sr,'투수콘','바닥면다짐'),
           g(jy,sr,'보도','바닥면다짐'),용접포(jy,sr,'바닥면다짐')]})},
    {구분:'바닥면다짐(야간)',규격:'플레이트콤펙터[불량]',단위:'M2',
     fn:(jy,sr)=>({
       비:[g(jy,sr,'토사','바닥면다짐'),g(jy,sr,'녹지','바닥면다짐'),
           g(jy,sr,'하천','바닥면다짐'),g(jy,sr,'풍화암','바닥면다짐'),
           g(jy,sr,'연암','바닥면다짐'),용접비(jy,sr,'바닥면다짐')],
       포:[g(jy,sr,'대도로','바닥면다짐'),g(jy,sr,'중도로','바닥면다짐'),
           g(jy,sr,'콘크리트','바닥면다짐'),g(jy,sr,'투수콘','바닥면다짐'),
           g(jy,sr,'보도','바닥면다짐'),용접포(jy,sr,'바닥면다짐')]})},
    // 모래깔기-토사구간
    {구분:'모래깔기(토사구간)',규격:'B/H06[양호]',단위:'M3',
     fn:(jy,sr)=>({
       비:[g(jy,sr,'토사','모래1'),g(jy,sr,'녹지','모래1'),
           g(jy,sr,'하천','모래1'),g(jy,sr,'풍화암','모래1'),
           g(jy,sr,'연암','모래1'),용접비(jy,sr,'모래1')],
       포:[null,null,null,null,null,null]})},
    {구분:'모래깔기(토사구간)(야간)',규격:'B/H06[보통]',단위:'M3',
     fn:(jy,sr)=>({
       비:[g(jy,sr,'토사','모래1'),g(jy,sr,'녹지','모래1'),
           g(jy,sr,'하천','모래1'),g(jy,sr,'풍화암','모래1'),
           g(jy,sr,'연암','모래1'),용접비(jy,sr,'모래1')],
       포:[null,null,null,null,null,null]})},
    // 모래깔기-포장구간
    {구분:'모래깔기(포장구간)',규격:'B/H06[보통]',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,null,null,null],
       포:[g(jy,sr,'대도로','모래1'),g(jy,sr,'중도로','모래1'),
           g(jy,sr,'콘크리트','모래1'),g(jy,sr,'투수콘','모래1'),
           g(jy,sr,'보도','모래1'),용접포(jy,sr,'모래1')]})},
    {구분:'모래깔기(포장구간)(야간)',규격:'B/H06[불량]',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,null,null,null],
       포:[g(jy,sr,'대도로','모래1'),g(jy,sr,'중도로','모래1'),
           g(jy,sr,'콘크리트','모래1'),g(jy,sr,'투수콘','모래1'),
           g(jy,sr,'보도','모래1'),용접포(jy,sr,'모래1')]})},
    // 모래채움-토사구간
    {구분:'모래채움(토사구간)',규격:'B/H06[양호]',단위:'M3',
     fn:(jy,sr)=>({
       비:[모래채움비(jy,sr,'토사'),모래채움비(jy,sr,'녹지'),
           모래채움비(jy,sr,'하천'),모래채움비(jy,sr,'풍화암'),
           모래채움비(jy,sr,'연암'),용접비(jy,sr,'모래2')],
       포:[null,null,null,null,null,null]})},
    {구분:'모래채움(토사구간)(야간)',규격:'B/H06[보통]',단위:'M3',
     fn:(jy,sr)=>({
       비:[모래채움비(jy,sr,'토사'),모래채움비(jy,sr,'녹지'),
           모래채움비(jy,sr,'하천'),모래채움비(jy,sr,'풍화암'),
           모래채움비(jy,sr,'연암'),용접비(jy,sr,'모래2')],
       포:[null,null,null,null,null,null]})},
    // 모래채움-포장구간
    {구분:'모래채움(포장구간)',규격:'B/H06[보통]',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,null,null,null],
       포:[모래채움포(jy,sr,'대도로'),모래채움포(jy,sr,'중도로'),
           모래채움포(jy,sr,'콘크리트'),모래채움포(jy,sr,'투수콘'),
           모래채움포(jy,sr,'보도'),용접포(jy,sr,'모래2')]})},
    {구분:'모래채움(포장구간)(야간)',규격:'B/H06[불량]',단위:'M3',
     fn:(jy,sr)=>({비:[null,null,null,null,null,null],
       포:[모래채움포(jy,sr,'대도로'),모래채움포(jy,sr,'중도로'),
           모래채움포(jy,sr,'콘크리트'),모래채움포(jy,sr,'투수콘'),
           모래채움포(jy,sr,'보도'),용접포(jy,sr,'모래2')]})},
  ];

  const tableData = ROWS.map((row,rowIdx)=>{
    const isNight = row.구분.includes('야간');
    const jy = isNight ? '야' : '주';
    const 신규 = row.fn(jy,'신규');
    const 철거 = row.fn(jy,'철거');
    return {
      rowIdx, 구분:row.구분, 규격:row.규격, 단위:row.단위, isNight,
      비신:신규.비, 포신:신규.포,
      비철:철거.비, 포철:철거.포,
    };
  });

  const COLS_비신=['비신토사','비신녹지','비신하천','비신풍화암','비신연암','비신용접'];
  const COLS_포신=['포신대도로','포신중도로','포신콘크리트','포신투수콘','포신보도','포신용접'];
  const COLS_비철=['비철토사','비철녹지','비철하천','비철풍화암','비철연암','비철용접'];
  const COLS_포철=['포철대도로','포철중도로','포철콘크리트','포철투수콘','포철보도','포철용접'];

  const thS ='border:1px solid #bbb;padding:3px 4px;text-align:center;font-size:9px;font-weight:600;white-space:nowrap;background:#F0F4FF;';
  const thG ='border:1px solid #bbb;padding:3px 4px;text-align:center;font-size:9px;font-weight:600;white-space:nowrap;background:#E8F5E9;color:#2E7D32;';
  const thB ='border:1px solid #bbb;padding:3px 4px;text-align:center;font-size:9px;font-weight:600;white-space:nowrap;background:#E3F2FD;color:#1565C0;';
  const thG2='border:1px solid #bbb;padding:3px 4px;text-align:center;font-size:9px;font-weight:600;white-space:nowrap;background:#FFF3E0;color:#E65100;';
  const thB2='border:1px solid #bbb;padding:3px 4px;text-align:center;font-size:9px;font-weight:600;white-space:nowrap;background:#FCE4EC;color:#880E4F;';

  let html = `
  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
    <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
      <span style="font-size:11px;color:var(--t3)">💡 자동 산출 | 셀 클릭 후 직접 수정 가능</span>
      <span style="font-size:10px;background:#E8EAF6;color:#283593;
        padding:3px 10px;border-radius:10px;font-weight:600">
        📐 배관연장(2%할증): ${배관연장_총.toLocaleString()} m
        &nbsp;|&nbsp;주신: ${배관연장_주신.toLocaleString()}
        &nbsp;야신: ${배관연장_야신.toLocaleString()}
        &nbsp;주철: ${배관연장_주철.toLocaleString()}
        &nbsp;야철: ${배관연장_야철.toLocaleString()}
      </span>
    </div>
    <div style="display:flex;gap:6px">
      <button class="btn-ghost" style="font-size:10px;padding:4px 10px"
        onclick="earthImportExcel()">⬆ 엑셀 업로드</button>
      <button class="btn-ghost" style="font-size:10px;padding:4px 10px"
        onclick="earthExportExcel()">⬇ 엑셀 내보내기</button>
    </div>
  </div>
  <div style="overflow-x:auto;max-height:72vh;overflow-y:auto">
  <table id="earth-table" style="border-collapse:collapse;font-size:9px;min-width:1800px">
    <thead style="position:sticky;top:0;z-index:10">
      <tr>
        <th rowspan="2" style="${thS}min-width:18px;max-width:18px;padding:3px 2px">No.</th>
        <th rowspan="2" style="${thS}min-width:100px">구 분</th>
        <th rowspan="2" style="${thS}min-width:130px">규 격</th>
        <th rowspan="2" style="${thS}min-width:30px">단위</th>
        <th rowspan="2" style="${thS}min-width:55px;background:#FFE4E4;color:#C62828">총 계</th>
        <th rowspan="2" style="${thS}min-width:64px;background:#F3E5F5;color:#6A1B9A">분류코드</th>
        <th colspan="7" style="${thG}">포장제외구간(신규)</th>
        <th colspan="7" style="${thB}">포장구간(신규)</th>
        <th colspan="7" style="${thG2}">포장제외구간(철거)</th>
        <th colspan="7" style="${thB2}">포장구간(철거)</th>
      </tr>
      <tr>
        ${['토사','녹지','하천','풍화암','연암','용접부','소계'].map(h=>`<th style="${thG}min-width:48px">${h}</th>`).join('')}
        ${['대도로','중도로','콘크리트','투수콘','보도','용접부','소계'].map(h=>`<th style="${thB}min-width:48px">${h}</th>`).join('')}
        ${['토사','녹지','하천','풍화암','연암','용접부','소계'].map(h=>`<th style="${thG2}min-width:48px">${h}</th>`).join('')}
        ${['대도로','중도로','콘크리트','투수콘','보도','용접부','소계'].map(h=>`<th style="${thB2}min-width:48px">${h}</th>`).join('')}
      </tr>
    </thead>
    <tbody>`;

  const inpS='width:100%;border:none;outline:none;background:transparent;text-align:right;font-size:9px;font-family:inherit;padding:0 2px;';

  tableData.forEach(d=>{
    const ri=d.rowIdx;
    const rowBg=d.isNight?'#FFF8F0':'#FFFFFF';
    const BG_비신='#F1F8E9',BG_포신='#E8F4FD';
    const BG_비철='#FFF8E1',BG_포철='#FDEEF2';
    const BG_비신소='#DCEDC8',BG_포신소='#BBDEFB';
    const BG_비철소='#FFE0B2',BG_포철소='#F8BBD9';

    const 비신소=d.비신.reduce((a,b)=>a+(b||0),0);
    const 포신소=d.포신.reduce((a,b)=>a+(b||0),0);
    const 비철소=d.비철.reduce((a,b)=>a+(b||0),0);
    const 포철소=d.포철.reduce((a,b)=>a+(b||0),0);
    const 총=비신소+포신소+비철소+포철소;

    const cv=v=>v?v.toLocaleString():'0';
   const DISABLED_BG = '#D8D8D8';
    const mkInp=(ck,val,bg)=>{
      // ROWS에서 이미 0으로 세팅 + 해당 칸이 의미없는 경우 회색처리
      // val이 null/undefined이거나, 데이터배열에서 명시적으로 비활성인 칸
      const isDisabled = (val === null || val === undefined);
      if(isDisabled){
        return `<td style="border:1px solid #ccc;padding:1px 2px;
          background:${DISABLED_BG};text-align:center;color:#aaa;font-size:9px">-</td>`;
      }
      return `<td style="border:1px solid #ddd;padding:1px 2px;background:${bg}">
        <input id="ec_${ri}_${ck}" type="number" value="${val||0}"
          style="${inpS}" oninput="_onEarthInput(${ri},'${ck}',this.value)">
       </td>`;
    };

    const p = G.designs.find(x=>x.id===G.curDesignId);
    if(!p.earthCodes) p.earthCodes = {};
    const defaultCode = 'TG' + String(ri+1).padStart(3,'0');
    const savedCode = p.earthCodes[ri] !== undefined ? p.earthCodes[ri] : defaultCode;

    html+=`<tr style="background:${rowBg}">
  <td style="border:1px solid #ddd;padding:2px 2px;font-weight:700;font-size:9px;text-align:center;white-space:nowrap;min-width:18px;max-width:18px;color:#555">${ri+1}.</td>
  <td style="border:1px solid #ddd;padding:2px 6px;font-weight:500;font-size:9px;white-space:nowrap">${d.구분}</td>
      <td style="border:1px solid #ddd;padding:2px 4px;color:#555;font-size:9px;white-space:nowrap">${d.규격}</td>
      <td style="border:1px solid #ddd;padding:2px 4px;text-align:center;font-size:9px">${d.단위}</td>
      <td id="ec_${ri}_총계" style="border:1px solid #ddd;padding:2px 4px;background:#FFF0F0;font-weight:700;color:#C62828;text-align:right;font-size:9px">${cv(총)}</td>
      <td style="border:1px solid #ddd;padding:1px 2px;background:#F9F0FF">
        <input type="text" value="${savedCode}"
          style="width:60px;border:none;outline:none;background:transparent;font-size:9px;font-family:inherit;text-align:center;color:#6A1B9A;font-weight:600"
          onchange="saveEarthCode(${ri},this.value)">
      </td>
      ${COLS_비신.map((ck,i)=>mkInp(ck,d.비신[i],BG_비신)).join('')}
      <td id="ec_${ri}_비신소계" style="border:1px solid #ddd;padding:2px 4px;background:${BG_비신소};font-weight:700;color:#33691E;text-align:right;font-size:9px">${cv(비신소)}</td>
      ${COLS_포신.map((ck,i)=>mkInp(ck,d.포신[i],BG_포신)).join('')}
      <td id="ec_${ri}_포신소계" style="border:1px solid #ddd;padding:2px 4px;background:${BG_포신소};font-weight:700;color:#0D47A1;text-align:right;font-size:9px">${cv(포신소)}</td>
      ${COLS_비철.map((ck,i)=>mkInp(ck,d.비철[i],BG_비철)).join('')}
      <td id="ec_${ri}_비철소계" style="border:1px solid #ddd;padding:2px 4px;background:${BG_비철소};font-weight:700;color:#E65100;text-align:right;font-size:9px">${cv(비철소)}</td>
      ${COLS_포철.map((ck,i)=>mkInp(ck,d.포철[i],BG_포철)).join('')}
      <td id="ec_${ri}_포철소계" style="border:1px solid #ddd;padding:2px 4px;background:${BG_포철소};font-weight:700;color:#880E4F;text-align:right;font-size:9px">${cv(포철소)}</td>
    </tr>`;
  });

  html+=`</tbody></table></div>`;
  el.innerHTML=html;
}

/* ─── 엑셀 내보내기 ─── */
function earthExportExcel(){
  if(typeof XLSX==='undefined'){toast('⚠️ SheetJS 필요');return;}
  const table=document.getElementById('earth-table');
  if(!table){toast('표가 없습니다');return;}
  const wb=XLSX.utils.book_new();
  const ws=XLSX.utils.table_to_sheet(table);
  ws['!cols']=Array(32).fill({wch:10});
  XLSX.utils.book_append_sheet(wb,ws,'토공합계');
  const p=(typeof G!=='undefined')?G.designs.find(x=>x.id===G.curDesignId):null;
  const ds=new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb,`${p?p.name:'토공합계'}_토공합계_${ds}.xlsx`);
  toast('✅ 토공합계 엑셀 내보내기 완료');
}

/* ─── 엑셀 업로드 ─── */
function earthImportExcel(){
  if(typeof XLSX==='undefined'){toast('⚠️ SheetJS 필요');return;}
  const inp=document.createElement('input');
  inp.type='file';inp.accept='.xlsx,.xls';
  inp.onchange=e=>{
    const file=e.target.files[0];if(!file)return;
    const reader=new FileReader();
    reader.onload=ev=>{
      try{
        const wb=XLSX.read(new Uint8Array(ev.target.result),{type:'array'});
        const ws=wb.Sheets[wb.SheetNames[0]];
        const rows=XLSX.utils.sheet_to_json(ws,{header:1,defval:''});
        const COLS_ALL=[
          '비신토사','비신녹지','비신하천','비신풍화암','비신연암','비신용접',
          '포신대도로','포신중도로','포신콘크리트','포신투수콘','포신보도','포신용접',
          '비철토사','비철녹지','비철하천','비철풍화암','비철연암','비철용접',
          '포철대도로','포철중도로','포철콘크리트','포철투수콘','포철보도','포철용접',
        ];
        rows.slice(2).forEach((row,ri)=>{
          const dataStart=4;
          COLS_ALL.forEach((ck,ci)=>{
            const offset=Math.floor(ci/6);
            const colIdx=dataStart+ci+offset;
            const val=Number(row[colIdx])||0;
            const el=document.getElementById(`ec_${ri}_${ck}`);
            if(el){el.value=val;_earthOverride[_getKey(ri,ck)]=val;}
          });
          _updateEarthTotals(ri);
        });
        toast(`✅ 엑셀 업로드 완료 (${rows.slice(2).length}행 반영)`);
      }catch(err){toast('❌ 엑셀 읽기 오류: '+err.message);}
    };
    reader.readAsArrayBuffer(file);
  };
  inp.click();
}
function saveEarthCode(ri, val){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  if(!p.earthCodes) p.earthCodes = {};
  p.earthCodes[ri] = val;
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('earthCode 저장 실패',e));
}

function calculateEarthwork() {
  const p = G.designs.find(x => x.id === G.curDesignId);
  const qtyRows = p ? (p.qtyRows || []) : [];
  const { R, PIPE_SUM } = earthCalcAll(qtyRows);

  const g = (jy, sr, gk, f) => _roundE(R[jy]?.[sr]?.[gk]?.[f] || 0);
  const gFloor = (jy,sr,gk,f) => Math.floor(R[jy]?.[sr]?.[gk]?.[f] || 0); // 엑셀 INT() 방식
  const 용접비 = (jy, sr, f) => _roundE(R[jy]?.[sr]?.['용접부_비포장']?.[f] || 0);
  const 용접포 = (jy, sr, f) => _roundE(R[jy]?.[sr]?.['용접부_포장']?.[f] || 0);
  const 모래채움비 = (jy, sr, gk) => g(jy, sr, gk, '모래2');
  const 모래채움포 = (jy, sr, gk) => _roundE(
    (R[jy]?.[sr]?.[gk]?.['모래2'] || 0) + (R[jy]?.[sr]?.[gk]?.['모래3'] || 0)
  );

  const ROWS = [
    { 구분:'터파기', 규격:'택지[토사구간]', 단위:'M3',
      fn:(jy,sr)=>({ 비:[g(jy,sr,'토사','터파기'),g(jy,sr,'녹지','터파기'),0,0,0,용접비(jy,sr,'터파기')], 포:[null,null,null,null,null,null]}) },
    { 구분:'터파기(야간)', 규격:'택지[토사구간]', 단위:'M3',
      fn:(jy,sr)=>({ 비:[g(jy,sr,'토사','터파기'),g(jy,sr,'녹지','터파기'),0,0,0,용접비(jy,sr,'터파기')], 포:[null,null,null,null,null,null]}) },
    { 구분:'터파기', 규격:'도심[도로구간]', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,null,null], 포:[g(jy,sr,'대도로','터파기'),g(jy,sr,'중도로','터파기'),g(jy,sr,'콘크리트','터파기'),g(jy,sr,'투수콘','터파기'),g(jy,sr,'보도','터파기'),용접포(jy,sr,'터파기')]}) },
    { 구분:'터파기(야간)', 규격:'도심[도로구간]', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,null,null], 포:[g(jy,sr,'대도로','터파기'),g(jy,sr,'중도로','터파기'),g(jy,sr,'콘크리트','터파기'),g(jy,sr,'투수콘','터파기'),g(jy,sr,'보도','터파기'),용접포(jy,sr,'터파기')]}) },
    { 구분:'기계터파기', 규격:'BH06(하천구간)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,g(jy,sr,'하천','터파기'),null,null,null], 포:[null,null,null,null,null,null]}) },
    { 구분:'기계터파기(야간)', 규격:'BH06(하천구간)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,g(jy,sr,'하천','터파기'),null,null,null], 포:[null,null,null,null,null,null]}) },
    { 구분:'기계터파기(풍화암)', 규격:'BH06+대형브레이커06', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,gFloor(jy,sr,'풍화암','터파기'),null,null], 포:[null,null,null,null,null,null]}) },
    { 구분:'기계터파기(풍화암)(야간)', 규격:'BH06+대형브레이커06', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,gFloor(jy,sr,'풍화암','터파기'),null,null], 포:[null,null,null,null,null,null]}) },
    { 구분:'기계터파기(연암)', 규격:'BH06+대형브레이커06', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,gFloor(jy,sr,'연암','터파기'),null], 포:[null,null,null,null,null,null]}) },
    { 구분:'기계터파기(연암)(야간)', 규격:'BH06+대형브레이커06', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,gFloor(jy,sr,'연암','터파기'),null], 포:[null,null,null,null,null,null]}) },
    { 구분:'되메우기(현장토)', 규격:'[양호](살수제외)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[_roundE(g(jy,sr,'토사','되메우기')*0.7),_roundE(g(jy,sr,'녹지','되메우기')*0.7),_roundE(g(jy,sr,'하천','되메우기')*0.7),0,0,_roundE(용접비(jy,sr,'되메우기')*0.7)], 포:[null,null,null,null,null,null]}) },
    { 구분:'되메우기(현장토)(야간)', 규격:'[양호](살수제외)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[_roundE(g(jy,sr,'토사','되메우기')*0.7),_roundE(g(jy,sr,'녹지','되메우기')*0.7),_roundE(g(jy,sr,'하천','되메우기')*0.7),0,0,_roundE(용접비(jy,sr,'되메우기')*0.7)], 포:[null,null,null,null,null,null]}) },
    { 구분:'되메우기(집토장토)', 규격:'토사구간[양호](L=5.00km)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[_roundE(g(jy,sr,'토사','되메우기')*0.3),_roundE(g(jy,sr,'녹지','되메우기')*0.3),_roundE(g(jy,sr,'하천','되메우기')*0.3),0,0,_roundE(용접비(jy,sr,'되메우기')*0.3)], 포:[null,null,null,null,null,null]}) },
    { 구분:'되메우기(집토장토)(야간)', 규격:'토사구간[보통](L=5.00km)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[_roundE(g(jy,sr,'토사','되메우기')*0.3),_roundE(g(jy,sr,'녹지','되메우기')*0.3),_roundE(g(jy,sr,'하천','되메우기')*0.3),0,0,_roundE(용접비(jy,sr,'되메우기')*0.3)], 포:[null,null,null,null,null,null]}) },
    { 구분:'되메우기(집토장토)', 규격:'도로구간[보통](L=5.00km)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,null,null], 포:[null,null,null,null,null,null]}) },
    { 구분:'되메우기(집토장토)(야간)', 규격:'도로구간[불량](L=5.00km)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,null,null], 포:[null,null,null,null,null,null]}) },
    { 구분:'되메우기(모래다짐)', 규격:'진동롤라[보통](2.5TON)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,null,용접비(jy,sr,'모래2')], 포:[g(jy,sr,'대도로','되메우기'),g(jy,sr,'중도로','되메우기'),g(jy,sr,'콘크리트','되메우기'),g(jy,sr,'투수콘','되메우기'),g(jy,sr,'보도','되메우기'),용접포(jy,sr,'모래2')]}) },
    { 구분:'되메우기(모래다짐)(야간)', 규격:'진동롤라[불량](2.5TON)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,null,용접비(jy,sr,'모래2')], 포:[g(jy,sr,'대도로','되메우기'),g(jy,sr,'중도로','되메우기'),g(jy,sr,'콘크리트','되메우기'),g(jy,sr,'투수콘','되메우기'),g(jy,sr,'보도','되메우기'),용접포(jy,sr,'모래2')]}) },
    { 구분:'잔토처리(상차제외)', 규격:'토사구간[양호](L=35.70km)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[g(jy,sr,'토사','잔토처리'),g(jy,sr,'녹지','잔토처리'),g(jy,sr,'하천','잔토처리'),0,0,용접비(jy,sr,'잔토처리')], 포:[null,null,null,null,null,null]}) },
    { 구분:'잔토처리(상차제외)(야간)', 규격:'토사구간[불량](L=35.70km)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[g(jy,sr,'토사','잔토처리'),g(jy,sr,'녹지','잔토처리'),g(jy,sr,'하천','잔토처리'),0,0,용접비(jy,sr,'잔토처리')], 포:[null,null,null,null,null,null]}) },
    { 구분:'잔토처리(상차제외)', 규격:'도로구간[보통](L=35.70km)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,null,null], 포:[g(jy,sr,'대도로','잔토처리'),g(jy,sr,'중도로','잔토처리'),g(jy,sr,'콘크리트','잔토처리'),g(jy,sr,'투수콘','잔토처리'),g(jy,sr,'보도','잔토처리'),용접포(jy,sr,'잔토처리')]}) },
    { 구분:'잔토처리(상차제외)(야간)', 규격:'도로구간[불량](L=35.70km)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,null,null], 포:[g(jy,sr,'대도로','잔토처리'),g(jy,sr,'중도로','잔토처리'),g(jy,sr,'콘크리트','잔토처리'),g(jy,sr,'투수콘','잔토처리'),g(jy,sr,'보도','잔토처리'),용접포(jy,sr,'잔토처리')]}) },
    { 구분:'잔토처리(풍화암)', 규격:'사토장[보통](L=35.70km)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,gFloor(jy,sr,'풍화암','터파기'),null,null], 포:[null,null,null,null,null,null]}) },
    { 구분:'잔토처리(풍화암)(야간)', 규격:'사토장[불량](L=35.70km)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,gFloor(jy,sr,'풍화암','터파기'),null,null], 포:[null,null,null,null,null,null]}) },
    { 구분:'잔토처리(연암)', 규격:'사토장[보통](L=35.70km)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,gFloor(jy,sr,'연암','터파기'),null], 포:[null,null,null,null,null,null]}) },
    { 구분:'잔토처리(연암)(야간)', 규격:'사토장[불량](L=35.70km)', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,gFloor(jy,sr,'연암','터파기'),null], 포:[null,null,null,null,null,null]}) },
    { 구분:'바닥면다짐', 규격:'플레이트콤펙터[보통]', 단위:'M2',
      fn:(jy,sr)=>({ 비:[g(jy,sr,'토사','바닥면다짐'),g(jy,sr,'녹지','바닥면다짐'),g(jy,sr,'하천','바닥면다짐'),g(jy,sr,'풍화암','바닥면다짐'),g(jy,sr,'연암','바닥면다짐'),용접비(jy,sr,'바닥면다짐')], 포:[g(jy,sr,'대도로','바닥면다짐'),g(jy,sr,'중도로','바닥면다짐'),g(jy,sr,'콘크리트','바닥면다짐'),g(jy,sr,'투수콘','바닥면다짐'),g(jy,sr,'보도','바닥면다짐'),용접포(jy,sr,'바닥면다짐')]}) },
    { 구분:'바닥면다짐(야간)', 규격:'플레이트콤펙터[불량]', 단위:'M2',
      fn:(jy,sr)=>({ 비:[g(jy,sr,'토사','바닥면다짐'),g(jy,sr,'녹지','바닥면다짐'),g(jy,sr,'하천','바닥면다짐'),g(jy,sr,'풍화암','바닥면다짐'),g(jy,sr,'연암','바닥면다짐'),용접비(jy,sr,'바닥면다짐')], 포:[g(jy,sr,'대도로','바닥면다짐'),g(jy,sr,'중도로','바닥면다짐'),g(jy,sr,'콘크리트','바닥면다짐'),g(jy,sr,'투수콘','바닥면다짐'),g(jy,sr,'보도','바닥면다짐'),용접포(jy,sr,'바닥면다짐')]}) },
    { 구분:'모래깔기(토사구간)', 규격:'B/H06[양호]', 단위:'M3',
      fn:(jy,sr)=>({ 비:[g(jy,sr,'토사','모래1'),g(jy,sr,'녹지','모래1'),g(jy,sr,'하천','모래1'),g(jy,sr,'풍화암','모래1'),g(jy,sr,'연암','모래1'),용접비(jy,sr,'모래1')], 포:[null,null,null,null,null,null]}) },
    { 구분:'모래깔기(토사구간)(야간)', 규격:'B/H06[보통]', 단위:'M3',
      fn:(jy,sr)=>({ 비:[g(jy,sr,'토사','모래1'),g(jy,sr,'녹지','모래1'),g(jy,sr,'하천','모래1'),g(jy,sr,'풍화암','모래1'),g(jy,sr,'연암','모래1'),용접비(jy,sr,'모래1')], 포:[null,null,null,null,null,null]}) },
    { 구분:'모래깔기(포장구간)', 규격:'B/H06[보통]', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,null,null], 포:[g(jy,sr,'대도로','모래1'),g(jy,sr,'중도로','모래1'),g(jy,sr,'콘크리트','모래1'),g(jy,sr,'투수콘','모래1'),g(jy,sr,'보도','모래1'),용접포(jy,sr,'모래1')]}) },
    { 구분:'모래깔기(포장구간)(야간)', 규격:'B/H06[불량]', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,null,null], 포:[g(jy,sr,'대도로','모래1'),g(jy,sr,'중도로','모래1'),g(jy,sr,'콘크리트','모래1'),g(jy,sr,'투수콘','모래1'),g(jy,sr,'보도','모래1'),용접포(jy,sr,'모래1')]}) },
    { 구분:'모래채움(토사구간)', 규격:'B/H06[양호]', 단위:'M3',
      fn:(jy,sr)=>({ 비:[모래채움비(jy,sr,'토사'),모래채움비(jy,sr,'녹지'),모래채움비(jy,sr,'하천'),모래채움비(jy,sr,'풍화암'),모래채움비(jy,sr,'연암'),용접비(jy,sr,'모래2')], 포:[null,null,null,null,null,null]}) },
    { 구분:'모래채움(토사구간)(야간)', 규격:'B/H06[보통]', 단위:'M3',
      fn:(jy,sr)=>({ 비:[모래채움비(jy,sr,'토사'),모래채움비(jy,sr,'녹지'),모래채움비(jy,sr,'하천'),모래채움비(jy,sr,'풍화암'),모래채움비(jy,sr,'연암'),용접비(jy,sr,'모래2')], 포:[null,null,null,null,null,null]}) },
    { 구분:'모래채움(포장구간)', 규격:'B/H06[보통]', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,null,null], 포:[모래채움포(jy,sr,'대도로'),모래채움포(jy,sr,'중도로'),모래채움포(jy,sr,'콘크리트'),모래채움포(jy,sr,'투수콘'),모래채움포(jy,sr,'보도'),용접포(jy,sr,'모래2')]}) },
    { 구분:'모래채움(포장구간)(야간)', 규격:'B/H06[불량]', 단위:'M3',
      fn:(jy,sr)=>({ 비:[null,null,null,null,null,null], 포:[모래채움포(jy,sr,'대도로'),모래채움포(jy,sr,'중도로'),모래채움포(jy,sr,'콘크리트'),모래채움포(jy,sr,'투수콘'),모래채움포(jy,sr,'보도'),용접포(jy,sr,'모래2')]}) },
  ];

  return ROWS.map((row, rowIdx) => {
    const isNight = row.구분.includes('야간');
    const jy = isNight ? '야' : '주';
    const 신규 = row.fn(jy, '신규');
    const 철거 = row.fn(jy, '철거');
    const 비신소 = 신규.비.reduce((a, b) => a + (b || 0), 0);
    const 포신소 = 신규.포.reduce((a, b) => a + (b || 0), 0);
    const 비철소 = 철거.비.reduce((a, b) => a + (b || 0), 0);
    const 포철소 = 철거.포.reduce((a, b) => a + (b || 0), 0);
    const 총계 = 비신소 + 포신소 + 비철소 + 포철소;

    const p = G.designs.find(x => x.id === G.curDesignId);
    const defaultCode = 'TG' + String(rowIdx + 1).padStart(3, '0');
    const 분류코드 = (p && p.earthCodes && p.earthCodes[rowIdx] !== undefined)
      ? p.earthCodes[rowIdx] : defaultCode;

    return {
      구분: row.구분,
      규격: row.규격,
      단위: row.단위,
      총계,
      분류코드,
    };
  });
}

window.calculateEarthwork = calculateEarthwork;