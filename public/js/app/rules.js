/* [app] Thao tác trên tab Định nghĩa luồng. Mọi thao tác trên ô đều áp cho bộ luật đang xem (V.curCig, '' = Chung) và chế độ đang chọn. */
import { cellScopes, cigById, ownCell, roleById, ruleCell } from '../core/doc.js';
import { dropOwnCell, dropOwnCells, moveScope, newCig, newRole, ownCount, placeRole, removeCig, removeRole, setCig, setMode, setRole, setSelf, takeRole, usageCount } from '../core/rules.js';
import { FIXED_CBQLNS, NONE, SCOPES } from '../core/schema.js';
import { t, tf } from '../platform/lang.js';
import { msg, port } from './ports.js';
import { animNextBox, D, V } from './state.js';
import { mutate } from './store.js';
import { cigCode, colLabel, flowLabel, roleBoxName } from './text.js';

/* ---------- ô luật ---------- */
/** @param {Flow} flow @param {Step} col @param {Scope} scope */
export function chipKey(flow, col, scope){ return 'chip:' + flow + ':' + col + ':' + scope; }   // id cho takeAnim của chip trong ô
/** @param {Flow} flow @param {Step} col @param {string} rid */
export function dropRole(flow, col, rid){
  if (FIXED_CBQLNS[flow] === col){ msg(t('msgCellFixed')); return; }
  if (!roleById(rid)) return;
  // Ô đang chia theo phạm vi -> điền vào phạm vi còn trống đầu tiên; đủ hết thì từ chối (không xoá người của nhánh khác).
  // Ô trống, hoặc ô có box "Tất cả" -> "Tất cả"; thay người đang có thì nói rõ đã thay ai.
  var cur = ruleCell(V.curCig, flow, col) || {}, was = cur.ALL && cur.ALL !== rid ? roleById(cur.ALL) : null;
  /** @type {Scope} */ var placed = 'ALL';
  if (!cur.ALL && cellScopes(cur).length){
    placed = SCOPES.filter(function(s){ return s !== 'ALL' && !cur[s]; })[0];
    if (!placed){ msg(t('msgCellFull')); return; }
  }
  mutate(null, function(){ placeRole(V.curCig, flow, col, placed, rid); animNextBox(chipKey(flow, col, placed), 'land'); });
  if (was) msg(tf('msgReplaced', { a: roleBoxName(was), b: roleBoxName(roleById(rid)) }) + (V.curCig ? tf('onlyCig', { cig: cigCode(V.curCig) }) : '') + t('undoHint'));
}
// Bấm nhãn phạm vi: sang phạm vi kế tiếp CÒN TRỐNG trong ô (Tất cả -> Vận hành -> Kinh doanh -> Hỗ trợ -> IT -> Kế toán -> Còn lại -> ...).
// "Tất cả" chỉ tới được khi ô không còn box nào khác, vì nó thay cho mọi phạm vi: đi qua nó sẽ xoá người duyệt của các nhánh kia.
/** @param {Flow} flow @param {Step} col @param {Scope} scope */
export function cycleScope(flow, col, scope){
  var cur = ruleCell(V.curCig, flow, col);
  if (!cur || !cur[scope]) return;         // chip không tồn tại (gọi ngoài UI) -> không đụng ô
  var i = SCOPES.indexOf(scope), alone = cellScopes(cur).length === 1;
  var next = SCOPES.slice(i + 1).concat(SCOPES.slice(0, i)).filter(function(s){ return s === 'ALL' ? alone : !cur[s]; })[0];
  if (!next){ msg(t('msgCellFull')); return; }
  mutate(null, function(){ moveScope(V.curCig, flow, col, scope, next); animNextBox(chipKey(flow, col, next), 'flip'); });
}
// Gỡ một box khỏi ô. Ở một CIG: gỡ người cuối cùng mà Chung vẫn có người = CIG này không có bước đó (ghi rõ, có thông báo).
/** @param {Flow} flow @param {Step} col @param {Scope} scope */
export function removeAssign(flow, col, scope){
  var cur = ruleCell(V.curCig, flow, col);
  if (!cur || !cur[scope]) return;
  if (V.curCig && cur.ALL === NONE) return;
  mutate(null, function(){ takeRole(V.curCig, flow, col, scope); });
  var now = ownCell(V.curCig, flow, col);
  if (now && now.ALL === NONE) msg(tf('msgCigNoStep', { cig: cigCode(V.curCig), step: colLabel(col), flow: flowLabel(flow) }) + t('undoHint'));
}
/** @param {Flow} flow @param {Step} col @param {Scope} scope @param {boolean} on */
export function setSelfPd(flow, col, scope, on){ mutate(null, function(){ setSelf(V.curCig, flow, col, scope, on); }); }
/** @param {Flow} flow @param {Step} col */
export function followCommon(flow, col){ mutate(null, function(){ dropOwnCell(V.curCig, flow, col); }); }   // một ô của CIG theo lại Chung
export function followCommonAll(){                   // cả CIG theo lại Chung (chỉ chế độ đang chọn)
  var n = ownCount(V.curCig);
  if (!n) return;
  mutate(null, function(){ dropOwnCells(V.curCig); });
  msg(tf('msgFollowAll', { cig: cigCode(V.curCig), n: n }) + t('undoHint'));
}

/* ---------- box vai trò ---------- */
export function addFreeRole(){ mutate(null, function(){ newRole(); }); }
/** @param {string} nid */
export function addNodeRole(nid){                    // box vai trò lấy từ một box trên Sơ đồ
  if (!nid || !D.nodes.has(nid)){ msg(t('msgPickBox')); return; }
  if (D.roleBoxes.some(function(r){ return r.kind === 'node' && r.nodeId === nid; })){ msg(t('msgBoxExists')); return; }
  mutate(null, function(){ newRole(nid); });
}
/** @param {string} id @param {'title' | 'person'} field @param {string} v @param {After} [after] */
export function editRole(id, field, v, after){ mutate('r:' + id + ':' + field, function(){ setRole(id, field, v); }, after); }
/** @param {string} id */
export function deleteRole(id){
  var used = usageCount(id);
  if (used && !port.ask(tf('cfmDelRole', { name: roleBoxName(roleById(id)), n: used }))) return;
  mutate(null, function(){ removeRole(id); });
}

/* ---------- CIG, chế độ ---------- */
/** @param {Doc['ruleMode']} m */
export function setRuleMode(m){ if (m !== D.ruleMode) mutate(null, function(){ setMode(m); }); }
/** @param {string} id */
export function setCurCig(id){ V.curCig = id && cigById(id) ? id : ''; }                 // chỉ đổi chỗ đang xem: mở một CIG không tạo gì trong tài liệu
export function addCig(){ mutate(null, function(){ newCig(); }); }
/** @param {string} id @param {'code' | 'name'} field @param {string} v @param {After} [after] */
export function editCig(id, field, v, after){ mutate('cig:' + id + ':' + field, function(){ setCig(id, field, v); }, after); }
/** @param {string} id */
export function delCig(id){ mutate(null, function(){ removeCig(id); }); }
