// ────────────────────────────────────────────────────────────────────────────
// Advance Ship Notice (ASN) flow — v2.2 Step 4 batch (i).
//
// The CANONICAL CREATION PATTERN reference. `t_asn_create` is a `creation`
// transition: the entity does not exist yet, so —
//   • CommandInput.entityId is OMITTED; the store assigns the ASN number and
//     returns it on CommandResult.entityId (no fabricated document number).
//   • Scope is derived from the PAYLOAD'S PARENT: `poReference` → the PO's
//     supplierId (CommandTarget.creationOwner). A supplier may create only for
//     its own PO — cross-supplier ⇒ SCOPE_DENIED (QueryScope on a creation
//     command, exactly as reads).
//   • Legality (parent PO must be approved and still open) is the
//     `asn_create_po_approved` policy hook — a cross-entity rule bound in the
//     mock adapter — and BR-02's open-quantity bound is `asn_lines_within_open`.
// Every future `creation` verb (invoice draft, PR, GR, …) reuses this shape.
//
// Discrepancy is a CROSS-ENTITY CASCADE (census G4): authored here, but fired by
// the GR mismatch verb in batch (ii), not a supplier action. In-Transit /
// Delivered are system (logistics) events — authored, wired when the logistics
// boundary lands. `states` lists transition-states only; no clock states.
// ────────────────────────────────────────────────────────────────────────────

/** @import { FlowDefinition } from '../schema' */
import { POLICY_HOOKS } from '../policyHooks';

/** @type {FlowDefinition} */
export const advanceShipNoticeFlow = {
  entity: 'advanceShipNotice',
  version: 1,
  states: [
    'Draft',
    'Submitted',
    'In Transit',
    'Delivered',
    'Discrepancy',
    'Cancelled',
    'Awaiting exception'
  ],
  initial: 'Draft',
  /** PF-0 · D-2 — ⚠️ THIS MACHINE DECLARES NO ENDING, and that is still the
   *  truthful answer rather than an omission — but the REASON changed and the
   *  old one is deleted rather than kept beside the new.
   *
   *  It read: *"`Discrepancy` has no resolution edge (it is censused, not
   *  declared)"*. **That went false at PF-1a**, when
   *  `t_asn_resolve_discrepancy` was authored ten lines below this comment, and
   *  it stayed on the page afterwards because nothing in this repository can
   *  fail on a stale sentence. `terminals: []` was RIGHT throughout, which is
   *  precisely what let the wrong justification survive: the value it explains
   *  never moved.
   *
   *  The current derivation, both states named: `Delivered` is left by
   *  `t_asn_discrepancy`, and `Discrepancy` is left by
   *  `t_asn_resolve_discrepancy`. Neither is an ending, so the array is empty
   *  because EVERY non-Draft state has an exit — not because one of them was
   *  stranded.
   *
   *  REQ-E07-04 added the one real ending: `Cancelled`, reached by the supplier
   *  withdrawing a Draft or Submitted ASN before anything was received. */
  terminals: ['Cancelled'],
  transitions: [
    {
      // CANONICAL creation verb — see the file header. Supplier drafts an ASN
      // against a Confirmed PO; the store assigns the number.
      id: 't_asn_create',
      from: [],
      to: 'Draft',
      trigger: 'creation',
      requiredRole: 'asn:create',
      requiredFields: ['poReference'],
      policyHooks: [
        POLICY_HOOKS.ASN_CREATE_PO_APPROVED,
        POLICY_HOOKS.ASN_CALLOFF_CONFIRMED,
        POLICY_HOOKS.ASN_LINES_WITHIN_OPEN,
        // BL-462b — a batch the ASN changes against the call-off's batch data
        // needs a reason.
        POLICY_HOOKS.ASN_BATCH_CHANGE_REASON,
        // BL-475 — the PO's delivery route: a callOffs PO takes an ASN only
        // from a confirmed call-off; a single PO one active ASN, not after
        // its first goods receipt.
        POLICY_HOOKS.ASN_ROUTE_VALID,
        // BL-51 — a 3PL the draft names is on the list and still offered.
        POLICY_HOOKS.ASN_THREE_PL_LISTED
      ],
      surfaceable: { surfaced: true },
      version: 1
    },
    {
      id: 't_asn_submit',
      from: ['Draft'],
      to: 'Submitted',
      trigger: 'user',
      requiredRole: 'asn:submit',
      requiredFields: ['carrier', 'trackingNumber', 'eta'],
      // REQ-E07-04 BR-04 — the rest of the required content (ship date, batch per
      // line) may already sit on the draft, so it is checked on the merged record
      // by a hook rather than demanded again in the payload.
      policyHooks: [
        POLICY_HOOKS.ASN_SUBMIT_COMPLETE,
        POLICY_HOOKS.ASN_LINES_WITHIN_OPEN,
        // BL-462b — a batch the ASN changes against the call-off's batch data
        // needs a reason.
        POLICY_HOOKS.ASN_BATCH_CHANGE_REASON,
        // AIB-1 BR-03 / BR-04 (BL-348) — the 4 ZWME021 sequence rules, checked
        // before the ASN would become an SAP inbound delivery.
        POLICY_HOOKS.ASN_SEQUENCE_RULES,
        // BL-51 — a 3PL the submission names is on the list and still offered.
        POLICY_HOOKS.ASN_THREE_PL_LISTED
      ],
      surfaceable: { surfaced: true },
      version: 1
    },
    {
      // REQ-E07-04 — the supplier withdraws a notice before anything arrived.
      // A cancelled notice stops counting toward open and in-transit quantity.
      id: 't_asn_cancel',
      // MR-6 BR-08 — an ASN awaiting a shelf-life exception has not shipped
      // either (`ASN_CANCELLABLE_STATES`, the list the page reads).
      from: ['Draft', 'Submitted', 'Awaiting exception'],
      to: 'Cancelled',
      trigger: 'user',
      requiredRole: 'asn:cancel',
      // BL-476 — a reason from the `asnCancel` list is required; `other` also
      // needs a note (`ASN_CANCEL_REASON_VALID`).
      requiredFields: ['cancelReason'],
      policyHooks: [POLICY_HOOKS.ASN_CANCEL_NOT_RECEIVED, POLICY_HOOKS.ASN_CANCEL_REASON_VALID],
      surfaceable: { surfaced: true },
      version: 1
    },
    {
      // MR-6 BR-08 — the supplier asks Quality for a shelf-life exception
      // instead of submitting. It carries what a submission carries, plus the
      // reason, and is legal only when shelf life is the one thing wrong
      // (`ASN_SHELF_LIFE_EXCEPTION_ONLY`). The request is appended to the ASN.
      id: 't_asn_request_exception',
      from: ['Draft'],
      to: 'Awaiting exception',
      trigger: 'user',
      requiredRole: 'asn:submit',
      requiredFields: ['carrier', 'trackingNumber', 'eta', 'reason'],
      policyHooks: [
        POLICY_HOOKS.ASN_SHELF_LIFE_EXCEPTION_ONLY,
        POLICY_HOOKS.ASN_LINES_WITHIN_OPEN,
        // BL-462b — a batch the ASN changes against the call-off's batch data
        // needs a reason.
        POLICY_HOOKS.ASN_BATCH_CHANGE_REASON,
        // AIB-1 BR-03 / BR-04 — an exception request carries what a submission
        // carries, so the sequence rules apply here too.
        POLICY_HOOKS.ASN_SEQUENCE_RULES,
        POLICY_HOOKS.ASN_THREE_PL_LISTED
      ],
      surfaceable: { surfaced: true },
      version: 1
    },
    {
      // MR-6 BR-08 — Quality (`compliance`, never `planning`: a planner may not
      // approve their own urgent receipt) approves. The ASN then passes the same
      // submission checks, with the shelf-life refusal waived for the lines the
      // request named; the goods are received into blocked stock.
      id: 't_asn_approve_exception',
      from: ['Awaiting exception'],
      to: 'Submitted',
      trigger: 'user',
      requiredRole: 'asn:approve-shelf-life',
      requiredFields: [],
      policyHooks: [
        POLICY_HOOKS.ASN_SUBMIT_COMPLETE,
        POLICY_HOOKS.ASN_LINES_WITHIN_OPEN
        // BL-462b — the batch change reason is checked on the supplier's request.
        // Quality gives no batch and no reason, so it is not asked again here.
      ],
      surfaceable: { surfaced: true },
      version: 1
    },
    {
      // MR-6 BR-08 — Quality refuses, with a reason the supplier sees; the ASN
      // goes back to Draft.
      id: 't_asn_reject_exception',
      from: ['Awaiting exception'],
      to: 'Draft',
      trigger: 'user',
      requiredRole: 'asn:approve-shelf-life',
      requiredFields: ['reason'],
      policyHooks: [POLICY_HOOKS.ASN_SHELF_LIFE_REASON_GIVEN],
      surfaceable: { surfaced: true },
      version: 1
    },
    {
      // MR-6 edge case 1 — the supplier moves the ETA of an ASN whose exception
      // was approved to a later date at which a line still fails the rule. The
      // approval stays in the record and a new decision is owed. Any other ETA
      // change is refused by name (`ASN_ETA_NEEDS_REAPPROVAL`): no other ETA
      // change on a submitted ASN exists in this portal.
      id: 't_asn_change_eta',
      from: ['Submitted'],
      to: 'Awaiting exception',
      trigger: 'user',
      requiredRole: 'asn:submit',
      requiredFields: ['eta'],
      policyHooks: [POLICY_HOOKS.ASN_ETA_NEEDS_REAPPROVAL],
      surfaceable: { surfaced: true },
      version: 1
    },
    {
      // Logistics event (authored; wired when the logistics boundary lands).
      id: 't_asn_in_transit',
      from: ['Submitted'],
      to: 'In Transit',
      trigger: 'system',
      requiredRole: 'asn:carry',
      requiredFields: [],
      policyHooks: [],
      surfaceable: {
        surfaced: false,
        because: 'external-fact',
        owner: 'tms',
        why:
          'A carrier feed reports departure (INT-TMS-01). No person here ' +
          'initiates it — and this verb is exactly why `trigger: system` ' +
          'reads as a statement about the SEAM rather than about the act.'
      },
      version: 1
    },
    {
      id: 't_asn_deliver',
      from: ['In Transit'],
      to: 'Delivered',
      trigger: 'system',
      requiredRole: 'asn:carry',
      requiredFields: [],
      policyHooks: [],
      surfaceable: {
        surfaced: false,
        because: 'external-fact',
        owner: 'tms',
        why:
          'A carrier feed reports delivery (INT-TMS-01); the supplier who ' +
          'physically delivered it does not press this.'
      },
      version: 1
    },
    {
      // Cross-entity cascade ← GR mismatch (batch ii). Authored, not yet wired.
      id: 't_asn_discrepancy',
      from: ['Submitted', 'In Transit', 'Delivered'],
      to: 'Discrepancy',
      trigger: 'cascade',
      requiredRole: 'asn:flag',
      requiredFields: [],
      policyHooks: [],
      surfaceable: {
        surfaced: false,
        because: 'computed',
        why:
          'Raised by the GR mismatch cascade. It is a consequence the ' +
          'platform derives from a receipt, not something anybody declares.'
      },
      version: 1
    },
    {
      // ⚠️ PF-1a — THE RESOLUTION EDGE. `t_invoice_resolve`'s shape exactly
      // (`invoice.flow.js`), which is the pattern the operator pointed at: the
      // same authority that raised the problem state clears it, payload-free,
      // no cascade, no artifact.
      //
      // A GR reject / partial-approve cascaded an ASN into `Discrepancy` and
      // NOTHING BROUGHT IT BACK — a problem state a user could enter and not
      // leave, which is exactly the loose end the criterion is about
      // (PF-0 census, now deleted).
      //
      // ⚠️ WHY IT LANDS AT `Delivered`, STATED BECAUSE THE CHOICE IS NOT FREE.
      // The discrepancy edge is legal from three states, so "return it to where
      // it was" is not derivable — the machine would have to REMEMBER the prior
      // state, which is history stored in a state field, the thing this codebase
      // refuses. `Delivered` is the honest landing point on the merits rather
      // than by elimination: a discrepancy is only ever raised BY A GOODS-RECEIPT
      // DISPOSITION, and a goods receipt exists only for goods that arrived. An
      // ASN sitting at Submitted when the cascade fired was already inconsistent
      // with its own receipt, and resolving is not the moment to preserve that.
      id: 't_asn_resolve_discrepancy',
      from: ['Discrepancy'],
      to: 'Delivered',
      trigger: 'user',
      requiredRole: 'asn:flag',
      requiredFields: [],
      policyHooks: [],
      surfaceable: { surfaced: true },
      version: 1
    },
    {
      // AIB-2 BR-01 / BR-02 (BL-350) — THE EXPEDITOR'S INBOUND ACKNOWLEDGMENT.
      //
      // ⚠️ **A FACT, NOT A MOVE (`statePreserving`).** The acknowledgment says
      // one planning-side seat has seen the inbound information; it does not
      // change where the shipment is. The record (who and when) lives in its
      // own store (`inboundAcknowledgmentStore`), joined onto the ASN on read —
      // the ASN's own status stays what the shipping lane put it at.
      //
      // ⚠️ **`to` IS `Submitted` BECAUSE THAT IS THE EARLIEST LEGAL FROM-STATE
      // AND `to` MUST BE A MEMBER OF `from`.** The dispatcher applies a
      // state-preserving transition with the entity's CURRENT state, so no ASN
      // is moved here; the declaration is only kept truthful about that rule.
      //
      // The supplier's GR acknowledge/dispute (REQ-E07-06 AC-03) is a DIFFERENT
      // act on a DIFFERENT entity (`receiptDiscrepancy`) and neither waits on
      // this one (AIB-2 BR-04).
      id: 't_asn_acknowledge_inbound',
      from: ['Submitted', 'In Transit', 'Delivered', 'Discrepancy'],
      to: 'Submitted',
      statePreserving: true,
      trigger: 'user',
      requiredRole: 'inbound:acknowledge',
      requiredFields: [],
      policyHooks: [POLICY_HOOKS.INBOUND_ACKNOWLEDGMENT_UNACKNOWLEDGED],
      surfaceable: { surfaced: true },
      version: 1
    }
  ]
};
