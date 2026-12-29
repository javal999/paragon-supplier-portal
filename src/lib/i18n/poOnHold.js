// PO On Hold i18n fragment (PEX-7, PEX-8; BL-270, BL-271, BL-272). Namespace: poh.*
// Business language only (SC-04). The team term "lead time" is kept in Indonesian
// (TL-D17); the fulfil-by line reuses the `co.sla.*` keys, unchanged.
// Mono data (quantities, dates) is rendered through <Data> and never keyed.

/** @type {Record<string, string>} */
export const poOnHoldEn = {
  'poh.title': 'PO On Hold',
  'poh.intro.pti':
    'One row per PO line. The leftover is the line’s open quantity less the plan it can still use up to its end date (DA inside the lead time, LTP A after it). The end date is today or later: Expected leftover, nothing to decide yet. Days 1 to 14 after the end date: In grace. From day 15: PO On Hold. Suggest what to do with a leftover; the supplier chooses the option, and it takes effect when the waiting period ends.',
  'poh.intro.sup':
    'One row per PO line of PTI’s open quantity that demand anticipation (DA) does not absorb. The end date is today or later: Expected leftover, nothing to decide yet. Days 1 to 14 after the end date: In grace. From day 15: PO On Hold. PTI suggests what to do with a leftover. You choose the option before the time to choose ends; if you do not, PTI’s suggestion applies.',
  'poh.empty': 'Nothing is on hold: demand anticipation absorbs the open PO quantity.',
  'poh.col.supplier': 'Supplier',
  'poh.col.material': 'Material',
  'poh.col.ospo': 'Open PO (OSPO)',
  'poh.col.da': 'DA not yet called off',
  // BL-324 (owner, 2026-11-19) — the cell keeps the decision-4 reading and says
  // what it leaves out, so it does not read as a contradiction of the room.
  'poh.da.note':
    'Excludes PO On Hold call-offs: an execution takes the quantity out of hold, so they are not counted against DA.',
  'poh.col.qty': 'Leftover',
  // BL-481c — the plan the PO line can still use, the PO line's end date and
  // its state (Expected leftover, In grace, PO On Hold).
  'poh.col.plan': 'Plan still to use',
  'poh.plan.note': 'Plan not yet called off up to this PO line’s end date.',
  'poh.col.end': 'End date',
  'poh.col.grace': 'Grace period',
  'poh.col.decision': 'Decision',
  'poh.state.expected': 'Expected leftover',
  'poh.state.inGrace': 'In grace',
  'poh.state.onHold': 'PO On Hold',
  'poh.end.source.validity': 'Validity end date',
  'poh.end.source.delivery': 'Delivery date',
  'poh.end.source.estimated': 'Estimated: order date + lead time',
  'poh.reconciliation': 'Reconciliation date',
  'poh.plan.through': 'Plan compared through week of',
  'poh.plan.short': 'The plan has no figures up to the end date: the hub uses the weeks it has.',
  'poh.expected.note':
    'Expected leftover: no option can be suggested or chosen before the end date.',
  'poh.lastChoice': 'Last day to choose',
  'poh.onHoldSince': 'On hold since',
  'poh.choose.finalNow': 'Your choice is final and applies on the day you choose.',
  'poh.dueBy': 'Decision due',
  'poh.daysLeft_one': '({{count}} day left)',
  'poh.daysLeft_other': '({{count}} days left)',
  'poh.graceEnded': 'Grace period ended',
  'poh.graceStarted': 'Started',
  'poh.settings.grace': 'Grace period (calendar days)',
  'poh.settings.noMove': 'No stock movement period (working days)',
  'poh.settings.default': 'default',
  'poh.settings.edit': 'Edit periods',
  'poh.settings.save': 'Save periods',
  'poh.settings.cancel': 'Cancel',
  'poh.settings.invalid': 'Enter whole days, from 0 to 365.',
  'poh.settings.saved': 'Periods saved for {{material}}.',
  'poh.opt.fsOnly': 'Feedstock (FS) only',
  'poh.opt.fsSpread': 'FS + spread',
  'poh.opt.fg': 'Absorb as finished goods (FG)',
  'poh.opt.fsOnly.does':
    'At the end of the grace period the whole remainder is taken as feedstock in one call-off.',
  'poh.opt.fsSpread.does':
    'At the end of the grace period the remainder is spread over the next weeks’ call-offs, following DA.',
  'poh.opt.fg.does':
    'At the end of the grace period the remainder is absorbed as FG up to the FG cap; the rest stays on hold and goes back to the planner.',
  'poh.status.noSuggestion': 'No suggestion yet',
  'poh.status.awaitingSupplier': 'Suggested: {{option}}. Waiting for the supplier.',
  'poh.status.chosen': 'The supplier chose: {{option}}',
  'poh.status.noSupplierResponse':
    'No supplier response: the planner’s suggestion applies: {{option}}',
  'poh.status.backToPlanner': 'No decision yet: back to the planner',
  'poh.suggest.label': 'Suggest an option',
  'poh.suggest.send': 'Send suggestion',
  'poh.suggest.preselected': 'Pre-selected from the conditions. You can change it before sending.',
  'poh.suggest.none': 'No option fits the conditions yet. Choose one to send.',
  'poh.suggest.sent': 'Suggestion sent for {{material}}.',
  // UCX-P6 (BL-367) · UCX-PD22 — the suggestions go out together. [Proposed] labels.
  'poh.suggest.sendAll': 'Send the preselected suggestions together ({{count}})',
  'poh.suggest.sendAllHint': 'You can change any line before sending.',
  'poh.suggest.sentAll': '{{count}} suggestions sent.',
  // UCX-P6 · UCX-F12 — FG cap is the one term a source defines (PEX-8 BR-03).
  'poh.hint.fgCap':
    'Max PTI plus the smaller of Max Supplier and the supplier’s stock on hand, less PTI’s stock on hand, never below 0.',
  'poh.again.note':
    'Part of this line is still on hold after the execution. Suggest again to start round {{round}}: the supplier chooses again within the grace period from today, and the row stays PO On Hold.',
  'poh.again.send': 'Suggest again',
  'poh.round': 'Round {{round}}',
  'poh.choose.label': 'Your choice',
  'poh.choose.send': 'Confirm choice',
  'poh.choose.final': 'Your choice is final.',
  'poh.choose.sent': 'Your choice is recorded for {{material}}.',
  'poh.choose.waiting': 'Waiting for PTI’s suggestion.',
  'poh.refused': 'Not saved: {{reason}}',
  'poh.exec.scheduled': 'Scheduled for',
  'poh.exec.blocked.noCap': 'Not run yet: the FG cap cannot be computed (Max PTI not on record).',
  'poh.exec.blocked.noLeadTime':
    'Not run yet: no lead time on record, so there is no fulfil-by date.',
  'poh.exec.executed': 'Executed on',
  'poh.exec.bySystem': 'by the system',
  'poh.exec.noSupplierResponse': 'no supplier response',
  'poh.exec.preview': 'Preview (read only): what the end of the grace period does if it runs now',
  'poh.exec.callOff': 'Call-off',
  'poh.exec.needBy': 'needed by',
  'poh.exec.weekOf': 'week of',
  'poh.exec.absorbed': 'Absorbed as FG on PO',
  'poh.exec.created': 'Created',
  'poh.exec.callOffs': 'call-offs',
  'poh.exec.stays': 'Stays on hold, back to the planner:',
  'poh.exec.nothing': 'Nothing would be created.',
  'poh.exec.noRoom.fsSpread':
    'No room left: no week can take another call-off. A week takes at most its DA, and call-offs from earlier rounds count.',
  'poh.exec.noRoom.fg':
    'No room left: the FG cap is used up. What earlier rounds absorbed counts against it.',
  'poh.settings.pipo': 'PIPO material',
  'poh.settings.pipo.unset': 'Not set (counts as no)',
  'poh.settings.pipo.yes': 'Yes',
  'poh.settings.pipo.no': 'No',
  'poh.maxPti.label': 'Max PTI',
  'poh.maxPti.none': 'Max PTI not on record',
  'poh.maxPti.calculated': 'Calculated, not yet set',
  'poh.maxPti.change': 'Change on Safety stock targets',
  'poh.fact.pipoDefault': 'PIPO flag not set: counted as not PIPO',
  'poh.fact.pipo': 'PIPO flag not on record',
  'poh.fact.movement': 'No stock movement on record',
  'poh.cap': 'FG cap',
  'poh.outcome.fs': 'Taken as feedstock:',
  'poh.outcome.spread': 'Spread over the next weeks:',
  'poh.outcome.fg': 'Absorbed as FG:',
  'poh.outcome.stay': 'Stays on hold:',
  'poh.history.suggested': 'Suggested',
  'poh.history.chosen': 'Chosen',
  'poh.link': 'PO On Hold:',
  'poh.link.none': 'No PO On Hold line',
  'poh.link.status': 'Status:',
  'poh.link.go': 'See the PO On Hold line',
  // PEX-12 [Proposed] — the recommended action (read only) and PO cancellation requests.
  'poh.rec.title': 'Recommended action',
  'poh.rec.proposed':
    'Proposed: awaiting owner review (PEX-12). Read only: nothing runs by itself.',
  // UCX-P9 (BL-370) · UCX-F25 — the supplier reads the same state without the
  // internal code; the PTI note keeps it (PTI screens may keep codes).
  'poh.rec.proposedSupplier':
    'Proposed: waiting for Paragon’s decision. Read only: nothing runs by itself.',
  'poh.rec.action.autoAbsorb': 'Auto absorb',
  'poh.rec.action.autoCarryOver': 'Auto carry-over',
  'poh.rec.action.manual': 'Manual',
  'poh.rec.reason.withinAbsorb':
    'PO On Hold is {{pct}}% of the open PO quantity, within the {{limit}}% set for this material class.',
  'poh.rec.reason.withinCarry':
    'PO On Hold is {{pct}}% of the open PO quantity, within the {{limit}}% set for this material class.',
  'poh.rec.reason.noThreshold': 'no threshold set',
  'poh.rec.reason.noOspo': 'there is no open PO quantity to take a share of',
  'poh.rec.reason.aboveThreshold':
    'PO On Hold is {{pct}}% of the open PO quantity, above the threshold set for this material class',
  'poh.rec.reason.conditionsNotMet':
    'the conditions of the options that have a threshold do not hold for this line',
  'poh.rec.reason.noCap': 'the FG cap cannot be computed (Max PTI not on record)',
  'poh.rec.reason.overCap': 'the quantity is above the FG cap',
  'poh.rec.thresholds': 'Thresholds for material class {{class}}',
  'poh.rec.absorbMax': 'Auto absorb up to (% of open PO)',
  'poh.rec.carryMax': 'Auto carry-over up to (% of open PO)',
  'poh.rec.thresholdsEmpty': 'Leave empty if not set',
  'poh.rec.invalid': 'Enter a whole number from 0 to 100, or leave empty.',
  'poh.cancel.title': 'PO cancellation',
  'poh.cancel.proposed':
    'Proposed: awaiting owner review (PEX-12). Request only, not sent to SAP: the PO keeps its status.',
  'poh.cancel.proposedSupplier':
    'Proposed: waiting for Paragon’s decision. A request only: the PO keeps its status.',
  'poh.cancel.request': 'Request cancellation',
  'poh.cancel.reason': 'Reason (at least 10 characters)',
  'poh.cancel.send': 'Send request',
  'poh.cancel.sent': 'Cancellation requested for {{po}}. Request only, not sent to SAP.',
  'poh.cancel.requested': 'Cancellation requested on {{date}}. Waiting for the supplier.',
  'poh.cancel.acknowledged': 'Supplier acknowledged on {{date}}.',
  'poh.cancel.ack': 'Acknowledge',
  'poh.cancel.acked': 'Acknowledged the cancellation request for {{po}}.',
  'poh.cancel.noteSup': 'PTI asks to cancel this PO. Request only, not sent to SAP.'
};

/** @type {Record<string, string>} */
export const poOnHoldId = {
  'poh.title': 'PO On Hold',
  'poh.intro.pti':
    'Satu baris per baris PO. Sisanya adalah kuantitas terbuka baris itu dikurangi rencana yang masih bisa dipakai sampai tanggal akhirnya (DA di dalam lead time, LTP A setelahnya). Tanggal akhir hari ini atau setelahnya: Sisa yang diperkirakan, belum ada yang diputuskan. Hari 1 sampai 14 setelah tanggal akhir: Dalam masa tenggang. Mulai hari 15: PO On Hold. Usulkan apa yang dilakukan dengan sisa itu; pemasok memilih opsi, yang berlaku saat masa tunggu berakhir.',
  'poh.intro.sup':
    'Satu baris per baris PO atas kuantitas PO terbuka dari PTI yang tidak diserap antisipasi permintaan (DA). Tanggal akhir hari ini atau setelahnya: Sisa yang diperkirakan, belum ada yang diputuskan. Hari 1 sampai 14 setelah tanggal akhir: Dalam masa tenggang. Mulai hari 15: PO On Hold. PTI mengusulkan apa yang dilakukan dengan sisa itu. Anda memilih opsi sebelum masa memilih berakhir; jika tidak, usulan PTI berlaku.',
  'poh.empty': 'Tidak ada yang ditahan: antisipasi permintaan menyerap kuantitas PO terbuka.',
  'poh.col.supplier': 'Pemasok',
  'poh.col.material': 'Material',
  'poh.col.ospo': 'PO terbuka (OSPO)',
  'poh.col.da': 'DA yang belum di-call-off',
  // BL-324 — the same note in Indonesian.
  'poh.da.note':
    'Tidak termasuk call-off PO On Hold: eksekusi mengeluarkan kuantitas itu dari tahanan, jadi tidak dihitung terhadap DA.',
  'poh.col.qty': 'Sisa',
  'poh.col.plan': 'Rencana yang masih akan dipakai',
  'poh.plan.note': 'Rencana yang belum di-call-off sampai tanggal akhir baris PO ini.',
  'poh.col.end': 'Tanggal akhir',
  'poh.col.grace': 'Masa tenggang',
  'poh.col.decision': 'Keputusan',
  'poh.state.expected': 'Sisa yang diperkirakan',
  'poh.state.inGrace': 'Dalam masa tenggang',
  'poh.state.onHold': 'PO On Hold',
  'poh.end.source.validity': 'Tanggal akhir berlaku',
  'poh.end.source.delivery': 'Tanggal kirim',
  'poh.end.source.estimated': 'Perkiraan: tanggal pesan + lead time',
  'poh.reconciliation': 'Tanggal rekonsiliasi',
  'poh.plan.through': 'Rencana dibandingkan sampai minggu',
  'poh.plan.short':
    'Rencana belum punya angka sampai tanggal akhir: hub memakai minggu yang tersedia.',
  'poh.expected.note':
    'Sisa yang diperkirakan: belum ada opsi yang dapat diusulkan atau dipilih sebelum tanggal akhir.',
  'poh.lastChoice': 'Hari terakhir memilih',
  'poh.onHoldSince': 'Ditahan sejak',
  'poh.choose.finalNow': 'Pilihan Anda bersifat final dan berlaku pada hari Anda memilih.',
  'poh.dueBy': 'Keputusan jatuh tempo',
  'poh.daysLeft_other': '(sisa {{count}} hari)',
  'poh.graceEnded': 'Masa tenggang berakhir',
  'poh.graceStarted': 'Dimulai',
  'poh.settings.grace': 'Masa tenggang (hari kalender)',
  'poh.settings.noMove': 'Periode tanpa pergerakan stok (hari kerja)',
  'poh.settings.default': 'bawaan',
  'poh.settings.edit': 'Ubah periode',
  'poh.settings.save': 'Simpan periode',
  'poh.settings.cancel': 'Batal',
  'poh.settings.invalid': 'Masukkan hari bulat, dari 0 sampai 365.',
  'poh.settings.saved': 'Periode disimpan untuk {{material}}.',
  'poh.opt.fsOnly': 'Hanya feedstock (FS)',
  'poh.opt.fsSpread': 'FS + sebaran',
  'poh.opt.fg': 'Serap sebagai barang jadi (FG)',
  'poh.opt.fsOnly.does':
    'Di akhir masa tenggang seluruh sisa diambil sebagai feedstock dalam satu call-off.',
  'poh.opt.fsSpread.does':
    'Di akhir masa tenggang sisa disebar ke call-off minggu-minggu berikutnya, mengikuti DA.',
  'poh.opt.fg.does':
    'Di akhir masa tenggang sisa diserap sebagai FG sampai batas FG; sisanya tetap ditahan dan kembali ke perencana.',
  'poh.status.noSuggestion': 'Belum ada usulan',
  'poh.status.awaitingSupplier': 'Diusulkan: {{option}}. Menunggu pemasok.',
  'poh.status.chosen': 'Pemasok memilih: {{option}}',
  'poh.status.noSupplierResponse': 'Pemasok tidak menanggapi: usulan perencana berlaku: {{option}}',
  'poh.status.backToPlanner': 'Belum ada keputusan: kembali ke perencana',
  'poh.suggest.label': 'Usulkan satu opsi',
  'poh.suggest.send': 'Kirim usulan',
  'poh.suggest.preselected':
    'Dipilih otomatis dari kondisinya. Anda dapat mengubahnya sebelum mengirim.',
  'poh.suggest.none': 'Belum ada opsi yang sesuai dengan kondisinya. Pilih satu untuk dikirim.',
  'poh.suggest.sent': 'Usulan terkirim untuk {{material}}.',
  'poh.suggest.sendAll': 'Kirim usulan terpilih sekaligus ({{count}})',
  'poh.suggest.sendAllHint': 'Anda dapat mengubah setiap baris sebelum mengirim.',
  'poh.suggest.sentAll': '{{count}} usulan terkirim.',
  'poh.hint.fgCap':
    'Max PTI ditambah yang lebih kecil antara Max Supplier dan stok pemasok, dikurangi stok PTI, tidak pernah di bawah 0.',
  'poh.again.note':
    'Sebagian baris ini masih ditahan setelah eksekusi. Usulkan lagi untuk memulai putaran {{round}}: pemasok memilih lagi dalam masa tenggang sejak hari ini, dan baris tetap PO On Hold.',
  'poh.again.send': 'Usulkan lagi',
  'poh.round': 'Putaran {{round}}',
  'poh.choose.label': 'Pilihan Anda',
  'poh.choose.send': 'Konfirmasi pilihan',
  'poh.choose.final': 'Pilihan Anda bersifat final.',
  'poh.choose.sent': 'Pilihan Anda tercatat untuk {{material}}.',
  'poh.choose.waiting': 'Menunggu usulan PTI.',
  'poh.refused': 'Tidak disimpan: {{reason}}',
  'poh.exec.scheduled': 'Dijadwalkan pada',
  'poh.exec.blocked.noCap':
    'Belum dijalankan: batas FG tidak dapat dihitung (Max PTI belum tercatat).',
  'poh.exec.blocked.noLeadTime':
    'Belum dijalankan: lead time belum tercatat, jadi tidak ada tanggal penuhi paling lambat.',
  'poh.exec.executed': 'Dijalankan pada',
  'poh.exec.bySystem': 'oleh sistem',
  'poh.exec.noSupplierResponse': 'tanpa respons pemasok',
  'poh.exec.preview':
    'Pratinjau (hanya baca): yang dilakukan di akhir masa tenggang bila dijalankan sekarang',
  'poh.exec.callOff': 'Call-off',
  'poh.exec.needBy': 'dibutuhkan pada',
  'poh.exec.weekOf': 'minggu',
  'poh.exec.absorbed': 'Diserap sebagai FG pada PO',
  'poh.exec.created': 'Dibuat',
  'poh.exec.callOffs': 'call-off',
  'poh.exec.stays': 'Tetap ditahan, kembali ke perencana:',
  'poh.exec.nothing': 'Tidak ada yang akan dibuat.',
  'poh.exec.noRoom.fsSpread':
    'Tidak ada ruang tersisa: tidak ada minggu yang bisa menerima call-off lagi. Satu minggu menerima paling banyak DA-nya, dan call-off dari putaran sebelumnya ikut dihitung.',
  'poh.exec.noRoom.fg':
    'Tidak ada ruang tersisa: batas FG sudah terpakai. Yang diserap putaran sebelumnya ikut dihitung terhadap batas itu.',
  'poh.settings.pipo': 'Material PIPO',
  'poh.settings.pipo.unset': 'Belum diatur (dihitung tidak)',
  'poh.settings.pipo.yes': 'Ya',
  'poh.settings.pipo.no': 'Tidak',
  'poh.maxPti.label': 'Max PTI',
  'poh.maxPti.none': 'Max PTI belum tercatat',
  'poh.maxPti.calculated': 'Dihitung, belum ditetapkan',
  'poh.maxPti.change': 'Ubah di target Safety stock',
  'poh.fact.pipoDefault': 'Tanda PIPO belum diatur: dihitung bukan PIPO',
  'poh.fact.pipo': 'Tanda PIPO belum tercatat',
  'poh.fact.movement': 'Belum ada pergerakan stok tercatat',
  'poh.cap': 'Batas FG',
  'poh.outcome.fs': 'Diambil sebagai feedstock:',
  'poh.outcome.spread': 'Disebar ke minggu-minggu berikutnya:',
  'poh.outcome.fg': 'Diserap sebagai FG:',
  'poh.outcome.stay': 'Tetap ditahan:',
  'poh.history.suggested': 'Diusulkan',
  'poh.history.chosen': 'Dipilih',
  'poh.link': 'PO On Hold:',
  'poh.link.none': 'Tidak ada baris PO On Hold',
  'poh.link.status': 'Status:',
  'poh.link.go': 'Lihat baris PO On Hold',
  // PEX-12 [Usulan] — tindakan yang disarankan (hanya baca) dan permintaan pembatalan PO.
  'poh.rec.title': 'Tindakan yang disarankan',
  'poh.rec.proposed':
    'Usulan: menunggu tinjauan pemilik (PEX-12). Hanya baca: tidak ada yang berjalan sendiri.',
  'poh.rec.proposedSupplier':
    'Usulan: menunggu keputusan Paragon. Hanya baca: tidak ada yang berjalan sendiri.',
  'poh.rec.action.autoAbsorb': 'Serap otomatis',
  'poh.rec.action.autoCarryOver': 'Geser otomatis',
  'poh.rec.action.manual': 'Manual',
  'poh.rec.reason.withinAbsorb':
    'PO On Hold {{pct}}% dari kuantitas PO terbuka, dalam batas {{limit}}% yang diatur untuk kelas material ini.',
  'poh.rec.reason.withinCarry':
    'PO On Hold {{pct}}% dari kuantitas PO terbuka, dalam batas {{limit}}% yang diatur untuk kelas material ini.',
  'poh.rec.reason.noThreshold': 'batas belum diatur',
  'poh.rec.reason.noOspo': 'tidak ada kuantitas PO terbuka untuk dihitung persentasenya',
  'poh.rec.reason.aboveThreshold':
    'PO On Hold {{pct}}% dari kuantitas PO terbuka, di atas batas yang diatur untuk kelas material ini',
  'poh.rec.reason.conditionsNotMet': 'syarat opsi yang punya batas tidak terpenuhi untuk baris ini',
  'poh.rec.reason.noCap': 'batas FG tidak dapat dihitung (Max PTI belum tercatat)',
  'poh.rec.reason.overCap': 'kuantitas di atas batas FG',
  'poh.rec.thresholds': 'Batas untuk kelas material {{class}}',
  'poh.rec.absorbMax': 'Serap otomatis sampai (% dari PO terbuka)',
  'poh.rec.carryMax': 'Geser otomatis sampai (% dari PO terbuka)',
  'poh.rec.thresholdsEmpty': 'Kosongkan bila belum diatur',
  'poh.rec.invalid': 'Isi bilangan bulat 0 sampai 100, atau kosongkan.',
  'poh.cancel.title': 'Pembatalan PO',
  'poh.cancel.proposed':
    'Usulan: menunggu tinjauan pemilik (PEX-12). Hanya permintaan, tidak dikirim ke SAP: status PO tidak berubah.',
  'poh.cancel.proposedSupplier':
    'Usulan: menunggu keputusan Paragon. Hanya permintaan: status PO tidak berubah.',
  'poh.cancel.request': 'Minta pembatalan',
  'poh.cancel.reason': 'Alasan (minimal 10 karakter)',
  'poh.cancel.send': 'Kirim permintaan',
  'poh.cancel.sent': 'Pembatalan {{po}} diminta. Hanya permintaan, tidak dikirim ke SAP.',
  'poh.cancel.requested': 'Pembatalan diminta pada {{date}}. Menunggu pemasok.',
  'poh.cancel.acknowledged': 'Pemasok mengakui pada {{date}}.',
  'poh.cancel.ack': 'Akui',
  'poh.cancel.acked': 'Permintaan pembatalan {{po}} diakui.',
  'poh.cancel.noteSup': 'PTI meminta pembatalan PO ini. Hanya permintaan, tidak dikirim ke SAP.'
};
