// Luật duyệt trên trình duyệt thật: ma trận theo Chung / ô riêng của CIG, bảng kết quả tự giải thích, bảng Kiểm tra luật, cảnh báo chữ in quá nhỏ
import { openApp, finish } from './_browser.mjs';
const R = []; const check = (n, ok, x) => R.push((ok ? 'PASS' : 'FAIL') + '  ' + n + (x ? '  → ' + x : ''));

// Nhánh: g1 An + g2 Bình = VH · g3 Chi = SM · g4 không nhánh nào · g5 chưa có CBQLNS. CI-SM có 1 ô riêng ở chế độ Luồng
const DOC = {
  v: 12, ruleMode: 'flow', vroots: [], vlineGrids: { '': {} },
  cigs: [{ id: 'c1', code: 'CI-SM', name: 'Sales & Marketing' }, { id: 'c2', code: 'CI-TE', name: 'Travel' }],
  roots: [{ id: 'n1', t: 'CC', dept: 'BAN GIÁM ĐỐC', title: 'CEO', person: 'Quân', children: [
    { id: 'n2', t: 'T1', dept: 'KHỐI VẬN HÀNH', title: 'COO', person: 'Hà', br: 'VH', star: true, children: [{ id: 'n4', t: 'T2', dept: 'VÙNG 1', title: 'GĐ 1', person: 'An', star: true }, { id: 'n5', t: 'T2', dept: 'VÙNG 2', title: 'GĐ 2', person: 'Bình', star: true }] },
    { id: 'n3', t: 'T1', dept: 'KHỐI KINH DOANH', title: 'CCO', person: 'Thịnh', br: 'SM', children: [{ id: 'n6', t: 'T2', dept: 'MARKETING', title: 'CMO', person: 'Chi', star: true }] },
    { id: 'n8', t: 'T1', dept: 'KIỂM TOÁN', title: 'CAE', person: 'Mai', star: true }] }],
  fcGroups: [{ id: 'g1', code: 'FCG01', name: 'Vùng 1', cbqlns: 'n4', byCig: false }, { id: 'g2', code: 'FCG02', name: 'Vùng 2', cbqlns: 'n5', byCig: false }, { id: 'g3', code: 'FCG03', name: 'Marketing', cbqlns: 'n6', byCig: true },
    { id: 'g4', code: 'FCG04', name: 'Kiểm toán', cbqlns: 'n8', byCig: false }, { id: 'g5', code: 'FCG05', name: 'Dự án mới', cbqlns: null, byCig: false }],
  fcs: [{ id: 'f1', code: 'VH001', name: 'Depot', groupId: 'g1' }, { id: 'f2', code: 'MK001', name: 'Ads', groupId: 'g3' }, { id: 'f3', code: 'XX001', name: 'Chưa gán', groupId: null }],
  roleBoxes: [{ id: 'r1', kind: 'node', nodeId: 'n1' }, { id: 'r2', kind: 'node', nodeId: 'n2' }, { id: 'r3', kind: 'node', nodeId: 'n3' }, { id: 'r4', kind: 'free', title: 'CFO', person: 'Phúc' }],
  ruleGrids: { '': { 'Vàng': { 'PD': { VH: 'r2', REST: 'r1' } }, 'Đỏ': { 'TĐ3': { VH: 'r2' }, 'TĐ4': { ALL: 'r4' }, 'PD': { ALL: 'r1' } }, 'Tím': { 'PD': { ALL: 'r1' } }, 'NNS': { 'PD': { ALL: 'r1' } } },
    c1: { 'Đỏ': { 'TĐ4': { ALL: 'none' } } } }
};
async function part(name, opts, tab, fn){
  const app = await openApp(opts), ev = (f, ...a) => app.page.evaluate(f, ...a);
  await ev(([d, tab]) => { setLang('vi'); applyState(d); renderAll(); if (tab) showTab(tab); }, [DOC, tab]);
  try { await fn(app.page, ev, app.errors); }
  catch (e){ check(name + ' chạy hết', false, String(e.message).split('\n')[0]); }
  check(name + ': no page/console errors', app.errors.length === 0, app.errors.join(' | '));
  await app.close();
}
const td = (flow, col) => '#ruleTbody td[data-cell="' + flow + '|' + col + '"]';

await Promise.all([
part('Ma trận luật', { hash: '#flow' }, 'rules', async (page, ev) => {
  const view = () => ev(() => ({ chips: document.querySelectorAll('#ruleTbody .chip:not(.locked)').length, inh: document.querySelectorAll('#ruleTbody .chip.inh').length, own: [...document.querySelectorAll('#ruleTbody td.own')].map(x => x.dataset.cell).join(),
    tabs: [...document.querySelectorAll('#cigToggle button')].map(b => b.textContent + (b.classList.contains('active') ? '*' : '')).join(' | '), note: document.getElementById('scenNote').textContent, all: !document.getElementById('bFollowAll').hidden }));
  const tsv = (g, flow) => ev(([g, flow]) => { const S = approvalState(); return resolveRow(S, S.groups.find(x => x.id === g), flow, '').map(r => stepText(S, r).replace(/\n/g, ' ')).join('|'); }, [g, flow]);
  const a = await view(), hints = await ev(() => ({ miss: [...document.querySelectorAll('#ruleTbody .cellMiss')].map(x => x.closest('td').dataset.cell + ' ' + x.textContent).join(), by: [...document.querySelectorAll('#ruleTbody .cellOwned')].map(x => x.closest('td').dataset.cell + ' ' + x.textContent).join() }));
  check('Common: nothing is faded; a cell that leaves a used branch without an approver says which; a cell changed by a CIG says who changed it',
    a.inh === 0 && a.own === '' && !a.all && a.tabs === 'Chung* | CI-SM · 1 | CI-TE' && /^Đỏ\|TĐ3 .*Còn lại|^Đỏ\|TĐ3 .*Kinh doanh/.test(hints.miss) && /^Đỏ\|TĐ4 .*CI-SM/.test(hints.by), JSON.stringify([a, hints]));
  // tick "Cấp dưới tự PD" nằm trên chip: chỉ box lấy từ sơ đồ và có CBQLNS ★ bên dưới; bật bằng chuột thật rồi xem kết quả
  const ticks = await ev(() => ({ cells: [...document.querySelectorAll('#ruleTbody .pdCk')].map(x => x.closest('td').dataset.cell).join(), palette: document.querySelectorAll('#roleList input[type=checkbox]').length }));
  await page.click(td('Vàng', 'PD') + ' .chip[data-rid="r2"] .pdCk input');
  const g1 = await tsv('g1', 'Vàng'), other = await ev(() => [...document.querySelectorAll('#ruleTbody .pdCk.on')].map(x => x.closest('td').dataset.cell + ' ' + x.closest('.chip').dataset.rid).join());
  check('A3: the "BMO below approves" tick sits on the chip (chart boxes only), no longer in the palette; ticking changes that cell only', /Vàng\|PD/.test(ticks.cells) && !/Đỏ\|TĐ4/.test(ticks.cells) && ticks.palette === 0 && /An.*tự PD/.test(g1) && other === 'Vàng|PD r2', JSON.stringify([ticks, g1, other]));
  // xem một CIG: ô theo Chung vẽ mờ, ô riêng có viền + nút ↺
  await page.click('#cigToggle button[data-cig="c1"]'); const b = await view(), hist = await ev(() => undoStack.length);
  check('A4: a CIG shows the Common cells faded and marks only the cells it changed; just looking at a CIG is not a change', b.own === 'Đỏ|TĐ4' && b.inh === b.chips - 1 && b.all && /1 ô/.test(b.note) && hist === 1, JSON.stringify([b, hist]));
  await page.click(td('Đỏ', 'PD') + ' .chip .sc'); const c = await view();
  check('A4: editing a faded cell splits off that cell only', c.own === 'Đỏ|TĐ4,Đỏ|PD' && c.inh === c.chips - 2 && /CI-SM · 2\*/.test(c.tabs), JSON.stringify(c));
  await page.click(td('Đỏ', 'PD') + ' .ownBar .rm'); const d = await view();
  check('A4: ↺ returns the cell to Common', d.own === 'Đỏ|TĐ4' && /CI-SM · 1\*/.test(d.tabs), JSON.stringify(d));
  await page.click(td('Đỏ', 'PD') + ' .chip .rm'); const e = await ev((s) => { const x = document.querySelector(s); return { chip: x.querySelectorAll('.noneChip').length, rm: x.querySelectorAll('.chip .rm').length, back: x.querySelectorAll('.ownBar .rm').length, toast: document.getElementById('msg').textContent }; }, td('Đỏ', 'PD'));
  check('✕ in a CIG cell turns it into "No such step" for that CIG, says so, and leaves only ↺ to go back', e.chip === 1 && e.rm === 0 && e.back === 1 && /CI-SM/.test(e.toast), JSON.stringify(e));
  await page.click('#bFollowAll'); const f = await view(); await page.keyboard.press('Control+z'); const g = await view();
  check('"Follow Common everywhere" clears every changed cell and hides itself; Ctrl+Z brings them back', f.own === '' && f.inh === f.chips && !f.all && g.own === 'Đỏ|TĐ4,Đỏ|PD' && g.all, JSON.stringify([f, g]));
  // kéo thả box cố định "Không có bước này" bằng chuột thật
  await page.click('#cigToggle button[data-cig=""]'); await page.dragAndDrop('#roleList .noneCard .topRow', td('Tím', 'TĐ2'));
  const n = await ev(() => JSON.stringify(ruleGrids['']['Tím'])), nk = await tsv('g1', 'Tím');
  check('the fixed box "No such step" can be dragged into any cell and cannot be deleted', n === '{"PD":{"ALL":"r1"},"TĐ2":{"ALL":"none"}}' && nk.split('|')[1] === '—' && (await ev(() => document.querySelectorAll('#roleList .noneCard .rm').length)) === 0, n + ' ' + nk);
  await page.click('#modeVline'); const v = await ev(() => [...document.querySelectorAll('#roleList .roleCard')].map(x => x.className.replace('roleCard', '').trim()).join()); await page.click('#modeFlow');
  check('both fixed boxes are offered in vertical-line mode', v.startsWith('vlineCard,noneCard'), v);
  // in ma trận: không nút, ô theo Chung không còn mờ
  await page.click('#cigToggle button[data-cig="c1"]'); await page.emulateMedia({ media: 'print' });
  const pr = await ev(() => ({ btn: [...document.querySelectorAll('#ruleTbody button, #ruleTbody .pdCk:not(.on), #bFollowAll')].filter(x => x.getClientRects().length).length, op: getComputedStyle(document.querySelector('#ruleTbody .chip.inh')).opacity }));
  await page.emulateMedia({ media: 'screen' });
  check('the printed matrix has no buttons or unticked boxes and prints Common cells at full strength', pr.btn === 0 && pr.op === '1', JSON.stringify(pr));
}),

part('Bảng kết quả và Kiểm tra luật', { hash: '#flow', width: 1440, height: 900 }, 'flow', async (page, ev) => {
  const btn = () => ev(() => { const b = document.getElementById('bCheck'); return b.className + ' ' + b.textContent + ' ' + b.getAttribute('aria-expanded') + ' ' + document.querySelectorAll('#checkBox .ckRow').length; });
  // A5: chữ đỏ khác "—"
  const cells = await ev(() => { const o = {}; document.querySelectorAll('#flowResult td.miss, #flowResult td.dash').forEach(x => { if (x.colSpan === 1) o[x.className] = [...new Set((o[x.className] || []).concat(x.textContent))]; });
    return { miss: o.miss, dash: o.dash, color: getComputedStyle(document.querySelector('#flowResult td.miss')).color }; });
  check('A5: a missing approver is spelled out in red; "—" is left for "no such step"', cells.dash.join() === '—' && cells.color === 'rgb(179, 38, 30)' && cells.miss.includes('(chưa gán CBQLNS)') && cells.miss.includes('(chưa có luật cho nhánh Kinh doanh)') && !cells.miss.includes('—'), JSON.stringify(cells));
  // rê chuột vào một ô: vì sao ra người này
  const cell = page.locator('#flowResult tbody').first().locator('tr', { hasText: 'Vàng' }).locator('td').last(); await cell.hover(); const tip = await cell.getAttribute('title'), txt = await cell.textContent();
  check('hovering a result cell explains where the approver comes from', /COO/.test(txt) && /Vận hành/.test(tip) && /COO|KHỐI VẬN HÀNH/.test(tip) && /Chung/.test(tip), JSON.stringify([txt, tip]));
  const b0 = await btn(); await page.click('#bCheck'); const b1 = await btn();
  const list = await ev(() => checkList(approvalState()).map(x => (x.bad ? 'E' : 'W') + x.kind).join());
  check('A6: the check button shows how many things need attention and opens the list', /^chk bad Kiểm tra luật · \d+ false 0$/.test(b0) && /true \d+$/.test(b1) && +/· (\d+)/.exec(b1)[1] === +/(\d+)$/.exec(b1)[1] && /EnoBmo/.test(list) && /EnoRule/.test(list) && /EfcNoGroup/.test(list), b1 + ' | ' + list);
  const bar = await ev(() => ({ tab: [tabFlow.scrollHeight, tabFlow.clientHeight], page: [document.documentElement.scrollHeight, innerHeight] }));
  check('opening the list adds no scroll bar to the tab', bar.tab[0] <= bar.tab[1] && bar.page[0] <= bar.page[1], JSON.stringify(bar));
  // chip nhóm -> đúng dòng nhập liệu, kể cả khi khu nhập liệu đang ẩn và ô lọc đang che dòng đó
  await page.fill('#grpFilter', 'FCG01'); await page.click('#bTglInputs'); await page.click('#checkBox .ckRow.bad .ckChip');
  const row = await ev(() => { const tr = document.activeElement.closest('tr'), r = tr && tr.getBoundingClientRect(); return { gid: tr && tr.dataset.gid, hit: !!tr && tr.classList.contains('hit'), vis: !!r && r.height > 0, flt: document.getElementById('grpFilter').value, inputs: document.getElementById('flowInputs').offsetHeight > 0 }; });
  check('clicking a group in the list goes to its row, even when the input area is hidden or filtered', row.gid === 'g5' && row.hit && row.vis && row.flt === '' && row.inputs, JSON.stringify(row));
  // "Mở ô luật" -> đúng bộ luật, đúng ô, viền xanh rồi tự tắt
  await page.click('#checkBox .ckRow:has(.ckAct) .ckAct'); const at = await ev(() => { const x = document.querySelector('#ruleTbody td.hit'); return { tab: V.tab, cig: curCig, cell: x && x.dataset.cell }; });
  await page.waitForFunction(() => !document.querySelector('#ruleTbody td.hit'), null, { timeout: 4000 });
  check('"Open rule cell" lands on the very cell to fix, outlined for a moment', at.tab === 'rules' && at.cig === '' && at.cell === 'Đỏ|TĐ3', JSON.stringify(at));
  // sửa hết -> nút xanh ✓
  await page.dragAndDrop('#roleList .noneCard .topRow', td('Đỏ', 'TĐ3')); const added = await ev(() => JSON.stringify(ruleGrids['']['Đỏ']['TĐ3']));
  await ev(() => { mutate(null, () => { fcs[2].groupId = 'g4'; fcGroups[4].cbqlns = 'n2'; fcGroups[2].byCig = true; ruleGrids['']['Vàng']['PD'] = { ALL: 'r1' }; delete ruleGrids.c1; }); showTab('flow'); });
  const left = await ev(() => checkList(approvalState()).map(x => x.kind).join()), b2 = await btn();
  await ev(() => { mutate(null, () => { ruleGrids[''] = { 'Vàng': { 'PD': { ALL: 'r1' } }, 'Đỏ': { 'PD': { ALL: 'r1' } }, 'Tím': { 'PD': { ALL: 'r1' } }, 'NNS': { 'PD': { ALL: 'r1' } } }; }); renderFlow(); });
  const b3 = await btn(), okTxt = await ev(() => document.getElementById('checkBox').textContent);
  check('a box dropped into a cell with named branches takes the next free branch; the list shrinks as gaps are closed and the button ends as ✓', added === '{"VH":"r2","SM":"none"}' && left === 'noRule,same' && /· 2 true 2$/.test(b2) && /^chk ok Kiểm tra luật ✓ true 0$/.test(b3) && okTxt.length > 10, JSON.stringify([added, left, b2, b3, okTxt]));
  // card thu gọn: bấm Kiểm tra luật thì mở ra
  await page.click('#bCheck'); await page.click('#tglRes'); await page.click('#bCheck');
  const open = await ev(() => ({ body: document.getElementById('resBody').offsetHeight > 0, box: document.getElementById('checkBox').offsetHeight > 0 }));
  check('the check button also opens a collapsed result card', open.body && open.box, JSON.stringify(open));
  // đổi ngôn ngữ, rồi bản in: danh sách kiểm tra không in ra
  await ev(() => setLang('en')); const en = await btn(); await ev(() => setLang('vi')); await page.emulateMedia({ media: 'print' });
  const pr = await ev(() => [document.getElementById('checkBox'), document.getElementById('bCheck'), document.querySelector('#flowResult table')].map(x => x.getClientRects().length > 0 && x.offsetHeight > 0 ? 1 : 0).join()); await page.emulateMedia({ media: 'screen' });
  check('the button follows the language; neither it nor the list is printed', /Rule check/.test(en) && pr === '0,0,1', en + ' | ' + pr);
}),

// Mở file của bản trước: "Còn lại" giờ gồm cả các nhánh không ghi trong ô, nên có ô thêm người duyệt. App phải nói ra những ô đó
part('Mở file cũ', { hash: '#flow' }, 'flow', async (page, ev) => {
  await ev(() => { mutate(null, () => { ruleGrids = { '': { 'Đỏ': { 'TĐ2': { VH: 'r2', REST: 'r4' }, 'PD': { ALL: 'r1' } } } }; }); });
  const now = await ev(() => serializeAll()), t_ = (k) => ev((k) => t(k), k), seen = await t_('ckSeen'); page.on('dialog', d => d.accept());
  const open = async (o) => { await ev(() => { document.getElementById('msg').textContent = ''; }); await page.setInputFiles('#fileIn', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(o)) }); await page.waitForFunction((s) => document.getElementById('msg').textContent.startsWith(s), await t_('msgOpened')); return ev(() => document.getElementById('msg').textContent); };
  const note = () => ev((seen) => [...document.querySelectorAll('#checkBox .ckRow')].filter(r => { const b = r.querySelector('.ckAct'); return b && b.textContent === seen; }).map(r => [...r.querySelectorAll('.ckChip')].map(c => c.textContent).join()), seen);
  await page.click('#bCheck'); const before = await note(), toast = await open({ ...now, v: 11 }), list = await note();
  check('opening an old file reports the cells where "Others" now approves for more branches, in the toast and in the rule check', before.length === 0 && /1 ô/.test(toast) && list.length === 1 && list[0] === 'Đỏ TĐ2: Kinh doanh', toast + ' | ' + JSON.stringify([before, list]));
  await page.keyboard.press('Control+z'); const back = await note();
  await open({ ...now, v: 11 }); const again = await note(); await page.locator('#checkBox .ckAct', { hasText: seen }).click(); const got = await note();
  const plain = await open(now), last = await note();
  check('the note goes away with Undo to the previous document, with "Got it", and for a file saved by this version', back.length === 0 && again.length === 1 && got.length === 0 && last.length === 0 && !/ô/.test(plain), JSON.stringify([back, again, got, last, plain]));
}),

part('Màn hình thấp', { hash: '#flow', width: 1366, height: 650 }, 'flow', async (page, ev) => {
  await ev(() => { mutate(null, () => { for (let i = 0; i < 40; i++) fcGroups.push({ id: newId('g'), code: 'X' + i, name: 'Nhóm ' + i, cbqlns: 'n4', byCig: false }); }); renderFlow(); });
  const h0 = await ev(() => document.getElementById('flowResult').offsetHeight), w = () => ev(() => { const r = document.getElementById('resSec').getBoundingClientRect(); return r.left + ' ' + r.right; });
  const w1 = await w(); await page.click('#bCheck'); const w2 = await w(); await page.click('#bTglInputs'); const w3 = await w(), bar = await ev(() => tabFlow.scrollHeight > tabFlow.clientHeight); await page.click('#bTglInputs');
  check('the tab scroll bar has its own room: whether it shows or not, nothing moves sideways', w1 === w2 && w2 === w3 && !bar, [w1, w2, w3, bar].join(' | '));
  const m = await ev(() => { const b = document.getElementById('checkBox').getBoundingClientRect(); return { tbl: document.getElementById('flowResult').offsetHeight, list: Math.round(b.height), seen: b.top < innerHeight && b.bottom > 0 }; });
  check('REGRESSION: on a low screen with many groups the result table keeps a usable height, and the opened list is in view', h0 >= 80 && m.tbl >= 80 && m.list > 40 && m.seen, JSON.stringify([h0, m]));
}),

part('Chữ in quá nhỏ', { hash: '#doc', width: 1440, height: 900 }, '', async (page, ev, errors) => {
  const see = () => ev(() => { const w = document.getElementById('docWarn'), n = document.getElementById('dpWarn'), p = document.querySelector('#docPage .l-person'), s = +/scale\(([\d.e-]+)\)/.exec(document.querySelector('.dchart').getAttribute('transform'))[1];
    return { pill: w.getClientRects().length ? w.textContent : '', note: n.getClientRects().length ? n.textContent : '', real: +(parseFloat(p.getAttribute('font-size')) * s * 72 / 25.4).toFixed(1) }; });
  const set = (o) => ev((o) => { mutate(null, () => { Object.assign(doc, o.doc || {}); Object.assign(doc.show, o.show || {}); }); renderDocAll(); }, o);
  const a = await see(), left = await ev(() => document.getElementById('bTglDPanel').getBoundingClientRect().left);
  check('C5: a chart that prints at a readable size gets no warning', a.real >= 5 && a.pill === '' && a.note === '', JSON.stringify(a));
  await ev(() => { mutate(null, () => { for (let i = 0; i < 26; i++) nodes.get('n1').children.push(nn('', 'Box ' + i, 'Người ' + i, 'T3', 'n1')); }); renderDocAll(); });
  const b = await see(), left2 = await ev(() => document.getElementById('bTglDPanel').getBoundingClientRect().left), pt = String(b.real).replace('.', ',');
  check('C5: shrinking the chart onto the page warns with the real printed size and what to change, without pushing any toolbar button', b.real < 5 && b.pill.includes(pt + ' pt') && b.note.includes(pt + ' pt') && /khổ giấy lớn hơn/.test(b.note) && /xếp dọc/.test(b.note) && !/ngang/.test(b.note) && left === left2, JSON.stringify([b, left, left2]));
  await set({ doc: { orient: 'P' } }); const p = await see(); await set({ doc: { orient: 'L', page: 'A2' } }); const a2 = await see();
  check('C5: the advice fits the page: portrait also suggests landscape, the largest paper is not told to grow', /trang ngang/.test(p.note) && !/khổ giấy lớn hơn/.test(a2.note), JSON.stringify([p.note, a2]));
  await set({ doc: { page: 'A4' }, show: { fit: false } }); const cut = await see(); await set({ show: { fit: true } });
  check('C5: with shrinking off, a chart larger than the page is reported as cut off', /bị cắt/.test(cut.pill) && /Tự co/.test(cut.note), JSON.stringify(cut));
  await page.click('#docWarn'); const toast = await ev(() => document.getElementById('msg').textContent);
  await ev(() => { window.print = () => { window.__p = document.getElementById('msg').textContent; }; msg('x'); }); await page.click('#bPrint'); const after = await ev(() => document.getElementById('msg').textContent);
  check('C5: clicking the warning explains it, and printing repeats it', toast.includes(pt + ' pt') && after.includes(pt + ' pt'), toast + ' | ' + after);
  await ev(() => setLang('en')); const en = await see(); await page.emulateMedia({ media: 'print' });
  const shown = await ev(() => document.getElementById('docWarn').getClientRects().length); await page.emulateMedia({ media: 'screen' });
  check('C5: the warning follows the language and is never printed', /Prints at \d[\d.]* pt/.test(en.pill) && shown === 0, JSON.stringify(en));
})
]);
finish(R);
