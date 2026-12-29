# Engineering flows: Inventory (INV)

Code pinned at `fa2e95f72bb5923c1bd62422816aa51b722cac35`. Requirements: REQ-E08-01, REQ-E08-02. Pages: `/buyer/inventory` and `/supplier/inventory`. Every `file:line` is at the pin.

## 1. Summary

Inventory shows PTI the stock a supplier holds, what is coming, and how long it lasts. A supplier states its stock by screen, template or API sync. PTI can record a figure for a supplier. The owner set this path as priority P2 (section 5.2). Stock simulation, a separate PTI page, estimates stock on a chosen day. It has rules here and no flowchart.

- **Verbs:** `t_inventorydeclaration_declare` (supplier), `t_inventorydeclaration_record` (PTI), `t_stocksync_pull` (supplier), `t_stocksync_run` (PTI).
- **Entities:** stock declaration (immutable snapshot), sync attempt. Positions, risk, freshness and simulation are derived at read and never stored.
- **Formulas by rule ID:**
  - INV-R1: current stock is the latest snapshot per supplier and material.
  - INV-R6: batch quantities add up to the total.
  - INV-R8, INV-R9: in-production pair and raw-material batches.
  - INV-R15 to INV-R19: weekly cycle, cycle status, staleness, freshness, weekly status.
  - INV-R20 to INV-R23: demand per day, days of supply, risk class, coverage.
  - INV-R25 to INV-R28: stock simulation.
  - INV-R29, INV-R30: update compliance, its pill and the score weight.
  - INV-R31 to INV-R33: the four summary tiles, PTI figures per material, the update mode and the sync connection.
- **Seams:** PTI stock, material master, forecast lines, ASNs and call-offs are sample data. The supplier ERP answer is simulated. The actor is a placeholder. No SAP object for supplier stock is named at the pin.

## 2. Glossary

| Term | Meaning |
|---|---|
| PTI | The buyer company. Its planner uses `/buyer/inventory`. |
| SE | The software engineering team that rebuilds this area. |
| SOH | Stock on hand, in the material's base unit. `totalQty` on a declaration. |
| ROP | Reorder point. The supplier's own ROP is display only. |
| ROH, VERP | Raw material, packaging. |
| Declaration, snapshot | One stored stock record for a supplier and material. A new one is added. None is edited. |
| Position | One derived row for a supplier and material: stock, incoming, demand, risk, freshness. |
| Channel | How a figure arrived: `manual`, `template`, `api`, `pti`. |
| Update mode | A supplier is `api` or `manual`. It alone decides whether Sync is offered. |
| Summary tile | One of the four filters above the PTI table: High risk, PTI stock below PTI ROP, Supplier figures out of date, No lead time on record (INV-R31). |
| Suppliers connected by system | A panel on `/buyer/inventory`. It has one line per supplier whose update mode is `api`, with its last sync and a Sync button for a planner. It lists suppliers only. It hides no table row (INV-R33). |
| Sync from your system | The same sync on `/supplier/inventory`. Only a supplier whose update mode is `api` sees it (INV-R33). |
| Refresh PTI stock | A button on `/supplier/inventory`. Only a supplier with an active access grant sees it. PTI stock in the hub is not updated in real time, so a supplier presses the button to read the current figure, and in production the figure comes from SAP [Owner, 2026-12-03]. At the pin it only re-reads the hub inventory. It fires no verb and does not call SAP (ACC-R9). |
| Record stock from a supplier message | A button on `/buyer/inventory`. Priority P2, an additional feature [Owner, 2026-12-03]. A planner types in stock that a supplier sent by WhatsApp or email. The intended feature is that the system reads a supplier's chat or message by itself. At the pin the planner pastes the message and a parser suggests the figures (INV-F2.1). Nothing is sent or received. The command is `t_inventorydeclaration_record` with channel `pti` (INV-R10). |
| Feedstock to confirm | A tab and a column on `/supplier/inventory`. Feedstock is a component of the ordered material. For one sunscreen packaging, the feedstock is the tube, the sleeve and similar parts [Owner, 2026-12-03]. The supplier confirms a feedstock quantity with `t_feedstock_confirm`. The owner does not detail the split by component. The supplier enters the figure by hand, and the verb stores one quantity per material [Owner, 2026-12-03]. Feedstock is not stock until produced, so the figure never adds to SOH. The verb belongs to the DA, ROP and call-off area, outside these five documents. |
| Update cycle | The week from the previous cutoff, exclusive, to the cutoff, inclusive. |
| Cutoff | Thursday 23:59 WIB by default, moved back to the last working day when Thursday is a holiday. **Amended 2026-12-28:** Tuesday (INV-R15). |
| Stale | The instant `staleAt` has passed. That is the supplier's refresh deadline: the weekly cutoff for a manual supplier, 24 hours after the last successful pull for an API supplier (INV-R17). Missing means no figure. |
| Days of supply | SOH divided by average daily demand. |
| Risk class | `high`, `medium`, `low`, from days of cover against supplier lead time (INV-R22). The alert area reads it (ALR-R2, ALR-R3). |
| Coverage | Supply divided by 30 days of demand: `covered`, `atRisk`, `uncovered`. |
| Planning estimate | A per-pair demand figure used where the forecast does not cover a day. |
| Hub clock | The simulated clock `sdcClock`. The production clock is a [question]. |
| WIB | Western Indonesia Time, UTC plus 7. |
| UNATTRIBUTED | The placeholder actor `NO_PERSON_IN_SESSION`. No person is in the session. |
| Verb | A governed command with a `t_*` id. |
| Atom | The permission a verb requires, such as `stocksync:run`. |
| Seat, lane | A seat holds business roles. A lane is one bundle of atoms. |
| Hook | A policy check the dispatcher runs by registered name, after the field check and before it applies the command. |
| `[Owner]` | A decision of the project owner. |
| `[Code]` | Behaviour read from the prototype with no decision behind it. |
| `[Proposed]` | A rule written for review. It is not decided. |
| `[Default]` | A starting value awaiting the Material Planning team. |
| `[Market]` | A rule taken from market practice. |
| `[MN-…]`, `[Deck p.N]` | A kick-off meeting note, a kick-off deck page. |
| `[CAP-n]`, `[DRC-n]`, `[MR-n]` | A rule of the capacity, DA/ROP/call-off or material requirement set. |
| `[question]` | No file or decision settles it. Listed in section 12. |
| Required, Prototype-only, Sample-data | Rule classes. Production must rebuild Required. The other two must not become rules. |
| INV, CAP, ALR, ACC, TRN | Area prefixes: inventory, capacity, alerts, supplier access, trade names. |
| C1 to C12 | Contract documents in `docs/contracts`. |
| CR-n, BR-n, AC-n | Calculation, business rule and acceptance IDs in `SUPPLIER-HUB-REQUIREMENTS.md`. |
| MAT-Dn, MR-n BR-n, BL-n | A material decision, a material requirement business rule, a backlog item. Each appears in a source tag or a production source. |
| ASN | Advance shipment notice from the supplier. Its in-transit lines count as incoming stock. |
| Call-off | A PTI request for delivery against a contract. A dispatched one counts as incoming stock. |
| t0 | The date of the latest stock record. Stock simulation starts from it. |
| UNVERIFIED | A figure that neither a run nor a named test gives. |

## 3. Actors and permissions

| Seat or lane | Tenancy | Atom | Verbs it may fire | Reads |
|---|---|---|---|---|
| Supplier, `fulfilment` lane | supplier | `inventorydeclaration:declare` (`src/services/transitions/businessRoles.js:557`), `stocksync:pull` (`src/services/transitions/businessRoles.js:560`) | `t_inventorydeclaration_declare`, `t_stocksync_pull`, for its own supplier only | Own positions. PTI stock only where granted |
| Supplier, `commercial` or `back_office` lane | supplier | none | none. The page shows a handoff notice in place of the action | Same reads |
| Planner, `planning` lane | buyer | `inventorydeclaration:record` (`src/services/transitions/businessRoles.js:364`), `stocksync:run` (`src/services/transitions/businessRoles.js:377`), `inventory:simulate` (`src/services/transitions/businessRoles.js:417`) | `t_inventorydeclaration_record`, `t_stocksync_run`, `t_simulation_override_set` | Every position. Stock simulation |
| Other buyer lanes | buyer | none of these | none | Every position |
| Manager, `buyer_all` | buyer | all six buyer lane atoms by derivation (`src/services/transitions/businessRoles.js:679`) | Same as planner | Same as planner |
| IT, `admin` | catalogue role | every atom by derivation (`src/services/transitions/businessRoles.js:712`) | All four. See Q5 | Same as planner |

The lane of `inventorydeclaration:declare` is a judgement the operator left open (`src/services/transitions/businessRoles.js:524`). It is `[Proposed]`. The inventory read hooks check no atom. Scope narrows them.

## 4. System flowchart

```mermaid
flowchart LR
  subgraph SUP["Supplier lane /supplier/inventory"]
    sA["Supplier seat, fulfilment lane"]
    sP["SupplierInventory.jsx, StockEntryPanel, StockUploadPanel, SupplierSyncPanel, WeeklyUpdatePanel"]
  end
  subgraph PTI["PTI lane /buyer/inventory"]
    pA["Planner seat, planning lane"]
    pP["BuyerInventory.jsx, StockEntryPanel in pti mode, BuyerChannelTriage"]
  end
  subgraph HK["Query hooks"]
    hR["useInventory, useStockAccess"]
    hW["useInventoryCommand through useInventoryRunner"]
  end
  subgraph CTX["DataServiceContext"]
    dsR["svc.procurement getInventory"]
    dsW["svc.commands.dispatch"]
  end
  subgraph VB["Verbs"]
    v1["t_inventorydeclaration_declare"]
    v2["t_inventorydeclaration_record"]
    v3["t_stocksync_pull"]
    v4["t_stocksync_run"]
  end
  subgraph DP["Dispatcher checks in order, creation verbs"]
    c1["1 transition exists"] --> c2["2 entity target exists"] --> c3["3 creation scope: owner named"] --> c4["4 role atom in seat roles"] --> c5["5 replay key"] --> c6["6 required fields"] --> c7["7 policy hooks in listed order"] --> c8["8 create"]
  end
  subgraph ST["Stored result"]
    s1["inventoryDeclarationStore: snapshot appended"]
    s2["stockSyncStore: attempt appended"]
  end
  rd["Derived read: allPositions, then masked per reader"]
  sA --> sP
  pA --> pP
  sP -->|"reads"| hR
  pP -->|"reads"| hR
  sP -->|"declare, pull"| hW
  pP -->|"record, sync"| hW
  hW --> dsW
  hR --> dsR
  dsW -->|"t_inventorydeclaration_declare"| v1
  dsW -->|"t_inventorydeclaration_record"| v2
  dsW -->|"t_stocksync_pull"| v3
  dsW -->|"t_stocksync_run"| v4
  v1 --> c1
  v2 --> c1
  v3 --> c1
  v4 --> c1
  c8 -->|"done"| s1
  c8 -->|"done"| s2
  s2 -->|"success adds api rows"| s1
  s1 --> rd
  s2 --> rd
  rd --> dsR
```

No flow file here carries an SAP boundary, so every verb ends `done` at once. The dispatcher refusal vocabulary is `src/services/transitions/refusals.js:61`. `SCOPE_DENIED` and `NOT_FOUND` are thrown before any returned refusal. For a creation verb, scope runs before role, and `STALE_STATE` and `ILLEGAL_TRANSITION` do not run (`src/services/transitions/dispatcher/createDispatcher.js:323`). After a command that did not fail, the mock service reruns the alert observer (`src/services/data/mock/MockCommandService.js:7038`).

## 5. Flows

### 5.1 Supplier states stock by screen or template (`t_inventorydeclaration_declare`)

```mermaid
flowchart TD
  a1["INV-F1.1 · Supplier opens page, one row per assigned material"]
  a2["INV-F1.2 · Supplier types a row or uploads a template"]
  a3{"INV-F1.3 · Page check finds a problem?"}
  a4["INV-F1.4 · Submit blocked, or template row listed as refused"]
  a5["INV-F1.5 · Page sends one declare per accepted material"]
  a6{"INV-F1.6 · Supplier owns the pair?"}
  a7(["INV-F1.7 · SCOPE_DENIED thrown"])
  a8{"INV-F1.8 · Seat holds the atom?"}
  a9(["INV-F1.9 · ROLE_NOT_PERMITTED"])
  a10{"INV-F1.10 · Required fields present?"}
  a11(["INV-F1.11 · MISSING_FIELDS"])
  a12{"INV-F1.12 · All three hooks pass?"}
  a13(["INV-F1.13 · POLICY_REJECTED with hook name"])
  a14["INV-F1.14 · Snapshot stored, unit and channel set"]
  a15["INV-F1.15 · Reads refresh, alert observer runs"]
  a1 --> a2 --> a3
  a3 -->|"yes"| a4
  a3 -->|"no"| a5
  a5 -->|"t_inventorydeclaration_declare"| a6
  a6 -->|"no"| a7
  a6 -->|"yes"| a8
  a8 -->|"no"| a9
  a8 -->|"yes"| a10
  a10 -->|"no"| a11
  a10 -->|"yes"| a12
  a12 -->|"no"| a13
  a12 -->|"yes"| a14 --> a15
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| INV-F1.1 | Page reads positions for the supplier. One list. Raw and packaging split only for a supplier that supplies both | split when count of ROH rows above 0 and count of VERP rows above 0 | none | INV-R20 |
| INV-F1.2 | Manual form or template upload. Both carry the same fields | none | none | INV-R11 |
| INV-F1.3 | Form: number read, production pair, batch total, batch dates, raw-material batches. Template: `validateStockRows` per material group of rows | Number read per INV-R11. Batch total is the sum of batch quantities against SOH. Group refused or accepted together | page codes `missingField`, `notAssigned`, `unitMismatch`, `ambiguousNumber`, `batchTotal`, `conflictingRows` and others | INV-R11, INV-R12 |
| INV-F1.4 | Submit disabled in the form. A template row is listed with its row number and reason. Valid rows still go | none | none | INV-R12 |
| INV-F1.5 | Payload: `supplierId`, `materialCode`, `totalQty`, optional ROP, in-production pair, batches, channel `manual` or `template` | none | none | INV-R10 |
| INV-F1.6 | Owner is the payload supplier when the pair is assigned, else null. A supplier scope needs owner equal to its own id | owner = supplierId when assigned by supply assignment, relationship or forecast line, else null | `SCOPE_DENIED` (thrown, shown as not assigned) | INV-R2 |
| INV-F1.7 | Nothing stored. The page maps a thrown `SCOPE_DENIED` to "not assigned" | none | `SCOPE_DENIED` (thrown) | INV-R2 |
| INV-F1.8 | Role gate on the seat roles | atom `inventorydeclaration:declare` in the seat atoms | `ROLE_NOT_PERMITTED:inventorydeclaration:declare` | INV-R3 |
| INV-F1.9 | Command ends `failed`. Nothing stored | none | as INV-F1.8 | INV-R3 |
| INV-F1.10 | `materialCode` and `totalQty` must not be empty. Zero passes | empty means undefined, null, blank text or empty list | `MISSING_FIELDS:totalQty` | INV-R4 |
| INV-F1.11 | Command ends `failed` | none | as INV-F1.10 | INV-R4 |
| INV-F1.12 | Hooks in order: material known, batch total, detail valid | material in master. Batch sum equals total, exact equality, only when batches exist. Detail per INV-R7 to INV-R9 | `POLICY_REJECTED:sdc_material_known`, `POLICY_REJECTED:inv_declare_batch_total`, `POLICY_REJECTED:inv_declare_detail_valid` | INV-R5, INV-R6, INV-R7, INV-R8, INV-R9 |
| INV-F1.13 | Reason reads `POLICY_REJECTED:<hook>:<text>`. Nothing stored | none | as INV-F1.12 | INV-R5 |
| INV-F1.14 | `create` copies the unit from the master, sets channel, stamps hub time, assigns `inv-9NNN`. Malformed batches and runs are dropped | uom = master canonical unit. totalQty = payload number, else 0 | none | INV-R10, INV-R1 |
| INV-F1.15 | Inventory, access, capacity and alert reads refresh. The stock simulation read does not (Q15) | none | none | INV-R1 |

### 5.2 PTI records stock for a supplier (`t_inventorydeclaration_record`)

Priority P2 [Owner, 2026-12-03]. The owner treats this path, and the reading of a supplier's chat or message, as an additional feature.

```mermaid
flowchart TD
  b1["INV-F2.1 · Planner opens Record stock, or a triaged reply pre-fills the form"]
  b2["INV-F2.2 · Planner picks supplier and material, enters figures"]
  b3{"INV-F2.3 · Page check finds a problem?"}
  b4["INV-F2.4 · Submit blocked"]
  b5{"INV-F2.5 · Pair named in governed data?"}
  b6(["INV-F2.6 · SCOPE_DENIED thrown, unresolved owner"])
  b7{"INV-F2.7 · Seat holds record atom, fields and hooks pass?"}
  b8(["INV-F2.8 · ROLE_NOT_PERMITTED, MISSING_FIELDS or POLICY_REJECTED"])
  b9["INV-F2.9 · Snapshot stored with channel pti"]
  b1 --> b2 --> b3
  b3 -->|"yes"| b4
  b3 -->|"no, fires t_inventorydeclaration_record"| b5
  b5 -->|"no"| b6
  b5 -->|"yes"| b7
  b7 -->|"no"| b8
  b7 -->|"yes"| b9
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| INV-F2.1 | The triage surface pre-fills the same form. It records through no second path | none | none | INV-R10 |
| INV-F2.2 | Supplier list comes from the positions read | none | none | INV-R20 |
| INV-F2.3 | Same form checks as INV-F1.3, with channel `pti` for the production pair | as INV-F1.3 | none | INV-R8, INV-R9, INV-R11 |
| INV-F2.4 | Submit disabled | none | none | INV-R11 |
| INV-F2.5 | A buyer scope needs an owner for the pair, because the target requires one | owner as INV-F1.6 | `SCOPE_DENIED` (thrown) | INV-R2 |
| INV-F2.6 | Nothing stored | none | `SCOPE_DENIED` (thrown) | INV-R2 |
| INV-F2.7 | Same checks as INV-F1.8 to INV-F1.12 with atom `inventorydeclaration:record` | as INV-F1.12 | `ROLE_NOT_PERMITTED:inventorydeclaration:record`, `MISSING_FIELDS`, `POLICY_REJECTED` | INV-R3, INV-R4, INV-R6, INV-R7 |
| INV-F2.8 | Command ends `failed` | none | as INV-F2.7 | INV-R3 |
| INV-F2.9 | Channel is always `pti` for a buyer scope. The audit actor is the buyer. The stored row has no flag | channel = pti when scope is buyer | none | INV-R10 |

### 5.3 API sync (`t_stocksync_pull`, `t_stocksync_run`)

```mermaid
flowchart TD
  c1["INV-F3.1 · Sync button shown for an API-connected supplier"]
  c2["INV-F3.2 · Supplier presses its own button, or planner presses for it"]
  c3{"INV-F3.3 · Supplier named and assigned, seat holds atom?"}
  c4(["INV-F3.4 · SCOPE_DENIED thrown or ROLE_NOT_PERMITTED"])
  c5{"INV-F3.5 · Supplier is API-connected?"}
  c6(["INV-F3.6 · POLICY_REJECTED NOT_API_CONNECTED"])
  c7{"INV-F3.7 · Supplier system answers?"}
  c8["INV-F3.8 · One api row per figure, attempt recorded as success"]
  c9["INV-F3.9 · Attempt recorded as failed, earlier figures kept"]
  c10["INV-F3.10 · Reads refresh, failure and time shown"]
  c1 --> c2
  c2 -->|"t_stocksync_pull"| c3
  c2 -->|"t_stocksync_run"| c3
  c3 -->|"no"| c4
  c3 -->|"yes"| c5
  c5 -->|"no"| c6
  c5 -->|"yes"| c7
  c7 -->|"yes"| c8 --> c10
  c7 -->|"no"| c9 --> c10
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| INV-F3.1 | A row is `apiConnected` when the supplier's update mode is `api` | apiConnected = stockUpdateModeOf(supplier) equals api. The administrator sets the mode (INV-R33) | none | INV-R13, INV-R33 |
| INV-F3.2 | Payload is the supplier id only. PTI presses per supplier, the supplier presses for itself | none | none | INV-R3 |
| INV-F3.3 | Scope: owner is the payload supplier when it has assignments. A supplier scope needs owner equal to itself. Then role atom `stocksync:pull` or `stocksync:run`. Field `supplierId` | owner = supplierId when it appears in the assignment list | `SCOPE_DENIED` (thrown), `ROLE_NOT_PERMITTED:stocksync:pull`, `ROLE_NOT_PERMITTED:stocksync:run` | INV-R2, INV-R3 |
| INV-F3.4 | Nothing recorded. A missing or unknown supplier id also ends here, before the field check | none | as INV-F3.3 | INV-R2 |
| INV-F3.5 | Hook `stock_sync_connected` asks the one resolver | update mode of the supplier now | `POLICY_REJECTED:stock_sync_connected:NOT_API_CONNECTED` | INV-R13 |
| INV-F3.6 | Command ends `failed`. Nothing recorded | none | as INV-F3.5 | INV-R13 |
| INV-F3.7 | The mock reads the sample answer for the supplier. A supplier with no entry fails with `NO_ENDPOINT` | answer = sample list entry, else failed NO_ENDPOINT | none | INV-R14, INV-R33 |
| INV-F3.8 | Each figure becomes a declaration stamped now, channel `api`. No hook runs on these rows | SOH = figure soh. Production date = today plus completion days | none | INV-R14 |
| INV-F3.9 | The command still ends `done`. Only the attempt is stored, with the error key and time | none | none | INV-R14 |
| INV-F3.10 | Panel reads last attempt. A failure after the last figure shows "Last pull failed" and does not make the figure stale | pullFailedAt = latest attempt time when it failed and is not before the last figure | none | INV-R14, INV-R17 |

### 5.4 PTI reads stock positions (no verb)

```mermaid
flowchart TD
  d1["INV-F4.1 · Page reads getInventory"]
  d2["INV-F4.2 · One position per assigned pair"]
  d3["INV-F4.3 · Demand, incoming, staleness added"]
  d4{"INV-F4.4 · Supplier reader?"}
  d5["INV-F4.5 · PTI stock hidden unless granted"]
  d6["INV-F4.6 · Risk class, coverage, freshness per row"]
  d7["INV-F4.7 · Type tab, tiles, filters narrow the rows"]
  d1 --> d2 --> d3 --> d4
  d4 -->|"yes"| d5 --> d6
  d4 -->|"no"| d6
  d6 --> d7
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| INV-F4.1 | Scope narrows a supplier reader to its own rows. PTI reads every row | none | none | INV-R20 |
| INV-F4.2 | A pair is skipped when the master has no entry for the material. The row carries the latest declaration, or null figures | latest declaration by INV-R1. PTI SOH and ROP by material code (INV-R32) | none | INV-R1, INV-R32 |
| INV-F4.3 | Average daily demand, incoming items, `staleAt`, last attempt. Production items come from the runs, else from the single pair | per INV-R20, INV-R24, INV-R17 | none | INV-R17, INV-R20, INV-R24 |
| INV-F4.4 | Only the supplier reader is masked | none | none | INV-R20 |
| INV-F4.5 | PTI SOH and ROP become null without an active grant that covers the material. Owned by supplier access | grant active and (no material list or material in list) | none | section 9 |
| INV-F4.6 | Page derives per row | days per INV-R21, class per INV-R22, coverage per INV-R23, freshness per INV-R18 | none | INV-R18, INV-R21, INV-R22, INV-R23 |
| INV-F4.7 | Default tab is raw material unless the address names a material. Tiles: high risk, PTI below ROP, stale, no lead time | PTI below ROP when ptiSoh below ptiRop and both exist. Stale when freshness is not current. No lead time when the lead time is not a positive number. The tile rules are INV-R31 | none | INV-R18, INV-R22, INV-R31 |

### 5.5 Weekly cycle and staleness (no verb)

```mermaid
flowchart TD
  e1["INV-F5.1 · Now falls in an update cycle"]
  e2["INV-F5.2 · Each assigned material counted as updated, missing or not counted"]
  e3["INV-F5.3 · staleAt set by mode"]
  e4{"INV-F5.4 · Now after staleAt?"}
  e5["INV-F5.5 · Figure shown stale"]
  e6["INV-F5.6 · Weekly panel: counts, missing list, reminder"]
  e1 --> e2 --> e3 --> e4
  e4 -->|"yes"| e5 --> e6
  e4 -->|"no"| e6
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| INV-F5.1 | Cutoff is the setting day and time in WIB, moved back to a working day | cutoff = cutoffDay at cutoffTime minutes, in the calendar zone | none | INV-R15 |
| INV-F5.2 | A record counts when accepted in the cycle, from any channel | updated when a record has declaredAt in (start, cutoff] | none | INV-R16 |
| INV-F5.3 | Precedence: override days, API hours, group days for manual, next cutoff for manual | per INV-R17 | none | INV-R17 |
| INV-F5.4 | Strict comparison | stale when now is after staleAt. Missing when no figure | none | INV-R18 |
| INV-F5.5 | Pill and filter "stale" | none | none | INV-R18 |
| INV-F5.6 | Counts, missing list, missed list, reminders 09:00 WIB the working day before the cutoff day and on it | per INV-R19 | none | INV-R19 |

## 6. State diagrams

Both machines have one state. Each verb is a creation. Nothing leaves `Declared` or `Recorded` (`src/services/transitions/flows/inventoryDeclaration.flow.js:70`, `src/services/transitions/flows/stockSync.flow.js:35`).

```mermaid
stateDiagram-v2
  [*] --> Declared : t_inventorydeclaration_declare, supplier owns the pair, hooks pass
  [*] --> Declared : t_inventorydeclaration_record, buyer scope with named owner, hooks pass
  Declared --> [*]
```

```mermaid
stateDiagram-v2
  [*] --> Recorded : t_stocksync_pull, own supplier, connected
  [*] --> Recorded : t_stocksync_run, planner, connected
  Recorded --> [*]
```

## 7. Rule index

| Rule ID | Rule in plain words | Class | Source tag | Production source | file:line | Pinning test | Given / When / Then |
|---|---|---|---|---|---|---|---|
| INV-R1 | A declaration is added, never edited. Current stock is the one with the highest insertion number per pair, not the latest `declaredAt` | Required | [Code] | Hub store [question] | `src/services/data/mock/stores/inventoryDeclarationStore.js:92` | `src/services/data/mock/inventoryCommand.test.js:123` | Given sup-005 PK-PETB-8810 with 1000. When a planner records 777. Then the latest row is 777, channel `pti` (run) |
| INV-R2 | A creation names its owner: the payload supplier, only when the pair is assigned. A supplier scope must equal it. A buyer scope needs an owner too | Required | [Code] | All generated POs [Owner, 2026-12-03] (Q20) | `src/services/data/mock/MockCommandService.js:3238` | `src/services/data/mock/inventoryDeclarationRecord.test.js:168` | Given sup-005. When it declares RM-COCO-8200 of sup-001, or names sup-002. Then `SCOPE_DENIED` thrown both times. A buyer record on an unassigned pair also throws (run) |
| INV-R3 | Each verb needs its atom: declare and pull in the supplier `fulfilment` lane, record and run in the buyer `planning` lane. Lane placement of declare is `[Proposed]` | Required | [Code] | Identity provider roles, C10 [question] | `src/services/transitions/dispatcher/createDispatcher.js:386` | `src/services/data/mock/inventoryDeclarationRecord.test.js:180` | Given sup-005 with lanes supplier and commercial. When it declares. Then `ROLE_NOT_PERMITTED:inventorydeclaration:declare`. A buyer planner firing declare is refused the same way (run) |
| INV-R4 | `materialCode` and `totalQty` are required. Zero passes. A blank sync `supplierId` never reaches this check | Required | [Code] | none | `src/services/transitions/flows/inventoryDeclaration.flow.js:85` | `src/services/data/mock/inventoryCommand.test.js:156` | Given no `totalQty`. Then `MISSING_FIELDS:totalQty`. Given `totalQty` 0. Then `done` (run) |
| INV-R5 | The material must be in the master, so a unit exists. Reachable only for a pair that is assigned but unknown | Required | [Code] | Material master, C9 [question] | `src/services/data/mock/MockCommandService.js:3196` | `src/services/data/mock/masterMissRefusal.test.js:230` | The hook refuses a bogus code by name (test). No assigned pair is missing from the master, so the case has no run through the verb. UNVERIFIED |
| INV-R6 | When batches are given, their quantities must add to the total. Exact equality. CR-19 | Required | [Code] | none | `src/services/data/mock/MockCommandService.js:3330` | `src/services/data/mock/inventoryCommand.test.js:156` | Given total 1000, batches 600 and 300. Then `POLICY_REJECTED:inv_declare_batch_total` (sum 900). Given total 900 with the same batches. Then `done` (run) |
| INV-R7 | Optional detail is well formed. ROP and in-production are at least 0. The completion date is `YYYY-MM-DD`. The channel is `template` or `manual`. Each batch date is a day. Manufacturing is not after expiry and not after today | Required | [Code] | none | `src/services/data/mock/MockCommandService.js:3360` | `src/services/data/mock/inventoryCommand.test.js:183` | Given channel `api`, or date `20-10-2026`, or manufacture 2026-09-01 with expiry 2026-08-01, or manufacture 2099-01-01 on clock 2026-08-31. Then `POLICY_REJECTED:inv_declare_detail_valid` each time (run) |
| INV-R8 | In production is required, zero allowed. The completion date is required when it is above 0. The API channel is exempt, but pulls skip the verb | Required | [Owner] MAT-D4, 2026-09-29 | Supplier ERP field [question] | `src/services/transitions/inventoryRules.js:796` | `src/services/transitions/inventoryRules.test.js:617` | Given in production missing. Then `missingField`. Given 5 and no date. Then `productionDateMissing`. Given 5 and 2026-10-20. Then `done` (run) |
| INV-R9 | A raw material with SOH above 0 needs batches, each with an expiry date. Packaging, zero SOH and API are exempt | Required | [Owner] 2026-11-10 | none | `src/services/transitions/inventoryRules.js:860` | `src/services/transitions/inventoryRules.test.js:769` | Given AI-NIAC-6601 SOH 100 and no batch. Then `rawMaterialBatchRequired`. Batch without expiry gives `rawMaterialExpiryRequired`. With expiry 2027-01-31 or with SOH 0, `done` (run) |
| INV-R10 | The stored unit is the master unit. The channel is `pti` for a buyer scope, else `template` or `manual`. Time is the hub clock | Required | [Code] | Master unit C9. Clock [question] | `src/services/transitions/inventoryRules.js:1335` | `src/services/transitions/inventoryRules.test.js:676` | Given a planner record. Then channel `pti`. Given supplier channel `template`. Then channel `template` (run) |
| INV-R11 | A typed number must read the same in Indonesian and English format. Negative and text are refused. CR-18 | Required | [Code] | none | `src/services/transitions/inventoryRules.js:1035` | `src/services/transitions/inventoryRules.test.js:463` | `1.500` gives `ambiguousNumber`. `1,5` gives 1.5. `1.500,5` gives 1500.5. `-5` gives `notANumber` (run) |
| INV-R12 | A template is checked per material group of rows, in a fixed order. A group is accepted or refused whole. A blank row is skipped | Required | [Proposed] BR-05 | none | `src/services/transitions/inventoryRules.js:1086` | `src/services/transitions/inventoryRules.test.js:502` | Order: assigned, SOH and unit present, conflicting rows, unit, numbers, production pair, batches, batch total, raw batches. By reading, UNVERIFIED by run |
| INV-R13 | Sync is allowed only for a supplier whose update mode is `api` | Required | [Owner] BR-12, 2026-09-29 | Supplier master update mode [question] | `src/services/data/mock/MockCommandService.js:3555` | `src/services/data/mock/inventoryCommand.test.js:402` | Given sup-002 (manual). Then `POLICY_REJECTED:stock_sync_connected:NOT_API_CONNECTED`. Given sup-001 (api). Then `done` (run) |
| INV-R14 | A sync attempt is always stored. Success adds one `api` declaration per figure. Failure adds the attempt only and the command still ends `done` | Required | [Owner] MAT-D17 | Supplier ERP contract BL-25 [question] | `src/services/data/mock/MockCommandService.js:3512` | `src/services/data/mock/inventoryCommand.test.js:382` | Given sup-001. Then RM-COCO-8200 reads 17500 and RM-LAURIC-7200 reads 9000, channel `api`. Given sup-003. Then a failed attempt `timeout` is stored and `staleAt` stays 2026-09-01T02:00Z (run) |
| INV-R15 | The cycle is (previous cutoff, cutoff]. The cutoff is Thursday 23:59:00 WIB, moved to the last earlier working day. **Amended 2026-12-28:** the cutoff is Tuesday 23:59 WIB [Owner, 2026-12-28; CLO-6 BR-02]. The code at the pin uses Thursday (BL-465) | Required | [Owner] MAT-D7, 2026-09-29 | Hub calendar from SAP [question] | `src/services/transitions/updateCycle.js:88` | `src/services/transitions/updateCycle.test.js:40` | At 2026-10-01 16:59:00Z the cycle ends 2026-10-01T16:59Z. At 16:59:30Z it ends 2026-10-08T16:59Z. With Thursday a holiday the cutoff is 2026-09-30T16:59Z (run) |
| INV-R16 | Per assigned material: `updated` with a record in the cycle from any channel, `missing`, or `notCounted` when assigned in the cycle. Assigned after the cutoff is left out | Required | [Owner] MAT-D7 | none | `src/services/transitions/updateCycle.js:147` | `src/services/transitions/updateCycle.test.js:125` | Materials A, B, C (assigned in cycle), D (after cutoff). Then A updated, B missing, C notCounted, D absent (run) |
| INV-R17 | `staleAt`: override days after the last update, else API hours after the last successful pull, else group days for manual, else the next cycle's cutoff | Required | [Owner] MAT-D8 | none | `src/services/transitions/updateCycle.js:210` | `src/services/transitions/updateCycle.test.js:171` | Manual, updated 2026-09-29: stale after 2026-10-08T16:59Z. API, pull 2026-10-02T03:00Z, 24 hours: 2026-10-03T03:00Z. Override 5 days: 2026-10-06T03:00Z (run) |
| INV-R18 | Freshness is `missing` with no figure, `stale` when now is after `staleAt`, else `current`. A failed pull alone does not make it stale | Required | [Owner] MAT-D17 | none | `src/services/transitions/inventoryRules.js:409` | `src/services/transitions/inventoryRules.test.js:171` | Given a failed pull after the last figure. Then freshness stays `current` and `lastPullFailedAt` is set (run, sup-003) |
| INV-R19 | Weekly status lists updated, missing and missed materials. Reminders at 09:00 WIB on the working day before the cutoff day and on it | Required | [Owner] MR-1 BR-04 | Email service BL-153 [question] | `src/services/transitions/updateCycle.js:267` | `src/services/transitions/updateCycle.test.js:247` | Rows A updated, B updated last week, C never. Then updated A, missing B and C, missed C. Reminders 2026-09-30T02:00Z and 2026-10-01T02:00Z (run) |
| INV-R20 | Average daily demand is the sum over the next 30 days of each day's forecast, divided by 30. A month's forecast is spread by day. A day with no forecast uses the planning estimate | Required | [Code] CR-01, demand basis [Proposed] | Forecast publication C8 [question] | `src/services/transitions/inventoryRules.js:146` | `src/services/transitions/inventoryRules.test.js:118` | Given October 3100 and no estimate, from 2026-10-05. Then 2700 over 27 days, divided by 30 is 90, source `forecast`. Estimate 5 and no lines gives 5. Neither gives null (run) |
| INV-R21 | Days of supply is SOH divided by average daily demand. No SOH or demand gives null. Bands apply only without a lead time. The cut points are the global values unless the material group overrides them (by reading, REQ-E08-05 BR-03, ALR-R3) | Required | [Code] CR-01, CR-02 | none | `src/services/transitions/inventoryRules.js:180` | `src/services/transitions/inventoryRules.test.js:77` | 600 over 20 is 30 days. Bands: below 14 critical, below 30 warning, to 60 healthy, above 60 excess. 13.9 critical, 14 warning, 30 healthy, 60.1 excess (run) |
| INV-R22 | Risk class: high below 1 times lead time, medium below 1.5 times, else low. Without a lead time the day bands decide. No cover reads low. The multiples are the global values unless the material group overrides them (by reading, REQ-E08-05 BR-03, ALR-R2) | Required | [Owner] CR-24, 2026-09-21 | Lead time from master data [question] | `src/services/transitions/inventoryRules.js:249` | `src/services/data/mock/leadTimeRisk.test.js:70` | Lead time 21. Cover 20 high, 21 medium, 31 medium, 31.5 low. No lead time: 10 high, 45 low. No cover low (run) |
| INV-R23 | Coverage is (supplier SOH plus all incoming) divided by 30 days of average demand. Covered at 1.0, at risk from 0.8, else uncovered. No demand or no SOH is covered | Required | [Code] CR-03 | none | `src/services/transitions/inventoryRules.js:371` | `src/services/transitions/inventoryRules.test.js:133` | SOH 500 plus 100 incoming. Demand 20 a day gives 1.0 covered. 25 gives 0.8 at risk. 40 gives 0.5 uncovered. No demand covered (run) |
| INV-R24 | Incoming is split. In production comes from the runs, else the single pair. In transit comes from ASNs `Submitted` or `In Transit` and call-offs whose delivery is `dispatched` or `atRisk`, never twice for one ASN | Required | [Owner] BR-10, 2026-09-21 | ASNs REQ-E07-04, call-offs REQ-E09-03 [question] | `src/services/transitions/inventoryRules.js:320` | `src/services/transitions/inventoryRules.test.js:256` | Given a dispatched call-off whose ASN is already counted. Then the ASN counts once. Read-only in the form: `src/pages-v2/inventory/inTransitReadOnly.test.jsx:26` |
| INV-R25 | Stock simulation: available on day d is SOH at t0. Subtract ASNs shipped after t0. Add to-distributor legs with ETA after t0. Add in-production completing after t0. Free to call off is available minus called off not shipped | Required | [Owner] MR-7, 2026-09-29 | Planner page only [question] | `src/services/transitions/simulateSupplierStock.js:694` | `src/services/transitions/simulateSupplierStock.test.js:194` | Test: available 8,300, called off not shipped 3,000, free 5,300, PTI inbound 1,200. Not run by me |
| INV-R26 | In-production quantity completing in a week is capped to the group's allocated capacity for that week, scaled the same for each material. No confirmed capacity means no cap | Required | [Owner] MAT-D11 | Capacity submissions, owned by CAP | `src/services/transitions/simulateSupplierStock.js:359` | `src/services/transitions/simulateSupplierStock.test.js:337` | Test: 3,000 plus 1,000 against 2,000 allocated counts 1,500 and 500. Not run by me |
| INV-R27 | A to-distributor leg uses its ETA, else ETD plus the shortest principal lead time, else it is not counted and flagged | Required | [Owner] MR-7 | none | `src/services/transitions/simulateSupplierStock.js:428` | `src/services/transitions/simulateSupplierStock.test.js:367` | Test: ETD 2026-08-20 plus 45 days is 2026-10-04. Not run by me |
| INV-R28 | A planner input must name a known supplier and material, a field of `soh`, `inProduction` or `toDistributor`, and a quantity of 0 or more. SOH takes no date. The other two need a `YYYY-MM-DD` date. A check date must be a day and not before t0 | Required | [Owner] MR-7 | none | `src/services/transitions/simulateSupplierStock.js:838` | `src/services/data/mock/simulationOverrideCommand.test.js:92` | Run: `DATE_NOT_ALLOWED`, `UNKNOWN_SUPPLIER`, `UNKNOWN_MATERIAL`, `UNKNOWN_FIELD`, `INVALID_QUANTITY` for -1 and NaN, `DATE_REQUIRED`, `INVALID_DATE`, null for a good input |
| INV-R29 | Update compliance per supplier covers the last 13 completed cycles, oldest first. Each cycle is judged by the update mode at its cutoff. Manual: compliant when every material assigned for the whole cycle was updated in it. API: compliant when a successful pull happened on every working day of the cycle. A failed pull or a stock record does not stand in. The first 4 cycles after the first assignment are not counted. Fewer than 4 counted weeks gives no figure. Percent is compliant over counted, rounded to a whole number | Required | [Owner] MR-2 BR-01 to BR-03, 2026-09-29 | Stock records, sync attempts, hub calendar [question] | `src/services/transitions/updateCompliance.js:210` | `src/services/transitions/updateCompliance.test.js:102` | Test: 13 weeks, M1 and M2 updated every week except M2 in the cycle ending 2026-09-03. Then that week is `missed` and pct equals Math.round(12 / 13 * 100). Onboarded 2026-07-30 gives 3 counted weeks and pct null. Onboarded 2026-07-23 gives 4 counted weeks and pct 100 (test `:214`). Not run by me |
| INV-R30 | The compliance pill is plain at or above `compliance.warnPct`, amber below it, red below `compliance.flagPct`, and `noHistory` for no figure. Performance score is (1 minus w) times the delivery score plus w times compliance percent, with w from `compliance.scoreWeight`. With no figure the score is the delivery score alone | Required | [Owner] MR-2 BR-04, BR-27, 2026-09-29 | Performance scoring [question] | `src/services/transitions/updateCompliance.js:251` | `src/services/data/performanceRules.test.js:390` | Run: thresholds 80 and 60 give null `noHistory`, 59 `red`, 79 `amber`, 80 `plain`. Delivery 90 and 90, no rejections, compliance 50, default weight gives 86. Compliance null gives 90 |
| INV-R31 | Four summary tiles filter the PTI table. Each counts rows of every material type. A row is one supplier and material pair. High risk: risk class `high` (INV-R22). PTI stock below PTI ROP: both figures exist and PTI SOH is below PTI ROP. Supplier figures out of date: the refresh deadline has passed (INV-R17) or the row has no figure, so freshness is not `current` (INV-R18). No lead time on record: the lead time is not a positive number. A material with two suppliers counts twice. The type tab, search and PIC filter do not change a tile count (by reading) | Required | [Code] P-01, REQ-E08-05 BR-01 | none | `src/pages-v2/BuyerInventory.jsx:144` | `src/pages-v2/BuyerInventory.riskFirst.page.test.jsx:70` | Run, sample data, hub clock 2026-08-31T12:00:00Z, 20 rows: High risk 10, PTI below ROP 4, out of date 5 rows (4 materials, one row has no figure), no lead time 1. PTI 30000 and ROP 40000 is below, 40000 and 40000 is not, a null figure is not. Lead time null, 0, -3 and NaN are missing, 14 is not |
| INV-R32 | A row finds its PTI SOH and PTI ROP by material code alone. Every supplier row of one material shows the same two figures. Supplier SOH, supplier ROP, lead time, demand, incoming and risk belong to the supplier and material pair. A material that PTI holds and no supplier is assigned to has no row (by reading) | Required | [Code] | PTI stock from SAP, and the ROP source, Q17 [question] | `src/services/transitions/inventoryRules.js:537` | none found | Run: RM-EMUL-3310 is assigned to sup-002 (SOH 4000) and sup-005 (SOH 1500). Then two rows, each with PTI SOH 5000 and PTI ROP 4000 |
| INV-R33 | A supplier's update mode is set only through one form, `/buyer/admin/suppliers`, and the verb `t_supplier_set_update_mode`. The atom `supplier:set-update-mode` sits in the `compliance` lane. `admin` derives it and `buyer_all` keeps it (by reading). A planner and a supplier seat are refused. The mode must be `api` or `manual`. The hub holds no endpoint, credential or field format. A pull for an `api` supplier reads the sample connection list. A supplier with no entry there stores a failed attempt `NO_ENDPOINT`, and the command still ends `done`. The Sync buttons exist only for an `api` supplier (INV-R13) | Required | [Owner] MR-1 BR-02, REQ-E08-02 BR-12, 2026-09-29 | Supplier master update mode. Supplier ERP contract BL-25. Q19 [question] | `src/services/transitions/flows/supplierOverlay.flow.js:42` | `src/pages-v2/admin/AdminSuppliers.test.jsx:41` | Run: a planner and a supplier seat get `ROLE_NOT_PERMITTED:supplier:set-update-mode`. The `compliance` lane with mode `bogus` gets `POLICY_REJECTED:supplier_update_mode_valid:UPDATE_MODE_INVALID`. Set sup-002 to `api`: a planner sync ends `done` and stores `NO_ENDPOINT`. Set it back to `manual`: a planner sync gets `POLICY_REJECTED:stock_sync_connected:NOT_API_CONNECTED` |

**Not detailed:** the fixed template header text and its EN and ID suffix (`src/services/transitions/inventoryRules.js:688`), supplier and packaging filters, the PIC filter, tile labels and table column order. Also the "My materials" tab (owned by trade names), CSV export and the Scheduled sync note. They change no stored value, status, refusal or notification.

## 8. Data contract

| Entity | Field | Type | Written by |
|---|---|---|---|
| InventoryDeclaration | `id` | `inv-NNNN`, seed `inv-0xxx`, live `inv-9xxx` | store |
| | `supplierId`, `materialCode` | text | payload, checked by INV-R2 |
| | `declaredAt` | ISO instant | hub clock at create |
| | `totalQty` | number | payload. Stored as 0 when not a number (Q2) |
| | `uom` | master unit | master, never payload |
| | `batches[]` | batch number, qty, optional manufacturing and expiry date | payload. Malformed rows dropped |
| | `supplierRop` | number, optional, display only | payload |
| | `inProductionQty`, `productionCompletionDate` | number, `YYYY-MM-DD` | payload |
| | `inProductionRuns[]` | quantity, optional completion date | payload, or the weekly page |
| | `channel` | `manual`, `template`, `api`, `pti` | target from scope |
| | `provenance` | source `SUPPLIER`, liveness `SIMULATED` | target |
| StockSyncAttempt | `id`, `supplierId`, `at` | `sync-NNNN`, text, ISO instant | store, hub clock |
| | `outcome`, `errorKey` | `success` or `failed`, text | simulated pull answer |
| InventoryPosition (derived) | stock, ROP, incoming, `avgDailyDemand`, `leadTimeDays`, `staleAt`, `lastSync`, `lastPullFailedAt`, `apiConnected`, batches | see `src/services/data/types.js:627` | read model, never stored |

The area also reads these outside data: supply assignments, material master (unit, type, group, planning group) and PTI stock (`ptiSoh`, `ptiRop`). It reads forecast lines, ASNs and call-offs. It reads supplier update mode, working calendar and hub settings.

| Hub setting | Default at the pin | Read at |
|---|---|---|
| `stockUpdate.cutoffDay`, `stockUpdate.cutoffTime` | 4 (Thursday), 1439 minutes | `src/services/transitions/hubSettings.js:646` |
| `stockSync.intervalHours`, `stale.apiHours` | 2, 24 | `src/services/transitions/hubSettings.js:623` |
| `bands.criticalBelowDays`, `warningBelowDays`, `healthyUpToDays` | 14, 30, 60 | `src/services/transitions/hubSettings.js:256` |
| `risk.mediumBelowMultiple`, high multiple fixed | 1.5, 1 | `src/services/transitions/hubSettings.js:800` |
| `coverage.coveredFromPct`, `coverage.atRiskFromPct` | 100, 80 | `src/services/transitions/hubSettings.js:287` |

## 9. Linked rules

| Neighbour | What this area reads | Owner and rule ID | file:line |
|---|---|---|---|
| Stock simulation page, verb `t_simulation_override_set` | Latest declaration, capacity, ASNs, call-offs | INV-R25 to INV-R28 here. Verb in the simulation override flow | `src/services/transitions/flows/simulationOverride.flow.js:30` |
| Supplier stock update mode, verb `t_supplier_set_update_mode` | Mode decides Sync and staleness | INV-R33 here. The verb lives in the supplier overlay flow | `src/services/data/mock/supplierMaster.js:41` |
| Alert thresholds and stale periods | Per supplier and material stale days, group stale days | ALR-R9 reads the stale period. ALR-R2 and ALR-R3 read the bands. INV-R17 sets `staleAt` from the same days | `src/services/transitions/inventoryConfig.js:134` |
| Inventory alerts, reason codes | Alert observer runs after each command that did not fail | ALR-R21 (clear after a command) and ALR-R22 (close reason) | `src/services/data/mock/MockCommandService.js:7038` |
| Supplier access to PTI stock | Mask of PTI SOH and ROP for a supplier reader | ACC-R8 (when PTI stock is visible) and ACC-R9 (mask on a supplier read). "Refresh PTI stock" re-reads this masked read and fires no verb | `src/services/transitions/inventoryRules.js:650` |
| Trade names, MRP controller | Added to each position at read | TRN-R17 for the approved trade name. The MRP controller has no rule row in the five documents | `src/services/data/mock/MockProcurementService.js:541` |
| Capacity | Allocated capacity per group and week | CAP-R8 (current submission per supplier and group) and CAP-R3 (allocated and BE) | `src/services/transitions/simulateSupplierStock.js:359` |
| Update compliance and performance score | Compliance over 13 weeks, grace 4, minimum counted 4. Score weight | INV-R29 and INV-R30 here. The award screens read the pill (section 10) | `src/services/transitions/updateCompliance.js:210` |
| Weekly supplier page | Third caller of `t_inventorydeclaration_declare` | UCX weekly page | `src/pages-v2/SupplierWeekly.jsx:330` |
| System ROP and Max beside stock | Added for PTI readers at read | DRC-D15, PSC-5 | `src/services/data/mock/MockProcurementService.js:526` |

## 10. Integration seams

| Item | Real | Sample data | Production source |
|---|---|---|---|
| `t_inventorydeclaration_declare`, `t_inventorydeclaration_record` | Rules, scope, role, refusals | In-memory store, hub clock, seed rows, UNATTRIBUTED actor | Hub store [question]. Actor from the identity provider, C10. Contract: `docs/contracts/C1-methods.md:135` |
| `t_stocksync_pull`, `t_stocksync_run` | Connection check, attempt record | Simulated ERP answer (`src/services/data/mock/fixtures/inventoryHub.js:215`). Schedule not active (`src/services/liveness/registry.js:316`) | Supplier ERP contract BL-25 [question]. Contract: `docs/contracts/C1-methods.md:155` |
| PTI SOH and ROP | Masking, below-ROP rule | Sample PTI stock store, for both figures | SAP stock for SOH. The repo names MARD as a likely source (`docs/supplier-hub/FORECAST-ENGINE-FEED-SPEC.md:161`). Only the handover names MMI015. The ROP source is Q17. [question] |
| Material master (unit, type, group) | Unit copy, type rules | Sample master | Master data, C9. Product [question] |
| Forecast lines | Demand per day | Forecast fixtures | Forecast publication, C8. Which source feeds demand [question] |
| ASNs, call-offs | In-transit items | Fixtures | Order collaboration [question] |
| Working calendar | Cutoff and reminders | SAP base calendar with administrator rulings (`src/services/transitions/workingCalendarStore.js:365`) | SAP calendar [question] |
| Update mode | Sync and staleness rules | Overlay store, API list | Supplier master [question] |
| Supplier API connection: endpoint, credential, field format | Update mode, connection check, attempt record | The sample answer list `API_CONNECTIONS` (`src/services/data/mock/fixtures/inventoryHub.js:215`). No setting or screen holds an endpoint, a credential or a format. The answer has five fields (`src/services/data/mock/fixtures/inventoryHub.js:197`) | Supplier ERP contract BL-25. [Owner, 2026-12-03]: PTI decides the data it needs. Production uses push from the supplier only. The technical team decides the contents of the API contract, one standard for all suppliers, and each supplier follows it. The contract is not written: Q19 [question] |
| Supplier and material assignment | Rows, scope, NOT_ASSIGNED | The list `SUPPLY_ASSIGNMENTS` (`src/services/data/mock/fixtures/inventoryHub.js:101`) and the supplier-material relationships. Every code path reads them. No screen and no verb writes them | All generated POs [Owner, 2026-12-03]: a pair exists because a PO was generated for it, and nobody keeps a separate list (Q20). SAP source list (EORD) and info record (EINA) were the earlier candidates (`docs/supplier-hub/FORECAST-ENGINE-FEED-SPEC.md:130`) |

RFx and award: `src/services/data/performanceRules.js:348` turns update compliance into the performance score. The award screens read the compliance percent. Nothing else here reads RFx.

## 11. Coverage against the handover

Handover sections 4 and 5 of `HANDOVER-INVENTORY-CAPACITY-ENGINEERING-2026-11.md`.

| Handover rule | Status | Rule ID or difference |
|---|---|---|
| 4.1 Routes and screens, PTI and supplier | Covered | Sections 4 and 5. Pages `BuyerInventory.jsx` and `SupplierInventory.jsx` |
| 4.1 Supplier update mode, thresholds, reason codes pages | Covered | Section 9 rows |
| 4.1 Channel triage pre-fills the same entry form | Covered | INV-F2.1 |
| 4.2 Snapshot, one state, current by `declaredAt` | Changed | INV-R1. Code ranks by insertion number (Q1) |
| 4.2 Material code must exist, else `UNKNOWN_MATERIAL` | Changed | INV-R5. An unassigned code throws `SCOPE_DENIED` first (Q3) |
| 4.2 SOH is 0 or more | Changed | The page refuses negatives. The verb accepts -5 (Q2) |
| 4.2 Unit copied from master | Covered | INV-R10 |
| 4.2 Supplier ROP display only | Covered | `src/services/data/types.js:627`, section 8 |
| 4.2 In production required, date above 0 | Covered | INV-R8 |
| 4.2 Batches sum to SOH | Covered | INV-R6 |
| 4.2 Channel derived, PTI row labelled pti | Covered | INV-R10 |
| 4.2 Submitted by and at | Changed | No submitter on the row. Actor is on the audit event only (Q4) |
| 4.2 declare and record differ only by atom and actor | Covered | INV-R3, section 6 |
| 4.3 Manual and template carry the same rules | Covered | INV-R11, INV-R12, `src/pages-v2/oneStockEntry.guard.test.js:166` |
| 4.3 Template optional suffix, old header accepted, column labels | Covered | Not detailed. Test `src/services/transitions/inventoryRules.test.js:538` |
| 4.3 Rows accepted or refused by material group | Covered | INV-R12 |
| 4.3 Number rule CR-18 | Covered | INV-R11 |
| 4.3 Batch dates | Covered | INV-R7 |
| 4.3 In production rule in form, template and verb | Covered | INV-R8 |
| 4.3 Unassigned material refused | Covered | INV-R12 for template, INV-R2 for the verb |
| 4.3 In transit never typed, read-only | Covered | INV-R24 |
| 4.4 Update mode alone decides API | Covered | INV-R13 |
| 4.4 Two verbs, same target, differ in role | Covered | INV-R3, section 6 |
| 4.4 `NOT_API_CONNECTED` refusal | Covered | INV-R13 |
| 4.4 Each attempt recorded, failure not refused | Covered | INV-R14 |
| 4.4 Failure keeps figures, not stale by itself | Covered | INV-R14, INV-R18 |
| 4.4 Schedule inactive, interval 2, range 1 to 24 | Covered | Default 2, minimum 1, maximum 24 at `src/services/transitions/hubSettings.js:628`. The schedule itself is not built |
| 4.4 Sync retrieves PTI stock only for granted materials | Changed | Sync writes supplier figures only. PTI stock is masked at read (ACC, section 9) |
| 4.5 Cycle, cutoff Thursday 23:59 WIB | Covered | INV-R15. Cutoff instant is 23:59:00 |
| 4.5 Accepted time decides, 23:59:30 is next cycle | Covered | INV-R15 |
| 4.5 Mode change applies from the next cycle | Covered | `src/services/transitions/inventoryRules.js:577`, mode at cycle start |
| 4.5 Stale by mode, override wins | Covered | INV-R17. Code adds group stale days for manual |
| 4.6 Window of 13 cycles ending with the last completed cycle | Covered | INV-R29. Test `src/services/transitions/updateCompliance.test.js:86` |
| 4.6 Manual week, API week, failed pull is not an update | Covered | INV-R29 |
| 4.6 Mode at the cutoff judges the week | Covered | INV-R29. Test `src/services/transitions/updateCompliance.test.js:184` |
| 4.6 Grace of 4 cycles, "No history" under 4 counted weeks | Covered | INV-R29 |
| 4.6 Thresholds 80 and 60, warning above flag | Covered | INV-R30. The ordering check is at `src/services/transitions/hubSettings.js:1068` |
| 4.6 Score formula, weight 0.10, no history weighs 0 | Covered | INV-R30. 86 for 90, 50 percent, weight 0.10 (run) |
| 4.6 Compliance gate CR-23 and quote score CR-15 still read OTIF | Not found | Not in the inventory files. Owned by the award and score code. Out of scope (RFx) |
| 4.7 Figures shown, no available figure | Covered | `src/services/data/mock/inventoryCommand.test.js:81` |
| 4.7 Raw and packaging separate on PTI, one list for supplier | Covered | INV-F1.1, INV-F4.7 |
| 4.7 Days of supply, forecast of 30 days over 30 | Changed | INV-R20. Days outside any forecast month read the estimate or 0 (Q10) |
| 4.7 Coverage over firm demand | Changed | INV-R23 uses 30 days of average demand (Q11) |
| 4.7 Risk class and CR-02 fallback, basis shown | Covered | INV-R21, INV-R22 |
| 4.7 Missing lead time raises its own alert | Covered | Section 9, ALR |
| 4.7 Stale flag with last update | Covered | INV-R18 |
| 4.7 PTI SOH from SAP. PTI ROP from the forecast engine, SAP until live | Changed | Both read from the PTI stock store at the pin (Q17). Sources in section 10 |
| 4.7 Master data sources | Covered | Section 10 |
| 4.7 MOQ is master data the engine reads | Not found | The inventory files (`inventoryRules.js`, `inventoryConfig.js`, `inventoryReadModel.js`) read no MOQ |
| 4.8 `UNKNOWN_MATERIAL`, `missingField`, `notAssigned`, number codes | Covered | INV-R5, INV-R11, INV-R12 |
| 4.8 `unitMismatch`, `conflictingRows` | Covered | INV-R12, template only. The verb copies the unit |
| 4.8 Date codes, `productionDateMissing` | Covered | INV-R7, INV-R8 |
| 4.8 `batchTotal` | Changed | Template code `batchTotal`. Verb text is "batch total" in `POLICY_REJECTED:inv_declare_batch_total` |
| 4.8 `UPDATE_MODE_INVALID`, `UNKNOWN_SUPPLIER` | Covered | Section 9, `src/services/transitions/supplierOverlayRules.js:44` |
| 4.9 Production additions | Covered | Section 10 |
| 5.1 Purpose, PTI only, never writes the stock record | Covered | INV-R25. Overrides use their own store |
| 5.1 Page figures and 13 weekly buckets from the check date | Changed | Buckets start at the Monday of the check week (Q9) |
| 5.2 Available stock formula | Covered | INV-R25 |
| 5.2 ASN, leg and production inclusion rules | Covered | INV-R25, INV-R27 |
| 5.2 PTI inbound on or after d, shown apart | Changed | Items with no date count too (Q8) |
| 5.2 Production only for the single pair | Changed | Simulation ignores `inProductionRuns` (Q7) |
| 5.3 Capacity cap pro rata, allocated only | Covered | INV-R26 |
| 5.4 ETA fallback | Covered | INV-R27 |
| 5.5 Planner input fields, values, dates, atom, lifetime | Covered | INV-R28, section 3 |
| 5.6 Edge cases | Covered | INV-R25 to INV-R28, tests `src/services/transitions/simulateSupplierStock.test.js:399` to `:462` |
| 5.7 Refusal codes | Covered | INV-R28 |
| 5.8 Worked example, AC-01 | Covered | INV-R25, pinned by `src/services/data/mock/stockSimulationRead.test.js:61`. Not run by me |

## 12. Open questions

- Q1: Current stock is the highest insertion number, not the latest `declaredAt` (`src/services/sdc/inventory.js:46`). The flow header and the handover say `declaredAt`. Which does production use? [question]
- Q2: The verb accepts a negative `totalQty` (-5 returned `done`, run). The form refuses it. A non-number is stored as 0 (`src/services/data/mock/MockCommandService.js:3252`, by reading, UNVERIFIED). Add a rule? [question]
- Q3: `UNKNOWN_MATERIAL` is unreachable for an unassigned code. `SCOPE_DENIED` is thrown first (run). The page shows "not assigned" for any thrown `SCOPE_DENIED` (`src/pages-v2/inventory/inventoryDisplay.jsx:443`).
- Q4: A declaration stores no submitter. The handover lists "Submitted by". Does production need `submittedBy` on the row?
- Q5: A buyer-tenancy scope that holds `admin` fired the supplier verb and got `done` (run). `PERSONA_SYSTEM_ROLES.buyer` does not list `admin` (`src/services/transitions/businessRoles.js:859`). Intended?
- Q6: The lane of `inventorydeclaration:declare` is `[Proposed]` (`src/services/transitions/businessRoles.js:524`). The rival reading is commercial. Who rules?
- Q7: Stock simulation reads `inProductionQty`. Positions read `inProductionRuns` first (`src/services/transitions/inventoryRules.js:551`). A pair with two runs simulates one pair. By reading, UNVERIFIED.
- Q8: PTI inbound counts a transit item with no date on every check date (`src/services/transitions/simulateSupplierStock.js:671`). The handover says ETA on or after d.
- Q9: The 13 weekly buckets start at the Monday of the check week (`src/services/transitions/simulateSupplierStock.js:776`). The handover says from the check date.
- Q10: Average daily demand mixes forecast and estimate. October 3100 from 2026-10-05 gives 90, not 100 (run). Is the dilution intended?
- Q11: Coverage uses 30 days of average demand, including the estimate. The handover says firm demand. Which demand does production use? [question]
- Q12: A material with no stock or no demand reads risk `low` and misses the High tile (run). Intended?
- Q13: A successful API pull runs no hook, so it checks no negative, batch or date rule (`src/services/data/mock/MockCommandService.js:3520`). The simulated figures are fixed. The real contract is open. [question]
- Q14: The cutoff instant is 23:59:00, so a record at 23:59:01 falls in the next cycle. The handover says 23:59 inclusive.
- Q15: `useInventoryCommand` refreshes the inventory read but not the stock simulation read (`src/services/query/commandHooks.js:3464`, by reading, UNVERIFIED in the browser). Which refresh rule does production use?
- Q16: INV-R25 to INV-R28 are covered here and not in a flowchart, because the prompt lists stock simulation as a neighbour. Does the SE team want a flowchart?
- Q18: INV-R2 tests a pair with `isAssignedMaterial`: supply assignments, supplier-material relationships and forecast lines (`src/services/data/mock/inventoryReadModel.js:109`). The rows of this page and of the simulation come from `assignments()`: supply assignments and declared pairs known to the master (`src/services/data/mock/inventoryReadModel.js:144`). On the sample data, sup-007 AI-NIAC-6601, sup-002 RM-EMUL-3320 and sup-005 PK-PETB-8810 pass the first test and are not rows until a declaration exists (run). Owner direction 2026-12-03: a pair comes from generated POs (Q20). Until the PO source is built, which set does the hub use? [question]
- Q17: The position reads `ptiRop` from the PTI stock store (`src/services/transitions/inventoryRules.js:597`). The handover says PTI ROP comes from the forecast engine, and from SAP until the engine is live. Which source feeds `ptiRop` in production? [question]
- Q19: Ruled in part by the owner, 2026-12-03. PTI decides which data it needs. Production uses push from the supplier only, because PTI wants to be aware of production from the supplier side. The technical team decides the contents of the API contract, one standard format for every supplier, and each supplier follows it. A change at the supplier needs no rebuild at PTI. At the pin the hub pulls: a planner or the supplier presses Sync, and a schedule every `stockSync.intervalHours` is planned and not built (REQ-E08-02 BR-03, BR-13). Open: whether the Sync button and the pull schedule stay once production uses push, the contract contents (fields, authentication, error answers), and how PTI changes the contract later. The prototype answer has five fields: `materialCode`, `soh`, `supplierRop`, `inProductionQty`, `completionInDays` (`src/services/data/mock/fixtures/inventoryHub.js:197`). [question]
- Q20: Ruled by the owner, 2026-12-03. The assignment comes from the generated PO, and every PO counts. Nobody keeps a separate list, and there is no manual input for now. A supplier cannot report stock for a material without a PO, and PTI needs no path for a new material. The prototype keeps a fixed list that no screen and no verb writes (section 10).
