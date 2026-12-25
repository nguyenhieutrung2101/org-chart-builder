/* [lõi] Nhóm FC và Fund Center: thêm, sửa, xoá, và gộp danh sách dán từ Excel. */
import { D, newId, starredNodes, W } from './doc.js';
import { multiIndex, normKey } from './excel.js';

/* ---------- lệnh (gọi trong mutate) ---------- */
/** @param {string} [code] @param {string} [name] @param {string | null} [cbqlns] @returns {FcGroup} */
export function newGroup(code, name, cbqlns){
  var g = { id:newId('g'), code:code || '', name:name || '', cbqlns:cbqlns || null, byCig:false };
  W.fcGroups.push(g);
  return g;
}
/** @param {string} [code] @param {string} [name] @param {string | null} [groupId] @returns {Fc} */
export function newFc(code, name, groupId){
  var f = { id:newId('f'), code:code || '', name:name || '', groupId:groupId || null };
  W.fcs.push(f);
  return f;
}
/** @template {keyof FcGroup} K @param {string} id @param {K} field @param {FcGroup[K]} v */
export function setGroup(id, field, v){ W.fcGroups.find(function(x){ return x.id === id; })[field] = v; }
/** @template {keyof Fc} K @param {string} id @param {K} field @param {Fc[K]} v */
export function setFc(id, field, v){ W.fcs.find(function(x){ return x.id === id; })[field] = v; }
/** @param {string} id */
export function removeGroup(id){                                  // các FC của nhóm vẫn còn, về "chưa gán nhóm"
  W.fcGroups = W.fcGroups.filter(function(x){ return x.id !== id; });
  W.fcs.forEach(function(f){ if (f.groupId === id) f.groupId = null; });
}
/** @param {string} id */
export function removeFc(id){ W.fcs = W.fcs.filter(function(x){ return x.id !== id; }); }

/* ---------- gộp danh sách dán từ Excel (gọi trong mutate) ----------
   Chỗ cần người xem lại được trả về trong notes, có cấu trúc chứ không phải chữ (chữ ở noteText, app/text.js): { kind, …, kept } với kept = id của
   box / nhóm đang giữ nguyên, null = để trống. */
// Nhóm CHƯA CÓ MÃ và là nhóm duy nhất mang tên đó: khi file Excel cho biết mã của tên này thì chính nhóm ấy nhận mã, không tạo nhóm thứ hai.
// Nhóm đã có mã khác thì không: cùng tên khác mã là hai nhóm.
/** @param {Map<string, FcGroup[]>} byCode @param {Map<string, FcGroup[]>} byName @param {string} name @param {string} code */
function adoptCode(byCode, byName, name, code){
  var h = (byName.get(normKey(name)) || []).filter(function(g){ return !normKey(g.code); });
  if (!normKey(name) || h.length !== 1) return null;
  h[0].code = code; byCode.set(normKey(code), [h[0]]);
  return h[0];
}
// Gộp dòng FCG (Mã ⇥ Tên ⇥ Tên người CBQLNS) vào fcGroups. Trùng mã -> cập nhật dòng cũ; CBQLNS khớp tên người của box ★,
// chỉ gán khi duy nhất. Tên không khớp: dòng mới -> để trống, dòng cập nhật -> giữ người cũ; ghi chú nêu đúng điều đã xảy ra.
// Trả về { added, updated, notes[] }.
/** @param {string[][]} rows */
export function mergeGroupRows(rows){
  var st = { added:0, updated:0, notes:/** @type {PasteNote[]} */ ([]) };
  var starByPerson = multiIndex(starredNodes(), function(n){ return n.person; });
  var byCode = multiIndex(W.fcGroups, function(g){ return g.code; }), byName = multiIndex(W.fcGroups, function(g){ return g.name; });
  rows.forEach(function(c){
    var code = c[0] || '', name = c[1] || '', person = c[2] || '';
    if (!code && !name) return;
    var ex = code ? (byCode.get(normKey(code)) || []) : [];
    if (ex.length > 1){ st.notes.push({ kind:'impAmbCode', code:code, n:ex.length }); return; }
    var g = ex[0] || (code ? adoptCode(byCode, byName, name, code) : null);
    /** @type {string | null} */ var cb = null;
    /** @type {PasteNote | null} */ var why = null;
    if (person){
      var hits = starByPerson.get(normKey(person)) || [];
      if (hits.length === 1) cb = hits[0].id;
      else why = { kind: hits.length ? 'impAmbCb' : 'impNoCb', name:person, n:hits.length };
    }
    if (why) st.notes.push(Object.assign(why, { kept: g && D.nodes.has(g.cbqlns) ? g.cbqlns : null }));
    if (g){ g.name = name || g.name; if (cb) g.cbqlns = cb; st.updated++; }
    else {
      g = newGroup(code, name, cb);
      if (code) byCode.set(normKey(code), [g]);
      st.added++;
    }
  });
  return st;
}
// Gộp dòng FC (Mã ⇥ Tên ⇥ Tên nhóm ⇥ [Mã nhóm]) vào fcs. Mã FC là danh tính của dòng: mã đã có -> cập nhật dòng cũ (ô để trống giữ giá trị cũ),
// nên dán lại cả danh sách không nhân đôi. Nhóm: có mã thì chỉ tìm theo MÃ (mã lạ = nhóm mới, không rơi vào nhóm khác trùng tên); không có mã thì
// ô tên nhóm được thử như mã rồi như tên. Chỉ gán khi duy nhất, chưa có thì tạo; trùng nhiều -> không gán và ghi chú.
// Trả về { added, updated, moved (số FC đổi nhóm), groups (nhóm mới), notes[] }.
/** @param {string[][]} rows */
export function mergeFcRows(rows){
  var st = { added:0, updated:0, moved:0, groups:0, notes:/** @type {PasteNote[]} */ ([]) };
  var byCode = multiIndex(W.fcGroups, function(g){ return g.code; }), byName = multiIndex(W.fcGroups, function(g){ return g.name; });
  var fcByCode = multiIndex(W.fcs, function(f){ return f.code; }), fcNames = new Set(D.fcs.map(function(f){ return normKey(f.name); }));
  /** @type {Map<string, string | null>} */ var pasted = new Map();      // mã FC -> nhóm đã ghi trong chính lần dán này
  /** @param {string} name @param {string} code */
  function addGroup(name, code){
    var g = newGroup(code, name || code); st.groups++;
    if (code) byCode.set(normKey(code), [g]);
    var k = normKey(g.name); if (k) byName.set(k, (byName.get(k) || []).concat(g));
    return g;
  }
  /** @param {string} gName @param {string} gCode */
  function findGroup(gName, gCode){                           // -> nhóm; số nhóm trùng khi không quyết được; null khi dòng không ghi nhóm
    var h;
    if (gCode) h = byCode.get(normKey(gCode)) || [adoptCode(byCode, byName, gName, gCode) || addGroup(gName, gCode)];
    else if (gName) h = byCode.get(normKey(gName)) || byName.get(normKey(gName)) || [addGroup(gName, '')];
    return !h ? null : h.length === 1 ? h[0] : h.length;
  }
  rows.forEach(function(c){
    var code = c[0] || '', name = c[1] || '', gName = c[2] || '', gCode = c[3] || '', key = normKey(code);
    if (!code && !name) return;
    var ex = key ? fcByCode.get(key) || [] : [];
    if (ex.length > 1){ st.notes.push({ kind:'impAmbFc', code:code, n:ex.length }); return; }
    var f = ex[0], hit = findGroup(gName, gCode), amb = typeof hit === 'number' ? hit : 0, gid = hit && typeof hit !== 'number' ? hit.id : null;
    if (amb) st.notes.push({ kind:'impAmbGrp', name:gCode || gName, n:amb, kept: f && f.groupId || null });
    if (f){
      if (gid && pasted.get(key) && pasted.get(key) !== gid) st.notes.push({ kind:'impTwiceFc', code:code, a:pasted.get(key), b:gid });
      if (gid && f.groupId && f.groupId !== gid && !pasted.has(key)) st.moved++;
      if (!pasted.has(key)) st.updated++;
      f.name = name || f.name; f.groupId = gid || f.groupId;
    } else {
      if (!key && fcNames.has(normKey(name))) st.notes.push({ kind:'impNoFcCode', name:name });   // không có mã thì không biết có phải cùng một FC
      f = newFc(code, name, gid);
      fcNames.add(normKey(name)); st.added++;
      if (key) fcByCode.set(key, [f]);
    }
    if (key) pasted.set(key, gid || pasted.get(key) || null);
  });
  return st;
}
