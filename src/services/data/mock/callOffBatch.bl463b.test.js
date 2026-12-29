// ────────────────────────────────────────────────────────────────────────────
// BL-463b (task 12B) — batch data between the confirmation and the ASN,
// through the REAL MockCommandService and the real stores: AC-2 to AC-6, AC-8,
// and the rest after a short shipment / a cancelled ASN.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { callOffStore } from './stores/callOffStore';
import { asnStore } from './stores/asnStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { goodsReceiptStore } from './stores/goodsReceiptStore';
import { inventoryDeclarationStore } from './stores/inventoryDeclarationStore';
import { reasonCodeStore } from '../../transitions/reasonCodes';
/** @import { ASN, CallOff, QueryScope } from '../types' */
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { callOffViews, deliveryBatchesByLine } from '../../transitions/callOffRules';
import { cfotAggregate } from '../performanceRules';
import { NO_PERSON } from '@context/noPerson';

const svc = new MockCommandService();
const reads = new MockProcurementService();

const NOW = '2026-08-31T12:00:00.000Z';
const PO = 'PO-2025-00107';
const MAT = 'PK-PETB-8801';
const PO_ID = 'po-007';
const LINE_ID = 'li-007a';

/**
 * @param {string} supplierId
 * @returns {QueryScope}
 */
const supplier = (supplierId) => ({
  personaType: 'supplier',
  supplierId,
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
});
const sup007 = supplier('sup-007');
const sup003 = supplier('sup-003');
/** @type {QueryScope} */
const buyer = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: PERSONA_SYSTEM_ROLES.buyer,
  actor: NO_PERSON
};

beforeEach(() => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
  goodsReceiptStore.reset();
  inventoryDeclarationStore.reset();
  reasonCodeStore.reset();
});

/**
 * @param {Record<string, unknown>} [payload]
 * @returns {Promise<string>}
 */
const release = async (payload = {}) => {
  const res = await svc.dispatch(buyer, {
    transitionId: 't_calloff_release',
    entity: 'callOff',
    payload: {
      poId: PO_ID,
      poLineId: LINE_ID,
      quantity: 2000,
      needDate: '2026-09-10',
      type: 'forecast',
      ...payload
    }
  });
  expect(res.status, res.reason).toBe('done');
  return /** @type {string} */ (res.entityId);
};

/** @param {string} id */
const confirm = async (id) => {
  const res = await svc.dispatch(sup007, {
    transitionId: 't_calloff_confirm',
    entity: 'callOff',
    entityId: id,
    payload: {}
  });
  expect(res.status, res.reason).toBe('done');
};

/**
 * @param {string} id
 * @param {Record<string, unknown>} payload
 * @param {QueryScope} [scope]
 */
const act = (id, payload, scope = sup007) =>
  svc.dispatch(scope, {
    transitionId: 't_calloff_batch',
    entity: 'callOff',
    entityId: id,
    payload
  });

/**
 * One batch on the single line of a fresh call-off.
 * @param {Record<string, unknown>} [over]
 */
const batch = (over = {}) => ({
  poId: PO_ID,
  poLineId: LINE_ID,
  materialCode: MAT,
  batchNumber: 'LOT-1',
  manufacturingDate: '2026-08-20',
  quantity: 2000,
  ...over
});

/** @param {string} id */
const viewOf = (id) =>
  callOffViews(callOffStore.all(), asnStore.all(), goodsReceiptStore.all(), NOW).find(
    (v) => v.callOff.id === id
  );

/** @param {string} id */
const stored = (id) => /** @type {CallOff} */ (callOffStore.get(id));

/**
 * @param {string} callOffId
 * @param {string} deliveryId
 * @param {number} qty
 */
const createAsn = (callOffId, deliveryId, qty) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_create',
    entity: 'advanceShipNotice',
    payload: {
      poReference: PO,
      callOffId,
      deliveryId,
      lines: [{ materialCode: MAT, shippedQty: qty }]
    }
  });

/**
 * @param {string} asnNumber
 * @param {number} qty
 * @param {number} n
 * @param {Record<string, unknown>[]} [lines]  BL-462b — the lines submitted (default: LOT-1).
 */
const submitAsn = (asnNumber, qty, n, lines) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_submit',
    entity: 'advanceShipNotice',
    entityId: asnNumber,
    payload: {
      carrier: 'Sample Courier',
      trackingNumber: `TRK-463B-${n}`,
      eta: '2026-09-10',
      shipDate: '2026-08-31',
      externalId: `SJ-463B-${n}`,
      lines: lines ?? [{ materialCode: MAT, shippedQty: qty, batchNumber: 'LOT-1' }]
    }
  });

describe('BL-463b — batch data before the ASN', () => {
  it('AC-2: Create ASN and Mark as shipped for a delivery without batch data are refused, asking for batch data first', async () => {
    const id = await release();
    await confirm(id);
    const dispatch = await svc.dispatch(sup007, {
      transitionId: 't_calloff_dispatch',
      entity: 'callOff',
      entityId: id,
      payload: {
        shippedDate: '2026-08-31',
        expectedArrival: '2026-09-10',
        quantity: 2000,
        deliveryId: 'd1'
      }
    });
    expect(dispatch.status).toBe('failed');
    expect(dispatch.reason).toMatch(/BATCH_DATA_REQUIRED/);
    expect(dispatch.reason).toMatch(/add batch data first/i);

    const asn = await createAsn(id, 'd1', 2000);
    expect(asn.status).toBe('failed');
    expect(asn.reason).toMatch(/BATCH_DATA_REQUIRED/);
    expect(asn.reason).toMatch(/add batch data first/i);
    // One rule answers both: the refusal detail is the same text.
    /** @param {string | undefined} reason */
    const detail = (reason) => /BATCH_DATA_REQUIRED:.*$/.exec(reason ?? '')?.[0];
    expect(detail(dispatch.reason)).toBeTruthy();
    expect(detail(asn.reason)).toBe(detail(dispatch.reason));
    expect(asnStore.all().filter((a) => a.callOffId === id)).toHaveLength(0);
    expect(stored(id).dispatches).toHaveLength(0);
  });

  it('a dispatch notice that names an existing ASN skips the batch refusal', async () => {
    const base = /** @type {ASN} */ (asnStore.all().find((a) => a.supplierId === 'sup-007'));
    asnStore.add({
      ...base,
      asnNumber: 'ASN-TEST-B463B',
      status: 'Draft',
      callOffId: 'co-0006',
      deliveryId: 'd1',
      poReference: PO,
      supplierId: 'sup-007',
      lineItems: [
        {
          materialCode: MAT,
          description: base.lineItems[0]?.description ?? '',
          orderedQty: 10000,
          shippedQty: 10000,
          lotNumber: 'LOT-6',
          uom: 'PCS'
        }
      ]
    });
    const res = await svc.dispatch(sup007, {
      transitionId: 't_calloff_dispatch',
      entity: 'callOff',
      entityId: 'co-0006',
      payload: {
        shippedDate: '2026-08-31',
        expectedArrival: '2026-09-03',
        quantity: 10000,
        deliveryId: 'd1',
        asnNumber: 'ASN-TEST-B463B'
      }
    });
    expect(res.status, res.reason).toBe('done');
  });

  it('AC-3: batch data without a batch number or without a manufacturing date is refused, and the text names the line', async () => {
    const id = await release();
    await confirm(id);
    const noNumber = await act(id, {
      deliveryId: 'd1',
      batches: [batch({ batchNumber: '   ' })]
    });
    expect(noNumber.status).toBe('failed');
    expect(noNumber.reason).toMatch(/BATCH_NUMBER_REQUIRED: line 1 \(PK-PETB-8801\)/);

    const noMfg = await act(id, {
      deliveryId: 'd1',
      batches: [batch({ manufacturingDate: '' })]
    });
    expect(noMfg.status).toBe('failed');
    expect(noMfg.reason).toMatch(/BATCH_MFG_REQUIRED: line 1 \(PK-PETB-8801\)/);
    expect(stored(id).batches ?? []).toHaveLength(0);
  });

  it('AC-4: a manufacturing date after the hub today is refused; a shelf-life material without an expiry date is refused', async () => {
    const id = await release();
    await confirm(id);
    const future = await act(id, {
      deliveryId: 'd1',
      batches: [batch({ manufacturingDate: '2026-09-01' })]
    });
    expect(future.status).toBe('failed');
    expect(future.reason).toMatch(/BATCH_MFG_FUTURE: line 1 \(PK-PETB-8801\)/);
    // The hub's today (31 Aug 2026) itself is allowed.
    const today = await act(id, {
      deliveryId: 'd1',
      batches: [batch({ manufacturingDate: '2026-08-31' })]
    });
    expect(today.status, today.reason).toBe('done');

    // FR-WARD-4410 (CO-2026-0020, sup-003) is a raw material: expiry required.
    const line = { poId: 'po-028', poLineId: 'li-028a', materialCode: 'FR-WARD-4410' };
    const noExpiry = await act(
      'co-0020',
      {
        deliveryId: 'd1',
        batches: [
          {
            ...line,
            batchNumber: 'F-1',
            manufacturingDate: '2026-08-20',
            quantity: 100
          }
        ]
      },
      sup003
    );
    expect(noExpiry.status).toBe('failed');
    expect(noExpiry.reason).toMatch(/BATCH_EXPIRY_REQUIRED: line 1 \(FR-WARD-4410\)/);
    const withExpiry = await act(
      'co-0020',
      {
        deliveryId: 'd1',
        batches: [
          {
            ...line,
            batchNumber: 'F-1',
            manufacturingDate: '2026-08-20',
            expiryDate: '2027-08-20',
            quantity: 100
          }
        ]
      },
      sup003
    );
    expect(withExpiry.status, withExpiry.reason).toBe('done');
  });

  it('AC-5: 1,200 and 800 make 2,000 ready to ship; 1,200 and 700 save 1,900 with 100 missing; 1,200 and 900 are refused', async () => {
    const id = await release();
    await confirm(id);
    const over = await act(id, {
      deliveryId: 'd1',
      batches: [
        batch({ batchNumber: 'B-A', quantity: 1200, manufacturingDate: '2026-08-10' }),
        batch({ batchNumber: 'B-B', quantity: 900, manufacturingDate: '2026-08-10' })
      ]
    });
    expect(over.status).toBe('failed');
    expect(over.reason).toMatch(/BATCH_OVER_LINE: line 1 \(PK-PETB-8801\) of delivery 1/);
    expect(stored(id).batches ?? []).toHaveLength(0);

    const short = await act(id, {
      deliveryId: 'd1',
      batches: [
        batch({ batchNumber: 'B-A', quantity: 1200, manufacturingDate: '2026-08-10' }),
        batch({ batchNumber: 'B-B', quantity: 700, manufacturingDate: '2026-08-10' })
      ]
    });
    expect(short.status, short.reason).toBe('done');
    expect(viewOf(id)?.deliveries[0]).toMatchObject({
      state: 'readyToShip',
      batchQty: 1900,
      batchMissing: 100
    });
    expect(deliveryBatchesByLine(stored(id), 'd1')).toEqual([
      expect.objectContaining({
        key: 'po-007|li-007a',
        batches: [
          expect.objectContaining({ batchNumber: 'B-A', quantity: 1200 }),
          expect.objectContaining({ batchNumber: 'B-B', quantity: 700 })
        ]
      })
    ]);

    const full = await act(id, {
      deliveryId: 'd1',
      batches: [
        batch({ batchNumber: 'B-A', quantity: 1200, manufacturingDate: '2026-08-10' }),
        batch({ batchNumber: 'B-B', quantity: 800, manufacturingDate: '2026-08-10' })
      ]
    });
    expect(full.status, full.reason).toBe('done');
    expect(viewOf(id)?.deliveries[0]).toMatchObject({
      state: 'readyToShip',
      batchQty: 2000,
      batchMissing: 0
    });
  });

  it('AC-6: a call-off that still waits for the planner approval does not accept batch data', async () => {
    const before = callOffStore.get('co-0004');
    expect(before?.confirmation?.approval).toBe('awaiting');
    const res = await act('co-0004', {
      deliveryId: 'd1',
      batches: [batch({ quantity: 15000 })]
    });
    expect(res.status).toBe('failed');
    expect(res.reason).toMatch(/CALL_OFF_NOT_CONFIRMED/);
    expect(res.reason).toMatch(/awaiting approval/);
    expect(stored('co-0004').batches ?? []).toHaveLength(0);
  });

  it('AC-8: CFOT does not change when batch data is added late', async () => {
    const id = await release({ needDate: '2026-08-31' });
    await confirm(id);
    const before = cfotAggregate(callOffStore.all(), purchaseOrderStore.all(), '30d', NOW);
    const rowBefore = before.rows.find((r) => r.id === id);
    expect(rowBefore).toMatchObject({ pct: 100 });

    const saved = await act(id, { deliveryId: 'd1', batches: [batch()] });
    expect(saved.status, saved.reason).toBe('done');
    const after = cfotAggregate(callOffStore.all(), purchaseOrderStore.all(), '30d', NOW);
    expect(after).toEqual(before);
    expect(after.rows.find((r) => r.id === id)).toEqual(rowBefore);
  });

  it('a typed batch is marked not in declared stock; a batch from declared stock is marked declared', async () => {
    inventoryDeclarationStore.add({
      id: 'inv-9901',
      supplierId: 'sup-007',
      materialCode: MAT,
      declaredAt: '2026-08-20T02:00:00.000Z',
      totalQty: 3000,
      uom: 'PCS',
      batches: [
        {
          batchNumber: 'PET-A',
          qty: 3000,
          uom: 'PCS',
          manufacturingDate: '2026-08-01',
          expiryDate: '2028-01-31'
        }
      ],
      provenance: { source: 'SUPPLIER', liveness: 'SIMULATED', planState: 'committed' }
    });
    const id = await release();
    await confirm(id);
    const declared = await act(id, {
      deliveryId: 'd1',
      batches: [batch({ batchNumber: 'PET-A', quantity: 1000 })]
    });
    expect(declared.status, declared.reason).toBe('done');
    expect(stored(id).batches?.map((b) => b.source)).toEqual(['declared']);

    const typed = await act(id, {
      deliveryId: 'd1',
      batches: [batch({ batchNumber: 'TYPED-1', quantity: 1000 })]
    });
    expect(typed.status, typed.reason).toBe('done');
    expect(stored(id).batches?.map((b) => b.batchNumber)).toEqual(['TYPED-1']);
    expect(stored(id).batches?.map((b) => b.source)).toEqual(['typed']);
  });

  it("a supplier never sees another supplier's batch data", async () => {
    const id = await release();
    await confirm(id);
    expect((await act(id, { deliveryId: 'd1', batches: [batch()] })).status).toBe('done');
    const mine = await reads.getCallOffs(sup007);
    expect(mine.items.find((c) => c.id === id)?.batches?.[0]).toMatchObject({
      batchNumber: 'LOT-1'
    });
    const other = await reads.getCallOffs(supplier('sup-002'));
    expect(other.items.some((c) => c.id === id)).toBe(false);
    expect(other.items.some((c) => (c.batches ?? []).some((b) => b.batchNumber === 'LOT-1'))).toBe(
      false
    );
  });
});

describe('BL-463b — the rest after a short shipment, and a cancelled ASN', () => {
  it('the rest needs its own batch data before the next ASN; batches that left do not count', async () => {
    const id = await release();
    await confirm(id);
    expect(
      (
        await act(id, {
          deliveryId: 'd1',
          batches: [
            batch({ batchNumber: 'B-A', quantity: 1200, manufacturingDate: '2026-08-10' }),
            batch({ batchNumber: 'B-B', quantity: 700, manufacturingDate: '2026-08-10' })
          ]
        })
      ).status
    ).toBe('done');
    const created = await createAsn(id, 'd1', 1900);
    expect(created.status, created.reason).toBe('done');
    const asnNumber = /** @type {string} */ (created.entityId);
    // BL-462b — the ASN names the batches of the delivery's batch data (B-A, B-B).
    const submitted = await submitAsn(asnNumber, 1900, 1, [
      { materialCode: MAT, shippedQty: 1200, batchNumber: 'B-A' },
      { materialCode: MAT, shippedQty: 700, batchNumber: 'B-B' }
    ]);
    expect(submitted.status, submitted.reason).toBe('done');
    expect(viewOf(id)?.deliveries[0]).toMatchObject({
      state: 'shortfall',
      shippedQty: 1900,
      remainingQty: 100
    });

    // While PTI has not chosen, the rest takes no batch data.
    const pending = await act(id, {
      deliveryId: 'd1',
      batches: [batch({ batchNumber: 'B-C', quantity: 100, manufacturingDate: '2026-08-25' })]
    });
    expect(pending.status).toBe('failed');
    expect(pending.reason).toMatch(/SHORTFALL_DECISION_PENDING/);

    const waiting = await svc.dispatch(buyer, {
      transitionId: 't_calloff_shortfall_decision',
      entity: 'callOff',
      entityId: id,
      payload: { deliveryId: 'd1', decision: 'wait' }
    });
    expect(waiting.status, waiting.reason).toBe('done');
    expect(viewOf(id)?.deliveries[0].state).toBe('waitingRest');

    const noBatch = await createAsn(id, 'd1', 100);
    expect(noBatch.status).toBe('failed');
    expect(noBatch.reason).toMatch(/BATCH_DATA_REQUIRED/);

    const rest = await act(id, {
      deliveryId: 'd1',
      batches: [batch({ batchNumber: 'B-C', quantity: 100, manufacturingDate: '2026-08-25' })]
    });
    expect(rest.status, rest.reason).toBe('done');
    expect(deliveryBatchesByLine(stored(id), 'd1')?.[0].batches.map((b) => b.batchNumber)).toEqual([
      'B-C'
    ]);
    expect(viewOf(id)?.deliveries[0]).toMatchObject({
      state: 'readyToShip',
      batchQty: 100,
      remainingQty: 100
    });
    const again = await createAsn(id, 'd1', 100);
    expect(again.status, again.reason).toBe('done');
  });

  it('the batch data can be changed until the ASN is submitted, and a cancelled ASN puts it back in use', async () => {
    const id = await release({ quantity: 1000 });
    await confirm(id);
    expect(
      (
        await act(id, {
          deliveryId: 'd1',
          batches: [batch({ batchNumber: 'B-A', quantity: 1000, manufacturingDate: '2026-08-10' })]
        })
      ).status
    ).toBe('done');
    const draft = await createAsn(id, 'd1', 1000);
    expect(draft.status, draft.reason).toBe('done');
    // While the ASN is a draft the batch data can still be changed.
    const edited = await act(id, {
      deliveryId: 'd1',
      batches: [
        batch({ batchNumber: 'B-A', quantity: 600, manufacturingDate: '2026-08-10' }),
        batch({ batchNumber: 'B-B', quantity: 400, manufacturingDate: '2026-08-11' })
      ]
    });
    expect(edited.status, edited.reason).toBe('done');
    const asnNumber = /** @type {string} */ (draft.entityId);
    // BL-462b — the draft submits the edited batch data (B-A 600, B-B 400).
    const submitted = await submitAsn(asnNumber, 1000, 2, [
      { materialCode: MAT, shippedQty: 600, batchNumber: 'B-A' },
      { materialCode: MAT, shippedQty: 400, batchNumber: 'B-B' }
    ]);
    expect(submitted.status, submitted.reason).toBe('done');
    expect(viewOf(id)?.deliveries[0].state).toBe('shipped');
    const locked = await act(id, {
      deliveryId: 'd1',
      batches: [batch({ batchNumber: 'B-A', quantity: 1000, manufacturingDate: '2026-08-10' })]
    });
    expect(locked.status).toBe('failed');
    expect(locked.reason).toMatch(/BATCH_LOCKED/);

    const cancelled = await svc.dispatch(sup007, {
      transitionId: 't_asn_cancel',
      entity: 'advanceShipNotice',
      entityId: asnNumber,
      payload: { cancelReason: 'transport' }
    });
    expect(cancelled.status, cancelled.reason).toBe('done');
    expect(viewOf(id)?.deliveries[0]).toMatchObject({
      state: 'readyToShip',
      batchQty: 1000
    });
    const reuse = await createAsn(id, 'd1', 1000);
    expect(reuse.status, reuse.reason).toBe('done');
  });
});

describe('BL-463b — what left, what stayed behind, and what no longer fits', () => {
  /**
   * A confirmed delivery of 1,000, batched in full, of which 900 left.
   * @returns {Promise<{ id: string; asnNumber: string }>}
   */
  const shippedShort = async () => {
    const id = await release({ quantity: 1000 });
    await confirm(id);
    const saved = await act(id, { deliveryId: 'd1', batches: [batch({ quantity: 1000 })] });
    expect(saved.status, saved.reason).toBe('done');
    const created = await createAsn(id, 'd1', 900);
    expect(created.status, created.reason).toBe('done');
    const asnNumber = /** @type {string} */ (created.entityId);
    const submitted = await submitAsn(asnNumber, 900, 3);
    expect(submitted.status, submitted.reason).toBe('done');
    return { id, asnNumber };
  };
  /**
   * @param {string} id
   * @param {'wait' | 'close'} decision
   */
  const decide = async (id, decision) => {
    const res = await svc.dispatch(buyer, {
      transitionId: 't_calloff_shortfall_decision',
      entity: 'callOff',
      entityId: id,
      payload: { deliveryId: 'd1', decision }
    });
    expect(res.status, res.reason).toBe('done');
  };

  it('a batch that left in part stays open for the rest, and the rest can take another batch', async () => {
    const { id, asnNumber } = await shippedShort();
    expect(stored(id).batches?.map((b) => [b.quantity, b.asnNumber])).toEqual([
      [900, asnNumber],
      [100, undefined]
    ]);
    await decide(id, 'wait');
    expect(viewOf(id)?.deliveries[0]).toMatchObject({ state: 'readyToShip', batchQty: 100 });
    const other = await act(id, {
      deliveryId: 'd1',
      batches: [batch({ batchNumber: 'LOT-2', quantity: 100 })]
    });
    expect(other.status, other.reason).toBe('done');
    // A draft for the rest: the delivery is not offered for a second mark.
    const draft = await createAsn(id, 'd1', 100);
    expect(draft.status, draft.reason).toBe('done');
    expect(viewOf(id)?.deliveries[0].state).toBe('draft');
  });

  it('cancelling the short ASN joins the parts of the batch again', async () => {
    const { id, asnNumber } = await shippedShort();
    const cancelled = await svc.dispatch(sup007, {
      transitionId: 't_asn_cancel',
      entity: 'advanceShipNotice',
      entityId: asnNumber,
      payload: { cancelReason: 'transport' }
    });
    expect(cancelled.status, cancelled.reason).toBe('done');
    expect(stored(id).batches).toHaveLength(1);
    expect(stored(id).batches?.[0]).toMatchObject({ batchNumber: 'LOT-1', quantity: 1000 });
    expect(stored(id).batches?.[0].asnNumber).toBeUndefined();
  });

  it('"Close the rest" removes the batch data that will not ship', async () => {
    const { id, asnNumber } = await shippedShort();
    await decide(id, 'close');
    expect(stored(id).batches?.map((b) => [b.quantity, b.asnNumber])).toEqual([[900, asnNumber]]);
    expect(viewOf(id)?.deliveries[0].state).toBe('closed');
  });

  it('batch data above a lowered delivery has to be changed before the ASN', async () => {
    const id = await release({ quantity: 1000 });
    await confirm(id);
    await act(id, { deliveryId: 'd1', batches: [batch({ quantity: 1000 })] });
    callOffStore.update(id, (c) => ({
      ...c,
      quantity: 600,
      ...(c.lines ? { lines: c.lines.map((l) => ({ ...l, quantity: 600 })) } : {}),
      ...(c.confirmation
        ? {
            confirmation: {
              ...c.confirmation,
              deliveries: [{ quantity: 600, date: '2026-09-10' }]
            }
          }
        : {})
    }));
    expect(viewOf(id)?.deliveries[0].state).toBe('awaitingBatch');
    expect((await createAsn(id, 'd1', 600)).reason).toMatch(/BATCH_DATA_REQUIRED/);
  });

  it('an expiry date on or before the manufacturing date is refused', async () => {
    const id = await release();
    await confirm(id);
    const res = await act(id, { deliveryId: 'd1', batches: [batch({ expiryDate: '2026-08-20' })] });
    expect(res.status).toBe('failed');
    expect(res.reason).toMatch(/BATCH_EXPIRY_BEFORE_MFG: line 1/);
  });
});
