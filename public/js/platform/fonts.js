/* [nền] Font của trang in: đo chữ theo mm, và nạp file font để nhúng vào PDF. */
import { netErr } from './browser.js';

export const PX_PER_MM = 96 / 25.4;
export const DOC_FONTS = {                                        // css: hiển thị; pdf: bí danh họ font trong PDF; local: font thật lấy từ máy người dùng (không có -> Liberation)
  app:   { css:'system-ui, "Segoe UI", Arial, sans-serif',          pdf:'DocSans'  },
  arial: { css:'Arial, "Liberation Sans", Helvetica, sans-serif',    pdf:'DocSans',  local:'Arial' },
  times: { css:'"Times New Roman", "Liberation Serif", Times, serif', pdf:'DocSerif', local:'Times New Roman' }
};

/* ---------- đo chữ bằng canvas, mọi kích thước theo mm ---------- */
let _mctx = null;
export function textW(str, size, weight, style, fam){
  if (!_mctx) _mctx = document.createElement('canvas').getContext('2d');
  _mctx.font = (style || 'normal') + ' ' + (weight || 'normal') + ' ' + (size * PX_PER_MM) + 'px ' + fam;
  return _mctx.measureText(str).width / PX_PER_MM;
}

/* ---------- font nhúng vào PDF ---------- */
export const fontCache = { local:{}, pdf:{}, faces:{} };           // đã nạp: font máy người dùng · font đi kèm app · bản đang đăng ký với trình duyệt
const PDF_FONT_FILES = { DocSans:'LiberationSans', DocSerif:'LiberationSerif' };
const PDF_STYLES = [['Regular', 'normal'], ['Bold', 'bold'], ['Italic', 'italic'], ['BoldItalic', 'bolditalic']];
function bufToB64(buf){
  var bin = '', u = new Uint8Array(buf);
  for (var i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(bin);
}
// Nạp 4 kiểu (thường/đậm/nghiêng/đậm-nghiêng) của họ font nhúng; chỉ tải một lần
export function loadPdfFont(famName){
  if (!fontCache.pdf[famName]) fontCache.pdf[famName] = Promise.all(PDF_STYLES.map(function(st){
    var file = PDF_FONT_FILES[famName] + '-' + st[0] + '.ttf';
    return fetch('fonts/' + file).then(function(r){ if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .catch(function(){ throw netErr(file); })
      .then(function(buf){ return { file:file, style:st[1], buf:buf, b64:bufToB64(buf) }; });
  })).catch(function(e){ delete fontCache.pdf[famName]; throw e; });
  return fontCache.pdf[famName];
}
// Đăng ký đúng file font sắp nhúng với trình duyệt dưới bí danh dùng trong svg xuất ("DocSans" / "DocSerif"), TRƯỚC khi đo và dựng trang.
// Không có bước này trình duyệt không biết bí danh, tự thay bằng font khác hẹp hơn: ngắt dòng, co chữ và canh giữa trong PDF đều sai.
export function registerPdfFaces(alias, fonts){
  if (typeof FontFace !== 'function' || !document.fonts) return Promise.resolve();
  var cur = fontCache.faces[alias];
  if (cur && cur.fonts === fonts) return Promise.resolve();
  return Promise.all(fonts.map(function(f){
    return new FontFace(alias, f.buf, { weight:/bold/.test(f.style) ? '700' : '400', style:/italic/.test(f.style) ? 'italic' : 'normal' }).load();
  })).then(function(faces){
    if (cur) cur.faces.forEach(function(x){ document.fonts.delete(x); });      // cùng bí danh, font khác (Arial thật thay cho Liberation hoặc ngược lại)
    faces.forEach(function(x){ document.fonts.add(x); });
    fontCache.faces[alias] = { fonts:fonts, faces:faces };
    _mctx = null;                                                 // canvas đo chữ nhớ font theo tên: lấy canvas mới
  });
}
// Font thật đang hiện trên màn hình (Arial / Times New Roman) lấy từ máy người dùng qua Local Font Access API (Chrome/Edge desktop,
// hỏi quyền một lần; phải gọi ngay trong cú bấm). Không có API / từ chối / thiếu một trong 4 kiểu / hộp xin quyền không được trả lời
// trong 20 s / file không phải TrueType -> null để dùng Liberation cùng metric. Chỉ cache kết quả có font; null thì lần bấm sau hỏi lại (quyền đã bị từ chối trả lời ngay).
const LOCAL_STYLES = [['Regular', 'normal'], ['Bold', 'bold'], ['Italic', 'italic'], ['Bold Italic', 'bolditalic']];
export function loadLocalFont(family){
  if (!family || typeof window.queryLocalFonts !== 'function') return Promise.resolve(null);
  if (!fontCache.local[family]) fontCache.local[family] = Promise.race([
    window.queryLocalFonts().then(function(all){
      var found = LOCAL_STYLES.map(function(st){ return all.filter(function(f){ return f.family === family && f.style === st[0]; })[0]; });
      if (found.some(function(f){ return !f; })) return null;
      return Promise.all(found.map(function(f, i){
        return f.blob().then(function(bl){ return bl.arrayBuffer(); }).then(function(buf){
          var tag = new DataView(buf).getUint32(0);             // jsPDF chỉ đọc TrueType (glyf): 0x00010000 hoặc 'true'; OTF/CFF ('OTTO'), TTC ('ttcf') -> Liberation
          if (tag !== 0x00010000 && tag !== 0x74727565) throw new Error('not TrueType: ' + f.postscriptName);
          return { file:f.postscriptName + '.ttf', style:LOCAL_STYLES[i][1], buf:buf, b64:bufToB64(buf) };
        });
      }));
    }),
    new Promise(function(res){ setTimeout(function(){ res(null); }, 20000); })
  ]).then(function(r){ if (!r) delete fontCache.local[family]; return r; }, function(){ delete fontCache.local[family]; return null; });
  return fontCache.local[family];
}
