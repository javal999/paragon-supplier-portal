// ────────────────────────────────────────────────────────────────────────────
// BL-463a (CLO-4 BR-06) — the ASN check against its call-off still warns and
// still does not block. It warns on any date that differs and on any quantity
// above the agreed one; on a lower quantity only once the ASN is marked final.
// AC-6 and BR-06.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
/** @import { ASN, CallOff } from '../data/types' */
/** @import { AsnForCallOffCheck } from './callOffRules' */
import { callOffWarnings } from './callOffRules';
import { hubSettingsStore } from './hubSettingsStore';

beforeEach(() => hubSettingsStore.reset());

/** @type {CallOff} */
const CALL_OFF = {
  id: 'co-t-463a',
  callOffNumber: 'CO-T-463A',
  poId: 'po-t',
  poNumber: 'PO-T-1',
  poLineId: 'li-t1',
  supplierId: 'sup-t',
  supplierName: 'Sample Supplier',
  materialCode: 'MAT-A',
  description: 'Material A',
  uom: 'PCS',
  unitPrice: 1,
  currency: 'IDR',
  quantity: 2000,
  needDate: '2026-10-10',
  type: 'forecast',
  status: 'Confirmed',
  confirmation: {
    kind: 'confirm',
    deliveries: [{ quantity: 2000, date: '2026-10-10' }],
    confirmedAt: '2026-10-01T03:00:00.000Z',
    approval: 'auto'
  },
  dispatches: [],
  notes: []
};

/**
 * @param {number} qty
 * @param {string} [eta]
 * @param {Partial<AsnForCallOffCheck>} [extra]
 * @returns {AsnForCallOffCheck}
 */
const asnOf = (qty, eta = '2026-10-10', extra = {}) => ({
  asnNumber: '',
  eta,
  shipDate: '2026-10-08',
  poReference: 'PO-T-1',
  callOffId: CALL_OFF.id,
  lineItems: [{ materialCode: 'MAT-A', shippedQty: qty }],
  ...extra
});

/**
 * @param {string} asnNumber
 * @param {number} qty
 * @param {string} shipDate
 * @returns {ASN}
 */
const shipped = (asnNumber, qty, shipDate) => ({
  asnNumber,
  supplierId: 'sup-t',
  poReference: 'PO-T-1',
  status: 'Submitted',
  carrier: 'c',
  trackingNumber: 't',
  eta: shipDate,
  shipDate,
  details: {
    originCity: '',
    destinationWarehouse: '',
    totalCartons: 0,
    grossWeightKg: 0,
    temperatureRequirement: ''
  },
  lineItems: [
    { materialCode: 'MAT-A', description: '', orderedQty: 0, shippedQty: qty, lotNumber: 'L' }
  ],
  callOffId: CALL_OFF.id
});

describe('AC-6 · an ASN of 1,000 for a call-off of 2,000 gives no warning unless marked final', () => {
  it('AC-6: 1,000 of 2,000 gives no warning, and marked final it warns qtyUnder', () => {
    expect(callOffWarnings(CALL_OFF, [], asnOf(1000))).toEqual([]);
    expect(
      callOffWarnings(CALL_OFF, [], asnOf(1000, '2026-10-10', { callOffFinal: true }))
    ).toEqual([
      {
        kind: 'qtyUnder',
        detail: { callOffNumber: 'CO-T-463A', shipped: 1000, agreed: 2000, pct: 50 }
      }
    ]);
    // Known-bad: the same short quantity with an earlier ASN already shipped
    // still adds up to less than the agreed total only on the final ASN.
    expect(
      callOffWarnings(CALL_OFF, [shipped('ASN-1', 500, '2026-10-01')], asnOf(500, '2026-10-10'))
    ).toEqual([]);
  });
});

describe('CLO-4 BR-06 · any quantity above and any differing date warns, with no allowance', () => {
  it('one unit above the agreed total warns qtyOver, with the figures and no allowance', () => {
    expect(callOffWarnings(CALL_OFF, [], asnOf(2001))).toEqual([
      {
        kind: 'qtyOver',
        detail: { callOffNumber: 'CO-T-463A', shipped: 2001, agreed: 2000, pct: 0.05 }
      }
    ]);
  });

  it('any date that differs warns: one day later is late, one day earlier is early', () => {
    expect(callOffWarnings(CALL_OFF, [], asnOf(2000, '2026-10-11'))).toEqual([
      {
        kind: 'late',
        detail: { callOffNumber: 'CO-T-463A', eta: '2026-10-11', agreedDate: '2026-10-10', days: 1 }
      }
    ]);
    expect(callOffWarnings(CALL_OFF, [], asnOf(2000, '2026-10-09'))).toEqual([
      {
        kind: 'early',
        detail: { callOffNumber: 'CO-T-463A', eta: '2026-10-09', agreedDate: '2026-10-10', days: 1 }
      }
    ]);
  });
});
