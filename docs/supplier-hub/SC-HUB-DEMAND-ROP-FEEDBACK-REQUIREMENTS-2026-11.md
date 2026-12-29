# SC Hub demand and ROP feedback requirements: the "Coret-coret demand ROP" workbook, November 2026

| Field | Value |
|---|---|
| Status | **[Proposed].** Drafted 2026-11-27 from the team's working workbook. Nothing here is ruled. The only built behaviour cited is DRF-11, which the existing build already carries. **Amended 2026-12-28:** DRF-D11 is ruled (CLO-8 BR-06). **Amended 2026-12-29:** the line on festive stock in section 2 is decided (CLO-8 BR-04) |
| Date | 2026-11-27 |
| Source | `Coret-coret demand ROP.xlsx`, SharePoint site FSE Laboratory, file id `9759FB48-7672-4E65-82BC-555C6364B5E4`; 27 sheets, 16 visible; downloaded 2026-11-27. Cited `[Sheet, row]` |
| Sheet author | Comments in the workbook carry Widara Novianti's name on six of eight cells, one threaded note reads "LT 4 pekan", and one comment is by Achmad Fahlevi |
| Current state read | `main` at `7739e38b`; `BUILD-GAP.md` 3.44, `BACKLOG.md` 3.03 (3.05 adds this file's rows) and the called-out rows. Code cited only where a row names it |
| Covers | DRF-1 to DRF-39 (section 3), decisions DRF-D1 to DRF-D12 (section 4), backlog **BL-374 to BL-424** |
| Covers not | The workbook's own data extracts (BOM, LTP, SAP movements) are inputs, not requirements. Team actions outside SC Hub are listed in section 5 |
| Open questions | 12, in section 4. Each is a workbook question the sheets leave open and only the Material Planning team or the Supply Lead can answer |
| Ruling groups | Section 8: three tranches, not one batch |
| Verification | 2026-11-27 on the running branch build (`feat/drf-supplier-wave3-2026-11`, `a6cf39f0`): nine rows checked, verdicts in section 2b. Nothing is merged |

**Tags.** [Q SCHUB, item n] = the workbook's numbered question, quoted in Indonesian; one row is unnumbered and is cited by its Excel row. [OSI Method], [Logic OSIp], [SAP], [LTP & Buffer], [Threshold Warning], [Simulasi DA], [Simulasi PCEB], [Simulasi SSTP] = sheet citations. [BG] = `BUILD-GAP.md` row. [BL-nn] = a backlog row on `main`. [My call] = an interpretation I made where no source settles the meaning; the alternative is in section 6.

**New IDs.** Requirements DRF-n; decisions DRF-Dn. Backlog rows BL-374 to BL-383 and BL-423 to BL-424 are decisions (section 1 of `BACKLOG.md`); BL-384 to BL-422 are build or answer rows (section 4l). No ID is reused.

---

## 1. What the workbook is

The file is the demand and ROP transformation's live working file, not a signed requirement. It holds three kinds of content, and each kind converts differently.

| Sheet | State | Rows | What it holds | Converts to |
|---|---|---|---|---|
| **Q SCHUB** | visible | 33 | **29 numbered questions on the SC Hub prototype**, each with View and Tab columns that match the app (PTI and Supplier) | DRF-1 to DRF-29 and DRF-39; BL-384 to BL-412, BL-422; decisions DRF-D4 to DRF-D8 and DRF-D12 |
| OSI Method | visible | 49 | The order-method matrix: 7 levels, order/supply/inventory method per level, demand and capacity characteristics, and 18 numbered transformation notes | DRF-38; decisions DRF-D1, DRF-D2 |
| Logic OSIp | visible | 51 | Level definitions, ROP Order and ROP fisik breakdowns, a W40–W44 milestone strip, and a 6-item TTD list | DRF-30, DRF-37; decisions DRF-D9, DRF-D10 |
| SAP | visible | 150 | Eksis vs "to be" stock definitions, process-order treatment per level, and the **MoM 17/11/26** five points | DRF-32, DRF-34, DRF-35; decisions DRF-D3, DRF-D9, DRF-D10 |
| LTP & Buffer | visible | 23 | Protection and strategic buffer formulas, and the request for an on/off switch per activity | DRF-31, DRF-33; decision DRF-D11 |
| Threshold Warning | hidden | 28 | Z-score table and the overstock rule: stock age against lead time plus a threshold, with actions | DRF-36 |
| Simulasi DA / PCEB / SSTP (4 visible, 2 hidden) | visible | 41–98 | Worked examples of DA, ROP Order, PR and OSPO for three materials, incl. the DA adjustment rule and feedstock carry-over choices | Section 2 (confirms current build); no new row |
| Simpulan Order Method | hidden | 4,303 | The classification output: every component mapped to an order method, with CV, capacity, SADR and ABC class | Context only |
| ZPPE007, ZPPE007_1, ZPPE007_2, LTP | hidden | 8–3,510 | SAP movement and LTP extracts | Inputs |
| DB Supplier, Cap | visible | 10,798 | Supplier master: planner, MRP controller, category, capacity, lead times | Inputs |
| Kapasitas Supplier | visible | 3,434 | Machine-level weekly capacity per item | Inputs |
| BOM | visible | 11,523 | FG × component × weekly demand and production capacity | Inputs |
| LTP W32, LTP W33 | visible | 4,387 / 4,517 | Two weeks of LTP extracts | Inputs |
| Breakdown Material | visible | 334 | Training rundown, participant list, PIC per supplier, and a lead-time before/after example | Context |
| Mattelast, Contoh item, Insight, Simulasi DA (2) | hidden | 5–213 | Example calculations and an ABC-XYZ reference | Context |

**Where the questions come from.** `Q SCHUB` opens with "List pertanyaan SC Hub". The View and Tab columns name the exact screens: PTI Purchase Order, Supplier To-do > Stock, Supplier Stock, Supplier Foresight commitments, Supplier Feedstock reconcile, Supplier Capacity, Supplier Orders, PTI This Week > Data Health, PTI What to order, PTI Make Warehouse Room, PTI Alerts, PTI Stock simulation. That addresses the product directly.

**Where the rules come from.** The model sheets record the team's own design work: level-based order methods, buffers, coverage and process-order treatment. They bind the OSIP engine that feeds SC Hub. Some are already built in the hub (section 2).

---

## 2. What the sheets confirm about the current build

These passages match built behaviour. No backlog row is raised for them. Where a passage could be read as a change, the row below names it.

| Sheet statement | Current build | Evidence |
|---|---|---|
| "PR dari SAP (PO) < DA → update DA di akhir pekan. PR dari SAP (PO) > DA → review DA" [Simulasi DA, rows 40–41] | DA versions mark a published DA out of date when an input moves it | [BL-268], built MR !102 |
| "DA = PO" [Simulasi DA row 40] | DA is the planning signal; physical deliveries go through call-offs | [BG] REQ-E06; DRC-2, built |
| "Feedstock reconcile … jika ya → ubah DA W37, jika tidak → masukkan ke DA W36" [Simulasi PCEB rows 59–61] | PO On Hold carries the end-of-period choice, and the feedstock grace is 14 calendar days | [BL-271], [BL-347] |
| "Tidak ada end force … diganti istilahnya menjadi PO on hold dengan 3 decision dari supplier diakhir period" [Simulasi SSTP row 98] | PO On Hold with planner suggestion and supplier choice at end of grace | [BL-271], built MR !100/!117 |
| "Max stock include festive" [Simulasi SSTP row 95] | Strategic buffer (CNY, festive) is part of ROP Order under model A. **Decided 2026-12-29 (owner):** season or event stock does not change PTI's max stock (CLO-8 BR-04) | [BL-339], built MR !170 |
| "Liability serap dalam bentuk feedstock boleh" [Simulasi SSTP row 96] | Feedstock liability rule and the max-stock cap | DRC-15a/15b |
| Expiry date mandatory for RM [Q SCHUB item 6] | Raw material with stock on hand above 0 requires batches, each with an expiry date; packaging optional | [BL-289], built MR !113 |
| "Download template" exists beside upload [Q SCHUB item 7 context] | Download template and Upload template sit in the Stock header | [BL-290], built MR !113 |
| "PO On Hold better dimasukkan ke interface forecast ini" is asked [Q SCHUB item 13] | PO On Hold exists on its own surface, not in Foresight commitments | [BL-271]; see DRF-18 |
| Overstock rule with reschedule/cancel actions [Threshold Warning, rows 2–5] | Alerts cover stock against ROP, projected stock-out, coverage and commitment gaps; no overstock rule with reschedule/cancel actions | [BG] REQ-E08-05; see DRF-36 |

Two sheet rules are already superseded by later owner rulings and should not be re-decided: the protection buffer applies to materials at levels 5 to 7 under model A [BL-294 tip, BL-339], and PO On Hold is the standing outcome rather than an "end force".

---

## 2a. Population: who wrote this, and who tests it

The workbook records the Material Planning team's feedback. The authors are planners and the Supply Lead. The December supplier test runs suppliers. Only rows on the supplier view predict supplier behaviour. The PTI rows — DRF-12 to DRF-14, DRF-22 to DRF-29 and DRF-39 — do not.

Do not reuse the workbook's questions as a supplier test script. Several ask "where is this control", so changing the control in test week makes the answer stale. Fix the seed and the script before the test.

---

## 2b. Verification on the running build, 2026-11-27

These rows were checked in the app, not only in code. The build was branch `feat/drf-supplier-wave3-2026-11` at `a6cf39f0` (waves 1 to 4), served locally in Chrome at 1440×1000. The run logged no console errors. Screenshots are in `research/demand-rop-verification-2026-11/`, with the log in its `VERIFICATION.md`.

| Row | Verdict | What the screen shows |
|---|---|---|
| DRF-8 | Built | The stock form refuses batch quantities that miss stock on hand. The ASN line editor offers the material's available batches |
| DRF-11 | Built | The stock simulation freezes its header; Material and Supplier stay pinned at full right scroll |
| DRF-13 | Built on the PTI side | The PO panel's Order steps show Response, Confirmations, ASN, Goods receipt and Invoice, then the Lifecycle section |
| DRF-14 | Answered | The Overdue KPI states "Past requested delivery"; a row reads "+2d overdue"; the escalated panel names the unanswered deadline |
| DRF-22 | Answered | Data health opens with its decision line and names Uses and Next |
| DRF-23 | Answered | What to order opens with its purpose line inside a six-step strip; the Recommended orders note says a recommendation becomes a call-off only when a planner acts |
| DRF-31 | Built | The Event calendar states that the CNY and Typhoon windows switch the Material Buffer on, with a Set-a-window form and two windows in force |
| DRF-33 | Conflict | The built rule is model A: CEILING(uplift, production MPQ), uplift = LTP − the prior 3 months' average LTP, levels 5 to 7. The workbook writes (Avg LTP B − Avg LTP A) × 4 weeks |
| DRF-37 | Built | Safety stock targets carries both the Safety ROP Fisik and ROP Order columns with their tips |

---

## 3. Requirements

Each requirement names its source, the current state, what makes it done, and its backlog row. A question that only needs an answer on the page still costs copy, a tip, i18n and a test. Marked **Answer** below, it is a code change.

### 3a. Supplier Stock page

**DRF-1 — The "Confirm feedstock" action lands on its fields.**
**Source.** [Q SCHUB, item 5]. The sheet says the button is "quite redundant and does not go directly to the part that has to be filled". Its proposal: the click opens the "Feedstock to confirm" section with the fields ready, and Submit replaces a second Confirm.
**Current state.** The To-do > Stock row exists; the sheet reports the click does not move to the section.
**Done when.** One click from the To-do row opens the feedstock form focused, with no second confirm step, and a cancel returns to the To-do list.
**Backlog.** BL-384, closed 2026-11-30 in MR !222 (`dba25704`).

**DRF-2 — The supplier reorder point is pushed by the engine, not typed.**
**Source.** [Q SCHUB, item 6]. "Prefer langsung ditembak dari engine, karena harusnya treatmentnya sebagai database (tidak perlu selalu diupdate)".
**Current state.** The supplier stock entry carries ROP as a field the supplier updates [BG] REQ-E08-02, X-34.
**Done when.** The supplier sees ROP read-only with its last update, sourced from the engine's plan; the field leaves the stock form and the upload template. A supplier can still flag a wrong ROP as a question.
**Backlog.** BL-385. Blocked by DRF-D3, DRF-D9 and DRF-D10, and by the no-ROP fallback (DRF-D12). Ship the read-only display beside the field first, and remove the typed field only after the fallback is ruled.
**Amended 2026-12-03 (MFU-2, `SC-HUB-MOM-FOLLOW-UP-REQUIREMENTS-2026-12.md`).** The no-ROP fallback is ruled: "N/A" with the reason. The supplier's feedback path ("Flag as wrong") and the calculation explanation are BL-436.

**DRF-3 — A "Download request" control beside Upload template.**
**Source.** [Q SCHUB, item 7]: "Tombol download request di dekat upload template".
**Interpretation [My call].** The team wants to download the request PTI sent (what to confirm), not a second blank template, because Download template is already there [BL-290]. The alternative reading is a download of the supplier's submitted entries.
**Done when.** A button beside Upload template downloads the current stock or feedstock request for that supplier as a file the supplier can fill.
**Backlog.** BL-386. Blocked by a one-line confirmation from the team on the interpretation (section 6, my call 1). Do not build the control on the guess.

**DRF-4 — "ASN from principal" names where and when it is entered.**
**Source.** [Q SCHUB, item 10]: "Dan untuk ASN from principal, ini berarti inputnya pada saat apa ya? Dari eksplorasi belum ketemu tombolnya dimana."
**Current state.** The Stock table shows incoming split into in production and in transit [BG] REQ-E08-01; ASN entry lives on the shipment surfaces. No entry point is reachable from the Stock row the sheet refers to.
**Done when.** The Stock row links to the ASN entry for a principal shipment, with the entry step named, or the column is explained as read-only with its source feed.
**Backlog.** BL-387, closed 2026-11-30 in MR !222 (`dba25704`).

**DRF-5 — Rename "Expected production date" to "Next material availability date".**
**Source.** [Q SCHUB, item 22a]: "Ubah 'expected production date' menjadi 'next material availability date'."
**Current state.** The incoming confirmation carries a date field. The English label the team saw is close to the stock entry's production date [BG] REQ-E08-02. [My call]: the field is the incoming confirmation's date; if a second field exists, it is renamed too.
**Done when.** The label reads "Next material availability date" in EN and ID wherever the incoming date is shown, and the (i) tip defines it.
**Backlog.** BL-388, closed 2026-11-30 in MR !222 (`dba25704`).

**DRF-6 — Incoming entries can be recalled and edited, with a key identifier.**
**Source.** [Q SCHUB, item 22b]. Multiple entries exist in the upload file but not in the interface. The team wants recall, edit, and a key identifier for each entry, and that identifier in the mass-upload template.
**Current state.** One stock entry point with template and manual form [BG] REQ-E08-02; no per-entry identity on screen.
**Done when.** Each incoming confirmation row has an identifier, can be opened and edited after submit, and the same identifier appears as a template column.
**Backlog.** BL-389. Write state is session-only: a reload discards it, so the surface and the test script must say so.
**Decision.** Whether several entries per material per week are allowed, or one entry with several dates: DRF-D5.

**DRF-7 — Add MAD, ETA port and Ready to Deliver, with a mandatory matrix.**
**Source.** [Q SCHUB, item 22c]. MAD mandatory for PM Import and RM Direct Import; ETA port mandatory for RM import non-direct; Ready to Deliver for PM and RM local, and predicted for import.
**Current state.** Incoming detail has in-production and in-transit legs [BG] REQ-E08-01. None of the three fields exists.
**Done when.** The three fields exist on the incoming confirmation and in the template, mandatory exactly for the rows the sheet names, optional elsewhere, with one validation message per missing field.
**Backlog.** BL-390.

**DRF-8 — Warn when batch stock entries do not add up, and offer ASN batches as a dropdown. Status: already built.**
**Source.** [Q SCHUB, item 22d]. With 10K stock and 3K entered, the page must warn and require the remaining 7K. ASN batch selection comes from the entered batch numbers.
**Current state.** Built. The stock form refuses a batch total that misses stock on hand (`src/pages-v2/inventory/StockEntryPanel.jsx`, `inv.entry.error.batchTotal`), and the ASN line editor offers the material's available batches (`src/pages-v2/SupplierShipments/components/AsnLinesEditor.jsx`). Verified on the running build 2026-11-27.
**Done when.** The December test confirms both on screen; BL-391 closes.
**Backlog.** BL-391, closed 2026-11-30 (already built; verified on the app 2026-11-27). Write state is session-only.

**DRF-9 — Feedstock stays optional; unique feedstock is linked to OSIP.**
**Source.** [Q SCHUB, item 23]: "Dibuat tidak mandatory… Contoh unique feedstock = spring, blank web, cap. Perlu connect ke OSIP terkait ROP unique feedstock."
**Current state.** The feedstock confirmation is optional [BL-347]. No unique-feedstock flag exists.
**Done when.** Feedstock fields stay optional, a unique-feedstock flag exists per component, and the ROP for a unique feedstock follows the OSIP rule for it.
**Backlog.** BL-392. The OSIP rule itself is not defined in the workbook.

**DRF-10 — My Materials is for new SKUs only.**
**Source.** [Q SCHUB, item 16]: "My materials better ditiadakan fiturnya untuk SKU yang sudah eksis. Hanya bisa change name jika masih baru — baru akan diregistrasi di database SAP PTI."
**Current state.** The supplier My Materials tab submits trade names for approval [BG] REQ-E08-06.
**Done when.** An existing material shows its SAP code and name without an edit action; only a material not yet in SAP offers the name submission, and the page says it is pending SAP registration.
**Backlog.** BL-393.

**DRF-11 — Stock simulation keeps its header visible. Status: already built.**
**Source.** [Q SCHUB, item 8, second half]: "sama buat tabel yang di stock simulation, prefer untuk difreeze, susah kalau mau scroll2."
**Current state.** The page freezes its header and pins Material and Supplier since the 2026-11-10 feedback (`src/pages-v2/BuyerStockSimulation.jsx:271-277`). WeekGrid pins its label column elsewhere [BL-170]. Verified on the running build 2026-11-27: at full right scroll, Material and Supplier stay pinned.
**Done when.** The build is checked in the December test and BL-394 closes. Do not rebuild the freeze on WeekGrid.
**Backlog.** BL-394, closed 2026-11-30 (already built; verified on the app 2026-11-27).

### 3b. Purchase Orders and Orders

**DRF-12 — The PTI Purchase Orders list filters by supplier. Status: built on the branch, awaiting merge.**
**Source.** [Q SCHUB, item 1]: "Filter by supplier misal Sample Vitamins."
**Current state.** Built in wave 4 on `feat/drf-supplier-wave3-2026-11`: a Supplier select beside the date range, options from the rows, the choice in `?supplier=`. Verified on the running build 2026-11-27.
**Done when.** Merged and checked after deploy.
**Backlog.** BL-395, closed 2026-11-30 in MR !222 (`dba25704`).

**DRF-13 — A PO shows its life in one strip. Status: built on the PTI side.**
**Source.** [Q SCHUB, item 2] and [Q SCHUB, item 17]. The team writes the chain "order → response → confirmations → ASN → GR → invoice" and asks whether the view traces a PO to capacity, forecast and shipment.
**Current state.** The PO panel carries an Order steps strip (Response, Confirmations, ASN, Goods receipt, Invoice) and the Lifecycle section, both driven by the status rank (`src/pages-v2/BuyerOrders/utils.js`). Verified on the running build 2026-11-27. The supplier Orders sequence is not built.
**Done when.** The supplier surface carries the same chain; the PTI side is done.
**Backlog.** BL-396 stays open for the supplier surface. This one strip answers DRF-13 and DRF-15.

**DRF-14 — Two PO status rules are stated on the page. Status: answered.**
**Source.** [Q SCHUB, item 3] asks what date "Overdue 5 days" counts from. The unnumbered row under it asks what separates "Response approved" from "escalated".
**Current state.** The Overdue KPI states its basis, "Past requested delivery", and a row reads "+2d overdue". The escalated panel states that the supplier has not answered by a date. Verified on the running build 2026-11-27.
**Done when.** The December test confirms the wording; BL-397 closes.
**Backlog.** BL-397, closed 2026-11-30 as answered on the page.

**DRF-15 — The supplier Orders page explains the order of operations.**
**Source.** [Q SCHUB, item 18]: "Hubungan dan urutan untuk Purchase Orders - Call offs - Shipment & ASN - Goods Receipt bagaimana? Urutan pengisiannya bagaimana."
**Current state.** Each object exists on the supplier side; the sequence is not explained in one place.
**Done when.** The supplier Orders page carries a short numbered sequence (PO → call-off → ASN → receipt) with one sentence per step and a link to that step.
**Backlog.** BL-396 (merged). The supplier Orders page carries the same chain as the PTI strip; BL-398 closed into BL-396 on 2026-11-27.

### 3c. Foresight commitments, Capacity, Feedstock reconcile

**DRF-16 — "Your reliability" moves into "My Performance".**
**Source.** [Q SCHUB, item 11]: "Bagian your reliability better disatukan saja di bagian 'My Performance'."
**Current state.** The supplier Foresight commitments page carries a "Your reliability" panel [BL-253].
**Done when.** One performance panel holds the reliability measures, and the old panel is gone with its links redirected.
**Backlog.** BL-399, closed 2026-11-30 in MR !222 (`dba25704`).

**DRF-17 — A submit after zone confirmation has one clear path.**
**Source.** [Q SCHUB, items 12 and 13]. The team asks where "submit all" lands in the PTI view, and which control submits after the liabilities and capacity zones are confirmed.
**Current state.** Per-line and per-version acknowledgements exist [BL-372, [Proposed]]. The submit path after zone confirmation is not described on screen.
**Done when.** The page names the PTI destination of a submitted commitment, and shows one submit control after zone confirmation with its consequence stated.
**Backlog.** BL-400. The bulk "acknowledge all" part is already BL-372 and is not raised again.

**DRF-18 — PO On Hold appears in the forecast interface.**
**Source.** [Q SCHUB, item 13, last sentence]: "PO Onhold better dimasukkan ke interface forecast ini."
**Current state.** PO On Hold has its own surface [BL-271].
**Done when.** A supplier sees the PO On Hold lines that affect a period beside the commitment for that period, with a link to the full decision.
**Backlog.** BL-401 stays open: the panel is placed at page level in MR !222 (`dba25704`); the per-period join is not built.

**DRF-19 — Feedstock reconcile counts what has already been reconciled.**
**Source.** [Q SCHUB, item 14]. The team asks for alignment with PO On Hold and adjustment, and monitoring of how much feedstock is reconciled, "so that there is no double counting".
**Current state.** PO On Hold links to feedstock reconcile [BL-271]; the reconcile page has In grace and PO On Hold columns [BL-347]. No running reconciled total is recorded.
**Done when.** Each feedstock line shows quantity reconciled to date and quantity left, and the sum cannot exceed the liability it belongs to.
**Backlog.** BL-402. Write state is session-only.
**Amended 2026-12-03 (MFU-3, `SC-HUB-MOM-FOLLOW-UP-REQUIREMENTS-2026-12.md`).** The reconcile is weekly. The "Reconciled" mark, the weekly count and the reconcile action are BL-437, on top of this row.

**DRF-20 — "Closures" is explained on the capacity page.**
**Source.** [Q SCHUB, item 15]: "Closures maksudnya apa ya?"
**Current state.** Closures exist in supplier capacity weeks; a closure carries no LTP line [code read: `inventoryCommand.test.js`].
**Done when.** The Closures label carries a tip with the definition and its effect on capacity and LTP.
**Backlog.** BL-403, closed 2026-11-30 in MR !222 (`dba25704`).

**DRF-21 — A commitment-versus-latest-LTP view with exception actions.**
**Source.** [Q SCHUB, item 29]. Today the tab compares the supplier's confirmation with the demand anticipation shared earlier. The team asks for a new tab comparing the confirmation with the **latest LTP**, generating exception items with an action per RM and PM item.
**Current state.** Gap monitoring compares commitment against the published forecast [BG] REQ-E06-03.
**Done when.** The new view lists, per material and period, confirmation, latest LTP and the difference, ranks exceptions, and offers the existing actions (accept, request revision, move demand) per line.
**Backlog.** BL-404.

### 3d. PTI pages

**DRF-22 — The Data Health tab states its purpose and its update path. Status: answered.**
**Source.** [Q SCHUB, item 19]: "Ini tab-nya buat apa ya? Kalau mau update datanya, perlu klik yang mana."
**Current state.** The page opens with "Decision here: whether the input feeds are fresh and clean enough to plan on this week", with Uses and Next. It is read-only by design; each feed row names its owner and refresh, and the update happens at the feed. Verified on the running build 2026-11-27.
**Done when.** The December test confirms the wording; BL-405 closes.
**Backlog.** BL-405, closed 2026-11-30 as answered on the page.

**DRF-23 — What to order states what it creates. Status: answered.**
**Source.** [Q SCHUB, item 20]. The team asks whether the tab creates a PO or a call-off, how it differs from Recommended Orders and Below Demand Anticipation, where to create a PR, and why "Create draft call off" is there.
**Current state.** The page opens with its purpose line inside a six-step strip that names the neighbouring pages. The Recommended orders note says a recommendation becomes a call-off only when a planner acts; the draft lands on the supplier's open agreement, and the PR route is "Create a PR in SAP". Verified on the running build 2026-11-27.
**Done when.** The December test confirms the wording; BL-406 closes.
**Backlog.** BL-406, closed 2026-11-30 as answered on the page.

**DRF-24 — Stock coverage divides by LTP A, benchmarked to SAP SCC.**
**Source.** [Q SCHUB, item 25]: "prefer menggunakan coverage LTP A (bukan average). Benchmark ke SAP SCC."
**Current state.** Days of supply divides stock by demand, with the basis stated in a tip [BG] REQ-E08-01, CR-24.
**Done when.** The coverage figure uses LTP A as its demand basis, and the page names SAP SCC as the benchmark with the difference stated.
**Backlog.** BL-407.

**DRF-25 — An alert says when the gap starts, when the next incoming lands, and when recovery happens.**
**Source.** [Q SCHUB, item 26]. The team asks for those three dates on every alert.
**Current state.** Alerts carry rules and a risk class [BG] REQ-E08-05; the three dates are not fields.
**Done when.** Every stock and coverage alert shows gap start, next incoming date and recovery date, with the source of each date.
**Backlog.** BL-408.

**DRF-26 — Alert actions keep a knowledge base. [Proposed]**
**Source.** [Q SCHUB, item 26, last sentence]: "Perlu connect ke AI untuk knowledge management dari action yang bisa dilakukan & history yang sudah dilakukan."
**Interpretation.** The team wants each alert type to suggest the actions that worked before, drawn from the history of closed alerts. This is a proposal, not a ruled scope.
**Done when.** A closed alert records its action and outcome, and the alert detail shows past actions for the same rule and material.
**Backlog.** BL-409, [Proposed]. The AI part stays out until the history exists.

**DRF-27 — Confirm the stock simulation counts supplier-entered incoming.**
**Source.** [Q SCHUB, item 27]: "Need to check logic apakah sudah inclue dengan incoming yang diisi supplier atau belum."
**Current state.** Stock simulation shows PTI inbound in its own cell [BG] REQ-E08-08. Supplier-entered incoming is not stated.
**Done when.** One test proves whether supplier incoming is counted; the page says which inputs it counts, and any missing input is added or the gap is recorded.
**Backlog.** BL-410.

**DRF-28 — The performance dashboard can sort by supplier, material type and principal.**
**Source.** [Q SCHUB, item 28]: review the historical performance dashboard; sort by supplier, material type, principal.
**Current state.** Supplier performance pages exist with OTIF and CFOT definitions [BL-53]. Sorting by those three fields is not recorded.
**Done when.** The dashboard sorts and filters by supplier, material type and principal, with the choice kept in the page address.
**Backlog.** BL-411.

**DRF-29 — A PR from the hub can become an SAP PR.**
**Source.** [Q SCHUB, item 8, first half]: "Pada stock simulation muncul PR request, apakah nextnya bisa jadi pengajuan PR dari SCHUB juga? nanti di SAP-nya akan otomatis diberlakukan macam PR adhoc gt kah?"
**Current state.** Stock simulation offers "Create PO request" [BG] REQ-E08-08; nothing reaches SAP. The interface is ruled (BL-11) but not built.
**Done when.** The hub can submit a PR request to SAP and shows its SAP number and status, or the request stays in the hub with the copy step named.
**Backlog.** BL-412. Blocked by the SAP interface build.

**DRF-39 — Make Warehouse Room states what each scenario changes.**
**Source.** [Q SCHUB, item 21]: "Ketika kita pilih skenario2 ini, akan impact ke apa ya? Dan perlu ceknya kemana?"
**Current state.** The page exists as a step in the weekly cycle [code read: `FORECAST_PAGES.makeRoom`]. The effect of each scenario on the plan is not described on screen.
**Done when.** Each scenario names what it changes and where to check the result before it is chosen.
**Backlog.** BL-422. The logistics-operations feedback loop is DRF-D7.

### 3e. Engine and demand/ROP model (transformation; not part of the December supplier test)

**DRF-30 — ROP Order is shown by its six types.**
**Source.** [Logic OSIp, rows 29–34]. The sheet splits ROP Order into NPD, PIPO, contract and STC, regular ROP, strategic festive, and protection (the ambition gap between IR SL and IR DO). It splits ROP fisik into modal sharing, hybrid, festive and NPD.
**Current state.** ROP Order carries the buffers once under model A [BL-339]; the type breakdown is not a stored or shown dimension.
**Done when.** Each ROP Order figure carries its type, the types sum to the total, and the page can filter by type.
**Backlog.** BL-413.

**DRF-31 — A strategic buffer can be switched on for an activity window. Status: already built.**
**Source.** [LTP & Buffer, row 25]: "perlu ada capability untuk on/off adding strategic buffer based on activity", with the CNY W5–W6 example pulling five weeks forward.
**Current state.** The Event calendar (`/buyer/admin/event-calendar`) states that the CNY and Typhoon windows switch the Material Buffer on, with a Set-a-window form and two windows in force. BL-339 built it; verified on the running build 2026-11-27.
**Done when.** The December test confirms it; BL-414 closes.
**Backlog.** BL-414, closed 2026-11-30 (already built; verified on the app 2026-11-27).

**DRF-32 — Safety follows the level.**
**Source.** [SAP, row 39]: "Safety disesuaikan dengan level. Level 4 & 6 pakai fixed days. Level 3 pakai stdev."
**Current state.** The safety stock engine computes fill-rate safety stock with service tiers [BG] REQ-E14-04; the level-based switch is not stated.
**Done when.** The plan applies fixed-day safety to levels 4 and 6 and stdev safety to level 3, and the method is named on the material's detail.
**Backlog.** BL-415.

**DRF-33 — The protection buffer formula is confirmed. Status: conflict; a definition decision.**
**Source.** [LTP & Buffer, row 20]: "(Avg LTP B Sepanjang Lead Time) − (Avg LTP A Sepanjang Lead Time) × 4 weeks".
**Current state.** The app defines model A on the Capacity page: "Protection buffer = CEILING(uplift, production MPQ), uplift = LTP − average LTP of the 3 months before; never below 0. Levels 5, 6 and 7 only." The workbook writes a different formula. These are different definitions, not two bracket readings. Verified on the running build 2026-11-27.
**Done when.** The owner picks one definition, and the app and the workbook agree.
**Backlog.** BL-416, blocked by DRF-D11 (BL-423).
**Amended 2026-12-28 (CLO-8 BR-06, `SC-HUB-CALL-OFF-REQUIREMENTS-2026-12.md`).** The owner picked the LTP B − LTP A formula, times the cover weeks and never below 0, for every page. BL-423 is closed.

**DRF-34 — PIPO is recommended by the engine.**
**Source.** [SAP, row 145, MoM 17/11/26 point 1]: "PIPO → 20-ZB-03 masuk ke continuous review dulu sebagai trigger PIPO, baru 20-ND-03 masuk ke level 2 → keluar rekomendasi qty order PIPO by engine OSIP." Point 2: it depends on tagging changes from PIV and RND.
**Current state.** No engine recommendation of a PIPO quantity is recorded.
**Done when.** The engine recommends a PIPO order quantity for a 20-ZB-03 item under continuous review and moves it to level 2 after the order, with the tagging source stated.
**Backlog.** BL-417. Blocked by the PIV and RND tagging feed.

**DRF-35 — Discontinued materials leave the recommendations.**
**Source.** [SAP, row 147, MoM point 3]: "30-ND (MatFlow): Akan discontinue (One-shot/NFS + tag ZZCategory 06)."
**Current state.** No discontinued tag is read by the hub.
**Done when.** A material tagged One-shot/NFS or ZZCategory 06 produces no ROP recommendation and says why.
**Backlog.** BL-418. Needs the tag in the SAP master feed.

**DRF-36 — Overstock produces an action, not only a colour.**
**Source.** [Threshold Warning, rows 2–5]: stock age above lead time plus a threshold is overstock; with no OSPO it is PTI overstock (follow up internally), with OSPO it is supplier overstock (reschedule the PO), and the next step is cancel the PO.
**Current state.** Alerts cover stock against ROP and coverage [BG] REQ-E08-05. The overstock rule and its actions are not built.
**Done when.** An overstock alert names its case (PTI or supplier) and offers the action the sheet names, and the threshold is a setting.
**Backlog.** BL-419. The actions are commands, not page buttons: `t_pocancel_request` in `flows/poCancellation.flow.js` and `t_sapchange_mark` in `flows/sapChangeMark.flow.js`. Name the seat for each. The threshold value is an open question for the team.

**DRF-37 — Foresight shares both ROP calculations. Status: built.**
**Source.** [Logic OSIp, row 3, Timeline SC Hub W40–W44]: "Foresight: 1. Check ke foresight di sistem. 2. Share hitungan ROP fisik, ROP order."
**Current state.** Safety stock targets carries Safety ROP Fisik and ROP Order columns with their tips, and BL-196 computes both. Verified on the running build 2026-11-27.
**Done when.** The December test confirms it; BL-420 closes.
**Backlog.** BL-420, closed 2026-11-30 (already built; verified on the app 2026-11-27).

**DRF-38 — CV is refreshed quarterly, and transition items are tagged.**
**Source.** [OSI Method, note 13] "Update CV propose per 3 bulan quarterly"; [OSI Method, note 14] transition items need a PIV update so tagging is complete (the STC RO Clean Fresh R3 regular vs twin-pack R2 example).
**Current state.** CV is explained on the material detail [BL-342]; its refresh cadence is not set, and the transition tagging is a PIV action.
**Done when.** The hub states the CV window and its last refresh date, and the PIV team confirms the transition items' tags.
**Backlog.** BL-421. The tagging action belongs to PIV, not the hub.

---

## 4. Decisions

Each decision blocks the rows named beside it. None is answered in the workbook.

| ID | Decision | Owner | Blocks | Source |
|---|---|---|---|---|
| DRF-D1 | **Is the protection buffer for selected finished goods only?** The sheet asks the Supply Lead directly: "Protection buffer harusnya untuk selected FG kan?" Model A applies it to materials at levels 5–7; the question may be about FG-level selection instead | Supply Lead, Material Planner | DRF-33 (BL-416) | [OSI Method, row 7] |
| DRF-D2 | **What is the top-up threshold, and at what number does a top-up trigger?** "Untuk top up, threshold kapan perlu top up di angka berapa?" | Material Planner | DRF-30 (BL-413), exception-based level | [OSI Method, row 9] |
| DRF-D3 | **How long is demand pulled for coverage?** "Coverage demand ditariknya berapa lama? Modal sharing dan PO based berapa lama apakah 1 pekan?" This sets the divisor behind days of supply and the coverage alert | Material Planner | DRF-2 (BL-385), DRF-24 (BL-407), DRF-25 (BL-408) | [SAP, rows 149–150] |
| DRF-D4 | **What happens when only one of CAP, Fore and Ship is confirmed?** Does a partial set unlock anything, is the supplier reminded, and is there a limit? | Material Planner | DRF-13 (BL-396) | [Q SCHUB, item 4] |
| DRF-D5 | **Which direction does Stock ↔ Foresight run, and does the hub simulate a ready-to-use date?** "Apakah dari stock ke foresight?" with the reference to item 22 | Material Planner, IT | DRF-6 (BL-389), DRF-17 (BL-400) | [Q SCHUB, item 24] |
| DRF-D6 | **Does the typed stock question stay, or does low stock trigger a stock update request?** The sheet prefers the trigger: "jika stock below safety, maka mentrigger supplier isi stock daripada menjawab pertanyaan terpisah." Answers must reach the material planner and the expeditor | Material Planner | The stock question redesign (no build row until the ruling) | [Q SCHUB, item 9] |
| DRF-D7 | **What do the Make Warehouse Room scenarios change, and what does the planner see when logistics operations owns the warehouse?** | Material Planner, Logistics Operations | DRF-39 (BL-422) | [Q SCHUB, item 21] |
| DRF-D8 | **What are the alert criteria?** The sheet asks for defined criteria before the alert text is enriched | Material Planner | DRF-25 (BL-408) | [Q SCHUB, item 26] |
| DRF-D9 | **Which process orders enter ROP Order, and which are covered by stock on hand, per level?** The SAP sheet's Eksis-versus-To-be table gives one treatment per level, with a revision point | Material Planner | DRF-2 (BL-385); DRF-30 (BL-413); DRF-32 (BL-415) | [SAP, rows 26–31] |
| DRF-D10 | **How does the engine throttle ("ngeremnya gimana"), and why can the stock condition not be held at one time?** | Material Planner, Supply Lead | DRF-2 (BL-385); DRF-30 (BL-413) | [SAP, row 44] |
| DRF-D11 | **Which protection buffer definition is right?** **Ruled 2026-12-28 (owner): (average LTP B − average LTP A) × cover weeks, on every page (CLO-8 BR-06).** Model A, built: CEILING(uplift, production MPQ), uplift = LTP − the prior 3 months' average LTP, levels 5 to 7. The workbook: (Avg LTP B over LT − Avg LTP A over LT) × 4 weeks | Material Planner | DRF-33 (BL-416) | [LTP & Buffer, row 20]; verified on the app 2026-11-27 |
| DRF-D12 | **What ROP does the supplier see when the engine has none?** **Ruled 2026-12-03 (owner): "N/A" with the reason (SMD-D5, MFU-D3).** The fallback beside DRF-2 | Material Planner | DRF-2 (BL-385) | [Q SCHUB, item 6] |

---

## 5. Items outside SC Hub

These appear in the workbook and belong to other teams or to the Material Planning team's own process. They are recorded so nothing is lost, and no SC Hub backlog row is raised.

| Item | Owner | Why not the hub |
|---|---|---|
| SAP master data adjustment: PDT = leadtime delivery, MOQ = MDQ [OSI Method, row 10] | SAP team | Master-data change in SAP, not an app change |
| Tag every mapped item per the flowchart [OSI Method, note 3]; transition items via PIV [note 14] | Material Planning, PIV, RND | Tagging work on SAP material masters |
| Make the data-source list [note 15]; download and process delivery-frequency data [note 16] | Material Planning | Analysis work |
| Training pull, streamline, 5R, kaizen foundation [notes 9, 17] | Material Planning | Ways of working |
| Check why mapped items hold large stock (MOQ, leadtime) [note 18] | Material Planning | Analysis on the built data |
| Discuss with IT the transition from ad-hoc PO to auto release for contract type [Logic OSIp, row 49] | IT, Procurement | SAP scheduling-agreement process; links to BL-12 |
| Small discussion with representatives on whether the model makes sense and how to operate it [note 12] | Material Planning | Adoption step |
| Simulate monthly against daily numbers [note 11]; build the OSI simulation [note 10] | Material Planning | The workbook shows the simulation is manual today |

---

## 6. My calls

Each call is mine, taken where no source settles the meaning. The owner can overrule any of them; the row it affects is named.

1. **"Download request"** = download the request PTI sent, not a second blank template (Download template already exists, BL-290). Alternative: download the supplier's own submitted entries. Affects DRF-3 (BL-386).
2. **"Expected production date"** is the incoming confirmation's date field, not the PO shipping notice's expected completion date. Alternative: both fields are renamed. Affects DRF-5 (BL-388).
3. **"Closures"** = supplier plant closure periods, which remove capacity and carry no LTP line. Alternative: it is a stock or commitment closure reason. Affects DRF-20 (BL-403).
4. **Item 23 "dibuat tidak mandatory"** = feedstock stays optional, and the sentence is not about the new MAD/ETA/RTD fields (which item 22 makes mandatory by row type). Alternative: it makes feedstock mandatory for unique feedstock items. Affects DRF-9 (BL-392).
5. **"My Performance"** = the supplier performance panel on the performance page, not a new page. Alternative: a new merged tab. Affects DRF-16 (BL-399).
6. **The 17/11 MoM points** are decisions already taken by the team, so DRF-34 and DRF-35 are recorded as requirements with a tagging blocker, not as open questions. Alternative: treat them as still draft.
7. **The Q SCHUB "Validasi" column** is empty on every row. I read it as the team's own validation step, not as an answer to the questions.
8. **Item numbers: the sheet numbers its items 1 to 29 but one row (approved vs escalated) is unnumbered.** I keep the sheet's order and cite the Excel row where the number is ambiguous.

---

## 7. Backlog allocation

| BL | Requirement | Type | Surface | Ruling |
|---|---|---|---|---|
| BL-374 | DRF-D1 protection buffer for selected FG | Decision | Team | Decision — with engine block |
| BL-375 | DRF-D2 top-up threshold | Decision | Team | Decision — with engine block |
| BL-376 | DRF-D3 coverage demand horizon | Decision | Team | Decision — send now |
| BL-377 | DRF-D4 partial CAP/Fore/Ship confirmation | Decision | Team | Decision — with PTI copy |
| BL-378 | DRF-D5 Stock ↔ Foresight flow and ready-to-use date | Decision | Team | Decision — send now |
| BL-379 | DRF-D6 stock question versus triggered update | Decision | Team | Decision — send now |
| BL-380 | DRF-D7 warehouse room impact and logistics feedback | Decision | Team | Decision — with PTI copy |
| BL-381 | DRF-D8 alert criteria | Decision | Team | Decision — with PTI copy |
| BL-382 | DRF-D9 process-order treatment per level | Decision | Team | Decision — with engine block |
| BL-383 | DRF-D10 engine throttle rule | Decision | Team | Decision — with engine block |
| BL-385 | DRF-2 supplier ROP from the engine | Build | Supplier | Ship — display only |
| BL-386 | DRF-3 download request control | Build | Supplier | Later — blocked by my call 1 |
| BL-389 | DRF-6 incoming entries recall and edit | Build | Supplier | Later — D5; session-only |
| BL-390 | DRF-7 MAD, ETA port, Ready to Deliver | Build | Supplier | Later — D5 |
| BL-392 | DRF-9 unique feedstock optional and OSIP link | Build | Supplier | Later |
| BL-393 | DRF-10 My Materials for new SKUs only | Build | Supplier | Later |
| BL-396 | DRF-13 PO lifecycle strip (with DRF-15) | Build | PTI and Supplier | PTI built; supplier open |
| BL-398 | DRF-15 supplier orders sequence | Merged | Supplier | Merged into BL-396 |
| BL-400 | DRF-17 submit path after zone confirmation | Build | Supplier | Later — D5 |
| BL-401 | DRF-18 PO On Hold in the forecast interface | Build | Supplier | Part built — per-period join open |
| BL-402 | DRF-19 feedstock reconcile double-count guard | Build | Supplier | Later — session-only |
| BL-404 | DRF-21 confirmation versus latest LTP view | Build | Supplier | Later — after the test |
| BL-407 | DRF-24 coverage divides by LTP A | Build | PTI | Later — D3 |
| BL-408 | DRF-25 alert gap, incoming and recovery dates | Build | PTI | Later — D3, D8 |
| BL-409 | DRF-26 alert action knowledge base [Proposed] | Build | PTI | Transformation register |
| BL-410 | DRF-27 verify simulation includes supplier incoming | Verify | PTI | Later |
| BL-411 | DRF-28 performance dashboard sort | Build | PTI | Later |
| BL-412 | DRF-29 PR from the hub to SAP | Build | PTI | Transformation register |
| BL-413 | DRF-30 ROP Order by type | Build | Engine | Transformation register |
| BL-415 | DRF-32 safety by level | Build | Engine | Transformation register |
| BL-416 | DRF-33 protection buffer formula confirmed | Decision | Engine | Decision — formula definition |
| BL-417 | DRF-34 PIPO recommended by the engine | Build | Engine | Transformation register |
| BL-418 | DRF-35 discontinued materials leave the recommendations | Build | Engine | Transformation register |
| BL-419 | DRF-36 overstock rule and actions | Build | PTI | Transformation register |
| BL-421 | DRF-38 CV refresh cadence and transition tagging | Build | Engine | Transformation register |
| BL-422 | DRF-39 Make Warehouse Room scenario impact | Build | PTI | Later — D7 |
| BL-423 | DRF-D11 protection buffer definition (model A vs workbook) (closed 2026-12-28, BACKLOG section 6) | Decision | Team | Decision — with engine block |
| BL-424 | DRF-D12 no-ROP fallback for the supplier (closed 2026-12-03, BACKLOG section 6) | Decision | Team | Decision — with engine block |

---

## 8. Ruling groups and risks

Rule this register in three tranches. The groups are a recommendation, not a plan; sequencing belongs to the owner.

1. **Ship for December.** Merged in MR !222 (`dba25704`): DRF-1, 4, 5, 12, 16 and 20. DRF-2 stays a read-only display beside the field.
2. **Send the decisions now.** D3, D5 and D6 go to the Material Planner. D4, D7 and D8 follow with the PTI copy. D1, D2, D9, D10, D11 and D12 go with the engine block. Build nothing that depends on an unruled decision.
3. **Hold the rest.** Closed as built or answered: DRF-8, 11, 14, 22, 23, 31 and 37. DRF-18's panel is placed; its per-period join stays open. DRF-13 stays open for the supplier side. DRF-33 waits on D11 (model A or the workbook formula). The transformation register is DRF-26, 29, 30, 32, 34, 35, 36 and 38.

**Risks that apply to the set.**

- **Session-only writes.** DRF-6, 8 and 19 add write state that a reload discards. Label it on the surface and in the test script.
- **Test population.** The workbook records planners. The December test runs suppliers. The PTI rows do not predict supplier behaviour.
- **Script staleness.** Fixing a control the script asks about makes the answer stale. Freeze the seed and the script first.
- **Deploy path.** Production builds from the GitHub mirror, synced on the owner's word. Name and freeze the tested SHA for test week.
- **Decision ownership.** D1 to D12 belong to the Material Planner, the Supply Lead, IT and Logistics Operations. The product owner cannot rule them alone.
- **Copy is code.** Answer rows still need tips, i18n and tests.
