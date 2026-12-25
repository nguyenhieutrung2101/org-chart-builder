// Luật giữa các file của app, đọc thẳng từ mã nguồn, không cần trình duyệt. `npm run check` chạy bộ này ngay sau khi so kiểu (tsc).
//   Lớp            ui -> app -> platform, core. Lớp trên import lớp dưới, không có chiều ngược lại, không có vòng. app cần màn hình thì gọi qua port
//   Ghi tài liệu   chỉ core/ được lấy W. Hàm của core/ dùng W, hoặc gọi hàm dùng W, là hàm ghi: ui không được lấy nó mà phải gọi một thao tác trong
//                  app/, để thay đổi nào cũng nằm trong mutate(). Còn D thì chỉ đọc, phần đó do kiểu giữ (tests/readonly.js)
//   Trình duyệt    core/ và app/ không đụng tới, và không module nào làm gì lúc được import
//   Gọn            tên nào export ra cũng có nơi dùng, module nào cũng có trong danh sách tải của index.html và của sw.js
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JS, modulesOf } from './_names.mjs';
import { finish } from './_browser.mjs';
const R = []; const check = (n, ok, x) => R.push((ok ? 'PASS' : 'FAIL') + '  ' + n + (x ? '  → ' + x : ''));

const MAY = { core: ['core'], platform: ['platform'], app: ['app', 'platform', 'core'], ui: ['ui', 'app', 'platform', 'core'], 'main.js': ['ui', 'app', 'platform', 'core'] };
const BROWSER = ['document', 'window', 'localStorage', 'sessionStorage', 'indexedDB', 'navigator', 'location', 'history', 'alert', 'confirm', 'prompt', 'fetch', 'requestAnimationFrame', 'matchMedia', 'getComputedStyle'];
const IMPORT = /^import \{([^}]*)\} from '([^']+)';/gm;       // dạng import duy nhất app dùng

// Bỏ ghi chú, chuỗi và biểu thức chính quy: tên nào còn lại cũng là mã thật
const TEXT = /\/\*[\s\S]*?\*\/|\/\/.*|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|(?<=(?:[(,=:[!&|?{};+]|return)\s*)\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/[a-z]*/g;
const codeOf = src => src.replace(/^\/\*.*?\*\/ */gm, '').replace(TEXT, s => s.replace(/[^\n]+/g, ' '));
const namesIn = code => new Set(code.match(/(?<![\w$.])[A-Za-z_$][\w$]*/g));
const list = s => s.split(',').map(x => x.trim()).filter(Boolean);
// Những tên mà một câu ở ngoài cùng khai báo: function f(…){…} là f, const a = 1, b = [2, 3] là a và b, export { a, b } cũng là a và b
function declared(stmt){
  let [, kind, rest] = /^(?:export )?(?:async )?(function|class|const|let|(?=\{))\s*([\s\S]*)/.exec(stmt) || [];
  if (kind === '') return list(rest.replace(/[{};]/g, ''));
  if (!kind) return [];
  for (let s; (s = rest.replace(/[([{][^()[\]{}]*[)\]}]/g, ' ')) !== rest;) rest = s;
  return (kind === 'const' || kind === 'let' ? list(rest) : [rest]).map(x => /^[\w$]+/.exec(x)[0]);
}

function read(f, src){
  const code = codeOf(src), m = { names: namesIn(code), from: [], exports: [], parts: new Map() };
  for (const [, names, file] of src.matchAll(IMPORT)) list(names).forEach(s => { const [name, as] = s.split(' as '); m.from.push({ to: path.posix.join(path.posix.dirname(f), file), name, as: as || name }); });
  m.odd = (code.match(/(?<![\w$.])import\b/g) || []).length !== [...src.matchAll(IMPORT)].length;
  // Từng câu ngoài cùng (dòng bắt đầu ở cột 0): khai báo gì, nhắc tới những tên nào
  code.split(/^(?=[^\s})\]])/m).forEach(p => {
    const names = declared(p), out = p.startsWith('export ');
    if (out){ m.exports.push(...names); if (!names.length) m.odd = true; }
    if (!/^export \{/.test(p)) names.forEach(n => m.parts.set(n, namesIn(p)));
  });
  return m;
}

// files: { 'core/doc.js': mã nguồn, … }. Trả về mọi chỗ sai, dạng 'luật: chỗ sai'
function look(files){
  const mods = Object.fromEntries(Object.keys(files).map(f => [f, read(f, files[f])])), all = Object.keys(mods), out = [];
  const layer = f => f.split('/')[0], used = new Set(all.flatMap(f => mods[f].from.map(i => i.to + ':' + i.name)));
  // Đường từ một tên tới W, ví dụ placeRole > editCell > W; null = tên này không ghi gì
  function writes(f, name, seen = new Set()){
    if (f === 'core/doc.js' && name === 'W') return name;
    if (!mods[f] || !mods[f].parts.has(name) || seen.has(f + name) || (f === 'core/doc.js' && name === 'D')) return null;
    seen.add(f + name);
    for (const n of mods[f].parts.get(name)){
      const i = mods[f].from.find(x => x.as === n), way = i ? writes(i.to, i.name, seen) : writes(f, n, seen);
      if (way) return name + ' > ' + way;
    }
    return null;
  }
  const state = {};
  function walk(f, trail){                              // gặp lại file đang đi dở = vòng
    if (state[f] === 'open') out.push('cycle: ' + [...trail.slice(trail.indexOf(f)), f].join(' > '));
    if (state[f] || !mods[f]) return;
    state[f] = 'open'; new Set(mods[f].from.map(i => i.to)).forEach(to => walk(to, [...trail, f])); state[f] = 'done';
  }
  for (const f of all){
    const m = mods[f], L = layer(f);
    if (m.odd) out.push('form: ' + f + ' has an import or export this suite cannot read');
    m.from.forEach(i => {
      const what = f + ' takes ' + i.name + ' from ' + i.to, way = layer(i.to) === 'core' && writes(i.to, i.name);
      if (!mods[i.to] || !mods[i.to].exports.includes(i.name)) out.push('form: ' + what + ', which does not have it');
      if (!MAY[L].includes(layer(i.to))) out.push('layer: ' + what);
      if (way && (L === 'ui' || (L !== 'core' && (i.name === 'W' || m.exports.includes(i.as))))) out.push('write: ' + what + ' (' + way + ')');
    });
    if (L === 'core' || L === 'app') BROWSER.filter(n => m.names.has(n)).forEach(n => out.push('browser: ' + f + ' uses ' + n));
    m.exports.filter(n => !used.has(f + ':' + n) && !inTests.has(n)).forEach(n => out.push('unused: ' + n + ' in ' + f));
    walk(f, []);
  }
  return out;
}

const here = path.dirname(fileURLToPath(import.meta.url)), MODULES = modulesOf('core', 'platform', 'app', 'ui');
const inTests = new Set(fs.readdirSync(here).filter(f => f !== 'layers.test.mjs').map(f => fs.readFileSync(path.join(here, f), 'utf8')).join('\n').match(/[\w$]+/g));
const FILES = Object.fromEntries([...MODULES, 'main.js'].map(f => [f, fs.readFileSync(path.join(JS, f), 'utf8')]));

const found = look(FILES), say = rule => found.filter(x => x.startsWith(rule + ':')).join(' · ');
const stray = fs.readdirSync(JS, { recursive: true }).map(f => f.split(path.sep).join('/')).filter(f => !f.startsWith('vendor') && !['core', 'platform', 'app', 'ui', 'main.js', 'boot.js', ...MODULES].includes(f));
check('every script belongs to one of the four layers', !stray.length, stray.join(' '));
check('imports and exports are written in the one form this suite reads, and every imported name exists', !say('form'), say('form'));
check('each layer imports only from the layers below it', !say('layer'), say('layer'));
check('no circular imports', !say('cycle'), say('cycle'));
check('only core/ writes the document: no other layer takes W, and the screen takes no function that writes', !say('write'), say('write'));
check('core/ and app/ never touch the browser', !say('browser'), say('browser'));
check('every exported name is used by another file or by a test', !say('unused'), say('unused'));

const wakes = [];
for (const f of MODULES) await import(pathToFileURL(path.join(JS, f))).catch(e => wakes.push(f + ': ' + e.message));
check('modules only declare things: all of them load without a page', !wakes.length, wakes.join(' · '));

const site = f => fs.readFileSync(path.join(JS, '..', f), 'utf8'), page = [...site('index.html').matchAll(/rel="modulepreload" href="js\/([^"]+)"/g)].map(m => m[1]);
const lost = [...MODULES.filter(f => !page.includes(f)).map(f => f + ' is not in index.html'), ...MODULES.filter(f => !site('sw.js').includes("'js/" + f + "'")).map(f => f + ' is not in sw.js'),
  ...page.filter((f, i) => !MODULES.includes(f) || page.indexOf(f) !== i).map(f => f + ' should not be in index.html (again)')];
check('index.html preloads every module once and sw.js keeps every module for offline use', !lost.length, lost.join(' · '));
const { STR } = await import(pathToFileURL(path.join(JS, 'platform/strings.js')));
const nameless = [...site('index.html').matchAll(/data-i18n(?:-\w+)?="([^"]*)"/g)].map(m => m[1]).filter(k => !(k in STR.vi) || !(k in STR.en));
check('every text named in index.html is in the dictionary, in both languages', !nameless.length, nameless.join(' '));
const broken = ['js/boot.js', 'sw.js'].map(f => { try{ new vm.Script(site(f)); return ''; }catch(e){ return f + ': ' + e.message; } }).filter(Boolean);
check('the two classic scripts, boot.js and sw.js, are valid JavaScript', !broken.length, broken.join(' · '));

// Chính bộ này còn bắt được lỗi không: cố ý làm sai trên bản đọc trong bộ nhớ, mỗi lần một chỗ, và đúng luật đó phải lên tiếng
const add = (f, line) => ({ [f]: line + '\n' + FILES[f] }), put = (f, a, b) => ({ [f]: FILES[f].replace(a, b) });
const WRONG = {
  'layer: core takes from platform': add('core/org.js', "import { t } from '../platform/lang.js';"),
  'layer: app takes from ui': add('app/org.js', "import { toast } from '../ui/dom.js';"),
  'cycle: schema and doc': add('core/schema.js', "import { D } from './doc.js';"),
  'write: ui takes W': add('ui/org.js', "import { W } from '../core/doc.js';"),
  'write: app takes W': add('app/org.js', "import { W } from '../core/doc.js';"),
  'write: ui takes a command of core': add('ui/rules.js', "import { placeRole } from '../core/rules.js';"),
  'write: app hands a command of core on': { ...add('app/rules.js', 'export { placeRole };'), ...add('ui/rules.js', "import { placeRole } from '../app/rules.js';") },
  'write: a function the screen reads with starts to write': put('core/doc.js', 'export function starredNodes(){', 'export function starredNodes(){ newId("n");'),
  'browser: core reads the page': put('core/org.js', 'export function subCount(id){', 'export function subCount(id){ document.title = id;'),
  'unused: an export nobody takes': add('core/org.js', 'export function nobodyTakesThis(){}'),
  'form: import *': add('ui/org.js', "import * as all from '../app/state.js';"),
  'form: import()': put('ui/org.js', 'export function initOrg(){', "export function initOrg(){ import('../app/state.js');"),
  'form: a name that is not there': add('ui/org.js', "import { nope } from '../app/state.js';")
};
const missed = Object.keys(WRONG).filter(k => { const x = look({ ...FILES, ...WRONG[k] }); return !x.length || x.some(s => s.split(':')[0] !== k.split(':')[0]); });
const words = look({ ...FILES, ...add('core/org.js', "// document, W, import\n/* window */ const note = 'fetch(document)', re = /[/]window'/;") });
check('each of these rules notices a deliberate violation, and words in comments, strings and patterns do not count', !missed.length && !words.length, [...missed, ...words].join(' · '));
finish(R);
