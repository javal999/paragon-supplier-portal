# SC Hub follow-up requirements from the 2026-12-03 meeting: weekly confirmation, supplier ROP, feedstock reconcile, ASN, inbound, supplier closure, performance and test data

| Field | Value |
|---|---|
| Status | Draft 2026-12-03, amended 2026-12-28 (MFU-1, MFU-3 BR-10, MFU-7 BR-02) and 2026-12-29 (MFU-3 BR-06 to BR-08; MFU-Q1 is closed). Proposed; not folded in |
| Date | 2026-12-03 |
| Source meeting | Weekly SC Hub, 2026-12-03, cited `[MoM 3 Dec §n]` with the meeting's own section number. The meeting text was given in the session and is not stored in this repository; Annex A restates each point and where it lands |
| Owner review | The five questions the review raised were answered on 2026-12-03, cited `[Owner, 2026-12-03]` with the answer number (1 to 5) |
| Code read | Local ref `gitlab/main` at `fa2e95f7` (2026-12-02). No fetch was run (this clone has no GitLab credentials), so merges after that commit are not seen. The checked-out tree was not used |
| Covers | MFU-1 to MFU-8, decisions MFU-D1 to MFU-D5, builder calls MFU-C1 to MFU-C10, questions MFU-Q1 to MFU-Q6, backlog BL-434 to BL-454 |
| Companion | `SC-HUB-SUPPLIER-MASTER-DATA-REQUIREMENTS-2026-12.md` (SMD-1 to SMD-5): the parameter register, import, history, "N/A" and the supplier closure calendar |
| Amends | PSC-6 BR-01, BR-06, AC-01 (grace start); PEX-7 BR-02 and PEX-D7 (grace start); DRC-15a BR-01 (daily read); REQ-E06-04 note; DRF-2, DRF-19, DRF-D12; REQ-E08-02 note; REQ-E07-04 (new BR-19); REQ-E07-06 (new BR-07) |
| Waits on | The owner: the end-of-liability reading (answered 2026-12-29), the COA rule, the GSSP roles. The Material Planner (Mba Septi, Mas Ary): the LTP A, Festive and LTP B data, the PIPO ad hoc PO scenario, the performance metric definitions, the closure rules by material type |
| Tags | `[MoM 3 Dec §n]`, `[Owner, 2026-12-03]`, `[Code]`, `[Proposed]`; other tags as in the documents each rule amends |
| Terms | **Weekly confirmation** the supplier's page `/supplier/weekly` (BL-365). **ROP Supplier** the reorder point the system calculates for the supplier (DRC-D15). **End of liability** the PO end date (MFU-3 BR-07; until 2026-12-29 it read: the end of the Zone Liability window of a PO line). **Reconciliation timing** end of liability plus the grace. **GSSP** a role named in the meeting; its expansion and duties are not recorded in these documents and are defined later [Owner, 2026-12-03, answer 5] |
| New IDs | Requirements MFU-n, rules MFU-n BR-nn, acceptance criteria MFU-n AC-nn, decisions MFU-Dn, builder calls MFU-Cn, questions MFU-Qn |

---

## 1. Requirements

### MFU-1 Weekly confirmation: Upload data and Confirm all

| Maps to | Phase | Priority | Business owner | Users | Status |
|---|---|---|---|---|---|
| PSC-1; BL-365; BL-427; REQ-E08-02 BR-05, BR-09; MAT-D21; UCX-D17 | MVP | P1 | Material Planner | SUP, MP | Proposed |

**Source.** [MoM 3 Dec §1]: add "Upload Data" and "Confirm All" to the Weekly Confirmation page.

**Current state [Code].** The page `/supplier/weekly` (`SupplierWeekly.jsx`) lists one table with one confirmation per material for stock, in production and feedstock. "Confirm the week" carries only the demand anticipation, the due POs and the Foresight periods, and it stays blocked until every material is confirmed (`wk.week.blocked`). The page has no upload. The Stock page has the template upload, and the Foresight commitments page has a spreadsheet upload. The stock template already carries stock on hand, in-production quantity with its date, and feedstock quantity with its date (`STOCK_TEMPLATE_FIELDS`). BL-427 records that after "Confirm the week" the supplier sees no sign that the week went out.

**Amended 2026-12-28.** MR !246 (merged 2026-12-18) rebuilt this page after the text above was written, and the owner approved it as built on 2026-12-18 (PSC-1 BR-13 to BR-17, `SC-HUB-PLANNING-STOCK-CONFIRMATION-REQUIREMENTS-2026-11.md`). Where the two differ, PSC-1 is what the hub does:
- BR-01: the upload exists, with its own weekly `.xlsx` template and not the stock template (MFU-C4).
- BR-02 and BR-04: one "Confirm weekly data" tap writes every material and then the week. There is no summary first and no separate "Confirm the week" (MFU-C3).
- BR-03: a row that is invalid saves nothing. It is not skipped.
- BR-05: the page shows a result after the tap. This is read in the code and not walked in the app (BL-427).
- BR-06: an API supplier sees neither control, as this rule asks. [Code: `SupplierWeekly.jsx`]

**Business rules.**
- BR-01. **Upload data.** The page offers an "Upload data" control that takes the stock template. It uses the same file, the same validator and the same verbs as the Stock page upload (REQ-E08-02 BR-05, BR-09; MAT-D21). There is no second implementation. An accepted row counts as that material's weekly confirmation of stock, in production and feedstock. A refused row leaves its material unconfirmed and shows its reason. [Proposed]
- BR-02. **Confirm all.** The page offers "Confirm all". Before it acts, a summary lists each material that will be confirmed and each that will be skipped, with the reason. On confirmation, each ready material's figures, as shown now, are written through the existing stock and feedstock verbs. One declaration is written per material, each with its own time. The action does not carry any figure forward (UCX-D17 stays). [Proposed; MFU-C3]
- BR-03. A material with a missing or invalid figure is skipped and listed with its refusal. An in-production quantity above zero without a completion date is such a case (MAT-D21). The other materials are confirmed. [Proposed]
- BR-04. "Confirm the week" stays a separate act with its present rule: every material confirmed first. After "Upload data" or "Confirm all" the supplier presses it. [Proposed; MFU-C3]
- BR-05. After "Upload data", "Confirm all" or "Confirm the week", the page shows what was confirmed and when, per material and for the week (BL-427). [Proposed]
- BR-06. A supplier whose stock arrives by API sees no "Upload data" and no "Confirm all". The page says its figures come from its system (`wk.api.title`). [Code; Proposed]
- BR-07. A seat that does not hold the verbs sees the handoff notice that names the owner, not a missing button (`useVerbAvailability`). [Code]
- BR-08. Whether this page and Foresight commitments merge is not decided here. The December supplier test (tasks K4 and K5) decides it, and the decision is BL-451 [MoM 3 Dec §1].

**Edge cases.**
- A file holds a material the supplier is not assigned: the row is refused by name.
- A file confirms a material and the supplier then edits the figure on screen: the later confirmation replaces the earlier one, and both stay in the stock record.
- "Confirm all" runs while a material is mid-edit: the edited figure is the one shown, and it is the one written.

**Acceptance criteria.**
- AC-01. A file with valid and invalid rows confirms the materials of the valid rows and lists each refused row with its reason.
- AC-02. "Confirm all" on a page where one material has in production above zero and no date confirms the other materials, skips that one and lists the reason.
- AC-03. After "Confirm all", the page names the materials confirmed and the time of each.
- AC-04. An API supplier sees neither control.

**Data and integration.** No new record. The verbs are `t_inventorydeclaration_declare` and `t_feedstock_confirm` (BL-365). The upload reuses `StockUploadPanel` parsing and validation.

**Open items.** BL-427's cause is not reproduced. A candidate: `confirmWeek` returns without a message when a published figure is empty or no published row exists, so the click shows nothing. Fix it in the same build (BL-435) and prove the cause first. BL-451 (merge decision).

---

### MFU-2 Supplier ROP: pushed by the system, supplier feedback only, "N/A" with the reason

| Maps to | Phase | Priority | Business owner | Users | Status |
|---|---|---|---|---|---|
| DRF-2; DRF-D12; DRC-10; DRC-D15; REQ-E08-02 note; SMD-4 | MVP | P1 | Material Planner | SUP, MP | Validated for the "N/A" rule (owner, 2026-12-03); the rest follows rulings of 2026-10-16 |

**Source.** [MoM 3 Dec §2]: PTI calculates and pushes the supplier's ROP; the supplier gives feedback only. The meeting also asked that the supplier learns how the ROP is calculated, and that below-ROP materials needing action appear on the Stock page.

**This is not new.** The owner ruled on 2026-10-16 that every ROP, the supplier ROP included, is calculated by the system (B10; DRC-D15). REQ-E08-02 carries that note. DRF-2 and BL-385 ask for the read-only display. What the meeting adds is the feedback path, the explanation and the "N/A" rule.

**Current state [Code].** The stock form and the upload template still take "Supplier reorder point" as an optional field (`supplierRop`). The material drawer labels the supplier's figure "display only" and shows the system's ROP Supplier beside it. A supplier alert reads "Your stock is below the reorder point PTI's system calculated for you (ROP Supplier)". The ROP Supplier read says "Not available" and names the missing input when a leg of the lead time is missing.

**Business rules.**
- BR-01. The supplier sees ROP Supplier read-only, with the date of the run that produced it. The typed field then leaves the stock form and the upload template. The display ships first, and the field leaves after it (DRF-2, BL-385). [DRF-2; Proposed]
- BR-02. The supplier gives feedback only. "Flag as wrong" opens a question to the planner with the supplier's reason. It changes no figure. [MoM 3 Dec §2; DRF-2]
- BR-03. The two ROPs have different bases. ROP Order uses the delivery cycle from the supplier to PTI: ROP Order = c × d + safety order, with d the PO-to-ETA lead time (DRC-10 B9). ROP Supplier uses the supplier's production cycle: CEILING(ROP Fisik daily demand × the days of one lead-time leg, MPQ), with no safety term (DRC-B31). The meeting called the formula the same. The code differs by the safety term, and the explanation to the supplier follows the code until the owner rules otherwise (MFU-Q2). [Code; MoM 3 Dec §2]
- BR-04. The supplier sees how its ROP is calculated: the daily demand, the production-cycle days, the MPQ rounding and the run date. The text says that a shorter production cycle lowers the ROP. It is an (i) tip on the column header (TL-D4) with the detail in the material drawer. [MoM 3 Dec §2; Proposed]
- BR-05. When the system has no ROP Supplier, the screen shows **"N/A"** with the reason that names the missing input and who supplies it. It never shows a typed fallback and never zero. [Owner, 2026-12-03, answer 3; SMD-4]
- BR-06. The supplier-below-ROP alert does not run on "N/A". It reads "Not evaluated: ROP Supplier is N/A". [Proposed; SMD-4 BR-05]
- BR-07. Materials whose stock is below ROP and need action show first on the Stock page, with a "Below ROP" mark that links to the alert. A search of `SupplierInventory.jsx` and the `inventory` folder found no ordering by below-ROP. Confirm in the running app whether the To-Do ordering (BL-337) already leads with them. [MoM 3 Dec §2; Proposed]

**Edge cases.**
- A supplier that is API-connected still sees the system ROP Supplier. Its own ROP, if its system sends one, is shown as "Supplier's figure" and does not drive the alert.
- The supplier flags a value and the planner agrees: the planner fixes the input, such as the bottleneck lead time, and the next run changes the figure. The flag closes with that run.

**Acceptance criteria.**
- AC-01. The stock form and the template carry no ROP field once BR-01 is built. A file with the old column is accepted and the column is ignored with a note.
- AC-02. A supplier flags a ROP value and the planner sees a question with the supplier's reason. The figure is unchanged.
- AC-03. A material with no bottleneck lead time shows ROP Supplier "N/A" with a reason that names it. The supplier alert reads "Not evaluated".
- AC-04. The column header carries an (i) tip with the definition and the calculation.

**Data and integration.** `ropSupplier` read model (`osipRopRules.js`); the question path of the supplier stock page; the run date from the engine run.

**Open items.** MFU-Q2 (safety term). BL-385 and BL-471.

---

### MFU-3 Feedstock reconcile: weekly cycle, reconciled marks, grace from the end of liability, and the PO dashboard

| Maps to | Phase | Priority | Business owner | Users | Status |
|---|---|---|---|---|---|
| PSC-6; PEX-7; PEX-8; DRC-15a; DRF-19; BL-402; BL-136 | MVP | P1 | Material Planner | MP, SUP | Validated for the cadence and the grace start (owner, 2026-12-03); the rest Proposed |

**Source.** [MoM 3 Dec §4]; [Owner, 2026-12-03, answers 1 and 2]. The reconcile is weekly. The grace period starts at the end of liability.

**Current state [Code].** The page (`FixedStockReconcile.jsx`, routes `/buyer/fs-reconcile` and `/supplier/fs-reconcile`) reads per supplier × material each day: PO ordered, DA, called off, DA not yet called off, ASNs requested, the remainders, In grace, PO On Hold and Total OSPO (PSC-6, DRC-15a). The grace is 14 calendar days and starts when the PO On Hold quantity first appears (PEX-7 BR-02, PSC-6 BR-01). A change of an ASN already moves the figures, because the read counts ASNs linked to call-offs. Max stock has a history (BL-136). No mark records that a line was reconciled. The page works per supplier × material and not per PO. No dashboard shows consumption against a PO's grace.

**Business rules.**

*Cadence and marks*
- BR-01. The reconcile is a **weekly cycle**: one reconcile per ISO week on the hub calendar, closing at the weekly cutoff. The default cutoff is the stock-update cutoff setting (`stockUpdate.cutoffDay`, `stockUpdate.cutoffTime`). The page keeps its as-of read of today's figures, so the planner sees where the quantities stand before the cutoff (DRC-15a BR-01 is read this way). [Owner, 2026-12-03, answer 1; MFU-C1; MFU-C10]
- BR-02. The planner **marks a feedstock line reconciled** for the week and records the quantity reconciled. The mark keeps who, when, the week and the quantity. It is appended and never edited, the way max-stock history is. A governed verb carries it, and the planner seat holds it. [MoM 3 Dec §4; Proposed]
- BR-03. The page shows, per week, **how many materials were reconciled**, and the quantity, with the earlier weeks listed. [MoM 3 Dec §4]
- BR-04. Each line shows the quantity reconciled to date and the quantity left. The sum never exceeds the liability the line belongs to (DRF-19, BL-402). [DRF-19]
- BR-05. The **reconcile action** shows on the Feedstock reconcile page, on the line, beside the PO On Hold link. [MoM 3 Dec §4]

*Grace and timing*
- BR-06. The grace period **starts at the end of liability**. It lasts 14 calendar days (PSC-D2). Days 1 to 14 after the end of liability are in grace, and the quantity moves to PO On Hold on day 15. [Owner, 2026-12-03, answer 2; amends PSC-6 BR-01, BR-06; PEX-7 BR-02] **Amended 2026-12-29:** up to the end of liability, the quantity shows as "Expected leftover", without a grace period or a decision. For an end of liability that has already passed, the 14 days count from that date, so the quantity can be on hold at once [Owner, 2026-12-29]. A quantity that is already on hold stays on hold, and the supplier gets 14 calendar days to choose, counted from the planner's suggestion, that day included [Owner, 2026-12-29]. The choice applies on the day the supplier makes it, and the 14 days are the maximum [Owner, 2026-12-29]. A choice inside the first 14 days still applies at their end [Proposed]. The same time holds for every quantity on hold, also after "Suggest again". A suggestion inside the first 14 days gives no extra days [Proposed].
- BR-07. **End of liability** for a PO line is the last day of the Zone Liability window that covered the line's quantity: the order date of the PO the line belongs to, plus the material's lead time (DRC-6), in calendar days. A PO carries one order date, and its lines carry no date of their own [Code: `PurchaseOrder.orderDate`]. This reading is [Proposed] and is question MFU-Q1; the build waits on it. [PEX-1 BR-01; MFU-C2] **Replaced 2026-12-29:** the end of liability is the PO end date, the same date that PO On Hold uses (CLO-7 BR-04) [Owner, 2026-12-29]. For a PO with call-offs it is the validity end date, and without one the delivery date. For a PO with one delivery it is the delivery date [Owner, 2026-12-29; CLO-7 BR-04]. IT confirms the SAP field (CLO-Q4). A PO without any of these dates uses the order date plus the lead time [Owner, 2026-12-29], and the date is marked [Proposed].
- BR-08. **Reconciliation timing** = end of liability + grace. The page shows it as a date on each line. The meeting asked to confirm this formula again. [MoM 3 Dec §4] **Amended 2026-12-29:** with BR-07 as replaced, it is the PO end date + 14 calendar days.
- BR-09. The end-of-grace need date keeps its rule: the end of the grace plus the lead time, in calendar days (PSC-6 BR-08). [PSC-6]
- BR-10. A quantity not fully consumed by the end of the lead time creates **no new PO**. The leftover goes to the PO On Hold decision (PEX-8), whose options act on existing PO lines. "Carry to next PO" stays a display and creates nothing. [MoM 3 Dec §4; Code: `poOnHoldExecutor.js`] **Amended 2026-12-28:** the leftover is the open PO quantity that the plan does not use up to the PO end date, not up to the end of the lead time [Owner, 2026-12-28; CLO-7 BR-04].

*Dashboard*
- BR-11. A dashboard shows, per PO line, how its material is consumed against that PO's grace. It answers four questions: which POs still hold quantity, which materials run out before their grace ends, where each PO stands in its grace, and what action the leftover needs (a link to the PO On Hold decision). [MoM 3 Dec §4]
- BR-12. Consumption is recorded per material, not per PO. The dashboard allocates it to PO lines first in, first out by PO order date. The allocation is [Proposed] and is question MFU-Q3. The projection beyond today uses the consumption moving average (DRC-18). [MFU-C9]
- BR-13. The dashboard is read-only on the supplier side, for the supplier's own lines. [Proposed]

**Edge cases.**
- The end of liability falls on a non-working day: the grace still counts calendar days. The planner's decision is due on the next hub working day (PSC-6 edge case).
- A PO line changes after the end of liability: the end of liability is fixed from the original line. The change shows in the history. [Proposed]
- A rejected call-off does not restart the grace (PSC-D13).
- The weekly cutoff falls in a week with no working day for the planner: the week closes at the cutoff, and the mark is made in the next week with the earlier week named. [Proposed]

**Acceptance criteria.**
- AC-01. A PO line whose end of liability is 2026-12-31 is in grace from 2027-01-01 to 2027-01-14 and moves to PO On Hold on 2027-01-15. Its reconciliation timing is 2027-01-14. (The date arithmetic is computed with `date`, not by hand.)
- AC-06. On 2026-12-31 the same quantity is Expected leftover, and a suggestion for it is refused. A PO that ended on 2026-08-10 and is read for the first time on 2026-08-31 is on hold at once, since 2026-08-25. [BR-06]
- AC-07. The planner suggests an option for that PO on 2026-08-31: the supplier can choose up to and including 2026-09-13. A choice on 2026-09-02 applies on that day. Without a choice, nothing is applied before 2026-09-14. [BR-06]
- AC-02. Marking a line reconciled for a week records who, when and the quantity. The weekly count rises by one material. The history cannot be edited.
- AC-03. A mark whose quantity would push the reconciled total above the liability is refused with the reason.
- AC-04. A leftover at the end of the lead time creates no PO. It appears on the PO On Hold decision. **Amended 2026-12-28:** the leftover is measured up to the PO end date (BR-10).
- AC-05. The dashboard lists a PO line whose projected consumption ends before its grace ends under "runs out before grace", and a line with quantity after the grace under "leftover".

**Data and integration.** The reconcile read (`feedstockReconcile.js`), PO On Hold (`poOnHold.js`, `poOnHoldExecution.js`), the consumption record (`ConsumptionPanel.jsx`), a new append-only mark ledger. The grace start moves from "first appears" to "end of liability", so the stored grace start per line changes.

**Open items.** MFU-Q1 (end of liability), MFU-Q3 (allocation). The 14-day length is unchanged. **Answered 2026-12-29:** MFU-Q1 (BR-07).

---

### MFU-4 ASN: certificate of analysis with the batch

| Maps to | Phase | Priority | Business owner | Users | Status |
|---|---|---|---|---|---|
| REQ-E07-04 BR-06 to BR-18; BL-391; BL-366 | MVP | P2 | Material Planner; Quality | SUP, MP | Batch picker built; COA Proposed, with the mandatory rule open |

**Source.** [MoM 3 Dec §6]: a dropdown to show and choose the batch number, and the supplier attaches a COA when it creates the ASN.

**Current state [Code].** The batch picker is built. With declared batches, the field shows batch, available quantity and expiry, and picking one fills the expiry. The supplier may still type a batch, marked as not in declared stock (`BatchCell.jsx`, BL-391). The ASN wizard has a "Packing list" file control that stores the file name only. A COA is handled as a document request in the compliance flow, where the supplier fills a form of COA fields and uploads nothing (BL-366).

**Business rules.**
- BR-19. (New in REQ-E07-04.) Each ASN line with a batch can carry a COA: the COA number, the issuer, the issue date and the file. The fields are those of the COA request form (BL-366). One COA can cover several lines of the same batch. [Proposed; MFU-C8]
- BR-20. Whether a COA is mandatory, and for which materials, is **not ruled**; the owner will confirm later [Owner, 2026-12-03, answer 4]. Until then the COA is optional, with a visible hint, and a rule value on Administration → Tolerances and rule values is the switch, default off. [Proposed]
- BR-21. The COA batch must match the line's batch. A mismatch warns and never blocks, like the call-off warnings (REQ-E07-04 BR-17). [Proposed]
- BR-22. PTI sees the COA on the ASN detail and on the inbound row, read-only. [Proposed]
- BR-23. The file is kept by name, size and type in the prototype, as other attachments are. A real file store needs the backend (BL-27). [Code]

**Acceptance criteria.**
- AC-01. A supplier adds a COA to a batch line with the number, the issuer, the date and a file, and PTI sees them on the ASN.
- AC-02. A COA whose batch differs from the line's batch shows a warning and the ASN still submits.
- AC-03. With the rule value off, an ASN submits without a COA. With it on for a material, the ASN refuses a line without a COA and names it.

**Open items.** MFU-D4 (mandatory scope, BL-447).

---

### MFU-5 Inbound acknowledgments: MRP Controller filter and the Overdue wording

| Maps to | Phase | Priority | Business owner | Users | Status |
|---|---|---|---|---|---|
| AIB-2 BR-05; REQ-E08-07; REQ-E07-06 | MVP | P2 | Material Planner | MP (Expeditor) | Proposed |

**Source.** [MoM 3 Dec §7]: add a filter by MRP Controller or PIC. Setting and checking controllers stays on MRP Controller Management (`/buyer/admin/mrp-controllers`). Overdue means a shipment past the expected arrival.

**Current state [Code].** The page (`BuyerInbound.jsx`) has status tabs (all, awaiting acknowledgment, overdue, acknowledged) and one search over ASN number, PO, supplier and Surat Jalan. The PIC filter exists on the supplier's shipments list and on other PTI pages (`picDisplay.jsx`, `mrpControllerStore.js`). An ASN line carries its material's MRP controller. The Overdue status is "not acknowledged and past the ETA's next working day" (`inboundRules.js`), from AIB-2 BR-05, which is [Proposed].

**Business rules.**
- BR-07. (New in REQ-E07-06.) The inbound list has an MRP Controller (PIC) filter, using the shared PIC component. A seat that holds a controller can choose "Mine". An ASN with lines of several controllers matches any of them (the supplier shipments list does the same). The filter is kept in the page address. [MoM 3 Dec §7; Proposed]
- BR-08. The filter links to MRP Controller Management for setting and checking controllers. The inbound page does not edit controllers. [MoM 3 Dec §7]
- BR-09. The page states the Overdue rule in an (i) tip: "Overdue: no acknowledgment by the working day after the expected arrival." The rule itself is kept (MFU-C7), pending BL-453. [Proposed]

**Acceptance criteria.**
- AC-01. Choosing a controller lists only ASNs with a line of that controller. "Mine" lists the seat's own.
- AC-02. The tip on the Overdue tab states the rule, and the tab and the Home task show the same set (`outstandingInbounds`).

**Open items.** BL-453: keep the one-working-day rule, or flag at the expected arrival.

---

### MFU-6 Supplier closure and demand anticipation

| Maps to | Phase | Priority | Business owner | Users | Status |
|---|---|---|---|---|---|
| SMD-5; PEX-6; PEX-8; CAP-8; CAP-11; PSC-1 | MVP | P2 | Material Planner | MP, SUP | Needs a scenario check first; Proposed |

**Source.** [MoM 3 Dec §8]: check the case where a supplier closes, for example for two weeks, with maximum capacity already confirmed. Review how DA is handled, including spreading the quantity into later periods. The actions differ by material type. The options discussed are: acknowledge as missed, spread the quantity into later periods, and move the quantity to another supplier.

**Current state [Code].** A supplier can confirm zero capacity (the check accepts values from zero). A week with LTP above capacity needs a reason, and the reason list has no closure reason. The planner has Accept, Request revision and Move demand to another qualified supplier on an exception (CAP-8). The DA absorbs an earlier horizon's excess into later weeks (CAP-11). PO On Hold offers "FS only", "FS + spread" and "FG with cap" (PEX-8). A DA publication records versions with causes (PEX-6). The hub working calendar has no supplier scope. The behaviour for a two-week closure has not been run.

**Business rules.**
- BR-01. **First, run the scenario.** Add a scenario to the scenario pack (S10 [Proposed]): a supplier closed for two weeks with its maximum capacity confirmed. Read what the app does today before any build. [MoM 3 Dec §8; Proposed]
- BR-02. A closure (SMD-5) makes the covered weeks "Closed" with capacity zero. The confirmed maximum stays on record underneath. [SMD-5]
- BR-03. The DA quantity that falls in a closed week is flagged "cannot be served". The planner chooses one action per line: (a) **Acknowledge as missed**: the quantity is recorded as not served with the cause "Supplier closure"; (b) **Spread**: the quantity moves into later periods within the supplier's confirmed capacity, through the existing carry-over (CAP-11, PEX-8); (c) **Move to another supplier**: the existing Move demand (CAP-8). [MoM 3 Dec §8]
- BR-04. The actions open to a line depend on the material type. The Planner supplies the table (MFU-Q4). Until then all three are offered and the planner chooses. [MoM 3 Dec §8; Proposed]
- BR-05. The build reuses CAP-8, CAP-11 and PEX-8. It does not add a parallel mechanism. [Proposed]
- BR-06. A closure entered after the Friday publication produces a new DA version with the cause "Supplier closure" (PEX-6). [Proposed]
- BR-07. Whether a quantity acknowledged as missed counts against the supplier's reliability is open (MFU-Q5). [Open]

**Acceptance criteria.**
- AC-01. The scenario S10 runs, and its result (what works, what breaks) is written in the build report before a build starts.
- AC-02. After the build, a two-week closure shows the DA lines of those weeks as "cannot be served" and offers the actions of BR-03.

**Open items.** BL-454, MFU-Q4, MFU-Q5.

---

### MFU-7 Supplier performance: metric register and review

| Maps to | Phase | Priority | Business owner | Users | Status |
|---|---|---|---|---|---|
| REQ-E10-01; KPI-1 to KPI-4; BL-399; BL-411 | MVP | P2 | Material Planner | MP, GSSP (role later), SUP | Blocked on the Planner's definitions |

**Source.** [MoM 3 Dec §9]: the Planner and GSSP assess supplier performance. The metrics discussed are Capacity, Confirmation Rate, Confirmation Reliability, CFOT and others. The Planner defines the name, indicator and calculation of each, and reviews the Supplier Performance page.

**Current state [Code].** "My performance" shows delivered on the confirmed date (CFOT, by quantity per order, over 30 days, 90 days or year to date), OTIF, the weekly update compliance and the supplier's own reliability (BL-399). The PTI reliability page shows "Confirmation rate" (lines confirmed by the deadline) and "Delivered as committed". It also shows a second CFOT, per PO line, with a different definition (the page says so, FUX-D5). Capacity is shown on the Capacity page and is not a performance metric. No role named GSSP exists in the documents or the role catalogue.

**Business rules.**
- BR-01. A **metric register** lists each performance metric with its name, indicator, calculation, window, owner, source and target. The Planner (Mba Septi, Mas Ary) defines them. [MoM 3 Dec §9; Proposed]
- BR-02. The names map to the built measures as follows, for the Planner to confirm: Confirmation Rate = lines confirmed by the deadline; Confirmation Reliability = delivered as committed [Proposed mapping]; CFOT = one of the two built definitions, chosen by the Planner; Capacity = not built as a metric. [Proposed] **Amended 2026-12-28:** CFOT is decided, and it is neither of the two built definitions. It is the quantity confirmed for the requested date ÷ the quantity requested, per call-off [Owner, 2026-12-28; OAG-6 BR-01]. The other names still wait for the Planner.
- BR-03. The Planner assesses performance in the hub. GSSP assesses it too, and its seat and duties are defined later [Owner, 2026-12-03, answer 5]. Until then no GSSP role or seat is created, and the page shows no GSSP-only act. [Owner, 2026-12-03]
- BR-04. The Planner team reviews the Supplier Performance prototype page and returns a list of changes. [MoM 3 Dec §9, action item]
- BR-05. Two metrics never share a name with different calculations on supplier-facing pages. [Proposed]

**Acceptance criteria.**
- AC-01. Each metric on the page appears in the register with the Planner's name and calculation, and the page's tip matches the register's text.
- AC-02. No page shows two different CFOT figures under one name.

**Open items.** BL-448.

---

### MFU-8 Test data: LTP A, Festive, LTP B, and the PIPO ad hoc PO scenario

| Maps to | Phase | Priority | Business owner | Users | Status |
|---|---|---|---|---|---|
| PSC-3; PSC-D7; BL-338; BL-425 | Test | P1 | Material Planner | MP | Other team's task |

**Source.** [MoM 3 Dec §5, §10]; action items for Mba Septi and Mas Ary.

**Current state [Code].** Three upload screens exist, one per series (LTP A, LTP Festive, LTP B). Each takes one CSV with many materials and one row per material × week, and shows the computed total from the FG plan and the BOM beside the uploaded figure (`LtpBatchUploads.jsx`, PSC-D7). The PIPO demand transition for S7 and S8 is built as [Proposed] (BL-425). The documents contain no "ad hoc PO". They contain an ad hoc call-off that the planner can request, and the hub does not create POs.

**Business rules.**
- BR-01. The Planner provides LTP A, Festive and LTP B data for the supplier test, in the format of the batch upload screens. To save the Planner's time, the build can produce sample files from the scenario pack for the Planner to edit. [Proposed]
- BR-02. The Planner provides a PIPO scenario for an "ad hoc PO". Before it is written, the Planner says whether the case is an ad hoc call-off (which the hub has) or an ad hoc PO raised in SAP (which the hub only shows) (MFU-Q6). [MoM 3 Dec §10]
- BR-03. The test scenarios fit each supplier, because some suppliers can run only some scenarios. The test kit (`research/SUPPLIER-USER-TEST-KIT-2026-12.md`) already holds tasks K1 to K9, and the adaptation per supplier is the facilitator's. [MoM 3 Dec §12]

**Acceptance criteria.**
- AC-01. The three series load through their screens without refused rows.
- AC-02. The PIPO scenario names the old code, the new code, the switch week and the ad hoc step, and it runs on the data pack.

---

## 2. Decisions

| ID | Decision | Outcome | Source |
|---|---|---|---|
| MFU-D1 | Reconcile cadence | The feedstock reconcile is weekly | **Owner, 2026-12-03** (answer 1). Reading: MFU-C1 |
| MFU-D2 | Grace start | The feedstock and PO On Hold grace starts at the end of liability | **Owner, 2026-12-03** (answer 2). Reading of "end of liability": MFU-C2, question MFU-Q1. **Answered 2026-12-29 (owner):** the PO end date |
| MFU-D3 | Missing ROP | The screen shows "N/A" with the reason | **Owner, 2026-12-03** (answer 3). Resolves DRF-D12 (BL-424) |
| MFU-D4 | COA on the ASN | Mandatory or optional is not ruled. The owner will confirm later | **Owner, 2026-12-03** (answer 4). BL-447 |
| MFU-D5 | GSSP | The roles are defined later | **Owner, 2026-12-03** (answer 5). BL-448 |

## 3. Builder calls (my calls, with the alternative)

| Ref | Call | Alternative |
|---|---|---|
| MFU-C1 | "Weekly" means a weekly reconcile act, mark and count. The page keeps its as-of read of today's figures. | A weekly snapshot only, with no live read |
| MFU-C2 | End of liability, per PO line = the PO's order date + the material's lead time (the Zone Liability window of PEX-1 BR-01). | (B) The last delivery date on the PO line. (C) One rolling end per supplier × material, equal to the end of today's Zone Liability. A is recommended because the dashboard is per PO. **Decided 2026-12-29 (owner):** the PO end date (MFU-3 BR-07), so A is not taken |
| MFU-C3 | "Confirm all" writes the figures shown now and does not carry any forward. "Confirm the week" stays separate. A summary comes first. | One button that does both. Or "Confirm all" with no summary |
| MFU-C4 | The weekly "Upload data" reuses the stock template and validator. | A separate weekly template |
| MFU-C5 | The supplier ROP "Flag as wrong" opens a question and changes no figure. | A flag that holds the alert until the planner answers |
| MFU-C6 | The below-ROP rows lead the Stock page with a mark. | A filter instead of an order |
| MFU-C7 | The Overdue rule stays (one working day after the expected arrival). The page states it. | Flag at the expected arrival (the meeting's wording) |
| MFU-C8 | COA fields come from the COA request form (BL-366). It is optional until ruled. | One COA file per ASN with no fields |
| MFU-C9 | The dashboard allocates consumption to PO lines first in, first out. | By need date, or pro rata |
| MFU-C10 | The weekly reconcile cutoff is the stock-update cutoff setting. | A separate cutoff setting |

## 4. Questions

| ID | Question | Who answers | Blocks |
|---|---|---|---|
| MFU-Q1 | Which date is the end of liability for a PO line: the order date plus the lead time (MFU-C2 A), the last delivery date (B), or a rolling end per supplier × material (C)? **Answered 2026-12-29 (owner):** the PO end date, the same date as in CLO-7 BR-04. The SAP date is CLO-Q4 | Closed | BL-438, BL-439 |
| MFU-Q2 | The meeting said ROP PTI and ROP Supplier use the same formula. The code differs by the safety term: ROP Supplier has none. Is that intended? | Material Planner | MFU-2 BR-03 |
| MFU-Q3 | Is first in, first out the right way to allocate material consumption to PO lines? | Material Planner | BL-439 |
| MFU-Q4 | Which closure actions (missed, spread, move) apply to which material types? | Material Planner | BL-443 |
| MFU-Q5 | Does a quantity acknowledged as missed because of a closure count against the supplier's reliability? | Material Planner; owner | BL-443 |
| MFU-Q6 | Is the "PO ad hoc" scenario an ad hoc call-off or an ad hoc PO raised in SAP? | Mba Septi; Mas Ary | BL-445 |

---

## Annex A. The meeting's points and where each lands

The "Today" column is what the code read shows. "Built" means built on sample data, not connected to SAP.

| MoM § | Point | Today | Lands in |
|---|---|---|---|
| 1 | Upload Data and Confirm All on Weekly Confirmation | The page exists. The upload exists on Stock and on Foresight commitments, not on this page. "Confirm the week" exists with a narrower scope | MFU-1 |
| 1 | Supplier confirms the plan on Foresight | Built (Foresight commitments) | none |
| 1 | Check merging Foresight commitments and Weekly confirmation; validate in supplier testing | Not decided. Tasks K4 and K5 of the test kit cover it | MFU-1 BR-08, BL-451 |
| 2 | Stock detail with in production and in transit | Built (BL-337) | none |
| 2 | Three input modes: screen, template, ERP integration | Screen and template built. The ERP pull is a prototype button with no real connection (BL-151) | none |
| 2 | ROP Supplier pushed from PTI; supplier gives feedback | Ruled 2026-10-16; the typed field remains; feedback path not built | MFU-2 |
| 2 | ROP PTI and ROP Supplier: same formula, different basis | Same shape; the supplier ROP has no safety term | MFU-2 BR-03, MFU-Q2 |
| 2 | Supplier learns how ROP is calculated | A tip exists beside the system ROP; no full explanation | MFU-2 BR-04 |
| 2 | Below-ROP materials needing action on the Stock page | Alerts exist; the ordering is to check | MFU-2 BR-07 |
| 3 | Per supplier × material: lead time, production cycle, MOQ, MDQ | Lead time and MOQ exist as sample values; MDQ defaults to MOQ; production cycle is the bottleneck lead time | SMD-1 |
| 3 | Source of data after RFx moves to Phase 2 (the sheet) | Not imported | SMD-1, SMD-2 |
| 3 | Safety stock calculated automatically; changes recorded | "Since last run" built | SMD-3 BR-03 |
| 3 | Discuss delivery rate, stock and ROP Supplier changes; where recorded; overall mechanism | Not defined | SMD-3, SMD-Q2 |
| 4 | An ASN update refreshes the reconcile | Built | none |
| 4 | Weekly reconcile; mark reconciled with a weekly count; action on the page | Not built | MFU-3 BR-01 to BR-05 |
| 4 | Consumption dashboard per PO and grace | Not built | MFU-3 BR-11 to BR-13 |
| 4 | End of liability + grace = reconciliation timing | The build starts the grace at first appearance | MFU-3 BR-06 to BR-08 |
| 4 | No new PO for a leftover | Consistent; the hub creates no PO | MFU-3 BR-10 |
| 5 | LTP A, Festive and LTP B data for testing | Upload screens exist; the data is the Planner's | MFU-8 |
| 6 | Batch number dropdown on the ASN | Built (BL-391) | none |
| 6 | COA attachment on the ASN | Not built | MFU-4 |
| 7 | MRP Controller or PIC filter on Inbound acknowledgments | Not built | MFU-5 |
| 7 | Overdue = past the expected arrival | One working day later and not acknowledged | MFU-5 BR-09 |
| 8 | Supplier closure and DA | Not run; no closure data | MFU-6, SMD-5 |
| 9 | Supplier performance by Planner and GSSP; metric definitions | Metrics partly built; two CFOT definitions; no GSSP role | MFU-7 |
| 10 | PO ad hoc for PIPO | PIPO transition built as [Proposed]; no ad hoc PO | MFU-8, MFU-Q6 |
| 11 | Where the Sandbox moves | Opens from a material row (IA P-07); the new place is not decided | BL-450 |
| 12 | Supplier testing focus and per-supplier scenarios | Kit built, not yet run | MFU-8 BR-03 |

**Action items.** Achmad Fahlevi: Weekly Confirmation (MFU-1), Stock and ROP (MFU-2), Feedstock reconcile (MFU-3), ASN (MFU-4), Inbound (MFU-5). Mba Septi and Mas Ary: planning data and PIPO scenario (MFU-8), performance metrics (MFU-7).
