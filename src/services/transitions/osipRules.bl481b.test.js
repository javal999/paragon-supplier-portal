// ─────────────────────────────────────────────────────────────────────────────
// BL-481b (CLO-7) — ROP Order is the only source for a new purchase
// requisition. Pure rules: `cycleStock`, `prGenerated`, `rollingDaWeek` and
// `rollingDaFigure` (AC-1 to AC-5, AC-22, AC-28).
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { OSIP_RULES, cycleStock, prGenerated, rollingDaWeek } from './osipRules';
import { processOrderShare, rollingDaFigure } from './demandAnticipationRules';
/** @import { RollingDaInputs } from './demandAnticipationRules' */
/** @import { OsipRules } from './osipRules' */

/** z = 0 takes the safety order out, so ROP Order is the cycle stock alone. */
const NO_SAFETY = /** @type {OsipRules} */ ({ ...OSIP_RULES, z: 0 });

/** Mondays from 2026-08-31, n + 1 weeks. */
const monday = (/** @type {number} */ n) =>
  new Date(Date.UTC(2026, 7, 31 + n * 7)).toISOString().slice(0, 10);
/** @param {number} n */
const weeks = (n) => Array.from({ length: n + 1 }, (_, i) => monday(i));

/** @type {RollingDaInputs} */
const BASE = {
  weeks: [],
  ltp: [],
  leadTimeWeeks: 2,
  mpq: 0,
  soh: 0,
  ospoOpen: 0,
  previous: null,
  callOffPrev: 0,
  carries: [],
  callOff: 0,
  agreedFirstOutside: false,
  salesOrderQty4w: null,
  ospr: 0
};

describe('BL-481b — ROP Order is the only source for a new PR', () => {
  it('AC-1 — ROP Order 710, stock 200, open PO 300, no call-off on its way, no open PR: PR quantity 210', () => {
    const f = rollingDaFigure(
      { ...BASE, weeks: weeks(2), ltp: [350, 360, 0], soh: 200, ospoOpen: 300, ospr: 0 },
      NO_SAFETY
    );
    expect(f.ropOrder).toBe(710);
    expect(f.incoming).toBe(0);
    expect(f.pr).toBe(210);
  });

  it('AC-2 — ROP Order 710, stock 200, open PO 600: PR 0 also when total DA is 1,000 above the open PO', () => {
    const f = rollingDaFigure(
      {
        ...BASE,
        weeks: weeks(2),
        ltp: [350, 360, 0],
        // 890 carried into week 2 makes Total DA 1,600 (1,000 above the open PO).
        carries: [{ week: monday(1), qty: 890, fromWeek: monday(0) }],
        soh: 200,
        ospoOpen: 600
      },
      NO_SAFETY
    );
    expect(f.ropOrder).toBe(710);
    expect(f.totalDa).toBe(1600);
    expect(f.gap).toBe(1000);
    expect(f.pr).toBe(0);
    expect(f.prRecommendation).toBe(0);
  });

  it('AC-3 — Total DA 4,500 and open PO 5,000: the surplus of 500 lowers week 4 from 800 to 300', () => {
    const f = rollingDaFigure(
      {
        ...BASE,
        weeks: weeks(4),
        ltp: [1300, 1300, 1100, 800, 0],
        leadTimeWeeks: 4,
        ospoOpen: 5000
      },
      NO_SAFETY
    );
    expect(f.totalDa).toBe(4500);
    expect(f.gap).toBe(-500);
    expect(f.weeks[3].da).toBe(800);
    expect(f.daInForce[3]).toBe(300);
    expect(f.absorbedLastWeek).toBe(500);
  });

  it('AC-4 — open PO 40, called off 5, no PO placed: next week starts with 35, also after a shortage of 40', () => {
    // rollingDaWeek keeps its chain inputs: 40 − 5 + 0 = 35.
    const chain = rollingDaWeek(
      {
        weeks: weeks(2),
        ltp: [0, 0, 0],
        leadTimeWeeks: 2,
        ospoPrev: 40,
        callOffPrev: 5,
        newPoPrev: 0
      },
      NO_SAFETY
    );
    expect(chain.ospo).toBe(35);
    // The page reads the open PO from the records (35 after the release); last
    // week's shortage of 40 (`previous.additionalPo`) is no longer added.
    const f = rollingDaFigure(
      {
        ...BASE,
        weeks: weeks(2),
        ltp: [0, 0, 0],
        previous: { ospo: 40, additionalPo: 40 },
        ospoOpen: 35
      },
      NO_SAFETY
    );
    expect(f.ospo).toBe(35);
  });

  it('AC-5 — the same with a new PO of 20 placed in that week: next week starts with 55', () => {
    const chain = rollingDaWeek(
      {
        weeks: weeks(2),
        ltp: [0, 0, 0],
        leadTimeWeeks: 2,
        ospoPrev: 40,
        callOffPrev: 5,
        newPoPrev: 20
      },
      NO_SAFETY
    );
    expect(chain.ospo).toBe(55);
    const f = rollingDaFigure(
      {
        ...BASE,
        weeks: weeks(2),
        ltp: [0, 0, 0],
        ospoOpen: 55
      },
      NO_SAFETY
    );
    expect(f.ospo).toBe(55);
  });

  it('AC-22 — ROP Order 710, process order 50, stock 200, open PO 300, 100 on their way: PR 160; the cycle starts next week', () => {
    // Week 0 LTP 0, then 350 + 360 over the 2-week lead time: 710 only when
    // the cycle starts next week, as it does with a known process order.
    const f = rollingDaFigure(
      {
        ...BASE,
        weeks: weeks(2),
        ltp: [0, 350, 360, 0],
        leadTimeWeeks: 2,
        processOrder: 50,
        soh: 200,
        ospoOpen: 300,
        incoming: 100
      },
      NO_SAFETY
    );
    expect(f.cycleStock).toBe(710);
    expect(f.ropOrder).toBe(710);
    expect(f.pr).toBe(160);
    expect(f.flags).not.toContain('PROCESS_ORDER_NOT_AVAILABLE');
  });

  it('AC-28 — LTP 80 then 100 × 3, lead time 3: with a process order of 50, 50 this week and 300 from next week; without, 280 and marked', () => {
    const withPo = rollingDaFigure(
      {
        ...BASE,
        weeks: weeks(3),
        ltp: [80, 100, 100, 100, 0],
        leadTimeWeeks: 3,
        processOrder: 50
      },
      NO_SAFETY
    );
    expect(withPo.cycleStock).toBe(300);
    expect(withPo.ropOrder).toBe(300);
    // 300 from next week + the 50 process order for this week.
    expect(withPo.pr).toBe(350);

    const without = rollingDaFigure(
      {
        ...BASE,
        weeks: weeks(3),
        ltp: [80, 100, 100, 100, 0],
        leadTimeWeeks: 3,
        processOrder: null
      },
      NO_SAFETY
    );
    expect(without.cycleStock).toBe(280);
    expect(without.ropOrder).toBe(280);
    expect(without.pr).toBe(280);
    expect(without.flags).toContain('PROCESS_ORDER_NOT_AVAILABLE');
  });

  it('cycleStock starts at the given week; prGenerated takes process order and incoming', () => {
    expect(cycleStock([80, 100, 100, 100], 3)).toBe(280);
    expect(cycleStock([80, 100, 100, 100], 3, 1)).toBe(300);
    expect(prGenerated({ ropOrder: 710, soh: 200, ospo: 300, ospr: 0 })).toBe(-210);
    expect(
      prGenerated({ ropOrder: 710, soh: 200, ospo: 300, ospr: 0, incoming: 100, processOrder: 50 })
    ).toBe(-160);
  });

  it('a process order of 0 is known too: cycle stock starts next week and it is not flagged; the material split follows PTI stock', () => {
    const zero = rollingDaFigure(
      {
        ...BASE,
        weeks: weeks(3),
        ltp: [80, 100, 100, 100, 0],
        leadTimeWeeks: 3,
        processOrder: 0
      },
      NO_SAFETY
    );
    expect(zero.cycleStock).toBe(300);
    expect(zero.flags).not.toContain('PROCESS_ORDER_NOT_AVAILABLE');
    expect(zero.pr).toBe(300);
    // BL-481b — a material's process order splits like PTI's stock share.
    expect(processOrderShare(1000, 0.25)).toBe(250);
  });
});
