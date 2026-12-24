// Tốc độ app phải giữ; vượt mức là CI báo đỏ. Thời gian gồm tính toán, dựng DOM và dàn trang.
//   - Mỗi phím gõ, mỗi lần chọn box trên sơ đồ 1.000 box, và mỗi phím gõ trong bảng 5.000 Fund Center: dưới 16 ms (một khung hình).
//   - Undo, vẽ lại cả màn hình đang mở: dưới 50 ms.
//   - Mở tab Luồng duyệt với 1.000 box, 300 nhóm, 5.000 Fund Center, lần đầu cũng như mở lại sau khi có thay đổi: dưới 300 ms.
// Đó là số trên máy chuẩn, máy làm xong việc mẫu machine() trong REF ms. Máy chậm hơn thì mức nới đúng theo tỉ lệ, máy nhanh hơn thì giữ nguyên mức.
// Vượt mức thì đo lại, tối đa 3 lần: chậm vì máy đang bận thì lần sau hết, chậm vì code thì lần nào cũng chậm. Quá 3 lần mức thì khỏi đo lại.
// File đo có cả 1.000 box lẫn 5.000 Fund Center. Chạy riêng một mình (run.mjs chạy từng suite một). `SLOW=4 node tests/speed.test.mjs` hãm CPU 4 lần, để thử chính cách nới mức.
import { openApp, withNames, finish } from './_browser.mjs';
const REF = 45, KEY = 16, ACT = 50, OPEN = 300;
const app = await openApp(); const R = [], errors = app.errors;
async function newPage(){
  const p = await app.browser.newPage({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  if (process.env.SLOW) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
  p.on('pageerror', e => errors.push('pageerror: ' + e.message));
  return p;
}
// Việc mẫu, không dùng code của app: dựng rồi dàn trang một bảng chữ, cùng loại việc với những thao tác được đo
const bare = await newPage(); await bare.goto('about:blank');
const machine = () => bare.evaluate(() => {
  const a = []; for (let k = 0; k < 7; k++){
    const s = performance.now(), m = new Map(); for (let i = 0; i < 1500; i++) m.set('k' + i, ['Mã ' + i, 'Trưởng phòng ' + i, 'Người phụ trách ' + (i * k), '', 'PHÒNG BAN SỐ ' + i]);
    const tb = document.createElement('table'); tb.style.cssText = 'table-layout:fixed;width:100%'; m.forEach(v => { const tr = document.createElement('tr'); v.forEach(x => { const td = document.createElement('td'); td.textContent = x; tr.appendChild(td); }); tb.appendChild(tr); });
    document.body.appendChild(tb); void document.body.offsetHeight; a.push(performance.now() - s); tb.remove();
  } return a.sort((x, y) => x - y)[3]; });
const fmt = (x) => x.toFixed(1);
async function limit(name, max, measure){
  const log = []; let ok = false, far = false;
  for (let k = 0; k < 3 && !ok && !far; k++){
    const a = await machine(), ms = await measure(), b = await machine(), top = max * Math.max(1, a / REF, b / REF);
    ok = ms < top; far = ms > 3 * top; log.push(fmt(ms) + ' ms, limit ' + fmt(top));
  }
  R.push((ok ? 'PASS' : 'FAIL') + '  ' + name + '  → ' + log.join('; '));
}
const setup = async (p) => { await withNames(p).goto(app.url + 'index.html#flow'); await p.evaluate(() => {
  mutate(null, () => {
    const q = [nn('GỐC', 'Tổng giám đốc', 'Nguyễn Văn Gốc', 'CC', null)]; rootIds.push(q[0]); let k = 1;
    for (let i = 0; k < 1000; i++) for (let j = 0; j < 5 && k < 1000; j++, k++){ const p = q[i], id = nn('PHÒNG BAN SỐ ' + k, 'Trưởng phòng ' + k, 'Người Phụ Trách ' + k, LEVELS[Math.min(LMAX, rnum(nodes.get(p).t) + 1)], p); nodes.get(p).children.push(id); q.push(id); if (k % 10 === 0) nodes.get(id).star = true; }
    const st = starredNodes(); for (let g = 0; g < 300; g++) fcGroups.push({ id: newId('g'), code: 'FCG' + g, name: 'Nhóm số ' + g, cbqlns: st[g % st.length].id, byCig: false });
    for (let f = 0; f < 5000; f++) fcs.push({ id: newId('f'), code: 'FC' + String(f).padStart(5, '0'), name: 'Fund Center ' + f, groupId: fcGroups[f % 300].id });
  });
  void document.body.offsetHeight;
  window.time = (fn) => { const s = performance.now(); fn(); void document.body.offsetHeight; return performance.now() - s; };
  window.mid = (fn) => { const a = []; for (let i = 0; i < 9; i++) a.push(time(() => fn(i))); return a.sort((x, y) => x - y)[4]; };      // trung vị của 9 lần
  window.type = (e, i) => { e.value = 'Chữ mới ' + i + ' ' + Math.random(); e.dispatchEvent(new Event('input', { bubbles: true })); };
}); };
const page = await newPage(); await setup(page);
const key = (name, max, prep, fn) => limit(name, max, async () => { if (prep) await page.evaluate(prep); return page.evaluate(fn); });

await key('chart, 1,000 boxes: a key in the name field', KEY, () => { showModule('flow'); showTab('org'); select('n40'); }, () => mid(i => type($('fP'), i)));
await key('chart, 1,000 boxes: a key in the headcount field', KEY, () => { select([...nodes.keys()].pop()); }, () => mid(i => { $('fHc').value = i + 2; $('fHc').oninput(); }));
await key('chart, 1,000 boxes: selecting a box', KEY, null, () => mid(i => select('n' + (50 + i))));
await key('chart, 1,000 boxes: Undo', ACT, () => { for (let i = 0; i < 10; i++) mutate(null, () => { nodes.get('n' + (60 + i)).person = 'X' + Math.random(); }); }, () => mid(() => undo()));
await key('print page, 1,000 boxes: a key in the name field', KEY, () => { showModule('doc'); select('n40'); }, () => mid(i => type($('dfP'), i)));
await key('print page, 1,000 boxes: a key in the description', KEY, null, () => mid(i => type($('dfDesc'), i)));
await key('print page, 1,000 boxes: a key in the page header', KEY, null, () => mid(i => type($('dpHeader'), i)));
await key('print page, 1,000 boxes: Undo', ACT, () => { for (let i = 0; i < 10; i++) mutate(null, () => { nodes.get('n' + (60 + i)).person = 'X' + Math.random(); }); }, () => mid(() => undo()));
await key('5,000 Fund Centers: a key in a Fund Center code', KEY, () => { showModule('flow'); showTab('flow'); }, () => mid(i => type(document.querySelector('#fcTbody input'), i)));
await key('5,000 Fund Centers: a key in a group name', KEY, null, () => mid(i => type(document.querySelectorAll('#grpTbody input')[1], i)));
await key('5,000 Fund Centers: a key in the filter', KEY, null, () => { const f = $('fcFilter'), r = mid(i => { f.value = ['FC0', 'FC00', 'FC001', 'FC0012', '', '1', '12', '123', ''][i]; f.dispatchEvent(new Event('input')); }); return r; });
await key('5,000 Fund Centers: Undo', ACT, () => { for (let i = 0; i < 10; i++) mutate(null, () => { fcs[i].name = 'X' + Math.random(); }); }, () => mid(() => undo()));
await key('5,000 Fund Centers: opening the flow tab again after a change', OPEN, null, () => { const a = []; for (let i = 0; i < 9; i++){ showTab('org'); mutate(null, () => { fcGroups[i].name = 'N' + Math.random(); }); void document.body.offsetHeight; a.push(time(() => showTab('flow'))); } return a.sort((x, y) => x - y)[4]; });
await limit('5,000 Fund Centers, 1,000 boxes: opening the flow tab for the first time', OPEN, async () => { const p = await newPage(); await setup(p); const ms = await p.evaluate(() => time(() => showTab('flow'))); await p.close(); return ms; });
R.push((errors.length ? 'FAIL' : 'PASS') + '  no page errors' + (errors.length ? '  → ' + errors.slice(0, 3).join(' | ') : ''));
await app.close();
finish(R);
