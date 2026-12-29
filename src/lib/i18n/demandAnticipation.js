// Demand anticipation i18n fragment (CAP-10, reworked by DRC-2 / BL-188 and
// DRC-4 / BL-190, SC-HUB-DA-ROP-CALLOFF-REQUIREMENTS-2026-10).
// Namespace: demandAnt.*
//
// TL-D1 (BL-233, 2026-10-29; supersedes CAP-D10) — the figure's label is
// "Demand anticipation (DA)" in EN and ID; its (i) says "Not Delivery
// Agreement", which "DA" also labels on the contract pages. TL-D8 — the carried
// quantity is "Carry-over" in EN and ID. Grid row labels must equal their
// glossary entries (`lib/glossary/termLabels.glossary.js`, BR-08). ROP, SOH, OSPO, OSPR and PR are
// the planners' own abbreviations and are kept in both languages.

/** @type {Record<string, string>} */
export const demandAnticipationEn = {
  // BL-268 (PEX-6) — DA versions: the cause of a change.
  'daCause.outOfDate': 'Out of date',
  'daCause.because': 'Because:',
  'daCause.kind.ltpA': 'LTP A',
  'daCause.kind.ltpFestive': 'LTP Festive',
  'daCause.kind.ltpB': 'LTP B',
  'daCause.kind.ltpChoice': 'LTP choice',
  'daCause.kind.safetyStock': 'Safety stock',
  'daCause.kind.safetySwitch': 'Safety stock switch',
  'daCause.kind.safetyOrderChoice': 'Safety order choice',
  // BL-267 (PEX-5) — LTP inputs.
  'ltpIn.title': 'LTP inputs',
  'ltpIn.intro':
    'Upload LTP A, LTP Festive and LTP B per material, one file per series or as a batch file below. Until LTP A is uploaded, the forecast quantity stands in for it.',
  // UCX-P9 (BL-370) — the three series defined where the planner uploads them
  // (one sentence of body copy; the section has no column header to tip).
  'ltpIn.seriesExplained':
    'LTP A is the base forecast for the week and the series demand anticipation reads. LTP Festive is the forecast when a festive window applies; the strategic buffer is LTP Festive minus LTP A. LTP B is the forecast with extra protection; the protection buffer is LTP B minus LTP A.',
  'ltpIn.material': 'Material',
  'ltpIn.pick': 'Pick a material',
  'ltpIn.choice': 'LTP in use',
  'ltpIn.daBaseline':
    'Demand anticipation reads LTP A. LTP Festive and LTP B are inputs to the buffers on Safety stock targets, not to the demand anticipation.',
  'ltpIn.uploadSeries': 'Upload for',
  'ltpIn.file': 'LTP file',
  'ltpIn.fileFormat':
    'File: one line per week, Monday date and quantity, for example 2026-11-16,1200',
  'ltpIn.series.A': 'LTP A',
  'ltpIn.series.Festive': 'LTP Festive',
  'ltpIn.series.B': 'LTP B',
  'ltpIn.notUploaded': 'not uploaded',
  'ltpIn.done': 'LTP input recorded',
  'ltpIn.failed': 'Could not record the LTP input',
  'ltpIn.inUse': 'in use',
  'ltpIn.fromInputs': 'from LTP inputs',
  'ltpIn.fallbackSb': 'DRC-9a calculation (no LTP Festive)',
  'ltpIn.choiceWeekEmpty': 'LTP in use has no quantity for some weeks: those weeks read LTP A.',
  'ltpIn.choiceNotUploaded': 'The LTP in use is not uploaded: DA reads LTP A.',
  // BL-338 (PSC-3) — the batch upload screens.
  'ltpIn.batchTitle': 'Batch upload',
  'ltpIn.batchIntro':
    'One file per series for many materials at once. One row covers every finished good that uses the material; the computed total comes from the FG plan and the BOM, and the upload is the override.',
  'ltpIn.batchFile': 'Batch file',
  'ltpIn.batchFormat':
    'File: one row per material and week — material, week (a Monday, YYYY-MM-DD), quantity — for example RM-STEAR-7300,2026-11-16,1200. Or the SAP export as it is: a Component Code column and one column per week (ww.yyyy)',
  'ltpIn.sapLayout.packaging': 'packaging material',
  'ltpIn.sapLayout.rawMaterial': 'raw material',
  'ltpIn.sapFormat': 'Detected format: SAP {{layout}} file',
  'ltpIn.sapRows': 'Data rows: {{rows}}',
  'ltpIn.sapWeeks':
    'Weeks: {{from}} to {{to}} ({{weeks}} columns, Mondays {{fromDay}} to {{toDay}})',
  'ltpIn.sapCounts': 'Components: {{upload}} will upload, {{skipped}} will be skipped',
  'ltpIn.sapBomSum':
    'All rows of a component are added together per week, including rows from different BOM alternatives.',
  'ltpIn.sapSkipped.unknown': 'Skipped: not a material on this page',
  'ltpIn.sapSkipped.mixedUom': 'Skipped: its rows use different units ({{units}})',
  'ltpIn.sapShowTotals': 'Show weekly totals',
  'ltpIn.sapHideTotals': 'Hide weekly totals',
  'ltpIn.sapTotal': 'Total in the file',
  'ltpIn.sapPages': 'Pages of components',
  'ltpIn.sapPrev': 'Previous',
  'ltpIn.sapNext': 'Next',
  'ltpIn.sapRange': 'Components {{from}} to {{to}} of {{total}}',
  'ltpIn.sapRefusal.quote': 'File refused: the quoted field on line {{line}} is never closed',
  'ltpIn.sapRefusal.noRows': 'File refused: it has a header and no data row',
  'ltpIn.sapRefusal.repeatedWeek': 'File refused: the week column {{week}} appears more than once',
  'ltpIn.sapRefusal.noSuchWeek':
    'File refused: the week column {{week}} is not a week of that year',
  'ltpIn.sapRefusal.cellCount':
    'File refused: line {{line}} has {{cells}} cells, the header has {{expected}}',
  'ltpIn.sapRefusal.noComponent': 'File refused: line {{line}} has no Component Code',
  'ltpIn.sapRefusal.quantity':
    'File refused: line {{line}}, column {{week}}: "{{value}}" is not a quantity (digits, with an optional . for decimals)',
  'ltpIn.batchPreview': 'Preview: the upload beside the computed total',
  'ltpIn.batchMaterial': 'Material',
  'ltpIn.batchWeek': 'Week',
  'ltpIn.batchComputed': 'Computed total (FG plan and BOM)',
  'ltpIn.batchUploaded': 'Uploaded',
  'ltpIn.batchDifference': 'Difference',
  'ltpIn.batchPlus': '+{{qty}}',
  'ltpIn.batchNotAvailable': 'Not available',
  'ltpIn.batchNoPlan': 'No FG plan for {{fgs}}: left out of the computed total',
  'ltpIn.batchNoUsers': 'No finished good uses this material: no plan to compute a total from',
  'ltpIn.batchPlanUnavailable': 'The FG plan is not readable: no computed total',
  'ltpIn.batchRepeated': 'Repeated row: {{material}} {{week}} — the last row is the one uploaded',
  'ltpIn.batchUnknown': '{{material}} is not a material on this page',
  'ltpIn.batchBreakdown': 'FG breakdown',
  'ltpIn.batchHideBreakdown': 'Hide the FG breakdown',
  'ltpIn.batchBreakdownEmpty': 'No FG demand for this week',
  'ltpIn.batchConfirm_one': 'Upload for {{count}} material',
  'ltpIn.batchConfirm_other': 'Upload for {{count}} materials',
  'ltpIn.batchDone_one': '{{series}} uploaded for {{count}} material',
  'ltpIn.batchDone_other': '{{series}} uploaded for {{count}} materials',
  'ltpIn.batchFailed': 'Could not upload {{material}}: {{reason}}',
  'ltpIn.batchStamp': 'Stamped: {{file}} · {{date}} · {{by}}',
  'ltpIn.batchNoStamp': 'no upload on record',
  'demandAnt.subtitle':
    'What PTI expects to call off from each supplier, per material and week, over the lead time. The horizon rolls weekly: each planning week is published on its own, and the next one rolls forward.',
  'demandAnt.asOf': 'As of',
  'demandAnt.howItWorks':
    'Each week of the horizon is the LTP plus any remainder carried into it; the first week also carries the safety order. What the first week’s call-offs leave goes to the last week of the horizon, or to the first week outside it when the supplier agreed. Supply above the total is absorbed in the last week; a shortfall is shown as shortage against the plan, for information only. ROP Order decides the new order. Nothing is sent to SAP or a supplier.',
  // The planning week and its publication.
  'demandAnt.pub.label': 'Planning week',
  'demandAnt.pub.none': 'not published yet',
  'demandAnt.pub.publishedSame': 'published; today’s figures match',
  'demandAnt.pub.publishedChanged_one':
    'published; {{count}} supplier × material differs from today’s figures',
  'demandAnt.pub.publishedChanged_other':
    'published; {{count}} supplier × materials differ from today’s figures',
  'demandAnt.pub.sampleSeed': 'Sample publication, computed from the sample data on {{date}}',
  'demandAnt.pub.published': 'Last published {{date}}',
  'demandAnt.pub.unattributed': 'not attributed to a person (no one is signed in by name)',
  // The publish act.
  'demandAnt.publish.button': 'Publish demand anticipation (DA) · {{week}}',
  'demandAnt.publish.confirmTitle': 'Publish demand anticipation (DA)',
  'demandAnt.publish.confirmBody':
    'This records the demand anticipation of planning week {{week}} ({{dates}}) at today’s figures, for every supplier × material.',
  'demandAnt.publish.confirmChanged_one':
    '{{count}} supplier × material differs from the figures published for this week.',
  'demandAnt.publish.confirmChanged_other':
    '{{count}} supplier × materials differ from the figures published for this week.',
  'demandAnt.publish.confirmKept':
    'An earlier publication of this week stays on record; the new one is the one in force. Nothing is sent to SAP or a supplier.',
  'demandAnt.publish.cancel': 'Cancel',
  'demandAnt.publish.confirm': 'Publish',
  'demandAnt.publish.done': 'Demand anticipation published for {{week}}',
  'demandAnt.publish.failed': 'Could not publish demand anticipation',
  // The supplier's agreement to take a remainder outside the horizon [Owner A8].
  // UCX-P6 (BL-367) · UCX-D19 — the agreement stands until the planner changes
  // it; the date shown is its only cue that it is old (UCX-PG12). [Proposed] labels.
  'demandAnt.agree.legend': 'Supplier agreed to take the remainder after the horizon',
  'demandAnt.agree.help':
    'Agreements stay on record until you change them. Only a new row, or a row you untick, needs a decision.',
  'demandAnt.agree.option': '{{qty}} to {{outside}} instead of {{last}}',
  'demandAnt.agree.summary': '{{carried}} agreements carry · {{asked}} to decide',
  'demandAnt.agree.standing': 'Agreed {{date}}',
  'demandAnt.agree.isNew': 'New this week: no agreement on record',
  'demandAnt.agree.changed': 'Changed since {{date}}: was {{qty}}',
  // The filters.
  'demandAnt.filter.week': 'Planning week',
  'demandAnt.filter.supplier': 'Supplier',
  'demandAnt.filter.material': 'Material',
  'demandAnt.filter.all': 'All',
  'demandAnt.filter.clear': 'Clear filters',
  'demandAnt.empty.title': 'No demand anticipation to show',
  'demandAnt.empty.body': 'No supplier has an LTP in the current forecast versions.',
  'demandAnt.empty.filtered': 'No supplier × material matches these filters.',
  // One supplier × material.
  'demandAnt.card.share': 'Share {{pct}}',
  'demandAnt.card.noStock': 'No PTI stock record in SAP: the check counts no stock on hand.',
  'demandAnt.card.showWeeks': 'Show the weeks',
  'demandAnt.card.hideWeeks': 'Hide the weeks',
  'demandAnt.grid.corner': 'Week',
  // The grid rows.
  'demandAnt.row.carriedFrom': '{{qty}} from {{week}}',
  // BL-245 (U-03) — the planning week's remainder, pending in its target cell.
  'demandAnt.row.carryPending': '{{qty}} pending (counts from next planning week)',
  'demandAnt.row.absorbedCell': '−{{qty}} supply above demand anticipation',
  'demandAnt.published': 'Published',
  'demandAnt.horizon': 'Horizon',
  'demandAnt.publishedParts':
    'Published {{date}}: LTP {{ltp}}, safety order {{safety}}, carry-over {{carried}}',
  'demandAnt.noChange': 'no change',
  'demandAnt.wouldBeHelp': 'Would be: today’s figure beside a published one, for information only.',
  // The plan vs execution check (DRC-4).
  'demandAnt.check.title': 'Plan vs execution',
  'demandAnt.check.sourceSample': '{{week}} · sample publication of {{date}}',
  'demandAnt.check.sourcePublished': '{{week}} · published {{date}}',
  'demandAnt.check.sourceToday': '{{week}} · today’s figures, not published',
  'demandAnt.check.horizon': 'Horizon (lead time)',
  'demandAnt.check.horizonWeeks_one': '{{count}} week',
  'demandAnt.check.horizonWeeks_other': '{{count}} weeks',
  'demandAnt.check.totalDa': 'Total demand anticipation',
  'demandAnt.check.ropOrder': 'ROP Order',
  'demandAnt.check.ropParts': '(cycle stock {{cycle}} + safety order {{safety}})',
  'demandAnt.check.supply.totalOspo': 'Total OSPO',
  'demandAnt.check.supply.sohOspoOsprPr': 'SOH + OSPO + OSPR + PR',
  'demandAnt.check.supply.ospoOsprPr': 'OSPO + OSPR + PR',
  'demandAnt.check.supplyParts.sohOspoOsprPr': '({{soh}} + {{ospo}} + {{ospr}} + {{pr}})',
  'demandAnt.check.supplyParts.ospoOsprPr': '({{ospo}} + {{ospr}} + {{pr}})',
  'demandAnt.check.mrpParts': 'SOH {{soh}} · OSPR {{ospr}} · PR {{pr}}',
  'demandAnt.check.mrpContext': 'SAP MRP elements (context, not in the check)',
  'demandAnt.check.gap': 'Gap',
  'demandAnt.check.result': 'Result',
  'demandAnt.check.balanced': 'Balanced',
  'demandAnt.check.surplus': 'Surplus against the plan: {{qty}} absorbed in {{week}}',
  'demandAnt.check.surplusPartly':
    'Surplus against the plan: {{qty}} absorbed in {{week}}; {{left}} more than that week can take',
  'demandAnt.check.shortfall': 'Shortage against the plan: {{qty}}',
  'demandAnt.check.additionalPo': 'Additional PO',
  // BL-481b — the PR quantity from ROP Order, its parts and the stages of "on their way".
  'demandAnt.check.prRecommendation': 'PR recommendation (ROP Order decides)',
  'demandAnt.check.prParts':
    '({{rop}} + process order {{process}} − stock {{soh}} − open PO {{ospo}} − on their way {{incoming}} − open PR {{ospr}})',
  'demandAnt.check.processOrder': 'Process order',
  'demandAnt.check.openPr': 'Open PR',
  'demandAnt.check.notAvailable': 'Not available',
  'demandAnt.check.incoming': 'Call-offs on their way',
  'demandAnt.check.stage.notConfirmed': 'Not confirmed yet',
  'demandAnt.check.stage.confirmedNotSent': 'Confirmed, not sent',
  'demandAnt.check.stage.sent': 'Sent',
  'demandAnt.check.stage.waitingQc': 'Waiting for QC',
  'demandAnt.check.overduePart': '{{qty}} overdue',
  'demandAnt.check.qualityHoldPart': '{{qty}} on Quality Hold',
  'demandAnt.check.overdue': 'overdue',
  'demandAnt.check.inProduction': 'In production: {{qty}} (reported {{date}})',
  'demandAnt.check.inProductionNone': 'In production: no report from the supplier.',
  // The planning week's carry-over (DRC-2 BR-03).
  'demandAnt.carry.label': 'Call-off {{week}}',
  'demandAnt.carry.parts': '{{callOff}} called off, remainder {{remainder}}',
  'demandAnt.carry.none': 'nothing to carry',
  'demandAnt.carry.lastWeek': '{{qty}} carried to {{week}} (last week of the horizon)',
  'demandAnt.carry.firstOutside':
    '{{qty}} carried to {{week}} (first week after the horizon, supplier agreed)',
  // What a figure could not read (the read's flags).
  'demandAnt.flag.LEAD_TIME_MISSING':
    'No lead time on record for this supplier × material: the horizon is {{weeks}} weeks until one is.',
  'demandAnt.flag.NO_STOCK_RECORD': 'No PTI stock record: SOH counts 0.',
  'demandAnt.flag.OSPO_FROM_STORE':
    'The previous week is not published: OSPO starts from the open PO quantity not yet called off.',
  'demandAnt.flag.OSPR_NOT_AVAILABLE':
    'OSPR counts 0: the hub’s purchase requisitions carry no material code.',
  'demandAnt.flag.PROCESS_ORDER_NOT_AVAILABLE':
    'Process order is not available: SAP does not send it yet, so it counts 0.',
  'demandAnt.flag.CARRY_LIMIT_NO_SALES_ORDERS':
    'No carry-over limit applied: the hub holds no sales-order quantity per supplier × material (A8b).',
  'demandAnt.flag.CARRY_OVER_LIMIT': '{{qty}} above the carry-over limit was not carried.',
  // BL-481a (CLO-7) — the safety-order choice for DA week 1.
  'demandAnt.safety.title': 'Safety order, week 1',
  'demandAnt.safety.calculated': 'Calculated {{calculated}}',
  'demandAnt.safety.diff': 'Calculated {{calculated}}, used {{used}}',
  'demandAnt.safety.reason': 'Reason: {{reason}}',
  'demandAnt.safety.inputLabel': 'Safety order used in week 1',
  'demandAnt.safety.reasonLabel': 'Reason',
  'demandAnt.safety.reasonPlaceholder': 'Why it changed or was removed',
  'demandAnt.safety.save': 'Save safety order',
  'demandAnt.safety.onlyCurrent': 'Only the current planning week can be changed.',
  'demandAnt.safety.history': 'Safety order in the last 4 published planning weeks',
  'demandAnt.safety.notPublished': 'not published',
  'demandAnt.safety.refusal.reason': 'A changed or removed safety order needs a reason.',
  'demandAnt.safety.refusal.negative': 'The safety order cannot be negative.',
  'demandAnt.safety.refusal.number': 'Enter a number for the safety order.',
  'demandAnt.safety.refusal.decimal': 'This material is counted in pieces: enter a whole number.',
  'demandAnt.safety.refusal.week':
    'A safety-order choice can be changed only for the current planning week on screen.',
  'demandAnt.safety.refusal.noPlan':
    'There is no demand anticipation plan for this supplier and material this week.',
  'demandAnt.safety.refusal.failed': 'Could not save the safety order.',
  'demandAnt.tab.thisWeek': 'This week',
  'demandAnt.tab.consumption': 'Record consumption'
};

/** @type {Record<string, string>} */
export const demandAnticipationId = {
  // BL-268 (PEX-6) — DA versions: the cause of a change.
  'daCause.outOfDate': 'Kedaluwarsa',
  'daCause.because': 'Karena:',
  'daCause.kind.ltpA': 'LTP A',
  'daCause.kind.ltpFestive': 'LTP Festive',
  'daCause.kind.ltpB': 'LTP B',
  'daCause.kind.ltpChoice': 'Pilihan LTP',
  'daCause.kind.safetyStock': 'Safety stock',
  'daCause.kind.safetySwitch': 'Saklar Safety stock',
  'daCause.kind.safetyOrderChoice': 'Pilihan safety order',
  // BL-267 (PEX-5) — LTP inputs.
  'ltpIn.title': 'Input LTP',
  'ltpIn.intro':
    'Unggah LTP A, LTP Festive dan LTP B per material, satu berkas per seri atau sebagai berkas batch di bawah. Sebelum LTP A diunggah, kuantitas prakiraan menggantikannya.',
  'ltpIn.seriesExplained':
    'LTP A adalah prakiraan dasar untuk minggu itu dan seri yang dibaca demand anticipation. LTP Festive adalah prakiraan bila ada periode festive; strategic buffer adalah LTP Festive dikurangi LTP A. LTP B adalah prakiraan dengan perlindungan tambahan; protection buffer adalah LTP B dikurangi LTP A.',
  'ltpIn.material': 'Material',
  'ltpIn.pick': 'Pilih material',
  'ltpIn.choice': 'LTP yang dipakai',
  'ltpIn.daBaseline':
    'Demand anticipation memakai LTP A. LTP Festive dan LTP B adalah input buffer di Safety stock targets, bukan demand anticipation.',
  'ltpIn.uploadSeries': 'Unggah untuk',
  'ltpIn.file': 'Berkas LTP',
  'ltpIn.fileFormat':
    'Berkas: satu baris per minggu, tanggal Senin dan kuantitas, misalnya 2026-11-16,1200',
  'ltpIn.series.A': 'LTP A',
  'ltpIn.series.Festive': 'LTP Festive',
  'ltpIn.series.B': 'LTP B',
  'ltpIn.notUploaded': 'belum diunggah',
  'ltpIn.done': 'Input LTP tercatat',
  'ltpIn.failed': 'Input LTP tidak dapat dicatat',
  'ltpIn.inUse': 'dipakai',
  'ltpIn.fromInputs': 'dari input LTP',
  'ltpIn.fallbackSb': 'Perhitungan DRC-9a (tanpa LTP Festive)',
  'ltpIn.choiceWeekEmpty':
    'LTP yang dipakai tidak punya kuantitas untuk beberapa minggu: minggu itu memakai LTP A.',
  'ltpIn.choiceNotUploaded': 'LTP yang dipakai belum diunggah: DA memakai LTP A.',
  // BL-338 (PSC-3) — layar unggah batch.
  'ltpIn.batchTitle': 'Unggah batch',
  'ltpIn.batchIntro':
    'Satu berkas per seri untuk banyak material sekaligus. Satu baris mencakup setiap finished good yang memakai material itu; total terhitung berasal dari rencana FG dan BOM, dan unggahan menjadi override-nya.',
  'ltpIn.batchFile': 'Berkas batch',
  'ltpIn.batchFormat':
    'Berkas: satu baris per material dan minggu — material, minggu (hari Senin, YYYY-MM-DD), kuantitas — misalnya RM-STEAR-7300,2026-11-16,1200. Atau ekspor SAP apa adanya: kolom Component Code dan satu kolom per minggu (ww.yyyy)',
  'ltpIn.sapLayout.packaging': 'bahan kemas',
  'ltpIn.sapLayout.rawMaterial': 'bahan baku',
  'ltpIn.sapFormat': 'Format terdeteksi: berkas SAP {{layout}}',
  'ltpIn.sapRows': 'Baris data: {{rows}}',
  'ltpIn.sapWeeks':
    'Minggu: {{from}} sampai {{to}} ({{weeks}} kolom, hari Senin {{fromDay}} sampai {{toDay}})',
  'ltpIn.sapCounts': 'Komponen: {{upload}} akan diunggah, {{skipped}} akan dilewati',
  'ltpIn.sapBomSum':
    'Semua baris satu komponen dijumlahkan per minggu, termasuk baris dari alternatif BOM yang berbeda.',
  'ltpIn.sapSkipped.unknown': 'Dilewati: bukan material di halaman ini',
  'ltpIn.sapSkipped.mixedUom': 'Dilewati: barisnya memakai satuan yang berbeda ({{units}})',
  'ltpIn.sapShowTotals': 'Tampilkan total mingguan',
  'ltpIn.sapHideTotals': 'Sembunyikan total mingguan',
  'ltpIn.sapTotal': 'Total di berkas',
  'ltpIn.sapPages': 'Halaman komponen',
  'ltpIn.sapPrev': 'Sebelumnya',
  'ltpIn.sapNext': 'Berikutnya',
  'ltpIn.sapRange': 'Komponen {{from}} sampai {{to}} dari {{total}}',
  'ltpIn.sapRefusal.quote': 'Berkas ditolak: kolom berkutip di baris {{line}} tidak pernah ditutup',
  'ltpIn.sapRefusal.noRows': 'Berkas ditolak: ada baris judul tetapi tidak ada baris data',
  'ltpIn.sapRefusal.repeatedWeek': 'Berkas ditolak: kolom minggu {{week}} muncul lebih dari sekali',
  'ltpIn.sapRefusal.noSuchWeek':
    'Berkas ditolak: kolom minggu {{week}} bukan minggu pada tahun itu',
  'ltpIn.sapRefusal.cellCount':
    'Berkas ditolak: baris {{line}} berisi {{cells}} kolom, baris judul berisi {{expected}}',
  'ltpIn.sapRefusal.noComponent': 'Berkas ditolak: baris {{line}} tidak punya Component Code',
  'ltpIn.sapRefusal.quantity':
    'Berkas ditolak: baris {{line}}, kolom {{week}}: "{{value}}" bukan kuantitas (angka, dengan . opsional untuk desimal)',
  'ltpIn.batchPreview': 'Pratinjau: unggahan di samping total terhitung',
  'ltpIn.batchMaterial': 'Material',
  'ltpIn.batchWeek': 'Minggu',
  'ltpIn.batchComputed': 'Total terhitung (rencana FG dan BOM)',
  'ltpIn.batchUploaded': 'Diunggah',
  'ltpIn.batchDifference': 'Selisih',
  'ltpIn.batchPlus': '+{{qty}}',
  'ltpIn.batchNotAvailable': 'Tidak tersedia',
  'ltpIn.batchNoPlan': 'Tidak ada rencana FG untuk {{fgs}}: tidak dihitung dalam total terhitung',
  'ltpIn.batchNoUsers':
    'Tidak ada finished good yang memakai material ini: tidak ada rencana untuk menghitung total',
  'ltpIn.batchPlanUnavailable': 'Rencana FG tidak dapat dibaca: tidak ada total terhitung',
  'ltpIn.batchRepeated': 'Baris berulang: {{material}} {{week}} — baris terakhir yang diunggah',
  'ltpIn.batchUnknown': '{{material}} bukan material di halaman ini',
  'ltpIn.batchBreakdown': 'Rincian FG',
  'ltpIn.batchHideBreakdown': 'Sembunyikan rincian FG',
  'ltpIn.batchBreakdownEmpty': 'Tidak ada permintaan FG untuk minggu ini',
  // Indonesian has one plural category (other); an `_one` key here would fail parity.
  'ltpIn.batchConfirm_other': 'Unggah untuk {{count}} material',
  'ltpIn.batchDone_other': '{{series}} diunggah untuk {{count}} material',
  'ltpIn.batchFailed': 'Tidak dapat mengunggah {{material}}: {{reason}}',
  'ltpIn.batchStamp': 'Tercatat: {{file}} · {{date}} · {{by}}',
  'ltpIn.batchNoStamp': 'belum ada unggahan tercatat',
  'demandAnt.subtitle':
    'Jumlah yang PTI perkirakan akan di-call-off dari tiap pemasok, per material dan minggu, sepanjang lead time. Horizon bergulir setiap minggu: tiap minggu perencanaan dipublikasikan tersendiri, dan minggu berikutnya bergulir maju.',
  'demandAnt.asOf': 'Per',
  'demandAnt.howItWorks':
    'Tiap minggu dalam horizon adalah LTP ditambah sisa yang dibawa ke minggu itu; minggu pertama juga memuat safety order. Sisa setelah call-off minggu pertama dipindah ke minggu terakhir horizon, atau ke minggu pertama setelah horizon bila pemasok setuju. Pasokan di atas total diserap di minggu terakhir; kekurangan ditampilkan sebagai kekurangan terhadap rencana, hanya sebagai informasi. ROP Order yang menentukan pesanan baru. Tidak ada yang dikirim ke SAP atau pemasok.',
  'demandAnt.pub.label': 'Minggu perencanaan',
  'demandAnt.pub.none': 'belum dipublikasikan',
  'demandAnt.pub.publishedSame': 'dipublikasikan; angka hari ini sama',
  'demandAnt.pub.publishedChanged_other':
    'dipublikasikan; {{count}} pemasok × material berbeda dari angka hari ini',
  'demandAnt.pub.sampleSeed': 'Publikasi contoh, dihitung dari data contoh pada {{date}}',
  'demandAnt.pub.published': 'Terakhir dipublikasikan {{date}}',
  'demandAnt.pub.unattributed':
    'tidak tercatat atas nama seseorang (tidak ada yang masuk dengan nama)',
  'demandAnt.publish.button': 'Publikasikan demand anticipation (DA) · {{week}}',
  'demandAnt.publish.confirmTitle': 'Publikasikan demand anticipation (DA)',
  'demandAnt.publish.confirmBody':
    'Ini mencatat demand anticipation minggu perencanaan {{week}} ({{dates}}) pada angka hari ini, untuk setiap pemasok × material.',
  'demandAnt.publish.confirmChanged_other':
    '{{count}} pemasok × material berbeda dari angka yang dipublikasikan untuk minggu ini.',
  'demandAnt.publish.confirmKept':
    'Publikasi sebelumnya untuk minggu ini tetap tercatat; yang baru yang berlaku. Tidak ada yang dikirim ke SAP atau pemasok.',
  'demandAnt.publish.cancel': 'Batal',
  'demandAnt.publish.confirm': 'Publikasikan',
  'demandAnt.publish.done': 'Demand anticipation dipublikasikan untuk {{week}}',
  'demandAnt.publish.failed': 'Demand anticipation tidak dapat dipublikasikan',
  'demandAnt.agree.legend': 'Pemasok setuju menerima sisa setelah horizon',
  'demandAnt.agree.help':
    'Kesepakatan tetap tercatat sampai Anda mengubahnya. Hanya baris baru, atau baris yang Anda hapus centangnya, yang perlu keputusan.',
  'demandAnt.agree.option': '{{qty}} ke {{outside}}, bukan {{last}}',
  'demandAnt.agree.summary': '{{carried}} kesepakatan berlanjut · {{asked}} perlu diputuskan',
  'demandAnt.agree.standing': 'Disepakati {{date}}',
  'demandAnt.agree.isNew': 'Baru minggu ini: belum ada kesepakatan',
  'demandAnt.agree.changed': 'Berubah sejak {{date}}: sebelumnya {{qty}}',
  'demandAnt.filter.week': 'Minggu perencanaan',
  'demandAnt.filter.supplier': 'Pemasok',
  'demandAnt.filter.material': 'Material',
  'demandAnt.filter.all': 'Semua',
  'demandAnt.filter.clear': 'Hapus filter',
  'demandAnt.empty.title': 'Tidak ada demand anticipation untuk ditampilkan',
  'demandAnt.empty.body': 'Tidak ada pemasok dengan LTP pada versi prakiraan saat ini.',
  'demandAnt.empty.filtered': 'Tidak ada pemasok × material yang cocok dengan filter ini.',
  'demandAnt.card.share': 'Bagian {{pct}}',
  'demandAnt.card.noStock': 'Tidak ada catatan stok PTI di SAP: pemeriksaan menghitung stok 0.',
  'demandAnt.card.showWeeks': 'Tampilkan minggu',
  'demandAnt.card.hideWeeks': 'Sembunyikan minggu',
  'demandAnt.grid.corner': 'Minggu',
  'demandAnt.row.carriedFrom': '{{qty}} dari {{week}}',
  'demandAnt.row.carryPending': '{{qty}} tertunda (dihitung mulai minggu perencanaan berikutnya)',
  'demandAnt.row.absorbedCell': '−{{qty}} pasokan di atas demand anticipation',
  'demandAnt.published': 'Dipublikasikan',
  'demandAnt.horizon': 'Horizon',
  'demandAnt.publishedParts':
    'Dipublikasikan {{date}}: LTP {{ltp}}, safety order {{safety}}, carry-over {{carried}}',
  'demandAnt.noChange': 'tidak berubah',
  'demandAnt.wouldBeHelp':
    'Jika dihitung ulang: angka hari ini di samping angka yang dipublikasikan, sebagai informasi saja.',
  'demandAnt.check.title': 'Rencana vs eksekusi',
  'demandAnt.check.sourceSample': '{{week}} · publikasi contoh {{date}}',
  'demandAnt.check.sourcePublished': '{{week}} · dipublikasikan {{date}}',
  'demandAnt.check.sourceToday': '{{week}} · angka hari ini, belum dipublikasikan',
  'demandAnt.check.horizon': 'Horizon (lead time)',
  'demandAnt.check.horizonWeeks_other': '{{count}} minggu',
  'demandAnt.check.totalDa': 'Total demand anticipation',
  'demandAnt.check.ropOrder': 'ROP Order',
  'demandAnt.check.ropParts': '(cycle stock {{cycle}} + safety order {{safety}})',
  'demandAnt.check.supply.totalOspo': 'Total OSPO',
  'demandAnt.check.supply.sohOspoOsprPr': 'SOH + OSPO + OSPR + PR',
  'demandAnt.check.supply.ospoOsprPr': 'OSPO + OSPR + PR',
  'demandAnt.check.supplyParts.sohOspoOsprPr': '({{soh}} + {{ospo}} + {{ospr}} + {{pr}})',
  'demandAnt.check.supplyParts.ospoOsprPr': '({{ospo}} + {{ospr}} + {{pr}})',
  'demandAnt.check.mrpParts': 'SOH {{soh}} · OSPR {{ospr}} · PR {{pr}}',
  'demandAnt.check.mrpContext': 'Elemen MRP SAP (konteks, tidak masuk pemeriksaan)',
  'demandAnt.check.gap': 'Selisih',
  'demandAnt.check.result': 'Hasil',
  'demandAnt.check.balanced': 'Seimbang',
  'demandAnt.check.surplus': 'Kelebihan terhadap rencana: {{qty}} diserap di {{week}}',
  'demandAnt.check.surplusPartly':
    'Kelebihan terhadap rencana: {{qty}} diserap di {{week}}; {{left}} melebihi yang dapat ditampung minggu itu',
  'demandAnt.check.shortfall': 'Kekurangan terhadap rencana: {{qty}}',
  'demandAnt.check.additionalPo': 'PO tambahan',
  // BL-481b — kuantitas PR dari ROP Order, komponennya, dan tahap "dalam perjalanan".
  'demandAnt.check.prRecommendation': 'Rekomendasi PR (ROP Order yang menentukan)',
  'demandAnt.check.prParts':
    '({{rop}} + process order {{process}} − stok {{soh}} − PO terbuka {{ospo}} − dalam perjalanan {{incoming}} − PR terbuka {{ospr}})',
  'demandAnt.check.processOrder': 'Process order',
  'demandAnt.check.openPr': 'PR terbuka',
  'demandAnt.check.notAvailable': 'Tidak tersedia',
  'demandAnt.check.incoming': 'Call-off dalam perjalanan',
  'demandAnt.check.stage.notConfirmed': 'Belum dikonfirmasi',
  'demandAnt.check.stage.confirmedNotSent': 'Dikonfirmasi, belum dikirim',
  'demandAnt.check.stage.sent': 'Dikirim',
  'demandAnt.check.stage.waitingQc': 'Menunggu QC',
  'demandAnt.check.overduePart': '{{qty}} terlambat',
  'demandAnt.check.qualityHoldPart': '{{qty}} ditahan QC',
  'demandAnt.check.overdue': 'terlambat',
  'demandAnt.check.inProduction': 'Dalam produksi: {{qty}} (dilaporkan {{date}})',
  'demandAnt.check.inProductionNone': 'Dalam produksi: belum ada laporan pemasok.',
  'demandAnt.carry.label': 'Call-off {{week}}',
  'demandAnt.carry.parts': '{{callOff}} di-call-off, sisa {{remainder}}',
  'demandAnt.carry.none': 'tidak ada sisa untuk dipindah',
  'demandAnt.carry.lastWeek': '{{qty}} dipindah ke {{week}} (minggu terakhir horizon)',
  'demandAnt.carry.firstOutside':
    '{{qty}} dipindah ke {{week}} (minggu pertama setelah horizon, pemasok setuju)',
  'demandAnt.flag.LEAD_TIME_MISSING':
    'Tidak ada lead time tercatat untuk pemasok × material ini: horizon {{weeks}} minggu sampai ada.',
  'demandAnt.flag.NO_STOCK_RECORD': 'Tidak ada catatan stok PTI: SOH dihitung 0.',
  'demandAnt.flag.OSPO_FROM_STORE':
    'Minggu sebelumnya belum dipublikasikan: OSPO dimulai dari kuantitas PO terbuka yang belum di-call-off.',
  'demandAnt.flag.OSPR_NOT_AVAILABLE':
    'OSPR dihitung 0: permintaan pembelian di hub tidak memuat kode material.',
  'demandAnt.flag.PROCESS_ORDER_NOT_AVAILABLE':
    'Process order tidak tersedia: SAP belum mengirimkannya, jadi dihitung 0.',
  'demandAnt.flag.CARRY_LIMIT_NO_SALES_ORDERS':
    'Batas pemindahan sisa tidak diterapkan: hub tidak menyimpan kuantitas pesanan penjualan per pemasok × material (A8b).',
  'demandAnt.flag.CARRY_OVER_LIMIT': '{{qty}} di atas batas pemindahan sisa tidak dipindah.',
  // BL-481a (CLO-7) — safety order DA minggu 1.
  'demandAnt.safety.title': 'Safety order, minggu 1',
  'demandAnt.safety.calculated': 'Dihitung {{calculated}}',
  'demandAnt.safety.diff': 'Dihitung {{calculated}}, dipakai {{used}}',
  'demandAnt.safety.reason': 'Alasan: {{reason}}',
  'demandAnt.safety.inputLabel': 'Safety order yang dipakai di minggu 1',
  'demandAnt.safety.reasonLabel': 'Alasan',
  'demandAnt.safety.reasonPlaceholder': 'Alasan diubah atau dihapus',
  'demandAnt.safety.save': 'Simpan safety order',
  'demandAnt.safety.onlyCurrent': 'Hanya minggu perencanaan saat ini yang dapat diubah.',
  'demandAnt.safety.history': 'Safety order dalam 4 minggu perencanaan terbit terakhir',
  'demandAnt.safety.notPublished': 'belum diterbitkan',
  'demandAnt.safety.refusal.reason': 'Safety order yang diubah atau dihapus memerlukan alasan.',
  'demandAnt.safety.refusal.negative': 'Safety order tidak boleh negatif.',
  'demandAnt.safety.refusal.number': 'Masukkan angka untuk safety order.',
  'demandAnt.safety.refusal.decimal':
    'Material ini dihitung dalam satuan buah: masukkan bilangan bulat.',
  'demandAnt.safety.refusal.week':
    'Pilihan safety order hanya dapat diubah untuk minggu perencanaan saat ini yang tampil.',
  'demandAnt.safety.refusal.noPlan':
    'Tidak ada rencana demand anticipation untuk pemasok dan material ini pada minggu ini.',
  'demandAnt.safety.refusal.failed': 'Safety order tidak dapat disimpan.',
  'demandAnt.tab.thisWeek': 'Minggu ini',
  'demandAnt.tab.consumption': 'Catat pemakaian'
};
