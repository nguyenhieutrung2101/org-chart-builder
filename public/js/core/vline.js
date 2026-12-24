/* [lõi] Cây Ngành dọc: CBQLNS gắn dưới ai thì người đó là "ngành dọc" của họ. Người trên cây là tự gõ, hoặc lấy từ một box ★ bên Sơ đồ (orgId:
   chữ của box đó hiện trực tiếp, xem vdisp ở core/doc.js). */
import { D, newId } from './doc.js';
import { BH, BW, GX, PAD } from './schema.js';

export const VGY = 64;
export function vlayout(){
  var pos = new Map(), x = PAD;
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
export function vSubCount(id){
  var c = 1; D.vnodes.get(id).children.forEach(function(x){ c += vSubCount(x); });
  return c;
}
function vsiblings(n){ return n.parent ? D.vnodes.get(n.parent).children : D.vroots; }

/* ---------- lệnh (gọi trong mutate) ---------- */
export function vnn(dept, title, person, orgId, parent){
  var id = newId('v');
  D.vnodes.set(id, { id:id, dept:dept, title:title, person:person, orgId:orgId||null,
                   parent:parent||null, children:[] });
  return id;
}
export function newVRoot(){ var id = vnn('', '', '', null, null); D.vroots.push(id); return id; }
export function newVChild(pid, orgId){ var id = vnn('', '', '', orgId, pid); D.vnodes.get(pid).children.push(id); return id; }
export function newVSib(id){
  var n = D.vnodes.get(id), nid = vnn('', '', '', null, n.parent), arr = vsiblings(n);
  arr.splice(arr.indexOf(id) + 1, 0, nid);
  return nid;
}
export function setVnode(id, field, v){ D.vnodes.get(id)[field] = field === 'dept' ? v.toUpperCase() : v; }
export function moveVnode(id, dir){              // đổi chỗ với người đứng cạnh; hết chỗ thì không làm gì
  var arr = vsiblings(D.vnodes.get(id)), i = arr.indexOf(id), j = i + dir;
  if (arr[j]){ arr[i] = arr[j]; arr[j] = id; }
}
export function removeVnode(id){
  var arr = vsiblings(D.vnodes.get(id));
  (function rm(x){ D.vnodes.get(x).children.forEach(rm); D.vnodes.delete(x); })(id);
  arr.splice(arr.indexOf(id), 1);
}
// Box bên Sơ đồ bị xoá -> gỡ người đã lấy từ box đó (cấp dưới của họ nối lên cấp trên). Trả về những người còn lại đã đổi cấp trên.
export function pruneVlineOrphans(){
  var orphans = [], moved = [];
  D.vnodes.forEach(function(n){ if (n.orgId && !D.nodes.has(n.orgId)) orphans.push(n); });
  orphans.forEach(function(n){
    if (!D.vnodes.has(n.id)) return;
    var arr = n.parent && D.vnodes.has(n.parent) ? D.vnodes.get(n.parent).children : D.vroots;
    var i = arr.indexOf(n.id);
    var kids = n.children.slice();
    kids.forEach(function(c){ D.vnodes.get(c).parent = n.parent; if (moved.indexOf(c) < 0) moved.push(c); });
    if (i >= 0) arr.splice.apply(arr, [i, 1].concat(kids));
    D.vnodes.delete(n.id);
  });
  return moved.filter(function(c){ return D.vnodes.has(c); }).map(function(c){ return D.vnodes.get(c); });
}
