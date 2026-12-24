/* [lõi] Trang in: khổ giấy, chỗ đứng của từng box và đường nối, tính theo mm. Vẽ ra hình là việc của ui/pagedraw.js. */
import { D, W } from './doc.js';
import { PAGE_MM } from './schema.js';

// w × h: kích thước box cố định (~5 dòng); gx: giữa các cột; gy: khoảng giữa hai HÀNG (thanh ngang ở giữa khoảng này,
// badge chữ cái nằm dưới thanh ngang); stub: đường dọc → cạnh trái box; sx: đường dọc lệch trái box cha; logoH: cao logo
export const DBOX    = { w:46, h:23, gx:5, gy:12, stub:4, sx:4, logoH:8 };
export function docPageSize(){
  var s = PAGE_MM[D.doc.page] || PAGE_MM.A4;
  return D.doc.orient === 'P' ? { w:s[0], h:s[1] } : { w:s[1], h:s[0] };
}
export function rowPitch(){ return DBOX.h + DBOX.gy; }

/* ---------- layout: HÀNG như kệ sách + cột theo cây con ----------
   Mọi box cao bằng nhau; hàng r nằm ở y = r × (h + gy). Hàng tự nhiên: con = cha + 1; box trong nhóm xếp dọc nối tiếp nhau
   (box sau nằm ngay dưới cây con của box trước). rowShift ≥ 0 của một box đẩy chính nó xuống thêm; mọi thứ bên dưới đùn theo.
   Bề ngang: con "dàn ngang" mỗi con một cột; con "xếp dọc" (stack) gom thành một cột — ngoài cùng bên trái nếu còn con
   dàn ngang, treo ngay dưới cha nếu chỉ có nhóm này. measure() memo bề rộng cây con, place() gán toạ độ tuyệt đối.
   Box cao cố định nên vị trí không phụ thuộc chữ bên trong. drag: { id, shift } = box đang được kéo sang hàng khác, dùng vị trí xem trước. */
/** @param {{ id: string, shift: number } | null} [drag] @returns {PageLayout} */
export function docLayout(drag){
  var bw = DBOX.w, bh = DBOX.h, PITCH = rowPitch();
  /** @typedef {{ w: number, bx: number, colsX?: number, groupW?: number }} Span */
  /** @type {Map<string, Span>} */ var meas = new Map();
  /** @type {PageLayout['pos']} */ var pos = new Map();
  /** @type {Map<string, number>} */ var row = new Map();
  /** @type {PageLayout['rowBase']} */ var rowBase = new Map();
  /** @param {string} id */
  function kids(id){
    var n = D.nodes.get(id);
    return { spread:n.children.filter(function(c){ return !D.nodes.get(c).stack; }),
             stacked:n.children.filter(function(c){ return D.nodes.get(c).stack; }) };
  }
  /** @param {string} id */
  function shiftOf(id){ return drag && drag.id === id ? drag.shift || 0 : D.nodes.get(id).rowShift || 0; }
  /** @param {string} id @param {number} base */
  function assignRows(id, base){                      // trả về hàng sâu nhất của cây con
    var r = base + shiftOf(id), k = kids(id), bottom = r;
    rowBase.set(id, base); row.set(id, r);
    k.spread.forEach(function(c){ bottom = Math.max(bottom, assignRows(c, r + 1)); });
    var next = r + 1;
    k.stacked.forEach(function(c){ var b = assignRows(c, next); bottom = Math.max(bottom, b); next = b + 1; });
    return bottom;
  }
  /** @param {string} id @returns {Span} */
  function measure(id){
    if (meas.has(id)) return meas.get(id);
    var k = kids(id), m;
    var sm = k.spread.map(measure), tm = k.stacked.map(measure);
    var stackW = tm.length ? Math.max.apply(null, tm.map(function(x){ return x.w; })) : 0;
    if (sm.length){
      var cols = (tm.length ? [DBOX.stub + stackW] : []).concat(sm.map(function(x){ return x.w; }));
      var colsW = cols.reduce(function(s, x){ return s + x; }, 0) + (cols.length - 1) * DBOX.gx;
      var w = Math.max(bw, colsW);
      m = { w:w, bx:(w - bw) / 2, colsX:(w - colsW) / 2, groupW:tm.length ? DBOX.stub + stackW : 0 };
    } else if (tm.length) m = { w:DBOX.sx + Math.max(bw, stackW), bx:DBOX.sx };
    else m = { w:bw, bx:0 };
    meas.set(id, m);
    return m;
  }
  /** @param {string} id @param {number} x */
  function place(id, x){
    var m = measure(id), k = kids(id);
    pos.set(id, { x:x + m.bx, y:row.get(id) * PITCH, w:bw, h:bh, row:row.get(id) });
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
  D.rootIds.forEach(function(r){ maxRow = Math.max(maxRow, assignRows(r, 0)); });
  D.rootIds.forEach(function(r){ place(r, x0); x0 += measure(r).w + DBOX.gx * 2; });
  return { pos:pos, rowBase:rowBase, maxRow:maxRow };
}
// Đường nối của một box cha tới các con, theo toạ độ đã đặt. Trả về mảng {pts, arrow}
/** @param {string} id @param {PageLayout['pos']} pos */
export function docEdges(id, pos){
  /** @type {{ pts: number[][], arrow?: boolean }[]} */ var out = [];
  var n = D.nodes.get(id), p = pos.get(id);
  var spread = n.children.filter(function(c){ return !D.nodes.get(c).stack; });
  var stacked = n.children.filter(function(c){ return D.nodes.get(c).stack; });
  var cxP = p.x + p.w / 2, bottom = p.y + p.h;
  /** @param {number} spineX @param {number} topY */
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

/* ---------- lệnh (gọi trong mutate) ---------- */
/** @param {string} path @param {any} v */
export function setPage(path, v){                // path: 'header', 'code.date', 'show.legend'…
  var at = path.split('.'), doc = /** @type {any} */ (W.doc), o = at[1] ? doc[at[0]] : doc;
  o[at[1] || at[0]] = v;
}
export function newNote(){                       // ghi chú mới lấy chữ cái còn trống đầu tiên
  var used = D.doc.notes.map(function(x){ return x.key; }), k = 'A';
  while (used.indexOf(k) >= 0 && k < 'Z') k = String.fromCharCode(k.charCodeAt(0) + 1);
  W.doc.notes.push({ key:k, text:'' });
}
/** @param {number} i @param {'key' | 'text'} field @param {string} v */
export function setNote(i, field, v){ W.doc.notes[i][field] = field === 'key' ? v.trim().slice(0, 3) : v; }
/** @param {number} i */
export function removeNote(i){ W.doc.notes.splice(i, 1); }
