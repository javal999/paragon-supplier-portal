// Strategic buffer and production limit i18n fragment (DRC-9a, DRC-9b, BL-195).
// Namespace: buffers.*
//
// Read-only figures on the PTI Capacity page. "LTP" and "Lebaran" are kept in
// both languages. Quantities and months are mono data, rendered through
// <Data>, never keyed.

/** @type {Record<string, string>} */
export const drcBuffersEn = {
  'buffers.provisional': 'Provisional: rule awaiting Material Planning ({{question}})',
  'buffers.fallback':
    'Fallback display only: the buffer definition is model A, on Safety stock targets (PSC-4).',
  'buffers.strategic.title': 'Strategic buffer, festive windows',
  'buffers.strategic.subtitle':
    'Strategic buffer = LTP − baseline, the baseline the average LTP of the {{months}} months before the festive window; never below 0. Read only: nothing is ordered from it.',
  'buffers.strategic.calendarNote':
    'Festive windows come from PTI’s demand-event calendar: Ramadan to Lebaran, by month. The calendar has no Chinese New Year yet, so CNY is not shown.',
  'buffers.strategic.festiveNote':
    'Where LTP Festive is uploaded for a material, a month’s buffer is LTP Festive − LTP A summed over the weeks it covers. Every other month and material uses LTP − baseline.',
  'buffers.strategic.fromFestive': 'LTP Festive − LTP A',
  'buffers.strategic.window': 'Ramadan {{year}} H: {{start}} to Lebaran {{eid}}',
  'buffers.strategic.col.supplier': 'Supplier',
  'buffers.strategic.col.material': 'Material',
  'buffers.strategic.col.month': 'Month',
  'buffers.strategic.baselineOf': 'Average of {{months}}',
  'buffers.strategic.noLtp': 'No LTP',
  'buffers.strategic.partial': 'LTP covers {{covered}} of {{days}} days',
  'buffers.strategic.baselineIncomplete':
    'Baseline incomplete: a month before the window has no LTP',
  'buffers.strategic.noWindow': 'No festive window in the LTP months',
  'buffers.strategic.loading': 'Loading the LTP…',
  'buffers.strategic.error': 'The LTP could not be loaded.',
  'buffers.strategic.empty': 'No supplier × material with LTP matches the filters.',
  // BL-482b (CLO-8) — protection buffer, one formula with Safety stock targets.
  'buffers.protection.title': 'Protection buffer',
  'buffers.protection.subtitle':
    'Protection buffer = max(0, average LTP B − average LTP A) over the lead-time weeks × cover weeks. Read only.',
  'buffers.protection.col.supplier': 'Supplier',
  'buffers.protection.col.material': 'Material',
  'buffers.protection.col.avgA': 'Average LTP A',
  'buffers.protection.col.avgB': 'Average LTP B',
  'buffers.protection.col.coverWeeks': 'Cover weeks',
  'buffers.protection.col.buffer': 'Protection buffer',
  'buffers.protection.notAvailable': 'Not available',
  'buffers.protection.switchedOff': 'Switched off',
  'buffers.protection.loading': 'Loading the protection buffer…',
  'buffers.protection.error': 'The protection buffer could not be loaded.',
  'buffers.protection.empty': 'No supplier × material matches the filters.'
};

/** @type {Record<string, string>} */
export const drcBuffersId = {
  'buffers.provisional': 'Sementara: aturan menunggu Material Planning ({{question}})',
  'buffers.fallback':
    'Hanya tampilan cadangan: definisi buffer adalah model A, di Safety stock targets (PSC-4).',
  'buffers.strategic.title': 'Strategic buffer, periode hari raya',
  'buffers.strategic.subtitle':
    'Strategic buffer = LTP − baseline, baseline adalah rata-rata LTP {{months}} bulan sebelum periode hari raya; tidak pernah di bawah 0. Hanya baca: tidak ada pesanan dari angka ini.',
  'buffers.strategic.calendarNote':
    'Periode hari raya diambil dari kalender event permintaan PTI: Ramadan sampai Lebaran, per bulan. Kalender belum memuat Imlek, jadi Imlek tidak ditampilkan.',
  'buffers.strategic.festiveNote':
    'Bila LTP Festive diunggah untuk suatu material, buffer satu bulan adalah LTP Festive − LTP A yang dijumlahkan selama minggu yang dicakupnya. Bulan dan material lain memakai LTP − baseline.',
  'buffers.strategic.fromFestive': 'LTP Festive − LTP A',
  'buffers.strategic.window': 'Ramadan {{year}} H: {{start}} sampai Lebaran {{eid}}',
  'buffers.strategic.col.supplier': 'Pemasok',
  'buffers.strategic.col.material': 'Material',
  'buffers.strategic.col.month': 'Bulan',
  'buffers.strategic.baselineOf': 'Rata-rata {{months}}',
  'buffers.strategic.noLtp': 'Tidak ada LTP',
  'buffers.strategic.partial': 'LTP mencakup {{covered}} dari {{days}} hari',
  'buffers.strategic.baselineIncomplete':
    'Baseline tidak lengkap: ada bulan sebelum periode tanpa LTP',
  'buffers.strategic.noWindow': 'Tidak ada periode hari raya dalam bulan LTP',
  'buffers.strategic.loading': 'Memuat LTP…',
  'buffers.strategic.error': 'LTP tidak dapat dimuat.',
  'buffers.strategic.empty': 'Tidak ada pemasok × material dengan LTP yang sesuai filter.',
  // BL-482b (CLO-8) — protection buffer, one formula with Safety stock targets.
  'buffers.protection.title': 'Protection buffer',
  'buffers.protection.subtitle':
    'Protection buffer = max(0, rata-rata LTP B − rata-rata LTP A) atas minggu lead time × minggu cover. Hanya baca.',
  'buffers.protection.col.supplier': 'Pemasok',
  'buffers.protection.col.material': 'Material',
  'buffers.protection.col.avgA': 'Rata-rata LTP A',
  'buffers.protection.col.avgB': 'Rata-rata LTP B',
  'buffers.protection.col.coverWeeks': 'Minggu cover',
  'buffers.protection.col.buffer': 'Protection buffer',
  'buffers.protection.notAvailable': 'Tidak tersedia',
  'buffers.protection.switchedOff': 'Dimatikan',
  'buffers.protection.loading': 'Memuat protection buffer…',
  'buffers.protection.error': 'Protection buffer tidak dapat dimuat.',
  'buffers.protection.empty': 'Tidak ada pemasok × material yang sesuai filter.'
};
