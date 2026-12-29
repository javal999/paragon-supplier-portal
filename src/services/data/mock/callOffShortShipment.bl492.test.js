// ────────────────────────────────────────────────────────────────────────────
// BL-492 — a short shipment gives PTI a heads-up, and the supplier can ship the
// rest at once, through the REAL MockCommandService and the real stores:
//   · AC-1 — 800 of 1,000 shipped, no decision of PTI: batch data for 200 is
//            accepted, then an ASN of 200 is accepted;
//   · AC-2 — without batch data for the rest the next ASN is refused
//            BATCH_DATA_REQUIRED;
//   · AC-3 — an ASN of 201 for the rest is refused;
//   · AC-8 — after "Close the rest" a new ASN and new batch data are refused,
//            and an open draft ASN is refused at submit;
//   · AC-9 — OTIF and CFOT do not change on a short shipment;
//   · AC-11 — "Mark as shipped" follows the same rule as Create ASN;
//   · AC-12 — a call-off with 1 delivery, with several deliveries, and with
//            lines of 2 POs all follow the rule.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { callOffStore } from './stores/callOffStore';
import { asnStore } from './stores/asnStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { goodsReceiptStore } from './stores/goodsReceiptStore';
import { reasonCodeStore } from '../../transitions/reasonCodes';
/** @import { CallOff, PurchaseOrder, QueryScope } from '../types' */
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import {
  callOffOtif,
  callOffViews,
  deliveryResults,
  receiptEvents,
  shortfallHeadsUpFor,
  umbrellaRemaining
} from '../../transitions/callOffRules';
import { cfotAggregate } from '../performanceRules';
import { NO_PERSON } from '@context/noPerson';

const svc = new MockCommandService();
const NOW = '2026-08-31T12:00:00.000Z';

const PO = 'PO-2025-00107';
const MAT = 'PK-PETB-8801';
const PO_ID = 'po-007';
const LINE_ID = 'li-007a';
const PO_B_ID = 'po-024';
const PO_B = 'PO-2026-00124';
const LINE_B = 'li-024a';

/** @type {QueryScope} */
const buyer = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: PERSONA_SYSTEM_ROLES.buyer,
  actor: NO_PERSON
};
/** @type {QueryScope} */
const sup007 = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};

beforeEach(() => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
  goodsReceiptStore.reset();
  reasonCodeStore.reset();
});

/**
 * Sets the ordered quantity so that exactly `remaining` is left on the line.
 * @param {string} poId
 * @param {string} lineId
 * @param {number} remaining
 */
const setRemaining = (poId, lineId, remaining) => {
  const po = /** @type {PurchaseOrder} */ (purchaseOrderStore.get(poId));
  const line = po.lineItems.find((l) => l.id === lineId);
  const released = line ? Number(umbrellaRemaining(line, callOffStore.all()).releasedQty) : 0;
  purchaseOrderStore.update(poId, (row) => ({
    ...row,
    lineItems: row.lineItems.map((l) =>
      l.id === lineId ? { ...l, quantity: released + remaining } : l
    )
  }));
};

/**
 * Release a fresh call-off on po-007 / li-007a for 1,000 by default.
 * @param {Record<string, unknown>} [over]
 * @returns {Promise<string>}
 */
const release = async (over = {}) => {
  const res = await svc.dispatch(buyer, {
    transitionId: 't_calloff_release',
    entity: 'callOff',
    payload: {
      lines: [{ poId: PO_ID, poLineId: LINE_ID, quantity: 1000 }],
      needDate: '2027-01-12',
      type: 'forecast',
      ...over
    }
  });
  expect(res.status, res.reason).toBe('done');
  return /** @type {string} */ (res.entityId);
};

/** @param {string} id */
const confirm = (id) =>
  svc.dispatch(sup007, {
    transitionId: 't_calloff_confirm',
    entity: 'callOff',
    entityId: id,
    payload: {}
  });

/**
 * @param {string} id
 * @param {number} quantity
 * @param {string} [batchNumber]
 * @param {string} [deliveryId]
 */
const saveBatch = (id, quantity, batchNumber = 'LOT-1', deliveryId = 'd1') =>
  svc.dispatch(sup007, {
    transitionId: 't_calloff_batch',
    entity: 'callOff',
    entityId: id,
    payload: {
      deliveryId,
      batches: [
        {
          poId: PO_ID,
          poLineId: LINE_ID,
          materialCode: MAT,
          batchNumber,
          manufacturingDate: '2026-08-01',
          quantity
        }
      ]
    }
  });

/**
 * @param {string} id
 * @param {number} qty
 * @param {string} [deliveryId]
 */
const createAsn = (id, qty, deliveryId = 'd1') =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_create',
    entity: 'advanceShipNotice',
    payload: {
      poReference: PO,
      callOffId: id,
      deliveryId,
      lines: [{ materialCode: MAT, shippedQty: qty }]
    }
  });

/**
 * @param {string} asnNumber
 * @param {number} qty
 * @param {string} [batchNumber]
 * @param {string} [eta]
 * @param {string} [shipDate]
 */
const submitAsn = (
  asnNumber,
  qty,
  batchNumber = 'LOT-1',
  eta = '2027-01-12',
  shipDate = '2027-01-08'
) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_submit',
    entity: 'advanceShipNotice',
    entityId: asnNumber,
    payload: {
      carrier: 'Sample Courier',
      trackingNumber: `TRK-492-${asnNumber}`,
      eta,
      shipDate,
      externalId: `SJ-492-${asnNumber}`,
      lines: [{ materialCode: MAT, shippedQty: qty, batchNumber }]
    }
  });

/**
 * @param {string} id
 * @param {number} quantity
 * @param {string} [deliveryId]
 */
const markShipped = (id, quantity, deliveryId = 'd1') =>
  svc.dispatch(sup007, {
    transitionId: 't_calloff_dispatch',
    entity: 'callOff',
    entityId: id,
    payload: {
      deliveryId,
      shippedDate: '2027-01-09',
      expectedArrival: '2027-01-12',
      quantity
    }
  });

/**
 * @param {string} id
 * @param {'wait' | 'close'} decision
 * @param {string} [deliveryId]
 */
const decide = (id, decision, deliveryId = 'd1') =>
  svc.dispatch(buyer, {
    transitionId: 't_calloff_shortfall_decision',
    entity: 'callOff',
    entityId: id,
    payload: { deliveryId, decision }
  });

/** @param {string} id @returns {CallOff} */
const stored = (id) => /** @type {CallOff} */ (callOffStore.get(id));

/** @param {string} id */
const viewOf = (id) =>
  callOffViews(callOffStore.all(), asnStore.all(), goodsReceiptStore.all(), NOW).find(
    (v) => v.callOff.id === id
  );

/**
 * A new call-off of 1,000 with 800 shipped on one batch of 800 (so the rest
 * has no batch data of its own).
 * @param {Record<string, unknown>} [over]
 * @returns {Promise<string>}
 */
const shortShipped = async (over = {}) => {
  const id = await release(over);
  expect((await confirm(id)).status).toBe('done');
  expect((await saveBatch(id, 800)).status).toBe('done');
  const first = await createAsn(id, 800);
  expect(first.status, first.reason).toBe('done');
  const sub = await submitAsn(/** @type {string} */ (first.entityId), 800);
  expect(sub.status, sub.reason).toBe('done');
  return id;
};

describe('BL-492 · the delivery needs PTI’s attention for a short shipment', () => {
  it('the heads-up rule: accepted, a shipped ASN, a quantity open, and no wait for this same open quantity', () => {
    /** @type {CallOff} */
    const base = {
      id: 'co-492-rule',
      callOffNumber: 'CO-2026-9492',
      poId: PO_ID,
      poNumber: PO,
      poLineId: LINE_ID,
      supplierId: 'sup-007',
      supplierName: 'PT Sample Packaging Indonesia',
      materialCode: MAT,
      description: 'PET Bottle',
      uom: 'PCS',
      unitPrice: 1600,
      currency: 'IDR',
      quantity: 1000,
      needDate: '2027-01-12',
      type: 'forecast',
      status: 'Confirmed',
      confirmation: {
        kind: 'confirm',
        deliveries: [{ quantity: 1000, date: '2027-01-12' }],
        confirmedAt: '2026-08-30T00:00:00.000Z',
        approval: 'auto'
      },
      dispatches: [],
      notes: []
    };
    /**
     * @param {Partial<CallOff>} over
     * @param {number} [shipped]
     * @param {number} [open]
     */
    const check = (over, shipped = 800, open = 200) =>
      shortfallHeadsUpFor({ ...base, ...over }, 'd1', shipped, open);
    expect(check({})).toBe(true);
    expect(check({ status: 'Awaiting Confirmation' })).toBe(false);
    expect(
      check({
        confirmation: {
          .../** @type {NonNullable<CallOff['confirmation']>} */ (base.confirmation),
          approval: 'awaiting'
        }
      })
    ).toBe(false);
    expect(check({}, 0, 1000)).toBe(false);
    expect(check({}, 1000, 0)).toBe(false);
    expect(
      check({
        shortfallDecisions: [
          { deliveryId: 'd1', decision: 'wait', quantity: 200, at: '2026-08-31T12:00:00.000Z' }
        ]
      })
    ).toBe(false);
    // A wait for another open quantity is not this open quantity: a new heads-up.
    expect(
      check({
        shortfallDecisions: [
          { deliveryId: 'd1', decision: 'wait', quantity: 100, at: '2026-08-31T12:00:00.000Z' }
        ]
      })
    ).toBe(true);
    // A later answer replaces the earlier wait.
    expect(
      check({
        shortfallDecisions: [
          { deliveryId: 'd1', decision: 'wait', quantity: 200, at: '2026-08-31T12:00:00.000Z' },
          { deliveryId: 'd1', decision: 'close', quantity: 200, at: '2026-08-31T12:01:00.000Z' }
        ]
      })
    ).toBe(true);
  });
});

describe('BL-492 · the supplier does not wait', () => {
  it('AC-1: delivery of 1,000, ASN of 800 shipped, no decision of PTI: batch data for 200 is accepted, and then an ASN of 200 is accepted', async () => {
    const id = await shortShipped();
    expect(viewOf(id)?.deliveries[0]).toMatchObject({
      state: 'waitingRest',
      shippedQty: 800,
      remainingQty: 200,
      shortfallHeadsUp: true
    });

    const rest = await saveBatch(id, 200, 'LOT-2');
    expect(rest.status, rest.reason).toBe('done');
    expect(viewOf(id)?.deliveries[0]).toMatchObject({
      state: 'readyToShip',
      remainingQty: 200,
      shortfallHeadsUp: true
    });

    const second = await createAsn(id, 200);
    expect(second.status, second.reason).toBe('done');
    const sub = await submitAsn(/** @type {string} */ (second.entityId), 200, 'LOT-2');
    expect(sub.status, sub.reason).toBe('done');
    expect(viewOf(id)?.deliveries[0]).toMatchObject({
      state: 'shipped',
      shippedQty: 1000,
      remainingQty: 0,
      shortfallHeadsUp: false
    });
  });

  it('AC-2: the same case without batch data for the rest: the next ASN is refused with BATCH_DATA_REQUIRED', async () => {
    const id = await shortShipped();
    const second = await createAsn(id, 200);
    expect(second.status).toBe('failed');
    expect(second.reason).toMatch(/BATCH_DATA_REQUIRED/);
    expect(asnStore.all().filter((a) => a.callOffId === id)).toHaveLength(1);
  });

  it('AC-3: an ASN of 201 for the rest is refused', async () => {
    const id = await shortShipped();
    expect((await saveBatch(id, 200, 'LOT-2')).status).toBe('done');
    const over = await createAsn(id, 201);
    expect(over.status).toBe('failed');
    expect(over.reason).toMatch(/OVER_DELIVERY_QUANTITY/);
    expect(over.reason).toMatch(/200 open/);
    // Known-good control: the same ASN for the 200 open is accepted.
    const ok = await createAsn(id, 200);
    expect(ok.status, ok.reason).toBe('done');
  });
});

describe('BL-492 · the planner’s choices and a draft ASN', () => {
  it('AC-8: after Close the rest a new ASN and new batch data are refused, and an open draft ASN is refused at submit', async () => {
    const id = await shortShipped();
    expect((await saveBatch(id, 200, 'LOT-2')).status).toBe('done');
    const draft = await createAsn(id, 200);
    expect(draft.status, draft.reason).toBe('done');
    const draftNumber = /** @type {string} */ (draft.entityId);

    const closed = await decide(id, 'close');
    expect(closed.status, closed.reason).toBe('done');
    expect(viewOf(id)?.deliveries[0]).toMatchObject({
      state: 'closed',
      shippedQty: 800,
      remainingQty: 0,
      shortfallHeadsUp: false
    });

    const newBatch = await saveBatch(id, 200, 'LOT-3');
    expect(newBatch.status).toBe('failed');
    expect(newBatch.reason).toMatch(/BATCH_LOCKED/);

    const newAsn = await createAsn(id, 50);
    expect(newAsn.status).toBe('failed');
    expect(newAsn.reason).toMatch(/DELIVERY_CLOSED/);

    const submit = await submitAsn(draftNumber, 200, 'LOT-2');
    expect(submit.status).toBe('failed');
    expect(submit.reason).toMatch(/DELIVERY_CLOSED/);
    expect(submit.reason).toMatch(/closed/i);
    expect(/** @type {import('../types').ASN} */ (asnStore.get(draftNumber)).status).toBe('Draft');
  });

  it('AC-11: Mark as shipped follows the same rule as Create ASN', async () => {
    const id = await shortShipped();
    const noBatch = await markShipped(id, 200);
    expect(noBatch.status).toBe('failed');
    expect(noBatch.reason).toMatch(/BATCH_DATA_REQUIRED/);
    const createNoBatch = await createAsn(id, 200);
    expect(createNoBatch.status).toBe('failed');
    expect(createNoBatch.reason).toMatch(/BATCH_DATA_REQUIRED/);

    expect((await saveBatch(id, 200, 'LOT-2')).status).toBe('done');
    const over = await markShipped(id, 201);
    expect(over.status).toBe('failed');
    expect(over.reason).toMatch(/OVER_DELIVERY_QUANTITY/);
    const createOver = await createAsn(id, 201);
    expect(createOver.status).toBe('failed');
    expect(createOver.reason).toMatch(/OVER_DELIVERY_QUANTITY/);

    const ok = await markShipped(id, 200);
    expect(ok.status, ok.reason).toBe('done');
    expect(stored(id).dispatches).toHaveLength(1);
    expect(stored(id).dispatches[0]).toMatchObject({ deliveryId: 'd1', quantity: 200 });
    const draft = await createAsn(id, 200);
    expect(draft.status, draft.reason).toBe('done');
  });

  it('AC-9: OTIF of a short delivery is unchanged, and CFOT is the same before and after the short ASN', async () => {
    const id = await release({ needDate: '2026-08-31' });
    expect((await confirm(id)).status).toBe('done');
    const cfotBefore = cfotAggregate(callOffStore.all(), purchaseOrderStore.all(), '30d', NOW);
    const cfotRow = cfotBefore.rows.find((r) => r.id === id);
    expect(cfotRow).toMatchObject({ confirmedQty: 1000, requestedQty: 1000, pct: 100 });

    expect((await saveBatch(id, 800)).status).toBe('done');
    const first = await createAsn(id, 800);
    expect(first.status, first.reason).toBe('done');
    expect(
      (
        await submitAsn(
          /** @type {string} */ (first.entityId),
          800,
          'LOT-1',
          '2026-08-31',
          '2026-08-31'
        )
      ).status
    ).toBe('done');

    const cfotAfter = cfotAggregate(callOffStore.all(), purchaseOrderStore.all(), '30d', NOW);
    expect(cfotAfter.rows.find((r) => r.id === id)).toEqual(cfotRow);
    expect(cfotAfter).toEqual(cfotBefore);

    // OTIF: the agreed quantity is still 1,000; a receipt of 800 on time is short → 0.
    const receipt = {
      grNumber: 'GR-492-1',
      poNumber: PO,
      supplierId: 'sup-007',
      receivedDate: '2026-08-31',
      status: 'Posted',
      inspectionResults: [{ materialCode: MAT, qtyReceived: 800 }]
    };
    const events = receiptEvents([/** @type {any} */ (receipt)]);
    // The call-off alone, so no fixture delivery can take the receipt first.
    const results = deliveryResults([stored(id)], events, asnStore.all(), NOW);
    const mine = results.filter((r) => r.callOffId === id);
    expect(mine).toEqual([
      expect.objectContaining({
        seq: 0,
        approvedQty: 1000,
        timing: 'onTime',
        inFull: false,
        basis: 'receipt',
        quantity: 800
      })
    ]);
    expect(callOffOtif(id, results)).toBe(0);
    expect(
      callOffViews([stored(id)], asnStore.all(), [/** @type {any} */ (receipt)], NOW).find(
        (v) => v.callOff.id === id
      )?.otif
    ).toBe(0);
  });
});

describe('BL-492 · one rule for every shape of call-off (AC-12)', () => {
  it('AC-12: a call-off with 1 delivery, with several deliveries, and with lines of 2 POs all follow the rule', async () => {
    // 1 delivery.
    const one = await shortShipped();
    expect(viewOf(one)?.deliveries.map((d) => d.shortfallHeadsUp)).toEqual([true]);
    expect((await saveBatch(one, 200, 'LOT-2')).status).toBe('done');
    const restOne = await createAsn(one, 200);
    expect(restOne.status, restOne.reason).toBe('done');

    // Several deliveries: delivery 1 short, delivery 2 not started.
    const multi = await release({
      lines: [{ poId: PO_ID, poLineId: LINE_ID, quantity: 2000 }],
      deliveries: [
        { quantity: 1000, date: '2027-01-12' },
        { quantity: 1000, date: '2027-01-14' }
      ]
    });
    expect((await confirm(multi)).status).toBe('done');
    expect((await saveBatch(multi, 800, 'LOT-M1', 'd1')).status).toBe('done');
    const m1 = await createAsn(multi, 800, 'd1');
    expect(m1.status, m1.reason).toBe('done');
    expect(
      (await submitAsn(/** @type {string} */ (m1.entityId), 800, 'LOT-M1', '2027-01-12')).status
    ).toBe('done');
    expect(viewOf(multi)?.deliveries.map((d) => d.shortfallHeadsUp)).toEqual([true, false]);
    expect(viewOf(multi)?.deliveries.map((d) => d.state)).toEqual(['waitingRest', 'awaitingBatch']);
    expect((await saveBatch(multi, 200, 'LOT-M2', 'd1')).status).toBe('done');
    const m2 = await createAsn(multi, 200, 'd1');
    expect(m2.status, m2.reason).toBe('done');
    expect(
      (await submitAsn(/** @type {string} */ (m2.entityId), 200, 'LOT-M2', '2027-01-12')).status
    ).toBe('done');
    expect(viewOf(multi)?.deliveries.map((d) => d.shortfallHeadsUp)).toEqual([false, false]);

    // Lines of 2 POs: 600 on PO A and 400 on PO B; 500 + 400 shipped.
    setRemaining(PO_ID, LINE_ID, 1200);
    setRemaining(PO_B_ID, LINE_B, 5000);
    const two = await release({
      lines: [
        { poId: PO_ID, poLineId: LINE_ID, quantity: 600 },
        { poId: PO_B_ID, poLineId: LINE_B, quantity: 400 }
      ]
    });
    expect((await confirm(two)).status).toBe('done');
    const twoBatch = await svc.dispatch(sup007, {
      transitionId: 't_calloff_batch',
      entity: 'callOff',
      entityId: two,
      payload: {
        deliveryId: 'd1',
        batches: [
          {
            poId: PO_ID,
            poLineId: LINE_ID,
            materialCode: MAT,
            batchNumber: 'LOT-A',
            manufacturingDate: '2026-08-10',
            quantity: 500
          },
          {
            poId: PO_B_ID,
            poLineId: LINE_B,
            materialCode: MAT,
            batchNumber: 'LOT-B',
            manufacturingDate: '2026-08-10',
            quantity: 400
          }
        ]
      }
    });
    expect(twoBatch.status, twoBatch.reason).toBe('done');
    const t1 = await svc.dispatch(sup007, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: PO,
        callOffId: two,
        deliveryId: 'd1',
        lines: [
          { poReference: PO, materialCode: MAT, shippedQty: 500, batchNumber: 'LOT-A' },
          { poReference: PO_B, materialCode: MAT, shippedQty: 400, batchNumber: 'LOT-B' }
        ]
      }
    });
    expect(t1.status, t1.reason).toBe('done');
    const t1Number = /** @type {string} */ (t1.entityId);
    const t1Submit = await svc.dispatch(sup007, {
      transitionId: 't_asn_submit',
      entity: 'advanceShipNotice',
      entityId: t1Number,
      payload: {
        carrier: 'Sample Courier',
        trackingNumber: `TRK-492-${t1Number}`,
        eta: '2027-01-12',
        shipDate: '2027-01-08',
        externalId: `SJ-492-${t1Number}`,
        lines: [
          { poReference: PO, materialCode: MAT, shippedQty: 500, batchNumber: 'LOT-A' },
          { poReference: PO_B, materialCode: MAT, shippedQty: 400, batchNumber: 'LOT-B' }
        ]
      }
    });
    expect(t1Submit.status, t1Submit.reason).toBe('done');
    expect(viewOf(two)?.deliveries[0]).toMatchObject({
      state: 'waitingRest',
      shippedQty: 900,
      remainingQty: 100,
      shortfallHeadsUp: true
    });

    // The rest on the line that still has quantity; 101 refused, 100 accepted.
    const twoRest = await svc.dispatch(sup007, {
      transitionId: 't_calloff_batch',
      entity: 'callOff',
      entityId: two,
      payload: {
        deliveryId: 'd1',
        batches: [
          {
            poId: PO_ID,
            poLineId: LINE_ID,
            materialCode: MAT,
            batchNumber: 'LOT-A2',
            manufacturingDate: '2026-08-10',
            quantity: 100
          }
        ]
      }
    });
    expect(twoRest.status, twoRest.reason).toBe('done');
    expect(viewOf(two)?.deliveries[0].state).toBe('readyToShip');
    const tOver = await svc.dispatch(sup007, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: PO,
        callOffId: two,
        deliveryId: 'd1',
        lines: [{ poReference: PO, materialCode: MAT, shippedQty: 101 }]
      }
    });
    expect(tOver.status).toBe('failed');
    expect(tOver.reason).toMatch(/OVER_DELIVERY_QUANTITY/);
    const t2 = await svc.dispatch(sup007, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: PO,
        callOffId: two,
        deliveryId: 'd1',
        lines: [{ poReference: PO, materialCode: MAT, shippedQty: 100, batchNumber: 'LOT-A2' }]
      }
    });
    expect(t2.status, t2.reason).toBe('done');
    const t2Number = /** @type {string} */ (t2.entityId);
    const t2Submit = await svc.dispatch(sup007, {
      transitionId: 't_asn_submit',
      entity: 'advanceShipNotice',
      entityId: t2Number,
      payload: {
        carrier: 'Sample Courier',
        trackingNumber: `TRK-492-${t2Number}`,
        eta: '2027-01-12',
        shipDate: '2027-01-08',
        externalId: `SJ-492-${t2Number}`,
        lines: [{ poReference: PO, materialCode: MAT, shippedQty: 100, batchNumber: 'LOT-A2' }]
      }
    });
    expect(t2Submit.status, t2Submit.reason).toBe('done');
    expect(viewOf(two)?.deliveries[0]).toMatchObject({
      state: 'shipped',
      shippedQty: 1000,
      remainingQty: 0,
      shortfallHeadsUp: false
    });
  });
});
