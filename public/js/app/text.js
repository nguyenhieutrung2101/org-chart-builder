/* [app] Dữ liệu -> chữ cho người đọc, theo ngôn ngữ đang dùng: nhãn, tên, bảng, lời giải thích, câu báo lỗi. Không file nào trong core/ tự dựng chữ. */
import { approvalState, bmoOf, branchOf, resolveRow, scenariosOf } from '../core/approval.js';
import { cigById, vdisp } from '../core/doc.js';
import { q } from '../core/excel.js';
import { DataError } from '../core/file.js';
import { placeOf } from '../core/history.js';
import { keyLabel, layout, paths } from '../core/org.js';
import { ownCount } from '../core/rules.js';
import { COLS, RESULT_ORDER } from '../core/schema.js';
import { LANG, t, tf } from '../platform/lang.js';
import { D, V } from './state.js';

/* ---------- nhãn của khoá dữ liệu ---------- */
/** @type {Record<string, string>} */
const FLOW_EN = {'Xanh':'Green','Vàng':'Yellow','Đỏ':'Red','Tím':'Purple','NNS':'Additional budget'};
/** @type {Record<string, string>} */
const COL_EN  = {'TĐ1':'R1','TĐ2':'R2','TĐ3':'R3','TĐ4':'R4','TĐ*':'R*','PD':'Approval'};
/** @param {string} f */
export function flowLabel(f){ return LANG === 'en' ? (FLOW_EN[f] || f) : f; }
/** @param {string} c */
export function colLabel(c){ return LANG === 'en' ? (COL_EN[c] || c) : c; }
/** @param {Scope} s */
export function segLabel(s){ return t(`seg${s}`); }

/* ---------- box, người, nhóm, CIG ---------- */
/** @param {{ dept: string, title: string, person: string }} n */
export function dispName(n){ return n.dept || n.title || n.person || t('emptyBox'); }
/** @param {Frozen<OrgNode>} n */
export function cellText(n){
  var p = [n.dept, n.title, n.person].filter(Boolean);
  if (n.star) p.push('★ ' + t('cbqlns'));
  return p.length ? p.join('\n') : t('emptyBox');
}
/** @param {Frozen<OrgNode>} n */
function roleText(n){
  return [n.title || n.dept, n.person].filter(Boolean).join('\n') || t('emptyBox');
}
/** @param {Frozen<VNode>} v */
export function vname(v){ var d = vdisp(v); return d.person || d.title || d.dept || t('emptyBox'); }
// Danh sách tên trong thông báo: tối đa 3 tên khác nhau, còn lại ghi số
/** @param {string[]} list */
export function someNames(list){ var u = Array.from(new Set(list)); return u.slice(0, 3).join(', ') + (u.length > 3 ? ' (+' + (u.length - 3) + ')' : ''); }
/** @param {Frozen<RoleBox> | FixedBox | null} rb */
export function roleBoxText(rb){                     // nội dung đầy đủ (nhiều dòng) cho ô kết quả
  if (!rb) return '—';
  if (rb.kind === 'vline') return t('vlineBoxName');
  if (rb.kind === 'none') return t('noneBoxName');
  if (rb.kind === 'node'){
    var n = D.nodes.get(rb.nodeId);
    return n ? roleText(n) : t('roleDeleted');
  }
  return [rb.title, rb.person].filter(Boolean).join('\n') || t('unnamed');
}
// {t: chức danh, p: người} — chip/palette chỉ hiện 2 thông tin cần thiết, không kèm khối/phòng
/** @param {Frozen<RoleBox> | FixedBox | null} rb */
export function rolePair(rb){
  if (!rb) return { t:'—', p:'' };
  if (rb.kind === 'vline') return { t: t('vlineBoxName'), p:'' };
  if (rb.kind === 'none') return { t: t('noneBoxName'), p:'' };
  if (rb.kind === 'node'){
    var n = D.nodes.get(rb.nodeId);
    return n ? { t: n.title || n.dept || t('emptyBox'), p: n.person || '' }
             : { t: t('roleDeleted'), p:'' };
  }
  return { t: rb.title || t('unnamed'), p: rb.person || '' };
}
/** @param {Frozen<RoleBox> | FixedBox | null} rb */
export function roleBoxName(rb){ return rolePair(rb).t; }
/** @param {Frozen<FcGroup>} g */
export function groupLabel(g){ return (g.code ? g.code + ' · ' : '') + (g.name || t('groupUnnamed')); }
/** @param {string} id */
export function cigCode(id){ return (cigById(id) || {}).code || t('groupUnnamed'); }
/** @param {string} id */
function scenName(id){ return id ? cigCode(id) : t('scenCommon'); }
/** @param {string} id */
export function scenLabel(id){ var n = ownCount(id); return scenName(id) + (n ? ' · ' + n : ''); }      // "Chung" / "CI-SM · 2" (2 ô riêng)

/* ---------- kết quả tra luật ---------- */
// Chữ của một bước. "—" chỉ còn một nghĩa: không có bước này. Chưa có người duyệt thì nói thiếu gì, không để giống "không cần".
/** @param {ApprovalState} S @param {StepResult} r */
export function stepText(S, r){
  if (r.st === 'none')    return '—';
  if (r.st === 'noBmo')   return t('noCbqlns');
  if (r.st === 'noVline') return t('noVlineDef');
  if (r.st === 'noPd')    return t('cellNoPd');
  if (r.st === 'noRule')  return r.blank ? t('cellBlank') : tf('cellNoRule', { br: segLabel(r.br) });
  if (r.by.kind === 'role') return roleBoxText(S.roles.get(r.by.id));
  if (r.by.kind === 'vnode'){
    var d = vdisp(S.vnodes.get(r.by.id));
    return [d.title || d.dept, d.person].filter(Boolean).join('\n') || t('emptyBox');
  }
  var n = S.nodes.get(r.by.id);
  return roleText(n) + (r.fixed && !n.star ? t('starRemoved') : '') + (r.self ? t('pdDelegatedNote') : '');
}
// Vì sao ra người này, hoặc vì sao chưa có ai — hiện khi rê chuột vào ô của bảng kết quả
/** @param {ApprovalState} S @param {StepResult} r */
export function whyText(S, r){
  /** @param {string} id */
  function box(id){ return dispName(S.nodes.get(id)); }
  if (r.fixed) return t(r.st === 'ok' ? 'whyFixed' : 'whyNoBmo');
  var L = [ r.src ? tf('whyOwn', { cig: cigCode(r.src) }) : t('whyCommon') ];
  if (r.blank) L.push(t(r.st === 'none' ? 'whyBlank' : r.st === 'noPd' ? 'whyNoPd' : 'whyOwnBlank'));
  else if (r.st === 'noBmo') L.push(t('whyNoBmo'));
  else {
    if (r.br) L.push(r.via ? tf('whyBranch', { br: segLabel(r.br), box: box(r.via) }) : t('whyNoBranch'));
    if (r.st === 'noRule') L.push(tf('whyNoRule', { list: r.have.map(segLabel).join(', ') }));
    if (r.scope === 'REST' && r.br !== 'REST') L.push(tf('whyRest', { br: segLabel(r.br) }));
    if (r.st === 'none') L.push(t('whyNone'));
    else if (r.scope === 'ALL' && D.ruleMode !== 'vline') L.push(t('whyAll'));
    if (r.vline) L.push(t(r.st === 'ok' ? 'whyVline' : 'whyNoVline'));
    if (r.self) L.push(tf('whySelf', { box: box(r.self) }));
  }
  return L.join('\n');
}
// Kết quả đang tính theo bộ luật nào — hiện trên đầu bảng, trong bản in và trong bản copy sang Excel
export function resModeText(){ return t('resModeLbl') + ' ' + t(D.ruleMode === 'vline' ? 'modeVline' : 'modeFlow'); }
// Các khối của bảng: { key, g, cig, head }. Luồng duyệt là hàm của NHÓM (mọi FC cùng nhóm chung một luồng) nên mặc định gộp theo nhóm; nhóm bật
// "Theo CIG" thì mỗi CIG một khối. Nhóm để "1 luồng" tính theo Chung: có CIG đã sửa riêng thì đầu khối nói rõ luật riêng đó không nằm ở đây.
/** @param {ApprovalState} S */
export function flowBlocks(S){
  /** @type {FlowBlock[]} */ var blocks = [];
  var own = S.cigs.filter(function(c){ return S.fam[c.id]; }).map(function(c){ return cigCode(c.id); }).join(', ');
  /** @param {string} id @param {Frozen<FcGroup> | null} g @param {string[]} lines */
  function push(id, g, lines){
    scenariosOf(S, g).forEach(function(cig){
      var tail = cig ? t('lineCig') + cigCode(cig) : own && g ? tf('lineCigOwn', { list: own }) : '';
      blocks.push({ key: id + '|' + (cig || ''), g:g, cig:cig, head: lines.concat(tail || []).join('\n') });
    });
  }
  /** @param {Frozen<FcGroup> | null} g */
  function branchLine(g){ var n = bmoOf(S, g); return t('lineBranch') + (n ? segLabel(branchOf(S, n).br) : t('branchUnknown')); }
  if (V.flowViewByFc){
    var groupById = new Map(S.groups.map(function(g){ return [g.id, g]; }));
    S.fcs.forEach(function(f){
      var g = groupById.get(f.groupId) || null;
      push(f.id, g, [ f.code || t('noCodeLong'), f.name || '', g ? t('lineGroup') + groupLabel(g) : t('optNoGroup'), branchLine(g) ]);
    });
    return blocks;
  }
  /** @type {Map<string, string[]>} */ var codes = new Map();      // gom mã FC theo nhóm 1 lượt, thay vì lọc lại cho mỗi nhóm
  S.fcs.forEach(function(f){ if (f.groupId){ if (!codes.has(f.groupId)) codes.set(f.groupId, []); codes.get(f.groupId).push(f.code || t('noCode')); } });
  S.groups.forEach(function(g){
    var n = bmoOf(S, g);
    push(g.id, g, [ groupLabel(g), t('lineCbqlns') + (n ? n.person || dispName(n) : t('unassigned')), branchLine(g), 'FC: ' + (codes.get(g.id) || [t('noFc')]).join(', ') ]);
  });
  return blocks;
}
// Một mục của bảng Kiểm tra luật (ruleIssues ở core/approval.js) -> câu mô tả
/** @param {ApprovalState} S @param {RuleIssue} x */
export function issueText(S, x){
  var n = (x.groups || x.fcs || x.cells || x.dups || []).length;
  return tf(`ck_${x.blank ? 'blank' : x.kind}`, { n:n, at: x.cig ? cigCode(x.cig) : t('scenCommon'), flow: x.flow && flowLabel(x.flow), step: x.col && colLabel(x.col), br: (x.brs || []).map(segLabel).join(', '),
    who: x.by && stepText(S, { st:'ok', by:x.by }).replace(/\n/g, ' · '), steps: (x.cols || []).map(colLabel).join(', '), list: (x.cigs || []).map(codeName).join(', ') });
}
/** @param {{ code: string, name: string }} o */
export function codeName(o){ return o.code || o.name || t('groupUnnamed'); }             // nhóm, FC, CIG: mã, không có thì tên

/* ---------- bảng chữ cho Excel ---------- */
/** @param {ChartLayout} L */
export function buildGrid(L){
  var header = L.keys.map(keyLabel);
  var rows = paths(L.vis).map(function(pth){
    var cells = new Array(L.keys.length).fill('');
    var first = L.row.get(pth[0].id), last = L.row.get(pth[pth.length-1].id);
    for (var c = first; c <= last; c++) cells[c] = '—';
    pth.forEach(function(n){ cells[L.row.get(n.id)] = cellText(n); });
    return cells;
  });
  return { header: header, rows: rows };
}
export function tsv(){
  var g = buildGrid(layout());
  var lines = [ g.header.map(q).join('\t') ];
  g.rows.forEach(function(r){ lines.push(r.map(q).join('\t')); });
  return lines.join('\n');
}
// TSV của hai bảng nhập liệu cho nút Copy — cùng cột với định dạng dán, nên copy ở app này rồi dán lại vẫn khớp đúng nhóm (theo mã)
export function groupsTsv(){
  var lines = [ [t('thFcgCode'), t('thGrpName'), t('thCbqlns')].map(q).join('\t') ];
  D.fcGroups.forEach(function(g){
    var cb = D.nodes.get(g.cbqlns);
    lines.push([g.code || '', g.name || '', cb ? (cb.person || dispName(cb)) : ''].map(q).join('\t'));
  });
  return lines.join('\n');
}
export function fcsTsv(){
  var byId = new Map(D.fcGroups.map(function(g){ return [g.id, g]; }));
  var lines = [ [t('thFcCode'), t('thFcName'), t('thFcGroup'), t('thFcgCode')].map(q).join('\t') ];
  D.fcs.forEach(function(f){
    var g = byId.get(f.groupId);
    lines.push([f.code || '', f.name || '', g ? (g.name || '') : '', g ? (g.code || '') : ''].map(q).join('\t'));
  });
  return lines.join('\n');
}
export function flowTsv(){
  var S = approvalState(), lines = [ [ (V.flowViewByFc ? t('colFundCenter') : t('colGroupFc')) + ' · ' + resModeText(), t('colFlow') ]
    .concat(COLS.map(colLabel)).map(q).join('\t') ];
  flowBlocks(S).forEach(function(b){
    RESULT_ORDER.forEach(function(flow){
      lines.push([ b.head, flowLabel(flow) ].concat(resolveRow(S, b.g, flow, b.cig).map(function(r){ return stepText(S, r); })).map(q).join('\t'));
    });
  });
  return lines.join('\n');
}

/* ---------- câu báo ---------- */
// Lỗi của dữ liệu đưa vào (DataError ở core/file.js) -> câu nêu lỗi gì, ở đâu
/** @param {any} e @returns {string} */
export function errText(e){
  if (!(e instanceof DataError)) return e.message;
  var a = Object.assign({}, e.args);
  if (e.key === 'errOrgTwice') ['a', 'b'].forEach(function(k){ a[k] = a[k] || t('vRootLabel'); });      // '' = đứng ở gốc
  return tf(e.key, a);
}
// Dòng dán từ Excel cần người xem lại (notes ở core/flow.js) -> câu
/** @param {PasteNote} x */
export function noteText(x){
  /** @param {string} id */
  function group(id){ var g = D.fcGroups.find(function(y){ return y.id === id; }); return g ? codeName(g) : t('optNoGroup'); }
  if (x.kind === 'impAmbCb' || x.kind === 'impNoCb'){
    var cur = D.nodes.get(x.kept);
    return tf(x.kind, x) + (cur ? tf('impKept', { cur: cur.person || dispName(cur) }) : t('impBlank'));
  }
  if (x.kind === 'impAmbGrp') return tf(x.kind, x) + (x.kept ? tf('impGrpKept', { cur:group(x.kept) }) : t('impNoGrp'));
  if (x.kind === 'impTwiceFc') return tf(x.kind, { code:x.code, a:group(x.a), b:group(x.b) });
  return tf(x.kind, x);
}
/** @type {Record<View['tab'] | 'doc', TextKey>} */
const PLACE_NAME = { org:'tabOrg', vline:'tabVline', rules:'tabRules', flow:'tabFlow', doc:'modDocH' };
// Phần vừa lùi / tiến nằm ở đâu: chỉ nói khi nó KHÔNG nằm trên màn hình đang mở, nếu không người dùng bấm mà không thấy gì đổi
/** @param {Change[]} ch */
export function elsewhere(ch){
  var here = V.mod === 'flow' ? V.tab : V.mod, names = new Set(), seen = false;
  ch.forEach(function(c){
    var p = placeOf(c), cell = p.cig !== null;
    if ((p.tab === here || (here === 'doc' && p.tab === 'org')) && !(cell && p.cig !== V.curCig)) seen = true;
    else names.add(t(PLACE_NAME[p.tab]) + (cell ? ' (' + scenName(p.cig) + ')' : ''));
  });
  return seen ? '' : ' · ' + Array.from(names).slice(0, 2).join(', ');
}
