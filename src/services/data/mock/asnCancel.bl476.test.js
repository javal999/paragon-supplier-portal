// ────────────────────────────────────────────────────────────────────────────
// BL-476 — cancel an ASN with a reason, through the REAL MockCommandService
// against the real stores.
//   · AC-1 — the command layer refuses a cancel with no reason, a code not on
//            the `asnCancel` list, and `other` without a note.
//   · AC-2 — cancelling an In Transit, Delivered or Discrepancy ASN is refused.
//   · AC-3 — mark as shipped, submit, cancel: the call-off is no longer
//            Dispatched and the notice stops counting (still on record).
//   · AC-4 — after the cancellation a new ASN for the full quantity is accepted
//            without an over-shipment reason.
//   · AC-7 — the in-transit quantity behind PTI's Stock page counts the shipment
//            once and returns to its starting figure after the cancellation.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';

import { MockCommandService } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { asnStore } from './stores/asnStore';
import { goodsReceiptStore } from './stores/goodsReceiptStore';
import { callOffStore } from './stores/callOffStore';
import { sdcClock } from '../../sdc/clock';
import { reasonCodeStore } from '../../transitions/reasonCodes';
/** @import { ASN, QueryScope } from '../types' */
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { callOffViews, headsUpsFor } from '../../transitions/callOffRules';
import { incomingTotals } from '../../transitions/inventoryRules';
import { openQtyForLine } from '../../transitions/fulfilmentRules';
import { markShippedDraft } from '../../transitions/shipmentNotice';
import { NO_PERSON } from '@context/noPerson';

const svc = new MockCommandService();
const reads = new MockProcurementService();

/** @type {QueryScope} */
const sup007 = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};
/** @type {QueryScope} */
const buyer = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: PERSONA_SYSTEM_ROLES.buyer,
  actor: NO_PERSON
};

// PO-2026-00127 (po-027) — sup-007, one line PK-PETB-8801, delivered once (BL-475).
const PO = 'PO-2026-00127';
const MAT = 'PK-PETB-8801';
const CALL_OFF = 'co-0006';
const SUBMIT = {
  carrier: 'Sample Courier',
  trackingNumber: 'B 1234 XY',
  eta: '2026-09-20',
  shipDate: '2026-09-18',
  externalId: 'SJ-BL476'
};

beforeEach(() => {
  purchaseOrderStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
  callOffStore.reset();
  reasonCodeStore.reset();
  // BL-475 — an ASN without a call-off needs a PO that is delivered once.
  purchaseOrderStore.update('po-027', (po) => ({ ...po, documentType: 'capex' }));
});

/** @param {Record<string, unknown>} [payload] */
const createAsn = (payload = {}) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_create',
    entity: 'advanceShipNotice',
    payload: {
      poReference: PO,
      lines: [{ materialCode: MAT, shippedQty: 1_000, batchNumber: 'B-1' }],
      ...payload
    }
  });

/** @param {string} entityId @param {Record<string, unknown>} [payload] */
const submitAsn = (entityId, payload = {}) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_submit',
    entity: 'advanceShipNotice',
    entityId,
    payload: { ...SUBMIT, ...payload }
  });

/** @param {string} entityId @param {Record<string, unknown>} [payload] */
const cancelAsn = (entityId, payload = {}) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_cancel',
    entity: 'advanceShipNotice',
    entityId,
    payload
  });

/**
 * Submit the draft "Mark as shipped" opened: the draft carries dates and the
 * call-off's quantity but no batch yet.
 * @param {string} entityId
 */
const submitShippedAsn = (entityId) =>
  submitAsn(entityId, {
    eta: '2026-09-03',
    shipDate: '2026-08-31',
    lines: [{ materialCode: MAT, shippedQty: 10_000, batchNumber: 'LOT-476' }]
  });

/** The call-off view of one call-off at the hub clock. */
const viewOf = (/** @type {string} */ id) =>
  callOffViews(callOffStore.all(), asnStore.all(), goodsReceiptStore.all(), sdcClock.now()).find(
    (v) => v.callOff.id === id
  );

/**
 * "Mark as shipped" as the page drives it: the dispatch notice, then the draft
 * ASN from `markShippedDraft`.
 */
const markAsShipped = async () => {
  const c = /** @type {NonNullable<ReturnType<typeof callOffStore.get>>} */ (
    callOffStore.get(CALL_OFF)
  );
  const shippedDate = '2026-08-31';
  const expectedArrival = c.needDate;
  const quantity = 10_000;
  // BL-463b — batch data first: the mark step and the ASN require it.
  const batched = await svc.dispatch(sup007, {
    transitionId: 't_calloff_batch',
    entity: 'callOff',
    entityId: c.id,
    payload: {
      deliveryId: 'd1',
      batches: [
        {
          poId: c.poId,
          poLineId: c.poLineId,
          batchNumber: 'LOT-476',
          manufacturingDate: '2026-08-01',
          quantity
        }
      ]
    }
  });
  expect(batched.status, batched.reason).toBe('done');
  const notice = await svc.dispatch(sup007, {
    transitionId: 't_calloff_dispatch',
    entity: 'callOff',
    entityId: c.id,
    payload: { shippedDate, expectedArrival, quantity }
  });
  expect(notice.status, notice.reason).toBe('done');
  const draft = await svc.dispatch(sup007, {
    transitionId: 't_asn_create',
    entity: 'advanceShipNotice',
    payload: markShippedDraft({ callOff: c, shippedDate, expectedArrival, quantity })
  });
  expect(draft.status, draft.reason).toBe('done');
  return /** @type {string} */ (draft.entityId);
};

describe('BL-476 · AC-1 — cancelling needs a reason from the asnCancel list', () => {
  it('AC-1 — the command layer refuses no reason, an unknown code and other without a note', async () => {
    const created = await createAsn();
    const id = /** @type {string} */ (created.entityId);

    const missing = await cancelAsn(id);
    expect(missing.status).toBe('failed');
    expect(missing.reason).toMatch(/MISSING_FIELDS/);
    expect(asnStore.get(id)?.status).toBe('Draft');

    const unknown = await cancelAsn(id, { cancelReason: 'not-a-reason' });
    expect(unknown.status).toBe('failed');
    expect(unknown.reason).toMatch(/REASON_UNKNOWN/);

    const otherNoNote = await cancelAsn(id, { cancelReason: 'other', cancelNote: '   ' });
    expect(otherNoNote.status).toBe('failed');
    expect(otherNoNote.reason).toMatch(/NOTE_REQUIRED/);
    expect(asnStore.get(id)?.status).toBe('Draft');

    const ok = await cancelAsn(id, { cancelReason: 'transport' });
    expect(ok.status, ok.reason).toBe('done');
    const stored = /** @type {ASN} */ (asnStore.get(id));
    expect(stored.status).toBe('Cancelled');
    expect(stored.cancelReason).toBe('transport');
    expect(stored.cancelledAt).toBe(sdcClock.now());
  });

  it('AC-1 — other with a note is accepted and the note is kept', async () => {
    const created = await createAsn();
    const id = /** @type {string} */ (created.entityId);
    const ok = await cancelAsn(id, {
      cancelReason: 'other',
      cancelNote: 'Truck broke down before loading'
    });
    expect(ok.status, ok.reason).toBe('done');
    const stored = /** @type {ASN} */ (asnStore.get(id));
    expect(stored.status).toBe('Cancelled');
    expect(stored.cancelReason).toBe('other');
    expect(stored.cancelNote).toBe('Truck broke down before loading');
  });
});

describe('BL-476 · AC-2 — no cancel once the ASN is in transit', () => {
  it('AC-2 — cancelling an In Transit, Delivered or Discrepancy ASN is refused', async () => {
    for (const status of /** @type {const} */ (['In Transit', 'Delivered', 'Discrepancy'])) {
      asnStore.reset(); // one active ASN per one-delivery PO (BL-475)
      const created = await createAsn();
      const id = /** @type {string} */ (created.entityId);
      asnStore.update(id, (a) => ({ ...a, status }));
      const res = await cancelAsn(id, { cancelReason: 'transport' });
      expect(res.status, status).toBe('failed');
      expect(res.reason).toMatch(/ILLEGAL_TRANSITION/);
      expect(asnStore.get(id)?.status).toBe(status);
    }
  });
});

describe('BL-476 · AC-3 — mark as shipped, submit, cancel frees the call-off', () => {
  it('AC-3 — the call-off is no longer Dispatched and the notice stops counting, still on record', async () => {
    const id = await markAsShipped();
    const submitted = await submitShippedAsn(id);
    expect(submitted.status, submitted.reason).toBe('done');

    // The notice "Mark as shipped" stored names the draft ASN it opened.
    const afterMark = /** @type {NonNullable<ReturnType<typeof callOffStore.get>>} */ (
      callOffStore.get(CALL_OFF)
    );
    expect(afterMark.dispatches).toHaveLength(1);
    expect(afterMark.dispatches[0].asnNumber).toBe(id);
    expect(viewOf(CALL_OFF)?.delivery).toBe('dispatched');

    const cancelled = await cancelAsn(id, { cancelReason: 'transport' });
    expect(cancelled.status, cancelled.reason).toBe('done');

    const view = viewOf(CALL_OFF);
    expect(view?.delivery).not.toBe('dispatched');
    expect(view?.delivery).toBe('notDue');
    expect(view?.headsUps).toEqual([]);
    // The notice stays in the record — it stops counting, it is not deleted.
    const after = /** @type {NonNullable<ReturnType<typeof callOffStore.get>>} */ (
      callOffStore.get(CALL_OFF)
    );
    expect(after.dispatches).toHaveLength(1);
    expect(headsUpsFor(after, asnStore.all())).toEqual([]);
  });
});

describe('BL-476 · AC-4 — the quantity is open again after a cancellation', () => {
  it('AC-4 — a new ASN for the full quantity is accepted without an over-shipment reason', async () => {
    const po = /** @type {import('../types').PurchaseOrder} */ (purchaseOrderStore.get('po-027'));
    const line = /** @type {import('../types').POLineItem} */ (
      po.lineItems.find((li) => li.materialCode === MAT)
    );
    const open = openQtyForLine(po, line, asnStore.all());
    expect(open).toBeGreaterThan(0);

    const first = await createAsn({
      lines: [{ materialCode: MAT, shippedQty: open, batchNumber: 'B-1' }]
    });
    expect(first.status, first.reason).toBe('done');
    const firstId = /** @type {string} */ (first.entityId);
    expect((await submitAsn(firstId)).status).toBe('done');
    expect((await cancelAsn(firstId, { cancelReason: 'quantity' })).status).toBe('done');
    expect(openQtyForLine(po, line, asnStore.all())).toBe(open);

    const second = await createAsn({
      lines: [{ materialCode: MAT, shippedQty: open, batchNumber: 'B-2' }]
    });
    expect(second.status, second.reason).toBe('done');
    const asn = /** @type {ASN} */ (asnStore.get(/** @type {string} */ (second.entityId)));
    expect(asn.overShipReason).toBeUndefined();
    expect(asn.lineItems[0].shippedQty).toBe(open);
  });
});

describe('BL-476 · AC-7 — one shipment counts once in the in-transit quantity', () => {
  /** The in-transit total PTI's Stock page reads for sup-007 · PK-PETB-8801. */
  const inTransitNow = async () => {
    const page = await reads.getInventory(buyer, { supplierId: 'sup-007', materialCode: MAT });
    const row = /** @type {import('../types').InventoryPosition} */ (page.items[0]);
    return incomingTotals(row.incoming).inTransit;
  };

  it('AC-7 — rises by 10,000, not 20,000, and returns to the starting figure after the cancellation', async () => {
    const start = await inTransitNow();
    const id = await markAsShipped();
    expect((await submitShippedAsn(id)).status).toBe('done');
    expect(await inTransitNow()).toBe(start + 10_000);

    expect((await cancelAsn(id, { cancelReason: 'date' })).status).toBe('done');
    expect(await inTransitNow()).toBe(start);
  });
});
