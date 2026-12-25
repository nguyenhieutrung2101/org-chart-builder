/* [app] Lưu, mở, khôi phục bản nháp, xuất và chép ra ngoài. */
import { approvalState, restGains, ruleIssues } from '../core/approval.js';
import { drawioXml } from '../core/drawio.js';
import { serializeAll } from '../core/file.js';
import { layout } from '../core/org.js';
import { SCHEMA_V } from '../core/schema.js';
import { t, tf } from '../platform/lang.js';
import { draftDrop, drafts, draftWrite } from './drafts.js';
import { msg, port } from './ports.js';
import { D, session, V } from './state.js';
import { applyState, docChanged, docNow, docOpened, docSaved } from './store.js';
import { errText, fcsTsv, flowTsv, groupsTsv, tsv } from './text.js';

/* ---------- lưu ---------- */
let saving = false;
// Chrome / Edge: hộp chọn nơi lưu của trình duyệt, nên biết chắc file đã ghi xong. Người dùng đóng hộp hoặc ghi lỗi -> tài liệu VẪN là chưa lưu.
// Trình duyệt khác: tải file xuống như trước. Trong lúc ghi mà tài liệu đổi tiếp thì cũng vẫn là chưa lưu. Lưu xong thì bản nháp được xoá.
export function saveJSON(){
  if (saving) return;
  var at = JSON.stringify(serializeAll()), txt = JSON.stringify(serializeAll(), null, 1);
  /** @param {string} text */
  function saved(text){
    if (JSON.stringify(serializeAll()) === at) docSaved();
    msg(text);
  }
  function download(){ port.download(session.file.name, txt, 'application/json'); saved(tf('msgSavedJson', { f: session.file.name })); }
  /** @type {Record<string, any>} */ var opt = { id:'orgbuilder', suggestedName:session.file.name, types:[{ description:'JSON', accept:{ 'application/json':['.json'] } }] };
  if (session.file.handle) opt.startIn = session.file.handle;
  var picked = port.pickSave(opt);
  if (!picked){ download(); return; }
  saving = true;
  return picked.then(function(h){
    return h.createWritable()
      .then(/** @param {any} w */ function(w){ return w.write(txt).then(function(){ return w.close(); }); })
      .then(function(){ session.file = { name:h.name, handle:h }; saved(tf('msgSavedTo', { f: h.name })); }, function(){ msg(t('msgSaveFail')); });
  }, function(e){
    if (e && e.name === 'AbortError') msg(t('msgSaveCancel'));
    else download();                                 // trình duyệt không cho mở hộp chọn (vd trang nằm trong iframe)
  }).then(function(){ saving = false; });
}

/* ---------- mở ---------- */
/** @param {File} file */
export function loadJSON(file){
  file.text().then(function(txt){
    var d;
    try { d = JSON.parse(txt); }
    catch(e){ msg(t('msgBadJson')); return; }
    var st, prev = docNow();
    try { st = applyState(d); }
    catch(e){ msg(tf('msgBadStructWhy', { why: errText(e) })); return; }
    docOpened(prev, { name:file.name || 'orgchart.json', handle:null }, st.old);
    docChanged(); port.draw();
    var note = st.dropped.length ? ' · ' + tf('msgDroppedRefs', { n: st.dropped.length }) : '';   // tham chiếu hỏng bị bỏ: nói ra, không im lặng
    var gains = st.old ? restGains(approvalState()).length : 0;
    if (gains) note += ' · ' + tf('msgRestGain', { n: gains });                                    // nghĩa mới của "Còn lại" làm có thêm người duyệt
    if (typeof d.v === 'number' && d.v > SCHEMA_V) msg(tf('msgNewerFile', { v: d.v, s: SCHEMA_V }) + note);
    else msg(t('msgOpened') + note);
  }).catch(function(){ msg(t('msgReadFail')); });
}
// Mở bản nháp vào tab này: vẫn là "chưa lưu", và là một bản nháp MỚI của tab này; bản cũ chỉ bị xoá sau khi bản mới đã ghi xong. false = không mở
/** @param {Draft} d */
export function draftRestore(d){
  if (session.dirty && !port.ask(t('cfmOpenDirty'))) return false;
  var prev = docNow();
  try { applyState(JSON.parse(d.txt)); }
  catch(e){ msg(tf('msgBadStructWhy', { why:errText(e) })); return false; }
  docOpened(prev, { name:d.name, handle:null }, d.old);
  session.dirty = true;
  draftWrite().then(function(){ if (!drafts.off) draftDrop(d.id); });
  drafts.list = []; docChanged();                           // còn bản khác thì lần mở app sau hỏi tiếp
  return true;
}

/* ---------- xuất, chép ---------- */
/** @param {string} txt @param {string} okMsg */
function copy(txt, okMsg){ port.copy(txt).then(function(){ msg(okMsg); }, function(){ msg(t('msgCopyBlocked')); }); }
export function copyTable(){
  var L = layout();
  if (!L.vis.size){ msg(t('msgNothingCopy')); return; }
  var hidden = D.nodes.size - L.vis.size;
  copy(tsv(), tf('msgCopiedView', { hidden: hidden ? tf('hiddenSuffix', { n: hidden }) : '' }));
}
export function copyGroups(){ if (!D.fcGroups.length){ msg(t('msgNothingCopy')); return; } copy(groupsTsv(), t('msgCopiedTbl')); }
export function copyFcs(){ if (!D.fcs.length){ msg(t('msgNothingCopy')); return; } copy(fcsTsv(), t('msgCopiedTbl')); }
export function copyFlowTable(){
  if (!D.fcs.length && !D.fcGroups.length){ msg(t('msgNothingCopy')); return; }
  var bad = ruleIssues(approvalState()).filter(function(x){ return x.bad; }).length;      // bảng còn chỗ thiếu người duyệt thì nói ngay lúc copy
  copy(flowTsv(), tf('msgCopiedFlow', { view: V.flowViewByFc ? t('viewByFcWord') : t('viewByGroupWord') }) + (bad ? ' · ' + tf('msgCopiedBad', { n: bad }) : ''));
}
export function exportDrawio(){
  var L = layout(), hidden = D.nodes.size - L.vis.size;
  if (!L.vis.size){ msg(t('msgNothingExport')); return; }
  port.download('orgchart.drawio', drawioXml(L), 'application/xml');
  msg(tf('msgDrawioSaved', { hidden: hidden ? tf('drawioHiddenSuffix', { n: hidden }) : '' }));
}
