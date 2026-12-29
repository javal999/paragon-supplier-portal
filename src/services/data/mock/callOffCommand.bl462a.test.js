// ────────────────────────────────────────────────────────────────────────────
// BL-462a (task 13A) — several deliveries in one call-off, each with its own
// ASN, through the REAL MockCommandService and the real stores:
//   · AC-1 — a call-off without named deliveries holds 1 delivery.
//   · AC-2 — 2 deliveries of 1,000 on 12 and 14 January accept 2 ASNs, 1 for
//            each; neither shows a Mismatch.
//   · AC-4 — cancel the first of 2 ASNs: only the first delivery asks for an
//            ASN again.
//   · AC-5 — 9,000 of 10,000 shipped: the planner sees 1,000 open. "Close the
//            rest" gives 1,000 back to the PO line; "Wait for the rest" keeps
//            it open for a new ASN.
//   · AC-7 — a call-off with 1 delivery works with the same steps as before.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { callOffStore } from './stores/callOffStore';
import { asnStore } from './stores/asnStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { goodsReceiptStore } from './stores/goodsReceiptStore';
import { reasonCodeStore } from '../../transitions/reasonCodes';
/** @import { ASN, CallOff, PurchaseOrder, QueryScope } from '../types' */
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { callOffViews, callOffWarnings, umbrellaRemaining } from '../../transitions/callOffRules';
import { markShippedDraft } from '../../transitions/shipmentNotice';
import { NO_PERSON } from '@context/noPerson';

const svc = new MockCommandService();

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

const PO = 'PO-2025-00107';
const MAT = 'PK-PETB-8801';
const PO_ID = 'po-007';
const LINE_ID = 'li-007a';

beforeEach(() => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
  goodsReceiptStore.reset();
  reasonCodeStore.reset();
});

/**
 * @param {Record<string, unknown>} payload
 * @returns {Promise<string>}
 */
const release = async (payload) => {
  const res = await svc.dispatch(buyer, {
    transitionId: 't_calloff_release',
    entity: 'callOff',
    payload: { needDate: '2027-01-12', type: 'forecast', ...payload }
  });
  expect(res.status, res.reason).toBe('done');
  return /** @type {string} */ (res.entityId);
};

/** @param {string} id */
const confirmAsRequested = (id) =>
  svc.dispatch(sup007, {
    transitionId: 't_calloff_confirm',
    entity: 'callOff',
    entityId: id,
    payload: {}
  });

/**
 * @param {string} callOffId
 * @param {string | undefined} deliveryId
 * @param {number} qty
 */
const createAsn = (callOffId, deliveryId, qty) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_create',
    entity: 'advanceShipNotice',
    payload: {
      poReference: PO,
      callOffId,
      ...(deliveryId !== undefined ? { deliveryId } : {}),
      lines: [{ materialCode: MAT, shippedQty: qty }]
    }
  });

/**
 * @param {string} asnNumber
 * @param {string} eta
 * @param {number} qty
 * @param {string} [externalId]
 * @param {string} [shipDate]
 */
const submitAsn = (asnNumber, eta, qty, externalId = 'SJ-462A-1', shipDate = '2027-01-08') =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_submit',
    entity: 'advanceShipNotice',
    entityId: asnNumber,
    payload: {
      carrier: 'Sample Courier',
      trackingNumber: 'TRK-462A-1',
      eta,
      shipDate,
      externalId,
      lines: [{ materialCode: MAT, shippedQty: qty, batchNumber: 'LOT-462A-1' }]
    }
  });

/** @param {string} asnNumber */
const cancelAsn = (asnNumber) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_cancel',
    entity: 'advanceShipNotice',
    entityId: asnNumber,
    payload: { cancelReason: 'transport' }
  });

/** @param {string} id */
const stored = (id) => /** @type {CallOff} */ (callOffStore.get(id));

/** @param {string} id */
const viewOf = (id) =>
  callOffViews(
    callOffStore.all(),
    asnStore.all(),
    goodsReceiptStore.all(),
    '2026-08-31T00:00:00.000Z'
  ).find((v) => v.callOff.id === id);

/** @returns {number} */
const remainingOnLine = () => {
  const line = /** @type {PurchaseOrder} */ (purchaseOrderStore.get(PO_ID)).lineItems.find(
    (l) => l.id === LINE_ID
  );
  if (!line) throw new Error('fixture line');
  return /** @type {number} */ (umbrellaRemaining(line, callOffStore.all()).remainingQty);
};

describe('AC-1 · a call-off without named deliveries holds 1 delivery', () => {
  it('AC-1: a call-off released without deliveries holds 1 delivery, on its need date', async () => {
    const id = await release({
      lines: [{ poId: PO_ID, poLineId: LINE_ID, quantity: 2000 }],
      needDate: '2027-01-12'
    });
    const view = viewOf(id);
    expect(view?.deliveries).toHaveLength(1);
    expect(view?.deliveries[0]).toMatchObject({
      id: 'd1',
      date: '2027-01-12',
      quantity: 2000
    });
  });
});

describe('AC-2 · 2 deliveries accept 2 ASNs, 1 for each, with no Mismatch', () => {
  it('AC-2: deliveries of 1,000 on 12 January and 1,000 on 14 January accept 2 ASNs', async () => {
    const id = await release({
      lines: [{ poId: PO_ID, poLineId: LINE_ID, quantity: 2000 }],
      needDate: '2027-01-12',
      deliveries: [
        { quantity: 1000, date: '2027-01-12' },
        { quantity: 1000, date: '2027-01-14' }
      ]
    });
    const confirmed = await confirmAsRequested(id);
    expect(confirmed.status, confirmed.reason).toBe('done');
    const c = stored(id);
    expect(c.status).toBe('Confirmed');
    expect(c.confirmation?.approval).toBe('auto');
    expect(c.confirmation?.deliveries).toEqual([
      expect.objectContaining({ quantity: 1000, date: '2027-01-12' }),
      expect.objectContaining({ quantity: 1000, date: '2027-01-14' })
    ]);

    const a1 = await createAsn(id, 'd1', 1000);
    expect(a1.status, a1.reason).toBe('done');
    const s1 = await submitAsn(/** @type {string} */ (a1.entityId), '2027-01-12', 1000, 'SJ-1');
    expect(s1.status, s1.reason).toBe('done');

    const a2 = await createAsn(id, 'd2', 1000);
    expect(a2.status, a2.reason).toBe('done');
    const s2 = await submitAsn(/** @type {string} */ (a2.entityId), '2027-01-14', 1000, 'SJ-2');
    expect(s2.status, s2.reason).toBe('done');

    const asn1 = /** @type {ASN} */ (asnStore.get(/** @type {string} */ (a1.entityId)));
    const asn2 = /** @type {ASN} */ (asnStore.get(/** @type {string} */ (a2.entityId)));
    expect(asn1.deliveryId).toBe('d1');
    expect(asn2.deliveryId).toBe('d2');
    expect(callOffWarnings(stored(id), asnStore.all(), asn1)).toEqual([]);
    expect(callOffWarnings(stored(id), asnStore.all(), asn2)).toEqual([]);
  });
});

describe('AC-4 · cancelling an ASN opens only its own delivery again', () => {
  it('AC-4: cancel the first of 2 ASNs: only the first delivery asks for an ASN again', async () => {
    const id = await release({
      lines: [{ poId: PO_ID, poLineId: LINE_ID, quantity: 2000 }],
      needDate: '2027-01-12',
      deliveries: [
        { quantity: 1000, date: '2027-01-12' },
        { quantity: 1000, date: '2027-01-14' }
      ]
    });
    expect((await confirmAsRequested(id)).status).toBe('done');
    const a1 = /** @type {string} */ ((await createAsn(id, 'd1', 1000)).entityId);
    expect((await submitAsn(a1, '2027-01-12', 1000, 'SJ-1')).status).toBe('done');
    const a2 = /** @type {string} */ ((await createAsn(id, 'd2', 1000)).entityId);
    expect((await submitAsn(a2, '2027-01-14', 1000, 'SJ-2')).status).toBe('done');

    expect(viewOf(id)?.deliveries.map((d) => d.state)).toEqual(['shipped', 'shipped']);
    const cancelled = await cancelAsn(a1);
    expect(cancelled.status, cancelled.reason).toBe('done');
    expect(viewOf(id)?.deliveries.map((d) => d.state)).toEqual(['awaitingAsn', 'shipped']);
    expect(/** @type {ASN} */ (asnStore.get(a2)).status).toBe('Submitted');

    // The first delivery accepts a new ASN while the second keeps its own.
    const again = await createAsn(id, 'd1', 1000);
    expect(again.status, again.reason).toBe('done');
  });
});

describe('AC-5 · a short shipment leaves the rest open for the planner to decide', () => {
  /** @returns {Promise<{ id: string; a1: string }>} */
  const releasedAndShippedShort = async () => {
    const id = await release({
      lines: [{ poId: PO_ID, poLineId: LINE_ID, quantity: 10000 }],
      needDate: '2027-01-12'
    });
    expect((await confirmAsRequested(id)).status).toBe('done');
    const a1 = await createAsn(id, 'd1', 9000);
    expect(a1.status, a1.reason).toBe('done');
    const s1 = await submitAsn(/** @type {string} */ (a1.entityId), '2027-01-12', 9000, 'SJ-SHORT');
    expect(s1.status, s1.reason).toBe('done');
    return { id, a1: /** @type {string} */ (a1.entityId) };
  };

  it('AC-5: 9,000 of 10,000 shipped leaves 1,000 open, and "Close the rest" gives 1,000 back to the PO line', async () => {
    const { id } = await releasedAndShippedShort();
    const before = viewOf(id);
    expect(before?.deliveries[0]).toMatchObject({
      state: 'shortfall',
      quantity: 10000,
      shippedQty: 9000,
      remainingQty: 1000
    });
    const poBefore = remainingOnLine();

    const closed = await svc.dispatch(buyer, {
      transitionId: 't_calloff_shortfall_decision',
      entity: 'callOff',
      entityId: id,
      payload: { deliveryId: 'd1', decision: 'close' }
    });
    expect(closed.status, closed.reason).toBe('done');
    expect(stored(id).quantity).toBe(9000);
    expect(stored(id).lines?.[0].quantity).toBe(9000);
    expect(remainingOnLine()).toBe(poBefore + 1000);
  });

  it('AC-5: "Wait for the rest" keeps the 1,000 open for a new ASN', async () => {
    const { id } = await releasedAndShippedShort();
    const poBefore = remainingOnLine();

    const waited = await svc.dispatch(buyer, {
      transitionId: 't_calloff_shortfall_decision',
      entity: 'callOff',
      entityId: id,
      payload: { deliveryId: 'd1', decision: 'wait' }
    });
    expect(waited.status, waited.reason).toBe('done');
    expect(stored(id).quantity).toBe(10000);
    expect(remainingOnLine()).toBe(poBefore);
    expect(viewOf(id)?.deliveries[0]).toMatchObject({
      state: 'waitingRest',
      remainingQty: 1000
    });

    // The rest is open for a new ASN.
    const rest = await createAsn(id, 'd1', 1000);
    expect(rest.status, rest.reason).toBe('done');
  });
});

describe('AC-7 · a call-off with 1 delivery works with the same steps as before', () => {
  it('AC-7: release, confirm, mark as shipped and submit take the same steps', async () => {
    const id = await release({
      lines: [{ poId: PO_ID, poLineId: LINE_ID, quantity: 2000 }],
      needDate: '2026-09-10'
    });
    expect((await confirmAsRequested(id)).status).toBe('done');
    const shipped = await svc.dispatch(sup007, {
      transitionId: 't_calloff_dispatch',
      entity: 'callOff',
      entityId: id,
      payload: { shippedDate: '2026-09-01', expectedArrival: '2026-09-10', quantity: 2000 }
    });
    expect(shipped.status, shipped.reason).toBe('done');
    const draft = await svc.dispatch(sup007, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: markShippedDraft({
        callOff: stored(id),
        shippedDate: '2026-09-01',
        expectedArrival: '2026-09-10',
        quantity: 2000
      })
    });
    expect(draft.status, draft.reason).toBe('done');
    const submitted = await submitAsn(
      /** @type {string} */ (draft.entityId),
      '2026-09-10',
      2000,
      'SJ-462A-7',
      '2026-09-01'
    );
    expect(submitted.status, submitted.reason).toBe('done');
    expect(asnStore.all().filter((a) => a.callOffId === id)).toHaveLength(1);
  });
});
