// Đợt 1 sau lần review toàn bộ code base, phần chỉ thấy được trên trình duyệt thật: chữ trong PDF, đầu trang, in từ mọi module, zoom vừa màn hình,
// logo, Ctrl+Z đúng chỗ, mở file khi chưa lưu, bộ gõ, dòng mới trong bảng, chính sách CSP. Phần logic thuần nằm ở logic.test.mjs.
import { openApp, finish } from './_browser.mjs';
import fs from 'node:fs';
const R = []; const check = (n, ok, x) => R.push((ok ? 'PASS' : 'FAIL') + '  ' + n + (x ? '  → ' + x : ''));

// Mỗi phần một trình duyệt riêng, chạy cùng lúc. Phần nào vỡ giữa chừng thì thành một dòng FAIL, các phần khác vẫn chạy.
async function part(name, hash, fn){
  const app = await openApp({ hash }), ev = (f, ...a) => app.page.evaluate(f, ...a);
  await ev(() => setLang('vi'));
  try { await fn(app.page, ev, app.errors); }
  catch (e){ check(name + ' chạy hết', false, String(e.message).split('\n')[0]); }
  check(name + ': no page/console errors', app.errors.length === 0, app.errors.join(' | '));
  await app.close();
}
const LONG = ['KHỐI TÀI CHÍNH KẾ TOÁN VÀ QUẢN TRỊ RỦI RO', 'TRUNG TÂM VẬN HÀNH VÀ DỊCH VỤ KHÁCH HÀNG', 'PHÒNG CÔNG NGHỆ THÔNG TIN VÀ CHUYỂN ĐỔI SỐ', 'PHÒNG MUA HÀNG VÀ QUẢN LÝ NHÀ CUNG CẤP'];

await Promise.all([
part('PDF', '#doc', async (page, ev, errors) => {
  await ev((LONG) => { addRoot(); const r = rootIds[0]; for (let i = 0; i < 6; i++) addChild(r); let i = 0;
    mutate(null, () => nodes.forEach(n => { n.dept = LONG[i++ % LONG.length]; n.title = 'Giám đốc phụ trách khu vực miền Trung'; n.person = 'Nguyễn Thị Minh Hoàng Phương Anh'; })); }, LONG);
  // C7: thư viện PDF tải hỏng một lần -> báo lỗi mạng, bấm lại là được
  await page.route('**/jspdf.umd.min.js', r => r.abort());
  await page.click('#bPdf'); await page.waitForFunction(() => !document.getElementById('bPdf').disabled);
  const t1 = await ev(() => document.getElementById('msg').textContent), exp1 = await ev(() => t('msgPdfNet'));
  await page.unroute('**/jspdf.umd.min.js'); errors.length = 0;                     // lỗi tải vừa rồi là cố ý
  const pdf = async () => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('#bPdf')]); await page.waitForFunction(() => !document.getElementById('bPdf').disabled); return fs.readFileSync(await d.path()); };
  const first = await pdf();
  check('REGRESSION C7: when the PDF library fails to load once, the toast says so and the next click works', t1 === exp1 && first.subarray(0, 5).toString() === '%PDF-', t1);
  // A1: đo đúng các dòng chữ đang nằm trong svg đem đi tạo PDF, bằng chính font được nhúng (đăng ký dưới tên khác)
  const m = await ev(async () => {
    for (const [f, w, s] of [['Regular', '400', 'normal'], ['Bold', '700', 'normal'], ['Italic', '400', 'italic'], ['BoldItalic', '700', 'italic']]) document.fonts.add(await new FontFace('Truth', await (await fetch('fonts/LiberationSans-' + f + '.ttf')).arrayBuffer(), { weight: w, style: s }).load());
    const J = window.jspdf.jsPDF, o = J.API.svg; window.__svg = null; J.API.svg = function(el){ window.__svg = el.cloneNode(true); return o.apply(this, arguments); };
    const cv = document.createElement('canvas').getContext('2d'), w = (e) => { cv.font = (e.getAttribute('font-style') || 'normal') + ' ' + (e.getAttribute('font-weight') || 'normal') + ' 100px Truth'; return cv.measureText(e.textContent).width * +e.getAttribute('font-size') / 100; };
    const out = {};
    for (const font of ['app', 'arial']){ docSet('font', () => { doc.font = font; }); renderDPage(); document.getElementById('bPdf').click(); while (!window.__svg || document.getElementById('bPdf').disabled) await new Promise(r => setTimeout(r, 30));
      const L = [...__svg.querySelectorAll('.dbox text')].filter(e => /^l-/.test(e.getAttribute('class') || '')); out[font] = { lines: L.length, max: +Math.max(...L.map(w)).toFixed(2) }; window.__svg = null; }
    return { out, inner: DBOX.w - 3 };
  });
  check('REGRESSION A1: every line put into the PDF, measured with the very font that is embedded, fits inside its box (app font and Arial)', ['app', 'arial'].every(k => m.out[k].lines >= 28 && m.out[k].max <= m.inner), JSON.stringify(m));
}),

part('Trang in', '#doc', async (page, ev) => {
  await ev((LONG) => { addRoot(); const r = rootIds[0]; addChild(r); addChild(r);
    const crowd = nodes.get(r).children[0];
    mutate(null, () => { Object.assign(nodes.get(crowd), { dept: LONG[0], title: 'Trưởng phòng', person: Array.from({ length: 14 }, (_, i) => 'Người số ' + (i + 1)).join('\n') });
      doc.orient = 'P'; doc.logo = '<svg width="240" height="60" viewBox="0 0 240 60"><rect width="240" height="60" fill="#1d3557"/></svg>';
      doc.header = 'Sơ đồ tổ chức công ty cổ phần thương mại và dịch vụ quốc tế miền Trung và Tây Nguyên năm 2026';
      doc.code.author = 'Phòng Tổ chức nhân sự và Ban Trợ lý Tổng giám đốc phối hợp soạn thảo, có tham vấn tất cả các khối và các đơn vị thành viên';
      doc.notes = [{ key: 'A', text: 'Báo cáo đồng thời cho Tổng giám đốc và Trưởng ban Kiểm soát nội bộ trong giai đoạn chuyển đổi mô hình tổ chức của toàn hệ thống trong nước và nước ngoài' }, { key: 'B', text: 'Kiêm nhiệm' }]; });
    renderDocAll(); window.__crowd = crowd; }, LONG);
  const g = await ev(() => {
    const P = docPageSize(), svg = document.querySelector('#docPage svg'), bb = (e) => { const b = e.getBBox(); return [b.x, b.y, b.x + b.width, b.y + b.height]; };
    const heads = [...svg.querySelectorAll('text')].filter(e => !e.closest('.dbox') && !e.closest('.dlegend')).map(e => ({ s: e.textContent.slice(0, 24), b: bb(e).map(v => +v.toFixed(1)) }));
    const lg = bb(svg.querySelector('.dlegend')), logo = svg.querySelector('.dlogo'), lb = ['x', 'y', 'width', 'height'].map(k => +logo.getAttribute(k));
    const hit = (a, b) => a[0] < b[2] - 0.3 && b[0] < a[2] - 0.3 && a[1] < b[3] - 0.3 && b[1] < a[3] - 0.3;
    const box = svg.querySelector('.dbox[data-id="' + window.__crowd + '"]'), bg = bb(box.querySelector('rect.bg')), T = [...box.querySelectorAll('text')].filter(e => /^l-/.test(e.getAttribute('class') || '')).map(bb);
    return { W: P.w, n: heads.length, out: heads.filter(h => h.b[0] < DOC_M - 0.3 || h.b[2] > P.w - DOC_M + 0.3), onLegend: heads.filter(h => hit(h.b, lg)), onLogo: heads.filter(h => hit(h.b, [lb[0], lb[1], lb[0] + lb[2], lb[1] + lb[3]])),
             people: T.length, box: bg, top: Math.min(...T.map(b => b[1])), bottom: Math.max(...T.map(b => b[3])) };
  });
  check('REGRESSION C3: a long title, document-code values and notes wrap inside the page and never run under the legend or the logo', g.n > 8 && g.out.length === 0 && g.onLegend.length === 0 && g.onLogo.length === 0, JSON.stringify([g.n, g.out, g.onLegend, g.onLogo]));
  check('REGRESSION C4: a box with 14 people still holds all its text', g.people >= 16 && g.top >= g.box[1] - 0.2 && g.bottom <= g.box[3] + 0.2, JSON.stringify([g.people, g.box, g.top, g.bottom]));
  // C2: logo là một ảnh, dùng lại đúng phần tử đó khi gõ (không nạp lại nên không nháy)
  const same = await ev(async () => { const el = document.querySelector('#docPage .dlogo'); let loads = 0; el.addEventListener('load', () => loads++); for (let i = 0; i < 5; i++){ docSet('header', () => { doc.header = 'x' + i; }); await new Promise(r => requestAnimationFrame(r)); } return { same: document.querySelector('#docPage .dlogo') === el, loads }; });
  check('typing keeps the very same logo element on the page (no reload, no flicker)', same.same && same.loads === 0, JSON.stringify(same));
  // C2: năm kiểu xuất hay gặp — bản làm phẳng cho PDF phải ra đúng hình của bản gốc (so từng điểm ảnh, cả hai do trình duyệt vẽ)
  const logos = { 'Figma (fill none ở gốc)': '<svg viewBox="0 0 120 40" fill="none"><path d="M10 30L30 10L50 30L70 10" stroke="#ED1C24" stroke-width="4"/><circle cx="95" cy="20" r="12" stroke="#1D3557" stroke-width="4"/></svg>',
    'Icon (kiểu dáng ở gốc)': '<svg viewBox="0 0 24 24" fill="none" stroke="#00AB78" stroke-width="2" stroke-linecap="round"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/></svg>',
    'Illustrator (.a,.b)': '<svg viewBox="0 0 120 40"><style>.a,.b{fill:none;stroke:#e30613;stroke-width:4px}.b{fill:#1d3557;stroke:none}</style><circle class="a" cx="30" cy="20" r="14"/><rect class="b" x="60" y="8" width="50" height="24"/></svg>',
    'Inkscape (fill-rule trong style)': '<svg viewBox="0 0 120 40"><path style="fill:#1d3557;fill-rule:evenodd" d="M5 5h40v30h-40zM15 12h20v16h-20z"/><g style="fill:#e30613"><rect x="60" y="5" width="50" height="30"/></g></svg>',
    'Ưu tiên CSS (id, !important, inline)': '<svg viewBox="0 0 120 40"><style>rect{fill:#f00!important}.c{fill:#0f0}#d{fill:#00f}</style><rect x="0" width="30" height="40" fill="#000"/><circle class="c" cx="50" cy="20" r="10" fill="#000"/><circle id="d" class="c" cx="80" cy="20" r="10"/><circle class="c" style="fill:#ff0" cx="107" cy="20" r="10"/></svg>' };
  const diff = await ev(async (logos) => {
    const px = async (url) => { const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = 240; c.height = 120; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 240, 120); return x.getImageData(0, 0, 240, 120).data; };
    const out = {};
    for (const [k, code] of Object.entries(logos)){
      doc.logo = code; const v = docView, url = buildDocSvg(true).querySelector('image').getAttribute('href'); docView = v;
      const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(code.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" width="240" height="120"'));
      const a = await px(src), b = await px(url.replace('%3Csvg', '%3Csvg%20preserveAspectRatio%3D%22none%22%20width%3D%22240%22%20height%3D%22120%22')); let bad = 0, ink = 0;
      for (let i = 0; i < a.length; i += 4){ if (a[i + 3] > 40) ink++; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]) > 90) bad++; }
      out[k] = { ink, bad };
    }
    return out;
  }, logos);
  check('REGRESSION C2: five common logo styles keep their exact picture in the copy made for the PDF', Object.values(diff).every(d => d.ink > 1000 && d.bad < 30), JSON.stringify(diff));
  // B5: logo quá dài bị từ chối ngay lúc dán, không còn dán được mà mở lại thì mất
  const big = await ev(() => { doc.logo = ''; renderDocAll(); const lg = document.getElementById('dpLogo'); lg.value = '<svg viewBox="0 0 10 10"><path d="' + 'M1 1'.repeat(60000) + '"/></svg>'; const u = undoStack.length; lg.dispatchEvent(new Event('input')); return { stored: doc.logo.length, u: undoStack.length - u, toast: document.getElementById('msg').textContent, kept: cleanDoc({ logo: 'x'.repeat(250000) }).logo.length }; });
  check('REGRESSION B5: a logo above the size limit is refused on paste with the reason; a file is never opened with a truncated logo', big.stored === 0 && big.u === 0 && /200/.test(big.toast) && big.kept === 250000, JSON.stringify(big));
  // D9: Ctrl+Z trong lúc đang giữ chuột kéo một box vừa thêm
  await ev(() => { doc.logo = ''; addChild(rootIds[0]); renderDocAll(); dZoomFit(); });
  const id = await ev(() => sel), bx = await page.locator('#docPage .dbox[data-id="' + id + '"] rect.bg').boundingBox(), n0 = await ev(() => nodes.size);
  await page.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await page.mouse.down(); await page.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2 + 70, { steps: 4 });
  await page.keyboard.press('Control+z'); const during = await ev(() => ({ drag: docRowDrag, n: nodes.size }));
  await page.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2 + 120, { steps: 3 }); await page.mouse.up();
  const end = await ev((id) => ({ n: nodes.size, shift: nodes.get(id).rowShift, inv: checkInvariants().length }), id);
  check('REGRESSION D9: Ctrl+Z while dragging cancels the drag only; moving on and releasing the mouse writes nothing', during.drag === null && during.n === n0 && end.n === n0 && end.shift === 0 && end.inv === 0, JSON.stringify([during, end]));
}),

part('In và zoom', '#flow', async (page, ev) => {
  // C6: "Vừa màn hình" luôn vừa — trang tự động rất dài, rồi sơ đồ rất rộng
  const fitDoc = await ev(() => { addRoot(); const kid = (addChild(rootIds[0]), sel); showModule('doc'); mutate(null, () => { doc.autoH = true; nodes.get(kid).rowShift = 80; }); renderDocAll(); dZoomFit();
    const s = document.querySelector('#docPage svg').getBoundingClientRect(), w = document.getElementById('docWrap'), r = { mm: Math.round(docView.pageH), zoom: +dzoom.toFixed(3), h: Math.round(s.height), view: w.clientHeight };
    mutate(null, () => { doc.autoH = false; }); delNode(kid); showModule('flow'); return r; });
  check('REGRESSION C6: "fit to screen" fits a very long automatic page', fitDoc.mm > 2000 && fitDoc.h <= fitDoc.view + 2, JSON.stringify(fitDoc));
  await ev(() => { const r = rootIds[0]; for (let i = 0; i < 45; i++) addChild(r); let k = 0;
    mutate(null, () => { nodes.forEach(n => { n.dept = 'PHÒNG ' + (++k); n.star = k % 9 === 0; }); const st = starredNodes();
      for (let i = 0; i < 12; i++) fcGroups.push({ id: 'g' + (gseq++), code: 'FCG' + i, name: 'Nhóm ' + i, cbqlns: st[i % st.length].id, byCig: false });
      const v = vnn('', 'Global Head', 'Maria', null, null); vroots.push(v); st.slice(0, 3).forEach(n => vnodes.get(v).children.push(vnn('', '', '', n.id, v))); }); });
  const fit = await ev(() => { fitZoom(); const cw = document.getElementById('canvasWrap'), s = document.getElementById('canvasSizer').getBoundingClientRect(); return { zoom: +zoom.toFixed(3), w: s.width, view: cw.clientWidth }; });
  check('REGRESSION C6: "fit to screen" really fits a chart with 45 leaf boxes', fit.w <= fit.view + 2, JSON.stringify(fit));
  // C8: Ctrl+P ở từng tab
  await page.emulateMedia({ media: 'print' });
  const vis = (sels) => ev((sels) => sels.map(s => { const e = document.querySelector(s); if (!e) return -1; const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 5 && r.height > 5 ? 1 : 0; }), sels);
  const pages = async () => ((await page.pdf({ preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page(?!s)/g) || []).length;
  const tab = async (t) => { await ev((t) => { showTab(t); window.dispatchEvent(new Event('beforeprint')); }, t); };
  await tab('flow');
  const f = await vis(['#flowResult table', '#flowResult thead', '#resMode', 'header', '#flowInputs', '#resFilter', '#tabOrg']), fp = await ev(() => ({ page: document.getElementById('printPage').textContent, ov: getComputedStyle(document.querySelector('#flowResult .scrollTbl')).overflowY, brk: getComputedStyle(document.querySelector('#flowResult tbody')).breakInside, rows: document.querySelectorAll('#flowResult tbody[data-blk] tr').length })), fn = await pages();
  check('REGRESSION C8: printing the approval-flow tab gives the whole table with its rule mode and a repeating header, no buttons, no input area, no group cut in two', f.join() === '1,1,1,0,0,0,0' && /A4 landscape/.test(fp.page) && fp.ov === 'visible' && fp.brk === 'avoid' && fp.rows === 60 && fn >= 3, JSON.stringify([f, fp, fn]));
  await tab('org'); const o = await vis(['#canvas', '#canvas .node', 'header', '#orgBar', '#panel', '#minimap', '#tabFlow']), oz = await ev(() => { const r = document.getElementById('canvas').getBoundingClientRect(); return [r.width, r.height]; }), on = await pages();
  check('REGRESSION C8: printing the chart tab puts the whole chart on one landscape page', o.join() === '1,1,0,0,0,0,0' && oz[0] <= 1050 && oz[1] <= 720 && on === 1, JSON.stringify([o, oz, on]));
  await tab('vline'); const v = await vis(['#vcanvas', '#vcanvas .node', '#vlineBar', '#vpanel', 'header']), vn = await pages();
  await tab('rules'); const r = await vis(['#ruleTbl', '#rulesSide', 'header']), rn = await pages();
  check('REGRESSION C8: the vertical-line tree and the rule matrix print too', v.join() === '1,1,0,0,0' && vn === 1 && r.join() === '1,0,0' && rn === 1, JSON.stringify([v, vn, r, rn]));
  await ev(() => { showModule('doc'); window.dispatchEvent(new Event('beforeprint')); });
  const d = await vis(['#docPage svg', '#docBar', '#dpanel', 'header']), dp = await ev(() => document.getElementById('printPage').textContent), dn = await pages();
  check('printing the layout module still gives exactly one page of the document size', d.join() === '1,0,0,0' && dp === '@page{size:297mm 210mm;margin:0}' && dn === 1, JSON.stringify([d, dp, dn]));
}),

part('Hoàn tác và nhập liệu', '#flow', async (page, ev) => {
  const st = () => ev(() => ({ u: undoStack.length, fcs: fcs.length, dirty }));
  await ev(() => { addRoot(); const r = rootIds[0]; addChild(r); addChild(r); mutate(null, () => { for (let i = 0; i < 60; i++) fcGroups.push({ id: 'g' + (gseq++), code: 'FCG' + String(i).padStart(2, '0'), name: 'Nhóm ' + i, cbqlns: null, byCig: false }); for (let i = 0; i < 300; i++) fcs.push({ id: 'f' + (fseq++), code: 'FC' + i, name: 'Fund ' + i, groupId: fcGroups[i % 60].id }); }); showTab('flow'); });
  // B3: Ctrl+Z trong ô lọc
  const a = await st(); await page.click('#fcFilter'); await page.keyboard.type('fc1'); await page.keyboard.press('Control+z'); const b = await st(), fv = await page.inputValue('#fcFilter');
  check('REGRESSION B3: Ctrl+Z in a filter box undoes the typing there, never the document', a.u === b.u && a.fcs === b.fcs && fv !== 'fc1', JSON.stringify([a, b, fv]));
  // D3: lọc theo mã nhóm
  await page.fill('#fcFilter', 'fcg07'); const shown = await ev(() => document.querySelectorAll('#fcTbody tr').length);
  check('REGRESSION D3: the Fund Center filter finds rows by group code', shown === 5, String(shown));
  // D2: thêm dòng khi đang lọc / khi bảng dài
  await page.click('#bAddFc'); const row = await ev(() => { const tr = document.querySelector('#fcTbody').lastElementChild, sc = tr.closest('.scrollTbl').getBoundingClientRect(), r = tr.getBoundingClientRect(); return { flt: document.getElementById('fcFilter').value, vis: r.top >= sc.top - 1 && r.bottom <= sc.bottom + 1, focus: tr.contains(document.activeElement) }; });
  await page.click('#bAddGrp'); const row2 = await ev(() => { const tr = document.querySelector('#grpTbody').lastElementChild, sc = tr.closest('.scrollTbl').getBoundingClientRect(), r = tr.getBoundingClientRect(); return { vis: r.top >= sc.top - 1 && r.bottom <= sc.bottom + 1, focus: tr.contains(document.activeElement) }; });
  check('REGRESSION D2: a new Fund Center / group row is always visible (filter cleared, scrolled to) with the cursor in it', row.flt === '' && row.vis && row.focus && row2.vis && row2.focus, JSON.stringify([row, row2]));
  // B4: con trỏ về đúng ô sau Undo
  await ev(() => { document.querySelector('#fcTbody').closest('.scrollTbl').scrollTop = 0; });
  const cell = '#fcTbody tr[data-fcid="f5"] input >> nth=1'; await page.click(cell); await page.keyboard.press('End'); await page.keyboard.type(' mới'); await page.keyboard.press('Control+z');
  const foc = await ev(() => { const e = document.activeElement, tr = e.closest('tr'); return { row: tr && tr.dataset.fcid, i: tr ? [...tr.querySelectorAll('input,select')].indexOf(e) : -1, v: e.value }; });
  check('REGRESSION B4: after Ctrl+Z the cursor is back in the same cell, so typing can go on', foc.row === 'f5' && foc.i === 1 && foc.v === 'Fund 4', JSON.stringify(foc));
  await ev(() => { showTab('org'); select(nodes.get(rootIds[0]).children[1]); }); await page.fill('#fC', 'Trưởng phòng'); await page.keyboard.press('Control+z');
  const org = await ev(() => ({ kept: sel === nodes.get(rootIds[0]).children[1], id: document.activeElement.id, title: nodes.get(sel || rootIds[0]).title }));
  check('REGRESSION B4: the edited box stays selected after Ctrl+Z', org.kept && org.id === 'fC' && org.title === '', JSON.stringify(org));
  // D4: bộ gõ đang ghép dấu: app không ghi lại ô giữa chừng; dữ liệu và chữ hiện ra vẫn IN HOA
  const ime = async (tab, id, get) => { await ev((t) => t && showTab(t), tab); return ev(async ([id, get]) => { const e = document.getElementById(id); e.focus(); let writes = 0; const P = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); Object.defineProperty(e, 'value', { configurable: true, get(){ return P.get.call(e); }, set(v){ writes++; P.set.call(e, v); } });
    for (const s of ['p', 'ph', 'phò', 'phòn', 'phòng']){ P.set.call(e, s); e.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true })); }
    const r = { writes, shown: P.get.call(e), css: getComputedStyle(e).textTransform, data: (0, eval)(get) }; e.blur(); r.after = P.get.call(e); return r; }, [id, get]); };
  const i1 = await ime('org', 'fD', 'nodes.get(sel).dept'); await ev(() => { showTab('vline'); vAddRoot(); }); const i2 = await ime(null, 'vfD', 'vnodes.get(vsel).dept');
  await ev(() => { showModule('doc'); select(rootIds[0]); }); const i3 = await ime(null, 'dfD', 'nodes.get(sel).dept');
  check('REGRESSION D4: the department field is not rewritten while an input method is composing; the data and the display are upper case, the field itself on leaving it', [i1, i2, i3].every(x => x.writes === 0 && x.shown === 'phòng' && x.css === 'uppercase' && x.data === 'PHÒNG' && x.after === 'PHÒNG'), JSON.stringify([i1, i2, i3]));
  // B1: mở file khi chưa lưu
  await ev(() => { showModule('flow'); showTab('org'); }); const file = { name: 'khac.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ v: 11, roots: [{ id: 'n1', t: 'CC', title: 'Tài liệu khác', children: [] }], cigs: [] })) };
  const asks = []; let answer = false; page.on('dialog', x => { asks.push(x.message()); return answer ? x.accept() : x.dismiss(); });
  const doc0 = await ev(() => JSON.stringify(serializeAll())); await page.setInputFiles('#fileIn', file); await page.waitForTimeout(150); const no = await ev(() => JSON.stringify(serializeAll()));
  answer = true; await page.setInputFiles('#fileIn', file); await page.waitForFunction(() => nodes.size === 1); const yes = await ev(() => ({ t: nodes.get('n1').title, dirty }));
  await page.click('#canvasWrap', { position: { x: 5, y: 400 } }); await page.keyboard.press('Control+z'); const back = await ev(() => ({ doc: JSON.stringify(serializeAll()), dirty }));
  await ev(() => { dirty = false; }); const n = asks.length; await page.setInputFiles('#fileIn', file); await page.waitForFunction(() => nodes.size === 1);
  check('REGRESSION B1: opening a file over unsaved work asks first; "no" changes nothing, and after "yes" Ctrl+Z brings the work back; saved work is not asked about', asks.length === 2 && n === 2 && no === doc0 && yes.t === 'Tài liệu khác' && !yes.dirty && back.doc === doc0 && back.dirty, JSON.stringify([asks.length, no === doc0, yes, back.doc === doc0]));
  // D5: file .drawio đọc được bằng bộ phân tích XML thật
  const dio = await ev(async () => { mutate(null, () => { const x = nodes.get('n1'); x.dept = 'A\u0001B\ud800'; x.person = 'Một\nHai & <Ba>'; }); let blob; const o = dl; dl = (b) => { blob = b; }; exportDrawio(); dl = o; const d = new DOMParser().parseFromString(await blob.text(), 'application/xml'), ob = d.querySelector('object'); return { err: !!d.querySelector('parsererror'), dept: ob && ob.getAttribute('dept'), person: ob && ob.getAttribute('person'), label: ob && ob.getAttribute('label') }; });
  check('REGRESSION D5: the .drawio file is valid XML whatever the names contain, one line per person', !dio.err && dio.dept === 'AB' && dio.person === 'Một\nHai & <Ba>' && dio.label.includes('Một<br>Hai &amp; &lt;Ba&gt;'), JSON.stringify(dio));
  // A12: nhãn chế độ tính trên màn hình
  const mode = await ev(() => { addGroup(); showTab('flow'); const m1 = document.getElementById('resMode').textContent; setRuleMode('vline'); const m2 = document.getElementById('resMode').textContent; return [m1, m2, t('modeFlow'), t('modeVline')]; });
  check('REGRESSION A12: the result card shows which rule mode it is computed with', mode[0].endsWith(mode[2]) && mode[1].endsWith(mode[3]), JSON.stringify(mode));
}),

part('CSP', '#flow', async (page, ev, errors) => {
  // Địa chỉ ngoài: trình duyệt vẫn báo có yêu cầu, nhưng phải bị chính sách chặn trước khi gửi
  const out = [], blocked = []; page.on('request', r => { if (!/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(r.url())) out.push(r.url()); });
  page.on('requestfailed', r => { if (out.includes(r.url()) && /csp/i.test((r.failure() || {}).errorText || '')) blocked.push(r.url()); });
  // eval phải thử từ một file script của chính trang (lệnh chạy qua công cụ test được trình duyệt miễn trừ)
  await page.route('**/__probe.js', r => r.fulfill({ contentType: 'text/javascript', body: "window.__own = 1; try { (0, eval)('window.__eval = 1'); } catch (_) {} try { new Function('window.__eval = 1')(); } catch (_) {}" }));
  await page.addScriptTag({ url: '/__probe.js' });
  const r = await ev(async () => {
    const s = document.createElement('script'); s.textContent = 'window.__inline = 1'; document.head.appendChild(s);
    const d = document.createElement('div'); d.innerHTML = '<img src="x" onerror="window.__handler = 1"><img src="https://beacon.invalid/p.png"><a href="javascript:window.__href=1" id="jsl">x</a>'; document.body.appendChild(d); document.getElementById('jsl').click();
    let net = 'gửi được'; try { await fetch('https://beacon.invalid/x', { mode: 'no-cors' }); } catch (_) { net = 'bị chặn'; }
    await new Promise(r => setTimeout(r, 200)); d.remove(); return { own: window.__own || 0, eval: window.__eval || 0, inline: window.__inline || 0, handler: window.__handler || 0, href: window.__href || 0, net };
  });
  const violations = errors.filter(e => /Content Security Policy|violates/.test(e)).length; errors.length = 0;          // vi phạm vừa rồi là cố ý
  check('CSP from public/_headers: injected scripts, event handlers, javascript: links and eval do not run, nothing is sent to another host', r.own === 1 && !r.eval && !r.inline && !r.handler && !r.href && r.net === 'bị chặn' && out.length === blocked.length && violations > 0, JSON.stringify([r, out, blocked, violations]));
})
]);
finish(R);
