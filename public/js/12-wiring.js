"use strict";
/* [9] Pan, phím tắt, nối sự kiện, thu/mở section, landing + chuyển module, khởi động — Org Builder. Các file js/ dùng chung state global, nạp theo thứ tự trong index.html. */
/* ============ [9] PAN + PHÍM TẮT + NỐI SỰ KIỆN ============ */
(function(){
  var cw = $('canvasWrap');
  var active=false, moved=false, px=0, py=0, sx=0, sy=0, pid=null;
  cw.addEventListener('pointerdown', function(e){
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('.node')) return;
    active = true; moved = false; pid = e.pointerId;
    px = e.clientX; py = e.clientY; sx = cw.scrollLeft; sy = cw.scrollTop;
    if (cw.setPointerCapture && pid != null){ try{ cw.setPointerCapture(pid); }catch(_){/**/} }
  });
  cw.addEventListener('pointermove', function(e){
    if (!active) return;
    var dx = e.clientX - px, dy = e.clientY - py;
    if (!moved && (Math.abs(dx) > 5 || Math.abs(dy) > 5)){ moved = true; cw.classList.add('panning'); }
    if (moved){ cw.scrollLeft = sx - dx; cw.scrollTop = sy - dy; }
  });
  function up(){
    if (!active) return;
    active = false; cw.classList.remove('panning');
    if (cw.releasePointerCapture && pid != null){ try{ cw.releasePointerCapture(pid); }catch(_){/**/} }
    pid = null;
  }
  cw.addEventListener('pointerup', up);
  cw.addEventListener('pointercancel', up);
  cw.addEventListener('click', function(e){
    if (moved){ moved = false; e.stopPropagation(); e.preventDefault(); return; }
    if (!e.target.closest('.node')) select(null);      // bỏ chọn: vá class, không dựng lại canvas
  }, true);

  // Lăn chuột = zoom quanh con trỏ (kiểu Figma/Miro). Chỉ gắn trên canvas tab Sơ đồ.
  // Hệ số theo deltaY liên tục (exp) thay vì nấc cố định -> trackpad lẫn chuột đều mượt.
  cw.addEventListener('wheel', function(e){
    e.preventDefault();
    var rc = cw.getBoundingClientRect();
    var factor = Math.exp(-e.deltaY * 0.0022);
    factor = Math.max(0.6, Math.min(1.67, factor));
    var base = zoomAnim ? zoomAnim.target : zoom;      // lăn dồn dập: cộng dồn vào target
    animateZoomTo(base * factor, e.clientX - rc.left, e.clientY - rc.top);
  }, { passive:false });

  // Kéo nền / thanh cuộn -> đồng bộ ô viewport trên minimap
  cw.addEventListener('scroll', syncMiniView);
})();

// Ctrl+Z lùi, Ctrl+Y hoặc Ctrl+Shift+Z tiến (Mac: ⌘). Ô dán Excel và ô lọc (data-own-undo) có chữ không thuộc tài liệu -> để trình duyệt tự undo.
document.addEventListener('keydown', function(e){
  var k = String(e.key).toLowerCase(), back = k === 'z' && !e.shiftKey, fwd = k === 'y' || (k === 'z' && e.shiftKey);
  if (!(e.ctrlKey || e.metaKey) || e.altKey || !(back || fwd) || (e.target.hasAttribute && e.target.hasAttribute('data-own-undo'))) return;
  e.preventDefault(); (back ? undo : redo)();
});

var curTab = 'org';                            // tab đang mở của module Luồng duyệt
function showTab(which){
  curTab = which;
  document.documentElement.dataset.tab = which;  // CSS in: chỉ in tab đang mở
  // các tab đều là flex-column để con bên trong giãn hết chiều cao viewport
  $('tabOrg').style.display   = which === 'org'   ? 'flex' : 'none';
  $('tabVline').style.display = which === 'vline' ? 'flex' : 'none';
  $('tabRules').style.display = which === 'rules' ? 'flex' : 'none';
  $('tabFlow').style.display  = which === 'flow'  ? 'flex' : 'none';
  $('tabBtnOrg').classList.toggle('active',   which === 'org');
  $('tabBtnVline').classList.toggle('active', which === 'vline');
  $('tabBtnRules').classList.toggle('active', which === 'rules');
  $('tabBtnFlow').classList.toggle('active',  which === 'flow');
  if (staleTabs[which]) renderTab(which, true);        // tab có dữ liệu đổi từ lần vẽ cuối -> vẽ đúng lúc mở
}
$('tabBtnOrg').onclick   = function(){ showTab('org'); };
$('tabBtnVline').onclick = function(){ showTab('vline'); };
$('tabBtnRules').onclick = function(){ showTab('rules'); };
$('tabBtnFlow').onclick  = function(){ showTab('flow'); };

$('bVRoot').onclick   = vAddRoot;
$('bVImport').onclick = vImport;
$('modeFlow').onclick  = function(){ setRuleMode('flow'); };
$('modeVline').onclick = function(){ setRuleMode('vline'); };
// Pan tab Ngành dọc: kéo nền để di chuyển (cùng mẫu pointer-capture với tab Sơ đồ)
(function(){
  var cw = $('vcanvasWrap');
  var active=false, moved=false, px=0, py=0, sx=0, sy=0, pid=null;
  cw.addEventListener('pointerdown', function(e){
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('.node')) return;
    active = true; moved = false; pid = e.pointerId;
    px = e.clientX; py = e.clientY; sx = cw.scrollLeft; sy = cw.scrollTop;
    cw.classList.add('panning');
    if (cw.setPointerCapture){ try{ cw.setPointerCapture(pid); }catch(_){/**/} }
  });
  cw.addEventListener('pointermove', function(e){
    if (!active) return;
    var dx = e.clientX - px, dy = e.clientY - py;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
    cw.scrollLeft = sx - dx; cw.scrollTop = sy - dy;
  });
  function up(){
    active = false; cw.classList.remove('panning');
    if (cw.releasePointerCapture && pid != null){ try{ cw.releasePointerCapture(pid); }catch(_){/**/} }
    pid = null;
  }
  cw.addEventListener('pointerup', up);
  cw.addEventListener('pointercancel', up);
  cw.addEventListener('click', function(e){
    if (moved){ moved = false; e.stopPropagation(); e.preventDefault(); return; }
    if (!e.target.closest('.node')) vselect(null);
  }, true);
})();

// Nút thu/mở dùng chung cho mọi section (▴ = đang mở, ▸ = đang thu).
// secId: thêm class .collapsed lên section để CSS bỏ flex-grow khi thu.
function wireCollapse(btnId, bodyId, secId, startOpen){
  var b = $(btnId), body = $(bodyId), sec = secId ? $(secId) : null;
  var open = startOpen !== false;
  function apply(){
    body.style.display = open ? '' : 'none';
    b.textContent = open ? '▴' : '▸';
    if (sec) sec.classList.toggle('collapsed', !open);
  }
  b.onclick = function(){ open = !open; apply(); };
  apply();
}
wireCollapse('tglRes', 'resBody', 'resSec');
wireCollapse('tglCig', 'cigBody', 'cigSec', false);        // CIG mặc định thu gọn
wireCollapse('tglPalette', 'paletteBody', 'paletteSec');

$('resFilter').oninput = debounce(function(){ renderFlowResult(); }, 150);   // lọc = chọn dữ liệu trước khi vẽ (không đổi dữ liệu -> không qua mutate)

// Tab Sơ đồ: ẩn/hiện sơ đồ (bảng chiếm toàn màn hình) và ẩn/hiện panel
var chartHidden = false, panelHidden = false;
// Nhãn phụ thuộc trạng thái — đọc state để đổi ngôn ngữ xong gọi lại là đúng
function refreshStateLabels(){
  $('bTglChart').textContent  = chartHidden   ? t('lblShowChart')  : t('lblHideChart');
  $('bTglPanel').textContent  = panelHidden   ? t('lblShowPanel')  : t('lblHidePanel');
  $('bTglDPanel').textContent = dpanelHidden  ? t('lblShowPanel')  : t('lblHidePanel');
  $('bTgl').textContent       = tblCollapsed  ? t('lblTblExpand')  : t('lblTblCollapse');
  $('bTglInputs').textContent = inputsHidden  ? t('lblShowInputs') : t('lblHideInputs');
  $('bFlowView').textContent  = flowViewByFc  ? t('lblViewByFc')   : t('lblViewByGroup');
}
$('bTglChart').onclick = function(){
  chartHidden = !chartHidden;
  document.querySelector('main').style.display = chartHidden ? 'none' : 'flex';
  $('tableSec').classList.toggle('full', chartHidden);
  refreshStateLabels();
};
$('bTglPanel').onclick = function(){
  panelHidden = !panelHidden;
  $('panel').style.display = panelHidden ? 'none' : '';
  refreshStateLabels();
};

$('bLang').onclick = function(){ setLang(LANG === 'vi' ? 'en' : 'vi'); };

$('bZoomIn').onclick    = function(){ animateZoomTo((zoomAnim ? zoomAnim.target : zoom) * ZSTEP); };
$('bZoomOut').onclick   = function(){ animateZoomTo((zoomAnim ? zoomAnim.target : zoom) / ZSTEP); };
$('bZoomReset').onclick = function(){ animateZoomTo(1); };
$('bZoomFit').onclick   = fitZoom;

$('bRoot').onclick   = addRoot;
$('bSave').onclick   = saveJSON;
$('bOpen').onclick   = function(){ $('fileIn').click(); };
$('fileIn').onchange = function(e){
  var f = e.target.files[0]; e.target.value = '';
  if (f && (!dirty || confirm(t('cfmOpenDirty')))) loadJSON(f);
};
$('bCopy').onclick   = copyTable;
$('bDrawio').onclick = exportDrawio;
$('bUndo').onclick   = undo;
$('bRedo').onclick   = redo;
$('bUnfocus').onclick= clearFocus;

$('bAddFreeRole').onclick = addFreeRole;
$('bAddNodeRole').onclick = addNodeRole;
$('bAddCig').onclick   = addCig;

$('bAddGrp').onclick = addGroup;
$('bAddFc').onclick  = addFc;
$('fcFilter').oninput  = renderFcs;
$('grpFilter').oninput = renderGroups;

// Ẩn/hiện cả khu nhập liệu (Nhóm FC / FC) — chỉ còn bảng luồng duyệt
var inputsHidden = false;
$('bTglInputs').onclick = function(){
  inputsHidden = !inputsHidden;
  $('flowInputs').style.display = inputsHidden ? 'none' : '';
  refreshStateLabels();
};
$('bPaste').onclick  = function(){
  var pb = $('pasteBox');
  pb.style.display = (pb.style.display === 'none' || !pb.style.display) ? 'block' : 'none';
  $('pasteNotes').hidden = true;
};
$('bPasteGo').onclick     = function(){ importPaste($('pasteTa').value); };
$('pasteTa').oninput      = function(){ guessHeaderBox('pasteTa', 'pasteHdr'); };        // app đoán, người dùng có thể sửa
$('pasteHdr').onclick     = function(){ this.dataset.touched = '1'; };
$('pasteTaGrp').oninput   = function(){ guessHeaderBox('pasteTaGrp', 'pasteHdrGrp'); };
$('pasteHdrGrp').onclick  = function(){ this.dataset.touched = '1'; };
$('bPasteCancel').onclick = function(){ $('pasteTa').value=''; $('pasteBox').style.display='none'; };

// Copy 2 bảng nhập liệu ra TSV (dán thẳng vào Excel) + dán nhóm FCG từ Excel
$('bCopyGrp').onclick = function(){ if (!fcGroups.length){ msg(t('msgNothingCopy')); return; } copyText(groupsTsv(), t('msgCopiedTbl')); };
$('bCopyFc').onclick  = function(){ if (!fcs.length){ msg(t('msgNothingCopy')); return; } copyText(fcsTsv(), t('msgCopiedTbl')); };
$('bPasteGrp').onclick = function(){
  var pb = $('pasteBoxGrp');
  pb.style.display = (pb.style.display === 'none' || !pb.style.display) ? 'block' : 'none';
  $('pasteNotesGrp').hidden = true;
};
$('bPasteGrpGo').onclick     = function(){ importGrpPaste($('pasteTaGrp').value); };
$('bPasteGrpCancel').onclick = function(){ $('pasteTaGrp').value=''; $('pasteBoxGrp').style.display='none'; };
$('bFlowView').onclick = function(){
  flowViewByFc = !flowViewByFc;
  refreshStateLabels();
  renderFlowResult(true);
};
$('bCopyFlow').onclick = copyFlowTable;
$('bCheck').onclick = function(){                  // card đang thu gọn thì mở ra luôn, không để bấm mà không thấy gì
  var folded = $('resSec').classList.contains('collapsed');
  if (folded) $('tglRes').click();
  checkOpen = folded || !checkOpen;
  renderCheck(approvalState());
  if (checkOpen) $('checkBox').scrollIntoView({ block:'nearest' });        // đã thấy trọn danh sách thì không cuộn gì
};
$('flowResult').onmouseover = explainCell;
$('bFollowAll').onclick = followCommonAll;

var tblCollapsed = true;                       // Bảng phân cấp mặc định thu gọn
function applyTblCollapsed(){
  $('tblHost').style.display = tblCollapsed ? 'none' : 'flex';
  $('tableSec').classList.toggle('collapsed', tblCollapsed);
  if (MOD === 'flow' && curTab === 'org') renderTable(layout());
  refreshStateLabels();
}
$('bTgl').onclick = function(){ tblCollapsed = !tblCollapsed; applyTblCollapsed(); };

/* ---------- [10] Landing + module Trình bày sơ đồ ---------- */
// MOD: 'landing' | 'flow' | 'doc'. renderAll()/select()/refreshView() rẽ nhánh theo MOD nên mọi thao tác model dùng chung.
// Landing không có header (cụm brand / Có gì mới / Về dự án / ngôn ngữ ở góc dưới-trái thay thế).
var MOD = 'landing', dzoomInit = false, dpanelHidden = false;
var hdr = document.querySelector('header'), lsplit = $('landingSplit'), lcorner = $('landingCorner'), overlay = $('overlay'), modal = overlay.querySelector('.modal');
var REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;   // người dùng tắt chuyển động: bỏ chờ animation
function showModule(m){
  MOD = m;
  document.documentElement.dataset.mod = m;      // CSS in khác nhau theo module
  hdr.style.display           = m === 'landing' ? 'none' : '';
  $('landing').style.display  = m === 'landing' ? 'flex' : 'none';
  $('tabDoc').style.display   = m === 'doc' ? 'flex' : 'none';
  $('flowTabs').style.display = m === 'flow' ? '' : 'none';
  if (m === 'flow') showTab(curTab);             // tab cũ (dữ liệu đổi ở module khác) tự vẽ lại
  else ['tabOrg', 'tabVline', 'tabRules', 'tabFlow'].forEach(function(id){ $(id).style.display = 'none'; });
  if (m === 'doc'){ renderDocAll(); if (!dzoomInit){ dZoomFit(); dzoomInit = true; } }
  if (m === 'landing') landingEnter();
  var want = m === 'landing' ? '' : '#' + m;
  if (location.hash !== want) history.replaceState(null, '', location.pathname + location.search + want);
}
function moduleFromHash(){ var m = /^#(doc|flow)$/.exec(location.hash); return m ? m[1] : 'landing'; }
window.addEventListener('hashchange', function(){ var m = moduleFromHash(); if (m !== MOD) showModule(m); });
$('bHome').onclick = function(){ showModule('landing'); };

// Popup giới thiệu tự mở một lần mỗi phiên bản (localStorage ob_seen = APP_VER) và tối đa một lần mỗi phiên; sau đó chỉ mở
// bằng nút "Có gì mới" / "Về dự án". Khi popup mở: nội dung sau lưng mờ và inert (không nhận focus/Tab), focus nằm trên hộp.
var introShown = false;
function landingEnter(){
  lsplit.classList.remove('choosing');
  Array.prototype.forEach.call(lsplit.querySelectorAll('.chosen'), function(h){ h.classList.remove('chosen'); });
  var seen = null; try{ seen = localStorage.getItem('ob_seen'); }catch(_){/**/}
  if (!introShown && seen !== String(APP_VER)){ introShown = true; setTimeout(function(){ if (MOD === 'landing') openModal('intro'); }, 250); }
  else replay(lsplit, 'entering');                 // hai nửa trượt vào
}
function openModal(mode){                          // 'intro' | 'log' | 'about'
  overlay.classList.toggle('logonly', mode === 'log');
  overlay.classList.toggle('aboutonly', mode === 'about');
  overlay.classList.remove('closing'); overlay.classList.add('open');
  document.body.classList.add('intro'); lsplit.inert = lcorner.inert = true;
  modal.focus();
}
function closeModal(){
  if (!overlay.classList.contains('open') || overlay.classList.contains('closing')) return;
  try{ localStorage.setItem('ob_seen', String(APP_VER)); }catch(_){/**/}
  var intro = !overlay.classList.contains('logonly') && !overlay.classList.contains('aboutonly');
  overlay.classList.add('closing');
  setTimeout(function(){
    overlay.classList.remove('open', 'closing');
    document.body.classList.remove('intro'); lsplit.inert = lcorner.inert = false;
    if (intro) replay(lsplit, 'entering');
  }, REDUCE ? 0 : 380);
}
function chooseModule(h, m){                       // nửa được chọn nở hết màn hình rồi mới chuyển module
  if (lsplit.classList.contains('choosing')) return;
  lsplit.classList.add('choosing'); h.classList.add('chosen');
  setTimeout(function(){ showModule(m); }, REDUCE ? 0 : 520);
}
$('bModDoc').onclick  = function(){ chooseModule(this, 'doc'); };
$('bModFlow').onclick = function(){ chooseModule(this, 'flow'); };
['go', 'skip', 'close', 'closeAbout'].forEach(function(id){ $(id).onclick = closeModal; });
$('openLog').onclick      = function(){ openModal('log'); };
$('openAbout').onclick    = function(){ openModal('about'); };
$('bLangLanding').onclick = $('bLang').onclick;
overlay.addEventListener('click', function(e){ if (e.target === overlay) closeModal(); });
document.addEventListener('keydown', function(e){
  if (!overlay.classList.contains('open')) return;
  if (e.key === 'Escape' || (e.key === 'Enter' && !/^(BUTTON|A)$/.test(document.activeElement.tagName))) closeModal();   // Enter ngoài nút/link = đóng
});
$('bDocRoot').onclick   = addRoot;
$('bDZoomIn').onclick    = function(){ dAnimateZoomTo((dzoomAnim ? dzoomAnim.target : dzoom) * ZSTEP); };
$('bDZoomOut').onclick   = function(){ dAnimateZoomTo((dzoomAnim ? dzoomAnim.target : dzoom) / ZSTEP); };
$('bDZoomReset').onclick = function(){ dAnimateZoomTo(1); };
$('bDZoomFit').onclick   = dZoomFit;
// Trước khi in (nút In, Ctrl+P, menu của trình duyệt): khổ giấy theo module đang mở, và tỉ lệ thu cho những vùng rộng hơn trang.
// Module Trình bày in đúng khổ của tài liệu; module Luồng duyệt in tab đang mở trên A4 ngang, lề 10 mm (phần còn lại ở CSS @media print).
function setPrintPage(){
  var P = docPageSize();
  $('printPage').textContent = MOD === 'doc' ? '@page{size:' + P.w + 'mm ' + docView.pageH + 'mm;margin:0}' : '@page{size:A4 landscape;margin:10mm}';
  if (MOD !== 'flow') return;
  var W = 277 * PX_PER_MM, H = 188 * PX_PER_MM, vars = document.documentElement.style, vc = $('vcanvas').style, tb = document.querySelector('#tblHost table');
  function fit(w, h){ return Math.min(1, W / w, H / h).toFixed(4); }
  vars.setProperty('--pz',  fit(worldW, worldH));                                          // sơ đồ và cây ngành dọc: vừa một trang
  vars.setProperty('--pvz', fit(parseFloat(vc.width) || 1, parseFloat(vc.height) || 1));
  vars.setProperty('--ptz', fit(tb ? tb.offsetWidth || 1 : 1, 1));                         // bảng phân cấp: vừa bề ngang, dài thì sang trang
}
window.addEventListener('beforeprint', setPrintPage);
$('bPrint').onclick = docPrint;
$('bPdf').onclick   = docPdf;
$('docWarn').onclick = function(){ msg(this.title); };
$('bTglDPanel').onclick = function(){ dpanelHidden = !dpanelHidden; $('dpanel').style.display = dpanelHidden ? 'none' : ''; refreshStateLabels(); };
wireCollapse('tglDBox',  'dBoxBody',  'dBoxSec');
wireCollapse('tglDPage', 'dPageBody', 'dPageSec');
// Trang vẽ: kéo box lên/xuống để đổi hàng (pointer capture trên #docPage vì svg bị dựng lại mỗi lần render);
// kéo nền để pan; lăn chuột = zoom mượt quanh con trỏ — cùng cơ chế với tab Sơ đồ.
(function(){
  var host = $('docPage'), wrap = $('docWrap'), drag = null, pan = null;
  host.addEventListener('pointerdown', function(e){
    if (e.button !== 0) return;
    var box = e.target.closest('.dbox');
    if (!box) return;
    var id = box.getAttribute('data-id');
    if (sel !== id) select(id);
    drag = startRowDrag(id, e);
    try{ host.setPointerCapture(e.pointerId); }catch(_){/**/}
    e.preventDefault(); e.stopPropagation();
  });
  host.addEventListener('pointermove', function(e){ if (drag) moveRowDrag(drag, e); });
  host.addEventListener('pointerup', function(){ if (!drag) return; var d = drag; drag = null; endRowDrag(d); });
  host.addEventListener('pointercancel', function(){ if (!drag) return; var d = drag; drag = null; cancelRowDrag(d); });   // huỷ = không ghi
  host.addEventListener('dblclick', function(e){ var box = e.target.closest('.dbox'); if (box) select(box.getAttribute('data-id'), true); });
  wrap.addEventListener('pointerdown', function(e){
    if (e.button !== 0 || e.target.closest('.dbox')) return;
    pan = { x:e.clientX, y:e.clientY, sl:wrap.scrollLeft, st:wrap.scrollTop, moved:false };
    try{ wrap.setPointerCapture(e.pointerId); }catch(_){/**/}
    e.preventDefault();                                    // không bôi đen chữ trên trang khi kéo nền
  });
  wrap.addEventListener('pointermove', function(e){
    if (!pan) return;
    var dx = e.clientX - pan.x, dy = e.clientY - pan.y;
    if (!pan.moved && Math.hypot(dx, dy) < 5) return;
    if (!pan.moved){ pan.moved = true; wrap.classList.add('panning'); }
    wrap.scrollLeft = pan.sl - dx; wrap.scrollTop = pan.st - dy;
  });
  function upPan(){
    if (!pan) return;
    var moved = pan.moved; pan = null; wrap.classList.remove('panning');
    if (!moved && sel) select(null);                       // bấm nền không kéo -> bỏ chọn
  }
  wrap.addEventListener('pointerup', upPan);
  wrap.addEventListener('pointercancel', upPan);
  wrap.addEventListener('wheel', function(e){
    e.preventDefault();
    var r = wrap.getBoundingClientRect();
    dAnimateZoomTo((dzoomAnim ? dzoomAnim.target : dzoom) * Math.exp(-e.deltaY * 0.0022), e.clientX - r.left, e.clientY - r.top);
  }, { passive:false });
})();

window.onbeforeunload = function(){ if (dirty) draftFlush(); return dirty ? true : null; };   // dirty đã bao trùm mọi dữ liệu (FC, luật, ngành dọc…), không chỉ box sơ đồ
document.addEventListener('visibilitychange', function(){ if (document.hidden) draftFlush(); });
$('draftLater').onclick = function(){ draftList = []; renderDrafts(); };      // để sau: bản nháp còn nguyên, lần mở app sau hỏi lại

seedRules();
$('ver').textContent = $('verCorner').textContent = 'version ' + APP_VER;
applyStatic();
applyTblCollapsed(); docButtons();
showModule(moduleFromHash());
draftOffer();
// Dùng được khi mất mạng: sw.js giữ một bộ của app trên máy này. Bộ đó được lưu lần đầu tiên mở app, và so lại với máy chủ mỗi lần mở sau.
// Trình duyệt không có service worker hoặc không cho (mở từ file, cửa sổ ẩn danh…) thì app vẫn chạy như thường, chỉ là mất mạng thì không mở lại được.
window.addEventListener('load', function(){
  new Promise(function(ok){ ok(navigator.serviceWorker.register('sw.js', { updateViaCache:'none' })); })
    .then(function(r){ if (r.active) r.active.postMessage('refresh'); }).catch(function(){});
});
