/* [app] Kho dữ liệu: cửa duy nhất để đổi tài liệu, lịch sử Undo / Redo, và thay cả tài liệu.
   Một thao tác = mutate(…) quanh một hay vài lệnh của core/. Màn hình không gọi mutate: nó gọi thao tác trong app/org.js, app/flow.js… */
import { checkInvariants } from '../core/check.js';
import { setDoc } from '../core/doc.js';
import { readDoc, serializeAll } from '../core/file.js';
import { docDiff, docMap, docPatch, docReset, mergeChanges } from '../core/history.js';
import { LANG, t } from '../platform/lang.js';
import { draftFlush, draftSoon, draftWrite } from './drafts.js';
import { msg, port } from './ports.js';
import { keepView, markStale, session, V } from './state.js';
import { elsewhere } from './text.js';

// Mỗi bước: { ch:[[khoá, trước, sau], ...] } hoặc { other:<cả một tài liệu khác> } (mở file khi tài liệu cũ chưa lưu)
/** @type {UndoStep[]} */
export const undoStack = [];
/** @type {UndoStep[]} */
export const redoStack = [];
export const UNDO_MAX = 200;               // bước chỉ giữ phần đã đổi nên 200 bước vẫn nhẹ
const TYPE_GAP = 3000;                     // ngừng quá 3 giây rồi gõ tiếp vào cùng ô = một bước Undo mới
/** @type {{ lastSnapKey: string | null, lastSnapAt: number, cleanMap: Map<string, string> | null, docSnap: Map<string, string> | null }} */
export const H = {                         // phần còn lại của lịch sử: chỉ file này dùng (test đọc)
  lastSnapKey:null, lastSnapAt:0,        // ô đang gõ dở và lúc gõ gần nhất, để gộp cả lượt gõ thành một bước
  cleanMap:null,                         // docMap của bản đã lưu, chụp đúng lúc tài liệu rời khỏi nó; nhờ vậy lùi về đúng bản đã lưu thì hết "chưa lưu"
  docSnap:null                           // docMap sau lần đổi gần nhất, cũng là bảng "trước" của lần đổi tới (đỡ chụp lại); null = phải chụp mới
};
function curMap(){ return H.docSnap || (H.docSnap = docMap()); }

// CỬA DUY NHẤT cho mọi thay đổi dữ liệu, một transaction:
//   1. chụp bảng "trước"   2. chạy fn   3. kiểm tra bất biến   4. COMMIT: một bước lịch sử (gõ liên tục cùng một ô thì gộp: key), dirty, cờ tab cũ,
//   hẹn lưu nháp   5. vẽ lại (after, mặc định port.draw = cả phần đang mở; đang gõ thì truyền hàm chỉ vá đúng chỗ).
// Lỗi ở bước 2/3 -> khôi phục đúng trạng thái trước, lịch sử CHƯA bị đụng, toast, ném lỗi tiếp để console / test thấy. fn không đổi gì -> không
// ghi gì: một cú bấm không có tác dụng không thành một bước Undo. Lỗi trong after xảy ra SAU commit: không khôi phục. Trả về kết quả của fn.
/** @template T @param {string | null} key @param {() => T} fn @param {After} [after] @returns {T} */
export function mutate(key, fn, after){
  var before = curMap(), r, bad, ch;
  try { r = fn(); bad = checkInvariants(); if (bad.length) throw new Error('invariants: ' + bad.join('; ')); }
  catch(e){ restore(before); port.draw(); msg(t('msgMutateFail')); throw e; }
  keepView(); H.docSnap = docMap(); ch = docDiff(before, H.docSnap);
  if (ch.length) commit(key, ch, before);
  (after || port.draw)();
  return r;
}
// Việc app tự chỉnh, không phải người dùng sửa: không thành bước Undo, không tính là chưa lưu
/** @param {() => void} fn */
export function offRecord(fn){ fn(); H.docSnap = null; }
/** @param {Map<string, string>} map */
function restore(map){ docReset(map); H.docSnap = map; keepView(); }
/** @param {string | null} key @param {Change[]} ch @param {Map<string, string>} before */
function commit(key, ch, before){
  var now = Date.now(), top = undoStack[undoStack.length - 1], typing = top && top.ch && key !== null && key === H.lastSnapKey && now - H.lastSnapAt <= TYPE_GAP;
  if (!session.dirty) H.cleanMap = before;
  session.dirty = true; redoStack.length = 0; H.lastSnapKey = key; H.lastSnapAt = now;
  if (!typing) addStep({ ch:ch });
  else {
    top.ch = mergeChanges(top.ch, ch);
    if (!top.ch.length){ undoStack.pop(); H.lastSnapKey = null; session.dirty = isDirty(); }     // gõ rồi xoá đúng như cũ: không còn gì để lùi
  }
  docChanged();
}
/** @param {UndoStep} s */
function addStep(s){ undoStack.push(s); if (undoStack.length > UNDO_MAX) undoStack.shift(); }
function isDirty(){ return !H.cleanMap || docDiff(H.cleanMap, curMap()).length > 0; }
// Việc phải làm sau MỌI thay đổi của tài liệu, từ đâu cũng vậy (sửa, lùi, tiến, mở file): tab đang ẩn thành cũ, hẹn ghi nháp, các nút trên thanh đầu
export function docChanged(){ markStale(); draftSoon(); port.status(); }

export function undo(){ travel(undoStack, redoStack, -1); }
export function redo(){ travel(redoStack, undoStack, 1); }
/** @param {UndoStep[]} from @param {UndoStep[]} to @param {1 | -1} dir */
function travel(from, to, dir){
  if (!from.length){ msg(t(dir < 0 ? 'msgNoUndo' : 'msgNoRedo')); return; }
  var s = from[from.length - 1], before = curMap(), where = '';
  if (!session.dirty) H.cleanMap = before;
  try {
    if (s.other) s.other = docSwap(s.other);
    else {
      docPatch(s.ch, dir); H.docSnap = null; keepView();
      if (checkInvariants().length) throw new Error('invariants after ' + (dir < 0 ? 'undo' : 'redo'));
      session.dirty = isDirty(); where = elsewhere(s.ch);
    }
  } catch(e){ restore(before); port.draw(); msg(t('msgUndoErr')); return; }
  from.pop(); to.push(s); H.lastSnapKey = null;
  docChanged(); port.draw();
  msg(t(s.other ? (dir < 0 ? 'msgUndoneOpen' : 'msgRedoneOpen') : dir < 0 ? 'msgUndone' : 'msgRedone') + where);
}

/* ---------- thay cả tài liệu ---------- */
// Nạp nội dung một file hoặc bản nháp. d hỏng thì ném DataError và tài liệu đang mở còn nguyên. -> { dropped, old }, xem readDoc ở core/file.js
/** @param {any} d */
export function applyState(d){
  var r = readDoc(d, LANG);
  setDoc(r.doc); H.docSnap = null;
  V.sel = V.vsel = null; V.curCig = '';
  return { dropped:r.dropped, old:r.old };
}
// Cả tài liệu đang mở cùng những gì gắn với nó — để đổi chỗ với một tài liệu khác (mở file khi chưa lưu, rồi Ctrl+Z quay về)
export function docNow(){
  draftFlush();                                      // chốt bản nháp của tài liệu này trước khi rời nó
  return { txt:JSON.stringify(serializeAll()), file:session.file, oldRules:session.oldRules, dirty:session.dirty, clean:H.cleanMap, draft:session.draftId };
}
/** @param {DocCopy} d */
function docSwap(d){
  var cur = docNow();
  applyState(JSON.parse(d.txt));
  session.file = d.file; session.oldRules = d.oldRules; session.dirty = d.dirty; H.cleanMap = d.clean; session.draftId = d.draft;
  return cur;
}
// Một tài liệu khác vừa được nạp (mở file, khôi phục nháp). prev = docNow() của tài liệu cũ, gọi TRƯỚC khi nạp. Tài liệu cũ chưa lưu thì được giữ
// làm một bước để Ctrl+Z quay về, các bước trước đó của nó cũng còn nguyên; đã lưu rồi thì lịch sử bắt đầu lại từ đầu.
/** @param {DocCopy} prev @param {Session['file']} file @param {boolean} old */
export function docOpened(prev, file, old){
  if (prev.dirty) addStep({ other:prev }); else undoStack.length = 0;
  redoStack.length = 0; H.lastSnapKey = null; H.cleanMap = null; session.draftId = null;
  session.file = file; session.oldRules = old; session.dirty = false;
}
// Tài liệu vừa được ghi ra file: mốc mới, gõ tiếp cùng ô sau khi Lưu là một bước Undo riêng; bản nháp hết việc nên được xoá
export function docSaved(){ session.dirty = false; H.lastSnapKey = null; draftWrite(); port.status(); }
