/* [lõi] Ghi lại đúng phần đã đổi của tài liệu, để lùi và tiến. Tài liệu được nhìn như một bảng "khoá -> chuỗi JSON" (docMap):
     n/<id>  v/<id>                    một box trên Sơ đồ / một người trên cây Ngành dọc, kèm cấp trên và danh sách cấp dưới
     g/<id>  f/<id>  r/<id>  c/<id>    một nhóm FC / Fund Center / box vai trò / CIG;  g#  f#  r#  c# = thứ tự trong danh sách
     R/<cig>/<luồng>/<cột>             một ô luật chế độ Luồng (cig rỗng = Chung);  V/... = chế độ Ngành dọc
     roots  vroots  focus  mode        các gốc, nhánh đang xem riêng, chế độ luật
     d/<trường>                        thiết lập của trang in
   So bảng trước với bảng sau (docDiff) ra danh sách thay đổi [khoá, trước, sau]; null = không có. Danh sách đó là một bước lịch sử: ghi lại
   giá trị "trước" là lùi, ghi giá trị "sau" là tiến. Thêm một loại dữ liệu mới vào tài liệu thì phải thêm vào docMap và docPatch. */
import { D, W } from './doc.js';
import { dropCell } from './rules.js';

export function docMap(){
  /** @type {Map<string, string>} */ var m = new Map();
  var S = JSON.stringify, page = /** @type {any} */ (D.doc);
  /** @type {Record<string, readonly { id: string }[]>} */ var lists = { g:D.fcGroups, f:D.fcs, r:D.roleBoxes, c:D.cigs };
  /** @type {Record<string, Frozen<GridFamily>>} */ var fams = { R:D.ruleGrids, V:D.vlineGrids };
  D.nodes.forEach(function(n, id){ m.set('n/' + id, S(n)); });
  D.vnodes.forEach(function(n, id){ m.set('v/' + id, S(n)); });
  Object.keys(lists).forEach(function(p){
    m.set(p + '#', S(lists[p].map(function(x){ m.set(p + '/' + x.id, S(x)); return x.id; })));
  });
  Object.keys(fams).forEach(function(F){
    Object.keys(fams[F]).forEach(function(cig){ Object.keys(fams[F][cig]).forEach(function(fl){ Object.keys(fams[F][cig][fl]).forEach(function(c){
      m.set([F, cig, fl, c].join('/'), S(fams[F][cig][fl][c]));
    }); }); });
  });
  m.set('roots', S(D.rootIds)); m.set('vroots', S(D.vroots)); m.set('focus', S(D.focusId)); m.set('mode', S(D.ruleMode));
  Object.keys(page).forEach(function(k){ m.set('d/' + k, S(page[k])); });
  return m;
}
/** @param {Map<string, string>} a @param {Map<string, string>} b */
export function docDiff(a, b){
  /** @type {Change[]} */ var out = [];
  b.forEach(function(v, k){ var o = a.has(k) ? a.get(k) : null; if (o !== v) out.push([k, o, v]); });
  a.forEach(function(v, k){ if (!b.has(k)) out.push([k, v, null]); });
  return out;
}
// Ghi một danh sách thay đổi vào tài liệu đang mở: dir = 1 lấy cột "sau", -1 lấy cột "trước". Phần không có trong danh sách giữ nguyên đối tượng.
/** @param {Change[]} ch @param {1 | -1} dir */
export function docPatch(ch, dir){
  /** @type {Record<string, { id: string }[]>} */ var lists = { g:W.fcGroups, f:W.fcs, r:W.roleBoxes, c:W.cigs };
  /** @type {Record<string, { by: Map<string, any>, order: string[] | null }>} */ var touched = {};
  /** @param {Map<string, any>} map @param {string} id @param {any} v */
  function put(map, id, v){ if (v === null) map.delete(id); else map.set(id, v); }
  /** @param {string} p */
  function edit(p){ return touched[p] || (touched[p] = { by:new Map(lists[p].map(function(x){ return [x.id, x]; })), order:null }); }
  ch.forEach(function(c){
    var k = c[0], raw = dir > 0 ? c[2] : c[1], v = raw === null ? null : JSON.parse(raw), at = k.split('/'), h = at[0], id = at[1];
    if (h === 'n') put(W.nodes, id, v);
    else if (h === 'v') put(W.vnodes, id, v);
    else if (h === 'd') /** @type {any} */ (W.doc)[id] = v;
    else if (h === 'roots') W.rootIds = v;
    else if (h === 'vroots') W.vroots = v;
    else if (h === 'focus') W.focusId = v;
    else if (h === 'mode') W.ruleMode = v;
    else if (h === 'R' || h === 'V'){
      var fam = h === 'R' ? W.ruleGrids : W.vlineGrids;
      if (v === null) dropCell(fam, id, at[2], at[3]);
      else { var g = fam[id] || (fam[id] = {}); (g[at[2]] || (g[at[2]] = {}))[at[3]] = v; }
    }
    else if (h.charAt(1) === '#') edit(h.charAt(0)).order = v;
    else put(edit(h).by, id, v);
  });
  Object.keys(touched).forEach(function(p){
    var arr = lists[p], e = touched[p], ids = e.order || arr.map(function(x){ return x.id; });
    arr.length = 0; ids.forEach(function(id){ arr.push(e.by.get(id)); });
  });
}
// Đưa tài liệu về đúng một docMap, dựng lại từ đầu nên không phụ thuộc trạng thái hiện tại hỏng tới đâu
/** @param {Map<string, string>} map */
export function docReset(map){
  W.nodes = new Map(); W.vnodes = new Map(); W.fcGroups = []; W.fcs = []; W.roleBoxes = []; W.cigs = []; W.ruleGrids = { '':{} }; W.vlineGrids = { '':{} };
  docPatch(Array.from(map, /** @returns {Change} */ function(e){ return [e[0], null, e[1]]; }), 1);
}
// a rồi tới b, gộp thành một bước: giữ "trước" của a, lấy "sau" của b; thứ đổi đi rồi đổi lại như cũ thì bỏ
/** @param {Change[]} a @param {Change[]} b */
export function mergeChanges(a, b){
  var m = new Map(a.map(function(c){ return [c[0], c]; }));
  b.forEach(function(c){ var x = m.get(c[0]); m.set(c[0], x ? [c[0], x[1], c[2]] : c); });
  return Array.from(m.values()).filter(function(c){ return c[1] !== c[2]; });
}

/* ---------- một thay đổi nằm ở màn hình nào ---------- */
// { tab: 'org' | 'vline' | 'rules' | 'flow' | 'doc' (trang in), cig: bộ luật của ô luật ('' = Chung), null khi không phải ô luật }
/** @param {Change} c @returns {{ tab: View['tab'] | 'doc', cig: string | null }} */
export function placeOf(c){
  var at = c[0].split('/'), h = at[0].charAt(0), cell = h === 'R' || h === 'V';
  /** @type {View['tab'] | 'doc'} */
  var tab = at[0] === 'roots' || at[0] === 'focus' ? 'org' : at[0] === 'vroots' || h === 'v' ? 'vline' : h === 'n' ? (pageOnly(c) ? 'doc' : 'org')
          : h === 'd' ? 'doc' : h === 'g' || h === 'f' ? 'flow' : 'rules';
  return { tab:tab, cig:cell ? at[1] : null };
}
/** @param {Change} c */
function pageOnly(c){                                // box chỉ đổi phần trình bày: thấy ở module Trình bày, không thấy ở tab Sơ đồ
  var a = JSON.parse(c[1] || 'null'), b = JSON.parse(c[2] || 'null'), page = ['annot', 'desc', 'rowShift', 'hideLv', 'stack', 'hc'];
  return !!(a && b) && Object.keys(b).every(function(k){ return page.indexOf(k) >= 0 || JSON.stringify(a[k]) === JSON.stringify(b[k]); });
}
