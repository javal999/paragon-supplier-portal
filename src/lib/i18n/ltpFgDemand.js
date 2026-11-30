// LTP vs finished-goods demand i18n fragment (DRC-18, BL-203). Namespace: ltpFg.*
//
// The three read-only rows on the Demand anticipation grid. "FG" is the
// planners' own abbreviation for finished goods and is kept in both languages;
// the row label is "LTP FG" (TL-D45, owner 2026-11-30), and "FG demand" stays
// in the Also called line of the glossary entry.
// Quantities are mono data, rendered through <Data>, never keyed.

/** @type {Record<string, string>} */
export const ltpFgDemandEn = {
  'ltpFg.notAvailable': 'LTP FG not available',
  'ltpFg.provisional': 'Provisional: rule awaiting Material Planning ({{question}})',
  'ltpFg.fgTitle':
    'Material gross requirement {{material}} (finished-goods plan and sales orders through the bill of materials, simulated engine data) × supplier share {{share}}',
  'ltpFg.partial': 'Averages {{count}} of {{weeks}} weeks: only those have consumption recorded',
  'ltpFg.noRecords': 'No consumption recorded in the last {{weeks}} weeks',
  'ltpFg.averageTitle':
    'Material average {{material}} over {{count}} recorded weeks up to {{end}} × supplier share {{share}}'
};

/** @type {Record<string, string>} */
export const ltpFgDemandId = {
  'ltpFg.notAvailable': 'LTP FG tidak tersedia',
  'ltpFg.provisional': 'Sementara: aturan menunggu Material Planning ({{question}})',
  'ltpFg.fgTitle':
    'Kebutuhan kotor material {{material}} (rencana barang jadi dan pesanan penjualan melalui BOM, data mesin simulasi) × porsi pemasok {{share}}',
  'ltpFg.partial':
    'Rata-rata {{count}} dari {{weeks}} minggu: hanya minggu itu yang konsumsinya tercatat',
  'ltpFg.noRecords': 'Tidak ada konsumsi tercatat dalam {{weeks}} minggu terakhir',
  'ltpFg.averageTitle':
    'Rata-rata material {{material}} selama {{count}} minggu tercatat sampai {{end}} × porsi pemasok {{share}}'
};
