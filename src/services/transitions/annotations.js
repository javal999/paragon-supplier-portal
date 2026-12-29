// ─────────────────────────────────────────────────────────────────────────────
// PF-2 · PURPOSE ANNOTATIONS — the ONE thing the schema does not carry.
//
// PF-1 draws the machine and cannot say what any of it is FOR
// (`PF1-NO-PURPOSE-ANNOTATION-01`). Every other column on that page is DERIVED:
// states, triggers, roles, required fields, hooks, boundaries, cascades, counts.
// Purpose is not derivable from any of them, and nothing derivable substitutes
// for it — `trigger: 'user'` says a person does it, never why a person would.
//
// So this batch AUTHORS it. That is a change in kind, and the whole design below
// exists to keep authored prose from becoming the thing that rots.
//
// ── ⚠️ AUTHORED PROSE, KEYED BY DERIVED IDENTITY ────────────────────────────
//   The annotation is NOT the sentence. It is an i18n KEY hung on a transition
//   id (or an entity key) that the registry already owns. The prose itself lives
//   in `lib/i18n/processFlowPurpose.js`, in both languages, and nothing here can
//   be read without going through the translation layer. Consequences:
//     · a purpose can never be English-only (MARKER-I18N-HOLE-01), and
//     · the annotation layer stays DATA — inspectable, testable, and pinnable
//       against the registry without parsing a sentence.
//
// ── ⚠️ THE BILATERAL PIN IS THE POINT, NOT THE PROSE ────────────────────────
//   `annotations.test.js` fails in BOTH directions, over `getKnownFlows()`:
//
//     · A REGISTERED TRANSITION WITH NO ANNOTATION → RED. A verb cannot ship
//       unexplained; somebody has to say what it is for.
//     · AN ANNOTATION NAMING NO LIVE TRANSITION → RED. Deleting or renaming a
//       verb FORCES the deletion of its annotation, so this file can only
//       shrink truthfully.
//
//   Neither direction alone is enough, and the second is the one nothing
//   normally checks — an annotation that outlives its subject is a sentence
//   describing a verb the tree no longer has, which reads exactly like a
//   sentence describing a verb it does (`C9-STALE-BY-FIX-01`, one layer along).
//   Precedent: `CENSUS-DERIVE-BILATERAL-01` (`looseEndCensus.js`), whose whole
//   argument transfers unchanged.
//
//   ⚠️ **AND IT IS A TEST, NOT A COMPILE ERROR — SAID OUT LOUD.** The
//   `FX_REFUSAL_KEY` pattern gets `Record<ClosedUnion, string>` and therefore a
//   BUILD failure when a union grows, because its population is a TYPE. This
//   population is DATA: transition ids are strings in flow files, and no type
//   knows them. So the strongest available pin is the floor, and pretending
//   otherwise by writing a `Record` over a hand-typed union would put a second
//   copy of the id list here — the exact thing the derivation refuses. The
//   i18n half below IS partly compile-checked (each key is written out, so a
//   typo is a runtime miss the test catches, never a silent concatenation).
//
// ── ⚠️ AUTHORED PROSE NEVER RESTATES A MACHINE FACT ─────────────────────────
//   State names, role names, trigger kinds and field lists RENDER FROM THE
//   REGISTRY, next to the sentence. The sentence carries ONLY purpose.
//
//   *"`t_gr_hold` moves a receipt from Under Inspection to Quality Hold"* is a
//   DEFECT, not an annotation: it restates two states the diagram already draws,
//   and it is wrong the day either is renamed — silently, because nothing
//   compares a sentence to a schema. **A SENTENCE THAT NEVER CONTAINS THE
//   NUMBER CANNOT DRIFT FROM IT** (`FLOOR-IN-PROSE-01` generalised, one surface
//   along).
//
//   Held structurally: `annotations.test.js` refuses any purpose string — EN or
//   ID — containing its own flow's state names, roles, required fields, hook
//   names, transition ids, entity key, or the four trigger tokens.
//   ⚠️ THE LIMIT, RECORDED: it catches the LITERAL restatement, not a
//   paraphrase of one. A test that tried to judge paraphrase would be judging
//   prose, and would go red on wording somebody improved — which trains people
//   to edit the test. The literal form is the drift-prone one anyway: it is the
//   form that names a token a rename will invalidate.
//
// ── ⚠️ NO CONCATENATED KEYS ─────────────────────────────────────────────────
//   Every key below is WRITTEN OUT. A computed key (`purpose.${t.id}`) would
//   make a missing translation invisible — a new verb ships and a reader sees
//   the raw key on screen, in both languages equally (the exact failure
//   `FX_REFUSAL_KEY` was built to end, CP-0 · 2e-c-6). Written out, the key a
//   test asserts and the key the page looks up are the same characters.
//
// ── WHY TWO MAPS RATHER THAN ONE ────────────────────────────────────────────
//   The ratified shape is `Record<TransitionId, {purposeKey}> & Record<
//   EntityKey, {purposeKey}>`. Kept as two named maps because the two halves
//   pin against DIFFERENT derived populations — every transition of every flow,
//   and every flow — so each gets its own bilateral test and its own failure
//   message. Merged, a missing entity purpose and a missing verb purpose would
//   fail as the same assertion, which is the kind of collapse that makes a red
//   test take ten minutes to read.
// ─────────────────────────────────────────────────────────────────────────────

/** One authored annotation. A KEY, never a sentence — see the header. */
/**
 * `purposeKey`:  The i18n key whose EN and ID values carry the purpose. Written out.
 *
 * @typedef {{
 *   readonly purposeKey: string;
 * }} PurposeAnnotation
 */

/** Purpose annotations, keyed by an identity the registry already owns. */
/** @typedef {Readonly<Record<string, PurposeAnnotation>>} FlowAnnotations */

/**
 * WHY EACH VERB EXISTS — one annotation per registered transition, in registry
 * order. The bilateral test pins this map to `getKnownFlows()` both ways.
 * @type {FlowAnnotations}
 */
export const TRANSITION_PURPOSE = Object.freeze({
  // ── purchaseOrder ──────────────────────────────────────────────────────────
  t_po_issue: { purposeKey: 'processFlows.purpose.t_po_issue' },
  t_po_view: { purposeKey: 'processFlows.purpose.t_po_view' },
  t_po_acknowledge: { purposeKey: 'processFlows.purpose.t_po_acknowledge' },
  t_po_confirm: { purposeKey: 'processFlows.purpose.t_po_confirm' },
  t_po_adjust: { purposeKey: 'processFlows.purpose.t_po_adjust' },
  t_po_reject: { purposeKey: 'processFlows.purpose.t_po_reject' },
  t_po_accept_counter: { purposeKey: 'processFlows.purpose.t_po_accept_counter' },
  t_po_reject_counter: { purposeKey: 'processFlows.purpose.t_po_reject_counter' },
  t_po_shipping_notice: { purposeKey: 'processFlows.purpose.t_po_shipping_notice' },
  t_po_switch_delivery_route: {
    purposeKey: 'processFlows.purpose.t_po_switch_delivery_route'
  },
  // BL-479 — Procurement decides on a rejected line; the supplier answers back.
  t_po_line_rejection_approve: {
    purposeKey: 'processFlows.purpose.t_po_line_rejection_approve'
  },
  t_po_line_rejection_refuse: {
    purposeKey: 'processFlows.purpose.t_po_line_rejection_refuse'
  },
  t_po_line_answer: { purposeKey: 'processFlows.purpose.t_po_line_answer' },
  // BL-480 — the planner records the follow-up on a closed PO line.
  t_po_line_followup: { purposeKey: 'processFlows.purpose.t_po_line_followup' },
  t_po_partial_deliver: { purposeKey: 'processFlows.purpose.t_po_partial_deliver' },
  t_po_deliver: { purposeKey: 'processFlows.purpose.t_po_deliver' },
  t_po_close: { purposeKey: 'processFlows.purpose.t_po_close' },
  // UCX-P7 (BL-368) · UCX-D22 — the escalated order: the record of PTI's act,
  // and the three moves the record cascades.
  t_po_ask_confirm: { purposeKey: 'processFlows.purpose.t_po_ask_confirm' },
  t_po_escalation_supplier_confirmed: {
    purposeKey: 'processFlows.purpose.t_po_escalation_supplier_confirmed'
  },
  t_po_escalation_sourcing_elsewhere: {
    purposeKey: 'processFlows.purpose.t_po_escalation_sourcing_elsewhere'
  },
  t_po_escalation_cancelled_in_sap: {
    purposeKey: 'processFlows.purpose.t_po_escalation_cancelled_in_sap'
  },
  t_po_escalation_still_waiting: {
    purposeKey: 'processFlows.purpose.t_po_escalation_still_waiting'
  },
  t_po_escalation_confirm: { purposeKey: 'processFlows.purpose.t_po_escalation_confirm' },
  t_po_escalation_source_elsewhere: {
    purposeKey: 'processFlows.purpose.t_po_escalation_source_elsewhere'
  },
  t_po_escalation_cancel: { purposeKey: 'processFlows.purpose.t_po_escalation_cancel' },

  // ── advanceShipNotice ──────────────────────────────────────────────────────
  t_asn_create: { purposeKey: 'processFlows.purpose.t_asn_create' },
  t_asn_submit: { purposeKey: 'processFlows.purpose.t_asn_submit' },
  t_asn_cancel: { purposeKey: 'processFlows.purpose.t_asn_cancel' },
  t_asn_in_transit: { purposeKey: 'processFlows.purpose.t_asn_in_transit' },
  t_asn_deliver: { purposeKey: 'processFlows.purpose.t_asn_deliver' },
  t_asn_discrepancy: { purposeKey: 'processFlows.purpose.t_asn_discrepancy' },
  t_asn_resolve_discrepancy: {
    purposeKey: 'processFlows.purpose.t_asn_resolve_discrepancy'
  },
  t_asn_request_exception: { purposeKey: 'processFlows.purpose.t_asn_request_exception' },
  t_asn_approve_exception: { purposeKey: 'processFlows.purpose.t_asn_approve_exception' },
  t_asn_reject_exception: { purposeKey: 'processFlows.purpose.t_asn_reject_exception' },
  t_asn_change_eta: { purposeKey: 'processFlows.purpose.t_asn_change_eta' },
  t_asn_acknowledge_inbound: {
    purposeKey: 'processFlows.purpose.t_asn_acknowledge_inbound'
  },

  // ── goodsReceipt ───────────────────────────────────────────────────────────
  t_gr_create: { purposeKey: 'processFlows.purpose.t_gr_create' },
  t_gr_start_inspection: { purposeKey: 'processFlows.purpose.t_gr_start_inspection' },
  t_gr_hold: { purposeKey: 'processFlows.purpose.t_gr_hold' },
  t_gr_request_retest: { purposeKey: 'processFlows.purpose.t_gr_request_retest' },
  t_gr_approve: { purposeKey: 'processFlows.purpose.t_gr_approve' },
  t_gr_partial_approve: { purposeKey: 'processFlows.purpose.t_gr_partial_approve' },
  t_gr_reject: { purposeKey: 'processFlows.purpose.t_gr_reject' },
  t_gr_post: { purposeKey: 'processFlows.purpose.t_gr_post' },

  // ── goodsReceiptLine ───────────────────────────────────────────────────────
  t_grline_inspect: { purposeKey: 'processFlows.purpose.t_grline_inspect' },
  t_grline_accept: { purposeKey: 'processFlows.purpose.t_grline_accept' },
  t_grline_reject: { purposeKey: 'processFlows.purpose.t_grline_reject' },
  t_grline_quarantine: { purposeKey: 'processFlows.purpose.t_grline_quarantine' },
  t_grline_release: { purposeKey: 'processFlows.purpose.t_grline_release' },
  t_grline_return: { purposeKey: 'processFlows.purpose.t_grline_return' },

  // ── invoice ────────────────────────────────────────────────────────────────
  t_invoice_create: { purposeKey: 'processFlows.purpose.t_invoice_create' },
  t_invoice_submit: { purposeKey: 'processFlows.purpose.t_invoice_submit' },
  t_invoice_match: { purposeKey: 'processFlows.purpose.t_invoice_match' },
  t_invoice_approve: { purposeKey: 'processFlows.purpose.t_invoice_approve' },
  t_invoice_release_payment: {
    purposeKey: 'processFlows.purpose.t_invoice_release_payment'
  },
  t_invoice_remit: { purposeKey: 'processFlows.purpose.t_invoice_remit' },
  t_invoice_dispute: { purposeKey: 'processFlows.purpose.t_invoice_dispute' },
  t_invoice_resubmit: { purposeKey: 'processFlows.purpose.t_invoice_resubmit' },
  t_invoice_resolve: { purposeKey: 'processFlows.purpose.t_invoice_resolve' },

  // ── invoiceMatch ───────────────────────────────────────────────────────────
  t_invmatch_await_gr: { purposeKey: 'processFlows.purpose.t_invmatch_await_gr' },
  t_invmatch_matched: { purposeKey: 'processFlows.purpose.t_invmatch_matched' },
  t_invmatch_qty_variance: { purposeKey: 'processFlows.purpose.t_invmatch_qty_variance' },
  t_invmatch_price_variance: {
    purposeKey: 'processFlows.purpose.t_invmatch_price_variance'
  },

  // ── rfq ────────────────────────────────────────────────────────────────────
  t_rfq_create: { purposeKey: 'processFlows.purpose.t_rfq_create' },
  t_rfq_publish: { purposeKey: 'processFlows.purpose.t_rfq_publish' },
  t_rfq_close: { purposeKey: 'processFlows.purpose.t_rfq_close' },
  t_rfq_award: { purposeKey: 'processFlows.purpose.t_rfq_award' },
  t_rfq_award_partial: { purposeKey: 'processFlows.purpose.t_rfq_award_partial' },
  t_rfq_award_cancel: { purposeKey: 'processFlows.purpose.t_rfq_award_cancel' },
  t_rfq_award_cancel_partial: { purposeKey: 'processFlows.purpose.t_rfq_award_cancel_partial' },
  t_rfq_award_sap_raised: { purposeKey: 'processFlows.purpose.t_rfq_award_sap_raised' },
  t_rfq_fx_pin: { purposeKey: 'processFlows.purpose.t_rfq_fx_pin' },
  t_rfq_cancel: { purposeKey: 'processFlows.purpose.t_rfq_cancel' },
  t_rfq_reopen: { purposeKey: 'processFlows.purpose.t_rfq_reopen' },

  // ── quotation ──────────────────────────────────────────────────────────────
  t_quotation_submit: { purposeKey: 'processFlows.purpose.t_quotation_submit' },
  t_quotation_review: { purposeKey: 'processFlows.purpose.t_quotation_review' },
  // RFx spec 2026-09-21 — the supplier's side of a tiered RFQ.
  t_rfqintent_respond: { purposeKey: 'processFlows.purpose.t_rfqintent_respond' },
  t_rfqintent_decline: { purposeKey: 'processFlows.purpose.t_rfqintent_decline' },
  t_rfqintent_withdraw: { purposeKey: 'processFlows.purpose.t_rfqintent_withdraw' },
  t_rfqconfidentiality_accept: { purposeKey: 'processFlows.purpose.t_rfqconfidentiality_accept' },
  t_rfqclarification_ask: { purposeKey: 'processFlows.purpose.t_rfqclarification_ask' },
  t_rfqclarification_answer: { purposeKey: 'processFlows.purpose.t_rfqclarification_answer' },
  t_quotation_award: { purposeKey: 'processFlows.purpose.t_quotation_award' },
  t_quotation_reject: { purposeKey: 'processFlows.purpose.t_quotation_reject' },
  t_quotation_reinstate: { purposeKey: 'processFlows.purpose.t_quotation_reinstate' },

  // ── shipment ───────────────────────────────────────────────────────────────
  t_shipment_create: { purposeKey: 'processFlows.purpose.t_shipment_create' },
  t_shipment_asn_received: { purposeKey: 'processFlows.purpose.t_shipment_asn_received' },
  t_shipment_depart: { purposeKey: 'processFlows.purpose.t_shipment_depart' },
  t_shipment_arrive_port: { purposeKey: 'processFlows.purpose.t_shipment_arrive_port' },
  t_shipment_customs: { purposeKey: 'processFlows.purpose.t_shipment_customs' },
  t_shipment_dock: { purposeKey: 'processFlows.purpose.t_shipment_dock' },
  t_shipment_unload: { purposeKey: 'processFlows.purpose.t_shipment_unload' },
  t_shipment_deliver: { purposeKey: 'processFlows.purpose.t_shipment_deliver' },

  // ── contract ───────────────────────────────────────────────────────────────
  t_contract_draft: { purposeKey: 'processFlows.purpose.t_contract_draft' },
  t_contract_activate: { purposeKey: 'processFlows.purpose.t_contract_activate' },
  t_contract_renew: { purposeKey: 'processFlows.purpose.t_contract_renew' },
  t_contract_terminate: { purposeKey: 'processFlows.purpose.t_contract_terminate' },

  // ── obligation ─────────────────────────────────────────────────────────────
  t_obligation_track: { purposeKey: 'processFlows.purpose.t_obligation_track' },
  t_obligation_complete: { purposeKey: 'processFlows.purpose.t_obligation_complete' },

  // ── purchaseRequisition ────────────────────────────────────────────────────
  t_pr_create: { purposeKey: 'processFlows.purpose.t_pr_create' },
  t_pr_submit: { purposeKey: 'processFlows.purpose.t_pr_submit' },
  t_pr_approve: { purposeKey: 'processFlows.purpose.t_pr_approve' },
  t_pr_reject: { purposeKey: 'processFlows.purpose.t_pr_reject' },
  t_pr_revise: { purposeKey: 'processFlows.purpose.t_pr_revise' },
  t_pr_source: { purposeKey: 'processFlows.purpose.t_pr_source' },
  t_pr_convert: { purposeKey: 'processFlows.purpose.t_pr_convert' },

  // ── supplierDocument ───────────────────────────────────────────────────────
  t_supplierdoc_request: { purposeKey: 'processFlows.purpose.t_supplierdoc_request' },
  t_supplierdoc_declare: { purposeKey: 'processFlows.purpose.t_supplierdoc_declare' },
  t_supplierdoc_submit: { purposeKey: 'processFlows.purpose.t_supplierdoc_submit' },
  t_supplierdoc_answer_coa: { purposeKey: 'processFlows.purpose.t_supplierdoc_answer_coa' },
  t_supplierdoc_renew: { purposeKey: 'processFlows.purpose.t_supplierdoc_renew' },
  t_supplierdoc_verify: { purposeKey: 'processFlows.purpose.t_supplierdoc_verify' },
  t_supplierdoc_reject: { purposeKey: 'processFlows.purpose.t_supplierdoc_reject' },

  // ── compliance ─────────────────────────────────────────────────────────────
  t_compliance_submit: { purposeKey: 'processFlows.purpose.t_compliance_submit' },
  t_compliance_verify: { purposeKey: 'processFlows.purpose.t_compliance_verify' },
  t_compliance_reject: { purposeKey: 'processFlows.purpose.t_compliance_reject' },

  // ── requirementResponse ────────────────────────────────────────────────────
  t_requirementresponse_submit: {
    purposeKey: 'processFlows.purpose.t_requirementresponse_submit'
  },
  t_requirementresponse_acknowledge: {
    purposeKey: 'processFlows.purpose.t_requirementresponse_acknowledge'
  },
  t_requirementresponse_promote: {
    purposeKey: 'processFlows.purpose.t_requirementresponse_promote'
  },
  t_requirementresponse_review: {
    purposeKey: 'processFlows.purpose.t_requirementresponse_review'
  },
  t_requirementresponse_accept: {
    purposeKey: 'processFlows.purpose.t_requirementresponse_accept'
  },
  t_requirementresponse_dispute: {
    purposeKey: 'processFlows.purpose.t_requirementresponse_dispute'
  },
  t_requirementresponse_resolve: {
    purposeKey: 'processFlows.purpose.t_requirementresponse_resolve'
  },

  // ── inventoryDeclaration ───────────────────────────────────────────────────
  t_inventorydeclaration_declare: {
    purposeKey: 'processFlows.purpose.t_inventorydeclaration_declare'
  },
  t_inventorydeclaration_record: {
    purposeKey: 'processFlows.purpose.t_inventorydeclaration_record'
  },

  // ── incomingShipment ───────────────────────────────────────────────────────
  t_incomingshipment_report: {
    purposeKey: 'processFlows.purpose.t_incomingshipment_report'
  },
  t_incomingshipment_ship: { purposeKey: 'processFlows.purpose.t_incomingshipment_ship' },
  t_incomingshipment_arrive: {
    purposeKey: 'processFlows.purpose.t_incomingshipment_arrive'
  },
  t_incomingshipment_track: {
    purposeKey: 'processFlows.purpose.t_incomingshipment_track'
  },
  t_incomingshipment_cancel: {
    purposeKey: 'processFlows.purpose.t_incomingshipment_cancel'
  },

  // ── enforcement ────────────────────────────────────────────────────────────
  t_enforcement_set: { purposeKey: 'processFlows.purpose.t_enforcement_set' },
  t_role_grant: { purposeKey: 'processFlows.purpose.t_role_grant' },
  t_calendar_day_set: { purposeKey: 'processFlows.purpose.t_calendar_day_set' },
  t_threepl_set: { purposeKey: 'processFlows.purpose.t_threepl_set' },
  t_supplier_set_update_mode: { purposeKey: 'processFlows.purpose.t_supplier_set_update_mode' },
  t_qualification_rule_set: { purposeKey: 'processFlows.purpose.t_qualification_rule_set' },
  t_sourcingtype_set: { purposeKey: 'processFlows.purpose.t_sourcingtype_set' },
  t_planninggroup_create: { purposeKey: 'processFlows.purpose.t_planninggroup_create' },
  t_planninggroup_rename: { purposeKey: 'processFlows.purpose.t_planninggroup_rename' },
  t_planninggroup_move_materials: {
    purposeKey: 'processFlows.purpose.t_planninggroup_move_materials'
  },
  t_planninggroup_retire: { purposeKey: 'processFlows.purpose.t_planninggroup_retire' },
  t_mrpcontroller_set: { purposeKey: 'processFlows.purpose.t_mrpcontroller_set' },
  t_mrpcontroller_unmap: { purposeKey: 'processFlows.purpose.t_mrpcontroller_unmap' },
  t_materialname_submit: { purposeKey: 'processFlows.purpose.t_materialname_submit' },
  t_materialname_approve: { purposeKey: 'processFlows.purpose.t_materialname_approve' },
  t_materialname_reject: { purposeKey: 'processFlows.purpose.t_materialname_reject' },
  t_materialname_load: { purposeKey: 'processFlows.purpose.t_materialname_load' },
  t_materialname_replace: { purposeKey: 'processFlows.purpose.t_materialname_replace' },
  t_simulation_override_set: { purposeKey: 'processFlows.purpose.t_simulation_override_set' },
  t_setting_set: { purposeKey: 'processFlows.purpose.t_setting_set' },
  t_reasoncode_set: { purposeKey: 'processFlows.purpose.t_reasoncode_set' },
  t_maxstock_set: { purposeKey: 'processFlows.purpose.t_maxstock_set' },
  t_ptimaxstock_set: { purposeKey: 'processFlows.purpose.t_ptimaxstock_set' },
  t_eventstocksplit_set: { purposeKey: 'processFlows.purpose.t_eventstocksplit_set' },

  // ── supplierApplication ────────────────────────────────────────────────────
  t_application_submit: { purposeKey: 'processFlows.purpose.t_application_submit' },
  t_application_start_review: {
    purposeKey: 'processFlows.purpose.t_application_start_review'
  },
  t_application_approve: { purposeKey: 'processFlows.purpose.t_application_approve' },
  t_application_reject: { purposeKey: 'processFlows.purpose.t_application_reject' },
  t_receiptdiscrepancy_acknowledge: {
    purposeKey: 'processFlows.purpose.t_receiptdiscrepancy_acknowledge'
  },
  t_receiptdiscrepancy_dispute: { purposeKey: 'processFlows.purpose.t_receiptdiscrepancy_dispute' },
  t_receiptdiscrepancy_resolve: { purposeKey: 'processFlows.purpose.t_receiptdiscrepancy_resolve' },
  t_calloff_release: { purposeKey: 'processFlows.purpose.t_calloff_release' },
  t_calloff_draft: { purposeKey: 'processFlows.purpose.t_calloff_draft' },
  t_calloff_edit_draft: { purposeKey: 'processFlows.purpose.t_calloff_edit_draft' },
  t_calloff_combine_drafts: { purposeKey: 'processFlows.purpose.t_calloff_combine_drafts' },
  t_calloff_release_draft: { purposeKey: 'processFlows.purpose.t_calloff_release_draft' },
  t_calloff_dismiss: { purposeKey: 'processFlows.purpose.t_calloff_dismiss' },
  t_calloff_change: { purposeKey: 'processFlows.purpose.t_calloff_change' },
  t_calloff_confirm: { purposeKey: 'processFlows.purpose.t_calloff_confirm' },
  t_calloff_confirm_new_date: { purposeKey: 'processFlows.purpose.t_calloff_confirm_new_date' },
  t_calloff_confirm_changes: { purposeKey: 'processFlows.purpose.t_calloff_confirm_changes' },
  t_calloff_confirm_partial: { purposeKey: 'processFlows.purpose.t_calloff_confirm_partial' },
  t_calloff_reject: { purposeKey: 'processFlows.purpose.t_calloff_reject' },
  t_calloff_approve: { purposeKey: 'processFlows.purpose.t_calloff_approve' },
  t_calloff_reject_confirmation: {
    purposeKey: 'processFlows.purpose.t_calloff_reject_confirmation'
  },
  t_calloff_dispatch: { purposeKey: 'processFlows.purpose.t_calloff_dispatch' },
  t_calloff_batch: { purposeKey: 'processFlows.purpose.t_calloff_batch' },
  t_calloff_shortfall_decision: {
    purposeKey: 'processFlows.purpose.t_calloff_shortfall_decision'
  },
  t_stockaccess_grant: { purposeKey: 'processFlows.purpose.t_stockaccess_grant' },
  t_stockaccess_change: { purposeKey: 'processFlows.purpose.t_stockaccess_change' },
  t_stockaccess_remove: { purposeKey: 'processFlows.purpose.t_stockaccess_remove' },
  t_stocksync_run: { purposeKey: 'processFlows.purpose.t_stocksync_run' },
  t_stocksync_pull: { purposeKey: 'processFlows.purpose.t_stocksync_pull' },
  t_capacity_submit: { purposeKey: 'processFlows.purpose.t_capacity_submit' },
  t_inventoryalert_close: { purposeKey: 'processFlows.purpose.t_inventoryalert_close' },
  t_calloffchase_close: { purposeKey: 'processFlows.purpose.t_calloffchase_close' },
  t_forecastversion_publish: { purposeKey: 'processFlows.purpose.t_forecastversion_publish' },
  t_forecastversion_reassign: { purposeKey: 'processFlows.purpose.t_forecastversion_reassign' },
  t_forecastview_record: { purposeKey: 'processFlows.purpose.t_forecastview_record' },
  t_sapchange_mark: { purposeKey: 'processFlows.purpose.t_sapchange_mark' },
  t_forecastoverride_record: { purposeKey: 'processFlows.purpose.t_forecastoverride_record' },
  t_warehousedecision_record: { purposeKey: 'processFlows.purpose.t_warehousedecision_record' },
  t_demandanticipation_publish: { purposeKey: 'processFlows.purpose.t_demandanticipation_publish' },
  t_consumption_record: { purposeKey: 'processFlows.purpose.t_consumption_record' },
  t_osiplevel_set: { purposeKey: 'processFlows.purpose.t_osiplevel_set' },
  t_osipparam_set: { purposeKey: 'processFlows.purpose.t_osipparam_set' },
  t_safetyorderchoice_set: { purposeKey: 'processFlows.purpose.t_safetyorderchoice_set' },
  t_capacitymonth_submit: { purposeKey: 'processFlows.purpose.t_capacitymonth_submit' },
  t_ltpinput_set: { purposeKey: 'processFlows.purpose.t_ltpinput_set' },
  // PSC-4 BR-07 (BL-339) — the Material Buffer's event calendar.
  t_eventcalendar_set: { purposeKey: 'processFlows.purpose.t_eventcalendar_set' },
  t_promotion_set: { purposeKey: 'processFlows.purpose.t_promotion_set' },
  t_whatifscenario_save: { purposeKey: 'processFlows.purpose.t_whatifscenario_save' },
  t_feedstock_confirm: { purposeKey: 'processFlows.purpose.t_feedstock_confirm' },
  // PSC-1 (BL-336) — the one-time weekly confirmation on the supplier's DA page.
  t_daconfirmation_confirm: {
    purposeKey: 'processFlows.purpose.t_daconfirmation_confirm'
  },
  // INV-D9 — "Ask supplier", the hub ask.
  t_supplierask_raise: { purposeKey: 'processFlows.purpose.t_supplierask_raise' },
  t_supplierask_answer: { purposeKey: 'processFlows.purpose.t_supplierask_answer' },
  t_supplierask_close: { purposeKey: 'processFlows.purpose.t_supplierask_close' },
  t_supplierask_withdraw: { purposeKey: 'processFlows.purpose.t_supplierask_withdraw' },
  // INV-D8 — PTI accepts additional capacity on a gap week.
  t_capacitydecision_accept: { purposeKey: 'processFlows.purpose.t_capacitydecision_accept' },
  // PEX-8 — PO On Hold: the planner suggests, the supplier chooses.
  t_poonhold_suggest: { purposeKey: 'processFlows.purpose.t_poonhold_suggest' },
  t_poonhold_choose: { purposeKey: 'processFlows.purpose.t_poonhold_choose' },
  t_poonhold_execute: { purposeKey: 'processFlows.purpose.t_poonhold_execute' },
  // PEX-12 [Proposed] — a PO cancellation request: the planner asks, the supplier acknowledges.
  t_pocancel_request: { purposeKey: 'processFlows.purpose.t_pocancel_request' },
  t_pocancel_acknowledge: { purposeKey: 'processFlows.purpose.t_pocancel_acknowledge' },
  // BL-227 — PTI undoes an acceptance.
  t_capacitydecision_withdraw: { purposeKey: 'processFlows.purpose.t_capacitydecision_withdraw' },
  // REQ-E03-02 / REQ-E03-04 / REQ-E03-05 — RFx management.
  t_rfi_create: { purposeKey: 'processFlows.purpose.t_rfi_create' },
  t_rfi_revise_draft: { purposeKey: 'processFlows.purpose.t_rfi_revise_draft' },
  t_rfi_publish: { purposeKey: 'processFlows.purpose.t_rfi_publish' },
  t_rfi_extend: { purposeKey: 'processFlows.purpose.t_rfi_extend' },
  t_rfi_close: { purposeKey: 'processFlows.purpose.t_rfi_close' },
  t_rfi_cancel: { purposeKey: 'processFlows.purpose.t_rfi_cancel' },
  t_rfiresponse_save: { purposeKey: 'processFlows.purpose.t_rfiresponse_save' },
  t_rfiresponse_submit: { purposeKey: 'processFlows.purpose.t_rfiresponse_submit' },
  t_rfiresponse_revise: { purposeKey: 'processFlows.purpose.t_rfiresponse_revise' },
  t_rfiintent_respond: { purposeKey: 'processFlows.purpose.t_rfiintent_respond' },
  t_rfiintent_decline: { purposeKey: 'processFlows.purpose.t_rfiintent_decline' },
  t_rfiintent_withdraw: { purposeKey: 'processFlows.purpose.t_rfiintent_withdraw' },
  t_rfpintent_respond: { purposeKey: 'processFlows.purpose.t_rfpintent_respond' },
  t_rfpintent_decline: { purposeKey: 'processFlows.purpose.t_rfpintent_decline' },
  t_rfpintent_withdraw: { purposeKey: 'processFlows.purpose.t_rfpintent_withdraw' },
  t_rfp_create: { purposeKey: 'processFlows.purpose.t_rfp_create' },
  t_rfp_revise_draft: { purposeKey: 'processFlows.purpose.t_rfp_revise_draft' },
  t_rfp_publish: { purposeKey: 'processFlows.purpose.t_rfp_publish' },
  t_rfp_extend: { purposeKey: 'processFlows.purpose.t_rfp_extend' },
  t_rfp_close: { purposeKey: 'processFlows.purpose.t_rfp_close' },
  t_rfp_cancel: { purposeKey: 'processFlows.purpose.t_rfp_cancel' },
  t_rfp_award: { purposeKey: 'processFlows.purpose.t_rfp_award' },
  t_rfp_award_partial: { purposeKey: 'processFlows.purpose.t_rfp_award_partial' },
  t_rfp_award_cancel: { purposeKey: 'processFlows.purpose.t_rfp_award_cancel' },
  t_rfp_award_cancel_partial: { purposeKey: 'processFlows.purpose.t_rfp_award_cancel_partial' },
  t_rfp_award_sap_raised: { purposeKey: 'processFlows.purpose.t_rfp_award_sap_raised' },
  t_rfpresponse_save: { purposeKey: 'processFlows.purpose.t_rfpresponse_save' },
  t_rfpresponse_submit: { purposeKey: 'processFlows.purpose.t_rfpresponse_submit' },
  t_rfpresponse_revise: { purposeKey: 'processFlows.purpose.t_rfpresponse_revise' },
  t_rfq_extend: { purposeKey: 'processFlows.purpose.t_rfq_extend' },
  t_rfq_revise_draft: { purposeKey: 'processFlows.purpose.t_rfq_revise_draft' },
  t_quotation_revise: { purposeKey: 'processFlows.purpose.t_quotation_revise' },
  t_negotiationround_open: { purposeKey: 'processFlows.purpose.t_negotiationround_open' },
  t_negotiationround_close: { purposeKey: 'processFlows.purpose.t_negotiationround_close' },
  t_rfp_round_open: { purposeKey: 'processFlows.purpose.t_rfp_round_open' },
  t_rfp_round_close: { purposeKey: 'processFlows.purpose.t_rfp_round_close' },
  t_rfpfirmoffer_submit: { purposeKey: 'processFlows.purpose.t_rfpfirmoffer_submit' },
  t_rfpfirmoffer_revise: { purposeKey: 'processFlows.purpose.t_rfpfirmoffer_revise' }
});

/**
 * WHAT EACH MACHINE IS ABOUT — one annotation per registered flow.
 *
 * A flow's purpose is not the sum of its verbs: `invoiceMatch` is four
 * `system` transitions and the reason it exists is "a wrong bill gets caught
 * before money moves". That is the sentence a reader needs FIRST, and no verb
 * carries it.
 * @type {FlowAnnotations}
 */
export const ENTITY_PURPOSE = Object.freeze({
  purchaseOrder: { purposeKey: 'processFlows.purpose.entity.purchaseOrder' },
  poEscalation: { purposeKey: 'processFlows.purpose.entity.poEscalation' },
  advanceShipNotice: { purposeKey: 'processFlows.purpose.entity.advanceShipNotice' },
  goodsReceipt: { purposeKey: 'processFlows.purpose.entity.goodsReceipt' },
  goodsReceiptLine: { purposeKey: 'processFlows.purpose.entity.goodsReceiptLine' },
  invoice: { purposeKey: 'processFlows.purpose.entity.invoice' },
  invoiceMatch: { purposeKey: 'processFlows.purpose.entity.invoiceMatch' },
  rfq: { purposeKey: 'processFlows.purpose.entity.rfq' },
  quotation: { purposeKey: 'processFlows.purpose.entity.quotation' },
  rfqIntent: { purposeKey: 'processFlows.purpose.entity.rfqIntent' },
  rfqConfidentiality: { purposeKey: 'processFlows.purpose.entity.rfqConfidentiality' },
  rfqClarification: { purposeKey: 'processFlows.purpose.entity.rfqClarification' },
  shipment: { purposeKey: 'processFlows.purpose.entity.shipment' },
  contract: { purposeKey: 'processFlows.purpose.entity.contract' },
  obligation: { purposeKey: 'processFlows.purpose.entity.obligation' },
  purchaseRequisition: { purposeKey: 'processFlows.purpose.entity.purchaseRequisition' },
  supplierDocument: { purposeKey: 'processFlows.purpose.entity.supplierDocument' },
  compliance: { purposeKey: 'processFlows.purpose.entity.compliance' },
  requirementResponse: { purposeKey: 'processFlows.purpose.entity.requirementResponse' },
  inventoryDeclaration: { purposeKey: 'processFlows.purpose.entity.inventoryDeclaration' },
  incomingShipment: { purposeKey: 'processFlows.purpose.entity.incomingShipment' },
  enforcement: { purposeKey: 'processFlows.purpose.entity.enforcement' },
  role: { purposeKey: 'processFlows.purpose.entity.role' },
  workingCalendar: { purposeKey: 'processFlows.purpose.entity.workingCalendar' },
  threePl: { purposeKey: 'processFlows.purpose.entity.threePl' },
  supplierOverlay: { purposeKey: 'processFlows.purpose.entity.supplierOverlay' },
  qualificationRule: { purposeKey: 'processFlows.purpose.entity.qualificationRule' },
  sourcingType: { purposeKey: 'processFlows.purpose.entity.sourcingType' },
  planningGroup: { purposeKey: 'processFlows.purpose.entity.planningGroup' },
  mrpController: { purposeKey: 'processFlows.purpose.entity.mrpController' },
  materialName: { purposeKey: 'processFlows.purpose.entity.materialName' },
  simulationOverride: { purposeKey: 'processFlows.purpose.entity.simulationOverride' },
  hubSetting: { purposeKey: 'processFlows.purpose.entity.hubSetting' },
  reasonCode: { purposeKey: 'processFlows.purpose.entity.reasonCode' },
  maxStock: { purposeKey: 'processFlows.purpose.entity.maxStock' },
  ptiMaxStock: { purposeKey: 'processFlows.purpose.entity.ptiMaxStock' },
  eventStockSplit: { purposeKey: 'processFlows.purpose.entity.eventStockSplit' },
  supplierApplication: { purposeKey: 'processFlows.purpose.entity.supplierApplication' },
  receiptDiscrepancy: { purposeKey: 'processFlows.purpose.entity.receiptDiscrepancy' },
  callOff: { purposeKey: 'processFlows.purpose.entity.callOff' },
  stockAccess: { purposeKey: 'processFlows.purpose.entity.stockAccess' },
  stockSync: { purposeKey: 'processFlows.purpose.entity.stockSync' },
  capacitySubmission: { purposeKey: 'processFlows.purpose.entity.capacitySubmission' },
  inventoryAlert: { purposeKey: 'processFlows.purpose.entity.inventoryAlert' },
  callOffChase: { purposeKey: 'processFlows.purpose.entity.callOffChase' },
  forecastVersion: { purposeKey: 'processFlows.purpose.entity.forecastVersion' },
  forecastView: { purposeKey: 'processFlows.purpose.entity.forecastView' },
  sapChangeMark: { purposeKey: 'processFlows.purpose.entity.sapChangeMark' },
  forecastOverride: { purposeKey: 'processFlows.purpose.entity.forecastOverride' },
  warehouseDecision: { purposeKey: 'processFlows.purpose.entity.warehouseDecision' },
  demandAnticipation: { purposeKey: 'processFlows.purpose.entity.demandAnticipation' },
  consumption: { purposeKey: 'processFlows.purpose.entity.consumption' },
  osipLevel: { purposeKey: 'processFlows.purpose.entity.osipLevel' },
  osipParam: { purposeKey: 'processFlows.purpose.entity.osipParam' },
  safetyOrderChoice: { purposeKey: 'processFlows.purpose.entity.safetyOrderChoice' },
  capacityMonth: { purposeKey: 'processFlows.purpose.entity.capacityMonth' },
  ltpInput: { purposeKey: 'processFlows.purpose.entity.ltpInput' },
  // PSC-4 BR-07 (BL-339) — the CNY and Typhoon windows.
  eventCalendar: { purposeKey: 'processFlows.purpose.entity.eventCalendar' },
  promotion: { purposeKey: 'processFlows.purpose.entity.promotion' },
  whatIfScenario: { purposeKey: 'processFlows.purpose.entity.whatIfScenario' },
  feedstockConfirmation: { purposeKey: 'processFlows.purpose.entity.feedstockConfirmation' },
  daConfirmation: { purposeKey: 'processFlows.purpose.entity.daConfirmation' },
  supplierAsk: { purposeKey: 'processFlows.purpose.entity.supplierAsk' },
  capacityDecision: { purposeKey: 'processFlows.purpose.entity.capacityDecision' },
  poOnHoldDecision: { purposeKey: 'processFlows.purpose.entity.poOnHoldDecision' },
  poCancellation: { purposeKey: 'processFlows.purpose.entity.poCancellation' },
  rfiEvent: { purposeKey: 'processFlows.purpose.entity.rfiEvent' },
  rfiResponse: { purposeKey: 'processFlows.purpose.entity.rfiResponse' },
  rfpEvent: { purposeKey: 'processFlows.purpose.entity.rfpEvent' },
  rfpResponse: { purposeKey: 'processFlows.purpose.entity.rfpResponse' },
  rfiIntent: { purposeKey: 'processFlows.purpose.entity.rfiIntent' },
  rfpIntent: { purposeKey: 'processFlows.purpose.entity.rfpIntent' },
  negotiationRound: { purposeKey: 'processFlows.purpose.entity.negotiationRound' },
  rfpOfferRound: { purposeKey: 'processFlows.purpose.entity.rfpOfferRound' },
  rfpFirmOffer: { purposeKey: 'processFlows.purpose.entity.rfpFirmOffer' }
});

/**
 * The i18n key for a transition's purpose, or `null` when none is annotated.
 *
 * ⚠️ **`null`, NEVER A FABRICATED KEY.** The bilateral test makes `null`
 * unreachable for a registered verb, so a surface reaching this branch is
 * looking up something the registry does not own — and the honest render for
 * that is silence, not `processFlows.purpose.<whatever-was-asked-for>` echoed
 * back at a reader as if it were a sentence.
 * @param {string} transitionId
 * @returns {string | null}
 */
export function transitionPurposeKey(transitionId) {
  return TRANSITION_PURPOSE[transitionId]?.purposeKey ?? null;
}

/**
 * The i18n key for a flow's purpose, or `null`. Same contract as above.
 * @param {string} entity
 * @returns {string | null}
 */
export function entityPurposeKey(entity) {
  return ENTITY_PURPOSE[entity]?.purposeKey ?? null;
}
