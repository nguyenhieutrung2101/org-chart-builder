/* [lõi] Cây Sơ đồ tổ chức: đọc cây, tính vị trí box, và các lệnh sửa cây. */
import { D, newId, W } from './doc.js';
import { pruneNodeRoles } from './rules.js';
import { BH, BW, GX, GY, LEVELS, LMAX, PAD, rnum } from './schema.js';
import { pruneVlineOrphans } from './vline.js';

/* ---------- đọc cây ---------- */
/** @param {string} id */
export function subCount(id){
  var n = D.nodes.get(id), s = 1;
  n.children.forEach(function(c){ s += subCount(c); });
  return s;
}
/** @param {string} a @param {string} b */
function isAncestor(a, b){
  var p = D.nodes.get(b) && D.nodes.get(b).parent;
  while (p){ if (p === a) return true; p = D.nodes.get(p).parent; }
  return false;
}
// Trong cây con của id (không tính chính nó) có box nào đánh dấu ★ CBQLNS không?
/** @param {string | null} id */
export function hasStarBelow(id){
  if (!id || !D.nodes.has(id)) return false;
  var found = false;
  (function walk(x){
    if (found) return;
    D.nodes.get(x).children.forEach(function(c){
      if (found) return;
      if (D.nodes.get(c).star){ found = true; return; }
      walk(c);
    });
  })(id);
  return found;
}
// Định biên: box lá = số tự nhập (trống = 1, chính nó); box có con = 1 (chính nó) + tổng định biên các box con
/** @param {string} id @returns {number} */
export function hcOf(id){
  var n = D.nodes.get(id);
  if (!n.children.length) return n.hc == null ? 1 : n.hc;
  return 1 + n.children.reduce(function(s, c){ return s + hcOf(c); }, 0);
}
/** @param {Frozen<OrgNode>} n */
function siblings(n){ return n.parent ? D.nodes.get(n.parent).children : D.rootIds; }
// Những box đang hiện: bỏ phần nằm dưới box đã gập, và khi đang xem riêng một nhánh thì chỉ nhánh đó cùng các cấp trên của nó
export function visibleSet(){
  /** @type {Set<string>} */ var allow = null;
  if (D.focusId && D.nodes.has(D.focusId)){
    allow = new Set();
    var a = D.focusId;
    while (a){ allow.add(a); a = D.nodes.get(a).parent; }
    (function sub(id){
      allow.add(id);
      D.nodes.get(id).children.forEach(sub);
    })(D.focusId);
  }
  /** @type {Set<string>} */ var vis = new Set();
  /** @param {string} id */
  function walk(id){
    if (allow && !allow.has(id)) return;
    vis.add(id);
    var n = D.nodes.get(id);
    if (!n.collapsed) n.children.forEach(walk);
  }
  D.rootIds.forEach(walk);
  return vis;
}

/* ---------- vị trí box trên sơ đồ ---------- */
/** @returns {ChartLayout} */
export function layout(){
  var vis = visibleSet();
  /** @type {Map<string, number>} */ var rank = new Map();
  /** @type {Map<string, number>} */ var layer = new Map();
  /** @type {Set<number>} */ var codes = new Set();

  /** @param {string} id */
  function pass1(id){
    if (!vis.has(id)) return;
    var n = D.nodes.get(id);
    var p = (n.parent && vis.has(n.parent)) ? n.parent : null;
    var r = rnum(n.t); if (r < 0) r = rnum('CC');
    var k = (p && rank.get(p) === r) ? layer.get(p) + 1 : 1;
    rank.set(id, r); layer.set(id, k);
    codes.add(r * 1000 + k);
    n.children.forEach(pass1);
  }
  D.rootIds.forEach(pass1);

  var keys = Array.from(codes).sort(function(a,b){ return a-b; })
    .map(function(c){ return {r: Math.floor(c/1000), k: c%1000, code: c}; });
  /** @type {Map<number, number>} */ var rowOf = new Map(); keys.forEach(function(kk,i){ rowOf.set(kk.code, i); });

  /** @type {ChartLayout['row']} */ var row = new Map();
  /** @type {Map<string, number>} */ var X = new Map();
  var next = 0;
  /** @param {string} id @returns {number} */
  function pass2(id){
    var n = D.nodes.get(id);
    row.set(id, rowOf.get(rank.get(id)*1000 + layer.get(id)));
    var kids = n.children.filter(function(c){ return vis.has(c); });
    var x;
    if (!kids.length){ x = next++; }
    else {
      var xs = kids.map(pass2);
      x = (xs[0] + xs[xs.length-1]) / 2;
    }
    X.set(id, x); return x;
  }
  D.rootIds.forEach(function(r, i){
    if (!vis.has(r)) return;
    if (i && next) next += 0.5;
    pass2(r);
  });

  /** @type {ChartLayout['pos']} */ var pos = new Map();
  vis.forEach(function(id){
    pos.set(id, { x: PAD + X.get(id)*(BW+GX),
                  y: PAD + row.get(id)*(BH+GY) });
  });
  return { vis:vis, row:row, pos:pos, keys:keys };
}
/** @param {{ r: number, k: number }} kk */
export function keyLabel(kk){
  var L = LEVELS[kk.r];
  return kk.k === 1 ? L : (L + ' (' + kk.k + ')');
}
/** @param {Set<string>} vis */
export function paths(vis){
  /** @type {Frozen<OrgNode>[][]} */ var out = [];
  /** @param {string} id @param {Frozen<OrgNode>[]} acc */
  function dfs(id, acc){
    var n = D.nodes.get(id), a = acc.concat([n]);
    var kids = n.children.filter(function(c){ return vis.has(c); });
    if (!kids.length){ out.push(a); return; }
    kids.forEach(function(c){ dfs(c, a); });
  }
  D.rootIds.forEach(function(r){ if (vis.has(r)) dfs(r, []); });
  return out;
}

/* ---------- lệnh (gọi trong mutate) ----------
   Trường trình bày của box (trang in): hc định biên tự nhập (null = trống), annot chữ cái badge, desc mô tả chức năng, rowShift số hàng bị đẩy
   xuống thêm so với hàng tự nhiên (≥ 0), hideLv ẩn "(Tx)" sau chức danh, stack = xếp dọc thành nhóm cùng các box anh em cũng đánh dấu. */
/** @param {Frozen<OrgNode>} n */
function siblingsW(n){ return n.parent ? W.nodes.get(n.parent).children : W.rootIds; }      // như siblings, để đổi thứ tự
/** @param {string} dept @param {string} title @param {string} person @param {Level} lv @param {string | null} parent @param {string} [id] */
export function nn(dept, title, person, lv, parent, id){
  var nid = id || newId('n');
  W.nodes.set(nid, {id:nid, dept:dept, title:title, person:person, t:lv,
                  star:false, br:'', collapsed:false, parent:parent, children:[],
                  hc:null, annot:'', desc:'', rowShift:0, hideLv:false, stack:false});
  return nid;
}
export function newRoot(){                       // đang xem riêng một nhánh thì thôi xem riêng, nếu không box mới bị ẩn
  var id = nn('', '', '', 'CC', null);
  W.focusId = null; W.rootIds.push(id);
  return id;
}
/** @param {string} pid */
export function newChild(pid){
  var p = W.nodes.get(pid), id = nn('', '', '', LEVELS[Math.min(LMAX, rnum(p.t) + 1)], pid);
  p.collapsed = false; p.children.push(id);
  return id;
}
/** @param {string} id */
export function newSib(id){
  var n = D.nodes.get(id), nid = nn('', '', '', n.t, n.parent), arr = siblingsW(n);
  arr.splice(arr.indexOf(id) + 1, 0, nid);
  return nid;
}
/** @param {string} id */
export function unfocusFor(id){                  // box nằm ngoài nhánh đang xem riêng -> thôi xem riêng, để thấy được nó. true = vừa bỏ
  if (!D.focusId || visibleSet().has(id)) return false;
  W.focusId = null; return true;
}
// Sửa một trường của box. Tên phòng luôn IN HOA; định biên là số ≥ 0, để trống = không nhập
/** @param {string} id @param {keyof OrgNode} field @param {any} v */
export function setNode(id, field, v){
  if (field === 'dept') v = v.toUpperCase();
  if (field === 'hc') v = v === '' || v == null || !isFinite(+v) ? null : Math.max(0, Math.round(+v));
  /** @type {any} */ (W.nodes.get(id))[field] = v;
}
/** @param {string} id @param {Level} lv */
export function setLevel(id, lv){                // con thấp hơn cha mới -> nâng lên bằng cha. Trả về số box bị nâng
  var fixed = 0;
  W.nodes.get(id).t = lv;
  (function fix(pid){
    D.nodes.get(pid).children.forEach(function(c){
      var ch = W.nodes.get(c);
      if (rnum(ch.t) < rnum(D.nodes.get(pid).t)){ ch.t = D.nodes.get(pid).t; fixed++; }
      fix(c);
    });
  })(id);
  return fixed;
}
// Chỗ của box anh em sẽ đổi vị trí với id theo hướng dir (-1 | 1); -1 = hết chỗ. sameKind: chỉ tính box cùng nhóm. Trên trang in, box xếp dọc và
// box dàn ngang nằm ở hai nhóm riêng: đổi chỗ với box khác nhóm thì bấm mà không thấy gì đổi.
/** @param {string} id @param {Dir} dir @param {boolean} [sameKind] */
export function nextSib(id, dir, sameKind){
  var n = D.nodes.get(id), arr = siblings(n), j = arr.indexOf(id) + dir;
  while (sameKind && arr[j] && D.nodes.get(arr[j]).stack !== n.stack) j += dir;
  return j < 0 || j >= arr.length ? -1 : j;
}
/** @param {string} id @param {Dir} dir @param {boolean} [sameKind] */
export function moveNode(id, dir, sameKind){
  var arr = siblingsW(D.nodes.get(id)), i = arr.indexOf(id), j = nextSib(id, dir, sameKind);
  if (j >= 0){ arr[i] = arr[j]; arr[j] = id; }
}
/** @param {string} id */
export function foldNode(id){                    // gập / mở nhánh. true = phải thôi xem riêng, vì nhánh đang xem vừa bị gập vào trong
  var n = W.nodes.get(id), hid = !n.collapsed && !!D.focusId && isAncestor(id, D.focusId);
  if (hid) W.focusId = null;
  n.collapsed = !n.collapsed;
  return hid;
}
/** @param {string | null} id */
export function focusOn(id){                     // xem riêng một nhánh (null = xem tất cả), mở các cấp trên đang gập để thấy được nó
  W.focusId = id;
  for (var a = id && D.nodes.get(id).parent; a; a = D.nodes.get(a).parent) W.nodes.get(a).collapsed = false;
}
/** @param {string} id */
function wipe(id){
  D.nodes.get(id).children.forEach(wipe);
  W.nodes.delete(id);
}
// Xoá box cùng cả nhánh dưới nó, và mọi chỗ đang trỏ tới box vừa mất. Trả về những gì bị ảnh hưởng, để người dùng được báo thay vì bị đổi im lặng:
//   groups: nhóm FC mất CBQLNS · moved: người trên cây Ngành dọc đổi cấp trên · roles: { boxes, cells } box vai trò và số ô luật bị gỡ
/** @param {string} id */
export function removeNode(id){
  var arr = siblingsW(D.nodes.get(id));
  arr.splice(arr.indexOf(id), 1);
  wipe(id);
  if (D.focusId && !D.nodes.has(D.focusId)) W.focusId = null;
  var lost = W.fcGroups.filter(function(g){ return g.cbqlns && !D.nodes.has(g.cbqlns); });
  lost.forEach(function(g){ g.cbqlns = null; });
  return { groups:lost, moved:pruneVlineOrphans(), roles:pruneNodeRoles() };
}
