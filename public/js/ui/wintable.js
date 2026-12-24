/* [giao diện] Bảng dài: chỉ dựng những dòng đang nhìn thấy. Phần trên và dưới vùng nhìn là hàng trống đúng chiều cao, nên thanh cuộn giống hệt khi
   dựng đủ. Bảng ngắn vẫn dựng đủ để Ctrl+F của trình duyệt tìm được mọi dòng. Dòng đang có con trỏ luôn được giữ, dù cuộn đi xa: gõ tiếp là chữ
   vẫn vào đúng ô. */
import { $, keyed } from './dom.js';

export const WIN = { min:200, spare:16 };      // dài hơn thế mới dựng từng phần · số dòng dự phòng mỗi phía
// o: { attr: 'gid' | 'fcid' (data-… mang id của dòng), cols: số cột, row(x) -> <tr> có _sync() chép dữ liệu của x vào các ô }
/** @template {{ id: string }} T @param {string} tbId @param {{ attr: string, cols: number, row: (x: T) => Row }} o @returns {WinTable<T>} */
export function winTable(tbId, o){
  /** @type {readonly T[]} */ var list = [];
  /** @type {Map<string, { el: any }>} */ var kept = new Map();      // khoá -> dòng đang có trên trang (Row), hoặc hàng trống
  var tb = $(tbId), sc = tb.closest('.scrollTbl'), rowH = 0, from = 0, to = 0, gapNo = 0;
  /** @type {Map<string, number>} */ var index = new Map();      // id -> dòng thứ mấy
  /** @param {number} i */
  function top(i){ return kept.get(list[i].id).el.getBoundingClientRect().top; }
  function headH(){ return tb.offsetTop; }                                                    // hàng tiêu đề dính ở trên, chiếm chỗ của vùng nhìn
  function viewH(){ return Math.max(sc.clientHeight, parseFloat(getComputedStyle(sc).maxHeight) || window.innerHeight) - headH(); }
  /** @param {number} y */
  function span(y){ return [Math.floor(y / rowH), Math.ceil((y + viewH()) / rowH)]; }         // các dòng nhìn thấy khi đang cuộn tới y
  /** @param {number[]} s */
  function paint(s){                                                                          // s: span; dựng thêm phần dự phòng ở hai phía
    var n = list.length, a = Math.max(0, s[0] - WIN.spare), b = Math.min(n, s[1] + WIN.spare);
    var held = document.activeElement, tr = held && tb.contains(held) ? held.closest('tr') : null, p = tr ? index.get(tr.dataset[o.attr]) : null;
    /** @type {string[]} */ var keys = [];
    /** @type {Map<string, number>} */ var gaps = new Map();      // hàng trống -> thay cho bao nhiêu dòng
    var at = 0;
    // Hàng trống thay cho các dòng at … i-1. Lần nào cũng dựng mới: dùng lại thì nó có thể phải nhảy qua dòng đang giữ con trỏ, mà dòng bị dời là mất con trỏ
    /** @param {number} i */
    function upTo(i){ if (i > at){ var k = ' ' + (gapNo++); gaps.set(k, i - at); keys.push(k); } at = i; }
    /** @param {number} i */
    function add(i){ upTo(i); keys.push(list[i].id); at = i + 1; }
    if (p != null && p < a) add(p);
    for (var i = a; i < b; i++) add(i);
    if (p != null && p >= b) add(p);
    upTo(n); from = a; to = b;
    kept = keyed(tb, keys, function(k){ return gaps.has(k) ? 'gap' : list[index.get(k)]; }, function(k){
      if (!gaps.has(k)) return o.row(list[index.get(k)]);
      var g = document.createElement('tr'); g.className = 'gap'; g.appendChild(document.createElement('td')).colSpan = o.cols;
      return g;
    });
    kept.forEach(function(x, k){
      if (!gaps.has(k)) return x.el._sync();
      var st = x.el.lastElementChild.style; st.height = gaps.get(k) * rowH + 'px'; st.backgroundSize = '100% ' + rowH + 'px';
    });
  }
  /** @param {boolean} [again] */
  function draw(again){                                                                       // dựng theo chỗ đang cuộn tới
    var n = list.length;
    if (n <= WIN.min){ paint([0, n]); return; }
    if (!rowH) rowH = 36;                                                                     // ước lượng cho lần đầu, đo lại ngay dưới đây
    paint(span(Math.min(sc.scrollTop, Math.max(0, n * rowH - viewH()))));
    var h = to - from > 1 ? (top(to - 1) - top(from)) / (to - 1 - from) : 0;                  // mọi dòng cao bằng nhau
    if (h > 0 && Math.abs(h - rowH) > 0.02){ rowH = h; if (!again) draw(true); }
  }
  sc.addEventListener('scroll', function(){                                                   // còn ít nhất nửa số dòng dự phòng ở cả hai phía thì chưa cần dựng thêm
    if (list.length <= WIN.min || !sc.clientHeight) return;
    var s = span(sc.scrollTop), m = WIN.spare / 2;
    if ((from > 0 && s[0] - from < m) || (to < list.length && to - s[1] < m)) paint(s);
  }, { passive:true });
  new ResizeObserver(function(){ if (list.length > WIN.min && sc.clientHeight) draw(); }).observe(sc);      // cửa sổ đổi cỡ, đổi zoom trình duyệt, khu nhập liệu vừa hiện lại
  return {
    set: function(items){ list = items; index = new Map(items.map(function(x, i){ return [x.id, i]; })); draw(); },
    drop: function(x){ this.set(list.filter(function(y){ return y !== x; })); },              // bớt một dòng, các dòng khác giữ nguyên dù đã sửa thành không còn khớp ô lọc
    row: function(id){                                                                        // -> <tr> của dòng đó, cuộn tới nếu nó ở ngoài vùng nhìn; null khi không có trong danh sách, hoặc bảng đang ẩn
      var i = index.get(id); if (i == null) return null;
      if (list.length > WIN.min){
        var y = i * rowH, room = sc.clientHeight - headH();
        if (y < sc.scrollTop) sc.scrollTop = y; else if (y + rowH > sc.scrollTop + room) sc.scrollTop = y + rowH - room;
        draw();
      }
      return kept.has(id) ? kept.get(id).el : null;
    }
  };
}
