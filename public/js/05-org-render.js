"use strict";
/* [6] Render tab Sơ đồ: canvas, panel, bảng phân cấp, renderAll — Org Builder. Các file js/ dùng chung state global, nạp theo thứ tự trong index.html. */
/* ============ [6] RENDER TAB SƠ ĐỒ ============ */
// Một box trên canvas, chưa có vị trí và chưa có class trạng thái: hai thứ đó renderCanvas đặt lên phần tử được giữ lại
function nodeEl(id){
  var n = nodes.get(id), d = document.createElement('div');
  function add(cls, txt, tip){ var e = document.createElement('div'); e.className = cls; e.textContent = txt; if (tip) e.title = tip; d.appendChild(e); return e; }
  d.className = 'node'; d.dataset.id = id;                                                  // data-id: cho select() vá class tại chỗ
  d.style.background = TCOLOR[n.t] || '#ffffff';
  add('tt', n.t);
  if (n.star) add('st', '★', t('tipStar'));
  // Trùng màu badge với màu nền box theo cấp -> đảo (nền mực, chữ màu nhánh) cho khỏi hoà lẫn
  if (n.br) add('vh br-' + n.br + (TCOLOR[n.t] === BR_COLOR[n.br] ? ' inv' : ''), t('brBadge' + n.br), tf('brTipNode', { br: segLabel(n.br) }));
  if (n.dept) add('bd', n.dept);
  if (n.title) add('bt', n.title);
  if (n.person) add('bp', n.person);
  if (!n.dept && !n.title && !n.person) add('be', t('emptyBox'));
  if (n.collapsed && n.children.length) add('hid', '+' + (subCount(id) - 1), tf('hidTip', { n: subCount(id) - 1 }))
    .onclick = function(e){ e.stopPropagation(); toggleCollapse(id); };
  d.title = cellText(n) + '\n[' + n.t + ']' + (n.br ? '\n[' + segLabel(n.br) + ']' : '');
  d.onclick    = function(e){ e.stopPropagation(); select(id); };
  d.ondblclick = function(e){ e.stopPropagation(); select(id, true); };
  return d;
}
function nodeMark(id){                         // mọi thứ nodeEl đọc
  var n = nodes.get(id);
  return [n.t, n.star, n.br, n.dept, n.title, n.person, n.collapsed && n.children.length ? subCount(id) : ''].join('\u0001');
}
function renderCanvas(L){
  var cv = $('canvas'), svg = $('svg');
  var maxX = 0;
  L.pos.forEach(function(p){ if (p.x > maxX) maxX = p.x; });
  worldW = Math.max(300, L.vis.size ? maxX + BW + PAD : 0);
  worldH = Math.max(300, L.vis.size ? PAD*2 + L.keys.length*(BH+GY) - GY : 0);
  cv.style.width  = worldW + 'px';
  cv.style.height = worldH + 'px';
  put(svg, 'width', worldW); put(svg, 'height', worldH);
  applyZoomView();                                  // sizer = world×zoom + scale(zoom)

  var line = new Map();                             // box con -> đường nối từ cấp trên xuống nó
  L.vis.forEach(function(id){
    var a = L.pos.get(id), x1 = a.x + BW/2, y1 = a.y + BH;
    nodes.get(id).children.forEach(function(c){
      var b = L.pos.get(c);
      if (b) line.set(c, 'M ' + x1 + ' ' + y1 + ' V ' + (y1 + GY/2) + ' H ' + (b.x + BW/2) + ' V ' + b.y);
    });
  });
  keyed(svg, Array.from(line.keys()), function(){ return ''; }, function(){
    return sv('path', { fill:'none', stroke:INK, 'stroke-width':2 });
  }).forEach(function(k, id){ put(k.el, 'd', line.get(id)); });

  keyed(cv, Array.from(L.vis), nodeMark, nodeEl).forEach(function(k, id){
    var p = L.pos.get(id), x = p.x + 'px', y = p.y + 'px', st = k.el.style;
    if (st.left !== x) st.left = x;
    if (st.top !== y) st.top = y;
    putClass(k.el, id === sel ? 'node sel' : 'node', takeAnim(id));
  });

  var chip = $('focusChip');
  if (focusId && nodes.has(focusId)){
    chip.hidden = false; $('focusName').textContent = dispName(nodes.get(focusId));
  } else chip.hidden = true;

  renderMinimap(L);
}

function renderPanel(){
  var p = $('panel');
  if (!sel || !nodes.has(sel)){
    p.innerHTML = '<h2>' + t('panelEmptyH') + '</h2><div class="hint">' + t('panelEmptyHint') + '</div>';
    return;
  }
  var n = nodes.get(sel);
  var minR = n.parent ? rnum(nodes.get(n.parent).t) : 0;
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
    +   '<button id="bFocus">' + (focusId === sel ? t('btnUnfocus') : t('btnFocus')) + '</button></div>'
    + '<div class="row"><button id="bL">◀</button><button id="bR">▶</button><button id="bDel" class="danger">' + t('btnDel') + '</button></div>'
    + '<div class="hint" style="margin-top:10px">' + t('panelHint') + '</div>';

  var fD = $('fD'); fD.value = n.dept; upperOnBlur(fD);
  fD.oninput = function(){ mutate('e:' + sel + ':d', function(){ n.dept = fD.value.toUpperCase(); }, refreshView); };
  var fC = $('fC'); fC.value = n.title;
  fC.oninput = function(){ mutate('e:' + sel + ':c', function(){ n.title = fC.value; }, refreshView); };
  var fP = $('fP'); fP.value = n.person;
  fP.oninput = function(){ mutate('e:' + sel + ':p', function(){ n.person = fP.value; }, refreshView); };

  var sT = $('fT'); sT.value = n.t;
  sT.onchange = function(){ setT(sel, sT.value); };
  var fHc = $('fHc'); fHc.value = n.children.length ? hcOf(sel) : (n.hc == null ? '' : n.hc);
  fHc.oninput = function(){ setHc(sel, fHc.value); };
  var ck = $('fStar'); ck.checked = !!n.star;
  ck.onchange = function(){ toggleStar(sel); };
  var sBr = $('fBr'); sBr.value = n.br || '';
  sBr.onchange = function(){ setBranch(sel, sBr.value); };

  if (!n.children.length) $('bClps').disabled = true;
  $('bClps').onclick  = function(){ toggleCollapse(sel); };
  $('bFocus').onclick = function(){ (focusId === sel) ? clearFocus() : setFocus(sel); };
  $('bChild').onclick = function(){ addChild(sel); };
  $('bSib').onclick   = function(){ addSib(sel); };
  $('bL').onclick     = function(){ moveSib(sel,-1); };
  $('bR').onclick     = function(){ moveSib(sel, 1); };
  $('bDel').onclick   = function(){ delNode(sel); };
}

function paths(vis){
  var out = [];
  function dfs(id, acc){
    var n = nodes.get(id), a = acc.concat([n]);
    var kids = n.children.filter(function(c){ return vis.has(c); });
    if (!kids.length){ out.push(a); return; }
    kids.forEach(function(c){ dfs(c, a); });
  }
  rootIds.forEach(function(r){ if (vis.has(r)) dfs(r, []); });
  return out;
}

function buildGrid(L){
  var header = L.keys.map(keyLabel);
  var rows = paths(L.vis).map(function(pth){
    var cells = new Array(L.keys.length).fill('');
    var first = L.row.get(pth[0].id), last = L.row.get(pth[pth.length-1].id);
    for (var c = first; c <= last; c++) cells[c] = '—';
    pth.forEach(function(n){ cells[L.row.get(n.id)] = cellText(n); });
    return cells;
  });
  return { header: header, rows: rows };
}

// Bảng phân cấp: colgroup cố định độ rộng MỖI cột (COLW_ORG px)
// -> tên dài tự ngắt dòng trong cột, tổng bề rộng = số cột × COLW_ORG, cuộn ngang trong .scrollTbl
// Khung bảng chỉ dựng lại khi số cột đổi; còn lại chỉ ghi vào những ô có chữ khác, nên chỗ đang cuộn tới được giữ nguyên.
// Đang thu gọn thì chưa vẽ gì: applyTblCollapsed() vẽ lúc mở ra.
var orgTbl = null;                             // { head, body, rows } của bảng đang hiện; rows = chữ của từng ô
function renderTable(L){
  var host = $('tblHost');
  if (tblCollapsed){ orgTbl = null; host.innerHTML = ''; return; }
  if (!L.vis.size){ orgTbl = null; host.innerHTML = '<div class="hint">' + t('orgTableEmpty') + '</div>'; return; }
  var g = buildGrid(L), head = g.header.join('\t');
  if (!orgTbl || orgTbl.head !== head)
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

// Vẽ một tab của module Luồng duyệt (và xoá cờ "cũ" của nó). Bảng luồng duyệt vẽ với hiệu ứng nổi so le vì vừa hiện ra.
function renderTab(which, opened){               // opened: tab vừa được mở ra (không phải vẽ lại trong lúc đang xem)
  staleTabs[which] = false;
  if (which === 'org'){
    var L = layout();
    if (sel && !L.vis.has(sel)) sel = null;
    renderCanvas(L); renderPanel(); renderTable(L);
  }
  else if (which === 'vline'){ renderVline(); renderVPanel(); }
  else if (which === 'rules') renderRules();
  else if (which === 'flow') renderFlow(opened);
}
// Master re-render sau một thay đổi dữ liệu: đánh dấu mọi tab là cũ, chỉ vẽ module/tab ĐANG MỞ.
// Tab ẩn vẽ khi mở (showTab) — với 2.000 FC, một thao tác ở sơ đồ không còn dựng lại bảng FC/luồng duyệt đang ẩn.
function renderAll(){
  markStale();
  if (MOD === 'doc') renderDocAll();
  else if (MOD === 'flow') renderTab(curTab);
}
// Đang gõ: vá nhẹ phần đang nhìn (không dựng lại panel đang giữ focus); tab khác cũng thành cũ
function refreshView(){
  markStale();
  if (MOD === 'doc'){ renderDoc(); return; }
  if (MOD !== 'flow' || curTab !== 'org') return;
  var L = layout();
  renderCanvas(L); renderTable(L); staleTabs.org = false;
}
