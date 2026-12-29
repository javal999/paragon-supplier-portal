// ─────────────────────────────────────────────────────────────────────────────
// BL-481b (CLO-7) — call-offs on their way: `incomingFor` in `callOffRules.js`
// and the PR quantity that subtracts them (AC-10 to AC-14, AC-16 to AC-19,
// AC-21).
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { incomingFor } from './callOffRules';
import { withCallOffLines } from './callOffLines';
import { blanketBalances } from './supplyBelowDemandRules';
import { rollingDaFigure } from './demandAnticipationRules';
import { OSIP_RULES } from './osipRules';
/** @import { CallOff } from '../data/types' */
/** @import { OsipRules } from './osipRules' */

const NOW = '2026-09-10T03:00:00.000Z';
const S = 'sup-1';
const M = 'M-1';
/** z = 0 takes the safety order out, so the LTP gives the ROP Order. */
const NO_SAFETY = /** @type {OsipRules} */ ({ ...OSIP_RULES, z: 0 });
const WEEKS = ['2026-09-07', '2026-09-14', '2026-09-21'];
/**
 * A call-off with one line for M-1 (or the given quantity on `lines`).
 * @param {string} id
 * @param {Partial<CallOff> & { readonly lines?: readonly import('../data/types').CallOffLine[] }} [over]
 * @returns {CallOff}
 */
const callOff = (id, over = {}) => {
  const quantity = over.quantity ?? 0;
  const base = {
    id,
    callOffNumber: `CO-${id}`,
    poId: 'po-1',
    poNumber: 'PO-1',
    poLineId: 'li-1',
    supplierId: S,
    supplierName: 'Supplier',
    materialCode: M,
    description: 'Material',
    uom: 'PCS',
    unitPrice: 1,
    currency: 'IDR',
    quantity,
    needDate: '2026-09-20',
    type: 'jit',
    status: 'Awaiting Confirmation',
    dispatches: [],
    notes: [],
    ...over
  };
  const lines = over.lines ?? [
    { poId: 'po-1', poNumber: 'PO-1', poLineId: 'li-1', materialCode: M, quantity }
  ];
  return /** @type {CallOff} */ (withCallOffLines(base, lines));
};

/**
 * A confirmed answer accepted (or awaiting approval).
 * @param {number} quantity
 * @param {'auto' | 'awaiting' | 'approved'} [approval]
 */
const confirmed = (quantity, approval = 'auto') =>
  /** @type {import('../data/types').CallOffConfirmation} */ ({
    kind: 'confirm',
    deliveries: [{ quantity, date: '2026-09-20' }],
    confirmedAt: '2026-09-08T03:00:00.000Z',
    approval
  });

/** @param {number} quantity @returns {import('../data/types').PurchaseOrder} */
const po = (quantity) =>
  /** @type {import('../data/types').PurchaseOrder} */ (
    /** @type {unknown} */ ({
      id: 'po-1',
      poNumber: 'PO-1',
      orderDate: '2026-08-01',
      supplierId: S,
      status: 'Confirmed',
      documentType: 'mrp',
      lineItems: [
        { id: 'li-1', materialCode: M, quantity, unitPrice: 1, description: 'Material', uom: 'PCS' }
      ]
    })
  );

/** @param {number} shippedQty @param {Partial<import('../data/types').ASN>} [over] @returns {import('../data/types').ASN} */
const asn = (shippedQty, over = {}) =>
  /** @type {import('../data/types').ASN} */ (
    /** @type {unknown} */ ({
      asnNumber: 'ASN-1',
      supplierId: S,
      poReference: 'PO-1',
      status: 'Submitted',
      carrier: 'Carrier',
      trackingNumber: 'TRK',
      eta: '2026-09-20',
      shipDate: '2026-09-18',
      details: {
        originCity: 'Jakarta',
        destinationWarehouse: 'J6',
        totalCartons: 1,
        grossWeightKg: 1,
        temperatureRequirement: 'AMB'
      },
      lineItems: [{ materialCode: M, shippedQty }],
      ...over
    })
  );

/** @param {number} qty @param {Partial<import('@data/mockGoodsReceipts').GoodsReceipt>} [over] @returns {import('@data/mockGoodsReceipts').GoodsReceipt} */
const receipt = (qty, over = {}) =>
  /** @type {import('@data/mockGoodsReceipts').GoodsReceipt} */ (
    /** @type {unknown} */ ({
      id: 'gr-1',
      grNumber: 'GR-1',
      asnId: 'asn-1',
      asnNumber: 'ASN-1',
      poNumber: 'PO-1',
      supplierId: S,
      supplierName: 'Supplier',
      receivedDate: '2026-09-20',
      receivedBy: 'Operator',
      status: 'Pending Inspection',
      inspectionResults: [
        {
          materialCode: M,
          description: 'Material',
          qtyExpected: qty,
          qtyReceived: qty,
          qtyAccepted: 0,
          qtyRejected: 0,
          visualCheck: 'Pending',
          packagingCheck: 'Pending'
        }
      ],
      disposition: 'Pending',
      ...over
    })
  );

/** @param {number} incoming */
const prWithIncoming = (incoming, soh = 200, ospoOpen = 100) =>
  rollingDaFigure(
    {
      weeks: WEEKS,
      ltp: [350, 360, 0],
      leadTimeWeeks: 2,
      mpq: 0,
      soh,
      ospoOpen,
      previous: null,
      callOffPrev: 0,
      carries: [],
      callOff: 0,
      agreedFirstOutside: false,
      salesOrderQty4w: null,
      ospr: 0,
      incoming
    },
    NO_SAFETY
  );

describe('BL-481b — call-offs on their way', () => {
  it('AC-10 — call-off 100 on its way: PR 110; release 50 more: open PO 250, 150 on its way, PR stays 110', () => {
    const c100 = callOff('c100', { quantity: 100 });
    const first = incomingFor({
      callOffs: [c100],
      receipts: [],
      asns: [],
      pos: [po(400)],
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    expect(first.total).toBe(100);
    expect(prWithIncoming(first.total, 200, 300).pr).toBe(110);

    const c50 = callOff('c50', { quantity: 50 });
    const callOffs = [c100, c50];
    const pos = [po(400)];
    expect(blanketBalances(pos, callOffs, S, M).reduce((n, l) => n + l.balance, 0)).toBe(250);
    const second = incomingFor({
      callOffs,
      receipts: [],
      asns: [],
      pos,
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    expect(second.total).toBe(150);
    expect(prWithIncoming(second.total, 200, 250).pr).toBe(110);
  });

  it('AC-11 — the supplier confirms 40 of the 50 and PTI accepts: 140 on its way, PR 120', () => {
    const c100 = callOff('c100', { quantity: 100 });
    const c50 = callOff('c50', {
      quantity: 50,
      status: 'Partially Confirmed',
      confirmation: confirmed(40)
    });
    const inc = incomingFor({
      callOffs: [c100, c50],
      receipts: [],
      asns: [],
      pos: [po(400)],
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    expect(inc.stages.notConfirmed.qty).toBe(100);
    expect(inc.stages.confirmedNotSent.qty).toBe(40);
    expect(inc.total).toBe(140);
    expect(prWithIncoming(inc.total, 200, 250).pr).toBe(120);
  });

  it('AC-12 — the first 100 are received and approved, stock rises to 300: 40 on its way, PR stays 120', () => {
    const c100 = callOff('c100', {
      quantity: 100,
      status: 'Confirmed',
      confirmation: confirmed(100)
    });
    const c50 = callOff('c50', {
      quantity: 50,
      needDate: '2026-10-20',
      status: 'Partially Confirmed',
      confirmation: confirmed(40)
    });
    const inc = incomingFor({
      callOffs: [c100, c50],
      receipts: [receipt(100, { status: 'Approved' })],
      asns: [],
      pos: [po(400)],
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    expect(inc.total).toBe(40);
    expect(inc.stages.waitingQc.qty).toBe(0);
    expect(prWithIncoming(inc.total, 300, 250).pr).toBe(120);
  });

  it('AC-13 — a draft of 50 changes nothing; rejecting a released 50 puts it back on the open PO, PR stays the same', () => {
    const c100 = callOff('c100', { quantity: 100 });
    const pos = [po(400)];
    const baseline = incomingFor({
      callOffs: [c100],
      receipts: [],
      asns: [],
      pos,
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    const baseOpen = blanketBalances(pos, [c100], S, M).reduce((n, l) => n + l.balance, 0);
    const basePr = prWithIncoming(baseline.total, 200, baseOpen).pr;
    expect(baseOpen).toBe(300);
    expect(basePr).toBe(110);

    const draft = callOff('d50', { quantity: 50, status: 'Draft' });
    expect(
      incomingFor({
        callOffs: [c100, draft],
        receipts: [],
        asns: [],
        pos,
        supplierId: S,
        materialCode: M,
        nowIso: NOW
      }).total
    ).toBe(100);
    expect(blanketBalances(pos, [c100, draft], S, M).reduce((n, l) => n + l.balance, 0)).toBe(300);

    // A released 50 counted; rejecting it puts the 50 back on the open PO.
    const released = callOff('r50', { quantity: 50 });
    const before = incomingFor({
      callOffs: [c100, released],
      receipts: [],
      asns: [],
      pos,
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    const openBefore = blanketBalances(pos, [c100, released], S, M).reduce(
      (n, l) => n + l.balance,
      0
    );
    expect(openBefore).toBe(250);
    expect(prWithIncoming(before.total, 200, openBefore).pr).toBe(110);

    const rejected = callOff('r50', { quantity: 50, status: 'Rejected' });
    const after = incomingFor({
      callOffs: [c100, rejected],
      receipts: [],
      asns: [],
      pos,
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    const openAfter = blanketBalances(pos, [c100, rejected], S, M).reduce(
      (n, l) => n + l.balance,
      0
    );
    expect(openAfter).toBe(300);
    expect(prWithIncoming(after.total, 200, openAfter).pr).toBe(110);
  });

  it('AC-14 — a call-off 20 days overdue with nothing received still counts, and the page shows it as overdue', () => {
    const late = callOff('late', { quantity: 100, needDate: '2026-08-21' });
    const inc = incomingFor({
      callOffs: [late],
      receipts: [],
      asns: [],
      pos: [po(400)],
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    expect(inc.total).toBe(100);
    expect(inc.stages.notConfirmed.qty).toBe(100);
    expect(inc.stages.notConfirmed.overdue).toBe(100);
    expect(inc.stages.notConfirmed.items[0]).toMatchObject({
      callOffNumber: 'CO-late',
      poNumber: 'PO-1',
      quantity: 100,
      overdue: true
    });
  });

  it('AC-16 — 100 without an answer, 80 confirmed, 60 sent, 40 waiting for QC: 100 / 80 / 60 / 40, 280 on their way, PR 130', () => {
    const c100 = callOff('c100', { quantity: 100, needDate: '2026-09-20' });
    const c80 = callOff('c80', {
      quantity: 80,
      needDate: '2026-10-05',
      status: 'Confirmed',
      confirmation: { ...confirmed(80), deliveries: [{ quantity: 80, date: '2026-10-05' }] }
    });
    const c60 = callOff('c60', {
      quantity: 60,
      needDate: '2026-10-20',
      status: 'Confirmed',
      confirmation: { ...confirmed(60), deliveries: [{ quantity: 60, date: '2026-10-20' }] }
    });
    const c40 = callOff('c40', {
      quantity: 40,
      needDate: '2026-11-05',
      status: 'Confirmed',
      confirmation: { ...confirmed(40), deliveries: [{ quantity: 40, date: '2026-11-05' }] }
    });
    const inc = incomingFor({
      callOffs: [c100, c80, c60, c40],
      receipts: [receipt(40, { receivedDate: '2026-11-05' })],
      asns: [asn(60, { callOffId: 'c60', eta: '2026-10-20' })],
      pos: [po(400)],
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    expect(inc.stages.notConfirmed.qty).toBe(100);
    expect(inc.stages.confirmedNotSent.qty).toBe(80);
    expect(inc.stages.sent.qty).toBe(60);
    expect(inc.stages.waitingQc.qty).toBe(40);
    expect(inc.total).toBe(280);
    expect(
      inc.stages.notConfirmed.qty +
        inc.stages.confirmedNotSent.qty +
        inc.stages.sent.qty +
        inc.stages.waitingQc.qty
    ).toBe(inc.total);
    // The AC gives the open PO as 100: 710 − 200 − 100 − 280 = 130.
    expect(prWithIncoming(inc.total, 200, 100).pr).toBe(130);
  });

  it('AC-17 — QC approves the 40 and stock rises to 240: Waiting for QC 0, 240 on their way, PR stays 130', () => {
    const callOffs = [
      callOff('c100', { quantity: 100, needDate: '2026-09-20' }),
      callOff('c80', {
        quantity: 80,
        needDate: '2026-10-05',
        status: 'Confirmed',
        confirmation: { ...confirmed(80), deliveries: [{ quantity: 80, date: '2026-10-05' }] }
      }),
      callOff('c60', {
        quantity: 60,
        needDate: '2026-10-20',
        status: 'Confirmed',
        confirmation: { ...confirmed(60), deliveries: [{ quantity: 60, date: '2026-10-20' }] }
      }),
      callOff('c40', {
        quantity: 40,
        needDate: '2026-11-05',
        status: 'Confirmed',
        confirmation: { ...confirmed(40), deliveries: [{ quantity: 40, date: '2026-11-05' }] }
      })
    ];
    const inc = incomingFor({
      callOffs,
      receipts: [receipt(40, { receivedDate: '2026-11-05', status: 'Approved' })],
      asns: [asn(60, { callOffId: 'c60', eta: '2026-10-20' })],
      pos: [po(400)],
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    expect(inc.stages.waitingQc.qty).toBe(0);
    expect(inc.total).toBe(240);
    // 710 − 240 − 100 − 240 = 130.
    expect(prWithIncoming(inc.total, 240, 100).pr).toBe(130);
  });

  it('AC-18 — QC rejects the 40 and stock stays 200: 240 on their way, PR 170', () => {
    const callOffs = [
      callOff('c100', { quantity: 100, needDate: '2026-09-20' }),
      callOff('c80', {
        quantity: 80,
        needDate: '2026-10-05',
        status: 'Confirmed',
        confirmation: { ...confirmed(80), deliveries: [{ quantity: 80, date: '2026-10-05' }] }
      }),
      callOff('c60', {
        quantity: 60,
        needDate: '2026-10-20',
        status: 'Confirmed',
        confirmation: { ...confirmed(60), deliveries: [{ quantity: 60, date: '2026-10-20' }] }
      }),
      callOff('c40', {
        quantity: 40,
        needDate: '2026-11-05',
        status: 'Confirmed',
        confirmation: { ...confirmed(40), deliveries: [{ quantity: 40, date: '2026-11-05' }] }
      })
    ];
    const inc = incomingFor({
      callOffs,
      receipts: [receipt(40, { receivedDate: '2026-11-05', status: 'Rejected' })],
      asns: [asn(60, { callOffId: 'c60', eta: '2026-10-20' })],
      pos: [po(400)],
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    expect(inc.stages.waitingQc.qty).toBe(0);
    expect(inc.total).toBe(240);
    // 710 − 200 − 100 − 240 = 170.
    expect(prWithIncoming(inc.total, 200, 100).pr).toBe(170);
  });

  it('AC-19 — confirmed 80 with an ASN of 50: 30 confirmed not sent, 50 sent; after the ASN is cancelled: 80 confirmed not sent, total 80', () => {
    const c80 = callOff('c80', {
      quantity: 80,
      status: 'Confirmed',
      confirmation: { ...confirmed(80), deliveries: [{ quantity: 80, date: '2026-10-05' }] }
    });
    const sent = incomingFor({
      callOffs: [c80],
      receipts: [],
      asns: [asn(50, { callOffId: 'c80', eta: '2026-10-05' })],
      pos: [po(400)],
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    expect(sent.stages.sent.qty).toBe(50);
    expect(sent.stages.confirmedNotSent.qty).toBe(30);
    expect(sent.total).toBe(80);
    expect(sent.stages.sent.items[0]).toMatchObject({ asnNumber: 'ASN-1', quantity: 50 });

    const cancelled = incomingFor({
      callOffs: [c80],
      receipts: [],
      asns: [asn(50, { callOffId: 'c80', eta: '2026-10-05', status: 'Cancelled' })],
      pos: [po(400)],
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    expect(cancelled.stages.sent.qty).toBe(0);
    expect(cancelled.stages.confirmedNotSent.qty).toBe(80);
    expect(cancelled.total).toBe(80);
  });

  it('a delivered ASN does not count as sent for the next delivery of the same call-off', () => {
    const c100 = callOff('c100', {
      quantity: 100,
      status: 'Confirmed',
      confirmation: {
        ...confirmed(100),
        deliveries: [
          { quantity: 50, date: '2026-09-08' },
          { quantity: 50, date: '2026-10-20' }
        ]
      }
    });
    const inc = incomingFor({
      callOffs: [c100],
      receipts: [receipt(50, { status: 'Approved', receivedDate: '2026-09-08' })],
      asns: [asn(50, { callOffId: 'c100', eta: '2026-09-08', status: 'Delivered' })],
      pos: [po(400)],
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    expect(inc.stages.sent.qty).toBe(0);
    expect(inc.stages.confirmedNotSent.qty).toBe(50);
    expect(inc.total).toBe(50);
  });

  it('a dispatch notice without an ASN counts as sent and shows no ASN number', () => {
    const c40 = callOff('c40', {
      quantity: 40,
      status: 'Confirmed',
      confirmation: confirmed(40),
      dispatches: /** @type {CallOff['dispatches']} */ (
        /** @type {unknown} */ ([
          { id: 'dsp-1', shippedDate: '2026-09-18', expectedArrival: '2026-09-20', quantity: 40 }
        ])
      )
    });
    const inc = incomingFor({
      callOffs: [c40],
      receipts: [],
      asns: [],
      pos: [po(400)],
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    expect(inc.stages.sent.qty).toBe(40);
    expect(inc.stages.sent.items[0]).not.toHaveProperty('asnNumber');
  });

  it('AC-21 — one-delivery PO of 15,000 with a receipt of 8,000 waiting for QC: open PO 0, 8,000 waiting for QC, PR 12,000; after approval stock 8,000, PR stays 12,000', () => {
    const single = {
      ...po(15_000),
      documentType: /** @type {const} */ ('generalGoods')
    };
    const waiting = incomingFor({
      callOffs: [],
      receipts: [receipt(8000)],
      asns: [],
      pos: [single],
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    expect(waiting.stages.waitingQc.qty).toBe(8000);
    expect(waiting.total).toBe(8000);
    expect(
      blanketBalances([single], [], S, M, [receipt(8000)]).reduce((n, l) => n + l.balance, 0)
    ).toBe(0);
    const rop20k = (/** @type {number} */ soh, /** @type {number} */ incoming) =>
      rollingDaFigure(
        {
          weeks: WEEKS.slice(0, 2),
          ltp: [20_000, 0],
          leadTimeWeeks: 1,
          mpq: 0,
          soh,
          ospoOpen: 0,
          previous: null,
          callOffPrev: 0,
          carries: [],
          callOff: 0,
          agreedFirstOutside: false,
          salesOrderQty4w: null,
          ospr: 0,
          incoming
        },
        NO_SAFETY
      );
    expect(rop20k(0, waiting.total).ropOrder).toBe(20_000);
    expect(rop20k(0, waiting.total).pr).toBe(12_000);

    const approved = incomingFor({
      callOffs: [],
      receipts: [receipt(8000, { status: 'Approved' })],
      asns: [],
      pos: [single],
      supplierId: S,
      materialCode: M,
      nowIso: NOW
    });
    expect(approved.total).toBe(0);
    expect(rop20k(8000, approved.total).pr).toBe(12_000);
  });
});
