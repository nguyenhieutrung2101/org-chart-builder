// Fuzz tầng logic (chạy trong Node, không cần trình duyệt). Dùng qua logic.test.mjs: mỗi seed một worker nên chạy cùng lúc, kết quả vẫn y như chạy lần lượt.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { loadApp, rng } from './_node.mjs';
// Tài liệu thành chữ để so sánh. Chỉ các bảng luật có thể đổi thứ tự khoá sau Undo, nên chỉ sắp lại ở đó (sắp cả tài liệu thì fuzz chậm gấp mấy lần)
const sorted = (x) => (x && typeof x === 'object') ? Object.keys(x).sort().map(k => [k, sorted(x[k])]) : x;
const textOf = (d) => JSON.stringify([{ ...d, ruleGrids: 0, vlineGrids: 0 }, sorted(d.ruleGrids), sorted(d.vlineGrids)]);
const clone = (v) => JSON.parse(JSON.stringify(v));
// Mọi thao tác người dùng làm được với tài liệu. A = nơi chứa các hàm của app: vm context của Node (fuzz ở đây), hoặc window (redraw.test.mjs
// gửi nguyên hàm này vào trang), nên bên trong chỉ được dùng tham số.
export function fuzzOps(A, rnd, pick, word){
  // một chip đang thấy trên ma trận của bộ luật đang chọn (kể cả chip CIG đang theo Chung): [luồng, cột, phạm vi]
  const chip = (ok) => { const all = []; A.FLOWS.forEach(f => A.COLS.forEach(c => { const cell = A.ruleCell(A.curCig, f, c); A.cellScopes(cell).forEach(s => { if (!ok || ok(cell[s])) all.push([f, c, s]); }); })); return all.length ? pick(all) : null; };
  return [
    () => A.addRoot(),
    () => { const ids = [...A.nodes.keys()]; if (ids.length) A.addChild(pick(ids)); },
    () => { const ids = [...A.nodes.keys()]; if (ids.length) A.addSib(pick(ids)); },
    () => { const ids = [...A.nodes.keys()]; if (ids.length) A.delNode(pick(ids)); },
    () => { const ids = [...A.nodes.keys()]; if (!ids.length) return; const id = pick(ids), n = A.nodes.get(id), min = n.parent ? A.rnum(A.nodes.get(n.parent).t) : 0; A.setT(id, pick(A.LEVELS.slice(min))); },
    () => { const ids = [...A.nodes.keys()]; if (ids.length) A.toggleStar(pick(ids)); },
    () => { const ids = [...A.nodes.keys()]; if (ids.length) A.setBranch(pick(ids), pick(['', 'VH', 'SM', 'BO', 'IT', 'AC'])); },
    () => { const ids = [...A.nodes.keys()]; if (ids.length) A.moveSib(pick(ids), pick([-1, 1])); },
    () => { const ids = [...A.nodes.keys()]; if (ids.length) A.toggleCollapse(pick(ids)); },
    () => { const ids = [...A.nodes.keys()]; if (ids.length) (rnd() < 0.7 ? A.setFocus(pick(ids)) : A.clearFocus()); },
    () => { const ids = [...A.nodes.keys()]; if (ids.length) A.setHc(pick(ids), pick(['', '3', '12', 'x'])); },
    () => { const ids = [...A.nodes.keys()]; if (!ids.length) return; const id = pick(ids); A.mutate('e:' + id + ':d', () => { A.nodes.get(id).dept = word().toUpperCase(); }); },
    () => { const ids = [...A.nodes.keys()]; if (!ids.length) return; const id = pick(ids); A.mutate(null, () => { const n = A.nodes.get(id); n.stack = !!n.parent && rnd() < 0.5; n.annot = pick(['', 'A', 'B']); n.rowShift = pick([0, 1, 2]); n.person = word(); }); },
    () => A.addGroup(),
    () => { if (A.fcGroups.length) A.delGroup(pick(A.fcGroups), null); },
    () => { const stars = A.starredNodes(); if (A.fcGroups.length) A.mutate(null, () => { pick(A.fcGroups).cbqlns = stars.length && rnd() < 0.8 ? pick(stars).id : null; }); },
    () => { if (A.fcGroups.length) A.mutate(null, () => { const g = pick(A.fcGroups); g.byCig = !g.byCig; g.code = word(); }); },
    () => A.addFc(),
    () => { if (A.fcs.length) A.delFc(pick(A.fcs), null); },
    () => { if (A.fcs.length) A.mutate(null, () => { pick(A.fcs).groupId = A.fcGroups.length && rnd() < 0.8 ? pick(A.fcGroups).id : null; }); },
    () => A.addFreeRole(),
    () => { const ids = [...A.nodes.keys()]; if (!ids.length) return; A.withPick('rolePick', pick(ids), () => A.addNodeRole()); },
    () => { if (A.roleBoxes.length) A.deleteRole(pick(A.roleBoxes)); },
    () => { if (A.roleBoxes.length) A.dropRole(pick(A.FLOWS), pick(A.COLS), pick(A.roleBoxes.concat([{ id: A.VLINE }, { id: A.NONE }])).id); },
    () => { const x = chip(); if (x) (rnd() < 0.6 && A.ruleMode === 'flow') ? A.cycleScope(...x) : A.removeAssign(...x); },
    () => { const x = chip(c => A.roleById(c).kind === 'node'); if (x) A.setSelfPd(...x, rnd() < 0.7); },
    () => { const own = []; A.FLOWS.forEach(f => A.COLS.forEach(c => { if (A.ownCell(A.curCig, f, c)) own.push([f, c]); })); if (own.length) (rnd() < 0.8 ? A.followCommon(...pick(own)) : A.followCommonAll()); },
    () => A.setRuleMode(pick(['flow', 'vline'])),
    () => A.setCurCig(A.cigs.length && rnd() < 0.7 ? pick(A.cigs).id : ''),
    () => A.addCig(),
    () => { if (A.cigs.length) A.delCig(pick(A.cigs)); },
    () => A.vAddRoot(),
    () => { const ids = [...A.vnodes.keys()]; if (ids.length) A.vAdd(pick(ids)); },
    () => { const ids = [...A.vnodes.keys()]; if (ids.length) A.vAddSib(pick(ids)); },
    () => { const ids = [...A.vnodes.keys()]; if (ids.length) A.vMove(pick(ids), pick([-1, 1])); },
    () => { const ids = [...A.vnodes.keys()]; if (ids.length) A.vDel(pick(ids)); },
    () => { const ids = [...A.vnodes.keys()], stars = A.starredNodes().filter(n => ![...A.vnodes.values()].some(v => v.orgId === n.id)); if (!ids.length || !stars.length) return; A.vsel = pick(ids); A.withPick('vImportPick', pick(stars).id, () => A.vImport()); },
    () => A.importGrpPaste(A.q('FCG' + Math.floor(rnd() * 5)) + '\t' + A.q(word()) + '\t' + A.q(A.starredNodes().length ? pick(A.starredNodes()).person : 'Nobody')),
    () => A.importPaste(A.q('F' + Math.floor(rnd() * 50)) + '\t' + A.q(word()) + '\t' + A.q(A.fcGroups.length ? pick(A.fcGroups).name : 'Fresh')),
    () => A.docSet('header', () => { A.doc.header = word(); }),
    () => A.mutate(null, () => { A.doc.notes.push({ key: pick(['A', 'B']), text: word() }); }),
    () => A.redo(),
    () => A.undo()
  ];
}
// `steps` thao tác ngẫu nhiên qua API công khai. Sau mỗi bước: bất biến rỗng; thao tác thêm bước lịch sử (kể cả khi stack đã đầy: nhận ra qua
// việc đỉnh stack đổi) thì Undo phải về đúng trạng thái trước, Redo phải về đúng trạng thái sau;
// mỗi 25 bước: serialize -> applyState -> serialize idempotent;
// mỗi 250 bước và lúc cuối: lùi hết lịch sử rồi tiến hết, từng bước khớp với bản chụp lúc nó xảy ra, và cờ "chưa lưu" chỉ tắt ở đúng bản đã lưu
function fuzz(seed, steps){
  const A = loadApp(); const rnd = rng(seed);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const word = () => pick(['ALPHA', 'BETA', 'GAMMA', 'ĐỘI 1', 'PHÒNG KẾ TOÁN', 'X Y Z', '=cmd', 'constructor', 'Tên "kép"', '']);
  const ops = fuzzOps(A, rnd, pick, word);
  const shots = new Map();                        // bước lịch sử -> [tài liệu ngay trước, ngay sau] nó
  const state = () => textOf(A.serializeAll()), top = () => A.undoStack[A.undoStack.length - 1], edits = ops.length - 2;   // hai thao tác cuối là Redo, Undo
  let bad = '', i = 0, walked = 0, savedAt = state(); A.dirty = false;
  const walk = () => {                                                       // lùi hết rồi tiến hết
    const end = state(), n = A.undoStack.length, r0 = A.redoStack.length, wrong = (k, want) => state() !== want ? k + ' does not match the snapshot' : A.dirty !== (state() !== savedAt) ? k + ' unsaved flag is ' + A.dirty : '';
    let err = '';
    for (let k = n; k && !err; k--){ const s = top(); A.undo(); err = wrong('undo ' + k, shots.get(s)[0]); }
    for (let k = 1; k <= n && !err; k++){ A.redo(); err = wrong('redo ' + k, shots.get(top())[1]); }
    walked += n;
    return err || (state() !== end || A.redoStack.length !== r0 ? 'did not come back to the end' : '');
  };
  for (; i < steps && !bad; i++){
    const opIdx = Math.floor(rnd() * ops.length), before = state(), topBefore = top(), lenBefore = A.undoStack.length;
    try { ops[opIdx](); } catch (e) { bad = 'step ' + i + ' op ' + opIdx + ' threw: ' + e.message; break; }
    const inv = A.checkInvariants();
    if (inv.length){ bad = 'step ' + i + ' op ' + opIdx + ' broke invariants: ' + inv.join(', '); break; }
    const sneaky = A.docDiff(A.curMap(), A.docMap());                                      // mutate() là cửa duy nhất: không thao tác nào sửa tài liệu ở ngoài nó
    if (sneaky.length){ bad = 'step ' + i + ' op ' + opIdx + ' changed the document outside mutate(): ' + sneaky[0].join(' '); break; }
    if (opIdx < edits && top() !== topBefore && A.undoStack.length >= lenBefore){          // thao tác vừa thêm một bước
      const after = state(), keyAfter = A.lastSnapKey, view = { curCig: A.curCig, vsel: A.vsel, sel: A.sel };
      shots.set(top(), [before, after]);
      A.undo();
      if (state() !== before){ bad = 'step ' + i + ' op ' + opIdx + ' undo did not restore the previous state'; break; }
      A.redo();
      if (state() !== after || A.checkInvariants().length){ bad = 'step ' + i + ' op ' + opIdx + ' redo did not restore the next state'; break; }
      A.lastSnapKey = keyAfter; A.curCig = view.curCig; A.vsel = view.vsel; A.sel = view.sel;
    }
    else if (opIdx < edits && top() && top() === topBefore && state() !== before) shots.get(top())[1] = state();          // gõ tiếp vào bước đang có
    if (rnd() < 0.01){ A.dirty = false; A.lastSnapKey = null; savedAt = state(); }                                              // như vừa Lưu xong
    if (A.dirty !== (state() !== savedAt)){ bad = 'step ' + i + ' op ' + opIdx + ' unsaved flag is ' + A.dirty; break; }
    if (i % 250 === 249 || i === steps - 1){ const e = walk(); if (e){ bad = 'step ' + i + ' history walk: ' + e; break; } }
    if (i % 25 === 0){
      const s1 = state(), view = { curCig: A.curCig, vsel: A.vsel, sel: A.sel };
      A.applyState(clone(A.serializeAll())); A.curCig = view.curCig; A.vsel = view.vsel; A.sel = view.sel;
      if (state() !== s1){ bad = 'step ' + i + ' serialize/apply not idempotent'; break; }
      const S = A.approvalState();                                          // tra luật chỉ đọc, và mọi kết quả đều có chữ giải thích trọn vẹn
      const texts = A.checkList(S).map(x => A.issueView(S, x).text).concat(...[...S.rows.values()].map(row => row.map(r => A.stepText(S, r) + A.whyText(S, r))));
      if (texts.some(x => !x || /undefined|\[object|\{\w+\}|\b(ck_|why[A-Z])/.test(x)) || state() !== s1){ bad = 'step ' + i + ' rule check: ' + texts.find(x => !x || /undefined|\[object|\{\w+\}|\b(ck_|why[A-Z])/.test(x)); break; }
    }
  }
  const noisy = A.toasts.filter(s => /undefined|NaN|\[object/.test(s));
  return { seed, bad, steps: i, walked, noisy, size: A.nodes.size + 'n/' + A.fcs.length + 'fc/' + A.roleBoxes.length + 'r/' + A.vnodes.size + 'v/' + A.undoStack.length + 'undo' };
}
// -> Promise của mảng kết quả, theo đúng thứ tự seeds
export function runFuzz(seeds, steps){
  return Promise.all(seeds.map(seed => new Promise((ok, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { seed, steps } });
    w.once('message', ok); w.once('error', fail);
  })));
}
if (!isMainThread) parentPort.postMessage(fuzz(workerData.seed, workerData.steps));
