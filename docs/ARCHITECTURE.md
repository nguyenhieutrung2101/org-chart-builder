# Kiến trúc Org Builder (một trang)

App tĩnh, không build step: `public/index.html` (markup) + `public/css/app.css` + `public/js/01…12-*.js` là các
classic script dùng chung một state global, nạp theo thứ tự số. Không framework, không bundler; mở file là chạy.

## Dòng dữ liệu

```
người dùng bấm / gõ
        │
        ▼
mutate(key, fn, after)          ← CỬA DUY NHẤT cho mọi thay đổi dữ liệu — một TRANSACTION (03-state.js)
   ├─ JSON "trước"              ← chụp document trước khi đụng
   ├─ fn()                      ← thay đổi state: nodes / fcGroups / fcs / roleBoxes / ruleGrids / vnodes / cigs / doc
   ├─ checkInvariants()         ← cổng commit: fn ném lỗi hoặc để dữ liệu vi phạm bất biến -> khôi phục JSON "trước", toast, ném lỗi tiếp
   ├─ COMMIT                    ← chỉ khi thành công và có thay đổi thật: đẩy snapshot vào history (gộp khi gõ liên tục cùng một ô, ngừng quá 3 giây là bước mới),
   │                              dirty = true, mọi tab đánh dấu "cũ". Không đổi gì -> không ghi gì (một cú bấm vô tác dụng không thành bước Undo)
   └─ after()                   ← vẽ lại SAU commit: mặc định renderAll(); đang gõ thì refreshView() hoặc hàm vá nhẹ hơn
        │
        ▼
renderAll()                     ← chỉ vẽ MODULE / TAB ĐANG MỞ (05-org-render.js)
   ├─ MOD === 'doc'  → renderDocAll()
   └─ MOD === 'flow' → renderTab(curTab)     tab khác vẽ khi mở nhờ cờ staleTabs (showTab)
```

Quy tắc bất di bất dịch:

1. **Không nơi nào sửa state ngoài `mutate`.** Nhờ vậy undo, cờ dirty (cảnh báo đóng tab) và vẽ lại luôn đi cùng nhau;
   lỗi "Save rồi gõ tiếp đúng ô cũ không được cảnh báo" không thể tái diễn. Một batch dán Excel lỗi giữa chừng không để lại nửa
   dữ liệu: document được khôi phục, còn history/dirty chưa hề bị đụng vì chỉ ghi sau khi thành công (stack đầy 60 cũng không mất mốc cũ nhất).
   Kéo box đổi hàng là một **gesture**: trong lúc kéo chỉ đổi vị trí xem trước trong view-state (`docRowDrag.shift`, `rowShiftOf`)
   và vẽ lại, document không đổi; thả chuột mới gọi đúng một `mutate` (một bước Undo, dirty); thả về chỗ cũ không ghi gì; `pointercancel` bỏ xem trước.
1b. **Getter chỉ đọc, renderer không được đổi document.** Đọc ô luật bằng `ruleCell()` / `ownCell()`; muốn sửa thì qua `editCell()`
   bên trong mutate. Test "render không đổi document" chạy renderer thật trên DOM giả.
2. **Tab ẩn không được vẽ.** Thao tác ở sơ đồ với 2.000 FC không dựng lại bảng FC hay bảng luồng duyệt đang ẩn.
   Test hoặc code nào cần DOM của một tab phải `showTab()` trước.
3. **Chỉ animation một lần** đi qua `animNextBox`/`takeAnim`: render lại vì gõ phím không nháy lại.
4. **View-state không vào snapshot**: `sel`, `vsel`, `curCig`, `curTab`, `MOD`, zoom, `checkOpen`, `oldRules`. Chúng không nằm trong `serializeAll()`.
   Undo và rollback đi qua `restore()`, giữ nguyên box / node / CIG đang chọn nếu còn tồn tại, và `focusMark()` đặt con trỏ lại đúng ô đang gõ.
   Mở file khác thì `applyState()` xoá cả ba. Ctrl+Z trong ô không thuộc tài liệu (`textarea` dán, `[data-own-undo]`) để trình duyệt tự xử lý.

## Ai được sửa gì

| Vùng state | File khai báo | Mutation qua |
|---|---|---|
| `nodes`, `rootIds`, `focusId` (cây tổ chức) | 03-state | 04-model (`addRoot/addChild/addSib/delNode/setT/toggleStar/setBranch/moveSib/toggleCollapse/setFocus/clearFocus/setHc`), panel 05 / 11 (gõ 3 trường) |
| `vnodes`, `vroots` (ngành dọc) | 03-state | 07-vline (`vAddRoot/vAdd/vAddSib/vMove/vDel/vImport`) |
| `fcGroups`, `fcs` | 03-state | 08-flow (`addGroup/delGroup/addFc/delFc`, handler ô bảng, `mergeGroupRows/mergeFcRows` khi dán) |
| `roleBoxes`, `ruleGrids`, `vlineGrids`, `ruleMode`, `cigs` | 03-state | 09-rules (`dropRole/cycleScope/removeAssign/setSelfPd` đều qua `editCell`; `followCommon/followCommonAll`, `addFreeRole/addNodeRole/deleteRole`, `setRuleMode`, `addCig/delCig`) |
| `doc` (lớp trình bày) | 03-state | 11-doc (`docSet`, panel Box/Trang, `setRowShift`, kéo đổi hàng) |

## Nạp / lưu

`serializeAll()` → JSON schema `v: SCHEMA_V`. `applyState(d)` là bộ validate duy nhất: cấu trúc, ID hợp lệ và **duy nhất theo từng loại**
(trùng → ném lỗi, file bị từ chối, dữ liệu hiện tại giữ nguyên), ID thiếu được cấp mới không đụng ID có sẵn, cấp con ≥ cấp cha,
tham chiếu hỏng bị bỏ và **đếm** để `loadJSON` báo; một box ★ đứng ở hai tuyến ngành dọc thì file bị từ chối kèm tên hai cấp trên
(không chọn thay người dùng). Undo dùng chính `applyState` với snapshot của `serializeAll()`.
`saveJSON()`: có `showSaveFilePicker` (Chrome / Edge) thì chỉ xoá cờ `dirty` khi file đã ghi xong **và** tài liệu không đổi trong lúc ghi; huỷ hộp hoặc ghi lỗi
thì vẫn là chưa lưu; không có API thì tải file như cũ. `docFile` nhớ tên và thư mục cho lần lưu sau. `loadJSON()` mở đè lên tài liệu chưa lưu thì giữ tài liệu cũ
làm bước Undo cuối cùng (`openedOver`).
Bất biến dữ liệu được mô tả bằng code trong `checkInvariants()`; test gọi nó sau mỗi thao tác.

## Luật duyệt và cách tra

Một bộ luật (`ruleGrids` cho chế độ Luồng, `vlineGrids` cho Ngành dọc) là `{ '': bảng Chung, <id CIG>: các ô CIG đã sửa riêng }`. Một ô là
`{ ALL:'r1' }` hoặc `{ VH:'r1', REST:'r2', self:{ VH:true } }`: phạm vi trỏ tới box vai trò; `self` là tick "Cấp dưới tự PD" của đúng phạm vi đó. Hai id cố định:
`VLINE` (ngành dọc của CBQLNS) và `NONE` (không có bước này). Dạng chuẩn: không hàng rỗng, không ô rỗng, "Tất cả" đứng một mình; ngoại lệ duy nhất là ô `{}` của một
CIG, nghĩa là người duyệt riêng ở đó đã bị xoá, để hiện ra là thiếu chứ không âm thầm quay về Chung.

`08a-approval.js` là phần thuần: `approvalState()` gom con trỏ dữ liệu và bộ nhớ đệm cho **một** lượt vẽ, `resolveStep()` trả lời "ai ký bước này và vì sao" bằng dữ liệu
có cấu trúc (`st`, `by`, `src`, `scope`, `br`, `via`…), không phải chữ. Bảng kết quả, bản copy, lời giải thích khi rê chuột và Kiểm tra luật (`ruleIssues`) đều đọc cùng
kết quả đó nên không thể nói khác nhau. Chữ hiển thị nằm ở `stepText()` / `whyText()` trong 08-flow.

Thứ tự tra: bước cố định → ô riêng của CIG, không có thì ô Chung → "Tất cả" → đúng nhánh của CBQLNS (box mang cờ nhánh gần nhất phía trên) → "Còn lại" → báo thiếu.

File trước v12 được đổi sang dạng này trong `applyState()`: tick `pdBelow` của box vai trò thành `self` ở mọi ô dùng box đó; bản chép cả bảng của mỗi CIG thu về các ô
khác Chung (`diffGrid`), ô CIG đã bỏ thành `NONE`. Người duyệt không đổi, trừ chỗ "Còn lại" giờ nhận thêm nhánh chưa có tên trong ô: `restGains()` liệt kê các ô đó.

## Dán / copy Excel

`parsePaste` (thuần, hiểu ô trong ngoặc kép như Excel: `""`, tab và xuống dòng bên trong ngoặc, CRLF; ngoặc chưa đóng -> báo dòng, không nhập;
bỏ dấu nháy chống công thức mà `q()` thêm, kể cả sau khoảng trắng)
→ `mergeGroupRows` / `mergeFcRows` (thuần, chỉ đụng state, index bằng `Map`) → vỏ DOM `importGrpPaste` / `importPaste` → `finishPaste`.
Mã là danh tính: mã FC / mã nhóm đã có thì cập nhật dòng cũ, ô trống giữ giá trị cũ; mã nhóm lạ là nhóm mới, không rơi vào nhóm khác trùng tên, trừ khi đó là nhóm
duy nhất cùng tên và **chưa có mã** (`adoptCode`). Tên chỉ dùng để khớp khi **duy nhất**. `normKey` bỏ khác biệt hoa thường, dấu tách rời (NFD), dấu cách cứng, ký tự vô hình. Dòng không khớp: dòng mới để trống, dòng cập nhật giữ người cũ, và
ghi chú nói đúng điều đã xảy ra; danh sách đầy đủ hiện trong hộp dán (toast chỉ tóm tắt). Header chỉ nhận khi ô đầu khớp trọn một nhãn
thật ("Mã FCG", "FCG code", "Mã", "Code"…) và kết quả đoán hiện ở checkbox "Dòng đầu là tiêu đề" cạnh hộp dán; người dùng sửa checkbox
thì lựa chọn đó thắng (`parsePaste(txt, header)`). "ID", "FC", "FCG" là mã hợp lệ nên không bao giờ tự đoán là header.
`groupsTsv` / `fcsTsv` xuất cùng cột với định dạng dán (FC có thêm cột mã nhóm) nên copy ở app rồi dán lại ra đúng dữ liệu gốc.

## Bảng luồng duyệt lớn

`renderFlowResult` lọc **dữ liệu** theo ô tìm kiếm trước khi dựng DOM và chỉ dựng tối đa `RES_ROW_CAP` dòng (xem theo FC × tách CIG với
2.000 FC là 30.000 dòng); vượt thì có dòng nhắc lọc. Mỗi nhóm × CIG × luồng chỉ tra một lần (`resolveRow` nhớ trong `approvalState()`), mọi FC cùng nhóm dùng chung. `flowTsv` (nút Copy) xuất toàn bộ, không phụ thuộc màn hình.

## Trang in, PDF và Ctrl+P

- Trang là một SVG tính bằng mm, dựng bởi `buildDocSvg()` cho cả màn hình lẫn PDF. Chữ được đo bằng canvas nên phải đo **đúng font sẽ hiện**: trước khi dựng bản
  PDF, `registerPdfFaces()` đăng ký file font sắp nhúng với trình duyệt dưới bí danh dùng trong svg (`DocSans` / `DocSerif`). Thiếu bước này trình duyệt đo bằng
  font thay thế hẹp hơn và mọi chỗ ngắt dòng, căn giữa trong PDF đều sai.
- Nhãn in trên trang lấy bằng `docT()` theo `doc.lang` (của tài liệu), không theo `LANG` (của người đang mở).
- Cỡ chữ trên giấy: `printedPt()` đổi tỉ lệ co của sơ đồ ra pt; `docIssue()` quyết định có nhắc hay không (dưới `MIN_PRINT_PT`, hoặc sơ đồ vượt khỏi trang) và gợi ý cách sửa theo chiều đang thiếu chỗ.
- In: `setPrintPage()` chạy trước mỗi lần in (nút In, Ctrl+P, menu trình duyệt), đặt `@page` theo module và tỉ lệ thu `--pz` / `--pvz` / `--ptz`; CSS `@media print` chọn
  phần được in theo `<html data-mod data-tab>` do `showModule` / `showTab` đặt.

## Logo SVG dán vào và CSP

Logo người dùng dán vào là mã lạ. Trên trang nó chỉ là một **ảnh**: `<image href="data:image/svg+xml,…">`. Ở chế độ ảnh, trình duyệt không chạy script / sự kiện, không
tải gì từ ngoài, không cho phần tử bên trong chạm vào trang; bù lại CSS, gradient, mask của logo hiện đúng như bản gốc. Không cần danh sách cho phép viết tay.
Riêng PDF: svg2pdf tự đọc lại SVG và không hiểu hết CSS, nên `flattenLogo()` nhờ bộ phân tích CSS của trình duyệt đọc `<style>` / `style=""`, ghi thành thuộc tính theo đúng
thứ tự ưu tiên, và bỏ script, sự kiện, `foreignObject`, animation, mọi tham chiếu ra ngoài file.

Lớp thứ hai là `public/_headers` (Cloudflare gửi khi deploy): Content-Security-Policy chỉ cho chạy script của chính app và không cho nối ra ngoài. Vì vậy **không viết
script inline, `onclick="…"` hay `eval`** trong markup: chúng sẽ bị chặn. Server của bộ test gửi đúng các header này.

## Module và thứ tự nạp

| File | Vai trò |
|---|---|
| 01-consts | hằng số hình học, `SCHEMA_V`, `APP_VER` |
| 02-i18n | từ điển vi/en, `t/tf`, `$`, `msg` (toast), `replay`, `debounce` |
| 03-state | state global, `serializeAll`, **`mutate`** (transaction: snapshot → fn → bất biến → commit history/dirty), `staleTabs`, `undo`, `checkInvariants`, lớp `doc` |
| 04-model | thao tác cây, `select`, `visibleSet`, `layout` (thuần) |
| 05-org-render | canvas, panel, bảng phân cấp, **`renderTab` / `renderAll` / `refreshView`** |
| 06-export | TSV (`q` chặn formula injection), `saveJSON`, **`applyState`**, `loadJSON`, .drawio |
| 07-vline | tab Ngành dọc |
| 08-flow | bảng nhóm/FC, dán/copy Excel, bảng kết quả (`flowBlocks`, `stepText`, `whyText`), danh sách Kiểm tra luật |
| 08a-approval | **bộ tra luật thuần**: `approvalState`, `resolveStep`, `ruleIssues`, `missingByCell`, `restGains` |
| 09-rules | ma trận luật, palette box vai trò, CIG |
| 10-zoom | zoom + minimap tab Sơ đồ |
| 11-doc | module Trình bày sơ đồ (SVG mm, PDF) |
| 12-wiring | landing, popup, tab, module, `setPrintPage`, mọi handler nút, init |

## Kiểm thử ba tầng

1. **Node, không trình duyệt** (`tests/logic.test.mjs` qua `tests/_node.mjs`): nạp 01…11 vào một `vm` context với DOM giả,
   thay lớp vẽ bằng hàm rỗng theo danh sách tường minh (`loadApp({ realRender:true })` giữ renderer thật cho test "render không đổi
   document"). Test mốc Save/undo, transaction rollback ở history 0/59/60 (so nội dung stack), `applyState`, dán Excel, layout, bộ tra luật, nâng cấp 160 file v11 ngẫu nhiên và **fuzz 5 seed × 2.000 thao tác** (`tests/_fuzz.mjs`, mỗi seed một worker):
   sau mỗi bước `checkInvariants()` rỗng, undo về đúng trạng thái trước (nhận ra snapshot mới qua đỉnh stack, kể cả khi stack đầy 60),
   serialize → apply → serialize idempotent. Chạy trong vài giây.
2. **Playwright, hành vi UI** (`cleanup`, `review1`, `review2`, `review5`, `rules`, `doc`, `landing`): những gì cần DOM thật. `review5` đo từng dòng chữ trong svg đem đi tạo PDF
   bằng chính font được nhúng, in thử từng tab, so logo đã làm phẳng với bản gốc theo điểm ảnh, và thử mã lạ dưới CSP thật.
3. **Playwright, chất lượng** (`tests/quality.test.mjs`): mốc Save qua UI thật, **ngưỡng hiệu năng** (2.000 FC: thao tác ở sơ đồ
   không dựng lại bảng ẩn, dưới 150 ms), dán mơ hồ qua UI, mở file JSON trùng ID / tham chiếu hỏng qua ô chọn file.

`npm test` chạy tất cả; `node tests/run.mjs logic` chạy riêng tầng Node. CI (`.github/workflows/test.yml`) chạy `npm run check`,
tầng Node rồi toàn bộ Playwright trên mỗi PR và mỗi push lên main; `package-lock.json` khoá phiên bản Playwright.
