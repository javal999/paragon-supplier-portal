// Supplier Hub navigation and Home i18n fragment. Namespace: hub.*
//
// The menu follows SUPPLIER-HUB-REQUIREMENTS.md §3.7; Home follows §3.8 (SC-01).
// Names are business words only (SC-04): one name per object, the same on the
// PTI side and the supplier side wherever the object is the same.

/** @type {Record<string, string>} */
export const hubEn = {
  // Persona switch (NV-02)
  'hub.persona.pti': 'PTI',
  'hub.persona.supplier': 'Supplier',
  // BL-31 — accessible names (not visible copy).
  'hub.persona.groupLabel': 'Portal view',
  'hub.nav.primaryLabel': 'Main navigation',

  // Sections
  'hub.nav.section.home': 'Home',
  'hub.nav.section.orders': 'Order collaboration',
  'hub.nav.section.supplierOrders': 'Orders',
  'hub.nav.section.inventory': 'Inventory & capacity',
  'hub.nav.section.materials': 'Materials',
  'hub.nav.section.calloffs': 'Call-offs',
  'hub.nav.section.sourcing': 'Sourcing',
  'hub.nav.section.invoices': 'Invoices',
  'hub.nav.section.performance': 'Performance',
  'hub.nav.section.planning': 'Planning',
  'hub.nav.section.company': 'Company',
  // FUX phase 1 (F-03, F-04, F-19) — the Forecast group's replacements.
  'hub.nav.section.weeklyPlan': 'Weekly plan',
  'hub.nav.section.review': 'Review',
  // DRC-3 (BL-189) — Procurement's and Finance's audit section.
  'hub.nav.section.audit': 'Audit',
  'hub.nav.section.planningEngine': 'Planning engine',

  // PTI items
  'hub.nav.pti.tasks': 'My tasks',
  // IA P-05 — one Home page for following suppliers up (Chase merged into it).
  'hub.nav.pti.replies': 'Supplier follow-ups',
  'hub.nav.pti.orderSummary': 'Order summary',
  'hub.nav.pti.purchaseOrders': 'Purchase orders',
  // BL-480 (OAG-3) — the Material Planner's PO changes page, below Purchase orders.
  'hub.nav.pti.poChanges': 'PO changes',
  'hub.nav.pti.shipments': 'Shipments & ASN',
  // AIB-2 (BL-350) — the Expeditor's inbound list.
  'hub.nav.pti.inbound': 'Inbound acknowledgments',
  'hub.nav.pti.goodsReceipts': 'Goods receipts',
  // IA P-11 (IA-X02) — one name per object: the supplier menu says Stock too.
  'hub.nav.pti.inventory': 'Stock',
  'hub.nav.pti.stockSimulation': 'Stock simulation',
  'hub.nav.pti.capacity': 'Capacity',
  'hub.nav.pti.alerts': 'Alerts',
  'hub.nav.pti.supplierAccess': 'Supplier access',
  'hub.nav.pti.tradeNames': 'Trade names',
  'hub.nav.pti.callOffs': 'Call-offs',
  'hub.nav.pti.rfi': 'RFI',
  'hub.nav.pti.rfq': 'RFQ',
  'hub.nav.pti.rfp': 'RFP',
  'hub.nav.pti.suppliers': 'Suppliers',
  // IA P-03 — Sourcing's menu homes for requisitions and supplier documents.
  'hub.nav.pti.requisitions': 'Requisitions',
  'hub.nav.pti.supplierDocuments': 'Supplier documents',
  'hub.nav.pti.invoices': 'Invoices',
  'hub.nav.pti.performance': 'Supplier performance',
  // FUX phase 1 — Weekly plan and Review items. The old item keys above stay:
  // pages still read them until task A4.
  'hub.nav.pti.thisWeek': 'This week',
  'hub.nav.pti.whatToOrder': 'What to order',
  'hub.nav.pti.makeRoom': 'Make warehouse room',
  'hub.nav.pti.publishToSuppliers': 'Publish to suppliers',
  // IA P-11 (IA-X02) — the same object on both personas has the same name.
  'hub.nav.pti.supplierResponses': 'Foresight commitments',
  'hub.nav.pti.demandAnticipation': 'Demand anticipation (DA)',
  'hub.nav.pti.demandAnticipationHistory': 'Demand anticipation (DA) history',
  // DRC-17 (BL-202) — the what-if sandbox, in the Weekly plan menu.
  'hub.nav.pti.whatIfSandbox': 'What-if sandbox',
  'hub.nav.pti.forecastQuality': 'Forecast quality',
  'hub.nav.pti.stockCheck': 'Feedstock reconcile',
  // Planning engine pages, in the user menu (F-04).
  'hub.nav.pti.engine.materialRequirement': 'Planning engine · Material requirement',
  'hub.nav.pti.engine.safetyStock': 'Planning engine · Safety stock targets',
  'hub.nav.pti.engine.dataHealth': 'Planning engine · Data health',
  'hub.nav.pti.engine.modelBacktest': 'Planning engine · Model backtest',
  'hub.nav.pti.engine.reliability': 'Planning engine · Supplier reliability',

  // Supplier items
  'hub.nav.sup.todo': 'To do',
  'hub.nav.sup.orderSummary': 'Order summary',
  'hub.nav.sup.purchaseOrders': 'Purchase orders',
  'hub.nav.sup.callOffs': 'Call-offs',
  'hub.nav.sup.shipments': 'Shipments & ASN',
  'hub.nav.sup.goodsReceipts': 'Goods receipts',
  'hub.nav.sup.forecast': 'Foresight commitments',
  // BL-204 (DRC-1) — the supplier view of demand anticipation (only with SUPPLIER_DA_VIEW_ENABLED).
  'hub.nav.sup.demandAnticipation': 'Demand anticipation (DA)',
  'hub.nav.sup.fsReconcile': 'Feedstock reconcile',
  'hub.nav.sup.weekly': 'Weekly confirmation',
  'hub.nav.sup.stock': 'Stock',
  'hub.nav.sup.capacity': 'Capacity',
  'hub.nav.sup.rfiInvitations': 'RFI invitations',
  'hub.nav.sup.rfqInvitations': 'RFQ invitations',
  'hub.nav.sup.rfpInvitations': 'RFP invitations',
  'hub.nav.sup.invoices': 'Invoices',
  'hub.nav.sup.performance': 'My performance',
  'hub.nav.sup.documents': 'Profile & documents',

  // User menu (NV-01)
  'hub.nav.util.title': 'Help & administration',
  'hub.nav.util.glossary': 'Help & glossary',
  'hub.nav.util.roles': 'Roles',
  'hub.nav.util.processFlows': 'Process flows',
  'hub.nav.util.interfaceMonitor': 'Interface monitor',
  'hub.nav.util.workingCalendar': 'Working calendar',
  'hub.nav.util.threePls': '3PL tracking links',
  'hub.nav.util.suppliers': 'Supplier stock update mode',
  'hub.nav.util.qualification': 'Vendor qualification',
  'hub.nav.util.sourcingTypes': 'Sourcing types',
  'hub.nav.util.planningGroups': 'Planning groups',
  'hub.nav.util.mrpControllers': 'MRP controllers (PIC)',
  'hub.nav.util.tolerances': 'Tolerances and rule values',
  'hub.nav.util.alertThresholds': 'Alert thresholds and stale periods',
  'hub.nav.util.reasonCodes': 'Reason codes',

  // PTI role view (NV-02)
  'hub.role.title': 'Menu for',
  'hub.role.hint':
    'Shows the menu sections for this role. It does not change what you are allowed to do.',
  'hub.role.MP': 'Material Planner',
  'hub.role.BUY': 'Buyer',
  'hub.role.FIN': 'Finance',
  'hub.role.ALL': 'All PTI roles',

  // Home (SC-01)
  'hub.home.crumb': 'Home',
  'hub.home.pti.title': 'My tasks',
  'hub.home.pti.subtitle': 'What needs your action, most urgent first.',
  // The planner's weekly plan card on My tasks (MP and ALL): the cycle's first step.
  'hub.home.weeklyPlan.title': 'Weekly plan, step {{step}} of {{total}}: {{page}}',
  'hub.home.weeklyPlan.failing_one': 'Input check: {{count}} check failing',
  'hub.home.weeklyPlan.failing_other': 'Input check: {{count}} checks failing',
  'hub.home.weeklyPlan.pass': 'Input check: all checks pass',
  'hub.home.weeklyPlan.unknown': 'Input check: not checked yet',
  'hub.home.sup.title': 'To do',
  'hub.home.sup.subtitle':
    'What Paragon is waiting for from you, grouped by area, nearest deadline first in each.',
  'hub.home.empty.title': 'Nothing needs your action',
  'hub.home.empty.body': 'New tasks appear here as soon as something is waiting for you.',
  'hub.home.open': 'Open',
  'hub.home.severity.critical': 'Urgent',
  'hub.home.severity.warning': 'Due soon',
  'hub.home.severity.info': 'To review',
  'hub.home.severity.upcoming': 'Upcoming',
  // Why a task row has its severity (taskSeverity.js), worded as the order
  // and chase pages word it.
  'hub.home.due': 'Due {{date}}',
  'hub.home.overdueBy_one': 'Overdue {{count}} day',
  'hub.home.overdueBy_other': 'Overdue {{count}} days',
  'hub.home.noDeadline': 'No deadline on record',

  'hub.home.task.escalatedPo': 'Escalated purchase orders',
  'hub.home.task.rejectedPo': 'Rejected purchase orders',
  // BL-479 — Procurement decides on a rejected PO line; the planner is told when one closes.
  'hub.home.task.rejectedLineDecisions': 'Rejected order lines to decide',
  'hub.home.task.closedPoLines': 'Order lines closed',
  'hub.home.task.counterOffers': 'Supplier counter-offers to review',
  'hub.home.task.completionMoved': 'Orders whose expected completion moved later',
  'hub.home.task.receipts': 'Goods receipts to review',
  'hub.home.task.inboundAsn': 'Inbound shipments to receive',
  'hub.home.task.cancelledAsns': 'Cancelled ASNs',
  // AIB-2 BR-05 (BL-350) — the Expeditor's missing acknowledgment.
  'hub.home.task.inboundAcknowledgment': 'Inbounds awaiting acknowledgment',
  'hub.home.task.chase': 'Suppliers to follow up on forecasts or deliveries',
  'hub.home.task.rfqAward': 'RFQ ready to award',
  // REQ-E03-05 / REQ-E03-02 / REQ-E03-04 — the RFx tasks (Phase 6a).
  'hub.home.task.negotiationClosing': 'Negotiation rounds closing soon',
  'hub.home.task.sapMessagesFailed': 'SAP messages failed',
  'hub.home.task.rfiToAnswer': 'RFI to answer',
  'hub.home.task.rfpToAnswer': 'RFP to answer',
  'hub.home.task.revisedQuote': 'RFQ round to answer',
  'hub.home.task.overdueInvoices': 'Overdue supplier invoices',
  'hub.home.task.disputedReceipts': 'Disputed receipt discrepancies',
  'hub.home.task.callOffsAtRisk': 'Call-offs at risk',
  'hub.home.task.callOffsApproval': 'Call-offs awaiting your approval',
  'hub.home.task.callOffsEscalated': 'Escalated call-offs',
  'hub.home.task.callOffsDrift':
    'Delivery drift: suppliers late or missing 2 or more call-offs of a material',
  // BL-492 — a delivery shipped short with an open rest PTI has not answered
  // "Wait for the rest" for: the planner's heads-up.
  'hub.home.task.callOffsShortShipments': 'Short shipments',
  'hub.home.task.callOffsShortShipmentsLine': '{{number}} · delivery {{n}}',
  // AIB-3 (BL-351) — a sent call-off with no ASN, chased from the next working day.
  'hub.home.task.callOffsMissingAsn': 'Call-offs sent with no ASN to chase',
  'hub.home.task.inventoryHighAlerts': 'High-risk inventory and capacity alerts',
  'hub.home.task.capacityGaps': 'Suppliers with capacity below demand',
  // DRC-12a (BL-198) — a material's NPD tag dropped: review its ROP on its real demand.
  'hub.home.task.npdRopReview':
    'Review ROP after first order: materials no longer NPD, review on CO and IR (real demand)',
  // BL-199 (DRC-13 BR-02) — no umbrella PO balance left at ROP Fisik.
  'hub.home.task.ropFisikPr': 'At ROP Fisik: quantity not covered by open POs',
  // BL-487 — at ROP Fisik, a PO line whose need date could not be calculated.
  'hub.home.task.callOffNoNeedDate':
    'Call-offs to create by hand: no draft because the need date is missing',
  'hub.home.task.missingCommitments': 'Missing forecast commitments',
  'hub.home.task.commitmentExceptions': 'Forecast commitments outside tolerance to review',
  // IA P-03 — UC1 step 2 and UC5 step 3 start from My tasks.
  'hub.home.task.requisitionsToApprove': 'Requisitions to approve',
  'hub.home.task.certsToReview': 'Declared certificates to review',
  // UCX-P1 (BL-362) — four duties that had no My tasks row. [Proposed] labels.
  'hub.home.task.shelfLifeExceptions': 'ASN exceptions: shelf life awaiting your decision',
  'hub.home.task.rejectedCallOffs': 'Rejected call-offs to change and send again',
  'hub.home.task.tradeNames': 'Trade names awaiting approval',
  'hub.home.task.certificateRenewals': 'Certificates expiring: ask the supplier for a renewal',
  // UCX-P1 (BL-362) — the rows of the lanes or roles the seat does not hold.
  'hub.home.hidden.show.lanes': 'Tasks for lanes you do not hold are hidden (show {{count}})',
  'hub.home.hidden.show.roles': 'Tasks for roles you do not hold are hidden (show {{count}})',
  'hub.home.hidden.hide.lanes': 'Hide the rows of lanes you do not hold',
  'hub.home.hidden.hide.roles': 'Hide the rows of roles you do not hold',

  'hub.home.task.sup.confirmOrders': 'Purchase orders to respond to',
  'hub.home.task.sup.shippingNotice': 'Confirmed orders without an expected completion date',
  'hub.home.task.sup.createAsn': 'Confirmed orders ready to ship: create the ASN',
  'hub.home.task.sup.goToCallOffs': 'Go to call-offs: confirmed orders delivered by call-off',
  // RFx UX X-01 (owner ruling Q8, 2026-10-19) — one name per module: the
  // acronym the menu uses, in the To do rows too.
  'hub.home.task.sup.rfq': 'RFQ invitations to answer',
  'hub.home.task.sup.certs': 'Certificates expired or expiring',
  // IA P-03 (IA-S02) — UC5 step 2: a document PTI asked for and the supplier has not sent.
  'hub.home.task.sup.docsRequested': 'Documents PTI asked for',
  'hub.home.task.sup.invoices': 'Invoices awaiting payment',
  'hub.home.task.sup.receiptDiscrepancies': 'Receipt discrepancies to acknowledge or dispute',
  'hub.home.task.sup.returnedInvoices': 'Returned invoices to correct and resubmit',
  'hub.home.task.sup.callOffsConfirm': 'Call-offs to confirm',
  'hub.home.task.sup.callOffsDue': 'Call-offs due within 7 days with no ASN or dispatch notice',
  // AIB-3 (BL-351) — PTI is chasing this supplier for an ASN.
  'hub.home.task.sup.callOffsMissingAsn': 'Call-offs PTI has sent: the ASN is still missing',
  // BL-463b (task 12B) — deliveries without batch data, earliest date first.
  'hub.home.task.sup.callOffsBatch': 'Deliveries without batch data',
  'hub.home.task.sup.callOffsBatchLine': '{{number}} · delivery {{n}} · {{date}}',
  'hub.home.task.sup.staleStock': 'Stock figures to update',
  'hub.home.task.sup.capacityDue': 'Capacity updates needed',
  'hub.home.task.sup.newForecast': 'New forecast version to review',
  'hub.home.task.sup.commitmentsDueSoon': 'Forecast commitments due soon',
  'hub.home.task.sup.commitmentsOverdue': 'Forecast commitments overdue',
  'hub.home.task.sup.revisionRequested': 'Forecast commitments PTI asked you to revise',
  // RFx UX X-02 / S-04 — the supplier To do grouped by lane, Sourcing rows
  // with the event and days left, the award row and the in-hub notices.
  'hub.home.lane.other': 'Invoices and documents',
  'hub.home.task.sup.awarded': 'Awarded to you · {{event}} · {{share}}',
  'hub.home.poFollowsFromSap': 'The purchase order follows from SAP',
  'hub.home.nextEvent': '{{event}} · {{when}}',
  'hub.home.daysLeft_one': '{{count}} day left',
  'hub.home.daysLeft_other': '{{count}} days left',
  'hub.home.dueToday': 'due today',
  'hub.nav.count.rounds_one': '{{count}} round',
  'hub.nav.count.rounds_other': '{{count}} rounds',
  'topbar.notices.empty': 'No award news yet',
  'topbar.notices.awarded': 'Awarded to you · {{event}} · {{share}}',
  'topbar.notices.withdrawn': 'Award withdrawn · {{event}} · {{date}}',
  // BL-213 — the marker on an unread notice, and the bell's accessible name
  // when the badge shows unread rather than total.
  'topbar.notices.new': 'New',
  'topbar.notices.unreadCount': 'Notifications: {{n}} unread',
  // BL-84 — the bell's accessible name states the count its badge shows.
  'topbar.notificationsCount': 'Notifications: {{n}}',
  // BL-361 — the PTI bell's accessible name: the derived To-do count, including
  // 0. Open work, not notices, so it is named in To-do terms.
  'topbar.todo.count_one': 'To-do: {{count}} open item',
  'topbar.todo.count_other': 'To-do: {{count}} open items',

  // Sample data marker (SC-04)
  'hub.sample.label': 'Sample data',
  'hub.sample.hint': 'Figures are examples. Actions work, but changes reset when the page reloads.',
  // Shown only in a supplier user-test load that saves the work (`isWorkKept`).
  'hub.sample.hintKept':
    'Figures are examples. Actions work, and this browser keeps your changes when the page reloads.',

  // Q1 2027 data set (`lib/datasetMode.js`)
  'hub.dataset.title': 'Sample data: January to March 2027',
  'hub.dataset.week': 'Week',
  'hub.dataset.leave': 'Back to the normal sample data'
};

/** @type {Record<string, string>} */
export const hubId = {
  'hub.persona.pti': 'PTI',
  'hub.persona.supplier': 'Pemasok',
  'hub.persona.groupLabel': 'Tampilan portal',
  'hub.nav.primaryLabel': 'Navigasi utama',

  'hub.nav.section.home': 'Beranda',
  'hub.nav.section.orders': 'Kolaborasi pesanan',
  'hub.nav.section.supplierOrders': 'Pesanan',
  'hub.nav.section.inventory': 'Stok & kapasitas',
  'hub.nav.section.materials': 'Material',
  'hub.nav.section.calloffs': 'Call-off',
  // RFx UX X-01 (owner ruling Q8, 2026-10-19) — the section header in Bahasa Indonesia.
  'hub.nav.section.sourcing': 'Pengadaan',
  'hub.nav.section.invoices': 'Faktur',
  'hub.nav.section.performance': 'Kinerja',
  'hub.nav.section.planning': 'Perencanaan',
  'hub.nav.section.company': 'Perusahaan',
  'hub.nav.section.weeklyPlan': 'Rencana mingguan',
  'hub.nav.section.review': 'Evaluasi',
  'hub.nav.section.audit': 'Audit',
  'hub.nav.section.planningEngine': 'Mesin perencanaan',

  'hub.nav.pti.tasks': 'Tugas saya',
  'hub.nav.pti.replies': 'Tindak lanjut pemasok',
  'hub.nav.pti.orderSummary': 'Ringkasan pesanan',
  'hub.nav.pti.purchaseOrders': 'Pesanan pembelian',
  'hub.nav.pti.poChanges': 'Perubahan PO',
  'hub.nav.pti.shipments': 'Pengiriman & ASN',
  'hub.nav.pti.inbound': 'Konfirmasi inbound',
  'hub.nav.pti.goodsReceipts': 'Penerimaan barang',
  'hub.nav.pti.inventory': 'Stok',
  'hub.nav.pti.stockSimulation': 'Simulasi stok',
  'hub.nav.pti.capacity': 'Kapasitas',
  'hub.nav.pti.alerts': 'Peringatan',
  'hub.nav.pti.supplierAccess': 'Akses pemasok',
  'hub.nav.pti.tradeNames': 'Nama dagang',
  'hub.nav.pti.callOffs': 'Call-off',
  'hub.nav.pti.rfi': 'RFI',
  'hub.nav.pti.rfq': 'RFQ',
  'hub.nav.pti.rfp': 'RFP',
  'hub.nav.pti.suppliers': 'Pemasok',
  'hub.nav.pti.requisitions': 'Permintaan pembelian',
  'hub.nav.pti.supplierDocuments': 'Dokumen pemasok',
  'hub.nav.pti.invoices': 'Faktur',
  'hub.nav.pti.performance': 'Kinerja pemasok',
  'hub.nav.pti.thisWeek': 'Minggu ini',
  'hub.nav.pti.whatToOrder': 'Apa yang dipesan',
  'hub.nav.pti.makeRoom': 'Kosongkan ruang gudang',
  'hub.nav.pti.publishToSuppliers': 'Terbitkan ke pemasok',
  'hub.nav.pti.supplierResponses': 'Komitmen foresight',
  'hub.nav.pti.demandAnticipation': 'Demand anticipation (DA)',
  'hub.nav.pti.demandAnticipationHistory': 'Riwayat demand anticipation (DA)',
  'hub.nav.pti.whatIfSandbox': 'Sandbox what-if',
  'hub.nav.pti.forecastQuality': 'Kualitas prakiraan',
  'hub.nav.pti.stockCheck': 'Rekonsiliasi feedstock',
  'hub.nav.pti.engine.materialRequirement': 'Mesin perencanaan · Kebutuhan material',
  'hub.nav.pti.engine.safetyStock': 'Mesin perencanaan · Target stok pengaman',
  'hub.nav.pti.engine.dataHealth': 'Mesin perencanaan · Kesehatan data',
  'hub.nav.pti.engine.modelBacktest': 'Mesin perencanaan · Uji model',
  'hub.nav.pti.engine.reliability': 'Mesin perencanaan · Keandalan pemasok',

  'hub.nav.sup.todo': 'Yang perlu dikerjakan',
  'hub.nav.sup.orderSummary': 'Ringkasan pesanan',
  'hub.nav.sup.purchaseOrders': 'Pesanan pembelian',
  'hub.nav.sup.callOffs': 'Call-off',
  'hub.nav.sup.shipments': 'Pengiriman & ASN',
  'hub.nav.sup.goodsReceipts': 'Penerimaan barang',
  'hub.nav.sup.forecast': 'Komitmen foresight',
  'hub.nav.sup.demandAnticipation': 'Demand anticipation (DA)',
  'hub.nav.sup.fsReconcile': 'Rekonsiliasi feedstock',
  'hub.nav.sup.weekly': 'Konfirmasi mingguan',
  'hub.nav.sup.stock': 'Stok',
  'hub.nav.sup.capacity': 'Kapasitas',
  'hub.nav.sup.rfiInvitations': 'Undangan RFI',
  'hub.nav.sup.rfqInvitations': 'Undangan RFQ',
  'hub.nav.sup.rfpInvitations': 'Undangan RFP',
  'hub.nav.sup.invoices': 'Faktur',
  'hub.nav.sup.performance': 'Kinerja saya',
  'hub.nav.sup.documents': 'Profil & dokumen',

  'hub.nav.util.title': 'Bantuan & administrasi',
  'hub.nav.util.glossary': 'Bantuan & glosarium',
  'hub.nav.util.roles': 'Peran',
  'hub.nav.util.processFlows': 'Alur proses',
  'hub.nav.util.interfaceMonitor': 'Monitor antarmuka',
  'hub.nav.util.workingCalendar': 'Kalender kerja',
  'hub.nav.util.threePls': 'Tautan pelacakan 3PL',
  'hub.nav.util.suppliers': 'Cara pembaruan stok pemasok',
  'hub.nav.util.qualification': 'Kualifikasi vendor',
  'hub.nav.util.sourcingTypes': 'Jenis sourcing',
  'hub.nav.util.planningGroups': 'Grup perencanaan',
  'hub.nav.util.mrpControllers': 'MRP controller (PIC)',
  'hub.nav.util.tolerances': 'Toleransi dan nilai aturan',
  'hub.nav.util.alertThresholds': 'Ambang peringatan dan periode data usang',
  'hub.nav.util.reasonCodes': 'Kode alasan',

  'hub.role.title': 'Menu untuk',
  'hub.role.hint':
    'Menampilkan bagian menu untuk peran ini. Tidak mengubah apa yang boleh Anda lakukan.',
  'hub.role.MP': 'Material Planner',
  'hub.role.BUY': 'Pembeli',
  'hub.role.FIN': 'Keuangan',
  'hub.role.ALL': 'Semua peran PTI',

  'hub.home.crumb': 'Beranda',
  'hub.home.pti.title': 'Tugas saya',
  'hub.home.pti.subtitle': 'Yang menunggu tindakan Anda, paling mendesak di atas.',
  'hub.home.weeklyPlan.title': 'Rencana mingguan, langkah {{step}} dari {{total}}: {{page}}',
  'hub.home.weeklyPlan.failing_other': 'Cek masukan: {{count}} pemeriksaan gagal',
  'hub.home.weeklyPlan.pass': 'Cek masukan: semua pemeriksaan lolos',
  'hub.home.weeklyPlan.unknown': 'Cek masukan: belum diperiksa',
  'hub.home.sup.title': 'Yang perlu dikerjakan',
  'hub.home.sup.subtitle':
    'Yang ditunggu Paragon dari Anda, dikelompokkan per area, tenggat terdekat di atas pada tiap area.',
  'hub.home.empty.title': 'Tidak ada yang perlu ditindaklanjuti',
  'hub.home.empty.body': 'Tugas baru muncul di sini begitu ada yang menunggu Anda.',
  'hub.home.open': 'Buka',
  'hub.home.severity.critical': 'Mendesak',
  'hub.home.severity.warning': 'Segera',
  'hub.home.severity.info': 'Untuk ditinjau',
  'hub.home.severity.upcoming': 'Mendatang',
  'hub.home.due': 'Jatuh tempo {{date}}',
  'hub.home.overdueBy_other': 'Terlambat {{count}} hari',
  'hub.home.noDeadline': 'Tidak ada tenggat tercatat',

  'hub.home.task.escalatedPo': 'Pesanan pembelian yang dieskalasi',
  'hub.home.task.rejectedPo': 'Pesanan pembelian yang ditolak',
  // BL-479 — Pengadaan memutuskan baris PO yang ditolak; planner diberi tahu saat ditutup.
  'hub.home.task.rejectedLineDecisions': 'Baris pesanan yang ditolak untuk diputuskan',
  'hub.home.task.closedPoLines': 'Baris pesanan ditutup',
  'hub.home.task.counterOffers': 'Penawaran balik pemasok untuk ditinjau',
  'hub.home.task.completionMoved': 'Pesanan yang perkiraan selesainya mundur',
  'hub.home.task.receipts': 'Penerimaan barang untuk ditinjau',
  'hub.home.task.inboundAsn': 'Pengiriman masuk untuk diterima',
  'hub.home.task.cancelledAsns': 'ASN dibatalkan',
  'hub.home.task.inboundAcknowledgment': 'Inbound menunggu konfirmasi',
  'hub.home.task.chase': 'Pemasok yang perlu ditindaklanjuti untuk prakiraan atau pengiriman',
  'hub.home.task.rfqAward': 'RFQ siap ditetapkan pemenangnya',
  'hub.home.task.negotiationClosing': 'Putaran negosiasi yang segera ditutup',
  'hub.home.task.sapMessagesFailed': 'Pesan SAP gagal terkirim',
  'hub.home.task.rfiToAnswer': 'RFI untuk dijawab',
  'hub.home.task.rfpToAnswer': 'RFP untuk dijawab',
  'hub.home.task.revisedQuote': 'Putaran RFQ untuk dijawab',
  'hub.home.task.overdueInvoices': 'Faktur pemasok yang lewat jatuh tempo',
  'hub.home.task.disputedReceipts': 'Selisih penerimaan yang disanggah pemasok',
  'hub.home.task.callOffsAtRisk': 'Call-off yang berisiko',
  'hub.home.task.callOffsApproval': 'Call-off yang menunggu persetujuan Anda',
  'hub.home.task.callOffsEscalated': 'Call-off yang dieskalasi',
  'hub.home.task.callOffsDrift':
    'Pergeseran pengiriman: pemasok terlambat atau tidak mengirim 2 call-off atau lebih untuk satu material',
  'hub.home.task.callOffsShortShipments': 'Pengiriman kurang',
  'hub.home.task.callOffsShortShipmentsLine': '{{number}} · pengiriman {{n}}',
  'hub.home.task.callOffsMissingAsn': 'Call-off yang dikirim tanpa ASN untuk ditindaklanjuti',
  'hub.home.task.inventoryHighAlerts': 'Peringatan stok dan kapasitas berisiko tinggi',
  'hub.home.task.capacityGaps': 'Pemasok dengan kapasitas di bawah kebutuhan',
  'hub.home.task.npdRopReview':
    'Tinjau ROP setelah pesanan pertama: material bukan NPD lagi, tinjau berdasarkan CO dan IR (permintaan nyata)',
  'hub.home.task.ropFisikPr': 'Pada ROP Fisik: kuantitas yang tidak tertutup PO terbuka',
  'hub.home.task.callOffNoNeedDate':
    'Call-off yang harus dibuat manual: tidak ada draf karena tanggal kebutuhan belum tersedia',
  'hub.home.task.missingCommitments': 'Komitmen prakiraan yang belum masuk',
  'hub.home.task.commitmentExceptions': 'Komitmen prakiraan di luar toleransi untuk ditinjau',
  'hub.home.task.requisitionsToApprove': 'Permintaan pembelian untuk disetujui',
  'hub.home.task.certsToReview': 'Sertifikat yang dideklarasikan untuk ditinjau',
  // UCX-P1 (BL-362) — four duties that had no My tasks row. [Proposed] labels.
  'hub.home.task.shelfLifeExceptions': 'Pengecualian ASN: umur simpan menunggu keputusan Anda',
  'hub.home.task.rejectedCallOffs': 'Call-off yang ditolak untuk diubah dan dikirim ulang',
  'hub.home.task.tradeNames': 'Nama dagang yang menunggu persetujuan',
  'hub.home.task.certificateRenewals':
    'Sertifikat yang akan kedaluwarsa: minta pemasok memperbaruinya',
  // UCX-P1 (BL-362) — the rows of the lanes or roles the seat does not hold.
  'hub.home.hidden.show.lanes':
    'Tugas untuk lane yang tidak Anda pegang disembunyikan (tampilkan {{count}})',
  'hub.home.hidden.show.roles':
    'Tugas untuk peran yang tidak Anda pegang disembunyikan (tampilkan {{count}})',
  'hub.home.hidden.hide.lanes': 'Sembunyikan baris lane yang tidak Anda pegang',
  'hub.home.hidden.hide.roles': 'Sembunyikan baris peran yang tidak Anda pegang',

  'hub.home.task.sup.confirmOrders': 'Pesanan pembelian yang perlu ditanggapi',
  'hub.home.task.sup.shippingNotice': 'Pesanan terkonfirmasi tanpa perkiraan tanggal selesai',
  'hub.home.task.sup.createAsn': 'Pesanan terkonfirmasi siap dikirim: buat ASN',
  'hub.home.task.sup.goToCallOffs':
    'Buka call-off: pesanan terkonfirmasi yang dikirim lewat call-off',
  'hub.home.task.sup.rfq': 'Undangan RFQ untuk dijawab',
  'hub.home.task.sup.certs': 'Sertifikat kedaluwarsa atau akan kedaluwarsa',
  'hub.home.task.sup.docsRequested': 'Dokumen yang diminta PTI',
  'hub.home.task.sup.invoices': 'Faktur yang menunggu pembayaran',
  'hub.home.task.sup.receiptDiscrepancies': 'Selisih penerimaan untuk diakui atau disanggah',
  'hub.home.task.sup.returnedInvoices':
    'Faktur yang dikembalikan untuk diperbaiki dan dikirim ulang',
  'hub.home.task.sup.callOffsConfirm': 'Call-off yang perlu dikonfirmasi',
  'hub.home.task.sup.callOffsDue':
    'Call-off yang jatuh tempo dalam 7 hari tanpa ASN atau pemberitahuan pengiriman',
  'hub.home.task.sup.callOffsMissingAsn': 'Call-off dari PTI: ASN-nya belum ada',
  // BL-463b (task 12B) — pengiriman tanpa data batch, tanggal paling awal dulu.
  'hub.home.task.sup.callOffsBatch': 'Pengiriman tanpa data batch',
  'hub.home.task.sup.callOffsBatchLine': '{{number}} · pengiriman {{n}} · {{date}}',
  'hub.home.task.sup.staleStock': 'Angka stok yang perlu diperbarui',
  'hub.home.task.sup.capacityDue': 'Pembaruan kapasitas diperlukan',
  'hub.home.task.sup.newForecast': 'Versi prakiraan baru untuk ditinjau',
  'hub.home.task.sup.commitmentsDueSoon': 'Komitmen prakiraan yang segera jatuh tempo',
  'hub.home.task.sup.commitmentsOverdue': 'Komitmen prakiraan yang lewat tenggat',
  'hub.home.task.sup.revisionRequested': 'Komitmen prakiraan yang diminta PTI untuk direvisi',
  'hub.home.lane.other': 'Faktur dan dokumen',
  'hub.home.task.sup.awarded': 'Dimenangkan oleh Anda · {{event}} · {{share}}',
  'hub.home.poFollowsFromSap': 'Pesanan pembelian (PO) menyusul dari SAP',
  'hub.home.nextEvent': '{{event}} · {{when}}',
  'hub.home.daysLeft_other': '{{count}} hari lagi',
  'hub.home.dueToday': 'jatuh tempo hari ini',
  'hub.nav.count.rounds_other': '{{count}} putaran',
  'topbar.notices.empty': 'Belum ada kabar pemenangan',
  'topbar.notices.awarded': 'Dimenangkan oleh Anda · {{event}} · {{share}}',
  'topbar.notices.withdrawn': 'Pemenangan ditarik · {{event}} · {{date}}',
  'topbar.notices.new': 'Baru',
  'topbar.notices.unreadCount': 'Notifikasi: {{n}} belum dibaca',
  'topbar.notificationsCount': 'Notifikasi: {{n}}',
  'topbar.todo.count_other': 'Tugas: {{count}} item terbuka',

  'hub.sample.label': 'Data contoh',
  'hub.sample.hint':
    'Angka hanya contoh. Tindakan berjalan, tetapi perubahan hilang saat halaman dimuat ulang.',
  'hub.sample.hintKept':
    'Angka hanya contoh. Tindakan berjalan, dan browser ini menyimpan perubahan Anda saat halaman dimuat ulang.',

  'hub.dataset.title': 'Data contoh: Januari sampai Maret 2027',
  'hub.dataset.week': 'Minggu',
  'hub.dataset.leave': 'Kembali ke data contoh biasa'
};
