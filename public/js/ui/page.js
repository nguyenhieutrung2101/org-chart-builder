/* [giao diện] Trang in đang hiện trên màn hình: vẽ, phóng to thu nhỏ, và nhắc khi chữ in ra quá nhỏ hoặc sơ đồ bị cắt. */
import { docPageSize } from '../core/page.js';
import { PX_PER_MM } from '../platform/fonts.js';
import { LANG, t, tf } from '../platform/lang.js';
import { msg } from '../app/ports.js';
import { D } from '../app/state.js';
import { $ } from './dom.js';
import { buildDocSvg } from './pagedraw.js';
import { ZSTEP } from './zoom.js';

// Số đo của lần vẽ gần nhất (xem buildDocSvg)
/** @type {PageView} */
export let docView = { scale:1, tx:0, ty:0, pos:new Map(), rowBase:new Map(), maxRow:0, pageH:0, chartW:0 };
export function renderDoc(){
  var host = $('docPage'), r = buildDocSvg(false);
  docView = r.view;
  if (host.firstChild !== r.svg){ host.innerHTML = ''; host.appendChild(r.svg); }
  applyDZoom(); renderDocNote();
}

/* ---------- chữ in ra giấy có đọc được không ---------- */
// "Tự co cho vừa trang" co cả chữ. Cỡ thật trên giấy = cỡ gốc của tên trong box (2,9 mm) × tỉ lệ co, đổi ra pt; dưới 5 pt thì coi là khó đọc.
const MIN_PRINT_PT = 5;
function printedPt(){ return 2.9 * docView.scale * 72 / 25.4; }
// Trang đang hiện có vấn đề khi in -> { tag, note }: chữ quá nhỏ (kèm cách sửa hợp với chiều đang thiếu chỗ), hoặc sơ đồ bị cắt vì đã tắt tự co. null = ổn
export function docIssue(){
  if (!docView.pos.size) return null;
  if (docView.cut) return { tag:t('docCut'), note:t('docCutNote') };
  if (printedPt() >= MIN_PRINT_PT) return null;
  var pt = printedPt().toLocaleString(LANG === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits:1 });
  /** @type {TextKey[]} */ var fixes = [];
  if (D.doc.page !== 'A2') fixes.push('fixPaper');
  if (docView.wide && D.doc.orient === 'P') fixes.push('fixLand');
  fixes.push(docView.wide ? 'fixStack' : 'fixAuto');
  return { tag:tf('docTiny', { pt:pt }), note:tf('docTinyNote', { pt:pt, fixes:fixes.map(t).join('; ') }) };
}
export function renderDocNote(){                                // nút nhắc trên thanh công cụ + dòng giải thích trong mục Trang
  var x = docIssue(), b = $('docWarn'), h = $('dpWarn');
  b.hidden = !x; if (x){ b.textContent = '⚠ ' + x.tag; b.title = x.note; }
  if (h){ h.hidden = !x; h.textContent = x ? x.note : ''; }
}
export function docNoteTail(){ var x = docIssue(); return x ? ' · ' + x.note : ''; }     // nhắc lại ngay sau khi in / tải PDF

/* ---------- phóng to, thu nhỏ ---------- */
const DOC_PAD = 22;                                        // padding của #docWrap (px) — dùng cho toán zoom quanh con trỏ
export let dzoom = 1;                                      // zoom màn hình của trang (view-state, không lưu)
/** @type {ZoomAnim | null} */
export let dzoomAnim = null;
// Áp zoom: chỉ đổi kích thước svg (vector) — không dựng lại trang. Chiều cao theo trang thực tế (có thể dài hơn khổ giấy khi autoH)
function applyDZoom(){
  var svg = $('docPage').firstElementChild, P = docPageSize();
  if (svg){ svg.style.width = (P.w * PX_PER_MM * dzoom) + 'px'; svg.style.height = (docView.pageH * PX_PER_MM * dzoom) + 'px'; }
  var lbl = $('dzoomLbl'); if (lbl) lbl.textContent = Math.round(dzoom * 100) + '%';
}
function dFitScale(){                                    // tỉ lệ để cả trang nằm gọn trong khung nhìn
  var w = $('docWrap'), P = docPageSize();
  return Math.min((w.clientWidth - 2 * DOC_PAD - 4) / (P.w * PX_PER_MM), (w.clientHeight - 2 * DOC_PAD - 4) / (docView.pageH * PX_PER_MM));
}
/** @param {number} z */
function clampDZoom(z){                                  // 15%–400%; trang cao tự động dài hơn thế thì được thu tiếp tới mức vừa màn hình
  var f = dFitScale();
  return Math.min(4, Math.max(f > 0 ? Math.min(0.15, f) : 0.15, z));
}
/** @param {number} z */
export function dZoomTo(z){ dzoomAnim = null; dzoom = clampDZoom(z); applyDZoom(); }
export function dZoomFit(){
  var w = $('docWrap');
  dZoomTo(dFitScale());
  w.scrollLeft = 0; w.scrollTop = 0;
}
// Zoom MƯỢT quanh điểm (ax,ay) của viewport #docWrap — cùng cơ chế với tab Sơ đồ (ease-out, lăn dồn dập chỉ nâng target)
/** @param {number} nz @param {number} [ax] @param {number} [ay] */
function dAnimateZoomTo(nz, ax, ay){
  nz = clampDZoom(nz);
  var w = $('docWrap');
  if (ax == null){ ax = w.clientWidth / 2; ay = w.clientHeight / 2; }
  var k = PX_PER_MM * dzoom, running = !!dzoomAnim;
  dzoomAnim = { target:nz, ax:ax, ay:ay, wx:(w.scrollLeft + ax - DOC_PAD) / k, wy:(w.scrollTop + ay - DOC_PAD) / k };
  if (!running) requestAnimationFrame(dZoomStep);
}
function dZoomStep(){
  var a = dzoomAnim; if (!a) return;
  var w = $('docWrap'), d = a.target - dzoom, done = Math.abs(d) < 0.0015;
  dzoom = done ? a.target : dzoom + d * 0.3;
  applyDZoom();
  var k = PX_PER_MM * dzoom;
  w.scrollLeft = a.wx * k + DOC_PAD - a.ax; w.scrollTop = a.wy * k + DOC_PAD - a.ay;
  if (done){ dzoomAnim = null; return; }
  requestAnimationFrame(dZoomStep);
}

export function initPage(){
  $('bDZoomIn').onclick    = function(){ dAnimateZoomTo((dzoomAnim ? dzoomAnim.target : dzoom) * ZSTEP); };
  $('bDZoomOut').onclick   = function(){ dAnimateZoomTo((dzoomAnim ? dzoomAnim.target : dzoom) / ZSTEP); };
  $('bDZoomReset').onclick = function(){ dAnimateZoomTo(1); };
  $('bDZoomFit').onclick   = dZoomFit;
  $('docWarn').onclick     = function(){ msg($('docWarn').title); };
  var wrap = $('docWrap');
  wrap.addEventListener('wheel', function(e){                // lăn chuột = zoom quanh con trỏ, như ở tab Sơ đồ
    e.preventDefault();
    var r = wrap.getBoundingClientRect();
    dAnimateZoomTo((dzoomAnim ? dzoomAnim.target : dzoom) * Math.exp(-e.deltaY * 0.0022), e.clientX - r.left, e.clientY - r.top);
  }, { passive:false });
}
