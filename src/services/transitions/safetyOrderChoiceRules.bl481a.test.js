// ─────────────────────────────────────────────────────────────────────────────
// BL-481a (CLO-7) — the planner's safety-order choice for DA week 1.
// Pure rules: DA uses the chosen value, ROP Order keeps the calculated value,
// the choice is per planning week and keyed by planning week, supplier and
// material; a changed or removed value needs a reason.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { NO_PERSON } from '@context/noPerson';
import { pairKey, publishRefusal, rollingDaFigure, sameFigure } from './demandAnticipationRules';
import {
  safetyOrderChoiceFor,
  safetyOrderChoiceKey,
  safetyOrderChoiceRefusal,
  safetyOrderHistory
} from './safetyOrderChoiceRules';
/** @import { RollingDaInputs, DemandAnticipationPublication } from './demandAnticipationRules' */

const WEEKS = ['2026-08-31', '2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28'];
const SUP = 'sup-007';
const MAT = 'PK-PETB-8802';

/** @type {RollingDaInputs} */
const INPUT = {
  weeks: WEEKS,
  ltp: [1000, 1000, 1200, 800],
  leadTimeWeeks: 4,
  mpq: 1,
  soh: 0,
  ospoOpen: 0,
  previous: null,
  callOffPrev: 0,
  carries: [],
  callOff: 0,
  agreedFirstOutside: false,
  salesOrderQty4w: null,
  ospr: 0,
  safetyOn: true,
  z: 1,
  sd: 250
};

/** @param {string} week @param {ReturnType<typeof rollingDaFigure>} figure @returns {DemandAnticipationPublication} */
const publication = (week, figure) => ({
  id: `dap-${week}`,
  publishedAt: `${week}T03:00:00.000Z`,
  actor: NO_PERSON,
  source: 'publish',
  planningWeek: week,
  agreedFirstOutside: [],
  entries: [
    {
      supplierId: SUP,
      materialCode: MAT,
      figure: { value: figure, inputs: { ...INPUT }, rulesVersion: 'test' }
    }
  ]
});

describe('BL-481a · the safety order choice', () => {
  it('AC-1 · calculated 500: total DA 4,500; after setting 0 it is 4,000, week 1 falls 1,500 → 1,000 and the other weeks stay', () => {
    const base = rollingDaFigure(INPUT);
    expect(base.safetyOrder).toBe(500);
    expect(base.safetyOrderUsed).toBe(500);
    expect(base.totalDa).toBe(4500);
    expect(base.weeks.map((w) => w.da)).toEqual([1500, 1000, 1200, 800]);
    const zero = rollingDaFigure({ ...INPUT, safetyOrderChoice: 0 });
    expect(zero.safetyOrderUsed).toBe(0);
    expect(zero.totalDa).toBe(4000);
    expect(zero.weeks.map((w) => w.da)).toEqual([1000, 1000, 1200, 800]);
    expect(zero.weeks.map((w) => w.safety)).toEqual([0, 0, 0, 0]);
  });

  it('AC-2 · ROP Order keeps the calculated safety order after the DA choice changes', () => {
    const base = rollingDaFigure(INPUT);
    const zero = rollingDaFigure({ ...INPUT, safetyOrderChoice: 0 });
    expect(zero.safetyOrder).toBe(base.safetyOrder);
    expect(zero.cycleStock).toBe(base.cycleStock);
    expect(zero.ropOrder).toBe(base.ropOrder);
  });

  it('AC-3 · a changed or removed value needs a reason; negative, text and piece decimals are refused', () => {
    const key = safetyOrderChoiceKey(WEEKS[0], SUP, MAT);
    const reason = 'Planner removes it';
    /** @param {unknown} value @param {unknown} [why] @param {string | null} [uom] */
    const refusal = (value, why = reason, uom = 'PCS') =>
      safetyOrderChoiceRefusal({
        key,
        payload: {
          planningWeek: WEEKS[0],
          safetyOrderChoiceValue: value,
          ...(why === undefined ? {} : { safetyOrderChoiceReason: why })
        },
        currentWeek: WEEKS[0],
        uom,
        calculated: 500
      });
    expect(refusal(0)).toBeNull();
    expect(refusal(0, '')).toMatch(/REASON_REQUIRED|reason/i);
    expect(refusal(-1)).toMatch(/NEGATIVE|negative/i);
    expect(refusal('abc')).toMatch(/NOT_NUMBER|number/i);
    expect(refusal(12.5)).toMatch(/DECIMAL|whole number|pieces/i);
    // A raw-material quantity in KG may be a decimal.
    expect(refusal(12.5, reason, 'KG')).toBeNull();
  });

  it('AC-4 · a past planning week or a mismatched week in the payload is refused', () => {
    const currentKey = safetyOrderChoiceKey(WEEKS[0], SUP, MAT);
    const base = {
      currentWeek: WEEKS[0],
      uom: 'PCS',
      calculated: 500
    };
    const past = safetyOrderChoiceRefusal({
      ...base,
      key: safetyOrderChoiceKey('2026-08-24', SUP, MAT),
      payload: {
        planningWeek: '2026-08-24',
        safetyOrderChoiceValue: 0,
        safetyOrderChoiceReason: 'Past week'
      }
    });
    expect(past).toMatch(/STALE_WEEK|current planning week/i);
    const mismatch = safetyOrderChoiceRefusal({
      ...base,
      key: currentKey,
      payload: {
        planningWeek: WEEKS[1],
        safetyOrderChoiceValue: 0,
        safetyOrderChoiceReason: 'Other week'
      }
    });
    expect(mismatch).toMatch(/WEEK_MISMATCH|week/i);
  });

  it('AC-5 · a choice belongs only to its week, and the last 4 published weeks show last week’s 0', () => {
    const zero = rollingDaFigure({ ...INPUT, safetyOrderChoice: 0 });
    const pubs = [publication(WEEKS[0], zero)];
    const history = safetyOrderHistory(pubs, SUP, MAT, WEEKS[1]);
    expect(history.map((h) => h.week)).toEqual([
      '2026-08-17',
      '2026-08-24',
      '2026-08-31',
      '2026-09-07'
    ]);
    expect(history[2]).toEqual({ week: WEEKS[0], safety: 0 });
    expect(history[3].safety).toBeNull();
    const rows = [
      {
        key: safetyOrderChoiceKey(WEEKS[0], SUP, MAT),
        planningWeek: WEEKS[0],
        supplierId: SUP,
        materialCode: MAT,
        value: 0,
        reason: 'Planner removes it',
        previous: null,
        setAt: `${WEEKS[0]}T03:00:00.000Z`,
        setBy: NO_PERSON
      }
    ];
    expect(safetyOrderChoiceFor(rows, WEEKS[0], SUP, MAT)).toBe(rows[0]);
    expect(safetyOrderChoiceFor(rows, WEEKS[1], SUP, MAT)).toBeNull();
  });

  it('AC-6 · a changed safety order alone makes a published week publishable again', () => {
    const base = rollingDaFigure(INPUT);
    const zero = rollingDaFigure({ ...INPUT, safetyOrderChoice: 0 });
    expect(sameFigure(base, zero)).toBe(false);
    const pub = publication(WEEKS[0], base);
    const ctx = {
      planningWeek: WEEKS[0],
      remainders: new Map([[pairKey(SUP, MAT), zero.remainder]]),
      inForce: pub,
      figures: [
        {
          supplierId: SUP,
          materialCode: MAT,
          inputs: { ...INPUT, safetyOrderChoice: 0 },
          figure: zero
        }
      ]
    };
    expect(publishRefusal({ planningWeek: WEEKS[0], agreedFirstOutside: [] }, ctx)).toBeNull();
    expect(
      publishRefusal(
        { planningWeek: WEEKS[0], agreedFirstOutside: [] },
        {
          ...ctx,
          figures: [{ supplierId: SUP, materialCode: MAT, inputs: INPUT, figure: base }]
        }
      )
    ).toBe('NOTHING_CHANGED');
  });

  it('AC-8 · with the safety stock switched off, calculated is 0 as today', () => {
    const off = rollingDaFigure({ ...INPUT, safetyOn: false });
    expect(off.safetyOrder).toBe(0);
    expect(off.safetyOrderUsed).toBe(0);
    expect(off.weeks[0].safety).toBe(0);
    expect(off.totalDa).toBe(4000);
  });

  it('AC-9 · a supplier and material with no plan this week is refused', () => {
    const refusal = safetyOrderChoiceRefusal({
      key: safetyOrderChoiceKey(WEEKS[0], 'sup-001', MAT),
      payload: {
        planningWeek: WEEKS[0],
        safetyOrderChoiceValue: 0,
        safetyOrderChoiceReason: 'No plan this week'
      },
      currentWeek: WEEKS[0],
      uom: 'PCS',
      calculated: null
    });
    expect(refusal).toMatch(/NO_PLAN|no plan/i);
  });
});
