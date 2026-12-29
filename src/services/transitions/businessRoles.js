// ────────────────────────────────────────────────────────────────────────────
// BUSINESS ROLES — assignable bundles of `TransitionRole` atoms (C10 §3.4).
//
// ⚠️ **THE ATOM IS `requiredRole`. THIS FILE MINTS NO PERMISSION VOCABULARY.**
// C10 §3.3 is explicit: a second `Permission` table would restate the flow
// catalog as prose data — the `FLOOR-IN-PROSE-01` shape. Every atom named below
// must be required by at least one registered transition, and
// `businessRoles.test.js` DERIVES that from `catalogRoles()` rather than
// restating it. A bundle naming an atom no transition requires is a checkable
// defect, not a plausible-looking string.
//
// ── WHAT THIS REPLACES, AND WHY IT IS NOT "EDITING 44 ROWS" ─────────────────
// Before this module, `resolveRoles` was `(scope) => rolesForPersona(scope.
// personaType)` — ONE line — and `PersonaType` is `'buyer' | 'supplier'`. So
// EVERY buyer session held all 48 buyer atoms unconditionally: award,
// post-to-SAP, release-payment and enforcement-mode-setting were one
// undifferentiated seat. The role gate discriminated at the TENANCY boundary
// and nowhere else, and every `ROLE_NOT_PERMITTED` assertion in the tree is
// buyer↔supplier — not one is buyer↔buyer, and by construction none could be.
//
// **That persona-wide grant IS the wildcard.** There was never a literal
// `buyer:all` in the role path (`buyer:all` is the DR-10 AUDIT ACTOR string,
// `events.js:actorKey`, and is a `requiredRole` on 0 of 91 transitions); the
// role check is a plain `Array.includes` with no short-circuit. The wildcard
// was the SHAPE of the grant, not a token in it — which is why retiring it is
// a change to ONE resolution line plus this data, and not 44 row-edits.
//
// ── THE SHAPE IS DATA, DELIBERATELY (operator ruling, non-foreclosure) ──────
// `SYSTEM_ROLES` is a SEEDED RECORD, never six branches in a function, because
// the ruled successor is a role catalogue where **a custom role is a COPY of a
// system role's atoms plus additions**. Copying a bundle is data; copying a
// hardcoded check is a fork. Nothing here is built for custom roles and
// nothing here forecloses them:
//   · a bundle is `readonly TransitionRole[]` — copyable as a value;
//   · `SystemRoleId` is a closed union so a `tsc` error names every consumer
//     the day a seventh role is seeded;
//   · `BusinessRoleId` is DELIBERATELY WIDER than `SystemRoleId` (a bare
//     `string`), so a custom id can exist at the record level WITHOUT this
//     file changing — the operator's second constraint: "they held a role
//     someone invented last Tuesday" and "they held the standard procurement
//     role" must be different answers. `isSystemRole()` is the predicate that
//     keeps them distinguishable. THE DISTINCTION IS NOT BUILT HERE; only the
//     room for it is.
// Additive-only narrowing (a custom role copies and ADDS, never subtracts) is
// the successor's rule and is recorded in C10, not enforced here — there is no
// custom role to enforce it against yet.
// ────────────────────────────────────────────────────────────────────────────

/** @import { TransitionRole } from './schema' */

/**
 * The SIX system roles, derived from the catalog's 41 human-owned buyer verbs,
 * plus the supplier side — NOT imported from a market vocabulary. C10 §5.4's
 * twelve-role Ariba list (D-ID-6) stays PROVISIONAL and unbuilt: a bundle that
 * no atom backs is the thing §3.4 calls a checkable defect.
 */
/**
 * @typedef {| 'procurement'
 *   | 'receiving'
 *   | 'finance'
 *   | 'compliance'
 *   | 'planning'
 *   | 'requisitioner'
 *   | 'expeditor'
 *   | 'buyer'
 *   | 'supplier'
 *   | 'commercial'
 *   | 'fulfilment'
 *   | 'back_office'
 *   | 'buyer_all'
 *   | 'admin'} SystemRoleId
 */

/**
 * ⚠️ **`automation` IS NOT A BUSINESS ROLE AND MUST NEVER BECOME ONE.**
 *
 * 26 of the 73 buyer transitions are `surfaced: false` for `external-fact` (15)
 * or `computed` (11) — S/4HANA, the carrier, the TMS, the bank, and the cascade
 * fan-out. **They have no human owner by construction**, and C10 §6.4 already
 * rules the shape: *attribution absent = a machine act, never dressed as
 * UNATTRIBUTED*. Folding these atoms into a business role would make "a person
 * held this" and "the platform did this" indistinguishable at the record level
 * — the exact merge §3.6 refuses for delegation-vs-assignment, one layer down.
 *
 * It is kept OUT of `SystemRoleId` so it can never be assigned to a person: no
 * `SYSTEM_ROLES` entry, no catalogue row, no assignment. The dispatcher reaches
 * it only through the automation grant on a synthetic scope.
 */
export const AUTOMATION_ROLE = 'automation';

/**
 * A role id at the RECORD level. Wider than `SystemRoleId` on purpose — see the
 * header's non-foreclosure note. Today every value in the tree is a
 * `SystemRoleId`; `isSystemRole` is what keeps that checkable when it is not.
 */
/** @typedef {string} BusinessRoleId */

/**
 * THE SEEDED BUNDLES. Every atom here is asserted ∈ `catalogRoles()` by
 * `businessRoles.test.js`, and the union of every bundle plus the automation
 * grant is asserted EQUAL to `catalogRoles()` — so an atom belonging to no
 * bundle (unreachable by anyone) and a bundle naming a non-existent atom are
 * both red, in both directions. The bilateral assertion is the point; a
 * one-sided one would ship looking like a working gate (§39).
 */
const LANE_BUNDLES = Object.freeze({
  // ── ⚠️ THE BUYER TENANCY ANCHOR, AND IT DELIBERATELY HOLDS NOTHING ──────
  //
  // **THE MIRROR OF `supplier` BELOW, FOR THE REASON THAT SIDE ALREADY HAS
  // ONE**, and it is the ⊥ of the buyer half of the lattice rather than a new
  // idea. A custom role is `{ parent, adds }` and the merge rule is the UNION
  // (`atomsOfCustomRole`) — additive only, by ruling, with no subtraction
  // anywhere. So the NARROWEST expressible child of a parent is the parent
  // itself, and what a side can express bottoms out at its smallest bundle.
  //
  // ⚠️ **MEASURED, WHICH IS WHY THIS EXISTS:** the supplier side's smallest
  // parent holds ZERO atoms (this anchor's twin), so every supplier atom-set
  // is exactly constructible as `anchor + adds`. The buyer side's smallest
  // parents were `finance` and `requisitioner` at THREE each, so every buyer
  // custom seat carried at least three atoms of unrelated authority —
  // *"review an application"* was only reachable as a widening of an invoice
  // or requisition lane. **The wall was not subtraction and not lane
  // granularity; it was that this side had no bottom.** Re-cutting the lanes
  // finer would have been role-per-distinction, which C10 §4.1 refuses.
  //
  // ⚠️ **AND IT NAMES THE SIDE WITHOUT GATING IT — the same honesty the
  // supplier row is held to.** `personaType` is what the dispatcher's tenancy
  // branches read; no code tests `businessRoles` membership to decide a side.
  // So this is the id `sideOfSystemRole` reads, the copy parent a narrow seat
  // starts from, and a holdable seat that says *buyer, no lane assigned*
  // rather than leaving that state nameless. **An honest anchor beats a false
  // gate**, and the description on `/buyer/roles` says which.
  //
  // ⚠️ **IT IS OFFERED BUT NOT SEEDED**, exactly as `buyer_all` is: the demo
  // buyer seat still opens holding all six lanes. Seeding this would change
  // what a seat opens with, and §76d's seed collapse is the operator's
  // ruling, not this batch's.
  buyer: Object.freeze(/** @type {readonly TransitionRole[]} */ ([])),
  // Sourcing, orders and contracting — operator ruling: "award, sourcing,
  // orders stay procurement". Holds `pr:approve`/`pr:reject` because C10 §3.4
  // FORBIDS an `approver` role that carries approve-anything: approval
  // authority comes from the policy ledger's threshold bands, and a role that
  // carried it would put the threshold back inside the role, where it cannot
  // vary by value, plant, category or date without minting a role per band.
  procurement: Object.freeze([
    'rfq:create',
    'rfq:publish',
    'rfq:award',
    'rfq:fx-pin',
    'rfq:cancel',
    'rfq:reopen',
    // RFx C2 (NR-3 BR-09 / BR-10) — cancelling an award and marking it
    // "Raised in SAP". Atoms of their own, beside `rfq:award`, so a seat that
    // corrects awards without making them is expressible without a new role
    // (D-5).
    'rfq:award-cancel',
    'rfq:award-sap',
    // Material G1 · owner ruling 2026-09-29 — Procurement and Quality set the
    // qualification lists together (MAT-D15), so both lanes hold the atom.
    'qualification:manage',
    // Material G2 · MR-10 BR-06 — Procurement maps each sourcing category
    // and purchasing group to Direct or Indirect once. No supplier lane.
    'sourcingtype:manage',
    'quotation:review',
    // RFx spec 2026-09-21 — answering a supplier's clarification question,
    // privately or published to every invitee. The person running the event
    // is the one who says what it means.
    'rfqclarification:answer',
    // ── REQ-E03-02 / REQ-E03-04 / REQ-E03-05 — the other two RFx event types
    //    and the negotiation window ──────────────────────────────────────
    // Raising an RFI or an RFP is the same authority as raising an RFQ one
    // question earlier, so they sit in the lane that already holds
    // `rfq:create`. `rfq:negotiate` is deliberately BESIDE `rfq:award` rather
    // than folded into it: opening a round and choosing a winner are the same
    // person's job today, but they are two acts, and a seat that may
    // negotiate without awarding is expressible the day Procurement wants it.
    'rfi:create',
    'rfi:publish',
    'rfp:create',
    'rfp:publish',
    'rfq:negotiate',
    // NR-2 BR-02 (D-1) — asking shortlisted RFP suppliers for FIRM prices.
    // Beside `rfq:negotiate` for the same reason it sits beside `rfq:award`:
    // the same person's job today, a separate act on a separate event type.
    'rfp:negotiate',
    // RFx D2 (NR-2 BR-05, NR-3 BR-09 / BR-10) — awarding an RFP on firm
    // offers, cancelling that award, and marking it "Raised in SAP". Beside
    // the RFQ's three for the same reason `rfp:negotiate` sits beside
    // `rfq:negotiate`; separate atoms so award and correction can be split
    // by seat without a new role (D-5).
    'rfp:award',
    'rfp:award-cancel',
    'rfp:award-sap',
    'contract:draft',
    'contract:activate',
    'contract:renew',
    'contract:terminate',
    'obligation:track',
    'obligation:complete',
    'pr:approve',
    'pr:reject',
    // REQ-E07-02 — deciding on a supplier's counter-offer to a PO.
    'po:review-response',
    // UCX-P7 (BL-368) · UCX-D29 — the escalated-PO acts: ask the supplier to
    // confirm, and record the decision PTI took. Procurement owns the act.
    'po:escalation',
    // ── B1 · RAISING A SUPPLIER APPLICATION, AND ONLY RAISING ONE ─────────
    // Establishing or extending a commercial relationship with a vendor is
    // this lane's subject matter — it sits upstream of the sourcing, orders
    // and contracting already here, on the same relationship.
    //
    // ⚠️ **IT IS DELIBERATELY NOT IN `requisitioner`, WHICH IS THE NEARER-
    // LOOKING HOME.** That lane exists to express ONE segregation — raising a
    // requisition is split from approving one — and reusing it for a second
    // document would blur the only distinction it makes.
    //
    // ⚠️ **AND THE DECIDING HALF IS DELIBERATELY ELSEWHERE.** `:review` and
    // `:decide` are `compliance`'s, so no lane holds both the raising and the
    // deciding of the same application. That is `pr:create`/`pr:approve`'s
    // shape one document over, and it is authored rather than inherited:
    // `SEGREGATION-CROSSED-IN-ONE-DRAWER-01` is an OPEN finding about a
    // sequence a single seat can walk end to end, and this batch does not add
    // a second instance of it.
    'application:submit',
    // ⚠️ RULED TO MOVE TO `compliance`, AND DELIBERATELY NOT MOVED IN THIS
    // BATCH. The operator's ruling stands and is booked: if procurement can
    // set the halal enforcement mode, procurement can lower the bar it is
    // measured against, and the same party cannot both set the mode and be
    // governed by it. Its PRECONDITION is a caller — `useEnforcementSet` does
    // not exist (measured), no shipped site dispatches `t_enforcement_set`,
    // and the verb is `surfaced: false / ruled-unsurfaced`. Retiring the
    // persona-wide grant AND moving the atom in one batch would leave the
    // enforcement lane unreachable with no consumer to catch it. Sequencing:
    // retire the grant first, move the atom once a caller exists.
    'enforcement:set',
    // ── REQ-E06-04 BR-06 · MAXIMUM STOCK PER SUPPLIER × MATERIAL (owner, 2026-09-29)
    // The most a supplier may hold for PTI is a commercial term agreed with
    // the supplier — this lane's subject matter. NOT `planning`: the planner
    // raises the reconcile's liability flag, and the flag is capped by this
    // value, so the party that raises the claim does not also set its cap.
    // No supplier lane: a supplier may not set the cap on what PTI owes it.
    'maxstock:set'
  ]),
  // The dock. 13 of the 41 human-owned buyer verbs — the largest single lane,
  // and a dock clerk is not a category manager. `asn:flag` is shared with the
  // automation grant: `t_asn_resolve_discrepancy` is the clerk's act and
  // `t_asn_discrepancy` is the GR cascade's, on the SAME atom.
  receiving: Object.freeze(['gr:receive', 'gr:inspect', 'gr:disposition', 'gr:post', 'asn:flag']),
  // Operator ruling, explicit: procurement does NOT hold
  // `t_invoice_release_payment`; finance does.
  finance: Object.freeze(['invoice:pay', 'invoice:approve', 'invoice:dispute']),
  // ⚠️ **IT NOW HOLDS EXACTLY ONE VERB A HUMAN CAN FIRE ON A SCREEN, AND IT IS
  // THE ONE THAT EDITS ROLES.** The other five atoms still sit on
  // `ruled-unsurfaced` or system verbs in flows with no CommandTarget — that
  // half of the comment that stood here is unchanged and still honest.
  //
  // `role:grant` is here rather than in `procurement` because WHOEVER CAN EDIT
  // ROLES CAN GRANT THEMSELVES ANY VERB (operator ruling, D5). Procurement
  // cannot lower the bar it is measured against, and a role editor in the
  // procurement bundle is that bar-lowering with one extra step: `rfq:award`
  // and `invoice:pay` are one grant away from anybody who can mint a role
  // holding them. This is the same ruling booked-and-deferred for
  // `enforcement:set` below — executed here rather than deferred, because
  // `role:grant` has no pre-existing caller whose lane would go dark.
  compliance: Object.freeze([
    'supplierdoc:request',
    'supplierdoc:verify',
    'supplierdoc:reject',
    'compliance:verify',
    'compliance:reject',
    'role:grant',
    // ── B1 · VETTING AN APPLICANT, WHICH IS WHAT THIS LANE ALREADY DOES ───
    // The lane that requests, verifies and refuses a supplier's paperwork is
    // the lane that decides whether an applicant becomes a supplier at all;
    // the four documents an application declares (npwp · nib · halal · iso)
    // are this lane's subject matter under `supplierdoc:*`.
    //
    // ⚠️ **`:review` AND `:decide` TOGETHER, AND THAT IS NOT THE SEGREGATION
    // PROBLEM `:submit` AVOIDS.** Picking a file up and ruling on it are one
    // authority split across two states so a queue can answer "has anybody
    // started?"; raising the request and ruling on it are two authorities.
    // `supplierdoc:verify` and `:reject` sit together here for the same
    // reason and on the same argument.
    'application:review',
    'application:decide',
    // ── BL-50 · THE HUB'S WORKING CALENDAR (§3.4, Q-18 decided) ──────────
    // Ruling a day working or non-working moves EVERY deadline the hub
    // measures people by. The owner overruled the original "the measured lanes
    // cannot hold it" argument on 2026-11-20 (BL-70): the super admin (`admin`)
    // and the planner set the calendar. `admin` still holds it by derivation.
    // Unlike `role:grant` it is NOT subtracted from `buyer_all`: it grants no
    // authority, it moves dates — the `enforcement:set` shape.
    'calendar:set',
    // ── PSC-4 BR-07 · THE MATERIAL BUFFER'S EVENT CALENDAR (CNY, Typhoon) ──
    // A window switches the Material Buffer on, which moves ROP Order for
    // every material while it is open. The same argument as `calendar:set`:
    // the lanes measured by the rule cannot set it, so it sits with the
    // platform's governance acts and `admin` (ADM) holds it by derivation.
    // It writes no DA version; the change is audited with DRC-D16 (BR-10, Q2).
    'eventcalendar:set',
    // ── BL-51 · THE 3PL LIST (REQ-E07-04 BR-05) ────────────────────────────
    // Which public tracking page an ASN's number opens is what a planner
    // checks a supplier's "it is on the way" against. A supplier lane still
    // cannot hold it (it would choose the page that vouches for its own
    // shipment). Owner ruling 2026-11-20 (BL-70): the super admin (`admin`,
    // held by derivation) and the planner maintain the list, overriding the
    // original "not `planning`" argument. Like `enforcement:set`, and unlike
    // `role:grant`, it grants no authority, so `buyer_all` keeps it.
    'threepl:maintain',
    // ── BL-32 · THE HUB'S RULE VALUES (REQ-E08-05 BR-03, §3.6, ADM) ───────
    // Tolerances, deadlines, alert thresholds and stale periods decide what
    // is accepted without a person: a supplier's over-delivery, an invoice's
    // price difference, a commitment's shortfall, a supplier's award
    // eligibility. The lanes judged by them — every supplier lane — and the
    // lanes that rule on the exceptions they raise — planning, procurement,
    // receiving, finance — cannot hold it: a party may not set the bar it is
    // measured against or decides under. Beside `calendar:set` and
    // `threepl:maintain`; `admin` holds it by derivation. `buyer_all` keeps
    // it on the same precedent. BL-70 (owner ruling 2026-11-20) decided the
    // calendar and the 3PL list only; this value is still open.
    'setting:set',
    // ── BL-32 · THE REASON LISTS (§3.6 starter lists, ADM) ─────────────────
    // What a supplier must choose from when it adjusts or rejects a PO or
    // commits below demand, and what the planner reads to judge it. No
    // supplier lane (it would write the excuses it is judged by), nor planning
    // or procurement (who judge them). Beside `setting:set`; admin derives it;
    // `buyer_all` keeps it on the same precedent, pending BL-70.
    'reasoncode:maintain',
    // ── Material A1 · A SUPPLIER'S STOCK UPDATE MODE (MR-1 BR-02, AC-06) ──
    // API or manual decides the supplier's update cadence, its staleness
    // rule and its weekly compliance measure. No supplier lane (it would pick
    // the rule it is measured by), nor `planning` (which judges the stock it
    // yields). "Hub administrator only" is not a bundle of its own (AR-04):
    // it sits beside the other governance acts and `admin` derives it.
    // `buyer_all` keeps it on the `setting:set` precedent, pending BL-70.
    'supplier:set-update-mode',
    // ── Material G1 · THE QUALIFICATION LISTS (MR-10 BR-04, MAT-D15) ──────
    // Which documents make a vendor Approved or Preferred decides who may bid
    // on which events. No supplier lane (it would pick the documents it is
    // judged by). Owner ruling 2026-09-29: Procurement and Quality set the
    // lists together, so `procurement` holds it too; `admin` derives it.
    'qualification:manage',
    // ── Material C4 · THE MRP CONTROLLER LIST (MR-5 BR-02, ADM) ────────────
    // Which name a supplier is told to contact for a material, and which hub
    // users stand behind a planner code. No supplier lane (it would choose
    // who it answers to), nor `planning` (the planners it names). Beside
    // `threepl:maintain`; `admin` holds it by derivation. It grants no
    // authority, so `buyer_all` keeps it on the same precedent, pending BL-70.
    'mrpcontroller:manage',
    // ── Material D2 · A SHELF-LIFE EXCEPTION ON AN ASN (MR-6 BR-08, AR-02) ─
    // Quality decides whether goods with less than the minimum remaining
    // shelf life may come in (into blocked stock). Not `planning`: a planner
    // may not approve their own urgent receipt (MAT-D6), and no supplier lane,
    // which would approve its own short-dated goods.
    'asn:approve-shelf-life'
  ]),
  // The SDC / P2 planning lane. `inventorydeclaration:record` is the C4c
  // buyer RECORDING verb — a distinct authority from the supplier's
  // `:declare`, which is why widening `:declare` onto the buyer was refused.
  planning: Object.freeze([
    'requirementresponse:review',
    'requirementresponse:accept',
    'requirementresponse:dispute',
    'inventorydeclaration:record',
    // REQ-E07-06 — the planner settles a supplier's dispute of a receipt.
    'receiptdiscrepancy:resolve',
    // REQ-E09-01 / REQ-E09-03 — the planner releases and changes call-offs
    // under an umbrella PO, and decides confirmations outside tolerance.
    'calloff:plan',
    'calloff:review',
    // AIB-3 BR-01 (BL-351) — the planner closes a missing-ASN chase with a
    // reason. Not a supplier atom: the chase is PTI's follow-up, and a supplier
    // closing its own chase would erase the record the planner acts on.
    'calloffchase:close',
    // REQ-E08-02 / 03 / 05 — the planner pulls a connected supplier's stock,
    // decides which suppliers see PTI stock, and closes alerts with a note.
    'stocksync:run',
    'stockaccess:manage',
    'inventoryalert:close',
    // REQ-E06-01 / REQ-E06-03 BR-05 — the planner publishes forecast versions
    // and moves a period's demand to another supplier.
    'forecast:publish',
    // REQ-E14-13 BR-07 / ENG-D16 — the Material Planner agrees a PO-line
    // change with the supplier in SAP and records here that it was taken there.
    'sapchange:mark',
    // REQ-E14-11 X-06 / ENG-D11 — the Material Planning team reviews the
    // demand forecast before it drives material plans, so the team that
    // reviews it is the one that overrides it, with a reason.
    'forecastoverride:record',
    // FUX-D3 — the Material Planner records the decision for a warehouse week
    // that does not fit (rent, push out, reduce, accept with a note).
    'warehousedecision:record',
    // DRC-D11 (BL-196) — the Material Planner sets each material's OSIP level,
    // which picks its ROP Fisik formula (DRC-10).
    'osiplevel:set',
    // Team answers 2026-10-28 (B3, B6, B7, B10, E2) — the Material Planner sets
    // Z and g per material, f and the pull agreement per supplier, and the
    // bottleneck production lead time per supplier × material.
    'osipparam:set',
    // BL-482d (CLO-8 BR-03) — the Material Planner enters and changes PTI's
    // maximum stock per material, with a start date and a reason.
    'ptimaxstock:set',
    // BL-482c (CLO-8 BR-04) — the Material Planner records the share of the
    // strategic buffer PTI keeps, per kind of event, supplier and material,
    // with a reason.
    'eventstocksplit:set',
    // BL-267 (PEX-5) — the Material Planner uploads LTP A, Festive and B and
    // records the LTP choice per material (PEX-D12, proposed).
    'ltpinput:set',
    // BL-481a (CLO-7) — the Material Planner keeps, changes or removes the
    // safety order demand anticipation uses in week 1 for a planning week.
    'safetyorderchoice:set',
    // BL-235 (REQ-E14-08 BR-05) — the Material Planner enters, changes and
    // withdraws a promotion for one SKU and week [Proposed].
    'promotion:set',
    // DRC-17 (BL-202) — the Material Planner saves what-if scenarios. Analysis
    // only: the verb changes no plan, PO, call-off, level or setting (BR-06).
    'whatifscenario:save',
    // Material C5 (MR-8 BR-03) — Material Planning maintains the planning
    // groups capacity is kept by: create, rename, move materials, retire.
    'planninggroup:manage',
    // Material C2 (MR-3 BR-02, BR-06) — Material Planning approves or rejects
    // a supplier's trade name, and loads approved names in bulk.
    'materialname:review',
    // Material E1 (MR-7 BR-08) — the planner fills a figure the supplier has
    // not given, for the stock simulation only.
    'inventory:simulate',
    // INV-D9 — "Ask supplier": the lane that closes inventory alerts asks the
    // supplier about the material or capacity week behind them, and closes or
    // withdraws the ask.
    'supplierask:raise',
    'supplierask:close',
    // INV-D8 (P-07) — the planner who reads the capacity gap accepts the
    // supplier's additional capacity on an amber week. Not a supplier lane:
    // the supplier offers the capacity, PTI accepts it.
    'capacitydecision:accept',
    // PEX-8 — the planner suggests what happens to a PO On Hold line.
    'poonhold:suggest',
    // PEX-12 [Proposed] — the planner asks to cancel a PO (a request only, not sent to SAP).
    'pocancel:request',
    // BL-480 (OAG-3 BR-02) — the Material Planner records the follow-up on a
    // closed PO line on the PO changes page: New PO, Move demand or No action.
    // The planner owns the missing material; Procurement owns the line decision.
    'pochange:decide',
    // ── BL-70 · OWNER RULING 2026-11-20 ─────────────────────────────────────
    // The super admin (`admin`) and the planner set the working calendar and
    // the 3PL list. Both atoms stay in `compliance`; this ADDS the planner and
    // subtracts nobody.
    'calendar:set',
    'threepl:maintain'
  ]),
  // Raising and revising a requisition — split from approving one, which is
  // the segregation `pr:approve` living in `procurement` expresses.
  requisitioner: Object.freeze(['pr:create', 'pr:submit', 'pr:revise']),
  // ── AIB-2 BR-01 (BL-350) · THE EXPEDITOR ────────────────────────────────
  //
  // ⚠️ **A NEW PTI SEAT IN THE PLANNING AREA, AND IT IS A LANE OF ITS OWN ON
  // PURPOSE.** The owner ruled (AIB-D2, AIB-D5, 2026-11-18) that one planning
  // seat reviews and acknowledges inbound information, with the atom
  // `inbound:acknowledge`. Folding that atom into `planning` would make every
  // planner's seat an Expeditor — the same undifferentiated grant the persona
  // split retired — so it sits here, holdable and unseeded: a seat becomes the
  // Expeditor by being given this role.
  //
  // ⚠️ **IT IS DELIBERATELY NOT IN `BUYER_LANE_IDS`.** That list derives
  // `buyer_all` and the seeded buyer seat, and the Expeditor is neither: the
  // owner's manager seat is the six established lanes' authority, and seeding
  // this role would hand every buyer demo seat an acknowledgment it was not
  // given. It joins `PERSONA_SYSTEM_ROLES.buyer` below so the identity panel
  // can grant it.
  //
  // It grants NO authority over the GR: SAP posts the receipt and holds the
  // quality status (AIB-2 BR-03); this atom only records that the inbound was
  // seen (who and when).
  expeditor: Object.freeze(['inbound:acknowledge']),
  // ── ⚠️ THE TENANCY ANCHOR, AND IT DELIBERATELY HOLDS NOTHING ────────────
  //
  // **`supplier` STOPPED BEING AN OPERATING ROLE** (operator ruling). It was
  // ONE bundle holding all 16 supplier atoms, which made every supplier act
  // authorised by being a supplier — the same undifferentiated shape the
  // persona-wide buyer grant was retired for, one tenancy over. The three
  // lanes below carry the atoms; this names the SIDE.
  //
  // ⚠️ **AND WHAT ENFORCES TENANCY IS `personaType`, NOT THIS ROLE — THE ROW
  // ON THE CATALOGUE MUST NOT SAY OTHERWISE.** The ruling that created this
  // anchor described it as *what makes a seat a supplier seat*; measured, the
  // dispatcher's only tenancy branches are `scope.personaType === 'supplier'`
  // (`dispatcher.js:299`, `:315`, both in the SCOPE gate, both tightening),
  // and **no code anywhere tests membership of `businessRoles` to decide a
  // side** (derived: zero non-spec `businessRoles.includes(…)` sites). So this
  // role does not gate anything. What it IS: the id `sideOfSystemRole` reads,
  // the row a catalogue reader meets first, and a holdable seat that says
  // *supplier, no lane assigned* rather than leaving that state nameless.
  // **An honest anchor beats a false gate**, and the description says which.
  supplier: Object.freeze(/** @type {readonly TransitionRole[]} */ ([])),
  // ── COMMERCIAL — what a procurement person negotiates against ───────────
  // `quotation:submit` is the bid; its neighbour `t_quotation_review` is
  // procurement's, and the RFQ award reads it. `requirementresponse:submit`
  // is the same act one lane over: the flow header calls it a COMMITMENT,
  // `RR_SUBMIT_QTY_AGREES` gates the quantity, and the buyer's `planning`
  // lane reviews, accepts or **disputes** it. An act a buyer can dispute is a
  // negotiation, and the person who answers for it is the one procurement
  // talks to.
  commercial: Object.freeze([
    'quotation:submit',
    // RFx spec 2026-09-21 — saying "I will respond" or declining, accepting a
    // confidential RFQ's terms, and asking the buyer a question about it. The
    // same seat that quotes: all three are the start of the same bid.
    'rfqintent:declare',
    'rfqconfidentiality:accept',
    'rfqclarification:ask',
    // REQ-E03-02 / REQ-E03-04 — answering an RFI or an RFP is the same seat's
    // work as quoting: what the company can make, on what terms, at what
    // price. The three are one conversation and one lane.
    'rfiresponse:answer',
    'rfpresponse:answer',
    // BL-132 — saying "I will respond" or declining an RFI or an RFP: the same
    // seat that answers it, as `rfqintent:declare` sits beside the quote.
    'rfiintent:declare',
    'rfpintent:declare',
    // NR-2 BR-01 / BR-03 (D-1) — a firm offer in an RFP round binds the
    // supplier to its price until the validity date: the same seat that
    // answered the RFP and that quotes.
    'rfpfirmoffer:submit',
    'requirementresponse:submit',
    // REQ-E06-01 — opening a forecast version is recorded for PTI; the people
    // who commit against the forecast are the ones who read it.
    'forecast:view'
  ]),
  // ── FULFILMENT — everything downstream of a placed order ────────────────
  // The PO arrives as an `external-fact`: *"raised in S/4HANA … the portal is
  // where a supplier RECEIVES a PO, never where Paragon issues one"*. So the
  // order is already placed before `po:view` / `:acknowledge` / `:confirm` can
  // fire — the operator's line lands exactly on this boundary. The ASN ships
  // against that order; `incomingshipment:*` is a linear Booked → Shipped →
  // Arrived tracker whose `:cancel` cancels a SHIPMENT, never an order.
  //
  // ⚠️ **`inventorydeclaration:declare` IS PLACED HERE AS A JUDGEMENT, AND IT
  // IS ONE OF THE TWO THE OPERATOR LEFT OPEN.** Argued from the flow: it is a
  // single-state SNAPSHOT of stock on hand, its own channel note describes it
  // as answering *"current stock of Glycerin?"* with one number, and its
  // surface is a bulk stock-entry grid. That is warehouse knowledge, not a
  // negotiated position — the people who count the stock are the people who
  // ship it. The rival reading (a capacity signal, hence commercial) is real
  // and is recorded rather than argued away.
  fulfilment: Object.freeze([
    'po:view',
    'po:acknowledge',
    'po:confirm',
    // REQ-E07-02 / REQ-E07-05 — the other two answers to an order, and the
    // shipping notice on a confirmed one.
    'po:adjust',
    'po:reject',
    'po:shipping-notice',
    'asn:create',
    'asn:submit',
    // REQ-E07-04 / REQ-E07-06 — withdrawing a notice before receipt, and
    // answering a receipt discrepancy: both about the supplier's own delivery.
    'asn:cancel',
    'receiptdiscrepancy:respond',
    // REQ-E09-03 / REQ-E09-04 — answering a call-off and saying it has shipped.
    'calloff:confirm',
    'calloff:dispatch',
    'incomingshipment:report',
    'incomingshipment:ship',
    'incomingshipment:arrive',
    'incomingshipment:cancel',
    // PEX-16 (BL-279) — the tracking link of a principal leg: the same people
    // who report and advance the leg.
    'incomingshipment:track',
    'inventorydeclaration:declare',
    // REQ-E08-02 BR-03 (BL-59) — an API-connected supplier pulls its own ERP
    // stock with the Sync button: the same people who declare the stock.
    'stocksync:pull',
    // REQ-E08-04 — confirming allocated production capacity: the people who
    // plan the supplier's production, beside the stock it declares.
    'capacity:confirm',
    // Material C2 (MR-3 BR-02) — the supplier's own name for a material it
    // supplies: the same people who declare its stock.
    'materialname:submit',
    // BL-194 / DRC-8 BR-a — confirming current feedstock with a date: the same
    // people who declare the stock, in the same weekly cycle [Default E2].
    'feedstock:confirm',
    // PSC-1 (BL-336) — the one-time weekly DA confirmation: the same people who
    // confirm the stock and the capacity. It pre-fills the stock page and writes
    // no stock record of its own.
    'da:confirm',
    // INV-D9 — answering PTI's ask about a material's stock, production date
    // or a capacity week: the people who declare the stock and confirm the
    // capacity it asks about.
    'supplierask:answer',
    // PEX-8 — the supplier chooses the final option for a PO On Hold line.
    'poonhold:choose',
    // PEX-12 [Proposed] — the supplier acknowledges a PO cancellation request.
    'pocancel:acknowledge'
  ]),
  // ── BACK OFFICE — the paperwork ─────────────────────────────────────────
  // *"The admin people are the ones who upload the certificates"* (operator).
  // `invoice:submit` bills; its buyer counterpart is `finance`, not
  // procurement. `supplierdoc:submit` and `compliance:submit` answer the
  // buyer's `compliance` lane — documents and certificates, mirrored.
  //
  // ⚠️ **`requirementresponse:acknowledge` IS THE SECOND JUDGEMENT, AND THE
  // FLOW SPLITS ITS OWN ENTITY FOR ME.** Its header: a visibility-only line
  // *"carries NO commitment ask … no quantity, no date, no capacity claim"*,
  // and *"THE DRAFT LANE EXISTS FOR THE RESPONSE THAT COMMITS SOMETHING"*.
  // So the same entity holds one act that negotiates and one that does not,
  // and only the first is commercial. An act with no commercial content and
  // no fulfilment content is administrative correspondence. **The split does
  // not run along flow lines**, which is precisely why it had to be argued
  // per atom.
  //
  // ⚠️ **`supplierdoc:upload` IS NOW ASSIGNED, AND §79e's HALF ONE CLOSES.**
  // It was ruled to this lane and held in prose — *"the admin people are the
  // ones who upload the certificates"* — while `businessRoles.test.js` refused
  // to let it be written down, because the bilateral gate rejects a bundle
  // naming an atom no transition requires (*"there is nothing for it to
  // permit"*, C10 §3.4). **The gate was right and the fix was never to weaken
  // it:** §82 authored `t_supplierdoc_declare`, so there is now something for
  // it to permit, and the assignment is a fact about the catalog rather than a
  // ruling held beside it. `supplierLanes.test.js` asserts the presence in the
  // same two directions it used to assert the absence.
  back_office: Object.freeze([
    'invoice:submit',
    'supplierdoc:upload',
    'supplierdoc:submit',
    'compliance:submit',
    'requirementresponse:acknowledge'
  ])
});

/**
 * The six buyer lane bundles, named once so both derived roles below compose
 * from the SAME list. Two literals would be two things to keep in step, and the
 * second one is always the one that drifts.
 */
const BUYER_LANE_IDS = Object.freeze(
  /** @satisfies {readonly (keyof typeof LANE_BUNDLES)[]} */ (
    /** @type {const} */ ([
      'procurement',
      'receiving',
      'finance',
      'compliance',
      'planning',
      'requisitioner'
    ])
  )
);

/**
 * The three supplier lanes, named once for the same reason the buyer six are:
 * the offer and the seed both compose from THIS list, so they cannot drift
 * apart by one edit.
 *
 * ⚠️ **THE ANCHOR IS NOT A LANE AND IS NOT IN HERE.** `supplier` carries no
 * atom, so folding it in would make every "which lane owns this act?" answer
 * include a role that owns nothing. It joins the OFFER and the SEED explicitly
 * below, where its purpose (naming the side) is what is being expressed.
 */
const SUPPLIER_LANE_IDS = Object.freeze(
  /** @satisfies {readonly (keyof typeof LANE_BUNDLES)[]} */ (
    /** @type {const} */ (['commercial', 'fulfilment', 'back_office'])
  )
);

/**
 * ⚠️ **THE MANAGER'S SEAT — EVERY BUYER ACT A LANE PERFORMS, AND NOTHING ELSE.**
 *
 * Derived, never hand-listed, for `admin`'s reason: a lane that gains an atom
 * tomorrow gives it to the manager in the same commit.
 *
 * ⚠️ **IT IS NOT A SMALLER `admin`, AND THE TWO EXCLUSIONS ARE THE WHOLE
 * DISTINCTION** (operator ruling). `admin` is **the IT seat** — both tenancies,
 * plus authority over the role system itself. `buyer_all` is **the manager's
 * seat** — one side, no authority over roles. *A department head who can do
 * everything their team does is not an IT administrator who can do everything
 * anyone does*, and collapsing them would hand a manager reach into the supplier
 * side and into the role catalogue, neither of which the job needs.
 *
 * ⚠️ **`role:grant` IS SUBTRACTED BY NAME, AND IT IS THE ONE SUBTRACTION.** It
 * is authority OVER the role system rather than an act within a lane, and §66
 * put it in `compliance` alone precisely because whoever can edit roles can
 * grant themselves any verb. A broad OPERATING seat that could also rewrite the
 * catalogue is `admin` — which already exists — so minting a second one here
 * would be the wildcard arriving through the door marked *operating
 * convenience*. **A manager operates the lane; IT administers the platform.**
 *
 * The subtraction is asserted BOTH ways in `buyerAll.test.js`: `role:grant` is
 * absent, AND every other atom the six lanes hold is present. A one-sided
 * assertion would pass on an empty bundle (§39).
 * @type {readonly TransitionRole[]}
 */
const BUYER_ALL_ATOMS = Object.freeze(
  [...new Set(BUYER_LANE_IDS.flatMap((id) => LANE_BUNDLES[id]))].filter((a) => a !== 'role:grant')
);

/**
 * ⚠️ **THE SUPER ADMIN, AND IT IS DERIVED — THE UNION OF EVERY LANE BUNDLE.**
 *
 * Hand-listing them would put a copy of every other bundle in a place
 * nothing checks, and it would go stale the first time a lane gains an atom.
 * Composing it means **`admin` cannot drift by construction**: add `rfq:cancel`
 * to `procurement` tomorrow and `admin` holds it in the same commit, with no
 * edit here and none on the page.
 *
 * ⚠️ **AND THE EXCLUSION IS WHAT MAKES THE BUNDLE RIGHT.** It is the union of
 * what PEOPLE hold — the buyer side plus the supplier side, disjoint, derived at
 * read rather than restated here (the figures that stood in this sentence were
 * measured stale by one the day `role:grant` landed, §77f) — and
 * it deliberately does NOT include the 12 machine-only atoms in
 * `AUTOMATION_ATOMS`. **A super admin cannot fire S/4HANA's or the TMS's acts,
 * because those have no human owner by construction** (operator ruling), and
 * that is precisely the thing a super admin should not be able to override
 * invisibly either. A super admin bounded by what a human can legitimately do is
 * a role; one bounded by nothing is the wildcard with a name.
 *
 * ⚠️ **AND `buyer:all` WAS NEVER TOTAL, MEASURED.** The retired persona grant
 * reached 48 atoms — 36 assignable plus the 12 now in the automation grant — and
 * **touched zero supplier atoms**: the two sides are disjoint and the tenancy
 * boundary always held. "Wildcard" was accurate about its SHAPE (unconditional
 * breadth within a side) and loose about its REACH. So `admin` is genuinely
 * wider than the thing this arc retired, which is why it is named on the
 * catalogue rather than quietly granted.
 * @type {readonly TransitionRole[]}
 */
const ADMIN_ATOMS = Object.freeze([...new Set(Object.values(LANE_BUNDLES).flat())]);

/**
 * THE SEEDED BUNDLES, the two supersets included. Ordered with the lanes first,
 * then the manager's seat, then the IT seat — so the catalogue reads narrow to
 * wide and a reader meets the two wide roles adjacently, which is where the
 * distinction between them is easiest to see.
 * @type {Readonly<Record<SystemRoleId, readonly TransitionRole[]>>}
 */
export const SYSTEM_ROLES = Object.freeze({
  ...LANE_BUNDLES,
  buyer_all: BUYER_ALL_ATOMS,
  admin: ADMIN_ATOMS
});

/**
 * The machine grant. Every atom required by a buyer transition that is
 * `surfaced: false` for `external-fact` or `computed`.
 *
 * ⚠️ **THE ONES THAT LOAD-BEAR ARE THE CASCADE TARGETS, AND THE SET IS
 * DERIVED — `businessRoles.test.js` reads it from `CASCADES` and asserts every
 * member is granted here.** It is deliberately not listed in this comment: the
 * sentence that stood here named FOUR and went stale at C.1 the moment
 * `t_pr_source` gained a source, which is `FLOOR-IN-PROSE-01` in the paragraph
 * warning that narrowing this grant deletes reachable acts. Narrowing it
 * without re-running that assertion is exactly how "a currently-reachable act
 * becomes unreachable" happens.
 *
 * ⚠️ **AND THE REASON IT IS HARD TO CATCH IS NARROWER THAN THIS COMMENT USED
 * TO CLAIM, MEASURED AT C.1.** It said a cascade refused at the role gate
 * "fails SILENTLY" inside the fan-out's `catch {}`. It does not: a role refusal
 * RETURNS `status: 'failed'` and IS emitted, with its reason and the source's
 * causationId — unsurfaced, but recorded, and greppable in the audit sink. The
 * cost of getting this list wrong is therefore a recorded dead act rather than
 * an invisible one. See `dispatcher.js`'s fan-out for what the `catch` really
 * swallows (absent entity / denied scope, which throw before emitting).
 *
 * ⚠️ **`invoice:pay` APPEARS HERE AND IN `finance`, AND THAT IS AN ATOM
 * COLLISION WORTH ITS OWN ROW** — `t_invoice_release_payment` (human, finance's
 * reserved commit) and `t_invoice_remit` (system, the bank's remittance) share
 * ONE `requiredRole`. Granting it here is what keeps the remit reachable;
 * splitting the atom is a FLOW change and is not this batch. Filed.
 * @type {readonly TransitionRole[]}
 */
export const AUTOMATION_ATOMS = Object.freeze([
  'po:issue',
  'po:fulfil',
  'po:close',
  'asn:carry',
  'asn:flag',
  'invoice:match',
  'invoice:pay',
  'rfq:close',
  'quotation:award',
  'quotation:reject',
  // RFx C2 (AR-06) — the award-cancel cascade reinstates the quotes the
  // cancelled award decided. A machine act only: no bundle holds it.
  'quotation:reinstate',
  // Material C2 — a newer trade name for the same supplier × material replaces
  // the earlier one. A machine act only: no bundle holds it.
  'materialname:replace',
  'pr:source',
  'pr:convert',
  'shipment:create',
  'shipment:advance',
  // UCX-P7 (BL-368) · UCX-D22 — PTI's escalated-PO decision is a HUMAN act
  // (procurement holds it), and the order's move (Confirmed / Rejected /
  // Closed) is the automation grant applying the choice the person recorded.
  // The atom therefore sits in both places, as `invoice:pay` does; a cascade
  // targets it, so leaving it off this list would make the move refuse at the
  // role gate and record nothing (the exact silence the fan-out's `catch`
  // hides).
  'po:escalation',
  // ⚠️ **`supplierdoc:verify` / `:reject` LEFT THIS LIST AT §82, BECAUSE THEIR
  // TRIGGER CHANGED.** They were here as machine acts of the "verification
  // pipeline" the flow no longer claims to be: both are now `user`-triggered and
  // surfaced, fired by a compliance officer on `/buyer/compliance`. An atom in
  // this list is granted to the CASCADE fan-out, which re-dispatches inside a
  // `catch {}` — so leaving a human review verb here would mean a future cascade
  // could verify a certificate on nobody's authority and fail silently if it
  // could not. No cascade targets them today (asserted in `businessRoles.test.js`
  // from `CASCADES`), so this removal changes no reachable act; it stops the list
  // from describing a machine that no longer exists. Their `compliance:*` twins
  // STAY — that flow is untouched and its verbs are still `system`.
  'compliance:verify',
  'compliance:reject',
  // PEX-8 — the end of a PO On Hold grace period runs by itself. A machine act only: no bundle holds it.
  'poonhold:execute'
]);

/**
 * Is this id one of the seeded system roles, or something someone invented?
 * @param {BusinessRoleId} id
 * @returns {id is SystemRoleId}
 */
export function isSystemRole(id) {
  return Object.prototype.hasOwnProperty.call(SYSTEM_ROLES, id);
}

/**
 * The atoms a set of role ids grants, deduped. Unknown ids contribute nothing.
 * @param {readonly BusinessRoleId[]} roles
 * @returns {readonly TransitionRole[]}
 */
export function atomsFor(roles) {
  const atoms = /** @type {Set<TransitionRole>} */ (new Set());
  for (const r of roles) {
    if (r === AUTOMATION_ROLE) {
      for (const a of AUTOMATION_ATOMS) atoms.add(a);
    } else if (isSystemRole(r)) {
      for (const a of SYSTEM_ROLES[r]) atoms.add(a);
    }
  }
  return [...atoms];
}

/**
 * The system roles that belong to a persona — the ONE place the sides split.
 * **This is what a persona MAY HOLD**: the identity panel's enumeration, the
 * storage allowlist, and the tenancy boundary `sideOfSystemRole` reads.
 *
 * ⚠️ **IT IS NOT THE SEED. SEE `SEEDED_SEAT_ROLES` BELOW, AND THE SPLIT IS THE
 * POINT.** One constant answered both questions until `buyer_all` landed, and
 * they are different questions: *what may this seat hold* and *what does it hold
 * on the day it opens*. Left merged, adding a role to the panel would have
 * GRANTED it to every seat in the portal — the ruling's own instruction was
 * **make it holdable, do not seed it**, and a single constant cannot express
 * both halves of that sentence.
 *
 * ⚠️ **`admin` IS ABSENT HERE ON PURPOSE, AND IT IS NOT AN OVERSIGHT.** It spans
 * BOTH tenancies, so listing it under `buyer` would make `PERSONA_ROLES.buyer`
 * span supplier atoms — and `personaCan('buyer', 'po:confirm')` would become
 * true, collapsing the tenancy answer that `nextActorFrom`, `catalogView` and
 * the `surfaceable` per-persona invariant all read. A persona is a SIDE; admin
 * is not on a side. It is a catalogue role, not a seat-picker option.
 *
 * ⚠️ **`buyer_all` IS PRESENT FOR THE MIRROR-IMAGE REASON.** It is on a side —
 * one side, by construction — so it collapses nothing: its atoms are a SUBSET of
 * what the six lanes already contribute, and `PERSONA_ROLES.buyer` is unchanged
 * by its presence (asserted in `buyerAll.test.js`). Holdable, and inert to every
 * tenancy answer.
 * @type {Readonly< Record<'buyer' | 'supplier', readonly SystemRoleId[]> >}
 */
export const PERSONA_SYSTEM_ROLES = Object.freeze({
  // ⚠️ **THE ANCHOR LEADS, MIRRORING THE SUPPLIER ROW** — narrowest first, so a
  // catalogue reader meets the role that grants nothing before the ones that
  // grant something, and the two sides read the same way round.
  buyer: Object.freeze(
    /** @type {readonly SystemRoleId[]} */ ([
      'buyer',
      ...BUYER_LANE_IDS,
      // AIB-2 BR-01 (BL-350) — the Expeditor is HOLDABLE on a buyer seat and
      // NOT seeded (`SEEDED_SEAT_ROLES` stays the six lanes) and NOT in
      // `buyer_all` (that seat is the six lanes' authority). A planner becomes
      // the Expeditor by adding this role.
      'expeditor',
      'buyer_all'
    ])
  ),
  supplier: Object.freeze(
    /** @type {readonly SystemRoleId[]} */ (['supplier', ...SUPPLIER_LANE_IDS])
  )
});

/**
 * ⚠️ **THE ZERO-ATOM ROLES, NAMED — AND THIS CONSTANT EXISTS TO CLOSE A
 * VACUITY, NOT TO DOCUMENT ONE.**
 *
 * The bilateral catalogue gate in `businessRoles.test.js` asserts over the UNION
 * of every bundle: nothing invented, nothing unheld. **A zero-atom bundle is
 * invisible to both directions** — it contributes no member to be checked and
 * removes none, so the gate is green whether an anchor holds nothing (intended)
 * or a LANE has been emptied to nothing (a silent catastrophe). The union
 * direction cannot tell those apart, because neither changes the union.
 *
 * So the emptiness is pinned POSITIVELY and bilaterally instead: the set of
 * zero-atom bundles must EQUAL this set. A lane emptied by accident joins it and
 * turns the gate red; an anchor that quietly gains an atom leaves it and turns
 * the gate red. Neither failure is expressible as "nothing is wrong".
 * @type {ReadonlySet<SystemRoleId>}
 */
export const TENANCY_ANCHORS = /** @type {Set<SystemRoleId>} */ (new Set(['buyer', 'supplier']));

/**
 * ⚠️ **WHAT A SEAT HOLDS WHEN IT OPENS — AND `buyer_all` IS DELIBERATELY NOT IN
 * IT** (operator ruling). *A role is holdable and unheld until somebody grants
 * it, and that is the correct state for a manager's seat*: it exists to be
 * given to a manager, not to be everybody's default.
 *
 * The demo seat still opens holding every LANE on its side, which is the
 * pre-existing ruling and is unchanged — seeding narrower would delete
 * affordances from a portal nobody asked to change. What changed is only that
 * the seed is now stated separately from the offer, so the two can differ.
 *
 * ⚠️ **A NARROWING GATE GUARDS THIS PAIR**: `buyerAll.test.js` asserts the seed
 * is a PROPER SUBSET of what the persona may hold, in both directions — every
 * seeded role is offerable (a seat cannot open holding something the panel would
 * refuse to give back), and at least one offerable role is unseeded (otherwise
 * the split is decorative and the next edit quietly re-merges it).
 * @type {Readonly< Record<'buyer' | 'supplier', readonly SystemRoleId[]> >}
 */
export const SEEDED_SEAT_ROLES = Object.freeze({
  buyer: Object.freeze(/** @type {readonly SystemRoleId[]} */ ([...BUYER_LANE_IDS])),
  // ⚠️ **ALL FOUR, AND THE ANCHOR IS ONE OF THEM** (operator ruling). The buyer
  // seat opens holding every lane on its side; the supplier seat now does the
  // same, plus the anchor that names the side. **A NARROWED SUPPLIER SEAT IS
  // REACHED BY REMOVAL**, exactly as the buyer panel works, and the
  // last-role-un-removable constraint applies identically — which is also what
  // retires the always-on last-role notice a one-role seat could never dismiss.
  supplier: Object.freeze(
    /** @type {readonly SystemRoleId[]} */ (['supplier', ...SUPPLIER_LANE_IDS])
  )
});

/**
 * Which system roles grant `atom`. Empty ⇒ nobody assignable holds it.
 *
 * ⚠️ **THE SUPERSET ROLES ARE DELIBERATELY EXCLUDED, AND THIS IS THE
 * UNIVERSALITY PROBLEM IN ITS SECOND FORM.** The operator filed the first: *a
 * derivation keyed on usage cannot see a member defined by universality.* This
 * is its inverse — **a member defined by universality POLLUTES every usage-keyed
 * answer.** Each of them holds every assignable atom on its reach, so an
 * unfiltered `rolesHolding` would name them on all of it and the cross-role
 * handoff would read *"Awaiting Finance / Super Admin"* — or *"/ Buyer
 * Operations"* — on every withheld verb in the portal.
 *
 * ⚠️ **A ROLE THAT HOLDS EVERYTHING IS NOT AN OWNER, IT IS A SUPERSET**
 * (operator ruling). The two statements are different and only one is an OWNER:
 * **finance owns `invoice:pay`; admin and buyer_all can also do it.** A handoff
 * answers *whose act is next*, so naming a superset tells a withheld seat
 * nothing it can act on. `SYSTEM_ROLES[…]` is where each superset's reach is
 * stated — plainly, in full, on its own catalogue row — which is the operator's
 * requirement that a wide role be named rather than hidden.
 *
 * ⚠️ **IT IS A SET RATHER THAN A SPECIAL CASE, ON PURPOSE.** The single
 * `!== 'admin'` this replaces was correct while there was one such role and
 * silently wrong the moment there were two — the shape that ships looking like a
 * working filter. `SUPERSET_ROLES` is asserted in `buyerAll.test.js` to be
 * exactly the roles whose atoms are a superset of another role's, DERIVED, so a
 * third one cannot be added without either joining the set or failing the gate.
 * @type {ReadonlySet<SystemRoleId>}
 */
export const SUPERSET_ROLES = /** @type {Set<SystemRoleId>} */ (new Set(['admin', 'buyer_all']));

/**
 * @param {TransitionRole} atom
 * @returns {readonly SystemRoleId[]}
 */
export function rolesHolding(atom) {
  return /** @type {SystemRoleId[]} */ (Object.keys(SYSTEM_ROLES))
    .filter((r) => !SUPERSET_ROLES.has(r))
    .filter((r) => SYSTEM_ROLES[r].includes(atom));
}
