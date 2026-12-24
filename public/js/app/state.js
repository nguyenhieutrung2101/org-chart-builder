/* [app] Những gì màn hình được đọc:
     D        tài liệu đang mở, CHỈ ĐỌC. Muốn sửa thì gọi một thao tác trong app/ (thao tác gọi lệnh của core/ bên trong mutate)
     V        người dùng đang đứng ở đâu: module, tab, box đang chọn, phần đang ẩn. Không lưu vào file, không vào lịch sử Undo
     session  những gì đi kèm tài liệu đang mở mà không nằm trong nó: tên file, đã lưu chưa, bản nháp */
import { cigById, D } from '../core/doc.js';

export { D };
/** @type {View} */
export const V = {
  mod:'landing',                     // module đang mở: 'landing' | 'flow' | 'doc'
  tab:'org',                         // tab đang mở của module Luồng duyệt: 'org' | 'vline' | 'rules' | 'flow'
  sel:null, vsel:null,               // box đang chọn trên Sơ đồ và trang in · người đang chọn trên cây Ngành dọc
  curCig:'',                         // bộ luật đang sửa ở tab Định nghĩa: id một CIG, '' = Chung
  flowViewByFc:false,                // bảng kết quả: false = gộp theo nhóm, true = mỗi FC một khối
  checkOpen:false,                   // danh sách Kiểm tra luật đang mở
  chartHidden:false, panelHidden:false, dpanelHidden:false, inputsHidden:false,
  tblCollapsed:true,                 // bảng phân cấp mặc định thu gọn
  rowDrag:null,                      // đang kéo box đổi hàng trên trang in: { id, shift (vị trí xem trước), shown }; tài liệu chưa đổi
  anim:null                          // hiệu ứng một lần cho phần tử sắp vẽ: { id, cls }
};
/** @type {Session} */
export const session = {
  file:{ name:'orgchart.json', handle:null },      // tên gợi ý cho lần Lưu sau, và handle (Chrome / Edge) để hộp chọn nơi lưu mở đúng thư mục cũ
  dirty:false,                       // tài liệu khác với bản đã lưu (hoặc vừa mở)
  oldRules:false,                    // mở từ file trước v12: bảng Kiểm tra luật nhắc các ô mà "Còn lại" giờ có thêm người duyệt
  draftId:null                       // bản nháp của tài liệu này; null = chưa có
};

// Tab nào của module Luồng duyệt đang "cũ" (dữ liệu đã đổi từ lần vẽ cuối của nó). Mỗi thay đổi đánh dấu tất cả (docChanged ở app/store.js);
// màn hình chỉ vẽ tab đang mở, tab cũ được vẽ đúng lúc mở nó (ui/nav.js).
export const staleTabs = { org:true, vline:true, rules:true, flow:true };
export function markStale(){ staleTabs.org = staleTabs.vline = staleTabs.rules = staleTabs.flow = true; }
/** @param {string} id @param {string} cls */
export function animNextBox(id, cls){ V.anim = { id:id, cls:cls }; }
/** @param {string} id */
export function takeAnim(id){ if (V.anim && V.anim.id === id){ var c = V.anim.cls; V.anim = null; return c; } return ''; }
export function keepView(){                     // người dùng vẫn đứng nguyên chỗ; chỉ bỏ chọn thứ không còn tồn tại
  if (V.sel && !D.nodes.has(V.sel)) V.sel = null;
  if (V.vsel && !D.vnodes.has(V.vsel)) V.vsel = null;
  if (V.curCig && !cigById(V.curCig)) V.curCig = '';
}
