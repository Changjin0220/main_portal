/* ═══════════════════════════════════════════════════════════
   calc-earth-unit.js  v9
   기초단위량 탭 + 산출단위량 탭 (비파괴 우측 2개 별도탭)
═══════════════════════════════════════════════════════════ */

const PIPE_OD = {
  1100:1.300, 1000:1.200, 900:1.100, 850:1.100,
  800:1.000,  750:0.950,  700:0.900, 650:0.850,
  600:0.800,  550:0.710,  500:0.710, 450:0.630,
  400:0.560,  350:0.500,  300:0.450, 250:0.400,
  200:0.315,  150:0.250,  125:0.225, 100:0.200,
  80:0.160,   65:0.140,   50:0.125,  40:0.110,
  32:0.110,   25:0.090,
};

const ALL_PIPES = [
  1100,1000,900,850,800,750,700,
  650,600,550,500,450,400,350,300,
  250,200,150,125,100,80,65,50,40,32,25
];

const C  = 0.89;
const AL = 1.595;

function _getOD(pipe)  { return PIPE_OD[pipe] || 0; }
function _getGap(pipe) {
  if(pipe >= 700) return 0.40;
  if(pipe >= 450) return 0.30;
  if(pipe >= 150) return 0.25;
  if(pipe >= 100) return 0.20;
  if(pipe >= 50)  return 0.15;
  return 0.10;
}
function _getD1(pipe)  { return pipe >= 700 ? 0.20 : 0.10; }
function _getD2()      { return 0.20; }
function _getD3()      { return 0.20; }
function _getTP_tosa(pipe)   { return pipe >= 300 ? 1.500 : 1.200; }
function _getTP_pojang(pipe) { return pipe >= 300 ? 2.000 : 1.500; }
function _getAlpha_tosa(pipe){ return pipe >= 300 ? 0.5   : 0.3;   }
function _getL(pipe){
  return _r2(_getOD(pipe)*2 + _getGap(pipe) + _getD3()*2);
}
function _r2(v){ return Math.round((v||0)*100)/100; }
function _r3(v){ return Math.round((v||0)*1000)/1000; }
function _r4(v){ return Math.round((v||0)*10000)/10000; }
function _getWeldD(pipe){ return pipe >= 700 ? 0.3 : 0.4; }

/* ── 계산 함수들 ── */
function calcUnitTosa(pipe){
  const OD = _getOD(pipe); if(!OD) return null;
  const d1 = _getD1(pipe), d2=_getD2(), d3=_getD3();
  const A  = _getGap(pipe);
  const TP = _getTP_tosa(pipe);
  const α  = _getAlpha_tosa(pipe);
  const L  = _getL(pipe);
  const H  = TP + d1 + OD; // 엑셀 I열: 반올림 없음(원본 그대로)
  const L1 = _r3(L + α*d1*2);
  const L2 = _r3(L + α*(d1+OD+d2)*2);
  const L3 = _r3(L + α*H*2);
  const A2 = _r2(Math.PI * Math.pow(OD/2,2) * 2);
  const 터파기   = _int2((L+L3)/2 * H);
  const 모래1    = _int2((L+L1)/2 * d1);
  const 모래2    = _int2((L1+L2)/2*(OD+d2) - A2);
  const 되메우기 = _int2(터파기 - 모래1 - 모래2 - A2);
  const 잔토     = _int2(터파기 - 되메우기/C);
  return { pipe,OD,A,d1,d2,d3,TP,α,L,H,L1,L2,L3,A2,터파기,모래1,모래2,되메우기,잔토,바닥:L };
}

function _int2(v){ return Math.floor((v||0)*100)/100; } // 엑셀 INT(x*100)/100 (절사)

// 포장구간 타입별 상수 (참고 '토공수량산출기준' 파일에서 그대로 추출)
// layers = [t1(표층/슬래브), t2(중층), t3(기층), t4(입도조정기층), t5(보조기층), t6(동상방지층)]
const POJANG_PARAMS = {
  // 대도로/중도로/콘크리트: 프로젝트 엑셀이 실제로 참조하는 표가 기울기=0(수직굴착) 표임을
  // 원본 확인 후 재확정(터파기 단위량 자체도 포함). 투수콘/보도는 기울기=0 표가 아예 없어
  // 기존 경사(0.3) 표 그대로 사용.
  대도로:  { layers:[0.05,0.06,0.10,0,   0.40,0.39], lenFactor:0.7, boSign:-1, α:0   },
  중도로:  { layers:[0.05,0,   0.15,0,   0.40,0.39], lenFactor:0.7, boSign:-1, α:0   },
  콘크리트:{ layers:[0.20,0,   0,   0,   0.20,0   ], lenFactor:1.0, boSign:-1, α:0   },
  // 투수콘/보도: 기울기=0 표가 없어 경사(0.3/0.2, 300A 기준) 표 사용 — 300A 미만은 0.2로 낮아짐
  투수콘:  { layers:[0.07,0,   0,   0.10,0.03,0   ], lenFactor:1.0, boSign:-1, reuse:true },
  보도:    { layers:[0.06,0,   0,   0.03,0.10,0   ], lenFactor:1.0, boSign:+1, reuse:true },
};
// 대도로/중도로/콘크리트/투수콘/보도 모두 되메우기가 구입모래라 굴착토 재사용 없음(잔토=터파기 그대로)
const POJANG_LEN_FACTOR = Object.fromEntries(Object.entries(POJANG_PARAMS).map(([k,v])=>[k,v.lenFactor]));

function calcUnitPojang(pipe, ground, isDemolition){
  const OD = _getOD(pipe); if(!OD) return null;
  const d1 = _getD1(pipe), d2=_getD2(), d3=_getD3();
  const A  = _getGap(pipe);
  const TP = _getTP_pojang(pipe);
  const P  = POJANG_PARAMS[ground] || POJANG_PARAMS['대도로'];
  // 대도로/중도로/콘크리트: 항상 0(수직, 기울기=0 표 사용 확인됨)
  // 투수콘/보도: 300A 이상 0.3, 미만 0.2 (참고파일에서 TP와 같은 구간에서 함께 낮아짐 확인)
  const α  = (ground==='투수콘'||ground==='보도') ? (pipe>=300?0.3:0.2) : 0;
  const L  = _getL(pipe);                    // G: 바닥폭
  const H  = TP + d1 + OD; // 엑셀 I열: 반올림 없음(원본 그대로)               // I: 터파기깊이
  const N  = _r3(L + 2*α*H);                  // L3: 터파기폭
  const K  = _r3(L + d1*α*2);                 // L1
  const M  = _r3(L + α*(OD+d1+d2)*2);         // L2
  const A2 = _r2(Math.PI * Math.pow(OD/2,2) * 2);

  let [t1,t2,t3,t4,t5,t6] = P.layers;
  // 참고파일 '배관철거_포장구간': 신규와 t1~t4는 동일하나 보조기층(t5)만 0.40→0.15로 축소
  if(isDemolition) t5 = 0.15;
  const U=_r3(N-2*t1*α), V=_r3(U-2*t2*α), W=_r3(V-2*t3*α);
  const X=_r3(W-2*t4*α), Y=_r3(X-2*t5*α), Z=_r3(Y-2*t6*α);

  const 터파기   = _int2((H-t1-t2-t3) * (L+W)/2);
  const 모래1    = _int2(d1 * (L+K)/2);
  const 모래2    = _int2((OD+d2) * (K+M)/2 - A2);
  const 되메우기 = _int2((H-(OD+d1+d2+t1+t2+t3+t4+t5+t6)) * (M+Z)/2);
  // 투수콘만 굴착토 재사용(터파기-되메우기/0.89), 나머지 4종은 전량 잔토
  const 잔토 = P.reuse ? _int2(터파기 - 되메우기/C) : 터파기;

  return { pipe,OD,A,d1,d2,d3,TP,α,L,H,N,A2,터파기,모래1,모래2,되메우기,잔토,바닥:L,
    lenFactor: P.lenFactor, boSign: P.boSign };
}

// 암구간 전용 단위량 (기울기 0.2, 잔토 재사용 없음 — 참고파일 '암구간' 시트)
function calcUnitAm(pipe){
  const OD = _getOD(pipe); if(!OD) return null;
  const d1 = _getD1(pipe), d2=_getD2(), d3=_getD3();
  const A  = _getGap(pipe);
  const TP = pipe>=250 ? 1.5 : 1.2; // 암구간 전용 TP 기준(250A, 토사구간의 300A와 다름)
  const α  = pipe>=300 ? 0.2 : 0.1; // 암구간 전용 기울기(300A 기준)
  const L  = _getL(pipe);
  const H  = TP + d1 + OD; // 엑셀 I열: 반올림 없음(원본 그대로)
  const L1 = _r3(L + α*d1*2);
  const L2 = _r3(L + α*(d1+OD+d2)*2);
  const L3 = _r3(L + α*H*2);
  const A2 = _r2(Math.PI * Math.pow(OD/2,2) * 2);
  const 터파기   = _int2((L+L3)/2 * H);
  const 모래1    = _int2((L+L1)/2 * d1);
  const 모래2    = _int2((L1+L2)/2*(OD+d2) - A2);
  const 되메우기 = _int2(터파기 - 모래1 - 모래2 - A2);
  const 잔토     = 터파기; // 암구간은 재사용 없음
  return { pipe,OD,A,d1,d2,d3,TP,α,L,H,L1,L2,L3,A2,터파기,모래1,모래2,되메우기,잔토,바닥:L };
}

function calcWeldTosa(pipe){
  const OD=_getOD(pipe); if(!OD) return null;
  const α=_getAlpha_tosa(pipe), L=_getL(pipe), D=_getWeldD(pipe);
  const E=_r2(L+0.3*2), F=_r2(0.3/α);
  const 추가터파기=Math.floor((D*E+0.3*F)*AL*100)/100;
  return { pipe,D,E,F,AL,추가터파기,추가모래:추가터파기,잔토량:추가터파기,추가바닥면다짐:0.96 };
}

function calcWeldPojang(pipe){
  const OD=_getOD(pipe); if(!OD) return null;
  const L=_getL(pipe), D=_getWeldD(pipe);
  const E=_r2(L+D*2);
  const 추가터파기=Math.floor(D*E*AL*100)/100;
  return { pipe,D,E,AL,추가터파기,추가모래:추가터파기,잔토량:추가터파기,추가바닥면다짐:0.96 };
}

const POJANG_GROUNDS=['대도로','중도로','콘크리트','보도','투수콘'];
function isPojang(ground){ return POJANG_GROUNDS.includes(ground); }
function getUnitRow(pipe,ground,sinkuChulgeo){
  const n=parseInt(String(pipe).replace(/\D/g,''))||0;
  if(ground==='암') return calcUnitAm(n);
  const isDemolition = (sinkuChulgeo==='철거');
  return isPojang(ground)?calcUnitPojang(n,ground,isDemolition):calcUnitTosa(n);
}
function getWeldUnitRow(pipe,ground){
  const n=parseInt(String(pipe).replace(/\D/g,''))||0;
  return isPojang(ground)?calcWeldPojang(n):calcWeldTosa(n);
}

/* ═══════════════════════════════════════════════════════════
   메인 렌더링 진입점
═══════════════════════════════════════════════════════════ */
function renderUnitTable(){
  const el=document.getElementById('cst-단위량');
  if(!el) return;

  el.innerHTML=`
    <div class="tab-bar" style="max-width:340px;margin-bottom:12px" id="unit-main-tab">
      <div class="tab-btn on" data-tab="unit-base-wrap">기초단위량</div>
      <div class="tab-btn" data-tab="unit-calc-wrap">산출단위량</div>
    </div>
    <div id="unit-base-wrap"></div>
    <div id="unit-calc-wrap" style="display:none"></div>
  `;

  document.getElementById('unit-main-tab').querySelectorAll('.tab-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
      document.getElementById('unit-main-tab').querySelectorAll('.tab-btn')
        .forEach(b=>b.classList.remove('on'));
      btn.classList.add('on');
      ['unit-base-wrap','unit-calc-wrap'].forEach(id=>{
        document.getElementById(id).style.display=
          (id===btn.dataset.tab)?'block':'none';
      });
      if(btn.dataset.tab==='unit-base-wrap') renderUnitBase();
      else renderUnitCalc();
    });
  });

  renderUnitBase();
}

/* ═══════════════════════════════════════════════════════════
   기초단위량 탭
═══════════════════════════════════════════════════════════ */
function renderUnitBase(){
  const el=document.getElementById('unit-base-wrap');
  if(!el||el.dataset.rendered) return;
  el.dataset.rendered='1';

  const SUB_TABS=[
    {id:'ubase-tosa',   label:'토사구간'},
    {id:'ubase-pojang', label:'포장구간'},
    {id:'ubase-weld-t', label:'용접부 (토사)'},
    {id:'ubase-weld-p', label:'용접부 (포장)'},
  ];

  el.innerHTML=`
    <div class="tab-bar" style="max-width:560px;margin-bottom:12px" id="unit-base-tab">
      ${SUB_TABS.map((t,i)=>`
        <div class="tab-btn${i===0?' on':''}" data-tab="${t.id}">${t.label}</div>
      `).join('')}
    </div>
    ${SUB_TABS.map((t,i)=>`
      <div id="${t.id}" style="${i===0?'':'display:none'}"></div>
    `).join('')}
  `;

  document.getElementById('unit-base-tab').querySelectorAll('.tab-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
      document.getElementById('unit-base-tab').querySelectorAll('.tab-btn')
        .forEach(b=>b.classList.remove('on'));
      btn.classList.add('on');
      SUB_TABS.forEach(t=>{
        document.getElementById(t.id).style.display=
          (t.id===btn.dataset.tab)?'grid':'none';
      });
    });
  });

  /* 각 탭 내용 초기 렌더 */
  renderBaseTosa();
  renderBasePojang();
  renderBaseWeldT();
  renderBaseWeldP();

  /* 첫 탭만 표시 */
  document.getElementById('ubase-tosa').style.display='grid';
  ['ubase-pojang','ubase-weld-t','ubase-weld-p'].forEach(id=>{
    document.getElementById(id).style.display='none';
  });
}

/* ── 공통 레이아웃: 좌측SVG + 우측테이블 ── */
function _baseLayout(containerId, svgHtml, tableHtml){
  const el = typeof containerId === 'string'
    ? document.getElementById(containerId)
    : containerId;  // 엘리먼트 직접 전달도 허용
  if(!el) return;
  el.style.display='grid';
  el.style.gridTemplateColumns='minmax(420px, 500px) minmax(0, 1fr)';
  el.style.gap='18px';
  el.style.alignItems='flex-start';
  el.innerHTML=`
    <div class="unit-section-card unit-diagram-panel">${svgHtml}</div>
    <div class="unit-section-card unit-table-panel">
      ${tableHtml}
    </div>
  `;
  _bindUnitDimHover(el);
}

function _bindUnitDimHover(scope){
  const clear = () => scope.querySelectorAll('.unit-dim-hit').forEach(x=>x.classList.remove('unit-dim-hit'));
  scope.querySelectorAll('[data-dim]').forEach(node=>{
    node.addEventListener('mouseenter',()=>{
      const dim = node.dataset.dim;
      clear();
      scope.querySelectorAll(`[data-dim="${dim}"]`).forEach(x=>x.classList.add('unit-dim-hit'));
    });
    node.addEventListener('mouseleave', clear);
  });
}

function _tdDim(dim, v, extra=''){
  const n=Number(v);
  const disp=(v===null||v===undefined||v==='')?'-':
    (isNaN(n)?v:n.toFixed(4).replace(/\.?0+$/,'').padEnd(1));
  return `<td data-dim="${dim}" style="padding:3px 6px;border:1px solid #ddd;text-align:right;
    font-size:9px;${extra}">${disp}</td>`;
}
function _tdcDim(dim, v, extra=''){
  return `<td data-dim="${dim}" style="padding:3px 6px;border:1px solid #ddd;text-align:center;
    font-size:9px;${extra}">${v??'-'}</td>`;
}

function _thDim(dim, txt, extra=''){
  return `<th data-dim="${dim}" style="padding:4px 6px;border:1px solid #bbb;text-align:center;
    font-size:9px;font-weight:700;white-space:nowrap;line-height:1.35;${extra}">${txt}</th>`;
}

function _unitCaption(title, tone='green'){
  const cfg = {
    green:['#2E7D32','#F0F8F0'],
    blue:['#1565C0','#EEF3FC'],
    orange:['#E65100','#FEF4E8'],
    purple:['#4A3F7A','#F4ECF7']
  }[tone] || ['#2E7D32','#F0F8F0'];
  return `<div class="unit-diagram-title" style="color:${cfg[0]};background:${cfg[1]};border-left-color:${cfg[0]}">${title}</div>`;
}

/* id 대신 직접 컨테이너 id를 받는 래퍼들 */
function _renderBaseTosaInto(id){
  const svg=buildSVG_Tosa();
  const rows=ALL_PIPES.map(p=>{
    const r=calcUnitTosa(p); if(!r) return '';
    return `<tr>
      ${_tdc(p+'A','font-weight:700;color:#1565C0;')}
      ${_tdDim('OD',r.OD)}${_tdDim('A',r.A)}${_tdDim('d1',r.d1)}${_tdDim('d2',r.d2)}${_tdDim('d3',r.d3)}
      ${_tdDim('VAR',r.H,'color:#7B1FA2;font-weight:600;')}${_tdDim('alpha',r.α,'color:#E65100;')}
      ${_tdDim('L',r.L,'font-weight:600;')}${_tdDim('L1',r.L1)}${_tdDim('L2',r.L2)}
      ${_tdDim('L3',r.L3,'font-weight:600;')}
      ${_tdDim('H',r.H,'color:#C62828;font-weight:600;')}
      ${_tdDim('A2',r.A2,'color:#1565C0;')}
    </tr>`;
  }).join('');
  const table=`
    <div style="font-size:10px;font-weight:700;color:#2E7D32;margin-bottom:6px;
      padding:4px 10px;background:#E8F5E9;border-radius:5px;border-left:3px solid #2E7D32">
      📊 토사구간 관경별 기초단위량
    </div>
    <div style="display:flex;gap:12px;margin-bottom:8px;padding:6px 10px;
      background:#FFF8E1;border-radius:6px;border:1px solid #FFE082;font-size:9px;flex-wrap:wrap">
      <span>d2(상단모래)=<strong>0.20m</strong></span>
      <span>d3(관↔벽)=<strong>0.20m</strong></span>
      <span>C=<strong>0.89</strong></span>
      <span>※d1: 700A↑=0.20m / 미만=0.10m</span>
      <span>※α: 300A↑=0.5 / 미만=0.3</span>
    </div>
    <table style="border-collapse:collapse;font-size:9px;white-space:nowrap">
      <thead style="position:sticky;top:0;z-index:2">
        <tr style="background:#1B5E20;color:#fff">
          ${_th('관경')}${_thDim('OD','외경<br>(O.D)')}${_thDim('A','관간격<br>(A)')}
          ${_thDim('d1','하단모래<br>d1')}${_thDim('d2','상단모래<br>d2')}${_thDim('d3','측면여유<br>d3')}
          ${_thDim('VAR','굴착깊이<br>VAR','color:#CE93D8')}${_thDim('alpha','기울기<br>α','color:#FFCC80')}
          ${_thDim('L','바닥폭<br>L')}${_thDim('L1','모래1<br>상단폭 L1')}${_thDim('L2','모래3<br>상단폭 L2')}
          ${_thDim('L3','터파기폭<br>L3')}${_thDim('H','터파기깊이<br>H','color:#EF9A9A')}
          ${_thDim('A2','배관단면적<br>A2×2','color:#90CAF9')}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
  _baseLayout(id, svg, table);
}

function _renderBasePojangInto(id){
  const svg=buildSVG_Pojang();
  const rows=ALL_PIPES.map(p=>{
    const r=calcUnitPojang(p); if(!r) return '';
    return `<tr>
      ${_tdc(p+'A','font-weight:700;color:#1565C0;')}
      ${_tdDim('OD',r.OD)}${_tdDim('A',r.A)}${_tdDim('d1',r.d1)}${_tdDim('d2',r.d2)}${_tdDim('d3',r.d3)}
      ${_tdDim('VAR',r.H,'color:#7B1FA2;font-weight:600;')}${_tdcDim('alpha',r.α,'color:#E65100;')}
      ${_tdDim('L',r.L,'font-weight:600;')}
      ${_tdDim('H',r.H,'color:#C62828;font-weight:600;')}
      ${_tdDim('A2',r.A2,'color:#1565C0;')}
    </tr>`;
  }).join('');
  const table=`
    <div style="font-size:10px;font-weight:700;color:#1565C0;margin-bottom:6px;
      padding:4px 10px;background:#E3F2FD;border-radius:5px;border-left:3px solid #1565C0">
      📊 포장구간 관경별 기초단위량
    </div>
    <div style="display:flex;gap:12px;margin-bottom:8px;padding:6px 10px;
      background:#FFF8E1;border-radius:6px;border:1px solid #FFE082;font-size:9px;flex-wrap:wrap">
      <span>a 기준=<strong>700A 이상 0.20m / 미만 0.10m</strong></span>
      <span>d2=<strong>0.20m</strong></span><span>d3=<strong>0.20m</strong></span>
    </div>
    <table style="border-collapse:collapse;font-size:9px;white-space:nowrap">
      <thead style="position:sticky;top:0;z-index:2">
        <tr style="background:#0D47A1;color:#fff">
          ${_th('관경')}${_thDim('OD','외경<br>(O.D)')}${_thDim('A','관간격<br>(A)')}
          ${_thDim('d1','하단모래<br>d1')}${_thDim('d2','상단모래<br>d2')}${_thDim('d3','측면여유<br>d3')}
          ${_thDim('VAR','굴착깊이<br>VAR','color:#CE93D8')}${_thDim('alpha','기울기<br>α','color:#FFCC80')}
          ${_thDim('L','바닥폭<br>L')}
          ${_thDim('H','터파기깊이<br>H','color:#EF9A9A')}
          ${_thDim('A2','배관단면적<br>A2×2','color:#90CAF9')}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
  _baseLayout(id, svg, table);
}

function _renderBaseWeldTInto(id){
  const svg=buildSVG_WeldTosa();
  const rows=ALL_PIPES.map(p=>{
    const r=calcWeldTosa(p); if(!r) return '';
    const L=_getL(p);
    return `<tr>
      ${_tdc(p+'A','font-weight:700;color:#E65100;')}
      ${_tdDim('OD',_getOD(p))}${_tdDim('A',_getGap(p))}${_tdDim('L',L,'font-weight:600;')}
      ${_tdDim('a',r.D,'color:#7B1FA2;')}${_tdDim('Lp',r.E,'font-weight:600;')}
      ${_td(r.F)}${_tdDim('AL',r.AL,'color:#1565C0;')}
      ${_tdDim('excavation',r.추가터파기,'font-weight:700;color:#C62828;')}
      ${_td(r.추가모래,'color:#F57F17;')}
      ${_td(r.잔토량,'color:#880E4F;')}
      ${_td(r.추가바닥면다짐)}
    </tr>`;
  }).join('');
  const table=`
    <div style="font-size:10px;font-weight:700;color:#E65100;margin-bottom:6px;
      padding:4px 10px;background:#FFF3E0;border-radius:5px;border-left:3px solid #E65100">
      📊 용접부(토사구간) 개소당 기초단위량
    </div>
    <div style="padding:6px 10px;background:#FFF8E1;border-radius:6px;
      border:1px solid #FFE082;font-size:9px;margin-bottom:8px;display:flex;gap:12px;flex-wrap:wrap">
      <span>AL=<strong>${AL}m</strong>(고정)</span>
      <span>a(D≥700)=<strong>0.3m</strong></span>
      <span>a(D&lt;700)=<strong>0.4m</strong></span>
      <span>L'=L+0.3×2</span>
    </div>
    <table style="border-collapse:collapse;font-size:9px;white-space:nowrap">
      <thead style="position:sticky;top:0;z-index:2">
        <tr style="background:#BF360C;color:#fff">
          ${_th('관경')}${_thDim('OD','외경<br>(O.D)')}${_thDim('A','관간격<br>(A)')}${_thDim('L','바닥폭<br>L')}
          ${_thDim('a','추가깊이<br>a','color:#CE93D8')}${_thDim('Lp',"L'<br>(L+0.6)")}
          ${_th('F<br>(0.3/α)')}${_thDim('AL','AL','color:#90CAF9')}
          ${_thDim('excavation','추가터파기<br>(m³/개소)','color:#EF9A9A')}
          ${_th('추가모래<br>(m³/개소)','color:#FFE082')}
          ${_th('잔토량<br>(m³/개소)','color:#F8BBD9')}
          ${_th('추가바닥<br>면다짐(m²)')}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
  _baseLayout(id, svg, table);
}

function _renderBaseWeldPInto(id){
  const svg=buildSVG_WeldPojang();
  const rows=ALL_PIPES.map(p=>{
    const r=calcWeldPojang(p); if(!r) return '';
    const L=_getL(p);
    return `<tr>
      ${_tdc(p+'A','font-weight:700;color:#880E4F;')}
      ${_tdDim('OD',_getOD(p))}${_tdDim('A',_getGap(p))}${_tdDim('L',L,'font-weight:600;')}
      ${_tdDim('a',r.D,'color:#7B1FA2;')}${_tdDim('Lp',r.E,'font-weight:600;')}
      ${_tdDim('AL',r.AL,'color:#1565C0;')}
      ${_tdDim('excavation',r.추가터파기,'font-weight:700;color:#C62828;')}
      ${_td(r.추가모래,'color:#F57F17;')}
      ${_td(r.잔토량,'color:#880E4F;')}
      ${_td(r.추가바닥면다짐)}
    </tr>`;
  }).join('');
  const table=`
    <div style="font-size:10px;font-weight:700;color:#880E4F;margin-bottom:6px;
      padding:4px 10px;background:#FCE4EC;border-radius:5px;border-left:3px solid #880E4F">
      📊 용접부(포장구간) 개소당 기초단위량
    </div>
    <div style="padding:6px 10px;background:#FFF8E1;border-radius:6px;
      border:1px solid #FFE082;font-size:9px;margin-bottom:8px;display:flex;gap:12px;flex-wrap:wrap">
      <span>AL=<strong>${AL}m</strong>(열수축케이싱 보온부)</span>
      <span>a(D≥700)=<strong>0.3m</strong></span>
      <span>a(D&lt;700)=<strong>0.4m</strong></span>
      <span>L'=L+a×2</span>
    </div>
    <table style="border-collapse:collapse;font-size:9px;white-space:nowrap">
      <thead style="position:sticky;top:0;z-index:2">
        <tr style="background:#4A148C;color:#fff">
          ${_th('관경')}${_thDim('OD','외경<br>(O.D)')}${_thDim('A','관간격<br>(A)')}${_thDim('L','바닥폭<br>L')}
          ${_thDim('a','추가깊이<br>a','color:#CE93D8')}${_thDim('Lp',"L'<br>(L+a×2)")}
          ${_thDim('AL','AL','color:#90CAF9')}
          ${_thDim('excavation','추가터파기<br>(m³/개소)','color:#EF9A9A')}
          ${_th('추가모래<br>(m³/개소)','color:#FFE082')}
          ${_th('잔토량<br>(m³/개소)','color:#F8BBD9')}
          ${_th('추가바닥<br>면다짐(m²)')}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
  _baseLayout(id, svg, table);
}

function _renderUnitCalcInto(el){
  const thS='border:1px solid #bbb;padding:3px 5px;text-align:center;'
           +'font-size:9px;font-weight:600;white-space:nowrap;';
  const thS2='border:1px solid #bbb;padding:3px 4px;text-align:center;'
            +'font-size:9px;font-weight:600;white-space:nowrap;line-height:1.4;';

  const fv=(v,dec=2)=>{
    if(v===undefined||v===null) return '-';
    const n=Number(v);
    if(isNaN(n)) return '-';
    return `<span style="${n<0?'color:#DC2626;':''}">${n.toFixed(dec)}</span>`;
  };

  let html=`
  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
    <div style="display:flex;gap:6px;flex-wrap:wrap">
      <span style="font-size:10px;background:#E8F5E9;color:#2E7D32;padding:2px 8px;border-radius:10px">포장제외구간 배관부</span>
      <span style="font-size:10px;background:#E3F2FD;color:#1565C0;padding:2px 8px;border-radius:10px">포장구간 배관부</span>
      <span style="font-size:10px;background:#FFF3E0;color:#E65100;padding:2px 8px;border-radius:10px">포장제외 용접부(개소당)</span>
      <span style="font-size:10px;background:#FCE4EC;color:#880E4F;padding:2px 8px;border-radius:10px">포장구간 용접부(개소당)</span>
    </div>
    <button class="btn-ghost" style="font-size:10px;padding:4px 10px" onclick="exportUnitExcel()">⬇ 엑셀</button>
  </div>
  <div style="overflow-x:auto;max-height:75vh;overflow-y:auto">
  <table style="border-collapse:collapse;font-size:9px;min-width:1800px">
    <thead style="position:sticky;top:0;z-index:10">
      <tr>
        <th rowspan="2" style="${thS}background:#F0F4FF;min-width:45px">관경</th>
        <th rowspan="2" style="${thS}background:#F0F4FF;min-width:40px">외경</th>
        <th rowspan="2" style="${thS}background:#F0F4FF;min-width:35px">관간격</th>
        <th rowspan="2" style="${thS}background:#F0F4FF;min-width:40px">바닥폭</th>
        <th colspan="8" style="${thS}background:#E8F5E9;color:#2E7D32">포장제외구간 배관부 (m당)</th>
        <th colspan="21" style="${thS}background:#E3F2FD;color:#1565C0">포장구간 배관부 (m당)</th>
        <th colspan="4" style="${thS}background:#FFF3E0;color:#E65100">포장제외 용접부 (개소당)</th>
        <th colspan="4" style="${thS}background:#FCE4EC;color:#880E4F">포장구간 용접부 (개소당)</th>
      </tr>
      <tr>
        ${['굴착깊이','기울기','터파기깊이','터파기','모래1','모래2','되메우기','잔토처리']
          .map(h=>`<th style="${thS2}background:#E8F5E9;color:#2E7D32;min-width:44px">${h}</th>`).join('')}
        ${['굴착깊이','기울기','터파기깊이','터파기','모래1','모래2',
           '되메우기<br>(모래)','잔토량',
           '포장철거<br>(대)','포장철거<br>(중)','콘크리트<br>철거','투수콘<br>철거','보도블럭<br>설치/철거',
           '바닥면<br>다짐',
           'ASP표층<br>(5CM)','ASP중층<br>(15CM)','ASP기층<br>(15CM)',
           '보조기층<br>(40~30CM)','동상방지층<br>(39CM)','프라임<br>코팅','텍코팅<br>2회']
          .map(h=>`<th style="${thS2}background:#E3F2FD;color:#1565C0;min-width:44px">${h}</th>`).join('')}
        ${['추가터파기','추가모래','잔토량','추가바닥다짐']
          .map(h=>`<th style="${thS2}background:#FFF3E0;color:#E65100;min-width:44px">${h}</th>`).join('')}
        ${['추가터파기','추가모래','잔토량','추가바닥다짐']
          .map(h=>`<th style="${thS2}background:#FCE4EC;color:#880E4F;min-width:44px">${h}</th>`).join('')}
      </tr>
    </thead>
    <tbody>`;

  ALL_PIPES.forEach((pipe,idx)=>{
    const T  = calcUnitTosa(pipe);
    const P  = calcUnitPojang(pipe);
    const WT = calcWeldTosa(pipe);
    const WP = calcWeldPojang(pipe);
    if(!T||!P||!WT||!WP) return;

    const P모래2합 = _r2((P.모래2||0)+(P.모래3||0));

    /* 포장구간 항목별 단위량 */
    const 대도로철거  = _r2(P.바닥 * (0.05+0.15+0.15));
    const 중도로철거  = _r2(P.바닥 * (0.05+0.20));
    const 콘크리트철거= _r2(P.바닥 * 0.20);
    const 투수콘철거  = _r2(P.바닥 * 0.07);
    const 보도블럭    = _r2(P.바닥);
    const 바닥다짐    = _r2(P.바닥);
    const ASP표층     = _r2(P.바닥);
    const ASP중층     = _r2(P.바닥);
    const ASP기층     = _r2(P.바닥);
    const 보조기층    = _r2(P.바닥);
    const 동상방지    = _r2(P.바닥);
    const 프라임      = _r2(P.바닥);
    const 텍코팅      = _r2(P.바닥);

    const bg = idx%2===0 ? '#FFFFFF' : '#F9FAFB';

    const td=(v,bgc,dec=2)=>
      `<td style="border:1px solid #ddd;padding:2px 4px;text-align:right;background:${bgc||bg}">${fv(v,dec)}</td>`;
    const tdc=(v,bgc,fw,dec=2)=>
      `<td style="border:1px solid #ddd;padding:2px 4px;text-align:center;background:${bgc||bg};font-weight:${fw||'normal'}">${fv(v,dec)}</td>`;

    html+=`<tr style="background:${bg}">
      <td style="border:1px solid #ddd;padding:2px 5px;text-align:center;font-weight:700;font-size:10px">${pipe}</td>
      ${tdc(T.OD,  bg,       'normal', 2)}
      ${tdc(T.A,   bg,       'normal', 1)}
      ${tdc(T.L,   bg,       '600',    2)}
      ${tdc(T.TP,  '#F1F8E9','normal', 2)}
      ${tdc(T.α,   '#F1F8E9','normal', 1)}
      ${tdc(T.H,   '#F1F8E9','normal', 2)}
      ${td(T.터파기,   '#F1F8E9', 2)}
      ${td(T.모래1,    '#F1F8E9', 2)}
      ${td(T.모래2,    '#F1F8E9', 2)}
      ${td(T.되메우기, '#F1F8E9', 2)}
      ${td(T.잔토,     '#F1F8E9', 2)}
      ${tdc(P.TP,  '#E8F4FD','normal', 2)}
      ${tdc(P.α,   '#E8F4FD','normal', 1)}
      ${tdc(P.H,   '#E8F4FD','normal', 2)}
      ${td(P.터파기,   '#E8F4FD', 2)}
      ${td(P.모래1,    '#E8F4FD', 2)}
      ${td(P모래2합,   '#E8F4FD', 2)}
      ${td(P.되메우기, '#E8F4FD', 2)}
      ${td(P.잔토,     '#E8F4FD', 2)}
      ${td(대도로철거,   '#DCEEFB', 2)}
      ${td(중도로철거,   '#DCEEFB', 2)}
      ${td(콘크리트철거, '#DCEEFB', 2)}
      ${td(투수콘철거,   '#DCEEFB', 2)}
      ${td(보도블럭,     '#DCEEFB', 2)}
      ${td(바닥다짐,     '#E8F4FD', 2)}
      ${td(ASP표층,      '#E8F4FD', 2)}
      ${td(ASP중층,      '#E8F4FD', 2)}
      ${td(ASP기층,      '#E8F4FD', 2)}
      ${td(보조기층,     '#E8F4FD', 2)}
      ${td(동상방지,     '#E8F4FD', 2)}
      ${td(프라임,       '#E8F4FD', 2)}
      ${td(텍코팅,       '#E8F4FD', 2)}
      ${td(WT.추가터파기,      '#FFF8F0', 2)}
      ${td(WT.추가모래,        '#FFF8F0', 2)}
      ${td(WT.잔토량,          '#FFF8F0', 2)}
      ${tdc(WT.추가바닥면다짐, '#FFF8F0', 'normal', 2)}
      ${td(WP.추가터파기,      '#FDEEF2', 2)}
      ${td(WP.추가모래,        '#FDEEF2', 2)}
      ${td(WP.잔토량,          '#FDEEF2', 2)}
      ${tdc(WP.추가바닥면다짐, '#FDEEF2', 'normal', 2)}
    </tr>`;
  });

  html+=`</tbody></table></div>`;
  el.innerHTML=html;
}

/* ── 공통 테이블 스타일 ── */
function _th(txt,extra=''){
  return `<th style="padding:5px 7px;border:1px solid #bbb;text-align:center;
    font-size:9px;font-weight:600;white-space:nowrap;line-height:1.4;${extra}">${txt}</th>`;
}
function _td(v,extra=''){
  const n=Number(v);
  const disp=(v===null||v===undefined||v==='')?'-':
    (isNaN(n)?v:n.toFixed(4).replace(/\.?0+$/,'').padEnd(1));
  return `<td style="padding:3px 6px;border:1px solid #ddd;text-align:right;
    font-size:9px;${extra}">${disp}</td>`;
}
function _tdc(v,extra=''){
  return `<td style="padding:3px 6px;border:1px solid #ddd;text-align:center;
    font-size:9px;${extra}">${v??'-'}</td>`;
}

/* ════════════════════════════════════════
   토사구간 기초단위량
════════════════════════════════════════ */
function renderBaseTosa(){
  const svg=buildSVG_Tosa();
  const rows=ALL_PIPES.map(p=>{
    const r=calcUnitTosa(p); if(!r) return '';
    return `<tr>
      ${_tdc(p+'A','font-weight:700;color:#1565C0;')}
      ${_td(r.OD)}
      ${_td(r.A)}
      ${_td(r.d1)}
      ${_td(r.d2)}
      ${_td(r.d3)}
      ${_td(r.H,'color:#7B1FA2;font-weight:600;')}
      ${_td(r.α,'color:#E65100;')}
      ${_td(r.L,'font-weight:600;')}
      ${_td(r.L1)}
      ${_td(r.L2)}
      ${_td(r.L3,'font-weight:600;')}
      ${_td(r.H,'color:#C62828;font-weight:600;')}
      ${_td(r.A2,'color:#1565C0;')}
    </tr>`;
  }).join('');

  const table=`
    <div style="font-size:10px;font-weight:700;color:#2E7D32;margin-bottom:6px;
      padding:4px 10px;background:#E8F5E9;border-radius:5px;border-left:3px solid #2E7D32">
      📊 토사구간 관경별 기초단위량 (고정값 · 참조용)
    </div>
    <div style="display:flex;gap:12px;margin-bottom:8px;padding:6px 10px;
      background:#FFF8E1;border-radius:6px;border:1px solid #FFE082;font-size:9px;flex-wrap:wrap">
      <span>d2(상단모래) = <strong style="color:var(--red)">0.20m</strong></span>
      <span>d3(관↔벽) = <strong style="color:var(--red)">0.20m</strong></span>
      <span>다짐도 C = <strong style="color:var(--red)">0.89</strong></span>
      <span>※ d1은 관경 700A 이상 0.20m / 미만 0.10m</span>
      <span>※ 기울기α: 300A 이상 0.5 / 미만 0.3</span>
    </div>
    <table style="border-collapse:collapse;font-size:9px;white-space:nowrap;width:100%">
      <thead style="position:sticky;top:0;z-index:2">
        <tr style="background:#1B5E20;color:#fff">
          ${_th('관경','min-width:46px')}
          ${_th('외경<br>(O.D)','min-width:44px')}
          ${_th('관간격<br>(A)','min-width:44px')}
          ${_th('하단모래<br>d1','min-width:40px')}
          ${_th('상단모래<br>d2','min-width:40px')}
          ${_th('측면여유<br>d3','min-width:40px')}
          ${_th('VAR<br>굴착깊이','min-width:44px;color:#CE93D8')}
          ${_th('기울기α','min-width:40px;color:#FFCC80')}
          ${_th('L<br>바닥폭','min-width:44px')}
          ${_th('L1<br>모래1상단폭','min-width:52px')}
          ${_th('L2<br>모래3상단폭','min-width:52px')}
          ${_th('L3<br>터파기폭','min-width:52px')}
          ${_th('H<br>터파기깊이','min-width:52px;color:#EF9A9A')}
          ${_th('A2<br>배관단면적×2','min-width:56px;color:#90CAF9')}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;

  _baseLayout('ubase-tosa', svg, table);
}

/* ════════════════════════════════════════
   포장구간 기초단위량
════════════════════════════════════════ */
function renderBasePojang(){
  const svg=buildSVG_Pojang();
  const rows=ALL_PIPES.map(p=>{
    const r=calcUnitPojang(p); if(!r) return '';
    return `<tr>
      ${_tdc(p+'A','font-weight:700;color:#1565C0;')}
      ${_td(r.OD)}
      ${_td(r.A)}
      ${_td(r.d1)}
      ${_td(r.d2)}
      ${_td(r.d3)}
      ${_td(r.H,'color:#7B1FA2;font-weight:600;')}
      ${_tdc(r.α,'color:#E65100;')}
      ${_td(r.L,'font-weight:600;')}
      ${_td(r.H,'color:#C62828;font-weight:600;')}
      ${_td(r.A2,'color:#1565C0;')}
    </tr>`;
  }).join('');

  const pavInfo=`
    <div style="margin-top:10px;padding:8px 10px;background:#E3F2FD;border-radius:6px;
      border:1px solid #90CAF9;font-size:9px">
      <div style="font-weight:700;color:#1565C0;margin-bottom:4px">포장층 기초두께</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px">
        <span>대도로: 표층 5cm / 중층 15cm / 기층 15cm</span>
        <span>중도로: 표층 5cm / 기층 20cm</span>
        <span>공통: 보조기층 30cm / 동상방지층 20cm</span>
        <span>콘크리트: 포장 20cm</span>
        <span>보도: 블럭 8cm / 쇄석기층 10cm</span>
        <span>투수콘: 투수콘 7cm / 쇄석기층 10cm</span>
      </div>
    </div>`;

  const table=`
    <div style="font-size:10px;font-weight:700;color:#1565C0;margin-bottom:6px;
      padding:4px 10px;background:#E3F2FD;border-radius:5px;border-left:3px solid #1565C0">
      📊 포장구간 관경별 기초단위량 (고정값 · 참조용)
    </div>
    <div style="display:flex;gap:12px;margin-bottom:8px;padding:6px 10px;
      background:#FFF8E1;border-radius:6px;border:1px solid #FFE082;font-size:9px;flex-wrap:wrap">
      <span>포장구간 기울기α = <strong style="color:var(--red)">0 (수직)</strong></span>
      <span>d2(상단모래) = <strong style="color:var(--red)">0.20m</strong></span>
      <span>d3(관↔벽) = <strong style="color:var(--red)">0.20m</strong></span>
    </div>
    <table style="border-collapse:collapse;font-size:9px;white-space:nowrap;width:100%">
      <thead style="position:sticky;top:0;z-index:2">
        <tr style="background:#0D47A1;color:#fff">
          ${_th('관경','min-width:46px')}
          ${_th('외경<br>(O.D)','min-width:44px')}
          ${_th('관간격<br>(A)','min-width:44px')}
          ${_th('하단모래<br>d1','min-width:40px')}
          ${_th('상단모래<br>d2','min-width:40px')}
          ${_th('측면여유<br>d3','min-width:40px')}
          ${_th('VAR<br>굴착깊이','min-width:44px;color:#CE93D8')}
          ${_th('기울기α','min-width:40px;color:#FFCC80')}
          ${_th('L<br>바닥폭','min-width:44px')}
          ${_th('H<br>터파기깊이','min-width:52px;color:#EF9A9A')}
          ${_th('A2<br>배관단면적×2','min-width:56px;color:#90CAF9')}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    ${pavInfo}`;

  _baseLayout('ubase-pojang', svg, table);
}

/* ════════════════════════════════════════
   용접부(토사) 기초단위량
════════════════════════════════════════ */
function renderBaseWeldT(){
  const svg=buildSVG_WeldTosa();
  const rows=ALL_PIPES.map(p=>{
    const r=calcWeldTosa(p); if(!r) return '';
    const L=_getL(p);
    return `<tr>
      ${_tdc(p+'A','font-weight:700;color:#E65100;')}
      ${_td(_getOD(p))}
      ${_td(_getGap(p))}
      ${_td(L,'font-weight:600;')}
      ${_td(r.D,'color:#7B1FA2;')}
      ${_td(r.E,'font-weight:600;')}
      ${_td(r.F)}
      ${_td(r.AL,'color:#1565C0;')}
      ${_td(r.추가터파기,'font-weight:700;color:#C62828;')}
      ${_td(r.추가모래,'color:#F57F17;')}
      ${_td(r.잔토량,'color:#880E4F;')}
      ${_td(r.추가바닥면다짐)}
    </tr>`;
  }).join('');

  const table=`
    <div style="font-size:10px;font-weight:700;color:#E65100;margin-bottom:6px;
      padding:4px 10px;background:#FFF3E0;border-radius:5px;border-left:3px solid #E65100">
      📊 용접부(토사구간) 관경별 기초단위량 (개소당)
    </div>
    <div style="display:flex;gap:12px;margin-bottom:8px;padding:6px 10px;
      background:#FFF8E1;border-radius:6px;border:1px solid #FFE082;font-size:9px;flex-wrap:wrap">
      <span>AL = <strong style="color:var(--red)">${AL}m</strong> (고정)</span>
      <span>a(D≥700) = <strong style="color:var(--red)">0.3m</strong></span>
      <span>a(D&lt;700) = <strong style="color:var(--red)">0.4m</strong></span>
      <span>L' = L + 0.3×2</span>
    </div>
    <table style="border-collapse:collapse;font-size:9px;white-space:nowrap;width:100%">
      <thead style="position:sticky;top:0;z-index:2">
        <tr style="background:#BF360C;color:#fff">
          ${_th('관경','min-width:46px')}
          ${_th('외경(O.D)','min-width:44px')}
          ${_th('관간격(A)','min-width:40px')}
          ${_th('L<br>바닥폭','min-width:44px')}
          ${_th('a<br>추가깊이','min-width:44px;color:#CE93D8')}
          ${_th("L'<br>(L+0.6)",'min-width:52px')}
          ${_th('F<br>(0.3/α)','min-width:44px')}
          ${_th('AL<br>(고정)','min-width:44px;color:#90CAF9')}
          ${_th('추가터파기<br>(m³/개소)','min-width:60px;color:#EF9A9A')}
          ${_th('추가모래<br>(m³/개소)','min-width:56px;color:#FFE082')}
          ${_th('잔토량<br>(m³/개소)','min-width:56px;color:#F8BBD9')}
          ${_th('추가바닥<br>면다짐(m²)','min-width:52px')}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;

  _baseLayout('ubase-weld-t', svg, table);
}

/* ════════════════════════════════════════
   용접부(포장) 기초단위량
════════════════════════════════════════ */
function renderBaseWeldP(){
  const svg=buildSVG_WeldPojang();
  const rows=ALL_PIPES.map(p=>{
    const r=calcWeldPojang(p); if(!r) return '';
    const L=_getL(p);
    return `<tr>
      ${_tdc(p+'A','font-weight:700;color:#880E4F;')}
      ${_td(_getOD(p))}
      ${_td(_getGap(p))}
      ${_td(L,'font-weight:600;')}
      ${_td(r.D,'color:#7B1FA2;')}
      ${_td(r.E,'font-weight:600;')}
      ${_td(r.AL,'color:#1565C0;')}
      ${_td(r.추가터파기,'font-weight:700;color:#C62828;')}
      ${_td(r.추가모래,'color:#F57F17;')}
      ${_td(r.잔토량,'color:#880E4F;')}
      ${_td(r.추가바닥면다짐)}
    </tr>`;
  }).join('');

  const table=`
    <div style="font-size:10px;font-weight:700;color:#880E4F;margin-bottom:6px;
      padding:4px 10px;background:#FCE4EC;border-radius:5px;border-left:3px solid #880E4F">
      📊 용접부(포장구간) 관경별 기초단위량 (개소당)
    </div>
    <div style="display:flex;gap:12px;margin-bottom:8px;padding:6px 10px;
      background:#FFF8E1;border-radius:6px;border:1px solid #FFE082;font-size:9px;flex-wrap:wrap">
      <span>AL = <strong style="color:var(--red)">${AL}m</strong> (고정 · 열수축케이싱 보온부)</span>
      <span>a(D≥700) = <strong style="color:var(--red)">0.3m</strong></span>
      <span>a(D&lt;700) = <strong style="color:var(--red)">0.4m</strong></span>
      <span>L' = L + a×2</span>
    </div>
    <table style="border-collapse:collapse;font-size:9px;white-space:nowrap;width:100%">
      <thead style="position:sticky;top:0;z-index:2">
        <tr style="background:#4A148C;color:#fff">
          ${_th('관경','min-width:46px')}
          ${_th('외경(O.D)','min-width:44px')}
          ${_th('관간격(A)','min-width:40px')}
          ${_th('L<br>바닥폭','min-width:44px')}
          ${_th('a<br>추가깊이','min-width:44px;color:#CE93D8')}
          ${_th("L'<br>(L+a×2)",'min-width:52px')}
          ${_th('AL<br>(고정)','min-width:44px;color:#90CAF9')}
          ${_th('추가터파기<br>(m³/개소)','min-width:60px;color:#EF9A9A')}
          ${_th('추가모래<br>(m³/개소)','min-width:56px;color:#FFE082')}
          ${_th('잔토량<br>(m³/개소)','min-width:56px;color:#F8BBD9')}
          ${_th('추가바닥<br>면다짐(m²)','min-width:52px')}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;

  _baseLayout('ubase-weld-p', svg, table);
}

/* ═══════════════════════════════════════════════════════════
   SVG 단면도들 (이미지 기반 정밀 재현)
═══════════════════════════════════════════════════════════ */

/* ── 토사구간 배관부 단면도 ── */
function buildSVG_Tosa(){
  return `
  <div style="font-size:10px;font-weight:700;color:#2E7D32;margin-bottom:6px;
    padding:4px 10px;background:#E8F5E9;border-radius:5px">
    관로 토공 수량산출기준 (토사구간)
  </div>
  <svg width="440" height="340" viewBox="0 0 440 340"
    style="border:1px solid #ccc;border-radius:8px;background:#fff;display:block">

    <!-- GL 지표면 -->
    <line x1="0" y1="18" x2="440" y2="18" stroke="#333" stroke-width="2"/>
    <text x="6" y="14" font-size="9" fill="#333" font-weight="bold">G.L ±0.00</text>

    <!-- 터파기 외곽 사다리꼴 (토사: 기울기 0.5) -->
    <!-- 상단폭 L3, 하단폭 L, 높이 H -->
    <!-- 좌:x=55,y=18 → x=100,y=280  우:x=385,y=18 → x=340,y=280 -->
    <polygon points="55,18 100,280 340,280 385,18"
      fill="#F5F5F5" stroke="#888" stroke-width="1.5" stroke-dasharray="6,3"/>

    <!-- SOIL 텍스트 -->
    <text x="220" y="100" font-size="12" fill="#9E9E9E" text-anchor="middle"
      font-weight="bold" letter-spacing="4">SOIL</text>

    <!-- 모래3 SAND(3) 영역 -->
    <rect x="100" y="212" width="240" height="22" fill="#FFF9C4" stroke="#F9A825" stroke-width="1"/>
    <text x="220" y="226" font-size="9" fill="#7B6000" text-anchor="middle">SAND(3)</text>

    <!-- 모래2 SAND(2) 영역 (배관 사이) -->
    <text x="220" y="260" font-size="9" fill="#E65100" text-anchor="middle">SAND(2)</text>

    <!-- 모래1 SAND(1) 영역 -->
    <rect x="100" y="268" width="240" height="12" fill="#FFF176" stroke="#F9A825" stroke-width="1"/>
    <text x="220" y="277" font-size="9" fill="#7B6000" text-anchor="middle">SAND(1)</text>

    <!-- 배관 좌 (A2) -->
    <circle cx="163" cy="247" r="30" fill="#BBDEFB" stroke="#1565C0" stroke-width="1.5"/>
    <text x="163" y="251" font-size="9" fill="#0D47A1" text-anchor="middle" font-weight="bold">A2</text>

    <!-- 배관 우 (A2) -->
    <circle cx="277" cy="247" r="30" fill="#BBDEFB" stroke="#1565C0" stroke-width="1.5"/>
    <text x="277" y="251" font-size="9" fill="#0D47A1" text-anchor="middle" font-weight="bold">A2</text>

    <!-- ── 치수선들 ── -->

    <!-- 좌측 세로: VAR (굴착깊이 = TP) -->
    <line x1="30" y1="18" x2="30" y2="212" stroke="#7B1FA2" stroke-width="1.5"/>
    <line x1="25" y1="18" x2="35" y2="18" stroke="#7B1FA2" stroke-width="1"/>
    <line x1="25" y1="212" x2="35" y2="212" stroke="#7B1FA2" stroke-width="1"/>
    <text x="6" y="120" font-size="9" fill="#7B1FA2" font-weight="bold">VAR</text>
    <text x="0" y="130" font-size="8" fill="#7B1FA2">(굴착깊이)</text>

    <!-- 좌측 세로: d2 (상단모래) -->
    <line x1="30" y1="212" x2="30" y2="234" stroke="#E53935" stroke-width="1.5"/>
    <line x1="25" y1="212" x2="35" y2="212" stroke="#E53935" stroke-width="1"/>
    <line x1="25" y1="234" x2="35" y2="234" stroke="#E53935" stroke-width="1"/>
    <text x="3" y="226" font-size="8" fill="#E53935" font-weight="bold">d2</text>

    <!-- 좌측 세로: 배관 외경 (OD) -->
    <line x1="30" y1="217" x2="30" y2="277" stroke="#1565C0" stroke-width="1.5"/>
    <line x1="25" y1="217" x2="35" y2="217" stroke="#1565C0" stroke-width="1"/>
    <line x1="25" y1="277" x2="35" y2="277" stroke="#1565C0" stroke-width="1"/>
    <text x="2" y="251" font-size="8" fill="#1565C0" font-weight="bold">O.D</text>

    <!-- 좌측 세로: d1 (하단모래) -->
    <line x1="30" y1="268" x2="30" y2="280" stroke="#E53935" stroke-width="1.5"/>
    <line x1="25" y1="268" x2="35" y2="268" stroke="#E53935" stroke-width="1"/>
    <line x1="25" y1="280" x2="35" y2="280" stroke="#E53935" stroke-width="1"/>
    <text x="3" y="276" font-size="8" fill="#E53935" font-weight="bold">d1</text>

    <!-- 우측 세로: H 전체 터파기 깊이 -->
    <line x1="410" y1="18" x2="410" y2="280" stroke="#C62828" stroke-width="1.5"/>
    <line x1="405" y1="18" x2="415" y2="18" stroke="#C62828" stroke-width="1"/>
    <line x1="405" y1="280" x2="415" y2="280" stroke="#C62828" stroke-width="1"/>
    <text x="416" y="155" font-size="9" fill="#C62828" font-weight="bold">H</text>

    <!-- 하단 치수: L (바닥폭) -->
    <line x1="100" y1="298" x2="340" y2="298" stroke="#333" stroke-width="1.5"/>
    <line x1="100" y1="293" x2="100" y2="303" stroke="#333" stroke-width="1"/>
    <line x1="340" y1="293" x2="340" y2="303" stroke="#333" stroke-width="1"/>
    <text x="220" y="312" font-size="9" fill="#333" text-anchor="middle" font-weight="bold">L</text>

    <!-- 하단 치수: L3 (터파기폭) -->
    <line x1="55" y1="318" x2="385" y2="318" stroke="#555" stroke-width="1.5"/>
    <line x1="55" y1="313" x2="55" y2="323" stroke="#555" stroke-width="1"/>
    <line x1="385" y1="313" x2="385" y2="323" stroke="#555" stroke-width="1"/>
    <text x="220" y="332" font-size="9" fill="#555" text-anchor="middle">L3 (터파기폭)</text>

    <!-- 하단 세부 치수: 200 | O.D | A | O.D | 200 -->
    <!-- d3=0.2, 배관OD, 관간격A, 배관OD, d3=0.2 -->
    <line x1="100" y1="287" x2="133" y2="287" stroke="#9E9E9E" stroke-width="1"/>
    <text x="116" y="295" font-size="7" fill="#9E9E9E" text-anchor="middle">200</text>
    <line x1="133" y1="287" x2="193" y2="287" stroke="#1565C0" stroke-width="1"/>
    <text x="163" y="295" font-size="7" fill="#1565C0" text-anchor="middle">O.D</text>
    <line x1="193" y1="287" x2="247" y2="287" stroke="#E65100" stroke-width="1"/>
    <text x="220" y="295" font-size="7" fill="#E65100" text-anchor="middle">A</text>
    <line x1="247" y1="287" x2="307" y2="287" stroke="#1565C0" stroke-width="1"/>
    <text x="277" y="295" font-size="7" fill="#1565C0" text-anchor="middle">O.D</text>
    <line x1="307" y1="287" x2="340" y2="287" stroke="#9E9E9E" stroke-width="1"/>
    <text x="323" y="295" font-size="7" fill="#9E9E9E" text-anchor="middle">200</text>

    <!-- L2 치수선 -->
    <line x1="100" y1="208" x2="340" y2="208" stroke="#FF8F00" stroke-width="1" stroke-dasharray="4,2"/>
    <text x="348" y="212" font-size="8" fill="#FF8F00">L2</text>

    <!-- L1 치수선 -->
    <line x1="100" y1="270" x2="340" y2="270" stroke="#66BB6A" stroke-width="1" stroke-dasharray="4,2"/>
    <text x="348" y="274" font-size="8" fill="#66BB6A">L1</text>

    <!-- 기울기 표시 -->
    <text x="62" y="50" font-size="8" fill="#888">기울기</text>
    <text x="58" y="60" font-size="8" fill="#888">1 : 0.5</text>

    <!-- a 표시 (좌측 박스) -->
    <rect x="42" y="55" width="110" height="28" rx="3"
      fill="#FFF9C4" stroke="#F9A825" stroke-width="1"/>
    <text x="48" y="67" font-size="8" fill="#7B6000">a: 200(D≥700)</text>
    <text x="48" y="79" font-size="8" fill="#7B6000">   100(D&lt;700)</text>
  </svg>`;
}

/* ── 포장구간 배관부 단면도 ── */
function buildSVG_Pojang(){
  return `
  <div style="font-size:10px;font-weight:700;color:#1565C0;margin-bottom:6px;
    padding:4px 10px;background:#E3F2FD;border-radius:5px">
    관로 토공 수량산출기준 (포장구간)
  </div>
  <svg width="440" height="360" viewBox="0 0 440 360"
    style="border:1px solid #ccc;border-radius:8px;background:#fff;display:block">

    <!-- GL 지표면 -->
    <line x1="0" y1="18" x2="440" y2="18" stroke="#333" stroke-width="2"/>
    <text x="6" y="14" font-size="9" fill="#333" font-weight="bold">G.L ±0.00</text>

    <!-- 포장층 (지표면 아래) -->
    <rect x="100" y="18" width="240" height="30" fill="#BDBDBD" stroke="#757575" stroke-width="1"/>
    <text x="220" y="37" font-size="8" fill="#fff" text-anchor="middle" font-weight="bold">포장층</text>

    <!-- 터파기 외곽 (포장구간) -->
    <rect x="100" y="48" width="240" height="252" fill="#F5F5F5" stroke="#888"
      stroke-width="1.5" stroke-dasharray="6,3"/>

    <!-- SOIL 텍스트 -->
    <text x="220" y="120" font-size="12" fill="#9E9E9E" text-anchor="middle"
      font-weight="bold" letter-spacing="4">SOIL</text>

    <!-- 모래3 SAND(3) -->
    <rect x="100" y="222" width="240" height="22" fill="#FFF9C4" stroke="#F9A825" stroke-width="1"/>
    <text x="220" y="236" font-size="9" fill="#7B6000" text-anchor="middle">SAND(3)</text>

    <!-- 모래2 SAND(2) -->
    <text x="220" y="268" font-size="9" fill="#E65100" text-anchor="middle">SAND(2)</text>

    <!-- 모래1 SAND(1) -->
    <rect x="100" y="278" width="240" height="12" fill="#FFF176" stroke="#F9A825" stroke-width="1"/>
    <text x="220" y="287" font-size="9" fill="#7B6000" text-anchor="middle">SAND(1)</text>

    <!-- 배관 좌 -->
    <circle cx="163" cy="257" r="30" fill="#BBDEFB" stroke="#1565C0" stroke-width="1.5"/>
    <text x="163" y="261" font-size="9" fill="#0D47A1" text-anchor="middle" font-weight="bold">A2</text>

    <!-- 배관 우 -->
    <circle cx="277" cy="257" r="30" fill="#BBDEFB" stroke="#1565C0" stroke-width="1.5"/>
    <text x="277" y="261" font-size="9" fill="#0D47A1" text-anchor="middle" font-weight="bold">A2</text>

    <!-- 우측 VAR 치수 -->
    <line x1="410" y1="48" x2="410" y2="290" stroke="#7B1FA2" stroke-width="1.5"/>
    <line x1="405" y1="48" x2="415" y2="48" stroke="#7B1FA2" stroke-width="1"/>
    <line x1="405" y1="290" x2="415" y2="290" stroke="#7B1FA2" stroke-width="1"/>
    <text x="416" y="175" font-size="9" fill="#7B1FA2" font-weight="bold">VAR</text>

    <!-- 우측 H 치수 -->
    <line x1="430" y1="18" x2="430" y2="290" stroke="#C62828" stroke-width="1.5"/>
    <line x1="425" y1="18" x2="435" y2="18" stroke="#C62828" stroke-width="1"/>
    <line x1="425" y1="290" x2="435" y2="290" stroke="#C62828" stroke-width="1"/>
    <text x="436" y="160" font-size="9" fill="#C62828" font-weight="bold">H</text>

    <!-- d2 치수 -->
    <line x1="30" y1="222" x2="30" y2="244" stroke="#E53935" stroke-width="1.5"/>
    <line x1="25" y1="222" x2="35" y2="222" stroke="#E53935" stroke-width="1"/>
    <line x1="25" y1="244" x2="35" y2="244" stroke="#E53935" stroke-width="1"/>
    <text x="3" y="236" font-size="8" fill="#E53935" font-weight="bold">d2</text>

    <!-- OD 치수 -->
    <line x1="30" y1="227" x2="30" y2="287" stroke="#1565C0" stroke-width="1.5"/>
    <line x1="25" y1="227" x2="35" y2="227" stroke="#1565C0" stroke-width="1"/>
    <line x1="25" y1="287" x2="35" y2="287" stroke="#1565C0" stroke-width="1"/>
    <text x="2" y="261" font-size="8" fill="#1565C0" font-weight="bold">O.D</text>

    <!-- d1 치수 -->
    <line x1="30" y1="278" x2="30" y2="290" stroke="#E53935" stroke-width="1.5"/>
    <line x1="25" y1="278" x2="35" y2="278" stroke="#E53935" stroke-width="1"/>
    <line x1="25" y1="290" x2="35" y2="290" stroke="#E53935" stroke-width="1"/>
    <text x="3" y="286" font-size="8" fill="#E53935" font-weight="bold">d1</text>

    <!-- 하단 L 치수 -->
    <line x1="100" y1="308" x2="340" y2="308" stroke="#333" stroke-width="1.5"/>
    <line x1="100" y1="303" x2="100" y2="313" stroke="#333" stroke-width="1"/>
    <line x1="340" y1="303" x2="340" y2="313" stroke="#333" stroke-width="1"/>
    <text x="220" y="322" font-size="9" fill="#333" text-anchor="middle" font-weight="bold">L (바닥폭 = L3)</text>

    <!-- 하단 세부: 200|O.D|A|O.D|200 -->
    <text x="116" y="302" font-size="7" fill="#9E9E9E" text-anchor="middle">200</text>
    <text x="163" y="302" font-size="7" fill="#1565C0" text-anchor="middle">O.D</text>
    <text x="220" y="302" font-size="7" fill="#E65100" text-anchor="middle">A</text>
    <text x="277" y="302" font-size="7" fill="#1565C0" text-anchor="middle">O.D</text>
    <text x="323" y="302" font-size="7" fill="#9E9E9E" text-anchor="middle">200</text>

    <!-- L2 -->
    <line x1="100" y1="218" x2="340" y2="218" stroke="#FF8F00" stroke-width="1" stroke-dasharray="4,2"/>
    <text x="348" y="222" font-size="8" fill="#FF8F00">L2</text>

    <!-- a 박스 -->
    <rect x="42" y="60" width="110" height="28" rx="3"
      fill="#FFF9C4" stroke="#F9A825" stroke-width="1"/>
    <text x="48" y="72" font-size="8" fill="#7B6000">a: 200(D≥700)</text>
    <text x="48" y="84" font-size="8" fill="#7B6000">   100(D&lt;700)</text>

    <!-- 수직 표시 -->
    <text x="62" y="120" font-size="8" fill="#888">수직</text>
    <text x="56" y="130" font-size="8" fill="#888">(포장구간)</text>
  </svg>`;
}

/* ── 용접부(토사) 단면도 ── */
function buildSVG_WeldTosa(){
  return `
  <div style="font-size:10px;font-weight:700;color:#E65100;margin-bottom:6px;
    padding:4px 10px;background:#FFF3E0;border-radius:5px">
    용접부 토공 수량산출기준 (토사구간)
  </div>
  <svg width="440" height="300" viewBox="0 0 440 300"
    style="border:1px solid #ccc;border-radius:8px;background:#fff;display:block">

    <!-- GL -->
    <line x1="0" y1="18" x2="440" y2="18" stroke="#333" stroke-width="2"/>
    <text x="6" y="14" font-size="9" fill="#333" font-weight="bold">G.L ±0.00</text>
    <!-- 해칭 -->
    <line x1="0" y1="18" x2="440" y2="18" stroke="#999" stroke-width="4" stroke-dasharray="8,4"/>

    <!-- 터파기 사다리꼴 외곽 -->
    <polygon points="60,18 110,230 330,230 380,18"
      fill="#F5F5F5" stroke="#888" stroke-width="1.5" stroke-dasharray="6,3"/>

    <!-- 하단 직사각형 (추가터파기 영역) - 핑크 강조 -->
    <rect x="110" y="195" width="220" height="35"
      fill="#FCE4EC" stroke="#E91E63" stroke-width="2"/>

    <!-- 배관 (단면, 1개 표시) -->
    <ellipse cx="220" cy="200" rx="60" ry="15"
      fill="#BBDEFB" stroke="#1565C0" stroke-width="1.5"/>
    <text x="220" y="204" font-size="8" fill="#0D47A1" text-anchor="middle">O.D</text>

    <!-- 모래 레이어들 (핑크 점선) -->
    <line x1="110" y1="185" x2="330" y2="185" stroke="#E91E63" stroke-width="1.5" stroke-dasharray="5,3"/>
    <line x1="110" y1="175" x2="330" y2="175" stroke="#E91E63" stroke-width="1" stroke-dasharray="4,3"/>

    <!-- VAR 치수 (우측) -->
    <line x1="400" y1="18" x2="400" y2="230" stroke="#7B1FA2" stroke-width="1.5"/>
    <line x1="395" y1="18" x2="405" y2="18" stroke="#7B1FA2" stroke-width="1"/>
    <line x1="395" y1="230" x2="405" y2="230" stroke="#7B1FA2" stroke-width="1"/>
    <text x="408" y="130" font-size="9" fill="#7B1FA2" font-weight="bold">VAR.</text>

    <!-- a 치수 (좌측 하단) -->
    <line x1="85" y1="195" x2="85" y2="230" stroke="#E53935" stroke-width="1.5"/>
    <line x1="80" y1="195" x2="90" y2="195" stroke="#E53935" stroke-width="1"/>
    <line x1="80" y1="230" x2="90" y2="230" stroke="#E53935" stroke-width="1"/>
    <text x="68" y="216" font-size="9" fill="#E53935" font-weight="bold">a</text>

    <!-- 하단 L 치수 -->
    <line x1="110" y1="250" x2="330" y2="250" stroke="#333" stroke-width="1.5"/>
    <line x1="110" y1="245" x2="110" y2="255" stroke="#333" stroke-width="1"/>
    <line x1="330" y1="245" x2="330" y2="255" stroke="#333" stroke-width="1"/>
    <text x="220" y="264" font-size="9" fill="#333" text-anchor="middle" font-weight="bold">L</text>

    <!-- L' 치수 (300 + L + 300) -->
    <line x1="80" y1="272" x2="360" y2="272" stroke="#555" stroke-width="1.5"/>
    <line x1="80" y1="267" x2="80" y2="277" stroke="#555" stroke-width="1"/>
    <line x1="360" y1="267" x2="360" y2="277" stroke="#555" stroke-width="1"/>
    <text x="220" y="286" font-size="9" fill="#555" text-anchor="middle">L' = 300 + L + 300</text>

    <!-- 300 표시 좌우 -->
    <text x="95" y="264" font-size="8" fill="#888" text-anchor="middle">300</text>
    <text x="345" y="264" font-size="8" fill="#888" text-anchor="middle">300</text>

    <!-- a 박스 -->
    <rect x="42" y="55" width="118" height="28" rx="3"
      fill="#FFF9C4" stroke="#F9A825" stroke-width="1"/>
    <text x="48" y="67" font-size="8" fill="#7B6000">a: 300(D≥700)</text>
    <text x="48" y="79" font-size="8" fill="#7B6000">   400(D&lt;700)</text>

    <!-- AL 표시 -->
    <text x="140" y="12" font-size="8" fill="#1565C0">←── AL = 1.595m ──→</text>
  </svg>`;
}

/* ── 용접부(포장) 단면도 ── */
function buildSVG_WeldPojang(){
  return `
  <div style="font-size:10px;font-weight:700;color:#880E4F;margin-bottom:6px;
    padding:4px 10px;background:#FCE4EC;border-radius:5px">
    용접부 토공 수량산출기준 (포장구간)
  </div>
  <svg width="440" height="320" viewBox="0 0 440 320"
    style="border:1px solid #ccc;border-radius:8px;background:#fff;display:block">

    <!-- GL -->
    <line x1="0" y1="18" x2="440" y2="18" stroke="#333" stroke-width="2"/>
    <text x="6" y="14" font-size="9" fill="#333" font-weight="bold">G.L ±0.00</text>
    <line x1="0" y1="18" x2="440" y2="18" stroke="#999" stroke-width="4" stroke-dasharray="8,4"/>

    <!-- 포장층 표시 -->
    <rect x="80" y="18" width="280" height="25" fill="#BDBDBD" stroke="#757575" stroke-width="1"/>
    <text x="220" y="34" font-size="8" fill="#fff" text-anchor="middle">포장층 (ASP/CON)</text>

    <!-- 터파기 외곽 (포장구간) -->
    <rect x="80" y="43" width="280" height="200"
      fill="#F5F5F5" stroke="#888" stroke-width="1.5" stroke-dasharray="6,3"/>

    <!-- 하단 직사각형 추가터파기 (핑크) -->
    <rect x="80" y="208" width="280" height="35"
      fill="#FCE4EC" stroke="#E91E63" stroke-width="2"/>

    <!-- 배관 단면 -->
    <ellipse cx="220" cy="215" rx="70" ry="15"
      fill="#BBDEFB" stroke="#1565C0" stroke-width="1.5"/>
    <text x="220" y="219" font-size="8" fill="#0D47A1" text-anchor="middle">O.D</text>

    <!-- 포장층 내부 레이어 점선 -->
    <line x1="80" y1="25" x2="360" y2="25" stroke="#9E9E9E" stroke-width="1" stroke-dasharray="3,2"/>
    <line x1="80" y1="32" x2="360" y2="32" stroke="#9E9E9E" stroke-width="1" stroke-dasharray="3,2"/>
    <!-- 범례 -->
    <text x="366" y="26" font-size="7" fill="#9E9E9E">표층</text>
    <text x="366" y="33" font-size="7" fill="#9E9E9E">중층</text>
    <text x="366" y="40" font-size="7" fill="#9E9E9E">기층</text>

    <!-- 모래 레이어 핑크 점선 -->
    <line x1="80" y1="198" x2="360" y2="198" stroke="#E91E63" stroke-width="1.5" stroke-dasharray="5,3"/>
    <line x1="80" y1="188" x2="360" y2="188" stroke="#E91E63" stroke-width="1" stroke-dasharray="4,3"/>

    <!-- VAR 치수 -->
    <line x1="400" y1="43" x2="400" y2="243" stroke="#7B1FA2" stroke-width="1.5"/>
    <line x1="395" y1="43" x2="405" y2="43" stroke="#7B1FA2" stroke-width="1"/>
    <line x1="395" y1="243" x2="405" y2="243" stroke="#7B1FA2" stroke-width="1"/>
    <text x="408" y="148" font-size="9" fill="#7B1FA2" font-weight="bold">VAR.</text>

    <!-- a 치수 -->
    <line x1="55" y1="208" x2="55" y2="243" stroke="#E53935" stroke-width="1.5"/>
    <line x1="50" y1="208" x2="60" y2="208" stroke="#E53935" stroke-width="1"/>
    <line x1="50" y1="243" x2="60" y2="243" stroke="#E53935" stroke-width="1"/>
    <text x="38" y="229" font-size="9" fill="#E53935" font-weight="bold">a</text>

    <!-- 하단 L 치수 -->
    <line x1="80" y1="262" x2="360" y2="262" stroke="#333" stroke-width="1.5"/>
    <line x1="80" y1="257" x2="80" y2="267" stroke="#333" stroke-width="1"/>
    <line x1="360" y1="257" x2="360" y2="267" stroke="#333" stroke-width="1"/>
    <text x="220" y="276" font-size="9" fill="#333" text-anchor="middle" font-weight="bold">L</text>

    <!-- L' 치수 -->
    <line x1="50" y1="285" x2="390" y2="285" stroke="#555" stroke-width="1.5"/>
    <line x1="50" y1="280" x2="50" y2="290" stroke="#555" stroke-width="1"/>
    <line x1="390" y1="280" x2="390" y2="290" stroke="#555" stroke-width="1"/>
    <text x="220" y="299" font-size="9" fill="#555" text-anchor="middle">L' = L + a×2</text>

    <!-- a값 박스 -->
    <rect x="42" y="65" width="118" height="28" rx="3"
      fill="#FFF9C4" stroke="#F9A825" stroke-width="1"/>
    <text x="48" y="77" font-size="8" fill="#7B6000">a: 300(D≥700)</text>
    <text x="48" y="89" font-size="8" fill="#7B6000">   400(D&lt;700)</text>

    <!-- AL 표시 -->
    <text x="130" y="12" font-size="8" fill="#1565C0">←── AL = 1.595m (열수축케이싱 보온부) ──→</text>
  </svg>`;
}

/* ── 기초단위량 단면도 v2: 보기 좋은 도면 + 치수 hover 연결 ── */
function _dimLabel(dim, x, y, text, cls=''){
  return `<text data-dim="${dim}" class="unit-svg-label ${cls}" x="${x}" y="${y}" text-anchor="middle">${text}</text>`;
}
function _dimLine(dim, x1, y1, x2, y2, cls=''){
  return `<line data-dim="${dim}" class="unit-dim-line ${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
}
function _unitSvg(title, tone, body, h=330){
  const toneClass = `unit-svg-${tone}`;
  return `
    ${_unitCaption(title, tone)}
    <svg class="unit-diagram-svg ${toneClass}" width="480" height="${h}" viewBox="0 0 480 ${h}" role="img">
      ${body}
    </svg>`;
}
function _pipePair(cx1, cy, r, cx2){
  return `
    <g data-dim="A2" class="unit-pipe-shape">
      <circle cx="${cx1}" cy="${cy}" r="${r}"/>
      <circle cx="${cx2}" cy="${cy}" r="${r}"/>
      <text x="${cx1}" y="${cy+4}" text-anchor="middle">A2</text>
      <text x="${cx2}" y="${cy+4}" text-anchor="middle">A2</text>
    </g>`;
}

function buildSVG_Tosa(){
  return _unitSvg('관로 토공 수량산출기준 (토사구간)', 'green', `
    <rect x="1" y="1" width="478" height="328" rx="10" class="unit-svg-bg"/>
    <line x1="56" y1="54" x2="424" y2="54" class="unit-ground"/>
    <polygon points="104,74 140,260 340,260 376,74" class="unit-soil"/>
    <line x1="122" y1="166" x2="358" y2="166" class="unit-cutline"/>
    <line x1="132" y1="184" x2="348" y2="184" class="unit-hidden"/>
    <line x1="140" y1="248" x2="340" y2="248" class="unit-cutline"/>
    ${_pipePair(196,218,30,284)}
    <text x="240" y="124" class="unit-soil-text">SOIL</text>
    ${_dimLine('L3',104,58,376,58)}${_dimLabel('L3',240,50,'L3')}
    ${_dimLine('L2',122,162,358,162)}${_dimLabel('L2',240,154,'L2')}
    ${_dimLine('L',140,306,340,306)}${_dimLabel('L',240,322,'L')}
    ${_dimLine('VAR',398,74,398,260)}${_dimLabel('VAR',424,170,'VAR')}
    ${_dimLine('H',82,166,82,260)}${_dimLabel('H',66,216,'H')}
    ${_dimLine('d2',370,166,370,184)}${_dimLabel('d2',386,180,'200')}
    ${_dimLine('d1',370,248,370,260)}${_dimLabel('d1',386,259,'a')}
    ${_dimLine('d3',140,276,166,276)}${_dimLabel('d3',153,294,'200')}
    ${_dimLine('OD',166,276,226,276)}${_dimLabel('OD',196,294,'O.D')}
    ${_dimLine('A',226,276,254,276)}${_dimLabel('A',240,294,'A')}
    ${_dimLine('OD',254,276,314,276)}${_dimLabel('OD',284,294,'O.D')}
    ${_dimLine('d3',314,276,340,276)}${_dimLabel('d3',327,294,'200')}
    <text x="240" y="160" class="unit-layer-label">SAND(3)</text>
    <text x="240" y="200" class="unit-layer-label">SAND(2)</text>
    <text x="240" y="244" class="unit-layer-label">SAND(1)</text>
    <g data-dim="alpha" class="unit-note-box"><rect x="58" y="96" width="112" height="42" rx="0"/><text x="114" y="114">a</text><text x="114" y="130">200(D≥700) / 100(D&lt;700)</text></g>
  `);
}

function buildSVG_Pojang(){
  return _unitSvg('관로 토공 수량산출기준 (포장구간)', 'blue', `
    <rect x="1" y="1" width="478" height="328" rx="10" class="unit-svg-bg"/>
    <line x1="56" y1="54" x2="424" y2="54" class="unit-ground"/>
    <rect x="104" y="54" width="272" height="24" class="unit-pavement"/>
    <line x1="104" y1="62" x2="376" y2="62" class="unit-hidden"/>
    <line x1="104" y1="70" x2="376" y2="70" class="unit-hidden"/>
    <polygon points="116,78 140,260 340,260 364,78" class="unit-soil"/>
    <line x1="128" y1="166" x2="352" y2="166" class="unit-cutline"/>
    <line x1="134" y1="184" x2="346" y2="184" class="unit-hidden"/>
    <line x1="140" y1="248" x2="340" y2="248" class="unit-cutline"/>
    ${_pipePair(196,218,30,284)}
    <text x="240" y="124" class="unit-soil-text">SOIL</text>
    ${_dimLine('L3',104,48,376,48)}${_dimLabel('L3',240,40,'L3')}
    ${_dimLine('L2',128,162,352,162)}${_dimLabel('L2',240,154,'L2')}
    ${_dimLine('L',140,306,340,306)}${_dimLabel('L',240,322,'L')}
    ${_dimLine('VAR',398,78,398,260)}${_dimLabel('VAR',424,170,'VAR')}
    ${_dimLine('H',82,166,82,260)}${_dimLabel('H',66,216,'H')}
    ${_dimLine('d2',370,166,370,184)}${_dimLabel('d2',386,180,'200')}
    ${_dimLine('d1',370,248,370,260)}${_dimLabel('d1',386,259,'a')}
    ${_dimLine('d3',140,276,166,276)}${_dimLabel('d3',153,294,'200')}
    ${_dimLine('OD',166,276,226,276)}${_dimLabel('OD',196,294,'O.D')}
    ${_dimLine('A',226,276,254,276)}${_dimLabel('A',240,294,'A')}
    ${_dimLine('OD',254,276,314,276)}${_dimLabel('OD',284,294,'O.D')}
    ${_dimLine('d3',314,276,340,276)}${_dimLabel('d3',327,294,'200')}
    <text x="240" y="68" class="unit-layer-label">포장층</text>
    <text x="240" y="160" class="unit-layer-label">SAND(3)</text>
    <text x="240" y="200" class="unit-layer-label">SAND(2)</text>
    <text x="240" y="244" class="unit-layer-label">SAND(1)</text>
    <g data-dim="alpha" class="unit-note-box"><rect x="58" y="96" width="112" height="42" rx="0"/><text x="114" y="114">a</text><text x="114" y="130">200(D≥700) / 100(D&lt;700)</text></g>
  `);
}

function buildSVG_WeldTosa(){
  return _unitSvg('용접부 토공 수량산출기준 (토사구간)', 'orange', `
    <rect x="1" y="1" width="478" height="298" rx="10" class="unit-svg-bg"/>
    <line x1="54" y1="54" x2="426" y2="54" class="unit-ground"/>
    <text x="86" y="44" class="unit-small">G.L ±0.00</text>
    <polygon points="126,54 166,226 314,226 354,54" class="unit-soil"/>
    <polygon data-dim="excavation" points="166,178 176,226 304,226 314,178" class="unit-weld-cut"/>
    <path d="M166 178 L314 178 M174 192 L306 192" class="unit-hidden"/>
    ${_dimLine('VAR',390,54,390,226)}${_dimLabel('VAR',412,146,'VAR')}
    ${_dimLine('a',332,226,332,250)}${_dimLabel('a',348,246,'a')}
    ${_dimLine('L',166,252,314,252)}${_dimLabel('L',240,270,'L')}
    ${_dimLine('Lp',136,278,344,278)}${_dimLabel('Lp',240,292,"L'")}
    ${_dimLine('AL',154,30,326,30)}${_dimLabel('AL',240,24,'AL 1.595m')}
    <text x="106" y="126" class="unit-small">a : 300(D≥700)</text>
    <text x="106" y="140" class="unit-small">    400(D&lt;700)</text>
    <text x="240" y="210" class="unit-layer-label">추가 굴착</text>
  `, 300);
}

function buildSVG_WeldPojang(){
  return _unitSvg('용접부 토공 수량산출기준 (포장구간)', 'purple', `
    <rect x="1" y="1" width="478" height="298" rx="10" class="unit-svg-bg"/>
    <line x1="54" y1="54" x2="426" y2="54" class="unit-ground"/>
    <rect x="104" y="54" width="272" height="26" class="unit-pavement"/>
    <line x1="104" y1="62" x2="376" y2="62" class="unit-hidden"/>
    <line x1="104" y1="70" x2="376" y2="70" class="unit-hidden"/>
    <polygon points="120,80 150,226 330,226 360,80" class="unit-soil"/>
    <polygon data-dim="excavation" points="150,190 150,226 330,226 330,190" class="unit-weld-cut"/>
    <path d="M174 166 H306 M180 180 H300" class="unit-hidden"/>
    ${_dimLine('VAR',398,80,398,226)}${_dimLabel('VAR',420,154,'VAR')}
    ${_dimLine('a',126,190,126,226)}${_dimLabel('a',110,214,'a')}
    ${_dimLine('L',150,252,330,252)}${_dimLabel('L',240,270,'L')}
    ${_dimLine('Lp',120,278,360,278)}${_dimLabel('Lp',240,292,"L'")}
    ${_dimLine('AL',154,30,326,30)}${_dimLabel('AL',240,24,'AL 1.595m')}
    <text x="240" y="70" class="unit-layer-label">포장층</text>
    <text x="96" y="126" class="unit-small">a : 300(D≥700)</text>
    <text x="96" y="140" class="unit-small">    400(D&lt;700)</text>
    <text x="240" y="212" class="unit-layer-label">추가 굴착</text>
  `, 300);
}

/* ═══════════════════════════════════════════════════════════
   산출단위량 탭 (기존 renderUnitTable 로직 유지)
═══════════════════════════════════════════════════════════ */
function renderUnitCalc(){
  const el=document.getElementById('unit-calc-wrap');
  if(!el||el.dataset.rendered) return;
  el.dataset.rendered='1';

  const thS='border:1px solid #bbb;padding:3px 5px;text-align:center;'
           +'font-size:9px;font-weight:600;white-space:nowrap;';
  const thS2='border:1px solid #bbb;padding:3px 4px;text-align:center;'
            +'font-size:9px;font-weight:600;white-space:nowrap;line-height:1.4;';

  let html=`
  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
    <div style="display:flex;gap:6px;flex-wrap:wrap">
      <span style="font-size:10px;background:#E8F5E9;color:#2E7D32;padding:2px 8px;border-radius:10px">포장제외구간 배관부</span>
      <span style="font-size:10px;background:#E3F2FD;color:#1565C0;padding:2px 8px;border-radius:10px">포장구간 배관부</span>
      <span style="font-size:10px;background:#FFF3E0;color:#E65100;padding:2px 8px;border-radius:10px">포장제외 용접부(개소당)</span>
      <span style="font-size:10px;background:#FCE4EC;color:#880E4F;padding:2px 8px;border-radius:10px">포장구간 용접부(개소당)</span>
    </div>
    <button class="btn-ghost" style="font-size:10px;padding:4px 10px" onclick="exportUnitExcel()">⬇ 엑셀</button>
  </div>
  <div style="overflow-x:auto;max-height:75vh;overflow-y:auto">
  <table style="border-collapse:collapse;font-size:9px;min-width:1800px">
    <thead style="position:sticky;top:0;z-index:10">
      <tr>
        <th rowspan="2" style="${thS}background:#F0F4FF;min-width:45px">관경</th>
        <th rowspan="2" style="${thS}background:#F0F4FF;min-width:42px">외경</th>
        <th rowspan="2" style="${thS}background:#F0F4FF;min-width:35px">관간격</th>
        <th rowspan="2" style="${thS}background:#F0F4FF;min-width:42px">바닥폭</th>
        <th colspan="8" style="${thS}background:#E8F5E9;color:#2E7D32">포장제외구간 배관부 (m당)</th>
        <th colspan="21" style="${thS}background:#E3F2FD;color:#1565C0">포장구간 배관부 (m당)</th>
        <th colspan="4" style="${thS}background:#FFF3E0;color:#E65100">포장제외 용접부 (개소당)</th>
        <th colspan="4" style="${thS}background:#FCE4EC;color:#880E4F">포장구간 용접부 (개소당)</th>
      </tr>
      <tr>
        ${['굴착깊이','기울기','터파기깊이','터파기','모래1','모래2','되메우기','잔토처리']
          .map(h=>`<th style="${thS2}background:#E8F5E9;color:#2E7D32;min-width:44px">${h}</th>`).join('')}
        ${['굴착깊이','기울기','터파기깊이','터파기','모래1','모래2',
           '되메우기<br>(모래)','잔토량','포장철거<br>(대)','포장철거<br>(중)',
           '콘크리트<br>철거','투수콘<br>철거','보도블럭<br>설치/철거',
           '바닥면<br>다짐','ASP표층<br>(5CM)','ASP중층<br>(15CM)','ASP기층<br>(15CM)',
           '보조기층<br>(40~30CM)','동상방지층<br>(39CM)','프라임<br>코팅','텍코팅<br>2회']
          .map(h=>`<th style="${thS2}background:#E3F2FD;color:#1565C0;min-width:44px">${h}</th>`).join('')}
        ${['추가터파기','추가모래','잔토량','추가바닥다짐']
          .map(h=>`<th style="${thS2}background:#FFF3E0;color:#E65100;min-width:44px">${h}</th>`).join('')}
        ${['추가터파기','추가모래','잔토량','추가바닥다짐']
          .map(h=>`<th style="${thS2}background:#FCE4EC;color:#880E4F;min-width:44px">${h}</th>`).join('')}
      </tr>
    </thead>
    <tbody>`;

  ALL_PIPES.forEach((pipe,idx)=>{
    const T=calcUnitTosa(pipe), P=calcUnitPojang(pipe);
    const WT=calcWeldTosa(pipe), WP=calcWeldPojang(pipe);
    if(!T||!P||!WT||!WP) return;
    const P모래2합=_r4((P.모래2||0)+(P.모래3||0));
    const bg=idx%2===0?'#FFFFFF':'#F9FAFB';
    const fv=v=>{
      if(v===undefined||v===null) return '-';
      const n=Number(v); if(isNaN(n)) return '-';
      return `<span style="${n<0?'color:#DC2626;':''}">${n.toFixed(4)}</span>`;
    };
    const td=(v,b)=>`<td style="border:1px solid #ddd;padding:2px 4px;text-align:right;background:${b||bg}">${fv(v)}</td>`;
    const tdc=(v,b,fw)=>`<td style="border:1px solid #ddd;padding:2px 4px;text-align:center;background:${b||bg};font-weight:${fw||'normal'}">${fv(v)}</td>`;

    html+=`<tr style="background:${bg}">
      <td style="border:1px solid #ddd;padding:2px 5px;text-align:center;font-weight:700;font-size:10px">${pipe}</td>
      ${tdc(T.OD,bg)} ${tdc(T.A,bg)} ${tdc(T.L,bg,'600')}
      ${tdc(T.TP,'#F1F8E9')} ${tdc(T.α,'#F1F8E9')} ${tdc(T.H,'#F1F8E9')}
      ${td(T.터파기,'#F1F8E9')} ${td(T.모래1,'#F1F8E9')} ${td(T.모래2,'#F1F8E9')}
      ${td(T.되메우기,'#F1F8E9')} ${td(T.잔토,'#F1F8E9')}
      ${tdc(P.TP,'#E8F4FD')} ${tdc(P.α,'#E8F4FD')} ${tdc(P.H,'#E8F4FD')}
      ${td(P.터파기,'#E8F4FD')} ${td(P.모래1,'#E8F4FD')} ${td(P모래2합,'#E8F4FD')}
      ${td(P.되메우기,'#E8F4FD')} ${td(P.잔토,'#E8F4FD')}
      ${td(P.바닥,'#DCEEFB')} ${td(P.바닥,'#DCEEFB')} ${td(P.바닥,'#DCEEFB')}
      ${td(P.바닥,'#DCEEFB')} ${td(P.바닥,'#DCEEFB')}
      ${td(P.바닥,'#E8F4FD')} ${td(P.바닥,'#E8F4FD')} ${td(P.바닥,'#E8F4FD')}
      ${td(P.바닥,'#E8F4FD')} ${td(P.바닥,'#E8F4FD')} ${td(P.바닥,'#E8F4FD')}
      ${td(P.바닥,'#E8F4FD')}
      ${td(WT.추가터파기,'#FFF8F0')} ${td(WT.추가모래,'#FFF8F0')}
      ${td(WT.잔토량,'#FFF8F0')} ${tdc(WT.추가바닥면다짐,'#FFF8F0')}
      ${td(WP.추가터파기,'#FDEEF2')} ${td(WP.추가모래,'#FDEEF2')}
      ${td(WP.잔토량,'#FDEEF2')} ${tdc(WP.추가바닥면다짐,'#FDEEF2')}
    </tr>`;
  });

  html+=`</tbody></table></div>`;
  el.innerHTML=html;
}

/* ── 엑셀 내보내기 ── */
function exportUnitExcel(){
  if(typeof XLSX==='undefined'){if(typeof toast!=='undefined') toast('⚠️ SheetJS 필요');return;}
  const header=['관경','외경','관간격','바닥폭',
    '[비포장배관]굴착깊이','[비포장배관]기울기','[비포장배관]터파기깊이',
    '[비포장배관]터파기','[비포장배관]모래1','[비포장배관]모래2',
    '[비포장배관]되메우기','[비포장배관]잔토처리',
    '[포장배관]굴착깊이','[포장배관]기울기','[포장배관]터파기깊이',
    '[포장배관]터파기','[포장배관]모래1','[포장배관]모래2',
    '[포장배관]되메우기','[포장배관]잔토량','[포장배관]바닥면다짐',
    '[포장배관]ASP표층','[포장배관]ASP중층','[포장배관]ASP기층',
    '[포장배관]보조기층','[포장배관]동상방지층','[포장배관]프라임코팅','[포장배관]텍코팅',
    '[비포장용접]추가터파기','[비포장용접]추가모래','[비포장용접]잔토량','[비포장용접]추가바닥다짐',
    '[포장용접]추가터파기','[포장용접]추가모래','[포장용접]잔토량','[포장용접]추가바닥다짐'];
  const rows=ALL_PIPES.map(pipe=>{
    const T=calcUnitTosa(pipe)||{}, P=calcUnitPojang(pipe)||{};
    const WT=calcWeldTosa(pipe)||{}, WP=calcWeldPojang(pipe)||{};
    const P모래2합=_r4((P.모래2||0)+(P.모래3||0));
    return [pipe,T.OD,T.A,T.L,
      T.TP,T.α,T.H,T.터파기,T.모래1,T.모래2,T.되메우기,T.잔토,
      P.TP,P.α,P.H,P.터파기,P.모래1,P모래2합,P.되메우기,P.잔토,P.바닥,
      P.바닥,P.바닥,P.바닥,P.바닥,P.바닥,P.바닥,P.바닥,
      WT.추가터파기,WT.추가모래,WT.잔토량,WT.추가바닥면다짐,
      WP.추가터파기,WP.추가모래,WP.잔토량,WP.추가바닥면다짐];
  });
  const ws=XLSX.utils.aoa_to_sheet([header,...rows]);
  ws['!cols']=header.map(()=>({wch:14}));
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,'토공단위량');
  const ds=new Date().toISOString().slice(0,10).replace(/-/g,'');
  XLSX.writeFile(wb,`토공단위량_${ds}.xlsx`);
  if(typeof toast!=='undefined') toast('✅ 엑셀 내보내기 완료');
}
/* ── 탭 직접 진입용 래퍼 함수 ── */
function renderUnitBase_Tab(){
  const el = document.getElementById('cst-기초단위량');
  if(!el) return;
  // 기초단위량 하위탭 구조 생성
  el.innerHTML = `
    <div class="tab-bar" style="max-width:560px;margin-bottom:12px" id="unit-base-tab2">
      <div class="tab-btn on" data-tab="ubase-tosa2">토사구간</div>
      <div class="tab-btn" data-tab="ubase-pojang2">포장구간</div>
      <div class="tab-btn" data-tab="ubase-weld-t2">용접부 (토사)</div>
      <div class="tab-btn" data-tab="ubase-weld-p2">용접부 (포장)</div>
    </div>
    <div id="ubase-tosa2"   style="display:flex;gap:20px;align-items:flex-start"></div>
    <div id="ubase-pojang2" style="display:none;gap:20px;align-items:flex-start"></div>
    <div id="ubase-weld-t2" style="display:none;gap:20px;align-items:flex-start"></div>
    <div id="ubase-weld-p2" style="display:none;gap:20px;align-items:flex-start"></div>
  `;

  const SUB = ['ubase-tosa2','ubase-pojang2','ubase-weld-t2','ubase-weld-p2'];

  document.getElementById('unit-base-tab2').querySelectorAll('.tab-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
      document.getElementById('unit-base-tab2').querySelectorAll('.tab-btn')
        .forEach(b=>b.classList.remove('on'));
      btn.classList.add('on');
      SUB.forEach(id=>{
        const d = document.getElementById(id);
        if(d) d.style.display = (id===btn.dataset.tab) ? 'grid' : 'none';
      });
    });
  });

  // id 매핑해서 기존 함수 재사용
  _renderBaseTosaInto('ubase-tosa2');
  _renderBasePojangInto('ubase-pojang2');
  _renderBaseWeldTInto('ubase-weld-t2');
  _renderBaseWeldPInto('ubase-weld-p2');
}

function renderUnitCalc_Tab(){
  const el = document.getElementById('cst-산출단위량');
  if(!el || el.dataset.rendered) return;
  el.dataset.rendered = '1';
  // unit-calc-wrap 없이 직접 el에 렌더
  _renderUnitCalcInto(el);
}
