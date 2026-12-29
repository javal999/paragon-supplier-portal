// ────────────────────────────────────────────────────────────────────────────
// BL-462c (CLO-3 BR-04, BR-05, task 13C) — one ASN for a call-off with lines on
// several POs, through the REAL MockCommandService and the real stores:
//   AC-1  1,200 on PO A and 800 on PO B → 1 ASN, 2 sequences, 1 Surat Jalan;
//   AC-2  PO A reads 1,200 shipped and PO B reads 800;
//   AC-3  cancel opens both quantities again; neither sequence is used again;
//   AC-4  a goods receipt of PO A closes only the 1,200; the ASN is complete
//         only when each PO has its receipt;
//   AC-5  an ASN with 1 PO is stored as before;
//   AC-6  a line of a PO not on the call-off, an unknown PO and a PO of another
//         supplier are refused in the command layer;
//   plus the same material AND batch number on both POs, a batch change paired
//   per PO, and a kept-open receipt of PO A reopening only PO A.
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
/** @import { ASN, CallOff, GoodsReceipt, PurchaseOrder, QueryScope } from '../types' */
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { openQtyForLine, compareReceipt } from '../../transitions/fulfilmentRules';
import { batchesBackFrom } from '../../transitions/callOffBatches';
import { NO_PERSON } from '@context/noPerson';
import { receivableSourcesFromAsn } from '@components/v2-features/GRInspectionWizard/utils';

const svc = new MockCommandService();
const reads = new MockProcurementService();

const PO_A = 'PO-2025-00107';
const PO_B = 'PO-2026-00124';
const PO_ID_A = 'po-007';
const PO_ID_B = 'po-024';
const LINE_A = 'li-007a';
const LINE_B = 'li-024a';
const MAT = 'PK-PETB-8801';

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

const SUBMIT = {
  carrier: 'Sample Courier',
  trackingNumber: 'TRK-13C',
  eta: '2026-09-10',
  shipDate: '2026-08-31',
  externalId: 'SJ-13C'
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
 * A released call-off of sup-007 with 1,200 on PO A and 800 on PO B.
 * @returns {Promise<string>}
 */
const releaseMulti = async () => {
  const res = await svc.dispatch(buyer, {
    transitionId: 't_calloff_release',
    entity: 'callOff',
    payload: {
      lines: [
        { poId: PO_ID_A, poLineId: LINE_A, quantity: 1200 },
        { poId: PO_ID_B, poLineId: LINE_B, quantity: 800 }
      ],
      needDate: '2026-09-10',
      type: 'forecast'
    }
  });
  expect(res.status, res.reason).toBe('done');
  const id = /** @type {string} */ (res.entityId);
  const confirm = await svc.dispatch(sup007, {
    transitionId: 't_calloff_confirm',
    entity: 'callOff',
    entityId: id,
    payload: {}
  });
  expect(confirm.status, confirm.reason).toBe('done');
  return id;
};

/**
 * Batch data of one delivery line.
 * @param {string} poId
 * @param {string} poLineId
 * @param {string} batchNumber
 * @param {number} quantity
 */
const batchOf = (poId, poLineId, batchNumber, quantity) => ({
  poId,
  poLineId,
  materialCode: MAT,
  batchNumber,
  manufacturingDate: '2026-08-10',
  quantity
});

/**
 * @param {string} callOffId
 * @param {ReturnType<typeof batchOf>[]} [batches]
 */
const saveBatch = async (
  callOffId,
  batches = [batchOf(PO_ID_A, LINE_A, 'LOT-A', 1200), batchOf(PO_ID_B, LINE_B, 'LOT-B', 800)]
) => {
  const res = await svc.dispatch(sup007, {
    transitionId: 't_calloff_batch',
    entity: 'callOff',
    entityId: callOffId,
    payload: { deliveryId: 'd1', batches }
  });
  expect(res.status, res.reason).toBe('done');
};

/** @param {string} poReference @param {string} batchNumber @param {number} shippedQty */
const lineOf = (poReference, batchNumber, shippedQty) => ({
  poReference,
  materialCode: MAT,
  shippedQty,
  batchNumber,
  manufacturingDate: '2026-08-10'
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
      poReference: PO_A,
      callOffId,
      deliveryId: 'd1',
      lines,
      ...extra
    }
  });

/**
 * @param {string} asnNumber
 * @param {Record<string, unknown>[]} lines
 * @param {Record<string, unknown>} [extra]
 */
const submitAsn = (asnNumber, lines, extra = {}) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_submit',
    entity: 'advanceShipNotice',
    entityId: asnNumber,
    payload: { ...SUBMIT, lines, ...extra }
  });

/** @param {string} asnNumber */
const cancelAsn = (asnNumber) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_cancel',
    entity: 'advanceShipNotice',
    entityId: asnNumber,
    payload: { cancelReason: 'transport' }
  });

/**
 * @param {string} asnReference
 * @param {string} poReference
 * @param {string} materialCode
 * @param {number} received
 * @param {number} [expected]
 */
const createReceipt = (asnReference, poReference, materialCode, received, expected = received) =>
  svc.dispatch(buyer, {
    transitionId: 't_gr_create',
    entity: 'goodsReceipt',
    payload: {
      asnReference,
      poReference,
      receivedDate: '2026-09-05',
      receivedBy: 'QC Inspector',
      inspectionResults: [
        {
          materialCode,
          description: 'PET bottle',
          qtyExpected: expected,
          qtyReceived: received,
          qtyAccepted: received,
          qtyRejected: 0,
          visualCheck: 'Pass',
          packagingCheck: 'Pass'
        }
      ]
    }
  });

/** @param {string} asnNumber @returns {ASN} */
const storedAsn = (asnNumber) => /** @type {ASN} */ (asnStore.get(asnNumber));

/** @param {string} poId @param {string} lineId @returns {import('../types').POLineItem} */
const poLine = (poId, lineId) => {
  const line = /** @type {PurchaseOrder} */ (purchaseOrderStore.get(poId)).lineItems.find(
    (l) => l.id === lineId
  );
  if (!line) throw new Error(`fixture line ${poId}/${lineId}`);
  return line;
};

/**
 * The open quantity of a PO line through the one BR-02 rule, the ASN store's
 * rows and the goods receipt store's rows.
 * @param {string} poId
 * @param {string} lineId
 * @param {string} [excludeAsn]
 */
const openQty = (poId, lineId, excludeAsn) => {
  const po = /** @type {PurchaseOrder} */ (purchaseOrderStore.get(poId));
  return openQtyForLine(
    po,
    poLine(poId, lineId),
    asnStore.all(),
    excludeAsn,
    goodsReceiptStore.all()
  );
};

/** Another PO of sup-007, not on the call-off. */
const otherOwnPo = () =>
  /** @type {PurchaseOrder} */ (
    purchaseOrderStore
      .all()
      .find((p) => p.supplierId === 'sup-007' && p.id !== PO_ID_A && p.id !== PO_ID_B)
  );

describe('BL-462c AC-1 — one ASN for a call-off with 1,200 on PO A and 800 on PO B', () => {
  it('AC-1: create, submit: 1 ASN with 2 different sequence numbers and 1 Surat Jalan number', async () => {
    const id = await releaseMulti();
    await saveBatch(id);
    const created = await createAsn(id, [lineOf(PO_A, 'LOT-A', 1200), lineOf(PO_B, 'LOT-B', 800)]);
    expect(created.status, created.reason).toBe('done');
    const asnNumber = /** @type {string} */ (created.entityId);
    const draft = storedAsn(asnNumber);
    expect(draft.poReference).toBe(PO_A);
    expect(draft.lineItems.map((l) => [l.poReference, l.materialCode, l.shippedQty])).toEqual([
      [PO_A, MAT, 1200],
      [PO_B, MAT, 800]
    ]);

    const submitted = await submitAsn(asnNumber, [
      lineOf(PO_A, 'LOT-A', 1200),
      lineOf(PO_B, 'LOT-B', 800)
    ]);
    expect(submitted.status, submitted.reason).toBe('done');
    const asn = storedAsn(asnNumber);
    expect(asn.status).toBe('Submitted');
    expect(asn.externalId).toBe('SJ-13C');
    expect(asn.poReference).toBe(PO_A);
    expect(asn.sequences?.map((s) => s.poNumber)).toEqual([PO_A, PO_B]);
    const seqA = asn.sequences?.[0]?.sequence ?? '';
    const seqB = asn.sequences?.[1]?.sequence ?? '';
    expect(seqA).not.toBe('');
    expect(seqB).not.toBe('');
    expect(seqA).not.toBe(seqB);
    // The header sequence is the first PO's, as for a one-PO ASN.
    expect(asn.sequence).toBe(seqA);
    // One Surat Jalan number for the whole ASN.
    expect(asn.lineItems).toHaveLength(2);
  });
});

describe('BL-462c AC-2 — PO A shows 1,200 shipped and PO B shows 800', () => {
  it('AC-2: open quantity and the ASN read are per PO and material, not by material alone', async () => {
    const id = await releaseMulti();
    await saveBatch(id);
    const beforeA = openQty(PO_ID_A, LINE_A);
    const beforeB = openQty(PO_ID_B, LINE_B);
    const created = await createAsn(id, [lineOf(PO_A, 'LOT-A', 1200), lineOf(PO_B, 'LOT-B', 800)]);
    const asnNumber = /** @type {string} */ (created.entityId);
    const submitted = await submitAsn(asnNumber, [
      lineOf(PO_A, 'LOT-A', 1200),
      lineOf(PO_B, 'LOT-B', 800)
    ]);
    expect(submitted.status, submitted.reason).toBe('done');

    expect(openQty(PO_ID_A, LINE_A)).toBe(beforeA - 1200);
    expect(openQty(PO_ID_B, LINE_B)).toBe(beforeB - 800);
    // A sum by material alone would take 2,000 off each PO.
    expect(openQty(PO_ID_A, LINE_A)).not.toBe(beforeA - 2000);
    expect(openQty(PO_ID_B, LINE_B)).not.toBe(beforeB - 2000);

    // PTI's read returns each line's PO, so each order reads its own part.
    const read = await reads.getASNs(buyer);
    const row = read.items.find((a) => a.asnNumber === asnNumber);
    expect(row?.lineItems.map((l) => [l.poReference, l.shippedQty])).toEqual([
      [PO_A, 1200],
      [PO_B, 800]
    ]);
  });
});

describe('BL-462c AC-3 — cancelling opens both quantities again; neither sequence is used again', () => {
  it('AC-3: cancel opens PO A and PO B again; the next ASN gets neither old sequence', async () => {
    const id = await releaseMulti();
    await saveBatch(id);
    const beforeA = openQty(PO_ID_A, LINE_A);
    const beforeB = openQty(PO_ID_B, LINE_B);
    const created = await createAsn(id, [lineOf(PO_A, 'LOT-A', 1200), lineOf(PO_B, 'LOT-B', 800)]);
    const asnNumber = /** @type {string} */ (created.entityId);
    const submitted = await submitAsn(asnNumber, [
      lineOf(PO_A, 'LOT-A', 1200),
      lineOf(PO_B, 'LOT-B', 800)
    ]);
    expect(submitted.status, submitted.reason).toBe('done');
    const first = storedAsn(asnNumber);
    const usedSequences = (first.sequences ?? []).map((s) => s.sequence);
    expect(usedSequences).toHaveLength(2);

    const cancelled = await cancelAsn(asnNumber);
    expect(cancelled.status, cancelled.reason).toBe('done');
    expect(openQty(PO_ID_A, LINE_A)).toBe(beforeA);
    expect(openQty(PO_ID_B, LINE_B)).toBe(beforeB);

    // The batch data is open again, so a second ASN can ship the same delivery.
    const callOff = /** @type {CallOff} */ (callOffStore.get(id));
    expect((callOff.batches ?? []).filter((b) => !b.asnNumber)).toHaveLength(2);

    const second = await createAsn(id, [lineOf(PO_A, 'LOT-A', 1200), lineOf(PO_B, 'LOT-B', 800)]);
    expect(second.status, second.reason).toBe('done');
    const secondNumber = /** @type {string} */ (second.entityId);
    const submittedAgain = await submitAsn(secondNumber, [
      lineOf(PO_A, 'LOT-A', 1200),
      lineOf(PO_B, 'LOT-B', 800)
    ]);
    expect(submittedAgain.status, submittedAgain.reason).toBe('done');
    const next = storedAsn(secondNumber);
    const nextSequences = (next.sequences ?? []).map((s) => s.sequence);
    expect(nextSequences).toHaveLength(2);
    expect(new Set(nextSequences).size).toBe(2);
    for (const seq of nextSequences) expect(usedSequences).not.toContain(seq);
    // The cancelled ASN keeps its own numbers.
    expect(storedAsn(asnNumber).sequences?.map((s) => s.sequence)).toEqual(usedSequences);
  });
});

describe('BL-462c AC-4 — a goods receipt of PO A closes only the 1,200', () => {
  it('AC-4: GR of PO A leaves PO B open and the ASN not complete; GR of PO B completes it', async () => {
    const id = await releaseMulti();
    await saveBatch(id);
    const beforeA = openQty(PO_ID_A, LINE_A);
    const beforeB = openQty(PO_ID_B, LINE_B);
    const created = await createAsn(id, [lineOf(PO_A, 'LOT-A', 1200), lineOf(PO_B, 'LOT-B', 800)]);
    const asnNumber = /** @type {string} */ (created.entityId);
    const submitted = await submitAsn(asnNumber, [
      lineOf(PO_A, 'LOT-A', 1200),
      lineOf(PO_B, 'LOT-B', 800)
    ]);
    expect(submitted.status, submitted.reason).toBe('done');

    const grA = await createReceipt(asnNumber, PO_A, MAT, 1200);
    expect(grA.status, grA.reason).toBe('done');
    const receiptsAfterA = goodsReceiptStore.all();
    const receiptA = /** @type {GoodsReceipt} */ (
      receiptsAfterA.find((g) => g.id === grA.entityId)
    );
    expect(receiptA.poNumber).toBe(PO_A);
    expect(receiptA.asnNumber).toBe(asnNumber);
    // The receipt of PO A compares against PO A's 1,200, not both POs' 2,000.
    const comparisonA = compareReceipt(receiptA, storedAsn(asnNumber));
    expect(comparisonA.map((l) => [l.shipped, l.received, l.qtyOutcome])).toEqual([
      [1200, 1200, 'exact']
    ]);
    // PO A is closed; PO B is untouched; the ASN waits for PO B's receipt.
    expect(openQty(PO_ID_A, LINE_A)).toBe(beforeA - 1200);
    expect(openQty(PO_ID_B, LINE_B)).toBe(beforeB - 800);
    expect(storedAsn(asnNumber).status).toBe('Submitted');

    const grB = await createReceipt(asnNumber, PO_B, MAT, 800);
    expect(grB.status, grB.reason).toBe('done');
    const receiptB = /** @type {GoodsReceipt} */ (
      goodsReceiptStore.all().find((g) => g.id === grB.entityId)
    );
    expect(receiptB.poNumber).toBe(PO_B);
    expect(compareReceipt(receiptB, storedAsn(asnNumber)).map((l) => l.shipped)).toEqual([800]);
    // Each PO has its receipt now: the ASN is complete.
    expect(storedAsn(asnNumber).status).toBe('Delivered');
    expect(openQty(PO_ID_A, LINE_A)).toBe(beforeA - 1200);
    expect(openQty(PO_ID_B, LINE_B)).toBe(beforeB - 800);
  });

  it('AC-4: a short kept-open receipt of PO A reopens only PO A, never PO B', async () => {
    const id = await releaseMulti();
    await saveBatch(id);
    const beforeA = openQty(PO_ID_A, LINE_A);
    const beforeB = openQty(PO_ID_B, LINE_B);
    const created = await createAsn(id, [lineOf(PO_A, 'LOT-A', 1200), lineOf(PO_B, 'LOT-B', 800)]);
    const asnNumber = /** @type {string} */ (created.entityId);
    const submitted = await submitAsn(asnNumber, [
      lineOf(PO_A, 'LOT-A', 1200),
      lineOf(PO_B, 'LOT-B', 800)
    ]);
    expect(submitted.status, submitted.reason).toBe('done');

    const grA = await createReceipt(asnNumber, PO_A, MAT, 1000, 1200);
    expect(grA.status, grA.reason).toBe('done');
    // 200 missing on PO A reopens there; PO B keeps its 800 shipped.
    expect(openQty(PO_ID_A, LINE_A)).toBe(beforeA - 1200 + 200);
    expect(openQty(PO_ID_B, LINE_B)).toBe(beforeB - 800);
  });
});

describe('BL-462c AC-5 — an ASN with 1 PO looks and works as before', () => {
  it('AC-5: a one-PO call-off ASN has no line PO, no sequence list, and one sequence as before', async () => {
    const res = await svc.dispatch(buyer, {
      transitionId: 't_calloff_release',
      entity: 'callOff',
      payload: {
        poId: PO_ID_A,
        poLineId: LINE_A,
        quantity: 2000,
        needDate: '2026-09-10',
        type: 'forecast'
      }
    });
    expect(res.status, res.reason).toBe('done');
    const id = /** @type {string} */ (res.entityId);
    const confirm = await svc.dispatch(sup007, {
      transitionId: 't_calloff_confirm',
      entity: 'callOff',
      entityId: id,
      payload: {}
    });
    expect(confirm.status, confirm.reason).toBe('done');
    const saved = await svc.dispatch(sup007, {
      transitionId: 't_calloff_batch',
      entity: 'callOff',
      entityId: id,
      payload: {
        deliveryId: 'd1',
        batches: [
          batchOf(PO_ID_A, LINE_A, 'LOT-A', 1200),
          { ...batchOf(PO_ID_A, LINE_A, 'LOT-B', 800) }
        ]
      }
    });
    expect(saved.status, saved.reason).toBe('done');

    const created = await svc.dispatch(sup007, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: PO_A,
        callOffId: id,
        lines: [
          {
            materialCode: MAT,
            shippedQty: 1200,
            batchNumber: 'LOT-A',
            manufacturingDate: '2026-08-10'
          },
          {
            materialCode: MAT,
            shippedQty: 800,
            batchNumber: 'LOT-B',
            manufacturingDate: '2026-08-10'
          }
        ]
      }
    });
    expect(created.status, created.reason).toBe('done');
    const asnNumber = /** @type {string} */ (created.entityId);
    const submitted = await submitAsn(asnNumber, [
      {
        materialCode: MAT,
        shippedQty: 1200,
        batchNumber: 'LOT-A',
        manufacturingDate: '2026-08-10'
      },
      { materialCode: MAT, shippedQty: 800, batchNumber: 'LOT-B', manufacturingDate: '2026-08-10' }
    ]);
    expect(submitted.status, submitted.reason).toBe('done');
    const asn = storedAsn(asnNumber);
    expect(asn.sequences).toBeUndefined();
    expect(asn.lineItems.every((l) => l.poReference === undefined)).toBe(true);
    expect(typeof asn.sequence).toBe('string');
    expect(asn.sequence).toMatch(/^\d+$/);
    expect(asn.externalId).toBe('SJ-13C');
  });
});

describe('BL-462c AC-6 — a line of a PO not on the call-off is refused in the command layer', () => {
  const otherSupplierPo = () =>
    /** @type {PurchaseOrder} */ (purchaseOrderStore.all().find((p) => p.supplierId === 'sup-002'));

  it('AC-6: a line of a PO that is not on the call-off is refused at create and at submit', async () => {
    const id = await releaseMulti();
    await saveBatch(id);
    const notOnCallOff = otherOwnPo().poNumber;
    const refused = await createAsn(id, [
      lineOf(PO_A, 'LOT-A', 1200),
      { ...lineOf(notOnCallOff, 'LOT-X', 10) }
    ]);
    expect(refused.status).toBe('failed');
    expect(refused.reason).toMatch(/not on call-off|PO_NOT_ON_CALLOFF/i);
    expect(refused.reason).toContain(notOnCallOff);
    expect(asnStore.all().filter((a) => a.callOffId === id)).toHaveLength(0);

    // On submit too: a draft that names a PO not on the call-off (stored lines,
    // no new lines in the payload) cannot slip through.
    const draftRes = await createAsn(id, [lineOf(PO_A, 'LOT-A', 1200), lineOf(PO_B, 'LOT-B', 800)]);
    expect(draftRes.status, draftRes.reason).toBe('done');
    const asnNumber = /** @type {string} */ (draftRes.entityId);
    asnStore.update(asnNumber, (a) => ({
      ...a,
      lineItems: [
        ...a.lineItems,
        {
          materialCode: MAT,
          description: 'PET bottle',
          orderedQty: 10,
          shippedQty: 10,
          lotNumber: 'LOT-X',
          poReference: notOnCallOff
        }
      ]
    }));
    const submitted = await submitAsn(asnNumber, []);
    expect(submitted.status).toBe('failed');
    expect(submitted.reason).toMatch(/not on call-off|PO_NOT_ON_CALLOFF/i);
  });

  it('AC-6: an unknown PO and a PO of another supplier are refused in the command layer', async () => {
    const unknown = await createAsn('', [
      lineOf(PO_A, 'LOT-A', 10),
      { ...lineOf('PO-NOPE-999', 'LOT-X', 10) }
    ]);
    expect(unknown.status).toBe('failed');
    expect(unknown.reason).toMatch(/UNKNOWN_PO|does not exist/i);
    expect(unknown.reason).toContain('PO-NOPE-999');

    const foreign = otherSupplierPo();
    const otherSupplier = await svc.dispatch(sup007, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: PO_A,
        lines: [
          { materialCode: MAT, shippedQty: 10, poReference: foreign.poNumber },
          { materialCode: MAT, shippedQty: 10, poReference: PO_B }
        ]
      }
    });
    expect(otherSupplier.status).toBe('failed');
    expect(otherSupplier.reason).toMatch(/another supplier|supplier/i);
    expect(otherSupplier.reason).toContain(foreign.poNumber);

    // On a call-off ASN a foreign PO is refused too.
    const id = await releaseMulti();
    await saveBatch(id);
    const foreignOnCallOff = await createAsn(id, [
      lineOf(PO_A, 'LOT-A', 1200),
      { materialCode: MAT, shippedQty: 10, poReference: foreign.poNumber }
    ]);
    expect(foreignOnCallOff.status).toBe('failed');
    expect(foreignOnCallOff.reason).toMatch(/another supplier|supplier/i);
  });

  it('AC-6: an ASN without a call-off ships one PO only', async () => {
    const res = await svc.dispatch(sup007, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: PO_A,
        lines: [lineOf(PO_A, 'LOT-A', 10), { ...lineOf(otherOwnPo().poNumber, 'LOT-X', 10) }]
      }
    });
    expect(res.status).toBe('failed');
    expect(res.reason).toMatch(/not on call-off|one PO|PO_NOT_ON_CALLOFF/i);
  });
});

describe('BL-462c — the same material and batch number on both POs', () => {
  it('the same batch number may go to PO A and PO B, and each batch takes its own PO quantity', async () => {
    const id = await releaseMulti();
    await saveBatch(id, [
      batchOf(PO_ID_A, LINE_A, 'LOT-SAME', 1200),
      batchOf(PO_ID_B, LINE_B, 'LOT-SAME', 800)
    ]);
    const created = await createAsn(id, [
      lineOf(PO_A, 'LOT-SAME', 1200),
      lineOf(PO_B, 'LOT-SAME', 800)
    ]);
    expect(created.status, created.reason).toBe('done');
    const asnNumber = /** @type {string} */ (created.entityId);
    const submitted = await submitAsn(asnNumber, [
      lineOf(PO_A, 'LOT-SAME', 1200),
      lineOf(PO_B, 'LOT-SAME', 800)
    ]);
    expect(submitted.status, submitted.reason).toBe('done');
    const callOff = /** @type {CallOff} */ (callOffStore.get(id));
    const shipped = (callOff.batches ?? []).filter((b) => b.asnNumber === asnNumber);
    expect(shipped.map((b) => [b.poId, b.batchNumber, b.quantity]).sort()).toEqual([
      [PO_ID_A, 'LOT-SAME', 1200],
      [PO_ID_B, 'LOT-SAME', 800]
    ]);

    const cancelled = await cancelAsn(asnNumber);
    expect(cancelled.status, cancelled.reason).toBe('done');
    const callOffAfter = /** @type {CallOff} */ (callOffStore.get(id));
    const back = (callOffAfter.batches ?? []).filter((b) => !b.asnNumber);
    expect(back.map((b) => [b.poId, b.batchNumber, b.quantity]).sort()).toEqual([
      [PO_ID_A, 'LOT-SAME', 1200],
      [PO_ID_B, 'LOT-SAME', 800]
    ]);
    expect(batchesBackFrom(callOff.batches ?? [], asnNumber).every((b) => !b.asnNumber)).toBe(true);
  });

  it('a batch change on PO B pairs with PO B batch data, not PO A of the same material', async () => {
    const id = await releaseMulti();
    await saveBatch(id, [
      batchOf(PO_ID_A, LINE_A, 'LOT-A', 1200),
      batchOf(PO_ID_B, LINE_B, 'LOT-B', 800)
    ]);
    // The supplier ships PO A's declared batch on PO A, and on PO B changes the
    // batch to LOT-A (the number PO A's stored batch carries).
    const changed = [
      lineOf(PO_A, 'LOT-A', 1200),
      { ...lineOf(PO_B, 'LOT-A', 800), batchChangeReason: 'LOT-B is damaged' }
    ];
    const created = await createAsn(id, changed);
    expect(created.status, created.reason).toBe('done');
    const asn = storedAsn(/** @type {string} */ (created.entityId));
    expect(asn.batchChanges).toHaveLength(1);
    expect(asn.batchChanges?.[0].oldBatch?.batchNumber).toBe('LOT-B');
    expect(asn.batchChanges?.[0].newBatch.batchNumber).toBe('LOT-A');
    expect(asn.batchChanges?.[0].poReference).toBe(PO_B);

    const asnNumber = asn.asnNumber;
    const submitted = await submitAsn(asnNumber, changed);
    expect(submitted.status, submitted.reason).toBe('done');
    // The change stays on the ASN after it is sent.
    expect(storedAsn(asnNumber).batchChanges?.[0].reason).toBe('LOT-B is damaged');
    const callOff = /** @type {CallOff} */ (callOffStore.get(id));
    const shipped = (callOff.batches ?? []).filter((b) => b.asnNumber === asnNumber);
    expect(shipped.map((b) => [b.poId, b.batchNumber, b.quantity]).sort()).toEqual([
      [PO_ID_A, 'LOT-A', 1200],
      [PO_ID_B, 'LOT-A', 800]
    ]);
  });

  it('a batch change on PO B without a reason is refused', async () => {
    const id = await releaseMulti();
    await saveBatch(id, [
      batchOf(PO_ID_A, LINE_A, 'LOT-A', 1200),
      batchOf(PO_ID_B, LINE_B, 'LOT-B', 800)
    ]);
    const refused = await createAsn(id, [lineOf(PO_A, 'LOT-A', 1200), lineOf(PO_B, 'LOT-A', 800)]);
    expect(refused.status).toBe('failed');
    expect(refused.reason).toMatch(/BATCH_CHANGE_REASON_REQUIRED/);
    expect(refused.reason).toMatch(/LOT-B/);
  });
});

describe('BL-462c — an ASN keeps each line on the PO it names', () => {
  it('lines on PO B only: the ASN is an ASN of PO B, and PO A stays open', async () => {
    const id = await releaseMulti();
    await saveBatch(id);
    const beforeA = openQty(PO_ID_A, LINE_A);
    const beforeB = openQty(PO_ID_B, LINE_B);
    // The form started on PO A; the supplier ships only the goods of PO B.
    const created = await createAsn(id, [lineOf(PO_B, 'LOT-B', 800)], { poReference: PO_A });
    expect(created.status, created.reason).toBe('done');
    const asnNumber = /** @type {string} */ (created.entityId);
    const submitted = await submitAsn(asnNumber, [lineOf(PO_B, 'LOT-B', 800)]);
    expect(submitted.status, submitted.reason).toBe('done');
    const asn = storedAsn(asnNumber);
    expect(asn.poReference).toBe(PO_B);
    expect(asn.lineItems).toHaveLength(1);
    expect(asn.lineItems[0].poReference).toBeUndefined();
    expect(asn.sequences).toBeUndefined();
    expect(asn.sequence).not.toBe('');
    expect(openQty(PO_ID_A, LINE_A)).toBe(beforeA);
    expect(openQty(PO_ID_B, LINE_B)).toBe(beforeB - 800);
    const callOff = /** @type {CallOff} */ (callOffStore.get(id));
    expect(
      (callOff.batches ?? []).filter((b) => b.asnNumber === asnNumber).map((b) => b.poId)
    ).toEqual([PO_ID_B]);
  });

  it('AC-6: a single line with an unknown PO, or a PO not on the call-off, is refused', async () => {
    const id = await releaseMulti();
    await saveBatch(id);
    const unknown = await createAsn(id, [lineOf('PO-NOPE-999', 'LOT-A', 1200)]);
    expect(unknown.status).toBe('failed');
    expect(unknown.reason).toContain('UNKNOWN_PO');
    const other = await createAsn(id, [lineOf(otherOwnPo().poNumber, 'LOT-A', 10)]);
    expect(other.status).toBe('failed');
    expect(other.reason).toContain(otherOwnPo().poNumber);
  });

  it('a PO that is not approved and open is refused, also when it is not the header PO', async () => {
    const id = await releaseMulti();
    await saveBatch(id);
    purchaseOrderStore.update(PO_ID_B, (p) => ({ ...p, status: 'Sent' }));
    const res = await createAsn(id, [lineOf(PO_A, 'LOT-A', 1200), lineOf(PO_B, 'LOT-B', 800)]);
    expect(res.status).toBe('failed');
    expect(res.reason).toContain(`PO ${PO_B} is not approved and open`);
  });
});

describe('BL-462c — receipts of a several-PO ASN', () => {
  const sentMulti = async () => {
    const id = await releaseMulti();
    await saveBatch(id);
    const lines = [lineOf(PO_A, 'LOT-A', 1200), lineOf(PO_B, 'LOT-B', 800)];
    const created = await createAsn(id, lines);
    const asnNumber = /** @type {string} */ (created.entityId);
    const sent = await submitAsn(asnNumber, lines);
    expect(sent.status, sent.reason).toBe('done');
    return asnNumber;
  };

  it('a receipt that does not name its PO is refused', async () => {
    const asnNumber = await sentMulti();
    const res = await createReceipt(asnNumber, '', MAT, 2000);
    expect(res.status).toBe('failed');
    expect(res.reason).toContain('PO_REQUIRED');
  });

  it('a rejected receipt of PO A does not stop the receipt of PO B', async () => {
    const asnNumber = await sentMulti();
    /** @param {string} po @param {number} n */
    const rejected = (po, n) =>
      svc.dispatch(buyer, {
        transitionId: 't_gr_create',
        entity: 'goodsReceipt',
        payload: {
          asnReference: asnNumber,
          poReference: po,
          receivedDate: '2026-09-05',
          receivedBy: 'QC Inspector',
          inspectionResults: [
            {
              materialCode: MAT,
              description: 'PET bottle',
              qtyExpected: n,
              qtyReceived: n,
              qtyAccepted: 0,
              qtyRejected: n,
              visualCheck: 'Fail',
              packagingCheck: 'Pass'
            }
          ]
        }
      });
    /** @param {string | undefined} grId */
    const reject = async (grId) => {
      const start = await svc.dispatch(buyer, {
        transitionId: 't_gr_start_inspection',
        entity: 'goodsReceipt',
        entityId: String(grId),
        payload: {}
      });
      expect(start.status, start.reason).toBe('done');
      return svc.dispatch(buyer, {
        transitionId: 't_gr_reject',
        entity: 'goodsReceipt',
        entityId: String(grId),
        payload: { dispositionReason: 'damaged' }
      });
    };
    const grA = await rejected(PO_A, 1200);
    expect(grA.status, grA.reason).toBe('done');
    const rejA = await reject(grA.entityId);
    expect(rejA.status, rejA.reason).toBe('done');
    expect(storedAsn(asnNumber).status).toBe('Discrepancy');
    expect(
      receivableSourcesFromAsn(storedAsn(asnNumber), goodsReceiptStore.all()).map((s) => s.poNumber)
    ).toEqual([PO_B]);
    const grB = await rejected(PO_B, 800);
    expect(grB.status, grB.reason).toBe('done');
    const rejB = await reject(grB.entityId);
    expect(rejB.status, rejB.reason).toBe('done');
    expect(storedAsn(asnNumber).status).toBe('Discrepancy');
    expect(receivableSourcesFromAsn(storedAsn(asnNumber), goodsReceiptStore.all())).toEqual([]);
  });
});
