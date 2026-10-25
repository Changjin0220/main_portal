// ============================================================
// ndt.js  —  비파괴검사 수량산출 계산 로직
// qtyRows(도엽별물량)에서 실시간으로 데이터를 읽어 계산
// ============================================================

// ── 관경별 고정 데이터 (물리적 상수 — 비파괴 시트 P~Q, M열과 정확히 일치 검증됨) ──
const NDT_TABLE = {
  1100:{Do:1117.6, M:10}, 1000:{Do:1016,   M:9}, 900:{Do:914.4, M:8},
   850:{Do:863.6,  M:8},   800:{Do:812.8,  M:7}, 750:{Do:762,   M:7},
   700:{Do:711.2,  M:6},   650:{Do:660.4,  M:6}, 600:{Do:609.6, M:5},
   550:{Do:558.8,  M:5},   500:{Do:508,    M:5}, 450:{Do:457.2, M:4},
   400:{Do:406.4,  M:5},   350:{Do:355.6,  M:5}, 300:{Do:318.5, M:4},
   250:{Do:267.4,  M:4},   200:{Do:216.3,  M:3}, 150:{Do:165.2, M:3},
   125:{Do:139.8,  M:3},   100:{Do:114.3,  M:3},  80:{Do:89.1,  M:3},
    65:{Do:76.3,   M:2},    50:{Do:60.5,   M:2},  40:{Do:48.6,  M:2},
    32:{Do:42.7,   M:2},    25:{Do:34,     M:2},  20:{Do:27.2,  M:2},
};

// ── 단위길이 계산 (π×Do/1000) ────────────────────────────
function 단위길이(dia) {
  const t = NDT_TABLE[dia];
  if (!t) return 0;
  return Math.round(Math.PI * t.Do / 1000 * 10000) / 10000;
}

// ── ★ 핵심: qtyRows에서 실제 사용 관경 목록 동적 추출 ────
function get사용관경목록() {
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];

  const 사용관경Set = new Set();
  qtyRows.forEach(r => {
    const dia = parseInt(String(r.관경||'').replace(/\D/g,''))||0;
    if (dia && NDT_TABLE[dia]) {
      사용관경Set.add(dia);
    }
  });

  // 사용된 관경이 없으면 전체 목록 반환 (빈 화면 방지)
  if (사용관경Set.size === 0) {
    return Object.keys(NDT_TABLE).map(Number).sort((a, b) => b - a);
  }

  // 내림차순 정렬 (1100→20 순서)
  return [...사용관경Set].sort((a, b) => b - a);
}

// ── qtyRows에서 관경별 핫테핑 개소 집계 (MT용, ×2 — 비파괴!AA5 공식과 동일) ──
function get핫테핑(주야) {
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];
  const result = {};
  qtyRows.forEach(r => {
    const dia = parseInt(String(r.관경||'').replace(/\D/g,''))||0;
    if (!dia) return;
    const rp = r.주야||'주';
    if (rp !== 주야) return;
    const hotDia = parseInt(String(r['핫테핑기존관']||r['핫테핑']||'').replace(/\D/g,'')) || 0;
    if (hotDia === dia) result[dia] = (result[dia]||0) + 2; // 비파괴!AA5: COUNTIFS(...)*2
  });
  return result;
}

// ── 계산 메인 ────────────────────────────────────────────
function calculateNDT() {
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];

  const 핫테핑주 = get핫테핑('주');
  const 핫테핑야 = get핫테핑('야');

  // ★ 하드코딩 제거 → 도엽별물량에서 동적으로 관경 추출
  const 관경목록 = get사용관경목록();

  let totC=0, totD=0, totE=0, totF=0, totG=0, totH=0;
  let totI=0, totJ=0, totK=0, totL=0;
  let totW=0, totX=0, totY=0, totZ=0;

  const 관경별 = 관경목록.map(dia => {
    const tbl = NDT_TABLE[dia];
    if (!tbl) return { dia, C:0,D:0,E:0,F:0,G:0,H:0,I:0,J:0,K:0,L:0,W:0,X:0,Y:0,Z:0 };

    // 총 용접수량(Q+O+P) — piping.js의 _weldByDiaJuya() 재사용, 하드코딩 없음
    // 비파괴!G5(PAUT, dia>=200) 또는 E5(RT, dia<200) = 자재단위량!R(=Q+O+P, 용접합계)
    const w주 = (typeof _weldByDiaJuya==='function') ? _weldByDiaJuya(qtyRows, dia, '주') : {R:0};
    const w야 = (typeof _weldByDiaJuya==='function') ? _weldByDiaJuya(qtyRows, dia, '야') : {R:0};
    const M = tbl.M;
    const O = 단위길이(dia);

    const G_val = dia >= 200 ? w주.R : 0;
    const H_val = dia >= 200 ? w야.R : 0;
    const E_val = dia <  200 ? w주.R : 0;
    const F_val = dia <  200 ? w야.R : 0;

    const C = E_val + G_val;
    const D = F_val + H_val;

    const I = E_val * M;
    const J = F_val * M;
    const K = Math.round(G_val * O * 10000) / 10000;
    const L = Math.round(H_val * O * 10000) / 10000;

    const W  = Math.round(O * C * 0.007 * 10000) / 10000;
    const X  = Math.round(O * D * 0.007 * 10000) / 10000;

    // MT(자분탐상) = 단위길이 × 핫테핑개소(이미 ×2 반영됨) — 비파괴!Y5=T5*AA5
    const hot주 = 핫테핑주[dia]||0;
    const hot야 = 핫테핑야[dia]||0;
    const Y  = Math.round(O * hot주 * 10000) / 10000;
    const Zv = Math.round(O * hot야 * 10000) / 10000;

    totC+=C; totD+=D; totE+=E_val; totF+=F_val; totG+=G_val; totH+=H_val;
    totI+=I; totJ+=J; totK+=K;     totL+=L;
    totW+=W; totX+=X; totY+=Y;     totZ+=Zv;

    return { dia, C, D, E:E_val, F:F_val, G:G_val, H:H_val,
             I, J, K, L, M, O, W, X, Y, Z:Zv };
  });

  const 합계 = {
    C: totC, D: totD, E: totE, F: totF, G: totG, H: totH,
    I: Math.trunc(totI),
    J: Math.trunc(totJ * 1.03),
    K: Math.trunc(totK),
    L: Math.trunc(totL * 1.03),
    W: Math.round(totW * 10000) / 10000,
    X: Math.round(totX * 10000) / 10000,
    Y: Math.round(totY * 10000) / 10000,
    Z: Math.round(totZ * 10000) / 10000,
  };

  return {
    관경별, 합계,
    RT_내부주: Math.trunc(totI),
    RT_내부야: Math.trunc(totJ * 1.03),
    PAUT_주:   Math.trunc(totK),
    PAUT_야:   Math.trunc(totL * 1.03),
    PT_주:  totW,
    PT_야:  totX,
    MT_주:  totY,
    MT_야:  totZ,
    필름:   Math.trunc(totJ * 1.03),
  };
}

// ── 렌더링 ───────────────────────────────────────────────
function renderNdtCalc() {
  const el = document.getElementById('cst-비파괴');
  if (!el) return;

  const { 관경별, 합계 } = calculateNDT();
  const fv  = (v) => (v && Number(v) !== 0) ? Number(v).toLocaleString() : '';
  const fv4 = (v) => (v && Number(v) !== 0) ? Number(v).toFixed(4) : '';

  const cols = [
    { key:'C', label:'합계\n주',        bg:'#E3F2FD', fn:fv,  codePrefix:'NDT_S'   },
    { key:'D', label:'합계\n야',        bg:'#E3F2FD', fn:fv,  codePrefix:'NDT_M'   },
    { key:'E', label:'RT용접\n주',      bg:'#FFF8E1', fn:fv,  codePrefix:'RT_S'    },
    { key:'F', label:'RT용접\n야',      bg:'#FFF8E1', fn:fv,  codePrefix:'RT_M'    },
    { key:'G', label:'PAUT용접\n주',    bg:'#E8F5E9', fn:fv,  codePrefix:'PAUT_S'  },
    { key:'H', label:'PAUT용접\n야',    bg:'#E8F5E9', fn:fv,  codePrefix:'PAUT_M'  },
    { key:'I', label:'RT필름\n주',      bg:'#FCE4EC', fn:fv,  codePrefix:'RTF_S'   },
    { key:'J', label:'RT필름\n야',      bg:'#FCE4EC', fn:fv,  codePrefix:'RTF_M'   },
    { key:'K', label:'PAUT수량\n주(m)', bg:'#F3E5F5', fn:fv4, codePrefix:'PAUTR_S' },
    { key:'L', label:'PAUT수량\n야(m)', bg:'#F3E5F5', fn:fv4, codePrefix:'PAUTR_M' },
    { key:'W', label:'PT\n주(m)',       bg:'#FBE9E7', fn:fv4, codePrefix:'PT_S'    },
    { key:'X', label:'PT\n야(m)',       bg:'#FBE9E7', fn:fv4, codePrefix:'PT_M'    },
    { key:'Y', label:'MT\n주(m)',       bg:'#F9FBE7', fn:fv4, codePrefix:'MT_S'    },
    { key:'Z', label:'MT\n야(m)',       bg:'#F9FBE7', fn:fv4, codePrefix:'MT_M'    },
  ];

  let thead = `<tr>
    <th style="border:1px solid #b0b8c1;padding:4px 6px;background:#2C3E50;color:#fff;font-size:9px;min-width:40px;text-align:center">관경</th>`;
  cols.forEach(c => {
    thead += `<th style="border:1px solid #b0b8c1;padding:3px 4px;background:#37474F;color:#fff;font-size:8px;min-width:55px;text-align:center;white-space:pre-line;line-height:1.2">${c.label}</th>`;
  });
  thead += `</tr>`;

  const pNdt = G.designs.find(x=>x.id===G.curDesignId);
  if(!pNdt.ndtCodes) pNdt.ndtCodes={};

  const makeRow = (row, bg='#fff', bold=false) => {
    const dia = row.dia;
    const isTotal = !dia || dia === '합계';
    let tr = `<tr style="background:${bg}">
      <td style="border:1px solid #ddd;padding:3px 5px;text-align:center;font-size:9px;font-weight:${bold?700:400};background:${bg}">${dia||'합계'}</td>`;
    cols.forEach(c => {
      const v = row[c.key]||0;
      tr += `<td style="border:1px solid #ddd;padding:3px 4px;text-align:right;font-size:9px;background:${c.bg};color:${Number(v)>0?'#1A237E':'#ccc'};font-weight:${Number(v)>0?600:400}">${c.fn(v)}</td>`;
    });
    tr += `</tr>`;

    // 코드 행 (합계 제외)
    if(!isTotal){
      let codeRow = `<tr style="background:#FAF0FF">
        <td style="border:1px solid #ddd;padding:1px 3px;text-align:center;font-size:8px;color:#888;background:#FAF0FF">코드</td>`;
      cols.forEach(c => {
        const codeKey = `${dia}_${c.key}`;
        const defCode = c.codePrefix ? `${c.codePrefix}_${dia}` : '';
        const saved = pNdt.ndtCodes[codeKey] !== undefined ? pNdt.ndtCodes[codeKey] : defCode;
        codeRow += `<td style="border:1px solid #ddd;padding:1px 2px;background:#FAF0FF">
          <input type="text" value="${saved}"
            style="width:72px;border:none;outline:none;background:transparent;font-size:8px;
              font-family:inherit;text-align:center;color:#6A1B9A;font-weight:600"
            onchange="saveNdtCode('${codeKey}',this.value)">
        </td>`;
      });
      codeRow += '</tr>';
      tr += codeRow;
    }
    return tr;
  };

  // 도엽별물량 데이터 확인
  const p = (typeof G !== 'undefined') ? G.designs.find(x => x.id === G.curDesignId) : null;
  const qtyRows = (p && p.qtyRows) ? p.qtyRows : [];

  let html = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
      <span style="font-size:11px;font-weight:600;color:var(--t1)">▪ 비파괴검사</span>
      <button class="btn-ghost" style="font-size:10px;padding:4px 10px" onclick="exportNdtExcel()">↓ 엑셀 내보내기</button>
    </div>`;

  if (qtyRows.length === 0) {
    html += `<div style="text-align:center;padding:40px;color:#999;font-size:12px">
      ⚠ 도엽별물량에 데이터를 입력하면 비파괴 수량이 자동 계산됩니다.
    </div>`;
    el.innerHTML = html;
    return;
  }

  html += `
    <div style="overflow-x:auto;max-height:78vh;overflow-y:auto">
    <table style="border-collapse:collapse;font-size:9px;white-space:nowrap;width:100%">
      <thead style="position:sticky;top:0;z-index:10">${thead}</thead>
      <tbody>
        ${makeRow({...합계, dia:'합계'}, '#ECEFF1', true)}`;

  관경별
    .filter(r => r.C||r.D||r.I||r.J||r.K||r.W||r.Y)
    .forEach((row, idx) => {
      html += makeRow(row, idx%2===0 ? '#fff' : '#F5F5F5');
    });

  html += `</tbody></table></div>`;
  el.innerHTML = html;
}

// ── 엑셀 내보내기 ─────────────────────────────────────────
function exportNdtExcel() {
  if (typeof XLSX === 'undefined') {
    if (typeof toast !== 'undefined') toast('⚠ SheetJS 필요');
    return;
  }
  const { 관경별, 합계 } = calculateNDT();
  const header = [
    '관경','합계주','합계야','RT용접주','RT용접야',
    'PAUT용접주','PAUT용접야','RT필름주','RT필름야',
    'PAUT수량주(m)','PAUT수량야(m)',
    'PT주(m)','PT야(m)','MT주(m)','MT야(m)'
  ];
  const toRow = r => [
    r.dia||'합계', r.C, r.D, r.E, r.F,
    r.G, r.H, r.I, r.J,
    r.K, r.L, r.W, r.X, r.Y, r.Z
  ];
  const data = [toRow({...합계, dia:'합계'}), ...관경별.map(toRow)];
  const ws = XLSX.utils.aoa_to_sheet([header, ...data]);
  ws['!cols'] = header.map((_,i) => ({wch: i===0 ? 6 : 12}));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '비파괴');
  const ds = new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb, `비파괴_${ds}.xlsx`);
  if (typeof toast !== 'undefined') toast('✅ 비파괴 엑셀 내보내기 완료');
}

function saveNdtCode(codeKey, val){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  if(!p.ndtCodes) p.ndtCodes={};
  p.ndtCodes[codeKey] = val;
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('ndtCode 저장 실패',e));
}
