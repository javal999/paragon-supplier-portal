// ─────────────────────────────────────────────────────────────────────────────
// BL-482d (CLO-8 BR-03) — PTI's max stock: the pure rules, worked by hand.
//   AC-1  the value in force is the row with the latest start date up to today;
//         a tie on the start date goes to the later entry.
//   AC-4  the minimum delivery above max stock is still drafted (ABOVE_MAX).
//   AC-5  the warning below ROP Fisik + 1 minimum delivery, and the draft when
//         max stock leaves no room.
//   AC-7  the refusals: negative, a part of a unit, an empty reason, a missing
//         start date.
//   AC-10 the calculated value: ROP Fisik + the largest minimum delivery, rounded
//         with that supplier's rounding, and one minimum delivery at ROP Fisik.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import {
  PTI_MAX_STOCK_LIMIT,
  ptiMaxStockInForce,
  ptiMaxStockRefusal,
  ptiMaxStockWarning
} from './ptiMaxStockRules';
import { OSIP_RULES, calculatedMaxStock } from './osipRules';
import {
  CALL_OFF_TRIGGER_RULES,
  allocateCallOffs,
  triggerStep
} from './callOffTriggerRules';

/** @typedef {import('./callOffTriggerRules').TriggerLine} TriggerLine */
/** @typedef {import('./ptiMaxStockRules').PtiMaxStockChange} PtiMaxStockChange */

/**
 * A blanket line with a minimum delivery: MDQ rounded up to the box size.
 * @param {Partial<TriggerLine>} [over]
 * @returns {TriggerLine}
 */
const line = (over = {}) => ({
  poId: 'po-1',
  poNumber: 'PO-1',
  orderDate: '2026-07-01',
  lineId: 'l-1',
  supplierId: 'sup-a',
  balance: 50_000,
  mpq: 25,
  f: 2,
  mdq: 500,
  roundTo: 100,
  ...over
});

/**
 * One history row.
 * @param {number} quantity
 * @param {string} startDate
 * @param {Partial<PtiMaxStockChange>} [over]
 * @returns {PtiMaxStockChange}
 */
const row = (quantity, startDate, over = {}) => ({
  materialCode: 'MAT-1',
  quantity,
  previous: null,
  startDate,
  reason: 'Monthly check',
  setBy: { kind: 'UNATTRIBUTED', reason: 'NO_PERSON_IN_SESSION' },
  setAt: '2026-08-31T05:00:00.000Z',
  ...over
});

describe('AC-1 — the value in force is the latest start date up to today', () => {
  it('5,000 from 1 September entered on 31 August is not in force on 31 August and is on 1 September', () => {
    const rows = [row(5_000, '2026-09-01')];
    expect(ptiMaxStockInForce(rows, '2026-08-31')).toBeNull();
    expect(ptiMaxStockInForce(rows, '2026-09-01')?.quantity).toBe(5_000);
  });

  it('the latest start date up to today wins; a later start date in the future waits its turn', () => {
    const rows = [row(5_000, '2026-09-01'), row(4_000, '2026-10-01'), row(3_000, '2026-09-15')];
    expect(ptiMaxStockInForce(rows, '2026-09-10')?.quantity).toBe(5_000);
    expect(ptiMaxStockInForce(rows, '2026-09-20')?.quantity).toBe(3_000);
    expect(ptiMaxStockInForce(rows, '2026-10-01')?.quantity).toBe(4_000);
  });

  it('two rows with the same start date: the later entry counts', () => {
    const rows = [row(5_000, '2026-09-01'), row(6_000, '2026-09-01')];
    expect(ptiMaxStockInForce(rows, '2026-09-01')?.quantity).toBe(6_000);
  });
});

describe('AC-4 — max stock 5,000, ROP Fisik 1,000, stock 900, nothing open, minimum delivery 6,000', () => {
  it('drafts 6,000 and marks it as above max stock', () => {
    const a = allocateCallOffs({
      max: 5_000,
      ropFisik: 1_000,
      soh: 900,
      openSupply: 0,
      lines: [line({ mdq: 6_000, roundTo: 100 })]
    });
    expect(a.callOffs.map((c) => c.qty)).toEqual([6_000]);
    expect(a.flags).toContain('ABOVE_MAX');
    expect(a.room).toBe(4_100);
  });

  it('the trigger step drafts it (dated)', () => {
    const allocation = allocateCallOffs({
      max: 5_000,
      ropFisik: 1_000,
      soh: 900,
      openSupply: 0,
      lines: [line({ mdq: 6_000, roundTo: 100 })]
    });
    const step = triggerStep(undefined, {
      ropAvailable: true,
      atOrBelow: true,
      pendingDraft: false,
      allocation
    });
    expect(step).toMatchObject({ state: 'drafted', draft: true });
  });
});

describe('AC-5 — max stock 800, ROP Fisik 1,000, stock 900, nothing open, minimum delivery 500', () => {
  it('warns when the entered max stock is below ROP Fisik + 1 minimum delivery', () => {
    expect(ptiMaxStockWarning({ quantity: 800, ropFisik: 1_000, minimumDelivery: 500 })).toBe(
      true
    );
    // 1,500 is exactly the floor: not below it.
    expect(ptiMaxStockWarning({ quantity: 1_500, ropFisik: 1_000, minimumDelivery: 500 })).toBe(
      false
    );
    // Known-good with no floor to compare against: no warning.
    expect(ptiMaxStockWarning({ quantity: 800, ropFisik: null, minimumDelivery: 500 })).toBe(false);
  });

  it('drafts 500 although max stock leaves no room (room 0)', () => {
    const a = allocateCallOffs({
      max: 800,
      ropFisik: 1_000,
      soh: 900,
      openSupply: 0,
      lines: [line({ mdq: 500, roundTo: 100 })]
    });
    expect(a.room).toBe(0);
    expect(a.callOffs.map((c) => c.qty)).toEqual([500]);
    expect(a.flags).toContain('ABOVE_MAX');
  });

  it('the trigger step drafts it, although room is 0', () => {
    const allocation = allocateCallOffs({
      max: 800,
      ropFisik: 1_000,
      soh: 900,
      openSupply: 0,
      lines: [line({ mdq: 500, roundTo: 100 })]
    });
    const step = triggerStep(undefined, {
      ropAvailable: true,
      atOrBelow: true,
      pendingDraft: false,
      allocation
    });
    expect(step).toMatchObject({ state: 'drafted', draft: true });
  });

  it('with 500 already released and not received it drafts nothing: stock + open call-offs is above ROP Fisik', () => {
    const a = allocateCallOffs({
      max: 800,
      ropFisik: 1_000,
      soh: 900,
      openSupply: 500,
      lines: [line({ mdq: 500, roundTo: 100 })]
    });
    expect(a.callOffs).toEqual([]);
    expect(a.room).toBe(0);
    // The trigger reads it as covered, not drafted.
    const step = triggerStep(undefined, {
      ropAvailable: true,
      atOrBelow: true,
      pendingDraft: false,
      allocation: a
    });
    expect(step).toMatchObject({ state: 'covered', draft: false });
  });

  it('the default stays the minimum-delivery call-off above max stock', () => {
    expect(CALL_OFF_TRIGGER_RULES.minimumDeliveryAboveMax).toBe('callOff');
  });
});

describe('AC-7 — the refusals: negative, a part of a unit, an empty reason, a missing start date', () => {
  it('accepts whole units with a start date and a reason', () => {
    expect(
      ptiMaxStockRefusal({ quantity: 5_000, startDate: '2026-08-31', reason: 'Monthly check' })
    ).toBeNull();
    expect(PTI_MAX_STOCK_LIMIT).toBeGreaterThan(5_000);
  });

  it('refuses a negative number', () => {
    expect(
      ptiMaxStockRefusal({ quantity: -1, startDate: '2026-08-31', reason: 'Monthly check' })
    ).not.toBeNull();
  });

  it('refuses a part of a unit', () => {
    expect(
      ptiMaxStockRefusal({ quantity: 12.5, startDate: '2026-08-31', reason: 'Monthly check' })
    ).not.toBeNull();
  });

  it('refuses an empty or blank reason', () => {
    expect(
      ptiMaxStockRefusal({ quantity: 5_000, startDate: '2026-08-31', reason: '' })
    ).not.toBeNull();
    expect(
      ptiMaxStockRefusal({ quantity: 5_000, startDate: '2026-08-31', reason: '   ' })
    ).not.toBeNull();
  });

  it('refuses a missing or malformed start date', () => {
    expect(ptiMaxStockRefusal({ quantity: 5_000, startDate: '', reason: 'Monthly check' })).not.toBeNull();
    expect(ptiMaxStockRefusal({ quantity: 5_000, reason: 'Monthly check' })).not.toBeNull();
    expect(
      ptiMaxStockRefusal({ quantity: 5_000, startDate: '31-08-2026', reason: 'Monthly check' })
    ).not.toBeNull();
  });
});

describe('AC-10 — ROP Fisik 1,000 and 600, minimum deliveries 500 and 800, box size 100', () => {
  const suppliers = [
    {
      supplierId: 'sup-a',
      rop: 1_000,
      minDelivery: 500,
      area: /** @type {const} */ ('jabodetabek'),
      koli: 100,
      moq: 100,
      cycleStock: 0
    },
    {
      supplierId: 'sup-b',
      rop: 600,
      minDelivery: 800,
      area: /** @type {const} */ ('jabodetabek'),
      koli: 100,
      moq: 100,
      cycleStock: 0
    }
  ];

  it('the calculated max stock is 2,400: 1,600 + the largest minimum delivery 800, rounded with its supplier', () => {
    expect(OSIP_RULES.maxRule).not.toBe('deck');
    expect(calculatedMaxStock(suppliers)).toBe(2_400);
  });

  it('with stock at ROP Fisik (1,600) and nothing open, 1 minimum delivery fits: drafted at 800, not above max', () => {
    const max = calculatedMaxStock(suppliers);
    expect(max).toBe(2_400);
    const a = allocateCallOffs({
      max: /** @type {number} */ (max),
      ropFisik: 1_600,
      soh: 1_600,
      openSupply: 0,
      lines: [line({ mdq: 800, roundTo: 100 })]
    });
    expect(a.room).toBe(800);
    expect(a.callOffs.map((c) => c.qty)).toEqual([800]);
    expect(a.flags).not.toContain('ABOVE_MAX');
  });
});
