// ────────────────────────────────────────────────────────────────────────────
// BL-463b (task 12B) — the pure batch rules: a delivery's batches per line
// (two lines can share a material, so the line key is poId + poLineId), and
// the one refusal both the form and the command layer call.
// ────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { callOffBatchRefusal, deliveryBatchesByLine } from './index';
import { deliveryLinesOf } from './callOffLines';
import { batchesShippedOn, deliveryHasBatchData } from './callOffBatches';
/** @import { CallOff, CallOffBatch } from '../data/types' */

/**
 * A confirmed call-off with 2 lines of the SAME material (200 + 100 = 300).
 * @param {readonly CallOffBatch[]} [batches]
 * @returns {CallOff}
 */
const twoLinesSameMaterial = (batches = []) =>
  /** @type {CallOff} */ ({
    id: 'co-b463b',
    callOffNumber: 'CO-2026-9001',
    poId: 'po-a',
    poNumber: 'PO-A',
    poLineId: 'li-a',
    supplierId: 'sup-007',
    supplierName: 'PT Sample Packaging Indonesia',
    materialCode: 'MAT-1',
    description: 'Sample material',
    uom: 'PCS',
    unitPrice: 1000,
    currency: 'IDR',
    quantity: 300,
    needDate: '2026-09-10',
    type: 'forecast',
    status: 'Confirmed',
    releasedAt: '2026-08-20T02:00:00.000Z',
    lines: [
      { poId: 'po-a', poNumber: 'PO-A', poLineId: 'li-a', materialCode: 'MAT-1', quantity: 200 },
      { poId: 'po-b', poNumber: 'PO-B', poLineId: 'li-b', materialCode: 'MAT-1', quantity: 100 }
    ],
    deliveries: [{ quantity: 300, date: '2026-09-10' }],
    confirmation: {
      kind: 'confirm',
      deliveries: [{ quantity: 300, date: '2026-09-10' }],
      confirmedAt: '2026-08-21T02:00:00.000Z',
      approval: 'auto'
    },
    dispatches: [],
    notes: [],
    batches
  });

/** @param {CallOff} callOff */
const lines = (callOff) =>
  deliveryLinesOf(
    callOff,
    /** @type {NonNullable<CallOff['deliveries']>[number]} */ (callOff.deliveries?.[0])
  );

/**
 * @param {string} poId
 * @param {string} poLineId
 * @param {Record<string, unknown>} [over]
 */
const line = (poId, poLineId, over = {}) => ({
  poId,
  poLineId,
  materialCode: 'MAT-1',
  batchNumber: 'B-1',
  manufacturingDate: '2026-08-10',
  quantity: 100,
  ...over
});

describe('BL-463b — deliveryBatchesByLine (the handoff for task 13B)', () => {
  it('gives the open batches of a delivery per line, keyed by poId + poLineId', () => {
    const callOff = twoLinesSameMaterial([
      {
        deliveryId: 'd1',
        poId: 'po-a',
        poLineId: 'li-a',
        materialCode: 'MAT-1',
        batchNumber: 'A-1',
        manufacturingDate: '2026-08-01',
        quantity: 200,
        source: 'typed'
      },
      {
        deliveryId: 'd1',
        poId: 'po-b',
        poLineId: 'li-b',
        materialCode: 'MAT-1',
        batchNumber: 'B-1',
        manufacturingDate: '2026-08-01',
        quantity: 100,
        source: 'typed',
        asnNumber: 'ASN-2026-1'
      }
    ]);
    const perLine = deliveryBatchesByLine(callOff, 'd1');
    expect(perLine).toEqual([
      expect.objectContaining({
        key: 'po-a|li-a',
        line: expect.objectContaining({ poLineId: 'li-a', materialCode: 'MAT-1' }),
        batches: [expect.objectContaining({ batchNumber: 'A-1' })]
      }),
      expect.objectContaining({
        key: 'po-b|li-b',
        line: expect.objectContaining({ poLineId: 'li-b', materialCode: 'MAT-1' }),
        // B-1 already left on a submitted ASN: not open for the next shipment.
        batches: []
      })
    ]);
    expect(deliveryBatchesByLine(callOff, 'd9')).toBeNull();
  });
});

describe('BL-463b — callOffBatchRefusal', () => {
  it('names the line when a batch number or a manufacturing date is missing, even on two lines of the same material', () => {
    const callOff = twoLinesSameMaterial();
    const base = { deliveryId: 'd1', deliveryNo: 1, lines: lines(callOff), today: '2026-08-31' };

    expect(
      callOffBatchRefusal({
        ...base,
        batches: [
          line('po-a', 'li-a', { quantity: 200 }),
          line('po-b', 'li-b', { batchNumber: '' })
        ]
      })
    ).toMatchObject({ code: 'BATCH_NUMBER_REQUIRED', lineNo: 2, materialCode: 'MAT-1' });

    expect(
      callOffBatchRefusal({
        ...base,
        batches: [
          line('po-a', 'li-a', { quantity: 200 }),
          line('po-b', 'li-b', { manufacturingDate: '' })
        ]
      })
    ).toMatchObject({ code: 'BATCH_MFG_REQUIRED', lineNo: 2, materialCode: 'MAT-1' });
  });

  it('accepts a lower quantity per line and refuses more than the line still has open', () => {
    const callOff = twoLinesSameMaterial();
    const base = { deliveryId: 'd1', deliveryNo: 1, lines: lines(callOff), today: '2026-08-31' };
    expect(
      callOffBatchRefusal({
        ...base,
        batches: [line('po-a', 'li-a', { quantity: 150 }), line('po-b', 'li-b', { quantity: 100 })]
      })
    ).toBeNull();
    expect(
      callOffBatchRefusal({
        ...base,
        batches: [line('po-a', 'li-a', { quantity: 201 }), line('po-b', 'li-b', { quantity: 100 })]
      })
    ).toMatchObject({ code: 'BATCH_OVER_LINE', lineNo: 1, sum: 201, cap: 200 });
  });

  it('a line that left in full takes no more batch data; the other line does', () => {
    /** @type {CallOffBatch} */
    const left = {
      deliveryId: 'd1',
      poId: 'po-a',
      poLineId: 'li-a',
      materialCode: 'MAT-1',
      batchNumber: 'A-1',
      manufacturingDate: '2026-08-01',
      quantity: 200,
      source: 'typed',
      asnNumber: 'ASN-2026-1'
    };
    const { asnNumber: _left, ...open } = left;
    const rest = { ...open, poId: 'po-b', poLineId: 'li-b', quantity: 100 };
    const callOff = twoLinesSameMaterial([left]);
    /** @param {unknown[]} batches */
    const refused = (batches) =>
      callOffBatchRefusal({
        deliveryNo: 1,
        lines: lines(callOff),
        storedBatches: [left],
        batches,
        today: '2026-08-31'
      });
    expect(refused([rest])).toBeNull();
    expect(refused([])).toMatchObject({ code: 'BATCH_REQUIRED', lineNo: 2 });
    const delivery = /** @type {NonNullable<CallOff['deliveries']>[number]} */ (
      callOff.deliveries?.[0]
    );
    expect(deliveryHasBatchData(callOff, delivery, 'd1')).toBe(false);
    expect(deliveryHasBatchData(twoLinesSameMaterial([left, rest]), delivery, 'd1')).toBe(true);
  });

  it('an ASN takes the batch it names first, and ships what it says even above the batches', () => {
    const base = {
      deliveryId: 'd1',
      poId: 'po-a',
      poLineId: 'li-a',
      materialCode: 'MAT-1',
      manufacturingDate: '2026-08-01',
      source: /** @type {const} */ ('typed')
    };
    const two = [
      { ...base, batchNumber: 'A-1', quantity: 100 },
      { ...base, batchNumber: 'A-2', quantity: 100 }
    ];
    /** @param {number} shippedQty */
    const after = (shippedQty) =>
      batchesShippedOn(two, 'd1', {
        asnNumber: 'ASN-1',
        lineItems: [{ materialCode: 'MAT-1', shippedQty, lotNumber: 'A-2' }]
      }).map((b) => [b.batchNumber, b.quantity, b.asnNumber]);
    expect(after(100)).toEqual([
      ['A-1', 100, undefined],
      ['A-2', 100, 'ASN-1']
    ]);
    expect(after(250)).toEqual([
      ['A-1', 150, 'ASN-1'],
      ['A-2', 100, 'ASN-1']
    ]);
  });
});
