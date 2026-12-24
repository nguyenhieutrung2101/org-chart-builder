/* [lõi] Bộ tra luật: ai ký bước nào, VÌ SAO, và luật còn thiếu ở đâu. Chỉ đọc S (approvalState), không dựng chữ hiển thị (chữ ở app/text.js). */
import { cellScopes, D, gridCell, gridFamily, ruleCell } from './doc.js';
import { multiIndex, normKey } from './excel.js';
import { COLS, FIXED_CBQLNS, FLOWS, NONE, SCOPES, VLINE } from './schema.js';

// Một lượt tra luật: con trỏ tới dữ liệu hiện tại + bộ nhớ đệm. Tạo mới cho mỗi lần vẽ / copy, không giữ qua thay đổi dữ liệu.
/** @returns {ApprovalState} */
export function approvalState(){
  return { nodes:D.nodes, vnodes:D.vnodes, fam:gridFamily(), cigs:D.cigs, groups:D.fcGroups, fcs:D.fcs,
           roles:new Map(D.roleBoxes.map(function(r){ return [r.id, r]; })), branch:new Map(), sup:null, rows:new Map() };
}
/** @param {ApprovalState} S @param {Frozen<FcGroup> | null} g */
export function bmoOf(S, g){ return (g && g.cbqlns && S.nodes.get(g.cbqlns)) || null; }
// Nhánh của một CBQLNS: đi ngược tổ tiên, gặp box mang cờ nhánh trước tiên thì thuộc nhánh đó. { br, via: box mang cờ }; không gặp -> br 'REST'
/** @param {ApprovalState} S @param {Frozen<OrgNode>} n */
export function branchOf(S, n){
  var r = S.branch.get(n.id), a = n;
  if (r) return r;
  while (a && !a.br) a = a.parent ? S.nodes.get(a.parent) : null;
  r = a ? { br:/** @type {Branch} */ (a.br), via:a.id } : { br:'REST', via:null };
  S.branch.set(n.id, r);
  return r;
}
/** @param {ApprovalState} S @param {Frozen<OrgNode>} n @param {string} topId */
function isUnder(S, n, topId){                 // n nằm trong cây con của topId (không tính chính nó)
  for (var p = n.parent; p; p = S.nodes.get(p).parent) if (p === topId) return true;
  return false;
}
/** @param {ApprovalState} S @param {string} orgId */
function superiorOf(S, orgId){                 // cấp trên của box trên cây Ngành dọc: id vnode, null khi box chưa có trên cây hoặc đứng ở gốc
  if (!S.sup){ S.sup = new Map(); S.vnodes.forEach(function(v){ if (v.orgId) S.sup.set(v.orgId, v.parent); }); }
  return S.sup.get(orgId) || null;
}
/* Ai ký bước col của luồng flow cho nhóm g (cig '' = luật Chung). Kết quả có cấu trúc, không phải chữ:
     st    'ok'      có người ký, nằm ở by = { kind:'node'|'role'|'vnode', id }
           'none'    không có bước này: ô trống cả hàng nhánh, hoặc ghi "Không có bước này"
           'noPd'    ô PD trống: luồng chưa có người duyệt cuối
           'noRule'  ô có luật nhưng thiếu nhánh của nhóm này; blank = ô riêng của CIG đang rỗng
           'noBmo'   nhóm chưa gán CBQLNS nên chưa biết nhánh / cấp trên
           'noVline' CBQLNS chưa có cấp trên trên cây Ngành dọc
     Lý do: fixed (bước cố định) · src (CIG có ô riêng, '' = Chung) · scope (phạm vi đã khớp) · br, via (nhánh, box mang cờ nhánh)
            self (box được CBQLNS ký thay) · vline · blank (ô để trống) · have (các phạm vi đang có trong ô, khi thiếu nhánh) */
/** @param {ApprovalState} S @param {Frozen<FcGroup> | null} g @param {Flow} flow @param {Step} col @param {string} cig @returns {StepResult} */
export function resolveStep(S, g, flow, col, cig){
  var bmo = bmoOf(S, g);
  if (FIXED_CBQLNS[flow] === col) return bmo ? { st:'ok', by:{ kind:'node', id:bmo.id }, fixed:true } : { st:'noBmo', fixed:true };
  var own = cig ? gridCell(S.fam[cig], flow, col) : null, cell = own || gridCell(S.fam[''], flow, col), have = cellScopes(cell);
  /** @type {StepResult} */ var r = { st:'ok', src: own ? cig : '' };
  if (!have.length){ r.blank = true; r.st = col === 'PD' ? 'noPd' : own ? 'noRule' : 'none'; return r; }
  if (cell.ALL) r.scope = 'ALL';
  else {                                                     // chia theo nhánh: đúng nhánh trước, không có thì "Còn lại"
    if (!bmo){ r.st = 'noBmo'; return r; }
    var b = branchOf(S, bmo); r.br = b.br; r.via = b.via;
    r.scope = cell[b.br] ? b.br : cell.REST ? 'REST' : '';
    if (!r.scope){ r.st = 'noRule'; r.have = have; return r; }
  }
  var rid = cell[r.scope], rb = S.roles.get(rid);
  if (rid === NONE) r.st = 'none';
  else if (rid === VLINE){
    r.vline = true;
    var sup = bmo && superiorOf(S, bmo.id);
    if (sup) r.by = { kind:'vnode', id:sup }; else r.st = bmo ? 'noVline' : 'noBmo';
  }
  else if (rb.kind === 'node' && (cell.self || {})[r.scope] && bmo && isUnder(S, bmo, rb.nodeId)){ r.by = { kind:'node', id:bmo.id }; r.self = rb.nodeId; }
  else r.by = rb.kind === 'node' ? { kind:'node', id:rb.nodeId } : { kind:'role', id:rb.id };
  return r;
}
// Các bước (theo COLS) của một luồng; nhớ trong S vì mọi FC cùng nhóm dùng chung một kết quả
/** @param {ApprovalState} S @param {Frozen<FcGroup> | null} g @param {Flow} flow @param {string} cig */
export function resolveRow(S, g, flow, cig){
  var k = (g ? g.id : '') + '|' + (cig || '') + '|' + flow, row = S.rows.get(k);
  if (!row) S.rows.set(k, row = COLS.map(function(c){ return resolveStep(S, g, flow, c, cig); }));
  return row;
}
/** @param {ApprovalState} S @param {Frozen<FcGroup> | null} g */
export function scenariosOf(S, g){ return g && g.byCig && S.cigs.length ? S.cigs.map(function(c){ return c.id; }) : ['']; }   // các khối của một nhóm trong bảng kết quả
/** @param {ApprovalState} S @param {(g: Frozen<FcGroup>, cig: string, flow: Flow, row: StepResult[]) => void} fn */
function eachFlowRow(S, fn){                   // fn(nhóm, cig, luồng, các bước) cho mọi hàng của bảng kết quả (xem theo nhóm)
  S.groups.forEach(function(g){ scenariosOf(S, g).forEach(function(cig){ FLOWS.forEach(function(f){ fn(g, cig, f, resolveRow(S, g, f, cig)); }); }); });
}
/** @template T @param {T[]} list @param {T} x */
function putOnce(list, x){ if (list.indexOf(x) < 0) list.push(x); }
// Khoá "cùng một người": tên người nếu có, không thì chính box đó. Một người kiêm hai box vẫn là một người.
/** @param {ApprovalState} S @param {Signer} by */
function signerKey(S, by){
  var v = by.kind === 'vnode' ? S.vnodes.get(by.id) : null, id = v && v.orgId ? v.orgId : by.id;
  var x = by.kind === 'role' ? /** @type {{ person: string }} */ (S.roles.get(id)) : v && !v.orgId ? v : S.nodes.get(id), p = normKey(x.person);
  return p ? 'p:' + p : id;
}
/* Kiểm tra luật: những chỗ cần xem lại, gộp theo chỗ phải sửa. Mỗi mục { kind, bad, … }; bad = thiếu người duyệt hoặc chưa tính được luồng,
   còn lại là nhắc nhở. Loại: noBmo · noRule (flow, col, cig, brs: các nhánh còn thiếu | blank) · noPd (flow, cig) · noVline · fcNoGroup · unstar
   · same (flow, col, cig, cols, by) · cigHidden (cigs) · dupFc / dupGrp (dups). groups / fcs = các dòng dữ liệu liên quan. */
/** @param {ApprovalState} S */
export function ruleIssues(S){
  /** @type {Map<string, RuleIssue>} */ var by = new Map();
  /** @type {RuleIssue[]} */ var out = [];
  /** @param {string} key @param {Frozen<FcGroup>} g @param {RuleIssue} x0 */
  function add(key, g, x0){                    // cùng key = cùng một chỗ phải sửa: chỉ thêm nhóm liên quan
    var x = by.get(key);
    if (!x){ x = x0; x.groups = []; by.set(key, x); out.push(x); }
    putOnce(x.groups, g);
    return x;
  }
  eachFlowRow(S, function(g, cig, flow, row){
    /** @type {Map<string, { by: Signer, cols: Step[], src?: string, col?: Step }>} */ var seen = new Map();
    row.forEach(function(r, i){
      var col = COLS[i];
      if (r.st === 'noBmo' || r.st === 'noVline') add(r.st, g, { kind:r.st, bad:true });
      if (r.st === 'noPd') add('noPd|' + r.src + flow, g, { kind:'noPd', bad:true, flow:flow, col:col, cig:r.src });
      if (r.st === 'noRule'){
        var x = add('noRule|' + r.src + flow + col, g, { kind:'noRule', bad:true, flow:flow, col:col, cig:r.src, blank:r.blank, brs:[] });
        if (r.br) putOnce(x.brs, r.br);
      }
      if (r.st === 'ok' && !r.self){                         // "tự PD" là người dùng chủ ý bật nên không nhắc
        var k = signerKey(S, r.by), s = seen.get(k);
        if (s) s.cols.push(col); else seen.set(k, s = { by:r.by, cols:[col] });
        if (!r.fixed){ s.src = r.src; s.col = col; }         // chỗ để mở ra sửa: ô luật cuối cùng ra người này (bước cố định thì không sửa được)
      }
    });
    seen.forEach(function(s, k){
      if (s.cols.length > 1) add('same|' + s.src + flow + k + s.cols, g, { kind:'same', flow:flow, col:s.col, cig:s.src, cols:s.cols, by:s.by });
    });
  });
  var alone = S.fcs.filter(function(f){ return !f.groupId; });
  if (alone.length) out.push({ kind:'fcNoGroup', bad:true, fcs:alone });
  var unstar = S.groups.filter(function(g){ var n = bmoOf(S, g); return n && !n.star; });
  if (unstar.length) out.push({ kind:'unstar', groups:unstar });
  var ownCigs = S.cigs.filter(function(c){ return S.fam[c.id]; }), flat = S.groups.filter(function(g){ return !g.byCig; });
  if (ownCigs.length && flat.length) out.push({ kind:'cigHidden', cigs:ownCigs, groups:flat });
  /** @param {readonly Frozen<Fc | FcGroup>[]} list */
  function dups(list){ return Array.from(multiIndex(list, function(x){ return x.code; }).values()).filter(function(l){ return l.length > 1; }); }
  var df = dups(S.fcs), dg = dups(S.groups);
  if (df.length) out.push({ kind:'dupFc', dups:df });
  if (dg.length) out.push({ kind:'dupGrp', dups:dg });
  var order = ['noBmo', 'noRule', 'noPd', 'noVline', 'fcNoGroup', 'unstar', 'same', 'cigHidden', 'dupFc', 'dupGrp'];
  return out.sort(function(a, b){ return order.indexOf(a.kind) - order.indexOf(b.kind); });
}
// Cho tab Định nghĩa luồng: các nhánh đang có nhóm FC mà ô của bộ luật cig chưa có người duyệt. { 'Đỏ|TĐ2': ['IT', 'AC'] }
/** @param {ApprovalState} S @param {string} cig */
export function missingByCell(S, cig){
  var used = new Set();
  /** @type {Record<string, Scope[]>} */ var out = {};
  S.groups.forEach(function(g){ var n = bmoOf(S, g); if (n) used.add(branchOf(S, n).br); });
  FLOWS.forEach(function(f){ COLS.forEach(function(c){
    var cell = ruleCell(cig, f, c), miss;
    if (!cellScopes(cell).length || cell.ALL || cell.REST) return;
    miss = SCOPES.filter(function(b){ return used.has(b) && !cell[b]; });
    if (miss.length) out[f + '|' + c] = miss;
  }); });
  return out;
}
// Trước v12 "Còn lại" chỉ nhận CBQLNS nằm ngoài mọi nhánh; nhánh không có tên trong ô thì ra "—". Giờ "Còn lại" nhận cả những nhánh đó.
// Liệt kê các ô có thêm người duyệt vì nghĩa mới, để người mở file cũ biết mà xem lại.
/** @param {ApprovalState} S */
export function restGains(S){
  /** @type {Map<string, RuleIssue>} */ var by = new Map();
  eachFlowRow(S, function(g, cig, flow, row){
    row.forEach(function(r, i){
      if (r.scope !== 'REST' || r.br === 'REST' || r.st !== 'ok') return;
      var k = r.src + flow + COLS[i], x = by.get(k);
      if (!x) by.set(k, x = { kind:'restGain', flow:flow, col:COLS[i], cig:r.src, brs:[], groups:[] });
      putOnce(x.brs, r.br); putOnce(x.groups, g);
    });
  });
  return Array.from(by.values());
}
