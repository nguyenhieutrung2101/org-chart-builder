/* [giao diện] Tab Định nghĩa luồng: ma trận luật (kéo box vai trò thả vào ô), bảng box vai trò, danh sách CIG, và công tắc Luồng / Ngành dọc. */
import { approvalState, missingByCell } from '../core/approval.js';
import { cellScopes, ownCell, roleById, ruleCell } from '../core/doc.js';
import { hasStarBelow } from '../core/org.js';
import { ownCount, usageCount } from '../core/rules.js';
import { COLS, FIXED_CBQLNS, FLOW_COLORS, FLOWS, NONE, VLINE } from '../core/schema.js';
import { t, tf } from '../platform/lang.js';
import { addCig, addFreeRole, addNodeRole, chipKey, cycleScope, delCig, deleteRole, dropRole, editCig, editRole, followCommon, followCommonAll, removeAssign, setCurCig, setRuleMode, setSelfPd } from '../app/rules.js';
import { D, staleTabs, takeAnim, V } from '../app/state.js';
import { cigCode, dispName, flowLabel, roleBoxName, roleBoxText, rolePair, scenLabel, segLabel } from '../app/text.js';
import { $, markHit, wireCollapse } from './dom.js';
import { addScreen, showTab } from './nav.js';

/* ---------- ma trận ----------
   Đang xem Chung hoặc một CIG (V.curCig). Ở một CIG: ô đang theo Chung vẽ mờ, ô riêng có nền và nút theo lại Chung.
   Ở Chung: ô nào đã có CIG tách riêng thì ghi tên CIG đó, vì sửa ở đây không đổi được ô ấy. */
function renderMatrix(){
  var tb = $('ruleTbody'), miss = missingByCell(approvalState(), V.curCig); tb.innerHTML = '';
  /** @param {HTMLElement} td @param {string} cls @param {string} txt @param {string} [tip] */
  function note(td, cls, txt, tip){
    var d = document.createElement('div'); d.className = cls; d.textContent = txt; if (tip) d.title = tip;
    td.appendChild(d); return d;
  }
  FLOWS.forEach(function(flow){
    var tr = document.createElement('tr');
    var td0 = document.createElement('td'); td0.className = 'flowName';
    var dot = document.createElement('span'); dot.className = 'fdot';
    dot.style.background = FLOW_COLORS[flow] || '#ccc';
    td0.appendChild(dot); td0.appendChild(document.createTextNode(flowLabel(flow)));
    tr.appendChild(td0);
    COLS.forEach(function(col){
      var td = document.createElement('td'); td.className = 'slot';
      if (FIXED_CBQLNS[flow] === col){
        var lk = document.createElement('div'); lk.className = 'chip locked';
        lk.textContent = '🔒 ' + t('cbqlns');
        lk.title = t('tipLockedChip');
        td.appendChild(lk);
      } else {
        var cell = ruleCell(V.curCig, flow, col), own = !!ownCell(V.curCig, flow, col), scopes = cellScopes(cell);
        td.dataset.cell = flow + '|' + col;
        if (own){
          td.classList.add('own');
          var bar = note(td, 'ownBar', tf('ownCell', { cig: cigCode(V.curCig) }));
          var back = document.createElement('button'); back.className = 'rm'; back.textContent = '↺'; back.title = t('tipFollow');
          back.onclick = function(){ followCommon(flow, col); };
          bar.appendChild(back);
        }
        scopes.forEach(function(s){ td.appendChild(chipEl(flow, col, s, cell, !!V.curCig && !own)); });
        if (!scopes.length) note(td, 'slotHint', t('slotHint'));
        if (miss[flow + '|' + col]) note(td, 'cellMiss', tf('cellMiss', { list: miss[flow + '|' + col].map(segLabel).join(', ') }), t('tipCellMiss'));
        if (!V.curCig){
          var by = D.cigs.filter(function(c){ return ownCell(c.id, flow, col); }).map(function(c){ return cigCode(c.id); });
          if (by.length) note(td, 'cellOwned', tf('cellOwned', { list: by.join(', ') }), t('tipCellOwned'));
        }
        td.ondragover  = function(e){ e.preventDefault(); td.classList.add('over'); };
        td.ondragleave = function(){ td.classList.remove('over'); };
        td.ondrop = function(e){
          e.preventDefault(); td.classList.remove('over');
          dropRole(flow, col, e.dataTransfer.getData('text/plain'));
        };
      }
      tr.appendChild(td);
    });
    tb.appendChild(tr);
  });
}
/** @param {Frozen<RoleBox> | FixedBox | null} rb @param {boolean} inherited */
function chipTip(rb, inherited){ return (inherited ? t('tipInherited') + '\n' : '') + roleBoxText(rb); }
/** @param {Flow} flow @param {Step} col @param {Scope} scope @param {Frozen<Cell>} cell @param {boolean} inherited */
function chipEl(flow, col, scope, cell, inherited){        // inherited: đang xem một CIG và ô này đang theo Chung -> vẽ mờ, sửa thì tách riêng
  var rid = cell[scope], rb = roleById(rid), pr = rolePair(rb), self = !!(cell.self || {})[scope];
  var ac = takeAnim(chipKey(flow, col, scope));
  var ch = document.createElement('div');
  ch.className = 'chip' + (rid === VLINE ? ' vlineChip' : rid === NONE ? ' noneChip' : '') + (inherited ? ' inh' : '') + (ac ? ' ' + ac : '');
  ch.dataset.rid = rid;
  var top = document.createElement('div'); top.className = 'chipTop';
  if (D.ruleMode !== 'vline'){                        // mode Ngành dọc không phân phạm vi -> ẩn nhãn
    var sc = document.createElement('span');
    sc.className = 'sc sc-' + scope;
    sc.textContent = segLabel(scope);
    sc.title = (scope === 'REST' ? t('tipRest') + '\n' : '') + t('tipCycleScope');
    sc.onclick = function(){ cycleScope(flow, col, scope); };
    top.appendChild(sc);
  }
  if (!(V.curCig && cell.ALL === NONE)){              // ở một CIG, cả ô là "Không có bước này": không có người để gỡ, muốn đổi thì bấm ↺ hoặc thả box khác
    var rm = document.createElement('button'); rm.className = 'rm'; rm.textContent = '✕';
    rm.title = t('tipRemoveFromCell'); rm.onclick = function(){ removeAssign(flow, col, scope); };
    top.appendChild(rm);
  }
  var cn = document.createElement('div'); cn.className = 'cn'; cn.textContent = pr.t;
  ch.title = chipTip(rb, inherited);
  ch.appendChild(top); ch.appendChild(cn);
  if (pr.p){ var cp = document.createElement('div'); cp.className = 'cp'; cp.textContent = pr.p; ch.appendChild(cp); }
  // Tick "Cấp dưới tự PD" (CBQLNS nằm dưới box này tự ký) chỉ có nghĩa khi box lấy từ sơ đồ và bên dưới nó có box ★; đang bật thì luôn hiện để còn tắt được
  if (rb && rb.kind === 'node' && (self || hasStarBelow(rb.nodeId))){
    var lb = document.createElement('label'); lb.className = 'pdCk' + (self ? ' on' : ''); lb.title = t('tipPdBelow');
    var ck = document.createElement('input'); ck.type = 'checkbox'; ck.checked = self;
    ck.onchange = function(){ setSelfPd(flow, col, scope, ck.checked); };
    lb.appendChild(ck); lb.appendChild(document.createTextNode(t('ckPdBelow')));
    ch.appendChild(lb);
  }
  return ch;
}
// Gõ tên trong palette -> vá nhãn chip đích danh, không đập cả tab (giữ focus input)
/** @param {Frozen<RoleBox>} rb */
function patchRoleChips(rb){
  var pr = rolePair(rb);
  document.querySelectorAll('#ruleTbody .chip[data-rid="' + rb.id + '"]').forEach(function(ch){
    ch.title = chipTip(rb, ch.classList.contains('inh'));
    var cn = ch.querySelector('.cn'); if (cn) cn.textContent = pr.t;
    var cp = ch.querySelector('.cp');
    if (pr.p){
      if (!cp){ cp = document.createElement('div'); cp.className = 'cp'; ch.appendChild(cp); }
      cp.textContent = pr.p;
    } else if (cp) cp.remove();
  });
}

/* ---------- box vai trò ---------- */
/** @param {string} rid @param {string} name @param {string} tag */
function cardTop(rid, name, tag){                    // hàng đầu của một thẻ trong palette: tay nắm kéo + tên + nhãn (loại · số ô đang dùng)
  var top = document.createElement('div'), used = usageCount(rid);
  top.className = 'topRow'; top.draggable = true;
  top.ondragstart = function(e){ e.dataTransfer.setData('text/plain', rid); top.classList.add('dragging'); document.body.classList.add('rdrag'); };
  top.ondragend = function(){ top.classList.remove('dragging'); document.body.classList.remove('rdrag'); };
  [['drag', '⠿'], ['ttl', name], ['kindTag', tag + (used ? ' · ' + tf('usedCells', { n: used }) : '')]].forEach(function(x){
    var sp = document.createElement('span'); sp.className = x[0]; sp.textContent = x[1]; top.appendChild(sp);
  });
  return top;
}
/** @param {string} rid @param {string} cls @param {string} name @param {string} hint */
function fixedCard(rid, cls, name, hint){           // box cố định: không xoá được
  var card = document.createElement('div'); card.className = 'roleCard ' + cls;
  card.appendChild(cardTop(rid, name, t('tagFixed')));
  var h = document.createElement('div'); h.className = 'hint'; h.style.marginTop = '4px'; h.textContent = hint;
  card.appendChild(h);
  return card;
}
function renderRolePalette(){
  var host = $('roleList'); host.innerHTML = '';
  if (D.ruleMode === 'vline') host.appendChild(fixedCard(VLINE, 'vlineCard', t('vlineBoxName'), t('vlineBoxHint')));
  host.appendChild(fixedCard(NONE, 'noneCard', t('noneBoxName'), t('noneBoxHint')));
  if (!D.roleBoxes.length){
    var h0 = document.createElement('div'); h0.className = 'hint';
    h0.textContent = t('paletteEmpty');
    host.appendChild(h0);
    return;
  }
  D.roleBoxes.forEach(function(rb){
    var card = document.createElement('div'); card.className = 'roleCard';
    var top = cardTop(rb.id, roleBoxName(rb), rb.kind === 'node' ? t('tagFromChart') : t('tagCustom')), ttl = top.querySelector('.ttl');
    var del = document.createElement('button'); del.className = 'rm'; del.textContent = '✕';
    del.title = t('tipDelRole'); del.onclick = function(){ deleteRole(rb.id); };
    top.appendChild(del);
    card.appendChild(top);
    if (rb.kind === 'free'){
      var fT = document.createElement('input'); fT.placeholder = t('phRoleTitle'); fT.value = rb.title;
      var patch = function(){ ttl.textContent = roleBoxName(rb); patchRoleChips(rb); };
      fT.oninput = function(){ editRole(rb.id, 'title', fT.value, patch); };
      var fP = document.createElement('input'); fP.placeholder = t('phRolePerson'); fP.value = rb.person;
      fP.style.fontStyle = 'italic';
      fP.oninput = function(){ editRole(rb.id, 'person', fP.value, patch); };
      card.appendChild(fT); card.appendChild(fP);
    } else {
      var pr = rolePair(rb);
      if (pr.p){
        var tx = document.createElement('div'); tx.className = 'nodeTxt';
        tx.style.fontStyle = 'italic';
        tx.textContent = pr.p;
        card.appendChild(tx);
      }
    }
    host.appendChild(card);
  });
}
function fillRolePick(){
  var s = $('rolePick'), cur = s.value; s.innerHTML = '';
  var o0 = document.createElement('option'); o0.value = ''; o0.textContent = t('optPickChart');
  s.appendChild(o0);
  var list = Array.from(D.nodes.values());
  list.sort(function(a, b){ return dispName(a).localeCompare(dispName(b), 'vi'); });
  list.forEach(function(n){
    var o = document.createElement('option');
    o.value = n.id;
    o.textContent = dispName(n) + (n.person ? ' — ' + n.person : '') + ' [' + n.t + ']';
    s.appendChild(o);
  });
  if (cur && D.nodes.has(cur)) s.value = cur;
}

/* ---------- CIG, chế độ ---------- */
function renderModeToggle(){
  var bF = $('modeFlow'), bV = $('modeVline');
  bF.classList.toggle('active', D.ruleMode === 'flow');
  bV.classList.toggle('active', D.ruleMode === 'vline');
  $('modeNote').textContent = D.ruleMode === 'vline' ? t('modeVlineNote') : '';
}
// Dựng lại nút sẽ làm nút đang bị nhấn "nảy" (nút mới chưa nhận :hover) — nên chỉ
// dựng khi danh sách CIG đổi; bấm chọn scenario chỉ đổi class .active tại chỗ.
function renderCigToggle(){
  var host = $('cigToggle');
  var ids = [''].concat(D.cigs.map(function(c){ return c.id; }));
  var cur = Array.from(host.children, function(b){ return b.dataset.cig; });
  if (cur.length !== ids.length || ids.some(function(id, i){ return cur[i] !== id; })){
    host.innerHTML = '';
    ids.forEach(function(id){
      var b = document.createElement('button');
      b.className = 'tabbtn'; b.dataset.cig = id;
      b.textContent = scenLabel(id);
      b.onclick = function(){ setCurCig(id); renderRules(); };
      host.appendChild(b);
    });
  } else {
    Array.from(host.children).forEach(function(b){              // chỉ vá nhãn, giữ nguyên phần tử
      var id = b.dataset.cig;
      b.textContent = scenLabel(id);
    });
  }
  Array.from(host.children).forEach(function(b){
    b.classList.toggle('active', b.dataset.cig === V.curCig);
  });
  var n = ownCount(V.curCig);
  $('scenNote').textContent = !V.curCig ? t('scenCommonNote') : tf(n ? 'scenOwn' : 'scenFollow', { code: cigCode(V.curCig), n: n });
  $('bFollowAll').hidden = !n;
}
function renderCigs(){
  var tb = $('cigTbody');
  tb.innerHTML = '';
  D.cigs.forEach(function(c){
    var tr = document.createElement('tr');
    var td1 = document.createElement('td');
    var code = document.createElement('input'); code.value = c.code; code.placeholder = t('phCigCode');
    code.oninput = function(){ editCig(c.id, 'code', code.value, function(){ renderCigToggle(); renderMatrix(); }); };
    td1.appendChild(code);
    var td2 = document.createElement('td');
    var name = document.createElement('input'); name.value = c.name; name.placeholder = t('phCigName');
    name.oninput = function(){ editCig(c.id, 'name', name.value, function(){/* tên CIG không hiện ở chỗ nào khác của tab này */}); };
    td2.appendChild(name);
    var td3 = document.createElement('td');
    var del = document.createElement('button'); del.className = 'danger'; del.textContent = '✕';
    del.title = t('tipDelCig');
    del.onclick = function(){ delCig(c.id); };
    td3.appendChild(del);
    tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3);
    tb.appendChild(tr);
  });
}

/* ---------- vẽ cả tab, nhảy tới một ô ---------- */
export function renderRules(){ renderModeToggle(); renderCigToggle(); renderCigs(); renderMatrix(); renderRolePalette(); fillRolePick(); }
// Nhảy tới một ô luật từ bảng Kiểm tra luật: mở đúng bộ luật (Chung / CIG), cuộn tới ô và nháy viền
/** @param {string} cig @param {Flow} flow @param {Step} col */
function gotoCell(cig, flow, col){
  setCurCig(cig); staleTabs.rules = true; showTab('rules');
  var td = document.querySelector('#ruleTbody td[data-cell="' + flow + '|' + col + '"]');
  if (td){ td.scrollIntoView({ block:'nearest', inline:'nearest' }); markHit(td); }
}

export function initRules(){
  addScreen('rules', { draw:renderRules, goTo:gotoCell });
  /** @param {string} css */
  function typeInLast(css){ var last = document.querySelector(css); if (last) last.focus(); }        // vừa thêm dòng nào thì gõ luôn vào dòng đó
  $('modeFlow').onclick  = function(){ setRuleMode('flow'); };
  $('modeVline').onclick = function(){ setRuleMode('vline'); };
  $('bFollowAll').onclick   = followCommonAll;
  $('bAddFreeRole').onclick = function(){ addFreeRole(); typeInLast('#roleList .roleCard:last-child input'); };
  $('bAddNodeRole').onclick = function(){ addNodeRole($('rolePick').value); };
  $('bAddCig').onclick      = function(){ addCig(); typeInLast('#cigTbody tr:last-child input'); };
  wireCollapse('tglCig', 'cigBody', 'cigSec', false);        // CIG mặc định thu gọn
  wireCollapse('tglPalette', 'paletteBody', 'paletteSec');
}
