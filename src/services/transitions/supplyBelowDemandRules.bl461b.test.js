// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) — open supply per material sums the call-off's lines:
// 2 lines of one material add both lines once; 2 materials each get their own.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { openSupplyIndex } from './supplyBelowDemandRules';
import { dayOf, mondayOf } from './inventoryRules';
import { withCallOffLines } from './callOffLines';
import { callOffStore } from '../data/mock/stores/callOffStore';
/** @import { CallOff } from '../data/types' */

beforeEach(() => {
  callOffStore.reset();
});

const NEED = '2026-09-09';

describe('open supply per material reads the call-off lines', () => {
  it('a call-off with 2 lines of the same material adds both lines once: 1,200 + 800 = 2,000', () => {
    const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
    const c = withCallOffLines(
      { ...seed, status: /** @type {const} */ ('Awaiting Confirmation'), needDate: NEED },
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
    const index = openSupplyIndex([c]);
    const week = mondayOf(dayOf(NEED));
    expect(index.get(`sup-007|PK-PETB-8801|${week}`)).toBe(2000);
  });

  it('a call-off with 2 lines of different materials gives each material its own line quantity', () => {
    const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
    const c = withCallOffLines(
      { ...seed, status: /** @type {const} */ ('Awaiting Confirmation'), needDate: NEED },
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
    const index = openSupplyIndex([c]);
    const week = mondayOf(dayOf(NEED));
    expect(index.get(`sup-007|PK-PETB-8801|${week}`)).toBe(1200);
    expect(index.get(`sup-007|PK-PETB-8802|${week}`)).toBe(800);
  });
});
