/* [app] Cửa ra ngoài của lớp app: những việc chỉ màn hình hoặc trình duyệt làm được. main.js cắm hàm thật vào lúc khởi động, test cắm hàm ghi lại.
   Nhờ đó app/ không import gì từ ui/, và chạy được trong Node. Mặc định: không làm gì. */
/** @type {Port} */
export const port = {
  draw(){},                          // dữ liệu vừa đổi: vẽ lại phần đang mở
  status(){},                        // các nút trên thanh đầu (Hoàn tác, Làm lại, dấu chưa lưu)
  lang(){},                          // chữ cố định trên trang, sau khi đổi ngôn ngữ
  select(id, focus){},               // chọn một box; focus: đưa con trỏ vào ô nhập đầu tiên của nó
  say(text){},                       // thông báo ngắn
  ask(text){ return true; },         // hỏi trước khi làm một việc khó quay lại
  download(name, text, type){},      // tải một file xuống
  copy(text){ return Promise.resolve(); },
  pickSave(opt){ return null; }      // hộp chọn nơi lưu -> Promise<handle>, null khi trình duyệt không có
};
/** @param {string} s */
export function msg(s){ port.say(s); }
