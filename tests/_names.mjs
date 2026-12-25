// Bảng tên phẳng cho test. App là nhiều module, mỗi module export vài tên; test thì cần gọi bất cứ thao tác nào và đọc trạng thái bằng tên ngắn
// (addRoot(), nodes, sel, dirty…). File này gộp mọi tên các module export, và mọi trường của các vật giữ trạng thái, vào một chỗ:
// _node.mjs gắn chúng lên vật A trong Node, _browser.mjs gắn lên window của trang.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const JS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'js');
// Mọi module của các lớp này, dạng 'core/doc.js'
export function modulesOf(...layers){
  return layers.flatMap(l => fs.readdirSync(path.join(JS, l)).filter(f => f.endsWith('.js')).sort().map(f => l + '/' + f));
}

// mods: { 'core/doc.js': <module>, … }. Hàm này được gửi nguyên văn vào trang, nên bên trong chỉ được dùng tham số.
export function defineNames(A, mods){
  const name = (k, get, set) => Object.defineProperty(A, k, { configurable: true, get, set });
  Object.keys(mods).forEach(f => Object.keys(mods[f]).forEach(k => name(k, () => mods[f][k], () => { throw new Error(k + ' is an export of ' + f + ', a test cannot replace it'); })));
  const { D, V, session } = mods['app/state.js'], { H } = mods['app/store.js'];
  [D, V, session, H].forEach(o => Object.keys(o).forEach(k => name(k, () => o[k], v => { o[k] = v; })));
}
