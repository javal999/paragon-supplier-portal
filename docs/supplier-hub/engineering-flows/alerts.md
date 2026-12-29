# Engineering flows: Alerts (ALR)

Code pinned at `fa2e95f72bb5923c1bd62422816aa51b722cac35`. Requirement: REQ-E08-05. Page: `/buyer/alerts` (no supplier page). Every `file:line` is at the pin. "(run)" marks a figure computed by running the function against the pin.

## 1. Summary

Alerts tell the PTI planner which inventory and capacity conditions need action. Each alert is a condition derived at read time, with a risk class and a day count. The planner closes an alert with a reason.

- **Verb:** `t_inventoryalert_close`. It is the only verb in the area. Closed has no verb out.
- **Entities:** the alert (derived, never stored) and the closure ledger (stored, append-only). A ledger entry is `closed` or `cleared`.
- **Rules by ID:**
  - ALR-R1: one key `rule|subject|supplier` is one alert.
  - ALR-R2 and ALR-R3: risk class from days of cover against lead time, with the day bands as fallback.
  - ALR-R5 to ALR-R17: when each alert rule fires, its class and its days to impact.
  - ALR-R18: PTI-only rules never reach a supplier.
  - ALR-R19: order High to Low, then fewest days, then supplier name.
  - ALR-R20 and ALR-R21: a closure stands while the condition holds. The alert reopens after the condition clears and recurs.
  - ALR-R22 and ALR-R23: the close reason rule and the verb refusals.
- **Seams:** every input is sample data at the pin. PTI stock, ROP, lead time, the stale period and the clock have no confirmed production source. The actor is a placeholder. Delivery is in the hub only. The capacity alert reads CAP-R14.

## 2. Glossary

| Term | Meaning |
|---|---|
| PTI | The buyer company. Its planner uses `/buyer/alerts`. |
| SE | The software engineering team that rebuilds this area. |
| Alert | A derived condition for one rule, one subject and one supplier. Status is `open` or `closed`. |
| Condition | The derived part of an alert before the ledger is applied (`AlertCondition`). |
| Rule | One entry of `ALERT_RULES`, such as `ptiBelowRop`. It names the condition. |
| Subject | The material, or the planning group for a capacity alert, or the PO id for a blanket PO alert. |
| Key | `rule|subject|supplierId`. It is the alert identity and the verb's `entityId`. |
| Risk class | `high`, `medium` or `low`. Decided by CR-24 unless the rule sets it. The stock rules of the inventory area compute it (INV-R22). |
| Risk basis | What the class was decided on: `leadTime`, `fallbackBands`, `noCover` or `rule`. |
| Days to impact | The sort key inside a class. Lower is more urgent. `NO_DAYS_TO_IMPACT` sorts last. |
| Days of cover | Supplier SOH divided by average daily demand (CR-01). |
| SOH, ROP, Max | Stock on hand, reorder point, maximum stock. PTI figures are `ptiSoh`, `ptiRop`, `systemMax`. |
| System ROP Supplier | The ROP the hub calculates for the supplier's stock. The typed supplier ROP is display only. |
| PTI-only rule | A rule in `PTI_ONLY_RULES`. A supplier never reads it. |
| Closure ledger | `inventoryAlertLedger`. Append-only. Holds `closed` and `cleared` entries. |
| Standing closure | The last ledger entry of a key is `closed`. The alert reads closed. |
| Cleared entry | A ledger entry that says a closed alert's condition is no longer active. |
| Reason list `alertClose` | The administrator's list of close reasons. A code is active or retired. |
| PIC, MRP controller | The planner in charge of a material. The alert row shows it. |
| LTP, BE, gap week | Capacity terms from the CAP area. A gap week has allocated capacity below the LTP. |
| Planning group | Materials that share capacity at one supplier. |
| Hub clock | The simulated clock `sdcClock`. Days count from its UTC date. The production clock is a [question]. |
| UNATTRIBUTED | The placeholder actor `NO_PERSON_IN_SESSION`. No person is in the session. |
| Verb, atom | A governed command with a `t_*` id. The atom is the permission it needs, `inventoryalert:close`. |
| Seat, lane | A seat holds business roles. A lane is one bundle of atoms, such as `planning`. |
| Hook | A policy check the dispatcher runs by registered name, after the field check and before it applies the command. |
| Handoff notice | Text that replaces a button when the seat lacks the atom. It is not a refusal. |
| `[Owner]` | A decision of the project owner. |
| `[Code]` | Behaviour read from the prototype with no decision behind it. |
| `[Proposed]` | A rule written for review. It is not decided. |
| `[Default]`, `[Market]` | A starting value awaiting Material Planning. A rule from market practice. |
| `[MN-…]`, `[Deck p.N]` | A kick-off meeting note, a kick-off deck page. |
| `[CAP-n]`, `[DRC-n]`, `[MR-n]` | A rule of the capacity, DA/ROP/call-off or material requirement set. |
| `[question]` | No file or decision settles it. Listed in section 12. |
| Required, Prototype-only, Sample-data | Rule classes. Production must rebuild Required. The other two must not become rules. |
| INV, CAP, ALR, ACC, TRN | Area prefixes: inventory, capacity, alerts, supplier access, trade names. |
| C1 to C12 | Contract documents in `docs/contracts`. |
| CR-01, CR-02, CR-03, CR-24 | Formula IDs in `SUPPLIER-HUB-REQUIREMENTS.md`: days of supply, bands, coverage, alert class. |
| WIB | Western Indonesia Time, UTC plus 7. |

## 3. Actors and permissions

| Seat or lane | Tenancy | Atom | Verbs it may fire | Reads |
|---|---|---|---|---|
| Planner, `planning` lane | buyer | `inventoryalert:close` (`src/services/transitions/businessRoles.js:379`) | `t_inventoryalert_close` | Every alert, open and closed |
| Manager, `buyer_all` | buyer | by derivation (run) | Same as planner | Same as planner |
| IT, `admin` | catalogue role, not on a side | by derivation, all lane atoms (`src/services/transitions/businessRoles.js:712`) | Same as planner | Same as planner |
| Other buyer lanes: `procurement`, `receiving`, `finance`, `compliance`, `requisitioner`, `expeditor` | buyer | none (run) | none. The page shows a handoff notice in place of Close | Every alert |
| Supplier seat, any lane | supplier | none (run) | none. A close attempt returns `ROLE_NOT_PERMITTED` on its own key and `SCOPE_DENIED` on any other key (run) | Own supplier's alerts, minus PTI-only rules, on Home only |
| Automation grant | none | none (run) | none | none |

The page reads the seat with `useVerbAvailability('inventoryalert:close')` (`src/pages-v2/BuyerAlerts.jsx:165`). The dispatcher decides. The page check is ergonomics.

## 4. System flowchart

```mermaid
flowchart LR
  subgraph PTI["PTI lane /buyer/alerts"]
    pA["Planner seat, planning lane, atom inventoryalert:close"]
    pP["BuyerAlerts.jsx, alertNextStep.jsx"]
    pH["Home task and shell bell: buyerTodo.js, PtiTodoBell.jsx"]
  end
  subgraph SUP["Supplier lane, no alerts page"]
    sA["Supplier seat, any lane, no atom"]
    sP["SupplierHome.jsx, section Alerts about your materials"]
  end
  subgraph HK["Query hooks"]
    hR["useInventoryAlerts"]
    hW["useInventoryCommand, verb closeAlert"]
  end
  subgraph CTX["DataServiceContext"]
    dsR["svc.procurement.getInventoryAlerts"]
    dsW["svc.commands.dispatch"]
  end
  subgraph VB["Verb"]
    v1["t_inventoryalert_close"]
  end
  subgraph DP["Dispatcher checks in order"]
    c1["1 transition exists"] --> c2["2 target exists"] --> c3["3 scope: MISSING_ENTITY_ID returned, NOT_FOUND or SCOPE_DENIED thrown"] --> c4["4 role atom in seat roles"] --> c5["5 replay check, only with idempotencyKey"] --> c6["6 expectedState, only when sent"] --> c7["7 legality: from Open"] --> c8["8 required field closeReason"] --> c9["9 hook alert_close_reason_given"]
  end
  subgraph ST["Stored result"]
    s1["inventoryAlertLedger: closed entry"]
    s2["inventoryAlertLedger: cleared entry"]
  end
  rd["Derived read: positions, plans, subjects, deriveAlertConditions, alertsFromLedger"]
  pA --> pP
  sA --> sP
  pP -->|"reads"| hR
  pH -->|"reads"| hR
  sP -->|"reads"| hR
  pP -->|"close"| hW
  hR --> dsR
  hW --> dsW
  dsW -->|"t_inventoryalert_close"| v1
  v1 --> c1
  c9 -->|"done"| s1
  s1 --> rd
  s2 --> rd
  dsW -->|"after a successful command, observeAlertConditions"| s2
  rd --> dsR
```

The flow file has no SAP boundary, so the verb resolves `done` at once. The refusal vocabulary is `src/services/transitions/refusals.js:61`. `SCOPE_DENIED` and `NOT_FOUND` are thrown before any returned refusal. The page sends no `idempotencyKey` and no `expectedState`, so checks 5 and 6 never fire from the page.

## 5. Flows

### 5.1 Planner reads the alert list (no verb)

```mermaid
flowchart TD
  a1["ALR-F1.1 · Planner opens buyer alerts"] --> a2["ALR-F1.2 · useInventoryAlerts calls getInventoryAlerts"]
  a2 --> a3["ALR-F1.3 · Read model builds positions, plans and subject lists"]
  a3 --> a4["ALR-F1.4 · deriveAlertConditions returns the conditions, see 5.3"]
  a4 --> a5["ALR-F1.5 · alertsFromLedger applies closures, removes duplicate keys, sorts"]
  a5 --> a6["ALR-F1.6 · Buyer scope keeps every row and adds the PIC"]
  a6 --> a7{"ALR-F1.7 · Row passes tab, risk chip, reason, group, PIC and search?"}
  a7 -->|"no"| a8["ALR-F1.8 · Row hidden"]
  a7 -->|"yes"| a9["ALR-F1.9 · Rows group by supplier, banner counts open High"]
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| ALR-F1.1 | Route `/buyer/alerts` renders `BuyerAlerts` (`src/router/AppRouter.jsx:213`). | none | none | none |
| ALR-F1.2 | The hook reads query key `['procurement','inventoryAlerts']` (`src/services/query/hooks.js:162`). | none | none | none |
| ALR-F1.3 | `activeAlertConditions` builds PTI's unmasked positions, capacity plans, commitment, call-off, discontinued, blanket PO and unabsorbed subjects (`src/services/data/mock/inventoryReadModel.js:286`). | System ROP Supplier and Max join each position by `supplierId|materialCode`. No figure gives null. | none | none |
| ALR-F1.4 | Each rule evaluates on its own inputs. Output is a map keyed by alert key. | See 5.3. | none | ALR-R1, ALR-R5 to ALR-R17 |
| ALR-F1.5 | Each key is kept once. A standing closure sets `status: closed` with `closedAt`, reason and note. Else `status: open`. Then sort. | Order: class rank, `daysToImpact` ascending, supplier name, key. | none | ALR-R19, ALR-R20 |
| ALR-F1.6 | A buyer scope reads all rows. A supplier scope would keep own rows and drop PTI-only rules (see 5.6). | `withMrpController` adds `mrpController` for a material subject. | none | ALR-R18 |
| ALR-F1.7 | Tab `open` or `closed`. Chip `all`, `high`, `medium`, `low`. On the Closed tab, filter by reason with `closeReasonOf`. Filters by planning group, PIC and one material search. | Reason of a note-only closure is `other`. | none | ALR-R25 |
| ALR-F1.8 | The row is not shown. Nothing is stored. | none | none | none |
| ALR-F1.9 | `groupAlertsBySupplier` sorts, then groups. A group takes the class of its first, most urgent alert. The banner counts open alerts with class High. | Banner count = open alerts where `riskClass` is `high`. | none | ALR-R19 |

### 5.2 Risk class of a position (CR-24)

```mermaid
flowchart TD
  b1["ALR-F2.1 · Days of cover = supplierSoh divided by avgDailyDemand"] --> b2{"ALR-F2.2 · Cover computable?"}
  b2 -->|"no"| b3["ALR-F2.3 · Low, basis noCover"]
  b2 -->|"yes"| b4{"ALR-F2.4 · Lead time positive and finite?"}
  b4 -->|"yes"| b5{"ALR-F2.5 · Cover below High multiple times lead time?"}
  b5 -->|"yes"| b6["ALR-F2.6 · High, basis leadTime"]
  b5 -->|"no"| b7{"ALR-F2.7 · Cover below Medium multiple times lead time?"}
  b7 -->|"yes"| b8["ALR-F2.8 · Medium, basis leadTime"]
  b7 -->|"no"| b9["ALR-F2.9 · Low, basis leadTime"]
  b4 -->|"no"| b10{"ALR-F2.10 · Band of cover: Critical, Warning, Healthy or Excess"}
  b10 -->|"Critical"| b11["ALR-F2.11 · High, basis fallbackBands"]
  b10 -->|"Warning"| b12["ALR-F2.12 · Medium, basis fallbackBands"]
  b10 -->|"Healthy or Excess"| b13["ALR-F2.13 · Low, basis fallbackBands"]
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| ALR-F2.1 | `positionDays` calls `daysOfSupply` (`src/services/transitions/inventoryRules.js:180`). | cover (days) = supplierSoh ÷ avgDailyDemand. Null when SOH is null, demand is null or demand is 0 or less. SOH 1300 and demand 100 give 13 (run). | none | ALR-R4 |
| ALR-F2.2 | Null cover has no risk. | none | none | ALR-R3 |
| ALR-F2.3 | Low with basis `noCover`. The stale-data alert speaks. | `riskFor(null, 30)` gives Low, `noCover` (run). | none | ALR-R3 |
| ALR-F2.4 | `hasLeadTime`: a number, finite, above 0. Lead time 0 counts as missing. | `riskFor(20, 0)` gives Medium by Warning band (run). | none | ALR-R2 |
| ALR-F2.5 | High multiple is 1 unless the material group overrides it (`src/services/transitions/inventoryConfig.js:52`). | High when cover < highBelowMultiple × leadTimeDays. Strict. | none | ALR-R2 |
| ALR-F2.6 | Class High. | Lead 30: cover 29.99 gives High (run). | none | ALR-R2 |
| ALR-F2.7 | Medium multiple is 1.5 by default (`src/services/transitions/hubSettings.js:252`). | Medium when cover < mediumBelowMultiple × leadTimeDays. Lead 30: cover 30 gives Medium, 44.99 gives Medium (run). | none | ALR-R2 |
| ALR-F2.8 | Class Medium. | Same as ALR-F2.7. | none | ALR-R2 |
| ALR-F2.9 | Class Low. | Lead 30: cover 45 gives Low (run). | none | ALR-R2 |
| ALR-F2.10 | `supplyBand` uses the group bands (`src/services/transitions/inventoryRules.js:192`). Defaults 14, 30, 60 days. | Critical below 14. Warning below 30. Healthy up to and including 60. Excess above 60. | none | ALR-R3 |
| ALR-F2.11 | Class High. | Cover 13.99 gives High (run). | none | ALR-R3 |
| ALR-F2.12 | Class Medium. | Cover 14 and 29.99 give Medium (run). | none | ALR-R3 |
| ALR-F2.13 | Class Low. | Cover 30, 60 and 60.01 give Low. 60.01 is Excess (run). | none | ALR-R3 |

### 5.3 Each rule raises a condition

```mermaid
flowchart TD
  c1["ALR-F3.1 · For each position, run the stock rules"] --> c2{"ALR-F3.2 · ptiBelowRop: ptiSoh below ptiRop?"}
  c2 -->|"next"| c3{"ALR-F3.3 · ptiAtOrAboveMax: ptiSoh at or above Max?"}
  c3 -->|"next"| c4{"ALR-F3.4 · supplierBelowRop: supplierSoh below system ROP Supplier?"}
  c4 -->|"next"| c5{"ALR-F3.5 · projectedStockOut: PTI cover below days to next incoming?"}
  c5 -->|"next"| c6{"ALR-F3.6 · staleData: figure missing or stale?"}
  c6 -->|"next"| c7{"ALR-F3.7 · coverage: status not covered?"}
  c7 -->|"next"| c8{"ALR-F3.8 · leadTimeMissing: no usable lead time?"}
  c8 -->|"next"| c9{"ALR-F3.9 · capacityBelowDemand: a counted gap week in the plan?"}
  c9 -->|"next"| c10{"ALR-F3.10 · commitmentBelowForecast: short commitment subject?"}
  c10 -->|"next"| c11{"ALR-F3.11 · callOffNotCovered: call-off gap inside lead time?"}
  c11 -->|"next"| c12{"ALR-F3.12 · supplyDiscontinued: Discontinued reason on a short week or line?"}
  c12 -->|"next"| c13{"ALR-F3.13 · blanketPoRunOut: new PO due within 4 weeks or passed?"}
  c13 -->|"next"| c14{"ALR-F3.14 · demandAnticipationUnabsorbed: remaining at least the minimum?"}
  c2 -->|"yes"| c15["ALR-F3.15 · Push the condition if its key is new, else keep the first"]
  c3 -->|"yes"| c15
  c4 -->|"yes"| c15
  c5 -->|"yes"| c15
  c6 -->|"yes"| c15
  c7 -->|"yes"| c15
  c8 -->|"yes"| c15
  c9 -->|"yes"| c15
  c10 -->|"yes"| c15
  c11 -->|"yes"| c15
  c12 -->|"yes"| c15
  c13 -->|"yes"| c15
  c14 -->|"yes"| c15
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| ALR-F3.1 | One loop over positions per supplier and material. Plans and subject lists follow in the same function (`src/services/transitions/inventoryAlertRules.js:363`). | Class = ALR-F2 result. Daily demand of the material sums every supplier's `avgDailyDemand`, null as 0. | none | ALR-R5 to ALR-R11 |
| ALR-F3.2 | `isPtiBelowRop`. Class and days read supplier cover, not PTI stock (see ALR-R4). | ptiSoh < ptiRop, both non-null. Days = supplier cover, none when null. SOH 400, ROP 500 fires. 500 against 500 does not (run). | none | ALR-R5 |
| ALR-F3.3 | `isPtiAtOrAboveMax`. | ptiSoh ≥ systemMax.value, both non-null. Class Low by rule. No days to impact. 2000 against 2000 fires, 1999 does not (run). | none | ALR-R6 |
| ALR-F3.4 | `isSupplierBelowRop`. | supplierSoh < systemRopSupplier.value, both non-null. SOH 1000 against 2000 fires, against 800 does not (run). | none | ALR-R7 |
| ALR-F3.5 | `isProjectedStockOut`. | PTI cover = ptiSoh ÷ material daily demand (days). Fires when cover < days from today to the next incoming date. No incoming date, no demand or no SOH never fires. Days to impact = ptiSoh ÷ demand. SOH 300, demand 100, next incoming 10 days away fires. SOH 1000 does not (run). | none | ALR-R8 |
| ALR-F3.6 | `stockFreshness` is not `current`. | Missing when `lastUpdatedAt` is null. Stale when now is after `staleAt`, or, with no `staleAt`, when age exceeds `updateSla` days. Days = minus whole days since stale, at least 0. Never sent gives minus the largest safe integer (run). | none | ALR-R9 |
| ALR-F3.7 | `coverage(p).status` is `atRisk` or `uncovered`. | ratio = (supplierSoh + incoming total) ÷ (daily demand × 30). Covered at 1.0 or more, At risk from 0.8, else Uncovered. No demand or null SOH counts as Covered. SOH 2500, demand 100 gives 0.8333 At risk (run). | none | ALR-R10 |
| ALR-F3.8 | `hasLeadTime` is false. | Class is the position's CR-24 class, usually fallback bands. Days 0. | none | ALR-R11 |
| ALR-F3.9 | `alertGapWeeks` is not empty (`src/services/transitions/capacityRules.js:163`). One alert per plan. | Class is the worst class among the group's materials at that supplier, else Low by rule. Days = whole days to the first counted gap week, 0 once begun. | none | ALR-R12 |
| ALR-F3.10 | `commitmentAlertSubjects` gives one subject per supplier and material (`src/services/transitions/forecastRules.js:1079`). | Line state is `exception` or `revisionRequested`, and committed is below forecast. Class High when any short line is Firm, else Medium. Days 0. | none | ALR-R13 |
| ALR-F3.11 | `callOffCoverGap` per supplier and material (`src/services/transitions/inventoryAlertRules.js:332`). | See ALR-R14. Class is the position's CR-24 class. Days = days to the need date. | none | ALR-R14 |
| ALR-F3.12 | `discontinuedSubjects` (`src/services/transitions/inventoryAlertRules.js:251`). | Class High by rule. Days = days from today to the first week or period it was said for, at least 0. | none | ALR-R15 |
| ALR-F3.13 | `blanketPoAlertSubjects` (`src/services/transitions/blanketPoRules.js:398`). | Due when "new PO needed by" index is 4 or less. Index 1 is the current week. High at index 1 or less, else Medium. | none | ALR-R16 |
| ALR-F3.14 | `unabsorbedAlertSubjects` (`src/services/transitions/inventoryAlertRules.js:550`). | remaining summed per supplier and material, kept when at least `unabsorbedAlertMinQty`. Class Medium by rule. | none | ALR-R17 |
| ALR-F3.15 | The first push for a key wins. Later pushes with the same key are ignored. | Key = `rule|subject|supplierId`. Two positions with the same key give one alert (run). | none | ALR-R1 |

### 5.4 Planner closes an alert (`t_inventoryalert_close`)

```mermaid
flowchart TD
  d1["ALR-F4.1 · Planner presses Close on an open alert"] --> d2{"ALR-F4.2 · Seat holds inventoryalert:close?"}
  d2 -->|"no"| d3(["ALR-F4.3 · Handoff notice, no verb fired"])
  d2 -->|"yes"| d4["ALR-F4.4 · Side panel: pick a reason and type a note"]
  d4 --> d5{"ALR-F4.5 · alertCloseRefusal gives null?"}
  d5 -->|"no"| d6(["ALR-F4.6 · Submit stays disabled"])
  d5 -->|"yes"| d7["ALR-F4.7 · useInventoryCommand dispatches t_inventoryalert_close"]
  d7 --> d8{"ALR-F4.8 · Key is an active condition and in scope?"}
  d8 -->|"buyer, not active"| d9(["ALR-F4.9 · NOT_FOUND thrown"])
  d8 -->|"supplier, not owner or not active"| d10(["ALR-F4.10 · SCOPE_DENIED thrown"])
  d8 -->|"yes"| d11{"ALR-F4.11 · Seat roles include the atom?"}
  d11 -->|"no"| d12(["ALR-F4.12 · ROLE_NOT_PERMITTED"])
  d11 -->|"yes"| d13{"ALR-F4.13 · State is Open?"}
  d13 -->|"no"| d14(["ALR-F4.14 · ILLEGAL_TRANSITION Closed to Closed"])
  d13 -->|"yes"| d15{"ALR-F4.15 · closeReason present?"}
  d15 -->|"no"| d16(["ALR-F4.16 · MISSING_FIELDS closeReason"])
  d15 -->|"yes"| d17{"ALR-F4.17 · Hook alert_close_reason_given passes?"}
  d17 -->|"no"| d18(["ALR-F4.18 · POLICY_REJECTED REASON_UNKNOWN or NOTE_REQUIRED"])
  d17 -->|"yes"| d19["ALR-F4.19 · Ledger gets a closed entry"]
  d19 --> d20["ALR-F4.20 · observeAlertConditions, reads refresh, toast"]
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| ALR-F4.1 | Close shows only on an open alert (`src/pages-v2/BuyerAlerts.jsx:541`). | none | none | none |
| ALR-F4.2 | `useVerbAvailability` reads the seat's roles. | Holds atom, or not. | none | ALR-R23 |
| ALR-F4.3 | `HandoffNotice` replaces the button (`src/pages-v2/BuyerAlerts.jsx:558`). | none | none, not a dispatch | ALR-R23 |
| ALR-F4.4 | The panel offers the active `alertClose` codes and a note field (`src/pages-v2/BuyerAlerts.jsx:570`). An Ask raised from the alert preselects `asked-supplier`. | Options = active codes, in list order. | none | ALR-R22 |
| ALR-F4.5 | The page runs the verb's own rule as a pre-check (`src/pages-v2/BuyerAlerts.jsx:282`). | `alertCloseRefusal(reason, note)`: null, `REASON_UNKNOWN` or `NOTE_REQUIRED`. | none | ALR-R22 |
| ALR-F4.6 | Submit is disabled while the pre-check is not null. | none | none | ALR-R22 |
| ALR-F4.7 | The mutation sends `entityId` = key and payload `closeReason`, plus `actionNote` when not blank (`src/services/query/commandHooks.js:3530`). | none | none | ALR-R23 |
| ALR-F4.8 | `readState(key)` is null when the key is not in `activeAlertConditions`. | State = null, `Closed` or `Open`. Owner = supplier id parsed from the key (`src/services/data/mock/MockCommandService.js:3695`). | `NOT_FOUND` for a buyer scope, `SCOPE_DENIED` for a supplier scope, both thrown at `src/services/transitions/dispatcher/createDispatcher.js:374` and `:381` | ALR-R23 |
| ALR-F4.9 | The page shows its generic refusal text. | none | `NOT_FOUND` thrown, key `ptiBelowRop|NOPE|sup-002` (run) | ALR-R23 |
| ALR-F4.10 | The page shows "not assigned" text. | none | `SCOPE_DENIED` thrown, supplier on its own unknown key and on a foreign key (run) | ALR-R23 |
| ALR-F4.11 | Role gate (`src/services/transitions/dispatcher/createDispatcher.js:385`). | Atom in the seat's resolved roles. | none | ALR-R23 |
| ALR-F4.12 | The result is `failed`, reason `ROLE_NOT_PERMITTED:inventoryalert:close`. | none | `ROLE_NOT_PERMITTED` returned. A finance-only buyer and a supplier on its own key (run) | ALR-R23 |
| ALR-F4.13 | Legality: from-state must be `Open` (`src/services/transitions/dispatcher/createDispatcher.js:488`). | none | none | ALR-R23 |
| ALR-F4.14 | A second close of the same key fails. | none | `ILLEGAL_TRANSITION:Closed->Closed` returned (run) | ALR-R23 |
| ALR-F4.15 | Required fields (`src/services/transitions/dispatcher/createDispatcher.js:501`). | `closeReason` empty means undefined, null or empty string. | none | ALR-R23 |
| ALR-F4.16 | A close with no reason ends here, before the hook. | none | `MISSING_FIELDS:closeReason` returned (run) | ALR-R23 |
| ALR-F4.17 | The hook calls `alertCloseRefusal` (`src/services/data/mock/MockCommandService.js:3717`). | Reason must be an active `alertClose` code. Code `other` needs a note that is not blank. | none | ALR-R22 |
| ALR-F4.18 | The result is `failed`, reason `POLICY_REJECTED:alert_close_reason_given:` plus the detail. | none | `POLICY_REJECTED` returned. Detail `REASON_UNKNOWN` for code `made-up`. Detail `NOTE_REQUIRED` for `other` with no note (run) | ALR-R22 |
| ALR-F4.19 | `applyTransition` appends one entry (`src/services/data/mock/MockCommandService.js:3702`). | Entry = key, kind `closed`, hub time, `closeReason`, trimmed note, actor. The note is dropped when blank or a lone U+2014. | none | ALR-R24 |
| ALR-F4.20 | After a non-failed command the wrapper calls `observeAlertConditions` (`src/services/data/mock/MockCommandService.js:7038`). The hook invalidates the alert, stock, access and capacity reads (`src/services/query/commandHooks.js:3544`). | See 5.5. | none | ALR-R21 |

### 5.5 A closure stands, clears and recurs (no verb)

```mermaid
flowchart TD
  e1["ALR-F5.1 · Any command lands without a refusal"] --> e2{"ALR-F5.2 · Ledger has any entry?"}
  e2 -->|"no"| e3["ALR-F5.3 · Stop"]
  e2 -->|"yes"| e4["ALR-F5.4 · Active keys = keys of the conditions now"]
  e4 --> e5{"ALR-F5.5 · Key has a standing closure and is not active?"}
  e5 -->|"yes"| e6["ALR-F5.6 · Append a cleared entry with hub time"]
  e5 -->|"no"| e7["ALR-F5.7 · Nothing appended"]
  e6 --> e8{"ALR-F5.8 · Condition active again at the next read?"}
  e8 -->|"yes"| e9["ALR-F5.9 · Fresh open alert"]
  e8 -->|"no"| e10["ALR-F5.10 · No alert listed"]
  e7 --> e11["ALR-F5.11 · Active key with last entry closed reads closed"]
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| ALR-F5.1 | `MockCommandService.dispatch` runs the observer only when `result.status` is not `failed` (`src/services/data/mock/MockCommandService.js:7037`). | none | none | ALR-R21 |
| ALR-F5.2 | An empty ledger returns at once (`src/services/data/mock/inventoryReadModel.js:342`). | none | none | ALR-R21 |
| ALR-F5.3 | Nothing is written. | none | none | ALR-R21 |
| ALR-F5.4 | The condition set is derived again from current figures. | active = set of keys. | none | ALR-R21 |
| ALR-F5.5 | `clearedSince` lists keys of the ledger with a standing closure. | Standing = last entry of the key has kind `closed`. | none | ALR-R20 |
| ALR-F5.6 | The entry `{ key, kind: 'cleared', at }` is appended (`src/services/transitions/inventoryAlertRules.js:710`). | Append-only. Nothing is edited. | none | ALR-R21 |
| ALR-F5.7 | A key still active keeps its closure. | none | none | ALR-R20 |
| ALR-F5.8 | The read derives the key again. | Last entry `cleared` means no standing closure. | none | ALR-R21 |
| ALR-F5.9 | The alert is open with no closure fields. | none | none | ALR-R21 |
| ALR-F5.10 | A cleared condition shows no alert. A close attempt on its key gets `NOT_FOUND`. | none | none | ALR-R21 |
| ALR-F5.11 | The alert is closed with the closure's time, reason and note (`src/services/transitions/inventoryAlertRules.js:596`). | none | none | ALR-R20 |

### 5.6 Supplier reads its own alerts (no verb)

```mermaid
flowchart TD
  f1["ALR-F6.1 · Supplier opens Home"] --> f2["ALR-F6.2 · useInventoryAlerts calls getInventoryAlerts with supplier scope"]
  f2 --> f3["ALR-F6.3 · Rows keep only the supplier's own supplierId"]
  f3 --> f4["ALR-F6.4 · Rules in PTI_ONLY_RULES are dropped"]
  f4 --> f5["ALR-F6.5 · Home lists open alerts with class, rule and link"]
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| ALR-F6.1 | `SupplierHome` reads the same hook (`src/pages-v2/SupplierHome.jsx:105`). | none | none | none |
| ALR-F6.2 | `getInventoryAlerts` builds the full list first (`src/services/data/mock/MockProcurementService.js:735`). | none | none | none |
| ALR-F6.3 | `applySupplierScope` keeps own rows. sup-007 reads only `sup-007` rows (run). | supplierId equals scope supplierId. | none | ALR-R18 |
| ALR-F6.4 | The filter drops PTI-only rules. sup-007 reads `commitmentBelowForecast`, `coverage`, `capacityBelowDemand`, `staleData` (run). | rule not in `PTI_ONLY_RULES`. | none | ALR-R18 |
| ALR-F6.5 | Home shows open alerts only (`src/pages-v2/SupplierHome.jsx:106`). The link comes from `alertHref(a, 'supplier')`. | none | none | none |

## 6. State diagrams

The stored machine has the states `Open` and `Closed`. The alert itself exists only while its condition is active. Entries and exits labelled derived are not verbs.

```mermaid
stateDiagram-v2
  [*] --> Open : condition becomes active, derived, no verb
  Open --> Closed : t_inventoryalert_close, guard atom inventoryalert:close, closeReason active, note when reason is other
  Open --> [*] : condition clears with no closure, alert disappears, derived
  Closed --> [*] : condition clears, cleared entry appended after the next successful command, derived
  Closed --> Closed : t_inventoryalert_close refused ILLEGAL_TRANSITION
```

`Closed` has no verb out (`src/services/transitions/flows/inventoryAlert.flow.js:22`). A recurrence is a fresh `Open` alert, derived from the ledger.

## 7. Rule index

| Rule | Rule in plain words | Class | Tag | Production source | file:line | Pinning test | Given, when, then |
|---|---|---|---|---|---|---|---|
| ALR-R1 | One condition is one alert. The key is `rule|subject|supplierId`. A key with an unknown rule or a missing part does not parse. | Required | [Proposed] [Code] | Alert store key [question] | `src/services/transitions/inventoryAlertRules.js:137` and `:143` | `src/services/transitions/capacityAlertRules.test.js:327` and `:345` | Given supplier `sup-002` and material `RM-STEAR-7300`, then key `ptiBelowRop|RM-STEAR-7300|sup-002`. Key `foo|a|b` and `ptiBelowRop|a` give null. Two identical positions give one `ptiBelowRop` alert (run). |
| ALR-R2 | With a usable lead time L, class is High when cover is below L, Medium below 1.5 × L, else Low. Cuts are strict. Multiples may be overridden per material group. | Required | [Owner] | Lead time per material [question] | `src/services/transitions/inventoryRules.js:249` | `src/services/data/mock/leadTimeRisk.test.js:70` | Given L 30, then cover 29.99 High, 30 Medium, 44.99 Medium, 45 Low (run). |
| ALR-R3 | With no usable lead time, the day bands decide: below 14 High, below 30 Medium, else Low. With no cover, class is Low. | Required | [Owner] [Code] | Band settings in hub settings [question] | `src/services/transitions/inventoryRules.js:192` and `:251` | `src/services/data/mock/leadTimeRisk.test.js:87` and `:106` | Given no lead time, then cover 13.99 High, 14 Medium, 30 Low, 60.01 Low (Excess). Given cover null, then Low `noCover` (run). |
| ALR-R4 | Class and days of the stock rules read supplier cover, supplier SOH over daily demand. The owner's open question CR24-1 asks whether PTI stock should be used. **Answered 2026-12-28:** the supplier's stock, as built [Owner, 2026-12-28; CLO-8 BR-05]. | Required | [Code] [question] | PTI SOH source [question] | `src/services/transitions/inventoryAlertRules.js:170` and `:408` | `src/services/data/mock/leadTimeRisk.test.js:134` | Given ptiSoh 400, ptiRop 500, supplierSoh 4500, demand 100, lead 30, then `ptiBelowRop` is Low with 45 days. With supplierSoh 1300 it is High with 13 days (run). |
| ALR-R5 | `ptiBelowRop`: PTI SOH is below PTI ROP, both known. PTI-only. | Required | [Proposed] | PTI SOH and ROP [question] | `src/services/transitions/inventoryRules.js:422` and `src/services/transitions/inventoryAlertRules.js:411` | `src/services/transitions/capacityAlertRules.test.js:249` | Given 400 and 500, then fires. Given 500 and 500, or null and 500, or 400 and null, then none (run). |
| ALR-R6 | `ptiAtOrAboveMax`: PTI SOH is at or above the system Max. Low by rule, no days to impact. PTI-only. | Required | [Owner] | System Max from the DRC-10 figures [question]. **Amended 2026-12-28:** PTI's max stock becomes master data, entered by hand [Owner, 2026-12-28; CLO-8 BR-03] | `src/services/transitions/inventoryRules.js:432` and `src/services/transitions/inventoryAlertRules.js:415` | `src/services/transitions/inventoryAlertRules.test.js:444` | Given Max 2000, then SOH 2000 fires, 1999 does not, no Max does not (run). |
| ALR-R7 | `supplierBelowRop`: supplier SOH is below the system ROP Supplier. The typed ROP is display only. No system figure, no alert. | Required | [Owner] | System ROP Supplier inputs: lead-time legs and MPQ [question] | `src/services/transitions/inventoryRules.js:446` and `src/services/transitions/inventoryAlertRules.js:420` | `src/services/transitions/inventoryAlertRules.test.js:205` | Given SOH 1000, then ROP 2000 fires, ROP 800 and null do not (run). |
| ALR-R8 | `projectedStockOut`: PTI cover, PTI SOH over the material's daily demand, is fewer days than the next incoming date. No incoming date, no alert. PTI-only. | Required | [Proposed] | Incoming dates from ASN and call-off [question] | `src/services/transitions/inventoryRules.js:461` and `src/services/transitions/inventoryAlertRules.js:422` | `src/services/transitions/inventoryAlertRules.test.js:168` | Given SOH 300, demand 100, next incoming 10 days away, then fires with 3 days. SOH 1000 gives cover 10 and does not fire (run). |
| ALR-R9 | `staleData`: the figure was never sent, or is past its stale point. Low by rule. Days are minus the days since stale. | Required | [Proposed] [Owner] | Stale period per supplier and material [question] | `src/services/transitions/inventoryRules.js:409` and `src/services/transitions/inventoryAlertRules.js:192` | `src/services/transitions/inventoryAlertRules.test.js:319` | Given now 2026-08-31, last update 2026-08-01, period 7 days, then minus 23. A `staleAt` of 2026-08-29 gives minus 2. Never sent gives the largest negative (run). |
| ALR-R10 | `coverage`: supplier SOH plus incoming over 30 days of demand is below the Covered line. The class comes from ALR-R2 or ALR-R3, not from coverage. | Required | [Code] | Incoming from ASN and production [question] | `src/services/transitions/inventoryRules.js:371` and `src/services/transitions/inventoryAlertRules.js:442` | `src/services/transitions/capacityAlertRules.test.js:249` | Given demand 100 a day, then SOH 2500 gives 0.8333 At risk and 2000 gives 0.6667 Uncovered. SOH 3000 is Covered. SOH null is Covered (run). |
| ALR-R11 | `leadTimeMissing`: no usable lead time. The alert carries the position's fallback class. Days 0. PTI-only. | Required | [Owner] | Supplier lead time per material (handover lists EINE-APLFZ, unconfirmed) [question] | `src/services/transitions/inventoryAlertRules.js:447` | `src/pages-v2/BuyerAlerts.nextStep.p03.page.test.jsx:296` | Given lead time null, SOH 1300, demand 100, then High from fallback, days 0 (run). |
| ALR-R12 | `capacityBelowDemand`: one alert per plan with a counted gap week. An amber week PTI accepted does not count. A red week always counts (CAP-R14). Class is the worst material's, else Low. | Required | [Proposed] [Owner] | Capacity from CAP; LTP from forecast publication [question] | `src/services/transitions/inventoryAlertRules.js:450` and `src/services/transitions/capacityRules.js:163` | `src/services/transitions/inventoryAlertRules.test.js:266` and `:297` | Given an amber week 3, then alert with 14 days. Accepted gives no alert. A red week stays after acceptance (run). |
| ALR-R13 | `commitmentBelowForecast`: the line state is `exception` or `revisionRequested` and committed is below forecast. High if any short line is Firm, else Medium. Days 0. | Required | [Proposed] [Code] | Commitment lines from forecast publication C8 [question] | `src/services/transitions/forecastRules.js:1079` and `src/services/transitions/inventoryAlertRules.js:473` | `src/services/transitions/forecastRules.test.js:1176` | Given committed 80, forecast 100, then Firm gives High, Trade-off only gives Medium. State `accepted`, null committed or committed 100 give none (run). |
| ALR-R14 | `callOffNotCovered`: the first confirmed call-off delivery inside the lead time that supplier SOH plus production before the need date cannot cover. Counts every earlier outstanding delivery. PTI-only. | Required | [Owner] | Call-off deliveries from the call-off area [question] | `src/services/transitions/inventoryAlertRules.js:332` | `src/services/transitions/callOffNotCovered.test.js:117` | Given SOH 400, production 200 before need date, lead 14, delivery 1000 due in 7 days, then gap with available 600. Delivery 600 gives none (run). |
| ALR-R15 | `supplyDiscontinued`: the supplier gave Discontinued on a short capacity week or a short commitment. One per supplier and material. High. PTI-only. | Required | [CAP-4] | Shortfall reason from capacity and commitments [question] | `src/services/transitions/inventoryAlertRules.js:251` | `src/services/transitions/shortfallReasons.cap4.test.js:208` | Given committed 80, forecast 100, reason Discontinued, period 7 days away, then one subject with 7 days. Committed 100 gives none (run). |
| ALR-R16 | `blanketPoRunOut`: "new PO needed by" falls within 4 weeks of the current week or has passed. High at the current week or passed, else Medium. PTI-only. **Amended 2026-12-29:** the alert only says when the PO runs out, and it counts its days to that week [Owner, 2026-12-29; CAP-9]. Its timing and level do not change [Proposed] | Required | [CAP-9] [Proposed] | Blanket PO balance from SAP [question] | `src/services/transitions/blanketPoRules.js:48` and `:398` | `src/services/transitions/blanketPoRules.cap9.test.js:143` | Given index 1, then High. Index 2 and 4 give Medium. Index 5 gives none (run). |
| ALR-R17 | `demandAnticipationUnabsorbed`: surplus above the demand anticipation that the last horizon week cannot take, at least the minimum. Medium. PTI-only. | Required | [DRC-4] | Plan check from the forecast engine [question] | `src/services/transitions/inventoryAlertRules.js:550` and `src/services/transitions/demandAnticipationRules.js:103` | `src/services/transitions/consumptionRules.cap11.test.js:139` | Given remaining 16 and 0.5 for one pair, then one subject with 16.5 and 13 days (run). |
| ALR-R18 | A supplier reads only its own supplier's rows, and never a rule in `PTI_ONLY_RULES`. | Required | [Code] | Tenancy from the identity provider, C10 [question] | `src/services/transitions/inventoryAlertRules.js:113` and `src/services/data/mock/MockProcurementService.js:735` | `src/services/data/mock/inventoryCommand.test.js:657` | Given sup-007, then it reads `commitmentBelowForecast`, `coverage`, `capacityBelowDemand`, `staleData` and no PTI-only rule (run). |
| ALR-R19 | Order: class High to Low, then fewest days, then supplier name, then key. A supplier group sits where its most urgent alert sits. | Required | [MR-9] | none | `src/services/transitions/inventoryAlertRules.js:641` and `:724` | `src/services/transitions/inventoryAlertRules.test.js:117` | Given 2 High alerts with 3 and 10 days of cover, then the 3-day one is first, also after grouping (test). |
| ALR-R20 | The last ledger entry of a key decides. A `closed` entry makes the alert closed, with time, reason and note. | Required | [Proposed] | Closure store [question] | `src/services/transitions/inventoryAlertRules.js:596` and `:610` | `src/services/transitions/capacityAlertRules.test.js:354` | Given a `closed` entry, then closed. A `closed` entry after a `cleared` entry is closed again (run). |
| ALR-R21 | After a successful command, each closed key whose condition is no longer active gets a `cleared` entry. A later recurrence is a fresh open alert. A clear between commands is not recorded. | Required | [Code] | Event-driven or scheduled recompute [question] | `src/services/data/mock/inventoryReadModel.js:341` and `src/services/data/mock/MockCommandService.js:7038` | `src/services/data/mock/inventoryCommand.test.js:701` | Given a closed `coverage` alert, then stock rises and a command lands, the alert vanishes. Stock falls, the alert is open (test). A clock-only clear leaves the alert closed (run). |
| ALR-R22 | A close reason must be an active `alertClose` code. Code `other` needs a note that is not blank. The page pre-check and the verb hook call one function. | Required | [MR-9] | Reason list in the admin store [question] | `src/services/transitions/inventoryAlertRules.js:663` and `src/services/data/mock/MockCommandService.js:3717` | `src/services/transitions/inventoryAlertRules.test.js:366` and `src/services/data/mock/inventoryCommand.test.js:738` | Given `made-up`, then `REASON_UNKNOWN`. Given `other` with no note, then `NOTE_REQUIRED`. Given `po-raised`, then null (run). |
| ALR-R23 | The verb needs the atom, an Open state, a `closeReason` field and a passing hook. A supplier is scope-denied on any key it does not own. A buyer gets `NOT_FOUND` on a key that is not active. | Required | [Code] | Authorisation in the identity provider, C10 [question] | `src/services/transitions/dispatcher/createDispatcher.js:374` and `:385` and `:488` and `:501` | `src/services/data/mock/inventoryCommand.test.js:775` and `:730` | Given a finance-only buyer, then `ROLE_NOT_PERMITTED`. Given no reason, then `MISSING_FIELDS:closeReason`. Given a second close, then `ILLEGAL_TRANSITION:Closed->Closed` (run). |
| ALR-R24 | A closure stores key, kind, hub time, reason, trimmed note and actor. A blank note and a lone U+2014 are not stored. | Required | [Code] | Closure store and named actor, C10 [question] | `src/services/data/mock/MockCommandService.js:3702` and `:498` | `src/services/data/mock/inventoryCommand.test.js:738` | Given reason `po-raised`, then the entry has no note. Given `other` with U+2014, then it closes with no note (run). |
| ALR-R25 | A note-only closure from before reasons counts as `other`. The Closed tab filters by reason and counts closures per rule and reason. | Required | [MR-9] | none | `src/services/transitions/inventoryAlertRules.js:679` and `:686` | `src/services/transitions/inventoryAlertRules.test.js:410` and `:419` | Given 2 `po-raised` and 1 note-only closure of one rule, then counts 2 and 1 (`other`) (run). |
| ALR-R26 | Alerts are shown in the hub. No email or stored notification exists. | Prototype-only | [Proposed] [Market] | Notification service, BL-26 [question] | `src/pages-v2/BuyerAlerts.jsx:311` | none found | Given an open High alert, then a page banner shows and no message is sent (by reading: UNVERIFIED). |
| ALR-R27 | Every day figure counts from the UTC date of the hub clock. | Prototype-only | [Code] | Clock source and time zone [question] | `src/services/transitions/inventoryRules.js:45` and `src/services/data/mock/inventoryReadModel.js:286` | `src/services/transitions/inventoryAlertRules.test.js:236` | Given now 2026-08-31T12:00Z and a gap week 2026-09-14, then 14 days (run). |

Not detailed: tab, chip and filter state in the page address. Supplier grouping and collapse. The open-High banner text. Next-step text per rule in `alertNextStep.jsx`. Link targets in `alertHref`. Wording per rule. The Home task count. Sample alert keys and names.

## 8. Data contract

| Entity | Field | Type | Who writes |
|---|---|---|---|
| Alert (derived read row) | key | string `rule|subject|supplierId` | Derived (`alertKey`) |
| Alert | rule | one of `ALERT_RULES` | Derived |
| Alert | supplierId, supplierName | string | Derived from the position, plan or subject |
| Alert | subject, subjectLabel | string | Derived. Material, planning group id or PO id |
| Alert | riskClass | `high`, `medium`, `low` | Derived (ALR-R2, ALR-R3 or the rule) |
| Alert | riskBasis | `leadTime`, `fallbackBands`, `noCover` or `rule`, with its figures | Derived |
| Alert | daysToImpact | number. Negative for stale data. `NO_DAYS_TO_IMPACT` is the largest safe integer | Derived |
| Alert | status | `open` or `closed` | Derived from the ledger |
| Alert | closedAt, closeReason, actionNote | ISO datetime, code, text. Absent when open | Derived from the standing closure |
| Alert | mrpController | name reference, material alerts only | Read model, narrowed per reader |
| Alert | unabsorbed | qty, uom, fromWeeks, intoWeeks. `demandAnticipationUnabsorbed` only | Derived |
| Ledger entry | key | string | `applyTransition` or `observeAlertConditions` |
| Ledger entry | kind | `closed` or `cleared` | Same |
| Ledger entry | at | ISO datetime | Hub clock |
| Ledger entry | closeReason, note | code, text. `closed` entries only | The close verb. Note is trimmed |
| Ledger entry | actor | `ActorAttribution` | Dispatcher scope. `UNATTRIBUTED` at the pin |
| Reason list `alertClose` | code, active, labels | string, boolean, text | Administration, outside this area |
| Hub settings read | `risk.*`, `bands.*`, `coverage.*`, `stale.*` | numbers per global or material group | Administration, outside this area |
| Inputs read | position: `supplierSoh`, `avgDailyDemand`, `leadTimeDays`, `ptiSoh`, `ptiRop`, `systemMax`, `systemRopSupplier`, `incoming`, `lastUpdatedAt`, `staleAt`, `updateSla`, `materialGroup` | numbers, dates | Inventory and DRC areas |
| Inputs read | plans, commitment lines, call-off deliveries, blanket PO run-outs, unabsorbed rows | see linked rules | CAP, forecast, call-off and DA areas |

`src/services/data/types.js:1523` ends the alert type. `src/services/data/mock/stores/inventoryHubStores.js:138` holds the ledger.

## 9. Linked rules

| Neighbour | What this area reads or gives | Owner and rule ID | file:line |
|---|---|---|---|
| Capacity gap weeks and accepted weeks | Reads `alertGapWeeks` for `capacityBelowDemand` | CAP-R14 (CAP area owns the week rule, ALR-R12 owns the alert) | `src/services/transitions/capacityRules.js:163` |
| Capacity level, BE | Red and amber weeks | CAP-R3 | `src/services/transitions/capacityRules.js:332` |
| Days of cover and bands | ALR-R2 and ALR-R3 call `riskFor` and `supplyBand` | INV-R21 (days of supply and bands) and INV-R22 (risk class) | `src/services/transitions/inventoryRules.js:249` |
| Stock freshness | `staleData` calls `stockFreshness` | INV-R17 (`staleAt`) and INV-R18 (freshness) | `src/services/transitions/inventoryRules.js:409` |
| Supplier coverage CR-03 | `coverage` alert reads the status | INV-R23 | `src/services/transitions/inventoryRules.js:371` |
| Alert thresholds and stale periods | Multiples, bands, coverage lines, stale days | Hub settings via `t_setting_set`, no ALR rule | `src/services/transitions/hubSettings.js:246` |
| Close reasons `alertClose` | Active codes, starter list | Reason code admin via `t_reasoncode_set`, no ALR rule | `src/services/transitions/reasonCodes.js:108` |
| Commitment lines | State and committed quantity | Forecast area, no ALR rule | `src/services/transitions/forecastRules.js:1079` |
| Confirmed call-offs | Outstanding deliveries | Call-off area, no ALR rule | `src/services/transitions/callOffRules.js:885` |
| Blanket PO projection | "New PO needed by" index | CAP-9 BR-05 | `src/services/transitions/blanketPoRules.js:227` |
| Demand anticipation | Unabsorbed surplus and minimum | DRC-4 BR-02 | `src/services/transitions/demandAnticipationRules.js:103` |
| Ask supplier | The alert page raises an ask with `t_supplierask_raise` and preselects reason `asked-supplier` | INV-D9. No rule row: the ask is outside the five areas | `src/services/transitions/flows/supplierAsk.flow.js:33` |
| Handoff notice | Replaces Close when the atom is missing | Shell, no rule | `src/services/transitions/handoff.js:70` |
| MRP controller | Shown on a material alert, narrowed per reader | No rule row in the five documents | `src/services/data/mock/mrpControllerReadModel.js:36` |

## 10. Integration seams

| Item | Real | Sample data | Production source |
|---|---|---|---|
| `t_inventoryalert_close` | Rules, scope, role, refusals, ledger shape | In-memory ledger, hub clock, UNATTRIBUTED actor | Hub store [question]. Named actor from C10. Contract: `docs/contracts/C1-methods.md:157` |
| `getInventoryAlerts` | Derivation rules, key, order, audience filter | Every input figure, computed on each read | Server-side derivation, or a projection refreshed on stock, capacity, commitment and call-off events [question]. Contract: `docs/contracts/C1-methods.md:79` |
| PTI SOH, PTI ROP | Compared by ALR-R5 | Fixtures | The handover lists interface MMI015 and eWM. No file at the pin confirms it [question] |
| Supplier SOH, incoming | Cover, coverage, call-off gap | Declarations and ASN fixtures | Supplier declaration or API sync, INV area [question] |
| Supplier lead time | CR-24 class | Fixture lead times | The handover lists EINE-APLFZ to confirm [question] |
| System ROP Supplier, Max | ALR-R6, ALR-R7 | Engine figures on sample data | DRC engine inputs [question] |
| Stale period | ALR-R9 | Settings defaults and per-pair overrides | Settings store [question] |
| Capacity plans, LTP | ALR-R12 | CAP fixtures | Forecast publication, C8 (`docs/contracts/C8-forecast-publication.md:1`). Source feeding capacity [question] |
| Commitment lines | ALR-R13, ALR-R15 | Forecast fixtures | Forecast publication, C8 [question] |
| Blanket PO and call-off views | ALR-R14, ALR-R16 | PO and call-off fixtures | SAP purchase order data [question] |
| Alert delivery | Hub list, banner and Home task | none | Email service, BL-26 [question] |
| MRP controller | PIC filter and cell | Fixture names | Material master [question] |
| Hub clock | Day counts | Fixed sample instant | Clock source and time zone [question] |

RFx and award: no source file that names an RFI, RFP, RFQ or award score reads an alert at the pin. This area stops there.

## 11. Coverage against the handover

Handover section 7 of `HANDOVER-INVENTORY-CAPACITY-ENGINEERING-2026-11.md`.

| Handover rule | Status | Rule ID or difference |
|---|---|---|
| 7.1 One condition is one alert, keyed rule × subject × supplier | Covered | ALR-R1 |
| 7.1 Only the closure and the clear moment are stored, append-only | Covered | ALR-R20, ALR-R21, ALR-R24 |
| 7.1 A closed alert stays closed while the condition holds, reopens after clear and recur, no verb back to Open | Covered | ALR-R20, ALR-R21. Changed detail: a clear is recorded only after a successful command (Q5) |
| 7.1 A condition that clears before anyone acts leaves no closure | Covered | ALR-R21 |
| 7.2 `ptiBelowRop` | Covered | ALR-R5. Class reads supplier cover (Q1) |
| 7.2 `supplierBelowRop` | Covered | ALR-R7 |
| 7.2 `projectedStockOut` | Covered | ALR-R8 |
| 7.2 `capacityBelowDemand`, any of 13 weeks | Changed | ALR-R12. Accepted amber weeks are excluded. A week with no entry is never a gap |
| 7.2 `staleData` | Covered | ALR-R9 |
| 7.2 `coverage` | Covered | ALR-R10 |
| 7.2 `commitmentBelowForecast`, Firm 0%, Trade-off 10%, or revision requested | Changed | ALR-R13. The alert reads the line state and `committed < forecast`. The tolerance sits upstream. A revision request alone does not fire |
| 7.2 `leadTimeMissing` | Covered | ALR-R11 |
| 7.2 `callOffNotCovered` | Covered | ALR-R14 |
| 7.2 `supplyDiscontinued` | Covered | ALR-R15 |
| 7.2 `blanketPoRunOut` | Covered | ALR-R16 |
| 7.2 `demandAnticipationUnabsorbed` | Changed | ALR-R17. Adds the minimum `unabsorbedAlertMinQty` |
| 7.2 Rule list in the handover table | Changed | The code adds `ptiAtOrAboveMax` (ALR-R6). The requirement names it `maxStockReached` (Q2) |
| 7.2 Supplier sees the rules marked Yes | Covered | ALR-R18 |
| 7.3 CR-24 classes | Covered | ALR-R2 |
| 7.3 CR-02 fallback, 14, 30, 60 days | Covered | ALR-R3 |
| 7.3 Rule-specific classes override | Covered | ALR-R6, ALR-R9, ALR-R13, ALR-R15, ALR-R16, ALR-R17 |
| 7.3 Basis shown on every alert | Covered | Data contract `riskBasis`. ALR-R2, ALR-R3 |
| 7.3 No fourth level | Covered | ALR-R19 (`RISK_ORDER`) |
| 7.4 Order, grouping | Covered | ALR-R19 |
| 7.4 Days to impact per rule, other rules 0 | Changed | `ptiAtOrAboveMax` has none. `supplyDiscontinued`, `blanketPoRunOut` and `demandAnticipationUnabsorbed` carry dates. Only `leadTimeMissing` and `commitmentBelowForecast` use 0 |
| 7.5 Reason required, note only for Other | Covered | ALR-R22 |
| 7.5 `REASON_UNKNOWN`, `NOTE_REQUIRED` | Changed | ALR-R23. A blank reason fails `MISSING_FIELDS` first. The U+2014 note passes (Q3, Q4) |
| 7.5 Closure before reasons counts as Other | Covered | ALR-R25 |
| 7.5 Closed tab filter and counts | Covered | ALR-R25 |
| 7.5 Starter list of reasons | Changed | The code list starts with `asked-supplier`, added by UCX-P7 (`src/services/transitions/reasonCodes.js:108`) |
| 7.5 Reason lists are added to, renamed, retired, never deleted | Not found in alert code | Lives in the reason code flow, section 9 |
| 7.6 Thresholds per material group, effective at next calculation | Covered | Section 9 row on settings. ALR-R2 reads them at call time |
| 7.6 Hub-only delivery | Covered | ALR-R26 |
| 7.6 Supplier sees own alerts on Home and in "its alert list" | Changed | There is no supplier alert page. Home shows open alerts only (ALR-F6.5) |
| 7.6 No audience field | Covered | ALR-R18 and Q7 |
| 7.7 Refusal table | Covered | ALR-R22, ALR-R23 |
| 7.8 Production additions | Covered | Section 10 and Q8 |

## 12. Open questions

- Q1: Class and days of the stock rules read supplier cover, not PTI stock. With PTI SOH 400 under ROP 500 and supplier SOH 4500, `ptiBelowRop` is Low with 45 days (run). This is the owner's open CR24-1. Which stock decides? [question] **Answered 2026-12-28:** the supplier's stock [Owner, 2026-12-28; CLO-8 BR-05].
- Q2: The requirement names the Max alert `maxStockReached`. The code key is `ptiAtOrAboveMax` (`src/services/transitions/inventoryAlertRules.js:92`). Which key does production keep? [question]
- Q3: The close hook accepts a lone U+2014 as a note for `other`. The store then drops it, so the closure holds no note (run). The page can send it.
- Q4: A close with no reason ends at `MISSING_FIELDS:closeReason`. The rule function would give `REASON_UNKNOWN` for the same input. The page pre-check shows the second name. Which name does production keep? [question]
- Q5: A cleared entry is written only after a successful command (`src/services/data/mock/MockCommandService.js:7038`). A condition that clears and recurs by clock alone leaves the alert closed (run). Production needs a scheduled or event-driven check. [question]
- Q6: A supplier read of a closed alert includes PTI's `actionNote` and `closeReason` (run). Home shows open alerts only, so no page shows it. Should the read narrow them? [question]
- Q7: One PTI stock condition raises one alert per supplier of the material, because the key holds `supplierId` (run). A PTI-only rule has no audience field. Is one alert per material wanted? [question]
- Q8: Production needs derivation off the read path. The prototype derives conditions on every read, on every alert close, and after every successful command (`src/services/data/mock/inventoryReadModel.js:286`). Which refresh events does the server use? [question]
- Q9: A capacity alert for a plan with no matching position gets class Low by rule (run). Is Low right for a gap with no stock figure? [question]
- Q10: The code comment tags the 4-week blanket PO window `[Proposed, CAP-D8]` (`src/services/transitions/blanketPoRules.js:48`). The requirement tags the rule `[Owner]`. Which is current?
- Q11: Days count from the UTC date of the hub clock. On a Monday before 07:00 WIB the date is still Sunday (by reading: UNVERIFIED). Which time zone does production use? [question]
- Q12: The Close side panel shows the generic refusal text for `NOT_FOUND`. A key that cleared while the panel stood open gets that text (by reading: UNVERIFIED).
- Q13: The starter reason list differs from the handover and the requirement list. `asked-supplier` is first (`src/services/transitions/reasonCodes.js:108`). The requirement list BR-10 does not name it.
- Q14: Thresholds, 0.8 and 1.0 coverage lines, 14, 30 and 60 day bands and the 1.5 multiple are defaults awaiting Material Planning (PQ-03) [Default].
