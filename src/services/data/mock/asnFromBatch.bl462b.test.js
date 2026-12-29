// ────────────────────────────────────────────────────────────────────────────
// BL-462b (CLO-4 BR-04, task 13B) — the ASN filled from the call-off's batch
// data, through the REAL MockCommandService and the real stores:
//   AC-2  a changed batch needs a reason (create and submit);
//   AC-3  the old batch (from the stored batch data), the new batch and the
//         reason are recorded and readable by PTI and that supplier only;
//   AC-4  after a cancel the new ASN is filled with the same batch data;
//   AC-5  a filled batch with too little shelf life still asks for the exception;
//   AC-6  a one-delivery PO without a call-off works as before, no mfg date;
//   AC-7  the manufacturing date is stored on the submitted ASN; an ASN from
//         before this task shows none and no error;
//   plus the 2-batch delivery end to end (form lines, submit, shipped qty,
//   call-off batch data, goods receipt comparison, cancel), and the draft whose
//   batch data moved underneath it.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { callOffStore } from './stores/callOffStore';
import { asnStore } from './stores/asnStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { goodsReceiptStore } from './stores/goodsReceiptStore';
import { inventoryDeclarationStore } from './stores/inventoryDeclarationStore';
import { materialOverlayStore } from './stores/materialOverlayStore';
import { reasonCodeStore } from '../../transitions/reasonCodes';
/** @import { ASN, CallOff, QueryScope } from '../types' */
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { deliveryBatchesByLine, deliveryShippedQty } from '../../transitions/callOffRules';
import { openBatches } from '../../transitions/callOffBatches';
import { markShippedDraft } from '../../transitions/shipmentNotice';
import { compareReceipt } from '../../transitions/fulfilmentRules';
import {
  batchLineEntry,
  openLinesFor,
  readLines,
  typedBatchPatch
} from '@pages-v2/shipments/asnLines';
import { advanceShipNoticeFlow } from '../../transitions/flows/advanceShipNotice.flow';
import { NO_PERSON } from '@context/noPerson';

const svc = new MockCommandService();
const reads = new MockProcurementService();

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
/** @type {QueryScope} */
const buyer = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: PERSONA_SYSTEM_ROLES.buyer,
  actor: NO_PERSON
};

const SUBMIT = {
  carrier: 'Sample Courier',
  trackingNumber: 'TRK-13B',
  eta: '2026-09-10',
  shipDate: '2026-08-31',
  externalId: 'SJ-13B'
};

beforeEach(() => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
  goodsReceiptStore.reset();
  inventoryDeclarationStore.reset();
  materialOverlayStore.reset();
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
 * @param {Record<string, unknown>[]} batches
 * @param {QueryScope} [scope]
 */
const saveBatch = (id, batches, scope = sup007) =>
  svc.dispatch(scope, {
    transitionId: 't_calloff_batch',
    entity: 'callOff',
    entityId: id,
    payload: { deliveryId: 'd1', batches }
  });

/**
 * @param {Record<string, unknown>} [over]
 */
const batch = (over = {}) => ({
  poId: PO_ID,
  poLineId: LINE_ID,
  materialCode: MAT,
  batchNumber: 'B-1',
  manufacturingDate: '2026-08-10',
  quantity: 1200,
  ...over
});

/** The batch data of a fresh 2,000 call-off: B-1 1,200 and B-2 800. */
const twoBatches = () => [
  batch({ batchNumber: 'B-1', quantity: 1200, manufacturingDate: '2026-08-10' }),
  batch({ batchNumber: 'B-2', quantity: 800, manufacturingDate: '2026-08-11' })
];

/** @param {string} id */
const storedCallOff = (id) => /** @type {CallOff} */ (callOffStore.get(id));
/** @param {string} id */
const storedAsn = (id) => /** @type {ASN} */ (asnStore.get(id));

/**
 * One batch as the filled ASN form holds it (the form's `LineEntry` shape).
 * @param {{ batchNumber: string; quantity: number; manufacturingDate?: string; expiryDate?: string; source: 'declared' | 'typed' }} b
 */
const formEntry = (b) => ({
  qty: String(b.quantity),
  batch: b.batchNumber,
  manufacturingDate: b.manufacturingDate ?? '',
  expiry: b.expiryDate ?? '',
  batchSource: b.source,
  changeReason: ''
});

/**
 * The ASN lines a filled form sends for a delivery's open batches.
 * @param {CallOff} callOff
 */
const filledLines = (callOff) =>
  (deliveryBatchesByLine(callOff, 'd1') ?? [])
    .flatMap((p) => p.batches)
    .map((b) => {
      const entry = formEntry(b);
      return {
        materialCode: b.materialCode,
        shippedQty: Number(entry.qty),
        batchNumber: entry.batch,
        manufacturingDate: entry.manufacturingDate,
        ...(entry.expiry ? { expiryDate: entry.expiry } : {}),
        batchSource: entry.batchSource
      };
    });

/**
 * @param {string} callOffId
 * @param {Record<string, unknown>[]} lines
 * @param {Record<string, unknown>} [extra]
 */
const createAsn = (callOffId, lines, extra = {}) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_create',
    entity: 'advanceShipNotice',
    payload: {
      poReference: PO,
      callOffId,
      lines,
      ...extra
    }
  });

/**
 * @param {string} asnNumber
 * @param {Record<string, unknown>} [payload]
 */
const submitAsn = (asnNumber, payload = {}) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_submit',
    entity: 'advanceShipNotice',
    entityId: asnNumber,
    payload: { ...SUBMIT, ...payload }
  });

/**
 * @param {string} asnNumber
 * @param {Record<string, unknown>} [payload]
 */
const cancelAsn = (asnNumber, payload = { cancelReason: 'transport' }) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_cancel',
    entity: 'advanceShipNotice',
    entityId: asnNumber,
    payload
  });

describe('BL-462b — AC-2: a changed batch needs a reason at the command layer', () => {
  it('AC-2: create refuses a changed batch without a reason, naming the old batch and the new one', async () => {
    const id = await release();
    await confirm(id);
    expect((await saveBatch(id, twoBatches())).status).toBe('done');

    const changed = [
      { materialCode: MAT, shippedQty: 1200, batchNumber: 'B-9', manufacturingDate: '2026-08-10' },
      { materialCode: MAT, shippedQty: 800, batchNumber: 'B-2', manufacturingDate: '2026-08-11' }
    ];
    const refused = await createAsn(id, changed);
    expect(refused.status).toBe('failed');
    expect(refused.reason).toMatch(
      /asn_batch_change_reason:BATCH_CHANGE_REASON_REQUIRED: line 1 \(PK-PETB-8801\) changes batch B-1 .* to B-9/
    );
    expect(asnStore.all().filter((a) => a.callOffId === id)).toHaveLength(0);

    const accepted = await createAsn(
      id,
      changed.map((l, i) => (i === 0 ? { ...l, batchChangeReason: 'B-1 was damaged' } : l))
    );
    expect(accepted.status, accepted.reason).toBe('done');
    const asn = storedAsn(/** @type {string} */ (accepted.entityId));
    expect(asn.batchChanges).toEqual([
      {
        materialCode: MAT,
        oldBatch: {
          batchNumber: 'B-1',
          manufacturingDate: '2026-08-10'
        },
        newBatch: {
          batchNumber: 'B-9',
          manufacturingDate: '2026-08-10'
        },
        reason: 'B-1 was damaged'
      }
    ]);
  });

  it('AC-2: submit refuses a changed batch without a reason; the old batch stays the stored batch data even when the payload claims another', async () => {
    const id = await release();
    await confirm(id);
    expect((await saveBatch(id, [batch({ quantity: 2000 })])).status).toBe('done');
    const draft = await createAsn(id, [
      { materialCode: MAT, shippedQty: 2000, batchNumber: 'B-1', manufacturingDate: '2026-08-10' }
    ]);
    expect(draft.status, draft.reason).toBe('done');
    const asnNumber = /** @type {string} */ (draft.entityId);

    const refused = await submitAsn(asnNumber, {
      lines: [
        {
          materialCode: MAT,
          shippedQty: 2000,
          batchNumber: 'B-7',
          manufacturingDate: '2026-08-10',
          oldBatchNumber: 'B-1'
        }
      ]
    });
    expect(refused.status).toBe('failed');
    expect(refused.reason).toMatch(
      /asn_batch_change_reason:BATCH_CHANGE_REASON_REQUIRED: line 1 \(PK-PETB-8801\) changes batch B-1 .* to B-7/
    );
    expect(storedAsn(asnNumber).status).toBe('Draft');

    const accepted = await submitAsn(asnNumber, {
      lines: [
        {
          materialCode: MAT,
          shippedQty: 2000,
          batchNumber: 'B-7',
          manufacturingDate: '2026-08-10',
          // a payload cannot name another old batch: the stored batch data is the old one
          oldBatch: { batchNumber: 'B-2' },
          batchChangeReason: 'B-1 is quarantined'
        }
      ]
    });
    expect(accepted.status, accepted.reason).toBe('done');
    const submitted = storedAsn(asnNumber);
    expect(submitted.status).toBe('Submitted');
    expect(submitted.batchChanges).toEqual([
      expect.objectContaining({
        materialCode: MAT,
        oldBatch: expect.objectContaining({ batchNumber: 'B-1' }),
        newBatch: expect.objectContaining({ batchNumber: 'B-7' }),
        reason: 'B-1 is quarantined'
      })
    ]);
    // the call-off's batch data now shows what left: B-7, under the ASN number
    expect(storedCallOff(id).batches?.map((b) => [b.batchNumber, b.quantity, b.asnNumber])).toEqual(
      [['B-7', 2000, asnNumber]]
    );
  });

  it('AC-2: a draft whose batch data moved underneath it cannot submit the old batch without a reason', async () => {
    const id = await release();
    await confirm(id);
    expect((await saveBatch(id, [batch({ quantity: 2000, batchNumber: 'B-1' })])).status).toBe(
      'done'
    );
    const draft = await createAsn(id, [
      { materialCode: MAT, shippedQty: 2000, batchNumber: 'B-1', manufacturingDate: '2026-08-10' }
    ]);
    expect(draft.status, draft.reason).toBe('done');
    const asnNumber = /** @type {string} */ (draft.entityId);

    // The supplier edits the batch data of the call-off while the draft is open.
    expect((await saveBatch(id, [batch({ quantity: 2000, batchNumber: 'B-2' })])).status).toBe(
      'done'
    );

    const stale = await submitAsn(asnNumber, {});
    expect(stale.status).toBe('failed');
    expect(stale.reason).toMatch(
      /BATCH_CHANGE_REASON_REQUIRED: line 1 \(PK-PETB-8801\) changes batch B-2 .* to B-1/
    );

    // The draft filled from the current batch data submits cleanly.
    const fresh = await submitAsn(asnNumber, {
      lines: [
        { materialCode: MAT, shippedQty: 2000, batchNumber: 'B-2', manufacturingDate: '2026-08-10' }
      ]
    });
    expect(fresh.status, fresh.reason).toBe('done');
    expect(storedAsn(asnNumber).batchChanges).toBeUndefined();
  });
});

describe('BL-462b — AC-3: the planner and the supplier read old batch, new batch and reason', () => {
  it('AC-3: the change is recorded on the ASN and read by PTI and its own supplier only', async () => {
    const id = await release();
    await confirm(id);
    expect((await saveBatch(id, [batch({ quantity: 2000 })])).status).toBe('done');
    const draft = await createAsn(id, [
      {
        materialCode: MAT,
        shippedQty: 2000,
        batchNumber: 'B-9',
        manufacturingDate: '2026-08-10',
        batchChangeReason: 'B-1 was damaged in packing'
      }
    ]);
    expect(draft.status, draft.reason).toBe('done');
    const asnNumber = /** @type {string} */ (draft.entityId);
    expect((await submitAsn(asnNumber)).status).toBe('done');

    const mine = await reads.getASNs(sup007);
    expect(mine.items.find((a) => a.asnNumber === asnNumber)?.batchChanges).toEqual([
      {
        materialCode: MAT,
        oldBatch: { batchNumber: 'B-1', manufacturingDate: '2026-08-10' },
        newBatch: { batchNumber: 'B-9', manufacturingDate: '2026-08-10' },
        reason: 'B-1 was damaged in packing'
      }
    ]);
    const pti = await reads.getASNs(buyer);
    expect(pti.items.find((a) => a.asnNumber === asnNumber)?.batchChanges).toEqual(
      mine.items.find((a) => a.asnNumber === asnNumber)?.batchChanges
    );
    // A supplier reads only its own data.
    const other = await reads.getASNs(supplier('sup-002'));
    expect(other.items.some((a) => a.asnNumber === asnNumber)).toBe(false);
    expect(
      other.items.some((a) => (a.batchChanges ?? []).some((c) => c.reason.includes('damaged')))
    ).toBe(false);
  });
});

describe('BL-462b — AC-4: after a cancel the new ASN is filled with the same batch data', () => {
  it('AC-4: two batches filled, submitted, cancelled: the batch data is open again with the same values', async () => {
    const id = await release();
    await confirm(id);
    expect((await saveBatch(id, twoBatches())).status).toBe('done');
    const callOff = storedCallOff(id);
    const draft = await createAsn(id, filledLines(callOff));
    expect(draft.status, draft.reason).toBe('done');
    const asnNumber = /** @type {string} */ (draft.entityId);
    const submitted = await submitAsn(asnNumber);
    expect(submitted.status, submitted.reason).toBe('done');
    expect(openBatches(storedCallOff(id), 'd1')).toEqual([]);

    expect((await cancelAsn(asnNumber)).status).toBe('done');
    const open = openBatches(storedCallOff(id), 'd1');
    expect(open.map((b) => [b.batchNumber, b.quantity, b.manufacturingDate])).toEqual([
      ['B-1', 1200, '2026-08-10'],
      ['B-2', 800, '2026-08-11']
    ]);

    // The new ASN created from the batch data carries the same batches.
    const again = await createAsn(id, filledLines(storedCallOff(id)));
    expect(again.status, again.reason).toBe('done');
    expect(storedAsn(/** @type {string} */ (again.entityId)).lineItems).toEqual([
      expect.objectContaining({
        materialCode: MAT,
        shippedQty: 1200,
        lotNumber: 'B-1',
        manufacturingDate: '2026-08-10'
      }),
      expect.objectContaining({
        materialCode: MAT,
        shippedQty: 800,
        lotNumber: 'B-2',
        manufacturingDate: '2026-08-11'
      })
    ]);
  });

  it('AC-4: a batch changed with a reason and shipped comes back on cancel with the changed values', async () => {
    const id = await release();
    await confirm(id);
    expect((await saveBatch(id, [batch({ quantity: 2000, batchNumber: 'B-1' })])).status).toBe(
      'done'
    );
    const draft = await createAsn(id, [
      {
        materialCode: MAT,
        shippedQty: 2000,
        batchNumber: 'B-9',
        manufacturingDate: '2026-08-10',
        batchChangeReason: 'B-1 was damaged'
      }
    ]);
    expect(draft.status, draft.reason).toBe('done');
    const asnNumber = /** @type {string} */ (draft.entityId);
    expect((await submitAsn(asnNumber)).status).toBe('done');
    expect((await cancelAsn(asnNumber)).status).toBe('done');

    expect(openBatches(storedCallOff(id), 'd1').map((b) => [b.batchNumber, b.quantity])).toEqual([
      ['B-9', 2000]
    ]);
    const again = await createAsn(id, filledLines(storedCallOff(id)));
    expect(again.status, again.reason).toBe('done');
    expect(storedAsn(/** @type {string} */ (again.entityId)).lineItems[0]).toMatchObject({
      lotNumber: 'B-9',
      shippedQty: 2000,
      manufacturingDate: '2026-08-10'
    });
  });
});

describe('BL-462b — AC-5: a filled batch with too little shelf life still asks for the exception', () => {
  it('AC-5: the form and the verb refuse for shelf life, and Quality is asked for the exception', async () => {
    materialOverlayStore.append({
      materialCode: MAT,
      shelfLifeRelevant: true,
      setAt: '2026-09-29T00:00:00.000Z',
      setBy: 'test'
    });
    const id = await release();
    await confirm(id);
    const short = '2027-03-15'; // ETA 2026-10-15 + 6 months = 2027-04-15
    expect(
      (await saveBatch(id, [batch({ quantity: 2000, batchNumber: 'B-1', expiryDate: short })]))
        .status
    ).toBe('done');
    const filled = filledLines(storedCallOff(id));
    expect(filled[0]).toMatchObject({ expiryDate: short, manufacturingDate: '2026-08-10' });

    // The form reads the filled data through the same rule the verbs call.
    const po = /** @type {import('../types').PurchaseOrder} */ (purchaseOrderStore.get('po-007'));
    const read = readLines(
      { [MAT]: [formEntry(openBatches(storedCallOff(id), 'd1')[0])] },
      openLinesFor(po, asnStore.all()),
      {
        po,
        asns: asnStore.all(),
        eta: '2026-10-15',
        overShipReason: '',
        batches: {},
        storedBatches: openBatches(storedCallOff(id), 'd1')
      }
    );
    expect(read.lines[0].refusal).toBe('shelfLife');
    expect(read.onlyShelfLife).toBe(true);

    const draft = await createAsn(id, filled);
    expect(draft.status, draft.reason).toBe('done');
    const asnNumber = /** @type {string} */ (draft.entityId);
    const refused = await submitAsn(asnNumber, { eta: '2026-10-15' });
    expect(refused.status).toBe('failed');
    expect(refused.reason).toMatch(/SHELF_LIFE: line 1 \(PK-PETB-8801\)/);

    const asked = await svc.dispatch(sup007, {
      transitionId: 't_asn_request_exception',
      entity: 'advanceShipNotice',
      entityId: asnNumber,
      payload: {
        carrier: 'Sample Courier',
        trackingNumber: 'TRK-13B',
        eta: '2026-10-15',
        shipDate: '2026-08-31',
        externalId: 'SJ-13B',
        reason: 'Only this batch is ready before the run'
      }
    });
    expect(asked.status, asked.reason).toBe('done');
    expect(storedAsn(asnNumber).status).toBe('Awaiting exception');
    expect(storedAsn(asnNumber).shelfLifeException).toEqual([
      expect.objectContaining({
        kind: 'requested',
        lines: [{ materialCode: MAT, lotNumber: 'B-1', expiryDate: short, minMonths: 6 }]
      })
    ]);
  });
});

describe('BL-462b — AC-6: a one-delivery PO without a call-off works as before', () => {
  it('AC-6: creates and submits with no call-off, no manufacturing date and no batch change record', async () => {
    const created = await svc.dispatch(sup007, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: 'PO-2026-00127',
        lines: [{ materialCode: MAT, shippedQty: 1000, batchNumber: 'LOT-1' }]
      }
    });
    expect(created.status, created.reason).toBe('done');
    const asnNumber = /** @type {string} */ (created.entityId);
    const draft = storedAsn(asnNumber);
    expect(draft.callOffId).toBeUndefined();
    expect(draft.lineItems[0].manufacturingDate).toBeUndefined();
    expect(draft.batchChanges).toBeUndefined();

    // Another batch at submit is still free on an ASN without a call-off.
    const submitted = await submitAsn(asnNumber, {
      lines: [{ materialCode: MAT, shippedQty: 1000, batchNumber: 'LOT-2' }]
    });
    expect(submitted.status, submitted.reason).toBe('done');
    expect(storedAsn(asnNumber).lineItems[0]).toMatchObject({ lotNumber: 'LOT-2' });
    expect(storedAsn(asnNumber).batchChanges).toBeUndefined();
    expect(storedAsn(asnNumber).lineItems[0].manufacturingDate).toBeUndefined();
  });
});

describe('BL-462b — AC-7: the manufacturing date is stored and readable on both sides', () => {
  it('AC-7: a submitted ASN carries the batch data’s manufacturing date for PTI and its supplier; an old ASN shows none and no error', async () => {
    const id = await release();
    await confirm(id);
    expect((await saveBatch(id, twoBatches())).status).toBe('done');
    const draft = await createAsn(id, filledLines(storedCallOff(id)));
    expect(draft.status, draft.reason).toBe('done');
    const asnNumber = /** @type {string} */ (draft.entityId);
    expect((await submitAsn(asnNumber)).status).toBe('done');

    const mine = await reads.getASNs(sup007);
    const own = mine.items.find((a) => a.asnNumber === asnNumber);
    expect(own?.lineItems.map((l) => [l.lotNumber, l.manufacturingDate])).toEqual([
      ['B-1', '2026-08-10'],
      ['B-2', '2026-08-11']
    ]);
    const pti = await reads.getASNs(buyer);
    expect(
      pti.items
        .find((a) => a.asnNumber === asnNumber)
        ?.lineItems.map((l) => [l.lotNumber, l.manufacturingDate])
    ).toEqual([
      ['B-1', '2026-08-10'],
      ['B-2', '2026-08-11']
    ]);

    // An ASN from before this task: no manufacturing date, and the read works.
    const old = pti.items.find((a) => a.asnNumber === 'ASN-2025-00211');
    expect(old).toBeDefined();
    expect(old?.lineItems.length).toBeGreaterThan(0);
    expect(old?.lineItems.every((l) => l.manufacturingDate === undefined)).toBe(true);
  });
});

describe('BL-462b — two batches of one delivery, end to end', () => {
  it('the filled ASN carries every batch with its own quantity, manufacturing date and expiry; goods receipt and the call-off read both', async () => {
    materialOverlayStore.append({
      materialCode: MAT,
      shelfLifeRelevant: true,
      setAt: '2026-09-29T00:00:00.000Z',
      setBy: 'test'
    });
    const id = await release();
    await confirm(id);
    const long = '2028-08-31';
    expect(
      (
        await saveBatch(id, [
          batch({
            batchNumber: 'B-1',
            quantity: 1200,
            manufacturingDate: '2026-08-10',
            expiryDate: long
          }),
          batch({
            batchNumber: 'B-2',
            quantity: 800,
            manufacturingDate: '2026-08-11',
            expiryDate: long
          })
        ])
      ).status
    ).toBe('done');

    // The first ASN form opens with the two batches (Create ASN path: filledLines).
    const callOff = storedCallOff(id);
    const filled = filledLines(callOff);
    expect(filled).toHaveLength(2);
    expect(filled[0]).toMatchObject({
      shippedQty: 1200,
      batchNumber: 'B-1',
      manufacturingDate: '2026-08-10',
      expiryDate: long
    });
    expect(filled[1]).toMatchObject({
      shippedQty: 800,
      batchNumber: 'B-2',
      manufacturingDate: '2026-08-11',
      expiryDate: long
    });

    const draft = await createAsn(id, filled);
    expect(draft.status, draft.reason).toBe('done');
    const asnNumber = /** @type {string} */ (draft.entityId);
    expect(storedAsn(asnNumber).lineItems).toHaveLength(2);

    const submitted = await submitAsn(asnNumber);
    expect(submitted.status, submitted.reason).toBe('done');
    const asn = storedAsn(asnNumber);
    expect(
      asn.lineItems.map((l) => [l.lotNumber, l.shippedQty, l.manufacturingDate, l.expiryDate])
    ).toEqual([
      ['B-1', 1200, '2026-08-10', long],
      ['B-2', 800, '2026-08-11', long]
    ]);
    // deliveryShippedQty reads the two lines of one material as the whole shipment.
    expect(deliveryShippedQty(storedCallOff(id), 'd1', asnStore.all())).toBe(2000);
    // The call-off's batch data links both batches to the ASN.
    expect(storedCallOff(id).batches?.map((b) => [b.batchNumber, b.quantity, b.asnNumber])).toEqual(
      [
        ['B-1', 1200, asnNumber],
        ['B-2', 800, asnNumber]
      ]
    );

    // The goods receipt compares each receipt line of the material with its batch line.
    const gr = {
      inspectionResults: [
        {
          materialCode: MAT,
          description: 'PET Bottle 200ml Frosted',
          qtyExpected: 1200,
          qtyReceived: 1200,
          qtyAccepted: 1200,
          qtyRejected: 0,
          visualCheck: /** @type {const} */ ('Pass'),
          packagingCheck: /** @type {const} */ ('Pass')
        },
        {
          materialCode: MAT,
          description: 'PET Bottle 200ml Frosted',
          qtyExpected: 800,
          qtyReceived: 800,
          qtyAccepted: 800,
          qtyRejected: 0,
          visualCheck: /** @type {const} */ ('Pass'),
          packagingCheck: /** @type {const} */ ('Pass')
        }
      ],
      status: /** @type {const} */ ('Approved')
    };
    expect(
      compareReceipt(gr, asn).map((l) => [l.shipped, l.received, l.qtyOutcome, l.flagged])
    ).toEqual([
      [1200, 1200, 'exact', false],
      [800, 800, 'exact', false]
    ]);

    // A short shipment of the first batch leaves the rest open on the call-off.
    const shortId = await release({ quantity: 1000 });
    await confirm(shortId);
    expect(
      (
        await saveBatch(shortId, [
          batch({
            batchNumber: 'B-1',
            quantity: 600,
            manufacturingDate: '2026-08-10',
            expiryDate: long
          }),
          batch({
            batchNumber: 'B-2',
            quantity: 400,
            manufacturingDate: '2026-08-11',
            expiryDate: long
          })
        ])
      ).status
    ).toBe('done');
    const shortDraft = await createAsn(shortId, [
      {
        materialCode: MAT,
        shippedQty: 500,
        batchNumber: 'B-1',
        manufacturingDate: '2026-08-10',
        expiryDate: long
      }
    ]);
    expect(shortDraft.status, shortDraft.reason).toBe('done');
    const shortNumber = /** @type {string} */ (shortDraft.entityId);
    expect((await submitAsn(shortNumber)).status).toBe('done');
    expect(
      openBatches(storedCallOff(shortId), 'd1').map((b) => [b.batchNumber, b.quantity])
    ).toEqual([
      ['B-1', 100],
      ['B-2', 400]
    ]);

    // Cancel the 2-batch ASN: both batches are open again.
    expect((await cancelAsn(asnNumber)).status).toBe('done');
    expect(openBatches(storedCallOff(id), 'd1').map((b) => [b.batchNumber, b.quantity])).toEqual([
      ['B-1', 1200],
      ['B-2', 800]
    ]);
  });

  it('Mark as shipped opens its draft filled with both batches and their dates', async () => {
    const id = await release();
    await confirm(id);
    expect((await saveBatch(id, twoBatches())).status).toBe('done');
    const draft = await svc.dispatch(sup007, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: markShippedDraft({
        callOff: storedCallOff(id),
        shippedDate: '2026-08-31',
        expectedArrival: '2026-09-10',
        quantity: 2000
      })
    });
    expect(draft.status, draft.reason).toBe('done');
    const lines = storedAsn(/** @type {string} */ (draft.entityId)).lineItems;
    expect(lines).toEqual([
      expect.objectContaining({
        materialCode: MAT,
        shippedQty: 1200,
        lotNumber: 'B-1',
        manufacturingDate: '2026-08-10'
      }),
      expect.objectContaining({
        materialCode: MAT,
        shippedQty: 800,
        lotNumber: 'B-2',
        manufacturingDate: '2026-08-11'
      })
    ]);
  });
});

describe('BL-462b — review 30 December: what the first build got wrong', () => {
  /** @param {Record<string, unknown>[]} lines */
  const shipped = async (lines) => {
    const id = await release();
    await confirm(id);
    expect((await saveBatch(id, twoBatches())).status).toBe('done');
    const draft = await createAsn(id, lines);
    expect(draft.status, draft.reason).toBe('done');
    const asnNumber = /** @type {string} */ (draft.entityId);
    const res = await submitAsn(asnNumber);
    expect(res.status, res.reason).toBe('done');
    return { id, asnNumber };
  };

  it('AC-3: the recorded change stays on the ASN after a later step', async () => {
    const { asnNumber } = await shipped([
      { materialCode: MAT, shippedQty: 1200, batchNumber: 'B-9', batchChangeReason: 'damaged' },
      { materialCode: MAT, shippedQty: 800, batchNumber: 'B-2' }
    ]);
    const before = storedAsn(asnNumber).batchChanges;
    expect(before).toHaveLength(1);
    const res = await cancelAsn(asnNumber);
    expect(res.status, res.reason).toBe('done');
    expect(storedAsn(asnNumber).status).toBe('Cancelled');
    expect(storedAsn(asnNumber).batchChanges).toEqual(before);
  });

  it('AC-3: a later step of a short shipment does not record the rest as a change', async () => {
    const { id, asnNumber } = await shipped([
      { materialCode: MAT, shippedQty: 1200, batchNumber: 'B-1' }
    ]);
    expect(openBatches(storedCallOff(id), 'd1').map((b) => b.batchNumber)).toEqual(['B-2']);
    expect((await cancelAsn(asnNumber)).status).toBe('done');
    expect(storedAsn(asnNumber).batchChanges).toBeUndefined();
  });

  it('a changed batch first in the list does not take the batch another line names, nor its date', async () => {
    const { id } = await shipped([
      { materialCode: MAT, shippedQty: 800, batchNumber: 'B-9', batchChangeReason: 'damaged' },
      { materialCode: MAT, shippedQty: 1200, batchNumber: 'B-1' }
    ]);
    const left = (storedCallOff(id).batches ?? []).map((b) => [
      b.batchNumber,
      b.quantity,
      b.manufacturingDate
    ]);
    expect(left).toEqual([
      ['B-1', 1200, '2026-08-10'],
      ['B-9', 800, undefined]
    ]);
  });

  it('2 batches that each fit the open quantity but not together need the over-ship reason, in the verb and the form', async () => {
    const id = await release();
    await confirm(id);
    expect((await saveBatch(id, twoBatches())).status).toBe('done');
    const po = /** @type {import('../types').PurchaseOrder} */ (
      purchaseOrderStore.all().find((p) => p.poNumber === PO)
    );
    const open = openLinesFor(po, asnStore.all()).filter((l) => l.materialCode === MAT);
    const most = open[0].open;
    const lines = [
      { materialCode: MAT, shippedQty: most, batchNumber: 'B-1' },
      { materialCode: MAT, shippedQty: 1, batchNumber: 'B-2' }
    ];
    const res = await createAsn(id, lines);
    expect(res.status).toBe('failed');
    expect(res.reason).toMatch(/OVER_OPEN_QUANTITY/);
    const read = readLines(
      {
        [MAT]: lines.map((l) => ({
          qty: String(l.shippedQty),
          batch: l.batchNumber,
          manufacturingDate: '',
          expiry: '',
          batchSource: /** @type {const} */ ('typed'),
          changeReason: ''
        }))
      },
      open,
      { po, asns: asnStore.all(), eta: '2026-09-10', overShipReason: '', batches: {} }
    );
    expect(read.overCount).toBe(2);
    expect(read.complete).toBe(false);
  });

  it('one batch number stored twice fills one ASN line with the total', async () => {
    const id = await release();
    await confirm(id);
    expect(
      (
        await saveBatch(id, [
          batch({ batchNumber: 'B-1', quantity: 1200 }),
          batch({ batchNumber: 'B-1', quantity: 800 })
        ])
      ).status
    ).toBe('done');
    const { lines } = markShippedDraft({
      callOff: storedCallOff(id),
      shippedDate: '2026-08-31',
      expectedArrival: '2026-09-10',
      quantity: 2000
    });
    expect(lines.map((l) => [l.batchNumber, l.shippedQty])).toEqual([['B-1', 2000]]);
    const res = await createAsn(id, lines);
    expect(res.status, res.reason).toBe('done');
  });

  it('the filled dates leave with their batch number and come back with it; a typed date stays', () => {
    const entry = batchLineEntry({
      batchNumber: 'B-1',
      quantity: 10,
      manufacturingDate: '2026-08-10',
      expiryDate: '2027-08-10',
      source: 'typed'
    });
    const other = { ...entry, ...typedBatchPatch(entry, 'B-9') };
    expect([other.batch, other.manufacturingDate, other.expiry]).toEqual(['B-9', '', '']);
    const typed = { ...other, expiry: '2028-01-01' };
    expect(typedBatchPatch(typed, 'B-90').expiry).toBe('2028-01-01');
    expect(typedBatchPatch(other, 'B-1')).toMatchObject({
      manufacturingDate: '2026-08-10',
      expiry: '2027-08-10'
    });
  });

  it('Quality is never asked for the supplier’s batch reason when it approves', () => {
    const flow = advanceShipNoticeFlow.transitions;
    /** @param {string} id */
    const hooks = (id) => flow.find((x) => x.id === id)?.policyHooks ?? [];
    expect(hooks('t_asn_request_exception')).toContain('asn_batch_change_reason');
    expect(hooks('t_asn_approve_exception')).not.toContain('asn_batch_change_reason');
  });
});
