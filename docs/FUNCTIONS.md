# Function reference — Org Builder

> One table per module. Names, lines, signatures and callers are read from the source by a script; the purposes are written by hand. How the parts fit together and why: [ARCHITECTURE.md](ARCHITECTURE.md).
> Not covered: `tests/`, the vendored libraries in `public/js/vendor`.

## Files

| File | Lines | Functions (exported) | Role |
|---|---|---|---|
| `public/index.html` | 505 | — | Markup only: header, landing, the four tabs, the chart-layout module. Loads `css/app.css`, `js/boot.js`, `js/main.js`, and preloads the modules |
| `public/css/app.css` | 622 | — | All styles (design tokens, both modules, print rules) |
| `public/js/boot.js` | 37 | — | Plain script, runs even when modules cannot: says why the app did not start, and reopens the page when `sw.js` asks for it |
| `public/js/core/approval.js` | 166 | 14 (9) | **Approval engine**: who signs a step and why, which rules are missing |
| `public/js/core/check.js` | 65 | 1 (1) | Data invariants, checked after every change |
| `public/js/core/doc.js` | 89 | 16 (15) | **The open document** (`W` to write, `D` to read) and small reads on it |
| `public/js/core/drawio.js` | 44 | 2 (2) | Chart → `.drawio` |
| `public/js/core/excel.js` | 70 | 6 (5) | Text to and from Excel: writing a cell, reading a pasted table, matching keys |
| `public/js/core/file.js` | 274 | 8 (3) | Document ↔ JSON file: writing, checking, upgrading older files |
| `public/js/core/flow.js` | 118 | 9 (8) | FC groups and Fund Centers: commands, and merging pasted lists |
| `public/js/core/history.js` | 97 | 7 (6) | The document as key → JSON text: what changed, and putting it back |
| `public/js/core/org.js` | 237 | 23 (19) | The org tree: reading it, positions of the boxes on the chart tab, commands that change it |
| `public/js/core/page.js` | 132 | 8 (8) | The printed page: paper size, place of every box and connector, in mm |
| `public/js/core/rules.js` | 114 | 21 (17) | Role boxes, rule cells of Common and of each CIG, and the commands that change them |
| `public/js/core/schema.js` | 51 | 1 (1) | Constants of the data: levels, flows, steps, branches, scopes, paper sizes, level colours, `SCHEMA_V` |
| `public/js/core/vline.js` | 79 | 11 (10) | The vertical-line tree (who a BMO reports to), in the same way |
| `public/js/platform/browser.js` | 31 | 5 (5) | Download, clipboard, save dialog, loading a script |
| `public/js/platform/draftdb.js` | 35 | 5 (5) | Draft store in IndexedDB, and the locks that say which draft is open in a tab |
| `public/js/platform/fonts.js` | 83 | 5 (4) | Fonts of the printed page: measuring in mm, loading the files to embed |
| `public/js/platform/lang.js` | 11 | 3 (3) | The language of the interface, and looking up a text |
| `public/js/platform/pdf.js` | 21 | 2 (2) | SVG → PDF (jsPDF + svg2pdf) |
| `public/js/platform/strings.js` | 494 | — | The two dictionaries `STR.vi` and `STR.en` |
| `public/js/app/drafts.js` | 52 | 7 (6) | Keeping a draft of unsaved work |
| `public/js/app/files.js` | 96 | 9 (8) | Save, open, restore a draft, copy, export |
| `public/js/app/flow.js` | 61 | 11 (9) | What the user can do on FC groups and Fund Centers |
| `public/js/app/org.js` | 76 | 14 (13) | What the user can do on the org tree (chart tab and printed page) |
| `public/js/app/page.js` | 26 | 5 (5) | Page settings, notes on the page, language |
| `public/js/app/ports.js` | 16 | 1 (1) | **`port`**: what only the screen or the browser can do. `main.js` plugs in the real functions, tests plug in recorders |
| `public/js/app/rules.js` | 87 | 16 (16) | What the user can do on the rule tables |
| `public/js/app/state.js` | 41 | 4 (4) | What the screen may read: `D` (document, read-only), `V` (where the user is), `session` (what belongs to the open document: file name, unsaved flag, draft) |
| `public/js/app/store.js` | 116 | 16 (9) | **`mutate`**, the single door for data changes; Undo / Redo; replacing the whole document |
| `public/js/app/text.js` | 240 | 29 (27) | Data → text for the reader: labels, names, tables, explanations, error messages |
| `public/js/app/vline.js` | 31 | 8 (7) | What the user can do on the vertical-line tree |
| `public/js/ui/dom.js` | 99 | 12 (12) | Shared tools: `$`, `keyed` (kept elements), SVG and table helpers, toast |
| `public/js/ui/draftcard.js` | 42 | 4 (2) | The card that offers drafts left behind |
| `public/js/ui/flow.js` | 200 | 21 (6) | Approval Flow tab, input: FC groups, Fund Centers, pasting from Excel |
| `public/js/ui/labels.js` | 36 | 4 (3) | Texts of the fixed parts of the page and of the header buttons |
| `public/js/ui/landing.js` | 66 | 6 (2) | Landing page and its popup |
| `public/js/ui/logo.js` | 103 | 6 (2) | The SVG logo pasted by the user: shown as an isolated image, flattened for the PDF |
| `public/js/ui/nav.js` | 62 | 9 (9) | Switching module and tab, and redrawing. Every screen registers itself here |
| `public/js/ui/org.js` | 264 | 13 (2) | Chart tab: canvas, panel, hierarchy table |
| `public/js/ui/page.js` | 104 | 13 (7) | The page on the screen: drawing, zoom, print warning |
| `public/js/ui/pagedrag.js` | 92 | 6 (2) | Mouse on the page: select, drag a box to another row, pan |
| `public/js/ui/pagedraw.js` | 347 | 15 (2) | Draws the printed page as SVG in mm |
| `public/js/ui/pagepanel.js` | 162 | 8 (5) | Chart Layout module: box panel and page panel |
| `public/js/ui/print.js` | 59 | 4 (3) | Printing and the PDF download |
| `public/js/ui/result.js` | 161 | 8 (2) | Approval Flow tab, output: result table, explanation of each cell, rule check |
| `public/js/ui/rules.js` | 271 | 14 (2) | Flow Rules tab: matrix, role boxes, CIGs, mode switch |
| `public/js/ui/shell.js` | 57 | 3 (1) | Shared by all modules: header buttons, shortcuts, what happens before the page closes |
| `public/js/ui/vline.js` | 154 | 8 (1) | Vertical Line tab |
| `public/js/ui/wintable.js` | 74 | 1 (1) | Long tables that build only the rows in view |
| `public/js/ui/zoom.js` | 152 | 12 (8) | Chart tab: zoom and minimap |
| `public/js/main.js` | 46 | — | Entry point: plugs `port`, starts every screen, opens the right module |
| `public/sw.js` | 68 | — | Service worker: the app opens and exports PDF without a network. Runs outside the page; its functions are described in the file |
| `public/_headers` | — | — | Security headers Cloudflare sends on deploy (Content-Security-Policy, nosniff, no-referrer); the test server sends the same ones |
| `public/js/vendor/*` | — | — | jsPDF 4.2.1 + svg2pdf 2.10.0 (MIT), loaded by the first PDF download |
| `public/fonts/*.ttf` | — | — | Liberation Sans / Serif (SIL OFL), embedded into the PDF |
| `types.d.ts` | 148 | — | Shapes of the data, for the type check only; the browser never loads it |

**Reading the tables.** *Local* = not exported, used only inside its own file. Type names (`OrgNode`, `Cell`, `Layout`…) are those of `types.d.ts`; `Frozen<T>` = read-only all the way down; `After` = what to redraw afterwards, the whole open screen when left out. *Used by* is what the source itself says.
Side effects: **doc** writes the open document (allowed in `core/` only) · **undo** a change made through `mutate`, with its history step · **view** what is selected, open or hidden, and other state that is not saved · **DOM** · **LS** localStorage · **I/O** IndexedDB or files · **DL** download · **CB** clipboard.

---

## `core/`: the data and what is computed from it

No screen, no browser, no text for the reader. Runs in Node as it is. Only this layer may write the document (`W`).

### `core/approval.js`

Approval engine: who signs a step and why, which rules are missing.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `approvalState` | 8 | `(): ApprovalState` | Pointers to the current data plus caches, for ONE pass (one drawing, one copy); never kept across a data change | `loadJSON`, `copyFlowTable`, `flowTsv`, `renderFlowResult`, `issueView`, `initResult`, `renderMatrix` | pure (reads the document) |
| `bmoOf` | 13 | `(S: ApprovalState, g: Frozen<FcGroup> \| null): Frozen<OrgNode> \| null` | The group's BMO box | `resolveStep`, `ruleIssues`, `missingByCell`, `flowBlocks` | pure |
| `branchOf` | 16 | `(S: ApprovalState, n: Frozen<OrgNode>): BranchHit` | Branch of a BMO: the nearest ancestor (or itself) that carries a branch flag; none → `REST` | `resolveStep`, `missingByCell`, `flowBlocks` | pure (cache in S) |
| `isUnder` *local* | 25 | `(S: ApprovalState, n: Frozen<OrgNode>, topId: string): boolean` | n sits somewhere below topId | `resolveStep` | pure |
| `superiorOf` *local* | 30 | `(S: ApprovalState, orgId: string): string` | Superior of a box on the vertical-line tree | `resolveStep` | pure (cache in S) |
| `resolveStep` | 44 | `(S: ApprovalState, g: Frozen<FcGroup> \| null, flow: Flow, col: Step, cig: string): StepResult` | **Core**: who signs this step and why. Fixed step → own cell of the CIG, else Common → "All" → the BMO's branch → "Others" → missing | `resolveRow` | pure |
| `resolveRow` | 70 | `(S: ApprovalState, g: Frozen<FcGroup> \| null, flow: Flow, cig: string): StepResult[]` | All steps of a flow, computed once per group × CIG × flow and shared by every FC of the group | `eachFlowRow`, `flowTsv`, `renderFlowResult`, `explainCell` | pure (cache in S) |
| `scenariosOf` | 76 | `(S: ApprovalState, g: Frozen<FcGroup> \| null): string[]` | CIG ids a group is split into, or `['']` | `eachFlowRow`, `flowBlocks` | pure |
| `eachFlowRow` *local* | 78 | `(S: ApprovalState, fn: (g: Frozen<FcGroup>, cig: string, flow: Flow, row: StepResult[]) => void): void` | Visit every row of the result (group view) | `ruleIssues`, `restGains` | pure |
| `putOnce` *local* | 82 | `<T>(list: T[], x: T): void` | Push when not there yet | `ruleIssues`, `restGains` | mutates its argument |
| `signerKey` *local* | 85 | `(S: ApprovalState, by: Signer): string` | "Same person" key: the person's name when there is one, else the box | `ruleIssues` | pure |
| `ruleIssues` | 94 | `(S: ApprovalState): RuleIssue[]` | Everything worth a look, grouped by the place to fix; `bad` = an approver is missing or the flow cannot be computed | `copyFlowTable`, `checkList` | pure |
| `missingByCell` | 140 | `(S: ApprovalState, cig: string): Record<string, Scope[]>` | For the matrix: branches that have FC groups but no approver in the cell | `renderMatrix` | pure |
| `restGains` | 155 | `(S: ApprovalState): RuleIssue[]` | Cells where "Others" now approves for a branch that got "—" before v12 | `loadJSON`, `checkList` | pure |

### `core/check.js`

Data invariants, checked after every change.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `checkInvariants` | 8 | `(): string[]` | Data invariants for tests, fuzzing, the `mutate` commit gate and every undo / redo: tree reachability/parent links/level order/stack-only-with-parent, focus, unique ids per entity, every BMO / FC-group / role-box / rule-cell / grid-CIG / vertical-line reference resolves, a box imported at most once on the vertical tree, rule tables in canonical form (no empty CIG table / row / Common cell, "All" alone, `self` only on chart boxes, nothing on the fixed step) | `mutate`, `travel` | pure (reads the document) |

### `core/doc.js`

The open document (`W` to write, `D` to read) and small reads on it.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `emptyDoc` | 15 | `(lang: Lang): Doc` | A blank document: no boxes, no rules, the three default CIGs, default page settings | `W`, `readDoc`, `main.js` | pure |
| `setDoc` | 21 | `(x: Doc): void` | Replace the whole open document, after `readDoc` has accepted it | `applyState`, `main.js` | **doc** |
| `newId` | 23 | `(kind: keyof Doc['next']): string` | Next id of a kind (`n12`, `g3`…); the counters are part of the document | `newGroup`, `newFc`, `nn`, `newRole`, `newCig`, `vnn` | **doc** |
| `defaultCigs` *local* | 25 | `(): { id: string, code: string, name: string }[]` | The three default cost groups (CI-SM / CI-TE / CI-OP), for a new document and for an old file that has no `cigs` | `emptyDoc` | pure |
| `defaultDoc` | 32 | `(lang: Lang): PageSetup` | Default page settings (`page`, `orient`, `autoH`, `font`, `scheme`, `lang`, `header`, `logo`, `code{}`, `notes[]`, `show{}`) | `emptyDoc`, `cleanDoc` | pure |
| `cigById` | 41 | `(id: string): Frozen<Cig> \| null` | Lookup CIG | `setCurCig`, `keepView`, `cigCode` | pure |
| `roleById` | 43 | `(rid: string): Frozen<RoleBox> \| FixedBox \| null` | Resolve role-box id; `'vline'` and `'none'` return the two fixed pseudo boxes | `dropRole`, `deleteRole`, `chipEl` | pure |
| `starredNodes` | 49 | `(): Frozen<OrgNode>[]` | All ★ boxes in the order of the chart, so the pick lists keep their order after Undo or a reload | `mergeGroupRows`, `fillBmoSelect`, `fillVImportPick` | pure |
| `vdisp` | 56 | `(n: Frozen<VNode>): { dept: string, title: string, person: string, star: boolean }` | Display fields of a person on the vertical-line tree; someone imported from the chart mirrors their box live | `vname`, `stepText`, `vBoxName`, `vtext`, `renderVline`, `renderVPanel` | pure |
| `gridFamily` | 69 | `(): Frozen<GridFamily>` | Rule tables of the mode in use: `vlineGrids` in vertical-line mode, else `ruleGrids` | `approvalState`, `ownCell`, `ruleCell`, `ownCount` | pure |
| `gridCell` | 72 | `(grid: Frozen<Grid> \| undefined, flow: string, col: string): Frozen<Cell> \| null` | Read one cell of a rule table; never creates anything | `resolveStep`, `ownCell`, `ruleCell`, `diffGrid`, `dropCell`, `editCell` | pure |
| `ownCell` | 74 | `(cig: string, flow: Flow, col: Step): Frozen<Cell> \| null` | The cell a CIG changed for itself in the current mode; null = it follows Common | `ruleCell`, `removeAssign`, `renderMatrix` | pure (reads the document) |
| `ruleCell` | 76 | `(cig: string, flow: Flow, col: Step): Frozen<Cell> \| null` | The cell in force for a scenario: the own cell, else the Common one | `missingByCell`, `editCell`, `dropRole`, `cycleScope`, `removeAssign`, `renderMatrix` | pure (reads the document) |
| `cellScopes` | 78 | `(cell: Frozen<Cell> \| null): Scope[]` | Scopes that have a box, in `SCOPES` order (`self` is not a scope) | `resolveStep`, `missingByCell`, `checkInvariants`, `tidyCell`, `readDoc`, `usageCount`, `editCell` and 4 more | pure |
| `tidyCell` | 81 | `(cell: Frozen<Cell> \| null): Cell` | Canonical form: scopes in order, "All" alone, `self` flags only on scopes that have a box | `sameCell`, `readDoc`, `diffGrid`, `editCell`, `scrubRole` | pure |
| `sameCell` | 89 | `(a: Frozen<Cell> \| null, b: Frozen<Cell> \| null): boolean` | Two cells say the same thing | `diffGrid`, `editCell` | pure |

### `core/drawio.js`

Chart → `.drawio`.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `xesc` | 8 | `(s: any): string` | XML-escape; drops characters XML cannot hold (control characters, lone surrogates) and writes a line break as `&#10;` | `drawioXml`, `renderDPanel`, `renderDPage` | pure |
| `drawioXml` | 15 | `(L: ChartLayout): string` | The visible chart as draw.io mxGraph XML: positions, colours, the data of each box as attributes, one line per person | `exportDrawio` | pure |

### `core/excel.js`

Text to and from Excel: writing a cell, reading a pasted table, matching keys.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `q` | 8 | `(s: any): string` | TSV cell for Excel: quotes tabs/newlines/quotes; prefixes `'` when the cell starts with `=`, `+`, `-`, `@` so spreadsheets treat it as text (formula-injection guard). Single choke point for every copy path | `tsv`, `groupsTsv`, `fcsTsv`, `flowTsv` | pure |
| `unguard` *local* | 16 | `(c: string): string` | Inverse of the export formula guard: drop one leading apostrophe before = + - @ | `parsePaste` | pure |
| `isHeaderRow` | 21 | `(row: string \| string[]): boolean` | Guess only: header when the first cell EXACTLY matches a real label (the labels the Copy buttons write in both languages, "Mã", "Code", "Mã FC", "FC code"); "FC 001", "ID", "FC", "FCG" are data. The checkbox next to the paste box shows the guess and overrides it | `parsePaste`, `wirePaste` | pure |
| `parsePaste` | 32 | `(txt: string, header?: boolean): string[][]` | Pure quote-aware TSV parser (Excel / app export): `""` escapes, tabs and newlines inside quotes belong to the cell, CRLF, trailing empty cells; strips the export formula guard (also after whitespace); an unclosed quote throws with its line number; `header` true/false is the user's checkbox decision, undefined = guess with `isHeaderRow` | `paste` | pure |
| `normKey` | 61 | `(v: any): string` | Matching key: Unicode NFC, zero-width characters removed, any whitespace (hard spaces too) collapsed, trimmed, lower-case | `signerKey`, `multiIndex`, `adoptCode`, `mergeGroupRows`, `mergeFcRows`, `renderGroups`, `renderFcs` and 1 more | pure |
| `multiIndex` | 66 | `<T>(list: readonly T[], keyFn: (x: T) => any): Map<string, T[]>` | Key → ARRAY of matching items (auto-assign only when exactly one). A Map, so names like "constructor" cannot hit inherited properties | `ruleIssues`, `mergeGroupRows`, `mergeFcRows` | pure |

### `core/file.js`

Document ↔ JSON file: writing, checking, upgrading older files.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `ser` *local* | 13 | `(id: string): object` | Recursively serialize an org subtree (presentation fields only when set) | `serializeAll` | pure |
| `vser` *local* | 30 | `(id: string): object` | Recursively serialize a vertical-line subtree (imported nodes keep only `orgId`) | `serializeAll` | pure |
| `serializeAll` | 35 | `(): object` | Whole document as plain JSON (schema `v: SCHEMA_V` = 12) | `draftWrite`, `saveJSON`, `docNow` | pure |
| `hasOwn` *local* | 44 | `(o: object, k: PropertyKey): boolean` | Own-property test for lookups keyed by data from a file ("constructor" is not a paper size) | `cleanDoc` | pure |
| `list` *local* | 46 | `(v: any): any[]` | The value when it is an array, else `[]`: a file may hold anything | `readDoc` | pure |
| `cleanDoc` | 49 | `(src: any, lang: Lang): PageSetup` | Validate the page settings of a file field by field (table lookups through `hasOwn`); anything missing or of the wrong type falls back to the default. The logo is never truncated | `readDoc` | pure |
| `readDoc` | 73 | `(d: any, lang: Lang): { doc: Doc, dropped: string[], old: boolean }` | **The only validator.** JSON of a file, a draft or a history step as a complete document, or a `DataError` naming what is wrong and where. Upgrades older shapes (`vh` → `br`, a single `ruleGrid`, no `cigs`, no `doc`; before v12: `pdBelow` ticks → `self` flags, full CIG copies → differences only), gives missing ids a new one, refuses duplicate ones, raises children below their parent's level, drops broken references and lists them in `dropped`. Never touches the open document. Inner `idIn`, `mk`, `cleanGrid`, `cleanFamily`, `vmk` | `applyState` | pure |
| `diffGrid` *local* | 267 | `(grid: Grid, common: Grid): Grid` | Before v12 a CIG kept a full copy of the Common table: keep only the cells that differ; a cell the CIG had removed becomes "No such step", so results stay the same | `readDoc` | pure |

### `core/flow.js`

FC groups and Fund Centers: commands, and merging pasted lists.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `newGroup` | 7 | `(code?: string, name?: string, cbqlns?: string \| null): FcGroup` | Append a group and return it | `mergeGroupRows`, `mergeFcRows`, `addGroup` | **doc** |
| `newFc` | 13 | `(code?: string, name?: string, groupId?: string \| null): Fc` | Append a Fund Center and return it | `mergeFcRows`, `addFc` | **doc** |
| `setGroup` | 19 | `<K extends keyof FcGroup>(id: string, field: K, v: FcGroup[K]): void` | Write one field of a group | `editGroup` | **doc** |
| `setFc` | 21 | `<K extends keyof Fc>(id: string, field: K, v: Fc[K]): void` | Write one field of a Fund Center | `editFc` | **doc** |
| `removeGroup` | 23 | `(id: string): void` | Remove a group; its Fund Centers stay, without a group | `delGroup` | **doc** |
| `removeFc` | 28 | `(id: string): void` | Remove a Fund Center | `delFc` | **doc** |
| `adoptCode` *local* | 36 | `(byCode: Map<string, FcGroup[]>, byName: Map<string, FcGroup[]>, name: string, code: string): FcGroup` | The only group with this name that has NO code yet takes the code Excel gives for it, instead of a second group being created | `mergeGroupRows`, `mergeFcRows` | **doc** |
| `mergeGroupRows` | 46 | `(rows: string[][]): { added: number, updated: number, notes: PasteNote[] }` | Merge pasted FCG rows: same code updates in place (`adoptCode` for a same-name group without a code); BMO matched by ★ person name only when unique; an unresolved name keeps the current BMO on an update and leaves a new row blank. What needs a second look comes back as data in `notes` (texts: `noteText`) | `importGrpPaste` | **doc** |
| `mergeFcRows` | 78 | `(rows: string[][]): { added: number, updated: number, moved: number, groups: number, notes: PasteNote[] }` | Merge pasted FC rows (code, name, group name, optional group code). The FC code is the identity: an existing code updates its row, blank cells keep the old value. Group by code when given (an unknown code is a new group, never another group with the same name), else by name; ambiguous → the old group is kept and noted; the same code twice with two groups → the later row wins and is noted. Inner `addGroup`, `findGroup` | `importPaste` | **doc** |

### `core/history.js`

The document as key → JSON text: what changed, and putting it back.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `docMap` | 12 | `(): Map<string, string>` | The whole document as key → JSON text (one key per box, group, FC, role box, CIG, rule cell, page setting…; list in the file header). A new kind of data must be added here and in `docPatch`, or it has no undo | `curMap`, `mutate` | pure (reads the document) |
| `docDiff` | 32 | `(a: Map<string, string>, b: Map<string, string>): Change[]` | What differs between two maps; null = not there | `mutate`, `isDirty` | pure |
| `docPatch` | 40 | `(ch: Change[], dir: 1 \| -1): void` | Write a list of changes into the open document: `1` takes the "after" column, `-1` the "before" one. Whatever is not in the list keeps its object | `docReset`, `travel` | **doc** |
| `docReset` | 71 | `(map: Map<string, string>): void` | Rebuild the document from a map, whatever state it is in now | `restore` | **doc** |
| `mergeChanges` | 77 | `(a: Change[], b: Change[]): Change[]` | Two lists of changes as one: "before" of the first, "after" of the second; what ended up as it was is left out | `commit` | pure |
| `placeOf` | 86 | `(c: Change): { tab: View['tab'] \| 'doc', cig: string \| null }` | Which screen shows this change (a tab, or `doc` for the printed page), and which rule table when it is a rule cell | `elsewhere` | pure |
| `pageOnly` *local* | 94 | `(c: Change): boolean` | The box changed only in fields that show on the printed page | `placeOf` | pure |

### `core/org.js`

The org tree: reading it, positions of the boxes on the chart tab, commands that change it.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `subCount` | 9 | `(id: string): number` | Subtree size incl. self | `delNode`, `nodeEl`, `nodeMark` | pure |
| `isAncestor` *local* | 15 | `(a: string, b: string): boolean` | Is `a` an ancestor of `b`? | `foldNode` | pure |
| `hasStarBelow` | 22 | `(id: string \| null): boolean` | Any ★ box strictly below `id`? (gates the "BMO below approves" checkbox) | `chipEl` | pure |
| `hcOf` | 37 | `(id: string): number` | Headcount roll-up: a leaf box is its own entered number (blank = 1); a box with children is 1 + Σ children | `renderPanel`, `buildDocSvg`, `renderDPanel` | pure |
| `siblings` *local* | 43 | `(n: Frozen<OrgNode>): readonly string[]` | The list a box stands in: its parent's children, or the roots | `nextSib` | pure |
| `visibleSet` | 45 | `(): Set<string>` | Boxes visible under focus ∩ collapse rules | `layout`, `unfocusFor` | pure |
| `layout` | 70 | `(): ChartLayout` | Position of every visible box, in px: one row per level (and per depth inside a level), columns packed by subtree. Inner `pass1`, `pass2` | `copyTable`, `exportDrawio`, `tsv`, `applyTblCollapsed`, `drawOrg`, `redrawBoxes`, `scrollNodeIntoView` | pure |
| `keyLabel` | 123 | `(kk: { r: number, k: number }): string` | Row header label `T1` / `T1 (2)` | `buildGrid` | pure |
| `paths` | 128 | `(vis: Set<string>): Frozen<OrgNode>[][]` | All root→leaf visible paths (one table row each); inner `dfs` | `buildGrid` | pure |
| `siblingsW` *local* | 145 | `(n: Frozen<OrgNode>): string[]` | The same list, to change its order | `newSib`, `moveNode`, `removeNode` | pure |
| `nn` | 147 | `(dept: string, title: string, person: string, lv: Level, parent: string \| null, id?: string): string` | Create a box in `nodes`, not yet in any child list; the fields for the printed page start blank | `newRoot`, `newChild`, `newSib` | **doc** |
| `newRoot` | 154 | `(): string` | New top box (level CC); shows the whole chart again, or the new box would be hidden | `addRoot` | **doc** |
| `newChild` | 160 | `(pid: string): string` | New last child, one level below the parent; unfolds the parent | `addChild` | **doc** |
| `newSib` | 166 | `(id: string): string` | New box right after this one, same level, same parent | `addSib` | **doc** |
| `unfocusFor` | 172 | `(id: string): boolean` | When this box lies outside the branch being shown alone, show the whole chart again; true = it did | `showNew` | **doc** |
| `setNode` | 178 | `(id: string, field: keyof OrgNode, v: any): void` | Write one field of a box: department in capitals, headcount a whole number ≥ 0 or null | `editNode`, `toggleStar`, `setBranch`, `setRowShift` | **doc** |
| `setLevel` | 184 | `(id: string, lv: Level): number` | Change the level; boxes below that would rank above their parent are raised with it. Returns how many | `setT` | **doc** |
| `nextSib` | 199 | `(id: string, dir: Dir, sameKind?: boolean): number` | Index of the sibling a box would swap with, −1 when there is none; `sameKind` skips siblings of the other kind (stacked / spread) | `moveNode`, `moveSib` | pure |
| `moveNode` | 205 | `(id: string, dir: Dir, sameKind?: boolean): void` | Swap with that sibling | `moveSib` | **doc** |
| `foldNode` | 210 | `(id: string): boolean` | Fold or unfold a branch; true = the branch being shown alone was folded away, so the whole chart is shown again | `toggleCollapse` | **doc** |
| `focusOn` | 217 | `(id: string \| null): void` | Show one branch alone (null = the whole chart), unfolding the boxes above it | `setFocus`, `clearFocus` | **doc** |
| `wipe` *local* | 222 | `(id: string): void` | Delete a box and everything below it from `nodes` | `removeNode` | **doc** |
| `removeNode` | 229 | `(id: string): { groups: FcGroup[], moved: Frozen<VNode>[], roles: { boxes: number, cells: number } }` | Delete a branch and every reference to it. Returns what else changed: groups that lost their BMO, people who now report to someone else on the vertical tree, role boxes and rule cells that went | `delNode` | **doc** |

### `core/page.js`

The printed page: paper size, place of every box and connector, in mm.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `docPageSize` | 8 | `(): { w: number, h: number }` | Page size in mm from paper and orientation | `applyDZoom`, `dFitScale`, `buildDocSvg`, `setPrintPage`, `docPdf` | pure |
| `rowPitch` | 12 | `(): number` | Row pitch in mm = fixed box height + row gap | `docLayout`, `moveRowDrag`, `buildDocSvg` | pure |
| `docLayout` | 21 | `(drag?: { id: string, shift: number } \| null): PageLayout` | Shelf layout, independent of the texts: every box has the same height and sits on an integer row (child = parent + 1; stacked siblings on consecutive rows; `rowShift` pushes a box and everything below it down). Columns from a memoised tidy tree: spread children side by side, `stack` children in one column (leftmost when spread siblings exist, hanging under the parent otherwise); the spine of a stacked column stands left of the WHOLE column (`pos.spineX`). Inner `assignRows`, `measure`, `place` | `buildDocSvg` | pure |
| `docEdges` | 82 | `(id: string, pos: PageLayout['pos']): { pts: number[][], arrow?: boolean }[]` | Connectors of one parent: straight drop for a single centred child, else a vertical from the parent down to a bus placed just above the topmost child row (so pushed-down rows never drag the bus through the header blocks) + drops; stacked column fed by a vertical spine (from the bus, or from the parent's left edge when it has no spread children) with an arrowed stub into each box | `buildDocSvg` | pure |
| `setPage` | 120 | `(path: string, v: any): void` | Write one page setting by path (`header`, `code.date`, `show.legend`…) | `docSet`, `setLang` | **doc** |
| `newNote` | 124 | `(): void` | New note with the first free letter | `addNote` | **doc** |
| `setNote` | 130 | `(i: number, field: 'key' \| 'text', v: string): void` | Write the letter (up to 3 characters) or the text of a note | `editNote` | **doc** |
| `removeNote` | 132 | `(i: number): void` | Remove a note | `delNote` | **doc** |

### `core/rules.js`

Role boxes, rule cells of Common and of each CIG, and the commands that change them.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `eachCell` *local* | 7 | `<T extends Frozen<Doc>>(d: T, fn: (cell, fam, key: string, flow: string, col: string) => void): void` | Visit every stored rule cell of both modes; `d` = `D` to read, `W` when `fn` changes or drops cells | `usageCount`, `scrubRole` | pure |
| `usageCount` | 13 | `(rid: string): number` | Count the cells using a role box: Common plus the own cells of CIGs, in both modes | `deleteRole`, `cardTop` | pure |
| `ownCount` | 19 | `(cig: string): number` | How many cells a CIG changed in the current mode | `followCommonAll`, `scenLabel`, `renderCigToggle` | pure (reads the document) |
| `familyW` *local* | 25 | `(): GridFamily` | Rule tables of the mode in use, to write | `editCell`, `dropOwnCell`, `dropOwnCells` | pure |
| `dropCell` | 27 | `(fam: GridFamily, key: string, flow: string, col: string): void` | Delete a stored cell and the row / table it leaves empty | `docPatch`, `editCell`, `dropOwnCell`, `scrubRole` | **doc** |
| `editCell` *local* | 38 | `(cig: string, flow: Flow, col: Step, fn: (c: Cell) => void): void` | **The only way a rule cell changes.** `fn` edits a copy of the cell in force; in a CIG only this cell splits off; a result equal to Common goes back to following it; emptied while Common has an approver → "No such step" | `placeRole`, `moveScope`, `takeRole`, `setSelf` | **doc** |
| `placeRole` | 50 | `(cig: string, flow: Flow, col: Step, scope: Scope, rid: string): void` | Put a role box in a cell, at a scope; the "BMO below approves" tick of whoever was there does not carry over | `dropRole` | **doc** |
| `moveScope` | 57 | `(cig: string, flow: Flow, col: Step, from: Scope, to: Scope): void` | A box in a cell moves to another scope, with its tick | `cycleScope` | **doc** |
| `takeRole` | 61 | `(cig: string, flow: Flow, col: Step, scope: Scope): void` | Remove the box at a scope | `removeAssign` | **doc** |
| `setSelf` | 63 | `(cig: string, flow: Flow, col: Step, scope: Scope, on: boolean): void` | Tick or untick "BMO below approves" at a scope of a cell | `setSelfPd` | **doc** |
| `dropOwnCell` | 65 | `(cig: string, flow: Flow, col: Step): void` | One cell of a CIG follows Common again | `followCommon` | **doc** |
| `dropOwnCells` | 67 | `(cig: string): void` | Every cell of a CIG follows Common again, in the mode in use | `followCommonAll` | **doc** |
| `setMode` | 69 | `(m: Doc['ruleMode']): void` | Resolve by flow or by vertical line | `setRuleMode` | **doc** |
| `newRole` | 71 | `(nodeId?: string): void` | New role box: typed by hand, or linked to a chart box when `nodeId` is given | `addFreeRole`, `addNodeRole` | **doc** |
| `setRole` | 75 | `(rid: string, field: 'title' \| 'person', v: string): void` | Write title or person of a role box typed by hand | `editRole` | **doc** |
| `removeRole` | 80 | `(rid: string): void` | Delete a role box and take it out of every rule cell | `deleteRole` | **doc** |
| `newCig` | 81 | `(): void` | Append a CIG | `addCig` | **doc** |
| `setCig` | 83 | `(id: string, field: 'code' \| 'name', v: string): void` | Write code or name of a CIG | `editCig` | **doc** |
| `removeCig` | 85 | `(id: string): void` | Delete a CIG and its own rules in both modes | `delCig` | **doc** |
| `scrubRole` *local* | 92 | `(rid: string): number` | Take a role box out of every rule cell, both modes and every CIG; an emptied Common cell disappears, an emptied own cell stays as `{}` so it shows as missing instead of silently following Common. Returns the count | `removeRole`, `pruneNodeRoles` | **doc** |
| `pruneNodeRoles` | 106 | `(): { boxes: number, cells: number }` | Drop role boxes whose chart box is gone, plus their cells: the same result as saving and opening the file. Returns the counts | `removeNode` | **doc** |

### `core/schema.js`

Constants of the data: levels, flows, steps, branches, scopes, paper sizes, level colours, `SCHEMA_V`.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `rnum` | 11 | `(lv: Level): number` | Level string → rank index (`CC`=0 … `T8`=8; −1 unknown) | `checkInvariants`, `readDoc`, `layout`, `newChild`, `setLevel`, `renderPanel`, `renderDPanel` | pure |

### `core/vline.js`

The vertical-line tree (who a BMO reports to), in the same way.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `vlayout` | 7 | `(): Map<string, { x: number, y: number }>` | Positions on the vertical-line tree: depth gives the row, leaves are packed left to right, parents centred. Inner `walk` | `renderVline` | pure |
| `vSubCount` | 27 | `(id: string): number` | Subtree size | `vDel` | pure |
| `vsiblings` *local* | 34 | `(n: Frozen<VNode>): string[]` | The list a person stands in on the vertical tree, to change it | `newVSib`, `moveVnode`, `removeVnode` | pure |
| `vnn` | 36 | `(dept: string, title: string, person: string, orgId: string \| null, parent: string \| null): string` | Create a person in `vnodes`, not yet in any child list | `newVRoot`, `newVChild`, `newVSib` | **doc** |
| `newVRoot` | 42 | `(): string` | New person at the top | `vAddRoot` | **doc** |
| `newVChild` | 44 | `(pid: string, orgId?: string): string` | New person below another one; `orgId` = imported from this chart box | `vAdd`, `vImport` | **doc** |
| `newVSib` | 46 | `(id: string): string` | New person right after this one | `vAddSib` | **doc** |
| `setVnode` | 52 | `(id: string, field: 'dept' \| 'title' \| 'person', v: string): void` | Write one field of a person typed by hand (department in capitals) | `vEdit` | **doc** |
| `moveVnode` | 54 | `(id: string, dir: Dir): void` | Swap with the neighbour | `vMove` | **doc** |
| `removeVnode` | 59 | `(id: string): void` | Remove a person and everyone below | `vDel` | **doc** |
| `pruneVlineOrphans` | 65 | `(): Frozen<VNode>[]` | Remove imported people whose chart box is gone; those below them move up to the next superior. Returns the people whose superior changed | `removeNode` | **doc** |

## `platform/`: what the browser provides

Knows nothing about the app: files, clipboard, storage, fonts, PDF, the two dictionaries.

### `platform/browser.js`

Download, clipboard, save dialog, loading a script.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `download` | 4 | `(name: string, text: string, type: string): void` | Hand a text to the browser as a file download | `main.js` | **DL** |
| `copyText` | 11 | `(txt: string): Promise<void>` | Write to the clipboard, with `execCommand` as the fallback; the promise rejects when both are refused. | `main.js` | **CB**, **DOM** (temporary textarea) |
| `pickSave` | 22 | `(opt: object): Promise<any>` | The browser's own save dialog (Chrome / Edge); null where there is none | `main.js` | dialog |
| `netErr` | 24 | `(what: string): Error & { net: boolean }` | Error marked `net`, so the toast can say "check your connection and try again" | `loadScript`, `loadPdfFont` | pure |
| `loadScript` | 26 | `(src: string): Promise<any>` | Inject a `<script>` and resolve on load; a failed one is removed | `loadPdfLibs` | **DOM** |

### `platform/draftdb.js`

Draft store in IndexedDB, and the locks that say which draft is open in a tab.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `draftStore` | 10 | `(mode: IDBTransactionMode, fn: (st: IDBObjectStore) => IDBRequest): Promise<any>` | Run one request on the draft store (IndexedDB `orgbuilder` / `drafts`), opening it the first time; writes are committed at once because the page may close right after | `draftWrite`, `draftDrop`, `draftOffer` | **I/O** (IndexedDB) |
| `draftLock` | 25 | `(id: string): string` | Name of the Web Lock a tab holds for its draft as long as it is open | `holdDraft`, `draftOffer` | pure |
| `holdDraft` | 27 | `(id: string): void` | Hold the lock of a draft as long as this tab is open | `draftWrite` | Web Lock |
| `freeDraft` | 31 | `(id: string): void` | Let go of that lock | `draftDrop` | Web Lock |
| `heldDrafts` | 33 | `(): Promise<Set<string>>` | Names of the draft locks held by all open tabs | `draftOffer` | **I/O** |

### `platform/fonts.js`

Fonts of the printed page: measuring in mm, loading the files to embed.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `textW` | 16 | `(str: string, size: number, weight: string \| null, style: string \| null, fam: string): number` | Width of a text in mm, measured with a canvas | `wrapText`, `svText`, `drawHead`, `drawBox` | pure (cached context) |
| `bufToB64` *local* | 29 | `(buf: ArrayBuffer): string` | Base64-encode a font file for jsPDF's virtual FS | `loadPdfFont`, `loadLocalFont` | pure |
| `loadPdfFont` | 36 | `(famName: string): Promise<PdfFont[]>` | Fetch the 4 Liberation TTF styles for a family once (Vietnamese glyphs; metric-compatible with Arial / Times New Roman); a failure is not remembered | `docPdf` | network |
| `registerPdfFaces` | 48 | `(alias: string, fonts: PdfFont[]): Promise<void>` | Register the very font files that will be embedded with the browser under the alias used by the export SVG, BEFORE measuring: otherwise the browser measures with a narrower substitute and wrapping, shrinking and centring in the PDF are wrong. Replaces the previous set of the same alias | `docPdf` | **DOM** (`document.fonts`) |
| `loadLocalFont` | 66 | `(family?: string): Promise<PdfFont[] \| null>` | Fetch the 4 styles of the selected screen font (Arial / Times New Roman) from the user's computer via the Local Font Access API (Chrome/Edge, one permission prompt, must start inside the click); null when unsupported / denied / a style is missing / the permission prompt is not answered within 20 s / a file is not TrueType (OTF/CFF, TTC). Only a hit is cached per family | `docPdf` | **I/O** (local fonts) |

### `platform/lang.js`

The language of the interface, and looking up a text.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `useLang` | 7 | `(l: Lang): void` | Switch the language of the interface and remember it | `setLang` | **view** (`LANG`), **LS** |
| `t` | 9 | `(k: TextKey): string` | Translate key against `STR[LANG]`, fall back to `vi`, then key itself | everywhere | pure |
| `tf` | 11 | `(k: TextKey, p: Record<string, any>): string` | Translate + interpolate `{name}` placeholders | everywhere | pure |

### `platform/pdf.js`

SVG → PDF (jsPDF + svg2pdf).

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `loadPdfLibs` | 6 | `(): Promise<any>` | Lazy-load vendored jsPDF + svg2pdf once; a failure is not remembered, the next click tries again | `docPdf` | **DOM** |
| `svgToPdf` | 13 | `(svg: SVGElement, w: number, h: number, alias: string, fonts: PdfFont[]): any` | SVG page → jsPDF document at that page size, with these fonts embedded under `alias` | `docPdf` | **DOM** (hidden holder while it runs) |

### `platform/strings.js`

The two dictionaries `STR.vi` and `STR.en`.

## `app/`: what the user can do

Every change goes through `mutate`; reaches the screen only through `port`. Runs in Node as well.

### `app/drafts.js`

Keeping a draft of unsaved work.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `draftFail` *local* | 19 | `(): void` | Drafts cannot be written: switch them off and say so once | `draftWrite`, `draftDrop` | **view** (`drafts.off`), toast |
| `draftSoon` | 23 | `(): void` | Schedule a write, at most one per second | `docChanged` | timer |
| `draftFlush` | 24 | `(): Promise<any>` | Write now what is scheduled: the tab is being hidden or closed, or another document is about to be opened | `docNow`, `initShell` | **I/O** |
| `draftWrite` | 25 | `(): Promise<any>` | Write the unsaved document as this tab's draft; when nothing is unsaved, delete the draft instead | `draftSoon`, `draftFlush`, `draftRestore`, `docSaved` | **I/O**, **view** (`session.draftId`) |
| `draftDrop` | 34 | `(id: string): Promise<void>` | Delete a draft and release its lock | `draftWrite`, `draftOffer`, `draftDiscard`, `draftRestore` | **I/O** |
| `draftOffer` | 38 | `(): Promise<void>` | When the app opens: drafts that no open tab holds were left behind → `drafts.list` (the 10 latest; older ones are deleted) | `main.js` | **I/O**, **view** |
| `draftDiscard` | 48 | `(d: Draft): boolean` | Delete a draft after a confirmation; false = the user said no | `renderDrafts` | **I/O**, **view** |

### `app/files.js`

Save, open, restore a draft, copy, export.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `saveJSON` | 18 | `(): Promise<void>` | Save the document. Chrome / Edge: save dialog (suggests the last name and folder); it counts as saved only after the file is written AND nothing changed meanwhile; closing the dialog or a write error leaves it unsaved and says so. Other browsers, or when the dialog is not allowed: download. A second click while the dialog is open does nothing. Once saved, the draft is deleted | `initShell` | **DL** / file, **view** (`session`) |
| `loadJSON` | 44 | `(file: File): void` | Read file → parse → `applyState` → `docOpened` → redraw. An unsaved document that was open stays as an undo step. A rejected file shows the reason and changes nothing; dropped references, and cells where "Others" now covers more branches (`restGains`), are counted in the toast; warns when the file is newer than `SCHEMA_V` | `initShell` | **doc**, **undo**, **view** |
| `draftRestore` | 63 | `(d: Draft): boolean` | Open a draft in this tab, still unsaved and as a new draft; the old one is deleted only after the new one has been written. Work that was open and unsaved stays as an undo step; false = nothing was opened | `openDraft` | **doc**, **undo**, **I/O** |
| `copy` *local* | 77 | `(txt: string, okMsg: string): void` | Copy a text and say so, or say that the browser refused | `copyTable`, `copyGroups`, `copyFcs`, `copyFlowTable` | **CB**, toast |
| `copyTable` | 78 | `(): void` | Copy the hierarchy table; the toast says how many boxes are hidden | `initOrg` | **CB** |
| `copyGroups` | 84 | `(): void` | Copy the FC-group table | `initFlow` | **CB** |
| `copyFcs` | 85 | `(): void` | Copy the Fund Center table | `initFlow` | **CB** |
| `copyFlowTable` | 86 | `(): void` | Copy result TSV; the toast says how many places still lack an approver | `initResult` | **CB** |
| `exportDrawio` | 91 | `(): void` | Download the visible chart as a .drawio file; the toast says how many boxes were left out | `initOrg` | **DL** |

### `app/flow.js`

What the user can do on FC groups and Fund Centers.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `addGroup` | 12 | `(after?: (id: string) => void): void` | Append a group; `after` gets its id | `initFlow` | **undo** |
| `addFc` | 17 | `(after?: (id: string) => void): void` | Append a Fund Center; `after` gets its id | `initFlow` | **undo** |
| `delGroup` | 22 | `(id: string, after?: After): void` | Delete a group; its Fund Centers stay, without a group | `dropGroup` | **undo** |
| `delFc` | 24 | `(id: string, after?: After): void` | Delete a Fund Center | `dropFc` | **undo** |
| `key` *local* | 27 | `(kind: string, id: string, field: string): string` | Undo key of a field that is typed in (typing goes on = same step); null for a choice | `editGroup`, `editFc` | pure |
| `editGroup` | 29 | `<K extends keyof FcGroup>(id: string, field: K, v: FcGroup[K], after?: After): void` | Write one field of a group; typing in the same field is one undo step | `groupRow` | **undo** |
| `editFc` | 31 | `<K extends keyof Fc>(id: string, field: K, v: Fc[K], after?: After): void` | Write one field of a Fund Center, in the same way | `fcRow` | **undo** |
| `importGrpPaste` | 37 | `(txt: string, header?: boolean): string[]` | Paste FCG rows from Excel: `parsePaste` → `mergeGroupRows` → toast with the counts. Returns the lines to look at again, null when nothing was imported | `initFlow` | **undo** |
| `importPaste` | 41 | `(txt: string, header?: boolean): string[]` | Paste FC rows in the same way: `mergeFcRows` | `initFlow` | **undo** |
| `paste` *local* | 47 | `<S extends { notes: PasteNote[] }>(txt: string, header: boolean \| undefined, merge: (rows: string[][]) => S, summary: (st: S) => string): string[]` | What the two have in common. An unclosed quote or an empty paste imports nothing and says why | `importGrpPaste`, `importPaste` | **undo** |
| `checkList` | 58 | `(S: ApprovalState): RuleIssue[]` | `ruleIssues`, plus the one-time note for a file saved before v12 (`restGains`) | `renderCheck` | pure (reads the document) |

### `app/org.js`

What the user can do on the org tree (chart tab and printed page).

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `addRoot` | 11 | `(): void` | New top box, selected with the cursor in it | `initOrg`, `initPagePanel` | **undo** |
| `addChild` | 16 | `(pid: string): void` | New child; says so when the parent's typed headcount gives way to the sum of its children | `renderPanel`, `renderDPanel` | **undo** |
| `addSib` | 23 | `(id: string): void` | New box right after this one | `renderPanel`, `renderDPanel` | **undo** |
| `showNew` *local* | 29 | `(id: string): void` | A box just added outside the branch being shown alone would be invisible: show the whole chart and say so (flow module only) | `addChild`, `addSib` | **doc** (`focusId`) |
| `delNode` | 33 | `(id: string): void` | Delete a box and everything below it (asks when it has children) and tell in ONE toast which groups lost their BMO, which role boxes / rule cells went and who now reports to someone else on the vertical tree; the box fades out on the canvas | `renderPanel`, `renderDPanel` | **undo** |
| `editNode` | 49 | `(id: string, field: keyof OrgNode, v: any, after?: After): void` | Write one field of a box; typing in the same text field is one undo step | `renderPanel`, `renderDPanel` | **undo** |
| `setT` | 51 | `(id: string, lv: Level): void` | Change the level; says how many boxes below were raised with it | `renderPanel`, `renderDPanel` | **undo** |
| `toggleStar` | 53 | `(id: string): void` | Toggle ★ BMO | `renderPanel` | **undo** |
| `setBranch` | 55 | `(id: string, kind: OrgNode['br']): void` | Set the branch mark (many boxes may share one kind) | `renderPanel` | **undo** |
| `moveSib` | 57 | `(id: string, dir: Dir): void` | Reorder among siblings; on the printed page it swaps with the nearest sibling of the same kind (stacked / spread), so a click always has a visible effect | `renderPanel`, `renderDPanel` | **undo** |
| `setRowShift` | 63 | `(id: string, v: number, after?: After): void` | Set how many extra rows a box is pushed down on the printed page (≥ 0); boxes below follow | `endRowDrag`, `renderDPanel` | **undo** |
| `toggleCollapse` | 70 | `(id: string): void` | Fold or unfold a branch; says so when the branch being shown alone had to be let go | `nodeEl`, `renderPanel` | **undo** |
| `setFocus` | 75 | `(id: string): void` | Show one branch alone | `renderPanel` | **undo** |
| `clearFocus` | 76 | `(): void` | Show the whole chart again | `unfocus` | **undo** |

### `app/page.js`

Page settings, notes on the page, language.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `docSet` | 10 | `(path: string, v: any, after?: After): void` | Change a page setting; one undo step per field typed in, and the "Show on the page" boxes count as one field | `renderDPage` | **undo** |
| `addNote` | 12 | `(after?: After): void` | New note | `renderDPage` | **undo** |
| `editNote` | 14 | `(i: number, field: 'key' \| 'text', v: string, after?: After): void` | Write the letter or the text of a note | `renderDNotes` | **undo** |
| `delNote` | 16 | `(i: number, after?: After): void` | Delete a note | `renderDNotes` | **undo** |
| `setLang` | 19 | `(l: Lang): void` | Switch the language of the interface and redraw everything. The printed labels of a blank document follow it; otherwise they keep the language of the document (a toast says so in the layout module) | `initShell` | **view**, **LS**, **DOM**; `doc.lang` when blank, outside the history |

### `app/ports.js`

`port`: what only the screen or the browser can do. `main.js` plugs in the real functions, tests plug in recorders.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `msg` | 16 | `(s: string): void` | Say something in the toast, through the port | `draftFail`, `saveJSON`, `loadJSON`, `draftRestore`, `copy`, `copyTable`, `copyGroups` and 24 more | toast |

### `app/rules.js`

What the user can do on the rule tables.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `chipKey` | 13 | `(flow: Flow, col: Step, scope: Scope): string` | Animation id of the chip in a matrix cell (`chip:<flow>:<col>:<scope>`) for `animNextBox` / `takeAnim` | `dropRole`, `cycleScope`, `chipEl` | pure |
| `dropRole` | 15 | `(flow: Flow, col: Step, rid: string): void` | Drop a role box into a cell: empty / "All" cell or vertical-line mode → "All" (the toast names who was replaced); cell with branch scopes → first free scope, refused with a toast when all are taken; queues the `land` animation | `renderMatrix` | **undo** |
| `cycleScope` | 32 | `(flow: Flow, col: Step, scope: Scope): void` | Move a chip to the next FREE scope (ALL → VH → SM → BO → IT → AC → REST). ALL is reachable only when the chip is alone in the cell, so another branch's approver is never removed; a full cell refuses with a toast; the "BMO below approves" tick moves along; queues the `flip` animation | `chipEl` | **undo** |
| `removeAssign` | 42 | `(flow: Flow, col: Step, scope: Scope): void` | Remove one box from a cell; in a CIG, removing the last approver of an inherited cell means "No such step" for that CIG, said in a toast | `chipEl` | **undo** |
| `setSelfPd` | 51 | `(flow: Flow, col: Step, scope: Scope, on: boolean): void` | Tick "BMO below approves" on one chip of one cell | `chipEl` | **undo** |
| `followCommon` | 53 | `(flow: Flow, col: Step): void` | ↺: one cell of the selected CIG follows Common again | `renderMatrix` | **undo** |
| `followCommonAll` | 54 | `(): void` | Every own cell of the selected CIG (mode in use) follows Common again; the toast says how many | `initRules` | **undo** |
| `addFreeRole` | 62 | `(): void` | New empty role box | `initRules` | **undo** |
| `addNodeRole` | 64 | `(nid: string): void` | New role box linked to a chart box; refused when there is one already | `initRules` | **undo** |
| `editRole` | 70 | `(id: string, field: 'title' \| 'person', v: string, after?: After): void` | Write title or person of a role box | `renderRolePalette` | **undo** |
| `deleteRole` | 72 | `(id: string): void` | Delete a role box (asks when cells use it) and take it out of every cell | `renderRolePalette` | **undo** |
| `setRuleMode` | 80 | `(m: Doc['ruleMode']): void` | Resolve by flow or by vertical line | `initRules` | **undo** |
| `setCurCig` | 82 | `(id: string): void` | Choose which rule table the matrix shows. Opening a CIG changes nothing in the document | `renderCigToggle`, `gotoCell` | **view** (`V.curCig`), **DOM** |
| `addCig` | 83 | `(): void` | Append a CIG | `initRules` | **undo** |
| `editCig` | 85 | `(id: string, field: 'code' \| 'name', v: string, after?: After): void` | Write code or name of a CIG | `renderCigs` | **undo** |
| `delCig` | 87 | `(id: string): void` | Delete a CIG and its own rules in both modes (asks first) | `renderCigs` | **undo** |

### `app/state.js`

What the screen may read: `D` (document, read-only), `V` (where the user is), `session` (what belongs to the open document: file name, unsaved flag, draft).

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `markStale` | 32 | `(): void` | Mark all four tabs of the flow module as out of date (the data changed since they were drawn) | `docChanged`, `renderAll` | **view** (`staleTabs`) |
| `animNextBox` | 34 | `(id: string, cls: string): void` | Queue a one-shot animation class for the element with this id at the next draw (box pop / flash, chip land / flip) | `delNode`, `dropRole`, `cycleScope`, `vImport`, `pickBox`, `dSelect` | **view** (`V.anim`) |
| `takeAnim` | 36 | `(id: string): string` | The queued class if it is for this id, else an empty string; taken once, so a redraw while typing never replays it | `renderCanvas`, `buildDocSvg`, `chipEl`, `renderVline` | **view** (`V.anim`) |
| `keepView` | 37 | `(): void` | The user stays where they are: the selected box, person and CIG are dropped only when they no longer exist | `mutate`, `restore`, `travel` | **view** |

### `app/store.js`

`mutate`, the single door for data changes; Undo / Redo; replacing the whole document.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `curMap` *local* | 26 | `(): Map<string, string>` | `docMap` as it was after the last change; reused as the "before" of the next one instead of being taken again | `mutate`, `isDirty`, `travel` | **view** (`H.docSnap`) |
| `mutate` | 34 | `<T>(key: string \| null, fn: () => T, after?: After): T` | **The single door for every data change, a transaction**: `fn` → `checkInvariants` → COMMIT the changes found by `docDiff` → redraw with `after` (default `port.draw`). `fn` throwing or breaking an invariant puts the document back, toasts, and rethrows; a call that changes nothing writes nothing | `addGroup`, `addFc`, `delGroup`, `delFc`, `editGroup`, `editFc`, `paste` and 38 more | **undo**, **view**, **DOM** |
| `offRecord` | 45 | `(fn: () => void): void` | A change that is not the user's: no undo step, not unsaved. Only for the language of a blank document | `setLang` | **doc** |
| `restore` *local* | 47 | `(map: Map<string, string>): void` | Put the document back to a map, and keep the selection where it still exists | `mutate`, `travel` | **doc**, **view** |
| `commit` *local* | 49 | `(key: string \| null, ch: Change[], before: Map<string, string>): void` | Write one history step. Edits with the same key extend the last step until typing pauses for more than 3 s (`TYPE_GAP`); typing something and removing it again leaves no step. Empties the redo stack | `mutate` | **undo**, **view** (`session.dirty`) |
| `addStep` *local* | 61 | `(s: UndoStep): void` | Push a step, keep the last 200 (`UNDO_MAX`) | `commit`, `docOpened` | **undo** |
| `isDirty` *local* | 62 | `(): boolean` | Does the document differ from the file it was saved to or opened from? | `commit`, `travel` | pure (reads the document) |
| `docChanged` | 64 | `(): void` | What must follow EVERY change of the document, wherever it comes from: tabs become out of date, a draft is scheduled, the header buttons are updated | `loadJSON`, `draftRestore`, `commit`, `travel` | **view**, timer, **DOM** |
| `undo` | 66 | `(): void` | One step back | `initShell` | **undo**, **doc**, **DOM** |
| `redo` | 67 | `(): void` | One step forward | `initShell` | **undo**, **doc**, **DOM** |
| `travel` *local* | 69 | `(from: UndoStep[], to: UndoStep[], dir: 1 \| -1): void` | Shared by undo and redo: apply one step, keep the selection, and say in the toast where the change is when it is not on the open screen. A step that fails leaves the document as it was | `undo`, `redo` | **undo**, **doc**, **DOM** |
| `applyState` | 89 | `(d: any): { dropped: string[], old: boolean }` | `readDoc` → the open document. Throws and changes nothing when the data is refused; drops the selection | `loadJSON`, `draftRestore`, `docSwap` | **doc**, **view** |
| `docNow` | 96 | `(): { txt: string, file: { name: string, handle: any }, oldRules: boolean, dirty: boolean, clean: Map<string, string>, draft: string }` | The open document with everything that belongs to it (file name, unsaved flag, draft), after writing its pending draft | `loadJSON`, `draftRestore`, `docSwap` | **I/O** (draft) |
| `docSwap` *local* | 101 | `(d: DocCopy): { txt: string, file: { name: string, handle: any }, oldRules: boolean, dirty: boolean, clean: Map<string, string>, draft: string }` | Replace the open document by `d` and return the one that was open (undo / redo of opening a file) | `travel` | **doc**, **view** (`session`) |
| `docOpened` | 110 | `(prev: DocCopy, file: Session['file'], old: boolean): void` | Another document has just been loaded. If the previous one was unsaved it becomes a history step and its older steps stay; otherwise the history starts empty | `loadJSON`, `draftRestore` | **undo**, **view** (`session`) |
| `docSaved` | 116 | `(): void` | The document is in the file now: nothing unsaved, the draft goes, the next edit is a new undo step | `saveJSON` | **view** (`session`), **I/O** |

### `app/text.js`

Data → text for the reader: labels, names, tables, explanations, error messages.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `flowLabel` | 19 | `(f: string): string` | Display label for a flow key (`Xanh`→`Green` in EN); data key unchanged | `removeAssign`, `issueText`, `flowTsv`, `resBlock`, `issueView`, `renderMatrix` | pure |
| `colLabel` | 21 | `(c: string): string` | Display label for a matrix column (`TĐ1`→`R1` in EN) | `removeAssign`, `issueText`, `flowTsv`, `applyStatic`, `renderFlowResult`, `issueView` | pure |
| `segLabel` | 23 | `(s: Scope): string` | Display label for scope/branch (`VH`→`Vận hành`/`Operations`) | `stepText`, `whyText`, `flowBlocks`, `issueText`, `nodeEl`, `renderPanel`, `issueView` and 2 more | pure |
| `dispName` | 27 | `(n: { dept: string, title: string, person: string }): string` | Best display name: dept → title → person → "(empty)" | `addChild`, `delNode`, `whyText`, `flowBlocks`, `groupsTsv`, `noteText`, `vBoxName` and 4 more | pure |
| `cellText` | 29 | `(n: Frozen<OrgNode>): string` | Multi-line box text incl. ★ marker, for table cells & tooltips | `buildGrid`, `nodeEl` | pure |
| `roleText` *local* | 35 | `(n: Frozen<OrgNode>): string` | "title/dept ⏎ person" — approver cell text | `roleBoxText`, `stepText` | pure |
| `vname` | 39 | `(v: Frozen<VNode>): string` | Short name of a vertical-line node for messages: person → title → dept → "(empty)" | `delNode` | pure |
| `someNames` | 42 | `(list: string[]): string` | Names for a toast: up to 3 different ones, then "(+n)" | `delNode` | pure |
| `roleBoxText` | 44 | `(rb: Frozen<RoleBox> \| FixedBox \| null): string` | Full multi-line text of a role box (fixed / node-linked / free) | `stepText`, `chipTip` | pure |
| `rolePair` | 56 | `(rb: Frozen<RoleBox> \| FixedBox \| null): { t: string, p: string }` | Title+person pair for chips/palette | `roleBoxName`, `chipEl`, `patchRoleChips`, `renderRolePalette` | pure |
| `roleBoxName` | 68 | `(rb: Frozen<RoleBox> \| FixedBox \| null): string` | Short name (title part) | `dropRole`, `deleteRole`, `renderRolePalette` | pure |
| `groupLabel` | 70 | `(g: Frozen<FcGroup>): string` | `"CODE · Name"` label | `flowBlocks`, `fillGroupSelect`, `patchGroupOptionLabels` | pure |
| `cigCode` | 72 | `(id: string): string` | Code of a CIG for labels | `dropRole`, `removeAssign`, `followCommonAll`, `scenName`, `whyText`, `flowBlocks`, `issueText` and 3 more | pure |
| `scenName` *local* | 74 | `(id: string): string` | "Common" or the code of the CIG | `scenLabel`, `elsewhere` | pure |
| `scenLabel` | 76 | `(id: string): string` | "Common", or "CI-SM · 2" when the CIG has 2 own cells | `renderCigToggle` | pure |
| `stepText` | 81 | `(S: ApprovalState, r: StepResult): string` | Text of one resolved step: approver, "—" (no such step), or what is missing | `issueText`, `flowTsv`, `renderFlowResult` | pure |
| `whyText` | 97 | `(S: ApprovalState, r: StepResult): string` | Why this approver (or why none): Common or own rule, branch and the box that carries it, scope used, delegation | `explainCell` | pure |
| `resModeText` | 116 | `(): string` | "Resolved by: Flow / Vertical line", shown above the result, on paper and in the copied table | `flowTsv`, `renderFlowResult` | pure (reads the document) |
| `flowBlocks` | 120 | `(S: ApprovalState): FlowBlock[]` | Blocks of the result: per group (default) or per FC, one per CIG when the group splits by CIG. The head states BMO, branch, FCs and which CIGs have rules of their own | `flowTsv`, `renderFlowResult` | pure |
| `issueText` | 150 | `(S: ApprovalState, x: RuleIssue): string` | One entry of the rule check as a sentence | `issueView` | pure |
| `codeName` | 156 | `(o: { code: string, name: string }): string` | Code of a group, Fund Center or CIG, else its name | `delNode`, `issueText`, `noteText`, `issueView` | pure |
| `buildGrid` | 160 | `(L: ChartLayout): { header: string[], rows: any[][] }` | Hierarchy table as a grid; `—` marks pass-through levels | `tsv`, `renderTable` | pure |
| `tsv` | 171 | `(): string` | Hierarchy table as TSV | `copyTable` | pure |
| `groupsTsv` | 178 | `(): string` | TSV of the FC-group table (code, name, BMO person) for the Copy button | `copyGroups` | pure (reads the document) |
| `fcsTsv` | 186 | `(): string` | TSV of the FC table incl. a 4th FCG-code column, so copy → paste round-trips by code | `copyFcs` | pure (reads the document) |
| `flowTsv` | 195 | `(): string` | Whole result table as TSV (same labels as UI; the first header cell also says which rule mode was used) | `copyFlowTable` | pure |
| `errText` | 209 | `(e: any): string` | A `DataError` as a sentence saying what is wrong and where; any other error gives its own message | `loadJSON`, `draftRestore`, `paste` | pure |
| `noteText` | 217 | `(x: PasteNote): string` | A pasted line to look at again, as a sentence that says what was kept | `paste` | pure |
| `elsewhere` | 232 | `(ch: Change[]): string` | Names the tab (and the CIG) a step changed, only when nothing of it is on the open screen | `travel` | pure |

### `app/vline.js`

What the user can do on the vertical-line tree.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `vAddRoot` | 10 | `(): void` | New person at the top, selected | `initVline` | **undo** |
| `vAdd` | 12 | `(pid: string): void` | New person below this one, selected | `renderVPanel` | **undo** |
| `vAddSib` | 14 | `(id: string): void` | New person after this one, selected | `renderVPanel` | **undo** |
| `vImport` | 16 | `(nid: string): void` | Put a ★ box of the chart below the selected person; the superior stays selected so several people can be imported under them | `initVline` | **undo** |
| `vEdit` | 22 | `(id: string, field: 'dept' \| 'title' \| 'person', v: string, after?: After): void` | Write one field of a person typed by hand | `renderVPanel` | **undo** |
| `vMove` | 24 | `(id: string, dir: Dir): void` | Reorder among siblings | `renderVPanel` | **undo** |
| `vDel` | 26 | `(id: string): void` | Remove a person and everyone below (asks when there are some) | `renderVPanel` | **undo** |
| `vBoxName` *local* | 31 | `(id: string): string` | Name of a person for the confirmation | `vDel` | pure |

## `ui/`: the screens

Reads `D` and `V`, calls functions of `app/`, redraws what changed. Never writes the document.

### `ui/dom.js`

Shared tools: `$`, `keyed` (kept elements), SVG and table helpers, toast.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `$` | 6 | `(id: string): AnyEl` | `getElementById` shorthand | everywhere | pure (read DOM) |
| `toast` | 11 | `(s: string): void` | Show a text in the toast `#msg` (ink pill at the bottom); it stays 3.5 s, longer for long texts (up to 10 s) | `main.js` | **DOM**, timer |
| `replay` | 17 | `(el: HTMLElement \| null, cls: string): void` | Restart a CSS animation class on an element (remove class, force reflow, add again) for elements that never pass through display:none | `landingEnter`, `closeModal`, `applySelDom` | **DOM** |
| `debounce` | 19 | `(fn: () => void, ms: number): () => void` | Standard trailing debounce | `refreshFlowResultSoon`, `initResult` | pure (returns closure w/ timer) |
| `upperOnBlur` | 26 | `(el: AnyEl): void` | Upper-case a field when the user leaves it. While typing only CSS shows capitals (the data is stored in capitals), because rewriting the field in the middle of an input-method composition duplicates letters | `renderPanel`, `renderDPanel`, `renderVPanel` | **DOM** (listener) |
| `markHit` | 28 | `(el: Element \| null): void` | Blue outline around the place just jumped to, gone after 1.8 s | `gotoRow`, `gotoCell` | **DOM** |
| `wireCollapse` | 35 | `(btnId: string, bodyId: string, secId?: string, startOpen?: boolean): void` | Generic section collapse toggle (▴/▸ + `.collapsed` class); inner `apply`. Used for result card, CIG card (starts collapsed), palette card | `initPagePanel`, `initResult`, `initRules` | **DOM** |
| `sv` | 50 | `(name: string, attrs?: Record<string, any> \| null, parent?: Element): SVGElement` | Create an SVG element with attributes, optionally appended | `logoImage`, `renderCanvas`, `svText`, `newPage`, `drawHead`, `drawBox`, `drawDesc` and 3 more | pure (creates elements) |
| `put` | 58 | `(el: Element, k: string, v: any): void` | Set an attribute only when its value differs | `putClass`, `renderCanvas`, `buildDocSvg`, `renderVline`, `renderMinimap`, `miniSel` | **DOM** |
| `keyed` | 63 | `<E extends Element>(host: KeyedHost, keys: string[], mark: (k: string) => any, make: (k: string) => E): Map<string, { mark: any, el: E }>` | Children of `host` kept by key. `mark(k)` = everything that decides how the element looks: same mark as last time → same element, otherwise `make(k)`. Missing keys are removed, DOM order = `keys`, foreign children are left alone, a language change rebuilds all | `renderCanvas`, `buildDocSvg`, `renderFlowResult`, `winTable`, `renderMinimap` | **DOM** |
| `putClass` | 84 | `(el: Element, base: string, anim: string): void` | Class of a kept element plus a one-shot animation class, restarted when it is already there | `renderCanvas`, `buildDocSvg` | **DOM** |
| `tableFrame` | 91 | `(host: HTMLElement, cls: string, head: string[], width: (i: number) => string): HTMLElement` | Empty scrolling table with fixed columns and one header row | `renderTable`, `renderFlowResult` | **DOM** |

### `ui/draftcard.js`

The card that offers drafts left behind.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `renderDrafts` | 11 | `(): void` | The card with one line per draft left behind: name, size, time, Restore / Discard | `openDraft`, `initDraftCard`, `main.js` | **DOM** |
| `draftWhen` *local* | 27 | `(d: Date): string` | Time of a draft in the UI language | `renderDrafts` | pure |
| `openDraft` *local* | 34 | `(d: Draft): void` | Restore a draft and go to the screen it was left at | `renderDrafts` | **view**, **DOM** |
| `initDraftCard` | 40 | `(): void` | Wire the ✕ of the card: ask again next time | `main.js` | **DOM** |

### `ui/flow.js`

Approval Flow tab, input: FC groups, Fund Centers, pasting from Excel.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `cellOf` *local* | 19 | `(tr: HTMLElement, tag: string): AnyEl` | Append a cell holding one element of this kind | `inputOf`, `delOf`, `groupRow`, `fcRow` | **DOM** |
| `inputOf` *local* | 21 | `(tr: HTMLElement, ph: string, edit: (id: string, field: any, v: string, after: After) => void, id: string, field: string, after: After): AnyEl` | A cell to type in, wired to an operation of app/ | `groupRow`, `fcRow` | **DOM** (listener) |
| `delOf` *local* | 27 | `(tr: HTMLElement, tip: string, go: () => void): void` | The ✕ cell of a row | `groupRow`, `fcRow` | **DOM** (listener) |
| `setVal` *local* | 29 | `(inp: AnyEl, v: string): void` | Write a value only when it differs: writing the same text would move the cursor to the end | `groupRow`, `fcRow` | **DOM** |
| `setOptions` *local* | 31 | `(sel: AnyEl, list: string[][], value: string): void` | Fill a dropdown, only when the list differs from what is there | `fillGroupSelect`, `fillBmoSelect` | **DOM** |
| `fillGroupSelect` *local* | 43 | `(sel: AnyEl, groupId: string \| null, full: boolean): void` | Group dropdown of one FC row: compact (no group + the chosen one) by default, full list while in use — keeps the DOM at F + G options instead of F × G | `fcRow` | **DOM** |
| `fillBmoSelect` *local* | 48 | `(sel: AnyEl, g: Frozen<FcGroup>, full: boolean): void` | BMO dropdown of one group row, compact in the same way; a BMO that lost its ★ is shown as such | `groupRow` | **DOM** |
| `lazySelect` *local* | 56 | `(sel: AnyEl, fill: (full: boolean) => void): void` | Load the full list when the dropdown is clicked or reached with Tab, compact it again on blur | `groupRow`, `fcRow` | **DOM** (listeners) |
| `patchGroupOptionLabels` | 62 | `(g: Frozen<FcGroup>): void` | Patch this group's label in every FC dropdown that currently holds it | `groupRow` | **DOM** |
| `groupRow` *local* | 71 | `(g: Frozen<FcGroup>): Row` | One group row: code / name, BMO (★ boxes), number of FCs, per-CIG toggle, delete. Its `_sync()` copies the data into the fields, so the row is reused after any change | `initFlow` | pure (creates elements; listeners call app/) |
| `renderGroups` | 91 | `(): void` | Groups table for the filter text (`normKey` on both sides), or the empty hint; unchanged rows stay as they are | `dropGroup`, `renderFlow`, `revealRow`, `initFlow` | **DOM** |
| `dropGroup` *local* | 98 | `(g: Frozen<FcGroup>): void` | Delete a group without rebuilding the table: the other rows stay where they are, even those that no longer match the filter | `groupRow` | **undo**, **DOM** |
| `updateGroupCounts` *local* | 107 | `(): void` | Count the FCs of every group (also for rows that are not built), refresh the counts on screen and the card counters | `dropGroup`, `fcRow`, `dropFc`, `renderFlow`, `initFlow` | **view** (`fcCount`), **DOM** |
| `fcRow` *local* | 117 | `(f: Frozen<Fc>): Row` | One FC row: code / name, group, delete; `_sync()` as in `groupRow` | `initFlow` | pure (creates elements; listeners call app/) |
| `renderFcs` | 127 | `(): void` | FC table for the filter text (FC code/name, group code/name) | `renderFlow`, `revealRow`, `initFlow` | **DOM** |
| `dropFc` *local* | 132 | `(f: Frozen<Fc>): void` | Delete a Fund Center in the same way | `fcRow` | **undo**, **DOM** |
| `renderFlow` | 136 | `(opened?: boolean): void` | Draw the whole tab (groups, FCs, counts, result); rows and result blocks that did not change keep their elements. `opened` = the tab has just been opened, so the result rows rise one after another | `initFlow` | **DOM** |
| `revealRow` *local* | 139 | `(kind: 'grp' \| 'fc', id: string): Row` | Bring a row into view with the cursor in its first field; a filter is cleared first | `gotoRow`, `initFlow` | **DOM** |
| `gotoRow` | 147 | `(kind: 'grp' \| 'fc', id: string): void` | From the rule check to the row to fix: shows the input area if hidden, clears the filter, outlines the row | `initFlow` | **DOM** |
| `wirePaste` *local* | 155 | `(sfx: string, run: (txt: string, header?: boolean) => string[] \| null): void` | Wire one paste box: open / close, the "first row is a header" guess (a manual choice wins), and Import. Lines to look at again stay listed in the box | `initFlow` | **DOM** |
| `initFlow` | 183 | `(): void` | Register the tab with ui/nav.js; wire the two tables, filters, add / copy buttons and paste boxes | `main.js` | **DOM** |

### `ui/labels.js`

Texts of the fixed parts of the page and of the header buttons.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `key` *local* | 11 | `(el: Element, attr: string): TextKey` | Value of a `data-i18n*` attribute as a text key | `applyStatic` | pure |
| `applyStatic` | 13 | `(): void` | Texts of the fixed parts of the page: `data-i18n*` attributes, `data-col` headers, title and language of the page, both language buttons, state labels | `main.js` | **DOM** |
| `refreshStateLabels` | 25 | `(): void` | Labels of the buttons that show / hide something, from the state they are in | `initFlow`, `applyStatic`, `applyTblCollapsed`, `initOrg`, `initPagePanel`, `initResult` | **DOM** |
| `docButtons` | 33 | `(): void` | Undo / Redo enabled while there are steps; red dot and tooltip on Save JSON while something is not in the file | `applyStatic`, `main.js` | **DOM** |

### `ui/landing.js`

Landing page and its popup.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `wait` *local* | 8 | `(ms: number): number` | A delay in ms, 0 when the user has turned animations off | `closeModal`, `chooseModule` | pure |
| `landingEnter` *local* | 19 | `(): void` | Landing shown: clear the choosing state; open the intro popup once per version (`ob_seen` ≠ `APP_VER`) and once per session, else replay the slide-in of the two halves | `initLanding` | **DOM** |
| `openModal` *local* | 27 | `(mode: 'intro' \| 'log' \| 'about'): void` | Open the popup in one of three layouts; blur + `inert` the landing behind it; focus the box itself (no focus ring) | `landingEnter`, `initLanding` | **DOM** |
| `closeModal` | 34 | `(): void` | Close the popup, remember `ob_seen = APP_VER`, lift blur / inert after the exit transition; after the intro the two halves slide in again | `openDraft`, `initLanding` | **DOM**, **LS** |
| `chooseModule` *local* | 46 | `(h: HTMLElement, m: View['mod']): void` | A half was clicked: it expands to the full width, then the module opens (at once under reduced motion) | `initLanding` | **DOM**, **view** |
| `initLanding` | 52 | `(): void` | Register the landing; wire the two halves, the popup and its keys | `main.js` | **DOM** |

### `ui/logo.js`

The SVG logo pasted by the user: shown as an isolated image, flattened for the PDF.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `parseSvg` *local* | 12 | `(s: string): SVGElement \| null` | Parse as `image/svg+xml`; null when it is not a well-formed SVG | `parseLogo` | pure |
| `parseLogo` *local* | 20 | `(code: string): Logo \| null` | Pasted SVG code → parsed root (missing `xmlns` added, own width/height dropped), aspect ratio and data URL; null when unreadable or without a size | `docLogo` | pure |
| `svgUrl` *local* | 37 | `(root: Node): string` | Serialise an SVG to a `data:image/svg+xml` URL | `parseLogo`, `logoImage` | pure |
| `docLogo` | 41 | `(code: string): Logo` | `parseLogo` remembering the last logo (the page is rebuilt on every keystroke) | `buildDocSvg`, `renderDPage` | pure (cache) |
| `logoImage` | 47 | `(logo: Logo, forExport: boolean, box: Record<string, number>): SVGElement` | The logo as an isolated `<image>`: on screen always the same element, so typing never reloads it; for the PDF a copy made of `flattenLogo` | `drawHead` | **DOM** (moves the element) |
| `flattenLogo` *local* | 56 | `(src: SVGElement): SVGElement` | Copy of the logo for svg2pdf, which re-reads the SVG and knows little CSS: `<style>` and `style=""` are parsed by the browser and written as attributes in the right order of precedence; scripts, event handlers, foreignObject, animations and every reference outside the file are dropped. Inner `put` | `logoImage` | pure (creates DOM) |

### `ui/nav.js`

Switching module and tab, and redrawing. Every screen registers itself here.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `addScreen` | 11 | `(name: string, s: AppScreen): void` | A screen registers itself: how to draw it, select in it, go to a place in it. That way ui/nav.js imports no screen | `initFlow`, `initLanding`, `initOrg`, `initPagePanel`, `initRules`, `initVline` | **view** |
| `renderTab` | 18 | `(which: View['tab'], opened?: boolean): void` | Draw one tab of the flow module and clear its out-of-date flag; `opened` = it has just been opened | `renderAll`, `showTab` | **DOM**, **view** (`staleTabs`) |
| `renderAll` | 21 | `(): void` | **The full redraw** (`port.draw`): mark every tab as out of date, then draw only the open module / tab; the others are drawn when opened | `openDraft`, `pickBox`, `main.js` | **DOM**, **view** (`staleTabs`) |
| `showTab` | 27 | `(which: View['tab']): void` | Switch tab of the flow module (+ `<html data-tab>` for the print rules); draw it only when something changed since it was last drawn | `showModule`, `initNav`, `issueView`, `gotoCell` | **view** (`V.tab`), **DOM** |
| `showModule` | 37 | `(m: View['mod']): void` | Switch module: landing, flow module or page; keeps `location.hash` in step | `openDraft`, `chooseModule`, `initNav`, `main.js` | **view** (`V.mod`), **DOM** |
| `moduleFromHash` | 50 | `(): View['mod']` | Module named by `location.hash` (`#doc` / `#flow`), else landing | `initNav`, `main.js` | pure |
| `select` | 53 | `(id: string \| null, focus?: boolean): void` | Select a box on the open screen (`port.select`) | `main.js` | **view** (`V.sel`), **DOM** |
| `goTo` | 56 | `(tab: View['tab'], ...where: string[]): void` | Ask a screen to go to a place in it: a row, a cell | `issueView` | **view**, **DOM** |
| `initNav` | 58 | `(): void` | Wire the tab buttons, the address (`#doc`, `#flow`) and the way back to the landing | `main.js` | **DOM** |

### `ui/org.js`

Chart tab: canvas, panel, hierarchy table.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `nodeEl` *local* | 17 | `(id: string): HTMLDivElement` | One box of the canvas (level colour, ★, branch badge, texts, +N collapsed pill), without its position and state classes; wires click / double click → `select`, pill → `toggleCollapse` | `renderCanvas` | pure (creates elements) |
| `nodeMark` *local* | 39 | `(id: string): string` | Everything `nodeEl` reads: while it is the same, the box keeps its element | `renderCanvas` | pure |
| `fadeDeleted` *local* | 45 | `(cv: HTMLElement): void` | The box just deleted fades out where it was, then removes itself | `renderCanvas` | **DOM**, timer |
| `renderCanvas` | 51 | `(L: ChartLayout): void` | The canvas: one SVG path per connector and one `.node` per visible box, both kept between draws; position, `.sel` and one-shot animation classes are patched on the kept elements. Then zoom and minimap | `drawOrg`, `redrawBoxes` | **DOM**, **view** |
| `renderPanel` *local* | 90 | `(): void` | Panel of the selected box: hint, or fields, level, headcount, ★, branch and actions, each wired to an operation of app/ | `drawOrg`, `pickBox` | **DOM** |
| `unfocus` *local* | 148 | `(): void` | Show the whole chart again and keep the box in view | `renderPanel`, `initOrg` | **undo**, **DOM** |
| `renderTable` *local* | 162 | `(L: ChartLayout): void` | Hierarchy table with fixed-width columns. The frame is rebuilt only when the columns change; otherwise only cells with a different text are written, so the scroll position stays. Draws nothing while the section is collapsed | `applyTblCollapsed`, `drawOrg`, `redrawBoxes` | **DOM** |
| `applyTblCollapsed` *local* | 181 | `(): void` | Fold or unfold the hierarchy table; draws it when it is opened | `initOrg` | **DOM** |
| `drawOrg` *local* | 189 | `(): void` | Draw the whole tab; a selected box that is no longer visible is let go | `initOrg` | **DOM**, **view** |
| `redrawBoxes` *local* | 195 | `(): void` | While typing in the panel: canvas and table only, the panel and its cursor stay | `renderPanel` | **DOM**, **view** |
| `pickBox` *local* | 199 | `(id: string \| null, focus?: boolean): void` | Select a box: patch classes and panel when it is on the canvas already; a new box pops in with a full redraw | `nodeEl`, `initOrg` | **view** (`V.sel`), **DOM** |
| `applySelDom` *local* | 205 | `(): void` | Patch `.sel` on canvas nodes and minimap rects in place, then replay `.flash` on the selected node | `pickBox` | **DOM** |
| `initOrg` | 214 | `(): void` | Register the tab; wire dragging the background, the toolbar and the hierarchy table | `main.js` | **DOM** |

### `ui/page.js`

The page on the screen: drawing, zoom, print warning.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `renderDoc` | 14 | `(): void` | Draw the page into `#docPage` at the current zoom (the SVG element stays the same between draws); update the zoom label and the print warning | `abortRowDrag`, `moveRowDrag`, `endRowDrag`, `cancelRowDrag`, `renderDPanel`, `renderDPage`, `renderDNotes` and 3 more | **DOM** |
| `printedPt` *local* | 24 | `(): number` | Real size on paper, in points, of the text in the boxes (base size × shrink-to-fit scale) | `docIssue` | pure (reads `docView`) |
| `docIssue` | 26 | `(): { tag: string, note: string }` | Will the page print badly? Text below `MIN_PRINT_PT` (with advice that fits the page: larger paper, landscape, stacking, automatic height) or a chart cut off by the page | `renderDocNote`, `docNoteTail`, `docPrint` | pure |
| `renderDocNote` | 37 | `(): void` | Show or hide the warning on the toolbar and in the Page panel | `renderDoc`, `renderDPage` | **DOM** |
| `docNoteTail` | 42 | `(): string` | The warning again, for the toast after a PDF download | `docPdf` | pure |
| `applyDZoom` *local* | 50 | `(): void` | Apply screen zoom by resizing the page SVG (nothing is redrawn; may exceed the paper when `autoH`); update the % label | `renderDoc`, `dZoomTo`, `dZoomStep` | **DOM** |
| `dFitScale` *local* | 55 | `(): number` | Scale at which the whole page (real height) fits the viewport | `clampDZoom`, `dZoomFit` | pure (reads DOM) |
| `clampDZoom` *local* | 60 | `(z: number): number` | Clamp page zoom to [0.15, 4]; a very long automatic page may go down to the fitting scale | `dZoomTo`, `dAnimateZoomTo` | pure (reads DOM) |
| `dZoomTo` | 65 | `(z: number): void` | Page zoom at once (ends a running animation) | `dZoomFit` | **view** (`dzoom`), **DOM** |
| `dZoomFit` | 66 | `(): void` | Fit the whole page (real height) into the viewport | `initPage`, `initPagePanel` | **view**, **DOM** |
| `dAnimateZoomTo` *local* | 73 | `(nz: number, ax?: number, ay?: number): void` | Smooth page zoom around a point of the viewport, as on the chart tab | `initPage` | **view** (`dzoomAnim`) |
| `dZoomStep` *local* | 81 | `(): void` | One animation frame: ease 30 % toward the target, keep the anchor point fixed, loop until done | `dAnimateZoomTo` | **view**, **DOM** |
| `initPage` | 92 | `(): void` | Wire the zoom buttons, the wheel and the print warning | `main.js` | **DOM** |

### `ui/pagedrag.js`

Mouse on the page: select, drag a box to another row, pan.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `startRowDrag` *local* | 15 | `(id: string, e: PointerEvent): RowDrag` | Start dragging a box between rows: remember where it was | `initPageDrag` | **view** |
| `abortRowDrag` | 21 | `(): boolean` | Ctrl+Z while the mouse is held: the drag dies at once. True when the box had already moved; then cancelling the drag is all undo does | `step` | **view**, **DOM** |
| `moveRowDrag` *local* | 30 | `(d: RowDrag, e: PointerEvent): void` | After 6 px, pointer → target row (never above the natural row) → PREVIEW only (`V.rowDrag`), drawn with row guides; the document is not touched while dragging | `initPageDrag` | **view**, **DOM** |
| `endRowDrag` *local* | 40 | `(d: RowDrag): void` | Release: exactly ONE `setRowShift` when the row changed (one undo step); dropped on the original row → nothing is written, only the guides disappear | `initPageDrag` | **undo**, **DOM** |
| `cancelRowDrag` *local* | 48 | `(d: RowDrag): void` | The pointer was taken away: drop the preview, the document was never touched | `initPageDrag` | **view**, **DOM** |
| `initPageDrag` | 54 | `(): void` | Wire the pointer on the page: select, drag a box, drag the background | `main.js` | **DOM** |

### `ui/pagedraw.js`

Draws the printed page as SVG in mm.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `docColors` *local* | 19 | `(): { ĐB: string, CC: string, T1: string, T2: string, T3: string, T4: string, T5: string, T6: string, T7: string, T8: string }` | Level → fill colour of the chosen scheme | `buildDocSvg` | pure |
| `docFont` | 20 | `(): DocFont` | Font entry of the document (CSS stack for the screen, alias used inside the exported SVG / PDF, name to ask for on the user's computer) | `buildDocSvg`, `docPdf` | pure |
| `docT` *local* | 23 | `(k: TextKey): string` | A text PRINTED on the page, in the language of the document (`D.doc.lang`), not of the viewer | `docLevelName`, `drawHead` | pure |
| `docLevelName` *local* | 25 | `(L: string): string` | Legend label: ĐB/CC translated, T1… as is | `drawHead` | pure |
| `wrapText` *local* | 28 | `(str: string, maxW: number, size: number, weight: string, style: string, fam: string): string[]` | Word-wrap (breaking over-long words by character), keeping user line breaks | `fitLines`, `boxContent`, `drawHead`, `descLines` | pure |
| `fitLines` *local* | 50 | `(str: string, maxW: number, size: number, minSize: number, maxLines: number, weight: string, style: string, fam: string): { lines: string[], size: number }` | Wrap; if more than `maxLines` shrink the font step-wise down to `minSize`; at the minimum keep wrapping (extra lines) — text is never truncated | `boxContent`, `drawHead` | pure |
| `boxContent` *local* | 62 | `(n: Frozen<OrgNode>, fam: string, W: number): { dept, title, person, contentH: number, scale: number }` | Text blocks of one box inside the fixed height: dept ≤2 lines then shrink; title (+ level unless `hideLv`) 1 line then shrink; person = every entered line wrapped; if the total still overflows, all three blocks shrink together until they fit — the box never grows | `drawBox` | pure |
| `svText` *local* | 80 | `(parent: Element, x: number, y: number, str: string, o: TextStyle): SVGElement` | SVG `<text>` with size/weight/style/anchor; underline drawn as a real `<line>` (svg2pdf ignores `text-decoration`) | `drawHead`, `drawBox`, `drawDesc`, `buildDocSvg` | pure (creates elements) |
| `newPage` *local* | 93 | `(): PageDom` | An empty page with its layers, bottom to top: paper, header blocks, connectors, arrow heads, boxes, descriptions | `buildDocSvg` | pure (creates elements) |
| `drawHead` *local* | 101 | `(P: { w: number, h: number }, fam: string, COL: Record<string, string>, logo: Logo \| null, forExport: boolean): PageDom['head']` | Everything above the chart: logo (8 mm, top left), title (wraps, then shrinks), document-code block, notes, level legend. `blocks` = the areas the chart has to avoid | `buildDocSvg` | pure (creates elements) |
| `drawBox` *local* | 172 | `(id: string, x: number, y: number, hc: string, fam: string, COL: Record<string, string>): SVGElement` | One box: level colour, the three texts centred, note badge, headcount. A new field read here must join the box mark in `buildDocSvg` | `buildDocSvg` | pure (creates elements) |
| `arrowPath` *local* | 199 | `(pts: number[][]): string` | Arrow head at the end of a connector as a filled path (svg2pdf prints no markers) | `buildDocSvg` | pure |
| `descLines` *local* | 206 | `(text: string, fam: string): DescLine[]` | Wrapped lines of a description; a line starting with `#` is a heading | `buildDocSvg` | pure |
| `drawDesc` *local* | 215 | `(id: string, x: number, y: number, height: number, lines: DescLine[], fam: string): SVGElement` | One description block | `buildDocSvg` | pure (creates elements) |
| `buildDocSvg` | 229 | `(forExport: boolean, font?: DocFont): { svg: SVGElement, view: PageView }` | **Core of the module**: the page in mm. The chart starts right under the title and is pushed down only when a box (with badge) or a connector would touch the header blocks; fit-to-page (width only when `autoH`), page height grown to the content when `autoH`, row guides while dragging. On screen the same page is kept and only what differs is redrawn (`keyed`; a moved box only changes its `transform`); for the PDF everything is built new, with `font` = the set loaded for it. Returns the page and its measures | `renderDoc`, `docPdf` | **DOM**, **view** (the kept page) |

### `ui/pagepanel.js`

Chart Layout module: box panel and page panel.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `renderDPanel` | 17 | `(): void` | Panel of the selected box: department / title (+ show-level toggle), one person per line, level, headcount, note letter, stacking, ▲▼, description, add / reorder / delete | `endRowDrag`, `renderDNotes`, `drawBoxAndPage`, `drawNotes`, `renderDocAll` | **DOM** |
| `renderDPage` | 71 | `(): void` | Panel of the page: paper, orientation, automatic height, font, colours, language of the printed labels, title, logo (pasted SVG), document-code fields, notes, what to show | `renderDocAll` | **DOM** |
| `renderDNotes` *local* | 129 | `(): void` | Rows of the notes (letter + text + delete) in that panel | `renderDPage`, `drawNotes` | **DOM** |
| `drawBoxAndPage` *local* | 144 | `(): void` | Page and box panel | `renderDPanel`, `dSelect` | **DOM** |
| `drawNotes` *local* | 145 | `(): void` | After a change of the notes: their rows, the page and the letters in the box panel | `renderDPage`, `renderDNotes` | **DOM** |
| `renderDocAll` | 146 | `(): void` | Draw the whole module: page, box panel, page panel | `initPagePanel` | **DOM** |
| `dSelect` | 148 | `(id: string \| null, focus?: boolean): void` | Select a box on the page: `flash` for one already there, `pop` for a new one, then page and box panel | `initPageDrag`, `initPagePanel` | **view** (`V.sel`), **DOM** |
| `initPagePanel` | 156 | `(): void` | Register the module; wire its toolbar and folding sections | `main.js` | **DOM** |

### `ui/print.js`

Printing and the PDF download.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `setPrintPage` *local* | 15 | `(): void` | Before every print (button, Ctrl+P, browser menu): `@page` = the document's paper in the layout module, A4 landscape in the flow module, plus the scale of the chart / vertical tree / hierarchy table (`--pz`, `--pvz`, `--ptz`) | `docPrint`, `initPrint` | **DOM** |
| `docPrint` | 27 | `(): void` | Set the paper size and open the print dialog; afterwards repeat the print warning, if any | `initPrint` | **DOM**, print dialog |
| `docPdf` | 32 | `(): Promise<void>` | Download the page as a vector PDF at its real size: running dots on the button; fonts = the real local font when `loadLocalFont` delivers it, else Liberation, registered with the browser and embedded under the same alias; unreadable local bytes → once more with Liberation; the toast says which font was embedded, or that the network failed. Inner `draw` | `initPrint` | **DOM**, **DL** |
| `initPrint` | 55 | `(): void` | Wire Print, Download PDF and the event before printing | `main.js` | **DOM** |

### `ui/result.js`

Approval Flow tab, output: result table, explanation of each cell, rule check.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `renderFlowResult` | 25 | `(animate?: boolean): void` | Result table (group or FC view): `flowBlocks` filtered by `#resFilter`, at most `RES_ROW_CAP` rows, cells via `resolveRow` + `stepText` (red `.miss` = approver missing, `.dash` = no such step), unassigned-FC row, rule check; `<thead>` + one `<tbody>` per block (repeating header and unsplit blocks when printed). A block whose texts did not change keeps its element, and the scroll position stays; first 30 rows get a staggered `.rise` when `animate` | `groupRow`, `dropGroup`, `fcRow`, `dropFc`, `renderFlow`, `initFlow`, `refreshFlowResultSoon` and 1 more | **DOM** |
| `resBlock` *local* | 66 | `(b: FlowBlock): HTMLTableSectionElement` | One block (group, or group × CIG, or FC) of the result table | `renderFlowResult` | pure (creates elements) |
| `resTail` *local* | 80 | `(lines: string[][], cols: number): HTMLTableSectionElement` | Last lines of the result: rows left out by the cap, FCs without a group | `renderFlowResult` | pure (creates elements) |
| `explainCell` *local* | 92 | `(e: MouseEvent): void` | Hovering a result cell: fills its tooltip with `whyText`, only when asked and again after every redraw: the same approver may now come from another rule | `initResult` | **DOM** |
| `renderCheck` *local* | 103 | `(S: ApprovalState): void` | The rule-check button (colour, count) and, when open, the list above the table | `renderFlowResult`, `issueView`, `initResult` | **DOM** |
| `issueView` *local* | 118 | `(S: ApprovalState, x: RuleIssue): IssueView` | One issue as text, chips that jump to rows / cells, and an optional action button | `renderCheck` | pure (creates handlers) |
| `checkRow` *local* | 133 | `(v: IssueView, bad: boolean \| undefined): HTMLElement` | DOM of one line of the list (at most `CHECK_CHIPS` chips, then "+n") | `renderCheck` | pure (creates elements) |
| `initResult` | 145 | `(): void` | Wire the result table: filter, explanation on hover, copy, view by group / FC, rule check | `main.js` | **DOM** |

### `ui/rules.js`

Flow Rules tab: matrix, role boxes, CIGs, mode switch.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `renderMatrix` *local* | 17 | `(): void` | 5 flows × 6 steps: locked BMO cells, chips, drop targets; own cells of a CIG in yellow with ↺; notes "Missing: …" and "changed by CI-…" | `renderCigs`, `renderRules` | **DOM** |
| `chipTip` *local* | 68 | `(rb: Frozen<RoleBox> \| FixedBox \| null, inherited: boolean): string` | Tooltip of a chip: full text of the box, plus "follows Common" when it does | `chipEl`, `patchRoleChips` | pure |
| `chipEl` *local* | 70 | `(flow: Flow, col: Step, scope: Scope, cell: Frozen<Cell>, inherited: boolean): HTMLDivElement` | One chip (scope label that cycles, ✕, title / person, "BMO below approves" tick for chart boxes with a ★ below, one-shot animation); faded when a CIG shows an inherited cell | `renderMatrix` | pure (creates elements) |
| `patchRoleChips` *local* | 106 | `(rb: Frozen<RoleBox>): void` | Rewrite the chips of a role box while it is being typed in; the cursor stays | `renderRolePalette` | **DOM** |
| `cardTop` *local* | 121 | `(rid: string, name: string, tag: string): HTMLDivElement` | First row of a palette card: drag handle, name, kind and number of cells using it | `fixedCard`, `renderRolePalette` | pure (creates elements) |
| `fixedCard` *local* | 132 | `(rid: string, cls: string, name: string, hint: string): HTMLDivElement` | Card of a fixed box that cannot be deleted | `renderRolePalette` | pure (creates elements) |
| `renderRolePalette` *local* | 139 | `(): void` | Palette: the fixed cards ("Vertical line of BMO" in vertical-line mode, "No such step" in both), then the role boxes (drag, usage, delete, fields) | `renderRules` | **DOM** |
| `fillRolePick` *local* | 176 | `(): void` | "From chart" picker: all org boxes sorted by name | `renderRules` | **DOM** |
| `renderModeToggle` *local* | 192 | `(): void` | Patch mode buttons' active state + note | `renderRules` | **DOM** |
| `renderCigToggle` *local* | 200 | `(): void` | Scenario buttons; rebuilds only when CIG list changed, otherwise patches labels/active in place (prevents pressed-button "bounce"); note and "Follow Common everywhere" depend on `ownCount` | `renderCigs`, `renderRules` | **DOM** |
| `renderCigs` *local* | 226 | `(): void` | CIG table: code, name, delete | `renderRules` | **DOM** |
| `renderRules` | 250 | `(): void` | Redraw the whole tab: mode / CIG toggles, CIG table, matrix, palette, picker | `renderCigToggle`, `initRules` | **DOM** |
| `gotoCell` *local* | 253 | `(cig: string, flow: Flow, col: Step): void` | From the rule check to the cell to fix: right rule table, scrolled into view, outlined | `initRules` | **view**, **DOM** |
| `initRules` | 259 | `(): void` | Register the tab; wire mode buttons, "Follow Common everywhere", add buttons and folding sections | `main.js` | **DOM** |

### `ui/shell.js`

Shared by all modules: header buttons, shortcuts, what happens before the page closes.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `focusMark` *local* | 15 | `(): () => void` | Remember the field being typed in (by id, by table row, or by container + position) and return a function that puts the cursor back after a redraw | `step` | pure; the returned function: **DOM** (focus) |
| `step` *local* | 31 | `(go: () => void): void` | One step of undo / redo from the keyboard or a button: during a row drag it cancels the drag only; otherwise the cursor goes back where it was | `initShell` | **undo**, **DOM** |
| `initShell` | 37 | `(): void` | Wire the header (Undo, Redo, Save, Open, language), the shortcuts, and what happens before the page closes: write the draft, warn when unsaved | `main.js` | **DOM** |

### `ui/vline.js`

Vertical Line tab.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `vtext` *local* | 14 | `(el: HTMLElement, n: Frozen<VNode>): void` | Texts of one person on the vertical tree | `renderVline`, `patchVNodeText` | **DOM** |
| `renderVline` *local* | 23 | `(): void` | Draw the tree: connectors, boxes (cyan = typed by hand, paper = imported, with ★), and refresh the import list | `initVline` | **DOM** |
| `vselect` *local* | 56 | `(id: string \| null): void` | Select a person: patch classes and the panel | `renderVline`, `initVline` | **view** (`V.vsel`), **DOM** |
| `renderVPanel` *local* | 63 | `(): void` | Panel of the selected person: hint, or 3 fields (read-only when imported) and actions | `vselect`, `initVline` | **DOM** |
| `patchVNodeText` *local* | 95 | `(id: string): void` | Rewrite one box while it is being typed in; the cursor stays | `renderVPanel` | **DOM** |
| `typeName` *local* | 101 | `(): void` | Cursor into the first field of the panel: whoever was just added gets typed in | `renderVPanel`, `initVline` | **DOM** |
| `fillVImportPick` *local* | 103 | `(): void` | Import dropdown = ★ boxes not yet on the tree | `renderVline` | **DOM** |
| `initVline` | 120 | `(): void` | Register the tab; wire add, import and dragging the background | `main.js` | **DOM** |

### `ui/wintable.js`

Long tables that build only the rows in view.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `winTable` | 9 | `<T extends { id: string }>(tbId: string, o: { attr: string, cols: number, row: (x: T) => Row }): WinTable<T>` | A long input table. Above `WIN.min` = 200 rows only the rows in view (plus `WIN.spare` = 16 on each side) exist, the rest are gap rows of the right height; the row holding the cursor always stays. `set(list)` shows a list, `drop(item)` removes one row, `row(id)` scrolls to a row and returns it (null when it is not listed or the table is hidden) | `initFlow` | **DOM**, listeners |

### `ui/zoom.js`

Chart tab: zoom and minimap.

| Function | Line | Signature | Purpose | Used by | Side effects |
|---|---|---|---|---|---|
| `setWorld` | 9 | `(w: number, h: number): void` | Size of the drawn chart, before zoom | `renderCanvas` | **view** (`worldW`, `worldH`) |
| `applyZoomView` | 15 | `(): void` | Apply current zoom: sizer = world×zoom, canvas `scale()`, % label | `renderCanvas`, `fitZoom`, `zoomStep` | **DOM** |
| `fitScale` *local* | 21 | `(): number` | Scale at which the whole chart fits the viewport | `clampZoom`, `fitZoom` | pure (reads DOM) |
| `clampZoom` *local* | 24 | `(z: number): number` | Clamp to [0.2, 2]; a chart that does not fit at 20 % may go down to the fitting scale | `fitZoom`, `animateZoomTo` | pure (reads DOM) |
| `fitZoom` | 25 | `(): void` | Fit whole chart in viewport (instant; cancels pending animation) | `initZoom` | **view**, **DOM** |
| `animateZoomTo` | 39 | `(nz: number, ax?: number, ay?: number): void` | Set animation target (anchor-preserving); starts rAF loop if idle | `initZoom` | **view** (`zoomAnim`) |
| `zoomStep` *local* | 49 | `(): void` | One animation frame: ease 30% toward target, keep anchor, loop until <0.0015 | `animateZoomTo` | **view**, **DOM** |
| `scrollNodeIntoView` | 64 | `(id: string \| null): void` | Center a box in the viewport (zoom-aware) | `renderPanel`, `unfocus` | **DOM** (scroll) |
| `renderMinimap` | 79 | `(L: ChartLayout): void` | The minimap sizes itself to the chart aspect within a 200×150 budget; one kept rect per visible node | `renderCanvas` | **DOM**, **view** (`miniScale`) |
| `miniSel` | 97 | `(r: Element, on: boolean): void` | Outline of the selected box on the minimap | `applySelDom`, `renderMinimap` | **DOM** |
| `syncMiniView` *local* | 99 | `(): void` | Position viewport rectangle; auto-hide minimap when whole chart fits | `fitZoom`, `zoomStep`, `scrollNodeIntoView`, `renderMinimap`, `initZoom` | **DOM** |
| `initZoom` | 112 | `(): void` | Wire the wheel, the zoom buttons and the minimap | `main.js` | **DOM** |

---

## Notes & cleanup log

History of this inventory. File and function names below are those of the time.

The first pass of this inventory (commit `fe0ad60`) flagged the items below; all of them were cleaned up in the follow-up commit, so the tables describe the code **after** cleanup.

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

### Four layers of ES modules (v15)

| Change | Notes |
|---|---|
| 16 classic scripts sharing one global scope → 49 ES modules in `core/`, `platform/`, `app/` and `ui/`, plus `main.js` (entry point) and `boot.js` | Still no build step. The user sees no difference: old and new version were run side by side on the same random operations, files, screens and PDFs. |
| The document is one object with two handles, `W` to write (only in `core/`) and `D` to read | Replaces the globals `nodes`, `fcGroups`, `ruleGrids`… Writing it from a screen used to be a matter of discipline, now it is a red check. |
| View state (`sel`, `curTab`, `MOD`…) → `V`; file name, unsaved flag, draft id → `session` | Same values, same lifetime. |
| Commands and operations are separate functions: `core/` changes the data, `app/` wraps that in `mutate` and speaks to the user | For example `placeRole` and `dropRole`. |
| What a paste or a broken file has to say is data (`notes`, `DataError`), turned into sentences by `noteText` / `errText` | `core/` needs no dictionary. |
| `types.d.ts` + `tsc`, and `tests/layers.test.mjs`, run on every PR | See [ARCHITECTURE.md](ARCHITECTURE.md). |
