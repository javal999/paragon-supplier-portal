// ─────────────────────────────────────────────────────────────────────────────
// BL-462a (task 13A) — AC-8: CFOT measures each delivery against its own
// released date, not against 1 need date for the whole call-off.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
/** @import { CallOff } from './types' */
import { cfotAggregate } from './performanceRules';

const NOW = '2027-01-20T12:00:00.000Z';

const RELEASED = [
  { quantity: 1000, date: '2027-01-12' },
  { quantity: 1000, date: '2027-01-14' }
];

/**
 * @param {readonly { quantity: number; date: string }[]} confirmed
 * @returns {CallOff}
 */
const callOff = (confirmed) => ({
  id: 'co-bl462a-8',
  callOffNumber: 'CO-BL462A-8',
  poId: 'po-bl462a-8',
  poNumber: 'PO-BL462A-8',
  poLineId: 'li-bl462a-8',
  supplierId: 'sup-bl462a',
  supplierName: 'Sample BL-462a Supplier (illustrative)',
  materialCode: 'PK-PETB-8801',
  description: 'PET bottle',
  uom: 'PCS',
  unitPrice: 1,
  currency: 'IDR',
  quantity: 2000,
  needDate: '2027-01-12',
  type: 'forecast',
  status: 'Confirmed',
  releasedAt: '2027-01-02T02:00:00.000Z',
  deliveries: RELEASED,
  confirmation: {
    kind: 'confirm',
    deliveries: confirmed,
    confirmedAt: '2027-01-05T03:00:00.000Z',
    approval: 'auto'
  },
  dispatches: [],
  notes: []
});

/** @param {readonly { quantity: number; date: string }[]} confirmed */
const cfotPct = (confirmed) => cfotAggregate([callOff(confirmed)], [], 'ytd', NOW).pct;

describe('AC-8 · CFOT measures each delivery against its own released date', () => {
  it('AC-8: 1,000 on 12 January and 1,000 on 14 January, both confirmed as released: CFOT is 100%', () => {
    expect(
      cfotPct([
        { quantity: 1000, date: '2027-01-12' },
        { quantity: 1000, date: '2027-01-14' }
      ])
    ).toBe(100);
  });

  it('AC-8: when the second delivery is confirmed for 15 January, CFOT is 50%', () => {
    expect(
      cfotPct([
        { quantity: 1000, date: '2027-01-12' },
        { quantity: 1000, date: '2027-01-15' }
      ])
    ).toBe(50);
  });
});
