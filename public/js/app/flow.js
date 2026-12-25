/* [app] Thao tác trên nhóm FC và Fund Center. after: vẽ lại phần nào (mặc định cả tab). */
import { restGains, ruleIssues } from '../core/approval.js';
import { parsePaste } from '../core/excel.js';
import { mergeFcRows, mergeGroupRows, newFc, newGroup, removeFc, removeGroup, setFc, setGroup } from '../core/flow.js';
import { t, tf } from '../platform/lang.js';
import { msg } from './ports.js';
import { session } from './state.js';
import { mutate } from './store.js';
import { errText, noteText } from './text.js';

/** @param {(id: string) => void} [after] */
export function addGroup(after){                             // after(id nhóm mới)
  /** @type {FcGroup} */ var g;
  mutate(null, function(){ g = newGroup(); }, after && function(){ after(g.id); });
}
/** @param {(id: string) => void} [after] */
export function addFc(after){
  /** @type {Fc} */ var f;
  mutate(null, function(){ f = newFc(); }, after && function(){ after(f.id); });
}
/** @param {string} id @param {After} [after] */
export function delGroup(id, after){ mutate(null, function(){ removeGroup(id); }, after); }
/** @param {string} id @param {After} [after] */
export function delFc(id, after){ mutate(null, function(){ removeFc(id); }, after); }
// Gõ mã / tên liền tay vào cùng một ô là một bước Undo; chọn trong danh sách, bấm nút thì mỗi lần một bước
/** @param {string} kind @param {string} id @param {string} field */
function key(kind, id, field){ return field === 'code' || field === 'name' ? kind + ':' + id + ':' + field : null; }
/** @template {keyof FcGroup} K @param {string} id @param {K} field @param {FcGroup[K]} v @param {After} [after] */
export function editGroup(id, field, v, after){ mutate(key('g', id, field), function(){ setGroup(id, field, v); }, after); }
/** @template {keyof Fc} K @param {string} id @param {K} field @param {Fc[K]} v @param {After} [after] */
export function editFc(id, field, v, after){ mutate(key('fc', id, field), function(){ setFc(id, field, v); }, after); }

/* ---------- dán từ Excel ----------
   header: true / false = người dùng đã nói dòng đầu có phải tiêu đề không; bỏ trống = tự đoán. Trả về các dòng cần xem lại (đã thành câu),
   null khi không nhập gì. Lỗi giữa chừng thì mutate trả lại như cũ, không còn nửa dữ liệu. */
/** @param {string} txt @param {boolean} [header] */
export function importGrpPaste(txt, header){
  return paste(txt, header, mergeGroupRows, function(st){ return tf('msgGrpImported', { n: st.added, u: st.updated }); });
}
/** @param {string} txt @param {boolean} [header] */
export function importPaste(txt, header){
  return paste(txt, header, mergeFcRows, function(st){
    return tf('msgImported', { n: st.added, u: st.updated }) + (st.moved ? tf('msgImportedMoved', { m: st.moved }) : '') + (st.groups ? tf('msgImportedGroups', { g: st.groups }) : '');
  });
}
/** @template {{ notes: PasteNote[] }} S @param {string} txt @param {boolean | undefined} header @param {(rows: string[][]) => S} merge @param {(st: S) => string} summary */
function paste(txt, header, merge, summary){
  /** @type {string[][]} */ var rows;
  try { rows = parsePaste(txt, header); } catch(e){ msg(errText(e)); return null; }          // ngoặc kép chưa đóng: báo dòng, không nhập gì
  if (!rows.length){ msg(t('msgNothingImport')); return null; }
  var st = mutate(null, function(){ return merge(rows); });
  msg(summary(st) + (st.notes.length ? ' · ' + tf('msgImportNotes', { n: st.notes.length }) : ''));
  return st.notes.map(noteText);
}

/* ---------- Kiểm tra luật ---------- */
/** @param {ApprovalState} S */
export function checkList(S){                        // ruleIssues + nhắc một lần cho file cũ: "Còn lại" giờ có thêm người duyệt
  var gains = session.oldRules ? restGains(S) : [];
  return ruleIssues(S).concat(gains.length ? { kind:'restGain', cells:gains } : []);
}
