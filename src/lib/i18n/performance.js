// Calculated-performance i18n fragment. Namespace: perf.*
//
// REQUIREMENTS REQ-E10-01 (CFOT and OTIF), CR-17 (target status) and
// REQ-E07-02 BR-07 (rejections count in the assessment). Business language
// only (SC-04): the screen says what was measured and over how many records,
// never which rule id decided it.

/** @type {Record<string, string>} */
export const performanceEn = {
  'perf.otif': 'On time and in full',
  'perf.cfot': 'CFOT, confirmed for the requested date',
  // BL-477 — the basis of this measure: confirmed for the requested date ÷
  // requested, so it is not read as Supplier reliability's delivered-on-the-
  // confirmed-date measure (by PO line, 13 or 26 weeks).
  'perf.cfot.basis.30d': 'Confirmed for the requested date ÷ requested, by quantity, last 30 days.',
  'perf.cfot.basis.90d': 'Confirmed for the requested date ÷ requested, by quantity, last 90 days.',
  'perf.cfot.basis.ytd': 'Confirmed for the requested date ÷ requested, by quantity, this year.',
  'perf.reliabilityLink': 'Plan-change measures behind the weekly plan',
  'perf.grade': 'Grade',
  'perf.target': 'Target {{target}}%',
  'perf.gradeBands': 'Grades from the score: {{bands}}',
  'perf.sampleColumns': 'On-time delivery rate, reply speed and invoice match are sample figures.',
  'perf.noMeasured': 'Nothing measured in this period yet.',
  // BL-53 — no target is stated while the baseline is measured (BL-19).
  'perf.measuredCallOffs_one':
    'From {{count}} delivery due in this period · baseline period, no target',
  'perf.measuredCallOffs_other':
    'From {{count}} deliveries due in this period · baseline period, no target',
  'perf.measuredRequests_one': 'From {{count}} call-off or order line requested in this period',
  'perf.measuredRequests_other': 'From {{count}} call-offs or order lines requested in this period',
  'perf.rejectionsCount_one': '{{count}} rejection counts against the score',
  'perf.rejectionsCount_other': '{{count}} rejections count against the score',
  'perf.rejectionsSplit': 'Orders rejected: {{orders}} · call-offs rejected: {{callOffs}}',
  'perf.calculated': 'Calculated from deliveries and orders in this hub',
  'perf.period.30d': 'Last 30 days',
  'perf.period.90d': 'Last 90 days',
  'perf.period.ytd': 'This year',
  'perf.periodLabel': 'Period',
  'perf.pendingCount_one': '{{count}} delivery in this period has no result yet',
  'perf.pendingCount_other': '{{count}} deliveries in this period have no result yet',

  // Material B3 (MR-2) — weekly update compliance and the 13-week strip.
  'perf.compliance.title': 'Update compliance',
  'perf.compliance.value': 'Update compliance {{pct}}%',
  'perf.compliance.definition':
    'Share of the last 13 weekly stock updates made on time: every assigned material updated before the weekly cutoff or, for a supplier whose system is connected, a successful sync on every working day. The first 4 weeks after the first material is assigned are not counted.',
  'perf.compliance.stripLabel': 'Last 13 weeks, oldest first',
  'perf.compliance.weekLabel': 'Week ending {{date}}: {{state}}',
  'perf.compliance.week.compliant': 'Updated on time',
  'perf.compliance.week.missed': 'Missed',
  'perf.compliance.week.notCounted': 'Not counted',
  'perf.compliance.weightPrefix': 'Counts for',
  'perf.compliance.weightSuffix': 'of the overall score.',
  'perf.compliance.notInScore': 'Not part of the overall score until 4 weeks are counted.',

  // BL-53 — the KPI definitions (BL-19): what the hub computes, not a policy.
  'perf.kpi.title': 'How these measures are calculated',
  'perf.kpi.intro':
    'PTI and the supplier see the same definitions. They state what the hub calculates today, so either side can reproduce a figure.',
  'perf.kpi.col.measure': 'Measure',
  'perf.kpi.q.window': 'Delivery window',
  'perf.kpi.q.early': 'Early deliveries',
  'perf.kpi.q.grain': 'Grain',
  'perf.kpi.q.dateChange': 'When a date changes',
  'perf.kpi.q.inFull': 'In full',
  'perf.kpi.q.target': 'Target',
  'perf.kpi.target.baseline': 'Baseline period — no target yet',
  'perf.kpi.target.baselineHint':
    'Targets are set from the baseline after {{months}} months of measurement.',
  'perf.kpi.otif.window':
    'On time: received on or before the agreed date. A goods receipt counts only if it arrives no more than {{early}} days before that date and no more than {{match}} days after it. Nothing received {{grace}} days after the date: missed, even if the supplier sent a notice of dispatch. Before then: no result yet, and not counted.',
  'perf.kpi.otif.early':
    'A receipt on an earlier date the Material Planner team confirmed counts as on time. Without that confirmation, a receipt counts as on time up to {{early}} days early; earlier than that does not count.',
  'perf.kpi.otif.grain':
    'Per call-off: every delivery of the call-off must be on time and in full. The percentage is of the call-offs due in the period that have a result. A notice of dispatch alone is not a result, and it does not stop a delivery counting as missed.',
  'perf.kpi.otif.dateChange':
    'Only a date both sides agreed counts. A new date the supplier confirmed applies once it is accepted (automatically within tolerance, or by the planner); while it waits for the planner, the date agreed before applies. A planner’s change to the need date applies only once the supplier confirms it; until then, the date both sides last agreed applies.',
  'perf.kpi.otif.inFull':
    'Every goods receipt counted for the delivery is added together and must reach the agreed quantity. Two partial receipts add up.',
  'perf.kpi.cfot.window':
    'The requested date is the need date of PTI’s latest release or change. A call-off is measured on that date: the quantity confirmed for the requested date or earlier, divided by the quantity requested, never above 100%. A PO without released call-offs is measured line by line the same way against its requested delivery date.',
  'perf.kpi.cfot.early':
    'Only the supplier’s answer counts, not delivery. A confirmation for an earlier date counts in full; a later date counts 0. A late delivery lowers OTIF, not CFOT.',
  'perf.kpi.cfot.grain':
    'Per call-off, or per purchase-order line when the PO has no released call-offs. A period takes the call-offs and orders whose requested date falls in it. The supplier figure is weighted by quantity; when the requests use more than one unit, such as pieces and kg, it is the plain average of the percentages per call-off or PO line.',
  'perf.kpi.cfot.dateChange':
    'PTI’s latest release or change sets the request; accepting the supplier’s later date does not change it, so that quantity still counts 0. The supplier’s latest answer counts, also while it waits for PTI. While a delay PTI asked for after an LTP drop waits for the supplier’s answer, the quantity the supplier last confirmed for the current need date counts. A counter-offer PTI sends back is left out until its new answer deadline; after that deadline it counts 0 until the supplier answers, and the new answer then counts as normal. A sample PO with no stored answer uses its confirmed quantity and confirmed delivery date.',
  'perf.kpi.cfot.inFull':
    'A rejected call-off, and one with no answer after its confirmation deadline, counts 0; one still inside its deadline is left out. An answer that comes after the deadline counts from when it arrives. Drafts and dismissed drafts are left out. A call-off the hub confirmed itself after a PO On Hold is left out until PTI changes it. Goods receipts play no part.'
};

/** @type {Record<string, string>} */
export const performanceId = {
  'perf.otif': 'Tepat waktu dan tepat jumlah',
  'perf.cfot': 'CFOT, dikonfirmasi untuk tanggal yang diminta',
  'perf.cfot.basis.30d':
    'Dikonfirmasi untuk tanggal yang diminta ÷ diminta, menurut jumlah, 30 hari terakhir.',
  'perf.cfot.basis.90d':
    'Dikonfirmasi untuk tanggal yang diminta ÷ diminta, menurut jumlah, 90 hari terakhir.',
  'perf.cfot.basis.ytd':
    'Dikonfirmasi untuk tanggal yang diminta ÷ diminta, menurut jumlah, tahun berjalan.',
  'perf.reliabilityLink': 'Ukuran perubahan rencana di balik rencana mingguan',
  'perf.grade': 'Peringkat',
  'perf.target': 'Target {{target}}%',
  'perf.gradeBands': 'Peringkat dari skor: {{bands}}',
  'perf.sampleColumns':
    'Tingkat pengiriman tepat waktu, kecepatan balasan, dan kecocokan faktur adalah data contoh.',
  'perf.noMeasured': 'Belum ada yang terukur pada periode ini.',
  'perf.measuredCallOffs_other':
    'Dari {{count}} pengiriman yang jatuh tempo pada periode ini · periode dasar, belum ada target',
  'perf.measuredRequests_other':
    'Dari {{count}} call-off atau baris pesanan yang diminta pada periode ini',
  'perf.rejectionsCount_other': '{{count}} penolakan mengurangi skor',
  'perf.rejectionsSplit': 'Pesanan ditolak: {{orders}} · call-off ditolak: {{callOffs}}',
  'perf.calculated': 'Dihitung dari pengiriman dan pesanan di hub ini',
  'perf.period.30d': '30 hari terakhir',
  'perf.period.90d': '90 hari terakhir',
  'perf.period.ytd': 'Tahun berjalan',
  'perf.periodLabel': 'Periode',
  'perf.pendingCount_other': '{{count}} pengiriman pada periode ini belum ada hasilnya',

  // Material B3 (MR-2) — kepatuhan pembaruan mingguan dan strip 13 minggu.
  'perf.compliance.title': 'Kepatuhan pembaruan',
  'perf.compliance.value': 'Kepatuhan pembaruan {{pct}}%',
  'perf.compliance.definition':
    'Porsi dari 13 pembaruan stok mingguan terakhir yang tepat waktu: setiap material yang ditugaskan diperbarui sebelum batas waktu mingguan atau, untuk pemasok yang sistemnya terhubung, sinkronisasi berhasil di setiap hari kerja. 4 minggu pertama setelah material pertama ditugaskan tidak dihitung.',
  'perf.compliance.stripLabel': '13 minggu terakhir, dari yang terlama',
  'perf.compliance.weekLabel': 'Minggu berakhir {{date}}: {{state}}',
  'perf.compliance.week.compliant': 'Diperbarui tepat waktu',
  'perf.compliance.week.missed': 'Terlewat',
  'perf.compliance.week.notCounted': 'Tidak dihitung',
  'perf.compliance.weightPrefix': 'Berbobot',
  'perf.compliance.weightSuffix': 'dari skor keseluruhan.',
  'perf.compliance.notInScore': 'Belum masuk skor keseluruhan sampai 4 minggu terhitung.',

  'perf.kpi.title': 'Cara ukuran ini dihitung',
  'perf.kpi.intro':
    'PTI dan pemasok melihat definisi yang sama. Definisi ini menyatakan apa yang dihitung hub saat ini, sehingga kedua pihak dapat menghitung ulang setiap angka.',
  'perf.kpi.col.measure': 'Ukuran',
  'perf.kpi.q.window': 'Jendela pengiriman',
  'perf.kpi.q.early': 'Pengiriman lebih awal',
  'perf.kpi.q.grain': 'Tingkat pengukuran',
  'perf.kpi.q.dateChange': 'Bila tanggal berubah',
  'perf.kpi.q.inFull': 'Tepat jumlah',
  'perf.kpi.q.target': 'Target',
  'perf.kpi.target.baseline': 'Periode dasar — belum ada target',
  'perf.kpi.target.baselineHint':
    'Target ditetapkan dari periode dasar setelah {{months}} bulan pengukuran.',
  'perf.kpi.otif.window':
    'Tepat waktu: diterima pada atau sebelum tanggal yang disepakati. Penerimaan barang dihitung hanya bila tiba tidak lebih dari {{early}} hari sebelum tanggal itu dan tidak lebih dari {{match}} hari setelahnya. Tidak ada yang diterima {{grace}} hari setelah tanggal itu: terlewat, meskipun pemasok sudah mengirim pemberitahuan pengiriman. Sebelum itu: belum ada hasil, dan tidak dihitung.',
  'perf.kpi.otif.early':
    'Penerimaan pada tanggal lebih awal yang dikonfirmasi tim Material Planner dihitung tepat waktu. Tanpa konfirmasi itu, penerimaan dihitung tepat waktu hingga {{early}} hari lebih awal; yang lebih awal dari itu tidak dihitung.',
  'perf.kpi.otif.grain':
    'Per call-off: setiap pengiriman call-off harus tepat waktu dan tepat jumlah. Persentasenya dari call-off yang jatuh tempo pada periode ini dan sudah ada hasilnya. Pemberitahuan pengiriman saja bukan hasil, dan tidak mencegah pengiriman dihitung terlewat.',
  'perf.kpi.otif.dateChange':
    'Hanya tanggal yang disepakati kedua pihak yang dihitung. Tanggal baru yang dikonfirmasi pemasok berlaku setelah diterima (otomatis dalam toleransi, atau oleh perencana); selama menunggu perencana, tanggal yang disepakati sebelumnya berlaku. Perubahan tanggal kebutuhan oleh perencana baru berlaku setelah pemasok mengonfirmasinya; sampai saat itu, tanggal terakhir yang disepakati kedua pihak berlaku.',
  'perf.kpi.otif.inFull':
    'Semua penerimaan barang yang dihitung untuk pengiriman itu dijumlahkan dan harus mencapai jumlah yang disepakati. Dua penerimaan sebagian dijumlahkan.',
  'perf.kpi.cfot.window':
    'Tanggal yang diminta adalah tanggal kebutuhan pada rilis atau perubahan terakhir PTI. Call-off diukur pada tanggal itu: jumlah yang dikonfirmasi untuk tanggal yang diminta atau sebelumnya, dibagi jumlah yang diminta, tidak pernah lebih dari 100%. PO tanpa call-off yang dirilis diukur per baris dengan cara yang sama terhadap tanggal pengiriman yang diminta.',
  'perf.kpi.cfot.early':
    'Hanya jawaban pemasok yang dihitung, bukan pengiriman. Konfirmasi untuk tanggal lebih awal dihitung penuh; tanggal lebih lambat dihitung 0. Pengiriman terlambat menurunkan OTIF, bukan CFOT.',
  'perf.kpi.cfot.grain':
    'Per call-off, atau per baris pesanan pembelian bila PO tidak memiliki call-off yang dirilis. Suatu periode mencakup call-off dan pesanan yang tanggal dimintanya jatuh di dalamnya. Angka pemasok ditimbang menurut jumlah; bila permintaan memakai lebih dari satu satuan, seperti pcs dan kg, angkanya adalah rata-rata biasa dari persentase per call-off atau baris PO.',
  'perf.kpi.cfot.dateChange':
    'Rilis atau perubahan terakhir PTI menetapkan permintaan; menerima tanggal lebih lambat dari pemasok tidak mengubahnya, sehingga jumlah itu tetap dihitung 0. Jawaban terakhir pemasok dihitung, juga saat menunggu PTI. Selama penundaan yang diminta PTI karena LTP turun menunggu jawaban pemasok, jumlah yang terakhir dikonfirmasi pemasok untuk tanggal kebutuhan yang berlaku dihitung. Penawaran balik yang dikembalikan PTI dikeluarkan dari perhitungan sampai tenggat jawaban yang baru; setelah tenggat itu dihitung 0 sampai pemasok menjawab, dan jawaban barunya kemudian dihitung seperti biasa. PO contoh tanpa jawaban tersimpan memakai jumlah dan tanggal pengiriman yang dikonfirmasinya.',
  'perf.kpi.cfot.inFull':
    'Call-off yang ditolak, dan yang tidak dijawab sampai tenggat konfirmasinya, dihitung 0; yang masih dalam tenggatnya dikeluarkan dari perhitungan. Jawaban yang datang setelah tenggat dihitung sejak saat tiba. Draft dan draft yang dibatalkan dikeluarkan dari perhitungan. Call-off yang dikonfirmasi hub sendiri setelah PO On Hold dikeluarkan dari perhitungan sampai PTI mengubahnya. Penerimaan barang tidak lagi berperan.'
};
