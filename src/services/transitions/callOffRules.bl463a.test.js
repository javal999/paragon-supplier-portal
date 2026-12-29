// ────────────────────────────────────────────────────────────────────────────
// BL-463a (CLO-4 BR-05, BR-07) — no tolerance on a call-off confirmation:
// only the exact requested quantity on the requested date is accepted at once.
// AC-1, AC-5 and AC-7.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { checkTolerance } from './callOffRules';
import { HUB_SETTINGS } from './hubSettings';
import { hubSettingsStore } from './hubSettingsStore';
import { receiptQtyOutcome } from './fulfilmentRules/goodsReceipt';
import { toleranceOutcome } from './forecastRules';

beforeEach(() => hubSettingsStore.reset());

const CALL_OFF = { quantity: 2000, needDate: '2026-09-10' };

describe('AC-1 · exact quantity on the date is accepted; any other quantity or date waits', () => {
  it('AC-1: 2,001; 1,999; and one day earlier each wait for the planner; 2,000 on the date is accepted at once', () => {
    const exact = checkTolerance(CALL_OFF, [{ quantity: 2000, date: '2026-09-10' }]);
    expect(exact.within).toBe(true);
    expect(exact.findings.some((f) => f.needsApproval)).toBe(false);

    for (const [label, deliveries] of /** @type {const} */ ([
      ['2,001', [{ quantity: 2001, date: '2026-09-10' }]],
      ['1,999', [{ quantity: 1999, date: '2026-09-10' }]],
      ['one day earlier', [{ quantity: 2000, date: '2026-09-09' }]],
      ['one day later', [{ quantity: 2000, date: '2026-09-11' }]]
    ])) {
      const check = checkTolerance(CALL_OFF, [...deliveries]);
      expect(check.within, label).toBe(false);
      expect(
        check.findings.some((f) => f.needsApproval),
        label
      ).toBe(true);
    }
  });
});

describe('AC-7 · an answer in several deliveries always waits for the planner', () => {
  it('AC-7: 1,000 on the requested date and 1,000 a week later waits for the planner', () => {
    const check = checkTolerance(CALL_OFF, [
      { quantity: 1000, date: '2026-09-10' },
      { quantity: 1000, date: '2026-09-17' }
    ]);
    expect(check.within).toBe(false);
    expect(check.findings.some((f) => f.needsApproval)).toBe(true);
  });
});

describe('AC-5 · the goods receipt and forecast commitment tolerances are unchanged', () => {
  it('AC-5: receipt.overPct, receipt.shortPct and commitment.firmShortfallPct stay and still decide', () => {
    const keys = HUB_SETTINGS.map((d) => d.key);
    expect(keys).toEqual(
      expect.arrayContaining(['receipt.overPct', 'receipt.shortPct', 'commitment.firmShortfallPct'])
    );
    // CR-25 at its decided defaults: any over-delivery is flagged; a shortfall
    // at or below 2% closes the receipt, above 2% keeps it open.
    expect(receiptQtyOutcome('MAT-BL463A', 1000, 1001)).toBe('over');
    expect(receiptQtyOutcome('MAT-BL463A', 1000, 985)).toBe('shortWithin');
    expect(receiptQtyOutcome('MAT-BL463A', 1000, 970)).toBe('shortOver');
    // CR-21 at its default: an exact firm commitment is within; a shortfall is outside.
    expect(toleranceOutcome('firm', 1000, 1000)).toBe('within');
    expect(toleranceOutcome('firm', 1000, 990)).toBe('outside');
  });
});
