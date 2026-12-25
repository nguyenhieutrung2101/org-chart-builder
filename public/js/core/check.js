/* [lõi] Bất biến của dữ liệu. mutate() gọi sau MỌI thay đổi: có vi phạm thì thay đổi bị huỷ và tài liệu về đúng như trước. */
import { cellScopes, D } from './doc.js';
import { COLS, FIXED_CBQLNS, FLOWS, NONE, rnum, VLINE } from './schema.js';

// Trả về danh sách vi phạm, rỗng = ổn.
// Cây: mỗi node đến được đúng một lần từ rootIds, parent/children khớp nhau, cấp con >= cấp cha, stack chỉ ở node có cha.
// Tham chiếu: focus, CBQLNS nhóm, nhóm của FC, box vai trò từ sơ đồ, ô luật -> box vai trò, grid -> CIG, node ngành dọc import -> box.
export function checkInvariants(){
  var bad = [], seen = new Set();
  /** @param {string} id @param {string | null} parent */
  function walk(id, parent){
    var n = D.nodes.get(id);
    if (!n){ bad.push('missing node ' + id); return; }
    if (seen.has(id)){ bad.push('node reached twice ' + id); return; }
    seen.add(id);
    if (n.parent !== parent) bad.push('parent mismatch ' + id);
    if (parent && rnum(n.t) < rnum(D.nodes.get(parent).t)) bad.push('level below parent ' + id);
    if (n.stack && !parent) bad.push('stacked root ' + id);
    n.children.forEach(function(c){ walk(c, id); });
  }
  D.rootIds.forEach(function(r){ walk(r, null); });
  if (seen.size !== D.nodes.size) bad.push('unreachable nodes ' + (D.nodes.size - seen.size));
  if (D.focusId && !D.nodes.has(D.focusId)) bad.push('focus dangling');
  /** @param {readonly { id: string }[]} list @param {string} label */
  function uniq(list, label){ var s = new Set(list.map(function(x){ return x.id; })); if (s.size !== list.length) bad.push('duplicate ' + label + ' id'); return s; }
  var gids = uniq(D.fcGroups, 'group'), rids = uniq(D.roleBoxes, 'role'), cids = uniq(D.cigs, 'cig'); uniq(D.fcs, 'fc');
  D.fcGroups.forEach(function(g){ if (g.cbqlns && !D.nodes.has(g.cbqlns)) bad.push('group cbqlns dangling ' + g.id); });
  D.fcs.forEach(function(f){ if (f.groupId && !gids.has(f.groupId)) bad.push('fc group dangling ' + f.id); });
  D.roleBoxes.forEach(function(r){ if (r.kind === 'node' && !D.nodes.has(r.nodeId)) bad.push('role node dangling ' + r.id); });
  // Ô luật ở dạng chuẩn: box phải tồn tại, "Tất cả" đứng một mình, cờ self chỉ ở box lấy từ sơ đồ; Chung không có ô rỗng; CIG không có grid rỗng
  var chartRoles = new Set(D.roleBoxes.filter(function(r){ return r.kind === 'node'; }).map(function(r){ return r.id; }));
  [D.ruleGrids, D.vlineGrids].forEach(function(fam){
    if (!fam['']) bad.push('no common grid');
    Object.keys(fam).forEach(function(k){
      if (k && !cids.has(k)) bad.push('grid for missing cig ' + k);
      if (k && !Object.keys(fam[k]).length) bad.push('empty grid for cig ' + k);
      Object.keys(fam[k]).forEach(function(fl){
        if (!Object.keys(fam[k][fl]).length) bad.push('empty rule row ' + k + '/' + fl);
        Object.keys(fam[k][fl]).forEach(function(c){
          var a = fam[k][fl][c], used = cellScopes(a), at = k + '/' + fl + '/' + c;
          if (FLOWS.indexOf(/** @type {Flow} */ (fl)) < 0 || COLS.indexOf(/** @type {Step} */ (c)) < 0 || FIXED_CBQLNS[fl] === c) bad.push('rule outside the matrix ' + at);
          if (!k && !used.length) bad.push('empty common cell ' + at);
          if (a.ALL && used.length > 1) bad.push('All shares a cell ' + at);
          used.forEach(function(s){ if (a[s] !== VLINE && a[s] !== NONE && !rids.has(a[s])) bad.push('rule role dangling ' + a[s]); });
          /** @type {Scope[]} */ (Object.keys(a.self || {})).forEach(function(s){ if (!chartRoles.has(a[s])) bad.push('self flag without a chart box ' + at + '/' + s); });
        });
      });
    });
  });
  var vseen = new Set(), orgSeen = new Set();
  /** @param {string} id @param {string | null} parent */
  function vwalk(id, parent){
    var n = D.vnodes.get(id);
    if (!n){ bad.push('missing vnode ' + id); return; }
    if (vseen.has(id)){ bad.push('vnode reached twice ' + id); return; }
    vseen.add(id);
    if (n.parent !== parent) bad.push('vnode parent mismatch ' + id);
    if (n.orgId && !D.nodes.has(n.orgId)) bad.push('vnode org dangling ' + id);
    if (n.orgId){ if (orgSeen.has(n.orgId)) bad.push('org imported twice ' + n.orgId); orgSeen.add(n.orgId); }   // một box ★ chỉ có một cấp trên ngành dọc
    n.children.forEach(function(c){ vwalk(c, id); });
  }
  D.vroots.forEach(function(r){ vwalk(r, null); });
  if (vseen.size !== D.vnodes.size) bad.push('unreachable vnodes ' + (D.vnodes.size - vseen.size));
  return bad;
}
