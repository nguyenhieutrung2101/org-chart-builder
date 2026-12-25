/* [lõi] Cây Ngành dọc: CBQLNS gắn dưới ai thì người đó là "ngành dọc" của họ. Người trên cây là tự gõ, hoặc lấy từ một box ★ bên Sơ đồ (orgId:
   chữ của box đó hiện trực tiếp, xem vdisp ở core/doc.js). */
import { D, newId, W } from './doc.js';
import { BH, BW, GX, PAD } from './schema.js';

export const VGY = 64;
export function vlayout(){
  /** @type {ChartLayout['pos']} */ var pos = new Map();
  var x = PAD;
  /** @param {string} id @param {number} depth @returns {number} */
  function walk(id, depth){
    var n = D.vnodes.get(id);
    if (!n.children.length){
      pos.set(id, { x: x, y: PAD + depth*(BH+VGY) });
      x += BW + GX;
      return pos.get(id).x;
    }
    var xs = n.children.map(function(c){ return walk(c, depth+1); });
    var cx = (xs[0] + xs[xs.length-1]) / 2;
    pos.set(id, { x: cx, y: PAD + depth*(BH+VGY) });
    return cx;
  }
  D.vroots.forEach(function(r){ walk(r, 0); });
  return pos;
}
/** @param {string} id */
export function vSubCount(id){
  var c = 1; D.vnodes.get(id).children.forEach(function(x){ c += vSubCount(x); });
  return c;
}

/* ---------- lệnh (gọi trong mutate) ---------- */
/** @param {Frozen<VNode>} n */
function vsiblings(n){ return n.parent ? W.vnodes.get(n.parent).children : W.vroots; }
/** @param {string} dept @param {string} title @param {string} person @param {string | null} orgId @param {string | null} parent */
export function vnn(dept, title, person, orgId, parent){
  var id = newId('v');
  W.vnodes.set(id, { id:id, dept:dept, title:title, person:person, orgId:orgId||null,
                   parent:parent||null, children:[] });
  return id;
}
export function newVRoot(){ var id = vnn('', '', '', null, null); W.vroots.push(id); return id; }
/** @param {string} pid @param {string} [orgId] */
export function newVChild(pid, orgId){ var id = vnn('', '', '', orgId, pid); W.vnodes.get(pid).children.push(id); return id; }
/** @param {string} id */
export function newVSib(id){
  var n = D.vnodes.get(id), nid = vnn('', '', '', null, n.parent), arr = vsiblings(n);
  arr.splice(arr.indexOf(id) + 1, 0, nid);
  return nid;
}
/** @param {string} id @param {'dept' | 'title' | 'person'} field @param {string} v */
export function setVnode(id, field, v){ W.vnodes.get(id)[field] = field === 'dept' ? v.toUpperCase() : v; }
/** @param {string} id @param {Dir} dir */
export function moveVnode(id, dir){              // đổi chỗ với người đứng cạnh; hết chỗ thì không làm gì
  var arr = vsiblings(D.vnodes.get(id)), i = arr.indexOf(id), j = i + dir;
  if (arr[j]){ arr[i] = arr[j]; arr[j] = id; }
}
/** @param {string} id */
export function removeVnode(id){
  var arr = vsiblings(D.vnodes.get(id));
  (function rm(x){ D.vnodes.get(x).children.forEach(rm); W.vnodes.delete(x); })(id);
  arr.splice(arr.indexOf(id), 1);
}
// Box bên Sơ đồ bị xoá -> gỡ người đã lấy từ box đó (cấp dưới của họ nối lên cấp trên). Trả về những người còn lại đã đổi cấp trên.
export function pruneVlineOrphans(){
  /** @type {Frozen<VNode>[]} */ var orphans = [];
  /** @type {string[]} */ var moved = [];
  D.vnodes.forEach(function(n){ if (n.orgId && !D.nodes.has(n.orgId)) orphans.push(n); });
  orphans.forEach(function(n){
    if (!D.vnodes.has(n.id)) return;
    var arr = n.parent && D.vnodes.has(n.parent) ? W.vnodes.get(n.parent).children : W.vroots;
    var i = arr.indexOf(n.id);
    var kids = n.children.slice();
    kids.forEach(function(c){ W.vnodes.get(c).parent = n.parent; if (moved.indexOf(c) < 0) moved.push(c); });
    if (i >= 0) arr.splice(i, 1, ...kids);
    W.vnodes.delete(n.id);
  });
  return moved.filter(function(c){ return D.vnodes.has(c); }).map(function(c){ return D.vnodes.get(c); });
}
