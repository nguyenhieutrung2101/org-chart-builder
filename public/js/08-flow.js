"use strict";
/* [8a] chữ của kết quả tra luật, [8b] nhóm FC, [8c] Fund Center, [8d] bảng kết quả, [8g] Kiểm tra luật — Org Builder. Các file js/ dùng chung state global, nạp theo thứ tự trong index.html. */
/* ============ [8] LUỒNG DUYỆT & ĐỊNH NGHĨA LUỒNG ============ */
/* [8a] Ô = CBQLNS cố định, box vai trò chọn theo nhánh (Tất cả / VH / SM / BO / IT / KT / Còn lại), hoặc ngành dọc của CBQLNS
   (chế độ Ngành dọc). Tra luật là việc của 08a-approval.js; ở đây chỉ biến kết quả thành chữ. */
var flowViewByFc = false;                     // false = gộp theo nhóm (mặc định)
// Gõ trong bảng nhóm/FC/CIG/box vai trò -> tính lại bảng kết quả sau khi ngừng gõ, chỉ khi tab Luồng duyệt đang mở
// (tab ẩn đã được mutate() đánh dấu cũ, sẽ vẽ lúc mở)
var refreshFlowResultSoon = debounce(function(){ if (MOD === 'flow' && curTab === 'flow') renderFlowResult(); }, 150);

function starredNodes(){                            // theo thứ tự trên cây, nên danh sách chọn không xáo lại sau khi lưu rồi mở, hay sau Undo
  var out = [];
  (function walk(ids){ ids.forEach(function(id){ var n = nodes.get(id); if (n.star) out.push(n); walk(n.children); }); })(rootIds);
  return out;
}
function roleById(rid){
  if (rid === VLINE) return { id:VLINE, kind:'vline' };   // hai box cố định: "Ngành dọc của CBQLNS", "Không có bước này"
  if (rid === NONE) return { id:NONE, kind:'none' };
  for (var i = 0; i < roleBoxes.length; i++) if (roleBoxes[i].id === rid) return roleBoxes[i];
  return null;
}
function roleBoxText(rb){                     // nội dung đầy đủ (nhiều dòng) cho ô kết quả
  if (!rb) return '—';
  if (rb.kind === 'vline') return t('vlineBoxName');
  if (rb.kind === 'none') return t('noneBoxName');
  if (rb.kind === 'node'){
    var n = nodes.get(rb.nodeId);
    return n ? roleText(n) : t('roleDeleted');
  }
  return [rb.title, rb.person].filter(Boolean).join('\n') || t('unnamed');
}
// {t: chức danh, p: người} — chip/palette chỉ hiện 2 thông tin cần thiết, không kèm khối/phòng
function rolePair(rb){
  if (!rb) return { t:'—', p:'' };
  if (rb.kind === 'vline') return { t: t('vlineBoxName'), p:'' };
  if (rb.kind === 'none') return { t: t('noneBoxName'), p:'' };
  if (rb.kind === 'node'){
    var n = nodes.get(rb.nodeId);
    return n ? { t: n.title || n.dept || t('emptyBox'), p: n.person || '' }
             : { t: t('roleDeleted'), p:'' };
  }
  return { t: rb.title || t('unnamed'), p: rb.person || '' };
}
function roleBoxName(rb){ return rolePair(rb).t; }
// Chữ của một bước. "—" chỉ còn một nghĩa: không có bước này. Chưa có người duyệt thì nói thiếu gì, không để giống "không cần".
function stepText(S, r){
  if (r.st === 'none')    return '—';
  if (r.st === 'noBmo')   return t('noCbqlns');
  if (r.st === 'noVline') return t('noVlineDef');
  if (r.st === 'noPd')    return t('cellNoPd');
  if (r.st === 'noRule')  return r.blank ? t('cellBlank') : tf('cellNoRule', { br: segLabel(r.br) });
  if (r.by.kind === 'role') return roleBoxText(S.roles.get(r.by.id));
  if (r.by.kind === 'vnode'){
    var d = vdisp(S.vnodes.get(r.by.id));
    return [d.title || d.dept, d.person].filter(Boolean).join('\n') || t('emptyBox');
  }
  var n = S.nodes.get(r.by.id);
  return roleText(n) + (r.fixed && !n.star ? t('starRemoved') : '') + (r.self ? t('pdDelegatedNote') : '');
}
// Vì sao ra người này, hoặc vì sao chưa có ai — hiện khi rê chuột vào ô của bảng kết quả
function whyText(S, r){
  function box(id){ return dispName(S.nodes.get(id)); }
  if (r.fixed) return t(r.st === 'ok' ? 'whyFixed' : 'whyNoBmo');
  var L = [ r.src ? tf('whyOwn', { cig: cigCode(r.src) }) : t('whyCommon') ];
  if (r.blank) L.push(t(r.st === 'none' ? 'whyBlank' : r.st === 'noPd' ? 'whyNoPd' : 'whyOwnBlank'));
  else if (r.st === 'noBmo') L.push(t('whyNoBmo'));
  else {
    if (r.br) L.push(r.via ? tf('whyBranch', { br: segLabel(r.br), box: box(r.via) }) : t('whyNoBranch'));
    if (r.st === 'noRule') L.push(tf('whyNoRule', { list: r.have.map(segLabel).join(', ') }));
    if (r.scope === 'REST' && r.br !== 'REST') L.push(tf('whyRest', { br: segLabel(r.br) }));
    if (r.st === 'none') L.push(t('whyNone'));
    else if (r.scope === 'ALL' && ruleMode !== 'vline') L.push(t('whyAll'));
    if (r.vline) L.push(t(r.st === 'ok' ? 'whyVline' : 'whyNoVline'));
    if (r.self) L.push(tf('whySelf', { box: box(r.self) }));
  }
  return L.join('\n');
}

// renderFlow: dựng lại TOÀN BỘ tab (dùng khi đổi tab / undo / mở file / thay đổi từ tab Sơ đồ).
// Các thao tác lẻ bên trong tab dùng cập nhật ĐÍCH DANH ở dưới, không gọi hàm này.
function renderFlow(animate){ renderGroups(); renderFcs(); updateGroupCounts(); renderFlowResult(animate); }

/* ---------- [8b] NHÓM FC — bảng Mã FCG / Tên / CBQLNS, cập nhật đích danh ---------- */
function groupLabel(g){ return (g.code ? g.code + ' · ' : '') + (g.name || t('groupUnnamed')); }
function groupOption(g){
  var o = document.createElement('option');
  o.value = g.id; o.textContent = groupLabel(g);
  return o;
}
// Dropdown nhóm của một dòng FC. Bình thường chỉ chứa "Không" + nhóm đang chọn (DOM = F + G thay vì F × G —
// 2.000 FC × 50 nhóm từng sinh 100.000 option, render 2,4 s); focus/mousedown mới nạp đủ danh sách, blur gọn lại.
// Nhờ vậy thêm nhóm không phải bơm option vào từng dropdown nữa.
function fillGroupSelect(sel, groupId, full){
  sel.innerHTML = '';
  var o0 = document.createElement('option'); o0.value = ''; o0.textContent = t('optNoGroup');
  sel.appendChild(o0);
  fcGroups.forEach(function(g){ if (full || g.id === groupId) sel.appendChild(groupOption(g)); });
  sel.value = groupId || '';
}
// Sửa mã/tên nhóm -> vá NHÃN option trong những select của bảng FC đang chứa nhóm đó
function patchGroupOptionLabels(g){
  document.querySelectorAll('#fcTbody select option[value="' + g.id + '"]').forEach(function(o){
    o.textContent = groupLabel(g);
  });
}
// Một nhóm = một hàng bảng — cùng ngôn ngữ thiết kế với bảng Fund Center
function groupRow(g){
  var tr = document.createElement('tr'); tr.dataset.gid = g.id;

  var td0 = document.createElement('td');
  var code = document.createElement('input'); code.placeholder = t('phFcg'); code.value = g.code || '';
  var patch = function(){ patchGroupOptionLabels(g); refreshFlowResultSoon(); };
  code.oninput = function(){ mutate('g:' + g.id + ':code', function(){ g.code = code.value; }, patch); };
  td0.appendChild(code);

  var td1 = document.createElement('td');
  var inp = document.createElement('input'); inp.placeholder = t('phGrpName'); inp.value = g.name;
  inp.oninput = function(){ mutate('g:' + g.id + ':name', function(){ g.name = inp.value; }, patch); };
  td1.appendChild(inp);

  var td2 = document.createElement('td');
  var selE = document.createElement('select');
  var o0 = document.createElement('option'); o0.value=''; o0.textContent = t('optNoCbqlns');
  selE.appendChild(o0);
  var stars = starredNodes();
  if (g.cbqlns && nodes.has(g.cbqlns) && !nodes.get(g.cbqlns).star) stars.push(nodes.get(g.cbqlns));
  stars.forEach(function(n){
    var o = document.createElement('option');
    o.value = n.id;
    o.textContent = (n.star ? '★ ' : t('optStarRemoved')) + dispName(n) + (n.person ? ' — ' + n.person : '');
    selE.appendChild(o);
  });
  selE.value = g.cbqlns || '';
  selE.onchange = function(){ mutate(null, function(){ g.cbqlns = selE.value || null; }, renderFlowResult); };
  td2.appendChild(selE);

  var td3 = document.createElement('td');
  var cnt = document.createElement('span'); cnt.className='gcnt'; cnt.id = 'gcnt_' + g.id;
  td3.appendChild(cnt);

  // Toggle trình bày bảng kết quả: 1 dòng chung cho mọi CIG, hay tách dòng theo từng CIG
  var tdC = document.createElement('td');
  var cig = document.createElement('button'); cig.className = 'cigTgl' + (g.byCig ? ' on' : '');
  cig.textContent = g.byCig ? t('grpCigSplit') : t('grpCigAll');
  cig.title = t('tipGrpCig');
  cig.onclick = function(){
    mutate(null, function(){ g.byCig = !g.byCig; }, function(){
      cig.textContent = g.byCig ? t('grpCigSplit') : t('grpCigAll');
      cig.classList.toggle('on', g.byCig);
      renderFlowResult();
    });
  };
  tdC.appendChild(cig);

  var td4 = document.createElement('td');
  var del = document.createElement('button'); del.className='danger'; del.textContent='✕';
  del.title = t('tipDelGroup');
  del.onclick = function(){ delGroup(g, tr); };
  td4.appendChild(del);

  tr.appendChild(td0); tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3);
  tr.appendChild(tdC); tr.appendChild(td4);
  return tr;
}
function renderGroups(){
  var tb = $('grpTbody'); tb.innerHTML = '';
  if (!fcGroups.length){
    tb.innerHTML = '<tr id="grpEmpty"><td colspan="6" class="dash">' + t('grpEmpty') + '</td></tr>';
    return;
  }
  fcGroups.forEach(function(g){ tb.appendChild(groupRow(g)); });
  applyGrpFilter();
}
// Đưa mắt tới một dòng của bảng nhóm / FC (vừa thêm, hoặc được nhắc ở bảng Kiểm tra luật): bỏ lọc nếu đang lọc mất nó, cuộn tới, đặt con trỏ vào ô đầu
function revealRow(tr, filterId, applyFilter){
  var f = $(filterId), inp = tr && tr.querySelector('input');
  if (!inp) return;
  if (f.value){ f.value = ''; applyFilter(); }
  inp.focus({ preventScroll:true }); tr.scrollIntoView({ block:'nearest' });
}
function gotoRow(kind, id){                       // kind: 'grp' | 'fc'
  if (inputsHidden) $('bTglInputs').click();
  var tr = document.querySelector('#' + kind + 'Tbody tr[data-' + (kind === 'fc' ? 'fcid' : 'gid') + '="' + id + '"]');
  revealRow(tr, kind + 'Filter', kind === 'fc' ? applyFcFilter : applyGrpFilter);
  markHit(tr);
}
function markHit(el){                             // viền xanh quanh chỗ vừa nhảy tới, tự tắt
  if (!el) return;
  el.classList.add('hit'); setTimeout(function(){ el.classList.remove('hit'); }, 1800);
}
function addGroup(){
  var g = { id:'g' + (gseq++), code:'', name:'', cbqlns:null, byCig:false };   // cùng hình dạng với applyState/mergeGroupRows
  mutate(null, function(){ fcGroups.push(g); }, function(){
    var empty = $('grpEmpty'); if (empty) empty.remove();
    $('grpTbody').appendChild(groupRow(g));                    // append 1 hàng, không đập cả bảng
    updateGroupCounts();
    renderFlowResult();
    revealRow($('grpTbody').lastElementChild, 'grpFilter', applyGrpFilter);
  });
}
function delGroup(g, rowEl){
  mutate(null, function(){
    fcGroups = fcGroups.filter(function(x){ return x !== g; });
    fcs.forEach(function(f){ if (f.groupId === g.id) f.groupId = null; });
  }, function(){
    if (rowEl) rowEl.remove();
    document.querySelectorAll('#fcTbody select').forEach(function(s){   // dòng FC đang thuộc nhóm này -> về "Không"
      if (s.value === g.id) fillGroupSelect(s, null, false);
    });
    if (!fcGroups.length) renderGroups();
    updateGroupCounts();
    renderFlowResult();
  });
}
function applyGrpFilter(){
  var qy = normKey($('grpFilter').value);
  var byId = new Map(fcGroups.map(function(g){ return [g.id, g]; }));
  document.querySelectorAll('#grpTbody tr[data-gid]').forEach(function(tr){
    var g = byId.get(tr.dataset.gid);
    if (!g) return;
    var hay = normKey(g.code + ' ' + g.name);
    tr.style.display = (!qy || hay.indexOf(qy) >= 0) ? '' : 'none';
  });
}
function updateGroupCounts(){
  var cnt = {};
  fcs.forEach(function(f){ if (f.groupId) cnt[f.groupId] = (cnt[f.groupId]||0) + 1; });
  fcGroups.forEach(function(g){
    var s = $('gcnt_' + g.id);
    if (s) s.textContent = (cnt[g.id]||0) + ' FC';
  });
  $('grpCount').textContent = '(' + fcGroups.length + ')';
  $('fcCount').textContent = '(' + fcs.length + ')';
}

/* ---------- [8c] FUND CENTER — bảng + lọc + dán từ Excel ---------- */
function fcRow(f){
  var tr = document.createElement('tr'); tr.dataset.fcid = f.id;
  var td1 = document.createElement('td');
  var code = document.createElement('input'); code.placeholder = t('phCode'); code.value = f.code;
  code.oninput = function(){ mutate('fc:'+f.id+':code', function(){ f.code = code.value; }, refreshFlowResultSoon); };
  td1.appendChild(code);
  var td2 = document.createElement('td');
  var name = document.createElement('input'); name.placeholder = t('phName'); name.value = f.name;
  name.oninput = function(){ mutate('fc:'+f.id+':name', function(){ f.name = name.value; }, refreshFlowResultSoon); };
  td2.appendChild(name);
  var td3 = document.createElement('td');
  var selE = document.createElement('select');
  fillGroupSelect(selE, f.groupId, false);
  selE.onmousedown = selE.onfocus = function(){ if (selE.options.length !== fcGroups.length + 1) fillGroupSelect(selE, f.groupId, true); };
  selE.onblur = function(){ fillGroupSelect(selE, f.groupId, false); };
  selE.onchange = function(){ mutate(null, function(){ f.groupId = selE.value || null; }, function(){ updateGroupCounts(); renderFlowResult(); }); };
  td3.appendChild(selE);
  var td4 = document.createElement('td');
  var del = document.createElement('button'); del.className='danger'; del.textContent='✕';
  del.title = t('tipDelFc');
  del.onclick = function(){ delFc(f, tr); };
  td4.appendChild(del);
  tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3); tr.appendChild(td4);
  return tr;
}
function renderFcs(){
  var tb = $('fcTbody'); tb.innerHTML = '';
  fcs.forEach(function(f){ tb.appendChild(fcRow(f)); });
  applyFcFilter();
}
function delFc(f, rowEl){
  mutate(null, function(){ fcs = fcs.filter(function(x){ return x !== f; }); }, function(){ if (rowEl) rowEl.remove(); updateGroupCounts(); renderFlowResult(); });
}
function addFc(){
  var f = { id:'f' + (fseq++), code:'', name:'', groupId:null };
  mutate(null, function(){ fcs.push(f); }, function(){
    $('fcTbody').appendChild(fcRow(f));                        // append 1 dòng
    updateGroupCounts();
    renderFlowResult();
    revealRow($('fcTbody').lastElementChild, 'fcFilter', applyFcFilter);
  });
}
function applyFcFilter(){
  var qy = normKey($('fcFilter').value);
  var grp = new Map(fcGroups.map(function(g){ return [g.id, g.code + ' ' + g.name]; }));   // tìm được theo cả mã lẫn tên nhóm
  var byId = new Map(fcs.map(function(f){ return [f.id, f]; }));
  document.querySelectorAll('#fcTbody tr').forEach(function(tr){
    var f = byId.get(tr.dataset.fcid);
    if (!f) return;
    var hay = qy && normKey(f.code + ' ' + f.name + ' ' + (grp.get(f.groupId) || ''));
    tr.style.display = (!qy || hay.indexOf(qy) >= 0) ? '' : 'none';
  });
}
// Dòng tiêu đề khi dán từ Excel: ô đầu phải KHỚP TRỌN một nhãn thật (nhãn nút Copy của app xuất ra, cả 2 ngôn ngữ, hoặc
// "Mã"/"Code"/"Mã FC"/"FC code"). Không bắt theo tiền tố, và không nhận từ có thể là mã thật: "FC 001", "ID", "FC", "FCG" đều là dữ liệu.
function isHeaderRow(row){                                 // row: mảng ô (parsePaste) hoặc một dòng text
  var cells = Array.isArray(row) ? row : String(row || '').split('\t');
  var first = String(cells[0] || '').trim().toLowerCase();
  if (!first) return false;
  var labels = ['mã', 'code', 'mã fc', 'fc code'];
  ['thFcgCode','thFcCode'].forEach(function(k){ labels.push(STR.vi[k].toLowerCase(), STR.en[k].toLowerCase()); });
  return labels.indexOf(first) >= 0;
}
/* ---------- dán từ Excel: tách dòng (thuần) -> gộp vào state (thuần) -> vỏ DOM ---------- */
// Tách text dán (TSV của Excel hoặc của nút Copy) thành mảng dòng × ô. Hiểu ô trong ngoặc kép như Excel/q(): "" là một dấu ngoặc,
// tab và xuống dòng bên trong ngoặc thuộc về ô; CRLF; ô cuối rỗng. Bỏ dấu nháy đơn chống công thức mà q() thêm (chỉ khi đứng trước = + - @),
// nên copy ở app rồi dán lại ra đúng dữ liệu gốc (trừ dấu nháy đơn gốc đứng trước ký tự công thức — hợp đồng giống Excel).
// Ngoặc kép mở mà không đóng -> ném lỗi nêu dòng, để không nhập nhầm nhiều dòng thành một ô. Bỏ dòng tiêu đề. Thuần — test Node gọi trực tiếp.
// header: true/false = quyết định của người dùng (checkbox); bỏ trống = tự đoán bằng isHeaderRow (nhãn thật ở ô đầu).
function parsePaste(txt, header){
  var s = String(txt || ''), rows = [], row = [], cell = '', inQ = false, atStart = true, line = 1, qLine = 0;
  function endCell(){ row.push(unguard(cell.trim()).trim()); cell = ''; atStart = true; }
  function endRow(){ endCell(); if (row.some(function(c){ return c; })) rows.push(row); row = []; }
  for (var i = 0; i < s.length; i++){
    var ch = s[i];
    if (ch === '\n') line++;
    if (inQ){
      if (ch !== '"') cell += ch;
      else if (s[i + 1] === '"'){ cell += '"'; i++; }
      else inQ = false;
    }
    else if (ch === '"' && atStart){ inQ = true; atStart = false; qLine = line; }
    else if (ch === '\t') endCell();
    else if (ch === '\n' || ch === '\r'){ if (ch === '\r' && s[i + 1] === '\n'){ i++; line++; } endRow(); }
    else { cell += ch; atStart = false; }
  }
  if (inQ) throw new Error(tf('errTsvQuote', { line: qLine }));
  endRow();
  if (rows.length && (header == null ? isHeaderRow(rows[0]) : header)) rows.shift();
  return rows;
}
// Checkbox "Dòng đầu là tiêu đề" cạnh hộp dán: app đoán theo ô đầu và hiện kết quả đoán; người dùng sửa tay thì lấy lựa chọn đó
function guessHeaderBox(taId, ckId){
  var ck = $(ckId); if (!ck) return;
  var first = String($(taId).value || '').split(/\r?\n/).filter(function(l){ return l.trim(); })[0] || '';
  ck.checked = isHeaderRow(first); ck.dataset.touched = '';
}
function headerChoice(ckId){ var ck = $(ckId); return ck && ck.dataset.touched ? ck.checked : undefined; }
function unguard(c){ return /^'\s*[=+\-@]/.test(c) ? c.slice(1) : c; }   // nghịch đảo của q(): ' (+ khoảng trắng) + ký tự công thức -> bỏ dấu nháy
// Khoá so khớp cho chữ dán từ Excel và ô lọc: cùng một chữ thì ra cùng một khoá, dù dấu gõ liền hay tách rời (Excel / tên file trên macOS),
// có dấu cách cứng, khoảng trắng thừa hay ký tự vô hình, viết hoa hay thường.
function normKey(v){ return String(v == null ? '' : v).normalize('NFC').replace(/[\u200B-\u200D\u2060\u00AD]/g, '').replace(/\s+/g, ' ').trim().toLowerCase(); }
// key chuẩn hoá -> MẢNG mục trùng key. Chỉ tự gán khi đúng một mục; trùng thì để trống và báo — không còn "mục sau đè mục trước"
// (cùng một người kiêm nhiệm hai box ★, hai nhóm cùng tên: gán nhầm người duyệt mà không ai biết nguy hiểm hơn để trống).
// Map chứ không phải object: tên "constructor" / "__proto__" từ Excel không được đụng thuộc tính kế thừa.
function multiIndex(list, keyFn){
  var m = new Map();
  list.forEach(function(x){ var k = normKey(keyFn(x)); if (k){ if (!m.has(k)) m.set(k, []); m.get(k).push(x); } });
  return m;
}
// Nhóm CHƯA CÓ MÃ và là nhóm duy nhất mang tên đó: khi file Excel cho biết mã của tên này thì chính nhóm ấy nhận mã, không tạo nhóm thứ hai.
// Nhóm đã có mã khác thì không: cùng tên khác mã là hai nhóm.
function adoptCode(byCode, byName, name, code){
  var h = (byName.get(normKey(name)) || []).filter(function(g){ return !normKey(g.code); });
  if (!normKey(name) || h.length !== 1) return null;
  h[0].code = code; byCode.set(normKey(code), [h[0]]);
  return h[0];
}
// Gộp dòng FCG (Mã ⇥ Tên ⇥ Tên người CBQLNS) vào fcGroups. Trùng mã -> cập nhật dòng cũ; CBQLNS khớp tên người của box ★,
// chỉ gán khi duy nhất. Tên không khớp: dòng mới -> để trống, dòng cập nhật -> giữ người cũ; ghi chú nói đúng điều đã xảy ra.
// Trả về { added, updated, notes[] } — notes = dòng cần người xem lại.
function mergeGroupRows(rows){
  var st = { added:0, updated:0, notes:[] };
  var starByPerson = multiIndex(starredNodes(), function(n){ return n.person; });
  var byCode = multiIndex(fcGroups, function(g){ return g.code; }), byName = multiIndex(fcGroups, function(g){ return g.name; });
  rows.forEach(function(c){
    var code = c[0] || '', name = c[1] || '', person = c[2] || '';
    if (!code && !name) return;
    var ex = code ? (byCode.get(normKey(code)) || []) : [];
    if (ex.length > 1){ st.notes.push(tf('impAmbCode', { code:code, n:ex.length })); return; }
    var g = ex[0] || (code ? adoptCode(byCode, byName, name, code) : null), cb = null, why = '';
    if (person){
      var hits = starByPerson.get(normKey(person)) || [];
      if (hits.length === 1) cb = hits[0].id;
      else why = hits.length ? tf('impAmbCb', { name:person, n:hits.length }) : tf('impNoCb', { name:person });
    }
    if (why){
      var cur = g && g.cbqlns && nodes.has(g.cbqlns) ? nodes.get(g.cbqlns) : null;
      st.notes.push(why + (cur ? tf('impKept', { cur: cur.person || dispName(cur) }) : t('impBlank')));
    }
    if (g){ g.name = name || g.name; if (cb) g.cbqlns = cb; st.updated++; }
    else {
      g = { id:'g'+(gseq++), code:code, name:name, cbqlns:cb, byCig:false };
      fcGroups.push(g);
      if (code) byCode.set(normKey(code), [g]);
      st.added++;
    }
  });
  return st;
}
// Gộp dòng FC (Mã ⇥ Tên ⇥ Tên nhóm ⇥ [Mã nhóm]) vào fcs. Mã FC là danh tính của dòng: mã đã có -> cập nhật dòng cũ (ô để trống giữ giá trị cũ),
// nên dán lại cả danh sách không nhân đôi. Nhóm: có mã thì chỉ tìm theo MÃ (mã lạ = nhóm mới, không rơi vào nhóm khác trùng tên); không có mã thì
// ô tên nhóm được thử như mã rồi như tên. Chỉ gán khi duy nhất, chưa có thì tạo; trùng nhiều -> không gán và ghi chú.
// Trả về { added, updated, moved (số FC đổi nhóm), groups (nhóm mới), notes[] }.
function mergeFcRows(rows){
  var st = { added:0, updated:0, moved:0, groups:0, notes:[] };
  var byCode = multiIndex(fcGroups, function(g){ return g.code; }), byName = multiIndex(fcGroups, function(g){ return g.name; });
  var fcByCode = multiIndex(fcs, function(f){ return f.code; }), fcNames = new Set(fcs.map(function(f){ return normKey(f.name); }));
  var pasted = new Map();                                    // mã FC -> nhóm đã ghi trong chính lần dán này
  function newGroup(name, code){
    var g = { id:'g'+(gseq++), code:code, name:name || code, cbqlns:null, byCig:false };
    fcGroups.push(g); st.groups++;
    if (code) byCode.set(normKey(code), [g]);
    var k = normKey(g.name); if (k) byName.set(k, (byName.get(k) || []).concat(g));
    return g;
  }
  function findGroup(gName, gCode){                           // -> nhóm; số nhóm trùng khi không quyết được; null khi dòng không ghi nhóm
    var h;
    if (gCode) h = byCode.get(normKey(gCode)) || [adoptCode(byCode, byName, gName, gCode) || newGroup(gName, gCode)];
    else if (gName) h = byCode.get(normKey(gName)) || byName.get(normKey(gName)) || [newGroup(gName, '')];
    return !h ? null : h.length === 1 ? h[0] : h.length;
  }
  function label(id){ var g = fcGroups.find(function(x){ return x.id === id; }); return g ? g.code || g.name || t('groupUnnamed') : t('optNoGroup'); }
  rows.forEach(function(c){
    var code = c[0] || '', name = c[1] || '', gName = c[2] || '', gCode = c[3] || '', key = normKey(code);
    if (!code && !name) return;
    var ex = key ? fcByCode.get(key) || [] : [];
    if (ex.length > 1){ st.notes.push(tf('impAmbFc', { code:code, n:ex.length })); return; }
    var f = ex[0], g = findGroup(gName, gCode), amb = typeof g === 'number' ? g : 0, gid = g && !amb ? g.id : null;
    if (amb) st.notes.push(tf('impAmbGrp', { name:gCode || gName, n:amb }) + (f && f.groupId ? tf('impGrpKept', { cur:label(f.groupId) }) : t('impNoGrp')));
    if (f){
      if (gid && pasted.get(key) && pasted.get(key) !== gid) st.notes.push(tf('impTwiceFc', { code:code, a:label(pasted.get(key)), b:label(gid) }));
      if (gid && f.groupId && f.groupId !== gid && !pasted.has(key)) st.moved++;
      if (!pasted.has(key)) st.updated++;
      f.name = name || f.name; f.groupId = gid || f.groupId;
    } else {
      if (!key && fcNames.has(normKey(name))) st.notes.push(tf('impNoFcCode', { name:name }));   // không có mã thì không biết có phải cùng một FC
      f = { id:'f'+(fseq++), code:code, name:name, groupId:gid };
      fcs.push(f); fcNames.add(normKey(name)); st.added++;
      if (key) fcByCode.set(key, [f]);
    }
    if (key) pasted.set(key, gid || pasted.get(key) || null);
  });
  return st;
}
// Sau khi dán: toast tóm tắt; có dòng cần xem lại thì hộp dán giữ mở và liệt kê ĐỦ (một batch lớn không rà được bằng toast)
function finishPaste(taId, boxId, notesId, st, summary){
  $(taId).value = '';
  var box = $(boxId), nt = $(notesId);
  if (st.notes.length){ nt.textContent = tf('impReviewH', { n: st.notes.length }) + '\n' + st.notes.join('\n'); nt.hidden = false; box.style.display = 'block'; }
  else { nt.textContent = ''; nt.hidden = true; box.style.display = 'none'; }
  msg(summary + (st.notes.length ? ' · ' + tf('msgImportNotes', { n: st.notes.length }) : ''));
}
function importGrpPaste(txt){
  var rows;
  try { rows = parsePaste(txt, headerChoice('pasteHdrGrp')); } catch(e){ msg(e.message); return; }          // ngoặc kép chưa đóng: báo dòng, không nhập gì
  if (!rows.length){ msg(t('msgNothingImport')); return; }
  var st = mutate(null, function(){ return mergeGroupRows(rows); });     // lỗi giữa batch -> mutate rollback, không còn nửa dữ liệu
  finishPaste('pasteTaGrp', 'pasteBoxGrp', 'pasteNotesGrp', st, tf('msgGrpImported', { n: st.added, u: st.updated }));
}
function importPaste(txt){
  var rows;
  try { rows = parsePaste(txt, headerChoice('pasteHdr')); } catch(e){ msg(e.message); return; }
  if (!rows.length){ msg(t('msgNothingImport')); return; }
  var st = mutate(null, function(){ return mergeFcRows(rows); });
  finishPaste('pasteTa', 'pasteBox', 'pasteNotes', st, tf('msgImported', { n: st.added, u: st.updated })
    + (st.moved ? tf('msgImportedMoved', { m: st.moved }) : '') + (st.groups ? tf('msgImportedGroups', { g: st.groups }) : ''));
}
// TSV của hai bảng nhập liệu cho nút Copy — cùng cột với định dạng dán, nên copy ở app này rồi dán lại vẫn khớp đúng nhóm (theo mã)
function groupsTsv(){
  var lines = [ [t('thFcgCode'), t('thGrpName'), t('thCbqlns')].map(q).join('\t') ];
  fcGroups.forEach(function(g){
    var cb = nodes.get(g.cbqlns);
    lines.push([g.code || '', g.name || '', cb ? (cb.person || dispName(cb)) : ''].map(q).join('\t'));
  });
  return lines.join('\n');
}
function fcsTsv(){
  var byId = new Map(fcGroups.map(function(g){ return [g.id, g]; }));
  var lines = [ [t('thFcCode'), t('thFcName'), t('thFcGroup'), t('thFcgCode')].map(q).join('\t') ];
  fcs.forEach(function(f){
    var g = byId.get(f.groupId);
    lines.push([f.code || '', f.name || '', g ? (g.name || '') : '', g ? (g.code || '') : ''].map(q).join('\t'));
  });
  return lines.join('\n');
}

/* ---------- [8d] BẢNG KẾT QUẢ — gộp theo nhóm / bung theo FC ---------- */
// Các khối của bảng: { g, cig, head }. Luồng duyệt là hàm của NHÓM (mọi FC cùng nhóm chung một luồng) nên mặc định gộp theo nhóm; nhóm bật
// "Theo CIG" thì mỗi CIG một khối. Nhóm để "1 luồng" tính theo Chung: có CIG đã sửa riêng thì đầu khối nói rõ luật riêng đó không nằm ở đây.
function flowBlocks(S){
  var blocks = [], own = S.cigs.filter(function(c){ return S.fam[c.id]; }).map(function(c){ return cigCode(c.id); }).join(', ');
  function push(g, lines){
    scenariosOf(S, g).forEach(function(cig){
      var tail = cig ? t('lineCig') + cigCode(cig) : own && g ? tf('lineCigOwn', { list: own }) : '';
      blocks.push({ g:g, cig:cig, head: lines.concat(tail || []).join('\n') });
    });
  }
  function branchLine(g){ var n = bmoOf(S, g); return t('lineBranch') + (n ? segLabel(branchOf(S, n).br) : t('branchUnknown')); }
  if (flowViewByFc){
    var groupById = new Map(S.groups.map(function(g){ return [g.id, g]; }));
    S.fcs.forEach(function(f){
      var g = groupById.get(f.groupId) || null;
      push(g, [ f.code || t('noCodeLong'), f.name || '', g ? t('lineGroup') + groupLabel(g) : t('optNoGroup'), branchLine(g) ]);
    });
    return blocks;
  }
  var codes = new Map();                          // gom mã FC theo nhóm 1 lượt, thay vì lọc lại cho mỗi nhóm
  S.fcs.forEach(function(f){ if (f.groupId){ if (!codes.has(f.groupId)) codes.set(f.groupId, []); codes.get(f.groupId).push(f.code || t('noCode')); } });
  S.groups.forEach(function(g){
    var n = bmoOf(S, g);
    push(g, [ groupLabel(g), t('lineCbqlns') + (n ? n.person || dispName(n) : t('unassigned')), branchLine(g), 'FC: ' + (codes.get(g.id) || [t('noFc')]).join(', ') ]);
  });
  return blocks;
}
// animate=true: 30 dòng đầu nổi lên so le — khi tab vừa mở lại với dữ liệu mới (renderTab) hoặc đổi cách xem;
// render lại trong lúc đang xem (gõ, đổi CBQLNS, lọc) thì không.
// Bộ lọc (#resFilter) chọn DỮ LIỆU trước khi dựng DOM, và chỉ dựng tối đa RES_ROW_CAP dòng (xem theo FC × tách CIG với 2.000 FC
// có thể tới 30.000 dòng / 216.000 ô); vượt thì có dòng nhắc lọc. Copy bảng luồng (flowTsv) vẫn xuất toàn bộ, không phụ thuộc màn hình.
var RES_ROW_CAP = 2500;
// Kết quả đang tính theo bộ luật nào — hiện trên đầu bảng, trong bản in và trong bản copy sang Excel
function resModeText(){ return t('resModeLbl') + ' ' + t(ruleMode === 'vline' ? 'modeVline' : 'modeFlow'); }
var resView = null;                           // { S, blocks } của lần vẽ cuối — để trả lời "vì sao" khi rê chuột vào một ô
function renderFlowResult(animate){
  var host = $('flowResult'), S = approvalState(); host.innerHTML = ''; resView = null;
  renderCheck(S);
  var stagger = !!animate, ri = 0, raw = String(($('resFilter') || {}).value || '').trim();
  $('resMode').textContent = resModeText();
  $('resFltInfo').textContent = raw ? tf('resFltInfo', { q: raw }) : '';            // chỉ hiện trên bản in: nói rõ bảng đang lọc
  if (!fcs.length && !fcGroups.length){
    host.innerHTML = '<div class="hint">' + t('flowEmptyHint') + '</div>';
    return;
  }
  var cols = COLS, order = RESULT_ORDER, colors = FLOW_COLORS;
  var qy = normKey(raw);
  var blocks = flowBlocks(S).filter(function(b){ return !qy || normKey(b.head).indexOf(qy) >= 0; });
  var capBlocks = Math.max(1, Math.floor(RES_ROW_CAP / order.length)), shown = blocks.slice(0, capBlocks);
  resView = { S:S, blocks:shown };

  var sc = document.createElement('div'); sc.className = 'scrollTbl resScroll';   // header freeze khi cuộn
  var tb = document.createElement('table');
  tb.style.tableLayout = 'fixed';
  tb.style.width = '100%';
  var cg = document.createElement('colgroup');                  // cột chia %, không cuộn ngang
  var c0 = document.createElement('col'); c0.style.width = '19%'; cg.appendChild(c0);
  var c1 = document.createElement('col'); c1.style.width = '8%'; cg.appendChild(c1);
  var stepW = (73 / cols.length).toFixed(3) + '%';
  cols.forEach(function(){ var c = document.createElement('col'); c.style.width = stepW; cg.appendChild(c); });
  tb.appendChild(cg);

  var thead = document.createElement('thead'), tr = document.createElement('tr');           // thead: lặp lại trên mỗi trang in
  [ flowViewByFc ? t('colFundCenter') : t('colGroupFc'), t('colFlow') ]
    .concat(cols.map(colLabel)).forEach(function(h){
      var th = document.createElement('th'); th.textContent = h; tr.appendChild(th);
    });
  thead.appendChild(tr); tb.appendChild(thead);

  shown.forEach(function(b, bi){
    var body = document.createElement('tbody');                                               // mỗi nhóm / FC một tbody: bản in không cắt đôi một khối
    order.forEach(function(flow, idx){
      var trr = document.createElement('tr');
      if (stagger && ri < 30){ trr.className = 'rise'; trr.style.animationDelay = (ri * 20) + 'ms'; }
      ri++;
      trr.dataset.blk = bi;
      if (idx === 0){
        var tdf = document.createElement('td');
        tdf.rowSpan = order.length;
        tdf.textContent = b.head;
        trr.appendChild(tdf);
      }
      var tdl = document.createElement('td');
      var dot = document.createElement('span'); dot.className='fdot';
      dot.style.background = colors[flow] || '#ccc';
      tdl.appendChild(dot); tdl.appendChild(document.createTextNode(flowLabel(flow)));
      trr.appendChild(tdl);
      resolveRow(S, b.g, flow, b.cig).forEach(function(r){
        var td = document.createElement('td');
        td.textContent = stepText(S, r);
        if (r.st !== 'ok') td.className = r.st === 'none' ? 'dash' : 'miss';        // đỏ = thiếu người duyệt, khác hẳn "—" = không có bước này
        trr.appendChild(td);
      });
      body.appendChild(trr);
    });
    tb.appendChild(body);
  });

  var tail = document.createElement('tbody');
  if (blocks.length > shown.length){
    var trC = document.createElement('tr'), tdC = document.createElement('td');
    tdC.colSpan = cols.length + 2; tdC.className = 'dash'; tdC.id = 'resCap';
    tdC.textContent = tf('resCapNote', { n: shown.length * order.length, total: blocks.length * order.length });
    trC.appendChild(tdC); tail.appendChild(trC);
  }
  // Ở chế độ gộp nhóm: FC chưa gán nhóm được liệt kê 1 dòng nhắc (không tính được luồng)
  if (!flowViewByFc){
    var un = fcs.filter(function(f){ return !f.groupId; });
    if (un.length){
      var trU = document.createElement('tr');
      var tdU = document.createElement('td');
      tdU.colSpan = cols.length + 2;
      tdU.textContent = t('unassignedRow')
        + un.map(function(f){ return f.code || t('noCode'); }).join(', ');
      tdU.className = 'dash';
      trU.appendChild(tdU); tail.appendChild(trU);
    }
  }
  if (tail.childNodes.length) tb.appendChild(tail);
  sc.appendChild(tb); host.appendChild(sc);
}
// Rê chuột vào một ô: gắn lời giải thích đúng lúc cần (bảng có thể tới 15.000 ô, dựng sẵn thì phí)
function explainCell(e){
  var td = e.target.closest && e.target.closest('#flowResult td'), tr = td && td.parentNode, b = tr && resView && resView.blocks[tr.dataset.blk];
  if (!b || td.title) return;
  var i = td.cellIndex - (tr.cells.length - COLS.length);                         // hàng đầu khối có thêm ô tên nhóm
  if (i >= 0) td.title = whyText(resView.S, resolveRow(resView.S, b.g, RESULT_ORDER[tr.sectionRowIndex], b.cig)[i]);
}
function flowTsv(){
  var S = approvalState(), lines = [ [ (flowViewByFc ? t('colFundCenter') : t('colGroupFc')) + ' · ' + resModeText(), t('colFlow') ]
    .concat(COLS.map(colLabel)).map(q).join('\t') ];
  flowBlocks(S).forEach(function(b){
    RESULT_ORDER.forEach(function(flow){
      lines.push([ b.head, flowLabel(flow) ].concat(resolveRow(S, b.g, flow, b.cig).map(function(r){ return stepText(S, r); })).map(q).join('\t'));
    });
  });
  return lines.join('\n');
}
function copyFlowTable(){
  if (!fcs.length && !fcGroups.length){ msg(t('msgNothingCopy')); return; }
  var bad = ruleIssues(approvalState()).filter(function(x){ return x.bad; }).length;      // bảng còn chỗ thiếu người duyệt thì nói ngay lúc copy
  copyText(flowTsv(), tf('msgCopiedFlow', { view: flowViewByFc ? t('viewByFcWord') : t('viewByGroupWord') }) + (bad ? ' · ' + tf('msgCopiedBad', { n: bad }) : ''));
}

/* ---------- [8g] KIỂM TRA LUẬT — những chỗ cần xem lại, mỗi mục nhảy được tới nơi sửa ---------- */
var checkOpen = false, CHECK_CHIPS = 12;
function checkList(S){                        // ruleIssues + nhắc một lần cho file cũ: "Còn lại" giờ có thêm người duyệt
  var gains = oldRules ? restGains(S) : [];
  return ruleIssues(S).concat(gains.length ? { kind:'restGain', cells:gains } : []);
}
function renderCheck(S){
  var list = checkList(S), bad = list.filter(function(x){ return x.bad; }).length, b = $('bCheck'), host = $('checkBox');
  b.hidden = !S.groups.length && !S.fcs.length;
  b.className = 'chk ' + (bad ? 'bad' : list.length ? 'warn' : 'ok');
  b.textContent = t('btnCheck') + (list.length ? ' · ' + list.length : ' ✓');
  b.title = list.length ? tf('tipCheck', { bad: bad, warn: list.length - bad }) : t('tipCheckOk');
  b.setAttribute('aria-expanded', checkOpen);
  host.hidden = b.hidden || !checkOpen; host.innerHTML = '';
  $('resSec').classList.toggle('checking', !host.hidden);
  if (host.hidden) return;
  if (!list.length) host.textContent = t('tipCheckOk');
  list.forEach(function(x){ host.appendChild(checkRow(issueView(S, x), x.bad)); });
}
// Một mục -> { text, chips:[{ label, go }], act:{ label, go } }
function issueView(S, x){
  var v = { chips:[] }, n = (x.groups || x.fcs || x.cells || x.dups || []).length, at = x.cig ? cigCode(x.cig) : t('scenCommon');
  function name(o){ return o.code || o.name || t('groupUnnamed'); }
  function cell(c){ return function(){ gotoCell(c.cig, c.flow, c.col); }; }
  v.text = tf('ck_' + (x.blank ? 'blank' : x.kind), { n:n, at:at, flow: x.flow && flowLabel(x.flow), step: x.col && colLabel(x.col), br: (x.brs || []).map(segLabel).join(', '),
    who: x.by && stepText(S, { st:'ok', by:x.by }).replace(/\n/g, ' · '), steps: (x.cols || []).map(colLabel).join(', '), list: (x.cigs || []).map(name).join(', ') });
  if (x.flow) v.act = { label: t('ckGoCell'), go: cell(x) };
  if (x.kind === 'noVline') v.act = { label: t('ckGoVline'), go: function(){ showTab('vline'); } };
  if (x.kind === 'restGain') v.act = { label: t('ckSeen'), go: function(){ oldRules = false; renderCheck(approvalState()); } };
  (x.groups || []).forEach(function(g){ v.chips.push({ label: name(g), go: function(){ gotoRow('grp', g.id); } }); });
  (x.fcs || []).forEach(function(f){ v.chips.push({ label: name(f), go: function(){ gotoRow('fc', f.id); } }); });
  (x.dups || []).forEach(function(l){ v.chips.push({ label: l[0].code + ' ×' + l.length, go: function(){ gotoRow(x.kind === 'dupFc' ? 'fc' : 'grp', l[1].id); } }); });
  (x.cells || []).forEach(function(c){
    v.chips.push({ label: (c.cig ? cigCode(c.cig) + ' · ' : '') + flowLabel(c.flow) + ' ' + colLabel(c.col) + ': ' + c.brs.map(segLabel).join(', '), go: cell(c) }); });
  return v;
}
function checkRow(v, bad){
  function el(tag, cls, txt, go){ var e = document.createElement(tag); e.className = cls; if (txt != null) e.textContent = txt; if (go) e.onclick = go; return e; }
  var row = el('div', 'ckRow ' + (bad ? 'bad' : 'warn')), body = el('div', 'ckBody'), more = v.chips.length - CHECK_CHIPS;
  body.appendChild(el('span', '', v.text));
  v.chips.slice(0, CHECK_CHIPS).forEach(function(c){ body.appendChild(el('button', 'ckChip', c.label, c.go)); });
  if (more > 0) body.appendChild(el('span', 'hint', '+' + more));
  row.appendChild(body);
  if (v.act) row.appendChild(el('button', 'ckAct', v.act.label, v.act.go));
  return row;
}
