// Logic thuần trong Node (không trình duyệt): mốc Save/dirty, mutate(), applyState nghiêm ngặt, dán Excel chỉ gán khi duy nhất,
// copy -> dán lại bằng chính app, layout, engine luồng, checkInvariants + FUZZ 5 × 2.000 thao tác ngẫu nhiên (có seed).
import { loadApp, rng } from './_node.mjs';
import { runFuzz } from './_fuzz.mjs';
import { finish } from './_browser.mjs';
const R = []; const check = (n, ok, x) => R.push((ok ? 'PASS' : 'FAIL') + '  ' + n + (x ? '  → ' + x : ''));
const stable = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x)) ? Object.keys(x).sort().reduce((o, key) => { o[key] = x[key]; return o; }, {}) : x);
const clone = (v) => JSON.parse(JSON.stringify(v));

// Giá trị trước / sau của một khoá trong bước lịch sử mới nhất (xem docMap ở 03a-history.js)
const stepOf = (A, key) => { const c = A.undoStack[A.undoStack.length - 1].ch.find(x => x[0] === key); return c && { from: JSON.parse(c[1]), to: JSON.parse(c[2]) }; };

// ---------- mốc Save / dirty / undo ----------
{
  const A = loadApp();
  A.addRoot(); const id = A.rootIds[0];
  A.mutate('e:' + id + ':c', () => { A.nodes.get(id).title = 'Before save'; });
  A.mutate('e:' + id + ':c', () => { A.nodes.get(id).title = 'Before save 2'; });
  const snapsBefore = A.undoStack.length;
  check('typing the same field twice coalesces into one undo snapshot', snapsBefore === 2, String(snapsBefore));
  A.saveJSON();
  check('saveJSON clears dirty and resets the coalescing key', A.dirty === false && A.lastSnapKey === null && A.downloads.length === 1);
  A.mutate('e:' + id + ':c', () => { A.nodes.get(id).title = 'After save'; });
  check('REGRESSION: editing the same field right after Save makes the document dirty again', A.dirty === true);
  check('and the first edit after Save is an undo step of its own (undo boundary = the saved state)', A.undoStack.length === snapsBefore + 1 && stepOf(A, 'n/' + id).from.title === 'Before save 2');
  A.undo();
  check('undo back to exactly what was saved: nothing is unsaved any more; one step further back, or forward again, is unsaved', A.nodes.get(id).title === 'Before save 2' && A.dirty === false
    && (A.undo(), A.nodes.get(id).title === '' && A.dirty) && (A.redo(), !A.dirty) && (A.redo(), A.nodes.get(id).title === 'After save' && A.dirty));
  A.undo();
  Object.keys(A.staleTabs).forEach(k => { A.staleTabs[k] = false; }); A.mutate(null, () => { A.nodes.get(id).person = 'p'; });
  check('every committed change marks all flow tabs stale (hidden tabs re-render on entry)', Object.values(A.staleTabs).every(Boolean), JSON.stringify(A.staleTabs));
  check('mutate returns the callback result', A.mutate(null, () => 42) === 42);
}

// ---------- applyState: ID trùng bị từ chối, ID thiếu được cấp, tham chiếu hỏng bị bỏ và báo, file cũ vẫn mở ----------
{
  const A = loadApp();
  const base = { v: 11, roots: [{ id: 'n1', t: 'CC', dept: 'A', children: [{ id: 'n2', t: 'T1', star: true, children: [] }] }],
                 fcGroups: [{ id: 'g1', code: 'G1', name: 'One', cbqlns: 'n2' }], fcs: [{ id: 'f1', code: 'F1', name: '', groupId: 'g1' }],
                 roleBoxes: [{ id: 'r1', kind: 'node', nodeId: 'n2' }, { id: 'r2', kind: 'free', title: 'CFO', person: '' }],
                 ruleGrids: { '': { 'Xanh': { 'TĐ2': { ALL: 'r2' } } } }, vlineGrids: { '': {} }, cigs: [{ id: 'c1', code: 'CI-SM', name: '' }],
                 vroots: [{ id: 'v1', dept: 'HQ', children: [{ id: 'v2', orgId: 'n2', children: [] }] }] };
  const st = A.applyState(clone(base));
  check('a clean file loads with nothing dropped and passes the invariants', st.dropped.length === 0 && A.checkInvariants().length === 0, JSON.stringify(A.checkInvariants()));
  const rt = stable(A.serializeAll()); A.applyState(clone(A.serializeAll()));
  check('serialize -> applyState -> serialize is idempotent', stable(A.serializeAll()) === rt);
  const dupCases = {
    node: (d) => { d.roots.push({ id: 'n2', t: 'CC', children: [] }); },
    group: (d) => { d.fcGroups.push({ id: 'g1', code: 'X', name: 'X' }); },
    fc: (d) => { d.fcs.push({ id: 'f1', code: 'X', name: '' }); },
    role: (d) => { d.roleBoxes.push({ id: 'r2', kind: 'free', title: 'X' }); },
    cig: (d) => { d.cigs.push({ id: 'c1', code: 'X', name: '' }); },
    vnode: (d) => { d.vroots.push({ id: 'v1', dept: 'X', children: [] }); }
  };
  const before = stable(A.serializeAll());
  const rejected = Object.entries(dupCases).map(([k, f]) => { const d = clone(base); f(d); try { A.applyState(d); return k + ':loaded'; } catch (e) { return /n2|g1|f1|r2|c1|v1/.test(e.message) ? '' : k + ':' + e.message; } }).filter(Boolean);
  check('duplicate ids of every entity type are rejected with the offending id in the message', rejected.length === 0, rejected.join(' | '));
  check('a rejected file leaves the current state untouched', stable(A.serializeAll()) === before);
  const miss = clone(base); delete miss.roots[0].children[0].id; miss.fcGroups.push({ code: 'G2', name: 'Two' }); miss.roleBoxes.push({ kind: 'free', title: 'X' }); miss.vroots[0].children.push({ dept: 'X', children: [] });
  A.applyState(miss);
  check('missing ids are regenerated without colliding with existing ones', A.checkInvariants().length === 0 && A.nodes.size === 2 && A.fcGroups.length === 2 && new Set(A.fcGroups.map(g => g.id)).size === 2 && A.roleBoxes.length === 3 && A.vnodes.size === 3, JSON.stringify([...A.fcGroups.map(g => g.id), ...A.roleBoxes.map(r => r.id), ...A.vnodes.keys()]));
  const dang = clone(base); dang.fcGroups[0].cbqlns = 'n99'; dang.fcs[0].groupId = 'g77'; dang.roleBoxes[0].nodeId = 'n42'; dang.ruleGrids[''].Xanh['TĐ2'].ALL = 'r9'; dang.ruleGrids.c9 = {}; dang.vroots[0].children[0].orgId = 'n41';
  const st2 = A.applyState(dang);
  check('dangling references are dropped, counted (6) and the state stays consistent', st2.dropped.length === 6 && A.checkInvariants().length === 0 && A.fcGroups[0].cbqlns === null && A.fcs[0].groupId === null && A.roleBoxes.length === 1 && A.vnodes.size === 1, JSON.stringify(st2.dropped));
  const legacy = { roots: [{ id: 'n1', t: 'CC', vh: true, children: [] }], ruleGrid: { 'Xanh': { 'TĐ2': { ALL: 'r1' } } }, roleBoxes: [{ id: 'r1', kind: 'free', title: 'X' }] };
  A.applyState(legacy);
  check('legacy shapes still load: vh -> br VH, ruleGrid -> ruleGrids[\'\'], no cigs -> defaults', A.nodes.get('n1').br === 'VH' && A.ruleGrids[''].Xanh['TĐ2'].ALL === 'r1' && A.cigs.length === 3 && A.checkInvariants().length === 0);
  const bad = [null, {}, { roots: 'x' }, { roots: [5] }].map(d => { try { A.applyState(d); return 'loaded'; } catch (e) { return ''; } }).filter(Boolean);
  check('structurally broken files throw instead of loading', bad.length === 0);
}

// ---------- checkInvariants thật sự bắt được hỏng ----------
{
  const A = loadApp();
  A.addRoot(); A.addChild(A.rootIds[0]); A.addGroup(); A.addFreeRole(); A.dropRole('Xanh', 'TĐ2', A.roleBoxes[0].id);
  check('invariants hold after normal operations', A.checkInvariants().length === 0, JSON.stringify(A.checkInvariants()));
  const c = A.nodes.get(A.rootIds[0]).children[0];
  A.nodes.get(c).parent = 'nope'; A.fcGroups[0].cbqlns = 'n77'; A.ruleGrids[''].Xanh['TĐ2'].ALL = 'r77';
  const v = A.checkInvariants();
  check('corrupted parent link, BMO reference and rule reference are all reported', v.some(x => /parent mismatch/.test(x)) && v.some(x => /cbqlns dangling/.test(x)) && v.some(x => /rule role dangling/.test(x)), v.join(' | '));
}

// ---------- dán Excel: chỉ gán khi duy nhất; copy -> dán lại bằng chính app ----------
{
  const A = loadApp();
  A.addRoot(); const r = A.rootIds[0];
  A.addChild(r); A.addChild(r); A.addChild(r);
  const [a, b, c] = A.nodes.get(r).children;
  Object.assign(A.nodes.get(a), { title: 'GĐ Vùng 1', person: 'Nguyễn Văn A', star: true });
  Object.assign(A.nodes.get(b), { title: 'GĐ Vùng 2', person: 'Nguyễn Văn A', star: true });   // kiêm nhiệm: cùng tên, hai box ★
  Object.assign(A.nodes.get(c), { title: 'GĐ Vùng 3', person: 'Trần B', star: true });
  check('parsePaste drops the header row and trims cells', JSON.stringify(A.parsePaste('Mã FCG\tTên\tCBQLNS\n G1 \tOne\t Trần B \n\n')) === '[["G1","One","Trần B"]]');
  const st = A.mergeGroupRows(A.parsePaste('G1\tOne\tNguyễn Văn A\nG2\tTwo\tTrần B\nG3\tThree\tKhông Có Ai\nG1\tOne renamed\ttrần b'));
  const g = (code) => A.fcGroups.find(x => x.code === code);
  check('ambiguous BMO name is NOT auto-mapped (no silent wrong approver), unique name is; unknown name reported', g('G1').cbqlns === c && g('G2').cbqlns === c && g('G3').cbqlns === null && st.added === 3 && st.updated === 1 && st.notes.length === 2 && /Nguyễn Văn A.*2/.test(st.notes[0]) && /Không Có Ai/.test(st.notes[1]), JSON.stringify(st) + ' | ' + JSON.stringify(A.fcGroups));
  check('same FCG code updates the existing row in place (case-insensitive BMO match)', g('G1').name === 'One renamed' && A.fcGroups.length === 3);
  A.fcGroups.push({ id: 'g9', code: '', name: 'Two', cbqlns: null, byCig: false });   // nhóm thứ hai cùng tên "Two", không mã
  const st2 = A.mergeFcRows(A.parsePaste('F1\tFund 1\tOne renamed\nF2\tFund 2\tTwo\nF3\tFund 3\tTwo\tG2\nF4\tFund 4\tNew group\nF5\tFund 5\tWhatever\tG9\nF6\tFund 6'));
  const fc = (code) => A.fcs.find(x => x.code === code);
  check('FC group: unique name -> assigned; duplicate name -> left blank + reported; group code column wins; unknown -> created; blank -> none',
    fc('F1').groupId === g('G1').id && fc('F2').groupId === null && fc('F3').groupId === g('G2').id && fc('F4').groupId && A.fcGroups.find(x => x.id === fc('F4').groupId).name === 'New group' && fc('F5').groupId && g('G9').name === 'Whatever' && fc('F6').groupId === null && st2.added === 6 && st2.groups === 2 && st2.notes.length === 1 && /Two.*2/.test(st2.notes[0]),
    JSON.stringify(st2) + ' | ' + JSON.stringify(A.fcs));
  // copy -> dán lại vào một app trống với cùng sơ đồ: nhóm khớp theo MÃ, CBQLNS theo tên duy nhất
  const B = loadApp(); B.applyState(clone(A.serializeAll())); B.fcGroups = []; B.fcs = [];
  const sg = B.mergeGroupRows(B.parsePaste(A.groupsTsv())), sf = B.mergeFcRows(B.parsePaste(A.fcsTsv()));
  const same = A.fcs.every(f => { const gA = A.fcGroups.find(x => x.id === f.groupId), fB = B.fcs.find(x => x.code === f.code), gB = fB && B.fcGroups.find(x => x.id === fB.groupId); return (gA ? gA.code + '|' + gA.name : '') === (gB ? gB.code + '|' + gB.name : ''); });
  check('copy -> paste round trip through the app keeps every FC in the same group (matched by FCG code) and BMOs where unique', same && sg.added === A.fcGroups.length && sf.added === A.fcs.length && B.checkInvariants().length === 0 && B.fcGroups.find(x => x.code === 'G2').cbqlns === c, JSON.stringify({ sg, sf }));
  check('TSV export quotes formula-looking cells (Excel injection guard) and tabs', A.q('=SUM(1)') === "'=SUM(1)" && A.q('a\tb') === '"a\tb"');
}

// ---------- layout + engine luồng ----------
{
  const A = loadApp(); const rnd = rng(7);
  A.addRoot();
  for (let i = 0; i < 40; i++){ const ids = [...A.nodes.keys()]; A.addChild(ids[Math.floor(rnd() * ids.length)]); }
  const L = A.layout(); let overlap = 0, rowBad = 0;
  const rects = [...L.pos.entries()].map(([id, p]) => ({ id, x: p.x, y: p.y }));
  rects.forEach((a, i) => rects.forEach((b, j) => { if (i < j && Math.abs(a.x - b.x) < A.BW && Math.abs(a.y - b.y) < A.BH) overlap++; }));
  A.nodes.forEach(n => n.children.forEach(c => { if (L.pos.get(c).y <= L.pos.get(n.id).y) rowBad++; }));
  check('layout of a random 41-node tree: no overlapping boxes, every child below its parent', overlap === 0 && rowBad === 0 && L.vis.size === 41, overlap + '/' + rowBad);
  A.nodes.get(A.rootIds[0]).collapsed = true;
  check('collapsed root hides the whole subtree from the layout', A.layout().vis.size === 1);
  A.nodes.get(A.rootIds[0]).collapsed = false;
  // engine: CBQLNS cố định, phạm vi theo nhánh, "Còn lại", tự PD theo ô, ngành dọc
  const root = A.rootIds[0], kids = A.nodes.get(root).children;
  A.setBranch(kids[0], 'SM'); const cbSM = kids[0]; A.toggleStar(cbSM);
  const cbRest = kids[1]; A.toggleStar(cbRest);
  A.addFreeRole(); const rAll = A.roleBoxes[0].id; A.roleBoxes[0].title = 'CFO';
  A.addFreeRole(); const rSM = A.roleBoxes[1].id; A.roleBoxes[1].title = 'Sales head';
  A.dropRole('Xanh', 'TĐ2', rAll); A.cycleScope('Xanh', 'TĐ2', 'ALL'); A.dropRole('Xanh', 'TĐ2', rSM);   // ALL -> VH, box thứ hai vào phạm vi trống kế tiếp (SM)
  A.cycleScope('Xanh', 'TĐ2', 'IT');                                                                  // chip không tồn tại -> bỏ qua, không hỏng ô
  const cell = A.ruleGrids[''].Xanh['TĐ2'], bmo = (id) => ({ id: 'x' + id, cbqlns: id });
  const sign = (id, flow, col) => { const S = A.approvalState(); return A.stepText(S, A.resolveStep(S, bmo(id), flow, col, '')); };
  check('cycling ALL -> VH then dropping a second box fills the next free scope; cycling a missing chip is ignored', !cell.ALL && cell.VH === rAll && cell.SM === rSM && Object.keys(cell).length === 2, JSON.stringify(cell));
  A.setLang('vi');
  check('engine: the SM branch gets the SM box; a BMO outside the named branches is reported as having no rule, not as "no such step"; the fixed cell shows the BMO',
    sign(cbSM, 'Xanh', 'TĐ2') === 'Sales head' && sign(cbRest, 'Xanh', 'TĐ2') === '(chưa có luật cho nhánh Còn lại)' && sign(cbRest, 'Xanh', 'TĐ3') === '—' && sign(cbRest, 'Xanh', 'PD') === A.roleText(A.nodes.get(cbRest)),
    [sign(cbSM, 'Xanh', 'TĐ2'), sign(cbRest, 'Xanh', 'TĐ2')].join(' | '));
  A.$ = (id) => id === 'rolePick' ? { value: root } : A.stubEl(); A.addNodeRole(); A.$ = A.stubEl;
  const rNode = A.roleBoxes[2]; A.dropRole('Vàng', 'PD', rNode.id); const boss = sign(cbRest, 'Vàng', 'PD');
  A.setSelfPd('Vàng', 'PD', 'ALL', true);
  check('"BMO below approves": the BMO under the chart box signs instead of the box', boss === A.roleText(A.nodes.get(root)) && sign(cbRest, 'Vàng', 'PD') === A.roleText(A.nodes.get(cbRest)) + A.t('pdDelegatedNote'), boss + ' | ' + sign(cbRest, 'Vàng', 'PD'));
  A.vAddRoot(); const vr = A.vroots[0]; A.vnodes.get(vr).title = 'Global head';
  A.$ = (id) => id === 'vImportPick' ? { value: cbRest } : A.stubEl(); A.vsel = vr; A.vImport(); A.$ = A.stubEl;
  A.setRuleMode('vline'); A.dropRole('Đỏ', 'TĐ2', A.VLINE);
  check('vertical-line mode: the VLINE box resolves to the BMO\'s superior on the vertical tree', sign(cbRest, 'Đỏ', 'TĐ2') === 'Global head' && sign(cbSM, 'Đỏ', 'TĐ2') === A.t('noVlineDef') && A.checkInvariants().length === 0);
}

// ---------- F1: getter chỉ đọc; đổi mode giữ fallback về Chung; RENDER KHÔNG ĐƯỢC ĐỔI DOCUMENT (renderer thật, DOM giả) ----------
{
  const A = loadApp({ realRender: true }); A.curTab = 'rules';
  A.addFreeRole(); A.roleBoxes[0].title = 'Common approver'; const rid = A.roleBoxes[0].id;
  A.dropRole('Xanh', 'TĐ2', rid);                                            // luật Chung, mode Luồng
  A.setRuleMode('vline'); A.dropRole('Xanh', 'TĐ2', rid); A.setRuleMode('flow');   // luật Chung, mode Ngành dọc
  const clean = stable(A.serializeAll()) + A.undoStack.length;
  A.setCurCig('c1');                                                         // mở CIG chỉ là đổi chỗ xem: không tạo gì trong tài liệu
  const opened = stable(A.serializeAll()) + A.undoStack.length === clean;
  A.setRuleMode('vline');                                                    // đổi mode khi đang xem c1
  const S = A.approvalState(), after = A.stepText(S, A.resolveStep(S, { id: 'g', cbqlns: null }, 'Xanh', 'TĐ2', 'c1'));
  check('REGRESSION F1 / A4: opening a CIG changes nothing, and switching mode with it selected keeps following Common', opened && after === 'Common approver' && !A.vlineGrids.c1 && !A.ruleGrids.c1, JSON.stringify({ opened, after }));
  A.dropRole('Đỏ', 'TĐ3', rid);
  check('the first edit in a CIG creates only that cell; every other cell keeps following Common', stable(A.vlineGrids.c1) === stable({ 'Đỏ': { 'TĐ3': { ALL: rid } } }) && !A.vlineGrids['']['Đỏ'], JSON.stringify(A.vlineGrids));
  A.addRoot(); A.addGroup(); A.addFc(); A.vAddRoot(); A.curCig = 'c2';       // c2 tồn tại nhưng chưa có luật riêng ở cả 2 mode (đúng tình huống F1)
  const snapshot = () => stable(A.serializeAll()) + '|' + A.undoStack.length + '|' + A.dirty + '|' + A.lastSnapKey;
  const impure = ['org', 'vline', 'rules', 'flow'].map(tab => { A.curTab = tab; const b = snapshot(); A.renderAll(); A.renderTab(tab); A.refreshView(); return b === snapshot() ? '' : tab; }).filter(Boolean);
  A.MOD = 'doc'; const b2 = snapshot(); A.renderDocAll(); A.refreshView(); const docPure = b2 === snapshot(); A.MOD = 'flow';
  check('PROPERTY: rendering any tab or the print page (real renderers) never changes document, history or dirty', impure.length === 0 && docPure, impure.join(',') + (docPure ? '' : ' doc'));
}

// ---------- F2: dòng cập nhật với CBQLNS không khớp giữ người cũ và NÓI RÕ; dòng mới để trống và nói rõ ----------
{
  const A = loadApp(); A.addRoot(); Object.assign(A.nodes.get(A.rootIds[0]), { person: 'Existing BMO', star: true });
  A.mergeGroupRows([['G01', 'Group', 'Existing BMO']]);
  const st = A.mergeGroupRows([['G01', 'Group', 'Unknown BMO'], ['G02', 'New', 'Unknown BMO'], ['G01', 'Group', '']]);
  check('REGRESSION F2: unresolved BMO on an update keeps the existing BMO and the note says so; on a new row it is blank and says so; blank column = no change',
    A.nodes.get(A.fcGroups[0].cbqlns).person === 'Existing BMO' && A.fcGroups[1].cbqlns === null && st.notes.length === 2 && st.notes[0].endsWith(A.tf('impKept', { cur: 'Existing BMO' })) && st.notes[1].endsWith(A.t('impBlank')) && st.updated === 2, JSON.stringify(st));
}

// ---------- F3: TSV round-trip với ký tự đặc biệt; header chỉ khi khớp trọn nhãn ----------
{
  const A = loadApp();
  const cases = ['Finance "HQ"', 'Finance\nHQ', 'Finance\tHQ', '=HQ', '+1', '-abc', '@x', "'quoted'", ' spaced ', 'a""b', ' =HQ', '\t=x'];
  const bad = cases.filter(v => { const rows = A.parsePaste(['G01', v, 'x'].map(A.q).join('\t') + '\r\n'); return !(rows.length === 1 && rows[0][1] === v.trim() && rows[0][2] === 'x'); });
  check('REGRESSION F3: copy -> paste round-trips quotes, newlines, tabs and the formula guard', bad.length === 0, JSON.stringify(bad));
  check('a first row whose code contains a space ("FC 001") is data, not a header', JSON.stringify(A.parsePaste('FC 001\tFund 1\tGroup 1\nFC002\tFund 2\tGroup 2').map(r => r[0])) === '["FC 001","FC002"]');
  check('exact header labels (both languages, generic words) are still dropped', A.parsePaste('Mã FCG\tTên\tCBQLNS\nG1\tOne\t').length === 1 && A.parsePaste('FCG code\tGroup name\tBMO (★)\nG1\tOne\t').length === 1 && A.parsePaste('Code\tName\nG1\tOne').length === 1);
  check('trailing empty cells and CRLF are preserved as columns', JSON.stringify(A.parsePaste('F1\tFund\t\t\r\nF2\tFund 2\tG\tCODE')) === '[["F1","Fund","",""],["F2","Fund 2","G","CODE"]]');
  check('codes that happen to be words ("ID", "FC", "FCG") on the first row are data, not a header', JSON.stringify(A.parsePaste('ID\tIndonesia Fund\tSEA\nVN\tVietnam Fund\tSEA').map(r => r[0])) === '["ID","VN"]' && A.parsePaste('FC\tx').length === 1 && A.parsePaste('FCG\tx').length === 1);
  let quoteErr = ''; try { A.parsePaste('F1\tok\nF2\t"Missing quote\nF3\tFund 3\tGroup 3'); } catch (e) { quoteErr = e.message; }
  check('an unclosed quote is reported with its line instead of silently merging rows', quoteErr === A.tf('errTsvQuote', { line: 2 }), quoteErr);
  const B = loadApp(); B.importGrpPaste('G1\t"open\nG2\tx');
  check('importing such a paste changes nothing and shows the error', B.fcGroups.length === 0 && B.dirty === false && B.toasts.includes(B.tf('errTsvQuote', { line: 1 })), JSON.stringify(B.toasts));
}

// ---------- F4: tên trùng thuộc tính kế thừa; mutate là transaction (rollback khi lỗi / vi phạm bất biến) ----------
{
  const A = loadApp();
  const st = A.mergeGroupRows(A.parsePaste('G01\tFirst\t\nconstructor\tSecond\t\n__proto__\tThird\t\nG03\tFourth\t'));
  check('REGRESSION F4: names colliding with inherited object keys import completely', st.added === 4 && A.fcGroups.map(g => g.code).join(',') === 'G01,constructor,__proto__,G03' && A.checkInvariants().length === 0, JSON.stringify(st));
  A.saveJSON(); const before = stable(A.serializeAll()), hist = A.undoStack.length;
  let threw = false; try { A.mutate(null, () => { A.fcGroups.push({ id: 'g99', code: 'X', name: 'X', cbqlns: null, byCig: false }); throw new Error('boom'); }); } catch (e) { threw = /boom/.test(e.message); }
  check('TRANSACTION: a callback that throws is rolled back completely (document, undo stack, dirty) and reported', threw && stable(A.serializeAll()) === before && A.undoStack.length === hist && A.dirty === false && A.toasts.includes(A.t('msgMutateFail')), JSON.stringify({ threw, hist, len: A.undoStack.length, dirty: A.dirty }));
  let threw2 = false; try { A.mutate(null, () => { A.fcs.push({ id: 'f1', code: 'F', name: '', groupId: 'g-missing' }); }); } catch (e) { threw2 = /invariants/.test(e.message); }
  check('TRANSACTION: a callback that leaves the document inconsistent is rolled back before commit', threw2 && stable(A.serializeAll()) === before && A.dirty === false && A.fcs.length === 0);
  A.mutate('e:x', () => { A.fcGroups[0].name = 'renamed'; });
  check('after a rollback, normal mutations work again', A.dirty === true && A.undoStack.length === hist + 1);
}

// ---------- F5: một box ★ chỉ đứng một chỗ trên cây Ngành dọc — file xung đột bị TỪ CHỐI (không chọn thay người dùng), nêu cả hai tuyến ----------
{
  const A = loadApp();
  const file = (order) => ({ roots: [{ id: 'n1', t: 'CC', star: true, person: 'BMO' }], roleBoxes: [], cigs: [],
    vroots: order === 'AB'
      ? [{ id: 'v1', title: 'Superior A', children: [{ id: 'v2', orgId: 'n1' }] }, { id: 'v3', title: 'Superior B', children: [{ id: 'v4', orgId: 'n1' }] }]
      : [{ id: 'v3', title: 'Superior B', children: [{ id: 'v4', orgId: 'n1' }] }, { id: 'v1', title: 'Superior A', children: [{ id: 'v2', orgId: 'n1' }] }] });
  A.addRoot(); const before = stable(A.serializeAll());
  const errs = ['AB', 'BA'].map(o => { try { A.applyState(file(o)); return 'loaded'; } catch (e) { return e.message; } });
  check('REGRESSION F5: a file with the same box on two vertical lines is rejected in BOTH raw orders, naming the box and both superiors; state untouched',
    errs[0] === A.tf('errOrgTwice', { id: 'n1', a: 'Superior A', b: 'Superior B' }) && errs[1] === A.tf('errOrgTwice', { id: 'n1', a: 'Superior B', b: 'Superior A' }) && stable(A.serializeAll()) === before, errs.join(' | '));
  A.applyState({ roots: [{ id: 'n1', t: 'CC', star: true }], roleBoxes: [], cigs: [], vroots: [{ id: 'v1', title: 'Superior A', children: [{ id: 'v2', orgId: 'n1' }] }, { id: 'v3', title: 'B' }] });
  A.vnodes.get('v3').orgId = 'n1';
  check('checkInvariants reports a box imported twice', A.checkInvariants().some(x => /imported twice/.test(x)));
}

// ---------- Transaction + history: lỗi ở mức history 0 / 59 / 60, gộp phím, no-op — so NỘI DUNG stack, không chỉ độ dài ----------
{
  const A = loadApp(); A.addRoot(); const id = A.rootIds[0];
  const hist = () => JSON.stringify(A.undoStack), MAX = A.UNDO_MAX;
  const failing = (key) => { try { A.mutate(key, () => { A.nodes.get(id).title = 'broken'; throw new Error('boom'); }); } catch (e) {} };
  const badInv = () => { try { A.mutate(null, () => { A.fcs.push({ id: 'fX', code: 'X', name: '', groupId: 'nope' }); }); } catch (e) {} };
  const results = [];
  [0, MAX - 1, MAX].forEach(level => {
    A.undoStack.length = 0; A.lastSnapKey = null;
    for (let i = 0; i < level; i++) A.mutate(null, () => { A.nodes.get(id).person = 'p' + i; });
    const docBefore = stable(A.serializeAll()), h = hist(), d = A.dirty;
    failing(null); const afterThrow = hist() === h && stable(A.serializeAll()) === docBefore && A.dirty === d;
    badInv();      const afterInv = hist() === h && stable(A.serializeAll()) === docBefore && A.dirty === d;
    const was = A.nodes.get(id).title, x = 'a' + level; A.mutate('e:t', () => { A.nodes.get(id).title = x; }); const h2 = hist(), n2 = A.undoStack.length;
    failing('e:t'); const coalescedFail = hist() === h2 && A.nodes.get(id).title === x;
    A.mutate('e:t', () => { A.nodes.get(id).title = x + 'b'; }); const s = stepOf(A, 'n/' + id), coalesced = A.undoStack.length === n2 && s.from.title === was && s.to.title === x + 'b';
    results.push({ level, len: A.undoStack.length, afterThrow, afterInv, coalescedFail, coalesced });
  });
  check('TRANSACTION: with an empty, almost full and full history a throw or an invariant failure leaves the undo stack byte-identical (no lost oldest entry), document and dirty unchanged; coalesced keys still coalesce',
    results.every(r => r.afterThrow && r.afterInv && r.coalescedFail && r.coalesced) && results[2].len === MAX && results[1].len === MAX, JSON.stringify(results));
  A.saveJSON(); const h3 = hist(), k3 = A.lastSnapKey;
  A.mutate(null, () => {});                                               // không đổi gì
  A.mutate('e:t', () => { A.nodes.get(id).title += ''; });                 // gán lại đúng giá trị cũ = cũng không đổi gì
  check('a no-op mutation leaves history, dirty and the coalescing key untouched', hist() === h3 && A.dirty === false && A.lastSnapKey === k3);
}

// ---------- Đợt 3a: Làm lại (Redo), bước lịch sử chỉ giữ phần đã đổi, thông báo nói nơi vừa đổi ----------
{
  const A = loadApp(); A.setLang('vi'); A.addRoot(); const id = A.rootIds[0], title = (x, key) => A.mutate(key || null, () => { A.nodes.get(id).title = x; }), now = () => A.nodes.get(id).title, said = () => A.toasts[A.toasts.length - 1];
  title('một'); title('hai'); A.undo(); A.undo(); const back = now(); A.redo(); const r1 = now(); A.redo(); const r2 = now(), s2 = said(); A.redo();
  check('REDO brings undone steps back one by one and says when there is nothing left', back === '' && r1 === 'một' && r2 === 'hai' && s2 === A.t('msgRedone') && said() === A.t('msgNoRedo') && now() === 'hai', JSON.stringify([back, r1, r2, s2, said()]));
  A.undo(); A.select(id); A.setCurCig(''); A.mutate(null, () => {}); A.redo(); const kept = now();
  A.undo(); title('ba'); A.redo();
  check('looking around or a click that changes nothing keeps Redo; a real edit after Undo ends it', kept === 'hai' && now() === 'ba' && said() === A.t('msgNoRedo'));
  A.saveJSON(); const n = A.undoStack.length; title('ba x', 'e:1'); const mid = [A.undoStack.length, A.dirty].join(); title('ba', 'e:1');
  check('typing and then deleting it again leaves no undo step and nothing unsaved', mid === (n + 1) + ',true' && A.undoStack.length === n && !A.dirty);
  A.mutate(null, () => { for (let i = 0; i < 3000; i++) A.fcs.push({ id: 'x' + i, code: 'FC' + i, name: 'Fund ' + i, groupId: null }); });
  A.mutate(null, () => { A.fcs[7].name = 'Đổi tên'; }); const size = JSON.stringify(A.undoStack[A.undoStack.length - 1]).length;
  check('one edit in a document of 3,000 Fund Centers is a history step of under 300 characters (only what changed)', size < 300, size + ' chars');
  A.curTab = 'org'; A.undo(); const far = said(); A.curTab = 'flow'; A.redo(); const near = said();
  A.mutate(null, () => { A.roleBoxes.push({ id: 'r1', kind: 'free', title: 'CFO', person: '' }); }); A.setCurCig('c1'); A.dropRole('Đỏ', 'PD', 'r1'); A.curTab = 'rules'; A.setCurCig(''); A.undo(); const cell = said(); A.setCurCig('c1'); A.redo(); const cell2 = said();
  check('Undo / Redo name the place when the change is not on the screen that is open (another tab, another CIG)', far === 'Đã hoàn tác · Luồng duyệt' && near === 'Đã làm lại' && cell === 'Đã hoàn tác · Định nghĩa luồng (CI-SM)' && cell2 === 'Đã làm lại', [far, near, cell, cell2].join(' | '));
  const doc0 = stable(A.serializeAll()), len = A.undoStack.length; A.undoStack.push({ ch: [['focus', '"nope"', 'null']] }); A.undo();
  check('a step that would break the document is not applied: everything stays, and it says so', stable(A.serializeAll()) === doc0 && A.undoStack.length === len + 1 && said() === A.t('msgUndoErr') && A.checkInvariants().length === 0, said());
}

// ---------- Review 4 / R1: kéo box đổi hàng là GESTURE — xem trước trong view-state, thả mới ghi đúng một transaction ----------
// Chạy renderer thật (renderDoc dựng SVG lên DOM giả) như trong trình duyệt; #docPage có firstChild để startRowDrag đọc được.
{
  const A = loadApp({ realRender: true });
  const page = A.stubEl(); page.firstChild = A.stubEl();
  A.$ = (id) => id === 'docPage' ? page : A.stubEl();
  A.MOD = 'doc';
  A.addRoot(); const r = A.rootIds[0]; A.addChild(r); A.addChild(r); const c = A.nodes.get(r).children[0]; A.addChild(c);
  A.renderDocAll();
  A.saveJSON(); const doc0 = stable(A.serializeAll()), h0 = A.undoStack.length;
  const px = A.rowPitch() * A.docView.scale * A.PX_PER_MM * A.dzoom;
  // DOM giả: svg.getBoundingClientRect().top = 0 nên clientY = toạ độ trang. yOf(row) = tâm box ở hàng row (px màn hình)
  const yOf = (row) => (A.docView.ty + A.docView.scale * (row * A.rowPitch() + A.DBOX.h / 2)) * A.PX_PER_MM * A.dzoom;
  const rowC = A.docView.pos.get(c).row, y0 = yOf(rowC), ev = (dy) => ({ clientY: y0 + dy });
  const d = A.startRowDrag(c, ev(0));
  A.moveRowDrag(d, ev(2));                                                 // dưới ngưỡng 6px: chưa bắt đầu
  const notYet = d.moved === false && A.docRowDrag === null;
  A.moveRowDrag(d, { clientY: yOf(rowC + 1) + 1 });                       // kéo xuống một hàng
  const s1 = { preview: A.docRowDrag && A.docRowDrag.shift, row: A.docView.pos.get(c).row, childRow: A.docView.pos.get(A.nodes.get(c).children[0]).row, docSame: stable(A.serializeAll()) === doc0, dirty: A.dirty, h: A.undoStack.length };
  A.moveRowDrag(d, { clientY: yOf(rowC + 2) + 1 });                       // hai hàng
  const s2 = { preview: A.docRowDrag.shift, row: A.docView.pos.get(c).row, docSame: stable(A.serializeAll()) === doc0, dirty: A.dirty, h: A.undoStack.length };
  A.endRowDrag(d);
  const done = { shift: A.nodes.get(c).rowShift, row: A.docView.pos.get(c).row, dirty: A.dirty, h: A.undoStack.length, drag: A.docRowDrag, inv: A.checkInvariants().length };
  A.undo();
  const undone = { same: stable(A.serializeAll()) === doc0, h: A.undoStack.length, row: A.docView.pos.get(c).row };
  check('REGRESSION (review 4): during a drag only the preview moves (document byte-identical, not dirty, no undo entry); release commits ONE undo step, dirty after Save; undo restores the whole document',
    notYet && s1.preview === 1 && s1.row === rowC + 1 && s1.childRow === rowC + 2 && s1.docSame && !s1.dirty && s1.h === h0 && s2.preview === 2 && s2.row === rowC + 2 && s2.docSame && !s2.dirty && s2.h === h0
    && done.shift === 2 && done.row === rowC + 2 && done.dirty === true && done.h === h0 + 1 && done.drag === null && done.inv === 0 && undone.same && undone.h === h0 && undone.row === rowC, JSON.stringify({ notYet, s1, s2, done, undone, px }));
  A.dirty = false;
  const d2 = A.startRowDrag(c, ev(0)); A.moveRowDrag(d2, { clientY: yOf(rowC + 2) + 1 }); A.moveRowDrag(d2, ev(7)); A.endRowDrag(d2);
  const back = { same: stable(A.serializeAll()) === doc0, dirty: A.dirty, h: A.undoStack.length, drag: A.docRowDrag };
  const d3 = A.startRowDrag(c, ev(0)); A.moveRowDrag(d3, { clientY: yOf(rowC + 2) + 1 }); const mid3 = A.docView.pos.get(c).row; A.cancelRowDrag(d3);
  const cancelled = { mid3, same: stable(A.serializeAll()) === doc0, dirty: A.dirty, h: A.undoStack.length, drag: A.docRowDrag, row: A.docView.pos.get(c).row };
  const d4 = A.startRowDrag(c, ev(0)); A.endRowDrag(d4); A.cancelRowDrag(d4);
  const untouched = { same: stable(A.serializeAll()) === doc0, dirty: A.dirty, h: A.undoStack.length };
  check('drag back to the original row, pointercancel mid-drag, or a click without movement write nothing (document, dirty and history untouched)',
    back.same && !back.dirty && back.h === h0 && back.drag === null && cancelled.mid3 === rowC + 2 && cancelled.same && !cancelled.dirty && cancelled.h === h0 && cancelled.drag === null && cancelled.row === rowC && untouched.same && !untouched.dirty && untouched.h === h0, JSON.stringify({ back, cancelled, untouched }));
}

// ---------- Review 4 / R3: parsePaste(txt, header) — lựa chọn của người dùng thắng phép đoán ----------
{
  const A = loadApp();
  const txt = 'Code\tFirst fund\tSEA\nVN\tVietnam Fund\tSEA';
  check('header: undefined guesses (Code → dropped), false keeps the row as data, true drops even a non-label first row',
    A.parsePaste(txt).length === 1 && A.parsePaste(txt, false).length === 2 && A.parsePaste(txt, false)[0][0] === 'Code' && A.parsePaste('ID\tx\nVN\ty', true).length === 1 && A.parsePaste('ID\tx\nVN\ty', true)[0][0] === 'VN' && A.parsePaste('', true).length === 0);
  const ck = A.stubEl(), ta = A.stubEl(); ta.value = '\n  \nMã FC\tTên\nF1\tx'; A.$ = (id) => id === 'ck' ? ck : id === 'ta' ? ta : A.stubEl();
  A.guessHeaderBox('ta', 'ck'); const g1 = ck.checked === true && ck.dataset.touched === '' && A.headerChoice('ck') === undefined;
  ck.checked = false; ck.dataset.touched = '1'; const g2 = A.headerChoice('ck') === false;
  ta.value = 'FC001\tx'; A.guessHeaderBox('ta', 'ck'); const g3 = ck.checked === false && A.headerChoice('ck') === undefined;
  check('guessHeaderBox ticks the checkbox from the first non-empty line and resets "touched"; headerChoice returns the user choice only after they clicked', g1 && g2 && g3);
}

// ---------- F6: ID quá 15 chữ số bị coi là không hợp lệ -> cấp mới, không ghi đè ----------
{
  const A = loadApp();
  A.applyState({ roots: [{ id: 'n9007199254740992', t: 'CC', title: 'Original' }, { id: 'n12', t: 'CC' }], roleBoxes: [], cigs: [] });
  A.addRoot();
  check('REGRESSION F6: an unsafe-integer id is regenerated; adding a node never overwrites an existing one', A.nodes.size === 3 && new Set(A.rootIds).size === 3 && A.checkInvariants().length === 0 && [...A.nodes.values()].some(n => n.title === 'Original'), JSON.stringify(A.rootIds));
}

// ================= Review 5 (đợt 1): không mất việc, không đổi người duyệt trong im lặng =================
// Tài liệu mẫu: CEO -> (VH: COO -> A★, B★), (SM: CCO -> C★); ba nhóm, mỗi nhóm một CBQLNS
function sample(){
  const A = loadApp();
  A.applyState({ v: 11, cigs: [{ id: 'c1', code: 'CI-SM', name: '' }, { id: 'c2', code: 'CI-TE', name: '' }],
    roots: [{ id: 'n1', t: 'CC', title: 'CEO', person: 'Sếp Lớn', children: [
      { id: 'n2', t: 'T1', title: 'COO', person: 'Ông Hai', br: 'VH', star: true, children: [{ id: 'n4', t: 'T2', title: 'GĐ A', person: 'An', star: true }, { id: 'n5', t: 'T2', title: 'GĐ B', person: 'Bình', star: true }] },
      { id: 'n3', t: 'T1', title: 'CCO', person: 'Bà Ba', br: 'SM', children: [{ id: 'n6', t: 'T2', title: 'GĐ C', person: 'Chi', star: true }] }] }],
    fcGroups: [{ id: 'g1', code: 'FCG01', name: 'Marketing', cbqlns: 'n4' }, { id: 'g2', code: 'FCG02', name: 'Vận hành', cbqlns: 'n5' }, { id: 'g3', code: 'FCG03', name: 'Bán hàng', cbqlns: 'n6' }],
    fcs: [{ id: 'f1', code: 'F1', name: 'Fund 1', groupId: 'g1' }, { id: 'f2', code: 'F2', name: 'Fund 2', groupId: 'g2' }],
    roleBoxes: [{ id: 'r1', kind: 'free', title: 'R1', person: '' }, { id: 'r2', kind: 'free', title: 'R2', person: '' }, { id: 'r3', kind: 'free', title: 'R3', person: '' }, { id: 'r4', kind: 'node', nodeId: 'n2' }],
    vroots: [{ id: 'v1', title: 'Global Head', person: 'Maria', children: [{ id: 'v2', orgId: 'n2', children: [{ id: 'v3', orgId: 'n4' }, { id: 'v4', orgId: 'n6' }] }] }] });
  return A;
}
const lastToast = (A) => A.toasts[A.toasts.length - 1] || '';
{ // A7: xoá box làm đổi người duyệt ở chỗ khác -> một thông báo kể đủ
  const A = sample(); A.setLang('vi');
  A.mutate(null, () => { A.ruleGrids['']['Đỏ'] = { 'PD': { ALL: 'r4' } }; });
  A.delNode('n2');
  const s = lastToast(A);
  check('REGRESSION A7: deleting a box says which groups lost their BMO, which role box / cells went, and who moved up on the vertical tree, with the undo hint',
    /FCG01, FCG02/.test(s) && !/FCG03/.test(s) && s.includes(A.tf('delRoles', { n: 1, c: 1 })) && /Chi/.test(s) && /Maria/.test(s) && /Ctrl\+Z/.test(s) && A.fcGroups.map(g => g.cbqlns).join() === ',,n6', s);
  A.undo(); const n = A.toasts.length; A.addChild('n6'); const leaf = A.nodes.get('n6').children[0]; A.toasts.length = 0; A.delNode(leaf);
  check('A7: deleting a box nobody depends on stays silent', A.toasts.length === 0 && n > 0, A.toasts.join(' | '));
}
{ // A8: bấm nhãn phạm vi / thả box không xoá người duyệt của nhánh khác
  const A = sample(), cell = () => A.ruleGrids['']['Đỏ']['TĐ2'];
  A.mutate(null, () => { A.ruleGrids['']['Đỏ'] = { 'TĐ2': { VH: 'r1', SM: 'r2', REST: 'r3' } }; });
  A.cycleScope('Đỏ', 'TĐ2', 'REST');
  check('REGRESSION A8: cycling "Others" in a cell shared by three branches moves to the next free scope and keeps the other two approvers', stable(cell()) === stable({ VH: 'r1', SM: 'r2', BO: 'r3' }), JSON.stringify(cell()));
  A.mutate(null, () => { A.ruleGrids['']['Đỏ']['TĐ2'] = { ALL: 'r1' }; });
  const seen = []; let sc = 'ALL'; for (let i = 0; i < 7; i++){ A.cycleScope('Đỏ', 'TĐ2', sc); sc = Object.keys(cell())[0]; seen.push(sc); }
  check('A8: a box alone in its cell still cycles through all seven scopes and back to All', seen.join() === 'VH,SM,BO,IT,AC,REST,ALL', seen.join());
  const full = { VH: 'r1', SM: 'r2', BO: 'r3', IT: 'r1', AC: 'r2', REST: 'r3' };
  A.mutate(null, () => { A.ruleGrids['']['Đỏ']['TĐ2'] = clone(full); });
  const h = A.undoStack.length; A.toasts.length = 0; A.cycleScope('Đỏ', 'TĐ2', 'VH'); A.dropRole('Đỏ', 'TĐ2', 'r4');
  check('REGRESSION A8: a full cell refuses both the cycle and the drop with a message; nothing is overwritten', stable(cell()) === stable(full) && A.undoStack.length === h && A.toasts.length === 2 && A.toasts.every(x => x === A.t('msgCellFull')), JSON.stringify(cell()) + A.toasts.join('|'));
  A.mutate(null, () => { A.ruleGrids['']['Đỏ']['TĐ2'] = { ALL: 'r1' }; }); A.dropRole('Đỏ', 'TĐ2', 'r2');
  check('A8: dropping on an "All" cell replaces it and says who was replaced', stable(cell()) === '{"ALL":"r2"}' && lastToast(A).includes('R1') && lastToast(A).includes('R2'), lastToast(A));
}
{ // A9: dán lại danh sách FC
  const A = sample(), rows = [['F1', 'Fund 1', 'Marketing', 'FCG01'], ['F2', 'Fund 2 mới', '', ''], ['F3', 'Fund 3', 'Bán hàng', 'FCG03']];
  const s1 = A.mutate(null, () => A.mergeFcRows(clone(rows))), s2 = A.mutate(null, () => A.mergeFcRows(clone(rows)));
  check('REGRESSION A9: pasting the same FC list again updates instead of duplicating; a blank group keeps the old one', A.fcs.length === 3 && s1.added === 1 && s1.updated === 2 && s2.added === 0 && s2.updated === 3 && s2.moved === 0 && A.fcs[1].groupId === 'g2' && A.fcs[1].name === 'Fund 2 mới', JSON.stringify([s1, s2, A.fcs]));
  const s3 = A.mutate(null, () => A.mergeFcRows([['f1', '', '', 'FCG02'], ['F9', 'x', '', 'FCG01'], ['F9', 'y', '', 'FCG02'], ['', 'Fund 3', '', ''], ['F8', 'z', 'Marketing', '']]));
  check('A9: a changed group is counted; the same code twice with two groups is noted and the later row wins; a row without a code is added and noted', s3.moved === 1 && A.fcs[0].groupId === 'g2' && A.fcs[0].name === 'Fund 1' && A.fcs.filter(f => f.code === 'F9').length === 1 && A.fcs.find(f => f.code === 'F9').groupId === 'g2' && s3.notes.length === 2 && s3.added === 3, JSON.stringify(s3));
  A.mutate(null, () => { A.fcs.push({ id: 'f' + (A.fseq++), code: 'F1', name: 'dup', groupId: null }); });
  const before = stable(A.fcs), s4 = A.mutate(null, () => A.mergeFcRows([['F1', 'đổi tên', '', 'FCG01']]));
  check('A9: when the code already exists twice the row is skipped and listed, not guessed', stable(A.fcs) === before && s4.notes.length === 1 && s4.added + s4.updated === 0, JSON.stringify(s4));
  A.mutate(null, () => { A.fcGroups.push({ id: 'g' + (A.gseq++), code: 'X1', name: 'Marketing', cbqlns: null, byCig: false }); });
  const s5 = A.mutate(null, () => A.mergeFcRows([['F2', '', 'Marketing', '']]));
  check('A9: an ambiguous group name keeps the FC in its old group and says so', A.fcs.find(f => f.code === 'F2').groupId === 'g2' && s5.notes.length === 1 && s5.notes[0].includes('FCG02'), JSON.stringify(s5));
}
{ // A10: khớp tên từ Excel
  const A = sample(), nfd = (x) => x.normalize('NFD');
  const s1 = A.mutate(null, () => A.mergeGroupRows([['fcg01', '', '\u00a0' + nfd('Bình') + '\u200b'], ['FCG02 ', nfd('Vận hành'), 'An']]));
  check('REGRESSION A10: names typed with separate accents, hard spaces or invisible characters still match', s1.notes.length === 0 && s1.updated === 2 && A.fcGroups[0].cbqlns === 'n5' && A.fcGroups[1].cbqlns === 'n4', JSON.stringify(s1));
  const s2 = A.mutate(null, () => A.mergeFcRows([['F7', 'x', nfd('Vận\u00a0hành'), ''], ['F6', 'y', 'Marketing', 'FCG09']]));
  const g6 = A.fcGroups.find(g => g.id === A.fcs.find(f => f.code === 'F6').groupId);
  check('REGRESSION A10: an unknown group code makes a new group with that code instead of falling into another group with the same name', A.fcs.find(f => f.code === 'F7').groupId === 'g2' && s2.groups === 1 && g6.code === 'FCG09' && g6.id !== 'g1', JSON.stringify([s2, g6]));
  const B = sample(); B.mutate(null, () => B.mergeFcRows([['F5', 'x', 'Nhóm mới', '']]));
  const s3 = B.mutate(null, () => B.mergeGroupRows([['FCG05', 'Nhóm mới', 'Chi']])), g5 = B.fcGroups.filter(g => g.name === 'Nhóm mới');
  check('A10: a group created from the FC list without a code takes the code when the group list arrives, instead of being created twice', g5.length === 1 && g5[0].code === 'FCG05' && g5[0].cbqlns === 'n6' && s3.updated === 1 && s3.added === 0 && B.fcs.find(f => f.code === 'F5').groupId === g5[0].id, JSON.stringify([s3, g5]));
}
{ // A11 + A12
  const A = sample(); A.vsel = 'v1';
  ['n5', 'n1'].forEach(id => { A.$ = (k) => k === 'vImportPick' ? { value: id } : A.stubEl(); A.vImport(); }); A.$ = A.stubEl;
  check('REGRESSION A11: importing several people in a row hangs them all under the selected superior', A.vsel === 'v1' && A.vnodes.get('v1').children.length === 3 && ['n5', 'n1'].every(o => [...A.vnodes.values()].find(v => v.orgId === o).parent === 'v1'), JSON.stringify(A.vnodes.get('v1').children));
  const h1 = A.parsePaste(A.flowTsv(), false)[0][0]; A.setRuleMode('vline'); const h2 = A.parsePaste(A.flowTsv(), false)[0][0];
  check('REGRESSION A12: the copied result table says which rule mode produced it', h1.includes(A.t('modeFlow')) && h2.includes(A.t('modeVline')) && h1 !== h2, h1 + ' / ' + h2);
}
{ // B1: mở file khi tài liệu chưa lưu
  const A = sample(); const file = (name, d) => ({ name, text: async () => JSON.stringify(d) }), wait = () => new Promise(r => setTimeout(r, 5));
  A.dirty = false; A.loadJSON(file('B.json', { v: 11, roots: [{ id: 'n1', t: 'CC', title: 'B' }], cigs: [] })); await wait();
  const clean = { u: A.undoStack.length, name: A.docFile.name };
  A.mutate(null, () => { A.nodes.get('n1').title = 'B đang làm dở'; }); A.mutate(null, () => { A.nodes.get('n1').title = 'B đang làm dở 2'; });
  A.loadJSON(file('C.json', { v: 11, roots: [{ id: 'n1', t: 'CC', title: 'C' }], cigs: [] })); await wait();
  const opened = { title: A.nodes.get('n1').title, dirty: A.dirty, name: A.docFile.name, u: A.undoStack.length };
  A.mutate(null, () => { A.nodes.get('n1').title = 'C sửa'; }); A.undo(); const step1 = A.nodes.get('n1').title; A.undo();
  check('REGRESSION B1: opening a file over unsaved work keeps that work one Ctrl+Z away (its file name too); with nothing unsaved there is nothing to undo', clean.u === 0 && clean.name === 'B.json' && opened.title === 'C' && !opened.dirty && opened.name === 'C.json' && opened.u === 3 && step1 === 'C' && A.nodes.get('n1').title === 'B đang làm dở 2' && A.dirty && A.docFile.name === 'B.json' && lastToast(A) === A.t('msgUndoneOpen'), JSON.stringify([clean, opened, step1, A.nodes.get('n1').title]));
  const at = () => A.nodes.get('n1').title + '/' + A.dirty + '/' + A.docFile.name, line = [at()]; A.undo(); A.undo(); line.push(at()); A.redo(); A.redo(); A.redo(); line.push(at() + '/' + (lastToast(A) === A.t('msgRedoneOpen'))); A.redo(); line.push(at()); A.undo(); A.undo();
  check('B1: the steps made before opening the file are still there, and Redo walks forward again over the opened file',
    line.join(' | ') === 'B đang làm dở 2/true/B.json | B/false/B.json | C/false/C.json/true | C sửa/true/C.json' && at() === line[0], line.join(' | '));
  const before = stable(A.serializeAll()), h = A.undoStack.length; A.loadJSON(file('bad.json', { v: 11, roots: 'x' })); await wait();
  check('B1: a broken file changes nothing: document, history, unsaved flag and file name stay', stable(A.serializeAll()) === before && A.undoStack.length === h && A.dirty && A.docFile.name === 'B.json');
}
{ // B2: Lưu chỉ tính là đã lưu khi file đã ghi xong
  const A = sample(); let mode = '', opts = [], written = ''; const err = (name) => Object.assign(new Error(name), { name });
  A.showSaveFilePicker = async (o) => { opts.push(o); if (mode === 'cancel') throw err('AbortError'); if (mode === 'iframe') throw err('SecurityError');
    return { name: 'Kế hoạch 2027.json', createWritable: async () => ({ write: async (x) => { if (mode === 'disk') throw err('QuotaExceededError'); if (mode === 'typing') A.mutate(null, () => { A.nodes.get('n1').title = 'gõ trong lúc lưu'; }); written = x; }, close: async () => {} }) }; };
  const run = async (m) => { mode = m; A.mutate(null, () => { A.nodes.get('n1').title = 'sửa ' + m; }); A.toasts.length = 0; A.downloads.length = 0; await A.saveJSON(); return { dirty: A.dirty, toast: A.toasts.join('|'), dl: A.downloads.join() }; };
  const c = await run('cancel'), d = await run('disk'), ok = await run('ok'), okText = JSON.parse(written), ty = await run('typing'), fr = await run('iframe');
  check('REGRESSION B2: closing the save dialog or a failed write leaves the document unsaved and says so', c.dirty && c.toast === A.t('msgSaveCancel') && d.dirty && d.toast === A.t('msgSaveFail') && !c.dl && !d.dl, JSON.stringify([c, d]));
  check('B2: a finished write clears the unsaved flag, names the file, and the next save suggests the same name in the same folder', !ok.dirty && ok.toast.includes('Kế hoạch 2027.json') && okText.roots[0].title === 'sửa ok' && opts[3].suggestedName === 'Kế hoạch 2027.json' && !!opts[3].startIn && opts[0].suggestedName === 'orgchart.json', JSON.stringify([ok, opts.map(o => o.suggestedName)]));
  check('B2: an edit made while the file is being written is still unsaved; when the dialog is not allowed (iframe) the old download path is used', ty.dirty && !fr.dirty && fr.dl === 'Kế hoạch 2027.json', JSON.stringify([ty, fr]));
}
{ // B4: Undo giữ chỗ đứng; gõ cách nhau lâu là hai bước
  const A = sample(); let now = 1e6; A.Date = { now: () => now };
  A.sel = 'n4'; A.vsel = 'v3'; A.setCurCig('c1');
  const type = (x) => A.mutate('e:n4:c', () => { A.nodes.get('n4').title = x; });
  type('a'); now += 500; type('ab'); now += 4000; type('abc'); const steps = A.undoStack.length;
  A.undo(); const u1 = A.nodes.get('n4').title, at = [A.sel, A.vsel, A.curCig].join(); A.undo(); const u2 = A.nodes.get('n4').title;
  check('REGRESSION B4: undo keeps the selected box, the selected vertical-tree person and the CIG being edited', at === 'n4,v3,c1', at);
  check('REGRESSION B4: two edits of one field far apart in time are two undo steps; fast typing is still one', u1 === 'ab' && u2 === 'GĐ A' && steps >= 2, JSON.stringify([u1, u2, steps]));
  A.sel = null; A.addChild('n4'); const kid = A.nodes.get('n4').children[0]; A.sel = kid; A.undo();
  check('B4: a selection that no longer exists after undo is dropped', A.sel === null && !A.nodes.has(kid), String(A.sel));
}
{ // B6 + D1
  const A = sample(); A.setHc('n6', 12); const before = A.hcOf('n1'); A.toasts.length = 0; A.addChild('n6');
  check('REGRESSION B6: adding a child to a box with a typed headcount says the typed number is set aside', A.toasts.length === 1 && /12/.test(A.toasts[0]) && A.hcOf('n6') === 2 && A.nodes.get('n6').hc === 12, before + ' -> ' + A.hcOf('n1') + ' ' + A.toasts.join('|'));
  A.setFocus('n2'); A.toasts.length = 0; A.addChild('n2'); const inside = A.focusId; A.addSib('n2'); const outside = A.focusId, last = A.nodes.get('n1').children[1];
  check('REGRESSION D1: a box added outside the focused branch clears the focus (with a message) so it is visible; inside, focus stays', inside === 'n2' && outside === null && A.visibleSet().has(last) && lastToast(A) === A.t('msgUnfocusNew'), JSON.stringify([inside, outside]));
}
{ // D8: ◀ ▶ trên trang in bỏ qua box thuộc nhóm khác (xếp dọc / dàn ngang)
  const mk = () => { const A = loadApp(); A.applyState({ v: 11, cigs: [], roots: [{ id: 'n1', t: 'CC', children: [{ id: 'n2', t: 'T1' }, { id: 'n3', t: 'T1', stack: true }, { id: 'n4', t: 'T1' }, { id: 'n5', t: 'T1', stack: true }] }] }); return A; };
  const A = mk(); A.MOD = 'doc'; A.moveSib('n2', 1); const d1 = A.nodes.get('n1').children.join(); const h = A.undoStack.length; A.moveSib('n2', 1); const same = A.undoStack.length === h;
  A.moveSib('n5', -1); const d2 = A.nodes.get('n1').children.join(); const B = mk(); B.moveSib('n2', 1);
  check('REGRESSION D8: on the printed page ◀ ▶ swap with the nearest sibling of the same kind (never an invisible move); the chart tab swaps neighbours', d1 === 'n4,n3,n2,n5' && same && d2 === 'n4,n5,n2,n3' && B.nodes.get('n1').children.join() === 'n3,n2,n4,n5', JSON.stringify([d1, d2, B.nodes.get('n1').children]));
}
{ // D5 + D10 + C9
  const A = sample(); let xml = ''; A.Blob = class { constructor(p){ xml = p.join(''); } };
  A.mutate(null, () => { const n = A.nodes.get('n4'); n.dept = 'P\u0000HÒNG\u0007 \ud800X'; n.person = 'Người 1\nNgười "2" & 😀'; }); A.exportDrawio();
  check('REGRESSION D5: .drawio drops characters XML cannot hold and keeps one line per person', !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]|[\ud800-\udbff](?![\udc00-\udfff])/.test(xml) && xml.includes('PHÒNG X') && xml.includes('Người 1&lt;br&gt;Người') && xml.includes('😀') && xml.includes('person="Người 1&#10;Người &quot;2&quot; &amp; 😀"'), (xml.match(/<object[^>]*Người 1[^>]*>/) || [''])[0]);
  const bad = A.cleanDoc({ page: 'constructor', font: '__proto__', lang: 'toString', scheme: 'x' }), def = A.defaultDoc();
  check('REGRESSION D10: names inherited from Object (constructor, __proto__) in a file never pass as a paper size, font or language', bad.page === def.page && bad.font === def.font && bad.lang === def.lang && Array.isArray(A.PAGE_MM[bad.page]), JSON.stringify([bad.page, bad.font, bad.lang]));
  A.doc.lang = 'vi'; A.setLang('en'); const kept = A.doc.lang, again = clone(A.serializeAll()).doc.lang; const B = loadApp(); B.setLang('vi');
  check('REGRESSION C9: the language of the printed labels belongs to the document: it survives another user switching the app language and goes into the file; an empty document follows the app', kept === 'vi' && again === 'vi' && A.docT('dcCode') === A.STR.vi.dcCode && B.doc.lang === 'vi', JSON.stringify([kept, again, B.doc.lang]));
}
{ // C1: đường nối không bao giờ đi xuyên box, box không đè nhau
  const A = loadApp(), rnd = rng(5), EPS = 0.3; let cut = 0, over = 0, trees = 3000;
  for (let k = 0; k < trees; k++){
    A.nodes = new Map(); A.rootIds = []; A.seq = 1; const n = 3 + Math.floor(rnd() * 12), ids = [A.nn('D', 'T', 'P', 'CC', null)]; A.rootIds.push(ids[0]);
    for (let i = 1; i < n; i++){ const p = ids[Math.floor(rnd() * ids.length)], id = A.nn('D', 'T', 'P', A.LEVELS[Math.min(9, A.rnum(A.nodes.get(p).t) + Math.floor(rnd() * 3))], p); A.nodes.get(p).children.push(id); ids.push(id); A.nodes.get(id).stack = rnd() < 0.4; if (rnd() < 0.15) A.nodes.get(id).rowShift = 1; }
    const P = [...A.docLayout('x').pos], m = new Map(P); let c = false, o = false;
    P.forEach(([, a], i) => P.slice(i + 1).forEach(([, b]) => { if (a.x < b.x + b.w - EPS && b.x < a.x + a.w - EPS && a.y < b.y + b.h - EPS && b.y < a.y + a.h - EPS) o = true; }));
    P.forEach(([id]) => A.docEdges(id, m).forEach(e => { for (let q = 1; q < e.pts.length; q++){ const [x1, y1] = e.pts[q - 1], [x2, y2] = e.pts[q]; P.forEach(([, b]) => { if (Math.max(x1, x2) > b.x + EPS && Math.min(x1, x2) < b.x + b.w - EPS && Math.max(y1, y2) > b.y + EPS && Math.min(y1, y2) < b.y + b.h - EPS) c = true; }); } }));
    if (c) cut++; if (o) over++;
  }
  check('REGRESSION C1: in 3,000 random trees with stacked groups no connector runs through a box and no two boxes overlap', cut === 0 && over === 0, cut + ' cut, ' + over + ' overlapping of ' + trees);
}

// ================= Đợt 2: luật duyệt nói rõ thiếu gì, "Còn lại" đúng nghĩa, CIG theo Chung =================
// Nhánh trong sample(): g1, g2 = Vận hành (VH) · g3 = Kinh doanh (SM)
const setRules = (A, rules, cig) => A.mutate(null, () => { A.gridFamily()[cig || ''] = JSON.parse(JSON.stringify(rules)); });
const signer = (A, gid, flow, col, cig) => { const S = A.approvalState(); return A.stepText(S, A.resolveStep(S, S.groups.find(g => g.id === gid) || null, flow, col, cig || '')).replace(/\n/g, ' · '); };
{ // A2 + A5: "Còn lại" = mọi nhánh chưa có tên trong ô; "—" chỉ còn nghĩa "không có bước này"
  const A = sample(); A.setLang('vi');
  setRules(A, { 'Đỏ': { 'TĐ2': { VH: 'r1', REST: 'r3' }, 'TĐ3': { VH: 'r1' }, 'TĐ4': { VH: 'r1', REST: A.NONE }, 'PD': { ALL: 'r2' } } });
  const got = ['TĐ2', 'TĐ3', 'TĐ4', 'TĐ*', 'PD'].map(c => signer(A, 'g1', 'Đỏ', c) + ' / ' + signer(A, 'g3', 'Đỏ', c)).join(' ; ');
  check('A2 / A5: "Others" covers a branch not named in the cell; a branch without a rule says so; "No such step" and an unused cell give "—"',
    got === 'R1 / R3 ; R1 / (chưa có luật cho nhánh Kinh doanh) ; R1 / — ; — / — ; R2 / R2', got);
  A.mutate(null, () => { A.fcGroups[2].cbqlns = null; });
  const nob = ['TĐ1', 'TĐ2', 'PD'].map(c => signer(A, 'g3', 'Đỏ', c)).join(' ; '), fcAlone = signer(A, 'none', 'Đỏ', 'TĐ2');
  check('a group without a BMO is never given an approver by guessing its branch; "All" cells still work', nob === '(chưa gán CBQLNS) ; (chưa gán CBQLNS) ; R2' && fcAlone === '(chưa gán CBQLNS)', nob);
  check('an empty approval cell is reported instead of "—"', signer(A, 'g1', 'Tím', 'PD') === '(chưa có PD)' && signer(A, 'g1', 'Tím', 'TĐ2') === '—');
}
{ // A3: tick "Cấp dưới tự PD" là của từng ô
  const A = sample(); A.setLang('vi');
  A.dropRole('Vàng', 'PD', 'r4'); A.dropRole('Đỏ', 'PD', 'r4'); A.setSelfPd('Vàng', 'PD', 'ALL', true);
  check('A3: ticking "BMO below approves" in one cell leaves the same box in another cell alone; a BMO outside the box still goes up',
    signer(A, 'g1', 'Vàng', 'PD') === 'GĐ A · An · (CBQLNS tự PD)' && signer(A, 'g1', 'Đỏ', 'PD') === 'COO · Ông Hai' && signer(A, 'g3', 'Vàng', 'PD') === 'COO · Ông Hai',
    [signer(A, 'g1', 'Vàng', 'PD'), signer(A, 'g1', 'Đỏ', 'PD'), signer(A, 'g3', 'Vàng', 'PD')].join(' | '));
  const cell = () => JSON.stringify(A.ruleGrids['']['Vàng']['PD']);
  A.cycleScope('Vàng', 'PD', 'ALL'); const moved = cell();
  A.dropRole('Vàng', 'PD', 'r1'); A.removeAssign('Vàng', 'PD', 'VH'); A.cycleScope('Vàng', 'PD', 'SM'); const other = cell();
  A.undo(); A.undo(); A.undo(); A.undo(); const h = A.undoStack.length; A.dropRole('Vàng', 'PD', 'r4'); const same = cell(), noStep = A.undoStack.length === h;
  A.dropRole('Vàng', 'PD', 'r1'); const replaced = cell();
  check('the tick follows its box to another scope, stays when the same box is dropped again, and never passes to a new box',
    moved === '{"VH":"r4","self":{"VH":true}}' && !/self/.test(other) && same === '{"ALL":"r4","self":{"ALL":true}}' && noStep && replaced === '{"ALL":"r1"}', [moved, other, same, replaced].join(' | '));
}
{ // A4: CIG luôn theo Chung, chỉ ô đã sửa mới tách
  const A = sample(); A.setLang('vi');
  setRules(A, { 'Đỏ': { 'TĐ2': { ALL: 'r1' }, 'TĐ3': { VH: 'r1', SM: 'r2' }, 'PD': { ALL: 'r3' } } });
  A.setCurCig('c1'); A.dropRole('Đỏ', 'PD', 'r2'); const toast = lastToast(A);
  A.setCurCig(''); A.dropRole('Đỏ', 'TĐ2', 'r3');
  check('REGRESSION A4: after a CIG changed one cell, later edits of Common still reach its other cells',
    signer(A, 'g1', 'Đỏ', 'TĐ2', 'c1') === 'R3' && signer(A, 'g1', 'Đỏ', 'PD', 'c1') === 'R2' && signer(A, 'g1', 'Đỏ', 'PD', 'c2') === 'R3' && signer(A, 'g1', 'Đỏ', 'PD') === 'R3', JSON.stringify(A.ruleGrids));
  check('replacing an approver in a CIG says it applies to that CIG only', /R3/.test(toast) && /R2/.test(toast) && /chỉ cho CI-SM/.test(toast), toast);
  A.setCurCig('c1'); A.dropRole('Đỏ', 'PD', 'r3');
  check('an own cell edited back to the Common content follows Common again', !A.ruleGrids.c1, JSON.stringify(A.ruleGrids.c1));
  A.removeAssign('Đỏ', 'TĐ2', 'ALL'); const none = JSON.stringify(A.ruleGrids.c1), said = lastToast(A), text = signer(A, 'g1', 'Đỏ', 'TĐ2', 'c1');
  A.followCommon('Đỏ', 'TĐ2');
  check('✕ on the last approver of an inherited cell means "this CIG has no such step" (said in a toast); ↺ brings Common back',
    none === '{"Đỏ":{"TĐ2":{"ALL":"none"}}}' && /CI-SM/.test(said) && /TĐ2/.test(said) && /Ctrl\+Z/.test(said) && text === '—' && !A.ruleGrids.c1 && signer(A, 'g1', 'Đỏ', 'TĐ2', 'c1') === 'R3', none + ' | ' + said);
  A.removeAssign('Đỏ', 'TĐ3', 'SM'); A.dropRole('Đỏ', 'PD', 'r1'); A.setRuleMode('vline'); A.dropRole('Đỏ', 'PD', 'r1'); A.setRuleMode('flow');
  const n = A.ownCount('c1'); A.followCommonAll(); const all = lastToast(A), left = [!!A.ruleGrids.c1, !!A.vlineGrids.c1].join(); A.undo();
  check('"Follow Common everywhere" drops the own cells of the current mode only, says how many, and one Undo brings them back', n === 2 && /2 ô/.test(all) && left === 'false,true' && A.ownCount('c1') === 2, n + ' | ' + all + ' | ' + left);
  A.setCurCig(''); A.confirm = () => true; A.deleteRole(A.roleBoxes.find(r => r.id === 'r1')); const S = A.approvalState();
  check('deleting the role box a CIG cell relied on leaves that cell visibly empty, not silently on Common',
    JSON.stringify(A.ruleGrids.c1['Đỏ']['PD']) === '{}' && signer(A, 'g1', 'Đỏ', 'PD', 'c1') === '(chưa có PD)' && signer(A, 'g1', 'Đỏ', 'PD') === 'R3' && A.usageCount('r1') === 0 && A.checkInvariants().length === 0, JSON.stringify(A.ruleGrids));
  A.mutate(null, () => { A.fcGroups[0].byCig = true; });
  const rows = A.checkList(A.approvalState()).map(x => x.kind + ':' + x.cig + ':' + x.flow + ':' + x.col);
  check('and the rule check lists it under the CIG', rows.includes('noPd:c1:Đỏ:PD'), rows.join(' '));
}
{ // Nâng cấp file cũ: luật tra đúng như app bản v11 (viết lại ở đây làm chuẩn), trừ những chỗ chủ ý đổi nghĩa
  const A = loadApp(); A.setLang('vi'); const diff = [], seen = {}; let cells = 0;
  const F = A.FLOWS, C = A.COLS, BR = A.BRANCHES;
  for (let seed = 1; seed <= 160; seed++){
    const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)], all = []; let n = 0;
    const mk = (d) => { const o = { id: 'n' + (++n), t: 'T1', title: 'Box ' + n, star: r() < .5, br: r() < .35 ? pick(BR) : '', children: [] }; all.push(o); if (d < 3) for (let i = Math.floor(r() * 3.2); i > 0; i--) o.children.push(mk(d + 1)); return o; };
    const roots = [mk(0)], up = {}; (function walk(o, p){ up[o.id] = p; o.children.forEach(c => walk(c, o)); })(roots[0], null);
    const roleBoxes = [1, 2, 3, 4, 5, 6].map(i => i % 2 ? { id: 'r' + i, kind: 'free', title: 'Role ' + i, person: '' } : { id: 'r' + i, kind: 'node', nodeId: pick(all).id, pdBelow: r() < .5 });
    const cell = () => { if (r() < .4) return { ALL: 'r' + (1 + Math.floor(r() * 6)) }; const o = {}; BR.concat('REST').forEach(s => { if (r() < .45) o[s] = 'r' + (1 + Math.floor(r() * 6)); }); return Object.keys(o).length ? o : { REST: 'r1' }; };
    const grid = {}; F.forEach(f => C.forEach(c => { if (A.FIXED_CBQLNS[f] !== c && r() < .75) (grid[f] = grid[f] || {})[c] = cell(); }));
    const own = clone(grid); F.forEach(f => C.forEach(c => { if (A.FIXED_CBQLNS[f] === c) return; const z = r(); if (z < .15 && own[f]) delete own[f][c]; else if (z < .3) (own[f] = own[f] || {})[c] = cell(); }));
    const grids = { '': grid, c1: own, c2: {} };
    const groups = [1, 2, 3, 4, 5].map(i => ({ id: 'g' + i, code: 'G' + i, name: '', cbqlns: r() < .85 ? pick(all).id : null, byCig: true }));
    // chuẩn: cách tra của v11 -> tên box ký, '—' nếu ô không có luật cho nhánh, '*' + tên nếu CBQLNS tự PD
    const old = (g, f, c, cig) => { const b = g.cbqlns && all.find(x => x.id === g.cbqlns); if (A.FIXED_CBQLNS[f] === c) return b ? b.title : '?';
      let seg = 'REST'; for (let x = b; x; x = up[x.id]) if (x.br){ seg = x.br; break; }
      const a = ((grids[cig] || grid)[f] || {})[c], rid = a && (a.ALL || a[seg]); if (!rid) return '—';
      const rb = roleBoxes.find(x => x.id === rid); if (rb.kind === 'free') return rb.title;
      if (rb.pdBelow && b) for (let x = up[b.id]; x; x = up[x.id]) if (x.id === rb.nodeId) return '*' + b.title;
      return all.find(x => x.id === rb.nodeId).title; };
    A.applyState(clone({ v: 11, roots, fcGroups: groups, fcs: [], roleBoxes, ruleGrids: grids, vlineGrids: { '': {} }, ruleMode: 'flow', vroots: [], cigs: [{ id: 'c1', code: 'C1', name: '' }, { id: 'c2', code: 'C2', name: '' }, { id: 'c3', code: 'C3', name: '' }] }));
    const S = A.approvalState(), gains = new Set(A.restGains(S).map(x => x.cig + x.flow + x.col));
    if (A.checkInvariants().length) diff.push(seed + ' invariants ' + A.checkInvariants()[0]);
    groups.forEach(g => ['c1', 'c2', 'c3'].forEach(cig => F.forEach(f => A.resolveRow(S, g, f, cig).forEach((x, i) => {
      const was = old(g, f, C[i], cig), now = x.st !== 'ok' ? { none: '—', noBmo: '?', noPd: 'noPd', noRule: 'noRule' }[x.st] : x.self ? '*' + S.nodes.get(x.by.id).title : x.by.kind === 'role' ? S.roles.get(x.by.id).title : S.nodes.get(x.by.id).title;
      cells++;
      const why = was === now ? 'same' : was === '—' && (now === 'noPd' || now === 'noRule') ? 'said to be missing' : now === '?' && !g.cbqlns ? 'no BMO, no guess'
        : was === '—' && x.scope === 'REST' && x.br !== 'REST' && gains.has(x.src + f + C[i]) ? 'Others covers the branch, reported' : '';
      if (why) seen[why] = (seen[why] || 0) + 1; else diff.push(seed + ' ' + [g.id, cig, f, C[i], was, now].join(' '));
    }))));
  }
  check('MIGRATION: 160 random v11 files keep the approver of every cell, except where a gap is now named, a BMO is missing, or "Others" now covers a branch (each such cell is reported)',
    diff.length === 0 && Object.keys(seen).length === 4, diff.length ? diff.slice(0, 4).join(' | ') : cells + ' cells: ' + JSON.stringify(seen));
  A.applyState({ v: 11, roots: [{ id: 'n1', t: 'CC', title: 'Boss', children: [{ id: 'n2', t: 'T1', star: true, title: 'A' }] }], cigs: [{ id: 'c1', code: 'C1', name: '' }, { id: 'c2', code: 'C2', name: '' }],
    roleBoxes: [{ id: 'r1', kind: 'node', nodeId: 'n1', pdBelow: true }, { id: 'r2', kind: 'free', title: 'X', person: '', pdBelow: true }],
    ruleGrids: { '': { 'Đỏ': { 'TĐ2': { VH: 'r2', REST: 'r1' }, 'PD': { ALL: 'r1' } } }, c1: { 'Đỏ': { 'TĐ2': { VH: 'r2', REST: 'r1' }, 'PD': { ALL: 'r2' } } }, c2: { 'Đỏ': { 'TĐ2': { REST: 'r1', VH: 'r2' }, 'PD': { ALL: 'r1' } } } },
    vlineGrids: { '': { 'Tím': { 'PD': { ALL: 'r1' } } }, c1: {} } });
  const out = JSON.stringify([A.ruleGrids, A.vlineGrids, A.roleBoxes.map(x => 'pdBelow' in x)]);
  check('MIGRATION: the old tick moves into every cell of its chart box, full CIG copies shrink to the cells that differ, a cell the CIG had removed becomes "No such step"',
    out === JSON.stringify([{ '': { 'Đỏ': { 'TĐ2': { VH: 'r2', REST: 'r1', self: { REST: true } }, 'PD': { ALL: 'r1', self: { ALL: true } } } }, c1: { 'Đỏ': { 'PD': { ALL: 'r2' } } } },
      { '': { 'Tím': { 'PD': { ALL: 'r1', self: { ALL: true } } } }, c1: { 'Tím': { 'PD': { ALL: 'none' } } } }, [false, false]]), out);
}
{ // Mở file cũ: nói ra những ô có thêm người duyệt; bấm "Đã xem", lưu rồi mở lại, hoặc Ctrl+Z về tài liệu trước thì thôi nhắc
  const A = sample(); A.setLang('vi'); const wait = () => new Promise(r => setTimeout(r, 5)), file = (o) => ({ name: 'x.json', text: () => Promise.resolve(JSON.stringify(o)) });
  setRules(A, { 'Đỏ': { 'TĐ2': { VH: 'r1', REST: 'r3' }, 'PD': { ALL: 'r2' } } });
  const now = clone(A.serializeAll()), old = Object.assign(clone(now), { v: 11 }), note = () => A.checkList(A.approvalState()).filter(x => x.kind === 'restGain');
  A.dirty = true; A.loadJSON(file(old)); await wait();
  const toast = lastToast(A), list = note(), S = A.approvalState(), view = list[0] && A.issueView(S, list[0]);
  check('opening an old file reports the cells where "Others" now approves for more branches, in the toast and in the rule check',
    /1 ô/.test(toast) && list.length === 1 && view.chips.map(c => c.label).join() === 'Đỏ TĐ2: Kinh doanh' && view.act.label === A.t('ckSeen'), toast + ' | ' + JSON.stringify(view));
  A.undo(); const back = note().length; A.loadJSON(file(old)); await wait(); view.act.go(); const seen = note().length;
  A.loadJSON(file(now)); await wait();
  check('the note goes away with Undo to the previous document, with "Got it", and for a file saved by this version', back === 0 && seen === 0 && note().length === 0 && !/ô/.test(lastToast(A)), [back, seen, note().length, lastToast(A)].join(' | '));
}
{ // A6 + A13: bảng Kiểm tra luật
  const A = sample(); A.setLang('vi');
  A.mutate(null, () => {
    A.fcGroups.push({ id: 'g4', code: 'FCG04', name: 'Chưa có CBQLNS', cbqlns: null, byCig: false }, { id: 'g5', code: 'fcg01', name: 'Trùng mã', cbqlns: 'n2', byCig: true });
    A.fcs.push({ id: 'f3', code: 'F3', name: '', groupId: null }, { id: 'f4', code: ' f1 ', name: '', groupId: 'g1' });
    A.nodes.get('n5').star = false;
    A.roleBoxes.push({ id: 'r5', kind: 'free', title: 'Kiêm nhiệm', person: 'ông  hai' });
  });
  setRules(A, { 'Đỏ': { 'TĐ2': { VH: 'r1' }, 'TĐ3': { ALL: 'r5' }, 'PD': { ALL: 'r4' } }, 'Vàng': { 'PD': { ALL: 'r1' } }, 'Tím': { 'PD': { ALL: 'none' } }, 'NNS': { 'PD': { ALL: 'r2' } } });
  setRules(A, { 'Vàng': { 'PD': { ALL: 'r2' } } }, 'c1');
  const S = A.approvalState(), list = A.checkList(S), ids = (x) => (x.groups || []).map(g => g.id).join('+');
  const got = list.map(x => [x.bad ? 'E' : 'W', x.kind, x.cig || '', x.flow || '', x.col || '', (x.brs || []).join('+'), ids(x)].join(':'));
  const want = ['E:noBmo:::::g4', 'E:noRule::Đỏ:TĐ2:SM:g3', 'E:fcNoGroup:::::', 'W:unstar:::::g2', 'W:same::Đỏ:PD::g1+g2+g3+g4', 'W:same::Đỏ:PD::g5', 'W:cigHidden:::::g1+g2+g3+g4', 'W:dupFc:::::', 'W:dupGrp:::::'];
  check('A6 / A13: the rule check names every gap and every place worth a look, grouped by the cell to fix; "No such step" and unused steps are not reported', JSON.stringify(got) === JSON.stringify(want), got.join('  '));
  const same = list.filter(x => x.kind === 'same').map(x => x.cols.join('+') + ' ' + A.issueView(S, x).text);
  check('one person signing several steps is found by name (case, spacing) and by box, including the fixed BMO step', /^TĐ3\+PD .*Kiêm nhiệm · ông {2}hai/.test(same[0]) && /^TĐ1\+TĐ3\+PD .*COO · Ông Hai/.test(same[1]), same.join(' | '));
  A.setRuleMode('vline'); setRules(A, { 'Đỏ': { 'PD': { ALL: A.VLINE } } });
  const v = A.ruleIssues(A.approvalState()).filter(x => x.kind === 'noVline').map(ids).join();
  check('vertical-line mode: groups whose BMO has no superior on that tree are listed', v === 'g2', v);
  A.setRuleMode('flow'); const F = A.flowTsv(); let copied = ''; A.copyText = (txt, m) => { copied = m; }; A.copyFlowTable();
  check('the copied table spells out the gaps, and the copy message says how many places still lack an approver', F.includes('(chưa có luật cho nhánh Kinh doanh)') && /còn 3 chỗ/.test(copied), copied);
}
{ // Dữ liệu luật luôn ở dạng chuẩn: mutate từ chối các dạng hỏng
  const A = sample(), before = stable(A.serializeAll()), tryIt = (fn) => { let e = ''; try { A.mutate(null, fn); } catch (x) { e = x.message; } return e && stable(A.serializeAll()) === before; };
  const bad = [() => { A.ruleGrids.c1 = {}; }, () => { A.ruleGrids['']['Đỏ'] = { 'TĐ2': {} }; }, () => { A.ruleGrids['']['Đỏ'] = { 'TĐ1': { ALL: 'r1' } }; }, () => { A.ruleGrids['']['Đỏ'] = { 'TĐ2': { ALL: 'r1', VH: 'r2' } }; },
    () => { A.ruleGrids['']['Đỏ'] = { 'TĐ2': { ALL: 'r1', self: { ALL: true } } }; }, () => { A.ruleGrids['']['Đỏ'] = { 'TĐ2': { VH: 'r4', self: { SM: true } } }; }, () => { delete A.vlineGrids['']; }].map(tryIt);
  check('malformed rule cells are refused and rolled back (empty grid / cell, rule on the fixed step, "All" next to a branch, a tick without a chart box)', bad.every(Boolean), bad.join());
}

// ---------- FUZZ: 5 seed × 2.000 thao tác ngẫu nhiên, mỗi seed một luồng (tests/_fuzz.mjs) ----------
const t0 = Date.now();
const runs = await runFuzz([2026, 7, 42, 99, 123], 2000);
const failed = runs.filter(r => r.bad || r.noisy.length);
check('FUZZ 5 seeds × 2,000 random operations: invariants hold; undo and redo restore exactly, also when walking the whole history back and forward; the unsaved flag is right at every step; serialize/apply idempotent; no malformed toast',
  failed.length === 0 && runs.every(r => r.walked > 1000), failed.map(r => r.seed + ': ' + (r.bad || r.noisy.slice(0, 2).join(' | '))).join(' || ') || (runs.map(r => r.seed + ' ' + r.size).join('; ') + '; ' + runs.reduce((n, r) => n + r.walked, 0) + ' steps walked back and forward in ' + (Date.now() - t0) + ' ms'));
finish(R);
