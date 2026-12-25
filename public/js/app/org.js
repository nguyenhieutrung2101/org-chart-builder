/* [app] Thao tác trên Sơ đồ tổ chức, dùng chung cho tab Sơ đồ và trang in. */
import { focusOn, foldNode, moveNode, newChild, newRoot, newSib, nextSib, removeNode, setLevel, setNode, subCount, unfocusFor } from '../core/org.js';
import { t, tf } from '../platform/lang.js';
import { msg, port } from './ports.js';
import { animNextBox, D, V } from './state.js';
import { mutate } from './store.js';
import { codeName, dispName, someNames, vname } from './text.js';

/* ---------- thêm box ----------
   Thêm xong thì chọn luôn box mới: port.select tự vẽ, kèm hiệu ứng, nên nó là bước "vẽ lại" của mutate. */
export function addRoot(){
  /** @type {string} */ var id;
  mutate(null, function(){ if (D.focusId) msg(t('msgUnfocusRoot')); id = newRoot(); }, function(){ port.select(id, true); });
}
/** @param {string} pid */
export function addChild(pid){
  /** @type {string} */ var id;
  var p = D.nodes.get(pid), typed = p.children.length ? null : p.hc;
  mutate(null, function(){ id = newChild(pid); showNew(id); }, function(){ port.select(id, true); });
  if (typed != null) msg(tf('msgHcHidden', { name: dispName(p), n: typed }));   // số tự nhập nhường chỗ cho tổng của các box con: nói ra
}
/** @param {string} id */
export function addSib(id){
  /** @type {string} */ var nid;
  mutate(null, function(){ nid = newSib(id); showNew(nid); }, function(){ port.select(nid, true); });
}
// Đang xem riêng một nhánh mà box mới nằm ngoài nhánh đó thì thôi xem riêng, nếu không bấm thêm mà chẳng thấy gì (trang in luôn vẽ đủ nên không cần)
/** @param {string} id */
function showNew(id){ if (V.mod === 'flow' && unfocusFor(id)) msg(t('msgUnfocusNew')); }

/* ---------- xoá, sửa ---------- */
/** @param {string} id */
export function delNode(id){
  var n = D.nodes.get(id), name = dispName(n), what = [];
  if (n.children.length && !port.ask(tf('cfmDelNode', { name: name, n: subCount(id) - 1 }))) return;
  var hit = mutate(null, function(){
    if (V.mod === 'flow') animNextBox(id, 'gone');       // bản sao mờ dần tại chỗ cũ
    V.sel = null;
    return removeNode(id);
  });
  // Xoá box có thể đổi người duyệt ở chỗ khác: gom hết vào một thông báo thay vì đổi im lặng
  if (hit.groups.length) what.push(tf('delGroups', { list: someNames(hit.groups.map(codeName)) }));
  if (hit.roles.boxes) what.push(tf('delRoles', { n: hit.roles.boxes, c: hit.roles.cells }));
  if (hit.moved.length) what.push(tf('delVline', { list: someNames(hit.moved.map(vname)), to: someNames(hit.moved.map(function(v){ return v.parent ? vname(D.vnodes.get(v.parent)) : t('delVlineNone'); })) }));
  if (what.length) msg(tf('msgDelNode', { name: name, what: what.join(' · ') }) + t('undoHint'));
}
const TYPED = ['dept', 'title', 'person', 'hc', 'desc'];       // các ô gõ: gõ liền tay vào cùng một ô là một bước Undo; ô còn lại mỗi lần bấm một bước
/** @param {string} id @param {keyof OrgNode} field @param {any} v @param {After} [after] */
export function editNode(id, field, v, after){ mutate(TYPED.indexOf(field) < 0 ? null : 'e:' + id + ':' + field, function(){ setNode(id, field, v); }, after); }
/** @param {string} id @param {Level} lv */
export function setT(id, lv){ mutate(null, function(){ var n = setLevel(id, lv); if (n) msg(tf('msgRaised', { n: n })); }); }
/** @param {string} id */
export function toggleStar(id){ mutate(null, function(){ setNode(id, 'star', !D.nodes.get(id).star); }); }
/** @param {string} id @param {OrgNode['br']} kind */
export function setBranch(id, kind){ mutate(null, function(){ setNode(id, 'br', kind || ''); }); }
/** @param {string} id @param {Dir} dir */
export function moveSib(id, dir){
  var sameKind = V.mod === 'doc';
  if (nextSib(id, dir, sameKind) >= 0) mutate(null, function(){ moveNode(id, dir, sameKind); });
}
// Trang in: đặt số hàng box bị đẩy xuống thêm
/** @param {string} id @param {number} v @param {After} [after] */
export function setRowShift(id, v, after){
  var nv = Math.max(0, Math.round(v));
  if (nv !== (D.nodes.get(id).rowShift || 0)) mutate(null, function(){ setNode(id, 'rowShift', nv); }, after);
}

/* ---------- gập nhánh, xem riêng một nhánh ---------- */
/** @param {string} id */
export function toggleCollapse(id){
  if (!D.nodes.get(id).children.length) return;
  mutate(null, function(){ if (foldNode(id)) msg(t('msgFocusCleared')); });
}
/** @param {string} id */
export function setFocus(id){ mutate(null, function(){ focusOn(id); }); }
export function clearFocus(){ mutate(null, function(){ focusOn(null); }); }
