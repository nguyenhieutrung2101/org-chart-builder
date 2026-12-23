# Function Inventory — Org Builder

> Generated from a full read of the codebase; regenerated after the module split (`public/js/*.js`) and the chart-layout module (v11). Line numbers verified by script against the source.
> Scope: all source files; `node_modules`, vendored libraries (`public/js/vendor`) and `tests/` excluded.

## Source files & roles

| File | Lines | Role |
|---|---|---|
| `public/index.html` | 456 | Markup only: header, landing, flow module (4 tabs), chart-layout module; loads `css/app.css` and the `js/` files below in order. |
| `public/css/app.css` | 566 | All styles (design tokens, both modules, print rules). |
| `public/js/01-consts.js` | 16 | Constants: box geometry, zoom limits, minimap budget, `SCHEMA_V` |
| `public/js/02-i18n.js` | 474 | i18n dictionary `STR{vi,en}`, `t/tf`, level list `LEVELS` (ĐB, CC, T1–T8) + colours, tiny utilities |
| `public/js/03-state.js` | 243 | Global state, rule/CIG seeding, presentation layer `doc`, undo, serialization |
| `public/js/04-model.js` | 267 | Org-tree model, visibility, pure layout, headcount roll-up |
| `public/js/05-org-render.js` | 224 | Flow module — org tab rendering (canvas, panel, hierarchy table), `renderAll` |
| `public/js/06-export.js` | 314 | TSV/clipboard, JSON save/load (`applyState`), draw.io export |
| `public/js/07-vline.js` | 211 | Flow module — vertical-line tab |
| `public/js/08-flow.js` | 619 | Flow engine, FC groups, Fund Centers, result table |
| `public/js/09-rules.js` | 369 | Flow module — Flow-Rules tab (palette, matrix, CIG scenarios, modes) |
| `public/js/10-zoom.js` | 116 | Org-tab zoom + minimap |
| `public/js/11-doc.js` | 829 | **Chart-layout module**: printable SVG page in mm, drag/bend interactions, print, PDF |
| `public/js/12-wiring.js` | 366 | Pan handlers, shortcuts, event wiring, landing + module switching, init |
| `public/js/vendor/*` | — | jsPDF 4.2.1 + svg2pdf 2.10.0 (MIT), loaded lazily by "Download PDF". Not inventoried. |
| `public/fonts/*.ttf` | — | Liberation Sans/Serif (SIL OFL) embedded into downloaded PDFs. |
| `public/_headers` | — | Security headers Cloudflare sends on deploy (Content-Security-Policy, nosniff, no-referrer); the test server sends the same ones. |
| `tests/*.test.mjs` | — | Node logic + fuzz suite and Playwright suites (`npm test`). Not inventoried. |

Every `js/` file is a classic script sharing one global scope (no module system) — every top-level `function` is a global; files must load in numeric order. **[PUBLIC]** marks UI entry points (wired to a DOM event / called from generated DOM) or cross-section APIs.

Conventions: types are inferred (untyped ES5-style JS). `NodeId` = string like `n1`; `Node`/`VNode` = plain objects in `nodes`/`vnodes` Maps; `Layout` = return value of `layout()`; `Doc` = the presentation layer object. Side-effect legend: **DOM**, **state** (globals), **undo** (pushes a snapshot, through `mutate`), **LS** (localStorage), **DL** (download), **CB** (clipboard).

---

## `01-consts.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `hasOwn` | 16 | `(o: object, k: any) → boolean` | Own-property test for lookups keyed by data from a file ("constructor" is not a paper size) | — / `cleanDoc` | pure |

## `02-i18n.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `LANG` | 6 | `(IIFE) → 'vi'|'en'` | Read saved UI language from localStorage; anything but `vi` is `en` | — / module init | reads **LS** |
| `t` | 415 | `(k: string) → string` | Translate key against `STR[LANG]`, fall back to `vi`, then key itself | — / **~200 call sites** (every label in the app) | pure |
| `tf` | 416 | `(k: string, p: object) → string` | Translate + interpolate `{name}` placeholders | `t` / all parametrised messages | pure |
| `flowLabel` | 420 | `(f: FlowKey) → string` | Display label for a flow key (`Xanh`→`Green` in EN); data key unchanged | — / `renderRules`, `renderFlowResult`, `flowTsv` | pure |
| `colLabel` | 421 | `(c: ColKey) → string` | Display label for a matrix column (`TĐ1`→`R1` in EN) | — / `applyStatic`, `renderFlowResult`, `flowTsv` | pure |
| `segLabel` | 422 | `(s: ScopeKey) → string` | Display label for scope/branch (`VH`→`Vận hành`/`Operations`) | `t` / panel, chips, result heads, badges | pure |
| `applyStatic` [PUBLIC] | 424 | `() → void` | Apply `data-i18n*` attributes, `data-col` headers, document title/lang, both language buttons (header + landing corner), state labels | `t`, `colLabel`, `refreshStateLabels` / `setLang`, init | **DOM** |
| `setLang` [PUBLIC] | 435 | `(l: 'vi'\|'en') → void` | Switch UI language, persist, re-render everything. An empty document follows it; otherwise the printed labels keep `doc.lang` (toast says so in the layout module) | `applyStatic`, `renderAll`, `msg` / `#bLang` click | **state** (`LANG`, `doc.lang` when blank), **LS**, **DOM** |
| `$` | 452 | `(id: string) → Element\|null` | `getElementById` shorthand | — / **~100 call sites** | pure (read DOM) |
| `rnum` | 453 | `(lv: LevelKey) → number` | Level string → rank index (`CC`=0 … `T8`=8; −1 unknown) | — / layout, model, panel | pure |
| `msg` | 454 | `(s: string) → void` | Toast: set text on `#msg` (fixed ink pill at the bottom), slide it up with `.show`; stays 3.5 s, longer for long texts (up to 10 s) | `$` / ~40 call sites | **DOM**, timer |
| `replay` | 459 | `(el, cls) → void` | Restart a CSS animation class on an element (remove class, force reflow, add again) for elements that never pass through display:none | — / `applySelDom`, `landingEnter`, `closeModal` | **DOM** |
| `debounce` | 460 | `(fn: Function, ms: number) → Function` | Standard trailing debounce | — / builds `refreshFlowResultSoon` | pure (returns closure w/ timer) |
| `upperOnBlur` | 465 | `(el: HTMLInputElement) → void` | Upper-case a field when the user leaves it. While typing only CSS shows capitals (the data is stored in capitals), because rewriting the field in the middle of an input-method composition duplicates letters | — / `renderPanel`, `renderVPanel`, `renderDPanel` | **DOM** (listener) |
| `dispName` | 466 | `(n: Node) → string` | Best display name: dept → title → person → "(empty)" | `t` / many | pure |
| `cellText` | 467 | `(n: Node) → string` | Multi-line box text incl. ★ marker, for table cells & tooltips | `t` / `buildGrid`, `renderCanvas` | pure |
| `roleText` | 472 | `(n: Node\|pseudo) → string` | "title/dept ⏎ person" — approver cell text | `t` / `resolveCell`, `roleBoxText` | pure |

## `03-state.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `animNextBox` | 11 | `(id, cls) → void` | Queue a one-shot animation class for the element with this id at the next render (box pop/flash, chip land/flip) | — / `select`, `dSelect`, `dropRole`, `cycleScope` | **state** (`animNext`) |
| `takeAnim` | 12 | `(id) → string` | Consume the queued class if it matches this id, else empty string — so a later re-render (typing) never replays it | — / `renderCanvas`, `buildDocSvg`, `chipEl` | **state** (`animNext`) |
| `gridFamily` | 48 | `() → object` | Active grid family: `vlineGrids` if `ruleMode==='vline'` else `ruleGrids` | — / `gridFor`, `curGrid`, `setCurCig` | pure (reads state) |
| `gridFor` | 49 | `(cigId: string) → Grid` | Grid for a CIG scenario, falling back to Common (`''`) | `gridFamily` / `flowBlocks`, `resolveCell` default | pure (reads state) |
| `curGrid` | 52 | `() → Grid` | READ-ONLY grid of the selected CIG (`gridFor(curCig)`, falls back to Common). Never creates a grid: the old getter created an empty override while rendering, which silently dropped the Common fallback for that CIG | `gridFamily` / `dropRole`, `cycleScope`, `removeAssign`, `renderRules` | **state** (lazy-create) |
| `ownGrid` | 54 | `() → object` | Grid of the selected CIG for WRITING (inside `mutate`): clones the Common grid on the first edit of an inherited CIG | `gridFamily` / `dropRole`, `cycleScope`, `removeAssign`, `setCurCig` | **state** (`ruleGrids`/`vlineGrids`) |
| `vser` | 56 | `(id: VNodeId) → object` | Recursively serialize a vertical-line subtree (imported nodes keep only `orgId`) | `vser` (rec.) / `serializeAll` | pure |
| `vdisp` | 62 | `(n: VNode) → {dept,title,person,star}` | Display fields of a vnode; imported ones mirror the org-chart box live | — / `renderVline`, `renderVPanel`, `patchVNodeText`, `vDel`, `resolveCell` | pure (reads state) |
| `vlineSuperiorOf` | 70 | `(cb: Node\|null) → VNode\|null` | The BMO's direct superior on the vertical-line tree (parent of its imported vnode) | — / `resolveCell` (VLINE) | pure (reads state) |
| `defaultCigs` | 79 | `() → Cig[]` | The three default cost groups (CI-SM / CI-TE / CI-OP) used for a fresh document or a legacy file that has no `cigs` key | — / `seedRules`, `applyState` | pure |
| `seedRules` | 85 | `() → void` | Reset rules state for a fresh document: empty palette/grids, default CIGs, `flow` mode | `defaultCigs` / `applyState` (legacy files), init | **state** |
| `defaultDoc` | 99 | `() → Doc` | Default presentation layer (`page`, `orient`, `font`, `scheme`, `lang`, `header`, `logo`, `code{}`, `notes[]`, `show{}`) | — / `cleanDoc`, module init | pure |
| `cleanDoc` | 106 | `(src: any) → Doc` | Validate a `doc` object from a file field by field (table lookups through `hasOwn`); anything missing or of the wrong type falls back to the default. The logo is never truncated | `defaultDoc`, `hasOwn` / `applyState` | pure |
| `markStale` | 133 | `() → void` | Mark all four flow-module tabs as stale (data changed since they were last drawn) | — / `mutate`, `renderAll`, `refreshView` | **state** (`staleTabs`) |
| `serializeAll` | 135 | `() → object` | Whole document → plain JSON (schema `v: SCHEMA_V` = 11, incl. `doc`) | `ser`, `vser` / `mutate`, `saveJSON` | pure (reads state) |
| `mutate` [PUBLIC] | 150 | `(key: string\|null, fn: () → T, after?: () → void) → T` | **The single door for every data change — a transaction**: snapshot the document → `fn` → `checkInvariants` → COMMIT (undo history; edits with the same key coalesce until typing pauses for more than `TYPE_GAP` = 3 s; dirty; stale tabs) → redraw with `after` (default `renderAll`). `fn` throwing or breaking an invariant rolls the document back, toasts, and rethrows; a call that changes nothing writes nothing | `serializeAll`, `checkInvariants`, `rollback`, `markStale`, `renderAll` / every mutator | **state**, **undo**, **DOM** |
| `rollback` | 163 | `(before: string) → void` | Restore the pre-mutation document from its JSON and redraw (history and dirty were not touched yet) | `restore`, `renderAll` / `mutate` | **state**, **DOM** |
| `restore` | 166 | `(snap: string) → void` | Load a snapshot while the user stays where they are: `sel`, `vsel` and `curCig` are kept when they still exist (`applyState` alone clears them, as opening a file must) | `applyState`, `cigById` / `rollback`, `undo` | **state** |
| `focusMark` | 175 | `() → () → void` | Remember the field being typed in (by id, by table row, or by container + position) and return a function that puts the cursor back after a redraw | — / `undo` | pure; the returned function: **DOM** (focus) |
| `undo` [PUBLIC] | 187 | `() → void` | During a row drag: cancel the drag only. Otherwise pop a snapshot and `restore` it, cursor included. The snapshot kept when a file was opened over unsaved work (`openedOver`) brings that document and its file name back | `abortRowDrag`, `focusMark`, `restore`, `applyState`, `renderAll`, `msg` / `#bUndo`, Ctrl+Z | **state**, **DOM** |
| `checkInvariants` [PUBLIC] | 200 | `() → string[]` | Data invariants for tests, fuzzing and the `mutate` commit gate: tree reachability/parent links/level order/stack-only-with-parent, focus, unique ids per entity, every BMO / FC-group / role-box / rule-cell / grid-CIG / vertical-line reference resolves, a box imported at most once on the vertical tree | `rnum` / tests | pure (reads state) |

## `04-model.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `nn` | 7 | `(dept,title,person: string, lv: LevelKey, parent: NodeId\|null, id?) → NodeId` | Create a node in `nodes` (not attached to any child list); presentation fields start blank (`hc:null, annot:'', desc:'', dx:0, wp:null`) | — / `addRoot/Child/Sib`; `applyState` uses its own `mk` | **state** |
| `addRoot` [PUBLIC] | 15 | `() → void` | New CC root (clears focus first) | `mutate`, `nn`, `select`, `msg` / `#bRoot` | **state**, **undo**, **DOM** |
| `showNew` | 23 | `(id: NodeId) → void` | A box just added outside the focused branch would be invisible: clear the focus and say so (chart tab only) | `visibleSet`, `msg` / `addChild`, `addSib` | **state** (`focusId`) |
| `addChild` [PUBLIC] | 24 | `(pid: NodeId) → void` | New child one level below parent; un-collapses parent; toasts when the parent's typed headcount gives way to the sum of its children | `mutate`, `nn`, `showNew`, `select`, `msg` / panel `#bChild` | **state**, **undo**, **DOM** |
| `addSib` [PUBLIC] | 34 | `(id: NodeId) → void` | New sibling right after `id`, same level | `mutate`, `nn`, `showNew`, `select` / panel `#bSib` | **state**, **undo**, **DOM** |
| `subCount` | 44 | `(id: NodeId) → number` | Subtree size incl. self | rec. / `delNode`, `renderCanvas` (+N badge) | pure |
| `wipe` | 49 | `(id: NodeId) → void` | Recursively delete subtree from `nodes` | rec. / `delNode` | **state** |
| `delNode` [PUBLIC] | 54 | `(id: NodeId) → void` | Delete box + subtree (confirm when it has children); clears focus/BMO refs, prunes vline imports and role boxes, and tells the user in ONE toast which groups lost their BMO, which role boxes / rule cells went and who now reports to someone else on the vertical tree; leaves a fading `.gone` copy of the box on the canvas | `confirm`, `mutate`, `wipe`, `pruneVlineOrphans`, `pruneNodeRoles`, `someNames`, `vname`, `msg` / panel `#bDel` | **state**, **undo**, **DOM** |
| `someNames` | 78 | `(list: string[]) → string` | Names for a toast: up to 3 different ones, then "(+n)" | — / `delNode` | pure |
| `moveSib` [PUBLIC] | 79 | `(id: NodeId, dir: ±1) → void` | Reorder among siblings; on the printed page it swaps with the nearest sibling of the same kind (stacked / spread), so a click always has a visible effect | `mutate`, `renderAll` / panel `◀▶` | **state**, **undo**, **DOM** |
| `setT` [PUBLIC] | 88 | `(id: NodeId, t: LevelKey) → void` | Change level; raises descendants below new level (invariant child ≥ parent) | `mutate`, `msg`, `renderAll` / panel `#fT` change | **state**, **undo**, **DOM** |
| `toggleStar` [PUBLIC] | 102 | `(id: NodeId) → void` | Toggle ★ BMO flag | `mutate`, `renderAll` / panel `#fStar` | **state**, **undo**, **DOM** |
| `setBranch` [PUBLIC] | 104 | `(id: NodeId, kind: ''\|'VH'\|'SM'\|'BO'\|'IT'\|'AC') → void` | Set branch mark (many boxes may share one kind) | `mutate`, `renderAll` / panel `#fBr` change | **state**, **undo**, **DOM** |
| `hasStarBelow` | 106 | `(id: NodeId) → boolean` | Any ★ box strictly below `id`? (gates the "BMO below approves" checkbox) | rec. walk / `renderRolePalette` | pure |
| `isAncestor` | 119 | `(a: NodeId, b: NodeId) → boolean` | Is `a` an ancestor of `b`? | — / `toggleCollapse`, `pdDelegated` | pure |
| `toggleCollapse` [PUBLIC] | 124 | `(id: NodeId) → void` | Collapse/expand children; clears focus if it would hide it | `isAncestor`, `mutate`, `renderAll`, `msg` / panel `#bClps`, node `+N` badge | **state**, **undo**, **DOM** |
| `setFocus` [PUBLIC] | 132 | `(id: NodeId) → void` | Focus a branch (auto-expands ancestors), scroll it into view | `mutate`, `renderAll`, `scrollNodeIntoView` / panel `#bFocus` | **state**, **undo**, **DOM** |
| `clearFocus` [PUBLIC] | 140 | `() → void` | Unfocus, keep former focus box in view | `mutate`, `renderAll`, `scrollNodeIntoView` / panel, `#bUnfocus` | **state**, **undo**, **DOM** |
| `scrollNodeIntoView` | 146 | `(id: NodeId) → void` | Center a box in the viewport (zoom-aware) | `layout`, `syncMiniView` / `setFocus`, `clearFocus` | **DOM** (scroll) |
| `select` [PUBLIC] | 158 | `(id: NodeId\|null, focusInput?: boolean) → void` | Select box. Delegates to `dSelect` in the doc module. Otherwise surgical path (patch classes + flash) if box already on canvas — avoids hover "bounce"; brand-new boxes queue a `pop` and get a full render | `applySelDom`, `renderPanel` **or** `renderAll` / node click, add*, canvas bg click | **state** (`sel`), **DOM** |
| `applySelDom` | 166 | `() → void` | Patch `.sel` on canvas nodes and minimap rects in place, then replay `.flash` on the selected node | — / `select` | **DOM** |
| `visibleSet` | 180 | `() → Set<NodeId>` | Boxes visible under focus ∩ collapse rules | rec. walks / `layout` | pure |
| `layout` | 204 | `(dim?: {bw,bh,gx,gy,pad,all}) → {vis:Set, row:Map, pos:Map, keys:[]}` | Pure layout: rows = (level, layer-k); pass1 assigns rank/layer, pass2 packs X by subtree, converts to units. `dim` overrides box size/gaps (doc module passes mm) and `all` ignores focus/collapse | inner `pass1` (1217), `pass2` (1234); `visibleSet`, `rnum` / `renderAll`, `refreshView`, `scrollNodeIntoView`, `tsv`, `copyTable`, `exportDrawio` | pure |
| `keyLabel` | 252 | `(kk: {r,k}) → string` | Row header label `T1` / `T1 (2)` | — / `buildGrid` | pure |
| `hcOf` | 258 | `(id: NodeId) → number` | Headcount roll-up: a leaf box is its own entered number (blank = 1); a box with children is 1 + Σ children | rec. / org panel, doc panel, `buildDocSvg` | pure |
| `setHc` [PUBLIC] | 263 | `(id: NodeId, v: string\|number) → void` | Set a leaf box's own headcount (blank clears) | `mutate`, `refreshView` / panel `#fHc`, `#dfHc` | **state**, **undo**, **DOM** |

## `05-org-render.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `renderCanvas` | 4 | `(L: Layout) → void` | Rebuild canvas: connectors (SVG paths) + absolutely positioned `.node` divs (level colour, ★, branch badge, +N collapsed pill, one-shot `takeAnim` class); keeps `.node.gone` ghosts; sets world size + zoom + minimap | `applyZoomView`, `subCount`, `cellText`, `segLabel`, `renderMinimap`; wires node click/dblclick → `select`, badge → `toggleCollapse` / `renderAll`, `refreshView` | **DOM**, **state** (`worldW/H`) |
| `renderPanel` | 83 | `() → void` | Right panel: empty hint or full edit form (3 fields, level incl. ĐB, headcount, ★, branch, actions); wires all input/button handlers | `t`, `tf`, `rnum`, `segLabel`; handlers call `mutate`, `setT`, `toggleStar`, `setBranch`, `toggleCollapse`, `setFocus`/`clearFocus`, `addChild`, `addSib`, `moveSib`, `delNode`, `refreshView` / `renderAll`, `select` | **DOM** |
| `paths` | 141 | `(vis: Set) → Node[][]` | All root→leaf visible paths (one table row each); inner `dfs` | rec. / `buildGrid` | pure |
| `buildGrid` | 153 | `(L: Layout) → {header:[], rows:[][]}` | Hierarchy table as a grid; `—` marks pass-through levels | `paths`, `keyLabel`, `cellText` / `renderTable`, `tsv` | pure |
| `renderTable` | 167 | `(L: Layout) → void` | Render hierarchy table with fixed-width colgroup | `buildGrid` / `renderAll`, `refreshView` | **DOM** |
| `renderTab` | 199 | `(which: 'org'\|'vline'\|'rules'\|'flow') → void` | Draw one flow-module tab and clear its stale flag (flow tab draws with the staggered rows) | `layout`, `renderCanvas`, `renderPanel`, `renderTable`, `renderVline`, `renderVPanel`, `renderRules`, `renderFlow` / `renderAll`, `showTab` | **DOM**, **state** (`staleTabs`, `sel`) |
| `renderAll` [PUBLIC] | 212 | `() → void` | **Master re-render**. Doc module active → `renderDocAll`. Otherwise layout once, then canvas, panel, table, vline tab, flow tab, rules tab; drops invalid `sel` | `layout`, `renderCanvas`, `renderPanel`, `renderTable`, `renderVline`, `renderVPanel`, `renderFlow`, `renderRules` / ~14 callers (all model mutations, undo, load, setLang, init) | **DOM**, **state** (`sel`) |
| `refreshView` | 218 | `() → void` | Light re-render while typing in the panel (canvas + table + debounced result); doc module → `renderDoc` | `layout`, `renderCanvas`, `renderTable`, `refreshFlowResultSoon` / panel field `oninput` | **DOM** |

## `06-export.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `q` | 6 | `(s: any) → string` | TSV cell for Excel: quotes tabs/newlines/quotes; prefixes `'` when the cell starts with `=`, `+`, `-`, `@` so spreadsheets treat it as text (formula-injection guard). Single choke point for every copy path | — / `tsv`, `flowTsv`, `#bCopyGrp`, `#bCopyFc` | pure |
| `tsv` | 11 | `() → string` | Hierarchy table as TSV | `buildGrid`, `layout`, `q` / `copyTable` | pure |
| `copyText` | 17 | `(txt: string, okMsg: string) → void` | Clipboard write with `execCommand` fallback (a `false` return counts as failure → blocked toast); inner `ok`, `fb` | `navigator.clipboard`, `msg` / `copyTable`, `copyFlowTable`, `#bCopyGrp`, `#bCopyFc` | **CB**, **DOM** (temp textarea) |
| `copyTable` [PUBLIC] | 32 | `() → void` | Copy hierarchy TSV with hidden-count note | `layout`, `tsv`, `copyText`, `tf` / `#bCopy` | **CB** |
| `dl` | 38 | `(blob: Blob, name: string) → void` | Trigger a browser download | — / `saveJSON`, `exportDrawio` | **DL** |
| `ser` | 43 | `(id: NodeId) → object` | Recursively serialize an org subtree (presentation fields only when set) | rec. / `serializeAll` | pure |
| `saveJSON` [PUBLIC] | 62 | `() → void\|Promise` | Save the document. Chrome / Edge: save dialog (`showSaveFilePicker`, suggests the last name and folder); `dirty` is cleared only after the file is written AND nothing changed meanwhile; closing the dialog or a write error leaves it unsaved and says so. Other browsers, or when the dialog is not allowed: download | `serializeAll`, `dl`, `msg` / `#bSave` | **DL** / file, **state** (`dirty`, `docFile`) |
| `applyState` | 87 | `(d: object) → void  (throws)` | Validate + load a whole document; migrates legacy shapes (`vh`→`br`, `ruleGrid`→`ruleGrids['']`, missing `cigs` → `defaultCigs()`, missing `doc` → defaults), regenerates broken ids, prunes orphan refs, validates presentation fields (`cleanWp`). Inner: `scan`, `genId`, `cleanWp`, `mk`, `cleanGrid`, `cleanFamily`, `vmk` | `rnum`, `seedRules` (legacy), `defaultCigs` / `undo`, `loadJSON` | **state** (replaces all) |
| `loadJSON` [PUBLIC] | 256 | `(file: File) → void` | Read file → parse → `applyState` → reset undo → render. Over unsaved work the old document stays as the last undo step (`openedOver`). A rejected file shows the reason and changes nothing; dropped references are counted in the toast; warns when the file's `v` is newer than `SCHEMA_V` | `applyState`, `renderAll`, `msg` / `#fileIn` change | **state**, **DOM** |
| `xesc` | 275 | `(s: any) → string` | XML-escape; drops characters XML cannot hold (control characters, lone surrogates) and writes a line break as `&#10;` | — / `exportDrawio`, `renderDPanel`, `renderDPage` | pure |
| `exportDrawio` [PUBLIC] | 280 | `() → void` | Build draw.io mxGraph XML of current view (positions, colors, custom attrs; several people = several lines) and download | `layout`, `xesc`, `dl`, `msg` / `#bDrawio` | **DL** |

## `07-vline.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `vlayout` | 5 | `() → Map<VNodeId,{x,y}>` | Depth-based tidy tree layout (leaves packed L→R, parents centered); inner `walk` | rec. / `renderVline` | pure |
| `renderVline` | 22 | `() → void` | Full rebuild of vline canvas: connectors, node divs (cyan = manual global, paper = imported w/ ★ tag), refresh import picker | `vlayout`, `vdisp`, `fillVImportPick`; wires click → `vselect` / `renderAll`, `showTab`, v* mutations | **DOM** |
| `vselect` [PUBLIC] | 67 | `(id: VNodeId\|null) → void` | Surgical selection on vline canvas (patch classes only) + panel | `renderVPanel` / node click, bg click, v* mutations | **state** (`vsel`), **DOM** |
| `renderVPanel` | 74 | `() → void` | Vline right panel: empty hint or 3 fields (disabled when imported) + actions; wires handlers | `vdisp`; handlers → `mutate`, `patchVNodeText`, `vAdd`, `vAddSib`, `vMove`, `vDel` / `vselect`, `renderAll`, `showTab` | **DOM** |
| `patchVNodeText` | 106 | `(n: VNode) → void` | Patch one vline box's text in place while typing (keeps input focus) | `vdisp` / `renderVPanel` field handlers | **DOM** |
| `vnn` | 116 | `(dept,title,person, orgId, parent) → VNodeId` | Create vnode in `vnodes` | — / `vAddRoot`, `vAdd`, `vAddSib`, `vImport` | **state** |
| `vAddRoot` [PUBLIC] | 123 | `() → void` | New manual global-person root | `mutate`, `vnn`, `renderVline`, `vselect` / `#bVRoot` | **state**, **undo**, **DOM** |
| `vAdd` [PUBLIC] | 127 | `(pid) → void` | New manual child | same / vpanel `#vbChild` | **state**, **undo**, **DOM** |
| `vAddSib` [PUBLIC] | 131 | `(id) → void` | New manual sibling after `id` | same / vpanel `#vbSib` | **state**, **undo**, **DOM** |
| `vMove` [PUBLIC] | 141 | `(id, dir: ±1) → void` | Reorder among siblings | `mutate`, `renderVline`, `vselect` / vpanel `◀▶` | **state**, **undo**, **DOM** |
| `vSubCount` | 148 | `(id) → number` | Subtree size | rec. / `vDel` confirm | pure |
| `vDel` [PUBLIC] | 152 | `(id) → void` | Delete vnode subtree (confirm if children); inner `rm` | `vdisp`, `mutate`, `refreshFlowResultSoon` / vpanel `#vbDel` | **state**, **undo**, **DOM** |
| `fillVImportPick` | 169 | `() → void` | Import dropdown = ★ boxes not yet on the tree | `starredNodes`, `dispName` / `renderVline` | **DOM** |
| `vImport` [PUBLIC] | 185 | `() → void` | Import selected ★ box as child of `vsel` (guards: valid pick + parent selected); the parent stays selected so several people can be imported under it | `msg`, `mutate`, `vnn`, `animNextBox` / `#bVImport` | **state**, **undo**, **DOM** |
| `vname` | 195 | `(v: VNode) → string` | Short name of a vertical-line node for messages: person → title → dept → "(empty)" | `vdisp`, `t` / `delNode` | pure |
| `pruneVlineOrphans` | 197 | `() → VNode[]` | Remove imported vnodes whose org box was deleted; reattach their children to the grandparent. Returns the remaining vnodes whose superior changed | — / `delNode` | **state** |

## `08-flow.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `refreshFlowResultSoon` | 9 | `() → void (debounced 150 ms)` | Debounced `renderFlowResult` for typing paths | `debounce`, `renderFlowResult` / `refreshView`, row inputs, vline edits | **DOM** (delayed) |
| `starredNodes` | 11 | `() → Node[]` | All ★ boxes | — / group row, grp paste, `fillVImportPick` | pure |
| `roleById` | 16 | `(rid: string) → RoleBox\|pseudo\|null` | Resolve role-box id; `'vline'` returns the fixed pseudo box | — / `dropRole`, `resolveCell`, `chipEl` | pure |
| `roleBoxText` | 21 | `(rb) → string` | Full multi-line text of a role box (vline / node-linked / free) | `roleText`, `t` / `resolveCell`, `chipEl` title, `patchRoleChips` | pure |
| `rolePair` | 31 | `(rb) → {t, p}` | Title+person pair for chips/palette | `t` / `chipEl`, `patchRoleChips`, `renderRolePalette`, `roleBoxName` | pure |
| `roleBoxName` | 41 | `(rb) → string` | Short name (title part) | `rolePair` / palette, `deleteRole` confirm | pure |
| `segmentOf` | 43 | `(cb: Node\|null) → ScopeKey` | BMO's branch: nearest flagged ancestor's `br`, else `REST` | — / `flowBlocks` | pure |
| `pdDelegated` | 53 | `(rb, cb) → boolean` | "BMO below approves directly": node-linked box with `pdBelow` and cb in its subtree | `isAncestor` / `resolveCell` | pure |
| `resolveCell` | 58 | `(flow, col, seg, cb, grid) → string` | **Core resolution** of one result cell: fixed-BMO cell, `—`, VLINE lookup (`vlineSuperiorOf`), pd-delegation, or role-box text | `roleText`, `vlineSuperiorOf`, `vdisp`, `roleById`, `pdDelegated`, `roleBoxText`, `t` / `renderFlowResult`, `flowTsv` | pure |
| `renderFlow` | 80 | `(animate?: boolean) → void` | Rebuild the whole flow tab (groups, FCs, counts, result); `animate` staggers the result rows (tab just revealed) | `renderGroups`, `renderFcs`, `updateGroupCounts`, `renderFlowResult` / `renderAll`, `showTab` | **DOM** |
| `groupLabel` | 83 | `(g) → string` | `"CODE · Name"` label | `t` / options, result heads | pure |
| `groupOption` | 84 | `(g) → <option>` | Build an option element for a group | `groupLabel` / `fcRow`, `addGroup` | pure (creates el) |
| `fillGroupSelect` | 92 | `(sel: HTMLSelectElement, groupId: string\|null, full: boolean) → void` | Populate one FC row's group dropdown: compact (no-group + the chosen group only) by default, full list while focused — keeps the DOM at F + G options instead of F × G | `groupOption`, `t` / `fcRow` (+ its focus/mousedown/blur handlers), `delGroup` | **DOM** |
| `patchGroupOptionLabels` | 100 | `(g) → void` | Patch this group's label in every FC dropdown that currently holds it | `groupLabel` / group row inputs | **DOM** |
| `groupRow` | 106 | `(g) → <tr>` | One group row: code/name inputs, BMO select (★ boxes), FC count, per-CIG toggle, delete; wires all handlers | `starredNodes`, `dispName`; handlers → `mutate`, `patchGroupOptionLabels`, `refreshFlowResultSoon`, `renderFlowResult`, `delGroup` / `renderGroups`, `addGroup` | pure (creates el; handlers mutate) |
| `renderGroups` | 164 | `() → void` | Rebuild groups table (or empty hint) | `groupRow`, `applyGrpFilter` / `renderFlow`, pastes, `delGroup` (empty) | **DOM** |
| `revealRow` | 174 | `(bodyId, filterId, applyFilter) → void` | Make the row just added visible: clear the filter, put the cursor in its first field, scroll to it | `$` / `addGroup`, `addFc` | **DOM** |
| `addGroup` [PUBLIC] | 179 | `() → void` | Append one group row (FC dropdowns pick it up lazily on focus — no per-row injection) and reveal it | `mutate`, `groupRow`, `updateGroupCounts`, `renderFlowResult`, `revealRow` / `#bAddGrp` | **state**, **undo**, **DOM** |
| `delGroup` | 189 | `(g, rowEl) → void` | Delete group; detach its FCs and reset their dropdowns to "no group" | `mutate`, `fillGroupSelect`, `renderGroups`, `updateGroupCounts`, `renderFlowResult` / row ✕ | **state**, **undo**, **DOM** |
| `applyGrpFilter` [PUBLIC] | 203 | `() → void` | Show/hide group rows by filter text (`normKey` on both sides; id → group `Map` built once) | `normKey` / `#grpFilter` input, `renderGroups` | **DOM** |
| `updateGroupCounts` | 213 | `() → void` | Refresh per-group FC counts + card counters | — / many mutation paths | **DOM** |
| `fcRow` | 225 | `(f) → <tr>` | One FC row (code/name inputs, compact group select that expands on focus/mousedown and compacts on blur, delete) with handlers | `fillGroupSelect`; handlers → `mutate`, `refreshFlowResultSoon`, `updateGroupCounts`, `renderFlowResult` / `renderFcs`, `addFc` | pure (creates el) |
| `renderFcs` | 250 | `() → void` | Rebuild FC table | `fcRow`, `applyFcFilter` / `renderFlow`, pastes | **DOM** |
| `delFc` | 255 | `(f, rowEl?) → void` | Remove a Fund Center (in-place row removal, counts, result) | `mutate` / FC row ✕, tests | **state**, **DOM** |
| `addFc` [PUBLIC] | 258 | `() → void` | Append one FC row and reveal it | `mutate`, `fcRow`, `updateGroupCounts`, `renderFlowResult`, `revealRow` / `#bAddFc` | **state**, **undo**, **DOM** |
| `applyFcFilter` [PUBLIC] | 267 | `() → void` | Show/hide FC rows by filter (matches FC code/name and group code/name, `normKey` on both sides) | `normKey` / `#fcFilter` input, `renderFcs` | **DOM** |
| `isHeaderRow` | 280 | `(row: string[]\|string) → boolean` | Guess only: header when the first cell EXACTLY matches a real label (app export labels in both languages, "Mã"/"Code"/"Mã FC"/"FC code"); "FC 001", "ID", "FC", "FCG" are data. The guess is shown in the paste-box checkbox, which the user can override | `STR` / `importGrpPaste`, `importPaste` | pure |
| `parsePaste` | 294 | `(txt: string, header?: boolean) → string[][]` | Pure quote-aware TSV parser (Excel / app export): `""` escapes, tabs and newlines inside quotes belong to the cell, CRLF, trailing empty cells; strips the export formula guard (also after whitespace); an unclosed quote throws with its line number; `header` true/false is the user's checkbox decision, undefined = guess with `isHeaderRow` | `isHeaderRow` / `importGrpPaste`, `importPaste`, tests | pure |
| `guessHeaderBox` | 317 | `(taId, ckId) → void` | Paste box: tick the "first row is a header" checkbox from `isHeaderRow` on the first non-empty line and clear the user-touched flag | `isHeaderRow`, `$` / `#pasteTa` input, `#pasteTaGrp` input | **DOM** |
| `headerChoice` | 322 | `(ckId) → boolean\|undefined` | The user's header decision when they clicked the checkbox, else `undefined` (let `parsePaste` guess) | `$` / `importPaste`, `importGrpPaste` | pure (reads DOM) |
| `unguard` | 323 | `(cell: string) → string` | Inverse of the export formula guard: drop one leading apostrophe before = + - @ | — / `parsePaste` | pure |
| `normKey` | 326 | `(v) → string` | Matching key: Unicode NFC, zero-width characters removed, any whitespace (hard spaces too) collapsed, trimmed, lower-case | — / `multiIndex`, merges, filters | pure |
| `multiIndex` | 330 | `(list, keyFn) → Map<string, item[]>` | Key → ARRAY of matching items (auto-assign only when exactly one). A Map, so names like "constructor" cannot hit inherited properties | `normKey` / `mergeGroupRows`, `mergeFcRows` | pure |
| `adoptCode` | 337 | `(byCode, byName, name, code) → Group\|null` | The only group with this name that has NO code yet takes the code Excel gives for it, instead of a second group being created | `normKey` / `mergeGroupRows`, `mergeFcRows` | **state** (`fcGroups`) |
| `mergeGroupRows` | 346 | `(rows: string[][]) → {added, updated, notes[]}` | Pure state merge for pasted FCG rows: same code updates in place (`adoptCode` for a same-name group without a code); BMO matched by ★ person name only when unique; an unresolved name keeps the existing BMO on an update and leaves a new row blank (notes say which); duplicate codes reported | `multiIndex`, `adoptCode`, `starredNodes`, `tf` / `importGrpPaste`, tests | **state** (`fcGroups`, `gseq`) |
| `mergeFcRows` | 379 | `(rows: string[][]) → {added, updated, moved, groups, notes[]}` | Pure state merge for pasted FC rows (code, name, group name, optional group code). The FC code is the identity: an existing code updates its row, blank cells keep the old value. Group by code when given (an unknown code is a new group, never another group with the same name), else by name; ambiguous → old group kept and reported; the same code twice with two groups → later row wins and is reported. Inner `newGroup`, `findGroup`, `label` | `multiIndex`, `adoptCode`, `normKey`, `tf` / `importPaste`, tests | **state** (`fcs`, `fcGroups`, `gseq`, `fseq`) |
| `finishPaste` | 421 | `(taId, boxId, notesId, st, summary) → void` | After a paste: clear the textarea; with rows to review keep the box open and list them all; toast the summary | `msg`, `tf` / `importGrpPaste`, `importPaste` | **DOM** |
| `importGrpPaste` [PUBLIC] | 428 | `(txt: string) → void` | DOM shell for pasting FCG rows: `parsePaste(txt, headerChoice('pasteHdrGrp'))` → `mutate(mergeGroupRows)` → `finishPaste` (review list stays in the box) | `isHeaderRow`, `msg`, `mutate`, `starredNodes`, `renderGroups`, `renderFcs`, `updateGroupCounts`, `renderFlowResult`, `tf` / `#bPasteGrpGo` | **state**, **undo**, **DOM** |
| `importPaste` [PUBLIC] | 435 | `(txt: string) → void` | DOM shell for pasting FC rows: `parsePaste(txt, headerChoice('pasteHdr'))` → `mutate(mergeFcRows)` → `finishPaste` | `isHeaderRow`, same pattern as above / `#bPasteGo` | **state**, **undo**, **DOM** |
| `groupsTsv` | 444 | `() → string` | TSV of the FC-group table (code, name, BMO person) for the Copy button | `q`, `cbqlnsOf`, `dispName` / `#bCopyGrp`, tests | pure (reads state) |
| `fcsTsv` | 452 | `() → string` | TSV of the FC table incl. a 4th FCG-code column, so copy → paste round-trips by code | `q` / `#bCopyFc`, tests | pure (reads state) |
| `cbqlnsOf` | 464 | `(g) → Node\|null` | The group's BMO node (must exist in `nodes`) | — / `flowBlocks`, copy-group | pure |
| `flowBlocks` | 469 | `() → Block[]` | Result blocks: per group (default) or per FC; per-CIG splitting duplicates a block per CIG with that CIG's grid. Builds one index per view (FC codes by group / group by id) instead of rescanning arrays per row. Inner `segLine`, `pushSplit` | `cbqlnsOf`, `segmentOf`, `segLabel`, `groupLabel`, `gridFor`, `dispName`, `t` / `renderFlowResult`, `flowTsv` | pure |
| `resModeText` | 517 | `() → string` | "Resolved by: Flow / Vertical line", shown above the result, on paper and in the copied table | `t` / `renderFlowResult`, `flowTsv` | pure (reads state) |
| `renderFlowResult` | 518 | `(animate?: boolean) → void` | Result table (group or FC view): `flowBlocks` filtered by `#resFilter`, at most `RES_ROW_CAP` rows, cells via `resolveCell`, unassigned-FC row; `<thead>` + one `<tbody>` per block (repeating header and unsplit blocks when printed); first 30 rows get a staggered `.rise` when `animate` | `flowBlocks`, `resolveCell`, `resModeText`, `normKey`, `flowLabel`, `colLabel` / **~18 callers** | **DOM** |
| `flowTsv` | 603 | `() → string` | Whole result table as TSV (same labels as UI; the first header cell also says which rule mode was used) | `flowBlocks`, `resolveCell`, `resModeText`, `flowLabel`, `colLabel`, `q` / `copyFlowTable` | pure |
| `copyFlowTable` [PUBLIC] | 616 | `() → void` | Copy result TSV | `flowTsv`, `copyText`, `tf` / `#bCopyFlow` | **CB** |

## `09-rules.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `usageCount` | 4 | `(rid) → number` | Count assignments of a role box across **both** grid families and all scenarios | — / palette tags, `deleteRole` | pure |
| `dropRole` [PUBLIC] | 20 | `(flow, col, rid) → void` | Drop a role box into a cell: empty / "all" cell or vertical-line mode → `{ALL: rid}` (toast names who was replaced); cell with branch scopes → first free scope, refused with a toast when all six are taken; queues the `land` animation on the placed chip | `roleById`, `curGrid`, `mutate`, `ownGrid`, `msg` / cell `ondrop` | **state**, **undo**, **DOM** |
| `chipKey` | 37 | `(flow, col, scope) → string` | Animation id of the chip in a matrix cell (`chip:<flow>:<col>:<scope>`) for `animNextBox` / `takeAnim` | — / `dropRole`, `cycleScope`, `chipEl` | pure |
| `cycleScope` [PUBLIC] | 40 | `(flow, col, scope) → void` | Move a chip to the next FREE scope (ALL → VH → SM → BO → IT → AC → REST). ALL is reachable only when the chip is alone in the cell, so another branch's approver is never removed; a full cell refuses with a toast; queues the `flip` animation | `curGrid`, `mutate`, `ownGrid`, `msg` / chip scope tag click | **state**, **undo**, **DOM** |
| `removeAssign` [PUBLIC] | 52 | `(flow, col, scope) → void` | Remove one scope assignment from a cell (ignored when it does not exist); drops emptied cells and rows | `mutate`, `curGrid`, renders / chip ✕ | **state**, **undo**, **DOM** |
| `addFreeRole` [PUBLIC] | 62 | `() → void` | New empty custom role box, focus its input | `mutate`, `renderRules` / `#bAddFreeRole` | **state**, **undo**, **DOM** |
| `addNodeRole` [PUBLIC] | 67 | `() → void` | Add chart-linked role box from picker (dupe-guarded) | `msg`, `mutate`, `renderRules` / `#bAddNodeRole` | **state**, **undo**, **DOM** |
| `deleteRole` [PUBLIC] | 75 | `(rb) → void` | Delete role box (+confirm if used) and scrub it from every grid in both families | `usageCount`, `roleBoxName`, `mutate`, `scrubRole`, renders / palette ✕ | **state**, **undo**, **DOM** |
| `scrubRole` | 84 | `(rid: string) → number` | Remove a role box from every rule cell in both modes / all scenarios; drops emptied cells and rows (same canonical shape as `applyState`); returns the count | — / `deleteRole`, `pruneNodeRoles` | **state** |
| `pruneNodeRoles` | 104 | `() → {boxes:number, cells:number}` | Drop node-linked role boxes whose chart box no longer exists, plus their cells — keeps in-session state identical to what `applyState` would load back | `scrubRole` / `delNode` | **state** |
| `patchRoleChips` | 114 | `(rb) → void` | Patch all matrix chips for a box while typing (keeps input focus) | `rolePair`, `roleBoxText` / palette input handlers | **DOM** |
| `chipEl` | 126 | `(flow, col, scope, rid) → <div>` | Chip DOM for a cell assignment (scope label that cycles, ✕ remove, title/person lines, one-shot `takeAnim` class) | `roleById`, `rolePair`, `segLabel`, `roleBoxText`; wires `cycleScope`, `removeAssign` / `renderRules` | pure (creates el) |
| `cigById` | 150 | `(id) → Cig\|null` | Lookup CIG | — / toggle, `setCurCig` | pure |
| `setCurCig` [PUBLIC] | 151 | `(id: string) → void` | Switch editing scenario; clone Common into a CIG on first open (per current mode's family) | `cigById`, `gridFamily`, `mutate`, `renderRules` / toggle buttons | **state**, **undo**, **DOM** |
| `setRuleMode` [PUBLIC] | 158 | `(m: 'flow'\|'vline') → void` | Switch resolve-by mode | `mutate`, `renderRules`, `renderFlowResult` / `#modeFlow`, `#modeVline` | **state**, **undo**, **DOM** |
| `renderModeToggle` | 162 | `() → void` | Patch mode buttons' active state + note | `t` / `renderRules` | **DOM** |
| `renderCigToggle` | 172 | `(rebuild?: boolean) → void` | Scenario buttons; rebuilds only when CIG list changed, otherwise patches labels/active in place (prevents pressed-button "bounce"); "own rules" note reads the current mode's family | `cigById`, `gridFamily`, `setCurCig` (wire), `tf` / `renderRules`, `renderCigs` input, `addCig` | **DOM** |
| `renderCigs` | 199 | `() → void` | CIG table (code/name inputs + delete) with handlers; delete drops the CIG's grid from **both** families | handlers → `mutate`, `renderCigToggle`, `refreshFlowResultSoon`, delete → renders / `renderRules` | **DOM** |
| `delCig` | 221 | `(c) → void` | Remove a CIG and its private rule grids in both modes; resets `curCig` if needed | `mutate` / CIG row ✕, tests | **state**, **DOM** |
| `addCig` [PUBLIC] | 228 | `() → void` | Append CIG, focus its code input | `mutate`, `renderCigs`, `renderCigToggle(true)` / `#bAddCig` | **state**, **undo**, **DOM** |
| `renderRules` | 234 | `() → void` | Rebuild rules matrix for current mode+scenario: mode/CIG toggles, 5 flow rows × 6 cols (locked BMO cells, chips, drop targets), palette, picker | `renderModeToggle`, `renderCigToggle`, `renderCigs`, `flowLabel`, `chipEl`, `curGrid`, `dropRole` (wire), `renderRolePalette`, `fillRolePick` / **~14 callers** | **DOM** |
| `renderRolePalette` | 275 | `() → void` | Palette: fixed VLINE card (vline mode only, undeletable, draggable), then user boxes (drag, usage tag, delete, editable fields, pd-below checkbox when ★ below) | `usageCount`, `roleBoxName`, `rolePair`, `hasStarBelow`, `tf`; wires drag + `deleteRole` + `patchRoleChips` | **DOM** |
| `fillRolePick` | 355 | `() → void` | "From chart" picker: all org boxes sorted by name | `dispName` / `renderRules` | **DOM** |

## `10-zoom.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `applyZoomView` | 5 | `() → void` | Apply current zoom: sizer = world×zoom, canvas `scale()`, % label | — / `renderCanvas`, `fitZoom`, `zoomStep` | **DOM** |
| `fitScale` | 11 | `() → number` | Scale at which the whole chart fits the viewport | — / `clampZoom`, `fitZoom` | pure (reads DOM) |
| `clampZoom` | 13 | `(z) → number` | Clamp to [0.2, 2]; a chart that does not fit at 20 % may go down to the fitting scale | `fitScale` / zoom fns | pure (reads DOM) |
| `fitZoom` [PUBLIC] | 14 | `() → void` | Fit whole chart in viewport (instant; cancels pending animation) | `fitScale`, `clampZoom`, `applyZoomView`, `syncMiniView` / `#bZoomFit` | **state**, **DOM** |
| `animateZoomTo` [PUBLIC] | 26 | `(nz, ax?, ay?) → void` | Set animation target (anchor-preserving); starts rAF loop if idle | `clampZoom` / wheel handler, `#bZoomIn/Out/Reset` | **state** (`zoomAnim`) |
| `zoomStep` | 36 | `() → void` | One animation frame: ease 30% toward target, keep anchor, loop until <0.0015 | `applyZoomView`, `syncMiniView`, rAF / `animateZoomTo` | **state**, **DOM** |
| `renderMinimap` | 53 | `(L: Layout) → void` | Minimap snapshot: box sizes itself to chart aspect within 200×150 budget; one rect per visible node | `syncMiniView` / `renderCanvas` | **DOM**, **state** (`miniScale`) |
| `syncMiniView` | 80 | `() → void` | Position viewport rectangle; auto-hide minimap when whole chart fits | — / scroll listener, zoom fns, `scrollNodeIntoView`, minimap drag | **DOM** |

Also: an IIFE wiring pointer-capture drag on the minimap (click/drag → centre viewport).

## `11-doc.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `rowShiftOf` | 30 | `(id) → number` | Row shift used by the layout: the drag PREVIEW (`docRowDrag.shift`) for the box being dragged, else the persisted `rowShift` | — / `docLayout` | pure |
| `docPageSize` | 32 | `() → {w,h}` | Page size in mm from `doc.page` + `doc.orient` | — / doc renderer, zoom, print, PDF | pure |
| `docColors` | 36 | `() → object` | Level → fill colour for the active scheme (`TCOLOR` pastel or `TCOLOR_CLASSIC`) | — / `buildDocSvg` | pure |
| `docFont` | 37 | `() → {css,pdf,local?}` | Font entry for `doc.font` (CSS stack for screen, alias used inside the exported SVG / PDF, local family to ask for) | — / `buildDocSvg`, `docPdf` | pure |
| `docT` | 39 | `(k: string) → string` | Text PRINTED on the page (document-code block, legend, notes heading) in the language of the document (`doc.lang`), not of the viewer | — / `docLevelName`, `buildDocSvg` | pure |
| `docLevelName` | 40 | `(L: LevelKey) → string` | Legend label: ĐB/CC translated, T1… as is | `docT` / `buildDocSvg` | pure |
| `rowPitch` | 41 | `() → number` | Row pitch in mm = fixed box height + row gap | — / layout, drag | pure |
| `textW` | 45 | `(str, size, weight, style, fam) → number` | Measure text width in mm with a canvas 2D context | — / `fitText`, `wrapText`, `buildDocSvg`, `svText` | pure (cached ctx) |
| `wrapText` | 51 | `(str, maxW, size, weight, style, fam) → string[]` | Word-wrap (breaking over-long words by character), keeping user line breaks | `textW` / `buildDocSvg` (descriptions) | pure |
| `fitLines` | 72 | `(str, maxW, size, minSize, maxLines, weight, style, fam) → {lines,size}` | Wrap; if more than `maxLines` shrink the font step-wise down to `minSize`; at the minimum keep wrapping (extra lines) — text is never truncated | `wrapText` / `boxContent` | pure |
| `boxContent` | 83 | `(n: Node, fam, W) → {dept,title,person,contentH,scale}` | Text blocks of one box inside the fixed height: dept ≤2 lines then shrink; title (+ level unless `hideLv`) 1 line then shrink; person = every entered line wrapped; if the total still overflows, all three blocks shrink together until they fit — the box never grows | `fitLines`, `wrapText` / `docLayout` | pure |
| `sv` | 100 | `(name, attrs?, parent?) → SVGElement` | Create an SVG element with attributes, optionally appended | — / doc renderer | pure (creates el) |
| `svText` | 107 | `(parent, x, y, str, o) → SVGTextElement` | SVG `<text>` with size/weight/style/anchor; underline drawn as a real `<line>` (svg2pdf ignores `text-decoration`) | `sv`, `textW` / `buildDocSvg` | pure (creates el) |
| `docLayout` | 124 | `(fam) → {pos,box,rowBase,maxRow}` | Shelf layout: every box has the same height and sits on an integer row (child = parent + 1; stacked siblings on consecutive rows; `rowShift` pushes a box and everything below it down). Columns from a memoised tidy tree: spread children side by side, `stack` children in one column (leftmost when spread siblings exist, hanging under the parent otherwise); the spine of a stacked column stands left of the WHOLE column (`pos.spineX`). Inner `assignRows`, `measure`, `place` | — / `buildDocSvg` | pure |
| `docEdges` | 175 | `(id, pos) → {pts,arrow}[]` | Connectors of one parent: straight drop for a single centred child, else a vertical from the parent down to a bus placed just above the topmost child row (so pushed-down rows never drag the bus through the header blocks) + drops; stacked column fed by a vertical spine (from the bus, or from the parent's left edge when it has no spread children) with an arrowed stub into each box | — / `buildDocSvg`, tests | pure |
| `buildDocSvg` | 212 | `(forExport: boolean, font?) → SVGSVGElement` | **Core of the module**: build the page in mm — fixed-size logo top-left, header, document-code block and notes (all wrap inside the free width), legend, chart placed right under the header and pushed down only when a box (with badge) or any connector segment would touch those blocks, fit-to-page (width only when `autoH`), page height grown to the content when `autoH`, row guides while dragging, connectors with arrow heads, boxes, badges, headcount, description blocks. `font` = the set loaded for the PDF. Updates `docView` | `docLayout`, `docEdges`, `docLogo`, `logoImage`, `wrapText`, `fitLines`, `svText`, `docT`, `hcOf`, `takeAnim` / `renderDoc`, `docPdf`, tests | **view-state** (`docView`) |
| `parseSvg` | 421 | `(s: string) → SVGSVGElement\|null` | Parse as `image/svg+xml`; null when it is not a well-formed SVG | `DOMParser` / `parseLogo` | pure |
| `parseLogo` | 428 | `(code: string) → {root,ratio,url}\|null` | Pasted SVG code → parsed root (missing `xmlns` added, own width/height dropped), aspect ratio and data URL; null when unreadable or without a size | `parseSvg`, `svgUrl` / `docLogo` | pure |
| `svgUrl` | 443 | `(root: SVGSVGElement) → string` | Serialise an SVG to a `data:image/svg+xml` URL | — / `parseLogo`, `logoImage` | pure |
| `docLogo` | 445 | `(code: string) → {root,ratio,url,el?}\|null` | `parseLogo` remembering the last logo (the page is rebuilt on every keystroke) | `parseLogo` / `buildDocSvg`, `renderDPage` | pure (cache) |
| `logoImage` | 450 | `(logo, forExport, box) → SVGImageElement` | The logo as an isolated `<image>`: on screen always the same element, so typing never reloads it; for the PDF a copy made of `flattenLogo` | `sv`, `svgUrl`, `flattenLogo` / `buildDocSvg` | **DOM** (moves the element) |
| `flattenLogo` | 458 | `(src: SVGSVGElement) → SVGSVGElement` | Copy of the logo for svg2pdf, which re-reads the SVG and knows little CSS: `<style>` and `style=""` are parsed by the browser and written as attributes in the right order of precedence; scripts, event handlers, foreignObject, animations and every reference outside the file are dropped. Inner `put` | `CSSStyleSheet` / `logoImage` | pure (creates DOM) |
| `renderDoc` | 504 | `() → void` | Render the page SVG into `#docPage` at the current screen zoom; update zoom label | `buildDocSvg` / `renderDocAll`, `dSelect`, `dZoomTo`, panel inputs, drags | **DOM** |
| `renderDocAll` [PUBLIC] | 510 | `() → void` | Full module render: page + Box panel + Page panel (what `renderAll` calls when the doc module is active) | `renderDoc`, `renderDPanel`, `renderDPage` / `renderAll`, `showModule` | **DOM** |
| `dSelect` | 512 | `(id, focusInput?) → void` | Selection inside the doc module (`select()` delegates here when `MOD === 'doc'`): queues `flash` for a box already on the page or `pop` for a new one, then re-renders page + Box panel | `renderDoc`, `renderDPanel` / `select` | **state** (`sel`), **DOM** |
| `applyDZoom` | 519 | `() → void` | Apply screen zoom by resizing the page SVG to the real page size (may exceed the paper when `autoH`); update the % label | — / `renderDoc`, `dZoomTo`, `dZoomStep` | **DOM** |
| `dFitScale` | 524 | `() → number` | Scale at which the whole page (real height) fits the viewport | `docPageSize` / `clampDZoom`, `dZoomFit` | pure (reads DOM) |
| `clampDZoom` | 528 | `(z) → number` | Clamp page zoom to [0.15, 4]; a very long automatic page may go down to the fitting scale | `dFitScale` / zoom fns | pure (reads DOM) |
| `dZoomTo` [PUBLIC] | 532 | `(z) → void` | Instant page zoom (cancels a running animation) | `clampDZoom`, `applyDZoom` / `dZoomFit`, tests | **state** (`dzoom`), **DOM** |
| `dZoomFit` [PUBLIC] | 533 | `() → void` | Fit the whole page (real height) into the viewport | `dFitScale`, `dZoomTo` / `#bDZoomFit`, first open | **state**, **DOM** |
| `dAnimateZoomTo` [PUBLIC] | 539 | `(nz, ax?, ay?) → void` | Smooth page zoom around a viewport point (same eased, target-accumulating scheme as the org tab) | `clampDZoom` / wheel on `#docWrap`, zoom buttons | **state** (`dzoomAnim`) |
| `dZoomStep` | 547 | `() → void` | One animation frame: ease 30 % toward the target, keep the anchor point fixed, loop until done | `applyDZoom`, rAF / `dAnimateZoomTo` | **state**, **DOM** |
| `setRowShift` [PUBLIC] | 559 | `(id, v) → void` | Set how many extra rows a box is pushed down (≥ 0); boxes below follow | `mutate`, `renderDoc`, `renderDPanel` / ▲▼ buttons, tests | **state**, **undo**, **DOM** |
| `renderDPanel` | 564 | `() → void` | Box panel: dept/title (+ show-level toggle), multi-line person, level, headcount, annotation-key dropdown, stack toggle, ▲▼ row buttons, description, add/reorder/delete | `hcOf`, `xesc`; handlers → `mutate`, `setT`, `setHc`, `setRowShift`, `addChild`, `addSib`, `moveSib`, `delNode`, `renderDoc` / `renderDocAll`, `dSelect`, `endRowDrag`, notes editor | **DOM** |
| `docSet` | 618 | `(key, fn) → void` | Apply a page-setting change: undo snapshot (coalesced per key) + mutate + re-render page | `mutate`, `renderDoc` / Page panel inputs | **state**, **undo**, **DOM** |
| `renderDPage` | 619 | `() → void` | Page panel: paper (A4/A3/A2), orientation, auto page height, font, scheme, language of the printed labels, header, SVG logo (pasted code, `LOGO_MAX` characters), document-code fields, notes editor, show/hide toggles | `docSet`, `docLogo`, `renderDNotes`, `msg` / `renderDocAll` | **DOM** |
| `renderDNotes` | 679 | `() → void` | Notes list rows (key + text + delete) inside the Page panel | `docSet`, `mutate`, `renderDoc` / `renderDPage`, add/delete note | **DOM** |
| `startRowDrag` | 695 | `(id, e) → Drag` | Begin a vertical drag of a box between rows: remember start y, page top, natural row and the current `rowShift` (`shift0`); the drag in progress is kept in `rowDragNow` | — / doc pointerdown | **view-state** |
| `abortRowDrag` | 701 | `() → boolean` | Ctrl+Z while the mouse is held: the drag dies at once. Returns true when the box had already moved (then cancelling the drag is all undo does) | `renderDoc` / `undo` | **view-state**, **DOM** |
| `moveRowDrag` | 711 | `(d, e) → void` | Drag step: after a 6 px threshold, pointer y → target row (never above the natural row) → PREVIEW only (`docRowDrag.shift`) + redraw with row guides; the document is not touched while dragging | `rowPitch`, `renderDoc` / doc pointermove | **view-state**, **DOM** |
| `endRowDrag` | 720 | `(d) → void` | Release: exactly ONE `mutate` writes `rowShift` when the preview differs from the start (one undo step, dirty, unsaved-changes warning); dropped on the original row → nothing is written, only the guides disappear | `mutate`, `renderDoc`, `renderDPanel` / doc pointerup | **state**, **undo**, **DOM** |
| `cancelRowDrag` | 727 | `(d) → void` | pointercancel during a row drag: discard the preview and redraw; the document, history and dirty are untouched | `renderDoc` / doc pointercancel | **DOM** |
| `docPrint` [PUBLIC] | 734 | `() → void` | Set the paper size and open the print dialog | `setPrintPage` / `#bPrint` | **DOM**, print dialog |
| `netErr` | 736 | `(what: string) → Error` | Error marked `net`, so the toast can say "check your connection and try again" | — / `loadScript`, `loadPdfFont` | pure |
| `loadScript` | 739 | `(src) → Promise` | Inject a `<script>` and resolve on load; a failed one is removed | `netErr` / `loadPdfLibs` | **DOM** |
| `loadPdfLibs` | 745 | `() → Promise` | Lazy-load vendored jsPDF + svg2pdf once; a failure is not remembered, the next click tries again | `loadScript` / `docPdf` | **DOM** |
| `bufToB64` | 750 | `(buf: ArrayBuffer) → string` | Base64-encode a font file for jsPDF's virtual FS | — / `loadPdfFont` | pure |
| `loadPdfFont` | 756 | `(famName) → Promise<{file,style,buf,b64}[]>` | Fetch the 4 Liberation TTF styles for a family once (Vietnamese glyphs; metric-compatible with Arial / Times New Roman); a failure is not remembered | `fetch`, `bufToB64`, `netErr` / `docPdf` | network |
| `registerPdfFaces` | 767 | `(alias, fonts) → Promise` | Register the very font files that will be embedded with the browser under the alias used by the export SVG, BEFORE measuring: otherwise the browser measures with a narrower substitute and wrapping, shrinking and centring in the PDF are wrong. Replaces the previous set of the same alias | `FontFace` / `docPdf` | **DOM** (`document.fonts`) |
| `loadLocalFont` | 784 | `(family?: string) → Promise<font[]|null>` | Fetch the 4 styles of the selected screen font (Arial / Times New Roman) from the user's computer via the Local Font Access API (Chrome/Edge, one permission prompt, must start inside the click); null when unsupported / denied / a style is missing / the permission prompt is not answered within 20 s / a file is not TrueType (OTF/CFF, TTC). Only a hit is cached per family | `bufToB64` / `docPdf` | **I/O** (local fonts) |
| `docPdf` [PUBLIC] | 802 | `() → Promise` | Download the page as a vector PDF at the real page size: disable `#bPdf` with running dots; fonts = the real local font when `loadLocalFont` delivers it, else Liberation, registered with the browser and embedded under the same alias; unreadable local bytes → retried with Liberation; toast says which font was embedded, or that the network failed; button restored afterwards. Inner `render`, `draw` | `loadPdfLibs`, `loadLocalFont`, `loadPdfFont`, `registerPdfFaces`, `buildDocSvg`, `msg` / `#bPdf` | **DOM**, **DL** |

## `12-wiring.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `showTab` [PUBLIC] | 56 | `(which: 'org'\|'vline'\|'rules'\|'flow') → void` | Switch visible tab of the flow module (+ remember `curTab`, `<html data-tab>` for the print rules), set active button; re-render target tab | `renderVline`, `renderVPanel`, `renderRules`, `renderFlow` / 4 tab buttons | **DOM** |
| `wireCollapse` | 112 | `(btnId, bodyId, secId?, startOpen?) → void` | Generic section collapse toggle (▴/▸ + `.collapsed` class); inner `apply`. Used for result card, CIG card (starts collapsed), palette card | — / init (3 calls) | **DOM** |
| `refreshStateLabels` | 132 | `() → void` | Re-derive all state-dependent button labels (i18n-safe) | `t` / toggles, `applyStatic`, `applyTblCollapsed` | **DOM** |
| `applyTblCollapsed` | 217 | `() → void` | Apply hierarchy-table collapsed state (defaults collapsed) | `refreshStateLabels` / `#bTgl`, init | **DOM** |
| `showModule` [PUBLIC] | 230 | `(m: 'landing'\|'flow'\|'doc') → void` | Switch top-level module: landing hides the header and runs `landingEnter`; flow tabs / doc page render their target; keep `location.hash` in sync | `renderAll`, `showTab`, `renderDocAll`, `dZoomFit` / landing cards, `#bHome`, hashchange, init | **state** (`MOD`), **DOM** |
| `moduleFromHash` | 244 | `() → string` | Module named by `location.hash` (`#doc` / `#flow`), else landing | — / init, hashchange | pure |
| `landingEnter` | 251 | `() → void` | Landing shown: clear the choosing state; auto-open the intro popup once per version (`localStorage ob_seen` ≠ `APP_VER`) and once per session, else replay the halves slide-in | `openModal`, `replay` / `showModule` | **DOM** |
| `openModal` | 258 | `(mode: 'intro'\|'log'\|'about') → void` | Open the popup in one of three layouts; blur + `inert` the landing behind it; focus the box itself (no focus ring) | — / `landingEnter`, corner buttons | **DOM** |
| `closeModal` | 265 | `() → void` | Close the popup (guarded against double close), store `ob_seen = APP_VER`, lift blur/inert after the exit transition; intro mode replays the halves slide-in | `replay` / popup buttons, Esc, Enter, overlay click | **DOM**, localStorage |
| `chooseModule` | 276 | `(h: HTMLElement, m: string) → void` | Landing half clicked: expand it to full width, then `showModule(m)` after the transition (immediately under reduced motion) | `showModule` / `#bModDoc`, `#bModFlow` | **DOM** |
| `setPrintPage` | 299 | `() → void` | Before every print (button, Ctrl+P, browser menu): `@page` = the document's paper in the layout module, A4 landscape in the flow module, plus the scale of the chart / vertical tree / hierarchy table (`--pz`, `--pvz`, `--ptz`) | `docPageSize` / `docPrint`, `beforeprint` | **DOM** |

Also: pan IIFEs for the org and vertical-line canvases (drag-to-pan, wheel → `animateZoomTo`), the doc-page pointer IIFE (row drag, background pan, wheel → `dAnimateZoomTo`), the global Ctrl+Z listener (skipped inside textareas and `[data-own-undo]` filters), ~40 direct button handlers (tabs, zoom, save/open, copy, paste boxes, module cards), the popup handlers (close buttons, corner buttons, overlay click, Esc / Enter), the Copy buttons (`groupsTsv` / `fcsTsv` → `copyText`), `onbeforeunload` (warns whenever `dirty`), and the init sequence `seedRules(); version labels from APP_VER; applyStatic(); applyTblCollapsed(); showModule(moduleFromHash());`.

---

## Notes & cleanup log

The first pass of this inventory (commit `fe0ad60`) flagged the items below; all of them were cleaned up in the follow-up commit, so the tables above describe the code **after** cleanup.

| Finding | Resolution |
|---|---|
| Dead `applyZoom()` — instant-zoom API left over from before the smooth-zoom refactor; no caller inside the app | **Deleted.** Wheel and all zoom buttons go through `animateZoomTo`; `fitZoom` has its own body. |
| `copyText(t, okMsg)` — parameter `t` shadowed the i18n function `t()`, so the double-fallback path (`msg(t('msgCopyBlocked'))`) would throw instead of showing the toast | **Fixed.** Parameter renamed to `txt`; verified with a Playwright test that stubs out both `navigator.clipboard` and `execCommand`. |
| Dead i18n key `cbqlnsFull` (both locales, no call site) | **Removed** from `STR.vi` and `STR.en`. |
| Stale comments: JS table of contents said "v5" and omitted sections [1b]/[7v]/[8f]; `cbqlnsOf` mentioned the removed off-chart-BMO feature; `seedRules` claimed to seed a standard matrix; `ckPdBelow` was filed under an "off-chart BMO" comment | **Rewritten** to match current behaviour. |
| Un-i18n'd literals: `Focus:` in `#focusChip` and the `Fund Center` card header | **Keyed** as `focusLbl` / `fcH` (both wrapped in `<span data-i18n>` so `applyStatic` no longer risks clobbering sibling elements). |

### Code-review fixes (second follow-up commit)

| Finding (external review) | Resolution |
|---|---|
| Excel header row "Mã FCG" imported as a real group — `\b` after `ã` never matches in JS, so the Copy → paste round-trip of the app's own output was broken | **Fixed.** New shared `isHeaderRow()` compares the first cell with the exact header labels the Copy buttons emit (both locales) plus bare generic words; both importers use it. |
| Deleting every CIG did not survive save/reload (`cigs: []` was treated like a legacy file) | **Fixed.** `applyState` keys off the presence of the `cigs` array; defaults come from the new `defaultCigs()` (also removes the duplicated literal). |
| CIG delete and the "has its own rules" note only looked at `ruleGrids`, leaving orphan `vlineGrids` entries and a wrong note in Vertical-line mode | **Fixed.** Both families are cleared on delete; the note reads `gridFamily()`. |
| Role boxes linked to a deleted chart box survived in-session but vanished silently on reload | **Fixed.** `delNode` now prunes them immediately via `pruneNodeRoles()` (+ their cells, via the shared `scrubRole()`) and shows a toast with counts; Ctrl+Z restores everything. |
| `execCommand('copy')` returns `false` instead of throwing → false "copied" toast | **Fixed** in `copyText`. |
| Global Ctrl+Z hijacked native undo inside the paste textareas | **Fixed.** Handler ignores events whose target is a `<textarea>`. |
| `.over` highlight flickered when dragging across chips inside a cell (`dragleave` on child entry) | **Fixed.** `body.rdrag` is set during a palette drag and the CSS gives slot children `pointer-events:none` for its duration. |
| Header said version 10 while JSON wrote `v:9` and `applyState` never read `d.v` | **Fixed.** `SCHEMA_V = 10` is written by `serializeAll`; `loadJSON` warns when a file is newer. |
| Parameters named `t` in `nn`/`rnum`/`msg`/`debounce` shadowed the i18n helper (same bug class as `copyText`) | **Renamed** (`lv`, `s`, `tm`). The i18n helper keeps its name; the node field `n.t` stays for file-format stability. |
| Stale comments/hints (duplicate "TAB 3", `[8a]` branch list, "Tài chính", static fallback hints behind `STR`) | **Refreshed**; static hints now carry a comment that `applyStatic` overwrites them. |

### Second external review (third follow-up commit)

| Finding | Verdict | Resolution |
|---|---|---|
| "Legacy JSON migration silently drops rules" (`ruleGrid` present but `roleBoxes` absent) | **Not a bug** — both keys were introduced in the same commit (`db8f708`, v6); no shipped version ever wrote one without the other. v5 files carried no user-defined rules. | No change. |
| `onbeforeunload` only warned when the chart had boxes, so unsaved FCs/rules with an empty chart were lost silently | Real, minor | **Fixed** — warns on `dirty` alone. |
| FC table quadratic: every row's group `<select>` held every group (F × G options), plus `find`/`filter` inside loops | Real — measured 2.4 s render / 0.3 s per filter keystroke at 2,000 FC × 50 groups | **Fixed** — `fillGroupSelect` keeps dropdowns compact until focused; `Map` indexes in the filters and `flowBlocks`. After: 0.42 s / 11 ms at the same size; 5,000 × 300 went from 31 s to 0.97 s. |
| TSV export lets cells starting with `=`/`+`/`-`/`@` reach Excel as formulas | Real class, low risk here | **Fixed** in `q()`, the single choke point for all four copy paths. |

Remaining observation (not a defect): `debounce` has exactly one consumer (`refreshFlowResultSoon`).

### Restructure + chart-layout module (v11)

| Change | Notes |
|---|---|
| Single file → `css/app.css` + 12 `js/` section files | Pure slicing of the old sections in load order; state stays global, no behaviour change (56 existing checks pass over HTTP). |
| Playwright suites moved into `tests/` | `npm test` runs a static server + Chromium; `PW_MODULE`/`PW_CHROMIUM` point at a pre-installed Playwright. |
| Level `ĐB` above `CC`; `LMAX` replaces hard-coded `8` | Root default stays CC; old files load unchanged. |
| Headcount (`hc`) with roll-up (`hcOf`) | Editable in both modules; parents show the computed sum. |
| Schema v11: node presentation fields (`hc`, `annot`, `desc`, `dx`, `wp`) + `doc` layer | Validated on load; absent → blank/defaults, so the flow module never depends on them. |
| Landing page + `MOD` dispatch in `renderAll` / `select` / `refreshView` | One tree, two modules; the org-tree mutators are shared unchanged. |
| Chart-layout module (`11-doc.js`) | SVG page in mm; header / document-code block / notes / legend / badges / headcount / descriptions; shelf rows with drag-to-reorder + guides; fixed box height with shrinking text; two connector styles (spread / stacked group); SVG logo; auto page height; smooth zoom + pan; print via `@page`; vector PDF via jsPDF + svg2pdf with embedded Liberation fonts. |

*Every table above is generated from the current source; each row's line number is verified to start the named function.*
