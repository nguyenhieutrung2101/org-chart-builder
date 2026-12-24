"use strict";
/* [10] Module "Trình bày sơ đồ" — Org Builder. Trang in SVG theo mm: tiêu đề, khối mã văn bản, bảng màu cấp,
   ghi chú, box cao cố định (chữ tự co), xếp theo HÀNG như kệ sách (người dùng đẩy box lên/xuống hàng),
   đường nối 2 kiểu (dàn ngang / nhóm xếp dọc), cụm mô tả chức năng; zoom mượt + pan; in / tải PDF.
   Dùng chung cây `nodes` với module Luồng duyệt; chỉ đọc/ghi thêm các trường trình bày + `doc`. */

var PAGE_MM = { A4:[210, 297], A3:[297, 420], A2:[420, 594] };   // [cạnh ngắn, cạnh dài] mm
var DOC_M   = 10;                                        // lề trang (mm)
// w × h: kích thước box cố định (~5 dòng); gx: giữa các cột; gy: khoảng giữa hai HÀNG (thanh ngang ở giữa khoảng này,
// badge chữ cái nằm dưới thanh ngang); stub: đường dọc → cạnh trái box; sx: đường dọc lệch trái box cha; logoH: cao logo
var DBOX    = { w:46, h:23, gx:5, gy:12, stub:4, sx:4, logoH:8 };
var BADGE   = { s:4.2, up:4.6 };                          // badge chữ cái: cạnh s, đỉnh cách mép trên box "up" (hở ~1.2 mm với thanh ngang)
var DOC_FONTS = {                                        // css: hiển thị; pdf: bí danh họ font trong PDF; local: font thật lấy từ máy người dùng (không có -> Liberation)
  app:   { css:'system-ui, "Segoe UI", Arial, sans-serif',          pdf:'DocSans'  },
  arial: { css:'Arial, "Liberation Sans", Helvetica, sans-serif',    pdf:'DocSans',  local:'Arial' },
  times: { css:'"Times New Roman", "Liberation Serif", Times, serif', pdf:'DocSerif', local:'Times New Roman' }
};
// Bảng màu "gốc văn bản" (mã màu chuẩn của sơ đồ tổ chức đang dùng); pastel = TCOLOR của app
var TCOLOR_CLASSIC = { 'ĐB':'#c8c82d', CC:'#5e8cf9', T1:'#ea9651', T2:'#92d050', T3:'#f6d5b9',
                       T4:'#77e3f2', T5:'#cfc8dd', T6:'#ffffff', T7:'#ffffff', T8:'#ffffff' };
var PX_PER_MM = 96 / 25.4;
var DOC_PAD = 22;                                        // padding của #docWrap (px) — dùng cho toán zoom quanh con trỏ
var dzoom = 1, dzoomAnim = null;                         // zoom màn hình của trang (view-state, không lưu) + animation
// Kết quả render gần nhất: tỉ lệ co sơ đồ, gốc sơ đồ trong trang, vị trí box, hàng tự nhiên, chiều cao trang thực tế
var docView = { scale:1, tx:0, ty:0, pos:new Map(), rowBase:new Map(), maxRow:0, pageH:0, chartW:0 };
var docRowDrag = null;                                   // đang kéo box đổi hàng: { id, shift (vị trí xem trước), shown } — view-state, document chưa đổi
// rowShift dùng để dựng trang: trong lúc kéo là vị trí xem trước, còn lại là giá trị đã lưu trong document
function rowShiftOf(id){ return docRowDrag && docRowDrag.id === id ? (docRowDrag.shift || 0) : (nodes.get(id).rowShift || 0); }

function docPageSize(){
  var s = PAGE_MM[doc.page] || PAGE_MM.A4;
  return doc.orient === 'P' ? { w:s[0], h:s[1] } : { w:s[1], h:s[0] };
}
function docColors(){ return doc.scheme === 'pastel' ? TCOLOR : TCOLOR_CLASSIC; }
function docFont(){ return DOC_FONTS[doc.font] || DOC_FONTS.app; }
// Chữ IN TRÊN TRANG (khối mã văn bản, bảng màu cấp, "Ghi chú") theo ngôn ngữ của tài liệu (doc.lang, lưu trong file), không theo người đang mở
function docT(k){ return STR[doc.lang][k]; }
function docLevelName(L){ return L === 'ĐB' ? docT('lvlDB') : L === 'CC' ? docT('lvlCC') : L; }
function rowPitch(){ return DBOX.h + DBOX.gy; }

/* ---------- đo chữ bằng canvas — mọi kích thước theo mm ---------- */
var _mctx = null;
function textW(str, size, weight, style, fam){
  if (!_mctx) _mctx = document.createElement('canvas').getContext('2d');
  _mctx.font = (style || 'normal') + ' ' + (weight || 'normal') + ' ' + (size * PX_PER_MM) + 'px ' + fam;
  return _mctx.measureText(str).width / PX_PER_MM;
}
// Ngắt dòng theo từ (từ đơn dài hơn dòng thì bẻ theo ký tự); giữ xuống dòng của người dùng
function wrapText(str, maxW, size, weight, style, fam){
  var out = [];
  String(str || '').split('\n').forEach(function(line){
    var words = line.split(/\s+/).filter(Boolean), cur = '';
    if (!words.length){ out.push(''); return; }
    words.forEach(function(w){
      var tryS = cur ? cur + ' ' + w : w;
      if (textW(tryS, size, weight, style, fam) <= maxW){ cur = tryS; return; }
      if (cur) out.push(cur);
      while (w.length > 1 && textW(w, size, weight, style, fam) > maxW){
        var k = w.length;
        while (k > 1 && textW(w.slice(0, k), size, weight, style, fam) > maxW) k--;
        out.push(w.slice(0, k)); w = w.slice(k);
      }
      cur = w;
    });
    out.push(cur);
  });
  return out;
}
// Ngắt dòng, nếu quá maxLines thì co cỡ chữ dần (tới minSize); vẫn quá thì giữ minSize và cho thêm dòng — không bao giờ cắt chữ
function fitLines(str, maxW, size, minSize, maxLines, weight, style, fam){
  var s = size;
  for (;;){
    var lines = wrapText(str, maxW, s, weight, style, fam);
    if (lines.length <= maxLines || s <= minSize + 0.001) return { lines:lines, size:s };
    s = Math.max(minSize, s - 0.2);
  }
}
// Nội dung 3 khối của một box trong chiều cao cố định DBOX.h (~5 dòng): tên phòng ≤ 2 dòng rồi co; chức danh (+cấp) 1 dòng rồi co;
// người phụ trách mỗi dòng nhập = ≥1 dòng vẽ. Tổng quá cao -> co đồng loạt cả 3 khối (giữ tỉ lệ) tới khi vừa, không phình box:
// từng bậc 5% tới một nửa cỡ chữ, sau đó 8% mỗi bậc cho box nhiều người.
function boxContent(n, fam, W){
  var maxW = W - 3, limit = DBOX.h - 3.2, f = 1, c;
  function at(f){
    var dept = n.dept ? fitLines(n.dept, maxW, 3.1 * f, 2.3 * f, 2, 'bold', 'normal', fam) : { lines:[], size:3.1 * f };
    var ttl = n.title || '';
    if (!n.hideLv) ttl = ttl ? ttl + ' (' + n.t + ')' : '(' + n.t + ')';
    var title = ttl ? fitLines(ttl, maxW, 2.9 * f, 2.3 * f, 1, 'bold', 'normal', fam) : { lines:[], size:2.9 * f };
    var person = n.person ? { lines:wrapText(n.person, maxW, 2.9 * f, 'normal', 'italic', fam), size:2.9 * f } : { lines:[], size:2.9 * f };
    var blocks = [dept, title, person].filter(function(b){ return b.lines.length; });
    var contentH = blocks.reduce(function(s, b){ return s + b.lines.length * b.size * 1.2; }, 0) + Math.max(0, blocks.length - 1) * 0.5;
    return { dept:dept, title:title, person:person, contentH:contentH, scale:f };
  }
  for (c = at(f); c.contentH > limit && f > 0.05; c = at(f)) f = f > 0.55 ? f - 0.05 : f * 0.92;
  return c;
}

/* ---------- chữ trong SVG ---------- */
// o: size, weight, style, anchor, fill, cls, under (tên font: có thì gạch chân, vẽ bằng <line> thật vì svg2pdf không hiểu text-decoration)
function svText(parent, x, y, str, o){
  var e = sv('text', { x:x, y:y, 'font-size':o.size, 'font-weight':o.weight || null, 'font-style':o.style || null,
                       'text-anchor':o.anchor || null, fill:o.fill || INK, class:o.cls || null }, parent);
  e.textContent = str;
  if (o.under){
    var w = textW(str, o.size, o.weight, o.style, o.under);
    sv('line', { x1:x, y1:y + o.size * 0.18, x2:x + w, y2:y + o.size * 0.18, stroke:o.fill || INK, 'stroke-width':o.size * 0.06 }, parent);
  }
  return e;
}

/* ---------- layout: HÀNG như kệ sách + cột theo cây con ----------
   Mọi box cao bằng nhau; hàng r nằm ở y = r × (h + gy). Hàng tự nhiên: con = cha + 1; box trong nhóm xếp dọc nối tiếp nhau
   (box sau nằm ngay dưới cây con của box trước). rowShift ≥ 0 của một box đẩy chính nó xuống thêm; mọi thứ bên dưới đùn theo.
   Bề ngang: con "dàn ngang" mỗi con một cột; con "xếp dọc" (stack) gom thành một cột — ngoài cùng bên trái nếu còn con
   dàn ngang, treo ngay dưới cha nếu chỉ có nhóm này. measure() memo bề rộng cây con, place() gán toạ độ tuyệt đối.
   Box cao cố định nên vị trí không phụ thuộc chữ bên trong. */
function docLayout(){
  var W = DBOX.w, H = DBOX.h, PITCH = rowPitch();
  var meas = new Map(), pos = new Map(), row = new Map(), rowBase = new Map();
  function kids(id){
    var n = nodes.get(id);
    return { spread:n.children.filter(function(c){ return !nodes.get(c).stack; }),
             stacked:n.children.filter(function(c){ return nodes.get(c).stack; }) };
  }
  function assignRows(id, base){                      // trả về hàng sâu nhất của cây con
    var r = base + rowShiftOf(id), k = kids(id), bottom = r;
    rowBase.set(id, base); row.set(id, r);
    k.spread.forEach(function(c){ bottom = Math.max(bottom, assignRows(c, r + 1)); });
    var next = r + 1;
    k.stacked.forEach(function(c){ var b = assignRows(c, next); bottom = Math.max(bottom, b); next = b + 1; });
    return bottom;
  }
  function measure(id){
    if (meas.has(id)) return meas.get(id);
    var k = kids(id), m;
    var sm = k.spread.map(measure), tm = k.stacked.map(measure);
    var stackW = tm.length ? Math.max.apply(null, tm.map(function(x){ return x.w; })) : 0;
    if (sm.length){
      var cols = (tm.length ? [DBOX.stub + stackW] : []).concat(sm.map(function(x){ return x.w; }));
      var colsW = cols.reduce(function(s, x){ return s + x; }, 0) + (cols.length - 1) * DBOX.gx;
      var w = Math.max(W, colsW);
      m = { w:w, bx:(w - W) / 2, colsX:(w - colsW) / 2, groupW:tm.length ? DBOX.stub + stackW : 0 };
    } else if (tm.length) m = { w:DBOX.sx + Math.max(W, stackW), bx:DBOX.sx };
    else m = { w:W, bx:0 };
    meas.set(id, m);
    return m;
  }
  function place(id, x){
    var m = measure(id), k = kids(id);
    pos.set(id, { x:x + m.bx, y:row.get(id) * PITCH, w:W, h:H, row:row.get(id) });
    if (k.spread.length){
      var cx = x + m.colsX;
      if (k.stacked.length){                            // trục dọc của nhóm: mép trái của CẢ nhóm, không phải của box đầu tiên (box có cấp dưới nằm lùi vào giữa nhánh của nó)
        pos.get(id).spineX = cx;
        k.stacked.forEach(function(c){ place(c, cx + DBOX.stub); });
        cx += m.groupW + DBOX.gx;
      }
      k.spread.forEach(function(c){ place(c, cx); cx += measure(c).w + DBOX.gx; });
    } else if (k.stacked.length) k.stacked.forEach(function(c){ place(c, x + DBOX.sx); });
  }
  var x0 = 0, maxRow = 0;
  rootIds.forEach(function(r){ maxRow = Math.max(maxRow, assignRows(r, 0)); });
  rootIds.forEach(function(r){ place(r, x0); x0 += measure(r).w + DBOX.gx * 2; });
  return { pos:pos, rowBase:rowBase, maxRow:maxRow };
}
// Đường nối của một box cha tới các con, theo toạ độ đã đặt. Trả về mảng {pts, arrow}
function docEdges(id, pos){
  var n = nodes.get(id), p = pos.get(id), out = [];
  var spread = n.children.filter(function(c){ return !nodes.get(c).stack; });
  var stacked = n.children.filter(function(c){ return nodes.get(c).stack; });
  var cxP = p.x + p.w / 2, bottom = p.y + p.h;
  function stubs(spineX, topY){                       // đường dọc từ topY xuống giữa box cuối + nhánh vào cạnh trái từng box
    var last = pos.get(stacked[stacked.length - 1]);
    out.push({ pts:[[spineX, topY], [spineX, last.y + last.h / 2]] });
    stacked.forEach(function(c){ var q = pos.get(c); out.push({ pts:[[spineX, q.y + q.h / 2], [q.x, q.y + q.h / 2]], arrow:true }); });
  }
  if (spread.length){
    var first = pos.get(spread[0]);
    var topY = Math.min.apply(null, spread.concat(stacked).map(function(c){ return pos.get(c).y; }));
    var busY = topY - DBOX.gy / 2;                    // thanh ngang ngay trên hàng con cao nhất, không phải sát đáy cha
    if (spread.length === 1 && !stacked.length && Math.abs(first.x + first.w / 2 - cxP) < 0.01){
      out.push({ pts:[[cxP, bottom], [cxP, first.y]], arrow:true });
      return out;
    }
    var xs = spread.map(function(c){ var q = pos.get(c); return q.x + q.w / 2; });
    var spineX = stacked.length ? p.spineX : null;
    var minX = Math.min.apply(null, xs.concat([cxP]).concat(spineX != null ? [spineX] : []));
    var maxX = Math.max.apply(null, xs.concat([cxP]));
    out.push({ pts:[[cxP, bottom], [cxP, busY]] });
    out.push({ pts:[[minX, busY], [maxX, busY]] });
    spread.forEach(function(c, i){ var q = pos.get(c); out.push({ pts:[[xs[i], busY], [xs[i], q.y]], arrow:true }); });
    if (stacked.length) stubs(spineX, busY);
  } else if (stacked.length){
    var sx = p.x - DBOX.sx, yS = p.y + p.h * 0.62;
    out.push({ pts:[[p.x, yS], [sx, yS]] });
    stubs(sx, yS);
  }
  return out;
}

/* ---------- dựng trang ----------
   Các lớp từ dưới lên: nền trắng, đầu trang (tiêu đề, logo, mã văn bản, ghi chú, bảng màu), sơ đồ (đường nối, mũi tên, box, mô tả).
   Trên màn hình các phần tử được giữ lại giữa hai lần vẽ, chỉ phần có nét đổi mới dựng lại (keyed), và box dời chỗ chỉ đổi transform.
   PDF luôn dựng mới hoàn toàn, box vẽ thẳng ở toạ độ thật. */
function newPage(){
  var svg = sv('svg', { xmlns:SVGNS }), pg = { svg:svg, bg:sv('rect', { x:0, y:0, fill:'#fff' }, svg), head:null, chart:sv('g', { class:'dchart' }, svg), wraps:new Map() };
  ['lines', 'arrows', 'boxes', 'descs'].forEach(function(k){ pg[k] = sv('g', null, pg.chart); });
  return pg;
}
var _page = null;                                        // trang đang hiện trên màn hình

// Đầu trang. Trả về { g, top: đáy tiêu đề, bottom: đáy phần thấp nhất, blocks: các vùng đã dùng (mã văn bản + ghi chú, bảng màu) để sơ đồ né }
function drawHead(P, fam, COL, logo, forExport){
  var g = sv('g', { class:'dhead' }), M = DOC_M, y = M, blocks = [];
  var lgW = 22, lgH = 4.4, lx = P.w - M - lgW;        // bảng màu cấp: góc phải
  var logoW = 0, logoH = 0;
  if (logo){                                          // logo cố định 8 mm cao ở góc trái trên, không co theo trang; chỉ thu lại khi dài hơn cả bề ngang trang
    logoH = DBOX.logoH; logoW = logoH * logo.ratio;
    if (logoW > P.w - 2 * M){ logoH *= (P.w - 2 * M) / logoW; logoW = P.w - 2 * M; }
  }
  var header = doc.header.trim();
  if (header){                                        // một dòng 5.5 mm giữa trang; dài hơn chỗ trống thì xuống dòng rồi co (tới 4.2 mm), không tràn lề, không đè logo
    var tw = P.w - 2 * (M + (logo ? logoW + 4 : 0));  // canh giữa trang nên chỗ trống tính đối xứng
    if (tw < P.w * 0.35 && textW(header, 5.5, 'bold', 'normal', fam) > tw){ y = M + logoH + 2; tw = P.w - 2 * M; }   // cạnh logo quá hẹp: tiêu đề xuống dưới logo
    var ti = fitLines(header, tw, 5.5, 4.2, 2, 'bold', 'normal', fam), tlh = ti.size * 1.25;
    ti.lines.forEach(function(ln, i){ svText(g, P.w / 2, y + 5 + i * tlh, ln, { size:ti.size, weight:'bold', anchor:'middle' }); });
    y += 9 + (ti.lines.length - 1) * tlh;
  }
  var leftY = y, rightY = y, x0 = M, leftW = 0;
  var freeW = (doc.show.legend ? lx - 5 : P.w - M) - M;   // bề ngang cho mã văn bản + ghi chú: chừa bảng màu ở góc phải; dòng dài hơn thì xuống dòng
  if (logo){
    g.appendChild(logoImage(logo, forExport, { x:M, y:M, width:logoW, height:logoH }));
    leftY = Math.max(leftY, M + logoH + 3); leftW = Math.max(leftW, logoW);
    if (M + logoW > lx - 3) rightY = Math.max(rightY, M + logoH + 3);   // logo dài chạm bảng màu: bảng màu bắt đầu dưới logo
  }
  if (doc.show.code){
    var labels = [['dcCode', 'code'], ['dcDate', 'date'], ['dcAuthor', 'author'], ['dcReviewer', 'reviewer'], ['dcApprover', 'approver']];
    var lw = 0, cy = leftY + 3;
    labels.forEach(function(l){ lw = Math.max(lw, textW(docT(l[0]), 2.7, 'normal', 'italic', fam)); });
    labels.forEach(function(l){
      var v = doc.code[l[1]], vl = v ? wrapText(v, freeW - lw - 4, 2.7, 'normal', 'italic', fam) : [];
      svText(g, x0, cy, docT(l[0]), { size:2.7, style:'italic' });
      svText(g, x0 + lw + 1.5, cy, ':', { size:2.7, style:'italic' });
      vl.forEach(function(ln, i){
        svText(g, x0 + lw + 4, cy + i * 3.9, ln, { size:2.7, style:'italic' });
        leftW = Math.max(leftW, lw + 4 + textW(ln, 2.7, 'normal', 'italic', fam));
      });
      leftW = Math.max(leftW, lw + 3);
      cy += Math.max(1, vl.length) * 3.9;
    });
    leftY = cy - 0.5;
  }
  if (doc.show.notes && doc.notes.length){
    svText(g, x0 + 1.5, leftY + 2.8, docT('notesH') + ':', { size:2.8, weight:'bold', style:'italic', under:fam });
    leftY += 4.6;
    doc.notes.forEach(function(nt){
      var nl = wrapText(nt.text, freeW - 5.5, 2.7, 'normal', 'italic', fam);
      sv('rect', { x:x0, y:leftY, width:3.6, height:3.6, fill:'#fff', stroke:INK, 'stroke-width':0.25 }, g);
      svText(g, x0 + 1.8, leftY + 2.7, nt.key, { size:2.4, weight:'bold', anchor:'middle' });
      nl.forEach(function(ln, i){
        svText(g, x0 + 5.5, leftY + 2.7 + i * 3.5, ln, { size:2.7, style:'italic' });
        leftW = Math.max(leftW, 5.5 + textW(ln, 2.7, 'normal', 'italic', fam));
      });
      leftY += 4.2 + (nl.length - 1) * 3.5;
    });
    leftY += 2.5;
  }
  if (leftY > y || logo) blocks.push({ x0:M, x1:M + leftW, y0:Math.min(y, M), y1:leftY });
  if (doc.show.legend){
    var items = [['ĐB', docLevelName('ĐB')], ['CC', docLevelName('CC')], ['T1', 'T1'], ['T2', 'T2'], ['T3', 'T3'], ['T4', 'T4'], ['T5', 'T5'], ['T6', 'T6/T7/T8']];
    var gl = sv('g', { class:'dlegend' }, g), lgTop = rightY;
    items.forEach(function(it, i){
      var yy = lgTop + i * lgH;
      sv('rect', { x:lx, y:yy, width:lgW, height:lgH, fill:COL[it[0]], stroke:INK, 'stroke-width':0.25 }, gl);
      svText(gl, lx + lgW / 2, yy + 3.05, it[1], { size:2.7, anchor:'middle' });
    });
    rightY += items.length * lgH + 2.5;
    blocks.push({ x0:lx, x1:P.w - M, y0:lgTop, y1:rightY });
  }
  return { g:g, top:y, bottom:Math.max(leftY, rightY), blocks:blocks };
}

// Một box với góc trên trái ở (x, y): nền theo cấp; nội dung căn giữa dọc; badge chữ cái góc trên-trái (nằm trong khoảng giữa hai hàng); định biên góc dưới-phải
function drawBox(id, x, y, hc, fam, COL){
  var n = nodes.get(id), w = DBOX.w, h = DBOX.h, c = boxContent(n, fam, w), gb = sv('g', { class:'dbox', 'data-id':id });
  sv('rect', { class:'bg', x:x, y:y, width:w, height:h, fill:COL[n.t] || '#fff', stroke:INK, 'stroke-width':0.35 }, gb);
  var cx = x + w / 2, cur = y + (h - c.contentH) / 2, firstTop = cur;
  [['dept', 'bold', null], ['title', 'bold', null], ['person', null, 'italic']].forEach(function(spec){
    var b = c[spec[0]];
    if (!b.lines.length) return;
    if (cur > firstTop + 0.01) cur += 0.5;
    b.lines.forEach(function(ln){
      svText(gb, cx, cur + b.size * 0.95, ln, { size:b.size, weight:spec[1], style:spec[2], anchor:'middle', cls:'l-' + spec[0] });
      cur += b.size * 1.2;
    });
  });
  if (n.annot){
    sv('rect', { class:'annot', x:x, y:y - BADGE.up, width:BADGE.s, height:BADGE.s, fill:'#fff', stroke:INK, 'stroke-width':0.3 }, gb);
    svText(gb, x + BADGE.s / 2, y - BADGE.up + BADGE.s * 0.76, n.annot, { size:2.7, weight:'bold', anchor:'middle' });
  }
  if (hc){
    var pw = Math.max(6, textW(hc, 2.5, 'bold', 'normal', fam) + 3);
    sv('rect', { class:'hc', x:x + w - pw + 1, y:y + h - 2.2, width:pw, height:4.2, rx:0.8, fill:'#fff', stroke:INK, 'stroke-width':0.3 }, gb);
    svText(gb, x + w - pw / 2 + 1, y + h + 1.0, hc, { size:2.5, weight:'bold', anchor:'middle' });
  }
  return gb;
}
// Mũi tên là hình tam giác vẽ bằng path (không dùng marker) để svg2pdf in đúng
function arrowPath(pts){
  var a = pts[pts.length - 1], b = pts[pts.length - 2], dx = a[0] - b[0], dy = a[1] - b[1], len = Math.hypot(dx, dy) || 1;
  var ux = dx / len, uy = dy / len, A = 1.9, hx = -uy * A * 0.55, hy = ux * A * 0.55;
  return 'M' + a[0] + ' ' + a[1] + 'L' + (a[0] - ux * A + hx) + ' ' + (a[1] - uy * A + hy) + 'L' + (a[0] - ux * A - hx) + ' ' + (a[1] - uy * A - hy) + 'Z';
}
var DESC = { size:2.5, line:3.3, pad:1.6 };              // khối mô tả chức năng: cỡ chữ, cao dòng, đệm (mm)
function descLines(text, fam){                           // dòng bắt đầu bằng "#" là tiêu đề
  var out = [];
  text.split('\n').forEach(function(raw){
    var head = /^#\s?/.test(raw);
    wrapText(raw.replace(/^#\s?/, ''), DBOX.w - 2 * DESC.pad, DESC.size, head ? 'bold' : 'normal', 'normal', fam).forEach(function(s){ out.push({ s:s, head:head }); });
  });
  return out;
}
function drawDesc(id, x, y, height, lines, fam){
  var gd = sv('g', { class:'ddesc', 'data-id':id });
  sv('rect', { x:x, y:y, width:DBOX.w, height:height, fill:'#fff', stroke:INK, 'stroke-width':0.3 }, gd);
  lines.forEach(function(ln, i){
    svText(gd, x + DESC.pad, y + DESC.pad + DESC.line * (i + 0.8), ln.s, { size:DESC.size, weight:ln.head ? 'bold' : null, under:ln.head ? fam : null });
  });
  return gd;
}

// Trả về <svg> của cả trang. forExport = true: trang mới cho PDF, không highlight / đường kẻ hàng, font-family = tên font nhúng (svg2pdf tra theo
// tên đã addFont). font: bộ font đã nạp cho PDF (mặc định là font đang chọn). forExport = false: vẽ lên trang đang hiện (_page).
function buildDocSvg(forExport, font){
  var P = docPageSize(), M = DOC_M, F = font || docFont(), fam = forExport ? F.pdf : F.css, COL = docColors();
  var pg = forExport ? newPage() : _page || (_page = newPage()), svg = pg.svg, none = function(){ return ''; };
  function at(k, x, y){ if (!forExport) put(k.el, 'transform', 'translate(' + x + ' ' + y + ')'); }     // màn hình: vẽ ở gốc rồi dời
  put(svg, 'font-family', fam); put(pg.bg, 'width', P.w);
  var logo = doc.logo ? docLogo(doc.logo) : null, hm = JSON.stringify([fam, P, doc.header, doc.code, doc.notes, doc.show, doc.lang, doc.scheme]);
  if (!pg.head || pg.head.mark !== hm || pg.head.logo !== logo){
    if (pg.head) pg.head.g.remove();
    pg.head = drawHead(P, fam, COL, logo, forExport); pg.head.mark = hm; pg.head.logo = logo;
    svg.insertBefore(pg.head.g, pg.chart);
  }

  // ---- sơ đồ ----
  var g = pg.chart, blocks = pg.head.blocks;
  var L = docLayout(), pos = L.pos, ids = Array.from(pos.keys()), H = DBOX.h, PITCH = rowPitch();
  if (pg.extra){ pg.extra.remove(); pg.extra = null; }   // dòng nhắc "chưa có box" hoặc đường kẻ hàng của lần vẽ trước
  docView = { scale:1, tx:0, ty:0, pos:pos, rowBase:L.rowBase, maxRow:L.maxRow, pageH:P.h, chartW:0 };
  if (!ids.length){
    ['lines', 'arrows', 'boxes', 'descs'].forEach(function(k){ keyed(pg[k], [], none); });
    put(svg, 'viewBox', '0 0 ' + P.w + ' ' + P.h); put(pg.bg, 'height', P.h); g.removeAttribute('transform');
    pg.extra = svText(svg, P.w / 2, pg.head.bottom + 20, t('docNoTree'), { size:4, anchor:'middle', fill:'#8C857A' });
    return svg;
  }
  var minX = Infinity, maxX = -Infinity, items = [];       // items: hình chữ nhật (mm sơ đồ) của box + badge và của từng đoạn đường kẻ
  var lines = new Map(), arrows = new Map();               // box cha -> nét vẽ các đường nối tới con của nó
  ids.forEach(function(id){
    var p = pos.get(id), n = nodes.get(id), d = '', a = '';
    var l = p.x - (n.children.some(function(c){ return nodes.get(c).stack; }) ? DBOX.sx : 0), r = p.x + p.w;
    minX = Math.min(minX, l); maxX = Math.max(maxX, r);
    items.push({ x0:l, x1:r, y0:p.y - (n.annot ? BADGE.up : 0), y1:p.y + p.h });
    docEdges(id, pos).forEach(function(e){
      var xs = e.pts.map(function(q){ return q[0]; }), ys = e.pts.map(function(q){ return q[1]; });
      var ex0 = Math.min.apply(null, xs), ex1 = Math.max.apply(null, xs);
      minX = Math.min(minX, ex0); maxX = Math.max(maxX, ex1);
      items.push({ x0:ex0, x1:ex1, y0:Math.min.apply(null, ys), y1:Math.max.apply(null, ys) });
      d += e.pts.map(function(q, i){ return (i ? 'L' : 'M') + q[0] + ' ' + q[1]; }).join('');
      if (e.arrow) a += arrowPath(e.pts);
    });
    if (d){ lines.set(id, d); arrows.set(id, a); }
  });
  var maxY = (L.maxRow + 1) * PITCH - DBOX.gy;
  // cụm mô tả chức năng: một khối dưới mỗi box có mô tả, cùng độ cao, thẳng cột với box
  var descTop = maxY + 8, descH = 0, wraps = new Map();
  if (doc.show.desc) ids.forEach(function(id){
    var text = nodes.get(id).desc, k = fam + '\n' + text, old = pg.wraps.get(id);
    if (!text || !text.trim()) return;
    var w = old && old.k === k ? old : { k:k, lines:descLines(text, fam) };
    wraps.set(id, w); descH = Math.max(descH, w.lines.length * DESC.line + 2 * DESC.pad);
  });
  pg.wraps = wraps;
  var chartW = maxX - minX, chartH = wraps.size ? descTop + descH : maxY, availW = P.w - 2 * M;
  // Sơ đồ bắt đầu ngay dưới tiêu đề và tận dụng khoảng trống giữa ghi chú / bảng màu. Chỉ khi một box (kể cả badge)
  // hoặc một ĐOẠN ĐƯỜNG KẺ thực sự chạm vào khối đó mới đẩy cả sơ đồ xuống vừa đủ để phần chạm nằm dưới khối
  // (lặp lại vì tỉ lệ co phụ thuộc chỗ còn lại theo chiều cao). Sơ đồ hẹp thì box gốc đứng ngang hàng với ghi chú.
  var chartTop = pg.head.top + 2, s, tx;
  function geom(top){
    var availH = P.h - M - top;
    s = doc.show.fit ? Math.min(1, availW / chartW, doc.autoH ? 1 : availH / chartH) : 1;
    tx = M + (availW - chartW * s) / 2 - minX * s;
  }
  function hitBlock(top){
    for (var i = 0; i < items.length; i++){
      var q = items[i], X0 = tx + q.x0 * s, X1 = tx + q.x1 * s, Y0 = top + q.y0 * s, Y1 = top + q.y1 * s;
      for (var j = 0; j < blocks.length; j++){
        var b = blocks[j];
        if (Y1 > b.y0 - 1 && Y0 < b.y1 + 2 && X1 > b.x0 - 3 && X0 < b.x1 + 3) return { q:q, b:b };
      }
    }
    return null;
  }
  for (var it = 0; it < 24; it++){
    geom(chartTop);
    var hit = hitBlock(chartTop);
    if (!hit) break;
    chartTop = Math.max(chartTop + 0.5, hit.b.y1 + 2 - hit.q.y0 * s);
  }
  geom(chartTop);
  var pageH = doc.autoH ? Math.max(P.h, Math.ceil(chartTop + chartH * s + M)) : P.h;
  put(svg, 'viewBox', '0 0 ' + P.w + ' ' + pageH); put(pg.bg, 'height', pageH);
  put(g, 'transform', 'translate(' + tx + ' ' + chartTop + ') scale(' + s + ')');
  docView = { scale:s, tx:tx, ty:chartTop, pos:pos, rowBase:L.rowBase, maxRow:L.maxRow, pageH:pageH, chartW:chartW, blocks:blocks,
              wide: availW / chartW <= s, cut: chartW * s > P.w + 0.1 || chartTop + chartH * s > pageH + 0.1 };   // wide: bề ngang là chỗ đang thiếu; cut: có phần nằm ngoài trang

  // đường kẻ hàng hướng dẫn khi đang kéo box đổi hàng (chỉ trên màn hình)
  if (!forExport && docRowDrag){
    var gg = pg.extra = sv('g', { class:'drows' + (docRowDrag.shown ? '' : ' in') }), cur = pos.get(docRowDrag.id).row;   // hiện dần lần đầu trong lượt kéo
    docRowDrag.shown = true; g.insertBefore(gg, pg.lines);
    for (var r = 0; r <= L.maxRow + 2; r++){
      var yy = r * PITCH;
      sv('line', { x1:minX - 8, y1:yy, x2:maxX + 8, y2:yy, class:'drow' + (r === cur ? ' cur' : '') }, gg);
      sv('line', { x1:minX - 8, y1:yy + H, x2:maxX + 8, y2:yy + H, class:'drow' + (r === cur ? ' cur' : '') }, gg);
    }
  }
  // đường nối nằm dưới box: mỗi box cha một nét cho mọi đường tới con, một hình cho mọi mũi tên
  keyed(pg.lines, Array.from(lines.keys()), none, function(){ return sv('path', { class:'dedge', fill:'none', stroke:INK, 'stroke-width':0.35, 'stroke-linejoin':'round' }); })
    .forEach(function(k, id){ put(k.el, 'd', lines.get(id)); });
  keyed(pg.arrows, Array.from(arrows.keys()), none, function(){ return sv('path', { fill:INK }); }).forEach(function(k, id){ put(k.el, 'd', arrows.get(id)); });

  function hc(id){ return doc.show.hc ? String(hcOf(id)) : ''; }
  keyed(pg.boxes, ids, function(id){                       // dấu của box = mọi thứ drawBox đọc
    var n = nodes.get(id); return [fam, COL[n.t], n.t, n.dept, n.title, n.person, n.hideLv, n.annot, hc(id)].join('\u0001');
  }, function(id){
    var p = pos.get(id); return forExport ? drawBox(id, p.x, p.y, hc(id), fam, COL) : drawBox(id, 0, 0, hc(id), fam, COL);
  }).forEach(function(k, id){
    var p = pos.get(id); at(k, p.x, p.y);
    if (!forExport) putClass(k.el, 'dbox' + (id === sel ? ' sel' : '') + (docRowDrag && docRowDrag.id === id ? ' drag' : ''), takeAnim(id));
  });
  keyed(pg.descs, Array.from(wraps.keys()), function(id){ return descH + '\n' + wraps.get(id).k; }, function(id){
    return forExport ? drawDesc(id, pos.get(id).x, descTop, descH, wraps.get(id).lines, fam) : drawDesc(id, 0, 0, descH, wraps.get(id).lines, fam);
  }).forEach(function(k, id){ at(k, pos.get(id).x, descTop); });
  return svg;
}

/* ---------- logo SVG người dùng dán vào ----------
   Trên màn hình và khi in, logo là một ẢNH: <image href="data:image/svg+xml,…">. Trong chế độ ảnh trình duyệt tự cô lập SVG: không chạy
   script / sự kiện, không tải gì từ ngoài, không đụng được vào trang; còn CSS, gradient, mask, lỗ rỗng… hiện đúng như bản gốc.
   Riêng bản xuất PDF cần một bước làm phẳng (flattenLogo) vì svg2pdf tự đọc lại SVG và không hiểu hết CSS. */
var LOGO_MAX = 200000;                                   // ký tự; dài hơn thì từ chối ngay lúc dán, vì mỗi thao tác đều chụp cả tài liệu cho Undo
var XLINKNS = 'http://www.w3.org/1999/xlink';
var UNIT_PX = { '':1, px:1, pt:96 / 72, pc:16, mm:96 / 25.4, cm:96 / 2.54, 'in':96 };
function parseSvg(s){
  try{
    var d = new DOMParser().parseFromString(s, 'image/svg+xml'), r = d.documentElement;
    return r && r.localName === 'svg' && r.namespaceURI === SVGNS && !d.querySelector('parsererror') ? r : null;
  }catch(_){ return null; }
}
// { root, ratio: rộng / cao, url } hoặc null nếu không phải SVG có kích thước. Mã copy từ trang web hay thiếu khai báo xmlns: tự thêm.
function parseLogo(code){
  var s = String(code).trim(), tag = (/<svg[^>]*>/.exec(s) || [''])[0];
  var root = parseSvg(s) || parseSvg(s.replace(/<svg(?=[\s>\/])/, '<svg' + (/\sxmlns\s*=/.test(tag) ? '' : ' xmlns="' + SVGNS + '"') + (/\sxmlns:xlink\s*=/.test(tag) ? '' : ' xmlns:xlink="' + XLINKNS + '"')));
  if (!root) return null;
  function len(k){ var m = /^\s*([\d.]+)\s*([a-z]*)/i.exec(root.getAttribute(k) || ''); return m ? parseFloat(m[1]) * (UNIT_PX[m[2].toLowerCase()] || 1) : NaN; }
  var vb = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  if (vb.length !== 4 || vb.some(isNaN) || !(vb[2] > 0 && vb[3] > 0)){
    vb = [0, 0, len('width'), len('height')];
    if (!(vb[2] > 0 && vb[3] > 0)) return null;
  }
  root.setAttribute('viewBox', vb.join(' '));            // kích thước do trang quyết định: tỉ lệ lấy từ viewBox, bỏ width/height riêng của logo
  root.removeAttribute('width'); root.removeAttribute('height');
  if (root.style){ root.style.removeProperty('width'); root.style.removeProperty('height'); }
  try{ return { root:root, ratio:vb[2] / vb[3], url:svgUrl(root) }; }catch(_){ return null; }   // ký tự hỏng không mã hoá được
}
function svgUrl(root){ return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(root)); }
var _logo = { code:null, val:null };                     // chỉ nhớ logo gần nhất: đầu trang được dựng lại sau mỗi phím gõ ở tiêu đề, ghi chú
function docLogo(code){
  if (_logo.code !== code) _logo = { code:code, val:parseLogo(code) };
  return _logo.val;
}
// Màn hình dùng lại đúng một phần tử <image> qua mọi lần dựng trang: ảnh không phải nạp lại nên không nháy khi gõ. PDF: bản làm phẳng.
function logoImage(logo, forExport, box){
  if (!forExport && !logo.el) logo.el = sv('image', { class:'dlogo', href:logo.url, preserveAspectRatio:'xMinYMin meet' });
  var im = forExport ? sv('image', { href:svgUrl(flattenLogo(logo.root)), preserveAspectRatio:'xMinYMin meet' }) : logo.el;
  Object.keys(box).forEach(function(k){ im.setAttribute(k, box[k]); });
  return im;
}
// Bản logo cho svg2pdf: CSS (thẻ <style> và style="") được chính bộ phân tích CSS của trình duyệt đọc rồi ghi thành thuộc tính theo đúng
// thứ tự ưu tiên; thứ không in được hoặc trỏ ra ngoài file (script, sự kiện, foreignObject, ảnh / use bên ngoài) bị bỏ.
function flattenLogo(src){
  var root = src.cloneNode(true), css = '', best = new Map();
  function all(q){ return Array.prototype.slice.call(root.querySelectorAll(q)); }
  function unwrap(el){ while (el.firstChild) el.parentNode.insertBefore(el.firstChild, el); el.remove(); }
  all('style').forEach(function(st){ css += st.textContent + '\n'; st.remove(); });
  all('script,foreignObject,iframe,animate,animateTransform,animateMotion,set').forEach(function(el){ el.remove(); });
  all('switch').forEach(function(el){ while (el.children.length > 1) el.lastElementChild.remove(); unwrap(el); });   // Illustrator bọc cả hình trong <switch>
  all('a').forEach(unwrap);
  all('image,use').forEach(function(el){
    var h = el.getAttribute('href') || el.getAttributeNS(XLINKNS, 'href') || '';
    if (!/^#/.test(h) && !(el.localName === 'image' && /^data:image\/(png|jpeg|jpg);/i.test(h))) el.remove();
  });
  var els = [root].concat(all('*'));
  function put(el, style, w){                            // mỗi khai báo: trọng số lớn hơn thắng, bằng nhau thì cái sau thắng
    var m = best.get(el); if (!m) best.set(el, m = {});
    Array.prototype.forEach.call(style, function(k){
      var ww = w + (style.getPropertyPriority(k) === 'important' ? 1e8 : 0);
      if (/^[a-z]/.test(k) && (!m[k] || ww >= m[k].w)) m[k] = { w:ww, v:style.getPropertyValue(k) };
    });
  }
  var rules = [];
  if (css.trim()) try{ var sh = new CSSStyleSheet(); sh.replaceSync(css); rules = Array.prototype.slice.call(sh.cssRules); }catch(_){/* trình duyệt cũ: giữ thuộc tính sẵn có */}
  rules.forEach(function(r){
    if (!r.selectorText || !r.style) return;
    r.selectorText.split(',').forEach(function(q){
      var w = (q.match(/#[\w-]+/g) || []).length * 1e4 + (q.match(/\.[\w-]+|\[[^\]]*\]|:[\w-]+/g) || []).length * 100 + (q.match(/(^|[\s>+~])[a-z]/gi) || []).length;
      els.forEach(function(el){ var hit = false; try{ hit = el.matches(q); }catch(_){/**/} if (hit) put(el, r.style, w); });
    });
  });
  els.forEach(function(el){
    if (el.style && el.style.length) put(el, el.style, 1e6);
    el.removeAttribute('style');
    Array.prototype.slice.call(el.attributes).forEach(function(at){       // sự kiện, và url() trỏ ra ngoài file (kể cả viết né bằng dấu gạch chéo ngược)
      if (/^on/i.test(at.name) || (/\\|url\(/i.test(at.value) && !/^\s*url\(\s*["']?#/i.test(at.value))) el.removeAttribute(at.name);
    });
    var m = best.get(el) || {};
    Object.keys(m).forEach(function(k){
      var v = m[k].v.replace(/url\("(#[^"]*)"\)/g, 'url($1)');
      if (/url\((?!#)/.test(v)) return;                  // tài nguyên ngoài file
      el.setAttribute(k, k === 'transform' ? v.replace(/(-?[\d.]+)(px|deg)/g, '$1') : v);   // thuộc tính transform không có đơn vị
    });
  });
  return root;
}

/* ---------- render màn hình + zoom mượt ---------- */
function renderDoc(){
  var host = $('docPage');
  if (!host) return;
  var svg = buildDocSvg(false);
  if (host.firstChild !== svg){ host.innerHTML = ''; host.appendChild(svg); }
  applyDZoom(); renderDocNote();
}
/* ---------- chữ in ra giấy có đọc được không ---------- */
// "Tự co cho vừa trang" co cả chữ. Cỡ thật trên giấy = cỡ gốc của tên trong box (2,9 mm) × tỉ lệ co, đổi ra pt; dưới 5 pt thì coi là khó đọc.
var MIN_PRINT_PT = 5;
function printedPt(){ return 2.9 * docView.scale * 72 / 25.4; }
// Trang đang hiện có vấn đề khi in -> { tag, note }: chữ quá nhỏ (kèm cách sửa hợp với chiều đang thiếu chỗ), hoặc sơ đồ bị cắt vì đã tắt tự co. null = ổn
function docIssue(){
  if (!docView.pos.size) return null;
  if (docView.cut) return { tag:t('docCut'), note:t('docCutNote') };
  if (printedPt() >= MIN_PRINT_PT) return null;
  var pt = printedPt().toLocaleString(LANG === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits:1 });
  var fixes = [doc.page !== 'A2' && 'fixPaper', docView.wide && doc.orient === 'P' && 'fixLand', docView.wide && 'fixStack', !docView.wide && 'fixAuto'].filter(Boolean);
  return { tag:tf('docTiny', { pt:pt }), note:tf('docTinyNote', { pt:pt, fixes:fixes.map(t).join('; ') }) };
}
function renderDocNote(){                                // nút nhắc trên thanh công cụ + dòng giải thích trong mục Trang
  var x = docIssue(), b = $('docWarn'), h = $('dpWarn');
  b.hidden = !x; if (x){ b.textContent = '⚠ ' + x.tag; b.title = x.note; }
  if (h){ h.hidden = !x; h.textContent = x ? x.note : ''; }
}
function docNoteTail(){ var x = docIssue(); return x ? ' · ' + x.note : ''; }     // nhắc lại ngay sau khi in / tải PDF
function renderDocAll(){ renderDoc(); renderDPanel(); renderDPage(); }
// Chọn box trong module trình bày (select() chuyển sang đây khi MOD === 'doc')
function dSelect(id, focusInput){
  sel = id;
  if (id) animNextBox(id, document.querySelector('#docPage .dbox[data-id="' + id + '"]') ? 'flash' : 'pop');   // box đã có: nháy viền; box mới: pop
  renderDoc(); renderDPanel();
  if (focusInput){ var f = $('dfD'); if (f) f.focus(); }
}
// Áp zoom: chỉ đổi kích thước svg (vector) — không dựng lại trang. Chiều cao theo trang thực tế (có thể dài hơn khổ giấy khi autoH)
function applyDZoom(){
  var svg = $('docPage').firstChild, P = docPageSize();
  if (svg){ svg.style.width = (P.w * PX_PER_MM * dzoom) + 'px'; svg.style.height = (docView.pageH * PX_PER_MM * dzoom) + 'px'; }
  var lbl = $('dzoomLbl'); if (lbl) lbl.textContent = Math.round(dzoom * 100) + '%';
}
function dFitScale(){                                    // tỉ lệ để cả trang nằm gọn trong khung nhìn
  var w = $('docWrap'), P = docPageSize();
  return Math.min((w.clientWidth - 2 * DOC_PAD - 4) / (P.w * PX_PER_MM), (w.clientHeight - 2 * DOC_PAD - 4) / (docView.pageH * PX_PER_MM));
}
function clampDZoom(z){                                  // 15%–400%; trang cao tự động dài hơn thế thì được thu tiếp tới mức vừa màn hình
  var f = dFitScale();
  return Math.min(4, Math.max(f > 0 ? Math.min(0.15, f) : 0.15, z));
}
function dZoomTo(z){ dzoomAnim = null; dzoom = clampDZoom(z); applyDZoom(); }
function dZoomFit(){
  var w = $('docWrap');
  dZoomTo(dFitScale());
  w.scrollLeft = 0; w.scrollTop = 0;
}
// Zoom MƯỢT quanh điểm (ax,ay) của viewport #docWrap — cùng cơ chế với tab Sơ đồ (ease-out, lăn dồn dập chỉ nâng target)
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

/* ---------- panel Box ---------- */
function setRowShift(id, v){
  var n = nodes.get(id), nv = Math.max(0, Math.round(v));
  if (nv === (n.rowShift || 0)) return;
  mutate(null, function(){ n.rowShift = nv; }, function(){ renderDoc(); renderDPanel(); });
}
function renderDPanel(){
  var p = $('dBoxBody');
  if (!sel || !nodes.has(sel)){ p.innerHTML = '<div class="hint">' + t('docEmptyHint') + '</div>'; return; }
  var n = nodes.get(sel), leaf = !n.children.length;
  var minR = n.parent ? rnum(nodes.get(n.parent).t) : 0, opts = '';
  for (var i = minR; i <= LMAX; i++) opts += '<option>' + LEVELS[i] + '</option>';
  var keys = doc.notes.map(function(x){ return x.key; }).filter(Boolean);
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
  fD.oninput = function(){ mutate('e:' + sel + ':d', function(){ n.dept = fD.value.toUpperCase(); }, renderDoc); };
  upperOnBlur(fD);
  var fC = $('dfC'); fC.value = n.title;
  fC.oninput = function(){ mutate('e:' + sel + ':c', function(){ n.title = fC.value; }, renderDoc); };
  var fLv = $('dfLv'); fLv.checked = !n.hideLv;
  fLv.onchange = function(){ mutate(null, function(){ n.hideLv = !fLv.checked; }, renderDoc); };
  var fP = $('dfP'); fP.value = n.person;
  fP.oninput = function(){ mutate('e:' + sel + ':p', function(){ n.person = fP.value; }, renderDoc); };
  var sT = $('dfT'); sT.value = n.t;
  sT.onchange = function(){ setT(sel, sT.value); };
  var fHc = $('dfHc'); fHc.value = leaf ? (n.hc == null ? '' : n.hc) : hcOf(sel);
  fHc.oninput = function(){ setHc(sel, fHc.value); };
  var fA = $('dfA'); fA.value = n.annot || '';
  fA.onchange = function(){ mutate(null, function(){ n.annot = fA.value; }, renderDoc); };
  var fS = $('dfStack');
  if (fS){ fS.checked = !!n.stack; fS.onchange = function(){ mutate(null, function(){ n.stack = fS.checked; }, renderDoc); }; }
  var fDesc = $('dfDesc'); fDesc.value = n.desc || '';
  fDesc.oninput = function(){ mutate('e:' + sel + ':desc', function(){ n.desc = fDesc.value; }, renderDoc); };
  $('dbUp').onclick    = function(){ setRowShift(sel, (n.rowShift || 0) - 1); };
  $('dbDown').onclick  = function(){ setRowShift(sel, (n.rowShift || 0) + 1); };
  $('dbChild').onclick = function(){ addChild(sel); };
  $('dbSib').onclick   = function(){ addSib(sel); };
  $('dbL').onclick     = function(){ moveSib(sel, -1); };
  $('dbR').onclick     = function(){ moveSib(sel, 1); };
  $('dbDel').onclick   = function(){ delNode(sel); };
}

/* ---------- panel Trang ---------- */
function docSet(key, fn){ mutate('doc:' + key, fn, renderDoc); }   // thiết lập trang: gõ liên tục cùng một ô gộp một snapshot
function renderDPage(){
  var p = $('dPageBody');
  function sel1(id, opts, val){
    return '<select id="' + id + '">' + opts.map(function(o){ return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
  }
  var codeFields = [['code', 'dcCode'], ['date', 'dcDate'], ['author', 'dcAuthor'], ['reviewer', 'dcReviewer'], ['approver', 'dcApprover']];
  var shows = [['legend', 'ckLegend'], ['code', 'ckCode'], ['notes', 'ckNotes'], ['hc', 'ckHc'], ['desc', 'ckDesc'], ['fit', 'ckFit']];
  p.innerHTML =
      '<div class="row2"><div><label>' + t('lblPage') + '</label>' + sel1('dpPage', [['A4', 'A4'], ['A3', 'A3'], ['A2', 'A2']], doc.page) + '</div>'
    + '<div><label>' + t('lblOrient') + '</label>' + sel1('dpOrient', [['L', t('orientL')], ['P', t('orientP')]], doc.orient) + '</div></div>'
    + '<div class="ck"><input type="checkbox" id="dpAutoH"><label for="dpAutoH" style="margin:0">' + t('ckAutoH') + '</label></div>'
    + '<div id="dpWarn" class="hint warn" hidden></div>'
    + '<div class="row2"><div><label>' + t('lblFont') + '</label>' + sel1('dpFont', [['app', t('fontApp')], ['arial', 'Arial'], ['times', 'Times New Roman']], doc.font) + '</div>'
    + '<div><label>' + t('lblScheme') + '</label>' + sel1('dpScheme', [['classic', t('schemeClassic')], ['pastel', t('schemePastel')]], doc.scheme) + '</div></div>'
    + (doc.font === 'app' ? '' : '<div class="hint" style="margin-top:4px">' + t('fontHint') + '</div>')
    + '<label>' + t('lblDocLang') + '</label>' + sel1('dpLang', [['vi', 'Tiếng Việt'], ['en', 'English']], doc.lang)
    + '<label>' + t('lblHeader') + '</label><input id="dpHeader" autocomplete="off" placeholder="' + t('phHeader') + '">'
    + '<label>' + t('lblLogo') + '</label><textarea id="dpLogo" rows="3" spellcheck="false" placeholder="' + xesc(t('phLogo')) + '"></textarea>'
    + (doc.logo && !docLogo(doc.logo) ? '<div class="hint warn">' + t('logoBadSaved') + '</div>' : '')
    + '<div class="hint">' + t('logoHint') + '</div>'
    + '<label>' + t('docCodeH') + '</label>'
    + codeFields.map(function(f){ return '<input id="dpc_' + f[0] + '" autocomplete="off" placeholder="' + t(f[1]) + '" style="margin-bottom:5px">'; }).join('')
    + '<label>' + t('notesH') + '</label><div id="dpNotes"></div>'
    + '<div class="row" style="margin-top:6px"><button id="dpAddNote">' + t('btnAddNote') + '</button></div>'
    + '<label>' + t('showH') + '</label>'
    + shows.map(function(s){ return '<div class="ck"><input type="checkbox" id="dps_' + s[0] + '"><label for="dps_' + s[0] + '" style="margin:0">' + t(s[1]) + '</label></div>'; }).join('');
  $('dpPage').onchange   = function(){ docSet('page',   function(){ doc.page   = $('dpPage').value;   }); };
  $('dpOrient').onchange = function(){ docSet('orient', function(){ doc.orient = $('dpOrient').value; }); };
  $('dpFont').onchange   = function(){ docSet('font',   function(){ doc.font   = $('dpFont').value;   }); };
  $('dpScheme').onchange = function(){ docSet('scheme', function(){ doc.scheme = $('dpScheme').value; }); };
  $('dpLang').onchange   = function(){ docSet('lang',   function(){ doc.lang   = $('dpLang').value;   }); };
  var ah = $('dpAutoH'); ah.checked = !!doc.autoH;
  ah.onchange = function(){ docSet('autoH', function(){ doc.autoH = ah.checked; }); };
  var lg = $('dpLogo'); lg.value = doc.logo;
  lg.oninput = function(){                                  // dán vào là hiện ngay, không cần rời ô
    var v = lg.value.trim();
    if (v.length > LOGO_MAX){ msg(tf('logoBig', { n:v.length.toLocaleString(), max:LOGO_MAX.toLocaleString() })); return; }
    if (v && !docLogo(v)){ msg(t('logoBad')); return; }
    docSet('logo', function(){ doc.logo = v; });
  };
  var h = $('dpHeader'); h.value = doc.header;
  h.oninput = function(){ docSet('header', function(){ doc.header = h.value; }); };
  codeFields.forEach(function(f){
    var el = $('dpc_' + f[0]); el.value = doc.code[f[0]];
    el.oninput = function(){ docSet('code.' + f[0], function(){ doc.code[f[0]] = el.value; }); };
  });
  shows.forEach(function(s){
    var ck = $('dps_' + s[0]); ck.checked = !!doc.show[s[0]];
    ck.onchange = function(){ docSet('show', function(){ doc.show[s[0]] = ck.checked; }); };
  });
  renderDNotes(); renderDocNote();
  $('dpAddNote').onclick = function(){
    mutate(null, function(){
      var used = doc.notes.map(function(x){ return x.key; }), k = 'A';
      while (used.indexOf(k) >= 0 && k < 'Z') k = String.fromCharCode(k.charCodeAt(0) + 1);
      doc.notes.push({ key:k, text:'' });
    }, function(){ renderDNotes(); renderDoc(); renderDPanel(); });
    var last = document.querySelector('#dpNotes .noteRow:last-child input.txt'); if (last) last.focus();
  };
}
// Sửa key/xóa ghi chú -> dropdown "Ghi chú" của panel Box cũng phải cập nhật
function renderDNotes(){
  var host = $('dpNotes'); host.innerHTML = '';
  doc.notes.forEach(function(nt, i){
    var row = document.createElement('div'); row.className = 'noteRow';
    var k = document.createElement('input'); k.className = 'k'; k.maxLength = 3; k.value = nt.key;
    var tx = document.createElement('input'); tx.className = 'txt'; tx.placeholder = t('phNoteText'); tx.value = nt.text;
    var del = document.createElement('button'); del.className = 'danger'; del.textContent = '✕'; del.title = t('tipDelNote');
    k.oninput  = function(){ docSet('note:' + i + ':k', function(){ nt.key = k.value.trim().slice(0, 3); }); renderDPanel(); };
    tx.oninput = function(){ docSet('note:' + i + ':t', function(){ nt.text = tx.value; }); };
    del.onclick = function(){ mutate(null, function(){ doc.notes.splice(i, 1); }, function(){ renderDNotes(); renderDoc(); renderDPanel(); }); };
    row.appendChild(k); row.appendChild(tx); row.appendChild(del); host.appendChild(row);
  });
}

/* ---------- kéo box lên/xuống đổi hàng (đường kẻ hàng hướng dẫn hiện trong lúc kéo) ---------- */
var rowDragNow = null;                                   // lượt kéo đang giữ chuột
function startRowDrag(id, e){
  var svg = $('docPage').firstChild, r = svg.getBoundingClientRect();
  rowDragNow = { id:id, y0:e.clientY, top:r.top, base:docView.rowBase.get(id), shift0:nodes.get(id).rowShift || 0, moved:false, dead:false };
  return rowDragNow;
}
// Ctrl+Z trong lúc giữ chuột: lượt kéo chết ngay (box đang giữ có thể không còn sau Undo). true = đã kéo đi, chỉ cần huỷ lượt kéo là đủ
function abortRowDrag(){
  var d = rowDragNow;
  if (!d) return false;
  d.dead = true; rowDragNow = null;
  if (!d.moved) return false;
  docRowDrag = null; renderDoc();
  return true;
}
// Kéo là một GESTURE: trong lúc kéo chỉ đổi vị trí xem trước trong view-state (docRowDrag.shift) và vẽ lại; document KHÔNG đổi.
// Thả chuột -> đúng MỘT mutate ghi rowShift (một bước Undo, dirty, cảnh báo chưa lưu); thả về chỗ cũ -> không ghi gì; huỷ -> bỏ xem trước.
function moveRowDrag(d, e){
  if (d.dead) return;
  if (!d.moved){ if (Math.abs(e.clientY - d.y0) < 6) return; d.moved = true; docRowDrag = { id:d.id, shift:d.shift0 }; renderDoc(); }
  var mm = (e.clientY - d.top) / (PX_PER_MM * dzoom);                 // toạ độ trang (mm)
  var chartY = (mm - docView.ty) / docView.scale;                     // toạ độ sơ đồ
  var target = Math.max(d.base, Math.round((chartY - DBOX.h / 2) / rowPitch()));
  var shift = target - d.base;
  if (shift !== docRowDrag.shift){ docRowDrag.shift = shift; renderDoc(); }
}
function endRowDrag(d){
  rowDragNow = null;
  if (!d.moved || d.dead) return;
  var shift = docRowDrag.shift; docRowDrag = null;
  if (shift !== d.shift0) mutate(null, function(){ nodes.get(d.id).rowShift = shift; }, function(){ renderDoc(); renderDPanel(); });
  else renderDoc();                                                  // về chỗ cũ: chỉ xoá đường kẻ hàng
}
function cancelRowDrag(d){                                           // pointercancel: bỏ xem trước, document nguyên vẹn
  rowDragNow = null;
  if (!d.moved || d.dead) return;
  docRowDrag = null; renderDoc();
}

/* ---------- in / PDF ---------- */
function docPrint(){                                     // khổ giấy: setPrintPage() ở 12-wiring (dùng chung với Ctrl+P)
  var x = docIssue();
  setPrintPage(); window.print();
  if (x) msg(x.note);
}
var _pdfLibs = null, _pdfFonts = {}, _localFonts = {}, _pdfFaces = {};
function netErr(what){ var e = new Error('không tải được ' + what); e.net = true; return e; }   // lỗi mạng: báo riêng, bấm lại là thử lại
var PDF_FONT_FILES = { DocSans:'LiberationSans', DocSerif:'LiberationSerif' };
var PDF_STYLES = [['Regular', 'normal'], ['Bold', 'bold'], ['Italic', 'italic'], ['BoldItalic', 'bolditalic']];
function loadScript(src){
  return new Promise(function(res, rej){
    var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function(){ s.remove(); rej(netErr(src)); };
    document.head.appendChild(s);
  });
}
function loadPdfLibs(){
  if (!_pdfLibs) _pdfLibs = loadScript('js/vendor/jspdf.umd.min.js').then(function(){ return loadScript('js/vendor/svg2pdf.umd.min.js'); })
    .catch(function(e){ _pdfLibs = null; throw e; });               // hỏng thì không nhớ: lần bấm sau tải lại
  return _pdfLibs;
}
function bufToB64(buf){
  var bin = '', u = new Uint8Array(buf);
  for (var i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(bin);
}
// Nạp 4 kiểu (thường/đậm/nghiêng/đậm-nghiêng) của họ font nhúng; chỉ tải một lần
function loadPdfFont(famName){
  if (!_pdfFonts[famName]) _pdfFonts[famName] = Promise.all(PDF_STYLES.map(function(st){
    var file = PDF_FONT_FILES[famName] + '-' + st[0] + '.ttf';
    return fetch('fonts/' + file).then(function(r){ if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .catch(function(){ throw netErr(file); })
      .then(function(buf){ return { file:file, style:st[1], buf:buf, b64:bufToB64(buf) }; });
  })).catch(function(e){ delete _pdfFonts[famName]; throw e; });
  return _pdfFonts[famName];
}
// Đăng ký đúng file font sắp nhúng với trình duyệt dưới bí danh dùng trong svg xuất ("DocSans" / "DocSerif"), TRƯỚC khi đo và dựng trang.
// Không có bước này trình duyệt không biết bí danh, tự thay bằng font khác hẹp hơn: ngắt dòng, co chữ và canh giữa trong PDF đều sai.
function registerPdfFaces(alias, fonts){
  if (typeof FontFace !== 'function' || !document.fonts) return Promise.resolve();
  var cur = _pdfFaces[alias];
  if (cur && cur.fonts === fonts) return Promise.resolve();
  return Promise.all(fonts.map(function(f){
    return new FontFace(alias, f.buf, { weight:/bold/.test(f.style) ? '700' : '400', style:/italic/.test(f.style) ? 'italic' : 'normal' }).load();
  })).then(function(faces){
    if (cur) cur.faces.forEach(function(x){ document.fonts.delete(x); });      // cùng bí danh, font khác (Arial thật thay cho Liberation hoặc ngược lại)
    faces.forEach(function(x){ document.fonts.add(x); });
    _pdfFaces[alias] = { fonts:fonts, faces:faces };
    _mctx = null;                                                 // canvas đo chữ nhớ font theo tên: lấy canvas mới
  });
}
// Font thật đang hiện trên màn hình (Arial / Times New Roman) lấy từ máy người dùng qua Local Font Access API (Chrome/Edge desktop,
// hỏi quyền một lần; phải gọi ngay trong cú bấm). Không có API / từ chối / thiếu một trong 4 kiểu / hộp xin quyền không được trả lời
// trong 20 s / file không phải TrueType -> null để dùng Liberation cùng metric. Chỉ cache kết quả có font; null thì lần bấm sau hỏi lại (quyền đã bị từ chối trả lời ngay).
var LOCAL_STYLES = [['Regular', 'normal'], ['Bold', 'bold'], ['Italic', 'italic'], ['Bold Italic', 'bolditalic']];
function loadLocalFont(family){
  if (!family || typeof window.queryLocalFonts !== 'function') return Promise.resolve(null);
  if (!_localFonts[family]) _localFonts[family] = Promise.race([
    window.queryLocalFonts().then(function(all){
      var found = LOCAL_STYLES.map(function(st){ return all.filter(function(f){ return f.family === family && f.style === st[0]; })[0]; });
      if (found.some(function(f){ return !f; })) return null;
      return Promise.all(found.map(function(f, i){
        return f.blob().then(function(bl){ return bl.arrayBuffer(); }).then(function(buf){
          var tag = new DataView(buf).getUint32(0);             // jsPDF chỉ đọc TrueType (glyf): 0x00010000 hoặc 'true'; OTF/CFF ('OTTO'), TTC ('ttcf') -> Liberation
          if (tag !== 0x00010000 && tag !== 0x74727565) throw new Error('not TrueType: ' + f.postscriptName);
          return { file:f.postscriptName + '.ttf', style:LOCAL_STYLES[i][1], buf:buf, b64:bufToB64(buf) };
        });
      }));
    }),
    new Promise(function(res){ setTimeout(function(){ res(null); }, 20000); })
  ]).then(function(r){ if (!r) delete _localFonts[family]; return r; }, function(){ delete _localFonts[family]; return null; });
  return _localFonts[family];
}
function docPdf(){
  var F = docFont(), b = $('bPdf'), local = null;
  b.disabled = true; b.classList.add('busy');                     // ba chấm chạy trên nút trong lúc nạp font / dựng PDF
  msg(t('msgPdfLoading'));
  var fontsP = loadLocalFont(F.local).then(function(lf){ local = lf; return lf || loadPdfFont(F.pdf); });   // hỏi font máy trước khi chờ thư viện (còn user activation)
  function render(fonts){ return registerPdfFaces(F.pdf, fonts).then(function(){ return draw(fonts); }); }
  function draw(fonts){                                          // dựng PDF với bộ font đã cho; font đăng ký dưới bí danh F.pdf mà svg xuất đang dùng
    var view = docView, P = docPageSize(), svg = buildDocSvg(true, F), PH = docView.pageH;   // dựng trước để biết chiều cao trang thực tế (autoH)
    docView = view;                                              // kích thước đo cho PDF không thay kích thước của trang đang hiện trên màn hình
    var pdf = new window.jspdf.jsPDF({ orientation:P.w > PH ? 'landscape' : 'portrait', unit:'mm', format:[P.w, PH] });
    fonts.forEach(function(f){ pdf.addFileToVFS(f.file, f.b64); pdf.addFont(f.file, F.pdf, f.style); });
    svg.setAttribute('width', P.w + 'mm'); svg.setAttribute('height', PH + 'mm');
    var holder = document.createElement('div');               // svg2pdf cần phần tử nằm trong DOM (đo chữ)
    holder.style.cssText = 'position:absolute;left:-10000px;top:0';
    holder.appendChild(svg); document.body.appendChild(holder);
    return pdf.svg(svg, { x:0, y:0, width:P.w, height:PH }).then(function(){ holder.remove(); return pdf; }, function(e){ holder.remove(); throw e; });
  }
  return Promise.all([loadPdfLibs(), fontsP]).then(function(r){ return render(r[1]); })
    .catch(function(e){ if (!local) throw e; local = null; return loadPdfFont(F.pdf).then(render); })   // font máy không đọc được (định dạng lạ) -> Liberation
    .then(function(pdf){
      pdf.save((doc.header.trim() || 'org-chart') + '.pdf');
      msg((local ? tf('msgPdfDoneLocal', { f:F.local }) : F.local ? tf('msgPdfDoneSubst', { f:F.local }) : t('msgPdfDone')) + docNoteTail());
    })
    .catch(function(e){                                           // mở thẳng index.html từ máy (file:) thì trình duyệt không cho đọc file font
      console.error(e); msg(t(!(e && e.net) ? 'msgPdfFail' : location.protocol === 'file:' ? 'msgPdfFile' : 'msgPdfNet'));
    })
    .then(function(){ b.disabled = false; b.classList.remove('busy'); });
}
