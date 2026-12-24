// Hạ tầng test dùng chung: server tĩnh phục vụ public/ + mở Chromium qua Playwright.
// Chạy: npm test (cần `npm i` để có playwright). Có thể trỏ tới bản cài sẵn bằng
//   PW_MODULE=<đường dẫn playwright-core/index.mjs> PW_CHROMIUM=<đường dẫn chromium>
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineNames, modulesOf } from './_names.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
               '.json': 'application/json', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.png': 'image/png' };

// Header của bản deploy (public/_headers, khối "/*"): test chạy dưới đúng chính sách CSP đó
const HEADERS = {};
try{ fs.readFileSync(path.join(root, '_headers'), 'utf8').split('\n').forEach(l => { const m = /^\s+([\w-]+):\s*(.+)$/.exec(l); if (m) HEADERS[m[1]] = m[2]; }); }catch(_){/**/}

// port: cổng cố định (mặc định cổng trống bất kỳ). hook(đường dẫn, req, res) chạy trước cho mỗi request; trả về true = đã tự trả lời
export function startServer(port, hook){
  return new Promise(function(resolve){
    const srv = http.createServer(function(req, res){
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p === '/') p = '/index.html';
      if (hook && hook(p, req, res)) return;
      if (p === '/favicon.ico'){ res.writeHead(204); res.end(); return; }
      const f = path.join(root, p);
      if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); res.end(); return; }
      res.writeHead(200, { ...HEADERS, 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    });
    srv.listen(port || 0, '127.0.0.1', function(){ resolve({ srv, url: 'http://127.0.0.1:' + srv.address().port + '/' }); });
  });
}

// Gắn mọi tên của app lên window sau mỗi lần trang mở (xem _names.mjs): page.evaluate gọi thẳng addRoot(), đọc nodes, sel… như trong code của app.
// Module đã được app nạp nên import() ở đây trả về đúng những module đang chạy, không phải một bản khác. undo / redo là phím tắt, như người dùng bấm.
const FILES = modulesOf('core', 'platform', 'app', 'ui');
const addNames = `Promise.all(${JSON.stringify(FILES)}.map(f => import(new URL('js/' + f, document.baseURI).href).then(m => [f, m]))).then(list => {
  (${defineNames})(window, Object.fromEntries(list));
  const press = (key) => () => { document.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true })); };
  Object.defineProperties(window, { undo: { configurable: true, value: press('z') }, redo: { configurable: true, value: press('y') } });
})`;
export function withNames(page){
  ['goto', 'reload'].forEach(k => { const go = page[k].bind(page); page[k] = async (...a) => { const r = await go(...a); await page.evaluate(addNames); return r; }; });
  return page;
}

export async function openApp(opts){
  opts = opts || {};
  const pw = await import(process.env.PW_MODULE || 'playwright');
  const { srv, url } = await startServer();
  const browser = await pw.chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
  // Service worker (sw.js) chỉ có việc ở offline.test.mjs; suite khác chặn nó, vì page.route không thấy request đi qua service worker
  const page = withNames(await browser.newPage({ viewport: { width: opts.width || 1400, height: opts.height || 900 }, serviceWorkers: 'block' }));
  // Chromium headless không bao giờ trả lời hộp xin quyền Local Font Access và hộp chọn nơi lưu -> gỡ hai API; test nào cần thì tự mock
  await page.addInitScript(() => { window.queryLocalFonts = undefined; window.showSaveFilePicker = undefined; });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(url + 'index.html' + (opts.hash != null ? opts.hash : '#flow'));   // mặc định vào thẳng module Luồng duyệt (bỏ qua landing)
  return { page, errors, browser, url, close: async function(){ await browser.close(); srv.close(); } };
}

// In kết quả PASS/FAIL và thoát với mã lỗi nếu có FAIL
export function finish(R){
  console.log(R.join('\n'));
  const bad = R.filter(r => r.startsWith('FAIL')).length;
  console.log((R.length - bad) + '/' + R.length + ' passed');
  process.exit(bad ? 1 : 0);
}
