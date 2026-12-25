/* [giao diện] Thẻ "Có bản làm dở chưa lưu", hiện lúc mở app khi còn bản nháp bị bỏ lại. Việc ghi và đọc bản nháp ở app/drafts.js. */
import { LANG, t, tf } from '../platform/lang.js';
import { draftDiscard, drafts } from '../app/drafts.js';
import { draftRestore } from '../app/files.js';
import { msg } from '../app/ports.js';
import { V } from '../app/state.js';
import { $ } from './dom.js';
import { closeModal } from './landing.js';
import { renderAll, showModule } from './nav.js';

export function renderDrafts(){
  var card = $('draftCard'), host = $('draftRows');
  card.hidden = !drafts.list.length; host.innerHTML = '';
  drafts.list.forEach(function(d){
    var row = document.createElement('div'), txt = document.createElement('div'), nm = document.createElement('b'), inf = document.createElement('span');
    row.className = 'draftRow'; nm.textContent = d.name;
    inf.textContent = tf('draftInfo', { n:d.boxes, f:d.fcs, at:draftWhen(new Date(d.at)) });
    txt.appendChild(nm); txt.appendChild(inf); row.appendChild(txt);
    button(t('btnDraftBack'), 'primary', function(){ openDraft(d); });
    button(t('btnDraftDrop'), '', function(){ if (draftDiscard(d)) renderDrafts(); });
    host.appendChild(row);
    /** @param {string} label @param {string} cls @param {() => void} go */
    function button(label, cls, go){ var b = document.createElement('button'); b.textContent = label; b.className = cls; b.onclick = go; row.appendChild(b); }
  });
}
/** @param {Date} d */
function draftWhen(d){                                   // "09:05 ngày 24/12" / "24 Dec, 09:05"
  /** @param {number} n */
  function p(n){ return String(n).padStart(2, '0'); }
  return LANG === 'vi' ? p(d.getHours()) + ':' + p(d.getMinutes()) + ' ngày ' + p(d.getDate()) + '/' + p(d.getMonth() + 1)
       : d.toLocaleString('en-GB', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' });
}
/** @param {Draft} d */
function openDraft(d){
  if (!draftRestore(d)) return;
  renderDrafts();
  if (V.mod === 'landing'){ closeModal(); V.tab = d.tab || V.tab; showModule(d.mod === 'doc' ? 'doc' : 'flow'); } else renderAll();
  msg(tf('msgDraftBack', { f:d.name }));
}
export function initDraftCard(){
  $('draftLater').onclick = function(){ drafts.list = []; renderDrafts(); };      // để sau: bản nháp còn nguyên, lần mở app sau hỏi lại
}
