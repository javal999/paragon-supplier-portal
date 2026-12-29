// ─────────────────────────────────────────────────────────────────────────────
// BL-464 (task 14, CLO-5 BR-01, BR-02) — a series of call-offs allocated over
// the open PO lines in date order: each call-off uses what the earlier ones of
// the same series leave; what no open PO covers is missing; a call-off no
// open PO covers is not created and one covered in part is created for the
// covered part only.
// ─────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { allocateCallOffSeries, generateCallOffSeries } from './callOffRules';
import { purchaseOrderStore } from '../data/mock/stores/purchaseOrderStore';
import { callOffStore } from '../data/mock/stores/callOffStore';
/** @import { POLineItem, PurchaseOrder } from '../data/types' */

const SUP = 'sup-007';
const MAT = 'PK-PETB-8801';
const PO_A = 'po-007';
const PO_B = 'po-024';
const PO_NO_A = 'PO-2025-00107';
const PO_NO_B = 'PO-2026-00124';

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
});

/** @param {string} id @returns {PurchaseOrder} */
const fixturePo = (id) => {
  const row = purchaseOrderStore.get(id);
  if (!row) throw new Error(`fixture ${id}`);
  return row;
};

/** @param {PurchaseOrder} po @param {number} quantity @returns {POLineItem} */
const lineWith = (po, quantity) => ({ ...po.lineItems[0], quantity });

/**
 * PO A (older, order date 2026-01-01) and PO B (2026-02-01), both sup-007 ×
 * PK-PETB-8801, with the given quantities left and no call-offs.
 * @param {number} a
 * @param {number} b
 * @returns {PurchaseOrder[]}
 */
const twoPos = (a, b) => [
  {
    ...fixturePo(PO_A),
    poNumber: PO_NO_A,
    orderDate: '2026-01-01',
    lineItems: [lineWith(fixturePo(PO_A), a)]
  },
  {
    ...fixturePo(PO_B),
    poNumber: PO_NO_B,
    orderDate: '2026-02-01',
    lineItems: [lineWith(fixturePo(PO_B), b)]
  }
];

/** @param {number} totalQty @param {number} qtyPerCallOff */
const rowsFor = (totalQty, qtyPerCallOff) =>
  generateCallOffSeries({
    totalQty,
    qtyPerCallOff,
    cadence: 'weekly',
    firstNeedDate: '2027-01-05'
  });

/** @param {readonly PurchaseOrder[]} pos */
const allocate = (pos) =>
  allocateCallOffSeries({
    rows: rowsFor(5000, 2000),
    pos,
    callOffs: [],
    supplierId: SUP,
    materialCode: MAT
  });

describe('BL-464 · a series allocated over the open PO lines', () => {
  it('AC-1: total 5,000 at 2,000 weekly from 5 Jan 2027 gives 2,000, 2,000 and 1,000 for 5, 12 and 19 January', () => {
    const plan = allocate(twoPos(30000, 30000));
    expect(plan.rows.map((r) => [r.date, r.quantity, r.created])).toEqual([
      ['2027-01-05', 2000, true],
      ['2027-01-12', 2000, true],
      ['2027-01-19', 1000, true]
    ]);
    expect(plan.missing).toBe(0);
  });

  it('AC-2: PO A has 3,000 left and PO B 5,000; the second call-off has 1,000 on A and 1,000 on B', () => {
    const plan = allocate(twoPos(3000, 5000));
    expect(plan.rows.map((r) => r.lines.map((l) => [l.poNumber, l.quantity]))).toEqual([
      [[PO_NO_A, 2000]],
      [
        [PO_NO_A, 1000],
        [PO_NO_B, 1000]
      ],
      [[PO_NO_B, 1000]]
    ]);
    expect(plan.rows.map((r) => r.quantity)).toEqual([2000, 2000, 1000]);
    expect(plan.missing).toBe(0);
  });

  it('AC-3: open POs cover 4,000; the preview has two call-offs of 2,000, 1,000 is missing and no third is created', () => {
    const plan = allocate(twoPos(3000, 1000));
    expect(plan.rows.map((r) => [r.date, r.quantity, r.created])).toEqual([
      ['2027-01-05', 2000, true],
      ['2027-01-12', 2000, true],
      ['2027-01-19', 0, false]
    ]);
    expect(plan.rows[2].requested).toBe(1000);
    expect(plan.rows[2].lines).toEqual([]);
    expect(plan.missing).toBe(1000);
  });

  it('AC-6: open POs cover 4,500; the preview has 2,000, 2,000 and 500, and 500 is not covered', () => {
    const plan = allocate(twoPos(3000, 1500));
    expect(plan.rows.map((r) => [r.date, r.quantity, r.created])).toEqual([
      ['2027-01-05', 2000, true],
      ['2027-01-12', 2000, true],
      ['2027-01-19', 500, true]
    ]);
    expect(plan.rows[2].requested).toBe(1000);
    expect(plan.rows[2].missing).toBe(500);
    expect(plan.rows[2].lines.map((l) => [l.poNumber, l.quantity])).toEqual([[PO_NO_B, 500]]);
    expect(plan.missing).toBe(500);
  });

  it('AC-7: no open PO at all creates nothing and leaves the whole 5,000 missing', () => {
    const plan = allocate([]);
    expect(plan.rows.every((r) => r.created === false)).toBe(true);
    expect(plan.rows.every((r) => r.quantity === 0 && r.lines.length === 0)).toBe(true);
    expect(plan.rows.map((r) => r.requested)).toEqual([2000, 2000, 1000]);
    expect(plan.missing).toBe(5000);
  });
});
