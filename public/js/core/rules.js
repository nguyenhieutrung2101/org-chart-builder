/* [lõi] Bảng luật: box vai trò, ô luật của Chung và của từng CIG, và các lệnh sửa chúng. Cách đọc một ô: core/doc.js. Tra ra người ký: core/approval.js. */
import { cellScopes, D, gridCell, gridFamily, newId, ruleCell, sameCell, tidyCell, W } from './doc.js';
import { NONE } from './schema.js';

// fn(ô, grid theo scenario, khoá scenario, luồng, cột) cho mọi ô của cả hai bộ luật. d = D để đọc, W khi fn sửa hoặc xoá ô
/** @template {Frozen<Doc>} T @param {T} d @param {(cell: T['ruleGrids'][string][string][string], fam: T['ruleGrids'], key: string, flow: string, col: string) => void} fn */
function eachCell(d, fn){
  /** @type {any[]} */ ([d.ruleGrids, d.vlineGrids]).forEach(function(fam){
    Object.keys(fam).forEach(function(k){ Object.keys(fam[k]).forEach(function(fl){ Object.keys(fam[k][fl]).forEach(function(c){ fn(fam[k][fl][c], fam, k, fl, c); }); }); });
  });
}
/** @param {string} rid */
export function usageCount(rid){                     // số chỗ box đang được dùng: mọi ô của Chung và mọi ô riêng của CIG, cả 2 chế độ Luồng/Ngành dọc
  var n = 0;
  eachCell(D, function(cell){ n += cellScopes(cell).filter(function(s){ return cell[s] === rid; }).length; });
  return n;
}
/** @param {string} cig */
export function ownCount(cig){                       // số ô CIG đã sửa riêng ở chế độ đang chọn
  var g = gridFamily()[cig];
  return cig && g ? Object.keys(g).reduce(function(n, fl){ return n + Object.keys(g[fl]).length; }, 0) : 0;
}

/* ---------- sửa một ô ---------- */
function familyW(){ return W.ruleMode === 'vline' ? W.vlineGrids : W.ruleGrids; }          // như gridFamily, để ghi
/** @param {GridFamily} fam @param {string} key @param {string} flow @param {string} col */
export function dropCell(fam, key, flow, col){       // bỏ ô, dọn luôn hàng / grid rỗng để dữ liệu luôn ở dạng chuẩn
  var g = fam[key];
  if (!gridCell(g, flow, col)) return;
  delete g[flow][col];
  if (!Object.keys(g[flow]).length) delete g[flow];
  if (key && !Object.keys(g).length) delete fam[key];
}
// Sửa ô đang có hiệu lực của bộ luật cig ('' = Chung), ở chế độ đang chọn. fn nhận một BẢN SAO của ô, luôn có .self: ở một CIG thì chỉ ô này tách
// khỏi Chung, Chung không đổi. Sửa xong mà giống hệt Chung thì bỏ ô riêng (theo lại Chung); gỡ hết người mà Chung vẫn có người thì ghi rõ
// "Không có bước này".
/** @param {string} cig @param {Flow} flow @param {Step} col @param {(c: Cell) => void} fn */
function editCell(cig, flow, col, fn){
  var fam = familyW(), base = cig ? gridCell(fam[''], flow, col) : null, cell = tidyCell(ruleCell(cig, flow, col));
  cell.self = cell.self || {};
  fn(cell); cell = tidyCell(cell);
  if (!cellScopes(cell).length) cell = base ? { ALL:NONE } : null;
  if (!cell || (cig && sameCell(cell, base))){ dropCell(fam, cig, flow, col); return; }
  var g = fam[cig] || (fam[cig] = {});
  (g[flow] || (g[flow] = {}))[col] = cell;
}

/* ---------- lệnh (gọi trong mutate) ---------- */
/** @param {string} cig @param {Flow} flow @param {Step} col @param {Scope} scope @param {string} rid */
export function placeRole(cig, flow, col, scope, rid){
  editCell(cig, flow, col, function(c){
    if (c[scope] !== rid) delete c.self[scope];              // người mới: tick "tự PD" của người cũ không đi theo
    c[scope] = rid;
  });
}
/** @param {string} cig @param {Flow} flow @param {Step} col @param {Scope} from @param {Scope} to */
export function moveScope(cig, flow, col, from, to){        // box trong ô đổi phạm vi, mang theo tick "tự PD" của nó
  editCell(cig, flow, col, function(c){ c[to] = c[from]; c.self[to] = c.self[from]; delete c[from]; });
}
/** @param {string} cig @param {Flow} flow @param {Step} col @param {Scope} scope */
export function takeRole(cig, flow, col, scope){ editCell(cig, flow, col, function(c){ delete c[scope]; }); }
/** @param {string} cig @param {Flow} flow @param {Step} col @param {Scope} scope @param {boolean} on */
export function setSelf(cig, flow, col, scope, on){ editCell(cig, flow, col, function(c){ c.self[scope] = on; }); }
/** @param {string} cig @param {Flow} flow @param {Step} col */
export function dropOwnCell(cig, flow, col){ dropCell(familyW(), cig, flow, col); }          // một ô của CIG theo lại Chung
/** @param {string} cig */
export function dropOwnCells(cig){ delete familyW()[cig]; }                                // cả CIG theo lại Chung (chỉ chế độ đang chọn)
/** @param {Doc['ruleMode']} m */
export function setMode(m){ W.ruleMode = m; }
/** @param {string} [nodeId] */
export function newRole(nodeId){                                                          // có nodeId = box lấy từ sơ đồ
  W.roleBoxes.push(nodeId ? { id:newId('r'), kind:'node', nodeId:nodeId } : { id:newId('r'), kind:'free', title:'', person:'' });
}
/** @param {string} rid @param {'title' | 'person'} field @param {string} v */
export function setRole(rid, field, v){
  var rb = W.roleBoxes.find(function(r){ return r.id === rid; });
  if (rb.kind === 'free') rb[field] = v;
}
/** @param {string} rid */
export function removeRole(rid){ W.roleBoxes = W.roleBoxes.filter(function(x){ return x.id !== rid; }); scrubRole(rid); }
export function newCig(){ W.cigs.push({ id:newId('c'), code:'', name:'' }); }
/** @param {string} id @param {'code' | 'name'} field @param {string} v */
export function setCig(id, field, v){ W.cigs.find(function(c){ return c.id === id; })[field] = v; }
/** @param {string} id */
export function removeCig(id){                                                            // luật riêng của CIG đó bỏ theo (cả 2 chế độ)
  W.cigs = W.cigs.filter(function(x){ return x.id !== id; });
  delete W.ruleGrids[id]; delete W.vlineGrids[id];
}
// Gỡ một box vai trò khỏi mọi ô luật (cả 2 chế độ, mọi scenario); trả về số ô đã gỡ. Ô của Chung hết người thì bỏ ô; ô RIÊNG của một CIG
// hết người thì để rỗng: app không tự chọn "theo Chung" hay "không có bước này" thay người dùng, bảng Kiểm tra luật sẽ nhắc.
/** @param {string} rid */
function scrubRole(rid){
  var n = 0;
  eachCell(W, function(cell, fam, k, fl, c){
    var hit = cellScopes(cell).filter(function(s){ return cell[s] === rid; });
    if (!hit.length) return;
    n += hit.length;
    hit.forEach(function(s){ delete cell[s]; });
    fam[k][fl][c] = tidyCell(cell);
    if (!k && !cellScopes(cell).length) dropCell(fam, k, fl, c);
  });
  return n;
}
// Box vai trò "từ sơ đồ" mà box gốc không còn: gỡ ngay lúc xóa box, khớp với việc applyState bỏ chúng khi mở file
// (trước đây luật "biến mất im lặng" sau khi lưu/mở lại). Trả về số box + số ô luật đã gỡ để báo người dùng.
export function pruneNodeRoles(){
  var boxes = 0, cells = 0;
  W.roleBoxes = W.roleBoxes.filter(function(rb){
    if (rb.kind !== 'node' || D.nodes.has(rb.nodeId)) return true;
    boxes++; cells += scrubRole(rb.id);
    return false;
  });
  return { boxes: boxes, cells: cells };
}
