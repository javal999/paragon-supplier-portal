// PO changes i18n fragment (BL-480, OAG-3). Namespace: poChanges.*
// Flat dot-keys, mirrors src/lib/i18n.js. The Material Planner's list of closed
// PO lines and the one follow-up per line: New PO, Move demand or No action.
//
// Document numbers, quantities and dates are DATA and render through <Data> and
// the formatters. "New PO" only links to the PR from ROP Order; the page says
// plainly that it creates no PO and moves no demand.

/** @type {Record<string, string>} */
export const poChangesEn = {
  'poChanges.title': 'PO changes',
  'poChanges.subtitle':
    'Rejected PO lines that Procurement closed, or opened again with another quantity or date. For each line, record one follow-up for the missing material.',
  'poChanges.disclaimer':
    'This does not create a PO or move demand. Do that in SAP or in the plan.',
  'poChanges.tab.toDecide': 'To decide',
  'poChanges.tab.decided': 'Decided',
  'poChanges.search.label': 'Search PO changes',
  'poChanges.search.placeholder': 'Search PO, supplier or item…',
  'poChanges.list.empty': 'No closed PO line matches this view.',
  'poChanges.col.po': 'PO',
  'poChanges.col.supplier': 'Supplier',
  'poChanges.col.material': 'Material',
  'poChanges.col.quantity': 'Quantity',
  'poChanges.col.needDate': 'Need date',
  'poChanges.col.reason': 'Reason',
  'poChanges.col.closedBy': 'Decided by',
  'poChanges.col.closedAt': 'Decided at',
  'poChanges.col.followUp': 'Follow-up',
  'poChanges.none': '—',
  'poChanges.closedComment': 'Procurement: {{comment}}',
  // BL-491 — an approved new supplier answer: the approved quantity and date.
  'poChanges.answer.approvedQty': 'Approved: {{qty}} {{uom}}',
  'poChanges.answer.approvedDate': 'Approved: {{date}}',
  'poChanges.followUp.earlier': 'Earlier follow-ups',
  'poChanges.choice.newPo': 'New PO',
  'poChanges.choice.moveDemand': 'Move demand',
  'poChanges.choice.noAction': 'No action',
  'poChanges.field.choice': 'Follow-up',
  'poChanges.field.choose': 'Choose a follow-up…',
  'poChanges.field.note': 'Note (optional)',
  'poChanges.field.notePlaceholder': 'Add a note for the record',
  'poChanges.action.record': 'Record follow-up',
  'poChanges.action.change': 'Change follow-up',
  'poChanges.link.seePr': 'See the purchase requisition (PR) from ROP Order',
  'poChanges.toast.recorded': 'Follow-up recorded for {{material}} on {{po}}',
  'poChanges.toast.failed': 'Follow-up not recorded for {{material}} on {{po}}',
  'poChanges.toast.denied': 'You cannot record this follow-up',
  'poChanges.empty.title': 'No closed PO lines yet',
  'poChanges.empty.subtitle':
    'A line appears here after Procurement approves a supplier’s rejection of that line.',
  'poChanges.empty.message':
    'When Procurement closes a rejected PO line, it will appear here so the planner can record a follow-up: New PO, Move demand or No action.',
  'poChanges.supplier.title': 'Not available to suppliers',
  'poChanges.supplier.body':
    'PO changes belongs to PTI’s order collaboration and is not shown to suppliers.'
};

/** @type {Record<string, string>} */
export const poChangesId = {
  'poChanges.title': 'Perubahan PO',
  'poChanges.subtitle':
    'Baris PO yang ditolak, lalu ditutup oleh Pengadaan atau dibuka lagi dengan jumlah atau tanggal lain. Untuk setiap baris, catat satu tindak lanjut untuk material yang kurang.',
  'poChanges.disclaimer':
    'Halaman ini tidak membuat PO atau memindahkan demand. Lakukan itu di SAP atau di rencana.',
  'poChanges.tab.toDecide': 'Perlu diputuskan',
  'poChanges.tab.decided': 'Sudah diputuskan',
  'poChanges.search.label': 'Cari perubahan PO',
  'poChanges.search.placeholder': 'Cari PO, pemasok, atau item…',
  'poChanges.list.empty': 'Tidak ada baris PO yang ditutup cocok dengan tampilan ini.',
  'poChanges.col.po': 'PO',
  'poChanges.col.supplier': 'Pemasok',
  'poChanges.col.material': 'Material',
  'poChanges.col.quantity': 'Jumlah',
  'poChanges.col.needDate': 'Tanggal kebutuhan',
  'poChanges.col.reason': 'Alasan',
  'poChanges.col.closedBy': 'Diputuskan oleh',
  'poChanges.col.closedAt': 'Diputuskan pada',
  'poChanges.col.followUp': 'Tindak lanjut',
  'poChanges.none': '—',
  'poChanges.closedComment': 'Pengadaan: {{comment}}',
  // BL-491 — jawaban baru pemasok yang disetujui: jumlah dan tanggal disetujui.
  'poChanges.answer.approvedQty': 'Disetujui: {{qty}} {{uom}}',
  'poChanges.answer.approvedDate': 'Disetujui: {{date}}',
  'poChanges.followUp.earlier': 'Tindak lanjut sebelumnya',
  'poChanges.choice.newPo': 'PO baru',
  'poChanges.choice.moveDemand': 'Pindahkan demand',
  'poChanges.choice.noAction': 'Tanpa tindakan',
  'poChanges.field.choice': 'Tindak lanjut',
  'poChanges.field.choose': 'Pilih tindak lanjut…',
  'poChanges.field.note': 'Catatan (opsional)',
  'poChanges.field.notePlaceholder': 'Tambahkan catatan untuk rekaman',
  'poChanges.action.record': 'Catat tindak lanjut',
  'poChanges.action.change': 'Ubah tindak lanjut',
  'poChanges.link.seePr': 'Lihat permintaan pembelian (PR) dari ROP Order',
  'poChanges.toast.recorded': 'Tindak lanjut dicatat untuk {{material}} pada {{po}}',
  'poChanges.toast.failed': 'Tindak lanjut gagal dicatat untuk {{material}} pada {{po}}',
  'poChanges.toast.denied': 'Anda tidak dapat mencatat tindak lanjut ini',
  'poChanges.empty.title': 'Belum ada baris PO yang ditutup',
  'poChanges.empty.subtitle':
    'Baris muncul di sini setelah Pengadaan menyetujui penolakan pemasok atas baris tersebut.',
  'poChanges.empty.message':
    'Setelah Pengadaan menutup baris PO yang ditolak, baris itu akan muncul di sini agar planner dapat mencatat tindak lanjut: PO baru, Pindahkan demand, atau Tanpa tindakan.',
  'poChanges.supplier.title': 'Tidak tersedia untuk pemasok',
  'poChanges.supplier.body':
    'Perubahan PO adalah bagian dari kolaborasi pesanan PTI dan tidak ditampilkan untuk pemasok.'
};
