// SupplierShipments i18n fragment (Batch 5). Namespace: supplierShipments.*
// Flat dot-keys, mirrors src/lib/i18n.js. Wired into i18n.js by the operator.
// Count-dependent phrases use explicit `.one` / `.other` sibling keys selected
// in-component by a `count === 1` ternary (matching the flat-key convention in
// i18n.js / discovery.js — no reliance on the i18next plural resolver).
//
// Central maps are NOT re-declared here:
//   • ASN status pills (Draft / Submitted / In Transit / Delivered /
//     Discrepancy) localize via statusLabel.js — including the inline
//     "filtered by {status}" chrome, which resolves the raw filter token
//     through statusLabelKey().
//   • The already-shipped `asn.*` command/toast/drawer-form keys live directly
//     in i18n.js (toasts pre-migrated); the wizard "Submit ASN" complete-label
//     reuses `asn.submit.confirm`.
// This page does NOT render ShipmentMode (the ASN shape has no `mode` field), so
// no useModeLabel() integration and no mode.* keys here.
//
// Mono DATA is never translated (ASN/PO numbers, tracking refs, dates, weights,
// cartons, quantities — rendered via <Data> / formatters). Sample/mock proper
// nouns (carrier names, cities, warehouse/material data, dock-appointment fixture
// values, phone number) stay EN with `// i18n-defer` markers at the call sites.
/** @type {Record<string, string>} */
export const supplierShipmentsEn = {
  // — Breadcrumb —
  'supplierShipments.crumb.transact': 'TRANSACT',
  'supplierShipments.crumb.shipments': 'SHIPMENTS & ASN',
  // — Page header —
  'supplierShipments.header.title': 'Shipments & ASN',
  // IA-S07 — the task, not the systems behind it.
  'supplierShipments.header.subtitle': 'Tell PTI what you are shipping and when — {{name}}.',
  // — Meta line —
  'supplierShipments.meta.summary': '{{shipments}} shipments · {{pos}} confirmed POs ready to ship',
  // — KPI tiles (ASN status counts) —
  // — Sub-tabs —
  'supplierShipments.tab.myShipments': 'My Shipments',
  'supplierShipments.tab.createAsn': 'Create ASN',
  // — Pending-ASN panel (confirmed POs awaiting ASN) —
  'supplierShipments.pending.awaiting.one': '{{count}} confirmed purchase order awaiting ASN',
  'supplierShipments.pending.awaiting.other': '{{count}} confirmed purchase orders awaiting ASN',
  'supplierShipments.pending.req': 'Req.',
  // — ASN list —
  'supplierShipments.list.heading': 'Advance Ship Notices',
  'supplierShipments.list.filteredBy': 'filtered by {{status}}',
  'supplierShipments.list.empty': 'No ASNs match the selected filter.',
  // — BL-473 — one search box: ASN, PO, tracking number and items —
  'supplierShipments.search.placeholder':
    'Search by ASN, PO, tracking number, material or trade name…',
  'supplierShipments.search.label':
    'Search shipments by ASN, PO, tracking number, material or trade name',
  // — Table columns —
  'supplierShipments.col.asn': 'ASN #',
  'supplierShipments.col.poRef': 'PO ref',
  'supplierShipments.col.status': 'Status',
  'supplierShipments.col.carrier': 'Carrier',
  'supplierShipments.col.tracking': 'Tracking',
  'supplierShipments.col.eta': 'ETA',
  'supplierShipments.col.actions': 'Actions',
  // UCX-P8 (BL-369, UCX-D24) — the wait shown beside the Awaiting exception pill.
  'supplierShipments.row.awaitingException': 'Awaiting PTI Quality: exception decision',
  // — Row aria / controls —
  'supplierShipments.aria.expand': 'Expand',
  'supplierShipments.aria.collapse': 'Collapse',
  // — Actions / CTAs —
  'supplierShipments.action.cancel': 'Cancel',
  // — Expanded row: shipment details —
  'supplierShipments.detail.heading': 'Shipment details',
  'supplierShipments.detail.origin': 'Origin',
  'supplierShipments.detail.destinationWarehouse': 'Destination warehouse',
  'supplierShipments.detail.totalCartons': 'Total cartons',
  'supplierShipments.detail.grossWeight': 'Gross weight',
  'supplierShipments.detail.temperature': 'Temperature',
  'supplierShipments.detail.lineItems': 'Line items ({{count}})',
  'supplierShipments.detail.noLineItems': 'No line items in this draft.',
  // — Expanded row: line-item sub-table columns —
  'supplierShipments.lineItems.col.material': 'Material',
  'supplierShipments.lineItems.col.lot': 'Batch',
  // — Empty state (all-empty early return) —
  'supplierShipments.empty.title': 'No shipments yet',
  'supplierShipments.empty.subtitle':
    'No advance ship notices or confirmed purchase orders to ship.',
  'supplierShipments.empty.message': 'ASNs and shippable confirmed POs will appear here.',
  // — Dock Appointments tab —
  // — Wizard: step 1 (select PO) —
  'supplierShipments.wizard.select.title': 'Select PO',
  'supplierShipments.wizard.select.short': 'Select PO',
  'supplierShipments.wizard.select.desc': 'Choose a confirmed purchase order to ship.',
  'supplierShipments.wizard.select.empty': 'No confirmed POs pending ASN submission.',
  'supplierShipments.wizard.select.qty': 'Qty:',
  'supplierShipments.wizard.select.delivery': 'Delivery:',
  'supplierShipments.wizard.select.supplier': 'Supplier:',
  'supplierShipments.wizard.select.requestedDelivery': 'Requested Delivery:',
  'supplierShipments.wizard.select.deliveryAddress': 'Delivery Address:',
  'supplierShipments.wizard.select.channel': 'Channel:',
  'asn.single.notUsed': '{{qty}} {{uom}} of {{material}} will not be used.',
  'asn.single.noSecondAsn': 'This order is delivered once: no second ASN is possible.',
  // — Wizard: step 2 (shipment details) —
  'supplierShipments.wizard.details.title': 'Shipment details',
  'supplierShipments.wizard.details.short': 'Details',
  'supplierShipments.wizard.details.desc': 'Carrier, tracking, dates, and batch info.',
  'supplierShipments.wizard.details.logistics.eyebrow': 'Carrier & tracking',
  'supplierShipments.wizard.details.logistics.title': 'Logistics',
  'supplierShipments.wizard.details.logistics.desc': 'Provided by the carrier upon pickup.',
  'supplierShipments.wizard.details.field.carrier': 'Carrier *',
  'supplierShipments.wizard.details.field.tracking': 'Tracking number *',
  'supplierShipments.wizard.details.field.shipDate': 'Ship date *',
  'supplierShipments.wizard.details.field.eta': 'Estimated arrival *',
  'supplierShipments.wizard.details.packaging.eyebrow': 'Packaging',
  'supplierShipments.wizard.details.packaging.title': 'Cargo & batch',
  'supplierShipments.wizard.details.packaging.desc': 'Optional — fill what you have.',
  'supplierShipments.wizard.details.field.packages': 'Number of packages',
  'supplierShipments.wizard.details.field.weight': 'Total weight (KG)',
  'supplierShipments.wizard.details.field.batch': 'Batch number *',
  'supplierShipments.wizard.details.field.lot': 'Lot number',
  'supplierShipments.wizard.details.docs.eyebrow': 'Documents & notes',
  'supplierShipments.wizard.details.docs.title': 'Supporting documents',
  'supplierShipments.wizard.details.docs.desc': 'Packing list and special handling instructions.',
  'supplierShipments.wizard.details.field.packingList': 'Packing list',
  'supplierShipments.wizard.details.chooseFile': 'Choose file',
  'supplierShipments.wizard.details.noFile': 'No file chosen',
  'supplierShipments.wizard.details.missing': 'To continue, fill in: {{fields}}.',
  'supplierShipments.wizard.details.etaBeforeShip': 'Estimated arrival is before the ship date.',
  'supplierShipments.wizard.details.field.notes': 'Special handling notes',
  // — Wizard: step 3 (confirm & submit) —
  'supplierShipments.wizard.review.title': 'Confirm & submit',
  'supplierShipments.wizard.review.short': 'Review',
  'supplierShipments.wizard.review.desc': 'Verify before submitting.',
  'supplierShipments.wizard.review.summary.eyebrow': 'Review',
  'supplierShipments.wizard.review.summary.title': 'ASN summary',
  'supplierShipments.wizard.review.summary.desc':
    'All values shown will be transmitted to Paragon.',
  'supplierShipments.wizard.review.field.poNumber': 'PO number',
  'supplierShipments.wizard.review.field.material': 'Material',
  'supplierShipments.wizard.review.field.quantity': 'Quantity',
  'supplierShipments.wizard.review.field.carrier': 'Carrier',
  'supplierShipments.wizard.review.field.tracking': 'Tracking',
  'supplierShipments.wizard.review.field.shipDate': 'Ship date',
  'supplierShipments.wizard.review.field.eta': 'ETA',
  'supplierShipments.wizard.review.field.packages': 'Packages',
  'supplierShipments.wizard.review.field.batch': 'Batch number',
  'supplierShipments.wizard.review.field.lot': 'Lot number',
  'supplierShipments.wizard.review.confirm':
    'I confirm all shipment details are accurate and the goods match the purchase order specifications.',
  // — Input placeholders (example codes kept verbatim) —
  'supplierShipments.placeholder.tracking': 'e.g. SMPL2026001234',
  'supplierShipments.placeholder.batch': 'e.g. PKG-2026-441',
  'supplierShipments.placeholder.lot': 'e.g. LOT-2026-001',
  'supplierShipments.placeholder.notes': 'Temperature controlled, fragile, hazmat info…',
  // — Submit side-panel —
  'supplierShipments.submitPanel.title': 'Submit {{asnNumber}}'
  // BL-51 — the carrier <select>'s "Other" is retired; see `tpl.form.other`.
};

/** @type {Record<string, string>} */
export const supplierShipmentsId = {
  // — Breadcrumb —
  'supplierShipments.crumb.transact': 'TRANSAKSI',
  'supplierShipments.crumb.shipments': 'PENGIRIMAN & ASN',
  // — Page header —
  'supplierShipments.header.title': 'Pengiriman & ASN',
  'supplierShipments.header.subtitle': 'Beri tahu PTI apa yang Anda kirim dan kapan — {{name}}.',
  // — Meta line —
  'supplierShipments.meta.summary':
    '{{shipments}} pengiriman · {{pos}} PO terkonfirmasi siap dikirim',
  // — KPI tiles (ASN status counts) —
  // — Sub-tabs —
  'supplierShipments.tab.myShipments': 'Pengiriman Saya',
  'supplierShipments.tab.createAsn': 'Buat ASN',
  // — Pending-ASN panel (confirmed POs awaiting ASN) —
  'supplierShipments.pending.awaiting.one':
    '{{count}} pesanan pembelian terkonfirmasi menunggu ASN',
  'supplierShipments.pending.awaiting.other':
    '{{count}} pesanan pembelian terkonfirmasi menunggu ASN',
  'supplierShipments.pending.req': 'Diminta',
  // — ASN list —
  'supplierShipments.list.heading': 'Advance Ship Notices',
  'supplierShipments.list.filteredBy': 'disaring menurut {{status}}',
  'supplierShipments.list.empty': 'Tidak ada ASN yang cocok dengan filter yang dipilih.',
  // — BL-473 — satu kotak cari: ASN, PO, nomor pelacakan dan item —
  'supplierShipments.search.placeholder':
    'Cari berdasarkan ASN, PO, nomor pelacakan, material, atau nama dagang…',
  'supplierShipments.search.label':
    'Cari pengiriman berdasarkan ASN, PO, nomor pelacakan, material, atau nama dagang',
  // — Table columns —
  'supplierShipments.col.asn': 'ASN #',
  'supplierShipments.col.poRef': 'Ref PO',
  'supplierShipments.col.status': 'Status',
  'supplierShipments.col.carrier': 'Kurir',
  'supplierShipments.col.tracking': 'Pelacakan',
  'supplierShipments.col.eta': 'ETA',
  'supplierShipments.col.actions': 'Tindakan',
  // UCX-P8 (BL-369, UCX-D24) — the wait shown beside the Awaiting exception pill.
  'supplierShipments.row.awaitingException': 'Menunggu Mutu PTI: keputusan pengecualian',
  // — Row aria / controls —
  'supplierShipments.aria.expand': 'Perluas',
  'supplierShipments.aria.collapse': 'Ciutkan',
  // — Actions / CTAs —
  'supplierShipments.action.cancel': 'Batal',
  // — Expanded row: shipment details —
  'supplierShipments.detail.heading': 'Detail pengiriman',
  'supplierShipments.detail.origin': 'Asal',
  'supplierShipments.detail.destinationWarehouse': 'Gudang tujuan',
  'supplierShipments.detail.totalCartons': 'Total karton',
  'supplierShipments.detail.grossWeight': 'Berat kotor',
  'supplierShipments.detail.temperature': 'Suhu',
  'supplierShipments.detail.lineItems': 'Item baris ({{count}})',
  'supplierShipments.detail.noLineItems': 'Tidak ada item baris dalam draf ini.',
  // — Expanded row: line-item sub-table columns —
  'supplierShipments.lineItems.col.material': 'Material',
  'supplierShipments.lineItems.col.lot': 'Batch',
  // — Empty state (all-empty early return) —
  'supplierShipments.empty.title': 'Belum ada pengiriman',
  'supplierShipments.empty.subtitle':
    'Tidak ada advance ship notice atau pesanan pembelian terkonfirmasi untuk dikirim.',
  'supplierShipments.empty.message':
    'ASN dan PO terkonfirmasi yang dapat dikirim akan muncul di sini.',
  // — Dock Appointments tab —
  // — Wizard: step 1 (select PO) —
  'supplierShipments.wizard.select.title': 'Pilih PO',
  'supplierShipments.wizard.select.short': 'Pilih PO',
  'supplierShipments.wizard.select.desc': 'Pilih pesanan pembelian terkonfirmasi untuk dikirim.',
  'supplierShipments.wizard.select.empty':
    'Tidak ada PO terkonfirmasi yang menunggu pengajuan ASN.',
  'supplierShipments.wizard.select.qty': 'Jml:',
  'supplierShipments.wizard.select.delivery': 'Pengiriman:',
  'supplierShipments.wizard.select.supplier': 'Pemasok:',
  'supplierShipments.wizard.select.requestedDelivery': 'Pengiriman Diminta:',
  'supplierShipments.wizard.select.deliveryAddress': 'Alamat Pengiriman:',
  'supplierShipments.wizard.select.channel': 'Kanal:',
  'asn.single.notUsed': '{{qty}} {{uom}} dari {{material}} tidak akan dipakai.',
  'asn.single.noSecondAsn': 'Pesanan ini dikirim sekali: ASN kedua tidak dapat dibuat.',
  // — Wizard: step 2 (shipment details) —
  'supplierShipments.wizard.details.title': 'Detail pengiriman',
  'supplierShipments.wizard.details.short': 'Detail',
  'supplierShipments.wizard.details.desc': 'Kurir, pelacakan, tanggal, dan info batch.',
  'supplierShipments.wizard.details.logistics.eyebrow': 'Kurir & pelacakan',
  'supplierShipments.wizard.details.logistics.title': 'Logistik',
  'supplierShipments.wizard.details.logistics.desc': 'Disediakan oleh kurir saat penjemputan.',
  'supplierShipments.wizard.details.field.carrier': 'Kurir *',
  'supplierShipments.wizard.details.field.tracking': 'Nomor pelacakan *',
  'supplierShipments.wizard.details.field.shipDate': 'Tanggal kirim *',
  'supplierShipments.wizard.details.field.eta': 'Perkiraan tiba *',
  'supplierShipments.wizard.details.packaging.eyebrow': 'Kemasan',
  'supplierShipments.wizard.details.packaging.title': 'Kargo & batch',
  'supplierShipments.wizard.details.packaging.desc': 'Opsional — isi yang Anda miliki.',
  'supplierShipments.wizard.details.field.packages': 'Jumlah paket',
  'supplierShipments.wizard.details.field.weight': 'Total berat (KG)',
  'supplierShipments.wizard.details.field.batch': 'Nomor batch *',
  'supplierShipments.wizard.details.field.lot': 'Nomor lot',
  'supplierShipments.wizard.details.docs.eyebrow': 'Dokumen & catatan',
  'supplierShipments.wizard.details.docs.title': 'Dokumen pendukung',
  'supplierShipments.wizard.details.docs.desc': 'Daftar kemasan dan instruksi penanganan khusus.',
  'supplierShipments.wizard.details.field.packingList': 'Daftar kemasan',
  'supplierShipments.wizard.details.chooseFile': 'Pilih berkas',
  'supplierShipments.wizard.details.noFile': 'Tidak ada berkas dipilih',
  'supplierShipments.wizard.details.missing': 'Untuk lanjut, isi: {{fields}}.',
  'supplierShipments.wizard.details.etaBeforeShip': 'Perkiraan tiba lebih awal dari tanggal kirim.',
  'supplierShipments.wizard.details.field.notes': 'Catatan penanganan khusus',
  // — Wizard: step 3 (confirm & submit) —
  'supplierShipments.wizard.review.title': 'Konfirmasi & ajukan',
  'supplierShipments.wizard.review.short': 'Tinjau',
  'supplierShipments.wizard.review.desc': 'Verifikasi sebelum mengajukan.',
  'supplierShipments.wizard.review.summary.eyebrow': 'Tinjau',
  'supplierShipments.wizard.review.summary.title': 'Ringkasan ASN',
  'supplierShipments.wizard.review.summary.desc':
    'Semua nilai yang ditampilkan akan dikirim ke Paragon.',
  'supplierShipments.wizard.review.field.poNumber': 'Nomor PO',
  'supplierShipments.wizard.review.field.material': 'Material',
  'supplierShipments.wizard.review.field.quantity': 'Kuantitas',
  'supplierShipments.wizard.review.field.carrier': 'Kurir',
  'supplierShipments.wizard.review.field.tracking': 'Pelacakan',
  'supplierShipments.wizard.review.field.shipDate': 'Tanggal kirim',
  'supplierShipments.wizard.review.field.eta': 'ETA',
  'supplierShipments.wizard.review.field.packages': 'Paket',
  'supplierShipments.wizard.review.field.batch': 'Nomor batch',
  'supplierShipments.wizard.review.field.lot': 'Nomor lot',
  'supplierShipments.wizard.review.confirm':
    'Saya mengonfirmasi semua detail pengiriman akurat dan barang sesuai dengan spesifikasi pesanan pembelian.',
  // — Input placeholders (example codes kept verbatim) —
  'supplierShipments.placeholder.tracking': 'mis. SMPL2026001234',
  'supplierShipments.placeholder.batch': 'mis. PKG-2026-441',
  'supplierShipments.placeholder.lot': 'mis. LOT-2026-001',
  'supplierShipments.placeholder.notes': 'Suhu terkontrol, mudah pecah, info hazmat…',
  // — Submit side-panel —
  'supplierShipments.submitPanel.title': 'Kirim {{asnNumber}}'
  // BL-51 — the carrier <select>'s "Other" is retired; see `tpl.form.other`.
};
