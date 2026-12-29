// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) AC-7 — the order summary counts a call-off with lines on
// two POs under both POs, each with its own quantity.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { callOffSummary } from './OrderSummaryView';
import { callOffsForPo } from './orderSummaryModel';
import { callOffViews, umbrellaRemaining } from '@services/transitions/callOffRules';
import { withCallOffLines } from '@services/transitions/callOffLines';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
/** @import { CallOff } from '@services/data/types' */

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
});

describe('AC-7 — the order summary counts the call-off under both POs, each with its own quantity', () => {
  it('AC-7: a 2-line call-off of 2,000 is counted under PO A (1,200) and PO B (800)', () => {
    const poA = purchaseOrderStore.get('po-007');
    const poB = purchaseOrderStore.get('po-024');
    if (!poA || !poB) throw new Error('fixture POs A and B');
    const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
    /** @type {CallOff} */
    const callOff = withCallOffLines(
      {
        ...seed,
        id: 'co-ac7',
        callOffNumber: 'CO-2026-9007',
        status: /** @type {const} */ ('Confirmed')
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
    const views = callOffViews([callOff], [], [], '2026-09-10T00:00:00.000Z');
    // Counted under both POs.
    expect(callOffsForPo(views, poA.id).map((v) => v.callOff.id)).toContain('co-ac7');
    expect(callOffsForPo(views, poB.id).map((v) => v.callOff.id)).toContain('co-ac7');
    expect(callOffSummary(poA.id, views).count).toBe(1);
    expect(callOffSummary(poB.id, views).count).toBe(1);
    // Each PO carries its own quantity of the call-off.
    const lineA = poA.lineItems.find((l) => l.id === 'li-007a');
    const lineB = poB.lineItems.find((l) => l.id === 'li-024a');
    if (!lineA || !lineB) throw new Error('fixture lines A and B');
    const all = [callOff];
    expect(umbrellaRemaining(lineA, all).releasedQty).toBe(1200);
    expect(umbrellaRemaining(lineB, all).releasedQty).toBe(800);
  });
});
