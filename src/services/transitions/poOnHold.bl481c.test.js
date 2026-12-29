// ────────────────────────────────────────────────────────────────────────────
// BL-481c — PO On Hold and its 14 days follow the PO end date. The pure rules:
// the leftover split over the PO lines (AC-1, AC-3), the end date and where it
// comes from (AC-10, AC-20, AC-21), the three states and the reconciliation
// date (AC-4), and the decision's own last day to choose.
// ────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import {
  decisionApplyDay,
  decisionCallOffBaseDay,
  decisionStanding,
  lastChoiceDayFor,
  leftoverState,
  poEndDate,
  reconciliationDay,
  splitPlanOverLines
} from './poOnHold';
import { totalOspo } from './feedstockReconcile';

/** @import { PurchaseOrder } from '../data/types' */
/**
 * A PO stub for the end-date rule.
 * @param {Partial<PurchaseOrder>} over
 * @returns {PurchaseOrder}
 */
const po = (over) =>
  /** @type {PurchaseOrder} */ ({
    id: 'po-x',
    orderDate: '2026-07-14',
    requestedDeliveryDate: '',
    confirmedDeliveryDate: '',
    documentType: 'mrp',
    ...over
  });

describe('BL-481c — AC-1: the leftover is the open PO less the plan it can still use up to the end date', () => {
  it('AC-1 ordered 470,000, called off 208,000, plan not yet called off up to the end date 92,000: open 262,000, leftover 170,000', () => {
    const open = 470_000 - 208_000;
    expect(open).toBe(262_000);
    const split = splitPlanOverLines(
      [{ lineId: 'l1', open, endDate: '2026-09-10' }],
      [
        { week: '2026-08-31', plan: 100_000, calledOff: 50_000 },
        { week: '2026-09-07', plan: 70_000, calledOff: 28_000 },
        { week: '2026-09-14', plan: 50_000, calledOff: 0 } // after the end date's week: not used
      ],
      '2026-08-31'
    );
    expect(split.get('l1')).toEqual({ planUsed: 92_000, leftover: 170_000 });
  });

  it('a week below 0 counts as 0: a week over-called takes nothing from another week', () => {
    const split = splitPlanOverLines(
      [{ lineId: 'l1', open: 100, endDate: '2026-09-07' }],
      [
        { week: '2026-08-31', plan: 10, calledOff: 40 },
        { week: '2026-09-07', plan: 30, calledOff: 0 }
      ],
      '2026-08-31'
    );
    expect(split.get('l1')).toEqual({ planUsed: 30, leftover: 70 });
  });
});

describe('BL-481c — AC-3: the plan goes to the earliest end date first', () => {
  /** Weeks 1..10 from Mon 31 Aug 2026, plan 20 a week, no call-offs. */
  const weeks = Array.from({ length: 10 }, (_, i) => {
    const day = new Date(Date.parse('2026-08-31T00:00:00.000Z') + i * 7 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    return { week: day, plan: 20, calledOff: 0 };
  });

  it('AC-3 two POs of 100 ending in week 4 and week 10: leftover 20 on the first and 0 on the second; total open PO 200', () => {
    const split = splitPlanOverLines(
      [
        { lineId: 'second', open: 100, endDate: '2026-11-04' }, // week 10
        { lineId: 'first', open: 100, endDate: '2026-09-23' } // week 4
      ],
      weeks,
      '2026-08-31'
    );
    expect(split.get('first')).toEqual({ planUsed: 80, leftover: 20 });
    expect(split.get('second')).toEqual({ planUsed: 100, leftover: 0 });
    const planUsed = (split.get('first')?.planUsed ?? 0) + (split.get('second')?.planUsed ?? 0);
    expect(totalOspo({ planUsed, expected: 20, inGrace: 0, onHold: 0 })).toBe(200);
  });

  it('what the first line does not need goes to the next line, only from weeks up to that line’s end date', () => {
    // Week 1 plan 20 is more than the first line (open 5) needs; the rest of
    // week 1 goes to the second line, which ends in week 2.
    const split = splitPlanOverLines(
      [
        { lineId: 'first', open: 5, endDate: '2026-09-01' },
        { lineId: 'second', open: 25, endDate: '2026-09-09' }
      ],
      [
        { week: '2026-08-31', plan: 20, calledOff: 0 },
        { week: '2026-09-07', plan: 10, calledOff: 0 }
      ],
      '2026-08-31'
    );
    expect(split.get('first')).toEqual({ planUsed: 5, leftover: 0 });
    expect(split.get('second')).toEqual({ planUsed: 25, leftover: 0 });
  });

  it('when the end date has passed no plan week is left: the whole open quantity is the leftover', () => {
    const split = splitPlanOverLines(
      [{ lineId: 'l1', open: 100, endDate: '2026-08-30' }],
      [{ week: '2026-08-31', plan: 500, calledOff: 0 }],
      '2026-08-31'
    );
    expect(split.get('l1')).toEqual({ planUsed: 0, leftover: 100 });
  });
});

describe('BL-481c — AC-4: the three states and the reconciliation date', () => {
  it('AC-4 end date 2026-12-31: expected on 2026-12-31, in grace on 2027-01-01 and 2027-01-14, PO On Hold on 2027-01-15', () => {
    const end = '2026-12-31';
    const firstDay = '2027-01-01'; // the day after the end date is day 1
    expect(leftoverState('2026-12-31', end, firstDay, 14)).toBe('expected');
    expect(leftoverState('2027-01-01', end, firstDay, 14)).toBe('inGrace');
    expect(leftoverState('2027-01-14', end, firstDay, 14)).toBe('inGrace');
    expect(leftoverState('2027-01-15', end, firstDay, 14)).toBe('onHold');
  });

  it('AC-4 the reconciliation date is 2027-01-14 on all these days (end date + 14 calendar days)', () => {
    expect(reconciliationDay('2027-01-01', 14)).toBe('2027-01-14');
  });

  it('the end date is today or later: no waiting period runs', () => {
    expect(leftoverState('2026-12-30', '2026-12-31', '2027-01-01', 14)).toBe('expected');
  });

  it('once the 14 days have started a later end date does not move them (frozen first day)', () => {
    // End date moved later on day 5 of the grace: the frozen start still rules.
    expect(leftoverState('2027-01-05', '2027-01-20', '2027-01-01', 14)).toBe('inGrace');
    expect(reconciliationDay('2027-01-01', 14)).toBe('2027-01-14');
  });
});

describe('BL-481c — AC-10, AC-20, AC-21: the end date and where it comes from', () => {
  it('AC-20 route callOffs: the validity end date wins over the delivery date', () => {
    expect(
      poEndDate(po({ validityEndDate: '2026-12-31', confirmedDeliveryDate: '2026-08-10' }), [], 14)
    ).toEqual({ date: '2026-12-31', source: 'validity' });
  });

  it('AC-21 route callOffs without a validity end date uses the delivery date; route single ignores it', () => {
    expect(poEndDate(po({ confirmedDeliveryDate: '2026-08-10' }), [], 14)).toEqual({
      date: '2026-08-10',
      source: 'delivery'
    });
    expect(
      poEndDate(
        po({
          documentType: 'capex',
          validityEndDate: '2026-12-31',
          confirmedDeliveryDate: '2026-08-10'
        }),
        [],
        14
      )
    ).toEqual({ date: '2026-08-10', source: 'delivery' });
  });

  it('AC-21 a callOffs route is also set by the shared route rule (a PO without a type with a released call-off)', () => {
    const noType = po({
      documentType: undefined,
      validityEndDate: '2026-12-31',
      confirmedDeliveryDate: '2026-08-10'
    });
    expect(poEndDate(noType, [{ poId: 'po-x', status: 'Confirmed' }], 14)).toEqual({
      date: '2026-12-31',
      source: 'validity'
    });
    expect(poEndDate(noType, [], 14)).toEqual({ date: '2026-08-10', source: 'delivery' });
  });

  it('AC-10 without a confirmed or requested delivery date: order date + lead time, marked estimated', () => {
    expect(poEndDate(po({ orderDate: '2026-08-25' }), [], 14)).toEqual({
      date: '2026-09-08',
      source: 'estimated'
    });
  });

  it('falls back to the requested delivery date when there is no confirmed one', () => {
    expect(poEndDate(po({ requestedDeliveryDate: '2026-09-01' }), [], 14)).toEqual({
      date: '2026-09-01',
      source: 'delivery'
    });
  });
});

describe('BL-481c — the decision’s own last day to choose and the day it applies', () => {
  it('In grace: the last day to choose is the last day of grace (day 14), not 14 days from the suggestion', () => {
    const last = lastChoiceDayFor({
      suggestionDay: '2026-08-20', // day 10 of a grace that ends 2026-08-10
      inGrace: true,
      firstDay: '2026-08-11',
      graceDays: 14
    });
    expect(last).toBe('2026-08-24'); // day 14, not 2026-09-02 (day 23)
  });

  it('PO On Hold: 14 calendar days from the suggestion day (day 1 = the suggestion day)', () => {
    expect(
      lastChoiceDayFor({
        suggestionDay: '2026-08-31',
        inGrace: false,
        firstDay: '2026-08-11',
        graceDays: 14
      })
    ).toBe('2026-09-13');
    expect(
      lastChoiceDayFor({
        suggestionDay: '2026-10-01',
        inGrace: false,
        firstDay: '2026-08-11',
        graceDays: 14
      })
    ).toBe('2026-10-14');
  });

  it('grace setting 0 applies the suggestion at once', () => {
    const last = lastChoiceDayFor({
      suggestionDay: '2026-08-31',
      inGrace: false,
      firstDay: '2026-08-11',
      graceDays: 0
    });
    expect(last).toBe('2026-08-30');
    expect(
      decisionStanding({
        suggested: 'fsOnly',
        chosen: null,
        lastChoiceDay: last,
        day: '2026-08-31',
        graceEnded: true
      })
    ).toEqual({ status: 'noSupplierResponse', effective: 'fsOnly' });
  });

  it('a choice on a PO On Hold row applies on the choice day; its call-offs count from the day after', () => {
    const d = { onHoldAtSuggestion: true, chosenDay: '2026-09-02', lastChoiceDay: '2026-09-13' };
    expect(decisionApplyDay(d)).toBe('2026-09-02');
    expect(decisionCallOffBaseDay(d)).toBe('2026-09-03');
  });

  it('without a choice it applies the day after the last day to choose', () => {
    const d = { onHoldAtSuggestion: true, chosenDay: null, lastChoiceDay: '2026-09-13' };
    expect(decisionApplyDay(d)).toBe('2026-09-14');
    expect(decisionCallOffBaseDay(d)).toBe('2026-09-14');
  });

  it('a choice In grace still applies after day 14 (as today)', () => {
    const d = { onHoldAtSuggestion: false, chosenDay: '2026-08-22', lastChoiceDay: '2026-08-24' };
    expect(decisionApplyDay(d)).toBe('2026-08-25');
    expect(decisionCallOffBaseDay(d)).toBe('2026-08-25');
  });

  it('the decision is awaiting the supplier up to and including its last day to choose', () => {
    expect(
      decisionStanding({
        suggested: 'fsOnly',
        chosen: null,
        lastChoiceDay: '2026-09-13',
        day: '2026-09-13',
        graceEnded: true
      })
    ).toEqual({ status: 'awaitingSupplier', effective: null });
    expect(
      decisionStanding({
        suggested: 'fsOnly',
        chosen: null,
        lastChoiceDay: '2026-09-13',
        day: '2026-09-14',
        graceEnded: true
      })
    ).toEqual({ status: 'noSupplierResponse', effective: 'fsOnly' });
  });
});
