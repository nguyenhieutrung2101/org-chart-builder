/* [giao diện] Logo SVG người dùng dán vào trang in.
   Trên màn hình và khi in, logo là một ẢNH: <image href="data:image/svg+xml,…">. Trong chế độ ảnh trình duyệt tự cô lập SVG: không chạy
   script / sự kiện, không tải gì từ ngoài, không đụng được vào trang; còn CSS, gradient, mask, lỗ rỗng… hiện đúng như bản gốc.
   Riêng bản xuất PDF cần một bước làm phẳng (flattenLogo) vì svg2pdf tự đọc lại SVG và không hiểu hết CSS. */
import { sv, SVGNS } from './dom.js';

export const LOGO_MAX = 200000;                                   // ký tự; dài hơn thì từ chối ngay lúc dán, vì mỗi thao tác đều chụp cả tài liệu cho Undo
const XLINKNS = 'http://www.w3.org/1999/xlink';
/** @type {Record<string, number>} */
const UNIT_PX = { '':1, px:1, pt:96 / 72, pc:16, mm:96 / 25.4, cm:96 / 2.54, 'in':96 };
/** @param {string} s @returns {SVGElement | null} */
function parseSvg(s){
  try{
    var d = new DOMParser().parseFromString(s, 'image/svg+xml'), r = /** @type {any} */ (d.documentElement);
    return r && r.localName === 'svg' && r.namespaceURI === SVGNS && !d.querySelector('parsererror') ? r : null;
  }catch(_){ return null; }
}
// { root, ratio: rộng / cao, url } hoặc null nếu không phải SVG có kích thước. Mã copy từ trang web hay thiếu khai báo xmlns: tự thêm.
/** @param {string} code @returns {Logo | null} */
function parseLogo(code){
  var s = String(code).trim(), tag = (/<svg[^>]*>/.exec(s) || [''])[0];
  var root = parseSvg(s) || parseSvg(s.replace(/<svg(?=[\s>\/])/, '<svg' + (/\sxmlns\s*=/.test(tag) ? '' : ' xmlns="' + SVGNS + '"') + (/\sxmlns:xlink\s*=/.test(tag) ? '' : ' xmlns:xlink="' + XLINKNS + '"')));
  if (!root) return null;
  /** @param {string} k */
  function len(k){ var m = /^\s*([\d.]+)\s*([a-z]*)/i.exec(root.getAttribute(k) || ''); return m ? parseFloat(m[1]) * (UNIT_PX[m[2].toLowerCase()] || 1) : NaN; }
  var vb = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  if (vb.length !== 4 || vb.some(isNaN) || !(vb[2] > 0 && vb[3] > 0)){
    vb = [0, 0, len('width'), len('height')];
    if (!(vb[2] > 0 && vb[3] > 0)) return null;
  }
  root.setAttribute('viewBox', vb.join(' '));            // kích thước do trang quyết định: tỉ lệ lấy từ viewBox, bỏ width/height riêng của logo
  root.removeAttribute('width'); root.removeAttribute('height');
  if (root.style){ root.style.removeProperty('width'); root.style.removeProperty('height'); }
  try{ return { root:root, ratio:vb[2] / vb[3], url:svgUrl(root) }; }catch(_){ return null; }   // ký tự hỏng không mã hoá được
}
/** @param {Node} root */
function svgUrl(root){ return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(root)); }
/** @type {{ code: string | null, val: Logo | null }} */
let _logo = { code:null, val:null };                     // chỉ nhớ logo gần nhất: đầu trang được dựng lại sau mỗi phím gõ ở tiêu đề, ghi chú
/** @param {string} code */
export function docLogo(code){
  if (_logo.code !== code) _logo = { code:code, val:parseLogo(code) };
  return _logo.val;
}
// Màn hình dùng lại đúng một phần tử <image> qua mọi lần dựng trang: ảnh không phải nạp lại nên không nháy khi gõ. PDF: bản làm phẳng.
/** @param {Logo} logo @param {boolean} forExport @param {Record<string, number>} box */
export function logoImage(logo, forExport, box){
  if (!forExport && !logo.el) logo.el = sv('image', { class:'dlogo', href:logo.url, preserveAspectRatio:'xMinYMin meet' });
  var im = forExport ? sv('image', { href:svgUrl(flattenLogo(logo.root)), preserveAspectRatio:'xMinYMin meet' }) : logo.el;
  Object.keys(box).forEach(function(k){ im.setAttribute(k, String(box[k])); });
  return im;
}
// Bản logo cho svg2pdf: CSS (thẻ <style> và style="") được chính bộ phân tích CSS của trình duyệt đọc rồi ghi thành thuộc tính theo đúng
// thứ tự ưu tiên; thứ không in được hoặc trỏ ra ngoài file (script, sự kiện, foreignObject, ảnh / use bên ngoài) bị bỏ.
/** @param {SVGElement} src */
function flattenLogo(src){
  var root = /** @type {SVGElement} */ (src.cloneNode(true)), css = '';
  /** @type {Map<Element, Record<string, { w: number, v: string }>>} */ var best = new Map();
  /** @param {string} q */
  function all(q){ return Array.from(root.querySelectorAll(q)); }
  /** @param {Element} el */
  function unwrap(el){ while (el.firstChild) el.parentNode.insertBefore(el.firstChild, el); el.remove(); }
  all('style').forEach(function(st){ css += st.textContent + '\n'; st.remove(); });
  all('script,foreignObject,iframe,animate,animateTransform,animateMotion,set').forEach(function(el){ el.remove(); });
  all('switch').forEach(function(el){ while (el.children.length > 1) el.lastElementChild.remove(); unwrap(el); });   // Illustrator bọc cả hình trong <switch>
  all('a').forEach(unwrap);
  all('image,use').forEach(function(el){
    var h = el.getAttribute('href') || el.getAttributeNS(XLINKNS, 'href') || '';
    if (!/^#/.test(h) && !(el.localName === 'image' && /^data:image\/(png|jpeg|jpg);/i.test(h))) el.remove();
  });
  /** @type {Element[]} */ var els = [root, ...all('*')];
  /** @param {Element} el @param {CSSStyleDeclaration} style @param {number} w */
  function put(el, style, w){                            // mỗi khai báo: trọng số lớn hơn thắng, bằng nhau thì cái sau thắng
    var m = best.get(el); if (!m) best.set(el, m = {});
    Array.from(style).forEach(function(k){
      var ww = w + (style.getPropertyPriority(k) === 'important' ? 1e8 : 0);
      if (/^[a-z]/.test(k) && (!m[k] || ww >= m[k].w)) m[k] = { w:ww, v:style.getPropertyValue(k) };
    });
  }
  /** @type {any[]} */ var rules = [];
  if (css.trim()) try{ var sh = new CSSStyleSheet(); sh.replaceSync(css); rules = Array.from(sh.cssRules); }catch(_){/* trình duyệt cũ: giữ thuộc tính sẵn có */}
  rules.forEach(function(r){
    if (!r.selectorText || !r.style) return;
    r.selectorText.split(',').forEach(/** @param {string} q */ function(q){
      var w = (q.match(/#[\w-]+/g) || []).length * 1e4 + (q.match(/\.[\w-]+|\[[^\]]*\]|:[\w-]+/g) || []).length * 100 + (q.match(/(^|[\s>+~])[a-z]/gi) || []).length;
      els.forEach(function(el){ var hit = false; try{ hit = el.matches(q); }catch(_){/**/} if (hit) put(el, r.style, w); });
    });
  });
  els.forEach(function(el){
    if (el.style && el.style.length) put(el, el.style, 1e6);
    el.removeAttribute('style');
    Array.from(el.attributes).forEach(function(at){       // sự kiện, và url() trỏ ra ngoài file (kể cả viết né bằng dấu gạch chéo ngược)
      if (/^on/i.test(at.name) || (/\\|url\(/i.test(at.value) && !/^\s*url\(\s*["']?#/i.test(at.value))) el.removeAttribute(at.name);
    });
    var m = best.get(el) || {};
    Object.keys(m).forEach(function(k){
      var v = m[k].v.replace(/url\("(#[^"]*)"\)/g, 'url($1)');
      if (/url\((?!#)/.test(v)) return;                  // tài nguyên ngoài file
      el.setAttribute(k, k === 'transform' ? v.replace(/(-?[\d.]+)(px|deg)/g, '$1') : v);   // thuộc tính transform không có đơn vị
    });
  });
  return root;
}
