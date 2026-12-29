// ─────────────────────────────────────────────────────────────────────────────
// BL-477 · CFOT — the supplier's promise against PTI's request.
//
// One test per acceptance criterion AC-1 to AC-12 (AC-9 and AC-10 live on the
// page test beside the performance pages). The measure is fired through the
// REAL `supplierMeasure` / `confirmationDeadline`; nothing is re-implemented
// here. The portal clock is 31 August 2026; these call-offs are placed in
// January 2026 and read at a January instant, so the period is the January
// year-to-date window.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
/** @import { ASN, CallOff, PurchaseOrder } from './types' */
import { ChannelType, POStatus } from './types';
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
import { confirmationDeadline } from '../transitions/callOffRules';
/** @import { PerformanceInput, PerformancePeriod } from './performanceRules' */
import { supplierMeasure } from './performanceRules';

const NOW = '2026-01-20T12:00:00.000Z';
const PERIOD = /** @type {PerformancePeriod} */ ('ytd');
const SUP = 'sup-bl477';

/**
 * @param {Partial<CallOff>} [over]
 * @returns {CallOff}
 */
const callOff = (over = {}) => ({
  id: 'co-bl477-1',
  callOffNumber: 'CO-BL477-1',
  poId: 'po-bl477-1',
  poNumber: 'PO-BL477-1',
  poLineId: 'li-bl477-1',
  supplierId: SUP,
  supplierName: 'Sample BL-477 Supplier (illustrative)',
  materialCode: 'PK-BL477',
  description: 'Sample material',
  uom: 'PCS',
  unitPrice: 1,
  currency: 'IDR',
  quantity: 10000,
  needDate: '2026-01-12',
  type: 'forecast',
  status: 'Confirmed',
  releasedAt: '2026-01-05T02:00:00.000Z',
  confirmation: {
    kind: 'confirm',
    deliveries: [{ quantity: 10000, date: '2026-01-12' }],
    confirmedAt: '2026-01-06T03:00:00.000Z',
    approval: 'auto'
  },
  dispatches: [],
  notes: [],
  ...over
});

/**
 * @param {string} [id]
 * @returns {PurchaseOrder}
 */
const purchaseOrder = (id = 'po-bl477-1') => ({
  id,
  poNumber: `PO-${id.toUpperCase()}`,
  supplierId: SUP,
  supplierName: 'Sample BL-477 Supplier (illustrative)',
  status: POStatus.CONFIRMED,
  channel: ChannelType.WEB,
  currency: 'IDR',
  totalValue: 1,
  orderDate: '2026-01-05',
  requestedDeliveryDate: '2026-01-12',
  confirmedDeliveryDate: '2026-01-12',
  daysOverdue: 0,
  acknowledgmentTimeHours: 1,
  lineItems: [
    {
      id: `li-${id}`,
      materialCode: 'PK-BL477',
      description: 'Sample material',
      quantity: 1000,
      uom: 'PCS',
      unitPrice: 1,
      confirmedQty: 600
    }
  ]
});

/**
 * @param {{
 *   callOffs?: CallOff[];
 *   purchaseOrders?: PurchaseOrder[];
 *   receipts?: GoodsReceipt[];
 * }} [over]
 * @returns {PerformanceInput}
 */
const input = ({ callOffs = [], purchaseOrders = [], receipts = [] } = {}) => ({
  callOffs,
  asns: /** @type {ASN[]} */ ([]),
  receipts,
  purchaseOrders
});

/**
 * @param {CallOff[]} callOffs
 * @param {PurchaseOrder[]} [purchaseOrders]
 * @param {string} [nowIso]
 */
const cfotOf = (callOffs, purchaseOrders = [], nowIso = NOW) =>
  supplierMeasure(SUP, input({ callOffs, purchaseOrders }), PERIOD, nowIso).cfot;

/**
 * @param {string} receivedDate
 * @param {number} quantity
 * @returns {GoodsReceipt}
 */
const receipt = (receivedDate, quantity) =>
  /** @type {GoodsReceipt} */ (
    /** @type {unknown} */ ({
      id: `gr-${receivedDate}`,
      grNumber: `GR-${receivedDate}`,
      asnId: 'asn-bl477',
      asnNumber: 'ASN-BL477',
      poNumber: 'PO-BL477-1',
      supplierId: SUP,
      supplierName: 'Sample BL-477 Supplier (illustrative)',
      receivedDate,
      receivedBy: 'Warehouse',
      status: 'Approved',
      inspectionResults: [
        {
          materialCode: 'PK-BL477',
          description: 'Sample material',
          qtyExpected: quantity,
          qtyReceived: quantity,
          qtyAccepted: quantity,
          qtyRejected: 0,
          visualCheck: 'Pass',
          packagingCheck: 'Pass'
        }
      ],
      disposition: 'Accept'
    })
  );

describe('BL-477 · CFOT on the requested date', () => {
  it('AC-1 · requested 10,000 on 12 January, confirmed 10,000 on 12 January: 100%', () => {
    const cfot = cfotOf([callOff()]);
    expect(cfot.pct).toBe(100);
    expect(cfot.measured).toBe(1);
  });

  it('AC-2 · confirmed 8,000 on 12 January and 2,000 on 19 January: 80%', () => {
    const cfot = cfotOf([
      callOff({
        confirmation: {
          kind: 'partial',
          deliveries: [
            { quantity: 8000, date: '2026-01-12' },
            { quantity: 2000, date: '2026-01-19' }
          ],
          confirmedAt: '2026-01-06T03:00:00.000Z',
          approval: 'auto'
        }
      })
    ]);
    expect(cfot.pct).toBe(80);
    expect(cfot.rows[0].confirmedQty).toBe(8000);
  });

  it('AC-3 · confirmed 10,000 on 19 January: 0%, also after PTI accepted that date', () => {
    const base = {
      status: /** @type {const} */ ('Confirmed with New Date'),
      confirmation: {
        kind: /** @type {const} */ ('newDate'),
        deliveries: [{ quantity: 10000, date: '2026-01-19' }],
        confirmedAt: '2026-01-06T03:00:00.000Z'
      }
    };
    const awaiting = cfotOf([
      callOff({
        ...base,
        confirmation: { ...base.confirmation, approval: 'awaiting' }
      })
    ]);
    const accepted = cfotOf([
      callOff({
        ...base,
        confirmation: {
          ...base.confirmation,
          approval: 'approved',
          reviewedAt: '2026-01-07T03:00:00.000Z'
        }
      })
    ]);
    expect(awaiting.pct).toBe(0);
    expect(accepted.pct).toBe(0);
  });

  it('AC-4 · confirmed 12,000 on 12 January: 100%, not 120%', () => {
    const cfot = cfotOf([
      callOff({
        confirmation: {
          kind: 'changes',
          deliveries: [{ quantity: 12000, date: '2026-01-12' }],
          confirmedAt: '2026-01-06T03:00:00.000Z',
          approval: 'auto'
        }
      })
    ]);
    expect(cfot.pct).toBe(100);
    expect(cfot.rows[0].confirmedQty).toBe(10000);
  });

  it('AC-5 · PTI moves the request to 19 January, confirmed 10,000 for 19 January: 100%', () => {
    const cfot = cfotOf([
      callOff({
        needDate: '2026-01-19',
        confirmation: {
          kind: 'confirm',
          deliveries: [{ quantity: 10000, date: '2026-01-19' }],
          confirmedAt: '2026-01-06T03:00:00.000Z',
          approval: 'auto'
        }
      })
    ]);
    expect(cfot.pct).toBe(100);
  });

  it('AC-6 · rejected, or not answered by the deadline: 0%', () => {
    const rejected = cfotOf([
      callOff({ status: 'Rejected', confirmation: undefined, rejectionReason: 'capacity' })
    ]);
    const unanswered = cfotOf([
      callOff({ status: 'Awaiting Confirmation', confirmation: undefined })
    ]);
    expect(rejected.pct).toBe(0);
    expect(unanswered.pct).toBe(0);

    // Still inside the deadline: left out, not counted as 0.
    const fresh = callOff({
      id: 'co-bl477-fresh',
      callOffNumber: 'CO-BL477-FRESH',
      needDate: '2026-01-20',
      status: 'Awaiting Confirmation',
      releasedAt: '2026-01-20T02:00:00.000Z',
      confirmation: undefined
    });
    const freshDue = confirmationDeadline(fresh);
    expect(freshDue).not.toBeNull();
    const insideNow = new Date(/** @type {Date} */ (freshDue).getTime() - 3_600_000).toISOString();
    const inside = supplierMeasure(SUP, input({ callOffs: [fresh] }), PERIOD, insideNow).cfot;
    expect(inside.pct).toBeNull();
    expect(inside.measured).toBe(0);
  });

  it('AC-7 · confirmed in full and received 5 days late: CFOT stays 100% and OTIF drops', () => {
    const measure = supplierMeasure(
      SUP,
      input({ callOffs: [callOff()], receipts: [receipt('2026-01-17', 10000)] }),
      PERIOD,
      NOW
    );
    expect(measure.cfot.pct).toBe(100);
    expect(measure.otif.pct).toBe(0);
  });

  it('AC-8 · a PO with 2 released call-offs is counted 2 times as call-offs and 0 times as a PO', () => {
    const po = purchaseOrder('po-bl477-8');
    const poLine = po.lineItems[0];
    const callOffs = [
      callOff({
        id: 'co-bl477-8a',
        callOffNumber: 'CO-BL477-8A',
        poId: po.id,
        poNumber: po.poNumber,
        poLineId: poLine.id,
        quantity: 1000,
        confirmation: {
          kind: 'confirm',
          deliveries: [{ quantity: 1000, date: '2026-01-12' }],
          confirmedAt: '2026-01-06T03:00:00.000Z',
          approval: 'auto'
        }
      }),
      callOff({
        id: 'co-bl477-8b',
        callOffNumber: 'CO-BL477-8B',
        poId: po.id,
        poNumber: po.poNumber,
        poLineId: poLine.id,
        quantity: 1000,
        confirmation: {
          kind: 'confirm',
          deliveries: [{ quantity: 1000, date: '2026-01-12' }],
          confirmedAt: '2026-01-06T03:00:00.000Z',
          approval: 'auto'
        }
      })
    ];
    const cfot = cfotOf(callOffs, [po]);
    expect(cfot.measured).toBe(2);
    expect(cfot.rows.map((r) => r.kind)).toEqual(['callOff', 'callOff']);
    expect(cfot.pct).toBe(100);
  });

  it('AC-11 · 10,000 pieces 100% and 100 kg 0%: the supplier shows 50%', () => {
    const cfot = cfotOf([
      callOff(),
      callOff({
        id: 'co-bl477-kg',
        callOffNumber: 'CO-BL477-KG',
        materialCode: 'RM-BL477',
        uom: 'KG',
        quantity: 100,
        confirmation: {
          kind: 'partial',
          deliveries: [{ quantity: 0, date: '2026-01-12' }],
          confirmedAt: '2026-01-06T03:00:00.000Z',
          approval: 'auto'
        }
      })
    ]);
    expect(cfot.measured).toBe(2);
    expect(cfot.pct).toBe(50);
  });

  it('AC-12 · an answer 1 day after the deadline counts from arrival; a PO On Hold call-off changes nothing', () => {
    const released = '2026-01-12T02:00:00.000Z';
    const waiting = callOff({
      status: 'Awaiting Confirmation',
      releasedAt: released,
      confirmation: undefined
    });
    const due = confirmationDeadline(waiting);
    expect(due).not.toBeNull();
    const deadline = /** @type {Date} */ (due);
    const answeredAt = new Date(deadline.getTime() + 86_400_000).toISOString();
    const answered = callOff({
      status: 'Confirmed',
      releasedAt: released,
      confirmation: {
        kind: 'confirm',
        deliveries: [{ quantity: 10000, date: '2026-01-12' }],
        confirmedAt: answeredAt,
        approval: 'auto'
      }
    });
    const beforeAnswer = new Date(Date.parse(answeredAt) - 3_600_000).toISOString();
    const afterAnswer = new Date(Date.parse(answeredAt) + 3_600_000).toISOString();
    expect(cfotOf([answered], [], beforeAnswer).pct).toBe(0);
    expect(cfotOf([answered], [], afterAnswer).pct).toBe(100);

    const po = purchaseOrder('po-bl477-hold');
    const without = cfotOf([], [po]);
    const held = callOff({
      id: 'co-bl477-hold',
      callOffNumber: 'CO-BL477-HOLD',
      poId: po.id,
      poNumber: po.poNumber,
      poLineId: po.lineItems[0].id,
      quantity: 1000,
      origin: 'poOnHold',
      releasedAt: '2026-01-12T05:00:00.000Z',
      confirmation: {
        kind: 'confirm',
        deliveries: [{ quantity: 1000, date: '2026-01-12' }],
        confirmedAt: '2026-01-12T05:00:00.000Z',
        approval: 'auto'
      }
    });
    const withHeld = cfotOf([held], [po]);
    expect(without.pct).toBe(60);
    expect(withHeld.pct).toBe(without.pct);
    expect(withHeld.measured).toBe(without.measured);
  });

  it('rules 3, 5 and 8 · waits-for-PTI answers count, sent-back answers do not, drafts and dismissed are left out', () => {
    const waiting = callOff({
      id: 'co-bl477-wait',
      callOffNumber: 'CO-BL477-WAIT',
      status: 'Partially Confirmed',
      confirmation: {
        kind: 'partial',
        deliveries: [{ quantity: 5000, date: '2026-01-12' }],
        confirmedAt: '2026-01-06T03:00:00.000Z',
        approval: 'awaiting'
      }
    });
    expect(cfotOf([waiting]).pct).toBe(50);

    // PTI sent the answer back: the stored confirmation is gone and the call-off is
    // back inside a fresh deadline.
    const sentBack = callOff({
      status: 'Awaiting Confirmation',
      releasedAt: '2026-01-20T02:00:00.000Z',
      confirmation: undefined
    });
    expect(
      supplierMeasure(SUP, input({ callOffs: [sentBack] }), PERIOD, '2026-01-20T04:00:00.000Z').cfot
        .pct
    ).toBeNull();

    const draft = callOff({ status: 'Draft', confirmation: undefined, releasedAt: undefined });
    const dismissed = callOff({
      status: 'Dismissed',
      confirmation: undefined,
      releasedAt: undefined
    });
    const leftOut = cfotOf([draft, dismissed]);
    expect(leftOut.pct).toBeNull();
    expect(leftOut.measured).toBe(0);
  });
});
