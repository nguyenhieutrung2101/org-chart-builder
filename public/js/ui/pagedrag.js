/* [giao diện] Chuột trên trang in: chọn box, kéo box lên / xuống để đổi hàng, kéo nền để di chuyển trang.
   Kéo box là một CỬ CHỈ: trong lúc kéo chỉ đổi vị trí xem trước (V.rowDrag) và vẽ lại, tài liệu KHÔNG đổi. Thả chuột -> đúng một thao tác ghi
   rowShift (một bước Undo); thả về chỗ cũ -> không ghi gì; huỷ -> bỏ xem trước. */
import { DBOX, rowPitch } from '../core/page.js';
import { PX_PER_MM } from '../platform/fonts.js';
import { setRowShift } from '../app/org.js';
import { D, V } from '../app/state.js';
import { $ } from './dom.js';
import { docView, dzoom, renderDoc } from './page.js';
import { dSelect, renderDPanel } from './pagepanel.js';

/** @type {RowDrag | null} */
let rowDragNow = null;                                   // lượt kéo đang giữ chuột
/** @param {string} id @param {PointerEvent} e */
function startRowDrag(id, e){
  var svg = $('docPage').firstElementChild, r = svg.getBoundingClientRect();
  rowDragNow = { id:id, y0:e.clientY, top:r.top, base:docView.rowBase.get(id), shift0:D.nodes.get(id).rowShift || 0, moved:false, dead:false };
  return rowDragNow;
}
// Ctrl+Z trong lúc giữ chuột: lượt kéo chết ngay (box đang giữ có thể không còn sau Undo). true = đã kéo đi, chỉ cần huỷ lượt kéo là đủ
export function abortRowDrag(){
  var d = rowDragNow;
  if (!d) return false;
  d.dead = true; rowDragNow = null;
  if (!d.moved) return false;
  V.rowDrag = null; renderDoc();
  return true;
}
/** @param {RowDrag} d @param {PointerEvent} e */
function moveRowDrag(d, e){
  if (d.dead) return;
  if (!d.moved){ if (Math.abs(e.clientY - d.y0) < 6) return; d.moved = true; V.rowDrag = { id:d.id, shift:d.shift0 }; renderDoc(); }
  var mm = (e.clientY - d.top) / (PX_PER_MM * dzoom);                 // toạ độ trang (mm)
  var chartY = (mm - docView.ty) / docView.scale;                     // toạ độ sơ đồ
  var target = Math.max(d.base, Math.round((chartY - DBOX.h / 2) / rowPitch()));
  var shift = target - d.base;
  if (shift !== V.rowDrag.shift){ V.rowDrag.shift = shift; renderDoc(); }
}
/** @param {RowDrag} d */
function endRowDrag(d){
  rowDragNow = null;
  if (!d.moved || d.dead) return;
  var shift = V.rowDrag.shift; V.rowDrag = null;
  if (shift !== d.shift0) setRowShift(d.id, shift, function(){ renderDoc(); renderDPanel(); });
  else renderDoc();                                                  // về chỗ cũ: chỉ xoá đường kẻ hàng
}
/** @param {RowDrag} d */
function cancelRowDrag(d){                                           // pointercancel: bỏ xem trước, document nguyên vẹn
  rowDragNow = null;
  if (!d.moved || d.dead) return;
  V.rowDrag = null; renderDoc();
}

export function initPageDrag(){
  var host = $('docPage'), wrap = $('docWrap');
  /** @type {RowDrag | null} */ var drag = null;
  /** @type {{ x: number, y: number, sl: number, st: number, moved: boolean } | null} */ var pan = null;
  host.addEventListener('pointerdown', function(e){
    if (e.button !== 0) return;
    var box = e.target.closest('.dbox');
    if (!box) return;
    var id = box.getAttribute('data-id');
    if (V.sel !== id) dSelect(id);
    drag = startRowDrag(id, e);
    try{ host.setPointerCapture(e.pointerId); }catch(_){/**/}   // bắt chuột trên #docPage: box có thể được dựng lại trong lúc kéo
    e.preventDefault(); e.stopPropagation();
  });
  host.addEventListener('pointermove', function(e){ if (drag) moveRowDrag(drag, e); });
  host.addEventListener('pointerup', function(){ if (!drag) return; var d = drag; drag = null; endRowDrag(d); });
  host.addEventListener('pointercancel', function(){ if (!drag) return; var d = drag; drag = null; cancelRowDrag(d); });   // huỷ = không ghi
  host.addEventListener('dblclick', function(e){ var box = e.target.closest('.dbox'); if (box) dSelect(box.getAttribute('data-id'), true); });
  wrap.addEventListener('pointerdown', function(e){
    if (e.button !== 0 || e.target.closest('.dbox')) return;
    pan = { x:e.clientX, y:e.clientY, sl:wrap.scrollLeft, st:wrap.scrollTop, moved:false };
    try{ wrap.setPointerCapture(e.pointerId); }catch(_){/**/}
    e.preventDefault();                                    // không bôi đen chữ trên trang khi kéo nền
  });
  wrap.addEventListener('pointermove', function(e){
    if (!pan) return;
    var dx = e.clientX - pan.x, dy = e.clientY - pan.y;
    if (!pan.moved && Math.hypot(dx, dy) < 5) return;
    if (!pan.moved){ pan.moved = true; wrap.classList.add('panning'); }
    wrap.scrollLeft = pan.sl - dx; wrap.scrollTop = pan.st - dy;
  });
  function upPan(){
    if (!pan) return;
    var moved = pan.moved; pan = null; wrap.classList.remove('panning');
    if (!moved && V.sel) dSelect(null);                    // bấm nền không kéo -> bỏ chọn
  }
  wrap.addEventListener('pointerup', upPan);
  wrap.addEventListener('pointercancel', upPan);
}
