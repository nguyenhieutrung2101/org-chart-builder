// Chất lượng ở tầng trình duyệt: mốc Save qua UI thật, vẽ theo tab đang mở với 2.000 FC (đếm lần vẽ + thời gian),
// dán Excel mơ hồ qua UI, mở file JSON trùng ID / tham chiếu hỏng qua ô chọn file.
import { openApp, finish } from './_browser.mjs';
import fsMod from 'node:fs';
const { page, errors, close } = await openApp();                  // #flow, tab Sơ đồ
const R = []; const check = (n, ok, x) => R.push((ok ? 'PASS' : 'FAIL') + '  ' + n + (x ? '  → ' + x : ''));
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const toast = () => ev(() => document.getElementById('msg').textContent);
const tf_ = (n) => String(n);

// ---- mốc Save qua UI: gõ vào ô chức danh, Save, gõ tiếp cùng ô -> phải dirty + cảnh báo đóng tab ----
await page.click('#bRoot');
await page.type('#fC', 'Giám đốc');
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bSave')]);
const saved = JSON.parse(require_fs().readFileSync(await dl.path(), 'utf8'));
check('Save writes the current title and clears dirty', saved.roots[0].title === 'Giám đốc' && (await ev(() => dirty)) === false);
await page.focus('#fC'); await page.keyboard.press('End'); await page.type('#fC', ' Vùng');   // panel vừa vẽ lại: con trỏ ở đầu ô
const sb = await ev(() => ({ dirty, warn: window.onbeforeunload(), lastSnap: JSON.parse(undoStack[undoStack.length - 1].ch[0][1]).title, title: nodes.get(rootIds[0]).title }));
check('REGRESSION (review #1): typing the same field after Save is dirty again, unload warns, undo boundary = saved state', sb.dirty === true && sb.warn === true && sb.lastSnap === 'Giám đốc' && sb.title === 'Giám đốc Vùng', JSON.stringify(sb));

// ---- vẽ theo tab đang mở: 2.000 FC × 50 nhóm, thao tác ở tab Sơ đồ không dựng lại bảng FC / luồng duyệt đang ẩn ----
// Đếm bằng bộ đếm lượt gọi có sẵn trong trình duyệt, không chèn gì vào app. took() = số lần mỗi hàm vẽ đã chạy kể từ lần hỏi trước
const cdp = await page.context().newCDPSession(page), COUNTED = { renderFcs: 'fcs', renderFlowResult: 'res', renderCanvas: 'canvas' };
await cdp.send('Profiler.enable'); await cdp.send('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
const took = async () => { const n = { fcs: 0, res: 0, canvas: 0 }; (await cdp.send('Profiler.takePreciseCoverage')).result.forEach(s => { if (/\/js\/ui\//.test(s.url)) s.functions.forEach(f => { if (COUNTED[f.functionName]) n[COUNTED[f.functionName]] += f.ranges[0].count; }); }); return n; };
await ev(() => {
  for (let i = 0; i < 50; i++) fcGroups.push({ id: newId('g'), code: 'FCG' + i, name: 'Nhóm ' + i, cbqlns: null, byCig: false });
  for (let i = 0; i < 2000; i++) fcs.push({ id: newId('f'), code: 'FC' + i, name: 'Fund ' + i, groupId: fcGroups[i % 50].id });
});
await took(); await ev(() => renderAll()); const nAll = await took();                      // đang ở tab Sơ đồ -> chỉ sơ đồ được vẽ
const ms = await ev(() => { const t0 = performance.now(); addChild(rootIds[0]); toggleStar(rootIds[0]); setT(rootIds[0], 'T1'); return Math.round(performance.now() - t0); }), nOrg = await took();
await ev(() => showTab('flow')); const nShow = await took();
await ev(() => { showTab('org'); showTab('flow'); }); const nAgain = await took();         // không đổi dữ liệu -> mở lại không vẽ lại
const tab = await ev(() => { const tb = document.getElementById('fcTbody'), row = tb.querySelector('tr').getBoundingClientRect().height; return { rows: Math.round(tb.getBoundingClientRect().height / row), stale: staleTabs.flow }; });
check('renderAll on the org tab renders the chart only (FC table / result untouched)', nAll.fcs === 0 && nAll.res === 0 && nAll.canvas === 1, JSON.stringify(nAll));
check('three org mutations with 2,000 FCs never rebuild the hidden FC table or result', nOrg.fcs === 0 && nOrg.res === 0 && nOrg.canvas >= 3, JSON.stringify(nOrg));
check('three org mutations with 2,000 FCs take under 150 ms in total (chart re-render only)', ms < 150, ms + ' ms');
check('opening the stale flow tab renders it exactly once; reopening without changes does not re-render', nShow.fcs === 1 && nShow.res === 1 && nAgain.fcs === 0 && nAgain.res === 0 && tab.rows === 2000 && !tab.stale, JSON.stringify([nShow, nAgain, tab]));
await page.fill('#fcFilter', 'FC1999'); await took();
await page.evaluate(() => { const inp = document.querySelector('#fcTbody tr input'); inp.focus(); for (let i = 0; i < 3; i++){ inp.value += 'X'; inp.dispatchEvent(new Event('input', { bubbles: true })); } });
await page.waitForTimeout(600);
const nTyped = await took(), typed = await ev(() => ({ code: fcs[1999].code, dirty }));
check('typing in an FC row patches in place: result recomputed once after the debounce, FC table not rebuilt', nTyped.fcs === 0 && nTyped.res === 1 && typed.code === 'FC1999XXX' && typed.dirty, JSON.stringify([nTyped, typed]));
await cdp.send('Profiler.stopPreciseCoverage'); await cdp.detach();

// ---- bảng luồng duyệt lớn: xem theo FC × tách CIG với 2.000 FC = 30.000 dòng dữ liệu -> chỉ dựng tối đa RES_ROW_CAP, lọc chọn dữ liệu trước khi vẽ, Copy vẫn đủ ----
const big = await ev(() => {
  fcGroups.forEach(g => { g.byCig = true; }); flowViewByFc = true;
  const t0 = performance.now(); renderFlowResult(); const ms = Math.round(performance.now() - t0);
  const rows = document.querySelectorAll('#flowResult tbody[data-blk] tr').length, cap = document.getElementById('resCap');
  document.getElementById('resFilter').value = 'FC1999'; renderFlowResult();
  const filtered = document.querySelectorAll('#flowResult tbody[data-blk] tr').length, capAfter = !!document.getElementById('resCap');
  const t1 = performance.now(); const lines = parsePaste(flowTsv()).filter(r => /^FC\d/.test(r[0])).length; const tsvMs = Math.round(performance.now() - t1);   // ô đầu chứa xuống dòng -> đếm bằng parser, không split
  document.getElementById('resFilter').value = ''; fcGroups.forEach(g => { g.byCig = false; }); flowViewByFc = false; renderFlowResult();
  return { rows, capNote: cap ? cap.textContent : '', ms, filtered, capAfter, lines, tsvMs, capConst: RES_ROW_CAP };
});
check('FC view × CIG split with 2,000 FCs renders at most RES_ROW_CAP rows plus a "showing n of total" note, in well under a second', big.rows <= big.capConst && big.capNote.includes(String(big.rows)) && big.capNote.includes('30000') && big.ms < 1000, JSON.stringify(big));
check('the result filter selects data before rendering (one FC = 15 rows across 3 CIGs, no cap note) and Copy still exports all 30,000 rows', big.filtered === 15 && !big.capAfter && big.lines === 30000, JSON.stringify(big));

// ---- dán Excel mơ hồ qua UI: hai box ★ cùng tên -> không gán, toast liệt kê dòng ----
await ev(() => { fcs = []; fcGroups = []; const r = rootIds[0]; addChild(r); addChild(r); const [a, b] = nodes.get(r).children.slice(-2);
  Object.assign(nodes.get(a), { title: 'GĐ 1', person: 'Nguyễn Văn A', star: true }); Object.assign(nodes.get(b), { title: 'GĐ 2', person: 'Nguyễn Văn A', star: true }); renderAll(); showTab('flow'); });
await page.click('#bPasteGrp');
await page.fill('#pasteTaGrp', 'FCG01\tMarketing\tNguyễn Văn A\nFCG02\tSales\tKhông Ai');
await page.click('#bPasteGrpGo');
const amb = await ev(() => ({ toast: document.getElementById('msg').textContent, cb: fcGroups.map(g => g.cbqlns), rows: document.querySelectorAll('#grpTbody tr[data-gid]').length, exp1: tf('impAmbCb', { name: 'Nguyễn Văn A', n: 2 }), exp2: tf('impNoCb', { name: 'Không Ai' }) }));
check('UI paste: ambiguous / unknown BMO names are left blank; the toast summarises', amb.cb.join(',') === ',' && amb.rows === 2 && amb.toast.includes(tf_(2)), amb.toast);
const notesBox = await ev(() => ({ visible: !document.getElementById('pasteNotesGrp').hidden && getComputedStyle(document.getElementById('pasteBoxGrp')).display !== 'none', text: document.getElementById('pasteNotesGrp').textContent, ta: document.getElementById('pasteTaGrp').value }));
check('the paste box stays open with the full review list (both rows, exact reasons) and an emptied textarea', notesBox.visible && notesBox.text.includes(amb.exp1) && notesBox.text.includes(amb.exp2) && notesBox.text.split('\n').length === 3 && notesBox.ta === '', notesBox.text);
await page.click('#bPasteGrpCancel');
check('Cancel closes the box and the list', await ev(() => getComputedStyle(document.getElementById('pasteBoxGrp')).display === 'none'));
await page.click('#bPaste');
await page.fill('#pasteTa', 'F1\tFund 1\tMarketing\nF2\tFund 2\tSales\tFCG02\nF3\tFund 3\tNope');
await page.click('#bPasteGo');
const fcp = await ev(() => ({ toast: document.getElementById('msg').textContent, groups: fcs.map(f => { const g = fcGroups.find(x => x.id === f.groupId); return g ? (g.code || g.name) : '-'; }), n: fcGroups.length }));
check('UI paste FC: group by unique name, by FCG code column, unknown group created', fcp.groups.join(',') === 'FCG01,FCG02,Nope' && fcp.n === 3 && fcp.toast.includes('3'), JSON.stringify(fcp));
// review 4 (R3): "Code" ở ô đầu có thể là mã thật -> checkbox "Dòng đầu là tiêu đề" hiện phép đoán, người dùng bỏ tick thì nhập cả hai dòng
await page.click('#bPaste');
await page.fill('#pasteTa', 'Code\tFirst fund\tSEA\nVN\tVietnam Fund\tSEA');
const guessed = await ev(() => ({ checked: document.getElementById('pasteHdr').checked, touched: document.getElementById('pasteHdr').dataset.touched }));
await page.click('#pasteHdr');
await page.click('#bPasteGo');
const hdr = await ev(() => ({ codes: fcs.map(f => f.code).slice(-2).join(','), n: fcs.length }));
check('paste box: first line "Code" auto-ticks the header checkbox; unticking it imports both rows (Code and VN) as data', guessed.checked === true && guessed.touched === '' && hdr.codes === 'Code,VN' && hdr.n === 5, JSON.stringify([guessed, hdr]));
await page.click('#bPaste');
await page.fill('#pasteTa', 'Mã FC\tTên\nF9\tNinth');
const guessed2 = await ev(() => document.getElementById('pasteHdr').checked);
await page.click('#bPasteGo');
check('a real label ("Mã FC") is guessed as header again on the next paste and dropped without any click', guessed2 === true && (await ev(() => fcs.length === 6 && fcs.slice(-1)[0].code === 'F9')));
// phép đoán lấy dòng đầu tiên CÓ CHỮ; đổi chữ trong hộp thì đoán lại và quên lần bấm trước đó
const hdrBox = () => ev(() => { const e = document.getElementById('pasteHdr'); return e.checked + ' ' + (e.dataset.touched || '-'); });
await page.click('#bPaste'); await page.fill('#pasteTa', '\n  \nMã FC\tTên\nF10\tTenth'); const p1 = await hdrBox(); await page.click('#pasteHdr'); const p2 = await hdrBox();
await page.fill('#pasteTa', 'FC011\tx'); const p3 = await hdrBox(); await page.fill('#pasteTa', '\nMã FC\tTên\nF10\tTenth'); const p4 = await hdrBox(); await page.click('#bPasteGo');
check('the paste box guesses the header from the first non-empty line; the user\'s own tick counts only after they click, and is forgotten when the text changes', p1 === 'true -' && p2 === 'false 1' && p3 === 'false -' && p4 === 'true -' && (await ev(() => fcs.length === 7 && fcs[6].code === 'F10')), [p1, p2, p3, p4].join(' | '));

// ---- mở file JSON qua ô chọn file: trùng ID -> từ chối, dữ liệu giữ nguyên; tham chiếu hỏng -> mở nhưng báo số lượng ----
page.on('dialog', d => d.accept());                              // tài liệu đang có thay đổi chưa lưu -> app hỏi trước khi mở file khác
const before = await ev(() => JSON.stringify(serializeAll()));
await page.setInputFiles('#fileIn', { name: 'dup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ v: 11, roots: [{ id: 'n1', t: 'CC', children: [] }, { id: 'n1', t: 'CC', children: [] }] })) });
await page.waitForFunction(() => document.getElementById('msg').textContent.includes('n1'));
const dup = await ev(() => ({ toast: document.getElementById('msg').textContent, same: JSON.stringify(serializeAll()), exp: tf('msgBadStructWhy', { why: tf('errDupId', { id: 'n1' }) }) }));
check('duplicate node id in a file: rejected with the id named, current data untouched', dup.toast === dup.exp && dup.same === before, dup.toast);
await page.setInputFiles('#fileIn', { name: 'dangling.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ v: 11, roots: [{ id: 'n1', t: 'CC', children: [] }], fcGroups: [{ id: 'g1', code: 'A', name: 'x', cbqlns: 'n99' }], fcs: [{ id: 'f1', code: 'F', name: '', groupId: 'g77' }], roleBoxes: [{ id: 'r1', kind: 'node', nodeId: 'n42' }], cigs: [] })) });
await page.waitForFunction(() => document.getElementById('msg').textContent.includes(t('msgOpened')));
const dang = await ev(() => ({ toast: document.getElementById('msg').textContent, exp: t('msgOpened') + ' · ' + tf('msgDroppedRefs', { n: 3 }), inv: checkInvariants(), nodes: nodes.size, dirty }));
check('file with 3 broken references: opened, references dropped, count shown, invariants hold, not dirty', dang.toast === dang.exp && dang.inv.length === 0 && dang.nodes === 1 && dang.dirty === false, JSON.stringify(dang));

check('no page/console errors', errors.length === 0, errors.join(' | '));
await close();
finish(R);

function require_fs(){ return fsMod; }
