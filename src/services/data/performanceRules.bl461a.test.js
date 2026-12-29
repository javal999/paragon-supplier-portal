// ────────────────────────────────────────────────────────────────────────────
// BL-461a (task 11A) — CFOT per supplier on the sample data is the same before
// and after call-offs carry their lines.
// ────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { performanceInput } from './mock/supplierMeasureReadModel';
import { supplierMeasure } from './performanceRules';
import { purchaseOrderStore } from './mock/stores/purchaseOrderStore';
import { callOffStore } from './mock/stores/callOffStore';

const NOW = '2026-12-31T23:59:59.000Z';

/** The per-supplier CFOT read on the unchanged sample data (captured before the change). */
const EXPECTED = {
  'sup-001': { pct: 100, measured: 3, requested: 65000, confirmed: 65000 },
  'sup-002': { pct: 63, measured: 5, requested: 33500, confirmed: 21200 },
  'sup-003': { pct: 56, measured: 5, requested: 1350, confirmed: 750 },
  'sup-004': { pct: 67, measured: 2, requested: 600, confirmed: 400 },
  'sup-005': { pct: 27, measured: 3, requested: 7300, confirmed: 2000 },
  'sup-006': { pct: 0, measured: 2, requested: 800, confirmed: 0 },
  'sup-007': { pct: 67, measured: 34, requested: 1044712, confirmed: 704112 },
  'sup-008': { pct: 2, measured: 4, requested: 512000, confirmed: 8000 },
  'sup-009': { pct: 57, measured: 2, requested: 3500, confirmed: 2000 },
  'sup-010': { pct: 0, measured: 1, requested: 3000, confirmed: 0 },
  'sup-011': { pct: 0, measured: 1, requested: 1000, confirmed: 0 },
  'sup-012': { pct: 100, measured: 1, requested: 9000, confirmed: 9000 },
  // BL-481c added PO-2026-00194 (sup-016, 4,000 PCS, confirmed in full, delivery
  // 2026-07-20): one more measured order, still 100%.
  'sup-016': { pct: 100, measured: 3, requested: 5000, confirmed: 5000 },
  'sup-019': { pct: 100, measured: 5, requested: 200000, confirmed: 200000 },
  'sup-020': { pct: 100, measured: 14, requested: 360000, confirmed: 360000 }
};

describe('AC-7 — CFOT per supplier is the same before and after', () => {
  it('AC-7: every supplier keeps the same CFOT on the sample data', () => {
    const ids = [
      ...new Set([
        ...purchaseOrderStore.all().map((p) => p.supplierId),
        ...callOffStore.all().map((c) => c.supplierId)
      ])
    ].sort();
    /** @type {Record<string, { pct: number | null; measured: number; requested: number; confirmed: number }>} */
    const got = {};
    for (const id of ids) {
      const m = supplierMeasure(id, performanceInput(NOW), 'ytd', NOW);
      got[id] = {
        pct: m.cfot.pct,
        measured: m.cfot.measured,
        requested: m.cfot.rows.reduce((s, r) => s + r.requestedQty, 0),
        confirmed: m.cfot.rows.reduce((s, r) => s + r.confirmedQty, 0)
      };
    }
    expect(got).toEqual(EXPECTED);
  });
});
