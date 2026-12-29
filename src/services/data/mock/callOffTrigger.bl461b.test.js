// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) — the automatic draft spans two PO lines of one supplier
// as ONE call-off with 2 lines, through the real eWM refresh seam and stores.
// ────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyPtiStockRefresh } from './MockCommandService';
import { callOffStore } from './stores/callOffStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { ptiStockStore } from './stores/ptiStockStore';
import { ptiMaxStockStore } from './stores/ptiMaxStockStore';
import { callOffTriggerStore } from './stores/callOffTriggerStore';
import { goodsReceiptStore } from './stores/goodsReceiptStore';
import { withCallOffLines } from '../../transitions/callOffLines';
import { replenishmentCycleDays } from '../../transitions/osipRules';
import { addDays, dayOf } from '../../engine/dates';
import { sdcClock } from '../../sdc';
import { NO_PERSON } from '@context/noPerson';
/** @import { CallOff } from '../types' */

const MAT = 'RM-STEAR-7300';

beforeEach(() => {
  // BL-475 — the sample PO-2025-00116 is a one-delivery PO with a receipt; this
  // spec walks the call-off trigger on it, so it stands as an mrp call-offs PO.
  purchaseOrderStore.update('po-016', (p) => ({ ...p, documentType: 'mrp' }));
  // A high PTI max stock leaves room for the minimum delivery while the open
  // call-off below sits on its way.
  ptiMaxStockStore.append({
    materialCode: MAT,
    quantity: 50000,
    previous: null,
    startDate: '2026-08-01',
    reason: 'test fixture',
    setBy: NO_PERSON,
    setAt: '2026-08-01T00:00:00.000Z'
  });
});

afterEach(() => {
  callOffStore.reset();
  purchaseOrderStore.reset();
  ptiStockStore.reset();
  ptiMaxStockStore.reset();
  callOffTriggerStore.reset();
  goodsReceiptStore.reset();
});

/**
 * A released call-off of sup-002 on PO-2025-00116 / li-016a for 14,500: it
 * leaves 500 of the 15,000 balance and is 14,500 on its way (no receipt yet).
 * @returns {CallOff}
 */
const released14500 = () => {
  const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
  return withCallOffLines(
    {
      ...seed,
      id: 'co-ac11b',
      callOffNumber: 'CO-2026-9115',
      supplierId: 'sup-002',
      supplierName: 'PT Sample Specialty Fats',
      status: 'Awaiting Confirmation',
      needDate: '2026-09-20',
      confirmation: undefined,
      dispatches: []
    },
    [
      {
        poId: 'po-016',
        poNumber: 'PO-2025-00116',
        poLineId: 'li-016a',
        materialCode: MAT,
        quantity: 14500
      }
    ]
  );
};

describe('the automatic draft makes one call-off with lines from the same supplier’s POs', () => {
  it('PO-2025-00116 with 500 left and PO-2026-01933 cover the 1,400 minimum delivery in 1 draft with 2 lines', () => {
    callOffStore.add(released14500());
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
