"use strict";
/* [5a] Vẽ lại đúng phần đã đổi: keyed() cho sơ đồ và trang in, winTable() cho hai bảng nhập dài — Org Builder. Các file js/ dùng chung state global, nạp theo thứ tự trong index.html. */
/* ============ [5a] VẼ LẠI ĐÚNG PHẦN ĐÃ ĐỔI ============
   Hàm vẽ vẫn đọc tài liệu và nói TOÀN BỘ thứ phải có trên màn hình; phần ở đây so với những gì đang có rồi chỉ dựng chỗ khác. Nơi gọi không
   phải khai "cái gì vừa đổi" nên không thể khai thiếu, mà một phím gõ trong sơ đồ 1.000 box vẫn chỉ dựng lại đúng một box. */

var INK = '#1F1B16', SVGNS = 'http://www.w3.org/2000/svg';
function sv(name, attrs, parent){                                                             // tạo phần tử SVG
  var e = document.createElementNS(SVGNS, name);
  if (attrs) Object.keys(attrs).forEach(function(k){ if (attrs[k] != null) e.setAttribute(k, attrs[k]); });
  if (parent) parent.appendChild(e);
  return e;
}
// Ghi thuộc tính chỉ khi giá trị khác: ghi lại giá trị cũ cũng làm trình duyệt tính lại nét vẽ
function put(el, k, v){ v = String(v); if (el.getAttribute(k) !== v) el.setAttribute(k, v); }

// Các con của host, giữ theo khoá. mark(k) = dấu gồm MỌI thứ quyết định nét vẽ của phần tử đó (chuỗi, hoặc chính đối tượng dữ liệu): như lần
// trước thì dùng lại nguyên phần tử (đang rê chuột, đang gõ, đang chạy hiệu ứng đều còn), khác thì make(k) dựng cái mới; khoá không còn thì gỡ.
// Thứ tự trong DOM = thứ tự keys. Phần tử lạ nằm lẫn trong host không bị đụng tới. Đổi ngôn ngữ thì dựng lại hết. Trả về Map khoá -> { el }.
function keyed(host, keys, mark, make){
  var old = host._kept || new Map(), now = new Map(), els = new Set(), at;
  function usable(o, m){ return o && o.mark === m && host._lang === LANG && !o.el.classList.contains('gone'); }
  keys.forEach(function(k){
    var m = mark(k), o = old.get(k), el = usable(o, m) ? o.el : make(k);
    now.set(k, { mark:m, el:el }); els.add(el);
  });
  old.forEach(function(o){ if (!els.has(o.el) && !o.el.classList.contains('gone')) o.el.remove(); });      // .gone: box vừa xoá đang mờ dần, tự gỡ sau
  at = host.firstChild;
  now.forEach(function(o){
    while (at && !els.has(at)) at = at.nextSibling;
    if (at === o.el) at = at.nextSibling; else host.insertBefore(o.el, at);
  });
  host._kept = now; host._lang = LANG;
  return now;
}
// Class của phần tử được giữ lại, kèm hiệu ứng một lần (takeAnim). Đang mang sẵn đúng hiệu ứng đó thì gỡ ra gắn lại, nếu không nó không chạy lần nữa.
function putClass(el, base, anim){
  if (anim && el.classList.contains(anim)){ el.setAttribute('class', base); void el.getBoundingClientRect(); }
  put(el, 'class', anim ? base + ' ' + anim : base);
}

// Khung một bảng cuộn được: mỗi cột độ rộng cố định, một hàng tiêu đề (thead để nó lặp lại trên mỗi trang in). Trả về <table> chưa có dòng nào
function tableFrame(host, cls, head, width){
  function el(tag, up){ return up.appendChild(document.createElement(tag)); }
  host.innerHTML = '';
  var sc = el('div', host), tb = el('table', sc), cg = el('colgroup', tb), tr = el('tr', el('thead', tb));
  sc.className = 'scrollTbl' + cls; tb.style.tableLayout = 'fixed';
  head.forEach(function(h, i){ el('col', cg).style.width = width(i); el('th', tr).textContent = h; });
  return tb;
}

/* ---------- bảng dài: chỉ dựng những dòng đang nhìn thấy ----------
   Phần trên và dưới vùng nhìn là hàng trống đúng chiều cao, nên thanh cuộn giống hệt khi dựng đủ. Bảng ngắn vẫn dựng đủ để Ctrl+F của trình
   duyệt tìm được mọi dòng. Dòng đang có con trỏ luôn được giữ, dù cuộn đi xa: gõ tiếp là chữ vẫn vào đúng ô.
   o: { attr: 'gid' | 'fcid' (data-… mang id của dòng), cols: số cột, row(x) -> <tr> có _sync() chép dữ liệu của x vào các ô } */
var WIN_MIN = 200, WIN_SPARE = 16;           // dài hơn thế mới dựng từng phần · số dòng dự phòng mỗi phía
function winTable(tbId, o){
  var tb = $(tbId), sc = tb.closest('.scrollTbl'), list = [], index = new Map(), kept = new Map(), rowH = 0, from = 0, to = 0, gapNo = 0;
  function top(i){ return kept.get(list[i].id).el.getBoundingClientRect().top; }
  function headH(){ return tb.offsetTop; }                                                    // hàng tiêu đề dính ở trên, chiếm chỗ của vùng nhìn
  function viewH(){ return Math.max(sc.clientHeight, parseFloat(getComputedStyle(sc).maxHeight) || window.innerHeight) - headH(); }
  function span(y){ return [Math.floor(y / rowH), Math.ceil((y + viewH()) / rowH)]; }         // các dòng nhìn thấy khi đang cuộn tới y
  function paint(s){                                                                          // s: span; dựng thêm phần dự phòng ở hai phía
    var n = list.length, a = Math.max(0, s[0] - WIN_SPARE), b = Math.min(n, s[1] + WIN_SPARE);
    var held = document.activeElement, tr = held && tb.contains(held) ? held.closest('tr') : null, p = tr ? index.get(tr.dataset[o.attr]) : null;
    var keys = [], gaps = new Map(), at = 0;
    // Hàng trống thay cho các dòng at … i-1. Lần nào cũng dựng mới: dùng lại thì nó có thể phải nhảy qua dòng đang giữ con trỏ, mà dòng bị dời là mất con trỏ
    function upTo(i){ if (i > at){ var k = ' ' + (gapNo++); gaps.set(k, i - at); keys.push(k); } at = i; }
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
  function draw(again){                                                                       // dựng theo chỗ đang cuộn tới
    var n = list.length;
    if (n <= WIN_MIN){ paint([0, n]); return; }
    if (!rowH) rowH = 36;                                                                     // ước lượng cho lần đầu, đo lại ngay dưới đây
    paint(span(Math.min(sc.scrollTop, Math.max(0, n * rowH - viewH()))));
    var h = to - from > 1 ? (top(to - 1) - top(from)) / (to - 1 - from) : 0;                  // mọi dòng cao bằng nhau
    if (h > 0 && Math.abs(h - rowH) > 0.02){ rowH = h; if (!again) draw(true); }
  }
  sc.addEventListener('scroll', function(){                                                   // còn ít nhất nửa số dòng dự phòng ở cả hai phía thì chưa cần dựng thêm
    if (list.length <= WIN_MIN || !sc.clientHeight) return;
    var s = span(sc.scrollTop), m = WIN_SPARE / 2;
    if ((from > 0 && s[0] - from < m) || (to < list.length && to - s[1] < m)) paint(s);
  }, { passive:true });
  new ResizeObserver(function(){ if (list.length > WIN_MIN && sc.clientHeight) draw(); }).observe(sc);      // cửa sổ đổi cỡ, đổi zoom trình duyệt, khu nhập liệu vừa hiện lại
  return {
    set: function(items){ list = items; index = new Map(items.map(function(x, i){ return [x.id, i]; })); draw(); },
    drop: function(x){ this.set(list.filter(function(y){ return y !== x; })); },              // bớt một dòng, các dòng khác giữ nguyên dù đã sửa thành không còn khớp ô lọc
    row: function(id){                                                                        // -> <tr> của dòng đó, cuộn tới nếu nó ở ngoài vùng nhìn; null khi không có trong danh sách, hoặc bảng đang ẩn
      var i = index.get(id); if (i == null) return null;
      if (list.length > WIN_MIN){
        var y = i * rowH, room = sc.clientHeight - headH();
        if (y < sc.scrollTop) sc.scrollTop = y; else if (y + rowH > sc.scrollTop + room) sc.scrollTop = y + rowH - room;
        draw();
      }
      return kept.has(id) ? kept.get(id).el : null;
    }
  };
}
