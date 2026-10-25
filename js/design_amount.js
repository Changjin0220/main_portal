// 숫자 콤마 포맷 유틸 (전역). f가 없으면 생성
window.f = window.f || function (n) {
  const num = Number(String(n ?? 0).replace(/,/g, ''));
  if (!isFinite(num)) return '';
  return num.toLocaleString('ko-KR');
};

/* ══════════════════════════════════════════
   총괄내역서
══════════════════════════════════════════ */
function initSummaryOnLoad(){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p){
    updateTopCostBar(0,0,0,0,{},[]);
    return;
  }
  renderSummaryTable();
}

function saveSummaryToLocal(p){
  if(!p) return;
  try{
    const key = `summaryRows_${p.id}`;
    localStorage.setItem(key, JSON.stringify(p.summaryRows||[]));
  }catch(e){ console.warn('summary 저장 실패', e); }
}

function loadSummaryFromLocal(p){
  if(!p) return;
  try{
    const key   = `summaryRows_${p.id}`;
    const saved = localStorage.getItem(key);
    if(saved){
      p.summaryRows = JSON.parse(saved);
    }
  }catch(e){ console.warn('summary 불러오기 실패', e); }
}

function newSummaryRow(){
  return {공종:'',명칭:'',규격:'',수량:'',단위:'',재료단가:'',노무단가:'',경비단가:'',분류코드:'',비고:''};
}

/* ══════════════════════════════════════════
   단가산출근거 엑셀 업로드 → 분류코드 매칭 → 단가 반영
   (단가산출근거 시트: 공종 블록마다 "총        계" 행이 있고
    그 행의 C/D/E/F = 재료비/노무비/경비/합계, H = 분류코드)
══════════════════════════════════════════ */
function buildUnitPriceCodeMap(rows){
  // rows: XLSX.utils.sheet_to_json(ws,{header:1}) 형태의 2차원 배열
  const map = {};
  let matched = 0, skippedNoCode = 0;
  for (let i = 0; i < rows.length; i++){
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const a = row[0];
    if (typeof a !== 'string') continue;
    if (a.replace(/\s+/g,'') !== '총계') continue; // "총        계" 등 공백 변형 대응

    const code = String(row[7] ?? '').trim(); // H열 = 분류코드
    if (!code || code === '#N/A') { skippedNoCode++; continue; }

    const num = v => {
      if (v === '' || v == null) return 0;
      if (typeof v === 'number') return v;
      const n = Number(String(v).replace(/,/g,''));
      return isNaN(n) ? 0 : n;
    };
    // 같은 분류코드가 여러 번 나오면 마지막 값으로 덮어씀
    map[code] = {
      재료비: num(row[2]),
      노무비: num(row[3]),
      경비:   num(row[4]),
      합계:   num(row[5]),
    };
    matched++;
  }
  return { map, matched, skippedNoCode };
}

function importUnitPriceExcel(){
  if (typeof XLSX === 'undefined'){ toast('⚠️ SheetJS 필요'); return; }
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.xlsx,.xls';
  inp.onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const wb = XLSX.read(new Uint8Array(ev.target.result), { type:'array' });
        // 정확히 '단가산출근거' 시트를 찾음('단가산출근거목록표' 등 유사 시트와 구분)
        const sheetName = wb.SheetNames.find(n => n.trim() === '단가산출근거') || wb.SheetNames[0];
        const ws = wb.Sheets[sheetName];
        if (!ws) { toast('❌ "단가산출근거" 시트를 찾을 수 없습니다'); return; }
        const rows = XLSX.utils.sheet_to_json(ws, { header:1, defval:'' });

        const { map: priceMap, matched: codeCount } = buildUnitPriceCodeMap(rows);
        if (!codeCount) {
          toast('❌ "총계" 행을 찾지 못했습니다. 단가산출근거 시트 형식을 확인하세요.');
          return;
        }

        const p = G.designs.find(x => x.id === G.curDesignId);
        if (!p || !p.summaryRows || !p.summaryRows.length) {
          toast('❌ 내역서 행이 없습니다'); return;
        }

        let updated = 0;
        const notFound = [];
        p.summaryRows.forEach((r, i) => {
          const code = String(r.분류코드 || '').trim();
          if (!code) return;
          const pr = priceMap[code];
          if (pr) {
            p.summaryRows[i].재료단가 = pr.재료비;
            p.summaryRows[i].노무단가 = pr.노무비;
            p.summaryRows[i].경비단가 = pr.경비;
            updated++;
          } else {
            notFound.push(code);
          }
        });

        saveSummaryToLocal(p);
        A.put('/api/design/' + p.id, p).catch(err => console.warn('summary 서버저장 실패', err));
        renderSummaryTable();

        let msg = `✅ ${updated}개 항목 단가 반영 완료 (단가산출근거 ${codeCount}개 코드 인식)`;
        if (notFound.length) {
          msg += `\n⚠ 미매칭 코드 ${notFound.length}개: ${notFound.slice(0,5).join(', ')}${notFound.length>5?'...':''}`;
        }
        toast(msg);
      } catch(err) {
        console.error(err);
        toast('❌ 엑셀 읽기 오류: ' + err.message);
      }
    };
    reader.readAsArrayBuffer(file);
  };
  inp.click();
}

function debugUnitPriceCodeMap(){
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.xlsx,.xls';
  inp.onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const wb = XLSX.read(new Uint8Array(ev.target.result), { type:'array' });
      const sheetName = wb.SheetNames.find(n => n.trim() === '단가산출근거') || wb.SheetNames[0];
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header:1, defval:'' });
      const { map, matched, skippedNoCode } = buildUnitPriceCodeMap(rows);
      console.table(map);
      console.log(`인식된 코드 ${matched}개, 코드 없어 건너뜀 ${skippedNoCode}개`);
      toast(`코드 ${matched}개 인식 (콘솔 확인)`);
    };
    reader.readAsArrayBuffer(file);
  };
  inp.click();
}

function buildQtyCodeMap() {
  const p = G.designs.find(x => x.id === G.curDesignId);
  if (!p) return {};
  const map = {};

  // ── 1. 토공합계
  if (typeof calculateEarthwork === 'function') {
    try {
      const earthRows = calculateEarthwork();
      earthRows.forEach((row, idx) => {
        const code = (p.earthCodes && p.earthCodes[idx] !== undefined)
          ? p.earthCodes[idx]
          : 'TG' + String(idx + 1).padStart(3, '0');
        if (!code) return;
        const qty = Number(row.총계) || 0;
        map[code] = (map[code] || 0) + qty;  // ← 저장!
      });
    } catch(e) { console.warn('토공합계 오류', e); }
  }

  // ── 2. 포장합계
  if (typeof calculatePavement === 'function') {
    try {
      const pavRows = calculatePavement();
      pavRows.forEach((row, idx) => {
        const code = (p.pavCodes && p.pavCodes[idx] !== undefined)
          ? p.pavCodes[idx]
          : 'PJ' + String(idx + 1).padStart(3, '0');
        if (!code) return;
        const qty = Number(row.E) || 0;
        map[code] = (map[code] || 0) + qty;  // ← 저장!
      });
    } catch(e) { console.warn('포장합계 오류', e); }
  }

  // ── 3. 구조물합계
  if (typeof calculateStructure === 'function') {
    try {
      const strRows = calculateStructure();
      strRows.forEach((row, idx) => {
        const code = (p.strCodes && p.strCodes[idx] !== undefined)
          ? p.strCodes[idx]
          : 'GJ' + String(idx + 1).padStart(3, '0');
        if (!code) return;
        const qty = Number(row.수량) || 0;
        map[code] = (map[code] || 0) + qty;  // ← 저장!
      });
    } catch(e) { console.warn('구조물합계 오류', e); }
  }

  // ── 4. 가설합계
  if (typeof calculateTemporary === 'function') {
    try {
      const tmpRows = calculateTemporary();
      tmpRows.forEach((row, idx) => {
        const code = (p.tmpCodes && p.tmpCodes[idx] !== undefined)
          ? p.tmpCodes[idx]
          : 'GS' + String(idx + 1).padStart(3, '0');
        if (!code) return;
        const qty = Number(row.수량) || 0;
        map[code] = (map[code] || 0) + qty;  // ← 저장!
      });
    } catch(e) { console.warn('가설합계 오류', e); }
  }

  // ── 5. 배관합계
  if (typeof calculatePiping === 'function') {
    try {
      const pipResult = calculatePiping();
      const 관경별 = pipResult.관경별 || [];
      const pipColDefs = [
        { key:'C',     codePrefix:'BGBS_S' },
        { key:'D',     codePrefix:'BGBS_M' },
        { key:'E',     codePrefix:'WD_S'   },
        { key:'F',     codePrefix:'WD_M'   },
        { key:'G',     codePrefix:'MWD_S'  },
        { key:'H',     codePrefix:'MWD_M'  },
        { key:'I',     codePrefix:'CS_S_S' },
        { key:'J',     codePrefix:'CS_S_M' },
        { key:'K',     codePrefix:'CS_U_S' },
        { key:'L',     codePrefix:'CS_U_M' },
        { key:'M',     codePrefix:'FP_S'   },
        { key:'N',     codePrefix:'FP_M'   },
        { key:'O',     codePrefix:'EC_S'   },
        { key:'P',     codePrefix:'EC_M'   },
        { key:'Q',     codePrefix:'PM_S'   },
        { key:'W',     codePrefix:'PC_S'   },
        { key:'CUT_Y', codePrefix:'PC_M'   },
        { key:'U',     codePrefix:'CM_S'   },
        { key:'V',     codePrefix:'CM_M'   },
      ];
      관경별.forEach(row => {
        const dia = row.관경;
        pipColDefs.forEach(col => {
          const codeKey = `${dia}_${col.key}`;
          const code = (p.pipCodes && p.pipCodes[codeKey] !== undefined)
            ? p.pipCodes[codeKey]
            : `${col.codePrefix}_${dia}`;
          if (!code) return;
          const qty = Number(row[col.key]) || 0;
          map[code] = (map[code] || 0) + qty;  // ← 저장!
        });
      });
     // ── 전기예열 / 경고테이프 수량 등록 ──────────────
      const ehQtyRows = p.qtyRows || [];
      const ehTotalLen = ehQtyRows.reduce((s,r) => s+(Number(r.관로길이)||0), 0);
      let _eh750=0, _eh500=0, _eh200=0, _ehs750=0, _ehs200=0;

      ehQtyRows.forEach(r => {
        const dia = parseInt((r.관경||'').replace(/\D/g,'')) || 0;
        const eh  = Number(r.전기예열) || 0;
        if (!eh || !dia) return;
        if (dia >= 550 && dia <= 750) { _eh750 += eh; _ehs750 += eh; }
        else if (dia >= 250 && dia < 550) { _eh500 += eh; _ehs750 += eh; }
        else if (dia <= 200) { _eh200 += eh; _ehs200 += eh; }
      });

      const ehMapItems = [
        { codeKey:'EH_750',  defCode:'EH_750',  qty:_eh750*8      },
        { codeKey:'EH_500',  defCode:'EH_500',  qty:_eh500*8      },
        { codeKey:'EH_200',  defCode:'EH_200',  qty:_eh200*8      },
        { codeKey:'EHS_750', defCode:'EHS_750', qty:_ehs750       },
        { codeKey:'EHS_200', defCode:'EHS_200', qty:_ehs200       },
        { codeKey:'WNTP',    defCode:'WNTP',    qty:ehTotalLen*2  },
      ];
      ehMapItems.forEach(item => {
        const code = (p.pipCodes && p.pipCodes[item.codeKey] !== undefined)
          ? p.pipCodes[item.codeKey]
          : item.defCode;
        if (!code) return;
        map[code] = item.qty;
      });

    } catch(e) { console.warn('배관합계 오류', e); }
  }

  // ── 6. 부대공합계
  if (typeof calculateSubsidiary === 'function') {
    try {
      const subRows = calculateSubsidiary();
      let codeNo = 0;
      subRows.forEach((row, idx) => {
        if (row.구분 === 'Critical Point 설치') return;
        codeNo++;
        const code = (p.subCodes && p.subCodes[idx] !== undefined)
          ? p.subCodes[idx]
          : 'BD' + String(codeNo).padStart(3, '0');
        if (!code) return;
        const qty = Number(row.수량) || 0;
        map[code] = (map[code] || 0) + qty;  // ← 저장!
      });
    } catch(e) { console.warn('부대공합계 오류', e); }
  }

  // ── 7. 관리비합계
  if (typeof calculateManagement === 'function') {
    try {
      const mgtRows = calculateManagement();
      let codeNo = 0;
      mgtRows.forEach((row, idx) => {
        if (row.구분 === '__HEADER__') return;
        codeNo++;
        const code = (p.mgtCodes && p.mgtCodes[idx] !== undefined)
          ? p.mgtCodes[idx]
          : 'GR' + String(codeNo).padStart(3, '0');
        if (!code) return;
        const qty = Number(row.수량) || 0;
        map[code] = (map[code] || 0) + qty;  // ← 저장!
      });
    } catch(e) { console.warn('관리비합계 오류', e); }
  }

  // ── 8. 자재집계표
if (typeof calculateMaterialSummary === 'function') {
  try {
    const matResult = calculateMaterialSummary();
    const 관경별 = matResult.관경별 || [];
    const matColDefs = [
      { key:'C', codePrefix:'PP'     },
      { key:'D', codePrefix:'BD90'   },
      { key:'E', codePrefix:'BD22'   },
      { key:'F', codePrefix:'BD11'   },
      { key:'G', codePrefix:'IC'     },
      { key:'H', codePrefix:'EC'     },
      { key:'I', codePrefix:'CS_S'   },
      { key:'J', codePrefix:'CS_U'   },
      { key:'K', codePrefix:'TS'     },
      { key:'L', codePrefix:'VV_O'   },
      { key:'M', codePrefix:'VV_X'   },
      { key:'N', codePrefix:'LS'     },
      { key:'O', codePrefix:'FP80_C' },
      { key:'P', codePrefix:'FP60_C' },
      { key:'Q', codePrefix:'FP40_C' },
      { key:'R', codePrefix:'FP80_L' },
      { key:'S', codePrefix:'FP60_L' },
      { key:'T', codePrefix:'FP40_L' },
    ];

    관경별.forEach(row => {
      const dia = row.관경;

      // 메인 컬럼 C~T
      matColDefs.forEach(col => {
        const codeKey = `${dia}_${col.key}`;
        const code = (p.matCodes && p.matCodes[codeKey] !== undefined)
          ? p.matCodes[codeKey]
          : `${col.codePrefix}_${dia}`;
        if (!code) return;
        const qty = Number(row[col.key]) || 0;
        map[code] = (map[code] || 0) + qty;  // ← 저장!
      });

      // Reducer / 정Tee / 핫태핑
      // Reducer / 정Tee / 핫태핑
      // 기존관경 900~50, 분기관경 기존관경 이하~50 모든 조합을 map에 0으로 등록 후 실제값 덮어쓰기
        // Reducer / 정Tee / 핫태핑
      // 총괄내역서에 있는 RD/TEE/HOT 코드 먼저 전부 0으로 초기화
      (p.summaryRows || []).forEach(sr => {
        const code = String(sr.분류코드 || '').trim();
        if (code.startsWith('RD_') || code.startsWith('TEE_') || code.startsWith('HOT_')) {
          map[code] = 0;
        }
      });

      // 실제 수량 덮어쓰기
      if (row.reducerList && row.reducerList.length) {
        row.reducerList.forEach(rd => {
          const rdCodeKey  = `RD_${rd.기존관경}_${dia}`;
          const teeCodeKey = `TEE_${rd.기존관경}_${dia}`;
          const hotCodeKey = `HOT_${rd.기존관경}_${dia}`;
          const rdCode  = (p.matCodes && p.matCodes[rdCodeKey]  !== undefined) ? p.matCodes[rdCodeKey]  : rdCodeKey;
          const teeCode = (p.matCodes && p.matCodes[teeCodeKey] !== undefined) ? p.matCodes[teeCodeKey] : teeCodeKey;
          const hotCode = (p.matCodes && p.matCodes[hotCodeKey] !== undefined) ? p.matCodes[hotCodeKey] : hotCodeKey;
          if (rdCode)  map[rdCode]  = Number(rd.reducer) || 0;
          if (teeCode) map[teeCode] = Number(rd.tee)     || 0;
          if (hotCode) map[hotCode] = Number(rd.hot)     || 0;
        });
      }
    });

    // ── Dualseal / Patch 코드 추가 ──────────────────────
    const dsItems = [
      { codeKey:'DS_300',  defCode:'DS_300'  },
      { codeKey:'PAT_300', defCode:'PAT_300' },
    ];
    dsItems.forEach(item => {
      const code = (p.matCodes && p.matCodes[item.codeKey] !== undefined)
        ? p.matCodes[item.codeKey]
        : item.defCode;
      if (!code) return;
      // 현재 수량은 0 (향후 수식 산출 시 변경)
      map[code] = map[code] || 0;  // ← 0이어도 map에 등록
    });

  } catch(e) { console.warn('자재집계표 오류', e); }
}

  // ── 9. 비파괴
  if (typeof calculateNDT === 'function') {
    try {
      const ndtResult = calculateNDT();
      const 관경별 = ndtResult.관경별 || [];
      const ndtColDefs = [
        { key:'C', codePrefix:'NDT_S'   },
        { key:'D', codePrefix:'NDT_M'   },
        { key:'E', codePrefix:'RT_S'    },
        { key:'F', codePrefix:'RT_M'    },
        { key:'G', codePrefix:'PAUT_S'  },
        { key:'H', codePrefix:'PAUT_M'  },
        { key:'I', codePrefix:'RTF_S'   },
        { key:'J', codePrefix:'RTF_M'   },
        { key:'K', codePrefix:'PAUTR_S' },
        { key:'L', codePrefix:'PAUTR_M' },
        { key:'W', codePrefix:'PT_S'    },
        { key:'X', codePrefix:'PT_M'    },
        { key:'Y', codePrefix:'MT_S'    },
        { key:'Z', codePrefix:'MT_M'    },
      ];
      관경별.forEach(row => {
        const dia = row.dia;
        ndtColDefs.forEach(col => {
          const codeKey = `${dia}_${col.key}`;
          const code = (p.ndtCodes && p.ndtCodes[codeKey] !== undefined)
            ? p.ndtCodes[codeKey]
            : `${col.codePrefix}_${dia}`;
          if (!code) return;
          const qty = Number(row[col.key]) || 0;
          map[code] = (map[code] || 0) + qty;  // ← 저장!
        });
      });
    } catch(e) { console.warn('비파괴 오류', e); }
  }

  return map;
}

function calcSummaryRow(r, qtyMap){
  const code    = String(r.분류코드||'').trim();
  const autoQty = (qtyMap && code && qtyMap[code] != null) ? qtyMap[code] : null;
  const qty     = autoQty != null ? autoQty : (Number(r.수량)||0);
  const mat = Number(String(r.재료단가).replace(/,/g,''))||0;
  const lab = Number(String(r.노무단가).replace(/,/g,''))||0;
  const exp = Number(String(r.경비단가).replace(/,/g,''))||0;
  return {
    matA: Math.round(qty*mat),
    labA: Math.round(qty*lab),
    expA: Math.round(qty*exp),
    totU: mat+lab+exp,
    totA: Math.round(qty*(mat+lab+exp))
  };
}

function applySummaryQtyFromCalc() {
  const p = G.designs.find(x => x.id === G.curDesignId);
  if (!p || !p.summaryRows || !p.summaryRows.length) {
    toast('❌ 내역서 행이 없습니다'); return;
  }
  const qtyMap = buildQtyCodeMap();
  if (!Object.keys(qtyMap).length) {
    toast('❌ 물량산출 데이터가 없습니다'); return;
  }
  let updated = 0;
  let notFound = [];
  p.summaryRows.forEach((r, i) => {
    const code = String(r.분류코드 || '').trim();
    if (!code) return;
    if (qtyMap[code] != null) {
      p.summaryRows[i].수량 = qtyMap[code];
      updated++;
    } else {
      notFound.push(code);
    }
  });
  // localStorage 제거
  A.put('/api/design/' + p.id, p).catch(e => console.warn('저장 실패', e));
  renderSummaryTable();
  let msg = `✅ ${updated}개 항목 수량 업데이트 완료`;
  if (notFound.length) {
    msg += `\n⚠ 미매칭 코드 ${notFound.length}개: ${notFound.slice(0,5).join(', ')}${notFound.length>5?'...':''}`;
  }
  toast(msg);
}

function debugQtyCodeMap() {
  const qtyMap = buildQtyCodeMap();
  console.table(qtyMap);
  const p = G.designs.find(x => x.id === G.curDesignId);
  const codes = (p.summaryRows || []).map(r => String(r.분류코드 || '').trim()).filter(Boolean);
  const matched   = codes.filter(c => qtyMap[c] != null);
  const unmatched = codes.filter(c => qtyMap[c] == null);
  console.log('✅ 매칭됨:', matched);
  console.warn('❌ 미매칭:', unmatched);
  toast(`매칭 ${matched.length}개 / 미매칭 ${unmatched.length}개 (콘솔 확인)`);
}

function renderSummaryTable(){
  const p = G.designs.find(x=>x.id===G.curDesignId); if(!p) return;
  if(!p.summaryRows) p.summaryRows=[];
  const rows  = p.summaryRows;
  const qtyMap = buildQtyCodeMap();
  const tbody = document.getElementById('summary-tbody');
  const tfoot = document.getElementById('summary-tfoot');
  if(!tbody) return;
  if(!rows.length){          // ← 이렇게 바꾸세요
    if(tfoot) tfoot.innerHTML='';
    updateTopCostBar(0,0,0,0,{},[]);
    return;
  }

  // ── 행 유형 판별 ──────────────────────────────────
  const isHeaderRow = (r) => /^\d+\.$/.test(String(r.공종||'').trim());
  // 순공사비(전체합계) 행: 공종=□ 또는 명칭=순공사비
  const isTotRow   = (r) => /^[□ㅁ]$/.test(String(r.공종||'').trim()) || String(r.명칭||'').trim()==='순공사비';

  // ── 그룹별 소계 계산 (섹션헤더·순공사비 제외한 일반행만) ──
  const groupTotals = {};
  let curHeaderIdx = null;
  let grpMat=0, grpLab=0, grpExp=0, grpTot=0;

  rows.forEach((r, i) => {
    if(isHeaderRow(r)){
      if(curHeaderIdx !== null){
        groupTotals[curHeaderIdx] = { matA:grpMat, labA:grpLab, expA:grpExp, totA:grpTot };
      }
      curHeaderIdx = i;
      grpMat=0; grpLab=0; grpExp=0; grpTot=0;
    } else if(!isTotRow(r)){
      if(curHeaderIdx !== null){
        const {matA,labA,expA,totA} = calcSummaryRow(r, qtyMap);
        grpMat+=matA; grpLab+=labA; grpExp+=expA; grpTot+=totA;
      }
    }
  });
  // 마지막 그룹 마감
  if(curHeaderIdx !== null){
    groupTotals[curHeaderIdx] = { matA:grpMat, labA:grpLab, expA:grpExp, totA:grpTot };
  }

  // ── 순공비 = 6개 주요 공종(토공사·포장공사·구조물공사·가설공사·배관공사·부대공사)만 합산 ──
  const _순공사비기준 = ['토공사','포장공사','구조물공사','가설공사','배관공사','부대공사'];
  let totMatA=0, totLabA=0, totExpA=0, totTotA=0;
  Object.entries(groupTotals).forEach(([idx, g]) => {
    const r  = rows[Number(idx)];
    const nm = String(r?.명칭||'').replace(/\s/g,'');
    if(_순공사비기준.some(kw => nm.includes(kw))){
      totMatA += g.matA;
      totLabA += g.labA;
      totExpA += g.expA;
      totTotA += g.totA;
    }
  });

  // ── 렌더링 ────────────────────────────────────────
  tbody.innerHTML = rows.map((r,i)=>{
    const header = isHeaderRow(r);
    const {matA,labA,expA,totU,totA} = calcSummaryRow(r, qtyMap);

    // 순공사비 전체합계행: 단가×수량 대신 모든 그룹 소계 합산값을 표시
    if(isTotRow(r)){
      return `<tr style="background:#F3F4F6;border-bottom:2px solid #9CA3AF">
  <td></td>
  <td><input class="sum-inp left" value="${r.공종||''}" onchange="upSummary(${i},'공종',this.value)" style="width:56px;font-weight:700"></td>
  <td colspan="3"><input class="sum-inp left" value="${r.명칭||''}" onchange="upSummary(${i},'명칭',this.value)" style="width:240px;font-weight:700;font-size:11px"></td>
  <td></td>
  <td></td>
  <td style="text-align:right;color:#B71C1C;font-weight:700;font-size:10px;padding:4px 6px">${totMatA?f(totMatA):''}</td>
  <td></td>
  <td style="text-align:right;color:#0D47A1;font-weight:700;font-size:10px;padding:4px 6px">${totLabA?f(totLabA):''}</td>
  <td></td>
  <td style="text-align:right;color:#1B5E20;font-weight:700;font-size:10px;padding:4px 6px">${totExpA?f(totExpA):''}</td>
  <td></td>
  <td style="text-align:right;color:#E65100;font-weight:800;font-size:11px;padding:4px 6px;background:#FFF3E0">${totTotA?f(totTotA):''}</td>
  <td><input class="sum-inp left" value="${r.분류코드||''}" onchange="upSummary(${i},'분류코드',this.value)" style="width:56px;color:var(--pur)"></td>
  <td><input class="sum-inp left" value="${r.비고||''}" onchange="upSummary(${i},'비고',this.value)" style="width:76px"></td>
  <td style="text-align:center">
    <button onclick="delSummaryRow(${i})" style="background:#FEE2E2;border:none;border-radius:4px;width:22px;height:22px;cursor:pointer;font-size:12px;color:#DC2626;line-height:1">✕</button>
  </td>
</tr>`;
    }

    if(header){
      const g = groupTotals[i] || {matA:0,labA:0,expA:0,totA:0};
      return `<tr style="background:#E8ECF0">
  <td></td>
  <td><input class="sum-inp left" value="${r.공종||''}" onchange="upSummary(${i},'공종',this.value)" style="width:56px;font-weight:700;color:#1A237E"></td>
  <td colspan="3"><input class="sum-inp left" value="${r.명칭||''}" onchange="upSummary(${i},'명칭',this.value)" style="width:240px;font-weight:700;color:#1A237E;font-size:11px"></td>
  <td></td>
  <td></td>
  <td style="text-align:right;color:#B71C1C;font-weight:700;font-size:10px;padding:4px 6px">${g.matA?f(g.matA):''}</td>
  <td></td>
  <td style="text-align:right;color:#0D47A1;font-weight:700;font-size:10px;padding:4px 6px">${g.labA?f(g.labA):''}</td>
  <td></td>
  <td style="text-align:right;color:#1B5E20;font-weight:700;font-size:10px;padding:4px 6px">${g.expA?f(g.expA):''}</td>
  <td></td>
  <td style="text-align:right;color:#E65100;font-weight:800;font-size:11px;padding:4px 6px;background:#FFF3E0">${g.totA?f(g.totA):''}</td>
  <td><input class="sum-inp left" value="${r.분류코드||''}" onchange="upSummary(${i},'분류코드',this.value)" style="width:56px;color:var(--pur)"></td>
  <td><input class="sum-inp left" value="${r.비고||''}" onchange="upSummary(${i},'비고',this.value)" style="width:76px"></td>
  <td style="text-align:center">
    <button onclick="delSummaryRow(${i})" style="background:#FEE2E2;border:none;border-radius:4px;width:22px;height:22px;cursor:pointer;font-size:12px;color:#DC2626;line-height:1">✕</button>
  </td>
</tr>`;
    }

    // 일반행
    const code    = String(r.분류코드||'').trim();
    const autoQty = code && qtyMap[code] != null ? qtyMap[code] : null;
    const dispQty = autoQty != null ? autoQty : (r.수량||'');
    const isAuto  = autoQty != null;

    return `<tr>
      <td></td>
      <td><input class="sum-inp left" value="${r.공종||''}"    onchange="upSummary(${i},'공종',this.value)"    style="width:56px"></td>
      <td><input class="sum-inp left" value="${r.명칭||''}"    onchange="upSummary(${i},'명칭',this.value)"    style="width:136px"></td>
      <td><input class="sum-inp left" value="${r.규격||''}"    onchange="upSummary(${i},'규격',this.value)"    style="width:96px"></td>
      <td style="position:relative">
        <input class="sum-inp" type="number" value="${dispQty}" onchange="upSummary(${i},'수량',this.value);renderSummaryTable()" style="width:48px;${isAuto?'background:#E3F2FD;color:#1565C0;font-weight:700;':''}">
        ${isAuto?`<span title="물량산출 자동연동" style="position:absolute;top:1px;right:2px;font-size:8px;color:#1565C0">🔗</span>`:''}
      </td>
      <td><input class="sum-inp left" value="${r.단위||''}"    onchange="upSummary(${i},'단위',this.value)"    style="width:40px"></td>
      <td><input class="sum-inp" type="number" value="${r.재료단가||''}" onchange="upSummary(${i},'재료단가',this.value);renderSummaryTable()" style="width:68px;color:var(--red)"></td>
      <td style="text-align:right;color:var(--red);font-size:10px;min-width:84px;padding:2px 6px">${matA?f(matA):''}</td>
      <td><input class="sum-inp" type="number" value="${r.노무단가||''}" onchange="upSummary(${i},'노무단가',this.value);renderSummaryTable()" style="width:68px;color:var(--blue)"></td>
      <td style="text-align:right;color:var(--blue);font-size:10px;min-width:84px;padding:2px 6px">${labA?f(labA):''}</td>
      <td><input class="sum-inp" type="number" value="${r.경비단가||''}" onchange="upSummary(${i},'경비단가',this.value);renderSummaryTable()" style="width:68px;color:var(--green)"></td>
      <td style="text-align:right;color:var(--green);font-size:10px;min-width:84px;padding:2px 6px">${expA?f(expA):''}</td>
      <td style="text-align:right;color:var(--ora);font-size:10px;padding:2px 6px">${totU?f(totU):''}</td>
      <td style="text-align:right;color:var(--ora);font-weight:600;font-size:10px;padding:2px 6px">${totA?f(totA):''}</td>
      <td><input class="sum-inp left" value="${r.분류코드||''}" onchange="upSummary(${i},'분류코드',this.value)" style="width:56px;color:var(--pur)"></td>
      <td><input class="sum-inp left" value="${r.비고||''}"    onchange="upSummary(${i},'비고',this.value)"    style="width:76px"></td>
      <td style="text-align:center">
        <button onclick="delSummaryRow(${i})"
          style="background:#FEE2E2;border:none;border-radius:4px;width:22px;height:22px;cursor:pointer;font-size:12px;color:#DC2626;line-height:1">✕</button>
      </td>
    </tr>`;
  }).join('');

  // ── tfoot 제거 (의미없는 중복합계) ───────────────
  if(tfoot) tfoot.innerHTML = '';

  // ── 상단 비용바 업데이트 ──────────────────────────
  updateTopCostBar(totMatA, totLabA, totExpA, totTotA, groupTotals, rows);
}

function getSummaryAmountByName(p, keyword){
  if(!p || !p.summaryRows) return 0;
  const qtyMap = buildQtyCodeMap();
  let total = 0;
  p.summaryRows.forEach(r => {
    const 명칭 = String(r.명칭||'').trim();
    const 비고 = String(r.비고||'').trim();
    const 공종 = String(r.공종||'').trim();
    if(명칭.includes(keyword) || 비고.includes(keyword) || 공종.includes(keyword)){
      const {totA} = calcSummaryRow(r, qtyMap);
      total += totA;
    }
  });
  return total;
}

function updateCostRate(key, val){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  if(!p.costRates) p.costRates = {};
  p.costRates[key] = Number(val);
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('costRates 저장 실패',e));
}

function addCostExtRow(){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  if(!p.costExtRows) p.costExtRows = [];
  p.costExtRows.push({명칭:'',금액:0,비고:''});
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('저장 실패',e));
  renderSummaryTable();
}

function delCostExtRow(i){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p||!p.costExtRows) return;
  p.costExtRows.splice(i,1);
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('저장 실패',e));
  renderSummaryTable();
}

function updateCostExtRow(i, field, val){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p||!p.costExtRows) return;
  p.costExtRows[i][field] = field==='금액' ? Number(val) : val;
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('저장 실패',e));
}

function updateTopCostBar(matA, labA, expA, 순공비합계, groupTotals, rows){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;

  if(!p.costRates)   p.costRates   = {};
  if(!p.costExtRows) p.costExtRows = [];
  const rates = p.costRates;

  // ── 산출내역 갑지 양식 렌더링 ──────────────────────
  const wrap = document.getElementById('calc-detail-wrap');
  if(!wrap){
    console.warn('calc-detail-wrap 없음');
    return;
  }

  // ───────────────────────────────────────────────
  // 0) 유틸 / 방어
  // ───────────────────────────────────────────────
  const safeNum = (v) => Number(String(v ?? 0).replace(/,/g,'')) || 0;
  const isHdr = r => /^\d+\.$/.test(String(r.공종||'').trim());

  // groupTotals가 비어 있으면 (혹시 대비) 0으로
  groupTotals = groupTotals || {};
  rows = rows || [];

  // ── 실제 그룹 목록: 헤더 행 순서대로 (개수·공종 제한 없음) ──
  const actualGrps = Object.keys(groupTotals)
    .map(Number).sort((a,b)=>a-b)
    .map(idx => {
      const r = rows[idx] || {};
      return { no: String(r.공종||'').trim(), name: String(r.명칭||'').trim(), ...groupTotals[idx] };
    });

  // ── 순공사비 합계: renderSummaryTable이 전달한 집계값 그대로 사용 ──
  const 재료비           = safeNum(matA);
  const 직접노무비       = safeNum(labA);
  const 기계경비         = safeNum(expA);
  const 순공6_순공사비계 = safeNum(순공비합계);

  // ───────────────────────────────────────────────
  // 2) 요율/옵션값
  // ───────────────────────────────────────────────
  const 간접노무비율 = safeNum(rates['간접노무비'] ?? 14.6);
  const 산재율      = safeNum(rates['산재보험료']               ?? 3.56);
  const 고용율      = safeNum(rates['고용보험료']               ?? 1.01);
  const 연금율      = safeNum(rates['연금보험료']               ?? 4.50);
  const 건강율      = safeNum(rates['건강보험료']               ?? 3.545);
  const 노인율      = safeNum(rates['노인장기요양보험료']        ?? 12.95);
  const 퇴직율      = safeNum(rates['건설근로자퇴직공제']        ?? 2.3);
  const 산안율      = safeNum(rates['산업안전보건관리비']        ?? 2.53);
  const 산안기초액  = safeNum(rates['산업안전보건관리비_기초액'] ?? 3300000);
  const 기타경비율  = safeNum(rates['기타경비']                 ?? 6.3);
  const 환경율      = safeNum(rates['환경보전비']               ?? 0.5);
  const 하도급율    = safeNum(rates['지급보증서_하도급']         ?? 0.084);
  const 기계대여율  = safeNum(rates['지급보증서_기계']           ?? 0.32);
  const 이행율      = safeNum(rates['공사이행보증']              ?? 0.0141);
  const 이행기간    = safeNum(rates['공사이행보증_기간']         ?? 1.3);
  const 일반관리율  = safeNum(rates['일반관리비']               ?? 6.0);
  const 이윤율      = safeNum(rates['이윤']                     ?? 15.0);
  const 시공도율    = safeNum(rates['시공도작성비']              ?? 0.82);
  const 손해보험율  = safeNum(rates['공사손해보험료']            ?? 0.35);
  const 절사금액    = safeNum(rates['절사금액']                 || 0);

  const ri = (key, val, step='0.001') =>
    `<input type="number" step="${step}" value="${val}"
      style="width:54px;text-align:right;font-size:10px;border:1px solid #B0BEC5;border-radius:3px;padding:1px 3px;background:#FFFDE7"
      onchange="updateCostRate('${key}',this.value);renderSummaryTable()">%`;

  // ───────────────────────────────────────────────
  // 3) [공사비총괄표] 계산 (기준은 위에서 확정한 재/직노/기계)
  // ───────────────────────────────────────────────
  const 간접노무비   = Math.round(직접노무비 * 간접노무비율 / 100);
  const 노무비합계   = 직접노무비 + 간접노무비;

  const 품질관리비  = getSummaryAmountByName(p, '품질관리');

  const 산재보험료         = Math.round(노무비합계  * 산재율 / 100);
  const 고용보험료         = Math.round(노무비합계  * 고용율 / 100);
  const 연금보험료         = Math.round(직접노무비  * 연금율 / 100);
  const 건강보험료         = Math.round(직접노무비  * 건강율 / 100);
  const 노인장기요양보험료  = Math.round(건강보험료  * 노인율 / 100);
  const 건설근로자퇴직공제  = Math.round(직접노무비  * 퇴직율 / 100);

  // 산안비 (당신이 원한대로 "표의 산업안전보건관리비"가 상단바 산안비가 됨)
  const 산업안전보건관리비  = Math.round((재료비 + 직접노무비) * 산안율 / 100) + 산안기초액;

  const 기타경비           = Math.round((재료비 + 직접노무비 + 간접노무비) * 기타경비율 / 100);

  const 산출경비_소계      =
    기계경비 + 품질관리비 + 산재보험료 + 고용보험료 +
    연금보험료 + 건강보험료 + 노인장기요양보험료 +
    건설근로자퇴직공제 + 산업안전보건관리비 + 기타경비;

  const 환경보전비         = Math.round((재료비 + 직접노무비 + 산출경비_소계) * 환경율 / 100);

  const 지급수수료         = getSummaryAmountByName(p, '지급수수료');
  const 안전관리비         = getSummaryAmountByName(p, '안전관리비');
  const 자재관리비         = getSummaryAmountByName(p, '자재관리비');
  const 지급임차료         = getSummaryAmountByName(p, '임차료');
  const 폐기물처리비       = getSummaryAmountByName(p, '폐기물');

  const 보증기준           = 재료비 + 직접노무비 + 산출경비_소계 + 환경보전비 + 지급수수료;
  const 지급보증서_하도급   = Math.round(보증기준 * 하도급율  / 100);
  const 지급보증서_기계대여 = Math.round(보증기준 * 기계대여율 / 100);

  const 직접공사비         = 재료비 + 직접노무비 + 기계경비;
  const 공사이행보증       = Math.round(직접공사비 * 이행율 / 100 * 이행기간);

  const 경비합계 =
    기계경비 + 품질관리비 + 산재보험료 + 고용보험료 +
    연금보험료 + 건강보험료 + 노인장기요양보험료 +
    건설근로자퇴직공제 + 산업안전보건관리비 + 기타경비 +
    환경보전비 + 지급수수료 + 지급보증서_하도급 + 지급보증서_기계대여 +
    안전관리비 + 자재관리비 + 지급임차료 + 공사이행보증 + 폐기물처리비;

  const 순공사원가  = 재료비 + 노무비합계 + 경비합계;
  const 일반관리비  = Math.round(순공사원가 * 일반관리율 / 100);
  const 이윤        = Math.round((노무비합계 + 경비합계 + 일반관리비) * 이윤율 / 100);
  const 시공도작성비 = Math.round((순공사원가 + 일반관리비 + 이윤) * 시공도율 / 100 * 0.25);

  const GIS구축     = getSummaryAmountByName(p, 'GIS');
  const 비파괴검사  = getSummaryAmountByName(p, '비파괴');

  const 추가행합계  = (p.costExtRows||[]).reduce((s,r)=> s + safeNum(r.금액), 0);

  const 공사원가    = 순공사원가 + 일반관리비 + 이윤 + 시공도작성비 + GIS구축 + 비파괴검사 + 추가행합계;

  const 손해보험기준   = 공사원가 - 환경보전비 - 지급수수료 - 지급임차료 - 폐기물처리비;
  const 공사손해보험료 = Math.round(손해보험기준 * 손해보험율 / 100);

  const 총원가 = 공사원가 + 공사손해보험료 - 절사금액;

  // ───────────────────────────────────────────────
  // 4) 상단바 값 (표 기준과 100% 일치)
  // ───────────────────────────────────────────────
  const 순공사비 = 순공6_순공사비계;     // 갑지 1~6 합계(순공사비 계)
  const 산안비   = 산업안전보건관리비;   // 표의 산업안전보건관리비
  const 총공사비 = 총원가;               // 총원가
  const 간접비   = 총원가 - 순공사비 - 산안비;

  const elDir = document.getElementById('t-dir');
  const elSafety = document.getElementById('t-safety');
  const elIndirect = document.getElementById('t-indirect');
  const elFinExVat = document.getElementById('t-fin-exvat');
  const elFin = document.getElementById('t-fin'); // hidden

  if (elDir) elDir.textContent = `${f(순공사비)}원`;
  if (elSafety) elSafety.textContent = `${f(산안비)}원`;
  if (elIndirect) elIndirect.textContent = `${f(간접비)}원`;
  if (elFinExVat) elFinExVat.textContent = `${f(총공사비)}원`;
  if (elFin) elFin.textContent = String(총공사비);

  // 발주 버튼 활성화를 위해 totalFinal 저장
  const _newFinal = Math.round(총원가);
  if (p.totalFinal !== _newFinal) {
    p.totalFinal    = _newFinal;
    p.totalDirect   = Math.round(순공사비);
    p.totalSafety   = Math.round(산안비);
    p.totalIndirect = Math.round(간접비);
    A.put('/api/design/'+p.id, p).catch(e=>console.warn('totalFinal 저장 실패',e));
    if (typeof renderDesignTable === 'function') renderDesignTable();
  }

  // ───────────────────────────────────────────────
  // 5) 갑지 HTML 렌더
  // ───────────────────────────────────────────────
  wrap.innerHTML = `
<div style="overflow-x:auto">
<table class="gapji-table">
  <thead>
    <tr>
      <th rowspan="2" style="min-width:180px">공&nbsp;&nbsp;&nbsp;&nbsp;종</th>
      <th rowspan="2" style="min-width:60px">규&nbsp;&nbsp;격</th>
      <th rowspan="2" style="min-width:40px">수&nbsp;&nbsp;량</th>
      <th rowspan="2" style="min-width:36px">단&nbsp;&nbsp;위</th>
      <th colspan="2">재&nbsp;&nbsp;료&nbsp;&nbsp;비</th>
      <th colspan="2">노&nbsp;&nbsp;무&nbsp;&nbsp;비</th>
      <th colspan="2">경&nbsp;&nbsp;&nbsp;&nbsp;비</th>
      <th colspan="2">합&nbsp;&nbsp;&nbsp;&nbsp;계</th>
      <th rowspan="2" style="min-width:80px">비&nbsp;&nbsp;고</th>
    </tr>
    <tr>
      <th style="min-width:70px">단&nbsp;가</th>
      <th style="min-width:100px">금&nbsp;액</th>
      <th style="min-width:70px">단&nbsp;가</th>
      <th style="min-width:100px">금&nbsp;액</th>
      <th style="min-width:70px">단&nbsp;가</th>
      <th style="min-width:100px">금&nbsp;액</th>
      <th style="min-width:70px">단&nbsp;가</th>
      <th style="min-width:100px">금&nbsp;액</th>
    </tr>
  </thead>

  <tbody>
    <tr class="row-title">
      <td colspan="13">Ⅰ. 열배관공사</td>
    </tr>

    ${actualGrps.map(g=>`
    <tr>
      <td>${g.no}&nbsp;&nbsp;${g.name}</td>
      <td></td>
      <td class="td-center"></td>
      <td class="td-center"></td>
      <td class="td-right"></td>
      <td class="td-right">${safeNum(g.matA)?f(g.matA)+'원':''}</td>
      <td class="td-right"></td>
      <td class="td-right">${safeNum(g.labA)?f(g.labA)+'원':''}</td>
      <td class="td-right"></td>
      <td class="td-right">${safeNum(g.expA)?f(g.expA)+'원':''}</td>
      <td class="td-right"></td>
      <td class="td-right td-bold">${safeNum(g.totA)?f(g.totA)+'원':''}</td>
      <td></td>
    </tr>`).join('')}

    <tr class="row-subtotal">
      <td colspan="4" class="td-center">순공사비 계</td>
      <td class="td-right"></td>
      <td class="td-right">${f(재료비)}원</td>
      <td class="td-right"></td>
      <td class="td-right">${f(직접노무비)}원</td>
      <td class="td-right"></td>
      <td class="td-right">${f(기계경비)}원</td>
      <td class="td-right"></td>
      <td class="td-right">${f(순공6_순공사비계)}원</td>
      <td></td>
    </tr>

    <tr><td colspan="13" style="background:#f5f5f5;padding:2px"></td></tr>

    <tr class="row-title">
      <td colspan="13">[공사비총괄표]</td>
    </tr>

    <tr>
      <td class="td-bold">1.&nbsp;&nbsp;재 료 비</td>
      <td></td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="td-right td-bold">${f(재료비)}원</td>
      <td></td>
    </tr>

    <tr>
      <td class="td-bold">2.&nbsp;&nbsp;노 무 비</td>
      <td></td><td></td><td></td>
      <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="td-right td-bold">${f(노무비합계)}원</td>
      <td></td>
    </tr>

    <tr>
      <td class="td-indent1">가.&nbsp;직접노무비</td>
      <td></td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="td-right">${f(직접노무비)}원</td>
      <td></td>
    </tr>

    <tr>
      <td class="td-indent1">나.&nbsp;간접노무비</td>
      <td class="td-rate" style="background:#FFFDE7">${ri('간접노무비', 간접노무비율)}</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">(직접노무비 x 요율)</td>
      <td class="td-right">${f(간접노무비)}원</td>
      <td class="td-note">입찰자요율 입력</td>
    </tr>

    <tr>
      <td class="td-bold">3.&nbsp;&nbsp;경 비</td>
      <td></td><td></td><td></td>
      <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="td-right td-bold">${f(경비합계)}원</td>
      <td></td>
    </tr>

    <tr>
      <td class="td-indent1">가.&nbsp;기계경비</td>
      <td></td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="td-right">${f(기계경비)}원</td>
      <td></td>
    </tr>

    <tr>
      <td class="td-indent1">나.&nbsp;품질관리시험비</td>
      <td></td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="td-right">${f(품질관리비)}원</td>
      <td></td>
    </tr>

    <tr>
      <td class="td-indent1">다.&nbsp;보험료</td>
      <td></td><td></td><td></td><td></td><td></td><td></td>
      <td></td><td></td><td></td><td></td><td></td><td></td>
    </tr>

    <tr>
      <td class="td-indent2">1) 산재보험료</td>
      <td class="td-rate">${산재율}%</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">[(직접노무비 + 간접노무비) x 요율]</td>
      <td class="td-right">${f(산재보험료)}원</td>
      <td class="td-note">제시된 요율 적용</td>
    </tr>

    <tr>
      <td class="td-indent2">2) 고용보험료</td>
      <td class="td-rate">${고용율}%</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">[(직접노무비 + 간접노무비) x 요율]</td>
      <td class="td-right">${f(고용보험료)}원</td>
      <td class="td-note">제시된 요율 적용</td>
    </tr>

    <tr>
      <td class="td-indent2">3) 연금보험료</td>
      <td class="td-rate">${연금율}%</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">(직접노무비 x 요율)</td>
      <td class="td-right">${f(연금보험료)}원</td>
      <td class="td-note">제시된 요율 적용</td>
    </tr>

    <tr>
      <td class="td-indent2">4) 건강보험료</td>
      <td class="td-rate">${건강율}%</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">(직접노무비 x 요율)</td>
      <td class="td-right">${f(건강보험료)}원</td>
      <td class="td-note">제시된 요율 적용</td>
    </tr>

    <tr>
      <td class="td-indent2">5) 노인장기요양보험료</td>
      <td class="td-rate">${노인율}%</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">(건강보험료 x 요율)</td>
      <td class="td-right">${f(노인장기요양보험료)}원</td>
      <td class="td-note">제시된 요율 적용</td>
    </tr>

    <tr>
      <td class="td-indent1">라.&nbsp;건설근로자퇴직공제부금비</td>
      <td class="td-rate" style="background:#FFFDE7">${ri('건설근로자퇴직공제', 퇴직율)}</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">(직접노무비 x 요율)</td>
      <td class="td-right">${f(건설근로자퇴직공제)}원</td>
      <td class="td-note">입찰자요율 입력</td>
    </tr>

    <tr>
      <td class="td-indent1">마.&nbsp;산업안전보건관리비</td>
      <td class="td-rate" style="background:#FFFDE7">${ri('산업안전보건관리비', 산안율)}</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">
        [(재료비+직접노무비+사급자재비) x 요율] + 기초액 :
        <input
          type="number"
          value="${산안기초액}"
          style="width:90px;text-align:right;font-size:10px;border:1px solid #B0BEC5;border-radius:3px;padding:1px 3px;background:#FFFDE7"
          onchange="updateCostRate('산업안전보건관리비_기초액',this.value);renderSummaryTable()"
        >원
      </td>
      <td class="td-right">${f(산업안전보건관리비)}원</td>
      <td class="td-note">실적정산</td>
    </tr>

    <tr>
      <td class="td-indent1">바.&nbsp;기타경비</td>
      <td class="td-rate" style="background:#FFFDE7">${ri('기타경비', 기타경비율)}</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">[(재료비+직접노무비+간접노무비) x 요율]</td>
      <td class="td-right">${f(기타경비)}원</td>
      <td class="td-note">입찰자요율 입력</td>
    </tr>

    <tr>
      <td class="td-indent1">사.&nbsp;환경보전비</td>
      <td class="td-rate" style="background:#FFFDE7">${ri('환경보전비', 환경율)}</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">[(재료비+직접노무비+산출경비) x 요율]</td>
      <td class="td-right">${f(환경보전비)}원</td>
      <td></td>
    </tr>

    <tr>
      <td class="td-indent1">아.&nbsp;지급수수료</td>
      <td></td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="td-right">${f(지급수수료)}원</td>
      <td></td>
    </tr>

    <tr>
      <td class="td-indent1">자.&nbsp;지급보증서발급수수료</td>
      <td></td><td></td><td></td><td></td><td></td><td></td>
      <td></td><td></td><td></td><td></td><td></td><td></td>
    </tr>

    <tr>
      <td class="td-indent2">1) 하도급대금</td>
      <td class="td-rate">${하도급율}%</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">[(재료비+직접노무비+산출경비) x 요율]</td>
      <td class="td-right">${f(지급보증서_하도급)}원</td>
      <td class="td-note">제시된 요율 적용</td>
    </tr>

    <tr>
      <td class="td-indent2">2) 건설기계대여대금</td>
      <td class="td-rate">${기계대여율}%</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">[(재료비+직접노무비+산출경비) x 요율]</td>
      <td class="td-right">${f(지급보증서_기계대여)}원</td>
      <td class="td-note">제시된 요율 적용</td>
    </tr>

    <tr>
      <td class="td-indent1">차.&nbsp;안전관리비</td>
      <td></td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="td-right">${f(안전관리비)}원</td>
      <td></td>
    </tr>

    <tr>
      <td class="td-indent1">카.&nbsp;자재관리비</td>
      <td></td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="td-right">${f(자재관리비)}원</td>
      <td></td>
    </tr>

    <tr>
      <td class="td-indent1">타.&nbsp;지급임차료</td>
      <td></td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="td-right">${f(지급임차료)}원</td>
      <td></td>
    </tr>

    <tr>
      <td class="td-indent1">파.&nbsp;공사이행보증수수료</td>
      <td class="td-rate">${이행율}%</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">(직접공사비 x 요율 x 공사기간(${이행기간}년))</td>
      <td class="td-right">${f(공사이행보증)}원</td>
      <td></td>
    </tr>

    <tr>
      <td class="td-indent1">하.&nbsp;폐기물처리비</td>
      <td></td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="td-right">${f(폐기물처리비)}원</td>
      <td></td>
    </tr>

    <tr class="row-subtotal">
      <td colspan="11" class="td-right">순 공 사 원 가</td>
      <td class="td-right">${f(순공사원가)}원</td>
      <td></td>
    </tr>

    <tr>
      <td class="td-bold">4.&nbsp;&nbsp;일반관리비</td>
      <td class="td-rate" style="background:#FFFDE7">${ri('일반관리비', 일반관리율)}</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">[(재료비+노무비+경비) x 요율]</td>
      <td class="td-right td-bold">${f(일반관리비)}원</td>
      <td class="td-note">입찰자요율 입력</td>
    </tr>

    <tr>
      <td class="td-bold">5.&nbsp;&nbsp;이윤</td>
      <td class="td-rate" style="background:#FFFDE7">${ri('이윤', 이윤율)}</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">[(노무비+경비+일반관리비) x 요율] &nbsp;&nbsp;산출금액 : ${f(이윤)}원</td>
      <td class="td-right td-bold">${f(이윤)}원</td>
      <td class="td-note">입찰자요율 입력</td>
    </tr>

    <tr>
      <td class="td-bold">6.&nbsp;&nbsp;시공도작성비</td>
      <td class="td-rate" style="background:#FFFDE7">${ri('시공도작성비', 시공도율)}</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">[(재료비+노무비+경비+일반관리비+이윤) x 요율 x 0.25]</td>
      <td class="td-right td-bold">${f(시공도작성비)}원</td>
      <td class="td-note">제시된 요율 적용</td>
    </tr>

    <tr>
      <td class="td-bold">7.&nbsp;&nbsp;GIS구축및지하시설물도작성</td>
      <td></td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="td-right td-bold">${f(GIS구축)}원</td>
      <td></td>
    </tr>

    <tr>
      <td class="td-bold">8.&nbsp;&nbsp;열배관비파괴검사</td>
      <td></td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="td-right td-bold">${f(비파괴검사)}원</td>
      <td></td>
    </tr>

    ${(p.costExtRows||[]).map((r,ei)=>`
    <tr class="row-ext">
      <td>
        <input type="text" value="${r.명칭||''}" placeholder="항목명" style="width:150px"
          onchange="updateCostExtRow(${ei},'명칭',this.value)">
      </td>
      <td></td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="td-right">
        <input type="number" value="${safeNum(r.금액)}" placeholder="금액" style="width:100px;text-align:right"
          onchange="updateCostExtRow(${ei},'금액',this.value);renderSummaryTable()">
      </td>
      <td>
        <button onclick="delCostExtRow(${ei})"
          style="background:#FEE2E2;border:none;border-radius:3px;width:18px;height:18px;cursor:pointer;font-size:10px;color:#DC2626">✕</button>
      </td>
    </tr>`).join('')}

    <tr class="row-add">
      <td colspan="13">
        <button onclick="addCostExtRow()"
          style="font-size:9px;padding:2px 10px;background:#F9A825;color:#fff;border:none;border-radius:4px;cursor:pointer">
          + 항목 추가
        </button>
      </td>
    </tr>

    <tr class="row-total">
      <td colspan="11" class="td-right">공 사 원 가</td>
      <td class="td-right">${f(공사원가)}원</td>
      <td></td>
    </tr>

    <tr>
      <td class="td-bold">10.&nbsp;공사손해보험료</td>
      <td class="td-rate" style="background:#FFFDE7">${ri('공사손해보험료', 손해보험율)}</td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td colspan="7" class="td-formula">[(순공사원가+일반관리비+이윤-(환경보전비+지급수수료+지급임차료+폐기물처리비)) x 요율]</td>
      <td class="td-right td-bold">${f(공사손해보험료)}원</td>
      <td class="td-note">제시된 요율 적용</td>
    </tr>

    <tr class="row-cut">
      <td class="td-bold">절사금액</td>
      <td></td>
      <td class="td-center">1</td>
      <td class="td-center">식</td>
      <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      <td class="td-right">
        <input type="number" value="${절사금액}" placeholder="절사금액"
          style="width:100px;text-align:right;color:#F57F17;font-weight:700;background:#FFFDE7;border:1px solid #FFE082"
          onchange="updateCostRate('절사금액',this.value);renderSummaryTable()">
      </td>
      <td class="td-note">직접 입력 (차감)</td>
    </tr>

    <tr class="row-grandtotal">
      <td colspan="11" class="td-right">총 원 가</td>
      <td class="td-right">${f(총원가)}원</td>
      <td></td>
    </tr>

  </tbody>
</table>
</div>`;
}

function upSummary(i, field, val){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p||!p.summaryRows) return;
  p.summaryRows[i][field] = val;
  // localStorage 저장 제거
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('summary 서버저장 실패',e));
}

function addSummaryRow(){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p){ toast('프로젝트를 선택하세요'); return; }
  if(!p.summaryRows) p.summaryRows=[];
  p.summaryRows.push(newSummaryRow());
  // localStorage 제거
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('summary 서버저장 실패',e));
  renderSummaryTable();
  setTimeout(()=>{
    const wrap = document.querySelector('#calc-tab-result .card:last-child');
    if(wrap) wrap.scrollIntoView({behavior:'smooth',block:'end'});
  },50);
}

function delSummaryRow(i){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p||!p.summaryRows) return;
  p.summaryRows.splice(i,1);
  // localStorage 제거
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('summary 서버저장 실패',e));
  renderSummaryTable();
}

function importSummaryExcel(){
  if(typeof XLSX==='undefined'){ toast('⚠️ SheetJS 필요'); return; }
  const inp = document.createElement('input');
  inp.type='file'; inp.accept='.xlsx,.xls';
  inp.onchange = e => {
    const file = e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try{
        const wb   = XLSX.read(new Uint8Array(ev.target.result),{type:'array'});
        const ws   = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws,{header:1,defval:''});
        const p    = G.designs.find(x=>x.id===G.curDesignId);
        if(!p){ toast('❌ 프로젝트를 찾을 수 없습니다'); return; }
        p.summaryRows = []; // 기존 데이터 초기화 후 새로 덮어쓰기

        // 공백 정규화 (글자 간격 대응)
        const N  = v => String(v).replace(/\s+/g,'');
        const cs = (row,i) => String(row[i]??'').trim();
        const cn = (row,i) => {
          const v = row[i];
          if(v===''||v==null) return 0;
          if(typeof v==='number') return v;
          return Number(String(v).replace(/,/g,''))||0;
        };

        // 1. 헤더 행 탐색
        let headerIdx=-1;
        for(let i=0;i<Math.min(rows.length,15);i++){
          const r=rows[i];
          if(!Array.isArray(r)) continue;
          if(r.some(c=>N(c).includes('공종')||N(c).includes('명칭')||N(c).includes('규격'))){
            headerIdx=i; break;
          }
        }
        if(headerIdx<0) headerIdx=0;

        // 2. 2행 헤더 여부
        const subRow = Array.isArray(rows[headerIdx+1]) ? rows[headerIdx+1] : [];
        const hasTwoRowHdr = subRow.some(c=>N(c)==='단가'||N(c)==='금액');
        const dataStart = hasTwoRowHdr ? headerIdx+2 : headerIdx+1;

        // 3. 컬럼 탐지
        const hdr = Array.isArray(rows[headerIdx]) ? rows[headerIdx] : [];

        const findCol = (...keywords) => {
          for(const kw of keywords){
            const nkw=N(kw);
            let idx=hdr.findIndex(c=>N(c).includes(nkw));
            if(idx>=0) return idx;
            idx=subRow.findIndex(c=>N(c).includes(nkw));
            if(idx>=0) return idx;
          }
          return -1;
        };
        const findDanGa = catKw => {
          const nkw=N(catKw);
          const catIdx=hdr.findIndex(c=>N(c).includes(nkw));
          if(catIdx<0) return -1;
          if(hasTwoRowHdr){
            for(let c=catIdx;c<subRow.length;c++){
              if(N(subRow[c])==='단가') return c;
            }
            return catIdx;
          }
          const combined=hdr.findIndex(c=>N(c).includes(nkw)&&N(c).includes('단가'));
          return combined>=0 ? combined : catIdx;
        };

        const colGJ   = findCol('공종');
        const colMC   = findCol('명칭','품명');
        const colGG   = findCol('규격');
        const colSL   = findCol('수량');
        const colDW   = findCol('단위');
        const colMat  = findDanGa('재료');
        const colLab  = findDanGa('노무');
        const colExp  = findDanGa('경비');
        const colCode = findCol('분류코드');
        const colBuho = findCol('비고');

        const cGJ   = colGJ  >=0 ? colGJ   : 0;
        const cMC   = colMC  >=0 ? colMC   : 1;
        const cGG   = colGG  >=0 ? colGG   : 2;
        const cSL   = colSL  >=0 ? colSL   : 3;
        const cDW   = colDW  >=0 ? colDW   : 4;
        const cMat  = colMat >=0 ? colMat  : 5;
        const cLab  = colLab >=0 ? colLab  : (hasTwoRowHdr?7:6);
        const cExp  = colExp >=0 ? colExp  : (hasTwoRowHdr?9:7);
        const cCode = colCode>=0 ? colCode : 13;
        const cBuho = colBuho>=0 ? colBuho : 14;

        // 4. 데이터 행 파싱
        let added=0;
        rows.slice(dataStart).forEach(row=>{
          if(!Array.isArray(row)) return;
          const gj = cs(row,cGJ);
          const mc = cs(row,cMC);
          if(!gj && !mc) return;
          const nr = newSummaryRow();
          nr.공종    = gj;
          nr.명칭    = mc;
          nr.규격    = cs(row,cGG);
          nr.수량    = cn(row,cSL);
          nr.단위    = cs(row,cDW);
          nr.재료단가 = cn(row,cMat);
          nr.노무단가 = cn(row,cLab);
          nr.경비단가 = cn(row,cExp);
          nr.분류코드 = cs(row,cCode);
          nr.비고    = cs(row,cBuho);
          p.summaryRows.push(nr);
          added++;
        });

        if(added===0){
          toast('❌ 파싱된 데이터가 없습니다. 헤더(공종/명칭/규격/단위/분류코드/비고)가 포함된 엑셀인지 확인하세요.');
          return;
        }
        saveSummaryToLocal(p);
        A.put('/api/design/'+p.id, p).catch(e=>console.warn('summary 서버저장 실패',e));
        renderSummaryTable();
        toast(`✅ ${added}행 업로드 완료`);
      }catch(err){ console.error(err); toast('❌ 엑셀 읽기 오류: '+err.message); }
    };
    reader.readAsArrayBuffer(file);
  };
  inp.click();
}

function exportSummaryExcel(){
  if(typeof XLSX==='undefined'){ toast('⚠️ SheetJS 필요'); return; }
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p||(p.summaryRows||[]).length===0){ toast('내보낼 데이터가 없습니다'); return; }

  const wb = XLSX.utils.book_new();

  // 1번 시트: 산출내역 갑지 — 이미 화면에 렌더된 표를 그대로 변환(병합 셀 포함)
  const gapjiTable = document.querySelector('#calc-detail-wrap table');
  if(gapjiTable){
    const wsGapji = XLSX.utils.table_to_sheet(gapjiTable);
    XLSX.utils.book_append_sheet(wb, wsGapji, '산출내역 갑지');
  } else {
    console.warn('산출내역 갑지 표를 찾지 못해 총괄내역서만 내보냅니다');
  }

  // 2번 시트: 총괄내역서
  const header=[
    '공종','명칭','규격','수량','단위',
    '재료단가','재료금액','노무단가','노무금액','경비단가','경비금액',
    '합계단가','합계금액','분류코드','비고'
  ];
  const rows = p.summaryRows.map(r=>{
    const {matA,labA,expA,totU,totA} = calcSummaryRow(r);
    return [r.공종,r.명칭,r.규격,r.수량,r.단위,r.재료단가,matA,r.노무단가,labA,r.경비단가,expA,totU,totA,r.분류코드,r.비고];
  });
  const wsSummary = XLSX.utils.aoa_to_sheet([header,...rows]);
  wsSummary['!cols'] = [8,18,14,7,6,10,12,10,12,10,12,10,12,9,12].map(w=>({wch:w}));
  XLSX.utils.book_append_sheet(wb, wsSummary, '총괄내역서');

  const ds = new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb, `${p.name}_산출내역갑지+총괄내역서_${ds}.xlsx`);
  toast('✅ 엑셀 내보내기 완료 (갑지 · 총괄내역서 통합)');
}

/* ══════════════════════════════════════════
   물량산출 서브탭
══════════════════════════════════════════ */
const CST_SUBTAB_ID = {
  '토공합계':'cst-토공','포장합계':'cst-포장','구조물합계':'cst-구조물',
  '가설합계':'cst-가설','배관합계':'cst-배관','부대공합계':'cst-부대공',
  '관리비합계':'cst-관리비','자재집계표':'cst-자재','비파괴':'cst-비파괴'
};

function newCstRow(){ return {구분:'',규격:'',단위:'',합계:''}; }

function renderCalcSubTab(subkey){
  const p = G.designs.find(x=>x.id===G.curDesignId); if(!p) return;
  if(subkey==='토공합계'){ renderEarthCalc(p.qtyRows||[]); return; }
  if(!p.cstData) p.cstData={};
  if(!p.cstData[subkey]) p.cstData[subkey]=[];
  const tabId    = CST_SUBTAB_ID[subkey]; if(!tabId) return;
  const container= document.getElementById(tabId); if(!container) return;
  container.innerHTML=`
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;padding-top:4px">
      <div style="font-size:10px;color:var(--t3)">💡 <strong style="color:var(--t2)">${subkey}</strong> — 구분·규격·단위·합계를 입력하세요</div>
      <div style="display:flex;gap:6px">
        <button class="btn-ghost" style="font-size:10px;padding:4px 10px" onclick="importCstExcel('${subkey}')">
          <i class="ico"><svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg></i>엑셀 가져오기
        </button>
        <button class="btn-ghost" style="font-size:10px;padding:4px 10px" onclick="exportCstExcel('${subkey}')">
          <i class="ico"><svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></i>엑셀 내보내기
        </button>
        <button class="btn-red" style="font-size:10px;padding:4px 12px" onclick="addCstRow('${subkey}')">+ 행 추가</button>
      </div>
    </div>
    <div style="overflow-x:auto">
      <table class="cst-table">
        <thead><tr>
          <th style="min-width:160px">구 분</th>
          <th style="min-width:120px">규 격</th>
          <th class="center" style="min-width:60px">단 위</th>
          <th class="right"  style="min-width:100px">합 계</th>
          <th style="width:32px"></th>
        </tr></thead>
        <tbody id="cst-tbody-${subkey}"></tbody>
        <tfoot id="cst-tfoot-${subkey}"></tfoot>
      </table>
    </div>`;
  renderCstRows(subkey);
}

function renderCstRows(subkey){
  const p = G.designs.find(x=>x.id===G.curDesignId); if(!p||!p.cstData) return;
  const rows  = p.cstData[subkey]||[];
  const tbody = document.getElementById(`cst-tbody-${subkey}`);
  const tfoot = document.getElementById(`cst-tfoot-${subkey}`);
  if(!tbody) return;
  if(!rows.length){
    tbody.innerHTML=`<tr><td colspan="17" style="text-align:center;padding:20px;color:var(--t3)">+ 행 추가 버튼으로 내역을 입력하세요</td></tr>`;
    if(tfoot) tfoot.innerHTML=''; return;
  }
  tbody.innerHTML = rows.map((r,i)=>`<tr>
    <td><input class="cst-inp" value="${r.구분||''}" onchange="upCst('${subkey}',${i},'구분',this.value)" placeholder="구분명"></td>
    <td><input class="cst-inp" value="${r.규격||''}" onchange="upCst('${subkey}',${i},'규격',this.value)" placeholder="규격"></td>
    <td><input class="cst-inp center" value="${r.단위||''}" onchange="upCst('${subkey}',${i},'단위',this.value)" placeholder="단위" style="width:56px"></td>
    <td><input class="cst-inp right" type="number" value="${r.합계||''}" onchange="upCst('${subkey}',${i},'합계',this.value);renderCstRows('${subkey}')" placeholder="0" style="width:96px"></td>
    <td style="text-align:center">
      <button onclick="delCstRow('${subkey}',${i})"
        style="background:#FEE2E2;border:none;border-radius:4px;width:22px;height:22px;cursor:pointer;font-size:12px;color:#DC2626;line-height:1">✕</button>
    </td>
  </tr>`).join('');
  const total = rows.reduce((s,r)=>s+(Number(r.합계)||0),0);
  if(tfoot){
    tfoot.innerHTML=`<tr>
      <td colspan="3" style="text-align:right;padding:6px 10px;color:var(--t2)">합 계</td>
      <td style="text-align:right;padding:6px 10px;color:var(--ora)">${total?f(total):''}</td>
      <td></td>
    </tr>`;
  }
}

function addCstRow(subkey){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p){ toast('프로젝트를 선택하세요'); return; }
  if(!p.cstData) p.cstData={};
  if(!p.cstData[subkey]) p.cstData[subkey]=[];
  p.cstData[subkey].push(newCstRow());
  renderCstRows(subkey);
  setTimeout(()=>{
    const tb = document.getElementById(`cst-tbody-${subkey}`);
    if(tb) tb.lastElementChild?.scrollIntoView({behavior:'smooth',block:'nearest'});
  },30);
}

function upCst(subkey, i, field, val){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p||!p.cstData||!p.cstData[subkey]) return;
  p.cstData[subkey][i][field]=val;
}

function delCstRow(subkey, i){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p||!p.cstData||!p.cstData[subkey]) return;
  p.cstData[subkey].splice(i,1);
  renderCstRows(subkey);
}

function importCstExcel(subkey){
  if(typeof XLSX==='undefined'){ toast('⚠️ SheetJS 필요'); return; }
  const inp = document.createElement('input'); inp.type='file'; inp.accept='.xlsx,.xls';
  inp.onchange = e => {
    const file = e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try{
        const wb   = XLSX.read(new Uint8Array(ev.target.result),{type:'array'});
        const ws   = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws,{header:1,defval:''});
        const p    = G.designs.find(x=>x.id===G.curDesignId); if(!p) return;
        if(!p.cstData) p.cstData={};
        if(!p.cstData[subkey]) p.cstData[subkey]=[];
        let added=0;
        rows.forEach((row,ri)=>{
          if(ri===0) return;
          if(row.every(c=>String(c).trim()==='')) return;
          p.cstData[subkey].push({
            구분: String(row[0]||'').trim(),
            규격: String(row[1]||'').trim(),
            단위: String(row[2]||'').trim(),
            합계: Number(String(row[3]||'').replace(/,/g,''))||0
          });
          added++;
        });
        renderCstRows(subkey);
        toast(`✅ ${added}행 가져오기 완료`);
      }catch(err){ toast('❌ 엑셀 읽기 오류: '+err.message); }
    };
    reader.readAsArrayBuffer(file);
  };
  inp.click();
}

function exportCstExcel(subkey){
  if(typeof XLSX==='undefined'){ toast('⚠️ SheetJS 필요'); return; }
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p||(p.cstData||{})[subkey]?.length===0){ toast('내보낼 데이터가 없습니다'); return; }
  const header = ['구분','규격','단위','합계'];
  const rows   = p.cstData[subkey].map(r=>[r.구분,r.규격,r.단위,r.합계||0]);
  const total  = p.cstData[subkey].reduce((s,r)=>s+(Number(r.합계)||0),0);
  rows.push(['합계','','',total]);
  const ws = XLSX.utils.aoa_to_sheet([header,...rows]);
  ws['!cols'] = [{wch:20},{wch:16},{wch:8},{wch:14}];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, subkey);
  const ds = new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb, `${p.name}_${subkey}_${ds}.xlsx`);
  toast('✅ 엑셀 내보내기 완료');
}
// design_amount.js 맨 마지막 줄에 추가
function switchCostSubTab(tab){
  const 갑지 = document.getElementById('sub-tab-갑지');
  const 총괄 = document.getElementById('sub-tab-총괄');
  const btn갑지 = document.getElementById('sub-tab-btn-갑지');
  const btn총괄 = document.getElementById('sub-tab-btn-총괄');

  if(tab === '갑지'){
    if(갑지) 갑지.style.display = '';
    if(총괄) 총괄.style.display = 'none';
    if(btn갑지){ btn갑지.classList.add('on'); }
    if(btn총괄){ btn총괄.classList.remove('on'); }
  } else {
    if(갑지) 갑지.style.display = 'none';
    if(총괄) 총괄.style.display = '';
    if(btn갑지){ btn갑지.classList.remove('on'); }
    if(btn총괄){ btn총괄.classList.add('on'); }
    renderSummaryTable();
  }
}
window.DESIGN_AMOUNT_READY = true;
console.log('✅ design_amount.js 로드 완료');