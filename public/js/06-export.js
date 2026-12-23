"use strict";
/* [7] Xuất & Lưu: TSV, JSON (applyState), .drawio — Org Builder. Các file js/ dùng chung state global, nạp theo thứ tự trong index.html. */
/* ============ [7] XUẤT & LƯU ============ */
// Ô TSV cho Excel: quote ô có tab / xuống dòng / ngoặc kép; ô bắt đầu bằng = + - @ thêm dấu ' để Excel
// hiểu là text thay vì công thức (chặn formula injection; "-abc" cũng khỏi thành #NAME?). Dùng cho MỌI đường copy.
function q(s){
  s = String(s == null ? '' : s);
  if (/^\s*[=+\-@]/.test(s)) s = "'" + s;
  return /[\t\r\n"]/.test(s) ? '"' + s.replace(/"/g,'""') + '"' : s;
}
function tsv(){
  var g = buildGrid(layout());
  var lines = [ g.header.map(q).join('\t') ];
  g.rows.forEach(function(r){ lines.push(r.map(q).join('\t')); });
  return lines.join('\n');
}
function copyText(txt, okMsg){
  function ok(){ msg(okMsg); }
  function fb(){
    var ta = document.createElement('textarea'); ta.value = txt;
    document.body.appendChild(ta); ta.select();
    try{
      if (!document.execCommand('copy')) throw new Error('copy failed');   // bị chặn thì trả false, không throw
      ok();
    }catch(e){ msg(t('msgCopyBlocked')); }
    document.body.removeChild(ta);
  }
  if (navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(ok, fb);
  } else fb();
}
function copyTable(){
  var L = layout();
  if (!L.vis.size){ msg(t('msgNothingCopy')); return; }
  var hidden = nodes.size - L.vis.size;
  copyText(tsv(), tf('msgCopiedView', { hidden: hidden ? tf('hiddenSuffix', { n: hidden }) : '' }));
}
function dl(blob, name){
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href); }, 500);
}
function ser(id){
  var n = nodes.get(id);
  return { id:n.id, dept:n.dept, title:n.title, person:n.person, t:n.t,
           star: n.star || undefined,
           br: n.br || undefined,
           collapsed: n.collapsed || undefined,
           focus: (id === focusId) || undefined,
           hc: n.hc == null ? undefined : n.hc,
           annot: n.annot || undefined,
           desc: n.desc || undefined,
           rowShift: n.rowShift || undefined,
           hideLv: n.hideLv || undefined,
           stack: n.stack || undefined,
           children: n.children.map(ser) };
}
// File của tài liệu đang làm: tên gợi ý cho lần Lưu sau, và handle (Chrome / Edge) để hộp chọn nơi lưu mở đúng thư mục cũ
var docFile = { name:'orgchart.json', handle:null }, saving = false;
// Chrome / Edge: hộp chọn nơi lưu của trình duyệt, nên biết chắc file đã ghi xong. Người dùng đóng hộp hoặc ghi lỗi -> tài liệu VẪN là chưa lưu.
// Trình duyệt khác: tải file xuống như trước. Trong lúc ghi mà tài liệu đổi tiếp thì cũng vẫn là chưa lưu.
function saveJSON(){
  if (saving) return;
  var at = JSON.stringify(serializeAll()), txt = JSON.stringify(serializeAll(), null, 1);
  function saved(text){
    if (JSON.stringify(serializeAll()) === at){ dirty = false; lastSnapKey = null; }   // mốc mới: lần gõ đầu tiên sau Save chụp đúng trạng thái vừa lưu
    msg(text);
  }
  function download(){ dl(new Blob([txt], {type:'application/json'}), docFile.name); saved(tf('msgSavedJson', { f: docFile.name })); }
  if (!window.showSaveFilePicker){ download(); return; }
  var opt = { id:'orgbuilder', suggestedName:docFile.name, types:[{ description:'JSON', accept:{ 'application/json':['.json'] } }] };
  if (docFile.handle) opt.startIn = docFile.handle;
  saving = true;
  return window.showSaveFilePicker(opt).then(function(h){
    return h.createWritable()
      .then(function(w){ return w.write(txt).then(function(){ return w.close(); }); })
      .then(function(){ docFile = { name:h.name, handle:h }; saved(tf('msgSavedTo', { f: h.name })); }, function(){ msg(t('msgSaveFail')); });
  }, function(e){
    if (e && e.name === 'AbortError') msg(t('msgSaveCancel'));
    else download();                                 // trình duyệt không cho mở hộp chọn (vd trang nằm trong iframe)
  }).then(function(){ saving = false; });
}
// Đọc một document (file JSON hoặc snapshot Undo) vào state. Kiểm tra: cấu trúc, ID hợp lệ và DUY NHẤT theo từng loại
// (trùng -> ném lỗi, file bị từ chối vì không biết tham chiếu trỏ vào bản nào), cấp con >= cấp cha; ID thiếu/sai định dạng
// thì cấp mới. Tham chiếu hỏng (CBQLNS, nhóm của FC, box vai trò, ô luật, grid theo CIG, node ngành dọc import) bị bỏ và
// đếm vào kết quả trả về { dropped:[...], old } để loadJSON báo cho người dùng thay vì im lặng. old = file trước v12, luật đã được nâng cấp.
function applyState(d){
  if (!d || typeof d !== 'object' || !Array.isArray(d.roots)) throw new Error(t('errBadRoot'));
  var dropped = [], old = !(typeof d.v === 'number' && d.v >= 12);
  function idIn(o, prefix, seen){                // ID hợp lệ + chưa gặp -> dùng; sai định dạng -> null (cấp mới); trùng -> lỗi
    if (!(typeof o.id === 'string' && new RegExp('^' + prefix + '\\d{1,15}$').test(o.id))) return null;   // ≤ 15 chữ số: bộ đếm kế tiếp vẫn là số nguyên chính xác
    if (seen.has(o.id)) throw new Error(tf('errDupId', { id:o.id }));
    seen.add(o.id); return o.id;
  }
  function maxOf(seen){ var m = 0; seen.forEach(function(id){ var v = parseInt(id.slice(1), 10); if (v > m) m = v; }); return m; }

  var used = new Set(), maxN = 0;
  (function scan(list){
    list.forEach(function(o){
      if (o && typeof o.id === 'string' && /^n\d{1,15}$/.test(o.id)){
        used.add(o.id);
        var v = parseInt(o.id.slice(1), 10); if (v > maxN) maxN = v;
      }
      if (o && Array.isArray(o.children)) scan(o.children);
    });
  })(d.roots);
  function genId(){ do { maxN++; } while (used.has('n'+maxN)); return 'n'+maxN; }

  var tN = new Map(), tRoots = [], tFocus = null, seenN = new Set();
  function mk(o, parentId){
    if (!o || typeof o !== 'object') throw new Error(t('errBadNode'));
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
    (o.children || []).forEach(function(c){ tN.get(id).children.push(mk(c, id)); });
    return id;
  }
  d.roots.forEach(function(rt){ tRoots.push(mk(rt, null)); });

  var tCig = [], seenC = new Set();
  (Array.isArray(d.cigs) ? d.cigs : []).forEach(function(c){
    if (!c || typeof c !== 'object') return;
    tCig.push({ id: idIn(c, 'c', seenC), code:String(c.code||''), name:String(c.name||'') });
  });
  var maxC = maxOf(seenC);
  tCig.forEach(function(c){ if (!c.id){ c.id = 'c' + (++maxC); } });

  var tG = [], tF = [], seenG = new Set(), seenF = new Set();
  (Array.isArray(d.fcGroups) ? d.fcGroups : []).forEach(function(g){
    if (!g || typeof g !== 'object') return;
    var cbOk = g.cbqlns && tN.has(g.cbqlns);
    if (g.cbqlns && !cbOk) dropped.push('group ' + (g.code || g.name || g.id) + ' cbqlns ' + g.cbqlns);
    tG.push({ id: idIn(g, 'g', seenG), code: String(g.code||''), name: String(g.name||''), cbqlns: cbOk ? g.cbqlns : null, byCig: !!g.byCig });
  });
  var maxG = maxOf(seenG);
  tG.forEach(function(g){ if (!g.id) g.id = 'g' + (++maxG); });
  (Array.isArray(d.fcs) ? d.fcs : []).forEach(function(x){
    if (!x || typeof x !== 'object') return;
    var gOk = tG.some(function(g){ return g.id === x.groupId; });
    if (x.groupId && !gOk) dropped.push('fc ' + (x.code || x.id) + ' group ' + x.groupId);
    tF.push({ id: idIn(x, 'f', seenF), code: String(x.code||''), name: String(x.name||''), groupId: gOk ? x.groupId : null });
  });
  var maxF = maxOf(seenF);
  tF.forEach(function(f){ if (!f.id) f.id = 'f' + (++maxF); });
  // Box vai trò + ma trận luật; file bản cũ (chưa có roleBoxes) -> dựng bộ mặc định, giữ tên từ finance cũ
  var tRB = [], seenR = new Set(), oldSelf = new Set();      // oldSelf: box có tick "tự PD" kiểu cũ (áp cho mọi ô có box đó)
  (Array.isArray(d.roleBoxes) ? d.roleBoxes : []).forEach(function(rb){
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
  function cleanGrid(src, label, keepBlank){                 // keepBlank: ô riêng rỗng của CIG là một trạng thái có nghĩa, giữ lại
    var out = {};
    if (!src || typeof src !== 'object') return out;
    FLOWS.forEach(function(fl){
      var row = src[fl];
      if (!row || typeof row !== 'object') return;
      COLS.forEach(function(c){
        if (FIXED_CBQLNS[fl] === c) return;
        var a = row[c];
        if (!a || typeof a !== 'object') return;
        var o = { self:{} };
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
  function cleanFamily(src, legacy, label){
    var out = { '': {} };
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
  (function scanV(list){
    list.forEach(function(o){
      if (o && typeof o.id === 'string' && /^v\d{1,15}$/.test(o.id)){ usedV.add(o.id); var v = parseInt(o.id.slice(1), 10); if (v > maxV) maxV = v; }
      if (o && Array.isArray(o.children)) scanV(o.children);
    });
  })(Array.isArray(d.vroots) ? d.vroots : []);
  function genV(){ do { maxV++; } while (usedV.has('v'+maxV)); return 'v'+maxV; }
  var tVN = new Map(), tVRoots = [], seenV = new Set(), usedOrg = new Map();   // orgId -> nhãn cấp trên đã nhận nó
  function vlabel(pid){ var p = pid ? tVN.get(pid) : null; return p ? (p.title || p.dept || p.person || p.id) : t('vRootLabel'); }
  function vmk(o, parentId){
    if (!o || typeof o !== 'object') return null;
    var orgId = (typeof o.orgId === 'string' && tN.has(o.orgId)) ? o.orgId : null;
    if (o.orgId && !orgId){ dropped.push('vnode ' + (o.id || '?') + ' org ' + o.orgId); return null; }
    // Một box ★ chỉ có một cấp trên ngành dọc (UI cũng chặn). Hai tuyến -> không chọn thay người dùng: từ chối file, nêu rõ cả hai.
    if (orgId && usedOrg.has(orgId)) throw new Error(tf('errOrgTwice', { id: orgId, a: usedOrg.get(orgId), b: vlabel(parentId) }));
    if (orgId) usedOrg.set(orgId, vlabel(parentId));
    var id = idIn(o, 'v', seenV) || genV();
    tVN.set(id, { id:id, dept:String(o.dept||'').toUpperCase(), title:String(o.title||''),
                  person:String(o.person||''), orgId:orgId, parent:parentId, children:[] });
    (o.children || []).forEach(function(c){ var cid = vmk(c, id); if (cid) tVN.get(id).children.push(cid); });
    return id;
  }
  (Array.isArray(d.vroots) ? d.vroots : []).forEach(function(rt){ var id = vmk(rt, null); if (id) tVRoots.push(id); });

  nodes = tN; rootIds = tRoots; focusId = tFocus;
  fcGroups = tG; fcs = tF;
  seq = maxN + 1; gseq = maxG + 1; fseq = maxF + 1;
  if (Array.isArray(d.roleBoxes)){ roleBoxes = tRB; ruleGrids = tGrids; vlineGrids = tVGrids; rseq = maxR + 1; }
  else seedRules();
  vnodes = tVN; vroots = tVRoots; vseq = maxV + 1; vsel = null;
  ruleMode = d.ruleMode === 'vline' ? 'vline' : 'flow';
  // CIG: file có key cigs (kể cả mảng rỗng — người dùng đã cố ý xóa hết) thì tôn trọng;
  // file cũ chưa có khái niệm CIG thì seed bộ mặc định (giữ ruleGrids đã đọc).
  if (Array.isArray(d.cigs)){ cigs = tCig; cseq = maxC + 1; }
  else { cigs = defaultCigs(); cseq = 4; }
  curCig = '';
  doc = cleanDoc(d.doc);
  sel = null;
  return { dropped: dropped, old: old };
}
// Trước v12 mỗi CIG giữ một bản chép cả bảng Chung. Chỉ giữ lại ô khác Chung. Ô có ở Chung mà CIG không có nghĩa là CIG đó đã bỏ bước ấy:
// ghi rõ "Không có bước này", nên bảng duyệt tính ra không đổi.
function diffGrid(grid, common){
  var out = {};
  FLOWS.forEach(function(fl){ COLS.forEach(function(c){
    var a = gridCell(grid, fl, c), b = gridCell(common, fl, c), o = a ? (sameCell(a, b) ? null : a) : b ? { ALL:NONE } : null;
    if (o) (out[fl] = out[fl] || {})[c] = o;
  }); });
  return out;
}
function loadJSON(file){
  file.text().then(function(txt){
    var d;
    try { d = JSON.parse(txt); }
    catch(e){ msg(t('msgBadJson')); return; }
    var st, old = dirty ? { snap:JSON.stringify(serializeAll()), file:docFile, oldRules:oldRules } : null;
    try { st = applyState(d); }
    catch(e){ msg(tf('msgBadStructWhy', { why: e.message })); return; }
    undoStack.length = 0; lastSnapKey = null; dirty = false;
    openedOver = old; if (old) undoStack.push(old.snap);      // tài liệu cũ chưa lưu: giữ làm bước Undo cuối cùng
    docFile = { name:file.name || 'orgchart.json', handle:null };
    oldRules = st.old;
    renderAll();
    var note = st.dropped.length ? ' · ' + tf('msgDroppedRefs', { n: st.dropped.length }) : '';   // tham chiếu hỏng bị bỏ: nói ra, không im lặng
    var gains = st.old ? restGains(approvalState()).length : 0;
    if (gains) note += ' · ' + tf('msgRestGain', { n: gains });                                    // nghĩa mới của "Còn lại" làm có thêm người duyệt
    if (typeof d.v === 'number' && d.v > SCHEMA_V) msg(tf('msgNewerFile', { v: d.v, s: SCHEMA_V }) + note);
    else msg(t('msgOpened') + note);
  }).catch(function(){ msg(t('msgReadFail')); });
}
// Chữ -> XML. Ký tự điều khiển và nửa cặp surrogate lẻ không được phép có trong XML (một ký tự là hỏng cả file .drawio) nên bị bỏ;
// xuống dòng ghi thành &#10; vì xuống dòng thật trong thuộc tính bị đọc thành dấu cách.
function xesc(s){
  return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g, function(m){ return m.length === 2 ? m : ''; })
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/\r\n?|\n/g, '&#10;');
}
function exportDrawio(){
  var L = layout();
  if (!L.vis.size){ msg(t('msgNothingExport')); return; }
  var cells = '<mxCell id="0"/><mxCell id="1" parent="0"/>';
  function html(s){ return xesc(s).replace(/&#10;/g, '<br>'); }      // nhãn là HTML: nhiều người = nhiều dòng
  L.vis.forEach(function(id){
    var n = nodes.get(id), pv = L.pos.get(id);
    var fill = TCOLOR[n.t] || '#FFFFFF';
    var parts = [];
    if (n.dept)   parts.push('<b>' + html(n.dept) + '</b>');
    if (n.title)  parts.push('<b>' + html(n.title) + '</b>');
    if (n.person) parts.push('<i>' + html(n.person) + '</i>');
    cells += '<object label="' + xesc(parts.join('<br>')) + '" cap_T="' + xesc(n.t) + '"'
          +  ' dept="' + xesc(n.dept) + '" title_role="' + xesc(n.title) + '"'
          +  ' person="' + xesc(n.person) + '"' + (n.star ? ' cbqlns="1"' : '') + ' id="' + id + '">'
          +  '<mxCell style="rounded=0;whiteSpace=wrap;html=1;fillColor=' + fill + ';strokeColor=#000000;" vertex="1" parent="1">'
          +  '<mxGeometry x="' + pv.x + '" y="' + pv.y + '" width="' + BW + '" height="' + BH + '" as="geometry"/>'
          +  '</mxCell></object>';
  });
  var i = 0;
  L.vis.forEach(function(id){
    nodes.get(id).children.forEach(function(c){
      if (!L.vis.has(c)) return;
      cells += '<mxCell id="e' + (++i) + '" style="edgeStyle=orthogonalEdgeStyle;html=1;endArrow=none;"'
            +  ' edge="1" parent="1" source="' + id + '" target="' + c + '">'
            +  '<mxGeometry relative="1" as="geometry"/></mxCell>';
    });
  });
  var xml = '<mxfile host="app.diagrams.net"><diagram name="Org" id="org1">'
          + '<mxGraphModel dx="1000" dy="800" grid="1" gridSize="10" page="1" pageWidth="1600" pageHeight="1200"><root>'
          + cells + '</root></mxGraphModel></diagram></mxfile>';
  dl(new Blob([xml], {type:'application/xml'}), 'orgchart.drawio');
  var hidden = nodes.size - L.vis.size;
  msg(tf('msgDrawioSaved', { hidden: hidden ? tf('drawioHiddenSuffix', { n: hidden }) : '' }));
}
