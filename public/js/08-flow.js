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

/* ---------- [8b] NHÓM FC — bảng Mã FCG / Tên / CBQLNS ---------- */
function groupLabel(g){ return (g.code ? g.code + ' · ' : '') + (g.name || t('groupUnnamed')); }
function setOptions(sel, list, value){           // list: [[value, chữ], ...]; chỉ dựng lại khi khác danh sách đang có
  var same = sel.options.length === list.length && list.every(function(o, i){ return sel.options[i].value === o[0] && sel.options[i].textContent === o[1]; });
  if (!same){
    sel.innerHTML = '';
    list.forEach(function(o){ var e = document.createElement('option'); e.value = o[0]; e.textContent = o[1]; sel.appendChild(e); });
  }
  if (sel.value !== value) sel.value = value;
}
// Dropdown nhóm của một dòng FC, dropdown CBQLNS của một dòng nhóm: bình thường chỉ chứa "chưa gán" + mục đang chọn (2.000 FC × 50 nhóm
// từng sinh 100.000 option, render 2,4 s); bấm vào hoặc Tab tới mới nạp đủ danh sách, rời ô thì gọn lại.
// Nhờ vậy thêm nhóm hay đổi ★ không phải sửa từng dropdown.
function fillGroupSelect(sel, groupId, full){
  setOptions(sel, [['', t('optNoGroup')]].concat(fcGroups.filter(function(g){ return full || g.id === groupId; })
    .map(function(g){ return [g.id, groupLabel(g)]; })), groupId || '');
}
function fillBmoSelect(sel, g, full){
  var list = full ? starredNodes() : [], cur = nodes.get(g.cbqlns);
  if (cur && list.indexOf(cur) < 0) list.push(cur);
  setOptions(sel, [['', t('optNoCbqlns')]].concat(list.map(function(n){
    return [n.id, (n.star ? '★ ' : t('optStarRemoved')) + dispName(n) + (n.person ? ' — ' + n.person : '')];
  })), g.cbqlns || '');
}
function lazySelect(sel, fill){                 // fill(full)
  sel.onmousedown = sel.onfocus = function(){ fill(true); };
  sel.onblur = function(){ fill(false); };
}
// Sửa mã/tên nhóm -> vá NHÃN option trong những select của bảng FC đang chứa nhóm đó
function patchGroupOptionLabels(g){
  document.querySelectorAll('#fcTbody select option[value="' + g.id + '"]').forEach(function(o){
    o.textContent = groupLabel(g);
  });
}
// Hàng của hai bảng nhập: mỗi ô một phần tử
function cellOf(tr, tag){ return tr.appendChild(document.createElement('td')).appendChild(document.createElement(tag)); }
function inputOf(tr, ph, key, obj, field, after){             // ô gõ gắn với obj[field]
  var i = cellOf(tr, 'input'); i.placeholder = ph;
  i.oninput = function(){ mutate(key + ':' + obj.id + ':' + field, function(){ obj[field] = i.value; }, after); };
  return i;
}
function delOf(tr, tip, go){ var b = cellOf(tr, 'button'); b.className = 'danger'; b.textContent = '✕'; b.title = tip; b.onclick = go; }
function setVal(inp, v){ v = v || ''; if (inp.value !== v) inp.value = v; }          // ghi lại chữ cũ làm con trỏ nhảy về cuối ô
// Một nhóm = một hàng bảng — cùng ngôn ngữ thiết kế với bảng Fund Center
function groupRow(g){
  var tr = document.createElement('tr'); tr.dataset.gid = g.id;
  function patch(){ patchGroupOptionLabels(g); refreshFlowResultSoon(); }
  var code = inputOf(tr, t('phFcg'), 'g', g, 'code', patch), name = inputOf(tr, t('phGrpName'), 'g', g, 'name', patch);
  var bmo = cellOf(tr, 'select');
  lazySelect(bmo, function(full){ fillBmoSelect(bmo, g, full); });
  bmo.onchange = function(){ mutate(null, function(){ g.cbqlns = bmo.value || null; }, renderFlowResult); };
  var cnt = cellOf(tr, 'span'); cnt.className = 'gcnt'; cnt.id = 'gcnt_' + g.id;
  // Toggle trình bày bảng kết quả: 1 dòng chung cho mọi CIG, hay tách dòng theo từng CIG
  var cig = cellOf(tr, 'button'); cig.title = t('tipGrpCig');
  cig.onclick = function(){ mutate(null, function(){ g.byCig = !g.byCig; }, function(){ tr._sync(); renderFlowResult(); }); };
  delOf(tr, t('tipDelGroup'), function(){ delGroup(g); });
  tr._sync = function(){
    setVal(code, g.code); setVal(name, g.name);
    fillBmoSelect(bmo, g, bmo === document.activeElement);
    cnt.textContent = (fcCount[g.id] || 0) + ' FC';
    cig.className = 'cigTgl' + (g.byCig ? ' on' : ''); cig.textContent = t(g.byCig ? 'grpCigSplit' : 'grpCigAll');
  };
  return tr;
}
var grpWin = winTable('grpTbody', { attr:'gid', cols:6, row:groupRow });
function renderGroups(){                        // theo ô lọc; dòng nào không đổi thì giữ nguyên
  var qy = normKey($('grpFilter').value), empty = $('grpEmpty');
  if (empty) empty.remove();
  grpWin.set(fcGroups.filter(function(g){ return !qy || normKey(g.code + ' ' + g.name).indexOf(qy) >= 0; }));
  if (!fcGroups.length) $('grpTbody').innerHTML = '<tr id="grpEmpty"><td colspan="6" class="dash">' + t('grpEmpty') + '</td></tr>';
}
// Đưa mắt tới một dòng của bảng nhóm / FC (vừa thêm, hoặc được nhắc ở bảng Kiểm tra luật): bỏ lọc nếu đang lọc, cuộn tới, đặt con trỏ vào ô đầu
function revealRow(kind, id){                     // kind: 'grp' | 'fc'
  var f = $(kind + 'Filter'), fc = kind === 'fc';
  if (f.value){ f.value = ''; (fc ? renderFcs : renderGroups)(); }
  var tr = (fc ? fcWin : grpWin).row(id);
  if (tr){ tr.querySelector('input').focus({ preventScroll:true }); tr.scrollIntoView({ block:'nearest' }); }
  return tr;
}
function gotoRow(kind, id){
  if (inputsHidden) $('bTglInputs').click();
  markHit(revealRow(kind, id));
}
function markHit(el){                             // viền xanh quanh chỗ vừa nhảy tới, tự tắt
  if (!el) return;
  el.classList.add('hit'); setTimeout(function(){ el.classList.remove('hit'); }, 1800);
}
function addGroup(){
  var g = { id:'g' + (gseq++), code:'', name:'', cbqlns:null, byCig:false };   // cùng hình dạng với applyState/mergeGroupRows
  mutate(null, function(){ fcGroups.push(g); }, function(){ renderGroups(); updateGroupCounts(); renderFlowResult(); revealRow('grp', g.id); });
}
function delGroup(g){
  mutate(null, function(){
    fcGroups = fcGroups.filter(function(x){ return x !== g; });
    fcs.forEach(function(f){ if (f.groupId === g.id) f.groupId = null; });
  }, function(){
    if (fcGroups.length) grpWin.drop(g); else renderGroups();
    fcWin.drop(null);                                                          // các dòng FC của nhóm này vẫn đó, dropdown về "chưa gán"
    updateGroupCounts(); renderFlowResult();
  });
}
var fcCount = {};                               // id nhóm -> số FC, cho cả những dòng nhóm chưa dựng
function updateGroupCounts(){
  fcCount = {};
  fcs.forEach(function(f){ if (f.groupId) fcCount[f.groupId] = (fcCount[f.groupId] || 0) + 1; });
  fcGroups.forEach(function(g){ var s = $('gcnt_' + g.id); if (s) s.textContent = (fcCount[g.id] || 0) + ' FC'; });
  $('grpCount').textContent = '(' + fcGroups.length + ')';
  $('fcCount').textContent = '(' + fcs.length + ')';
}

/* ---------- [8c] FUND CENTER — bảng + lọc + dán từ Excel ---------- */
function fcRow(f){
  var tr = document.createElement('tr'); tr.dataset.fcid = f.id;
  var code = inputOf(tr, t('phCode'), 'fc', f, 'code', refreshFlowResultSoon), name = inputOf(tr, t('phName'), 'fc', f, 'name', refreshFlowResultSoon);
  var grp = cellOf(tr, 'select');
  lazySelect(grp, function(full){ fillGroupSelect(grp, f.groupId, full); });
  grp.onchange = function(){ mutate(null, function(){ f.groupId = grp.value || null; }, function(){ updateGroupCounts(); renderFlowResult(); }); };
  delOf(tr, t('tipDelFc'), function(){ delFc(f); });
  tr._sync = function(){ setVal(code, f.code); setVal(name, f.name); fillGroupSelect(grp, f.groupId, grp === document.activeElement); };
  return tr;
}
var fcWin = winTable('fcTbody', { attr:'fcid', cols:4, row:fcRow });
function renderFcs(){                           // theo ô lọc: mã, tên FC, mã và tên nhóm
  var qy = normKey($('fcFilter').value), grp = new Map(fcGroups.map(function(g){ return [g.id, g.code + ' ' + g.name]; }));
  fcWin.set(fcs.filter(function(f){ return !qy || normKey(f.code + ' ' + f.name + ' ' + (grp.get(f.groupId) || '')).indexOf(qy) >= 0; }));
}
function delFc(f){
  mutate(null, function(){ fcs = fcs.filter(function(x){ return x !== f; }); }, function(){ fcWin.drop(f); updateGroupCounts(); renderFlowResult(); });
}
function addFc(){
  var f = { id:'f' + (fseq++), code:'', name:'', groupId:null };
  mutate(null, function(){ fcs.push(f); }, function(){ renderFcs(); updateGroupCounts(); renderFlowResult(); revealRow('fc', f.id); });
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
// Các khối của bảng: { key, g, cig, head }. Luồng duyệt là hàm của NHÓM (mọi FC cùng nhóm chung một luồng) nên mặc định gộp theo nhóm; nhóm bật
// "Theo CIG" thì mỗi CIG một khối. Nhóm để "1 luồng" tính theo Chung: có CIG đã sửa riêng thì đầu khối nói rõ luật riêng đó không nằm ở đây.
function flowBlocks(S){
  var blocks = [], own = S.cigs.filter(function(c){ return S.fam[c.id]; }).map(function(c){ return cigCode(c.id); }).join(', ');
  function push(id, g, lines){
    scenariosOf(S, g).forEach(function(cig){
      var tail = cig ? t('lineCig') + cigCode(cig) : own && g ? tf('lineCigOwn', { list: own }) : '';
      blocks.push({ key: id + '|' + (cig || ''), g:g, cig:cig, head: lines.concat(tail || []).join('\n') });
    });
  }
  function branchLine(g){ var n = bmoOf(S, g); return t('lineBranch') + (n ? segLabel(branchOf(S, n).br) : t('branchUnknown')); }
  if (flowViewByFc){
    var groupById = new Map(S.groups.map(function(g){ return [g.id, g]; }));
    S.fcs.forEach(function(f){
      var g = groupById.get(f.groupId) || null;
      push(f.id, g, [ f.code || t('noCodeLong'), f.name || '', g ? t('lineGroup') + groupLabel(g) : t('optNoGroup'), branchLine(g) ]);
    });
    return blocks;
  }
  var codes = new Map();                          // gom mã FC theo nhóm 1 lượt, thay vì lọc lại cho mỗi nhóm
  S.fcs.forEach(function(f){ if (f.groupId){ if (!codes.has(f.groupId)) codes.set(f.groupId, []); codes.get(f.groupId).push(f.code || t('noCode')); } });
  S.groups.forEach(function(g){
    var n = bmoOf(S, g);
    push(g.id, g, [ groupLabel(g), t('lineCbqlns') + (n ? n.person || dispName(n) : t('unassigned')), branchLine(g), 'FC: ' + (codes.get(g.id) || [t('noFc')]).join(', ') ]);
  });
  return blocks;
}
// Khối nào vẫn ra đúng những chữ như lần vẽ trước thì giữ nguyên trong DOM: sửa một nhóm trong 300 nhóm chỉ dựng lại khối của nhóm đó, và
// bảng đang cuộn tới đâu vẫn đứng ở đó. animate = true (tab vừa mở ra với dữ liệu mới, đổi cách xem): 30 dòng đầu nổi lên so le.
// Bộ lọc (#resFilter) chọn DỮ LIỆU trước khi dựng DOM, và chỉ dựng tối đa RES_ROW_CAP dòng (xem theo FC × tách CIG với 2.000 FC
// có thể tới 30.000 dòng / 216.000 ô); vượt thì có dòng nhắc lọc. Copy bảng luồng (flowTsv) vẫn xuất toàn bộ, không phụ thuộc màn hình.
var RES_ROW_CAP = 2500;
// Kết quả đang tính theo bộ luật nào — hiện trên đầu bảng, trong bản in và trong bản copy sang Excel
function resModeText(){ return t('resModeLbl') + ' ' + t(ruleMode === 'vline' ? 'modeVline' : 'modeFlow'); }
var resView = null;                           // { S, blocks } của lần vẽ cuối — để trả lời "vì sao" khi rê chuột vào một ô
var resTbl = null;                            // { head, tb } khung bảng đang hiện, dựng lại khi các cột đổi
function renderFlowResult(animate){
  var host = $('flowResult'), S = approvalState(), raw = String(($('resFilter') || {}).value || '').trim(); resView = null;
  renderCheck(S);
  $('resMode').textContent = resModeText();
  $('resFltInfo').textContent = raw ? tf('resFltInfo', { q: raw }) : '';            // chỉ hiện trên bản in: nói rõ bảng đang lọc
  if (!fcs.length && !fcGroups.length){
    resTbl = null; host.innerHTML = '<div class="hint">' + t('flowEmptyHint') + '</div>';
    return;
  }
  var order = RESULT_ORDER, qy = normKey(raw), blocks = flowBlocks(S).filter(function(b){ return !qy || normKey(b.head).indexOf(qy) >= 0; });
  var shown = blocks.slice(0, Math.max(1, Math.floor(RES_ROW_CAP / order.length))), at = new Map(), tail = [];
  resView = { S:S, blocks:shown };
  shown.forEach(function(b, i){
    at.set(b.key, i);
    b.rows = order.map(function(flow){ return resolveRow(S, b.g, flow, b.cig).map(function(r){       // [class, chữ]; đỏ = thiếu người duyệt, khác hẳn "—" = không có bước này
      return [r.st === 'ok' ? '' : r.st === 'none' ? 'dash' : 'miss', stepText(S, r)]; }); });
  });
  if (blocks.length > shown.length) tail.push(['resCap', tf('resCapNote', { n: shown.length * order.length, total: blocks.length * order.length })]);
  var un = flowViewByFc ? [] : fcs.filter(function(f){ return !f.groupId; });       // gộp nhóm: FC chưa gán nhóm được liệt kê 1 dòng nhắc (không tính được luồng)
  if (un.length) tail.push(['', t('unassignedRow') + un.map(function(f){ return f.code || t('noCode'); }).join(', ')]);

  var head = [ flowViewByFc ? t('colFundCenter') : t('colGroupFc'), t('colFlow') ].concat(COLS.map(colLabel));
  if (!resTbl || resTbl.head !== head.join('\t')){                                  // cột chia %, không cuộn ngang; hàng tiêu đề đứng yên khi cuộn
    resTbl = { head: head.join('\t'), tb: tableFrame(host, ' resScroll', head, function(i){ return i === 0 ? '19%' : i === 1 ? '8%' : (73 / COLS.length).toFixed(3) + '%'; }) };
    resTbl.tb.style.width = '100%';
  }
  keyed(resTbl.tb, shown.map(function(b){ return b.key; }).concat(tail.length ? ' tail' : []), function(k){
    return k === ' tail' ? JSON.stringify(tail) : shown[at.get(k)].head + JSON.stringify(shown[at.get(k)].rows);
  }, function(k){
    return k === ' tail' ? resTail(tail, head.length) : resBlock(shown[at.get(k)]);
  }).forEach(function(x, k){
    if (!at.has(k)) return;
    var i = x.el.dataset.blk = at.get(k), ri = i * order.length;
    if (animate && ri < 30) Array.from(x.el.children).slice(0, 30 - ri).forEach(function(tr, j){ tr.className = 'rise'; tr.style.animationDelay = (ri + j) * 20 + 'ms'; });
  });
}
function resBlock(b){                         // mỗi nhóm / FC một tbody: bản in không cắt đôi một khối
  var body = document.createElement('tbody');
  function add(tr, txt, cls){ var td = tr.appendChild(document.createElement('td')); td.textContent = txt; if (cls) td.className = cls; return td; }
  b.rows.forEach(function(cells, i){
    var tr = body.appendChild(document.createElement('tr')), flow = RESULT_ORDER[i], dot = document.createElement('span');
    if (!i) add(tr, b.head).rowSpan = b.rows.length;
    dot.className = 'fdot'; dot.style.background = FLOW_COLORS[flow] || '#ccc';
    var td = add(tr, flowLabel(flow)); td.insertBefore(dot, td.firstChild);
    cells.forEach(function(c){ add(tr, c[1], c[0]); });
  });
  return body;
}
function resTail(lines, cols){                // dòng nhắc cuối bảng: [id, chữ]
  var body = document.createElement('tbody');
  lines.forEach(function(l){
    var td = body.appendChild(document.createElement('tr')).appendChild(document.createElement('td'));
    if (l[0]) td.id = l[0];
    td.colSpan = cols; td.className = 'dash'; td.textContent = l[1];
  });
  return body;
}
// Rê chuột vào một ô: tính lời giải thích đúng lúc cần (bảng có thể tới 15.000 ô, tính sẵn thì phí). Ô được giữ lại qua nhiều lần vẽ, mà cùng
// một người duyệt có thể ra từ luật khác, nên mỗi lần vẽ xong phải tính lại.
function explainCell(e){
  var td = e.target.closest && e.target.closest('#flowResult td'), tr = td && td.parentNode, b = tr && resView && resView.blocks[tr.parentNode.dataset.blk];
  if (!b || td._for === resView) return;
  var i = td.cellIndex - (tr.cells.length - COLS.length);                         // hàng đầu khối có thêm ô tên nhóm
  td._for = resView;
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
