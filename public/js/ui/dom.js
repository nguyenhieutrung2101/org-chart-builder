/* [giao diện] Đồ nghề dựng DOM dùng chung. Hàm vẽ đọc tài liệu và nói TOÀN BỘ thứ phải có trên màn hình; keyed() so với những gì đang có rồi chỉ
   dựng chỗ khác. Nơi gọi không phải khai "cái gì vừa đổi" nên không thể khai thiếu, mà một phím gõ trong sơ đồ 1.000 box vẫn chỉ dựng lại một box. */
import { LANG } from '../platform/lang.js';

/** @param {string} id @returns {AnyEl} */
export function $(id){ return /** @type {AnyEl} */ (document.getElementById(id)); }
// Thông báo ngắn: viên mực trượt lên từ đáy; 3,5 s, thông báo dài (dòng cần xem lại) ở lâu hơn, tối đa 10 s. Lớp app gọi qua port.say
/** @type {number | null} */
let hideAt = null;
/** @param {string} s */
export function toast(s){
  var m = $('msg'); m.textContent = s; m.classList.add('show');
  clearTimeout(hideAt); hideAt = setTimeout(function(){ m.classList.remove('show'); }, Math.min(10000, 3500 + 25 * Math.max(0, s.length - 60)));
}
// Chạy lại animation CSS theo class (bỏ class, ép reflow, thêm lại) — cho phần tử không đi qua display:none
/** @param {HTMLElement | null} el @param {string} cls */
export function replay(el, cls){ if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
/** @param {() => void} fn @param {number} ms */
export function debounce(fn, ms){                       // gõ liền mạch -> chỉ chạy 1 lần sau khi ngừng
  /** @type {number} */ var tm;
  return function(){ clearTimeout(tm); tm = setTimeout(fn, ms); };
}
// Ô tự IN HOA (tên phòng): CSS hiện chữ hoa, dữ liệu lưu chữ hoa, còn chữ trong ô để nguyên trong lúc gõ. Ghi lại ô giữa chừng làm bộ gõ
// của hệ điều hành (đang ghép dấu) lặp chữ. Rời ô mới viết hoa thật.
/** @param {AnyEl} el */
export function upperOnBlur(el){ el.addEventListener('blur', function(){ el.value = el.value.toUpperCase(); }); }
/** @param {Element | null} el */
export function markHit(el){                             // viền xanh quanh chỗ vừa nhảy tới, tự tắt
  if (!el) return;
  el.classList.add('hit'); setTimeout(function(){ el.classList.remove('hit'); }, 1800);
}
// Nút thu/mở dùng chung cho mọi section (▴ = đang mở, ▸ = đang thu).
// secId: thêm class .collapsed lên section để CSS bỏ flex-grow khi thu.
/** @param {string} btnId @param {string} bodyId @param {string} [secId] @param {boolean} [startOpen] */
export function wireCollapse(btnId, bodyId, secId, startOpen){
  var b = $(btnId), body = $(bodyId), sec = secId ? $(secId) : null;
  var open = startOpen !== false;
  function apply(){
    body.style.display = open ? '' : 'none';
    b.textContent = open ? '▴' : '▸';
    if (sec) sec.classList.toggle('collapsed', !open);
  }
  b.onclick = function(){ open = !open; apply(); };
  apply();
}

/* ---------- vẽ lại đúng phần đã đổi ---------- */
export const INK = '#1F1B16', SVGNS = 'http://www.w3.org/2000/svg';
/** @param {string} name @param {Record<string, any> | null} [attrs] @param {Element} [parent] @returns {SVGElement} */
export function sv(name, attrs, parent){                                                             // tạo phần tử SVG
  var e = document.createElementNS(SVGNS, name);
  if (attrs) Object.keys(attrs).forEach(function(k){ if (attrs[k] != null) e.setAttribute(k, attrs[k]); });
  if (parent) parent.appendChild(e);
  return e;
}
// Ghi thuộc tính chỉ khi giá trị khác: ghi lại giá trị cũ cũng làm trình duyệt tính lại nét vẽ
/** @param {Element} el @param {string} k @param {any} v */
export function put(el, k, v){ v = String(v); if (el.getAttribute(k) !== v) el.setAttribute(k, v); }
// Các con của host, giữ theo khoá. mark(k) = dấu gồm MỌI thứ quyết định nét vẽ của phần tử đó (chuỗi, hoặc chính đối tượng dữ liệu): như lần
// trước thì dùng lại nguyên phần tử (đang rê chuột, đang gõ, đang chạy hiệu ứng đều còn), khác thì make(k) dựng cái mới; khoá không còn thì gỡ.
// Thứ tự trong DOM = thứ tự keys. Phần tử lạ nằm lẫn trong host không bị đụng tới. Đổi ngôn ngữ thì dựng lại hết. Trả về Map khoá -> { el }.
/** @template {Element} E @param {KeyedHost} host @param {string[]} keys @param {(k: string) => any} mark @param {(k: string) => E} make @returns {Map<string, { mark: any, el: E }>} */
export function keyed(host, keys, mark, make){
  /** @type {Map<string, { mark: any, el: E }>} */ var old = host._kept || new Map();
  /** @type {Map<string, { mark: any, el: E }>} */ var now = new Map();
  /** @type {Set<Node>} */ var els = new Set();
  /** @param {{ mark: any, el: E }} o @param {any} m */
  function usable(o, m){ return o && o.mark === m && host._lang === LANG && !o.el.classList.contains('gone'); }
  keys.forEach(function(k){
    var m = mark(k), o = old.get(k), el = usable(o, m) ? o.el : make(k);
    now.set(k, { mark:m, el:el }); els.add(el);
  });
  old.forEach(function(o){ if (!els.has(o.el) && !o.el.classList.contains('gone')) o.el.remove(); });      // .gone: box vừa xoá đang mờ dần, tự gỡ sau
  var at = host.firstChild;
  now.forEach(function(o){
    while (at && !els.has(at)) at = at.nextSibling;
    if (at === o.el) at = at.nextSibling; else host.insertBefore(o.el, at);
  });
  host._kept = now; host._lang = LANG;
  return now;
}
// Class của phần tử được giữ lại, kèm hiệu ứng một lần (takeAnim). Đang mang sẵn đúng hiệu ứng đó thì gỡ ra gắn lại, nếu không nó không chạy lần nữa.
/** @param {Element} el @param {string} base @param {string} anim */
export function putClass(el, base, anim){
  if (anim && el.classList.contains(anim)){ el.setAttribute('class', base); void el.getBoundingClientRect(); }
  put(el, 'class', anim ? base + ' ' + anim : base);
}

// Khung một bảng cuộn được: mỗi cột độ rộng cố định, một hàng tiêu đề (thead để nó lặp lại trên mỗi trang in). Trả về <table> chưa có dòng nào
/** @param {HTMLElement} host @param {string} cls @param {string[]} head @param {(i: number) => string} width */
export function tableFrame(host, cls, head, width){
  /** @param {string} tag @param {Element} up */
  function el(tag, up){ return up.appendChild(document.createElement(tag)); }
  host.innerHTML = '';
  var sc = el('div', host), tb = el('table', sc), cg = el('colgroup', tb), tr = el('tr', el('thead', tb));
  sc.className = 'scrollTbl' + cls; tb.style.tableLayout = 'fixed';
  head.forEach(function(h, i){ el('col', cg).style.width = width(i); el('th', tr).textContent = h; });
  return tb;
}
