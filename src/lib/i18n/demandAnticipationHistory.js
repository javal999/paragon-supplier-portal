// Demand anticipation history i18n fragment (DRC-3 / BL-189, with the DRC-5 /
// BL-191 adjustment, SC-HUB-DA-ROP-CALLOFF-REQUIREMENTS-2026-10).
// Namespace: daHist.*
//
// TL-D1 (BL-233, supersedes CAP-D10) — the figure's label is "Demand
// anticipation (DA)" in EN and ID; TL-D8 — the carried quantity is
// "Carry-over". The CSV headers use the same words as the screen (TL-D10).

/** @type {Record<string, string>} */
export const demandAnticipationHistoryEn = {
  // BL-268 (PEX-6) — versions, causes and compare.
  'daHist.version': 'Version {{version}}',
  'daHist.causes': 'Changed since the previous version:',
  'daHist.row.before': 'Before (previous version)',
  'daHist.compare.pick': 'Compare this version',
  'daHist.compare.pickSecond':
    'Version {{version}} picked. Pick a second version of the same supplier and material to compare.',
  'daHist.compare.title': 'Compare versions',
  'daHist.compare.clear': 'Clear comparison',
  'daHist.compare.version': 'Version {{version}} ({{week}})',
  'daHist.compare.difference': 'Difference',
  'daHist.compare.same': 'same',
  'daHist.compare.causesOf': 'Cause of version {{version}}:',
  'daHist.compare.noCause':
    'Version {{version}} stores no cause: no input change that moved DA was recorded.',
  'daHist.compare.safety':
    'Version {{version}} safety order: Calculated {{calculated}}, used {{used}}',
  'daHist.subtitle':
    'Every demand anticipation publication, with who published it, each week’s figure and its parts, and the rules version it was calculated with. Read only: Material Planning, Procurement and Finance audit it here.',
  'daHist.asOf': 'As of',
  'daHist.back': 'Back to Demand anticipation',
  'daHist.openHistory': 'Publication history',
  'daHist.supplier.title': 'Not available to suppliers',
  'daHist.supplier.body':
    'The demand anticipation history is PTI’s own plan; suppliers do not see it.',
  'daHist.filter.supplier': 'Supplier',
  'daHist.filter.material': 'Material',
  'daHist.filter.from': 'Planning week from',
  'daHist.filter.to': 'Planning week to',
  'daHist.filter.all': 'All',
  'daHist.filter.clear': 'Clear filters',
  'daHist.filter.range':
    'Showing planning weeks {{from}} to {{to}} ({{weeks}} weeks back by default).',
  // U-21 (BL-250) — the range holds one published planning week.
  'daHist.filter.rangeOnly':
    'Showing {{week}}, the only published week. The default range is {{weeks}} weeks back.',
  'daHist.export': 'Export CSV',
  'daHist.count_one': '{{count}} published figure',
  'daHist.count_other': '{{count}} published figures',
  'daHist.status.inForce': 'In force',
  'daHist.status.superseded': 'Superseded by {{id}}',
  'daHist.publishedAt': 'Published {{date}}',
  'daHist.by': 'by',
  'daHist.unattributed': 'not attributed to a person',
  'daHist.sampleSeed': 'Sample publication, computed from the sample data',
  'daHist.rulesVersion': 'Rules version',
  'daHist.planningWeek': 'Planning week',
  'daHist.fact.carriedTo': 'Carried to {{week}}',
  'daHist.fact.notCarried': 'Nothing carried',
  'daHist.fact.agreed.yes': 'Yes',
  'daHist.fact.agreed.no': 'No',
  'daHist.col.week': 'Week',
  // BL-481b — the difference between total DA and open PO is information;
  // ROP Order decides the new order.
  'daHist.againstPlan': 'Against the plan',
  'daHist.shortage': 'Shortage against the plan: {{qty}}',
  'daHist.surplus': 'Surplus against the plan: {{qty}}',
  'daHist.balanced': 'Balanced against the plan',
  'daHist.prRecommendation': 'PR recommendation (ROP Order decides)',
  'daHist.ropOrderDecides': 'ROP Order decides the new order.',
  'daHist.carriedFrom': '{{qty}} from {{week}}',
  'daHist.adjust.title': 'Adjusted by delayed call-offs (LTP dropped)',
  'daHist.adjust.row':
    '{{number}}: {{qty}} moved {{from}} → {{to}}; proposed {{proposedAt}}, approved by the supplier {{approvedAt}}',
  'daHist.empty.title': 'No publication',
  'daHist.empty.body': 'No demand anticipation has been published yet.',
  'daHist.empty.filtered': 'No publication matches these filters.',
  // CSV header (DA_HISTORY_CSV_COLUMNS order).
  'daHist.csv.publicationId': 'Publication',
  'daHist.csv.publishedAt': 'Published at',
  'daHist.csv.publishedBy': 'Published by',
  'daHist.csv.status': 'Status',
  'daHist.csv.planningWeek': 'Planning week',
  'daHist.csv.supplierId': 'Supplier ID',
  'daHist.csv.supplierName': 'Supplier',
  'daHist.csv.materialCode': 'Material',
  'daHist.csv.week': 'Week',
  'daHist.csv.ltp': 'LTP',
  'daHist.csv.safety': 'Safety order',
  'daHist.csv.carriedIn': 'Carry-over',
  'daHist.csv.carriedFrom': 'Carried from',
  'daHist.csv.demandAnticipation': 'Demand anticipation (DA)',
  'daHist.csv.demandAnticipationInForce': 'Demand anticipation (DA) after the check',
  'daHist.csv.ospo': 'OSPO',
  'daHist.csv.additionalPo': 'Shortage against the plan',
  'daHist.csv.callOff': 'Call-offs this week',
  'daHist.csv.remainder': 'Remainder',
  'daHist.csv.carriedTo': 'Carried to',
  'daHist.csv.agreedFirstOutside': 'Supplier agreed outside the horizon',
  'daHist.csv.rulesVersion': 'Rules version'
};

/** @type {Record<string, string>} */
export const demandAnticipationHistoryId = {
  // BL-268 (PEX-6) — versions, causes and compare.
  'daHist.version': 'Versi {{version}}',
  'daHist.causes': 'Berubah sejak versi sebelumnya:',
  'daHist.row.before': 'Sebelum (versi sebelumnya)',
  'daHist.compare.pick': 'Bandingkan versi ini',
  'daHist.compare.pickSecond':
    'Versi {{version}} dipilih. Pilih versi kedua dari pemasok dan material yang sama untuk dibandingkan.',
  'daHist.compare.title': 'Bandingkan versi',
  'daHist.compare.clear': 'Hapus perbandingan',
  'daHist.compare.version': 'Versi {{version}} ({{week}})',
  'daHist.compare.difference': 'Selisih',
  'daHist.compare.same': 'sama',
  'daHist.compare.causesOf': 'Penyebab versi {{version}}:',
  'daHist.compare.noCause':
    'Versi {{version}} tidak menyimpan penyebab: tidak ada perubahan input yang menggeser DA tercatat.',
  'daHist.compare.safety':
    'Safety order versi {{version}}: Dihitung {{calculated}}, dipakai {{used}}',
  'daHist.subtitle':
    'Setiap publikasi demand anticipation, dengan siapa yang memublikasikan, angka tiap minggu beserta komponennya, dan versi aturan yang dipakai menghitungnya. Hanya baca: Material Planning, Procurement, dan Finance mengauditnya di sini.',
  'daHist.asOf': 'Per',
  'daHist.back': 'Kembali ke Demand anticipation',
  'daHist.openHistory': 'Riwayat publikasi',
  'daHist.supplier.title': 'Tidak tersedia untuk pemasok',
  'daHist.supplier.body':
    'Riwayat demand anticipation adalah rencana PTI sendiri; pemasok tidak melihatnya.',
  'daHist.filter.supplier': 'Pemasok',
  'daHist.filter.material': 'Material',
  'daHist.filter.from': 'Minggu perencanaan dari',
  'daHist.filter.to': 'Minggu perencanaan sampai',
  'daHist.filter.all': 'Semua',
  'daHist.filter.clear': 'Hapus filter',
  'daHist.filter.range':
    'Menampilkan minggu perencanaan {{from}} sampai {{to}} (bawaan {{weeks}} minggu ke belakang).',
  'daHist.filter.rangeOnly':
    'Menampilkan {{week}}, satu-satunya minggu yang dipublikasikan. Rentang bawaan {{weeks}} minggu ke belakang.',
  'daHist.export': 'Ekspor CSV',
  'daHist.count_other': '{{count}} angka terpublikasi',
  'daHist.status.inForce': 'Berlaku',
  'daHist.status.superseded': 'Digantikan oleh {{id}}',
  'daHist.publishedAt': 'Dipublikasikan {{date}}',
  'daHist.by': 'oleh',
  'daHist.unattributed': 'tidak diatribusikan ke seseorang',
  'daHist.sampleSeed': 'Publikasi contoh, dihitung dari data contoh',
  'daHist.rulesVersion': 'Versi aturan',
  'daHist.planningWeek': 'Minggu perencanaan',
  'daHist.fact.carriedTo': 'Dipindahkan ke {{week}}',
  'daHist.fact.notCarried': 'Tidak ada yang dipindahkan',
  'daHist.fact.agreed.yes': 'Ya',
  'daHist.fact.agreed.no': 'Tidak',
  'daHist.col.week': 'Minggu',
  // BL-481b — selisih total DA dan PO terbuka adalah informasi; ROP Order yang menentukan pesanan baru.
  'daHist.againstPlan': 'Terhadap rencana',
  'daHist.shortage': 'Kekurangan terhadap rencana: {{qty}}',
  'daHist.surplus': 'Kelebihan terhadap rencana: {{qty}}',
  'daHist.balanced': 'Seimbang terhadap rencana',
  'daHist.prRecommendation': 'Rekomendasi PR (ROP Order yang menentukan)',
  'daHist.ropOrderDecides': 'ROP Order yang menentukan pesanan baru.',
  'daHist.carriedFrom': '{{qty}} dari {{week}}',
  'daHist.adjust.title': 'Disesuaikan oleh call-off yang ditunda (LTP turun)',
  'daHist.adjust.row':
    '{{number}}: {{qty}} dipindahkan {{from}} → {{to}}; diusulkan {{proposedAt}}, disetujui pemasok {{approvedAt}}',
  'daHist.empty.title': 'Belum ada publikasi',
  'daHist.empty.body': 'Belum ada demand anticipation yang dipublikasikan.',
  'daHist.empty.filtered': 'Tidak ada publikasi yang cocok dengan filter ini.',
  'daHist.csv.publicationId': 'Publikasi',
  'daHist.csv.publishedAt': 'Waktu publikasi',
  'daHist.csv.publishedBy': 'Dipublikasikan oleh',
  'daHist.csv.status': 'Status',
  'daHist.csv.planningWeek': 'Minggu perencanaan',
  'daHist.csv.supplierId': 'ID pemasok',
  'daHist.csv.supplierName': 'Pemasok',
  'daHist.csv.materialCode': 'Material',
  'daHist.csv.week': 'Minggu',
  'daHist.csv.ltp': 'LTP',
  'daHist.csv.safety': 'Safety order',
  'daHist.csv.carriedIn': 'Carry-over',
  'daHist.csv.carriedFrom': 'Dipindahkan dari',
  'daHist.csv.demandAnticipation': 'Demand anticipation (DA)',
  'daHist.csv.demandAnticipationInForce': 'Demand anticipation (DA) setelah pemeriksaan',
  'daHist.csv.ospo': 'OSPO',
  'daHist.csv.additionalPo': 'Kekurangan terhadap rencana',
  'daHist.csv.callOff': 'Call-off minggu ini',
  'daHist.csv.remainder': 'Sisa',
  'daHist.csv.carriedTo': 'Dipindahkan ke',
  'daHist.csv.agreedFirstOutside': 'Pemasok setuju di luar horizon',
  'daHist.csv.rulesVersion': 'Versi aturan'
};
