/* ══════════════════════════════════════════
   cost_statement.js
   공사비 산출내역서 (갑지)
══════════════════════════════════════════ */

// ── 총괄내역서에서 특정 명칭의 합계 가져오기 ──────────
function getSummaryAmountByName(p, keyword) {
  if (!p || !p.summaryRows) return 0;
  const qtyMap = buildQtyCodeMap();
  let total = 0;
  p.summaryRows.forEach(r => {
    const name = String(r.명칭 || '').trim();
    if (name.includes(keyword)) {
      const { totA } = calcSummaryRow(r, qtyMap);
      total += totA;
    }
  });
  return total;
}

// ── 총괄내역서 공정별 소계 가져오기 ──────────────────
function getSummaryGroupTotals(p) {
  if (!p || !p.summaryRows) return [];
  const qtyMap = buildQtyCodeMap();
  const isHeaderRow = (r) => /^\d+\.$/.test(String(r.공종 || '').trim());
  const groups = [];
  let curGroup = null;

  p.summaryRows.forEach((r) => {
    if (isHeaderRow(r)) {
      if (curGroup) groups.push(curGroup);
      curGroup = { 명칭: r.명칭 || r.공종, matA: 0, labA: 0, expA: 0, totA: 0 };
    } else if (curGroup) {
      const { matA, labA, expA, totA } = calcSummaryRow(r, qtyMap);
      curGroup.matA += matA;
      curGroup.labA += labA;
      curGroup.expA += expA;
      curGroup.totA += totA;
    }
  });
  if (curGroup) groups.push(curGroup);
  return groups;
}

// ── 제비율 기본값 ─────────────────────────────────────
function getDefaultRates() {
  return {
    간접노무비:        { rate: 14.6,  base: '직접노무비',           label: '간접노무비',         editable: true },
    산재보험료:        { rate: 3.56,  base: '직접+간접노무비',       label: '산재보험료',         editable: true },
    고용보험료:        { rate: 1.01,  base: '직접+간접노무비',       label: '고용보험료',         editable: true },
    연금보험료:        { rate: 4.50,  base: '직접노무비',           label: '연금보험료',         editable: true },
    건강보험료:        { rate: 3.545, base: '직접노무비',           label: '건강보험료',         editable: true },
    노인장기요양보험료: { rate: 12.95, base: '건강보험료',           label: '노인장기요양보험료',  editable: true },
    건설근로자퇴직공제: { rate: 2.3,   base: '직접노무비',           label: '건설근로자퇴직공제부금비', editable: true },
    산업안전보건관리비: { rate: 2.53,  base: '재료비+직접노무비',     label: '산업안전보건관리비', editable: true, 기초액: 3300000 },
    기타경비:          { rate: 6.3,   base: '재료비+직접+간접노무비', label: '기타경비',          editable: true },
    환경보전비:        { rate: 0.5,   base: '재료비+직접노무비+경비', label: '환경보전비',         editable: true },
    지급보증서_하도급:  { rate: 0.084, base: '공사원가기준',          label: '지급보증서(하도급)', editable: true },
    지급보증서_기계:    { rate: 0.32,  base: '공사원가기준',          label: '지급보증서(기계대여)', editable: true },
    공사이행보증:      { rate: 0.0141, base: '직접공사비×기간',       label: '공사이행보증수수료', editable: true, 기간: 1.3 },
    일반관리비:        { rate: 6.0,   base: '순공사원가',            label: '일반관리비',         editable: true },
    이윤:             { rate: 15.0,  base: '노무비+경비+일반관리비', label: '이윤',              editable: true },
    시공도작성비:      { rate: 0.82,  base: '공사원가×0.25',         label: '시공도작성비',       editable: true },
    공사손해보험료:    { rate: 0.35,  base: '공사원가기준',          label: '공사손해보험료',     editable: true },
  };
}

// ── 메인 렌더링 ───────────────────────────────────────
function renderCostStatement() {
  const p = G.designs.find(x => x.id === G.curDesignId);
  if (!p) return;
  if (!p.costRates)   p.costRates   = {};
  if (!p.costExtRows) p.costExtRows = [];

  const rates  = p.costRates;
  const groups = getSummaryGroupTotals(p);

  // ── 순공비 합계 ───────────────────────────────────
  const 순공비_재료 = groups.reduce((s, g) => s + g.matA, 0);
  const 순공비_노무 = groups.reduce((s, g) => s + g.labA, 0);
  const 순공비_경비 = groups.reduce((s, g) => s + g.expA, 0);
  const 순공비_합계 = groups.reduce((s, g) => s + g.totA, 0);

  // ── 1. 재료비 ─────────────────────────────────────
  const 재료비 = 순공비_재료;

  // ── 2. 노무비 ─────────────────────────────────────
  const 직접노무비   = 순공비_노무;
  const 간접노무비율 = rates['간접노무비'] ?? 14.6;
  const 간접노무비   = Math.round(직접노무비 * 간접노무비율 / 100);
  const 노무비합계   = 직접노무비 + 간접노무비;

  // ── 3. 경비 ───────────────────────────────────────
  const 기계경비    = 순공비_경비;
  const 품질관리비  = getSummaryAmountByName(p, '품질관리');

  const 산재율      = rates['산재보험료']        ?? 3.56;
  const 고용율      = rates['고용보험료']        ?? 1.01;
  const 연금율      = rates['연금보험료']        ?? 4.50;
  const 건강율      = rates['건강보험료']        ?? 3.545;
  const 노인율      = rates['노인장기요양보험료'] ?? 12.95;
  const 퇴직율      = rates['건설근로자퇴직공제'] ?? 2.3;
  const 산안율      = rates['산업안전보건관리비'] ?? 2.53;
  const 산안기초액  = rates['산업안전보건관리비_기초액'] ?? 3300000;
  const 기타경비율  = rates['기타경비']          ?? 6.3;
  const 환경율      = rates['환경보전비']        ?? 0.5;
  const 하도급율    = rates['지급보증서_하도급']  ?? 0.084;
  const 기계대여율  = rates['지급보증서_기계']    ?? 0.32;
  const 이행율      = rates['공사이행보증']       ?? 0.0141;
  const 이행기간    = rates['공사이행보증_기간']  ?? 1.3;

  const 산재보험료        = Math.round(노무비합계  * 산재율 / 100);
  const 고용보험료        = Math.round(노무비합계  * 고용율 / 100);
  const 연금보험료        = Math.round(직접노무비  * 연금율 / 100);
  const 건강보험료        = Math.round(직접노무비  * 건강율 / 100);
  const 노인장기요양보험료 = Math.round(건강보험료  * 노인율 / 100);
  const 건설근로자퇴직공제 = Math.round(직접노무비  * 퇴직율 / 100);
  const 산업안전보건관리비 = Math.round((재료비 + 직접노무비) * 산안율 / 100) + Number(산안기초액);
  const 기타경비          = Math.round((재료비 + 직접노무비 + 간접노무비) * 기타경비율 / 100);

  const 산출경비_소계 = 기계경비 + 품질관리비 + 산재보험료 + 고용보험료 +
                        연금보험료 + 건강보험료 + 노인장기요양보험료 +
                        건설근로자퇴직공제 + 산업안전보건관리비 + 기타경비;
  const 환경보전비 = Math.round((재료비 + 직접노무비 + 산출경비_소계) * 환경율 / 100);

  const 지급수수료   = getSummaryAmountByName(p, '지급수수료');
  const 안전관리비   = getSummaryAmountByName(p, '안전관리비');
  const 자재관리비   = getSummaryAmountByName(p, '자재관리비');
  const 지급임차료   = getSummaryAmountByName(p, '임차료');
  const 폐기물처리비 = getSummaryAmountByName(p, '폐기물');

  const 보증기준 = 재료비 + 직접노무비 + 산출경비_소계 + 환경보전비 + 지급수수료;
  const 지급보증서_하도급   = Math.round(보증기준 * 하도급율  / 100);
  const 지급보증서_기계대여 = Math.round(보증기준 * 기계대여율 / 100);

  const 직접공사비   = 재료비 + 직접노무비 + 기계경비;
  const 공사이행보증 = Math.round(직접공사비 * 이행율 / 100 * 이행기간);

  const 경비합계 = 기계경비 + 품질관리비 + 산재보험료 + 고용보험료 +
                   연금보험료 + 건강보험료 + 노인장기요양보험료 +
                   건설근로자퇴직공제 + 산업안전보건관리비 + 기타경비 +
                   환경보전비 + 지급수수료 + 지급보증서_하도급 + 지급보증서_기계대여 +
                   안전관리비 + 자재관리비 + 지급임차료 + 공사이행보증 + 폐기물처리비;

  // ── 순공사원가 ────────────────────────────────────
  const 순공사원가 = 재료비 + 노무비합계 + 경비합계;

  // ── 4~6 ───────────────────────────────────────────
  const 일반관리율  = rates['일반관리비']  ?? 6.0;
  const 이윤율      = rates['이윤']        ?? 15.0;
  const 시공도율    = rates['시공도작성비'] ?? 0.82;

  const 일반관리비  = Math.round(순공사원가 * 일반관리율 / 100);
  const 이윤        = Math.round((노무비합계 + 경비합계 + 일반관리비) * 이윤율 / 100);
  const 시공도작성비 = Math.round((순공사원가 + 일반관리비 + 이윤) * 시공도율 / 100 * 0.25);

  const GIS구축   = getSummaryAmountByName(p, 'GIS');
  const 비파괴검사 = getSummaryAmountByName(p, '비파괴');

  const 추가행합계 = (p.costExtRows || []).reduce((s, r) => s + (Number(r.금액) || 0), 0);

  // ── 공사원가 ──────────────────────────────────────
  const 공사원가 = 순공사원가 + 일반관리비 + 이윤 + 시공도작성비 + GIS구축 + 비파괴검사 + 추가행합계;

  // ── 공사손해보험료 ────────────────────────────────
  const 손해보험율   = rates['공사손해보험료'] ?? 0.35;
  const 손해보험기준 = 공사원가 - 환경보전비 - 지급수수료 - 지급임차료 - 폐기물처리비;
  const 공사손해보험료 = Math.round(손해보험기준 * 손해보험율 / 100);

  // ── 절사 ──────────────────────────────────────────
  const 절사금액 = Number(rates['절사금액'] || 0);

  // ── 총원가 ────────────────────────────────────────
  const 총원가 = 공사원가 + 공사손해보험료 - 절사금액;

  // ── 발주 버튼 활성화를 위해 totalFinal 업데이트 ──
  {
    const newFinal = Math.round(총원가);
    if (p.totalFinal !== newFinal) {
      p.totalFinal    = newFinal;
      p.totalDirect   = Math.round(순공사원가);
      p.totalSafety   = Math.round(산업안전보건관리비);
      p.totalIndirect = Math.round(총원가 - 순공사원가 - 산업안전보건관리비);
      saveCostStatement(p);
      if (typeof renderDesignTable === 'function') renderDesignTable();
    }
  }

  // ══════════════════════════════════════════════════
  // 렌더링 - 첨부파일과 동일한 레이아웃
  // ══════════════════════════════════════════════════
  const el = document.getElementById('cost-statement-wrap');
  if (!el) return;

  // 요율 입력 셀 생성 헬퍼
  const rateInput = (key, val, step = '0.001') => `
    <input type="number" step="${step}" value="${val}"
      style="width:58px;text-align:right;font-size:10px;border:1px solid #B0BEC5;
             border-radius:3px;padding:1px 3px;background:#FFFDE7"
      onchange="updateCostRate('${key}',this.value);renderCostStatement()">%`;

  // 금액 셀
  const amtCell = (v, bold=false) =>
    `<td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:right;
      font-weight:${bold?700:400};white-space:nowrap">${v ? f(v) : ''}</td>`;

  // 빈 셀
  const emptyCell = (n=1) => `<td colspan="${n}" style="border:1px solid #CFD8DC"></td>`;

  el.innerHTML = `
  <div style="font-family:'맑은 고딕','Malgun Gothic',sans-serif;font-size:10px">

    <!-- 제목 -->
    <div style="text-align:center;font-size:13px;font-weight:700;
      padding:8px 0 6px;color:#000;margin-bottom:8px">
      [붙임2.1 '25년 열수송관 건설공사 설계내역서]
    </div>

    <!-- ① 상단 공종별 내역표 -->
    <table style="width:100%;border-collapse:collapse;font-size:10px;margin-bottom:0">
      <thead>
        <tr style="background:#F5F5F5;text-align:center">
          <th rowspan="2" style="padding:3px 6px;border:1px solid #9E9E9E;min-width:160px">공&nbsp;&nbsp;&nbsp;종</th>
          <th colspan="2" style="padding:3px 6px;border:1px solid #9E9E9E;color:#C62828">재&nbsp;&nbsp;료&nbsp;&nbsp;비</th>
          <th colspan="2" style="padding:3px 6px;border:1px solid #9E9E9E;color:#1565C0">노&nbsp;&nbsp;무&nbsp;&nbsp;비</th>
          <th colspan="2" style="padding:3px 6px;border:1px solid #9E9E9E;color:#2E7D32">경&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;비</th>
          <th colspan="2" style="padding:3px 6px;border:1px solid #9E9E9E">합&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;계</th>
        </tr>
        <tr style="background:#F5F5F5;text-align:center">
          <th style="padding:3px 6px;border:1px solid #9E9E9E;color:#C62828;min-width:90px">단&nbsp;&nbsp;가</th>
          <th style="padding:3px 6px;border:1px solid #9E9E9E;color:#C62828;min-width:110px">금&nbsp;&nbsp;액</th>
          <th style="padding:3px 6px;border:1px solid #9E9E9E;color:#1565C0;min-width:90px">단&nbsp;&nbsp;가</th>
          <th style="padding:3px 6px;border:1px solid #9E9E9E;color:#1565C0;min-width:110px">금&nbsp;&nbsp;액</th>
          <th style="padding:3px 6px;border:1px solid #9E9E9E;color:#2E7D32;min-width:90px">단&nbsp;&nbsp;가</th>
          <th style="padding:3px 6px;border:1px solid #9E9E9E;color:#2E7D32;min-width:110px">금&nbsp;&nbsp;액</th>
          <th style="padding:3px 6px;border:1px solid #9E9E9E;min-width:90px">단&nbsp;&nbsp;가</th>
          <th style="padding:3px 6px;border:1px solid #9E9E9E;min-width:110px">금&nbsp;&nbsp;액</th>
        </tr>
      </thead>
      <tbody>
        ${groups.map((g, i) => `
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC">${i+1}. ${g.명칭}</td>
          ${emptyCell()} ${amtCell(g.matA)}
          ${emptyCell()} ${amtCell(g.labA)}
          ${emptyCell()} ${amtCell(g.expA)}
          ${emptyCell()} ${amtCell(g.totA)}
        </tr>`).join('')}
        <!-- 소계행 -->
        <tr style="background:#F5F5F5;font-weight:700">
          <td style="padding:3px 6px;border:1px solid #9E9E9E;text-align:center"></td>
          ${emptyCell()} ${amtCell(순공비_재료, true)}
          ${emptyCell()} ${amtCell(순공비_노무, true)}
          ${emptyCell()} ${amtCell(순공비_경비, true)}
          ${emptyCell()} ${amtCell(순공비_합계, true)}
        </tr>
      </tbody>
    </table>

    <!-- ② 공사비 내역서 본체 -->
    <table style="width:100%;border-collapse:collapse;font-size:10px;margin-top:8px">
      <thead>
        <tr style="background:#F5F5F5;text-align:center">
          <th colspan="2" style="padding:3px 6px;border:1px solid #9E9E9E;min-width:240px">항&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;목</th>
          <th style="padding:3px 6px;border:1px solid #9E9E9E;min-width:44px">수량</th>
          <th style="padding:3px 6px;border:1px solid #9E9E9E;min-width:36px">단위</th>
          <th style="padding:3px 6px;border:1px solid #9E9E9E;min-width:120px">단&nbsp;&nbsp;가</th>
          <th style="padding:3px 6px;border:1px solid #9E9E9E;min-width:130px">금&nbsp;&nbsp;액</th>
          <th style="padding:3px 6px;border:1px solid #9E9E9E;min-width:120px">비&nbsp;&nbsp;고</th>
        </tr>
      </thead>
      <tbody>

        <!-- 1. 재료비 -->
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700;text-align:center;width:22px">1.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700">재 료 비</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC"></td>
          ${amtCell(재료비, true)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888"></td>
        </tr>

        <!-- 2. 노무비 -->
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700;text-align:center">2.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700">노 무 비</td>
          <td colspan="4" style="border:1px solid #CFD8DC"></td>
          ${amtCell(노무비합계, true)}
          <td style="border:1px solid #CFD8DC"></td>
        </tr>
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">가.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">직접노무비</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC"></td>
          ${amtCell(직접노무비)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888"></td>
        </tr>
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">나.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">간접노무비</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">
            ${rateInput('간접노무비', 간접노무비율)}
          </td>
          ${amtCell(간접노무비)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">(직접노무비 x 요율)</td>
        </tr>

        <!-- 3. 경비 -->
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700;text-align:center">3.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700">경 비</td>
          <td colspan="4" style="border:1px solid #CFD8DC"></td>
          ${amtCell(경비합계, true)}
          <td style="border:1px solid #CFD8DC"></td>
        </tr>
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">가.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">기계경비</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC"></td>
          ${amtCell(기계경비)}
          <td style="border:1px solid #CFD8DC"></td>
        </tr>
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">나.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">품질관리비</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC"></td>
          ${amtCell(품질관리비)}
          <td style="border:1px solid #CFD8DC"></td>
        </tr>

        <!-- 보험료 그룹 -->
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">다.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">보험료</td>
          <td colspan="5" style="border:1px solid #CFD8DC"></td>
        </tr>
        ${[
          ['1)', '산재보험료',       산재율,  '산재보험료',        산재보험료,        '[(직접노무비 + 간접노무비) x 요율]', '제시된 요율 적용'],
          ['2)', '고용보험료',       고용율,  '고용보험료',        고용보험료,        '[(직접노무비 + 간접노무비) x 요율]', '제시된 요율 적용'],
          ['3)', '연금보험료',       연금율,  '연금보험료',        연금보험료,        '(직접노무비 x 요율)',               '제시된 요율 적용'],
          ['4)', '건강보험료',       건강율,  '건강보험료',        건강보험료,        '(직접노무비 x 요율)',               '제시된 요율 적용'],
          ['5)', '노인장기요양보험료', 노인율, '노인장기요양보험료', 노인장기요양보험료, '(건강보험료 x 요율)',               '제시된 요율 적용'],
        ].map(([no, nm, rt, key, amt, base, note]) => `
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#888">${no}</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:32px">${nm}</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">${rateInput(key, rt)}</td>
          ${amtCell(amt)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">${note}</td>
        </tr>`).join('')}

        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">라.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">건설근로자퇴직공제부금비</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">${rateInput('건설근로자퇴직공제', 퇴직율)}</td>
          ${amtCell(건설근로자퇴직공제)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">(직접노무비 x 요율)</td>
        </tr>
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">마.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">산업안전보건관리비</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">
            ${rateInput('산업안전보건관리비', 산안율)}
            <div style="font-size:8px;color:#90A4AE;margin-top:2px">기초액:
              <input type="number" value="${산안기초액}"
                style="width:64px;font-size:9px;border:1px solid #ddd;border-radius:3px;padding:1px 2px;text-align:right"
                onchange="updateCostRate('산업안전보건관리비_기초액',this.value);renderCostStatement()">
            </div>
          </td>
          ${amtCell(산업안전보건관리비)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">실적정산</td>
        </tr>
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">바.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">기타경비</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">${rateInput('기타경비', 기타경비율)}</td>
          ${amtCell(기타경비)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">[(재료비 + 직접노무비 + 간접노무비) x 요율]</td>
        </tr>
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">사.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">환경보전비</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">${rateInput('환경보전비', 환경율)}</td>
          ${amtCell(환경보전비)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">[(재료비 + 직접노무비 + 산출경비) x 요율]</td>
        </tr>
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">아.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">지급수수료</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC"></td>
          ${amtCell(지급수수료)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">총괄내역서 연동</td>
        </tr>

        <!-- 지급보증서 -->
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">자.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">지급보증서발급수수료</td>
          <td colspan="5" style="border:1px solid #CFD8DC"></td>
        </tr>
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#888">1)</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:32px">하도급대금</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">${rateInput('지급보증서_하도급', 하도급율, '0.001')}</td>
          ${amtCell(지급보증서_하도급)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">제시된 요율 적용</td>
        </tr>
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#888">2)</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:32px">건설기계대여대금</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">${rateInput('지급보증서_기계', 기계대여율, '0.001')}</td>
          ${amtCell(지급보증서_기계대여)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">제시된 요율 적용</td>
        </tr>

        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">차.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">안전관리비</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC"></td>
          ${amtCell(안전관리비)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">총괄내역서 연동</td>
        </tr>
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">카.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">자재관리비</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC"></td>
          ${amtCell(자재관리비)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">총괄내역서 연동</td>
        </tr>
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">타.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">지급임차료</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC"></td>
          ${amtCell(지급임차료)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">총괄내역서 연동</td>
        </tr>
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">파.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">공사이행보증수수료</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">
            ${rateInput('공사이행보증', 이행율, '0.0001')}
            <div style="font-size:8px;color:#90A4AE;margin-top:2px">기간:
              <input type="number" step="0.1" value="${이행기간}"
                style="width:36px;font-size:9px;border:1px solid #ddd;border-radius:3px;padding:1px 2px;text-align:right"
                onchange="updateCostRate('공사이행보증_기간',this.value);renderCostStatement()">년
            </div>
          </td>
          ${amtCell(공사이행보증)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">(직접공사비 x 요율 x 공사기간)</td>
        </tr>
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center;color:#666">하.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;padding-left:20px">폐기물처리비</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC"></td>
          ${amtCell(폐기물처리비)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">총괄내역서 연동</td>
        </tr>

        <!-- 순공사원가 -->
        <tr style="background:#E8EAF6;border-top:2px solid #3949AB">
          <td colspan="5" style="padding:4px 8px;border:1px solid #9E9E9E;font-weight:800;font-size:11px;color:#1A237E;text-align:right">순 공 사 원 가</td>
          <td style="padding:4px 8px;border:1px solid #9E9E9E;text-align:right;font-weight:800;font-size:12px;color:#1A237E">${f(순공사원가)}</td>
          <td style="border:1px solid #9E9E9E"></td>
        </tr>

        <!-- 4. 일반관리비 -->
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700;text-align:center">4.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700">일반관리비</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">${rateInput('일반관리비', 일반관리율)}</td>
          ${amtCell(일반관리비, true)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">[(재료비 + 노무비 + 경비) x 요율]</td>
        </tr>

        <!-- 5. 이윤 -->
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700;text-align:center">5.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700">이윤</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">${rateInput('이윤', 이윤율)}</td>
          ${amtCell(이윤, true)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">[(노무비 + 경비 + 일반관리비) x 요율]</td>
        </tr>

        <!-- 6. 시공도작성비 -->
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700;text-align:center">6.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700">시공도작성비</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">${rateInput('시공도작성비', 시공도율, '0.01')}</td>
          ${amtCell(시공도작성비, true)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">[(재료비+노무비+경비+일반관리비+이윤) x 요율 x 0.25]</td>
        </tr>

        <!-- 7. GIS -->
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700;text-align:center">7.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700">GIS구축 및 지하시설물도 작성</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC"></td>
          ${amtCell(GIS구축, true)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">총괄내역서 연동</td>
        </tr>

        <!-- 8. 비파괴 -->
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700;text-align:center">8.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700">열배관비파괴검사</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC"></td>
          ${amtCell(비파괴검사, true)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">총괄내역서 연동</td>
        </tr>

        <!-- 추가행 -->
        ${(p.costExtRows || []).map((r, i) => `
        <tr style="background:#FFFDE7">
          <td style="padding:2px 4px;border:1px solid #CFD8DC;text-align:center">
            <button onclick="delCostExtRow(${i})"
              style="background:#FEE2E2;border:none;border-radius:3px;width:16px;height:16px;
                cursor:pointer;font-size:9px;color:#DC2626;line-height:1">✕</button>
          </td>
          <td style="padding:2px 4px;border:1px solid #CFD8DC">
            <input type="text" value="${r.명칭||''}" placeholder="항목명"
              style="width:160px;font-size:10px;border:1px solid #ddd;border-radius:3px;padding:1px 4px"
              onchange="updateCostExtRow(${i},'명칭',this.value)">
          </td>
          <td style="padding:2px 4px;border:1px solid #CFD8DC;text-align:center">
            <input type="number" value="${r.수량||1}"
              style="width:36px;font-size:10px;border:1px solid #ddd;border-radius:3px;padding:1px 3px;text-align:center"
              onchange="updateCostExtRow(${i},'수량',this.value)">
          </td>
          <td style="padding:2px 4px;border:1px solid #CFD8DC;text-align:center">
            <input type="text" value="${r.단위||'식'}"
              style="width:28px;font-size:10px;border:1px solid #ddd;border-radius:3px;padding:1px 3px;text-align:center"
              onchange="updateCostExtRow(${i},'단위',this.value)">
          </td>
          <td style="padding:2px 4px;border:1px solid #CFD8DC"></td>
          <td style="padding:2px 4px;border:1px solid #CFD8DC;text-align:right">
            <input type="number" value="${r.금액||''}" placeholder="금액"
              style="width:110px;font-size:10px;border:1px solid #ddd;border-radius:3px;
                padding:1px 4px;text-align:right;color:#E65100;font-weight:600"
              onchange="updateCostExtRow(${i},'금액',this.value);renderCostStatement()">
          </td>
          <td style="padding:2px 4px;border:1px solid #CFD8DC">
            <input type="text" value="${r.비고||''}" placeholder="비고"
              style="width:100px;font-size:10px;border:1px solid #ddd;border-radius:3px;padding:1px 4px"
              onchange="updateCostExtRow(${i},'비고',this.value)">
          </td>
        </tr>`).join('')}

        <!-- 추가 버튼행 -->
        <tr>
          <td colspan="7" style="padding:3px 8px;border:1px solid #CFD8DC;background:#F9FBE7">
            <button onclick="addCostExtRow()"
              style="font-size:9px;padding:2px 10px;background:#F9A825;color:#fff;
                border:none;border-radius:4px;cursor:pointer">
              + 항목 추가
            </button>
          </td>
        </tr>

        <!-- 공사원가 -->
        <tr style="background:#FFF3E0;border-top:2px solid #FF6F00">
          <td colspan="5" style="padding:4px 8px;border:1px solid #9E9E9E;font-weight:800;font-size:11px;color:#E65100;text-align:right">공 사 원 가</td>
          <td style="padding:4px 8px;border:1px solid #9E9E9E;text-align:right;font-weight:800;font-size:12px;color:#E65100">${f(공사원가)}</td>
          <td style="border:1px solid #9E9E9E"></td>
        </tr>

        <!-- 공사손해보험료 -->
        <tr>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700;text-align:center">10.</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700">공사손해보험료</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">${rateInput('공사손해보험료', 손해보험율, '0.01')}</td>
          ${amtCell(공사손해보험료, true)}
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">제시된 요율 적용</td>
        </tr>

        <!-- 절사 -->
        <tr style="background:#FFF8E1">
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700;text-align:center;color:#F57F17">절사</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-weight:700;color:#F57F17">절사금액</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">1</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;text-align:center">식</td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC"></td>
          <td style="padding:2px 4px;border:1px solid #CFD8DC;text-align:right">
            <input type="number" value="${절사금액}" placeholder="절사금액"
              style="width:110px;font-size:10px;border:1px solid #FFE082;border-radius:3px;
                padding:1px 4px;text-align:right;color:#F57F17;font-weight:700;background:#FFFDE7"
              onchange="updateCostRate('절사금액',this.value);renderCostStatement()">
          </td>
          <td style="padding:2px 6px;border:1px solid #CFD8DC;font-size:9px;color:#888">직접 입력 (차감)</td>
        </tr>

        <!-- 총원가 -->
        <tr style="background:#E8EAF6;border-top:2px solid #1A237E">
          <td colspan="5" style="padding:5px 8px;border:1px solid #9E9E9E;font-weight:800;font-size:12px;color:#1A237E;text-align:right">총 원 가</td>
          <td style="padding:5px 8px;border:1px solid #9E9E9E;text-align:right;font-weight:800;font-size:13px;color:#1A237E">${f(총원가)}</td>
          <td style="border:1px solid #9E9E9E"></td>
        </tr>

      </tbody>
    </table>

    <div style="margin-top:6px;font-size:9px;color:var(--t3);text-align:right">
      * 총괄내역서 수정 시 자동 반영 | 요율 수정 후 자동 재계산
    </div>
  </div>`;
}

// ── 헬퍼: 요율 가져오기 ───────────────────────────────
function getRate(rates, def, key) {
  return rates[key] != null ? Number(rates[key]) : def[key].rate;
}

// ── 헬퍼: 섹션 헤더행 ────────────────────────────────
function sectionHeader(no, label) {
  return `<tr style="background:#E3F2FD">
    <td style="padding:4px 8px;border:1px solid #CFD8DC;font-weight:700;color:#1565C0;text-align:center">${no}</td>
    <td colspan="5" style="padding:4px 8px;border:1px solid #CFD8DC;font-weight:700;color:#1565C0">${label}</td>
    <td style="border:1px solid #CFD8DC"></td>
  </tr>`;
}

// ── 헬퍼: 일반 금액행 ────────────────────────────────
function normalRow(no, label, qty, unit, rate, amount, note) {
  return `<tr>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:center;color:var(--t3)">${no}</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;padding-left:20px">${label}</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:center">${qty}</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:center">${unit}</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:center;color:var(--t3)">-</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:right;font-weight:600;color:var(--ora)">${amount ? f(amount) : '-'}</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;font-size:9px;color:#888">${note}</td>
  </tr>`;
}

// ── 헬퍼: 비율 적용행 ────────────────────────────────
function rateRow(no, label, currentRate, baseLabel, amount, rateKey, rates, def, p) {
  return `<tr>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:center;color:var(--t3)">${no}</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;padding-left:20px">${label}</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:center">1</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:center">식</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:center">
      <input type="number" step="0.001" value="${currentRate}"
        style="width:60px;text-align:right;font-size:10px;border:1px solid #B0BEC5;border-radius:3px;padding:1px 3px"
        onchange="updateCostRate('${rateKey}', this.value);renderCostStatement()">%
      <div style="font-size:8px;color:#90A4AE;margin-top:1px">${baseLabel}</div>
    </td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:right;font-weight:600;color:var(--ora)">${amount ? f(amount) : '-'}</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;font-size:9px;color:#888">제비율 적용</td>
  </tr>`;
}

// ── 헬퍼: 비율+추가설명행 ────────────────────────────
function rateRowWithBase(no, label, currentRate, amount, rateKey, rates, def, p, baseDesc, extraHtml) {
  return `<tr>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:center;color:var(--t3)">${no}</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;padding-left:20px">${label}</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:center">1</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:center">식</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:center">
      <input type="number" step="0.001" value="${currentRate}"
        style="width:60px;text-align:right;font-size:10px;border:1px solid #B0BEC5;border-radius:3px;padding:1px 3px"
        onchange="updateCostRate('${rateKey}', this.value);renderCostStatement()">%
      <div style="font-size:8px;color:#90A4AE;margin-top:1px">${baseDesc}</div>
      ${extraHtml || ''}
    </td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:right;font-weight:600;color:var(--ora)">${amount ? f(amount) : '-'}</td>
    <td style="padding:3px 8px;border:1px solid #CFD8DC;font-size:9px;color:#888">제비율 적용</td>
  </tr>`;
}

// ── 헬퍼: 소계행 ─────────────────────────────────────
function subTotalRow(label, amount) {
  return `<tr style="background:#F5F5F5;font-weight:700">
    <td style="padding:4px 8px;border:1px solid #CFD8DC"></td>
    <td style="padding:4px 8px;border:1px solid #CFD8DC;color:#37474F">${label}</td>
    <td colspan="3" style="border:1px solid #CFD8DC"></td>
    <td style="padding:4px 8px;border:1px solid #CFD8DC;text-align:right;color:#37474F;font-size:11px">${f(amount)}</td>
    <td style="border:1px solid #CFD8DC"></td>
  </tr>`;
}

// ── 헬퍼: 대합계행 ───────────────────────────────────
function bigTotalRow(label, amount, bg, color, bold = false) {
  return `<tr style="background:${bg};border-top:2px solid ${color}">
    <td colspan="5" style="padding:6px 8px;border:1px solid #CFD8DC;font-weight:800;font-size:${bold?'12':'11'}px;color:${color};text-align:right">${label}</td>
    <td style="padding:6px 8px;border:1px solid #CFD8DC;text-align:right;font-weight:800;font-size:${bold?'13':'12'}px;color:${color}">${f(amount)}</td>
    <td style="border:1px solid #CFD8DC"></td>
  </tr>`;
}

// ── 추가행 렌더링 ─────────────────────────────────────
function renderExtRows(p) {
  if (!p.costExtRows || !p.costExtRows.length) return '';
  return p.costExtRows.map((r, i) => `
    <tr style="background:#FFFDE7">
      <td style="padding:3px 8px;border:1px solid #CFD8DC;text-align:center">
        <button onclick="delCostExtRow(${i})"
          style="background:#FEE2E2;border:none;border-radius:3px;width:18px;height:18px;cursor:pointer;font-size:10px;color:#DC2626;line-height:1">✕</button>
      </td>
      <td style="padding:3px 4px;border:1px solid #CFD8DC">
        <input type="text" value="${r.명칭 || ''}"
          style="width:180px;font-size:10px;border:1px solid #ddd;border-radius:3px;padding:2px 4px"
          placeholder="항목명 입력"
          onchange="updateCostExtRow(${i}, '명칭', this.value)">
      </td>
      <td style="padding:3px 4px;border:1px solid #CFD8DC;text-align:center">
        <input type="number" value="${r.수량 || 1}"
          style="width:44px;font-size:10px;border:1px solid #ddd;border-radius:3px;padding:2px 4px;text-align:center"
          onchange="updateCostExtRow(${i}, '수량', this.value)">
      </td>
      <td style="padding:3px 4px;border:1px solid #CFD8DC;text-align:center">
        <input type="text" value="${r.단위 || '식'}"
          style="width:36px;font-size:10px;border:1px solid #ddd;border-radius:3px;padding:2px 4px;text-align:center"
          onchange="updateCostExtRow(${i}, '단위', this.value)">
      </td>
      <td style="padding:3px 4px;border:1px solid #CFD8DC;text-align:center">-</td>
      <td style="padding:3px 4px;border:1px solid #CFD8DC;text-align:right">
        <input type="number" value="${r.금액 || ''}"
          style="width:110px;font-size:10px;border:1px solid #ddd;border-radius:3px;padding:2px 4px;text-align:right;color:var(--ora);font-weight:600"
          placeholder="금액 입력"
          onchange="updateCostExtRow(${i}, '금액', this.value);renderCostStatement()">
      </td>
      <td style="padding:3px 4px;border:1px solid #CFD8DC">
        <input type="text" value="${r.비고 || ''}"
          style="width:100px;font-size:10px;border:1px solid #ddd;border-radius:3px;padding:2px 4px"
          placeholder="비고"
          onchange="updateCostExtRow(${i}, '비고', this.value)">
      </td>
    </tr>`).join('');
}

// ── 추가행 조작 ───────────────────────────────────────
function addCostExtRow() {
  const p = G.designs.find(x => x.id === G.curDesignId); if (!p) return;
  if (!p.costExtRows) p.costExtRows = [];
  p.costExtRows.push({ 명칭: '', 수량: 1, 단위: '식', 금액: 0, 비고: '' });
  saveCostStatement(p);
  renderCostStatement();
}

function delCostExtRow(i) {
  const p = G.designs.find(x => x.id === G.curDesignId); if (!p) return;
  p.costExtRows.splice(i, 1);
  saveCostStatement(p);
  renderCostStatement();
}

function updateCostExtRow(i, field, val) {
  const p = G.designs.find(x => x.id === G.curDesignId); if (!p) return;
  if (!p.costExtRows) p.costExtRows = [];
  p.costExtRows[i][field] = field === '금액' || field === '수량' ? Number(val) || 0 : val;
  saveCostStatement(p);
}

// ── 요율 업데이트 ─────────────────────────────────────
function updateCostRate(key, val) {
  const p = G.designs.find(x => x.id === G.curDesignId); if (!p) return;
  if (!p.costRates) p.costRates = {};
  p.costRates[key] = Number(val) || 0;
  saveCostStatement(p);
}

// ── 서버 저장 ─────────────────────────────────────────
function saveCostStatement(p) {
  if (!p) return;
  A.put('/api/design/' + p.id, p).catch(e => console.warn('costStatement 저장 실패', e));
}

window.COST_STATEMENT_READY = true;
console.log('✅ cost_statement.js 로드 완료');