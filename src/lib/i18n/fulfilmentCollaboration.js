// Fulfilment collaboration i18n fragment. Namespace: fc.*
//
// REQUIREMENTS REQ-E07-04 (ASN), REQ-E07-06 (goods receipt confirmation) and
// REQ-E07-07 (invoice collaboration). Business language only (SC-04).

/** @type {Record<string, string>} */
export const fulfilmentCollaborationEn = {
  // ── ASN (REQ-E07-04) ──────────────────────────────────────────────────────
  'fc.asn.lines.title': 'Shipped lines',
  'fc.asn.lines.desc':
    'Enter what this shipment carries for each purchase order line. Open quantity is what is left after your other ASNs for this order.',
  'fc.asn.lines.empty': 'This purchase order has no open lines left to ship.',
  'fc.asn.col.material': 'Material',
  'fc.asn.col.batch': 'Batch number',
  // UCX-P3 (BL-364) — the one message names the material whose batch is missing.
  'fc.asn.batch.missingFor': 'Batch number for {{material}}',
  'fc.asn.col.expiry': 'Expiry date',
  'fc.asn.col.expiryShort': 'Expiry',
  // BL-462b (CLO-4 BR-04, task 13B) — the manufacturing date from the batch
  // data, a changed batch with its reason, and several batches per material.
  'fc.asn.col.mfg': 'Manufacturing date',
  'fc.asn.col.mfgShort': 'Made',
  'fc.asn.shippedFor': 'Shipped quantity for {{material}}',
  'fc.asn.shippedForN': 'Shipped quantity for {{material}}, batch {{n}}',
  'fc.asn.batchFor': 'Batch number for {{material}}',
  'fc.asn.batchForN': 'Batch number for {{material}}, batch {{n}}',
  'fc.asn.batch.typedForN': 'Batch number not in the list for {{material}}, batch {{n}}',
  'fc.asn.expiryFor': 'Expiry date for {{material}}',
  'fc.asn.expiryForN': 'Expiry date for {{material}}, batch {{n}}',
  'fc.asn.mfgFor': 'Manufacturing date for {{material}}',
  'fc.asn.mfgForN': 'Manufacturing date for {{material}}, batch {{n}}',
  'fc.asn.changeReasonFor': 'Reason for changing the batch of {{material}}',
  'fc.asn.changeReasonForN': 'Reason for changing the batch of {{material}}, batch {{n}}',
  'fc.asn.batch.changeReasonPlaceholder': 'Reason for changing the batch',
  'fc.asn.batch.changedFrom': 'Batch changed from {{old}} to {{next}}.',
  'fc.asn.batch.noStored': 'no earlier batch',
  'fc.asn.batch.madeOn': 'made {{date}}',
  'fc.asn.batch.expiresOn': 'expires {{date}}',
  'fc.asn.batch.dataRefreshed':
    'The batch data of this delivery changed since this draft was saved. The lines are filled from the latest batch data.',
  'fc.asn.batchChanges.title': 'Batch changes',
  'fc.asn.batchChanges.entry': '{{material}}: {{old}} → {{next}} — {{reason}}',
  'fc.asn.qty.invalid': 'Enter a quantity greater than zero.',
  'fc.asn.qty.ambiguous':
    'This can be read two ways — "1.500" means one thousand five hundred in Indonesian and one-point-five in English. Type it without separators: 1500.',
  'fc.asn.expiry.invalid': 'Enter a real expiry date, or leave it empty.',
  // BL-140 (owner ruling 2026-11-20) — a value-limit line (BL-49) ships only
  // against the released call-off (CR-04).
  'fc.asn.valueLimit.open': 'Value limit {{value}}',
  'fc.asn.valueLimit.callOffRequired':
    'This line commits a value, not a quantity. Raise the ASN against a released call-off.',
  'fc.asn.valueLimit.overCallOff': 'Above the quantity this call-off released.',
  'fc.asn.valueLimit.overValue': 'Above the value this line has left.',
  'fc.asn.valueLimit.poHint':
    'This order holds a value-limit line. Ship it against a released call-off.',
  'fc.asn.overOpen.one': 'The shipped quantity is above the open quantity on 1 line. Tell PTI why.',
  'fc.asn.overOpen.other':
    'The shipped quantity is above the open quantity on {{count}} lines. Tell PTI why.',
  'fc.asn.overOpen.reason': 'Reason for shipping more than the open quantity',
  'fc.asn.trackingOrVehicle': 'Tracking or vehicle number',
  'fc.asn.shipDate': 'Ship date',
  // AIB-1 BR-03 / BR-04 (BL-348) — the ZWME021 inbound-upload identity.
  // BL-474 — the hub assigns the sequence at submit; the form shows this notice.
  'fc.asn.sequence': 'Sequence',
  'fc.asn.sequence.assigned': 'Assigned when you submit',
  'fc.asn.externalId': 'Surat Jalan (External ID)',
  'fc.asn.externalId.hint':
    'The number printed on your delivery note (Surat Jalan) for this shipment.',
  'fc.asn.sequence.missing': '{{fields}} required before you can continue.',
  'fc.asn.sequence.error.po': 'This line names PO {{value}} but the sequence names {{expected}}.',
  'fc.asn.sequence.error.deliveryDate':
    'This line delivers {{value}} but the sequence delivers {{expected}}.',
  'fc.asn.sequence.error.externalId':
    'This line carries External ID {{value}} but the sequence carries {{expected}}.',
  // AIB-2 BR-02 / BR-05 (BL-350) — the Expeditor's acknowledgment.
  'inbound.ack.label': 'Inbound acknowledgment',
  'inbound.ack.by': 'Acknowledged by {{name}} at {{at}}',
  'inbound.ack.none': 'Not acknowledged yet',
  'fc.asn.packingList': 'Packing list (optional)',
  'fc.asn.select.open': 'Open quantity',
  'fc.asn.submit.required':
    'Ship date, expected arrival, Surat Jalan (External ID), and a batch number and shipped quantity for every line are required. Expiry is required for materials with a shelf-life check.',
  'fc.asn.detail.shipDate': 'Ship date',
  'fc.asn.detail.packingList': 'Packing list',
  'fc.asn.detail.overShipReason': 'Reason for shipping above the open quantity',
  'fc.asn.detail.cancelReason': 'Cancellation reason',
  'fc.asn.detail.cancelledAt': 'Cancelled at',
  'fc.asn.detail.none': 'Not given',
  'fc.asn.cancel.action': 'Cancel ASN',
  'fc.asn.cancel.title': 'Cancel {{asnNumber}}?',
  'fc.asn.cancel.body':
    'PTI stops expecting this shipment and its quantity becomes open again on the purchase order. This cannot be undone.',
  'fc.asn.cancel.keep': 'Keep ASN',
  'fc.asn.cancel.confirm': 'Yes, cancel this ASN',
  'fc.asn.cancel.success': '{{asnNumber}} cancelled',
  'fc.asn.cancel.failed': '{{asnNumber}} was not cancelled',
  'fc.asn.cancel.reason': 'Reason for cancelling',
  'fc.asn.cancel.reason.select': 'Choose a reason',
  'fc.asn.cancel.note': 'Note',
  'fc.asn.cancel.noteHint': 'Required when the reason is Other.',
  'fc.asn.cancel.noteRequired': 'Add a note for Other.',
  'fc.asn.cancel.tooLate':
    'Already in transit. Contact PTI. Any difference is recorded at goods receipt.',
  'fc.asn.cancel.editHint': 'To change a submitted ASN, cancel it and create a new one.',
  'fc.asn.cancelReason.transport': 'Transport problem',
  'fc.asn.cancelReason.quantity': 'Wrong quantity',
  'fc.asn.cancelReason.date': 'Wrong date',
  'fc.asn.cancelReason.quality': 'Quality problem',
  'fc.asn.cancelReason.document': 'Wrong document details',
  'fc.asn.cancelReason.other': 'Other (note required)',
  'fc.asn.cancelReasonName.other': 'Other',
  'fc.asn.kpi.cancelled': 'Cancelled',
  // MR-6 BR-01 to BR-04 — the batch from declared stock.
  'fc.asn.batch.choose': 'Choose a batch',
  'fc.asn.batch.option': '{{batch}} · {{available}} available · expires {{expiry}}',
  'fc.asn.batch.optionNoExpiry': '{{batch}} · {{available}} available',
  'fc.asn.batch.typeOther': 'Type a batch not in the list',
  'fc.asn.batch.typedFor': 'Batch number not in the list for {{material}}',
  'fc.asn.batch.notDeclaredNote': 'This batch is not in your declared stock',
  'fc.asn.batch.notDeclared': 'Not in declared stock',
  'fc.asn.batch.aboveAvailable':
    '{{material}}: ships {{qty}} from batch {{batch}}, above the {{available}} available in your declared stock.',
  'fc.asn.batch.aboveAvailableHint':
    'Your stock record may be out of date. You can still submit this ASN.',
  // MR-6 BR-05 to BR-09 — shelf life and the exception.
  'fc.asn.shelfLife.left': 'Expiry {{expiry}} · {{months}} months left at ETA',
  'fc.asn.shelfLife.short': 'Below the minimum of {{min}} months at ETA.',
  'fc.asn.shelfLife.expiryRequired': 'Expiry is required for this material.',
  // BL-326 — `fc.asn.expiry.invalid` is defined once, near the top of this
  // map; the merge removed this branch's duplicate.
  'fc.asn.shelfLife.request.title': 'Shelf-life exception needed',
  'fc.asn.shelfLife.request.body':
    'At least one line arrives with less than its minimum remaining shelf life, so this ASN cannot be submitted. You can ask Quality for an exception. If Quality approves, the goods are received into blocked stock.',
  'fc.asn.shelfLife.request.reason': 'Why should these goods come in?',
  'fc.asn.shelfLife.request.action': 'Request shelf-life exception',
  'fc.asn.shelfLife.request.success': '{{asnNumber}} sent to Quality for a shelf-life exception',
  'fc.asn.shelfLife.request.failed': '{{asnNumber}}: the exception request was not accepted',
  'fc.asn.shelfLife.detail.title': 'Shelf-life exception',
  'fc.asn.shelfLife.state.pending': 'Awaiting Quality decision',
  'fc.asn.shelfLife.state.approved': 'Approved',
  'fc.asn.shelfLife.state.rejected': 'Rejected',
  'fc.asn.shelfLife.event.requested': 'Requested for ETA {{eta}}',
  'fc.asn.shelfLife.event.etaChanged': 'ETA moved from {{from}} to {{to}}; Quality decides again',
  'fc.asn.shelfLife.event.approved': 'Approved by Quality',
  'fc.asn.shelfLife.event.rejected': 'Rejected by Quality',
  'fc.asn.shelfLife.event.reason': 'Reason: {{reason}}',
  'fc.asn.shelfLife.line':
    '{{material}} · batch {{batch}} · expiry {{expiry}} · minimum {{min}} months',
  'fc.asn.shelfLife.blocked': 'Shelf-life exception approved: receive to blocked stock',
  'fc.asn.shelfLife.changeEta.label': 'New expected arrival',
  'fc.asn.shelfLife.changeEta.hint':
    'A later arrival than the approved {{eta}} leaves less shelf life, so Quality must decide again.',
  'fc.asn.shelfLife.changeEta.action': 'Move ETA and ask again',
  'fc.asn.shelfLife.changeEta.success': '{{asnNumber}} is back with Quality for the new ETA',
  'fc.asn.shelfLife.changeEta.failed': '{{asnNumber}}: the ETA was not changed',
  'fc.asn.shelfLife.queue.title': 'ASN exceptions: shelf life',
  'fc.asn.shelfLife.queue.desc':
    'ASNs whose goods would arrive with less than the minimum remaining shelf life. Approved goods are received into blocked stock.',
  'fc.asn.shelfLife.queue.empty': 'No ASN is waiting for a shelf-life decision.',
  'fc.asn.shelfLife.col.asn': 'ASN',
  'fc.asn.shelfLife.col.material': 'Material',
  'fc.asn.shelfLife.col.batch': 'Batch',
  'fc.asn.shelfLife.col.expiry': 'Expiry',
  'fc.asn.shelfLife.col.eta': 'ETA',
  'fc.asn.shelfLife.col.reason': 'Supplier reason',
  'fc.asn.shelfLife.months': '{{months}} of {{min}} months',
  'fc.asn.shelfLife.approve': 'Approve',
  'fc.asn.shelfLife.reject': 'Reject',
  'fc.asn.shelfLife.rejectReason': 'Reason for rejecting {{asnNumber}}',
  'fc.asn.shelfLife.approved': '{{asnNumber}} approved: receive to blocked stock',
  'fc.asn.shelfLife.rejected': '{{asnNumber}} returned to the supplier as a draft',
  'fc.asn.shelfLife.decisionFailed': '{{asnNumber}}: the decision was not recorded',

  // ── Goods receipts, supplier side (REQ-E07-06) ────────────────────────────
  'fc.gr.title': 'Goods receipts',
  'fc.gr.subtitle':
    'What PTI received against your shipments, the quality inspection result, and any difference from what you shipped.',
  'fc.gr.asOf': 'As of',
  'fc.gr.banner.one': '1 receipt discrepancy needs your answer.',
  'fc.gr.filter.awaiting': 'Awaiting your answer',
  'fc.gr.search.placeholder': 'Search by GR, ASN, PO, material or trade name...',
  'fc.gr.banner.other': '{{count}} receipt discrepancies need your answer.',
  'fc.gr.empty.title': 'No goods receipts yet',
  'fc.gr.empty.subtitle': 'Receipts of your deliveries',
  'fc.gr.empty.message': 'Receipts appear here once PTI receives goods against your ASNs.',
  'fc.gr.col.receipt': 'Goods receipt',
  'fc.gr.col.asn': 'ASN',
  'fc.gr.col.po': 'Purchase order',
  'fc.gr.col.receivedOn': 'Receipt date',
  'fc.gr.col.rejected': 'Rejected',
  'fc.gr.col.action': 'Action',
  'fc.gr.qc.pending': 'Inspection pending',
  'fc.gr.disc.none': 'None',
  'fc.gr.disc.flagged': 'Discrepancy',
  'fc.gr.action.respond': 'Respond',
  'fc.gr.action.view': 'View',
  'fc.gr.panel.title': 'Goods receipt {{grNumber}}',
  'fc.gr.panel.lines': 'Shipped and received',
  'fc.gr.panel.shippedBasis':
    'Shipped quantity comes from your ASN, or from the quantity PTI expected when the ASN is not in the hub.',
  'fc.gr.panel.qc': 'Quality inspection',
  'fc.gr.panel.qcNote': 'The result and rejected quantity from PTI inspection.',
  'fc.gr.respond.title': 'Your answer',
  'fc.gr.respond.intro':
    'Acknowledge the difference, or dispute it and explain why. A comment is required either way.',
  'fc.gr.respond.comment': 'Comment',
  'fc.gr.respond.acknowledge': 'Acknowledge',
  'fc.gr.respond.dispute': 'Dispute',
  'fc.gr.respond.success.acknowledge': 'Discrepancy on {{grNumber}} acknowledged',
  'fc.gr.respond.success.dispute': 'Discrepancy on {{grNumber}} disputed. PTI will review it.',
  'fc.gr.respond.failed': 'Your answer on {{grNumber}} was not saved',
  'fc.gr.response.status': 'Status',
  'fc.gr.response.yourComment': 'Your comment',
  'fc.gr.response.answeredOn': 'Answered',
  'fc.gr.response.ptiComment': 'PTI resolution',
  'fc.gr.response.awaitingPti': 'PTI is reviewing your dispute.',
  'fc.gr.noDiscrepancy': 'Received within tolerance, nothing rejected. No answer is needed.',
  'fc.gr.col.qtyCheck': 'Quantity check (CR-25)',
  'fc.gr.tol.exact': 'Received as shipped.',
  'fc.gr.tol.overWithin':
    'Accepted: {{qty}} over what was shipped ({{pct}}), within the {{overPct}}% over-delivery tolerance.',
  'fc.gr.tol.overBeyond':
    "Flagged: {{qty}} over what was shipped ({{pct}}), more than the {{overPct}}% over-delivery tolerance. It is PTI's decision, not accepted by default.",
  'fc.gr.tol.over':
    "Flagged: {{qty}} over what was shipped. Any over-delivery, however small, is PTI's decision, not accepted by default.",
  'fc.gr.tol.shortWithin':
    'Closed: short {{qty}} ({{pct}}), within the {{shortPct}}% shortfall tolerance.',
  'fc.gr.tol.shortOver':
    'Kept open: short {{qty}} ({{pct}}), more than the {{shortPct}}% shortfall tolerance. The rest is still owed.',
  'fc.gr.tol.keptOpen': 'Receipt kept open',

  // ── Goods receipts, PTI side: disputes (REQ-E07-06) ───────────────────────
  'fc.grDispute.heading': 'Disputed receipt discrepancies',
  'fc.grDispute.subtitle':
    'Suppliers disagree with what was received or rejected. Review each one and resolve it with a comment.',
  'fc.grDispute.col.receipt': 'Goods receipt',
  'fc.grDispute.col.supplier': 'Supplier',
  'fc.grDispute.col.po': 'Purchase order',
  'fc.grDispute.col.comment': 'Supplier comment',
  'fc.grDispute.col.answered': 'Disputed on',
  'fc.grDispute.action': 'Resolve',
  'fc.grDispute.panel.title': 'Resolve dispute on {{grNumber}}',
  'fc.grDispute.panel.supplierSays': 'The supplier says',
  'fc.grDispute.outcome.label': 'Outcome',
  'fc.grDispute.outcome.choose': 'Choose the outcome…',
  'fc.grDispute.outcome.supplierRight': 'The supplier is right: correct the receipt',
  'fc.grDispute.outcome.receiptStands': 'The receipt stands',
  'fc.grDispute.outcome.recount': 'Agree a recount',
  'fc.grDispute.comment': 'Resolution comment for the supplier',
  'fc.grDispute.confirm': 'Resolve dispute',
  'fc.grDispute.cancel': 'Close',
  'fc.grDispute.success': 'Dispute on {{grNumber}} resolved',
  'fc.grDispute.failed': 'Dispute on {{grNumber}} was not resolved',

  // ── Invoices (REQ-E07-07) ─────────────────────────────────────────────────
  'fc.inv.match.title': 'Match result',
  'fc.inv.match.matched': 'Matched',
  'fc.inv.match.priceVariance': 'Exception: price variance',
  'fc.inv.match.qtyMismatch': 'Exception: quantity mismatch',
  'fc.inv.match.pending': 'Not checked yet',
  'fc.inv.match.pendingGr': 'Waiting for the goods receipt',
  'fc.inv.match.explain.matched':
    'Every line is billed within its price tolerance — no line with a contract price is more than {{contractPct}}% off it, and no other line is more than {{pct}}% or {{cap}} off invoiced quantity × PO unit price — and nothing was rejected on the receipts.',
  'fc.inv.match.explain.priceVariance':
    'At least one line is outside its price tolerance: a line with a contract price allows up to {{contractPct}}%, and any other line allows up to {{pct}}% and {{cap}}. The line and the reason are shown below. Finance will review it.',
  'fc.inv.match.explain.qtyMismatch':
    'Quantity was rejected at PTI inspection on a receipt this invoice uses. Finance will review it.',
  'fc.inv.match.explain.pending': 'The check runs when the invoice is submitted.',
  'fc.inv.overdue.one': 'Overdue by 1 day',
  'fc.inv.overdue.other': 'Overdue by {{count}} days',
  'fc.inv.due': 'Due {{date}}',
  'fc.inv.new.intro':
    'Choose the purchase order, then the received goods receipts you are invoicing. Lines are filled in from the receipts; lower a quantity if you are invoicing less.',
  'fc.inv.new.receipts': 'Received goods receipts',
  'fc.inv.new.noReceipts': 'No received goods receipts are left to invoice on this purchase order.',
  'fc.inv.new.receiptOption': '{{grNumber}}, received {{date}}',
  'fc.inv.new.lines': 'Invoice lines',
  'fc.inv.new.col.receipt': 'Receipt',
  'fc.inv.new.col.material': 'Material',
  'fc.inv.new.quantityFor': 'Invoiced quantity for {{material}} on {{grNumber}}',
  'fc.inv.new.amountFor': 'Billed amount for {{material}} on {{grNumber}}',
  'fc.inv.new.col.amount': 'Billed amount (IDR)',
  'fc.inv.new.upTo': 'Up to {{qty}}',
  'fc.inv.new.overInvoiced': 'More than was received and not yet invoiced.',
  'fc.inv.new.qtyInvalid': 'Enter a quantity greater than zero.',
  'fc.inv.new.qtyAmbiguous':
    'This can be read two ways — "1.500" means one thousand five hundred in Indonesian and one-point-five in English. Type it without separators: 1500.',
  'fc.inv.new.invoiceNumber': 'Invoice number',
  'fc.inv.new.duplicate': 'You already used this invoice number on another invoice.',
  'fc.inv.new.invoiceDate': 'Invoice date',
  'fc.inv.new.taxInvoice': 'Tax invoice (e-Faktur)',
  'fc.inv.new.chooseFile': 'Choose file',
  'fc.inv.new.noFile': 'No file chosen',
  'fc.inv.new.expected': 'Expected value (quantity × PO unit price)',
  'fc.inv.new.tolerance':
    'A line priced by a contract is matched automatically within {{contractPct}}% of the expected value. Any other line is matched automatically when it is within {{pct}}% of the expected value and within {{cap}}.',
  'fc.inv.price.col.billed': 'Billed',
  'fc.inv.price.col.check': 'Price check (CR-12)',
  'fc.inv.price.rule.contract': 'Contract price {{contract}} · up to {{pct}}% difference',
  'fc.inv.price.rule.standard': 'No contract price · up to {{pct}}% and {{cap}}',
  'fc.inv.price.changedSince.nowPasses':
    'The match recorded a price variance when this invoice was checked. The tolerances have changed since, and under the values in force now its prices pass. The recorded result stands until the invoice is checked again.',
  'fc.inv.price.changedSince.nowHeld':
    'The match recorded this invoice as matched when it was checked. The tolerances have changed since, and under the values in force now a price would be held. The recorded result stands until the invoice is checked again.',
  'fc.inv.price.outcome.exact': 'Passes: billed exactly the expected value.',
  'fc.inv.price.outcome.withinTolerance':
    'Passes: {{diff}} ({{percent}}), within {{pct}}% and within {{cap}}.',
  'fc.inv.price.outcome.contractDiffers':
    'Held: {{diff}} against a contract price, which allows {{pct}}%.',
  'fc.inv.price.outcome.overPercent': 'Held: {{diff}} ({{percent}}), more than {{pct}}%.',
  'fc.inv.price.outcome.overCap':
    'Held: {{diff}} ({{percent}}) is within {{pct}}% but more than the {{cap}} cap.',
  'fc.inv.price.outcome.noBasis': 'Held: there is no purchase order value to compare this with.',
  'fc.inv.price.unsplit.title': 'Invoice total against its lines: {{diff}}',
  'fc.inv.price.unsplit.note':
    'This difference is not stated per line, so it is checked against the whole expected value under the strictest rule on this invoice.',
  'fc.inv.new.submit': 'Submit invoice',
  'fc.inv.submit.success': 'Invoice {{invoiceNumber}} submitted',
  'fc.inv.submit.result': 'Match result: {{result}}',
  'fc.inv.detail.lines': 'Invoiced lines',
  'fc.inv.detail.invoiceDate': 'Invoice date',
  'fc.inv.detail.taxInvoice': 'Tax invoice (e-Faktur)',
  'fc.inv.detail.noLines': 'This invoice was not created from goods receipts.',
  'fc.inv.detail.returned': 'Returned by Finance',
  'fc.inv.resubmit.action': 'Correct and resubmit',
  'fc.inv.resubmit.title': 'Correct invoice {{invoiceNumber}}',
  'fc.inv.resubmit.reason': 'Finance returned this invoice',
  'fc.inv.resubmit.confirm': 'Resubmit invoice',
  'fc.inv.resubmit.success': 'Invoice {{invoiceNumber}} resubmitted',
  'fc.inv.resubmit.failed': 'Invoice {{invoiceNumber}} was not resubmitted',
  'fc.inv.cancel': 'Cancel'
};

/** @type {Record<string, string>} */
export const fulfilmentCollaborationId = {
  // ── ASN (REQ-E07-04) ──────────────────────────────────────────────────────
  'fc.asn.lines.title': 'Baris yang dikirim',
  'fc.asn.lines.desc':
    'Isi apa yang dibawa pengiriman ini untuk setiap baris pesanan pembelian. Kuantitas terbuka adalah sisa setelah ASN lain Anda untuk pesanan ini.',
  'fc.asn.lines.empty':
    'Pesanan pembelian ini tidak punya baris terbuka yang tersisa untuk dikirim.',
  'fc.asn.col.material': 'Material',
  'fc.asn.col.batch': 'Nomor batch',
  // UCX-P3 (BL-364) — pesan tunggal menyebut material yang batch-nya kosong.
  'fc.asn.batch.missingFor': 'Nomor batch untuk {{material}}',
  'fc.asn.col.expiry': 'Tanggal kedaluwarsa',
  'fc.asn.col.expiryShort': 'Kedaluwarsa',
  // BL-462b — tanggal produksi dari data batch, batch yang diubah dengan
  // alasannya, dan beberapa batch untuk satu material.
  'fc.asn.col.mfg': 'Tanggal produksi',
  'fc.asn.col.mfgShort': 'Diproduksi',
  'fc.asn.shippedFor': 'Kuantitas dikirim untuk {{material}}',
  'fc.asn.shippedForN': 'Kuantitas dikirim untuk {{material}}, batch {{n}}',
  'fc.asn.batchFor': 'Nomor batch untuk {{material}}',
  'fc.asn.batchForN': 'Nomor batch untuk {{material}}, batch {{n}}',
  'fc.asn.batch.typedForN': 'Nomor batch tidak ada di daftar untuk {{material}}, batch {{n}}',
  'fc.asn.expiryFor': 'Tanggal kedaluwarsa untuk {{material}}',
  'fc.asn.expiryForN': 'Tanggal kedaluwarsa untuk {{material}}, batch {{n}}',
  'fc.asn.mfgFor': 'Tanggal produksi untuk {{material}}',
  'fc.asn.mfgForN': 'Tanggal produksi untuk {{material}}, batch {{n}}',
  'fc.asn.changeReasonFor': 'Alasan mengubah batch untuk {{material}}',
  'fc.asn.changeReasonForN': 'Alasan mengubah batch untuk {{material}}, batch {{n}}',
  'fc.asn.batch.changeReasonPlaceholder': 'Alasan mengubah batch',
  'fc.asn.batch.changedFrom': 'Batch diubah dari {{old}} menjadi {{next}}.',
  'fc.asn.batch.noStored': 'tidak ada batch sebelumnya',
  'fc.asn.batch.madeOn': 'diproduksi {{date}}',
  'fc.asn.batch.expiresOn': 'kedaluwarsa {{date}}',
  'fc.asn.batch.dataRefreshed':
    'Data batch pengiriman ini berubah sejak draf ini disimpan. Baris diisi dari data batch terbaru.',
  'fc.asn.batchChanges.title': 'Perubahan batch',
  'fc.asn.batchChanges.entry': '{{material}}: {{old}} → {{next}} — {{reason}}',
  'fc.asn.qty.invalid': 'Isi kuantitas lebih dari nol.',
  'fc.asn.qty.ambiguous':
    'Ini bisa dibaca dua cara — "1.500" berarti seribu lima ratus dalam bahasa Indonesia dan satu koma lima dalam bahasa Inggris. Ketik tanpa pemisah: 1500.',
  'fc.asn.expiry.invalid': 'Isi tanggal kedaluwarsa yang valid, atau kosongkan.',
  // BL-140 (owner ruling 2026-11-20) — a value-limit line (BL-49) ships only
  // against the released call-off (CR-04).
  'fc.asn.valueLimit.open': 'Batas nilai {{value}}',
  'fc.asn.valueLimit.callOffRequired':
    'Baris ini menetapkan nilai, bukan kuantitas. Buat ASN terhadap call-off yang sudah dirilis.',
  'fc.asn.valueLimit.overCallOff': 'Melebihi kuantitas yang dirilis call-off ini.',
  'fc.asn.valueLimit.overValue': 'Melebihi nilai yang tersisa pada baris ini.',
  'fc.asn.valueLimit.poHint':
    'Pesanan ini memiliki baris batas nilai. Kirim melalui call-off yang sudah dirilis.',
  'fc.asn.overOpen.one':
    'Kuantitas dikirim melebihi kuantitas terbuka pada 1 baris. Beri tahu PTI alasannya.',
  'fc.asn.overOpen.other':
    'Kuantitas dikirim melebihi kuantitas terbuka pada {{count}} baris. Beri tahu PTI alasannya.',
  'fc.asn.overOpen.reason': 'Alasan mengirim melebihi kuantitas terbuka',
  'fc.asn.trackingOrVehicle': 'Nomor resi atau nomor kendaraan',
  'fc.asn.shipDate': 'Tanggal kirim',
  'fc.asn.sequence': 'Sekuens',
  // BL-474 — nomor diberikan hub saat dikirim; formulir menampilkan pemberitahuan ini.
  'fc.asn.sequence.assigned': 'Ditetapkan saat Anda mengirim',
  'fc.asn.externalId': 'Surat Jalan (ID Eksternal)',
  'fc.asn.externalId.hint': 'Nomor yang tercetak pada surat jalan Anda untuk pengiriman ini.',
  'fc.asn.sequence.missing': '{{fields}} wajib diisi sebelum melanjutkan.',
  'fc.asn.sequence.error.po':
    'Baris ini menyebut PO {{value}} tetapi sekuens menyebut {{expected}}.',
  'fc.asn.sequence.error.deliveryDate':
    'Baris ini mengirim {{value}} tetapi sekuens mengirim {{expected}}.',
  'fc.asn.sequence.error.externalId':
    'Baris ini membawa ID Eksternal {{value}} tetapi sekuens membawa {{expected}}.',
  'inbound.ack.label': 'Konfirmasi inbound',
  'inbound.ack.by': 'Dikonfirmasi oleh {{name}} pada {{at}}',
  'inbound.ack.none': 'Belum dikonfirmasi',
  'fc.asn.packingList': 'Packing list (opsional)',
  'fc.asn.select.open': 'Kuantitas terbuka',
  'fc.asn.submit.required':
    'Tanggal kirim, perkiraan tiba, Surat Jalan (ID Eksternal), serta nomor batch dan kuantitas dikirim untuk setiap baris wajib diisi. Tanggal kedaluwarsa wajib untuk material dengan pemeriksaan umur simpan.',
  'fc.asn.detail.shipDate': 'Tanggal kirim',
  'fc.asn.detail.packingList': 'Packing list',
  'fc.asn.detail.overShipReason': 'Alasan mengirim melebihi kuantitas terbuka',
  'fc.asn.detail.cancelReason': 'Alasan pembatalan',
  'fc.asn.detail.cancelledAt': 'Dibatalkan pada',
  'fc.asn.detail.none': 'Tidak diisi',
  'fc.asn.cancel.action': 'Batalkan ASN',
  'fc.asn.cancel.title': 'Batalkan {{asnNumber}}?',
  'fc.asn.cancel.body':
    'PTI berhenti menunggu pengiriman ini dan kuantitasnya kembali terbuka di pesanan pembelian. Tindakan ini tidak bisa dibatalkan.',
  'fc.asn.cancel.keep': 'Pertahankan ASN',
  'fc.asn.cancel.confirm': 'Ya, batalkan ASN ini',
  'fc.asn.cancel.success': '{{asnNumber}} dibatalkan',
  'fc.asn.cancel.failed': '{{asnNumber}} tidak dibatalkan',
  'fc.asn.cancel.reason': 'Alasan pembatalan',
  'fc.asn.cancel.reason.select': 'Pilih alasan',
  'fc.asn.cancel.note': 'Catatan',
  'fc.asn.cancel.noteHint': 'Wajib bila alasannya Lainnya.',
  'fc.asn.cancel.noteRequired': 'Tambahkan catatan untuk Lainnya.',
  'fc.asn.cancel.tooLate':
    'Sudah dalam perjalanan. Hubungi PTI. Setiap selisih dicatat saat penerimaan barang.',
  'fc.asn.cancel.editHint': 'Untuk mengubah ASN yang sudah diajukan, batalkan lalu buat ASN baru.',
  'fc.asn.cancelReason.transport': 'Masalah transportasi',
  'fc.asn.cancelReason.quantity': 'Kuantitas salah',
  'fc.asn.cancelReason.date': 'Tanggal salah',
  'fc.asn.cancelReason.quality': 'Masalah mutu',
  'fc.asn.cancelReason.document': 'Detail dokumen salah',
  'fc.asn.cancelReason.other': 'Lainnya (catatan wajib)',
  'fc.asn.cancelReasonName.other': 'Lainnya',
  'fc.asn.kpi.cancelled': 'Dibatalkan',
  // MR-6 BR-01 sampai BR-04 — batch dari stok yang dilaporkan.
  'fc.asn.batch.choose': 'Pilih batch',
  'fc.asn.batch.option': '{{batch}} · {{available}} tersedia · kedaluwarsa {{expiry}}',
  'fc.asn.batch.optionNoExpiry': '{{batch}} · {{available}} tersedia',
  'fc.asn.batch.typeOther': 'Ketik batch yang tidak ada di daftar',
  'fc.asn.batch.typedFor': 'Nomor batch di luar daftar untuk {{material}}',
  'fc.asn.batch.notDeclaredNote': 'Batch ini tidak ada di stok yang Anda laporkan',
  'fc.asn.batch.notDeclared': 'Tidak ada di stok yang dilaporkan',
  'fc.asn.batch.aboveAvailable':
    '{{material}}: mengirim {{qty}} dari batch {{batch}}, melebihi {{available}} yang tersedia di stok yang Anda laporkan.',
  'fc.asn.batch.aboveAvailableHint':
    'Catatan stok Anda mungkin belum diperbarui. Anda tetap dapat mengirim ASN ini.',
  // MR-6 BR-05 sampai BR-09 — umur simpan dan pengecualian.
  'fc.asn.shelfLife.left': 'Kedaluwarsa {{expiry}} · sisa {{months}} bulan saat ETA',
  'fc.asn.shelfLife.short': 'Di bawah minimum {{min}} bulan saat ETA.',
  'fc.asn.shelfLife.expiryRequired': 'Tanggal kedaluwarsa wajib untuk material ini.',
  // BL-326 — `fc.asn.expiry.invalid` is defined once, near the top of this
  // map; the merge removed this branch's duplicate.
  'fc.asn.shelfLife.request.title': 'Perlu pengecualian umur simpan',
  'fc.asn.shelfLife.request.body':
    'Setidaknya satu baris tiba dengan sisa umur simpan di bawah minimumnya, sehingga ASN ini tidak dapat diajukan. Anda dapat meminta pengecualian kepada Mutu. Jika Mutu menyetujui, barang diterima ke stok terblokir.',
  'fc.asn.shelfLife.request.reason': 'Mengapa barang ini perlu tetap masuk?',
  'fc.asn.shelfLife.request.action': 'Minta pengecualian umur simpan',
  'fc.asn.shelfLife.request.success':
    '{{asnNumber}} dikirim ke Mutu untuk pengecualian umur simpan',
  'fc.asn.shelfLife.request.failed': '{{asnNumber}}: permintaan pengecualian tidak diterima',
  'fc.asn.shelfLife.detail.title': 'Pengecualian umur simpan',
  'fc.asn.shelfLife.state.pending': 'Menunggu keputusan Mutu',
  'fc.asn.shelfLife.state.approved': 'Disetujui',
  'fc.asn.shelfLife.state.rejected': 'Ditolak',
  'fc.asn.shelfLife.event.requested': 'Diminta untuk ETA {{eta}}',
  'fc.asn.shelfLife.event.etaChanged': 'ETA dipindah dari {{from}} ke {{to}}; Mutu memutuskan lagi',
  'fc.asn.shelfLife.event.approved': 'Disetujui oleh Mutu',
  'fc.asn.shelfLife.event.rejected': 'Ditolak oleh Mutu',
  'fc.asn.shelfLife.event.reason': 'Alasan: {{reason}}',
  'fc.asn.shelfLife.line':
    '{{material}} · batch {{batch}} · kedaluwarsa {{expiry}} · minimum {{min}} bulan',
  'fc.asn.shelfLife.blocked': 'Pengecualian umur simpan disetujui: terima ke stok terblokir',
  'fc.asn.shelfLife.changeEta.label': 'Perkiraan tiba baru',
  'fc.asn.shelfLife.changeEta.hint':
    'Kedatangan setelah {{eta}} yang disetujui menyisakan umur simpan lebih pendek, sehingga Mutu harus memutuskan lagi.',
  'fc.asn.shelfLife.changeEta.action': 'Pindahkan ETA dan minta lagi',
  'fc.asn.shelfLife.changeEta.success': '{{asnNumber}} kembali ke Mutu untuk ETA baru',
  'fc.asn.shelfLife.changeEta.failed': '{{asnNumber}}: ETA tidak diubah',
  'fc.asn.shelfLife.queue.title': 'Pengecualian ASN: umur simpan',
  'fc.asn.shelfLife.queue.desc':
    'ASN yang barangnya akan tiba dengan sisa umur simpan di bawah minimum. Barang yang disetujui diterima ke stok terblokir.',
  'fc.asn.shelfLife.queue.empty': 'Tidak ada ASN yang menunggu keputusan umur simpan.',
  'fc.asn.shelfLife.col.asn': 'ASN',
  'fc.asn.shelfLife.col.material': 'Material',
  'fc.asn.shelfLife.col.batch': 'Batch',
  'fc.asn.shelfLife.col.expiry': 'Kedaluwarsa',
  'fc.asn.shelfLife.col.eta': 'ETA',
  'fc.asn.shelfLife.col.reason': 'Alasan pemasok',
  'fc.asn.shelfLife.months': '{{months}} dari {{min}} bulan',
  'fc.asn.shelfLife.approve': 'Setujui',
  'fc.asn.shelfLife.reject': 'Tolak',
  'fc.asn.shelfLife.rejectReason': 'Alasan menolak {{asnNumber}}',
  'fc.asn.shelfLife.approved': '{{asnNumber}} disetujui: terima ke stok terblokir',
  'fc.asn.shelfLife.rejected': '{{asnNumber}} dikembalikan ke pemasok sebagai draf',
  'fc.asn.shelfLife.decisionFailed': '{{asnNumber}}: keputusan tidak tercatat',

  // ── Goods receipts, supplier side (REQ-E07-06) ────────────────────────────
  'fc.gr.title': 'Penerimaan barang',
  'fc.gr.subtitle':
    'Apa yang diterima PTI dari pengiriman Anda, hasil pemeriksaan mutu, dan selisih dari yang Anda kirim.',
  'fc.gr.asOf': 'Per',
  'fc.gr.banner.one': '1 selisih penerimaan menunggu jawaban Anda.',
  'fc.gr.filter.awaiting': 'Menunggu jawaban Anda',
  'fc.gr.search.placeholder': 'Cari berdasarkan GR, ASN, PO, material, atau nama dagang...',
  'fc.gr.banner.other': '{{count}} selisih penerimaan menunggu jawaban Anda.',
  'fc.gr.empty.title': 'Belum ada penerimaan barang',
  'fc.gr.empty.subtitle': 'Penerimaan atas pengiriman Anda',
  'fc.gr.empty.message': 'Penerimaan muncul di sini setelah PTI menerima barang atas ASN Anda.',
  'fc.gr.col.receipt': 'Penerimaan barang',
  'fc.gr.col.asn': 'ASN',
  'fc.gr.col.po': 'Pesanan pembelian',
  'fc.gr.col.receivedOn': 'Tanggal terima',
  'fc.gr.col.rejected': 'Ditolak',
  'fc.gr.col.action': 'Tindakan',
  'fc.gr.qc.pending': 'Menunggu pemeriksaan',
  'fc.gr.disc.none': 'Tidak ada',
  'fc.gr.disc.flagged': 'Ada selisih',
  'fc.gr.action.respond': 'Tanggapi',
  'fc.gr.action.view': 'Lihat',
  'fc.gr.panel.title': 'Penerimaan barang {{grNumber}}',
  'fc.gr.panel.lines': 'Dikirim dan diterima',
  'fc.gr.panel.shippedBasis':
    'Kuantitas dikirim diambil dari ASN Anda, atau dari kuantitas yang diharapkan PTI bila ASN tidak ada di hub.',
  'fc.gr.panel.qc': 'Pemeriksaan mutu',
  'fc.gr.panel.qcNote': 'Hasil dan kuantitas ditolak dari pemeriksaan PTI.',
  'fc.gr.respond.title': 'Jawaban Anda',
  'fc.gr.respond.intro':
    'Akui selisihnya, atau sanggah dan jelaskan alasannya. Komentar wajib diisi untuk keduanya.',
  'fc.gr.respond.comment': 'Komentar',
  'fc.gr.respond.acknowledge': 'Akui',
  'fc.gr.respond.dispute': 'Sanggah',
  'fc.gr.respond.success.acknowledge': 'Selisih pada {{grNumber}} diakui',
  'fc.gr.respond.success.dispute': 'Selisih pada {{grNumber}} disanggah. PTI akan meninjaunya.',
  'fc.gr.respond.failed': 'Jawaban Anda pada {{grNumber}} tidak tersimpan',
  'fc.gr.response.status': 'Status',
  'fc.gr.response.yourComment': 'Komentar Anda',
  'fc.gr.response.answeredOn': 'Dijawab',
  'fc.gr.response.ptiComment': 'Penyelesaian PTI',
  'fc.gr.response.awaitingPti': 'PTI sedang meninjau sanggahan Anda.',
  'fc.gr.noDiscrepancy': 'Diterima dalam toleransi, tidak ada yang ditolak. Tidak perlu jawaban.',
  'fc.gr.col.qtyCheck': 'Pemeriksaan kuantitas (CR-25)',
  'fc.gr.tol.exact': 'Diterima sesuai yang dikirim.',
  'fc.gr.tol.overWithin':
    'Diterima: {{qty}} melebihi yang dikirim ({{pct}}), dalam toleransi kelebihan kiriman {{overPct}}%.',
  'fc.gr.tol.overBeyond':
    'Ditandai: {{qty}} melebihi yang dikirim ({{pct}}), lebih dari toleransi kelebihan kiriman {{overPct}}%. Ini keputusan PTI, tidak diterima otomatis.',
  'fc.gr.tol.over':
    'Ditandai: {{qty}} melebihi yang dikirim. Setiap kelebihan kiriman, sekecil apa pun, adalah keputusan PTI, tidak diterima otomatis.',
  'fc.gr.tol.shortWithin':
    'Ditutup: kurang {{qty}} ({{pct}}), dalam toleransi kekurangan {{shortPct}}%.',
  'fc.gr.tol.shortOver':
    'Tetap terbuka: kurang {{qty}} ({{pct}}), melebihi toleransi kekurangan {{shortPct}}%. Sisanya masih terutang.',
  'fc.gr.tol.keptOpen': 'Penerimaan tetap terbuka',

  // ── Goods receipts, PTI side: disputes (REQ-E07-06) ───────────────────────
  'fc.grDispute.heading': 'Selisih penerimaan yang disanggah',
  'fc.grDispute.subtitle':
    'Pemasok tidak setuju dengan jumlah yang diterima atau ditolak. Tinjau satu per satu dan selesaikan dengan komentar.',
  'fc.grDispute.col.receipt': 'Penerimaan barang',
  'fc.grDispute.col.supplier': 'Pemasok',
  'fc.grDispute.col.po': 'Pesanan pembelian',
  'fc.grDispute.col.comment': 'Komentar pemasok',
  'fc.grDispute.col.answered': 'Disanggah pada',
  'fc.grDispute.action': 'Selesaikan',
  'fc.grDispute.panel.title': 'Selesaikan sanggahan pada {{grNumber}}',
  'fc.grDispute.panel.supplierSays': 'Kata pemasok',
  'fc.grDispute.outcome.label': 'Hasil',
  'fc.grDispute.outcome.choose': 'Pilih hasilnya…',
  'fc.grDispute.outcome.supplierRight': 'Pemasok benar: perbaiki penerimaan',
  'fc.grDispute.outcome.receiptStands': 'Penerimaan tetap berlaku',
  'fc.grDispute.outcome.recount': 'Sepakati penghitungan ulang',
  'fc.grDispute.comment': 'Komentar penyelesaian untuk pemasok',
  'fc.grDispute.confirm': 'Selesaikan sanggahan',
  'fc.grDispute.cancel': 'Tutup',
  'fc.grDispute.success': 'Sanggahan pada {{grNumber}} diselesaikan',
  'fc.grDispute.failed': 'Sanggahan pada {{grNumber}} tidak diselesaikan',

  // ── Invoices (REQ-E07-07) ─────────────────────────────────────────────────
  'fc.inv.match.title': 'Hasil pencocokan',
  'fc.inv.match.matched': 'Cocok',
  'fc.inv.match.priceVariance': 'Pengecualian: selisih harga',
  'fc.inv.match.qtyMismatch': 'Pengecualian: selisih kuantitas',
  'fc.inv.match.pending': 'Belum diperiksa',
  'fc.inv.match.pendingGr': 'Menunggu penerimaan barang',
  'fc.inv.match.explain.matched':
    'Setiap baris ditagih dalam batas toleransi harganya — tidak ada baris berharga kontrak yang selisihnya lebih dari {{contractPct}}%, dan baris lain tidak lebih dari {{pct}}% maupun {{cap}} dari kuantitas ditagih × harga satuan PO — dan tidak ada yang ditolak pada penerimaan.',
  'fc.inv.match.explain.priceVariance':
    'Setidaknya satu baris di luar toleransi harganya: baris berharga kontrak mengizinkan sampai {{contractPct}}%, baris lain mengizinkan sampai {{pct}}% dan {{cap}}. Baris dan alasannya ditampilkan di bawah. Finance akan meninjaunya.',
  'fc.inv.match.explain.qtyMismatch':
    'Ada kuantitas yang ditolak saat pemeriksaan PTI pada penerimaan yang dipakai faktur ini. Finance akan meninjaunya.',
  'fc.inv.match.explain.pending': 'Pemeriksaan berjalan saat faktur diajukan.',
  'fc.inv.overdue.one': 'Lewat jatuh tempo 1 hari',
  'fc.inv.overdue.other': 'Lewat jatuh tempo {{count}} hari',
  'fc.inv.due': 'Jatuh tempo {{date}}',
  'fc.inv.new.intro':
    'Pilih pesanan pembelian, lalu penerimaan barang yang Anda tagihkan. Baris diisi dari penerimaan; turunkan kuantitas bila Anda menagih lebih sedikit.',
  'fc.inv.new.receipts': 'Penerimaan barang yang sudah diterima',
  'fc.inv.new.noReceipts':
    'Tidak ada penerimaan barang tersisa untuk ditagih pada pesanan pembelian ini.',
  'fc.inv.new.receiptOption': '{{grNumber}}, diterima {{date}}',
  'fc.inv.new.lines': 'Baris faktur',
  'fc.inv.new.col.receipt': 'Penerimaan',
  'fc.inv.new.col.material': 'Material',
  'fc.inv.new.quantityFor': 'Kuantitas ditagih untuk {{material}} pada {{grNumber}}',
  'fc.inv.new.amountFor': 'Jumlah ditagih untuk {{material}} pada {{grNumber}}',
  'fc.inv.new.col.amount': 'Jumlah ditagih (IDR)',
  'fc.inv.new.upTo': 'Maksimal {{qty}}',
  'fc.inv.new.overInvoiced': 'Melebihi jumlah yang diterima dan belum ditagih.',
  'fc.inv.new.qtyInvalid': 'Isi kuantitas lebih dari nol.',
  'fc.inv.new.qtyAmbiguous':
    'Ini bisa dibaca dua cara — "1.500" berarti seribu lima ratus dalam bahasa Indonesia dan satu koma lima dalam bahasa Inggris. Ketik tanpa pemisah: 1500.',
  'fc.inv.new.invoiceNumber': 'Nomor faktur',
  'fc.inv.new.duplicate': 'Nomor faktur ini sudah Anda pakai pada faktur lain.',
  'fc.inv.new.invoiceDate': 'Tanggal faktur',
  'fc.inv.new.taxInvoice': 'Faktur pajak (e-Faktur)',
  'fc.inv.new.chooseFile': 'Pilih file',
  'fc.inv.new.noFile': 'Belum ada file',
  'fc.inv.new.expected': 'Nilai yang diharapkan (kuantitas × harga satuan PO)',
  'fc.inv.new.tolerance':
    'Baris dengan harga kontrak otomatis dianggap cocok bila dalam {{contractPct}}% dari nilai yang diharapkan. Baris lain otomatis dianggap cocok bila dalam {{pct}}% dari nilai yang diharapkan dan dalam {{cap}}.',
  'fc.inv.price.col.billed': 'Ditagih',
  'fc.inv.price.col.check': 'Pemeriksaan harga (CR-12)',
  'fc.inv.price.rule.contract': 'Harga kontrak {{contract}} · selisih sampai {{pct}}%',
  'fc.inv.price.rule.standard': 'Tanpa harga kontrak · sampai {{pct}}% dan {{cap}}',
  'fc.inv.price.changedSince.nowPasses':
    'Pencocokan mencatat selisih harga saat faktur ini diperiksa. Toleransi telah berubah sejak itu, dan dengan nilai yang berlaku sekarang harganya lolos. Hasil yang tercatat tetap berlaku sampai faktur diperiksa ulang.',
  'fc.inv.price.changedSince.nowHeld':
    'Pencocokan mencatat faktur ini cocok saat diperiksa. Toleransi telah berubah sejak itu, dan dengan nilai yang berlaku sekarang sebuah harga akan ditahan. Hasil yang tercatat tetap berlaku sampai faktur diperiksa ulang.',
  'fc.inv.price.outcome.exact': 'Lolos: ditagih persis sesuai nilai yang diharapkan.',
  'fc.inv.price.outcome.withinTolerance':
    'Lolos: {{diff}} ({{percent}}), dalam {{pct}}% dan dalam {{cap}}.',
  'fc.inv.price.outcome.contractDiffers':
    'Ditahan: {{diff}} terhadap harga kontrak, yang mengizinkan {{pct}}%.',
  'fc.inv.price.outcome.overPercent': 'Ditahan: {{diff}} ({{percent}}), lebih dari {{pct}}%.',
  'fc.inv.price.outcome.overCap':
    'Ditahan: {{diff}} ({{percent}}) masih dalam {{pct}}% tetapi melebihi batas {{cap}}.',
  'fc.inv.price.outcome.noBasis': 'Ditahan: tidak ada nilai pesanan pembelian sebagai pembanding.',
  'fc.inv.price.unsplit.title': 'Total faktur terhadap barisnya: {{diff}}',
  'fc.inv.price.unsplit.note':
    'Selisih ini tidak dinyatakan per baris, sehingga diperiksa terhadap seluruh nilai yang diharapkan dengan aturan paling ketat pada faktur ini.',
  'fc.inv.new.submit': 'Ajukan faktur',
  'fc.inv.submit.success': 'Faktur {{invoiceNumber}} diajukan',
  'fc.inv.submit.result': 'Hasil pencocokan: {{result}}',
  'fc.inv.detail.lines': 'Baris yang ditagih',
  'fc.inv.detail.invoiceDate': 'Tanggal faktur',
  'fc.inv.detail.taxInvoice': 'Faktur pajak (e-Faktur)',
  'fc.inv.detail.noLines': 'Faktur ini tidak dibuat dari penerimaan barang.',
  'fc.inv.detail.returned': 'Dikembalikan oleh Finance',
  'fc.inv.resubmit.action': 'Perbaiki dan ajukan ulang',
  'fc.inv.resubmit.title': 'Perbaiki faktur {{invoiceNumber}}',
  'fc.inv.resubmit.reason': 'Finance mengembalikan faktur ini',
  'fc.inv.resubmit.confirm': 'Ajukan ulang faktur',
  'fc.inv.resubmit.success': 'Faktur {{invoiceNumber}} diajukan ulang',
  'fc.inv.resubmit.failed': 'Faktur {{invoiceNumber}} tidak diajukan ulang',
  'fc.inv.cancel': 'Batal'
};
