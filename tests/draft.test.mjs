// Tự lưu nháp (app/drafts.js, ui/draftcard.js) trên trình duyệt thật: nháp ghi vào IndexedDB, chỉ hỏi khi có bản bị bỏ lại, nhiều tab không đụng nhau,
// lưu file xong thì hết nháp, trình duyệt chặn bộ nhớ thì app vẫn chạy. Mỗi phần dùng một context riêng (bộ nhớ riêng) nên chạy cùng lúc.
import { openApp, withNames, finish } from './_browser.mjs';
const { browser, url, page: first, close } = await openApp(); await first.close();
const R = []; const check = (n, ok, x) => R.push((ok ? 'PASS' : 'FAIL') + '  ' + n + (x ? '  → ' + x : ''));
const errors = [];
// Đổi tab ngay trong cùng một lệnh: nháp ghi lại tab đang mở lúc nó được ghi, tức một giây sau khi sửa, còn máy bận thì hai lệnh có thể cách nhau lâu hơn thế
const seed = (tab) => { addRoot(); const r = rootIds[0]; mutate(null, () => { const n = nodes.get(r); n.title = 'Tổng giám đốc'; n.person = 'An'; fcs.push({ id: 'f1', code: 'F1', name: 'Quỹ 1', groupId: null }); }); if (tab) showTab(tab); };

// Một trình duyệt riêng: tab(hash) mở một tab mới trong đó; recs(p) = các bản nháp đang có; settled(p) = chờ nháp ghi xong
async function part(name, fn, init){
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' });
  ctx.setDefaultTimeout(8000);
  await ctx.addInitScript(() => { window.queryLocalFonts = undefined; window.showSaveFilePicker = undefined; try { if (!localStorage.getItem('ob_lang')) localStorage.setItem('ob_lang', 'vi'); } catch (_) {} });
  if (init) await ctx.addInitScript(init);
  const tab = async (hash) => { const p = withNames(await ctx.newPage()); p.on('pageerror', e => errors.push(name + ': ' + e.message)); p.on('dialog', d => d.accept()); await p.goto(url + 'index.html' + (hash == null ? '#flow' : hash)); await p.evaluate(() => draftOffer().then(renderDrafts)); return p; };
  const recs = (p) => p.evaluate(() => draftStore('readonly', st => st.getAll()).then(a => a.map(d => ({ id: d.id, name: d.name, txt: d.txt }))));
  const settled = (p) => p.waitForFunction(() => drafts.timer === null && (draftId !== null) === dirty).then(() => p.evaluate(() => draftStore('readonly', st => st.count())));   // lượt đọc này xếp hàng sau lượt ghi
  const card = (p) => p.evaluate(() => ({ shown: !document.getElementById('draftCard').hidden, rows: [...document.querySelectorAll('#draftRows .draftRow')].map(r => r.querySelector('b').textContent + ' | ' + r.querySelector('span').textContent) }));
  try { await fn({ tab, recs, settled, card }); } catch (e) { check(name + ' ran to the end', false, e.message.split('\n')[0]); }
  await ctx.close();
}

await Promise.all([
part('Khôi phục', async ({ tab, recs, settled, card }) => {
  const a = await tab(); const none = await card(a); await a.evaluate(seed, 'flow'); await settled(a);
  const kept = await recs(a), same = await a.evaluate((x) => JSON.stringify(serializeAll()) === x, kept[0] && kept[0].txt), want = await a.evaluate(() => JSON.stringify(serializeAll()));
  check('an unsaved change is copied to the browser store within about a second; nothing is asked while nothing was left behind', !none.shown && kept.length === 1 && same, JSON.stringify([none, kept.length]));
  await a.close();                                                                       // tab chết, không kịp hỏi gì
  const b = await tab('#'), offer = await card(b);
  await b.waitForSelector('#overlay.open');                                              // lần đầu dùng bản này nên hộp giới thiệu cũng mở: thẻ nháp vẫn bấm được
  check('REGRESSION B2: after the tab dies, the next start offers the lost work with its name, size and time', offer.shown && offer.rows.length === 1 && /^orgchart\.json \| 1 box · 1 Fund Center · sửa lúc \d\d:\d\d ngày \d\d\/\d\d$/.test(offer.rows[0]), JSON.stringify(offer));
  await b.click('#draftRows button.primary'); await b.waitForSelector('#overlay.open', { state: 'detached' });
  const back = await b.evaluate((x) => ({ same: JSON.stringify(serializeAll()) === x, dirty, mod: V.mod, tab: V.tab, warn: window.onbeforeunload(), dot: document.getElementById('bSave').classList.contains('unsaved'), undo: undoStack.length }), want);
  await settled(b); const after = await recs(b), hidden = !(await card(b)).shown;
  check('restoring brings back the whole document on the screen it was left at, still unsaved, and moves the draft to this tab', back.same && back.dirty && back.mod === 'flow' && back.tab === 'flow' && back.warn === true && back.dot && back.undo === 0 && hidden && after.length === 1 && after[0].id !== kept[0].id && after[0].txt === want, JSON.stringify([back, hidden, after.length]));
  await Promise.all([b.waitForEvent('download'), b.click('#bSave')]); await settled(b);
  const saved = await recs(b), dot = await b.evaluate(() => document.getElementById('bSave').classList.contains('unsaved')); await b.close(); const c = await tab();
  check('saving to a file removes the draft and the mark on the Save button; the next start asks nothing', saved.length === 0 && !dot && !(await card(c)).shown, JSON.stringify([saved.length, dot]));
}),

part('Nhiều tab', async ({ tab, recs, settled, card }) => {
  const a = await tab(), b = await tab();
  await a.evaluate(() => { addRoot(); mutate(null, () => { nodes.get(rootIds[0]).title = 'Tab A'; }); }); await b.evaluate(() => { addRoot(); mutate(null, () => { nodes.get(rootIds[0]).title = 'Tab B'; }); }); await Promise.all([settled(a), settled(b)]);
  const both = await recs(a), c = await tab(), asked = await card(c);
  check('two tabs keep a draft each and never overwrite each other; a third tab does not offer work that is still open', both.length === 2 && ['Tab A', 'Tab B'].every(x => both.some(r => r.txt.includes(x))) && !asked.shown, JSON.stringify([both.length, asked]));
  await a.close(); await b.close(); const d = await tab(), left = await card(d);
  check('once both tabs are gone, both drafts are offered, newest first', left.shown && left.rows.length === 2, JSON.stringify(left));
  await d.evaluate(() => { window.__c = []; window.confirm = (s) => { __c.push(s); return true; }; }); await d.click('#draftRows .draftRow:first-child button:not(.primary)');
  await d.waitForFunction(() => draftStore('readonly', st => st.getAll()).then(a => a.length === 1)); const one = await card(d), said = await d.evaluate(() => __c.length === 1 && __c[0] === tf('cfmDraftDrop', { f: 'orgchart.json' }));
  await d.click('#draftLater'); const later = await card(d), stay = (await recs(d)).length; await d.close(); const e = await tab();
  check('Discard asks first and removes that one only; ✕ just closes the card, the draft is offered again next time', said && one.rows.length === 1 && !later.shown && stay === 1 && (await card(e)).rows.length === 1, JSON.stringify([said, one, later, stay]));
}),

part('Nhiều bản bị bỏ lại', async ({ tab, recs, card }) => {
  const a = await tab(); await a.evaluate(async () => { for (let i = 1; i <= 12; i++) await draftStore('readwrite', st => st.put({ id: 'cu' + i, at: i * 60000, name: 'cũ ' + i + '.json', old: false, mod: 'flow', tab: 'org', boxes: 0, fcs: 0, txt: '{"v":12,"roots":[]}' })); }); await a.close();
  const b = await tab(), rows = (await card(b)).rows.map(x => x.split(' | ')[0]); await b.waitForFunction(() => draftStore('readonly', st => st.getAll()).then(l => l.length < 12)).catch(() => {}); const left = (await recs(b)).map(r => r.id);
  check('of many drafts left behind only the 10 latest are offered, and the older ones are cleared away', rows.length === 10 && rows[0] === 'cũ 12.json' && rows[9] === 'cũ 3.json' && left.length === 10 && !left.includes('cu1') && !left.includes('cu2'), JSON.stringify([rows, left]));
}),

part('Hết thay đổi thì hết nháp', async ({ tab, recs, settled, card }) => {
  const a = await tab(); await a.evaluate(seed); await settled(a); const n1 = (await recs(a)).length;
  await a.keyboard.press('Control+z'); await a.keyboard.press('Control+z'); await settled(a); const n2 = (await recs(a)).length, st = await a.evaluate(() => ({ dirty, n: nodes.size, undo: document.getElementById('bUndo').disabled, redo: document.getElementById('bRedo').disabled }));
  await a.keyboard.press('Control+y'); await a.keyboard.press('Control+Shift+Z'); await settled(a); const n3 = (await recs(a)).length, st3 = await a.evaluate(() => ({ dirty, n: nodes.size, undo: document.getElementById('bUndo').disabled, redo: document.getElementById('bRedo').disabled }));
  check('undoing everything drops the draft, redoing brings it back; Ctrl+Y and Ctrl+Shift+Z both redo; the two buttons are greyed out when there is nothing to do', n1 === 1 && n2 === 0 && n3 === 1 && !st.dirty && st.n === 0 && st.undo && !st.redo && st3.dirty && st3.n === 1 && !st3.undo && st3.redo, JSON.stringify([n1, n2, n3, st, st3]));
  // mở file khác khi chưa lưu: tài liệu cũ vẫn còn trong nháp của tab này cho tới khi quay lại và lưu
  await a.setInputFiles('#fileIn', { name: 'khac.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ v: 12, roots: [{ id: 'n1', t: 'CC', title: 'File khác' }], cigs: [] })) }); await a.waitForFunction(() => session.file.name === 'khac.json'); await settled(a);
  const over = await recs(a), clean = await a.evaluate(() => dirty); await a.close(); const b = await tab(), offer = await card(b);
  check('opening a file over unsaved work keeps that work as a draft even if the tab is then closed without a warning', over.length === 1 && over[0].txt.includes('Tổng giám đốc') && clean === false && offer.rows.length === 1, JSON.stringify([over.length, clean, offer]));
}),

part('Đóng ngay sau khi gõ', async ({ tab, card }) => {
  const got = [];
  for (let i = 0; i < 4; i++){                                                           // đóng trong vòng một giây, trước nhịp ghi nháp: trang ghi nốt lúc đóng
    const p = await tab(); await p.evaluate((x) => { addRoot(); mutate(null, () => { nodes.get(rootIds[0]).title = 'Lần ' + x; }); }, i);
    const gone = p.waitForEvent('close'); await p.close({ runBeforeUnload: true }); await gone;
    const q = await tab(); got.push((await card(q)).rows.length); await q.close();
  }
  check('work typed less than a second before closing the tab is kept too', got.join() === '1,2,3,4', got.join());
}),

part('Trình duyệt chặn bộ nhớ', async ({ tab, card }) => {
  const a = await tab(), quiet = await a.evaluate(() => document.getElementById('msg').textContent); await a.evaluate(seed); await a.waitForTimeout(1300);
  const st = await a.evaluate(() => ({ off: drafts.off, n: nodes.size, dirty, warn: window.onbeforeunload(), tip: document.getElementById('bSave').title === t('tipUnsaved') })), c = await card(a);
  check('when the browser refuses storage the app works as before: no card, no error, the warning before closing stays, and the tip does not promise a draft', quiet === '' && st.off && st.n === 1 && st.dirty && st.warn === true && st.tip && !c.shown, JSON.stringify([quiet, st, c]));
}, () => { IDBFactory.prototype.open = () => { throw new DOMException('blocked', 'SecurityError'); }; }),

part('Hết chỗ giữa chừng', async ({ tab }) => {
  const a = await tab(); await a.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); }; }); await a.evaluate(seed);
  await a.waitForFunction(() => drafts.off); const said = await a.evaluate(() => document.getElementById('msg').textContent === t('msgNoDraft')); await a.evaluate(() => { document.getElementById('msg').textContent = ''; addRoot(); }); await a.waitForTimeout(1200);
  check('when a draft can no longer be written the app says so once and carries on', said && (await a.evaluate(() => document.getElementById('msg').textContent)) === '', String(said));
}),
]);
check('no page error in any tab', errors.length === 0, errors.join(' | '));
await close();
finish(R);
