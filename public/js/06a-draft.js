"use strict";
/* [7a] Tự lưu nháp và hỏi khôi phục — Org Builder. Các file js/ dùng chung state global, nạp theo thứ tự trong index.html. */
/* ============ [7a] BẢN NHÁP ============
   Thay đổi chưa lưu vào file được chép vào IndexedDB của trình duyệt (chỉ nằm trên máy này), chậm nhất một giây sau khi sửa. Lưu file xong, hoặc
   lùi về đúng bản đã lưu, thì bản nháp được xoá. Mỗi tài liệu đang làm ở mỗi tab có bản nháp riêng nên nhiều tab không ghi đè nhau. Một khoá
   Web Locks mang tên bản nháp được giữ chừng nào tab còn mở: lần mở app sau nhờ đó biết bản nào đang có người làm, bản nào bị bỏ lại. */
var draftId = null;                                      // bản nháp của tài liệu đang mở; null = chưa có
var draftOff = typeof indexedDB === 'undefined';         // không ghi được nháp (trình duyệt chặn, hết chỗ): app vẫn chạy như không có tính năng này
var draftTimer = null, draftHeld = {}, draftDb = null;   // hẹn ghi · khoá đang giữ (id -> hàm nhả) · kết nối IndexedDB (Promise)
var draftList = [];                                      // các bản bị bỏ lại đang hỏi trên thẻ #draftCard
var DRAFT_GAP = 1000, DRAFT_MAX = 10;                    // ghi nhiều nhất mỗi giây một lần · giữ 10 bản bị bỏ lại gần nhất

function draftStore(mode, fn){                           // chạy một yêu cầu trên kho nháp -> Promise kết quả
  if (!draftDb) draftDb = new Promise(function(ok, no){
    var r = indexedDB.open('orgbuilder', 1);
    r.onupgradeneeded = function(){ r.result.createObjectStore('drafts', { keyPath:'id' }); };
    r.onsuccess = function(){ r.result.onversionchange = function(){ r.result.close(); draftDb = null; }; ok(r.result); };
    r.onerror = function(){ no(r.error); };
  });
  return draftDb.then(function(db){ return new Promise(function(ok, no){
    var tx = db.transaction('drafts', mode), rq = fn(tx.objectStore('drafts'));
    tx.oncomplete = function(){ ok(rq.result); };
    tx.onerror = tx.onabort = function(){ no(tx.error); };
    if (mode === 'readwrite' && tx.commit) tx.commit();  // chốt ngay: trang có thể bị đóng ngay sau dòng này
  }); });
}
function draftFail(){                                    // hỏng thì tắt và nói một lần, không để người dùng tưởng là có nháp
  if (draftOff) return;
  draftOff = true; msg(t('msgNoDraft'));
}
function draftLock(id){ return 'orgbuilder-draft-' + id; }
function draftSoon(){ if (!draftOff && !draftTimer) draftTimer = setTimeout(draftWrite, DRAFT_GAP); }
function draftFlush(){ return draftTimer ? draftWrite() : Promise.resolve(); }   // ghi ngay phần đang hẹn: sắp ẩn / đóng trang, hoặc sắp chuyển sang tài liệu khác
function draftWrite(){
  clearTimeout(draftTimer); draftTimer = null;
  if (draftOff) return Promise.resolve();
  if (!dirty){ var gone = draftId; draftId = null; return gone ? draftDrop(gone) : Promise.resolve(); }
  if (!draftId) draftHold(draftId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
  var rec = { id:draftId, at:Date.now(), name:docFile.name, old:oldRules, mod:MOD, tab:curTab, boxes:nodes.size, fcs:fcs.length, txt:JSON.stringify(serializeAll()) };
  return draftStore('readwrite', function(st){ return st.put(rec); }).catch(draftFail);
}
function draftHold(id){
  if (navigator.locks) navigator.locks.request(draftLock(id), function(){ return new Promise(function(free){ draftHeld[id] = free; }); }).catch(function(){/* không có khoá: cùng lắm tab khác hỏi thừa một lần */});
}
function draftDrop(id){
  return draftStore('readwrite', function(st){ return st.delete(id); }).then(function(){ if (draftHeld[id]) draftHeld[id](); delete draftHeld[id]; }, draftFail);
}
// Lúc mở app: có bản nháp mà không tab nào đang giữ thì hỏi
function draftOffer(){
  if (draftOff) return Promise.resolve();
  return Promise.all([draftStore('readonly', function(st){ return st.getAll(); }), navigator.locks ? navigator.locks.query() : { held:[] }]).then(function(r){
    var held = new Set(r[1].held.map(function(l){ return l.name; }));
    var left = r[0].filter(function(d){ return !held.has(draftLock(d.id)); }).sort(function(a, b){ return b.at - a.at; });
    left.slice(DRAFT_MAX).forEach(function(d){ draftDrop(d.id); });
    draftList = left.slice(0, DRAFT_MAX);
    renderDrafts();
  }).catch(function(){ draftOff = true; });               // trình duyệt chặn bộ nhớ: không có gì để hỏi
}
function renderDrafts(){
  var card = $('draftCard'), host = $('draftRows');
  card.hidden = !draftList.length; host.innerHTML = '';
  draftList.forEach(function(d){
    var row = document.createElement('div'), txt = document.createElement('div'), nm = document.createElement('b'), inf = document.createElement('span');
    row.className = 'draftRow'; nm.textContent = d.name;
    inf.textContent = tf('draftInfo', { n:d.boxes, f:d.fcs, at:draftWhen(new Date(d.at)) });
    txt.appendChild(nm); txt.appendChild(inf); row.appendChild(txt);
    [['btnDraftBack', 'primary', function(){ draftRestore(d); }], ['btnDraftDrop', '', function(){ draftDiscard(d); }]].forEach(function(x){
      var b = document.createElement('button'); b.textContent = t(x[0]); b.className = x[1]; b.onclick = x[2]; row.appendChild(b);
    });
    host.appendChild(row);
  });
}
function draftWhen(d){                                   // "09:05 ngày 24/12" / "24 Dec, 09:05"
  var p = function(n){ return String(n).padStart(2, '0'); };
  return LANG === 'vi' ? p(d.getHours()) + ':' + p(d.getMinutes()) + ' ngày ' + p(d.getDate()) + '/' + p(d.getMonth() + 1)
       : d.toLocaleString('en-GB', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' });
}
// Mở bản nháp vào tab này: vẫn là "chưa lưu", và là một bản nháp MỚI của tab này; bản cũ chỉ bị xoá sau khi bản mới đã ghi xong.
function draftRestore(d){
  if (dirty && !confirm(t('cfmOpenDirty'))) return;
  var prev = docNow();
  try { applyState(JSON.parse(d.txt)); }
  catch(e){ msg(tf('msgBadStructWhy', { why:e.message })); return; }
  docOpened(prev, { name:d.name, handle:null }, d.old);
  dirty = true;
  draftWrite().then(function(){ if (!draftOff) draftDrop(d.id); });
  draftList = []; renderDrafts(); docChanged();           // còn bản khác thì lần mở app sau hỏi tiếp
  if (MOD === 'landing'){ closeModal(); curTab = d.tab || curTab; showModule(d.mod === 'doc' ? 'doc' : 'flow'); } else renderAll();
  msg(tf('msgDraftBack', { f:d.name }));
}
function draftDiscard(d){
  if (!confirm(tf('cfmDraftDrop', { f:d.name }))) return;
  draftDrop(d.id); draftList = draftList.filter(function(x){ return x !== d; }); renderDrafts();
}
