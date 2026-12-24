# Function Inventory — Org Builder

> Generated from a full read of the codebase; regenerated after the module split (`public/js/*.js`) and the chart-layout module (v11). Line numbers verified by script against the source.
> Scope: all source files; `node_modules`, vendored libraries (`public/js/vendor`) and `tests/` excluded.

## Source files & roles

| File | Lines | Role |
|---|---|---|
| `public/index.html` | 468 | Markup only: header, landing, flow module (4 tabs), chart-layout module; loads `css/app.css` and the `js/` files below in order. |
| `public/css/app.css` | 617 | All styles (design tokens, both modules, print rules). |
| `public/js/01-consts.js` | 16 | Constants: box geometry, zoom limits, minimap budget, `SCHEMA_V` |
| `public/js/02-i18n.js` | 558 | i18n dictionary `STR{vi,en}`, `t/tf`, level list `LEVELS` (ĐB, CC, T1–T8) + colours, tiny utilities |
| `public/js/03-state.js` | 196 | Global state, rule/CIG seeding, presentation layer `doc`, serialization, invariants |
| `public/js/03a-history.js` | 191 | **`mutate`** and the history: undo / redo as lists of changes, unsaved flag, switching to another document |
| `public/js/04-model.js` | 263 | Org-tree model, visibility, pure layout, headcount roll-up |
| `public/js/04a-redraw.js` | 111 | Redraw only what changed: `keyed` (kept elements), `winTable` (long tables build only the rows in view), SVG and table helpers |
| `public/js/05-org-render.js` | 200 | Flow module — org tab rendering (canvas, panel, hierarchy table), `renderAll` |
| `public/js/06-export.js` | 331 | TSV/clipboard, JSON save/load (`applyState`), draw.io export |
| `public/js/06a-draft.js` | 94 | Draft of the unsaved work in IndexedDB, and the card that offers it back |
| `public/js/07-vline.js` | 211 | Flow module — vertical-line tab |
| `public/js/08-flow.js` | 564 | Flow module — FC groups, Fund Centers, paste, result table with its texts, rule-check list |
| `public/js/08a-approval.js` | 147 | **Approval engine** (pure): who signs a step and why, which rules are missing |
| `public/js/09-rules.js` | 396 | Flow module — Flow-Rules tab (palette, matrix, CIG scenarios, modes) |
| `public/js/10-zoom.js` | 108 | Org-tab zoom + minimap |
| `public/js/11-doc.js` | 886 | **Chart-layout module**: printable SVG page in mm, drag/bend interactions, print, PDF |
| `public/js/12-wiring.js` | 387 | Pan handlers, shortcuts, event wiring, landing + module switching, init |
| `public/js/vendor/*` | — | jsPDF 4.2.1 + svg2pdf 2.10.0 (MIT), loaded lazily by "Download PDF". Not inventoried. |
| `public/fonts/*.ttf` | — | Liberation Sans/Serif (SIL OFL) embedded into downloaded PDFs. |
| `public/sw.js` | 59 | Service worker: the app opens and exports PDF without a network. Runs outside the page, shares no globals. Its functions are described in the file itself |
| `public/_headers` | — | Security headers Cloudflare sends on deploy (Content-Security-Policy, nosniff, no-referrer); the test server sends the same ones. |
| `tests/*.test.mjs` | — | Node logic + fuzz suite and Playwright suites (`npm test`). Not inventoried. |

Every `js/` file is a classic script sharing one global scope (no module system) — every top-level `function` is a global; files must load in numeric order. **[PUBLIC]** marks UI entry points (wired to a DOM event / called from generated DOM) or cross-section APIs.

Conventions: types are inferred (untyped ES5-style JS). `NodeId` = string like `n1`; `Node`/`VNode` = plain objects in `nodes`/`vnodes` Maps; `Layout` = return value of `layout()`; `Doc` = the presentation layer object. Side-effect legend: **DOM**, **state** (globals), **undo** (adds a history step, through `mutate`), **LS** (localStorage), **DL** (download), **CB** (clipboard).

---

## `01-consts.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `hasOwn` | 16 | `(o: object, k: any) → boolean` | Own-property test for lookups keyed by data from a file ("constructor" is not a paper size) | — / `cleanDoc` | pure |

## `02-i18n.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `LANG` | 6 | `(IIFE) → 'vi'|'en'` | Read saved UI language from localStorage; anything but `vi` is `en` | — / module init | reads **LS** |
| `t` | 499 | `(k: string) → string` | Translate key against `STR[LANG]`, fall back to `vi`, then key itself | — / **~200 call sites** (every label in the app) | pure |
| `tf` | 500 | `(k: string, p: object) → string` | Translate + interpolate `{name}` placeholders | `t` / all parametrised messages | pure |
| `flowLabel` | 504 | `(f: FlowKey) → string` | Display label for a flow key (`Xanh`→`Green` in EN); data key unchanged | — / `flowTsv`, `resBlock`, `issueView`, `removeAssign`, `renderMatrix` | pure |
| `colLabel` | 505 | `(c: ColKey) → string` | Display label for a matrix column (`TĐ1`→`R1` in EN) | — / `applyStatic`, `renderFlowResult`, `flowTsv` | pure |
| `segLabel` | 506 | `(s: ScopeKey) → string` | Display label for scope/branch (`VH`→`Vận hành`/`Operations`) | `t` / panel, chips, result heads, badges | pure |
| `applyStatic` [PUBLIC] | 508 | `() → void` | Apply `data-i18n*` attributes, `data-col` headers, document title/lang, both language buttons (header + landing corner), state labels | `t`, `colLabel`, `refreshStateLabels` / `setLang`, init | **DOM** |
| `setLang` [PUBLIC] | 519 | `(l: 'vi'\|'en') → void` | Switch UI language, persist, re-render everything. An empty document follows it; otherwise the printed labels keep `doc.lang` (toast says so in the layout module) | `applyStatic`, `renderAll`, `msg` / `#bLang` click | **state** (`LANG`, `doc.lang` when blank), **LS**, **DOM** |
| `$` | 536 | `(id: string) → Element\|null` | `getElementById` shorthand | — / **~100 call sites** | pure (read DOM) |
| `rnum` | 537 | `(lv: LevelKey) → number` | Level string → rank index (`CC`=0 … `T8`=8; −1 unknown) | — / layout, model, panel | pure |
| `msg` | 538 | `(s: string) → void` | Toast: set text on `#msg` (fixed ink pill at the bottom), slide it up with `.show`; stays 3.5 s, longer for long texts (up to 10 s) | — / ~40 call sites | **DOM**, timer |
| `replay` | 543 | `(el, cls) → void` | Restart a CSS animation class on an element (remove class, force reflow, add again) for elements that never pass through display:none | — / `applySelDom`, `landingEnter`, `closeModal` | **DOM** |
| `debounce` | 544 | `(fn: Function, ms: number) → Function` | Standard trailing debounce | — / builds `refreshFlowResultSoon` | pure (returns closure w/ timer) |
| `upperOnBlur` | 549 | `(el: HTMLInputElement) → void` | Upper-case a field when the user leaves it. While typing only CSS shows capitals (the data is stored in capitals), because rewriting the field in the middle of an input-method composition duplicates letters | — / `renderPanel`, `renderVPanel`, `renderDPanel` | **DOM** (listener) |
| `dispName` | 550 | `(n: Node) → string` | Best display name: dept → title → person → "(empty)" | `t` / many | pure |
| `cellText` | 551 | `(n: Node) → string` | Multi-line box text incl. ★ marker, for table cells & tooltips | `t` / `buildGrid`, `nodeEl` | pure |
| `roleText` | 556 | `(n: Node\|pseudo) → string` | "title/dept ⏎ person" — approver cell text | `t` / `stepText`, `roleBoxText` | pure |

## `03-state.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `animNextBox` | 11 | `(id, cls) → void` | Queue a one-shot animation class for the element with this id at the next render (box pop/flash, chip land/flip) | — / `select`, `dSelect`, `dropRole`, `cycleScope` | **state** (`animNext`) |
| `takeAnim` | 12 | `(id) → string` | Consume the queued class if it matches this id, else empty string — so a later re-render (typing) never replays it | — / `renderCanvas`, `buildDocSvg`, `chipEl` | **state** (`animNext`) |
| `gridFamily` | 51 | `() → object` | Active grid family: `vlineGrids` if `ruleMode==='vline'` else `ruleGrids` | — / `ownCell`, `ruleCell`, `approvalState`, `editCell` | pure (reads state) |
| `gridCell` | 53 | `(grid, flow, col) → Cell\|null` | Read one cell of a rule table; never creates anything | — / `ownCell`, `ruleCell`, `resolveStep`, `diffGrid`, `dropCell` | pure |
| `ownCell` | 54 | `(cig, flow, col) → Cell\|null` | The cell a CIG changed for itself in the current mode; null = it follows Common | `gridCell`, `gridFamily` / `renderMatrix`, `removeAssign` | pure (reads state) |
| `ruleCell` | 55 | `(cig, flow, col) → Cell\|null` | The cell in force for a scenario: the own cell, else the Common one | `ownCell`, `gridCell` / `dropRole`, `cycleScope`, `removeAssign`, `editCell`, `renderMatrix`, `missingByCell` | pure (reads state) |
| `cellScopes` | 56 | `(cell) → ScopeKey[]` | Scopes that have a box, in `SCOPES` order (`self` is not a scope) | — / engine, editing, invariants | pure |
| `tidyCell` | 58 | `(cell) → Cell` | Canonical form: scopes in order, "All" alone, `self` flags only on scopes that have a box | `cellScopes` / `sameCell`, `editCell`, `scrubRole`, `applyState` | pure |
| `sameCell` | 64 | `(a, b) → boolean` | Two cells say the same thing | `tidyCell` / `editCell`, `diffGrid` | pure |
| `vser` | 66 | `(id: VNodeId) → object` | Recursively serialize a vertical-line subtree (imported nodes keep only `orgId`) | `vser` (rec.) / `serializeAll` | pure |
| `vdisp` | 72 | `(n: VNode) → {dept,title,person,star}` | Display fields of a vnode; imported ones mirror the org-chart box live | — / `renderVline`, `renderVPanel`, `patchVNodeText`, `vDel`, `stepText` | pure (reads state) |
| `defaultCigs` | 81 | `() → Cig[]` | The three default cost groups (CI-SM / CI-TE / CI-OP) used for a fresh document or a legacy file that has no `cigs` key | — / `seedRules`, `applyState` | pure |
| `seedRules` | 87 | `() → void` | Reset rules state for a fresh document: empty palette/grids, default CIGs, `flow` mode | `defaultCigs` / `applyState` (legacy files), init | **state** |
| `defaultDoc` | 100 | `() → Doc` | Default presentation layer (`page`, `orient`, `font`, `scheme`, `lang`, `header`, `logo`, `code{}`, `notes[]`, `show{}`) | — / `cleanDoc`, module init | pure |
| `cleanDoc` | 107 | `(src: any) → Doc` | Validate a `doc` object from a file field by field (table lookups through `hasOwn`); anything missing or of the wrong type falls back to the default. The logo is never truncated | `defaultDoc`, `hasOwn` / `applyState` | pure |
| `markStale` | 131 | `() → void` | Mark all four flow-module tabs as stale (data changed since they were last drawn) | — / `docChanged`, `renderAll`, `refreshView` | **state** (`staleTabs`) |
| `serializeAll` | 133 | `() → object` | Whole document → plain JSON (schema `v: SCHEMA_V` = 12, incl. `doc`) | `ser`, `vser` / `saveJSON`, `docNow`, `draftWrite` | pure (reads state) |
| `checkInvariants` [PUBLIC] | 142 | `() → string[]` | Data invariants for tests, fuzzing, the `mutate` commit gate and every undo / redo: tree reachability/parent links/level order/stack-only-with-parent, focus, unique ids per entity, every BMO / FC-group / role-box / rule-cell / grid-CIG / vertical-line reference resolves, a box imported at most once on the vertical tree, rule tables in canonical form (no empty CIG table / row / Common cell, "All" alone, `self` only on chart boxes, nothing on the fixed step) | `rnum` / `mutate`, `travel`, tests | pure (reads state) |

## `03a-history.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `docLists` | 20 | `() → {g,f,r,c}` | The four plain lists of the document by key prefix: FC groups, FCs, role boxes, CIGs | — / `docMap`, `docPatch` | pure (reads state) |
| `docMap` | 21 | `() → Map<string, string>` | The whole document as key → JSON text (one key per box, group, FC, role box, CIG, rule cell, page setting…; list in the file header). A new kind of data must be added here and in `docPatch`, or it has no undo | `docLists` / `curMap`, `mutate`, tests | pure (reads state) |
| `curMap` | 37 | `() → Map` | `docMap` as it was after the last change; reused as the "before" of the next one instead of being taken again | `docMap` / `mutate`, `isDirty`, `travel` | **state** (`docSnap`) |
| `docDiff` | 38 | `(a: Map, b: Map) → [key, before, after][]` | What differs between two maps; null = not there | — / `mutate`, `isDirty`, tests | pure |
| `docPatch` | 45 | `(ch, dir: 1\|-1) → void` | Write a list of changes into the open document: `1` takes the "after" column, `-1` the "before" one. Whatever is not in the list keeps its object | `dropCell` / `travel`, `docReset` | **state** |
| `docReset` | 72 | `(map) → void` | Rebuild the document from a map, whatever state it is in now, and keep the view | `docPatch`, `keepView` / `mutate` (rollback), `travel` (failed step) | **state** |
| `keepView` | 77 | `() → void` | The user stays where they are: `sel`, `vsel` and `curCig` are dropped only when they no longer exist | `cigById` / `docReset`, `travel` | **state** |
| `mergeChanges` | 83 | `(a, b) → ch` | Two lists of changes as one: "before" of the first, "after" of the second; what ended up as it was is left out | — / `commit` | pure |
| `mutate` [PUBLIC] | 94 | `(key: string\|null, fn: () → T, after?: () → void) → T` | **The single door for every data change — a transaction**: `fn` → `checkInvariants` → COMMIT the changes found by `docDiff` → redraw with `after` (default `renderAll`). `fn` throwing or breaking an invariant puts the document back, toasts, and rethrows; a call that changes nothing writes nothing | `curMap`, `docMap`, `docDiff`, `checkInvariants`, `commit`, `docReset`, `renderAll` / every mutator | **state**, **undo**, **DOM** |
| `commit` | 103 | `(key, ch, before: Map) → void` | Write one history step. Edits with the same key extend the last step until typing pauses for more than `TYPE_GAP` = 3 s; typing something and removing it again leaves no step. Empties the redo stack | `addStep`, `mergeChanges`, `isDirty`, `docChanged` / `mutate` | **undo**, **state** (`dirty`, `cleanMap`) |
| `addStep` | 114 | `(s) → void` | Push a step, keep the last `UNDO_MAX` = 200 | — / `commit`, `docOpened` | **undo** |
| `isDirty` | 115 | `() → boolean` | Does the document differ from the file it was saved to or opened from? | `docDiff`, `curMap` / `commit`, `travel` | pure (reads state) |
| `docChanged` | 117 | `() → void` | What must follow EVERY change of the document, wherever it comes from: hidden tabs become stale, a draft is scheduled, header buttons are updated | `markStale`, `draftSoon`, `docButtons` / `commit`, `travel`, `loadJSON`, `draftRestore` | **state**, **DOM** |
| `docButtons` | 118 | `() → void` | Undo / Redo enabled while there are steps; red dot and tooltip on Save JSON while something is not in the file | `t` / `docChanged`, `applyStatic`, `saveJSON`, init | **DOM** |
| `undo` [PUBLIC] | 123 | `() → void` | One step back | `travel` / `#bUndo`, Ctrl+Z | **state**, **DOM** |
| `redo` [PUBLIC] | 124 | `() → void` | One step forward | `travel` / `#bRedo`, Ctrl+Y, Ctrl+Shift+Z | **state**, **DOM** |
| `travel` | 125 | `(from, to, dir: 1\|-1) → void` | Shared by undo and redo. During a row drag: cancel the drag only. Otherwise apply one step, keep selection and cursor, and say in the toast where the change is when it is not on the open screen. A step that fails leaves the document as it was | `abortRowDrag`, `focusMark`, `docSwap`, `docPatch`, `keepView`, `checkInvariants`, `isDirty`, `elsewhere`, `docReset`, `docChanged`, `renderAll`, `msg` / `undo`, `redo` | **state**, **undo**, **DOM** |
| `docNow` | 143 | `() → object` | The open document with everything that belongs to it (file name, unsaved flag, draft), after writing its pending draft | `draftFlush`, `serializeAll` / `docSwap`, `loadJSON`, `draftRestore` | writes the draft |
| `docSwap` | 147 | `(d) → object` | Replace the open document by `d` and return the one that was open (undo / redo of opening a file) | `docNow`, `applyState` / `travel` | **state** |
| `docOpened` | 155 | `(prev, file, old: boolean) → void` | Another document has just been loaded. If the previous one was unsaved it becomes a history step and its older steps stay; otherwise the history starts empty | `addStep` / `loadJSON`, `draftRestore` | **undo**, **state** |
| `elsewhere` | 161 | `(ch) → string` | Names the tab (and the CIG) a step changed, only when nothing of it is on the open screen | `pageOnly`, `scenName`, `t` / `travel` | pure (reads state) |
| `pageOnly` | 172 | `(c) → boolean` | The box changed only in fields that show on the printed page | — / `elsewhere` | pure |
| `focusMark` | 178 | `() → () → void` | Remember the field being typed in (by id, by table row, or by container + position) and return a function that puts the cursor back after a redraw | — / `travel` | pure; the returned function: **DOM** (focus) |

## `04-model.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `nn` | 7 | `(dept,title,person: string, lv: LevelKey, parent: NodeId\|null, id?) → NodeId` | Create a node in `nodes` (not attached to any child list); presentation fields start blank (`hc:null, annot:'', desc:'', dx:0, wp:null`) | — / `addRoot`, `addChild`, `addSib` (`applyState` has its own `mk`) | **state** |
| `addRoot` [PUBLIC] | 15 | `() → void` | New CC root (clears focus first) | `mutate`, `nn`, `select`, `msg` / `#bRoot` | **state**, **undo**, **DOM** |
| `showNew` | 23 | `(id: NodeId) → void` | A box just added outside the focused branch would be invisible: clear the focus and say so (chart tab only) | `visibleSet`, `msg` / `addChild`, `addSib` | **state** (`focusId`) |
| `addChild` [PUBLIC] | 24 | `(pid: NodeId) → void` | New child one level below parent; un-collapses parent; toasts when the parent's typed headcount gives way to the sum of its children | `mutate`, `nn`, `showNew`, `select`, `msg` / panel `#bChild` | **state**, **undo**, **DOM** |
| `addSib` [PUBLIC] | 34 | `(id: NodeId) → void` | New sibling right after `id`, same level | `mutate`, `nn`, `showNew`, `select` / panel `#bSib` | **state**, **undo**, **DOM** |
| `subCount` | 44 | `(id: NodeId) → number` | Subtree size incl. self | rec. / `delNode`, `nodeEl` (+N badge), `nodeMark` | pure |
| `wipe` | 49 | `(id: NodeId) → void` | Recursively delete subtree from `nodes` | rec. / `delNode` | **state** |
| `delNode` [PUBLIC] | 54 | `(id: NodeId) → void` | Delete box + subtree (confirm when it has children); clears focus/BMO refs, prunes vline imports and role boxes, and tells the user in ONE toast which groups lost their BMO, which role boxes / rule cells went and who now reports to someone else on the vertical tree; leaves a fading `.gone` copy of the box on the canvas | `confirm`, `mutate`, `wipe`, `pruneVlineOrphans`, `pruneNodeRoles`, `someNames`, `vname`, `msg` / panel `#bDel` | **state**, **undo**, **DOM** |
| `someNames` | 78 | `(list: string[]) → string` | Names for a toast: up to 3 different ones, then "(+n)" | — / `delNode` | pure |
| `moveSib` [PUBLIC] | 79 | `(id: NodeId, dir: ±1) → void` | Reorder among siblings; on the printed page it swaps with the nearest sibling of the same kind (stacked / spread), so a click always has a visible effect | `mutate` / panel `◀▶` | **state**, **undo**, **DOM** |
| `setT` [PUBLIC] | 88 | `(id: NodeId, t: LevelKey) → void` | Change level; raises descendants below new level (invariant child ≥ parent) | `mutate`, `msg` / panel `#fT` change | **state**, **undo**, **DOM** |
| `toggleStar` [PUBLIC] | 102 | `(id: NodeId) → void` | Toggle ★ BMO flag | `mutate` / panel `#fStar` | **state**, **undo**, **DOM** |
| `setBranch` [PUBLIC] | 104 | `(id: NodeId, kind: ''\|'VH'\|'SM'\|'BO'\|'IT'\|'AC') → void` | Set branch mark (many boxes may share one kind) | `mutate` / panel `#fBr` change | **state**, **undo**, **DOM** |
| `hasStarBelow` | 106 | `(id: NodeId) → boolean` | Any ★ box strictly below `id`? (gates the "BMO below approves" checkbox) | rec. walk / `chipEl` | pure |
| `isAncestor` | 119 | `(a: NodeId, b: NodeId) → boolean` | Is `a` an ancestor of `b`? | — / `toggleCollapse` | pure |
| `toggleCollapse` [PUBLIC] | 124 | `(id: NodeId) → void` | Collapse/expand children; clears focus if it would hide it | `isAncestor`, `mutate`, `msg` / panel `#bClps`, node `+N` badge | **state**, **undo**, **DOM** |
| `setFocus` [PUBLIC] | 132 | `(id: NodeId) → void` | Focus a branch (auto-expands ancestors), scroll it into view | `mutate`, `scrollNodeIntoView` / panel `#bFocus` | **state**, **undo**, **DOM** |
| `clearFocus` [PUBLIC] | 140 | `() → void` | Unfocus, keep former focus box in view | `mutate`, `scrollNodeIntoView` / panel, `#bUnfocus` | **state**, **undo**, **DOM** |
| `scrollNodeIntoView` | 146 | `(id: NodeId) → void` | Center a box in the viewport (zoom-aware) | `layout`, `syncMiniView` / `setFocus`, `clearFocus` | **DOM** (scroll) |
| `select` [PUBLIC] | 158 | `(id: NodeId\|null, focusInput?: boolean) → void` | Select box. Delegates to `dSelect` in the doc module. Otherwise surgical path (patch classes + flash) if box already on canvas — avoids hover "bounce"; brand-new boxes queue a `pop` and get a full render | `applySelDom`, `renderPanel` **or** `renderAll` / node click, add*, canvas bg click | **state** (`sel`), **DOM** |
| `applySelDom` | 166 | `() → void` | Patch `.sel` on canvas nodes and minimap rects in place, then replay `.flash` on the selected node | — / `select` | **DOM** |
| `visibleSet` | 176 | `() → Set<NodeId>` | Boxes visible under focus ∩ collapse rules | rec. walks / `layout` | pure |
| `layout` | 200 | `(dim?: {bw,bh,gx,gy,pad,all}) → {vis:Set, row:Map, pos:Map, keys:[]}` | Pure layout: rows = (level, layer-k); pass1 assigns rank/layer, pass2 packs X by subtree, converts to units. `dim` overrides box size/gaps (doc module passes mm) and `all` ignores focus/collapse | inner `pass1`, `pass2`; `visibleSet`, `rnum` / `refreshView`, `scrollNodeIntoView`, `tsv`, `copyTable`, `exportDrawio`, `renderTab`, `applyTblCollapsed` | pure |
| `keyLabel` | 248 | `(kk: {r,k}) → string` | Row header label `T1` / `T1 (2)` | — / `buildGrid` | pure |
| `hcOf` | 254 | `(id: NodeId) → number` | Headcount roll-up: a leaf box is its own entered number (blank = 1); a box with children is 1 + Σ children | rec. / org panel, doc panel, `buildDocSvg` | pure |
| `setHc` [PUBLIC] | 259 | `(id: NodeId, v: string\|number) → void` | Set a leaf box's own headcount (blank clears) | `mutate`, `refreshView` / panel `#fHc`, `#dfHc` | **state**, **undo**, **DOM** |

## `04a-redraw.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `sv` | 8 | `(name, attrs?, parent?) → SVGElement` | Create an SVG element with attributes, optionally appended | — / `renderCanvas`, `renderMinimap`, print page | pure (creates el) |
| `put` | 15 | `(el, k, v) → void` | Set an attribute only when its value differs | — / renderers | **DOM** |
| `keyed` | 20 | `(host, keys, mark, make) → Map<key, {el}>` | Children of `host` kept by key. `mark(k)` = everything that decides how the element looks: same mark as last time → same element, otherwise `make(k)`. Missing keys are removed, DOM order = `keys`, foreign children are left alone, a language change rebuilds all | — / `renderCanvas`, `renderMinimap`, `buildDocSvg`, `renderFlowResult`, `winTable` | **DOM** |
| `putClass` | 37 | `(el, base, anim) → void` | Class of a kept element plus a one-shot animation class, restarted when it is already there | `put` / `renderCanvas`, `buildDocSvg` | **DOM** |
| `tableFrame` | 43 | `(host, cls, head: string[], width: (i) → string) → <table>` | Empty scrolling table with fixed columns and one header row | — / `renderTable`, `renderFlowResult` | **DOM** |
| `winTable` | 57 | `(tbodyId, {attr, cols, row}) → {set, drop, row}` | A long input table. Above `WIN_MIN` = 200 rows only the rows in view (plus `WIN_SPARE` = 16 on each side) exist, the rest are gap rows of the right height; the row holding the cursor always stays. `set(list)` shows a list, `drop(item)` removes one row, `row(id)` scrolls to a row and returns it (null when it is not listed or the table is hidden) | `keyed` / `grpWin`, `fcWin` (08-flow) | **DOM**, listeners |

## `05-org-render.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `nodeEl` | 5 | `(id: NodeId) → <div>` | One box of the canvas (level colour, ★, branch badge, texts, +N collapsed pill), without its position and state classes; wires click / double click → `select`, pill → `toggleCollapse` | `cellText`, `segLabel`, `subCount` / `renderCanvas` | pure (creates el) |
| `nodeMark` | 25 | `(id: NodeId) → string` | Everything `nodeEl` reads: while it is the same, the box keeps its element | `subCount` / `renderCanvas` | pure |
| `renderCanvas` | 29 | `(L: Layout) → void` | The canvas: one SVG path per connector and one `.node` per visible box, both kept between draws; position, `.sel` and one-shot animation classes are patched on the kept elements. Sets world size + zoom + minimap | `keyed`, `nodeMark`, `nodeEl`, `putClass`, `takeAnim`, `applyZoomView`, `renderMinimap` / `renderTab`, `refreshView` | **DOM**, **state** (`worldW/H`) |
| `renderPanel` | 67 | `() → void` | Right panel: empty hint or full edit form (3 fields, level incl. ĐB, headcount, ★, branch, actions); wires all input/button handlers | `t`, `tf`, `rnum`, `segLabel`; handlers call `mutate`, `setT`, `toggleStar`, `setBranch`, `toggleCollapse`, `setFocus`/`clearFocus`, `addChild`, `addSib`, `moveSib`, `delNode`, `refreshView` / `select`, `renderTab` | **DOM** |
| `paths` | 125 | `(vis: Set) → Node[][]` | All root→leaf visible paths (one table row each); inner `dfs` | rec. / `buildGrid` | pure |
| `buildGrid` | 137 | `(L: Layout) → {header:[], rows:[][]}` | Hierarchy table as a grid; `—` marks pass-through levels | `paths`, `keyLabel`, `cellText` / `renderTable`, `tsv` | pure |
| `renderTable` | 154 | `(L: Layout) → void` | Hierarchy table with fixed-width columns. The frame is rebuilt only when the columns change; otherwise only cells with a different text are written, so the scroll position stays. Draws nothing while the section is collapsed | `buildGrid`, `tableFrame` / `renderTab`, `refreshView`, `applyTblCollapsed` | **DOM** |
| `renderTab` | 175 | `(which: 'org'\|'vline'\|'rules'\|'flow', opened?: boolean) → void` | Draw one flow-module tab and clear its stale flag; `opened` = it has just been opened, so the result rows rise one after another | `layout`, `renderCanvas`, `renderPanel`, `renderTable`, `renderVline`, `renderVPanel`, `renderRules`, `renderFlow` / `renderAll`, `showTab` | **DOM**, **state** (`staleTabs`, `sel`) |
| `renderAll` [PUBLIC] | 188 | `() → void` | **Master re-render**: mark every tab stale, then draw only the open module / tab (the others are drawn when opened) | `markStale`, `renderDocAll`, `renderTab` / `mutate` (default), `travel`, `loadJSON`, `setLang`, init | **DOM**, **state** (`staleTabs`) |
| `refreshView` | 194 | `() → void` | Light redraw while typing in the panel: chart and hierarchy table, or the printed page. The panel holding the cursor is not touched; the other tabs become stale | `markStale`, `layout`, `renderCanvas`, `renderTable`, `renderDoc` / panel field `oninput`, `setHc` | **DOM** |

## `06-export.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `q` | 6 | `(s: any) → string` | TSV cell for Excel: quotes tabs/newlines/quotes; prefixes `'` when the cell starts with `=`, `+`, `-`, `@` so spreadsheets treat it as text (formula-injection guard). Single choke point for every copy path | — / `tsv`, `flowTsv`, `#bCopyGrp`, `#bCopyFc` | pure |
| `tsv` | 11 | `() → string` | Hierarchy table as TSV | `buildGrid`, `layout`, `q` / `copyTable` | pure |
| `copyText` | 17 | `(txt: string, okMsg: string) → void` | Clipboard write with `execCommand` fallback (a `false` return counts as failure → blocked toast); inner `ok`, `fb` | `navigator.clipboard`, `msg` / `copyTable`, `copyFlowTable`, `#bCopyGrp`, `#bCopyFc` | **CB**, **DOM** (temp textarea) |
| `copyTable` [PUBLIC] | 32 | `() → void` | Copy hierarchy TSV with hidden-count note | `layout`, `tsv`, `copyText`, `tf` / `#bCopy` | **CB** |
| `dl` | 38 | `(blob: Blob, name: string) → void` | Trigger a browser download | — / `saveJSON`, `exportDrawio` | **DL** |
| `ser` | 43 | `(id: NodeId) → object` | Recursively serialize an org subtree (presentation fields only when set) | rec. / `serializeAll` | pure |
| `saveJSON` [PUBLIC] | 62 | `() → void\|Promise` | Save the document. Chrome / Edge: save dialog (`showSaveFilePicker`, suggests the last name and folder); `dirty` is cleared only after the file is written AND nothing changed meanwhile; closing the dialog or a write error leaves it unsaved and says so. Other browsers, or when the dialog is not allowed: download. Once saved, the draft is deleted | `serializeAll`, `dl`, `draftWrite`, `docButtons`, `msg` / `#bSave` | **DL** / file, **state** (`dirty`, `docFile`) |
| `applyState` | 87 | `(d: object) → {dropped, old}  (throws)` | Validate + load a whole document; migrates legacy shapes (`vh`→`br`, `ruleGrid`→`ruleGrids['']`, missing `cigs` → `defaultCigs()`, missing `doc` → defaults; before v12: role-box `pdBelow` → `self` flags in every cell using it, full CIG copies → differences only), regenerates broken ids, prunes orphan refs, validates presentation fields (`cleanWp`). Inner: `scan`, `genId`, `cleanWp`, `mk`, `cleanGrid`, `cleanFamily`, `vmk` | `rnum`, `seedRules` (legacy), `defaultCigs`, `diffGrid`, `tidyCell` / `loadJSON`, `docSwap`, `draftRestore` | **state** (replaces all) |
| `diffGrid` | 265 | `(grid, common) → Grid` | Before v12 a CIG kept a full copy of the Common table: keep only the cells that differ; a cell the CIG had removed becomes "No such step", so results stay the same | `gridCell`, `sameCell` / `applyState` | pure |
| `loadJSON` [PUBLIC] | 273 | `(file: File) → void` | Read file → parse → `applyState` → `docOpened` → render. An unsaved document that was open stays as an undo step. A rejected file shows the reason and changes nothing; dropped references, and cells where "Others" now covers more branches (`restGains`), are counted in the toast; warns when the file's `v` is newer than `SCHEMA_V` | `docNow`, `applyState`, `docOpened`, `docChanged`, `renderAll`, `msg` / `#fileIn` change | **state**, **DOM** |
| `xesc` | 292 | `(s: any) → string` | XML-escape; drops characters XML cannot hold (control characters, lone surrogates) and writes a line break as `&#10;` | — / `exportDrawio`, `renderDPanel`, `renderDPage` | pure |
| `exportDrawio` [PUBLIC] | 297 | `() → void` | Build draw.io mxGraph XML of current view (positions, colors, custom attrs; several people = several lines) and download | `layout`, `xesc`, `dl`, `msg` / `#bDrawio` | **DL** |

## `06a-draft.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `draftStore` | 13 | `(mode, fn: (store) → IDBRequest) → Promise` | Run one request on the draft store (IndexedDB `orgbuilder` / `drafts`), opening it the first time; writes are committed at once because the page may close right after | `indexedDB` / `draftWrite`, `draftDrop`, `draftOffer` | **I/O** (IndexedDB) |
| `draftFail` | 27 | `() → void` | Drafts cannot be written: switch them off and say so once | `msg` / `draftWrite`, `draftDrop` | **state** (`draftOff`), **DOM** |
| `draftLock` | 31 | `(id) → string` | Name of the Web Lock a tab holds for its draft as long as it is open | — / `draftHold`, `draftOffer` | pure |
| `draftSoon` | 32 | `() → void` | Schedule a write, at most one per second | `draftWrite` / `docChanged` | timer |
| `draftFlush` | 33 | `() → Promise` | Write now what is scheduled: the tab is being hidden or closed, or another document is about to be opened | `draftWrite` / `docNow`, `visibilitychange`, `beforeunload` | **I/O** |
| `draftWrite` | 34 | `() → Promise` | Write the unsaved document as this tab's draft; when nothing is unsaved, delete the draft instead | `serializeAll`, `draftHold`, `draftStore`, `draftDrop`, `draftFail` / `draftSoon`, `draftFlush`, `saveJSON`, `draftRestore` | **I/O**, **state** (`draftId`) |
| `draftHold` | 42 | `(id) → void` | Hold the lock of a draft, so other tabs know somebody is working on it | `navigator.locks`, `draftLock` / `draftWrite` | lock |
| `draftDrop` | 45 | `(id) → Promise` | Delete a draft and release its lock | `draftStore`, `draftFail` / `draftWrite`, `draftOffer`, `draftRestore`, `draftDiscard` | **I/O** |
| `draftOffer` | 49 | `() → Promise` | When the app opens: drafts that no open tab holds were left behind → offer them (the 10 latest; older ones are deleted) | `draftStore`, `draftLock`, `draftDrop`, `renderDrafts` / init | **I/O**, **DOM** |
| `renderDrafts` | 59 | `() → void` | The card with one line per draft: name, size, time, Restore / Discard | `tf`, `draftWhen`, `draftRestore`, `draftDiscard` / `draftOffer`, `draftRestore`, `draftDiscard`, `applyStatic`, `#draftLater` | **DOM** |
| `draftWhen` | 73 | `(d: Date) → string` | Time of a draft in the UI language | — / `renderDrafts` | pure |
| `draftRestore` | 79 | `(d) → void` | Open a draft in this tab, still unsaved and as a new draft; the old one is deleted only after the new one has been written. Work that was open and unsaved stays as an undo step | `docNow`, `applyState`, `docOpened`, `draftWrite`, `draftDrop`, `docChanged`, `showModule`, `renderAll`, `msg` / card button | **state**, **I/O**, **DOM** |
| `draftDiscard` | 91 | `(d) → void` | Delete a draft after a confirmation | `confirm`, `draftDrop`, `renderDrafts` / card button | **I/O**, **DOM** |

## `07-vline.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `vlayout` | 5 | `() → Map<VNodeId,{x,y}>` | Depth-based tidy tree layout (leaves packed L→R, parents centered); inner `walk` | rec. / `renderVline` | pure |
| `renderVline` | 22 | `() → void` | Full rebuild of vline canvas: connectors, node divs (cyan = manual global, paper = imported w/ ★ tag), refresh import picker | `vlayout`, `vdisp`, `fillVImportPick`; wires click → `vselect` / v* mutations, `renderTab` | **DOM** |
| `vselect` [PUBLIC] | 67 | `(id: VNodeId\|null) → void` | Surgical selection on vline canvas (patch classes only) + panel | `renderVPanel` / node click, bg click, v* mutations | **state** (`vsel`), **DOM** |
| `renderVPanel` | 74 | `() → void` | Vline right panel: empty hint or 3 fields (disabled when imported) + actions; wires handlers | `vdisp`; handlers → `mutate`, `patchVNodeText`, `vAdd`, `vAddSib`, `vMove`, `vDel` / `vselect`, `renderTab` | **DOM** |
| `patchVNodeText` | 106 | `(n: VNode) → void` | Patch one vline box's text in place while typing (keeps input focus) | `vdisp` / `renderVPanel` field handlers | **DOM** |
| `vnn` | 116 | `(dept,title,person, orgId, parent) → VNodeId` | Create vnode in `vnodes` | — / `vAddRoot`, `vAdd`, `vAddSib`, `vImport` | **state** |
| `vAddRoot` [PUBLIC] | 123 | `() → void` | New manual global-person root | `mutate`, `vnn` / `#bVRoot` | **state**, **undo**, **DOM** |
| `vAdd` [PUBLIC] | 127 | `(pid) → void` | New manual child | same / vpanel `#vbChild` | **state**, **undo**, **DOM** |
| `vAddSib` [PUBLIC] | 131 | `(id) → void` | New manual sibling after `id` | same / vpanel `#vbSib` | **state**, **undo**, **DOM** |
| `vMove` [PUBLIC] | 141 | `(id, dir: ±1) → void` | Reorder among siblings | `mutate` / vpanel `◀▶` | **state**, **undo**, **DOM** |
| `vSubCount` | 148 | `(id) → number` | Subtree size | rec. / `vDel` confirm | pure |
| `vDel` [PUBLIC] | 152 | `(id) → void` | Delete vnode subtree (confirm if children); inner `rm` | `vdisp`, `mutate` / vpanel `#vbDel` | **state**, **undo**, **DOM** |
| `fillVImportPick` | 169 | `() → void` | Import dropdown = ★ boxes not yet on the tree | `starredNodes`, `dispName` / `renderVline` | **DOM** |
| `vImport` [PUBLIC] | 185 | `() → void` | Import selected ★ box as child of `vsel` (guards: valid pick + parent selected); the parent stays selected so several people can be imported under it | `msg`, `mutate`, `vnn`, `animNextBox` / `#bVImport` | **state**, **undo**, **DOM** |
| `vname` | 195 | `(v: VNode) → string` | Short name of a vertical-line node for messages: person → title → dept → "(empty)" | `vdisp`, `t` / `delNode` | pure |
| `pruneVlineOrphans` | 197 | `() → VNode[]` | Remove imported vnodes whose org box was deleted; reattach their children to the grandparent. Returns the remaining vnodes whose superior changed | — / `delNode` | **state** |

## `08-flow.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `refreshFlowResultSoon` | 9 | `() → void (debounced 150 ms)` | Debounced `renderFlowResult` for typing paths | `renderFlowResult` / row inputs, vline edits, `groupRow`, `fcRow`, `renderCigs`, `renderRolePalette` | **DOM** (delayed) |
| `starredNodes` | 11 | `() → Node[]` | All ★ boxes | — / group row, grp paste, `fillVImportPick` | pure |
| `roleById` | 16 | `(rid: string) → RoleBox\|pseudo\|null` | Resolve role-box id; `'vline'` and `'none'` return the two fixed pseudo boxes | — / `dropRole`, `chipEl` | pure |
| `roleBoxText` | 22 | `(rb) → string` | Full multi-line text of a role box (fixed / node-linked / free) | `roleText`, `t` / `stepText`, `chipTip` | pure |
| `rolePair` | 33 | `(rb) → {t, p}` | Title+person pair for chips/palette | `t` / `chipEl`, `patchRoleChips`, `renderRolePalette`, `roleBoxName` | pure |
| `roleBoxName` | 44 | `(rb) → string` | Short name (title part) | `rolePair` / palette, `deleteRole` confirm | pure |
| `stepText` | 46 | `(S, r) → string` | Text of one resolved step: approver, "—" (no such step), or what is missing | `roleText`, `roleBoxText`, `vdisp`, `t`, `tf` / `renderFlowResult`, `flowTsv`, `issueView` | pure |
| `whyText` | 61 | `(S, r) → string` | Why this approver (or why none): Common or own rule, branch and the box that carries it, scope used, delegation | `segLabel`, `cigCode`, `dispName`, `t`, `tf` / `explainCell` | pure |
| `renderFlow` | 81 | `(animate?: boolean) → void` | Draw the whole flow tab (groups, FCs, counts, result); rows and result blocks that did not change keep their elements. `animate` staggers the result rows (tab just opened) | `renderGroups`, `renderFcs`, `updateGroupCounts`, `renderFlowResult` / `renderTab` | **DOM** |
| `groupLabel` | 84 | `(g) → string` | `"CODE · Name"` label | `t` / options, result heads | pure |
| `setOptions` | 85 | `(sel, list: [value, text][], value) → void` | Fill a dropdown, only when the list differs from what is there | — / `fillGroupSelect`, `fillBmoSelect` | **DOM** |
| `fillGroupSelect` | 96 | `(sel: HTMLSelectElement, groupId: string\|null, full: boolean) → void` | Group dropdown of one FC row: compact (no group + the chosen one) by default, full list while in use — keeps the DOM at F + G options instead of F × G | `setOptions`, `groupLabel` / `fcRow` | **DOM** |
| `fillBmoSelect` | 100 | `(sel, g, full: boolean) → void` | BMO dropdown of one group row, compact in the same way; a BMO that lost its ★ is shown as such | `setOptions`, `starredNodes`, `dispName` / `groupRow` | **DOM** |
| `lazySelect` | 107 | `(sel, fill: (full: boolean) → void) → void` | Load the full list when the dropdown is clicked or reached with Tab, compact it again on blur | — / `groupRow`, `fcRow` | **DOM** (listeners) |
| `patchGroupOptionLabels` | 112 | `(g) → void` | Patch this group's label in every FC dropdown that currently holds it | `groupLabel` / group row inputs | **DOM** |
| `cellOf` | 118 | `(tr, tag) → Element` | Append a cell holding one element of this kind | — / `inputOf`, `delOf`, `groupRow`, `fcRow` | **DOM** |
| `inputOf` | 119 | `(tr, placeholder, key, obj, field, after) → <input>` | A cell to type in, bound to `obj[field]` through `mutate` | `cellOf`, `mutate` / `groupRow`, `fcRow` | **DOM** (listener) |
| `delOf` | 124 | `(tr, tip, go) → void` | The ✕ cell of a row | `cellOf` / `groupRow`, `fcRow` | **DOM** (listener) |
| `setVal` | 125 | `(input, v) → void` | Write a value only when it differs: writing the same text would move the cursor to the end | — / `_sync` of the rows | **DOM** |
| `groupRow` | 127 | `(g) → <tr>` | One group row: code/name inputs, BMO select (★ boxes), FC count, per-CIG toggle, delete. Its `_sync()` copies the data into the fields, so the row is reused after any change | `inputOf`, `cellOf`, `delOf`, `lazySelect`, `fillBmoSelect`, `setVal`; handlers → `mutate`, `patchGroupOptionLabels`, `refreshFlowResultSoon`, `renderFlowResult`, `delGroup` / `grpWin` | pure (creates el; handlers mutate) |
| `renderGroups` [PUBLIC] | 148 | `() → void` | Groups table for the filter text (`normKey` on both sides), or the empty hint; unchanged rows stay as they are | `normKey`, `grpWin.set` / `renderFlow`, `addGroup`, `delGroup`, `revealRow`, `#grpFilter` input | **DOM** |
| `revealRow` | 155 | `(kind: 'grp'\|'fc', id) → <tr>\|null` | Bring a row into view with the cursor in its first field; a filter is cleared first | `renderGroups`, `renderFcs`, `grpWin.row`, `fcWin.row` / `addGroup`, `addFc`, `gotoRow` | **DOM** |
| `gotoRow` | 162 | `(kind: 'grp'\|'fc', id) → void` | From the rule check to the row to fix: shows the input area if hidden, clears the filter, outlines the row | `revealRow`, `markHit` / rule-check chips | **DOM** |
| `markHit` | 166 | `(el) → void` | Blue outline around the place just jumped to, gone after 1.8 s | — / `gotoRow`, `gotoCell` | **DOM** |
| `addGroup` [PUBLIC] | 170 | `() → void` | Append a group and reveal its row | `mutate`, `renderGroups`, `updateGroupCounts`, `renderFlowResult`, `revealRow` / `#bAddGrp` | **state**, **undo**, **DOM** |
| `delGroup` | 174 | `(g) → void` | Delete a group and detach its FCs; the other rows stay where they are, even those that no longer match the filter | `mutate`, `grpWin.drop`, `fcWin.drop`, `renderGroups`, `updateGroupCounts`, `renderFlowResult` / row ✕ | **state**, **undo**, **DOM** |
| `updateGroupCounts` | 185 | `() → void` | Count the FCs of every group (also for rows that are not built, `fcCount`), refresh the counts on screen and the card counters | — / `renderFlow`, add / delete / paste / regroup | **state** (`fcCount`), **DOM** |
| `fcRow` | 194 | `(f) → <tr>` | One FC row: code/name inputs, group select, delete; `_sync()` as in `groupRow` | `inputOf`, `cellOf`, `delOf`, `lazySelect`, `fillGroupSelect`, `setVal`; handlers → `mutate`, `refreshFlowResultSoon`, `updateGroupCounts`, `renderFlowResult`, `delFc` / `fcWin` | pure (creates el; handlers mutate) |
| `renderFcs` [PUBLIC] | 205 | `() → void` | FC table for the filter text (FC code/name, group code/name) | `normKey`, `fcWin.set` / `renderFlow`, `addFc`, `revealRow`, `#fcFilter` input | **DOM** |
| `delFc` | 209 | `(f) → void` | Remove a Fund Center; the other rows stay where they are | `mutate`, `fcWin.drop`, `updateGroupCounts`, `renderFlowResult` / FC row ✕, tests | **state**, **undo**, **DOM** |
| `addFc` [PUBLIC] | 212 | `() → void` | Append a Fund Center and reveal its row | `mutate`, `renderFcs`, `updateGroupCounts`, `renderFlowResult`, `revealRow` / `#bAddFc` | **state**, **undo**, **DOM** |
| `isHeaderRow` | 218 | `(row: string[]\|string) → boolean` | Guess only: header when the first cell EXACTLY matches a real label (app export labels in both languages, "Mã"/"Code"/"Mã FC"/"FC code"); "FC 001", "ID", "FC", "FCG" are data. The guess is shown in the paste-box checkbox, which the user can override | `STR` / `parsePaste`, `guessHeaderBox` | pure |
| `parsePaste` | 232 | `(txt: string, header?: boolean) → string[][]` | Pure quote-aware TSV parser (Excel / app export): `""` escapes, tabs and newlines inside quotes belong to the cell, CRLF, trailing empty cells; strips the export formula guard (also after whitespace); an unclosed quote throws with its line number; `header` true/false is the user's checkbox decision, undefined = guess with `isHeaderRow` | `isHeaderRow` / `importGrpPaste`, `importPaste`, tests | pure |
| `guessHeaderBox` | 255 | `(taId, ckId) → void` | Paste box: tick the "first row is a header" checkbox from `isHeaderRow` on the first non-empty line and clear the user-touched flag | `isHeaderRow` / `#pasteTa` input, `#pasteTaGrp` input | **DOM** |
| `headerChoice` | 260 | `(ckId) → boolean\|undefined` | The user's header decision when they clicked the checkbox, else `undefined` (let `parsePaste` guess) | — / `importPaste`, `importGrpPaste` | pure (reads DOM) |
| `unguard` | 261 | `(cell: string) → string` | Inverse of the export formula guard: drop one leading apostrophe before = + - @ | — / `parsePaste` | pure |
| `normKey` | 264 | `(v) → string` | Matching key: Unicode NFC, zero-width characters removed, any whitespace (hard spaces too) collapsed, trimmed, lower-case | — / `multiIndex`, merges, filters | pure |
| `multiIndex` | 268 | `(list, keyFn) → Map<string, item[]>` | Key → ARRAY of matching items (auto-assign only when exactly one). A Map, so names like "constructor" cannot hit inherited properties | `normKey` / `mergeGroupRows`, `mergeFcRows` | pure |
| `adoptCode` | 275 | `(byCode, byName, name, code) → Group\|null` | The only group with this name that has NO code yet takes the code Excel gives for it, instead of a second group being created | `normKey` / `mergeGroupRows`, `mergeFcRows` | **state** (`fcGroups`) |
| `mergeGroupRows` | 284 | `(rows: string[][]) → {added, updated, notes[]}` | Pure state merge for pasted FCG rows: same code updates in place (`adoptCode` for a same-name group without a code); BMO matched by ★ person name only when unique; an unresolved name keeps the existing BMO on an update and leaves a new row blank (notes say which); duplicate codes reported | `multiIndex`, `adoptCode`, `starredNodes`, `tf` / `importGrpPaste`, tests | **state** (`fcGroups`, `gseq`) |
| `mergeFcRows` | 317 | `(rows: string[][]) → {added, updated, moved, groups, notes[]}` | Pure state merge for pasted FC rows (code, name, group name, optional group code). The FC code is the identity: an existing code updates its row, blank cells keep the old value. Group by code when given (an unknown code is a new group, never another group with the same name), else by name; ambiguous → old group kept and reported; the same code twice with two groups → later row wins and is reported. Inner `newGroup`, `findGroup`, `label` | `multiIndex`, `adoptCode`, `normKey`, `tf` / `importPaste`, tests | **state** (`fcs`, `fcGroups`, `gseq`, `fseq`) |
| `finishPaste` | 359 | `(taId, boxId, notesId, st, summary) → void` | After a paste: clear the textarea; with rows to review keep the box open and list them all; toast the summary | `msg`, `tf` / `importGrpPaste`, `importPaste` | **DOM** |
| `importGrpPaste` [PUBLIC] | 366 | `(txt: string) → void` | DOM shell for pasting FCG rows: `parsePaste(txt, headerChoice('pasteHdrGrp'))` → `mutate(mergeGroupRows)` → `finishPaste` (review list stays in the box) | `msg`, `mutate`, `tf` / `#bPasteGrpGo` | **state**, **undo**, **DOM** |
| `importPaste` [PUBLIC] | 373 | `(txt: string) → void` | DOM shell for pasting FC rows: `parsePaste(txt, headerChoice('pasteHdr'))` → `mutate(mergeFcRows)` → `finishPaste` | same pattern as above / `#bPasteGo` | **state**, **undo**, **DOM** |
| `groupsTsv` | 382 | `() → string` | TSV of the FC-group table (code, name, BMO person) for the Copy button | `q`, `nodes`, `dispName` / `#bCopyGrp`, tests | pure (reads state) |
| `fcsTsv` | 390 | `() → string` | TSV of the FC table incl. a 4th FCG-code column, so copy → paste round-trips by code | `q` / `#bCopyFc`, tests | pure (reads state) |
| `flowBlocks` | 403 | `(S) → {g, cig, head}[]` | Blocks of the result: per group (default) or per FC, one per CIG when the group splits by CIG. The head states BMO, branch, FCs and which CIGs have rules of their own | `scenariosOf`, `bmoOf`, `branchOf`, `groupLabel`, `segLabel`, `cigCode` / `renderFlowResult`, `flowTsv` | pure |
| `resModeText` | 434 | `() → string` | "Resolved by: Flow / Vertical line", shown above the result, on paper and in the copied table | `t` / `renderFlowResult`, `flowTsv` | pure (reads state) |
| `renderFlowResult` | 437 | `(animate?: boolean) → void` | Result table (group or FC view): `flowBlocks` filtered by `#resFilter`, at most `RES_ROW_CAP` rows, cells via `resolveRow` + `stepText` (red `.miss` = approver missing, `.dash` = no such step), unassigned-FC row, rule check; `<thead>` + one `<tbody>` per block (repeating header and unsplit blocks when printed). A block whose texts did not change keeps its element, and the scroll position stays; first 30 rows get a staggered `.rise` when `animate` | `approvalState`, `renderCheck`, `flowBlocks`, `resolveRow`, `stepText`, `tableFrame`, `keyed`, `resBlock`, `resTail`, `resModeText`, `normKey`, `colLabel` / **~18 callers** | **DOM** |
| `resBlock` | 473 | `(b) → <tbody>` | One block (group, or group × CIG, or FC) of the result table | `flowLabel` / `renderFlowResult` | pure (creates el) |
| `resTail` | 485 | `(lines: [id, text][], cols) → <tbody>` | Last lines of the result: rows left out by the cap, FCs without a group | — / `renderFlowResult` | pure (creates el) |
| `explainCell` | 496 | `(e: MouseEvent) → void` | Hovering a result cell: fills its tooltip with `whyText`, only when asked and again after every redraw: the same approver may now come from another rule | `resolveRow`, `whyText` / `#flowResult` mouseover | **DOM** |
| `flowTsv` | 503 | `() → string` | Whole result table as TSV (same labels as UI; the first header cell also says which rule mode was used) | `flowBlocks`, `resolveRow`, `stepText`, `resModeText`, `flowLabel`, `colLabel`, `q` / `copyFlowTable` | pure |
| `copyFlowTable` [PUBLIC] | 513 | `() → void` | Copy result TSV; the toast says how many places still lack an approver | `flowTsv`, `ruleIssues`, `copyText`, `tf` / `#bCopyFlow` | **CB** |
| `checkList` | 521 | `(S) → Issue[]` | `ruleIssues`, plus the one-time note for a file saved before v12 (`restGains`) | `ruleIssues`, `restGains` / `renderCheck` | pure (reads state) |
| `renderCheck` | 525 | `(S) → void` | The rule-check button (colour, count) and, when open, the list above the table | `checkList`, `issueView`, `checkRow` / `renderFlowResult`, `#bCheck` | **DOM** |
| `issueView` | 539 | `(S, issue) → {text, chips[], act?}` | One issue as text, chips that jump to rows / cells, and an optional action button | `tf`, `stepText`, `gotoRow`, `gotoCell` / `renderCheck` | pure (creates handlers) |
| `checkRow` | 555 | `(view, bad) → <div>` | DOM of one line of the list (at most `CHECK_CHIPS` chips, then "+n") | — / `renderCheck` | pure (creates el) |

## `08a-approval.js`

Pure: reads only the `S` it is given, builds no text and no DOM. `Step` = `{ st, by?, fixed?, src?, scope?, br?, via?, self?, vline?, blank?, have? }`, described above `resolveStep`.

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `approvalState` | 6 | `() → S` | Pointers to the current data plus caches, for ONE pass (one drawing, one copy); never kept across a data change | `gridFamily` / `renderFlowResult`, `flowTsv`, `copyFlowTable`, `renderMatrix`, `loadJSON` | pure (reads state) |
| `bmoOf` | 10 | `(S, g) → Node\|null` | The group's BMO box | — / engine, `flowBlocks` | pure |
| `branchOf` | 12 | `(S, n) → {br, via}` | Branch of a BMO: the nearest ancestor (or itself) that carries a branch flag; none → `REST` | — / `resolveStep`, `flowBlocks`, `missingByCell` | pure (cache in S) |
| `isUnder` | 20 | `(S, n, topId) → boolean` | n sits somewhere below topId | — / `resolveStep` | pure |
| `superiorOf` | 24 | `(S, orgId) → VNodeId\|null` | Superior of a box on the vertical-line tree | — / `resolveStep` | pure (cache in S) |
| `resolveStep` | 37 | `(S, g, flow, col, cig) → Step` | **Core**: who signs this step and why. Fixed step → own cell of the CIG, else Common → "All" → the BMO's branch → "Others" → missing | `bmoOf`, `branchOf`, `superiorOf`, `isUnder`, `cellScopes` / `resolveRow` | pure |
| `resolveRow` | 62 | `(S, g, flow, cig) → Step[]` | All steps of a flow, computed once per group × CIG × flow and shared by every FC of the group | `resolveStep` / result table, TSV, tooltip, `eachFlowRow` | pure (cache in S) |
| `scenariosOf` | 67 | `(S, g) → string[]` | CIG ids a group is split into, or `['']` | — / `flowBlocks`, `eachFlowRow` | pure |
| `eachFlowRow` | 68 | `(S, fn) → void` | Visit every row of the result (group view) | `scenariosOf`, `resolveRow` / `ruleIssues`, `restGains` | pure |
| `putOnce` | 71 | `(list, x) → void` | Push when not there yet | — / `ruleIssues`, `restGains` | mutates its argument |
| `signerKey` | 73 | `(S, by) → string` | "Same person" key: the person's name when there is one, else the box | `normKey` / `ruleIssues` | pure |
| `ruleIssues` | 81 | `(S) → Issue[]` | Everything worth a look, grouped by the place to fix; `bad` = an approver is missing or the flow cannot be computed | `eachFlowRow`, `signerKey`, `multiIndex` / `checkList`, `copyFlowTable` | pure |
| `missingByCell` | 123 | `(S, cig) → {"flow\|col": ScopeKey[]}` | For the matrix: branches that have FC groups but no approver in the cell | `ruleCell`, `branchOf` / `renderMatrix` | pure |
| `restGains` | 136 | `(S) → Issue[]` | Cells where "Others" now approves for a branch that got "—" before v12 | `eachFlowRow` / `loadJSON`, `checkList` | pure |

## `09-rules.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `usageCount` | 4 | `(rid) → number` | Count the cells using a role box: Common plus the own cells of CIGs, in both modes | `eachCell` / `cardTop`, `deleteRole` | pure |
| `eachCell` | 9 | `(fn) → void` | Visit every stored rule cell of both modes; `fn` may delete the cell | — / `usageCount`, `scrubRole` | pure |
| `dropCell` | 14 | `(fam, key, flow, col) → void` | Delete a stored cell and the row / table it leaves empty | `gridCell` / `editCell`, `followCommon`, `scrubRole` | **state** (inside `mutate`) |
| `editCell` | 24 | `(flow, col, fn) → void` | **The only way a rule cell changes.** `fn` edits a copy of the cell in force; in a CIG only this cell splits off; a result equal to Common goes back to following it; emptied while Common has an approver → "No such step" | `ruleCell`, `tidyCell`, `sameCell`, `dropCell` / `dropRole`, `cycleScope`, `removeAssign`, `setSelfPd` | **state** (inside `mutate`) |
| `cigCode` | 33 | `(id) → string` | Code of a CIG for labels | `cigById` / labels, toasts | pure |
| `ownCount` | 34 | `(cig) → number` | How many cells a CIG changed in the current mode | `gridFamily` / `scenLabel`, `renderCigToggle`, `followCommonAll` | pure (reads state) |
| `dropRole` [PUBLIC] | 38 | `(flow, col, rid) → void` | Drop a role box into a cell: empty / "all" cell or vertical-line mode → `{ALL: rid}` (toast names who was replaced); cell with branch scopes → first free scope, refused with a toast when all six are taken; queues the `land` animation on the placed chip | `roleById`, `ruleCell`, `mutate`, `editCell`, `msg` / cell `ondrop` | **state**, **undo**, **DOM** |
| `chipKey` | 57 | `(flow, col, scope) → string` | Animation id of the chip in a matrix cell (`chip:<flow>:<col>:<scope>`) for `animNextBox` / `takeAnim` | — / `dropRole`, `cycleScope`, `chipEl` | pure |
| `cycleScope` [PUBLIC] | 60 | `(flow, col, scope) → void` | Move a chip to the next FREE scope (ALL → VH → SM → BO → IT → AC → REST). ALL is reachable only when the chip is alone in the cell, so another branch's approver is never removed; a full cell refuses with a toast; the "BMO below approves" tick moves along; queues the `flip` animation | `ruleCell`, `mutate`, `editCell`, `msg` / chip scope tag click | **state**, **undo**, **DOM** |
| `removeAssign` [PUBLIC] | 75 | `(flow, col, scope) → void` | Remove one scope assignment from a cell (ignored when it does not exist); in a CIG, removing the last approver of an inherited cell means "No such step" for that CIG, said in a toast | `ruleCell`, `mutate`, `editCell`, `msg` / chip ✕ | **state**, **undo**, **DOM** |
| `setSelfPd` [PUBLIC] | 83 | `(flow, col, scope, on) → void` | Tick "BMO below approves" on one chip of one cell | `mutate`, `editCell` / chip checkbox | **state**, **undo**, **DOM** |
| `followCommon` [PUBLIC] | 86 | `(flow, col) → void` | ↺: one cell of the selected CIG follows Common again | `mutate`, `dropCell` / ↺ on the cell | **state**, **undo**, **DOM** |
| `followCommonAll` [PUBLIC] | 87 | `() → void` | Every own cell of the selected CIG (current mode) follows Common again; the toast says how many | `ownCount`, `mutate`, `msg` / `#bFollowAll` | **state**, **undo**, **DOM** |
| `addFreeRole` [PUBLIC] | 93 | `() → void` | New empty custom role box, focus its input | `mutate` / `#bAddFreeRole` | **state**, **undo**, **DOM** |
| `addNodeRole` [PUBLIC] | 98 | `() → void` | Add chart-linked role box from picker (dupe-guarded) | `msg`, `mutate` / `#bAddNodeRole` | **state**, **undo**, **DOM** |
| `deleteRole` [PUBLIC] | 106 | `(rb) → void` | Delete role box (+confirm if used) and scrub it from every grid in both families | `usageCount`, `roleBoxName`, `mutate`, `scrubRole`, renders / palette ✕ | **state**, **undo**, **DOM** |
| `scrubRole` | 116 | `(rid: string) → number` | Remove a role box from every rule cell in both modes / all scenarios; an emptied Common cell disappears, an emptied own cell stays as `{}` so it shows as missing instead of silently following Common; returns the count | `eachCell`, `tidyCell`, `dropCell` / `deleteRole`, `pruneNodeRoles` | **state** |
| `pruneNodeRoles` | 130 | `() → {boxes:number, cells:number}` | Drop node-linked role boxes whose chart box no longer exists, plus their cells — keeps in-session state identical to what `applyState` would load back | `scrubRole` / `delNode` | **state** |
| `patchRoleChips` | 140 | `(rb) → void` | Patch all matrix chips for a box while typing (keeps input focus) | `rolePair` / palette input handlers | **DOM** |
| `chipTip` | 152 | `(rb, inherited) → string` | Tooltip of a chip: full text of the box, plus "follows Common" when it does | `roleBoxText` / `chipEl`, `patchRoleChips` | pure |
| `chipEl` | 153 | `(flow, col, scope, cell, inherited) → <div>` | Chip DOM for a cell assignment (scope label that cycles, ✕ remove, title/person lines, "BMO below approves" tick for chart boxes with a ★ below, one-shot `takeAnim` class); faded when a CIG shows an inherited cell | `roleById`, `rolePair`, `segLabel`, `chipTip`, `hasStarBelow`; wires `cycleScope`, `removeAssign`, `setSelfPd` / `renderMatrix` | pure (creates el) |
| `cigById` | 188 | `(id) → Cig\|null` | Lookup CIG | — / toggle, `setCurCig` | pure |
| `setCurCig` [PUBLIC] | 189 | `(id: string) → void` | Choose which scenario the matrix shows. View-state only: opening a CIG changes nothing in the document | `cigById`, `renderRules` / toggle buttons | **view-state**, **DOM** |
| `setRuleMode` [PUBLIC] | 193 | `(m: 'flow'\|'vline') → void` | Switch resolve-by mode | `mutate` / `#modeFlow`, `#modeVline` | **state**, **undo**, **DOM** |
| `renderModeToggle` | 197 | `() → void` | Patch mode buttons' active state + note | `t` / `renderRules` | **DOM** |
| `renderCigToggle` | 207 | `(rebuild?: boolean) → void` | Scenario buttons; rebuilds only when CIG list changed, otherwise patches labels/active in place (prevents pressed-button "bounce"); note and "Follow Common everywhere" depend on `ownCount` | `scenLabel`, `ownCount`, `setCurCig` (wire), `tf` / `renderRules`, `renderCigs` input | **DOM** |
| `scenName` | 233 | `(id) → string` | "Common" or the code of the CIG | `cigCode`, `t` / `scenLabel`, `elsewhere` | pure |
| `scenLabel` | 234 | `(id) → string` | "Common", or "CI-SM · 2" when the CIG has 2 own cells | `scenName`, `ownCount` / `renderCigToggle` | pure |
| `renderCigs` | 235 | `() → void` | CIG table (code/name inputs + delete) with handlers; delete drops the CIG's grid from **both** families | handlers → `mutate`, `renderCigToggle`, `refreshFlowResultSoon`, delete → renders / `renderRules` | **DOM** |
| `delCig` | 257 | `(c) → void` | Remove a CIG and its private rule grids in both modes; resets `curCig` if needed | `mutate` / CIG row ✕, tests | **state**, **DOM** |
| `addCig` [PUBLIC] | 264 | `() → void` | Append CIG, focus its code input | `mutate`, `renderCigToggle(true)` / `#bAddCig` | **state**, **undo**, **DOM** |
| `renderRules` | 270 | `() → void` | Redraw the whole tab: mode / CIG toggles, CIG table, matrix, palette, picker | `renderModeToggle`, `renderCigToggle`, `renderCigs`, `renderMatrix`, `renderRolePalette`, `fillRolePick` / `renderTab`, `setCurCig` | **DOM** |
| `gotoCell` | 272 | `(cig, flow, col) → void` | From the rule check to the cell to fix: right scenario, scrolled into view, outlined | `showTab`, `markHit` / rule-check buttons | **view-state**, **DOM** |
| `renderMatrix` | 279 | `() → void` | 5 flow rows × 6 steps: locked BMO cells, chips, drop targets; own cells of a CIG in yellow with ↺; notes "Missing: …" and "changed by CI-…" | `approvalState`, `missingByCell`, `ruleCell`, `ownCell`, `chipEl`, `dropRole` (wire) / `renderRules` | **DOM** |
| `cardTop` | 328 | `(rid, name, tag) → <div>` | First row of a palette card: drag handle, name, kind and number of cells using it | `usageCount` / `fixedCard`, `renderRolePalette` | pure (creates el) |
| `fixedCard` | 338 | `(rid, cls, name, hint) → <div>` | Card of a fixed box that cannot be deleted | `cardTop` / `renderRolePalette` | pure (creates el) |
| `renderRolePalette` | 345 | `() → void` | Palette: fixed cards ("Vertical line of BMO" in vertical-line mode, "No such step" in both), then user boxes (drag, usage tag, delete, editable fields) | `fixedCard`, `cardTop`, `roleBoxName`, `rolePair`; wires drag + `deleteRole` + `patchRoleChips` | **DOM** |
| `fillRolePick` | 382 | `() → void` | "From chart" picker: all org boxes sorted by name | `dispName` / `renderRules` | **DOM** |

## `10-zoom.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `applyZoomView` | 5 | `() → void` | Apply current zoom: sizer = world×zoom, canvas `scale()`, % label | — / `renderCanvas`, `fitZoom`, `zoomStep` | **DOM** |
| `fitScale` | 11 | `() → number` | Scale at which the whole chart fits the viewport | — / `clampZoom`, `fitZoom` | pure (reads DOM) |
| `clampZoom` | 13 | `(z) → number` | Clamp to [0.2, 2]; a chart that does not fit at 20 % may go down to the fitting scale | `fitScale` / zoom fns | pure (reads DOM) |
| `fitZoom` [PUBLIC] | 14 | `() → void` | Fit whole chart in viewport (instant; cancels pending animation) | `fitScale`, `clampZoom`, `applyZoomView`, `syncMiniView` / `#bZoomFit` | **state**, **DOM** |
| `animateZoomTo` [PUBLIC] | 26 | `(nz, ax?, ay?) → void` | Set animation target (anchor-preserving); starts rAF loop if idle | `clampZoom` / wheel handler, `#bZoomIn/Out/Reset` | **state** (`zoomAnim`) |
| `zoomStep` | 36 | `() → void` | One animation frame: ease 30% toward target, keep anchor, loop until <0.0015 | `applyZoomView`, `syncMiniView`, rAF / `animateZoomTo` | **state**, **DOM** |
| `renderMinimap` | 53 | `(L: Layout) → void` | The minimap sizes itself to the chart aspect within a 200×150 budget; one kept rect per visible node | `keyed`, `sv`, `put`, `miniSel`, `syncMiniView` / `renderCanvas` | **DOM**, **state** (`miniScale`) |
| `miniSel` | 70 | `(rect, on: boolean) → void` | Outline of the selected box on the minimap | `put` / `renderMinimap`, `applySelDom` | **DOM** |
| `syncMiniView` | 72 | `() → void` | Position viewport rectangle; auto-hide minimap when whole chart fits | — / scroll listener, zoom fns, `scrollNodeIntoView`, minimap drag | **DOM** |

Also: an IIFE wiring pointer-capture drag on the minimap (click/drag → centre viewport).

## `11-doc.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `rowShiftOf` | 28 | `(id) → number` | Row shift used by the layout: the drag PREVIEW (`docRowDrag.shift`) for the box being dragged, else the persisted `rowShift` | — / `docLayout` | pure |
| `docPageSize` | 30 | `() → {w,h}` | Page size in mm from `doc.page` + `doc.orient` | — / doc renderer, zoom, print, PDF | pure |
| `docColors` | 34 | `() → object` | Level → fill colour for the active scheme (`TCOLOR` pastel or `TCOLOR_CLASSIC`) | — / `buildDocSvg` | pure |
| `docFont` | 35 | `() → {css,pdf,local?}` | Font entry for `doc.font` (CSS stack for screen, alias used inside the exported SVG / PDF, local family to ask for) | — / `buildDocSvg`, `docPdf` | pure |
| `docT` | 37 | `(k: string) → string` | Text PRINTED on the page (document-code block, legend, notes heading) in the language of the document (`doc.lang`), not of the viewer | — / `docLevelName`, `drawHead` | pure |
| `docLevelName` | 38 | `(L: LevelKey) → string` | Legend label: ĐB/CC translated, T1… as is | `docT` / `drawHead` | pure |
| `rowPitch` | 39 | `() → number` | Row pitch in mm = fixed box height + row gap | — / layout, drag | pure |
| `textW` | 43 | `(str, size, weight, style, fam) → number` | Measure text width in mm with a canvas 2D context | — / `wrapText`, `drawHead`, `drawBox`, `svText` | pure (cached ctx) |
| `wrapText` | 49 | `(str, maxW, size, weight, style, fam) → string[]` | Word-wrap (breaking over-long words by character), keeping user line breaks | `textW` / `fitLines`, `boxContent`, `drawHead`, `descLines` | pure |
| `fitLines` | 70 | `(str, maxW, size, minSize, maxLines, weight, style, fam) → {lines,size}` | Wrap; if more than `maxLines` shrink the font step-wise down to `minSize`; at the minimum keep wrapping (extra lines) — text is never truncated | `wrapText` / `boxContent`, `drawHead` | pure |
| `boxContent` | 81 | `(n: Node, fam, W) → {dept,title,person,contentH,scale}` | Text blocks of one box inside the fixed height: dept ≤2 lines then shrink; title (+ level unless `hideLv`) 1 line then shrink; person = every entered line wrapped; if the total still overflows, all three blocks shrink together until they fit — the box never grows | `fitLines`, `wrapText` / `drawBox` | pure |
| `svText` | 99 | `(parent, x, y, str, o) → SVGTextElement` | SVG `<text>` with size/weight/style/anchor; underline drawn as a real `<line>` (svg2pdf ignores `text-decoration`) | `sv`, `textW` / `drawHead`, `drawBox`, `drawDesc`, `buildDocSvg` | pure (creates el) |
| `docLayout` | 116 | `() → {pos,rowBase,maxRow}` | Shelf layout, independent of the texts: every box has the same height and sits on an integer row (child = parent + 1; stacked siblings on consecutive rows; `rowShift` pushes a box and everything below it down). Columns from a memoised tidy tree: spread children side by side, `stack` children in one column (leftmost when spread siblings exist, hanging under the parent otherwise); the spine of a stacked column stands left of the WHOLE column (`pos.spineX`). Inner `assignRows`, `measure`, `place` | — / `buildDocSvg` | pure |
| `docEdges` | 166 | `(id, pos) → {pts,arrow}[]` | Connectors of one parent: straight drop for a single centred child, else a vertical from the parent down to a bus placed just above the topmost child row (so pushed-down rows never drag the bus through the header blocks) + drops; stacked column fed by a vertical spine (from the bus, or from the parent's left edge when it has no spread children) with an arrowed stub into each box | — / `buildDocSvg`, tests | pure |
| `newPage` | 204 | `() → {svg, bg, head, chart, lines, arrows, boxes, descs, wraps}` | An empty page with its layers, bottom to top: paper, header blocks, connectors, arrow heads, boxes, descriptions | `sv` / `buildDocSvg` | pure (creates el) |
| `drawHead` | 212 | `(P, fam, COL, logo, forExport) → {g, top, bottom, blocks}` | Everything above the chart: logo (8 mm, top left), title (wraps, then shrinks), document-code block, notes, level legend. `blocks` = the areas the chart has to avoid | `textW`, `fitLines`, `wrapText`, `svText`, `sv`, `logoImage`, `docT`, `docLevelName` / `buildDocSvg` | pure (creates el) |
| `drawBox` | 283 | `(id, x, y, hc: string, fam, COL) → <g>` | One box: level colour, the three texts centred, note badge, headcount. A new field read here must join the box mark in `buildDocSvg` | `boxContent`, `svText`, `sv`, `textW` / `buildDocSvg` | pure (creates el) |
| `arrowPath` | 308 | `(pts) → string` | Arrow head at the end of a connector as a filled path (svg2pdf prints no markers) | — / `buildDocSvg` | pure |
| `descLines` | 314 | `(text, fam) → {s, head}[]` | Wrapped lines of a description; a line starting with `#` is a heading | `wrapText` / `buildDocSvg` | pure |
| `drawDesc` | 322 | `(id, x, y, height, lines, fam) → <g>` | One description block | `sv`, `svText` / `buildDocSvg` | pure (creates el) |
| `buildDocSvg` | 333 | `(forExport: boolean, font?) → SVGSVGElement` | **Core of the module**: the page in mm. The chart starts right under the title and is pushed down only when a box (with badge) or a connector segment would touch the header blocks; fit-to-page (width only when `autoH`), page height grown to the content when `autoH`, row guides while dragging. On screen the same page is kept and only what differs is redrawn (`keyed`; a moved box only changes its `transform`); for the PDF everything is built new, with `font` = the set loaded for it. Updates `docView` | `newPage`, `drawHead`, `docLayout`, `docEdges`, `drawBox`, `arrowPath`, `descLines`, `drawDesc`, `docLogo`, `keyed`, `put`, `putClass`, `hcOf`, `takeAnim` / `renderDoc`, `docPdf`, tests | **view-state** (`docView`, `_page`), **DOM** |
| `parseSvg` | 453 | `(s: string) → SVGSVGElement\|null` | Parse as `image/svg+xml`; null when it is not a well-formed SVG | `DOMParser` / `parseLogo` | pure |
| `parseLogo` | 460 | `(code: string) → {root,ratio,url}\|null` | Pasted SVG code → parsed root (missing `xmlns` added, own width/height dropped), aspect ratio and data URL; null when unreadable or without a size | `parseSvg`, `svgUrl` / `docLogo` | pure |
| `svgUrl` | 475 | `(root: SVGSVGElement) → string` | Serialise an SVG to a `data:image/svg+xml` URL | — / `parseLogo`, `logoImage` | pure |
| `docLogo` | 477 | `(code: string) → {root,ratio,url,el?}\|null` | `parseLogo` remembering the last logo (the page is rebuilt on every keystroke) | `parseLogo` / `buildDocSvg`, `renderDPage` | pure (cache) |
| `logoImage` | 482 | `(logo, forExport, box) → SVGImageElement` | The logo as an isolated `<image>`: on screen always the same element, so typing never reloads it; for the PDF a copy made of `flattenLogo` | `sv`, `svgUrl`, `flattenLogo` / `drawHead` | **DOM** (moves the element) |
| `flattenLogo` | 490 | `(src: SVGSVGElement) → SVGSVGElement` | Copy of the logo for svg2pdf, which re-reads the SVG and knows little CSS: `<style>` and `style=""` are parsed by the browser and written as attributes in the right order of precedence; scripts, event handlers, foreignObject, animations and every reference outside the file are dropped. Inner `put` | `CSSStyleSheet` / `logoImage` | pure (creates DOM) |
| `renderDoc` | 536 | `() → void` | Draw the page into `#docPage` at the current screen zoom (the SVG element stays the same between draws); update zoom label and the print warning | `buildDocSvg`, `applyDZoom`, `renderDocNote` / `renderDocAll`, `dSelect`, panel inputs, drags, `refreshView`, `setRowShift`, `renderDPanel`, `docSet`, `renderDPage`, `renderDNotes`, `abortRowDrag` | **DOM** |
| `printedPt` | 546 | `() → number` | Real size on paper, in points, of the text in the boxes (base size × shrink-to-fit scale) | — / `docIssue` | pure (reads `docView`) |
| `docIssue` | 548 | `() → {tag, note}\|null` | Will the page print badly? Text below `MIN_PRINT_PT` (with advice that fits the page: larger paper, landscape, stacking, automatic height) or a chart cut off by the page | `printedPt`, `t`, `tf` / `renderDocNote`, `docPrint`, `docNoteTail` | pure |
| `renderDocNote` | 556 | `() → void` | Show or hide the warning on the toolbar and in the Page panel | `docIssue` / `renderDoc`, `renderDPage` | **DOM** |
| `docNoteTail` | 561 | `() → string` | The warning again, for the toast after a PDF download | `docIssue` / `docPdf` | pure |
| `renderDocAll` [PUBLIC] | 562 | `() → void` | Full module render: page + Box panel + Page panel (what `renderAll` calls when the doc module is active) | `renderDoc`, `renderDPanel`, `renderDPage` / `renderAll`, `showModule` | **DOM** |
| `dSelect` | 564 | `(id, focusInput?) → void` | Selection inside the doc module (`select()` delegates here when `MOD === 'doc'`): queues `flash` for a box already on the page or `pop` for a new one, then re-renders page + Box panel | `renderDoc`, `renderDPanel` / `select` | **state** (`sel`), **DOM** |
| `applyDZoom` | 571 | `() → void` | Apply screen zoom by resizing the page SVG (nothing is redrawn; may exceed the paper when `autoH`); update the % label | — / `renderDoc`, `dZoomTo`, `dZoomStep` | **DOM** |
| `dFitScale` | 576 | `() → number` | Scale at which the whole page (real height) fits the viewport | `docPageSize` / `clampDZoom`, `dZoomFit` | pure (reads DOM) |
| `clampDZoom` | 580 | `(z) → number` | Clamp page zoom to [0.15, 4]; a very long automatic page may go down to the fitting scale | `dFitScale` / zoom fns | pure (reads DOM) |
| `dZoomTo` [PUBLIC] | 584 | `(z) → void` | Instant page zoom (cancels a running animation) | `clampDZoom`, `applyDZoom` / `dZoomFit`, tests | **state** (`dzoom`), **DOM** |
| `dZoomFit` [PUBLIC] | 585 | `() → void` | Fit the whole page (real height) into the viewport | `dFitScale`, `dZoomTo` / `#bDZoomFit`, first open | **state**, **DOM** |
| `dAnimateZoomTo` [PUBLIC] | 591 | `(nz, ax?, ay?) → void` | Smooth page zoom around a viewport point (same eased, target-accumulating scheme as the org tab) | `clampDZoom` / wheel on `#docWrap`, zoom buttons | **state** (`dzoomAnim`) |
| `dZoomStep` | 599 | `() → void` | One animation frame: ease 30 % toward the target, keep the anchor point fixed, loop until done | `applyDZoom`, rAF / `dAnimateZoomTo` | **state**, **DOM** |
| `setRowShift` [PUBLIC] | 611 | `(id, v) → void` | Set how many extra rows a box is pushed down (≥ 0); boxes below follow | `mutate`, `renderDoc`, `renderDPanel` / ▲▼ buttons, tests | **state**, **undo**, **DOM** |
| `renderDPanel` | 616 | `() → void` | Box panel: dept/title (+ show-level toggle), multi-line person, level, headcount, annotation-key dropdown, stack toggle, ▲▼ row buttons, description, add/reorder/delete | `hcOf`, `xesc`; handlers → `mutate`, `setT`, `setHc`, `setRowShift`, `addChild`, `addSib`, `moveSib`, `delNode`, `renderDoc` / `renderDocAll`, `dSelect`, `endRowDrag`, notes editor | **DOM** |
| `docSet` | 670 | `(key, fn) → void` | Apply a page-setting change: one undo step per field typed in + re-render page | `mutate`, `renderDoc` / Page panel inputs | **state**, **undo**, **DOM** |
| `renderDPage` | 671 | `() → void` | Page panel: paper (A4/A3/A2), orientation, auto page height, font, scheme, language of the printed labels, header, SVG logo (pasted code, `LOGO_MAX` characters), document-code fields, notes editor, show/hide toggles | `docSet`, `docLogo`, `renderDNotes`, `msg` / `renderDocAll` | **DOM** |
| `renderDNotes` | 732 | `() → void` | Notes list rows (key + text + delete) inside the Page panel | `docSet`, `mutate`, `renderDoc` / `renderDPage`, add/delete note | **DOM** |
| `startRowDrag` | 748 | `(id, e) → Drag` | Begin a vertical drag of a box between rows: remember start y, page top, natural row and the current `rowShift` (`shift0`); the drag in progress is kept in `rowDragNow` | — / doc pointerdown | **view-state** |
| `abortRowDrag` | 754 | `() → boolean` | Ctrl+Z while the mouse is held: the drag dies at once. Returns true when the box had already moved (then cancelling the drag is all undo does) | `renderDoc` / `travel` | **view-state**, **DOM** |
| `moveRowDrag` | 764 | `(d, e) → void` | Drag step: after a 6 px threshold, pointer y → target row (never above the natural row) → PREVIEW only (`docRowDrag.shift`) + redraw with row guides; the document is not touched while dragging | `rowPitch`, `renderDoc` / doc pointermove | **view-state**, **DOM** |
| `endRowDrag` | 773 | `(d) → void` | Release: exactly ONE `mutate` writes `rowShift` when the preview differs from the start (one undo step, dirty, unsaved-changes warning); dropped on the original row → nothing is written, only the guides disappear | `mutate`, `renderDoc`, `renderDPanel` / doc pointerup | **state**, **undo**, **DOM** |
| `cancelRowDrag` | 780 | `(d) → void` | pointercancel during a row drag: discard the preview and redraw; the document, history and dirty are untouched | `renderDoc` / doc pointercancel | **DOM** |
| `docPrint` [PUBLIC] | 787 | `() → void` | Set the paper size and open the print dialog; afterwards repeat the print warning, if any | `docIssue`, `setPrintPage`, `msg` / `#bPrint` | **DOM**, print dialog |
| `netErr` | 793 | `(what: string) → Error` | Error marked `net`, so the toast can say "check your connection and try again" | — / `loadScript`, `loadPdfFont` | pure |
| `loadScript` | 796 | `(src) → Promise` | Inject a `<script>` and resolve on load; a failed one is removed | `netErr` / `loadPdfLibs` | **DOM** |
| `loadPdfLibs` | 802 | `() → Promise` | Lazy-load vendored jsPDF + svg2pdf once; a failure is not remembered, the next click tries again | `loadScript` / `docPdf` | **DOM** |
| `bufToB64` | 807 | `(buf: ArrayBuffer) → string` | Base64-encode a font file for jsPDF's virtual FS | — / `loadPdfFont` | pure |
| `loadPdfFont` | 813 | `(famName) → Promise<{file,style,buf,b64}[]>` | Fetch the 4 Liberation TTF styles for a family once (Vietnamese glyphs; metric-compatible with Arial / Times New Roman); a failure is not remembered | `fetch`, `bufToB64`, `netErr` / `docPdf` | network |
| `registerPdfFaces` | 824 | `(alias, fonts) → Promise` | Register the very font files that will be embedded with the browser under the alias used by the export SVG, BEFORE measuring: otherwise the browser measures with a narrower substitute and wrapping, shrinking and centring in the PDF are wrong. Replaces the previous set of the same alias | `FontFace` / `docPdf` | **DOM** (`document.fonts`) |
| `loadLocalFont` | 841 | `(family?: string) → Promise<font[]|null>` | Fetch the 4 styles of the selected screen font (Arial / Times New Roman) from the user's computer via the Local Font Access API (Chrome/Edge, one permission prompt, must start inside the click); null when unsupported / denied / a style is missing / the permission prompt is not answered within 20 s / a file is not TrueType (OTF/CFF, TTC). Only a hit is cached per family | `bufToB64` / `docPdf` | **I/O** (local fonts) |
| `docPdf` [PUBLIC] | 859 | `() → Promise` | Download the page as a vector PDF at the real page size: disable `#bPdf` with running dots; fonts = the real local font when `loadLocalFont` delivers it, else Liberation, registered with the browser and embedded under the same alias; unreadable local bytes → retried with Liberation; toast says which font was embedded, or that the network failed; button restored afterwards. Inner `render`, `draw` | `loadPdfLibs`, `loadLocalFont`, `loadPdfFont`, `registerPdfFaces`, `buildDocSvg`, `msg` / `#bPdf` | **DOM**, **DL** |

## `12-wiring.js`

| Function | Line | Signature | Purpose | Calls / Called by | Side effects |
|---|---|---|---|---|---|
| `showTab` [PUBLIC] | 56 | `(which: 'org'\|'vline'\|'rules'\|'flow') → void` | Switch visible tab of the flow module (+ remember `curTab`, `<html data-tab>` for the print rules), set active button; draw the tab if something changed since it was last drawn | `renderTab` (when the tab is stale) / 4 tab buttons, `showModule`, `gotoCell` | **DOM** |
| `wireCollapse` | 112 | `(btnId, bodyId, secId?, startOpen?) → void` | Generic section collapse toggle (▴/▸ + `.collapsed` class); inner `apply`. Used for result card, CIG card (starts collapsed), palette card | — / init (3 calls) | **DOM** |
| `refreshStateLabels` | 132 | `() → void` | Re-derive all state-dependent button labels (i18n-safe) | `t` / toggles, `applyStatic`, `applyTblCollapsed` | **DOM** |
| `applyTblCollapsed` | 227 | `() → void` | Apply hierarchy-table collapsed state (defaults collapsed); draws the table when it is opened | `renderTable`, `refreshStateLabels` / `#bTgl`, init | **DOM** |
| `showModule` [PUBLIC] | 241 | `(m: 'landing'\|'flow'\|'doc') → void` | Switch top-level module: landing hides the header and runs `landingEnter`; flow tabs / doc page render their target; keep `location.hash` in sync | `showTab`, `renderDocAll`, `dZoomFit` / landing cards, `#bHome`, hashchange, init | **state** (`MOD`), **DOM** |
| `moduleFromHash` | 255 | `() → string` | Module named by `location.hash` (`#doc` / `#flow`), else landing | — / init, hashchange | pure |
| `landingEnter` | 262 | `() → void` | Landing shown: clear the choosing state; auto-open the intro popup once per version (`localStorage ob_seen` ≠ `APP_VER`) and once per session, else replay the halves slide-in | `openModal`, `replay` / `showModule` | **DOM** |
| `openModal` | 269 | `(mode: 'intro'\|'log'\|'about') → void` | Open the popup in one of three layouts; blur + `inert` the landing behind it; focus the box itself (no focus ring) | — / `landingEnter`, corner buttons | **DOM** |
| `closeModal` | 276 | `() → void` | Close the popup (guarded against double close), store `ob_seen = APP_VER`, lift blur/inert after the exit transition; intro mode replays the halves slide-in | `replay` / popup buttons, Esc, Enter, overlay click | **DOM**, localStorage |
| `chooseModule` | 287 | `(h: HTMLElement, m: string) → void` | Landing half clicked: expand it to full width, then `showModule(m)` after the transition (immediately under reduced motion) | `showModule` / `#bModDoc`, `#bModFlow` | **DOM** |
| `setPrintPage` | 310 | `() → void` | Before every print (button, Ctrl+P, browser menu): `@page` = the document's paper in the layout module, A4 landscape in the flow module, plus the scale of the chart / vertical tree / hierarchy table (`--pz`, `--pvz`, `--ptz`) | `docPageSize` / `docPrint`, `beforeprint` | **DOM** |

Also: pan IIFEs for the org and vertical-line canvases (drag-to-pan, wheel → `animateZoomTo`), the doc-page pointer IIFE (row drag, background pan, wheel → `dAnimateZoomTo`), the global Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z listener (skipped inside `[data-own-undo]`: paste boxes and filters), ~40 direct button handlers (tabs, zoom, save/open, copy, paste boxes, module cards), the popup handlers (close buttons, corner buttons, overlay click, Esc / Enter), the Copy buttons (`groupsTsv` / `fcsTsv` → `copyText`), `onbeforeunload` (writes the draft, warns whenever `dirty`), `visibilitychange` (writes the draft), and the init sequence `seedRules(); version labels from APP_VER; applyStatic(); applyTblCollapsed(); docButtons(); showModule(moduleFromHash()); draftOffer();`, then on `load` the registration of `sw.js` (it is asked to compare its stored copy with the server on every visit).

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
