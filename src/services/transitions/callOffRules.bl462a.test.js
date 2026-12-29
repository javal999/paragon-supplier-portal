// ────────────────────────────────────────────────────────────────────────────
// BL-462a (task 13A, CLO-3) — several deliveries in one call-off:
//   · AC-2 — an answer that equals the released deliveries, each with its date
//            and quantity, is accepted at once; any other waits for the planner.
//   · AC-3 — 3 deliveries are accepted; deliveries that do not add up to the
//            confirmed quantity are refused.
//   · AC-6 — 2 deliveries, 1 on time and 1 late: OTIF counts the call-off as
//            missed.
// ────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
/** @import { ASN, CallOff } from '../data/types' */
/** @import { ReceiptEvent } from './callOffRules' */
import {
  callOffOtif,
  callOffWarnings,
  checkTolerance,
  deliveryResults,
  proposedDeliveries
} from './callOffRules';

const LINE = {
  poId: 'po-007',
  poNumber: 'PO-2025-00107',
  poLineId: 'li-007a',
  materialCode: 'PK-PETB-8801',
  quantity: 1000
};

/** @type {CallOff} */
const singleCallOff = {
  id: 'co-t-462a-1',
  callOffNumber: 'CO-T-462A-1',
  poId: 'po-007',
  poNumber: 'PO-2025-00107',
  poLineId: 'li-007a',
  supplierId: 'sup-007',
  supplierName: 'PT Sample Packaging Indonesia',
  materialCode: 'PK-PETB-8801',
  description: 'PET bottle',
  uom: 'PCS',
  unitPrice: 1600,
  currency: 'IDR',
  quantity: 1000,
  needDate: '2027-01-12',
  type: 'forecast',
  status: 'Awaiting Confirmation',
  releasedAt: '2026-12-29T02:00:00.000Z',
  dispatches: [],
  notes: []
};

const TWO_DELIVERIES = [
  { quantity: 1000, date: '2027-01-12', lines: [{ ...LINE, quantity: 1000 }] },
  { quantity: 1000, date: '2027-01-14', lines: [{ ...LINE, quantity: 1000 }] }
];

/** @type {CallOff} */
const twoDeliveryCallOff = {
  ...singleCallOff,
  id: 'co-t-462a-2',
  callOffNumber: 'CO-T-462A-2',
  quantity: 2000,
  needDate: '2027-01-12',
  status: 'Confirmed',
  deliveries: TWO_DELIVERIES,
  confirmation: {
    kind: 'confirm',
    deliveries: TWO_DELIVERIES,
    confirmedAt: '2026-12-30T03:00:00.000Z',
    approval: 'auto'
  }
};

/** @returns {ASN['lineItems']} */
const asnLines = () => [
  {
    materialCode: 'PK-PETB-8801',
    description: 'PET bottle',
    orderedQty: 1000,
    shippedQty: 1000,
    lotNumber: 'LOT-462A',
    uom: 'PCS'
  }
];

describe('AC-2 · an answer equal to the released deliveries is accepted at once', () => {
  it('AC-2: 1,000 on 12 January and 1,000 on 14 January accept 2 ASNs, 1 for each, with no Mismatch', () => {
    // Confirm as requested returns the released deliveries, each with its date
    // and quantity, not one delivery for the whole call-off.
    expect(proposedDeliveries(twoDeliveryCallOff, 'confirm', {})).toEqual({
      deliveries: TWO_DELIVERIES
    });
    const check = checkTolerance(twoDeliveryCallOff, [
      { quantity: 1000, date: '2027-01-12' },
      { quantity: 1000, date: '2027-01-14' }
    ]);
    expect(check.within).toBe(true);
    expect(check.findings).toEqual([{ kind: 'asRequested', needsApproval: false }]);

    // Any other answer waits for the planner.
    const late = checkTolerance(twoDeliveryCallOff, [
      { quantity: 1000, date: '2027-01-12' },
      { quantity: 1000, date: '2027-01-15' }
    ]);
    expect(late.within).toBe(false);
    expect(late.findings.some((f) => f.needsApproval)).toBe(true);

    // One ASN per delivery, each naming its own delivery: neither warns.
    /** @type {ASN} */
    const asn1 = {
      asnNumber: 'ASN-462A-1',
      supplierId: 'sup-007',
      poReference: 'PO-2025-00107',
      status: 'Submitted',
      carrier: 'c',
      trackingNumber: 't',
      eta: '2027-01-12',
      shipDate: '2027-01-10',
      details: {
        originCity: '',
        destinationWarehouse: '',
        totalCartons: 0,
        grossWeightKg: 0,
        temperatureRequirement: ''
      },
      lineItems: asnLines(),
      callOffId: twoDeliveryCallOff.id,
      deliveryId: 'd1'
    };
    /** @type {ASN} */
    const asn2 = {
      ...asn1,
      asnNumber: 'ASN-462A-2',
      eta: '2027-01-14',
      deliveryId: 'd2'
    };
    expect(callOffWarnings(twoDeliveryCallOff, [asn1, asn2], asn1)).toEqual([]);
    expect(callOffWarnings(twoDeliveryCallOff, [asn1, asn2], asn2)).toEqual([]);
  });
});

describe('AC-3 · 3 deliveries are accepted; deliveries that do not add up are refused', () => {
  it('AC-3: 3 deliveries are accepted, and deliveries that do not add up to the confirmed quantity are refused', () => {
    expect(
      proposedDeliveries(singleCallOff, 'partial', {
        deliveries: [
          { quantity: 400, date: '2027-01-12' },
          { quantity: 300, date: '2027-01-14' },
          { quantity: 300, date: '2027-01-16' }
        ]
      })
    ).toEqual({
      deliveries: [
        { quantity: 400, date: '2027-01-12' },
        { quantity: 300, date: '2027-01-14' },
        { quantity: 300, date: '2027-01-16' }
      ]
    });
    // 400 + 300 does not add up to the 1,000 requested.
    expect(
      proposedDeliveries(singleCallOff, 'partial', {
        deliveries: [
          { quantity: 400, date: '2027-01-12' },
          { quantity: 300, date: '2027-01-14' }
        ]
      })
    ).toEqual({ refusal: 'splitTotal' });
    // Known-good: the same two dates adding up to 1,000 are accepted.
    expect(
      proposedDeliveries(singleCallOff, 'partial', {
        deliveries: [
          { quantity: 400, date: '2027-01-12' },
          { quantity: 600, date: '2027-01-14' }
        ]
      })
    ).toEqual({
      deliveries: [
        { quantity: 400, date: '2027-01-12' },
        { quantity: 600, date: '2027-01-14' }
      ]
    });
  });
});

describe('AC-6 · a call-off counts in OTIF only when all its deliveries are on time and in full', () => {
  it('AC-6: 2 deliveries, 1 on time and 1 late: OTIF counts the call-off as missed', () => {
    /** @type {ReceiptEvent[]} */
    const receipts = [
      {
        ref: 'GR-462A-1',
        supplierId: 'sup-007',
        materialCode: 'PK-PETB-8801',
        date: '2027-01-12',
        quantity: 1000
      },
      {
        ref: 'GR-462A-2',
        supplierId: 'sup-007',
        materialCode: 'PK-PETB-8801',
        date: '2027-01-15',
        quantity: 1000
      }
    ];
    const results = deliveryResults([twoDeliveryCallOff], receipts, [], '2027-01-20T00:00:00.000Z');
    expect(results.map((r) => r.timing)).toEqual(['onTime', 'late']);
    expect(callOffOtif(twoDeliveryCallOff.id, results)).toBe(0);

    // Known-good control: both on time and in full → met.
    const onTime = deliveryResults(
      [twoDeliveryCallOff],
      [receipts[0], { ...receipts[1], ref: 'GR-462A-2B', date: '2027-01-14' }],
      [],
      '2027-01-20T00:00:00.000Z'
    );
    expect(callOffOtif(twoDeliveryCallOff.id, onTime)).toBe(1);
  });
});
