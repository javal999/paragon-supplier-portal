# Engineering flows: Capacity (CAP)

Code pinned at `fa2e95f72bb5923c1bd62422816aa51b722cac35`. Requirement: REQ-E08-04. Pages: `/buyer/capacity` and `/supplier/capacity`. Every `file:line` is at the pin.

## 1. Summary

Capacity Collaboration lets a supplier state, per planning group and week, how much it allocates to PTI. PTI compares that with its demand, the LTP.

- **Verbs:** `t_capacity_submit` (13 weekly buckets), `t_capacitymonth_submit` (months beyond the weeks), `t_capacitydecision_accept` and `t_capacitydecision_withdraw` (PTI decision on one week).
- **Entities:** capacity submission (snapshot per supplier and group), monthly submission, capacity decision. Plans, levels and heads-up rows are derived at read and never stored.
- **Formulas by rule ID:**
  - CAP-R2: group LTP per week, spread by day.
  - CAP-R3: BE and level.
  - CAP-R5, CAP-R6, CAP-R7: submission refusals.
  - CAP-R12: accept refusal chain.
  - CAP-R14: accepted weeks leave the capacity alert.
  - CAP-R15: uncovered quantity on a red week.
  - CAP-R17 to CAP-R19: heads-up capacity, utilisation and band.
  - CAP-R20: commitment gate.
- **Seams:** LTP lines come from the forecast publication. Material and planning-group data come from master data. The actor is a placeholder. No SAP object for capacity is named at the pin.

## 2. Glossary

| Term | Meaning |
|---|---|
| PTI | The buyer company. Its planner uses `/buyer/capacity`. |
| SE | The software engineering team that rebuilds this area. |
| LTP | The current forecast version the supplier commits against. It is the one demand figure for capacity. |
| Allocated | Capacity the supplier gives PTI for a week (`allocated`). |
| Additional capacity | Capacity above allocated that the supplier could give on request (`upside`). |
| BE | Allocated plus additional capacity. Derived, never stored. |
| Level | Week state: `within`, `needsAdditional` (amber), `cannotSupply` (red), `unconfirmed`. |
| Gap week | A week where allocated is below the LTP. |
| Plan | One supplier and planning group with 13 weeks of capacity against demand. Derived. |
| Plan status | `notStarted`, `gap`, `outdated` or `confirmed`. Derived. |
| Planning group | Materials that share capacity at one supplier. Capacity is kept per group. |
| Snapshot | A submission that is replaced by a newer one and never edited. |
| Heads-up | The 12-month view of capacity, demand and utilisation. |
| Utilisation | Demand divided by confirmed capacity, as a whole percent rounded down. |
| Verb | A governed command with a `t_*` id. |
| Atom | The permission a verb requires, such as `capacity:confirm`. |
| Seat, lane | A seat holds business roles. A lane is one bundle of atoms. |
| Hub clock | The simulated clock `sdcClock`. The production clock is a [question]. |
| UNATTRIBUTED | The placeholder actor `NO_PERSON_IN_SESSION`. No person is in the session. |
| SADR | A reserved alternative source of the production limit. It has no data at the pin. |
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
| PO, Order summary | Purchase order. The Order Collaboration Summary page. |
| Hook | A policy check the dispatcher runs by registered name, after the field check and before it applies the command. |
| WIB | Western Indonesia Time, UTC plus 7. |

## 3. Actors and permissions

| Seat or lane | Tenancy | Atom | Verbs it may fire | Reads |
|---|---|---|---|---|
| Supplier, `fulfilment` lane | supplier | `capacity:confirm` (`src/services/transitions/businessRoles.js:563`) | `t_capacity_submit`, `t_capacitymonth_submit` for its own supplier only | Own plans, own decisions, own heads-up |
| Supplier, `commercial` or `back_office` lane | supplier | none | none. The page shows a handoff notice in place of Submit | Same reads |
| Planner, `planning` lane | buyer | `capacitydecision:accept` (`src/services/transitions/businessRoles.js:426`) | `t_capacitydecision_accept`, `t_capacitydecision_withdraw` | Every plan, decision and heads-up row |
| Manager, `buyer_all` | buyer | `capacitydecision:accept` by derivation | Same as planner | Same as planner |
| IT, `admin` | catalogue role, not on a side | both atoms by derivation (`src/services/transitions/businessRoles.js:712`) | Both sets. See Q10 | Same as planner |

PTI holds no atom to change capacity. The red-week response is the Move demand verb of the forecast area (section 9).

## 4. System flowchart

```mermaid
flowchart LR
  subgraph SUP["Supplier lane /supplier/capacity"]
    sA["Supplier seat, fulfilment lane, atom capacity:confirm"]
    sP["SupplierCapacity.jsx and MonthlyCapacityEntry.jsx"]
  end
  subgraph PTI["PTI lane /buyer/capacity"]
    pA["Planner seat, planning lane, atom capacitydecision:accept"]
    pP["BuyerCapacity.jsx, CapacityGapActions.jsx, CapacityHeadsUpSection.jsx"]
  end
  subgraph HK["Query hooks"]
    hR["useCapacityPlans, useCapacityDecisions, useCapacityHeadsUp"]
    hW["useInventoryCommand, useCapacityMonthCommand, useCapacityDecisionCommand, useCapacityDecisionWithdrawCommand"]
  end
  subgraph CTX["DataServiceContext"]
    dsR["svc.procurement getCapacityPlans, getCapacityDecisions, getCapacityHeadsUp"]
    dsW["svc.commands.dispatch"]
  end
  subgraph VB["Verbs"]
    v1["t_capacity_submit"]
    v2["t_capacitymonth_submit"]
    v3["t_capacitydecision_accept"]
    v4["t_capacitydecision_withdraw"]
  end
  subgraph DP["Dispatcher checks in order"]
    c1["1 transition and target exist"] --> c2["2 scope: supplier named as owner"] --> c3["3 role atom in seat roles"] --> c3b["4 replay check, only with an idempotency key"] --> c4["5 expectedState, only when sent"] --> c5["6 legality from-state"] --> c6["7 required fields"] --> c7["8 policy hook"]
  end
  subgraph ST["Stored result"]
    s1["capacityStore: weekly snapshot"]
    s2["capacityMonthStore: monthly snapshot"]
    s3["capacityDecisionStore: decision row"]
  end
  rd["Derived reads: CapacityPlan, LtpCapacityWeek, HeadsUpPlan"]
  sA --> sP
  pA --> pP
  sP -->|"reads"| hR
  pP -->|"reads"| hR
  sP -->|"submit"| hW
  pP -->|"accept, undo"| hW
  hW --> dsW
  hR --> dsR
  dsW -->|"t_capacity_submit"| v1
  dsW -->|"t_capacitymonth_submit"| v2
  dsW -->|"t_capacitydecision_accept"| v3
  dsW -->|"t_capacitydecision_withdraw"| v4
  v1 --> c1
  v2 --> c1
  v3 --> c1
  v4 --> c1
  c7 -->|"done"| s1
  c7 -->|"done"| s2
  c7 -->|"done"| s3
  s1 --> rd
  s2 --> rd
  s3 --> rd
  rd --> dsR
```

The three flow files carry no SAP boundary, so every verb resolves `done` at once. The dispatcher refusal vocabulary is `src/services/transitions/refusals.js:61`. `SCOPE_DENIED` and `NOT_FOUND` are thrown before any returned refusal.

## 5. Flows

### 5.1 Supplier submits weekly capacity (`t_capacity_submit`)

```mermaid
flowchart TD
  a1["CAP-F1.1 · Supplier opens page, plan of its group loads"]
  a2["CAP-F1.2 · Draft row per week: LTP, BE, level"]
  a3{"CAP-F1.3 · Page check finds a refusal?"}
  a4["CAP-F1.4 · Submit disabled, line names the week"]
  a5["CAP-F1.5 · Supplier presses Submit"]
  a6{"CAP-F1.6 · Scope, role, fields pass?"}
  a7(["CAP-F1.7 · SCOPE_DENIED thrown, ROLE_NOT_PERMITTED, MISSING_FIELDS"])
  a8{"CAP-F1.8 · Hook capacity_submission_valid passes?"}
  a9(["CAP-F1.9 · POLICY_REJECTED with code and week"])
  a10["CAP-F1.10 · New snapshot stored with id and hub time"]
  a11["CAP-F1.11 · Plans reread, status recomputed"]
  a1 --> a2 --> a3
  a3 -->|"yes"| a4
  a3 -->|"no"| a5
  a5 -->|"t_capacity_submit"| a6
  a6 -->|"no"| a7
  a6 -->|"yes"| a8
  a8 -->|"no"| a9
  a8 -->|"yes"| a10 --> a11
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| CAP-F1.1 | Page reads plans for the supplier. Plans exist for every group with an assignment or an LTP line. | demand per week = group LTP (CAP-R2), whole units of the plan unit | none | CAP-R2 |
| CAP-F1.2 | Each typed row shows LTP, BE and level. | BE = allocated + additional. Blank allocated gives level `unconfirmed`. Blank additional counts 0 | none | CAP-R3 |
| CAP-F1.3 | Page runs `capacitySubmissionRefusal` on the draft. A blank allocated is sent as NaN. | Order per week: ISO day in horizon, no duplicate, finite quantity 0 or more, reason and note when allocated is below LTP. Empty list first, missing week last | none | CAP-R5, CAP-R6, CAP-R7 |
| CAP-F1.4 | Submit is disabled. The line links to the week and field. | none | none | CAP-R5 |
| CAP-F1.5 | Payload is supplier, group and weeks. `upsideConfirmed: true` is sent only for an amber week that is ticked. A seat without the atom sees a handoff notice in place of Submit. | none | none | CAP-R4 |
| CAP-F1.6 | Scope: the supplier must equal the owner, found only when the group has a plan. Then role. Then fields. | Empty weeks fail the field check | `SCOPE_DENIED` (thrown), `ROLE_NOT_PERMITTED`, `MISSING_FIELDS` | CAP-R9 |
| CAP-F1.7 | The command ends `failed`. Nothing is stored. | none | as CAP-F1.6 | CAP-R9 |
| CAP-F1.8 | The hook refuses when no plan exists, when weeks is not a list, or when the rule refuses. | demandFor(week) = plan demand, or 0 for an unknown week | `NOWEEKS`, `WEEKOUTSIDEHORIZON`, `DUPLICATEWEEK`, `MISSINGWEEK`, `INVALIDQUANTITY`, `BELOW_DEMAND_NEEDS_REASON`, `OTHER_REASON_NEEDS_NOTE` | CAP-R5, CAP-R6, CAP-R7 |
| CAP-F1.9 | The reason reads `POLICY_REJECTED:capacity_submission_valid:CODE: week DAY`. | The code is the rule name upper-cased, except two named codes (Q1) | as CAP-F1.8 | CAP-R5 |
| CAP-F1.10 | `create` keeps only: allocated as number, additional if 0 or more, `upsideConfirmed` only if literal true, reason only if active, note if not blank. Weeks are sorted. | id `cap-NNNN`, time from the hub clock | none | CAP-R8 |
| CAP-F1.11 | Reads of plans and alerts refresh. | status per CAP-R10 | none | CAP-R10 |

### 5.2 Planner reads capacity against demand (no verb)

```mermaid
flowchart TD
  b1["CAP-F2.1 · Planner opens page, plans and decisions load"]
  b2{"CAP-F2.2 · Opened from an order?"}
  b3["CAP-F2.3 · Plans narrow to the PO supplier and groups"]
  b4["CAP-F2.4 · Per week: LTP, level, short by"]
  b5["CAP-F2.5 · Per plan: status and count per state"]
  b6["CAP-F2.6 · Banners for gap plans and red plans"]
  b7["CAP-F2.7 · Filters narrow plans and weeks"]
  b8["CAP-F2.8 · Monthly toggle groups weeks"]
  b1 --> b2
  b2 -->|"yes"| b3 --> b4
  b2 -->|"no"| b4
  b4 --> b5 --> b6 --> b7 --> b8
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| CAP-F2.1 | PTI reads every plan and every accepted decision. | none | none | CAP-R9 |
| CAP-F2.2 | An order link carries supplier, groups and weeks. Weeks outside the horizon show a notice. | none | none | CAP-R1 |
| CAP-F2.3 | Plans keep the PO supplier and its groups. The grid shows the PO weeks. | none | none | CAP-R1 |
| CAP-F2.4 | Short by is shown on gap weeks only. | short by = LTP − allocated, when allocated is below LTP. Level per CAP-R3 | none | CAP-R3, CAP-R10 |
| CAP-F2.5 | Counts: needs additional (not confirmed), confirmed additional, cannot be supplied. A plan opens when it has a gap. | count = weeks at that level, split by `upsideConfirmed` | none | CAP-R4, CAP-R10 |
| CAP-F2.6 | An amber banner counts plans with status `gap`. A red banner counts plans with a red week. | counts, no formula | none | CAP-R22 |
| CAP-F2.7 | Supplier, group, material, gaps only and reason are kept in the page address. A plan shows when one week passes. | week passes = (not gaps only or gap week) and reason chosen | none | CAP-R10 |
| CAP-F2.8 | A week joins the month of its Thursday. Rows sum, show the worst week, or list distinct reasons. | month sum ignores null weeks, all null gives null | none | CAP-R23 |

### 5.3 Planner accepts or undoes additional capacity (`t_capacitydecision_accept`, `t_capacitydecision_withdraw`)

```mermaid
flowchart TD
  c1n["CAP-F3.1 · Gap week row offers actions"]
  c2n{"CAP-F3.2 · Amber and not accepted, seat holds atom?"}
  c3n["CAP-F3.3 · Red week: shows LTP minus BE, no Accept"]
  c4n["CAP-F3.4 · Planner presses Accept"]
  c5n{"CAP-F3.5 · Scope, role, fields pass?"}
  c6n(["CAP-F3.6 · SCOPE_DENIED thrown, ROLE_NOT_PERMITTED, MISSING_FIELDS"])
  c7n{"CAP-F3.7 · Hook capacity_decision_acceptable passes?"}
  c8n(["CAP-F3.8 · WEEK_NOT_IN_PLAN, CAPACITY_NOT_STATED, NOT_A_GAP_WEEK, ABOVE_ADDITIONAL_CAPACITY, ALREADY_ACCEPTED"])
  c9n["CAP-F3.9 · Decision row stored, week leaves the alert"]
  c10n["CAP-F3.10 · Planner presses Undo"]
  c11n(["CAP-F3.11 · ILLEGAL_TRANSITION from Withdrawn"])
  c12n["CAP-F3.12 · Row marked withdrawn, week counts again"]
  c1n --> c2n
  c2n -->|"red"| c3n
  c2n -->|"yes"| c4n
  c2n -->|"accepted"| c10n
  c4n -->|"t_capacitydecision_accept"| c5n
  c5n -->|"no"| c6n
  c5n -->|"yes"| c7n
  c7n -->|"no"| c8n
  c7n -->|"yes"| c9n
  c9n --> c10n
  c10n -->|"t_capacitydecision_withdraw"| c11n
  c10n -->|"from Accepted"| c12n
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| CAP-F3.1 | Gap weeks show Accept or Undo, the accepted date and Ask supplier. | none | none | CAP-R12 |
| CAP-F3.2 | The page calls the verb's own rule, so it never offers a refused act. A seat without the atom sees a handoff notice. Undo shows only on an accepted week. A within week shows no action. | `capacityAcceptRefusal` returns null for amber and not accepted | none | CAP-R12 |
| CAP-F3.3 | The page states what the additional capacity cannot cover. | uncovered = LTP − BE on a red week, else null | none | CAP-R15 |
| CAP-F3.4 | Payload is supplier, group and week. Time and actor are set by the target. | none | none | CAP-R12 |
| CAP-F3.5 | Scope: the supplier named must exist in the supplier master. Then role. Then fields. | none | `SCOPE_DENIED` (thrown), `ROLE_NOT_PERMITTED`, `MISSING_FIELDS` | CAP-R9 |
| CAP-F3.6 | Command ends `failed`, or throws. | none | as CAP-F3.5 | CAP-R9 |
| CAP-F3.7 | Checks run in this order and the first failure wins. | level null, unconfirmed, within, red, then accepted already | `WEEK_NOT_IN_PLAN`, `CAPACITY_NOT_STATED`, `NOT_A_GAP_WEEK`, `ABOVE_ADDITIONAL_CAPACITY`, `ALREADY_ACCEPTED` | CAP-R12 |
| CAP-F3.8 | The reason reads `POLICY_REJECTED:capacity_decision_acceptable:CODE: sentence`. | none | as CAP-F3.7 | CAP-R12 |
| CAP-F3.9 | A row is stored. Capacity figures do not change. | id `capd-NNNN`, hub time, session actor | none | CAP-R12, CAP-R14 |
| CAP-F3.10 | Undo sends the decision id. | none | none | CAP-R13 |
| CAP-F3.11 | Undo of a withdrawn row fails legality. | from-state must be Accepted | `ILLEGAL_TRANSITION` | CAP-R13 |
| CAP-F3.12 | The row stays. A later Accept is a new row. Reads list accepted rows only. | none | none | CAP-R13 |

### 5.4 Supplier states capacity by month (`t_capacitymonth_submit`)

```mermaid
flowchart TD
  d1["CAP-F4.1 · Page lists months entered by month"]
  d2["CAP-F4.2 · Supplier types capacity and additional per month"]
  d3{"CAP-F4.3 · Scope, role, fields pass?"}
  d4(["CAP-F4.4 · SCOPE_DENIED thrown, ROLE_NOT_PERMITTED, MISSING_FIELDS"])
  d5{"CAP-F4.5 · Hook capacity_month_valid passes?"}
  d6(["CAP-F4.6 · MONTH_INVALID, MONTH_NOT_ENTERED_BY_MONTH, MONTH_TWICE, CAPACITY_INVALID, UPSIDE_INVALID"])
  d7["CAP-F4.7 · Monthly snapshot appended"]
  d8["CAP-F4.8 · Heads-up recomputes capacity, utilisation, band"]
  d1 --> d2
  d2 -->|"t_capacitymonth_submit"| d3
  d3 -->|"no"| d4
  d3 -->|"yes"| d5
  d5 -->|"no"| d6
  d5 -->|"yes"| d7 --> d8
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| CAP-F4.1 | Months where some not-yet-past Monday lies outside the 13 weeks, or none exists. | month is allowed when it has no not-yet-past Monday, or one of them lies outside the horizon | none | CAP-R16 |
| CAP-F4.2 | Months with blank capacity are left out of the payload. | none | none | CAP-R16 |
| CAP-F4.3 | Scope: owner is the supplier only when it has a plan for the group. Role `capacity:confirm`. Fields: supplier, group, months. | none | `SCOPE_DENIED` (thrown), `ROLE_NOT_PERMITTED`, `MISSING_FIELDS` | CAP-R9 |
| CAP-F4.4 | Command ends `failed`, or throws. | none | as CAP-F4.3 | CAP-R9 |
| CAP-F4.5 | Hook returns the first failing check of `capacityMonthRefusal`. | month is YYYY-MM, allowed, once, capacity finite 0 or more, additional finite 0 or more | `MONTH_INVALID`, `MONTH_NOT_ENTERED_BY_MONTH`, `MONTH_TWICE`, `CAPACITY_INVALID`, `UPSIDE_INVALID` | CAP-R16 |
| CAP-F4.6 | A reason has the shape `POLICY_REJECTED:capacity_month_valid:CODE: detail`. | none | as CAP-F4.5 | CAP-R16 |
| CAP-F4.7 | Months are sorted. Id `capm-NNNN`, hub time. A month not restated keeps its earlier entry. | latest submission that states the month is in force | none | CAP-R16 |
| CAP-F4.8 | A weekly month sums its Mondays. A monthly month reads the entry. | capacity, BE, demand, utilisation, band per CAP-R17 to CAP-R19 | none | CAP-R17, CAP-R18, CAP-R19 |

### 5.5 Capacity read by the commitment gate and the Order summary

```mermaid
flowchart TD
  e1["CAP-F5.1 · Supplier submits a forecast commitment"]
  e2["CAP-F5.2 · Capacity group of the material found"]
  e3{"CAP-F5.3 · Weeks the period touches all stated and not red?"}
  e4(["CAP-F5.4 · CAPACITY_NOT_CONFIRMED, ABOVE_BE_NEEDS_REASON, OTHER_REASON_NEEDS_NOTE"])
  e5["CAP-F5.5 · Commitment goes forward"]
  e6["CAP-F5.6 · Order summary shows the worst group status"]
  e1 -->|"t_requirementresponse_promote"| e2 --> e3
  e3 -->|"no"| e4
  e3 -->|"yes"| e5
  e5 --> e6
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| CAP-F5.1 | The gate sits on the submit step, not on the draft or on an acknowledgement. A response of a non-forecast version, or with no matching line, passes. | none | none | CAP-R20 |
| CAP-F5.2 | The group is the material's planning group. Without a plan, every touched week is unconfirmed. | none | none | CAP-R20 |
| CAP-F5.3 | Weeks outside the horizon are not asked. | weeks = horizon Mondays that share a day with the period. Level per week per CAP-R3 | none | CAP-R20 |
| CAP-F5.4 | First an unconfirmed week. Then a red week without an active reason. Then a note for `other`, `force-majeure`, `discontinued`. | as CAP-R6 and CAP-R7 on the commitment reason list | `CAPACITY_NOT_CONFIRMED`, `ABOVE_BE_NEEDS_REASON`, `OTHER_REASON_NEEDS_NOTE` | CAP-R20 |
| CAP-F5.5 | A period wholly beyond the horizon passes. | level null gives no refusal | none | CAP-R20 |
| CAP-F5.6 | A PO reads the worst status over the groups of its lines. | rank gap, notStarted, outdated, confirmed | none | CAP-R21 |

## 6. State diagrams

```mermaid
stateDiagram-v2
  [*] --> Submitted: t_capacity_submit, guard seat holds capacity-confirm and hook capacity_submission_valid
  Submitted --> [*]: replaced by a newer snapshot, never changed
```

```mermaid
stateDiagram-v2
  [*] --> Submitted: t_capacitymonth_submit, guard seat holds capacity-confirm and hook capacity_month_valid
  Submitted --> [*]: replaced by a newer snapshot, never changed
```

```mermaid
stateDiagram-v2
  [*] --> Accepted: t_capacitydecision_accept, guard hook capacity_decision_acceptable
  Accepted --> Withdrawn: t_capacitydecision_withdraw, guard from Accepted only
  Withdrawn --> [*]: row stays, a new acceptance is a new row
```

## 7. Rule index

| Rule | Rule in plain words | Class | Tag | Production source | file:line | Pinning test | Given, when, then |
|---|---|---|---|---|---|---|---|
| CAP-R1 | The horizon is 13 consecutive Mondays from the Monday of the current day. | Required | [Owner] | Clock source and time zone [question] | `src/services/transitions/capacityRules.js:38` | `src/services/transitions/capacityAlertRules.test.js:34` | Given 2026-08-31, then weeks run 2026-08-31 to 2026-11-23. Given Wednesday 2026-09-02, then the first week is still 2026-08-31 (run). |
| CAP-R2 | A group's LTP for a week sums the supplier's lines of the group's materials, each spread evenly by day, rounded once to whole units. No line adds 0. | Required | [Owner] | Forecast publication lines, C8 [question] | `src/services/transitions/capacityRules.js:397` | `src/services/data/mock/capacityBeforeLtp.bl133.test.js:171` | Given A 700 and B 300 in week 2026-09-07, then 1000. Given 3000 over 1 to 30 Sep, then week 2026-08-31 gives 600 and week 2026-09-07 gives 700. Given 100 over 30 days, week 2026-09-07 gives 23 (run). |
| CAP-R3 | BE is allocated plus additional. Level is within up to allocated, needsAdditional up to BE, cannotSupply above, unconfirmed with no entry. | Required | [Owner] | Derived, none | `src/services/transitions/capacityRules.js:322` and `src/services/transitions/capacityRules.js:332` | `src/services/data/mock/capacityBeforeLtp.bl133.test.js:158` | Given 100 and 20, then BE 120. LTP 99 and 100 are within, 101 and 120 amber, 121 red. With no additional, LTP 101 is red (run). |
| CAP-R4 | The additional-capacity confirmation reads true only on an amber week. Only a literal true is stored. | Required | [CAP-3] | Hub store [question] | `src/services/transitions/capacityRules.js:347` | `src/pages-v2/cap3CapacityStates.page.test.jsx:117` | Given LTP 95,000 against 90,000 plus 10,000, then amber and confirmed reads true. Given a stored true on a within week of sup-007 pg-MG-20, it reads false (run). |
| CAP-R5 | A weekly submission needs a non-empty list, each week a horizon Monday once, every horizon week, and quantities finite and 0 or more. | Required | [Code] | None, rule in the hub | `src/services/transitions/capacityRules.js:257` | `src/services/transitions/capacityAlertRules.test.js:97` | Given sup-007 pg-MG-20 with the first week dropped, then `MISSINGWEEK` week 2026-08-31. Given allocated −1 in week 2026-09-07, then `INVALIDQUANTITY` week 2026-09-07 (run). |
| CAP-R6 | A week with allocated below the group LTP needs an active `capacityShortfall` reason. | Required | [Proposed] | Reason list from hub admin | `src/services/transitions/capacityRules.js:271` | `src/services/data/mock/inventoryCommand.test.js:589` | Given sup-007 pg-MG-20 week 2026-09-14, LTP 72,800, allocated 72,799, no reason, then `BELOW_DEMAND_NEEDS_REASON`. Reason `weather` gives the same. Reason `material` is accepted (run). |
| CAP-R7 | The reasons `force-majeure`, `discontinued` and `other` need a note that is not blank. The refusal code is the same for all three. | Required | [CAP-4] | Reason list from hub admin | `src/services/transitions/capacityRules.js:274` and `src/services/transitions/reasonCodes.js:170` | `src/services/transitions/shortfallReasons.cap4.test.js:65` | Given the same week with reason `force-majeure` and no note, then `OTHER_REASON_NEEDS_NOTE`. Reason `discontinued` gives the same (run). |
| CAP-R8 | A submission is a snapshot with state Submitted. The latest by time, then id, is current per supplier and group. The store sets id and time. | Required | [Code] | Hub store [question] | `src/services/data/mock/MockCommandService.js:3642` and `src/services/transitions/capacityRules.js:71` | `src/services/data/mock/inventoryCommand.test.js:603` | Given sup-002 pg-MG-10 submits week 5 at LTP minus 1,000 with reason logistics, then the plan reads gap and week 5 carries logistics (test). |
| CAP-R9 | Weekly and monthly entry need the seat to hold `capacity:confirm` and the scope to name the supplier. Accept and undo need `capacitydecision:accept`. Scope is checked before role. | Required | [Code] | Seat roles from the identity provider, C10 | `src/services/transitions/businessRoles.js:563` and `src/services/transitions/dispatcher/createDispatcher.js:386` | `src/services/data/mock/inventoryCommand.test.js:70` | Given a planner seat, then `t_capacity_submit` gives `ROLE_NOT_PERMITTED:capacity:confirm`. Given sup-002 submitting for sup-007, then `SCOPE_DENIED` is thrown (run). |
| CAP-R10 | A gap week has allocated below LTP. Plan status: notStarted with no submission, gap with any gap week, outdated when a week has no entry or needs re-entry, else confirmed. | Required | [Code] | Derived, none | `src/services/transitions/capacityRules.js:140` and `src/services/transitions/capacityRules.js:195` | `src/services/transitions/capacityAlertRules.test.js:154` | Given 60 in week 3 against LTP 100, then gap with that week only (test). Given a gap plus a missing week, then gap. Given only a missing week, then outdated (run). |
| CAP-R11 | After a planning-group move, weeks that end after the move read "needs re-entry" for a submission made before the move. | Required | [MR-8] | Planning group events, hub master data (MAT-D12) | `src/services/transitions/planningGroupRules.js:228` | `src/services/transitions/planningGroupRules.test.js:241` | Given a move at 2026-09-02 and a submission at 2026-09-01, then weeks 2026-08-31 and 2026-09-07 need re-entry and week 2026-08-24 does not. A submission after the move needs none (run). |
| CAP-R12 | PTI may accept a week only when amber and not yet accepted. Checks in order: no plan week, capacity not stated, within, red, already accepted. The decision row is stored. | Required | [Owner] | Hub store [question] | `src/services/transitions/capacityDecisionRules.js:52` and `src/services/data/mock/targets/capacityDecision.js:86` | `src/services/data/mock/capacityDecision.test.js:129` | Given sup-005 pg-MG-02 week 2026-10-19 (LTP 400, allocated 350, additional 150), then accept gives `capd-0002`. A second accept gives `ALREADY_ACCEPTED`. Week 2026-08-31 gives `NOT_A_GAP_WEEK`. Week 2026-09-07 of sup-007 pg-MG-20 gives `ABOVE_ADDITIONAL_CAPACITY` (run). |
| CAP-R13 | PTI may withdraw an acceptance: Accepted to Withdrawn. The row stays. A new acceptance is a new row. Reads list accepted rows only. | Required | [Code] | Hub store [question] | `src/services/data/mock/targets/capacityDecision.js:47` and `src/services/transitions/flows/capacityDecision.flow.js:52` | `src/services/data/mock/capacityDecision.test.js:227` | Given `capd-0002` accepted, then withdraw is done. A second withdraw gives `ILLEGAL_TRANSITION:Withdrawn->Withdrawn`. A new accept makes `capd-0003` (run). |
| CAP-R14 | The capacity alert counts a plan's gap weeks except amber weeks PTI accepted. A red week always counts. Days to impact run to the first counted week. | Required | [Owner] | Alert area ALR | `src/services/transitions/capacityRules.js:163` and `src/services/transitions/inventoryAlertRules.js:209` | `src/services/transitions/inventoryAlertRules.test.js:246` | Given sup-005 pg-MG-02 gap weeks 2026-10-12 and 2026-10-19, then none accepted gives both, all accepted gives none. Red week 2026-09-07 of sup-007 counts when accepted (run). |
| CAP-R15 | On a red week the uncovered quantity is LTP minus BE. Other weeks give null. | Required | [Code] | Derived, none | `src/services/transitions/capacityDecisionRules.js:67` | `src/services/data/mock/capacityDecision.test.js:151` | Given sup-007 pg-MG-20 week 2026-09-07, LTP 72,800, BE 60,000, then 12,800 (run). |
| CAP-R16 | A monthly entry may state only months not wholly inside the weekly horizon. Each month is YYYY-MM once, with capacity and additional 0 or more. | Required | [Proposed] | Hub store [question] | `src/services/transitions/capacityHeadsUpRules.js:162` and `src/services/transitions/capacityHeadsUpRules.js:192` | `src/services/transitions/capacityHeadsUpRules.test.js:64` | Given 2026-08-31, then month 2026-09 gives `MONTH_NOT_ENTERED_BY_MONTH`. Month 2026-12 with 1000 and 200 is done. Capacity −1 gives `CAPACITY_INVALID` (run). |
| CAP-R17 | A weekly month sums its not-yet-past Mondays when every one is stated. A monthly month reads the latest entry that states it. Demand sums the weekly demand of the month's Mondays. | Required | [Proposed] | PEX-5 LTP series [question] | `src/services/transitions/capacityHeadsUpRules.js:248` | `src/services/transitions/capacityHeadsUpRules.test.js:149` | Given 100 allocated and 80 demand per week, then August (one Monday) gives 100 and 80 and September gives 400 and 320. December monthly 1000 gives demand 320 (test). |
| CAP-R18 | Utilisation is floor of demand over capacity times 100. Capacity absent or 0 gives null, shown as no capacity confirmed. | Required | [Proposed] | Derived, none | `src/services/transitions/capacityHeadsUpRules.js:99` | `src/services/transitions/capacityHeadsUpRules.test.js:24` | Given 700 on 1000, then 70. 690 gives 69. 6996 on 10000 gives 69. 500 on 0 gives null (run). |
| CAP-R19 | Heads-up band is unconfirmed without capacity, else the CAP-R3 level on month capacity and BE. A within month under 70% is underUsed. | Required | [Proposed] | Derived, none | `src/services/transitions/capacityHeadsUpRules.js:110` | `src/services/transitions/capacityHeadsUpRules.test.js:37` | Given 1000 and BE 1200, then 690 underUsed, 700 within, 1100 amber, 1300 red (run). |
| CAP-R20 | A forecast commitment cannot be submitted when a horizon week it touches has no stated capacity. It is also refused for a red week without an active reason, or for `other`, `force-majeure` or `discontinued` without a note. | Required | [Owner] | Forecast area | `src/services/transitions/capacityRules.js:607` and `src/services/data/mock/MockCommandService.js:3033` | `src/services/data/mock/capacityBeforeLtp.bl133.test.js:218` | Given LTP 150, then no capacity gives `capacityNotConfirmed`. 100 plus 50 passes. 100 plus 49 gives `aboveBeNeedsReason`. Reason `other` with no note gives `aboveBeNoteRequired` (run). |
| CAP-R21 | A PO's capacity status is the worst status of its lines' groups. A PO with no mapped group reads notStarted. | Required | [Code] | Derived, none | `src/services/transitions/capacityRules.js:214` | `src/services/transitions/capacityAlertRules.test.js:162` | Given MG-20 confirmed and MG-21 with a gap, then a PO of PK-A is confirmed, PK-A and PK-B is gap, no plans is notStarted (run). |
| CAP-R22 | The planner Home task and the amber banner count plans with status gap. The red banner counts plans with a red week. | Required | [Code] | Derived, none | `src/pages-v2/home/buyerTodo.js:155` and `src/pages-v2/BuyerCapacity.jsx:413` | `src/pages-v2/InventoryCapacity.test.jsx:1002` | Given the sample data, then the PTI Home shows capacity gaps. Counts: UNVERIFIED. |
| CAP-R23 | Monthly view puts a week in the month of its Thursday. Rows sum, show the worst week with its count, or list distinct values. It is read only. | Required | [CAP-2] | UI rule, none | `src/lib/weekMonths.js:47` | `src/components/ui-v2/WeekGrid.test.jsx:231` | Given week 2026-08-31, then month 2026-09. Week 2026-09-28 gives 2026-10 (run). |
| CAP-R24 | A decision stores the actor of the session. The placeholder is UNATTRIBUTED. A weekly or monthly submission stores no actor. | Prototype-only | [Code] | Identity provider, C10 | `src/services/data/mock/targets/capacityDecision.js:63` | none found | Given a planner accept, then `decidedBy` is kind UNATTRIBUTED (run). |

Not detailed: planner filters and the reason filter, week-grid layout and sticky columns, "Copy to all weeks" (form only), PO drill-down, Ask supplier. Also not detailed: treemap geometry, brand split of demand (PEX-D26), production-limit label, tooltips, EN and ID strings, query-cache invalidation.

## 8. Data contract

| Entity | Field | Type | Who writes |
|---|---|---|---|
| capacitySubmission | id | string `cap-NNNN` | Store at create |
| capacitySubmission | supplierId, planningGroupId | string | Supplier seat in payload. Dispatcher checks the owner |
| capacitySubmission | submittedAt | ISO datetime | Store, hub clock |
| capacitySubmission | weeks[].week | Monday as `YYYY-MM-DD` | Supplier, validated against the horizon |
| capacitySubmission | weeks[].allocated | number, 0 or more, plan unit | Supplier |
| capacitySubmission | weeks[].upside | number, 0 or more, optional | Supplier |
| capacitySubmission | weeks[].upsideConfirmed | `true` only, optional | Supplier. Stored only for a literal true |
| capacitySubmission | weeks[].reason | active `capacityShortfall` code, optional | Supplier. Stored only if active |
| capacitySubmission | weeks[].note | string, optional | Supplier, trimmed |
| capacityMonth submission | id, supplierId, planningGroupId, submittedAt | `capm-NNNN`, string, string, ISO datetime | Store and supplier as above |
| capacityMonth submission | months[].month, allocated, upside | `YYYY-MM`, number, number optional | Supplier, sorted by month at create |
| capacityDecision | id | string `capd-NNNN` | Store |
| capacityDecision | supplierId, planningGroupId, week | string, string, Monday | PTI planner in payload |
| capacityDecision | decision | `accepted` or `withdrawn` | Target at create and at withdraw |
| capacityDecision | decidedAt, decidedBy | ISO datetime, actor | Target, hub clock and session actor |
| capacityDecision | withdrawnAt, withdrawnBy | ISO datetime, actor, optional | Target at withdraw |
| capacityDecision | sample | boolean, demo marker | Seed only. Sample-data |
| Read: forecast line | supplierId, materialCode, periodStart, periodEnd, forecastQty | string, string, date, date, number | Forecast area |
| Read: material master | planningGroupId (optional), materialGroup, canonicalUom | string, string, string | Master data |
| Read: planning group move | groupId, fromGroupIds, materialCodes, at | string, list, list, ISO datetime | Planning group verbs |
| Read: assignment | supplierId, materialCode | string, string | Master data |
| Read: reason list | active codes of `capacityShortfall` | list | Hub admin |
| Derived: CapacityPlan | supplierId, planningGroupId, materials, uom, weeks[week, demand, entry, needsReEntry], latest | per `src/services/data/types.js:885` | Computed at read, never stored |

A plan exists for every supplier and group with an assignment, and also for a group where the supplier has only an LTP line (`src/services/data/mock/inventoryReadModel.js:231`). No `submittedBy` field exists on a submission (Q11).

## 9. Linked rules

| Neighbour | What this area reads or gives | Owner and rule ID | file:line |
|---|---|---|---|
| Capacity alert `capacityBelowDemand` | Reads `alertGapWeeks` (CAP-R14) | ALR-R12 | `src/services/transitions/inventoryAlertRules.js:450` |
| Discontinued alert `supplyDiscontinued` | Reads a week with reason `discontinued` below LTP | ALR-R15 | `src/services/transitions/inventoryAlertRules.js:251` |
| Order Collaboration Summary | Reads CAP-R21 and opens this page with a PO drill | Orders, no rule ID yet | `src/pages-v2/orders/OrderSummaryView.jsx:264` |
| Forecast commitment gate (`t_requirementresponse_promote`) | Reads CAP-R20 | Forecast, no rule ID yet | `src/services/transitions/flows/requirementResponse.flow.js:174` |
| Move demand (`t_forecastversion_reassign`) | Reads target headroom BE − LTP | Forecast (CAP-8) | `src/services/transitions/capacityRules.js:492` |
| Planning group verbs and re-entry | Reads moves and group names | Planning groups (MR-8) | `src/services/transitions/flows/planningGroup.flow.js:36` |
| Reason lists | Reads active `capacityShortfall` codes | Admin reason codes | `src/services/transitions/reasonCodes.js:89` |
| Stock simulation capacity cap | Reads the latest submission | INV-R26 | `src/services/transitions/simulateSupplierStock.js:38` |
| Blanket PO run-out | Reads `groupWeekLtp` | Call-offs (CAP-9) | `src/services/transitions/blanketPoRules.js:144` |
| Zone Capacity left | Reads plans and heads-up months | PEX-1 (BL-283) | `src/services/transitions/zoneCapacityLeftRules.js:128` |
| Production limit | Reads allocated per group and week | DRC-9b | `src/services/transitions/drcBufferRules.js:84` |
| Weekly confirmation pages | Read `planStatus` | UCX weekly page | `src/pages-v2/SupplierWeekly.jsx:384` |
| Ask supplier on a gap week | Raises `t_supplierask_raise` on topic `capacityGap` | INV-D9 | `src/pages-v2/inventory/CapacityGapActions.jsx:142` |
| ROP, safety order, max | Not capacity rules. Read allocated as production capacity | OSIP | `src/services/transitions/osipRules.js:344` |

## 10. Integration seams

| Item | Real | Sample data | Production source |
|---|---|---|---|
| `t_capacity_submit` | Rules, scope, role, refusals | In-memory store, hub clock, seed rows | Hub store written by the supplier seat. Product and any SAP object not named [question]. Contract: `docs/contracts/C1-methods.md:156` |
| `t_capacitymonth_submit` | Rules, scope, role, refusals | In-memory store, hub clock | Hub store [question]. `docs/contracts/C1-methods.md:170` |
| `t_capacitydecision_accept`, `t_capacitydecision_withdraw` | Rules, scope, role | In-memory store, one seed acceptance, UNATTRIBUTED actor | Hub store [question]. Actor from the identity provider, C10. `docs/contracts/C1-methods.md:175` |
| LTP lines (`forecastQty` per supplier, material, period) | Spread by day, group sum | Forecast fixtures | Forecast publication, C8 (`docs/contracts/C8-forecast-publication.md:1`). Engine-sourced publication is refused while simulated (`src/services/transitions/flows/forecastVersion.flow.js:39`). Which source feeds capacity: [question] |
| Material, planning group, assignment | Group resolution and moves | Fixtures | Master data, C9. Planning groups are hub master data for now (REQ-E08-04 BR-18, MAT-D12). SAP field of the material group [question] |
| Production limit | Allocated is the limit | none | SADR feed reserved, no data (`src/services/transitions/drcBufferRules.js:87`) |
| Hub clock and horizon | Monday of the UTC day | Fixed sample day | Clock source and time zone [question] (Q9) |
| Heads-up demand and brand split | Utilisation and band rules | Engine dataset, brand shares | PEX-5 LTP series and engine [question] |

RFx and award: no code at the pin reads a capacity plan for an RFx or an award score. The RFP Compare grid shows a quoted monthly allocation (RFX-D29). It is a separate quote field.

## 11. Coverage against the handover

Handover section 6 of `HANDOVER-INVENTORY-CAPACITY-ENGINEERING-2026-11.md`.

| Handover rule | Status | Rule ID or difference |
|---|---|---|
| 6.1 PTI grid: LTP, allocated, additional, BE, pill, short by, filters, banner | Changed | CAP-R3, CAP-R10, CAP-R22. Code has two banners: any gap and any red (`src/pages-v2/BuyerCapacity.jsx:510`) |
| 6.1 Supplier page: entry, LTP, pill, reason select, confirm additional | Covered | CAP-R3 to CAP-R7 |
| 6.1 Order Collaboration Summary status and grid link | Covered | CAP-R21, section 9 |
| 6.1 Commitment submit blocked until capacity confirmed | Covered | CAP-R20 |
| 6.2 Grain supplier × group × week, not SKU | Covered | CAP-R8 |
| 6.2 Group shares capacity, one SAP group each, one group per material | Covered | Section 9, planning groups. Not enforced in the capacity files |
| 6.2 Default group until a split, same name | Covered | `pg-<materialGroup>` at `src/services/transitions/capacityRules.js:62` |
| 6.2 Planning group verbs, atom, log, retire only when empty | Covered | Section 9. `t_planninggroup_retire` at `src/services/transitions/flows/planningGroup.flow.js:71` |
| 6.2 Moves mark future weeks "Needs re-entry", past weeks keep | Covered | CAP-R11, CAP-R10 |
| 6.2 Group names come from the group record | Covered | `src/pages-v2/inventory/planningGroupDisplay.jsx:24`. Prototype-only display |
| 6.3 LTP is the only demand figure on all surfaces | Changed | CAP-R2. The heads-up reads a different series (Q5) |
| 6.3 Group LTP is a sum, each period spread by day | Covered | CAP-R2 |
| 6.3 Monthly raw-material LTP spread by day | Covered | CAP-R2 |
| 6.3 No LTP line reads 0 | Covered | CAP-R2 |
| 6.3 Old "PTI demand" column retired | Covered | No such column in the two pages |
| 6.4 State table, labels, colours | Covered | CAP-R3, CAP-R4 |
| 6.4 Exactly at allocated not flagged, exactly at BE amber | Covered | CAP-R3 |
| 6.4 A week above allocated and within BE needs the reason | Changed | The reason is needed whenever allocated is below LTP, red weeks included (CAP-R6) |
| 6.4 Planner acts on red: bring forward, split, cut | Changed | Code shows LTP − BE (CAP-R15) and links Move demand. Bring forward and cut are not found |
| 6.5 Additional capacity label and explanation | Covered | `src/pages-v2/BuyerCapacity.jsx:201` |
| 6.5 Confirm additional capacity, count drops | Covered | CAP-R4, CAP-F2.5 |
| 6.5 Confirmation is a field of a new submission | Covered | CAP-R4, CAP-R8 |
| 6.6 Reasons list and notes | Covered | CAP-R6, CAP-R7 |
| 6.6 Discontinued raises a PTI-only alert | Covered | Section 9. Pinned by `src/services/transitions/shortfallReasons.cap4.test.js:269` |
| 6.6 Retired or unknown reason refused, name shown | Covered | CAP-R6. Name at `src/pages-v2/BuyerCapacity.jsx:291` |
| 6.6 Reason filter with counts on Capacity and on the exception list | Covered | Capacity: `src/pages-v2/BuyerCapacity.jsx:476`. Exception list belongs to commitments |
| 6.7 Verb, atom, hook, required fields | Covered | CAP-R5 to CAP-R9 |
| 6.7 Codes `NO_WEEKS`, `WEEK_OUTSIDE_HORIZON`, `DUPLICATE_WEEK`, `MISSING_WEEK`, `INVALID_QUANTITY` | Changed | Code emits `NOWEEKS`, `WEEKOUTSIDEHORIZON`, `DUPLICATEWEEK`, `MISSINGWEEK`, `INVALIDQUANTITY` (Q1). `NOWEEKS` never fires through the verb (Q2) |
| 6.7 `BELOW_DEMAND_NEEDS_REASON`, `OTHER_REASON_NEEDS_NOTE` | Covered | CAP-R6, CAP-R7. The note code also fires for two more reasons |
| 6.7 Commitment gate `CAPACITY_NOT_CONFIRMED`, `ABOVE_BE_NEEDS_REASON` | Covered | CAP-R20 |
| 6.7 Gate note code `ABOVE_BE_NOTE_REQUIRED` | Changed | Code emits `OTHER_REASON_NEEDS_NOTE` (Q1) |
| 6.7 Drafts, acknowledgements, SDC-0, beyond horizon not gated | Covered | CAP-R20. Pinned by `src/services/data/mock/capacityBeforeLtp.bl133.test.js:286` |
| 6.8 Week grid, sticky column, sideways scroll, current week first, Tab and Enter | Covered | `src/pages-v2/BuyerCapacity.jsx:125`. Prototype-only layout. Current week and keys: UNVERIFIED |
| 6.8 Week column 112 px minimum | Covered | `src/components/ui-v2/WeekGrid.jsx:108`. Prototype-only |
| 6.8 Weekly or Monthly toggle, Thursday rule | Covered | CAP-R23 |
| 6.8 Monthly read only. Flows sum, levels last, lowest minimum, status, distinct | Changed | Capacity rows use only sum, status and distinct (`src/pages-v2/BuyerCapacity.jsx:147`) |
| 6.8 Exports keep one row per week | Not found | No capacity export exists at the pin |
| 6.9 Move demand: allocations, headroom, total within shortfall, warn only | Covered | Section 9. `src/services/transitions/capacityRules.js:492` and test `src/services/data/mock/moveDemandSplit.cap8.test.js:213` |
| 6.9 Blanket PO run-out, 2 weeks fallback, alert within 4 weeks | Covered | Section 9. `src/services/transitions/blanketPoRules.js:48` |
| 6.9 Production limit is the Allocated row, Provisional | Covered | `src/pages-v2/BuyerCapacity.jsx:161`, `src/services/transitions/drcBufferRules.js:123` |
| 6.9 PTI does not edit capacity | Covered | CAP-R9 |
| 6.10 Production limit equals allocated, SADR alternative | Covered | `src/services/transitions/drcBufferRules.js:84` |
| 6.10 ROP Order = c × d + safety | Changed | Code: cycle stock + safety + protection + strategic buffer (`src/services/transitions/osipRules.js:267`) |
| 6.10 Safety order 1.65 × √LT × SD of LTP | Changed | z 1.65, √ of lead-time weeks, SD of LTP over the next 13 weeks by default (`src/services/transitions/osipRules.js:85`) |
| 6.10 ROP Fisik demand leaves production capacity out | Changed | Code includes production capacity in the minimum (`src/services/transitions/osipRules.js:344`) |
| 6.10 Supplier ROP, ROP to principal | Changed | Code uses bottleneck lead time and principal-leg steps (`src/services/transitions/osipRopRules.js:344`) |
| 6.10 Max by koli or MOQ, version stamp, provisional label | Covered | Max `src/services/transitions/osipRules.js:428`, version `src/services/transitions/osipRules.js:39`. Label rule UNVERIFIED |
| 6.11 Server stores, LTP feed, SAP mapping, SADR, gate on server | Covered | Section 10 |

## 12. Open questions

- Q1: Refusal names. The code upper-cases the rule name, so `MISSINGWEEK` not `MISSING_WEEK`, and the gate note reads `OTHER_REASON_NEEDS_NOTE` not `ABOVE_BE_NOTE_REQUIRED` (`src/services/data/mock/MockCommandService.js:3682`). Which names does production keep? [question]
- Q2: `NOWEEKS` is unreachable through the verb. An empty list ends at `MISSING_FIELDS:weeks` first (run).
- Q3: REQ-E08-04 BR-11 (amended 2026-11-18) says carried-forward capacity counts as confirmed. The code never carries capacity (`src/pages-v2/SupplierWeekly.jsx:66`). [question]
- Q4: Two month rules. Monthly grid view uses the Thursday rule (`src/lib/weekMonths.js:47`). The heads-up uses the Monday rule (`src/services/transitions/capacityHeadsUpRules.js:83`). Week 2026-08-31 is September in one and August in the other (run).
- Q5: Two demand series. Weekly plans read `forecastQty` (`src/services/data/mock/inventoryReadModel.js:254`). The heads-up reads the chosen PEX-5 series (`src/services/data/mock/capacityHeadsUpReadModel.js:119`). BR-12 says one figure. Not shown by a run: UNVERIFIED.
- Q6: A heads-up month can read within while weeks in it are amber. For sup-005 pg-MG-02, October reads capacity 1,740, demand 1,600, within. Weeks 2026-10-12 and 2026-10-19 are amber (run).
- Q7: The Home task and banners count plans with status gap even when PTI accepted every gap week. The alert does not (CAP-R14, `src/pages-v2/home/buyerTodo.js:155`). By reading: UNVERIFIED.
- Q8: Supplier weekly page counts every plan not confirmed, `gap` included (`src/pages-v2/SupplierWeekly.jsx:384`). The weekly panel counts only notStarted and outdated (`src/pages-v2/inventory/WeeklyUpdatePanel.jsx:169`). Which figure is right? By reading: UNVERIFIED.
- Q9: The horizon uses the UTC date. On Monday 03:00 WIB the first week is the previous Monday (run). Which time zone does production use?
- Q10: A buyer-tenancy scope holding `admin` submitted weekly capacity for sup-007 and got done (run). `PERSONA_SYSTEM_ROLES.buyer` does not list `admin` (`src/services/transitions/businessRoles.js:859`). Intended?
- Q11: Submissions store no submitter. Only the audit event carries the actor. Does production need `submittedBy`?
- Q12: The reason rule (CAP-R6), monthly entry (CAP-R16) and the 70% line (CAP-R19) stay `[Proposed]` until the owner rules.
- Q13: A monthly capacity of 0 reads as no capacity (CAP-R18). The prototype cannot state "zero capacity" apart from "not stated". Intended?
- Q14: `useInventoryCommand` does not refresh the heads-up or decision reads (`src/services/query/commandHooks.js:3464`). Accept refreshes decisions only (`src/services/query/commandHooks.js:2011`). Which refresh rule does production use for these reads? [question]
- Q15: The Changed rows of handover 6.10 in section 11 show formulas that differ from code. Who settles them? [question]
