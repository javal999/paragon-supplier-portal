# Council review: the demand and ROP feedback requirements, 2026-11-27

This is the review file. It is kept separate from the deliverable it improved. The deliverable is `SC-HUB-DEMAND-ROP-FEEDBACK-REQUIREMENTS-2026-11.md`; this file records the framed question, the five advisor responses, the five peer reviews, the chairman's verdict, and the verification the council prompted.

- **Reviewed at:** `docs/drf-2026-11`, commit `ffe8c2e0`, base GitLab `main` `7739e38b`.
- **Method:** five independent advisors, then five anonymous peer reviews, then one chairman synthesis.
- **Anonymization:** the peer reviews saw Response A = Executor, B = Expansionist, C = Contrarian, D = First Principles Thinker, E = Outsider.

---

## 1. Framed question

> Evaluate a proposed set of 39 product requirements (DRF-1 to DRF-39) and 10 open decisions (DRF-D1 to DRF-D10) for the Paragon Supplier Hub. They come from the Material Planning team's working workbook ("Coret-coret demand ROP") after using the prototype. Judge whether each makes sense, what should be adjusted, and what implementation risks the rows carry. The product is an in-memory React SPA prototype. Supplier user testing starts in the first week of December 2026 (today is 2026-11-27). The backlog already holds 373 items; many demand/ROP features are built. The document is [Proposed]; backlog rows BL-374 to BL-422.

Advisors could read the requirements, `BACKLOG.md`, `BUILD-GAP.md` and `DECISION-GUIDE.md` in the same folder.

---

## 2. Advisor responses

### The Contrarian

No row survives contact with the goal. The supplier test starts in four days. Twelve PTI rows (DRF-12 to 14, 22 to 29, 39) and nine engine rows (DRF-30 to 38) sit outside that test, yet they carry the largest builds. Freeze supplier-facing scope now and rule the rest after December.

The set also hides work. DRF-14 (BL-397), DRF-20 (BL-403) and DRF-22 (BL-405) read as "Answer" but need tips, copy, i18n and tests. They are builds. Six of the eight "My calls" (DRF-3, 5, 9, 16, 20, 34/35) change what gets built, so they are decisions dressed as interpretations. Do not let them ride in on a bulk approval.

Four rows duplicate built behaviour. DRF-31 (BL-414) re-asks the strategic buffer BL-339 shipped with an event calendar. DRF-33 (BL-416) re-asks a formula BL-339 built and BL-340 tipped. DRF-37 (BL-420) places figures BL-196 already computes. DRF-11 (BL-394) collapses to reusing WeekGrid (BL-170). Make these verify rows. A build row invites rebuilding.

Three rows cannot ship in an in-memory SPA. DRF-26 (BL-409) needs closed-alert history that a reload discards. DRF-29 (BL-412) needs the SAP interface BL-11 records as not built. DRF-34 and 35 (BL-417/418) need SAP and PIV tags the hub never reads. Keep all three as questions.

The dependency order is wrong for a Dec wave. D3 (BL-376) blocks DRF-2 (BL-385) and DRF-24 (BL-407). D4, D5 and D8 gate BL-396, BL-389 and BL-408. Answer those four decisions before any supplier wave. DRF-30 (BL-413) is the trap. D2, D9 and D10 all block it, and it restates every ROP figure across DA grid, Capacity and Foresight. Do not open a wave with it.

### The First Principles Thinker

One artifact is doing two jobs. Section 3a–3d is a usability readout from a real team on a real prototype. It is cheap, dated, and useful before the December supplier test. Section 3e is the OSIP/SAP transformation model. It is blocked on PIV/RND tags, ZZCategory 06, the SAP PR interface, and rulings the hub cannot make. Fusing them gives "the tab needs a purpose line" (DRF-22) the same [Proposed] status as "the engine recommends a PIPO quantity" (DRF-34). Split the ruling. Accept the supplier-surface rows. Move section 3e and DRF-29 to the transformation register. Hold BL-412 to BL-421 until that split is ruled.

Compress the prototype set. Merge DRF-5 into DRF-7 and DRF-6 into DRF-8. Each pair is one form and one template revision. Merge DRF-13/14/15 into one linked lifecycle chain, because they build the same six steps three times. Fold DRF-20/22/23/39 into one explainer pass. DRF-11 should reuse WeekGrid's pinned column (BL-170), not build a second freeze.

Three dependencies are wrong. DRF-2 names DRF-D3, but its real blockers are DRF-D9/D10 and the fallback for unclassified materials. DRF-25 also blocks on D3, not only DRF-D8. DRF-33 hides an unruled operator precedence, (B−A)×4 or B−(A×4), with no decision ID. Make it DRF-D11 before the formula lands. DRF-36 makes "reschedule the PO" and "cancel the PO" page actions. Lifecycle verbs and authority live in services/transitions, below the mock. A page button is a rule the backend skips. Name the verb and the seat. DRF-6, DRF-8 and DRF-19 add durable-looking write state to an in-memory app. Label it session-only in the surface and the test script, or defer. DRF-31 numbers itself before its own duplicate check against BL-339. Check first, then number.

### The Expansionist

The council reads 39 requirements as support tickets. The upside is larger.

1. This document doubles as your December test script. Q SCHUB holds 29 numbered questions with View and Tab columns. Run them verbatim during the supplier testing week. DRF-4, DRF-15, DRF-22, DRF-23 and DRF-39 are already "where is this control" probes. One artifact, two uses, no extra cost.
2. DRF-2 (BL-385) is the pivot the list undervalues. Engine-pushed, read-only ROP deletes supplier-typed data. That turns Supplier Stock into a read surface of the plan. Sequence it first, not last.
3. Merge the PO-story trio. DRF-13 (BL-396), DRF-15 (BL-398) and DRF-4 (BL-387) describe one missing narrative. A single "PO journey" strip answers all three at a third of the cost.
4. DRF-21 (BL-404) carries the highest adoption upside in the set. It formalises the weekly LTP reconciliation the team already runs by hand (Logic OSIp, W40–W44). Build it before any cosmetic row.
5. DRF-26 (BL-409): build the action ledger now and leave the AI out. Closed-alert outcomes compound into every future recommendation feature.
6. DRF-36 (BL-419) is the only requirement that produces a savings number. That number funds the next build wave.

Drop nothing. Re-sequence: DRF-2, DRF-21, the PO trio, then the remainder.

### The Outsider

Three kinds of work share one label, and only one kind belongs in a ruling now. Supplier-visible rows (DRF-1, 4, 5, 11, 15, 16, 18, 20, 22, 23, 39) are what a December supplier tester will actually touch, and most are label or copy changes. Engine and model rows (DRF-2, 24, 30 to 38) have no supplier surface. A tester cannot see DRF-30. Rule these groups separately.

Five rows cannot be built in a fixture SPA at all. DRF-29 (BL-412) needs the SAP interface, and BL-11 is ruled but unchecked and unbuilt. DRF-34 and DRF-35 (BL-417, BL-418) need PIV, RND and SAP master tags. DRF-38 (BL-421) is a PIV tagging action. DRF-26 (BL-409) needs alert history that does not exist. Record these as feed dependencies, as section 5 already treats the SAP master-data items. Do not enter them as builds.

DRF-30, DRF-32 and DRF-33 change the same engine model and all wait on DRF-D1, DRF-D9 and DRF-D10. Merge them into one batch. DRF-31 may already be built as the BL-339 CNY and Typhoon buffers, and the row admits a confirmation is outstanding, so it is not a Build yet. DRF-33 is a confirmation first and a build only if the workbook example fails to reproduce.

Priorities run backwards. DRF-14, DRF-20, DRF-22 and DRF-23 are answer rows that every tester needs, so they go first. DRF-3 (BL-386) rests on an unresolved [My call] about what "download request" means. Do not build a control on that guess. DRF-D3 blocks DRF-2 and DRF-24 together, so rule it first. DRF-D6 changes what a supplier is asked, yet it is the one decision with no build row.

Adjust before ruling: split the list in two, reclassify the five blockers, merge the engine triple, and state which rows a December supplier tester can see.

### The Executor

Nine rows can ship before the December supplier test. The window is one to three working days. The other rows are engine work or open decisions.

Ship now, because they change copy, tips or layout on pages a tester touches: BL-384 (DRF-1), BL-388 (DRF-5), BL-394 (DRF-11), BL-399 (DRF-16), BL-401 (DRF-18). Add BL-385 (DRF-2) as a read-only field only. Add the answer-only rows BL-397 (DRF-14), BL-403 (DRF-20) and BL-405 (DRF-22).

Freeze the rest behind the decisions. Five decisions block near-term builds: D3 (BL-376) blocks BL-385 and BL-407. D5 (BL-378) blocks BL-389. D8 (BL-381) blocks BL-408. D7 (BL-380) blocks BL-422. D4 (BL-377) blocks BL-396. Rule these five first. The other five decisions touch engine rows only, so they can wait.

Merge and drop. BL-396 and BL-398 overlap. One PO strip answers DRF-13 and DRF-15. Drop BL-409 (DRF-26) because no closed-alert history exists to draw on. Defer BL-412 (DRF-29), BL-417 (DRF-34) and BL-418 (DRF-35) because the SAP interface and tag feeds do not exist. A fixture flag would show fake data as real. Check BL-414 (DRF-31) against BL-339 before it stays a row. Run BL-416 (DRF-33) as verify-first. The formula is ambiguous between x4 weeks inside or outside the bracket, and the workbook example must reproduce before any build.

Keep BL-413, BL-415, BL-419 and BL-420 (DRF-30, 32, 36, 37) for after the test. They are multi-day engine changes with no supplier-testing payoff.

Risk: the owner cannot rule 49 items at once. Hand the owner three lists: ship-now, answer-only, and decision-gated.

---

## 3. Peer reviews

### Peer review 1

1. D is strongest, narrowly ahead of A. D finds the document's fault line: 3a–3d is a cheap usability readout, 3e a blocked transformation model. Only D names the missing decision (formula precedence needs DRF-D11), adds the second blocker on DRF-25, and flags the session-only write state testers will misread. It also catches the repo rule: reschedule and cancel belong in services/transitions, not page buttons. A gives the most executable ship list. But it marks D6 engine-only when D6 is supplier-facing with no build row. It also drops D5's second blocked row, BL-400.
2. B has the biggest blind spot. "Drop nothing" ignores the test-week window, the blocked SAP and tag rows, and every decision gate. B sequences DRF-2 first despite D3. It puts multi-day DRF-21 and a ledger ahead of copy fixes that could land this week. Its "support tickets" framing misreads DRF-30–38, which come from model sheets, not team questions.
3. All five missed provenance. None reports re-verifying cited rows (BL-339, BL-340, BL-170) against BACKLOG.md or code. C cites BL-196 with no source. None confirms BL-374–422 are still free. C and E demote rows on those unverified citations.

### Peer review 2

1. Strongest: E. It sorts the set by what a December tester can see. It reclassifies five rows as feed dependencies, including DRF-38, which no other response isolates. It catches the orphan decision DRF-D6 and the unresolved [My call] under DRF-3. It closes with four edits before ruling. D is a close second on implementation risk. It alone names DRF-36's PO verbs bypassing services/transitions and the session-only write state. A is best on sequencing.
2. Biggest blind spot: B. It re-ranks 39 rows and ignores all ten decisions and the fixture SPA. "Build the action ledger now" (DRF-26) needs alert history a reload discards. DRF-29, 34 and 35 need SAP feeds BL-11 records as unbuilt. "Drop nothing" puts fake engine data in front of suppliers.
3. All five missed the test script. B would run the Q SCHUB questions verbatim. A, D and E would ship copy and label changes in the same week. Those questions ask where controls are, so the answer key goes stale mid-test. None of the five states a verification result for the claimed duplicates (BL-339, BL-170, BL-196). Fix the seed and script first, then rule rows.

### Peer review 3

1. D is strongest. It splits the document at its real seam: sections 3a–3d are a usability readout, 3e is the transformation model. Its technical catches match this repo: lifecycle verbs belong in services/transitions, WeekGrid already pins its column, and in-memory writes need session-only labels. It names the unowned decision too: operator precedence, DRF-D11. A is the most concrete on December. C has the best governance catch: answer rows still need copy, i18n and tests.
2. B has the biggest blind spot. It sequences DRF-21 (size L) first and says "drop nothing" without checking one blocker, size or the test week. DRF-2 waits on unruled D3. Its savings claim for DRF-36 appears nowhere in the source.
3. All five miss the path to the tested build. Production deploys from the GitHub mirror, synced only on the owner's word, not from GitLab main. No response sets that date or freezes the tested SHA. None names the decision owners the document assigns (Material Planner, Supply Lead, IT, Logistics Operations). That deadline is not the product owner's to set.

### Peer review 4

1. D is strongest. It splits the document by job before any ruling. It repairs named dependencies: DRF-2 blocks on D9/D10, not D3, and DRF-25 also blocks on D3. It catches DRF-36's page-level lifecycle verbs against the real rule that transitions live below the mock (src/services/transitions exists). It converts DRF-33's unruled operator precedence into DRF-D11. Every fix is buildable.
2. B has the biggest blind spot: feasibility. It says drop nothing and puts DRF-2 and DRF-21 ahead of a test that starts within days. It ignores the in-memory limit behind DRF-26, the SAP and PIV feeds behind DRF-29, DRF-34 and DRF-35, and all ten decision gates. It also misreads a planner workbook as a supplier test script.
3. All five missed the population mismatch. The workbook records Material Planning planners. The December test runs suppliers. None states which rows a supplier can answer, so B's and D's reuse of the questions as a supplier script is unsafe. None names an owner or a date for DRF-D1 to DRF-D10, so "rule first" has no deadline. None sets the build-freeze date for the December test.

### Peer review 5

1. Strongest: A. It alone converts judgment into a dated plan. It ships nine rows sized to the three-day window. It orders five decisions by what each unblocks. It makes merge, drop and verify calls. It names the ruling-overload risk and fixes it with three lists. Its contested calls match the majority: BL-409 cannot ship (C, E), the PO rows merge (B, D), BL-414 checks BL-339 (C, D, E). D finds the deepest single defect: DRF-36 puts lifecycle verbs in a page, bypassing services/transitions. E has the cleanest split. Neither sequences the week.
2. Biggest blind spot: B. It says drop nothing. It builds DRF-26 on alert history that A, C and E call absent. It ignores the SAP blockers on DRF-29, DRF-34 and DRF-35. It puts engine work first, and that work cannot land by Dec 1. It has no risk section. Its workbook-as-test-script reuse is the one real contribution.
3. All five missed: population and protocol. The DRF rows are internal Material Planning feedback. December testers are suppliers. No response asks whether internal feedback predicts supplier behavior. None pins the build under test, records what each tester saw, or makes the new copy a probe in the script.

---

## 4. Chairman synthesis

### Where the Council Agrees

The document is a sound register, not a ruling batch.

1. Split the 49 rows. Every advisor sorted them, even the one who said drop nothing.
2. Section 3e belongs to the OSIP/SAP transformation model. DRF-30 to DRF-38 wait on D1, D2, D9, D10 and the PIV/RND and SAP feeds. BL-11 is ruled, not built.
3. Five rows need inputs the hub lacks: DRF-26 needs alert history, DRF-29 needs SAP, DRF-34/35 need tag feeds, DRF-38 needs PIV tagging. Record them as external dependencies.
4. DRF-31 and DRF-33 need verification. BL-339 built model A buffers and an event calendar, and BL-340 built the tips. DRF-37 is display work because BL-196 computes both ROP figures.
5. Merge DRF-13 and DRF-15 into one PO story.
6. Answer rows still cost code: DRF-14, DRF-20 and DRF-22 need copy, tips, i18n and tests.

### Where the Council Clashes

1. Drop nothing versus freeze. B says drop nothing and sequence DRF-2, DRF-21 and the PO trio. A, C and E put the December test first. It starts in four days. They split because the document mixes a readout with a transformation model. B fails on feasibility: DRF-21 is a new tab and the engine cannot land by 1 December. Keep its workbook checklist and PO-story merge.
2. Ship a wave or freeze now. A ships nine rows in one to three days. C freezes supplier scope now. The test needs a stable build and matching script. Ship one wave by Monday, then freeze.
3. DRF-2 now or later. A and B would ship it now. C and D say it is gated but disagree on which decision. The document conflicts: DRF-2 calls D3 the no-ROP fallback, and D3 asks the coverage horizon. Repair that. Ship a display beside the field. Remove the field only after the fallback is ruled.
4. DRF-36. B claims it produces a savings number. The source has none. The actions are real: sapChangeMarkFlow and poCancellationFlow exist in src/services/transitions. Dispatch the alert through those verbs, not a page button.

### Blind Spots the Council Caught

1. Provenance. No advisor re-verified the cited rows. I checked: BL-339, BL-340, BL-196, BL-170 and BL-373 hold. BL-373 was the top id, so BL-374 to BL-422 are correctly allocated. C's DRF-37 call holds as a display row, not a duplicate.
2. Population mismatch. Q SCHUB records Material Planning feedback on PTI and Supplier. December testers are suppliers. Only Supplier-view rows predict supplier behaviour. E's supplier list wrongly includes DRF-22, DRF-23 and DRF-39, which are PTI pages, and misfiles DRF-2 as engine-only. A's ship list includes PTI rows DRF-14 and DRF-22.
3. Deploy and freeze. Production builds from the GitHub mirror, synced on the owner's word. No advisor named the tested SHA or freeze date.
4. Decision ownership. D1 to D10 belong to the Material Planner, Supply Lead, IT and Logistics Operations. The product owner cannot rule them alone.
5. Script staleness. Fixing Q SCHUB's controls makes answers stale. Fix the seed and script first.

### The Recommendation

Most rows make sense as product changes. The set does not make sense as one approval. Rule `SC-HUB-DEMAND-ROP-FEEDBACK-REQUIREMENTS-2026-11.md` in three tranches.

Ship for the December test: DRF-1, DRF-4, DRF-5, DRF-16, DRF-18 and DRF-20. Add DRF-2 as a read-only display beside the field. These are small supplier-page changes. Ship DRF-14, DRF-22 and DRF-23 as PTI copy if time remains.

Send D3, D5, D6 to their owners now. They touch supplier surfaces. Send D4, D7 and D8 with the PTI copy. Send D1, D2, D9 and D10 with the engine block. Build nothing that depends on them. Add DRF-D11 for formula precedence, plus the no-ROP fallback as a decision.

Hold DRF-26, DRF-29 and DRF-30 to DRF-38 in the transformation register. Convert DRF-31, DRF-33, DRF-37 and DRF-11 to verify-first. DRF-11 may already be built. Dispatch DRF-36 through the existing transition verbs. Mark DRF-6, DRF-8 and DRF-19 session-only in the surface and script.

### The One Thing to Do First

Freeze the December test build. Ship the supplier wave by Monday 30 November. Get the owner's word to sync that SHA to GitHub and deploy. Change no code during test week.

---

## 5. Verification log

The peer reviews flagged every cited row as unverified. The orchestrator checked each against `main` at `7739e38b` and the code in the worktree.

| Claim | Check | Result |
|---|---|---|
| BL-374 to BL-422 are free | `grep -oE "BL-[0-9]+" BACKLOG.md` on main, plus the GitLab MR list | Highest id is BL-373; zero open MRs. Free held |
| BL-339 built model A buffers and an event calendar | Read the BL-339 row | Holds: "the event calendar with its ADM page", CNY and Typhoon |
| BL-340 built the protection buffer tip | Read the BL-340 row | Holds: TL-D41 and TL-D42 texts, merged `b0bc84d6` |
| BL-196 computes ROP Order and ROP Fisik | Read the BL-196 row | Holds: ROP Order, ROP Fisik, supplier ROPs, Max, by level |
| BL-170 pins the WeekGrid label column | Read the BL-170 row and `WeekGrid.jsx` | Holds: sticky label column, 220 px |
| DRF-11 may already be built | Read `BuyerStockSimulation.jsx` | Holds, and stronger than the council knew: the header is frozen and Material and Supplier are pinned (lines 271-277), from the 2026-11-10 feedback |
| DRF-37 is display work | Read `Foresight.bl233.page.test.jsx` | Holds for the PTI Safety stock page, which labels both figures; the Foresight commitment view is the gap |
| DRF-36's actions have existing verbs | List `flows/` and grep the verb ids | Holds: `t_pocancel_request` in `poCancellation.flow.js`, `t_sapchange_mark` in `sapChangeMark.flow.js`. `purchaseOrder.flow.js` has no reschedule or cancel verb |
| The December test runs suppliers | The workspace tracker and `SUPPLIER-USER-TEST-KIT-2026-12.md` in the repo | Holds: the test kit is the supplier test; the workbook is planner feedback |

---

## 6. What changed in the deliverable

The review's conclusions are in the deliverable, with no trace of the review inside it.

- **Population, new section 2a:** the workbook authors are planners; the December test runs suppliers; PTI rows do not predict supplier behaviour.
- **Ruling groups, new section 8:** the three tranches, the six set-wide risks, and the freeze-by-Monday recommendation.
- **DRF-11:** reclassified as already built, with the file and line cited.
- **DRF-31, DRF-33, DRF-37:** verify-first, against BL-339, BL-340 and BL-196.
- **DRF-2:** blockers corrected to D3, D9, D10 and the no-ROP fallback; the read-only display ships first.
- **DRF-36:** the reschedule and cancel actions become the existing commands, with named seats.
- **DRF-6, DRF-8, DRF-19:** marked session-only in the surface and the script.
- **DRF-13 and DRF-15:** one PO story; BL-398 merged into BL-396.
- **DRF-3:** blocked by a one-line confirmation of the "download request" meaning.
- **New decisions:** DRF-D11 (protection buffer operator precedence, BL-423) and DRF-D12 (no-ROP fallback, BL-424).
- **Dependency corrections:** DRF-25 now names D3; DRF-2 names D9 and D10.
- **Section 7:** each row now carries a surface (Supplier, PTI, Engine, Team) and a ruling group.
