/* [lõi] Tài liệu đang mở và các phép đọc nhỏ trên nó. Tài liệu giữ TOÀN BỘ những gì được lưu vào file và đi qua Undo, và chỉ những thứ đó: tab đang
   mở, box đang chọn, bộ lọc… nằm ở app/state.js. Nó có hai tay nắm:
     D   để đọc. Dùng ở mọi lớp; ghi vào nó thì `npm run check` báo đỏ
     W   để ghi. Cùng một vật với D, nhưng chỉ các lệnh trong core/ được lấy. Hàm nào dùng W là hàm ghi: màn hình không gọi thẳng nó được, phải đi
         qua một thao tác trong app/, để mọi thay đổi đều nằm trong mutate() */
import { NONE, SCOPES, VLINE } from './schema.js';

/** @type {Doc} */
export const W = emptyDoc('en');
/** @type {Frozen<Doc>} */
export const D = W;

// Tài liệu trắng. lang: ngôn ngữ của nhãn in trên trang. Không nạp sẵn box vai trò hay luật nào, người dùng tự thêm theo nhu cầu.
/** @param {Lang} lang @returns {Doc} */
export function emptyDoc(lang){
  return { nodes:new Map(), rootIds:[], focusId:null, vnodes:new Map(), vroots:[], fcGroups:[], fcs:[],
           roleBoxes:[], ruleGrids:{ '':{} }, vlineGrids:{ '':{} }, ruleMode:'flow', cigs:defaultCigs(), doc:defaultDoc(lang),
           next:{ n:1, v:1, g:1, f:1, r:1, c:4 } };                                  // số của id sắp cấp, theo loại; c1…c3 là bộ CIG mặc định
}
/** @param {Doc} x */
export function setDoc(x){ Object.assign(W, x); }                                   // thay cả tài liệu đang mở
/** @param {keyof Doc['next']} kind */
export function newId(kind){ return kind + (W.next[kind]++); }
// Bộ CIG mặc định, cho tài liệu mới và cho file cũ chưa có khái niệm CIG (readDoc ở core/file.js)
function defaultCigs(){
  return [ {id:'c1', code:'CI-SM', name:'Chi phí Sales & Marketing'},
           {id:'c2', code:'CI-TE', name:'Chi phí Travel & Entertainment'},
           {id:'c3', code:'CI-OP', name:'Chi phí Vận hành'} ];
}
// Lớp trình bày của module "Trình bày sơ đồ" — không ảnh hưởng luồng duyệt
/** @param {Lang} lang @returns {PageSetup} */
export function defaultDoc(lang){
  return { page:'A4', orient:'L', autoH:false, font:'app', scheme:'classic', lang:lang, header:'', logo:'',   // lang: ngôn ngữ của nhãn in trên trang, là của tài liệu
           code:{ code:'', date:'', author:'', reviewer:'', approver:'' },
           notes:[],
           show:{ legend:true, code:true, notes:true, hc:true, desc:true, fit:true } };
}

/* ---------- tra theo id ---------- */
/** @param {string} id @returns {Frozen<Cig> | null} */
export function cigById(id){ return D.cigs.find(function(c){ return c.id === id; }) || null; }
/** @param {string} rid @returns {Frozen<RoleBox> | FixedBox | null} */
export function roleById(rid){
  if (rid === VLINE) return { id:VLINE, kind:'vline' };   // hai box cố định: "Ngành dọc của CBQLNS", "Không có bước này"
  if (rid === NONE) return { id:NONE, kind:'none' };
  for (var i = 0; i < D.roleBoxes.length; i++) if (D.roleBoxes[i].id === rid) return D.roleBoxes[i];
  return null;
}
export function starredNodes(){                            // theo thứ tự trên cây, nên danh sách chọn không xáo lại sau khi lưu rồi mở, hay sau Undo
  /** @type {Frozen<OrgNode>[]} */ var out = [];
  (function walk(ids){ ids.forEach(function(id){ var n = D.nodes.get(id); if (n.star) out.push(n); walk(n.children); }); })(D.rootIds);
  return out;
}
// Chữ của một người trên cây Ngành dọc: người lấy từ sơ đồ thì đọc thẳng từ box của họ, nên luôn khớp
/** @param {Frozen<VNode>} n */
export function vdisp(n){
  if (n.orgId && D.nodes.has(n.orgId)){
    var o = D.nodes.get(n.orgId);
    return { dept:o.dept, title:o.title, person:o.person, star:o.star };
  }
  return { dept:n.dept, title:n.title, person:n.person, star:false };
}

/* ---------- ô luật ----------
   ruleGrids[''] = luật "Chung"; ruleGrids[cigId] = CHỈ những ô đã sửa riêng cho CIG đó, ô nào không có ở đây thì theo Chung. vlineGrids: cùng cấu
   trúc, cho chế độ Ngành dọc. Mỗi grid: grid[luồng][cột] = ô. Ô = {ALL:'r1'} hoặc {VH:'r1', REST:'r2'}: phạm vi theo nhánh, REST = mọi nhánh chưa có
   tên trong ô. self:{VH:true} trong ô = box ở phạm vi đó bật "CBQLNS cấp dưới tự PD" (chỉ box lấy từ sơ đồ, chỉ riêng ô này).
   Ô riêng của CIG mà rỗng {} = người duyệt riêng đã bị xoá, chưa có ai thay (khác với ô ghi NONE). Ô CBQLNS cố định (FIXED_CBQLNS) không nằm trong grid. */
export function gridFamily(){ return D.ruleMode === 'vline' ? D.vlineGrids : D.ruleGrids; }
// Chỉ đọc, không bao giờ tạo gì (hàm vẽ cũng gọi). Muốn sửa một ô thì qua editCell() ở core/rules.js.
/** @param {Frozen<Grid> | undefined} grid @param {string} flow @param {string} col @returns {Frozen<Cell> | null} */
export function gridCell(grid, flow, col){ return (grid && grid[flow] && grid[flow][col]) || null; }
/** @param {string} cig @param {Flow} flow @param {Step} col */
export function ownCell(cig, flow, col){ return cig ? gridCell(gridFamily()[cig], flow, col) : null; }                       // ô CIG đã sửa riêng; null = đang theo Chung
/** @param {string} cig @param {Flow} flow @param {Step} col */
export function ruleCell(cig, flow, col){ return ownCell(cig, flow, col) || gridCell(gridFamily()[''], flow, col); }          // ô đang có hiệu lực với một CIG
/** @param {Frozen<Cell> | null} cell */
export function cellScopes(cell){ return cell ? SCOPES.filter(function(s){ return cell[s]; }) : []; }                         // các phạm vi có box trong ô
// Dạng chuẩn của một ô: phạm vi theo thứ tự SCOPES, "Tất cả" đứng một mình, cờ self chỉ đi với phạm vi có box
/** @param {Frozen<Cell> | null} cell */
export function tidyCell(cell){
  /** @type {Cell} */ var o = {};
  /** @type {Cell['self']} */ var self = {};
  cellScopes(cell).forEach(function(s){ if (s === 'ALL' || !cell.ALL){ o[s] = cell[s]; if ((cell.self || {})[s]) self[s] = true; } });
  if (Object.keys(self).length) o.self = self;
  return o;
}
/** @param {Frozen<Cell> | null} a @param {Frozen<Cell> | null} b */
export function sameCell(a, b){ return JSON.stringify(tidyCell(a)) === JSON.stringify(tidyCell(b)); }
