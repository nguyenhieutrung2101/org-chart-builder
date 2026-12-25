/* [giao diện] Màn hình chọn module, và popup giới thiệu / Có gì mới / Về dự án. */
import { V } from '../app/state.js';
import { $, replay } from './dom.js';
import { addScreen, showModule } from './nav.js';

export const APP_VER   = 15;                     // version hiển thị (nhãn header/landing) + cờ localStorage ob_seen: popup giới thiệu tự mở một lần mỗi bản
/** @param {number} ms */
function wait(ms){ return matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms; }      // người dùng tắt chuyển động: không chờ animation

// Các phần của trang chủ, lấy ở initLanding
/** @type {HTMLElement} */ let split;
/** @type {HTMLElement} */ let corner;
/** @type {HTMLElement} */ let overlay;
/** @type {HTMLElement} */ let modal;

// Popup giới thiệu tự mở một lần mỗi phiên bản (localStorage ob_seen = APP_VER) và tối đa một lần mỗi phiên; sau đó chỉ mở
// bằng nút "Có gì mới" / "Về dự án". Khi popup mở: nội dung sau lưng mờ và inert (không nhận focus/Tab), focus nằm trên hộp.
let introShown = false;
function landingEnter(){
  split.classList.remove('choosing');
  split.querySelectorAll('.chosen').forEach(function(h){ h.classList.remove('chosen'); });
  var seen = null; try{ seen = localStorage.getItem('ob_seen'); }catch(_){/**/}
  if (!introShown && seen !== String(APP_VER)){ introShown = true; setTimeout(function(){ if (V.mod === 'landing') openModal('intro'); }, 250); }
  else replay(split, 'entering');                 // hai nửa trượt vào
}
/** @param {'intro' | 'log' | 'about'} mode */
function openModal(mode){                          // 'intro' | 'log' | 'about'
  overlay.classList.toggle('logonly', mode === 'log');
  overlay.classList.toggle('aboutonly', mode === 'about');
  overlay.classList.remove('closing'); overlay.classList.add('open');
  document.body.classList.add('intro'); split.inert = corner.inert = true;
  modal.focus();
}
export function closeModal(){
  if (!overlay.classList.contains('open') || overlay.classList.contains('closing')) return;
  try{ localStorage.setItem('ob_seen', String(APP_VER)); }catch(_){/**/}
  var intro = !overlay.classList.contains('logonly') && !overlay.classList.contains('aboutonly');
  overlay.classList.add('closing');
  setTimeout(function(){
    overlay.classList.remove('open', 'closing');
    document.body.classList.remove('intro'); split.inert = corner.inert = false;
    if (intro) replay(split, 'entering');
  }, wait(380));
}
/** @param {HTMLElement} h @param {View['mod']} m */
function chooseModule(h, m){                       // nửa được chọn nở hết màn hình rồi mới chuyển module
  if (split.classList.contains('choosing')) return;
  split.classList.add('choosing'); h.classList.add('chosen');
  setTimeout(function(){ showModule(m); }, wait(520));
}

export function initLanding(){
  split = $('landingSplit'); corner = $('landingCorner'); overlay = $('overlay'); modal = overlay.querySelector('.modal');
  addScreen('landing', { draw:landingEnter });
  $('ver').textContent = $('verCorner').textContent = 'version ' + APP_VER;
  $('bModDoc').onclick  = function(){ chooseModule($('bModDoc'), 'doc'); };
  $('bModFlow').onclick = function(){ chooseModule($('bModFlow'), 'flow'); };
  ['go', 'skip', 'close', 'closeAbout'].forEach(function(id){ $(id).onclick = closeModal; });
  $('openLog').onclick   = function(){ openModal('log'); };
  $('openAbout').onclick = function(){ openModal('about'); };
  overlay.addEventListener('click', function(e){ if (e.target === overlay) closeModal(); });
  document.addEventListener('keydown', function(e){
    if (!overlay.classList.contains('open')) return;
    if (e.key === 'Escape' || (e.key === 'Enter' && !/^(BUTTON|A)$/.test(document.activeElement.tagName))) closeModal();   // Enter ngoài nút/link = đóng
  });
}
