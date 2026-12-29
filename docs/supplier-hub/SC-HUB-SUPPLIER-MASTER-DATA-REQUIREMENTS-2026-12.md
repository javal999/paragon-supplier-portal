# SC Hub supplier-material master data requirements: the parameter register, its sources, import, history, "N/A" and the supplier closure calendar

| Field | Value |
|---|---|
| Status | Draft 2026-12-03, amended 2026-12-29 (SMD-4 BR-02). Proposed; not folded in |
| Date | 2026-12-03 |
| Source | The weekly SC Hub meeting of 2026-12-03, point 3 "Master Data Management", cited `[MoM 3 Dec §3]`; the sheet "Parameter PM" (rows 94 to 110), cited `[Sheet]` with the sheet's own row number `No`; the owner's answers of 2026-12-03, cited `[Owner, 2026-12-03]` |
| Code read | Local ref `gitlab/main` at `fa2e95f7` (2026-12-02). No fetch was run (this clone has no GitLab credentials), so merges after that commit are not seen. The checked-out tree was not used |
| Covers | SMD-1 to SMD-5, decisions SMD-D1 to SMD-D7, questions SMD-Q1 to SMD-Q10, backlog BL-468 to BL-471, BL-433, BL-449 |
| Extends | PEX-14 (master data catalogue, BL-278, on Hold); DRC-B30 (MDQ = MOQ default) |
| Amends | REQ-E02 scope note (section 5.1 of the requirements); `FORECAST-ENGINE-FEED-SPEC.md` (a cross-reference, section 3) |
| Waits on | The Material Planner (Mba Septi): the parameter list, the mandatory marks and the source and owner of each parameter. IT: the SAP feed and any Google Sheet access. Production and Supply Sustainability: the MADR and SADR sources |
| Tags | `[MoM 3 Dec §n]`, `[Sheet]`, `[Owner, 2026-12-03]`, `[Code]`, `[Proposed]` |
| Terms | **Parameter** one planning value of a supplier × material (lead time, MOQ, pallet quantity and so on). **Register** the one place that lists every parameter with its source, owner, value and history. **Source** where a value comes from: SAP, a named sheet, the hub's own entry, or a calculation. **N/A** the figure a screen shows when a parameter it needs is missing, with the reason |
| New IDs | Requirements SMD-n, rules SMD-n BR-nn, acceptance criteria SMD-n AC-nn, decisions SMD-Dn, questions SMD-Qn |

**Why this document exists.** The meeting asked for master data management for supplier information. It named lead time, production cycle, MOQ and MDQ per supplier × material, and it asked where changes are recorded and how master data is managed as a whole [MoM 3 Dec §3]. The owner added that the sheet shows the data to manage and that some of it must be imported from other sources [Owner, 2026-12-03]. Today these values sit in many places in the hub, and none of them has an import, a history or a stated owner.

**Boundary.** This document covers the **planning parameters** of a supplier × material. Supplier identity, bank data and vendor documents stay with the Foundation team under REQ-E02 and E01 (reserved, section 5.1 of the requirements). Whether the register should also list those is question SMD-Q7.

---

## 1. Requirements

### SMD-1 The parameter register

| Maps to | Phase | Priority | Business owner | Users | Status |
|---|---|---|---|---|---|
| PEX-14; MAT-D12; DRC-B30; REQ-E08-02; REQ-E14-01 | MVP | P1 | Material Planner | MP, ADM, SUP (read) | Proposed |

**Business value.** The planner sees, per supplier and material, every value the planning figures depend on, where it came from and who owns it. A missing value is found before it breaks a figure. KPI link: data quality (risk R5 in the PRD).

**Current state [Code].**
- A read-only catalogue exists on Administration (`/buyer/admin/master-data-fields`, `AdminMasterDataFields.jsx`, `masterDataCatalogue.js`). It lists three planning fields (lead time in days, MOQ, the order multiple that carries MPQ) and the RFI fields, each with a definition, a group and a mandatory mark. The mark shows and does not block a save (`MASTER_DATA_ENFORCEMENT.mode` is `mark`). PEX-14 is on Hold until the planner reviews the template.
- The values themselves live elsewhere: lead time and MOQ in the engine's `MaterialSource` and in sample master data; per-material and per-supplier values in the `t_osipparam_set` ledger (`osipParams.js`: `z`, `g`, `f`, `pullAgreement`, `bottleneckLeadTimeDays`, `pipo`, `maxPti`, the grace values and others); planning groups in the hub (MAT-D12); max stock in its own ledger.
- No value is imported from SAP or a sheet. The material master (`materialMaster.js`) answers identity and unit only.

**The sheet's parameters, and where each lives today.** The sheet is titled "Parameter PM" (packaging material). The numbers are the sheet's own.

| No | Parameter on the sheet | Source the sheet names | Where it lives in the hub today [Code] | What this document changes |
|---|---|---|---|---|
| 1 | Tagging: PIPO, one shot, festive, uplift, NPD; RM and PM tagging "check SAP"; CNY; import or local | PIPO: a Google Sheet. One shot and NPD: "already in SAP". Ket: New | `pipo` is a per-material flag in the `t_osipparam_set` ledger; the level suggestion reads the tags pipo, one-shot, festive and commodity (`osipLevelSuggestion.js`); NPD is derived (BL-198). Uplift, CNY and import or local have no home | Each tag is imported from its source and shows that source. The three missing tags become fields |
| 2 | LTP A | SAP | One CSV per series (`LtpBatchUploads.jsx`, BL-338). No SAP feed | Stays an LTP input (a time series), not a register field. The register names its source |
| 3 | Quantity top up | none | none; the threshold is open (BL-375) | New field once BL-375 is ruled |
| 4 | Coefficient Variant (CV) | none. Ket: New | Computed from the FG variants (DRC-11) | Stays computed. The register shows the last value and its refresh date (BL-421) |
| 5 | Production capacity → MADR | "Link produksi". Ket: New | none. MADR is kept by Production; OSIP does not use it yet [Team answers E3] | New field, imported from Production's source |
| 6 | Supplier capacity → SADR | "Link konfigurasi all supplier". Ket: New | The supplier states capacity per planning group for 13 weeks (REQ-E08-04). The sandbox has an "SADR feed" switch (`whatIf.opt.sadrFeed`). SADR is kept by Supply Sustainability [Team answers E3] | The import is a second source for the planner's view. The supplier's confirmed capacity stays the commitment |
| 7 | Dedicated machine supplier, yes or no | none. Ket: New | none | New field |
| 8 | Batching or continuous flow process | none. Ket: New | Not a supplier attribute: the level suggestion derives continuous or batching from the MPQ rate (`jitMpqRateMax`, DRC-19) | New field. SMD-Q5 asks whether it replaces the derivation |
| 9 | Lead time: order, production, supply, delivery | none | The lead time by step in the engine (`leadTimeSteps`, DRC-6), `leadTimeDays` (CR-24, sample master data) and `bottleneckLeadTimeDays` per supplier × material | One record; imported from SAP or the supplier configuration |
| 10 | MOQ | SAP | `moq` of the engine's `MaterialSource`; sample data | Imported from SAP |
| 11 | MDQ | none | none. MDQ = MOQ by default (DRC-B30) | New field. The default stays until a source gives the value |
| 12 | Lead time for the supplier to catch up on spike demand at a time | none | none | New field. SMD-Q6 asks for its unit and meaning |
| 13 | Qty per pallet | a Google Sheet | `palletQty`, the input to the level-6 formula (`osipRules.js`); `unitsPerPallet` in `engine/types.js` | Imported from the sheet |
| 14 | OTIF Q | none | OTIF is measured per call-off (REQ-E10-01). The meaning of "Q" is not stated | A question (SMD-Q1). No requirement |
| 15 | Std Dev | none | Computed: the standard deviation of LTP and of consumption (DRC-7) | Stays computed |

**Business rules.**
- BR-01. The register holds one record per supplier × material that the hub assigns (REQ-E08-02). A computed value (CV, standard deviation, LTP A) is not stored in the register. The register shows it as read-only context with its date. [Proposed]
- BR-02. The register is the catalogue of PEX-14, extended. It does not start a second catalogue. Each field carries a definition, a group, a mandatory mark, a source and an owner. The sheet's parameters join the group "planning". The Material Planner reviews the list and the marks. [PEX-14; MoM 3 Dec §3; Proposed]
- BR-03. A parameter that already has a record keeps it. The register reads the `t_osipparam_set` ledger, the planning group and the max-stock record. It does not copy them to a second store, so each parameter has one record. [Proposed]
- BR-04. Each parameter has exactly one source: SAP, a named sheet, or entry in the hub. Entry in the hub is for a parameter that has no other source. [Proposed]
- BR-05. The register covers packaging material and raw material. The sheet lists packaging only. The raw material list is open (SMD-Q4). [Proposed]
- BR-06. A supplier reads its own parameters on the register, read-only. It can flag a value as wrong with a reason, the same pattern as the supplier ROP flag (MFU-2). The flag opens a question to the planner and changes no value. [Proposed]

**Edge cases.**
- A material has no record for a parameter: the field shows "N/A" and the reason (SMD-4). It does not read as zero.
- A sheet row names a material code the master cannot resolve: the row is refused by name (SMD-2 BR-02).
- A supplier is assigned a material with no parameters at all: the register lists it first on the completeness view (SMD-4 BR-04).

**Acceptance criteria.**
- AC-01. For a supplier × material, the register shows every field of the catalogue with its value (or "N/A" and the reason), source, owner and last change.
- AC-02. A parameter that the `t_osipparam_set` ledger holds is read from that ledger. A change made on the register appears in the ledger, and no second copy exists.
- AC-03. A computed value shows as read-only with its refresh date, and has no edit control.
- AC-04. A supplier opens its own rows and no other supplier's rows. Its "Flag as wrong" creates a question to the planner and leaves the value unchanged.

**Data and integration.** The catalogue (`masterDataCatalogue.js`), the ledger (`osipParams.js`, `osipParamStore`), the planning groups, the engine's `MaterialSource`, the material master. New interface I15 (PRD section 4.2).

**Open items.** SMD-Q1 to SMD-Q10.

---

### SMD-2 Sources and import

| Maps to | Phase | Priority | Business owner | Users | Status |
|---|---|---|---|---|---|
| I14; I15 (new); REQ-E08-02 BR-05, BR-09; BL-11; BL-152 | MVP | P1 | Material Planner; MDM team | MP, ADM | Proposed |

**Business value.** The planner brings the sheet's values into the hub without retyping them, and sees what each import changed. KPI link: data quality.

**Business rules.**
- BR-01. A value reaches the register by one of three channels. (a) The SAP feed. It is designed and not built, and it waits on the interface (BL-11) and the MDM team (BL-152). (b) A file import: a CSV or XLSX exported from the source sheet, read by the same parsers as the stock upload (`parseCsv`, `parseWorkbook`). (c) Entry in the hub, for a parameter with no other source. The hub does not hold Google credentials in this version. Reading a sheet link directly is a later option and needs IT's approval. [Proposed]
- BR-02. The import checks each row and refuses by name, never by assumption. A material code the master cannot resolve, a value of the wrong type or a negative quantity refuses that row with the reason. A refused row does not stop the accepted rows (REQ-E08-02 BR-05). The material master already refuses an unknown code by name, and this rule follows it [Code: `materialMaster.js`]. [Proposed]
- BR-03. The import shows a preview before it applies: per row, the parameter, the value now and the value in the file. The importer confirms, and then the values apply. [Proposed]
- BR-04. A value from a source never silently overwrites a value of another source. When two sources differ, the row shows both, and the source the parameter names (SMD-1 BR-04) wins. A hub entry on a parameter that has a feed is refused with the reason. [Proposed]
- BR-05. Each import keeps the file name, the importer, the time, and the counts of accepted and refused rows, and shows them in the history (SMD-3). [Proposed]
- BR-06. A seat holding a new master-data atom may import and enter values. The atom name is the builder's and is recorded in `businessRoles.js`. Other PTI seats read the register and see whose act a change is. [Proposed]
- BR-07. Every parameter shows when it was last imported or entered. A SAP-fed parameter also shows the age of the feed, the way the interface monitor does (REQ-E07-08). [Proposed]

**Edge cases.**
- A file holds the same supplier × material twice: both rows are refused as a duplicate, and the first is not applied (the data-health duplicate check is the precedent, `dataHealth.js`).
- A file holds a parameter column the catalogue does not know: the column is listed as ignored. The import does not create a field.
- A unit differs from the material's unit: the row is refused. The hub never defaults a unit (`materialMaster.js`).

**Acceptance criteria.**
- AC-01. A file with some valid and some invalid rows applies the valid rows after the preview and lists each refused row with its reason.
- AC-02. A value in the file that differs from a value of another source shows both in the preview and applies only the value of the parameter's declared source.
- AC-03. The history shows the file name, the importer, the time and the row counts of the import.

**Data and integration.** Reuses the stock-upload parsers and the row-by-row result table. Interface I15. SAP feed designed, not built.

**Open items.** SMD-Q8 (who reads the sheets), SMD-Q9 (SAP source fields).

---

### SMD-3 Change history

| Maps to | Phase | Priority | Business owner | Users | Status |
|---|---|---|---|---|---|
| BL-136; `t_osipparam_set`; REQ-E08-02 | MVP | P1 | Material Planner | MP, ADM | Proposed |

**Business value.** The planner answers "who changed this value, from what, and when" for every parameter. The meeting asked where changes are recorded [MoM 3 Dec §3].

**Business rules.**
- BR-01. Every change to a parameter is appended, never edited: the value before, the value after, who, when, and the source (the import file or the entry). The max-stock history (BL-136) and the `osipParamStore` ledger are the pattern. [Code; Proposed]
- BR-02. The history shows on the register row ("Changes on record") and in one list on Administration across all parameters. [Proposed]
- BR-03. The three figures the meeting named are recorded as follows. **Stock:** the stock declaration record is append-only and is the history. **ROP Supplier:** each engine run stores the value, so the change since the last run and its cause show, the way safety stock shows "since last run" (`sst.col.change`). **Delivery rate:** not defined; see SMD-Q2. [MoM 3 Dec §3; Proposed]
- BR-04. Until a named person is in the session, the record reads "Not attributed (no named person in session)", as the max-stock history does (`fsr.max.history.unattributed`). [Code]
- BR-05. Retention of the history is not set. Stock records are append-only and the retention policy is open (`SC-HUB-MATERIAL-BUILD-PLAN-2026-09.md`, section 3, row 3). [Open]

**Acceptance criteria.**
- AC-01. A changed lead time shows the value before, the value after, who changed it, when, and the file or entry that carried it.
- AC-02. A change cannot be edited or deleted from the screen.
- AC-03. ROP Supplier shows the value of the last run and the value of the run before it.

**Data and integration.** One append-only ledger per parameter group, in the stores that already hold the ledgers.

**Open items.** SMD-Q2 (delivery rate), retention (BR-05).

---

### SMD-4 Completeness, mandatory marks and "N/A" with the reason

| Maps to | Phase | Priority | Business owner | Users | Status |
|---|---|---|---|---|---|
| PEX-14; DRF-D12; REQ-E14-01 | MVP | P1 | Material Planner | MP, SUP | Validated for the "N/A" rule (owner, 2026-12-03); the rest Proposed |

**Business value.** A figure with a missing input says so and says why. It never shows a guess or zero. The planner and the supplier see what to fix and who fixes it.

**Business rules.**
- BR-01. The mandatory mark stays in `mark` mode: it shows and does not block a save. The date `block` mode starts is a ruling, set by changing one constant (`MASTER_DATA_ENFORCEMENT`). [PEX-14; Proposed]
- BR-02. Any figure that needs a missing parameter reads **"N/A"** with the reason beside it. The reason names the missing parameter and who supplies it. The figure is never zero and never a typed fallback. [Owner, 2026-12-03, answer 3] **Amended 2026-12-29:** one exception. Until PTI's max stock is entered, the calculated value is used and marked (CLO-8 BR-03) [Owner, 2026-12-29].
- BR-03. The reason follows one pattern: "{figure}: N/A. {parameter} is missing. Supplied by {owner or source}." The ROP Supplier read already names its missing input and says "Not available" (`OSIP_ROP_READ`); that wording changes to "N/A" with the owner's term. The Indonesian text is [Proposed] and goes through the term-label review. [Owner, 2026-12-03; Proposed]
- BR-04. A completeness view lists, per supplier, which mandatory parameters are missing and for how many materials, with a link to the import or the entry. The counts are derived, not typed. [Proposed]
- BR-05. A rule that needs the figure does not run on "N/A". The supplier-below-ROP alert shows "Not evaluated: ROP Supplier is N/A", not "OK". [Proposed]

**Acceptance criteria.**
- AC-01. A material with no bottleneck lead time shows ROP Supplier as "N/A" with a reason that names the bottleneck lead time and its owner.
- AC-02. The alert for stock below ROP Supplier does not fire and does not read "OK" while ROP Supplier is "N/A". It reads "Not evaluated".
- AC-03. The completeness view lists the supplier with the most missing mandatory parameters first.

**Open items.** The reason text for each dependent figure beyond ROP Supplier is the builder's, listed in the build report for the planner to correct.

---

### SMD-5 Supplier closure calendar

| Maps to | Phase | Priority | Business owner | Users | Status |
|---|---|---|---|---|---|
| MFU-6; REQ-E08-04; section 3.4 (working calendar) | MVP | P2 | Material Planner | SUP, MP | Proposed |

**Business value.** A supplier that closes for a holiday or maintenance tells the hub once. The planner sees which weeks cannot be served, before a commitment is missed. The meeting asked for a check of a two-week closure with maximum capacity already confirmed [MoM 3 Dec §8].

**Current state [Code].** The hub working calendar is PTI's and has no supplier scope. A supplier can confirm zero capacity for a week (the capacity check accepts values from zero). The reason list for a capacity shortfall has no closure or holiday reason.

**Business rules.**
- BR-01. A supplier has a list of closure periods: start date, end date and a reason (holiday, maintenance, other). The supplier enters them, and PTI may record one on the supplier's behalf, shown as "Entered by PTI". [Proposed]
- BR-02. A closure period sets the supplier's capacity to zero, for the planning groups it names, in every week it covers. Those weeks read "Closed", not a typed zero. The capacity the supplier confirmed earlier stays on record under it. [Proposed]
- BR-03. The closure calendar is separate from the hub working calendar. The hub calendar still sets PTI's deadlines. [Proposed]
- BR-04. A closure feeds the handling of the demand that falls in the closed weeks (MFU-6). [Proposed]

**Edge cases.**
- A closure starts inside a week: the week is partly closed. The capacity for that week is the supplier's own figure, entered by the supplier. [Proposed]
- A closure is entered after the DA is published: the DA records a new version with the cause "Supplier closure" (PEX-6 versions with causes).

**Acceptance criteria.**
- AC-01. A closure of two weeks shows both weeks as "Closed" on the supplier's capacity and on PTI's capacity view.
- AC-02. A confirmed maximum capacity for those weeks is still on record and is not shown as available.

**Open items.** SMD-Q10; the scenario and the actions are in MFU-6.

---

## 2. Decisions

| ID | Decision | Outcome | Source |
|---|---|---|---|
| SMD-D1 | One source per parameter | Each parameter names one source (SAP, a sheet, or hub entry). Two sources never both write | Proposed (my call). Alternative: last write wins, which hides conflicts |
| SMD-D2 | One catalogue | The register extends the PEX-14 catalogue. It adds no second list of fields | Proposed (my call). Alternative: a new catalogue for planning parameters |
| SMD-D3 | Import channel | File import first. Direct Google Sheet reading later, with IT's approval | Proposed (my call). Alternative: read the sheet links now, which needs credentials the hub does not hold |
| SMD-D4 | Preview before apply | An import shows a preview and applies after confirmation | Proposed (my call). Alternative: apply at once, like the stock upload |
| SMD-D5 | "N/A" with the reason | A figure with a missing input reads "N/A" and the reason | **Owner, 2026-12-03** (answer 3). Resolves DRF-D12 (BL-424) |
| SMD-D6 | Supplier view | A supplier reads its own parameters and can flag one as wrong | Proposed (my call). Alternative: no supplier view |
| SMD-D7 | Closure calendar | Per supplier and separate from the hub working calendar | Proposed (my call). Alternative: a closure reason on the capacity week only |

## 3. Questions

| ID | Question | Who answers | Blocks |
|---|---|---|---|
| SMD-Q1 | What does "OTIF Q" mean on the sheet (row 14)? Is it a quarterly OTIF, a target or a quantity? | Material Planner | A register field or none |
| SMD-Q2 | What is "delivery rate" (the meeting asked how its change is handled)? Is it the call-off or delivery frequency, or a rate per day? | Material Planner | SMD-3 BR-03 |
| SMD-Q3 | What do the orange and green rows on the sheet mean? The screenshot has no colour key | Material Planner | The mandatory marks |
| SMD-Q4 | Is there a sheet for raw material (RM) like "Parameter PM"? Which parameters differ? | Material Planner | SMD-1 BR-05 |
| SMD-Q5 | Is "batching or continuous flow" a supplier attribute, or does the MPQ-rate rule stay? | Material Planner | SMD-1 row 8 |
| SMD-Q6 | What is the "lead time for the supplier to catch up on spike demand"? Its unit (days, weeks) and its use in the plan | Material Planner | SMD-1 row 12 |
| SMD-Q7 | Should the register also hold supplier identity, bank data and documents (REQ-E02), or only planning parameters? | Owner; Foundation team | The boundary of this document |
| SMD-Q8 | Who exports the source sheets, and may the hub read a Google Sheet link directly? | IT; Material Planner | SMD-2 BR-01 |
| SMD-Q9 | The SAP source field for each SAP-fed parameter (MOQ, tags, LTP A), and the refresh time | MDM team | SMD-2 BR-01 (feed) |
| SMD-Q10 | Who enters a supplier's closure, and how far ahead must it be entered? | Material Planner | SMD-5 |

## 4. How a build reads this document

The builder reads the register from `masterDataCatalogue.js` and `osipParams.js` first. The import reuses the stock-upload parsers. The change history reuses the ledger pattern. The SAP feed waits on BL-11 and BL-152. The mechanism of a direct sheet read, and the production data model, are design choices outside this document. They need their own technical design, written under the technical documentation standard with the engineering owner. This document does not make them.
