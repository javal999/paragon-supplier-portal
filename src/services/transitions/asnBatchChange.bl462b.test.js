// ────────────────────────────────────────────────────────────────────────────
// BL-462b (CLO-4 BR-04, task 13B) — the one pure rule a changed batch on an
// ASN answers to: the ASN's batches against the call-off's stored batch data.
// The old batch comes from the stored batch data, never from the payload.
// ────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import {
  asnBatchChanges,
  batchChangeRefusalMessage,
  batchReasonsOnLines,
  inheritBatchDates
} from './asnBatchChange';

const STORED = [
  {
    materialCode: 'MAT-1',
    batchNumber: 'B-1',
    manufacturingDate: '2026-08-01',
    expiryDate: '2027-08-01'
  },
  {
    materialCode: 'MAT-1',
    batchNumber: 'B-2',
    manufacturingDate: '2026-08-02',
    expiryDate: '2027-08-02'
  }
];

/**
 * @param {Record<string, unknown>} [over]
 */
const line = (over = {}) => ({
  materialCode: 'MAT-1',
  lotNumber: 'B-1',
  manufacturingDate: '2026-08-01',
  expiryDate: '2027-08-01',
  ...over
});

describe('BL-462b — asnBatchChanges: a changed batch needs a reason', () => {
  it('AC-2: the batch data’s own batches are no change; a lower quantity is a short shipment, not a change', () => {
    const { changes, missingReason } = asnBatchChanges(
      [
        line({ lotNumber: 'B-1', manufacturingDate: '2026-08-01', expiryDate: '2027-08-01' }),
        line({ lotNumber: 'B-2', manufacturingDate: '2026-08-02', expiryDate: '2027-08-02' })
      ],
      STORED
    );
    expect(changes).toEqual([]);
    expect(missingReason).toEqual([]);
  });

  it('AC-2: the same batch with an edited expiry date or a lower quantity is not a changed batch', () => {
    const { changes } = asnBatchChanges(
      [line({ expiryDate: '2027-12-31', shippedQty: 500 })],
      STORED
    );
    expect(changes).toEqual([]);
  });

  it('AC-2: another batch number is a change; the old batch is the stored batch data, unaffected by any payload field', () => {
    const { changes, missingReason } = asnBatchChanges(
      [
        line({
          lotNumber: 'B-9',
          manufacturingDate: '2026-08-05',
          expiryDate: '2027-09-01',
          oldBatch: { batchNumber: 'B-2' },
          oldBatchNumber: 'B-2'
        })
      ],
      STORED
    );
    expect(changes).toEqual([
      {
        lineIndex: 0,
        materialCode: 'MAT-1',
        oldBatch: {
          batchNumber: 'B-1',
          manufacturingDate: '2026-08-01',
          expiryDate: '2027-08-01'
        },
        newBatch: {
          batchNumber: 'B-9',
          manufacturingDate: '2026-08-05',
          expiryDate: '2027-09-01'
        },
        reason: ''
      }
    ]);
    expect(missingReason).toHaveLength(1);
  });

  it('AC-2: a reason on the changed line satisfies it; a paired batch pairs by number first, then by stored order', () => {
    const { changes, missingReason } = asnBatchChanges(
      [
        line({ lotNumber: 'B-1' }),
        line({
          lotNumber: 'B-9',
          manufacturingDate: '2026-08-02',
          expiryDate: '2027-08-02',
          batchChangeReason: 'B-2 is held back by quality'
        })
      ],
      STORED
    );
    expect(missingReason).toEqual([]);
    expect(changes).toEqual([
      expect.objectContaining({
        lineIndex: 1,
        oldBatch: expect.objectContaining({ batchNumber: 'B-2' }),
        newBatch: expect.objectContaining({ batchNumber: 'B-9' }),
        reason: 'B-2 is held back by quality'
      })
    ]);
  });

  it('AC-2: an ASN batch the stored data does not have left over is a change with no old batch', () => {
    const one = [STORED[0]];
    const { changes, missingReason } = asnBatchChanges(
      [
        line({ lotNumber: 'B-1' }),
        line({
          lotNumber: 'B-9',
          manufacturingDate: '2026-08-01',
          expiryDate: '2027-08-01'
        })
      ],
      one
    );
    expect(changes).toHaveLength(1);
    expect(changes[0].oldBatch).toBeNull();
    expect(changes[0].newBatch.batchNumber).toBe('B-9');
    expect(missingReason).toHaveLength(1);
  });

  it('a reason recorded on the draft stands for the same change when the line is sent again without one', () => {
    const first = asnBatchChanges([line({ lotNumber: 'B-9' })], STORED);
    const recorded = [{ ...first.changes[0], reason: 'Only B-9 is ready', lineIndex: undefined }];
    const again = asnBatchChanges([line({ lotNumber: 'B-9' })], STORED, recorded);
    expect(again.missingReason).toEqual([]);
    expect(again.changes[0].reason).toBe('Only B-9 is ready');
  });

  it('the refusal text names the line, the material, the old batch and the new batch', () => {
    const { missingReason } = asnBatchChanges([line({ lotNumber: 'B-9' })], STORED);
    const text = batchChangeRefusalMessage(missingReason[0]);
    expect(text).toMatch(
      /^BATCH_CHANGE_REASON_REQUIRED: line 1 \(MAT-1\) changes batch B-1 \(made 2026-08-01, expires 2027-08-01\) to B-9 \(made 2026-08-01, expires 2027-08-01\) — give a reason$/
    );
  });
});

describe('BL-462b — inheritBatchDates: a date the ASN leaves blank is the batch data’s', () => {
  it('fills a blank manufacturing date and expiry from the stored batch of the same number', () => {
    const [filled] = inheritBatchDates([line({ manufacturingDate: '', expiryDate: '' })], STORED);
    expect(filled).toMatchObject({
      manufacturingDate: '2026-08-01',
      expiryDate: '2027-08-01'
    });
  });

  it('a date the ASN gives stays; a batch the stored data does not have is untouched', () => {
    const [own, other] = inheritBatchDates(
      [
        line({ manufacturingDate: '2026-07-01', expiryDate: '2028-01-01' }),
        line({ lotNumber: 'B-9', manufacturingDate: '', expiryDate: '' })
      ],
      STORED
    );
    expect(own).toMatchObject({ manufacturingDate: '2026-07-01', expiryDate: '2028-01-01' });
    expect(other.manufacturingDate).toBe('');
    expect(other.expiryDate).toBe('');
  });
});

describe('BL-462b — batchReasonsOnLines', () => {
  it('gives a merged line the reason its entered line named (same material and batch number)', () => {
    const merged = batchReasonsOnLines(
      [line({ lotNumber: 'B-9' }), line({ lotNumber: 'B-1' })],
      [
        {
          materialCode: 'MAT-1',
          batchNumber: 'B-9',
          batchChangeReason: 'Only B-9 is ready'
        }
      ]
    );
    expect(merged[0].batchChangeReason).toBe('Only B-9 is ready');
    expect(merged[1].batchChangeReason).toBeUndefined();
  });
});
