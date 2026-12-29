// SupplierOrders i18n fragment (Batch 5). Namespace: supplierOrders.*
// Flat dot-keys, mirrors src/lib/i18n.js. Wired into i18n.js by the operator.
// Count-dependent phrases use explicit `.one` / `.other` sibling keys selected
// in-component by a `count === 1` ternary (matching the flat-key convention
// already shipped in i18n.js — no reliance on the i18next plural resolver).
// Canonical StatusPill children (PO statuses: Sent / Acknowledged / Confirmed /
// Partially Delivered / Delivered / Closed) localize centrally via statusLabel.js
// and are NOT re-declared here. PO-confirm toasts + the editing-mode confirm
// button already live under the shared `po.confirm.*` family in i18n.js and are
// reused, not duplicated. Mono DATA (doc numbers, dates, currency, quantities via
// <Data>/formatters), the `PO {poNumber}` panel title, and fixture-derived content
// (line-item descriptions, channel value) stay EN as data / i18n-defer.
/** @type {Record<string, string>} */
export const supplierOrdersEn = {
  // — DRF-15 (BL-396) — the order of operations, once, before the table —
  'supplierOrders.flow.title': 'How an order flows',
  'supplierOrders.flow.intro': 'Four steps, in this order.',
  'supplierOrders.flow.po': 'Purchase order: PTI issues it, and you confirm or adjust it here.',
  'supplierOrders.flow.callOff': 'Call-off: the release that tells you when to ship.',
  'supplierOrders.flow.asn': 'Shipment and ASN: send the shipping notice when you dispatch.',
  'supplierOrders.flow.gr': 'Goods receipt: PTI receives it and posts the receipt.',
  'supplierOrders.flow.open': 'Open',

  // — Breadcrumb —
  'supplierOrders.crumb.transact': 'TRANSACT',
  'supplierOrders.crumb.myOrders': 'PURCHASE ORDERS',
  // — Page header —
  // IA P-11 — the page title is the menu label.
  'supplierOrders.header.title': 'Purchase orders',
  'supplierOrders.header.subtitle': 'Purchase orders received from Paragon Corp — {{supplier}}.',
  // — BL-473 — one search box: PO number and items —
  'supplierOrders.search.placeholder': 'Search by PO number, material or trade name…',
  'supplierOrders.search.label': 'Search orders by PO number, material or trade name',
  // — Meta line —
  'supplierOrders.meta.orders.one': '{{count}} order',
  'supplierOrders.meta.orders.other': '{{count}} orders',
  'supplierOrders.meta.lastUpdated': 'last updated',
  // — KPI cards —
  'supplierOrders.kpi.openOrders.needsAction': 'Needs your action',
  'supplierOrders.kpi.openOrders.cleared': 'All actions cleared',
  'supplierOrders.kpi.inProgress.subtitle': 'Confirmed · awaiting delivery',
  'supplierOrders.kpi.totalValue.subtitle': 'Not yet delivered',
  'supplierOrders.kpi.delivered.subtitle': 'Completed POs',
  // — Sub-tabs —
  'supplierOrders.tab.all': 'All orders',
  'supplierOrders.tab.action': 'Needs action',
  'supplierOrders.tab.progress': 'In progress',
  'supplierOrders.tab.completed': 'Completed',
  // — Needs-confirmation banner —
  'supplierOrders.banner.needConfirmation.one': '{{count}} order needs your confirmation:',
  'supplierOrders.banner.needConfirmation.other': '{{count}} orders need your confirmation:',
  'supplierOrders.banner.instruction': 'click a row to confirm quantities and delivery date.',
  // — Table columns —
  'supplierOrders.col.po': 'PO #',
  'supplierOrders.col.orderDate': 'Order date',
  'supplierOrders.col.requestedDelivery': 'Requested delivery',
  'supplierOrders.col.items': 'Items',
  'supplierOrders.col.value': 'Value',
  'supplierOrders.col.status': 'Status',
  'supplierOrders.col.action': 'Action',
  'supplierOrders.table.empty': 'No orders in this category.',
  // UCX-P2 v2 (BL-363) — the bulk "confirm as requested" bar and its review
  // dialog. Safeguard 1: nothing starts ticked. [Proposed] labels.
  'supplierOrders.bulk.colTick': 'Select for confirm',
  'supplierOrders.bulk.tickRow': 'Select {{po}} for a bulk confirm',
  'supplierOrders.bulk.selectAll': 'Select all that can be confirmed as requested',
  'supplierOrders.bulk.selected': '{{count}} selected',
  'supplierOrders.bulk.open': 'Confirm as requested…',
  'supplierOrders.bulk.dialog.title': 'Confirm {{count}} purchase orders as requested',
  'supplierOrders.bulk.dialog.intro':
    'Each order is confirmed exactly as requested: the ordered quantity per line and the requested delivery date.',
  'supplierOrders.bulk.confirm': 'Confirm {{count}} purchase orders',
  'supplierOrders.bulk.requested': 'requested {{date}}',
  'supplierOrders.bulk.reason.escalated':
    'Escalated: the supplier is past the deadline, so this order needs a decision',
  'supplierOrders.bulk.reason.valueLimit':
    'A value-limit line: the order commits a value, so there is no quantity to confirm',
  'supplierOrders.bulk.reason.answered': 'Already answered',
  // Shared by the review dialog on both pages.
  'bulk.confirm.done': '{{count}} confirmed',
  'bulk.confirm.refused': '{{record}} was refused: {{reason}}',
  'bulk.confirm.close': 'Close',
  // — Row / footer actions —
  'supplierOrders.action.confirm': 'Confirm',
  'supplierOrders.action.createAsn': 'Create ASN',
  'supplierOrders.action.goToCallOffs': 'Go to call-offs',
  'supplierOrders.action.viewAsn': 'View ASN',
  'supplierOrders.action.view': 'View',
  'supplierOrders.action.close': 'Close',
  'supplierOrders.action.requestChange': 'Request change instead',
  'supplierOrders.action.backToConfirm': 'Back to confirm',
  'supplierOrders.action.submitChange': 'Submit change request',
  'supplierOrders.action.createAsnNow': 'Create ASN now',
  // — Acknowledge (t_po_acknowledge) —
  // ⚠️ THE WORD IS NOT "CONFIRM", AND THE DISTINCTION IS THE MACHINE'S, NOT A
  // STYLE CHOICE. `t_po_confirm` carries `confirmedQuantities` and a policy hook
  // that bounds them; `t_po_acknowledge` carries NOTHING. One commits to a
  // quantity, the other says the order was received. The copy has to keep them
  // apart or the cheaper button reads as the expensive one.
  'supplierOrders.action.acknowledge': 'Acknowledge receipt',
  'supplierOrders.action.acknowledging': 'Acknowledging…',
  'supplierOrders.ack.success.title': '{{poNumber}} acknowledged',
  'supplierOrders.ack.success.desc':
    'Paragon can see you have the order. Confirming quantities is still open.',
  'supplierOrders.ack.failed.title': 'Could not acknowledge {{poNumber}}',
  'supplierOrders.ack.failed.desc': 'The command was refused ({{reason}}).',
  'supplierOrders.ack.denied.title': 'Not authorized',
  'supplierOrders.ack.denied.desc': 'Your role cannot acknowledge this order.',
  // — Side panel: key facts —
  'supplierOrders.panel.keyFacts': 'Key facts',
  'supplierOrders.panel.lineItems': 'Line items',
  'supplierOrders.panel.lineItemsConfirm': 'Line items — confirm quantities',
  'supplierOrders.panel.totalValue': 'Total value',
  'supplierOrders.panel.channel': 'Channel',
  // — Side panel: line-items table —
  'supplierOrders.panel.col.material': 'Material',
  'supplierOrders.panel.col.confirmed': 'Confirmed',
  // — Side panel: the confirm-quantity refusals (CP-0 · W1 · 2f-c) —
  'supplierOrders.confirm.qty.refused.empty':
    'Enter the quantity you are confirming — a cleared cell is not a confirmation of none. To short-confirm, type the reduced quantity.',
  'supplierOrders.confirm.qty.refused.notNumeric':
    'That is not a quantity — type digits only, e.g. 5000.',
  'supplierOrders.confirm.qty.refused.ambiguous':
    'This can be read two ways — "1.500" means one thousand five hundred in Indonesian and one-point-five in English. Type it without separators: 1500.',
  // The courtesy mirror of the dispatcher policy (0 < qty ≤ ordered) — the
  // policy remains the enforcement; this names the bound in the operator's
  // language before a dispatch is attempted.
  'supplierOrders.confirm.qty.outOfBounds':
    'Confirm between 1 and {{ordered}} {{uom}} — the ordered quantity. To change the order itself, use Request change.',
  // — Side panel: delivery & notes (editing) —
  'supplierOrders.panel.deliveryNotes': 'Delivery & notes',
  'supplierOrders.panel.confirmedDeliveryDate': 'Confirmed delivery date',
  'supplierOrders.panel.notesLabel': 'Notes for Paragon',
  'supplierOrders.panel.notesPlaceholder': 'Optional message…',
  'supplierOrders.panel.diffWarning':
    'Confirmed values differ from the original PO. Paragon will review your changes.',
  // — Side panel: change request —
  'supplierOrders.panel.changeRequest': 'Change request',
  'supplierOrders.panel.changeRequestHint':
    'Describe the change needed (e.g. reduced quantity, alternative delivery date).',
  'supplierOrders.panel.changeRequestPlaceholder': 'What needs to change?',
  // — Side panel: confirmed summary —
  'supplierOrders.panel.orderConfirmed': 'Order confirmed',
  'supplierOrders.panel.confirmedAt': 'Confirmed at',
  'supplierOrders.panel.deliveryShort': 'Delivery',
  'supplierOrders.panel.totalQty': 'Total qty',
  'supplierOrders.panel.next': 'Next',
  'supplierOrders.panel.notesPrefix': 'Notes:',
  'supplierOrders.panel.title': 'PO {{poNumber}}',
  'supplierOrders.units': 'units',
  // — Toasts (page-local; PO-confirm toasts reuse shared po.confirm.*) —
  'supplierOrders.toast.changeSubmitted.title': 'Change request for {{poNumber}} submitted',
  'supplierOrders.toast.changeSubmitted.desc': 'Paragon team will review.',
  // — Empty state (all-empty early return) —
  'supplierOrders.empty.title': 'No purchase orders yet',
  'supplierOrders.empty.subtitle': 'No purchase orders on file for {{supplier}}.',
  'supplierOrders.empty.message': 'Purchase orders issued by Paragon Corp will appear here.'
};

/** @type {Record<string, string>} */
export const supplierOrdersId = {
  // — DRF-15 (BL-396) — urutan langkah, sekali, sebelum tabel —
  'supplierOrders.flow.title': 'Alur pesanan',
  'supplierOrders.flow.intro': 'Empat langkah, dalam urutan ini.',
  'supplierOrders.flow.po':
    'Pesanan pembelian: PTI menerbitkannya, dan Anda konfirmasi atau sesuaikan di sini.',
  'supplierOrders.flow.callOff': 'Call-off: rilis yang memberi tahu kapan harus mengirim.',
  'supplierOrders.flow.asn':
    'Pengiriman dan ASN: kirim pemberitahuan pengiriman saat Anda mengirim.',
  'supplierOrders.flow.gr': 'Penerimaan barang: PTI menerimanya dan mencatat penerimaan.',
  'supplierOrders.flow.open': 'Buka',

  // — Breadcrumb —
  'supplierOrders.crumb.transact': 'TRANSAKSI',
  'supplierOrders.crumb.myOrders': 'PESANAN PEMBELIAN',
  // — Page header —
  'supplierOrders.header.title': 'Pesanan pembelian',
  'supplierOrders.header.subtitle': 'Pesanan pembelian diterima dari Paragon Corp — {{supplier}}.',
  // — BL-473 — satu kotak cari: nomor PO dan item —
  'supplierOrders.search.placeholder': 'Cari berdasarkan nomor PO, material, atau nama dagang…',
  'supplierOrders.search.label': 'Cari pesanan berdasarkan nomor PO, material, atau nama dagang',
  // — Meta line —
  'supplierOrders.meta.orders.one': '{{count}} pesanan',
  'supplierOrders.meta.orders.other': '{{count}} pesanan',
  'supplierOrders.meta.lastUpdated': 'terakhir diperbarui',
  // — KPI cards —
  'supplierOrders.kpi.openOrders.needsAction': 'Perlu tindakan Anda',
  'supplierOrders.kpi.openOrders.cleared': 'Semua tindakan selesai',
  'supplierOrders.kpi.inProgress.subtitle': 'Dikonfirmasi · menunggu pengiriman',
  'supplierOrders.kpi.totalValue.subtitle': 'Belum terkirim',
  'supplierOrders.kpi.delivered.subtitle': 'PO Selesai',
  // — Sub-tabs —
  'supplierOrders.tab.all': 'Semua pesanan',
  'supplierOrders.tab.action': 'Perlu tindakan',
  'supplierOrders.tab.progress': 'Sedang berjalan',
  'supplierOrders.tab.completed': 'Selesai',
  // — Needs-confirmation banner —
  'supplierOrders.banner.needConfirmation.one': '{{count}} pesanan memerlukan konfirmasi Anda:',
  'supplierOrders.banner.needConfirmation.other': '{{count}} pesanan memerlukan konfirmasi Anda:',
  'supplierOrders.banner.instruction':
    'klik baris untuk mengonfirmasi kuantitas dan tanggal pengiriman.',
  // — Table columns —
  'supplierOrders.col.po': 'PO #',
  'supplierOrders.col.orderDate': 'Tanggal pesanan',
  'supplierOrders.col.requestedDelivery': 'Pengiriman diminta',
  'supplierOrders.col.items': 'Item',
  'supplierOrders.col.value': 'Nilai',
  'supplierOrders.col.status': 'Status',
  'supplierOrders.col.action': 'Tindakan',
  'supplierOrders.table.empty': 'Tidak ada pesanan dalam kategori ini.',
  'supplierOrders.bulk.colTick': 'Pilih untuk konfirmasi',
  'supplierOrders.bulk.tickRow': 'Pilih {{po}} untuk konfirmasi massal',
  'supplierOrders.bulk.selectAll': 'Pilih semua yang dapat dikonfirmasi sesuai permintaan',
  'supplierOrders.bulk.selected': '{{count}} dipilih',
  'supplierOrders.bulk.open': 'Konfirmasi sesuai permintaan…',
  'supplierOrders.bulk.dialog.title': 'Konfirmasi {{count}} pesanan pembelian sesuai permintaan',
  'supplierOrders.bulk.dialog.intro':
    'Setiap pesanan dikonfirmasi persis sesuai permintaan: kuantitas yang dipesan per baris dan tanggal pengiriman yang diminta.',
  'supplierOrders.bulk.confirm': 'Konfirmasi {{count}} pesanan pembelian',
  'supplierOrders.bulk.requested': 'diminta {{date}}',
  'supplierOrders.bulk.reason.escalated':
    'Eskalasi: pemasok melewati tenggat, sehingga pesanan ini memerlukan keputusan',
  'supplierOrders.bulk.reason.valueLimit':
    'Baris batas nilai: pesanan berkomitmen pada nilai, sehingga tidak ada kuantitas untuk dikonfirmasi',
  'supplierOrders.bulk.reason.answered': 'Sudah dijawab',
  'bulk.confirm.done': '{{count}} terkonfirmasi',
  'bulk.confirm.refused': '{{record}} ditolak: {{reason}}',
  'bulk.confirm.close': 'Tutup',
  // — Row / footer actions —
  'supplierOrders.action.confirm': 'Konfirmasi',
  'supplierOrders.action.createAsn': 'Buat ASN',
  'supplierOrders.action.goToCallOffs': 'Buka call-off',
  'supplierOrders.action.viewAsn': 'Lihat ASN',
  'supplierOrders.action.view': 'Lihat',
  'supplierOrders.action.close': 'Tutup',
  'supplierOrders.action.requestChange': 'Minta perubahan sebagai gantinya',
  'supplierOrders.action.backToConfirm': 'Kembali ke konfirmasi',
  'supplierOrders.action.submitChange': 'Kirim permintaan perubahan',
  'supplierOrders.action.createAsnNow': 'Buat ASN sekarang',
  // — Terima (t_po_acknowledge) —
  'supplierOrders.action.acknowledge': 'Akui penerimaan',
  'supplierOrders.action.acknowledging': 'Mengakui…',
  'supplierOrders.ack.success.title': '{{poNumber}} diakui',
  'supplierOrders.ack.success.desc':
    'Paragon dapat melihat Anda telah menerima pesanan. Konfirmasi kuantitas masih terbuka.',
  'supplierOrders.ack.failed.title': 'Tidak dapat mengakui {{poNumber}}',
  'supplierOrders.ack.failed.desc': 'Perintah ditolak ({{reason}}).',
  'supplierOrders.ack.denied.title': 'Tidak berwenang',
  'supplierOrders.ack.denied.desc': 'Peran Anda tidak dapat mengakui pesanan ini.',
  // — Side panel: key facts —
  'supplierOrders.panel.keyFacts': 'Fakta utama',
  'supplierOrders.panel.lineItems': 'Item baris',
  'supplierOrders.panel.lineItemsConfirm': 'Item baris — konfirmasi kuantitas',
  'supplierOrders.panel.totalValue': 'Total nilai',
  'supplierOrders.panel.channel': 'Kanal',
  // — Side panel: line-items table —
  'supplierOrders.panel.col.material': 'Material',
  'supplierOrders.panel.col.confirmed': 'Dikonfirmasi',
  // — Panel samping: penolakan kuantitas konfirmasi (CP-0 · W1 · 2f-c) —
  'supplierOrders.confirm.qty.refused.empty':
    'Masukkan kuantitas yang Anda konfirmasi — sel yang dikosongkan bukan konfirmasi nol. Untuk konfirmasi sebagian, ketik kuantitas yang dikurangi.',
  'supplierOrders.confirm.qty.refused.notNumeric':
    'Itu bukan kuantitas — ketik angka saja, misalnya 5000.',
  'supplierOrders.confirm.qty.refused.ambiguous':
    'Ini bisa dibaca dua cara — "1.500" berarti seribu lima ratus dalam bahasa Indonesia dan satu koma lima dalam bahasa Inggris. Ketik tanpa pemisah: 1500.',
  'supplierOrders.confirm.qty.outOfBounds':
    'Konfirmasi antara 1 dan {{ordered}} {{uom}} — kuantitas yang dipesan. Untuk mengubah pesanan itu sendiri, gunakan Ajukan perubahan.',
  // — Side panel: delivery & notes (editing) —
  'supplierOrders.panel.deliveryNotes': 'Pengiriman & catatan',
  'supplierOrders.panel.confirmedDeliveryDate': 'Tanggal pengiriman dikonfirmasi',
  'supplierOrders.panel.notesLabel': 'Catatan untuk Paragon',
  'supplierOrders.panel.notesPlaceholder': 'Pesan opsional…',
  'supplierOrders.panel.diffWarning':
    'Nilai yang dikonfirmasi berbeda dari PO asli. Paragon akan meninjau perubahan Anda.',
  // — Side panel: change request —
  'supplierOrders.panel.changeRequest': 'Permintaan perubahan',
  'supplierOrders.panel.changeRequestHint':
    'Jelaskan perubahan yang diperlukan (mis. kuantitas dikurangi, tanggal pengiriman alternatif).',
  'supplierOrders.panel.changeRequestPlaceholder': 'Apa yang perlu diubah?',
  // — Side panel: confirmed summary —
  'supplierOrders.panel.orderConfirmed': 'Pesanan dikonfirmasi',
  'supplierOrders.panel.confirmedAt': 'Dikonfirmasi pada',
  'supplierOrders.panel.deliveryShort': 'Pengiriman',
  'supplierOrders.panel.totalQty': 'Total kuantitas',
  'supplierOrders.panel.next': 'Berikutnya',
  'supplierOrders.panel.notesPrefix': 'Catatan:',
  'supplierOrders.panel.title': 'PO {{poNumber}}',
  'supplierOrders.units': 'unit',
  // — Toasts (page-local; PO-confirm toasts reuse shared po.confirm.*) —
  'supplierOrders.toast.changeSubmitted.title': 'Permintaan perubahan untuk {{poNumber}} dikirim',
  'supplierOrders.toast.changeSubmitted.desc': 'Tim Paragon akan meninjau.',
  // — Empty state (all-empty early return) —
  'supplierOrders.empty.title': 'Belum ada pesanan pembelian',
  'supplierOrders.empty.subtitle': 'Tidak ada pesanan pembelian tercatat untuk {{supplier}}.',
  'supplierOrders.empty.message':
    'Pesanan pembelian yang diterbitkan oleh Paragon Corp akan muncul di sini.'
};
