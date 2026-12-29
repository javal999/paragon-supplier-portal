// ────────────────────────────────────────────────────────────────────────────
// BL-462c (task 13C) AC-2 — the order summary counts a several-PO ASN under
// each PO it carries lines of, and each order reads its own part of the ASN.
// ────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { asnsForPo } from './orderSummaryModel';
import { asnLinesForPo } from '@services/transitions/fulfilmentRules/asnPo';
/** @import { ASN } from '@services/data/types' */

const PO_A = 'PO-2025-00107';
const PO_B = 'PO-2026-00124';
const MAT = 'PK-PETB-8801';

/** @param {Partial<ASN>} [over] @returns {ASN} */
const multiAsn = (over = {}) => ({
  asnNumber: 'ASN-13C-10',
  supplierId: 'sup-007',
  poReference: PO_A,
  status: 'Submitted',
  carrier: 'Sample Courier',
  trackingNumber: 'TRK-1',
  eta: '2026-09-10',
  details: {
    originCity: 'Surabaya',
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

describe('BL-462c AC-2 — each order reads its own part of the ASN', () => {
  it('AC-2: a several-PO ASN is counted under PO A and PO B, each with its own 1,200 and 800', () => {
    const asn = multiAsn();
    expect(asnsForPo([asn], PO_A).map((a) => a.asnNumber)).toEqual(['ASN-13C-10']);
    expect(asnsForPo([asn], PO_B).map((a) => a.asnNumber)).toEqual(['ASN-13C-10']);
    /** @param {string} po */
    const sum = (po) =>
      asnLinesForPo(asn, po)
        .filter((l) => l.materialCode === MAT)
        .reduce((s, l) => s + l.shippedQty, 0);
    expect(sum(PO_A)).toBe(1200);
    expect(sum(PO_B)).toBe(800);
  });

  it('AC-2: a one-PO ASN is counted under its own PO only, as before', () => {
    const one = multiAsn({
      lineItems: [
        {
          materialCode: MAT,
          description: 'PET bottle',
          orderedQty: 2000,
          shippedQty: 2000,
          lotNumber: 'LOT-A'
        }
      ]
    });
    expect(asnsForPo([one], PO_A)).toHaveLength(1);
    expect(asnsForPo([one], PO_B)).toHaveLength(0);
  });
});
