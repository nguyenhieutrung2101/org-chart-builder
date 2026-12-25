/* [giao diện] Vẽ trang in thành SVG theo mm: tiêu đề, logo, mã văn bản, ghi chú, bảng màu cấp, sơ đồ, mô tả chức năng. Chỗ đứng của từng box do
   core/page.js tính. Box cao cố định, chữ tự co cho vừa.
   Các lớp từ dưới lên: nền trắng, đầu trang, sơ đồ (đường nối, mũi tên, box, mô tả). Trên màn hình các phần tử được giữ lại giữa hai lần vẽ,
   chỉ phần có nét đổi mới dựng lại (keyed), và box dời chỗ chỉ đổi transform. PDF luôn dựng mới hoàn toàn, box vẽ thẳng ở toạ độ thật. */
import { hcOf } from '../core/org.js';
import { DBOX, docEdges, docLayout, docPageSize, rowPitch } from '../core/page.js';
import { TCOLOR, TCOLOR_CLASSIC } from '../core/schema.js';
import { DOC_FONTS, textW } from '../platform/fonts.js';
import { t } from '../platform/lang.js';
import { STR } from '../platform/strings.js';
import { D, takeAnim, V } from '../app/state.js';
import { INK, keyed, put, putClass, sv, SVGNS } from './dom.js';
import { docLogo, logoImage } from './logo.js';

export const DOC_M   = 10;                                        // lề trang (mm)
export const BADGE   = { s:4.2, up:4.6 };                          // badge chữ cái: cạnh s, đỉnh cách mép trên box "up" (hở ~1.2 mm với thanh ngang)

/* ---------- font, màu, chữ của trang ---------- */
function docColors(){ return D.doc.scheme === 'pastel' ? TCOLOR : TCOLOR_CLASSIC; }
export function docFont(){ return DOC_FONTS[D.doc.font] || DOC_FONTS.app; }
// Chữ IN TRÊN TRANG (khối mã văn bản, bảng màu cấp, "Ghi chú") theo ngôn ngữ của tài liệu (doc.lang, lưu trong file), không theo người đang mở
/** @param {TextKey} k */
function docT(k){ return STR[D.doc.lang][k]; }
/** @param {string} L */
function docLevelName(L){ return L === 'ĐB' ? docT('lvlDB') : L === 'CC' ? docT('lvlCC') : L; }
// Ngắt dòng theo từ (từ đơn dài hơn dòng thì bẻ theo ký tự); giữ xuống dòng của người dùng
/** @param {string} str @param {number} maxW @param {number} size @param {string} weight @param {string} style @param {string} fam */
function wrapText(str, maxW, size, weight, style, fam){
  /** @type {string[]} */ var out = [];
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
/** @param {string} str @param {number} maxW @param {number} size @param {number} minSize @param {number} maxLines @param {string} weight @param {string} style @param {string} fam */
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
/** @param {Frozen<OrgNode>} n @param {string} fam @param {number} W */
function boxContent(n, fam, W){
  var maxW = W - 3, limit = DBOX.h - 3.2, f = 1, c;
  /** @param {number} f */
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
// o: size, weight, style, anchor, fill, cls, under (tên font: có thì gạch chân, vẽ bằng <line> thật vì svg2pdf không hiểu text-decoration)
/** @param {Element} parent @param {number} x @param {number} y @param {string} str @param {TextStyle} o */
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

/* ---------- từng phần của trang ---------- */
/** @returns {PageDom} */
function newPage(){
  var svg = sv('svg', { xmlns:SVGNS }), bg = sv('rect', { x:0, y:0, fill:'#fff' }, svg), chart = sv('g', { class:'dchart' }, svg);
  return { svg:svg, bg:bg, chart:chart, lines:sv('g', null, chart), arrows:sv('g', null, chart), boxes:sv('g', null, chart), descs:sv('g', null, chart), head:null, wraps:new Map() };
}
/** @type {PageDom | null} */
let shown = null;                                          // trang đang hiện trên màn hình
// Đầu trang. Trả về { g, top: đáy tiêu đề, bottom: đáy phần thấp nhất, blocks: các vùng đã dùng (mã văn bản + ghi chú, bảng màu) để sơ đồ né }
/** @param {{ w: number, h: number }} P @param {string} fam @param {Record<string, string>} COL @param {Logo | null} logo @param {boolean} forExport @returns {PageDom['head']} */
function drawHead(P, fam, COL, logo, forExport){
  var g = sv('g', { class:'dhead' }), M = DOC_M, y = M, blocks = [];
  var lgW = 22, lgH = 4.4, lx = P.w - M - lgW;        // bảng màu cấp: góc phải
  var logoW = 0, logoH = 0;
  if (logo){                                          // logo cố định 8 mm cao ở góc trái trên, không co theo trang; chỉ thu lại khi dài hơn cả bề ngang trang
    logoH = DBOX.logoH; logoW = logoH * logo.ratio;
    if (logoW > P.w - 2 * M){ logoH *= (P.w - 2 * M) / logoW; logoW = P.w - 2 * M; }
  }
  var header = D.doc.header.trim();
  if (header){                                        // một dòng 5.5 mm giữa trang; dài hơn chỗ trống thì xuống dòng rồi co (tới 4.2 mm), không tràn lề, không đè logo
    var tw = P.w - 2 * (M + (logo ? logoW + 4 : 0));  // canh giữa trang nên chỗ trống tính đối xứng
    if (tw < P.w * 0.35 && textW(header, 5.5, 'bold', 'normal', fam) > tw){ y = M + logoH + 2; tw = P.w - 2 * M; }   // cạnh logo quá hẹp: tiêu đề xuống dưới logo
    var ti = fitLines(header, tw, 5.5, 4.2, 2, 'bold', 'normal', fam), tlh = ti.size * 1.25;
    ti.lines.forEach(function(ln, i){ svText(g, P.w / 2, y + 5 + i * tlh, ln, { size:ti.size, weight:'bold', anchor:'middle' }); });
    y += 9 + (ti.lines.length - 1) * tlh;
  }
  var leftY = y, rightY = y, x0 = M, leftW = 0;
  var freeW = (D.doc.show.legend ? lx - 5 : P.w - M) - M;   // bề ngang cho mã văn bản + ghi chú: chừa bảng màu ở góc phải; dòng dài hơn thì xuống dòng
  if (logo){
    g.appendChild(logoImage(logo, forExport, { x:M, y:M, width:logoW, height:logoH }));
    leftY = Math.max(leftY, M + logoH + 3); leftW = Math.max(leftW, logoW);
    if (M + logoW > lx - 3) rightY = Math.max(rightY, M + logoH + 3);   // logo dài chạm bảng màu: bảng màu bắt đầu dưới logo
  }
  if (D.doc.show.code){
    /** @type {[TextKey, keyof PageSetup['code']][]} */ var labels = [['dcCode', 'code'], ['dcDate', 'date'], ['dcAuthor', 'author'], ['dcReviewer', 'reviewer'], ['dcApprover', 'approver']];
    var lw = 0, cy = leftY + 3;
    labels.forEach(function(l){ lw = Math.max(lw, textW(docT(l[0]), 2.7, 'normal', 'italic', fam)); });
    labels.forEach(function(l){
      var v = D.doc.code[l[1]], vl = v ? wrapText(v, freeW - lw - 4, 2.7, 'normal', 'italic', fam) : [];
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
  if (D.doc.show.notes && D.doc.notes.length){
    svText(g, x0 + 1.5, leftY + 2.8, docT('notesH') + ':', { size:2.8, weight:'bold', style:'italic', under:fam });
    leftY += 4.6;
    D.doc.notes.forEach(function(nt){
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
  if (D.doc.show.legend){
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
/** @param {string} id @param {number} x @param {number} y @param {string} hc @param {string} fam @param {Record<string, string>} COL */
function drawBox(id, x, y, hc, fam, COL){
  var n = D.nodes.get(id), w = DBOX.w, h = DBOX.h, c = boxContent(n, fam, w), gb = sv('g', { class:'dbox', 'data-id':id });
  sv('rect', { class:'bg', x:x, y:y, width:w, height:h, fill:COL[n.t] || '#fff', stroke:INK, 'stroke-width':0.35 }, gb);
  var cx = x + w / 2, cur = y + (h - c.contentH) / 2, firstTop = cur;
  /** @type {['dept' | 'title' | 'person', string | null, string | null][]} */ var specs = [['dept', 'bold', null], ['title', 'bold', null], ['person', null, 'italic']];
  specs.forEach(function(spec){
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
/** @param {number[][]} pts */
function arrowPath(pts){
  var a = pts[pts.length - 1], b = pts[pts.length - 2], dx = a[0] - b[0], dy = a[1] - b[1], len = Math.hypot(dx, dy) || 1;
  var ux = dx / len, uy = dy / len, A = 1.9, hx = -uy * A * 0.55, hy = ux * A * 0.55;
  return 'M' + a[0] + ' ' + a[1] + 'L' + (a[0] - ux * A + hx) + ' ' + (a[1] - uy * A + hy) + 'L' + (a[0] - ux * A - hx) + ' ' + (a[1] - uy * A - hy) + 'Z';
}
const DESC = { size:2.5, line:3.3, pad:1.6 };              // khối mô tả chức năng: cỡ chữ, cao dòng, đệm (mm)
/** @param {string} text @param {string} fam */
function descLines(text, fam){                           // dòng bắt đầu bằng "#" là tiêu đề
  /** @type {DescLine[]} */ var out = [];
  text.split('\n').forEach(function(raw){
    var head = /^#\s?/.test(raw);
    wrapText(raw.replace(/^#\s?/, ''), DBOX.w - 2 * DESC.pad, DESC.size, head ? 'bold' : 'normal', 'normal', fam).forEach(function(s){ out.push({ s:s, head:head }); });
  });
  return out;
}
/** @param {string} id @param {number} x @param {number} y @param {number} height @param {DescLine[]} lines @param {string} fam */
function drawDesc(id, x, y, height, lines, fam){
  var gd = sv('g', { class:'ddesc', 'data-id':id });
  sv('rect', { x:x, y:y, width:DBOX.w, height:height, fill:'#fff', stroke:INK, 'stroke-width':0.3 }, gd);
  lines.forEach(function(ln, i){
    svText(gd, x + DESC.pad, y + DESC.pad + DESC.line * (i + 0.8), ln.s, { size:DESC.size, weight:ln.head ? 'bold' : null, under:ln.head ? fam : null });
  });
  return gd;
}

/* ---------- cả trang ---------- */
// Trả về { svg, view }. view = số đo của lần vẽ này: tỉ lệ co sơ đồ, gốc sơ đồ trong trang, vị trí box, hàng tự nhiên, chiều cao trang thật…
// forExport = true: trang mới cho PDF, không highlight / đường kẻ hàng, font-family = tên font nhúng (svg2pdf tra theo tên đã addFont).
// font: bộ font đã nạp cho PDF (mặc định là font đang chọn). forExport = false: vẽ lên trang đang hiện.
/** @param {boolean} forExport @param {DocFont} [font] @returns {{ svg: SVGElement, view: PageView }} */
export function buildDocSvg(forExport, font){
  var P = docPageSize(), M = DOC_M, F = font || docFont(), fam = forExport ? F.pdf : F.css, COL = docColors();
  var pg = forExport ? newPage() : shown && shown.svg.isConnected ? shown : (shown = newPage()), svg = pg.svg, none = function(){ return ''; };
  /** @param {{ el: Element }} k @param {number} x @param {number} y */
  function at(k, x, y){ if (!forExport) put(k.el, 'transform', 'translate(' + x + ' ' + y + ')'); }     // màn hình: vẽ ở gốc rồi dời
  put(svg, 'font-family', fam); put(pg.bg, 'width', P.w);
  var logo = D.doc.logo ? docLogo(D.doc.logo) : null, hm = JSON.stringify([fam, P, D.doc.header, D.doc.code, D.doc.notes, D.doc.show, D.doc.lang, D.doc.scheme]);
  if (!pg.head || pg.head.mark !== hm || pg.head.logo !== logo){
    if (pg.head) pg.head.g.remove();
    pg.head = drawHead(P, fam, COL, logo, forExport); pg.head.mark = hm; pg.head.logo = logo;
    svg.insertBefore(pg.head.g, pg.chart);
  }

  // ---- sơ đồ ----
  var g = pg.chart, blocks = pg.head.blocks;
  var L = docLayout(forExport ? null : V.rowDrag), pos = L.pos, ids = Array.from(pos.keys()), H = DBOX.h, PITCH = rowPitch();
  if (pg.extra){ pg.extra.remove(); pg.extra = null; }   // dòng nhắc "chưa có box" hoặc đường kẻ hàng của lần vẽ trước
  /** @type {PageView} */ var view = { scale:1, tx:0, ty:0, pos:pos, rowBase:L.rowBase, maxRow:L.maxRow, pageH:P.h, chartW:0 };
  if (!ids.length){
    [pg.lines, pg.arrows, pg.boxes, pg.descs].forEach(function(layer){ keyed(layer, [], none, null); });
    put(svg, 'viewBox', '0 0 ' + P.w + ' ' + P.h); put(pg.bg, 'height', P.h); g.removeAttribute('transform');
    pg.extra = svText(svg, P.w / 2, pg.head.bottom + 20, t('docNoTree'), { size:4, anchor:'middle', fill:'#8C857A' });
    return { svg:svg, view:view };
  }
  /** @type {Area[]} */ var items = [];                    // hình chữ nhật (mm sơ đồ) của box + badge và của từng đoạn đường kẻ
  var minX = Infinity, maxX = -Infinity;
  /** @type {Map<string, string>} */ var lines = new Map();         // box cha -> nét vẽ các đường nối tới con của nó
  /** @type {Map<string, string>} */ var arrows = new Map();        // và các mũi tên ở đầu những đường đó
  ids.forEach(function(id){
    var p = pos.get(id), n = D.nodes.get(id), d = '', a = '';
    var l = p.x - (n.children.some(function(c){ return D.nodes.get(c).stack; }) ? DBOX.sx : 0), r = p.x + p.w;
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
  var descTop = maxY + 8, descH = 0;
  /** @type {PageDom['wraps']} */ var wraps = new Map();
  if (D.doc.show.desc) ids.forEach(function(id){
    var text = D.nodes.get(id).desc, k = fam + '\n' + text, old = pg.wraps.get(id);
    if (!text || !text.trim()) return;
    var w = old && old.k === k ? old : { k:k, lines:descLines(text, fam) };
    wraps.set(id, w); descH = Math.max(descH, w.lines.length * DESC.line + 2 * DESC.pad);
  });
  pg.wraps = wraps;
  var chartW = maxX - minX, chartH = wraps.size ? descTop + descH : maxY, availW = P.w - 2 * M;
  // Sơ đồ bắt đầu ngay dưới tiêu đề và tận dụng khoảng trống giữa ghi chú / bảng màu. Chỉ khi một box (kể cả badge)
  // hoặc một ĐOẠN ĐƯỜNG KẺ thực sự chạm vào khối đó mới đẩy cả sơ đồ xuống vừa đủ để phần chạm nằm dưới khối
  // (lặp lại vì tỉ lệ co phụ thuộc chỗ còn lại theo chiều cao). Sơ đồ hẹp thì box gốc đứng ngang hàng với ghi chú.
  var chartTop = pg.head.top + 2, s = 1, tx = 0;
  /** @param {number} top */
  function geom(top){
    var availH = P.h - M - top;
    s = D.doc.show.fit ? Math.min(1, availW / chartW, D.doc.autoH ? 1 : availH / chartH) : 1;
    tx = M + (availW - chartW * s) / 2 - minX * s;
  }
  /** @param {number} top */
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
  var pageH = D.doc.autoH ? Math.max(P.h, Math.ceil(chartTop + chartH * s + M)) : P.h;
  put(svg, 'viewBox', '0 0 ' + P.w + ' ' + pageH); put(pg.bg, 'height', pageH);
  put(g, 'transform', 'translate(' + tx + ' ' + chartTop + ') scale(' + s + ')');
  view = { scale:s, tx:tx, ty:chartTop, pos:pos, rowBase:L.rowBase, maxRow:L.maxRow, pageH:pageH, chartW:chartW, blocks:blocks,
              wide: availW / chartW <= s, cut: chartW * s > P.w + 0.1 || chartTop + chartH * s > pageH + 0.1 };   // wide: bề ngang là chỗ đang thiếu; cut: có phần nằm ngoài trang

  // đường kẻ hàng hướng dẫn khi đang kéo box đổi hàng (chỉ trên màn hình)
  if (!forExport && V.rowDrag){
    var gg = pg.extra = sv('g', { class:'drows' + (V.rowDrag.shown ? '' : ' in') }), cur = pos.get(V.rowDrag.id).row;   // hiện dần lần đầu trong lượt kéo
    V.rowDrag.shown = true; g.insertBefore(gg, pg.lines);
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

  /** @param {string} id */
  function hc(id){ return D.doc.show.hc ? String(hcOf(id)) : ''; }
  keyed(pg.boxes, ids, function(id){                       // dấu của box = mọi thứ drawBox đọc
    var n = D.nodes.get(id); return [fam, COL[n.t], n.t, n.dept, n.title, n.person, n.hideLv, n.annot, hc(id)].join('\u0001');
  }, function(id){
    var p = pos.get(id); return forExport ? drawBox(id, p.x, p.y, hc(id), fam, COL) : drawBox(id, 0, 0, hc(id), fam, COL);
  }).forEach(function(k, id){
    var p = pos.get(id); at(k, p.x, p.y);
    if (!forExport) putClass(k.el, 'dbox' + (id === V.sel ? ' sel' : '') + (V.rowDrag && V.rowDrag.id === id ? ' drag' : ''), takeAnim(id));
  });
  keyed(pg.descs, Array.from(wraps.keys()), function(id){ return descH + '\n' + wraps.get(id).k; }, function(id){
    return forExport ? drawDesc(id, pos.get(id).x, descTop, descH, wraps.get(id).lines, fam) : drawDesc(id, 0, 0, descH, wraps.get(id).lines, fam);
  }).forEach(function(k, id){ at(k, pos.get(id).x, descTop); });
  return { svg:svg, view:view };
}
