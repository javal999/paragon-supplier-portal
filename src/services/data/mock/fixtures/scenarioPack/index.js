// ────────────────────────────────────────────────────────────────────────────
// SCENARIO DATA PACK — the registry the owner's S1 to S9 scenarios trace to.
//
// Why this file exists: the scenarios live in the owner's image and in the
// reference workbook, not in one app module. This registry is the ONE place a
// later reader looks up a scenario's ID, its December 2026 planning week, the
// supplier × material pairs it covers, and the figures the read model must
// produce for it.
//
// ⚠️ **DECEMBER 2026 IS THE PACK'S CLOCK, NOT THE APP'S.** The owner ruled on
// 2026-11-30 that the pack uses weekly data from December 2026 onward, never
// August 2026 again. `SCENARIO_AS_OF` is the first Monday of December 2026
// (2026-12-07, W50). The app's `DECLARED_PRESENT` stays 2026-08-31; the
// pack's reads and tests pass `SCENARIO_AS_OF` explicitly. Moving the global
// clock is a separate operator ruling and is not done here.
//
// ⚠️ **THE FIGURES ARE GOLDEN ASSERTIONS, NOT DISPLAY DATA.** Each `expected`
// figure is what the read model produced at `SCENARIO_AS_OF` when the scenario
// was written. The test in `scenarioPack.test.js` re-derives it every run. A
// deliberate data change fails the test and moves the registry in the same
// commit; a silent drift cannot pass.
//
// `materialCodes` holds MASTER material codes only; the material-identity
// census derives its field set from these values. A workbook or SAP code that
// is not a master identity (S5's 2000028400, S9's 2000041501) goes under
// `referenceCodes`: it names the source, it does not claim master identity.
//
// Status values:
//   · `built`   — every step the scenario claims has a surface and data.
//   · `partial` — the DA read exists; a later step or view is missing, or the
//                 capability is built but [Proposed] and waits on a ruling
//                 (S7, S8, S9; the PIPO split rule is [Proposed, 2026-12-01]).
//   · `blocked` — the DA step itself has no capability yet.
// `seededBy` values: `sample` (the sample fixtures already hold the pair),
// `pending` (the December seed is the next build step), `sandbox`, `none`.
// ────────────────────────────────────────────────────────────────────────────

/**
 * The pack's planning week: Monday 7 December 2026 (W50), 12:00Z.
 * @type {string}
 */
export const SCENARIO_AS_OF = '2026-12-07T12:00:00.000Z';

/**
 * @typedef {object} ScenarioEntry
 * @property {string} id
 * @property {string} label
 * @property {string} whatItTests
 * @property {string} asOf
 * @property {'built' | 'partial' | 'blocked'} status
 * @property {'sample' | 'pending' | 'sandbox' | 'none'} seededBy
 * @property {readonly string[]} supplierIds
 * @property {readonly string[]} materialCodes
 * @property {readonly string[]} [referenceCodes]
 * @property {{ readonly planningWeek?: string; readonly firstWeek?: Readonly<Record<string, number>>; readonly supplierTotalFirstWeek?: number; readonly shares?: Readonly<Record<string, number>>; readonly sandboxHorizonWeeks?: number; readonly demandPreset?: string; readonly oneShotUpliftWeek?: number; readonly oneShotUpliftPct?: number; readonly pipo?: { readonly fromCode: string; readonly toCode: string; readonly switchWeek: string; readonly share: number; readonly runOutWeeks?: number }; readonly totalDa?: number; readonly ospo?: number; readonly gap?: number; readonly absorbedLastWeek?: number; readonly unabsorbed?: number; readonly carry?: { readonly week: string; readonly qty: number }; readonly firstWeeks?: Readonly<Record<string, number>>; readonly supplyWeeks?: readonly { readonly week: string; readonly openSupply: number; readonly carriedIn: number; readonly gap: number }[] }} expected
 */

/** @type {readonly ScenarioEntry[]} */
export const SCENARIO_REGISTRY = Object.freeze(
  /** @type {readonly ScenarioEntry[]} */ ([
    {
      id: 'SCN-S1',
      label: 'One physical item under several SAP codes, one supplier',
      whatItTests: 'The chain per code; the supplier total block',
      asOf: SCENARIO_AS_OF,
      status: 'partial',
      seededBy: 'sample',
      supplierIds: ['sup-007'],
      materialCodes: ['PK-PETB-8801', 'PK-PETB-8802'],
      expected: {
        planningWeek: '2026-12-07',
        firstWeek: { 'PK-PETB-8801': 48_300, 'PK-PETB-8802': 53_500 },
        supplierTotalFirstWeek: 101_800
      }
    },
    {
      id: 'SCN-S2',
      label: 'One material supplied by several suppliers',
      whatItTests: 'Supplier share split of LTP and DA; ROP Supplier per supplier',
      asOf: SCENARIO_AS_OF,
      status: 'built',
      seededBy: 'sample',
      supplierIds: ['sup-007', 'sup-012'],
      materialCodes: ['PK-PETB-8801'],
      expected: {
        planningWeek: '2026-12-07',
        shares: { 'sup-007': 0.7, 'sup-012': 0.3 },
        firstWeek: { 'sup-007': 48_300, 'sup-012': 21_700 }
      }
    },
    {
      id: 'SCN-S3',
      label: 'Raw material',
      whatItTests: '52-week view; ROP order to principal on the imported route',
      asOf: SCENARIO_AS_OF,
      status: 'partial',
      seededBy: 'sample',
      supplierIds: [],
      materialCodes: [],
      expected: { sandboxHorizonWeeks: 52 }
    },
    {
      id: 'SCN-S4',
      label: 'Packaging material',
      whatItTests: '24-week view; Max Stock by koli or MOQ',
      asOf: SCENARIO_AS_OF,
      status: 'built',
      seededBy: 'sample',
      supplierIds: [],
      materialCodes: ['PK-PETB-8801'],
      expected: { sandboxHorizonWeeks: 24 }
    },
    {
      id: 'SCN-S5',
      label: 'Blanket OSPO with call-offs',
      whatItTests:
        'Plan check against OSPO (L-07), carry-over (L-05), call-off trigger and re-arm (L-15)',
      asOf: SCENARIO_AS_OF,
      status: 'built',
      seededBy: 'sample',
      supplierIds: ['sup-007'],
      materialCodes: [],
      referenceCodes: ['2000028400'],
      expected: {
        planningWeek: '2026-12-07',
        totalDa: 134_832,
        ospo: 296_496,
        gap: -161_664,
        absorbedLastWeek: 24_297,
        unabsorbed: 137_367,
        carry: { week: '2027-01-04', qty: 43_226 },
        firstWeeks: {
          '2026-12-07': 73_322,
          '2026-12-14': 13_400,
          '2026-12-21': 13_400,
          '2026-12-28': 10_413
        },
        supplyWeeks: [
          { week: '2026-12-07', openSupply: 30_096, carriedIn: 0, gap: 43_226 },
          { week: '2026-12-14', openSupply: 30_096, carriedIn: 0, gap: 0 },
          { week: '2026-12-21', openSupply: 30_096, carriedIn: 16_696, gap: 0 },
          { week: '2026-12-28', openSupply: 0, carriedIn: 33_392, gap: 0 },
          { week: '2027-01-04', openSupply: 0, carriedIn: 22_979, gap: 0 }
        ]
      }
    },
    {
      id: 'SCN-S6',
      label: 'New material, no consumption history',
      whatItTests: 'NPD branch of Safety ROP Fisik (L-10) and consumption (L-04)',
      asOf: SCENARIO_AS_OF,
      status: 'partial',
      seededBy: 'sample',
      supplierIds: ['sup-002'],
      materialCodes: ['RM-STEAR-7300'],
      expected: { planningWeek: '2026-12-07' }
    },
    {
      id: 'SCN-S7',
      label: 'PIPO to different SKU',
      whatItTests: 'DA transition from the old SKU to the new SKU',
      asOf: SCENARIO_AS_OF,
      status: 'partial',
      seededBy: 'sample',
      supplierIds: ['sup-007'],
      materialCodes: ['PK-PETB-8801', 'PK-PETB-8802'],
      // [Proposed, 2026-12-01] The split rule is `pipoTransitionRules.js`.
      // Half the old code's LTP moves at the switch week; the pair's total holds.
      expected: {
        pipo: {
          fromCode: 'PK-PETB-8801',
          toCode: 'PK-PETB-8802',
          switchWeek: '2027-01-04',
          share: 0.5
        }
      }
    },
    {
      id: 'SCN-S8',
      label: 'PIPO for retired SKU',
      whatItTests: 'DA transition from the old SKU to the retired SKU',
      asOf: SCENARIO_AS_OF,
      status: 'partial',
      seededBy: 'sample',
      supplierIds: ['sup-007'],
      materialCodes: ['PK-PETB-8801'],
      // [Proposed, 2026-12-01] The old code retires: its residual fades to 0
      // over four weeks from the switch, and the successor absorbs the fade.
      expected: {
        pipo: {
          fromCode: 'PK-PETB-8801',
          toCode: 'PK-PETB-8802',
          switchWeek: '2027-01-04',
          share: 0,
          runOutWeeks: 4
        }
      }
    },
    {
      id: 'SCN-S9',
      label: 'One shot Material Uplift',
      whatItTests: 'Add and adjust the material uplift for a one-time event',
      asOf: SCENARIO_AS_OF,
      status: 'partial',
      seededBy: 'sandbox',
      supplierIds: ['ppt7-golden'],
      materialCodes: [],
      referenceCodes: ['2000041501'],
      // The sandbox's one-shot preset raises one week of the pair's LTP by a
      // set percentage; every other week keeps its value. The plan-input half
      // waits on Q10 (BL-426), so the scenario stays partial.
      expected: { demandPreset: 'oneShotUplift', oneShotUpliftWeek: 5, oneShotUpliftPct: 50 }
    }
  ])
);

/**
 * The ID → metadata lookup the plan calls `SCENARIO_META`.
 * @type {Readonly<Record<string, { readonly asOf: string; readonly status: ScenarioEntry['status']; readonly seededBy: ScenarioEntry['seededBy']; readonly supplierIds: readonly string[]; readonly materialCodes: readonly string[]; readonly referenceCodes: readonly string[] }>>}
 */
export const SCENARIO_META = Object.freeze(
  Object.fromEntries(
    SCENARIO_REGISTRY.map((s) => [
      s.id,
      {
        asOf: s.asOf,
        status: s.status,
        seededBy: s.seededBy,
        supplierIds: s.supplierIds,
        materialCodes: s.materialCodes,
        referenceCodes: s.referenceCodes ?? []
      }
    ])
  )
);
