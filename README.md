# Org Builder ☕️

> **project affogato** — made with ❤️ by Trung

Công cụ vẽ **sơ đồ tổ chức** dùng cho hai việc: **trình bày sơ đồ trên trang in** (khổ giấy, font, bảng màu, ghi chú, định biên, PDF) và **sinh bảng luồng duyệt ngân sách** cho từng nhóm Fund Center từ luật phê duyệt — chạy hoàn toàn trên trình duyệt, không cần backend, không cài gì; đã mở một lần thì mất mạng vẫn dùng được.

🌐 **Bản chạy thử:** https://org-chart-builder.nguyenhieutrung2101.workers.dev

Giao diện **song ngữ Anh / Việt** (mặc định English; nút ở góc landing hoặc header, nhớ lựa chọn cho lần sau). Thuật ngữ được dịch đồng nhất: CBQLNS ↔ BMO (Budget Management Officer), TĐ1–TĐ4 ↔ R1–R4, TĐ* ↔ R*, PD ↔ Approval, Xanh / Vàng / Đỏ / Tím / NNS ↔ Green / Yellow / Red / Purple / Additional budget.

---

## Hai module, một cây tổ chức

Mở app là vào **landing chọn module**: hai nửa màn hình (Trình bày = xanh ngọc, Luồng duyệt = vàng), rê chuột nửa nào thì nửa đó nở ra, bấm là chuyển module. Lần đầu mở mỗi phiên bản, **popup giới thiệu + Có gì mới** tự bật (cờ `ob_seen` trong localStorage); sau đó mở lại bằng nút **Có gì mới** / **Về dự án** ở góc dưới-trái landing. Cả hai module dùng chung **một cây tổ chức và một file JSON**: vẽ ở module nào thì module kia cũng cập nhật. Module Trình bày có thêm thông tin riêng (định biên, ghi chú, mô tả, vị trí kéo tay…) — module Luồng duyệt không cần và không bị ảnh hưởng; box tạo ở Luồng duyệt sang Trình bày chỉ để trống các thông tin đó.

| Module | Dùng để |
|---|---|
| 📄 **Trình bày sơ đồ** | Vẽ và căn chỉnh sơ đồ trên trang in, xuất PDF |
| 📗 **Luồng duyệt** | Sơ đồ + ngành dọc + ma trận luật → bảng luồng duyệt theo nhóm Fund Center |

Chuyển động trong app chỉ dùng transform/opacity, 120–450 ms, tôn trọng `prefers-reduced-motion`: chuyển module / tab nổi lên, tab đang chọn "lún" như nút bấm, toast là viên mực trượt lên từ đáy, box mới pop / box vừa chọn nháy vòng xanh / box xoá mờ dần, chip thả vào ô luật "đáp" xuống và ô đích đập nhịp khi rê qua, bảng luồng duyệt nổi so le khi vừa hiện, ô định vị minimap trượt mềm, nút Tải PDF chạy ba chấm khi đang dựng. Không animate khi render lại lúc đang gõ.

## 📄 Module Trình bày sơ đồ

- **Trang in thật**: chọn khổ **A4 / A3 / A2**, **ngang / dọc**; sơ đồ tự co cho vừa trang (tắt được); tuỳ chọn **chiều cao trang tự động theo nội dung** (giữ bề rộng khổ giấy, in/PDF đúng kích thước đó). Lề, cỡ chữ, khoảng cách tính bằng mm nên màn hình = bản in.
- **Báo trước khi in**: tự co cho vừa trang thì chữ cũng nhỏ theo. Khi chữ trong box in ra dưới **5 pt**, hoặc khi tắt tự co mà sơ đồ lớn hơn trang nên bị cắt, thanh công cụ và mục Trang hiện cỡ chữ thật trên giấy kèm cách sửa hợp với trang đó.
- **Logo** dán mã SVG (tối đa 200.000 ký tự, hiện cố định 8 mm cao ở góc trái trên, đúng như bản gốc; logo là một ảnh nên script bên trong không chạy và không tải gì từ ngoài); **tiêu đề trang** đậm căn giữa; **khối mã văn bản** góc trái (Mã văn bản / Ngày áp dụng / Người soạn thảo / Người thẩm định / Người phê duyệt); **bảng màu cấp** góc phải (Đặc biệt → Cao cấp → T1…T5 → T6/T7/T8). Tiêu đề, giá trị và ghi chú dài thì tự xuống dòng, không tràn lề.
- **Ngôn ngữ của nhãn in** (Mã văn bản, Ghi chú, tên cấp) là của tài liệu và lưu trong file, không đổi theo ngôn ngữ của người đang mở; chỉnh ở mục Trang.
- **Ghi chú chữ cái**: khai báo danh sách A, B, C… kèm diễn giải; gán chữ cái cho từng box để hiện badge nhỏ ở góc trên-trái box, đúng như tài liệu sơ đồ tổ chức thông dụng.
- **Định biên**: box không có box con nhập số tự định nghĩa (trống = 1); box có con tự cộng **1 + tổng các box con**, hiện ở góc dưới-phải box (tắt được).
- **Cụm mô tả chức năng** phía dưới sơ đồ, thẳng cột với box; dòng bắt đầu bằng `# ` thành tiêu đề đậm gạch chân.
- **Box cao cố định (~5 dòng)**: tên phòng tối đa 2 dòng ở cỡ chuẩn (dài hơn thì co chữ, không bao giờ cắt "…"), chức danh 1 dòng có thể **ẩn/hiện "(Tx)" cho riêng từng box**, người phụ trách **nhiều dòng**; quá 5 dòng thì cả nội dung co lại cho vừa box.
- **Hàng như kệ sách**: mọi box nằm trên các hàng ngang thẳng tắp; con ở hàng ngay dưới cha, không ép cùng cấp T cùng hàng. Người dùng **kéo box lên/xuống** (có đường kẻ hàng hướng dẫn khi kéo; thả chuột mới ghi, một lần kéo = một bước Undo) hoặc bấm ▲▼ để đổi hàng — box phía dưới bị đùn theo. Sơ đồ bắt đầu ngay dưới tiêu đề và chỉ né khối ghi chú / bảng màu khi thật sự chạm; thanh ngang nối xuống con luôn nằm ngay trên hàng con nên không cắt qua ghi chú khi đẩy hàng.
- **Hai kiểu nối** giữ bản vẽ đồng nhất (không kéo đường nối tay): mặc định các con **dàn ngang** nối từ cạnh dưới cha; tick **"Xếp dọc thành nhóm"** cho một số con thì chúng thành **một cột dọc** nối bằng một đường dọc bên trái vào cạnh trái từng box (cột đứng ngoài cùng bên trái nếu còn con dàn ngang, treo ngay dưới cha nếu chỉ có nhóm này).
- **Zoom mượt** quanh con trỏ (lăn chuột) và **kéo nền để di chuyển trang** (không bôi đen chữ).
- **Font**: font của app, Arial, Times New Roman. **Bảng màu**: bảng màu gốc của văn bản sơ đồ tổ chức (mặc định, đúng mã màu chuẩn) hoặc pastel của app.
- **In / Save as PDF** qua hộp thoại in của trình duyệt (vector, đúng khổ giấy), hoặc **⬇ Tải PDF** trực tiếp — PDF vector **nhúng đúng font đang chọn**: trên Chrome/Edge desktop, app xin quyền đọc font máy (Local Font Access, hỏi một lần) để lấy chính Arial / Times New Roman đang hiện trên màn hình; trình duyệt khác hoặc từ chối thì nhúng Liberation cùng metric (đủ dấu tiếng Việt). Chữ được đo bằng chính font sẽ nhúng nên luôn nằm gọn trong box. Thư viện jsPDF + svg2pdf chỉ nạp khi bấm; mất mạng thì lấy từ bộ đã lưu trên máy.

## 📗 Module Luồng duyệt

### 1. 🏢 Sơ đồ tổ chức
- Vẽ cây tổ chức theo cấp **ĐB (Đặc biệt) → CC (Cao cấp) → T1…T8**, mỗi box gồm 3 trường: *phòng/khối* (tự IN HOA), *chức danh*, *người phụ trách*; màu nền theo cấp.
- Ràng buộc cấp: box con tối thiểu bằng cấp box cha (tự nâng cấp dưới khi đổi cấp cha).
- Đánh dấu **★ CBQLNS** (cán bộ quản lý ngân sách) — nguồn để gán cho nhóm Fund Center và để đưa lên cây Ngành dọc.
- Đánh dấu **nhánh** bằng dropdown trong panel: **Vận hành (VH) / Kinh doanh (SM) / Hỗ trợ (BO) / IT / Kế toán (KT)**. Một loại nhánh có thể gắn lên nhiều box; cả cây con kế thừa; CBQLNS không nằm dưới nhánh nào thì dùng luật **Còn lại**. Badge nhánh tự đổi màu khi trùng màu cấp để không bị hòa lẫn.
- **Zoom mượt 20%–200%** quanh con trỏ (lăn chuột, nút −/＋/100%/Vừa màn hình; sơ đồ quá rộng thì "Vừa màn hình" thu tiếp tới khi thấy hết) + **minimap** góc trái tự co theo tỷ lệ sơ đồ, bấm/kéo để di chuyển nhanh.
- Kéo nền để pan, **focus một nhánh**, thu gọn/bung cấp dưới từng box, ẩn sơ đồ/panel, **hoàn tác Ctrl+Z / làm lại Ctrl+Y** (200 bước, chung cho cả hai module; bước nằm ở tab khác thì app nói rõ ở đâu).
- **Bảng phân cấp** (mặc định thu gọn) tự cập nhật, cột thẳng hàng theo cấp.

### 2. 🌐 Ngành dọc
- Cây riêng mô tả CBQLNS thị trường **báo cáo lên ai ở Global**: vẽ **người global** (tự gõ 3 trường) rồi **import box ★ từ sơ đồ** làm cấp dưới — dropdown chỉ liệt kê box đã tick ★ và chưa có trên cây.
- Box import **mirror trực tiếp** nội dung từ tab Sơ đồ (sửa bên đó là bên này đổi theo, panel bên này read-only). Xoá box gốc thì node import tự gỡ, con nối lên ông bà, và app báo ai vừa đổi cấp trên. Import nhiều người liên tiếp thì tất cả vào cùng cấp trên đang chọn.
- Cây này là đầu vào cho chế độ **"Xử lý theo: Ngành dọc"** ở tab Định nghĩa luồng.

### 3. 🧩 Định nghĩa luồng
- **Ma trận luật**: hàng = 5 luồng (Xanh / Vàng / Đỏ / Tím / NNS), cột = TĐ1–TĐ4, TĐ*, PD. Ô **🔒 CBQLNS** cố định (Xanh ở PD, các luồng khác ở TĐ1).
- **Box vai trò** kéo từ palette thả vào ô: box tự đặt (chức danh + người) hoặc **link từ sơ đồ tổ chức** (sửa bên sơ đồ là tự cập nhật). Tick **"Cấp dưới tự PD"** ngay trên box đã thả (chỉ có ở box lấy từ sơ đồ): nếu CBQLNS của nhóm nằm dưới box đó thì chính CBQLNS ký ở ô này thay vì đẩy lên. Tick nào chỉ áp cho ô đó.
- Box cố định **"Không có bước này"**: thả vào ô, hoặc vào riêng một nhánh, khi luồng không cần bước đó. Nhờ vậy ô để trống vì **chưa định nghĩa** không còn giống ô trống vì **không cần**.
- Toggle **Xử lý theo: Luồng | Ngành dọc** — hai bộ luật **độc lập hoàn toàn**, không trộn lẫn:
  - **Luồng**: mỗi box thả vào ô mang phạm vi **Tất cả → Vận hành → Kinh doanh → Hỗ trợ → IT → Kế toán → Còn lại** (bấm nhãn để sang phạm vi kế tiếp còn trống). Một ô chứa 1 box "Tất cả" hoặc nhiều box mỗi nhánh một cái; ô đã đủ phạm vi thì app từ chối chứ không ghi đè; người duyệt chọn theo nhánh của CBQLNS nhóm đó. **Còn lại** nhận mọi nhánh chưa có tên trong ô và CBQLNS không thuộc nhánh nào. Nhánh đang có nhóm FC mà ô chưa có người duyệt thì ô ghi rõ "Thiếu: …".
  - **Ngành dọc**: mỗi ô đúng 1 box, không có nhãn phạm vi. Palette có box cố định **"Ngành dọc của CBQLNS"** — thả vào ô nào thì ô đó resolve **theo từng nhóm** = cấp trên trực tiếp của CBQLNS nhóm đó trên cây Ngành dọc. Vẫn thả box thường cho các ô đặc thù.
- **Nhóm chi phí (CIG — Commitment Item Group)**: mặc định CI-SM / CI-TE / CI-OP, thêm/xoá tuỳ ý. Mọi CIG **luôn theo luật Chung**; chọn một CIG phía trên ma trận rồi sửa ô nào thì **chỉ ô đó** tách riêng cho CIG ấy (nền vàng, ô đang theo Chung thì mờ), các ô khác vẫn nhận mọi thay đổi của Chung. Nút ↺ trên ô, hoặc "Theo Chung hết", đưa ô riêng về lại Chung.

### 4. 📗 Luồng duyệt
- **Nhóm Fund Center** (mã FCG, tên, gán CBQLNS, toggle *1 luồng / Theo CIG*) và **Fund Center** (mã, tên, nhóm) — có lọc nhanh, nút **Copy** (TSV) và **Dán từ Excel** trên cả hai card:
  - Bảng dài hơn 200 dòng chỉ dựng những dòng đang nhìn thấy nên 5.000 Fund Center vẫn gõ và cuộn mượt. Muốn tìm một dòng thì dùng ô **Lọc** của bảng: Ctrl+F của trình duyệt chỉ thấy các dòng đang hiện.
  - FCG: `Mã ⇥ Tên ⇥ Tên người CBQLNS` — khớp người theo tên box ★ **chỉ khi có đúng một box ★ tên đó**; trùng mã thì cập nhật dòng cũ; nhóm cùng tên chưa có mã thì nhận mã đó.
  - FC: `Mã ⇥ Tên ⇥ Tên nhóm ⇥ Mã nhóm` — **mã FC đã có thì cập nhật dòng cũ** (ô để trống giữ giá trị cũ), nên dán lại cả danh sách không nhân đôi. Cột mã nhóm có ghi thì tìm nhóm theo **mã**, để trống thì tìm theo tên, chỉ tự gán khi duy nhất; chưa có thì tạo mới.
  - So khớp không phân biệt hoa thường, dấu gõ liền hay tách rời, dấu cách cứng hay ký tự vô hình từ Excel.
  - Dòng không gán được (tên trùng, không có box ★): dòng mới để trống, dòng cập nhật giữ người cũ, và **danh sách đầy đủ hiện ngay trong hộp dán** để rà từng dòng. Nút Copy xuất đúng các cột này (FC kèm mã nhóm); ô có ngoặc kép, tab, xuống dòng vẫn round-trip.
  - Dòng tiêu đề: app **đoán** (chỉ khi ô đầu **đúng** nhãn app xuất ra hoặc "Mã"/"Code") và hiện kết quả ở checkbox **"Dòng đầu là tiêu đề"** cạnh hộp dán; mã thật như `FCG01`, `FC 001`, `ID` không bao giờ bị nuốt, còn một mã trùng chữ "Code" thì bỏ tick là nhập được. Ngoặc kép chưa đóng thì báo dòng và không nhập gì.
- **Bảng luồng duyệt** sinh tự động: mỗi nhóm × 5 luồng, người duyệt từng bước tính từ ma trận luật của chế độ đang chọn (Luồng: theo nhánh của CBQLNS; Ngành dọc: theo cây Ngành dọc). Nhóm bật "Theo CIG" được tách thành một khối cho mỗi CIG với bộ luật tương ứng.
- **Kết quả tự giải thích**: rê chuột vào một ô để xem vì sao ra người duyệt đó (luật Chung hay riêng của CIG, nhánh nào, theo box nào). Chỗ thiếu người duyệt ghi **chữ đỏ** nói rõ thiếu gì; "—" chỉ còn một nghĩa là luồng không có bước này.
- **Kiểm tra luật**: nút ở đầu bảng cho biết còn bao nhiêu chỗ cần xem. Mở ra là danh sách: nhóm chưa có CBQLNS, ô thiếu người duyệt cho một nhánh, luồng chưa có PD, CBQLNS chưa có cấp trên trên cây Ngành dọc, FC chưa gán nhóm, một người ký nhiều bước, luật riêng của CIG đang không được dùng, mã trùng. Mỗi dòng có nút đi thẳng tới chỗ phải sửa.
- Đầu bảng và bản copy ghi rõ đang tính theo **Luồng** hay **Ngành dọc**; copy khi còn thiếu người duyệt thì app nói còn mấy chỗ.
- Xem gộp theo nhóm hoặc bung theo từng FC; **ô lọc nhanh** theo tên nhóm/FC; **copy bảng** dán thẳng vào Excel; **Ctrl+P in cả bảng** (hoặc phần đang lọc) trên A4 ngang, không cắt đôi một nhóm; nút ẩn khu nhập liệu để bảng chiếm trọn màn hình.

### 💾 Dữ liệu & xuất
- **Lưu / Mở JSON** (schema **v12**): sơ đồ (kèm định biên, ghi chú, mô tả, vị trí kéo tay) + thiết lập trang in + cây Ngành dọc + nhóm/FC + box vai trò + hai bộ luật (theo CIG) + danh sách CIG trong 1 file. Dữ liệu **chỉ nằm trên máy bạn** (file JSON và bản nháp bên dưới), không gửi lên server. File bản cũ vẫn mở được (tự nâng cấp) và ra đúng người duyệt như trước, trừ những ô mà "Còn lại" giờ nhận thêm nhánh: app báo số ô và liệt kê trong Kiểm tra luật. File lưu bằng bản mới hơn sẽ có cảnh báo.
- **Lưu** trên Chrome / Edge mở hộp chọn nơi lưu (ghi đè file cũ được); đóng hộp hoặc ghi lỗi thì tài liệu vẫn được tính là chưa lưu. Trình duyệt khác tải file xuống. **Mở** file khác khi chưa lưu thì app hỏi trước, và Ctrl+Z ngay sau đó đưa tài liệu đang làm dở trở lại. Nút Lưu JSON có **chấm đỏ** khi còn thay đổi chưa vào file; hoàn tác về đúng bản đã lưu thì chấm tắt.
- **Tự lưu nháp**: phần chưa lưu vào file được chép vào trình duyệt trên máy bạn, chậm nhất một giây sau khi sửa. Lỡ đóng tab, trình duyệt treo hay máy tắt thì lần mở app sau có thẻ hỏi **Khôi phục / Bỏ / để sau**. Lưu xong thì nháp tự xoá; mỗi tab một bản nháp riêng. Máy dùng chung nhiều người thì nên bấm Lưu JSON trước khi rời máy, lưu xong là nháp được xoá.
- **Mất mạng vẫn dùng được**: lần mở đầu tiên, app lưu sẵn khoảng 4 MB trên máy (chỉ là file của app, không có dữ liệu của bạn). Từ đó mất mạng vẫn mở được app, sửa và tải PDF. Có mạng thì luôn chạy bản mới nhất; máy chủ lỗi hoặc quá 4 giây chưa trả lời thì mở bằng bộ đã lưu.
- **Copy bảng** (TSV, dán vào Excel không vỡ cột) cho bảng phân cấp, bảng FCG/FC và bảng luồng duyệt.
- **Xuất .drawio** (mở bằng [draw.io](https://app.diagrams.net) — giữ màu, vị trí, thuộc tính).

## Cách dùng

Mở https://org-chart-builder.nguyenhieutrung2101.workers.dev — hoặc chạy cục bộ:

```bash
git clone https://github.com/nguyenhieutrung2101/org-chart-builder.git
cd org-chart-builder
npx serve public      # web server tĩnh nào cũng được; mở địa chỉ nó in ra
```

App cần chạy qua một địa chỉ web. Mở thẳng file `public/index.html` từ ổ đĩa thì trình duyệt không cho nạp mã của app, và app nói rõ điều đó thay vì để trang trắng.

Ứng dụng là **trang tĩnh, không build step**: trình duyệt chạy đúng những gì nằm trong repo, gồm `public/index.html`, `css/app.css` và các ES module trong `js/`. Không phụ thuộc thư viện ngoài, trừ jsPDF + svg2pdf (đã vendor, chỉ nạp khi tải PDF).

## Triển khai

Deploy tự động lên **Cloudflare Workers** (static assets) mỗi khi merge vào `main`:

```
org-chart-builder/
├── public/
│   ├── _headers            # header bảo mật khi deploy (CSP: chỉ chạy script của app, không nối ra ngoài)
│   ├── sw.js               # service worker: mở được app khi mất mạng. Thêm file vào public/ thì thêm tên vào FILES ở đây
│   ├── index.html          # markup: header, landing + popup giới thiệu, module Luồng duyệt (4 tab), module Trình bày, toast
│   ├── css/app.css         # toàn bộ style (cả rule in)
│   ├── js/main.js          # điểm vào: nối bốn lớp dưới đây với nhau rồi khởi động
│   ├── js/boot.js          # chạy trước hết: app không khởi động được thì nói rõ vì sao
│   ├── js/ui/              # màn hình: mỗi tab, mỗi bảng một file
│   ├── js/app/             # thao tác của người dùng: mutate(), Undo / Redo, bản nháp, mở và lưu file
│   ├── js/platform/        # những gì trình duyệt cho: font, PDF, bộ nhớ, clipboard; và hai bộ từ điển
│   ├── js/core/            # dữ liệu và phép tính thuần: cây, luật duyệt, dán Excel, trang in, đọc file cũ
│   ├── js/vendor/          # jsPDF + svg2pdf (MIT) — chỉ nạp khi bấm "Tải PDF"
│   └── fonts/              # Liberation Sans/Serif (SIL OFL) nhúng vào PDF
├── tests/                  # bốn tầng: luật giữa các lớp, logic + fuzz trong Node (_node.mjs), hành vi UI và chất lượng bằng Playwright (_browser.mjs)
├── types.d.ts              # hình dạng của dữ liệu, chỉ để kiểm tra kiểu; trình duyệt không đọc
├── tsconfig.json           # cấu hình kiểm tra kiểu: chỉ so, không dịch ra file nào
├── docs/ARCHITECTURE.md    # bốn lớp, dòng dữ liệu (mutate -> renderAll), ai được sửa gì, thêm một thứ mới thì làm ở đâu
├── docs/FUNCTIONS.md       # mọi hàm theo file: chữ ký, mục đích, ai dùng, side-effect
├── package.json            # chỉ có công cụ cho người sửa code (playwright, typescript) + script test/check
├── wrangler.jsonc          # cấu hình Cloudflare (assets = ./public)
└── README.md
```

## Kiểm thử

```bash
npm install                        # playwright và typescript, chỉ để kiểm tra; app không cần
npx playwright install chromium    # trình duyệt cho các bộ test giao diện
npm run check                      # kiểu dữ liệu và luật giữa các lớp, khoảng một giây
node tests/run.mjs logic           # tầng Node: không cần Chromium, khoảng 20 giây
npm test                           # mọi tests/*.test.mjs; node tests/run.mjs doc  -> chỉ bộ "doc"
```

Bốn tầng test (chi tiết trong `docs/ARCHITECTURE.md`):

- **Kiểu và lớp** (`npm run check`): TypeScript đọc mã JavaScript để so kiểu dữ liệu, không dịch ra file nào. `tests/layers.test.mjs` đọc mã nguồn và báo đỏ khi lớp dưới gọi ngược lên lớp trên, khi màn hình tự sửa tài liệu, hoặc khi một module thiếu trong danh sách tải của trang hay của bộ chạy khi mất mạng.
- **Logic + fuzz trong Node** (`tests/logic.test.mjs`): import thẳng lớp dữ liệu và lớp thao tác, không trình duyệt, không DOM giả. Kiểm tra mốc Save/undo/redo, `applyState` nghiêm ngặt (ID trùng bị từ chối, tham chiếu hỏng được đếm), dán Excel, layout, đường nối trên 3.000 cây ngẫu nhiên, bộ tra luật (gồm 160 file bản cũ ngẫu nhiên so với cách tính của bản cũ), và **5 × 2.000 thao tác ngẫu nhiên có seed** (`_fuzz.mjs`, mỗi seed một luồng): sau mỗi bước bất biến dữ liệu (`checkInvariants`) phải rỗng, undo rồi redo phải ra đúng từng trạng thái, serialize → apply → serialize phải idempotent.
- **Hành vi UI** (`cleanup`, `review1`, `review2`, `review5`, `rules`, `doc`, `landing`, `draft`, `redraw`, `offline`): Playwright, những gì cần DOM thật: chữ trong PDF nằm gọn trong box, in từ mọi tab, logo lạ không chạy được, đóng tab đột ngột rồi khôi phục, màn hình vá từng phần giống hệt màn hình vẽ lại từ đầu sau 2.700 thao tác ngẫu nhiên, mất mạng vẫn mở app và xuất PDF, app không khởi động được thì nói rõ vì sao. Server test gửi đúng các header trong `public/_headers`.
- **Chất lượng** (`quality`, `speed`): mốc Save qua UI thật, dán mơ hồ qua UI, mở file JSON trùng ID / tham chiếu hỏng qua ô chọn file; và **ngưỡng tốc độ** với 1.000 box + 5.000 FC: mỗi phím dưới 16 ms, một thao tác dưới 50 ms, mở tab Luồng duyệt dưới 300 ms. Vượt mức là đỏ; máy chậm thì mức nới theo tốc độ máy.

CI: `.github/workflows/test.yml` chạy cả bốn tầng trên mỗi PR.

Có sẵn Playwright ở nơi khác thì trỏ vào: `PW_MODULE=<…/playwright-core/index.mjs> PW_CHROMIUM=<…/chromium> npm test`.

Deploy thủ công: `npx wrangler deploy`

## Phím tắt & thao tác nhanh

| Thao tác | Cách làm |
|---|---|
| Hoàn tác | `Ctrl/⌘ + Z` (trong ô "Dán từ Excel" và các ô lọc là undo của chính ô đó) |
| Làm lại | `Ctrl + Y` hoặc `Ctrl/⌘ + Shift + Z` |
| Đổi ngôn ngữ | Nút **English / Tiếng Việt** ở góc landing hoặc header |
| Xem lại Có gì mới / Về dự án | Nút ở góc dưới-trái landing (Esc hoặc bấm ra ngoài để đóng) |
| Zoom sơ đồ | Lăn chuột trên canvas (quanh con trỏ), hoặc nút −/＋/100%/Vừa màn hình |
| Di chuyển vùng nhìn | Kéo nền canvas, hoặc bấm/kéo trên minimap |
| Sửa nhanh một box | Nháy đúp vào box |
| Đổi thứ tự box ngang hàng | Nút ◀ ▶ trong panel Chi tiết |
| Nhóm box xếp dọc (Trình bày) | Tick "Xếp dọc thành nhóm" trên từng box con muốn gộp |
| Đổi hàng của box (Trình bày) | Kéo box lên/xuống theo đường kẻ hàng, hoặc nút ▲ ▼ trong panel Box |
| Zoom / di chuyển trang (Trình bày) | Lăn chuột trên trang / kéo nền |
| In / PDF (Trình bày) | "In / Save as PDF" (hộp thoại in) hoặc "⬇ Tải PDF" |
| In tab đang mở (Luồng duyệt) | `Ctrl/⌘ + P`: sơ đồ, cây ngành dọc, ma trận luật hoặc bảng luồng duyệt, A4 ngang |
| Quay lại chọn module | Nút "⌂ Module" ở header; địa chỉ `#doc` / `#flow` mở thẳng module (bỏ qua landing) |
| Thả box vai trò vào ô luật | Kéo ở tay nắm ⠿ trên card trong palette |
| Đổi phạm vi của box đã thả | Bấm nhãn phạm vi trên chip (chế độ Luồng) |
| Đưa một ô riêng của CIG về luật Chung | Nút ↺ trên ô đó |
| Xem vì sao ra người duyệt | Rê chuột vào ô trong bảng luồng duyệt |
| Tìm mọi chỗ còn thiếu người duyệt | Nút "Kiểm tra luật" ở đầu bảng luồng duyệt |
| Nhập FCG hàng loạt | "Dán từ Excel" trên card Nhóm Fund Center (Mã ⇥ Tên ⇥ Tên người CBQLNS) |
| Nhập Fund Center hàng loạt | "Dán từ Excel" trên card Fund Center (Mã ⇥ Tên ⇥ Tên nhóm ⇥ Mã nhóm; mã FC đã có thì cập nhật) |

## Tài liệu cho người sửa code

`docs/ARCHITECTURE.md` là bản đồ: bốn lớp và luật giữa chúng, mọi thay đổi dữ liệu đi qua `mutate()` (lịch sử Undo / Redo, cờ chưa lưu, bản nháp và vẽ lại luôn đi cùng nhau), `renderAll()` chỉ vẽ tab đang mở, `readDoc()` là bộ validate duy nhất khi nạp file, `checkInvariants()` mô tả bất biến dữ liệu bằng code, và bảng "Thêm một thứ mới thì làm ở đâu".

`docs/FUNCTIONS.md` liệt kê mọi hàm trong `public/js/` theo từng file (số dòng, chữ ký, mục đích, ai dùng, side-effect) kèm nhật ký các lần dọn dead code và sửa lỗi từ code review.
