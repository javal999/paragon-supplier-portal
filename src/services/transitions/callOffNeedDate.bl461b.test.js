// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) — the default need date reads call-offs on their way per
// material: 2 lines of one material count once for the full quantity.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { incomingCallOffDeliveries } from './callOffNeedDate';
import { withCallOffLines } from './callOffLines';
import { callOffStore } from '../data/mock/stores/callOffStore';
/** @import { CallOff } from '../data/types' */

beforeEach(() => {
  callOffStore.reset();
});

const NEED = '2026-09-10';

describe('incoming call-off deliveries sum the lines per material', () => {
  it('2 lines of the same material count once for the full quantity: 1,200 + 800 = 2,000', () => {
    const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
    const c = withCallOffLines(
      {
        ...seed,
        status: /** @type {const} */ ('Awaiting Confirmation'),
        needDate: NEED,
        confirmation: undefined
      },
      [
        {
          poId: 'po-007',
          poNumber: 'PO-2025-00107',
          poLineId: 'li-007a',
          materialCode: 'PK-PETB-8801',
          quantity: 1200
        },
        {
          poId: 'po-024',
          poNumber: 'PO-2026-00124',
          poLineId: 'li-024a',
          materialCode: 'PK-PETB-8801',
          quantity: 800
        }
      ]
    );
    expect(incomingCallOffDeliveries([c], [], 'PK-PETB-8801')).toEqual([
      { date: NEED, quantity: 2000 }
    ]);
  });

  it('2 lines of different materials each count only their own material', () => {
    const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
    const c = withCallOffLines(
      {
        ...seed,
        status: /** @type {const} */ ('Awaiting Confirmation'),
        needDate: NEED,
        confirmation: undefined
      },
      [
        {
          poId: 'po-007',
          poNumber: 'PO-2025-00107',
          poLineId: 'li-007a',
          materialCode: 'PK-PETB-8801',
          quantity: 1200
        },
        {
          poId: 'po-024',
          poNumber: 'PO-2026-00124',
          poLineId: 'li-024a',
          materialCode: 'PK-PETB-8802',
          quantity: 800
        }
      ]
    );
    expect(incomingCallOffDeliveries([c], [], 'PK-PETB-8801')).toEqual([
      { date: NEED, quantity: 1200 }
    ]);
    expect(incomingCallOffDeliveries([c], [], 'PK-PETB-8802')).toEqual([
      { date: NEED, quantity: 800 }
    ]);
  });
});
