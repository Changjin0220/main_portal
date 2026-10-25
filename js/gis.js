/* ══════════════════════════════════════════
   GIS — 배관위험성평가 지도를 iframe으로 임베드 (index.html #vworld-map)
   Vworld API 키 연동은 더 이상 사용하지 않음
══════════════════════════════════════════ */
function toggleGisFullscreen(){
  const el = document.getElementById('vworld-map');
  if(!document.fullscreenElement){
    (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
  } else {
    (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
  }
}
