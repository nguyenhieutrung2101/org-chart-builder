/* [giao diện] Module Trình bày sơ đồ: panel Box (box đang chọn), panel Trang (khổ giấy, tiêu đề, logo, ghi chú…), và việc chọn box trên trang. */
import { xesc } from '../core/drawio.js';
import { hcOf } from '../core/org.js';
import { LEVELS, LMAX, rnum } from '../core/schema.js';
import { t, tf } from '../platform/lang.js';
import { addChild, addRoot, addSib, delNode, editNode, moveSib, setRowShift, setT } from '../app/org.js';
import { addNote, delNote, docSet, editNote } from '../app/page.js';
import { msg } from '../app/ports.js';
import { animNextBox, D, V } from '../app/state.js';
import { $, upperOnBlur, wireCollapse } from './dom.js';
import { refreshStateLabels } from './labels.js';
import { docLogo, LOGO_MAX } from './logo.js';
import { addScreen } from './nav.js';
import { dZoomFit, renderDoc, renderDocNote } from './page.js';

/* ---------- panel Box ---------- */
export function renderDPanel(){
  var p = $('dBoxBody'), id = V.sel;
  if (!id || !D.nodes.has(id)){ p.innerHTML = '<div class="hint">' + t('docEmptyHint') + '</div>'; return; }
  var n = D.nodes.get(id), leaf = !n.children.length;
  var minR = n.parent ? rnum(D.nodes.get(n.parent).t) : 0, opts = '';
  for (var i = minR; i <= LMAX; i++) opts += '<option>' + LEVELS[i] + '</option>';
  var keys = D.doc.notes.map(function(x){ return x.key; }).filter(Boolean);
  var aOpts = '<option value="">' + t('annotNone') + '</option>' + keys.map(function(k){ return '<option value="' + xesc(k) + '">' + xesc(k) + '</option>'; }).join('');
  if (n.annot && keys.indexOf(n.annot) < 0) aOpts += '<option value="' + xesc(n.annot) + '">' + xesc(n.annot) + ' ' + t('annotUndefined') + '</option>';
  p.innerHTML =
      '<label>' + t('lblDept') + '</label><input id="dfD" autocomplete="off">'
    + '<label>' + t('lblTitle') + '</label><input id="dfC" autocomplete="off">'
    + '<div class="ck"><input type="checkbox" id="dfLv"><label for="dfLv" style="margin:0">' + t('ckShowLv') + '</label></div>'
    + '<label>' + t('lblPerson') + '</label><textarea id="dfP" rows="2" placeholder="' + t('phPersonLines') + '"></textarea>'
    + '<div class="row2"><div><label>' + t('lblLevel') + '</label><select id="dfT">' + opts + '</select></div>'
    + '<div><label>' + t('lblHc') + '</label><input id="dfHc" type="number" min="0" step="1" autocomplete="off"' + (leaf ? '' : ' disabled') + '></div></div>'
    + '<div class="hint">' + (leaf ? t('hcLeafNote') : t('hcAutoNote')) + '</div>'
    + '<label>' + t('lblAnnot') + '</label><select id="dfA">' + aOpts + '</select>'
    + (n.parent ? '<div class="ck"><input type="checkbox" id="dfStack"><label for="dfStack" style="margin:0">' + t('ckStack') + '</label></div><div class="hint">' + t('stackHint') + '</div>' : '')
    + '<div class="row"><button id="dbUp"' + (n.rowShift ? '' : ' disabled') + '>' + t('btnRowUp') + '</button><button id="dbDown">' + t('btnRowDown') + '</button></div>'
    + '<div class="hint">' + t('rowHint') + '</div>'
    + '<label>' + t('lblDesc') + '</label><textarea id="dfDesc" rows="5"></textarea>'
    + '<div class="hint">' + t('descHint') + '</div>'
    + '<div class="row"><button id="dbChild" class="primary">' + t('btnChild') + '</button><button id="dbSib">' + t('btnSib') + '</button></div>'
    + '<div class="row"><button id="dbL">◀</button><button id="dbR">▶</button><button id="dbDel" class="danger">' + t('btnDel') + '</button></div>';
  var fD = $('dfD'); fD.value = n.dept;
  fD.oninput = function(){ editNode(id, 'dept', fD.value, renderDoc); };
  upperOnBlur(fD);
  var fC = $('dfC'); fC.value = n.title;
  fC.oninput = function(){ editNode(id, 'title', fC.value, renderDoc); };
  var fLv = $('dfLv'); fLv.checked = !n.hideLv;
  fLv.onchange = function(){ editNode(id, 'hideLv', !fLv.checked, renderDoc); };
  var fP = $('dfP'); fP.value = n.person;
  fP.oninput = function(){ editNode(id, 'person', fP.value, renderDoc); };
  var sT = $('dfT'); sT.value = n.t;
  sT.onchange = function(){ setT(id, sT.value); };
  var fHc = $('dfHc'); fHc.value = leaf ? (n.hc == null ? '' : n.hc) : hcOf(id);
  fHc.oninput = function(){ editNode(id, 'hc', fHc.value, renderDoc); };
  var fA = $('dfA'); fA.value = n.annot || '';
  fA.onchange = function(){ editNode(id, 'annot', fA.value, renderDoc); };
  var fS = $('dfStack');
  if (fS){ fS.checked = !!n.stack; fS.onchange = function(){ editNode(id, 'stack', fS.checked, renderDoc); }; }
  var fDesc = $('dfDesc'); fDesc.value = n.desc || '';
  fDesc.oninput = function(){ editNode(id, 'desc', fDesc.value, renderDoc); };
  $('dbUp').onclick    = function(){ setRowShift(id, (n.rowShift || 0) - 1, drawBoxAndPage); };
  $('dbDown').onclick  = function(){ setRowShift(id, (n.rowShift || 0) + 1, drawBoxAndPage); };
  $('dbChild').onclick = function(){ addChild(id); };
  $('dbSib').onclick   = function(){ addSib(id); };
  $('dbL').onclick     = function(){ moveSib(id, -1); };
  $('dbR').onclick     = function(){ moveSib(id, 1); };
  $('dbDel').onclick   = function(){ delNode(id); };
}

/* ---------- panel Trang ---------- */
export function renderDPage(){
  var p = $('dPageBody');
  /** @param {string} id @param {string[][]} opts @param {string} val */
  function sel1(id, opts, val){
    return '<select id="' + id + '">' + opts.map(function(o){ return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
  }
  /** @type {[keyof PageSetup['code'], TextKey][]} */ var codeFields = [['code', 'dcCode'], ['date', 'dcDate'], ['author', 'dcAuthor'], ['reviewer', 'dcReviewer'], ['approver', 'dcApprover']];
  /** @type {[keyof PageSetup['show'], TextKey][]} */ var shows = [['legend', 'ckLegend'], ['code', 'ckCode'], ['notes', 'ckNotes'], ['hc', 'ckHc'], ['desc', 'ckDesc'], ['fit', 'ckFit']];
  p.innerHTML =
      '<div class="row2"><div><label>' + t('lblPage') + '</label>' + sel1('dpPage', [['A4', 'A4'], ['A3', 'A3'], ['A2', 'A2']], D.doc.page) + '</div>'
    + '<div><label>' + t('lblOrient') + '</label>' + sel1('dpOrient', [['L', t('orientL')], ['P', t('orientP')]], D.doc.orient) + '</div></div>'
    + '<div class="ck"><input type="checkbox" id="dpAutoH"><label for="dpAutoH" style="margin:0">' + t('ckAutoH') + '</label></div>'
    + '<div id="dpWarn" class="hint warn" hidden></div>'
    + '<div class="row2"><div><label>' + t('lblFont') + '</label>' + sel1('dpFont', [['app', t('fontApp')], ['arial', 'Arial'], ['times', 'Times New Roman']], D.doc.font) + '</div>'
    + '<div><label>' + t('lblScheme') + '</label>' + sel1('dpScheme', [['classic', t('schemeClassic')], ['pastel', t('schemePastel')]], D.doc.scheme) + '</div></div>'
    + (D.doc.font === 'app' ? '' : '<div class="hint" style="margin-top:4px">' + t('fontHint') + '</div>')
    + '<label>' + t('lblDocLang') + '</label>' + sel1('dpLang', [['vi', 'Tiếng Việt'], ['en', 'English']], D.doc.lang)
    + '<label>' + t('lblHeader') + '</label><input id="dpHeader" autocomplete="off" placeholder="' + t('phHeader') + '">'
    + '<label>' + t('lblLogo') + '</label><textarea id="dpLogo" rows="3" spellcheck="false" placeholder="' + xesc(t('phLogo')) + '"></textarea>'
    + (D.doc.logo && !docLogo(D.doc.logo) ? '<div class="hint warn">' + t('logoBadSaved') + '</div>' : '')
    + '<div class="hint">' + t('logoHint') + '</div>'
    + '<label>' + t('docCodeH') + '</label>'
    + codeFields.map(function(f){ return '<input id="dpc_' + f[0] + '" autocomplete="off" placeholder="' + t(f[1]) + '" style="margin-bottom:5px">'; }).join('')
    + '<label>' + t('notesH') + '</label><div id="dpNotes"></div>'
    + '<div class="row" style="margin-top:6px"><button id="dpAddNote">' + t('btnAddNote') + '</button></div>'
    + '<label>' + t('showH') + '</label>'
    + shows.map(function(s){ return '<div class="ck"><input type="checkbox" id="dps_' + s[0] + '"><label for="dps_' + s[0] + '" style="margin:0">' + t(s[1]) + '</label></div>'; }).join('');
  $('dpPage').onchange   = function(){ docSet('page',   $('dpPage').value, renderDoc); };
  $('dpOrient').onchange = function(){ docSet('orient', $('dpOrient').value, renderDoc); };
  $('dpFont').onchange   = function(){ docSet('font',   $('dpFont').value, renderDoc); };
  $('dpScheme').onchange = function(){ docSet('scheme', $('dpScheme').value, renderDoc); };
  $('dpLang').onchange   = function(){ docSet('lang',   $('dpLang').value, renderDoc); };
  var ah = $('dpAutoH'); ah.checked = !!D.doc.autoH;
  ah.onchange = function(){ docSet('autoH', ah.checked, renderDoc); };
  var lg = $('dpLogo'); lg.value = D.doc.logo;
  lg.oninput = function(){                                  // dán vào là hiện ngay, không cần rời ô
    var v = lg.value.trim();
    if (v.length > LOGO_MAX){ msg(tf('logoBig', { n:v.length.toLocaleString(), max:LOGO_MAX.toLocaleString() })); return; }
    if (v && !docLogo(v)){ msg(t('logoBad')); return; }
    docSet('logo', v, renderDoc);
  };
  var h = $('dpHeader'); h.value = D.doc.header;
  h.oninput = function(){ docSet('header', h.value, renderDoc); };
  codeFields.forEach(function(f){
    var el = $('dpc_' + f[0]); el.value = D.doc.code[f[0]];
    el.oninput = function(){ docSet('code.' + f[0], el.value, renderDoc); };
  });
  shows.forEach(function(s){
    var ck = $('dps_' + s[0]); ck.checked = !!D.doc.show[s[0]];
    ck.onchange = function(){ docSet('show.' + s[0], ck.checked, renderDoc); };
  });
  renderDNotes(); renderDocNote();
  $('dpAddNote').onclick = function(){
    addNote(drawNotes);
    var last = document.querySelector('#dpNotes .noteRow:last-child input.txt'); if (last) last.focus();
  };
}
// Sửa key/xóa ghi chú -> dropdown "Ghi chú" của panel Box cũng phải cập nhật
function renderDNotes(){
  var host = $('dpNotes'); host.innerHTML = '';
  D.doc.notes.forEach(function(nt, i){
    var row = document.createElement('div'); row.className = 'noteRow';
    var k = document.createElement('input'); k.className = 'k'; k.maxLength = 3; k.value = nt.key;
    var tx = document.createElement('input'); tx.className = 'txt'; tx.placeholder = t('phNoteText'); tx.value = nt.text;
    var del = document.createElement('button'); del.className = 'danger'; del.textContent = '✕'; del.title = t('tipDelNote');
    k.oninput  = function(){ editNote(i, 'key', k.value, renderDoc); renderDPanel(); };
    tx.oninput = function(){ editNote(i, 'text', tx.value, renderDoc); };
    del.onclick = function(){ delNote(i, drawNotes); };
    row.appendChild(k); row.appendChild(tx); row.appendChild(del); host.appendChild(row);
  });
}

/* ---------- vẽ, chọn ---------- */
function drawBoxAndPage(){ renderDoc(); renderDPanel(); }
function drawNotes(){ renderDNotes(); renderDoc(); renderDPanel(); }
export function renderDocAll(){ renderDoc(); renderDPanel(); renderDPage(); }
/** @param {string | null} id @param {boolean} [focus] */
export function dSelect(id, focus){
  V.sel = id;
  if (id) animNextBox(id, document.querySelector('#docPage .dbox[data-id="' + id + '"]') ? 'flash' : 'pop');   // box đã có: nháy viền; box mới: pop
  drawBoxAndPage();
  if (focus){ var f = $('dfD'); if (f) f.focus(); }
}

let fitted = false;                                      // lần đầu mở module thì trang được thu cho vừa khung nhìn
export function initPagePanel(){
  addScreen('doc', { select:dSelect, draw:function(opened){ renderDocAll(); if (opened && !fitted){ fitted = true; dZoomFit(); } } });
  $('bDocRoot').onclick   = addRoot;
  $('bTglDPanel').onclick = function(){ V.dpanelHidden = !V.dpanelHidden; $('dpanel').style.display = V.dpanelHidden ? 'none' : ''; refreshStateLabels(); };
  wireCollapse('tglDBox',  'dBoxBody',  'dBoxSec');
  wireCollapse('tglDPage', 'dPageBody', 'dPageSec');
}
