// ─────────────────────────────────────────────────────────────────────────────
// BL-482b (CLO-8) — ONE protection buffer formula, model A, on every page.
//   AC-1: lead time 3, LTP A 100/week, LTP B 120/week, cover 4 → 80.
//   AC-2: LTP B below LTP A → 0, never negative.
//   AC-3: no LTP B or no lead time → null (Not available), never 0.
//   AC-7: ROP Order, ROP Fisik, max stock and the Safety stock figures keep
//         their model A values.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
/** @import { OsipSafetyFigures } from './osipSafetyRules' */
import { protectionBuffer } from './bufferModelA';
import { osipRops } from './osipRopRules';

const A = [100, 100, 100];
const B = [120, 120, 120];
const FESTIVE = [130, 130, 130];

describe('BL-482b · one protection buffer formula', () => {
  it('AC-1 · lead time 3, LTP A 100 and LTP B 120, cover 4 → 80 (and cover 6 → 120)', () => {
    expect(protectionBuffer({ ltpA: A, ltpB: B, leadTimeWeeks: 3, coverWeeks: 4 })).toEqual({
      value: 80,
      avgA: 100,
      avgB: 120,
      difference: 20
    });
    expect(protectionBuffer({ ltpA: A, ltpB: B, leadTimeWeeks: 3, coverWeeks: 6 }).value).toBe(120);
  });

  it('AC-2 · LTP B 90 and LTP A 100 → 0, not negative', () => {
    const p = protectionBuffer({
      ltpA: A,
      ltpB: [90, 90, 90],
      leadTimeWeeks: 3,
      coverWeeks: 4
    });
    expect(p.avgA).toBe(100);
    expect(p.avgB).toBe(90);
    expect(p.difference).toBe(-10);
    expect(p.value).toBe(0);
  });

  it('AC-3 · no LTP B or no lead time → null (Not available), never 0', () => {
    expect(protectionBuffer({ ltpA: A, ltpB: null, leadTimeWeeks: 3, coverWeeks: 4 }).value).toBe(
      null
    );
    expect(protectionBuffer({ ltpA: A, ltpB: B, leadTimeWeeks: null, coverWeeks: 4 }).value).toBe(
      null
    );
  });

  it('AC-7 · ROP Order, ROP Fisik and max keep their model A values', () => {
    /** @type {OsipSafetyFigures} */
    const safety = {
      safetyOn: true,
      safetyOrder: { value: 0, sd: 0, roundTo: 1, unavailable: null },
      fisik: {
        value: 0,
        demandPerDay: 10,
        consumptionPerDay: 10,
        ltpPerDay: 10,
        f: 7,
        unavailable: null
      },
      flags: []
    };
    const fig = osipRops(
      {
        supplierId: 'sup-x',
        materialCode: 'M-X',
        ltp: A,
        ltpB: B,
        ltpFestive: FESTIVE,
        leadTimeWeeks: 3,
        mpq: 1,
        moq: 1,
        koli: 10,
        consumption: [],
        supplyArea: 'import',
        coverWeeks: 4,
        coverageWeeks: 2,
        materialBufferOn: true
      },
      safety,
      4
    );
    expect(fig.ropOrder.cycleStock).toBe(300);
    expect(fig.ropOrder.protection).toBe(80);
    expect(fig.ropOrder.strategic).toBe(290);
    expect(fig.ropOrder.value).toBe(670);
    expect(fig.ropFisik.value).toBe(70);
    // BL-482d (CLO-8 BR-03): Max is now the calculated ROP Fisik 70 + 1
    // minimum delivery (MOQ 1 rounded to the MOQ 1) = 71, rounded up to the MOQ
    // 1 — the buffers still move ROP Order only.
    expect(fig.max.value).toBe(71);
  });
});
