"use strict";
/* [2a] mutate() + lịch sử Undo / Redo dạng "chỉ ghi phần đã đổi" — Org Builder. Các file js/ dùng chung state global, nạp theo thứ tự trong index.html. */
/* ============ [2a] THAY ĐỔI + LỊCH SỬ ============
   Tài liệu được nhìn như một bảng "khoá -> chuỗi JSON" (docMap):
     n/<id>  v/<id>                    một box trên Sơ đồ / một người trên cây Ngành dọc, kèm cấp trên và danh sách cấp dưới
     g/<id>  f/<id>  r/<id>  c/<id>    một nhóm FC / Fund Center / box vai trò / CIG;  g#  f#  r#  c# = thứ tự trong danh sách
     R/<cig>/<luồng>/<cột>             một ô luật chế độ Luồng (cig rỗng = Chung);  V/... = chế độ Ngành dọc
     roots  vroots  focus  mode        các gốc, nhánh đang xem riêng, chế độ luật
     d/<trường>                        thiết lập của trang in
   So bảng trước với bảng sau (docDiff) ra danh sách thay đổi [khoá, trước, sau]; null = không có. Danh sách đó là một bước lịch sử: ghi lại
   giá trị "trước" là lùi, ghi giá trị "sau" là tiến. Thêm một loại dữ liệu mới vào tài liệu thì phải thêm vào docMap và docPatch. */
var undoStack = [], redoStack = [];      // mỗi bước: { ch:[[khoá, trước, sau], ...] } hoặc { other:<cả một tài liệu khác> } (mở file khi tài liệu cũ chưa lưu)
var UNDO_MAX = 200;                      // bước chỉ giữ phần đã đổi nên 200 bước vẫn nhẹ
var TYPE_GAP = 3000;                     // ngừng quá 3 giây rồi gõ tiếp vào cùng ô = một bước Undo mới
var lastSnapKey = null, lastSnapAt = 0;  // ô đang gõ dở và lúc gõ gần nhất — để gộp cả lượt gõ thành một bước
var dirty = false;                       // tài liệu khác với bản đã lưu (hoặc vừa mở)
var cleanMap = null;                     // docMap của bản đã lưu đó, chụp đúng lúc tài liệu rời khỏi nó; nhờ vậy lùi về đúng bản đã lưu thì hết "chưa lưu"
var docSnap = null;                      // docMap sau lần đổi gần nhất, cũng là bảng "trước" của lần đổi tới (đỡ chụp lại); null = vừa nạp tài liệu khác, chưa chụp

function docLists(){ return { g:fcGroups, f:fcs, r:roleBoxes, c:cigs }; }
function docMap(){
  var m = new Map(), S = JSON.stringify, lists = docLists(), fams = { R:ruleGrids, V:vlineGrids };
  nodes.forEach(function(n, id){ m.set('n/' + id, S(n)); });
  vnodes.forEach(function(n, id){ m.set('v/' + id, S(n)); });
  Object.keys(lists).forEach(function(p){
    m.set(p + '#', S(lists[p].map(function(x){ m.set(p + '/' + x.id, S(x)); return x.id; })));
  });
  Object.keys(fams).forEach(function(F){
    Object.keys(fams[F]).forEach(function(cig){ Object.keys(fams[F][cig]).forEach(function(fl){ Object.keys(fams[F][cig][fl]).forEach(function(c){
      m.set([F, cig, fl, c].join('/'), S(fams[F][cig][fl][c]));
    }); }); });
  });
  m.set('roots', S(rootIds)); m.set('vroots', S(vroots)); m.set('focus', S(focusId)); m.set('mode', S(ruleMode));
  Object.keys(doc).forEach(function(k){ m.set('d/' + k, S(doc[k])); });
  return m;
}
function curMap(){ return docSnap || (docSnap = docMap()); }
function docDiff(a, b){
  var out = [];
  b.forEach(function(v, k){ var o = a.has(k) ? a.get(k) : null; if (o !== v) out.push([k, o, v]); });
  a.forEach(function(v, k){ if (!b.has(k)) out.push([k, v, null]); });
  return out;
}
// Ghi một danh sách thay đổi vào tài liệu đang mở: dir = 1 lấy cột "sau", -1 lấy cột "trước". Phần không có trong danh sách giữ nguyên đối tượng.
function docPatch(ch, dir){
  var lists = docLists(), touched = {};
  function put(map, id, v){ if (v === null) map.delete(id); else map.set(id, v); }
  function edit(p){ return touched[p] || (touched[p] = { by:new Map(lists[p].map(function(x){ return [x.id, x]; })), order:null }); }
  ch.forEach(function(c){
    var k = c[0], raw = dir > 0 ? c[2] : c[1], v = raw === null ? null : JSON.parse(raw), at = k.split('/'), h = at[0], id = at[1];
    if (h === 'n') put(nodes, id, v);
    else if (h === 'v') put(vnodes, id, v);
    else if (h === 'd') doc[id] = v;
    else if (h === 'roots') rootIds = v;
    else if (h === 'vroots') vroots = v;
    else if (h === 'focus') focusId = v;
    else if (h === 'mode') ruleMode = v;
    else if (h === 'R' || h === 'V'){
      var fam = h === 'R' ? ruleGrids : vlineGrids;
      if (v === null) dropCell(fam, id, at[2], at[3]);
      else { var g = fam[id] || (fam[id] = {}); (g[at[2]] || (g[at[2]] = {}))[at[3]] = v; }
    }
    else if (h.charAt(1) === '#') edit(h.charAt(0)).order = v;
    else put(edit(h).by, id, v);
  });
  Object.keys(touched).forEach(function(p){
    var arr = lists[p], e = touched[p], ids = e.order || arr.map(function(x){ return x.id; });
    arr.length = 0; ids.forEach(function(id){ arr.push(e.by.get(id)); });
  });
}
// Đưa tài liệu về đúng một docMap, dựng lại từ đầu nên không phụ thuộc trạng thái hiện tại hỏng tới đâu
function docReset(map){
  nodes = new Map(); vnodes = new Map(); fcGroups = []; fcs = []; roleBoxes = []; cigs = []; ruleGrids = { '':{} }; vlineGrids = { '':{} };
  docPatch(Array.from(map, function(e){ return [e[0], null, e[1]]; }), 1);
  docSnap = map; keepView();
}
function keepView(){                     // người dùng vẫn đứng nguyên chỗ; chỉ bỏ chọn thứ không còn tồn tại
  if (sel && !nodes.has(sel)) sel = null;
  if (vsel && !vnodes.has(vsel)) vsel = null;
  if (curCig && !cigById(curCig)) curCig = '';
}
// a rồi tới b, gộp thành một bước: giữ "trước" của a, lấy "sau" của b; thứ đổi đi rồi đổi lại như cũ thì bỏ
function mergeChanges(a, b){
  var m = new Map(a.map(function(c){ return [c[0], c]; }));
  b.forEach(function(c){ var x = m.get(c[0]); m.set(c[0], x ? [c[0], x[1], c[2]] : c); });
  return Array.from(m.values()).filter(function(c){ return c[1] !== c[2]; });
}

// CỬA DUY NHẤT cho mọi thay đổi dữ liệu — một transaction:
//   1. chụp bảng "trước"   2. chạy fn   3. kiểm tra bất biến   4. COMMIT: một bước lịch sử (gõ liên tục cùng một ô thì gộp: key), dirty, cờ tab cũ,
//   hẹn lưu nháp   5. vẽ lại (after, mặc định renderAll; đang gõ thì truyền hàm chỉ vá đúng chỗ).
// Lỗi ở bước 2/3 -> khôi phục đúng trạng thái trước, lịch sử CHƯA bị đụng, toast, ném lỗi tiếp để console / test thấy. fn không đổi gì -> không
// ghi gì: một cú bấm không có tác dụng không thành một bước Undo. Lỗi trong after xảy ra SAU commit: không khôi phục. Trả về kết quả của fn.
function mutate(key, fn, after){
  var before = curMap(), r, bad, ch;
  try { r = fn(); bad = checkInvariants(); if (bad.length) throw new Error('invariants: ' + bad.join('; ')); }
  catch(e){ docReset(before); renderAll(); msg(t('msgMutateFail')); throw e; }
  docSnap = docMap(); ch = docDiff(before, docSnap);
  if (ch.length) commit(key, ch, before);
  (after || renderAll)();
  return r;
}
function commit(key, ch, before){
  var now = Date.now(), top = undoStack[undoStack.length - 1], typing = top && top.ch && key !== null && key === lastSnapKey && now - lastSnapAt <= TYPE_GAP;
  if (!dirty) cleanMap = before;
  dirty = true; redoStack.length = 0; lastSnapKey = key; lastSnapAt = now;
  if (!typing) addStep({ ch:ch });
  else {
    top.ch = mergeChanges(top.ch, ch);
    if (!top.ch.length){ undoStack.pop(); lastSnapKey = null; dirty = isDirty(); }     // gõ rồi xoá đúng như cũ: không còn gì để lùi
  }
  docChanged();
}
function addStep(s){ undoStack.push(s); if (undoStack.length > UNDO_MAX) undoStack.shift(); }
function isDirty(){ return !cleanMap || docDiff(cleanMap, curMap()).length > 0; }
// Việc phải làm sau MỌI thay đổi của tài liệu, từ đâu cũng vậy (sửa, lùi, tiến, mở file): tab đang ẩn thành cũ, hẹn ghi nháp, các nút trên thanh đầu
function docChanged(){ markStale(); draftSoon(); docButtons(); }
function docButtons(){                               // Hoàn tác / Làm lại sáng khi còn bước; chấm trên nút Lưu = còn thay đổi chưa vào file
  $('bUndo').disabled = !undoStack.length; $('bRedo').disabled = !redoStack.length;
  $('bSave').classList.toggle('unsaved', dirty); $('bSave').title = dirty ? t(draftOff ? 'tipUnsaved' : 'tipUnsavedDraft') : '';
}

function undo(){ travel(undoStack, redoStack, -1); }
function redo(){ travel(redoStack, undoStack, 1); }
function travel(from, to, dir){
  if (abortRowDrag()) return;                        // đang kéo box dở: phím tắt = bỏ cú kéo, không lùi / tiến thêm bước nào
  if (!from.length){ msg(t(dir < 0 ? 'msgNoUndo' : 'msgNoRedo')); return; }
  var refocus = focusMark(), s = from[from.length - 1], before = curMap(), where = '';
  if (!dirty) cleanMap = before;
  try {
    if (s.other) s.other = docSwap(s.other);
    else {
      docPatch(s.ch, dir); docSnap = null; keepView();
      if (checkInvariants().length) throw new Error('invariants after ' + (dir < 0 ? 'undo' : 'redo'));
      dirty = isDirty(); where = elsewhere(s.ch);
    }
  } catch(e){ docReset(before); renderAll(); msg(t('msgUndoErr')); return; }
  from.pop(); to.push(s); lastSnapKey = null;
  docChanged(); renderAll(); refocus();
  msg(t(s.other ? (dir < 0 ? 'msgUndoneOpen' : 'msgRedoneOpen') : dir < 0 ? 'msgUndone' : 'msgRedone') + where);
}
// Cả tài liệu đang mở cùng những gì gắn với nó — để đổi chỗ với một tài liệu khác (mở file khi chưa lưu, rồi Ctrl+Z quay về)
function docNow(){
  draftFlush();                                      // chốt bản nháp của tài liệu này trước khi rời nó
  return { txt:JSON.stringify(serializeAll()), file:docFile, oldRules:oldRules, dirty:dirty, clean:cleanMap, draft:draftId };
}
function docSwap(d){
  var cur = docNow();
  applyState(JSON.parse(d.txt));
  docFile = d.file; oldRules = d.oldRules; dirty = d.dirty; cleanMap = d.clean; draftId = d.draft;
  return cur;
}
// Một tài liệu khác vừa được nạp (mở file, khôi phục nháp). prev = docNow() của tài liệu cũ, gọi TRƯỚC khi nạp. Tài liệu cũ chưa lưu thì được giữ
// làm một bước để Ctrl+Z quay về, các bước trước đó của nó cũng còn nguyên; đã lưu rồi thì lịch sử bắt đầu lại từ đầu.
function docOpened(prev, file, old){
  if (prev.dirty) addStep({ other:prev }); else undoStack.length = 0;
  redoStack.length = 0; lastSnapKey = null; cleanMap = null; draftId = null;
  docFile = file; oldRules = old; dirty = false;
}
// Phần vừa lùi / tiến nằm ở đâu — chỉ nói khi nó KHÔNG nằm trên màn hình đang mở, nếu không người dùng bấm mà không thấy gì đổi
function elsewhere(ch){
  var here = MOD === 'flow' ? curTab : MOD, names = new Set(), seen = false;
  ch.forEach(function(c){
    var at = c[0].split('/'), h = at[0].charAt(0), cell = h === 'R' || h === 'V';
    var tab = at[0] === 'roots' || at[0] === 'focus' ? 'org' : at[0] === 'vroots' || h === 'v' ? 'vline' : h === 'n' ? (pageOnly(c) ? 'doc' : 'org')
            : h === 'd' ? 'doc' : h === 'g' || h === 'f' ? 'flow' : 'rules';
    if ((tab === here || (here === 'doc' && tab === 'org')) && !(cell && at[1] !== curCig)) seen = true;
    else names.add(t({ org:'tabOrg', vline:'tabVline', rules:'tabRules', flow:'tabFlow', doc:'modDocH' }[tab]) + (cell ? ' (' + scenName(at[1]) + ')' : ''));
  });
  return seen ? '' : ' · ' + Array.from(names).slice(0, 2).join(', ');
}
function pageOnly(c){                                // box chỉ đổi phần trình bày: thấy ở module Trình bày, không thấy ở tab Sơ đồ
  var a = JSON.parse(c[1] || 'null'), b = JSON.parse(c[2] || 'null'), page = ['annot', 'desc', 'rowShift', 'hideLv', 'stack', 'hc'];
  return !!(a && b) && Object.keys(b).every(function(k){ return page.indexOf(k) >= 0 || JSON.stringify(a[k]) === JSON.stringify(b[k]); });
}
// Vẽ lại dựng ô nhập mới nên con trỏ rơi mất. Nhớ ô đang gõ (theo id; không có id thì theo hàng dữ liệu hoặc khung chứa + thứ tự ô) và vị trí
// con trỏ, trả về hàm đặt lại đúng như vậy (chữ ngắn đi thì đứng ở cuối chữ).
function focusMark(){
  var a = document.activeElement, all = 'input,select,textarea';
  if (!a || !a.matches || !a.matches(all)) return function(){};
  var row = a.id ? a : a.closest('tr[data-fcid],tr[data-gid]') || a.closest('[id]');
  if (!row) return function(){};
  var css = row.id ? '#' + row.id : row.dataset.fcid ? 'tr[data-fcid="' + row.dataset.fcid + '"]' : 'tr[data-gid="' + row.dataset.gid + '"]';
  var i = a.id ? -1 : [].indexOf.call(row.querySelectorAll(all), a), at = a.selectionStart;
  return function(){
    var r = document.querySelector(css), el = r && (i < 0 ? r : r.querySelectorAll(all)[i]);
    if (!el || el === document.activeElement) return;
    el.focus({ preventScroll:true });
    if (at != null) try{ el.setSelectionRange(at, at); }catch(_){/* ô số, ô chọn: không có vị trí con trỏ */}
  };
}
