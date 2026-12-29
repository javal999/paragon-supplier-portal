// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) — the automatic draft groups the allocation's lines by
// supplier: a rest on the same supplier's next PO is a second line on the same
// call-off, and another supplier stays a separate call-off.
// ────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { triggerDraftGroups } from './callOffTriggerRules';
/** @import { TriggerCallOff } from './callOffTriggerRules' */

/** @param {Partial<TriggerCallOff>} over @returns {TriggerCallOff} */
const row = (over) => ({
  poId: 'po-x',
  poNumber: 'PO-X',
  lineId: 'li-x',
  supplierId: 'sup-a',
  qty: 100,
  balance: 5000,
  mpq: 25,
  f: 2,
  minDelivery: 1000,
  belowMinDelivery: false,
  ...over
});

describe('triggerDraftGroups — the automatic draft, one call-off per supplier', () => {
  it('two lines of one supplier become one call-off with 2 lines', () => {
    const p1 = row({ poId: 'po-1', poNumber: 'P1', lineId: 'li-1', qty: 500 });
    const p2 = row({ poId: 'po-2', poNumber: 'P2', lineId: 'li-2', qty: 900 });
    const groups = triggerDraftGroups([p1, p2]);
    expect(groups).toEqual([{ supplierId: 'sup-a', lines: [p1, p2] }]);
  });

  it('a rest on another supplier is a separate call-off', () => {
    const a1 = row({ poId: 'po-1', poNumber: 'P1', lineId: 'li-1', supplierId: 'sup-a' });
    const b1 = row({ poId: 'po-2', poNumber: 'P2', lineId: 'li-2', supplierId: 'sup-b' });
    const a2 = row({ poId: 'po-3', poNumber: 'P3', lineId: 'li-3', supplierId: 'sup-a' });
    const groups = triggerDraftGroups([a1, b1, a2]);
    expect(groups).toEqual([
      { supplierId: 'sup-a', lines: [a1, a2] },
      { supplierId: 'sup-b', lines: [b1] }
    ]);
  });
});
