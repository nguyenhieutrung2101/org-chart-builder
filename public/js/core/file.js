/* [lõi] Tài liệu <-> file JSON. serializeAll() ghi, readDoc() đọc: kiểm tra kỹ, nâng cấp file cũ, không đụng tới tài liệu đang mở. */
import { cellScopes, D, defaultDoc, emptyDoc, gridCell, sameCell, tidyCell } from './doc.js';
import { BRANCHES, COLS, FIXED_CBQLNS, FLOWS, FONTS, LANGS, LEVELS, LMAX, NONE, PAGE_MM, rnum, SCHEMA_V, SCOPES, VLINE } from './schema.js';

// Dữ liệu đưa vào bị hỏng. key + args = lỗi gì, ở đâu; đổi thành câu cho người dùng là việc của errText (app/text.js)
export class DataError extends Error {
  /** @param {TextKey} key @param {Record<string, any>} [args] */
  constructor(key, args){ super(key + (args ? ' ' + JSON.stringify(args) : '')); this.key = key; this.args = args || {}; }
}

/* ---------- ghi ---------- */
/** @param {string} id @returns {object} */
function ser(id){
  var n = D.nodes.get(id);
  return { id:n.id, dept:n.dept, title:n.title, person:n.person, t:n.t,
           star: n.star || undefined,
           br: n.br || undefined,
           collapsed: n.collapsed || undefined,
           focus: (id === D.focusId) || undefined,
           hc: n.hc == null ? undefined : n.hc,
           annot: n.annot || undefined,
           desc: n.desc || undefined,
           rowShift: n.rowShift || undefined,
           hideLv: n.hideLv || undefined,
           stack: n.stack || undefined,
           children: n.children.map(ser) };
}
// Cây ngành dọc: lồng nhau như roots; người lấy từ sơ đồ chỉ lưu orgId, chữ lấy trực tiếp từ box đó
/** @param {string} id @returns {object} */
function vser(id){
  var n = D.vnodes.get(id);
  return { id:n.id, dept:n.dept, title:n.title, person:n.person,
           orgId: n.orgId || undefined, children:n.children.map(vser) };
}
export function serializeAll(){
  return { v:SCHEMA_V, roots:D.rootIds.map(ser),
           fcGroups:D.fcGroups, fcs:D.fcs, roleBoxes:D.roleBoxes, ruleGrids:D.ruleGrids,
           vlineGrids:D.vlineGrids, ruleMode:D.ruleMode, vroots:D.vroots.map(vser),
           cigs:D.cigs, doc:D.doc };
}

/* ---------- đọc ---------- */
/** @param {object} o @param {PropertyKey} k */
function hasOwn(o, k){ return Object.prototype.hasOwnProperty.call(o, k); }   // tra bảng bằng khoá lấy từ file: "constructor" không được tính là có
/** @param {any} v @returns {any[]} */
function list(v){ return Array.isArray(v) ? v : []; }
// Đọc phần trang in: sai kiểu / thiếu -> mặc định (file cũ chưa có phần này mở bình thường). lang: ngôn ngữ nhãn in khi file không ghi
/** @param {any} src @param {Lang} lang */
export function cleanDoc(src, lang){
  var d = defaultDoc(lang);
  if (!src || typeof src !== 'object') return d;
  var codeKeys = /** @type {(keyof PageSetup['code'])[]} */ (Object.keys(d.code)), showKeys = /** @type {(keyof PageSetup['show'])[]} */ (Object.keys(d.show));
  if (hasOwn(PAGE_MM, src.page)) d.page = src.page;
  if (src.orient === 'P' || src.orient === 'L') d.orient = src.orient;
  d.autoH = !!src.autoH;
  d.logo = typeof src.logo === 'string' ? src.logo : '';   // không cắt bớt: SVG bị cắt là SVG hỏng (giới hạn độ dài báo ngay lúc dán)
  if (FONTS.indexOf(src.font) >= 0) d.font = src.font;
  if (LANGS.indexOf(src.lang) >= 0) d.lang = src.lang;
  if (src.scheme === 'classic' || src.scheme === 'pastel') d.scheme = src.scheme;
  d.header = String(src.header || '');
  codeKeys.forEach(function(k){ if (src.code && src.code[k] != null) d.code[k] = String(src.code[k]); });
  if (Array.isArray(src.notes)) src.notes.forEach(/** @param {any} n */ function(n){
    if (n && typeof n === 'object') d.notes.push({ key:String(n.key || '').slice(0, 3), text:String(n.text || '') });
  });
  showKeys.forEach(function(k){ if (src.show && typeof src.show[k] === 'boolean') d.show[k] = src.show[k]; });
  return d;
}
// Đọc một tài liệu (nội dung file JSON, bản nháp) -> { doc, dropped, old }. Kiểm tra: cấu trúc, ID hợp lệ và DUY NHẤT theo từng loại
// (trùng -> ném lỗi, file bị từ chối vì không biết tham chiếu trỏ vào bản nào), cấp con >= cấp cha; ID thiếu / sai định dạng thì cấp mới.
// Tham chiếu hỏng (CBQLNS, nhóm của FC, box vai trò, ô luật, grid theo CIG, người ngành dọc lấy từ sơ đồ) bị bỏ và liệt kê trong dropped, để nơi
// gọi báo cho người dùng thay vì im lặng. old = file trước v12, luật đã được nâng cấp.
/** @param {any} d @param {Lang} lang */
export function readDoc(d, lang){
  if (!d || typeof d !== 'object' || !Array.isArray(d.roots)) throw new DataError('errBadRoot');
  /** @type {string[]} */ var dropped = [];
  var old = !(typeof d.v === 'number' && d.v >= 12);
  /** @param {any} o @param {string} prefix @param {Set<string>} seen @returns {string | null} */
  function idIn(o, prefix, seen){                // ID hợp lệ + chưa gặp -> dùng; sai định dạng -> null (cấp mới); trùng -> lỗi
    if (!(typeof o.id === 'string' && new RegExp('^' + prefix + '\\d{1,15}$').test(o.id))) return null;   // ≤ 15 chữ số: bộ đếm kế tiếp vẫn là số nguyên chính xác
    if (seen.has(o.id)) throw new DataError('errDupId', { id:o.id });
    seen.add(o.id); return o.id;
  }
  /** @param {Set<string>} seen */
  function maxOf(seen){ var m = 0; seen.forEach(function(id){ var v = parseInt(id.slice(1), 10); if (v > m) m = v; }); return m; }

  var used = new Set(), maxN = 0;
  (/** @param {any[]} list */ function scan(list){
    list.forEach(function(o){
      if (o && typeof o.id === 'string' && /^n\d{1,15}$/.test(o.id)){
        used.add(o.id);
        var v = parseInt(o.id.slice(1), 10); if (v > maxN) maxN = v;
      }
      if (o && Array.isArray(o.children)) scan(o.children);
    });
  })(d.roots);
  function genId(){ do { maxN++; } while (used.has('n'+maxN)); return 'n'+maxN; }

  /** @type {Doc['nodes']} */ var tN = new Map();
  /** @type {string[]} */ var tRoots = [];
  /** @type {string | null} */ var tFocus = null;
  /** @type {Set<string>} */ var seenN = new Set();
  /** @param {any} o @param {string | null} parentId @returns {string} */
  function mk(o, parentId){
    if (!o || typeof o !== 'object') throw new DataError('errBadNode');
    var pr = parentId ? rnum(tN.get(parentId).t) : 0;
    var r  = rnum(o.t);
    if (r < 0) r = parentId ? Math.min(LMAX, pr+1) : rnum('CC');
    if (parentId && r < pr) r = pr;
    var id = idIn(o, 'n', seenN) || genId();
    // file cũ (v≤7) dùng cờ boolean vh -> quy về nhánh 'VH'; một loại nhánh gán được nhiều box
    var br = (o.br && BRANCHES.indexOf(o.br) >= 0) ? o.br : (o.vh ? 'VH' : '');
    tN.set(id, { id:id,
                 dept:  String(o.dept  || '').toUpperCase(),
                 title: String(o.title || ''),
                 person:String(o.person|| ''),
                 t: LEVELS[r],
                 star: !!o.star, br: br, collapsed: !!o.collapsed,
                 parent: parentId, children: [],
                 hc: (typeof o.hc === 'number' && isFinite(o.hc) && o.hc >= 0) ? Math.round(o.hc) : null,
                 annot: String(o.annot || '').slice(0, 3),
                 desc: String(o.desc || ''),
                 rowShift: (typeof o.rowShift === 'number' && isFinite(o.rowShift) && o.rowShift > 0) ? Math.round(o.rowShift) : 0,
                 hideLv: !!o.hideLv, stack: !!(parentId && o.stack) });
    if (o.focus && !tFocus) tFocus = id;
    (o.children || []).forEach(/** @param {any} c */ function(c){ tN.get(id).children.push(mk(c, id)); });
    return id;
  }
  d.roots.forEach(/** @param {any} rt */ function(rt){ tRoots.push(mk(rt, null)); });

  /** @type {Cig[]} */ var tCig = [];
  /** @type {Set<string>} */ var seenC = new Set();
  list(d.cigs).forEach(function(c){
    if (!c || typeof c !== 'object') return;
    tCig.push({ id: idIn(c, 'c', seenC), code:String(c.code||''), name:String(c.name||'') });
  });
  var maxC = maxOf(seenC);
  tCig.forEach(function(c){ if (!c.id){ c.id = 'c' + (++maxC); } });

  /** @type {FcGroup[]} */ var tG = [];
  /** @type {Fc[]} */ var tF = [];
  /** @type {Set<string>} */ var seenG = new Set();
  /** @type {Set<string>} */ var seenF = new Set();
  list(d.fcGroups).forEach(function(g){
    if (!g || typeof g !== 'object') return;
    var cbOk = g.cbqlns && tN.has(g.cbqlns);
    if (g.cbqlns && !cbOk) dropped.push('group ' + (g.code || g.name || g.id) + ' cbqlns ' + g.cbqlns);
    tG.push({ id: idIn(g, 'g', seenG), code: String(g.code||''), name: String(g.name||''), cbqlns: cbOk ? g.cbqlns : null, byCig: !!g.byCig });
  });
  var maxG = maxOf(seenG);
  tG.forEach(function(g){ if (!g.id) g.id = 'g' + (++maxG); });
  list(d.fcs).forEach(function(x){
    if (!x || typeof x !== 'object') return;
    var gOk = tG.some(function(g){ return g.id === x.groupId; });
    if (x.groupId && !gOk) dropped.push('fc ' + (x.code || x.id) + ' group ' + x.groupId);
    tF.push({ id: idIn(x, 'f', seenF), code: String(x.code||''), name: String(x.name||''), groupId: gOk ? x.groupId : null });
  });
  var maxF = maxOf(seenF);
  tF.forEach(function(f){ if (!f.id) f.id = 'f' + (++maxF); });
  // Box vai trò + ma trận luật; file bản cũ (chưa có roleBoxes) -> dựng bộ mặc định, giữ tên từ finance cũ
  /** @type {RoleBox[]} */ var tRB = [];
  /** @type {Set<string>} */ var seenR = new Set();
  /** @type {Set<string>} */ var oldSelf = new Set();      // box có tick "tự PD" kiểu cũ (áp cho mọi ô có box đó)
  list(d.roleBoxes).forEach(function(rb){
    if (!rb || typeof rb !== 'object') return;
    var id = idIn(rb, 'r', seenR);
    if (rb.kind === 'node'){
      if (typeof rb.nodeId === 'string' && tN.has(rb.nodeId)){ tRB.push({ id:id, kind:'node', nodeId:rb.nodeId }); if (old && rb.pdBelow) oldSelf.add(id); }
      else dropped.push('role ' + (rb.id || '?') + ' node ' + rb.nodeId);
    } else {
      tRB.push({ id:id, kind:'free', title:String(rb.title||''), person:String(rb.person||'') });
    }
  });
  var maxR = maxOf(seenR);
  tRB.forEach(function(r){ if (!r.id) r.id = 'r' + (++maxR); });
  // Luật: ruleGrids theo scenario; bản rất cũ chỉ có ruleGrid -> thành scenario Chung ('')
  var roleKind = new Map(tRB.map(function(r){ return [r.id, r.kind]; })), cigIds = new Set(tCig.map(function(c){ return c.id; }));
  /** @param {any} src @param {string} label @param {boolean} [keepBlank] @returns {Grid} */
  function cleanGrid(src, label, keepBlank){                 // keepBlank: ô riêng rỗng của CIG là một trạng thái có nghĩa, giữ lại
    /** @type {Grid} */ var out = {};
    if (!src || typeof src !== 'object') return out;
    FLOWS.forEach(function(fl){
      var row = src[fl];
      if (!row || typeof row !== 'object') return;
      COLS.forEach(function(c){
        if (FIXED_CBQLNS[fl] === c) return;
        var a = row[c];
        if (!a || typeof a !== 'object') return;
        /** @type {Cell} */ var o = { self:{} };
        SCOPES.forEach(function(s){
          if (typeof a[s] !== 'string') return;
          if (a[s] === VLINE || a[s] === NONE || roleKind.has(a[s])) o[s] = a[s];
          else dropped.push('rule ' + label + ' ' + fl + '/' + c + ' role ' + a[s]);
          o.self[s] = roleKind.get(a[s]) === 'node' && (old ? oldSelf.has(a[s]) : !!a.self && a.self[s] === true);
        });
        o = tidyCell(o);
        if (keepBlank || cellScopes(o).length) (out[fl] = out[fl] || {})[c] = o;
      });
    });
    return out;
  }
  /** @param {any} src @param {any} legacy @param {string} label @returns {GridFamily} */
  function cleanFamily(src, legacy, label){
    /** @type {GridFamily} */ var out = { '': {} };
    if (src && typeof src === 'object'){
      Object.keys(src).forEach(function(k){
        if (k !== '' && !cigIds.has(k)){ dropped.push('grid ' + label + ' cig ' + k); return; }  // grid mồ côi -> bỏ
        out[k] = cleanGrid(src[k], label + (k ? '/' + k : ''), !!k && !old);
      });
    } else if (legacy && typeof legacy === 'object'){
      out[''] = cleanGrid(legacy, label);
    }
    Object.keys(out).forEach(function(k){
      if (!k) return;
      if (old) out[k] = diffGrid(out[k], out['']);
      if (!Object.keys(out[k]).length) delete out[k];        // không có ô riêng nào = theo Chung hoàn toàn
    });
    return out;
  }
  var tGrids  = cleanFamily(d.ruleGrids, d.ruleGrid, 'flow');
  var tVGrids = cleanFamily(d.vlineGrids, null, 'vline');

  // Cây ngành dọc: node import phải trỏ tới box còn tồn tại; hỏng thì bỏ cả nhánh đó (và báo). ID: quét trước để cấp mới không đụng ID có sẵn.
  var usedV = new Set(), maxV = 0;
  (/** @param {any[]} list */ function scanV(list){
    list.forEach(function(o){
      if (o && typeof o.id === 'string' && /^v\d{1,15}$/.test(o.id)){ usedV.add(o.id); var v = parseInt(o.id.slice(1), 10); if (v > maxV) maxV = v; }
      if (o && Array.isArray(o.children)) scanV(o.children);
    });
  })(list(d.vroots));
  function genV(){ do { maxV++; } while (usedV.has('v'+maxV)); return 'v'+maxV; }
  /** @type {Doc['vnodes']} */ var tVN = new Map();
  /** @type {string[]} */ var tVRoots = [];
  /** @type {Set<string>} */ var seenV = new Set();
  /** @type {Map<string, string>} */ var usedOrg = new Map();      // orgId -> nhãn cấp trên đã nhận nó
  /** @param {string | null} pid */
  function vlabel(pid){ var p = pid ? tVN.get(pid) : null; return p ? (p.title || p.dept || p.person || p.id) : ''; }     // '' = đứng ở gốc
  /** @param {any} o @param {string | null} parentId @returns {string | null} */
  function vmk(o, parentId){
    if (!o || typeof o !== 'object') return null;
    var orgId = (typeof o.orgId === 'string' && tN.has(o.orgId)) ? o.orgId : null;
    if (o.orgId && !orgId){ dropped.push('vnode ' + (o.id || '?') + ' org ' + o.orgId); return null; }
    // Một box ★ chỉ có một cấp trên ngành dọc (UI cũng chặn). Hai tuyến -> không chọn thay người dùng: từ chối file, nêu rõ cả hai.
    if (orgId && usedOrg.has(orgId)) throw new DataError('errOrgTwice', { id:orgId, a:usedOrg.get(orgId), b:vlabel(parentId) });
    if (orgId) usedOrg.set(orgId, vlabel(parentId));
    var id = idIn(o, 'v', seenV) || genV();
    tVN.set(id, { id:id, dept:String(o.dept||'').toUpperCase(), title:String(o.title||''),
                  person:String(o.person||''), orgId:orgId, parent:parentId, children:[] });
    (o.children || []).forEach(/** @param {any} c */ function(c){ var cid = vmk(c, id); if (cid) tVN.get(id).children.push(cid); });
    return id;
  }
  list(d.vroots).forEach(function(rt){ var id = vmk(rt, null); if (id) tVRoots.push(id); });

  var x = emptyDoc(lang);
  x.nodes = tN; x.rootIds = tRoots; x.focusId = tFocus; x.next.n = maxN + 1;
  x.vnodes = tVN; x.vroots = tVRoots; x.next.v = maxV + 1;
  x.fcGroups = tG; x.next.g = maxG + 1; x.fcs = tF; x.next.f = maxF + 1;
  if (Array.isArray(d.roleBoxes)){ x.roleBoxes = tRB; x.ruleGrids = tGrids; x.vlineGrids = tVGrids; x.next.r = maxR + 1; }
  x.ruleMode = d.ruleMode === 'vline' ? 'vline' : 'flow';
  // CIG: file có key cigs (kể cả mảng rỗng: người dùng đã cố ý xoá hết) thì tôn trọng; file cũ chưa có khái niệm CIG thì dùng bộ mặc định
  if (Array.isArray(d.cigs)){ x.cigs = tCig; x.next.c = maxC + 1; }
  x.doc = cleanDoc(d.doc, lang);
  return { doc:x, dropped:dropped, old:old };
}
// Trước v12 mỗi CIG giữ một bản chép cả bảng Chung. Chỉ giữ lại ô khác Chung. Ô có ở Chung mà CIG không có nghĩa là CIG đó đã bỏ bước ấy:
// ghi rõ "Không có bước này", nên bảng duyệt tính ra không đổi.
/** @param {Grid} grid @param {Grid} common */
function diffGrid(grid, common){
  /** @type {Grid} */ var out = {};
  FLOWS.forEach(function(fl){ COLS.forEach(function(c){
    var a = gridCell(grid, fl, c), b = gridCell(common, fl, c), o = a ? (sameCell(a, b) ? null : tidyCell(a)) : b ? { ALL:NONE } : null;
    if (o) (out[fl] = out[fl] || {})[c] = o;
  }); });
  return out;
}
