/* ══════════════════════════════════════════
   단가 설정 (UnitPrice)
══════════════════════════════════════════ */
function openUPModal(){
  ensureUPStructure();
  renderUPProjectCards('standard');renderUPProjectCards('labor');
  renderUPProjectCards('material');renderUPProjectCards('quoteMaterial');
  renderUPProjectCards('extraExpense');renderUPProjectCards('mprice');
  renderUPRatio();
  openM('m-up');
}

async function saveUP(){
  ensureUPStructure(); ensureRatioStructure();
  await A.put('/api/unit-price', G.up);
  closeM('m-up');
  toast('단가 저장 완료');
}

function ensureUPStructure(){
  if(!G.up) G.up={};
  if(!G.up.노임단가List)    G.up.노임단가List=[];
  if(!G.up.자재단가List)    G.up.자재단가List=[];
  if(!G.up.표준품셈List)    G.up.표준품셈List=[];
  if(!G.up.견적자재List)    G.up.견적자재List=[];
  if(!G.up.별도경비List)    G.up.별도경비List=[];
  if(!G.up.제비율)          G.up.제비율={};
  if(!G.up.제비율Notes)     G.up.제비율Notes={};
  if(!Array.isArray(G.up.laborProjects))    G.up.laborProjects=[];
  if(!Array.isArray(G.up.materialProjects)) G.up.materialProjects=[];
  if(!Array.isArray(G.up.standardProjects)) G.up.standardProjects=[];
  if(!Array.isArray(G.up.quoteMaterialProjects)) G.up.quoteMaterialProjects=[];
  if(!Array.isArray(G.up.extraExpenseProjects))  G.up.extraExpenseProjects=[];
  if(!Array.isArray(G.up.mpriceProjects))   G.up.mpriceProjects=[];
  if(G.up.노임단가 && typeof G.up.노임단가==='object' && !Array.isArray(G.up.노임단가) && !G.up.노임단가List.length){
    G.up.노임단가List = Object.entries(G.up.노임단가).map(([k,v],i)=>({
      code:'L'+String(i+1).padStart(3,'0'), name:k, spec:'', price:v, note:''
    }));
  }
  if(G.up.관종별단가 && typeof G.up.관종별단가==='object' && !G.up.자재단가List.length){
    G.up.자재단가List = Object.entries(G.up.관종별단가).map(([k,v],i)=>({
      code:'M'+String(i+1).padStart(3,'0'), name:'강관', spec:k, price:v.재료비||0, note:'원/m'
    }));
    if(G.up.부속품단가 && typeof G.up.부속품단가==='object'){
      const offset = G.up.자재단가List.length;
      Object.entries(G.up.부속품단가).forEach(([k,v],i)=>{
        G.up.자재단가List.push({code:'M'+String(offset+i+1).padStart(3,'0'),name:k,spec:'',price:v,note:''});
      });
    }
  }
}

const UP_TAB_MAP = {
  labor:    {listKey:'노임단가List', unit:'원/일'},
  material: {listKey:'자재단가List', unit:'원'},
  standard: {listKey:'표준품셈List', unit:'원'},
  quoteMaterial: {listKey:'견적자재List', unit:'원'},
  extraExpense:  {listKey:'별도경비List', unit:'원'},
  mprice:   {listKey:'mpriceList',   unit:'원/m'},
};
const UP_TAB_LABEL    = {labor:'노임단가', material:'물가정보', standard:'단가산출근거', quoteMaterial:'견적자재', extraExpense:'별도경비'};
const UP_PROJECT_KEY  = {
  labor:'laborProjects',
  material:'materialProjects',
  standard:'standardProjects',
  quoteMaterial:'quoteMaterialProjects',
  extraExpense:'extraExpenseProjects',
  mprice:'mpriceProjects'
};
const UP_PROJECT_LABEL= {labor:'노임단가', material:'물가정보', standard:'단가산출근거', quoteMaterial:'견적자재', extraExpense:'별도경비', mprice:'M당단가'};
const _selectedUPProject = {labor:null, material:null, standard:null, quoteMaterial:null, extraExpense:null, mprice:null};

const UP_UNIT_TABS = new Set(['material','quoteMaterial','extraExpense']);

function renderUPTable(tab){
  const cfg  = UP_TAB_MAP[tab];
  const list = G.up[cfg.listKey]||[];
  const tbody= document.getElementById('up-'+tab+'-body'); if(!tbody) return;
  if(UP_UNIT_TABS.has(tab)){
  if(!list.length){
    tbody.innerHTML=`<tr><td colspan="7" style="text-align:center;padding:20px;color:var(--t3)">항목 추가 버튼으로 단가를 등록하세요</td></tr>`;
    return;
  }
  tbody.innerHTML = list.map((row,i)=>`
    <tr class="up-tr">
      <td><input class="up-input code" placeholder="코드번호" value="${row.code||''}" 
        onchange="upUPField('${tab}',${i},'code',this.value)"></td>
      <td><input class="up-input" placeholder="명칭" value="${row.name||''}" 
        onchange="upUPField('${tab}',${i},'name',this.value)"></td>
      <td><input class="up-input" placeholder="규격" value="${row.spec||''}" 
        onchange="upUPField('${tab}',${i},'spec',this.value)"></td>
      <td style="width:60px"><input class="up-input" placeholder="단위" value="${row.unit||''}" 
        onchange="upUPField('${tab}',${i},'unit',this.value)" 
        style="text-align:center"></td>
      <td><input class="up-input right" type="number" placeholder="0" value="${row.price||''}" 
        onchange="upUPField('${tab}',${i},'price',this.value)"></td>
      <td><input class="up-input" placeholder="비고" value="${row.note||''}" 
        onchange="upUPField('${tab}',${i},'note',this.value)"></td>
      <td><button class="btn-icon" style="color:var(--red)" onclick="delUPRow('${tab}',${i})">
        <i class="ico"><svg viewBox="0 0 24 24">
          <polyline points="3 6 5 6 21 6"/>
          <path d="M19 6l-1 14H6L5 6"/>
          <path d="M10 11v6M14 11v6"/>
          <path d="M9 6V4h6v2"/>
        </svg></i>
      </button></td>
    </tr>`).join('');
  return;
}

// ✅ 노임단가 - 기존 구조 유지
if(!list.length){
  tbody.innerHTML=`<tr><td colspan="6" style="text-align:center;padding:20px;color:var(--t3)">항목 추가 버튼으로 단가를 등록하세요</td></tr>`;
  return;
}
tbody.innerHTML = list.map((row,i)=>`
  <tr class="up-tr">
    <td><input class="up-input code" placeholder="코드" value="${row.code||''}" 
      onchange="upUPField('${tab}',${i},'code',this.value)"></td>
    <td><input class="up-input" placeholder="명칭" value="${row.name||''}" 
      onchange="upUPField('${tab}',${i},'name',this.value)"></td>
    <td><input class="up-input" placeholder="규격" value="${row.spec||''}" 
      onchange="upUPField('${tab}',${i},'spec',this.value)"></td>
    <td><input class="up-input right" type="number" placeholder="0" value="${row.price||''}" 
      onchange="upUPField('${tab}',${i},'price',this.value)"></td>
    <td><input class="up-input" placeholder="비고" value="${row.note||''}" 
      onchange="upUPField('${tab}',${i},'note',this.value)"></td>
    <td><button class="btn-icon" style="color:var(--red)" onclick="delUPRow('${tab}',${i})">
      <i class="ico"><svg viewBox="0 0 24 24">
        <polyline points="3 6 5 6 21 6"/>
        <path d="M19 6l-1 14H6L5 6"/>
        <path d="M10 11v6M14 11v6"/>
        <path d="M9 6V4h6v2"/>
      </svg></i>
    </button></td>
  </tr>`).join('');
}

function upUPField(tab, idx, field, val){
  ensureUPStructure();
  const id = _selectedUPProject[tab];
  if(id){
    const proj = (G.up[UP_PROJECT_KEY[tab]]||[]).find(p=>p.id===id);
    if(proj && proj.items && proj.items[idx]){
      proj.items[idx][field] = field==='price' ? (Number(val)||0) : val;
      G.up[UP_TAB_MAP[tab].listKey] = proj.items;
      return;
    }
  }
  const list = G.up[UP_TAB_MAP[tab].listKey];
  if(!list||!list[idx]) return;
  list[idx][field] = field==='price' ? (Number(val)||0) : val;
}

/* ── 제비율 ── */
const RATIO_DEFAULT_KEYS = [
  {key:'간접노무비율',         default:15,    note:'직접노무비 대비'},
  {key:'산재보험료율',         default:3.4,   note:'노무비 대비'},
  {key:'고용보험료율',         default:0.9,   note:'노무비 대비'},
  {key:'국민건강보험료율',     default:3.43,  note:'노무비 대비'},
  {key:'국민연금보험료율',     default:4.5,   note:'노무비 대비'},
  {key:'퇴직공제부금비율',     default:2.1,   note:'노무비 대비'},
  {key:'기타경비율',           default:6,     note:'재료비+노무비 대비'},
  {key:'산업안전보건관리비율', default:2.35,  note:'직접공사비 대비'},
  {key:'일반관리비율',         default:6,     note:'직접공사비 대비'},
  {key:'이윤율',               default:15,    note:'직접공사비+일반관리비 대비'},
];

function ensureRatioStructure(){
  if(!G.up) G.up={};
  if(!G.up.제비율List)    G.up.제비율List=[];
  if(!G.up.제비율Applied) G.up.제비율Applied='';
  if(!G.up.제비율List.length && G.up.제비율 && Object.keys(G.up.제비율).length){
    const migrated={
      id:'ratio_default', name:'기본 제비율', desc:'기존 설정에서 자동 변환',
      ratio:{...G.up.제비율}, notes:{...(G.up.제비율Notes||{})}
    };
    G.up.제비율List.push(migrated);
    G.up.제비율Applied='ratio_default';
  }
}

function renderUPRatio(){
  ensureRatioStructure();
  const list    = G.up.제비율List||[];
  const applied = G.up.제비율Applied||'';
  const cardEl  = document.getElementById('ratio-card-list');
  const infoEl  = document.getElementById('ratio-applied-info');
  const nameEl  = document.getElementById('ratio-applied-name');
  if(!list.length){
    cardEl.innerHTML=`<div style="grid-column:1/-1;text-align:center;padding:24px;color:var(--t3);font-size:11px">제비율이 없습니다. 새 제비율 생성 버튼을 눌러 추가하세요.</div>`;
  } else {
    cardEl.innerHTML = list.map(r=>`
      <div class="ratio-card ${applied===r.id?'active':''}" onclick="selectRatio('${r.id}')">
        ${applied===r.id?'<div class="ratio-card-badge">적용중</div>':''}
        <div class="ratio-card-name">${r.name}</div>
        <div class="ratio-card-desc">${r.desc||'설명 없음'}</div>
        <div style="font-size:9px;color:var(--t4);margin-top:6px">${Object.keys(r.ratio||{}).length}개 항목</div>
      </div>`).join('');
  }
  const appliedRatio = list.find(r=>r.id===applied);
  if(appliedRatio && infoEl && nameEl){ infoEl.style.display='block'; nameEl.textContent=appliedRatio.name; }
  else if(infoEl){ infoEl.style.display='none'; }
  document.getElementById('ratio-detail-wrap').style.display='none';
  document.getElementById('up-ratio-body').innerHTML='';
}

let _selectedRatioId = null;

function selectRatio(id){
  _selectedRatioId = id; ensureRatioStructure();
  const list  = G.up.제비율List||[];
  const ratio = list.find(r=>r.id===id); if(!ratio) return;
  const wrap  = document.getElementById('ratio-detail-wrap');
  const title = document.getElementById('ratio-detail-title');
  const tbody = document.getElementById('up-ratio-body');
  if(!wrap||!title||!tbody) return;
  wrap.style.display='block';
  title.textContent = ratio.name+(ratio.desc?` — ${ratio.desc}`:'');
  const ratioData = ratio.ratio||{};
  const notesData = ratio.notes||{};
  tbody.innerHTML = RATIO_DEFAULT_KEYS.map(({key,default:def,note})=>{
    const val = ratioData[key]!==undefined ? (ratioData[key]*100) : def;
    return `<tr class="up-tr">
      <td style="font-size:12px;font-weight:500">${key}</td>
      <td>
        <input class="up-input right" type="number" step="0.001"
          id="ur-${id}-${key}" value="${Number(val).toFixed(3)}" style="width:80px"
          onchange="updateRatioField('${id}','${key}',this.value)">
        <span style="font-size:10px;color:var(--t3);margin-left:4px">%</span>
      </td>
      <td>
        <input class="up-input" placeholder="비고"
          id="ur-note-${id}-${key}" value="${notesData[key]||note||''}"
          onchange="updateRatioNote('${id}','${key}',this.value)">
      </td>
    </tr>`;
  }).join('');
}

function updateRatioField(id, key, val){
  const ratio = (G.up.제비율List||[]).find(r=>r.id===id); if(!ratio) return;
  if(!ratio.ratio) ratio.ratio={};
  ratio.ratio[key] = Number(val)/100;
}
function updateRatioNote(id, key, val){
  const ratio = (G.up.제비율List||[]).find(r=>r.id===id); if(!ratio) return;
  if(!ratio.notes) ratio.notes={};
  ratio.notes[key] = val;
}
function applyRatio(){
  if(!_selectedRatioId){ toast('제비율을 선택하세요'); return; }
  ensureRatioStructure();
  const ratio = (G.up.제비율List||[]).find(r=>r.id===_selectedRatioId);
  if(!ratio){ toast('선택된 제비율을 찾을 수 없습니다'); return; }
  G.up.제비율Applied = _selectedRatioId;
  G.up.제비율  = {...(ratio.ratio||{})};
  G.up.제비율Notes = {...(ratio.notes||{})};
  renderUPRatio(); selectRatio(_selectedRatioId);
  toast(`✅ "${ratio.name}" 제비율이 적용되었습니다. 저장 버튼을 눌러 확정하세요.`, 3500);
}
function deleteRatio(){
  if(!_selectedRatioId){ toast('삭제할 제비율을 선택하세요'); return; }
  const ratio = (G.up.제비율List||[]).find(r=>r.id===_selectedRatioId);
  if(!ratio) return;
  if(!confirm(`"${ratio.name}" 제비율을 삭제하시겠습니까?`)) return;
  G.up.제비율List = G.up.제비율List.filter(r=>r.id!==_selectedRatioId);
  if(G.up.제비율Applied===_selectedRatioId) G.up.제비율Applied='';
  _selectedRatioId=null; renderUPRatio(); toast('삭제되었습니다');
}
function openCreateRatio(){
  document.getElementById('ratio-new-name').value='';
  document.getElementById('ratio-new-desc').value='';
  const applied    = G.up.제비율Applied;
  const list       = G.up.제비율List||[];
  const current    = list.find(r=>r.id===applied);
  const ratioData  = current?.ratio  || G.up.제비율      ||{};
  const notesData  = current?.notes  || G.up.제비율Notes ||{};
  document.getElementById('ratio-new-body').innerHTML = RATIO_DEFAULT_KEYS.map(({key,default:def,note})=>{
    const val = ratioData[key]!==undefined ? (ratioData[key]*100) : def;
    return `<tr class="up-tr">
      <td style="font-size:12px;font-weight:500">${key}</td>
      <td>
        <input class="up-input right" type="number" step="0.001"
          id="rn-${key}" value="${Number(val).toFixed(3)}" style="width:80px">
        <span style="font-size:10px;color:var(--t3);margin-left:4px">%</span>
      </td>
      <td>
        <input class="up-input" placeholder="비고" id="rn-note-${key}" value="${notesData[key]||note||''}">
      </td>
    </tr>`;
  }).join('');
  openM('m-ratio');
}
function saveNewRatio(){
  const name = document.getElementById('ratio-new-name').value.trim();
  if(!name){ toast('제비율 명칭을 입력하세요'); return; }
  ensureRatioStructure();
  const ratio={}, notes={};
  RATIO_DEFAULT_KEYS.forEach(({key})=>{
    const v = document.getElementById('rn-'+key);
    const n = document.getElementById('rn-note-'+key);
    if(v) ratio[key]=Number(v.value)/100;
    if(n) notes[key]=n.value;
  });
  G.up.제비율List.push({
    id:'ratio_'+Date.now(), name,
    desc: document.getElementById('ratio-new-desc').value.trim(),
    ratio, notes
  });
  closeM('m-ratio'); renderUPRatio();
  toast(`✅ "${name}" 제비율이 생성되었습니다`);
}

/* ── 단가 프로젝트 ── */
function renderUPProjectCards(tab){
  ensureUPStructure();
  const key      = UP_PROJECT_KEY[tab];
  const list     = G.up[key]||[];
  const el       = document.getElementById('up-'+tab+'-projects');
  const detailEl = document.getElementById('up-'+tab+'-detail');
  if(!el) return;
  if(!list.length){
    el.innerHTML=`<div style="grid-column:1/-1;text-align:center;padding:20px;color:var(--t3);font-size:11px;border:1.5px dashed var(--cb);border-radius:8px">새 단가 프로젝트 버튼으로 연도별 단가를 생성하세요</div>`;
    if(detailEl) detailEl.style.display='none'; return;
  }
  el.innerHTML = list.map(proj=>`
    <div onclick="selectUPProject('${tab}','${proj.id}')"
      style="border:1.5px solid ${_selectedUPProject[tab]===proj.id?'var(--red)':'var(--cb)'};border-radius:8px;padding:10px 12px;cursor:pointer;transition:.15s;position:relative;background:${_selectedUPProject[tab]===proj.id?'var(--rl)':'#fff'}">
      <div style="font-size:12px;font-weight:700;color:var(--t1);margin-bottom:2px">${proj.name}</div>
      <div style="font-size:10px;color:var(--t3)">${proj.year||''} ${proj.desc||''}</div>
      <div style="font-size:9px;color:var(--t4);margin-top:4px">${(proj.items||[]).length}개 항목</div>
      ${_selectedUPProject[tab]===proj.id
        ? `<div style="position:absolute;top:6px;right:6px;background:var(--red);color:#fff;font-size:8px;font-weight:700;padding:1px 6px;border-radius:10px">선택중</div>`
        : ''}
    </div>`).join('');
}

function selectUPProject(tab, id){
  _selectedUPProject[tab]=id; ensureUPStructure();
  const proj = (G.up[UP_PROJECT_KEY[tab]]||[]).find(p=>p.id===id); if(!proj) return;
  renderUPProjectCards(tab);
  const detailEl = document.getElementById('up-'+tab+'-detail');
  const titleEl  = document.getElementById('up-'+tab+'-detail-title');
  if(detailEl) detailEl.style.display='block';
  if(titleEl)  titleEl.textContent=`${proj.name} (${proj.year||''})`;
  if(tab==='mprice'){ renderMpriceTable(); }
  else{ G.up[UP_TAB_MAP[tab].listKey]=proj.items||[]; renderUPTable(tab); }
}

let _createUPProjectTab = null;
function openCreateUPProject(tab){
  _createUPProjectTab = tab;
  document.getElementById('up-project-modal-title').textContent=`새 ${UP_PROJECT_LABEL[tab]} 프로젝트`;
  document.getElementById('up-project-name').value='';
  document.getElementById('up-project-year').value=new Date().getFullYear();
  document.getElementById('up-project-desc').value='';
  openM('m-up-project');
}
function saveUPProject(){
  const name = document.getElementById('up-project-name').value.trim();
  if(!name){ toast('프로젝트명을 입력하세요'); return; }
  const tab = _createUPProjectTab; if(!tab) return;
  ensureUPStructure();
  const key     = UP_PROJECT_KEY[tab];
  const newProj = {
    id:'up_'+tab+'_'+Date.now(), name,
    year: document.getElementById('up-project-year').value,
    desc: document.getElementById('up-project-desc').value.trim(),
    items:[]
  };
  G.up[key].push(newProj);
  closeM('m-up-project');
  renderUPProjectCards(tab);
  selectUPProject(tab, newProj.id);
  toast(`✅ "${name}" 프로젝트가 생성되었습니다`);
}
function deleteUPProject(tab){
  const id = _selectedUPProject[tab];
  if(!id){ toast('삭제할 프로젝트를 선택하세요'); return; }
  const proj = (G.up[UP_PROJECT_KEY[tab]]||[]).find(p=>p.id===id); if(!proj) return;
  if(!confirm(`"${proj.name}" 프로젝트를 삭제하시겠습니까?`)) return;
  G.up[UP_PROJECT_KEY[tab]] = G.up[UP_PROJECT_KEY[tab]].filter(p=>p.id!==id);
  _selectedUPProject[tab]=null;
  const detailEl = document.getElementById('up-'+tab+'-detail');
  if(detailEl) detailEl.style.display='none';
  renderUPProjectCards(tab); toast('삭제되었습니다');
}

function addUPRow(tab){
  ensureUPStructure();
  const id = _selectedUPProject[tab];
  if(!id){ toast('먼저 단가 프로젝트를 선택하세요'); return; }
  const proj = (G.up[UP_PROJECT_KEY[tab]]||[]).find(p=>p.id===id); if(!proj) return;
  if(!proj.items) proj.items=[];
  const prefix = {labor:'L',material:'P',standard:'U',quoteMaterial:'Q',extraExpense:'E'}[tab] || 'C';
  const row = {code:prefix+String(proj.items.length+1).padStart(3,'0'),name:'',spec:'',price:0,note:''};
  if(UP_UNIT_TABS.has(tab)) row.unit='';
  proj.items.push(row);
  G.up[UP_TAB_MAP[tab].listKey]=proj.items;
  renderUPTable(tab);
  const tbody = document.getElementById('up-'+tab+'-body');
  if(tbody) tbody.lastElementChild?.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function delUPRow(tab, idx){
  ensureUPStructure();
  const id = _selectedUPProject[tab]; if(!id) return;
  const proj = (G.up[UP_PROJECT_KEY[tab]]||[]).find(p=>p.id===id);
  if(!proj||!proj.items) return;
  proj.items.splice(idx,1);
  G.up[UP_TAB_MAP[tab].listKey]=proj.items;
  renderUPTable(tab);
}

function fillUPProjectSelects(){
  ensureUPStructure(); ensureRatioStructure();
  const curP = G.designs.find(x=>x.id===G.curDesignId);
  const selMap = {
    labor:         'sel-labor-proj',
    material:      'sel-material-proj',
    standard:      'sel-standard-proj',
    quoteMaterial: 'sel-quoteMaterial-proj',
    extraExpense:  'sel-extraExpense-proj',
  };
  ['labor','material','standard','quoteMaterial','extraExpense'].forEach(tab=>{
    const sel  = document.getElementById(selMap[tab]); if(!sel) return;
    const list = G.up[UP_PROJECT_KEY[tab]]||[];
    sel.innerHTML = `<option value="">${UP_PROJECT_LABEL[tab]}-선택</option>`+
      list.map(p=>`<option value="${p.id}">${p.name}${p.year?' ('+p.year+')':''}</option>`).join('');
    if(curP?.appliedUP?.[tab]) sel.value=curP.appliedUP[tab];
  });
  const selRatio = document.getElementById('sel-ratio-proj');
  if(selRatio){
    const list = G.up.제비율List||[];
    selRatio.innerHTML = `<option value="">제비율-선택</option>`+
      list.map(r=>`<option value="${r.id}">${r.name}</option>`).join('');
    if(curP?.appliedUP?.ratio) selRatio.value=curP.appliedUP.ratio;
  }
  const selMprice = document.getElementById('sel-mprice-proj');
  if(selMprice){
    const list = G.up.mpriceProjects||[];
    selMprice.innerHTML = `<option value="">M당단가-선택</option>`+
      list.map(p=>`<option value="${p.id}">${p.name}${p.year?' ('+p.year+')':''}</option>`).join('');
    if(curP?.appliedUP?.mprice) selMprice.value=curP.appliedUP.mprice;
  }
}

function applyUPProject(){
  ensureUPStructure();
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p){ toast('프로젝트를 먼저 선택하세요'); return; }
  if(!p.appliedUP) p.appliedUP={};
  let applied=[];
  const selMap = {
    labor:         'sel-labor-proj',
    material:      'sel-material-proj',
    standard:      'sel-standard-proj',
    quoteMaterial: 'sel-quoteMaterial-proj',
    extraExpense:  'sel-extraExpense-proj',
  };
  ['labor','material','standard','quoteMaterial','extraExpense'].forEach(tab=>{
    const sel = document.getElementById(selMap[tab]); if(!sel) return;
    const id = sel.value; p.appliedUP[tab]=id;
    if(id){
      const proj=(G.up[UP_PROJECT_KEY[tab]]||[]).find(x=>x.id===id);
      if(proj){ G.up[UP_TAB_MAP[tab].listKey]=[...(proj.items||[])]; applied.push(`${UP_PROJECT_LABEL[tab]}: ${proj.name}`); }
    }
  });
  const selRatio = document.getElementById('sel-ratio-proj');
  if(selRatio && selRatio.value){
    const rid   = selRatio.value; p.appliedUP.ratio=rid;
    const ratio = (G.up.제비율List||[]).find(r=>r.id===rid);
    if(ratio){
      G.up.제비율Applied=rid;
      G.up.제비율={...(ratio.ratio||{})};
      applied.push(`제비율: ${ratio.name}`);
    }
  }
  const selMprice = document.getElementById('sel-mprice-proj');
  if(selMprice && selMprice.value){
    const mid   = selMprice.value; p.appliedUP.mprice=mid;
    const mproj = (G.up.mpriceProjects||[]).find(x=>x.id===mid);
    if(mproj) applied.push(`M당단가: ${mproj.name}`);
    calcAllRowMprice(); updateTotals();
  }
  toast(`✅ 적용 완료 — ${applied.join(' / ')||'선택 없음'}`);
}

/* ── 엑셀 다운로드/업로드 ── */
function checkXLSX(){ if(typeof XLSX==='undefined'){ toast('⚠️ SheetJS 미로드'); return false; } return true; }

function excelDownload(tab){
  if(!checkXLSX()) return; ensureUPStructure();
  const list  = G.up[UP_TAB_MAP[tab].listKey]||[];
  const label = UP_TAB_LABEL[tab];
  if(!list.length){ toast('다운로드할 데이터가 없습니다.'); return; }
  const withUnit = UP_UNIT_TABS.has(tab);
  const header = withUnit ? ['코드','명칭','규격','단위','단가','비고'] : ['코드','명칭','규격','단가','비고'];
  const body = withUnit
    ? list.map(r=>[r.code||'',r.name||'',r.spec||'',r.unit||'',r.price||0,r.note||''])
    : list.map(r=>[r.code||'',r.name||'',r.spec||'',r.price||0,r.note||'']);
  const ws = XLSX.utils.aoa_to_sheet([header, ...body]);
  ws['!cols']=withUnit
    ? [{wch:12},{wch:22},{wch:16},{wch:10},{wch:16},{wch:22}]
    : [{wch:12},{wch:22},{wch:16},{wch:16},{wch:22}];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, label);
  const dateStr = new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb, `${label}_${dateStr}.xlsx`);
  toast(`✅ ${label} 엑셀 다운로드 완료 (${list.length}건)`);
}

function findColIdx(headerRow, candidates){
  for(const c of candidates){
    const idx = headerRow.findIndex(h=>h.includes(c.toLowerCase()));
    if(idx>=0) return idx;
  }
  return -1;
}

function excelUpload(tab){
  if(!checkXLSX()) return;
  const inp = document.createElement('input'); inp.type='file'; inp.accept='.xlsx,.xls,.csv';
  inp.onchange = e => {
    const file = e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try{
        const wb   = XLSX.read(new Uint8Array(ev.target.result),{type:'array'});
        const ws   = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws,{header:1,defval:''});
        if(rows.length<2){ toast('❌ 데이터가 없습니다.'); return; }
        const headerRow = rows[0].map(h=>String(h).trim().toLowerCase());
        const colIdx = {
  code:    findColIdx(headerRow,['코드번호','코드','code']),
  name:    findColIdx(headerRow,['명칭','name','품명','명  칭','명　칭']),
  spec:    findColIdx(headerRow,['규격','spec','규  격','규　격']),
  unit:    findColIdx(headerRow,['단위','unit']),                          // ✅ 자재용
  price:   findColIdx(headerRow,['단가','price','금액','단가(원/일)','단가(원)']),
  matUnit: findColIdx(headerRow,['재료비','재료비단가','mat','matunit']),
  labUnit: findColIdx(headerRow,['노무비','노무비단가','lab','labunit']),
  expUnit: findColIdx(headerRow,['경비','경비단가','exp','expunit']),
  note:    findColIdx(headerRow,['비고','note'])
};
if(colIdx.code===-1){ toast('❌ "코드" 열을 찾을 수 없습니다.'); return; }
ensureUPStructure();
const list    = G.up[UP_TAB_MAP[tab].listKey];
const codeMap = {};
list.forEach((row,i)=>{ if(row.code) codeMap[String(row.code).trim()]=i; });
let cntNew=0, cntUpd=0, cntSkip=0;
rows.slice(1).forEach(row=>{
  if(row.every(c=>String(c).trim()==='')) return;
  const code = colIdx.code>=0 ? String(row[colIdx.code]||'').trim() : '';
  const name = colIdx.name>=0 ? String(row[colIdx.name]||'').trim() : '';
  const spec = colIdx.spec>=0 ? String(row[colIdx.spec]||'').trim() : '';
  const note = colIdx.note>=0 ? String(row[colIdx.note]||'').trim() : '';

  // ✅ 표준품셈(standard)이면 재료비/노무비/경비 따로, 아니면 단가 하나
  let price=0, matUnit=0, labUnit=0, expUnit=0;
  if(tab === 'standard'){
    matUnit = colIdx.matUnit>=0 ? (Number(String(row[colIdx.matUnit]||'0').replace(/,/g,''))||0) : 0;
    labUnit = colIdx.labUnit>=0 ? (Number(String(row[colIdx.labUnit]||'0').replace(/,/g,''))||0) : 0;
    expUnit = colIdx.expUnit>=0 ? (Number(String(row[colIdx.expUnit]||'0').replace(/,/g,''))||0) : 0;
    price   = matUnit + labUnit + expUnit; // 합계도 저장
  } else {
    price = colIdx.price>=0 ? (Number(String(row[colIdx.price]||'0').replace(/,/g,''))||0) : 0;
  }

  if(!code){ cntSkip++; return; }
  const unit = (UP_UNIT_TABS.has(tab) && colIdx.unit>=0)
  ? String(row[colIdx.unit]||'').trim() : '';

if(codeMap.hasOwnProperty(code)){
  const idx = codeMap[code];
  list[idx].price = price;
  if(tab==='standard'){
    list[idx].matUnit = matUnit;
    list[idx].labUnit = labUnit;
    list[idx].expUnit = expUnit;
  }
  if(UP_UNIT_TABS.has(tab) && unit) list[idx].unit = unit;   // ✅ 단위 업데이트
  if(name) list[idx].name = name;
  if(spec) list[idx].spec = spec;
  if(note) list[idx].note = note;
  cntUpd++;
} else {
  if(tab==='standard'){
    list.push({code, name, spec, price, matUnit, labUnit, expUnit, note});
  } else if(UP_UNIT_TABS.has(tab)){
    list.push({code, name, spec, unit, price, note});   // ✅ 단위 포함
  } else {
    list.push({code, name, spec, price, note});
  }
  codeMap[code] = list.length-1;
  cntNew++;
}
});
        renderUPTable(tab);
        showXlUploadResult(tab, cntNew, cntUpd, cntSkip);
      }catch(err){ console.error('[excelUpload]',err); toast('❌ 엑셀 파일 읽기 오류: '+err.message); }
    };
    reader.onerror=()=>toast('❌ 파일 읽기 실패');
    reader.readAsArrayBuffer(file);
  };
  inp.click();
}

function showXlUploadResult(tab, cntNew, cntUpd, cntSkip){
  const label = UP_TAB_LABEL[tab]||tab;
  toast(`✅ ${label} 업로드 완료 — 신규 ${cntNew}건 / 업데이트 ${cntUpd}건 / 스킵 ${cntSkip}건`, 4000);
  const tbody = document.getElementById('up-'+tab+'-body'); if(!tbody) return;
  const old   = document.getElementById('xl-result-banner'); if(old) old.remove();
  const banner= document.createElement('tr'); banner.id='xl-result-banner';
  const colspan = UP_UNIT_TABS.has(tab) ? 7 : 6;
  banner.innerHTML=`<td colspan="${colspan}" style="padding:8px 12px;background:#F0FDF4;border-bottom:1px solid #BBF7D0">
    <div style="display:flex;align-items:center;gap:10px;font-size:11px;flex-wrap:wrap">
      <span style="font-weight:700;color:var(--green)">📊 업로드 결과</span>
      <span style="background:#F0FDF4;color:var(--green);padding:2px 8px;border-radius:4px;border:1px solid #BBF7D0">🆕 신규 ${cntNew}건</span>
      <span style="background:#EFF6FF;color:var(--blue);padding:2px 8px;border-radius:4px;border:1px solid #BFDBFE">🔄 업데이트 ${cntUpd}건</span>
      <span style="background:var(--bg);color:var(--t3);padding:2px 8px;border-radius:4px;border:1px solid var(--cb)">⏭ 스킵 ${cntSkip}건</span>
      <button onclick="document.getElementById('xl-result-banner').remove()"
        style="margin-left:auto;font-size:10px;color:var(--t3);background:none;border:none;cursor:pointer">✕ 닫기</button>
    </div>
  </td>`;
  tbody.insertBefore(banner, tbody.firstChild);
}


/* ── M당단가 ── */
const MPRICE_COLS=['비포장_비도심지_공사비','비포장_비도심지_자재비','비포장_비도심지_NDT','비포장_비도심지_계','비포장_도심지_공사비','비포장_도심지_자재비','비포장_도심지_NDT','비포장_도심지_계','포장_비도심지_공사비','포장_비도심지_자재비','포장_비도심지_NDT','포장_비도심지_계','포장_도심지_공사비','포장_도심지_자재비','포장_도심지_NDT','포장_도심지_계','강관압입','하천횡단','하천종단'];
function renderMpriceTable(){
  ensureUPStructure();const id=_selectedUPProject['mprice'];if(!id) return;
  const proj=(G.up.mpriceProjects||[]).find(p=>p.id===id);if(!proj) return;
  const items=proj.items||[];const tbody=document.getElementById('up-mprice-body');if(!tbody) return;
  if(!items.length){tbody.innerHTML=`<tr><td colspan="20" style="text-align:center;padding:16px;color:var(--t3)">엑셀 업로드 버튼으로 M당단가표를 가져오세요</td></tr>`;return;}
  tbody.innerHTML=items.map((row,i)=>{
    let tds=`<td style="text-align:center;font-weight:700;font-size:11px">${row.관경||''}</td>`;
    MPRICE_COLS.forEach(col=>{
      const v=Number(row[col])||0;const isTotal=col.endsWith('_계');const isSpecial=['강관압입','하천횡단','하천종단'].includes(col);
      const bg=isTotal?'font-weight:700;':'';const color=isSpecial?'color:var(--pur);':(isTotal?(col.includes('비포장_비도심지')?'color:var(--green);':col.includes('비포장_도심지')?'color:var(--red);':col.includes('포장_비도심지')?'color:var(--blue);':'color:var(--ora);'):'');
      tds+=`<td style="text-align:right;font-size:10px;${bg}${color}padding:2px 4px"><input class="up-input right" type="number" value="${v||''}" style="width:72px;font-size:10px" onchange="upMpriceField(${i},'${col}',this.value)"></td>`;
    });
    return `<tr>${tds}</tr>`;
  }).join('');
}
function upMpriceField(i,col,val){
  const id=_selectedUPProject['mprice'];if(!id) return;
  const proj=(G.up.mpriceProjects||[]).find(p=>p.id===id);if(!proj||!proj.items||!proj.items[i]) return;
  proj.items[i][col]=Number(String(val).replace(/,/g,''))||0;
}
function excelUploadMprice(){
  if(!checkXLSX()){toast('⚠️ SheetJS 필요');return;}
  const id=_selectedUPProject['mprice'];if(!id){toast('M당단가 프로젝트를 먼저 선택하세요');return;}
  const inp=document.createElement('input');inp.type='file';inp.accept='.xlsx,.xls';
  inp.onchange=e=>{const file=e.target.files[0];if(!file) return;const reader=new FileReader();reader.onload=ev=>{
    try{
      const wb=XLSX.read(new Uint8Array(ev.target.result),{type:'array'});const ws=wb.Sheets[wb.SheetNames[0]];const raw=XLSX.utils.sheet_to_json(ws,{header:1,defval:''});
      const proj=(G.up.mpriceProjects||[]).find(p=>p.id===id);if(!proj) return;proj.items=[];
      raw.forEach(row=>{
        const pipeVal=parseInt(String(row[0]||'').replace(/[^0-9]/g,''));if(!pipeVal||pipeVal<50||pipeVal>2000) return;
        const item={관경:pipeVal};
        ['비포장_비도심지_공사비','비포장_비도심지_자재비','비포장_비도심지_NDT','비포장_비도심지_계','비포장_도심지_공사비','비포장_도심지_자재비','비포장_도심지_NDT','비포장_도심지_계','포장_비도심지_공사비','포장_비도심지_자재비','포장_비도심지_NDT','포장_비도심지_계','포장_도심지_공사비','포장_도심지_자재비','포장_도심지_NDT','포장_도심지_계','강관압입','하천횡단','하천종단'].forEach((col,ci)=>{
          item[col]=Number(String(row[ci+1]||'').replace(/,/g,''))||0;
        });
        proj.items.push(item);
      });
      renderMpriceTable();toast(`✅ M당단가 ${proj.items.length}개 관경 업로드 완료`);
    }catch(err){console.error(err);toast('❌ 엑셀 읽기 오류: '+err.message);}
  };reader.readAsArrayBuffer(file);};inp.click();
}
function excelDownloadMprice(){
  if(!checkXLSX()){toast('⚠️ SheetJS 필요');return;}
  const id=_selectedUPProject['mprice'];if(!id){toast('M당단가 프로젝트를 선택하세요');return;}
  const proj=(G.up.mpriceProjects||[]).find(p=>p.id===id);if(!proj||!proj.items?.length){toast('데이터가 없습니다');return;}
  const header=['관경(A)',...MPRICE_COLS];
  const rows=proj.items.map(row=>[row.관경,...MPRICE_COLS.map(c=>row[c]||0)]);
  const ws=XLSX.utils.aoa_to_sheet([header,...rows]);ws['!cols']=[{wch:8},...MPRICE_COLS.map(()=>({wch:12}))];
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'M당단가');
  const ds=new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb,`M당단가_${proj.name}_${ds}.xlsx`);toast('✅ M당단가 엑셀 다운로드 완료');
}
