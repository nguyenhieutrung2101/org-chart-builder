/* Điểm vào của app: nối các lớp với nhau rồi khởi động. Các module khác chỉ khai báo, không module nào đụng vào trang lúc được import.
     ui/        màn hình: đọc dữ liệu, gọi thao tác, vẽ lại chỗ đã đổi
     app/       thao tác của người dùng, lịch sử, bản nháp, file; giữ tài liệu đang mở
     platform/  những gì trình duyệt cho: bộ nhớ, clipboard, font, PDF, ngôn ngữ
     core/      dữ liệu và phép tính thuần, chạy được không cần trình duyệt
   Lớp trên gọi lớp dưới, không có chiều ngược lại (`npm run check` chặn). Khi app/ cần màn hình thì gọi qua port, được cắm ở đây. */
import { emptyDoc, setDoc } from './core/doc.js';
import { copyText, download, pickSave } from './platform/browser.js';
import { LANG } from './platform/lang.js';
import { draftOffer } from './app/drafts.js';
import { port } from './app/ports.js';
import { toast } from './ui/dom.js';
import { initDraftCard, renderDrafts } from './ui/draftcard.js';
import { initFlow } from './ui/flow.js';
import { applyStatic, docButtons } from './ui/labels.js';
import { initLanding } from './ui/landing.js';
import { initNav, moduleFromHash, renderAll, select, showModule } from './ui/nav.js';
import { initOrg } from './ui/org.js';
import { initPage } from './ui/page.js';
import { initPageDrag } from './ui/pagedrag.js';
import { initPagePanel } from './ui/pagepanel.js';
import { initPrint } from './ui/print.js';
import { initResult } from './ui/result.js';
import { initRules } from './ui/rules.js';
import { initShell } from './ui/shell.js';
import { initVline } from './ui/vline.js';
import { initZoom } from './ui/zoom.js';

setDoc(emptyDoc(LANG));
Object.assign(port, {
  draw:renderAll, status:docButtons, select:select, say:toast,
  lang:function(){ applyStatic(); renderDrafts(); },
  ask:function(/** @type {string} */ s){ return confirm(s); }, download:download, copy:copyText, pickSave:pickSave
});
[initNav, initZoom, initOrg, initVline, initRules, initFlow, initResult, initPage, initPagePanel, initPageDrag, initPrint, initLanding, initDraftCard, initShell]
  .forEach(function(init){ init(); });
applyStatic();
showModule(moduleFromHash());
draftOffer().then(renderDrafts);

// Dùng được khi mất mạng: sw.js giữ một bộ của app trên máy này. Bộ đó được lưu lần đầu tiên mở app, và so lại với máy chủ mỗi lần mở sau.
// Trình duyệt không có service worker hoặc không cho (cửa sổ ẩn danh…) thì app vẫn chạy như thường, chỉ là mất mạng thì không mở lại được.
window.addEventListener('load', function(){
  new Promise(function(ok){ ok(navigator.serviceWorker.register('sw.js', { updateViaCache:'none' })); })
    .then(function(r){ if (r.active) r.active.postMessage('refresh'); }).catch(function(){});
});
