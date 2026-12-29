// ─────────────────────────────────────────────────────────────────────────────
// BL-475 — the one shared delivery-route function and the rules that read it.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import {
  DOCUMENT_TYPES,
  deliveredOnceCallOffReason,
  poRefusesCallOffs,
  poRoute,
  singleDeliveryActiveAsn,
  singleDeliveryFinished,
  singleDeliveryNotUsed,
  singleDeliveryShortfall,
  switchToSingleRefusal,
  umbrellaRemainingFor
} from './poDeliveryRoute';

/** @param {Record<string, unknown>} [patch] */
const po = (patch = {}) => ({
  id: 'po-x',
  poNumber: 'PO-X',
  status: 'Confirmed',
  documentType: undefined,
  deliveryRoute: undefined,
  lineItems: [
    {
      id: 'li-a',
      materialCode: 'MAT-A',
      description: 'Material A',
      quantity: 15000,
      uom: 'PCS',
      unitPrice: 100,
      confirmedQty: 15000
    },
    {
      id: 'li-b',
      materialCode: 'MAT-B',
      description: 'Material B',
      quantity: 10000,
      uom: 'PCS',
      unitPrice: 100,
      confirmedQty: 10000
    }
  ],
  ...patch
});

describe('poRoute — the one shared route function', () => {
  it('mrp and directMaterial route through call-offs; every other type is one delivery', () => {
    expect(DOCUMENT_TYPES).toHaveLength(11);
    for (const type of /** @type {const} */ (['mrp', 'directMaterial'])) {
      expect(poRoute(po({ documentType: type }))).toBe('callOffs');
    }
    for (const type of DOCUMENT_TYPES.filter((t) => t !== 'mrp' && t !== 'directMaterial')) {
      expect(poRoute(po({ documentType: type }))).toBe('single');
    }
  });

  it('the deliveryRoute override single wins over the type', () => {
    expect(poRoute(po({ documentType: 'mrp', deliveryRoute: 'single' }))).toBe('single');
    expect(poRoute(po({ documentType: 'directMaterial', deliveryRoute: 'single' }))).toBe('single');
  });

  it('a PO without a type is callOffs once it has a released call-off, else single', () => {
    const draft = { poId: 'po-x', status: /** @type {const} */ ('Draft') };
    const released = { poId: 'po-x', status: /** @type {const} */ ('Confirmed') };
    expect(poRoute(po(), [])).toBe('single');
    expect(poRoute(po(), [draft])).toBe('single');
    expect(poRoute(po(), [released])).toBe('callOffs');
    expect(poRoute(po({ documentType: 'capex' }), [released])).toBe('single');
  });
});

describe('poRefusesCallOffs and the refusal text', () => {
  it('a typed/overridden one-delivery PO refuses; an untyped PO still takes its first call-off', () => {
    expect(poRefusesCallOffs(po({ documentType: 'capex' }))).toBe(true);
    expect(poRefusesCallOffs(po({ documentType: 'mrp', deliveryRoute: 'single' }))).toBe(true);
    expect(poRefusesCallOffs(po({ documentType: 'mrp' }))).toBe(false);
    expect(poRefusesCallOffs(po())).toBe(false);
  });

  it('the refusal names the PO and says it is delivered once, with 1 ASN', () => {
    const text = deliveredOnceCallOffReason(po({ documentType: 'capex' }));
    expect(text).toContain('PO-X');
    expect(text).toMatch(/delivered once, with 1 ASN/i);
    expect(deliveredOnceCallOffReason(po({ documentType: 'mrp' }))).toBeNull();
  });
});

describe('switchToSingleRefusal', () => {
  const released = [{ poId: 'po-x', status: /** @type {const} */ ('Confirmed') }];
  const draft = [{ poId: 'po-x', status: /** @type {const} */ ('Draft') }];
  it('only an mrp/directMaterial PO not already single, with no released or draft call-off, may switch', () => {
    expect(switchToSingleRefusal(po({ documentType: 'mrp' }), [])).toBeNull();
    expect(switchToSingleRefusal(po({ documentType: 'directMaterial' }), draft)).toBe('draftOpen');
    expect(switchToSingleRefusal(po({ documentType: 'directMaterial' }), released)).toBe(
      'callOffsReleased'
    );
    expect(
      switchToSingleRefusal(po({ documentType: 'directMaterial', deliveryRoute: 'single' }), [])
    ).toBe('alreadySingle');
    expect(switchToSingleRefusal(po({ documentType: 'capex' }), [])).toBe('notSwitchable');
  });
});

describe('a one-delivery PO finished by its goods receipt', () => {
  const receipt = (patch = {}) =>
    /** @type {Pick<import('../data/types').GoodsReceipt, 'status' | 'poNumber' | 'inspectionResults'>} */ ({
      poNumber: 'PO-X',
      asnNumber: 'ASN-1',
      status: 'Pending Inspection',
      inspectionResults: [
        {
          materialCode: 'MAT-A',
          description: 'Material A',
          qtyExpected: 15000,
          qtyReceived: 8000,
          qtyAccepted: 0,
          qtyRejected: 0,
          visualCheck: 'Pending',
          packagingCheck: 'Pending'
        }
      ],
      ...patch
    });

  it('is finished by any receipt not rejected as a whole, and not by a route callOffs PO', () => {
    const single = po({ documentType: 'generalGoods' });
    expect(singleDeliveryFinished(single, [], [receipt()])).toBe(true);
    expect(singleDeliveryFinished(single, [], [receipt({ status: 'Rejected' })])).toBe(false);
    expect(singleDeliveryFinished(single, [], [])).toBe(false);
    expect(singleDeliveryFinished(po({ documentType: 'mrp' }), [], [receipt()])).toBe(false);
  });

  it('not used is ordered less received per line, including a line not delivered', () => {
    const single = po({ documentType: 'generalGoods' });
    expect(
      singleDeliveryNotUsed(single, [], [receipt()]).map((l) => [l.materialCode, l.notUsed])
    ).toEqual([
      ['MAT-A', 7000],
      ['MAT-B', 10000]
    ]);
    expect(singleDeliveryNotUsed(single, [], [receipt({ status: 'Rejected' })])).toEqual([]);
  });

  it('umbrellaRemainingFor reads a finished PO as 0 open; a callOffs PO keeps its remainder', () => {
    const single = po({ documentType: 'generalGoods' });
    expect(umbrellaRemainingFor(single, single.lineItems[0], [], [receipt()]).remainingQty).toBe(0);
    const callOff = po({ documentType: 'mrp' });
    expect(umbrellaRemainingFor(callOff, callOff.lineItems[0], [], [receipt()]).remainingQty).toBe(
      15000
    );
  });

  it('singleDeliveryActiveAsn ignores a cancelled ASN and one whose receipt was rejected whole', () => {
    const single = po({ documentType: 'generalGoods' });
    /** @param {Record<string, unknown>} [patch] */
    const asn = (patch = {}) =>
      /** @type {Pick<import('../data/types').ASN, 'status' | 'asnNumber' | 'poReference' | 'lineItems'>} */ ({
        asnNumber: 'ASN-1',
        poReference: 'PO-X',
        status: 'Submitted',
        lineItems: [{ materialCode: 'MAT-A' }],
        ...patch
      });
    expect(singleDeliveryActiveAsn(single, [], [asn()], [])?.asnNumber).toBe('ASN-1');
    expect(singleDeliveryActiveAsn(single, [], [asn({ status: 'Cancelled' })], [])).toBeNull();
    expect(
      singleDeliveryActiveAsn(single, [], [asn()], [receipt({ status: 'Rejected' })])
    ).toBeNull();
    // a fixture ASN shipping a material the PO never ordered is not its ASN
    expect(
      singleDeliveryActiveAsn(single, [], [asn({ lineItems: [{ materialCode: 'NOT-ON-PO' }] })], [])
    ).toBeNull();
  });

  it('singleDeliveryShortfall names what a short ASN leaves unused, and nothing for the full quantity', () => {
    const single = po({ documentType: 'capex' });
    expect(
      singleDeliveryShortfall(single, [], [{ materialCode: 'MAT-A', shippedQty: 8000 }]).map(
        (s) => [s.materialCode, s.notUsed]
      )
    ).toEqual([
      ['MAT-A', 7000],
      ['MAT-B', 10000]
    ]);
    expect(
      singleDeliveryShortfall(
        single,
        [],
        [
          { materialCode: 'MAT-A', shippedQty: 15000 },
          { materialCode: 'MAT-B', shippedQty: 10000 }
        ]
      )
    ).toEqual([]);
    expect(
      singleDeliveryShortfall(
        po({ documentType: 'mrp' }),
        [],
        [{ materialCode: 'MAT-A', shippedQty: 8000 }]
      )
    ).toEqual([]);
  });
});
