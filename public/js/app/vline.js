/* [app] Thao tác trên cây Ngành dọc. Thêm ai thì chọn luôn người đó. */
import { vdisp } from '../core/doc.js';
import { moveVnode, newVChild, newVRoot, newVSib, removeVnode, setVnode, vSubCount } from '../core/vline.js';
import { t, tf } from '../platform/lang.js';
import { msg, port } from './ports.js';
import { animNextBox, D, V } from './state.js';
import { mutate } from './store.js';
import { dispName } from './text.js';

export function vAddRoot(){ mutate(null, function(){ V.vsel = newVRoot(); }); }
/** @param {string} pid */
export function vAdd(pid){ mutate(null, function(){ V.vsel = newVChild(pid); }); }
/** @param {string} id */
export function vAddSib(id){ mutate(null, function(){ V.vsel = newVSib(id); }); }
/** @param {string} nid */
export function vImport(nid){                    // lấy một box ★ từ Sơ đồ. Vẫn chọn cấp trên: lấy tiếp người thứ hai, thứ ba vào cùng cấp trên đó
  if (!nid || !D.nodes.has(nid)){ msg(t('msgPickStar')); return; }
  if (!V.vsel || !D.vnodes.has(V.vsel)){ msg(t('msgPickVParent')); return; }
  mutate(null, function(){ animNextBox(newVChild(V.vsel, nid), 'pop'); });
}
/** @param {string} id @param {'dept' | 'title' | 'person'} field @param {string} v @param {After} [after] */
export function vEdit(id, field, v, after){ mutate('v:' + id + ':' + field, function(){ setVnode(id, field, v); }, after); }
/** @param {string} id @param {Dir} dir */
export function vMove(id, dir){ mutate(null, function(){ moveVnode(id, dir); }); }
/** @param {string} id */
export function vDel(id){
  if (D.vnodes.get(id).children.length && !port.ask(tf('cfmDelNode', { name: vBoxName(id), n: vSubCount(id) - 1 }))) return;
  mutate(null, function(){ V.vsel = null; removeVnode(id); });
}
/** @param {string} id */
function vBoxName(id){ return dispName(vdisp(D.vnodes.get(id))); }
