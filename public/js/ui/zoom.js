/* [giao diện] Tab Sơ đồ: phóng to, thu nhỏ, cuộn, và bản đồ thu nhỏ ở góc. Chỉ là cách nhìn, không lưu vào file. */
import { layout } from '../core/org.js';
import { BH, BW, TCOLOR } from '../core/schema.js';
import { D, V } from '../app/state.js';
import { $, INK, keyed, put, sv } from './dom.js';

export let zoom = 1, worldW = 300, worldH = 300;            // worldW/H = kích thước sơ đồ ở lần vẽ gần nhất
/** @param {number} w @param {number} h */
export function setWorld(w, h){ worldW = w; worldH = h; }
const ZMIN = 0.2, ZMAX = 2;
export const ZSTEP = 1.2;
const MMW = 200, MMH = 150;               // khung minimap

// Áp zoom hiện tại: sizer nhận kích thước world×zoom (tạo vùng cuộn), canvas scale(zoom).
export function applyZoomView(){
  var sz = $('canvasSizer');
  if (sz){ sz.style.width = (worldW*zoom)+'px'; sz.style.height = (worldH*zoom)+'px'; }
  $('canvas').style.transform = 'scale(' + zoom + ')';
  var lbl = $('zoomLbl'); if (lbl) lbl.textContent = Math.round(zoom*100) + '%';
}
function fitScale(){ var cw = $('canvasWrap'); return Math.min(cw.clientWidth / worldW, cw.clientHeight / worldH); }   // tỉ lệ để cả sơ đồ lọt khung nhìn
// 20%–200%; sơ đồ rộng tới mức 20% vẫn chưa thấy hết thì được thu tiếp, tới đúng mức vừa màn hình
/** @param {number} z */
function clampZoom(z){ var f = fitScale(); return Math.min(ZMAX, Math.max(f > 0 ? Math.min(ZMIN, f) : ZMIN, z)); }
export function fitZoom(){
  var cw = $('canvasWrap');
  zoomAnim = null;                                  // huỷ animation dở dang
  zoom = clampZoom(Math.min(fitScale(), 1));
  applyZoomView();
  cw.scrollLeft = 0; cw.scrollTop = 0;
  syncMiniView();
}

// Zoom MƯỢT: không nhảy thẳng tới mức mới mà nội suy ease-out mỗi frame về target,
// suốt quá trình giữ nguyên điểm world dưới con trỏ (anchor). Lăn dồn dập chỉ nâng target.
/** @type {ZoomAnim | null} */
let zoomAnim = null;
/** @param {number} nz @param {number} [ax] @param {number} [ay] */
export function animateZoomTo(nz, ax, ay){
  nz = clampZoom(nz);
  var cw = $('canvasWrap');
  if (ax == null){ ax = cw.clientWidth/2; ay = cw.clientHeight/2; }
  var running = !!zoomAnim;
  zoomAnim = { target: nz, ax: ax, ay: ay,
               wx: (cw.scrollLeft + ax) / zoom,
               wy: (cw.scrollTop  + ay) / zoom };
  if (!running) requestAnimationFrame(zoomStep);
}
function zoomStep(){
  var a = zoomAnim; if (!a) return;
  var cw = $('canvasWrap');
  var d = a.target - zoom;
  var done = Math.abs(d) < 0.0015;
  zoom = done ? a.target : zoom + d * 0.3;
  applyZoomView();
  cw.scrollLeft = a.wx * zoom - a.ax;
  cw.scrollTop  = a.wy * zoom - a.ay;
  syncMiniView();
  if (done){ zoomAnim = null; return; }
  requestAnimationFrame(zoomStep);
}
// Cuộn canvas sao cho box nằm giữa vùng nhìn — layout() thuần nên gọi lại không có side effect
/** @param {string | null} id */
export function scrollNodeIntoView(id){
  if (!id || !D.nodes.has(id)) return;
  var L = layout();
  if (!L.vis.has(id)) return;
  var p = L.pos.get(id), cw = $('canvasWrap');
  cw.scrollLeft = Math.max(0, (p.x + BW/2)*zoom - cw.clientWidth/2);
  cw.scrollTop  = Math.max(0, (p.y + BH/2)*zoom - cw.clientHeight/2);
  syncMiniView();
}

/* ---------- bản đồ thu nhỏ ---------- */
let miniScale = 1;
// Vẽ snapshot: mỗi node visible = 1 rect nhỏ (màu theo cấp T). Luôn vẽ khi có node để lúc
// zoom vượt viewport có thể hiện ngay; quyết định ẩn/hiện để syncMiniView lo (chạy mỗi zoom/cuộn).
/** @param {ChartLayout} L */
export function renderMinimap(L){
  var mm = $('minimap'), svg = $('miniSvg');
  if (!mm || !svg) return;
  // Khung minimap co đúng theo tỉ lệ sơ đồ (MMW×MMH chỉ là ngân sách tối đa) —
  // sơ đồ ngang dài không còn để trống một dải to bên dưới.
  miniScale = Math.min(MMW / worldW, MMH / worldH);
  mm.style.width  = Math.round(worldW * miniScale) + 'px';
  mm.style.height = Math.round(worldH * miniScale) + 'px';
  svg.setAttribute('viewBox', '0 0 ' + worldW + ' ' + worldH);
  svg.setAttribute('preserveAspectRatio', 'xMinYMin meet');
  keyed(svg, Array.from(L.vis), function(id){ return D.nodes.get(id).t; }, function(id){
    return sv('rect', { 'data-id':id, width:BW, height:BH, fill:TCOLOR[D.nodes.get(id).t] || '#ffffff' });
  }).forEach(function(k, id){
    var p = L.pos.get(id); put(k.el, 'x', p.x); put(k.el, 'y', p.y); miniSel(k.el, id === V.sel);
  });
  syncMiniView();
}
/** @param {Element} r @param {boolean} on */
export function miniSel(r, on){ put(r, 'stroke', on ? '#6B8FE8' : INK); put(r, 'stroke-width', on ? 8 : 3); }
// Ô viewport trên minimap = vùng world đang hiển thị; đồng thời tự ẩn khi cả sơ đồ đã lọt viewport.
function syncMiniView(){
  var mm = $('minimap'), mv = $('miniView'), cw = $('canvasWrap');
  if (!mm || !mv) return;
  var needed = $('miniSvg').querySelector('rect') &&
               (worldW*zoom > cw.clientWidth + 4 || worldH*zoom > cw.clientHeight + 4);
  mm.classList.toggle('hidden', !needed);
  if (!needed) return;
  mv.style.left   = (cw.scrollLeft/zoom * miniScale) + 'px';
  mv.style.top    = (cw.scrollTop /zoom * miniScale) + 'px';
  mv.style.width  = Math.min(worldW, cw.clientWidth /zoom) * miniScale + 'px';
  mv.style.height = Math.min(worldH, cw.clientHeight/zoom) * miniScale + 'px';
}

export function initZoom(){
  var mm = $('minimap'), cw = $('canvasWrap');
  // Lăn chuột = zoom quanh con trỏ (kiểu Figma/Miro). Hệ số theo deltaY liên tục (exp) thay vì nấc cố định -> trackpad lẫn chuột đều mượt.
  cw.addEventListener('wheel', function(e){
    e.preventDefault();
    var rc = cw.getBoundingClientRect();
    var factor = Math.exp(-e.deltaY * 0.0022);
    factor = Math.max(0.6, Math.min(1.67, factor));
    var base = zoomAnim ? zoomAnim.target : zoom;      // lăn dồn dập: cộng dồn vào target
    animateZoomTo(base * factor, e.clientX - rc.left, e.clientY - rc.top);
  }, { passive:false });
  cw.addEventListener('scroll', syncMiniView);         // kéo nền / thanh cuộn -> đồng bộ ô viewport trên minimap
  $('bZoomIn').onclick    = function(){ animateZoomTo((zoomAnim ? zoomAnim.target : zoom) * ZSTEP); };
  $('bZoomOut').onclick   = function(){ animateZoomTo((zoomAnim ? zoomAnim.target : zoom) / ZSTEP); };
  $('bZoomReset').onclick = function(){ animateZoomTo(1); };
  $('bZoomFit').onclick   = fitZoom;

  // Bấm/kéo trên minimap: canh vùng nhìn vào điểm world tương ứng
  /** @type {number | null} */ var pid = null;
  var dragging = false;
  /** @param {PointerEvent} e */
  function jump(e){
    var rc = mm.getBoundingClientRect();
    var wx = (e.clientX - rc.left) / miniScale;         // toạ độ world từ vị trí bấm trên minimap
    var wy = (e.clientY - rc.top)  / miniScale;
    cw.scrollLeft = wx*zoom - cw.clientWidth/2;          // canh giữa viewport vào điểm đó
    cw.scrollTop  = wy*zoom - cw.clientHeight/2;
    syncMiniView();
  }
  mm.addEventListener('pointerdown', function(e){
    dragging = true; pid = e.pointerId; mm.classList.add('live');   // đang kéo: ô định vị bám tay, không trượt trễ
    if (mm.setPointerCapture){ try{ mm.setPointerCapture(pid); }catch(_){/**/} }
    jump(e); e.preventDefault();
  });
  mm.addEventListener('pointermove', function(e){ if (dragging) jump(e); });
  function up(){ dragging = false; mm.classList.remove('live');
    if (mm.releasePointerCapture && pid!=null){ try{ mm.releasePointerCapture(pid); }catch(_){/**/} }
    pid = null; }
  mm.addEventListener('pointerup', up);
  mm.addEventListener('pointercancel', up);
}
