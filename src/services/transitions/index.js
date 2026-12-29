// ────────────────────────────────────────────────────────────────────────────
// Transition schema — public barrel (v2.2 Step 3.1).
//
// Importing this module also SEEDS the process-wide registry with every shipped
// flow, so `getKnownFlows()` reflects the loaded machine set. Registration is a
// one-time side effect (ES module single-eval); import this barrel — not the
// bare `registry` module — when you want the seeded view.
// ────────────────────────────────────────────────────────────────────────────

export * from './schema';
export * from './validate';
export * from './registry';
export * from './legality';
export * from './policyHooks';
export * from './roles';
export * from './businessRoles';
export * from './events';
export * from './dispatcher';
export * from './settleFaults';
// Importing ./policies binds the policy-hook implementations (side effect).
export * from './policies';
export * from './grRollup';
export * from './invoiceRollup';
export * from './fulfilmentRules';
export * from './fulfilmentConfig';
export * from './callOffRules';
export * from './callOffBatches';
export * from './asnBatchChange';
export * from './callOffTolerance';
export * from './inventoryConfig';
export * from './inventoryRules';
export * from './capacityRules';
export * from './inventoryAlertRules';
export * from './forecastConfig';
export * from './rfxRules';
export * from './forecastRules';
export * from './cascades';
export { purchaseOrderFlow } from './flows/purchaseOrder.flow';
export { poEscalationFlow } from './flows/poEscalation.flow';
export { advanceShipNoticeFlow } from './flows/advanceShipNotice.flow';
export { goodsReceiptFlow } from './flows/goodsReceipt.flow';
export { goodsReceiptLineFlow } from './flows/goodsReceiptLine.flow';
export { invoiceFlow } from './flows/invoice.flow';
export { invoiceMatchFlow } from './flows/invoiceMatch.flow';
export { rfqFlow } from './flows/rfq.flow';
export { quotationFlow } from './flows/quotation.flow';
export { shipmentFlow } from './flows/shipment.flow';
export { contractFlow } from './flows/contract.flow';
export { obligationFlow } from './flows/obligation.flow';
export { purchaseRequisitionFlow } from './flows/purchaseRequisition.flow';
export { supplierDocumentFlow } from './flows/supplierDocument.flow';
export { complianceFlow } from './flows/compliance.flow';
export { requirementResponseFlow } from './flows/requirementResponse.flow';
export { inventoryDeclarationFlow } from './flows/inventoryDeclaration.flow';
export { incomingShipmentFlow } from './flows/incomingShipment.flow';
export { enforcementFlow } from './flows/enforcement.flow';
export { roleFlow } from './flows/role.flow';
export { workingCalendarFlow } from './flows/workingCalendar.flow';
export { eventCalendarFlow } from './flows/eventCalendar.flow';
export { threePlFlow } from './flows/threePl.flow';
export { supplierOverlayFlow } from './flows/supplierOverlay.flow';
export { qualificationRuleFlow } from './flows/qualificationRule.flow';
export { sourcingTypeFlow } from './flows/sourcingType.flow';
export { planningGroupFlow } from './flows/planningGroup.flow';
export { mrpControllerFlow } from './flows/mrpController.flow';
export { materialNameFlow } from './flows/materialName.flow';
export { simulationOverrideFlow } from './flows/simulationOverride.flow';
export { hubSettingFlow } from './flows/hubSetting.flow';
export { reasonCodeFlow } from './flows/reasonCode.flow';
export { maxStockFlow } from './flows/maxStock.flow';
export { ptiMaxStockFlow } from './flows/ptiMaxStock.flow';
export { eventStockSplitFlow } from './flows/eventStockSplit.flow';
export { supplierApplicationFlow } from './flows/supplierApplication.flow';
export { receiptDiscrepancyFlow } from './flows/receiptDiscrepancy.flow';
export { callOffFlow } from './flows/callOff.flow';
export { callOffChaseFlow } from './flows/callOffChase.flow';
export { stockAccessFlow } from './flows/stockAccess.flow';
export { stockSyncFlow } from './flows/stockSync.flow';
export { capacitySubmissionFlow } from './flows/capacitySubmission.flow';
export { inventoryAlertFlow } from './flows/inventoryAlert.flow';
export { forecastVersionFlow } from './flows/forecastVersion.flow';
export { forecastViewFlow } from './flows/forecastView.flow';
export { sapChangeMarkFlow } from './flows/sapChangeMark.flow';
export { forecastOverrideFlow } from './flows/forecastOverride.flow';
export { warehouseDecisionFlow } from './flows/warehouseDecision.flow';
export { demandAnticipationFlow } from './flows/demandAnticipation.flow';
export { consumptionFlow } from './flows/consumption.flow';
export { osipLevelFlow } from './flows/osipLevel.flow';
export { osipParamFlow } from './flows/osipParam.flow';
export { ltpInputFlow } from './flows/ltpInput.flow';
export { safetyOrderChoiceFlow } from './flows/safetyOrderChoice.flow';
export { promotionFlow } from './flows/promotion.flow';
export { capacityMonthFlow } from './flows/capacityMonth.flow';
export { whatIfScenarioFlow } from './flows/whatIfScenario.flow';
export { feedstockConfirmationFlow } from './flows/feedstockConfirmation.flow';
export { daConfirmationFlow } from './flows/daConfirmation.flow';
export { supplierAskFlow } from './flows/supplierAsk.flow';
export { capacityDecisionFlow } from './flows/capacityDecision.flow';
export { poOnHoldDecisionFlow } from './flows/poOnHoldDecision.flow';
export { poCancellationFlow } from './flows/poCancellation.flow';
export { rfiEventFlow } from './flows/rfiEvent.flow';
export { rfiResponseFlow } from './flows/rfiResponse.flow';
export { rfpEventFlow } from './flows/rfpEvent.flow';
export { rfpResponseFlow } from './flows/rfpResponse.flow';
export { negotiationRoundFlow } from './flows/negotiationRound.flow';
export { rfpOfferRoundFlow } from './flows/rfpOfferRound.flow';
export { rfpFirmOfferFlow } from './flows/rfpFirmOffer.flow';
export { rfiIntentFlow } from './flows/rfiIntent.flow';
export { rfpIntentFlow } from './flows/rfpIntent.flow';
export { rfqIntentFlow } from './flows/rfqIntent.flow';
export { rfqConfidentialityFlow } from './flows/rfqConfidentiality.flow';
export { rfqClarificationFlow } from './flows/rfqClarification.flow';
export * from './customRoles';

import { flowRegistry } from './registry';
import { purchaseOrderFlow } from './flows/purchaseOrder.flow';
import { advanceShipNoticeFlow } from './flows/advanceShipNotice.flow';
import { goodsReceiptFlow } from './flows/goodsReceipt.flow';
import { goodsReceiptLineFlow } from './flows/goodsReceiptLine.flow';
import { invoiceFlow } from './flows/invoice.flow';
import { invoiceMatchFlow } from './flows/invoiceMatch.flow';
import { rfqFlow } from './flows/rfq.flow';
import { quotationFlow } from './flows/quotation.flow';
import { rfqIntentFlow } from './flows/rfqIntent.flow';
import { rfqConfidentialityFlow } from './flows/rfqConfidentiality.flow';
import { rfqClarificationFlow } from './flows/rfqClarification.flow';
import { shipmentFlow } from './flows/shipment.flow';
import { contractFlow } from './flows/contract.flow';
import { obligationFlow } from './flows/obligation.flow';
import { purchaseRequisitionFlow } from './flows/purchaseRequisition.flow';
import { supplierDocumentFlow } from './flows/supplierDocument.flow';
import { complianceFlow } from './flows/compliance.flow';
import { requirementResponseFlow } from './flows/requirementResponse.flow';
import { inventoryDeclarationFlow } from './flows/inventoryDeclaration.flow';
import { incomingShipmentFlow } from './flows/incomingShipment.flow';
import { enforcementFlow } from './flows/enforcement.flow';
import { roleFlow } from './flows/role.flow';
import { workingCalendarFlow } from './flows/workingCalendar.flow';
import { eventCalendarFlow } from './flows/eventCalendar.flow';
import { threePlFlow } from './flows/threePl.flow';
import { supplierOverlayFlow } from './flows/supplierOverlay.flow';
import { qualificationRuleFlow } from './flows/qualificationRule.flow';
import { sourcingTypeFlow } from './flows/sourcingType.flow';
import { planningGroupFlow } from './flows/planningGroup.flow';
import { mrpControllerFlow } from './flows/mrpController.flow';
import { materialNameFlow } from './flows/materialName.flow';
import { simulationOverrideFlow } from './flows/simulationOverride.flow';
import { hubSettingFlow } from './flows/hubSetting.flow';
import { reasonCodeFlow } from './flows/reasonCode.flow';
import { maxStockFlow } from './flows/maxStock.flow';
import { ptiMaxStockFlow } from './flows/ptiMaxStock.flow';
import { eventStockSplitFlow } from './flows/eventStockSplit.flow';
import { supplierApplicationFlow } from './flows/supplierApplication.flow';
import { receiptDiscrepancyFlow } from './flows/receiptDiscrepancy.flow';
import { callOffFlow } from './flows/callOff.flow';
import { callOffChaseFlow } from './flows/callOffChase.flow';
import { stockAccessFlow } from './flows/stockAccess.flow';
import { stockSyncFlow } from './flows/stockSync.flow';
import { capacitySubmissionFlow } from './flows/capacitySubmission.flow';
import { inventoryAlertFlow } from './flows/inventoryAlert.flow';
import { forecastVersionFlow } from './flows/forecastVersion.flow';
import { forecastViewFlow } from './flows/forecastView.flow';
import { sapChangeMarkFlow } from './flows/sapChangeMark.flow';
import { forecastOverrideFlow } from './flows/forecastOverride.flow';
import { warehouseDecisionFlow } from './flows/warehouseDecision.flow';
import { demandAnticipationFlow } from './flows/demandAnticipation.flow';
import { consumptionFlow } from './flows/consumption.flow';
import { osipLevelFlow } from './flows/osipLevel.flow';
import { osipParamFlow } from './flows/osipParam.flow';
import { ltpInputFlow } from './flows/ltpInput.flow';
import { safetyOrderChoiceFlow } from './flows/safetyOrderChoice.flow';
import { promotionFlow } from './flows/promotion.flow';
import { capacityMonthFlow } from './flows/capacityMonth.flow';
import { whatIfScenarioFlow } from './flows/whatIfScenario.flow';
import { feedstockConfirmationFlow } from './flows/feedstockConfirmation.flow';
import { daConfirmationFlow } from './flows/daConfirmation.flow';
import { supplierAskFlow } from './flows/supplierAsk.flow';
import { capacityDecisionFlow } from './flows/capacityDecision.flow';
import { poOnHoldDecisionFlow } from './flows/poOnHoldDecision.flow';
import { poCancellationFlow } from './flows/poCancellation.flow';
import { poEscalationFlow } from './flows/poEscalation.flow';
import { rfiEventFlow } from './flows/rfiEvent.flow';
import { rfiResponseFlow } from './flows/rfiResponse.flow';
import { rfpEventFlow } from './flows/rfpEvent.flow';
import { rfpResponseFlow } from './flows/rfpResponse.flow';
import { negotiationRoundFlow } from './flows/negotiationRound.flow';
import { rfpOfferRoundFlow } from './flows/rfpOfferRound.flow';
import { rfpFirmOfferFlow } from './flows/rfpFirmOffer.flow';
import { rfiIntentFlow } from './flows/rfiIntent.flow';
import { rfpIntentFlow } from './flows/rfpIntent.flow';

// Seed the shipped flows onto the singleton.
flowRegistry.register(purchaseOrderFlow); // Step 3.1 — PO
flowRegistry.register(poEscalationFlow); // UCX-P7 (BL-368) — the escalated-PO record
flowRegistry.register(advanceShipNoticeFlow); // Step 4 (i) — ASN
flowRegistry.register(goodsReceiptFlow); // Step 4 (ii) — GR header
flowRegistry.register(goodsReceiptLineFlow); // Step 4 (ii) — GR line sub-flow (census G2)
flowRegistry.register(invoiceFlow); // Step 4 (iii) — Invoice (DR-7 canonical)
flowRegistry.register(invoiceMatchFlow); // Step 4 (iii) — Invoice match sub-flow (census G2)
flowRegistry.register(rfqFlow); // Step 4 (iv) — RFQ (cascade source: t_rfq_award)
flowRegistry.register(quotationFlow); // Step 4 (iv) — Quotation (cascade targets: award/reject)
// RFx spec 2026-09-21 — the supplier's side of a tiered RFQ: intent, the
// confidentiality terms, and clarification questions.
flowRegistry.register(rfqIntentFlow);
flowRegistry.register(rfqConfidentialityFlow);
flowRegistry.register(rfqClarificationFlow);
// F0.4 — the 5 remaining lifecycle machines (census #2/#7/#8/#9/#10). Author-
// unwired: inert registry data, NO CommandTarget, wired per Stage-2 surface
// (FORK-2 hybrid). Phase 2′ exit: contract-complete, not behavior-complete.
flowRegistry.register(shipmentFlow); // census #2 — Shipment (TMS-owned, INT-TMS-01)
flowRegistry.register(contractFlow); // census #7 — Contract
flowRegistry.register(obligationFlow); // census #8 — Obligation
flowRegistry.register(purchaseRequisitionFlow); // census #9 — Purchase requisition
flowRegistry.register(supplierDocumentFlow); // census #10 — Supplier document
// I3.1 — the ONE canonical compliance machine (census #11–15, the 5 fragmented
// vocabularies collapsed). Author-unwired: inert registry data, NO CommandTarget
// (LivenessRegistry derives SIMULATED); wires against the real cert registry post
// Track-R harvest. NO creation edge — `Missing` is the natural born-state.
flowRegistry.register(complianceFlow); // census #11–15 — Compliance (canonical)
// SDC-2a — the P1 supplier-submission spine. The submit is WIRED (the ONE
// supplier-owned creation verb, mirroring t_quotation_submit); the buyer
// lifecycle (review/accept/dispute) + draft promotion are authored-unwired.
flowRegistry.register(requirementResponseFlow); // SDC-2a — RequirementResponse
// SDC-3a — the two additional supplier-submission objects on the SubmissionSession.
// declare = degenerate single-state snapshot (WIRED); report births Booked (WIRED),
// ship/arrive/cancel authored-unwired (FORK-2). ETA revision named-deferred (④).
flowRegistry.register(inventoryDeclarationFlow); // SDC-3a — InventoryDeclaration
flowRegistry.register(incomingShipmentFlow); // SDC-3a — IncomingShipment
// CP-3 · E2 — the enforcement-setting recording verb. A DEGENERATE SINGLE-STATE
// machine on purpose: the modes are a RECORDED VALUE on an append-only ledger,
// never states, because a ratchet that fired on a lapsed review date would be a
// clock trigger (law 0.5). WIRED — but no gate reads the setting yet (E3).
flowRegistry.register(enforcementFlow); // CP-3 · E2 — Enforcement
// DUPLICATE-AND-NARROW — the privilege-grant recording verb. The SAME degenerate
// single-state shape as enforcement, for the same reason: a system role has no
// lifecycle, it has a ledger of what has been copied from it. WIRED, because a
// grant that left no TransitionEvent would be the only privilege-granting act in
// the platform with no audit record (D3).
flowRegistry.register(roleFlow); // Duplicate-and-narrow — Role
// BL-50 — the hub's working calendar. The same degenerate single-state ledger
// shape: a day has no lifecycle, it has a ledger of rulings. Every deadline is
// derived from the calendar at read, so nothing cascades from a ruling.
flowRegistry.register(workingCalendarFlow); // BL-50 — Working calendar
// PSC-4 BR-07 (BL-339) — the Material Buffer's event calendar (CNY, Typhoon).
// The same degenerate single-state ledger shape; ADM maintains it. WIRED, so
// every window lands in the audit trail and records its DRC-D16 inputs.
flowRegistry.register(eventCalendarFlow); // PSC-4 — Event calendar
// BL-51 — the administrator's 3PL list. The same degenerate single-state ledger
// shape: a 3PL on the list has no lifecycle, it has a ledger of changes. WIRED,
// so every change to where a tracking link points lands in the audit trail.
flowRegistry.register(threePlFlow); // BL-51 — 3PL list
// Material A1 — a supplier's hub-mastered fields (its stock update mode). The
// same degenerate single-state ledger shape; WIRED, so every change of a
// supplier's mode lands in the audit trail with who and when (MR-1 AC-06).
flowRegistry.register(supplierOverlayFlow); // Material A1 — supplier overlay
// Material G1 — the documents each qualification level requires. The same
// degenerate single-state ledger shape; WIRED, so every change of a list lands
// in the audit trail with who and when (MR-10 BR-04).
flowRegistry.register(qualificationRuleFlow); // Material G1 — qualification lists
// Material G2 — the sourcing type map (MR-10 BR-06). The same ledger shape;
// WIRED, so every change of a category's type lands in the audit trail.
flowRegistry.register(sourcingTypeFlow); // Material G2 — sourcing type map
// Material C5 — planning groups under SAP material groups (MR-8). WIRED, so
// every create, rename, move and retirement lands in the audit trail.
flowRegistry.register(planningGroupFlow); // Material C5 — planning groups
// Material C4 — the MRP controller list (who a material's SAP planner code is).
// The same degenerate single-state ledger shape; WIRED, so every mapping change
// lands in the audit trail with who and when (MR-5 BR-02).
flowRegistry.register(mrpControllerFlow); // Material C4 — MRP controller list
// Material C2 — supplier trade names: the supplier submits, Material Planning
// approves or rejects, PTI may load approved names in bulk (MR-3).
flowRegistry.register(materialNameFlow); // Material C2 — supplier trade names
// Material E1 — a planner's input to the stock simulation (MR-7 BR-08):
// creation-only, the `sapChangeMark` shape. Nothing else about the simulation
// is stored (AD-1).
flowRegistry.register(simulationOverrideFlow); // Material E1 — stock simulation planner input
// BL-32 — the administrator's rule values: one verb with typed keys, the same
// degenerate single-state ledger shape. Every rule reads the value in force at
// evaluation, so nothing cascades from a change.
flowRegistry.register(hubSettingFlow); // BL-32 — rule values
// BL-32 — the administrator's reason lists: the 3PL list's single-state shape.
flowRegistry.register(reasonCodeFlow); // BL-32 — reason codes
// REQ-E06-04 BR-06 — Procurement's maximum stock per supplier × material: the
// same single-state ledger shape. The reconcile reads the value in force at read.
flowRegistry.register(maxStockFlow); // REQ-E06-04 — maximum stock
flowRegistry.register(ptiMaxStockFlow); // BL-482d (CLO-8 BR-03) — PTI's maximum stock per material
flowRegistry.register(eventStockSplitFlow); // BL-482c (CLO-8 BR-04) — event stock split per kind, supplier, material
flowRegistry.register(supplierApplicationFlow); // B1 — Supplier onboarding
flowRegistry.register(receiptDiscrepancyFlow); // REQ-E07-06 — receipt discrepancy response
flowRegistry.register(callOffFlow); // REQ-E09-01 / 03 / 04 — call-offs under an umbrella PO
// AIB-3 (BL-351) — the planner closes a missing-ASN chase; the chase itself is
// derived at read, one working day after a call-off is sent with no ASN.
flowRegistry.register(callOffChaseFlow); // AIB-3 — missing-ASN chase
flowRegistry.register(stockAccessFlow); // REQ-E08-03 — supplier access to PTI stock
flowRegistry.register(stockSyncFlow); // REQ-E08-02 — API stock sync
flowRegistry.register(capacitySubmissionFlow); // REQ-E08-04 — capacity confirmation
flowRegistry.register(inventoryAlertFlow); // REQ-E08-05 — inventory and capacity alerts
flowRegistry.register(forecastVersionFlow); // REQ-E06-01 / REQ-E06-03 — forecast versions
flowRegistry.register(forecastViewFlow); // REQ-E06-01 — supplier views of a version
flowRegistry.register(sapChangeMarkFlow); // REQ-E14-13 BR-07 — a reschedule proposal taken to SAP
flowRegistry.register(forecastOverrideFlow); // REQ-E14-11 X-06 — a planner's override of the demand forecast
flowRegistry.register(warehouseDecisionFlow); // FUX-D3 — a planner's decision for a warehouse week that does not fit
flowRegistry.register(demandAnticipationFlow); // CAP-10 — the planner freezes the demand anticipation of the current horizon
flowRegistry.register(consumptionFlow); // CAP-11 — the planner records a material's weekly consumption
flowRegistry.register(osipLevelFlow); // DRC-D11 — the planner sets a material's OSIP level
flowRegistry.register(capacityMonthFlow); // BL-269 — the supplier states capacity by month beyond the weekly buckets
flowRegistry.register(ltpInputFlow); // BL-267 — the planner uploads LTP A, Festive, B and the choice
flowRegistry.register(safetyOrderChoiceFlow); // BL-481a — the planner keeps, changes or removes DA week 1's safety order
flowRegistry.register(promotionFlow); // BL-235 — the planner enters a promotion for one SKU
flowRegistry.register(osipParamFlow); // team answers 2026-10-28 — Z, g, f, pull agreement, bottleneck LT
flowRegistry.register(whatIfScenarioFlow); // DRC-17 — the planner saves a what-if scenario
// BL-194 / DRC-8 — the supplier confirms its current feedstock with a date: the
// same degenerate single-state snapshot shape, append-only (DRC-D17).
flowRegistry.register(feedstockConfirmationFlow); // BL-194 — supplier feedstock confirmation
// PSC-1 (BL-336) — the one-time weekly DA confirmation. Append-only snapshot per
// supplier × week; a carried-forward week writes no record.
flowRegistry.register(daConfirmationFlow); // BL-336 — DA weekly confirmation
// INV-D9 — "Ask supplier": PTI's hub ask, answered by the supplier in the hub.
flowRegistry.register(supplierAskFlow); // INV-D9 — a hub ask to one supplier
// INV-D8 — PTI accepts a supplier's additional capacity on one gap week.
flowRegistry.register(capacityDecisionFlow); // INV-D8 — PTI's capacity gap decision
flowRegistry.register(poOnHoldDecisionFlow); // PEX-8 — the PO On Hold decision
flowRegistry.register(poCancellationFlow); // PEX-12 [Proposed] — a PO cancellation request, never sent to SAP
// REQ-E03-02 / REQ-E03-04 / REQ-E03-05 — the RFx event types and the
// negotiation window. RFQ keeps its own machine (`rfqFlow`); these are the two
// event types it did not cover plus the round the award is negotiated in.
flowRegistry.register(rfiEventFlow); // REQ-E03-02 — Request for Information
flowRegistry.register(rfiResponseFlow); // REQ-E03-02 — the supplier's RFI answers
flowRegistry.register(rfpEventFlow); // REQ-E03-04 — Request for Proposal
flowRegistry.register(rfpResponseFlow); // REQ-E03-04 — the supplier's proposal
flowRegistry.register(negotiationRoundFlow); // REQ-E03-05 — negotiation rounds
flowRegistry.register(rfpOfferRoundFlow); // NR-2 BR-02 — firm-offer rounds on an RFP
flowRegistry.register(rfpFirmOfferFlow); // NR-2 BR-01 / BR-03 — a supplier's firm offer in a round
flowRegistry.register(rfiIntentFlow); // BL-132 — intent to respond, or a reasoned decline, on an RFI
flowRegistry.register(rfpIntentFlow); // BL-132 — the same on an RFP
