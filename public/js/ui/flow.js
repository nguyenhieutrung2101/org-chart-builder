/* [giao diện] Tab Luồng duyệt, phần nhập liệu: bảng Nhóm FC, bảng Fund Center, và dán từ Excel. Bảng kết quả ở ui/result.js.
   renderFlow dựng lại cả tab (đổi tab, Undo, mở file). Thao tác lẻ trong tab chỉ cập nhật đúng chỗ của nó. */
import { starredNodes } from '../core/doc.js';
import { isHeaderRow, normKey } from '../core/excel.js';
import { t, tf } from '../platform/lang.js';
import { copyFcs, copyGroups } from '../app/files.js';
import { addFc, addGroup, delFc, delGroup, editFc, editGroup, importGrpPaste, importPaste } from '../app/flow.js';
import { D, V } from '../app/state.js';
import { dispName, groupLabel } from '../app/text.js';
import { $, markHit } from './dom.js';
import { refreshStateLabels } from './labels.js';
import { addScreen } from './nav.js';
import { refreshFlowResultSoon, renderFlowResult } from './result.js';
import { winTable } from './wintable.js';

/* ---------- ô của hai bảng nhập ---------- */
// Hàng của hai bảng nhập: mỗi ô một phần tử
/** @param {HTMLElement} tr @param {string} tag @returns {AnyEl} */
function cellOf(tr, tag){ return tr.appendChild(document.createElement('td')).appendChild(/** @type {AnyEl} */ (document.createElement(tag))); }
/** @param {HTMLElement} tr @param {string} ph @param {(id: string, field: any, v: string, after: After) => void} edit @param {string} id @param {string} field @param {After} after */
function inputOf(tr, ph, edit, id, field, after){             // ô gõ gắn với một trường của dòng; edit: editGroup | editFc
  var i = cellOf(tr, 'input'); i.placeholder = ph;
  i.oninput = function(){ edit(id, field, i.value, after); };
  return i;
}
/** @param {HTMLElement} tr @param {string} tip @param {() => void} go */
function delOf(tr, tip, go){ var b = cellOf(tr, 'button'); b.className = 'danger'; b.textContent = '✕'; b.title = tip; b.onclick = go; }
/** @param {AnyEl} inp @param {string} v */
function setVal(inp, v){ v = v || ''; if (inp.value !== v) inp.value = v; }          // ghi lại chữ cũ làm con trỏ nhảy về cuối ô
/** @param {AnyEl} sel @param {string[][]} list @param {string} value */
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
/** @param {AnyEl} sel @param {string | null} groupId @param {boolean} full */
function fillGroupSelect(sel, groupId, full){
  setOptions(sel, [['', t('optNoGroup')]].concat(D.fcGroups.filter(function(g){ return full || g.id === groupId; })
    .map(function(g){ return [g.id, groupLabel(g)]; })), groupId || '');
}
/** @param {AnyEl} sel @param {Frozen<FcGroup>} g @param {boolean} full */
function fillBmoSelect(sel, g, full){
  var list = full ? starredNodes() : [], cur = D.nodes.get(g.cbqlns);
  if (cur && list.indexOf(cur) < 0) list.push(cur);
  setOptions(sel, [['', t('optNoCbqlns')]].concat(list.map(function(n){
    return [n.id, (n.star ? '★ ' : t('optStarRemoved')) + dispName(n) + (n.person ? ' — ' + n.person : '')];
  })), g.cbqlns || '');
}
/** @param {AnyEl} sel @param {(full: boolean) => void} fill */
function lazySelect(sel, fill){                 // fill(full)
  sel.onmousedown = sel.onfocus = function(){ fill(true); };
  sel.onblur = function(){ fill(false); };
}
// Sửa mã / tên nhóm -> vá NHÃN trong những ô chọn của bảng FC đang chứa nhóm đó
/** @param {Frozen<FcGroup>} g */
export function patchGroupOptionLabels(g){
  document.querySelectorAll('#fcTbody select option[value="' + g.id + '"]').forEach(function(o){
    o.textContent = groupLabel(g);
  });
}

/* ---------- nhóm FC ---------- */
// Một nhóm = một hàng bảng, cùng ngôn ngữ thiết kế với bảng Fund Center
/** @param {Frozen<FcGroup>} g */
function groupRow(g){
  var tr = /** @type {Row} */ (document.createElement('tr')); tr.dataset.gid = g.id;
  function patch(){ patchGroupOptionLabels(g); refreshFlowResultSoon(); }
  var code = inputOf(tr, t('phFcg'), editGroup, g.id, 'code', patch), name = inputOf(tr, t('phGrpName'), editGroup, g.id, 'name', patch);
  var bmo = cellOf(tr, 'select');
  lazySelect(bmo, function(full){ fillBmoSelect(bmo, g, full); });
  bmo.onchange = function(){ editGroup(g.id, 'cbqlns', bmo.value || null, renderFlowResult); };
  var cnt = cellOf(tr, 'span'); cnt.className = 'gcnt'; cnt.id = 'gcnt_' + g.id;
  // Toggle trình bày bảng kết quả: 1 dòng chung cho mọi CIG, hay tách dòng theo từng CIG
  var cig = cellOf(tr, 'button'); cig.title = t('tipGrpCig');
  cig.onclick = function(){ editGroup(g.id, 'byCig', !g.byCig, function(){ tr._sync(); renderFlowResult(); }); };
  delOf(tr, t('tipDelGroup'), function(){ dropGroup(g); });
  tr._sync = function(){
    setVal(code, g.code); setVal(name, g.name);
    fillBmoSelect(bmo, g, bmo === document.activeElement);
    cnt.textContent = (fcCount[g.id] || 0) + ' FC';
    cig.className = 'cigTgl' + (g.byCig ? ' on' : ''); cig.textContent = t(g.byCig ? 'grpCigSplit' : 'grpCigAll');
  };
  return tr;
}
export function renderGroups(){                        // theo ô lọc; dòng nào không đổi thì giữ nguyên
  var qy = normKey($('grpFilter').value), empty = $('grpEmpty');
  if (empty) empty.remove();
  grpWin.set(D.fcGroups.filter(function(g){ return !qy || normKey(g.code + ' ' + g.name).indexOf(qy) >= 0; }));
  if (!D.fcGroups.length) $('grpTbody').innerHTML = '<tr id="grpEmpty"><td colspan="6" class="dash">' + t('grpEmpty') + '</td></tr>';
}
/** @param {Frozen<FcGroup>} g */
function dropGroup(g){
  delGroup(g.id, function(){
    if (D.fcGroups.length) grpWin.drop(g); else renderGroups();
    fcWin.drop(null);                                                          // các dòng FC của nhóm này vẫn đó, dropdown về "chưa gán"
    updateGroupCounts(); renderFlowResult();
  });
}
/** @type {Record<string, number>} */
let fcCount = {};                               // id nhóm -> số FC, cho cả những dòng nhóm chưa dựng
function updateGroupCounts(){
  fcCount = {};
  D.fcs.forEach(function(f){ if (f.groupId) fcCount[f.groupId] = (fcCount[f.groupId] || 0) + 1; });
  D.fcGroups.forEach(function(g){ var s = $('gcnt_' + g.id); if (s) s.textContent = (fcCount[g.id] || 0) + ' FC'; });
  $('grpCount').textContent = '(' + D.fcGroups.length + ')';
  $('fcCount').textContent = '(' + D.fcs.length + ')';
}

/* ---------- Fund Center ---------- */
/** @param {Frozen<Fc>} f */
function fcRow(f){
  var tr = /** @type {Row} */ (document.createElement('tr')); tr.dataset.fcid = f.id;
  var code = inputOf(tr, t('phCode'), editFc, f.id, 'code', refreshFlowResultSoon), name = inputOf(tr, t('phName'), editFc, f.id, 'name', refreshFlowResultSoon);
  var grp = cellOf(tr, 'select');
  lazySelect(grp, function(full){ fillGroupSelect(grp, f.groupId, full); });
  grp.onchange = function(){ editFc(f.id, 'groupId', grp.value || null, function(){ updateGroupCounts(); renderFlowResult(); }); };
  delOf(tr, t('tipDelFc'), function(){ dropFc(f); });
  tr._sync = function(){ setVal(code, f.code); setVal(name, f.name); fillGroupSelect(grp, f.groupId, grp === document.activeElement); };
  return tr;
}
export function renderFcs(){                           // theo ô lọc: mã, tên FC, mã và tên nhóm
  var qy = normKey($('fcFilter').value), grp = new Map(D.fcGroups.map(function(g){ return [g.id, g.code + ' ' + g.name]; }));
  fcWin.set(D.fcs.filter(function(f){ return !qy || normKey(f.code + ' ' + f.name + ' ' + (grp.get(f.groupId) || '')).indexOf(qy) >= 0; }));
}
/** @param {Frozen<Fc>} f */
function dropFc(f){ delFc(f.id, function(){ fcWin.drop(f); updateGroupCounts(); renderFlowResult(); }); }

/* ---------- vẽ cả tab, đưa mắt tới một dòng ---------- */
/** @param {boolean} [opened] */
export function renderFlow(opened){ renderGroups(); renderFcs(); updateGroupCounts(); renderFlowResult(opened); }
// Đưa mắt tới một dòng của bảng nhóm / FC (vừa thêm, hoặc được nhắc ở bảng Kiểm tra luật): bỏ lọc nếu đang lọc, cuộn tới, đặt con trỏ vào ô đầu
/** @param {'grp' | 'fc'} kind @param {string} id */
function revealRow(kind, id){                     // kind: 'grp' | 'fc'
  var f = $(kind + 'Filter'), fc = kind === 'fc';
  if (f.value){ f.value = ''; (fc ? renderFcs : renderGroups)(); }
  var tr = (fc ? fcWin : grpWin).row(id);
  if (tr){ tr.querySelector('input').focus({ preventScroll:true }); tr.scrollIntoView({ block:'nearest' }); }
  return tr;
}
/** @param {'grp' | 'fc'} kind @param {string} id */
export function gotoRow(kind, id){
  if (V.inputsHidden) $('bTglInputs').click();
  markHit(revealRow(kind, id));
}

/* ---------- dán từ Excel ----------
   Hai hộp dán giống nhau, chỉ khác bảng nhận: sfx '' = Fund Center, 'Grp' = nhóm. */
/** @param {string} sfx @param {(txt: string, header?: boolean) => string[] | null} run */
function wirePaste(sfx, run){
  var ta = $('pasteTa' + sfx), box = $('pasteBox' + sfx), hdr = $('pasteHdr' + sfx), notes = $('pasteNotes' + sfx);
  $('bPaste' + sfx).onclick = function(){
    box.style.display = (box.style.display === 'none' || !box.style.display) ? 'block' : 'none';
    notes.hidden = true;
  };
  // "Dòng đầu là tiêu đề": app đoán theo ô đầu và hiện kết quả đoán; người dùng sửa tay thì lấy lựa chọn đó
  ta.oninput = function(){
    var first = String(ta.value || '').split(/\r?\n/).filter(function(l){ return l.trim(); })[0] || '';
    hdr.checked = isHeaderRow(first); hdr.dataset.touched = '';
  };
  hdr.onclick = function(){ hdr.dataset.touched = '1'; };
  $('bPaste' + sfx + 'Go').onclick = function(){
    var left = run(ta.value, hdr.dataset.touched ? hdr.checked : undefined);
    if (!left) return;                                                         // không nhập được gì: hộp dán giữ nguyên để sửa
    // Có dòng cần xem lại thì hộp dán giữ mở và liệt kê ĐỦ (một lượt dán lớn không rà được bằng thông báo ngắn)
    ta.value = '';
    notes.textContent = left.length ? tf('impReviewH', { n: left.length }) + '\n' + left.join('\n') : '';
    notes.hidden = !left.length; box.style.display = left.length ? 'block' : 'none';
  };
  $('bPaste' + sfx + 'Cancel').onclick = function(){ ta.value = ''; box.style.display = 'none'; };
}

/* Hai bảng dài (ui/wintable.js) */
/** @type {WinTable<Frozen<FcGroup>>} */
let grpWin;
/** @type {WinTable<Frozen<Fc>>} */
let fcWin;
export function initFlow(){
  addScreen('flow', { draw:renderFlow, goTo:gotoRow });
  grpWin = winTable('grpTbody', { attr:'gid', cols:6, row:groupRow });
  fcWin = winTable('fcTbody', { attr:'fcid', cols:4, row:fcRow });
  $('grpFilter').oninput = renderGroups;
  $('fcFilter').oninput  = renderFcs;
  $('bAddGrp').onclick   = function(){ addGroup(function(id){ renderGroups(); updateGroupCounts(); renderFlowResult(); revealRow('grp', id); }); };
  $('bAddFc').onclick    = function(){ addFc(function(id){ renderFcs(); updateGroupCounts(); renderFlowResult(); revealRow('fc', id); }); };
  $('bCopyGrp').onclick  = copyGroups;
  $('bCopyFc').onclick   = copyFcs;
  wirePaste('Grp', importGrpPaste);
  wirePaste('', importPaste);
  $('bTglInputs').onclick = function(){          // ẩn cả khu nhập liệu, chỉ còn bảng luồng duyệt
    V.inputsHidden = !V.inputsHidden;
    $('flowInputs').style.display = V.inputsHidden ? 'none' : '';
    refreshStateLabels();
  };
}
