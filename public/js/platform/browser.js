/* [nền] Những việc trình duyệt làm hộ: tải file xuống, chép vào clipboard, hỏi nơi lưu file, nạp thêm một script. */

export function download(name, text, type){
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type:type })); a.download = name; a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href); }, 500);
}
// -> Promise; bị chặn cả hai cách thì reject
export function copyText(txt){
  function fallback(){                                 // chạy ngay trong cú bấm, nếu không trình duyệt không cho chép
    var ta = document.createElement('textarea'); ta.value = txt;
    document.body.appendChild(ta); ta.select();
    try{ if (!document.execCommand('copy')) throw new Error('copy failed'); }   // bị chặn thì trả false, không throw
    finally{ ta.remove(); }
  }
  return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(txt).catch(fallback) : new Promise(function(ok){ fallback(); ok(); });
}
// Hộp chọn nơi lưu của Chrome / Edge -> Promise<handle>. null = trình duyệt không có hộp này
export function pickSave(opt){ return window.showSaveFilePicker ? window.showSaveFilePicker(opt) : null; }
export function netErr(what){ var e = new Error('không tải được ' + what); e.net = true; return e; }   // lỗi mạng: báo riêng, bấm lại là thử lại
export function loadScript(src){
  return new Promise(function(res, rej){
    var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function(){ s.remove(); rej(netErr(src)); };
    document.head.appendChild(s);
  });
}
