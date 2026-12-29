// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) — the automatic draft spans two PO lines of one supplier
// as ONE call-off with 2 lines, through the real eWM refresh seam and stores.
// ────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyPtiStockRefresh } from './MockCommandService';
import { callOffStore } from './stores/callOffStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { ptiStockStore } from './stores/ptiStockStore';
import { callOffTriggerStore } from './stores/callOffTriggerStore';
import { goodsReceiptStore } from './stores/goodsReceiptStore';
import { replenishmentCycleDays } from '../../transitions/osipRules';
import { addDays, dayOf } from '../../engine/dates';
import { sdcClock } from '../../sdc';
/** @import { CallOff } from '../types' */

const MAT = 'RM-STEAR-7300';

beforeEach(() => {
  // BL-475 — the sample PO-2025-00116 is a one-delivery PO with a receipt; this
  // spec walks the call-off trigger on it, so it stands as an mrp call-offs PO.
  purchaseOrderStore.update('po-016', (p) => ({ ...p, documentType: 'mrp' }));
});

afterEach(() => {
  callOffStore.reset();
  purchaseOrderStore.reset();
  ptiStockStore.reset();
  callOffTriggerStore.reset();
  goodsReceiptStore.reset();
});

describe('the automatic draft makes one call-off with lines from the same supplier’s POs', () => {
  it('PO-2025-00116 with 500 left and the next PO-2026-01933 cover 1,400 in 1 draft with 2 lines', () => {
    // 500 left on the oldest blanket line of sup-002; the next line of the same
    // supplier takes the rest of the minimum delivery (1,400).
    purchaseOrderStore.update('po-016', (p) => ({
      ...p,
      lineItems: p.lineItems.map((l) => (l.id === 'li-016a' ? { ...l, quantity: 500 } : l))
    }));
    applyPtiStockRefresh([{ materialCode: MAT, plant: 'J6', ptiSoh: 1010 }]);
    const drafts = callOffStore
      .all()
      .filter((c) => c.materialCode === MAT && c.origin === 'ropFisik');
    expect(drafts).toHaveLength(1);
    const draft = /** @type {CallOff} */ (drafts[0]);
    expect(draft.status).toBe('Draft');
    expect(draft.supplierId).toBe('sup-002');
    expect(draft.quantity).toBe(1400);
    expect(draft.lines?.map((l) => [l.poNumber, l.poLineId, l.quantity])).toEqual([
      ['PO-2025-00116', 'li-016a', 500],
      ['PO-2026-01933', 'li-po-s3-1', 900]
    ]);
    expect(draft.needDate).toBe(
      addDays(dayOf(sdcClock.now()), replenishmentCycleDays('outsideJabodetabek'))
    );
    expect(draft.trigger?.value.quantity).toBe(1400);
    expect(draft.trigger?.value.flags).toContain('BELOW_MIN_DELIVERY');
  });
});
