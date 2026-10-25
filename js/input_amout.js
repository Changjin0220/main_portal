/* ══════════════════════════════════════════
   input_amount.js
   도엽별 물량 + 공통물량 입력
══════════════════════════════════════════ */
const PIPE_SIZES = [
  '','D1100','D1000','D900','D850','D800','D750','D700','D650','D600',
  'D550','D500','D450','D400','D350','D300','D250','D200','D150','D125',
  'D100','D80','D65','D50','D40','D32','D25','D20'
];
const GROUND_TYPES = ['','토사','대도로','중도로','콘크리트','하천','하천횡단','보도','투수콘','녹지','암'];

function newQtyRow(){
  return {
    do엽:'',인입명:'',권역:'',도심지구분:'비도심지',블록:'',
    신규철거:'신규',메인분기인입:'메인',구간상태:'토사',주야:'주',
    관경:'',관로길이:'',보도길이:'',
    bend90:'',bend22:'',bend11:'',
    ventA:'',ventB:'',
    tee:'',핫태핑:'',reducer:'',
    하부밸브:'',알루미늄사다리:'',인출단관:'',endCap:'',보온관:'',추가용접:'',
    tpIn:'',tpOut:'',
    wlu2in:'',wlu2out:'',wlu4in:'',wlu4out:'',wluIn:'',wluOut:'',
    전기예열:'',critical:'',lineStopping:''
  };
}

function renderQtyRows(){
  const p  = G.designs.find(x=>x.id===G.curDesignId);
  if(!p){ console.warn('[renderQtyRows] 프로젝트 없음'); return; }
  const rows = p.qtyRows||[];
  const tb   = document.getElementById('qty-tbody');
  if(!tb) return;
  if(!rows.length){
    tb.innerHTML=`<tr><td colspan="38" style="text-align:center;padding:20px;color:var(--t3)">+ 행 추가 버튼으로 물량을 입력하세요</td></tr>`;
    document.getElementById('qty-summary').textContent='행을 추가하면 합계가 표시됩니다.';
    return;
  }
  tb.innerHTML = rows.map((r,i)=>`<tr>
    <td class="grp-start" onclick="focusQtyCell(event)">
      <input class="qty-input" style="width:30px" value="${r.do엽||''}" onchange="upQty(${i},'do엽',this.value)">
    </td>
    <td onclick="focusQtyCell(event)">
      <select class="qty-select" style="width:44px" onchange="upQty(${i},'도심지구분',this.value);calcRowMprice(${i})">
        ${['비도심지','도심지'].map(o=>`<option${(r.도심지구분||'비도심지')===o?' selected':''}>${o}</option>`).join('')}
      </select>
    </td>
    <td onclick="focusQtyCell(event)">
      <input class="qty-input" style="width:36px" value="${r.권역||''}" onchange="upQty(${i},'권역',this.value)">
    </td>
    <td onclick="focusQtyCell(event)">
      <input class="qty-input" style="width:36px" value="${r.블록||''}" onchange="upQty(${i},'블록',this.value)">
    </td>
    <td onclick="focusQtyCell(event)">
      <select class="qty-select" style="width:36px" onchange="upQty(${i},'신규철거',this.value)">
        ${['신규','철거'].map(o=>`<option${r.신규철거===o?' selected':''}>${o}</option>`).join('')}
      </select>
    </td>
    <td onclick="focusQtyCell(event)">
      <select class="qty-select" style="width:36px" onchange="upQty(${i},'메인분기인입',this.value)">
        ${['메인','분기','인입'].map(o=>`<option${r.메인분기인입===o?' selected':''}>${o}</option>`).join('')}
      </select>
    </td>
    <td onclick="focusQtyCell(event)">
      <select class="qty-select" style="width:48px" onchange="upQty(${i},'구간상태',this.value)">
        ${GROUND_TYPES.map(o=>`<option${r.구간상태===o?' selected':''}>${o}</option>`).join('')}
      </select>
    </td>
    <td onclick="focusQtyCell(event)">
      <select class="qty-select" style="width:26px" onchange="upQty(${i},'주야',this.value)">
        ${['주','야'].map(o=>`<option${r.주야===o?' selected':''}>${o}</option>`).join('')}
      </select>
    </td>
    <td class="grp-end" onclick="focusQtyCell(event)">
      <select class="qty-select" style="width:44px" onchange="upQty(${i},'관경',this.value)">
        ${PIPE_SIZES.map(o=>`<option${r.관경===o?' selected':''}>${o}</option>`).join('')}
      </select>
    </td>
    <td class="grp-end" style="border-left:1px solid #ccc" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:52px;background:#EEF6EE" type="number"
        value="${r.관로길이||''}" onchange="upQty(${i},'관로길이',this.value)">
    </td>
    <td style="border:1px solid #ddd;border-left:1px solid #ccc;background:#E3F2FD" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:44px;background:transparent;color:#1565C0" type="number"
        value="${r.보도길이||''}" onchange="upQty(${i},'보도길이',this.value)">
    </td>
    <td class="grp-green grp-start" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:28px" type="number" value="${r.bend90||''}" onchange="upQty(${i},'bend90',this.value)">
    </td>
    <td class="grp-green" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:28px" type="number" value="${r.bend22||''}" onchange="upQty(${i},'bend22',this.value)">
    </td>
    <td class="grp-green grp-end" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:28px" type="number" value="${r.bend11||''}" onchange="upQty(${i},'bend11',this.value)">
    </td>
    <td class="grp-blue grp-start" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:36px" type="number" value="${r.ventA||''}" onchange="upQty(${i},'ventA',this.value)">
    </td>
    <td class="grp-blue grp-end" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:36px" type="number" value="${r.ventB||''}" onchange="upQty(${i},'ventB',this.value)">
    </td>
    <td class="grp-yellow grp-start" onclick="focusQtyCell(event)">
      <select class="qty-select" style="width:44px" onchange="upQty(${i},'tee',this.value)">
        ${PIPE_SIZES.map(o=>`<option${r.tee===o?' selected':''}>${o}</option>`).join('')}
      </select>
    </td>
    <td class="grp-yellow" onclick="focusQtyCell(event)">
      <select class="qty-select" style="width:44px" onchange="upQty(${i},'핫태핑',this.value)">
        ${PIPE_SIZES.map(o=>`<option${r.핫태핑===o?' selected':''}>${o}</option>`).join('')}
      </select>
    </td>
    <td class="grp-yellow grp-end" onclick="focusQtyCell(event)">
      <select class="qty-select" style="width:44px" onchange="upQty(${i},'reducer',this.value)">
        ${PIPE_SIZES.map(o=>`<option${r.reducer===o?' selected':''}>${o}</option>`).join('')}
      </select>
    </td>
    <td class="grp-green grp-start" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:28px" type="number" value="${r.하부밸브||''}" onchange="upQty(${i},'하부밸브',this.value)">
    </td>
    <td class="grp-green" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:28px" type="number" value="${r.알루미늄사다리||''}" onchange="upQty(${i},'알루미늄사다리',this.value)">
    </td>
    <td class="grp-green" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:28px" type="number" value="${r.인출단관||''}" onchange="upQty(${i},'인출단관',this.value)">
    </td>
    <td class="grp-green" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:28px" type="number" value="${r.endCap||''}" onchange="upQty(${i},'endCap',this.value)">
    </td>
    <td class="grp-green" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:28px" type="number" value="${r.보온관||''}" onchange="upQty(${i},'보온관',this.value)">
    </td>
    <td class="grp-green grp-end" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:28px" type="number" value="${r.추가용접||''}" onchange="upQty(${i},'추가용접',this.value)">
    </td>
    <td class="grp-orange grp-start" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:28px" type="number" value="${r.tpIn||''}" onchange="upQty(${i},'tpIn',this.value)">
    </td>
    <td class="grp-orange grp-end" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:28px" type="number" value="${r.tpOut||''}" onchange="upQty(${i},'tpOut',this.value)">
    </td>
    <td class="grp-blue grp-start" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:26px" type="number" value="${r.wlu2in||''}" onchange="upQty(${i},'wlu2in',this.value)">
    </td>
    <td class="grp-blue" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:26px" type="number" value="${r.wlu2out||''}" onchange="upQty(${i},'wlu2out',this.value)">
    </td>
    <td class="grp-blue" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:26px" type="number" value="${r.wlu4in||''}" onchange="upQty(${i},'wlu4in',this.value)">
    </td>
    <td class="grp-blue grp-end" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:26px" type="number" value="${r.wlu4out||''}" onchange="upQty(${i},'wlu4out',this.value)">
    </td>
    <td class="grp-gray grp-start" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:28px" type="number" value="${r.전기예열||''}" onchange="upQty(${i},'전기예열',this.value)">
    </td>
    <td class="grp-gray" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:28px" type="number" value="${r.critical||''}" onchange="upQty(${i},'critical',this.value)">
    </td>
    <td class="grp-gray grp-end" onclick="focusQtyCell(event)">
      <input class="qty-input num" style="width:28px" type="number" value="${r.lineStopping||''}" onchange="upQty(${i},'lineStopping',this.value)">
    </td>
    <td style="text-align:center;background:#E8EAF6;border:1px solid #ddd;width:28px">
      <span style="color:#283593;font-weight:700;font-size:9px">${calcWeldCount(r)||'-'}</span>
    </td>
    <td style="text-align:center;border-left:2px solid #bbb">
      <button onclick="delQtyRow(${i})"
        style="background:#FEE2E2;border:none;border-radius:4px;width:22px;height:22px;cursor:pointer;font-size:12px;color:#DC2626;line-height:1">✕</button>
    </td>
  </tr>`).join('');
  renderQtySummary(rows);
}

function renderQtySummary(rows){
  const el = document.getElementById('qty-summary');
  if(!el) return;
  const numFields = [
    '관로길이','bend90','bend22','bend11','ventA','ventB',
    '하부밸브','알루미늄사다리','인출단관','endCap','보온관','추가용접',
    'tpIn','tpOut','wlu2in','wlu2out','wlu4in','wlu4out','wluIn','wluOut',
    '전기예열','critical','lineStopping'
  ];
  const sums = {};
  numFields.forEach(k=>{ sums[k]=rows.reduce((s,r)=>s+(Number(r[k])||0),0); });
  const totalWeld = rows.reduce((s,r)=>s+calcWeldCount(r),0);
  el.innerHTML=`<div style="display:flex;flex-wrap:wrap;gap:12px;font-size:10px">
    <span style="font-weight:700;color:var(--t2)">합계 (${rows.length}행)</span>
    <span>관로길이: <strong>${f(sums.관로길이)}m</strong></span>
    <span>Bend90: <strong>${sums.bend90}개</strong></span>
    <span>Bend22.5: <strong>${sums.bend22}개</strong></span>
    <span>Bend11.25: <strong>${sums.bend11}개</strong></span>
    <span>V/V(Vent입체): <strong>${sums.ventA}개</strong></span>
    <span>V/V(미포함): <strong>${sums.ventB}개</strong></span>
    <span>하부밸브: <strong>${sums.하부밸브}개</strong></span>
    <span>EndCap: <strong>${sums.endCap}개</strong></span>
    <span>TP옥내: <strong>${sums.tpIn}</strong></span>
    <span>TP옥외: <strong>${sums.tpOut}</strong></span>
    <span>전기예열: <strong>${sums.전기예열}</strong></span>
    <span>LineStopping: <strong>${sums.lineStopping}</strong></span>
    <span style="background:#E8EAF6;color:#283593;padding:2px 6px;border-radius:8px;font-weight:600;font-size:10px">
      용접개소(자동): <strong>${totalWeld}개</strong>
    </span>
  </div>`;
}

/* ══════════════════════════════════════════
   도엽별 물량 - 행 조작
══════════════════════════════════════════ */
function focusQtyCell(e){
  const td  = e.currentTarget;
  const inp = td.querySelector('input,select');
  if(inp && document.activeElement !== inp) inp.focus();
}

let _qtyTimer;
function upQty(i, field, val){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p || !p.qtyRows) return;
  p.qtyRows[i][field] = val;
  if(['관경','구간상태','관로길이','도심지구분'].includes(field)) calcRowMprice(i);
  renderQtySummary(p.qtyRows);
  _syncCalcTabs(p);
  clearTimeout(_qtyTimer);
  _qtyTimer = setTimeout(()=>{
    A.put('/api/design/'+p.id, p).catch(e=>console.warn('qty 저장 실패',e));
  }, 600);
}

function _syncCalcTabs(p){
  // 현재 열려있는 calc 탭이 있으면 즉시 갱신
  const isOn = id => document.getElementById(id)?.classList.contains('on');
  if(isOn('cst-토공') && typeof renderEarthCalc==='function')
    renderEarthCalc(p.qtyRows||[]);
  if(isOn('cst-포장') && typeof renderPavementCalc==='function')
    renderPavementCalc();
  if(isOn('cst-구조물') && typeof renderStructureCalc==='function')
    renderStructureCalc();
  if(isOn('cst-가설') && typeof renderTemporaryCalc==='function')
    renderTemporaryCalc();
  if(isOn('cst-배관') && typeof renderPipingCalc==='function')
    renderPipingCalc();
  if(isOn('cst-부대공') && typeof renderSubsidiaryCalc==='function')
    renderSubsidiaryCalc();
  if(isOn('calc-tab-result') && typeof renderSummaryTable==='function')
    renderSummaryTable();
}

function addQtyRow(){
  if(!G.curDesignId){ toast('❌ 프로젝트가 선택되지 않았습니다'); return; }
  let p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) p = G.designs.find(x=>String(x.id)===String(G.curDesignId));
  if(!p){ toast('❌ 프로젝트를 찾을 수 없습니다. ID: '+G.curDesignId); return; }
  if(!Array.isArray(p.qtyRows)) p.qtyRows = [];
  p.qtyRows.push(newQtyRow());
  const tb = document.getElementById('qty-tbody');
  if(!tb){ toast('❌ qty-tbody 요소를 찾을 수 없습니다'); return; }
  renderQtyRows();
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('qty 저장 실패',e));
  setTimeout(()=>{
    const wrap = document.querySelector('.qty-wrap');
    if(wrap) wrap.scrollTop = wrap.scrollHeight;
  }, 50);
  toast(`행 추가 완료 (총 ${p.qtyRows.length}행)`);
}

function delQtyRow(i){
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p) return;
  p.qtyRows.splice(i,1);
  renderQtyRows();
  A.put('/api/design/'+p.id, p).catch(e=>console.warn('qty 저장 실패',e));
}

function importQtyExcel(){
  if(typeof XLSX==='undefined'){ toast('⚠️ SheetJS 없이는 엑셀 가져오기가 불가합니다'); return; }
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
        if(rows.length<2){ toast('데이터가 없습니다'); return; }
        const p = G.designs.find(x=>x.id===G.curDesignId); if(!p) return;
        if(!p.qtyRows) p.qtyRows=[];
        let headerIdx=0;
        for(let i=0;i<Math.min(5,rows.length);i++){
          const rowStr=rows[i].join('').toLowerCase();
          if(rowStr.includes('관경')||rowStr.includes('관로')||rowStr.includes('도엽')){headerIdx=i;break;}
        }
        let added=0;
        rows.slice(headerIdx+1).forEach(row=>{
          if(row.every(c=>String(c).trim()==='')) return;
          const nr=newQtyRow();
          nr.do엽=String(row[0]||'').trim(); nr.인입명=String(row[1]||'').trim();
          nr.권역=String(row[2]||'').trim();  nr.블록=String(row[3]||'').trim();
          nr.신규철거=String(row[4]||'신규').trim(); nr.메인분기인입=String(row[5]||'메인').trim();
          nr.구간상태=String(row[6]||'토사').trim(); nr.주야=String(row[7]||'주').trim();
          nr.관경=String(row[8]||'').trim();
          nr.관로길이=Number(row[9])||0;  nr.보도길이=Number(row[10])||0;
          nr.bend90=Number(row[11])||0;   nr.bend22=Number(row[12])||0;  nr.bend11=Number(row[13])||0;
          nr.ventA=Number(row[14])||0;    nr.ventB=Number(row[15])||0;
          nr.tee=String(row[16]||'').trim(); nr.핫태핑=String(row[17]||'').trim(); nr.reducer=String(row[18]||'').trim();
          nr.하부밸브=Number(row[19])||0;  nr.알루미늄사다리=Number(row[20])||0; nr.인출단관=Number(row[21])||0;
          nr.endCap=Number(row[22])||0;   nr.보온관=Number(row[23])||0;  nr.추가용접=Number(row[24])||0;
          nr.tpIn=Number(row[25])||0;     nr.tpOut=Number(row[26])||0;
          nr.wlu2in=Number(row[27])||0;   nr.wlu2out=Number(row[28])||0;
          nr.wlu4in=Number(row[29])||0;   nr.wlu4out=Number(row[30])||0;
          nr.wluIn=Number(row[31])||0;    nr.wluOut=Number(row[32])||0;
          nr.전기예열=Number(row[33])||0; nr.critical=Number(row[34])||0; nr.lineStopping=Number(row[35])||0;
          p.qtyRows.push(nr); added++;
        });
        renderQtyRows();
        A.put('/api/design/'+p.id, p).catch(e=>console.warn('qty 저장 실패',e));
        toast(`✅ ${added}행 가져오기 완료`);
      }catch(err){ console.error(err); toast('❌ 엑셀 읽기 오류: '+err.message); }
    };
    reader.readAsArrayBuffer(file);
  };
  inp.click();
}

function exportQtyExcel(){
  if(typeof XLSX==='undefined'){ toast('⚠️ SheetJS 없이는 엑셀 내보내기가 불가합니다'); return; }
  const p = G.designs.find(x=>x.id===G.curDesignId);
  if(!p||(p.qtyRows||[]).length===0){ toast('내보낼 데이터가 없습니다'); return; }
  const header=[
    '도엽번호','인입명','권역별','블록명','신규철거','메인분기인입','구간상태','주야','관경',
    '관로길이(m)','보도길이(m)','Bend90','Bend22.5','Bend11.25','V/V Vent입체','V/V Vent미포함',
    'TEE기존관','핫태핑기존관','REDUCER기존관','하부밸브','알루미늄사다리','인출단관',
    'EndCap','보온관','추가용접','TP옥내','TP옥외',
    'WLU2CH옥내','WLU2CH옥외','WLU4CH옥내','WLU4CH옥외','WLU옥내','WLU옥외',
    '전기예열','CriticalPoint','LineStopping'
  ];
  const rows = p.qtyRows.map(r=>[
    r.do엽,r.인입명,r.권역,r.블록,r.신규철거,r.메인분기인입,r.구간상태,r.주야,r.관경,
    r.관로길이,r.보도길이,r.bend90,r.bend22,r.bend11,r.ventA,r.ventB,
    r.tee,r.핫태핑,r.reducer,r.하부밸브,r.알루미늄사다리,r.인출단관,
    r.endCap,r.보온관,r.추가용접,r.tpIn,r.tpOut,
    r.wlu2in,r.wlu2out,r.wlu4in,r.wlu4out,r.wluIn,r.wluOut,
    r.전기예열,r.critical,r.lineStopping
  ]);
  const ws = XLSX.utils.aoa_to_sheet([header,...rows]);
  ws['!cols'] = header.map((_,i)=>({wch:i<9?12:8}));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '도엽별물량');
  const commonRows = buildCommonExportRows(p);
  if(commonRows.length){
    const ws2 = XLSX.utils.aoa_to_sheet(commonRows);
    XLSX.utils.book_append_sheet(wb, ws2, '공통물량');
  }
  const today = new Date();
  const ds = today.getFullYear()+String(today.getMonth()+1).padStart(2,'0')+String(today.getDate()).padStart(2,'0');
  XLSX.writeFile(wb, `${p.name}_물량산출_${ds}.xlsx`);
  toast('✅ 엑셀 내보내기 완료');
}

/* ══════════════════════════════════════════
   공통물량
══════════════════════════════════════════ */
const COMMON_ITEMS = [
  {cat:'공사기간',                spec:'',                            unit:'개월', editable:false, directTotal:true},
  {cat:'신규대지 도면개수',        spec:'',                            unit:'개소', editable:false},
  {cat:'추가인입 도면개수',        spec:'',                            unit:'개소', editable:false},
  {cat:'가시설 구조검토',          spec:'기술사 날인',                  unit:'회',   editable:false, directTotal:true},
  {cat:'공사안내표지판',           spec:'',                            unit:'EA',   editable:false, directTotal:true},
  {cat:'미끄럼방지포장',           spec:'잡풀관리',                    unit:'M2',   editable:false},
  {cat:'차선도색',                spec:'지선도색 연장',                unit:'M',    editable:false},
  {cat:'횡단보도도색',             spec:'1칸(3m×0.45m)',              unit:'칸',   editable:false},
  {cat:'경계석 설치복구',          spec:'',                            unit:'EA',   editable:false},
  {cat:'중앙부리대 설치복구',      spec:'',                            unit:'EA',   editable:false},
  {cat:'볼라드 설치/철거',         spec:'',                            unit:'EA',   editable:false},
  {cat:'정원석 설치/철거',         spec:'L=30m, H=1m, B=0.3m',       unit:'EA',   editable:false},
  {cat:'차선규제봉 설치/철거',     spec:'',                            unit:'EA',   editable:false},
  {cat:'도로표지병 설치/철거',     spec:'',                            unit:'EA',   editable:false},
  {cat:'하천부 위험표지판',        spec:'',                            unit:'EA',   editable:false},
  {cat:'관로임시보호표시기',       spec:'직접 400mm×300mm',            unit:'EA',   editable:false},
  {cat:'초화합식재',               spec:'길내8cm(16주/M2)',            unit:'M2',   editable:false},
  {cat:'관목이식(현장내이식)',     spec:'나무높이 H0.3미만',            unit:'주',   editable:false},
  {cat:'관목이식(현장내이식)',     spec:'나무높이 H0.3~0.7',           unit:'주',   editable:false},
  {cat:'수목이식(현장내이식)',     spec:'흉고직경B10',                 unit:'주',   editable:false},
  {cat:'수목이식(현장내이식)',     spec:'흉고직경B20',                 unit:'주',   editable:false},
  {cat:'관목이식(가식장이식)',     spec:'나무높이 H0.3미만',            unit:'주',   editable:false},
  {cat:'관목이식(가식장이식)',     spec:'나무높이 H0.3~0.7',           unit:'주',   editable:false},
  {cat:'수목이식(가식장이식)',     spec:'흉고직경B10',                 unit:'주',   editable:false},
  {cat:'수목이식(가식장이식)',     spec:'흉고직경B20',                 unit:'주',   editable:false},
  {cat:'사무실 임차료',            spec:'',                            unit:'원',   editable:true,  comma:true},
  {cat:'부지 임차료',              spec:'',                            unit:'원',   editable:true,  comma:true},
  {cat:'지급수수료',               spec:'',                            unit:'원',   editable:true,  comma:true},
  {cat:'품질관리자',               spec:'',                            unit:'원',   editable:true,  comma:true, directTotal:true},
];

function renderCommonTable(){
  const p = G.designs.find(x=>x.id===G.curDesignId); if(!p) return;
  if(!p.commonData) p.commonData={};
  const chpCount = Number(document.getElementById('common-chp-count')?.value)||10;
  p.commonChpCount = chpCount;
  const blockNames = (p.qtyRows||[]).map(r=>r.블록||'').filter(b=>b.trim()!=='');
  const thead = document.getElementById('common-thead');
  const tbody = document.getElementById('common-tbody');
  if(!thead||!tbody) return;

  let thHtml = `<tr>
    <th class="label-col" style="min-width:140px">구분</th>
    <th style="min-width:100px">규격</th>
    <th style="min-width:40px">단위</th>
    <th style="min-width:60px;background:#FFF3CD;color:#856404">합계</th>`;
  for(let i=1;i<=chpCount;i++){
    const blockLabel = blockNames[i-1] || String(i);
    thHtml += `<th style="min-width:44px;font-size:8px">${blockLabel}</th>`;
  }
  thHtml += `</tr>`;
  thead.innerHTML = thHtml;

  tbody.innerHTML = COMMON_ITEMS.map((item,idx)=>{
    const key     = `${idx}_${item.cat}`;
    const rowData = p.commonData[key]||{};
    let total = 0;
    if(item.editable||item.directTotal){
      total = Number(rowData.total)||0;
    } else {
      for(let c=1;c<=chpCount;c++) total+=Number(rowData[`chp${c}`]||0);
    }
    let totalCell='';
    if(item.editable||item.directTotal){
      const dispVal   = item.comma ? fmtComma(rowData.total||'') : (rowData.total||'');
      const inputType = item.comma ? 'text' : 'number';
      totalCell = `<td class="sum-cell" style="background:#FFFDE7;padding:1px 3px">
        <input class="common-input editable" type="${inputType}"
          style="width:80px;text-align:right;background:transparent;border:none;outline:none;font-size:10px;font-family:inherit;color:var(--ora);font-weight:700"
          value="${dispVal}" placeholder="입력"
          oninput="if(${item.comma?'true':'false'}) this.value=fmtComma(unComma(this.value))"
          onchange="upCommon(${idx},'total',unComma(this.value))">
      </td>`;
    } else {
      totalCell = `<td class="sum-cell" id="pt-common-${idx}">${total||''}</td>`;
    }
    const savedSpec = rowData.spec !== undefined ? rowData.spec : item.spec;
    let cells = `<tr>
      <td class="cat-cell">${item.cat}</td>
      <td class="spec-cell" style="padding:1px 3px">
        <input class="common-input" type="text"
          style="width:95px;background:transparent;border:none;outline:none;font-size:10px;font-family:inherit;text-align:left"
          value="${savedSpec}"
          onchange="upCommonSpec(${idx}, this.value)">
      </td>
      <td class="unit-cell">${item.unit}</td>
      ${totalCell}`;
    if(item.editable||item.directTotal){
      cells += `<td colspan="${chpCount}" style="background:#FFFAF0;font-size:9px;color:var(--t3);text-align:center">합계 칸에 직접 입력</td>`;
    } else {
      for(let c=1;c<=chpCount;c++){
        const val = rowData[`chp${c}`]||'';
        cells += `<td style="text-align:center;padding:1px 2px">
          <input class="common-input" type="number" style="width:40px;text-align:center"
            value="${val}" onchange="upCommon(${idx},'chp${c}',this.value)">
        </td>`;
      }
    }
    cells += `</tr>`;
    return cells;
  }).join('');
}

function fmtComma(val){
  if(!val && val!==0) return '';
  const num = Number(String(val).replace(/,/g,''));
  if(isNaN(num)) return val;
  return num.toLocaleString('ko-KR');
}
function unComma(val){ return String(val).replace(/,/g,''); }

function upCommonSpec(idx, val){
  const p = G.designs.find(x=>x.id===G.curDesignId); if(!p) return;
  if(!p.commonData) p.commonData={};
  const item = COMMON_ITEMS[idx]; if(!item) return;
  const key  = `${idx}_${item.cat}`;
  if(!p.commonData[key]) p.commonData[key]={};
  p.commonData[key].spec = val;
}

function upCommon(idx, field, val){
  const p = G.designs.find(x=>x.id===G.curDesignId); if(!p) return;
  if(!p.commonData) p.commonData={};
  const item = COMMON_ITEMS[idx]; if(!item) return;
  const key  = `${idx}_${item.cat}`;
  if(!p.commonData[key]) p.commonData[key]={};
  p.commonData[key][field] = item.comma ? (Number(unComma(val))||0) : (Number(val)||0);
  if(!item.editable && !item.directTotal){
    const chpCount = Number(document.getElementById('common-chp-count')?.value)||10;
    let total=0;
    for(let c=1;c<=chpCount;c++) total+=Number(p.commonData[key][`chp${c}`]||0);
    const sumCell = document.getElementById(`pt-common-${idx}`);
    if(sumCell) sumCell.textContent = total||'';
  }
}

function buildCommonExportRows(p){
  if(!p||!p.commonData) return [];
  const chpCount = p.commonChpCount||10;
  const header   = ['구분','규격','단위','합계',...Array.from({length:chpCount},(_,i)=>`CHP${i+1}`)];
  const rows     = [header];
  COMMON_ITEMS.forEach((item,idx)=>{
    const key     = `${idx}_${item.cat}`;
    const rowData = p.commonData[key]||{};
    let total=0; const chpVals=[];
    if(item.editable){
      total = Number(rowData.total)||0;
      for(let c=1;c<=chpCount;c++) chpVals.push('');
    } else {
      for(let c=1;c<=chpCount;c++){
        const v=Number(rowData[`chp${c}`]||0); total+=v; chpVals.push(v||'');
      }
    }
    const exportSpec = (rowData.spec !== undefined) ? rowData.spec : item.spec;
    rows.push([item.cat, exportSpec, item.unit, total||'', ...chpVals]);
  });
  return rows;
}

window.INPUT_AMOUNT_READY = true;
console.log('✅ input_amount.js 로드 완료');