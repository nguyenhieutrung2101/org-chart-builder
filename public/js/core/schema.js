/* [lõi] Hằng số của dữ liệu: cấp, luồng, cột, nhánh, khổ giấy, màu quy ước. Không gì ở đây đổi trong lúc app chạy.
   Hình dạng của dữ liệu (box, nhóm, ô luật…) ghi ở types.d.ts, thư mục gốc của repo. */

export const SCHEMA_V  = 12;                     // version schema file JSON: serializeAll ghi, loadJSON cảnh báo nếu file mới hơn

/* ---------- sơ đồ ---------- */
/** @type {Level[]} */
export const LEVELS = ['ĐB','CC','T1','T2','T3','T4','T5','T6','T7','T8'];   // ĐB = Đặc biệt (trên Cao cấp)
export const LMAX = LEVELS.length - 1;
/** @param {Level} lv */
export function rnum(lv){ return LEVELS.indexOf(lv); }                       // thứ bậc của cấp: số nhỏ = cấp cao
/** @type {Branch[]} */
export const BRANCHES = ['VH', 'SM', 'BO', 'IT', 'AC'];                      // nhánh đánh dấu trên box; một loại gán được NHIỀU box (vd Vận hành bike + Vận hành car)
export const BW = 176, BH = 96;
export const GX = 18,  GY = 70;
export const PAD = 20;

/* ---------- luật duyệt ----------
   Khoá dữ liệu luôn là tiếng Việt, chữ hiển thị theo ngôn ngữ nằm ở app/text.js */
/** @type {Flow[]} */
export const FLOWS  = ['Xanh','Vàng','Đỏ','Tím','NNS'];          // thứ tự hàng trong tab Định nghĩa
/** @type {Flow[]} */
export const RESULT_ORDER = ['NNS','Tím','Đỏ','Vàng','Xanh'];    // thứ tự hàng trong bảng kết quả
/** @type {Step[]} */
export const COLS   = ['TĐ1','TĐ2','TĐ3','TĐ4','TĐ*','PD'];
/** @type {Record<string, Step>} */
export const FIXED_CBQLNS = { 'Xanh':'PD', 'Vàng':'TĐ1', 'Đỏ':'TĐ1', 'Tím':'TĐ1', 'NNS':'TĐ1' };   // bước mà CBQLNS của nhóm luôn ký; không nằm trong bảng luật
/** @type {Scope[]} */
export const SCOPES   = ['ALL','VH','SM','BO','IT','AC','REST'];   // vòng xoay phạm vi trên chip ma trận
export const VLINE = 'vline';            // box cố định "Ngành dọc của CBQLNS" trong palette (không nằm trong roleBoxes)
export const NONE = 'none';              // box cố định "Không có bước này": nói rõ là không cần, khác với để trống vì chưa định nghĩa

/* ---------- trang in ---------- */
export const PAGE_MM = { A4:[210, 297], A3:[297, 420], A2:[420, 594] };   // [cạnh ngắn, cạnh dài] mm
// Font và ngôn ngữ nhãn in mà một tài liệu được chọn
/** @type {PageSetup['font'][]} */
export const FONTS = ['app', 'arial', 'times'];
/** @type {Lang[]} */
export const LANGS = ['vi', 'en'];

/* ---------- màu quy ước ----------
   Là một phần của sơ đồ chứ không riêng màn hình: file .drawio và trang in cũng dùng. */
// Màu cấp, pastel, cùng hệ với bảng màu UI (xem :root trong CSS)
export const TCOLOR = {'ĐB':'#F0A6C0',CC:'#6B8FE8',T1:'#FFB98A',T2:'#A8D989',T3:'#FFD93D',
              T4:'#7ECEE0',T5:'#C3AEE8',T6:'#FFFDF8',T7:'#FFFDF8',T8:'#FFFDF8'};
// Bảng màu "gốc văn bản" (mã màu chuẩn của sơ đồ tổ chức đang dùng); pastel = TCOLOR của app
export const TCOLOR_CLASSIC = { 'ĐB':'#c8c82d', CC:'#5e8cf9', T1:'#ea9651', T2:'#92d050', T3:'#f6d5b9',
                       T4:'#77e3f2', T5:'#cfc8dd', T6:'#ffffff', T7:'#ffffff', T8:'#ffffff' };
export const FLOW_COLORS  = {'Xanh':'#A8D989','Vàng':'#FFD93D','Đỏ':'#F4645C','Tím':'#C3AEE8','NNS':'#6B8FE8'};
// Màu badge nhánh (khớp màu chip trong ma trận); nếu trùng màu nền box theo cấp -> đảo mực/màu
export const BR_COLOR = {VH:'#6B8FE8', SM:'#A8D989', BO:'#FFB98A', IT:'#7ECEE0', AC:'#C3AEE8'};
