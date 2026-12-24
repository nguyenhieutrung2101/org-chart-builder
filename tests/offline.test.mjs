// Dùng app khi mất mạng (public/sw.js), và lời báo khi app không khởi động được (public/js/boot.js). Mỗi phần có một máy chủ riêng đổi được trạng thái: chạy bản mới, trả lỗi, trả lời chậm, tắt hẳn.
// Mỗi file máy chủ gửi đi đều mang dấu của bản deploy, nên biết được một trang có trộn hai bản với nhau hay không.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { openApp, startServer, withNames, finish } from './_browser.mjs';
const { browser, page: first, close } = await openApp(); await first.close();
const R = []; const check = (n, ok, x) => R.push((ok ? 'PASS' : 'FAIL') + '  ' + n + (x ? '  → ' + x : ''));
const errors = [], root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

// ---- danh sách file trong sw.js phải đủ ----
const FILES = eval(/const FILES = (\[[\s\S]*?\]);/.exec(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'))[1]);
const onDisk = fs.readdirSync(root, { recursive: true, withFileTypes: true }).filter(d => d.isFile()).map(d => path.relative(root, path.join(d.parentPath || d.path, d.name)).split(path.sep).join('/'))
  .filter(f => !/^(_headers|sw\.js)$|(^|\/)(LICENSE[^/]*|README\.md)$/.test(f)).map(f => f === 'index.html' ? './' : f);
const missing = onDisk.filter(f => !FILES.includes(f)), extra = FILES.filter(f => !onDisk.includes(f));
check('sw.js lists every file the app needs, and no file that does not exist', !missing.length && !extra.length && FILES.length === new Set(FILES).size, JSON.stringify({ missing, extra, n: FILES.length }));

// server: { build, down, cut (biểu thức: các file bị đứt kết nối giữa chừng), slow (ms, chỉ trang chính), bad(đường dẫn) -> mã lỗi, sw(chữ của sw.js) }; log = các request đã tới máy chủ, opened = số lần trang chính được hỏi để mở
async function part(name, fn){
  const S = { build: 'v1', down: false, cut: null, slow: 0, bad: () => 0, sw: null, log: [], opened: 0 };
  const { srv, url } = await startServer(0, (p, req, res) => {
    S.log.push(req.method + ' ' + p); if (req.headers['sec-fetch-mode'] === 'navigate') S.opened++;
    if (S.down || (S.cut && S.cut.test(p))){ req.socket.destroy(); return true; }
    const f = path.join(root, p), code = S.bad(p); if (code){ res.writeHead(code); res.end('broken'); return true; }
    if (!fs.existsSync(f) || (p === '/sw.js' && !S.sw)) return false;
    let body = fs.readFileSync(f); if (p === '/sw.js') body = Buffer.from(S.sw(body.toString())); if (/^\/js\/(?!vendor\/).*\.js$/.test(p)) body = Buffer.concat([body, Buffer.from('\n(window.__builds = window.__builds || []).push("' + S.build + '");\n')]);
    if (p === '/index.html') body = Buffer.from(body.toString().replace('<head>', '<head><meta name="build" content="' + S.build + '">'));
    const tag = '"' + crypto.createHash('sha1').update(body).digest('hex') + '"', head = { etag: tag, 'cache-control': 'public, max-age=0, must-revalidate', 'content-type': { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf' }[path.extname(f)] || 'text/plain',
      'content-security-policy': /Content-Security-Policy: (.+)/.exec(fs.readFileSync(path.join(root, '_headers'), 'utf8'))[1] };
    const send = () => { if (req.headers['if-none-match'] === tag){ res.writeHead(304, head); res.end(); } else { res.writeHead(200, { ...head, 'content-length': body.length }); res.end(req.method === 'HEAD' ? undefined : body); } };
    if (S.slow && p === '/index.html') setTimeout(send, S.slow); else send();
    return true;
  });
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } }); ctx.setDefaultTimeout(15000);
  await ctx.addInitScript(() => { window.queryLocalFonts = undefined; window.showSaveFilePicker = undefined; localStorage.setItem('ob_lang', 'vi'); });
  const page = withNames(await ctx.newPage()); page.on('pageerror', e => { if (!S.cut) errors.push(name + ': ' + e.message); }); page.on('dialog', d => d.accept());
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(name + ': ' + m.text()); });
  const ready = () => page.evaluate(() => navigator.serviceWorker.ready.then(() => navigator.serviceWorker.controller || new Promise(ok => navigator.serviceWorker.addEventListener('controllerchange', ok))).then(() => 1));
  // bản deploy của trang đang mở: của index.html và của từng file js đã chạy
  const build = () => page.evaluate(() => { const b = new Set([document.querySelector('meta[name=build]').content].concat(window.__builds)); return [...b].join('+') + ' x' + window.__builds.length + (document.getElementById('ver').textContent ? '' : ' no version'); });
  const stored = (want) => page.evaluate(async (w) => { for (let i = 0; i < 300; i++){ const r = await (await caches.open('orgbuilder')).match('./'); if (r && (await r.text()).includes('content="' + w + '"')) return; await new Promise(ok => setTimeout(ok, 50)); } throw new Error('the stored copy never became ' + w); }, want);
  try { await fn({ S, page, url, ready, build, stored }); } catch (e) { check(name + ': ran to the end', false, e.message.split('\n')[0]); }
  await ctx.close(); srv.closeAllConnections(); srv.close();
}
const N = FILES.filter(f => /^js\/(?!vendor\/)/.test(f)).length;
const until = async (ok) => { for (let i = 0; i < 600 && !ok(); i++) await new Promise(r => setTimeout(r, 25)); };      // chờ tới khi đúng, không chờ một số ms cố định: máy CI chậm hơn máy này

await Promise.all([
part('offline', async ({ S, page, url, ready, build }) => {
  await page.goto(url + '#flow'); await ready();
  const kept = await page.evaluate(() => caches.open('orgbuilder').then(c => c.keys()).then(k => k.map(r => new URL(r.url).pathname.slice(1)))), online = await build();
  check('the first visit stores the whole app on this machine', online === 'v1 x' + N && kept.length === FILES.length && FILES.every(f => kept.includes(f === './' ? '' : f)), online + ', ' + kept.length + ' files');
  await page.evaluate(() => { addRoot(); mutate(null, () => { nodes.get(rootIds[0]).title = 'Tổng giám đốc'; doc.header = 'OFFLINE'; }); });
  await page.waitForFunction(() => drafts.timer === null && draftId !== null); await page.evaluate(() => draftStore('readonly', st => st.count()));      // nháp đã nằm trong kho
  S.down = true; S.log.length = 0;
  await page.goto(url + 'index.html'); const off = await build(), card = await page.waitForFunction(() => !document.getElementById('draftCard').hidden).then(() => true, () => false);
  check('server unreachable: the app opens from the stored copy, and still offers the unsaved work', off === 'v1 x' + N && card, off + ', draft offered: ' + card);
  await page.click('#draftRows button'); await page.evaluate(() => { showModule('doc'); });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bPdf')]), pdf = fs.readFileSync(await dl.path());
  const fonts = [...new Set(pdf.toString('latin1').match(/LiberationSans[\w-]*/g) || [])];
  check('server unreachable: the PDF is made too, with its fonts', dl.suggestedFilename() === 'OFFLINE.pdf' && pdf.subarray(0, 5).toString() === '%PDF-' && fonts.length === 4, dl.suggestedFilename() + ', ' + pdf.length + ' bytes, ' + fonts.join(' '));
  S.down = false; const other = await page.evaluate(() => fetch('nothing-here.txt').then(r => r.status)); check('anything that is not a file of the app goes straight to the server', other === 404 && S.log.includes('GET /nothing-here.txt'), String(other));
}),
part('new version', async ({ S, page, url, ready, build, stored }) => {
  const asked = () => S.log.filter(x => /^HEAD /.test(x)).length;
  const compare = () => page.context().serviceWorkers()[0].evaluate(() => refresh().catch(() => {}));       // một lượt so sánh nữa, chờ được tới lúc nó xong hẳn
  await page.goto(url + '#flow'); await ready(); S.log.length = 0;
  await page.reload(); await until(() => asked() >= FILES.length); const onOpen = asked(); await compare();
  const quiet = S.log.filter(x => /^GET \/(fonts|js\/vendor)\//.test(x)).length;
  check('nothing new on the server: the stored copy is compared, not downloaded again', !quiet && onOpen === FILES.length, onOpen + ' HEAD, ' + quiet + ' downloads');
  S.build = 'v2'; await page.reload(); const now = await build(); check('a new version on the server shows on the very next load, never the stored one', now === 'v2 x' + N, now);
  await stored('v2'); S.down = true; await page.reload(); const off = await build(); check('and it replaces the stored copy: unreachable again, the new version opens', off === 'v2 x' + N, off);
  S.down = false; S.build = 'v3'; S.bad = (p) => /Serif-Bold\.ttf/.test(p) ? 500 : 0; await page.reload(); const half = await build(); await compare();
  S.down = true; await page.reload(); const kept = await build(); check('when one file of a newer version cannot be fetched, the stored copy stays whole: no mix of two versions', half === 'v3 x' + N && kept === 'v2 x' + N, half + ' then ' + kept);
  S.down = false; S.bad = () => 503; await page.reload(); const err = await build(); check('a server that answers with an error counts as unreachable', err === 'v2 x' + N, err);
}),
part('cut off while loading', async ({ S, page, url, ready, build, stored }) => {
  S.sw = (x) => x + "\nself.addEventListener('message', e => { if (e.data === 'a while later'){ cutAt -= AFTER_CUT; e.ports[0].postMessage(1); } });"; await page.goto(url + '#flow'); await ready(); S.build = 'v2'; S.cut = /\/app\/flow\.js$/; S.opened = 0;
  await page.reload().catch(() => {}); await page.waitForFunction((n) => document.readyState === 'complete' && (window.__builds || []).length === n, N, { timeout: 15000 }).catch(() => {}); const one = await build().catch(e => e.message.split('\n')[0]);
  check('the connection drops while a newer version is loading: the stored copy opens instead, no mix of two versions', one === 'v1 x' + N && S.opened === 1, one + ', asked the server for the page ' + S.opened + ' time(s)');
  S.cut = null; await page.reload(); await stored('v2'); await page.reload(); const two = await build(); check('and the newer version opens as soon as it has been stored', two === 'v2 x' + N && S.opened === 1, two + ', ' + S.opened + ' time(s)');
  S.build = 'v3'; await page.evaluate(() => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => ok(1); navigator.serviceWorker.controller.postMessage('a while later', [c.port2]); })); await page.reload(); const three = await build(); check('and a while later pages come from the server again', three === 'v3 x' + N && S.opened === 2, three + ', ' + S.opened + ' time(s)');
}),
part('cut off at the first script', async ({ S, page, url, ready, build }) => {              // boot.js không phải module: sw.js trả lời thay nó bằng lệnh mở lại trang
  await page.goto(url + '#flow'); await ready(); S.build = 'v2'; S.cut = /\/js\/boot\.js$/; S.opened = 0;
  await page.reload().catch(() => {}); await page.waitForFunction((n) => document.readyState === 'complete' && (window.__builds || []).length === n, N, { timeout: 15000 }).catch(() => {}); const one = await build().catch(e => e.message.split('\n')[0]);
  check('the same when the very first script is the one that is lost', one === 'v1 x' + N && S.opened === 1 && page.url().endsWith('#flow'), one + ', ' + S.opened + ' time(s), ' + page.url());
}),
part('shorter list', async ({ S, page, url, ready }) => {                                      // bản cũ có một file mà bản mới đã bỏ
  const OLD = 'fonts/LICENSE-liberation', has = () => page.evaluate(() => caches.open('orgbuilder').then(c => c.keys()).then(k => k.map(r => new URL(r.url).pathname.slice(1)))); S.sw = (x) => x.replace("'./',", "'./', '" + OLD + "',");
  await page.goto(url + '#flow'); await ready(); const before = await has(); S.sw = null; await page.reload(); let after = before;
  for (let i = 0; i < 80 && after.includes(OLD); i++){ await page.waitForTimeout(50); after = await has(); }
  check('a file that a newer version no longer has leaves the stored copy', before.length === FILES.length + 1 && before.includes(OLD) && after.length === FILES.length && !after.includes(OLD), before.length + ' then ' + after.length);
}),
part('slow server', async ({ S, page, url, ready, build }) => {
  await page.goto(url + '#flow'); await ready(); S.build = 'v2'; S.slow = 20000;
  const s = Date.now(); await page.reload(); const ms = Date.now() - s, b = await build();
  check('no answer from the server within 4 seconds: the stored copy opens, every file from the same version', b === 'v1 x' + N && ms > 3500 && ms < 9000, b + ' after ' + ms + ' ms');
})
]);

// ---- app không khởi động được: phải nói ra, không được để trang trắng hay một màn hình không bấm được ----
const boot = async (lang, prep, address) => {
  const ctx = await browser.newContext({ serviceWorkers: 'block' }), page = await ctx.newPage(); let S = {}, srv = null, url = address;
  if (!address){ ({ srv, url } = await startServer(0, (p, req, res) => S.answer ? S.answer(p, res) : false)); S = prep; }
  await page.addInitScript((l) => { try { localStorage.setItem('ob_lang', l); } catch (_) {} }, lang);
  await page.goto(url); await page.waitForSelector('#bootMsg', { timeout: 4000 }).catch(() => {}); await page.waitForTimeout(100);
  const r = await page.evaluate(() => { const m = document.getElementById('bootMsg'), b = m && m.getBoundingClientRect(); return { txt: m ? m.textContent : '', seen: !!m && getComputedStyle(m).visibility === 'visible' && b.width > 200 && b.top >= 0 && b.bottom <= innerHeight, rest: [...document.body.children].filter(e => e !== m && getComputedStyle(e).visibility !== 'hidden').length, started: !!document.documentElement.dataset.mod }; });
  await ctx.close(); if (srv){ srv.closeAllConnections(); srv.close(); } return r;
};
const fail = (file, code, body) => ({ answer: (p, res) => { if (p !== file) return false; res.writeHead(code, { 'content-type': 'text/javascript' }); res.end(body); return true; } });
const [lost, bad, disk, fine] = await Promise.all([boot('vi', fail('/js/core/org.js', 404, '')), boot('en', fail('/js/core/org.js', 200, 'export const x = ;')), boot('en', null, 'file://' + root + '/index.html'),
  boot('vi', { answer: (p, res) => { if (p !== '/js/boot.js') return false; res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(fs.readFileSync(path.join(root, 'js/boot.js')) + ';window.dispatchEvent(new ErrorEvent("error", { message: "lỗi của một tiện ích" }));'); return true; } })]);
const told = (r) => r.seen && r.rest === 0 && !r.started;
check('a file of the app is missing: the page says so, in the language used last, instead of staying blank', told(lost) && /Không tải được đủ các file/.test(lost.txt), JSON.stringify(lost));
check('a browser that cannot run the code: the page says to update it and shows the error', told(bad) && /Update the browser .* Error: .*SyntaxError/.test(bad.txt), JSON.stringify(bad));
check('index.html opened straight from the disk: the page explains how to open the app', told(disk) && /cannot be opened straight from a file/.test(disk.txt) && /npx serve public/.test(disk.txt), JSON.stringify(disk));
check('an unrelated error before the app has started leaves no message on top of a running app', fine.started && !fine.seen && fine.rest > 0, JSON.stringify(fine));
check('no page errors', errors.length === 0, errors.slice(0, 4).join(' | '));
await close();
finish(R);
