// Vẽ lại đúng phần đã đổi (keyed() ở ui/dom.js, bảng dài ở ui/wintable.js).
//   1. Sau MỌI chuỗi thao tác, màn hình phải giống hệt màn hình vẽ lại từ đầu (fuzz trên giao diện thật, 3 seed).
//   2. Một thay đổi nhỏ chỉ dựng lại đúng phần tử của nó: đếm phần tử được thêm / gỡ, không đo thời gian nên máy chậm vẫn đúng.
//   3. Bảng nhập dài: cuộn, gõ, thêm, xoá, lọc, nhảy tới, Undo… dù chỉ những dòng đang nhìn thấy có trong DOM.
import { openApp, withNames, finish } from './_browser.mjs';
import { fuzzOps } from './_fuzz.mjs';
import { rng } from './_node.mjs';
const app = await openApp();
const R = []; const check = (n, ok, x) => R.push((ok ? 'PASS' : 'FAIL') + '  ' + n + (x ? '  → ' + x : ''));
const errors = app.errors;
// Mỗi phần một context riêng (tiến trình riêng) nên chạy cùng lúc được
async function part(fn){
  const ctx = await app.browser.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { localStorage.setItem('ob_lang', 'vi'); window.queryLocalFonts = undefined; window.showSaveFilePicker = undefined; });
  const page = withNames(await ctx.newPage()); page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push('pageerror: ' + e.message)); page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(app.url + 'index.html#flow');
  await page.evaluate('window.rng = ' + rng + '; window.fuzzOps = ' + fuzzOps);
  await page.evaluate(setup);
  try { await fn(page, (f, ...a) => page.evaluate(f, ...a)); } catch (e) { check('test part ran to the end', false, String(e.message).slice(0, 300)); }
  await ctx.close();
}
function setup(){
  window.confirm = () => true;
  const HOSTS = { org: ['canvas', 'miniSvg', 'tblHost'], doc: ['docPage'], flow: ['flowResult'] };
  window.screenNow = () => V.mod === 'flow' ? V.tab : V.mod;
  // Màn hình đang có, thành chữ. Bỏ những thứ chỉ thuộc về một khoảnh khắc: hiệu ứng, box đang mờ dần, lời giải thích hiện khi rê chuột
  window.view = () => (HOSTS[screenNow()] || []).map(id => {
    const c = $(id).cloneNode(true);
    c.querySelectorAll('.gone').forEach(e => e.remove());
    c.querySelectorAll('.pop,.flash,.rise').forEach(e => { e.classList.remove('pop', 'flash', 'rise'); if (!e.classList.length) e.removeAttribute('class'); if (e.style.animationDelay){ e.style.animationDelay = ''; if (!e.getAttribute('style')) e.removeAttribute('style'); } });
    if (id === 'flowResult') c.querySelectorAll('td').forEach(e => e.removeAttribute('title'));
    return c.outerHTML;
  }).join('\n');
  window.fresh = () => {                                    // quên những gì đã vẽ trên màn hình này rồi vẽ lại như lần đầu
    const s = screenNow(), forget = (id) => { const h = $(id); if (h._kept) h._kept.forEach(k => k.el.remove()); h._kept = null; };
    if (s === 'org'){ ['canvas', 'svg', 'miniSvg'].forEach(forget); $('tblHost').innerHTML = ''; }
    if (s === 'doc') $('docPage').innerHTML = '';
    if (s === 'flow') $('flowResult').innerHTML = '';
    renderAll();
  };
  // Hai bảng nhập: từng dòng trong DOM phải khớp dữ liệu, các hàng trống phải đúng chỗ của những dòng chưa dựng và không được lọt vào vùng nhìn. '' = đúng.
  // edited: đang lọc thì dòng vừa sửa thành không còn khớp vẫn đứng đó tới lần lọc sau, nên chỉ xét nội dung từng dòng
  window.tableErr = (edited) => ['grp', 'fc'].map(kind => {
    const tb = $(kind + 'Tbody'), sc = tb.closest('.scrollTbl'), qy = normKey($(kind + 'Filter').value), byId = new Map(fcGroups.map(g => [g.id, g]));
    const all = kind === 'fc' ? fcs : fcGroups, loose = edited && !!qy, list = all.filter(x => !qy || normKey(kind === 'fc' ? x.code + ' ' + x.name + ' ' + (byId.has(x.groupId) ? byId.get(x.groupId).code + ' ' + byId.get(x.groupId).name : '') : x.code + ' ' + x.name).includes(qy));
    const want = (x) => { const n = nodes.get(x.cbqlns); return (kind === 'fc' ? [x.id, x.code, x.name, x.groupId || '', x.groupId ? groupLabel(byId.get(x.groupId)) : t('optNoGroup')]
      : [x.id, x.code, x.name, x.cbqlns || '', n ? (n.star ? '★ ' : t('optStarRemoved')) + dispName(n) + (n.person ? ' — ' + n.person : '') : t('optNoCbqlns'), fcs.filter(f => f.groupId === x.id).length + ' FC', t(x.byCig ? 'grpCigSplit' : 'grpCigAll')]).join('|'); };
    const got = (tr) => { const [a, b] = tr.querySelectorAll('input'), s = tr.querySelector('select'); return [tr.dataset.fcid || tr.dataset.gid, a.value, b.value, s.value, s.options[s.selectedIndex].textContent].concat(kind === 'fc' ? [] : [tr.querySelector('.gcnt').textContent, tr.querySelector('.cigTgl').textContent]).join('|'); };
    const rows = [...tb.children].filter(tr => tr.id !== 'grpEmpty'), real = rows.filter(tr => !tr.classList.contains('gap')), h = real.length ? real[0].getBoundingClientRect().height : 1;
    const box = sc.getBoundingClientRect(), seeTop = box.top + tb.offsetTop + 3, seeBot = box.bottom - 3; let i = 0, err = '';
    if (!$('grpEmpty') === !fcGroups.length) err = 'the "no groups yet" row is wrong';
    rows.forEach(tr => {
      if (tr.classList.contains('gap')){ const r = tr.getBoundingClientRect(), n = r.height / h; if (Math.abs(n - Math.round(n)) > 0.05) err = err || 'gap of ' + n + ' rows'; if (r.top < seeBot && r.bottom > seeTop && sc.clientHeight) err = err || 'an empty gap is visible: ' + JSON.stringify({ gap: [Math.round(r.top), Math.round(r.bottom)], view: [Math.round(seeTop), Math.round(seeBot)], top: sc.scrollTop, height: sc.scrollHeight, h, rows: rows.map(x => x.classList.contains('gap') ? 'gap' + Math.round(x.getBoundingClientRect().height) : 'r').join(' ') }); i += Math.round(n); }
      else { const x = loose ? all.find(y => y.id === (tr.dataset.fcid || tr.dataset.gid)) : list[i++]; if (!x || got(tr) !== want(x)) err = err || 'row ' + i + ': ' + got(tr) + ' <> ' + (x && want(x)); }
    });
    return err || (!loose && i !== list.length ? 'shows ' + i + ' of ' + list.length + ' rows' : '');
  }).map((e, i) => e && ['groups: ', 'FCs: '][i] + e).join('');
  // Đếm phần tử được thêm / gỡ trong một khung trong lúc chạy fn
  window.touched = (id, sel, fn) => {
    const seen = { add: 0, del: 0 }, mo = new MutationObserver(() => {}); mo.observe($(id), { childList: true, subtree: true });
    fn(); mo.takeRecords().forEach(r => { r.addedNodes.forEach(n => { if (n.matches && n.matches(sel)) seen.add++; }); r.removedNodes.forEach(n => { if (n.matches && n.matches(sel)) seen.del++; }); }); mo.disconnect();
    return seen.add + '/' + seen.del;
  };
  window.type = (e, v) => { if (!e || e.disabled || !e.offsetParent) return;                // người dùng chỉ gõ được vào ô đang thấy
     e.focus(); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
}

// ---- 1. Giống hệt vẽ lại từ đầu, sau mọi chuỗi thao tác ----
const fuzzed = [];
const runSeed = (seed, steps) => part(async (page, ev) => fuzzed.push(await ev(([seed, steps]) => {
  WIN.min = 6; WIN.spare = 2;                              // để vài chục dòng cũng đủ thành bảng "dựng từng phần"
  const rnd = rng(seed), pick = (a) => a[Math.floor(rnd() * a.length)], word = () => pick(['ALPHA', 'BETA', 'ĐỘI 1', 'PHÒNG KẾ TOÁN NỘI BỘ VÀ KIỂM SOÁT', 'X Y Z', '=cmd', 'constructor', '<b>&amp;"\'', 'Nguyễn Văn A', '']);
  const ids = () => [...nodes.keys()], filter = (id, draw) => () => { $(id).value = pick(['', '', 'a', 'đội', '1', 'zzz']); draw(); };
  const core = fuzzOps(window, rnd, pick, word), row = (sel, i) => { const l = document.querySelectorAll(sel); if (l.length) type(pick([...l]).querySelectorAll('input')[i], word()); };
  const grow = [() => { for (let i = 0; i < 6; i++) addFc(); }, () => { for (let i = 0; i < 4; i++) addGroup(); }, () => { if (ids().length) for (let i = 0; i < 5; i++) addChild(pick(ids().filter(x => rnum(nodes.get(x).t) < LMAX - 1).concat(rootIds[0]))); }];
  const ui = [
    () => { if (ids().length) select(pick(ids()), rnd() < 0.3); }, () => select(null),
    () => type($(pick(['fD', 'fC', 'fP'])), word()), () => type($(pick(['dfD', 'dfC', 'dfP', 'dfDesc', 'dpHeader'])), word()),
    () => { if (sel && nodes.has(sel)) mutate(null, () => { const n = nodes.get(sel); n.desc = pick(['', '# Chức năng\nMột dòng khá dài để phải ngắt thành nhiều dòng', 'Ngắn']); n.hideLv = rnd() < 0.5; }); },
    () => docSet('show.' + pick(['legend', 'notes', 'code', 'desc', 'hc', 'fit']), rnd() < 0.7, renderDoc), () => docSet('font', pick(['app', 'arial', 'times']), renderDoc),
    () => docSet('scheme', doc.scheme === 'classic' ? 'pastel' : 'classic', renderDoc), () => docSet('lang', doc.lang === 'vi' ? 'en' : 'vi', renderDoc), () => { docSet('page', pick(['A4', 'A3', 'A2']), renderDoc); docSet('orient', pick(['L', 'P']), renderDoc); docSet('autoH', rnd() < 0.3, renderDoc); },
    () => docSet('logo', pick(['', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 10"><rect width="40" height="10" fill="red"/></svg>']), renderDoc),
    () => setLang(LANG === 'vi' ? 'en' : 'vi'), () => tap('bTgl'), () => tap('bFlowView'),
    filter('fcFilter', () => renderFcs()), filter('grpFilter', () => renderGroups()), filter('resFilter', () => renderFlowResult()),
    () => row('#fcTbody tr[data-fcid]', pick([0, 1])), () => row('#grpTbody tr[data-gid]', pick([0, 1])),
    () => ['fcTbody', 'grpTbody'].forEach(id => { const sc = $(id).closest('.scrollTbl'); sc.scrollTop = rnd() * sc.scrollHeight; sc.dispatchEvent(new Event('scroll')); }),
    () => { if (fcs.length) gotoRow('fc', pick(fcs).id); }, () => { if (fcGroups.length) gotoRow('grp', pick(fcGroups).id); }, undo, undo, redo
  ];
  const tap = (id) => { if ($(id).offsetParent) $(id).click(); };
  const go = [() => { showModule('flow'); showTab('org'); }, () => { showModule('flow'); showTab('flow'); }, () => { showModule('flow'); showTab(pick(['rules', 'vline'])); }, () => showModule('doc')];
  let bad = '', compared = { org: 0, doc: 0, flow: 0 }, last = '';
  for (let i = 0; i < steps && !bad; i++){
    const list = i < 12 ? grow : rnd() < 0.12 ? go : rnd() < 0.55 ? ui : rnd() < 0.06 ? grow : core, op = pick(list);
    last = String(op).slice(0, 90);
    try { op(); } catch (e) { bad = 'step ' + i + ' ' + last + ' threw ' + e.message; break; }
    const s = screenNow(); if (!(s in compared) || rnd() < 0.5) continue;
    if (s === 'flow'){ renderFlowResult(); ['fcTbody', 'grpTbody'].forEach(id => $(id).closest('.scrollTbl').dispatchEvent(new Event('scroll'))); let e = tableErr(true); if (!e){ renderGroups(); renderFcs(); e = tableErr(); } if (e) bad = 'step ' + i + ' after ' + last + ': ' + e; }                 // kết quả tính lại sau khi ngừng gõ 150 ms, sự kiện cuộn đến ở khung hình sau: ở đây làm ngay
    const doc0 = JSON.stringify(serializeAll()), a = view(); fresh(); const b = view(); compared[s]++;
    if (JSON.stringify(serializeAll()) !== doc0) bad = bad || 'step ' + i + ' drawing changed the document';
    if (a !== b){ let k = 0; while (a[k] === b[k]) k++; bad = bad || 'step ' + i + ' on ' + s + ' after ' + last + ': kept "' + a.slice(Math.max(0, k - 60), k + 60) + '" fresh "' + b.slice(Math.max(0, k - 60), k + 60) + '"'; }
  }
  return { seed, bad, compared, boxes: nodes.size, fcs: fcs.length, steps: undoStack.length };
}, [seed, steps])));

// ---- 2. Đổi chừng nào dựng lại chừng đó ----
const small = part(async (page, ev) => {
  const n = await ev(() => {
    addRoot(); mutate(null, () => { const r = rootIds[0]; Object.assign(nodes.get(r), { dept: 'GỐC', star: true, br: 'VH' }); let up = [r]; for (let k = 0; k < 80; k++){ const p = up[Math.floor(k / 4)], id = nn('PHÒNG ' + k, 'Trưởng phòng ' + k, 'Người ' + k, LEVELS[Math.min(LMAX, rnum(nodes.get(p).t) + 1)], p); nodes.get(p).children.push(id); up.push(id); }
      for (let k = 0; k < 40; k++) fcGroups.push({ id: newId('g'), code: 'G' + k, name: 'Nhóm ' + k, cbqlns: r, byCig: false }); for (let k = 0; k < 90; k++) fcs.push({ id: newId('f'), code: 'F' + k, name: 'FC ' + k, groupId: fcGroups[k % 40].id }); });
    select(nodes.get(rootIds[0]).children[1]); $('bTgl').click();
    const o = { leaves: 0 }, id = sel, other = nodes.get(rootIds[0]).children[2], td = () => [...document.querySelectorAll('#tblHost td')];
    const cells = td().map(x => x.firstChild); (function walk(x){ const c = nodes.get(x).children; if (c.length) c.forEach(walk); else o.leaves++; })(id);
    o.type = touched('canvas', '.node,path', () => type($('fP'), 'Người mới')); o.rows = td().filter((x, i) => x.firstChild !== cells[i]).length;
    o.mini = touched('miniSvg', 'rect', () => type($('fP'), 'Người mới 2')); o.select = touched('canvas', '.node,path', () => select(other)); o.add = touched('canvas', '.node', () => addChild(other)); o.undo = touched('canvas', '.node', undo);
    showModule('doc'); select(id);
    o.dType = touched('docPage', '.dbox,path,.dlegend', () => type($('dfP'), 'Tên khác')); o.dHead = touched('docPage', '.dbox,path', () => type($('dpHeader'), 'Sơ đồ')); o.dHeadG = touched('docPage', '.dhead', () => type($('dpHeader'), 'Sơ đồ tổ chức'));
    o.dSel = touched('docPage', 'g,text,rect,path', () => select(other)); o.dUndo = touched('docPage', '.dbox', () => { undo(); undo(); });
    showModule('flow'); showTab('flow');
    const sc = document.querySelector('.resScroll'), g = fcGroups[25]; sc.scrollTop = 1500;
    o.fBmo = touched('flowResult', 'tbody', () => mutate(null, () => { g.cbqlns = null; }, renderFlowResult)); o.fUndo = touched('flowResult', 'tbody', undo); o.fRows = touched('flowInputs', 'tr', undo);
    o.fScroll = sc === document.querySelector('.resScroll') ? sc.scrollTop : -1; o.typeFc = touched('flowResult', 'tbody', () => { type(document.querySelector('#fcTbody input'), 'F-0'); renderFlowResult(); });
    return o;
  });
  check('typing in the panel rebuilds one box on the chart, and in the hierarchy table only the cells that show it; the minimap and the connectors stay', n.type === '1/1' && n.leaves > 1 && n.rows === n.leaves && n.mini === '0/0', JSON.stringify([n.type, n.rows, n.leaves, n.mini]));
  check('selecting another box rebuilds nothing; adding a box adds one (and its parent stays); Undo removes one', n.select === '0/0' && n.add === '1/0' && n.undo === '0/1', JSON.stringify([n.select, n.add, n.undo]));
  check('print page: typing rebuilds one box; the header redraws the header only; selecting rebuilds nothing; two Undo steps touch one box', n.dType === '1/1' && n.dHead === '0/0' && n.dHeadG === '1/1' && n.dSel === '0/0' && n.dUndo === '1/1', JSON.stringify([n.dType, n.dHead, n.dHeadG, n.dSel, n.dUndo]));
  check('result table: one changed group rebuilds one block and the table stays where it was scrolled; renaming one Fund Center code rebuilds the block that lists it', n.fBmo === '1/1' && n.fUndo === '1/1' && n.fScroll === 1500 && n.typeFc === '1/1', JSON.stringify([n.fBmo, n.fUndo, n.fRows, n.fScroll, n.typeFc]));
  // rê chuột giải thích: ô được giữ lại nhưng lý do đổi thì lời giải thích phải đổi theo
  const why = await ev(() => { mutate(null, () => { roleBoxes.push({ id: 'r1', kind: 'free', title: 'Kế toán trưởng', person: '', nodeId: null }); ruleGrids['']['Xanh'] = { 'TĐ1': { ALL: 'r1' } }; });
    const cell = () => { const td = [...document.querySelectorAll('#flowResult td')].find(x => x.textContent === 'Kế toán trưởng'); td.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); return td; };
    const a = cell(), t1 = a.title; mutate(null, () => { ruleGrids['']['Xanh'] = { 'TĐ1': { VH: 'r1' } }; }, renderFlowResult); const b = cell(); return { same: a === b, t1, t2: b.title }; });
  check('a cell that keeps its approver but gets them from another rule explains the new rule, not the old one', why.same && why.t1 !== why.t2 && why.t2.length > 10, JSON.stringify(why));
  // số box đang ẩn dưới một box thu gọn đổi được từ trang in, mà không đụng gì tới chính box đó
  const hid = await ev(() => { showTab('org'); const id = nodes.get(rootIds[0]).children[1]; toggleCollapse(id); const n = () => +document.querySelector('.node[data-id="' + id + '"] .hid').textContent, a = n();
    showModule('doc'); addChild(nodes.get(id).children[0]); showModule('flow'); return [a, n(), subCount(id) - 1]; });
  check('the number on a collapsed box follows what is hidden under it, also when that changes on the print page', hid[0] > 1 && hid[1] === hid[0] + 1 && hid[1] === hid[2], hid.join());
});
// Vẽ chỉ được đọc tài liệu: đang xem c2, một CIG có thật nhưng chưa có luật riêng ở chế độ nào
const pure = part(async (page, ev) => {
  const bad = await ev(() => {
    addRoot(); addGroup(); addFc(); vAddRoot(); curCig = 'c2';
    const now = () => [JSON.stringify(serializeAll()), undoStack.length, dirty, lastSnapKey].join('|'), wrong = [];
    ['org', 'vline', 'rules', 'flow', 'doc'].forEach(s => { if (s === 'doc') showModule('doc'); else showTab(s); const b = now(); renderAll(); if (s === 'doc') renderDocAll(); else { renderTab(s); renderTab(s, true); } if (now() !== b) wrong.push(s); });
    return wrong;
  });
  check('PROPERTY: rendering any tab or the print page (real renderers) never changes document, history or dirty', bad.length === 0, bad.join());
});

// ---- 3. Bảng nhập dài: 300 nhóm, 5.000 FC ----
const long = (fn) => part(async (page, ev) => {
  await ev(() => { mutate(null, () => { for (let k = 0; k < 300; k++) fcGroups.push({ id: newId('g'), code: 'G' + String(k).padStart(3, '0'), name: 'Nhóm ' + k, cbqlns: null, byCig: k % 5 === 0 }); for (let k = 0; k < 5000; k++) fcs.push({ id: newId('f'), code: 'FC' + String(k).padStart(4, '0'), name: 'Fund ' + k, groupId: fcGroups[k % 300].id }); }); showTab('flow'); });
  const st = () => ev(() => { const tb = $('fcTbody'), sc = tb.closest('.scrollTbl'), b = sc.getBoundingClientRect(), r = [...tb.querySelectorAll('tr[data-fcid]')], h = r[r.length - 2].getBoundingClientRect().height, see = r.filter(x => x.getBoundingClientRect().bottom > b.top + tb.offsetTop + 2 && x.getBoundingClientRect().top < b.bottom - 2).map(x => fcs.findIndex(f => f.id === x.dataset.fcid));
    return { err: tableErr(), rows: r.length, total: Math.round(sc.scrollHeight - tb.offsetTop - fcs.length * h), first: see[0], last: see[see.length - 1], want: Math.floor(sc.scrollTop / h + 0.05), top: sc.scrollTop, h }; });
  await fn(page, ev, st);
});
const scrolling = long(async (page, ev, st) => {
  const s0 = await st(); check('5,000 Fund Centers: only the rows in view are in the page, yet the scroll bar is exactly as long as with all of them', s0.rows < 60 && Math.abs(s0.total) <= 2 && !s0.err && s0.first === 0, JSON.stringify(s0));
  const box = await (await page.$('#fcTbl')).boundingBox(); await page.mouse.move(box.x + 100, box.y + 200);
  let miss = ''; for (const d of [120, 700, 2500, -900, 40000, -300, 90000]){ await page.mouse.wheel(0, d); await page.waitForTimeout(130); const s = await st(); if (s.err || s.first !== s.want) miss = miss || JSON.stringify([d, s]); }
  const mid = await st(); check('scrolling with the wheel, near or far, always shows the right rows and never an empty gap', !miss && mid.first > 2000, miss || JSON.stringify(mid));
  // con trỏ ở một dòng, cuộn đi thật xa rồi gõ tiếp
  await ev(() => { $('fcTbody').closest('.scrollTbl').scrollTop = 0; }); await page.waitForTimeout(80);
  await page.click('#fcTbody tr[data-fcid="f3"] input >> nth=1'); await page.keyboard.press('End');
  await ev(() => { $('fcTbody').closest('.scrollTbl').scrollTop = 120000; }); await page.waitForTimeout(80);
  const far = await ev(() => ({ focus: document.activeElement.closest('tr').dataset.fcid, err: tableErr() })); await page.keyboard.type(' sửa'); await page.waitForTimeout(80);
  const back = await ev(() => ({ name: fcs[2].name, others: fcs.filter(f => / sửa/.test(f.name)).length, seen: (() => { const r = document.activeElement.getBoundingClientRect(), b = $('fcTbody').closest('.scrollTbl').getBoundingClientRect(); return r.top > b.top + 20 && r.bottom < b.bottom; })(), err: tableErr() }));
  check('a row that holds the cursor stays alive while scrolled away: typing goes on in the same cell and brings it back into view', far.focus === 'f3' && !far.err && back.name === 'Fund 2 sửa' && back.others === 1 && back.seen && !back.err, JSON.stringify([far, back]));
  await page.keyboard.press('Control+z');
  // Undo một dòng đang ở ngoài vùng nhìn, con trỏ đang ở dòng đó
  await page.click('#fcTbody tr[data-fcid="f4"] input >> nth=1'); await page.keyboard.press('End'); await page.keyboard.type('9'); await ev(() => { $('fcTbody').closest('.scrollTbl').scrollTop = 60000; }); await page.waitForTimeout(80); await page.keyboard.press('Control+z');
  const un = await ev(() => { const e = document.activeElement, tr = e.closest('tr'); return { row: tr && tr.dataset.fcid, v: e.value, err: tableErr() }; }); check('Undo with the cursor in a row that is scrolled away: the cursor is still in that cell, holding the old value', un.row === 'f4' && un.v === 'Fund 3' && !un.err, JSON.stringify(un));
});
const walking = long(async (page, ev) => {                                    // Tab đi qua ranh giới của phần đã dựng, cả hai chiều
  const at = () => ev(() => ({ row: document.activeElement.closest('tr').dataset.fcid, err: tableErr() })), built = await ev(() => document.querySelectorAll('#fcTbody tr[data-fcid]').length);
  await page.click('#fcTbody tr[data-fcid="f8"] input >> nth=0'); for (let i = 0; i < 100; i++) await page.keyboard.press('Tab'); const tab = await at();
  for (let i = 0; i < 100; i++) await page.keyboard.press('Shift+Tab'); const back = await at();
  check('Tab walks from row to row past the rows that were built at first, and Shift+Tab walks back', built < 33 && tab.row === 'f33' && !tab.err && back.row === 'f8' && !back.err, JSON.stringify([built, tab, back]));
});
const editing = long(async (page, ev, st) => {
  // thêm, xoá, lọc, nhảy tới
  const where = () => ev(() => { const e = document.activeElement, r = e.getBoundingClientRect(), tr = e.closest('tr'), sc = tr && tr.closest('.scrollTbl'), b = sc && sc.getBoundingClientRect(), th = sc && sc.querySelector('th').getBoundingClientRect(); return { id: tr && (tr.dataset.fcid || tr.dataset.gid), seen: !!sc && r.top >= th.bottom && r.bottom <= b.bottom, err: tableErr() }; });
  await page.click('#bAddFc'); const add = await where(); await page.click('#bAddGrp'); const addG = await where();
  check('a new Fund Center / group at the end of a long table is in view with the cursor in it', add.id === 'f5001' && add.seen && !add.err && addG.id === 'g301' && addG.seen && !addG.err, JSON.stringify([add, addG]));
  const go = []; for (const id of ['f2500', 'f2499', 'f7', 'f4990']){ await ev(i => { gotoRow('fc', i); }, id); await page.waitForTimeout(60); go.push(await where()); }
  check('jumping to a row from the rule check brings it into view, up or down, and never under the sticky header', go.map(x => x.id).join() === 'f2500,f2499,f7,f4990' && go.every(x => x.seen && !x.err), JSON.stringify(go));
  await page.fill('#fcFilter', 'g007'); const f1 = await ev(() => ({ n: document.querySelectorAll('#fcTbody tr[data-fcid]').length, err: tableErr() })); await page.click('#fcTbody tr[data-fcid="f8"] button'); const f2 = await ev(() => ({ n: document.querySelectorAll('#fcTbody tr[data-fcid]').length, all: fcs.length, err: tableErr() }));
  await page.fill('#fcFilter', ''); const f3 = await st(); check('filtering, deleting inside the filter and clearing it again all keep the table right', f1.n === 17 && !f1.err && f2.n === 16 && f2.all === 5000 && !f2.err && !f3.err && f3.rows < 60, JSON.stringify([f1, f2, f3]));
  // cửa sổ đổi cỡ, khu nhập liệu ẩn rồi hiện: dựng thêm cho đủ
  await ev(() => { $('fcTbody').closest('.scrollTbl').scrollTop = 80000; }); await page.waitForTimeout(80); await page.setViewportSize({ width: 1400, height: 1900 }); await page.waitForTimeout(150); const big = await st();
  await page.click('#bTglInputs'); await ev(() => { mutate(null, () => { fcs[0].name = 'đổi lúc ẩn'; }); }); await page.setViewportSize({ width: 1400, height: 900 }); await page.click('#bTglInputs'); await page.waitForTimeout(150); const shown = await st();
  check('a taller window builds more rows, and hiding then showing the input area keeps the table right', !big.err && big.last - big.first > 18 && !shown.err, JSON.stringify([big, shown]));
  const lang = await ev(() => { setLang('en'); const a = tableErr(); setLang('vi'); return a + tableErr(); }); check('switching the language relabels the rows of a long table', lang === '', lang);
});

await Promise.all([11, 12, 13].map(seed => runSeed(seed, 900)).concat(small, pure, scrolling, walking, editing));
fuzzed.sort((a, b) => a.seed - b.seed).forEach(f => check('FUZZ seed ' + f.seed + ': after any sequence of actions the kept screen equals a screen drawn from scratch', !f.bad && f.compared.org > 40 && f.compared.doc > 40 && f.compared.flow > 40, f.bad || JSON.stringify(f)));
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await app.close();
finish(R);
