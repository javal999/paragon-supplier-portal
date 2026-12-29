// ────────────────────────────────────────────────────────────────────────────
// BL-462c (task 13C) AC-4 — the goods receipt wizard reads one PO part of a
// several-PO ASN: one source per PO, each with that PO's lines only.
// ────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { sourcesFromAsn } from './utils';
/** @import { ASN } from '@services/data/types' */

const PO_A = 'PO-2025-00107';
const PO_B = 'PO-2026-00124';
const MAT = 'PK-PETB-8801';

/** @param {Partial<ASN>} [over] @returns {ASN} */
const multiAsn = (over = {}) => ({
  asnNumber: 'ASN-13C-20',
  supplierId: 'sup-007',
  supplierName: 'PT Sample Packaging Indonesia',
  poReference: PO_A,
  status: 'Submitted',
  carrier: 'Sample Courier',
  trackingNumber: 'TRK-1',
  eta: '2026-09-10',
  details: {
    originCity: 'PT Sample Packaging Indonesia',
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

describe('BL-462c AC-4 — the goods receipt wizard reads its own PO part of the ASN', () => {
  it('AC-4: a several-PO ASN gives one source per PO, each with that PO’s shipped quantity', () => {
    const sources = sourcesFromAsn(multiAsn());
    expect(sources.map((s) => [s.asnNumber, s.poNumber])).toEqual([
      ['ASN-13C-20', PO_A],
      ['ASN-13C-20', PO_B]
    ]);
    expect(sources.map((s) => s.lines.map((l) => l.qtyExpected))).toEqual([[1200], [800]]);
    expect(new Set(sources.map((s) => s.id)).size).toBe(2);
  });

  it('AC-4: a one-PO ASN keeps its single source id `asn:<number>`, as before', () => {
    const sources = sourcesFromAsn(
      multiAsn({
        lineItems: [
          {
            materialCode: MAT,
            description: 'PET bottle',
            orderedQty: 500,
            shippedQty: 500,
            lotNumber: 'LOT-A'
          }
        ]
      })
    );
    expect(sources).toHaveLength(1);
    expect(sources[0].id).toBe('asn:ASN-13C-20');
    expect(sources[0].poNumber).toBe(PO_A);
    expect(sources[0].lines.map((l) => l.qtyExpected)).toEqual([500]);
  });
});
