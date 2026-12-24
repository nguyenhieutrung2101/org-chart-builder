"use strict";
/* [8e] Tab Định nghĩa luồng: palette, ma trận, CIG, mode Luồng/Ngành dọc — Org Builder. Các file js/ dùng chung state global, nạp theo thứ tự trong index.html. */
/* ---------- [8e] TAB ĐỊNH NGHĨA LUỒNG — palette box vai trò + kéo-thả vào ma trận ---------- */
function usageCount(rid){                     // số chỗ box đang được dùng: mọi ô của Chung và mọi ô riêng của CIG, cả 2 chế độ Luồng/Ngành dọc
  var n = 0;
  eachCell(function(cell){ n += cellScopes(cell).filter(function(s){ return cell[s] === rid; }).length; });
  return n;
}
function eachCell(fn){                        // fn(ô, grid theo scenario, khoá scenario, luồng, cột) cho cả hai bộ luật; fn được phép xoá ô
  [ruleGrids, vlineGrids].forEach(function(fam){
    Object.keys(fam).forEach(function(k){ Object.keys(fam[k]).forEach(function(fl){ Object.keys(fam[k][fl]).forEach(function(c){ fn(fam[k][fl][c], fam, k, fl, c); }); }); });
  });
}
function dropCell(fam, key, flow, col){       // bỏ ô, dọn luôn hàng / grid rỗng để dữ liệu luôn ở dạng chuẩn
  var g = fam[key];
  if (!gridCell(g, flow, col)) return;
  delete g[flow][col];
  if (!Object.keys(g[flow]).length) delete g[flow];
  if (key && !Object.keys(g).length) delete fam[key];
}
// Sửa ô đang có hiệu lực của bộ luật đang chọn (gọi trong mutate). fn nhận một BẢN SAO của ô, luôn có .self: ở một CIG thì chỉ ô này tách
// khỏi Chung, Chung không đổi. Sửa xong mà giống hệt Chung thì bỏ ô riêng (theo lại Chung); gỡ hết người mà Chung vẫn có người thì ghi rõ
// "Không có bước này".
function editCell(flow, col, fn){
  var fam = gridFamily(), base = curCig ? gridCell(fam[''], flow, col) : null, cur = ruleCell(curCig, flow, col) || {};
  var cell = Object.assign({}, cur, { self: Object.assign({}, cur.self) });
  fn(cell); cell = tidyCell(cell);
  if (!cellScopes(cell).length) cell = base ? { ALL:NONE } : null;
  if (!cell || (curCig && sameCell(cell, base))){ dropCell(fam, curCig, flow, col); return; }
  var g = fam[curCig] || (fam[curCig] = {});
  (g[flow] || (g[flow] = {}))[col] = cell;
}
function cigCode(id){ return (cigById(id) || {}).code || t('groupUnnamed'); }
function ownCount(cig){                       // số ô CIG đã sửa riêng ở chế độ đang chọn
  var g = gridFamily()[cig];
  return cig && g ? Object.keys(g).reduce(function(n, fl){ return n + Object.keys(g[fl]).length; }, 0) : 0;
}
function dropRole(flow, col, rid){
  if (FIXED_CBQLNS[flow] === col){ msg(t('msgCellFixed')); return; }
  if (!roleById(rid)) return;
  // Ô đang chia theo phạm vi -> điền vào phạm vi còn trống đầu tiên; đủ hết thì từ chối (không xoá người của nhánh khác).
  // Ô trống, hoặc ô có box "Tất cả" -> "Tất cả"; thay người đang có thì nói rõ đã thay ai.
  var cur = ruleCell(curCig, flow, col) || {}, placed = 'ALL', was = cur.ALL && cur.ALL !== rid ? roleById(cur.ALL) : null;
  if (!cur.ALL && cellScopes(cur).length){
    placed = BRANCHES.concat('REST').filter(function(s){ return !cur[s]; })[0];
    if (!placed){ msg(t('msgCellFull')); return; }
  }
  mutate(null, function(){
    editCell(flow, col, function(c){
      if (c[placed] !== rid) delete c.self[placed];              // người mới: tick "tự PD" của người cũ không đi theo
      c[placed] = rid;
    });
    animNextBox(chipKey(flow, col, placed), 'land');
  });
  if (was) msg(tf('msgReplaced', { a: roleBoxName(was), b: roleBoxName(roleById(rid)) }) + (curCig ? tf('onlyCig', { cig: cigCode(curCig) }) : '') + t('undoHint'));
}
function chipKey(flow, col, scope){ return 'chip:' + flow + ':' + col + ':' + scope; }   // id cho takeAnim của chip trong ô
// Bấm nhãn phạm vi: sang phạm vi kế tiếp CÒN TRỐNG trong ô (Tất cả -> Vận hành -> Kinh doanh -> Hỗ trợ -> IT -> Kế toán -> Còn lại -> ...).
// "Tất cả" chỉ tới được khi ô không còn box nào khác, vì nó thay cho mọi phạm vi: đi qua nó sẽ xoá người duyệt của các nhánh kia.
function cycleScope(flow, col, scope){
  var cur = ruleCell(curCig, flow, col);
  if (!cur || !cur[scope]) return;         // chip không tồn tại (gọi ngoài UI) -> không đụng ô
  var i = SCOPES.indexOf(scope), alone = cellScopes(cur).length === 1;
  var next = SCOPES.slice(i + 1).concat(SCOPES.slice(0, i)).filter(function(s){ return s === 'ALL' ? alone : !cur[s]; })[0];
  if (!next){ msg(t('msgCellFull')); return; }
  mutate(null, function(){
    editCell(flow, col, function(c){
      c[next] = c[scope]; c.self[next] = c.self[scope];
      delete c[scope];
    });
    animNextBox(chipKey(flow, col, next), 'flip');
  });
}
// Gỡ một box khỏi ô. Ở một CIG: gỡ người cuối cùng mà Chung vẫn có người = CIG này không có bước đó (ghi rõ, có thông báo).
function removeAssign(flow, col, scope){
  var cur = ruleCell(curCig, flow, col);
  if (!cur || !cur[scope]) return;
  if (curCig && cur.ALL === NONE) return;
  mutate(null, function(){ editCell(flow, col, function(c){ delete c[scope]; }); });
  var now = ownCell(curCig, flow, col);
  if (now && now.ALL === NONE) msg(tf('msgCigNoStep', { cig: cigCode(curCig), step: colLabel(col), flow: flowLabel(flow) }) + t('undoHint'));
}
function setSelfPd(flow, col, scope, on){
  mutate(null, function(){ editCell(flow, col, function(c){ c.self[scope] = on; }); });
}
function followCommon(flow, col){ mutate(null, function(){ dropCell(gridFamily(), curCig, flow, col); }); }   // một ô của CIG theo lại Chung
function followCommonAll(){                   // cả CIG theo lại Chung (chỉ chế độ đang chọn)
  var n = ownCount(curCig);
  if (!n) return;
  mutate(null, function(){ delete gridFamily()[curCig]; });
  msg(tf('msgFollowAll', { cig: cigCode(curCig), n: n }) + t('undoHint'));
}
function addFreeRole(){
  mutate(null, function(){ roleBoxes.push({ id:'r' + (rseq++), kind:'free', title:'', person:'' }); });
  var last = document.querySelector('#roleList .roleCard:last-child input');
  if (last) last.focus();
}
function addNodeRole(){
  var nid = $('rolePick').value;
  if (!nid || !nodes.has(nid)){ msg(t('msgPickBox')); return; }
  if (roleBoxes.some(function(r){ return r.kind === 'node' && r.nodeId === nid; })){
    msg(t('msgBoxExists')); return;
  }
  mutate(null, function(){ roleBoxes.push({ id:'r' + (rseq++), kind:'node', nodeId:nid }); });
}
function deleteRole(rb){
  var used = usageCount(rb.id);
  if (used && !confirm(tf('cfmDelRole', { name: roleBoxName(rb), n: used }))) return;
  mutate(null, function(){
    roleBoxes = roleBoxes.filter(function(x){ return x !== rb; });
    scrubRole(rb.id);
  });
}
// Gỡ một box vai trò khỏi mọi ô luật (cả 2 chế độ, mọi scenario); trả về số ô đã gỡ. Ô của Chung hết người thì bỏ ô; ô RIÊNG của một CIG
// hết người thì để rỗng: app không tự chọn "theo Chung" hay "không có bước này" thay người dùng, bảng Kiểm tra luật sẽ nhắc.
function scrubRole(rid){
  var n = 0;
  eachCell(function(cell, fam, k, fl, c){
    var hit = cellScopes(cell).filter(function(s){ return cell[s] === rid; });
    if (!hit.length) return;
    n += hit.length;
    hit.forEach(function(s){ delete cell[s]; });
    fam[k][fl][c] = tidyCell(cell);
    if (!k && !cellScopes(cell).length) dropCell(fam, k, fl, c);
  });
  return n;
}
// Box vai trò "từ sơ đồ" mà box gốc không còn: gỡ ngay lúc xóa box, khớp với việc applyState bỏ chúng khi mở file
// (trước đây luật "biến mất im lặng" sau khi lưu/mở lại). Trả về số box + số ô luật đã gỡ để báo người dùng.
function pruneNodeRoles(){
  var boxes = 0, cells = 0;
  roleBoxes = roleBoxes.filter(function(rb){
    if (rb.kind !== 'node' || nodes.has(rb.nodeId)) return true;
    boxes++; cells += scrubRole(rb.id);
    return false;
  });
  return { boxes: boxes, cells: cells };
}
// Gõ tên trong palette -> vá nhãn chip đích danh, không đập cả tab (giữ focus input)
function patchRoleChips(rb){
  var pr = rolePair(rb);
  document.querySelectorAll('#ruleTbody .chip[data-rid="' + rb.id + '"]').forEach(function(ch){
    ch.title = chipTip(rb, ch.classList.contains('inh'));
    var cn = ch.querySelector('.cn'); if (cn) cn.textContent = pr.t;
    var cp = ch.querySelector('.cp');
    if (pr.p){
      if (!cp){ cp = document.createElement('div'); cp.className = 'cp'; ch.appendChild(cp); }
      cp.textContent = pr.p;
    } else if (cp) cp.remove();
  });
}
function chipTip(rb, inherited){ return (inherited ? t('tipInherited') + '\n' : '') + roleBoxText(rb); }
function chipEl(flow, col, scope, cell, inherited){        // inherited: đang xem một CIG và ô này đang theo Chung -> vẽ mờ, sửa thì tách riêng
  var rid = cell[scope], rb = roleById(rid), pr = rolePair(rb), self = !!(cell.self || {})[scope];
  var ac = takeAnim(chipKey(flow, col, scope));
  var ch = document.createElement('div');
  ch.className = 'chip' + (rid === VLINE ? ' vlineChip' : rid === NONE ? ' noneChip' : '') + (inherited ? ' inh' : '') + (ac ? ' ' + ac : '');
  ch.dataset.rid = rid;
  var top = document.createElement('div'); top.className = 'chipTop';
  if (ruleMode !== 'vline'){                        // mode Ngành dọc không phân phạm vi -> ẩn nhãn
    var sc = document.createElement('span');
    sc.className = 'sc sc-' + scope;
    sc.textContent = segLabel(scope);
    sc.title = (scope === 'REST' ? t('tipRest') + '\n' : '') + t('tipCycleScope');
    sc.onclick = function(){ cycleScope(flow, col, scope); };
    top.appendChild(sc);
  }
  if (!(curCig && cell.ALL === NONE)){              // ở một CIG, cả ô là "Không có bước này": không có người để gỡ, muốn đổi thì bấm ↺ hoặc thả box khác
    var rm = document.createElement('button'); rm.className = 'rm'; rm.textContent = '✕';
    rm.title = t('tipRemoveFromCell'); rm.onclick = function(){ removeAssign(flow, col, scope); };
    top.appendChild(rm);
  }
  var cn = document.createElement('div'); cn.className = 'cn'; cn.textContent = pr.t;
  ch.title = chipTip(rb, inherited);
  ch.appendChild(top); ch.appendChild(cn);
  if (pr.p){ var cp = document.createElement('div'); cp.className = 'cp'; cp.textContent = pr.p; ch.appendChild(cp); }
  // Tick "Cấp dưới tự PD" (CBQLNS nằm dưới box này tự ký) chỉ có nghĩa khi box lấy từ sơ đồ và bên dưới nó có box ★; đang bật thì luôn hiện để còn tắt được
  if (rb && rb.kind === 'node' && (self || hasStarBelow(rb.nodeId))){
    var lb = document.createElement('label'); lb.className = 'pdCk' + (self ? ' on' : ''); lb.title = t('tipPdBelow');
    var ck = document.createElement('input'); ck.type = 'checkbox'; ck.checked = self;
    ck.onchange = function(){ setSelfPd(flow, col, scope, ck.checked); };
    lb.appendChild(ck); lb.appendChild(document.createTextNode(t('ckPdBelow')));
    ch.appendChild(lb);
  }
  return ch;
}
/* --- CIG: danh sách nhóm chi phí + toggle scenario của ma trận --- */
function cigById(id){ return cigs.find(function(c){ return c.id === id; }) || null; }
function setCurCig(id){                             // chỉ đổi chỗ đang xem (view-state): mở một CIG không tạo gì trong tài liệu
  curCig = id && cigById(id) ? id : '';
  renderRules();
}
function setRuleMode(m){
  if (m === ruleMode) return;
  mutate(null, function(){ ruleMode = m; });
}
function renderModeToggle(){
  var bF = $('modeFlow'), bV = $('modeVline');
  if (!bF) return;
  bF.classList.toggle('active', ruleMode === 'flow');
  bV.classList.toggle('active', ruleMode === 'vline');
  var note = $('modeNote');
  if (note) note.textContent = ruleMode === 'vline' ? t('modeVlineNote') : '';
}
// Dựng lại nút sẽ làm nút đang bị nhấn "nảy" (nút mới chưa nhận :hover) — nên chỉ
// dựng khi danh sách CIG đổi; bấm chọn scenario chỉ đổi class .active tại chỗ.
function renderCigToggle(rebuild){
  var host = $('cigToggle'); if (!host) return;
  var ids = [''].concat(cigs.map(function(c){ return c.id; }));
  var cur = [].map.call(host.children, function(b){ return b.dataset.cig; });
  if (rebuild || cur.length !== ids.length || ids.some(function(id, i){ return cur[i] !== id; })){
    host.innerHTML = '';
    ids.forEach(function(id){
      var b = document.createElement('button');
      b.className = 'tabbtn'; b.dataset.cig = id;
      b.textContent = scenLabel(id);
      b.onclick = function(){ setCurCig(id); };
      host.appendChild(b);
    });
  } else {
    [].forEach.call(host.children, function(b){                 // chỉ vá nhãn, giữ nguyên phần tử
      var id = b.dataset.cig;
      b.textContent = scenLabel(id);
    });
  }
  [].forEach.call(host.children, function(b){
    b.classList.toggle('active', b.dataset.cig === curCig);
  });
  var n = ownCount(curCig);
  $('scenNote').textContent = !curCig ? t('scenCommonNote') : tf(n ? 'scenOwn' : 'scenFollow', { code: cigCode(curCig), n: n });
  $('bFollowAll').hidden = !n;
}
function scenName(id){ return id ? cigCode(id) : t('scenCommon'); }
function scenLabel(id){ var n = ownCount(id); return scenName(id) + (n ? ' · ' + n : ''); }      // "Chung" / "CI-SM · 2" (2 ô riêng)
function renderCigs(){
  var tb = $('cigTbody'); if (!tb) return;
  tb.innerHTML = '';
  cigs.forEach(function(c){
    var tr = document.createElement('tr');
    var td1 = document.createElement('td');
    var code = document.createElement('input'); code.value = c.code; code.placeholder = t('phCigCode');
    code.oninput = function(){ mutate('cig:'+c.id+':code', function(){ c.code = code.value; }, function(){ renderCigToggle(); renderMatrix(); }); };
    td1.appendChild(code);
    var td2 = document.createElement('td');
    var name = document.createElement('input'); name.value = c.name; name.placeholder = t('phCigName');
    name.oninput = function(){ mutate('cig:'+c.id+':name', function(){ c.name = name.value; }, refreshFlowResultSoon); };
    td2.appendChild(name);
    var td3 = document.createElement('td');
    var del = document.createElement('button'); del.className = 'danger'; del.textContent = '✕';
    del.title = t('tipDelCig');
    del.onclick = function(){ delCig(c); };
    td3.appendChild(del);
    tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3);
    tb.appendChild(tr);
  });
}
function delCig(c){
  mutate(null, function(){
    cigs = cigs.filter(function(x){ return x !== c; });
    delete ruleGrids[c.id]; delete vlineGrids[c.id]; // luật riêng của CIG đó bỏ theo (cả 2 chế độ)
    if (curCig === c.id) curCig = '';
  });
}
function addCig(){
  mutate(null, function(){ cigs.push({ id:'c' + (cseq++), code:'', name:'' }); });
  var last = document.querySelector('#cigTbody tr:last-child input');
  if (last) last.focus();
}

function renderRules(){ renderModeToggle(); renderCigToggle(); renderCigs(); renderMatrix(); renderRolePalette(); fillRolePick(); }
// Nhảy tới một ô luật từ bảng Kiểm tra luật: mở đúng bộ luật (Chung / CIG), cuộn tới ô và nháy viền
function gotoCell(cig, flow, col){
  curCig = cigById(cig) ? cig : ''; staleTabs.rules = true; showTab('rules');
  var td = document.querySelector('#ruleTbody td[data-cell="' + flow + '|' + col + '"]');
  if (td){ td.scrollIntoView({ block:'nearest', inline:'nearest' }); markHit(td); }
}
// Ma trận của Chung hoặc của CIG đang chọn. Ở một CIG: ô đang theo Chung vẽ mờ, ô riêng có nền và nút theo lại Chung.
// Ở Chung: ô nào đã có CIG tách riêng thì ghi tên CIG đó, vì sửa ở đây không đổi được ô ấy.
function renderMatrix(){
  var tb = $('ruleTbody'), miss = missingByCell(approvalState(), curCig); tb.innerHTML = '';
  function note(td, cls, txt, tip){
    var d = document.createElement('div'); d.className = cls; d.textContent = txt; if (tip) d.title = tip;
    td.appendChild(d); return d;
  }
  FLOWS.forEach(function(flow){
    var tr = document.createElement('tr');
    var td0 = document.createElement('td'); td0.className = 'flowName';
    var dot = document.createElement('span'); dot.className = 'fdot';
    dot.style.background = FLOW_COLORS[flow] || '#ccc';
    td0.appendChild(dot); td0.appendChild(document.createTextNode(flowLabel(flow)));
    tr.appendChild(td0);
    COLS.forEach(function(col){
      var td = document.createElement('td'); td.className = 'slot';
      if (FIXED_CBQLNS[flow] === col){
        var lk = document.createElement('div'); lk.className = 'chip locked';
        lk.textContent = '🔒 ' + t('cbqlns');
        lk.title = t('tipLockedChip');
        td.appendChild(lk);
      } else {
        var cell = ruleCell(curCig, flow, col), own = !!ownCell(curCig, flow, col), scopes = cellScopes(cell);
        td.dataset.cell = flow + '|' + col;
        if (own){
          td.classList.add('own');
          var bar = note(td, 'ownBar', tf('ownCell', { cig: cigCode(curCig) }));
          var back = document.createElement('button'); back.className = 'rm'; back.textContent = '↺'; back.title = t('tipFollow');
          back.onclick = function(){ followCommon(flow, col); };
          bar.appendChild(back);
        }
        scopes.forEach(function(s){ td.appendChild(chipEl(flow, col, s, cell, !!curCig && !own)); });
        if (!scopes.length) note(td, 'slotHint', t('slotHint'));
        if (miss[flow + '|' + col]) note(td, 'cellMiss', tf('cellMiss', { list: miss[flow + '|' + col].map(segLabel).join(', ') }), t('tipCellMiss'));
        if (!curCig){
          var by = cigs.filter(function(c){ return ownCell(c.id, flow, col); }).map(function(c){ return cigCode(c.id); });
          if (by.length) note(td, 'cellOwned', tf('cellOwned', { list: by.join(', ') }), t('tipCellOwned'));
        }
        td.ondragover  = function(e){ e.preventDefault(); td.classList.add('over'); };
        td.ondragleave = function(){ td.classList.remove('over'); };
        td.ondrop = function(e){
          e.preventDefault(); td.classList.remove('over');
          dropRole(flow, col, e.dataTransfer.getData('text/plain'));
        };
      }
      tr.appendChild(td);
    });
    tb.appendChild(tr);
  });
}
function cardTop(rid, name, tag){                    // hàng đầu của một thẻ trong palette: tay nắm kéo + tên + nhãn (loại · số ô đang dùng)
  var top = document.createElement('div'), used = usageCount(rid);
  top.className = 'topRow'; top.draggable = true;
  top.ondragstart = function(e){ e.dataTransfer.setData('text/plain', rid); top.classList.add('dragging'); document.body.classList.add('rdrag'); };
  top.ondragend = function(){ top.classList.remove('dragging'); document.body.classList.remove('rdrag'); };
  [['drag', '⠿'], ['ttl', name], ['kindTag', tag + (used ? ' · ' + tf('usedCells', { n: used }) : '')]].forEach(function(x){
    var sp = document.createElement('span'); sp.className = x[0]; sp.textContent = x[1]; top.appendChild(sp);
  });
  return top;
}
function fixedCard(rid, cls, name, hint){           // box cố định: không xoá được
  var card = document.createElement('div'); card.className = 'roleCard ' + cls;
  card.appendChild(cardTop(rid, name, t('tagFixed')));
  var h = document.createElement('div'); h.className = 'hint'; h.style.marginTop = '4px'; h.textContent = hint;
  card.appendChild(h);
  return card;
}
function renderRolePalette(){
  var host = $('roleList'); host.innerHTML = '';
  if (ruleMode === 'vline') host.appendChild(fixedCard(VLINE, 'vlineCard', t('vlineBoxName'), t('vlineBoxHint')));
  host.appendChild(fixedCard(NONE, 'noneCard', t('noneBoxName'), t('noneBoxHint')));
  if (!roleBoxes.length){
    var h0 = document.createElement('div'); h0.className = 'hint';
    h0.textContent = t('paletteEmpty');
    host.appendChild(h0);
    return;
  }
  roleBoxes.forEach(function(rb){
    var card = document.createElement('div'); card.className = 'roleCard';
    var top = cardTop(rb.id, roleBoxName(rb), rb.kind === 'node' ? t('tagFromChart') : t('tagCustom')), ttl = top.querySelector('.ttl');
    var del = document.createElement('button'); del.className = 'rm'; del.textContent = '✕';
    del.title = t('tipDelRole'); del.onclick = function(){ deleteRole(rb); };
    top.appendChild(del);
    card.appendChild(top);
    if (rb.kind === 'free'){
      var fT = document.createElement('input'); fT.placeholder = t('phRoleTitle'); fT.value = rb.title;
      var patch = function(){ ttl.textContent = roleBoxName(rb); patchRoleChips(rb); refreshFlowResultSoon(); };
      fT.oninput = function(){ mutate('r:' + rb.id + ':t', function(){ rb.title = fT.value; }, patch); };
      var fP = document.createElement('input'); fP.placeholder = t('phRolePerson'); fP.value = rb.person;
      fP.style.fontStyle = 'italic';
      fP.oninput = function(){ mutate('r:' + rb.id + ':p', function(){ rb.person = fP.value; }, patch); };
      card.appendChild(fT); card.appendChild(fP);
    } else {
      var pr = rolePair(rb);
      if (pr.p){
        var tx = document.createElement('div'); tx.className = 'nodeTxt';
        tx.style.fontStyle = 'italic';
        tx.textContent = pr.p;
        card.appendChild(tx);
      }
    }
    host.appendChild(card);
  });
}
function fillRolePick(){
  var s = $('rolePick'), cur = s.value; s.innerHTML = '';
  var o0 = document.createElement('option'); o0.value = ''; o0.textContent = t('optPickChart');
  s.appendChild(o0);
  var list = [];
  nodes.forEach(function(n){ list.push(n); });
  list.sort(function(a, b){ return dispName(a).localeCompare(dispName(b), 'vi'); });
  list.forEach(function(n){
    var o = document.createElement('option');
    o.value = n.id;
    o.textContent = dispName(n) + (n.person ? ' — ' + n.person : '') + ' [' + n.t + ']';
    s.appendChild(o);
  });
  if (cur && nodes.has(cur)) s.value = cur;
}
