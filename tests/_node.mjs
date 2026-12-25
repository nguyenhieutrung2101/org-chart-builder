// App chạy thẳng trong Node. core/, platform/ và app/ là module thuần nên không cần trình duyệt hay DOM giả; ui/ không nạp, và những chỗ lớp app
// gọi lên màn hình (port) thì được ghi lại vào toasts, downloads. Mỗi loadApp() là một app riêng: tài liệu, lịch sử, ngôn ngữ của riêng nó.
import { registerHooks } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { JS, defineNames, modulesOf } from './_names.mjs';

// Node giữ một bản cho mỗi địa chỉ module. Nạp với đuôi ?app=N, và truyền đuôi đó sang mọi module được import tiếp, thì mỗi N là một bộ module mới
registerHooks({ resolve(spec, ctx, next){
  const r = next(spec, ctx), m = /\?app=\d+$/.exec(ctx.parentURL || '');
  return m && r.url.startsWith('file:') && !r.url.includes('?') ? { ...r, url: r.url + m[0] } : r;
} });
const FILES = modulesOf('core', 'platform', 'app');
let count = 0;

export async function loadApp(){
  const tag = '?app=' + (++count), mods = {}, A = { toasts: [], downloads: [] };
  for (const f of FILES) mods[f] = await import(pathToFileURL(path.join(JS, f)) + tag);
  defineNames(A, mods);
  Object.assign(A.port, { say: s => { A.toasts.push(String(s)); }, download: name => { A.downloads.push(name); }, select: id => { A.sel = id; } });
  A.select = A.port.select;
  A.mod = 'flow'; A.tblCollapsed = false;                       // đang đứng ở tab Sơ đồ, bảng phân cấp đang mở
  return A;
}

// PRNG có seed (mulberry32) để fuzz lặp lại được
export function rng(seed){
  let a = seed >>> 0;
  return function(){ a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
