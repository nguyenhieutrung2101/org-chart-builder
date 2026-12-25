/* [nền] SVG -> PDF bằng jsPDF + svg2pdf (js/vendor). Hai thư viện chỉ được tải ở lần xuất PDF đầu tiên. */
import { loadScript } from './browser.js';

/** @type {Promise<any> | null} */
let _pdfLibs = null;
export function loadPdfLibs(){
  if (!_pdfLibs) _pdfLibs = loadScript('js/vendor/jspdf.umd.min.js').then(function(){ return loadScript('js/vendor/svg2pdf.umd.min.js'); })
    .catch(function(e){ _pdfLibs = null; throw e; });               // hỏng thì không nhớ: lần bấm sau tải lại
  return _pdfLibs;
}
// svg: một trang w × h mm, chữ dùng bí danh font alias; fonts: 4 kiểu của font đó (platform/fonts.js) -> Promise<tài liệu jsPDF>
/** @param {SVGElement} svg @param {number} w @param {number} h @param {string} alias @param {PdfFont[]} fonts */
export function svgToPdf(svg, w, h, alias, fonts){
  var pdf = new window.jspdf.jsPDF({ orientation:w > h ? 'landscape' : 'portrait', unit:'mm', format:[w, h] });
  fonts.forEach(function(f){ pdf.addFileToVFS(f.file, f.b64); pdf.addFont(f.file, alias, f.style); });
  svg.setAttribute('width', w + 'mm'); svg.setAttribute('height', h + 'mm');
  var holder = document.createElement('div');               // svg2pdf cần phần tử nằm trong DOM (đo chữ)
  holder.style.cssText = 'position:absolute;left:-10000px;top:0';
  holder.appendChild(svg); document.body.appendChild(holder);
  return pdf.svg(svg, { x:0, y:0, width:w, height:h }).then(function(){ return pdf; }).finally(function(){ holder.remove(); });
}
