# C1 — Method Surface

Three distinct axes. **119** (service surface) · **254** (transition catalog) · **69** (wired
targets). They measure different things; this file keeps them separate.

> ⚠️ **THIS DOCUMENT IS PINNED TO THE TREE, AND THE PIN IS WHY THE NUMBERS ABOVE ARE ALLOWED TO
> BE NUMBERS.** `src/services/contracts/__tests__/c1MethodSurface.contract.test.js` derives every
> figure and every name below from the AST and the flow registry, and fails when the tree drifts
> **or when this document goes stale**. A count written in prose is normally forbidden here
> (`FLOOR-IN-PROSE-01`); a contract sent to a counterparty must nevertheless carry concrete
> figures, and a re-derivation on every run is what makes that safe. **Do not hand-edit a number
> below — change the tree, or correct the document and let the pin agree.**
>
> ⚠️ **AND BEING PINNED IS NOT BEING RIGHT.** The pin compares NAMES, COUNTS and MEMBERSHIP. It
> cannot see a method whose SIGNATURE changed shape, one that is present in both places and wrong
> in BEHAVIOUR, or any prose claim on this page. Those are stated in full under
> [What the pin cannot see](#what-the-pin-cannot-see) rather than left for a reader to assume.

> **RE-HARVEST (2026-09-02).** This document had not been re-harvested since I3.1 and was stale by
> half its shape. Corrected, as SETS rather than as counts: the service surface gained
> `ICollaborationService`, `IDeliveryService`, `IChaseService` and `IEnforcementService` (four
> sub-services this page never named), `IProcurementService` gained `getPrIntake` and
> `getSupplierApplications`, and `CommandInput` gained `expectedState` (1c) and `decision`. It
> **lost** `IEngagementService` — a seven-method sub-service this page described and the tree has
> never contained since — and `IDiscoveryService.getGlobalSuppliers`, which was removed
> deliberately (`types.js` records the removal). The transition catalog went 72 → **97** across
> 14 → **20** flows, and the wired-target axis 6 → **14**. Every figure on this page is now
> re-derived on every test run, which is the point of the batch that corrected it.

Source of truth: `src/services/data/types.js` (service + command types),
`src/services/transitions/` (schema, dispatcher, flows).

---

## Axis 1 — the 119-method service surface (`IDataService`)

The single interface the Phase-F1 real adapter implements; pages call it through
`useDataService()` and do not change when the mock is swapped for `httpDataService`. Every method
takes `QueryScope` as its first argument (the scoping contract — a supplier only ever sees its
own data; the buyer sees the superset), **except the file seam's**.

**The file seam (`IFileService`, RFx A2 · AR-07).** File bytes sit behind the data service so that
BL-27's real storage is an adapter swap and no component changes. `put(file: File):
Promise<AttachmentMeta>` keeps a file and returns the metadata the record stores; `urlFor(id):
string | null` returns a URL that opens it, or `null` when it is not held; `release(id): void`
lets it go; `isHeld(id): boolean` says whether it is openable now. The access log (RFx B5, NR-1
BR-10): `recordAccess(fileId: string, by: ActorAttribution): void` appends one entry each time
someone opens or downloads a file, stamped with the seam's clock, and `accessLog(fileId): readonly
FileAccess[]` returns every entry `{ fileId, by, at }`, oldest first. The log is appended and never
edited (RFX-R3). A download changes no lifecycle state, so it is recorded here rather than by a
verb. `put` is async because the real adapter uploads; the other five are synchronous. It takes no `QueryScope`: who may see a
record's files is the read model's narrowing, not this seam's. Today's adapter is
`SessionFileService` over the session store — the bytes last for this browser session only and
`urlFor` answers `null` after a reload (CE-11); its access log also lasts for the session until
BL-27 stores it.

`IDataService` is ten read sub-services + one command sub-service + one top-level method:

```ts
interface IDataService {
  suppliers: ISupplierService;
  procurement: IProcurementService;
  risk: IRiskService;
  discovery: IDiscoveryService;
  analytics: IAnalyticsService;
  collaboration: ICollaborationService;
  delivery: IDeliveryService;
  chase: IChaseService;
  enforcement: IEnforcementService;
  files: IFileService;
  commands: ICommandService;
  getCapabilities(scope: QueryScope): Promise<CapabilitySet>;
}
```

| Sub-service | Count | Methods |
|---|---|---|
| `ISupplierService` | 6 | `list`, `getById`, `getCurrent`, `getStockUpdateModes`, `getUpdateCompliance`, `getVendorQualifications` |
| `IProcurementService` | 71 | `getPurchaseOrders`, `getPurchaseOrder`, `getInventory`, `getMaterialNames`, `getStockAccess`, `getCapacityPlans`, `getCapacityHeadsUp`, `getStrategicBufferInputs`, `getRopFisikPrRecommendations`, `getWhatIfPairs`, `getWhatIfSandbox`, `getNpdReviews`, `getBlanketPoRunOuts`, `getDemandAnticipation`, `getDemandAnticipationHistory`, `getPlanningGroups`, `getStockSimulation`, `getInventoryAlerts`, `getSupplierAsks`, `getCapacityDecisions`, `getForecastVersions`, `getForecastCommitments`, `getForecastCoverage`, `getFixedStockReconcile`, `getPoOnHold`, `getSupplierReliability`, `getMaterialRequirement`, `getSafetyStock`, `getOrderPlan`, `getReschedule`, `getDataHealth`, `getStabilisedPlan`, `getRFQs`, `getQuotations`, `getInviteeCandidates`, `getRfiEvents`, `getRfpEvents`, `getNegotiationRounds`, `getRfpOfferRounds`, `getAwards`, `getRfpAwards`, `getRfqEngagement`, `getRfqClarifications`, `getRfqComplianceGate`, `getShipments`, `getASNs`, `getGoodsReceipts`, `getCallOffs`, `getCallOffChase`, `getBuyerInvoices`, `getSupplierInvoices`, `getContracts`, `getObligations`, `getDocuments`, `getStorefrontCatalog`, `getStorefrontCerts`, `getStorefrontProducts`, `getKpis`, `getPerformanceTrend`, `getSupplierScorecards`, `getRequisitions`, `getPrIntake`, `getSupplierApplications`, `getProductionLines`, `getSupplierHealth`, `getDemandForecast`, `getModelBacktest`, `getForecastBias`, `getSupplierDemandAnticipation`, `getPoEscalationRecords`, `getSupplierWeeklyPublication` |
| `IRiskService` | 7 | `getRiskAlerts`, `getGeoRisks`, `getExposure`, `getScenarios`, `getCompliance`, `getComplianceRegistry`, `getCommodities` |
| `IDiscoveryService` | 4 | `getRecommended`, `getQualifications`, `getMarketIntel`, `getSingleSourceItems` |
| `IAnalyticsService` | 7 | `getSummary`, `getSpendByCategory`, `getTopSuppliers`, `getOtifTrend`, `getPoVolumeTrend`, `getChannelMix`, `getSupplierPerformance` |
| `ICollaborationService` | 8 | `getOwnRequirementResponses`, `getOwnInventoryDeclarations`, `getOwnIncomingShipments`, `getOwnSupplierAsns`, `getConsolidation`, `getCoverage`, `getChase`, `getRollups` |
| `IDeliveryService` | 4 | `getAgreements`, `releaseLines`, `confirmMatch`, `editPolicy` |
| `IChaseService` | 1 | `getUnifiedChase` |
| `IEnforcementService` | 1 | `getEnforcementSettings` |
| `IFileService` | 6 | `put`, `urlFor`, `release`, `isHeld`, `recordAccess`, `accessLog` |
| **read subtotal** | **115** | |
| `ICommandService` | 3 | `dispatch`, `getCommandStatus`, `settle` |
| top-level | 1 | `getCapabilities` |
| **TOTAL** | **119** | |

**Return contract:** list reads return `Page<T>` (DR-5 — see C2); single reads return `T | null`;
`getSummary` returns a summary object or `null` (buyer-populated, supplier-null). Failure is
signalled by **throwing** `DataError` (DR-4 — see C2), matching TanStack Query's `queryFn`-throws
model. Command methods report outcome as a status, not a throw, except hard authorization
failures (`NOT_FOUND` / `SCOPE_DENIED`) which throw `DataError` on the same channel as reads.

**Status:** **LIVE** (mock-backed: `mockDataService.js` wires the mock read services +
`MockCommandService` + `capabilitiesFor`). The real adapter is **RESERVED** — **no module in
`src/` implements `httpDataService`** (C5). Several files under `src/` name it, every one of them as a reserved
future seam or a comment; the pin asserts the ABSENCE OF AN IMPLEMENTATION, never the absence of
the string, because those are different claims and only the first is the contract's.

---

## Axis 2 — the 254-transition catalog (75 flows)

Every authored state-machine edge across the registered flows (`id: 't_<entity>_<verb>'`). Derived
from `getKnownFlows()` — the seeded registry — never from a grep over the flow files, because a
transition id can be assembled at a call site rather than written as a literal (§83). This is the
*verb* surface and is **not** the service-method count.

| Flow file | Entity | Transitions | Transition ids | Wiring |
|---|---|---|---|---|
| `purchaseOrder.flow.js` | `purchaseOrder` | 20 | `t_po_issue`, `t_po_view`, `t_po_acknowledge`, `t_po_confirm`, `t_po_adjust`, `t_po_reject`, `t_po_accept_counter`, `t_po_reject_counter`, `t_po_escalation_confirm`, `t_po_escalation_source_elsewhere`, `t_po_escalation_cancel`, `t_po_shipping_notice`, `t_po_switch_delivery_route`, `t_po_line_rejection_approve`, `t_po_line_rejection_refuse`, `t_po_line_answer`, `t_po_line_followup`, `t_po_partial_deliver`, `t_po_deliver`, `t_po_close` | **wired** |
| `poEscalation.flow.js` | `poEscalation` | 5 | `t_po_ask_confirm`, `t_po_escalation_supplier_confirmed`, `t_po_escalation_sourcing_elsewhere`, `t_po_escalation_cancelled_in_sap`, `t_po_escalation_still_waiting` | **wired** |
| `advanceShipNotice.flow.js` | `advanceShipNotice` | 12 | `t_asn_create`, `t_asn_submit`, `t_asn_cancel`, `t_asn_request_exception`, `t_asn_approve_exception`, `t_asn_reject_exception`, `t_asn_change_eta`, `t_asn_in_transit`, `t_asn_deliver`, `t_asn_discrepancy`, `t_asn_resolve_discrepancy`, `t_asn_acknowledge_inbound` | **wired** |
| `goodsReceipt.flow.js` | `goodsReceipt` | 8 | `t_gr_create`, `t_gr_start_inspection`, `t_gr_hold`, `t_gr_request_retest`, `t_gr_approve`, `t_gr_partial_approve`, `t_gr_reject`, `t_gr_post` | **wired** |
| `goodsReceiptLine.flow.js` | `goodsReceiptLine` | 6 | `t_grline_inspect`, `t_grline_accept`, `t_grline_reject`, `t_grline_quarantine`, `t_grline_release`, `t_grline_return` | sub-flow (rollup) |
| `invoice.flow.js` | `invoice` | 9 | `t_invoice_create`, `t_invoice_submit`, `t_invoice_match`, `t_invoice_approve`, `t_invoice_release_payment`, `t_invoice_remit`, `t_invoice_dispute`, `t_invoice_resubmit`, `t_invoice_resolve` | **wired** |
| `invoiceMatch.flow.js` | `invoiceMatch` | 4 | `t_invmatch_await_gr`, `t_invmatch_matched`, `t_invmatch_qty_variance`, `t_invmatch_price_variance` | sub-flow (rollup) |
| `rfq.flow.js` | `rfq` | 13 | `t_rfq_create`, `t_rfq_revise_draft`, `t_rfq_publish`, `t_rfq_close`, `t_rfq_award`, `t_rfq_award_partial`, `t_rfq_award_cancel`, `t_rfq_award_cancel_partial`, `t_rfq_award_sap_raised`, `t_rfq_extend`, `t_rfq_fx_pin`, `t_rfq_cancel`, `t_rfq_reopen` | **wired** |
| `quotation.flow.js` | `quotation` | 6 | `t_quotation_submit`, `t_quotation_revise`, `t_quotation_review`, `t_quotation_award`, `t_quotation_reject`, `t_quotation_reinstate` | **wired** |
| `rfqIntent.flow.js` | `rfqIntent` | 3 | `t_rfqintent_respond`, `t_rfqintent_decline`, `t_rfqintent_withdraw` | **wired** |
| `rfqConfidentiality.flow.js` | `rfqConfidentiality` | 1 | `t_rfqconfidentiality_accept` | **wired** |
| `rfqClarification.flow.js` | `rfqClarification` | 2 | `t_rfqclarification_ask`, `t_rfqclarification_answer` | **wired** |
| `shipment.flow.js` | `shipment` | 8 | `t_shipment_create`, `t_shipment_asn_received`, `t_shipment_depart`, `t_shipment_arrive_port`, `t_shipment_customs`, `t_shipment_dock`, `t_shipment_unload`, `t_shipment_deliver` | inert |
| `contract.flow.js` | `contract` | 4 | `t_contract_draft`, `t_contract_activate`, `t_contract_renew`, `t_contract_terminate` | inert |
| `obligation.flow.js` | `obligation` | 2 | `t_obligation_track`, `t_obligation_complete` | inert |
| `purchaseRequisition.flow.js` | `purchaseRequisition` | 7 | `t_pr_create`, `t_pr_submit`, `t_pr_approve`, `t_pr_reject`, `t_pr_revise`, `t_pr_source`, `t_pr_convert` | **wired** |
| `supplierDocument.flow.js` | `supplierDocument` | 7 | `t_supplierdoc_request`, `t_supplierdoc_declare`, `t_supplierdoc_submit`, `t_supplierdoc_answer_coa`, `t_supplierdoc_renew`, `t_supplierdoc_verify`, `t_supplierdoc_reject` | **wired** |
| `compliance.flow.js` | `compliance` | 3 | `t_compliance_submit`, `t_compliance_verify`, `t_compliance_reject` | inert |
| `requirementResponse.flow.js` | `requirementResponse` | 7 | `t_requirementresponse_submit`, `t_requirementresponse_acknowledge`, `t_requirementresponse_promote`, `t_requirementresponse_review`, `t_requirementresponse_accept`, `t_requirementresponse_dispute`, `t_requirementresponse_resolve` | **wired** |
| `inventoryDeclaration.flow.js` | `inventoryDeclaration` | 2 | `t_inventorydeclaration_declare`, `t_inventorydeclaration_record` | **wired** |
| `incomingShipment.flow.js` | `incomingShipment` | 5 | `t_incomingshipment_report`, `t_incomingshipment_ship`, `t_incomingshipment_track`, `t_incomingshipment_arrive`, `t_incomingshipment_cancel` | **wired** |
| `enforcement.flow.js` | `enforcement` | 1 | `t_enforcement_set` | **wired** |
| `role.flow.js` | `role` | 1 | `t_role_grant` | **wired** |
| `safetyOrderChoice.flow.js` | `safetyOrderChoice` | 1 | `t_safetyorderchoice_set` | **wired** |
| `workingCalendar.flow.js` | `workingCalendar` | 1 | `t_calendar_day_set` | **wired** |
| `threePl.flow.js` | `threePl` | 1 | `t_threepl_set` | **wired** |
| `supplierOverlay.flow.js` | `supplierOverlay` | 1 | `t_supplier_set_update_mode` | **wired** |
| `qualificationRule.flow.js` | `qualificationRule` | 1 | `t_qualification_rule_set` | **wired** |
| `sourcingType.flow.js` | `sourcingType` | 1 | `t_sourcingtype_set` | **wired** |
| `mrpController.flow.js` | `mrpController` | 2 | `t_mrpcontroller_set`, `t_mrpcontroller_unmap` | **wired** |
| `materialName.flow.js` | `materialName` | 5 | `t_materialname_submit`, `t_materialname_approve`, `t_materialname_reject`, `t_materialname_load`, `t_materialname_replace` | **wired** |
| `planningGroup.flow.js` | `planningGroup` | 4 | `t_planninggroup_create`, `t_planninggroup_rename`, `t_planninggroup_move_materials`, `t_planninggroup_retire` | **wired** |
| `hubSetting.flow.js` | `hubSetting` | 1 | `t_setting_set` | **wired** |
| `reasonCode.flow.js` | `reasonCode` | 1 | `t_reasoncode_set` | **wired** |
| `maxStock.flow.js` | `maxStock` | 1 | `t_maxstock_set` | **wired** |
| `ptiMaxStock.flow.js` | `ptiMaxStock` | 1 | `t_ptimaxstock_set` | **wired** |
| `supplierApplication.flow.js` | `supplierApplication` | 4 | `t_application_submit`, `t_application_start_review`, `t_application_approve`, `t_application_reject` | **wired** |
| `receiptDiscrepancy.flow.js` | `receiptDiscrepancy` | 3 | `t_receiptdiscrepancy_acknowledge`, `t_receiptdiscrepancy_dispute`, `t_receiptdiscrepancy_resolve` | **wired** |
| `callOff.flow.js` | `callOff` | 17 | `t_calloff_release`, `t_calloff_draft`, `t_calloff_edit_draft`, `t_calloff_combine_drafts`, `t_calloff_release_draft`, `t_calloff_dismiss`, `t_calloff_change`, `t_calloff_confirm`, `t_calloff_confirm_new_date`, `t_calloff_confirm_changes`, `t_calloff_confirm_partial`, `t_calloff_reject`, `t_calloff_approve`, `t_calloff_reject_confirmation`, `t_calloff_dispatch`, `t_calloff_batch`, `t_calloff_shortfall_decision` | **wired** |
| `callOffChase.flow.js` | `callOffChase` | 1 | `t_calloffchase_close` | **wired** |
| `stockAccess.flow.js` | `stockAccess` | 3 | `t_stockaccess_grant`, `t_stockaccess_change`, `t_stockaccess_remove` | **wired** |
| `stockSync.flow.js` | `stockSync` | 2 | `t_stocksync_run`, `t_stocksync_pull` | **wired** |
| `capacitySubmission.flow.js` | `capacitySubmission` | 1 | `t_capacity_submit` | **wired** |
| `inventoryAlert.flow.js` | `inventoryAlert` | 1 | `t_inventoryalert_close` | **wired** |
| `forecastVersion.flow.js` | `forecastVersion` | 2 | `t_forecastversion_publish`, `t_forecastversion_reassign` | **wired** |
| `forecastView.flow.js` | `forecastView` | 1 | `t_forecastview_record` | **wired** |
| `sapChangeMark.flow.js` | `sapChangeMark` | 1 | `t_sapchange_mark` | **wired** |
| `forecastOverride.flow.js` | `forecastOverride` | 1 | `t_forecastoverride_record` | **wired** |
| `warehouseDecision.flow.js` | `warehouseDecision` | 1 | `t_warehousedecision_record` | **wired** |
| `demandAnticipation.flow.js` | `demandAnticipation` | 1 | `t_demandanticipation_publish` | **wired** |
| `consumption.flow.js` | `consumption` | 1 | `t_consumption_record` | **wired** |
| `osipLevel.flow.js` | `osipLevel` | 1 | `t_osiplevel_set` | **wired** |
| `osipParam.flow.js` | `osipParam` | 1 | `t_osipparam_set` | **wired** |
| `ltpInput.flow.js` | `ltpInput` | 1 | `t_ltpinput_set` | **wired** |
| `eventCalendar.flow.js` | `eventCalendar` | 1 | `t_eventcalendar_set` | **wired** |
| `eventStockSplit.flow.js` | `eventStockSplit` | 1 | `t_eventstocksplit_set` | **wired** |
| `promotion.flow.js` | `promotion` | 1 | `t_promotion_set` | **wired** |
| `capacityMonth.flow.js` | `capacityMonth` | 1 | `t_capacitymonth_submit` | **wired** |
| `whatIfScenario.flow.js` | `whatIfScenario` | 1 | `t_whatifscenario_save` | **wired** |
| `feedstockConfirmation.flow.js` | `feedstockConfirmation` | 1 | `t_feedstock_confirm` | **wired** |
| `daConfirmation.flow.js` | `daConfirmation` | 1 | `t_daconfirmation_confirm` | **wired** |
| `supplierAsk.flow.js` | `supplierAsk` | 4 | `t_supplierask_raise`, `t_supplierask_answer`, `t_supplierask_close`, `t_supplierask_withdraw` | **wired** |
| `capacityDecision.flow.js` | `capacityDecision` | 2 | `t_capacitydecision_accept`, `t_capacitydecision_withdraw` | **wired** |
| `poOnHoldDecision.flow.js` | `poOnHoldDecision` | 3 | `t_poonhold_suggest`, `t_poonhold_choose`, `t_poonhold_execute` | **wired** |
| `poCancellation.flow.js` | `poCancellation` | 2 | `t_pocancel_request`, `t_pocancel_acknowledge` | **wired** |
| `simulationOverride.flow.js` | `simulationOverride` | 1 | `t_simulation_override_set` | **wired** |
| `rfiEvent.flow.js` | `rfiEvent` | 6 | `t_rfi_create`, `t_rfi_revise_draft`, `t_rfi_publish`, `t_rfi_extend`, `t_rfi_close`, `t_rfi_cancel` | **wired** |
| `rfiResponse.flow.js` | `rfiResponse` | 3 | `t_rfiresponse_save`, `t_rfiresponse_submit`, `t_rfiresponse_revise` | **wired** |
| `rfpEvent.flow.js` | `rfpEvent` | 11 | `t_rfp_create`, `t_rfp_revise_draft`, `t_rfp_publish`, `t_rfp_extend`, `t_rfp_close`, `t_rfp_award`, `t_rfp_award_partial`, `t_rfp_award_cancel`, `t_rfp_award_cancel_partial`, `t_rfp_award_sap_raised`, `t_rfp_cancel` | **wired** |
| `rfpResponse.flow.js` | `rfpResponse` | 3 | `t_rfpresponse_save`, `t_rfpresponse_submit`, `t_rfpresponse_revise` | **wired** |
| `negotiationRound.flow.js` | `negotiationRound` | 2 | `t_negotiationround_open`, `t_negotiationround_close` | **wired** |
| `rfpOfferRound.flow.js` | `rfpOfferRound` | 2 | `t_rfp_round_open`, `t_rfp_round_close` | **wired** |
| `rfpFirmOffer.flow.js` | `rfpFirmOffer` | 2 | `t_rfpfirmoffer_submit`, `t_rfpfirmoffer_revise` | **wired** |
| `rfiIntent.flow.js` | `rfiIntent` | 3 | `t_rfiintent_respond`, `t_rfiintent_decline`, `t_rfiintent_withdraw` | **wired** |
| `rfpIntent.flow.js` | `rfpIntent` | 3 | `t_rfpintent_respond`, `t_rfpintent_decline`, `t_rfpintent_withdraw` | **wired** |
| **TOTAL** | | **254** | | |

**Flow shape** (`schema.js`, `FlowDefinition` / `TransitionDef`): each transition declares
`from[]` / `to` / `trigger` / `requiredRole` / `requiredFields[]` / `policyHooks[]` /
`sapBoundary?` / `version`. `trigger ∈ { user, system, cascade, creation }` — **`clock` is
type-level impossible** (law 0.5: clock-derived states are read-time projections, never
transitions; enforced by a compile-time `AssertNever<Extract<TransitionTrigger,'clock'>>` guard
that fails `tsc` if `clock` ever leaks in). Registration is a one-time module side-effect;
importing the transitions barrel seeds the singleton registry.

**SAP-boundary verbs (Option B) — exactly 2 today:** `t_gr_post` and `t_invoice_release_payment`
carry `sapBoundary: true`. The dispatcher returns `submitted` (not `done`) for these; the real
system reference is minted only on `settle` (see C5, SAP boundary).

---

## Axis 3 — the 69 wired CommandTargets

A `CommandTarget` is the per-entity adapter the dispatcher reads/writes through. **69 exist**, the
runtime export `WIRED_COMMAND_TARGETS` (`MockCommandService.js` `TARGETS`):

- **wired:** `poCancellation`, `poOnHoldDecision`, `purchaseOrder`, `advanceShipNotice`, `goodsReceipt`, `invoice`, `rfq`, `quotation`, `rfqIntent`, `rfqConfidentiality`, `rfqClarification`, `purchaseRequisition`, `supplierDocument`, `requirementResponse`, `inventoryDeclaration`, `incomingShipment`, `enforcement`, `role`, `workingCalendar`, `eventCalendar`, `threePl`, `supplierOverlay`, `qualificationRule`, `sourcingType`, `planningGroup`, `supplierApplication`, `receiptDiscrepancy`, `callOff`, `callOffChase`, `stockSync`, `stockAccess`, `capacitySubmission`, `inventoryAlert`, `forecastVersion`, `forecastView`, `sapChangeMark`, `rfiEvent`, `rfiResponse`, `rfpEvent`, `rfpResponse`, `negotiationRound`, `rfpOfferRound`, `rfpFirmOffer`, `hubSetting`, `reasonCode`, `maxStock`, `mrpController`, `materialName`, `simulationOverride`, `forecastOverride`, `warehouseDecision`, `demandAnticipation`, `consumption`, `osipLevel`, `osipParam`, `ltpInput`, `promotion`, `capacityMonth`, `whatIfScenario`, `feedstockConfirmation`, `daConfirmation`, `supplierAsk`, `capacityDecision`, `rfiIntent`, `rfpIntent`, `poEscalation`, `safetyOrderChoice`, `ptiMaxStock`, `eventStockSplit`

The interface is **7 members** (`dispatcher/types.js`, `CommandTarget`):

```ts
interface CommandTarget {
  readState(entityId: string): string | null;         // current state, or null if absent
  readScopeOwner(entityId: string): string | null;    // owning supplierId, or null
  readEntity(entityId: string): unknown;              // full entity for policy hooks
  applyTransition(entityId, toState, payload): void;  // the store mutation
  creationOwner?(payload): string | null;             // creation scope from payload's parent
  requireCreationOwner?: boolean;                     // refuse an owner-less creation
  create?(payload, toState): { entityId: string };    // mint new entity, return assigned id
}
```

The first four serve non-creation transitions (entity exists). The last three serve `creation`
transitions — scope is derived from the payload's **parent** (`creationOwner`, e.g.
`poReference → PO.supplierId`) and `create` mints the entity + returns its store-assigned id
(canonical creation pattern: ASN drafted against its own PO).

⚠️ **`readScopeOwner` returning `null` means "NO SUPPLIER MAY ACT ON THIS", not "nothing to
compare"** (§86). The dispatcher's supplier arm compares `owner !== scope.supplierId`
unconditionally; a target that wants a supplier to reach a verb must NAME that supplier.

### Wiring census (75 flows → 3 states)

- **69 behavior-wired** — have a `CommandTarget`, dispatch runs against in-memory stores. Named
  above.
- **2 rolled-up sub-flows** — authored, participate via terminal rollup (`grRollup.js` /
  `invoiceRollup.js`), **no standalone target**: `goodsReceiptLine`, `invoiceMatch`.
- **4 inert** — registry data only: **no CommandTarget**: `shipment`, `contract`, `obligation`,
  `compliance`. Contract-complete, NOT behavior-complete (FORK-2 hybrid — each machine's
  `CommandTarget` + verb wiring rides its Stage-2 surface). ⚠️ **`compliance` is READ-complete and
  WRITE-inert**: `BuyerCompliance` reads through the seam, and `t_compliance_submit` / `_verify` /
  `_reject` can never fire. It wires against the real cert registry post Track-R harvest, which
  flips its LivenessRegistry tier SIMULATED → LIVE.

**The target-less set is a SET DIFFERENCE, never a list:** `getKnownFlows()` ∖
`WIRED_COMMAND_TARGETS`. It has gone stale in both directions before — written as four when it
was seven, then silently wrong again when `supplierDocument` was wired — which is why the pin
derives it rather than reading the bullet above.

---

## The dispatcher pipeline (single validator/executor)

One dispatcher for every command (`dispatcher/createDispatcher.js`). It validates in order, then applies + emits:

1. **Transition exists** in the registry, and the entity has a `CommandTarget`.
2. **`QueryScope` on every command exactly as reads** — a supplier can only command its own
   entity, else `DataError('SCOPE_DENIED')`; a non-existent OR foreign entity both resolve to
   `SCOPE_DENIED` for a supplier (no existence leak); a missing entity for the buyer is
   `NOT_FOUND` (DR-6 amended). Creation derives the owner from the payload's parent.
3. **`requiredRole ∈` the scope's roles** — resolved from the seat's `businessRoles` (§64); there
   is no persona fallback, and a command scope without `businessRoles` is refused.
4. **Ingress replay (H2a)** — when `CommandInput.idempotencyKey` is supplied and that key has
   already raised an act **under the same tenancy**, the dispatcher returns the FIRST result
   (same `correlationId`, same `entityId`) and raises nothing. It is a RESULT and not a
   refusal: a refusal is `status: 'failed'`, and an at-least-once transport's correct response
   to a failure is to redeliver — so refusing a replay would turn one duplicate into an
   unbounded retry loop. `COMMAND_REFUSALS` therefore gains no member. It sits AFTER the role
   gate (a caller without the atom learns nothing about which keys have been seen) and BEFORE
   the state precondition, which is the half that cannot move: the first command changed the
   state, so a replay reaching `expectedState` first would always be refused `STALE_STATE`.
   Optional: omitted, nothing changes. Only outcomes that RAISED an act are recorded, so a
   redelivery after a failure is free to try again. C7-FIND-05.
5. **State precondition (1c)** — when `CommandInput.expectedState` is supplied it must equal the
   entity's current state, else `STALE_STATE`. Optional: omitted, nothing changes. It sits AFTER
   the role gate (a caller without the atom learns nothing about the document) and BEFORE
   legality (a stale caller is told *why*, not merely that the act is illegal).
6. **Transition legality** — `currentState ∈ transition.from` (creation skips: empty `from`).
7. **`requiredFields`** present & non-empty in the payload.
8. **`policyHooks`** (resolved by registered name — never closures) all pass.

Then it applies the store mutation and **emits ONE event** (C3). `sapBoundary` transitions
resolve `submitted` and settle later. **Hard authorization failures throw `DataError`** (same
channel as reads); **domain rejections resolve `status: 'failed'`** with a machine-readable
reason and a `failed` event — every outcome is auditable. The module is framework-agnostic:
roles, targets, hooks, sink, id/clock are **injected**, so the mock and the Phase-F1 real adapter
share it unchanged.

**Command types** (`types.js`): `CommandInput` (`transitionId` / `entity` / `entityId?` /
`payload?` / `expectedState?` / `idempotencyKey?` / `decision?`), `CommandResult` (`correlationId` / `transitionId` /
`status` / `reason?` / `entityId?`), `CommandStatus` (`correlationId` / `transitionId` / `status`
/ `ts`), `CommandOutcome = 'done' | 'submitted' | 'failed'`.

⚠️ **`expectedState` is a STATE precondition, not a REVISION precondition.** It is blind to
content staleness — a payload revised under you while the state held — and blind by construction
to `statePreserving` verbs, which leave the state where it was. Both blind sets are derived and
pinned in `staleState.test.js`; neither is restated here.

**Cascades** are post-apply, best-effort fan-outs (a denied/illegal cascade never breaks the
source command), running under an `automation` grant. See C3 for how a cascade groups under the
source command via `causationId`.

---

## What the pin cannot see

`c1MethodSurface.contract.test.js` compares **names, counts and membership**, derived from the AST
and the flow registry against this document's tables. Stated plainly, in the same form 1c's
header states its blindness, so that no reader mistakes a green floor for a correct contract:

| Class | Caught? | Why |
|---|---|---|
| a method added to / removed from a sub-service | **YES** | both directions, per sub-service |
| a sub-service added, removed or renamed | **YES** | composition block and table, both directions |
| a method moved between sub-services | **YES** | the sets are per-interface, not flattened |
| a transition added, removed or renamed | **YES** | derived from `getKnownFlows()` |
| a flow wired or unwired | **YES** | derived from `WIRED_COMMAND_TARGETS` |
| a `CommandTarget` member added or removed | **YES** | AST, methods **and** properties |
| **a SIGNATURE that changed shape** | **NO** | parameters and return types are not rendered on this page, so there is nothing to compare against. A method that keeps its name and changes its arguments is invisible here. |
| **a method present in both and wrong in BEHAVIOUR** | **NO** | the pin reads shape, never conduct. `getKpis` returning the wrong tenant's rows passes every assertion below. |
| **every prose claim on this page** | **NO** | the return contract, the scoping sentence, the pipeline narrative, the `Status` lines and this table itself are not mechanically checkable. C9 makes the same admission and it is the honest one: pretending prose is checkable would be its own dishonesty. |
| **whether the counterparty implements any of it** | **NO** | this is our shape, not their conformance. |

**If you are checking an implementation against this page, you have checked the shape. You have
not yet checked the behaviour.**

---

## Pin reach

**Pinned by** `src/services/contracts/__tests__/c1MethodSurface.contract.test.js`.

**GUARDED — these assertions, and nothing else on this page:**

- C1 — the instruments examined something, both ways
- C1 Axis 1 — the composition of IDataService
- C1 Axis 1 — every method, per sub-service, both directions
- C1 Axis 1 — the removals are recorded, not silently dropped
- C1 Axis 2 — the transition catalog
- C1 Axis 3 — the wired CommandTargets
- C1 — the command types are documented field for field
- C5 — the figures C5 borrows from C1 agree with C1’s derivation
- C1 — `httpDataService` is RESERVED, and that is a claim about an IMPLEMENTATION


⚠️ **THIS INSTRUMENT IS SHARED, AND THE REACH BELOW IS THE INSTRUMENT'S RATHER THAN THIS
PAGE'S.** It also asserts over `C5-seams.md`, so entries naming another document are its assertions about
that sibling. They are listed here rather than filtered because **the thing a reader needs is
what the instrument checks**, and a filtered list would quietly re-introduce the judgement this
block exists to remove.

⚠️ **NOT GUARDED — EVERYTHING ELSE ON THIS PAGE, AND THAT HALF IS WHY THIS BLOCK EXISTS.**
A list of guarded things reads as completeness. It is not: **a reader who assumes the pin
covers a clause it does not reach is the failure this block is built against**, and it has
happened in this corpus — a DTO field whose MEANING was assumed pinned by a method-surface
pin, and a repaired defect still asserted as current in a document whose pin passed because
it only checks that an unenforced row SAYS it is unenforced.

Most of what is not guarded **cannot be**, and that is a property of a contract rather than
a backlog: a clause describing a system outside this repository has nothing here to compare
against, and a clause stating WHY a boundary exists has no truth-value to decay. See C12
for the statement of that property.

⚠️ **THIS BLOCK IS SELF-PINNED** (`src/services/contracts/__tests__/pinReach.contract.test.js`).
The GUARDED list is asserted EQUAL to the pin’s own `describe` titles, **both directions**:
widen the pin without listing the new assertion and it reddens; drop a line here without
narrowing the pin and it reddens too. A reach statement that can drift is the overclaim one
layer up.

