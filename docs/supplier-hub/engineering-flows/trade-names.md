# Engineering flows: Trade names and material search (TRN)

Code pinned at `fa2e95f72bb5923c1bd62422816aa51b722cac35`. Requirement: REQ-E08-06. Pages: `/buyer/materials/trade-names` and the supplier tab at `/supplier/inventory?tab=materials`. Every `file:line` is at the pin. Given/When/Then marked (test) quote the named test. Those marked (run) come from a script run against the pinned code with `run-at-pin.mjs`.

## 1. Summary

A supplier names each PTI material it supplies with its own trade name. Material Planning approves or rejects the name. One search then finds a material by its approved trade name.

- **Verbs:** `t_materialname_submit` (supplier), `t_materialname_approve`, `t_materialname_reject`, `t_materialname_load` (Material Planning), `t_materialname_replace` (cascade only).
- **Entity:** one trade name record per submission, per supplier and material. A changed name is a new record. Reads derive rows, never store them.
- **Formulas by rule ID:**
  - TRN-R2 and TRN-R3: clean the name and number, then check length 2 to 80 and at most 40.
  - TRN-R12 and TRN-R13: a newer record replaces the other records of the pair in the same state.
  - TRN-R14: a load row identical to the approved name changes nothing.
  - TRN-R15: the load file has 3 or 4 columns per line, with quote-aware split.
  - TRN-R16: a supplier reads its own records on assigned materials only.
  - TRN-R23: normalise text, and every typed word must match inside one field.
  - TRN-R24: one typo is allowed when the field word has 5 or more letters.
  - TRN-R25: rank 0 exact code, 1 full word, 2 part word, 3 typo. The lowest rank wins.
- **Seams:** the data is hub-only and nothing goes to SAP. The hub reads the supplier-material assignment, the material description and the supplier master from other sources. Actor and clock are placeholders at the pin.

## 2. Glossary

| Term | Meaning |
|---|---|
| PTI | The buyer company. Its planner uses `/buyer/materials/trade-names`. |
| SE | The software engineering team that rebuilds this area. |
| Trade name | The name a supplier uses for a PTI material. Stored as `tradeName`. |
| Supplier material number | The supplier's own number for the material. Optional. Stored as `supplierMaterialNo`. |
| Pair | One supplier and one PTI material. |
| Assigned material | A material that the hub links to the supplier by a supply assignment, a supplier-material relationship or a forecast line. Only assigned pairs may carry a visible name. |
| Awaiting approval | State of a submitted name that Material Planning has not decided. |
| Approved | State of the name in force for a pair. |
| Rejected | State of a name refused with a reason. The record stays. |
| Replaced | State of a name that a newer record displaced. The record stays. |
| Loaded by PTI | Marker on a record that PTI loaded in bulk. Stored as `loadedByPti`. |
| Verb | A governed command with a `t_*` id. |
| Atom | The permission a verb requires, such as `materialname:review`. |
| Seat, lane | A seat holds business roles. A lane is one bundle of atoms. |
| Dispatcher | The one place that checks and runs every verb. |
| Hook | A policy check the dispatcher runs by registered name, after the field check and before it applies the command. |
| Cascade | A verb that the dispatcher fires by itself after another verb succeeds. |
| Handoff notice | The page text that names the lane which owns an act the seat cannot take. |
| DataServiceContext | The seam through which pages read and write. A real service replaces the mock behind it. |
| Hub clock | The simulated clock `sdcClock`. The production clock is a [question]. |
| UNATTRIBUTED | The placeholder actor `NO_PERSON_IN_SESSION`. No person is in the session. |
| Full word, part word, typo | Match kinds of the search. A part word is a piece of a longer word. |
| Rank | Match quality of the search. Lower is better, from 0 to 3. |
| `[Owner]` | A decision of the project owner. |
| `[Code]` | Behaviour read from the prototype with no decision behind it. |
| `[Proposed]` | A rule written for review. It is not decided. |
| `[Default]` | A starting value awaiting the Material Planning team. |
| `[Market]` | A rule taken from market practice. |
| `[MN-…]`, `[Deck p.N]` | A kick-off meeting note, a kick-off deck page. |
| `[CAP-n]`, `[DRC-n]`, `[MR-n]` | A rule of the capacity, DA/ROP/call-off or material requirement set. MR-3 is trade names. |
| `[question]` | No file or decision settles it. Listed in section 12. |
| Required, Prototype-only, Sample-data | Rule classes. Production must rebuild Required. The other two must not become rules. |
| INV, CAP, ALR, ACC, TRN | Area prefixes: inventory, capacity, alerts, supplier access, trade names. |
| C1 to C12 | Contract documents in `docs/contracts`. |

## 3. Actors and permissions

| Seat or lane | Tenancy | Atom | Verbs it may fire | Reads |
|---|---|---|---|---|
| Supplier, `fulfilment` lane | supplier | `materialname:submit` (`src/services/transitions/businessRoles.js:566`) | `t_materialname_submit`, for its own supplier only | Own records on assigned materials |
| Supplier, `commercial` or `back_office` lane | supplier | none | none. The tab shows a handoff notice in place of the form | Same reads |
| Planner, `planning` lane | buyer | `materialname:review` (`src/services/transitions/businessRoles.js:414`) | `t_materialname_approve`, `t_materialname_reject`, `t_materialname_load` | Every record on assigned materials |
| Other buyer lanes | buyer | none | none. The page shows a handoff notice | Same as planner |
| `buyer_all` | buyer | `materialname:review` by derivation (`src/services/transitions/businessRoles.js:679`) | Same as planner | Same as planner |
| `admin` | catalogue role | both atoms by derivation (`src/services/transitions/businessRoles.js:712`). See Q11 | Both sets | Same as planner |
| Automation grant | buyer persona, no supplier | `materialname:replace` (`src/services/transitions/businessRoles.js:772`) | `t_materialname_replace`, only through the cascade | none |

The lanes come from `rolesHolding` (run). It returned `fulfilment` for the submit atom and `planning` for the review atom. No bundle holds the replace atom.

## 4. System flowchart

```mermaid
flowchart LR
  subgraph SUP["Supplier lane: /supplier/inventory?tab=materials"]
    sA["Supplier seat, fulfilment lane, atom materialname:submit"]
    sP["SupplierInventory.jsx tab My materials: SupplierMaterialNames.jsx"]
  end
  subgraph PTI["PTI lane: /buyer/materials/trade-names"]
    pA["Planner seat, planning lane, atom materialname:review"]
    pP["BuyerTradeNames.jsx: list, DecideCell, LoadPanel"]
  end
  subgraph SRC["Search consumers in both lanes"]
    qP["MaterialSearch.jsx on stock lists, stock entry, ASN lines, call-offs, alerts, stock simulation"]
  end
  subgraph HK["Query hooks"]
    hR["useMaterialNames"]
    hW["useMaterialNameSubmit, useMaterialNameDecide, useMaterialNameLoad"]
  end
  subgraph CTX["DataServiceContext"]
    dsR["svc.procurement.getMaterialNames"]
    dsW["svc.commands.dispatch"]
  end
  subgraph VB["Verbs"]
    v1["t_materialname_submit"]
    v2["t_materialname_approve"]
    v3["t_materialname_reject"]
    v4["t_materialname_load"]
    v5["t_materialname_replace by cascade"]
  end
  subgraph DP["Dispatcher checks in the order the code runs them"]
    c1["1 transition and target exist"] --> c2["2 scope: owner named, entity found"] --> c3["3 role atom in seat roles"] --> c4["4 replay of an idempotency key, only when sent"] --> c5["5 expectedState, only when sent"] --> c6["6 legality from-state"] --> c7["7 required fields"] --> c8["8 policy hook material_name_valid"] --> c9["9 create or apply"] --> c10["10 event emitted, then cascade"]
  end
  subgraph ST["Stored result"]
    s1["materialNameStore: one record per submission"]
    rd["Derived reads: MaterialNameRow, tradeName beside description"]
  end
  sA --> sP
  pA --> pP
  sP -->|"reads"| hR
  pP -->|"reads"| hR
  qP -->|"reads"| hR
  sP -->|"submit"| hW
  pP -->|"approve, reject, load"| hW
  hR --> dsR
  hW --> dsW
  dsW -->|"t_materialname_submit"| v1
  dsW -->|"t_materialname_approve"| v2
  dsW -->|"t_materialname_reject"| v3
  dsW -->|"t_materialname_load"| v4
  v1 --> c1
  v2 --> c1
  v3 --> c1
  v4 --> c1
  v5 --> c1
  c10 -->|"done"| s1
  c10 -->|"cascade"| v5
  s1 --> rd
  rd --> dsR
```

Refusals in the dispatcher come from `src/services/transitions/refusals.js:61`. `SCOPE_DENIED` and `NOT_FOUND` are thrown before any returned refusal. A hook refusal reaches the caller as `POLICY_REJECTED:material_name_valid:CODE`.

## 5. Flows

### 5.1 Supplier submits a trade name (`t_materialname_submit`)

```mermaid
flowchart TD
  a1["TRN-F1.1 · Supplier opens Stock page, tab My materials, rows load"]
  a2{"TRN-F1.2 · Seat holds materialname:submit?"}
  a3["TRN-F1.3 · Handoff notice names the owning lane, no form"]
  a4["TRN-F1.4 · Supplier presses Enter or Change, form opens prefilled"]
  a5{"TRN-F1.5 · Page check finds a refusal?"}
  a6["TRN-F1.6 · Submit disabled, refusal line shown"]
  a7["TRN-F1.7 · Supplier presses Submit, payload built"]
  a8{"TRN-F1.8 · Scope, role and fields pass?"}
  a9(["TRN-F1.9 · SCOPE_DENIED thrown, ROLE_NOT_PERMITTED, MISSING_FIELDS"])
  a10{"TRN-F1.10 · Hook material_name_valid passes?"}
  a11(["TRN-F1.11 · POLICY_REJECTED with NOT_ASSIGNED, NAME_LENGTH or SUPPLIER_NO_LENGTH"])
  a12["TRN-F1.12 · Record stored in Awaiting approval"]
  a13["TRN-F1.13 · Earlier awaiting name replaced, caches reread"]
  a1 --> a2
  a2 -->|"no"| a3
  a2 -->|"yes"| a4 --> a5
  a5 -->|"yes"| a6
  a5 -->|"no"| a7
  a7 -->|"t_materialname_submit"| a8
  a8 -->|"no"| a9
  a8 -->|"yes"| a10
  a10 -->|"no"| a11
  a10 -->|"yes"| a12 --> a13
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| TRN-F1.1 | `src/pages-v2/SupplierInventory.jsx:271` renders the tab. `useMaterialNames` returns one row per assigned material, named or not. | rows = assigned codes of the supplier that exist in the material master | none | TRN-R16 |
| TRN-F1.2 | `useVerbAvailability` asks `availabilityOfAtom` (`src/services/transitions/handoff.js:70`). | held when the seat's atoms include `materialname:submit` | none | TRN-R6 |
| TRN-F1.3 | The tab shows the notice. The Action column and the form are absent. | none | none | TRN-R6 |
| TRN-F1.4 | The form prefills from the newest record when it awaits approval, else from the approved record, else blank. | base = newest awaiting record, else approved record | none | TRN-R9 |
| TRN-F1.5 | The page calls `materialNameEntryRefusal` with `assigned: true`, since every listed row is assigned. | n = length of cleaned name. n < 2 or n > 80 gives NAME_LENGTH. Cleaned number length over 40 gives SUPPLIER_NO_LENGTH. Order: assigned, name, number | line shows the code's text | TRN-R2, TRN-R3 |
| TRN-F1.6 | Submit is disabled while a refusal stands or a send is pending. Inputs stop at limit plus 20 characters. | none | none | TRN-R2, TRN-R3 |
| TRN-F1.7 | The hook sends supplier id from the identity, material code, name as typed, and the number only when not blank. It sends no `expectedState` and no idempotency key. | none | none | TRN-R9 |
| TRN-F1.8 | Scope first: the owner is the payload supplier when it is in the supplier master, and must equal the seat's supplier. Then role. Then fields supplier id and material code. | owner = supplierId if known supplier, else null. Refuse unless owner = seat supplier | `SCOPE_DENIED` (thrown), `ROLE_NOT_PERMITTED:materialname:submit`, `MISSING_FIELDS:materialCode` | TRN-R5, TRN-R6, TRN-R7 |
| TRN-F1.9 | The command ends failed or throws. Nothing is stored. The form toasts a returned refusal. | none | as TRN-F1.8 | TRN-R5, TRN-R6, TRN-R7 |
| TRN-F1.10 | The hook runs on a creation, when the current state is blank. It calls the same rule as the page. | assigned = `isAssignedMaterial(supplierId, materialCode)`. Same order and tests as TRN-F1.5. A non-string name counts as length 0 | `POLICY_REJECTED:material_name_valid:NOT_ASSIGNED`, `:NAME_LENGTH`, `:SUPPLIER_NO_LENGTH` | TRN-R1, TRN-R2, TRN-R3 |
| TRN-F1.11 | The command ends failed. The toast shows the code's text, or "Not saved" with the raw reason. | none | as TRN-F1.10 | TRN-R1, TRN-R2, TRN-R3 |
| TRN-F1.12 | `create` inserts a record with the cleaned name and number, state Awaiting approval, session actor and hub time. | name = trim, spaces collapsed. number = trim, or absent when blank | none | TRN-R9, TRN-R11, TRN-R20 |
| TRN-F1.13 | The cascade of TRN-F4 runs. The hook invalidates every query. The toast says the name was sent for approval and the form closes. | replaced set per TRN-R13 | none | TRN-R13 |

### 5.2 Planner approves or rejects (`t_materialname_approve`, `t_materialname_reject`)

```mermaid
flowchart TD
  b1["TRN-F2.1 · Planner opens Materials, Trade names, filter Awaiting approval"]
  b2{"TRN-F2.2 · Seat holds materialname:review?"}
  b3["TRN-F2.3 · Handoff notice, no load panel, no buttons"]
  b4{"TRN-F2.4 · Approve or Reject?"}
  b5["TRN-F2.5 · Planner types a reason, page blocks a blank one"]
  b6{"TRN-F2.6 · Record found, scope, role, state checks pass?"}
  b7(["TRN-F2.7 · NOT_FOUND or SCOPE_DENIED thrown, ROLE_NOT_PERMITTED, STALE_STATE, ILLEGAL_TRANSITION"])
  b8{"TRN-F2.8 · Reject only: hook finds a reason?"}
  b9(["TRN-F2.9 · POLICY_REJECTED with REASON_REQUIRED"])
  b10["TRN-F2.10 · Record moves to Approved with decision stamps"]
  b11["TRN-F2.11 · Record moves to Rejected with trimmed reason and stamps"]
  b12["TRN-F2.12 · Earlier approved name replaced, caches reread, toast"]
  b1 --> b2
  b2 -->|"no"| b3
  b2 -->|"yes"| b4
  b4 -->|"Approve, t_materialname_approve"| b6
  b4 -->|"Reject"| b5
  b5 -->|"t_materialname_reject"| b6
  b6 -->|"no"| b7
  b6 -->|"yes, approve"| b10
  b6 -->|"yes, reject"| b8
  b8 -->|"no"| b9
  b8 -->|"yes"| b11
  b10 --> b12
  b11 --> b12
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| TRN-F2.1 | `BuyerTradeNames.jsx` reads every record on assigned materials. The filter lives in `?state=`. Awaiting approval is the default. | tab count = records in that state | none | TRN-R16 |
| TRN-F2.2 | The list shows to every buyer seat. The load panel and the buttons need the atom. | held when the seat's atoms include `materialname:review` | none | TRN-R6 |
| TRN-F2.3 | A notice in the verb's slot names the owning lane. | none | none | TRN-R6 |
| TRN-F2.4 | Buttons show on rows in Awaiting approval only, and only when held. | none | none | TRN-R10 |
| TRN-F2.5 | `DecideCell` runs `materialNameRejectRefusal` on the reason. Confirm is disabled while it refuses. | reason string, trimmed, not empty. Non-string counts as empty | text of REASON_REQUIRED | TRN-R4 |
| TRN-F2.6 | The hook sends record id and `expectedState: Awaiting approval` (`src/services/query/commandHooks.js:1824`). Order: found and scope, role, stale state, legality. | refuse STALE_STATE when expectedState differs from current state. Refuse ILLEGAL_TRANSITION when current state is not Awaiting approval | `NOT_FOUND` (thrown), `SCOPE_DENIED` (thrown), `ROLE_NOT_PERMITTED:materialname:review`, `STALE_STATE:Awaiting approval->Approved`, `ILLEGAL_TRANSITION` | TRN-R6, TRN-R8 |
| TRN-F2.7 | The command ends failed or throws. A returned refusal shows a toast. A thrown one shows none (Q5). | none | as TRN-F2.6 | TRN-R8 |
| TRN-F2.8 | Only the reject verb names the hook. It runs after legality and fields. | reason trimmed, not empty | `POLICY_REJECTED:material_name_valid:REASON_REQUIRED` | TRN-R4 |
| TRN-F2.9 | The command ends failed. The record stays Awaiting approval. | none | as TRN-F2.8 | TRN-R4 |
| TRN-F2.10 | `applyTransition` sets state Approved with the session actor and hub time. | decidedBy = actor, decidedAt = hub clock | none | TRN-R10, TRN-R11 |
| TRN-F2.11 | `applyTransition` sets state Rejected, the trimmed reason, actor and time. | rejectionReason = trim of payload reason | none | TRN-R10, TRN-R11 |
| TRN-F2.12 | The cascade of TRN-F4 runs after an approval. A rejection has no cascade. Every query is invalidated and a toast names the decision. | replaced set per TRN-R12 | none | TRN-R12 |

### 5.3 PTI loads trade names in bulk (`t_materialname_load`)

```mermaid
flowchart TD
  c1["TRN-F3.1 · Planner chooses a CSV file or pastes text"]
  c2["TRN-F3.2 · File parsed into rows and bad lines"]
  c3{"TRN-F3.3 · Any row parsed?"}
  c4["TRN-F3.4 · Load disabled, count and bad lines shown"]
  c5["TRN-F3.5 · Planner presses Load, rows sent one by one in file order"]
  c6{"TRN-F3.6 · Owner known, role and fields pass?"}
  c7(["TRN-F3.7 · SCOPE_DENIED thrown, ROLE_NOT_PERMITTED, MISSING_FIELDS"])
  c8{"TRN-F3.8 · Hook material_name_valid passes?"}
  c9(["TRN-F3.9 · POLICY_REJECTED with NOT_ASSIGNED, NAME_LENGTH or SUPPLIER_NO_LENGTH"])
  c10{"TRN-F3.10 · Row identical to the approved name in force?"}
  c11["TRN-F3.11 · Existing record returned, nothing changes"]
  c12["TRN-F3.12 · Record stored Approved, loaded by PTI"]
  c13["TRN-F3.13 · Earlier approved name replaced"]
  c14["TRN-F3.14 · Failed rows listed by line, summary toast"]
  c1 --> c2 --> c3
  c3 -->|"no"| c4
  c3 -->|"yes"| c5
  c5 -->|"t_materialname_load"| c6
  c6 -->|"no"| c7
  c6 -->|"yes"| c8
  c8 -->|"no"| c9
  c8 -->|"yes"| c10
  c10 -->|"yes"| c11
  c10 -->|"no"| c12 --> c13
  c7 --> c14
  c9 --> c14
  c11 --> c14
  c13 --> c14
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| TRN-F3.1 | The panel shows only to a seat that holds the review atom. A chosen file replaces the pasted text. | none | none | TRN-R6 |
| TRN-F3.2 | `parseTradeNameCsv` skips blank lines. It skips line 1 when cell 1 matches code or kode and cell 2 matches supplier or pemasok. It splits on commas outside double quotes, and `""` inside quotes is one quote. | a line with fewer than 3 or more than 4 cells goes to `badLines`. A row keeps its 1-based line. A blank fourth cell means no number | none | TRN-R15 |
| TRN-F3.3 | The page shows the row count and the bad line numbers. | Load enabled only when rows > 0 | none | TRN-R15 |
| TRN-F3.4 | Bad lines are never sent to the verb. | none | none | TRN-R15 |
| TRN-F3.5 | The hook awaits each dispatch in turn. It builds the payload from the row. | per row: supplierId, materialCode, tradeName, number when present | none | TRN-R14 |
| TRN-F3.6 | Owner: the payload supplier must be in the supplier master. A PTI seat with no known owner is refused. Then role. Then fields. | owner = supplierId if known supplier, else null. Null owner throws | `SCOPE_DENIED` (thrown), `ROLE_NOT_PERMITTED:materialname:review`, `MISSING_FIELDS:materialCode` | TRN-R5, TRN-R6, TRN-R7 |
| TRN-F3.7 | The hook reports a thrown refusal as its code and a returned one as its reason. Other rows still run. | none | as TRN-F3.6 | TRN-R5, TRN-R7 |
| TRN-F3.8 | Same rule and order as TRN-F1.10. | assigned, then name 2 to 80, then number at most 40 | `POLICY_REJECTED:material_name_valid:CODE` | TRN-R1, TRN-R2, TRN-R3 |
| TRN-F3.9 | The row ends failed and shows in the failed list with its text. | none | as TRN-F3.8 | TRN-R1, TRN-R2, TRN-R3 |
| TRN-F3.10 | `create` finds the last Approved record of the pair. | no change when cleaned name equals it exactly and number equals it, absent equals absent. Case counts | none | TRN-R14 |
| TRN-F3.11 | The call returns the existing id and status done. No record is written. | none | none | TRN-R14 |
| TRN-F3.12 | `create` inserts state Approved, `loadedByPti: true`, session actor as submitter and decider, hub time for both. | submittedAt = decidedAt = hub clock | none | TRN-R14, TRN-R11 |
| TRN-F3.13 | The cascade of TRN-F4 runs. A pending awaiting name of the pair is not touched. | replaced set per TRN-R12 | none | TRN-R12 |
| TRN-F3.14 | The page lists each failed row by line. The toast reports new, unchanged and failed rows. | failed = rows − done. unchanged = rows equal to the approved name before the run. new = done − unchanged | none | TRN-R14 |

### 5.4 Earlier record is replaced (`t_materialname_replace`, cascade)

```mermaid
flowchart TD
  d1["TRN-F4.1 · Submit, approve or load succeeds, dispatcher asks the resolver"]
  d2{"TRN-F4.2 · Source record is Approved or Awaiting approval?"}
  d3["TRN-F4.3 · No target, nothing replaced"]
  d4["TRN-F4.4 · Resolver lists other records of the pair in the same state"]
  d5["TRN-F4.5 · Dispatcher fires the replace under the automation grant"]
  d6{"TRN-F4.6 · Role and from-state pass?"}
  d7["TRN-F4.7 · Refusal recorded, source command unaffected"]
  d8["TRN-F4.8 · Earlier record moves to Replaced"]
  d1 --> d2
  d2 -->|"no"| d3
  d2 -->|"yes"| d4
  d4 --> d5
  d5 -->|"t_materialname_replace"| d6
  d6 -->|"no"| d7
  d6 -->|"yes"| d8
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| TRN-F4.1 | The source event is emitted first. Then `cascade` is called with the source record id. | none | none | TRN-R12 |
| TRN-F4.2 | Rejection gives no target. A no-op load names an existing Approved record, so the set below is empty. | source state in Approved, Awaiting approval | none | TRN-R12, TRN-R13 |
| TRN-F4.3 | The resolver returns an empty list. | none | none | TRN-R12 |
| TRN-F4.4 | Only ids that exist are returned. | set = records n of the pair with n.id different from the source and n.state equal to the source state | none | TRN-R12, TRN-R13 |
| TRN-F4.5 | The dispatcher uses a buyer scope with no supplier and the automation role. It carries the source correlation id as cause. | none | none | TRN-R6 |
| TRN-F4.6 | The replace verb needs `materialname:replace` and accepts from Awaiting approval or Approved. The resolver only picks such records. | none | `ROLE_NOT_PERMITTED`, `ILLEGAL_TRANSITION` | TRN-R6 |
| TRN-F4.7 | A returned refusal is recorded by the dispatcher. A thrown one is swallowed inside the fan-out. The source command keeps its result (Q12). | none | as TRN-F4.6 | TRN-R12 |
| TRN-F4.8 | `applyTransition` sets state Replaced and writes no stamp. | none | none | TRN-R12, TRN-R13 |

### 5.5 Trade names are read (no verb)

```mermaid
flowchart TD
  e1["TRN-F5.1 · Page calls useMaterialNames, service getMaterialNames"]
  e2["TRN-F5.2 · Read model keeps records on assigned pairs"]
  e3{"TRN-F5.3 · Reader is a supplier?"}
  e4["TRN-F5.4 · Own records only, one row per assigned material"]
  e5["TRN-F5.5 · One row per supplier and material with a visible record, sorted"]
  e6["TRN-F5.6 · Each row gets approved, latest, history and material label"]
  e7["TRN-F5.7 · Stock read attaches the approved name beside the description"]
  e8["TRN-F5.8 · Pages show the name, supplier cell, PTI To do count"]
  e1 --> e2 --> e3
  e3 -->|"yes"| e4
  e3 -->|"no"| e5
  e4 --> e6
  e5 --> e6
  e6 --> e7 --> e8
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| TRN-F5.1 | One shared query key (`procurement`, `materialNames`) serves the pages, the search, the PTI home page (`src/pages-v2/BuyerHome.jsx:87`) and the PTI to-do bell (`src/components/layout-v2/PtiTodoBell.jsx:135`). | none | none | TRN-R16 |
| TRN-F5.2 | `materialNamesFor` drops records whose pair is no longer assigned. They stay in the store. | keep n when `isAssignedMaterial(n.supplierId, n.materialCode)` | none | TRN-R16 |
| TRN-F5.3 | The narrowing sits in the read model, not in a page. | supplier reader keeps n where n.supplierId equals the seat supplier | none | TRN-R16 |
| TRN-F5.4 | A supplier row exists for each assigned material that is in the master, with an empty history when unnamed. | codes = assigned codes, filtered to the material master | none | TRN-R16 |
| TRN-F5.5 | PTI rows sort by material code, then supplier name. | sort key = code, then supplier name, locale compare | none | TRN-R16 |
| TRN-F5.6 | Records are in store order, oldest first. | approved = last Approved record. latest = last record. history = all visible records | none | TRN-R18 |
| TRN-F5.7 | `getInventory` adds `tradeName` to each stock row (`src/services/data/mock/MockProcurementService.js:541`). | tradeName = approved name of the row's pair, or the row unchanged | none | TRN-R17 |
| TRN-F5.8 | The stock rows show "Your name" to a supplier and "Supplier's name" to PTI. The supplier cell shows the approved name, the newest differing record and a rejection reason. The PTI To do counts records awaiting approval. | To do count = records in Awaiting approval across all rows | none | TRN-R17, TRN-R18, TRN-R19 |

### 5.6 A material is found by trade name (no verb)

```mermaid
flowchart TD
  f1["TRN-F6.1 · User types in a material search box"]
  f2["TRN-F6.2 · Matcher built from the approved record of each row"]
  f3{"TRN-F6.3 · Query holds any word?"}
  f4["TRN-F6.4 · Every item kept in order, no match shown"]
  f5{"TRN-F6.5 · Query equals the entry code?"}
  f6["TRN-F6.6 · Rank 0 on code"]
  f7["TRN-F6.7 · Code, description and approved names ranked as fields"]
  f8{"TRN-F6.8 · Any field holds every typed word?"}
  f9["TRN-F6.9 · Item dropped from the list"]
  f10["TRN-F6.10 · Best rank wins, items sorted by rank then list order"]
  f11["TRN-F6.11 · Reason line names the field matched"]
  f1 --> f2 --> f3
  f3 -->|"no"| f4
  f3 -->|"yes"| f5
  f5 -->|"yes"| f6
  f5 -->|"no"| f7 --> f8
  f8 -->|"no"| f9
  f8 -->|"yes"| f10
  f6 --> f10
  f10 --> f11
```

| Node | What happens | Formula | Refusal | Rule |
|---|---|---|---|---|
| TRN-F6.1 | Search boxes exist on the PTI and supplier stock lists and the stock entry picker. They also exist on the ASN line editor, both call-off lists, the alert list and the stock simulation (section 9). | none | none | TRN-R25 |
| TRN-F6.2 | `useMaterialMatcher` takes the approved record of each row from `useMaterialNames` and a map of supplier id to name. | names = approved records of the rows the reader may see | none | TRN-R21, TRN-R22 |
| TRN-F6.3 | An empty or punctuation-only query filters nothing. | tokens = words of normalised query. Zero tokens gives match null | none | TRN-R23 |
| TRN-F6.4 | The list keeps its own order. In picker mode the chosen material stays on offer when the query no longer finds it. | none | none | TRN-R23 |
| TRN-F6.5 | The code test ignores spaces and punctuation. | q = tokens joined by space. Hit when q equals normalised code, or both equal with spaces removed | none | TRN-R25 |
| TRN-F6.6 | The result is rank 0, field code. | none | none | TRN-R25 |
| TRN-F6.7 | Fields are tried in this order: code, description, then each approved name of the entry's material. A name counts only when Approved. With a supplier on the entry, only that supplier's names count. | word rank = 1 if token equals a word. Else 2 if a word contains token. Else 3 if a word of 5 or more letters is within one edit. Else none. Field rank = worst word rank, none if any word has none | none | TRN-R21, TRN-R22, TRN-R23, TRN-R24 |
| TRN-F6.8 | A field passes when every typed word has a word rank. Words may come in any order. | field rank not none | none | TRN-R23 |
| TRN-F6.9 | The item is left out. | none | none | TRN-R23 |
| TRN-F6.10 | A later field replaces the best only when strictly better. A tie keeps the earlier field. | best = lowest rank. Sort by rank ascending, then original index | none | TRN-R25 |
| TRN-F6.11 | The page prints the match reason. PTI sees the supplier's name beside the trade name. A supplier sees "your trade name". | none | none | TRN-R26 |

Normalisation (TRN-R23): decompose, remove accent marks, lower-case, turn each run of non-letters and non-digits into one space, trim. One edit (TRN-R24): the texts are equal, or their lengths differ by at most 1 and one replace, swap of neighbours, insert or delete makes them equal.

## 6. State diagrams

One lifecycle machine exists in `src/services/transitions/flows/materialName.flow.js:28`. The initial state is Awaiting approval. Rejected and Replaced are terminal.

```mermaid
stateDiagram-v2
  state "Awaiting approval" as AW
  state "Approved" as AP
  state "Rejected" as RJ
  state "Replaced" as RP
  [*] --> AW : t_materialname_submit, atom submit, hook valid
  [*] --> AP : t_materialname_load, atom review, hook valid, no change when identical to the approved name
  AW --> AP : t_materialname_approve, atom review, expectedState Awaiting approval
  AW --> RJ : t_materialname_reject, atom review, reason not blank
  AW --> RP : t_materialname_replace, cascade, newer awaiting record for the pair
  AP --> RP : t_materialname_replace, cascade, newer approved record for the pair
  RJ --> [*]
  RP --> [*]
```

## 7. Rule index

Class `Required` means production must rebuild the rule. "Hub only" means REQ-E08-06 states the data is mastered in the hub and nothing goes to SAP (`docs/supplier-hub/SUPPLIER-HUB-REQUIREMENTS.md:1499`).

| Rule ID | Rule | Class | Source tag | Production source | file:line | Pinning test | Given/When/Then |
|---|---|---|---|---|---|---|---|
| TRN-R1 | A supplier name or a loaded row needs the material assigned to the supplier. A pair counts as assigned when it sits in the supply assignments, in the supplier-material relationships or on a forecast publication line (`src/services/data/mock/inventoryReadModel.js:109`). Refusal NOT_ASSIGNED. | Required | [Owner] | Generated POs, owner direction 2026-12-03 (INV Q20) | `src/services/transitions/materialNameRules.js:58` | `src/services/data/mock/materialNameCommand.test.js:86` | (test) Given sup-007 is not assigned RM-EMUL-3310, when it submits "Emulsense 200", then `POLICY_REJECTED:material_name_valid:NOT_ASSIGNED` and no record is stored. A load row fails the same way (test line 295). |
| TRN-R2 | The cleaned trade name is 2 to 80 characters. Cleaning trims and collapses spaces. A name equal to PTI's description is accepted. Refusal NAME_LENGTH. | Required | [Owner] | Hub only | `src/services/transitions/materialNameRules.js:61` | `src/services/data/mock/materialNameCommand.test.js:126` | (test) Given names "", "A" and 81 times x, when submitted, then NAME_LENGTH. "AB" and 80 times y pass. 40 a, 5 spaces, 39 b cleans to 80 and passes (`src/services/transitions/materialNameRules.test.js:27`). |
| TRN-R3 | The supplier material number is trimmed, and blank means absent. Over 40 characters is refused SUPPLIER_NO_LENGTH. A non-string is dropped. | Required | [Owner] | Hub only | `src/services/transitions/materialNameRules.js:63` | `src/services/data/mock/materialNameCommand.test.js:145` | (test) Given a number of 41 characters, when submitted, then SUPPLIER_NO_LENGTH. 40 characters pass. A number of 3 spaces counts as absent (`src/services/transitions/materialNameRules.test.js:12`). |
| TRN-R4 | A rejection needs a reason that is not blank. Refusal REASON_REQUIRED. | Required | [Owner] | Hub only | `src/services/transitions/materialNameRules.js:72` | `src/services/data/mock/materialNameCommand.test.js:233` | (test) Given smn-0004 awaits approval, when reject carries `{}` or "   ", then `POLICY_REJECTED:material_name_valid:REASON_REQUIRED` and the state stays Awaiting approval. |
| TRN-R5 | A supplier may create a record only for itself. PTI may create only for a supplier in the supplier master. Refusal SCOPE_DENIED, thrown. | Required | [Code] | Supplier master [question] | `src/services/transitions/dispatcher/createDispatcher.js:324` | `src/services/data/mock/materialNameCommand.test.js:118` | (test) Given seat sup-007, when it submits for sup-002, then SCOPE_DENIED is thrown. PTI loading for sup-999 also throws (test line 295). |
| TRN-R6 | Submit needs `materialname:submit`. Approve, reject and load need `materialname:review`. Replace needs `materialname:replace`, held by the automation grant only. Refusal ROLE_NOT_PERMITTED. | Required | [Code] | Hub role assignment, named person from the IdP (`docs/contracts/C10-identity.md:536`) | `src/services/transitions/flows/materialName.flow.js:43` | `src/services/data/mock/materialNameCommand.test.js:255` | (test) Given a supplier seat on sup-002's record smn-0004, when it approves, then ROLE_NOT_PERMITTED. (run) A planner firing submit gets `ROLE_NOT_PERMITTED:materialname:submit`. A planner firing replace gets `:materialname:replace`. |
| TRN-R7 | Supplier id and material code are required fields. A missing trade name is refused as NAME_LENGTH, not as a missing field. | Required | [Code] | Hub only | `src/services/transitions/flows/materialName.flow.js:46` | none | (run) Given a submit with no material code, then `MISSING_FIELDS:materialCode`. With no trade name, then NAME_LENGTH. |
| TRN-R8 | A decision is sent with `expectedState` Awaiting approval. A decision on a record in another state is refused STALE_STATE. Without that precondition the refusal is ILLEGAL_TRANSITION. An unknown id throws NOT_FOUND for PTI and SCOPE_DENIED for a supplier. | Required | [Code] | Hub only | `src/services/query/commandHooks.js:1824` | none | (run) Given smn-0005 is Approved, when approve is sent with `expectedState`, then `STALE_STATE:Awaiting approval->Approved`. Without it, `ILLEGAL_TRANSITION:Approved->Approved`. Approving Rejected smn-0002 gives `ILLEGAL_TRANSITION:Rejected->Approved`. |
| TRN-R9 | A submission is a new record in Awaiting approval. The approved name stays in force until a new one is approved. | Required | [Owner] | Hub only | `src/services/data/mock/targets/materialName.js:97` | `src/services/data/mock/materialNameCommand.test.js:174` | (test) Given sup-007 has "ClearForm PET 100 (sample)" approved, when it submits "ClearForm PET 110", then the new record awaits. The approved name is still read. A second submit "ClearForm PET 120" leaves the first Replaced. |
| TRN-R10 | Approve sets Approved. Reject sets Rejected with the trimmed reason, which the supplier reads. | Required | [Owner] | Hub only | `src/services/data/mock/targets/materialName.js:59` | `src/services/data/mock/materialNameCommand.test.js:241` | (test) Given smn-0004 awaits, when rejected with " Redundant: same as the PTI description ", then state is Rejected and the reason is trimmed. The read of sup-002 shows it as `latest`. |
| TRN-R11 | The target stamps `submittedBy`, `decidedBy` and the times from the session actor and the hub clock. The payload never supplies them. | Required | [Code] | Session identity (`docs/contracts/C10-identity.md:536`) and server clock [question] | `src/services/data/mock/targets/materialName.js:84` | `src/services/data/mock/materialNameCommand.test.js:101` | (test) Given a submit by the seat, then `submittedBy` equals `NO_PERSON`. (run) A decision stamped `decidedAt` 2026-08-31T12:00:00.000Z on a record submitted 2026-09-20T02:00:00.000Z. See Q3. |
| TRN-R12 | At most one approved name per pair. Approve or load replaces the other Approved records of the pair. | Required | [Owner] | Hub only | `src/services/transitions/cascades.js:100` | `src/services/data/mock/materialNameCommand.test.js:203` | (test) Given smn-0001 is approved for sup-007 and PK-PETB-8810, when a new name is submitted then approved, then smn-0001 is Replaced. The Approved ids equal the new id. A load does the same (test line 277). |
| TRN-R13 | A submission replaces the pair's name still awaiting approval, so a planner never sees two open names. The approved name is untouched. | Required | [Code] | Hub only | `src/services/data/mock/targets/materialName.js:128` | `src/services/data/mock/materialNameCommand.test.js:174` | (test) Given the first change awaits, when a second is submitted, then the first is Replaced and the second awaits. (run) A load of "Loaded Name" leaves an awaiting name untouched. |
| TRN-R14 | A load creates an Approved record marked loaded by PTI. A row identical to the approved name in force changes nothing. | Required | [Owner] | Hub only | `src/services/data/mock/targets/materialName.js:86` | `src/services/data/mock/materialNameCommand.test.js:288` | (test) Loading the same two rows twice leaves the store text identical. (run) Same name and number SPP-250 returns smn-0005 with no new record. Number SPP-251 inserts smn-0006 and replaces smn-0005. |
| TRN-R15 | The load file has 3 or 4 columns per line. Other lines are bad lines. Line 1 is skipped when it is a header. Quotes protect commas. | Required | [Owner] [Code] | Hub only | `src/services/transitions/materialNameRules.js:154` | `src/services/transitions/materialNameRules.test.js:53` | (test) Given a header, a blank line, a quoted comma and "only,two", then rows are on lines 2 and 4 and bad lines are [5]. (run) A line with 5 cells is a bad line. A header on line 2 is read as a row. |
| TRN-R16 | A supplier reads its own records only. Records on pairs that are no longer assigned stay stored and are hidden from every read. | Required | [Owner] | Generated POs, owner direction 2026-12-03 (INV Q20) | `src/services/data/mock/materialNameReadModel.js:27` | `src/services/data/mock/materialNameCommand.test.js:310` | (test) Given supplier sup-002, when it reads, then it sees "Emulsense 200 (sample)" and never "OleoMul 3310 (sample)". A record "Old name" on an unassigned pair is absent for PTI and supplier (test line 329). |
| TRN-R17 | The approved name shows beside PTI's description on stock rows. A supplier reads "Your name", PTI reads "Supplier's name". | Required | [Owner] | Material description [question] | `src/services/data/mock/materialNameReadModel.js:54` | `src/services/data/mock/materialNameCommand.test.js:222` | (test) Given sup-007, then PK-PETB-8810 carries "ClearForm PET 100 (sample)" and PK-PETB-8801 carries none. PTI reads "Supplier's name: Emulsense 200 (sample)" (`src/pages-v2/materials/materialSearchSurfaces.test.jsx:57`). |
| TRN-R18 | The supplier row shows the approved name, then the newest record when it differs, and a rejection reason. | Required | [Code] | Hub only | `src/pages-v2/materials/SupplierMaterialNames.jsx:51` | `src/pages-v2/materials/tradeNameSurfaces.test.jsx:18` | (test) Given the seed, then PK-PETB-8810 shows "ClearForm PET 100 (sample)" and PK-CAPF-8820 shows the reason starting "Too general". See Q4 for a hidden awaiting name. |
| TRN-R19 | The PTI To do counts records in Awaiting approval. The row shows for seats holding `materialname:review`. | Required | [Proposed] | Hub only | `src/pages-v2/home/buyerTodo.js:183` | `src/pages-v2/BuyerHome.p1SeatTasks.test.jsx:39` | (test) Given a Procurement-only seat, then the row is hidden behind the link. A seat holding every lane sees it (test line 27). |
| TRN-R20 | The store mints the record id as `smn-` plus a 4-digit sequence. | Prototype-only | [Code] | Server-minted key [question] | `src/services/data/mock/stores/materialNameStore.js:114` | none | (run) Given 4 seed records, the next insert is `smn-0005`. |
| TRN-R21 | Only Approved names are searched. | Required | [Owner] | Hub only | `src/services/transitions/matchMaterial.js:167` | `src/services/transitions/matchMaterial.test.js:92` | (test) Given "emulsense", then an Approved name matches. Awaiting approval, Rejected and Replaced names give null. |
| TRN-R22 | A supplier's search holds its own names only. An entry bound to one supplier matches that supplier's names only. | Required | [Owner] | Hub only | `src/services/transitions/matchMaterial.js:168` | `src/services/transitions/matchMaterial.test.js:103` | (test) Given names "Alpha Mul" of sup-a and "Beta Mul" of sup-b, then "beta" gives null on an entry bound to sup-a. On an entry bound to sup-b it matches sup-b. |
| TRN-R23 | Case, accents, punctuation and extra spaces are ignored. Every typed word must match inside one field, in any order. | Required | [Owner] | Search engine [question] | `src/services/transitions/matchMaterial.js:125` | `src/services/transitions/matchMaterial.test.js:72` | (test) Given "emulsense cream", then null. "emulsifier 200" is null, as the words sit in two fields. An input with an em dash between "Émulsense" and "200" normalises to "emulsense 200" (test line 78). |
| TRN-R24 | A typed word may carry one typo when the field word has 5 or more letters. The typed word's length is not tested. | Required | [Owner] | Search engine [question] | `src/services/transitions/matchMaterial.js:114` | `src/services/transitions/matchMaterial.test.js:43` | (test) "emulsenze 200" is rank 3. "emlusense" is rank 3. "emulzenze" is null. "basse" against "base" is null. (run) "emls" against field word "Emuls" is rank 3. |
| TRN-R25 | Rank 0 exact code, 1 full word, 2 part word, 3 typo. Part-word matches stay as the old filters allowed. The best rank wins. Items sort by rank, then list order. | Required | [Owner] [Code] | Search engine [question] | `src/services/transitions/matchMaterial.js:152` | `src/services/transitions/matchMaterial.test.js:155` | (test) Query ROH-EMUL-3320 returns ROH-EMUL-3320 then ROH-EMUL-3321. Query "emulsifier" returns 3321, 3320, 3329 (test line 160). (run) "emulsens 200" is rank 2. "332" is rank 2. "roh emul 3320" is rank 0. |
| TRN-R26 | The page shows the field that matched. PTI reads "matched trade name" with the supplier's name. A supplier, or a match with no known supplier name, reads "matched your trade name". | Required | [Owner] | Hub only | `src/components/ui-v2/MaterialSearch.jsx:82` | `src/pages-v2/materials/materialSearchSurfaces.test.jsx:85` | (test) Supplier query "clearform" shows "matched your trade name 'ClearForm PET 100 (sample)'". PTI shows "matched trade name 'Emulsense 200 (sample)'" followed by the supplier's name in brackets, matched by a regex (test line 57). |

**Not detailed:** dispatcher refusals no page can reach (`UNKNOWN_TRANSITION`, `UNKNOWN_ENTITY`, `MISSING_ENTITY_ID`, `UNBOUND_HOOK`, `UNSUPPORTED_CREATION`). The idempotency replay, since no trade name page sends a key. The filter and tab state kept in the address. Column layout and state pill colours. English and Indonesian text keys. The event shape (`docs/contracts/C3-events.md:11`). The seed records, which are sample data.

## 8. Data contract

Stored entity `SupplierMaterialName` (`src/services/data/types.js:782`), held in `src/services/data/mock/stores/materialNameStore.js`.

| Entity | Field | Type | Who writes |
|---|---|---|---|
| SupplierMaterialName | `id` | string, `smn-NNNN` | store `insert` |
| SupplierMaterialName | `supplierId` | string | target `create`, from payload |
| SupplierMaterialName | `materialCode` | string | target `create`, from payload |
| SupplierMaterialName | `tradeName` | string, 2 to 80 after cleaning | target `create`, cleaned |
| SupplierMaterialName | `supplierMaterialNo` | string or absent, at most 40 | target `create`, trimmed |
| SupplierMaterialName | `state` | Awaiting approval, Approved, Rejected, Replaced | `create`, then `store.decide` |
| SupplierMaterialName | `submittedBy` | ActorAttribution | target `create`, from session |
| SupplierMaterialName | `submittedAt` | ISO time string | target `create`, hub clock |
| SupplierMaterialName | `decidedBy`, `decidedAt` | ActorAttribution, ISO time | approve, reject, or `create` on a load |
| SupplierMaterialName | `rejectionReason` | string, trimmed | reject |
| SupplierMaterialName | `loadedByPti` | true or absent | `create` on a load |
| MaterialNameRow (derived) | `supplierId`, `supplierName`, `materialCode`, `materialLabel` | string | read model |
| MaterialNameRow (derived) | `approved`, `latest`, `history` | record, record, list | read model, `src/services/data/mock/materialNameReadModel.js:65` |
| Load row (transient) | `line`, `materialCode`, `supplierId`, `tradeName`, `supplierMaterialNo` | number and strings | `parseTradeNameCsv` |
| Stock row (read) | `tradeName` | string or absent | `withTradeName` at read |

`Replaced` writes the state only. `Rejected` and `Approved` also write the decision stamps. The record is never deleted.

## 9. Linked rules

| Neighbour page or module | Rule this area reads | Owning area rule ID | Where |
|---|---|---|---|
| PTI and supplier stock lists (INV) | A search box over code, description and approved names. The page may also keep rows whose supplier name holds the query | TRN-R21 to TRN-R26. The list pages have no search rule of their own | `src/pages-v2/BuyerInventory.jsx:160`, `src/pages-v2/SupplierInventory.jsx:243` |
| Stock row and material drawer (INV) | The approved name beside the description | TRN-R17 | `src/pages-v2/inventory/MaterialDrawer.jsx:175` |
| Stock entry picker (INV) | Picker mode of the search | TRN-R21 to TRN-R25 | `src/pages-v2/inventory/StockEntryPanel.jsx:293` |
| Stock simulation (INV) | Search over the simulation rows | TRN-R21 to TRN-R25 | `src/pages-v2/BuyerStockSimulation.jsx:127` |
| Alert list (ALR) | Search over alert materials | TRN-R21 to TRN-R25 | `src/pages-v2/BuyerAlerts.jsx:193` |
| Call-off lists, buyer and supplier | Search over call-offs and umbrella lines | none, outside the five areas | `src/pages-v2/BuyerCallOffs/index.jsx:139`, `src/pages-v2/SupplierCallOffs/index.jsx:137` |
| ASN line editor | Search over PO lines | none, outside the five areas | `src/pages-v2/SupplierShipments/components/AsnLinesEditor.jsx:44` |
| Assignment of a material to a supplier | Gate for NOT_ASSIGNED and for visibility | INV-R2 uses the same test. ACC-R4 uses a narrower set (ACC Q11) | `src/services/data/mock/inventoryReadModel.js:109` |
| Material master | PTI's description through `labelOf` | none | `src/services/sdc/materialMaster.js:175` |
| Supplier master | `isKnownSupplier` names a valid owner | none | `src/services/data/mock/supplierMaster.js:29` |
| PTI home page and to-do bell | Count of records in Awaiting approval, shown to a seat that holds the review atom | TRN-R19 | `src/pages-v2/home/buyerTodo.js:183`, `src/components/layout-v2/PtiTodoBell.jsx:135` |
| Handoff notice | `availabilityOfAtom` says which lane owns an act | none | `src/services/transitions/handoff.js:70` |
| Dispatcher refusal vocabulary | Names and order of returned refusals | none | `src/services/transitions/refusals.js:61` |

## 10. Integration seams

REQ-E08-06 states the data is mastered in the hub and nothing goes to SAP (`docs/supplier-hub/SUPPLIER-HUB-REQUIREMENTS.md:1499`). The area meets neither RFx nor the award score: no RFx file at the pin reads a trade name (grep over `src`).

| Verb or read | Real at the pin | Sample data or placeholder | Production source |
|---|---|---|---|
| `t_materialname_submit` | Refusals, scope, role, state, cleaning, cascade | Assignment list, supplier master, actor, clock | Hub store. Assignment, supplier master, identity, clock: [question]. Contract: `docs/contracts/C1-methods.md:145` |
| `t_materialname_approve`, `t_materialname_reject` | Same, plus `expectedState` | Actor, clock | Hub store. Events: `docs/contracts/C3-events.md:11` |
| `t_materialname_load` | Parsing, no-op rule, refusals | Actor, clock | Hub store. File upload path: [question] |
| `t_materialname_replace` | Resolver and replace state | Automation grant | Hub store. Atomic with the source write: [question] |
| `getMaterialNames`, `getInventory` name field | Narrowing, derivation | Assignment list, material master | Hub store behind `DataServiceContext` (`docs/contracts/C5-seams.md:30`) |
| Search | Rule and ranking | Runs in the browser over the loaded list | Client or server search [question] |

| Field | Production source |
|---|---|
| `supplierId` | Supplier master. The handover names MMI001 and MMI017. No decision file confirms it. [question] |
| `materialCode`, PTI description | Material master. The handover names MMI013. No decision file confirms it. [question] |
| Assignment of material to supplier | Handover section 10.2 lists the supplier by material list (EORD, EINA) as open with the SAP team. The owner direction of 2026-12-03 is that the assignment comes from the generated PO (INV Q20). |
| `submittedBy`, `decidedBy` | Named person from the IdP, `docs/contracts/C10-identity.md:536` |
| `submittedAt`, `decidedAt` | Server clock [question] |
| All other fields | Hub store, no external source |

## 11. Coverage against the handover

Handover sections 8.2 and 8.3.

| Handover item | Mark | Rule or difference |
|---|---|---|
| Verb `t_materialname_submit`, atom submit, supplier's own name for an assigned material | covered | TRN-R1 to TRN-R3, TRN-R5 to TRN-R7, TRN-R9 |
| Verb `t_materialname_approve`, earlier approved name replaced by cascade | changed | TRN-R10, TRN-R12. The page also sends `expectedState`, which gives STALE_STATE (TRN-R8). The handover omits it |
| Verb `t_materialname_reject`, reason required, supplier sees it | covered | TRN-R4, TRN-R10 |
| Verb `t_materialname_load`, bulk, approved on load, marked, twice is harmless | covered | TRN-R14, TRN-R15 |
| Verb `t_materialname_replace`, cascade only, one approved per pair | changed | TRN-R12. The code also replaces the awaiting name on every submission (TRN-R13). The handover names only approved |
| BR-01 one approved name per supplier | covered | TRN-R12 |
| BR-02 changed name goes through approval, previous stays | covered | TRN-R9 |
| BR-03 own names only, labels "Supplier's name" and "Your name" | covered | TRN-R16, TRN-R17 |
| BR-05 lengths 2 to 80 and 40 | covered | TRN-R2, TRN-R3 |
| BR-06 load columns, 3 or 4, bad lines listed | covered | TRN-R15 |
| Unassigned supplier keeps the name, hidden from search | changed | TRN-R16. The record is hidden from every read, not only from search |
| Rejection without a reason refused. Name equal to the description accepted | covered | TRN-R4, TRN-R2 |
| Refusal codes NOT_ASSIGNED, NAME_LENGTH, SUPPLIER_NO_LENGTH, REASON_REQUIRED | covered | TRN-R1 to TRN-R4 |
| 8.3 one pure rule through the shared component on listed pages | covered | Section 5.6 and section 9. Every listed page imports `MaterialSearch` or its hooks |
| 8.3 fields searched, approved names only | covered | TRN-R21 |
| 8.3 normalisation | covered | TRN-R23 |
| 8.3 every word, any order, one field | covered | TRN-R23 |
| 8.3 typo: a word of 5 or more characters may carry one typo; "emulsens 200" finds "Emulsense 200" | changed | TRN-R24. The 5-letter test is on the field word. "emulsens 200" ranks as a part word, rank 2, not a typo (Q7) |
| 8.3 ranking exact, full word, part word, typo | covered | TRN-R25. The code adds the tie rule: the earlier field wins |
| 8.3 match shown, with the supplier's name for a trade name | changed | TRN-R26. A supplier reads "your trade name" with no supplier name |
| 8.3 scoping, own names, entry bound to one supplier | covered | TRN-R22 |

## 12. Open questions

| ID | Question or finding | Where |
|---|---|---|
| Q1 | The source of the supplier and material assignment that gates NOT_ASSIGNED is not named in a decision file. The code accepts a pair from any of the sample lists of supply assignments, relationships and forecast lines. Decide whether production uses one source. The handover lists EORD and EINA as open. Owner direction 2026-12-03: the assignment comes from the generated PO. Which POs count is INV Q20. | TRN-R1, TRN-R16 |
| Q2 | The source of PTI's description is not named in a decision file. The handover names MMI013. | TRN-R17 |
| Q3 | The hub clock gave `decidedAt` 2026-08-31 on a record submitted 2026-09-20 (run). Production needs the server clock. Confirm that a decision time may never precede the submission time. | TRN-R11 |
| Q4 | Code looks wrong. When a supplier submits and PTI then loads a name for the same pair, the supplier row shows only the loaded name. The awaiting name sits in history but the cell hides it. Run: latest and approved are both smn-0006 while smn-0005 awaits. The cell logic was read, not rendered. | TRN-R18 |
| Q5 | A thrown `NOT_FOUND` or `SCOPE_DENIED` shows no toast on approve, reject and submit. Those calls await the mutation with no catch. Read in code, not rendered. The load panel does report thrown codes. Confirm the error display. | `src/pages-v2/materials/BuyerTradeNames.jsx:85` |
| Q6 | The load summary counts a repeated identical row in one file as new. The target treats it as no change. "Unchanged" is computed before the run. Read in code, not run. | `src/pages-v2/materials/BuyerTradeNames.jsx:187` |
| Q7 | The handover says "emulsens 200" is a typo match. The code ranks it as a part word, rank 2. The typo rule tests the field word length, and the typed word may be shorter. AC-04 still holds. | TRN-R24 |
| Q8 | MR-3 marks BR-03 to BR-06 [Proposed]. REQ-E08-06 marks them [Owner, 2026-09-29]. This document follows REQ-E08-06. Confirm. | `docs/supplier-hub/SUPPLIER-HUB-REQUIREMENTS.md:1482` |
| Q9 | `isAssignedMaterial` does not test the material master, but the supplier list does. A pair outside the master would accept a name and not list it. No such pair exists in the sample data (run). | `src/services/data/mock/inventoryReadModel.js:109` |
| Q10 | A supplier may submit a name identical to its approved name or to PTI's description. A new awaiting record results (run). The requirement settles only the description case. | TRN-R2, TRN-R9 |
| Q11 | The `admin` role holds both the submit and the review atom by derivation (run). Confirm that no person may submit and approve their own name. | Section 3 |
| Q12 | The cascade runs after the source write, inside a catch. A failed replace could leave two approved names for a pair without any signal. Production needs the replace atomic with the source write. | `src/services/transitions/dispatcher/createDispatcher.js:575` |
| Q13 | The handover section 10.2 lists "Trade name as PO text (to confirm)". REQ-E08-06 says nothing goes to SAP. The two conflict until the owner rules. | Section 10 |
| Q14 | No trade name page sends an idempotency key. A double submit makes two records, and the second replaces the first. Decide whether production needs a key for submit and load. | `src/services/query/commandHooks.js:1788` |
| Q15 | The search runs in the browser over the whole name list. Decide whether production searches on the server. | Section 10 |
| Q16 | The To do row for trade names is [Proposed] under BL-362 (`docs/supplier-hub/BACKLOG.md:211`). UCX-PD24, named in the code, is a duty row in `docs/supplier-hub/research/USE-CASE-EXPERIENCE-REVIEW-2026-11.md:532`, not a ruling. Confirm the row. | TRN-R19 |
