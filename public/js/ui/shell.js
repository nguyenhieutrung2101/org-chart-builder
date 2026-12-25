/* [giao diện] Phần chung của mọi module: Lưu, Mở, Hoàn tác, Làm lại, đổi ngôn ngữ, phím tắt, và những việc phải làm trước khi trang đóng. */
import { LANG, t } from '../platform/lang.js';
import { draftFlush } from '../app/drafts.js';
import { loadJSON, saveJSON } from '../app/files.js';
import { setLang } from '../app/page.js';
import { port } from '../app/ports.js';
import { session } from '../app/state.js';
import { redo, undo } from '../app/store.js';
import { $ } from './dom.js';
import { abortRowDrag } from './pagedrag.js';

/* ---------- Hoàn tác, Làm lại ---------- */
// Vẽ lại dựng ô nhập mới nên con trỏ rơi mất. Nhớ ô đang gõ (theo id; không có id thì theo hàng dữ liệu hoặc khung chứa + thứ tự ô) và vị trí
// con trỏ, trả về hàm đặt lại đúng như vậy (chữ ngắn đi thì đứng ở cuối chữ).
function focusMark(){
  var a = /** @type {HTMLInputElement} */ (document.activeElement), all = 'input,select,textarea';
  if (!a || !a.matches || !a.matches(all)) return function(){};
  var row = a.id ? a : a.closest('tr[data-fcid],tr[data-gid]') || a.closest('[id]');
  if (!row) return function(){};
  var css = row.id ? '#' + row.id : row.dataset.fcid ? 'tr[data-fcid="' + row.dataset.fcid + '"]' : 'tr[data-gid="' + row.dataset.gid + '"]';
  var i = a.id ? -1 : Array.from(row.querySelectorAll(all)).indexOf(a), at = a.selectionStart;
  return function(){
    var r = document.querySelector(css), el = /** @type {HTMLInputElement} */ (r && (i < 0 ? r : r.querySelectorAll(all)[i]));
    if (!el || el === document.activeElement) return;
    el.focus({ preventScroll:true });
    if (at != null) try{ el.setSelectionRange(at, at); }catch(_){/* ô số, ô chọn: không có vị trí con trỏ */}
  };
}
// Đang kéo box dở thì phím tắt = bỏ cú kéo, không lùi / tiến thêm bước nào
/** @param {() => void} go */
function step(go){
  if (abortRowDrag()) return;
  var refocus = focusMark();
  go(); refocus();
}

export function initShell(){
  $('bUndo').onclick = function(){ step(undo); };
  $('bRedo').onclick = function(){ step(redo); };
  // Ctrl+Z lùi, Ctrl+Y hoặc Ctrl+Shift+Z tiến (Mac: ⌘). Ô dán Excel và ô lọc (data-own-undo) có chữ không thuộc tài liệu -> để trình duyệt tự undo.
  document.addEventListener('keydown', function(e){
    var k = String(e.key).toLowerCase(), back = k === 'z' && !e.shiftKey, fwd = k === 'y' || (k === 'z' && e.shiftKey);
    if (!(e.ctrlKey || e.metaKey) || e.altKey || !(back || fwd) || (e.target.hasAttribute && e.target.hasAttribute('data-own-undo'))) return;
    e.preventDefault(); step(back ? undo : redo);
  });

  $('bSave').onclick   = saveJSON;
  $('bOpen').onclick   = function(){ $('fileIn').click(); };
  $('fileIn').onchange = function(e){
    var inp = /** @type {HTMLInputElement} */ (e.target), f = inp.files[0]; inp.value = '';
    if (f && (!session.dirty || port.ask(t('cfmOpenDirty')))) loadJSON(f);
  };
  $('bLang').onclick = $('bLangLanding').onclick = function(){ setLang(LANG === 'vi' ? 'en' : 'vi'); };

  window.onbeforeunload = function(){ if (session.dirty) draftFlush(); return session.dirty ? true : null; };
  document.addEventListener('visibilitychange', function(){ if (document.hidden) draftFlush(); });
}
