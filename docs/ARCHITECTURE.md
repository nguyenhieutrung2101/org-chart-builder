# Kiến trúc Org Builder

App tĩnh, không build step: `public/index.html` (markup), `public/css/app.css` và các ES module trong `public/js/`, chia làm bốn lớp. Không framework, không bundler:
trình duyệt chạy đúng những file nằm trong repo. Thêm `public/sw.js`, chạy riêng ngoài trang, để app mở được khi mất mạng.

File này nói các phần ghép với nhau thế nào và vì sao. Danh sách từng file, từng hàm nằm ở [FUNCTIONS.md](FUNCTIONS.md).

## Bốn lớp

| Lớp | Giữ gì | Được import |
|---|---|---|
| `ui/` | Màn hình: đọc dữ liệu, gọi thao tác của `app/`, vẽ lại chỗ đã đổi | `app/`, `platform/`, `core/` |
| `app/` | Thao tác của người dùng: `mutate()`, Undo / Redo, bản nháp, mở và lưu file. Đổi dữ liệu thành chữ cho người đọc | `platform/`, `core/` |
| `platform/` | Những gì trình duyệt cho: font, PDF, IndexedDB, clipboard, tải file. Và hai bộ từ điển. Không biết gì về sơ đồ hay luật duyệt | chính nó |
| `core/` | Dữ liệu và phép tính thuần: tài liệu đang mở, cây, bộ tra luật, dán Excel, bố cục trang in, đọc file cũ | chính nó |

**Lớp trên gọi lớp dưới, không có chiều ngược lại.** Nhờ vậy `core/` và `app/` chạy thẳng trong Node để test, và sửa một màn hình thì không đụng được tới dữ liệu hay luật duyệt.

Có lúc `app/` cần tới màn hình: vẽ lại sau một thay đổi, hiện thông báo, hỏi xác nhận, tải file. Nó không import `ui/` mà gọi qua `port` (`app/ports.js`). `main.js` cắm hàm
thật vào `port` lúc khởi động, test thì cắm hàm ghi lại.

Các màn hình cũng không import vòng quanh nhau. Mỗi màn hình tự ghi tên vào `ui/nav.js` bằng `addScreen()`, và muốn sang chỗ khác thì gọi `goTo()` / `select()` ở đó.

### Ai canh các luật này

`npm run check` (dưới một giây, CI chạy ở mọi PR) gồm hai phần:

- **`tests/layers.test.mjs`** đọc thẳng mã nguồn và báo đỏ khi: một lớp import ngược lên trên; import vòng; `core/` hay `app/` đụng tới trình duyệt (`document`, `localStorage`…);
  màn hình lấy `W` hoặc một hàm ghi tài liệu; tên nào export ra mà không ai dùng; module nào làm gì đó ngay lúc được import; module nào thiếu trong `index.html` hoặc `sw.js`.
  Bộ này tự thử mình: nó cố ý làm sai từng luật trên bản đọc trong bộ nhớ, và đúng luật đó phải lên tiếng.
- **`tsc`** so kiểu dữ liệu, xem mục Kiểm tra kiểu.

## Dữ liệu nằm ở đâu

| Tên | File | Là gì | Ai sửa |
|---|---|---|---|
| `W`, `D` | `core/doc.js` | **Tài liệu đang mở**: đúng những gì được lưu vào file và đi qua Undo, và chỉ những thứ đó. Hai tay nắm của cùng một vật: `W` để ghi, `D` chỉ để đọc | Chỉ các lệnh trong `core/`, gọi bên trong `mutate()` |
| `V` | `app/state.js` | Người dùng đang đứng ở đâu: module, tab, box / người / CIG đang chọn, phần đang ẩn, box đang kéo | `app/` và `ui/`. Không lưu vào file, không vào lịch sử |
| `session` | `app/state.js` | Đi kèm tài liệu mà không nằm trong nó: tên file, đã lưu chưa, id bản nháp | `app/`; màn hình chỉ tắt lời nhắc `oldRules` khi người dùng bấm đã xem |
| `undoStack`, `redoStack`, `H` | `app/store.js` | Lịch sử | Chỉ file đó |

Mỗi phần của tài liệu có một cột dọc qua các lớp:

| Phần của tài liệu | Lệnh, ghi vào `W` | Thao tác, bọc trong `mutate()` | Màn hình |
|---|---|---|---|
| `nodes`, `rootIds`, `focusId`: cây tổ chức | `core/org.js` | `app/org.js` | `ui/org.js`, `ui/zoom.js` và trang in |
| `vnodes`, `vroots`: ngành dọc | `core/vline.js` | `app/vline.js` | `ui/vline.js` |
| `fcGroups`, `fcs`: nhóm FC, Fund Center | `core/flow.js` | `app/flow.js` | `ui/flow.js` |
| `roleBoxes`, `ruleGrids`, `vlineGrids`, `ruleMode`, `cigs`: luật duyệt | `core/rules.js` | `app/rules.js` | `ui/rules.js` |
| `doc`: thiết lập trang in | `core/page.js` | `app/page.js` | `ui/page.js`, `ui/pagepanel.js`, `ui/pagedrag.js` |

Bảng luồng duyệt không phải dữ liệu mà là kết quả tính: `core/approval.js` tra luật, `app/text.js` đổi ra chữ, `ui/result.js` vẽ.

## Dòng dữ liệu

```
người dùng bấm / gõ
        │
        ▼
ui/…  gọi một thao tác: addRoot(), editFc(), dropRole()…
        │
        ▼
app/…  hỏi lại khi cần, rồi gọi
        │
        ▼
mutate(key, fn, after)          ← CỬA DUY NHẤT cho mọi thay đổi dữ liệu — một TRANSACTION (app/store.js)
   ├─ bảng "trước"              ← docMap(): cả tài liệu dưới dạng khoá -> chuỗi JSON (dùng lại bảng của lần đổi gần nhất, không chụp lại)
   ├─ fn()                      ← các lệnh của core/ ghi vào W
   ├─ checkInvariants()         ← cổng commit: fn ném lỗi hoặc để dữ liệu vi phạm bất biến -> dựng lại từ bảng "trước", toast, ném lỗi tiếp
   ├─ COMMIT                    ← chỉ khi thành công và có thay đổi thật: docDiff ra [khoá, trước, sau], đó là một bước lịch sử (gộp khi gõ liên tục cùng một ô,
   │                              ngừng quá 3 giây là bước mới); dirty; docChanged(): mọi tab thành "cũ", hẹn ghi nháp, vẽ lại các nút trên thanh đầu
   └─ after()                   ← vẽ lại SAU commit: mặc định port.draw(), tức renderAll(); đang gõ thì là hàm chỉ vá đúng chỗ
        │
        ▼
renderAll()                     ← chỉ vẽ MODULE / TAB ĐANG MỞ (ui/nav.js); tab khác vẽ khi mở, nhờ cờ staleTabs
        │
        ▼
keyed() / winTable()            ← hàm vẽ nói toàn bộ thứ phải có trên màn hình; hai hàm này chỉ dựng lại phần khác lần trước (ui/dom.js, ui/wintable.js)
```

Quy tắc bất di bất dịch:

1. **Không nơi nào sửa tài liệu ngoài `mutate`.** Nhờ vậy undo, cờ dirty (cảnh báo đóng tab) và vẽ lại luôn đi cùng nhau;
   lỗi "Save rồi gõ tiếp đúng ô cũ không được cảnh báo" không thể tái diễn. Một batch dán Excel lỗi giữa chừng không để lại nửa
   dữ liệu: document được khôi phục, còn history/dirty chưa hề bị đụng vì chỉ ghi sau khi thành công (lịch sử đầy 200 bước cũng không mất bước cũ nhất).
   Kéo box đổi hàng là một **gesture**: trong lúc kéo chỉ đổi vị trí xem trước (`V.rowDrag`) và vẽ lại, document không đổi; thả chuột mới gọi đúng một `mutate`
   (một bước Undo, dirty); thả về chỗ cũ không ghi gì; `pointercancel` bỏ xem trước. Ngoại lệ duy nhất có tên là `offRecord()`: app tự đổi ngôn ngữ nhãn in của một
   tài liệu còn trắng theo ngôn ngữ của người mở, việc đó không phải người dùng sửa nên không thành bước Undo.
2. **Màn hình chỉ đọc.** Nó đọc `D` và `V`, muốn sửa thì gọi một thao tác của `app/`. Ghi vào `D` là lỗi kiểu, lấy một hàm ghi của `core/` là lỗi lớp, cả hai đều chặn PR.
3. **Tab ẩn không được vẽ.** Thao tác ở sơ đồ với 2.000 FC không dựng lại bảng FC hay bảng luồng duyệt đang ẩn.
   Test hoặc code nào cần DOM của một tab phải `showTab()` trước.
4. **Chỉ animation một lần** đi qua `animNextBox`/`takeAnim`: render lại vì gõ phím không nháy lại.
5. **`V` và zoom không vào lịch sử.** Undo, Redo và rollback giữ nguyên box / node / CIG đang chọn nếu còn tồn tại (`keepView()`), và `focusMark()` đặt con trỏ lại đúng ô
   đang gõ. Mở file khác thì `applyState()` xoá cả ba. Ctrl+Z trong ô không thuộc tài liệu (`[data-own-undo]`: ô dán Excel, ô lọc) để trình duyệt tự xử lý.

## Undo, Redo và cờ "chưa lưu"

Một bước lịch sử chỉ giữ phần đã đổi: danh sách `[khoá, trước, sau]`. Lùi là `docPatch(ch, -1)`, tiến là `docPatch(ch, 1)`; phần không có trong danh sách giữ nguyên
đối tượng, nên sau Undo chỉ đúng box / dòng đó vẽ lại. Mở file khác khi chưa lưu là một bước loại khác, `{ other }`, giữ nguyên cả tài liệu cũ kèm tên file, bản nháp và cờ chưa lưu.
`H.cleanMap` là bảng của bản đã lưu, nên lùi về đúng bản đó thì hết "chưa lưu". Khi bước vừa lùi nằm ở tab khác, `elsewhere()` cho toast nói rõ ở đâu.

## Vẽ lại đúng phần đã đổi

- `keyed(host, keys, mark, make)`: các con của `host` giữ theo khoá. `mark(k)` là chuỗi gồm **mọi thứ** quyết định nét vẽ của phần tử đó; như lần trước thì dùng lại nguyên
  phần tử, khác thì dựng cái mới. Dùng cho box / đường nối / minimap ở tab Sơ đồ, mọi lớp của trang in, và từng khối của bảng kết quả. **Thêm một thứ vào hàm dựng
  (`nodeEl`…) thì thêm nó vào dấu tương ứng** (`nodeMark`…), nếu không màn hình sẽ giữ hình cũ; `tests/redraw.test.mjs` so màn hình được vá với màn hình vẽ
  lại từ đầu sau từng thao tác ngẫu nhiên nên quên là đỏ.
- `winTable(tbId, …)`: hai bảng nhập (Nhóm FC, Fund Center) dài hơn `WIN.min` = 200 dòng thì chỉ dựng những dòng đang nhìn thấy cộng `WIN.spare` = 16 dòng mỗi phía; phần còn lại là
  hàng trống đúng chiều cao. Dòng đang có con trỏ luôn được giữ dù cuộn đi xa. Bảng kết quả không làm vậy (để in và Ctrl+F đủ), chỉ chặn ở `RES_ROW_CAP`.
- PDF không dùng lại gì từ màn hình: `buildDocSvg(true)` dựng trang mới hoàn toàn.

## Kiểm tra kiểu

Mã nguồn là JavaScript thường. TypeScript chỉ đọc để so kiểu, không dịch ra file nào, và chỉ cần cho người sửa code: trình duyệt không tải thêm gì.

- Hình dạng của dữ liệu khai ở `types.d.ts`; từng hàm khai bằng chú thích `@param` / `@returns` ngay trên nó. Đổi hình dạng thì đổi ở `types.d.ts` trước rồi chạy
  `npm run check`, nó chỉ ra mọi chỗ phải sửa theo.
- `Frozen<T>` là bản chỉ đọc tới tận bên trong. `D` mang kiểu này, nên ghi vào nó, hay đưa một phần của nó cho hàm sẽ ghi, đều là lỗi. `tests/readonly.js` là những dòng cố ý
  sai: ngày nào phép kiểm thôi bắt được dòng nào thì chính dòng đó báo đỏ.
- `t('…')` chỉ nhận khoá có trong từ điển. Luồng, cột, phạm vi, cấp, loại nhánh cũng là danh sách đóng, gõ sai một chữ là đỏ.
- `Map` / `Set` tạo ra thì phải ghi nó chứa gì, nếu không thì lấy ra không dùng được.
- `strictNullChecks` đang tắt: app tra `D.nodes.get(id)` bằng những id chắc chắn có, bật lên thì gần 500 chỗ phải ghi thêm "chắc chắn có". Vì vậy phép kiểm **không** bắt lỗi quên trường hợp `null`.

## Khởi động

`index.html` nạp `js/boot.js` rồi `js/main.js`. Danh sách `<link rel="modulepreload">` để trình duyệt tải mọi module cùng lúc thay vì lần theo từng `import`. Không module nào
làm gì lúc được nạp; `main.js` đặt một tài liệu trắng, cắm `port`, gọi `init…()` của từng màn hình rồi mở đúng module theo địa chỉ. Trước lúc đó `app.css` che cả trang
(`html:not([data-mod])`) để không ai thấy phần dựng sẵn còn chưa đúng chỗ, đúng ngôn ngữ.

`boot.js` là script thường vì nó phải chạy được cả khi module không chạy: mở thẳng file từ ổ đĩa (trình duyệt không nạp module qua `file://`), tải thiếu file, trình duyệt quá cũ.
Những lúc đó nó nói rõ chuyện gì và phải làm gì, thay vì để trang trắng.

## Nạp / lưu

`serializeAll()` → JSON schema `v: SCHEMA_V`. `readDoc(d)` (`core/file.js`) là bộ validate duy nhất: cấu trúc, ID hợp lệ và **duy nhất theo từng loại**
(trùng → ném `DataError`, file bị từ chối, dữ liệu hiện tại giữ nguyên), ID thiếu được cấp mới không đụng ID có sẵn, cấp con ≥ cấp cha,
tham chiếu hỏng bị bỏ và **đếm** để `loadJSON` báo; một box ★ đứng ở hai tuyến ngành dọc thì file bị từ chối kèm tên hai cấp trên
(không chọn thay người dùng). Nó dựng một tài liệu mới chứ không đụng tài liệu đang mở; `applyState()` chỉ thay khi nó đọc xong. File, bản nháp và tài liệu cũ quay về bằng Ctrl+Z đều đi đường này.
`saveJSON()`: có `showSaveFilePicker` (Chrome / Edge) thì chỉ xoá cờ `dirty` khi file đã ghi xong **và** tài liệu không đổi trong lúc ghi; huỷ hộp hoặc ghi lỗi
thì vẫn là chưa lưu; không có API thì tải file như cũ. `session.file` nhớ tên và thư mục cho lần lưu sau. `loadJSON()` mở đè lên tài liệu chưa lưu thì `docOpened()` giữ
tài liệu cũ làm một bước Undo, các bước trước đó của nó cũng còn nguyên.
Bất biến dữ liệu được mô tả bằng code trong `checkInvariants()` (`core/check.js`); test gọi nó sau mỗi thao tác.

## Bản nháp

Thay đổi chưa lưu vào file được chép vào IndexedDB của trình duyệt (`app/drafts.js`, `platform/draftdb.js`), chậm nhất một giây sau khi sửa và ngay khi tab bị ẩn hoặc sắp đóng. Dữ liệu chỉ
nằm trên máy người dùng. Lưu file xong hoặc lùi về đúng bản đã lưu thì nháp bị xoá. Mỗi tài liệu ở mỗi tab có một bản riêng; một khoá Web Locks mang tên bản nháp được giữ chừng nào
tab còn mở, nên lần mở app sau chỉ hỏi những bản bị bỏ lại. Trình duyệt không cho ghi thì app nói một lần rồi chạy như không có tính năng này.

## Chạy khi mất mạng

`public/sw.js` là service worker, đăng ký ở cuối `main.js`. Có mạng thì mọi file vẫn lấy từ máy chủ, nên bản mới có hiệu lực ngay lần mở kế tiếp. Mất mạng, máy chủ lỗi, hoặc
trang chính chờ quá 4 giây thì dùng bộ đã lưu trên máy (63 file, khoảng 4 MB, gồm cả font và thư viện PDF; không có dữ liệu người dùng).

- Bộ đã lưu luôn trọn vẹn và cùng một bản: tải đủ mọi file rồi mới thay. Mỗi lần mở app, nó so dấu ETag với máy chủ và chỉ tải lại khi có file khác.
- Một trang không trộn hai bản: mở bằng bộ đã lưu thì mọi file js đều từ bộ đó; đang tải từ máy chủ mà đứt giữa chừng thì cả trang mở lại bằng bộ đã lưu. Không thể
  trả lời thay cho một module bằng đoạn mã khác, vì nơi import nó đòi đúng những tên nó export. Nên `sw.js` để module đó hỏng và nhắn `reload`, còn `boot.js` nghe và mở lại trang.
- Muốn gỡ hẳn: deploy một `sw.js` hai dòng tự huỷ đăng ký, ghi sẵn ở đầu file. Xoá file `sw.js` thôi thì bản cũ vẫn còn trên máy người dùng.

## Luật duyệt và cách tra

Một bộ luật (`ruleGrids` cho chế độ Luồng, `vlineGrids` cho Ngành dọc) là `{ '': bảng Chung, <id CIG>: các ô CIG đã sửa riêng }`. Một ô là
`{ ALL:'r1' }` hoặc `{ VH:'r1', REST:'r2', self:{ VH:true } }`: phạm vi trỏ tới box vai trò; `self` là tick "Cấp dưới tự PD" của đúng phạm vi đó. Hai id cố định:
`VLINE` (ngành dọc của CBQLNS) và `NONE` (không có bước này). Dạng chuẩn: không hàng rỗng, không ô rỗng, "Tất cả" đứng một mình; ngoại lệ duy nhất là ô `{}` của một
CIG, nghĩa là người duyệt riêng ở đó đã bị xoá, để hiện ra là thiếu chứ không âm thầm quay về Chung.

`core/approval.js`: `approvalState()` gom con trỏ dữ liệu và bộ nhớ đệm cho **một** lượt vẽ, `resolveStep()` trả lời "ai ký bước này và vì sao" bằng dữ liệu
có cấu trúc (`st`, `by`, `src`, `scope`, `br`, `via`…), không phải chữ. Bảng kết quả, bản copy, lời giải thích khi rê chuột và Kiểm tra luật (`ruleIssues`) đều đọc cùng
kết quả đó nên không thể nói khác nhau. Chữ hiển thị nằm ở `stepText()` / `whyText()` trong `app/text.js`.

Thứ tự tra: bước cố định → ô riêng của CIG, không có thì ô Chung → "Tất cả" → đúng nhánh của CBQLNS (box mang cờ nhánh gần nhất phía trên) → "Còn lại" → báo thiếu.

File trước v12 được đổi sang dạng này trong `readDoc()`: tick `pdBelow` của box vai trò thành `self` ở mọi ô dùng box đó; bản chép cả bảng của mỗi CIG thu về các ô
khác Chung (`diffGrid`), ô CIG đã bỏ thành `NONE`. Người duyệt không đổi, trừ chỗ "Còn lại" giờ nhận thêm nhánh chưa có tên trong ô: `restGains()` liệt kê các ô đó.

## Dán / copy Excel

`parsePaste` (`core/excel.js`, hiểu ô trong ngoặc kép như Excel: `""`, tab và xuống dòng bên trong ngoặc, CRLF; ngoặc chưa đóng -> báo dòng, không nhập;
bỏ dấu nháy chống công thức mà `q()` thêm, kể cả sau khoảng trắng) → `mergeGroupRows` / `mergeFcRows` (`core/flow.js`, index bằng `Map`) → `importGrpPaste` / `importPaste` (`app/flow.js`).
Phần gộp trả về **dữ liệu** về từng dòng cần xem lại, không phải câu chữ; `noteText()` đổi nó thành câu, hộp dán hiện đủ danh sách còn toast chỉ tóm tắt.
Mã là danh tính: mã FC / mã nhóm đã có thì cập nhật dòng cũ, ô trống giữ giá trị cũ; mã nhóm lạ là nhóm mới, không rơi vào nhóm khác trùng tên, trừ khi đó là nhóm
duy nhất cùng tên và **chưa có mã** (`adoptCode`). Tên chỉ dùng để khớp khi **duy nhất**. `normKey` bỏ khác biệt hoa thường, dấu tách rời (NFD), dấu cách cứng, ký tự vô hình. Dòng không khớp: dòng mới để trống, dòng cập nhật giữ người cũ, và
ghi chú nói đúng điều đã xảy ra. Header chỉ nhận khi ô đầu khớp trọn một nhãn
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
- Nhãn in trên trang lấy bằng `docT()` theo `D.doc.lang` (của tài liệu), không theo `LANG` (của người đang mở).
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

## Thêm một thứ mới thì làm ở đâu

| Thêm | Làm |
|---|---|
| Một thao tác | Lệnh ghi `W` ở `core/`, thao tác bọc nó trong `mutate()` ở `app/`, nút bấm ở `ui/` |
| Một câu chữ | Cả `vi` lẫn `en` trong `platform/strings.js` |
| Một module | Đúng thư mục của lớp nó thuộc về, một dòng `modulepreload` trong `index.html`, một tên trong `FILES` của `sw.js`. Thiếu chỗ nào `npm run check` chỉ ra chỗ đó |
| Một file khác trong `public/` | Tên của nó trong `FILES` của `sw.js`; `tests/offline.test.mjs` đối chiếu với thư mục |
| Một trường của box, nhóm, FC… | `types.d.ts`, chỗ tạo ra nó trong `core/`, và `core/file.js` (ghi và đọc). Lịch sử tự có vì cả box được so bằng JSON |
| Một loại dữ liệu mới trong tài liệu | Như trên, thêm `emptyDoc()`, `docMap()` và `docPatch()` nếu không nó sẽ không có Undo, `checkInvariants()` nếu có ràng buộc, và một thao tác đụng tới nó trong `tests/_fuzz.mjs`: fuzz so `serializeAll()` sau mỗi lần lùi / tiến với trạng thái thật, nên quên là đỏ |

## Kiểm thử bốn tầng

1. **Kiểu và lớp** (`npm run check`): dưới một giây, không cần trình duyệt. Xem hai mục Bốn lớp và Kiểm tra kiểu.
2. **Node, không trình duyệt** (`tests/logic.test.mjs` qua `tests/_node.mjs`): import thẳng `core/`, `platform/`, `app/`, không DOM giả; `port` là hàm ghi lại. Mỗi `loadApp()` là một bộ module
   riêng. Test mốc Save/undo/redo, transaction rollback khi lịch sử rỗng và đầy, `applyState`, dán Excel, layout, bộ tra luật, nâng cấp 160 file v11 ngẫu nhiên và
   **fuzz 5 seed × 2.000 thao tác** (`tests/_fuzz.mjs`, mỗi seed một worker): sau mỗi bước `checkInvariants()` rỗng, undo rồi redo ra đúng từng trạng thái,
   serialize → apply → serialize idempotent, không có gì đổi ngoài `mutate`. Chạy trong khoảng 20 giây.
3. **Playwright, hành vi UI** (`cleanup`, `review1`, `review2`, `review5`, `rules`, `doc`, `landing`, `draft`, `redraw`, `offline`): những gì cần DOM thật. `review5` đo từng dòng chữ
   trong svg đem đi tạo PDF bằng chính font được nhúng, in thử từng tab, so logo đã làm phẳng với bản gốc theo điểm ảnh, và thử mã lạ dưới CSP thật. `draft` đóng tab đột ngột
   rồi mở lại. `redraw` chạy chuỗi thao tác ngẫu nhiên trên giao diện thật và đếm số phần tử bị dựng lại. `offline` có máy chủ riêng biết ra bản mới, lỗi, chậm và tắt hẳn, và thử cả lúc app không khởi động được.
4. **Playwright, chất lượng** (`quality`, `speed`): mốc Save qua UI thật, dán mơ hồ qua UI, mở file JSON trùng ID / tham chiếu hỏng qua ô chọn file. `speed` giữ **ngưỡng hiệu năng** với
   1.000 box + 300 nhóm + 5.000 FC, tính cả lúc trình duyệt sắp xếp lại trang: mỗi phím dưới 16 ms, một thao tác dưới 50 ms, mở tab Luồng duyệt dưới 300 ms. Ngưỡng nới theo tốc độ
   máy đang chạy, đo bằng một việc mẫu cố định, nên máy CI chậm không báo đỏ oan.

Test gọi thao tác và đọc trạng thái bằng tên ngắn (`addRoot()`, `nodes`, `sel`); `tests/_names.mjs` gộp tên của mọi module lại cho việc đó. App thì không có tên nào ở global.

`npm test` chạy tất cả; `node tests/run.mjs logic` chạy riêng tầng Node. CI (`.github/workflows/test.yml`) chạy `npm run check`,
tầng Node rồi toàn bộ Playwright trên mỗi PR và mỗi push lên main; `package-lock.json` khoá phiên bản Playwright và TypeScript.
