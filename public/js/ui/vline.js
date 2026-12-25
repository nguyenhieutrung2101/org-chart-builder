/* [giao diện] Tab Ngành dọc: cây những người ở cấp trên (tự gõ) và CBQLNS lấy từ Sơ đồ. CBQLNS gắn dưới ai thì người đó là ngành dọc của họ. */
import { starredNodes, vdisp } from '../core/doc.js';
import { BH, BW, PAD } from '../core/schema.js';
import { VGY, vlayout } from '../core/vline.js';
import { t } from '../platform/lang.js';
import { D, takeAnim, V } from '../app/state.js';
import { dispName } from '../app/text.js';
import { vAdd, vAddRoot, vAddSib, vDel, vEdit, vImport, vMove } from '../app/vline.js';
import { $, INK, put, sv, upperOnBlur } from './dom.js';
import { addScreen } from './nav.js';

// Chữ trong một box: bộ phận, chức danh, người
/** @param {HTMLElement} el @param {Frozen<VNode>} n */
function vtext(el, n){
  var dp = vdisp(n), any = false;
  /** @param {string} cls @param {string} txt */
  function add(cls, txt){ var e = document.createElement('div'); e.className = cls; e.textContent = txt; el.appendChild(e); any = true; }
  if (dp.dept) add('bd', dp.dept);
  if (dp.title) add('bt', dp.title);
  if (dp.person) add('bp', dp.person);
  if (!any) add('be', t('emptyBox'));
}
function renderVline(){
  var cv = $('vcanvas'), svg = $('vsvg'), pos = vlayout(), W = 300, H = 300;
  pos.forEach(function(p){ W = Math.max(W, p.x + BW + PAD); H = Math.max(H, p.y + BH + PAD); });
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  put(svg, 'width', W); put(svg, 'height', H);
  cv.querySelectorAll('.node').forEach(function(el){ el.remove(); });
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  D.vnodes.forEach(function(n, id){
    n.children.forEach(function(c){
      var a = pos.get(id), b = pos.get(c), y1 = a.y + BH;
      sv('path', { d:'M ' + (a.x + BW/2) + ' ' + y1 + ' V ' + (y1 + VGY/2) + ' H ' + (b.x + BW/2) + ' V ' + b.y, fill:'none', stroke:INK, 'stroke-width':2 }, svg);
    });
  });
  D.vnodes.forEach(function(n, id){
    var pv = pos.get(id), ac = takeAnim(id), d = document.createElement('div');
    d.className = 'node' + (id === V.vsel ? ' sel' : '') + (ac ? ' ' + ac : '');
    d.dataset.id = id;
    d.style.left = pv.x + 'px'; d.style.top = pv.y + 'px';
    d.style.background = n.orgId ? 'var(--paper)' : 'var(--cyan)';   // tự gõ = cyan, lấy từ Sơ đồ = trắng
    vtext(d, n);
    if (n.orgId){
      var tg = document.createElement('div'); tg.className = 'vorg';
      tg.textContent = vdisp(n).star ? '★ ' + t('cbqlns') : t('optStarRemoved').trim();
      tg.title = t('vorgTip');
      d.appendChild(tg);
    }
    d.onclick = function(e){ e.stopPropagation(); vselect(id); };
    cv.appendChild(d);
  });
  fillVImportPick();
}
// Chọn/bỏ chọn: vá class tại chỗ (tránh dựng lại canvas làm box dưới con trỏ bị "nảy")
/** @param {string | null} id */
function vselect(id){
  V.vsel = id;
  document.querySelectorAll('#vcanvas .node').forEach(function(el){
    el.classList.toggle('sel', el.dataset.id === V.vsel);
  });
  renderVPanel();
}
function renderVPanel(){
  var p = $('vpanel'), id = V.vsel;
  if (!id || !D.vnodes.has(id)){
    p.innerHTML = '<h2>' + t('vpanelH') + '</h2><div class="hint">' + t('vpanelEmptyHint') + '</div>';
    return;
  }
  var n = D.vnodes.get(id), dp = vdisp(n), imported = !!n.orgId;
  p.innerHTML =
      '<h2>' + t('vpanelH') + '</h2>'
    + '<label>' + t('lblDept') + '</label><input id="vfD"' + (imported ? ' disabled' : '') + '>'
    + '<label>' + t('lblTitle') + '</label><input id="vfC"' + (imported ? ' disabled' : '') + '>'
    + '<label>' + t('lblPerson') + '</label><input id="vfP"' + (imported ? ' disabled' : '') + '>'
    + (imported ? '<div class="hint" style="margin-top:8px">' + t('vImportedNote') + '</div>' : '')
    + '<div class="row"><button id="vbChild">' + t('btnChild') + '</button><button id="vbSib">' + t('btnSib') + '</button></div>'
    + '<div class="row"><button id="vbL">◀</button><button id="vbR">▶</button><button id="vbDel" class="danger">' + t('btnDel') + '</button></div>';
  var fD = $('vfD'); fD.value = dp.dept; upperOnBlur(fD);
  var fC = $('vfC'); fC.value = dp.title;
  var fP = $('vfP'); fP.value = dp.person;
  if (!imported){
    var patch = function(){ patchVNodeText(id); };
    fD.oninput = function(){ vEdit(id, 'dept', fD.value, patch); };
    fC.oninput = function(){ vEdit(id, 'title', fC.value, patch); };
    fP.oninput = function(){ vEdit(id, 'person', fP.value, patch); };
  }
  $('vbChild').onclick = function(){ vAdd(id); typeName(); };
  $('vbSib').onclick   = function(){ vAddSib(id); typeName(); };
  $('vbL').onclick     = function(){ vMove(id, -1); };
  $('vbR').onclick     = function(){ vMove(id, +1); };
  $('vbDel').onclick   = function(){ vDel(id); };
}
// Gõ trong panel -> vá chữ trong đúng box đó, không dựng lại sơ đồ
/** @param {string} id */
function patchVNodeText(id){
  /** @type {HTMLElement} */ var el = document.querySelector('#vcanvas .node[data-id="' + id + '"]');
  if (!el) return;
  el.querySelectorAll('.bd,.bt,.bp,.be').forEach(function(x){ x.remove(); });
  vtext(el, D.vnodes.get(id));
}
function typeName(){ var f = $('vfD'); if (f) f.focus(); }         // vừa thêm ai thì gõ luôn cho người đó
// Danh sách để lấy từ Sơ đồ: chỉ box ★ CBQLNS chưa có mặt trên cây này
function fillVImportPick(){
  var s = $('vImportPick');
  var cur = s.value; s.innerHTML = '';
  var o0 = document.createElement('option'); o0.value=''; o0.textContent = t('optPickStar');
  s.appendChild(o0);
  var used = new Set();
  D.vnodes.forEach(function(n){ if (n.orgId) used.add(n.orgId); });
  starredNodes().forEach(function(n){
    if (used.has(n.id)) return;
    var o = document.createElement('option');
    o.value = n.id;
    o.textContent = '★ ' + dispName(n) + (n.person ? ' — ' + n.person : '');
    s.appendChild(o);
  });
  if (cur && D.nodes.has(cur) && !used.has(cur)) s.value = cur;
}

export function initVline(){
  addScreen('vline', { draw:function(){ renderVline(); renderVPanel(); } });
  $('bVRoot').onclick   = function(){ vAddRoot(); typeName(); };
  $('bVImport').onclick = function(){ vImport($('vImportPick').value); };

  // Kéo nền để di chuyển, như ở tab Sơ đồ
  var cw = $('vcanvasWrap');
  /** @type {number | null} */ var pid = null;
  var active=false, moved=false, px=0, py=0, sx=0, sy=0;
  cw.addEventListener('pointerdown', function(e){
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('.node')) return;
    active = true; moved = false; pid = e.pointerId;
    px = e.clientX; py = e.clientY; sx = cw.scrollLeft; sy = cw.scrollTop;
    cw.classList.add('panning');
    if (cw.setPointerCapture){ try{ cw.setPointerCapture(pid); }catch(_){/**/} }
  });
  cw.addEventListener('pointermove', function(e){
    if (!active) return;
    var dx = e.clientX - px, dy = e.clientY - py;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
    cw.scrollLeft = sx - dx; cw.scrollTop = sy - dy;
  });
  function up(){
    active = false; cw.classList.remove('panning');
    if (cw.releasePointerCapture && pid != null){ try{ cw.releasePointerCapture(pid); }catch(_){/**/} }
    pid = null;
  }
  cw.addEventListener('pointerup', up);
  cw.addEventListener('pointercancel', up);
  cw.addEventListener('click', function(e){
    if (moved){ moved = false; e.stopPropagation(); e.preventDefault(); return; }
    if (!e.target.closest('.node')) vselect(null);
  }, true);
}
