/* [app] Bản nháp. Thay đổi chưa lưu vào file được chép vào IndexedDB của trình duyệt (chỉ nằm trên máy này), chậm nhất một giây sau khi sửa. Lưu
   file xong, hoặc lùi về đúng bản đã lưu, thì bản nháp được xoá. Mỗi tài liệu đang làm ở mỗi tab có bản nháp riêng nên nhiều tab không ghi đè
   nhau. Một khoá Web Locks mang tên bản nháp được giữ chừng nào tab còn mở: lần mở app sau nhờ đó biết bản nào đang có người làm, bản nào bị bỏ
   lại. Mở lại một bản nháp là một cách mở tài liệu: draftRestore ở app/files.js. */
import { serializeAll } from '../core/file.js';
import { canDraft, draftLock, draftStore, freeDraft, heldDrafts, holdDraft } from '../platform/draftdb.js';
import { t, tf } from '../platform/lang.js';
import { msg, port } from './ports.js';
import { D, session, V } from './state.js';

/** @type {{ off: boolean, timer: number | null, list: Draft[] }} */
export const drafts = {
  off: !canDraft,                                        // không ghi được nháp (trình duyệt chặn, hết chỗ): app vẫn chạy như không có tính năng này
  timer: null,                                           // lượt ghi đang hẹn
  list: []                                               // các bản bị bỏ lại đang hỏi trên thẻ #draftCard
};
const DRAFT_GAP = 1000, DRAFT_MAX = 10;                    // ghi nhiều nhất mỗi giây một lần · giữ 10 bản bị bỏ lại gần nhất

function draftFail(){                                    // hỏng thì tắt và nói một lần, không để người dùng tưởng là có nháp
  if (drafts.off) return;
  drafts.off = true; msg(t('msgNoDraft'));
}
export function draftSoon(){ if (!drafts.off && !drafts.timer) drafts.timer = setTimeout(draftWrite, DRAFT_GAP); }
export function draftFlush(){ return drafts.timer ? draftWrite() : Promise.resolve(); }   // ghi ngay phần đang hẹn: sắp ẩn / đóng trang, hoặc sắp chuyển sang tài liệu khác
export function draftWrite(){
  clearTimeout(drafts.timer); drafts.timer = null;
  if (drafts.off) return Promise.resolve();
  if (!session.dirty){ var gone = session.draftId; session.draftId = null; return gone ? draftDrop(gone) : Promise.resolve(); }
  if (!session.draftId) holdDraft(session.draftId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
  var rec = { id:session.draftId, at:Date.now(), name:session.file.name, old:session.oldRules, mod:V.mod, tab:V.tab, boxes:D.nodes.size, fcs:D.fcs.length, txt:JSON.stringify(serializeAll()) };
  return draftStore('readwrite', function(st){ return st.put(rec); }).catch(draftFail);
}
/** @param {string} id */
export function draftDrop(id){
  return draftStore('readwrite', function(st){ return st.delete(id); }).then(function(){ freeDraft(id); }, draftFail);
}
// Lúc mở app: những bản nháp mà không tab nào đang giữ -> drafts.list, để thẻ bản nháp hỏi
export function draftOffer(){
  if (drafts.off) return Promise.resolve();
  return Promise.all([draftStore('readonly', function(st){ return st.getAll(); }), heldDrafts()]).then(function(r){
    /** @type {Draft[]} */ var all = r[0];
    var left = all.filter(function(d){ return !r[1].has(draftLock(d.id)); }).sort(function(a, b){ return b.at - a.at; });
    left.slice(DRAFT_MAX).forEach(function(d){ draftDrop(d.id); });
    drafts.list = left.slice(0, DRAFT_MAX);
  }).catch(function(){ drafts.off = true; });               // trình duyệt chặn bộ nhớ: không có gì để hỏi
}
/** @param {Draft} d */
export function draftDiscard(d){                         // false = người dùng không đồng ý bỏ
  if (!port.ask(tf('cfmDraftDrop', { f:d.name }))) return false;
  draftDrop(d.id); drafts.list = drafts.list.filter(function(x){ return x.id !== d.id; });
  return true;
}
