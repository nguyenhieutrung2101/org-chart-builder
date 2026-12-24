/* Hình dạng của dữ liệu trong Org Builder. Trình duyệt không đọc file này: chỉ `npm run check` dùng nó để so từng chỗ đọc, ghi dữ liệu trong
   public/js với đúng hình dạng (chú thích @param, @type trong các file .js trỏ về đây). Đổi hình dạng dữ liệu thì đổi ở đây trước, rồi chạy
   `npm run check`: nó chỉ ra mọi chỗ phải sửa theo. */

/* ---------- khoá của dữ liệu: danh sách đủ nằm ở public/js/core/schema.js ---------- */
type Level  = 'ĐB' | 'CC' | 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7' | 'T8';
type Branch = 'VH' | 'SM' | 'BO' | 'IT' | 'AC';
type Scope  = 'ALL' | Branch | 'REST';                    // phạm vi của một box trong ô luật; REST = mọi nhánh không có tên trong ô
type Flow   = 'Xanh' | 'Vàng' | 'Đỏ' | 'Tím' | 'NNS';
type Step   = 'TĐ1' | 'TĐ2' | 'TĐ3' | 'TĐ4' | 'TĐ*' | 'PD';
type Lang   = 'vi' | 'en';
type Dir    = -1 | 1;                                     // đổi chỗ với người đứng trước / đứng sau

/* ---------- tài liệu: đúng những gì được lưu vào file và đi qua Undo ----------
   id là một chữ cái chỉ loại + số: n box trên Sơ đồ, v người trên cây Ngành dọc, g nhóm FC, f Fund Center, r box vai trò, c CIG. */
interface Doc extends Live {
  nodes: Map<string, OrgNode>; rootIds: string[];
  focusId: string | null;                                 // đang xem riêng nhánh này; null = xem tất cả
  vnodes: Map<string, VNode>; vroots: string[];
  fcGroups: FcGroup[]; fcs: Fc[]; roleBoxes: RoleBox[]; cigs: Cig[];
  ruleGrids: GridFamily; vlineGrids: GridFamily; ruleMode: 'flow' | 'vline';
  doc: PageSetup;
  next: { n: number; v: number; g: number; f: number; r: number; c: number };       // số của id sắp cấp, theo loại
}
interface OrgNode extends Live {
  id: string; dept: string; title: string; person: string; t: Level;
  star: boolean;                                          // ★ = CBQLNS
  br: Branch | ''; collapsed: boolean; parent: string | null; children: string[];
  hc: number | null;                                      // định biên tự nhập; null = để trống
  annot: string; desc: string; rowShift: number; hideLv: boolean; stack: boolean;   // chỉ cho trang in, xem core/org.js
}
interface VNode extends Live { id: string; dept: string; title: string; person: string; orgId: string | null; parent: string | null; children: string[] }
interface FcGroup extends Live { id: string; code: string; name: string; cbqlns: string | null; byCig: boolean }
interface Fc extends Live { id: string; code: string; name: string; groupId: string | null }
interface Cig extends Live { id: string; code: string; name: string }
type RoleBox = Live & ({ id: string; kind: 'free'; title: string; person: string } | { id: string; kind: 'node'; nodeId: string });
type FixedBox = { id: string; kind: 'vline' } | { id: string; kind: 'none' };   // "Ngành dọc của CBQLNS", "Không có bước này": có sẵn, không nằm trong tài liệu
// Ô luật: phạm vi -> id box vai trò, hoặc id của hai box có sẵn. self: phạm vi nào bật "CBQLNS cấp dưới tự PD"
type Cell = Live & { [s in Scope]?: string } & { self?: { [s in Scope]?: boolean } };
type Grid = Record<string, Record<string, Cell>>;         // grid[luồng][cột]
type GridFamily = Record<string, Grid>;                   // '' = luật Chung · id CIG = chỉ những ô CIG đó sửa riêng
interface PageSetup extends Live {
  page: 'A4' | 'A3' | 'A2'; orient: 'L' | 'P'; autoH: boolean; font: 'app' | 'arial' | 'times'; scheme: 'classic' | 'pastel'; lang: Lang;
  header: string; logo: string;
  code: { code: string; date: string; author: string; reviewer: string; approver: string };
  notes: { key: string; text: string }[];
  show: { legend: boolean; code: boolean; notes: boolean; hc: boolean; desc: boolean; fit: boolean };
}
// Bản chỉ đọc của một kiểu, tới tận bên trong. D mang kiểu này (core/doc.js): ghi vào nó, hay đưa một phần của nó cho hàm sẽ ghi, là `npm run check`
// báo đỏ. Vế thứ hai cần dấu Live: tự TypeScript vẫn cho đưa một vật chỉ đọc vào chỗ cần vật ghi được. Dấu này chỉ có trong kiểu, dữ liệu không có
type Frozen<T> = T extends Map<infer K, infer E> ? ReadonlyMap<K, Frozen<E>> : T extends object ? { readonly [P in keyof T]: P extends '_live' ? 'yes' | 'no' : Frozen<T[P]> } : T;
interface Live { readonly _live?: 'yes' }

/* ---------- chỗ đứng của box ---------- */
interface ChartLayout {                                   // tab Sơ đồ, px (core/org.js)
  vis: Set<string>; row: Map<string, number>; pos: Map<string, { x: number; y: number }>;
  keys: { r: number; k: number; code: number }[];         // các hàng: cấp r, hàng thứ k của cấp đó
}
interface PageLayout { pos: Map<string, PageBox>; rowBase: Map<string, number>; maxRow: number }                    // trang in, mm (core/page.js)
interface PageBox { x: number; y: number; w: number; h: number; row: number; spineX?: number }

/* ---------- lịch sử (core/history.js, app/store.js) ---------- */
type Change = [key: string, before: string | null, after: string | null];
interface UndoStep { ch?: Change[]; other?: DocCopy }     // một trong hai: phần đã đổi, hoặc cả một tài liệu khác
interface DocCopy { txt: string; file: Session['file']; oldRules: boolean; dirty: boolean; clean: Map<string, string> | null; draft: string | null }

/* ---------- tra luật (core/approval.js) ---------- */
interface ApprovalState {
  nodes: Frozen<Doc['nodes']>; vnodes: Frozen<Doc['vnodes']>; fam: Frozen<GridFamily>;
  cigs: Frozen<Cig[]>; groups: Frozen<FcGroup[]>; fcs: Frozen<Fc[]>; roles: ReadonlyMap<string, Frozen<RoleBox>>;
  branch: Map<string, BranchHit>; sup: Map<string, string | null> | null; rows: Map<string, StepResult[]>;      // ba bộ nhớ đệm
}
interface BranchHit { br: Branch | 'REST'; via: string | null }
interface Signer { kind: 'node' | 'role' | 'vnode'; id: string }
interface StepResult {                                    // từng trường nghĩa là gì: xem resolveStep
  st: 'ok' | 'none' | 'noPd' | 'noRule' | 'noBmo' | 'noVline';
  by?: Signer; src?: string; scope?: Scope | ''; br?: Branch | 'REST'; via?: string | null; self?: string; have?: Scope[];
  fixed?: boolean; vline?: boolean; blank?: boolean;
}
interface RuleIssue {                                     // một mục của bảng Kiểm tra luật: xem ruleIssues
  kind: 'noBmo' | 'noRule' | 'noPd' | 'noVline' | 'fcNoGroup' | 'unstar' | 'same' | 'cigHidden' | 'dupFc' | 'dupGrp' | 'restGain';
  bad?: boolean; blank?: boolean; flow?: Flow; col?: Step; cols?: Step[]; cig?: string; brs?: (Branch | 'REST')[]; by?: Signer;
  groups?: Frozen<FcGroup>[]; fcs?: Frozen<Fc>[]; cigs?: Frozen<Cig>[]; dups?: Frozen<Fc | FcGroup>[][]; cells?: RuleIssue[];
}

/* ---------- dán từ Excel (core/flow.js) ---------- */
interface PasteNote {                                     // một dòng cần người xem lại
  kind: 'impAmbCode' | 'impAmbCb' | 'impNoCb' | 'impAmbFc' | 'impAmbGrp' | 'impTwiceFc' | 'impNoFcCode';
  code?: string; name?: string; n?: number; kept?: string | null; a?: string; b?: string;
}

/* ---------- lớp app (app/state.js, app/ports.js, app/drafts.js) ---------- */
interface View {
  mod: 'landing' | 'flow' | 'doc'; tab: 'org' | 'vline' | 'rules' | 'flow';
  sel: string | null; vsel: string | null; curCig: string;
  flowViewByFc: boolean; checkOpen: boolean; chartHidden: boolean; panelHidden: boolean; dpanelHidden: boolean; inputsHidden: boolean; tblCollapsed: boolean;
  rowDrag: { id: string; shift: number; shown?: boolean } | null;
  anim: { id: string; cls: string } | null;
}
interface Session { file: { name: string; handle: any }; dirty: boolean; oldRules: boolean; draftId: string | null }
type After = () => void;                                  // việc vẽ lại sau một thao tác; không đưa vào thì port.draw() = cả phần đang mở
interface Port {
  draw(): void; status(): void; lang(): void; select(id: string | null, focus?: boolean): void; say(text: string): void; ask(text: string): boolean;
  download(name: string, text: string, type: string): void; copy(text: string): Promise<void>; pickSave(opt: object): Promise<any> | null;
}
interface Draft { id: string; at: number; name: string; old: boolean; mod: View['mod']; tab: View['tab']; boxes: number; fcs: number; txt: string }
interface FlowBlock { key: string; g: Frozen<FcGroup> | null; cig: string; head: string; rows?: [cls: string, text: string][][] }     // một khối của bảng kết quả

// Map hay Set tạo ra mà không ghi nó chứa gì thì TypeScript coi là "gì cũng được", và mọi thứ lấy ra từ đó thoát khỏi phép kiểm. Hai dòng này đổi
// thành "không rõ là gì": chưa ghi thì lấy ra không dùng được
interface MapConstructor { new <K = unknown, E = unknown>(): Map<K, E> }
interface SetConstructor { new <T = unknown>(): Set<T> }

/* ---------- lớp nền ---------- */
type TextKey = keyof (typeof import('./public/js/platform/strings.js'))['STR']['vi'];     // tên một câu trong từ điển: gõ sai tên là `npm run check` báo
interface PdfFont { file: string; style: string; buf: ArrayBuffer; b64: string }
interface Window {                                        // chỉ có ở Chrome / Edge, hoặc sau khi nạp js/vendor
  showSaveFilePicker?(opt: object): Promise<any>; queryLocalFonts?(): Promise<any[]>; jspdf?: any;
}

/* ---------- lớp giao diện ----------
   DOM của TypeScript trả về những kiểu rất chung. Ở đây một ô tìm theo id là ô nhập nào thì mã biết rõ, và e.target luôn là phần tử HTML. */
interface AnyEl extends HTMLElement { value: any; checked: boolean; disabled: boolean; placeholder: string; options: HTMLOptionsCollection }
interface Element { readonly dataset: DOMStringMap; style: CSSStyleDeclaration; title: string; focus(options?: FocusOptions): void }
interface EventTarget { closest?(css: string): HTMLElement; hasAttribute?(name: string): boolean }

interface AppScreen {                                     // một màn hình ghi tên vào ui/nav.js
  draw(opened?: boolean): void; select?(id: string | null, focus?: boolean): void; goTo?(...where: string[]): void;
}
interface KeyedHost extends Element { _kept?: Map<string, { mark: any; el: any }>; _lang?: Lang }                    // xem keyed ở ui/dom.js
interface Row extends HTMLTableRowElement { _sync(): void }                        // dòng của bảng dài: _sync chép lại dữ liệu vào các ô
interface WinTable<T> { set(items: readonly T[]): void; drop(x: T | null): void; row(id: string): Row | null }       // ui/wintable.js
interface ZoomAnim { target: number; ax: number; ay: number; wx: number; wy: number }                                // (ax, ay) trên màn hình = (wx, wy) trên hình
interface Logo { root: SVGElement; ratio: number; url: string; el?: SVGElement }   // ui/logo.js
interface DocFont { css: string; pdf: string; local?: string }                     // platform/fonts.js
interface TextStyle { size: number; weight?: string | null; style?: string | null; anchor?: string; fill?: string; cls?: string; under?: string | null }
interface DescLine { s: string; head: boolean }           // một dòng mô tả chức năng; head = dòng tiêu đề
interface Area { x0: number; x1: number; y0: number; y1: number }
interface PageView {                                      // số đo của lần vẽ trang gần nhất: xem buildDocSvg ở ui/pagedraw.js
  scale: number; tx: number; ty: number; pos: PageLayout['pos']; rowBase: PageLayout['rowBase']; maxRow: number; pageH: number; chartW: number;
  blocks?: Area[]; wide?: boolean; cut?: boolean;
}
interface PageDom {                                       // một trang đã dựng: các lớp từ dưới lên
  svg: SVGElement; bg: SVGElement; chart: SVGElement; lines: SVGElement; arrows: SVGElement; boxes: SVGElement; descs: SVGElement; extra?: SVGElement | null;
  head: { g: SVGElement; top: number; bottom: number; blocks: Area[]; mark?: string; logo?: Logo | null } | null; wraps: Map<string, { k: string; lines: DescLine[] }>;
}
interface RowDrag { id: string; y0: number; top: number; base: number; shift0: number; moved: boolean; dead: boolean }              // ui/pagedrag.js
interface IssueView { text: string; chips: { label: string; go: () => void }[]; act: { label: string; go: () => void } | null }     // ui/result.js
