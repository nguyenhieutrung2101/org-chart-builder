/* [lõi] Bảng luật: box vai trò, ô luật của Chung và của từng CIG, và các lệnh sửa chúng. Cách đọc một ô: core/doc.js. Tra ra người ký: core/approval.js. */
import { cellScopes, cigById, D, gridCell, gridFamily, newId, roleById, ruleCell, sameCell, tidyCell } from './doc.js';
import { NONE } from './schema.js';

function eachCell(fn){                        // fn(ô, grid theo scenario, khoá scenario, luồng, cột) cho cả hai bộ luật; fn được phép xoá ô
  [D.ruleGrids, D.vlineGrids].forEach(function(fam){
    Object.keys(fam).forEach(function(k){ Object.keys(fam[k]).forEach(function(fl){ Object.keys(fam[k][fl]).forEach(function(c){ fn(fam[k][fl][c], fam, k, fl, c); }); }); });
  });
}
export function usageCount(rid){                     // số chỗ box đang được dùng: mọi ô của Chung và mọi ô riêng của CIG, cả 2 chế độ Luồng/Ngành dọc
  var n = 0;
  eachCell(function(cell){ n += cellScopes(cell).filter(function(s){ return cell[s] === rid; }).length; });
  return n;
}
export function ownCount(cig){                       // số ô CIG đã sửa riêng ở chế độ đang chọn
  var g = gridFamily()[cig];
  return cig && g ? Object.keys(g).reduce(function(n, fl){ return n + Object.keys(g[fl]).length; }, 0) : 0;
}

/* ---------- sửa một ô ---------- */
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
function editCell(cig, flow, col, fn){
  var fam = gridFamily(), base = cig ? gridCell(fam[''], flow, col) : null, cur = ruleCell(cig, flow, col) || {};
  var cell = Object.assign({}, cur, { self: Object.assign({}, cur.self) });
  fn(cell); cell = tidyCell(cell);
  if (!cellScopes(cell).length) cell = base ? { ALL:NONE } : null;
  if (!cell || (cig && sameCell(cell, base))){ dropCell(fam, cig, flow, col); return; }
  var g = fam[cig] || (fam[cig] = {});
  (g[flow] || (g[flow] = {}))[col] = cell;
}

/* ---------- lệnh (gọi trong mutate) ---------- */
export function placeRole(cig, flow, col, scope, rid){
  editCell(cig, flow, col, function(c){
    if (c[scope] !== rid) delete c.self[scope];              // người mới: tick "tự PD" của người cũ không đi theo
    c[scope] = rid;
  });
}
export function moveScope(cig, flow, col, from, to){        // box trong ô đổi phạm vi, mang theo tick "tự PD" của nó
  editCell(cig, flow, col, function(c){ c[to] = c[from]; c.self[to] = c.self[from]; delete c[from]; });
}
export function takeRole(cig, flow, col, scope){ editCell(cig, flow, col, function(c){ delete c[scope]; }); }
export function setSelf(cig, flow, col, scope, on){ editCell(cig, flow, col, function(c){ c.self[scope] = on; }); }
export function dropOwnCell(cig, flow, col){ dropCell(gridFamily(), cig, flow, col); }       // một ô của CIG theo lại Chung
export function dropOwnCells(cig){ delete gridFamily()[cig]; }                             // cả CIG theo lại Chung (chỉ chế độ đang chọn)
export function setMode(m){ D.ruleMode = m; }
export function newRole(nodeId){                                                          // có nodeId = box lấy từ sơ đồ
  D.roleBoxes.push(nodeId ? { id:newId('r'), kind:'node', nodeId:nodeId } : { id:newId('r'), kind:'free', title:'', person:'' });
}
export function setRole(rid, field, v){ roleById(rid)[field] = v; }
export function removeRole(rid){ D.roleBoxes = D.roleBoxes.filter(function(x){ return x.id !== rid; }); scrubRole(rid); }
export function newCig(){ D.cigs.push({ id:newId('c'), code:'', name:'' }); }
export function setCig(id, field, v){ cigById(id)[field] = v; }
export function removeCig(id){                                                            // luật riêng của CIG đó bỏ theo (cả 2 chế độ)
  D.cigs = D.cigs.filter(function(x){ return x.id !== id; });
  delete D.ruleGrids[id]; delete D.vlineGrids[id];
}
// Gỡ một box vai trò khỏi mọi ô luật (cả 2 chế độ, mọi scenario); trả về số ô đã gỡ. Ô của Chung hết người thì bỏ ô; ô RIÊNG của một CIG
// hết người thì để rỗng: app không tự chọn "theo Chung" hay "không có bước này" thay người dùng, bảng Kiểm tra luật sẽ nhắc.
function scrubRole(rid){
  var n = 0;
  eachCell(function(cell, fam, k, fl, c){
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
  D.roleBoxes = D.roleBoxes.filter(function(rb){
    if (rb.kind !== 'node' || D.nodes.has(rb.nodeId)) return true;
    boxes++; cells += scrubRole(rb.id);
    return false;
  });
  return { boxes: boxes, cells: cells };
}
