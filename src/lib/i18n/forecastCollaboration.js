// Forecast collaboration i18n fragment. Namespace: fc.*
//
// REQUIREMENTS REQ-E06-01 (forecast publication), REQ-E06-02 (foresight /
// fixed-stock confirmation) and REQ-E06-03 (forecast-commit gap monitoring).
// Business language only (SC-04).

/** @type {Record<string, string>} */
export const forecastCollaborationEn = {
  'fc.asOf': 'As of',
  'fc.allMaterials': 'All materials',
  'fc.allSuppliers': 'All suppliers',
  'fc.version': 'Version {{version}}',
  'fc.previousVersion': 'previous: version {{version}},',
  'fc.publishedAt': 'Published',
  'fc.emergency': 'Emergency re-publication',
  'fc.changeNote': 'Demand moved by PTI:',
  'fc.was': 'was',
  'fc.days': '{{count}} days',
  'fc.period.week': 'Week of {{date}}',

  'fc.stream.packaging': 'Packaging',
  'fc.stream.rawMaterial': 'Raw material',
  'fc.cadence.packaging':
    'Published weekly: weekly periods for 17 weeks, then monthly up to month 12.',
  'fc.cadence.rawMaterial':
    'Published weekly: weekly periods for 17 weeks, then monthly up to month 12.',

  'fc.zone.firm': 'Zone Liability',
  'fc.zone.tradeOff': 'Zone Capacity',
  'fc.zone.forecast': 'Zone Capacity',

  'fc.state.awaiting': 'Awaiting commitment',
  'fc.state.awaitingAck': 'Awaiting acknowledgement',
  'fc.state.acknowledged': 'Acknowledged',
  'fc.state.accepted': 'Accepted',
  'fc.state.exception': 'Outside tolerance',
  'fc.state.acceptedByPlanner': 'Accepted by PTI',
  'fc.state.revisionRequested': 'Revision requested',
  'fc.deadline.dueSoon': 'Due soon',
  'fc.deadline.overdue': 'Overdue',
  // CR-26 · BL-48 — time left against the commitment deadline, and lateness.
  'fc.timing.left': '{{time}} left',
  'fc.timing.lateBy': 'Late by {{time}}',
  'fc.timing.submittedLate': 'Submitted late by {{time}}',
  'fc.timing.submittedOnTime': 'Submitted on time',
  // BL-244 (U-16) — the deadline a carried-forward commitment answered belongs to an earlier version.
  'fc.due.answeredVersion': '(version {{version}})',
  'fc.duration.daysHours': '{{days}} d {{hours}} h',
  'fc.duration.hours': '{{hours}} h',
  'fc.duration.underHour': 'under 1 h',
  'fc.col.dueRule':
    'Zone Liability: {{firm}}. Zone Capacity: {{other}}. Counted from publication on the hub working calendar.',
  'fc.pti.gaps.dueRuleNote': '{{due}}: {{rule}}',

  'fc.gap.colour.green': 'Green',
  'fc.gap.colour.amber': 'Amber',
  'fc.gap.colour.red': 'Red',
  'fc.gap.overCommit': 'Above forecast',
  'fc.gap.none': 'No commitment yet',
  'fc.gap.ackOnly': 'Acknowledgement only',

  'fc.reason.select': 'Choose a reason',
  'fc.reason.capacity': 'Capacity',
  'fc.reason.material': 'Material',
  'fc.reason.logistics': 'Logistics',
  'fc.reason.quality': 'Quality',
  'fc.reason.force-majeure': 'Force Majeure',
  'fc.reason.discontinued': 'Discontinued',
  'fc.reason.other': 'Other',
  'fc.reason.notePlaceholder': 'Say what the reason is',
  'fc.filter.reason.label': 'Reason',
  'fc.filter.reason.all': 'All reasons',
  'fc.filter.reason.chosen': '{{count}} chosen',
  'fc.filter.reason.none': 'No reason',
  'fc.filter.reason.option': '{{label}} ({{count}})',
  'fc.filter.reason.clear': 'Clear reasons',

  'fc.col.supplier': 'Supplier',
  'fc.col.material': 'Material',
  'fc.col.supplierMaterial': 'Supplier and material',
  'fc.col.period': 'Period',
  'fc.col.zone': 'Zone',
  'fc.col.forecastShort': 'Forecast',
  'fc.col.due': 'Commitment due',
  'fc.col.commitmentShort': 'Commitment',
  'fc.col.reason': 'Reason below forecast',
  'fc.col.status': 'Status',
  'fc.col.actions': 'Actions',
  'fc.col.details': 'Details',
  'fc.col.previous': 'Version {{version}}',
  'fc.col.current': 'Version {{version}}',
  'fc.col.change': 'Change',

  'fc.csv.materialCode': 'Material code',
  'fc.csv.material': 'Material',
  'fc.csv.period': 'Period',
  'fc.csv.periodStart': 'Period start',
  'fc.csv.zone': 'Zone',
  'fc.csv.forecastQty': 'Forecast quantity',
  'fc.csv.unit': 'Unit',
  'fc.csv.previousQty': 'Previous version quantity',
  'fc.csv.dueAt': 'Commitment due',

  'fc.toast.refused': 'Not saved',
  'fc.refusal.generic': 'This could not be saved. Check the figures and try again.',
  'fc.refusal.reasonRequired': 'A commitment below forecast needs a reason.',
  'fc.refusal.noteRequired': 'Force Majeure, Discontinued and Other need a note.',
  'fc.refusal.notQualified': 'That supplier does not supply this material.',
  'fc.refusal.noteRequiredPlanner': 'Add a note the supplier can read.',
  'fc.refusal.notCurrent': 'A newer forecast version exists. Reload the page.',
  'fc.refusal.aboveShortfall':
    'More than the shortfall. The commitment may have changed; reload the page.',

  // Supplier — Foresight commitments
  // IA P-11 — owner ruling 2026-10-21: the page title is the menu label.
  'fc.sup.title': 'Foresight commitments',
  'fc.sup.subtitle':
    'PTI’s forecast for your materials, what changed, and your commitment per period',
  'fc.sup.empty': 'PTI has not published a forecast for your materials yet.',
  'fc.sup.banner': 'Periods waiting for your commitment: {{count}}.',
  'fc.sup.bannerOverdue': 'Past the deadline: {{count}}.',
  'fc.sup.tab.forecast': 'Forecast',
  'fc.sup.tab.changes': 'Changes',
  'fc.sup.downloadForecast': 'Download forecast',
  'fc.sup.ackOnly': 'Zone Capacity: acknowledge that you have seen it. No commitment is needed.',
  'fc.sup.capacityLeft': 'Capacity left (confirmed capacity − liabilities and open commitments):',
  // PEX-2 (BL-265) — the commitments grid: periods as columns, row labels pinned left.
  'fc.sup.grid.label': '{{material}}: commitments per period',
  'fc.sup.grid.scrollHint':
    'Periods run left to right; scroll sideways for later weeks and months.',
  // PEX-3 (BL-266) — where the ordered quantity comes from (an explanation, not a figure).
  // BL-284 / !161-7 (owner, 2026-11-19) — the row is the gross LTP share, so the
  // note must not claim the row equals the hover's gap; the gap is context.
  'fc.sup.demandNote':
    'The row is the LTP (planned use) share to commit. The gap on the hover (LTP − PTI stock on hand) is shown for context.',
  // PEX-3 (BL-284) — the note's own terms per period, only on a material the
  // supplier's granted PTI-stock access covers (Q-W3, PEX-D24).
  'fc.sup.demandHover':
    'Ordered quantity for {{period}}: {{qty}} {{uom}}. LTP (planned use) {{ltp}} {{uom}} · PTI stock on hand {{soh}} {{uom}} · Gap (LTP − PTI stock on hand) {{gap}} {{uom}}.',
  'fc.sup.demandHoverNoAccess':
    'Ordered quantity for {{period}}: {{qty}} {{uom}}. LTP, PTI stock on hand and the gap are shown only for materials PTI has granted you stock access to.',
  'fc.sup.demandHoverName': 'Ordered quantity for {{period}}',
  // PEX-10 (BL-273) — the fulfilment window of a commitment.
  'fc.sup.row.fulfilBy': 'Fulfil by',
  'fc.sup.fulfilBy': 'Fulfil by {{date}} (lead time {{days}} days)',
  'fc.sup.fulfilPending': 'Lead time {{days}} days; the date is set when you submit',
  'fc.sup.fulfilNoLeadTime': 'No lead time on record',
  'fc.sup.acknowledge': 'Acknowledge',
  'fc.sup.acknowledgeFor': 'Acknowledge {{period}}',
  'fc.sup.saveDraft': 'Save draft',
  'fc.sup.draftSaved': 'Draft saved (not visible to PTI)',
  'fc.sup.qtyFor': 'Commitment quantity for {{period}}',
  'fc.sup.upsideFor': 'Additional capacity for {{period}}',
  'fc.sup.reasonFor': 'Reason below forecast for {{period}}',
  'fc.sup.noteFor': 'Note for {{period}}',
  'fc.sup.draftFor': 'Save draft for {{period}}',
  'fc.sup.refusal.qtyRequired': 'Enter a quantity (for example 1500).',
  'fc.sup.refusal.upsideInvalid': 'The additional capacity is not a number.',
  'fc.sup.refusal.reasonRequired': 'Below forecast: choose a reason.',
  'fc.sup.refusal.noteRequired': 'Force Majeure, Discontinued and Other need a note.',
  'fc.sup.toast.submitted': 'Commitment submitted',
  'fc.sup.toast.drafted': 'Draft saved',
  'fc.sup.toast.acknowledged': 'Period acknowledged',
  // BL-133 (ENG-D18, ENG-D19) — capacity before the LTP, one Submit all per period.
  'fc.refusal.capacityNotConfirmed':
    'Confirm your capacity for this week first, then submit the LTP.',
  'fc.refusal.aboveBeNeedsReason':
    'The LTP is above your capacity plus additional capacity (BE) this week. Choose a reason.',
  'fc.sup.week.title': 'Submit by period',
  'fc.sup.week.help':
    'Confirm your capacity first. Each period is submitted at once, every material together. A period whose LTP is above BE (capacity + additional capacity) needs a reason.',
  'fc.sup.week.col.period': 'Period',
  'fc.sup.week.col.lines': 'To submit',
  'fc.sup.week.col.reason': 'Reason',
  'fc.sup.week.lines': 'Materials: {{count}}',
  'fc.sup.week.nothing': 'Nothing to submit',
  'fc.sup.week.outsideHorizon': 'Beyond the capacity horizon',
  'fc.sup.week.confirmCapacity': 'Confirm capacity',
  'fc.sup.week.reasonFor': 'Reason for {{period}}: LTP above capacity plus additional capacity',
  'fc.sup.week.noteFor': 'Note for {{period}}',
  'fc.sup.week.submitAll': 'Submit all',
  'fc.sup.week.submitAllFor': 'Submit all for {{period}}',
  // BL-240 (U-02) — the confirmation summary before Submit all.
  'fc.sup.week.confirm.title': 'Submit {{period}} to PTI?',
  'fc.sup.week.confirm.body':
    'PTI sees these commitments as soon as you submit. Materials: {{count}}.',
  'fc.sup.week.confirm.prefilled': 'Pre-filled with the forecast, not changed',
  'fc.sup.week.confirm.prefilledNote':
    'A pre-filled quantity is PTI’s forecast, not a figure you typed. Change it on the material row if you cannot supply it.',
  'fc.sup.week.confirm.cancel': 'Cancel',
  // UCX-P8 (BL-369, UCX-D24) — the wait names the owner and the act.
  'fc.sup.week.refusal.capacityNotConfirmed':
    'Awaiting Supplier Fulfilment: capacity for {{group}}',
  'fc.sup.week.refusal.aboveBeNeedsReason': 'Above BE: choose a reason.',
  'fc.sup.week.refusal.aboveBeNoteRequired': 'Force Majeure, Discontinued and Other need a note.',
  'fc.sup.week.refusal.row': 'Fix the rows of this period first.',
  'fc.sup.week.toast.submitted': 'Commitments submitted: {{count}}',
  'fc.sup.week.toast.partial': 'Submitted {{done}} of {{total}}. {{reason}}',
  'fc.changes.firstVersion': 'This is the first version, so there is nothing to compare.',
  'fc.changes.none': 'No period changed against the previous version.',
  'fc.changes.new': 'New period',
  'fc.log.revision': 'PTI asked for a revision',
  'fc.log.resolved': 'PTI closed the request',

  'fc.upload.template': 'Download commitment template',
  'fc.upload.choose': 'Upload commitments',
  'fc.upload.checking': 'Checking the file row by row…',
  'fc.upload.saved': 'Periods saved: {{count}}',
  'fc.upload.col.row': 'Row',
  'fc.upload.col.reason': 'Why it was not saved',
  'fc.upload.error.unreadable': 'This file could not be read. Use the CSV or Excel template.',
  'fc.upload.error.empty': 'The file has no rows.',
  'fc.upload.reason.missingField': 'A required value is missing.',
  'fc.upload.reason.notInForecast': 'This material and period are not in your current forecast.',
  'fc.upload.reason.duplicateRow': 'This material and period appear more than once.',
  'fc.upload.reason.notANumber': 'A quantity is not a number.',
  'fc.upload.reason.ambiguousNumber':
    'A quantity reads differently in Indonesian and English format (for example 1.500). Write it without separators.',
  'fc.upload.reason.unitMismatch': 'The unit does not match the material.',
  'fc.upload.reason.reasonRequired':
    'Below forecast: a reason (capacity, material, logistics, quality or other) is needed.',
  'fc.upload.reason.noteRequired':
    'The reasons "force-majeure", "discontinued" and "other" need a note.',

  // PTI — Forecasts
  'fc.pti.versions.subtitle':
    'Published forecast versions for packaging and raw material, and which suppliers have opened them',
  'fc.pti.versions.banner': 'Suppliers that have not opened version {{version}}: {{count}}',
  'fc.pti.versions.col.version': 'Version',
  'fc.pti.versions.col.published': 'Published',
  'fc.pti.versions.col.kind': 'Type',
  'fc.pti.versions.col.suppliers': 'Suppliers',
  'fc.pti.versions.current': 'Current',
  'fc.pti.versions.kind.scheduled': 'On the cadence',
  'fc.pti.versions.kind.moved': 'Demand moved between suppliers',
  'fc.pti.versions.viewed': 'Viewed',
  'fc.pti.versions.notViewed': 'Not viewed',
  'fc.pti.versions.changed': 'Periods changed: {{count}}',
  'fc.pti.versions.empty': 'No version published for this stream.',

  // PTI — Foresight commitments
  'fc.pti.gaps.subtitle':
    'Supplier commitments against the forecast, exceptions to act on, and coverage',
  'fc.pti.gaps.banner':
    'Commitments outside tolerance: {{exceptions}}. Commitments missing past the deadline: {{missing}}.',
  'fc.pti.gaps.followUp': 'Supplier follow-up list',
  'fc.pti.gaps.exceptions': 'Exceptions ({{count}})',
  'fc.pti.gaps.exceptionsHint':
    'Overdue first, then Zone Liability periods, then the lowest days of supply. Commitments within tolerance need no action.',
  'fc.pti.gaps.noExceptions': 'No exceptions. Every commitment is within tolerance or not yet due.',
  'fc.pti.gaps.accept': 'Accept',
  'fc.pti.gaps.revise': 'Request revision',
  'fc.pti.gaps.reassign': 'Move demand',
  'fc.pti.gaps.acceptFor': 'Accept {{what}}',
  'fc.pti.gaps.reviseFor': 'Request revision for {{what}}',
  'fc.pti.gaps.reassignFor': 'Move demand for {{what}}',
  'fc.pti.gaps.detailsShow': 'Show zone for {{what}}',
  'fc.pti.gaps.detailsHide': 'Hide zone for {{what}}',
  'fc.pti.gaps.grid': 'Commitment against forecast',
  'fc.pti.gaps.gridHint':
    'Each cell reads commitment / forecast. Green: {{green}}% or more. Amber: {{amber}}% to below {{green}}%. Red: below {{amber}}%.',
  // PEX-3 BR-02 (BL-284) — the week's hover: LTP, PTI stock on hand and the gap.
  'fc.pti.cellHover':
    'LTP (planned use) {{ltp}} {{uom}} · PTI stock on hand {{soh}} {{uom}} · Gap (LTP − PTI stock on hand) {{gap}} {{uom}}.',
  'fc.pti.cellHoverName': 'LTP, PTI stock on hand and gap for {{period}}',
  'fc.pti.gaps.cumulative': 'Cumulative commitment against forecast',
  'fc.pti.gaps.cumulativeHint':
    'Zone Liability periods, over the horizon, all suppliers of the material. Zone Capacity periods need only an acknowledgement.',
  'fc.pti.gaps.cumulativeSummary': 'Committed {{commit}} of {{forecast}} ({{pct}}) by {{period}}',
  'fc.pti.gaps.cumulativeNone': 'No Zone Liability periods.',
  'fc.pti.gaps.cumForecast': 'Cumulative forecast',
  'fc.pti.gaps.cumCommitment': 'Cumulative commitment',
  'fc.pti.gaps.coverage': 'Supplier coverage per material',
  'fc.pti.gaps.coverageDetails': 'Coverage',
  'fc.pti.gaps.coverageDetailsHint':
    'Commitment against forecast per week, and cumulative commitment per material.',
  'fc.pti.gaps.estimate': 'Estimate',
  'fc.pti.gaps.coverageHint':
    'Supplier stock plus incoming, divided by Zone Liability demand. Covered at {{covered}} or more; At risk from {{atRisk}}; Uncovered below {{atRisk}}.',
  'fc.pti.gaps.coverageNone': 'No Zone Liability demand to cover.',
  'fc.pti.gaps.toast.accepted': 'Commitment accepted',
  'fc.pti.gaps.toast.revision': 'Revision requested. The supplier can read your note.',
  'fc.pti.gaps.toast.reassigned': 'Demand moved. A new forecast version is published.',
  'fc.pti.gaps.panel.accept': 'Accept commitment',
  'fc.pti.gaps.panel.revise': 'Request revision',
  'fc.pti.gaps.panel.reassign': 'Move demand to other suppliers',
  'fc.pti.gaps.panel.confirm.accept': 'Accept',
  'fc.pti.gaps.panel.confirm.revise': 'Send request',
  'fc.pti.gaps.panel.confirm.reassign': 'Move demand',
  'fc.pti.gaps.panel.acceptHint':
    'The shortfall is accepted as it is. The supplier sees the commitment as accepted by PTI.',
  'fc.pti.gaps.panel.reassignHint':
    'Only suppliers that supply this material are listed. Each quantity becomes new demand for that supplier in a new forecast version, and the supplier confirms it like any other demand.',
  'fc.pti.gaps.move.shortfall': 'Shortfall',
  // UCX-P9 (BL-370) — the panel names the zone and the shortfall; both are
  // defined here in one sentence (body copy, not a header tip).
  'fc.pti.gaps.move.terms':
    'Zone Liability is the weeks the supplier commits to; Zone Capacity is the later weeks, where changes are damped and kept inside an agreed band. Shortfall is the forecast minus the commitment: the most you can move.',
  'fc.pti.gaps.move.supplier': 'Supplier',
  'fc.pti.gaps.move.qty': 'Quantity to move',
  'fc.pti.gaps.move.qtyFor': 'Quantity to move to {{supplier}}',
  'fc.pti.gaps.move.aboveHeadroom':
    'Above this supplier’s headroom of {{qty}} {{unit}}. You can still move it.',
  'fc.pti.gaps.move.moving': 'Moving',
  'fc.pti.gaps.move.remaining': 'Left as an exception',
  'fc.pti.gaps.move.aboveShortfall': 'More than the shortfall of {{qty}} {{unit}}',
  'fc.pti.gaps.move.nothingToMove': 'Enter a quantity for at least one supplier.',
  'fc.pti.gaps.move.badQty': 'Enter each quantity as a number above 0.',
  'fc.pti.gaps.move.logEntry': 'Moved {{qty}} {{unit}} to {{supplier}}: {{note}}',
  'fc.pti.gaps.panel.note': 'Note',
  'fc.pti.gaps.panel.noteHint': 'Required. The supplier can read it.',

  'fc.coverage.covered': 'Covered',
  'fc.coverage.atRisk': 'At risk',
  'fc.coverage.uncovered': 'Uncovered',
  'fc.coverage.noFigures': 'No stock figures',
  'fc.coverage.distributor': 'Distributor: {{days}} days from principal',
  'fc.coverage.manufacturer': 'Manufacturer',
  'fc.coverage.unbridgeable': 'Principal cannot deliver in time',

  // P-04 (IA-B05, IA-S03) — one commitments page per persona; the
  // consolidation view is its second tab and says which plan it reads.
  // BL-243 (U-07, IA R-2): one name for the page, its first tab included.
  'fc.pti.pageTab.gaps': 'Foresight commitments',
  'fc.pti.pageTab.consolidation': 'Consolidation (sample plan)',
  'fc.pti.pageTab.consolidationNote':
    'This tab reads the published sample plan, not the commitments on the first tab, so its figures differ from the Foresight commitments tab.',
  'fc.sup.pageTab.commitments': 'Commitments',
  'fc.sup.pageTab.responses': 'Responses & shipments (sample plan)',
  'fc.sup.pageTab.responsesNote':
    'This tab reads the published sample plan, not the forecast on the first tab, so its figures differ from Commitments. Report incoming shipments here.'
};

/** @type {Record<string, string>} */
export const forecastCollaborationId = {
  'fc.asOf': 'Per',
  'fc.allMaterials': 'Semua material',
  'fc.allSuppliers': 'Semua pemasok',
  'fc.version': 'Versi {{version}}',
  'fc.previousVersion': 'sebelumnya: versi {{version}},',
  'fc.publishedAt': 'Diterbitkan',
  'fc.emergency': 'Penerbitan ulang darurat',
  'fc.changeNote': 'Kebutuhan dipindahkan oleh PTI:',
  'fc.was': 'sebelumnya',
  'fc.days': '{{count}} hari',
  'fc.period.week': 'Minggu {{date}}',

  'fc.stream.packaging': 'Kemasan',
  'fc.stream.rawMaterial': 'Bahan baku',
  'fc.cadence.packaging':
    'Terbit mingguan: periode mingguan selama 17 minggu, lalu bulanan hingga bulan ke-12.',
  'fc.cadence.rawMaterial':
    'Terbit mingguan: periode mingguan selama 17 minggu, lalu bulanan hingga bulan ke-12.',

  'fc.zone.firm': 'Zone Liability',
  'fc.zone.tradeOff': 'Zone Capacity',
  'fc.zone.forecast': 'Zone Capacity',

  'fc.state.awaiting': 'Menunggu komitmen',
  'fc.state.awaitingAck': 'Menunggu tanda terima',
  'fc.state.acknowledged': 'Sudah diterima',
  'fc.state.accepted': 'Diterima',
  'fc.state.exception': 'Di luar toleransi',
  'fc.state.acceptedByPlanner': 'Diterima PTI',
  'fc.state.revisionRequested': 'Diminta revisi',
  'fc.deadline.dueSoon': 'Segera jatuh tempo',
  'fc.deadline.overdue': 'Lewat tenggat',
  'fc.timing.left': 'sisa {{time}}',
  'fc.timing.lateBy': 'Terlambat {{time}}',
  'fc.timing.submittedLate': 'Dikirim terlambat {{time}}',
  'fc.timing.submittedOnTime': 'Dikirim tepat waktu',
  'fc.due.answeredVersion': '(versi {{version}})',
  'fc.duration.daysHours': '{{days}} hari {{hours}} jam',
  'fc.duration.hours': '{{hours}} jam',
  'fc.duration.underHour': 'kurang dari 1 jam',
  'fc.col.dueRule':
    'Zone Liability: {{firm}}. Zone Capacity: {{other}}. Dihitung sejak penerbitan pada kalender kerja hub.',
  'fc.pti.gaps.dueRuleNote': '{{due}}: {{rule}}',

  'fc.gap.colour.green': 'Hijau',
  'fc.gap.colour.amber': 'Kuning',
  'fc.gap.colour.red': 'Merah',
  'fc.gap.overCommit': 'Di atas prakiraan',
  'fc.gap.none': 'Belum ada komitmen',
  'fc.gap.ackOnly': 'Hanya tanda terima',

  'fc.reason.select': 'Pilih alasan',
  'fc.reason.capacity': 'Kapasitas',
  'fc.reason.material': 'Bahan',
  'fc.reason.logistics': 'Logistik',
  'fc.reason.quality': 'Kualitas',
  'fc.reason.force-majeure': 'Keadaan kahar',
  'fc.reason.discontinued': 'Dihentikan',
  'fc.reason.other': 'Lainnya',
  'fc.reason.notePlaceholder': 'Sebutkan alasannya',
  'fc.filter.reason.label': 'Alasan',
  'fc.filter.reason.all': 'Semua alasan',
  'fc.filter.reason.chosen': '{{count}} dipilih',
  'fc.filter.reason.none': 'Tanpa alasan',
  'fc.filter.reason.option': '{{label}} ({{count}})',
  'fc.filter.reason.clear': 'Hapus pilihan alasan',

  'fc.col.supplier': 'Pemasok',
  'fc.col.material': 'Material',
  'fc.col.supplierMaterial': 'Pemasok dan material',
  'fc.col.period': 'Periode',
  'fc.col.zone': 'Zona',
  'fc.col.forecastShort': 'Prakiraan',
  'fc.col.due': 'Tenggat komitmen',
  'fc.col.commitmentShort': 'Komitmen',
  'fc.col.reason': 'Alasan di bawah prakiraan',
  'fc.col.status': 'Status',
  'fc.col.actions': 'Tindakan',
  'fc.col.details': 'Rincian',
  'fc.col.previous': 'Versi {{version}}',
  'fc.col.current': 'Versi {{version}}',
  'fc.col.change': 'Perubahan',

  'fc.csv.materialCode': 'Kode material',
  'fc.csv.material': 'Material',
  'fc.csv.period': 'Periode',
  'fc.csv.periodStart': 'Awal periode',
  'fc.csv.zone': 'Zona',
  'fc.csv.forecastQty': 'Kuantitas prakiraan',
  'fc.csv.unit': 'Satuan',
  'fc.csv.previousQty': 'Kuantitas versi sebelumnya',
  'fc.csv.dueAt': 'Tenggat komitmen',

  'fc.toast.refused': 'Tidak tersimpan',
  'fc.refusal.generic': 'Tidak dapat disimpan. Periksa angkanya dan coba lagi.',
  'fc.refusal.reasonRequired': 'Komitmen di bawah prakiraan memerlukan alasan.',
  'fc.refusal.noteRequired': 'Keadaan kahar, Dihentikan, dan Lainnya memerlukan catatan.',
  'fc.refusal.notQualified': 'Pemasok itu tidak memasok material ini.',
  'fc.refusal.noteRequiredPlanner': 'Tambahkan catatan yang dapat dibaca pemasok.',
  'fc.refusal.notCurrent': 'Sudah ada versi prakiraan yang lebih baru. Muat ulang halaman.',
  'fc.refusal.aboveShortfall':
    'Melebihi kekurangan. Komitmen mungkin telah berubah; muat ulang halaman.',

  'fc.sup.title': 'Komitmen foresight',
  'fc.sup.subtitle':
    'Prakiraan PTI untuk material Anda, apa yang berubah, dan komitmen Anda per periode',
  'fc.sup.empty': 'PTI belum menerbitkan prakiraan untuk material Anda.',
  'fc.sup.banner': 'Periode yang menunggu komitmen Anda: {{count}}.',
  'fc.sup.bannerOverdue': 'Lewat tenggat: {{count}}.',
  'fc.sup.tab.forecast': 'Prakiraan',
  'fc.sup.tab.changes': 'Perubahan',
  'fc.sup.downloadForecast': 'Unduh prakiraan',
  'fc.sup.ackOnly': 'Zone Capacity: tandai bahwa Anda sudah melihatnya. Tidak perlu komitmen.',
  'fc.sup.capacityLeft':
    'Sisa kapasitas (kapasitas terkonfirmasi − kewajiban dan komitmen terbuka):',
  // PEX-2 (BL-265) — grid komitmen: periode sebagai kolom, label baris tetap di kiri.
  'fc.sup.grid.label': '{{material}}: komitmen per periode',
  'fc.sup.grid.scrollHint':
    'Periode berjalan dari kiri ke kanan; geser ke samping untuk minggu dan bulan berikutnya.',
  // PEX-3 (BL-266) — asal kuantitas pesanan (penjelasan, bukan angka baru).
  'fc.sup.demandNote':
    'Baris ini adalah bagian LTP (rencana pemakaian) yang perlu dikomitmenkan. Selisih pada hover (LTP − stok PTI yang ada) ditampilkan sebagai konteks.',
  // PEX-3 (BL-284) — suku-suku catatan per periode, hanya untuk material yang
  // akses stok PTI-nya diberikan kepada pemasok (Q-W3, PEX-D24).
  'fc.sup.demandHover':
    'Kuantitas pesanan untuk {{period}}: {{qty}} {{uom}}. LTP (rencana pemakaian) {{ltp}} {{uom}} · stok PTI yang ada {{soh}} {{uom}} · selisih (LTP − stok PTI yang ada) {{gap}} {{uom}}.',
  'fc.sup.demandHoverNoAccess':
    'Kuantitas pesanan untuk {{period}}: {{qty}} {{uom}}. LTP, stok PTI yang ada, dan selisihnya hanya ditampilkan untuk material yang akses stoknya diberikan PTI kepada Anda.',
  'fc.sup.demandHoverName': 'Kuantitas pesanan untuk {{period}}',
  // PEX-10 (BL-273) — jangka pemenuhan komitmen.
  'fc.sup.row.fulfilBy': 'Penuhi paling lambat',
  'fc.sup.fulfilBy': 'Penuhi paling lambat {{date}} (lead time {{days}} hari)',
  'fc.sup.fulfilPending': 'Lead time {{days}} hari; tanggal ditetapkan saat Anda mengirim',
  'fc.sup.fulfilNoLeadTime': 'Belum ada lead time tercatat',
  'fc.sup.acknowledge': 'Tandai diterima',
  'fc.sup.acknowledgeFor': 'Tandai diterima {{period}}',
  'fc.sup.saveDraft': 'Simpan draf',
  'fc.sup.draftSaved': 'Draf tersimpan (tidak terlihat oleh PTI)',
  'fc.sup.qtyFor': 'Kuantitas komitmen untuk {{period}}',
  'fc.sup.upsideFor': 'Kapasitas tambahan untuk {{period}}',
  'fc.sup.reasonFor': 'Alasan di bawah prakiraan untuk {{period}}',
  'fc.sup.noteFor': 'Catatan untuk {{period}}',
  'fc.sup.draftFor': 'Simpan draf untuk {{period}}',
  'fc.sup.refusal.qtyRequired': 'Isi kuantitas (misalnya 1500).',
  'fc.sup.refusal.upsideInvalid': 'Kapasitas tambahan bukan angka.',
  'fc.sup.refusal.reasonRequired': 'Di bawah prakiraan: pilih alasan.',
  'fc.sup.refusal.noteRequired': 'Keadaan kahar, Dihentikan, dan Lainnya memerlukan catatan.',
  'fc.sup.toast.submitted': 'Komitmen terkirim',
  'fc.sup.toast.drafted': 'Draf tersimpan',
  'fc.sup.toast.acknowledged': 'Periode ditandai diterima',
  // BL-133 (ENG-D18, ENG-D19) — kapasitas sebelum LTP, satu Kirim semua per periode.
  'fc.refusal.capacityNotConfirmed':
    'Konfirmasikan kapasitas Anda untuk minggu ini terlebih dahulu, lalu kirim LTP.',
  'fc.refusal.aboveBeNeedsReason':
    'LTP minggu ini di atas kapasitas ditambah kapasitas tambahan Anda. Pilih alasan.',
  'fc.sup.week.title': 'Kirim per periode',
  'fc.sup.week.help':
    'Konfirmasikan kapasitas Anda terlebih dahulu. Setiap periode dikirim sekaligus, semua material bersama. Periode yang LTP-nya di atas kapasitas ditambah kapasitas tambahan (BE) memerlukan alasan.',
  'fc.sup.week.col.period': 'Periode',
  'fc.sup.week.col.lines': 'Akan dikirim',
  'fc.sup.week.col.reason': 'Alasan',
  'fc.sup.week.lines': 'Material: {{count}}',
  'fc.sup.week.nothing': 'Tidak ada yang perlu dikirim',
  'fc.sup.week.outsideHorizon': 'Di luar cakupan kapasitas',
  'fc.sup.week.confirmCapacity': 'Konfirmasi kapasitas',
  'fc.sup.week.reasonFor':
    'Alasan untuk {{period}}: LTP di atas kapasitas ditambah kapasitas tambahan',
  'fc.sup.week.noteFor': 'Catatan untuk {{period}}',
  'fc.sup.week.submitAll': 'Kirim semua',
  'fc.sup.week.submitAllFor': 'Kirim semua untuk {{period}}',
  // BL-240 (U-02) — ringkasan konfirmasi sebelum Kirim semua.
  'fc.sup.week.confirm.title': 'Kirim {{period}} ke PTI?',
  'fc.sup.week.confirm.body':
    'PTI melihat komitmen ini begitu Anda mengirimnya. Material: {{count}}.',
  'fc.sup.week.confirm.prefilled': 'Terisi dari prakiraan, belum diubah',
  'fc.sup.week.confirm.prefilledNote':
    'Kuantitas yang terisi adalah prakiraan PTI, bukan angka yang Anda ketik. Ubah di baris material bila Anda tidak dapat memasoknya.',
  'fc.sup.week.confirm.cancel': 'Batal',
  // UCX-P8 (BL-369, UCX-D24) — the wait names the owner and the act.
  'fc.sup.week.refusal.capacityNotConfirmed':
    'Menunggu Pemenuhan Pemasok: kapasitas untuk {{group}}',
  'fc.sup.week.refusal.aboveBeNeedsReason': 'Di atas BE: pilih alasan.',
  'fc.sup.week.refusal.aboveBeNoteRequired':
    'Keadaan kahar, Dihentikan, dan Lainnya memerlukan catatan.',
  'fc.sup.week.refusal.row': 'Perbaiki baris pada periode ini terlebih dahulu.',
  'fc.sup.week.toast.submitted': 'Komitmen terkirim: {{count}}',
  'fc.sup.week.toast.partial': 'Terkirim {{done}} dari {{total}}. {{reason}}',
  'fc.changes.firstVersion': 'Ini versi pertama, jadi belum ada pembanding.',
  'fc.changes.none': 'Tidak ada periode yang berubah dibanding versi sebelumnya.',
  'fc.changes.new': 'Periode baru',
  'fc.log.revision': 'PTI meminta revisi',
  'fc.log.resolved': 'PTI menutup permintaan',

  'fc.upload.template': 'Unduh templat komitmen',
  'fc.upload.choose': 'Unggah komitmen',
  'fc.upload.checking': 'Memeriksa berkas baris demi baris…',
  'fc.upload.saved': 'Periode tersimpan: {{count}}',
  'fc.upload.col.row': 'Baris',
  'fc.upload.col.reason': 'Alasan tidak tersimpan',
  'fc.upload.error.unreadable': 'Berkas tidak dapat dibaca. Gunakan templat CSV atau Excel.',
  'fc.upload.error.empty': 'Berkas tidak berisi baris.',
  'fc.upload.reason.missingField': 'Ada nilai wajib yang kosong.',
  'fc.upload.reason.notInForecast':
    'Material dan periode ini tidak ada di prakiraan Anda saat ini.',
  'fc.upload.reason.duplicateRow': 'Material dan periode ini muncul lebih dari sekali.',
  'fc.upload.reason.notANumber': 'Kuantitas bukan angka.',
  'fc.upload.reason.ambiguousNumber':
    'Kuantitas terbaca berbeda dalam format Indonesia dan Inggris (misalnya 1.500). Tulis tanpa pemisah.',
  'fc.upload.reason.unitMismatch': 'Satuan tidak sesuai dengan material.',
  'fc.upload.reason.reasonRequired':
    'Di bawah prakiraan: perlu alasan (capacity, material, logistics, quality atau other).',
  'fc.upload.reason.noteRequired':
    'Alasan "force-majeure", "discontinued", dan "other" memerlukan catatan.',

  'fc.pti.versions.subtitle':
    'Versi prakiraan yang diterbitkan per jenis dan pemasok yang sudah membukanya',
  'fc.pti.versions.banner': 'Pemasok yang belum membuka versi {{version}}: {{count}}',
  'fc.pti.versions.col.version': 'Versi',
  'fc.pti.versions.col.published': 'Diterbitkan',
  'fc.pti.versions.col.kind': 'Jenis',
  'fc.pti.versions.col.suppliers': 'Pemasok',
  'fc.pti.versions.current': 'Terkini',
  'fc.pti.versions.kind.scheduled': 'Sesuai jadwal',
  'fc.pti.versions.kind.moved': 'Kebutuhan dipindahkan antar pemasok',
  'fc.pti.versions.viewed': 'Dilihat',
  'fc.pti.versions.notViewed': 'Belum dilihat',
  'fc.pti.versions.changed': 'Periode berubah: {{count}}',
  'fc.pti.versions.empty': 'Belum ada versi yang diterbitkan untuk jenis ini.',

  'fc.pti.gaps.subtitle':
    'Komitmen pemasok terhadap prakiraan, pengecualian yang perlu ditindaklanjuti, dan cakupan',
  'fc.pti.gaps.banner':
    'Komitmen di luar toleransi: {{exceptions}}. Komitmen yang belum masuk lewat tenggat: {{missing}}.',
  'fc.pti.gaps.followUp': 'Daftar tindak lanjut pemasok',
  'fc.pti.gaps.exceptions': 'Pengecualian ({{count}})',
  'fc.pti.gaps.exceptionsHint':
    'Lewat tenggat lebih dulu, lalu periode Zone Liability, lalu hari persediaan terendah. Komitmen dalam toleransi tidak perlu tindakan.',
  'fc.pti.gaps.noExceptions':
    'Tidak ada pengecualian. Semua komitmen dalam toleransi atau belum jatuh tempo.',
  'fc.pti.gaps.accept': 'Terima',
  'fc.pti.gaps.revise': 'Minta revisi',
  'fc.pti.gaps.reassign': 'Pindahkan kebutuhan',
  'fc.pti.gaps.acceptFor': 'Terima {{what}}',
  'fc.pti.gaps.reviseFor': 'Minta revisi untuk {{what}}',
  'fc.pti.gaps.reassignFor': 'Pindahkan kebutuhan untuk {{what}}',
  'fc.pti.gaps.detailsShow': 'Tampilkan zona untuk {{what}}',
  'fc.pti.gaps.detailsHide': 'Sembunyikan zona untuk {{what}}',
  'fc.pti.gaps.grid': 'Komitmen terhadap prakiraan',
  'fc.pti.gaps.gridHint':
    'Setiap sel berisi komitmen / prakiraan. Hijau: {{green}}% atau lebih. Kuning: {{amber}}% hingga di bawah {{green}}%. Merah: di bawah {{amber}}%.',
  // PEX-3 BR-02 (BL-284) — hover minggu: LTP, stok PTI yang ada, dan selisihnya.
  'fc.pti.cellHover':
    'LTP (rencana pemakaian) {{ltp}} {{uom}} · stok PTI yang ada {{soh}} {{uom}} · selisih (LTP − stok PTI yang ada) {{gap}} {{uom}}.',
  'fc.pti.cellHoverName': 'LTP, stok PTI yang ada, dan selisih untuk {{period}}',
  'fc.pti.gaps.cumulative': 'Komitmen kumulatif terhadap prakiraan',
  'fc.pti.gaps.cumulativeHint':
    'Periode Zone Liability, sepanjang horizon, semua pemasok material. Periode Zone Capacity cukup diakui.',
  'fc.pti.gaps.cumulativeSummary':
    'Komitmen {{commit}} dari {{forecast}} ({{pct}}) hingga {{period}}',
  'fc.pti.gaps.cumulativeNone': 'Tidak ada periode Zone Liability.',
  'fc.pti.gaps.cumForecast': 'Prakiraan kumulatif',
  'fc.pti.gaps.cumCommitment': 'Komitmen kumulatif',
  'fc.pti.gaps.coverage': 'Cakupan pemasok per material',
  'fc.pti.gaps.coverageDetails': 'Cakupan',
  'fc.pti.gaps.coverageDetailsHint':
    'Komitmen terhadap prakiraan per minggu, dan komitmen kumulatif per material.',
  'fc.pti.gaps.estimate': 'Perkiraan',
  'fc.pti.gaps.coverageHint':
    'Stok pemasok ditambah kedatangan, dibagi kebutuhan Zone Liability. Tercakup pada {{covered}} atau lebih; Berisiko mulai {{atRisk}}; Tidak tercakup di bawah {{atRisk}}.',
  'fc.pti.gaps.coverageNone': 'Tidak ada kebutuhan Zone Liability yang perlu dicakup.',
  'fc.pti.gaps.toast.accepted': 'Komitmen diterima',
  'fc.pti.gaps.toast.revision': 'Revisi diminta. Pemasok dapat membaca catatan Anda.',
  'fc.pti.gaps.toast.reassigned': 'Kebutuhan dipindahkan. Versi prakiraan baru diterbitkan.',
  'fc.pti.gaps.panel.accept': 'Terima komitmen',
  'fc.pti.gaps.panel.revise': 'Minta revisi',
  'fc.pti.gaps.panel.reassign': 'Pindahkan kebutuhan ke pemasok lain',
  'fc.pti.gaps.panel.confirm.accept': 'Terima',
  'fc.pti.gaps.panel.confirm.revise': 'Kirim permintaan',
  'fc.pti.gaps.panel.confirm.reassign': 'Pindahkan kebutuhan',
  'fc.pti.gaps.panel.acceptHint':
    'Kekurangan diterima apa adanya. Pemasok melihat komitmen sebagai diterima PTI.',
  'fc.pti.gaps.panel.reassignHint':
    'Hanya pemasok yang memasok material ini yang ditampilkan. Setiap kuantitas menjadi kebutuhan baru bagi pemasok itu dalam versi prakiraan baru, dan pemasok mengonfirmasinya seperti kebutuhan lain.',
  'fc.pti.gaps.move.shortfall': 'Kekurangan',
  'fc.pti.gaps.move.terms':
    'Zone Liability adalah minggu-minggu yang menjadi komitmen pemasok; Zone Capacity adalah minggu-minggu setelahnya, yang perubahannya diredam dan dijaga dalam rentang yang disepakati. Kekurangan (shortfall) adalah prakiraan dikurangi komitmen: jumlah paling banyak yang dapat Anda pindahkan.',
  'fc.pti.gaps.move.supplier': 'Pemasok',
  'fc.pti.gaps.move.qty': 'Kuantitas yang dipindahkan',
  'fc.pti.gaps.move.qtyFor': 'Kuantitas yang dipindahkan ke {{supplier}}',
  'fc.pti.gaps.move.aboveHeadroom':
    'Melebihi sisa kapasitas pemasok ini sebesar {{qty}} {{unit}}. Anda tetap dapat memindahkannya.',
  'fc.pti.gaps.move.moving': 'Dipindahkan',
  'fc.pti.gaps.move.remaining': 'Tersisa sebagai pengecualian',
  'fc.pti.gaps.move.aboveShortfall': 'Melebihi kekurangan sebesar {{qty}} {{unit}}',
  'fc.pti.gaps.move.nothingToMove': 'Isi kuantitas untuk setidaknya satu pemasok.',
  'fc.pti.gaps.move.badQty': 'Isi setiap kuantitas dengan angka di atas 0.',
  'fc.pti.gaps.move.logEntry': 'Dipindahkan {{qty}} {{unit}} ke {{supplier}}: {{note}}',
  'fc.pti.gaps.panel.note': 'Catatan',
  'fc.pti.gaps.panel.noteHint': 'Wajib. Pemasok dapat membacanya.',

  'fc.coverage.covered': 'Tercakup',
  'fc.coverage.atRisk': 'Berisiko',
  'fc.coverage.uncovered': 'Tidak tercakup',
  'fc.coverage.noFigures': 'Belum ada angka stok',
  'fc.coverage.distributor': 'Distributor: {{days}} hari dari prinsipal',
  'fc.coverage.manufacturer': 'Produsen',
  'fc.coverage.unbridgeable': 'Prinsipal tidak dapat mengirim tepat waktu',

  'fc.pti.pageTab.gaps': 'Komitmen foresight',
  'fc.pti.pageTab.consolidation': 'Konsolidasi (rencana sampel)',
  'fc.pti.pageTab.consolidationNote':
    'Tab ini membaca rencana sampel yang diterbitkan, bukan komitmen di tab pertama, sehingga angkanya berbeda dari tab Komitmen foresight.',
  'fc.sup.pageTab.commitments': 'Komitmen',
  'fc.sup.pageTab.responses': 'Tanggapan & pengiriman (rencana sampel)',
  'fc.sup.pageTab.responsesNote':
    'Tab ini membaca rencana sampel yang diterbitkan, bukan prakiraan di tab pertama, sehingga angkanya berbeda dari Komitmen. Laporkan pengiriman masuk di sini.'
};
