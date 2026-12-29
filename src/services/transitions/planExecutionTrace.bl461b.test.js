// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) — Plan vs execution counts a call-off's lines per PO:
// 1,200 called off on PO A and 800 on PO B, not 0 on PO B.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { buildPlanExecutionTrace } from './planExecutionTrace';
import { withCallOffLines } from './callOffLines';
import { purchaseOrderStore } from '../data/mock/stores/purchaseOrderStore';
import { callOffStore } from '../data/mock/stores/callOffStore';
/** @import { CallOff } from '../data/types' */

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
});

describe('AC-16 — the call-off of AC-1 counts 1,200 on PO A and 800 on PO B', () => {
  it('AC-16: plan vs execution counts 1,200 as called off on PO A and 800 on PO B', () => {
    const poA = purchaseOrderStore.get('po-007');
    const poB = purchaseOrderStore.get('po-024');
    if (!poA || !poB) throw new Error('fixture POs A and B');
    const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
    const callOff = withCallOffLines(
      {
        ...seed,
        id: 'co-ac16',
        callOffNumber: 'CO-2026-9016',
        status: /** @type {const} */ ('Confirmed'),
        needDate: '2026-09-20'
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
    const trace = buildPlanExecutionTrace({
      supplierId: 'sup-007',
      materialCode: 'PK-PETB-8801',
      daRows: [],
      purchaseOrders: [poA, poB],
      callOffs: [callOff],
      asns: [],
      capacityDecisions: [],
      commitmentLines: []
    });
    const calledOff = Object.fromEntries(trace.pos.map((p) => [p.po.poNumber, p.calledOff]));
    expect(calledOff[poA.poNumber]).toBe(1200);
    expect(calledOff[poB.poNumber]).toBe(800);
    const onB = trace.pos.find((p) => p.po.id === poB.id);
    expect(onB?.callOffs.map((t) => t.callOff.id)).toContain('co-ac16');
  });
});
