/* [giao diện] Chữ trên những phần cố định của trang: nhãn viết sẵn trong index.html (data-i18n…), nhãn của các nút ẩn / hiện, và thanh đầu. */
import { LANG, t } from '../platform/lang.js';
import { drafts } from '../app/drafts.js';
import { session, V } from '../app/state.js';
import { redoStack, undoStack } from '../app/store.js';
import { colLabel } from '../app/text.js';
import { $ } from './dom.js';

// Tên câu viết trong index.html: có thật trong từ điển hay không thì `npm run check` soát
/** @param {Element} el @param {string} attr */
function key(el, attr){ return /** @type {TextKey} */ (el.getAttribute(attr)); }
// Gọi lúc khởi động và mỗi lần đổi ngôn ngữ
export function applyStatic(){
  document.querySelectorAll('[data-i18n]').forEach(function(el){ el.textContent = t(key(el, 'data-i18n')); });
  document.querySelectorAll('[data-i18n-html]').forEach(function(el){ el.innerHTML = t(key(el, 'data-i18n-html')); });
  /** @type {NodeListOf<AnyEl>} */ (document.querySelectorAll('[data-i18n-ph]')).forEach(function(el){ el.placeholder = t(key(el, 'data-i18n-ph')); });
  document.querySelectorAll('[data-i18n-title]').forEach(function(el){ el.title = t(key(el, 'data-i18n-title')); });
  document.querySelectorAll('[data-col]').forEach(function(el){ el.textContent = colLabel(el.getAttribute('data-col')); });
  document.title = t('docTitle');
  document.documentElement.lang = LANG;
  ['bLang', 'bLangLanding'].forEach(function(id){ var b = $(id); if (b) b.textContent = LANG === 'vi' ? 'English' : 'Tiếng Việt'; });   // header + góc landing
  refreshStateLabels(); docButtons();
}
// Nhãn phụ thuộc trạng thái — đọc state để đổi ngôn ngữ xong gọi lại là đúng
export function refreshStateLabels(){
  $('bTglChart').textContent  = V.chartHidden   ? t('lblShowChart')  : t('lblHideChart');
  $('bTglPanel').textContent  = V.panelHidden   ? t('lblShowPanel')  : t('lblHidePanel');
  $('bTglDPanel').textContent = V.dpanelHidden  ? t('lblShowPanel')  : t('lblHidePanel');
  $('bTgl').textContent       = V.tblCollapsed  ? t('lblTblExpand')  : t('lblTblCollapse');
  $('bTglInputs').textContent = V.inputsHidden  ? t('lblShowInputs') : t('lblHideInputs');
  $('bFlowView').textContent  = V.flowViewByFc  ? t('lblViewByFc')   : t('lblViewByGroup');
}
export function docButtons(){                               // Hoàn tác / Làm lại sáng khi còn bước; chấm trên nút Lưu = còn thay đổi chưa vào file
  $('bUndo').disabled = !undoStack.length; $('bRedo').disabled = !redoStack.length;
  $('bSave').classList.toggle('unsaved', session.dirty); $('bSave').title = session.dirty ? t(drafts.off ? 'tipUnsaved' : 'tipUnsavedDraft') : '';
}
