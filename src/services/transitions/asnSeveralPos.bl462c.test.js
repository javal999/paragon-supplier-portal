// ────────────────────────────────────────────────────────────────────────────
// BL-462c (CLO-3 BR-04, BR-05, task 13C) — the pure rules for one ASN over
// several POs: which lines belong to a PO, each PO's sequence, the sums by PO
// AND material, the receipt comparison of one PO, and the batch pairing per PO.
// ────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { asnLinesForPo, asnPoSequences } from './fulfilmentRules/asnPo';
import { asnSequenceRead } from './fulfilmentRules/asnSequence';
import {
  asnMaterialQty,
  compareReceipt,
  openQtyForLine,
  openValueForLine
} from './fulfilmentRules';
import { asnBatchChanges } from './asnBatchChange';
import { batchesShippedOn, oneRowPerBatch } from './callOffBatches';
/** @import { ASN, PurchaseOrder } from '../data/types' */

const PO_A = 'PO-2025-00107';
const PO_B = 'PO-2026-00124';
const MAT = 'PK-PETB-8801';

/** @param {Partial<ASN>} [over] @returns {ASN} */
const multiAsn = (over = {}) => ({
  asnNumber: 'ASN-13C-1',
  supplierId: 'sup-007',
  poReference: PO_A,
  status: 'Submitted',
  carrier: 'Sample Courier',
  trackingNumber: 'TRK-1',
  eta: '2026-09-10',
  sequence: '4',
  sequences: [
    { poNumber: PO_A, sequence: '4' },
    { poNumber: PO_B, sequence: '5' }
  ],
  details: {
    originCity: 'Surabaya, ID',
    destinationWarehouse: 'NDC Jatake 6, Tangerang',
    totalCartons: 1,
    grossWeightKg: 1,
    temperatureRequirement: 'Ambient'
  },
  lineItems: [
    {
      materialCode: MAT,
      description: 'PET bottle',
      orderedQty: 1200,
      shippedQty: 1200,
      lotNumber: 'LOT-A',
      poReference: PO_A
    },
    {
      materialCode: MAT,
      description: 'PET bottle',
      orderedQty: 800,
      shippedQty: 800,
      lotNumber: 'LOT-B',
      poReference: PO_B
    }
  ],
  ...over
});

/** @param {string} poNumber @returns {Pick<PurchaseOrder, 'poNumber'>} */
const po = (poNumber) => ({ poNumber });

describe('asnLinesForPo — the one function that says which lines belong to a PO', () => {
  it('a one-PO ASN keeps all its lines on its header PO', () => {
    const asn = multiAsn({
      sequences: undefined,
      lineItems: [
        { materialCode: MAT, description: 'PET', orderedQty: 10, shippedQty: 10, lotNumber: 'L1' }
      ]
    });
    expect(asnLinesForPo(asn, PO_A)).toHaveLength(1);
    expect(asnLinesForPo(asn, PO_B)).toHaveLength(0);
  });

  it('a several-PO ASN gives each PO its own lines, same material included', () => {
    const asn = multiAsn();
    expect(asnLinesForPo(asn, PO_A).map((l) => l.shippedQty)).toEqual([1200]);
    expect(asnLinesForPo(asn, PO_B).map((l) => l.shippedQty)).toEqual([800]);
  });
});

describe('asnPoSequences — one sequence per PO from one function', () => {
  it('reads the stored sequence of each PO', () => {
    expect(asnPoSequences(multiAsn())).toEqual([
      { poNumber: PO_A, sequence: '4' },
      { poNumber: PO_B, sequence: '5' }
    ]);
  });

  it('a one-PO ASN reads its header sequence and nothing else', () => {
    const asn = multiAsn({ sequences: undefined });
    expect(asnPoSequences(asn)).toEqual([{ poNumber: PO_A, sequence: '4' }]);
  });

  it('assigns one distinct sequence per PO from the next free number', () => {
    expect(asnPoSequences(multiAsn({ sequence: undefined, sequences: undefined }), '4')).toEqual([
      { poNumber: PO_A, sequence: '4' },
      { poNumber: PO_B, sequence: '5' }
    ]);
  });
});

describe('the sums by PO AND material', () => {
  it('asnMaterialQty sums one material of one PO only', () => {
    const lines = multiAsn().lineItems.map((l) => ({
      materialCode: l.materialCode,
      shippedQty: l.shippedQty,
      poReference: l.poReference
    }));
    expect(asnMaterialQty(lines, MAT, PO_A)).toBe(1200);
    expect(asnMaterialQty(lines, MAT, PO_B)).toBe(800);
  });

  it('openQtyForLine takes off only the PO lines of a several-PO ASN', () => {
    const asn = multiAsn();
    const line = { materialCode: MAT, quantity: 5000, confirmedQty: 5000 };
    expect(openQtyForLine(po(PO_A), line, [asn])).toBe(3800);
    expect(openQtyForLine(po(PO_B), line, [asn])).toBe(4200);
  });

  it('openValueForLine counts only the PO lines of a several-PO ASN', () => {
    const asn = multiAsn();
    const line = { materialCode: MAT, unitPrice: 10, valueLimit: 100_000 };
    expect(openValueForLine(po(PO_A), line, [asn])).toBe(100_000 - 1200 * 10);
    expect(openValueForLine(po(PO_B), line, [asn])).toBe(100_000 - 800 * 10);
  });
});

describe('compareReceipt — a receipt of one PO compares with that PO part of the ASN', () => {
  /** @param {string} poNumber @param {number} received */
  const grOf = (poNumber, received) => ({
    poNumber,
    asnNumber: 'ASN-13C-1',
    status: /** @type {const} */ ('Approved'),
    inspectionResults: [
      {
        materialCode: MAT,
        description: 'PET bottle',
        qtyExpected: received,
        qtyReceived: received,
        qtyAccepted: received,
        qtyRejected: 0,
        visualCheck: /** @type {const} */ ('Pass'),
        packagingCheck: /** @type {const} */ ('Pass')
      }
    ]
  });

  it('PO A receipt of 1,200 is exact against 1,200, not short against 2,000', () => {
    const out = compareReceipt(grOf(PO_A, 1200), multiAsn());
    expect(out.map((l) => [l.shipped, l.received, l.qtyOutcome])).toEqual([[1200, 1200, 'exact']]);
  });

  it('PO B receipt of 800 is exact against 800', () => {
    const out = compareReceipt(grOf(PO_B, 800), multiAsn());
    expect(out.map((l) => [l.shipped, l.received, l.qtyOutcome])).toEqual([[800, 800, 'exact']]);
  });
});

describe('batch pairing per PO', () => {
  /** @param {string} poId @param {string} batchNumber @param {number} quantity */
  const batch = (poId, batchNumber, quantity) => ({
    deliveryId: 'd1',
    poId,
    poLineId: poId === 'po-007' ? 'li-007a' : 'li-024a',
    materialCode: MAT,
    batchNumber,
    manufacturingDate: '2026-08-10',
    quantity,
    source: /** @type {const} */ ('typed')
  });

  it('oneRowPerBatch keeps the same material and batch number on 2 POs as 2 rows', () => {
    const rows = oneRowPerBatch([
      batch('po-007', 'LOT-SAME', 1200),
      batch('po-024', 'LOT-SAME', 800)
    ]);
    expect(rows.map((r) => [r.poId, r.batchNumber, r.quantity])).toEqual([
      ['po-007', 'LOT-SAME', 1200],
      ['po-024', 'LOT-SAME', 800]
    ]);
  });

  it('batchesShippedOn takes the quantity of the line’s own PO, not the other PO’s batch', () => {
    const batches = [batch('po-007', 'LOT-1', 1200), batch('po-024', 'LOT-1', 800)];
    const asn = {
      asnNumber: 'ASN-13C-1',
      poReference: PO_A,
      lineItems: [
        { materialCode: MAT, shippedQty: 800, lotNumber: 'LOT-1', poReference: PO_B },
        { materialCode: MAT, shippedQty: 1200, lotNumber: 'LOT-1', poReference: PO_A }
      ]
    };
    /** @param {string} poId */
    const poNumberOf = (poId) => (poId === 'po-007' ? PO_A : poId === 'po-024' ? PO_B : undefined);
    const out = batchesShippedOn(batches, 'd1', asn, poNumberOf);
    expect(out.map((b) => [b.poId, b.quantity, b.asnNumber])).toEqual([
      ['po-007', 1200, 'ASN-13C-1'],
      ['po-024', 800, 'ASN-13C-1']
    ]);
  });

  it('asnBatchChanges pairs a changed batch with its own PO’s batch data', () => {
    const stored = [
      {
        poReference: PO_A,
        materialCode: MAT,
        batchNumber: 'LOT-A',
        manufacturingDate: '2026-08-10'
      },
      {
        poReference: PO_B,
        materialCode: MAT,
        batchNumber: 'LOT-B',
        manufacturingDate: '2026-08-10'
      }
    ];
    const lines = [
      {
        materialCode: MAT,
        lotNumber: 'LOT-A',
        poReference: PO_A,
        manufacturingDate: '2026-08-10'
      },
      {
        materialCode: MAT,
        lotNumber: 'LOT-A',
        poReference: PO_B,
        manufacturingDate: '2026-08-10',
        batchChangeReason: 'LOT-B is damaged'
      }
    ];
    const { changes, missingReason } = asnBatchChanges(lines, stored);
    expect(missingReason).toEqual([]);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({
      lineIndex: 1,
      poReference: PO_B,
      oldBatch: { batchNumber: 'LOT-B' },
      newBatch: { batchNumber: 'LOT-A' },
      reason: 'LOT-B is damaged'
    });
  });
});

describe('asnSequenceRead — one sequence per PO, one PO per sequence', () => {
  const base = {
    sequences: [
      { poNumber: PO_A, sequence: '4' },
      { poNumber: PO_B, sequence: '5' }
    ],
    poReference: PO_A,
    externalId: 'SJ-13C',
    deliveryDate: '2026-09-10',
    lines: [
      { materialCode: MAT, poReference: PO_A },
      { materialCode: MAT, poReference: PO_B }
    ]
  };

  it('a several-PO ASN with one sequence per PO passes', () => {
    const read = asnSequenceRead(base);
    expect(read.ok).toBe(true);
    expect(read.lines).toEqual([]);
  });

  it('the same PO on one sequence stays: a line of another PO in PO A’s sequence is refused', () => {
    const read = asnSequenceRead({
      ...base,
      sequences: [{ poNumber: PO_A, sequence: '4' }],
      lines: [
        { materialCode: MAT, poReference: PO_A },
        { materialCode: MAT, poReference: PO_B }
      ]
    });
    expect(read.ok).toBe(false);
    expect(read.lines).toMatchObject([{ code: 'po', value: PO_B, expected: PO_A }]);
  });

  it('a peer on the same sequence and PO is already used; on another PO it is refused', () => {
    /** @param {string} poReference */
    const peer = (poReference) => ({
      asnNumber: 'ASN-OLD',
      sequence: '5',
      poReference,
      eta: '2026-09-10',
      externalId: 'SJ-13C'
    });
    expect(asnSequenceRead({ ...base, peers: [peer(PO_B)] }).alreadyUsedBy).toBe('ASN-OLD');
    const otherPo = asnSequenceRead({ ...base, peers: [peer('PO-X')] });
    expect(otherPo.ok).toBe(false);
    expect(otherPo.lines[0]).toMatchObject({ code: 'po', value: PO_B, expected: 'PO-X' });
  });
});
