// ─────────────────────────────────────────────────────────────────────────────
// THE DECLARED PRESENT, AND THE PER-FAMILY ANCHORS — `FIXTURE-PRESENT-01` (d).
//
// ⚠️ **THE FIXTURE SET HAD AN IMPLICIT "NOW" THAT NOTHING OWNED, NOTHING
// DECLARED, AND NOTHING MOVED.** `FIXTURE-PRESENT-01` (`docs/findings.md`, split
// out of `2e-c-6-FIND-01` on #157) named the question and four options. This
// module is option **(d)** — declared intent plus a computed literal — ruled
// 2026-09-08 after (a), (b) and (c) were each eliminated on measurement:
//
//   (a) ONE frozen present for the whole tree. **Not buildable.** The families'
//       coherent windows do not share a common instant — the intersection is
//       EMPTY BY FIVE DAYS (derived below). One present would make one family
//       permanently false to serve another.
//   (b) A ROLLING present read from the wall clock at fixture load. **Ruled out
//       twice.** `2e-c-6-FIND-01` rejected it because a clock read inside seed
//       data makes every spec that reads a fixture time-dependent; and it fails
//       WHERE NOTHING COULD SEE IT — every fixture is a module-scope `const`, so
//       it resolves at IMPORT, while `usePinnedDemoClock`'s `Date` proxy installs
//       in `beforeEach`. 205 specs would go time-dependent with no instrument
//       able to notice.
//   (c) PERIODIC MANUAL RE-ANCHOR of the literals. **Rejected by ruling.** Moving
//       one cluster widens the gap to the others; moving everything to one date
//       invents a coherent past that never existed.
//
// ── THE SHAPE ───────────────────────────────────────────────────────────────
//   ONE declared present `P`. Each family declares its OWN anchor `A` — the
//   instant that family's rows were authored for. Its dates are shifted by
//   `P − A` at module load, so the family reads as though today were `A`.
//
//   The algebra, which is why per-family anchors work where one present cannot:
//
//       resolved = date + (P − A)     ⇒     daysUntil(resolved, P) = date − A
//
//   **`P` CANCELS.** Every family's internal clock-derived state is decided by
//   its own anchor alone, so no family is ever bent to serve another's. That is
//   the whole reason the empty intersection is not a blocker: it is the thing
//   per-family anchors exist for.
//
// ── ⚠️ WHAT `P` STILL DECIDES, BECAUSE IT DOES NOT CANCEL EVERYWHERE ────────
//   (1) Comparisons against the ABSOLUTE CLASS below — dates that are facts
//       about the world and never shift. `AI-NIAC-6612` (`mockShipments`) is
//       authored to flip `SATISFIED → SCHEME_INVALID` on the BPJPH mandate with
//       no date on the document changing; `P` is what puts the demo before or
//       after that.
//   (2) Any CROSS-FAMILY date comparison. Families that reference each other
//       must therefore SHARE an anchor — which is exactly what `contract` and
//       `obligation` now do, because obligations name contract ids. A pair that
//       shares an anchor is only as free as the INTERSECTION of their windows,
//       never as free as either alone.
//
// ── ⚠️ THE PRESENT IS FROZEN, AND THE BUMP IS A RULING ──────────────────────
//   `DECLARED_PRESENT` never reads a clock. It moves when the operator rules it
//   and not otherwise: **one edit to `MANDATE_LEAD_DAYS`, visible in a diff.**
//   It is deliberately NOT a schedule and NOT a gate — a present that moves on
//   its own is option (b) wearing this module's name.
//
//   Between bumps the wall clock drifts away from `P`, and each family tolerates
//   that drift only as far as its own window allows. **NO TOLERANCE FIGURE IS
//   RESTATED HERE** (`FLOOR-IN-PROSE-01`): the sentence that stood in this spot
//   named two, and BOTH were wrong within one batch — one because the rounding
//   rule overstated it, the other because the family it called "deferred" is
//   anchored two paragraphs below. Read `toleranceDays` off `FAMILY_ANCHORS`;
//   the gate re-derives every one of them from the windows each run.
//
//   The family that will ask for a re-anchor FIRST is whichever carries the
//   smallest `toleranceDays` — derive it, do not remember it.
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// ⚠️ `sdcClock` — DISPOSITION: **RETIRED ONTO THIS PRESENT.** There is now ONE
// declared present in shipped code.
//
// `SDC_SIMULATED_NOW` (`services/sdc/clock.js`) was a second frozen present at
// 2026-08-25 — the precedent this module generalises. It now READS
// `DECLARED_PRESENT`, exactly as the five `TODAY` pins were retired here.
//
// ── ⚠️ AND IT WAS DONE BY MOVING `P`, NOT BY MOVING THE SDC FIXTURES ────────
//   The SDC family's COHERENT WINDOW was derived by sweeping the clock day by
//   day across the lane's own 52 spec files: **2026-08-25 .. 2026-09-01**. Both
//   bounds are set by ONE line — `sa-0002` item A **seq 6**, release 2026-09-01
//   — from opposite sides of `ANTICIPATION_DAYS` (7): the nudge needs
//   `0 <= daysBetween(now, releaseDate) <= 7`.
//
//   `MANDATE_LEAD_DAYS` is 47 rather than 40 because `BPJPH − 47 = 2026-08-31`
//   sits INSIDE that window, so the clock retires with **no SDC fixture moved
//   and no assertion re-tuned**. Moving the family instead cost 8 assertions
//   across 4 files and shifted 58 literals; moving `P` cost one tautology.
//
// ── ⚠️ WHAT THIS BUYS AND WHAT IT COSTS — SAY IT PLAINLY ────────────────────
//   **`P` IS CURRENTLY PINNED BY A DEMO FIXTURE.** Re-author `sa-0002`'s seq 6
//   and the SDC window moves; `P` must move with it or the lane goes false.
//   That hostage is deliberate and it is VISIBLE: `fixturePresent.guard.test.js`
//   asserts `DECLARED_PRESENT` sits inside `SDC_WINDOW`, so the day the fixture
//   is re-authored the gate fires BY NAME rather than the demo quietly drifting.
//
//   **OPTION 1 IS FILED, NOT DISMISSED — and here is how to stop being hostage.**
//   Make `sdc` a real anchored family: give it `anchor: '2026-08-25'`, route
//   `sdc/fixtures.js` · `delivery/demoFixtures.js` · `delivery/demoFixturesScale.js`
//   · `channel/outboundFixtures.js` through `shiftFields`, and **`P` cancels out
//   entirely** (`daysUntil(date + (P − A), P) = date − A`), after which
//   `MANDATE_LEAD_DAYS` is free again and `SDC_WINDOW` stops constraining it.
//   It is hygiene, not a blocker, and it rides a later surface batch in that
//   lane. The cost when it comes: ~20 hardcoded `'2026-08-25'` literals across
//   14 spec files, which must be DERIVED rather than re-pinned.
//
// ── ⚠️ RETRACTED, QUOTED RATHER THAN DELETED (it was wrong, and it shipped) ──
//   This block previously read, and `fixturePresent.guard.test.js` repeated it:
//
//       "the calendar is read by the DELIVERY lane, which runs on
//        `SDC_SIMULATED_NOW`, and that clock is not anchored in this batch.
//        Moving the schedule while its clock stands still is the SDC-4
//        collision the `sdcClock` module exists to prevent."
//
//   **MEASURED FALSE.** `services/delivery` imports nothing from `mockContracts`
//   and no clock at all. Shifting contract + obligation + `START_DATE` with the
//   clock standing still broke 2 files / 11 tests, and `fixtures.integrity.test.js`
//   stayed GREEN — not one failure was a clock-vs-schedule collision. The real
//   coupling was `START_DATE` being a hand-maintained DUPLICATE of
//   `ctr-003.startDate`, plus ten hardcoded `eta` literals inside
//   `fulfillment.test.js`. The two families were then shifted together and the
//   damage was exactly additive (19 = 11 + 8, 6 files = 2 + 4): **zero
//   interaction.** The deferral was real; its stated reason was not.
// ─────────────────────────────────────────────────────────────────────────────

import { Q1_WEEK, q1Monday } from '@lib/datasetMode';
import { BPJPH_MANDATE_DATE } from './complianceProjection';

const MS_PER_DAY = 86_400_000;

/**
 * UTC midnight of a date-bearing string's DATE part.
 * @param {string} value
 * @returns {number}
 */
const dayMs = (value) => Date.parse(`${value.slice(0, 10)}T00:00:00.000Z`);

// ─────────────────────────────────────────────────────────────────────────────
// THE ABSOLUTE CLASS — dates that do NOT move with the present.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * ⚠️ **A DATE THAT MUST NOT MOVE IS AS MUCH A DECLARATION AS ONE THAT MUST.**
 *
 * These are facts about the world, not about the fixture set: shifting one would
 * silently reschedule a law. `fixturePresent.guard.test.js` asserts that every
 * member is absent from every family's shifted field list, so a future edit that
 * routes one of these through `shiftIso` goes red by name.
 *
 * `BPJPH_MANDATE_DATE` (GR 42/2024) is the sole member today and is imported
 * rather than restated — `BuyerCompliance` used to carry its own
 * `new Date('2026-10-17')`, a duplicate that would not have moved with the
 * constant. It now reads this one.
 * @type {Readonly<Record<string, string>>}
 */
export const ABSOLUTE_DATES = {
  BPJPH_MANDATE_DATE
};

// ─────────────────────────────────────────────────────────────────────────────
// THE DECLARED PRESENT
// ─────────────────────────────────────────────────────────────────────────────

/**
 * ⚠️ **THE DISTANCE IS DATA, NOT A COINCIDENCE.**
 *
 * The declared present is expressed as a lead time on the BPJPH mandate because
 * that is the ONE date this platform must genuinely reason about — every other
 * date in the tree is now relative. Forty days puts the demo INSIDE the run-up:
 * the mandate is ahead and actionable, which is the state the halal lane exists
 * to show, rather than the aftermath, where the decision has already been taken
 * out of the buyer's hands.
 *
 * **To move the demo across the mandate, change this number and nothing else.**
 * A negative value puts the present after the mandate; that is the intended way
 * to demonstrate the scheme retirement, and it is a one-line ruling.
 *
 * ⚠️ **47, NOT 40 — AND THE SEVEN DAYS ARE LOAD-BEARING.** `BPJPH − 47` is
 * 2026-08-31, which sits inside `SDC_WINDOW` below. That is what let the SDC
 * loop's separate present retire onto this one without moving a single SDC
 * fixture. **This number is NOT free while `sdc` remains unanchored** — the
 * guard pins `DECLARED_PRESENT` inside `SDC_WINDOW`, so raising or lowering it
 * past that boundary goes red by name rather than quietly falsifying the lane.
 * Anchoring `sdc` (see the disposition note above) is what makes it free again.
 */
export const MANDATE_LEAD_DAYS = 47;

/**
 * ⚠️ **THE SDC LOOP'S COHERENT WINDOW — the constraint on `MANDATE_LEAD_DAYS`.**
 *
 * `sdc` is the one family that is coherent WITHOUT being shifted, because `P`
 * was moved to meet it instead. It therefore has a window and no anchor, which
 * is the exact inverse of every family below.
 *
 * Derived empirically, not from a predicate anyone invented: `SDC_SIMULATED_NOW`
 * was swept day by day over the lane's own 52 spec files and the green band was
 * 2026-08-25..2026-09-01. Both edges are `sa-0002` item A seq 6 (release
 * 2026-09-01) against `ANTICIPATION_DAYS` — 7 days before it, and the day
 * itself. `chase/deliveryChase.js` is where that rule lives.
 * @type {readonly [string, string]}
 */
export const SDC_WINDOW = ['2026-08-25', '2026-09-01'];

/**
 * The declared present (`YYYY-MM-DD`). Frozen. Never reads a clock.
 * @type {string}
 */
const SAMPLE_PRESENT = new Date(dayMs(BPJPH_MANDATE_DATE) - MANDATE_LEAD_DAYS * MS_PER_DAY)
  .toISOString()
  .slice(0, 10);

/**
 * The present of this page load: the one above, or the Monday of the chosen
 * week when the Q1 2027 data set is open (`lib/datasetMode.js`).
 */
export const DECLARED_PRESENT = Q1_WEEK === null ? SAMPLE_PRESENT : q1Monday(Q1_WEEK);

// ─────────────────────────────────────────────────────────────────────────────
// THE PER-FAMILY ANCHORS
// ─────────────────────────────────────────────────────────────────────────────

/** Every fixture family that carries a shifted date. */
/**
 * @typedef {| 'supplierDocument'
 *   | 'shipment'
 *   | 'goodsReceipt'
 *   | 'inventory'
 *   | 'contract'
 *   | 'obligation'
 *   | 'invoice'
 *   | 'purchaseOrder'} FixtureFamily
 */

// ─────────────────────────────────────────────────────────────────────────────
// ⚠️ `contract` AND `obligation` ARE NOW ANCHORED, AND THEY SHARE ONE ANCHOR.
//
// **They must share it: obligations name contract ids**, so a due date and the
// contract it hangs off are a CROSS-FAMILY comparison, and those are exactly the
// comparisons `P` does not cancel for. Two anchors would silently re-time every
// obligation against its own contract.
//
// The shared anchor is the MIDPOINT OF THE INTERSECTION of the two windows,
// re-derived from the raw literals rather than inherited:
//
//     contract     2026-03-17 .. 2026-06-05   (bound early by ctr-007, late by ctr-008)
//     obligation   2026-05-17 .. 2026-06-01   (bound early by obl-007a, late by
//                                              obl-003a / obl-004a / obl-010c)
//     ∩            2026-05-17 .. 2026-06-01   → midpoint 2026-05-24, ±7 days
//
// ⚠️ **THE CONTRACT WINDOW HAS BEEN RE-DERIVED TWICE, AND THE SECOND TIME IT
// GOT NARROWER BECAUSE THE TREE GOT A REAL CLASSIFIER.**
//   · #319 declared `2026-05-17 .. 2026-06-05`, from five authored "bands" that
//     no shipped code implemented.
//   · #320 corrected the early edge to `2026-03-17` by deriving from the two
//     predicates that actually read `endDate` against a clock — `matchesGroup`'s
//     0..90 band and `expiryTone`. Both were page-local, and the rule they made
//     falsifiable was the WEAKEST one they jointly implied.
//   · TODAY it is `2026-05-16 .. 2026-06-04`, and it is derived from the SHIPPED
//     rule: `contractDisplayStatus` (`services/data/contractExpiry.js`) checked
//     against the fixture's own section ladder. That is the `documentExpiry`
//     treatment finally available to contracts, and it is TIGHTER (20 days, not
//     81) because a real classifier makes a stronger claim than the weakest rule
//     two page-local predicates imply. Bound at the early edge by ctr-007
//     (reads Active one day sooner) and at the late edge by ctr-008 (reads
//     Expired one day later).
// **The intersection is unaffected in all three cases** — obligation binds both
// of its edges — so `SHARED_CONTRACT_ANCHOR` is the same number for a third and
// better reason, and `toleranceDays` is still 7.
//
// **Corroboration from a second, independent instrument:** the retired
// `daysUntilExpiry` field back-solved 12 of 13 contract rows to 2026-05-20 —
// four days from the midpoint and comfortably inside the intersection. Two
// instruments, one neighbourhood.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * ⚠️ **ONE ANCHOR HELD BY TWO FAMILIES.** Named once so the two entries below
 * cannot drift apart in a later edit — obligations reference contract ids, and
 * two literals that must be equal are two literals that will one day differ.
 * The midpoint of `2026-05-17 .. 2026-06-01`.
 */
export const SHARED_CONTRACT_ANCHOR = '2026-05-24';

/**
 * The families that share `SHARED_CONTRACT_ANCHOR`, declared as data so the gate
 * can assert the sharing rather than trusting the two literals to match.
 */
export const SHARED_ANCHOR_FAMILIES = /** @type {const} */ (['contract', 'obligation']);

/**
 * The intersection those two are anchored on. `toleranceDays` for BOTH is half
 * of THIS, never half of either family's own window — the pair is only as free
 * as the narrower constraint they jointly satisfy.
 * @type {readonly [string, string]}
 */
export const SHARED_ANCHOR_INTERSECTION = ['2026-05-17', '2026-06-01'];

/**
 * `anchor`:  The instant this family's rows were authored for.
 * `window`: The family's COHERENT WINDOW — every origin at which all of its stored clock-derived states are true. `null` where the family stores no such state, in which case the anchor is derived some other way and `why` says how.
 * `toleranceDays`: How far the wall clock may drift from `DECLARED_PRESENT` before a stored state goes false.  ⚠️ **THE DISTANCE TO THE NEARER EDGE, NOT HALF THE WINDOW.** An anchor is rarely exactly centred (a window of even width has no integer midpoint), so `round(span / 2)` promises drift the family does not have — `supplierDocument` declared 41 while its early edge sits 40 days away. The edge that breaks FIRST is the only honest number, and for a SHARED anchor it is measured against the INTERSECTION rather than either own window.
 * `why`:  How the anchor was derived. Re-derived by the guard, never trusted from here.
 *
 * @typedef {{
 *   readonly anchor: string;
 *   readonly window: readonly [string, string] | null;
 *   readonly toleranceDays: number | null;
 *   readonly why: string;
 * }} FamilyAnchor
 */

/**
 * ⚠️ **EACH ANCHOR IS DERIVED FROM ITS OWN FAMILY. NO FAMILY IS BENT TO ANOTHER.**
 *
 * Where a family stores clock-derived states, the anchor is the MIDPOINT of its
 * coherent window — not an endpoint — because the present drifts between bumps
 * and the midpoint maximises the drift the family tolerates in BOTH directions.
 * @type {Readonly<Record<FixtureFamily, FamilyAnchor>>}
 */
export const FAMILY_ANCHORS = {
  // ⚠️ **THIS ANCHOR'S JUSTIFICATION CHANGED KIND, NOT VALUE.** The date is
  // untouched — every document renders exactly the dates it did — but what
  // EVIDENCES it is a different sort of claim, so the old one is quoted rather
  // than edited:
  //
  //     RETIRED: 'midpoint of the window on which all 8 dated documents agree
  //              with documentExpiry'
  //     and with it: "The late end is bound by doc-005 (ISO 9001, expires
  //     2026-11-09, stored 'Valid' — needs > 180 days). The early end by
  //     doc-202 (expires 2026-08-19, stored 'Expiring Soon')."
  //
  // That derivation compared each row's STORED status against the clock, and
  // the stored clock words are gone: `doc-001` and `doc-202` now hold `'Valid'`
  // (a declared flow state) so nothing outside the machine remains. **The old
  // evidence is not weakened — it is absent**, and an anchor evidenced by
  // something that no longer exists is an anchor evidenced by memory.
  //
  // ⚠️ **THE REPLACEMENT IS A STRICTLY STRONGER PIN, MEASURED.** The old
  // coherence test admitted **82 anchors** (2026-02-20 … 2026-05-12) — it
  // pinned a WINDOW and took the midpoint. The new oracle asserts the full
  // per-row map of what this anchor PRODUCES — both the shifted date and the
  // computed state, for all 8 dated rows — and **exactly one anchor produces
  // it.** The dates are what make it a pin: states alone are constant across
  // all 82, so a states-only oracle would sit silent for 81 of them.
  //
  // ⚠️ **AND SAY PLAINLY WHAT IT NO LONGER PROVES: AUTHOR INTENT.** The old
  // guard asserted the AUTHOR agreed with the clock — a second, independent
  // opinion, which is what made it an oracle in `obligation`'s sense. The new
  // one asserts the clock agrees with itself. It fails on three axes where the
  // old one failed on one (the classifier changing, the anchor moving, or a
  // raw date moving), and it cannot fail on the fourth: a re-authored date
  // that is WRONG but self-consistent now passes. That trade is the operator's
  // ruling, recorded here rather than discovered later.
  supplierDocument: {
    anchor: '2026-04-01',
    window: ['2026-02-20', '2026-05-12'],
    toleranceDays: 40,
    why: 'the sole anchor producing the declared per-row map of shifted dates and computed states (documentDisplayState at DECLARED_PRESENT); the window is the 82-day band the retired stored-status coherence admitted, kept as the record of what this family once solved for'
  },

  // No stored clock state to solve for. The anchor is EVIDENCED rather than
  // derived from states: three page-local `TODAY` pins all read 2026-05-20
  // (BuyerGoodsReceipt, BuyerShipments, BuyerInventory), and the retired
  // `daysInTransit` back-solve landed on the same day. Four instruments, one
  // date — which is why the pins could be retired onto it without moving a
  // rendered number.
  shipment: {
    anchor: '2026-05-20',
    window: null,
    toleranceDays: null,
    why: 'the three page-local TODAY pins and the retired daysInTransit back-solve all read 2026-05-20'
  },
  goodsReceipt: {
    anchor: '2026-05-20',
    window: null,
    toleranceDays: null,
    why: 'max(receivedDate) is 2026-05-20, identical to the page pins'
  },

  // ⚠️ Its own rows declare it: `lastUpdated` runs 2025-04-02..2025-04-06, a full
  // YEAR behind every other family. That is why inventory moves furthest here,
  // and why "refresh the fixtures" was rejected — a uniform shift would have left
  // this family a year adrift instead of four months.
  inventory: {
    anchor: '2025-04-06',
    window: null,
    toleranceDays: null,
    why: 'max(lastUpdated) — the family declares its own as-of date and nothing else does'
  },

  // ⚠️ ONE ANCHOR, TWO FAMILIES — obligations name contract ids, so the pair is
  // a cross-family comparison and `P` does not cancel across it. The value is
  // the midpoint of the INTERSECTION of the two windows, not of either alone.
  contract: {
    anchor: SHARED_CONTRACT_ANCHOR,
    // ⚠️ Contract's display states are COMPUTED as of 2026-09-08
    // (`contractExpiry.js`), so `clockDrift` reports this family `computed` and
    // never reads this window — it survives for the SAME reason obligation's
    // does: it is the range of presents over which the AUTHORED literals still
    // tell a coherent story, which is what the anchor is derived from. Bound by
    // ctr-007 early and ctr-008 late, against the shipped classifier.
    window: ['2026-05-16', '2026-06-04'],
    toleranceDays: 7,
    why: 'midpoint of the contract ∩ obligation intersection; own window bound by ctr-007 / ctr-008 against contractDisplayStatus'
  },
  obligation: {
    anchor: SHARED_CONTRACT_ANCHOR,
    window: ['2026-05-17', '2026-06-01'],
    toleranceDays: 7,
    why: 'the same shared anchor; this family BINDS both edges of the intersection'
  },
  // ⚠️ **THE WINDOW IS AN AUTHORED ORACLE, NOT A STORED STATE — THIS FAMILY
  // STORES NO CLOCK WORD AT ALL (law 0.5).** `Overdue` is computed at read
  // (`invoiceProjection.isOverdue`) and `DISPLAY_STATES` classes it
  // `computed-at-read`, so there is nothing here to compare a clock against in
  // `supplierDocument`'s sense. What the family DOES carry is the author's own
  // second opinion, stated twice in `fixtures/invoices.js`: the header — *"only
  // the invoices intended to be past-due carry a past `dueDate`; everything else
  // is future-due or already paid"* — and one row's own comment, *"Intended
  // OVERDUE demo row"*, on `inv-evo-0188`. That is `obligation`'s kind of
  // oracle: an opinion formed independently of the clock, which is what makes
  // disagreement with the clock evidence about the anchor.
  //
  // The window is the band of presents at which that intent holds, swept day by
  // day over the SHIPPED projection: the overdue set is exactly
  // `{inv-evo-0188}` AND no `paymentDate` is still to happen. Both edges are one
  // row each — early, `inv-evo-0188` itself (due 2026-06-04, so 06-05 is the
  // first day it reads overdue); late, `inv-msm-0224` (due 2026-07-10, the next
  // row to fall in).
  //
  // ⚠️ **AND THE BAND IS CORROBORATED BY AN INSTRUMENT THAT PREDATES IT.**
  // `test/demoClock.js` declared 2026-07-06 as *"the instant the fixture set was
  // authored for"* and four spec families have pinned it since. It lands inside
  // the swept window without having been used to derive it — two instruments,
  // one neighbourhood, exactly how `contract` and `obligation` were corroborated.
  //
  // ⚠️ **THE ANCHOR IS THE MIDPOINT AND IS DELIBERATELY *NOT* 2026-07-06.** The
  // declared instant sits 4 days from the late edge; the midpoint sits 17 from
  // the nearer of the two. Taking the declared instant would buy a demo that
  // goes false within a week of the next `P` bump, and the whole reason this
  // family is being anchored is that it had gone false already.
  // ⚠️ **THE LAST FAMILY THAT STILL CARRIED 2025 LITERALS.** Every PO in
  // `mockPurchaseOrders.js` was dated March–May 2025 while its own goods
  // receipts sat in 2026 and its invoices in mid-2026 — the order arrived a
  // year before it was placed, on three surfaces that render both. Anchoring
  // is what closes that; the raw literals stay readable in the fixture.
  //
  // ⚠️ **THE ASNs BELONG TO THIS FAMILY, NOT TO `shipment`.** `MOCK_ASNS`
  // (`mock/fixtures/supplierShipments.js`) is selected AGAINST the PO by
  // `asnRefIntegrity.test.js`'s level-3 rule — `po.orderDate <= asn.eta` — so
  // an ASN's eta and its parent's order date are the SAME comparison `P` does
  // not cancel for. **Membership follows the coupling, not the file it sits
  // in**, the ruling `SDC_FAMILY_CONTRACT_IDS` already made for `ctr-013`.
  // `mockShipments.js` is a different corpus and keeps `shipment`.
  //
  // The anchor is EVIDENCED, not solved for — no PO stores a clock word
  // (`Escalated` is computed at read, `poResponseProjection.js`, and
  // `DISPLAY_STATES` classes it so), which is why the window is null in the
  // same way `goodsReceipt`'s and `inventory`'s are. Two independent readings
  // of the family land on the same day:
  //   · `max(orderDate)` is 2025-04-18 — the newest order IS the family's own
  //     present, exactly how `inventory` reads `max(lastUpdated)` and
  //     `goodsReceipt` reads `max(receivedDate)`;
  //   · the latest DELIVERED ASN, `ASN-2025-00302`, has eta 2025-04-18, and a
  //     delivery cannot be in the future. Its parent `po-131` is confirmed for
  //     that same day.
  // `purchaseOrderAnchor.test.js` re-derives both from the raw source, so a
  // re-authored order date moves the anchor by name rather than quietly.
  purchaseOrder: {
    anchor: '2025-04-18',
    window: null,
    toleranceDays: null,
    why: 'max(orderDate) over the raw fixture — the newest order is the family’s own as-of date — corroborated by the latest DELIVERED ASN (ASN-2025-00302, eta 2025-04-18) and by po-131, which is confirmed for that same day'
  },

  invoice: {
    anchor: '2026-06-23',
    window: ['2026-06-05', '2026-07-10'],
    toleranceDays: 17,
    why: 'midpoint of the band where the corpus’ own authored intent holds — exactly one overdue row (inv-evo-0188, per its comment) and no unrealised paymentDate; early edge inv-evo-0188, late edge inv-msm-0224, swept against the shipped isOverdue'
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// THE SHIFT
// ─────────────────────────────────────────────────────────────────────────────

/**
 * ⚠️ **`DEFERRED_WINDOWS` IS RETIRED — THERE ARE NO DEFERRED FAMILIES LEFT.**
 *
 * It held `contract` and `obligation` as measured-but-unanchored. Both are
 * anchored above now, so their windows live in `FAMILY_ANCHORS[…].window` beside
 * every other family's and the gate holds them by the same code path. Keeping an
 * empty "deferred" register would be a second place for a window to be declared,
 * which is how the two copies of the contract window disagreed in the first
 * place.
 *
 * ⚠️ **`ctr-013` IS THE ONE CONTRACT ROW THAT DOES NOT MOVE, AND THAT IS A
 * MEMBERSHIP RULING, NOT AN EXCEPTION.** It exists solely to host `sa-0002`
 * (its own comment says so), whose calendar is authored against the SDC clock.
 * So for date purposes `ctr-013` belongs to the SDC family, exactly as
 * `delivery/fixtures.js`'s `START_DATE` belongs to the CONTRACT family despite
 * its directory: **membership follows the coupling, not the file it sits in.**
 * Shifting it with its neighbours moves its start to 2026-06-08 and strands
 * `sa-0002`'s first two releases outside their own contract —
 * `agreementContractWindow.guard.test.js` is what holds that closed.
 * @type {readonly string[]}
 */
export const SDC_FAMILY_CONTRACT_IDS = ['ctr-013'];

/**
 * Whole days a family's dates move: `DECLARED_PRESENT − anchor`.
 * @param {FixtureFamily} family
 * @returns {number}
 */
export function shiftDays(family) {
  return Math.round((dayMs(DECLARED_PRESENT) - dayMs(FAMILY_ANCHORS[family].anchor)) / MS_PER_DAY);
}

/**
 * Shift one date-bearing string, preserving everything after the date part —
 * `rejectedAt` carries a time and a `+07:00` offset, and a shift that dropped
 * them would silently rewrite the value's precision as well as its day.
 * @param {string} value
 * @param {FixtureFamily} family
 * @returns {string}
 */
export function shiftIso(value, family) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(.*)$/.exec(value);
  if (!m) return value;
  const shifted = new Date(dayMs(value) + shiftDays(family) * MS_PER_DAY);
  return `${shifted.toISOString().slice(0, 10)}${m[4]}`;
}

/**
 * Shift the named date fields of every row. Returns NEW rows — the raw literals
 * stay in the fixture source, readable, so the authoring intent a reviewer needs
 * is never encoded away into an offset.
 *
 * A field holding `null` / `undefined` / `''` is left exactly as it is: absence
 * is a real answer here (a BPJPH certificate has no expiry at all under GR
 * 42/2024) and must not become a date.
 * @template {object} T
 * @param {readonly T[]} rows
 * @param {FixtureFamily} family
 * @param {readonly (keyof T)[]} fields
 * @returns {T[]}
 */
export function shiftFields(rows, family, fields) {
  return rows.map((row) => {
    const next = { ...row };
    for (const f of fields) {
      const v = next[f];
      if (typeof v === 'string' && v !== '') {
        next[f] = /** @type {T[typeof f]} */ (shiftIso(v, family));
      }
    }
    return next;
  });
}
