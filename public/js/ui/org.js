/* [giao diện] Tab Sơ đồ: sơ đồ, panel của box đang chọn, bảng phân cấp. */
import { hcOf, layout, subCount } from '../core/org.js';
import { BH, BR_COLOR, BRANCHES, BW, GY, LEVELS, LMAX, PAD, rnum, TCOLOR } from '../core/schema.js';
import { t, tf } from '../platform/lang.js';
import { copyTable, exportDrawio } from '../app/files.js';
import { addChild, addRoot, addSib, clearFocus, delNode, editNode, moveSib, setBranch, setFocus, setT, toggleCollapse, toggleStar } from '../app/org.js';
import { animNextBox, D, staleTabs, takeAnim, V } from '../app/state.js';
import { buildGrid, cellText, dispName, segLabel } from '../app/text.js';
import { $, INK, keyed, put, putClass, replay, sv, tableFrame, upperOnBlur } from './dom.js';
import { refreshStateLabels } from './labels.js';
import { addScreen, renderAll } from './nav.js';
import { applyZoomView, miniSel, renderMinimap, scrollNodeIntoView, setWorld, worldH, worldW } from './zoom.js';

/* ---------- sơ đồ ---------- */
// Một box trên canvas, chưa có vị trí và chưa có class trạng thái: hai thứ đó renderCanvas đặt lên phần tử được giữ lại
/** @param {string} id */
function nodeEl(id){
  var n = D.nodes.get(id), d = document.createElement('div');
  /** @param {string} cls @param {string} txt @param {string} [tip] */
  function add(cls, txt, tip){ var e = document.createElement('div'); e.className = cls; e.textContent = txt; if (tip) e.title = tip; d.appendChild(e); return e; }
  d.className = 'node'; d.dataset.id = id;                                                  // data-id: cho select() vá class tại chỗ
  d.style.background = TCOLOR[n.t] || '#ffffff';
  add('tt', n.t);
  if (n.star) add('st', '★', t('tipStar'));
  // Trùng màu badge với màu nền box theo cấp -> đảo (nền mực, chữ màu nhánh) cho khỏi hoà lẫn
  if (n.br) add('vh br-' + n.br + (TCOLOR[n.t] === BR_COLOR[n.br] ? ' inv' : ''), t(`brBadge${n.br}`), tf('brTipNode', { br: segLabel(n.br) }));
  if (n.dept) add('bd', n.dept);
  if (n.title) add('bt', n.title);
  if (n.person) add('bp', n.person);
  if (!n.dept && !n.title && !n.person) add('be', t('emptyBox'));
  if (n.collapsed && n.children.length) add('hid', '+' + (subCount(id) - 1), tf('hidTip', { n: subCount(id) - 1 }))
    .onclick = function(e){ e.stopPropagation(); toggleCollapse(id); };
  d.title = cellText(n) + '\n[' + n.t + ']' + (n.br ? '\n[' + segLabel(n.br) + ']' : '');
  d.onclick    = function(e){ e.stopPropagation(); pickBox(id); };
  d.ondblclick = function(e){ e.stopPropagation(); pickBox(id, true); };
  return d;
}
/** @param {string} id */
function nodeMark(id){                         // mọi thứ nodeEl đọc
  var n = D.nodes.get(id);
  return [n.t, n.star, n.br, n.dept, n.title, n.person, n.collapsed && n.children.length ? subCount(id) : ''].join('\u0001');
}
// Box vừa bị xoá mờ dần tại chỗ cũ rồi tự gỡ; keyed() để yên phần tử .gone
/** @param {HTMLElement} cv */
function fadeDeleted(cv){
  if (!V.anim || V.anim.cls !== 'gone') return;
  var el = cv.querySelector('.node[data-id="' + V.anim.id + '"]'); V.anim = null;
  if (el){ el.classList.add('gone'); setTimeout(function(){ el.remove(); }, 250); }
}
/** @param {ChartLayout} L */
export function renderCanvas(L){
  var cv = $('canvas'), svg = $('svg');
  var maxX = 0;
  L.pos.forEach(function(p){ if (p.x > maxX) maxX = p.x; });
  setWorld(Math.max(300, L.vis.size ? maxX + BW + PAD : 0), Math.max(300, L.vis.size ? PAD*2 + L.keys.length*(BH+GY) - GY : 0));
  cv.style.width  = worldW + 'px';
  cv.style.height = worldH + 'px';
  put(svg, 'width', worldW); put(svg, 'height', worldH);
  applyZoomView();                                  // sizer = world×zoom + scale(zoom)

  /** @type {Map<string, string>} */ var line = new Map();      // box con -> đường nối từ cấp trên xuống nó
  L.vis.forEach(function(id){
    var a = L.pos.get(id), x1 = a.x + BW/2, y1 = a.y + BH;
    D.nodes.get(id).children.forEach(function(c){
      var b = L.pos.get(c);
      if (b) line.set(c, 'M ' + x1 + ' ' + y1 + ' V ' + (y1 + GY/2) + ' H ' + (b.x + BW/2) + ' V ' + b.y);
    });
  });
  keyed(svg, Array.from(line.keys()), function(){ return ''; }, function(){
    return sv('path', { fill:'none', stroke:INK, 'stroke-width':2 });
  }).forEach(function(k, id){ put(k.el, 'd', line.get(id)); });

  fadeDeleted(cv);
  keyed(cv, Array.from(L.vis), nodeMark, nodeEl).forEach(function(k, id){
    var p = L.pos.get(id), x = p.x + 'px', y = p.y + 'px', st = k.el.style;
    if (st.left !== x) st.left = x;
    if (st.top !== y) st.top = y;
    putClass(k.el, id === V.sel ? 'node sel' : 'node', takeAnim(id));
  });

  var chip = $('focusChip');
  if (D.focusId && D.nodes.has(D.focusId)){
    chip.hidden = false; $('focusName').textContent = dispName(D.nodes.get(D.focusId));
  } else chip.hidden = true;

  renderMinimap(L);
}

/* ---------- panel ---------- */
function renderPanel(){
  var p = $('panel');
  var id = V.sel;
  if (!id || !D.nodes.has(id)){
    p.innerHTML = '<h2>' + t('panelEmptyH') + '</h2><div class="hint">' + t('panelEmptyHint') + '</div>';
    return;
  }
  var n = D.nodes.get(id);
  var minR = n.parent ? rnum(D.nodes.get(n.parent).t) : 0;
  var opts = '';
  for (var i = minR; i <= LMAX; i++) opts += '<option>' + LEVELS[i] + '</option>';
  var brOpts = '<option value="">' + t('brNone') + '</option>';
  BRANCHES.forEach(function(k){
    brOpts += '<option value="' + k + '">' + segLabel(k) + '</option>';
  });

  p.innerHTML =
      '<h2>' + t('panelH') + '</h2>'
    + '<label>' + t('lblDept') + '</label><input id="fD" autocomplete="off">'
    + '<label>' + t('lblTitle') + '</label><input id="fC" autocomplete="off">'
    + '<label>' + t('lblPerson') + '</label><input id="fP" autocomplete="off">'
    + '<label>' + t('lblLevel') + (minR > 0 ? tf('lblLevelMin', { L: LEVELS[minR] }) : '') + '</label>'
    + '<select id="fT">' + opts + '</select>'
    + '<label>' + t('lblHc') + '</label><input id="fHc" type="number" min="0" step="1" autocomplete="off"' + (n.children.length ? ' disabled' : '') + '>'
    + '<div class="hint">' + (n.children.length ? t('hcAutoNote') : t('hcLeafNote')) + '</div>'
    + '<div class="ck"><input type="checkbox" id="fStar"><label for="fStar" style="margin:0">' + t('ckCbqlns') + '</label></div>'
    + '<label>' + t('lblBranch') + '</label><select id="fBr">' + brOpts + '</select>'
    + '<div class="row"><button id="bChild" class="primary">' + t('btnChild') + '</button><button id="bSib">' + t('btnSib') + '</button></div>'
    + '<div class="row"><button id="bClps">' + (n.collapsed ? t('btnExpand') : t('btnCollapse')) + '</button>'
    +   '<button id="bFocus">' + (D.focusId === id ? t('btnUnfocus') : t('btnFocus')) + '</button></div>'
    + '<div class="row"><button id="bL">◀</button><button id="bR">▶</button><button id="bDel" class="danger">' + t('btnDel') + '</button></div>'
    + '<div class="hint" style="margin-top:10px">' + t('panelHint') + '</div>';

  var fD = $('fD'); fD.value = n.dept; upperOnBlur(fD);
  fD.oninput = function(){ editNode(id, 'dept', fD.value, redrawBoxes); };
  var fC = $('fC'); fC.value = n.title;
  fC.oninput = function(){ editNode(id, 'title', fC.value, redrawBoxes); };
  var fP = $('fP'); fP.value = n.person;
  fP.oninput = function(){ editNode(id, 'person', fP.value, redrawBoxes); };

  var sT = $('fT'); sT.value = n.t;
  sT.onchange = function(){ setT(id, sT.value); };
  var fHc = $('fHc'); fHc.value = n.children.length ? hcOf(id) : (n.hc == null ? '' : n.hc);
  fHc.oninput = function(){ editNode(id, 'hc', fHc.value, redrawBoxes); };
  var ck = $('fStar'); ck.checked = !!n.star;
  ck.onchange = function(){ toggleStar(id); };
  var sBr = $('fBr'); sBr.value = n.br || '';
  sBr.onchange = function(){ setBranch(id, sBr.value); };

  if (!n.children.length) $('bClps').disabled = true;
  $('bClps').onclick  = function(){ toggleCollapse(id); };
  $('bFocus').onclick = function(){ if (D.focusId === id) unfocus(); else { setFocus(id); scrollNodeIntoView(id); } };
  $('bChild').onclick = function(){ addChild(id); };
  $('bSib').onclick   = function(){ addSib(id); };
  $('bL').onclick     = function(){ moveSib(id, -1); };
  $('bR').onclick     = function(){ moveSib(id, 1); };
  $('bDel').onclick   = function(){ delNode(id); };
}
function unfocus(){                     // giữ box vừa thôi xem riêng trong tầm nhìn
  var keep = D.focusId;
  clearFocus(); scrollNodeIntoView(keep);
}

/* ---------- bảng phân cấp ---------- */
const COLW_ORG = 176;                   // độ rộng một cột (px)
// Bảng phân cấp: colgroup cố định độ rộng MỖI cột (COLW_ORG px)
// -> tên dài tự ngắt dòng trong cột, tổng bề rộng = số cột × COLW_ORG, cuộn ngang trong .scrollTbl
// Khung bảng chỉ dựng lại khi số cột đổi; còn lại chỉ ghi vào những ô có chữ khác, nên chỗ đang cuộn tới được giữ nguyên.
// Đang thu gọn thì chưa vẽ gì: applyTblCollapsed() vẽ lúc mở ra.
/** @type {{ head: string, body: HTMLElement, rows: string[][] } | null} */
let orgTbl = null;                             // bảng đang hiện; rows = chữ của từng ô
/** @param {ChartLayout} L */
function renderTable(L){
  var host = $('tblHost');
  if (V.tblCollapsed){ host.innerHTML = ''; return; }
  if (!L.vis.size){ host.innerHTML = '<div class="hint">' + t('orgTableEmpty') + '</div>'; return; }
  var g = buildGrid(L), head = g.header.join('\t');
  if (!orgTbl || !orgTbl.body.isConnected || orgTbl.head !== head)
    orgTbl = { head:head, body:tableFrame(host, '', g.header, function(){ return COLW_ORG + 'px'; }).appendChild(document.createElement('tbody')), rows:[] };
  var body = orgTbl.body, was = orgTbl.rows;
  g.rows.forEach(function(r, i){
    var tr = body.children[i];
    if (!tr){ tr = document.createElement('tr'); r.forEach(function(){ tr.appendChild(document.createElement('td')); }); body.appendChild(tr); }
    r.forEach(function(cell, j){
      if (was[i] && was[i][j] === cell) return;
      var td = tr.children[j]; td.textContent = cell; td.className = cell === '—' ? 'dash' : '';
    });
  });
  while (body.children.length > g.rows.length) body.lastElementChild.remove();
  orgTbl.rows = g.rows;
}
function applyTblCollapsed(){
  $('tblHost').style.display = V.tblCollapsed ? 'none' : 'flex';
  $('tableSec').classList.toggle('collapsed', V.tblCollapsed);
  if (V.mod === 'flow' && V.tab === 'org') renderTable(layout());
  refreshStateLabels();
}

/* ---------- vẽ, chọn ---------- */
function drawOrg(){
  var L = layout();
  if (V.sel && !L.vis.has(V.sel)) V.sel = null;
  renderCanvas(L); renderPanel(); renderTable(L);
}
// Đang gõ trong panel: vẽ lại sơ đồ và bảng, không dựng lại panel đang giữ con trỏ
function redrawBoxes(){ var L = layout(); renderCanvas(L); renderTable(L); staleTabs.org = false; }
// Chọn box: nếu box đã có trên sơ đồ (hoặc bỏ chọn) thì chỉ VÁ class tại chỗ, vì dựng lại làm box dưới con trỏ mất :hover, nhìn như bị "nảy".
// Box vừa thêm (chưa có trong DOM) thì vẽ lại cả tab, kèm hiệu ứng.
/** @param {string | null} id @param {boolean} [focus] */
function pickBox(id, focus){
  V.sel = id;
  if (!id || document.querySelector('#canvas .node[data-id="' + id + '"]')){ applySelDom(); renderPanel(); }
  else { animNextBox(id, 'pop'); renderAll(); }
  if (focus){ var f = $('fD'); if (f) f.focus(); }
}
function applySelDom(){
  document.querySelectorAll('#canvas .node').forEach(function(el){
    el.classList.toggle('sel', el.dataset.id === V.sel);
  });
  document.querySelectorAll('#miniSvg rect').forEach(function(r){ miniSel(r, r.getAttribute('data-id') === V.sel); });
  /** @type {HTMLElement | null} */ var cur = V.sel && document.querySelector('#canvas .node[data-id="' + V.sel + '"]');
  if (cur) replay(cur, 'flash');                  // vòng chọn nháy một nhịp cho mắt tìm thấy box trên sơ đồ lớn
}

export function initOrg(){
  addScreen('org', { draw:drawOrg, select:pickBox });

  // Kéo nền để di chuyển; bấm nền để bỏ chọn
  var cw = $('canvasWrap');
  /** @type {number | null} */ var pid = null;
  var active=false, moved=false, px=0, py=0, sx=0, sy=0;
  cw.addEventListener('pointerdown', function(e){
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('.node')) return;
    active = true; moved = false; pid = e.pointerId;
    px = e.clientX; py = e.clientY; sx = cw.scrollLeft; sy = cw.scrollTop;
    if (cw.setPointerCapture && pid != null){ try{ cw.setPointerCapture(pid); }catch(_){/**/} }
  });
  cw.addEventListener('pointermove', function(e){
    if (!active) return;
    var dx = e.clientX - px, dy = e.clientY - py;
    if (!moved && (Math.abs(dx) > 5 || Math.abs(dy) > 5)){ moved = true; cw.classList.add('panning'); }
    if (moved){ cw.scrollLeft = sx - dx; cw.scrollTop = sy - dy; }
  });
  function up(){
    if (!active) return;
    active = false; cw.classList.remove('panning');
    if (cw.releasePointerCapture && pid != null){ try{ cw.releasePointerCapture(pid); }catch(_){/**/} }
    pid = null;
  }
  cw.addEventListener('pointerup', up);
  cw.addEventListener('pointercancel', up);
  cw.addEventListener('click', function(e){
    if (moved){ moved = false; e.stopPropagation(); e.preventDefault(); return; }
    if (!e.target.closest('.node')) pickBox(null);      // bỏ chọn: vá class, không dựng lại sơ đồ
  }, true);

  $('bRoot').onclick   = addRoot;
  $('bCopy').onclick   = copyTable;
  $('bDrawio').onclick = exportDrawio;
  $('bUnfocus').onclick = unfocus;
  $('bTglChart').onclick = function(){                 // ẩn sơ đồ: bảng chiếm toàn màn hình
    V.chartHidden = !V.chartHidden;
    document.querySelector('main').style.display = V.chartHidden ? 'none' : 'flex';
    $('tableSec').classList.toggle('full', V.chartHidden);
    refreshStateLabels();
  };
  $('bTglPanel').onclick = function(){
    V.panelHidden = !V.panelHidden;
    $('panel').style.display = V.panelHidden ? 'none' : '';
    refreshStateLabels();
  };
  $('bTgl').onclick = function(){ V.tblCollapsed = !V.tblCollapsed; applyTblCollapsed(); };
  applyTblCollapsed();
}
