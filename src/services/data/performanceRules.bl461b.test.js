// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) — CFOT counts a call-off over PO A and PO B once, with
// its full requested quantity; neither PO adds its own PO lines beside it.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { cfotAggregate } from './performanceRules';
import { withCallOffLines } from '../transitions/callOffLines';
import { purchaseOrderStore } from './mock/stores/purchaseOrderStore';
import { callOffStore } from './mock/stores/callOffStore';
/** @import { CallOff, PurchaseOrder } from './types' */

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
});

const NOW = '2026-09-20T00:00:00.000Z';
const NEED = '2026-09-10';

describe('AC-10 — CFOT counts a call-off over PO A and PO B once', () => {
  it('AC-10: 2,000 requested over PO A and PO B is 1 CFOT row of 2,000, and neither PO adds its own lines', () => {
    const poA = /** @type {PurchaseOrder} */ (purchaseOrderStore.get('po-007'));
    const poB = /** @type {PurchaseOrder} */ (purchaseOrderStore.get('po-024'));
    const withDate = (/** @type {PurchaseOrder} */ po) => ({
      ...po,
      requestedDeliveryDate: NEED,
      confirmedDeliveryDate: NEED
    });
    const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
    const callOff = withCallOffLines(
      {
        ...seed,
        id: 'co-ac10',
        callOffNumber: 'CO-2026-9010',
        status: /** @type {const} */ ('Confirmed'),
        needDate: NEED,
        confirmation: {
          kind: /** @type {const} */ ('confirm'),
          deliveries: [{ quantity: 2000, date: NEED }],
          confirmedAt: '2026-09-01T00:00:00.000Z',
          approval: /** @type {const} */ ('auto')
        }
      },
      [
        {
          poId: poA.id,
          poNumber: poA.poNumber,
          poLineId: 'li-007a',
          materialCode: 'PK-PETB-8801',
          quantity: 1200
        },
        {
          poId: poB.id,
          poNumber: poB.poNumber,
          poLineId: 'li-024a',
          materialCode: 'PK-PETB-8801',
          quantity: 800
        }
      ]
    );
    const out = cfotAggregate([callOff], [withDate(poA), withDate(poB)], '30d', NOW);
    expect(out.rows).toHaveLength(1);
    expect(out.rows[0]).toMatchObject({
      kind: 'callOff',
      id: 'co-ac10',
      requestedQty: 2000,
      confirmedQty: 2000,
      pct: 100
    });
    expect(out.rows.filter((r) => r.kind === 'poLine')).toEqual([]);
    expect(out.measured).toBe(1);
    expect(out.pct).toBe(100);
  });
});
