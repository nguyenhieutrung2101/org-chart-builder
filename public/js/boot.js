"use strict";
/* Chạy trước mọi module, và là script thường vì nó phải chạy được cả khi các module không chạy. Chỉ lo hai việc:
     1. App không khởi động được (mở thẳng index.html từ ổ đĩa, tải thiếu file, trình duyệt quá cũ): nói rõ chuyện gì và phải làm gì. Trước khi
        app khởi động xong, app.css che cả trang, nên không có nó thì người dùng chỉ thấy trang trắng.
     2. sw.js báo trang này đang tải dở thì đứt mạng: mở lại, lần này mọi file lấy từ bộ đã lưu trên máy. */
(function(){
  var vi = false, sw = navigator.serviceWorker, root = document.documentElement;
  try{ vi = localStorage.getItem('ob_lang') === 'vi'; }catch(_){/* trình duyệt chặn bộ nhớ: tiếng Anh */}
  if (sw){
    sw.addEventListener('message', function(e){ if (e.data === 'reload') location.reload(); });
    sw.startMessages();
  }
  /** @param {string} txt */
  function show(txt){
    if (!document.body){ setTimeout(show, 50, txt); return; }
    if (document.getElementById('bootMsg') || root.dataset.mod) return;
    var d = document.createElement('div'); d.id = 'bootMsg'; d.setAttribute('role', 'alert');
    d.textContent = txt; document.body.appendChild(d);
  }
  /** @param {string} [err] */
  function tooOld(err){
    return (vi ? 'App không khởi động được trên trình duyệt này. Hãy cập nhật trình duyệt rồi thử lại.' : 'The app could not start in this browser. Update the browser and try again.')
      + (err ? (vi ? ' Lỗi: ' : ' Error: ') + err : '');
  }
  if (!('noModule' in document.createElement('script'))){ show(tooOld()); return; }     // không biết module là gì thì bỏ qua luôn, chẳng có lỗi nào để nghe
  // Lỗi tải của một thẻ không nổi bọt lên window, nên phải nghe ở pha capture
  window.addEventListener('error', function(e){
    var el = /** @type {Element} */ (e.target), lost = el && el.tagName === 'SCRIPT';
    if (root.dataset.mod || !(lost || e.target === window)) return;      // đã khởi động xong, hoặc thiếu thứ không bắt buộc (font, ảnh)
    var txt = location.protocol === 'file:'
      ? (vi ? 'Org Builder chạy qua một địa chỉ web, không mở thẳng từ file trên máy được. Hãy mở link của app, hoặc trong thư mục dự án chạy "npx serve public" rồi mở địa chỉ nó in ra.'
            : 'Org Builder runs from a web address and cannot be opened straight from a file on disk. Open the link of the app, or run "npx serve public" in the project folder and open the address it prints.')
      : lost ? (vi ? 'Không tải được đủ các file của app. Hãy kiểm tra mạng rồi tải lại trang.' : 'Some files of the app could not be loaded. Check the connection, then reload the page.')
      : tooOld(e.message);
    setTimeout(show, sw && sw.controller ? 800 : 0, txt);          // có sw.js thì chờ xem nó có bảo mở lại trang không
  }, true);
})();
