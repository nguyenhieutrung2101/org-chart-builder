/* [app] Thiết lập của trang in, ghi chú trên trang, và ngôn ngữ. after: vẽ lại phần nào. */
import { newNote, removeNote, setNote, setPage } from '../core/page.js';
import { t, useLang } from '../platform/lang.js';
import { msg, port } from './ports.js';
import { D, session, V } from './state.js';
import { mutate, offRecord, undoStack } from './store.js';

// path: 'page', 'header', 'code.date', 'show.legend'… Đổi liền tay cùng một mục là một bước Undo; các ô "Hiện trên trang" tính chung một mục
export function docSet(path, v, after){ mutate('doc:' + path.replace(/^show\..*/, 'show'), function(){ setPage(path, v); }, after); }
export function addNote(after){ mutate(null, function(){ newNote(); }, after); }
export function editNote(i, field, v, after){ mutate('doc:note:' + i + ':' + field, function(){ setNote(i, field, v); }, after); }
export function delNote(i, after){ mutate(null, function(){ removeNote(i); }, after); }

export function setLang(l){
  // Tài liệu còn trắng: nhãn in trên trang đi theo ngôn ngữ app. Đã có dữ liệu: ngôn ngữ của trang là của tài liệu, đổi ở mục Trang
  var blank = !session.dirty && !undoStack.length && !D.nodes.size && !D.fcGroups.length && !D.fcs.length;
  useLang(l);
  if (blank) offRecord(function(){ setPage('lang', l); });
  port.lang(); port.draw();
  if (!blank && V.mod === 'doc' && D.doc.lang !== l) msg(t('msgDocLang'));
}
