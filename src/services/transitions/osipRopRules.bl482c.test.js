// ─────────────────────────────────────────────────────────────────────────────
// BL-482c (CLO-8 BR-04) — "works as before": the sample figures with no split
// recorded, and ROP Order untouched by the split.
//
//   AC-4  no split recorded: every sample material's ROP Order, ROP Fisik and
//         Max on 31 August 2026 are the figures captured before the change.
//   AC-5  ROP Order is the same with and without the event split input.
//
// This file imports only modules that predate BL-482c, so it passes on the
// unchanged code as well as after the change.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { OSIP_RULES } from './osipRules';
import { osipSafety } from './osipSafetyRules';
import { osipRops } from './osipRopRules';
import { systemRopFigures } from '../data/mock/osipRopReadModel';
/** @import { OsipRopInput } from './osipRopRules' */

/** AC-4 — the figures captured on the code before BL-482c, at the hub clock 31 Aug 2026. */
const AC4_BASELINE =
  /** @type {Record<string, { ropOrder: number | null; ropFisik: number | null; max: number | null }>} */ ({
    'sup-005|AI-CENT-6900': { ropOrder: null, ropFisik: null, max: null },
    'sup-009|AI-CENT-6900': { ropOrder: null, ropFisik: null, max: null },
    'sup-011|AI-HYALU-6610': { ropOrder: null, ropFisik: null, max: null },
    'sup-005|AI-HYALU-6610': { ropOrder: null, ropFisik: null, max: null },
    'sup-011|AI-HYALU-6615': { ropOrder: null, ropFisik: null, max: null },
    'sup-009|AI-NIAC-6601': { ropOrder: null, ropFisik: null, max: null },
    'sup-011|AI-NIAC-6601': { ropOrder: null, ropFisik: null, max: null },
    'sup-005|AI-NIAC-6605': { ropOrder: null, ropFisik: null, max: null },
    'sup-009|AI-NIAC-6612': { ropOrder: null, ropFisik: null, max: null },
    'sup-009|AI-PANTO-6640': { ropOrder: null, ropFisik: null, max: null },
    'sup-005|AI-PANTO-6640': { ropOrder: null, ropFisik: null, max: null },
    'sup-005|AI-PEPTIDE-8801': { ropOrder: null, ropFisik: null, max: null },
    'sup-009|AI-PEPTIDE-8801': { ropOrder: null, ropFisik: null, max: null },
    'sup-011|AI-RETA-6750': { ropOrder: null, ropFisik: null, max: null },
    'sup-005|AI-RETA-6750': { ropOrder: null, ropFisik: null, max: null },
    'sup-005|AI-SALI-6800': { ropOrder: null, ropFisik: null, max: null },
    'sup-005|AI-VITC-6720': { ropOrder: null, ropFisik: null, max: null },
    'sup-011|AI-VITC-6730': { ropOrder: null, ropFisik: null, max: null },
    'sup-003|FR-EMIN-4420': { ropOrder: null, ropFisik: null, max: null },
    'sup-003|FR-MKOV-5510': { ropOrder: null, ropFisik: null, max: null },
    'sup-003|FR-MKOV-5520': { ropOrder: null, ropFisik: null, max: null },
    'sup-003|FR-ROUD-4470': { ropOrder: null, ropFisik: null, max: null },
    'sup-003|FR-WARD-4410': { ropOrder: null, ropFisik: null, max: null },
    'sup-003|FR-WARD-4430': { ropOrder: null, ropFisik: null, max: null },
    'sup-003|FR-WARD-4440': { ropOrder: null, ropFisik: null, max: null },
    'sup-007|PK-ALCP-2441': { ropOrder: null, ropFisik: null, max: null },
    'sup-013|PK-ALCP-2441': { ropOrder: null, ropFisik: null, max: null },
    'sup-007|PK-ALCP-2450': { ropOrder: null, ropFisik: null, max: null },
    'sup-012|PK-ALCP-2450': { ropOrder: null, ropFisik: null, max: null },
    'sup-007|PK-CAPF-8820': { ropOrder: null, ropFisik: null, max: null },
    'sup-008|PK-CART-9901': { ropOrder: null, ropFisik: null, max: null },
    'sup-012|PK-CART-9901': { ropOrder: null, ropFisik: null, max: null },
    'sup-012|PK-CART-9910': { ropOrder: null, ropFisik: null, max: null },
    'sup-007|PK-PETB-8801': { ropOrder: 73600, ropFisik: 12000, max: 22800 },
    'sup-012|PK-PETB-8801': { ropOrder: 47100, ropFisik: 20000, max: 24000 },
    'sup-007|PK-PETB-8802': { ropOrder: 83900, ropFisik: 14000, max: 36000 },
    'sup-014|PK-PETB-8803': { ropOrder: null, ropFisik: null, max: null },
    'sup-012|PK-PETB-8803': { ropOrder: null, ropFisik: null, max: null },
    'sup-012|PK-PETB-8804': { ropOrder: null, ropFisik: null, max: null },
    'sup-007|PK-PETB-8810': { ropOrder: null, ropFisik: null, max: null },
    'sup-008|PK-PETB-8825': { ropOrder: null, ropFisik: null, max: null },
    'sup-010|RM-COCO-8200': { ropOrder: null, ropFisik: null, max: null },
    'sup-001|RM-COCO-8200': { ropOrder: null, ropFisik: null, max: null },
    'sup-002|RM-EMUL-3310': { ropOrder: null, ropFisik: null, max: null },
    'sup-005|RM-EMUL-3310': { ropOrder: null, ropFisik: null, max: null },
    'sup-010|RM-EMUL-3320': { ropOrder: null, ropFisik: null, max: null },
    'sup-002|RM-EMUL-9410': { ropOrder: 5425, ropFisik: null, max: null },
    'sup-005|RM-EMUL-9410': { ropOrder: 2225, ropFisik: null, max: null },
    'sup-010|RM-EMUL-9430': { ropOrder: null, ropFisik: null, max: null },
    'sup-010|RM-EMUL-9440': { ropOrder: null, ropFisik: null, max: null },
    'sup-002|RM-EMUL-9440': { ropOrder: null, ropFisik: null, max: null },
    'sup-002|RM-HUMEC-3405': { ropOrder: null, ropFisik: null, max: null },
    'sup-002|RM-LAURIC-7200': { ropOrder: null, ropFisik: null, max: null },
    'sup-001|RM-MYRST-7310': { ropOrder: null, ropFisik: null, max: null },
    'sup-002|RM-PALM-7100': { ropOrder: null, ropFisik: null, max: null },
    'sup-002|RM-PSTN-7150': { ropOrder: null, ropFisik: null, max: null },
    'sup-002|RM-STEAR-7300': { ropOrder: 20850, ropFisik: 1400, max: 2800 },
    'sup-007|2000028400': { ropOrder: 146911, ropFisik: 54622, max: 84816 }
  });

describe('AC-4 — no split recorded: every sample material’s figures are unchanged', () => {
  it('every pair of the sample read carries the baseline ROP Order, ROP Fisik and Max on 31 August 2026', () => {
    /** @type {Record<string, { ropOrder: number | null; ropFisik: number | null; max: number | null }>} */
    const got = {};
    for (const [key, f] of systemRopFigures())
      got[key] = {
        ropOrder: f.ropOrder.value,
        ropFisik: f.ropFisik.value,
        max: f.max.value
      };
    expect(got).toEqual(AC4_BASELINE);
  });
});

describe('AC-5 — ROP Order does not change with a split', () => {
  /** @param {Partial<OsipRopInput>} [over] @returns {OsipRopInput} */
  const pair = (over = {}) => ({
    supplierId: 'sup-x',
    materialCode: 'MAT-1',
    ltp: [600, 800, 700, 900],
    leadTimeWeeks: 4,
    mpq: 100,
    moq: 300,
    koli: 240,
    consumption: [1400, 2100, 700],
    supplyArea: 'jabodetabek',
    leadTimeSteps: [
      { step: 'machineQueue', days: 3 },
      { step: 'production', days: 7 },
      { step: 'delivery', days: 4 }
    ],
    ...over
  });
  /** @param {OsipRopInput} input */
  const rops = (input) => osipRops(input, osipSafety(input, OSIP_RULES), 4);

  it('ROP Order is the same with and without the CNY split input; the split moves ROP Fisik only', () => {
    // LTP 600, 800, 700, 900 over a 4-week lead time → cycle stock 3,000;
    // safety order 500; LTP Festive 1,190 in week 4 adds 290 to the strategic
    // buffer → ROP Order 3,000 + 500 + 290 = 3,790, which already holds the
    // whole strategic buffer the split divides.
    const base = rops(pair({ ltpFestive: [600, 800, 700, 1190] }));
    expect(base.ropOrder.value).toBe(3790);
    const split = rops({
      ...pair({ ltpFestive: [600, 800, 700, 1190] }),
      eventStockPct: 50,
      eventStockKind: /** @type {any} */ ('CNY')
    });
    expect(split.ropOrder.value).toBe(3790);
    expect(split.ropOrder).toEqual(base.ropOrder);
  });
});
