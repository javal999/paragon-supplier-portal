// ─────────────────────────────────────────────────────────────────────────────
// BL-485 · CFOT in three cases.
//
// CFOT = quantity confirmed for the requested date ÷ quantity requested. It
// drops only when the supplier fails to confirm what PTI asked for:
//   1. PTI asks for a delay because the LTP dropped (DRC-5) and the supplier has
//      not answered — what the supplier last agreed still counts, inside and
//      after the answer deadline.
//   2. PTI returns a supplier's counter-offer on a PO — the PO is left out
//      until the new answer deadline, then counts 0 until the supplier answers.
//   3. The hub confirms a PO On Hold call-off itself (origin 'poOnHold') — left
//      out as today until PTI changes it, then it counts like any call-off,
//      except while a delay of rule 1 waits on it.
//
// Every rule is probed BEFORE the deadline, AT it (still inside), AFTER it and
// AFTER the answer. Rules 1 and 2 are driven through the real command service
// as well. OTIF and the rejection count must not move.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
/** @import { ASN, CallOff, CallOffDelay, PurchaseOrder } from './types' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
import { ChannelType, POStatus } from './types';
import { MockCommandService, commandAuditSink } from './mock/MockCommandService';
import { callOffStore } from './mock/stores/callOffStore';
import { purchaseOrderStore } from './mock/stores/purchaseOrderStore';
import { asnStore } from './mock/stores/asnStore';
import { sdcClock } from '../sdc';
import { LTP_DROPPED_CODE, confirmationDeadline, pendingDelay } from '../transitions/callOffRules';
import { responseDeadline } from './poResponseProjection';
import { SEEDED_SEAT_ROLES } from '../transitions/businessRoles';
import { reasonCodeStore } from '../transitions/reasonCodes';
import { NO_PERSON } from '@context/noPerson';
/** @import { PerformanceInput } from './performanceRules' */
import { cfotAggregate, poCfot, rejectionCounts, supplierMeasure } from './performanceRules';

const HOUR = 3_600_000;
const SUP = 'sup-bl485';
const NEED = '2026-01-12'; // Monday
const PROPOSED = '2026-01-19'; // the later date PTI asks for
const CHANGE_AT = '2026-01-09T02:00:00.000Z'; // Friday 09:00 WIB → deadline Monday 12 Jan 09:00 WIB

/**
 * @param {Date | null} deadline
 * @returns {{ before: string; at: string; after: string }}
 */
const around = (deadline) => {
  if (!deadline) throw new Error('expected a deadline');
  const t = deadline.getTime();
  return {
    before: new Date(t - HOUR).toISOString(),
    at: new Date(t).toISOString(),
    after: new Date(t + HOUR).toISOString()
  };
};

/**
 * @param {Partial<CallOff>} [over]
 * @returns {CallOff}
 */
const callOff = (over = {}) => ({
  id: 'co-bl485-1',
  callOffNumber: 'CO-BL485-1',
  poId: 'po-bl485-1',
  poNumber: 'PO-BL485-1',
  poLineId: 'li-bl485-1',
  supplierId: SUP,
  supplierName: 'Sample BL-485 Supplier (illustrative)',
  materialCode: 'MAT-BL485',
  description: 'Sample material',
  uom: 'PCS',
  unitPrice: 1,
  currency: 'IDR',
  quantity: 10000,
  needDate: NEED,
  type: 'forecast',
  status: 'Confirmed',
  releasedAt: '2026-01-05T02:00:00.000Z',
  confirmation: {
    kind: 'confirm',
    deliveries: [{ quantity: 10000, date: NEED }],
    confirmedAt: '2026-01-06T03:00:00.000Z',
    approval: 'auto'
  },
  dispatches: [],
  notes: [],
  ...over
});

/**
 * @param {Partial<CallOffDelay>} [over]
 * @returns {CallOffDelay}
 */
const delay = (over = {}) => ({
  fromNeedDate: NEED,
  toNeedDate: PROPOSED,
  quantity: 10000,
  reasonCode: LTP_DROPPED_CODE,
  reason: 'LTP dropped',
  proposedAt: CHANGE_AT,
  proposedBy: NO_PERSON,
  answer: null,
  ...over
});

/**
 * Rule 1 — a delay for an LTP drop waits for the supplier's answer. The need
 * date has not moved; what the supplier last agreed is the reply.
 * @param {Partial<CallOff>} [over]
 * @returns {CallOff}
 */
const pendingDelayCallOff = (over = {}) =>
  callOff({
    status: 'Awaiting Confirmation',
    releasedAt: CHANGE_AT,
    confirmation: undefined,
    agreedDeliveries: [{ quantity: 10000, date: NEED }],
    delays: [delay()],
    notes: [{ action: 'change', text: 'LTP dropped', at: CHANGE_AT, code: LTP_DROPPED_CODE }],
    ...over
  });

/**
 * @param {Partial<PurchaseOrder>} [over]
 * @returns {PurchaseOrder}
 */
const purchaseOrder = (over = {}) => ({
  id: 'po-bl485-1',
  poNumber: 'PO-BL485-1',
  supplierId: SUP,
  supplierName: 'Sample BL-485 Supplier (illustrative)',
  status: POStatus.CONFIRMED,
  channel: ChannelType.WEB,
  currency: 'IDR',
  totalValue: 10000,
  orderDate: '2026-01-05',
  requestedDeliveryDate: NEED,
  confirmedDeliveryDate: NEED,
  daysOverdue: 0,
  acknowledgmentTimeHours: 1,
  lineItems: [
    {
      id: 'li-bl485-1',
      materialCode: 'MAT-BL485',
      description: 'Sample material',
      quantity: 10000,
      uom: 'PCS',
      unitPrice: 1,
      confirmedQty: 10000
    }
  ],
  ...over
});

/**
 * Rule 2 — a counter-offer PTI sent back: the PO is reopened, the deadline
 * restarted from `responseRequestedAt`.
 * @param {Partial<PurchaseOrder>} [over]
 * @returns {PurchaseOrder}
 */
const returnedCounterOffer = (over = {}) =>
  purchaseOrder({
    id: 'po-bl485-returned',
    poNumber: 'PO-BL485-RETURNED',
    status: POStatus.SENT,
    responseRequestedAt: '2026-01-12T02:00:00.000Z',
    response: {
      option: 'adjust',
      respondedAt: '2026-01-09T02:00:00.000Z',
      lines: [
        {
          lineId: 'li-bl485-1',
          reasonCode: 'capacity',
          counterQty: 10000,
          counterDate: NEED
        }
      ],
      review: {
        decision: 'rejected',
        reviewedAt: '2026-01-12T02:00:00.000Z',
        comment: 'Please confirm the full order'
      }
    },
    ...over
  });

/**
 * Rule 3 — the hub confirmed a PO On Hold call-off itself.
 * @param {Partial<CallOff>} [over]
 * @returns {CallOff}
 */
const poOnHoldCallOff = (over = {}) =>
  callOff({
    id: 'co-bl485-hold',
    callOffNumber: 'CO-BL485-HOLD',
    origin: 'poOnHold',
    releasedAt: '2026-01-09T05:00:00.000Z',
    confirmation: {
      kind: 'confirm',
      deliveries: [{ quantity: 10000, date: NEED }],
      confirmedAt: '2026-01-09T05:00:00.000Z',
      approval: 'auto'
    },
    notes: [],
    ...over
  });

/**
 * @param {string} date
 * @param {number} quantity
 * @returns {GoodsReceipt}
 */
const receipt = (date, quantity) => ({
  id: `gr-${date}-${quantity}`,
  grNumber: `GR-${date}-${quantity}`,
  asnId: 'shp-bl485',
  asnNumber: 'ASN-BL485',
  poNumber: 'PO-BL485-1',
  supplierId: SUP,
  supplierName: 'Sample BL-485 Supplier (illustrative)',
  receivedDate: date,
  receivedBy: 'Warehouse',
  status: 'Approved',
  inspectionResults: [
    {
      materialCode: 'MAT-BL485',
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

describe('BL-485 rule 1 · a delay for an LTP drop waits for the supplier’s answer', () => {
  const c = pendingDelayCallOff();
  const { before, at, after } = around(confirmationDeadline(c));

  it('premise: the delay is pending and the need date has not moved', () => {
    expect(pendingDelay(c)).not.toBeNull();
    expect(c.needDate).toBe(NEED);
    expect(c.agreedDeliveries).toEqual([{ quantity: 10000, date: NEED }]);
  });

  it('10,000 confirmed for 12 January reads 100% before, at and after the answer deadline', () => {
    for (const now of [before, at, after]) {
      const out = cfotAggregate([c], [], '30d', now);
      expect(out.pct, now).toBe(100);
      expect(out.measured, now).toBe(1);
      expect(out.rows[0].confirmedQty, now).toBe(10000);
      expect(out.rows[0].requestedDate, now).toBe(NEED);
    }
  });

  it('8,000 confirmed for 12 January reads 80% before, at and after the deadline', () => {
    const partial = pendingDelayCallOff({
      agreedDeliveries: [{ quantity: 8000, date: NEED }]
    });
    for (const now of [before, at, after]) {
      const out = cfotAggregate([partial], [], '30d', now);
      expect(out.pct, now).toBe(80);
      expect(out.rows[0].confirmedQty, now).toBe(8000);
    }
  });

  it('measures the agreed deliveries against the CURRENT need date, not the proposed one', () => {
    const later = pendingDelayCallOff({
      agreedDeliveries: [{ quantity: 10000, date: PROPOSED }]
    });
    expect(cfotAggregate([later], [], '30d', after).pct).toBe(0);
  });

  it('after the supplier approves, the new need date is the request and the confirmation counts', () => {
    const answered = pendingDelayCallOff({
      status: 'Confirmed',
      needDate: PROPOSED,
      confirmation: {
        kind: 'confirm',
        deliveries: [{ quantity: 10000, date: PROPOSED }],
        confirmedAt: '2026-01-13T03:00:00.000Z',
        approval: 'auto'
      },
      delays: [
        delay({
          answer: 'approved',
          answeredAt: '2026-01-13T03:00:00.000Z',
          answeredBy: NO_PERSON
        })
      ]
    });
    expect(pendingDelay(answered)).toBeNull();
    const out = cfotAggregate([answered], [], '30d', '2026-01-20T12:00:00.000Z');
    expect(out.pct).toBe(100);
    expect(out.rows[0].requestedDate).toBe(PROPOSED);
  });

  it('after the supplier refuses the delay, the old date stays the request and the confirmation counts', () => {
    const answered = pendingDelayCallOff({
      status: 'Confirmed',
      needDate: NEED,
      confirmation: {
        kind: 'confirm',
        deliveries: [{ quantity: 10000, date: NEED }],
        confirmedAt: '2026-01-13T03:00:00.000Z',
        approval: 'auto'
      },
      delays: [
        delay({
          answer: 'rejected',
          answeredAt: '2026-01-13T03:00:00.000Z',
          answeredBy: NO_PERSON
        })
      ]
    });
    expect(pendingDelay(answered)).toBeNull();
    const out = cfotAggregate([answered], [], '30d', '2026-01-13T04:00:00.000Z');
    expect(out.pct).toBe(100);
    expect(out.rows[0].requestedDate).toBe(NEED);
  });

  it('every other change by PTI stays as today: left out before and at the deadline, 0 after it, then the answer counts', () => {
    const changed = callOff({
      quantity: 12000,
      status: 'Awaiting Confirmation',
      releasedAt: CHANGE_AT,
      confirmation: undefined,
      agreedDeliveries: [{ quantity: 10000, date: NEED }],
      notes: [{ action: 'change', text: 'Quantity raised', at: CHANGE_AT }]
    });
    for (const now of [before, at]) {
      const out = cfotAggregate([changed], [], '30d', now);
      expect(out.pct, now).toBeNull();
      expect(out.measured, now).toBe(0);
    }
    expect(cfotAggregate([changed], [], '30d', after).pct).toBe(0);

    const answered = {
      ...changed,
      status: /** @type {const} */ ('Confirmed'),
      confirmation: {
        kind: /** @type {const} */ ('confirm'),
        deliveries: [{ quantity: 12000, date: NEED }],
        confirmedAt: after,
        approval: /** @type {const} */ ('auto')
      }
    };
    expect(cfotAggregate([answered], [], '30d', '2026-01-12T04:00:00.000Z').pct).toBe(100);
  });

  it('an ordinary change that moves the need date counts 0 after the deadline until the supplier answers', () => {
    const moved = callOff({
      needDate: PROPOSED,
      status: 'Awaiting Confirmation',
      releasedAt: CHANGE_AT,
      confirmation: undefined,
      agreedDeliveries: [{ quantity: 10000, date: NEED }],
      notes: [{ action: 'change', text: 'Line moved a week', at: CHANGE_AT }]
    });
    const afterDeadline = '2026-01-19T12:00:00.000Z';
    expect(cfotAggregate([moved], [], '30d', afterDeadline).pct).toBe(0);
    const answered = {
      ...moved,
      status: /** @type {const} */ ('Confirmed'),
      confirmation: {
        kind: /** @type {const} */ ('confirm'),
        deliveries: [{ quantity: 10000, date: PROPOSED }],
        confirmedAt: afterDeadline,
        approval: /** @type {const} */ ('auto')
      }
    };
    expect(cfotAggregate([answered], [], '30d', '2026-01-19T13:00:00.000Z').pct).toBe(100);
  });
});

describe('BL-485 rule 1 · through the real command service (t_calloff_change ltp-dropped, t_calloff_confirm delayAnswer)', () => {
  const cmd = new MockCommandService();
  /** @type {import('./types').QueryScope} */
  const planner = {
    personaType: 'buyer',
    supplierId: null,
    businessRoles: SEEDED_SEAT_ROLES.buyer,
    actor: NO_PERSON
  };
  /** @type {import('./types').QueryScope} */
  const sup007 = {
    personaType: 'supplier',
    supplierId: 'sup-007',
    businessRoles: SEEDED_SEAT_ROLES.supplier,
    actor: NO_PERSON
  };
  const ID = 'co-0006';
  /** @returns {CallOff} */
  const row = () => /** @type {CallOff} */ (callOffStore.get(ID));

  beforeEach(() => {
    sdcClock.reset();
    callOffStore.reset();
    asnStore.reset();
    purchaseOrderStore.reset();
    reasonCodeStore.reset();
    commandAuditSink.clear();
  });
  afterEach(() => sdcClock.reset());

  it('proposes the delay, keeps the agreed confirmation inside and after the deadline, then the approve answer counts', async () => {
    sdcClock.set('2026-09-02T02:00:00.000Z');
    const oldNeed = row().needDate; // 2026-09-03
    const proposed = '2026-09-10';
    const changed = await cmd.dispatch(planner, {
      transitionId: 't_calloff_change',
      entity: 'callOff',
      entityId: ID,
      payload: {
        reason: 'LTP dropped',
        reasonCode: LTP_DROPPED_CODE,
        needDate: proposed
      }
    });
    expect(changed.status, changed.reason).toBe('done');
    const c = row();
    expect(c.status).toBe('Awaiting Confirmation');
    expect(c.needDate).toBe(oldNeed);
    expect(pendingDelay(c)).not.toBeNull();
    expect(c.agreedDeliveries).toEqual([{ quantity: 10000, date: oldNeed }]);

    const due = confirmationDeadline(c);
    const { before, at, after } = around(due);
    for (const now of [before, at, after]) {
      const out = cfotAggregate([c], [], '30d', now);
      expect(out.pct, now).toBe(100);
      expect(out.measured, now).toBe(1);
    }

    // After the answer deadline, still unanswered: the agreed reply stands.
    const answered = await cmd.dispatch(sup007, {
      transitionId: 't_calloff_confirm',
      entity: 'callOff',
      entityId: ID,
      payload: { delayAnswer: 'approve', comment: 'ok' }
    });
    expect(answered.status, answered.reason).toBe('done');
    const a = row();
    expect(a.needDate).toBe(proposed);
    expect(pendingDelay(a)).toBeNull();
    expect(a.confirmation?.deliveries).toEqual([{ quantity: 10000, date: proposed }]);
    const afterAnswer = cfotAggregate([a], [], '30d', '2026-09-10T12:00:00.000Z');
    expect(afterAnswer.pct).toBe(100);
    expect(afterAnswer.rows[0].requestedDate).toBe(proposed);
  });

  it('a refused delay keeps the old date and the confirmation counts after the answer', async () => {
    sdcClock.set('2026-09-02T02:00:00.000Z');
    const oldNeed = row().needDate;
    const changed = await cmd.dispatch(planner, {
      transitionId: 't_calloff_change',
      entity: 'callOff',
      entityId: ID,
      payload: {
        reason: 'LTP dropped',
        reasonCode: LTP_DROPPED_CODE,
        needDate: '2026-09-10'
      }
    });
    expect(changed.status, changed.reason).toBe('done');
    const due = confirmationDeadline(row());
    const { at } = around(due);
    expect(cfotAggregate([row()], [], '30d', at).pct).toBe(100);

    const answered = await cmd.dispatch(sup007, {
      transitionId: 't_calloff_confirm',
      entity: 'callOff',
      entityId: ID,
      payload: { delayAnswer: 'reject', comment: 'no' }
    });
    expect(answered.status, answered.reason).toBe('done');
    const a = row();
    expect(a.needDate).toBe(oldNeed);
    expect(pendingDelay(a)).toBeNull();
    expect(a.confirmation?.deliveries).toEqual([{ quantity: 10000, date: oldNeed }]);
    const afterAnswer = cfotAggregate([a], [], '30d', `${oldNeed}T12:00:00.000Z`);
    expect(afterAnswer.pct).toBe(100);
    expect(afterAnswer.rows[0].requestedDate).toBe(oldNeed);
  });
});

describe('BL-485 rule 2 · PTI returns a counter-offer on a PO', () => {
  const po = returnedCounterOffer();
  const { before, at, after } = around(responseDeadline(po));

  it('premise: the PO is a returned counter-offer with a restarted deadline', () => {
    expect(po.response?.option).toBe('adjust');
    expect(po.response?.review?.decision).toBe('rejected');
    expect(po.responseRequestedAt).toBeDefined();
  });

  it('left out before and exactly at the new answer deadline', () => {
    expect(poCfot(po, before)).toBeNull();
    expect(poCfot(po, at)).toBeNull();
    for (const now of [before, at]) {
      const out = cfotAggregate([], [po], '30d', now);
      expect(out.pct, now).toBeNull();
      expect(out.measured, now).toBe(0);
    }
  });

  it('counts 0 after the deadline, until the supplier answers', () => {
    const out = poCfot(po, after);
    expect(out).not.toBeNull();
    expect(out?.confirmedQty).toBe(0);
    expect(out?.pct).toBe(0);
    expect(out?.rows.map((r) => r.pct)).toEqual([0]);
    const agg = cfotAggregate([], [po], '30d', after);
    expect(agg.measured).toBe(1);
    expect(agg.pct).toBe(0);
  });

  it('the new answer then counts as normal: approve 100%, adjust 60%, reject 0%', () => {
    const answeredAt = after;
    const approved = returnedCounterOffer({
      status: POStatus.CONFIRMED,
      response: {
        option: 'approve',
        respondedAt: answeredAt,
        confirmedDeliveryDate: NEED
      }
    });
    expect(poCfot(approved, after)?.pct).toBe(100);

    const adjusted = returnedCounterOffer({
      status: POStatus.ADJUSTED,
      response: {
        option: 'adjust',
        respondedAt: answeredAt,
        lines: [
          {
            lineId: 'li-bl485-1',
            reasonCode: 'capacity',
            counterQty: 6000,
            counterDate: NEED
          }
        ]
      }
    });
    expect(poCfot(adjusted, after)?.pct).toBe(60);

    const rejected = returnedCounterOffer({
      status: POStatus.REJECTED,
      response: {
        option: 'reject',
        respondedAt: answeredAt,
        rejectionCauses: ['capacity']
      }
    });
    expect(poCfot(rejected, after)?.pct).toBe(0);
  });

  it('a PO that waits for its first answer, and sample data without an answer, keep their result', () => {
    const sample = purchaseOrder({
      response: undefined,
      confirmedDeliveryDate: NEED,
      lineItems: [
        {
          id: 'li-bl485-1',
          materialCode: 'MAT-BL485',
          description: 'Sample material',
          quantity: 10000,
          uom: 'PCS',
          unitPrice: 1,
          confirmedQty: 6000
        }
      ]
    });
    const awaitingFirst = { ...sample, status: POStatus.SENT };
    for (const now of [before, at, after]) {
      expect(poCfot(sample, now)?.pct, now).toBe(60);
      expect(poCfot(awaitingFirst, now)?.pct, now).toBe(60);
    }
    // A counter-offer still waiting for PTI is unchanged too: the latest answer counts.
    const waiting = returnedCounterOffer({
      status: POStatus.ADJUSTED,
      response: {
        option: 'adjust',
        respondedAt: '2026-01-09T02:00:00.000Z',
        lines: [
          {
            lineId: 'li-bl485-1',
            reasonCode: 'capacity',
            counterQty: 6000,
            counterDate: NEED
          }
        ]
      }
    });
    expect(poCfot(waiting, before)?.pct).toBe(60);
  });
});

describe('BL-485 rule 2 · through the real command service (t_po_adjust, t_po_reject_counter)', () => {
  const cmd = new MockCommandService();
  const PO_ID = 'po-029';
  /** @type {import('./types').QueryScope} */
  const supplier = {
    personaType: 'supplier',
    supplierId: 'sup-007',
    businessRoles: SEEDED_SEAT_ROLES.supplier,
    actor: NO_PERSON
  };
  /** @type {import('./types').QueryScope} */
  const buyer = {
    personaType: 'buyer',
    supplierId: null,
    businessRoles: SEEDED_SEAT_ROLES.buyer,
    actor: NO_PERSON
  };
  /** @returns {PurchaseOrder} */
  const po = () => {
    const row = purchaseOrderStore.get(PO_ID);
    if (!row) throw new Error(`${PO_ID} is missing from the sample POs`);
    return row;
  };

  beforeEach(() => {
    sdcClock.reset();
    purchaseOrderStore.reset();
    callOffStore.reset();
    asnStore.reset();
    reasonCodeStore.reset();
    commandAuditSink.clear();
  });
  afterEach(() => sdcClock.reset());

  it('the returned counter-offer is left out until the restarted deadline, 0 after it, and the new answer counts', async () => {
    const requested = po().requestedDeliveryDate;
    sdcClock.set(`${requested}T01:00:00.000Z`);
    const adjusted = await cmd.dispatch(supplier, {
      transitionId: 't_po_adjust',
      entity: 'purchaseOrder',
      entityId: PO_ID,
      payload: {
        lineResponses: [
          {
            lineId: 'li-029a',
            reasonCode: 'capacity',
            counterQty: 5000,
            counterDate: requested
          }
        ]
      }
    });
    expect(adjusted.status, adjusted.reason).not.toBe('failed');
    expect(po().status).toBe(POStatus.ADJUSTED);
    // Waiting for PTI: the latest answer counts as normal (50% and 100% → 75%).
    expect(poCfot(po(), `${requested}T02:00:00.000Z`)?.pct).toBe(75);

    sdcClock.set(`${requested}T02:00:00.000Z`);
    const returned = await cmd.dispatch(buyer, {
      transitionId: 't_po_reject_counter',
      entity: 'purchaseOrder',
      entityId: PO_ID,
      payload: { reviewComment: 'Please confirm both lines in full' }
    });
    expect(returned.status, returned.reason).not.toBe('failed');
    expect(po().status).toBe(POStatus.SENT);
    expect(po().responseRequestedAt).toBe(`${requested}T02:00:00.000Z`);

    const due = responseDeadline(po());
    const { before, at, after } = around(due);
    expect(poCfot(po(), before)).toBeNull();
    expect(poCfot(po(), at)).toBeNull();
    expect(cfotAggregate([], [po()], 'ytd', before).measured).toBe(0);
    expect(cfotAggregate([], [po()], 'ytd', at).measured).toBe(0);

    const past = poCfot(po(), after);
    expect(past?.pct).toBe(0);
    expect(past?.rows.map((r) => r.pct)).toEqual([0, 0]);
    expect(cfotAggregate([], [po()], 'ytd', after).measured).toBe(2);
    expect(cfotAggregate([], [po()], 'ytd', after).pct).toBe(0);

    sdcClock.set(`${requested}T04:00:00.000Z`);
    const confirmed = await cmd.dispatch(supplier, {
      transitionId: 't_po_confirm',
      entity: 'purchaseOrder',
      entityId: PO_ID,
      payload: { confirmedQuantities: [10000, 10000], confirmedDeliveryDate: requested }
    });
    expect(confirmed.status, confirmed.reason).not.toBe('failed');
    expect(poCfot(po(), `${requested}T05:00:00.000Z`)?.pct).toBe(100);
    expect(cfotAggregate([], [po()], 'ytd', `${requested}T05:00:00.000Z`).pct).toBe(100);
  });
});

describe('BL-485 rule 3 · a call-off the hub confirmed after a PO On Hold', () => {
  const held = poOnHoldCallOff();

  it('the hub’s own confirmation stays out of CFOT', () => {
    expect(cfotAggregate([held], [], '30d', '2026-01-12T12:00:00.000Z').measured).toBe(0);
  });

  it('once PTI changes it, it counts like any call-off: left out before and at the deadline, 0 after it, then the answer counts', () => {
    const changed = poOnHoldCallOff({
      status: 'Awaiting Confirmation',
      releasedAt: CHANGE_AT,
      confirmation: undefined,
      agreedDeliveries: [{ quantity: 10000, date: NEED }],
      notes: [{ action: 'change', text: 'Line moved', at: CHANGE_AT }]
    });
    const { before, at, after } = around(confirmationDeadline(changed));
    for (const now of [before, at]) {
      const out = cfotAggregate([changed], [], '30d', now);
      expect(out.pct, now).toBeNull();
      expect(out.measured, now).toBe(0);
    }
    const past = cfotAggregate([changed], [], '30d', after);
    expect(past.pct).toBe(0);
    expect(past.measured).toBe(1);

    const answered = {
      ...changed,
      status: /** @type {const} */ ('Confirmed'),
      confirmation: {
        kind: /** @type {const} */ ('confirm'),
        deliveries: [{ quantity: 10000, date: NEED }],
        confirmedAt: after,
        approval: /** @type {const} */ ('auto')
      }
    };
    expect(cfotAggregate([answered], [], '30d', '2026-01-12T04:00:00.000Z').pct).toBe(100);
  });

  it('a rejection of a changed call-off counts 0', () => {
    const rejected = poOnHoldCallOff({
      status: 'Rejected',
      confirmation: undefined,
      notes: [{ action: 'change', text: 'Line moved', at: CHANGE_AT }]
    });
    const out = cfotAggregate([rejected], [], '30d', '2026-01-12T04:00:00.000Z');
    expect(out.measured).toBe(1);
    expect(out.pct).toBe(0);
  });

  it('exception: while a delay of rule 1 waits on it, it is left out — before, at and after the deadline, until the answer', () => {
    const pending = poOnHoldCallOff({
      status: 'Awaiting Confirmation',
      releasedAt: CHANGE_AT,
      confirmation: undefined,
      agreedDeliveries: [{ quantity: 10000, date: NEED }],
      delays: [delay()],
      notes: [{ action: 'change', text: 'LTP dropped', at: CHANGE_AT, code: LTP_DROPPED_CODE }]
    });
    const { before, at, after } = around(confirmationDeadline(pending));
    for (const now of [before, at, after]) {
      const out = cfotAggregate([pending], [], '30d', now);
      expect(out.pct, now).toBeNull();
      expect(out.measured, now).toBe(0);
    }

    const answered = {
      ...pending,
      status: /** @type {const} */ ('Confirmed'),
      needDate: PROPOSED,
      confirmation: {
        kind: /** @type {const} */ ('confirm'),
        deliveries: [{ quantity: 10000, date: PROPOSED }],
        confirmedAt: '2026-01-13T03:00:00.000Z',
        approval: /** @type {const} */ ('auto')
      },
      delays: [
        delay({
          answer: /** @type {const} */ ('approved'),
          answeredAt: '2026-01-13T03:00:00.000Z',
          answeredBy: NO_PERSON
        })
      ]
    };
    const out = cfotAggregate([answered], [], '30d', '2026-01-20T12:00:00.000Z');
    expect(out.pct).toBe(100);
    expect(out.measured).toBe(1);
  });

  it('cfotAggregate uses the same check for both: the PO moves between its call-offs and its lines, never counted twice', () => {
    const poWithZeroLine = purchaseOrder({
      lineItems: [
        {
          id: 'li-bl485-1',
          materialCode: 'MAT-BL485',
          description: 'Sample material',
          quantity: 10000,
          uom: 'PCS',
          unitPrice: 1,
          confirmedQty: 0
        }
      ]
    });
    const nowBefore = '2026-01-12T01:00:00.000Z';
    // 1. Unchanged PO On Hold call-off: left out, and the PO is measured by its line (0%).
    const beforeChange = cfotAggregate([held], [poWithZeroLine], '30d', nowBefore);
    expect(beforeChange.measured).toBe(1);
    expect(beforeChange.rows.map((r) => r.kind)).toEqual(['poLine']);
    expect(beforeChange.pct).toBe(0);

    // 2. PTI changed it: the call-off counts (left out inside the deadline) and
    //    the PO is no longer measured by its line — measured 0, never twice.
    const changed = poOnHoldCallOff({
      status: 'Awaiting Confirmation',
      releasedAt: CHANGE_AT,
      confirmation: undefined,
      agreedDeliveries: [{ quantity: 10000, date: NEED }],
      notes: [{ action: 'change', text: 'Line moved', at: CHANGE_AT }]
    });
    const inside = cfotAggregate([changed], [poWithZeroLine], '30d', nowBefore);
    expect(inside.measured).toBe(0);
    expect(inside.pct).toBeNull();

    // 3. After the deadline: the call-off counts 0; the PO line is not added.
    const past = cfotAggregate([changed], [poWithZeroLine], '30d', '2026-01-12T03:00:00.000Z');
    expect(past.measured).toBe(1);
    expect(past.rows.map((r) => r.kind)).toEqual(['callOff']);

    // 4. The supplier answered the change: the PO is measured through the
    //    call-off alone (100%), not also through its line.
    const answered = {
      ...changed,
      status: /** @type {const} */ ('Confirmed'),
      confirmation: {
        kind: /** @type {const} */ ('confirm'),
        deliveries: [{ quantity: 10000, date: NEED }],
        confirmedAt: '2026-01-12T03:00:00.000Z',
        approval: /** @type {const} */ ('auto')
      }
    };
    const afterAnswer = cfotAggregate(
      [answered],
      [poWithZeroLine],
      '30d',
      '2026-01-12T04:00:00.000Z'
    );
    expect(afterAnswer.measured).toBe(1);
    expect(afterAnswer.rows.map((r) => r.kind)).toEqual(['callOff']);
    expect(afterAnswer.pct).toBe(100);

    // 5. While a delay waits on the changed PO On Hold call-off, the same
    //    check leaves the call-off out and the PO falls back to its line.
    const pending = poOnHoldCallOff({
      status: 'Awaiting Confirmation',
      releasedAt: CHANGE_AT,
      confirmation: undefined,
      agreedDeliveries: [{ quantity: 10000, date: NEED }],
      delays: [delay()],
      notes: [{ action: 'change', text: 'LTP dropped', at: CHANGE_AT, code: LTP_DROPPED_CODE }]
    });
    const pendingOut = cfotAggregate([pending], [poWithZeroLine], '30d', nowBefore);
    expect(pendingOut.measured).toBe(1);
    expect(pendingOut.rows.map((r) => r.kind)).toEqual(['poLine']);
  });
});

describe('BL-485 · OTIF and the rejection count do not change', () => {
  it('rule 1: OTIF still measures the agreed deliveries; the pending delay is not a rejection', () => {
    const m = supplierMeasure(
      SUP,
      input({ callOffs: [pendingDelayCallOff()], receipts: [receipt(NEED, 10000)] }),
      '30d',
      '2026-01-12T12:00:00.000Z'
    );
    expect(m.otif.pct).toBe(100);
    expect(m.otif.measured).toBe(1);
    expect(m.rejections.total).toBe(0);
    expect(m.cfot.pct).toBe(100);
  });

  it('rule 2: a returned counter-offer is not a rejection, and the call-off OTIF is untouched', () => {
    const po = returnedCounterOffer();
    const after = around(responseDeadline(po)).after;
    const m = supplierMeasure(
      SUP,
      input({
        callOffs: [callOff()],
        receipts: [receipt(NEED, 10000)],
        purchaseOrders: [po]
      }),
      '30d',
      after
    );
    expect(m.rejections.total).toBe(0);
    expect(m.otif.pct).toBe(100);
    expect(m.otif.measured).toBe(1);
    // CFOT: the call-off 100% and the returned PO 0% after the deadline → 50%.
    expect(m.cfot.measured).toBe(2);
    expect(m.cfot.pct).toBe(50);
  });

  it('rule 3: a confirmed changed call-off keeps OTIF; a rejected one is still one rejection', () => {
    const confirmed = poOnHoldCallOff({
      status: 'Confirmed',
      notes: [{ action: 'change', text: 'Line moved', at: CHANGE_AT }],
      confirmation: {
        kind: 'confirm',
        deliveries: [{ quantity: 10000, date: NEED }],
        confirmedAt: '2026-01-06T03:00:00.000Z',
        approval: 'auto'
      }
    });
    const ok = supplierMeasure(
      SUP,
      input({ callOffs: [confirmed], receipts: [receipt(NEED, 10000)] }),
      '30d',
      '2026-01-12T12:00:00.000Z'
    );
    expect(ok.otif.pct).toBe(100);
    expect(ok.rejections.total).toBe(0);
    expect(ok.cfot.pct).toBe(100);

    const rejected = poOnHoldCallOff({
      status: 'Rejected',
      confirmation: undefined,
      notes: [{ action: 'change', text: 'Line moved', at: CHANGE_AT }]
    });
    expect(rejectionCounts([], [rejected], '30d', '2026-01-12T12:00:00.000Z')).toEqual({
      purchaseOrders: 0,
      callOffs: 1,
      total: 1
    });
    expect(cfotAggregate([rejected], [], '30d', '2026-01-12T12:00:00.000Z').pct).toBe(0);
  });
});
