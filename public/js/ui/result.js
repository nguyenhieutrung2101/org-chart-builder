/* [giao diện] Tab Luồng duyệt, phần kết quả: bảng luồng duyệt của từng nhóm / Fund Center, lời giải thích từng ô, và danh sách Kiểm tra luật. */
import { approvalState, resolveRow } from '../core/approval.js';
import { normKey } from '../core/excel.js';
import { COLS, FLOW_COLORS, RESULT_ORDER } from '../core/schema.js';
import { t, tf } from '../platform/lang.js';
import { copyFlowTable } from '../app/files.js';
import { checkList } from '../app/flow.js';
import { D, session, V } from '../app/state.js';
import { cigCode, codeName, colLabel, flowBlocks, flowLabel, issueText, resModeText, segLabel, stepText, whyText } from '../app/text.js';
import { $, debounce, keyed, tableFrame, wireCollapse } from './dom.js';
import { refreshStateLabels } from './labels.js';
import { goTo, showTab } from './nav.js';

/* ---------- bảng luồng duyệt ---------- */
// Khối nào vẫn ra đúng những chữ như lần vẽ trước thì giữ nguyên trong DOM: sửa một nhóm trong 300 nhóm chỉ dựng lại khối của nhóm đó, và
// bảng đang cuộn tới đâu vẫn đứng ở đó. animate = true (tab vừa mở ra với dữ liệu mới, đổi cách xem): 30 dòng đầu nổi lên so le.
// Bộ lọc (#resFilter) chọn DỮ LIỆU trước khi dựng DOM, và chỉ dựng tối đa RES_ROW_CAP dòng (xem theo FC × tách CIG với 2.000 FC
// có thể tới 30.000 dòng / 216.000 ô); vượt thì có dòng nhắc lọc. Copy bảng luồng (flowTsv) vẫn xuất toàn bộ, không phụ thuộc màn hình.
export const RES_ROW_CAP = 2500;
/** @type {{ S: ApprovalState, blocks: FlowBlock[] } | null} */
let resView = null;                           // của lần vẽ cuối — để trả lời "vì sao" khi rê chuột vào một ô
/** @type {{ head: string, tb: HTMLElement } | null} */
let resTbl = null;                            // khung bảng đang hiện, dựng lại khi các cột đổi hoặc khi nó không còn trên trang
/** @param {boolean} [animate] */
export function renderFlowResult(animate){
  var host = $('flowResult'), S = approvalState(), raw = $('resFilter').value.trim(); resView = null;
  renderCheck(S);
  $('resMode').textContent = resModeText();
  $('resFltInfo').textContent = raw ? tf('resFltInfo', { q: raw }) : '';            // chỉ hiện trên bản in: nói rõ bảng đang lọc
  if (!D.fcs.length && !D.fcGroups.length){
    host.innerHTML = '<div class="hint">' + t('flowEmptyHint') + '</div>';
    return;
  }
  var order = RESULT_ORDER, qy = normKey(raw), blocks = flowBlocks(S).filter(function(b){ return !qy || normKey(b.head).indexOf(qy) >= 0; });
  var shown = blocks.slice(0, Math.max(1, Math.floor(RES_ROW_CAP / order.length)));
  /** @type {Map<string, number>} */ var at = new Map();      // khối -> thứ tự
  /** @type {string[][]} */ var tail = [];             // dòng nhắc cuối bảng: [id, chữ]
  resView = { S:S, blocks:shown };
  shown.forEach(function(b, i){
    at.set(b.key, i);
    b.rows = order.map(function(flow){ return resolveRow(S, b.g, flow, b.cig).map(function(r){       // [class, chữ]; đỏ = thiếu người duyệt, khác hẳn "—" = không có bước này
      return [r.st === 'ok' ? '' : r.st === 'none' ? 'dash' : 'miss', stepText(S, r)]; }); });
  });
  if (blocks.length > shown.length) tail.push(['resCap', tf('resCapNote', { n: shown.length * order.length, total: blocks.length * order.length })]);
  var un = V.flowViewByFc ? [] : D.fcs.filter(function(f){ return !f.groupId; });       // gộp nhóm: FC chưa gán nhóm được liệt kê 1 dòng nhắc (không tính được luồng)
  if (un.length) tail.push(['', t('unassignedRow') + un.map(function(f){ return f.code || t('noCode'); }).join(', ')]);

  var head = [ V.flowViewByFc ? t('colFundCenter') : t('colGroupFc'), t('colFlow') ].concat(COLS.map(colLabel));
  if (!resTbl || !resTbl.tb.isConnected || resTbl.head !== head.join('\t')){         // cột chia %, không cuộn ngang; hàng tiêu đề đứng yên khi cuộn
    resTbl = { head: head.join('\t'), tb: tableFrame(host, ' resScroll', head, function(i){ return i === 0 ? '19%' : i === 1 ? '8%' : (73 / COLS.length).toFixed(3) + '%'; }) };
    resTbl.tb.style.width = '100%';
  }
  keyed(resTbl.tb, shown.map(function(b){ return b.key; }).concat(tail.length ? ' tail' : []), function(k){
    return k === ' tail' ? JSON.stringify(tail) : shown[at.get(k)].head + JSON.stringify(shown[at.get(k)].rows);
  }, function(k){
    return k === ' tail' ? resTail(tail, head.length) : resBlock(shown[at.get(k)]);
  }).forEach(function(x, k){
    if (!at.has(k)) return;
    var i = at.get(k), ri = i * order.length; x.el.dataset.blk = String(i);
    if (animate && ri < 30) Array.from(x.el.children).slice(0, 30 - ri).forEach(function(tr, j){ tr.className = 'rise'; tr.style.animationDelay = (ri + j) * 20 + 'ms'; });
  });
}
// Gõ trong các bảng nhập -> tính lại bảng kết quả sau khi ngừng gõ, nếu tab này còn đang mở (tab ẩn đã được đánh dấu cũ, sẽ vẽ lúc mở)
export const refreshFlowResultSoon = debounce(function(){ if (V.mod === 'flow' && V.tab === 'flow') renderFlowResult(); }, 150);
/** @param {FlowBlock} b */
function resBlock(b){                         // mỗi nhóm / FC một tbody: bản in không cắt đôi một khối
  var body = document.createElement('tbody');
  /** @param {HTMLElement} tr @param {string} txt @param {string} [cls] */
  function add(tr, txt, cls){ var td = tr.appendChild(document.createElement('td')); td.textContent = txt; if (cls) td.className = cls; return td; }
  b.rows.forEach(function(cells, i){
    var tr = body.appendChild(document.createElement('tr')), flow = RESULT_ORDER[i], dot = document.createElement('span');
    if (!i) add(tr, b.head).rowSpan = b.rows.length;
    dot.className = 'fdot'; dot.style.background = FLOW_COLORS[flow] || '#ccc';
    var td = add(tr, flowLabel(flow)); td.insertBefore(dot, td.firstChild);
    cells.forEach(function(c){ add(tr, c[1], c[0]); });
  });
  return body;
}
/** @param {string[][]} lines @param {number} cols */
function resTail(lines, cols){
  var body = document.createElement('tbody');
  lines.forEach(function(l){
    var td = body.appendChild(document.createElement('tr')).appendChild(document.createElement('td'));
    if (l[0]) td.id = l[0];
    td.colSpan = cols; td.className = 'dash'; td.textContent = l[1];
  });
  return body;
}
// Rê chuột vào một ô: tính lời giải thích đúng lúc cần (bảng có thể tới 15.000 ô, tính sẵn thì phí). Ô được giữ lại qua nhiều lần vẽ, mà cùng
// một người duyệt có thể ra từ luật khác, nên mỗi lần vẽ xong phải tính lại.
/** @param {MouseEvent} e */
function explainCell(e){
  var td = /** @type {any} */ (e.target.closest && e.target.closest('#flowResult td')), tr = td && td.parentNode, b = tr && resView && resView.blocks[tr.parentNode.dataset.blk];
  if (!b || td._for === resView) return;
  var i = td.cellIndex - (tr.cells.length - COLS.length);                         // hàng đầu khối có thêm ô tên nhóm
  td._for = resView;
  if (i >= 0) td.title = whyText(resView.S, resolveRow(resView.S, b.g, RESULT_ORDER[tr.sectionRowIndex], b.cig)[i]);
}

/* ---------- Kiểm tra luật: những chỗ cần xem lại, mỗi mục nhảy được tới nơi sửa ---------- */
const CHECK_CHIPS = 12;                       // nhiều chỗ hơn thế thì ghi số còn lại
/** @param {ApprovalState} S */
function renderCheck(S){
  var list = checkList(S), bad = list.filter(function(x){ return x.bad; }).length, b = $('bCheck'), host = $('checkBox');
  b.hidden = !S.groups.length && !S.fcs.length;
  b.className = 'chk ' + (bad ? 'bad' : list.length ? 'warn' : 'ok');
  b.textContent = t('btnCheck') + (list.length ? ' · ' + list.length : ' ✓');
  b.title = list.length ? tf('tipCheck', { bad: bad, warn: list.length - bad }) : t('tipCheckOk');
  b.setAttribute('aria-expanded', String(V.checkOpen));
  host.hidden = b.hidden || !V.checkOpen; host.innerHTML = '';
  $('resSec').classList.toggle('checking', !host.hidden);
  if (host.hidden) return;
  if (!list.length) host.textContent = t('tipCheckOk');
  list.forEach(function(x){ host.appendChild(checkRow(issueView(S, x), x.bad)); });
}
// Một mục của danh sách: chữ, các nút nhảy tới từng chỗ liên quan, và nút của cả mục
/** @param {ApprovalState} S @param {RuleIssue} x @returns {IssueView} */
function issueView(S, x){
  /** @type {IssueView} */ var v = { text:issueText(S, x), chips:[], act:null };
  /** @param {RuleIssue} c */
  function cell(c){ return function(){ goTo('rules', c.cig, c.flow, c.col); }; }
  if (x.flow) v.act = { label: t('ckGoCell'), go: cell(x) };
  if (x.kind === 'noVline') v.act = { label: t('ckGoVline'), go: function(){ showTab('vline'); } };
  if (x.kind === 'restGain') v.act = { label: t('ckSeen'), go: function(){ session.oldRules = false; renderCheck(approvalState()); } };
  (x.groups || []).forEach(function(g){ v.chips.push({ label: codeName(g), go: function(){ goTo('flow', 'grp', g.id); } }); });
  (x.fcs || []).forEach(function(f){ v.chips.push({ label: codeName(f), go: function(){ goTo('flow', 'fc', f.id); } }); });
  (x.dups || []).forEach(function(l){ v.chips.push({ label: l[0].code + ' ×' + l.length, go: function(){ goTo('flow', x.kind === 'dupFc' ? 'fc' : 'grp', l[1].id); } }); });
  (x.cells || []).forEach(function(c){
    v.chips.push({ label: (c.cig ? cigCode(c.cig) + ' · ' : '') + flowLabel(c.flow) + ' ' + colLabel(c.col) + ': ' + c.brs.map(segLabel).join(', '), go: cell(c) }); });
  return v;
}
/** @param {IssueView} v @param {boolean | undefined} bad */
function checkRow(v, bad){
  /** @param {string} tag @param {string} cls @param {string} [txt] @param {() => void} [go] */
  function el(tag, cls, txt, go){ var e = document.createElement(tag); e.className = cls; if (txt != null) e.textContent = txt; if (go) e.onclick = go; return e; }
  var row = el('div', 'ckRow ' + (bad ? 'bad' : 'warn')), body = el('div', 'ckBody'), more = v.chips.length - CHECK_CHIPS;
  body.appendChild(el('span', '', v.text));
  v.chips.slice(0, CHECK_CHIPS).forEach(function(c){ body.appendChild(el('button', 'ckChip', c.label, c.go)); });
  if (more > 0) body.appendChild(el('span', 'hint', '+' + more));
  row.appendChild(body);
  if (v.act) row.appendChild(el('button', 'ckAct', v.act.label, v.act.go));
  return row;
}

export function initResult(){
  $('resFilter').oninput = debounce(function(){ renderFlowResult(); }, 150);   // lọc = chọn dữ liệu trước khi vẽ
  $('flowResult').onmouseover = explainCell;
  $('bCopyFlow').onclick = copyFlowTable;
  $('bFlowView').onclick = function(){
    V.flowViewByFc = !V.flowViewByFc;
    refreshStateLabels(); renderFlowResult(true);
  };
  $('bCheck').onclick = function(){                  // card đang thu gọn thì mở ra luôn, không để bấm mà không thấy gì
    var folded = $('resSec').classList.contains('collapsed');
    if (folded) $('tglRes').click();
    V.checkOpen = folded || !V.checkOpen;
    renderCheck(approvalState());
    if (V.checkOpen) $('checkBox').scrollIntoView({ block:'nearest' });        // đã thấy trọn danh sách thì không cuộn gì
  };
  wireCollapse('tglRes', 'resBody', 'resSec');
}
