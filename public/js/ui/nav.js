/* [giao diện] Chuyển module, chuyển tab, và vẽ lại. Mỗi màn hình tự ghi tên vào screens lúc khởi động, nên file này không cần biết màn hình nào có
   gì, và các màn hình muốn sang chỗ nhau thì đi qua đây thay vì import vòng quanh. */
import { markStale, staleTabs, V } from '../app/state.js';
import { $ } from './dom.js';

// tên ('org' | 'vline' | 'rules' | 'flow' | 'doc' | 'landing') -> { draw(opened), select?(id, focus), goTo?(…) }
// opened: màn hình vừa được mở ra, không phải vẽ lại trong lúc đang xem
/** @type {Record<string, AppScreen>} */
const screens = {};
/** @param {string} name @param {AppScreen} s */
export function addScreen(name, s){ screens[name] = s; }
/** @type {Record<View['tab'], string>} */
const TABS = { org:'Org', vline:'Vline', rules:'Rules', flow:'Flow' };       // tab -> đuôi id của #tab… và #tabBtn…
const tabs = /** @type {View['tab'][]} */ (Object.keys(TABS));

// Vẽ một tab của module Luồng duyệt (và xoá cờ "cũ" của nó)
/** @param {View['tab']} which @param {boolean} [opened] */
export function renderTab(which, opened){ staleTabs[which] = false; screens[which].draw(opened); }
// Vẽ lại sau một thay đổi dữ liệu: đánh dấu mọi tab là cũ, chỉ vẽ module / tab ĐANG MỞ. Tab ẩn vẽ khi mở (showTab): với 2.000 FC, một thao tác ở
// sơ đồ không dựng lại bảng FC và bảng luồng duyệt đang ẩn.
export function renderAll(){
  markStale();
  if (V.mod === 'doc') screens.doc.draw();
  else if (V.mod === 'flow') renderTab(V.tab);
}
/** @param {View['tab']} which */
export function showTab(which){
  V.tab = which;
  document.documentElement.dataset.tab = which;  // CSS in: chỉ in tab đang mở
  tabs.forEach(function(k){                      // các tab đều là flex-column để con bên trong giãn hết chiều cao viewport
    $('tab' + TABS[k]).style.display = k === which ? 'flex' : 'none';
    $('tabBtn' + TABS[k]).classList.toggle('active', k === which);
  });
  if (staleTabs[which]) renderTab(which, true);        // tab có dữ liệu đổi từ lần vẽ cuối -> vẽ đúng lúc mở
}
/** @param {View['mod']} m */
export function showModule(m){
  V.mod = m;
  document.documentElement.dataset.mod = m;      // CSS in khác nhau theo module
  document.querySelector('header').style.display = m === 'landing' ? 'none' : '';
  $('landing').style.display  = m === 'landing' ? 'flex' : 'none';
  $('tabDoc').style.display   = m === 'doc' ? 'flex' : 'none';
  $('flowTabs').style.display = m === 'flow' ? '' : 'none';
  if (m === 'flow') showTab(V.tab);              // tab cũ (dữ liệu đổi ở module khác) tự vẽ lại
  else { tabs.forEach(function(k){ $('tab' + TABS[k]).style.display = 'none'; }); screens[m].draw(true); }
  var want = m === 'landing' ? '' : '#' + m;
  if (location.hash !== want) history.replaceState(null, '', location.pathname + location.search + want);
}
/** @returns {View['mod']} */
export function moduleFromHash(){ return location.hash === '#doc' ? 'doc' : location.hash === '#flow' ? 'flow' : 'landing'; }
// Chọn một box (null = bỏ chọn) ở module đang mở; focus: đưa con trỏ vào ô đầu của panel
/** @param {string | null} id @param {boolean} [focus] */
export function select(id, focus){ screens[V.mod === 'doc' ? 'doc' : 'org'].select(id, focus); }
// Nhảy tới một chỗ cụ thể của một tab: goTo('flow', 'grp' | 'fc', id) · goTo('rules', cig, luồng, cột)
/** @param {View['tab']} tab @param {string[]} where */
export function goTo(tab, ...where){ screens[tab].goTo(...where); }

export function initNav(){
  tabs.forEach(function(k){ $('tabBtn' + TABS[k]).onclick = function(){ showTab(k); }; });
  window.addEventListener('hashchange', function(){ var m = moduleFromHash(); if (m !== V.mod) showModule(m); });
  $('bHome').onclick = function(){ showModule('landing'); };
}
