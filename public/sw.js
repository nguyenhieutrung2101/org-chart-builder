"use strict";
/* Service worker: app dùng được khi mất mạng — Org Builder.
   Có mạng thì mọi file vẫn lấy từ máy chủ y như không có file này, nên luôn chạy bản mới nhất. Mất mạng, máy chủ lỗi, hoặc mở trang mà chờ quá
   PATIENCE ms chưa thấy trả lời, thì dùng bộ đã lưu trên máy: đủ cả font và thư viện để xuất PDF. Dữ liệu của người dùng không nằm ở đây.
   Bộ đã lưu luôn trọn vẹn và cùng một bản: addAll() tải đủ mọi file rồi mới thay, thiếu một file là giữ nguyên bộ cũ. Một trang cũng không bao giờ
   trộn hai bản: mở bằng bộ đã lưu thì mọi file js đều từ bộ đó; đang tải bản trên máy chủ mà đứt giữa chừng thì mở lại cả trang bằng bộ đã lưu.
   Thêm file vào public/ thì thêm tên vào FILES (tests/offline.test.mjs đối chiếu). Muốn gỡ hẳn: deploy một sw.js chỉ có hai dòng
     self.addEventListener('install', () => self.skipWaiting());
     self.addEventListener('activate', () => self.registration.unregister()); */
const STORE = 'orgbuilder', PATIENCE = 4000, AFTER_CUT = 60000;
const FILES = ['./', 'css/app.css',
  'js/boot.js', 'js/main.js',
  'js/core/approval.js', 'js/core/check.js', 'js/core/doc.js', 'js/core/drawio.js', 'js/core/excel.js', 'js/core/file.js', 'js/core/flow.js',
  'js/core/history.js', 'js/core/org.js', 'js/core/page.js', 'js/core/rules.js', 'js/core/schema.js', 'js/core/vline.js',
  'js/platform/browser.js', 'js/platform/draftdb.js', 'js/platform/fonts.js', 'js/platform/lang.js', 'js/platform/pdf.js', 'js/platform/strings.js',
  'js/app/drafts.js', 'js/app/files.js', 'js/app/flow.js', 'js/app/org.js', 'js/app/page.js', 'js/app/ports.js', 'js/app/rules.js',
  'js/app/state.js', 'js/app/store.js', 'js/app/text.js', 'js/app/vline.js',
  'js/ui/dom.js', 'js/ui/draftcard.js', 'js/ui/flow.js', 'js/ui/labels.js', 'js/ui/landing.js', 'js/ui/logo.js', 'js/ui/nav.js', 'js/ui/org.js',
  'js/ui/page.js', 'js/ui/pagedrag.js', 'js/ui/pagedraw.js', 'js/ui/pagepanel.js', 'js/ui/print.js', 'js/ui/result.js', 'js/ui/rules.js',
  'js/ui/shell.js', 'js/ui/vline.js', 'js/ui/wintable.js', 'js/ui/zoom.js',
  'js/vendor/jspdf.umd.min.js', 'js/vendor/svg2pdf.umd.min.js',
  'fonts/LiberationSans-Regular.ttf', 'fonts/LiberationSans-Bold.ttf', 'fonts/LiberationSans-Italic.ttf', 'fonts/LiberationSans-BoldItalic.ttf',
  'fonts/LiberationSerif-Regular.ttf', 'fonts/LiberationSerif-Bold.ttf', 'fonts/LiberationSerif-Italic.ttf', 'fonts/LiberationSerif-BoldItalic.ttf'];
const fullUrl = f => new URL(f, location).href;
const KNOWN = new Map(FILES.map(f => [fullUrl(f), f]).concat([[fullUrl('index.html'), './']]));      // địa chỉ đầy đủ -> tên trong FILES

/* ---------- bộ đã lưu ---------- */
// So dấu ETag của từng file với bản đang lưu (chỉ hỏi phần đầu, không tải nội dung); có file khác thì tải lại cả bộ
async function refresh(){
  const c = await caches.open(STORE), tag = r => (r && r.headers.get('etag') || '').replace(/^W\//, '');
  const same = await Promise.all(FILES.map(async f => {
    const old = tag(await c.match(f));
    return old && old === tag(await fetch(f, { method:'HEAD', cache:'no-cache' }));
  }));
  if (!same.every(Boolean)) await c.addAll(FILES.map(f => new Request(f, { cache:'no-cache' })));
}
async function dropUnlisted(){                       // file của bản trước, giờ không còn trong FILES
  const c = await caches.open(STORE), keep = new Set(FILES.map(fullUrl));
  await Promise.all((await c.keys()).filter(r => !keep.has(r.url)).map(r => c.delete(r)));
}
self.addEventListener('install', e => e.waitUntil(refresh().then(() => self.skipWaiting())));       // chưa lưu đủ bộ thì coi như chưa cài, lần mở sau cài lại
self.addEventListener('activate', e => e.waitUntil(dropUnlisted().then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'refresh') e.waitUntil(refresh().catch(() => {})); });      // app gửi mỗi lần mở; đang mất mạng thì thôi

/* ---------- trả lời từng request ---------- */
const from = new Map();                              // id trang -> 'server' | 'store': trang đó được mở từ đâu
let cutAt = 0;                                       // lúc gần nhất đang tải dở một trang từ máy chủ thì đứt; trang mở trong AFTER_CUT ms sau đó dùng bộ đã lưu
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), f = KNOWN.get(u.origin + u.pathname);
  if (f && e.request.method === 'GET') e.respondWith(answer(e, f));
});
async function answer(e, f){
  const page = e.request.mode === 'navigate', id = page ? e.resultingClientId : e.clientId;         // tải lại trang thì clientId là trang CŨ
  const saved = await caches.match(fullUrl(f), { cacheName:STORE });
  const use = () => { if (page) from.set(id, 'store'); return saved; };
  if (saved && (page ? Date.now() - cutAt < AFTER_CUT : from.get(id) === 'store')) return use();
  const net = fetch(e.request), late = new Promise(ok => { if (page) setTimeout(ok, PATIENCE); });
  try {
    const r = await Promise.race([net, late]);
    if (r && r.status < 500){ if (page) from.set(id, 'server'); return r; }
  } catch(_){ /* mất mạng */ }
  if (!saved || e.request.signal.aborted) return net;                    // chưa lưu được bộ nào, hoặc người dùng đã bỏ trang này: trình duyệt tự xử lý như thường
  if (from.get(id) !== 'server' || !/^js\/(?!vendor\/)/.test(f)) return use();      // file css, font, thư viện PDF thì lấy bản đã lưu là được
  cutAt = Date.now();                                                    // trang từ máy chủ mà thiếu một file js của app: các file kia có thể đã là bản mới, không ghép file cũ vào
  if (f === 'js/boot.js') return new Response('location.reload()', { headers:{ 'content-type':'text/javascript' } });
  const c = await self.clients.get(id); if (c) c.postMessage('reload');  // module thì không trả lời thay được (thiếu tên nó phải export): để nó hỏng, js/boot.js mở lại trang
  return Response.error();
}
