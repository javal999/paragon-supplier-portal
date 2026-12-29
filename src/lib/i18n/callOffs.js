// Call-off i18n fragment. Namespace: co.*
//
// REQUIREMENTS REQ-E09-01 (release and series), REQ-E09-03 (confirmation) and
// REQ-E09-04 (dispatch heads-up). Business language only (SC-04).

/** @type {Record<string, string>} */
export const callOffsEn = {
  'co.asOf': 'As of',
  'co.pti.title': 'Call-offs',
  'co.pti.subtitle':
    'Release deliveries under umbrella purchase orders and follow their confirmation and delivery.',
  'co.pti.banner.approval': 'Call-offs waiting for your approval: {{count}}',
  'co.pti.banner.escalated': 'Call-offs not confirmed within {{within}}: {{count}}',
  'co.pti.banner.atRisk': 'Call-offs at risk of arriving after the need date: {{count}}',
  'co.pti.banner.drift': '{{supplier}} was late or missed {{count}} deliveries of {{material}}.',
  'co.pti.filter.all': 'All',
  'co.pti.filter.awaitingApproval': 'Awaiting approval',
  'co.pti.filter.escalated': 'Escalated',
  'co.pti.filter.atRisk': 'At risk',
  'co.pti.filter.drift': 'Delivery drift',
  'co.pti.filter.empty': 'No call-offs match this filter right now.',
  'co.sup.filter.toConfirm': 'Awaiting your confirmation',
  'co.sup.filter.dueSoon': 'Due soon, no notice',
  // UCX-P1 (BL-362) — the To do's missing-ASN row opens this filter. [Proposed]
  'co.sup.filter.missingAsn': 'Missing ASN',
  // UCX-P2 v2 (BL-363) — the bulk "confirm as requested" bar on the supplier's
  // Call-offs. Safeguard 1: nothing starts ticked. [Proposed] labels.
  'co.bulk.colTick': 'Select for confirm',
  'co.bulk.tickRow': 'Select {{number}} for a bulk confirm',
  'co.bulk.selectAll': 'Select all that can be confirmed as requested',
  'co.bulk.selected': '{{count}} selected',
  'co.bulk.open': 'Confirm as requested…',
  'co.bulk.dialog.title': 'Confirm {{count}} call-offs as requested',
  'co.bulk.dialog.intro':
    'Each call-off is confirmed exactly as released: an exact match is accepted automatically. Any other quantity or date waits for PTI approval.',
  'co.bulk.confirm': 'Confirm {{count}} call-offs',
  'co.bulk.needBy': 'needed {{date}}',
  'co.bulk.reason.delayPending':
    'PTI proposes a delay: this call-off needs your delay answer, not a confirm',
  'co.bulk.reason.answered': 'Already answered',
  'co.umbrella.ordered': 'Ordered',
  'co.umbrella.released': 'Released',
  'co.umbrella.remaining': 'Remaining',
  'co.umbrella.remainingValue': 'Remaining value',
  'co.umbrella.orderedValue': 'Ordered value',
  'co.umbrella.noQuantity':
    'No quantity on this line: releases are checked against the remaining value.',
  'co.umbrella.byQuantity': 'Releases are checked against the remaining quantity.',
  'co.umbrella.none': 'No call-offs on this order yet.',
  // CAP-9 (BL-178) — blanket PO run-out and "new PO needed by".
  'co.runOut.title': 'Blanket POs running out',
  'co.runOut.subtitle':
    'What remains on each blanket PO, drawn down week by week from this week by the LTP (PTI’s latest forecast for the material), as if call-offs follow the plan. Several POs for one supplier and material are used one after another, oldest first. Soonest run-out first. "Next in line" names the PO that will cover the line once this one is used up.',
  'co.runOut.empty': 'No blanket PO runs out within the forecast horizon ({{weeks}} wk).',
  'co.runOut.col.po': 'Blanket PO',
  'co.runOut.col.material': 'Material',
  'co.runOut.runOut': 'Runs out',
  'co.runOut.thisWeek': 'this week',
  'co.runOut.weeksAway': 'in {{count}} wk',
  'co.runOut.passed': 'passed {{count}} wk ago',
  'co.runOut.leadTime': 'PO lead time {{weeks}} wk',
  'co.runOut.leadTimeFallback': 'PO lead time {{weeks}} wk (none on record: the default)',
  'co.runOut.weeks': '{{weeks}} wk',
  'co.runOut.weeksFallback': '{{weeks}} wk (default)',
  'co.runOut.nextInLine': 'Next in line:',
  'co.runOut.drawnFirst':
    'Drawn before the next blanket PO for this supplier and material (oldest first).',
  'co.runOut.covers': 'Covers the forecast horizon ({{weeks}} wk)',
  'co.runOut.noLtp': 'No LTP for this material in the horizon: nothing draws it down.',
  'co.runOut.valueBasis': 'Value-only line: each week draws LTP × the unit price.',
  // Material E2 — "Create call-off" from the stock simulation, pre-filled.
  'co.prefill.noLine':
    'No agreement line for {{supplier}} · {{material}}. A call-off is released against an agreement line.',
  'co.action.new': 'New call-off',
  'co.action.series': 'Generate series',
  'co.action.open': 'View',
  'co.action.openDraft': 'Open draft',
  'co.action.review': 'Review',
  'co.action.respond': 'Respond',
  'co.col.callOff': 'Call-off',
  'co.col.po': 'Purchase order',
  'co.col.supplier': 'Supplier',
  'co.col.material': 'Material',
  'co.col.type': 'Type',
  'co.col.quantity': 'Quantity',
  'co.col.needDate': 'Need date',
  'co.col.confirmBy': 'Confirm by',
  // PEX-10 (BL-273) — the fulfilment window on a confirmation (DRC-6 lead time).
  'co.sla.fulfilBy': 'Fulfil by',
  'co.sla.ifConfirmedToday': 'If confirmed today, fulfil by',
  'co.sla.leadTime_one': '(lead time {{count}} day)',
  'co.sla.leadTime_other': '(lead time {{count}} days)',
  'co.sla.leadTimeDefault_one': '(default lead time {{count}} day for this material type)',
  'co.sla.leadTimeDefault_other': '(default lead time {{count}} days for this material type)',
  'co.sla.noLeadTime': 'No lead time on record for this material, so no fulfil-by date',
  'co.col.confirmation': 'Confirmation',
  'co.col.delivery': 'Delivery',
  'co.col.otif': 'On time in full',
  'co.col.action': 'Action',
  'co.type.jit': 'JIT',
  'co.type.forecast': 'Forecast-based',
  'co.type.hint.jit':
    'A firm call-off for a fixed delivery. Exactly the requested quantity on the need date is accepted automatically; any other quantity or date waits for PTI approval.',
  'co.type.hint.forecast':
    'Released from a forecast-driven schedule. Exactly the requested quantity on the need date is accepted automatically; any other quantity or date waits for PTI approval.',
  'co.cadence.weekly': 'Weekly',
  'co.cadence.monthly': 'Monthly',
  'co.cadence.quarterly': 'Quarterly',
  'co.status.draft': 'Draft',
  'co.status.awaitingConfirmation': 'Awaiting Confirmation',
  'co.status.confirmed': 'Confirmed',
  'co.status.confirmedNewDate': 'Confirmed with New Date',
  'co.status.confirmedChanges': 'Confirmed with Changes',
  'co.status.partiallyConfirmed': 'Partially Confirmed',
  'co.status.rejected': 'Rejected',
  'co.status.dismissed': 'Dismissed',
  'co.status.awaitingApproval': 'Awaiting Approval',
  'co.status.escalated': 'Escalated',
  'co.delivery.none': '—',
  'co.delivery.notDue': 'Not dispatched',
  'co.delivery.dispatched': 'Dispatched',
  'co.delivery.atRisk': 'At Risk',
  'co.delivery.deliveredOnTime': 'Delivered on time',
  'co.delivery.late': 'Late',
  'co.delivery.missed': 'Missed',
  'co.approval.auto': 'Accepted automatically.',
  'co.approval.awaiting': 'Waiting for PTI approval.',
  'co.approval.approved': 'Approved by PTI.',
  'co.tol.title': 'Rule applied to this confirmation',
  'co.tol.asRequested': 'Exactly the requested quantity on the need date: accepted automatically.',
  'co.tol.over':
    '{{qty}} over the requested quantity ({{pct}}%). Any difference from the request waits for PTI approval.',
  'co.tol.short':
    '{{qty}} short of the requested quantity ({{pct}}%). A shortfall waits for PTI approval.',
  'co.tol.late':
    'Delivery on {{date}}, after the need date {{needDate}}. A later date waits for PTI approval.',
  'co.tol.early':
    'Delivery on {{date}}, before the need date {{needDate}}. An earlier date waits for PTI approval.',
  'co.tol.split': 'An answer in several deliveries waits for PTI approval.',
  'co.tol.tagLine': '{{finding}}, {{verdict}}',
  'co.tol.tag.over': '{{qty}} over ({{pct}}%)',
  'co.tol.tag.short': 'Partial: {{qty}} short',
  'co.tol.tag.late': 'Later date',
  'co.tol.tag.early': 'Earlier date',
  'co.tol.tag.split': 'Several deliveries',
  'co.tol.verdict.accepted': 'accepted',
  'co.tol.verdict.needsApproval': 'needs approval',
  'co.tol.verdict.approved': 'approved by PTI',
  'co.tol.changedSince.nowAccepted':
    'Recorded as needing approval when it was sent. An exact match is accepted automatically now; it stays with the planner until approved or rejected.',
  'co.tol.changedSince.nowNeedsApproval':
    'Accepted automatically when it was sent. Any difference from the request waits for PTI approval now; the recorded acceptance stands.',
  'co.otif.met': 'Yes',
  'co.otif.missed': 'No',
  'co.panel.title': 'Call-off {{number}}',
  'co.panel.confirmation': 'Supplier confirmation',
  'co.panel.rejection': 'Rejection reason',
  'co.panel.headsUps': 'Dispatch notices',
  'co.panel.cancelledAsns': 'Cancelled ASNs',
  'co.panel.notes': 'History',
  'co.note.edit': 'Draft edited',
  'co.note.dismiss': 'Draft dismissed',
  'co.note.change': 'Changed by PTI',
  'co.note.reject': 'Rejected by supplier',
  'co.note.returned': 'Confirmation not accepted by PTI',
  'co.headsUp.line': 'shipped {{shipped}}, expected {{arrival}}',
  'co.field.type': 'Type',
  'co.field.quantity': 'Quantity ({{uom}})',
  'co.field.needDate': 'Need date',
  'co.field.reason': 'Reason',
  // BL-457 — why a typed quantity or a need date is not used.
  'co.qty.twoWays':
    'This can be read two ways — "1.500" means one thousand five hundred in Indonesian and one-point-five in English. Type it without separators: 1500.',
  'co.qty.notNumeric': 'That is not a quantity — type digits only, e.g. 8000.',
  'co.qty.zero': 'Enter a quantity greater than zero.',
  'co.date.missing': 'Enter a need date.',
  // BL-460 — how the default need date was found (CLO-1).
  'co.needDate.reaches': 'Stock reaches the reorder point on {{date}}, plus {{days}} days.',
  'co.needDate.atOrBelow': 'Stock is already at or below the reorder point, plus {{days}} days.',
  'co.needDate.weekMonday':
    'Monday of the recommended week, {{monday}}. Stock needs it from {{date}}.',
  'co.needDate.fieldAria': 'Need date for {{material}}, {{week}}, {{po}}',
  'co.needDate.missingSoh': 'No default need date: PTI stock is missing. Enter a date.',
  'co.needDate.missingRopFisik': 'No default need date: ROP Fisik is missing. Enter a date.',
  'co.needDate.missingF': 'No default need date: the replenishment cycle is missing. Enter a date.',
  'co.needDate.missingBoth':
    'No default need date: ROP Fisik and the replenishment cycle are missing. Enter a date.',
  'co.needDate.noDemand':
    'No default need date: stock is above the reorder point and daily demand is zero. Enter a date.',
  'co.new.title': 'New call-off on {{poNumber}}',
  'co.new.remaining':
    'Remaining on this line: {{quantity}} {{uom}} ({{value}}). A release is checked against the remaining quantity.',
  'co.new.remainingValue':
    'This line has no quantity, so a release is checked against its remaining value: {{value}}.',
  'co.new.exceeds':
    '{{requested}} {{uom}} is more than the {{remaining}} {{uom}} remaining on this line. Release is not possible.',
  'co.new.exceedsValue':
    '{{requested}} is more than the {{remaining}} remaining on this line, which has no quantity. Release is not possible.',
  'co.new.saveDraft': 'Save as draft',
  'co.new.release': 'Release to supplier',
  // BL-461b (CLO-2 BR-02..BR-05) — several PO lines on one call-off, the
  // missing quantity and the new PO quantity from ROP Order with its parts.
  'co.new.lines': 'Lines on this call-off',
  'co.new.line': '{{poNumber}} · {{quantity}} {{uom}}',
  'co.new.notCovered': 'The open POs do not cover {{quantity}}',
  'co.new.newPoNeeded': 'New PO needed: {{quantity}}',
  'co.new.noNewPoNeeded': 'ROP Order needs no new PO now',
  'co.new.noRopOrder':
    'The hub has no ROP Order for this supplier and material, so it shows no new PO quantity.',
  'co.new.poFormula':
    'ROP Order {{rop}} + process order {{process}} − PTI stock {{soh}} − open PO {{ospo}} − call-offs on their way {{incoming}} − open PR {{ospr}}',
  'co.new.part.rop': 'ROP Order: {{quantity}}',
  'co.new.part.cycle': 'Need over the lead time ({{weeks}} weeks): {{quantity}}',
  'co.new.part.safety': 'Safety order: {{quantity}}',
  'co.new.part.buffers': 'Buffers: {{quantity}}',
  'co.new.part.process': 'Process order: {{quantity}}',
  'co.new.part.soh': 'PTI stock: {{quantity}}',
  'co.new.part.ospo': 'Open PO: {{quantity}}',
  'co.new.part.incoming': 'Call-offs on their way: {{quantity}}',
  'co.new.part.ospr': 'Open PR: {{quantity}}',
  'co.new.notAvailable': 'Not available',
  'co.new.cycleNextWeek': 'The need over the lead time starts next week.',
  'co.new.openDa': 'Open Demand anticipation',
  'co.new.stage.notConfirmed': 'Not confirmed yet',
  'co.new.stage.confirmedNotSent': 'Confirmed, not sent',
  'co.new.stage.sent': 'Sent',
  'co.new.stage.waitingQc': 'Waiting for QC',
  'co.lines.title': 'Lines',
  'co.lines.line': '{{poNumber}} · {{materialCode}} · {{quantity}} {{uom}}',
  'co.draft.lineFor': 'PO line for line {{n}}',
  'co.draft.lineOption': '{{poNumber}} · {{materialCode}}',
  'co.draft.combine.title': 'Combine drafts of this supplier',
  'co.draft.combine.hint':
    'Pick other drafts of {{supplier}} to join into this one. The need date becomes the earliest.',
  'co.draft.combine.none': 'No other draft of this supplier is open.',
  'co.draft.combine.option': '{{number}} · {{material}} · {{quantity}} {{uom}} · {{date}}',
  'co.draft.combine.action': 'Combine into this draft',
  'co.toast.combined': 'Draft combined',
  'co.markShipped.multiPo':
    'This call-off has lines on several POs ({{pos}}). Shipping it as one ASN is not built yet, so it cannot be marked as shipped.',
  'co.series.title': 'Generate call-offs on {{poNumber}}',
  'co.series.total': 'Total quantity',
  'co.series.perCallOff': 'Quantity per call-off',
  'co.series.cadence': 'Spacing',
  'co.series.firstDate': 'First need date',
  'co.series.preview': 'Preview',
  'co.series.hint':
    'The last call-off takes what is left. Adjust any row before creating the drafts; drafts go to the supplier only when you release them.',
  'co.series.rowQty': 'Quantity for call-off {{n}}',
  'co.series.rowDate': 'Need date for call-off {{n}}',
  'co.series.create': 'Create {{count}} drafts',
  // BL-464 (CLO-5) — each call-off of the series with its PO lines, and which
  // call-offs were saved and which were not when one is refused.
  'co.series.col.callOff': 'Call-off quantity',
  'co.series.col.lines': 'PO lines',
  'co.series.callOffValue': '{{quantity}} {{uom}}',
  'co.series.savedList': 'Saved as drafts: {{items}}',
  'co.series.savedNone': 'No draft was saved.',
  'co.series.notSavedList': 'Not saved: {{items}}',
  'co.series.item': 'call-off {{n}} ({{date}}, {{quantity}} {{uom}})',
  'co.draft.title': 'Draft',
  'co.draft.save': 'Save changes',
  'co.draft.dismiss': 'Dismiss draft',
  'co.draft.release': 'Release to supplier',
  'co.draft.unsaved':
    'Save your changes before you release this draft. A release sends the saved draft.',
  'co.origin.engine': 'From the order plan — simulated data',
  'co.origin.poOnHold': 'From PO On Hold',
  'co.origin.poOnHold.tip':
    'The system created this call-off at the end of the grace period of a PO On Hold line. Nobody typed it on the Call-offs page. The line is under PO On Hold on the {{page}} page.',
  // BL-199 (DRC-13) — a draft the hub made when PTI SOH reached ROP Fisik.
  'co.trigger.marker': 'Drafted at ROP Fisik',
  'co.trigger.title': 'Why the hub drafted this',
  'co.trigger.intro':
    'PTI stock on hand reached ROP Fisik, so the hub drafted this call-off on the oldest blanket PO line with balance. It is not sent to the supplier until you release it.',
  'co.trigger.soh': 'PTI stock on hand (SOH), all plants',
  'co.trigger.ropFisik': 'ROP Fisik',
  'co.trigger.max': 'Max Stock',
  'co.trigger.maxCalculated': 'Calculated, not yet set',
  'co.trigger.openSupply': 'Released, not yet received',
  'co.trigger.quantity': 'Drafted quantity',
  'co.trigger.quantityBasis':
    'The supplier’s minimum delivery (MDQ), rounded up like Max, taken from the oldest blanket PO line with balance and the next line when it runs out. What no line covers is shown as the missing quantity.',
  // BL-232 / BL-230 — the draft's minimum delivery and its two warnings.
  'co.trigger.minDelivery': 'Supplier minimum delivery',
  'co.trigger.belowMinDelivery.pill': 'Below minimum delivery',
  'co.trigger.belowMinDelivery.body':
    'This draft is {{quantity}} {{uom}}, below the supplier’s minimum delivery of {{min}} {{uom}}, because the PO line’s balance ran out. Check with the supplier before you release it.',
  'co.trigger.belowMinDelivery.withPr':
    'This draft is {{quantity}} {{uom}}, below the supplier’s minimum delivery of {{min}} {{uom}}, because the PO line’s balance ran out. {{pr}} {{uom}} is left not covered by open POs. Check with the supplier before you release it.',
  'co.trigger.aboveMax.pill': 'Above Max',
  'co.trigger.aboveMax.body':
    'The minimum delivery does not fit under Max, so stock will go above Max when it arrives.',
  'co.trigger.plants': 'By plant: {{plants}}',
  'co.trigger.refresh':
    'Checks follow the eWM refresh; eWM feed not connected, SOH from the hub’s stock records.',
  'co.trigger.provisional': 'Provisional: rule awaiting Material Planning ({{questions}})',
  'co.trigger.rulesVersion': 'Rules version {{version}}',
  // U-04 (BL-252) — where no hub-made draft or PR recommendation shows yet.
  'co.trigger.notYet':
    'No call-off drafted at ROP Fisik yet. The trigger runs on PTI stock updates; the eWM feed is not connected.',
  'co.trigger.lastChecked': 'Last checked {{date}}.',
  // BL-487 — a PO line left without a draft because no need date could be calculated.
  'co.trigger.noDraft.missingSoh':
    'No draft for {{material}}: {{quantity}} {{uom}} from {{supplier}}, {{po}}. PTI stock is missing. Create the call-off and enter a need date.',
  'co.trigger.noDraft.missingRopFisik':
    'No draft for {{material}}: {{quantity}} {{uom}} from {{supplier}}, {{po}}. ROP Fisik is missing. Create the call-off and enter a need date.',
  'co.trigger.noDraft.missingF':
    'No draft for {{material}}: {{quantity}} {{uom}} from {{supplier}}, {{po}}. The replenishment cycle is missing. Create the call-off and enter a need date.',
  'co.trigger.noDraft.missingBoth':
    'No draft for {{material}}: {{quantity}} {{uom}} from {{supplier}}, {{po}}. ROP Fisik and the replenishment cycle are missing. Create the call-off and enter a need date.',
  'co.trigger.noDraft.noDemand':
    'No draft for {{material}}: {{quantity}} {{uom}} from {{supplier}}, {{po}}. Stock is above the reorder point and daily demand is zero. Create the call-off and enter a need date.',
  'co.trigger.noDraft.action': 'Create call-off',
  // BL-199 (DRC-13 BR-02) — What to order: no umbrella PO balance left.
  'co.trigger.pr.title': 'At ROP Fisik: quantity not covered by open POs',
  'co.trigger.pr.intro':
    'PTI stock on hand reached ROP Fisik and no blanket PO line has balance left for what it needs. The quantity below is not covered by open POs. The hub posts nothing to SAP.',
  'co.trigger.pr.col.material': 'Material',
  'co.trigger.pr.col.recommendation': 'Recommendation',
  'co.trigger.pr.create': 'Not covered: {{qty}} {{uom}}',
  'co.trigger.pr.since': 'Since {{date}}',
  'co.draft.releaseWithheld':
    'Not released to the supplier: this draft comes from an order-plan recommendation calculated on simulated data. It can be released once the Master Data Management team’s SAP feed is live. You can still edit or dismiss it.',
  'co.refusal.engineDataSimulated':
    'This recommendation was calculated on simulated data, so it was not released to the supplier. It can be released once the Master Data Management team’s SAP feed is live.',
  'co.change.title': 'Change call-off',
  'co.change.intro':
    'Changing the quantity or need date sends the call-off back to the supplier to confirm again.',
  'co.change.submit': 'Change and ask again',
  // DRC-5 (BL-191) — a delay for an LTP drop, and the coded change reason (BL-32).
  'co.changeReason.ltp-dropped': 'LTP dropped',
  'co.change.reasonCode': 'Reason type',
  'co.change.reasonCodeNone': 'Not coded',
  // UCX-P9 (BL-370) — the two option names explained where the select is
  // (a visible hint; the field never takes an (i), UCX-D30).
  'co.change.reasonHint':
    'Not coded: no reason code applies; the typed reason still says why. LTP dropped: PTI’s latest forecast (LTP) fell, so the need date moves later and the supplier approves it.',
  'co.change.delayHint':
    'LTP dropped: choose a later need date and keep the quantity. The need date moves only when the supplier approves; until then the call-off stays on its current date and in the demand anticipation.',
  'co.delay.title': 'Delay for an LTP drop',
  'co.delay.pending': 'Proposed {{from}} → {{to}}, waiting for the supplier',
  'co.delay.approved': '{{from}} → {{to}}: approved by the supplier',
  'co.delay.rejected':
    '{{from}} → {{to}}: rejected by the supplier; the call-off stayed on {{from}}',
  'co.delay.proposedAt': 'Proposed {{date}}',
  'co.delay.answeredAt': 'Answered {{date}}',
  'co.delay.unattributed': 'not attributed to a person',
  'co.delay.sup.intro':
    'PTI proposes to move this call-off from {{from}} to {{to}} because the LTP dropped. The need date changes only if you approve.',
  // UCX-P9 (BL-370) — LTP explained where the supplier meets it (a sentence,
  // not an (i): the drawer is a form, UCX-D30).
  'co.delay.sup.ltp':
    'LTP is PTI’s latest forecast for this material, published each week. When it drops, PTI may ask to move a call-off to a later date; the quantity stays.',
  'co.delay.sup.reason': 'PTI’s reason',
  'co.delay.sup.approve': 'Approve the delay',
  'co.delay.sup.reject': 'Reject the delay, keep {{from}}',
  'co.toast.delayApproved': '{{number}}: delay approved',
  'co.toast.delayRejected': '{{number}}: delay rejected, the date stays',
  'co.review.title': 'Confirmation waiting for PTI approval',
  'co.review.intro':
    'Approve to accept the date and quantity the supplier confirmed, or reject with a comment to ask the supplier again.',
  'co.review.comment': 'Comment for the supplier (required to reject)',
  'co.review.approve': 'Approve',
  'co.review.reject': 'Reject',
  'co.toast.refused': 'The call-off was not updated',
  'co.toast.released': 'Call-off released to the supplier',
  'co.toast.drafted': 'Draft call-off saved',
  'co.toast.seriesCreated': '{{count}} draft call-offs created',
  'co.toast.draftSaved': 'Draft updated',
  'co.toast.dismissed': 'Draft dismissed',
  'co.toast.changed': 'Call-off changed and sent back to the supplier',
  'co.toast.approved': 'Confirmation approved',
  'co.toast.confirmationRejected': 'Confirmation rejected; the supplier will confirm again',
  'co.toast.dispatched': 'Dispatch notice sent for {{number}}',
  'co.toast.answer.confirm': '{{number}} confirmed',
  'co.toast.answer.newDate': '{{number}} confirmed with a new date',
  'co.toast.answer.changes': '{{number}} confirmed with changes',
  'co.toast.answer.partial': '{{number}} partially confirmed',
  'co.toast.answer.reject': '{{number}} rejected',
  'co.sup.title': 'Call-offs',
  'co.sup.subtitle': 'Confirm each delivery PTI calls off, and tell PTI when it has shipped.',
  'co.sup.empty.title': 'No call-offs yet',
  'co.sup.empty.message': 'When PTI releases a call-off to you, it appears here.',
  'co.sup.banner.confirm': 'Call-offs to confirm: {{count}}',
  'co.sup.banner.dueSoon':
    'Confirmed call-offs due within 7 days with no ASN or dispatch notice: {{count}}',
  'co.sup.awaitingApproval':
    'Your confirmation differs from the request and is waiting for PTI approval. You can ship once PTI approves it.',
  'co.sup.fromPti': 'Message from PTI',
  'co.respond.title': 'Your response',
  'co.respond.answer': 'Answer',
  'co.respond.option.confirm': 'Confirm as requested',
  'co.respond.option.newDate': 'Confirm with a new date',
  'co.respond.option.changes': 'Confirm with a different quantity',
  'co.respond.option.partial': 'Partially confirm in several deliveries',
  'co.respond.option.reject': 'Reject',
  'co.respond.newDate': 'New delivery date',
  'co.respond.dateOptional': 'Delivery date (optional)',
  'co.respond.deliveryQty': 'Delivery {{n}} quantity',
  'co.respond.deliveryDate': 'Delivery {{n}} date',
  'co.respond.comment': 'Comment (optional)',
  'co.respond.within': 'Matches the request: this will be accepted immediately.',
  'co.respond.outside': 'Differs from the request: PTI must approve this before you ship.',
  'co.respond.send': 'Send confirmation',
  'co.respond.sendReject': 'Send rejection',
  // UCX-P3 (BL-364) — ONE step replaces the dispatch notice and the ASN link:
  // it sends the notice and opens a draft ASN with the same values. "Mark as
  // shipped" is a Proposed label (UCX-D28); "shipping notice" stays the owner's
  // name for the completion date.
  'co.markShipped.title': 'Mark as shipped',
  'co.markShipped.intro':
    'One step per delivery. Step 1 tells PTI the goods are on their way. It also opens a draft ASN with the same values.',
  'co.markShipped.shippedDate': 'Shipped date',
  'co.markShipped.today': 'Today',
  'co.markShipped.expectedArrival': 'Expected arrival',
  'co.markShipped.arrivalFromCallOff': 'From the call-off need date',
  'co.markShipped.quantity': 'Quantity ({{uom}})',
  'co.markShipped.quantityFromCallOff': 'From the call-off',
  'co.markShipped.lateWarning':
    'Expected arrival is after the need date. PTI will see this call-off as at risk.',
  'co.markShipped.action': 'Mark as shipped',
  'co.markShipped.done': 'Marked as shipped — draft ASN {{asn}} opened for {{number}}.',
  'co.markShipped.draftFailed':
    'The notice was sent, but the draft ASN was not created: {{reason}}',
  'co.markShipped.sent': 'Sent — PTI now sees {{number}} as on its way.',
  'co.markShipped.draftWaiting':
    'Step 2: delivery details for the warehouse. The draft ASN {{asn}} waits for the Surat Jalan number, the batch and the tracking number.',
  'co.markShipped.complete': 'Complete the delivery details',
  'co.summary.col': 'Call-offs',
  'co.summary.status.awaiting': 'Awaiting confirmation',
  'co.summary.status.escalated': 'Escalated',
  'co.summary.status.awaitingApproval': 'Awaiting approval',
  'co.summary.status.rejected': 'Rejected',
  'co.summary.status.confirmed': 'Confirmed',
  'co.asn.callOff': 'Call-off (optional)',
  'co.asn.noCallOff': 'Not for a call-off',
  'co.asn.callOffHint': 'Only confirmed call-offs can be shipped with an ASN.',
  'co.asn.callOffRequired':
    'This PO is delivered by call-offs: choose a confirmed call-off to continue.',
  // MR-6 BR-10 to BR-12 — the ASN against its call-off (warnings, never a block).
  'co.asn.final.label': 'This is the last ASN for this call-off',
  'co.asn.final.hint':
    'Tick it when nothing more will ship for the call-off, so a shortfall is shown.',
  'co.asn.warn.qtyOver': 'Quantity {{shipped}} vs {{agreed}} called off on {{callOff}} (+{{pct}}%)',
  'co.asn.warn.qtyUnder':
    'Quantity {{shipped}} vs {{agreed}} called off on {{callOff}} (−{{pct}}%) on the last ASN',
  // BL-159 — real plurals: `count` is the days late or early.
  'co.asn.warn.late_one':
    'ETA {{eta}} is after the agreed date {{date}} on {{callOff}}: late by {{count}} day',
  'co.asn.warn.late_other':
    'ETA {{eta}} is after the agreed date {{date}} on {{callOff}}: late by {{count}} days',
  'co.asn.warn.early_one':
    'ETA {{eta}} is before the agreed date {{date}} on {{callOff}}: early by {{count}} day',
  'co.asn.warn.early_other':
    'ETA {{eta}} is before the agreed date {{date}} on {{callOff}}: early by {{count}} days',
  'co.asn.warn.material':
    'Material {{material}} is not the call-off material {{expected}} ({{callOff}})',
  'co.asn.warn.unlinked':
    'This PO line has an open call-off ({{callOffs}}) for {{material}}; link it?',
  'co.asn.warn.hint':
    'These are warnings. You can go back and change the ASN, or submit it as it is.',
  'co.asn.warn.recorded': 'Warnings shown at submit',
  'co.asn.mismatch': 'Mismatch',
  'co.tab.toAct': 'To act',
  'co.tab.chase': 'Missing ASN',
  'co.tab.all': 'All call-offs',
  'co.tab.runOut': 'Blanket POs running out',
  // AIB-3 (BL-351) — the missing-ASN chase.
  'co.chase.note':
    'A call-off sent with no ASN appears here the next working day after it was sent, once. The chase clears when the supplier’s ASNs cover the call-off or the goods are already received; the planner can also close it with a reason. The 7-day reminder before the need date (CR-09) still runs separately, and no email is sent from here: email waits on the notification service.',
  'co.chase.empty': 'No call-off is waiting for an ASN.',
  'co.chase.col.callOff': 'Call-off',
  'co.chase.col.supplier': 'Supplier',
  'co.chase.col.material': 'Material',
  'co.chase.col.quantity': 'Called off',
  'co.chase.col.needDate': 'Need date',
  'co.chase.col.sent': 'Sent',
  'co.chase.col.since': 'Chasing since',
  'co.chase.col.asn': 'ASN received',
  'co.chase.col.action': 'Action',
  'co.chase.asn.none': 'No ASN submitted',
  'co.chase.asn.partial': '{{coverage}} of {{obligation}} {{uom}} on ASNs',
  'co.chase.close': 'Close chase',
  'co.chase.reason': 'Reason',
  'co.chase.reasonPlaceholder':
    'What was done, for example “the supplier promised the ASN tomorrow”',
  'co.chase.confirm': 'Close',
  'co.chase.cancel': 'Cancel',
  'co.chase.closed': 'Chase closed',
  'co.chase.closedDesc': '{{callOff}} leaves the list. A late ASN is a delivery problem now.',
  'co.chase.refused': 'The chase was not closed',
  'co.toAct.filter.any': 'Everything to act on',
  'co.toAct.empty': 'Nothing to act on right now. Every call-off is under All call-offs.',
  'co.highlight.missing': 'The call-off this link names is not on this page.',
  // BL-462a (task 13A) — several deliveries, each with its own ASN.
  'co.deliveries.title': 'Deliveries',
  'co.deliveries.line': 'Delivery {{n}}',
  'co.deliveryState.awaitingBatch': 'Waiting for batch data',
  'co.deliveryState.readyToShip': 'Ready to ship',
  'co.deliveryState.draft': 'Draft ASN',
  'co.deliveryState.shipped': 'Shipped',
  'co.deliveryState.shortfall': 'Shipped short',
  'co.deliveryState.waitingRest': 'Waiting for the rest',
  'co.deliveryState.closed': 'Rest closed',
  'co.deliveryState.received': 'Received',
  'co.shortfall.title': 'Short shipment',
  'co.shortfall.open': '{{quantity}} {{uom}} is still open on delivery {{n}}.',
  'co.shortfall.wait': 'Wait for the rest',
  'co.shortfall.close': 'Close the rest',
  'co.toast.shortfallWait': 'Waiting for the rest — the open quantity stays open for a new ASN.',
  'co.toast.shortfallClose': 'Rest closed — the open quantity went back to the PO line.',
  'co.markShipped.forDelivery': 'Mark as shipped — delivery {{n}}',
  'co.markShipped.delivery': 'Delivery',
  'co.markShipped.allShipped': 'This call-off is shipped. It needs no other ASN.',
  'co.markShipped.waitsForPti':
    'You shipped less than agreed. PTI decides whether to wait for the rest or to close it.',
  'co.markShipped.deliveryOption': 'Delivery {{n}} · {{quantity}} {{uom}} · {{date}}',
  'co.respond.addDelivery': 'Add delivery',
  'co.respond.removeDelivery': 'Remove delivery',
  'co.respond.splitTotal':
    'The deliveries must add up to the requested quantity ({{quantity}} {{uom}}).',
  'co.new.deliveries': 'Deliveries',
  'co.new.addDelivery': 'Add delivery',
  'co.new.removeDelivery': 'Remove',
  'co.new.deliveryDate': 'Delivery {{n}} date',
  'co.new.deliveryQty': 'Delivery {{n}} quantity ({{uom}})',
  'co.new.deliveryTotal': 'Total: {{quantity}} {{uom}}',
  'co.asn.delivery': 'Delivery',
  'co.asn.deliveryOption': 'Delivery {{n}} · {{quantity}} {{uom}} · {{date}}',
  // BL-463b (task 12B) — batch data between the confirmation and the ASN.
  'co.batch.title': 'Batch data',
  'co.batch.delivery': 'Delivery {{n}}',
  'co.batch.add': 'Add batch data',
  'co.batch.edit': 'Edit batch data',
  'co.batch.save': 'Save batch data',
  'co.batch.cancel': 'Cancel',
  'co.batch.addRow': 'Add batch',
  'co.batch.removeRow': 'Remove batch',
  'co.batch.lineTitle': 'Line {{n}} · {{material}} · {{quantity}} {{uom}}',
  'co.batch.batchField': 'Batch number for {{material}} (batch {{n}})',
  'co.batch.typedField': 'Batch number not in the list for {{material}} (batch {{n}})',
  'co.batch.mfgField': 'Manufacturing date for {{material}} (batch {{n}})',
  'co.batch.expiryField': 'Expiry date for {{material}} (batch {{n}})',
  'co.batch.qtyField': 'Quantity for {{material}} (batch {{n}})',
  'co.batch.expiryHint': 'Required for a shelf-life material',
  'co.batch.missing': '{{quantity}} {{uom}} missing',
  'co.batch.savedToast': 'Batch data saved for delivery {{n}}',
  'co.batch.made': 'Made {{date}}',
  'co.batch.expires': 'Expires {{date}}',
  'co.batch.noExpiry': 'No expiry date',
  'co.batch.locked': 'Batch data can no longer change: the ASN is submitted.',
  'co.batch.refusal.BATCH_REQUIRED': 'Line {{line}} ({{material}}) needs at least 1 batch.',
  'co.batch.refusal.BATCH_NUMBER_REQUIRED': 'Line {{line}} ({{material}}) needs a batch number.',
  'co.batch.refusal.BATCH_MFG_REQUIRED': 'Line {{line}} ({{material}}) needs a manufacturing date.',
  'co.batch.refusal.BATCH_MFG_FUTURE':
    'Line {{line}} ({{material}}) batch {{batch}} has a manufacturing date after today ({{today}}).',
  'co.batch.refusal.BATCH_EXPIRY_REQUIRED':
    'Line {{line}} ({{material}}) needs an expiry date for a shelf-life material.',
  'co.batch.refusal.BATCH_EXPIRY_INVALID':
    'Line {{line}} ({{material}}) has an expiry date that is not a date.',
  'co.batch.refusal.BATCH_QTY_REQUIRED':
    'Line {{line}} ({{material}}) needs a quantity above zero.',
  'co.batch.refusal.BATCH_OVER_LINE':
    'Line {{line}} ({{material}}) of delivery {{n}} has batches totalling {{sum}}, above the {{cap}} still to ship.',
  'co.batch.refusal.BATCH_LINE_UNKNOWN': 'Batch {{batch}} is not on a line of delivery {{n}}.',
  'co.markShipped.needsBatch':
    'Add batch data first for delivery {{n}} before marking it as shipped.',
  'co.markShipped.waitingBatch': 'Add batch data for each delivery before marking it as shipped.'
};

/** @type {Record<string, string>} */
export const callOffsId = {
  'co.asOf': 'Per',
  'co.pti.title': 'Call-off',
  'co.pti.subtitle':
    'Rilis pengiriman dari pesanan pembelian induk dan pantau konfirmasi serta pengirimannya.',
  'co.pti.banner.approval': 'Call-off yang menunggu persetujuan Anda: {{count}}',
  'co.pti.banner.escalated': 'Call-off yang belum dikonfirmasi dalam {{within}}: {{count}}',
  'co.pti.banner.atRisk': 'Call-off yang berisiko tiba setelah tanggal kebutuhan: {{count}}',
  'co.pti.banner.drift':
    '{{supplier}} terlambat atau tidak mengirim {{count}} pengiriman {{material}}.',
  'co.pti.filter.all': 'Semua',
  'co.pti.filter.awaitingApproval': 'Menunggu persetujuan',
  'co.pti.filter.escalated': 'Dieskalasi',
  'co.pti.filter.atRisk': 'Berisiko',
  'co.pti.filter.drift': 'Pergeseran pengiriman',
  'co.pti.filter.empty': 'Tidak ada call-off yang cocok dengan filter ini saat ini.',
  'co.sup.filter.toConfirm': 'Menunggu konfirmasi Anda',
  'co.sup.filter.dueSoon': 'Segera jatuh tempo, belum ada pemberitahuan',
  // UCX-P1 (BL-362) — the To do's missing-ASN row opens this filter. [Proposed]
  'co.sup.filter.missingAsn': 'ASN belum ada',
  'co.bulk.colTick': 'Pilih untuk konfirmasi',
  'co.bulk.tickRow': 'Pilih {{number}} untuk konfirmasi massal',
  'co.bulk.selectAll': 'Pilih semua yang dapat dikonfirmasi sesuai permintaan',
  'co.bulk.selected': '{{count}} dipilih',
  'co.bulk.open': 'Konfirmasi sesuai permintaan…',
  'co.bulk.dialog.title': 'Konfirmasi {{count}} call-off sesuai permintaan',
  'co.bulk.dialog.intro':
    'Setiap call-off dikonfirmasi persis sesuai rilis: kecocokan persis diterima otomatis. Kuantitas atau tanggal lain menunggu persetujuan PTI.',
  'co.bulk.confirm': 'Konfirmasi {{count}} call-off',
  'co.bulk.needBy': 'dibutuhkan {{date}}',
  'co.bulk.reason.delayPending':
    'PTI mengusulkan penundaan: call-off ini memerlukan jawaban penundaan Anda, bukan konfirmasi',
  'co.bulk.reason.answered': 'Sudah dijawab',
  'co.umbrella.ordered': 'Dipesan',
  'co.umbrella.released': 'Dirilis',
  'co.umbrella.remaining': 'Sisa',
  'co.umbrella.remainingValue': 'Nilai sisa',
  'co.umbrella.orderedValue': 'Nilai dipesan',
  'co.umbrella.noQuantity':
    'Baris ini tidak memiliki kuantitas: rilis diperiksa terhadap sisa nilai.',
  'co.umbrella.byQuantity': 'Rilis diperiksa terhadap sisa kuantitas.',
  'co.umbrella.none': 'Belum ada call-off pada pesanan ini.',
  // CAP-9 (BL-178) — habisnya PO induk dan "PO baru diperlukan paling lambat".
  'co.runOut.title': 'PO induk yang akan habis',
  'co.runOut.subtitle':
    'Sisa setiap PO induk, dikurangi LTP (prakiraan terbaru PTI untuk material itu) minggu demi minggu mulai minggu ini, dengan anggapan call-off mengikuti rencana. Beberapa PO untuk satu pemasok dan material dipakai berurutan, yang terlama lebih dulu. Yang paling cepat habis lebih dulu. "Berikutnya" menamai PO yang akan menutup baris itu setelah PO ini terpakai.',
  'co.runOut.empty': 'Tidak ada PO induk yang habis dalam horizon prakiraan ({{weeks}} mgg).',
  'co.runOut.col.po': 'PO induk',
  'co.runOut.col.material': 'Material',
  'co.runOut.runOut': 'Habis',
  'co.runOut.thisWeek': 'minggu ini',
  'co.runOut.weeksAway': '{{count}} mgg lagi',
  'co.runOut.passed': 'lewat {{count}} mgg lalu',
  'co.runOut.leadTime': 'Lead time PO {{weeks}} mgg',
  'co.runOut.leadTimeFallback': 'Lead time PO {{weeks}} mgg (belum tercatat: nilai bawaan)',
  'co.runOut.weeks': '{{weeks}} mgg',
  'co.runOut.weeksFallback': '{{weeks}} mgg (bawaan)',
  'co.runOut.nextInLine': 'Berikutnya:',
  'co.runOut.drawnFirst':
    'Dipakai sebelum PO induk berikutnya untuk pemasok dan material ini (yang terlama lebih dulu).',
  'co.runOut.covers': 'Mencukupi horizon prakiraan ({{weeks}} mgg)',
  'co.runOut.noLtp':
    'Tidak ada LTP untuk material ini dalam horizon: tidak ada yang mengurangi sisanya.',
  'co.runOut.valueBasis': 'Baris hanya nilai: setiap minggu dikurangi LTP × harga satuan.',
  'co.prefill.noLine':
    'Tidak ada baris perjanjian untuk {{supplier}} · {{material}}. Call-off dirilis terhadap baris perjanjian.',
  'co.action.new': 'Call-off baru',
  'co.action.series': 'Buat rangkaian',
  'co.action.open': 'Lihat',
  'co.action.openDraft': 'Buka draf',
  'co.action.review': 'Tinjau',
  'co.action.respond': 'Tanggapi',
  'co.col.callOff': 'Call-off',
  'co.col.po': 'Pesanan pembelian',
  'co.col.supplier': 'Pemasok',
  'co.col.material': 'Material',
  'co.col.type': 'Jenis',
  'co.col.quantity': 'Kuantitas',
  'co.col.needDate': 'Tanggal kebutuhan',
  'co.col.confirmBy': 'Konfirmasi paling lambat',
  // PEX-10 (BL-273) — jendela pemenuhan pada konfirmasi (lead time DRC-6; TL-D17 / FSR-D8: istilah tim tetap bahasa Inggris).
  'co.sla.fulfilBy': 'Penuhi paling lambat',
  'co.sla.ifConfirmedToday': 'Bila dikonfirmasi hari ini, penuhi paling lambat',
  'co.sla.leadTime_other': '(lead time {{count}} hari)',
  'co.sla.leadTimeDefault_other': '(lead time bawaan {{count}} hari untuk jenis material ini)',
  'co.sla.noLeadTime':
    'Lead time material ini belum tercatat, jadi belum ada tanggal penuhi paling lambat',
  'co.col.confirmation': 'Konfirmasi',
  'co.col.delivery': 'Pengiriman',
  'co.col.otif': 'Tepat waktu dan lengkap',
  'co.col.action': 'Tindakan',
  'co.type.jit': 'JIT',
  'co.type.forecast': 'Berbasis prakiraan',
  'co.type.hint.jit':
    'Call-off pasti untuk pengiriman tetap. Kuantitas yang diminta persis pada tanggal kebutuhan diterima otomatis; kuantitas atau tanggal lain menunggu persetujuan PTI.',
  'co.type.hint.forecast':
    'Dirilis dari jadwal berbasis prakiraan. Kuantitas yang diminta persis pada tanggal kebutuhan diterima otomatis; kuantitas atau tanggal lain menunggu persetujuan PTI.',
  'co.cadence.weekly': 'Mingguan',
  'co.cadence.monthly': 'Bulanan',
  'co.cadence.quarterly': 'Triwulanan',
  'co.status.draft': 'Draf',
  'co.status.awaitingConfirmation': 'Menunggu Konfirmasi',
  'co.status.confirmed': 'Dikonfirmasi',
  'co.status.confirmedNewDate': 'Dikonfirmasi dengan Tanggal Baru',
  'co.status.confirmedChanges': 'Dikonfirmasi dengan Perubahan',
  'co.status.partiallyConfirmed': 'Dikonfirmasi Sebagian',
  'co.status.rejected': 'Ditolak',
  'co.status.dismissed': 'Dibatalkan',
  'co.status.awaitingApproval': 'Menunggu Persetujuan',
  'co.status.escalated': 'Dieskalasi',
  'co.delivery.none': '—',
  'co.delivery.notDue': 'Belum dikirim',
  'co.delivery.dispatched': 'Dikirim',
  'co.delivery.atRisk': 'Berisiko',
  'co.delivery.deliveredOnTime': 'Diterima tepat waktu',
  'co.delivery.late': 'Terlambat',
  'co.delivery.missed': 'Tidak dikirim',
  'co.approval.auto': 'Diterima otomatis.',
  'co.approval.awaiting': 'Menunggu persetujuan PTI.',
  'co.approval.approved': 'Disetujui PTI.',
  'co.tol.title': 'Aturan untuk konfirmasi ini',
  'co.tol.asRequested': 'Kuantitas yang diminta persis pada tanggal kebutuhan: diterima otomatis.',
  'co.tol.over':
    'Kelebihan {{qty}} dari kuantitas yang diminta ({{pct}}%). Setiap perbedaan dari permintaan menunggu persetujuan PTI.',
  'co.tol.short':
    'Kurang {{qty}} dari kuantitas yang diminta ({{pct}}%). Kekurangan menunggu persetujuan PTI.',
  'co.tol.late':
    'Pengiriman pada {{date}}, setelah tanggal kebutuhan {{needDate}}. Tanggal yang lebih lambat menunggu persetujuan PTI.',
  'co.tol.early':
    'Pengiriman pada {{date}}, sebelum tanggal kebutuhan {{needDate}}. Tanggal yang lebih awal menunggu persetujuan PTI.',
  'co.tol.split': 'Jawaban dalam beberapa pengiriman menunggu persetujuan PTI.',
  'co.tol.tagLine': '{{finding}}, {{verdict}}',
  'co.tol.tag.over': 'Lebih {{qty}} ({{pct}}%)',
  'co.tol.tag.short': 'Sebagian: kurang {{qty}}',
  'co.tol.tag.late': 'Tanggal lebih lambat',
  'co.tol.tag.early': 'Tanggal lebih awal',
  'co.tol.tag.split': 'Beberapa pengiriman',
  'co.tol.verdict.accepted': 'diterima',
  'co.tol.verdict.needsApproval': 'perlu persetujuan',
  'co.tol.verdict.approved': 'disetujui PTI',
  'co.tol.changedSince.nowAccepted':
    'Tercatat perlu persetujuan saat dikirim. Kecocokan persis kini diterima otomatis; tetap di perencana sampai disetujui atau ditolak.',
  'co.tol.changedSince.nowNeedsApproval':
    'Diterima otomatis saat dikirim. Setiap perbedaan dari permintaan kini menunggu persetujuan PTI; penerimaan yang tercatat tetap berlaku.',
  'co.otif.met': 'Ya',
  'co.otif.missed': 'Tidak',
  'co.panel.title': 'Call-off {{number}}',
  'co.panel.confirmation': 'Konfirmasi pemasok',
  'co.panel.rejection': 'Alasan penolakan',
  'co.panel.headsUps': 'Pemberitahuan pengiriman',
  'co.panel.cancelledAsns': 'ASN dibatalkan',
  'co.panel.notes': 'Riwayat',
  'co.note.edit': 'Draf diubah',
  'co.note.dismiss': 'Draf dibatalkan',
  'co.note.change': 'Diubah oleh PTI',
  'co.note.reject': 'Ditolak pemasok',
  'co.note.returned': 'Konfirmasi tidak diterima PTI',
  'co.headsUp.line': 'dikirim {{shipped}}, perkiraan tiba {{arrival}}',
  'co.field.type': 'Jenis',
  'co.field.quantity': 'Kuantitas ({{uom}})',
  'co.field.needDate': 'Tanggal kebutuhan',
  'co.field.reason': 'Alasan',
  'co.qty.twoWays':
    'Ini bisa dibaca dua cara — "1.500" berarti seribu lima ratus dalam bahasa Indonesia dan satu koma lima dalam bahasa Inggris. Ketik tanpa pemisah: 1500.',
  'co.qty.notNumeric': 'Itu bukan kuantitas — ketik angka saja, misalnya 8000.',
  'co.qty.zero': 'Isi kuantitas lebih dari nol.',
  'co.date.missing': 'Isi tanggal kebutuhan.',
  // BL-460 — bagaimana tanggal kebutuhan bawaan ditemukan (CLO-1).
  'co.needDate.reaches': 'Stok mencapai titik pesan ulang pada {{date}}, ditambah {{days}} hari.',
  'co.needDate.atOrBelow':
    'Stok sudah berada pada atau di bawah titik pesan ulang, ditambah {{days}} hari.',
  'co.needDate.weekMonday':
    'Senin pada minggu yang direkomendasikan, {{monday}}. Stok membutuhkannya mulai {{date}}.',
  'co.needDate.fieldAria': 'Tanggal kebutuhan untuk {{material}}, {{week}}, {{po}}',
  'co.needDate.missingSoh':
    'Tidak ada tanggal kebutuhan bawaan: stok PTI belum tersedia. Isi tanggal.',
  'co.needDate.missingRopFisik':
    'Tidak ada tanggal kebutuhan bawaan: ROP Fisik belum tersedia. Isi tanggal.',
  'co.needDate.missingF':
    'Tidak ada tanggal kebutuhan bawaan: siklus pengisian belum tersedia. Isi tanggal.',
  'co.needDate.missingBoth':
    'Tidak ada tanggal kebutuhan bawaan: ROP Fisik dan siklus pengisian belum tersedia. Isi tanggal.',
  'co.needDate.noDemand':
    'Tidak ada tanggal kebutuhan bawaan: stok di atas titik pesan ulang dan permintaan harian nol. Isi tanggal.',
  'co.new.title': 'Call-off baru pada {{poNumber}}',
  'co.new.remaining':
    'Sisa pada baris ini: {{quantity}} {{uom}} ({{value}}). Rilis diperiksa terhadap sisa kuantitas.',
  'co.new.remainingValue':
    'Baris ini tidak memiliki kuantitas, sehingga rilis diperiksa terhadap sisa nilainya: {{value}}.',
  'co.new.exceeds':
    '{{requested}} {{uom}} melebihi sisa {{remaining}} {{uom}} pada baris ini. Tidak dapat dirilis.',
  'co.new.exceedsValue':
    '{{requested}} melebihi sisa {{remaining}} pada baris ini, yang tidak memiliki kuantitas. Tidak dapat dirilis.',
  'co.new.saveDraft': 'Simpan sebagai draf',
  'co.new.release': 'Rilis ke pemasok',
  // BL-461b (CLO-2 BR-02..BR-05) — beberapa baris PO pada satu call-off,
  // kuantitas yang belum tercakup dan kuantitas PO baru dari ROP Order.
  'co.new.lines': 'Baris pada call-off ini',
  'co.new.line': '{{poNumber}} · {{quantity}} {{uom}}',
  'co.new.notCovered': 'PO terbuka tidak mencakup {{quantity}}',
  'co.new.newPoNeeded': 'PO baru diperlukan: {{quantity}}',
  'co.new.noNewPoNeeded': 'ROP Order tidak memerlukan PO baru sekarang',
  'co.new.noRopOrder':
    'Hub tidak memiliki ROP Order untuk pemasok dan material ini, sehingga tidak menampilkan kuantitas PO baru.',
  'co.new.poFormula':
    'ROP Order {{rop}} + process order {{process}} − stok PTI {{soh}} − PO terbuka {{ospo}} − call-off dalam perjalanan {{incoming}} − PR terbuka {{ospr}}',
  'co.new.part.rop': 'ROP Order: {{quantity}}',
  'co.new.part.cycle': 'Kebutuhan selama lead time ({{weeks}} minggu): {{quantity}}',
  'co.new.part.safety': 'Safety order: {{quantity}}',
  'co.new.part.buffers': 'Buffer: {{quantity}}',
  'co.new.part.process': 'Process order: {{quantity}}',
  'co.new.part.soh': 'Stok PTI: {{quantity}}',
  'co.new.part.ospo': 'PO terbuka: {{quantity}}',
  'co.new.part.incoming': 'Call-off dalam perjalanan: {{quantity}}',
  'co.new.part.ospr': 'PR terbuka: {{quantity}}',
  'co.new.notAvailable': 'Tidak tersedia',
  'co.new.cycleNextWeek': 'Kebutuhan selama lead time dimulai minggu depan.',
  'co.new.openDa': 'Buka Demand anticipation',
  'co.new.stage.notConfirmed': 'Belum dikonfirmasi',
  'co.new.stage.confirmedNotSent': 'Dikonfirmasi, belum dikirim',
  'co.new.stage.sent': 'Dikirim',
  'co.new.stage.waitingQc': 'Menunggu QC',
  'co.lines.title': 'Baris',
  'co.lines.line': '{{poNumber}} · {{materialCode}} · {{quantity}} {{uom}}',
  'co.draft.lineFor': 'Baris PO untuk baris {{n}}',
  'co.draft.lineOption': '{{poNumber}} · {{materialCode}}',
  'co.draft.combine.title': 'Gabungkan draf pemasok ini',
  'co.draft.combine.hint':
    'Pilih draf lain dari {{supplier}} untuk digabungkan ke draf ini. Tanggal kebutuhan menjadi yang paling awal.',
  'co.draft.combine.none': 'Tidak ada draf lain dari pemasok ini yang terbuka.',
  'co.draft.combine.option': '{{number}} · {{material}} · {{quantity}} {{uom}} · {{date}}',
  'co.draft.combine.action': 'Gabungkan ke draf ini',
  'co.toast.combined': 'Draf digabungkan',
  'co.markShipped.multiPo':
    'Call-off ini memiliki baris pada beberapa PO ({{pos}}). Pengiriman sebagai satu ASN belum dibuat, sehingga belum dapat ditandai dikirim.',
  'co.series.title': 'Buat rangkaian call-off pada {{poNumber}}',
  'co.series.total': 'Kuantitas total',
  'co.series.perCallOff': 'Kuantitas per call-off',
  'co.series.cadence': 'Jarak',
  'co.series.firstDate': 'Tanggal kebutuhan pertama',
  'co.series.preview': 'Pratinjau',
  'co.series.hint':
    'Call-off terakhir mengambil sisanya. Ubah baris mana pun sebelum membuat draf; draf baru dikirim ke pemasok saat Anda merilisnya.',
  'co.series.rowQty': 'Kuantitas call-off {{n}}',
  'co.series.rowDate': 'Tanggal kebutuhan call-off {{n}}',
  'co.series.create': 'Buat {{count}} draf',
  // BL-464 (CLO-5) — setiap call-off rangkaian dengan baris PO-nya, dan
  // call-off mana yang tersimpan dan mana yang tidak saat salah satu ditolak.
  'co.series.col.callOff': 'Kuantitas call-off',
  'co.series.col.lines': 'Baris PO',
  'co.series.callOffValue': '{{quantity}} {{uom}}',
  'co.series.savedList': 'Tersimpan sebagai draf: {{items}}',
  'co.series.savedNone': 'Tidak ada draf yang tersimpan.',
  'co.series.notSavedList': 'Tidak tersimpan: {{items}}',
  'co.series.item': 'call-off {{n}} ({{date}}, {{quantity}} {{uom}})',
  'co.draft.title': 'Draf',
  'co.draft.save': 'Simpan perubahan',
  'co.draft.dismiss': 'Batalkan draf',
  'co.draft.release': 'Rilis ke pemasok',
  'co.draft.unsaved':
    'Simpan perubahan Anda sebelum merilis draf ini. Rilis mengirim draf yang sudah tersimpan.',
  'co.origin.engine': 'Dari rencana pesanan — data simulasi',
  'co.origin.poOnHold': 'Dari PO On Hold',
  'co.origin.poOnHold.tip':
    'Sistem membuat call-off ini di akhir masa tenggang sebuah baris PO On Hold. Tidak ada yang mengetiknya di halaman Call-off. Barisnya ada di bawah PO On Hold pada halaman {{page}}.',
  'co.trigger.marker': 'Didraf pada ROP Fisik',
  'co.trigger.title': 'Mengapa hub membuat draf ini',
  'co.trigger.intro':
    'Stok PTI mencapai ROP Fisik, sehingga hub membuat draf call-off ini pada baris PO induk tertua yang masih bersaldo. Draf tidak dikirim ke pemasok sampai Anda merilisnya.',
  'co.trigger.soh': 'Stok PTI (SOH), semua pabrik',
  'co.trigger.ropFisik': 'ROP Fisik',
  'co.trigger.max': 'Max Stock',
  'co.trigger.maxCalculated': 'Dihitung, belum ditetapkan',
  'co.trigger.openSupply': 'Dirilis, belum diterima',
  'co.trigger.quantity': 'Kuantitas draf',
  'co.trigger.quantityBasis':
    'Pengiriman minimum pemasok (MDQ), dibulatkan ke atas seperti Max, diambil dari baris PO induk tertua yang masih bersaldo lalu baris berikutnya bila saldonya habis. Sisa yang tidak tertutup baris mana pun ditampilkan sebagai kuantitas yang belum tertutup.',
  'co.trigger.minDelivery': 'Pengiriman minimum pemasok',
  'co.trigger.belowMinDelivery.pill': 'Di bawah pengiriman minimum',
  'co.trigger.belowMinDelivery.body':
    'Draf ini {{quantity}} {{uom}}, di bawah pengiriman minimum pemasok {{min}} {{uom}}, karena saldo baris PO habis. Konfirmasi ke pemasok sebelum Anda merilisnya.',
  'co.trigger.belowMinDelivery.withPr':
    'Draf ini {{quantity}} {{uom}}, di bawah pengiriman minimum pemasok {{min}} {{uom}}, karena saldo baris PO habis. Sisa {{pr}} {{uom}} belum tertutup PO terbuka. Konfirmasi ke pemasok sebelum Anda merilisnya.',
  'co.trigger.aboveMax.pill': 'Di atas Max',
  'co.trigger.aboveMax.body':
    'Pengiriman minimum tidak muat di bawah Max, sehingga stok akan melebihi Max saat barang tiba.',
  'co.trigger.plants': 'Per pabrik: {{plants}}',
  'co.trigger.refresh':
    'Pemeriksaan mengikuti pembaruan eWM; data eWM belum terhubung, stok diambil dari catatan stok hub.',
  'co.trigger.provisional': 'Sementara: aturan menunggu Material Planning ({{questions}})',
  'co.trigger.rulesVersion': 'Versi aturan {{version}}',
  'co.trigger.notYet':
    'Belum ada call-off yang didraf pada ROP Fisik. Trigger berjalan setiap stok PTI diperbarui; data eWM belum terhubung.',
  'co.trigger.lastChecked': 'Terakhir diperiksa {{date}}.',
  // BL-487 — baris PO tanpa draf karena tanggal kebutuhan tidak dapat dihitung.
  'co.trigger.noDraft.missingSoh':
    'Tidak ada draf untuk {{material}}: {{quantity}} {{uom}} dari {{supplier}}, {{po}}. Stok PTI belum tersedia. Buat call-off dan isi tanggal kebutuhan.',
  'co.trigger.noDraft.missingRopFisik':
    'Tidak ada draf untuk {{material}}: {{quantity}} {{uom}} dari {{supplier}}, {{po}}. ROP Fisik belum tersedia. Buat call-off dan isi tanggal kebutuhan.',
  'co.trigger.noDraft.missingF':
    'Tidak ada draf untuk {{material}}: {{quantity}} {{uom}} dari {{supplier}}, {{po}}. Siklus pengisian belum tersedia. Buat call-off dan isi tanggal kebutuhan.',
  'co.trigger.noDraft.missingBoth':
    'Tidak ada draf untuk {{material}}: {{quantity}} {{uom}} dari {{supplier}}, {{po}}. ROP Fisik dan siklus pengisian belum tersedia. Buat call-off dan isi tanggal kebutuhan.',
  'co.trigger.noDraft.noDemand':
    'Tidak ada draf untuk {{material}}: {{quantity}} {{uom}} dari {{supplier}}, {{po}}. Stok di atas titik pesan ulang dan permintaan harian nol. Buat call-off dan isi tanggal kebutuhan.',
  'co.trigger.noDraft.action': 'Buat call-off',
  'co.trigger.pr.title': 'Pada ROP Fisik: kuantitas yang tidak tertutup PO terbuka',
  'co.trigger.pr.intro':
    'Stok PTI mencapai ROP Fisik dan tidak ada baris PO induk yang masih bersaldo untuk kebutuhannya. Kuantitas di bawah ini tidak tertutup PO terbuka. Hub tidak mengirim apa pun ke SAP.',
  'co.trigger.pr.col.material': 'Material',
  'co.trigger.pr.col.recommendation': 'Rekomendasi',
  'co.trigger.pr.create': 'Tidak tertutup: {{qty}} {{uom}}',
  'co.trigger.pr.since': 'Sejak {{date}}',
  'co.draft.releaseWithheld':
    'Tidak dirilis ke pemasok: draf ini berasal dari rekomendasi rencana pesanan yang dihitung dengan data simulasi. Draf dapat dirilis setelah data SAP dari tim Master Data Management tersedia. Anda tetap dapat mengubah atau membatalkannya.',
  'co.refusal.engineDataSimulated':
    'Rekomendasi ini dihitung dengan data simulasi, sehingga tidak dirilis ke pemasok. Rekomendasi dapat dirilis setelah data SAP dari tim Master Data Management tersedia.',
  'co.change.title': 'Ubah call-off',
  'co.change.intro':
    'Mengubah kuantitas atau tanggal kebutuhan mengembalikan call-off ke pemasok untuk dikonfirmasi ulang.',
  'co.change.submit': 'Ubah dan minta konfirmasi ulang',
  // DRC-5 (BL-191) — penundaan karena LTP turun, dan alasan perubahan berkode (BL-32).
  'co.changeReason.ltp-dropped': 'LTP turun',
  'co.change.reasonCode': 'Jenis alasan',
  'co.change.reasonCodeNone': 'Tanpa kode',
  'co.change.reasonHint':
    'Tanpa kode: tidak ada kode alasan yang berlaku; alasan tertulis tetap menjelaskan sebabnya. LTP turun: prakiraan terbaru (LTP) PTI menurun, sehingga tanggal kebutuhan bergeser lebih lambat dan pemasok menyetujuinya.',
  'co.change.delayHint':
    'LTP turun: pilih tanggal kebutuhan yang lebih lambat dan pertahankan kuantitasnya. Tanggal kebutuhan baru berubah bila pemasok menyetujui; sampai itu call-off tetap pada tanggalnya sekarang dan dalam demand anticipation.',
  'co.delay.title': 'Penundaan karena LTP turun',
  'co.delay.pending': 'Diusulkan {{from}} → {{to}}, menunggu pemasok',
  'co.delay.approved': '{{from}} → {{to}}: disetujui pemasok',
  'co.delay.rejected': '{{from}} → {{to}}: ditolak pemasok; call-off tetap pada {{from}}',
  'co.delay.proposedAt': 'Diusulkan {{date}}',
  'co.delay.answeredAt': 'Dijawab {{date}}',
  'co.delay.unattributed': 'tidak diatribusikan ke seseorang',
  'co.delay.sup.intro':
    'PTI mengusulkan memindahkan call-off ini dari {{from}} ke {{to}} karena LTP turun. Tanggal kebutuhan hanya berubah bila Anda menyetujui.',
  'co.delay.sup.ltp':
    'LTP adalah prakiraan terbaru PTI untuk material ini, terbit tiap minggu. Bila turun, PTI dapat meminta call-off dipindah ke tanggal yang lebih lambat; kuantitasnya tetap.',
  'co.delay.sup.reason': 'Alasan PTI',
  'co.delay.sup.approve': 'Setujui penundaan',
  'co.delay.sup.reject': 'Tolak penundaan, tetap {{from}}',
  'co.toast.delayApproved': '{{number}}: penundaan disetujui',
  'co.toast.delayRejected': '{{number}}: penundaan ditolak, tanggal tetap',
  'co.review.title': 'Konfirmasi menunggu persetujuan PTI',
  'co.review.intro':
    'Setujui untuk menerima tanggal dan kuantitas yang dikonfirmasi pemasok, atau tolak dengan komentar untuk meminta ulang.',
  'co.review.comment': 'Komentar untuk pemasok (wajib untuk menolak)',
  'co.review.approve': 'Setujui',
  'co.review.reject': 'Tolak',
  'co.toast.refused': 'Call-off tidak diperbarui',
  'co.toast.released': 'Call-off dirilis ke pemasok',
  'co.toast.drafted': 'Draf call-off disimpan',
  'co.toast.seriesCreated': '{{count}} draf call-off dibuat',
  'co.toast.draftSaved': 'Draf diperbarui',
  'co.toast.dismissed': 'Draf dibatalkan',
  'co.toast.changed': 'Call-off diubah dan dikirim kembali ke pemasok',
  'co.toast.approved': 'Konfirmasi disetujui',
  'co.toast.confirmationRejected': 'Konfirmasi ditolak; pemasok akan mengonfirmasi ulang',
  'co.toast.dispatched': 'Pemberitahuan pengiriman dikirim untuk {{number}}',
  'co.toast.answer.confirm': '{{number}} dikonfirmasi',
  'co.toast.answer.newDate': '{{number}} dikonfirmasi dengan tanggal baru',
  'co.toast.answer.changes': '{{number}} dikonfirmasi dengan perubahan',
  'co.toast.answer.partial': '{{number}} dikonfirmasi sebagian',
  'co.toast.answer.reject': '{{number}} ditolak',
  'co.sup.title': 'Call-off',
  'co.sup.subtitle':
    'Konfirmasi setiap pengiriman yang diminta PTI, dan beri tahu PTI saat barang dikirim.',
  'co.sup.empty.title': 'Belum ada call-off',
  'co.sup.empty.message': 'Saat PTI merilis call-off untuk Anda, call-off akan tampil di sini.',
  'co.sup.banner.confirm': 'Call-off yang perlu dikonfirmasi: {{count}}',
  'co.sup.banner.dueSoon':
    'Call-off terkonfirmasi yang jatuh tempo dalam 7 hari tanpa ASN atau pemberitahuan pengiriman: {{count}}',
  'co.sup.awaitingApproval':
    'Konfirmasi Anda berbeda dari permintaan dan menunggu persetujuan PTI. Anda dapat mengirim setelah PTI menyetujuinya.',
  'co.sup.fromPti': 'Pesan dari PTI',
  'co.respond.title': 'Tanggapan Anda',
  'co.respond.answer': 'Jawaban',
  'co.respond.option.confirm': 'Konfirmasi sesuai permintaan',
  'co.respond.option.newDate': 'Konfirmasi dengan tanggal baru',
  'co.respond.option.changes': 'Konfirmasi dengan kuantitas berbeda',
  'co.respond.option.partial': 'Konfirmasi sebagian dalam beberapa pengiriman',
  'co.respond.option.reject': 'Tolak',
  'co.respond.newDate': 'Tanggal pengiriman baru',
  'co.respond.dateOptional': 'Tanggal pengiriman (opsional)',
  'co.respond.deliveryQty': 'Kuantitas pengiriman {{n}}',
  'co.respond.deliveryDate': 'Tanggal pengiriman {{n}}',
  'co.respond.comment': 'Komentar (opsional)',
  'co.respond.within': 'Sesuai permintaan: akan langsung diterima.',
  'co.respond.outside': 'Berbeda dari permintaan: PTI harus menyetujuinya sebelum Anda mengirim.',
  'co.respond.send': 'Kirim konfirmasi',
  'co.respond.sendReject': 'Kirim penolakan',
  // UCX-P3 (BL-364) — satu langkah menggantikan pemberitahuan pengiriman dan
  // tautan ASN: mengirim pemberitahuan dan membuka draf ASN dengan nilai sama.
  'co.markShipped.title': 'Tandai sudah dikirim',
  'co.markShipped.intro':
    'Satu langkah per pengiriman. Langkah 1 memberi tahu PTI bahwa barang sedang dalam perjalanan. Langkah ini juga membuka draf ASN dengan nilai yang sama.',
  'co.markShipped.shippedDate': 'Tanggal dikirim',
  'co.markShipped.today': 'Hari ini',
  'co.markShipped.expectedArrival': 'Perkiraan tiba',
  'co.markShipped.arrivalFromCallOff': 'Dari tanggal kebutuhan call-off',
  'co.markShipped.quantity': 'Kuantitas ({{uom}})',
  'co.markShipped.quantityFromCallOff': 'Dari call-off',
  'co.markShipped.lateWarning':
    'Perkiraan tiba setelah tanggal kebutuhan. PTI akan melihat call-off ini berisiko.',
  'co.markShipped.action': 'Tandai sudah dikirim',
  'co.markShipped.done': 'Ditandai sudah dikirim — draf ASN {{asn}} dibuka untuk {{number}}.',
  'co.markShipped.draftFailed': 'Pemberitahuan terkirim, tetapi draf ASN tidak dibuat: {{reason}}',
  'co.markShipped.sent': 'Terkirim — PTI kini melihat {{number}} dalam perjalanan.',
  'co.markShipped.draftWaiting':
    'Langkah 2: detail pengiriman untuk gudang. Draf ASN {{asn}} menunggu nomor Surat Jalan, batch, dan nomor resi.',
  'co.markShipped.complete': 'Lengkapi detail pengiriman',
  'co.summary.col': 'Call-off',
  'co.summary.status.awaiting': 'Menunggu konfirmasi',
  'co.summary.status.escalated': 'Dieskalasi',
  'co.summary.status.awaitingApproval': 'Menunggu persetujuan',
  'co.summary.status.rejected': 'Ditolak',
  'co.summary.status.confirmed': 'Dikonfirmasi',
  'co.asn.callOff': 'Call-off (opsional)',
  'co.asn.noCallOff': 'Bukan untuk call-off',
  'co.asn.callOffHint': 'Hanya call-off yang sudah dikonfirmasi yang dapat dikirim dengan ASN.',
  'co.asn.callOffRequired':
    'PO ini dikirim lewat call-off: pilih call-off yang sudah dikonfirmasi untuk melanjutkan.',
  'co.asn.final.label': 'Ini ASN terakhir untuk call-off ini',
  'co.asn.final.hint':
    'Centang bila tidak ada lagi yang akan dikirim untuk call-off ini, agar kekurangan terlihat.',
  'co.asn.warn.qtyOver':
    'Kuantitas {{shipped}} vs {{agreed}} yang diminta pada {{callOff}} (+{{pct}}%)',
  'co.asn.warn.qtyUnder':
    'Kuantitas {{shipped}} vs {{agreed}} yang diminta pada {{callOff}} (−{{pct}}%) pada ASN terakhir',
  'co.asn.warn.late_other':
    'ETA {{eta}} setelah tanggal yang disepakati {{date}} pada {{callOff}}: terlambat {{count}} hari',
  'co.asn.warn.early_other':
    'ETA {{eta}} sebelum tanggal yang disepakati {{date}} pada {{callOff}}: lebih awal {{count}} hari',
  'co.asn.warn.material':
    'Material {{material}} bukan material call-off {{expected}} ({{callOff}})',
  'co.asn.warn.unlinked':
    'Baris PO ini memiliki call-off terbuka ({{callOffs}}) untuk {{material}}; tautkan?',
  'co.asn.warn.hint':
    'Ini peringatan. Anda dapat kembali dan mengubah ASN, atau mengirimnya apa adanya.',
  'co.asn.warn.recorded': 'Peringatan yang ditampilkan saat dikirim',
  'co.asn.mismatch': 'Tidak sesuai',
  'co.tab.toAct': 'Perlu tindakan',
  'co.tab.chase': 'ASN belum ada',
  'co.tab.all': 'Semua call-off',
  'co.tab.runOut': 'PO induk yang akan habis',
  // AIB-3 (BL-351) — tindak lanjut ASN yang hilang.
  'co.chase.note':
    'Call-off yang dikirim tanpa ASN muncul di sini pada hari kerja berikutnya setelah dikirim, satu kali. Tindak lanjut berhenti saat ASN pemasok menutup call-off atau barangnya sudah diterima; perencana juga dapat menutupnya dengan alasan. Pengingat 7 hari sebelum tanggal kebutuhan (CR-09) tetap berjalan terpisah, dan tidak ada email yang dikirim dari sini: email menunggu layanan notifikasi.',
  'co.chase.empty': 'Tidak ada call-off yang menunggu ASN.',
  'co.chase.col.callOff': 'Call-off',
  'co.chase.col.supplier': 'Pemasok',
  'co.chase.col.material': 'Material',
  'co.chase.col.quantity': 'Diminta',
  'co.chase.col.needDate': 'Tanggal kebutuhan',
  'co.chase.col.sent': 'Dikirim',
  'co.chase.col.since': 'Ditindaklanjuti sejak',
  'co.chase.col.asn': 'ASN diterima',
  'co.chase.col.action': 'Tindakan',
  'co.chase.asn.none': 'Belum ada ASN',
  'co.chase.asn.partial': '{{coverage}} dari {{obligation}} {{uom}} pada ASN',
  'co.chase.close': 'Tutup tindak lanjut',
  'co.chase.reason': 'Alasan',
  'co.chase.reasonPlaceholder':
    'Apa yang sudah dilakukan, misalnya “pemasok berjanji mengirim ASN besok”',
  'co.chase.confirm': 'Tutup',
  'co.chase.cancel': 'Batal',
  'co.chase.closed': 'Tindak lanjut ditutup',
  'co.chase.closedDesc':
    '{{callOff}} keluar dari daftar. ASN yang terlambat kini menjadi masalah pengiriman.',
  'co.chase.refused': 'Tindak lanjut tidak ditutup',
  'co.toAct.filter.any': 'Semua yang perlu tindakan',
  'co.toAct.empty':
    'Tidak ada yang perlu ditindaklanjuti saat ini. Setiap call-off ada di Semua call-off.',
  'co.highlight.missing': 'Call-off yang disebut tautan ini tidak ada di halaman ini.',
  // BL-462a (task 13A) — several deliveries, each with its own ASN.
  'co.deliveries.title': 'Pengiriman',
  'co.deliveries.line': 'Pengiriman {{n}}',
  'co.deliveryState.awaitingBatch': 'Menunggu data batch',
  'co.deliveryState.readyToShip': 'Siap dikirim',
  'co.deliveryState.draft': 'Draf ASN',
  'co.deliveryState.shipped': 'Dikirim',
  'co.deliveryState.shortfall': 'Dikirim kurang',
  'co.deliveryState.waitingRest': 'Menunggu sisanya',
  'co.deliveryState.closed': 'Sisa ditutup',
  'co.deliveryState.received': 'Diterima',
  'co.shortfall.title': 'Pengiriman kurang',
  'co.shortfall.open': '{{quantity}} {{uom}} masih terbuka pada pengiriman {{n}}.',
  'co.shortfall.wait': 'Tunggu sisanya',
  'co.shortfall.close': 'Tutup sisanya',
  'co.toast.shortfallWait': 'Menunggu sisanya — jumlah yang terbuka tetap terbuka untuk ASN baru.',
  'co.toast.shortfallClose': 'Sisa ditutup — jumlah yang terbuka kembali ke baris PO.',
  'co.markShipped.forDelivery': 'Tandai sudah dikirim — pengiriman {{n}}',
  'co.markShipped.delivery': 'Pengiriman',
  'co.markShipped.allShipped': 'Call-off ini sudah dikirim. Tidak perlu ASN lain.',
  'co.markShipped.waitsForPti':
    'Anda mengirim kurang dari yang disepakati. PTI memutuskan untuk menunggu sisanya atau menutupnya.',
  'co.markShipped.deliveryOption': 'Pengiriman {{n}} · {{quantity}} {{uom}} · {{date}}',
  'co.respond.addDelivery': 'Tambah pengiriman',
  'co.respond.removeDelivery': 'Hapus pengiriman',
  'co.respond.splitTotal':
    'Pengiriman harus berjumlah sama dengan kuantitas yang diminta ({{quantity}} {{uom}}).',
  'co.new.deliveries': 'Pengiriman',
  'co.new.addDelivery': 'Tambah pengiriman',
  'co.new.removeDelivery': 'Hapus',
  'co.new.deliveryDate': 'Tanggal pengiriman {{n}}',
  'co.new.deliveryQty': 'Jumlah pengiriman {{n}} ({{uom}})',
  'co.new.deliveryTotal': 'Total: {{quantity}} {{uom}}',
  'co.asn.delivery': 'Pengiriman',
  'co.asn.deliveryOption': 'Pengiriman {{n}} · {{quantity}} {{uom}} · {{date}}',
  // BL-463b (task 12B) — data batch antara konfirmasi dan ASN.
  'co.batch.title': 'Data batch',
  'co.batch.delivery': 'Pengiriman {{n}}',
  'co.batch.add': 'Tambah data batch',
  'co.batch.edit': 'Ubah data batch',
  'co.batch.save': 'Simpan data batch',
  'co.batch.cancel': 'Batal',
  'co.batch.addRow': 'Tambah batch',
  'co.batch.removeRow': 'Hapus batch',
  'co.batch.lineTitle': 'Baris {{n}} · {{material}} · {{quantity}} {{uom}}',
  'co.batch.batchField': 'Nomor batch untuk {{material}} (batch {{n}})',
  'co.batch.typedField': 'Nomor batch di luar daftar untuk {{material}} (batch {{n}})',
  'co.batch.mfgField': 'Tanggal produksi untuk {{material}} (batch {{n}})',
  'co.batch.expiryField': 'Tanggal kedaluwarsa untuk {{material}} (batch {{n}})',
  'co.batch.qtyField': 'Kuantitas untuk {{material}} (batch {{n}})',
  'co.batch.expiryHint': 'Wajib untuk material dengan masa simpan',
  'co.batch.missing': 'Kurang {{quantity}} {{uom}}',
  'co.batch.savedToast': 'Data batch disimpan untuk pengiriman {{n}}',
  'co.batch.made': 'Diproduksi {{date}}',
  'co.batch.expires': 'Kedaluwarsa {{date}}',
  'co.batch.noExpiry': 'Tanpa tanggal kedaluwarsa',
  'co.batch.locked': 'Data batch tidak dapat diubah lagi: ASN sudah dikirim.',
  'co.batch.refusal.BATCH_REQUIRED':
    'Baris {{line}} ({{material}}) membutuhkan setidaknya 1 batch.',
  'co.batch.refusal.BATCH_NUMBER_REQUIRED':
    'Baris {{line}} ({{material}}) membutuhkan nomor batch.',
  'co.batch.refusal.BATCH_MFG_REQUIRED':
    'Baris {{line}} ({{material}}) membutuhkan tanggal produksi.',
  'co.batch.refusal.BATCH_MFG_FUTURE':
    'Baris {{line}} ({{material}}) batch {{batch}} memiliki tanggal produksi setelah hari ini ({{today}}).',
  'co.batch.refusal.BATCH_EXPIRY_REQUIRED':
    'Baris {{line}} ({{material}}) membutuhkan tanggal kedaluwarsa untuk material dengan masa simpan.',
  'co.batch.refusal.BATCH_EXPIRY_INVALID':
    'Baris {{line}} ({{material}}) memiliki tanggal kedaluwarsa yang bukan tanggal.',
  'co.batch.refusal.BATCH_QTY_REQUIRED':
    'Baris {{line}} ({{material}}) membutuhkan kuantitas di atas nol.',
  'co.batch.refusal.BATCH_OVER_LINE':
    'Baris {{line}} ({{material}}) pada pengiriman {{n}} memiliki batch berjumlah {{sum}}, di atas {{cap}} yang masih perlu dikirim.',
  'co.batch.refusal.BATCH_LINE_UNKNOWN': 'Batch {{batch}} tidak ada pada baris pengiriman {{n}}.',
  'co.markShipped.needsBatch':
    'Tambah data batch dulu untuk pengiriman {{n}} sebelum menandai sudah dikirim.',
  'co.markShipped.waitingBatch':
    'Tambah data batch untuk setiap pengiriman sebelum menandai sudah dikirim.'
};
