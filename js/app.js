/* — 용접개소 자동 산출 — */
function calcWeldCount(row) {
  const len  = Number(row.관로길이) || 0;
  const pipe = parseInt(String(row.관경||'').replace(/\D/g,'')) || 0;
  const type = (row.메인분기인입 || '메인').trim();
  if (!len || !pipe) return 0;

  function weldCalc(interval, BA) {
    const cnt = Math.round(len / interval * BA / 2) * 2;
    return (cnt < 4 && len > 0) ? 4 : cnt;
  }

  if (type === '메인')                    return weldCalc(12, 1.29);
  if (type === '분기' && pipe > 100)  return weldCalc(12, 1.82);
  if (type === '분기' && pipe <= 100) return weldCalc(6,  1.82);
  if (type === '인입' && pipe > 100)  return weldCalc(12, 1.82);
  if (type === '인입' && pipe <= 100) return weldCalc(6,  1.82);
  return 0;
}

/* == 외부 연동 도구 URL == */
const EXT_LINKS = {
  pipeRisk:   'https://naraees.web.app/heat-pipe-risk-assessment',  // 배관위험성평가
};

const EXT_TITLES = {
  pipeRisk:   '배관위험성평가',
};

function openExternal(key){
  const url = EXT_LINKS[key];
  if(!url){ toast('❌ 아직 연결된 주소가 없습니다'); return; }
  document.getElementById('ext-modal-title').textContent = EXT_TITLES[key] || '외부 도구';
  document.getElementById('ext-modal-frame').src = url;
  document.getElementById('ext-modal-box').classList.remove('ext-full');
  document.getElementById('ext-modal-full-btn').textContent = '⛶';
  openM('m-ext');
}

function closeExternal(){
  closeM('m-ext');
  document.getElementById('ext-modal-frame').src = 'about:blank';
}

function toggleExtFull(){
  const box = document.getElementById('ext-modal-box');
  const btn = document.getElementById('ext-modal-full-btn');
  const full = box.classList.toggle('ext-full');
  btn.textContent = full ? '⛶' : '⛶';
  btn.title = full ? '원래 크기' : '전체화면';
}

/* == 전역 상태 == */
let G = {
  designs:[], consts:[], archives:[], budget:{}, up:{}, vw:{}, kpi:{},
  curDesignId:null, curConstId:null, editConstId:null, editArchId:null,
  orderDesignId:null,
  calYear:new Date().getFullYear(),
  calMonth:new Date().getMonth(),
  budgetYear:new Date().getFullYear()
};

/* == API == */
const A = {
  async _fetch(method, url, body){
    try {
      const opt = { method, headers:{'Content-Type':'application/json'} };
      if(body) opt.body = JSON.stringify(body);
      const res = await fetch(url, opt);
      if(!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      return text ? JSON.parse(text) : null;
    } catch(e) {
      if(e instanceof TypeError || e.message.includes('fetch')){
        toast(`❌ 서버 연결 오류. server.py 실행을 확인하세요.`);
      } else {
        toast(`❌ 오류: ${e.message}`);
      }
      console.error('[API]', method, url, e);
      throw e;
    }
  },
  g:   (url)        => A._fetch('GET',    url),
  post:(url, body)  => A._fetch('POST',   url, body),
  put: (url, body)  => A._fetch('PUT',    url, body),
  del: (url)        => A._fetch('DELETE', url),
};

/* == 숫자 포맷 == */
const f  = n => Math.round(Number(n)||0).toLocaleString('ko-KR');
const fw = n => f(n) + '원';

/* == 토스트 == */
let _tt;
function toast(msg, dur=2800){
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.style.display = 'block';
  clearTimeout(_tt);
  _tt = setTimeout(()=>t.style.display='none', dur);
}

/* == 모달 == */
function openM(id){ document.getElementById(id).classList.add('open'); }
function closeM(id){ document.getElementById(id).classList.remove('open'); }

/* == 관련 법령 팝업 (공용) == */
function openLawModal(title, bodyHtml){
  const t = document.getElementById('law-modal-title');
  const b = document.getElementById('law-modal-body');
  if(t) t.textContent = title;
  if(b) b.innerHTML = bodyHtml;
  openM('m-law');
}

/* == 공사관리 탭별 "관련 법령" (법 / 시행령 / 시행규칙) 공용 모달 ==
   TAB_LAW_DB[tabId] = { law, decree, rule } — 각 항목은 HTML 문자열.
   값이 없으면 "관련 조문을 찾지 못했습니다" 안내만 표시된다. */
function _lawBlock(title, sub, body){
  return `<div style="font-size:13.5px;font-weight:700;color:var(--t1);margin-bottom:14px;line-height:1.6">
      ${title}${sub ? ` <span style="font-weight:500;color:var(--t2);font-size:12px">(${sub})</span>` : ''}
    </div>
    <div style="font-size:12px;line-height:1.9;color:var(--t2);text-align:justify;margin-bottom:20px">${body}</div>`;
}

const TAB_LAW_DB = {
  'mg-bojeung': {
    law: _lawBlock('「건설산업기본법」 제22조의 2', '공사대금지급의 보증 등', `
      <p style="margin-bottom:12px">① 수급인이 국가, 지방자치단체 또는 대통령령으로 정하는 공공기관 외의 자가 발주하는 공사를 도급받은 경우로서 수급인이 발주자에게 계약의 이행을 보증하는 때에는 발주자도 수급인에게 공사대금의 지급을 보증하거나 담보를 제공하여야 한다. 다만, 발주자는 공사대금 지급보증 또는 담보 제공을 하기 곤란한 경우에는 수급인이 그에 상응하는 보험 또는 공제에 가입할 수 있도록 계약의 이행 보증을 받은 날부터 30일 이내에 보험료 또는 공제료(이하 "보험료등"이라 한다)를 지급하여야 한다.</p>
      <p style="margin-bottom:12px">② 발주자 및 수급인은 소규모공사 등 대통령령으로 정하는 건설공사의 경우 제1항에 따른 계약이행의 보증이나 공사대금의 지급보증 등을 아니할 수 있다.</p>
      <p style="margin-bottom:12px">③ 발주자가 제1항에 따른 공사대금의 지급보증, 담보의 제공 또는 보험료등의 지급을 하지 아니한 때에는 수급인은 상당한 기간을 정하여 발주자에게 그 이행을 최고하고 공사의 시공을 중지할 수 있다. 발주자가 최고한 기간 내에 그 이행을 하지 아니한 때에는 수급인은 도급계약을 해지할 수 있다.</p>
      <p style="margin-bottom:12px">④ 제3항에 따라 수급인이 공사를 중지하거나 도급계약을 해지한 경우에는 발주자는 수급인에게 공사 중지나 도급계약의 해지에 따라 발생하는 손해배상을 청구하지 못한다.</p>
      <p style="margin-bottom:0">⑤ 제1항에 따른 공사대금의 지급보증 방법이나 절차 등에 관한 사항은 국토교통부령으로 정한다.</p>`),
    decree: _lawBlock('「건설산업기본법 시행령」 제26조의3', '공공기관의 범위', `
      <p style="margin-bottom:8px">법 제22조의2제1항 본문에서 "대통령령으로 정하는 공공기관"이란 다음 각 호의 기관을 말한다.</p>
      <p style="margin-bottom:4px">1. 「공공기관의 운영에 관한 법률」 제5조에 따른 공기업 및 준정부기관</p>
      <p style="margin-bottom:0">2. 「지방공기업법」 제49조 및 제76조에 따른 지방공사 및 지방공단</p>`)
      + _lawBlock('「건설산업기본법 시행령」 제26조의4', '공사대금지급의 보증 등의 예외가 되는 소규모공사 등의 범위', `
      <p style="margin-bottom:8px">법 제22조의2제2항에서 "소규모공사 등 대통령령으로 정하는 건설공사"란 다음 각 호의 어느 하나에 해당하는 건설공사를 말한다.</p>
      <p style="margin-bottom:4px">1. 공사 1건의 도급금액이 5천만원 미만인 소규모공사</p>
      <p style="margin-bottom:0">2. 공사기간이 3개월 이내인 단기공사</p>`),
    rule: null,
  },

  'mg-chakong': {
    law: _lawBlock('「건설산업기본법」 제40조제1항', '건설기술자의 배치 등', `
      <p style="margin-bottom:0">건설사업자는 건설공사의 시공관리, 그 밖에 기술상의 관리를 위하여 대통령령으로 정하는 바에 따라 해당 건설공사 현장에 건설기술인을 배치하여야 한다.</p>`)
      + _lawBlock('「건설기술 진흥법」 제66조', '건설공사의 환경관리', `
      <p style="margin-bottom:0">건설공사를 시행하는 자는 건설공사를 계획·설계 및 시공할 때 소음·진동·미세먼지·비산먼지 등 환경오염 저감, 폐기물 발생 억제 등 환경관리에 필요한 조치를 하여야 한다.</p>`)
      + _lawBlock('「건설기술 진흥법」 제101조의2', '가설구조물의 안전성 확인', `
      <p style="margin-bottom:0">높이 2미터 이상인 흙막이 지보공 등 대통령령으로 정하는 가설구조물을 사용하는 건설공사의 건설사업자는 관계 전문가의 확인을 받는 등 가설구조물의 구조적 안전성을 확인하여야 한다.</p>`),
    decree: _lawBlock('「건설산업기본법 시행령」 제35조제2항', '건설기술인 배치기준', `
      <p style="margin-bottom:0">공사예정금액 30억원 미만인 건설공사에는 해당 직무분야의 중급기술인 이상인 자를 현장에 배치하여야 한다.</p>`)
      + _lawBlock('「산업안전보건법 시행령」 제16조', '안전관리자의 선임 등 [별표3]', `
      <p style="margin-bottom:0">총 공사금액이 50억원 이상 120억원 미만(토목공사는 150억원 미만)인 건설공사에는 안전관리자를 1명 이상 두어야 한다.</p>`),
    rule: _lawBlock('「건설기술 진흥법 시행규칙」 제50조', '품질시험 및 검사의 실시 [별표5]', `
      <p style="margin-bottom:0">시행령 제89조제3항에 따라 품질시험계획을 수립해야 하는 건설공사로서 중급품질관리 대상 공사가 아닌 건설공사(초급 품질관리 대상공사)는 초급기술인 1명 이상을 배치하여야 한다.</p>`),
  },

  'mg-jaehae-contract': null, // 아래에서 채움
  'mg-jaehae-report':   null,

  'mg-radio': {
    law: _lawBlock('「원자력안전법」 제53조', '방사성동위원소·방사선발생장치 사용 등의 허가 등', `
      <p style="margin-bottom:12px">① 방사성동위원소 또는 방사선발생장치를 생산·판매·사용(소지·취급을 포함한다) 또는 이동사용하려는 자는 대통령령으로 정하는 바에 따라 원자력안전위원회의 허가를 받아야 한다.</p>
      <p style="margin-bottom:0">② 다만, 총리령으로 정하는 용도 또는 수량 이하의 밀봉된 방사성동위원소나 총리령으로 정하는 용도 또는 용량 이하의 방사선발생장치를 사용 또는 이동사용하려는 자는 대통령령으로 정하는 바에 따라 위원회에 신고하여야 한다.</p>
      <p style="margin-top:14px;font-size:11px;color:var(--t3)">※ 배관 용접부 방사선투과검사(RT)는 「비파괴검사기술의 진흥 및 관리에 관한 법률」에 따른 비파괴검사 중 방사선을 이용하는 검사로, 검사기관은 본 조에 따른 방사성동위원소·방사선발생장치 사용허가(또는 신고) 대상이다.</p>`),
    decree: null,
    rule: null,
  },

  'mg-surveyplan': {
    law: _lawBlock('「공간정보의 구축 및 관리 등에 관한 법률」 제17조', '공공측량의 실시 등', `
      <p style="margin-bottom:0">공공측량시행자가 공공측량을 하려는 경우에는 공공측량 작업계획서를 미리 국토지리정보원장에게 제출하여야 하며, 작업계획서를 변경한 경우에도 또한 같다.</p>`),
    decree: null,
    rule: _lawBlock('「공간정보의 구축 및 관리 등에 관한 법률 시행규칙」 제21조', '공공측량 작업계획서의 제출', `
      <p style="margin-bottom:0">공공측량 작업계획서의 작성기준과 제출 절차 등에 필요한 사항을 정하고 있으며, 세부 작성기준은 국토지리정보원장이 정하여 고시한다.</p>`),
  },

  'mg-subcontract': {
    law: _lawBlock('「건설산업기본법」 제29조', '건설공사의 하도급 제한', `
      <p style="margin-bottom:12px">① 건설사업자는 도급받은 건설공사의 전부 또는 대통령령으로 정하는 주요 부분의 대부분을 다른 건설사업자에게 하도급할 수 없다.</p>
      <p style="margin-bottom:0">② 수급인은 도급받은 전문공사를 다시 하도급할 수 없으며, 하수급인은 하도급받은 건설공사를 다른 사람에게 다시 하도급할 수 없다.</p>`)
      + _lawBlock('「건설산업기본법」 제34조', '하도급대금의 지급 등', `
      <p style="margin-bottom:0">수급인은 하도급계약을 체결할 때 하수급인에게 하도급대금의 지급을 보증하는 보증서를 교부하여야 하며, 발주자는 일정한 경우 시공분에 해당하는 하도급대금을 하수급인에게 직접 지급할 수 있다.</p>`),
    decree: null,
    rule: _lawBlock('「건설산업기본법 시행규칙」 제28조', '하도급대금지급보증서 교부 등', `
      <p style="margin-bottom:0">법 제34조제2항에 따라 수급인이 하수급인에게 교부하여야 하는 하도급대금지급보증서의 보증금액은 공사기간과 기성부분 대가 지급주기에 따라 정해지며, 공사기간이 4개월 이하인 경우에는 하도급금액에서 선급금을 제외한 금액을 보증금액으로 한다.</p>`),
  },

  'mg-riskeval-initial': null, // 아래에서 채움
  'mg-riskeval':          null,

  'mg-inspect-before': null, // 아래에서 채움
  'mg-compinspect':     null,

  'mg-roadreview': null, // 아래에서 채움
  'mg-occupancy':  null,

  'mg-trafficplan': {
    law: _lawBlock('「도로교통법」 제69조', '도로공사의 신고 및 안전조치 등', `
      <p style="margin-bottom:12px">① 도로관리청 또는 도로관리청 외의 자로서 도로에서 공사 등을 하려는 자(공사시행자)는 공사를 시행하기 전에 그 일시, 공사구간, 공사기간 및 시행방법, 그 밖에 필요한 사항을 관할경찰서장에게 신고하여야 한다.</p>
      <p style="margin-bottom:0">② 공사시행자는 공사기간 중 그 공사구간을 통행하는 보행자 및 차마의 안전을 위하여 필요한 안전시설을 설치하는 등 필요한 조치를 하여야 한다.</p>`),
    decree: null,
    rule: null,
  },

  'mg-safetycost': null, // 아래에서 채움

  'mg-acqtax': {
    law: _lawBlock('「지방세법」 제7조', '납세의무자 등', `
      <p style="margin-bottom:0">취득세는 부동산, 차량, 기계장비, 항공기, 선박, 입목, 광업권, 어업권, 양식업권, 골프회원권, 승마회원권, 콘도미니엄 회원권, 종합체육시설 이용회원권 또는 요트회원권을 취득한 자에게 부과한다.</p>`)
      + _lawBlock('「지방세법」 제20조', '신고 및 납부', `
      <p style="margin-bottom:0">취득세 과세물건을 취득한 자는 그 취득한 날부터 60일 이내에 과세표준에 세율을 적용하여 산출한 세액을 신고하고 납부하여야 한다.</p>`),
    decree: null,
    rule: null,
  },
};

// 재해예방기술지도 — 계약(mg-jaehae-contract) / 보고서관리(mg-jaehae-report) 동일 법령
TAB_LAW_DB['mg-jaehae-contract'] = TAB_LAW_DB['mg-jaehae-report'] = {
  law: _lawBlock('「산업안전보건법」 제73조', '건설공사의 산업재해 예방 지도', `
    <p style="margin-bottom:12px">① 대통령령으로 정하는 건설공사의 건설공사발주자 또는 건설공사도급인(건설공사발주자로부터 건설공사를 최초로 도급받은 수급인은 제외한다)은 해당 건설공사를 착공하려는 경우 제74조에 따라 지정받은 전문기관(건설재해예방전문지도기관)과 건설 산업재해 예방을 위한 지도계약을 체결하여야 한다.</p>
    <p style="margin-bottom:0">② 건설재해예방전문지도기관은 건설공사도급인에게 산업재해 예방을 위한 지도를 실시하여야 하고, 건설공사도급인은 그 지도에 따라 적절한 조치를 하여야 한다.</p>`),
  decree: _lawBlock('「산업안전보건법 시행령」 제59조', '건설재해예방전문지도기관의 지도대상 건설공사 등', `
    <p style="margin-bottom:0">기술지도계약의 대상이 되는 건설공사는 공사금액 1억원 이상 120억원 미만(「건축법」 제11조에 따른 건축허가의 대상이 되는 공사를 포함)인 공사로 한다.</p>`),
  rule: null,
};

// 위험성평가 — 최초(mg-riskeval-initial) / 정기(mg-riskeval) 동일 법령
TAB_LAW_DB['mg-riskeval-initial'] = TAB_LAW_DB['mg-riskeval'] = {
  law: _lawBlock('「산업안전보건법」 제36조', '위험성평가의 실시', `
    <p style="margin-bottom:12px">① 사업주는 건설물, 기계·기구·설비, 원재료, 가스, 증기, 분진 등에 의하거나 작업행동, 그 밖에 업무에 기인하는 유해·위험 요인을 찾아내어 부상 및 질병으로 이어질 수 있는 위험성의 크기가 허용 가능한 범위인지를 평가하여야 하고, 그 결과에 따라 이 법과 이 법에 따른 명령에 따른 조치를 하여야 하며, 근로자에 대한 위험 또는 건강장해를 방지하기 위하여 필요한 경우에는 추가적인 조치를 하여야 한다.</p>
    <p style="margin-bottom:0">③ 위험성평가의 방법, 절차, 시기, 그 밖에 필요한 사항은 고용노동부령으로 정한다.</p>`),
  decree: null,
  rule: _lawBlock('「산업안전보건법 시행규칙」', '위험성평가 실시내용 및 결과의 기록·보존', `
    <p style="margin-bottom:0">위험성평가 실시 내용 및 결과를 기록·보존하도록 하고 있으며, 구체적인 방법·절차는 고용노동부 고시 「사업장 위험성평가에 관한 지침」에 따른다.</p>`),
};

// 사용전검사 — 최초(mg-inspect-before) / 완료보고(mg-compinspect) 동일 법령
TAB_LAW_DB['mg-inspect-before'] = TAB_LAW_DB['mg-compinspect'] = {
  law: _lawBlock('「집단에너지사업법」 제23조', '사용전검사', `
    <p style="margin-bottom:12px">① 사업자는 공급시설을 설치하거나 변경한 경우에는 주무관청의 사용전검사를 받아야 하며, 검사에 합격한 후가 아니면 그 시설을 사용할 수 없다.</p>
    <p style="margin-bottom:0">③ 사업자는 사용전검사를 받은 공급시설에 대하여 대통령령으로 정하는 바에 따라 정기적으로 검사(정기검사)를 받아야 한다.</p>`),
  decree: null,
  rule: null,
};

// 도로점용/도로관리심의 — 동일 법령
TAB_LAW_DB['mg-roadreview'] = TAB_LAW_DB['mg-occupancy'] = {
  law: _lawBlock('「도로법」 제61조', '도로의 점용 허가', `
    <p style="margin-bottom:12px">① 공작물·물건, 그 밖의 시설을 신설·개축·변경 또는 제거하거나 그 밖의 사유로 도로(도로구역을 포함한다)를 점용하려는 자는 도로관리청의 허가를 받아야 한다.</p>
    <p style="margin-bottom:0">② 도로점용허가를 받은 자가 도로의 굴착 등 형질 변경이 수반되는 공사를 마친 때에는 국토교통부령으로 정하는 바에 따라 도로관리청의 확인을 받아야 한다.</p>
    <p style="margin-top:14px;font-size:11px;color:var(--t3)">※ 도로굴착을 수반하는 점용의 경우 도로점용허가 신청 전 도로관리청의 도로관리심의회 심의(조정)를 거쳐야 한다.</p>`),
  decree: null,
  rule: null,
};

// 산업안전보건관리비
TAB_LAW_DB['mg-safetycost'] = {
  law: _lawBlock('「산업안전보건법」 제72조', '건설공사 등의 산업안전보건관리비 계상 등', `
    <p style="margin-bottom:0">건설공사발주자가 도급계약을 체결하거나 건설공사의 시공을 주도하여 총괄·관리하는 자(건설공사발주자로부터 건설공사를 최초로 도급받은 수급인은 제외)는 건설공사 사업계획을 수립할 때 고용노동부장관이 정하여 고시하는 바에 따라 산업재해 예방을 위하여 사용하는 비용(산업안전보건관리비)을 도급금액 또는 사업비에 계상하여야 한다.</p>`),
  decree: _lawBlock('「산업안전보건법 시행령」 제59조·제60조', '산업안전보건관리비 계상 대상 등', `
    <p style="margin-bottom:0">산업안전보건관리비 계상 대상 공사는 총공사금액 2천만원 이상인 건설공사로 하며, 단가계약에 의한 공사는 총계약금액을 기준으로 적용한다.</p>`),
  rule: _lawBlock('「산업안전보건법 시행규칙」 제89조', '산업안전보건관리비 계상 및 사용기준', `
    <p style="margin-bottom:0">세부 계상 요율 및 사용 기준은 고용노동부 고시 「건설업 산업안전보건관리비 계상 및 사용기준」에 따른다.</p>`),
};

const _LAW_NONE_HTML = `<div style="font-size:12px;line-height:1.8;color:var(--t3);text-align:center;padding:24px 0">관련 조문을 찾지 못했습니다.</div>`;
let _tabLawCurrent = {};

function openTabLawModal(tabId){
  const db = TAB_LAW_DB[tabId] || {};
  _tabLawCurrent = {
    law:    db.law    || _LAW_NONE_HTML,
    decree: db.decree || _LAW_NONE_HTML,
    rule:   db.rule   || _LAW_NONE_HTML,
  };
  const html = `
    <div style="display:flex;gap:6px;margin-bottom:16px" id="tab-law-tabs">
      <button class="btn-lawgray on" data-t="law"    onclick="switchTabLawTab('law')">법</button>
      <button class="btn-lawgray"    data-t="decree" onclick="switchTabLawTab('decree')">시행령</button>
      <button class="btn-lawgray"    data-t="rule"   onclick="switchTabLawTab('rule')">시행규칙</button>
    </div>
    <div id="tab-law-body">${_tabLawCurrent.law}</div>`;
  openLawModal('관련 법령', html);
}

function switchTabLawTab(type){
  const body = document.getElementById('tab-law-body');
  if(body) body.innerHTML = _tabLawCurrent[type] || '';
  document.querySelectorAll('#tab-law-tabs .btn-lawgray').forEach(b=>{
    b.classList.toggle('on', b.dataset.t === type);
  });
}

/* == 초기화 == */
async function init(){
  try{
    const [d,c,ar,b,u,v,k] = await Promise.all([
      A.g('/api/design'), A.g('/api/construction'), A.g('/api/completed'),
      A.g('/api/budget'), A.g('/api/unit-price'), A.g('/api/vworld-config'), A.g('/api/kpi')
    ]);
    Object.assign(G, {designs:d, consts:c, archives:ar, budget:b, up:u, vw:v, kpi:k});
    renderAll();
  } catch(e) {
    toast('서버 연결 오류. server.py 실행을 확인하세요.');
  }
}

function renderAll(){
  renderKpi();
  renderDash();
  renderDesignTable();
  renderConstTable();
  renderArchiveTable();
  renderBudget();
}

/* == 시계 == */
function tick(){
  const n = new Date();
  const days = ['일','월','화','수','목','금','토'];
  document.getElementById('clock-btn').textContent =
    `${n.getFullYear()}.${String(n.getMonth()+1).padStart(2,'0')}.${String(n.getDate()).padStart(2,'0')} ` +
    `(${days[n.getDay()]}) ` +
    `${String(n.getHours()).padStart(2,'0')}:${String(n.getMinutes()).padStart(2,'0')}:${String(n.getSeconds()).padStart(2,'0')}`;
}
tick();
setInterval(tick, 1000);

/* == 네비게이션 == */
function navigate(page){
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.ni').forEach(n=>n.classList.remove('on'));
  document.getElementById('page-'+page)?.classList.add('active');
  const ni = document.querySelector(`.ni[data-page="${page}"]`)
           || document.querySelector('.ni[data-page="const"]');
  if(ni) ni.classList.add('on');
}

document.querySelectorAll('.ni[data-page]').forEach(n=>n.addEventListener('click',()=>{
  const p = n.dataset.page;
  if(p === 'design') showSub('design','design-list');
  navigate(p);
}));

function showSub(page, subId){
  document.querySelectorAll(`#page-${page} .subpage`).forEach(s=>s.classList.remove('active'));
  document.getElementById(subId)?.classList.add('active');
}

/* == 탭 == */
document.addEventListener('click', e => {
  const btn = e.target.closest('.tab-bar .tab-btn');
  if(!btn || !btn.dataset.tab) return;
  const bar   = btn.closest('.tab-bar');
  const tabId = btn.dataset.tab;
  bar.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('on'));
  btn.classList.add('on');
  const parent = bar.parentElement;
  if(!parent) return;
  Array.from(parent.children).forEach(child=>{
    if(child.classList.contains('tab-content')){
      child.classList.toggle('on', child.id === tabId);
    }
  });
  onTabChange(tabId, bar);
});

function onTabChange(tabId, bar){
  const subkeys = {
    'cst-토공':'토공합계','cst-포장':'포장합계','cst-구조물':'구조물합계',
    'cst-가설':'가설합계','cst-배관':'배관합계','cst-부대공':'부대공합계',
    'cst-관리비':'관리비합계','cst-자재':'자재집계표','cst-비파괴':'비파괴',
    'cst-자재단위량':'자재단위량',
    'cst-기초단위량':'기초단위량','cst-산출단위량':'산출단위량',
  };

  // ✅ 예산 탭 추가
  if(tabId === 'budget-inv'){
    renderBudgetType('투자예산','inv');
    return;
  }
  if(tabId === 'budget-op'){
    renderBudgetType('운영예산','op');
    return;
  }
  if(tabId === 'budget-review'){
    renderReviewBudget();
    return;
  }

  if(tabId === 'calc-tab-qty'){
    if(typeof renderQtyRows === 'function') renderQtyRows();
  } else if(tabId === 'calc-tab-common'){
    if(typeof renderCommonTable === 'function') renderCommonTable();
  } else if(tabId === 'calc-tab-result'){
    if(typeof initSummaryOnLoad === 'function') initSummaryOnLoad();
  } else if(tabId === 'calc-tab-calc'){
    const subBar = document.getElementById('calc-subtab-bar');
    if(subBar){
      let onBtn = subBar.querySelector('.tab-btn.on');
      if(!onBtn){
        onBtn = subBar.querySelector('.tab-btn');
        if(onBtn){
          onBtn.classList.add('on');
          const firstId = onBtn.dataset.tab;
          const calcContent = document.getElementById('calc-tab-calc');
          if(calcContent){
            Array.from(calcContent.children).forEach(c=>{
              if(c.classList.contains('tab-content')){
                c.classList.toggle('on', c.id === firstId);
              }
            });
          }
        }
      }
      if(onBtn){
        const firstKey = subkeys[onBtn.dataset.tab] || '토공합계';
        if(firstKey === '토공합계'){
          const p = G.designs.find(x=>x.id === G.curDesignId);
          if(p) renderEarthCalc(p.qtyRows || []);
        } else {
          renderCalcSubTab(firstKey);
        }
      }
    }
  } else if(tabId === 'cst-토공'){
    const p = G.designs.find(x=>x.id === G.curDesignId);
    if(p) renderEarthCalc(p.qtyRows || []);
  } else if(tabId === 'cst-단량'){
    renderUnitTable();
  } else if(tabId === 'cst-기초단위량'){
    renderUnitBase_Tab();
  } else if(tabId === 'cst-산출단위량'){
    renderUnitCalc_Tab();
  } else if(tabId === 'cst-포장'){
    renderPavementCalc();
  } else if(tabId === 'cst-구조물'){
    renderStructureCalc();
  } else if(tabId === 'cst-가설'){
    renderTemporaryCalc();
  } else if(tabId === 'cst-배관'){
    renderPipingCalc();
  } else if(tabId === 'cst-부대공'){
    renderSubsidiaryCalc();
  } else if(tabId === 'cst-관리비'){
    renderManagementCalc();
  } else if(tabId === 'cst-자재'){
    renderMaterialSummaryCalc();
  } else if(tabId === 'cst-비파괴'){
    renderNdtCalc();
  } else if(tabId === 'cst-자재단위량'){
    renderUnitMaterial();
  } else if(subkeys[tabId]){
    renderCalcSubTab(subkeys[tabId]);
  } else if(tabId.startsWith('mg-')){
    if(typeof renderMgTab === 'function') renderMgTab(tabId);
  }
}

// unitMaterial.js 로드 확인
if(typeof renderUnitMaterial === 'undefined'){
  const _umScript = document.createElement('script');
  _umScript.src = 'unitMaterial.js';
  document.head.appendChild(_umScript);
}

function applySummaryQtyFromCalc() {
  const p = G.designs.find(x => x.id === G.curDesignId);
  if (!p || !p.summaryRows || !p.summaryRows.length) {
    toast('❌ 내역서 행이 없습니다'); return;
  }
  const qtyMap = buildQtyCodeMap();
  let updated = 0;
  let notFound = [];

  p.summaryRows.forEach((r, i) => {
    const code = String(r.분류코드 || '').trim();
    if (!code) return;
    if (qtyMap[code] !== undefined) {
      p.summaryRows[i].수량 = qtyMap[code];  // 0이어도 덮어쓰기
      updated++;
    } else {
      notFound.push(code);
    }
  });

  saveSummaryToLocal(p);
  A.put('/api/design/' + p.id, p).catch(e => console.warn('저장 실패', e));
  renderSummaryTable();
  let msg = `✅ ${updated}개 항목 수량 업데이트 완료`;
  if (notFound.length) {
    msg += `\n⚠ 미매칭 코드 ${notFound.length}개: ${notFound.slice(0,5).join(', ')}${notFound.length>5?'...':''}`;
    console.warn('미매칭 분류코드:', notFound);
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
  toast(`매칭 ${matched.length}개 / 미매칭 ${unmatched.length}개 (콘솔 F12 확인)`);
}

/* == 시작 == */
G.calYear=new Date().getFullYear();
G.calMonth=new Date().getMonth();
init();