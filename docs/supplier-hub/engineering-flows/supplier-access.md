# Engineering flows: Supplier access to PTI stock (ACC)

Code pinned at `fa2e95f72bb5923c1bd62422816aa51b722cac35`. Requirement: REQ-E08-03. Page: `/buyer/supplier-access`. The area has no supplier page. Every `file:line` is at the pin.

## 1. Summary

The planner decides which suppliers see PTI own stock, and for which materials. The supplier does not approve. Every change goes to an access log. Reads for a supplier hide PTI stock unless an active access record covers the material.

- **Verbs:** `t_stockaccess_grant` (NoAccess to Granted), `t_stockaccess_change` (replace the material list), `t_stockaccess_remove` (Granted to NoAccess). One atom guards all three: `stockaccess:manage`.
- **Entities:** one access record per supplier in the inventory view (`active`, `materials`, `log`). The state is derived from `active`. The log only grows.
- **Formulas by rule ID:**
  - ACC-R3: which verb is legal from which state.
  - ACC-R4: the material list must name only materials the supplier supplies.
  - ACC-R5: an empty or absent list means every material the supplier supplies. A named list is stored as sorted, unique text.
  - ACC-R6: the log entry written by each verb.
  - ACC-R8: `canSeePtiStock`, the one visibility test.
  - ACC-R9 and ACC-R10: the two supplier reads that apply it, inventory and forecast commitments.
- **Seams:** the access record has no SAP object and no named production store. The supplier and material list, PTI stock figures, the actor and the clock are sample data or placeholders at the pin. See section 10.
- **Main open points:** an absent material list grants everything (Q1). The PO On Hold read gives a supplier PTI stock with no grant check (Q4). Consignment is not enforced (Q3).

## 2. Glossary

| Term | Meaning |
|---|---|
| PTI | The buyer company. Its planner uses `/buyer/supplier-access`. |
| SE | The software engineering team that rebuilds this area. |
| Planner | The PTI seat in the `planning` lane. It holds the atom `stockaccess:manage`. |
| Access record | The stored row for one supplier: `active`, `materials`, `log`. Called `StockAccessGrant` in code. |
| Inventory view | The suppliers that have at least one supplier and material assignment. Only these have an access record or a page row. |
| NoAccess, Granted | The two states of an access record. `NoAccess` is the start state. It is derived, not stored. |
| Scope all, scope chosen | Page choices. All sends an empty list. Chosen sends the ticked material codes. |
| Empty list | A material list with no entry. It means every material the supplier supplies, now and later. |
| Mask | The step at read time that sets `ptiSoh` and `ptiRop` to null and `ptiStockShared` to false. |
| PTI stock | PTI own stock on hand (`ptiSoh`) and reorder point (`ptiRop`) for a material. |
| Consignment | A material PTI holds under a consignment arrangement. The page marks it with a pill. |
| Next read | The first read after a change. The mask reads the store on every read, so a change shows there. |
| Access log | The append-only list of grant, change and remove entries on the access record. |
| Verb | A governed command with a `t_*` id. |
| Atom | The permission a verb requires, such as `stockaccess:manage`. |
| Seat, lane | A seat holds business roles. A lane is one bundle of atoms. |
| Dispatcher | The single command checker. It runs the checks in section 4 in code order. |
| Hook | A policy check the dispatcher runs by registered name, after the field check and before it applies the command. |
| Handoff notice | The page line shown in place of a control when the seat lacks the atom. It names the lane that holds it. |
| Hub clock | The simulated clock `sdcClock`. The production clock is a [question]. |
| UNATTRIBUTED | The placeholder actor `NO_PERSON_IN_SESSION`. No person is in the session. |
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

## 3. Actors and permissions

| Seat or lane | Tenancy | Atom | Verbs it may fire | Reads |
|---|---|---|---|---|
| Planner, `planning` lane | buyer | `stockaccess:manage` (`src/services/transitions/businessRoles.js:378`) | All three, for any supplier in the inventory view | Every supplier row and every log entry |
| Manager, `buyer_all` | buyer | by derivation (`src/services/transitions/businessRoles.js:679`) | Same as planner | Same as planner |
| IT, `admin` | catalogue role | by derivation (`src/services/transitions/businessRoles.js:712`) | Same as planner | Same as planner |
| Other PTI lanes (`procurement`, `receiving`, `finance`, `compliance`, `requisitioner`, `expeditor`) | buyer | none | none. The page shows a handoff notice that names `planning` | Same reads. The page loads |
| Supplier seat (`supplier` anchor, `commercial`, `fulfilment`, `back_office`) | supplier | none | none. Its own id gives `ROLE_NOT_PERMITTED`. Another id gives `SCOPE_DENIED` | Its own access record and log. PTI stock only through ACC-R8 |
| Automation grant | none | none | none. No cascade targets this flow | none |

A custom role resolves through `atomsForSeat` (`src/services/transitions/customRoles.js:455`), so it can add the atom. The page asks `availabilityOfAtom` (`src/services/transitions/handoff.js:70`).

I ran the atom holders. With the supersets included they are `planning`, `buyer_all` and `admin`. Without them only `planning` holds it (run). The test pins the lane-only list.

## 4. System flowchart

```mermaid
flowchart LR
  subgraph PTI["PTI lane: planner on /buyer/supplier-access"]
    pA["Planner seat, planning lane, atom stockaccess:manage"]
    pP["BuyerSupplierAccess.jsx: supplier table, access panel, access log"]
  end
  subgraph SUP["Supplier lane: no page of its own, effect shows on /supplier/inventory"]
    sA["Supplier seat with its own supplier id, no access atom"]
    sP["SupplierInventory.jsx and SupplierForecastCommitments, read only"]
  end
  subgraph HK["Query hooks"]
    hR["useStockAccess, useInventory, useForecastCommitments"]
    hW["useInventoryCommand, verbs grantAccess and removeAccess"]
  end
  subgraph CTX["DataServiceContext"]
    dsR["svc.procurement getStockAccess, getInventory, getForecastCommitments"]
    dsW["svc.commands.dispatch"]
  end
  subgraph VB["Verbs"]
    v1["t_stockaccess_grant"]
    v2["t_stockaccess_change"]
    v3["t_stockaccess_remove"]
  end
  subgraph DP["Dispatcher checks in the order the code runs them"]
    c1["1 transition and entity target exist"] --> c2["2 entity id present"] --> c3["3 scope: owner is the supplier, else SCOPE_DENIED or NOT_FOUND thrown"] --> c4["4 role atom in seat roles"] --> c5["5 replay check, only with an idempotency key"] --> c6["6 expectedState, only when sent"] --> c7["7 from-state legality"] --> c8["8 required fields, none here"] --> c9["9 policy hook, grant and change only"]
  end
  rf(["Refused, nothing stored: UNKNOWN_TRANSITION, UNKNOWN_ENTITY, MISSING_ENTITY_ID, ROLE_NOT_PERMITTED, STALE_STATE, ILLEGAL_TRANSITION, POLICY_REJECTED"])
  subgraph ST["Stored result"]
    s1["stockAccessStore: access record with materials and append-only log"]
    s2["TransitionEvent for every returned result, refusals included"]
  end
  rd["Masked reads: ptiSoh, ptiRop, ptiStockShared"]
  pA --> pP
  sA --> sP
  pP -->|"reads"| hR
  sP -->|"reads"| hR
  pP -->|"grant, change, remove"| hW
  hR --> dsR
  hW --> dsW
  dsW -->|"t_stockaccess_grant"| v1
  dsW -->|"t_stockaccess_change"| v2
  dsW -->|"t_stockaccess_remove"| v3
  v1 --> c1
  v2 --> c1
  v3 --> c1
  c1 -->|"refused"| rf
  c4 -->|"refused"| rf
  c7 -->|"refused"| rf
  c9 -->|"refused"| rf
  c9 -->|"done"| s1
  c9 -->|"done"| s2
  s1 --> rd
  rd --> dsR
```

No flow file marks a SAP boundary, so every verb resolves `done` at once. No cascade targets this flow. The refusal list is `src/services/transitions/refusals.js:61`. `SCOPE_DENIED` and `NOT_FOUND` are thrown before any returned refusal. A refusal raised by a hook reaches the caller wrapped as `POLICY_REJECTED:<hook>:<reason>`.

## 5. Flows

### 5.1 Planner reads supplier access (no verb)

```mermaid
flowchart TD
  a1["ACC-F1.1 · Planner opens the page, access and inventory reads start"]
  a2{"ACC-F1.2 · Both reads ready?"}
  a3(["ACC-F1.3 · Loading or error state, retry offered"])
  a4["ACC-F1.4 · One row per supplier with a status pill"]
  a5["ACC-F1.5 · Materials supplied column with consignment pills"]
  a6{"ACC-F1.6 · Seat holds stockaccess:manage?"}
  a7["ACC-F1.7 · Grant access or Change access button"]
  a8["ACC-F1.8 · Handoff notice naming the owning lane"]
  a9["ACC-F1.9 · Access log, newest first"]
  a1 --> a2
  a2 -->|"no"| a3
  a2 -->|"yes"| a4 --> a5 --> a6
  a6 -->|"yes"| a7
  a6 -->|"no"| a8
  a7 --> a9
  a8 --> a9
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| ACC-F1.1 | `useStockAccess` and `useInventory` call the PTI reads. PTI scope reads every row. | rows = every supplier in the inventory view, its stored record or a default `{active false, materials [], log []}`. Sorted by supplier name | none | ACC-R13 |
| ACC-F1.2 | The page waits for both reads. An error shows a retry that reloads both. | none | none | none |
| ACC-F1.3 | Loading state or error state. No table. | none | none | none |
| ACC-F1.4 | The pill reads the record. | `active` false gives "No access". `active` and empty list gives "All materials". Otherwise "Materials: N", N = list length | none | ACC-R13 |
| ACC-F1.5 | Lists the inventory positions of that supplier. A pill marks a position with `consignment` true. | materials supplied = positions where `supplierId` equals the row | none | ACC-R13 |
| ACC-F1.6 | The page asks `useVerbAvailability('stockaccess:manage')`. | held, withheld with owner lanes, or unowned | none | ACC-R11 |
| ACC-F1.7 | A seat with the atom sees "Grant access" (outline) on a row with `active` false, else "Change access" (secondary). | button = `active` ? change : grant | none | ACC-R11 |
| ACC-F1.8 | A seat without the atom sees the handoff notice in each row. The panel cannot open. | owners = lanes that hold the atom | none | ACC-R11 |
| ACC-F1.9 | Every entry of every record, with supplier name, change, materials, time and person. | sorted by `at`, newest first. Empty list shows "All materials". No actor name shows the unattributed text | none | ACC-R6, ACC-R7 |

### 5.2 Planner grants or changes access (`t_stockaccess_grant`, `t_stockaccess_change`)

```mermaid
flowchart TD
  b1["ACC-F2.1 · Planner opens the panel for a supplier"]
  b2["ACC-F2.2 · Planner picks all materials or ticks chosen materials"]
  b3{"ACC-F2.3 · Save enabled?"}
  b4["ACC-F2.4 · Save disabled"]
  b5["ACC-F2.5 · Planner presses Save, page picks the verb"]
  b6{"ACC-F2.6 · Scope and role pass?"}
  b7(["ACC-F2.7 · SCOPE_DENIED or NOT_FOUND thrown, ROLE_NOT_PERMITTED returned"])
  b8{"ACC-F2.8 · Replay, stale state and from-state pass?"}
  b9(["ACC-F2.9 · STALE_STATE or ILLEGAL_TRANSITION"])
  b10{"ACC-F2.10 · Hook stock_access_scope_valid passes?"}
  b11(["ACC-F2.11 · POLICY_REJECTED with NOT_SUPPLIED or list error"])
  b12["ACC-F2.12 · Access record replaced, log entry appended"]
  b13["ACC-F2.13 · Result done, success toast, panel closes"]
  b14["ACC-F2.14 · Reads reload, the supplier sees the change on its next read"]
  b1 --> b2 --> b3
  b3 -->|"no"| b4
  b3 -->|"yes"| b5
  b5 -->|"t_stockaccess_grant or t_stockaccess_change"| b6
  b6 -->|"no"| b7
  b6 -->|"yes"| b8
  b8 -->|"no"| b9
  b8 -->|"yes"| b10
  b10 -->|"no"| b11
  b10 -->|"yes"| b12 --> b13 --> b14
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| ACC-F2.1 | `open(g)` copies the row into panel state. | scope = all when `active` and list empty, else chosen. Ticked = copy of the list when `active`, else none | none | ACC-R5, ACC-R12 |
| ACC-F2.2 | Radio for scope. Checkboxes list the supplier materials from the inventory read, with consignment pills. | none | none | ACC-R5 |
| ACC-F2.3 | Save is disabled while a command runs, or when scope is chosen and no box is ticked. | disabled = pending or (chosen and ticked count is 0) | none | ACC-R12 |
| ACC-F2.4 | The button stays grey. The planner can still choose Remove (flow 5.3). | none | none | ACC-R12 |
| ACC-F2.5 | The page builds the command. It sends no `expectedState` and no idempotency key. | verb = change when the last read shows `active`, else grant. `materials` = `[]` for all, else the ticked codes | none | ACC-R12 |
| ACC-F2.6 | Check 3 reads state and owner of the supplier id. A supplier seat needs owner = its own id. A buyer needs a known supplier. Check 4 needs the atom. | owner = the id when the supplier is in the inventory view, else null | `SCOPE_DENIED` (thrown), `NOT_FOUND` (thrown), `ROLE_NOT_PERMITTED:stockaccess:manage` | ACC-R1, ACC-R2 |
| ACC-F2.7 | The command ends. Nothing is stored. A returned refusal is also emitted as an event. The page shows a warning toast. A thrown error shows an error toast | none | as ACC-F2.6 | ACC-R2, ACC-R15 |
| ACC-F2.8 | Replay returns the prior result when the key was seen. Stale state compares `expectedState` with the current state. Then legality. | grant needs `NoAccess`. Change needs `Granted`. Required fields: none | `STALE_STATE:<expected>-><current>`, `ILLEGAL_TRANSITION:<current>-><to>` | ACC-R3, ACC-R16 |
| ACC-F2.9 | The command ends. Nothing is stored. | none | as ACC-F2.8 | ACC-R3, ACC-R12 |
| ACC-F2.10 | The hook reads the supplier record from the inventory view and checks the list. | supplier absent: refuse. `materials` present and not a list: refuse. named = list as text, or `[]` when absent. stray = first named code not in the supplier list. Stray refuses | none | ACC-R4, ACC-R5 |
| ACC-F2.11 | The page shows the NOT_SUPPLIED text for a stray code. | none | `POLICY_REJECTED:stock_access_scope_valid:NOT_SUPPLIED: <code> is not a material this supplier supplies`, or `...:materials must be a list (empty for every material)` | ACC-R4 |
| ACC-F2.12 | `applyTransition` writes one new record. | `active` = true. `materials` = unique text codes, sorted, or `[]`. Entry action = `change` when the record was already active, else `grant`. Entry `materials` = the new list. `at` = hub clock. `actor` = session actor or the placeholder | none | ACC-R5, ACC-R6, ACC-R7 |
| ACC-F2.13 | One event is emitted. The result carries the correlation id. | none | none | ACC-R6 |
| ACC-F2.14 | Inventory, access, capacity plan and alert reads reload. The mask reads the store on every read. | none | none | ACC-R9 |

### 5.3 Planner removes access (`t_stockaccess_remove`)

```mermaid
flowchart TD
  c1["ACC-F3.1 · Planner opens the panel of a supplier with access"]
  c2["ACC-F3.2 · Planner presses Remove access"]
  c3{"ACC-F3.3 · Scope and role pass?"}
  c4(["ACC-F3.4 · SCOPE_DENIED or NOT_FOUND thrown, ROLE_NOT_PERMITTED returned"])
  c5{"ACC-F3.5 · From-state is Granted?"}
  c6(["ACC-F3.6 · ILLEGAL_TRANSITION"])
  c7["ACC-F3.7 · Access record set inactive, log entry appended"]
  c8["ACC-F3.8 · Result done, success toast, panel closes, reads reload"]
  c1 --> c2
  c2 -->|"t_stockaccess_remove"| c3
  c3 -->|"no"| c4
  c3 -->|"yes"| c5
  c5 -->|"no"| c6
  c5 -->|"yes"| c7 --> c8
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| ACC-F3.1 | The Remove button shows only when the row is active. | shown = `active` | none | ACC-R12 |
| ACC-F3.2 | The page sends the verb with an empty payload and no `expectedState`. | none | none | ACC-R12 |
| ACC-F3.3 | Same checks as ACC-F2.6. | as ACC-F2.6 | `SCOPE_DENIED` (thrown), `NOT_FOUND` (thrown), `ROLE_NOT_PERMITTED:stockaccess:manage` | ACC-R1, ACC-R2 |
| ACC-F3.4 | Nothing is stored. | none | as ACC-F3.3 | ACC-R2 |
| ACC-F3.5 | Legality. The verb has no required field and no hook. | needs `Granted` | `ILLEGAL_TRANSITION:NoAccess->NoAccess` | ACC-R3 |
| ACC-F3.6 | Nothing is stored. | none | as ACC-F3.5 | ACC-R3 |
| ACC-F3.7 | The record stays. It is never deleted. | `active` = false. `materials` = `[]`. Entry action = `remove`. Entry `materials` = the list held before the remove. `at` and `actor` as ACC-F2.12 | none | ACC-R6, ACC-R7 |
| ACC-F3.8 | One event is emitted. The mask denies the supplier on its next read. | none | none | ACC-R9 |

### 5.4 Supplier reads PTI stock (no verb)

```mermaid
flowchart TD
  d1["ACC-F4.1 · Supplier opens /supplier/inventory, inventory and access reads start"]
  d2["ACC-F4.2 · Service keeps only the supplier own rows"]
  d3["ACC-F4.3 · Service reads the access record of this supplier now"]
  d4{"ACC-F4.4 · Access active and covers the material?"}
  d5["ACC-F4.5 · Row keeps ptiSoh, ptiRop and ptiStockShared true"]
  d6["ACC-F4.6 · Row has ptiSoh null, ptiRop null, ptiStockShared false"]
  d7["ACC-F4.7 · Page shows PTI columns, a sharing note or a stopped-sharing line"]
  d8["ACC-F4.8 · Forecast commitments read applies the same test per line"]
  d1 --> d2 --> d3 --> d4
  d4 -->|"yes"| d5
  d4 -->|"no"| d6
  d5 --> d7
  d6 --> d7
  d3 --> d8
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| ACC-F4.1 | `useInventory` and `useStockAccess` run under a supplier scope. | none | none | ACC-R9 |
| ACC-F4.2 | The service keeps rows with the supplier id of the scope. A scope with no supplier id gets no rows. | rows = positions where `supplierId` equals the scope supplier | none | ACC-R9 |
| ACC-F4.3 | `grantFor(supplierId)` reads the store on every read. No cache holds the grant in the service. | grant = stored record or undefined | none | ACC-R9 |
| ACC-F4.4 | `canSeePtiStock(grant, materialCode)`. | false when grant is absent or `active` is false. Else true when the list is empty or holds the code | none | ACC-R8 |
| ACC-F4.5 | The row passes unchanged. PTI figures come from the PTI stock source. | none | none | ACC-R9 |
| ACC-F4.6 | The row is copied with the three fields set. | `ptiSoh` = null, `ptiRop` = null, `ptiStockShared` = false | none | ACC-R9 |
| ACC-F4.7 | PTI columns show only when any row has `ptiStockShared` true. A note names how many materials are shared. After a full remove a line gives the date. | stopped line shows when `active` is false and the last log entry is `remove` | none | ACC-R14 |
| ACC-F4.8 | `getForecastCommitments` masks each supplier line. A buyer scope is not masked. | line keeps `ptiSoh` when `canSeePtiStock`, else `ptiSoh` null and `ptiStockShared` false | none | ACC-R10 |

## 6. State diagrams

One lifecycle machine: `stockAccess` in `src/services/transitions/flows/stockAccess.flow.js:24`. No state is terminal.

```mermaid
stateDiagram-v2
  [*] --> NoAccess : start state of every supplier in the inventory view
  NoAccess --> Granted : t_stockaccess_grant, guard atom stockaccess:manage and hook stock_access_scope_valid
  Granted --> Granted : t_stockaccess_change, guard atom stockaccess:manage and hook stock_access_scope_valid, state preserving
  Granted --> NoAccess : t_stockaccess_remove, guard atom stockaccess:manage, no hook
```

The state is read, not stored. `readState` returns null for a supplier outside the inventory view, `Granted` when the record is active, else `NoAccess` (`src/services/data/mock/MockCommandService.js:3570`). The change verb does not move the state, so it is neither an entry nor an exit.

## 7. Rule index

| Rule | Rule in plain words | Class | Source | Production source | File:line | Pinning test | Given / When / Then |
|---|---|---|---|---|---|---|---|
| ACC-R1 | A seat may grant, change or remove access only when its roles resolve to the atom `stockaccess:manage`. The `planning` lane holds it. `buyer_all` and `admin` hold it by derivation. | Required | [MN-INV-12] | Seat roles from the identity provider, C10 [question] | `src/services/transitions/businessRoles.js:378` | `src/services/data/mock/inventoryCommand.test.js:71` | Given seat roles `finance`, when `t_stockaccess_grant` on sup-002 with an empty list, then `ROLE_NOT_PERMITTED:stockaccess:manage`. Atom holders: planning, buyer_all, admin (run). The lane-only list is planning (test). |
| ACC-R2 | The dispatcher checks scope before role. A supplier may name only its own id, else `SCOPE_DENIED` is thrown. A buyer naming an unknown supplier gets `NOT_FOUND`, thrown. A supplier naming its own id fails on role. | Required | [Code] | Server tenancy check, C12 section 2.4 [question] | `src/services/transitions/dispatcher/createDispatcher.js:340` and `src/services/transitions/dispatcher/createDispatcher.js:386` | `src/services/data/mock/inventoryCommand.test.js:537` | Given sup-002 acting on sup-007, then `SCOPE_DENIED` thrown. Given sup-002 on sup-002, then `ROLE_NOT_PERMITTED:stockaccess:manage` (test). Given a buyer on sup-999, then `NOT_FOUND` thrown. Given a supplier on sup-999, then `SCOPE_DENIED` thrown (run). |
| ACC-R3 | Grant needs `NoAccess`. Change and remove need `Granted`. Any other state gives `ILLEGAL_TRANSITION` with detail `<current>-><to>`. The detail shows the transition target, also for change. | Required | [MN-INV-12] | none, hub rule | `src/services/transitions/flows/stockAccess.flow.js:30` and `src/services/transitions/dispatcher/createDispatcher.js:496` | `src/services/data/mock/inventoryCommand.test.js:537` | Given sup-007 with the seed grant, when grant, then `ILLEGAL_TRANSITION:Granted->Granted`. Given sup-002 with none, when remove, then `ILLEGAL_TRANSITION:NoAccess->NoAccess`. When change, then `ILLEGAL_TRANSITION:NoAccess->Granted` (run). |
| ACC-R4 | The hook refuses a list that is present and not a list. It refuses the first named code that the supplier does not supply. Codes compare as text. | Required | [MN-INV-09] | Supplier and material list from generated POs, owner direction 2026-12-03 (INV Q20) | `src/services/data/mock/MockCommandService.js:3609` | `src/services/data/mock/inventoryCommand.test.js:537` | Given sup-002 supplying RM-EMUL-3310, RM-EMUL-9410, RM-STEAR-7300, when materials is `PK-PETB-8801`, then `POLICY_REJECTED:stock_access_scope_valid:NOT_SUPPLIED: PK-PETB-8801 is not a material this supplier supplies` (test). The string `RM-STEAR-7300` gives `...materials must be a list (empty for every material)`. The list `[7300]` gives `NOT_SUPPLIED: 7300` (run). |
| ACC-R5 | An empty or absent list means every material the supplier supplies at read time. A named list is stored as unique text codes, sorted. A change replaces the whole list. | Required | [Code] | Hub store [question] | `src/services/data/mock/MockCommandService.js:3586` and `src/services/transitions/inventoryRules.js:641` | `src/services/transitions/inventoryRules.test.js:351` | Given sup-002 and the list `RM-STEAR-7300` twice, then the stored list is `RM-STEAR-7300` once. Given a grant with no `materials` key, then the stored list is empty and all three materials are shared (run). Given a change to `[]`, then every row is shared (test `src/services/data/mock/inventoryCommand.test.js:500`). |
| ACC-R6 | Each verb appends one log entry: `grant`, `change` or `remove`, with the list, the time and the actor. Remove logs the list held before. The record is never deleted. | Required | [Proposed] | Append-only ledger and `TransitionEvent`, C3 [question] | `src/services/data/mock/MockCommandService.js:3598` | `src/services/data/mock/inventoryCommand.test.js:500` | Given sup-002: grant `RM-STEAR-7300`, change to the same list, change to `[]`, remove. Then the entries are grant `RM-STEAR-7300`, change `RM-STEAR-7300`, change `[]`, remove `[]` (run). The test asserts the order grant, change, remove. |
| ACC-R7 | The log actor is the session actor, else the placeholder `UNATTRIBUTED: NO_PERSON_IN_SESSION`. | Prototype-only | [Code] | Identity provider, C10 section 6.2 [question] | `src/services/data/mock/MockCommandService.js:3601` | `src/services/data/mock/inventoryCommand.test.js:500` | Given a scope with actor `Planner A`, when remove on sup-007, then the entry actor is RESOLVED `Planner A` (run). With no actor, every entry is UNATTRIBUTED (test). |
| ACC-R8 | PTI stock is visible for a material only when an access record exists, `active` is true, and the list is empty or holds the code. | Required | [MN-INV-08] | Access list, hub store [question] | `src/services/transitions/inventoryRules.js:639` | `src/services/transitions/inventoryRules.test.js:351` | Given no record, or `active` false, or list `PK-PETB-8802` and code `PK-PETB-8801`, then false. Given list `PK-PETB-8801`, then true. Given an empty list and any code, then true (test). |
| ACC-R9 | A supplier inventory read keeps only its own rows and masks PTI stock per row by ACC-R8. The service reads the store on every read, so a change applies on the next read. | Required | [MN-INV-08], [Proposed] | PTI stock from SAP, MMI015 named only in the handover [question] | `src/services/data/mock/MockProcurementService.js:517` and `src/services/transitions/inventoryRules.js:650` | `src/services/data/mock/inventoryCommand.test.js:476` | Given sup-002 with no record, then every row has `ptiSoh` null. After grant of `RM-STEAR-7300`, that row has `ptiSoh` 900 and `ptiStockShared` true, the others null. After remove, none is shared (run). The seed shares PK-PETB-8801 and PK-PETB-8802 to sup-007 (test `src/services/data/mock/inventoryCommand.test.js:487`). |
| ACC-R10 | A supplier forecast commitments read masks `ptiSoh` and `ptiStockShared` per line by ACC-R8. A buyer read is not masked. | Required | [Owner] | Same as ACC-R9 [question] | `src/services/data/mock/MockProcurementService.js:793` | `src/services/data/mock/forecastLtpSoh.bl284.test.js:173` | Given sup-002 granted `RM-EMUL-9410`, then the line has `ptiStockShared` true and `ptiSoh` 1,286, the test comment gives 1,000 of 1,400 times 1,800. After revoke, `ptiSoh` is null and `ptiStockShared` false (test). |
| ACC-R11 | The page shows the Grant, Change and Remove controls only to a seat that holds the atom. Other seats see a handoff notice. | Required | [Code] | Seat roles, C10 [question] | `src/pages-v2/BuyerSupplierAccess.jsx:119` and `src/pages-v2/BuyerSupplierAccess.jsx:178` | `src/pages-v2/InventoryCapacity.test.jsx:631` | Given seat roles `finance`, then the page shows `handoff-stock-access` in the rows and no Grant button (test). The owner lane shown is `planning` (run). |
| ACC-R12 | The page sends change when the last read shows the record active, else grant. It sends no `expectedState`. Save is disabled while pending or with scope chosen and no code ticked. | Prototype-only | [Code] | none, UI rule | `src/services/query/commandHooks.js:3506` and `src/pages-v2/BuyerSupplierAccess.jsx:252` | `src/pages-v2/InventoryCapacity.test.jsx:592` | Given sup-007 already granted (seed) while a page still shows it inactive, when Save sends grant, then `ILLEGAL_TRANSITION:Granted->Granted`. With `expectedState` `Granted` on a `NoAccess` record, then `STALE_STATE:Granted->NoAccess` (run). The test covers the grant path only. |
| ACC-R13 | The row status pill reads: No access, All materials, or Materials with the list length. | Required | [Code] | none, display | `src/pages-v2/BuyerSupplierAccess.jsx:148` | `src/pages-v2/InventoryCapacity.test.jsx:592` | Given the seed record of sup-007, then the row reads "Materials: 2" (test). The texts "All materials" and "No access" are in `src/lib/i18n/inventoryCapacity.js:383` and `src/lib/i18n/inventoryCapacity.js:385`. No test asserts them. UNVERIFIED. |
| ACC-R14 | After a full remove, the supplier Stock page says PTI stopped sharing on the log date. It shows when `active` is false and the last entry is `remove`. A re-grant, or a supplier with no access history, shows nothing. | Required | [Owner] | Access log read, hub store [question] | `src/pages-v2/SupplierInventory.jsx:254` | `src/pages-v2/SupplierInventory.test.jsx:144` | Given remove on sup-007 at 2026-08-31, then the page reads "PTI stopped sharing its stock with you on 31 Aug 2026." (test). It is hidden while access exists, after a re-grant, and for a supplier with no record (tests at lines 151, 157, 163). |
| ACC-R15 | A planner refusal shows as a toast. A returned `NOT_SUPPLIED` shows the text "Access can only cover materials this supplier supplies." A thrown `SCOPE_DENIED` shows "This material is not assigned to the supplier." Other refusals use the shared refusal text or a generic line. | Prototype-only | [Code] | none, UI text | `src/pages-v2/inventory/inventoryDisplay.jsx:386` and `src/pages-v2/inventory/inventoryDisplay.jsx:438` | none found | The mapping is not exported and I did not run it. The texts are in `src/lib/i18n/inventoryCapacity.js:371` and `src/lib/i18n/inventoryCapacity.js:375`. UNVERIFIED. |
| ACC-R16 | A command that repeats an idempotency key returns the first result and stores nothing more. The page sends no key. | Required | [Code] | Ingress replay ledger, C12 section 4 [question] | `src/services/transitions/dispatcher/createDispatcher.js:416` | `src/services/transitions/idempotencyKey.test.js:69` | Given two grants of sup-002 with key `k1`, then both return `done` and the log holds one entry (run). The test proves the same rule on another verb. |

Not detailed: panel layout and radio labels, table and log layout, sort of rows by supplier name. Also not detailed: the "as of" date line, the sample-data badge, term tips, process-flow purpose texts, English and Indonesian strings, cache invalidation after a command, the toast titles.

## 8. Data contract

| Entity | Field | Type | Who writes |
|---|---|---|---|
| Access record (`StockAccessGrant`) | `supplierId` | string | Dispatcher `entityId`. The record is created at the first grant |
| Access record | `supplierName` | string | Store at the first write, from the supplier master. Reads show it for a supplier with no record |
| Access record | `active` | boolean | Grant and change set true. Remove sets false |
| Access record | `materials` | list of text codes. Empty means every material | Payload of grant or change, unique and sorted. Remove sets `[]` |
| Access record | `log` | list of log entries, append-only | `applyTransition` on every verb |
| Log entry (`StockAccessLogEntry`) | `action` | `grant`, `change` or `remove` | `applyTransition` |
| Log entry | `materials` | list of text codes | New list, or the list held before a remove |
| Log entry | `at` | ISO datetime | Hub clock |
| Log entry | `actor` | `RESOLVED` with person, or `UNATTRIBUTED` with reason | Session scope, else placeholder |
| Command input | `transitionId`, `entity` (`stockAccess`), `entityId` | string | Page through `useInventoryCommand` |
| Command input | `payload.materials` | list of strings | Page. Absent is accepted (Q1) |
| Command input | `expectedState`, `idempotencyKey` | string, optional | Caller. The page sends neither |
| Command result | `status`, `reason`, `correlationId`, `entityId` | `done` or `failed`, string, string, string | Dispatcher |
| Event (`TransitionEvent`) | `event`, `actor`, `correlationId`, `outcome`, `reason`, `ts`, `attribution` | per C3 | Dispatcher, one per returned result |
| Read input (not written) | supplier and material assignment | supplierId, materialCode | Fixture `SUPPLY_ASSIGNMENTS` plus declared pairs |
| Read input (not written) | `consignment` on a position | boolean | PTI stock fixture. Shown as a pill only |
| Masked output | `ptiSoh`, `ptiRop` | number or null | Mask. Null when ACC-R8 is false |
| Masked output | `ptiStockShared` | boolean | Mask. False when ACC-R8 is false |

Types are in `src/services/data/types.js:830` and `src/services/data/types.js:843`. The store is `src/services/data/mock/stores/inventoryHubStores.js:31`. It replaces a whole record on `put`.

## 9. Linked rules

| Neighbour page or area | Rule this area reads or feeds | Owner area and rule ID | Where in code |
|---|---|---|---|
| `/supplier/inventory` Stock page | PTI columns show only when a row has `ptiStockShared` true. A note names how many materials are shared | ACC-R9 gives the masked value. INV has no rule for the columns | `src/pages-v2/SupplierInventory.jsx:248` |
| `/supplier/inventory` sync panel | "Refresh PTI stock" is offered only with an active grant. It re-reads the masked inventory. No verb runs (REQ-E08-02 BR-11) | ACC-R8 decides the grant. INV has no rule for the button | `src/pages-v2/inventory/SupplierSyncPanel.jsx:51` |
| Supplier stock sync verbs (`t_stocksync_run`, `t_stocksync_pull`) | They never read the access record. A pull does not fetch PTI stock | INV-R13 and INV-R14 | `src/services/data/mock/MockCommandService.js:3500` |
| Supplier and material assignments | The inventory view and the NOT_SUPPLIED check read the same pairs | INV-R2 and TRN-R1 test a wider set than ACC-R4 (Q11) | `src/services/data/mock/inventoryReadModel.js:358` |
| Foresight commitments (supplier) | The week hover shows LTP, PTI stock on hand and the gap only for a covered material (PEX-3 BR-02, BL-284) | Forecast area, no ACC rule. The mask is ACC-R10 | `src/pages-v2/SupplierForecastCommitments/components/gridCells.jsx:33` |
| PO On Hold read | `getPoOnHold` gives a supplier scope rows that carry `sohPti`. No grant check applies (Q4) | PO On Hold, PEX-7 | `src/services/data/mock/poOnHoldReadModel.js:328` |
| Roles and handoff | The atom, its holders and the owner line in the notice | Roles, C10 | `src/services/transitions/handoff.js:70` |
| Alerts (`/buyer/alerts`) | No rule in this area changes an alert. The access verbs emit no cascade | ALR, none | `src/services/transitions/looseEndCensus.js:424` |

## 10. Integration seams

| Item | Real at the pin | Sample data or placeholder | Production source |
|---|---|---|---|
| `t_stockaccess_grant`, `t_stockaccess_change`, `t_stockaccess_remove` | State machine, role check, scope check, hook, log shape. No SAP boundary | In-memory `stockAccessStore`. Seed record for sup-007 (`src/services/data/mock/fixtures/inventoryHub.js:246`). Lost on reload | Hub database. The PRD names `PUT /api/v1/suppliers/{supplierId}/pti-stock-access`, not built (`docs/supplier-hub/SUPPLIER-HUB-PRD.md:661`) [question] |
| `StockAccessGrant.supplierId`, `materials` | Validation against the assignment list | Fixture `SUPPLY_ASSIGNMENTS` and declared pairs | Supplier and material list. Owner direction 2026-12-03: it comes from generated POs (INV Q20). The handover named EORD and EINA as earlier candidates |
| `StockAccessGrant.log[].actor` | Shape `ActorAttribution` | `UNATTRIBUTED: NO_PERSON_IN_SESSION` (`docs/contracts/C10-identity.md:536`) | OIDC identity provider, C5 `docs/contracts/C5-seams.md:109` [question] |
| `StockAccessGrant.log[].at`, `StockAccessGrant.active` | Order of entries | Hub clock `sdcClock` | Server time. The time zone is a [question] |
| `InventoryPosition.ptiSoh`, `ptiRop` | The mask. The null rule is real | PTI stock fixture. `consignment` flag is a fixture field | PTI stock from SAP. The handover names MMI015 and notes the consignment flag is missing. No decision file confirms [question] |
| `ForecastCommitmentLine.ptiSoh` | The mask | Share of PTI stock per week from sample data | Forecast publication, C8, plus PTI stock [question] |
| Tenancy and roles | Scope check and atom check order | Persona seeds in `SEEDED_SEAT_ROLES` | Seat roles from the identity provider, C10 [question] |
| Command spine | Check order, replay, `expectedState`, event per result | In-memory audit sink | C1 flow table (`docs/contracts/C1-methods.md:154`), C3, C12 section 4 (`docs/contracts/C12-backend-spec.md:143`) |

This area does not meet RFx or the award score. No rule here reads or writes either.

## 11. Coverage against the handover

Handover section 8.1, plus the lines of sections 3, 9 and Annexes that name access.

| Handover rule | Status | Rule ID or difference |
|---|---|---|
| Purpose: selected suppliers see PTI stock, access is selective | Covered | ACC-R8 |
| Two states per supplier, `entityId` is the supplier id, `NoAccess` is the default | Covered | ACC-R3, section 6 |
| Removal takes effect on the next read, because the inventory read consults the store every time | Covered | ACC-R9. The forecast commitments read does the same (ACC-R10) |
| `t_stockaccess_grant`, NoAccess to Granted, atom `stockaccess:manage`, scope hook validates | Covered | ACC-R1, ACC-R3, ACC-R4 |
| `t_stockaccess_change`, Granted to Granted, state-preserving, replaces the list | Covered | ACC-R3, ACC-R5 |
| `t_stockaccess_remove`, Granted to NoAccess, logged, next read denies | Covered | ACC-R3, ACC-R6, ACC-R9 |
| The supplier must exist in the inventory view | Changed | The hook branch cannot run. The scope check stops first: buyer gets `NOT_FOUND`, supplier gets `SCOPE_DENIED` (ACC-R2, Q2) |
| `materials` must be a list. An empty list means every material | Changed | An absent `materials` is also accepted and means every material (ACC-R5, Q1) |
| Every named material must be one the supplier supplies, else `NOT_SUPPLIED: <code>` | Covered | ACC-R4. The wire value is wrapped: `POLICY_REJECTED:stock_access_scope_valid:NOT_SUPPLIED: <code> is not a material this supplier supplies` |
| A second grant while granted is an illegal transition | Covered | ACC-R3. The page sends change instead (ACC-R12) |
| Removal without access is an illegal transition | Covered | ACC-R3 |
| A supplier cannot grant itself | Changed | A supplier naming its own id fails on role, `ROLE_NOT_PERMITTED:stockaccess:manage`. Only another supplier id gives `SCOPE_DENIED` (ACC-R2) |
| Every grant, change and removal appends to the log with user and time (BR-06) | Covered | ACC-R6, ACC-R7. The user is the placeholder |
| A supplier without an active grant never receives PTI stock anywhere in the hub (AC-01) | Changed | Verified on the inventory and forecast commitments reads (ACC-R9, ACC-R10). `getPoOnHold` returns `sohPti` with no grant check (Q4) |
| With a grant the supplier sees PTI stock for the granted materials only | Covered | ACC-R8, ACC-R9 |
| The supplier API sync retrieves only granted materials (BR-11) | Changed | No sync verb reads PTI stock or the access record. "Refresh PTI stock" re-reads the masked inventory and is offered only with a grant (section 9) |
| Access removed while the supplier is viewing disappears on the next page load | Covered | ACC-R9. The mask applies at the next read. No push to an open page |
| Section 3: `stockaccess:manage` is held by PTI `planning` | Changed | Also held by `buyer_all` and `admin` by derivation, and by a custom role that adds it (section 3, Q9) |
| Section 3: a supplier reaches a verb only on a record its own id owns, refused at scope in `dispatcher.js` | Changed | The file is `src/services/transitions/dispatcher/createDispatcher.js`. `dispatcher/index.js` only re-exports it (ACC-R2) |
| Section 3: PTI stock is readable by a supplier only through an active grant, for the materials it names | Covered | ACC-R8 |
| Handover sections 9 and 12: the access log is append-only and carries the actor | Covered | ACC-R6, ACC-R7 |
| Annex B: refusals are `NOT_SUPPLIED`, supplier not found, materials must be a list, `ILLEGAL_TRANSITION` | Changed | Supplier not found is unreachable (Q2). Role and scope refusals are not in the Annex (ACC-R2) |
| Annex A: the three verbs, the atom and the hook name | Covered | Section 6 |

## 12. Open questions

Rows marked `[question]` need the owner or the SE team.

1. **Q1 (ACC-R5).** The code accepts a grant or change with no `materials` key and treats it as every material. The handover says the list must be a list. Does production refuse an absent list? I wrote the code behaviour.
2. **Q2 (ACC-R4).** The hook refuses "supplier not found in the inventory view". The scope check already stops that case, so the branch cannot run through the dispatcher. Keep it as a defence, or drop it?
3. **Q3 (ACC-R4).** REQ-E08-03 BR-04 says material-level access targets consignment materials. The code lets the planner name any supplied material. The page only marks consignment. Does production restrict the list to consignment? The handover says the SAP consignment flag is missing.
4. **Q4 (ACC-R9).** AC-01 says no PTI stock anywhere without access. I ran `getPoOnHold` for sup-002, which has no record. Its rows carry `sohPti` 1800 for RM-EMUL-9410. No page file reads `sohPti`, but the service gives it to the supplier scope. Mask it, or confirm it is PTI-only data? I did not census other supplier reads.
5. **Q5 (ACC-R6).** A change to the same list still appends a `change` entry. Production may skip a no-op change. [question]
6. **Q6 (ACC-R7).** The actor is the placeholder. Production needs a named person on every entry, injected by the session, never by the payload (C10 section 6.2).
7. **Q7 (ACC-R12).** The page sends no `expectedState` and no key. Two planners can race. The slower one gets `ILLEGAL_TRANSITION` with the generic text. Does production use an upsert, as the PRD `PUT` suggests?
8. **Q8.** `docs/supplier-hub/DECISION-GUIDE.md:617` says the supplier hover is "Not built: BL-284 stays open". The code at the pin masks the supplier forecast commitments (ACC-R10). Code wins here. The decision text is out of date.
9. **Q9 (ACC-R1).** `buyer_all`, `admin` and any custom role that adds the atom can change access. The handover names `planning` only. Is that the intended reach?
10. **Q10 (ACC-R3).** For `t_stockaccess_change` on a `NoAccess` record the refusal reads `ILLEGAL_TRANSITION:NoAccess->Granted`. It shows the target state, not the current state. The text suggests a move that never happens. Minor.
11. **Q11 (ACC-R4).** NOT_SUPPLIED tests the list against `suppliersWithAssignments()`: supply assignments and declared pairs known to the master (`src/services/data/mock/inventoryReadModel.js:358`). INV-R2 and TRN-R1 test a pair with `isAssignedMaterial`, which also accepts supplier-material relationships and forecast lines (`src/services/data/mock/inventoryReadModel.js:109`). On the sample data, sup-007 AI-NIAC-6601, sup-002 RM-EMUL-3320 and sup-005 PK-PETB-8810 pass the second test and not the first (run). Which set does production use? [question]
12. **Q12 (ACC-R9, section 10).** The production source of PTI stock is not named in any decision file. The handover names MMI015 and eWM. [question]

My calls, with the alternative:

- I put the supplier lane in section 4 and flow 5.4 as a read-only effect, although the area has no supplier page. The alternative is to leave it to the inventory document.
- I classed the verb choice of the page (ACC-R12) as Prototype-only. The alternative is Required if production keeps the page-side choice.
- I classed ACC-R14 as Required with the tag [Owner], because DECISION-GUIDE INV-D11 is an owner ruling. The alternative is to move it to the INV area.
