// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) — one call-off with lines from several POs.
// Allocation over the oldest open PO line first, the per-line limit, and the
// per-material sums from the lines (a call-off with 2 lines of one material
// counts its full quantity once).
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import {
  allocateCallOffQuantity,
  callOffMaterialQty,
  deliveryResults,
  headsUpsFor,
  incomingFor,
  reallocateCallOffLines,
  receiptEvents,
  umbrellaRemaining
} from './callOffRules';
import { callOffLines, withCallOffLines } from './callOffLines';
import { purchaseOrderStore } from '../data/mock/stores/purchaseOrderStore';
import { callOffStore } from '../data/mock/stores/callOffStore';
import { POStatus } from '../data/types';
/** @import { ASN, CallOff, CallOffLine, GoodsReceipt, POLineItem, PurchaseOrder } from '../data/types' */

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
});

const po = (/** @type {string} */ id) => {
  const row = purchaseOrderStore.get(id);
  if (!row) throw new Error(`fixture ${id}`);
  return row;
};

/**
 * A copy of po-007 (sup-007, PK-PETB-8801, mrp, Confirmed) with overrides.
 * @param {Partial<PurchaseOrder> & { lineItems?: readonly POLineItem[] }} over
 * @returns {PurchaseOrder}
 */
const clonePo7 = (over) => ({ ...po('po-007'), ...over });
/**
 * A copy of po-024 (sup-007, PK-PETB-8801, directMaterial, Confirmed) with
 * overrides.
 * @param {Partial<PurchaseOrder> & { lineItems?: readonly POLineItem[] }} over
 * @returns {PurchaseOrder}
 */
const clonePo24 = (over) => ({ ...po('po-024'), ...over });

/** po-007's line with its ordered quantity replaced (no call-offs passed). */
/** @param {number} quantity @returns {POLineItem} */
const linePo7 = (quantity) => ({ ...po('po-007').lineItems[0], quantity });
/** @param {number} quantity @returns {POLineItem} */
const linePo24 = (quantity) => ({ ...po('po-024').lineItems[0], quantity });

const PO_A = 'PO-2025-00107';
const PO_B = 'PO-2026-00124';
const MAT = 'PK-PETB-8801';

describe('AC-1 — the quantity goes to the oldest open PO line first, then the next', () => {
  it('AC-1: a call-off of 2,000 takes 1,200 on PO A and 800 on PO B, in that order', () => {
    // Newest first on purpose: the rule orders the lines, not the input.
    const pos = [
      clonePo24({ orderDate: '2026-08-18', lineItems: [linePo24(5000)] }),
      clonePo7({ orderDate: '2026-07-28', lineItems: [linePo7(1200)] })
    ];
    const out = allocateCallOffQuantity({
      pos,
      callOffs: [],
      supplierId: 'sup-007',
      materialCode: MAT,
      quantity: 2000
    });
    expect(out.lines).toEqual([
      { poId: 'po-007', poNumber: PO_A, poLineId: 'li-007a', materialCode: MAT, quantity: 1200 },
      { poId: 'po-024', poNumber: PO_B, poLineId: 'li-024a', materialCode: MAT, quantity: 800 }
    ]);
    expect(out.covered).toBe(2000);
    expect(out.missing).toBe(0);
  });
});

describe('AC-2 — what the open POs do not cover is the missing quantity', () => {
  it('AC-2: PO A alone with 1,200 left gives 1 line for 1,200 and 800 missing', () => {
    const out = allocateCallOffQuantity({
      pos: [clonePo7({ orderDate: '2026-07-28', lineItems: [linePo7(1200)] })],
      callOffs: [],
      supplierId: 'sup-007',
      materialCode: MAT,
      quantity: 2000
    });
    expect(out.lines).toEqual([
      { poId: 'po-007', poNumber: PO_A, poLineId: 'li-007a', materialCode: MAT, quantity: 1200 }
    ]);
    expect(out.covered).toBe(1200);
    expect(out.missing).toBe(800);
  });
});

describe('AC-8 — rejected and closed lines, and one-delivery POs, are never used', () => {
  const rejected = /** @type {POLineItem} */ ({
    ...po('po-007').lineItems[0],
    id: 'li-rejected',
    quantity: 9000,
    rejection: { reasonCode: 'capacity', rejectedAt: '2026-08-01T00:00:00.000Z' }
  });
  const closed = /** @type {POLineItem} */ ({
    ...po('po-007').lineItems[0],
    id: 'li-closed',
    quantity: 9000,
    rejection: {
      reasonCode: 'capacity',
      rejectedAt: '2026-08-01T00:00:00.000Z',
      decision: {
        result: 'approved',
        comment: 'Agreed with the supplier',
        decidedAt: '2026-08-02T00:00:00.000Z'
      }
    }
  });

  it('AC-8: a rejected or closed PO line is skipped, and so is a one-delivery PO', () => {
    const pos = [
      clonePo7({
        id: 'po-rej',
        poNumber: 'PO-REJ',
        orderDate: '2026-01-01',
        lineItems: [rejected]
      }),
      clonePo7({
        id: 'po-closed',
        poNumber: 'PO-CLOSED',
        orderDate: '2026-01-02',
        lineItems: [closed]
      }),
      clonePo7({
        id: 'po-single',
        poNumber: 'PO-SINGLE',
        orderDate: '2026-01-03',
        documentType: 'capex',
        lineItems: [linePo7(5000)]
      }),
      clonePo7({
        id: 'po-a',
        poNumber: PO_A,
        orderDate: '2026-07-28',
        lineItems: [linePo7(1200)]
      })
    ];
    const out = allocateCallOffQuantity({
      pos,
      callOffs: [],
      supplierId: 'sup-007',
      materialCode: MAT,
      quantity: 2000
    });
    expect(out.lines.map((l) => [l.poNumber, l.quantity])).toEqual([[PO_A, 1200]]);
    expect(out.missing).toBe(800);
  });

  it('AC-8: PO-2026-00129 is one-delivery as a generalGoods PO, and takes call-offs once documentType is mrp', () => {
    const line029 = /** @type {POLineItem} */ ({
      ...po('po-029').lineItems[0],
      materialCode: MAT,
      quantity: 10000
    });
    const base029 = {
      ...po('po-029'),
      status: POStatus.CONFIRMED,
      orderDate: '2026-01-01',
      lineItems: [line029]
    };
    const query = {
      pos: [base029],
      callOffs: [],
      supplierId: 'sup-007',
      materialCode: MAT,
      quantity: 1000
    };
    expect(allocateCallOffQuantity(query).lines).toEqual([]);
    expect(allocateCallOffQuantity(query).missing).toBe(1000);
    const mrp = { ...base029, documentType: /** @type {const} */ ('mrp') };
    const out = allocateCallOffQuantity({ ...query, pos: [mrp] });
    expect(out.lines).toEqual([
      {
        poId: 'po-029',
        poNumber: 'PO-2026-00129',
        poLineId: 'li-029a',
        materialCode: MAT,
        quantity: 1000
      }
    ]);
  });

  it('AC-8: a finished one-delivery PO never takes a call-off', () => {
    const single = clonePo7({
      id: 'po-single',
      poNumber: 'PO-SINGLE',
      documentType: undefined,
      deliveryRoute: undefined,
      lineItems: [linePo7(5000)]
    });
    const receipts = /** @type {GoodsReceipt[]} */ (
      /** @type {unknown} */ ([
        { poNumber: 'PO-SINGLE', status: /** @type {const} */ ('Posted to SAP') }
      ])
    );
    const query = {
      pos: [single],
      callOffs: [],
      supplierId: 'sup-007',
      materialCode: MAT,
      quantity: 1000
    };
    // Control: before its goods receipt the PO still takes a call-off.
    expect(allocateCallOffQuantity({ ...query, receipts: [] }).lines).toHaveLength(1);
    // Finished: one receipt and its route is single, so no open quantity remains.
    expect(allocateCallOffQuantity({ ...query, receipts }).lines).toEqual([]);
  });
});

describe('AC-17 — a change keeps the total and the lines equal, oldest PO first', () => {
  it('AC-17: a new quantity of 1,500 on the call-off of AC-1 gives 1,200 on A and 300 on B', () => {
    const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
    const lines = [
      { poId: 'po-007', poNumber: PO_A, poLineId: 'li-007a', materialCode: MAT, quantity: 1200 },
      { poId: 'po-024', poNumber: PO_B, poLineId: 'li-024a', materialCode: MAT, quantity: 800 }
    ];
    const c = withCallOffLines(
      {
        ...seed,
        id: 'co-ac17',
        callOffNumber: 'CO-2026-9017',
        status: /** @type {const} */ ('Confirmed')
      },
      lines
    );
    const pos = [
      clonePo7({ orderDate: '2026-07-28', lineItems: [linePo7(1200)] }),
      clonePo24({ orderDate: '2026-08-18', lineItems: [linePo24(5000)] })
    ];
    const out = reallocateCallOffLines(c, 1500, {
      pos,
      callOffs: [c],
      receipts: []
    });
    expect(out.lines.map((l) => [l.poNumber, l.quantity])).toEqual([
      [PO_A, 1200],
      [PO_B, 300]
    ]);
    expect(out.total).toBe(1500);
    expect(out.lines.reduce((s, l) => s + l.quantity, 0)).toBe(out.total);
    expect(out.missing).toBe(0);
  });
});

describe('several lines of one material count once, for the full quantity', () => {
  const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
  /** @type {CallOffLine[]} */
  const sameMatLines = [
    { poId: 'po-007', poNumber: PO_A, poLineId: 'li-007a', materialCode: MAT, quantity: 1200 },
    { poId: 'po-024', poNumber: PO_B, poLineId: 'li-024a', materialCode: MAT, quantity: 800 }
  ];
  const twoLine = () =>
    withCallOffLines(
      {
        ...seed,
        id: 'co-two',
        callOffNumber: 'CO-2026-9001',
        status: /** @type {const} */ ('Confirmed')
      },
      sameMatLines
    );
  const NOW = '2026-09-10T00:00:00.000Z';
  const NEED = '2026-09-12';

  it('incomingFor adds both lines once to the material total and names both POs', () => {
    const c = withCallOffLines(
      {
        ...twoLine(),
        status: /** @type {const} */ ('Awaiting Confirmation'),
        confirmation: undefined
      },
      sameMatLines
    );
    const out = incomingFor({
      callOffs: [c],
      receipts: [],
      asns: [],
      pos: [],
      supplierId: 'sup-007',
      materialCode: MAT,
      nowIso: NOW
    });
    expect(out.total).toBe(2000);
    expect(out.stages.notConfirmed.qty).toBe(2000);
    expect(out.stages.notConfirmed.items).toHaveLength(1);
    expect(out.stages.notConfirmed.items[0].poNumber).toContain(PO_A);
    expect(out.stages.notConfirmed.items[0].poNumber).toContain(PO_B);
  });

  it('deliveryResults counts a receipt for the material once for the full quantity', () => {
    const c = withCallOffLines(
      {
        ...twoLine(),
        status: /** @type {const} */ ('Confirmed'),
        needDate: NEED,
        confirmation: {
          kind: /** @type {const} */ ('confirm'),
          deliveries: [{ quantity: 2000, date: NEED }],
          confirmedAt: '2026-09-01T00:00:00.000Z',
          approval: /** @type {const} */ ('auto')
        }
      },
      sameMatLines
    );
    const receipt = /** @type {GoodsReceipt} */ (
      /** @type {unknown} */ ({
        grNumber: 'GR-T1',
        supplierId: 'sup-007',
        receivedDate: NEED,
        status: /** @type {const} */ ('Posted to SAP'),
        inspectionResults: [{ materialCode: MAT, qtyReceived: 2000 }]
      })
    );
    const results = deliveryResults([c], receiptEvents([receipt]), [], NOW);
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ basis: 'receipt', quantity: 2000, inFull: true });
  });

  it('headsUpsFor counts an ASN with the material once for the full quantity', () => {
    const c = withCallOffLines({ ...twoLine(), dispatches: [] }, sameMatLines);
    const asn = /** @type {ASN} */ (
      /** @type {unknown} */ ({
        asnNumber: 'ASN-T1',
        callOffId: c.id,
        status: /** @type {const} */ ('In Transit'),
        supplierId: 'sup-007',
        eta: `${NEED}T00:00:00.000Z`,
        lineItems: [{ materialCode: MAT, shippedQty: 2000 }]
      })
    );
    const heads = headsUpsFor(c, [asn]);
    expect(heads).toHaveLength(1);
    expect(heads[0].quantity).toBe(2000);
  });

  it('rules read each material of a call-off from its own lines', () => {
    /** @type {CallOffLine[]} */
    const mixed = [
      { poId: 'po-007', poNumber: PO_A, poLineId: 'li-007a', materialCode: MAT, quantity: 1200 },
      {
        poId: 'po-024',
        poNumber: PO_B,
        poLineId: 'li-024a',
        materialCode: 'PK-PETB-8802',
        quantity: 800
      }
    ];
    const c = withCallOffLines(
      {
        ...seed,
        id: 'co-mixed',
        callOffNumber: 'CO-2026-9002',
        status: /** @type {const} */ ('Confirmed')
      },
      mixed
    );
    expect(callOffLines(c)).toEqual(mixed);
    expect(callOffMaterialQty(c, MAT)).toBe(1200);
    expect(callOffMaterialQty(c, 'PK-PETB-8802')).toBe(800);
    // No line of that other material: nothing counted, never the whole total.
    expect(callOffMaterialQty(c, 'RM-OTHER')).toBe(0);
  });
});

describe('umbrella remaining reads the lines', () => {
  it('a released call-off with 2 lines takes 1,200 from A and 800 from B', () => {
    const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
    const c = withCallOffLines(
      {
        ...seed,
        id: 'co-rem',
        callOffNumber: 'CO-2026-9003',
        status: /** @type {const} */ ('Awaiting Confirmation')
      },
      [
        { poId: 'po-007', poNumber: PO_A, poLineId: 'li-007a', materialCode: MAT, quantity: 1200 },
        { poId: 'po-024', poNumber: PO_B, poLineId: 'li-024a', materialCode: MAT, quantity: 800 }
      ]
    );
    const lineA = linePo7(1200);
    const lineB = linePo24(5000);
    expect(umbrellaRemaining(lineA, [c]).remainingQty).toBe(0);
    expect(umbrellaRemaining(lineB, [c]).remainingQty).toBe(4200);
  });
});
