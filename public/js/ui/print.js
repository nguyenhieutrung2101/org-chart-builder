/* [giao diện] In ra giấy và tải PDF. */
import { docPageSize } from '../core/page.js';
import { loadLocalFont, loadPdfFont, PX_PER_MM, registerPdfFaces } from '../platform/fonts.js';
import { t, tf } from '../platform/lang.js';
import { loadPdfLibs, svgToPdf } from '../platform/pdf.js';
import { msg } from '../app/ports.js';
import { D, V } from '../app/state.js';
import { $ } from './dom.js';
import { docIssue, docNoteTail, docView } from './page.js';
import { buildDocSvg, docFont } from './pagedraw.js';
import { worldH, worldW } from './zoom.js';

// Trước khi in (nút In, Ctrl+P, menu của trình duyệt): khổ giấy theo module đang mở, và tỉ lệ thu cho những vùng rộng hơn trang.
// Module Trình bày in đúng khổ của tài liệu; module Luồng duyệt in tab đang mở trên A4 ngang, lề 10 mm (phần còn lại ở CSS @media print).
function setPrintPage(){
  var P = docPageSize();
  $('printPage').textContent = V.mod === 'doc' ? '@page{size:' + P.w + 'mm ' + docView.pageH + 'mm;margin:0}' : '@page{size:A4 landscape;margin:10mm}';
  if (V.mod !== 'flow') return;
  var W = 277 * PX_PER_MM, H = 188 * PX_PER_MM, vars = document.documentElement.style, vc = $('vcanvas').style;
  /** @type {HTMLElement | null} */ var tb = document.querySelector('#tblHost table');
  /** @param {number} w @param {number} h */
  function fit(w, h){ return Math.min(1, W / w, H / h).toFixed(4); }
  vars.setProperty('--pz',  fit(worldW, worldH));                                          // sơ đồ và cây ngành dọc: vừa một trang
  vars.setProperty('--pvz', fit(parseFloat(vc.width) || 1, parseFloat(vc.height) || 1));
  vars.setProperty('--ptz', fit(tb ? tb.offsetWidth || 1 : 1, 1));                         // bảng phân cấp: vừa bề ngang, dài thì sang trang
}
export function docPrint(){                                     // khổ giấy: setPrintPage(), dùng chung với Ctrl+P
  var x = docIssue();
  setPrintPage(); window.print();
  if (x) msg(x.note);
}
export function docPdf(){
  var F = docFont(), b = $('bPdf');
  /** @type {PdfFont[] | null} */ var local = null;               // 4 kiểu của font thật trên máy, nếu lấy được
  b.disabled = true; b.classList.add('busy');                     // ba chấm chạy trên nút trong lúc nạp font / dựng PDF
  msg(t('msgPdfLoading'));
  var fontsP = loadLocalFont(F.local).then(function(lf){ local = lf; return lf || loadPdfFont(F.pdf); });   // hỏi font máy trước khi chờ thư viện (còn user activation)
  /** @param {PdfFont[]} fonts */
  function draw(fonts){                                          // dựng PDF với bộ font đã cho; font đăng ký dưới bí danh F.pdf mà svg xuất đang dùng
    return registerPdfFaces(F.pdf, fonts).then(function(){
      var r = buildDocSvg(true, F);
      return svgToPdf(r.svg, docPageSize().w, r.view.pageH, F.pdf, fonts);      // chiều cao trang thật (có thể dài hơn khổ giấy khi autoH)
    });
  }
  return Promise.all([loadPdfLibs(), fontsP]).then(function(r){ return draw(r[1]); })
    .catch(function(e){ if (!local) throw e; local = null; return loadPdfFont(F.pdf).then(draw); })   // font máy không đọc được (định dạng lạ) -> Liberation
    .then(function(pdf){
      pdf.save((D.doc.header.trim() || 'org-chart') + '.pdf');
      msg((local ? tf('msgPdfDoneLocal', { f:F.local }) : F.local ? tf('msgPdfDoneSubst', { f:F.local }) : t('msgPdfDone')) + docNoteTail());
    })
    .catch(function(e){ console.error(e); msg(t(e && e.net ? 'msgPdfNet' : 'msgPdfFail')); })
    .then(function(){ b.disabled = false; b.classList.remove('busy'); });
}

export function initPrint(){
  window.addEventListener('beforeprint', setPrintPage);
  $('bPrint').onclick = docPrint;
  $('bPdf').onclick   = docPdf;
}
